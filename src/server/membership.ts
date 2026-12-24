import { and, asc, eq } from "drizzle-orm"
import type { Database, Transaction } from "../db/client"
import { profiles, roomMembers } from "../db/schema"
import { fail } from "./http"

export async function members(db: Database | Transaction, roomId: string) {
  return db.select({ id: profiles.id, name: profiles.name, avatar: profiles.avatar, seat: roomMembers.seat })
    .from(roomMembers).innerJoin(profiles, eq(profiles.id, roomMembers.playerId))
    .where(eq(roomMembers.roomId, roomId)).orderBy(asc(roomMembers.seat))
}

export async function requireMember(db: Database | Transaction, roomId: string, playerId: string) {
  const [member] = await db.select({ seat: roomMembers.seat }).from(roomMembers)
    .where(and(eq(roomMembers.roomId, roomId), eq(roomMembers.playerId, playerId)))
  if (!member) fail(404, "Room not found")
  return member
}

