// Motion for the glass only. Labels stay in their layout boxes for sharp text
// and the hit area never moves. All distances are local CSS pixels.
export type Bounds = { x: number; y: number; w: number; h: number }
export const limit = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(value, max))
const fixed = (value: number) => Math.round(value * 100) / 100

class Axis {
  speed = 0
  value = 0
  set(x: number) {
    this.value = x
    this.speed = 0
  }
  advance(goal: number, dt: number, frequency: number, loss: number) {
    const count = Math.max(1, Math.ceil(dt * 160))
    const step = dt / count
    for (let i = 0; i < count; i++) {
      this.speed += ((goal - this.value) * frequency - this.speed * loss) * step
      this.value += this.speed * step
    }
    if (Math.abs(this.speed) < 0.08 && Math.abs(this.value - goal) < 0.02) this.set(goal)
    return this.value
  }
}

// Both ends arrive independently. The leading side rounds out as the
// trailing side pulls a narrow waist, then the area returns to equilibrium.
function contour(w: number, h: number, corner: number, flow: number, strain: number) {
  const top = 0.85,
    bottom = h - 0.85,
    right = w - 0.85,
    left = 0.85
  const r = Math.max(1, Math.min(corner, (h - 1.7) / 2, (w - 1.7) / 2))
  const l = left + r,
    e = right - r
  const neck = fixed(h * strain * 0.109)
  const mid = fixed(limit(w * (0.5 - 0.12 * flow), l, e))
  const high = fixed(top + neck),
    low = fixed(bottom - neck)
  const a = fixed(l + (mid - l) * 0.55),
    b = fixed(mid + (e - mid) * 0.46)
  const k = r * 0.5523
  return [
    'M',
    l,
    top,
    'C',
    a,
    top,
    a,
    high,
    mid,
    high,
    'C',
    b,
    high,
    b,
    top,
    e,
    top,
    'C',
    e + k,
    top,
    right,
    top + r - k,
    right,
    top + r,
    'L',
    right,
    bottom - r,
    'C',
    right,
    bottom - r + k,
    e + k,
    bottom,
    e,
    bottom,
    'C',
    b,
    bottom,
    b,
    low,
    mid,
    low,
    'C',
    a,
    low,
    a,
    bottom,
    l,
    bottom,
    'C',
    l - k,
    bottom,
    left,
    bottom - r + k,
    left,
    bottom - r,
    'L',
    left,
    top + r,
    'C',
    left,
    top + r - k,
    l - k,
    top,
    l,
    top,
    'Z',
  ]
    .map((v) => (typeof v === 'number' ? fixed(v) : v))
    .join(' ')
}

