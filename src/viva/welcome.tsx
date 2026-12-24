import { useEffect, useRef } from 'react'
import { judges } from '@/defense/core'
import { Portrait } from './portrait'
import './welcome.css'

// The seats look at a shared point on the page, each from its own eye line.
// Never inspect a form field. Password shielding is entirely handled by CSS.
export function useGaze() {
  const group = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const host = group.current
    if (!host) return
    const faces = Array.from(host.querySelectorAll<HTMLElement>('[data-gaze]'))
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let point: { x: number; y: number } | undefined
    let frame = 0
    function rest() {
      point = undefined
      cancelAnimationFrame(frame)
      frame = 0
      for (const face of faces)
        for (const prop of ['--look-x', '--look-y', '--lean']) face.style.removeProperty(prop)
    }
    function draw() {
      frame = 0
      const p = point
      if (!p || reduced.matches || document.hidden) return
      const positions = faces.map((face) => face.getBoundingClientRect())
      positions.forEach(({ left, top, width, height, bottom }, i) => {
        if (!width || bottom < 0 || top > window.innerHeight) return
        const dx = p.x - left - width / 2
        const dy = p.y - top - height * (46 / 116)
        const distance = Math.hypot(dx, dy, Math.max(90, width * 1.3))
        const style = faces[i]!.style
        style.setProperty('--look-x', ((3.65 * dx) / distance).toFixed(2) + 'px')
        style.setProperty('--look-y', ((3.35 * dy) / distance).toFixed(2) + 'px')
        style.setProperty('--lean', ((4.2 * dx) / distance).toFixed(2) + 'deg')
      })
    }
    function schedule() {
      if (point && !frame) frame = requestAnimationFrame(draw)
    }
    function move(e: PointerEvent) {
      if (e.pointerType !== 'mouse' || reduced.matches) return
      point = { x: e.clientX, y: e.clientY }
      schedule()
    }
    function leave(e: PointerEvent) {
      if (e.pointerType === 'mouse' && !e.relatedTarget) rest()
    }
    const events = new AbortController()
    const options = { signal: events.signal, passive: true, capture: true }
    window.addEventListener('pointermove', move, options)
    window.addEventListener('pointerout', leave, options)
    window.addEventListener('scroll', schedule, options)
    window.addEventListener('resize', schedule, options)
    window.addEventListener('blur', rest, { signal: events.signal })
    document.addEventListener('visibilitychange', rest, options)
    reduced.addEventListener('change', rest, options)
    return () => {
      events.abort()
      rest()
    }
  }, [])
  return group
}
export function Welcome({ joining }: { joining: boolean }) {
  const gaze = useGaze()
  return (
    <div className="host-welcome" aria-hidden="true">
      <div className="host-figures" ref={gaze}>
        {judges.map((j) => (
          <div key={j.id} data-gaze="">
            <Portrait role={j.id} body shield />
          </div>
        ))}
      </div>
      <div className="host-greeting">
        <span>{joining ? '初次见面' : '欢迎回来'}</span>
        <span>我们都不看</span>
      </div>
    </div>
  )
}
