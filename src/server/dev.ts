import { handleRequest } from "./runtime"

const api = Bun.serve({ port: 3001, hostname: "127.0.0.1", fetch: handleRequest })
const vite = Bun.spawn([process.execPath, "--bun", "vite", "--host", "0.0.0.0", ...process.argv.slice(2)], {
  stdin: "inherit", stdout: "inherit", stderr: "inherit",
})
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => vite.kill(signal))
}
const exit = await vite.exited
await api.stop()
process.exitCode = exit
