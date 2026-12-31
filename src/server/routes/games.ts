import { and, desc, eq, lt, sql } from "drizzle-orm"
import { Hono } from "hono"
import type { Database, Transaction } from "../../db/client"
import { gameActions, gamePlacements, gameResults, gameStates, games, hands, roomMembers } from "../../db/schema"
import { legalActions } from "../../game/betting"
import { nextClockCheck } from "../../game/clocks"
import { secureIndex } from "../../game/deck"
import { act, InvalidAction, tick, useTimebank } from "../../game/engine"
import { resolveGamePlacements } from "../../game/rating"
import type { GameEvent, GameState } from "../../game/types"
import type { ActionHistory, GameView } from "../../shared/contracts"
import { actionRequestSchema, historyQuerySchema, idSchema, timebankRequestSchema } from "../../shared/schemas"
import { body, fail, validate } from "../http"
import type { ApiEnvironment, Dependencies } from "../http"
import { limit } from "../middleware/auth"
import { members, withRoomActivity } from "../membership"

type Snapshot = typeof gameStates.$inferSelect

async function recordResult(tx: Transaction, gameId: string, state: GameState) {
  if (!state.result) return
  await tx.insert(gameResults).values(state.result.players.map((player) => ({ gameId, hand: state.hand, ...player })))
  await tx.update(hands).set({ completed: true }).where(and(eq(hands.gameId, gameId), eq(hands.number, state.hand)))
}

async function recordPlacements(tx: Transaction, gameId: string) {
  const { rows } = await tx.execute<{
    playerId: string
    lastHand: number
    finalStack: number
    startStackOnLastHand: number
  }>(sql`
    select distinct on (player_id)
      player_id as "playerId",
      hand::int as "lastHand",
      stack::int as "finalStack",
      (stack - net)::int as "startStackOnLastHand"
    from ${gameResults}
    where game_id = ${gameId}
    order by player_id, hand desc
  `)
  if (rows.length < 2) return
  const placements = resolveGamePlacements(rows)
  await tx.insert(gamePlacements)
    .values(placements.map((placement) => ({ gameId, ...placement })))
    .onConflictDoNothing()
}

export async function saveInitialState(tx: Transaction, gameId: string, state: GameState) {
  await tx.insert(hands).values({ gameId, number: state.hand })
  await recordResult(tx, gameId, state)
  if (state.phase === "completed") await recordPlacements(tx, gameId)
  await tx.insert(gameStates).values({ gameId, version: 0, snapshot: state })
}

async function saveTransition(tx: Transaction, before: Snapshot, state: GameState, event: GameEvent | null, actionId?: string) {
  const { gameId, version, snapshot } = before
  if (event) await tx.insert(gameActions).values({
    ...event, id: actionId, gameId, version, hand: snapshot.hand,
  })
  if (state.hand !== snapshot.hand) await tx.insert(hands).values({ gameId, number: state.hand })
  if (state.result && (state.hand !== snapshot.hand || !snapshot.result)) await recordResult(tx, gameId, state)
  if (state.phase === "completed" && snapshot.phase !== "completed") {
    await tx.update(games).set({ status: "completed" }).where(eq(games.id, gameId))
    await recordPlacements(tx, gameId)
  }
  await tx.update(gameStates).set({ version: version + 1, snapshot: state }).where(eq(gameStates.gameId, gameId))
  return { gameId, version: version + 1, snapshot: state }
}

async function authorizedGame(db: Database, gameId: string, id: string) {
  const room = db.select({ id: games.roomId }).from(games).where(eq(games.id, gameId))
  const [game] = await withRoomActivity(db, room, id).select({ roomId: games.roomId })
    .from(games).innerJoin(roomMembers, and(eq(roomMembers.roomId, games.roomId), eq(roomMembers.playerId, id)))
    .where(eq(games.id, gameId))
  if (!game) fail(404, "Game not found")
  return game
}

async function history(db: Database, gameId: string, before: number): Promise<ActionHistory> {
  const size = 30
  const rows = await db.select({
    playerId: gameActions.playerId, phase: gameActions.phase, action: gameActions.action, chips: gameActions.chips,
    automatic: gameActions.automatic, version: gameActions.version, hand: gameActions.hand,
  }).from(gameActions).where(and(eq(gameActions.gameId, gameId), lt(gameActions.version, before)))
    .orderBy(desc(gameActions.version)).limit(size + 1)
  return { actions: rows.slice(0, size), hasOlder: rows.length > size }
}

async function view(db: Database, roomId: string, row: Snapshot, id: string, now: number): Promise<GameView> {
  const { gameId, version, snapshot: state } = row
  const [seated, recent] = await Promise.all([members(db, roomId), history(db, gameId, version)])
  const { phase, board, hand, deadline, actor, dealer, smallBlind, bigBlind, smallBlindSeat, bigBlindSeat } = state
  const legal = legalActions(state, id)
  const idle = actor !== null ? state.idle : undefined
  return {
    blindLevel: state.tournament?.level ?? null,
    pausedMs: idle && deadline === null ? idle.remainingMs : null,
    timebank: state.timebank ? {
      remaining: state.players.find((player) => player.id === id)?.timebankLeft ?? 0,
      active: state.timebankActive ?? false,
    } : null,
    refreshAt: nextClockCheck(state, id),
    id: gameId, version, serverTime: now, phase, board, hand, deadline, actor, dealer, smallBlind,
    bigBlind, smallBlindSeat, bigBlindSeat, ...recent, legal,
    pot: state.result?.pot ?? state.players.reduce((sum, player) => sum + player.committed, 0),
    result: state.result && { pot: state.result.pot, awards: state.result.awards, showdown: state.result.showdown },
    runout: state.runout ?? null,
    players: state.players.map((player) => {
      const profile = seated.find((member) => member.id === player.id)!
      const reveal = player.id === id || (state.result?.showdown && !player.folded)
      return {
        ...profile, stack: player.stack, streetChips: state.result ? 0 : player.streetChips,
        folded: player.folded, hasCards: player.cards.length > 0, cards: reveal ? player.cards : [],
      }
    }),
  }
}

