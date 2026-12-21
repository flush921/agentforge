import { useLayoutEffect, useRef } from 'react'
import { liquidBody, limit, type Bounds } from './liquid'
import { prepareSound, chime, rub, endRub } from './glass-audio'

type Style = 'main' | 'showcase' | 'journey' | 'segment' | 'camera' | 'jury'
const corners: Record<Style, number> = {
  main: 40,
  showcase: 40,
  journey: 14,
  segment: 12,
  camera: 8,
  jury: 13,
}
type Cell = Bounds & { button: HTMLElement; index: number; inks: Ink[] }
type Ink = { node: HTMLElement | SVGElement; left: number; y: number; w: number; icon: boolean }

// A lens can stop half-way over a word. Paint the part it actually covers in
// the contrasting ink. These are the original labels, not additional copies.
function readInk(button: HTMLElement, track: { left: number; top: number }): Ink[] {
  return Array.from(
    button.querySelectorAll<HTMLElement | SVGElement>(
      '.lens-word,.journey-copy b,.journey-copy small,.journey-icon,:scope > svg.lucide',
    ),
    (node) => {
      const r = node.getBoundingClientRect()
      return {
        node,
        left: r.left - track.left,
        y: r.top - track.top + r.height / 2,
        w: r.width,
        icon: node.matches('.journey-icon,svg'),
      }
    },
  ).filter((x) => x.w > 0)
}
function illuminate(ink: Ink, box: Bounds, wet: boolean, radius: number) {
  const { node, left, y, w, icon } = ink
  const dy = Math.abs(box.y - y)
  const r = Math.min(radius, box.h / 2, box.w / 2)
  const d = limit(dy - box.h / 2 + r, 0, r)
  const span = dy >= box.h / 2 ? 0 : Math.max(0, box.w / 2 - r + Math.sqrt(r * r - d * d) - 0.6)
  const from = Math.round(limit(box.x - span - left, 0, w))
  const to = Math.round(limit(box.x + span - left, 0, w))
  if (icon) {
    const covered = from <= w / 2 && to > w / 2
    if (node.hasAttribute('data-lit') !== covered) node.toggleAttribute('data-lit', covered)
    return
  }
  if (wet ? from === 0 && to === Math.round(w) : from === to) {
    if (node.hasAttribute('data-split')) {
      node.removeAttribute('data-split')
      node.style.removeProperty('--lit-start')
      node.style.removeProperty('--lit-end')
    }
    return
  }
  if (!node.hasAttribute('data-split')) node.setAttribute('data-split', '')
  node.style.setProperty('--lit-start', from + 'px')
  node.style.setProperty('--lit-end', to + 'px')
}
type Grip = {
  id: number
  x: number
  y: number
  px: number
  py: number
  time: number
  offset: number
  start: Cell
  over: Cell
  moved: boolean
  events: AbortController
}
const itemSelector = ':scope > a,:scope > button[aria-pressed]'
const chosen = (cell: Cell) =>
  cell.button.matches('[aria-pressed="true"],[aria-current]:not([aria-current="false"])')
const enabled = (cell: Cell) => !cell.button.matches(':disabled,[aria-disabled="true"]')

