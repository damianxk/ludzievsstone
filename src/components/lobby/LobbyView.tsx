"use client"

import { useState } from "react"
import { useGameStore, useIsHost } from "@/stores/gameStore"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { CATEGORIES } from "@/shared/questions-static"
import type { ClientMessage } from "@/shared/types"

interface LobbyViewProps {
  send: (msg: ClientMessage) => void
}

export function LobbyView({ send }: LobbyViewProps) {
  const lobby = useGameStore(s => s.lobby)
  const isHost = useIsHost()
  const myPlayerId = useGameStore(s => s.myPlayerId)
  const [copied, setCopied] = useState(false)

  if (!lobby) return null

  const selectedCategory = CATEGORIES.find(c => c.id === lobby.settings.categoryId)

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(lobby.code)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Fallback
    }
  }

  return (
    <div className="space-y-6 max-w-lg mx-auto">
      {/* Lobby Code */}
      <Card>
        <CardHeader className="text-center pb-2">
          <CardTitle className="text-sm text-muted-foreground">Kod lobby</CardTitle>
          <button
            onClick={copyCode}
            className="text-4xl font-mono font-bold tracking-widest hover:text-primary transition-colors cursor-pointer"
          >
            {lobby.code}
          </button>
          <p className="text-sm text-muted-foreground">
            {copied ? "Skopiowano!" : "Kliknij aby skopiować"}
          </p>
        </CardHeader>
      </Card>

      {/* Players */}
      <Card>
        <CardHeader>
          <CardTitle>Gracze ({lobby.players.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2">
            {lobby.players.map(player => (
              <li key={player.id} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{player.name}</span>
                  {player.isHost && (
                    <Badge variant="secondary" className="text-xs">Host</Badge>
                  )}
                  {player.id === myPlayerId && !player.isHost && (
                    <span className="text-xs text-muted-foreground">(ty)</span>
                  )}
                </div>
                {isHost && player.id !== myPlayerId && (
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={() => send({ type: "transfer_host", playerId: player.id })}
                    >
                      Przekaż hosta
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive hover:bg-destructive/10 h-7 px-2 text-xs"
                      onClick={() => send({ type: "kick", playerId: player.id })}
                    >
                      Wyrzuć
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {/* Settings (host only) */}
      {isHost && (
        <Card>
          <CardHeader>
            <CardTitle>Ustawienia gry</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Category */}
            <div className="space-y-2">
              <p className="text-sm font-medium">Kategoria</p>
              <div className="grid grid-cols-2 gap-2">
                {CATEGORIES.map(cat => (
                  <Button
                    key={cat.id}
                    variant={lobby.settings.categoryId === cat.id ? "default" : "outline"}
                    size="sm"
                    onClick={() =>
                      send({
                        type: "settings",
                        categoryId: cat.id,
                        targetScore: lobby.settings.targetScore,
                      })
                    }
                  >
                    {cat.icon} {cat.name}
                  </Button>
                ))}
              </div>
            </div>

            <Separator />

            {/* Target Score */}
            <div className="space-y-2">
              <p className="text-sm font-medium">
                Gramy do: {lobby.settings.targetScore} punktów
              </p>
              <div className="flex gap-2">
                {[3, 5, 7, 10].map(score => (
                  <Button
                    key={score}
                    variant={lobby.settings.targetScore === score ? "default" : "outline"}
                    size="sm"
                    onClick={() =>
                      send({
                        type: "settings",
                        categoryId: lobby.settings.categoryId || CATEGORIES[0].id,
                        targetScore: score,
                      })
                    }
                  >
                    {score}
                  </Button>
                ))}
              </div>
            </div>

            <Separator />

            <Button
              onClick={() => send({ type: "start_game" })}
              disabled={!lobby.settings.categoryId}
              className="w-full"
              size="lg"
            >
              Rozpocznij grę
            </Button>
            {!lobby.settings.categoryId && (
              <p className="text-sm text-muted-foreground text-center">
                Wybierz kategorię aby rozpocząć
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Non-host waiting */}
      {!isHost && (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            <p>Czekamy na hosta...</p>
            {selectedCategory && (
              <p className="mt-2">
                Kategoria: {selectedCategory.icon} {selectedCategory.name} |
                Do {lobby.settings.targetScore} punktów
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
