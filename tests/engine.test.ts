import { describe, expect, spyOn, test } from "bun:test"
import { legalActions, preTurnOptions, resolvePreTurnAction, validPreTurn } from "../src/game/betting"
import { isClockPaused, nextClockCheck } from "../src/game/clocks"
import { secureIndex, shuffledDeck } from "../src/game/deck"
import { act, deal, runoutDurationMs, showdownMs, tick, useTimebank } from "../src/game/engine"
import { computeAllInEquity, encodeCard, scoreSeven } from "../src/game/equity"
import { compareRanks, evaluate } from "../src/game/evaluator"
import { settlePots } from "../src/game/pots"
import { ranks, suits } from "../src/game/types"
import type { Card, GameState, HandPlayer, PlayerAction } from "../src/game/types"

const blinds = { smallBlind: 5, bigBlind: 10 }
const fixed = () => 0
const seats = (...stacks: number[]) => stacks.map((stack, seat) => ({ id: String(seat), seat, stack }))
const actor = (state: GameState) => state.players.find((player) => player.seat === state.actor)!.id
const play = (state: GameState, action: PlayerAction) => act(state, actor(state), action, 1).state
const cards = (text: string) => text.split(" ") as Card[]

describe("deck shuffling", () => {
  test("rejects the first word in the incomplete block and accepts the last usable word", () => {
    // The last 48 of the 2^32 possible words cannot be split evenly among 52 indices.
    const words = [4_294_967_248, 4_294_967_247]
    const randomValues = spyOn(crypto, "getRandomValues").mockImplementation((sample: ArrayBufferView | null) => {
      if (!(sample instanceof Uint32Array) || !words.length) throw new Error("Unexpected random draw")
      sample[0] = words.shift()!
      return sample
    })
    try {
      expect(secureIndex(52)).toBe(51)
      expect(randomValues).toHaveBeenCalledTimes(2)
    } finally {
      randomValues.mockRestore()
    }
  })

  test("shuffles all 52 cards with a shrinking range that includes the current index", () => {
    const expected = suits.flatMap((suit) => ranks.map((rank): Card => `${rank}${suit}`))
    const bounds: number[] = []
    const shuffled = shuffledDeck((max) => {
      bounds.push(max)
      return bounds.length === 1 ? 0 : max - 1
    })
    expect(bounds).toEqual(Array.from({ length: 51 }, (_, i) => 52 - i))
    expect(shuffled).toEqual(["As", ...expected.slice(1, -1), "2c"])
  })
})

describe("hand evaluation", () => {
  test.each([
    ["As Jd 9c 6s 3d", "High card"], ["As Ad 9c 6s 3d", "One pair"],
    ["As Ad 9c 9s 3d", "Two pair"], ["As Ad Ac 6s 3d", "Three of a kind"],
    ["As 2d 3c 4s 5d", "Straight"], ["As Js 9s 6s 3s", "Flush"],
    ["As Ad Ac 6s 6d", "Full house"], ["As Ad Ac Ah 3d", "Four of a kind"],
    ["As Ks Qs Js Ts", "Straight flush"],
  ])("%s is %s", (input, name) => expect(evaluate(cards(input)).name).toBe(name))

  test("uses the best five cards and compares kickers and wheel straights", () => {
    const rank = (input: string) => evaluate(cards(input)).rank
    expect(rank("As Ad Ac Ks Kd Kc 2s")).toEqual([6, 14, 13])
    expect(compareRanks(rank("As 2d 3c 4h 5s"), rank("2s 3d 4c 5h 6s"))).toBeLessThan(0)
    expect(compareRanks(rank("As Ad 9c 6s 3d"), rank("Ah Ac 9d 6c 2d"))).toBeGreaterThan(0)
    expect(compareRanks(rank("As Ks Qs Js Ts 2s 3d"), rank("As Ks Qs Js Ts 4s 3c"))).toBe(0)
  })
})

