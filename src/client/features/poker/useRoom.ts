import { useEffect, useMemo, useRef, useState } from "react"
import type { PlayerAction, PreTurnAction } from "../../../game/types"
import type { GameView, RoomMessage, RoomSync, RoomView } from "../../../shared/contracts"
import { chatHistoryLimit } from "../../../shared/schemas"
import type { MessageContent } from "../../../shared/schemas"
import type { PlayerStatus } from "../../components/ui"
import { api, ApiError, formatError } from "../../lib/api"

type Refresh = "game" | "room" | "poll"
export type Presence = Partial<Record<string, PlayerStatus>>
const refreshTimeoutMs = 8000

function samePreTurn(a: PreTurnAction | null, b: PreTurnAction | null) {
  if (a?.type === "raise") return b?.type === "raise" && a.amount === b.amount
  return a?.type === b?.type
}

export function useRoom(roomId: string) {
  const [room, setRoom] = useState<RoomView | null>(null)
  const [game, setGame] = useState<GameView | null>(null)
  const [messages, setMessages] = useState<RoomMessage[]>([])
  const [presence, setPresence] = useState<Presence>({})
  const [connection, setConnection] = useState<"connecting" | "live" | "reconnecting">("connecting")
  const [error, setError] = useState("")
  const [pending, setPending] = useState<{ id: string; version: number; action: PreTurnAction | null } | null>(null)
  const preTurnSeq = useRef(0)
  const preTurnWrites = useRef(Promise.resolve())
  const controls = useRef<{
    refresh: (kind: Refresh) => Promise<void>
    applyGame: (game: GameView) => void
  }>(null)

  function receive(incoming: RoomMessage[]) {
    // A send response and a poll can deliver the same message in either order.
    setMessages((current) => {
      const byVersion = new Map(current.map((message) => [message.version, message]))
      for (const message of incoming) byVersion.set(message.version, message)
      return [...byVersion.values()].sort((a, b) => a.version - b.version).slice(-chatHistoryLimit)
    })
  }

  useEffect(() => {
    let chatCursor = 0
    let active = true
    let latestRoom: RoomView | null = null
    let latestGame: GameView | null = null
    let waiting: Refresh | null = null
    let running = false
    let reconnecting = false
    let pollAllowed = true
    let timer: ReturnType<typeof setTimeout> | undefined
    let pollTimer: ReturnType<typeof setTimeout> | undefined
    let refreshRequest: AbortController | undefined

    async function requestRefresh<T>(path: string, method?: "POST") {
      const controller = new AbortController()
      refreshRequest = controller
      const timeout = setTimeout(() => {
        controller.abort(new Error("The table is taking too long to respond."))
      }, refreshTimeoutMs)
      try {
        return await api<T>(path, { method, signal: controller.signal })
      } catch (error) {
        throw controller.signal.reason ?? error
      } finally {
        clearTimeout(timeout)
        refreshRequest = undefined
      }
    }

    function applyGame(next: GameView) {
      if (!active || next.id !== latestRoom?.game?.id || (latestGame && latestGame.version > next.version)) return
      clearTimeout(timer)
      const pausesWhenAway = latestRoom.handTimeSeconds == null && latestRoom.blindMode === "minutes"
      if (next.refreshAt !== null && !(pausesWhenAway && document.hidden)) {
        timer = setTimeout(() => { void refresh("game") }, Math.max(150, next.refreshAt - next.serverTime + 120))
      }
      if (latestGame?.version === next.version && samePreTurn(latestGame.preTurn, next.preTurn)) return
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
            const params = new URLSearchParams()
            if (document.hidden) params.set("away", "1")
            if (chatCursor) params.set("after", String(chatCursor))
            const query = params.size ? `?${params}` : ""
            const { room: next, online, idle, version: serverVersion, messages } =
              await requestRefresh<RoomSync>(`/rooms/${roomId}/sync${query}`, "POST")
            if (!active) break
            // Only polls advance the cursor. A send can arrive ahead of another player's message.
            if (messages.length) {
              chatCursor = messages[messages.length - 1].version
              receive(messages)
            }
            if (latestRoom?.game?.id !== next.game?.id) {
              latestGame = null
              setGame(null)
              clearTimeout(timer)
            }
            const previousMembers = latestRoom?.members
            const membersUnchanged = previousMembers?.length === next.members.length && next.members.every((member, index) => {
              const previous = previousMembers[index]
              return member.id === previous.id && member.seat === previous.seat
                && member.name === previous.name && member.avatar === previous.avatar
            })
            latestRoom = membersUnchanged ? { ...next, members: previousMembers } : next
            setRoom(latestRoom)
            const statuses: Presence = {}
            for (const { id } of next.members) {
              statuses[id] = !online.includes(id) ? "Offline" : idle.includes(id) ? "Idle" : "Active"
            }
            setPresence((previous) => membersUnchanged && next.members.every(({ id }) => previous[id] === statuses[id])
              ? previous : statuses)
            version = serverVersion
          }
          if (latestRoom.game?.id && (task !== "poll" || reconnecting || !latestGame ||
            (version !== null && version > latestGame.version))) {
            const away = latestRoom.handTimeSeconds == null && latestRoom.blindMode === "minutes" && document.hidden ? "?away=1" : ""
            const seq = preTurnSeq.current
            const current = await requestRefresh<GameView>(`/games/${latestRoom.game.id}${away}`)
            // A read started before a private edit can return the same public version.
            if (seq === preTurnSeq.current || current.version !== latestGame?.version) applyGame(current)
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
            setPresence({})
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
      refreshRequest?.abort()
      controls.current = null
      clearTimeout(timer)
      clearTimeout(pollTimer)
      window.removeEventListener("online", recover)
      document.removeEventListener("visibilitychange", recover)
    }
  }, [roomId])

  const members = room?.members
  const tableGame = useMemo(() => {
    if (!game || !members) return game
    return {
      ...game,
      preTurn: pending?.id === game.id && pending.version === game.version ? pending.action : game.preTurn,
      players: game.players.map((player) => {
        const member = members.find(({ id }) => id === player.id)
        return member ? { ...player, name: member.name, avatar: member.avatar } : player
      }),
    }
  }, [game, members, pending])

  async function updateGame(path: string, body: unknown) {
    try {
      const next = await api<GameView>(path, { method: "POST", body })
      controls.current?.applyGame(next)
    } catch (error) {
      await controls.current?.refresh("game")
      throw error
    }
  }

  return {
    room, game: tableGame, error, connection, presence, messages,
    async sendMessage(content: MessageContent) {
      const message = await api<RoomMessage>(`/rooms/${roomId}/messages`, {
        method: "POST", body: content, signal: AbortSignal.timeout(10_000),
      })
      receive([message])
    },
    refresh: () => controls.current?.refresh("room"),
    async start() {
      await api(`/rooms/${roomId}/start`, { method: "POST" })
      await controls.current?.refresh("room")
    },
    submit(game: GameView, action: PlayerAction) {
      return updateGame(`/games/${game.id}/actions`, { id: crypto.randomUUID(), version: game.version, action })
    },
    extendTurn(game: GameView) {
      return updateGame(`/games/${game.id}/timebank`, { version: game.version })
    },
    async setPreTurn({ id, version, hand, phase }: GameView, action: PreTurnAction | null) {
      // Serialize writes so a delayed toggle cannot overwrite a subsequent Undo.
      const seq = ++preTurnSeq.current
      setPending({ id, version, action })
      const write = preTurnWrites.current.then(async () => {
        if (seq !== preTurnSeq.current) return
        const next = await api<GameView>(`/games/${id}/pre-turn`, {
          method: "PUT", body: { version, hand, phase, action }, signal: AbortSignal.timeout(refreshTimeoutMs),
        })
        if (seq === preTurnSeq.current) {
          ++preTurnSeq.current
          setPending(null)
        }
        controls.current?.applyGame(next)
      })
      preTurnWrites.current = write.catch(() => {})
      try {
        await write
      } catch (error) {
        if (seq === preTurnSeq.current) {
          setPending(null)
          await controls.current?.refresh("game")
          throw error
        }
      }
    },
  }
}
