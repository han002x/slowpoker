import { afterAll, beforeAll, expect, test } from "bun:test"
import { sql } from "drizzle-orm"
import { createApp } from "../src/server/app"
import { runoutDurationMs, showdownMs } from "../src/game/engine"
import type { PlayerAction } from "../src/game/types"
import { calculateTournamentRating, gameScoreDelta } from "../src/game/rating"
import type { ActionHistory, GameView, PlayerStats, Profile, RoomMessage, RoomSummary, RoomSync, RoomView, Standing, TournamentStanding } from "../src/shared/contracts"
import { testDatabase } from "./support/database"

let database: Awaited<ReturnType<typeof testDatabase>>
let app: ReturnType<typeof createApp>
let now = Date.now()
let host: string
let guest: string
let outsider: string
const cookies = new Map<string, string>()

beforeAll(async () => {
  database = await testDatabase()
  app = createApp({ db: database.db, now: () => now })
  const [hostId, guestId, outsiderId] = await Promise.all([createPlayer(), createPlayer(), createPlayer()])
  host = hostId
  guest = guestId
  outsider = outsiderId
})
afterAll(async () => { await database?.pool.end() })

const settings = { name: "Integration room", capacity: 2, startingChips: 1000, smallBlind: 5, bigBlind: 10 }
const request = (path: string, player: string, payload?: unknown) =>
  app.request(`/api${path}`, {
    method: payload ? "POST" : "GET",
    headers: { Cookie: cookies.get(player) ?? "", "Content-Type": "application/json" },
    body: payload ? JSON.stringify(payload) : undefined,
  })

async function json<T>(response: Response, status = 200): Promise<T> {
  expect(response.status).toBe(status)
  expect(response.headers.get("Cache-Control")).toContain("no-store")
  return response.json()
}

async function createPlayer() {
  const response = await app.request("/api/session", { method: "POST" })
  await json(response, 201)
  const cookie = response.headers.get("Set-Cookie")!
  expect(cookie).toContain("HttpOnly")
  expect(cookie).toContain("SameSite=Strict")
  const [credential] = cookie.split(";")
  const profile = await json<Profile>(await app.request("/api/profile", { headers: { Cookie: credential } }))
  cookies.set(profile.id, credential)
  return profile.id
}

test("guest sessions restore the player and enforce expiry and same-origin writes", async () => {
  const playerId = await createPlayer()
  const cookie = cookies.get(playerId)!
  expect((await app.request("https://slowpoker.test/api/session", {
    method: "POST", headers: { Cookie: cookie, Origin: "https://elsewhere.test" },
  })).status).toBe(403)
  const resumed = await app.request("https://slowpoker.test/api/session", {
    method: "POST", headers: { Cookie: cookie, Origin: "https://slowpoker.test" },
  })
  await json(resumed)
  expect(resumed.headers.get("Set-Cookie")).toContain(`${cookie};`)
  expect(resumed.headers.get("Set-Cookie")).toContain("Secure")
  const { rows: [session] } = await database.db.execute<{ token_hash: string }>(
    sql`select token_hash from player_sessions where player_id = ${playerId}`,
  )
  expect(session.token_hash).not.toBe(cookie.split("=")[1])
  await database.db.execute(sql`update player_sessions set expires_at = now() where player_id = ${playerId}`)
  expect((await request("/profile", playerId)).status).toBe(401)
})

