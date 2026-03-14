import { z } from "zod"
import {
  clientMessageSchema,
  lobbyStateSchema,
  playerSchema,
  scoreSchema,
  questionSchema,
  gameSettingsSchema,
  gameStateSchema,
} from "./schemas"

export type ClientMessage = z.infer<typeof clientMessageSchema>
export type LobbyState = z.infer<typeof lobbyStateSchema>
export type Player = z.infer<typeof playerSchema>
export type Score = z.infer<typeof scoreSchema>
export type Question = z.infer<typeof questionSchema>
export type GameSettings = z.infer<typeof gameSettingsSchema>
export type GameState = z.infer<typeof gameStateSchema>

// Server → Client events
export type ServerMessage =
  | { type: "sync"; state: LobbyState }
  | { type: "player_joined"; player: Player }
  | { type: "player_left"; playerId: string }
  | { type: "settings_changed"; settings: GameSettings }
  | { type: "game_started" }
  | { type: "new_turn"; activePlayerId: string; question: Question; turnNumber: number }
  | { type: "turn_result"; activePlayerId: string; playerAnswer: number; stoneAnswer: number; correctAnswer: number; playerCorrect: boolean; stoneCorrect: boolean; score: Score }
  | { type: "game_over"; winner: "humans" | "stone"; finalScore: Score }
  | { type: "timer"; seconds: number }
  | { type: "paused"; pausedBy: string }
  | { type: "resumed" }
  | { type: "error"; message: string }

// Game action — input to the game reducer
export type GameAction =
  | { type: "join"; player: Player }
  | { type: "leave"; playerId: string }
  | { type: "settings"; settings: Partial<GameSettings> }
  | { type: "start_game"; questions: Question[] }
  | { type: "answer"; playerId: string; answer: 0 | 1 | 2 }
  | { type: "timeout" }
  | { type: "pause"; playerId: string }
  | { type: "resume" }
  | { type: "play_again"; questions: Question[] }

// Side effects emitted by the reducer
export type SideEffect =
  | { type: "broadcast"; message: ServerMessage }
  | { type: "send"; to: string; message: ServerMessage }
  | { type: "start_timer" }
  | { type: "stop_timer" }
  | { type: "reset_timer" }

export interface Category {
  id: string
  name: string
  icon: string
  color: string
}
