import { Clock3, Minus, Plus, Sparkles } from "lucide-react"
import { useEffect, useState } from "react"
import type { CSSProperties } from "react"
import { showdownMs, turnMs } from "../../../game/engine"
import type { PlayerAction } from "../../../game/types"
import type { GameView } from "../../../shared/contracts"
import { ChipStack } from "../../components/chips"
import { Avatar, Button } from "../../components/ui"
import { chips } from "../../lib/api"

function Countdown({
  deadline,
  serverTime,
  durationMs,
}: {
  deadline: number
  serverTime: number
  durationMs: number
}) {
  const [remainingMs, setRemainingMs] = useState(Math.max(0, deadline - serverTime))
  useEffect(() => {
    const initial = deadline - serverTime
    const started = performance.now()
    const update = () => setRemainingMs(Math.max(0, initial - (performance.now() - started)))
    update()
    const timer = setInterval(update, 250)
    return () => clearInterval(timer)
  }, [deadline, serverTime])

  const seconds = Math.ceil(remainingMs / 1000)
  const pct = Math.min(100, Math.max(0, (remainingMs / durationMs) * 100))
  const urgent = seconds <= 8 && durationMs === turnMs
  const warning = seconds <= 15 && !urgent && durationMs === turnMs

  return (
    <div className="countdown-group">
      <span className={`turn-clock${urgent ? " turn-clock-urgent" : warning ? " turn-clock-warn" : ""}`}>
        <Clock3 size={14} /> {seconds}s
      </span>
      <span
        className={`countdown-meter${urgent ? " countdown-meter-urgent" : warning ? " countdown-meter-warn" : ""}`}
        aria-hidden="true"
        style={{ "--meter-pct": `${pct}%` } as CSSProperties}
      >
        <i />
      </span>
    </div>
  )
}

