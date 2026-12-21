import { useEffect, useId, useRef } from 'react'
import { chime, prepareSound, quiet, restore, closeSound } from './glass-audio'

// The target boxes and native click handlers stay intact. Only the control
// under the finger yields to pressure. A swipe or a lost focus never clicks.
function touchFeedback() {
  const events = new AbortController()
  const { signal } = events
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const selector =
    '.btn, .tour-nav > button, .turn-gallery button, .seat-set button, .space-go, .showcase-play'
  const animations = new WeakMap<HTMLElement, Animation>()
  let press: { node: HTMLElement; id: number; animation: Animation } | undefined
  function control(e: MouseEvent) {
    if (
      e.button !== 0 ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.shiftKey ||
      !(e.target instanceof Element)
    )
      return
    const button = e.target.closest<HTMLElement>(selector)
    if (
      !button ||
      button.matches(':disabled,[aria-disabled="true"]') ||
      button.closest('.voice-box')
    )
      return
    return button
  }
  function lift(event?: PointerEvent) {
    if (!press || (event && event.pointerId !== press.id)) return
    const { node, animation } = press
    press = undefined
    if (!node.isConnected || !event || event.type === 'pointercancel' || reduced.matches) {
      animation.cancel()
      return
    }
    // Sample the current pose before cancelling, including very quick taps.
    const style = getComputedStyle(node)
    const pose = { scale: style.scale, translate: style.translate }
    animation.cancel()
    const release = node.animate(
      [
        pose,
        { scale: '1.019 1.036', translate: '0 -1px', offset: 0.37 },
        { scale: '.995 .991', translate: '0 .3px', offset: 0.66 },
        { scale: '1 1', translate: '0 0' },
      ],
      { duration: 366, easing: 'cubic-bezier(.23,.6,.44,1)' },
    )
    animations.set(node, release)
  }
  function down(e: PointerEvent) {
    if (!e.isPrimary) return
    lift()
    const node = control(e)
    if (!node) return
    prepareSound()
    if (reduced.matches || !node.animate) return
    const box = node.getBoundingClientRect()
    const dx = Math.max(-1, Math.min(1, ((e.clientX - box.left) / box.width) * 2 - 1))
    const dy = Math.max(-1, Math.min(1, ((e.clientY - box.top) / box.height) * 2 - 1))
    const style = getComputedStyle(node)
    const pose = { scale: style.scale, translate: style.translate }
    animations.get(node)?.cancel()
    const animation = node.animate(
      [
        pose,
        { scale: '.966 .935', translate: `${dx * 2}px ${0.55 + dy * 1.4}px`, offset: 0.7 },
        { scale: '.978 .952', translate: `${dx * 1.5}px ${0.45 + dy}px` },
      ],
      { fill: 'forwards', duration: 186, easing: 'cubic-bezier(.17,.8,.3,1)' },
    )
    animations.set(node, animation)
    press = { node, id: e.pointerId, animation }
  }
  function silence() {
    lift()
    quiet()
  }
  document.addEventListener('pointerdown', down, { signal, capture: true, passive: true })
  window.addEventListener('pointerup', lift, { signal, capture: true })
  window.addEventListener('pointercancel', lift, { signal, capture: true })
  document.addEventListener(
    'click',
    (e) => {
      if (e.isTrusted && control(e)) chime('tap')
    },
    { signal, capture: true },
  )
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) silence()
      else restore()
    },
    { signal },
  )
  window.addEventListener('blur', silence, { signal })
  window.addEventListener('focus', restore, { signal })
  reduced.addEventListener('change', () => lift(), { signal })
  return () => {
    events.abort()
    lift()
    closeSound()
  }
}

// The light stays on the surface, below the text. One passive listener covers
// the controls created by dialogs and route changes, with no React renders.
export function GlassLight() {
  useEffect(touchFeedback, [])
  useEffect(() => {
    const media = matchMedia(
      '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)',
    )
    const selectors =
      '.btn:not(:disabled),.space-go,.seat-set,.gallery-dock,.tour-nav > button,.edit-list button'
    let current: HTMLElement | null = null
    let frame = 0
    let x = 0,
      y = 0
    const clear = () => {
      if (!current) return
      current.style.removeProperty('--glint-x')
      current.style.removeProperty('--glint-y')
      current.style.removeProperty('--glint-turn')
      current = null
      cancelAnimationFrame(frame)
      frame = 0
    }
    const paint = () => {
      frame = 0
      if (!current?.isConnected) {
        clear()
        return
      }
      const box = current.getBoundingClientRect()
      current.style.setProperty('--glint-x', Math.round(x - box.left) + 'px')
      current.style.setProperty('--glint-y', Math.round(y - box.top) + 'px')
      const angle = Math.atan2(x - box.left - box.width / 2, box.top + box.height / 2 - y)
      current.style.setProperty('--glint-turn', angle.toFixed(3) + 'rad')
    }
    const pointer = (e: PointerEvent) => {
      if (!media.matches || e.pointerType === 'touch' || e.buttons) {
        clear()
        return
      }
      const target = e.target instanceof Element ? e.target.closest<HTMLElement>(selectors) : null
      if (target !== current) {
        clear()
        current = target
      }
      if (!current) return
      x = e.clientX
      y = e.clientY
      if (!frame) frame = requestAnimationFrame(paint)
    }
    document.addEventListener('pointermove', pointer, { passive: true })
    document.addEventListener('pointerleave', clear)
    window.addEventListener('blur', clear)
    media.addEventListener('change', clear)
    return () => {
      clear()
      document.removeEventListener('pointermove', pointer)
      document.removeEventListener('pointerleave', clear)
      window.removeEventListener('blur', clear)
      media.removeEventListener('change', clear)
    }
  }, [])
  return null
}

