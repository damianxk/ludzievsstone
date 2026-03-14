"use client"

import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { isMuted, setMuted } from "@/lib/sounds"

function getIsDark(): boolean {
  if (typeof document === "undefined") return false
  return document.documentElement.classList.contains("dark")
}

function getStoredTheme(): "light" | "dark" | null {
  if (typeof window === "undefined") return null
  return localStorage.getItem("stone-game-theme") as "light" | "dark" | null
}

export function SettingsBar() {
  const [dark, setDark] = useState(false)
  const [soundOff, setSoundOff] = useState(false)

  // Initialize from localStorage on mount
  useEffect(() => {
    const stored = getStoredTheme()
    if (stored === "dark") {
      document.documentElement.classList.add("dark")
      setDark(true)
    } else if (stored === "light") {
      document.documentElement.classList.remove("dark")
      setDark(false)
    } else if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
      document.documentElement.classList.add("dark")
      setDark(true)
    }

    setSoundOff(isMuted())
  }, [])

  const toggleTheme = useCallback(() => {
    const next = !dark
    setDark(next)
    if (next) {
      document.documentElement.classList.add("dark")
      localStorage.setItem("stone-game-theme", "dark")
    } else {
      document.documentElement.classList.remove("dark")
      localStorage.setItem("stone-game-theme", "light")
    }
  }, [dark])

  const toggleSound = useCallback(() => {
    const next = !soundOff
    setSoundOff(next)
    setMuted(next)
  }, [soundOff])

  return (
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        size="sm"
        onClick={toggleSound}
        className="text-lg px-2 h-8"
        title={soundOff ? "Włącz dźwięki" : "Wycisz dźwięki"}
      >
        {soundOff ? "🔇" : "🔊"}
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={toggleTheme}
        className="text-lg px-2 h-8"
        title={dark ? "Tryb jasny" : "Tryb ciemny"}
      >
        {dark ? "☀️" : "🌙"}
      </Button>
    </div>
  )
}