export function Controls({
  game,
  playerId,
  busy,
  onAction,
}: {
  game: GameView
  playerId?: string
  busy: boolean
  onAction: (action: PlayerAction) => void
}) {
  const { legal, deadline, serverTime, phase, result } = game
  const actor = game.players.find((player) => player.seat === game.actor)
  const you = playerId ? game.players.find((player) => player.id === playerId) : actor
  const [raise, setRaise] = useState(legal?.raise?.min ?? 0)

  const heading =
    phase === "completed"
      ? "Game complete"
      : result
        ? "Hand complete"
        : legal
          ? "Your turn"
          : `${actor?.name ?? "Player"}’s turn`

  const consoleTone = result
    ? "controls-result"
    : legal
      ? "controls-active"
      : "controls-idle"

  const raiseBounds = legal?.raise
  const clampRaise = (target: number) =>
    raiseBounds
      ? Math.min(raiseBounds.max, Math.max(raiseBounds.min, Math.round(target)))
      : 0

  const sliderPct = raiseBounds
    ? raiseBounds.max === raiseBounds.min
      ? 100
      : ((raise - raiseBounds.min) / (raiseBounds.max - raiseBounds.min)) * 100
    : 0

  const presets = raiseBounds
    ? [
        { label: "Min", value: raiseBounds.min },
        ...(game.pot > raiseBounds.min && game.pot < raiseBounds.max
          ? [{ label: "Pot", value: clampRaise(game.pot) }]
          : raiseBounds.min * 2 < raiseBounds.max
            ? [{ label: "2×", value: clampRaise(raiseBounds.min * 2) }]
            : []),
        ...(raiseBounds.max - raiseBounds.min >= game.bigBlind * 3
          ? [{ label: "½ Max", value: clampRaise((raiseBounds.min + raiseBounds.max) / 2) }]
          : []),
        ...(raiseBounds.max > raiseBounds.min
          ? [{ label: "Max", value: raiseBounds.max }]
          : []),
      ].filter((item, idx, list) => list.findIndex((other) => other.value === item.value) === idx)
    : []

  return (
    <section className={`surface controls controls-3d ${consoleTone}`} aria-label="Turn controls">
      <div className="controls-heading">
        <div className="controls-title-row">
          {!result && !legal && actor && <Avatar player={actor} className="controls-actor-avatar" />}
          {result && (
            <span className="controls-award-icon" aria-hidden="true">
              <Sparkles size={16} />
            </span>
          )}
          <h2>{heading}</h2>
        </div>
        {game.pausedMs !== null && <span className="paused-clock" role="status">
          <Clock3 size={14} /> Paused · {Math.ceil(game.pausedMs / 1000)}s left
        </span>}
        {deadline !== null && (
          <Countdown
            deadline={deadline}
            serverTime={serverTime}
            durationMs={phase === "showdown" ? showdownMs : turnMs}
          />
        )}
      </div>

      {result ? (
        <>
          <div className="result-list" aria-live="polite" tabIndex={result.awards.length > 1 ? 0 : undefined}>
            {result.awards.map(({ playerId: winnerId, chips: won, hand }) => {
              const winner = game.players.find((player) => player.id === winnerId)
              const isYourWin = Boolean(playerId && winnerId === playerId)
              return (
                <div
                  key={winnerId}
                  className={`result-plaque${isYourWin ? " result-plaque-you" : ""}`}
                >
                  <span className="result-winner">
                    {winner && <Avatar player={winner} className="result-avatar" />}
                    <strong>{winner?.name}</strong>
                  </span>
                  <span className="result-payout">
                    <ChipStack amount={won} size="sm" maxChips={4} />
                    <span>
                      {hand && <span className="muted">{hand} · </span>}
                      <span className="positive">+{chips.format(won)} chips</span>
                    </span>
                  </span>
                </div>
              )
            })}
          </div>
          {phase === "showdown" && <p className="muted result-note">The next hand starts automatically.</p>}
        </>
      ) : legal ? (
        <>
          <div className="telemetry-strip">
            <div>
              <span>Pot</span>
              <strong>{chips.format(game.pot)}</strong>
            </div>
            <div>
              <span>To call</span>
              <strong>{legal.check ? "0 (Check)" : chips.format(legal.call)}</strong>
            </div>
            {you && (
              <div>
                <span>Your stack</span>
                <strong>{chips.format(you.stack)}</strong>
              </div>
            )}
          </div>

          {legal.raise && (
            <div className="raise-console">
              <div className="raise-slider" style={{ "--slider-pct": `${sliderPct}%` } as CSSProperties}>
                <label className="raise-readout" htmlFor="raise-range-input">
                  <span className="raise-caption">Raise to</span>
                  <span className="raise-amount-chip">
                    <ChipStack amount={raise} size="sm" maxChips={4} />
                    <strong>{chips.format(raise)}</strong>
                  </span>
                </label>
                <div className="raise-track-row">
                  <button
                    type="button"
                    className="step-btn-3d"
                    aria-label="Decrease raise"
                    disabled={busy || raise <= legal.raise.min}
                    onClick={() => setRaise((prev) => clampRaise(prev - game.bigBlind))}
                  >
                    <Minus size={14} />
                  </button>
                  <div className="range-well-3d">
                    <input
                      id="raise-range-input"
                      aria-label="Raise to"
                      type="range"
                      min={legal.raise.min}
                      max={legal.raise.max}
                      value={raise}
                      onChange={(event) => setRaise(event.currentTarget.valueAsNumber)}
                      disabled={busy}
                    />
                  </div>
                  <button
                    type="button"
                    className="step-btn-3d"
                    aria-label="Increase raise"
                    disabled={busy || raise >= legal.raise.max}
                    onClick={() => setRaise((prev) => clampRaise(prev + game.bigBlind))}
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </div>
              {presets.length > 1 && (
                <div className="raise-presets" role="group" aria-label="Quick raise amounts">
                  {presets.map((preset) => (
                    <button
                      type="button"
                      key={preset.label}
                      className={`preset-pill-3d${raise === preset.value ? " preset-pill-active" : ""}`}
                      disabled={busy}
                      onClick={() => setRaise(preset.value)}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="action-buttons">
            <Button
              variant="danger"
              className="btn-3d btn-3d-fold"
              disabled={busy}
              onClick={() => onAction({ type: "fold" })}
            >
              Fold
            </Button>
            <Button
              variant="outline"
              className="btn-3d btn-3d-call"
              disabled={busy}
              onClick={() => onAction({ type: legal.check ? "check" : "call" })}
            >
              {legal.check ? "Check" : `Call ${chips.format(legal.call)}`}
            </Button>
            {legal.raise && (
              <Button
                className="btn-3d btn-3d-raise"
                disabled={busy}
                onClick={() => onAction({ type: "raise", amount: raise })}
              >
                Raise
              </Button>
            )}
            {legal.allIn && (
              <Button
                variant={legal.raise ? "outline" : "default"}
                className={`btn-3d ${legal.raise ? "btn-3d-allin" : "btn-3d-allin-primary"}`}
                disabled={busy}
                onClick={() => onAction({ type: "all_in" })}
              >
                All in
              </Button>
            )}
          </div>
        </>
      ) : (
        <div className="waiting-turn-row">
          <span className="thinking-dots" aria-hidden="true">
            <i /><i /><i />
          </span>
          <p className="muted">{game.pausedMs !== null
            ? "Play resumes when this player returns to the table."
            : "Wait for the next action."}</p>
        </div>
      )}
    </section>
  )
}
