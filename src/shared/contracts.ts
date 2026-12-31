import type { Card, GameEvent, GamePhase, HandResult, LegalActions, RunoutInfo } from "../game/types"
import type { MessageContent, ProfileInput, RoomSettings } from "./schemas"

interface PlayerSummary extends ProfileInput { id: string }
export interface Profile extends PlayerSummary { publicId: string }
export interface Member extends PlayerSummary { seat: number }
export interface RoomView extends RoomSettings {
  id: string
  chatVersion: number
  code: string
  hostId: string
  members: Member[]
  game: { id: string; status: "playing" | "completed" } | null
}

export interface RoomMessage {
  version: number
  playerId: string
  sentAt: string
  content: MessageContent
}

export interface RoomSync {
  room: RoomView
  version: number | null
  online: string[]
}

export interface RoomSummary {
  id: string
  name: string
  status: "waiting" | NonNullable<RoomView["game"]>["status"]
}

export interface ActionHistory {
  actions: (GameEvent & { version: number; hand: number })[]
  hasOlder: boolean
}

export interface GameView extends ActionHistory {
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
  timebank: { remaining: number; active: boolean } | null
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
  runout: RunoutInfo | null
  blindLevel: number | null
  pausedMs: number | null
  refreshAt: number | null
}

export interface Standing extends PlayerSummary {
  handsPlayed: number
  handsWon: number
  netChips: number
  winRate: number
}

export interface TournamentStanding extends PlayerSummary {
  gamesPlayed: number
  wins: number
  itmCount: number
  itmRate: number
  avgRank: number
  rating: number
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
