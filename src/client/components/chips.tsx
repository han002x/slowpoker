import type { CSSProperties } from "react"

type ChipTier = "1" | "5" | "25" | "100" | "500"

const denominations: { value: number; tier: ChipTier }[] = [
  { value: 500, tier: "500" },
  { value: 100, tier: "100" },
  { value: 25, tier: "25" },
  { value: 5, tier: "5" },
  { value: 1, tier: "1" },
]

export function decomposeChips(amount: number, maxChips = 5): ChipTier[] {
  if (amount <= 0) return []
  const stack: ChipTier[] = []
  let remaining = Math.floor(amount)

  for (const { value, tier } of denominations) {
    while (remaining >= value && stack.length < maxChips) {
      stack.push(tier)
      remaining -= value
    }
    if (stack.length >= maxChips) break
  }

  if (stack.length === 0) stack.push("1")
  return stack
}

export function ChipStack({
  amount,
  size = "md",
  maxChips = 5,
  columns = 1,
  className = "",
}: {
  amount: number
  size?: "sm" | "md" | "lg"
  maxChips?: number
  columns?: 1 | 2
  className?: string
}) {
  const totalCap = maxChips * columns
  const all = decomposeChips(amount, totalCap)
  if (!all.length) return null

  const groups = columns === 2 && all.length > maxChips
    ? [all.slice(0, maxChips), all.slice(maxChips)]
    : [all]

  return (
    <span className={`chip-stack-group chip-stack-${size} ${className}`.trim()} aria-hidden="true">
      {groups.map((chips, colIndex) => (
        <span className="chip-column" key={colIndex} style={{ "--col-i": colIndex } as CSSProperties}>
          {chips.map((tier, index) => (
            <i
              key={`${colIndex}-${index}-${tier}`}
              className={`chip-3d chip-tier-${tier}`}
              style={{ "--chip-i": index } as CSSProperties}
            />
          ))}
        </span>
      ))}
    </span>
  )
}

export function DealerPuck() {
  return (
    <span className="dealer-button" title="Dealer">
      <span className="dealer-puck-face">D</span>
    </span>
  )
}

export function BlindToken({ kind }: { kind: "SB" | "BB" }) {
  return (
    <span
      className={`blind-token blind-token-${kind.toLowerCase()}`}
      title={kind === "SB" ? "Small blind" : "Big blind"}
      aria-hidden="true"
    >
      {kind}
    </span>
  )
}
