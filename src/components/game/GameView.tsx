"use client"

import { useState, useCallback, useEffect, useRef } from "react"
import { useGameStore } from "@/stores/gameStore"
import { Button } from "@/components/ui/button"
import { ScoreBoard } from "./ScoreBoard"
import { PlayerQueue } from "./PlayerQueue"
import { Timer } from "./Timer"
import { QuestionCard } from "./QuestionCard"
import { TurnResult } from "./TurnResult"
import { PauseOverlay } from "./PauseOverlay"
import { GameOver } from "./GameOver"
import { sounds } from "@/lib/sounds"
import { TIMER_DURATION } from "@/shared/constants"
import type { ClientMessage, ServerMessage } from "@/shared/types"

interface GameViewProps {
  send: (msg: ClientMessage) => void
  addMessageListener: (listener: (msg: ServerMessage) => void) => () => void
}

export function GameView({ send, addMessageListener }: GameViewProps) {
  const status = useGameStore(s => s.lobby?.status)
  const question = useGameStore(s => s.lobby?.game?.currentQuestion)
  const isMyTurn = useGameStore(s => s.isMyTurn)
  const lastTurnResult = useGameStore(s => s.lastTurnResult)
  const [timerSeconds, setTimerSeconds] = useState(TIMER_DURATION)
  const [showResult, setShowResult] = useState(false)
  const [showGameOver, setShowGameOver] = useState(false)
  const hasPlayedStart = useRef(false)

  useEffect(() => {
    if (status === "playing" && !hasPlayedStart.current) {
      sounds.gameStart()
      hasPlayedStart.current = true
    }
  }, [status])

  useEffect(() => {
    if (isMyTurn && question) sounds.yourTurn()
  }, [isMyTurn, question])

  useEffect(() => {
    const unsub = addMessageListener((msg: ServerMessage) => {
      if (msg.type === "timer") setTimerSeconds(msg.seconds)
    })
    return unsub
  }, [addMessageListener])

  // Show turn result when it arrives (even if game is over)
  useEffect(() => {
    if (lastTurnResult) {
      setShowResult(true)
      setShowGameOver(false)
    }
  }, [lastTurnResult])

  // Reset on new question
  useEffect(() => {
    if (question) {
      setShowResult(false)
      setTimerSeconds(TIMER_DURATION)
    }
  }, [question])

  const handleResultDone = useCallback(() => {
    setShowResult(false)
    if (status === "finished") {
      setShowGameOver(true)
    } else {
      // Ask server for next turn
      send({ type: "next_turn" })
    }
  }, [status, send])

  // Show GameOver only after player dismissed the last turn result
  if (showGameOver && status === "finished") {
    return <GameOver send={send} />
  }

  return (
    <div className="space-y-4 max-w-lg mx-auto">
      {status === "paused" && <PauseOverlay send={send} />}

      <ScoreBoard />
      {!showResult && <PlayerQueue />}

      {!showResult && (
        <div className="flex justify-center">
          <Button
            variant="outline"
            size="sm"
            onClick={() => { sounds.pause(); send({ type: "pause" }) }}
            disabled={status !== "playing"}
          >
            ⏸️ Pauza
          </Button>
        </div>
      )}

      {showResult && lastTurnResult ? (
        <TurnResult
          {...lastTurnResult}
          isGameOver={status === "finished"}
          onDone={handleResultDone}
        />
      ) : question ? (
        <>
          <Timer seconds={timerSeconds} />
          <QuestionCard question={question} isMyTurn={isMyTurn} send={send} />
        </>
      ) : (
        <div className="text-center py-8 text-muted-foreground animate-pulse">
          Przygotowywanie pytania...
        </div>
      )}
    </div>
  )
}
