import { orbitLegend, neighborhood, type OrbitNode, type OrbitLink } from '@/defense/knowledge'

type Point = { x: number; y: number; z: number }
type Projection = Point & { node: OrbitNode; r: number; alpha: number; priority: number }
type Box = { x: number; y: number; w: number; h: number }
const tau = Math.PI * 2
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const crop = (s: string, n: number) => (s.length > n ? s.slice(0, n) + '…' : s)
const legend = (n: OrbitNode) => orbitLegend[n.kind].color
const caption = (n: OrbitNode) => {
  if (n.kind !== 'source') return n.title.replace(/\s+/g, ' ')
  if (/^\d+:\d+/.test(n.sub)) return '字幕 ' + n.sub.split(' ')[0]
  return (/^第\s*\d+\s*段|数据原文|正文/.test(n.sub) ? n.title : n.sub).replace(/\s+/g, ' ')
}
export interface OrbitController {
  focus: (id: string) => void
  scale: (size: number) => void
  rotate: (active: boolean) => void
  recenter: () => void
  dispose: () => void
}

export function renderOrbit(
  canvas: HTMLCanvasElement,
  nodes: OrbitNode[],
  links: OrbitLink[],
  initial: string,
  select: (key: string) => void,
  describe: (id: string) => void,
): OrbitController | undefined {
  const context = canvas.getContext('2d')
  if (!context) return
  const ctx = context
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
  let width = 0,
    height = 0,
    frame = 0,
    last = 0,
    time = 0,
    visible = true,
    active = true,
    dirty = true,
    spin = false,
    dragged = false
  let yaw = 0,
    pitch = 0,
    targetPitch = 0,
    targetYaw = 0,
    zoom = 1,
    targetZoom = 1
  let picked = initial,
    hovered = '',
    next = neighborhood(nodes, links, picked)
  let current = new Map<string, Point>(),
    layout = new Map<string, Point>()
  let hits: { box: Box; key: string }[] = []
  let pointer: { x: number; y: number; yaw: number; pitch: number; id: number } | undefined
  let settling = 1
  function distribute(id: string) {
    picked = id
    labels.clear()
    next = neighborhood(nodes, links, id)
    const map = new Map<string, Point>()
    map.set(picked, { x: 0, y: 0, z: 0 })
    const near = next.set.filter((n) => next.adjacent.has(n.key))
    const far = next.set.filter((n) => !next.adjacent.has(n.key) && n.key !== picked)
    function ring(items: OrbitNode[], d: number, start: number, depth: number) {
      const order = items.slice().sort((a, b) => a.kind.localeCompare(b.kind))
      order.forEach((node, i) => {
        const a = (tau * (i + 0.05)) / Math.max(1, items.length) + start
        const distance = d * (1 + 0.054 * Math.sin(i * 13))
        map.set(node.key, {
          x: distance * Math.cos(a),
          y: distance * Math.sin(a),
          z: depth * Math.cos(a * 3 + 1.02) + 0.06 * Math.sin(i * 8),
        })
      })
    }
    ring(near.slice(0, 10), far.length || near.length > 10 ? 0.517 : 0.703, -Math.PI * 0.71, 0.293)
    const outer = [...near.slice(10), ...far]
    const n = outer.length > 27 ? 19 : outer.length
    ring(outer.slice(0, n), outer.length > 27 ? 0.767 : 0.848, -0.249, 0.434)
    if (outer.length > n) ring(outer.slice(n), 0.91, 0.564, 0.76)
    layout = map
    current = new Map(
      [...map].map(([key, v]) => [
        key,
        current.get(key) ?? { x: v.x * 0.64, y: v.y * 0.64, z: v.z },
      ]),
    )
    if (!dragged) {
      targetYaw = 0.064
      targetPitch = -0.016
    }
    settling = 1
    dirty = true
  }
  function drawGrid(rx: number, ry: number) {
    ctx.save()
    ctx.translate(width / 2, height / 2)
    ctx.lineWidth = 1
    for (const d of [0.49, 0.72, 0.875, 1.082]) {
      ctx.beginPath()
      ctx.ellipse(0, 0, d * rx, d * ry, -0.044, 0, tau)
      ctx.setLineDash(d === 0.72 ? [1.5, 6] : [])
      ctx.strokeStyle = d === 0.72 ? '#93d7d127' : '#8dcac814'
      ctx.stroke()
    }
    ctx.setLineDash([])
    for (let i = 0; i < 84; i++) {
      const a = (i / 84) * tau
      const scale = i % 7 === 0 ? 1.041 : 1.013
      ctx.strokeStyle = i % 7 === 0 ? '#cdf9ee47' : '#cdf9ee23'
      ctx.beginPath()
      ctx.moveTo(Math.cos(a) * rx, Math.sin(a) * ry)
      ctx.lineTo(Math.cos(a) * rx * scale, Math.sin(a) * ry * scale)
      ctx.stroke()
    }
    ctx.restore()
  }
  function line(a: Projection, b: Projection, i: number) {
    const primary = a.node.key === picked || b.node.key === picked
    const touch = hovered && (a.node.key === hovered || b.node.key === hovered)
    const shade = legend(a.node.key === picked ? b.node : a.node)
    const vx = b.x - a.x,
      vy = b.y - a.y
    const bend = (i % 2 ? -0.051 : 0.051) * (primary ? 0.9 : 1.9)
    const cx = (a.x + b.x) * 0.5 + vy * bend,
      cy = (a.y + b.y) * 0.5 - vx * bend
    ctx.globalAlpha = touch
      ? 0.96
      : primary
        ? 0.72
        : clamp(Math.min(a.alpha, b.alpha) * 0.265, 0.08, 0.25)
    ctx.strokeStyle = primary || touch ? shade : '#78b6b8'
    ctx.lineWidth = primary || touch ? 1.45 : 0.79
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.quadraticCurveTo(cx, cy, b.x, b.y)
    ctx.stroke()
    if ((primary || touch) && !reduce.matches && spin) {
      const t = (time * 0.238 + 0.233 * i) % 1,
        k = 1 - t
      ctx.fillStyle = '#e1ffec'
      ctx.beginPath()
      ctx.arc(
        k * k * a.x + 2 * k * t * cx + t * t * b.x,
        k * k * a.y + 2 * k * t * cy + t * t * b.y,
        1.94,
        0,
        tau,
      )
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }
  function bead(p: Projection) {
    const { x, y, node, r, alpha } = p,
      id = node.key
    const selected = id === picked,
      lit = id === hovered || selected || next.adjacent.has(id)
    const shade = legend(node)
    ctx.globalAlpha = alpha
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r * (selected ? 3.51 : 2.64))
    glow.addColorStop(0, shade + (selected ? '98' : lit ? '70' : '33'))
    glow.addColorStop(1, shade + '00')
    ctx.fillStyle = glow
    ctx.fillRect(x - r * 4, y - r * 4, r * 8, r * 8)
    const light = ctx.createRadialGradient(x - r * 0.34, y - r * 0.414, 0.24, x, y, r)
    light.addColorStop(0, '#fbfff0')
    light.addColorStop(0.284, shade)
    light.addColorStop(0.679, shade)
    light.addColorStop(1, '#164751')
    ctx.fillStyle = light
    ctx.beginPath()
    ctx.arc(x, y, r, 0, tau)
    ctx.fill()
    ctx.strokeStyle = shade + 'c4'
    ctx.lineWidth = 0.92
    ctx.stroke()
    if (selected || id === hovered) {
      ctx.strokeStyle = shade + 'b8'
      ctx.lineWidth = 1.35
      ctx.beginPath()
      ctx.arc(x, y, r + 4.78, 0, tau)
      ctx.stroke()
      ctx.strokeStyle = shade + '92'
      ctx.setLineDash([3, 5])
      ctx.lineDashOffset = spin ? -time * 7 : 0
      ctx.beginPath()
      ctx.arc(x, y, r + 9.78, 0, tau)
      ctx.stroke()
      ctx.setLineDash([])
    }
    ctx.globalAlpha = 1
  }
  // A label keeps its side for the lifetime of a rotation. If another point
  // crosses it, first fade the text, then find space. Pointer hover is paint only.
  type Label = { side: number; alpha: number; blocked: number; clear: number }
  const labels = new Map<string, Label>()
  let animatingLabels = false
  const overlaps = (a: Box, b: Box, pad: number) =>
    a.x < b.x + b.w + pad && a.x + a.w > b.x - pad && a.y < b.y + b.h + pad && a.y + a.h > b.y - pad

  function annotate(points: Projection[], dt: number) {
    const occupied: Box[] = points.map((p) => ({
      x: p.x - p.r - 2,
      y: p.y - p.r - 2,
      w: p.r * 2 + 4,
      h: p.r * 2 + 4,
    }))
    const compact = width < 560
    const limit = compact ? 10 : 21
    const density = canvas.width / width
    const snap = (value: number) => Math.round(value * density) / density
    const moving = dragged || settling > 0.042 || (spin && !hovered && !reduce.matches)
    let count = 0
    animatingLabels = false
    for (const p of points) {
      const { node, x, y, r } = p
      const primary = node.key === picked
      let state = labels.get(node.key)
      if (count >= limit && !state?.alpha) continue
      const text = crop(caption(node), primary ? (compact ? 11 : 18) : compact ? 6 : 10)
      const font = primary ? (compact ? 12 : 14) : compact ? 11 : 12
      ctx.font =
        (primary ? '650 ' : '520 ') + font + 'px "Microsoft Yahei","PingFang SC",sans-serif'
      const w = Math.ceil(ctx.measureText(text).width) + 16,
        h = font + 12,
        off = r + (primary ? 13 : 8)
      const alternatives = [
        [x - w / 2, y + off],
        [x - w / 2, y - h - off],
        [x + off, y - h / 2],
        [x - off - w, y - h / 2],
      ] as const
      const proposals = alternatives.map(([px, py]) => ({
        x: clamp(px, 6, width - w - 6),
        y: clamp(py, 4, height - h - 4),
        w,
        h,
      }))
      const free = (box: Box, margin: number) => !occupied.some((c) => overlaps(box, c, margin))
      if (!state) {
        const side = primary ? 0 : proposals.findIndex((b) => free(b, 5))
        if (side < 0) continue
        state = { side, alpha: primary ? 1 : 0, blocked: 0, clear: moving ? 0 : 0.15 }
        labels.set(node.key, state)
      }
      if (primary) state.side = 0
      let box = proposals[state.side]!
      let valid = primary || (count < limit && free(box, state.alpha > 0.4 ? 0 : 4))
      if (!valid && state.alpha === 0 && count < limit && (!moving || state.blocked > 0.36)) {
        const option = proposals.findIndex((b) => free(b, 5))
        if (option >= 0) {
          state.side = option
          box = proposals[option]!
          valid = true
        }
      }
      state.blocked = valid ? 0 : state.blocked + dt
      state.clear = valid ? state.clear + dt : 0
      const visible =
        primary ||
        (valid
          ? state.alpha > 0.4 || state.clear >= 0.085
          : state.alpha > 0 && state.blocked < 0.085)
      const target = visible ? 1 : 0
      state.alpha = reduce.matches
        ? valid
          ? 1
          : 0
        : clamp(state.alpha + (visible ? 1 : -1) * dt * 6.4, 0, 1)
      if (
        !reduce.matches &&
        (state.alpha !== target || (valid && !visible) || (!valid && state.alpha > 0))
      )
        animatingLabels = true
      if (valid || state.alpha > 0.25) {
        occupied.push(box)
        count++
      }
      if (state.alpha <= 0) continue
      if (state.alpha > 0.55) hits.push({ box, key: node.key })
      ctx.globalAlpha = state.alpha
      const lit = primary || node.key === hovered
      ctx.fillStyle = lit ? '#0d3435f5' : '#092829de'
      ctx.strokeStyle = legend(node) + (lit ? 'b2' : '35')
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.roundRect(box.x, box.y, w, h, 7)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = lit ? legend(node) : p.priority >= 400 ? '#effefb' : '#c2ddd9'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      // Snap the glyphs to physical pixels while the nodes move continuously.
      ctx.fillText(text, snap(box.x + w / 2), snap(box.y + h / 2 + 0.6))
      ctx.globalAlpha = 1
    }
  }

  function render(t: number) {
    if (!active || !visible || document.hidden) return
    if (!width || !height) return
    if (
      !dirty &&
      (!spin || reduce.matches || hovered || pointer) &&
      !animatingLabels &&
      settling < 0.001
    ) {
      frame = 0
      return
    }
    frame = requestAnimationFrame(render)
    if (!dirty && last && t - last < (dragged || settling > 0.002 ? 15 : 30)) return
    const dt = last ? clamp((t - last) / 1000, 0, 0.08) : 0.033
    last = t
    if (spin && !pointer && !hovered && !reduce.matches) {
      time += dt
      targetYaw += dt * 0.133
    }
    const blend =
      reduce.matches || (!spin && settling < 0.003) ? 1 : 1 - Math.exp(-dt * (dragged ? 19 : 9.8))
    yaw += (targetYaw - yaw) * blend
    pitch += (targetPitch - pitch) * blend
    zoom += (targetZoom - zoom) * blend
    settling *= 1 - blend
    const rx = Math.max(75, width * 0.464) * zoom,
      ry = Math.max(90, height * 0.464) * zoom
    const cx = Math.cos(yaw),
      sx = Math.sin(yaw),
      cy = Math.cos(pitch),
      sy = Math.sin(pitch)
    const places = new Map<string, Projection>()
    for (const node of next.set) {
      const id = node.key,
        to = layout.get(id)!,
        v = current.get(id)!
      v.x += (to.x - v.x) * blend
      v.y += (to.y - v.y) * blend
      v.z += (to.z - v.z) * blend
      const x = v.x * cx + v.z * sx,
        z = -v.x * sx + v.z * cx,
        d = z * cy - v.y * sy
      const k = 1 / (1 - d * 0.189)
      const center = id === picked,
        near = next.adjacent.has(id)
      const degree = next.degree.get(id) ?? 0
      const size = center
        ? width < 560
          ? 16
          : 22
        : near
          ? 11.35
          : Math.min(8.85, 4.66 + degree * 0.4)
      const r = Math.max(3.2, size * k * Math.sqrt(zoom))
      places.set(id, {
        node,
        x: width / 2 + x * rx * k,
        y: height / 2 + (v.y * cy + z * sy) * k * ry,
        z: d,
        r,
        priority: center ? 10000 : (near ? 1000 : 0) + Math.min(360, degree * 3),
        alpha: center || near || id === hovered ? 1 : clamp(0.74 + d * 0.31, 0.29, 1),
      })
    }
    ctx.clearRect(0, 0, width, height)
    drawGrid(rx, ry)
    next.links.forEach(({ from, to }, i) => {
      const a = places.get(from),
        b = places.get(to)
      if (a && b) line(a, b, i)
    })
    const points = [...places.values()].sort((a, b) => a.z - b.z)
    hits = []
    for (const p of points) if (p.node.key !== picked) bead(p)
    if (places.get(picked)) bead(places.get(picked)!)
    // Depth is used for painting spheres, never for breaking ties in the label layout.
    const ordered = [...places.values()]
      .filter((p) => p.x > 3 && p.x < width - 3 && p.y > 0 && p.y < height)
      .sort((a, b) => b.priority - a.priority)
    annotate(ordered, dt)
    hits.unshift(
      ...ordered.map(({ node, x, y, r }) => {
        const pad = Math.max(14, r + 3)
        return { box: { x: x - pad, y: y - pad, w: pad * 2, h: pad * 2 }, key: node.key }
      }),
    )
    dirty = false
  }
  function request() {
    if (!active) return
    dirty = true
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(render)
  }
  function size() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    const ratio = Math.min(2, devicePixelRatio || 1, 2100 / w)
    if (
      w === width &&
      h === height &&
      canvas.width === Math.round(ratio * w) &&
      canvas.height === Math.round(ratio * h)
    )
      return
    width = w
    height = h
    labels.clear()
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    cancelAnimationFrame(frame)
    frame = 0
    dirty = true
    if (active && visible && !document.hidden) render(performance.now())
  }
  let hoverTimer = 0,
    candidate = ''
  function setHover(id: string, immediate = false) {
    if (candidate === id && !immediate) return
    window.clearTimeout(hoverTimer)
    candidate = id
    if (hovered === id) return
    const apply = () => {
      if (!active) return
      hovered = id
      describe(id)
      request()
    }
    if (immediate) apply()
    else hoverTimer = window.setTimeout(apply, id ? 64 : 98)
  }
  function at(e: PointerEvent) {
    const r = canvas.getBoundingClientRect(),
      x = e.clientX - r.left,
      y = e.clientY - r.top
    return (
      hits.find(({ box: b }) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h)?.key ?? ''
    )
  }
  function down(e: PointerEvent) {
    if (e.button !== 0 || !e.isPrimary) return
    pointer = { x: e.clientX, y: e.clientY, yaw: targetYaw, pitch: targetPitch, id: e.pointerId }
    dragged = false
    setHover('', true)
  }
  function move(e: PointerEvent) {
    if (!pointer || pointer.id !== e.pointerId) {
      const id = at(e)
      if (e.pointerType !== 'touch') setHover(id)
      canvas.style.cursor = id ? 'pointer' : 'grab'
      return
    }
    const dx = e.clientX - pointer.x,
      dy = e.clientY - pointer.y
    if (!dragged && Math.hypot(dx, dy) < 6) return
    dragged = true
    if (!canvas.hasPointerCapture(e.pointerId)) canvas.setPointerCapture(e.pointerId)
    canvas.style.cursor = 'grabbing'
    targetYaw = pointer.yaw + (dx / Math.max(1, width)) * 3.89
    targetPitch = clamp(pointer.pitch + (dy / Math.max(1, height)) * 2.43, -1.28, 1.28)
    settling = 1
    request()
  }
  function leave() {
    setHover('', true)
    if (!dragged) pointer = undefined
    request()
  }
  function cancel() {
    pointer = undefined
    dragged = false
    setHover('', true)
    canvas.style.cursor = 'grab'
    request()
  }
  function up(e: PointerEvent) {
    if (pointer?.id !== e.pointerId) return
    const id = dragged ? '' : at(e)
    cancel()
    if (id) select(id)
  }
  function key(e: KeyboardEvent) {
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return
    e.preventDefault()
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft')
      targetYaw += e.key === 'ArrowLeft' ? -0.178 : 0.178
    else targetPitch = clamp(targetPitch + (e.key === 'ArrowUp' ? -0.187 : 0.187), -1.28, 1.28)
    settling = 1
    request()
  }
  function watch() {
    cancelAnimationFrame(frame)
    frame = 0
    last = 0
    if (visible && !document.hidden) request()
  }
  const bounds = new ResizeObserver(size),
    visibility = new IntersectionObserver((entries) => {
      visible = !!entries[0]?.isIntersecting
      watch()
    })
  distribute(initial)
  bounds.observe(canvas)
  visibility.observe(canvas)
  document.addEventListener('visibilitychange', watch)
  canvas.addEventListener('pointerdown', down)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointerleave', leave)
  canvas.addEventListener('pointercancel', cancel)
  canvas.addEventListener('keydown', key)
  size()
  return {
    focus(id) {
      if (id !== picked) {
        distribute(id)
        targetYaw = 0
        targetPitch = 0
        request()
      }
    },
    scale(value) {
      targetZoom = value
      settling = 1
      request()
    },
    rotate(value) {
      spin = value
      if (spin) request()
    },
    recenter() {
      targetYaw = 0
      targetPitch = 0
      targetZoom = 1
      settling = 1
      request()
    },
    dispose() {
      active = false
      window.clearTimeout(hoverTimer)
      cancelAnimationFrame(frame)
      bounds.disconnect()
      visibility.disconnect()
      document.removeEventListener('visibilitychange', watch)
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointerleave', leave)
      canvas.removeEventListener('pointercancel', cancel)
      canvas.removeEventListener('keydown', key)
    },
  }
}
