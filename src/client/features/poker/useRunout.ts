import { useEffect, useMemo, useState } from "react"
import { computeAllInEquity } from "../../../game/equity"
import type { PlayerEquity } from "../../../game/equity"
import { evaluate } from "../../../game/evaluator"
import type { Card, GamePhase, Street } from "../../../game/types"
import type { GameView } from "../../../shared/contracts"
import {
  playAllInLock,
  playCardDeal,
  playRiverReveal,
  playRiverTension,
  playShowdownWin,
  playTurnSnap,
} from "../../lib/sound"

export type RunoutStage =
  | "idle"
  | "lock"
  | "flop"
  | "turn-hover"
  | "turn"
  | "river-ready"
  | "river-peel"
  | "river-land"

export interface RunoutPresentation {
  active: boolean
  stage: RunoutStage
  from: Street | null
  visibleBoardCount: number
  revealResult: boolean
  displayPhase: Exclude<GamePhase, "waiting">
  stageLabel: string | null
  statusCaption: string | null
  equities: Map<string, PlayerEquity> | null
  winningCards: Set<Card> | null
}

interface TimelineStep {
  at: number
  stage: RunoutStage
  visibleBoardCount: number
  equityBoardCount: number
  displayPhase: Exclude<GamePhase, "waiting">
  stageLabel: string
  statusCaption: string
  sound?: "lock" | "flop" | "turn-snap" | "river-tension" | "river-reveal"
}

