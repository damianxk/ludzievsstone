"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { CODE_LENGTH } from "@/shared/constants"

export function JoinLobbyForm() {
  const [playerName, setPlayerName] = useState("")
  const [code, setCode] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  const isCodeValid = code.trim().length === CODE_LENGTH

  const handleJoin = () => {
    if (!playerName.trim() || !isCodeValid || loading) return
    setLoading(true)

    const params = new URLSearchParams({ name: playerName.trim() })
    if (password.trim()) {
      params.set("password", password.trim())
    }

    router.push(`/lobby/${code.trim().toUpperCase()}?${params.toString()}`)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Dołącz do gry</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="join-name">Twoje imię</Label>
          <Input
            id="join-name"
            placeholder="Wpisz imię..."
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            maxLength={20}
            autoComplete="off"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="join-code">Kod lobby</Label>
          <Input
            id="join-code"
            placeholder="np. ABCD12"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
            maxLength={CODE_LENGTH}
            className="font-mono text-center text-lg tracking-widest"
            autoComplete="off"
          />
          {code.length > 0 && !isCodeValid && (
            <p className="text-xs text-muted-foreground">
              Kod musi mieć {CODE_LENGTH} znaków ({code.length}/{CODE_LENGTH})
            </p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="join-password">
            Hasło <span className="text-muted-foreground font-normal">(jeśli wymagane)</span>
          </Label>
          <Input
            id="join-password"
            type="password"
            placeholder="Hasło lobby..."
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            maxLength={50}
            onKeyDown={(e) => e.key === "Enter" && handleJoin()}
          />
        </div>
        <Button
          onClick={handleJoin}
          disabled={!playerName.trim() || !isCodeValid || loading}
          variant="outline"
          className="w-full"
        >
          {loading ? (
            <span className="flex items-center gap-2">
              <span className="inline-block w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
              Dołączanie...
            </span>
          ) : (
            "Dołącz"
          )}
        </Button>
      </CardContent>
    </Card>
  )
}
