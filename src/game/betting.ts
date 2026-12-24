import type { GameState, HandPlayer, LegalActions } from "./types"

export function commit(player: HandPlayer, amount: number) {
  const chips = Math.min(player.stack, amount)
  player.stack -= chips
  player.streetChips += chips
  player.committed += chips
}

function effectiveBet(state: GameState, player: HandPlayer): number {
  const others = state.players.filter((other) => other !== player && !other.folded)
  if (others.some((other) => other.stack > 0)) return state.bet
  return Math.max(player.streetChips, ...others.map((other) => other.streetChips))
}

export function needsAction(state: GameState, player: HandPlayer) {
  if (player.folded || player.stack === 0) return false
  const bet = effectiveBet(state, player)
  return player.streetChips < bet || (player.actedAt === null
    && state.players.some((other) => other !== player && !other.folded && other.stack > 0))
}

export function legalActions(state: GameState, id: string): LegalActions | null {
  const player = state.players.find((candidate) => candidate.seat === state.actor && candidate.id === id)
  if (!player) return null
  const toCall = effectiveBet(state, player) - player.streetChips
  const canRaise = (player.actedAt === null || state.bet - player.actedAt >= state.minRaise)
    && state.players.some((other) => other !== player && !other.folded && other.stack > 0)
  const max = player.streetChips + player.stack
  const min = state.bet + state.minRaise
  return {
    call: Math.min(toCall, player.stack),
    check: toCall === 0,
    raise: canRaise && max >= min ? { min, max } : null,
    allIn: player.stack <= toCall || canRaise,
  }
}
