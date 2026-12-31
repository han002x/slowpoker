import { createApp } from "../../src/server/app"
import { testDatabase } from "./database"

const { db, pool } = await testDatabase()
const app = createApp({ db })
const server = Bun.serve({ port: 3011, hostname: "127.0.0.1", fetch: app.fetch })

const vite = Bun.spawn([process.execPath, "--bun", "vite", "--host", "127.0.0.1", "--port", "4173", "--strictPort"], {
  stdout: "inherit",
  stderr: "inherit",
  env: { ...process.env, SLOWPOKER_API_TARGET: "http://127.0.0.1:3011", VITE_GIPHY_API_KEY: "test-key" },
})
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => vite.kill(signal))
const exit = await vite.exited
await server.stop(true)
await pool.end()
process.exitCode = exit
