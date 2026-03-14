"use client"

import { useEffect, useRef } from "react"
import { useGameStore, useIsHost } from "@/stores/gameStore"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { sounds } from "@/lib/sounds"
import type { ClientMessage } from "@/shared/types"

interface GameOverProps {
  send: (msg: ClientMessage) => void
}

export function GameOver({ send }: GameOverProps) {
  const score = useGameStore(s => s.lobby?.game?.score)
  const isHost = useIsHost()
  const hasPlayed = useRef(false)

  const humansWon = score ? score.humans > score.stone : false

  useEffect(() => {
    if (hasPlayed.current) return
    hasPlayed.current = true
    if (humansWon) sounds.gameOverWin()
    else sounds.gameOverLose()
  }, [humansWon])

  if (!score) return null

  return (
    <div className="max-w-sm mx-auto animate-in fade-in zoom-in-95 duration-500">
      <Card>
        <CardHeader className="text-center pb-2">
          <div className="text-7xl mb-3 animate-bounce">{humansWon ? "🎉" : "🪨"}</div>
          <CardTitle
            className={`text-3xl ${humansWon ? "text-green-500" : "text-red-500"}`}
          >
            {humansWon ? "Ludzie wygrywają!" : "Kamień wygrywa!"}
          </CardTitle>
          <p className="text-muted-foreground mt-1">
            {humansWon ? "Dobra robota, drużyno!" : "Kamień okazał się silniejszy..."}
          </p>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex justify-center gap-12">
            <div className="text-center">
              <p className="text-xs uppercase tracking-wider text-muted-foreground mb-1">Ludzie</p>
              <p className={`text-5xl font-bold ${humansWon ? "text-green-500" : "text-green-500/50"}`}>
                {score.humans}
              </p>
            </div>
            <div className="text-center">
              <p className="text-xs uppercase tracking-wider text-muted-foreground mb-1">Kamień</p>
              <p className={`text-5xl font-bold ${!humansWon ? "text-red-500" : "text-red-500/50"}`}>
                {score.stone}
              </p>
            </div>
          </div>

          {isHost ? (
            <Button
              onClick={() => send({ type: "play_again" })}
              className="w-full"
              size="lg"
            >
              Wróć do lobby
            </Button>
          ) : (
            <p className="text-center text-sm text-muted-foreground">
              Czekaj aż host wróci do lobby...
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
