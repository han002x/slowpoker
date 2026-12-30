import { compareRanks, evaluate } from "./evaluator"
import type { Award, Card, HandPlayer } from "./types"

// Seats are numbered clockwise from zero through eight.
const maxSeats = 9

export function clockwise<T extends { seat: number }>(players: T[], after: number): T[] {
  const distance = (seat: number) => ((seat - after + maxSeats - 1) % maxSeats + maxSeats) % maxSeats + 1
  return [...players].sort((left, right) => distance(left.seat) - distance(right.seat))
}

export function settlePots(players: HandPlayer[], board: Card[], dealer: number) {
  const eligible = clockwise(players.filter((player) => !player.folded), dealer)
  const showdown = eligible.length > 1
  const ranks = new Map(eligible.map((player) =>
    [player.id, showdown ? evaluate([...board, ...player.cards]) : null]))
  const awards = new Map<string, Award>()
  const refunds = new Map<string, number>()
  const levels = [...new Set(players.map((player) => player.committed))].sort((a, b) => a - b)
  let previous = 0
  for (const level of levels) {
    const contributors = players.filter((player) => player.committed >= level)
    const layer = level - previous
    const pot = layer * contributors.length
    previous = level
    if (pot === 0) continue
    if (contributors.length === 1) {
      refunds.set(contributors[0].id, layer)
      continue
    }
    let winners = eligible.filter((player) => player.committed >= level)
    if (!showdown) winners = eligible
    if (showdown) {
      const strongest = winners.reduce<number[]>((best, player) => {
        const rank = ranks.get(player.id)!.rank
        return compareRanks(rank, best) > 0 ? rank : best
      }, [-1])
      winners = winners.filter((player) => compareRanks(ranks.get(player.id)!.rank, strongest) === 0)
    }
    if (!winners.length) throw new Error("Pot has no eligible winner")
    winners.forEach((player, index) => {
      const chips = Math.floor(pot / winners.length) + Number(index < pot % winners.length)
      awards.set(player.id, {
        playerId: player.id,
        chips: chips + (awards.get(player.id)?.chips ?? 0),
        hand: ranks.get(player.id)?.name ?? null,
      })
    })
  }
  return { awards: [...awards.values()], refunds, showdown }
}