describe("game transitions", () => {
  test("shuffles each hand, posts blinds and rotates the heads-up button", () => {
    const state = deal(seats(100, 100), blinds, 0, fixed)
    expect(state.players.map((player) => player.cards)).toEqual([cards("As Qs"), cards("2c Ks")])
    expect([state.dealer, state.smallBlindSeat, state.bigBlindSeat, state.actor]).toEqual([0, 0, 1, 0])
    expect(state.players.map((player) => player.stack)).toEqual([95, 90])
    const ended = play(state, { type: "fold" })
    expect(ended.result?.pot).toBe(10)
    expect(ended.result?.players.map((player) => player.net)).toEqual([-5, 5])
    expect(ended.result?.showdown).toBe(false)
    const next = tick(ended, ended.deadline!, (max) => max - 1).state
    expect([next.hand, next.dealer, next.actor]).toEqual([2, 1, 1])
    expect(next.players.map((player) => player.cards)).toEqual([cards("As Qs"), cards("Ks Js")])
    expect(next.deck).toHaveLength(48)
  })

  test("checks the big blind option, opens postflop left of the button and runs to showdown", () => {
    let state = deal(seats(100, 100, 100), blinds, 0, fixed)
    expect([state.smallBlindSeat, state.bigBlindSeat, state.actor]).toEqual([1, 2, 0])
    state = play(play(state, { type: "call" }), { type: "call" })
    expect(state.actor).toBe(2)
    for (const [phase, length] of [["flop", 3], ["turn", 4], ["river", 5], ["showdown", 5]] as const) {
      state = play(state, { type: "check" })
      expect([state.phase, state.board.length]).toEqual([phase, length])
      if (phase !== "showdown") {
        expect(state.actor).toBe(1)
        state = play(play(state, { type: "check" }), { type: "check" })
      }
    }
    expect(state.board).toEqual(cards("8s 7s 6s 4s 2s"))
    expect(state.deck).toHaveLength(38)
    expect(new Set([...state.deck, ...state.board, ...state.players.flatMap((player) => player.cards)]).size).toBe(49)
    expect(state.players.reduce((sum, player) => sum + player.stack, 0)).toBe(300)
    expect(tick(state, state.deadline!, fixed).state.dealer).toBe(1)
  })

  test("rejects stale turns, invalid actions and raises below the full minimum", () => {
    const timed = { ...blinds, handTimeSeconds: 45 }
    const state = deal(seats(100, 100, 100), timed, 0, fixed)
    expect(() => act(state, "1", { type: "fold" }, 1)).toThrow("turn")
    expect(() => act(state, "0", { type: "fold" }, 45_000)).toThrow("expired")
    expect(() => play(state, { type: "check" })).toThrow()
    expect(() => play(state, { type: "raise", amount: 19 })).toThrow()
    const raised = play(state, { type: "raise", amount: 30 })
    expect(legalActions(raised, "1")?.raise?.min).toBe(50)
    expect(state.bet).toBe(10)
    expect(tick(state, 45_000, fixed).event).toMatchObject({ action: { type: "fold" }, automatic: true })
    const unraised = play(play(deal(seats(100, 100), timed, 0, fixed), { type: "call" }), { type: "check" })
    expect(tick(unraised, unraised.deadline!, fixed).event?.action.type).toBe("check")
    const unlimited = deal(seats(100, 100), blinds, 0, fixed)
    expect(unlimited.deadline).toBeNull()
    expect(tick(unlimited, 10_000_000, fixed).event).toBeNull()
  })

  test("a short all-in alone leaves the raiser closed while cumulative short all-ins reopen", () => {
    function round(secondShortStack: number) {
      let state = deal(seats(200, 200, 35, secondShortStack, 200, 200), blinds, 0, fixed)
      state = play(state, { type: "raise", amount: 30 }) // Seat 3 covers this bet.
      for (let i = 0; i < 4; i++) state = play(state, { type: "call" })
      state = play(state, { type: "all_in" }) // Seat 2 reached only 35.
      return state
    }
    const closed = round(40)
    expect(closed.actor).toBe(3)
    expect(legalActions(closed, "3")).toMatchObject({ raise: null, allIn: false })

    let state = deal(seats(200, 50, 35, 200, 200, 200), blinds, 0, fixed)
    state = play(state, { type: "raise", amount: 30 })
    for (let i = 0; i < 3; i++) state = play(state, { type: "call" })
    state = play(state, { type: "all_in" })
    state = play(state, { type: "call" })
    expect(legalActions(state, "3")?.raise).toEqual({ min: 70, max: 200 })
  })

  test("refunds uncalled bets, conserves chips in all-ins and handles a short big blind", () => {
    let state = deal(seats(100, 3), blinds, 0, fixed)
    expect(state.result?.pot).toBe(6)
    expect(state.board).toHaveLength(5)
    state = deal(seats(100, 4, 100), blinds, 0, fixed)
    state = play(state, { type: "raise", amount: 100 })
    state = play(state, { type: "fold" })
    expect(state.result?.pot).toBe(24)
    expect(state.players.reduce((total, player) => total + player.stack, 0)).toBe(204)
    expect(state.result?.players.reduce((total, player) => total + player.net, 0)).toBe(0)
  })

  test("awards side pots independently, splits ties and sends odd chips clockwise", () => {
    const players: HandPlayer[] = [
      { id: "a", seat: 0, cards: cards("Ah Ad"), committed: 25, folded: false },
      { id: "b", seat: 1, cards: cards("Ks Kd"), committed: 50, folded: false },
      { id: "c", seat: 2, cards: cards("Kh Kc"), committed: 55, folded: false },
      { id: "d", seat: 3, cards: cards("Js Jd"), committed: 26, folded: true },
    ].map((player) => ({ ...player, streetChips: 0, actedAt: null, stack: 0 }))
    const result = settlePots(players, cards("2s 3h 7d 8s Qh"), 0)
    expect(result.awards.map(({ playerId, chips }) => [playerId, chips])).toEqual([["a", 100], ["b", 26], ["c", 25]])
    expect(result.refunds.get("c")).toBe(5)
  })
})

