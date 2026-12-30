import { memo } from "react"
import type { CSSProperties } from "react"
import type { PlayerAction } from "../../../game/types"
import type { GameView, Member } from "../../../shared/contracts"
import { PlayingCard } from "../../components/cards"
import { BlindToken, ChipStack, DealerPuck } from "../../components/chips"
import { Avatar } from "../../components/ui"
import { chips } from "../../lib/api"

const positions: Record<number, [number, number][]> = {
  1: [[50, 86]],
  2: [[50, 86], [50, 15]],
  3: [[50, 86], [20, 22], [80, 22]],
  4: [[50, 86], [13, 49], [50, 15], [87, 49]],
  5: [[50, 86], [15, 70], [24, 17], [76, 17], [85, 70]],
  6: [[50, 86], [16, 74], [15, 27], [50, 15], [85, 27], [84, 74]],
  7: [[50, 86], [18, 77], [11, 48], [28, 16], [72, 16], [89, 48], [82, 77]],
  8: [[50, 86], [18, 77], [11, 48], [21, 18], [50, 14], [79, 18], [89, 48], [82, 77]],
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

export const Table = memo(function Table({
  game,
  members,
  playerId,
  online,
  decisionTimeMs,
}: {
  game: GameView | null
  members: Member[]
  playerId: string
  online: string[]
  decisionTimeMs: number
}) {
  const seats = game?.players ?? members
  const ownSeat = seats.findIndex((player) => player.id === playerId)
  const ordered = ownSeat > 0 ? [...seats.slice(ownSeat), ...seats.slice(0, ownSeat)] : seats
  const layout = positions[ordered.length] ?? []
  const phaseIndex = game
    ? game.phase === "completed"
      ? streetSteps.length - 1
      : streetSteps.indexOf(game.phase)
    : -1
  const aura = game?.result
    ? "showdown"
    : game?.legal
      ? "your-turn"
      : game
        ? "live"
        : "waiting"

  return (
    <section
      className={`poker-stage surface stage-aura-${aura}`}
      data-phase={game?.phase ?? "waiting"}
      aria-label="Poker table"
    >
      <div className="stage-spotlight" aria-hidden="true" />
      <div className="stage-heading">
        <span className="stage-label">
          <span className="live-dot" />
          <span>{game ? phaseNames[game.phase] : "Waiting room"}</span>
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
          </span>
        )}
      </div>

      <div className="felt-area">
        <div className="table-scene" aria-hidden="true">
          <div className="table-3d">
            <div className="table-floor-shadow" />
            <div className="table-apron" />
            <div className="table-rail">
              <div className="table-rail-stitch" />
              <div className="table-dealer-shoe" />
            </div>
            <div className="felt">
              <div className="felt-sweep" key={game ? `${game.hand}:${game.phase}` : "waiting"} />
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
                  {chips.format(game.pot)}
                </strong>
              </div>
              <div className="community" aria-label="Community cards">
                {Array.from({ length: 5 }, (_, index) =>
                  game.board[index] ? (
                    <span className="card-slot card-slot-filled" key={game.board[index]}>
                      <PlayingCard
                        card={game.board[index]}
                        index={game.board.length <= 3 ? index : 0}
                        flip
                      />
                    </span>
                  ) : (
                    <span className="empty-card" key={`empty-${index}`} aria-hidden="true" />
                  ),
                )}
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
          const active = game?.actor === player.seat
          const award = game?.result?.awards.find((entry) => entry.playerId === player.id && entry.chips > 0)
          const isAllIn = Boolean(current && !current.folded && current.hasCards && current.stack === 0)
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
              className={`table-seat seat-depth-${depth}${isYou ? " seat-you" : ""}${active ? " seat-active" : ""}${current?.folded ? " seat-folded" : ""}${award ? " seat-winner" : ""}`}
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
                        highlighted={Boolean(award)}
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
                {active && game?.deadline !== null && game?.deadline !== undefined && (
                  <SeatTimerRing
                    key={`${game.version}:${game.deadline}`}
                    deadline={game.deadline}
                    serverTime={game.serverTime}
                    durationMs={decisionTimeMs}
                  />
                )}
                <Avatar player={player} online={isYou || online.includes(player.id)} />
                <div className="seat-copy">
                  <strong title={player.name}>{label}</strong>
                  {current && <span className="seat-stack">{chips.format(current.stack)}</span>}
                  {current && current.streetChips > 0 && (
                    <span className="seat-bet" title="Street contribution" key={`${game?.phase}-${current.streetChips}`}>
                      <ChipStack amount={current.streetChips} size="sm" maxChips={4} />
                      <span className="sr-only">Street contribution</span>
                      <span>{chips.format(current.streetChips)}</span>
                    </span>
                  )}
                </div>
                {game?.dealer === player.seat && <DealerPuck />}
                {showSb && <BlindToken kind="SB" />}
                {showBb && <BlindToken kind="BB" />}
                {callout && (
                  <span className={`seat-callout seat-callout-${callout.tone}`} aria-hidden="true">
                    {callout.text}
                  </span>
                )}
              </div>

            </div>
          )
        })}
      </div>
    </section>
  )
})