function buildTimeline(from: Street, durationMs: number): TimelineStep[] {
  if (from === "preflop") {
    return [
      {
        at: 0,
        stage: "lock",
        visibleBoardCount: 0,
        equityBoardCount: 0,
        displayPhase: "preflop",
        stageLabel: "All-in · Run-out",
        statusCaption: "Hole cards up — preparing the run-out…",
        sound: "lock",
      },
      {
        at: 650,
        stage: "flop",
        visibleBoardCount: 3,
        equityBoardCount: 0,
        displayPhase: "flop",
        stageLabel: "All-in · Flop",
        statusCaption: "Dealing the flop…",
        sound: "flop",
      },
      {
        at: 1020,
        stage: "flop",
        visibleBoardCount: 3,
        equityBoardCount: 3,
        displayPhase: "flop",
        stageLabel: "All-in · Flop",
        statusCaption: "Flop landed — updating odds…",
      },
      {
        at: 2050,
        stage: "turn-hover",
        visibleBoardCount: 4,
        equityBoardCount: 3,
        displayPhase: "turn",
        stageLabel: "All-in · Turn",
        statusCaption: "Turning the 4th card…",
      },
      {
        at: 2380,
        stage: "turn",
        visibleBoardCount: 4,
        equityBoardCount: 4,
        displayPhase: "turn",
        stageLabel: "All-in · Turn",
        statusCaption: "Turn revealed — one card to come…",
        sound: "turn-snap",
      },
      {
        at: 3300,
        stage: "river-ready",
        visibleBoardCount: 5,
        equityBoardCount: 4,
        displayPhase: "river",
        stageLabel: "All-in · RIVER",
        statusCaption: "Squeezing the RIVER…",
        sound: "river-tension",
      },
      {
        at: 3620,
        stage: "river-peel",
        visibleBoardCount: 5,
        equityBoardCount: 4,
        displayPhase: "river",
        stageLabel: "All-in · RIVER",
        statusCaption: "Squeezing the RIVER…",
      },
      {
        at: Math.min(5150, Math.max(4600, durationMs - 450)),
        stage: "river-land",
        visibleBoardCount: 5,
        equityBoardCount: 5,
        displayPhase: "river",
        stageLabel: "All-in · RIVER",
        statusCaption: "River landed!",
        sound: "river-reveal",
      },
    ]
  }

  if (from === "flop") {
    return [
      {
        at: 0,
        stage: "lock",
        visibleBoardCount: 3,
        equityBoardCount: 3,
        displayPhase: "flop",
        stageLabel: "All-in · Run-out",
        statusCaption: "Hole cards up — turning next…",
        sound: "lock",
      },
      {
        at: 650,
        stage: "turn-hover",
        visibleBoardCount: 4,
        equityBoardCount: 3,
        displayPhase: "turn",
        stageLabel: "All-in · Turn",
        statusCaption: "Turning the 4th card…",
      },
      {
        at: 980,
        stage: "turn",
        visibleBoardCount: 4,
        equityBoardCount: 4,
        displayPhase: "turn",
        stageLabel: "All-in · Turn",
        statusCaption: "Turn revealed — one card to come…",
        sound: "turn-snap",
      },
      {
        at: 1750,
        stage: "river-ready",
        visibleBoardCount: 5,
        equityBoardCount: 4,
        displayPhase: "river",
        stageLabel: "All-in · RIVER",
        statusCaption: "Squeezing the RIVER…",
        sound: "river-tension",
      },
      {
        at: 2050,
        stage: "river-peel",
        visibleBoardCount: 5,
        equityBoardCount: 4,
        displayPhase: "river",
        stageLabel: "All-in · RIVER",
        statusCaption: "Squeezing the RIVER…",
      },
      {
        at: Math.min(3500, Math.max(3100, durationMs - 400)),
        stage: "river-land",
        visibleBoardCount: 5,
        equityBoardCount: 5,
        displayPhase: "river",
        stageLabel: "All-in · RIVER",
        statusCaption: "River landed!",
        sound: "river-reveal",
      },
    ]
  }

  // from === "turn"
  return [
    {
      at: 0,
      stage: "lock",
      visibleBoardCount: 4,
      equityBoardCount: 4,
      displayPhase: "turn",
      stageLabel: "All-in · Run-out",
      statusCaption: "Hole cards up — one card to come…",
      sound: "lock",
    },
    {
      at: 450,
      stage: "river-ready",
      visibleBoardCount: 5,
      equityBoardCount: 4,
      displayPhase: "river",
      stageLabel: "All-in · RIVER",
      statusCaption: "Squeezing the RIVER…",
      sound: "river-tension",
    },
    {
      at: 720,
      stage: "river-peel",
      visibleBoardCount: 5,
      equityBoardCount: 4,
      displayPhase: "river",
      stageLabel: "All-in · RIVER",
      statusCaption: "Squeezing the RIVER…",
    },
    {
      at: Math.min(2200, Math.max(1900, durationMs - 400)),
      stage: "river-land",
      visibleBoardCount: 5,
      equityBoardCount: 5,
      displayPhase: "river",
      stageLabel: "All-in · RIVER",
      statusCaption: "River landed!",
      sound: "river-reveal",
    },
  ]
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

interface ActiveStepState {
  key: string
  stepIndex: number | null // null => finished
}

function initialStepIndex(steps: TimelineStep[], elapsedMs: number, durationMs: number): number | null {
  if (elapsedMs >= durationMs || prefersReducedMotion()) return null
  let index = 0
  for (let i = 0; i < steps.length; i++) {
    if (steps[i].at <= elapsedMs) index = i
  }
  return index
}

export function useRunout(game: GameView | null, playerId?: string): RunoutPresentation {
  const runout = game?.runout ?? null
  const runoutKey = runout && game && game.result?.showdown && game.board.length === 5
    ? `${game.id}:${game.hand}:${runout.startedAt}:${runout.from}`
    : null

  const steps = useMemo(
    () => (runout ? buildTimeline(runout.from, runout.durationMs) : []),
    [runout?.from, runout?.durationMs],
  )

  const [stepState, setStepState] = useState<ActiveStepState>(() => {
    if (!runoutKey || !runout || !game) return { key: "", stepIndex: null }
    const elapsed = Math.max(0, game.serverTime - runout.startedAt)
    return { key: runoutKey, stepIndex: initialStepIndex(steps, elapsed, runout.durationMs) }
  })

  // Synchronously derive initial step when runoutKey changes so the first painted frame never spoils the result!
  const currentStepIndex = useMemo(() => {
    if (!runoutKey || !runout || !game) return null
    if (stepState.key === runoutKey) return stepState.stepIndex
    const elapsed = Math.max(0, game.serverTime - runout.startedAt)
    return initialStepIndex(steps, elapsed, runout.durationMs)
  }, [runoutKey, runout, game, stepState, steps])

  const heroWon = Boolean(
    playerId && game?.result?.awards.some((award) => award.playerId === playerId && award.chips > 0),
  )

  useEffect(() => {
    if (!runoutKey || !runout || !game) {
      setStepState({ key: "", stepIndex: null })
      return
    }
    const elapsed = Math.max(0, game.serverTime - runout.startedAt)
    const startIdx = initialStepIndex(steps, elapsed, runout.durationMs)
    setStepState({ key: runoutKey, stepIndex: startIdx })
    if (startIdx === null) return

    const timers: ReturnType<typeof setTimeout>[] = []
    let stopTension: (() => void) | null = null

    const triggerSound = (sound: TimelineStep["sound"], remainingTensionMs?: number) => {
      if (!sound) return
      if (sound === "lock") {
        playAllInLock()
      } else if (sound === "flop") {
        playCardDeal(0)
        timers.push(setTimeout(() => playCardDeal(1), 95))
        timers.push(setTimeout(() => playCardDeal(2), 190))
      } else if (sound === "turn-snap") {
        playTurnSnap()
      } else if (sound === "river-tension") {
        stopTension?.()
        stopTension = playRiverTension(remainingTensionMs ?? 1500)
      } else if (sound === "river-reveal") {
        stopTension?.()
        stopTension = null
        playRiverReveal()
      }
    }

    // Play cue for the initial step if we're right near its start
    const initial = steps[startIdx]
    if (elapsed - initial.at < 350) {
      const nextStep = steps[startIdx + 2]
      const tensionMs = initial.sound === "river-tension" && nextStep
        ? Math.max(500, nextStep.at - elapsed)
        : undefined
      triggerSound(initial.sound, tensionMs)
    }

    for (let i = startIdx + 1; i < steps.length; i++) {
      const step = steps[i]
      const delay = Math.max(0, step.at - elapsed)
      timers.push(setTimeout(() => {
        setStepState({ key: runoutKey, stepIndex: i })
        const landStep = steps.find((candidate) => candidate.stage === "river-land")
        const tensionMs = step.sound === "river-tension" && landStep
          ? Math.max(500, landStep.at - step.at)
          : undefined
        triggerSound(step.sound, tensionMs)
      }, delay))
    }

    const finishDelay = Math.max(0, runout.durationMs - elapsed)
    timers.push(setTimeout(() => {
      stopTension?.()
      stopTension = null
      setStepState({ key: runoutKey, stepIndex: null })
      playShowdownWin(heroWon)
    }, finishDelay))

    return () => {
      timers.forEach(clearTimeout)
      stopTension?.()
    }
    // Intentionally keyed by runoutKey (one hand's run-out), not polling version ticks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runoutKey])

  // Precompute equity tables per street once per run-out hand (fast: <2ms total)
  const equityByBoardLen = useMemo(() => {
    if (!runoutKey || !game || !runout) return null
    const contenders = game.players
      .filter((player) => !player.folded && player.cards.length === 2)
      .map((player) => ({ id: player.id, cards: player.cards }))
    if (contenders.length < 2) return null

    const cache = new Map<number, Map<string, PlayerEquity>>()
    const boardCounts = runout.from === "preflop"
      ? [0, 3, 4, 5]
      : runout.from === "flop"
        ? [3, 4, 5]
        : [4, 5]

    for (const count of boardCounts) {
      const entries = computeAllInEquity(contenders, game.board.slice(0, count))
      cache.set(count, new Map(entries.map((entry) => [entry.playerId, entry])))
    }
    return cache
  }, [runoutKey, game?.board, game?.players, runout?.from])

  const active = currentStepIndex !== null
  const activeStep = active ? steps[currentStepIndex] : null
  const revealResult = !active

  const winningCards = useMemo(() => {
    if (!game?.result?.showdown || !revealResult || game.board.length !== 5) return null
    const highlighted = new Set<Card>()
    for (const award of game.result.awards) {
      if (award.chips <= 0) continue
      const winner = game.players.find((player) => player.id === award.playerId)
      if (!winner || winner.cards.length !== 2) continue
      const evaluated = evaluate([...game.board, ...winner.cards])
      for (const card of evaluated.cards) highlighted.add(card)
    }
    return highlighted.size > 0 ? highlighted : null
  }, [game?.result, game?.board, game?.players, revealResult])

  if (!game) {
    return {
      active: false,
      stage: "idle",
      from: null,
      visibleBoardCount: 0,
      revealResult: true,
      displayPhase: "preflop",
      stageLabel: null,
      statusCaption: null,
      equities: null,
      winningCards: null,
    }
  }

  return {
    active,
    stage: activeStep?.stage ?? "idle",
    from: runout?.from ?? null,
    visibleBoardCount: activeStep ? activeStep.visibleBoardCount : game.board.length,
    revealResult,
    displayPhase: activeStep ? activeStep.displayPhase : game.phase,
    stageLabel: activeStep?.stageLabel ?? null,
    statusCaption: activeStep?.statusCaption ?? null,
    equities: activeStep && equityByBoardLen ? (equityByBoardLen.get(activeStep.equityBoardCount) ?? null) : null,
    winningCards,
  }
}
