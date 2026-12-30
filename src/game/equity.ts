import { ranks, suits } from "./types"
import type { Card } from "./types"

export interface EquityContender {
  id: string
  cards: Card[]
}

export interface PlayerEquity {
  playerId: string
  pct: number
  ahead: boolean
  outs?: number
  outsLabel?: string
}

const suitSymbols = ["♣", "♦", "♥", "♠"] as const

// Precomputed highest straight top rank (5..14, or 0) for any 13-bit rank mask (bit 0 = '2' .. bit 12 = 'A').
const straightHigh = new Uint8Array(1 << 13)
for (let mask = 0; mask < 1 << 13; mask++) {
  let top = 0
  for (let high = 12; high >= 4; high--) {
    const run = 0x1f << (high - 4)
    if ((mask & run) === run) {
      top = high + 2
      break
    }
  }
  if (!top && (mask & 0x100f) === 0x100f) top = 5 // Wheel A-2-3-4-5
  straightHigh[mask] = top
}

// Precomputed packed top-5 kickers (20 bits: 4 bits per rank value 2..14) for any 13-bit mask with >= 5 bits.
const topFivePacked = new Int32Array(1 << 13)
for (let mask = 0; mask < 1 << 13; mask++) {
  let packed = 0
  let taken = 0
  for (let bit = 12; bit >= 0 && taken < 5; bit--) {
    if (mask & (1 << bit)) {
      packed = (packed << 4) | (bit + 2)
      taken++
    }
  }
  topFivePacked[mask] = packed
}

const cardToCode = new Map<Card, number>()
for (let r = 0; r < ranks.length; r++) {
  for (let s = 0; s < suits.length; s++) {
    cardToCode.set(`${ranks[r]}${suits[s]}` as Card, (r << 2) | s)
  }
}

export function encodeCard(card: Card): number {
  const code = cardToCode.get(card)
  if (code === undefined) throw new Error(`Unknown card: ${card}`)
  return code
}

/**
 * Fast O(1) 7-card Texas Hold'em hand ranker returning a comparable 32-bit integer.
 * Higher integer always beats lower integer; equal integers are exact ties.
 */
