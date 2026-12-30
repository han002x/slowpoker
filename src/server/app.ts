import { Hono } from "hono"
import { bodyLimit } from "hono/body-limit"
import { HTTPException } from "hono/http-exception"
import { cleanupIdle } from "./cleanup"
import type { ApiEnvironment, Dependencies } from "./http"
import { createRecoveryCode, limit, requirePlayer, restorePlayer, startSession } from "./middleware/auth"
import { gameRoutes } from "./routes/games"
import { playerRoutes } from "./routes/players"
import { roomRoutes } from "./routes/rooms"

export function createApp(dependencies: Dependencies) {
  const app = new Hono<ApiEnvironment>().basePath("/api")
  app.use("*", async (context, next) => {
    context.header("Cache-Control", "private, no-store")
    await next()
  })
  app.use("*", bodyLimit({ maxSize: 4096, onError: (context) => context.json({ error: "Request is too large" }, 413) }))
  app.get("/health", (context) => context.json({ ok: true }))
  app.use("*", async (context, next) => {
    const origin = context.req.header("Origin")
    if (context.req.method !== "GET" && origin && origin !== new URL(context.req.url).origin) {
      return context.json({ error: "Request origin is not allowed" }, 403)
    }
    await next()
  })
  app.get("/cron/cleanup", async (context) => {
    const secret = dependencies.cronSecret
    if (!secret || context.req.header("Authorization") !== `Bearer ${secret}`) {
      return context.json({ error: "Unauthorized" }, 401)
    }
    if (context.req.method !== "GET") return context.body(null, 405)
    return context.json(await cleanupIdle(dependencies.db))
  })
  app.post("/session", (context) => startSession(context, dependencies.db))
  app.use("*", requirePlayer(dependencies.db))
  app.post("/session/recovery-code", limit(dependencies.db, "recovery-code", 5),
    (context) => createRecoveryCode(context, dependencies.db))
  app.post("/session/restore", limit(dependencies.db, "restore", 10),
    (context) => restorePlayer(context, dependencies.db))
  app.route("/rooms", roomRoutes(dependencies))
  app.route("/games", gameRoutes(dependencies))
  app.route("/", playerRoutes(dependencies))
  app.notFound((context) => context.json({ error: "Not found" }, 404))
  app.onError((error, context) => {
    if (error instanceof HTTPException) return context.json({ error: error.message }, error.status)
    console.error("API error", error.name, "code" in error ? error.code : undefined)
    return context.json({ error: "Something went wrong. Try again." }, 500)
  })
  return app
}
