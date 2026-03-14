import type { LobbyState, GameAction, SideEffect, Player, Question } from "./types"
import { DEFAULT_TARGET_SCORE } from "./constants"

export interface ReducerResult {
  state: LobbyState
  effects: SideEffect[]
}

export function createInitialLobby(code: string, host: Player): LobbyState {
  return {
    code,
    hostId: host.id,
    players: [host],
    status: "waiting",
    settings: { categoryId: null, targetScore: DEFAULT_TARGET_SCORE },
    game: null,
  }
}

export function gameReducer(state: LobbyState, action: GameAction): ReducerResult {
  const effects: SideEffect[] = []

  switch (action.type) {
    case "join": {
      const newState: LobbyState = { ...state, players: [...state.players, action.player] }
      effects.push({ type: "broadcast", message: { type: "player_joined", player: action.player } })
      effects.push({ type: "send", to: action.player.id, message: { type: "sync", state: newState } })
      return { state: newState, effects }
    }

    case "leave": {
      const leavingPlayer = state.players.find(p => p.id === action.playerId)
      if (!leavingPlayer) return { state, effects }

      const newPlayers = state.players.filter(p => p.id !== action.playerId)
      let newState: LobbyState = { ...state, players: newPlayers }

      if (action.playerId === state.hostId && newPlayers.length > 0) {
        newPlayers[0] = { ...newPlayers[0], isHost: true }
        newState = { ...newState, hostId: newPlayers[0].id, players: newPlayers }
      }

      if (newState.game && (newState.status === "playing" || newState.status === "paused")) {
        const currentIdx = newState.game.currentPlayerIndex
        if (newPlayers.length === 0) {
          newState = { ...newState, status: "waiting", game: null }
        } else {
          newState = {
            ...newState,
            game: {
              ...newState.game,
              currentPlayerIndex: currentIdx >= newPlayers.length ? 0 : currentIdx,
            },
          }
        }
      }

      effects.push({ type: "broadcast", message: { type: "player_left", playerId: action.playerId } })
      return { state: newState, effects }
    }

    case "settings": {
      const newSettings = { ...state.settings, ...action.settings }
      const newState: LobbyState = { ...state, settings: newSettings }
      effects.push({ type: "broadcast", message: { type: "settings_changed", settings: newSettings } })
      return { state: newState, effects }
    }

    case "start_game": {
      if (state.status !== "waiting") return { state, effects }
      const firstQuestion = action.questions[0] || null
      const newState: LobbyState = {
        ...state,
        status: "playing",
        game: {
          score: { humans: 0, stone: 0 },
          currentPlayerIndex: 0,
          currentQuestion: firstQuestion,
          turnNumber: 1,
          pausedBy: null,
        },
      }
      effects.push({ type: "broadcast", message: { type: "game_started" } })
      if (firstQuestion && state.players.length > 0) {
        effects.push({
          type: "broadcast",
          message: { type: "new_turn", activePlayerId: state.players[0].id, question: firstQuestion, turnNumber: 1 },
        })
        effects.push({ type: "start_timer" })
      }
      return { state: newState, effects }
    }

    case "answer": {
      if (state.status !== "playing" || !state.game) return { state, effects }
      if (!state.game.currentQuestion) return { state, effects }
      const activePlayer = state.players[state.game.currentPlayerIndex]
      if (!activePlayer || activePlayer.id !== action.playerId) return { state, effects }

      effects.push({ type: "stop_timer" })

      const correctAnswer = state.game.currentQuestion.correctAnswer
      const stoneAnswer = Math.floor(Math.random() * 3) as 0 | 1 | 2
      const playerCorrect = action.answer === correctAnswer
      const stoneCorrect = stoneAnswer === correctAnswer
      const newScore = {
        humans: state.game.score.humans + (playerCorrect ? 1 : 0),
        stone: state.game.score.stone + (stoneCorrect ? 1 : 0),
      }

      effects.push({
        type: "broadcast",
        message: {
          type: "turn_result",
          activePlayerId: activePlayer.id,
          playerAnswer: action.answer,
          stoneAnswer,
          correctAnswer,
          playerCorrect,
          stoneCorrect,
          score: newScore,
        },
      })

      if (newScore.humans >= state.settings.targetScore || newScore.stone >= state.settings.targetScore) {
        const winner = newScore.humans >= newScore.stone ? "humans" as const : "stone" as const
        const newState: LobbyState = {
          ...state,
          status: "finished",
          game: { ...state.game, score: newScore, currentQuestion: null },
        }
        effects.push({ type: "broadcast", message: { type: "game_over", winner, finalScore: newScore } })
        return { state: newState, effects }
      }

      const nextPlayerIndex = (state.game.currentPlayerIndex + 1) % state.players.length
      const newState: LobbyState = {
        ...state,
        game: {
          ...state.game,
          score: newScore,
          currentPlayerIndex: nextPlayerIndex,
          turnNumber: state.game.turnNumber + 1,
          currentQuestion: null,
        },
      }
      return { state: newState, effects }
    }

    case "timeout": {
      if (state.status !== "playing" || !state.game) return { state, effects }
      if (!state.game.currentQuestion) return { state, effects }
      effects.push({ type: "stop_timer" })

      const correctAns = state.game.currentQuestion.correctAnswer
      const stoneAns = Math.floor(Math.random() * 3) as 0 | 1 | 2
      const stoneGotIt = stoneAns === correctAns
      const newScore = {
        humans: state.game.score.humans, // player didn't answer
        stone: state.game.score.stone + (stoneGotIt ? 1 : 0),
      }
      const activePlayer = state.players[state.game.currentPlayerIndex]

      effects.push({
        type: "broadcast",
        message: {
          type: "turn_result",
          activePlayerId: activePlayer?.id ?? "",
          playerAnswer: -1,
          stoneAnswer: stoneAns,
          correctAnswer: correctAns,
          playerCorrect: false,
          stoneCorrect: stoneGotIt,
          score: newScore,
        },
      })

      if (newScore.stone >= state.settings.targetScore) {
        const newState: LobbyState = {
          ...state,
          status: "finished",
          game: { ...state.game, score: newScore, currentQuestion: null },
        }
        effects.push({ type: "broadcast", message: { type: "game_over", winner: "stone", finalScore: newScore } })
        return { state: newState, effects }
      }

      const nextPlayerIndex = (state.game.currentPlayerIndex + 1) % state.players.length
      const newState: LobbyState = {
        ...state,
        game: {
          ...state.game,
          score: newScore,
          currentPlayerIndex: nextPlayerIndex,
          turnNumber: state.game.turnNumber + 1,
          currentQuestion: null,
        },
      }
      return { state: newState, effects }
    }

    case "pause": {
      if (state.status !== "playing" || !state.game) return { state, effects }
      const pausingPlayer = state.players.find(p => p.id === action.playerId)
      const newState: LobbyState = {
        ...state,
        status: "paused",
        game: { ...state.game, pausedBy: pausingPlayer?.name ?? action.playerId },
      }
      effects.push({ type: "stop_timer" })
      effects.push({ type: "broadcast", message: { type: "paused", pausedBy: pausingPlayer?.name ?? action.playerId } })
      return { state: newState, effects }
    }

    case "resume": {
      if (state.status !== "paused" || !state.game) return { state, effects }
      const newState: LobbyState = { ...state, status: "playing", game: { ...state.game, pausedBy: null } }
      effects.push({ type: "broadcast", message: { type: "resumed" } })
      effects.push({ type: "reset_timer" })
      return { state: newState, effects }
    }

    case "play_again": {
      if (state.status !== "finished") return { state, effects }
      const firstQuestion = action.questions[0] || null
      const newState: LobbyState = {
        ...state,
        status: "playing",
        game: {
          score: { humans: 0, stone: 0 },
          currentPlayerIndex: 0,
          currentQuestion: firstQuestion,
          turnNumber: 1,
          pausedBy: null,
        },
      }
      effects.push({ type: "broadcast", message: { type: "game_started" } })
      if (firstQuestion && state.players.length > 0) {
        effects.push({
          type: "broadcast",
          message: { type: "new_turn", activePlayerId: state.players[0].id, question: firstQuestion, turnNumber: 1 },
        })
        effects.push({ type: "start_timer" })
      }
      return { state: newState, effects }
    }

    default:
      return { state, effects }
  }
}
