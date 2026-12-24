import { afterAll, beforeAll, expect, test } from "bun:test"
import { sql } from "drizzle-orm"
import { createApp } from "../src/server/app"
import { showdownMs, turnMs } from "../src/game/engine"
import type { GameView, PlayerStats, RoomView, Standing } from "../src/shared/contracts"
import { testDatabase } from "./support/database"

let database: Awaited<ReturnType<typeof testDatabase>>
let app: ReturnType<typeof createApp>
let now = Date.now()
const host = crypto.randomUUID()
const guest = crypto.randomUUID()
const outsider = crypto.randomUUID()
const tokens = new Map<string, string>([[host, host], [guest, guest], [outsider, outsider]])

beforeAll(async () => {
  database = await testDatabase()
  await database.db.execute(sql`insert into auth.users (id) values (${host}), (${guest}), (${outsider})`)
  app = createApp({ db: database.db, now: () => now, verifyToken: async (token) => tokens.get(token) ?? null })
})
afterAll(async () => { await database?.pool.end() })

const settings = { name: "Integration room", capacity: 2, startingChips: 1000, smallBlind: 5, bigBlind: 10 }
const request = (path: string, player: string, payload?: unknown) =>
  app.request(`/api${path}`, {
    method: payload ? "POST" : "GET",
    headers: { Authorization: `Bearer ${player}`, "Content-Type": "application/json" },
    body: payload ? JSON.stringify(payload) : undefined,
  })

async function json<T>(response: Response, status = 200): Promise<T> {
  expect(response.status).toBe(status)
  expect(response.headers.get("Cache-Control")).toContain("no-store")
  return response.json()
}

