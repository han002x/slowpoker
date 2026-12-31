import { commit, legalActions, needsAction } from "./betting"
import { blindsForDeal, syncTurn, turnMs } from "./clocks"
import { shuffledDeck } from "./deck"
import type { RandomIndex } from "./deck"
import { clockwise, settlePots } from "./pots"
import type { GameEvent, GameState, HandPlayer, PlayerAction, Seat, Street, TableRules } from "./types"

export { turnMs }
export const showdownMs = 7_000
export class InvalidAction extends Error {}

const runoutDurations: Record<Street, number> = {
  preflop: 5_600,
  flop: 3_900,
  turn: 2_600,
  river: 0,
}

export function runoutDurationMs(from: Street): number {
  return runoutDurations[from]
}

function finish(state: GameState, now: number, runoutFrom?: Street) {
  const { awards, refunds, showdown } = settlePots(state.players.filter((player) => player.cards.length), state.board, state.dealer)
  for (const player of state.players) {
    player.stack += (awards.find((award) => award.playerId === player.id)?.chips ?? 0)
      + (refunds.get(player.id) ?? 0)
  }
  state.result = {
    pot: awards.reduce((sum, award) => sum + award.chips, 0),
    awards,
    showdown,
    players: state.players.filter((player) => player.cards.length).map((player) => ({
      playerId: player.id,
      won: awards.some((award) => award.playerId === player.id && award.chips > 0),
      net: (awards.find((award) => award.playerId === player.id)?.chips ?? 0)
        + (refunds.get(player.id) ?? 0) - player.committed,
      stack: player.stack,
    })),
  }
  const durationMs = showdown && runoutFrom ? runoutDurationMs(runoutFrom) : 0
  state.runout = durationMs > 0 && runoutFrom ? { from: runoutFrom, startedAt: now, durationMs } : null
  state.phase = state.players.filter((player) => player.stack > 0).length < 2 ? "completed" : "showdown"
  state.actor = null
  state.deadline = state.phase === "showdown" ? now + durationMs + showdownMs : null
}

const nextStreet = { preflop: "flop", flop: "turn", turn: "river" } as const

function advance(state: GameState, after: number, now: number) {
  delete state.timebankActive
  if (state.players.filter((player) => !player.folded).length === 1) {
    finish(state, now)
    return
  }
  const startPhase = state.phase
  const startBoardLength = state.board.length
  while (state.phase !== "showdown" && state.phase !== "completed") {
    const next = clockwise(state.players, after).find((player) => needsAction(state, player))
    if (next) {
      const remainingMs = next.handTimeLeftMs ?? turnMs
      state.actor = next.seat
      state.deadline = state.idle && remainingMs > 0 ? null : now + remainingMs
      if (state.idle) state.idle = { seenAt: now, remainingMs }
      return
    }
    if (state.phase === "river") {
      const runoutFrom = state.board.length > startBoardLength && startPhase !== "river" && startPhase !== "showdown" && startPhase !== "completed"
        ? startPhase
        : undefined
      finish(state, now, runoutFrom)
      return
    }
    state.phase = nextStreet[state.phase]
    state.deck.pop()
    const count = state.phase === "flop" ? 3 : 1
    for (let i = 0; i < count; i++) state.board.push(state.deck.pop()!)
    state.bet = 0
    state.minRaise = state.bigBlind
    for (const player of state.players) {
      player.streetChips = 0
      player.actedAt = null
    }
    after = state.dealer
  }
}