test("private room, concurrent actions, idempotency, deadlines, snapshots, and rankings", async () => {
  expect((await request("/profile", "invalid")).status).toBe(401)
  expect((await request("/rooms", host, { ...settings, smallBlind: 11 })).status).toBe(400)
  const room = await json<RoomView>(await request("/rooms", host, settings), 201)
  expect(room.handTimeSeconds).toBeNull()
  expect(room.timebank).toBeNull()
  const otherRoom = await json<RoomView>(await request("/rooms", host, { ...settings, name: "Another room" }), 201)
  const listRooms = async (player: string) => json<{ rooms: RoomSummary[] }>(await request("/rooms", player))
  expect((await listRooms(host)).rooms).toEqual([
    { id: otherRoom.id, name: otherRoom.name, status: "waiting" },
    { id: room.id, name: room.name, status: "waiting" },
  ])
  expect((await listRooms(outsider)).rooms).toEqual([])
  expect((await app.request("/api/rooms", { headers: { Authorization: `Bearer ${host}` } })).status).toBe(401)
  expect((await request(`/rooms/${room.id}`, outsider)).status).toBe(404)
  const syncPath = `/rooms/${room.id}/sync`
  expect((await request(syncPath, outsider, {})).status).toBe(404)
  const sync = async (player: string) => json<RoomSync>(await request(syncPath, player, {}))
  expect(await sync(host)).toEqual({ room, online: [host], idle: [], version: null, messages: [] })
  expect((await request(`/rooms/${room.id}/start`, host, {})).status).toBe(409)
  const joined = await json<RoomView>(await request("/rooms/join", guest, { code: room.code.toLowerCase() }))
  expect(joined.members.map((member) => member.id)).toEqual([host, guest])
  expect((await sync(guest)).online).toEqual([host, guest])
  expect((await request(`/rooms/${room.id}/start`, guest, {})).status).toBe(403)
  const starts = await Promise.all([
    request(`/rooms/${room.id}/start`, host, {}), request(`/rooms/${room.id}/start`, host, {}),
  ])
  const [{ gameId }, recovered] = await Promise.all(starts.map((response) => json<{ gameId: string }>(response, 201)))
  expect(gameId).toEqual(recovered.gameId)
  expect((await listRooms(guest)).rooms).toEqual([{ id: room.id, name: room.name, status: "playing" }])
  const path = `/games/${gameId}`
  const view = async (player: string) => json<GameView>(await request(path, player))
  const [firstHost, firstGuest] = await Promise.all([view(host), view(guest)])
  expect(firstHost.deadline).toBeNull()
  expect(firstHost.clockPaused).toBe(false)
  expect(firstHost.players[0].cards.length).toBe(2)
  expect(firstHost.players[1].cards).toEqual([])
  expect(firstGuest.players[0].cards).toEqual([])
  expect(firstGuest.players[1].cards.length).toBe(2)
  expect(firstHost).not.toHaveProperty("deck")
  expect(firstHost).not.toHaveProperty("snapshot")
  expect(await sync(host)).toMatchObject({ room: { game: { id: gameId } }, version: firstHost.version })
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

  now += 600_000
  expect((await view(host)).version).toBe(flop.version)
  const checked = await json<GameView>(await submit(guest, {
    id: crypto.randomUUID(), version: flop.version, action: { type: "check" },
  }))
  const result = await json<GameView>(await submit(host, {
    id: crypto.randomUUID(), version: checked.version, action: { type: "fold" },
  }))
  expect(result.phase).toBe("showdown")
  expect(result.players[1].cards).toEqual([])
  expect(result.result?.pot).toBe(20)

  const standings = await json<{ standings: Standing[] }>(await request(`/leaderboards?room=${room.id}`, host))
  expect(standings.standings.map(({ handsPlayed, handsWon, netChips }) => [handsPlayed, handsWon, netChips]))
    .toEqual([[1, 1, 10], [1, 0, -10]])
  const stats = await json<PlayerStats>(await request(`/players/${guest}/stats`, guest))
  const { publicId } = await json<Profile>(await request("/profile", guest))
  expect(publicId).toMatch(/^[0-9A-F]{8}$/)
  const pastedId = encodeURIComponent(` ${publicId.toLowerCase()} `)
  expect(await json<PlayerStats>(await request(`/players/${pastedId}/stats`, guest))).toEqual(stats)
  expect((await json<PlayerStats>(await request(`/players/${publicId}/stats`, outsider))).sessions).toEqual([])
  expect(stats.sessions[0]).toMatchObject({ gameId, netChips: 10, stack: 1010 })
  expect((await json<PlayerStats>(await request(`/players/${guest}/stats`, outsider))).sessions).toEqual([])

  now += showdownMs
  const reads = await Promise.all([view(host), view(guest)])
  expect(reads.map(({ hand, dealer, version }) => [hand, dealer, version])).toEqual([[2, 1, result.version + 1], [2, 1, result.version + 1]])
  expect(reads[0].players[0].cards.length).toBe(2)

  await database.db.execute(sql`update room_members set last_seen_at = now() - interval '1 minute'
    where room_id = ${room.id} and player_id = ${guest}`)
  const updated = await sync(host)
  expect(updated).toMatchObject({ online: [host], idle: [] })
  expect(updated.version).toBe(reads[0].version)
  expect(JSON.stringify(updated)).not.toMatch(/"cards"|"deck"|"snapshot"/)
})

test("room presence distinguishes hidden tabs, visible tabs and lost contact", async () => {
  const [owner, opponent] = await Promise.all([createPlayer(), createPlayer()])
  const room = await json<RoomView>(await request("/rooms", owner, settings), 201)
  await json(await request("/rooms/join", opponent, { code: room.code }))
  const sync = async (player: string, hidden = false) =>
    json<RoomSync>(await request(`/rooms/${room.id}/sync${hidden ? "?away=1" : ""}`, player, {}))

  expect(await sync(owner)).toMatchObject({ online: [owner], idle: [] })
  expect(await sync(opponent, true)).toMatchObject({ online: [owner, opponent], idle: [opponent] })
  // Returning to the table bypasses the background tab's recent write.
  expect(await sync(opponent)).toMatchObject({ online: [owner, opponent], idle: [] })
  expect(await sync(opponent, true)).toMatchObject({ idle: [] })

  await database.db.execute(sql`update room_members set last_visible_at = now() - interval '11 seconds',
    last_seen_at = now() - interval '11 seconds' where room_id = ${room.id} and player_id = ${opponent}`)
  await sync(opponent, true)
  expect(await sync(owner)).toMatchObject({ online: [owner, opponent], idle: [opponent] })
  await database.db.execute(sql`update room_members set last_seen_at = now() - interval '16 seconds'
    where room_id = ${room.id} and player_id = ${opponent}`)
  expect(await sync(owner)).toMatchObject({ online: [owner], idle: [] })
  expect(await sync(opponent)).toMatchObject({ online: [owner, opponent], idle: [] })
})

