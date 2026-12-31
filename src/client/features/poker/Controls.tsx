import { Clock3, Minus, Plus, Sparkles, X } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import * as Dialog from "@radix-ui/react-dialog"
import type { CSSProperties } from "react"
import { showdownMs } from "../../../game/engine"
import type { PlayerAction, PreTurnAction } from "../../../game/types"
import type { GameView } from "../../../shared/contracts"
import { ChipStack } from "../../components/chips"
import { Avatar, Button } from "../../components/ui"
import { formatChips, type ChipDisplay } from "./useChipDisplay"
import { useCompact } from "./useCompact"
import type { RunoutPresentation } from "./useRunout"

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
  timebankSeconds,
  canStart,
  canStartDisabled,
  onStart,
  onAction,
  onTimebank,
  onPreTurn,
}: {
  display: ChipDisplay
  game: GameView
  playerId?: string
  busy: boolean
  runout: RunoutPresentation
  decisionTimeMs: number | null
  timebankSeconds: number
  canStart?: boolean
  canStartDisabled?: boolean
  onStart?: () => void
  onAction: (action: PlayerAction) => void
  onTimebank: () => void
  onPreTurn: (action: PreTurnAction | null) => void
}) {
  const { legal, deadline, serverTime, phase } = game
  const result = runout.revealResult ? game.result : null
  const actor = game.players.find((player) => player.seat === game.actor)
  const you = playerId ? game.players.find((player) => player.id === playerId) : actor
  const { preTurnOptions, preTurn } = game
  const bounds = legal?.raise ?? preTurnOptions?.raise
  const initialRaise = preTurn?.type === "raise" ? preTurn.amount : bounds?.min ?? 0
  const [raise, setRaise] = useState(initialRaise)
  const rangeCommitTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(rangeCommitTimer.current), [])
  useEffect(() => { setRaise(initialRaise) }, [initialRaise, preTurn?.type])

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
        : preTurn
          ? "controls-idle controls-preturn-armed"
          : "controls-idle"

  const smallScreen = useCompact()
  const [sizing, setSizing] = useState(false)
  useEffect(() => { if (!smallScreen) setSizing(false) }, [smallScreen])
  const remainingMs = useRemaining(deadline, serverTime)
  const { timebank } = game
  const timebankButton = legal && timebank && (
    <Button variant="outline" className="timebank-button" onClick={onTimebank}
      disabled={busy || timebank.active || timebank.remaining === 0 || deadline === null || remainingMs === 0}>
      {timebank.active ? "Timebank used" : `Timebank +${timebankSeconds}s`} · {timebank.remaining} left
    </Button>
  )
  const clock = runout.active
    ? <span className="runout-street-chip">{runout.stageLabel ?? "Run-out"}</span>
    : game.clockPaused
      ? <span className="paused-clock" role="status"><Clock3 size={14} /> Blind clock paused</span>
      : deadline !== null && <Countdown remainingMs={remainingMs}
        durationMs={phase === "showdown" ? showdownMs : (decisionTimeMs ?? showdownMs)} decision={phase !== "showdown"} />

  const canSize = bounds && bounds.max > bounds.min
  const inlinePreRaise = !smallScreen && preTurn?.type === "raise" && canSize
  const allIn = raise === bounds?.max
  const cost = raise - (you?.streetChips ?? 0)

  function selectPreTurn(next: PreTurnAction | null) {
    clearTimeout(rangeCommitTimer.current)
    onPreTurn(next?.type === preTurn?.type ? null : next)
  }

  function changeRaise(amount: number, immediate: boolean) {
    setRaise(amount)
    if (!inlinePreRaise) return
    clearTimeout(rangeCommitTimer.current)
    const update = () => onPreTurn({ type: "raise", amount })
    if (immediate) update()
    else rangeCommitTimer.current = setTimeout(update, 100)
  }

  function submitRaise() {
    setSizing(false)
    if (legal) onAction(allIn ? { type: "all_in" } : { type: "raise", amount: raise })
    else if (bounds) selectPreTurn({ type: "raise", amount: raise })
  }

  const confirmation = <Button className="btn-3d btn-3d-raise" disabled={busy} onClick={submitRaise}>
    {allIn ? "All in to" : "Raise to"} {display.format(raise)}
  </Button>
  const amounts = canSize && <RaiseAmounts display={display} min={bounds.min} max={bounds.max} value={raise}
    onChange={changeRaise} pot={game.pot} blind={game.bigBlind} busy={busy}
    openingPresets={Boolean(preTurnOptions && phase === "preflop")} />
  const raiseSheet = (
    <Dialog.Root open={sizing} onOpenChange={setSizing}>
      <Dialog.Trigger asChild>
        {legal
          ? <Button className="btn-3d btn-3d-raise" disabled={busy}>Raise…</Button>
          : <PreTurnButton aria-pressed={false}>Raise…</PreTurnButton>}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay raise-overlay" />
        <Dialog.Content className="dialog-content raise-sheet">
          <div className="controls-heading">
            <Dialog.Title>Raise to</Dialog.Title>
            {clock}
            <Dialog.Close asChild><Button variant="ghost">Cancel</Button></Dialog.Close>
          </div>
          {legal && timebankButton}
          {amounts}
          <Dialog.Description aria-live="polite">
            <span>Add {display.formatWithUnit(cost)}</span>
            {you && <span>{display.format(you.stack - cost)} left</span>}
          </Dialog.Description>
          {confirmation}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
  const preRaiseLabel = preTurn?.type === "raise"
    ? `${allIn ? "All in" : "Raise"}${smallScreen ? "" : " to"} ${display.format(raise)}`
    : bounds && !canSize ? "All in" : "Raise"
  const centerBody = !legal && !result && !inlinePreRaise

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
          {preTurn && (
            <button type="button" className="preturn-undo-btn" onClick={() => selectPreTurn(null)}>
              <X size={13} aria-hidden="true" />
              <span>Undo</span>
            </button>
          )}
          {(legal || (preTurnOptions && !smallScreen)) && you && (
            <span className="stack-readout">Stack <strong>{display.format(you.stack)}</strong></span>
          )}
          {phase === "completed" && canStart && onStart && (
            <Button className="controls-start-btn" disabled={canStartDisabled} onClick={onStart}>
              Start another game
            </Button>
          )}
          {clock}
        </div>
      </div>

      <div className={`controls-body${centerBody ? " controls-body-center" : ""}`}>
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
            {timebankButton}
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
              {canSize && (smallScreen ? raiseSheet : confirmation)}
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
        ) : preTurnOptions ? (
          <>
            {inlinePreRaise && amounts}
            <div className={`preturn-grid${inlinePreRaise ? " preturn-grid-compact" : ""}`}
              role="group" aria-label="Pre-turn actions">
              <PreTurnButton aria-pressed={preTurn?.type === "check_fold"}
                onClick={() => selectPreTurn({ type: "check_fold" })}>
                Check / Fold
              </PreTurnButton>
              <PreTurnButton aria-pressed={preTurn?.type === "call_any"}
                onClick={() => selectPreTurn({ type: "call_any" })}>
                Call Any
              </PreTurnButton>
              {smallScreen && canSize && preTurn?.type !== "raise" ? raiseSheet : (
                <PreTurnButton aria-pressed={preTurn?.type === "raise"} disabled={!bounds}
                  onClick={() => selectPreTurn({ type: "raise", amount: raise })}>
                  {preRaiseLabel}
                </PreTurnButton>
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

function PreTurnButton({ children, ...props }: React.ComponentPropsWithRef<"button">) {
  return (
    <button type="button" className="preturn-btn" {...props}>
      <span className="preturn-dot" aria-hidden="true">{props["aria-pressed"] ? "✓" : ""}</span>
      <span className="preturn-text">{children}</span>
    </button>
  )
}

function RaiseAmounts({ display, min, max, value, onChange, pot, blind, busy, openingPresets }: {
  display: ChipDisplay
  min: number
  max: number
  value: number
  onChange: (value: number, immediate: boolean) => void
  pot: number
  blind: number
  busy: boolean
  openingPresets: boolean
}) {
  const quick = openingPresets
    ? [Math.round(2.5 * blind), 3 * blind]
    : [pot > min && pot < max ? pot : min * 2, Math.round((min + max) / 2)]
  const presets = [...new Set([min, ...quick, max])].filter((n) => n >= min && n <= max).sort((a, b) => a - b)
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
          onClick={() => onChange(Math.max(min, value - blind), true)}><Minus size={16} /></button>
        <div className="range-well-3d">
          <input id="raise-range-input" aria-label="Raise to" type="range" min={min} max={max}
            aria-valuetext={exact ? `${readout} (${exact})` : readout}
            value={value} onChange={(event) => onChange(event.currentTarget.valueAsNumber, false)} disabled={busy} />
        </div>
        <button type="button" className="step-btn-3d" aria-label="Increase raise" disabled={busy || value >= max}
          onClick={() => onChange(Math.min(max, value + blind), true)}><Plus size={16} /></button>
      </div>
    </div>
    <div className="raise-presets" role="group" aria-label="Quick raise amounts">
      {presets.map((amount) => <button type="button" key={amount} aria-pressed={value === amount}
        className="preset-pill-3d" disabled={busy} onClick={() => onChange(amount, true)}>
        {amount === max ? "All in" : `${amount === min ? "Min " : ""}${display.format(amount)}`}
      </button>)}
    </div>
  </div>
}