export function deal(
  seats: Seat[], rules: TableRules, now: number,
  random: RandomIndex, previous?: GameState,
): GameState {
  if (previous && (previous.phase !== "showdown" || previous.deadline === null || previous.deadline > now)) {
    throw new Error("The next hand is not ready to deal")
  }
  const blinds = blindsForDeal(seats, rules, now, previous)
  const handTimeSeconds = rules.handTimeSeconds ?? undefined
  const timebank = handTimeSeconds === undefined ? rules.timebank ?? undefined : undefined
  const remainingUses = new Map(previous?.players.map((player) => [player.id, player.timebankLeft]))
  const players: HandPlayer[] = seats.map(({ id, seat, stack }) => ({
    id, seat, stack, cards: [], folded: stack === 0, committed: 0, streetChips: 0, actedAt: null,
    handTimeLeftMs: handTimeSeconds === undefined ? undefined : handTimeSeconds * 1000,
    timebankLeft: timebank ? remainingUses.get(id) ?? timebank.uses : undefined,
  }))
  const active = players.filter((player) => player.stack > 0)
  if (active.length < 2 || seats.length > 9 || new Set(seats.map((player) => player.id)).size !== seats.length
    || new Set(seats.map((player) => player.seat)).size !== seats.length
    || seats.some(({ seat, stack }) => !Number.isSafeInteger(stack) || stack < 0 || !Number.isInteger(seat) || seat < 0 || seat > 8)
    || !Number.isSafeInteger(blinds.smallBlind) || !Number.isSafeInteger(blinds.bigBlind)
    || blinds.smallBlind < 1 || blinds.bigBlind <= blinds.smallBlind) {
    throw new Error("Invalid table setup")
  }
  let dealer = clockwise(active, previous?.dealer ?? 8)[0]
  if (active.length === 2 && previous) {
    const nextBigBlind = clockwise(active, previous.bigBlindSeat)[0]
    dealer = active.find((player) => player !== nextBigBlind)!
  }
  const order = clockwise(active, dealer.seat)
  const small = active.length === 2 ? dealer : order[0]
  const big = active.length === 2 ? order[0] : order[1]
  const deck = shuffledDeck(random)
  for (let round = 0; round < 2; round++) {
    for (const player of order) player.cards.push(deck.pop()!)
  }
  commit(small, blinds.smallBlind)
  commit(big, blinds.bigBlind)
  const state: GameState = {
    handTimeSeconds, timebank,
    idle: previous?.idle || rules.idleMode ? { seenAt: now, remainingMs: turnMs } : undefined,
    ...blinds, players, dealer: dealer.seat, smallBlindSeat: small.seat, bigBlindSeat: big.seat,
    phase: "preflop", hand: (previous?.hand ?? 0) + 1, board: [], deck,
    bet: blinds.bigBlind, minRaise: blinds.bigBlind, actor: null, deadline: null, result: null,
  }
  advance(state, big.seat, now)
  return state
}

function applyAction(
  original: GameState, id: string, action: PlayerAction, now: number, automatic: boolean,
): { state: GameState; event: GameEvent } {
  const legal = legalActions(original, id)
  if (!legal) throw new InvalidAction("It is not your turn")
  if (!automatic && original.deadline !== null && now >= original.deadline) {
    throw new InvalidAction("Turn expired")
  }
  const state = structuredClone(original)
  const player = state.players.find((candidate) => candidate.id === id)!
  const stackBefore = player.stack
  const phase = state.phase as Street
  if (action.type === "fold") player.folded = true
  else if (action.type === "check" && legal.check) player.actedAt = state.bet
  else if (action.type === "call" && legal.call > 0) commit(player, legal.call)
  else if (action.type === "raise" && legal.raise && Number.isSafeInteger(action.amount)
    && action.amount >= legal.raise.min && action.amount <= legal.raise.max) {
    commit(player, action.amount - player.streetChips)
  } else if (action.type === "all_in" && legal.allIn) commit(player, player.stack)
  else throw new InvalidAction("Action is not available")
  if (player.handTimeLeftMs !== undefined && state.deadline !== null) {
    player.handTimeLeftMs = Math.min(player.handTimeLeftMs, Math.max(0, state.deadline - now))
  }
  const increase = player.streetChips - state.bet
  if (increase > 0) {
    if (increase >= state.minRaise) state.minRaise = increase
    state.bet = player.streetChips
  }
  player.actedAt = state.bet
  const chips = stackBefore - player.stack
  advance(state, player.seat, now)
  return { state: syncTurn(state, now, id), event: { playerId: id, phase, action, automatic, chips } }
}

export function act(state: GameState, id: string, action: PlayerAction, now: number) {
  return applyAction(syncTurn(state, now, id), id, action, now, false)
}

export function useTimebank(original: GameState, id: string, now: number): GameState {
  const state = syncTurn(original, now, id)
  if (!legalActions(state, id)) throw new InvalidAction("It is not your turn")
  if (state.deadline === null || now >= state.deadline) throw new InvalidAction("Turn expired")
  const { timebank } = state
  const player = state.players.find((candidate) => candidate.id === id)!
  const remaining = player.timebankLeft ?? 0
  if (!timebank || remaining <= 0) throw new InvalidAction("No timebank uses left")
  if (state.timebankActive) throw new InvalidAction("Timebank already used this turn")
  const deadline = state.deadline + timebank.seconds * 1000
  return {
    ...state,
    deadline,
    timebankActive: true,
    players: state.players.map((candidate) => candidate === player
      ? { ...player, timebankLeft: remaining - 1 }
      : candidate),
    idle: state.idle && { seenAt: now, remainingMs: deadline - now },
  }
}

export function tick(original: GameState, now: number, random: RandomIndex, viewerId?: string) {
  const state = syncTurn(original, now, viewerId)
  if (state.deadline === null || state.deadline > now) return { state, event: null }
  if (state.phase === "showdown") {
    const next = deal(state.players, state, now, random, state)
    return { state: syncTurn(next, now, viewerId), event: null }
  }
  const player = state.players.find((candidate) => candidate.seat === state.actor)!
  if (state.idle && state.idle.remainingMs > 0 && player.id !== viewerId) return { state, event: null }
  return applyAction(state, player.id, { type: legalActions(state, player.id)?.check ? "check" : "fold" }, now, true)
}