export function scoreSeven(
  c0: number,
  c1: number,
  c2: number,
  c3: number,
  c4: number,
  c5: number,
  c6: number,
): number {
  let s0 = 0, s1 = 0, s2 = 0, s3 = 0
  let m0 = 0, m1 = 0, m2 = 0, m3 = 0
  let allMask = 0

  const rc = rankCountsScratch
  rc.fill(0)

  const list = sevenScratch
  list[0] = c0
  list[1] = c1
  list[2] = c2
  list[3] = c3
  list[4] = c4
  list[5] = c5
  list[6] = c6

  for (let i = 0; i < 7; i++) {
    const code = list[i]
    const r = code >> 2
    const s = code & 3
    const bit = 1 << r
    rc[r]++
    allMask |= bit
    if (s === 0) { s0++; m0 |= bit }
    else if (s === 1) { s1++; m1 |= bit }
    else if (s === 2) { s2++; m2 |= bit }
    else { s3++; m3 |= bit }
  }

  let flushMask = 0
  if (s0 >= 5) flushMask = m0
  else if (s1 >= 5) flushMask = m1
  else if (s2 >= 5) flushMask = m2
  else if (s3 >= 5) flushMask = m3

  // 8: Straight flush
  if (flushMask) {
    const sf = straightHigh[flushMask]
    if (sf) return (8 << 20) | (sf << 16)
  }

  // Gather rank multiplicities from highest (A = 12) to lowest (2 = 0)
  let quad = -1
  let trip1 = -1
  let trip2 = -1
  let pair1 = -1
  let pair2 = -1
  for (let r = 12; r >= 0; r--) {
    const count = rc[r]
    if (count === 4) {
      quad = r
    } else if (count === 3) {
      if (trip1 === -1) trip1 = r
      else if (trip2 === -1) trip2 = r
    } else if (count === 2) {
      if (pair1 === -1) pair1 = r
      else if (pair2 === -1) pair2 = r
    }
  }

  // 7: Four of a kind
  if (quad !== -1) {
    let kicker = 0
    for (let r = 12; r >= 0; r--) {
      if (r !== quad && rc[r] > 0) {
        kicker = r + 2
        break
      }
    }
    return (7 << 20) | ((quad + 2) << 16) | (kicker << 12)
  }

  // 6: Full house
  if (trip1 !== -1 && (trip2 !== -1 || pair1 !== -1)) {
    const sub = Math.max(trip2, pair1)
    return (6 << 20) | ((trip1 + 2) << 16) | ((sub + 2) << 12)
  }

  // 5: Flush
  if (flushMask) {
    return (5 << 20) | topFivePacked[flushMask]
  }

  // 4: Straight
  const st = straightHigh[allMask]
  if (st) {
    return (4 << 20) | (st << 16)
  }

  // 3: Three of a kind
  if (trip1 !== -1) {
    let k1 = 0, k2 = 0
    for (let r = 12; r >= 0; r--) {
      if (r !== trip1 && rc[r] > 0) {
        if (!k1) k1 = r + 2
        else { k2 = r + 2; break }
      }
    }
    return (3 << 20) | ((trip1 + 2) << 16) | (k1 << 12) | (k2 << 8)
  }

  // 2: Two pair
  if (pair1 !== -1 && pair2 !== -1) {
    let kicker = 0
    for (let r = 12; r >= 0; r--) {
      if (r !== pair1 && r !== pair2 && rc[r] > 0) {
        kicker = r + 2
        break
      }
    }
    return (2 << 20) | ((pair1 + 2) << 16) | ((pair2 + 2) << 12) | (kicker << 8)
  }

  // 1: One pair
  if (pair1 !== -1) {
    let k1 = 0, k2 = 0, k3 = 0
    for (let r = 12; r >= 0; r--) {
      if (r !== pair1 && rc[r] > 0) {
        if (!k1) k1 = r + 2
        else if (!k2) k2 = r + 2
        else { k3 = r + 2; break }
      }
    }
    return (1 << 20) | ((pair1 + 2) << 16) | (k1 << 12) | (k2 << 8) | (k3 << 4)
  }

  // 0: High card
  return topFivePacked[allMask]
}

const rankCountsScratch = new Uint8Array(13)
const sevenScratch = new Uint8Array(7)

function fnvSeed(contenders: EquityContender[], board: Card[]): number {
  let hash = 2166136261 >>> 0
  const feed = (text: string) => {
    for (let i = 0; i < text.length; i++) {
      hash ^= text.charCodeAt(i)
      hash = Math.imul(hash, 16777619) >>> 0
    }
  }
  const sorted = [...contenders].sort((a, b) => a.id.localeCompare(b.id))
  for (const player of sorted) {
    feed(player.id)
    for (const card of player.cards) feed(card)
  }
  for (const card of board) feed(card)
  return hash || 0x9e3779b9
}

function formatOutsLabel(winOutCodes: number[], tieOutCount: number): string {
  const n = winOutCodes.length
  if (n === 0) {
    if (tieOutCount === 0) return "0 outs"
    return tieOutCount === 1 ? "1 chop" : `${tieOutCount} chop`
  }
  const firstSuit = winOutCodes[0] & 3
  const singleSuit = n >= 4 && winOutCodes.every((code) => (code & 3) === firstSuit)
  if (singleSuit) return `${n} ${suitSymbols[firstSuit]} outs`
  return n === 1 ? "1 out" : `${n} outs`
}

function normalizePercentages(shares: number[], total: number): number[] {
  if (total <= 0) return shares.map(() => 0)
  const raw = shares.map((share) => (share / total) * 100)
  const floored = raw.map((value) => Math.floor(value))
  let remainder = 100 - floored.reduce((sum, value) => sum + value, 0)
  const order = raw
    .map((value, index) => ({ index, frac: value - floored[index] }))
    .sort((a, b) => b.frac - a.frac)
  for (let i = 0; i < remainder && i < order.length; i++) {
    floored[order[i].index]++
  }
  return floored
}