test("room turn clocks reset on every action, including after a timeout check", async () => {
  const [owner, opponent] = await Promise.all([createPlayer(), createPlayer()])
  for (const handTimeSeconds of [0, 1.5, 601]) {
    expect((await request("/rooms", owner, { ...settings, handTimeSeconds })).status).toBe(400)
  }
  const room = await json<RoomView>(await request("/rooms", owner, { ...settings, handTimeSeconds: 10 }), 201)
  expect(room.handTimeSeconds).toBe(10)
  const joined = await json<RoomView>(await request("/rooms/join", opponent, { code: room.code }))
  expect(joined.handTimeSeconds).toBe(10)
  const { gameId } = await json<{ gameId: string }>(await request(`/rooms/${room.id}/start`, owner, {}), 201)
  const path = `/games/${gameId}`
  const view = async () => json<GameView>(await request(path, owner))
  const submit = async (player: string, version: number, action: PlayerAction) =>
    json<GameView>(await request(`${path}/actions`, player, { id: crypto.randomUUID(), version, action }))

  const first = await view()
  expect(first.deadline).toBe(now + 10_000)
  now += 2_000
  const called = await submit(owner, first.version, { type: "call" })
  expect(called.deadline).toBe(now + 10_000)
  now += 3_000
  const flop = await submit(opponent, called.version, { type: "check" })
  expect(flop).toMatchObject({ phase: "flop", actor: 1, deadline: now + 10_000 })

  now += 10_000
  expect((await request(`${path}/actions`, opponent, {
    id: crypto.randomUUID(), version: flop.version, action: { type: "check" },
  })).status).toBe(409)
  const timedOut = await view()
  expect(timedOut.deadline).toBe(now + 10_000)
  expect(timedOut.actions[0]).toMatchObject({ automatic: true, playerId: opponent, action: { type: "check" } })

  // Opponent receives a fresh 10s turn clock on subsequent actions rather than timing out immediately.
  const turn = await submit(owner, timedOut.version, { type: "check" })
  expect(turn).toMatchObject({ phase: "turn", actor: 1, deadline: now + 10_000 })
  now += 2_000
  const bet = await submit(opponent, turn.version, { type: "raise", amount: 10 })
  expect(bet).toMatchObject({ phase: "turn", actor: 0, deadline: now + 10_000 })
  const river = await submit(owner, bet.version, { type: "call" })
  expect(river).toMatchObject({ phase: "river", actor: 1, deadline: now + 10_000 })

  now += 10_000
  const riverTimedOut = await view()
  expect(riverTimedOut.actions[0]).toMatchObject({ automatic: true, playerId: opponent, action: { type: "check" } })
  const raised = await submit(owner, riverTimedOut.version, { type: "raise", amount: 10 })
  expect(raised).toMatchObject({ phase: "river", actor: 1, deadline: now + 10_000 })
  expect((await view()).phase).toBe("river")
  now += 10_000
  const result = await view()
  expect(result).toMatchObject({ phase: "showdown", deadline: now + showdownMs })
  expect(result.actions[0]).toMatchObject({ automatic: true, playerId: opponent, action: { type: "fold" } })

  now += showdownMs
  expect(await view()).toMatchObject({ hand: 2, actor: 1, deadline: now + 10_000 })
})

test("timebank is private to the table and extends the deadline once under concurrent requests", async () => {
  const turnMs = 45_000
  const [owner, opponent] = await Promise.all([createPlayer(), createPlayer()])
  for (const timebank of [{ uses: 0 }, { seconds: 601 }, { uses: 1.5 }]) {
    expect((await request("/rooms", owner, { ...settings, handTimeSeconds: 45, timebank })).status).toBe(400)
  }
  expect((await request("/rooms", owner, { ...settings, timebank: {}, handTimeSeconds: null })).status).toBe(400)
  const room = await json<RoomView>(await request("/rooms", owner, { ...settings, handTimeSeconds: 45, timebank: {} }), 201)
  expect(room.timebank).toEqual({ uses: 3, seconds: 20 })
  expect(await json<RoomView>(await request("/rooms/join", opponent, { code: room.code })))
    .toMatchObject({ timebank: room.timebank })
  const { gameId } = await json<{ gameId: string }>(await request(`/rooms/${room.id}/start`, owner, {}), 201)
  const path = `/games/${gameId}`
  const view = async (id: string) => json<GameView>(await request(path, id))
  const extend = (id: string, version: number) => request(`${path}/timebank`, id, { version })
  const start = await view(owner)
  expect(start.timebank).toEqual({ remaining: 3, active: false })
  expect((await extend(outsider, start.version)).status).toBe(404)
  expect((await extend(opponent, start.version)).status).toBe(409)

  const responses = await Promise.all([extend(owner, start.version), extend(owner, start.version)])
  expect(responses.map((response) => response.status).sort()).toEqual([200, 409])
  const extended = await view(owner)
  expect(extended).toMatchObject({ deadline: now + turnMs + 20_000, actor: start.actor, actions: [],
    version: start.version + 1, timebank: { remaining: 2, active: true } })
  expect(await view(opponent)).toMatchObject({ deadline: extended.deadline, timebank: { remaining: 3, active: true } })
  expect((await extend(owner, extended.version)).status).toBe(409)

  now += turnMs
  expect(await view(owner)).toMatchObject({ version: extended.version, actor: start.actor })
  now += 20_000
  expect((await extend(owner, extended.version)).status).toBe(409)
  expect(await view(owner)).toMatchObject({
    phase: "showdown", timebank: { remaining: 2, active: false },
    actions: [{ automatic: true, playerId: owner, action: { type: "fold" } }],
  })
  now += showdownMs
  expect(await view(owner)).toMatchObject({ hand: 2, timebank: { remaining: 2, active: false } })
})

test("rate limits room-code attempts even when the code does not exist", async () => {
  const requester = await createPlayer()
  const statuses = []
  for (let index = 0; index < 13; index++) {
    statuses.push((await request("/rooms/join", requester, { code: "not-a-code" })).status)
  }
  expect(statuses).toEqual([...Array<number>(12).fill(400), 429])
})

