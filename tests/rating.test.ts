import { describe, expect, test } from "bun:test"
import {
  calculateTournamentRating,
  gameScoreDelta,
  itmSpots,
  MAX_TOURNAMENT_PLAYERS,
  MIN_TOURNAMENT_PLAYERS,
  resolveGamePlacements,
  TOURNAMENT_RATING_BASELINE,
} from "../src/game/rating"

describe("tournament weighted rating (Option A)", () => {
  test("is zero-sum, strictly ordered by rank, and ITM-positive / OTM-negative for 2..9 players", () => {
    let previousFirstDelta = -Infinity
    for (let players = MIN_TOURNAMENT_PLAYERS; players <= MAX_TOURNAMENT_PLAYERS; players++) {
      const paid = itmSpots(players)
      const deltas = Array.from({ length: players }, (_, index) => gameScoreDelta(index + 1, players))
      const sum = deltas.reduce((total, value) => total + value, 0)
      expect(Math.abs(sum)).toBeLessThan(1e-9)

      for (let rank = 1; rank <= players; rank++) {
        if (rank <= paid) expect(deltas[rank - 1]).toBeGreaterThan(0)
        else expect(deltas[rank - 1]).toBeLessThan(0)
        if (rank > 1) expect(deltas[rank - 1]).toBeLessThan(deltas[rank - 2])
      }

      // 1st place strictly increases with table size N across 2..9 players.
      expect(deltas[0]).toBeGreaterThan(previousFirstDelta)
      previousFirstDelta = deltas[0]
    }
  })

  test("matches the reference per-game score table for 2, 4, 6, 8, and 9 players", () => {
    expect(gameScoreDelta(1, 2)).toBeCloseTo(141.421, 2)
    expect(gameScoreDelta(2, 2)).toBeCloseTo(-141.421, 2)

    expect(gameScoreDelta(1, 4)).toBeCloseTo(245.1, 1)
    expect(gameScoreDelta(2, 4)).toBeCloseTo(37.9, 1)
    expect(gameScoreDelta(3, 4)).toBeCloseTo(-128.2, 1)
    expect(gameScoreDelta(4, 4)).toBeCloseTo(-154.9, 1)

    expect(gameScoreDelta(1, 6)).toBeCloseTo(316.8, 1)
    expect(gameScoreDelta(3, 6)).toBeCloseTo(11.1, 1)
    expect(gameScoreDelta(4, 6)).toBeCloseTo(-126.1, 1)

    expect(gameScoreDelta(1, 9)).toBeCloseTo(419.2, 1)
    expect(gameScoreDelta(2, 9)).toBeCloseTo(238.8, 1)
    expect(gameScoreDelta(3, 9)).toBeCloseTo(117.7, 1)
    expect(gameScoreDelta(4, 9)).toBeCloseTo(-40.2, 1)
    expect(gameScoreDelta(9, 9)).toBeCloseTo(-180.8, 1)
  })

  test("applies Bayesian shrinkage across variable game counts", () => {
    expect(calculateTournamentRating(0, 0)).toBe(TOURNAMENT_RATING_BASELINE)
    const single2pWin = calculateTournamentRating(gameScoreDelta(1, 2), 1)
    const single9pWin = calculateTournamentRating(gameScoreDelta(1, 9), 1)
    const five2ndIn6p = calculateTournamentRating(gameScoreDelta(2, 6) * 5, 5)
    const five4thIn9p = calculateTournamentRating(gameScoreDelta(4, 9) * 5, 5)
    const five9thIn9p = calculateTournamentRating(gameScoreDelta(9, 9) * 5, 5)

    expect(single2pWin).toBeCloseTo(1023.6, 1)
    expect(single9pWin).toBeCloseTo(1069.9, 1)
    expect(five2ndIn6p).toBeCloseTo(1066.3, 1)
    expect(five4thIn9p).toBeCloseTo(979.9, 1)
    expect(five9thIn9p).toBeCloseTo(909.6, 1)
    expect(five4thIn9p).toBeGreaterThan(five9thIn9p)
  })

  test("resolves elimination order, simultaneous bust stack tie-breaks, and exact ties", () => {
    const placements = resolveGamePlacements([
      { playerId: "p1", lastHand: 8, finalStack: 600, startStackOnLastHand: 300 },
      { playerId: "p2", lastHand: 8, finalStack: 0, startStackOnLastHand: 200 },
      { playerId: "p3", lastHand: 8, finalStack: 0, startStackOnLastHand: 100 },
      { playerId: "p4", lastHand: 5, finalStack: 0, startStackOnLastHand: 150 },
      { playerId: "p5", lastHand: 5, finalStack: 0, startStackOnLastHand: 150 },
      { playerId: "p6", lastHand: 2, finalStack: 0, startStackOnLastHand: 100 },
    ])

    expect(placements.map(({ playerId, rank, tiedCount, itm }) => ({ playerId, rank, tiedCount, itm }))).toEqual([
      { playerId: "p1", rank: 1, tiedCount: 1, itm: true },
      { playerId: "p2", rank: 2, tiedCount: 1, itm: true },
      { playerId: "p3", rank: 3, tiedCount: 1, itm: true },
      { playerId: "p4", rank: 4, tiedCount: 2, itm: false },
      { playerId: "p5", rank: 4, tiedCount: 2, itm: false },
      { playerId: "p6", rank: 6, tiedCount: 1, itm: false },
    ])
    // Tied 4th/5th share the exact average of ranks 4 and 5, keeping total sum = 0.
    const tiedExpected = (gameScoreDelta(4, 6) + gameScoreDelta(5, 6)) / 2
    expect(placements[3].ratingDelta).toBeCloseTo(tiedExpected, 9)
    expect(placements[4].ratingDelta).toBeCloseTo(tiedExpected, 9)
    const totalDelta = placements.reduce((sum, entry) => sum + entry.ratingDelta, 0)
    expect(Math.abs(totalDelta)).toBeLessThan(1e-9)
  })

  test("rejects out-of-range player counts and ranks", () => {
    expect(() => gameScoreDelta(1, 1)).toThrow()
    expect(() => gameScoreDelta(1, 10)).toThrow()
    expect(() => gameScoreDelta(0, 4)).toThrow()
    expect(() => gameScoreDelta(5, 4)).toThrow()
    expect(() => gameScoreDelta(4, 4, 2)).toThrow()
  })
})
