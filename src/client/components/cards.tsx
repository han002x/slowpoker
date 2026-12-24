import type { CSSProperties } from "react"
import type { Card } from "../../game/types"

const symbols = { c: "♣", d: "♦", h: "♥", s: "♠" }
const suitNames = { c: "clubs", d: "diamonds", h: "hearts", s: "spades" }
const rankNames: Record<string, string> = { T: "ten", J: "jack", Q: "queen", K: "king", A: "ace" }
const courtRanks = new Set(["J", "Q", "K", "A"])

export function PlayingCard({
  card,
  size = "regular",
  index = 0,
  flip = true,
  highlighted = false,
}: {
  card?: Card
  size?: "regular" | "hero" | "small"
  index?: number
  flip?: boolean
  highlighted?: boolean
}) {
  const style = { "--card-index": index } as CSSProperties

  if (!card) {
    return (
      <span
        className={`playing-card card-back card-${size}`}
        style={style}
        aria-label="Hidden card"
      >
        <span className="card-back-pattern" aria-hidden="true">
          <span className="card-back-medallion">♠</span>
        </span>
      </span>
    )
  }

  const suit = card[1] as keyof typeof symbols
  const rank = card[0]
  const displayRank = rank === "T" ? "10" : rank
  const isRed = suit === "d" || suit === "h"
  const isCourt = courtRanks.has(rank)

  return (
    <span
      className={`playing-card card-revealed card-${size}${isRed ? " card-red" : ""}${isCourt ? " card-court" : ""}${flip ? " card-flip" : ""}${highlighted ? " card-highlighted" : ""}`}
      style={style}
      aria-label={`${rankNames[rank] ?? rank} of ${suitNames[suit]}`}
    >
      <span className="card-3d-body">
        <span className="card-face card-front">
          <span className="card-rank">
            {displayRank}
            <span>{symbols[suit]}</span>
          </span>
          {isCourt && <span className="card-court-frame" aria-hidden="true" />}
          <span className="card-suit" aria-hidden="true">{symbols[suit]}</span>
          {size !== "small" && (
            <span className="card-corner-mirror" aria-hidden="true">
              {displayRank}
              <span>{symbols[suit]}</span>
            </span>
          )}
          <span className="card-glare" aria-hidden="true" />
        </span>
        <span className="card-face card-back-face" aria-hidden="true">
          <span className="card-back-pattern">
            <span className="card-back-medallion">♠</span>
          </span>
        </span>
      </span>
    </span>
  )
}