// A small two-channel normal map bends only the lip of the capsule. Flat
// centers stay neutral and all text is painted above the backdrop filter.
function capsule(width: number) {
  const canvas = document.createElement('canvas')
  const r = 26,
    height = r * 2
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const pixels = ctx.createImageData(width, height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = x + 0.5 - Math.min(width - r, Math.max(r, x + 0.5))
      const dy = y + 0.5 - r
      const distance = Math.hypot(dx, dy)
      const edge = 1 - Math.min(1, Math.max(0, r - distance) / 11)
      // A steeper turn close to the perimeter, with zero slope at the flat face.
      const strength = (125 * (1 - Math.cos((edge * Math.PI) / 2))) / Math.max(0.001, distance)
      const index = (y * width + x) * 4
      pixels.data[index] = 128 - dx * strength
      pixels.data[index + 1] = 128 - dy * strength
      pixels.data[index + 2] = 128
      pixels.data[index + 3] = 255
    }
  }
  ctx.putImageData(pixels, 0, 0)
  return canvas.toDataURL()
}

const sizes = [
  ['pill', 184],
  ['dock', 378],
] as const
export function LensFilters() {
  const id = 'wb-lens-' + useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const source = useRef<SVGSVGElement>(null)
  useEffect(() => {
    const surface = source.current?.parentElement
    if (
      !surface ||
      !('SVGFEDisplacementMapElement' in window) ||
      !CSS.supports('backdrop-filter', 'url(#lens) blur(6px)')
    )
      return
    const images = source.current?.querySelectorAll('feImage')
    if (!images) return
    for (const [i, [name, width]] of sizes.entries()) {
      const image = images[i]
      if (!image) continue
      try {
        const map = capsule(width)
        if (!map) continue
        image.setAttribute('href', map)
        surface.style.setProperty(
          '--lens-' + name,
          `blur(2.6px) saturate(155%) url("#${id}-${name}")`,
        )
      } catch {
        // A browser may disable canvas export. The CSS glass remains usable.
      }
    }
    return () => {
      for (const [name] of sizes) surface.style.removeProperty('--lens-' + name)
    }
  }, [id])
  return (
    <svg
      ref={source}
      aria-hidden="true"
      focusable="false"
      width={0}
      height={0}
      style={{ position: 'absolute', pointerEvents: 'none' }}
    >
      <defs>
        {sizes.map(([name]) => (
          <filter
            key={name}
            id={id + '-' + name}
            x="0%"
            y="0%"
            width="100%"
            height="100%"
            colorInterpolationFilters="sRGB"
          >
            <feImage
              x="0%"
              y="0%"
              width="100%"
              height="100%"
              preserveAspectRatio="none"
              result="normal"
            />
            {/* Only the perimeter refracts. Separate the highlights by about
                one pixel at the rim, leaving the actual labels untouched. */}
            <feDisplacementMap
              in="SourceGraphic"
              in2="normal"
              scale={21}
              xChannelSelector="R"
              yChannelSelector="G"
              result="warm"
            />
            <feColorMatrix
              in="warm"
              type="matrix"
              values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
              result="red"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="normal"
              scale={18.5}
              xChannelSelector="R"
              yChannelSelector="G"
              result="mid"
            />
            <feColorMatrix
              in="mid"
              type="matrix"
              values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
              result="green"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="normal"
              scale={16}
              xChannelSelector="R"
              yChannelSelector="G"
              result="cool"
            />
            <feColorMatrix
              in="cool"
              type="matrix"
              values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
              result="blue"
            />
            <feBlend in="red" in2="green" mode="screen" result="rg" />
            <feBlend in="rg" in2="blue" mode="screen" />
          </filter>
        ))}
      </defs>
    </svg>
  )
}
