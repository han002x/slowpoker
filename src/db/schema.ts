import { sql } from "drizzle-orm"
import { bigint, boolean, doublePrecision, foreignKey, integer, jsonb, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core"
import type { AnyPgColumn } from "drizzle-orm/pg-core"
import type { GameState, PlayerAction, PreTurnAction, Street } from "../game/types"
import type { MessageMedia, ProfileInput, RoomSettings } from "../shared/schemas"

export const profiles = pgTable("profiles", {
  id: uuid().primaryKey(),
  lastActiveAt: timestamp("last_active_at", { withTimezone: true }).defaultNow().notNull(),
  archivedHands: bigint("archived_hands", { mode: "number" }).notNull().default(0),
  archivedWins: bigint("archived_wins", { mode: "number" }).notNull().default(0),
  archivedNet: bigint("archived_net", { mode: "number" }).notNull().default(0),
  archivedTournamentGames: integer("archived_tournament_games").notNull().default(0),
  archivedTournamentWins: integer("archived_tournament_wins").notNull().default(0),
  archivedTournamentItm: integer("archived_tournament_itm").notNull().default(0),
  archivedTournamentRankSum: doublePrecision("archived_tournament_rank_sum").notNull().default(0),
  archivedTournamentDelta: doublePrecision("archived_tournament_delta").notNull().default(0),
  recoveryHash: text("recovery_hash"),
  publicId: text("public_id").notNull().unique().default(sql`upper(left(gen_random_uuid()::text, 8))`),
  name: text().notNull(),
  avatar: text().$type<ProfileInput["avatar"]>().notNull().default("jade"),
})

export const playerSessions = pgTable("player_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  playerId: uuid("player_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
})

export const rooms = pgTable("rooms", {
  id: uuid().defaultRandom().primaryKey(),
  lastActiveAt: timestamp("last_active_at", { withTimezone: true }).defaultNow().notNull(),
  code: text().notNull().unique(),
  name: text().notNull(),
  hostId: uuid("host_id").notNull().references(() => profiles.id),
  capacity: integer().notNull(),
  startingChips: integer("starting_chips").notNull(),
  smallBlind: integer("small_blind").notNull(),
  bigBlind: integer("big_blind").notNull(),
  blindMode: text("blind_mode").$type<RoomSettings["blindMode"]>().notNull().default("fixed"),
  blindInterval: integer("blind_interval").notNull().default(10),
  handTimeSeconds: integer("hand_time_seconds"),
  chatVersion: integer("chat_version").notNull().default(0),
  timebank: jsonb().$type<RoomSettings["timebank"]>(),
  currentGameId: uuid("current_game_id").references((): AnyPgColumn => games.id),
})

export const roomMembers = pgTable("room_members", {
  roomId: uuid("room_id").notNull().references(() => rooms.id, { onDelete: "cascade" }),
  playerId: uuid("player_id").notNull().references(() => profiles.id),
  seat: integer().notNull(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
  lastVisibleAt: timestamp("last_visible_at", { withTimezone: true }),
}, (table) => [primaryKey({ columns: [table.roomId, table.playerId] })])

export const roomMessages = pgTable("room_messages", {
  roomId: uuid("room_id").notNull(),
  version: integer().notNull(),
  playerId: uuid("player_id").notNull(),
  text: text().notNull(),
  media: jsonb().$type<MessageMedia>(),
  sentAt: timestamp("sent_at", { withTimezone: true, mode: "string" }).defaultNow().notNull(),
}, (table) => [
  primaryKey({ columns: [table.roomId, table.version] }),
  foreignKey({ columns: [table.roomId, table.playerId], foreignColumns: [roomMembers.roomId, roomMembers.playerId] }).onDelete("cascade"),
])

export const games = pgTable("games", {
  id: uuid().defaultRandom().primaryKey(),
  roomId: uuid("room_id").notNull().references(() => rooms.id, { onDelete: "cascade" }),
  status: text().$type<"playing" | "completed">().notNull().default("playing"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }).defaultNow().notNull(),
})

export const hands = pgTable("hands", {
  gameId: uuid("game_id").notNull().references(() => games.id, { onDelete: "cascade" }),
  number: integer().notNull(),
  completed: boolean().notNull().default(false),
}, (table) => [primaryKey({ columns: [table.gameId, table.number] })])

export const gameStates = pgTable("game_states", {
  gameId: uuid("game_id").primaryKey().references(() => games.id, { onDelete: "cascade" }),
  version: integer().notNull(),
  snapshot: jsonb().$type<GameState>().notNull(),
})

export const gamePreTurns = pgTable("game_pre_turns", {
  gameId: uuid("game_id").notNull().references(() => games.id, { onDelete: "cascade" }),
  playerId: uuid("player_id").notNull().references(() => profiles.id, { onDelete: "cascade" }),
  hand: integer().notNull(),
  phase: text().$type<Street>().notNull(),
  action: jsonb().$type<PreTurnAction>().notNull(),
}, (table) => [primaryKey({ columns: [table.gameId, table.playerId] })])

export const gameActions = pgTable("game_actions", {
  gameId: uuid("game_id").notNull(),
  id: uuid().defaultRandom().notNull(),
  hand: integer().notNull(),
  playerId: uuid("player_id").notNull().references(() => profiles.id),
  version: integer().notNull(),
  phase: text().$type<Street>().notNull(),
  action: jsonb().$type<PlayerAction>().notNull(),
  chips: integer(),
  automatic: boolean().notNull(),
}, (table) => [
  primaryKey({ columns: [table.gameId, table.id] }),
  foreignKey({ columns: [table.gameId, table.hand], foreignColumns: [hands.gameId, hands.number] }).onDelete("cascade"),
])

export const gameResults = pgTable("game_results", {
  gameId: uuid("game_id").notNull(),
  hand: integer().notNull(),
  playerId: uuid("player_id").notNull().references(() => profiles.id),
  won: boolean().notNull(),
  net: integer().notNull(),
  stack: integer().notNull(),
}, (table) => [
  primaryKey({ columns: [table.gameId, table.hand, table.playerId] }),
  foreignKey({ columns: [table.gameId, table.hand], foreignColumns: [hands.gameId, hands.number] }).onDelete("cascade"),
])

export const gamePlacements = pgTable("game_placements", {
  gameId: uuid("game_id").notNull().references(() => games.id, { onDelete: "cascade" }),
  playerId: uuid("player_id").notNull().references(() => profiles.id),
  rank: integer().notNull(),
  tiedCount: integer("tied_count").notNull().default(1),
  playerCount: integer("player_count").notNull(),
  itm: boolean().notNull(),
  ratingDelta: doublePrecision("rating_delta").notNull(),
}, (table) => [primaryKey({ columns: [table.gameId, table.playerId] })])

export const rateLimits = pgTable("rate_limits", {
  scope: text().notNull(),
  playerId: uuid("player_id").notNull(),
  window: integer().notNull(),
  count: integer().notNull(),
}, (table) => [primaryKey({ columns: [table.scope, table.playerId] })])
