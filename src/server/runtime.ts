import { connectDatabase } from "../db/client"
import { createApp } from "./app"

let app: ReturnType<typeof createApp> | undefined

export function handleRequest(request: Request) {
  const { DATABASE_URL } = process.env
  if (!app) {
    if (!DATABASE_URL) {
      if (new URL(request.url).pathname === "/api/health") return Response.json({ ok: false }, { status: 503 })
      return Response.json({ error: "The server is missing its PostgreSQL connection string" }, {
        status: 503, headers: { "Cache-Control": "private, no-store" },
      })
    }
    const { db } = connectDatabase(DATABASE_URL)
    app = createApp({ db, cronSecret: process.env.CRON_SECRET })
  }
  return app.fetch(request)
}