test("unlimited player time persists and pauses timed tournament blind levels while away", async () => {
  const options = { blindMode: "minutes", blindInterval: 1 }
  expect((await request("/rooms", host, { ...settings, ...options, blindInterval: 0 })).status).toBe(400)
  expect((await request("/rooms", host, { ...settings, ...options, blindMode: "seconds" })).status).toBe(400)
  const room = await json<RoomView>(await request("/rooms", host, { ...settings, ...options }), 201)
  expect(room.handTimeSeconds).toBeNull()
  expect(await json<RoomView>(await request("/rooms/join", guest, { code: room.code }))).toMatchObject({ ...options, handTimeSeconds: null })
  const { gameId } = await json<{ gameId: string }>(await request(`/rooms/${room.id}/start`, host, {}), 201)
  const path = `/games/${gameId}`
  const view = async (id: string) => json<GameView>(await request(path, id))

  now += 120_000
  expect(await view(guest)).toMatchObject({ deadline: null, actor: 0, clockPaused: true, actions: [] })
  const running = await view(host)
  expect(running).toMatchObject({ deadline: null, clockPaused: false })
  now += 5000
  expect((await view(host)).version).toBe(running.version)
  now += 600_000
  const paused = await view(guest)
  expect(paused).toMatchObject({ clockPaused: true, deadline: null, actions: [], actor: 0 })
  expect(await json<GameView>(await request(path + "?away=1", host))).toMatchObject({ version: paused.version, deadline: null, clockPaused: true })
  const [one, two] = await Promise.all([view(host), view(host)])
  expect(one.version).toBe(two.version)
  expect(one).toMatchObject({ deadline: null, clockPaused: false })
  const move = { id: crypto.randomUUID(), version: one.version, action: { type: "fold" } }
  const result = await json<GameView>(await request(path + "/actions", host, move))
  expect(result.actions).toHaveLength(1)
  expect(result.phase).toBe("showdown")
  now += showdownMs
  expect(await view(host)).toMatchObject({ actor: 1, hand: 2, blindLevel: 1, bigBlind: 10, deadline: null, clockPaused: true })
  const guestTurn = await view(guest)
  expect(guestTurn).toMatchObject({ deadline: null, clockPaused: false })
  for (let elapsed = 5000; elapsed <= 60_000; elapsed += 5000) {
    now += 5000
    expect((await view(guest)).version).toBe(guestTurn.version)
  }
  const guestFold = await json<GameView>(await request(path + "/actions", guest, {
    id: crypto.randomUUID(), version: guestTurn.version, action: { type: "fold" },
  }))
  expect(guestFold.phase).toBe("showdown")
  now += showdownMs
  expect(await view(host)).toMatchObject({ hand: 3, blindLevel: 2, smallBlind: 10, bigBlind: 20 })
})

test("action history pages across hands without exposing private state", async () => {
  const room = await json<RoomView>(await request("/rooms", host, { ...settings, handTimeSeconds: 45 }), 201)
  await json<RoomView>(await request("/rooms/join", guest, { code: room.code }))
  const { gameId } = await json<{ gameId: string }>(await request(`/rooms/${room.id}/start`, host, {}), 201)
  const path = `/games/${gameId}`
  const view = async () => json<GameView>(await request(path, host))
  let game = await view()
  for (let i = 0; i < 31; i++) {
    now += 45_000
    game = await view()
    now += showdownMs
    game = await view()
  }
  expect(game.actions).toHaveLength(30)
  expect(game.hasOlder).toBe(true)
  const url = `${path}/actions?before=${game.actions.at(-1)!.version}`
  expect((await request(url, outsider)).status).toBe(404)
  expect((await request(path + "/actions?before=-1", host)).status).toBe(400)
  const older = await json<ActionHistory>(await request(url, guest))
  expect(older).toEqual({ hasOlder: false, actions: [
    { version: 0, hand: 1, playerId: host, phase: "preflop", action: { type: "fold" }, automatic: true, chips: 0 },
  ] })
})

test("daily cleanup expires idle data once, keeping live rooms and all-time scores", async () => {
  const cronSecret = "test-cleanup-secret"
  const cron = createApp({ db: database.db, cronSecret })
  const path = "/api/cron/cleanup"
  const cleanup = async () => json<{ rooms: number; profiles: number }>(
    await cron.request(path, { headers: { Authorization: `Bearer ${cronSecret}` } }),
  )
  const [winner, folded, dormant, recent, resumed, seated, visitor] = await Promise.all(Array.from({ length: 7 }, createPlayer))
  const createRoom = async (id: string) => json<RoomView>(await request("/rooms", id, settings), 201)
  const old = await createRoom(folded)
  await json(await request("/rooms/join", winner, { code: old.code }))
  const { gameId } = await json<{ gameId: string }>(await request(`/rooms/${old.id}/start`, folded, {}), 201)
  await json(await request(`/games/${gameId}/actions`, folded, {
    id: crypto.randomUUID(), version: 0, action: { type: "fold" },
  }))
  const stats = async () => json<PlayerStats>(await request(`/players/${winner}/stats`, winner))
  const before = await stats()
  expect(before.totals).toMatchObject({ handsPlayed: 1, handsWon: 1, netChips: 5 })
  const empty = await createRoom(dormant)
  const live = await createRoom(winner)
  await json(await request("/rooms/join", seated, { code: live.code }))
  const young = await createRoom(recent)
  const { db } = database
  await db.execute(sql`update rooms set last_active_at = now() - interval '7 days'
    where id in (${old.id}, ${empty.id}, ${live.id})`)
  await db.execute(sql`update rooms set last_active_at = now() - interval '6 days 23 hours' where id = ${young.id}`)
  await db.execute(sql`update profiles set last_active_at = now() - interval '30 days'
    where id in (${dormant}, ${visitor}, ${resumed}, ${seated})`)
  await db.execute(sql`update profiles set last_active_at = now() - interval '29 days 23 hours' where id = ${folded}`)

  // Listing rooms and unsuccessful access must not keep the old room alive.
  await json(await request("/rooms", winner))
  expect((await request(`/rooms/${old.id}/sync`, recent, {})).status).toBe(404)
  await json(await request(`/rooms/${live.id}/sync`, winner, {}))
  await json(await request("/session", resumed, {}))
  await json(await request("/profile", visitor))
  expect((await cron.request(path, { headers: { Cookie: cookies.get(winner)! } })).status).toBe(401)
  expect((await app.request(path, { headers: { Authorization: "Bearer undefined" } })).status).toBe(401)
  expect((await cron.request(path, { headers: { Authorization: "Bearer wrong" } })).status).toBe(401)

  const counts = await Promise.all([cleanup(), cleanup()])
  expect(counts).toContainEqual({ rooms: 2, profiles: 1 })
  expect(counts).toContainEqual({ rooms: 0, profiles: 0 })
  expect(await cleanup()).toEqual({ rooms: 0, profiles: 0 })
  expect((await request(`/rooms/${old.id}`, winner)).status).toBe(404)
  expect((await request(`/games/${gameId}`, winner)).status).toBe(404)
  expect((await request("/profile", dormant)).status).toBe(401)
  const { rows: [remaining] } = await db.execute(sql`select
    (select count(*)::int from rate_limits where player_id = ${dormant}) as limits,
    (select count(*)::int from profiles where id = ${dormant}) as profiles,
    (select count(*)::int from game_actions where game_id = ${gameId}) as actions,
    (select count(*)::int from game_results where game_id = ${gameId}) as results`)
  expect(remaining).toEqual({ limits: 0, profiles: 0, actions: 0, results: 0 })
  expect((await request("/profile", resumed)).status).toBe(200)
  expect((await request("/profile", visitor)).status).toBe(200)
  expect((await request("/profile", folded)).status).toBe(200)
  expect((await request(`/rooms/${live.id}`, seated)).status).toBe(200)
  expect((await request(`/rooms/${young.id}`, recent)).status).toBe(200)
  expect(await stats()).toEqual({ totals: before.totals, sessions: [] })
  const rankings = await json<{ standings: Standing[] }>(await request("/leaderboards", winner))
  expect(rankings.standings).toContainEqual(before.totals)
  expect(await json(await request(`/leaderboards?room=${live.id}`, winner))).toEqual({ standings: [] })
})

