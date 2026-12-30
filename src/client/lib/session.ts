import { api } from "./api"

let pendingSession: Promise<void> | undefined
const sessionKey = "slowpoker-player-session"

// Hold the lock until the browser has saved the cookie for other tabs.
async function changeSession(operation: () => Promise<void>) {
  if (navigator.locks) await navigator.locks.request(sessionKey, operation)
  else await operation()
}

export function ensurePlayerSession() {
  if (pendingSession) return pendingSession
  pendingSession = changeSession(async () => { await api("/session", { method: "POST" }) })
    .finally(() => { pendingSession = undefined })
  return pendingSession
}

const changes = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(sessionKey)
if (changes) changes.onmessage = () => window.location.reload()

export async function restoreSession(code: string) {
  await changeSession(async () => { await api("/session/restore", { method: "POST", body: { code } }) })
  changes?.postMessage("restored")
  // Reload all player-specific state, keeping an open invitation intact.
  if (new URLSearchParams(window.location.search).has("join")) window.location.reload()
  else window.location.replace("/profile")
}
