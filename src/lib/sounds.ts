"use client"

let audioCtx: AudioContext | null = null
let muted = false

// Persist mute preference
if (typeof window !== "undefined") {
  muted = localStorage.getItem("stone-game-muted") === "true"
}

export function isMuted(): boolean {
  return muted
}

export function setMuted(value: boolean) {
  muted = value
  if (typeof window !== "undefined") {
    localStorage.setItem("stone-game-muted", String(value))
  }
}

function getCtx(): AudioContext {
  if (!audioCtx) {
    audioCtx = new AudioContext()
  }
  return audioCtx
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = "sine",
  volume = 0.15,
) {
  if (muted) return
  try {
    const ctx = getCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = type
    osc.frequency.setValueAtTime(freq, ctx.currentTime)

    gain.gain.setValueAtTime(volume, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration)

    osc.connect(gain)
    gain.connect(ctx.destination)

    osc.start(ctx.currentTime)
    osc.stop(ctx.currentTime + duration)
  } catch {
    // Audio not available
  }
}

function playNoise(duration: number, volume = 0.08) {
  if (muted) return
  try {
    const ctx = getCtx()
    const bufferSize = ctx.sampleRate * duration
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const data = buffer.getChannelData(0)

    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.max(0, 1 - i / bufferSize)
    }

    const source = ctx.createBufferSource()
    source.buffer = buffer

    const gain = ctx.createGain()
    gain.gain.setValueAtTime(volume, ctx.currentTime)

    const filter = ctx.createBiquadFilter()
    filter.type = "lowpass"
    filter.frequency.setValueAtTime(800, ctx.currentTime)

    source.connect(filter)
    filter.connect(gain)
    gain.connect(ctx.destination)

    source.start()
  } catch {
    // Audio not available
  }
}

export const sounds = {
  /** Player answers correctly — ascending cheerful notes */
  correct() {
    playTone(523, 0.15, "sine", 0.12) // C5
    setTimeout(() => playTone(659, 0.15, "sine", 0.12), 100) // E5
    setTimeout(() => playTone(784, 0.25, "sine", 0.12), 200) // G5
  },

  /** Player answers wrong or timeout — descending sad notes */
  wrong() {
    playTone(400, 0.2, "triangle", 0.1)
    setTimeout(() => playTone(300, 0.3, "triangle", 0.1), 150)
  },

  /** Timer tick for last 5 seconds */
  tick() {
    playTone(880, 0.08, "square", 0.06)
  },

  /** Critical timer — last 3 seconds, more urgent */
  tickUrgent() {
    playTone(1000, 0.06, "square", 0.08)
    setTimeout(() => playTone(1000, 0.06, "square", 0.08), 80)
  },

  /** Stone rolling sound — rumble noise */
  stoneRoll() {
    playNoise(1.0, 0.1)
    playTone(80, 0.8, "sawtooth", 0.06)
    setTimeout(() => playTone(60, 0.5, "sawtooth", 0.04), 300)
  },

  /** Game starts */
  gameStart() {
    playTone(440, 0.1, "sine", 0.1) // A4
    setTimeout(() => playTone(554, 0.1, "sine", 0.1), 120) // C#5
    setTimeout(() => playTone(659, 0.1, "sine", 0.1), 240) // E5
    setTimeout(() => playTone(880, 0.3, "sine", 0.12), 360) // A5
  },

  /** Game over — fanfare or defeat */
  gameOverWin() {
    playTone(523, 0.15, "sine", 0.12)
    setTimeout(() => playTone(659, 0.15, "sine", 0.12), 150)
    setTimeout(() => playTone(784, 0.15, "sine", 0.12), 300)
    setTimeout(() => playTone(1047, 0.4, "sine", 0.15), 450)
  },

  gameOverLose() {
    playTone(392, 0.25, "triangle", 0.1)
    setTimeout(() => playTone(349, 0.25, "triangle", 0.1), 200)
    setTimeout(() => playTone(330, 0.25, "triangle", 0.1), 400)
    setTimeout(() => playTone(262, 0.5, "triangle", 0.1), 600)
  },

  /** Button click feedback */
  click() {
    playTone(600, 0.05, "sine", 0.06)
  },

  /** New turn notification */
  yourTurn() {
    playTone(660, 0.12, "sine", 0.1)
    setTimeout(() => playTone(880, 0.18, "sine", 0.12), 120)
  },

  /** Pause */
  pause() {
    playTone(440, 0.15, "sine", 0.08)
    setTimeout(() => playTone(330, 0.2, "sine", 0.08), 120)
  },

  /** Resume */
  resume() {
    playTone(330, 0.12, "sine", 0.08)
    setTimeout(() => playTone(440, 0.18, "sine", 0.1), 100)
  },
}
