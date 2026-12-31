import { Clock3, Minus, Plus, Sparkles } from "lucide-react"
import { useEffect, useState, useSyncExternalStore } from "react"
import * as Dialog from "@radix-ui/react-dialog"
import type { CSSProperties } from "react"
import { showdownMs } from "../../../game/engine"
import type { PlayerAction } from "../../../game/types"
import type { GameView } from "../../../shared/contracts"
import { ChipStack } from "../../components/chips"
import { Avatar, Button } from "../../components/ui"
import { formatChips, type ChipDisplay } from "./useChipDisplay"
import type { RunoutPresentation } from "./useRunout"

const compact = window.matchMedia("(max-width: 860px), (max-height: 599px)")

function subscribe(callback: () => void) {
  compact.addEventListener("change", callback)
  return () => compact.removeEventListener("change", callback)
}

function useRemaining(deadline: number | null, serverTime: number) {
  const [remainingMs, setRemainingMs] = useState(Math.max(0, (deadline ?? serverTime) - serverTime))
  useEffect(() => {
    if (deadline === null) return
    const initial = deadline - serverTime
    const started = performance.now()
    const update = () => setRemainingMs(Math.max(0, initial - (performance.now() - started)))
    update()
    const timer = setInterval(update, 250)
    return () => clearInterval(timer)
  }, [deadline, serverTime])

  return remainingMs
}

function Countdown({ remainingMs, durationMs, decision }: { remainingMs: number; durationMs: number; decision: boolean }) {
  const seconds = Math.ceil(remainingMs / 1000)
  const pct = Math.min(100, Math.max(0, (remainingMs / durationMs) * 100))
  const urgent = decision && seconds <= 8
  const warning = decision && seconds <= 15 && !urgent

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
  display,
  playerId,
  busy,
  runout,
  decisionTimeMs,
  canStart,
  canStartDisabled,
  onStart,
  onAction,
}: {
  display: ChipDisplay
  game: GameView
  playerId?: string
  busy: boolean
  runout: RunoutPresentation
  decisionTimeMs: number | null
  canStart?: boolean
  canStartDisabled?: boolean
  onStart?: () => void
  onAction: (action: PlayerAction) => void
}) {
  const { legal, deadline, serverTime, phase } = game
  const result = runout.revealResult ? game.result : null
  const actor = game.players.find((player) => player.seat === game.actor)
  const you = playerId ? game.players.find((player) => player.id === playerId) : actor
  const [raise, setRaise] = useState(legal?.raise?.min ?? 0)

  const heading = runout.active
    ? "All-in showdown"
    : phase === "completed"
      ? "Game complete"
      : result
        ? "Hand complete"
        : legal
          ? "Your turn"
          : `${actor?.name ?? "Player"}’s turn`

  const consoleTone = runout.active
    ? "controls-runout"
    : result
      ? "controls-result"
      : legal
        ? "controls-active"
        : "controls-idle"

  const smallScreen = useSyncExternalStore(subscribe, () => compact.matches)
  const [sizing, setSizing] = useState(false)
  useEffect(() => { if (!smallScreen) setSizing(false) }, [smallScreen])
  const remainingMs = useRemaining(deadline, serverTime)
  const clock = runout.active
    ? <span className="runout-street-chip">{runout.stageLabel ?? "Run-out"}</span>
    : game.clockPaused
      ? <span className="paused-clock" role="status"><Clock3 size={14} /> Blind clock paused</span>
      : deadline !== null && <Countdown remainingMs={remainingMs}
        durationMs={phase === "showdown" ? showdownMs : (decisionTimeMs ?? showdownMs)} decision={phase !== "showdown"} />

  // At the maximum, send an all-in so the history records the decision correctly.
  const bounds = legal?.raise
  const canSize = bounds && bounds.max > bounds.min
  const allIn = legal?.allIn && raise === bounds?.max
  const cost = raise - (you?.streetChips ?? 0)
  function submitRaise() {
    setSizing(false)
    onAction(allIn ? { type: "all_in" } : { type: "raise", amount: raise })
  }
  const confirmation = <Button className="btn-3d btn-3d-raise" disabled={busy} onClick={submitRaise}>
    {allIn ? "All in to" : "Raise to"} {display.format(raise)}
  </Button>
  const amounts = canSize && <RaiseAmounts display={display} min={bounds.min} max={bounds.max} value={raise} onChange={setRaise}
    pot={game.pot} blind={game.bigBlind} busy={busy} />

  return (
    <section className={`stage-dock controls controls-3d ${consoleTone}`} aria-label="Turn controls">
      <div className="controls-heading">
        <div className="controls-title-row">
          {!runout.active && !result && !legal && actor && <Avatar player={actor} className="controls-actor-avatar" />}
          {(result || runout.active) && (
            <span className="controls-award-icon" aria-hidden="true">
              <Sparkles size={16} />
            </span>
          )}
          <h2>{heading}</h2>
          {result && phase === "showdown" && <span className="muted result-note">The next hand starts automatically.</span>}
        </div>
        <div className="controls-heading-meta">
          {legal && you && <span className="stack-readout">Stack <strong>{display.format(you.stack)}</strong></span>}
          {phase === "completed" && canStart && onStart && (
            <Button className="controls-start-btn" disabled={canStartDisabled} onClick={onStart}>
              Start another game
            </Button>
          )}
          {clock}
        </div>
      </div>

      <div className={`controls-body${!legal && !result ? " controls-body-center" : ""}`}>
        {runout.active ? (
          <div className="waiting-turn-row runout-status-row" aria-live="polite">
            <span className="thinking-dots" aria-hidden="true">
              <i /><i /><i />
            </span>
            <p className="muted">{runout.statusCaption ?? "Dealing the remaining board…"}</p>
          </div>
        ) : result ? (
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
                      <span className="positive">+{display.formatWithUnit(won)}</span>
                    </span>
                  </span>
                </div>
              )
            })}
          </div>
        ) : legal ? (
          <>
            {!smallScreen && amounts}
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
                {legal.check ? "Check" : `Call ${display.format(legal.call)}`}
              </Button>
              {canSize && (smallScreen ? (
                <Dialog.Root open={sizing} onOpenChange={setSizing}>
                  <Dialog.Trigger asChild>
                    <Button className="btn-3d btn-3d-raise" disabled={busy}>Raise…</Button>
                  </Dialog.Trigger>
                  <Dialog.Portal>
                    <Dialog.Overlay className="dialog-overlay raise-overlay" />
                    <Dialog.Content className="dialog-content raise-sheet">
                      <div className="controls-heading">
                        <Dialog.Title>Raise to</Dialog.Title>
                        {clock}
                        <Dialog.Close asChild><Button variant="ghost">Cancel</Button></Dialog.Close>
                      </div>
                      {amounts}
                      <Dialog.Description aria-live="polite">
                        <span>Add {display.formatWithUnit(cost)}</span>
                        {you && <span>{display.format(you.stack - cost)} left</span>}
                      </Dialog.Description>
                      {confirmation}
                    </Dialog.Content>
                  </Dialog.Portal>
                </Dialog.Root>
              ) : confirmation)}
              {!canSize && legal.allIn && (
                <Button
                  className="btn-3d btn-3d-allin-primary"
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
            <p className="muted">{game.clockPaused
              ? "Blind clock paused until this player returns."
              : "Wait for the next action."}</p>
          </div>
        )}
      </div>
    </section>
  )
}