test("all-in run-out exposes runout timing metadata and extends the showdown deadline", async () => {
  const room = await json<RoomView>(await request("/rooms", host, { ...settings, name: "All-in room", startingChips: 100 }), 201)
  await json<RoomView>(await request("/rooms/join", guest, { code: room.code }))
  const { gameId } = await json<{ gameId: string }>(await request(`/rooms/${room.id}/start`, host, {}), 201)
  const path = `/games/${gameId}`
  const view = async (player: string) => json<GameView>(await request(path, player))
  const submit = async (player: string, version: number, action: unknown) =>
    json<GameView>(await request(`${path}/actions`, player, { id: crypto.randomUUID(), version, action }))

  const initial = await view(host)
  const firstActor = initial.players.find((player) => player.seat === initial.actor)!.id
  const secondActor = firstActor === host ? guest : host
  const shoved = await submit(firstActor, initial.version, { type: "all_in" })
  const settled = await submit(secondActor, shoved.version, { type: "call" })

  expect(settled.board).toHaveLength(5)
  expect(settled.result?.showdown).toBe(true)
  expect(settled.runout).toEqual({
    from: "preflop",
    startedAt: now,
    durationMs: runoutDurationMs("preflop"),
  })
  if (settled.phase === "showdown") {
    expect(settled.deadline).toBe(now + runoutDurationMs("preflop") + showdownMs)
    // Next hand does not deal prematurely before runout + showdownMs elapses.
    now += showdownMs
    expect((await view(host)).hand).toBe(1)
    now += runoutDurationMs("preflop")
    expect((await view(host)).hand).toBe(2)
  } else {
    expect(settled.phase).toBe("completed")
    expect(settled.deadline).toBeNull()
  }
})

test("replacing a player requires a current private code and rotates only the requesting session", async () => {
  const [source, destination] = await Promise.all([createPlayer(), createPlayer()])
  const issue = async (player: string) => (await json<{ code: string }>(await request("/session/recovery-code", player, {}))).code
  const restore = (code: string) => request("/session/restore", destination, { code })
  const original = await json<Profile>(await request("/profile", source))
  const other = await json<Profile>(await request("/profile", destination))
  const previousCode = await issue(source)
  const code = await issue(source)
  const otherCode = await issue(destination)
  expect(code.startsWith(`${original.publicId}-`)).toBe(true)
  const { rows: [stored] } = await database.db.execute<{ recovery_hash: string }>(
    sql`select recovery_hash from profiles where id = ${source}`,
  )
  expect(stored.recovery_hash).toMatch(/^[a-f0-9]{64}$/)
  expect(stored.recovery_hash).not.toBe(code.slice(9))
  expect(await json(await request("/profile", source))).toEqual(original)
  expect(original).not.toHaveProperty("recoveryHash")

  expect((await request("/session/recovery-code", "unknown", {})).status).toBe(401)
  expect((await request("/session/restore", "unknown", { code })).status).toBe(401)
  expect((await restore(original.publicId)).status).toBe(400)
  expect((await restore(previousCode)).status).toBe(400)
  expect((await restore(other.publicId + code.slice(8))).status).toBe(400)
  expect((await restore(otherCode)).status).toBe(409)
  expect(await json(await request("/profile", destination))).toEqual(other)

  const response = await restore(`  ${original.publicId.toLowerCase()}${code.slice(8)}  `)
  await json(response)
  const cookie = response.headers.get("Set-Cookie")!
  expect(cookie).toContain("HttpOnly")
  expect(cookie).toContain("SameSite=Strict")
  expect((await request("/profile", destination)).status).toBe(401)
  expect(await json(await request("/profile", source))).toEqual(original)
  cookies.set(destination, cookie.split(";")[0])
  expect(await json(await request("/profile", destination))).toEqual(original)

  const back = await restore(otherCode)
  await json(back)
  cookies.set(destination, back.headers.get("Set-Cookie")!.split(";")[0])
  expect(await json(await request("/profile", destination))).toEqual(other)
})

