import type { Card, GameEvent, GamePhase, HandResult, LegalActions } from "../game/types"
import type { ProfileInput, RoomSettings } from "./schemas"

export interface Profile extends ProfileInput { id: string }
export interface Member extends Profile { seat: number }
export interface RoomView extends RoomSettings {
  id: string
  code: string
  hostId: string
  members: Member[]
  game: { id: string; status: "playing" | "completed" } | null
}

export interface GameView {
  id: string
  version: number
  serverTime: number
  hand: number
  phase: Exclude<GamePhase, "waiting">
  dealer: number
  smallBlindSeat: number
  bigBlindSeat: number
  actor: number | null
  deadline: number | null
  board: Card[]
  pot: number
  smallBlind: number
  bigBlind: number
  players: (Member & {
    stack: number
    streetChips: number
    folded: boolean
    hasCards: boolean
    cards: Card[]
  })[]
  legal: LegalActions | null
  result: Omit<HandResult, "players"> | null
  actions: (GameEvent & { version: number; hand: number })[]
}

export interface Standing extends Profile {
  handsPlayed: number
  handsWon: number
  netChips: number
  winRate: number
}

export interface PlayerStats {
  totals: Standing
  sessions: {
    gameId: string
    roomName: string
    status: "playing" | "completed"
    startedAt: string
    handsPlayed: number
    handsWon: number
    netChips: number
    stack: number
  }[]
}
