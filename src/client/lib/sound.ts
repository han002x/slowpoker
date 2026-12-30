import { useEffect, useState } from "react"

const storageKey = "slowpoker.sound"
const changeEvent = "slowpoker:sound-change"

let audioCtx: AudioContext | null = null
let noiseBuffer: AudioBuffer | null = null
let unlockBound = false

function readSoundEnabled(): boolean {
  try {
    return localStorage.getItem(storageKey) !== "off"
  } catch {
    return true
  }
}

export function isSoundEnabled(): boolean {
  return readSoundEnabled()
}

export function setSoundEnabled(enabled: boolean) {
  try {
    localStorage.setItem(storageKey, enabled ? "on" : "off")
  } catch {
    // Allow per-tab toggling even when browser storage is blocked.
  }
  if (enabled) ensureAudioContext()
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(changeEvent, { detail: enabled }))
  }
}

export function useSoundEnabled(): [boolean, () => void] {
  const [enabled, setEnabled] = useState(readSoundEnabled)

  useEffect(() => {
    bindAudioUnlock()
    const onStorage = (event: StorageEvent) => {
      if (event.key === storageKey || event.key === null) setEnabled(readSoundEnabled())
    }
    const onLocal = (event: Event) => {
      const detail = (event as CustomEvent<boolean>).detail
      setEnabled(typeof detail === "boolean" ? detail : readSoundEnabled())
    }
    window.addEventListener("storage", onStorage)
    window.addEventListener(changeEvent, onLocal)
    return () => {
      window.removeEventListener("storage", onStorage)
      window.removeEventListener(changeEvent, onLocal)
    }
  }, [])

  return [
    enabled,
    () => {
      const next = !enabled
      setEnabled(next)
      setSoundEnabled(next)
    },
  ]
}

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === "undefined") return null
  return window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext ?? null
}

function ensureAudioContext(): AudioContext | null {
  const Ctor = getAudioContextConstructor()
  if (!Ctor) return null
  try {
    if (!audioCtx) audioCtx = new Ctor()
    if (audioCtx.state === "suspended") {
      void audioCtx.resume().catch(() => {})
    }
    return audioCtx
  } catch {
    return null
  }
}

function bindAudioUnlock() {
  if (unlockBound || typeof window === "undefined") return
  unlockBound = true
  const unlock = () => {
    if (readSoundEnabled()) ensureAudioContext()
  }
  window.addEventListener("pointerdown", unlock, { passive: true })
  window.addEventListener("keydown", unlock, { passive: true })
}

function activeContext(): AudioContext | null {
  if (!readSoundEnabled()) return null
  const ctx = ensureAudioContext()
  if (!ctx || ctx.state !== "running") return null
  return ctx
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer
  const length = Math.floor(ctx.sampleRate * 0.14)
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const channel = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) {
    channel[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.42))
  }
  noiseBuffer = buffer
  return buffer
}

export function playAllInLock() {
  const ctx = activeContext()
  if (!ctx) return
  const now = ctx.currentTime

  // Soft low felt thump
  const sub = ctx.createOscillator()
  const subGain = ctx.createGain()
  sub.type = "sine"
  sub.frequency.setValueAtTime(92, now)
  sub.frequency.exponentialRampToValueAtTime(48, now + 0.18)
  subGain.gain.setValueAtTime(0.0001, now)
  subGain.gain.linearRampToValueAtTime(0.11, now + 0.015)
  subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22)
  sub.connect(subGain).connect(ctx.destination)
  sub.start(now)
  sub.stop(now + 0.24)

  // Warm chime shimmer
  for (const [freq, delay, peak] of [[440, 0.02, 0.032], [659.25, 0.07, 0.028]] as const) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = "triangle"
    osc.frequency.setValueAtTime(freq, now + delay)
    gain.gain.setValueAtTime(0.0001, now + delay)
    gain.gain.linearRampToValueAtTime(peak, now + delay + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.34)
    osc.connect(gain).connect(ctx.destination)
    osc.start(now + delay)
    osc.stop(now + delay + 0.36)
  }
}

export function playCardDeal(staggerIndex = 0) {
  const ctx = activeContext()
  if (!ctx) return
  const now = ctx.currentTime

  // Filtered noise card-flick
  const noise = ctx.createBufferSource()
  noise.buffer = getNoiseBuffer(ctx)
  const filter = ctx.createBiquadFilter()
  filter.type = "bandpass"
  filter.frequency.setValueAtTime(1450 + staggerIndex * 220, now)
  filter.frequency.exponentialRampToValueAtTime(820, now + 0.07)
  filter.Q.value = 1.6

  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(0.14, now + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085)

  noise.connect(filter).connect(gain).connect(ctx.destination)
  noise.start(now)
  noise.stop(now + 0.095)
}

