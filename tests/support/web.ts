import type { ServerWebSocket } from "bun"
import { createApp } from "../../src/server/app"
import { supabaseVerifier } from "../../src/server/middleware/auth"
import { testDatabase } from "./database"

const { db, pool } = await testDatabase()
const url = "http://127.0.0.1:3011"
const key = "sb_publishable_slowpoker_test"
type Guest = { id: string; aud: string; role: string; is_anonymous: boolean; app_metadata: object; user_metadata: object; created_at: string }
const guests = new Map<string, Guest>()
const api = createApp({ db, verifyToken: supabaseVerifier(url, key) })

interface Subscription { ref: string; key: string; present: boolean }
interface SocketData { subscriptions: Map<string, Subscription> }
type Socket = ServerWebSocket<SocketData>

const sockets = new Set<Socket>()

function send(socket: Socket, topic: string, event: string, payload: unknown, ref: string | null = null) {
  socket.send(JSON.stringify([socket.data.subscriptions.get(topic)?.ref ?? null, ref, topic, event, payload]))
}

function presence(topic: string) {
  const state: Record<string, { metas: { phx_ref: string }[] }> = {}
  for (const socket of sockets) {
    const sub = socket.data.subscriptions.get(topic)
    if (sub?.present) {
      const entry = state[sub.key] ?? { metas: [] }
      state[sub.key] = entry
      entry.metas.push({ phx_ref: sub.ref })
    }
  }
  for (const socket of sockets) {
    if (socket.data.subscriptions.has(topic)) send(socket, topic, "presence_state", state)
  }
}

const listener = await pool.connect()
await listener.query("listen slowpoker_test")
listener.on("notification", (message) => {
  if (!message.payload) return
  const { topic, event, payload } = JSON.parse(message.payload)
  const channel = `realtime:${topic}`
  for (const socket of sockets) {
    if (socket.data.subscriptions.has(channel)) send(socket, channel, "broadcast", { type: "broadcast", event, payload })
  }
})

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info, x-supabase-api-version",
}

const server = Bun.serve<SocketData>({
  port: 3011,
  hostname: "127.0.0.1",
  async fetch(request, server) {
    const { pathname } = new URL(request.url)
    if (pathname.startsWith("/api/")) return api.fetch(request)
    if (pathname.endsWith("/websocket")) {
      if (server.upgrade(request, { data: { subscriptions: new Map() } })) return
      return new Response("Upgrade required", { status: 426 })
    }
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers })
    if (pathname === "/auth/v1/signup" && request.method === "POST") {
      const id = crypto.randomUUID()
      const expiresAt = Math.floor(Date.now() / 1000) + 3600
      const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url")
      const token = `${part({ alg: "HS256", typ: "JWT" })}.${part({ sub: id, exp: expiresAt, role: "authenticated" })}.${crypto.randomUUID()}`
      const user: Guest = {
        id, aud: "authenticated", role: "authenticated", is_anonymous: true,
        app_metadata: { provider: "anonymous" }, user_metadata: {}, created_at: new Date().toISOString(),
      }
      guests.set(token, user)
      await pool.query("insert into auth.users (id) values ($1)", [id])
      return Response.json({ user, access_token: token, refresh_token: crypto.randomUUID(),
        token_type: "bearer", expires_in: 3600, expires_at: expiresAt }, { headers })
    }
    if (pathname === "/auth/v1/user") {
      const user = guests.get(request.headers.get("Authorization")?.slice(7) ?? "")
      return Response.json(user ?? { message: "Invalid guest token" }, { headers, status: user ? 200 : 401 })
    }
    return new Response("Not found", { status: 404, headers })
  },
  websocket: {
    open(socket) { sockets.add(socket) },
    async message(socket, message) {
      if (typeof message !== "string") return
      const [joinRef, ref, topic, event, payload] = JSON.parse(message)
      if (event === "phx_join") {
        const user = guests.get(payload.access_token)
        const room = topic.match(/^realtime:room:([a-f0-9-]{36})$/)?.[1]
        const [member] = user && room
          ? (await pool.query("select 1 from room_members where room_id = $1 and player_id = $2", [room, user.id])).rows
          : []
        if (!member) {
          socket.send(JSON.stringify([joinRef, ref, topic, "phx_reply", { status: "error", response: { reason: "unauthorized" } }]))
          return
        }
        socket.data.subscriptions.set(topic, { ref: joinRef, key: user!.id, present: false })
      } else if (event === "presence" && payload.event === "track") {
        const subscription = socket.data.subscriptions.get(topic)
        if (subscription) subscription.present = true
      }
      send(socket, topic, "phx_reply", { status: "ok", response: { postgres_changes: [] } }, ref)
      if (event === "phx_leave") socket.data.subscriptions.delete(topic)
      if (event === "presence" || event === "phx_join" || event === "phx_leave") presence(topic)
    },
    close(socket) {
      sockets.delete(socket)
      for (const topic of socket.data.subscriptions.keys()) presence(topic)
    },
  },
})

const vite = Bun.spawn([process.execPath, "--bun", "vite", "--host", "127.0.0.1", "--port", "4173", "--strictPort"], {
  stdout: "inherit", stderr: "inherit", env: { ...process.env, SLOWPOKER_API_TARGET: url,
    VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key },
})
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => vite.kill(signal))
const exit = await vite.exited
await server.stop(true)
listener.release()
await pool.end()
process.exitCode = exit
