import { and, asc, eq, exists, gt, isNull, lt, lte, or, sql } from "drizzle-orm"
import { Hono } from "hono"
import type { Database } from "../../db/client"
import { games, gameStates, profiles, roomMembers, roomMessages, rooms } from "../../db/schema"
import { secureIndex } from "../../game/deck"
import { deal } from "../../game/engine"
import type { RoomMessage, RoomSummary, RoomSync } from "../../shared/contracts"
import { chatCursorSchema, chatHistoryLimit, idSchema, joinSchema, messageSchema, roomSettingsSchema } from "../../shared/schemas"
import { body, fail, validate } from "../http"
import type { ApiEnvironment, Dependencies } from "../http"
import { limit } from "../middleware/auth"
import { members, withRoomActivity } from "../membership"
import { saveInitialState } from "./games"

const messageFields = {
  version: roomMessages.version, playerId: roomMessages.playerId, text: roomMessages.text,
  media: roomMessages.media, sentAt: roomMessages.sentAt,
}

function roomMessage(row: Omit<RoomMessage, "content">): RoomMessage {
  return { ...row, content: row.media ?? { type: "text", text: row.text } }
}

async function roomSnapshot(db: Database, roomId: string, playerId: string): Promise<Omit<RoomSync, "messages"> & { chatVersion: number }> {
  const membership = db.select({ seat: roomMembers.seat }).from(roomMembers)
    .where(and(eq(roomMembers.roomId, roomId), eq(roomMembers.playerId, playerId)))
  const rows = await withRoomActivity(db, roomId, playerId).select({
    room: rooms,
    game: { id: games.id, status: games.status },
    version: gameStates.version,
    member: { id: profiles.id, name: profiles.name, avatar: profiles.avatar, seat: roomMembers.seat },
    online: sql<boolean | null>`${roomMembers.lastSeenAt} >= statement_timestamp() - interval '15 seconds'`,
    active: sql<boolean | null>`${roomMembers.lastVisibleAt} > statement_timestamp() - interval '10 seconds'`,
  }).from(rooms).leftJoin(games, eq(rooms.currentGameId, games.id))
    .leftJoin(gameStates, eq(gameStates.gameId, games.id))
    .innerJoin(roomMembers, eq(rooms.id, roomMembers.roomId))
    .innerJoin(profiles, eq(profiles.id, roomMembers.playerId))
    .where(and(eq(rooms.id, roomId), exists(membership))).orderBy(asc(roomMembers.seat))
  if (!rows.length) fail(404, "Room not found")
  const online = rows.filter((row) => row.online)
  const {
    id, code, hostId, name, startingChips, smallBlind, bigBlind, capacity, blindMode, blindInterval, handTimeSeconds,
    timebank, chatVersion,
  } = rows[0].room
  return {
    room: {
      id, code, hostId, name, startingChips, smallBlind, bigBlind, capacity, blindMode, blindInterval, handTimeSeconds,
      timebank, chatVersion,
      members: rows.map((row) => row.member), game: rows[0].game,
    },
    version: rows[0].version,
    chatVersion,
    online: online.map((row) => row.member.id),
    idle: online.filter((row) => !row.active).map((row) => row.member.id),
  }
}

