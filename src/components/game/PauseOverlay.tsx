"use client"

import { useGameStore, useIsHost } from "@/stores/gameStore"
import { Button } from "@/components/ui/button"
import { sounds } from "@/lib/sounds"
import type { ClientMessage } from "@/shared/types"

interface PauseOverlayProps {
  send: (msg: ClientMessage) => void
}

export function PauseOverlay({ send }: PauseOverlayProps) {
  const pausedBy = useGameStore(s => s.lobby?.game?.pausedBy)
  const isHost = useIsHost()

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 animate-in fade-in duration-200">
      <div className="bg-card rounded-xl p-8 text-center space-y-4 max-w-sm mx-4 shadow-2xl animate-in zoom-in-95 duration-300">
        <div className="text-5xl">⏸️</div>
        <h2 className="text-2xl font-bold">Gra wstrzymana</h2>
        <p className="text-muted-foreground">
          Zapauzował(a): <span className="font-medium text-foreground">{pausedBy}</span>
        </p>
        {isHost ? (
          <Button
            onClick={() => {
              sounds.resume()
              send({ type: "resume" })
            }}
            size="lg"
            className="w-full"
          >
            Wznów grę
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">Czekaj aż host wznowi grę...</p>
        )}
      </div>
    </div>
  )
}
