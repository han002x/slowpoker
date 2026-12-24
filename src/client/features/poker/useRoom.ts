import { useEffect, useRef, useState } from "react"
import type { PlayerAction } from "../../../game/types"
import type { GameView, RoomView } from "../../../shared/contracts"
import { changeSchema } from "../../../shared/schemas"
import { api, formatError } from "../../lib/api"
import { supabase } from "../../lib/supabase"

type Refresh = "game" | "room"

export function useRoom(roomId: string, playerId: string) {
  const [room, setRoom] = useState<RoomView | null>(null)
  const [game, setGame] = useState<GameView | null>(null)
  const [online, setOnline] = useState<string[]>([])
  const [connection, setConnection] = useState<"connecting" | "live" | "reconnecting">("connecting")
  const [error, setError] = useState("")
  const controls = useRef<{ refresh: (kind: Refresh) => Promise<void>; applyGame: (game: GameView) => void }>(null)

  useEffect(() => {
    if (!supabase) { setError("Supabase is not configured."); return }
    const client = supabase
    let active = true
    let latestRoom: RoomView | null = null
    let latestGame: GameView | null = null
    let waiting: Refresh | null = null
    let running = false
    let timer: ReturnType<typeof setTimeout> | undefined

    function applyGame(next: GameView) {
      if (!active || next.id !== latestRoom?.game?.id || (latestGame && latestGame.version >= next.version)) return
      latestGame = next
      setGame(next)
      if (next.phase === "completed" && latestRoom?.game?.status === "playing") {
        latestRoom = { ...latestRoom, game: { id: next.id, status: "completed" } }
        setRoom(latestRoom)
      }
      clearTimeout(timer)
      if (next.deadline !== null) {
        timer = setTimeout(() => { void refresh("game") }, Math.max(150, next.deadline - next.serverTime + 120))
      }
    }

    async function refresh(kind: Refresh) {
      if (!active) return
      waiting = waiting === "room" ? waiting : kind
      if (running) return
      running = true
      while (waiting && active) {
        const task: Refresh = waiting
        waiting = null
        try {
          if (task === "room" || !latestRoom) {
            const next = await api<RoomView>(`/rooms/${roomId}`)
            if (!active) break
            if (latestRoom?.game?.id !== next.game?.id) {
              latestGame = null
              setGame(null)
              clearTimeout(timer)
            }
            latestRoom = next
            setRoom(next)
          }
          if (latestRoom.game?.id) {
            const current = await api<GameView>(`/games/${latestRoom.game.id}`)
            if (!active) break
            const unchanged = latestGame?.version === current.version
            applyGame(current)
            if (unchanged && current.deadline !== null && task === "game") {
              clearTimeout(timer)
              timer = setTimeout(() => { void refresh("game") }, Math.max(150, current.deadline - current.serverTime + 120))
            }
          }
          setError("")
        } catch (error) {
          if (active) setError(formatError(error))
        }
      }
      running = false
    }

    controls.current = { refresh, applyGame }
    const recover = () => { if (document.visibilityState === "visible") void refresh("room") }
    window.addEventListener("online", recover)
    document.addEventListener("visibilitychange", recover)
    const channel = client.channel(`room:${roomId}`, { config: { private: true, presence: { key: playerId } } })
    channel.on("broadcast", { event: "change" }, ({ payload }) => {
      const parsed = changeSchema.safeParse(payload)
      if (!parsed.success || !parsed.data.gameId || parsed.data.gameId !== latestRoom?.game?.id) {
        void refresh("room")
      } else if (!latestGame || (parsed.data.version ?? 0) > latestGame.version) {
        void refresh("game")
      }
    }).on("presence", { event: "sync" }, () => {
      if (active) setOnline(Object.keys(channel.presenceState()))
    })
    void client.realtime.setAuth().then(() => {
      if (!active) return
      channel.subscribe((status) => {
        if (!active) return
        if (status === "SUBSCRIBED") {
          setConnection("live")
          void channel.track({})
          void refresh("room")
        } else {
          setConnection("reconnecting")
          setOnline([])
        }
      })
    }).catch(() => { if (active) setConnection("reconnecting") })
    void refresh("room")

    return () => {
      active = false
      controls.current = null
      clearTimeout(timer)
      window.removeEventListener("online", recover)
      document.removeEventListener("visibilitychange", recover)
      void client.removeChannel(channel)
    }
  }, [roomId, playerId])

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
