import { connectDatabase } from "../db/client"
import { createApp } from "./app"
import { supabaseVerifier } from "./middleware/auth"

let app: ReturnType<typeof createApp> | undefined

export function handleRequest(request: Request) {
  const { DATABASE_URL, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = process.env
  if (!app) {
    if (!DATABASE_URL || !SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
      if (new URL(request.url).pathname === "/api/health") return Response.json({ ok: false }, { status: 503 })
      return Response.json({ error: "The server is missing its Supabase configuration" }, {
        status: 503, headers: { "Cache-Control": "private, no-store" },
      })
    }
    const { db } = connectDatabase(DATABASE_URL)
    app = createApp({ db, verifyToken: supabaseVerifier(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY) })
  }
  return app.fetch(request)
}