export function playTurnSnap() {
  const ctx = activeContext()
  if (!ctx) return
  const now = ctx.currentTime
  playCardDeal(2)

  // Subtle woody table tap
  const tap = ctx.createOscillator()
  const gain = ctx.createGain()
  tap.type = "sine"
  tap.frequency.setValueAtTime(175, now)
  tap.frequency.exponentialRampToValueAtTime(72, now + 0.085)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(0.085, now + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1)
  tap.connect(gain).connect(ctx.destination)
  tap.start(now)
  tap.stop(now + 0.11)
}

export function playRiverTension(durationMs = 1500): () => void {
  const ctx = activeContext()
  if (!ctx) return () => {}
  const now = ctx.currentTime
  const dur = Math.max(0.4, durationMs / 1000)

  const osc = ctx.createOscillator()
  const lpf = ctx.createBiquadFilter()
  const gain = ctx.createGain()

  osc.type = "triangle"
  osc.frequency.setValueAtTime(110, now)
  osc.frequency.exponentialRampToValueAtTime(164.81, now + dur)

  lpf.type = "lowpass"
  lpf.frequency.setValueAtTime(240, now)
  lpf.frequency.exponentialRampToValueAtTime(620, now + dur)

  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(0.045, now + dur * 0.72)
  gain.gain.linearRampToValueAtTime(0.06, now + dur * 0.94)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.08)

  osc.connect(lpf).connect(gain).connect(ctx.destination)
  osc.start(now)
  osc.stop(now + dur + 0.1)

  // Two soft rhythmic heartbeat pulses during the river squeeze
  const beats: OscillatorNode[] = []
  for (const offset of [0.2, 0.88]) {
    if (offset >= dur - 0.15) continue
    for (const [subOffset, freq, peak] of [[0, 68, 0.075], [0.16, 58, 0.055]] as const) {
      const thump = ctx.createOscillator()
      const thumpGain = ctx.createGain()
      thump.type = "sine"
      const t0 = now + offset + subOffset
      thump.frequency.setValueAtTime(freq, t0)
      thump.frequency.exponentialRampToValueAtTime(38, t0 + 0.12)
      thumpGain.gain.setValueAtTime(0.0001, t0)
      thumpGain.gain.linearRampToValueAtTime(peak, t0 + 0.015)
      thumpGain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14)
      thump.connect(thumpGain).connect(ctx.destination)
      thump.start(t0)
      thump.stop(t0 + 0.16)
      beats.push(thump)
    }
  }

  return () => {
    try {
      const stopAt = ctx.currentTime + 0.04
      gain.gain.cancelScheduledValues(ctx.currentTime)
      gain.gain.linearRampToValueAtTime(0.0001, stopAt)
      osc.stop(stopAt + 0.02)
      for (const beat of beats) {
        try { beat.stop(stopAt) } catch { /* already stopped */ }
      }
    } catch {
      // Ignore already stopped audio nodes.
    }
  }
}

export function playRiverReveal() {
  const ctx = activeContext()
  if (!ctx) return
  const now = ctx.currentTime

  // Crisp snap + low punch
  playTurnSnap()

  const punch = ctx.createOscillator()
  const punchGain = ctx.createGain()
  punch.type = "sine"
  punch.frequency.setValueAtTime(118, now)
  punch.frequency.exponentialRampToValueAtTime(44, now + 0.19)
  punchGain.gain.setValueAtTime(0.0001, now)
  punchGain.gain.linearRampToValueAtTime(0.14, now + 0.01)
  punchGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22)
  punch.connect(punchGain).connect(ctx.destination)
  punch.start(now)
  punch.stop(now + 0.24)

  // Resonant reveal triad
  for (const [freq, peak] of [[261.63, 0.032], [392.0, 0.036], [523.25, 0.03]] as const) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = "triangle"
    osc.frequency.setValueAtTime(freq, now + 0.01)
    gain.gain.setValueAtTime(0.0001, now + 0.01)
    gain.gain.linearRampToValueAtTime(peak, now + 0.035)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55)
    osc.connect(gain).connect(ctx.destination)
    osc.start(now + 0.01)
    osc.stop(now + 0.58)
  }
}

export function playShowdownWin(isYourWin: boolean) {
  const ctx = activeContext()
  if (!ctx) return
  const now = ctx.currentTime
  const notes = isYourWin
    ? [[523.25, 0], [659.25, 0.08], [783.99, 0.16]] as const
    : [[392.0, 0], [523.25, 0.09]] as const

  for (const [freq, delay] of notes) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = "sine"
    osc.frequency.setValueAtTime(freq, now + delay)
    gain.gain.setValueAtTime(0.0001, now + delay)
    gain.gain.linearRampToValueAtTime(isYourWin ? 0.042 : 0.028, now + delay + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.36)
    osc.connect(gain).connect(ctx.destination)
    osc.start(now + delay)
    osc.stop(now + delay + 0.38)
  }
}
