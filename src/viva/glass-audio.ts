// Subtle per-gesture feedback. No audio assets or audio context are loaded
// during playback of the automated tour. The preview sound follows user input.
const key = 'wb:glass-sound'
const listeners = new Set<() => void>()
let enabled: boolean | undefined
let context: AudioContext | undefined
let master: GainNode | undefined
let grain: AudioBuffer | undefined
let revision = 0
let lastTick = -Infinity
let lastCue = -Infinity
let live: { noise: AudioBufferSourceNode; filter: BiquadFilterNode; level: GainNode } | undefined
type Cue = 'pick' | 'step' | 'seat' | 'tap' | 'on' | 'return'

export function soundEnabled() {
  if (enabled === undefined) {
    try {
      enabled = localStorage.getItem(key) !== 'off'
    } catch {
      enabled = true
    }
  }
  return enabled
}
export function subscribeSound(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
function allowed() {
  return (
    soundEnabled() &&
    !document.hidden &&
    !document.querySelector('[data-quiet-recording],.voice-box .recording')
  )
}
function wake() {
  if (!allowed()) return
  try {
    if (!context || context.state === 'closed') {
      const engine = new AudioContext({ latencyHint: 'interactive' })
      const bus = engine.createGain()
      bus.gain.value = 0.34
      bus.connect(engine.destination)
      context = engine
      master = bus
    }
    if (context.state === 'suspended') void context.resume().catch(() => {})
    return context
  } catch {
    return
  }
}

// Unlock on pointer down, but make no sound if a touch becomes a page scroll.
export function prepareSound() {
  wake()
}

// Two short partials give the landing a more rounded, porcelain sound. The
// click while crossing a divider is intentionally much quieter and shorter.
const voices: Record<Cue, readonly [number, number, number, number]> = {
  pick: [292, 458, 0.079, 0.106],
  step: [1012, 781, 0.038, 0.058],
  seat: [757, 533, 0.142, 0.145],
  tap: [454, 336, 0.079, 0.103],
  on: [465, 756, 0.165, 0.129],
  return: [452, 246, 0.098, 0.081],
}
export function chime(cue: Cue, position = 0) {
  const now = performance.now()
  if ((cue === 'step' && now - lastTick < 70) || (cue !== 'step' && now - lastCue < 34)) return
  const engine = wake(),
    bus = master
  if (!engine || !bus) return
  if (cue === 'step') lastTick = now
  else lastCue = now
  const stamp = revision
  const play = () => {
    if (
      stamp !== revision ||
      engine.state !== 'running' ||
      performance.now() - now > 165 ||
      !allowed()
    )
      return
    const [first, last, length, volume] = voices[cue]
    const pitch = Math.pow(2, Math.min(position, 5) / 24)
    const at = engine.currentTime
    for (const n of cue === 'step' ? [1] : [1, 1.94]) {
      const wave = engine.createOscillator(),
        envelope = engine.createGain()
      const start = at + (n === 1 ? 0 : 0.003),
        end = start + length * (n === 1 ? 1 : 0.68)
      wave.type = 'sine'
      wave.frequency.setValueAtTime(first * n * pitch, start)
      wave.frequency.exponentialRampToValueAtTime(last * n * pitch, end)
      envelope.gain.setValueAtTime(0, start)
      envelope.gain.linearRampToValueAtTime(volume * (n === 1 ? 1 : 0.19), start + 0.004)
      envelope.gain.exponentialRampToValueAtTime(0.00005, end)
      wave.connect(envelope).connect(bus)
      wave.onended = () => {
        wave.disconnect()
        envelope.disconnect()
      }
      wave.start(start)
      wave.stop(end + 0.003)
    }
  }
  try {
    if (engine.state === 'running') play()
    else
      void engine
        .resume()
        .then(play)
        .catch(() => {})
  } catch {
    /* Controls remain operable if the host blocks audio. */
  }
}

export function rub(speed: number) {
  if (!allowed() || !context || !master || context.state !== 'running') return
  const ctx = context
  try {
    if (!live) {
      if (!grain) {
        grain = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
        const channel = grain.getChannelData(0)
        for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1
      }
      const noise = ctx.createBufferSource(),
        filter = ctx.createBiquadFilter(),
        level = ctx.createGain()
      noise.buffer = grain
      noise.loop = true
      filter.type = 'bandpass'
      filter.Q.value = 1.7
      level.gain.value = 0
      noise.connect(filter).connect(level).connect(master)
      noise.onended = () => {
        noise.disconnect()
        filter.disconnect()
        level.disconnect()
      }
      noise.start()
      live = { noise, filter, level }
    }
    const energy = Math.min(1, Math.max(0, (speed - 24) / 1060))
    const now = ctx.currentTime
    live.filter.frequency.setTargetAtTime(550 + 1200 * energy, now, 0.027)
    const a = live.level.gain
    a.cancelScheduledValues(now)
    a.setTargetAtTime(0.071 * Math.sqrt(energy), now, 0.017)
    // The sound dies away even if no more pointer events arrive.
    a.setTargetAtTime(0, now + 0.042, 0.024)
  } catch {
    endRub()
  }
}
export function endRub() {
  if (!live || !context) return
  const { level, noise } = live
  live = undefined
  const at = context.currentTime
  level.gain.cancelScheduledValues(at)
  level.gain.setTargetAtTime(0, at, 0.011)
  noise.stop(at + 0.065)
}
export function quiet() {
  revision++
  endRub()
  if (master && context) {
    const now = context.currentTime
    master.gain.cancelScheduledValues(now)
    master.gain.setTargetAtTime(0, now, 0.006)
  }
}
export function restore() {
  if (master && context && allowed()) master.gain.setTargetAtTime(0.34, context.currentTime, 0.01)
}
export function setSound(next: boolean) {
  enabled = next
  try {
    localStorage.setItem(key, next ? 'on' : 'off')
  } catch {
    /* private browsing */
  }
  if (next) {
    restore()
    chime('on')
  } else quiet()
  listeners.forEach((fn) => fn())
}
export function closeSound() {
  quiet()
  if (context) void context.close().catch(() => {})
  context = undefined
  master = undefined
  grain = undefined
}
