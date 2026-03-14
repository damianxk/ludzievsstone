"use client"

import { useEffect, useState } from "react"

interface StoneAnimationProps {
  phase: "rolling" | "result"
}

export function StoneAnimation({ phase }: StoneAnimationProps) {
  const [rotation, setRotation] = useState(0)

  useEffect(() => {
    if (phase !== "rolling") return

    let frame: number
    let angle = 0
    const animate = () => {
      angle += 12
      setRotation(angle)
      frame = requestAnimationFrame(animate)
    }
    frame = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(frame)
  }, [phase])

  if (phase === "rolling") {
    return (
      <div className="relative w-24 h-24 mx-auto">
        {/* Shadow */}
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-16 h-3 bg-black/10 rounded-full animate-pulse" />
        {/* Rolling stone */}
        <div
          className="text-7xl leading-none select-none"
          style={{
            transform: `rotate(${rotation}deg)`,
            display: "inline-block",
          }}
        >
          🪨
        </div>
        {/* Dust particles */}
        <div className="absolute bottom-1 left-2 w-2 h-2 rounded-full bg-muted-foreground/20 animate-ping" />
        <div className="absolute bottom-2 right-3 w-1.5 h-1.5 rounded-full bg-muted-foreground/15 animate-ping delay-75" />
        <div className="absolute bottom-0 left-6 w-1 h-1 rounded-full bg-muted-foreground/10 animate-ping delay-150" />
      </div>
    )
  }

  return (
    <div className="w-24 h-24 mx-auto flex items-center justify-center">
      <div className="text-7xl animate-in zoom-in-50 duration-300">🪨</div>
    </div>
  )
}
