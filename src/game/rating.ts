export const MIN_TOURNAMENT_PLAYERS = 2
export const MAX_TOURNAMENT_PLAYERS = 9

export const TOURNAMENT_RATING_BASELINE = 1000
export const TOURNAMENT_RATING_PRIOR_GAMES = 5
export const TOURNAMENT_RATING_SCALE = 200
export const TOURNAMENT_PLACEMENT_WEIGHT = 0.6
export const TOURNAMENT_ITM_WEIGHT = 0.4
export const TOURNAMENT_PODIUM_EXPONENT = 2

export const ITM_PAYOUT_SHARES: Readonly<Record<number, readonly number[]>> = {
  2: [1],
  3: [1],
  4: [0.65, 0.35],
  5: [0.65, 0.35],
  6: [0.5, 0.3, 0.2],
  7: [0.5, 0.3, 0.2],
  8: [0.5, 0.3, 0.2],
  9: [0.5, 0.3, 0.2],
}

export interface EliminationEntry {
  playerId: string
  lastHand: number
  finalStack: number
  startStackOnLastHand: number
}

export interface GamePlacement {
  playerId: string
  rank: number
  tiedCount: number
  playerCount: number
  itm: boolean
  ratingDelta: number
}

function payoutShares(playerCount: number): readonly number[] {
  const shares = ITM_PAYOUT_SHARES[playerCount]
  if (!shares) {
    throw new RangeError(`Tournament player count must be between ${MIN_TOURNAMENT_PLAYERS} and ${MAX_TOURNAMENT_PLAYERS}, got ${playerCount}`)
  }
  return shares
}

export function itmSpots(playerCount: number): number {
  return payoutShares(playerCount).length
}

export function rawFinishValue(rank: number, playerCount: number): number {
  const shares = payoutShares(playerCount)
  if (!Number.isInteger(rank) || rank < 1 || rank > playerCount) {
    throw new RangeError(`Rank must be an integer between 1 and ${playerCount}, got ${rank}`)
  }
  const normalizedPlacement = (playerCount - rank) / (playerCount - 1)
  const share = rank <= shares.length ? shares[rank - 1] : 0
  const topShare = shares[0]
  return (
    TOURNAMENT_PLACEMENT_WEIGHT * (normalizedPlacement ** TOURNAMENT_PODIUM_EXPONENT)
    + TOURNAMENT_ITM_WEIGHT * (share / topShare)
  )
}

function singleRankDelta(rank: number, playerCount: number): number {
  let rawSum = 0
  for (let position = 1; position <= playerCount; position++) {
    rawSum += rawFinishValue(position, playerCount)
  }
  const meanRaw = rawSum / playerCount
  return TOURNAMENT_RATING_SCALE * Math.sqrt(playerCount) * (rawFinishValue(rank, playerCount) - meanRaw)
}

export function gameScoreDelta(rank: number, playerCount: number, tiedCount = 1): number {
  if (!Number.isInteger(tiedCount) || tiedCount < 1 || rank + tiedCount - 1 > playerCount) {
    throw new RangeError(`Invalid tie range: rank=${rank}, tiedCount=${tiedCount}, playerCount=${playerCount}`)
  }
  let deltaSum = 0
  for (let offset = 0; offset < tiedCount; offset++) {
    deltaSum += singleRankDelta(rank + offset, playerCount)
  }
  return deltaSum / tiedCount
}

export function calculateTournamentRating(deltaSum: number, gamesPlayed: number): number {
  if (gamesPlayed < 0) throw new RangeError(`Games played cannot be negative, got ${gamesPlayed}`)
  return TOURNAMENT_RATING_BASELINE + deltaSum / (gamesPlayed + TOURNAMENT_RATING_PRIOR_GAMES)
}

export function resolveGamePlacements(entries: readonly EliminationEntry[]): GamePlacement[] {
  const playerCount = entries.length
  if (playerCount < MIN_TOURNAMENT_PLAYERS || playerCount > MAX_TOURNAMENT_PLAYERS) {
    throw new RangeError(`Tournament player count must be between ${MIN_TOURNAMENT_PLAYERS} and ${MAX_TOURNAMENT_PLAYERS}, got ${playerCount}`)
  }
  const sorted = [...entries].sort((left, right) => {
    const leftAlive = Number(left.finalStack > 0)
    const rightAlive = Number(right.finalStack > 0)
    if (leftAlive !== rightAlive) return rightAlive - leftAlive
    if (leftAlive && left.finalStack !== right.finalStack) return right.finalStack - left.finalStack
    if (left.lastHand !== right.lastHand) return right.lastHand - left.lastHand
    if (left.startStackOnLastHand !== right.startStackOnLastHand) {
      return right.startStackOnLastHand - left.startStackOnLastHand
    }
    return left.playerId.localeCompare(right.playerId)
  })

  const paidSpots = itmSpots(playerCount)
  const placements: GamePlacement[] = []
  let index = 0
  while (index < sorted.length) {
    const head = sorted[index]
    const headAlive = head.finalStack > 0
    let end = index + 1
    while (end < sorted.length) {
      const candidate = sorted[end]
      const candidateAlive = candidate.finalStack > 0
      const sameTier = headAlive === candidateAlive
        && (!headAlive || head.finalStack === candidate.finalStack)
        && head.lastHand === candidate.lastHand
        && head.startStackOnLastHand === candidate.startStackOnLastHand
      if (!sameTier) break
      end++
    }
    const rank = index + 1
    const tiedCount = end - index
    const ratingDelta = gameScoreDelta(rank, playerCount, tiedCount)
    const itm = rank <= paidSpots
    for (let cursor = index; cursor < end; cursor++) {
      placements.push({
        playerId: sorted[cursor].playerId,
        rank,
        tiedCount,
        playerCount,
        itm,
        ratingDelta,
      })
    }
    index = end
  }
  return placements
}