function attach(node: HTMLSpanElement, style: Style) {
  const track = node.parentElement!
  const events = new AbortController()
  const { signal } = events
  let cells: Cell[] = []
  let active: Cell | undefined
  let grip: Grip | undefined
  let blockClick = false
  let committing = false
  let reconcile = 0
  const bounds = { left: 0, top: 0, width: 0, height: 0 }
  const body = liquidBody(node, corners[style], bounds, (box) => {
    // Derive foreground contrast from the visible lens, not the route. On a
    // long jump even the labels between the origin and destination stay legible.
    for (const cell of cells) {
      const over = Math.abs(box.x - cell.x) < box.w * 0.5 && Math.abs(box.y - cell.y) < box.h * 0.5
      if (cell.button.hasAttribute('data-wet') !== over)
        cell.button.toggleAttribute('data-wet', over)
      for (const ink of cell.inks) illuminate(ink, box, over, corners[style])
    }
  })

  function measure() {
    const { clientWidth, clientHeight } = track
    if (!clientWidth || !clientHeight) return
    const buttons = Array.from(track.querySelectorAll<HTMLElement>(itemSelector))
    if (!buttons.length) return
    const inset = style === 'main' && matchMedia('(max-width:740px)').matches ? 5 : 0
    const contrast = style === 'journey' || style === 'showcase' || style === 'camera'
    const rect = contrast ? track.getBoundingClientRect() : undefined
    const area = rect
      ? { left: rect.left + track.clientLeft, top: rect.top + track.clientTop }
      : undefined
    const next = buttons.map((button, index) => {
      const w = button.offsetWidth,
        h = button.offsetHeight
      return {
        button,
        index,
        inks: area ? readInk(button, area) : [],
        x: button.offsetLeft + w / 2,
        y: button.offsetTop + h / 2,
        w: w - inset * 2,
        h: h - inset * 2,
      }
    })
    const destination = next.find(chosen)
    if (!destination || destination.w <= 0 || destination.h <= 0) {
      delete track.dataset.liquid
      active = undefined
      cells = []
      return
    }
    const reflow =
      !active ||
      Math.abs(bounds.width - clientWidth) > 4 ||
      Math.abs(bounds.height - clientHeight) > 4 ||
      next.length !== cells.length
    const changed = active?.button !== destination.button
    bounds.width = clientWidth
    bounds.height = clientHeight
    if (grip && (changed || reflow)) finish(undefined, true)
    cells = next
    active = destination
    if (grip?.moved) return
    body.to(destination, reflow)
    if (changed && !reflow) body.arrive()
    track.dataset.liquid = style
  }
  const observer = new ResizeObserver(measure)
  // Anchors retain their href, native click, keyboard and new-tab behavior.
  const item = (target: EventTarget | null) =>
    target instanceof Element
      ? cells.find((c) => c.button.contains(target) && enabled(c))
      : undefined
  const hit = (x: number, y: number, initial: Cell) => {
    let index = initial
    let best = Infinity
    for (const cell of cells) {
      if (!enabled(cell)) continue
      const d = (x - cell.x) ** 2 + (y - cell.y) ** 2
      if (d < best) {
        best = d
        index = cell
      }
    }
    return index
  }
  function move(e: PointerEvent) {
    const g = grip
    if (!g || g.id !== e.pointerId) return
    const dx = e.clientX - g.x,
      dy = e.clientY - g.y
    if (!g.moved) {
      if (Math.hypot(dx, dy) < 6) return
      if (e.pointerType === 'touch' && Math.abs(dy) > Math.abs(dx) * 1.25) {
        finish(e, true)
        return
      }
      g.moved = true
      try {
        track.setPointerCapture(e.pointerId)
      } catch {
        finish(e, true)
        return
      }
      track.setAttribute('data-sliding', '')
      body.press(true, true)
      chime('pick')
    }
    if (e.cancelable) e.preventDefault()
    const localX = e.clientX - bounds.left - g.offset,
      localY = e.clientY - bounds.top
    const next = hit(localX, localY, g.start)
    const row = cells.filter((c) => Math.abs(c.y - next.y) < 3)
    const first = row[0]!,
      last = row[row.length - 1]!
    const x = limit(localX, first.x, last.x)
    // Magnetic response near a detent, with a little give perpendicular to it.
    const distance = x - next.x
    const pull = 0.18 * Math.max(0, 1 - Math.abs(distance) / (next.w * 0.46)) ** 2
    const multiRow = row.length !== cells.length
    const y = multiRow
      ? limit(localY, cells[0]!.y, cells.at(-1)!.y)
      : next.y + limit(dy * 0.17, -4, 4)
    body.to({ ...next, x: x - distance * pull, y })
    if (g.over.button !== next.button) chime('step', next.index)
    g.over = next
    const speed =
      (Math.hypot(e.clientX - g.px, e.clientY - g.py) * 1000) / Math.max(6, e.timeStamp - g.time)
    rub(speed)
    g.px = e.clientX
    g.py = e.clientY
    g.time = e.timeStamp
  }
  // A destination may ask for confirmation or open a dialog instead of
  // changing selection. In that case follow the actual, accessible value.
  function confirmSelection(cell: Cell) {
    window.clearTimeout(reconcile)
    reconcile = window.setTimeout(() => {
      if (!grip && !chosen(cell)) measure()
    }, 340)
  }
  function commit(cell: Cell) {
    if (!enabled(cell) || !cell.button.isConnected) return
    confirmSelection(cell)
    committing = true
    try {
      cell.button.focus({ preventScroll: true })
      cell.button.click()
    } finally {
      committing = false
    }
  }
  function finish(e?: PointerEvent, cancel = false) {
    const g = grip
    if (!g || (e && e.pointerId !== g.id)) return
    if (g.moved && !cancel && e && (e.clientX !== g.px || e.clientY !== g.py)) move(e)
    grip = undefined
    g.events.abort()
    if (track.hasPointerCapture(g.id)) track.releasePointerCapture(g.id)
    track.removeAttribute('data-sliding')
    g.start.button.removeAttribute('data-holding')
    body.press(false)
    if (cancel || g.moved) blockClick = true
    if (!g.moved) return
    endRub()
    const outside =
      !e ||
      e.clientX < bounds.left - 65 ||
      e.clientX > bounds.left + bounds.width + 65 ||
      e.clientY < bounds.top - 48 ||
      e.clientY > bounds.top + bounds.height + 48
    const accept = !cancel && !outside && enabled(g.over) && g.over.button !== active?.button
    if (active) body.to(accept ? g.over : active)
    if (cancel) return
    chime(accept ? 'seat' : 'return', g.over.index)
    if (accept) commit(g.over)
  }
  function down(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0 || grip) return
    // Only suppress the native click paired with the drag. The next press,
    // even an immediate tap on pause or a modified link, is always independent.
    blockClick = false
    if (!active || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
    const start = item(e.target)
    if (!start) return
    window.clearTimeout(reconcile)
    const rect = track.getBoundingClientRect()
    bounds.left = rect.left + track.clientLeft
    bounds.top = rect.top + track.clientTop
    const capture = new AbortController()
    grip = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      px: e.clientX,
      py: e.clientY,
      time: e.timeStamp,
      offset:
        start === active
          ? limit(e.clientX - bounds.left - start.x, -start.w * 0.25, start.w * 0.25)
          : 0,
      start,
      over: start,
      moved: false,
      events: capture,
    }
    prepareSound()
    start.button.setAttribute('data-holding', '')
    body.press(true)
    const opts = { signal: capture.signal, capture: true }
    window.addEventListener('pointermove', move, { ...opts, passive: false })
    window.addEventListener('pointerup', (e) => finish(e), opts)
    window.addEventListener('pointercancel', (e) => finish(e, true), opts)
    // Capturing blur also catches the previously focused link losing focus
    // on pointerdown. Only leaving the window should cancel this press.
    window.addEventListener('blur', () => finish(undefined, true), { signal: capture.signal })
    track.addEventListener(
      'lostpointercapture',
      (e) => {
        if (e.target === track) finish(e, true)
      },
      opts,
    )
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) finish(undefined, true)
      },
      opts,
    )
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape') finish(undefined, true)
      },
      opts,
    )
  }
  function click(e: MouseEvent) {
    if (committing) return
    if (blockClick && (e.detail || (e instanceof PointerEvent && e.pointerType))) {
      e.preventDefault()
      e.stopImmediatePropagation()
      blockClick = false
      return
    }
    const dest = item(e.target)
    if (!dest || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return
    confirmSelection(dest)
    if (dest.button !== active?.button) body.to(dest)
    else body.arrive()
    chime('seat', dest.index)
  }
  function key(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || grip) return
    if (!['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return
    const cell = item(e.target)
    if (!cell) return
    const valid = cells.filter(enabled)
    let dest: Cell | undefined
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      // The six steps wrap into two rows on narrow screens.
      const direction = e.key === 'ArrowUp' ? -1 : 1
      const other = valid.filter((c) => (c.y - cell.y) * direction > 3)
      dest = other.sort((a, b) => Math.abs(a.x - cell.x) - Math.abs(b.x - cell.x))[0]
    } else {
      const k = valid.indexOf(cell) + (e.key === 'ArrowRight' ? 1 : -1)
      dest =
        e.key === 'Home'
          ? valid[0]
          : e.key === 'End'
            ? valid.at(-1)
            : valid[(k + valid.length) % valid.length]
    }
    if (!dest) return
    e.preventDefault()
    if (dest.button === active?.button) {
      dest.button.focus({ preventScroll: true })
      return
    }
    chime('seat', dest.index)
    body.to(dest)
    commit(dest)
  }
  track.addEventListener('pointerdown', down, { signal })
  track.addEventListener('click', click, { capture: true, signal })
  track.addEventListener('keydown', key, { signal })
  track.addEventListener(
    'dragstart',
    (e) => {
      if (item(e.target)) e.preventDefault()
    },
    { signal },
  )
  const refresh = () => {
    observer.disconnect()
    observer.observe(track)
    track.querySelectorAll(itemSelector).forEach((button) => observer.observe(button))
    measure()
  }
  track.dataset.rail = style
  refresh()
  return {
    refresh,
    dispose() {
      events.abort()
      window.clearTimeout(reconcile)
      finish(undefined, true)
      observer.disconnect()
      body.dispose()
      delete track.dataset.liquid
      delete track.dataset.rail
      for (const c of cells) {
        c.button.removeAttribute('data-wet')
        for (const { node } of c.inks) {
          node.removeAttribute('data-lit')
          node.removeAttribute('data-split')
          node.style.removeProperty('--lit-start')
          node.style.removeProperty('--lit-end')
        }
      }
    },
  }
}

// Place this after the controls. It is a non-interactive sibling, never a
// wrapping button, and lasts across selection changes and interrupted springs.
export function LiquidRail({ value, variant = 'segment' }: { value: string; variant?: Style }) {
  const marker = useRef<HTMLSpanElement>(null)
  const runtime = useRef<ReturnType<typeof attach> | null>(null)
  useLayoutEffect(() => {
    if (typeof ResizeObserver === 'undefined' || !marker.current || !window.PointerEvent) return
    const control = attach(marker.current, variant)
    runtime.current = control
    return () => {
      control.dispose()
      runtime.current = null
    }
  }, [variant])
  useLayoutEffect(() => {
    runtime.current?.refresh()
  }, [value])
  return (
    <span className="liquid-drop" ref={marker} aria-hidden="true">
      <i className="lens-fill" />
      <svg focusable="false" width="100%" height="100%" fill="none">
        <path className="lens-edge" />
        <path className="lens-shine" pathLength="100" />
        <path className="lens-beam" pathLength="100" />
      </svg>
    </span>
  )
}