/**
 * Computes live all-in win equity percentages (plus exact Turn outs) for all
 * non-folded contenders given the currently visible board (0, 3, 4, or 5 cards).
 * - River (5 cards): exact showdown result (100% / 0%, or split)
 * - Turn  (4 cards): exact 1-card enumeration + exact outs for trailing players
 * - Flop  (3 cards): exact 2-card enumeration (~990 run-outs, <1ms)
 * - Preflop (0 cards): deterministic seeded Monte Carlo (1,800 samples, <2ms)
 */
export function computeAllInEquity(contenders: EquityContender[], board: Card[]): PlayerEquity[] {
  const count = contenders.length
  if (count < 2) return []
  if (contenders.some((player) => player.cards.length !== 2)) return []

  const used = new Uint8Array(52)
  const holes = new Uint8Array(count * 2)
  for (let i = 0; i < count; i++) {
    const a = encodeCard(contenders[i].cards[0])
    const b = encodeCard(contenders[i].cards[1])
    holes[i * 2] = a
    holes[i * 2 + 1] = b
    used[a] = 1
    used[b] = 1
  }

  const boardCodes = board.map((card) => {
    const code = encodeCard(card)
    used[code] = 1
    return code
  })

  const remaining: number[] = []
  for (let code = 0; code < 52; code++) {
    if (!used[code]) remaining.push(code)
  }

  const shares = new Array<number>(count).fill(0)
  const scores = new Int32Array(count)
  let trials = 0

  // Per-player outs tracking on the Turn
  const winOuts: number[][] | null = boardCodes.length === 4
    ? Array.from({ length: count }, () => [])
    : null
  const tieOuts: number[] | null = boardCodes.length === 4
    ? new Array<number>(count).fill(0)
    : null

  const evaluateBoard = (b0: number, b1: number, b2: number, b3: number, b4: number, riverCode?: number) => {
    let best = -1
    let winners = 0
    for (let i = 0; i < count; i++) {
      const score = scoreSeven(holes[i * 2], holes[i * 2 + 1], b0, b1, b2, b3, b4)
      scores[i] = score
      if (score > best) {
        best = score
        winners = 1
      } else if (score === best) {
        winners++
      }
    }
    const share = 1 / winners
    for (let i = 0; i < count; i++) {
      if (scores[i] === best) {
        shares[i] += share
        if (winOuts && tieOuts && riverCode !== undefined) {
          if (winners === 1) winOuts[i].push(riverCode)
          else tieOuts[i]++
        }
      }
    }
    trials++
  }

  if (boardCodes.length === 5) {
    evaluateBoard(boardCodes[0], boardCodes[1], boardCodes[2], boardCodes[3], boardCodes[4])
  } else if (boardCodes.length === 4) {
    const [b0, b1, b2, b3] = boardCodes
    for (let i = 0; i < remaining.length; i++) {
      const r = remaining[i]
      evaluateBoard(b0, b1, b2, b3, r, r)
    }
  } else if (boardCodes.length === 3) {
    const [b0, b1, b2] = boardCodes
    for (let i = 0; i < remaining.length - 1; i++) {
      const c3 = remaining[i]
      for (let j = i + 1; j < remaining.length; j++) {
        evaluateBoard(b0, b1, b2, c3, remaining[j])
      }
    }
  } else if (boardCodes.length === 0) {
    // Deterministic seeded Fisher-Yates partial shuffle (5 cards from remaining)
    const deck = remaining.slice()
    const n = deck.length
    let state = fnvSeed(contenders, board)
    const sampleCount = 1_800
    for (let sample = 0; sample < sampleCount; sample++) {
      for (let k = 0; k < 5; k++) {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0
        const swap = k + (state % (n - k))
        const tmp = deck[k]
        deck[k] = deck[swap]
        deck[swap] = tmp
      }
      evaluateBoard(deck[0], deck[1], deck[2], deck[3], deck[4])
    }
  }

  const pcts = normalizePercentages(shares, trials)
  const maxShare = Math.max(...shares)

  return contenders.map((player, index) => {
    const ahead = shares[index] > 0 && Math.abs(shares[index] - maxShare) < 1e-9
    const result: PlayerEquity = {
      playerId: player.id,
      pct: pcts[index],
      ahead,
    }
    if (winOuts && tieOuts && !ahead) {
      result.outs = winOuts[index].length
      result.outsLabel = formatOutsLabel(winOuts[index], tieOuts[index])
    }
    return result
  })
}