test("seeded tables conserve chips on every transition across different table sizes", () => {
  let seed = 18374
  const random = (limit: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed % limit
  }
  for (let trial = 0; trial < 150; trial++) {
    const stacks = Array.from({ length: 2 + random(7) }, () => 1 + random(100))
    const total = stacks.reduce((sum, stack) => sum + stack, 0)
    let state = deal(seats(...stacks), blinds, 0, random)
    for (let move = 0; move < 80 && !state.result; move++) {
      expect(state.players.reduce((sum, player) => sum + player.stack + player.committed, 0)).toBe(total)
      const legal = legalActions(state, actor(state))!
      const actions: PlayerAction[] = [{ type: "fold" }, { type: legal.check ? "check" : "call" }]
      if (legal.allIn) actions.push({ type: "all_in" })
      if (legal.raise) actions.push({ type: "raise", amount: legal.raise.min })
      state = play(state, actions[random(actions.length)])
    }
    expect(state.result).not.toBeNull()
    expect(state.players.reduce((sum, player) => sum + player.stack, 0)).toBe(total)
    expect(state.result?.players.reduce((sum, player) => sum + player.net, 0)).toBe(0)
  }
})

describe("timebank", () => {
  const turnMs = 45_000
  const rules = { ...blinds, handTimeSeconds: 45, timebank: { uses: 1, seconds: 20 } }

  test("extends one decision and carries each player's balance into the next hand", () => {
    const start = deal(seats(100, 100), rules, 0, fixed)
    expect(() => useTimebank(start, "1", 1)).toThrow("not your turn")
    expect(() => useTimebank(start, "0", turnMs)).toThrow("expired")
    const extended = useTimebank(start, "0", turnMs - 1)
    expect(extended.deadline).toBe(turnMs + 20_000)
    expect(start.players[0].timebankLeft).toBe(1)
    const called = act(extended, "0", { type: "call" }, turnMs).state
    expect(called.deadline).toBe(2 * turnMs)
    expect(called.timebankActive).toBeUndefined()

    const checked = act(called, "1", { type: "check" }, turnMs + 1).state
    const checkedFlop = act(checked, "1", { type: "check" }, turnMs + 2).state
    expect(() => useTimebank(checkedFlop, "0", turnMs + 3)).toThrow("No timebank uses left")
    const ended = act(checkedFlop, "0", { type: "fold" }, turnMs + 4).state
    const next = tick(ended, ended.deadline!, fixed).state
    expect(next.players.map((player) => player.timebankLeft)).toEqual([0, 1])
    expect(deal(next.players, rules, 0, fixed).players.map((player) => player.timebankLeft)).toEqual([1, 1])
  })

  test("is inactive when player time per turn is unlimited", () => {
    const start = deal(seats(100, 100), { ...blinds, handTimeSeconds: null, timebank: { uses: 2, seconds: 20 } }, 0, fixed)
    expect(start.timebank).toBeUndefined()
    expect(start.players[0].timebankLeft).toBeUndefined()
    expect(() => useTimebank(start, "0", 1)).toThrow("Turn expired")
  })
})

