"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { generateLobbyCode } from "@/shared/constants"

export function CreateLobbyForm() {
  const [playerName, setPlayerName] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  const handleCreate = () => {
    if (!playerName.trim() || loading) return
    setLoading(true)

    const code = generateLobbyCode()
    const params = new URLSearchParams({
      name: playerName.trim(),
      host: "1",
    })
    if (password.trim()) {
      params.set("password", password.trim())
    }

    router.push(`/lobby/${code}?${params.toString()}`)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Stwórz lobby</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="create-name">Twoje imię</Label>
          <Input
            id="create-name"
            placeholder="Wpisz imię..."
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            maxLength={20}
            onKeyDown={(e) => e.key === "Enter" && handleCreate()}
            autoComplete="off"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="create-password">
            Hasło <span className="text-muted-foreground font-normal">(opcjonalne)</span>
          </Label>
          <Input
            id="create-password"
            type="password"
            placeholder="Zostaw puste dla otwartego lobby"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            maxLength={50}
            onKeyDown={(e) => e.key === "Enter" && handleCreate()}
          />
        </div>
        <Button onClick={handleCreate} disabled={!playerName.trim() || loading} className="w-full">
          {loading ? (
            <span className="flex items-center gap-2">
              <span className="inline-block w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
              Tworzenie...
            </span>
          ) : (
            "Stwórz lobby"
          )}
        </Button>
      </CardContent>
    </Card>
  )
}
