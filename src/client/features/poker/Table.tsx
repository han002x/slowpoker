import { Volume2, VolumeX } from "lucide-react"
import { memo } from "react"
import type { CSSProperties, ReactNode } from "react"
import type { PlayerAction } from "../../../game/types"
import type { GameView, Member } from "../../../shared/contracts"
import { PlayingCard } from "../../components/cards"
import type { RunoutCardMotion } from "../../components/cards"
import { BlindToken, ChipStack, DealerPuck } from "../../components/chips"
import { Avatar } from "../../components/ui"
import { chips } from "../../lib/api"
import { useSoundEnabled } from "../../lib/sound"
import type { ChipDisplay } from "./useChipDisplay"
import type { Presence } from "./useRoom"
import type { RunoutPresentation } from "./useRunout"

const positions: Record<number, [number, number][]> = {
  1: [[50, 86]],
  2: [[50, 86], [50, 15]],
  3: [[50, 86], [20, 22], [80, 22]],
  4: [[50, 86], [13, 49], [50, 15], [87, 49]],
  5: [[50, 86], [15, 70], [24, 17], [76, 17], [85, 70]],
  6: [[50, 86], [16, 74], [15, 27], [50, 15], [85, 27], [84, 74]],
  7: [[50, 86], [18, 77], [11, 48], [28, 16], [72, 16], [89, 48], [82, 77]],
  8: [[50, 86], [18, 77], [11, 48], [21, 18], [50, 14], [79, 18], [89, 48], [82, 77]],
  9: [[50, 86], [18, 82], [11, 50], [14, 20], [38, 14], [62, 14], [86, 20], [89, 50], [82, 82]],
}

const phaseNames = {
  preflop: "Pre-flop",
  flop: "Flop",
  turn: "Turn",
  river: "River",
  showdown: "Showdown",
  completed: "Game complete",
}

const streetSteps = ["preflop", "flop", "turn", "river", "showdown"] as const

function betDirection(left: number, top: number, isHeroSlot: boolean) {
  if (isHeroSlot) return "hero"
  if (top <= 31) return "down"
  if (top < 62) return left < 50 ? "down-right" : "down-left"
  if (left < 50) return "up-right"
  return "up-left"
}

function shortActionTag(action: PlayerAction) {
  switch (action.type) {
    case "fold": return "Fold"
    case "check": return "Check"
    case "call": return "Call"
    case "raise": return "Raise"
    case "all_in": return "All in"
  }
}

function SeatTimerRing({ deadline, serverTime, durationMs }: { deadline: number; serverTime: number; durationMs: number }) {
  const remaining = Math.max(0, deadline - serverTime)
  const ratio = Math.min(1, Math.max(0.02, remaining / durationMs))
  return (
    <svg
      className="seat-timer-svg"
      viewBox="0 0 120 52"
      preserveAspectRatio="none"
      aria-hidden="true"
      style={{
        "--timer-ms": `${remaining}ms`,
        "--timer-start": `${(1 - ratio) * 100}`,
      } as CSSProperties}
    >
      <rect
        className="seat-timer-track"
        x="2"
        y="2"
        width="116"
        height="48"
        rx="13"
        pathLength={100}
      />
      <rect
        className={`seat-timer-bar${remaining <= 10_000 ? " seat-timer-urgent" : ""}`}
        x="2"
        y="2"
        width="116"
        height="48"
        rx="13"
        pathLength={100}
      />
    </svg>
  )
}

function boardCardMotion(index: number, runout: RunoutPresentation): RunoutCardMotion | undefined {
  if (!runout.active || !runout.from) return undefined
  const dealtStart = runout.from === "preflop" ? 0 : runout.from === "flop" ? 3 : 4
  if (index < dealtStart) return undefined
  if (index <= 2) return "flop"
  if (index === 3) {
    if (runout.stage === "turn-hover") return "turn-hover"
    return "turn-snap"
  }
  if (index === 4) {
    if (runout.stage === "river-ready") return "river-ready"
    if (runout.stage === "river-peel") return "river-peel"
    if (runout.stage === "river-land") return "river-land"
  }
  return undefined
}

