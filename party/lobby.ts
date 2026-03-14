import type * as Party from "partykit/server"
import { clientMessageSchema } from "../src/shared/schemas"
import { gameReducer, createInitialLobby } from "../src/shared/game-logic"
import { getQuestionsForCategory, getAllQuestions } from "../src/shared/questions-static"
import { TIMER_DURATION, QUESTIONS_BATCH_SIZE, MAX_PLAYERS, generatePlayerId } from "../src/shared/constants"
import type { LobbyState, SideEffect, ServerMessage, Question } from "../src/shared/types"

export default class LobbyServer implements Party.Server {
  state: LobbyState | null = null
  password: string | null = null
  questionPool: Question[] = []
  questionIndex = 0
  timerInterval: ReturnType<typeof setInterval> | null = null
  timerSeconds = TIMER_DURATION
  playerConnections = new Map<string, string>()

  constructor(readonly room: Party.Room) {}

  private log(msg: string) {
    console.log(`[${this.room.id}] ${msg}`)
  }

  private sendError(conn: Party.Connection, message: string) {
    conn.send(JSON.stringify({ type: "error", message } satisfies ServerMessage))
  }

  private dispatch(action: Parameters<typeof gameReducer>[1]) {
    if (!this.state) return
    try {
      const result = gameReducer(this.state, action)
      this.state = result.state
      this.executeEffects(result.effects)
    } catch (err) {
      console.error(`[${this.room.id}] Reducer error:`, err)
    }
  }

  private executeEffects(effects: SideEffect[]) {
    for (const effect of effects) {
      try {
        switch (effect.type) {
          case "broadcast":
            this.room.broadcast(JSON.stringify(effect.message))
            break
          case "send": {
            const conn = this.getConnection(effect.to)
            if (conn) conn.send(JSON.stringify(effect.message))
            break
          }
          case "start_timer":
            this.startTimer()
            break
          case "stop_timer":
            this.stopTimer()
            break
          case "reset_timer":
            this.resetTimer()
            break
        }
      } catch (err) {
        console.error(`[${this.room.id}] Effect error (${effect.type}):`, err)
      }
    }
  }

  private getConnection(playerId: string): Party.Connection | undefined {
    for (const conn of this.room.getConnections()) {
      if ((conn.state as Record<string, unknown>)?.playerId === playerId) return conn
    }
    return undefined
  }

  private startTimer() {
    this.stopTimer()
    this.timerSeconds = TIMER_DURATION
    this.timerInterval = setInterval(() => {
      try {
        this.timerSeconds--
        this.room.broadcast(JSON.stringify({ type: "timer", seconds: this.timerSeconds } satisfies ServerMessage))
        if (this.timerSeconds <= 0) {
          this.stopTimer()
          this.dispatch({ type: "timeout" })
          // Don't auto-advance — wait for "next_turn" from client
        }
      } catch (err) {
        console.error(`[${this.room.id}] Timer error:`, err)
        this.stopTimer()
      }
    }, 1000)
  }

