import { ranks, suits } from "./types"
import type { Card } from "./types"

export type RandomIndex = (exclusiveMax: number) => number

export const secureIndex: RandomIndex = (max) => {
  const sample = new Uint32Array(1)
  const limit = 2 ** 32 - ((2 ** 32) % max)
  do {
    crypto.getRandomValues(sample)
  } while (sample[0] >= limit)
  return sample[0] % max
}

export function shuffledDeck(random: RandomIndex): Card[] {
  const deck: Card[] = suits.flatMap((suit) => ranks.map((rank) => `${rank}${suit}` as Card))
  for (let i = deck.length - 1; i > 0; i--) {
    const j = random(i + 1)
    if (!Number.isInteger(j) || j < 0 || j > i) throw new Error("Invalid random index")
    const card = deck[i]
    deck[i] = deck[j]
    deck[j] = card
  }
  return deck
}