test("private room, concurrent actions, idempotency, deadlines, snapshots, and rankings", async () => {
  expect((await request("/profile", "invalid")).status).toBe(401)
  expect((await request("/rooms", host, { ...settings, smallBlind: 11 })).status).toBe(400)
  const room = await json<RoomView>(await request("/rooms", host, settings), 201)
  expect((await request(`/rooms/${room.id}`, outsider)).status).toBe(404)
  expect((await request(`/rooms/${room.id}/start`, host, {})).status).toBe(409)
  const joined = await json<RoomView>(await request("/rooms/join", guest, { code: room.code.toLowerCase() }))
  expect(joined.members.map((member) => member.id)).toEqual([host, guest])
  expect((await request(`/rooms/${room.id}/start`, guest, {})).status).toBe(403)
  const starts = await Promise.all([
    request(`/rooms/${room.id}/start`, host, {}), request(`/rooms/${room.id}/start`, host, {}),
  ])
  const [{ gameId }, recovered] = await Promise.all(starts.map((response) => json<{ gameId: string }>(response, 201)))
  expect(gameId).toEqual(recovered.gameId)
  const path = `/games/${gameId}`
  const view = async (player: string) => json<GameView>(await request(path, player))
  const [firstHost, firstGuest] = await Promise.all([view(host), view(guest)])
  expect(firstHost.players[0].cards.length).toBe(2)
  expect(firstHost.players[1].cards).toEqual([])
  expect(firstGuest.players[0].cards).toEqual([])
  expect(firstGuest.players[1].cards.length).toBe(2)
  expect(firstHost).not.toHaveProperty("deck")
  expect(firstHost).not.toHaveProperty("snapshot")
  expect((await request(path, outsider)).status).toBe(404)
  expect((await request(`/leaderboards?room=${room.id}`, outsider)).status).toBe(404)

  const move = { id: crypto.randomUUID(), version: firstHost.version, action: { type: "call" } }
  const submit = (player: string, body: unknown) => request(`${path}/actions`, player, body)
  const responses = await Promise.all([submit(host, move), submit(host, { ...move, id: crypto.randomUUID() })])
  expect(responses.map((response) => response.status).sort()).toEqual([200, 409])
  const winner = responses[0].ok ? move : null
  if (winner) expect((await submit(host, winner)).status).toBe(200)
  expect((await view(host)).actions).toHaveLength(1)

  const guestMove = { id: crypto.randomUUID(), version: firstHost.version + 1, action: { type: "check" } }
  const retries = await Promise.all([submit(guest, guestMove), submit(guest, guestMove)])
  expect(retries.map((response) => response.status)).toEqual([200, 200])
  expect((await submit(guest, { ...guestMove, action: { type: "fold" } })).status).toBe(409)
  const flop = await view(guest)
  expect(flop.phase).toBe("flop")
  expect(flop.actions).toHaveLength(2)

  now += turnMs
  const stale = { id: crypto.randomUUID(), version: flop.version, action: { type: "check" } }
  expect((await submit(guest, stale)).status).toBe(409)
  const advanced = await view(host)
  expect(advanced.actions[0]).toMatchObject({ automatic: true, action: { type: "check" } })
  const result = await json<GameView>(await submit(host, {
    id: crypto.randomUUID(), version: advanced.version, action: { type: "fold" },
  }))
  expect(result.phase).toBe("showdown")
  expect(result.players[1].cards).toEqual([])
  expect(result.result?.pot).toBe(20)

  const standings = await json<{ standings: Standing[] }>(await request(`/leaderboards?room=${room.id}`, host))
  expect(standings.standings.map(({ handsPlayed, handsWon, netChips }) => [handsPlayed, handsWon, netChips]))
    .toEqual([[1, 1, 10], [1, 0, -10]])
  const stats = await json<PlayerStats>(await request(`/players/${guest}/stats`, guest))
  expect(stats.sessions[0]).toMatchObject({ gameId, netChips: 10, stack: 1010 })
  expect((await json<PlayerStats>(await request(`/players/${guest}/stats`, outsider))).sessions).toEqual([])

  now += showdownMs
  const reads = await Promise.all([view(host), view(guest)])
  expect(reads.map(({ hand, dealer, version }) => [hand, dealer, version])).toEqual([[2, 1, result.version + 1], [2, 1, result.version + 1]])
  expect(reads[0].players[0].cards.length).toBe(2)

  const { db } = database
  await db.transaction(async (tx) => {
    const { rows: messages } = await tx.execute<{ payload: object }>(sql`select payload from realtime.messages where topic = ${`room:${room.id}`}`)
    expect(messages.length).toBeGreaterThan(2)
    expect(messages.every(({ payload }) => Object.keys(payload).every((key) => key === "gameId" || key === "version"))).toBe(true)
  })
  for (const [playerId, allowed] of [[host, true], [outsider, false]] as const) {
    await db.transaction(async (tx) => {
      await tx.execute(sql`set local role authenticated`)
      await tx.execute(sql`select set_config('request.jwt.claim.sub', ${playerId}, true), set_config('realtime.topic', ${`room:${room.id}`}, true)`)
      const { rows: messages } = await tx.execute(sql`select * from realtime.messages where topic = ${`room:${room.id}`}`)
      expect(messages.length > 0).toBe(allowed)
    })
  }
  await expect(db.transaction(async (tx) => {
    await tx.execute(sql`set local role authenticated`)
    return tx.execute(sql`select snapshot from public.game_states`)
  })).rejects.toMatchObject({ cause: { code: "42501" } })
  await expect(db.transaction(async (tx) => {
    await tx.execute(sql`set local role authenticated`)
    return tx.execute(sql`update public.game_states set version = 0`)
  })).rejects.toMatchObject({ cause: { code: "42501" } })
})

test("rate limits room-code attempts even when the code does not exist", async () => {
  const requester = crypto.randomUUID()
  tokens.set(requester, requester)
  await database.db.execute(sql`insert into auth.users (id) values (${requester})`)
  const statuses = []
  for (let index = 0; index < 13; index++) {
    statuses.push((await request("/rooms/join", requester, { code: "not-a-code" })).status)
  }
  expect(statuses).toEqual([...Array<number>(12).fill(400), 429])
})
