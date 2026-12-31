import { useMemo, useState } from "react"
import { chips } from "../../lib/api"

const storageKey = "slowpoker.chipUnit"
const blinds = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 })

export function formatChips(amount: number) {
  return `${chips.format(amount)} ${amount === 1 ? "chip" : "chips"}`
}

export function formatBigBlinds(amount: number, bigBlind: number) {
  const value = amount / bigBlind
  if (value > 0 && value < 0.01) return `<${blinds.format(0.01)} BB`
  return `${blinds.format(value)} BB`
}

function readPreference() {
  try {
    return localStorage.getItem(storageKey) !== "chips"
  } catch {
    return true
  }
}

export function useChipDisplay(bigBlind?: number) {
  const [showBB, setShowBB] = useState(readPreference)

  return useMemo(() => ({
    showBB,
    toggle() {
      setShowBB(!showBB)
      try {
        localStorage.setItem(storageKey, showBB ? "chips" : "bb")
      } catch {
        // The table can still switch units when storage is unavailable.
      }
    },
    format(amount: number) {
      return showBB && bigBlind ? formatBigBlinds(amount, bigBlind) : chips.format(amount)
    },
    formatWithUnit(amount: number) {
      return showBB && bigBlind ? formatBigBlinds(amount, bigBlind) : formatChips(amount)
    },
  }), [bigBlind, showBB])
}

export type ChipDisplay = ReturnType<typeof useChipDisplay>