export function liquidBody(
  node: HTMLElement,
  corner: number,
  extent: { width: number; height: number },
  visit: (box: Bounds) => void,
) {
  const fill = node.querySelector<HTMLElement>('.lens-fill')!
  const lines = Array.from(node.querySelectorAll('path'))
  const beam = node.querySelector<SVGPathElement>('.lens-beam')!
  const lead = new Axis(),
    tail = new Axis(),
    vertical = new Axis(),
    baseY = new Axis()
  const width = new Axis(),
    height = new Axis(),
    weight = new Axis()
  const axes = [lead, tail, vertical, baseY, width, height, weight]
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let target: Bounds = { x: 0, y: 0, w: 0, h: 0 }
  let frame = 0,
    last = 0,
    pressed = false,
    held = false
  let hull = '',
    lastSpot = 0,
    lastLift = 0
  let light: Animation | undefined

  function draw(t: number) {
    frame = 0
    const dt = last ? limit((t - last) / 1000, 0, 0.048) : 1 / 60
    last = t
    const x = lead.advance(target.x, dt, held ? 1690 : 476, held ? 73 : 35)
    const back = tail.advance(target.x, dt, held ? 555 : 226, held ? 39 : 22)
    const y = vertical.advance(target.y, dt, held ? 1170 : 480, held ? 59 : 35)
    const trail = baseY.advance(target.y, dt, held ? 640 : 285, held ? 39 : 26)
    const w = width.advance(target.w, dt, 442, 34)
    const h = height.advance(target.h, dt, 445, 34)
    const lift = weight.advance(pressed && !reduced.matches ? 1 : 0, dt, 520, 28)
    const dx = limit((x - back) * 1.44, -w * 0.6, w * 0.6)
    const dy = limit(y - trail, -h * 0.38, h * 0.38)
    const stress = limit(Math.abs(dx) / (w * 0.59) + Math.abs(dy) / (h * 0.4), 0, 1)
    const flow = limit(dx / (w * 0.44), -1, 1)
    const box: Bounds = {
      x: fixed(x - dx * 0.29),
      y: fixed(y - dy * 0.34),
      w: fixed(Math.max(8, w * (1 + 0.043 * lift) + Math.abs(dx) - Math.abs(dy) * 0.49)),
      h: fixed(Math.max(8, h * (1 + 0.054 * lift - 0.154 * stress) + Math.abs(dy) * 0.72)),
    }
    // Limit the meniscus to the rail. Stretch at an end grows inward.
    // ResizeObserver measures this once per layout change. No synchronous
    // layout reads while the shape, highlight and labels are being painted.
    const { width: cx, height: cy } = extent
    if (!cx || !cy) {
      last = 0
      return
    }
    box.w = Math.min(cx, box.w)
    box.h = Math.min(cy, box.h)
    box.x = limit(box.x, box.w / 2, cx - box.w / 2)
    box.y = limit(box.y, box.h / 2, cy - box.h / 2)
    node.style.transform = `translate3d(${fixed(box.x - box.w / 2)}px,${fixed(box.y - box.h / 2)}px,0)`
    const d = contour(box.w, box.h, corner * (1 + lift * 0.24 + stress * 0.39), flow, stress)
    if (d !== hull) {
      hull = d
      node.style.width = box.w + 'px'
      node.style.height = box.h + 'px'
      fill.style.clipPath = `path("${d}")`
      for (const edge of lines) edge.setAttribute('d', d)
    }
    const spot = Math.round(29 + flow * 44 + lift * 6)
    if (lastSpot !== spot) {
      lastSpot = spot
      node.style.setProperty('--lens-spot', spot + '%')
    }
    if (lastLift !== fixed(lift)) {
      lastLift = fixed(lift)
      node.style.setProperty('--lens-press', String(lastLift))
    }
    visit(box)
    if (axes.some((a) => a.speed !== 0) || lead.value !== target.x || vertical.value !== target.y)
      frame = requestAnimationFrame(draw)
    else last = 0
  }
  function snap() {
    cancelAnimationFrame(frame)
    lead.set(target.x)
    tail.set(target.x)
    vertical.set(target.y)
    baseY.set(target.y)
    width.set(target.w)
    height.set(target.h)
    weight.set(pressed && !reduced.matches ? 1 : 0)
    last = 0
    draw(performance.now())
  }
  function wake() {
    if (reduced.matches) {
      snap()
      return
    }
    if (!frame) frame = requestAnimationFrame(draw)
  }
  function arrive() {
    if (reduced.matches || !beam.animate) return
    light?.cancel()
    light = beam.animate(
      [
        { strokeDashoffset: '7', opacity: 0 },
        { opacity: 0.94, offset: 0.24 },
        { strokeDashoffset: '-95', opacity: 0 },
      ],
      { duration: 560, easing: 'cubic-bezier(.2,.58,.38,1)' },
    )
  }
  function preference() {
    if (reduced.matches) {
      light?.cancel()
      snap()
    }
  }
  reduced.addEventListener('change', preference)
  return {
    to(box: Bounds, instant = false) {
      target = box
      if (instant || !width.value) snap()
      else wake()
    },
    press(down: boolean, drag = false) {
      pressed = down
      held = drag && down
      if (!down && !reduced.matches) weight.speed = -5.5
      wake()
    },
    arrive,
    dispose() {
      cancelAnimationFrame(frame)
      light?.cancel()
      reduced.removeEventListener('change', preference)
    },
  }
}
