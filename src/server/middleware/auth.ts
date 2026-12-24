import { createClient } from "@supabase/supabase-js"
import { createMiddleware } from "hono/factory"
import { eq, sql } from "drizzle-orm"
import type { Database } from "../../db/client"
import { profiles, rateLimits } from "../../db/schema"
import { idSchema } from "../../shared/schemas"
import { fail } from "../http"
import type { ApiEnvironment, VerifyToken } from "../http"

export function supabaseVerifier(url: string, key: string): VerifyToken {
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  return async (token) => {
    const { data, error } = await supabase.auth.getUser(token)
    if (error && (!error.status || error.status >= 500)) fail(503, "Authentication is temporarily unavailable")
    return data.user?.id ?? null
  }
}

export function requirePlayer(verify: VerifyToken) {
  return createMiddleware<ApiEnvironment>(async (context, next) => {
    const token = context.req.header("Authorization")?.match(/^Bearer ([^\s]+)$/i)?.[1]
    if (!token) fail(401, "Sign in to continue")
    const playerId = await verify(token)
    if (!idSchema.safeParse(playerId).success || !playerId) fail(401, "Your session has expired")
    context.set("playerId", playerId)
    await next()
  })
}

export async function playerProfile(db: Database, id: string) {
  const [existing] = await db.select().from(profiles).where(eq(profiles.id, id))
  if (existing) return existing
  const [created] = await db.insert(profiles).values({ id, name: `Guest ${id.slice(0, 4).toUpperCase()}` })
    .onConflictDoNothing().returning()
  if (created) return created
  const [profile] = await db.select().from(profiles).where(eq(profiles.id, id))
  return profile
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
