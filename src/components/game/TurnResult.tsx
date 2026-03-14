"use client"

import { useState, useEffect } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { StoneAnimation } from "./StoneAnimation"
import { sounds } from "@/lib/sounds"

interface TurnResultProps {
  playerAnswer: number
  stoneAnswer: number
  correctAnswer: number
  playerCorrect: boolean
  stoneCorrect: boolean
  activePlayerName: string
  questionOptions: [string, string, string]
  isGameOver?: boolean
  onDone: () => void
}

export function TurnResult({
  playerAnswer, stoneAnswer, correctAnswer, playerCorrect, stoneCorrect,
  activePlayerName, questionOptions, isGameOver, onDone,
}: TurnResultProps) {
  const [phase, setPhase] = useState<"rolling" | "reveal">("rolling")
  const isTimeout = playerAnswer === -1

  const correctText = questionOptions[correctAnswer]
  const playerText = isTimeout ? null : questionOptions[playerAnswer]
  const stoneText = stoneAnswer >= 0 ? questionOptions[stoneAnswer] : null

  useEffect(() => {
    sounds.stoneRoll()
    const timer = setTimeout(() => {
      setPhase("reveal")
      if (playerCorrect) sounds.correct()
      else sounds.wrong()
    }, 1500)
    return () => clearTimeout(timer)
  }, [playerCorrect])

  return (
    <Card className="max-w-md mx-auto overflow-hidden">
      <CardContent className="py-6 text-center space-y-4">
        {phase === "rolling" ? (
          <div className="animate-in fade-in duration-300">
            <StoneAnimation phase="rolling" />
            <p className="text-muted-foreground mt-4 animate-pulse text-lg">Kamień losuje...</p>
          </div>
        ) : (
          <div className="animate-in fade-in zoom-in-95 duration-300 space-y-4">
            {/* Correct answer */}
            <div className="rounded-lg px-4 py-3 bg-primary/10 border border-primary/30">
              <p className="text-xs uppercase tracking-wider text-muted-foreground mb-1">Poprawna odpowiedź</p>
              <p className="font-bold text-primary text-lg">{correctText}</p>
            </div>

            {/* Player answer */}
            {isTimeout ? (
              <div className="rounded-lg px-4 py-3 bg-red-500/10 border border-red-500/30">
                <p className="text-xs uppercase tracking-wider text-muted-foreground mb-1">{activePlayerName}</p>
                <p className="font-semibold text-red-500">⏰ Nie odpowiedział(a)</p>
              </div>
            ) : (
              <div className={`rounded-lg px-4 py-3 ${
                playerCorrect
                  ? "bg-green-500/10 border border-green-500/30"
                  : "bg-red-500/10 border border-red-500/30"
              }`}>
                <p className="text-xs uppercase tracking-wider text-muted-foreground mb-1">{activePlayerName}</p>
                <p className={`font-semibold ${playerCorrect ? "text-green-500" : "text-red-500"}`}>
                  {playerCorrect ? "✅ " : "❌ "}{playerText}
                </p>
              </div>
            )}

            {/* Stone answer */}
            <div className={`rounded-lg px-4 py-3 ${
              stoneCorrect
                ? "bg-green-500/10 border border-green-500/30"
                : "bg-red-500/10 border border-red-500/30"
            }`}>
              <p className="text-xs uppercase tracking-wider text-muted-foreground mb-1">🪨 Kamień</p>
              <p className={`font-semibold ${stoneCorrect ? "text-green-500" : "text-red-500"}`}>
                {stoneCorrect ? "✅ " : "❌ "}{stoneText}
              </p>
            </div>

            {/* Score summary */}
            <div className="flex justify-center gap-4 text-sm font-medium pt-1">
              {playerCorrect && <span className="text-green-500">Ludzie +1</span>}
              {stoneCorrect && <span className="text-red-500">Kamień +1</span>}
              {!playerCorrect && !stoneCorrect && <span className="text-muted-foreground">Nikt nie zdobywa punktu</span>}
            </div>

            {/* Continue button */}
            <Button onClick={onDone} className="w-full mt-2" size="lg">
              {isGameOver ? "Zobacz wynik gry" : "Następne pytanie →"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
