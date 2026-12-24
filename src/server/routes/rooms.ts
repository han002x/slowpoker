import { asc, eq } from "drizzle-orm"
import { Hono } from "hono"
import type { Database } from "../../db/client"
import { games, profiles, roomMembers, rooms } from "../../db/schema"
import { secureIndex } from "../../game/deck"
import { deal } from "../../game/engine"
import type { RoomView } from "../../shared/contracts"
import { idSchema, joinSchema, roomSettingsSchema } from "../../shared/schemas"
import { body, fail, validate } from "../http"
import type { ApiEnvironment, Dependencies } from "../http"
import { limit, playerProfile } from "../middleware/auth"
import { members, requireMember } from "../membership"
import { saveInitialState } from "./games"

async function roomView(db: Database, roomId: string): Promise<RoomView> {
  // Read membership and current game with one database snapshot.
  const rows = await db.select({
    room: rooms,
    game: { id: games.id, status: games.status },
    member: { id: profiles.id, name: profiles.name, avatar: profiles.avatar, seat: roomMembers.seat },
  }).from(rooms).leftJoin(games, eq(rooms.currentGameId, games.id))
    .innerJoin(roomMembers, eq(rooms.id, roomMembers.roomId))
    .innerJoin(profiles, eq(profiles.id, roomMembers.playerId))
    .where(eq(rooms.id, roomId)).orderBy(asc(roomMembers.seat))
  if (!rows.length) fail(404, "Room not found")
  const { id, code, hostId, name, startingChips, smallBlind, bigBlind, capacity } = rows[0].room
  return {
    id, code, hostId, name, startingChips, smallBlind, bigBlind, capacity,
    members: rows.map((row) => row.member), game: rows[0].game,
  }
}

export function roomRoutes({ db, now = Date.now }: Dependencies) {
  const route = new Hono<ApiEnvironment>()

  route.post("/", limit(db, "create", 8), async (context) => {
    const settings = await body(context, roomSettingsSchema)
    const id = context.get("playerId")
    await playerProfile(db, id)
    const roomId = await db.transaction(async (tx) => {
      for (let attempt = 0; attempt < 5; attempt++) {
        const code = secureIndex(2 ** 32).toString(16).padStart(8, "0").toUpperCase()
        const [room] = await tx.insert(rooms).values({ ...settings, hostId: id, code })
          .onConflictDoNothing({ target: rooms.code }).returning({ id: rooms.id })
        if (room) {
          await tx.insert(roomMembers).values({ roomId: room.id, playerId: id, seat: 0 })
          return room.id
        }
      }
      fail(503, "Unable to allocate a room code")
    })
    return context.json(await roomView(db, roomId), 201)
  })

  route.post("/join", limit(db, "join", 12), async (context) => {
    const { code } = await body(context, joinSchema)
    const playerId = context.get("playerId")
    await playerProfile(db, playerId)
    const roomId = await db.transaction(async (tx) => {
      const [room] = await tx.select().from(rooms).where(eq(rooms.code, code)).for("update")
      if (!room) fail(404, "Room code not found")
      const seated = await members(tx, room.id)
      if (seated.some((member) => member.id === playerId)) return room.id
      if (room.currentGameId) {
        const [game] = await tx.select({ status: games.status }).from(games).where(eq(games.id, room.currentGameId))
        if (game.status === "playing") fail(409, "This table is already playing")
      }
      if (seated.length >= room.capacity) fail(409, "This table is full")
      const seat = Array.from({ length: room.capacity }, (_, index) => index)
        .find((index) => !seated.some((member) => member.seat === index))!
      await tx.insert(roomMembers).values({ roomId: room.id, playerId, seat })
      return room.id
    })
    return context.json(await roomView(db, roomId))
  })

  route.get("/:id", async (context) => {
    const id = validate(idSchema, context.req.param("id"))
    await requireMember(db, id, context.get("playerId"))
    return context.json(await roomView(db, id))
  })

  route.post("/:id/start", limit(db, "start", 10), async (context) => {
    const id = validate(idSchema, context.req.param("id"))
    const gameId = await db.transaction(async (tx) => {
      const [room] = await tx.select().from(rooms).where(eq(rooms.id, id)).for("update")
      if (!room) fail(404, "Room not found")
      if (room.hostId !== context.get("playerId")) fail(403, "Only the host can start this game")
      if (room.currentGameId) {
        const [game] = await tx.select().from(games).where(eq(games.id, room.currentGameId))
        if (game.status === "playing") return game.id
      }
      const seated = await members(tx, id)
      if (seated.length < 2) fail(409, "Seat at least two players to start")
      const state = deal(
        seated.map((member) => ({ id: member.id, seat: member.seat, stack: room.startingChips })),
        { smallBlind: room.smallBlind, bigBlind: room.bigBlind }, now(), secureIndex,
      )
      const [game] = await tx.insert(games).values({
        roomId: id,
        status: state.phase === "completed" ? "completed" : "playing",
      }).returning({ id: games.id })
      await saveInitialState(tx, game.id, state)
      await tx.update(rooms).set({ currentGameId: game.id }).where(eq(rooms.id, id))
      return game.id
    })
    return context.json({ gameId }, 201)
  })

  return route
}