export function roomRoutes({ db, now = Date.now }: Dependencies) {
  const route = new Hono<ApiEnvironment>()

  route.get("/", async (context) => {
    const memberships = await db.select({ id: rooms.id, name: rooms.name, status: games.status })
      .from(roomMembers).innerJoin(rooms, eq(roomMembers.roomId, rooms.id))
      .leftJoin(games, eq(rooms.currentGameId, games.id))
      .where(eq(roomMembers.playerId, context.get("playerId")))
      .orderBy(asc(rooms.name), asc(rooms.id))
    const summaries: RoomSummary[] = memberships.map(({ id, name, status }) => ({ id, name, status: status ?? "waiting" }))
    return context.json({ rooms: summaries })
  })

  route.post("/", limit(db, "create", 8), async (context) => {
    const settings = await body(context, roomSettingsSchema)
    const playerId = context.get("playerId")
    const roomId = await db.transaction(async (tx) => {
      for (let attempt = 0; attempt < 5; attempt++) {
        const code = secureIndex(2 ** 32).toString(16).padStart(8, "0").toUpperCase()
        const [room] = await tx.insert(rooms).values({ ...settings, hostId: playerId, code })
          .onConflictDoNothing({ target: rooms.code }).returning({ id: rooms.id })
        if (room) {
          await tx.insert(roomMembers).values({ roomId: room.id, playerId, seat: 0 })
          return room.id
        }
      }
      fail(503, "Unable to allocate a room code")
    })
    return context.json((await roomSnapshot(db, roomId, playerId)).room, 201)
  })

  route.post("/join", limit(db, "join", 12), async (context) => {
    const { code } = await body(context, joinSchema)
    const playerId = context.get("playerId")
    const roomId = await db.transaction(async (tx) => {
      const [room] = await tx.update(rooms).set({ lastActiveAt: sql`statement_timestamp()` })
        .where(eq(rooms.code, code)).returning()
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
    return context.json((await roomSnapshot(db, roomId, playerId)).room)
  })

  route.get("/:id", async (context) => {
    const roomId = validate(idSchema, context.req.param("id"))
    return context.json((await roomSnapshot(db, roomId, context.get("playerId"))).room)
  })

  route.post("/:id/sync", async (context) => {
    const roomId = validate(idSchema, context.req.param("id"))
    const playerId = context.get("playerId")
    const after = validate(chatCursorSchema, context.req.query("after"))
    // A background tab keeps the player online without overriding a visible tab.
    const away = context.req.query("away") === "1"
    const lastContact = away ? roomMembers.lastSeenAt : roomMembers.lastVisibleAt
    await db.update(roomMembers).set({
      lastSeenAt: sql`statement_timestamp()`,
      lastVisibleAt: away ? undefined : sql`statement_timestamp()`,
    }).where(and(
      eq(roomMembers.roomId, roomId),
      eq(roomMembers.playerId, playerId),
      or(isNull(lastContact), lt(lastContact, sql`statement_timestamp() - interval '5 seconds'`)),
    ))
    const { chatVersion, ...snapshot } = await roomSnapshot(db, roomId, playerId)
    const messages = after >= chatVersion ? [] : await db.select(messageFields).from(roomMessages)
      .where(and(eq(roomMessages.roomId, roomId), gt(roomMessages.version, after), lte(roomMessages.version, chatVersion)))
      .orderBy(asc(roomMessages.version))
    return context.json({ ...snapshot, messages: messages.map(roomMessage) } satisfies RoomSync)
  })

  route.post("/:id/messages", limit(db, "chat", 30), async (context) => {
    const roomId = validate(idSchema, context.req.param("id"))
    const playerId = context.get("playerId")
    const content = await body(context, messageSchema)
    const media = content.type === "text" ? null : content
    const text = content.type === "text" ? content.text
      : content.type === "gif" ? `https://giphy.com/gifs/${content.id}` : `${content.face} ${content.caption}`
    const message = await db.transaction(async (tx) => {
      const member = tx.select({ seat: roomMembers.seat }).from(roomMembers)
        .where(and(eq(roomMembers.roomId, roomId), eq(roomMembers.playerId, playerId)))
      // Serialize sends per room so a poll can never skip a slower, earlier commit.
      const [room] = await tx.update(rooms).set({
        chatVersion: sql`${rooms.chatVersion} + 1`, lastActiveAt: sql`statement_timestamp()`,
      }).where(and(eq(rooms.id, roomId), exists(member))).returning({ version: rooms.chatVersion })
      if (!room) fail(404, "Room not found")
      const [sent] = await tx.insert(roomMessages).values({ roomId, playerId, text, media, version: room.version }).returning(messageFields)
      if (room.version > chatHistoryLimit) {
        await tx.delete(roomMessages).where(and(eq(roomMessages.roomId, roomId), lte(roomMessages.version, room.version - chatHistoryLimit)))
      }
      return sent
    })
    return context.json(roomMessage(message), 201)
  })

  route.post("/:id/start", limit(db, "start", 10), async (context) => {
    const id = validate(idSchema, context.req.param("id"))
    const gameId = await db.transaction(async (tx) => {
      const [room] = await tx.update(rooms).set({ lastActiveAt: sql`statement_timestamp()` })
        .where(eq(rooms.id, id)).returning()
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
        room, now(), secureIndex,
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
