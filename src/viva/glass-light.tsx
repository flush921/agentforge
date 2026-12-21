import { useEffect, useId, useRef } from 'react'

// The light stays on the surface, below the text. One passive listener covers
// the controls created by dialogs and route changes, with no React renders.
export function GlassLight() {
  useEffect(() => {
    const media = matchMedia(
      '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)',
    )
    const selectors =
      '.btn:not(:disabled),.gallery-dock,.segments button[aria-pressed="true"],.journey > a,.journey > button,.edit-list button,.topbar nav a,.theater .jury button[aria-pressed="true"]'
    let current: HTMLElement | null = null
    let frame = 0
    let x = 0,
      y = 0
    const clear = () => {
      if (!current) return
      current.style.removeProperty('--glint-x')
      current.style.removeProperty('--glint-y')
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
      const strength =
        (123 * Math.max(0, 1 - Math.max(0, r - distance) / 10) ** 1.65) / Math.max(0.001, distance)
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
          `blur(5px) saturate(145%) url("#${id}-${name}")`,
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
            <feDisplacementMap
              in="SourceGraphic"
              in2="normal"
              scale={16}
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        ))}
      </defs>
    </svg>
  )
}
