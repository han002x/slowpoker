import type { GameState, Seat, TableRules } from "./types"

export const turnMs = 45_000
const idleGraceMs = 10_000
const heartbeatMs = 4_000

export function blindsForDeal(seats: Seat[], rules: TableRules, now: number, previous?: GameState) {
  const { smallBlind, bigBlind, blindMode, blindInterval } = rules
  let tournament = previous?.tournament
  if (!previous && blindMode && blindMode !== "fixed") {
    if (!blindInterval || !Number.isSafeInteger(blindInterval) || blindInterval < 1) {
      throw new Error("Invalid blind interval")
    }
    // Further doubling is redundant once even the small blind covers every stack.
    const total = seats.reduce((sum, seat) => sum + seat.stack, 0)
    tournament = {
      unit: blindMode, interval: blindInterval, startedAt: now, level: 1,
      maxLevel: 1 + Math.max(0, Math.ceil(Math.log2(total / smallBlind))),
    }
  }
  if (!tournament) return { smallBlind, bigBlind }

  // If everyone left during showdown, the next deal waits for the first request.
  // Count the normal showdown delay, but exclude any further idle time.
  if (tournament.unit === "minutes" && previous?.idle && previous.deadline !== null) {
    tournament = { ...tournament, startedAt: tournament.startedAt + Math.max(0, now - previous.deadline) }
  }
  const elapsed = tournament.unit === "hands" ? previous?.hand ?? 0 : (now - tournament.startedAt) / 60_000
  const level = Math.max(tournament.level, Math.min(tournament.maxLevel, 1 + Math.floor(elapsed / tournament.interval)))
  const factor = 2 ** (level - tournament.level)
  return {
    smallBlind: (previous?.smallBlind ?? smallBlind) * factor,
    bigBlind: (previous?.bigBlind ?? bigBlind) * factor,
    tournament: { ...tournament, level },
  }
}

export function nextClockCheck(state: GameState, viewerId?: string): number | null {
  const { idle, actor, deadline } = state
  if (!idle || idle.remainingMs === 0 || actor === null) return deadline
  if (state.players.some((player) => player.seat === actor && player.id === viewerId)) {
    return deadline === null ? idle.seenAt : Math.min(deadline, idle.seenAt + heartbeatMs)
  }
  return deadline === null ? null : idle.seenAt + idleGraceMs
}

// Only authenticated contact from the actor confirms time spent deciding.
// A missing heartbeat freezes both clocks at the last confirmed instant.
export function syncTurn(state: GameState, now: number, viewerId?: string): GameState {
  const { idle, deadline } = state
  // An exhausted hand clock needs no heartbeat to resolve the next action.
  if (!idle || idle.remainingMs === 0 || state.actor === null) return state
  const present = state.players.some((player) => player.seat === state.actor && player.id === viewerId)
  const paused = deadline === null || now - idle.seenAt >= idleGraceMs
  if (!present) return paused && deadline !== null ? { ...state, deadline: null } : state
  if (!paused && (now <= idle.seenAt || now >= deadline)) return state

  const next = { ...state, deadline: paused ? now + idle.remainingMs : deadline }
  if (paused && state.tournament?.unit === "minutes") {
    next.tournament = { ...state.tournament, startedAt: state.tournament.startedAt + now - idle.seenAt }
  }
  next.idle = { seenAt: now, remainingMs: next.deadline - now }
  return next
}
