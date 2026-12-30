import { sql } from "drizzle-orm"
import { boolean, integer, jsonb, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core"
import type { AnyPgColumn } from "drizzle-orm/pg-core"
import type { GameState, PlayerAction, Street } from "../game/types"
import type { ProfileInput, RoomSettings } from "../shared/schemas"

export const profiles = pgTable("profiles", {
  id: uuid().primaryKey(),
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
  code: text().notNull().unique(),
  name: text().notNull(),
  hostId: uuid("host_id").notNull().references(() => profiles.id),
  capacity: integer().notNull(),
  startingChips: integer("starting_chips").notNull(),
  smallBlind: integer("small_blind").notNull(),
  bigBlind: integer("big_blind").notNull(),
  blindMode: text("blind_mode").$type<RoomSettings["blindMode"]>().notNull().default("fixed"),
  blindInterval: integer("blind_interval").notNull().default(10),
  idleMode: boolean("idle_mode").notNull().default(false),
  handTimeSeconds: integer("hand_time_seconds"),
  currentGameId: uuid("current_game_id").references((): AnyPgColumn => games.id),
})

export const roomMembers = pgTable("room_members", {
  roomId: uuid("room_id").notNull().references(() => rooms.id),
  playerId: uuid("player_id").notNull().references(() => profiles.id),
  seat: integer().notNull(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
}, (table) => [primaryKey({ columns: [table.roomId, table.playerId] })])

export const games = pgTable("games", {
  id: uuid().defaultRandom().primaryKey(),
  roomId: uuid("room_id").notNull().references(() => rooms.id),
  status: text().$type<"playing" | "completed">().notNull().default("playing"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "string" }).defaultNow().notNull(),
})

export const hands = pgTable("hands", {
  gameId: uuid("game_id").notNull().references(() => games.id),
  number: integer().notNull(),
  completed: boolean().notNull().default(false),
}, (table) => [primaryKey({ columns: [table.gameId, table.number] })])

export const gameStates = pgTable("game_states", {
  gameId: uuid("game_id").primaryKey().references(() => games.id),
  version: integer().notNull(),
  snapshot: jsonb().$type<GameState>().notNull(),
})

export const gameActions = pgTable("game_actions", {
  gameId: uuid("game_id").notNull().references(() => games.id),
  id: uuid().defaultRandom().notNull(),
  hand: integer().notNull(),
  playerId: uuid("player_id").notNull().references(() => profiles.id),
  version: integer().notNull(),
  phase: text().$type<Street>().notNull(),
  action: jsonb().$type<PlayerAction>().notNull(),
  chips: integer(),
  automatic: boolean().notNull(),
}, (table) => [primaryKey({ columns: [table.gameId, table.id] })])

export const gameResults = pgTable("game_results", {
  gameId: uuid("game_id").notNull().references(() => games.id),
  hand: integer().notNull(),
  playerId: uuid("player_id").notNull().references(() => profiles.id),
  won: boolean().notNull(),
  net: integer().notNull(),
  stack: integer().notNull(),
}, (table) => [primaryKey({ columns: [table.gameId, table.hand, table.playerId] })])

export const rateLimits = pgTable("rate_limits", {
  scope: text().notNull(),
  playerId: uuid("player_id").notNull(),
  window: integer().notNull(),
  count: integer().notNull(),
}, (table) => [primaryKey({ columns: [table.scope, table.playerId] })])
