import { and, asc, eq, gt, lte, sql } from "drizzle-orm"
import { Hono } from "hono"
import type { Database } from "../../db/client"
import { roomMessages, rooms } from "../../db/schema"
import { chatHistorySize, chatQuerySchema, idSchema, messageSchema } from "../../shared/schemas"
import { body, fail, validate } from "../http"
import type { ApiEnvironment } from "../http"
import { requireMember } from "../membership"
import { limit } from "../middleware/auth"

export function chatRoutes(db: Database) {
  const route = new Hono<ApiEnvironment>()

  route.get("/", async (context) => {
    const roomId = validate(idSchema, context.req.param("id"))
    const { after } = validate(chatQuerySchema, context.req.query())
    await requireMember(db, roomId, context.get("playerId"))
    const messages = await db.select({
      version: roomMessages.version, playerId: roomMessages.playerId,
      content: roomMessages.content, sentAt: roomMessages.sentAt,
    }).from(roomMessages).where(and(eq(roomMessages.roomId, roomId), gt(roomMessages.version, after)))
      .orderBy(asc(roomMessages.version))
    return context.json(messages)
  })

  route.post("/", limit(db, "chat", 30), async (context) => {
    const roomId = validate(idSchema, context.req.param("id"))
    const content = await body(context, messageSchema)
    const playerId = context.get("playerId")
    const version = await db.transaction(async (tx) => {
      await requireMember(tx, roomId, playerId)
      // Serialize sends per room so readers can safely advance past every observed version.
      const [room] = await tx.update(rooms).set({ chatVersion: sql`${rooms.chatVersion} + 1` })
        .where(eq(rooms.id, roomId)).returning({ version: rooms.chatVersion })
      if (!room) fail(404, "Room not found")
      await tx.insert(roomMessages).values({ roomId, playerId, version: room.version, content })
      if (room.version > chatHistorySize) {
        await tx.delete(roomMessages).where(and(
          eq(roomMessages.roomId, roomId), lte(roomMessages.version, room.version - chatHistorySize),
        ))
      }
      return room.version
    })
    return context.json({ version }, 201)
  })

  return route
}
