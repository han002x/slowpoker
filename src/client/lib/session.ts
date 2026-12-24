import { api } from "./api"

let pendingSession: Promise<void> | undefined

export function ensurePlayerSession() {
  if (pendingSession) return pendingSession

  const start = async () => { await api("/session", { method: "POST" }) }
  // Hold the lock until the browser has saved the cookie for other tabs.
  async function initialize() {
    if (navigator.locks) await navigator.locks.request("slowpoker-player-session", start)
    else await start()
  }
  pendingSession = initialize().finally(() => { pendingSession = undefined })
  return pendingSession
}
