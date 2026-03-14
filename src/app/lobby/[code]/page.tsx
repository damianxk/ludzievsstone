"use client"

import { useEffect, useState } from "react"
import dynamic from "next/dynamic"
import { useParams, useSearchParams, useRouter } from "next/navigation"
import { usePartySocket } from "@/hooks/usePartySocket"
import { useGameStore } from "@/stores/gameStore"
import { Button } from "@/components/ui/button"

const LobbyView = dynamic(() =>
  import("@/components/lobby/LobbyView").then(m => ({ default: m.LobbyView })),
  { loading: () => <LoadingSkeleton text="Ładowanie lobby..." /> }
)

const GameView = dynamic(() =>
  import("@/components/game/GameView").then(m => ({ default: m.GameView })),
  { ssr: false, loading: () => <LoadingSkeleton text="Ładowanie gry..." /> }
)

function LoadingSkeleton({ text }: { text: string }) {
  return (
    <div className="max-w-lg mx-auto text-center py-16">
      <div className="inline-block w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mb-4" />
      <p className="text-muted-foreground">{text}</p>
    </div>
  )
}

export default function LobbyPage() {
  const params = useParams()
  const searchParams = useSearchParams()
  const router = useRouter()
  const code = params.code as string

  const playerName = searchParams.get("name") || "Gracz"
  const password = searchParams.get("password") || undefined

  const { send, addMessageListener } = usePartySocket(code)
  const lobby = useGameStore(s => s.lobby)
  const connected = useGameStore(s => s.connected)
  const status = useGameStore(s => s.lobby?.status)
  const [joined, setJoined] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [joinFailed, setJoinFailed] = useState(false)

  // Join lobby once connected
  useEffect(() => {
    if (connected && !joined) {
      send({ type: "join", playerName, password })
      setJoined(true)
    }
  }, [connected, joined, send, playerName, password])

  // Listen for errors
  useEffect(() => {
    const unsub = addMessageListener((msg) => {
      if (msg.type === "error") {
        setError(msg.message)
        if (!useGameStore.getState().lobby) setJoinFailed(true)
      }
    })
    return unsub
  }, [addMessageListener])

  // Auto-dismiss non-fatal errors
  useEffect(() => {
    if (!error || joinFailed) return
    const timer = setTimeout(() => setError(null), 5000)
    return () => clearTimeout(timer)
  }, [error, joinFailed])

  const goBack = () => router.push("/")

  if (!connected) {
    return (
      <div className="max-w-lg mx-auto text-center py-16 space-y-4">
        <div className="inline-block w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-muted-foreground">Łączenie z lobby <span className="font-mono font-bold">{code}</span>...</p>
        <Button variant="ghost" size="sm" onClick={goBack}>Wróć na stronę główną</Button>
      </div>
    )
  }

  if (!lobby) {
    return (
      <div className="max-w-lg mx-auto text-center py-16 space-y-4">
        {joinFailed ? (
          <>
            <div className="text-4xl">❌</div>
            <p className="text-destructive font-medium">{error}</p>
            <Button onClick={goBack}>Wróć na stronę główną</Button>
          </>
        ) : (
          <>
            <div className="inline-block w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            <p className="text-muted-foreground">Dołączanie do lobby...</p>
            <Button variant="ghost" size="sm" onClick={goBack}>Anuluj</Button>
          </>
        )}
      </div>
    )
  }

  return (
    <div>
      {error && (
        <div className="max-w-lg mx-auto mb-4 p-3 bg-destructive/10 text-destructive rounded-md text-center text-sm animate-in fade-in slide-in-from-top-2 duration-300">
          {error}
        </div>
      )}
      {status === "waiting" ? (
        <LobbyView send={send} />
      ) : (
        <GameView send={send} addMessageListener={addMessageListener} />
      )}
    </div>
  )
}