test("tournament leaderboards score completed tournament games, ignore fixed rooms, support 9 seats, and archive on cleanup", async () => {
  const players = await Promise.all(Array.from({ length: 10 }, () => createPlayer()))
  const [owner, ...others] = players

  // 1) 9-player room capacity works and rejects a 10th seat.
  const nineRoom = await json<RoomView>(await request("/rooms", owner, {
    name: "Nine-max table", capacity: 9, startingChips: 20, smallBlind: 5, bigBlind: 10,
    blindMode: "hands", blindInterval: 2,
  }), 201)
  expect(nineRoom.capacity).toBe(9)
  for (const player of others.slice(0, 8)) {
    await json<RoomView>(await request("/rooms/join", player, { code: nineRoom.code }))
  }
  expect((await request("/rooms/join", others[8], { code: nineRoom.code })).status).toBe(409)

  // 2) Fixed-blinds completed games must NOT appear on tournament leaderboards.
  const fixedRoom = await json<RoomView>(await request("/rooms", owner, {
    name: "Fixed cash", capacity: 2, startingChips: 20, smallBlind: 10, bigBlind: 20, blindMode: "fixed",
  }), 201)
  await json<RoomView>(await request("/rooms/join", others[0], { code: fixedRoom.code }))
  const { gameId: fixedGameId } = await json<{ gameId: string }>(await request(`/rooms/${fixedRoom.id}/start`, owner, {}), 201)
  let fixedView = await json<GameView>(await request(`/games/${fixedGameId}`, owner))
  while (fixedView.phase !== "completed") {
    if (fixedView.phase === "showdown") {
      now += (fixedView.runout?.durationMs ?? 0) + showdownMs
      fixedView = await json<GameView>(await request(`/games/${fixedGameId}`, owner))
      continue
    }
    const actorId = fixedView.players.find((p) => p.seat === fixedView.actor)!.id
    fixedView = await json<GameView>(await request(`/games/${fixedGameId}/actions`, actorId, {
      id: crypto.randomUUID(), version: fixedView.version, action: { type: "all_in" },
    }))
  }
  expect(await json<{ standings: TournamentStanding[] }>(
    await request(`/leaderboards/tournaments?room=${fixedRoom.id}`, owner),
  )).toEqual({ standings: [] })

  // 3) Play a 4-player tournament game to completion and verify Option A ratings & zero-sum deltas.
  const tourneyPlayers = players.slice(0, 4)
  const tourneyRoom = await json<RoomView>(await request("/rooms", tourneyPlayers[0], {
    name: "Sunday SnG", capacity: 4, startingChips: 20, smallBlind: 10, bigBlind: 20,
    blindMode: "hands", blindInterval: 2,
  }), 201)
  for (const player of tourneyPlayers.slice(1)) {
    await json<RoomView>(await request("/rooms/join", player, { code: tourneyRoom.code }))
  }
  const { gameId: tourneyGameId } = await json<{ gameId: string }>(
    await request(`/rooms/${tourneyRoom.id}/start`, tourneyPlayers[0], {}), 201,
  )
  let game = await json<GameView>(await request(`/games/${tourneyGameId}`, tourneyPlayers[0]))
  let guard = 0
  while (game.phase !== "completed" && guard++ < 60) {
    if (game.phase === "showdown") {
      now += (game.runout?.durationMs ?? 0) + showdownMs
      game = await json<GameView>(await request(`/games/${tourneyGameId}`, tourneyPlayers[0]))
      continue
    }
    const actorId = game.players.find((p) => p.seat === game.actor)!.id
    const actorView = await json<GameView>(await request(`/games/${tourneyGameId}`, actorId))
    const action: PlayerAction = actorView.legal?.allIn
      ? { type: "all_in" }
      : actorView.legal?.call
        ? { type: "call" }
        : { type: "check" }
    game = await json<GameView>(await request(`/games/${tourneyGameId}/actions`, actorId, {
      id: crypto.randomUUID(), version: actorView.version, action,
    }))
  }
  expect(game.phase).toBe("completed")

  const { rows: placementRows } = await database.db.execute<{
    player_id: string; rank: number; tied_count: number; player_count: number; itm: boolean; rating_delta: number
  }>(sql`select player_id, rank, tied_count, player_count, itm, rating_delta from game_placements where game_id = ${tourneyGameId} order by rank, player_id`)
  expect(placementRows).toHaveLength(4)
  expect(placementRows.every((row) => row.player_count === 4)).toBe(true)
  expect(placementRows[0]).toMatchObject({ rank: 1, tied_count: 1, itm: true })
  expect(Math.abs(placementRows.reduce((sum, row) => sum + Number(row.rating_delta), 0))).toBeLessThan(1e-9)

  const roomBoard = await json<{ standings: TournamentStanding[] }>(
    await request(`/leaderboards/tournaments?room=${tourneyRoom.id}`, tourneyPlayers[0]),
  )
  expect(roomBoard.standings).toHaveLength(4)
  expect(roomBoard.standings[0].id).toBe(placementRows[0].player_id)
  expect(roomBoard.standings[0].wins).toBe(1)
  expect(roomBoard.standings[0].itmCount).toBe(1)
  expect(roomBoard.standings[0].itmRate).toBe(1)
  expect(roomBoard.standings[0].gamesPlayed).toBe(1)
  expect(roomBoard.standings[0].rating).toBeCloseTo(calculateTournamentRating(gameScoreDelta(1, 4), 1), 6)
  // Standings are sorted descending by rating.
  for (let i = 1; i < roomBoard.standings.length; i++) {
    expect(roomBoard.standings[i - 1].rating).toBeGreaterThanOrEqual(roomBoard.standings[i].rating)
  }

  // 4) Expiring the tournament room archives placements and preserves all-time tournament ratings.
  const cron = createApp({ db: database.db, now: () => now, cronSecret: "tourney-cron" })
  await database.db.execute(sql`update rooms set last_active_at = now() - interval '8 days' where id = ${tourneyRoom.id}`)
  const cleanupRes = await json<{ rooms: number; profiles: number }>(
    await cron.request("/api/cron/cleanup", { headers: { Authorization: "Bearer tourney-cron" } }),
  )
  expect(cleanupRes.rooms).toBeGreaterThanOrEqual(1)

  const allTimeBoard = await json<{ standings: TournamentStanding[] }>(
    await request("/leaderboards/tournaments", tourneyPlayers[0]),
  )
  const archivedWinner = allTimeBoard.standings.find((entry) => entry.id === placementRows[0].player_id)
  expect(archivedWinner).toBeDefined()
  expect(archivedWinner!.gamesPlayed).toBe(1)
  expect(archivedWinner!.wins).toBe(1)
  expect(archivedWinner!.rating).toBeCloseTo(roomBoard.standings[0].rating, 6)
})