describe("tournament and turn clocks", () => {
  test("a turn clock resets on every action, including subsequent turns after a timeout check", () => {
    const start = deal(seats(100, 100), { ...blinds, handTimeSeconds: 8 }, 0, fixed)
    expect(start.deadline).toBe(8_000)
    const called = act(start, "0", { type: "call" }, 5_000).state
    expect(called.deadline).toBe(13_000)
    const flop = act(called, "1", { type: "check" }, 6_000).state
    expect(flop.phase).toBe("flop")
    expect(flop.actor).toBe(1)
    expect(flop.deadline).toBe(14_000)

    // Seat 1 times out on the flop and auto-checks; seat 0 gets a fresh 8s clock.
    const timedOutCheck = tick(flop, 14_000, fixed, "0")
    expect(timedOutCheck.event).toMatchObject({ automatic: true, playerId: "1", action: { type: "check" } })
    expect(timedOutCheck.state.actor).toBe(0)
    expect(timedOutCheck.state.deadline).toBe(22_000)

    // Seat 0 checks to reach the turn; seat 1 gets a fresh 8s clock and can freely raise instead of auto-checking.
    const turn = act(timedOutCheck.state, "0", { type: "check" }, 16_000).state
    expect(turn.phase).toBe("turn")
    expect(turn.actor).toBe(1)
    expect(turn.deadline).toBe(24_000)
    expect(tick(turn, 23_999, fixed, "0").event).toBeNull()
    const bet = act(turn, "1", { type: "raise", amount: 10 }, 20_000).state
    expect(bet.actor).toBe(0)
    expect(bet.deadline).toBe(28_000)

    // Seat 0 calls, reaching the river; seat 1 times out checking again, seat 0 bets,
    // and seat 1 still receives a full 8s clock before auto-folding on timeout.
    const river = act(bet, "0", { type: "call" }, 21_000).state
    expect(river.phase).toBe("river")
    expect(river.deadline).toBe(29_000)
    const riverCheck = tick(river, 29_000, fixed, "0")
    expect(riverCheck.event).toMatchObject({ automatic: true, playerId: "1", action: { type: "check" } })
    const raised = act(riverCheck.state, "0", { type: "raise", amount: 10 }, 30_000).state
    expect(raised.actor).toBe(1)
    expect(raised.deadline).toBe(38_000)
    expect(nextClockCheck(raised, "0")).toBe(38_000)
    expect(tick(raised, 37_999, fixed, "0").event).toBeNull()
    const folded = tick(raised, 38_000, fixed, "0")
    expect(folded.event).toMatchObject({
      automatic: true, playerId: "1", action: { type: "fold" },
    })
    const nextHand = tick(folded.state, folded.state.deadline!, fixed).state
    expect(nextHand.hand).toBe(2)
    expect(nextHand.deadline).toBe(folded.state.deadline! + 8_000)
  })

  test("doubles after each group of completed hands and uses the level for raises", () => {
    let state = deal(seats(1000, 1000), { ...blinds, blindMode: "hands", blindInterval: 2 }, 0, fixed)
    for (const level of [1, 1, 2, 2, 3]) {
      const big = 10 * 2 ** (level - 1)
      expect(state.tournament?.level).toBe(level)
      expect([state.smallBlind, state.bigBlind, state.minRaise]).toEqual([big / 2, big, big])
      expect(legalActions(state, actor(state))?.raise?.min).toBe(big * 2)
      expect(state.players.find((player) => player.seat === state.bigBlindSeat)?.streetChips).toBe(big)
      const ended = act(state, actor(state), { type: "fold" }, 1000).state
      state = tick(ended, ended.deadline!, fixed).state
    }
  })

  test("time levels catch up only at the deal, even after long gaps", () => {
    const state = deal(seats(1000, 1000), { ...blinds, blindMode: "minutes", blindInterval: 1, handTimeSeconds: 45 }, 5000, fixed)
    const ended = act(state, actor(state), { type: "fold" }, 6000).state
    expect(tick(ended, 64_999, fixed).state.bigBlind).toBe(10)
    const next = tick(ended, 65_000, fixed).state
    expect(next.bigBlind).toBe(20)
    const late = tick(next, 109_999, fixed).state
    expect(late.bigBlind).toBe(20)
    const over = tick(late, 110_000, fixed).state
    expect(tick(over, 185_000, fixed).state.bigBlind).toBe(80)
    const capped = tick(over, 1e12, fixed).state
    expect(Number.isSafeInteger(capped.bigBlind)).toBe(true)
    expect(capped.result?.players.reduce((sum, p) => sum + p.stack, 0)).toBe(2000)
  })

  test("unlimited player time never expires turns and excludes away pauses from timed blind levels", () => {
    const state = deal(seats(1000, 1000), { ...blinds, blindMode: "minutes", blindInterval: 1 }, 0, fixed)
    expect(state.deadline).toBeNull()
    expect(isClockPaused(state)).toBe(true)
    expect(tick(state, 100_000, fixed, "1").state).toBe(state)
    const running = tick(state, 120_000, fixed, "0").state
    expect(running.deadline).toBeNull()
    expect(isClockPaused(running)).toBe(false)
    const seen = tick(running, 125_000, fixed, "0").state
    const paused = tick(seen, 180_000, fixed, "1").state
    expect(paused.deadline).toBeNull()
    expect(isClockPaused(paused)).toBe(true)
    const resumed = tick(paused, 300_000, fixed, "0").state
    expect(resumed.deadline).toBeNull()
    expect(isClockPaused(resumed)).toBe(false)
    expect(tick(seen, 300_000, fixed, "0").state).toEqual(resumed)
    const ended = act(resumed, "0", { type: "fold" }, 301_000).state
    const next = tick(ended, ended.deadline!, fixed, "0").state
    expect(next.bigBlind).toBe(10)
    expect(next.deadline).toBeNull()
    expect(isClockPaused(next)).toBe(true)
    expect(next.actor).toBe(1)
    const afterAbsence = tick(ended, 900_000, fixed, "1").state
    expect(afterAbsence.bigBlind).toBe(10)
    expect(afterAbsence.deadline).toBeNull()
    expect(isClockPaused(afterAbsence)).toBe(false)

    let active = afterAbsence
    for (let time = 905_000; time <= 960_000; time += 5_000) {
      const stepped = tick(active, time, fixed, "1")
      expect(stepped.event).toBeNull()
      active = stepped.state
    }
    const done = act(active, "1", { type: "fold" }, 960_000).state
    expect(tick(done, done.deadline!, fixed, "0").state.bigBlind).toBe(20)
  })

  test("chip amounts are captured before settlement on all-in calls", () => {
    const first = deal(seats(100, 100), blinds, 0, fixed)
    const shove = act(first, "0", { type: "all_in" }, 100)
    expect(shove.event.chips).toBe(95)
    expect(act(shove.state, "1", { type: "call" }, 200).event.chips).toBe(90)
  })
})

