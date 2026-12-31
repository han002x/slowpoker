export const ranks = ["2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K", "A"] as const
export const suits = ["c", "d", "h", "s"] as const
export type Card = `${(typeof ranks)[number]}${(typeof suits)[number]}`
export type Street = "preflop" | "flop" | "turn" | "river"
export type GamePhase = "waiting" | Street | "showdown" | "completed"

export type PlayerAction =
  | { type: "fold" | "check" | "call" | "all_in" }
  | { type: "raise"; amount: number }

export type PreTurnAction =
  | { type: "check_fold" }
  | { type: "call_any" }
  | { type: "raise"; amount: number }

export interface PreTurnOptions {
  raise: { min: number; max: number } | null
}

export interface Seat {
  id: string
  seat: number
  stack: number
}

export interface HandPlayer extends Seat {
  cards: Card[]
  folded: boolean
  committed: number
  streetChips: number
  actedAt: number | null
  timebankLeft?: number
}

export interface Award {
  playerId: string
  chips: number
  hand: string | null
}

export interface HandResult {
  pot: number
  awards: Award[]
  showdown: boolean
  players: { playerId: string; won: boolean; net: number; stack: number }[]
}

export interface TimebankSettings {
  uses: number
  seconds: number
}

export interface TableRules {
  smallBlind: number
  bigBlind: number
  blindMode?: "fixed" | "hands" | "minutes"
  blindInterval?: number
  handTimeSeconds?: number | null
  timebank?: TimebankSettings | null
}

export interface RunoutInfo {
  from: Street
  startedAt: number
  durationMs: number
}

export interface GameState {
  tournament?: {
    unit: "hands" | "minutes"
    interval: number
    startedAt: number
    level: number
    maxLevel: number
  }
  idle?: { seenAt: number; paused?: boolean }
  handTimeSeconds?: number
  timebank?: TimebankSettings
  timebankActive?: boolean
  phase: Exclude<GamePhase, "waiting">
  hand: number
  dealer: number
  smallBlindSeat: number
  bigBlindSeat: number
  smallBlind: number
  bigBlind: number
  players: HandPlayer[]
  deck: Card[]
  board: Card[]
  bet: number
  minRaise: number
  actor: number | null
  deadline: number | null
  result: HandResult | null
  runout?: RunoutInfo | null
}

export interface LegalActions {
  call: number
  check: boolean
  raise: { min: number; max: number } | null
  allIn: boolean
}

export interface GameEvent {
  playerId: string
  phase: Street
  action: PlayerAction
  chips: number | null
  automatic: boolean
}
