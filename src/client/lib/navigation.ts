import { useSyncExternalStore } from "react"

function subscribe(callback: () => void) {
  window.addEventListener("popstate", callback)
  return () => window.removeEventListener("popstate", callback)
}

export const useLocation = () => useSyncExternalStore(subscribe, () => location.pathname + location.search)

export function navigate(path: string) {
  if (path === location.pathname + location.search) return
  history.pushState(null, "", path)
  window.dispatchEvent(new PopStateEvent("popstate"))
  window.scrollTo(0, 0)
}

export function openRoom(id: string, playerId: string) {
  localStorage.setItem(`slowpoker.room.${playerId}`, id)
  navigate(`/room/${id}`)
}