  private stopTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval)
      this.timerInterval = null
    }
  }

  private resetTimer() {
    this.startTimer()
  }

  private nextTurn() {
    if (!this.state?.game || this.state.status !== "playing") return

    const question = this.getNextQuestion()
    if (!question) {
      this.log("No more questions!")
      return
    }

    const game = this.state.game
    this.state = { ...this.state, game: { ...game, currentQuestion: question } }

    const activePlayer = this.state.players[game.currentPlayerIndex]
    if (!activePlayer) return

    this.log(`Turn ${game.turnNumber}: ${activePlayer.name}'s turn`)
    this.room.broadcast(JSON.stringify({
      type: "new_turn",
      activePlayerId: activePlayer.id,
      question,
      turnNumber: game.turnNumber,
    } satisfies ServerMessage))
    this.startTimer()
  }

  private getNextQuestion(): Question | null {
    if (this.questionIndex >= this.questionPool.length) this.loadQuestions()
    const q = this.questionPool[this.questionIndex]
    this.questionIndex++
    return q || null
  }

  private loadQuestions() {
    const categoryId = this.state?.settings.categoryId
    this.questionPool = categoryId
      ? getQuestionsForCategory(categoryId, QUESTIONS_BATCH_SIZE)
      : getAllQuestions(QUESTIONS_BATCH_SIZE)
    this.questionIndex = 0
    this.log(`Loaded ${this.questionPool.length} questions`)
  }

  private isPlayerInLobby(playerId: string): boolean {
    return this.state?.players.some(p => p.id === playerId) ?? false
  }

  onConnect(conn: Party.Connection) {
    this.log(`Connection opened: ${conn.id}`)
  }

  onClose(conn: Party.Connection) {
    const playerId = (conn.state as { playerId?: string })?.playerId
    if (!playerId || !this.state) return

    this.log(`Connection closed: ${conn.id} (player: ${playerId})`)
    this.playerConnections.delete(playerId)

    setTimeout(() => {
      if (this.playerConnections.has(playerId)) return
      if (!this.state) return
      this.log(`Player ${playerId} did not reconnect, removing`)
      this.dispatch({ type: "leave", playerId })
      if (this.state.players.length === 0) {
        this.state = null
        this.stopTimer()
      }
    }, 30_000)
  }

  onMessage(message: string, sender: Party.Connection) {
    let parsed: unknown
    try {
      parsed = JSON.parse(message)
    } catch {
      this.sendError(sender, "Invalid JSON")
      return
    }

    const result = clientMessageSchema.safeParse(parsed)
    if (!result.success) {
      this.sendError(sender, "Invalid message format")
      return
    }

    const msg = result.data
    const playerId = (sender.state as { playerId?: string })?.playerId

    try {
      this.handleMessage(msg, sender, playerId)
    } catch (err) {
      console.error(`[${this.room.id}] Handler error:`, err)
      this.sendError(sender, "Wystąpił błąd serwera")
    }
  }

  private handleMessage(
    msg: ReturnType<typeof clientMessageSchema.parse>,
    sender: Party.Connection,
    playerId: string | undefined,
  ) {
    switch (msg.type) {
      case "join": {
        // Reconnect via connection state
        if (playerId && this.isPlayerInLobby(playerId)) {
          this.log(`Player ${playerId} reconnected (conn state)`)
          this.playerConnections.set(playerId, sender.id)
          if (this.state) sender.send(JSON.stringify({ type: "sync", state: this.state } satisfies ServerMessage))
          return
        }
        // Reconnect via reconnectId (page refresh)
        if (msg.reconnectId && this.isPlayerInLobby(msg.reconnectId)) {
          this.log(`Player ${msg.reconnectId} reconnected (reconnectId)`)
          sender.setState({ playerId: msg.reconnectId })
          this.playerConnections.set(msg.reconnectId, sender.id)
          if (this.state) sender.send(JSON.stringify({ type: "sync", state: this.state } satisfies ServerMessage))
          return
        }
        // New join
        if (this.password && msg.password !== this.password) {
          this.sendError(sender, "Nieprawidłowe hasło")
          return
        }
        if (this.state && this.state.players.length >= MAX_PLAYERS) {
          this.sendError(sender, "Lobby jest pełne")
          return
        }
        const newPlayerId = generatePlayerId()
        const isFirst = !this.state
        const player = { id: newPlayerId, name: msg.playerName.trim().slice(0, 20), isHost: isFirst }
        sender.setState({ playerId: newPlayerId })
        this.playerConnections.set(newPlayerId, sender.id)
        this.log(`Player joined: ${player.name} (${newPlayerId})${isFirst ? " [HOST]" : ""}`)
        if (isFirst) {
          this.state = createInitialLobby(this.room.id, player)
          if (msg.password) this.password = msg.password
          sender.send(JSON.stringify({ type: "sync", state: this.state } satisfies ServerMessage))
        } else {
          this.dispatch({ type: "join", player })
        }
        break
      }

      case "settings": {
        if (!this.state || !playerId || playerId !== this.state.hostId) return
        if (this.state.status !== "waiting") return
        this.dispatch({ type: "settings", settings: { categoryId: msg.categoryId, targetScore: msg.targetScore } })
        break
      }

      case "start_game": {
        if (!this.state || !playerId || playerId !== this.state.hostId) return
        if (this.state.status !== "waiting" || !this.state.settings.categoryId) return
        this.log("Game starting!")
        this.loadQuestions()
        const questions = this.questionPool.slice(0, 1)
        this.questionIndex = 1
        this.dispatch({ type: "start_game", questions })
        break
      }

      case "answer": {
        if (!this.state || !playerId || this.state.status !== "playing" || !this.state.game) return
        const activePlayer = this.state.players[this.state.game.currentPlayerIndex]
        if (!activePlayer || activePlayer.id !== playerId) return
        this.log(`Answer from ${activePlayer.name}: ${msg.answer}`)
        this.dispatch({ type: "answer", playerId, answer: msg.answer })
        // Don't auto-advance — wait for client "next_turn" message
        break
      }

      case "next_turn": {
        if (!this.state || !playerId || this.state.status !== "playing") return
        this.nextTurn()
        break
      }

      case "pause": {
        if (!this.state || !playerId || this.state.status !== "playing") return
        this.dispatch({ type: "pause", playerId })
        break
      }

      case "resume": {
        if (!this.state || !playerId || playerId !== this.state.hostId || this.state.status !== "paused") return
        this.dispatch({ type: "resume" })
        if (this.state.game?.currentQuestion) {
          const ap = this.state.players[this.state.game.currentPlayerIndex]
          if (ap) {
            this.room.broadcast(JSON.stringify({
              type: "new_turn",
              activePlayerId: ap.id,
              question: this.state.game.currentQuestion,
              turnNumber: this.state.game!.turnNumber,
            } satisfies ServerMessage))
          }
        }
        break
      }

      case "play_again": {
        if (!this.state || !playerId || playerId !== this.state.hostId) return
        if (this.state.status !== "finished") return
        this.log("Returning to lobby")
        this.stopTimer()
        this.state = { ...this.state, status: "waiting", game: null }
        this.room.broadcast(JSON.stringify({ type: "sync", state: this.state } satisfies ServerMessage))
        break
      }

      case "transfer_host": {
        if (!this.state || !playerId || playerId !== this.state.hostId) return
        if (!this.state.players.some(p => p.id === msg.playerId) || msg.playerId === playerId) return
        this.log(`Host transferred to ${msg.playerId}`)
        this.state = {
          ...this.state,
          hostId: msg.playerId,
          players: this.state.players.map(p => ({ ...p, isHost: p.id === msg.playerId })),
        }
        this.room.broadcast(JSON.stringify({ type: "sync", state: this.state } satisfies ServerMessage))
        break
      }

      case "kick": {
        if (!this.state || !playerId || playerId !== this.state.hostId) return
        if (msg.playerId === playerId) return
        this.log(`Kicking player ${msg.playerId}`)
        const kickedConn = this.getConnection(msg.playerId)
        if (kickedConn) {
          kickedConn.send(JSON.stringify({ type: "error", message: "Zostałeś wyrzucony z lobby" } satisfies ServerMessage))
          kickedConn.close()
        }
        this.dispatch({ type: "leave", playerId: msg.playerId })
        this.playerConnections.delete(msg.playerId)
        break
      }
    }
  }
}

LobbyServer satisfies Party.Worker
