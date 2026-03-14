import { z } from "zod"

// === Client → Server messages ===

export const joinMessageSchema = z.object({
  type: z.literal("join"),
  playerName: z.string().min(1).max(20),
  password: z.string().optional(),
  reconnectId: z.string().optional(),
})

export const settingsMessageSchema = z.object({
  type: z.literal("settings"),
  categoryId: z.string(),
  targetScore: z.number().int().min(1).max(50),
})

export const startGameMessageSchema = z.object({
  type: z.literal("start_game"),
})

export const answerMessageSchema = z.object({
  type: z.literal("answer"),
  answer: z.union([z.literal(0), z.literal(1), z.literal(2)]),
})

export const pauseMessageSchema = z.object({
  type: z.literal("pause"),
})

export const resumeMessageSchema = z.object({
  type: z.literal("resume"),
})

export const playAgainMessageSchema = z.object({
  type: z.literal("play_again"),
})

export const nextTurnMessageSchema = z.object({
  type: z.literal("next_turn"),
})

export const kickMessageSchema = z.object({
  type: z.literal("kick"),
  playerId: z.string(),
})

export const transferHostMessageSchema = z.object({
  type: z.literal("transfer_host"),
  playerId: z.string(),
})

export const clientMessageSchema = z.discriminatedUnion("type", [
  joinMessageSchema,
  settingsMessageSchema,
  startGameMessageSchema,
  answerMessageSchema,
  pauseMessageSchema,
  resumeMessageSchema,
  playAgainMessageSchema,
  nextTurnMessageSchema,
  kickMessageSchema,
  transferHostMessageSchema,
])

// === Server → Client messages ===

export const playerSchema = z.object({
  id: z.string(),
  name: z.string(),
  isHost: z.boolean(),
})

export const scoreSchema = z.object({
  humans: z.number(),
  stone: z.number(),
})

export const questionSchema = z.object({
  id: z.string(),
  text: z.string(),
  options: z.tuple([z.string(), z.string(), z.string()]),
  correctAnswer: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  category: z.string(),
})

export const gameSettingsSchema = z.object({
  categoryId: z.string().nullable(),
  targetScore: z.number(),
})

export const gameStateSchema = z.object({
  score: scoreSchema,
  currentPlayerIndex: z.number(),
  currentQuestion: questionSchema.nullable(),
  turnNumber: z.number(),
  pausedBy: z.string().nullable(),
})

export const lobbyStateSchema = z.object({
  code: z.string(),
  hostId: z.string(),
  players: z.array(playerSchema),
  status: z.enum(["waiting", "playing", "paused", "finished"]),
  settings: gameSettingsSchema,
  game: gameStateSchema.nullable(),
})
