import { and, desc, eq, sql } from "drizzle-orm"
import { Hono } from "hono"
import { gameResults, games, profiles, roomMembers, rooms } from "../../db/schema"
import type { PlayerStats, Standing } from "../../shared/contracts"
import { idSchema, playerReferenceSchema, profileSchema } from "../../shared/schemas"
import { body, fail, validate } from "../http"
import type { ApiEnvironment, Dependencies } from "../http"
import { requireMember } from "../membership"
import { limit } from "../middleware/auth"

const profileFields = { id: profiles.id, publicId: profiles.publicId, name: profiles.name, avatar: profiles.avatar }

const totals = {
  handsPlayed: sql<number>`count(${gameResults.hand})`.mapWith(Number),
  handsWon: sql<number>`count(*) filter (where ${gameResults.won})`.mapWith(Number),
  netChips: sql<number>`coalesce(sum(${gameResults.net}), 0)`.mapWith(Number),
}

const allTime = {
  handsPlayed: sql<number>`${profiles.archivedHands} + ${totals.handsPlayed}`.mapWith(Number),
  handsWon: sql<number>`${profiles.archivedWins} + ${totals.handsWon}`.mapWith(Number),
  netChips: sql<number>`${profiles.archivedNet} + ${totals.netChips}`.mapWith(Number),
}

function withWinRate(player: Omit<Standing, "winRate">): Standing {
  return { ...player, winRate: player.handsPlayed ? player.handsWon / player.handsPlayed : 0 }
}

export function playerRoutes({ db }: Dependencies) {
  const route = new Hono<ApiEnvironment>()

  route.get("/profile", async (context) => {
    const [profile] = await db.select(profileFields).from(profiles).where(eq(profiles.id, context.get("playerId")))
    if (!profile) fail(404, "Player not found")
    return context.json(profile)
  })
  route.patch("/profile", limit(db, "profile", 12), async (context) => {
    const profile = await body(context, profileSchema)
    const id = context.get("playerId")
    const [updated] = await db.update(profiles).set(profile).where(eq(profiles.id, id)).returning(profileFields)
    if (!updated) fail(404, "Player not found")
    return context.json(updated)
  })

  route.get("/leaderboards", async (context) => {
    const query = context.req.query("room")
    const roomId = query === undefined ? undefined : validate(idSchema, query)
    if (roomId) await requireMember(db, roomId, context.get("playerId"))
    const scores = roomId ? totals : allTime
    const rows = await db.select({
      id: profiles.id, name: profiles.name, avatar: profiles.avatar, ...scores,
    }).from(profiles)
      .leftJoin(gameResults, eq(profiles.id, gameResults.playerId))
      .leftJoin(games, eq(games.id, gameResults.gameId))
      .where(roomId ? eq(games.roomId, roomId) : undefined)
      .groupBy(profiles.id)
      .having(sql`${scores.handsPlayed} > 0`)
      .orderBy(desc(scores.netChips), desc(scores.handsWon), profiles.id)
      .limit(100)
    return context.json({ standings: rows.map(withWinRate) })
  })

  route.get("/players/:id/stats", async (context) => {
    const reference = validate(playerReferenceSchema, context.req.param("id"))
    let id = reference
    if (reference.length === 8) {
      const [match] = await db.select({ id: profiles.id }).from(profiles).where(eq(profiles.publicId, reference))
      if (!match) fail(404, "Player not found")
      id = match.id
    }
    const viewer = context.get("playerId")
    const [[player], sessions] = await Promise.all([
      db.select({ id: profiles.id, name: profiles.name, avatar: profiles.avatar, ...allTime })
        .from(profiles).leftJoin(gameResults, eq(profiles.id, gameResults.playerId))
        .where(eq(profiles.id, id)).groupBy(profiles.id),
      db.select({
        gameId: games.id, roomName: rooms.name, status: games.status, startedAt: games.createdAt,
        stack: sql<number>`(array_agg(${gameResults.stack} order by ${gameResults.hand} desc))[1]`.mapWith(Number),
        ...totals,
      }).from(gameResults).innerJoin(games, eq(games.id, gameResults.gameId))
        .innerJoin(rooms, eq(rooms.id, games.roomId))
        .where(and(eq(gameResults.playerId, id), viewer === id ? undefined : sql`exists (
          select from ${roomMembers} where ${roomMembers.roomId} = ${games.roomId}
          and ${roomMembers.playerId} = ${viewer}
        )`))
        .groupBy(games.id, rooms.id).orderBy(desc(games.createdAt)).limit(25),
    ])
    if (!player) fail(404, "Player not found")
    return context.json({ totals: withWinRate(player), sessions } satisfies PlayerStats)
  })
  return route
}
