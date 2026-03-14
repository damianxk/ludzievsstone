import { create } from "zustand"
import type { LobbyState, ServerMessage } from "@/shared/types"

interface GameStore {
  lobby: LobbyState | null
  myPlayerId: string | null
  connected: boolean
  activePlayerId: string | null
  isMyTurn: boolean
  lastTurnResult: null | {
    playerAnswer: number
    stoneAnswer: number
    correctAnswer: number
    playerCorrect: boolean
    stoneCorrect: boolean
    activePlayerName: string
    questionOptions: [string, string, string]
  }

  setConnected: (connected: boolean) => void
  setMyPlayerId: (id: string) => void
  handleServerMessage: (msg: ServerMessage) => void
  reset: () => void
}

export const useGameStore = create<GameStore>((set, get) => ({
  lobby: null,
  myPlayerId: null,
  connected: false,
  activePlayerId: null,
  isMyTurn: false,
  lastTurnResult: null,

  setConnected: (connected) => set({ connected }),
  setMyPlayerId: (id) => set({ myPlayerId: id }),

  handleServerMessage: (msg) => {
    const state = get()

    switch (msg.type) {
      case "sync": {
        const lobby = msg.state
        const myId = state.myPlayerId
        const activeId = lobby.game
          ? lobby.players[lobby.game.currentPlayerIndex]?.id ?? null
          : null
        set({
          lobby,
          activePlayerId: activeId,
          isMyTurn: activeId === myId,
          lastTurnResult: null,
        })
        break
      }

      case "player_joined": {
        if (!state.lobby) break
        set({ lobby: { ...state.lobby, players: [...state.lobby.players, msg.player] } })
        break
      }

      case "player_left": {
        if (!state.lobby) break
        const players = state.lobby.players.filter(p => p.id !== msg.playerId)
        const newHostId = msg.playerId === state.lobby.hostId && players.length > 0
          ? players[0].id : state.lobby.hostId
        if (players.length > 0) players[0] = { ...players[0], isHost: players[0].id === newHostId }
        set({ lobby: { ...state.lobby, players, hostId: newHostId } })
        break
      }

      case "settings_changed": {
        if (!state.lobby) break
        set({ lobby: { ...state.lobby, settings: msg.settings } })
        break
      }

      case "game_started": {
        if (!state.lobby) break
        set({
          lobby: {
            ...state.lobby,
            status: "playing",
            game: { score: { humans: 0, stone: 0 }, currentPlayerIndex: 0, currentQuestion: null, turnNumber: 1, pausedBy: null },
          },
          lastTurnResult: null,
        })
        break
      }

      case "new_turn": {
        if (!state.lobby) break
        const playerIdx = state.lobby.players.findIndex(p => p.id === msg.activePlayerId)
        set({
          lobby: {
            ...state.lobby,
            status: "playing",
            game: state.lobby.game
              ? { ...state.lobby.game, currentPlayerIndex: playerIdx >= 0 ? playerIdx : 0, currentQuestion: msg.question, turnNumber: msg.turnNumber }
              : null,
          },
          activePlayerId: msg.activePlayerId,
          isMyTurn: msg.activePlayerId === state.myPlayerId,
          lastTurnResult: null,
        })
        break
      }

      case "turn_result": {
        if (!state.lobby?.game) break
        const player = state.lobby.players.find(p => p.id === msg.activePlayerId)
        const options = state.lobby.game.currentQuestion?.options ?? ["?", "?", "?"]
        set({
          lobby: { ...state.lobby, game: { ...state.lobby.game, score: msg.score } },
          lastTurnResult: {
            playerAnswer: msg.playerAnswer,
            stoneAnswer: msg.stoneAnswer,
            correctAnswer: msg.correctAnswer,
            playerCorrect: msg.playerCorrect,
            stoneCorrect: msg.stoneCorrect,
            activePlayerName: player?.name ?? "Gracz",
            questionOptions: options as [string, string, string],
          },
        })
        break
      }

      case "game_over": {
        if (!state.lobby) break
        set({
          lobby: {
            ...state.lobby,
            status: "finished",
            game: state.lobby.game ? { ...state.lobby.game, score: msg.finalScore, currentQuestion: null } : null,
          },
          activePlayerId: null,
          isMyTurn: false,
        })
        break
      }

      case "paused": {
        if (!state.lobby?.game) break
        set({ lobby: { ...state.lobby, status: "paused", game: { ...state.lobby.game, pausedBy: msg.pausedBy } } })
        break
      }

      case "resumed": {
        if (!state.lobby?.game) break
        set({ lobby: { ...state.lobby, status: "playing", game: { ...state.lobby.game, pausedBy: null } } })
        break
      }
    }
  },

  reset: () => set({
    lobby: null, myPlayerId: null, connected: false, activePlayerId: null, isMyTurn: false, lastTurnResult: null,
  }),
}))

/** Derived isHost — always correct */
export function useIsHost(): boolean {
  return useGameStore(s => s.lobby !== null && s.myPlayerId !== null && s.lobby.hostId === s.myPlayerId)
}
