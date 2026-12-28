import { createHash, randomBytes, randomUUID } from "node:crypto"
import { getCookie, setCookie } from "hono/cookie"
import { createMiddleware } from "hono/factory"
import type { Context } from "hono"
import { and, eq, gt, sql } from "drizzle-orm"
import type { Database } from "../../db/client"
import { playerSessions, profiles, rateLimits } from "../../db/schema"
import { fail } from "../http"
import type { ApiEnvironment } from "../http"

const cookieName = "slowpoker_session"
const sessionSeconds = 365 * 24 * 60 * 60
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex")

function sessionToken(context: Context) {
  const token = getCookie(context, cookieName)
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : undefined
}

function activeSession(token: string) {
  return and(eq(playerSessions.tokenHash, hashToken(token)), gt(playerSessions.expiresAt, sql`now()`))
}

export async function startSession(context: Context, db: Database) {
  let token = sessionToken(context)
  const expiresAt = new Date(Date.now() + sessionSeconds * 1000)
  const [existing] = token
    ? await db.update(playerSessions).set({ expiresAt }).where(activeSession(token)).returning({ id: playerSessions.playerId })
    : []
  if (!existing || !token) {
    const newToken = randomBytes(32).toString("base64url")
    const playerId = randomUUID()
    await db.transaction(async (tx) => {
      for (let attempt = 0; attempt < 5; attempt++) {
        const [profile] = await tx.insert(profiles).values({ id: playerId, name: `Guest ${playerId.slice(0, 4).toUpperCase()}` })
          .onConflictDoNothing({ target: profiles.publicId }).returning({ id: profiles.id })
        if (profile) {
          await tx.insert(playerSessions).values({ tokenHash: hashToken(newToken), playerId, expiresAt })
          return
        }
      }
      fail(503, "Unable to allocate a player ID")
    })
    token = newToken
  }
  setCookie(context, cookieName, token, {
    httpOnly: true,
    secure: new URL(context.req.url).protocol === "https:",
    sameSite: "Strict",
    path: "/api",
    maxAge: sessionSeconds,
  })
  return context.json({ ok: true }, existing ? 200 : 201)
}

export function requirePlayer(db: Database) {
  return createMiddleware<ApiEnvironment>(async (context, next) => {
    const token = sessionToken(context)
    if (!token) fail(401, "Your player session is unavailable. Refresh to reconnect.")
    const [session] = await db.select({ playerId: playerSessions.playerId }).from(playerSessions).where(activeSession(token))
    if (!session) fail(401, "Your player session has expired. Refresh to reconnect.")
    context.set("playerId", session.playerId)
    await next()
  })
}

export function limit(db: Database, scope: string, maximum: number) {
  return createMiddleware<ApiEnvironment>(async (context, next) => {
    const window = Math.floor(Date.now() / 60_000)
    const [record] = await db.insert(rateLimits)
      .values({ scope, window, playerId: context.get("playerId"), count: 1 })
      .onConflictDoUpdate({
        target: [rateLimits.scope, rateLimits.playerId],
        set: {
          count: sql`case when ${rateLimits.window} >= excluded."window" then ${rateLimits.count} + 1 else 1 end`,
          window: sql`greatest(${rateLimits.window}, excluded."window")`,
        },
      }).returning({ count: rateLimits.count })
    if (record.count > maximum) {
      context.header("Retry-After", String(60 - Math.floor(Date.now() / 1000) % 60))
      fail(429, "Too many requests. Try again in a moment.")
    }
    await next()
  })
}
