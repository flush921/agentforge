import * as T from 'three'
import { workshop, releaseGraphics, type Shop, type V } from './atelier'

export type Landscape = {
  width: number
  height: number
  focus: number
  marks: V[]
  tilt?: number
  // Discrete hot spots remain usable when static scenery is batched.
  targets?: T.Object3D[]
  animate: (seconds: number, selected: number, dt: number, phase: number, night: boolean) => void
}
export type DioramaAPI = {
  select: (n: number, phase: number) => void
  turn: (delta: number) => void
  zoom: (factor: number) => void
  reset: () => void
  dispose: () => void
}
export function diorama(
  canvas: HTMLCanvasElement,
  labels: HTMLElement[],
  create: (scene: T.Scene, s: Shop) => Landscape,
  failure: () => void,
  activate: (index: number) => void,
): DioramaAPI {
  const shell = canvas.parentElement!
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  })
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = 1.1
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-8, 8, 5, -5, 0.1, 90)
  const shop = workshop()
  const sun = new T.DirectionalLight('#ffecd0', 2.35)
  sun.position.set(-6.9, 13, 5)
  sun.castShadow = true
  sun.shadow.mapSize.set(1536, 1536)
  Object.assign(sun.shadow.camera, {
    near: 0.2,
    far: 34,
    left: -11,
    right: 11,
    top: 10,
    bottom: -10,
  })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = 0.018
  sun.shadow.bias = -0.00028
  const rim = new T.DirectionalLight('#aeefff', 1.68)
  rim.position.set(4, 3, -5)
  const sky = new T.HemisphereLight('#fff8e8', '#d3eced', 1.91)
  scene.add(sun, rim, sky)
  function releaseScene() {
    sun.shadow.dispose()
    releaseGraphics(scene)
    shop.dispose()
    renderer.dispose()
  }
  let world: Landscape
  try {
    world = create(scene, shop)
  } catch (error) {
    releaseScene()
    throw error
  }
  let yaw = 0,
    tilt = world.tilt ?? 0.545,
    target = 0,
    tiltTarget = tilt,
    scale = 1,
    zoom = 1,
    selected = 0,
    phase = -1,
    focus = 0
  let drag: { x: number; y: number; id: number; distance: number } | undefined
  let night = false
  function light() {
    night = document.documentElement.dataset.theme === 'night'
    sun.color.set(night ? '#ffdda2' : '#ffecd0')
    sun.intensity = night ? 1.42 : 2.35
    rim.color.set(night ? '#86c1ff' : '#aeefff')
    rim.intensity = night ? 2.51 : 1.68
    sky.color.set(night ? '#9cbfda' : '#fff8e8')
    sky.groundColor.set(night ? '#587fa1' : '#d3eced')
    sky.intensity = night ? 1.31 : 1.91
    start()
  }
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let alive = true,
    visible = false,
    raf = 0,
    dirty = true,
    last = 0,
    elapsed = 0,
    shade = 0
  const anchor = new T.Vector3()
  let footprints: { half: number; rise: number }[] = []
  let heading = { right: 0, bottom: 0 }
  function paint(t: number) {
    if (!alive || !visible || document.hidden) return
    raf = requestAnimationFrame(paint)
    if (!dirty && (reduced.matches || t - last < (drag ? 15 : 36))) return
    const dt = Math.min(0.08, Math.max(0, (t - last) / 1000)),
      lerp = reduced.matches ? 1 : 1 - Math.exp(-dt * (drag ? 21 : 7))
    last = t
    elapsed += dt
    yaw += (target - yaw) * lerp
    tilt += (tiltTarget - tilt) * lerp
    scale += (zoom - scale) * lerp
    focus += ((phase < 0 ? 0 : 1) - focus) * lerp
    const seconds = reduced.matches ? 0 : elapsed
    const angle = yaw + (reduced.matches || drag ? 0 : 0.038 * Math.sin(seconds * 0.39))
    world.animate(seconds, selected, reduced.matches ? 100 : dt, phase, night)
    const targetMark = world.marks[selected]!
    const centerX = targetMark[0] * focus,
      centerY = world.focus + (1.85 - world.focus) * focus,
      centerZ = targetMark[2] * focus
    camera.position.set(
      centerX + Math.sin(angle) * 24 * Math.cos(tilt),
      centerY + 24 * Math.sin(tilt),
      centerZ + Math.cos(angle) * 24 * Math.cos(tilt),
    )
    camera.zoom = scale * (1 + focus * 0.61)
    camera.updateProjectionMatrix()
    camera.lookAt(centerX, centerY, centerZ)
    camera.updateMatrixWorld()
    if (t - shade > 235 || dirty) {
      renderer.shadowMap.needsUpdate = true
      shade = t
    }
    try {
      renderer.render(scene, camera)
    } catch {
      fail()
      return
    }
    // Labels must not jump to the next island when viewed on a narrow screen.
    // Measure on resize, then choose the nearest free slot on their own axis.
    const spots: { x: number; y: number; half: number; rise: number }[] = []
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    for (let i = 0; i < world.marks.length; i++) {
      const el = labels[i],
        size = footprints[i]
      if (!el || !size) continue
      const { half, rise } = size
      anchor.set(...world.marks[i]!).project(camera)
      const x = T.MathUtils.clamp(((anchor.x + 1) * w) / 2, half + 3, w - half - 3)
      const minY = rise + 4 + (x - half < heading.right ? heading.bottom : 0)
      const maxY = h - rise - (heading.right ? 54 : 20)
      const ideal = T.MathUtils.clamp(((1 - anchor.y) * h) / 2, minY, maxY)
      const near = spots.filter((p) => Math.abs(p.x - x) < p.half + half)
      let y = ideal
      if (near.some((p) => Math.abs(p.y - ideal) < p.rise + rise)) {
        const open = near
          .flatMap((p) => [p.y - p.rise - rise, p.y + p.rise + rise])
          .filter(
            (candidate) =>
              candidate >= minY &&
              candidate <= maxY &&
              near.every((p) => Math.abs(candidate - p.y) >= p.rise + rise),
          )
          .sort((a, b) => Math.abs(a - ideal) - Math.abs(b - ideal))
        y = open[0] ?? ideal
      }
      spots.push({ x, y, half, rise })
      el.style.left = x.toFixed(2) + 'px'
      el.style.top = y.toFixed(2) + 'px'
    }
    shell.dataset.rendered = 'true'
    dirty = false
  }
  function start() {
    cancelAnimationFrame(raf)
    dirty = true
    if (visible && alive && !document.hidden) raf = requestAnimationFrame(paint)
  }
  function layout() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h || !alive) return
    footprints = labels.map((el) => ({
      half: Math.ceil(el.offsetWidth / 2) + 4,
      rise: Math.ceil(el.offsetHeight / 2) + 3,
    }))
    const panel = shell.closest('.ac-trail-map')?.querySelector<HTMLElement>('.ac-trail-info')
    if (panel)
      heading = {
        right: panel.offsetLeft + panel.offsetWidth + 5,
        bottom: panel.offsetTop + panel.offsetHeight,
      }
    const size = Math.max(world.height, (world.width * h) / w) / 2
    Object.assign(camera, {
      left: (-size * w) / h,
      right: (size * w) / h,
      top: size,
      bottom: -size,
    })
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.85, 1950 / w))
    renderer.setSize(w, h, false)
    start()
  }
  function startDrag(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, distance: 0 }
  }
  function move(e: PointerEvent) {
    if (drag?.id !== e.pointerId) return
    drag.distance += Math.hypot(e.clientX - drag.x, e.clientY - drag.y)
    target -= (e.clientX - drag.x) * 0.006
    tiltTarget = T.MathUtils.clamp(
      tiltTarget + (e.clientY - drag.y) * 0.003,
      world.tilt ? 0.1 : 0.28,
      1.06,
    )
    drag.x = e.clientX
    drag.y = e.clientY
    dirty = true
  }
  function end(e: PointerEvent) {
    if (drag?.id === e.pointerId) drag = undefined
  }
  const ray = new T.Raycaster()
  function pick(e: PointerEvent) {
    if (drag?.id !== e.pointerId || drag.distance > 6 || !world.targets) return
    const rect = canvas.getBoundingClientRect()
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        1 - ((e.clientY - rect.top) / rect.height) * 2,
      ),
      camera,
    )
    const hit = ray.intersectObjects(world.targets, true)[0]
    for (let obj: T.Object3D | null = hit?.object ?? null; obj; obj = obj.parent) {
      const i = world.targets.indexOf(obj)
      if (i === -1) continue
      if (phase < 0 || i === selected) activate(i)
      break
    }
  }
  const themeChanges = new MutationObserver(light)
  themeChanges.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  })
  light()
  const resize = new ResizeObserver(layout),
    io = new IntersectionObserver((entries) => {
      visible = !!entries[0]?.isIntersecting
      start()
    })
  resize.observe(canvas)
  io.observe(canvas)
  function fail() {
    if (!alive) return
    dispose()
    failure()
  }
  canvas.addEventListener('pointerdown', startDrag)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', pick)
  canvas.addEventListener('lostpointercapture', end)
  canvas.addEventListener('webglcontextlost', fail)
  document.addEventListener('visibilitychange', start)
  reduced.addEventListener('change', start)
  layout()
  function dispose() {
    if (!alive) return
    alive = false
    cancelAnimationFrame(raf)
    delete shell.dataset.rendered
    themeChanges.disconnect()
    resize.disconnect()
    io.disconnect()
    canvas.removeEventListener('pointerdown', startDrag)
    canvas.removeEventListener('pointermove', move)
    canvas.removeEventListener('pointerup', pick)
    canvas.removeEventListener('lostpointercapture', end)
    canvas.removeEventListener('webglcontextlost', fail)
    document.removeEventListener('visibilitychange', start)
    reduced.removeEventListener('change', start)
    releaseScene()
  }
  return {
    dispose,
    select(n, step) {
      if (world.tilt && (selected !== n || phase < 0 !== step < 0)) {
        target = Math.round(target / (2 * Math.PI)) * Math.PI * 2
        tiltTarget = world.tilt
        zoom = 1
      }
      phase = step
      selected = n
      dirty = true
    },
    turn(delta) {
      target += delta
      dirty = true
    },
    zoom(f) {
      zoom = T.MathUtils.clamp(zoom + f, 0.73, 1.46)
      dirty = true
    },
    reset() {
      target = Math.round(target / (2 * Math.PI)) * Math.PI * 2
      tiltTarget = world.tilt ?? 0.545
      zoom = 1
      dirty = true
    },
  }
}
