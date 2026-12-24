import { useEffect, useRef, useState } from "react"
import type { PlayerAction } from "../../../game/types"
import type { GameView, RoomSync, RoomView } from "../../../shared/contracts"
import { api, ApiError, formatError } from "../../lib/api"

type Refresh = "game" | "room" | "poll"

export function useRoom(roomId: string) {
  const [room, setRoom] = useState<RoomView | null>(null)
  const [game, setGame] = useState<GameView | null>(null)
  const [online, setOnline] = useState<string[]>([])
  const [connection, setConnection] = useState<"connecting" | "live" | "reconnecting">("connecting")
  const [error, setError] = useState("")
  const controls = useRef<{ refresh: (kind: Refresh) => Promise<void>; applyGame: (game: GameView) => void }>(null)

  useEffect(() => {
    let active = true
    let latestRoom: RoomView | null = null
    let latestGame: GameView | null = null
    let waiting: Refresh | null = null
    let running = false
    let reconnecting = false
    let pollAllowed = true
    let timer: ReturnType<typeof setTimeout> | undefined
    let pollTimer: ReturnType<typeof setTimeout> | undefined

    function applyGame(next: GameView) {
      if (!active || next.id !== latestRoom?.game?.id || (latestGame && latestGame.version > next.version)) return
      clearTimeout(timer)
      if (next.refreshAt !== null && !(latestRoom.idleMode && document.hidden)) {
        timer = setTimeout(() => { void refresh("game") }, Math.max(150, next.refreshAt - next.serverTime + 120))
      }
      if (latestGame?.version === next.version) return
      latestGame = next
      setGame(next)
      if (next.phase === "completed" && latestRoom?.game?.status === "playing") {
        latestRoom = { ...latestRoom, game: { id: next.id, status: "completed" } }
        setRoom(latestRoom)
      }
    }

    async function refresh(kind: Refresh) {
      if (!active) return
      if (kind === "poll" && (running || !pollAllowed)) return
      waiting = waiting === "room" ? "room" : kind
      if (running) return
      running = true
      while (waiting && active) {
        const task: Refresh = waiting
        waiting = null
        try {
          let version: number | null = null
          if (task !== "game" || !latestRoom || reconnecting) {
            const { room: next, online, version: serverVersion } = await api<RoomSync>(`/rooms/${roomId}/sync`, { method: "POST" })
            if (!active) break
            if (latestRoom?.game?.id !== next.game?.id) {
              latestGame = null
              setGame(null)
              clearTimeout(timer)
            }
            latestRoom = next
            setRoom(next)
            setOnline(online)
            version = serverVersion
          }
          if (latestRoom.game?.id && (task !== "poll" || reconnecting || !latestGame ||
            (version !== null && version > latestGame.version))) {
            const away = latestRoom.idleMode && document.hidden ? "?away=1" : ""
            const current = await api<GameView>(`/games/${latestRoom.game.id}${away}`)
            applyGame(current)
          }
          if (!active) break
          reconnecting = false
          pollAllowed = true
          setConnection("live")
          setError("")
        } catch (error) {
          if (active) {
            reconnecting = true
            pollAllowed = !(error instanceof ApiError && (error.status === 401 || error.status === 404))
            setConnection("reconnecting")
            setOnline([])
            setError(formatError(error))
          }
        }
      }
      running = false
    }

    controls.current = { refresh, applyGame }
    const recover = () => { if (document.visibilityState === "visible") void refresh("room") }
    window.addEventListener("online", recover)
    document.addEventListener("visibilitychange", recover)
    async function poll(kind: "room" | "poll") {
      await refresh(kind)
      if (active) pollTimer = setTimeout(() => { void poll("poll") }, 1000)
    }
    void poll("room")

    return () => {
      active = false
      controls.current = null
      clearTimeout(timer)
      clearTimeout(pollTimer)
      window.removeEventListener("online", recover)
      document.removeEventListener("visibilitychange", recover)
    }
  }, [roomId])

  return {
    room, game, error, connection, online,
    refresh: () => controls.current?.refresh("room"),
    async start() {
      await api(`/rooms/${roomId}/start`, { method: "POST" })
      await controls.current?.refresh("room")
    },
    async submit(game: GameView, action: PlayerAction) {
      try {
        const next = await api<GameView>(`/games/${game.id}/actions`, {
          method: "POST", body: { id: crypto.randomUUID(), version: game.version, action },
        })
        controls.current?.applyGame(next)
      } catch (error) {
        await controls.current?.refresh("game")
        throw error
      }
    },
  }
}