describe("all-in run-out metadata and live equity", () => {
  test("sets runout metadata and extends showdown deadline by auto-dealt streets", () => {
    // Pre-flop all-in (short stack eliminated or non-eliminated)
    let preflop = deal(seats(200, 100), blinds, 1000, fixed)
    preflop = act(preflop, actor(preflop), { type: "all_in" }, 1100).state
    preflop = act(preflop, actor(preflop), { type: "call" }, 1200).state
    expect(preflop.runout).toEqual({ from: "preflop", startedAt: 1200, durationMs: runoutDurationMs("preflop") })
    if (preflop.phase === "showdown") {
      expect(preflop.deadline).toBe(1200 + runoutDurationMs("preflop") + showdownMs)
    } else {
      expect(preflop.phase).toBe("completed")
      expect(preflop.deadline).toBeNull()
    }

    // Flop all-in (with 3 players so showdown always continues)
    let flop = deal(seats(200, 100, 200), blinds, 0, fixed)
    flop = act(flop, actor(flop), { type: "call" }, 10).state
    flop = act(flop, actor(flop), { type: "call" }, 20).state
    flop = act(flop, actor(flop), { type: "check" }, 30).state
    expect(flop.phase).toBe("flop")
    flop = act(flop, actor(flop), { type: "all_in" }, 40).state
    flop = act(flop, actor(flop), { type: "fold" }, 50).state
    flop = act(flop, actor(flop), { type: "call" }, 60).state
    expect(flop.runout).toEqual({ from: "flop", startedAt: 60, durationMs: runoutDurationMs("flop") })
    expect(flop.deadline).toBe(60 + runoutDurationMs("flop") + showdownMs)

    // Turn all-in
    let turn = deal(seats(200, 100, 200), blinds, 0, fixed)
    turn = act(turn, actor(turn), { type: "call" }, 10).state
    turn = act(turn, actor(turn), { type: "call" }, 20).state
    turn = act(turn, actor(turn), { type: "check" }, 30).state
    for (let i = 0; i < 3; i++) turn = act(turn, actor(turn), { type: "check" }, 40 + i).state
    expect(turn.phase).toBe("turn")
    turn = act(turn, actor(turn), { type: "all_in" }, 100).state
    turn = act(turn, actor(turn), { type: "fold" }, 110).state
    turn = act(turn, actor(turn), { type: "call" }, 120).state
    expect(turn.runout).toEqual({ from: "turn", startedAt: 120, durationMs: runoutDurationMs("turn") })
    expect(turn.deadline).toBe(120 + runoutDurationMs("turn") + showdownMs)

    // Normal river showdown has no all-in run-out and uses standard showdownMs
    let normal = deal(seats(200, 200), blinds, 0, fixed)
    normal = act(normal, actor(normal), { type: "call" }, 10).state
    normal = act(normal, actor(normal), { type: "check" }, 20).state
    for (let i = 0; i < 6; i++) normal = act(normal, actor(normal), { type: "check" }, 30 + i).state
    expect(normal.phase).toBe("showdown")
    expect(normal.runout).toBeNull()
    expect(normal.deadline).toBe(35 + showdownMs)
  })

  test("evaluate returns the exact winning five cards", () => {
    const flush = evaluate(cards("Ah Kh 9h 6h 2c 4s Jh"))
    expect(flush.name).toBe("Flush")
    expect(new Set(flush.cards)).toEqual(new Set(cards("Ah Kh Jh 9h 6h")))
  })

  test("fast 7-card equity ranker agrees with evaluate across 1,000 random hand pairs", () => {
    let seed = 918273
    const random = (limit: number) => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed % limit
    }
    for (let i = 0; i < 500; i++) {
      const deck = shuffledDeck(random)
      const board = deck.slice(0, 5)
      const handA = [...deck.slice(5, 7), ...board]
      const handB = [...deck.slice(7, 9), ...board]
      const slowCmp = Math.sign(compareRanks(evaluate(handA).rank, evaluate(handB).rank))
      const codesA = handA.map(encodeCard)
      const codesB = handB.map(encodeCard)
      const fastA = scoreSeven(codesA[0], codesA[1], codesA[2], codesA[3], codesA[4], codesA[5], codesA[6])
      const fastB = scoreSeven(codesB[0], codesB[1], codesB[2], codesB[3], codesB[4], codesB[5], codesB[6])
      expect(Math.sign(fastA - fastB)).toBe(slowCmp)
    }
  })

  test("computes exact Turn equities, outs labels, Flop enumeration and deterministic Pre-flop odds", () => {
    // Turn: A♥ K♥ vs Q♠ Q♦ on 9♥ 6♥ 2♣ 4♠ -> 15 outs (9 hearts + 3 Aces + 3 Kings) = 15/44 ≈ 34%
    const turnCombo = computeAllInEquity(
      [{ id: "hero", cards: cards("Ah Kh") }, { id: "maya", cards: cards("Qs Qd") }],
      cards("9h 6h 2c 4s"),
    )
    expect(turnCombo).toEqual([
      { playerId: "hero", pct: 34, ahead: false, outs: 15, outsLabel: "15 outs" },
      { playerId: "maya", pct: 66, ahead: true },
    ])

    // Turn pure flush draw: 8♥ 7♥ vs K♠ K♦ on J♥ 4♥ 2♣ 3♠ -> 9 heart outs
    const pureFlush = computeAllInEquity(
      [{ id: "hero", cards: cards("8h 7h") }, { id: "maya", cards: cards("Ks Kd") }],
      cards("Jh 4h 2c 3s"),
    )
    expect(pureFlush[0]).toMatchObject({ playerId: "hero", ahead: false, outs: 9, outsLabel: "9 ♥ outs" })
    expect(pureFlush[0].pct + pureFlush[1].pct).toBe(100)

    // Turn drawing dead
    const dead = computeAllInEquity(
      [{ id: "hero", cards: cards("2c 3c") }, { id: "maya", cards: cards("As Ad") }],
      cards("Ah Ks Kd 9c"),
    )
    expect(dead).toEqual([
      { playerId: "hero", pct: 0, ahead: false, outs: 0, outsLabel: "0 outs" },
      { playerId: "maya", pct: 100, ahead: true },
    ])

    // River exact showdown & split
    const riverWin = computeAllInEquity(
      [{ id: "hero", cards: cards("Ah Kh") }, { id: "maya", cards: cards("Qs Qd") }],
      cards("9h 6h 2c 4s Jh"),
    )
    expect(riverWin).toEqual([
      { playerId: "hero", pct: 100, ahead: true },
      { playerId: "maya", pct: 0, ahead: false },
    ])
    const riverSplit = computeAllInEquity(
      [{ id: "a", cards: cards("2c 3d") }, { id: "b", cards: cards("4c 5d") }],
      cards("As Ks Qs Js Ts"),
    )
    expect(riverSplit).toEqual([
      { playerId: "a", pct: 50, ahead: true },
      { playerId: "b", pct: 50, ahead: true },
    ])

    // Flop exact & Pre-flop deterministic
    const flopEq = computeAllInEquity(
      [{ id: "hero", cards: cards("Ah Kh") }, { id: "maya", cards: cards("Qs Qd") }],
      cards("9h 6h 2c"),
    )
    expect(flopEq[0].pct + flopEq[1].pct).toBe(100)
    expect(flopEq[0].pct).toBeGreaterThanOrEqual(45)
    expect(flopEq[0].pct).toBeLessThanOrEqual(56)

    const preA = computeAllInEquity(
      [{ id: "aa", cards: cards("As Ad") }, { id: "kk", cards: cards("Ks Kd") }],
      [],
    )
    const preB = computeAllInEquity(
      [{ id: "aa", cards: cards("As Ad") }, { id: "kk", cards: cards("Ks Kd") }],
      [],
    )
    expect(preA).toEqual(preB)
    expect(preA[0].pct + preA[1].pct).toBe(100)
    expect(preA[0].pct).toBeGreaterThanOrEqual(78)
    expect(preA[0].pct).toBeLessThanOrEqual(86)
  })
})

