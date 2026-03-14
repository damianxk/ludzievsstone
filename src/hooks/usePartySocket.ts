"use client"

import { useEffect, useRef, useCallback } from "react"
import PartySocket from "partysocket"
import { useGameStore } from "@/stores/gameStore"
import type { ClientMessage, ServerMessage } from "@/shared/types"

const PARTYKIT_HOST = process.env.NEXT_PUBLIC_PARTYKIT_HOST || "localhost:1999"

type MessageListener = (msg: ServerMessage) => void

function getStoredPlayerId(lobbyCode: string): string | null {
  try {
    return sessionStorage.getItem(`stone-game-player-${lobbyCode}`)
  } catch {
    return null
  }
}

function storePlayerId(lobbyCode: string, playerId: string) {
  try {
    sessionStorage.setItem(`stone-game-player-${lobbyCode}`, playerId)
  } catch {}
}

export function usePartySocket(lobbyCode: string | null) {
  const socketRef = useRef<PartySocket | null>(null)
  const listenersRef = useRef<Set<MessageListener>>(new Set())
  const pendingJoinRef = useRef<ClientMessage | null>(null)

  useEffect(() => {
    if (!lobbyCode) return

    const socket = new PartySocket({
      host: PARTYKIT_HOST,
      room: lobbyCode,
      party: "lobby",
    })

    socketRef.current = socket

    socket.addEventListener("open", () => {
      useGameStore.getState().setConnected(true)
      if (pendingJoinRef.current) {
        socket.send(JSON.stringify(pendingJoinRef.current))
      }
    })

    socket.addEventListener("message", (event) => {
      try {
        const msg: ServerMessage = JSON.parse(event.data)

        if (msg.type === "sync") {
          // Determine my player ID
          const currentId = useGameStore.getState().myPlayerId
          const storedId = getStoredPlayerId(lobbyCode)

          let myId = currentId
          if (!myId && storedId && msg.state.players.some(p => p.id === storedId)) {
            // Reconnect from sessionStorage
            myId = storedId
          } else if (!myId) {
            // New join — I'm the last player added
            const lastPlayer = msg.state.players[msg.state.players.length - 1]
            if (lastPlayer) {
              myId = lastPlayer.id
              storePlayerId(lobbyCode, lastPlayer.id)
            }
          }

          // Set myPlayerId FIRST, then handle sync so isHost computes correctly
          if (myId) {
            useGameStore.setState({ myPlayerId: myId })
          }
        }

        useGameStore.getState().handleServerMessage(msg)

        for (const listener of listenersRef.current) {
          listener(msg)
        }
      } catch {
        // ignore
      }
    })

    socket.addEventListener("close", () => {
      useGameStore.getState().setConnected(false)
    })

    return () => {
      socket.close()
      socketRef.current = null
      useGameStore.getState().reset()
    }
  }, [lobbyCode])

  const send = useCallback((msg: ClientMessage) => {
    if (msg.type === "join") {
      const storedId = lobbyCode ? getStoredPlayerId(lobbyCode) : null
      if (storedId) {
        msg = { ...msg, reconnectId: storedId }
      }
      pendingJoinRef.current = msg
    }

    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify(msg))
    }
  }, [lobbyCode])

  const addMessageListener = useCallback((listener: MessageListener) => {
    listenersRef.current.add(listener)
    return () => { listenersRef.current.delete(listener) }
  }, [])

  return { send, addMessageListener }
}