test("profile accepts all preset and monogram avatars and rejects unknown ids", async () => {
  const playerId = await createPlayer()
  const patchProfile = (payload: unknown) =>
    app.request("/api/profile", {
      method: "PATCH",
      headers: { Cookie: cookies.get(playerId) ?? "", "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })

  for (const avatar of ["nik-airball", "lee-kuan-yew", "k-j-u", "slowpoke", "gold"] as const) {
    const updated = await json<Profile>(await patchProfile({ name: "AvatarTester", avatar }))
    expect(updated.avatar).toBe(avatar)
    const fetched = await json<Profile>(await request("/profile", playerId))
    expect(fetched.avatar).toBe(avatar)
  }

  for (const removedOrInvalid of ["not-a-real-avatar", "narendra-modi", "brad-owen"]) {
    expect((await patchProfile({ name: "AvatarTester", avatar: removedOrInvalid })).status).toBe(400)
  }

  const room = await json<RoomView>(await request("/rooms", playerId, { ...settings, name: "Avatar room" }), 201)
  await json<Profile>(await patchProfile({ name: "AvatarTester", avatar: "gengar" }))
  const synced = await json<RoomSync>(await request(`/rooms/${room.id}/sync`, playerId, {}))
  expect(synced.room.members[0].avatar).toBe("gengar")
})

test("room chat is private, ordered across concurrent sends, bounded and independent of play", async () => {
  const [alice, bob] = await Promise.all([createPlayer(), createPlayer()])
  const room = await json<RoomView>(await request("/rooms", alice, settings), 201)
  const path = `/rooms/${room.id}`
  const send = (player: string, body: Record<string, unknown>) => request(`${path}/messages`, player, body)
  const sync = async (after = 0) => json<RoomSync>(await request(`${path}/sync?after=${after}`, bob, {}))
  const text = { type: "text", text: "  Ready? 🃏  " }
  const sticker = { type: "sticker", caption: "So close!", face: "🐟", color: "mint" }
  const gif = { type: "gif", id: "abc123" }
  expect((await send(outsider, text)).status).toBe(404)
  for (const invalid of [
    { ...text, playerId: outsider }, { ...text, text: "   " }, { ...text, text: "x".repeat(401) },
    { ...text, text: "a\u0000b" }, { ...text, text: "\ud800" }, { ...gif, id: "https://example.org/1.gif" },
    { ...sticker, face: "<img>" }, { ...sticker, color: "unknown" }, { ...sticker, caption: "" },
  ]) {
    expect((await send(alice, invalid)).status).toBe(400)
  }
  const first = await json<RoomMessage>(await send(alice, text), 201)
  expect(first).toMatchObject({ playerId: alice, content: { type: "text", text: "Ready? 🃏" }, version: 1 })
  await json(await request("/rooms/join", bob, { code: room.code }))
  expect((await sync()).messages).toEqual([first])
  expect((await request(`${path}/sync`, outsider, {})).status).toBe(404)
  await json(await request(`${path}/start`, alice, {}), 201)
  const before = await sync(1)
  expect(before.messages).toEqual([])
  const responses = await Promise.all([send(alice, sticker), send(bob, gif)])
  expect(responses.map((r) => r.status)).toEqual([201, 201])
  const after = await sync(1)
  expect(after.version).toBe(before.version)
  expect(after.messages.map((m) => m.version)).toEqual([2, 3])
  expect(after.messages).toContainEqual(expect.objectContaining({ playerId: alice, content: sticker }))
  expect(after.messages).toContainEqual(expect.objectContaining({ playerId: bob, content: gif }))
  expect((await sync(3)).messages).toEqual([])

  await database.db.execute(sql`
    insert into room_messages (room_id, version, player_id, text)
    select ${room.id}, n, ${alice}, 'Message ' || n from generate_series(4, 100) n
  `)
  await database.db.execute(sql`update rooms set chat_version = 100 where id = ${room.id}`)
  await json(await send(bob, { type: "text", text: "Next" }), 201)
  const retained = (await sync()).messages
  expect(retained).toHaveLength(100)
  expect(retained[0].version).toBe(2)
  expect(retained.at(-1)?.version).toBe(101)
  await database.db.execute(sql`delete from rooms where id = ${room.id}`)
  expect((await database.db.execute(sql`select from room_messages where room_id = ${room.id}`)).rows).toEqual([])
})

async function preTurnTable(handTimeSeconds: number | null = null) {
  const [button, small, big] = await Promise.all([createPlayer(), createPlayer(), createPlayer()])
  const room = await json<RoomView>(await request("/rooms", button, { ...settings, capacity: 3, handTimeSeconds }), 201)
  for (const player of [small, big]) await json(await request("/rooms/join", player, { code: room.code }))
  const { gameId } = await json<{ gameId: string }>(await request(`/rooms/${room.id}/start`, button, {}), 201)
  const path = `/games/${gameId}`
  const view = async (player: string) => json<GameView>(await request(path, player))
  const queue = async (player: string, action: unknown, status = 200, version = 0) =>
    json<GameView>(await app.request(`/api${path}/pre-turn`, {
      method: "PUT",
      headers: { Cookie: cookies.get(player)!, "Content-Type": "application/json" },
      body: JSON.stringify({ action, version, hand: 1, phase: "preflop" }),
    }), status)
  const play = async (player: string, action: PlayerAction, version = 0, id = crypto.randomUUID()) =>
    json<GameView>(await request(`${path}/actions`, player, { action, id, version }))
  return { button, small, big, view, play, queue, room, gameId }
}

test("pre-turn selection is private, replaceable and reversible without invalidating live decisions", async () => {
  const { button, small, big, queue, play, view, room } = await preTurnTable()
  const call = { type: "call_any" } as const
  await queue(outsider, call, 404)
  await queue(button, call, 409)
  await queue(small, { type: "fold" }, 400)
  await queue(small, { type: "raise", amount: 11 }, 409)
  await queue(small, { type: "check_fold" })
  await queue(small, call)
  expect((await view(small)).preTurn).toEqual(call)
  expect(await view(button)).toMatchObject({ preTurn: null, preTurnOptions: null, version: 0, actions: [] })
  expect(JSON.stringify(await view(big))).not.toContain("call_any")
  const sync = await json<RoomSync>(await request(`/rooms/${room.id}/sync`, button, {}))
  expect(sync.version).toBe(0)
  expect(JSON.stringify(sync)).not.toMatch(/preTurn|call_any/)
  await queue(small, null)
  await queue(big, call)
  expect(await play(button, { type: "call" })).toMatchObject({ actor: 1, version: 1 })
  await queue(big, null) // Undo remains valid after an intervening limp.
  expect(await play(small, { type: "call" }, 1)).toMatchObject({ actor: 2, version: 2 })
})

test("queued actions chain once in the prior transaction and cannot leak across streets", async () => {
  const { button, small, big, queue, play, view, gameId } = await preTurnTable()
  await queue(small, { type: "raise", amount: 30 })
  await queue(big, { type: "call_any" })
  const id = crypto.randomUUID()
  const next = await play(button, { type: "call" }, 0, id)
  expect(next).toMatchObject({ actor: 0, version: 3, pot: 70 })
  expect(next.actions.map(({ playerId, action, chips, automatic }) => [playerId, action, chips, automatic])).toEqual([
    [big, { type: "call" }, 20, false], [small, { type: "raise", amount: 30 }, 25, false],
    [button, { type: "call" }, 10, false],
  ])
  expect((await play(button, { type: "call" }, 0, id)).version).toBe(3)
  await queue(small, { type: "check_fold" }, 409) // Their previous decision already executed.
  await queue(big, { type: "call_any" }, 200, 3)
  expect(await play(button, { type: "call" }, 3)).toMatchObject({ phase: "flop", actor: 1, version: 4 })
  await queue(big, { type: "call_any" }, 409, 3)
  expect((await view(big)).preTurn).toBeNull()
  expect((await database.db.execute(sql`select * from game_pre_turns where game_id = ${gameId}`)).rows).toHaveLength(0)
})

test("a raise ahead clears a queued raise immediately and leaves the player a live turn", async () => {
  const { button, small, big, queue, play, view } = await preTurnTable()
  const raise = { type: "raise", amount: 100 } as const
  await queue(big, raise)
  await play(button, { type: "raise", amount: 20 })
  expect(await view(big)).toMatchObject({ preTurn: null, preTurnOptions: { raise: null } })
  await queue(big, raise, 409, 1)
  expect(await play(small, { type: "fold" }, 1)).toMatchObject({ actor: 2, version: 2 })
  expect((await view(big)).legal?.raise).toEqual({ min: 30, max: 1000 })
})

test("a timeout also executes pending decisions, settling the hand once", async () => {
  const { button, small, big, queue, view, gameId } = await preTurnTable(10)
  await queue(small, { type: "check_fold" })
  await queue(big, { type: "call_any" })
  now += 10_001
  const [one, two] = await Promise.all([view(button), view(big)])
  for (const game of [one, two]) {
    expect(game).toMatchObject({ phase: "showdown", version: 2, preTurn: null, preTurnOptions: null })
    expect(game.actions.map(({ automatic }) => automatic)).toEqual([false, true])
  }
  expect((await database.db.execute(sql`select * from game_results where game_id = ${gameId}`)).rows).toHaveLength(3)
})

test("room chat validates rich messages and preserves text for existing clients", async () => {
  const alice = await createPlayer()
  const room = await json<RoomView>(await request("/rooms", alice, settings), 201)
  const path = `/rooms/${room.id}`
  const sticker = { type: "sticker", caption: "Nice hand!", face: "🐟", color: "mint" }
  const gif = { type: "gif", id: "abc123" }
  const post = (content: unknown) => request(`${path}/messages`, alice, content)
  expect((await request(`${path}/messages`, outsider, gif)).status).toBe(404)
  for (const invalid of [
    { text: "x".repeat(241) }, { text: "two\nlines" },
    { ...gif, id: "https://example.com/1.gif" }, { ...gif, playerId: outsider },
    { ...sticker, face: "<img>" }, { ...sticker, color: "unknown" }, { ...sticker, caption: "" },
    { ...sticker, caption: "x".repeat(21) }, { ...sticker, caption: "\ud800" },
  ]) expect((await post(invalid)).status).toBe(400)
  const old = await json<RoomMessage>(await post({ text: "Hi 👑" }), 201)
  const linked = await json<RoomMessage>(await post(gif), 201)
  const custom = await json<RoomMessage>(await post(sticker), 201)
  expect(old).toMatchObject({ text: "Hi 👑", media: null })
  expect(old.content).toEqual({ type: "text", text: "Hi 👑" })
  expect(linked).toMatchObject({ text: "https://giphy.com/gifs/abc123", media: gif })
  expect(custom).toMatchObject({ text: "🐟 Nice hand!", media: sticker })
  const sync = await json<RoomSync>(await request(`${path}/sync?after=1`, alice, {}))
  expect(sync.messages).toEqual([linked, custom])
  const long = { type: "text", text: "x".repeat(400) }
  expect(await json<RoomMessage>(await post(long), 201)).toMatchObject({ content: long, text: long.text })
})