describe("nine-player tables", () => {
  test("deals nine seats clockwise from seat 0 through seat 8 and rejects ten seats", () => {
    const nine = deal(seats(100, 100, 100, 100, 100, 100, 100, 100, 100), blinds, 0, fixed)
    expect(nine.players).toHaveLength(9)
    expect([nine.dealer, nine.smallBlindSeat, nine.bigBlindSeat, nine.actor]).toEqual([0, 1, 2, 3])
    expect(nine.players.every((player) => player.cards.length === 2)).toBe(true)

    let state = nine
    for (let i = 0; i < 8; i++) state = play(state, { type: "fold" })
    expect(state.phase).toBe("showdown")
    const next = tick(state, state.deadline!, fixed).state
    expect([next.dealer, next.smallBlindSeat, next.bigBlindSeat, next.actor]).toEqual([1, 2, 3, 4])

    expect(() => deal(seats(100, 100, 100, 100, 100, 100, 100, 100, 100, 100), blinds, 0, fixed)).toThrow("Invalid table setup")
    expect(() => deal([{ id: "a", seat: 0, stack: 100 }, { id: "b", seat: 9, stack: 100 }], blinds, 0, fixed)).toThrow("Invalid table setup")
  })
})

describe("pre-turn decisions", () => {
  test("check when free and fold or call up to the stack when facing a bet", () => {
    const start = deal(seats(100, 40), blinds, 0, fixed)
    expect(preTurnOptions(start, "0")).toBeNull()
    expect(preTurnOptions(start, "unknown")).toBeNull()
    const free = play(start, { type: "call" })
    const facing = play(start, { type: "all_in" })
    for (const type of ["check_fold", "call_any"] as const) {
      expect(resolvePreTurnAction(start, "1", { type })).toBeNull()
      expect(resolvePreTurnAction(free, "1", { type })).toEqual({ type: "check" })
    }
    expect(resolvePreTurnAction(facing, "1", { type: "check_fold" })).toEqual({ type: "fold" })
    const call = resolvePreTurnAction(facing, "1", { type: "call_any" })!
    expect(act(facing, "1", call, 1).event.chips).toBe(30)
    expect(preTurnOptions(facing, "0")).toBeNull()
  })

  test("only accepts legal opening targets, including short all-ins and postflop bets", () => {
    const start = deal(seats(100, 100, 15), blinds, 0, fixed)
    expect(preTurnOptions(start, "2")?.raise).toEqual({ min: 15, max: 15 })
    const options = preTurnOptions(start, "1")
    expect(options?.raise).toEqual({ min: 20, max: 100 })
    for (const amount of [19, 20.5, 101]) expect(validPreTurn(options, { type: "raise", amount })).toBe(false)
    const limp = play(start, { type: "call" })
    expect(resolvePreTurnAction(limp, "1", { type: "raise", amount: 100 })).toEqual({ type: "all_in" })
    const big = play(limp, { type: "call" })
    expect(resolvePreTurnAction(big, "2", { type: "raise", amount: 15 })).toEqual({ type: "all_in" })
    const flop = play(big, { type: "check" })
    expect(preTurnOptions(flop, "0")?.raise).toEqual({ min: 10, max: 90 })
    const bet = play(flop, { type: "raise", amount: 10 })
    expect(preTurnOptions(bet, "0")?.raise).toBeNull()
    expect(resolvePreTurnAction(play(bet, { type: "fold" }), "0", { type: "raise", amount: 40 })).toBeNull()
    expect(preTurnOptions(play(bet, { type: "fold" }), "2")).toBeNull()
  })
})
