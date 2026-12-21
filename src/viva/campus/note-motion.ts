import type { Network } from './note-network'

export type Point = { x: number; y: number }
export type Particle = Point & {
  vx: number
  vy: number
  locked: boolean
  held: boolean
  width: number
  radius: number
}
export const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x))
export function shortLabel(text: string, limit: number) {
  const chars = Array.from(text)
  return chars.length > limit ? chars.slice(0, limit - 1).join('') + '…' : text
}
export function labelWidth(s: string) {
  let width = 0
  for (const c of s) width += c.charCodeAt(0) < 128 ? 7.7 : 13.6
  return width + 14
}

// Coordinates are in world space. Zoom changes projection only. Resizing,
// selecting a different note or dragging the background never reseeds the graph.
export function createMotion(graph: Network, aspect: number) {
  // Horizontal captions take up extra room. Pull portrait layouts in towards
  // the vertical axis to avoid wasting the top and bottom of the viewport.
  const books = graph.vertices.filter((v) => v.kind === 'book' && v.adjacent.size > 1)
  const grouped = books.length > 1
  const shape = (aspect: number) =>
    grouped ? clamp(aspect, 0.54, 3.3) : clamp(1.2 * aspect - 0.55, 0.26, 2.45)
  const stretch = (ratio: number) => (grouped ? ratio ** 0.86 : Math.sqrt(ratio))
  let ratio = shape(aspect)
  const root = stretch(ratio)
  const count = graph.vertices.length
  const span = 68 * Math.sqrt(count)
  const pages = graph.vertices.filter((v) => v.page).length
  const points: Particle[] = graph.vertices.map((v, i) => {
    const a = i * 2.39996323 - 1.04
    const r = span * (v.page?.id ? 0.55 + 0.31 * Math.sqrt((i + 1) / pages) : 0.42)
    return {
      x: r * Math.cos(a) * root,
      y: (r * Math.sin(a)) / root,
      vx: 0,
      vy: 0,
      held: false,
      locked: false,
      radius: v.radius,
      width: labelWidth(shortLabel(v.title, ratio < 1 ? 8 : 12)),
    }
  })
  // Start each notebook in its own patch. Shared tags are placed between
  // the books they connect and can travel freely when a note is dragged.
  const homes = new Map<Particle, Point>()
  if (grouped) {
    const cols = clamp(Math.round(Math.sqrt(books.length * Math.pow(ratio, 0.38))), 1, books.length)
    const rows = Math.ceil(books.length / cols)
    books.forEach((book, i) => {
      const row = Math.floor(i / cols)
      const length = Math.min(cols, books.length - row * cols)
      const offset = {
        x: (((i % cols) + 0.5) / length - 0.5) * 2 * span,
        y: ((row + 0.5) / rows - 0.5) * 2 * span,
      }
      const spread = 0.65 / Math.sqrt(books.length)
      homes.set(points[graph.index.get(book.key)!]!, offset)
      for (const j of book.adjacent.keys()) {
        const p = points[j]!
        p.x = offset.x * root + p.x * spread
        p.y = offset.y / root + p.y * spread
        homes.set(p, offset)
      }
    })
  }
  // Place shared junctions near the mean of their neighbours before relaxation.
  for (let i = pages; i < count; i++) {
    const linked = graph.vertices[i]!.adjacent
    const p = points[i]!
    let x = 0,
      y = 0
    for (const j of linked.keys()) {
      x += points[j]!.x
      y += points[j]!.y
    }
    p.x = 0.38 * p.x + x / Math.max(1, linked.size)
    p.y = 0.38 * p.y + y / Math.max(1, linked.size)
  }
  const order = points.slice()
  const gravity = 0.0045 / Math.max(1, Math.sqrt(count / 24))
  // Fixed, damped steps keep the response consistent at 60 Hz and 120 Hz.
  // A short-range sweep excludes distant pairs in larger notebooks.
  function tick(heat = 1) {
    for (const p of points) {
      p.vx -= (p.x * gravity) / ratio
      p.vy -= p.y * gravity * ratio
    }
    const scale = stretch(ratio)
    for (const [p, home] of homes) {
      p.vx += (home.x * scale - p.x) * 0.009
      p.vy += (home.y / scale - p.y) * 0.009
    }
    for (const link of graph.bonds) {
      const a = points[link.a]!,
        b = points[link.b]!
      const dx = b.x - a.x,
        dy = b.y - a.y
      const d = Math.hypot(dx, dy) || 1
      const force = (clamp(d - link.length, -150, 300) * link.strength) / d
      const ax = dx * force,
        ay = dy * force
      a.vx += ax
      a.vy += ay
      b.vx -= ax
      b.vy -= ay
    }
    const range = count < 65 ? 540 : 244
    order.sort((a, b) => a.x - b.x)
    for (let i = 0; i < count; i++) {
      const a = order[i]!
      for (let j = i + 1; j < count; j++) {
        const b = order[j]!
        const dx = b.x - a.x
        if (dx > range) break
        const dy = b.y - a.y,
          ady = Math.abs(dy)
        if (ady > range) continue
        const squared = dx * dx + dy * dy
        if (squared >= range * range) continue
        const d = Math.sqrt(squared) || 0.01
        const repulsion = (5200 / (squared + 570)) * (1 - d / range)
        let fx = (dx / d) * repulsion,
          fy = (dy / d) * repulsion
        // Keep room for the label beneath the bead as well as the bead itself.
        const overlapX = (a.width + b.width) * 0.5 + 9 - dx
        const overlapY = a.radius + b.radius + 36 - ady
        if (overlapX > 0 && overlapY > 0) {
          if (overlapX < overlapY * 1.35) fx += 0.075 * overlapX
          else fy += (dy >= 0 ? 1 : -1) * 0.1 * overlapY
        }
        a.vx -= fx
        a.vy -= fy
        b.vx += fx
        b.vy += fy
      }
    }
    let speed = 0
    for (const [i, p] of points.entries()) {
      if (p.held || p.locked) {
        p.vx = 0
        p.vy = 0
        continue
      }
      // High-degree hubs have more inertia. This keeps a large book stable
      // while retaining the pull on its neighbours when the hub is grabbed.
      const degree = graph.vertices[i]!.adjacent.size || 1
      const mass = Math.min(1, 5 / Math.sqrt(degree), 42 / degree)
      p.vx = clamp(p.vx * 0.803 * mass, -13, 13) * heat
      p.vy = clamp(p.vy * 0.803 * mass, -13, 13) * heat
      p.x += p.vx
      p.y += p.vy
      speed = Math.max(speed, Math.abs(p.vx), Math.abs(p.vy))
    }
    return speed
  }
  function settle(steps: number) {
    for (let i = 0; i < steps; i++) if (tick() < 0.03) break
  }
  settle(count > 300 ? 30 : 105)
  function resize(aspect: number) {
    const next = shape(aspect)
    const scale = stretch(next) / stretch(ratio)
    if (scale > 0.92 && scale < 1.08) return false
    ratio = next
    for (const [i, p] of points.entries()) {
      p.width = labelWidth(shortLabel(graph.vertices[i]!.title, ratio < 1 ? 8 : 12))
      if (p.locked || p.held) continue
      p.x *= scale
      p.y /= scale
      p.vx = p.vy = 0
    }
    settle(count > 300 ? 12 : 48)
    return true
  }
  return { points, tick, settle, resize }
}

export function framing(points: Particle[], width: number, height: number) {
  let l = Infinity,
    t = Infinity,
    r = -Infinity,
    b = -Infinity
  for (const p of points) {
    const pad = Math.max(p.radius + 12, p.width / 2)
    l = Math.min(l, p.x - pad)
    r = Math.max(r, p.x + pad)
    t = Math.min(t, p.y - p.radius - 11)
    b = Math.max(b, p.y + p.radius + 37)
  }
  if (!points.length) return { x: 0, y: 0, k: 1 }
  const k = clamp(Math.min((width - 32) / (r - l), (height - 28) / (b - t)), 0.03, 1.37)
  return { x: (l + r) / 2, y: (t + b) / 2, k }
}
