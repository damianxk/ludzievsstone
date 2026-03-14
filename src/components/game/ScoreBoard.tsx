"use client"

import { useEffect, useRef, useState } from "react"
import { useGameStore } from "@/stores/gameStore"

export function ScoreBoard() {
  const score = useGameStore(s => s.lobby?.game?.score)
  const targetScore = useGameStore(s => s.lobby?.settings.targetScore)
  const [humanPop, setHumanPop] = useState(false)
  const [stonePop, setStonePop] = useState(false)
  const prevScore = useRef(score)

  useEffect(() => {
    if (!score || !prevScore.current) {
      prevScore.current = score
      return
    }
    if (score.humans !== prevScore.current.humans) {
      setHumanPop(true)
      setTimeout(() => setHumanPop(false), 400)
    }
    if (score.stone !== prevScore.current.stone) {
      setStonePop(true)
      setTimeout(() => setStonePop(false), 400)
    }
    prevScore.current = score
  }, [score])

  if (!score) return null

  return (
    <div className="flex items-center justify-center gap-8 py-4">
      <div className="text-center">
        <p className="text-xs uppercase tracking-wider text-muted-foreground mb-1">Ludzie</p>
        <p
          className={`text-5xl font-bold text-green-500 transition-transform duration-300 ${
            humanPop ? "scale-125" : "scale-100"
          }`}
        >
          {score.humans}
        </p>
        <div className="mt-1 h-1.5 w-16 mx-auto bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-green-500 rounded-full transition-all duration-500"
            style={{ width: `${(score.humans / (targetScore ?? 5)) * 100}%` }}
          />
        </div>
      </div>

      <div className="text-center flex flex-col items-center">
        <p className="text-xs text-muted-foreground">do {targetScore}</p>
        <p className="text-3xl font-light text-muted-foreground">vs</p>
      </div>

      <div className="text-center">
        <p className="text-xs uppercase tracking-wider text-muted-foreground mb-1">Kamień</p>
        <p
          className={`text-5xl font-bold text-red-500 transition-transform duration-300 ${
            stonePop ? "scale-125" : "scale-100"
          }`}
        >
          {score.stone}
        </p>
        <div className="mt-1 h-1.5 w-16 mx-auto bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-red-500 rounded-full transition-all duration-500"
            style={{ width: `${(score.stone / (targetScore ?? 5)) * 100}%` }}
          />
        </div>
      </div>
    </div>
  )
}
