import { createHash, randomBytes, randomUUID } from "node:crypto"
import { getCookie, setCookie } from "hono/cookie"
import { createMiddleware } from "hono/factory"
import type { Context } from "hono"
import { and, eq, gt, lt, sql } from "drizzle-orm"
import type { Database } from "../../db/client"
import { playerSessions, profiles, rateLimits } from "../../db/schema"
import { recoverySchema } from "../../shared/schemas"
import { body, fail } from "../http"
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

// Fold activity into authentication without a write on every room poll.
function withPlayerActivity(db: Database, token: string) {
  const player = db.select({ id: playerSessions.playerId }).from(playerSessions).where(activeSession(token))
  const activity = db.$with("player_activity").as(
    db.update(profiles).set({ lastActiveAt: sql`statement_timestamp()` }).where(and(
      eq(profiles.id, player),
      lt(profiles.lastActiveAt, sql`statement_timestamp() - interval '1 minute'`),
    )),
  )
  return db.with(activity)
}

function setSessionCookie(context: Context, token: string) {
  setCookie(context, cookieName, token, {
    httpOnly: true,
    secure: new URL(context.req.url).protocol === "https:",
    sameSite: "Strict",
    path: "/api",
    maxAge: sessionSeconds,
  })
}

export async function startSession(context: Context, db: Database) {
  let token = sessionToken(context)
  const expiresAt = new Date(Date.now() + sessionSeconds * 1000)
  const [existing] = token
    ? await withPlayerActivity(db, token).update(playerSessions).set({ expiresAt })
      .where(activeSession(token)).returning({ id: playerSessions.playerId })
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
  setSessionCookie(context, token)
  return context.json({ ok: true }, existing ? 200 : 201)
}

export async function createRecoveryCode(context: Context<ApiEnvironment>, db: Database) {
  const secret = randomBytes(24).toString("base64url")
  const [profile] = await db.update(profiles).set({ recoveryHash: hashToken(secret) })
    .where(eq(profiles.id, context.get("playerId"))).returning({ publicId: profiles.publicId })
  if (!profile) fail(404, "Player not found")
  return context.json({ code: `${profile.publicId}-${secret}` })
}

export async function restorePlayer(context: Context<ApiEnvironment>, db: Database) {
  const { code } = await body(context, recoverySchema)
  const publicId = code.slice(0, 8).toUpperCase()
  const oldToken = sessionToken(context)!
  const newToken = randomBytes(32).toString("base64url")
  await db.transaction(async (tx) => {
    const [target] = await tx.update(profiles).set({ lastActiveAt: sql`statement_timestamp()` })
      .where(and(eq(profiles.publicId, publicId), eq(profiles.recoveryHash, hashToken(code.slice(9)))))
      .returning({ id: profiles.id })
    if (!target) fail(400, "This recovery code is invalid or the profile has expired.")
    if (target.id === context.get("playerId")) fail(409, "You are already using this player ID.")

    // Replace only the requesting browser's session. Other devices keep their seats.
    const [previous] = await tx.delete(playerSessions).where(activeSession(oldToken))
      .returning({ id: playerSessions.playerId })
    if (!previous) fail(401, "Your player session changed. Refresh to reconnect.")
    await tx.insert(playerSessions).values({
      tokenHash: hashToken(newToken), playerId: target.id, expiresAt: new Date(Date.now() + sessionSeconds * 1000),
    })
  })
  setSessionCookie(context, newToken)
  return context.json({ ok: true })
}

export function requirePlayer(db: Database) {
  return createMiddleware<ApiEnvironment>(async (context, next) => {
    const token = sessionToken(context)
    if (!token) fail(401, "Your player session is unavailable. Refresh to reconnect.")
    const [session] = await withPlayerActivity(db, token).select({ playerId: playerSessions.playerId })
      .from(playerSessions).where(activeSession(token))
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
