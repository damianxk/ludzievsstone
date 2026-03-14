import { describe, it, expect, vi } from "vitest"
import { gameReducer, createInitialLobby } from "./game-logic"
import type { LobbyState, Player, Question } from "./types"
import { DEFAULT_TARGET_SCORE } from "./constants"

const host: Player = { id: "host1", name: "Host", isHost: true }
const player2: Player = { id: "p2", name: "Gracz2", isHost: false }
const player3: Player = { id: "p3", name: "Gracz3", isHost: false }
const question: Question = { id: "q1", text: "Test?", options: ["A", "B", "C"], correctAnswer: 1, category: "test" }

function makeLobby(overrides: Partial<LobbyState> = {}): LobbyState {
  return { ...createInitialLobby("TEST01", host), ...overrides }
}

function makePlayingLobby(players: Player[] = [host, player2]): LobbyState {
  return {
    code: "TEST01", hostId: host.id, players, status: "playing",
    settings: { categoryId: "test", targetScore: DEFAULT_TARGET_SCORE },
    game: { score: { humans: 0, stone: 0 }, currentPlayerIndex: 0, currentQuestion: question, turnNumber: 1, pausedBy: null },
  }
}

describe("createInitialLobby", () => {
  it("creates lobby with defaults", () => {
    const lobby = createInitialLobby("ABC", host)
    expect(lobby.code).toBe("ABC")
    expect(lobby.hostId).toBe("host1")
    expect(lobby.status).toBe("waiting")
    expect(lobby.game).toBeNull()
  })
})

describe("join", () => {
  it("adds player", () => {
    const r = gameReducer(makeLobby(), { type: "join", player: player2 })
    expect(r.state.players).toHaveLength(2)
  })
  it("sends sync to new player", () => {
    const r = gameReducer(makeLobby(), { type: "join", player: player2 })
    expect(r.effects.some(e => e.type === "send" && e.to === player2.id)).toBe(true)
  })
})

describe("leave", () => {
  it("removes player", () => {
    const r = gameReducer(makeLobby({ players: [host, player2] }), { type: "leave", playerId: player2.id })
    expect(r.state.players).toHaveLength(1)
  })
  it("assigns new host", () => {
    const r = gameReducer(makeLobby({ players: [host, player2] }), { type: "leave", playerId: host.id })
    expect(r.state.hostId).toBe(player2.id)
  })
  it("adjusts currentPlayerIndex", () => {
    const s = makePlayingLobby([host, player2, player3])
    s.game!.currentPlayerIndex = 2
    const r = gameReducer(s, { type: "leave", playerId: player3.id })
    expect(r.state.game!.currentPlayerIndex).toBe(0)
  })
})

describe("settings", () => {
  it("updates and broadcasts", () => {
    const r = gameReducer(makeLobby(), { type: "settings", settings: { categoryId: "geo", targetScore: 7 } })
    expect(r.state.settings.categoryId).toBe("geo")
    expect(r.state.settings.targetScore).toBe(7)
  })
})

describe("start_game", () => {
  it("starts with correct state", () => {
    const r = gameReducer(makeLobby({ players: [host, player2] }), { type: "start_game", questions: [question] })
    expect(r.state.status).toBe("playing")
    expect(r.state.game!.currentPlayerIndex).toBe(0)
    expect(r.state.game!.score).toEqual({ humans: 0, stone: 0 })
  })
  it("emits game_started + new_turn + start_timer", () => {
    const r = gameReducer(makeLobby({ players: [host, player2] }), { type: "start_game", questions: [question] })
    const types = r.effects.map(e => e.type === "broadcast" ? (e.message as { type: string }).type : e.type)
    expect(types).toContain("game_started")
    expect(types).toContain("new_turn")
    expect(types).toContain("start_timer")
  })
})

describe("answer", () => {
  it("only active player can answer", () => {
    const r = gameReducer(makePlayingLobby(), { type: "answer", playerId: player2.id, answer: 0 })
    expect(r.effects).toEqual([])
  })
  it("stops timer", () => {
    const r = gameReducer(makePlayingLobby(), { type: "answer", playerId: host.id, answer: 0 })
    expect(r.effects[0]).toEqual({ type: "stop_timer" })
  })
  it("advances to next player", () => {
    vi.spyOn(Math, "random").mockReturnValue(0)
    const r = gameReducer(makePlayingLobby(), { type: "answer", playerId: host.id, answer: 1 })
    expect(r.state.game!.currentPlayerIndex).toBe(1)
    vi.restoreAllMocks()
  })
  it("wraps index", () => {
    const s = makePlayingLobby()
    s.game!.currentPlayerIndex = 1
    vi.spyOn(Math, "random").mockReturnValue(0)
    const r = gameReducer(s, { type: "answer", playerId: player2.id, answer: 1 })
    expect(r.state.game!.currentPlayerIndex).toBe(0)
    vi.restoreAllMocks()
  })
  it("ends game when humans win", () => {
    const s = makePlayingLobby()
    s.game!.score = { humans: DEFAULT_TARGET_SCORE - 1, stone: 0 }
    vi.spyOn(Math, "random").mockReturnValue(0) // stone picks 0, correctAnswer=1
    // Player answers 1 (correct) → humans reach target
    const r = gameReducer(s, { type: "answer", playerId: host.id, answer: 1 })
    expect(r.state.status).toBe("finished")
    vi.restoreAllMocks()
  })
  it("ends game when stone wins", () => {
    const s = makePlayingLobby()
    s.game!.score = { humans: 0, stone: DEFAULT_TARGET_SCORE - 1 }
    vi.spyOn(Math, "random").mockReturnValue(0.34) // stone picks 1 (correct), correctAnswer=1
    // Player answers 0 (wrong) → stone reaches target
    const r = gameReducer(s, { type: "answer", playerId: host.id, answer: 0 })
    expect(r.state.status).toBe("finished")
    vi.restoreAllMocks()
  })
})

describe("timeout", () => {
  it("stone can score on timeout if it picks correct", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.34) // stone picks 1 = correct
    const r = gameReducer(makePlayingLobby(), { type: "timeout" })
    expect(r.state.game!.score.stone).toBe(1)
    vi.restoreAllMocks()
  })
  it("advances player", () => {
    const r = gameReducer(makePlayingLobby(), { type: "timeout" })
    expect(r.state.game!.currentPlayerIndex).toBe(1)
  })
})

describe("pause/resume", () => {
  it("pauses", () => {
    const r = gameReducer(makePlayingLobby(), { type: "pause", playerId: host.id })
    expect(r.state.status).toBe("paused")
    expect(r.effects).toContainEqual({ type: "stop_timer" })
  })
  it("resumes", () => {
    const s = makePlayingLobby()
    s.status = "paused"
    s.game!.pausedBy = "Host"
    const r = gameReducer(s, { type: "resume" })
    expect(r.state.status).toBe("playing")
    expect(r.effects).toContainEqual({ type: "reset_timer" })
  })
})

describe("play_again", () => {
  it("resets game", () => {
    const s = makePlayingLobby()
    s.status = "finished"
    const r = gameReducer(s, { type: "play_again", questions: [question] })
    expect(r.state.status).toBe("playing")
    expect(r.state.game!.score).toEqual({ humans: 0, stone: 0 })
  })
})
