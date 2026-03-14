"use client"

import { useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { sounds } from "@/lib/sounds"
import type { Question, ClientMessage } from "@/shared/types"

interface QuestionCardProps {
  question: Question
  isMyTurn: boolean
  send: (msg: ClientMessage) => void
}

export function QuestionCard({ question, isMyTurn, send }: QuestionCardProps) {
  const handleAnswer = useCallback(
    (answer: 0 | 1 | 2) => {
      if (!isMyTurn) return
      sounds.click()
      send({ type: "answer", answer })
    },
    [isMyTurn, send],
  )

  useEffect(() => {
    if (!isMyTurn) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "1") handleAnswer(0)
      else if (e.key === "2") handleAnswer(1)
      else if (e.key === "3") handleAnswer(2)
    }
    window.addEventListener("keydown", handleKey)
    return () => window.removeEventListener("keydown", handleKey)
  }, [isMyTurn, handleAnswer])

  return (
    <Card className="animate-in fade-in slide-in-from-bottom-2 duration-300">
      <CardHeader>
        <p className="text-xs text-center text-muted-foreground uppercase tracking-wider mb-1">
          {question.category}
        </p>
        <CardTitle className="text-center text-lg leading-relaxed">{question.text}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {question.options.map((option, index) => (
          <Button
            key={index}
            variant="outline"
            className={`w-full text-left justify-start h-auto py-3.5 px-4 transition-all ${
              isMyTurn
                ? "hover:scale-[1.02] hover:border-primary active:scale-[0.98]"
                : "opacity-50 pointer-events-none"
            }`}
            disabled={!isMyTurn}
            onClick={() => handleAnswer(index as 0 | 1 | 2)}
          >
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-muted font-mono text-sm mr-3 shrink-0">
              {index + 1}
            </span>
            {option}
          </Button>
        ))}
        {isMyTurn ? (
          <p className="text-center text-xs text-muted-foreground">
            Twoja tura! Kliknij lub naciśnij 1, 2, 3
          </p>
        ) : (
          <p className="text-center text-sm text-muted-foreground">
            Czekaj na swoją turę...
          </p>
        )}
      </CardContent>
    </Card>
  )
}
