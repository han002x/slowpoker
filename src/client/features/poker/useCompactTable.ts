import { useSyncExternalStore } from "react"

const compact = window.matchMedia("(max-width: 860px), (max-height: 599px)")

function subscribe(callback: () => void) {
  compact.addEventListener("change", callback)
  return () => compact.removeEventListener("change", callback)
}

export function useCompactTable() {
  return useSyncExternalStore(subscribe, () => compact.matches)
}
