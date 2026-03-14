"use client"

import { useEffect, useRef } from "react"
import { TIMER_DURATION } from "@/shared/constants"
import { sounds } from "@/lib/sounds"

interface TimerProps {
  seconds: number
}

export function Timer({ seconds }: TimerProps) {
  const percentage = (seconds / TIMER_DURATION) * 100
  const isLow = seconds <= 5
  const isCritical = seconds <= 3
  const prevSeconds = useRef(seconds)

  // Play tick sounds for last 5 seconds
  useEffect(() => {
    if (seconds !== prevSeconds.current && seconds <= 5 && seconds > 0) {
      if (seconds <= 3) {
        sounds.tickUrgent()
      } else {
        sounds.tick()
      }
    }
    prevSeconds.current = seconds
  }, [seconds])

  return (
    <div className="w-full max-w-xs mx-auto">
      <div className="flex justify-between text-sm mb-1">
        <span
          className={
            isCritical
              ? "text-red-500 font-bold text-lg animate-pulse"
              : isLow
                ? "text-red-500 font-bold"
                : "text-muted-foreground"
          }
        >
          {seconds}s
        </span>
        {isLow && (
          <span className="text-red-500 text-xs animate-pulse">Czas ucieka!</span>
        )}
      </div>
      <div className="h-3 bg-muted rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-1000 ease-linear ${
            isCritical
              ? "bg-red-600 animate-pulse"
              : isLow
                ? "bg-red-500"
                : percentage > 50
                  ? "bg-primary"
                  : "bg-yellow-500"
          }`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  )
}
