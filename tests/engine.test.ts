import { describe, expect, spyOn, test } from "bun:test"
import { legalActions } from "../src/game/betting"
import { secureIndex, shuffledDeck } from "../src/game/deck"
import { act, deal, tick, turnMs } from "../src/game/engine"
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
    const state = deal(seats(100, 100, 100), blinds, 0, fixed)
    expect(() => act(state, "1", { type: "fold" }, 1)).toThrow("turn")
    expect(() => act(state, "0", { type: "fold" }, turnMs)).toThrow("expired")
    expect(() => play(state, { type: "check" })).toThrow()
    expect(() => play(state, { type: "raise", amount: 19 })).toThrow()
    const raised = play(state, { type: "raise", amount: 30 })
    expect(legalActions(raised, "1")?.raise?.min).toBe(50)
    expect(state.bet).toBe(10)
    expect(tick(state, turnMs, fixed).event).toMatchObject({ action: { type: "fold" }, automatic: true })
    const unraised = play(play(deal(seats(100, 100), blinds, 0, fixed), { type: "call" }), { type: "check" })
    expect(tick(unraised, unraised.deadline!, fixed).event?.action.type).toBe("check")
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

describe("tournament and idle clocks", () => {
  test("doubles after each group of completed hands and uses the level for raises", () => {
    let state = deal(seats(1000, 1000), { ...blinds, blindMode: "hands", blindInterval: 2 }, 0, fixed)
    for (const level of [1, 1, 2, 2, 3]) {
      const big = 10 * 2 ** (level - 1)
      expect(state.tournament?.level).toBe(level)
      expect([state.smallBlind, state.bigBlind, state.minRaise]).toEqual([big / 2, big, big])
      expect(legalActions(state, actor(state))?.raise?.min).toBe(big * 2)
      expect(state.players.find((player) => player.seat === state.bigBlindSeat)?.streetChips).toBe(big)
      const ended = act(state, actor(state), { type: "fold" }, state.deadline! - 1).state
      state = tick(ended, ended.deadline!, fixed).state
    }
  })

  test("time levels catch up only at the deal, even after long gaps", () => {
    const state = deal(seats(1000, 1000), { ...blinds, blindMode: "minutes", blindInterval: 1 }, 5000, fixed)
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

  test("waits for the actor, freezes remaining time, and excludes pauses from blind levels", () => {
    const state = deal(seats(1000, 1000), { ...blinds, idleMode: true, blindMode: "minutes", blindInterval: 1 }, 0, fixed)
    expect(state.deadline).toBeNull()
    expect(tick(state, 100_000, fixed, "1").state).toBe(state)
    const running = tick(state, 120_000, fixed, "0").state
    expect(running.deadline).toBe(165_000)
    const seen = tick(running, 125_000, fixed, "0").state
    const paused = tick(seen, 180_000, fixed, "1").state
    expect(paused.deadline).toBeNull()
    expect(paused.idle?.remainingMs).toBe(40_000)
    const resumed = tick(paused, 300_000, fixed, "0").state
    expect(resumed.deadline).toBe(340_000)
    expect(tick(seen, 300_000, fixed, "0").state).toEqual(resumed)
    const ended = act(resumed, "0", { type: "fold" }, 301_000).state
    const next = tick(ended, ended.deadline!, fixed, "0").state
    expect(next.bigBlind).toBe(10)
    expect(next.deadline).toBeNull()
    expect(next.actor).toBe(1)
    const afterAbsence = tick(ended, 900_000, fixed, "1").state
    expect(afterAbsence.bigBlind).toBe(10)
    expect(afterAbsence.deadline).toBe(900_000 + turnMs)
  })

  test("an online player can still time out, and chip amounts are captured before settlement", () => {
    const first = deal(seats(100, 100), { ...blinds, idleMode: true }, 0, fixed)
    let active = first
    for (let time = 0; time < turnMs; time += 5000) active = tick(active, time, fixed, "0").state
    expect(tick(active, turnMs, fixed, "1").event).toBeNull()
    expect(tick(active, turnMs, fixed, "0").event).toMatchObject({ action: { type: "fold" }, automatic: true })
    const shove = act(first, "0", { type: "all_in" }, 100)
    expect(shove.event.chips).toBe(95)
    expect(act(shove.state, "1", { type: "call" }, 200).event.chips).toBe(90)
  })
})
