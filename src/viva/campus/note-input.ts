import { clamp, createMotion, framing, labelWidth, shortLabel, type Point } from './note-motion'
import { nodeKinds, type Network } from './note-network'

type View = Point & { k: number }
type Press = {
  id: number
  index: number
  start: Point
  offset: Point
  moved: boolean
  at: number
  vx: number
  vy: number
}
type Hover = { kind: 'node' | 'edge'; id: number }
type Bounds = { l: number; t: number; r: number; b: number }
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const overlaps = (a: Bounds, b: Bounds) => a.l < b.r && a.t < b.b && a.r > b.l && a.b > b.t
const same = (a: View, b: View) =>
  Math.abs(a.x - b.x) + Math.abs(a.y - b.y) < 0.2 && Math.abs(a.k - b.k) < 0.001

// The pointer, springs and camera all update the same SVG elements. Only a
// deliberate selection reaches React. No state writes are made on animation ticks.
export function bindMap(
  host: HTMLElement,
  graph: Network,
  initial: number,
  select: (i: number) => void,
  open: (i: number) => void,
) {
  const events = new AbortController()
  const { signal } = events
  const svg = host.querySelector<SVGSVGElement>('svg.nm-field')!
  const tip = host.querySelector<HTMLElement>('.nm-tip')!
  const ratio = host.querySelector<HTMLElement>('.nm-ratio')!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const dots = Array.from(svg.querySelectorAll<SVGGElement>('g[data-vertex]'), (el) => ({
    el,
    label: el.querySelector<SVGGElement>('.nm-caption')!,
    line: el.querySelector<SVGTextElement>('text')!,
    plate: el.querySelector<SVGRectElement>('rect')!,
    width: 0,
  }))
  const links = Array.from(svg.querySelectorAll<SVGPathElement>('path[data-bond]'))
  let width = Math.max(1, svg.clientWidth),
    height = Math.max(1, svg.clientHeight)
  let motion = createMotion(graph, width / height)
  let camera = framing(motion.points, width, height)
  let base = camera.k
  let target: View | undefined
  let hot: Hover | undefined,
    active = initial
  let press: Press | undefined
  let pinch: { distance: number; center: Point; scale: number } | undefined
  const contacts = new Map<number, Point>()
  let frame = 0,
    previous = 0,
    idle = 0,
    remaining = 0,
    energy = 0,
    moving = false
  let lastTap = { index: -1, at: 0 }
  let labelPreset = 0
  let occupied: Bounds[] = []
  const toWorld = (p: Point) => ({
    x: (p.x - width / 2) / camera.k + camera.x,
    y: (p.y - height / 2) / camera.k + camera.y,
  })
  function project(p: Point) {
    return {
      x: width / 2 + (p.x - camera.x) * camera.k,
      y: height / 2 + (p.y - camera.y) * camera.k,
    }
  }
  function place(w: Point, p: Point, k: number): View {
    return { x: w.x - (p.x - width / 2) / k, y: w.y - (p.y - height / 2) / k, k }
  }
  function textSize() {
    const limit = width < 475 && camera.k < 1 ? 7 : camera.k > 1.35 ? 17 : 12
    if (labelPreset === limit) return
    labelPreset = limit
    for (const [i, dot] of dots.entries()) {
      const v = graph.vertices[i]!
      const title = shortLabel(v.title, limit)
      dot.line.textContent = title
      dot.width = labelWidth(title) + 4
      dot.plate.setAttribute('width', String(dot.width))
      dot.plate.setAttribute('x', String(-dot.width / 2))
    }
  }
  // Keep text upright and legible even at overview zoom. Prefer a label below
  // its bead, then above or to either side. Prioritize the selected note.
  function paint() {
    textSize()
    const dense = dots.length > 55 && camera.k < 0.56
    // A larger notebook needs smaller beads, while the text still has to
    // be readable at overview scale. Zooming in reveals additional titles.
    const crowded = dots.length >= 32
    const k = crowded
      ? clamp(Math.sqrt(camera.k) * 0.9, dense ? 0.32 : 0.52, 1.36)
      : clamp(Math.sqrt(camera.k), width < 475 ? 0.805 : 0.86, 1.36)
    const caption = Math.max(width < 475 ? 0.81 : 0.88, k)
    const pos = motion.points.map(project)
    const visible = pos.map(({ x, y }) => x > -90 && x < width + 90 && y > -45 && y < height + 45)
    occupied = []
    const labels: number[] = []
    for (const [i, dot] of dots.entries()) {
      const { x, y } = pos[i]!
      if (!visible[i]) {
        dot.el.style.display = 'none'
        continue
      }
      dot.el.style.display = ''
      dot.el.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${k})`)
      const r = (graph.vertices[i]!.radius + (active === i ? 8 : 3)) * k
      occupied.push({ l: x - r, r: x + r, t: y - r, b: y + r })
      labels.push(i)
    }
    for (const [i, link] of graph.bonds.entries()) {
      const a = pos[link.a]!,
        b = pos[link.b]!
      const bend = (i % 2 === 0 ? 1 : -1) * 0.048
      const x = (a.x + b.x) / 2 + (b.y - a.y) * bend
      const y = (a.y + b.y) / 2 - (b.x - a.x) * bend
      links[i]!.setAttribute(
        'd',
        `M${a.x.toFixed(1)} ${a.y.toFixed(1)}Q${x.toFixed(1)} ${y.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`,
      )
    }
    const adjacent = graph.vertices[hot?.kind === 'node' ? hot.id : active]?.adjacent
    const priority = (i: number) => {
      if (hot?.kind === 'node' && hot.id === i) return 6
      if (i === active) return 5
      if (adjacent?.has(i)) return 4
      if (graph.vertices[i]!.kind === 'book') return 3
      return graph.vertices[i]!.page ? 2 : 1
    }
    labels.sort((a, b) => priority(b) - priority(a))
    let shown = 0
    for (const i of labels) {
      const dot = dots[i]!,
        p = pos[i]!
      const major = priority(i) >= 5
      if (!major && dense && k < 0.68) {
        dot.label.style.display = 'none'
        continue
      }
      const half = (dot.width * caption) / 2,
        hh = 11 * caption
      const r = (graph.vertices[i]!.radius + (active === i ? 8 : 3)) * k
      const dy = r + hh + 2,
        dx = r + half + 3
      const places = [
        [0, dy],
        [0, -dy],
        [dx, 0],
        [-dx, 0],
        [half * 0.6, dy],
        [-half * 0.6, dy],
        [half * 0.6, -dy],
        [-half * 0.6, -dy],
      ] as const
      const options = major
        ? ([
            ...places,
            [half, dy],
            [-half, dy],
            [half, -dy],
            [-half, -dy],
            [dx, hh],
            [-dx, hh],
            [dx, -hh],
            [-dx, -hh],
            [0, dy + hh],
            [0, -dy - hh],
          ] as const)
        : places
      let match = false
      if (shown < 100 || major)
        for (const [x, y] of options) {
          const cx = clamp(p.x + x, half + 4, width - half - 4)
          const bounds = { l: cx - half, r: cx + half, t: p.y + y - hh, b: p.y + y + hh }
          if (bounds.t < 2 || bounds.b > height - 2 || Math.abs(cx - p.x - x) > half * 0.92)
            continue
          if (occupied.some((rect) => overlaps(bounds, rect))) continue
          dot.label.setAttribute(
            'transform',
            `translate(${(cx - p.x) / k} ${y / k}) scale(${caption / k})`,
          )
          occupied.push(bounds)
          shown++
          match = true
          break
        }
      dot.label.style.display = match ? '' : 'none'
    }
    const scale = Math.round((camera.k / base) * 100) + '%'
    if (ratio.textContent !== scale) ratio.textContent = scale
  }
  function tick(now: number) {
    frame = 0
    const elapsed = previous ? clamp(now - previous, 4, 48) : 16
    previous = now
    if (moving) {
      energy += elapsed
      while (energy >= 1000 / 60) {
        // Cool down after release. Even a very crowded cluster must go to sleep.
        idle = motion.tick(Math.min(1, remaining / 72)) < 0.045 ? idle + 1 : 0
        energy -= 1000 / 60
        if (--remaining <= 0 || idle > 6) {
          moving = false
          energy = 0
          break
        }
      }
    }
    if (target) {
      const f = reduced.matches ? 1 : 1 - Math.exp(-elapsed / 73)
      camera.x += (target.x - camera.x) * f
      camera.y += (target.y - camera.y) * f
      camera.k += (target.k - camera.k) * f
      if (same(camera, target)) {
        camera = target
        target = undefined
      }
    }
    paint()
    if (moving || target) redraw()
    else previous = 0
  }
  function redraw() {
    if (!frame) frame = requestAnimationFrame(tick)
  }
  function stir() {
    if (reduced.matches) {
      motion.settle(press ? 2 : 32)
      moving = false
    } else {
      idle = 0
      remaining = 150
      moving = true
    }
    redraw()
  }
  function emphasize() {
    const near = new Set<number>()
    const edge = hot?.kind === 'edge' ? graph.bonds[hot.id] : undefined
    const node = hot?.kind === 'node' ? hot.id : active
    if (edge) {
      near.add(edge.a)
      near.add(edge.b)
    } else {
      near.add(node)
      for (const j of graph.vertices[node]!.adjacent.keys()) near.add(j)
    }
    svg.toggleAttribute('data-inspect', !!hot)
    dots.forEach(({ el }, i) => {
      el.toggleAttribute('data-current', active === i)
      el.setAttribute('aria-pressed', String(active === i))
      el.toggleAttribute('data-near', near.has(i))
      el.toggleAttribute('data-hot', !!hot && !edge && node === i)
    })
    links.forEach((el, i) => {
      const b = graph.bonds[i]!
      el.toggleAttribute('data-near', edge ? b === edge : b.a === node || b.b === node)
    })
    redraw()
  }
  function hover(h?: Hover, p?: Point) {
    if (hot?.kind === h?.kind && hot?.id === h?.id) return
    hot = h
    tip.hidden = true
    emphasize()
    if (!h || !p) return
    const node = h.kind === 'node' ? graph.vertices[h.id] : undefined
    const edge = h.kind === 'edge' ? graph.bonds[h.id] : undefined
    if (!node && !edge) return
    tip.querySelector('strong')!.textContent = node
      ? nodeKinds[node.kind] + ' · ' + node.title
      : edge!.reason
    tip.querySelector('span')!.textContent = node
      ? node.description
      : graph.vertices[edge!.a]!.title + '　↔　' + graph.vertices[edge!.b]!.title
    tip.hidden = false
    const w = tip.offsetWidth,
      t = tip.offsetHeight
    // Pick the least obscured space once on entry. Keep the preview steady
    // while the pointer moves between a node and its caption.
    const gap = (node?.radius ?? 0) + 19
    let best = Infinity
    const candidates = [
      [gap, -gap - t],
      [-gap - w, -gap - t],
      [gap, gap],
      [-gap - w, gap],
      [-w / 2, -gap - t],
      [-w / 2, gap + 30],
      [gap, -t / 2],
      [-gap - w, -t / 2],
    ] as const
    for (const [dx, dy] of candidates) {
      const l = clamp(p.x + dx, 6, width - w - 6)
      const top = clamp(p.y + dy, 6, height - t - 6)
      const r = l + w,
        b = top + t
      if (p.x > l - 12 && p.x < r + 12 && p.y > top - 12 && p.y < b + 12) continue
      let cost = 0
      for (const box of occupied) {
        const x = Math.min(r, box.r) - Math.max(l, box.l)
        const y = Math.min(b, box.b) - Math.max(top, box.t)
        if (x > 0 && y > 0) cost += x * y
      }
      if (cost < best) {
        tip.style.left = l + 'px'
        tip.style.top = top + 'px'
        best = cost
        if (!cost) break
      }
    }
    if (!Number.isFinite(best)) tip.hidden = true
  }
  function focus(i: number, center = false) {
    if (!graph.vertices[i]) return
    active = i
    select(i)
    emphasize()
    if (center) {
      const p = motion.points[i]!
      target = { x: p.x, y: p.y, k: Math.max(0.87, camera.k) }
      redraw()
    }
  }
  const limitZoom = (v: number) => clamp(v, Math.max(0.015, base * 0.4), Math.max(2.8, base * 3.5))
  function zoom(factor: number, local?: Point) {
    hover()
    if (local) {
      target = undefined
      camera = place(toWorld(local), local, limitZoom(camera.k * factor))
    } else {
      const v = target ?? camera
      target = { ...v, k: limitZoom(v.k * factor) }
    }
    redraw()
  }
  function fit(animate = true) {
    hover()
    const next = framing(motion.points, width, height)
    base = next.k
    if (animate) target = next
    else {
      camera = next
      target = undefined
    }
    redraw()
  }
  function reset() {
    motion = createMotion(graph, width / height)
    for (const dot of dots) dot.el.removeAttribute('data-pinned')
    fit(false)
    stir()
  }
  function lock(index: number, value: boolean) {
    const p = motion.points[index]
    if (!p) return
    p.locked = value
    dots[index]!.el.toggleAttribute('data-pinned', value)
    if (!value) stir()
  }

  const local = (e: MouseEvent) => {
    const rect = svg.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }
  const element = (target: EventTarget | null) =>
    target instanceof Element ? target.closest<SVGElement>('[data-vertex],[data-bond]') : null
  const center = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
  function release(throwIt: boolean) {
    const g = press
    if (!g) return
    press = undefined
    const p = motion.points[g.index]
    if (p) {
      p.held = false
      if (g.moved && throwIt && !reduced.matches && !p.locked) {
        p.vx = clamp(g.vx * 0.28, -5, 5)
        p.vy = clamp(g.vy * 0.28, -5, 5)
      }
      if (g.moved) stir()
      dots[g.index]!.el.removeAttribute('data-held')
    }
    svg.removeAttribute('data-grabbing')
    hover()
  }
  function down(e: PointerEvent) {
    if (e.button !== 0 || contacts.size >= 2) return
    const p = local(e)
    target = undefined
    svg.setPointerCapture(e.pointerId)
    contacts.set(e.pointerId, p)
    if (contacts.size === 2) {
      release(false)
      const [a, b] = [...contacts.values()]
      pinch = {
        distance: Math.max(1, distance(a!, b!)),
        center: toWorld(center(a!, b!)),
        scale: camera.k,
      }
      lastTap.index = -1
      return
    }
    const el = element(e.target)
    const index = Number(el?.dataset.vertex ?? -1)
    const node = motion.points[index]
    const point = toWorld(p)
    press = {
      id: e.pointerId,
      index,
      start: p,
      offset: node ? { x: point.x - node.x, y: point.y - node.y } : point,
      moved: false,
      at: e.timeStamp,
      vx: 0,
      vy: 0,
    }
    if (node) {
      node.held = true
      dots[index]!.el.setAttribute('data-held', '')
      hover({ kind: 'node', id: index })
    } else hover()
    tip.hidden = true
    svg.setAttribute('data-grabbing', '')
  }
  function move(e: PointerEvent) {
    const p = local(e)
    if (!contacts.has(e.pointerId)) {
      if (contacts.size || e.pointerType === 'touch') return
      const el = element(e.target)
      if (el?.dataset.vertex !== undefined)
        hover({ kind: 'node', id: Number(el.dataset.vertex) }, p)
      else if (el?.dataset.bond !== undefined)
        hover({ kind: 'edge', id: Number(el.dataset.bond) }, p)
      else hover()
      return
    }
    contacts.set(e.pointerId, p)
    if (pinch && contacts.size === 2) {
      const [a, b] = [...contacts.values()]
      camera = place(
        pinch.center,
        center(a!, b!),
        limitZoom((pinch.scale * distance(a!, b!)) / pinch.distance),
      )
      redraw()
      return
    }
    const g = press
    if (!g || e.pointerId !== g.id) return
    if (!g.moved && distance(g.start, p) < (e.pointerType === 'touch' ? 6 : 3)) return
    g.moved = true
    const node = motion.points[g.index]
    if (!node) {
      camera = place(g.offset, p, camera.k)
      redraw()
      return
    }
    // Titles can also be grabbed. Keep the bead itself within reach at the edges.
    const pad = node.radius + 5
    const next = toWorld({
      x: clamp(p.x - g.offset.x * camera.k, pad, width - pad),
      y: clamp(p.y - g.offset.y * camera.k, pad, height - pad),
    })
    const dt = 16 / Math.max(5, e.timeStamp - g.at)
    g.vx = (next.x - node.x) * dt
    g.vy = (next.y - node.y) * dt
    g.at = e.timeStamp
    node.x = next.x
    node.y = next.y
    stir()
  }
  function end(e: PointerEvent) {
    if (!contacts.has(e.pointerId)) return
    const done = e.type === 'pointerup'
    const prev = contacts.get(e.pointerId)!
    if (done && distance(prev, local(e)) > 0.01) move(e)
    contacts.delete(e.pointerId)
    if (pinch) {
      pinch = undefined
      if (contacts.size === 1) {
        const [id, p] = contacts.entries().next().value!
        press = {
          id,
          index: -1,
          offset: toWorld(p),
          start: p,
          moved: true,
          at: e.timeStamp,
          vx: 0,
          vy: 0,
        }
      }
      return
    }
    const g = press
    if (!g || g.id !== e.pointerId) return
    release(done && e.timeStamp - g.at < 80)
    if (done && !g.moved && g.index >= 0) {
      const twice = lastTap.index === g.index && e.timeStamp - lastTap.at < 380
      focus(g.index)
      if (twice) open(g.index)
      lastTap = { index: twice ? -1 : g.index, at: e.timeStamp }
    } else lastTap.index = -1
  }
  function cancel() {
    release(false)
    pinch = undefined
    for (const id of contacts.keys()) if (svg.hasPointerCapture(id)) svg.releasePointerCapture(id)
    contacts.clear()
    lastTap.index = -1
    hover()
  }

  function keyboard(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const el = element(e.target)
    const i = Number(el?.dataset.vertex ?? -1)
    const point = motion.points[i]
    if (e.key === '+' || e.key === '=') zoom(1.24)
    else if (e.key === '-') zoom(1 / 1.24)
    else if (e.key === '0') fit()
    else if (e.key === 'Escape') {
      cancel()
      return
    } else if (point && (e.key === ' ' || e.key === 'Enter')) {
      if (e.key === 'Enter' && active === i) open(i)
      else focus(i)
    } else if (e.key.startsWith('Arrow')) {
      const amount = (e.shiftKey ? 44 : 16) / camera.k
      const dx = (Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')) * amount
      const dy = (Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp')) * amount
      if (point) {
        point.x += dx
        point.y += dy
        focus(i)
        stir()
      } else {
        camera.x -= dx
        camera.y -= dy
        redraw()
      }
    } else return
    e.preventDefault()
    e.stopPropagation()
  }
  svg.addEventListener('pointerdown', down, { signal })
  svg.addEventListener('pointermove', move, { signal })
  svg.addEventListener('pointerup', end, { signal })
  svg.addEventListener('pointercancel', end, { signal })
  svg.addEventListener('lostpointercapture', end, { signal })
  svg.addEventListener(
    'pointerleave',
    () => {
      if (!contacts.size) hover()
    },
    { signal },
  )
  svg.addEventListener('keydown', keyboard, { signal })
  svg.addEventListener(
    'click',
    (e) => {
      // Assistive technologies may activate a button without a pointer sequence.
      if (e.detail) return
      const i = Number(element(e.target)?.dataset.vertex ?? -1)
      if (i >= 0) focus(i)
    },
    { signal },
  )
  svg.addEventListener(
    'focusin',
    (e) => {
      const i = Number(element(e.target)?.dataset.vertex ?? -1)
      const node = motion.points[i]
      if (!node || press) return
      const p = project(node)
      if (p.x < 30 || p.y < 24 || p.x > width - 30 || p.y > height - 36) focus(i, true)
    },
    { signal },
  )
  svg.addEventListener(
    'wheel',
    (e) => {
      if (contacts.size || e.shiftKey) return
      const delta = e.deltaY * (e.deltaMode === 1 ? 14 : e.deltaMode === 2 ? height : 1)
      if (!delta) return
      e.preventDefault()
      zoom(Math.exp(-clamp(delta * (e.ctrlKey ? 0.008 : 0.0019), -0.53, 0.53)), local(e))
    },
    { passive: false, signal },
  )
  window.addEventListener('blur', cancel, { signal })
  const observer = new ResizeObserver(() => {
    const w = svg.clientWidth,
      h = svg.clientHeight
    if (!w || !h || (Math.abs(w - width) < 2 && Math.abs(h - height) < 2)) return
    cancel()
    width = w
    height = h
    if (motion.resize(width / height)) stir()
    fit(false)
  })
  observer.observe(svg)
  emphasize()
  paint()
  stir()
  return {
    fit,
    zoom,
    lock,
    reset,
    focus,
    dispose() {
      events.abort()
      observer.disconnect()
      if (frame) cancelAnimationFrame(frame)
    },
  }
}
