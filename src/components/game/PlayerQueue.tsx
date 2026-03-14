"use client"

import { useGameStore } from "@/stores/gameStore"
import { Badge } from "@/components/ui/badge"

export function PlayerQueue() {
  const players = useGameStore(s => s.lobby?.players)
  const activePlayerId = useGameStore(s => s.activePlayerId)
  const myPlayerId = useGameStore(s => s.myPlayerId)

  if (!players) return null

  return (
    <div className="flex flex-wrap gap-2 justify-center py-2">
      {players.map(player => {
        const isActive = player.id === activePlayerId
        const isMe = player.id === myPlayerId
        return (
          <Badge
            key={player.id}
            variant={isActive ? "default" : "secondary"}
            className={`text-sm px-3 py-1.5 transition-all duration-300 ${
              isActive
                ? "animate-pulse ring-2 ring-primary/50 ring-offset-1 ring-offset-background"
                : "opacity-60"
            } ${isMe && !isActive ? "border border-primary/30" : ""}`}
          >
            {player.name}
            {isMe && !isActive && " (ty)"}
            {isActive && " (odpowiada)"}
          </Badge>
        )
      })}
    </div>
  )
}
