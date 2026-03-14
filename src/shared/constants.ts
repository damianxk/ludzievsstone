export const TIMER_DURATION = 15
export const MAX_PLAYERS = 10
export const CODE_LENGTH = 6
export const DEFAULT_TARGET_SCORE = 5
export const QUESTIONS_BATCH_SIZE = 20
export const MIN_PLAYERS_TO_START = 1

export const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789" // no I/O/0/1 to avoid confusion

export function generateLobbyCode(): string {
  let code = ""
  for (let i = 0; i < CODE_LENGTH; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]
  }
  return code
}

export function generatePlayerId(): string {
  return Math.random().toString(36).substring(2, 10)
}