function RaiseAmounts({ display, min, max, value, onChange, pot, blind, busy }: {
  display: ChipDisplay
  min: number
  max: number
  value: number
  onChange: (value: number) => void
  pot: number
  blind: number
  busy: boolean
}) {
  const quick = pot > min && pot < max ? pot : min * 2
  const midpoint = Math.round((min + max) / 2)
  const presets = [...new Set([min, quick, midpoint, max])].filter((amount) => amount <= max).sort((a, b) => a - b)
  const readout = display.format(value)
  const exact = display.showBB ? formatChips(value) : null
  const sliderPct = ((value - min) / (max - min)) * 100
  return <div className="raise-console">
    <div className="raise-slider" style={{ "--slider-pct": `${sliderPct}%` } as CSSProperties}>
      <label className="raise-readout" htmlFor="raise-range-input">
        <span className="raise-caption">Raise to</span>
        <span className="raise-amount-chip"><strong>{readout}</strong>{exact && <small>{exact}</small>}</span>
      </label>
      <div className="raise-track-row">
        <button type="button" className="step-btn-3d" aria-label="Decrease raise" disabled={busy || value <= min}
          onClick={() => onChange(Math.max(min, value - blind))}><Minus size={16} /></button>
        <div className="range-well-3d">
          <input id="raise-range-input" aria-label="Raise to" type="range" min={min} max={max}
            aria-valuetext={exact ? `${readout} (${exact})` : readout}
            value={value} onChange={(event) => onChange(event.currentTarget.valueAsNumber)} disabled={busy} />
        </div>
        <button type="button" className="step-btn-3d" aria-label="Increase raise" disabled={busy || value >= max}
          onClick={() => onChange(Math.min(max, value + blind))}><Plus size={16} /></button>
      </div>
    </div>
    <div className="raise-presets" role="group" aria-label="Quick raise amounts">
      {presets.map((amount) => <button type="button" key={amount} aria-pressed={value === amount}
        className="preset-pill-3d" disabled={busy} onClick={() => onChange(amount)}>
        {amount === max ? "All in" : `${amount === min ? "Min " : ""}${display.format(amount)}`}
      </button>)}
    </div>
  </div>
}