function wasDealtByRunout(index: number, game: GameView): boolean {
  if (!game.runout) return false
  const dealtStart = game.runout.from === "preflop" ? 0 : game.runout.from === "flop" ? 3 : 4
  return index >= dealtStart
}

export const Table = memo(function Table({
  game,
  display,
  members,
  playerId,
  presence,
  runout,
  decisionTimeMs,
  footer,
}: {
  display: ChipDisplay
  game: GameView | null
  members: Member[]
  playerId: string
  presence: Presence
  runout: RunoutPresentation
  decisionTimeMs: number | null
  footer?: ReactNode
}) {
  const [soundEnabled, toggleSound] = useSoundEnabled()
  const seats = game?.players ?? members
  const ownSeat = seats.findIndex((player) => player.id === playerId)
  const ordered = ownSeat > 0 ? [...seats.slice(ownSeat), ...seats.slice(0, ownSeat)] : seats
  const layout = positions[ordered.length] ?? []
  const displayPhase = game ? runout.displayPhase : null
  const phaseIndex = displayPhase
    ? displayPhase === "completed"
      ? streetSteps.length - 1
      : streetSteps.indexOf(displayPhase)
    : -1
  const aura = runout.active
    ? "runout"
    : game?.result
      ? "showdown"
      : game?.legal
        ? "your-turn"
        : game
          ? "live"
          : "waiting"
  const isRiverSqueeze = runout.active && (runout.stage === "river-ready" || runout.stage === "river-peel")
  const isRiverLand = runout.active && runout.stage === "river-land"
  const stageClass = [
    "poker-stage",
    "surface",
    `stage-aura-${aura}`,
    runout.active ? "stage-runout" : "",
    isRiverSqueeze ? "stage-runout-river" : "",
    isRiverLand ? "stage-runout-land" : "",
  ].filter(Boolean).join(" ")

  return (
    <section
      className={stageClass}
      data-phase={displayPhase ?? "waiting"}
      data-runout-stage={runout.active ? runout.stage : undefined}
      aria-label="Poker table"
    >
      <div className="stage-spotlight" aria-hidden="true" />
      <div className="stage-vignette" aria-hidden="true" />
      <div className="stage-heading">
        <span className="stage-label">
          <span className="live-dot" />
          <span>{game ? (runout.stageLabel ?? phaseNames[game.phase]) : "Waiting room"}</span>
        </span>
        {game && (
          <span className="street-progress" aria-hidden="true">
            {streetSteps.map((step, index) => (
              <i
                key={step}
                className={`street-pip${index <= phaseIndex ? " street-pip-lit" : ""}${index === phaseIndex ? " street-pip-current" : ""}`}
              />
            ))}
          </span>
        )}
        {game && (
          <span className="stage-meta">
            <span className="stage-blinds" aria-hidden="true">
              {chips.format(game.smallBlind)}/{chips.format(game.bigBlind)}
            </span>
            <span className="stage-hand">Hand {game.hand}</span>
            <button
              type="button"
              className="stage-unit-toggle"
              aria-label="Show amounts in big blinds"
              aria-pressed={display.showBB}
              title={display.showBB ? "Show exact chips" : "Show amounts in big blinds"}
              onClick={display.toggle}
            >BB</button>
            <button
              type="button"
              className="stage-sound-toggle"
              aria-label={soundEnabled ? "Mute table sound" : "Unmute table sound"}
              aria-pressed={!soundEnabled}
              title={soundEnabled ? "Mute table sound" : "Unmute table sound"}
              onClick={toggleSound}
            >
              {soundEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
            </button>
          </span>
        )}
      </div>

      <div className="felt-area" data-seats={ordered.length}>
        <div className="table-scene" aria-hidden="true">
          <div className="table-3d">
            <div className="table-floor-shadow" />
            <div className="table-apron" />
            <div className="table-rail">
              <div className="table-rail-stitch" />
              <div className="table-dealer-shoe" />
            </div>
            <div className="felt">
              <div className="felt-sweep" key={game ? `${game.hand}:${runout.displayPhase}:${runout.stage === "river-land" ? "land" : ""}` : "waiting"} />
              <div className="felt-inner" />
              <span className="felt-mark">♠</span>
            </div>
          </div>
        </div>

        <div className="board">
          {game ? (
            <>
              <div className="pot" aria-label="Pot">
                <ChipStack
                  key={`pot-stack-${game.pot}`}
                  amount={Math.max(1, game.pot)}
                  size="md"
                  maxChips={4}
                  columns={game.pot >= 100 ? 2 : 1}
                />
                <span className="pot-label">Pot</span>
                <strong key={`pot-val-${game.pot}`} className="pot-value">
                  {display.format(game.pot)}
                </strong>
              </div>
              <div className="community" aria-label="Community cards">
                {Array.from({ length: 5 }, (_, index) => {
                  const card = index < runout.visibleBoardCount ? game.board[index] : undefined
                  const motion = card ? boardCardMotion(index, runout) : undefined
                  const skipStandardFlip = Boolean(game.runout && !runout.active && wasDealtByRunout(index, game))
                  const isRiverSlot = index === 4

                  return (
                    <span
                      className={`card-slot${card ? " card-slot-filled" : ""}${isRiverSlot && isRiverSqueeze ? " card-slot-river-focus" : ""}`}
                      key={card ?? `empty-${index}`}
                    >
                      {isRiverSlot && isRiverSqueeze && (
                        <span className="river-broadcast-tag" aria-hidden="true">RIVER</span>
                      )}
                      {isRiverSlot && isRiverLand && (
                        <span className="river-shockwave" aria-hidden="true" />
                      )}
                      {card ? (
                        <PlayingCard
                          card={card}
                          index={motion === "flop" || game.board.length <= 3 ? index : 0}
                          flip={!skipStandardFlip}
                          runoutMotion={motion}
                          highlighted={Boolean(runout.winningCards?.has(card))}
                        />
                      ) : (
                        <span className="empty-card" aria-hidden="true" />
                      )}
                    </span>
                  )
                })}
              </div>
            </>
          ) : (
            <div className="table-waiting">
              <span className="brand-mark waiting-emblem" aria-hidden="true" />
              <span className="eyebrow">Texas Hold’em</span>
              <strong>Waiting for the deal</strong>
            </div>
          )}
        </div>

        {ordered.map((player, index) => {
          const [left, top] = layout[index]
          const current = game?.players.find(({ id }) => id === player.id)
          const isYou = player.id === playerId
          const label = isYou ? "You" : player.name
          const guestCode = label.match(/^Guest ([0-9A-F]{4})$/)?.[1]
          const active = game?.actor === player.seat
          const rawAward = game?.result?.awards.find((entry) => entry.playerId === player.id && entry.chips > 0)
          const award = runout.revealResult ? rawAward : undefined
          const displayStack = current
            ? (runout.active && rawAward ? Math.max(0, current.stack - rawAward.chips) : current.stack)
            : undefined
          const isAllIn = Boolean(current && !current.folded && current.hasCards && (displayStack ?? current.stack) === 0)
          const equity = runout.equities?.get(player.id)
          const latestEvent = game && !game.result && !active
            ? game.actions.find(
                (entry) =>
                  entry.playerId === player.id &&
                  entry.hand === game.hand &&
                  entry.phase === game.phase,
              )
            : undefined
          const showCards = current?.cards.length || (!current?.folded && current?.hasCards)
          const depth = top < 30 ? "far" : top > 74 ? "near" : "mid"
          const betDir = betDirection(left, top, index === 0)
          const showSb = Boolean(
            game &&
            game.phase !== "completed" &&
            game.smallBlindSeat === player.seat &&
            game.dealer !== player.seat,
          )
          const showBb = Boolean(
            game &&
            game.phase !== "completed" &&
            game.bigBlindSeat === player.seat &&
            game.dealer !== player.seat,
          )

          const callout = award
            ? { text: "Winner", tone: "win" }
            : isAllIn
              ? { text: "All in", tone: "allin" }
              : latestEvent
                ? { text: shortActionTag(latestEvent.action), tone: latestEvent.action.type }
                : null

          return (
            <div
              key={player.id}
              className={`table-seat seat-depth-${depth}${isYou ? " seat-you" : ""}${active ? " seat-active" : ""}${current?.folded ? " seat-folded" : ""}${award ? " seat-winner" : ""}${equity ? " seat-contender" : ""}`}
              data-bet-dir={betDir}
              style={{ "--left": `${left}%`, "--top": `${top}%` } as CSSProperties}
              data-testid={isYou ? "your-seat" : "opponent-seat"}
            >
              {showCards ? (
                <div
                  className={`hole-cards${isYou ? " hole-cards-hero" : ""}`}
                  aria-label={isYou ? "Your cards" : `${player.name} cards`}
                >
                  {current?.cards.length ? (
                    current.cards.map((card, cardIndex) => (
                      <PlayingCard
                        key={card}
                        card={card}
                        size={isYou ? "hero" : "small"}
                        index={cardIndex}
                        flip
                        highlighted={Boolean(award && (!runout.winningCards || runout.winningCards.has(card)))}
                      />
                    ))
                  ) : (
                    <>
                      <PlayingCard size="small" index={0} />
                      <PlayingCard size="small" index={1} />
                    </>
                  )}
                </div>
              ) : null}

              <div className="seat-badge">
                {active && game?.deadline !== null && game?.deadline !== undefined && decisionTimeMs !== null && (
                  <SeatTimerRing
                    key={`${game.version}:${game.deadline}`}
                    deadline={game.deadline}
                    serverTime={game.serverTime}
                    durationMs={decisionTimeMs}
                  />
                )}
                <Avatar player={player} status={presence[player.id]} />
                <div className="seat-copy">
                  <strong title={player.name}>
                    {guestCode ? <><span className="guest-prefix">Guest </span>{guestCode}</> : label}
                  </strong>
                  {displayStack !== undefined && <span className="seat-stack">{display.format(displayStack)}</span>}
                  {current && current.streetChips > 0 && (
                    <span className="seat-bet" title="Street contribution" key={`${game?.phase}-${current.streetChips}`}>
                      <ChipStack amount={current.streetChips} size="sm" maxChips={4} />
                      <span className="sr-only">Street contribution</span>
                      <span>{display.format(current.streetChips)}</span>
                    </span>
                  )}
                </div>
                {game?.dealer === player.seat && <DealerPuck />}
                {showSb && <BlindToken kind="SB" />}
                {showBb && <BlindToken kind="BB" />}
                {equity ? (
                  <span
                    className={`seat-callout seat-equity ${equity.ahead ? "seat-equity-ahead" : "seat-equity-behind"}`}
                    data-testid="seat-equity"
                    aria-label={`Win odds ${equity.pct}%${equity.outsLabel ? `, ${equity.outsLabel}` : ""}`}
                  >
                    <span className="seat-equity-pct">{equity.pct}%</span>
                    {equity.outsLabel && <span className="seat-equity-outs">· {equity.outsLabel}</span>}
                    <i
                      className="seat-equity-bar"
                      aria-hidden="true"
                      style={{ "--eq-pct": `${equity.pct}%` } as CSSProperties}
                    />
                  </span>
                ) : callout ? (
                  <span className={`seat-callout seat-callout-${callout.tone}`} aria-hidden="true">
                    {callout.text}
                  </span>
                ) : null}
              </div>

            </div>
          )
        })}
      </div>
      {footer}
    </section>
  )
})
