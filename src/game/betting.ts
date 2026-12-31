import type { GameState, HandPlayer, LegalActions, PlayerAction, PreTurnAction, PreTurnOptions } from "./types"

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
  return player ? bettingOptions(state, player) : null
}

function bettingOptions(state: GameState, player: HandPlayer): LegalActions {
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

// Only an unopened street can take a queued raise, including a short all-in.
function openingRaise(state: GameState, player: HandPlayer, legal: LegalActions) {
  const unopened = state.phase === "preflop" ? state.bet === state.bigBlind : state.bet === 0
  if (!unopened || player.actedAt !== null) return null
  if (legal.raise) return legal.raise
  const max = player.streetChips + player.stack
  return legal.allIn && max > state.bet ? { min: max, max } : null
}

export function preTurnOptions(state: GameState, id: string): PreTurnOptions | null {
  const player = state.players.find((candidate) => candidate.id === id)
  if (state.actor === null || !player || player.seat === state.actor || player.folded || !player.stack) return null
  // A player who already checked or called may face another bet this street.
  if (!needsAction(state, player) && !state.players.some((other) =>
    other !== player && !other.folded && other.streetChips + other.stack > state.bet)) return null
  return { raise: openingRaise(state, player, bettingOptions(state, player)) }
}

function inBounds(bounds: PreTurnOptions["raise"], amount: number) {
  return bounds !== null && Number.isSafeInteger(amount) && amount >= bounds.min && amount <= bounds.max
}

export function validPreTurn(options: PreTurnOptions | null, action: PreTurnAction) {
  return options !== null && (action.type !== "raise" || inBounds(options.raise, action.amount))
}

export function resolvePreTurnAction(state: GameState, id: string, action: PreTurnAction): PlayerAction | null {
  const legal = legalActions(state, id)
  if (!legal) return null
  if (action.type === "check_fold") return { type: legal.check ? "check" : "fold" }
  if (action.type === "call_any") return { type: legal.check ? "check" : "call" }
  const player = state.players.find((candidate) => candidate.id === id)!
  const bounds = openingRaise(state, player, legal)
  if (!bounds || !inBounds(bounds, action.amount)) return null
  return action.amount === bounds.max ? { type: "all_in" } : action
}