async function loadLocked(tx: Transaction, gameId: string) {
  const [row] = await tx.select().from(gameStates).where(eq(gameStates.gameId, gameId)).for("update")
  if (!row) fail(404, "Game not found")
  return row
}

async function resolveDeadline(tx: Transaction, row: Snapshot, now: number, viewerId?: string) {
  const checkAt = nextClockCheck(row.snapshot, viewerId)
  if (checkAt === null || checkAt > now) return row
  const { state, event } = tick(row.snapshot, now, secureIndex, viewerId)
  if (state === row.snapshot) return row
  // A heartbeat alone must not invalidate an action already in flight.
  if (!event && state.hand === row.snapshot.hand && state.deadline === row.snapshot.deadline) {
    await tx.update(gameStates).set({ snapshot: state }).where(eq(gameStates.gameId, row.gameId))
    return { ...row, snapshot: state }
  }
  return saveTransition(tx, row, state, event)
}

export function gameRoutes({ db, now = Date.now }: Dependencies) {
  const route = new Hono<ApiEnvironment>()

  route.get("/:id", async (context) => {
    const gameId = validate(idSchema, context.req.param("id"))
    const id = context.get("playerId")
    const { roomId } = await authorizedGame(db, gameId, id)
    const [row] = await db.select().from(gameStates).where(eq(gameStates.gameId, gameId))
    if (!row) fail(404, "Game not found")
    const viewerId = context.req.query("away") === "1" ? undefined : id
    const checkAt = nextClockCheck(row.snapshot, viewerId)
    const current = checkAt !== null && checkAt <= now()
      ? await db.transaction(async (tx) => resolveDeadline(tx, await loadLocked(tx, gameId), now(), viewerId))
      : row
    return context.json(await view(db, roomId, current, id, now()))
  })

  route.get("/:id/actions", async (context) => {
    const gameId = validate(idSchema, context.req.param("id"))
    const { before } = validate(historyQuerySchema, context.req.query())
    await authorizedGame(db, gameId, context.get("playerId"))
    return context.json(await history(db, gameId, before))
  })

  route.post("/:id/actions", limit(db, "action", 90), async (context) => {
    const gameId = validate(idSchema, context.req.param("id"))
    const input = await body(context, actionRequestSchema)
    const id = context.get("playerId")
    const { roomId } = await authorizedGame(db, gameId, id)
    const outcome = await db.transaction(async (tx) => {
      const locked = await loadLocked(tx, gameId)
      const [duplicate] = await tx.select().from(gameActions)
        .where(and(eq(gameActions.gameId, gameId), eq(gameActions.id, input.id)))
      if (duplicate) {
        const sameAmount = duplicate.action.type !== "raise" ||
          (input.action.type === "raise" && input.action.amount === duplicate.action.amount)
        if (duplicate.automatic || duplicate.playerId !== id || duplicate.version !== input.version
          || duplicate.action.type !== input.action.type || !sameAmount) {
          fail(409, "Action ID has already been used")
        }
        return { row: locked }
      }
      const time = now()
      const current = await resolveDeadline(tx, locked, time, id)
      if (input.version !== current.version) return { conflict: "The game changed. Review the current table." }
      try {
        const { state, event } = act(current.snapshot, id, input.action, time)
        return { row: await saveTransition(tx, current, state, event, input.id) }
      } catch (error) {
        if (error instanceof InvalidAction) return { conflict: error.message }
        throw error
      }
    })
    if (!outcome.row) fail(409, outcome.conflict ?? "The game changed")
    return context.json(await view(db, roomId, outcome.row, id, now()))
  })

  route.post("/:id/timebank", limit(db, "action", 90), async (context) => {
    const gameId = validate(idSchema, context.req.param("id"))
    const { version } = await body(context, timebankRequestSchema)
    const id = context.get("playerId")
    const { roomId } = await authorizedGame(db, gameId, id)
    const outcome = await db.transaction(async (tx) => {
      const locked = await loadLocked(tx, gameId)
      const time = now()
      const current = await resolveDeadline(tx, locked, time, id)
      if (version !== current.version) return { conflict: "The game changed. Review the current table." }
      try {
        const state = useTimebank(current.snapshot, id, time)
        return { row: await saveTransition(tx, current, state, null) }
      } catch (error) {
        if (error instanceof InvalidAction) return { conflict: error.message }
        throw error
      }
    })
    if (!outcome.row) fail(409, outcome.conflict ?? "The game changed")
    return context.json(await view(db, roomId, outcome.row, id, now()))
  })

  return route
}
