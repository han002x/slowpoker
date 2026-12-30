import { ranks } from "./types"
import type { Card } from "./types"

const categories = [
  "High card", "One pair", "Two pair", "Three of a kind", "Straight",
  "Flush", "Full house", "Four of a kind", "Straight flush",
]

export function compareRanks(left: number[], right: number[]): number {
  for (let i = 0; i < left.length; i++) {
    if (left[i] !== right[i]) return left[i] - right[i]
  }
  return 0
}

function rankFive(cards: Card[]): number[] {
  const values = cards.map((card) => ranks.findIndex((rank) => rank === card[0]) + 2)
    .sort((left, right) => right - left)
  const counts = new Map<number, number>()
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1)
  const groups = [...counts].sort(([a, countA], [b, countB]) => countB - countA || b - a)
  const [first, second] = groups
  const flush = cards.every((card) => card[1] === cards[0][1])
  const straight = counts.size === 5
    ? (values[0] - values[4] === 4 ? values[0] : values.join(",") === "14,5,4,3,2" ? 5 : 0)
    : 0
  if (flush && straight) return [8, straight]
  if (first[1] === 4) return [7, first[0], second[0]]
  if (first[1] === 3 && second?.[1] === 2) return [6, first[0], second[0]]
  if (flush) return [5, ...values]
  if (straight) return [4, straight]
  if (first[1] === 3) return [3, ...groups.map(([value]) => value)]
  if (first[1] === 2 && second[1] === 2) return [2, ...groups.map(([value]) => value)]
  if (first[1] === 2) return [1, ...groups.map(([value]) => value)]
  return [0, ...values]
}

export function evaluate(cards: Card[]): { rank: number[]; name: string; cards: Card[] } {
  if (cards.length < 5 || cards.length > 7 || new Set(cards).size !== cards.length) {
    throw new Error("Expected five to seven distinct cards")
  }
  let best = [-1]
  let bestCards: Card[] = []
  for (let a = 0; a < cards.length - 4; a++) {
    for (let b = a + 1; b < cards.length - 3; b++) {
      for (let c = b + 1; c < cards.length - 2; c++) {
        for (let d = c + 1; d < cards.length - 1; d++) {
          for (let e = d + 1; e < cards.length; e++) {
            const combo: Card[] = [cards[a], cards[b], cards[c], cards[d], cards[e]]
            const rank = rankFive(combo)
            if (compareRanks(rank, best) > 0) {
              best = rank
              bestCards = combo
            }
          }
        }
      }
    }
  }
  return { rank: best, name: categories[best[0]], cards: bestCards }
}
