import { and, asc, eq, inArray, lt, sql } from "drizzle-orm"
import type { SQLWrapper } from "drizzle-orm"
import type { Database, Transaction } from "../db/client"
import { profiles, roomMembers, rooms } from "../db/schema"
import { fail } from "./http"

// Only direct member access keeps a room alive. Listing tables in the lobby does not.
export function withRoomActivity(db: Database | Transaction, roomId: string | SQLWrapper, playerId: string) {
  const membership = db.select({ id: roomMembers.roomId }).from(roomMembers)
    .where(and(eq(roomMembers.roomId, roomId), eq(roomMembers.playerId, playerId)))
  const activity = db.$with("room_activity").as(
    db.update(rooms).set({ lastActiveAt: sql`statement_timestamp()` }).where(and(
      inArray(rooms.id, membership),
      lt(rooms.lastActiveAt, sql`statement_timestamp() - interval '1 minute'`),
    )),
  )
  return db.with(activity)
}

export async function members(db: Database | Transaction, roomId: string) {
  return db.select({ id: profiles.id, name: profiles.name, avatar: profiles.avatar, seat: roomMembers.seat })
    .from(roomMembers).innerJoin(profiles, eq(profiles.id, roomMembers.playerId))
    .where(eq(roomMembers.roomId, roomId)).orderBy(asc(roomMembers.seat))
}

export async function requireMember(db: Database | Transaction, roomId: string, playerId: string) {
  const [member] = await withRoomActivity(db, roomId, playerId).select({ seat: roomMembers.seat }).from(roomMembers)
    .where(and(eq(roomMembers.roomId, roomId), eq(roomMembers.playerId, playerId)))
  if (!member) fail(404, "Room not found")
  return member
}

