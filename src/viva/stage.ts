import * as T from 'three'
import { judges, type Role } from '@/defense/core'
import { workshop, professor, graphic, releaseGraphics } from './atelier'
import { auditorium, archiveScene, atlasScene } from './studio-scenes'
import { type Space, type Angle } from './stage-view'

import { podium } from './rehearsal/podium'
export interface Stage {
  project: (text: string) => void
  focus: (r: Role) => void
  speak: (speaking: boolean) => void
  raise: (raised: boolean) => void
  angle: (angle: Angle) => void
  turn: (direction: number) => void
  display: (mode: Space) => void
  dispose: () => void
}

export function mount(
  canvas: HTMLCanvasElement,
  role: Role,
  onPick: (r: Role) => void,
  onFailure: () => void,
  gallery?: Space,
  onReady?: () => void,
): Stage {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: !!gallery,
    antialias: true,
    powerPreference: 'low-power',
  })
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.NeutralToneMapping
  renderer.toneMappingExposure = 1.03
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  const scene = new T.Scene()
  if (!gallery) scene.background = new T.Color('#103d3a')
  const camera = new T.PerspectiveCamera(
    gallery ? 12 : 25,
    2,
    gallery ? 24 : 0.42,
    gallery ? 130 : 70,
  )
  const s = workshop()
  let platform: ReturnType<typeof podium> | undefined
  let script = ''
  const key = new T.DirectionalLight('#fff0d4', 2.32)
  key.castShadow = true
  key.position.set(-4.7, 9, 6.25)
  key.shadow.mapSize.set(1536, 1536)
  Object.assign(key.shadow.camera, {
    near: 0.5,
    far: 27,
    left: -6.1,
    right: 6.1,
    top: 6.1,
    bottom: -5.5,
  })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias = 0.014
  key.shadow.bias = -0.00026
  key.shadow.radius = 3
  const rim = new T.DirectionalLight('#ffdbac', 2.01)
  rim.position.set(3.4, 4.6, -6)
  const soft = new T.DirectionalLight('#d6efff', 1.06)
  soft.position.set(4, 1, 3)
  const ambient = new T.HemisphereLight('#fffcf2', '#e4d5bb', 1.49)
  scene.add(key, rim, soft, ambient)
  const panel: ReturnType<typeof professor>[] = []
  // Keep the renderer and the active image across changes of exhibit. Each model
  // is assembled at most once per visit, sharing the light rig and the canvas.
  type Display = { root: T.Scene; update?: (time: number) => void }
  // The judges and the podium are siblings. Hiding the judges must leave
  // the shared lights, the reverse view and the scene itself visible.
  const hall = new T.Scene()
  scene.add(hall)
  const exhibits: Partial<Record<Space, Display>> = { hall: { root: hall } }
  function exhibit(mode: Space): Display {
    const ready = exhibits[mode]
    if (ready) return ready
    const root = new T.Scene()
    scene.add(root)
    const update = mode === 'archive' ? archiveScene(root, s) : atlasScene(root, s)
    return (exhibits[mode] = { root, update })
  }
  const sequence: Space[] = ['hall', 'archive', 'atlas']
  let slide: { from: Space; direction: number; fraction: number } | undefined
  let queued: Space | undefined
  const angles: Record<Space, number> = { hall: 0.301, archive: -0.121, atlas: 0.173 }
  const stageHeight: Record<Space, number> = { hall: 1, archive: 1.103, atlas: 1.103 }
  if (gallery && gallery !== 'hall') {
    hall.visible = false
    exhibit(gallery)
  }
  function display(mode: Space) {
    if (!gallery) return
    queued = undefined
    if (gallery === mode) return
    if (slide) {
      if (slide.from === mode) {
        // Reverse the same arc, including the camera interpolation. A quick
        // change of mind never has to finish travelling to the wrong scene.
        slide = { from: gallery, direction: -slide.direction, fraction: 1 - slide.fraction }
        gallery = mode
        dirty = true
      } else if (
        slide.fraction < 0.18 &&
        Math.sign(sequence.indexOf(mode) - sequence.indexOf(slide.from)) === slide.direction
      ) {
        // Still out of view. Skip a superseded intermediate destination.
        exhibit(gallery).root.visible = false
        exhibit(mode).root.visible = false
        gallery = mode
        dirty = true
      } else queued = mode
      return
    }
    const from = gallery
    gallery = mode
    // Do not let a queued scene appear at the origin during the last frame
    // of the previous slide. It becomes visible only after placement.
    const incoming = exhibit(mode).root
    incoming.visible = false
    const direction = Math.sign(sequence.indexOf(mode) - sequence.indexOf(from))
    if (!reduce.matches) canvas.setAttribute('data-crossing', '')
    slide = { from, direction, fraction: 0 }
    desired = rise = 0
    dirty = true
  }
  {
    auditorium(hall, s, !!gallery)
    for (const [i, j] of judges.entries()) {
      const p = professor(hall, j.id, (i - 1) * 2.29, s)
      panel.push(p)
      graphic(p.tag, s, [0, 0, 0.074], 0.598, 0.175, 256, 76, (ctx) => {
        ctx.font = '600 52px "Microsoft YaHei", sans-serif'
        ctx.fillStyle = '#ffe7b2'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(j.title, 128, 41, 236)
      })
    }
  }
  const lamp = new T.PointLight('#ffebbd', 2.19, 3.5)
  const fill = new T.PointLight('#83ffe3', 2.93, 6.1)
  fill.position.set(0.34, 3.02, -2.117)
  scene.add(lamp, fill)
  const lit = s.color('#00a67a'),
    off = s.color('#80674d')
  lit.emissive.set('#60ffc4')
  lit.emissiveIntensity = 0.84
  const bar = panel.length
    ? s.box(hall, '#8bffcc', [0, 0.806, 1.871], [1.274, 0.042, 0.043], 0.019)
    : undefined
  if (bar) {
    bar.castShadow = false
    bar.material.emissive.set('#72ffd2')
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const current = { role, angle: 'panel' as Angle, speaking: false, raised: false }
  const raycaster = new T.Raycaster()
  const aim = new T.Vector2()
  // Seat volumes also cover the space between the eyes, microphones and nameplates.
  const seats = panel.map((p) => ({
    role: p.id,
    bounds: new T.Box3(
      new T.Vector3(p.at - 0.788, 0.949, -0.51),
      new T.Vector3(p.at + 0.788, 2.89, 1.372),
    ),
  }))
  const intersection = new T.Vector3()
  function hit(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect()
    aim.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
    aim.y = 1 - ((e.clientY - rect.top) / rect.height) * 2
    if (!panel.length || !hall.visible || slide || (gallery && gallery !== 'hall')) return
    raycaster.setFromCamera(aim, camera)
    let distance = Infinity,
      selected: Role | undefined
    for (const seat of seats) {
      if (!raycaster.ray.intersectBox(seat.bounds, intersection)) continue
      const d = intersection.distanceToSquared(raycaster.ray.origin)
      if (d < distance) {
        selected = seat.role
        distance = d
      }
    }
    return selected
  }
  let yaw = 0,
    pitch = 0,
    desired = 0,
    rise = 0,
    offset = 0,
    over = 0
  let pointer:
    { id: number; x: number; y: number; prev: number; tilt: number; moved: boolean } | undefined
  const maxTurn = gallery ? 1.23 : 0.395
  function press(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0) return
    pointer = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      prev: desired,
      tilt: rise,
      moved: false,
    }
  }
  function move(e: PointerEvent) {
    if (pointer?.id === e.pointerId) {
      const dx = e.clientX - pointer.x,
        dy = e.clientY - pointer.y
      if (Math.hypot(dx, dy) > 5) {
        pointer.moved = true
        if (!canvas.hasPointerCapture(e.pointerId)) canvas.setPointerCapture(e.pointerId)
      }
      if (pointer.moved) {
        desired = T.MathUtils.clamp(
          pointer.prev - (dx / Math.max(1, canvas.clientWidth)) * 2.67,
          -maxTurn,
          maxTurn,
        )
        rise = T.MathUtils.clamp(
          pointer.tilt + (dy / Math.max(1, canvas.clientHeight)) * 0.58,
          -0.137,
          0.213,
        )
        dirty = true
        canvas.style.cursor = 'grabbing'
      }
      return
    }
    if (e.pointerType === 'touch') return
    canvas.style.cursor = hit(e) ? 'pointer' : 'grab'
    offset = T.MathUtils.clamp(aim.x, -1, 1)
    over = T.MathUtils.clamp(aim.y, -1, 1)
  }
  function leave() {
    offset = 0
    over = 0
    if (pointer && !pointer.moved) pointer = undefined
  }
  function cancel() {
    pointer = undefined
    canvas.style.cursor = 'grab'
  }
  function release(e: PointerEvent) {
    if (pointer?.id !== e.pointerId) return
    const tap = !pointer.moved
    cancel()
    if (tap) {
      const r = hit(e)
      if (r) onPick(r)
    }
  }
  let frame = 0,
    last = 0,
    alive = true,
    visible = true,
    dirty = true,
    targetX = 0,
    close = 0,
    loft = 0,
    shadowTime = 0
  let arrival = gallery ? 0 : 1
  let posed = 0,
    dolly = 0
  let elapsed = 0,
    painted = false
  function motion(t: number) {
    if (!alive || !visible || document.hidden) return
    frame = requestAnimationFrame(motion)
    if ((reduce.matches && !dirty && !slide) || (!dirty && t - last < (slide || pointer ? 15 : 31)))
      return
    const dt = last ? Math.min(0.12, (t - last) / 1000) : 1 / 60
    last = t
    elapsed += dt
    const time = reduce.matches ? 0 : elapsed
    const damp = reduce.matches ? 1 : 1 - Math.exp(-dt * 7.3)
    const x = panel.find((p) => p.id === current.role)?.at ?? 0
    const drag =
      desired +
      (reduce.matches || pointer
        ? 0
        : offset * 0.037 + (gallery ? Math.sin(0.392 * time) * 0.035 : 0))
    targetX = T.MathUtils.lerp(targetX, x, damp)
    yaw = T.MathUtils.lerp(yaw, drag, damp)
    pitch = T.MathUtils.lerp(pitch, rise + (reduce.matches ? 0 : over * 0.036), damp)
    close = T.MathUtils.lerp(close, current.angle === 'portrait' ? 1 : 0, damp)
    loft = T.MathUtils.lerp(loft, current.angle === 'loft' ? 1 : 0, damp)
    posed = T.MathUtils.lerp(posed, current.speaking ? 1 : 0, damp)
    arrival = reduce.matches ? 0 : Math.max(0, arrival - dt * 0.883)
    const entry = arrival * arrival * (3 - 2 * arrival)
    const tan = Math.tan((camera.fov * Math.PI) / 360)
    if (gallery) {
      if (slide)
        slide.fraction = reduce.matches
          ? 1
          : Math.min(1, slide.fraction + dt / (queued ? 0.29 : 0.66))
      const phase = slide?.fraction ?? 1
      const t = phase * phase * (3 - 2 * phase)
      const from = slide?.from ?? gallery
      const distance =
        Math.max(
          T.MathUtils.lerp(from === 'hall' ? 4.87 : 4.62, gallery === 'hall' ? 4.87 : 4.62, t) +
            Math.abs(pitch) * 3.4,
          6.08 / camera.aspect,
        ) / tan
      const depth = Math.max(1, Math.floor(distance / 6) * 6 - 15)
      if (camera.near !== depth) {
        camera.near = depth
        camera.far = depth + 46
        camera.updateProjectionMatrix()
      }
      const azimuth = yaw + T.MathUtils.lerp(angles[from], angles[gallery], t)
      const altitude =
        T.MathUtils.lerp(from === 'hall' ? 0.274 : 0.298, gallery === 'hall' ? 0.274 : 0.298, t) +
        pitch
      const horizontal = Math.cos(altitude) * distance
      const height = T.MathUtils.lerp(stageHeight[from], stageHeight[gallery], t)
      camera.position.set(
        horizontal * Math.sin(azimuth),
        height + distance * Math.sin(altitude),
        horizontal * Math.cos(azimuth),
      )
      camera.lookAt(0, height, 0)
      const incoming = exhibit(gallery)
      incoming.update?.(time)
      if (slide) {
        const outgoing = exhibit(slide.from)
        outgoing.update?.(time)
        // Follow the camera's local right and forward axes. Both exhibits
        // travel on the same curved track; the far ends recede, turn and dip.
        // Only rigid transforms and a uniform scale are applied to the models.
        const direction = slide.direction
        const reach = distance * tan * camera.aspect + 6.55
        const sin = Math.sin(azimuth),
          cos = Math.cos(azimuth)
        const move = (item: Display, phaseOffset: number) => {
          const p = phaseOffset * direction
          const u = Math.abs(p)
          const arc = p * (10.3 + (reach - 10.3) * u * u)
          const recess = 6.6 * u ** 1.42
          const retreat = recess * Math.cos(altitude)
          const lift = 0.34 * Math.sin(u * Math.PI) - 0.63 * u * u
          item.root.position.set(
            arc * cos - retreat * sin,
            lift - recess * Math.sin(altitude),
            -arc * sin - retreat * cos,
          )
          item.root.rotation.y = -0.58 * p
          item.root.scale.setScalar(1 - 0.24 * u)
        }
        move(outgoing, -t)
        move(incoming, 1 - t)
        incoming.root.visible = true
        renderer.shadowMap.needsUpdate = true
        if (phase >= 1) {
          outgoing.root.visible = false
          outgoing.root.position.set(0, 0, 0)
          outgoing.root.rotation.y = 0
          outgoing.root.scale.setScalar(1)
          canvas.removeAttribute('data-crossing')
          slide = undefined
          if (queued) display(queued)
        }
      }
    } else {
      const audience = current.angle === 'audience'
      if (audience && !platform) {
        platform = podium(scene, s)
        platform.project(script)
      }
      if (platform) platform.root.visible = audience
      hall.visible = !audience
      const stageFocus =
        !reduce.matches && current.angle === 'panel' && current.speaking && !pointer ? 1 - entry : 0
      dolly = T.MathUtils.lerp(dolly, stageFocus, 1 - Math.exp(-dt * 3.45))
      const distance =
        (Math.max(1.816, 3.981 / camera.aspect) * (1 - close) * (1 - 0.066 * dolly) +
          Math.max(1.139, 1.62 / camera.aspect) * close +
          loft * 0.969 +
          entry * 0.932) /
        tan
      const pan = yaw * 0.614 + entry * 0.231 + 0.136 * loft
      const elevation = 0.116 + pitch * 0.503 + 0.274 * loft + 0.148 * entry - 0.026 * close
      camera.position.set(
        targetX * (0.158 + 0.658 * close + 0.187 * dolly) + distance * Math.sin(pan),
        1.66 + distance * Math.sin(elevation),
        distance * Math.cos(pan) * Math.cos(elevation),
      )
      camera.lookAt(
        targetX * (0.051 + 0.923 * close + 0.094 * dolly),
        1.628 + 0.082 * dolly + 0.303 * close - 0.116 * loft,
        0,
      )
    }
    if (platform?.root.visible) {
      const z = Math.max(1.831, 3.89 / camera.aspect) / tan
      camera.position.set(0.4 + yaw * 3, 2.01 + pitch * 1.8, z + entry * 2)
      camera.lookAt(0, 1.557, -0.7)
      platform.animate(time, posed)
    }
    lamp.position.set(targetX, 2.896, -0.84)
    lamp.intensity = 1.927 + posed * 1.18
    if (bar) {
      bar.position.x = targetX
      bar.position.z = 0.88 + 0.96 * Math.sqrt(1 - (targetX / 4.26) ** 2) + 0.025
      bar.rotation.y = targetX * 0.073
      bar.scale.x = 1 + 0.088 * posed * Math.sin(time * 9.4)
    }
    for (const [i, p] of panel.entries()) {
      const active = current.role === p.id
      const speaking = active ? posed : 0
      const nod = 0.5 - 0.5 * Math.cos(time * 3.1 + i)
      const gaze = T.MathUtils.clamp((targetX - p.at) * 0.077, -0.37, 0.37)
      p.head.rotation.y =
        -p.at * 0.056 +
        Math.sin(time * 0.721 + i) * 0.046 +
        yaw * 0.183 +
        (active ? 0 : gaze * (0.46 + 0.44 * posed))
      p.head.rotation.x =
        0.026 * Math.cos(time * 1.824 + i) +
        speaking * 0.101 * nod +
        (active ? 0 : Math.pow(0.5 + 0.5 * Math.cos(time * 0.829 + 2 * i), 9) * 0.183)
      p.head.rotation.z = Math.cos(i * 2 + time * 0.721) * 0.029 + speaking * 0.025
      p.head.position.y = 2.12 + 0.011 * Math.sin(time * 1.702 + i)
      const blink = (time + i * 1.167 + 1.76) % 4.47
      for (const eye of p.eyes)
        eye.scale.y = blink > 0.16 ? 1 : Math.max(0.035, Math.abs(blink - 0.08) * 12.5)
      p.lip.scale.y = active
        ? 0.003 +
          speaking * (0.009 + 0.033 * Math.abs(Math.sin(time * 11.411) * Math.sin(time * 3.173)))
        : 0.002
      // Move the arm from the shoulder, then turn the palm toward the speaker.
      // Each seat settles independently when a different judge takes the floor.
      const wantsFloor = active && current.raised && !gallery
      const lift = (p.lift = T.MathUtils.lerp(p.lift, wantsFloor ? 1 : 0, damp))
      const swing = (1.69 + 0.034 * Math.sin(time * 3.1)) * lift
      p.shoulders[0]!.rotation.z = -swing
      const gesture = !gallery && current.angle === 'panel' ? 0.62 : 0
      p.elbows[0]!.rotation.set(
        T.MathUtils.lerp(-speaking * (0.086 + 0.251 * nod + gesture), -1.48, lift),
        T.MathUtils.lerp(-speaking * 0.129, -0.89, lift),
        swing,
        'ZXY',
      )
      p.hands[0]!.rotation.y = T.MathUtils.lerp(0.34, -0.79, lift)
      p.elbows[1]!.rotation.x = -speaking * 0.069 * (1 - nod)
      p.led.material = active ? lit : off
    }
    if (t - shadowTime > 115 && !reduce.matches) {
      renderer.shadowMap.needsUpdate = true
      shadowTime = t
    }
    dirty = false
    try {
      renderer.render(scene, camera)
      if (!painted) {
        painted = true
        onReady?.()
      }
    } catch {
      alive = false
      onFailure()
    }
  }
  function start() {
    cancelAnimationFrame(frame)
    if (alive && visible && !document.hidden) {
      dirty = true
      last = 0
      frame = requestAnimationFrame(motion)
    }
  }
  let viewWidth = 0,
    viewHeight = 0,
    viewRatio = 0
  function layout() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h || !alive) return
    const ratio = Math.min(1.86, window.devicePixelRatio || 1, 1760 / w)
    if (w === viewWidth && h === viewHeight && ratio === viewRatio) return
    viewWidth = w
    viewHeight = h
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    if (ratio !== viewRatio) renderer.setPixelRatio(ratio)
    viewRatio = ratio
    renderer.setSize(w, h, false)
    start()
  }
  function relight() {
    const night = document.documentElement.dataset.theme === 'night'
    ambient.color.set(night ? '#c1daf0' : '#fffcf2')
    ambient.groundColor.set(night ? '#9ca8ca' : '#e4d5bb')
    ambient.intensity = night ? 1.05 : 1.49
    key.color.set(night ? '#ffddac' : '#fff0d4')
    key.intensity = night ? (gallery ? 1.57 : 2.05) : 2.32
    rim.color.set(night ? '#7ac9ff' : '#ffdbac')
    rim.intensity = night ? 2.92 : 2.01
    soft.color.set(night ? '#8fc8ff' : '#d6efff')
    fill.color.set(night ? '#7598ff' : '#83ffe3')
    if (scene.background instanceof T.Color) scene.background.set(night ? '#0e2030' : '#103d3a')
    renderer.shadowMap.needsUpdate = true
    start()
  }
  const cycle = new MutationObserver(relight)
  cycle.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  relight()
  const resize = new ResizeObserver(layout)
  resize.observe(canvas)
  const visibility = new IntersectionObserver((rows) => {
    visible = !!rows[0]?.isIntersecting
    start()
  })
  visibility.observe(canvas)
  const lost = (event: Event) => {
    event.preventDefault()
    alive = false
    onFailure()
  }
  canvas.addEventListener('pointerdown', press)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerleave', leave)
  canvas.addEventListener('pointerup', release)
  canvas.addEventListener('pointercancel', cancel)
  canvas.addEventListener('webglcontextlost', lost)
  document.addEventListener('visibilitychange', start)
  layout()
  return {
    display,
    project(text) {
      script = text
      platform?.project(script)
      dirty = true
    },
    focus(r) {
      current.role = r
      dirty = true
    },
    speak(v) {
      current.speaking = v
      dirty = true
    },
    raise(v) {
      current.raised = v
      dirty = true
    },
    angle(a) {
      if (current.angle !== a) renderer.shadowMap.needsUpdate = true
      current.angle = a
      desired = 0
      rise = 0
      dirty = true
    },
    turn(direction) {
      desired = direction ? T.MathUtils.clamp(desired + direction * 0.328, -maxTurn, maxTurn) : 0
      rise = 0
      dirty = true
    },
    dispose() {
      canvas.removeAttribute('data-crossing')
      alive = false
      cancelAnimationFrame(frame)
      cycle.disconnect()
      resize.disconnect()
      visibility.disconnect()
      canvas.removeEventListener('pointerdown', press)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerleave', leave)
      canvas.removeEventListener('pointerup', release)
      canvas.removeEventListener('pointercancel', cancel)
      canvas.removeEventListener('webglcontextlost', lost)
      document.removeEventListener('visibilitychange', start)
      key.shadow.dispose()
      releaseGraphics(scene)
      s.dispose()
      renderer.dispose()
    },
  }
}
