import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { judges, type Role } from '@/defense/core'

type V = [number, number, number]
type Shape = T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
type Backdrop = T.Group | T.Scene
export interface Stage {
  focus: (r: Role) => void
  speak: (speaking: boolean) => void
  closeup: (close: boolean) => void
  dispose: () => void
}

// Reusable primitives keep the room light enough for an integrated GPU. World Y is vertical.
function workshop() {
  const colors = new Map<string, T.MeshStandardMaterial>()
  const geometries = new Map<string, T.BufferGeometry>()
  function reuse(key: string, create: () => T.BufferGeometry) {
    if (!geometries.has(key)) geometries.set(key, create())
    return geometries.get(key)!
  }
  function color(id: string) {
    if (!colors.has(id))
      colors.set(id, new T.MeshStandardMaterial({ color: id, roughness: 0.71, metalness: 0.02 }))
    return colors.get(id)!
  }
  function group(parent: Backdrop, at: V = [0, 0, 0]) {
    const g = new T.Group()
    g.position.set(...at)
    parent.add(g)
    return g
  }
  function mesh(
    g: Backdrop,
    geo: T.BufferGeometry,
    mat: string | T.MeshStandardMaterial,
    at: V,
  ): Shape {
    const m = new T.Mesh(geo, typeof mat === 'string' ? color(mat) : mat)
    m.position.set(...at)
    m.receiveShadow = true
    m.castShadow = true
    g.add(m)
    return m
  }
  function oval(g: Backdrop, mat: string, at: V, size: V, rot = 0) {
    const m = mesh(
      g,
      reuse('ball', () => new T.SphereGeometry(1, 24, 18)),
      mat,
      at,
    )
    m.scale.set(...size)
    m.rotation.z = rot
    return m
  }
  function box(g: Backdrop, mat: string, at: V, size: V, round = 0.025) {
    return mesh(
      g,
      reuse('box' + size.join('/') + '@' + round, () =>
        round ? new RoundedBoxGeometry(...size, 2, round) : new T.BoxGeometry(...size),
      ),
      mat,
      at,
    )
  }
  function ring(g: Backdrop, mat: string, at: V, r: number, t: number) {
    return mesh(
      g,
      reuse('ring' + r + '/' + t, () => new T.TorusGeometry(r, t, 7, 44)),
      mat,
      at,
    )
  }
  function cyl(
    g: Backdrop,
    mat: string | T.MeshStandardMaterial,
    at: V,
    r: number,
    h: number,
    b = r,
  ) {
    const m = mesh(
      g,
      reuse('cylinder' + b / r, () => new T.CylinderGeometry(1, b / r, 1, 36)),
      mat,
      at,
    )
    m.scale.set(r, h, r)
    return m
  }
  function stem(g: Backdrop, mat: string, a: V, b: V, r: number) {
    const v = new T.Vector3(...a),
      w = new T.Vector3(...b)
    const m = cyl(g, mat, v.clone().lerp(w, 0.5).toArray(), r, v.distanceTo(w))
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), w.sub(v).normalize())
    return m
  }
  function curve(g: Backdrop, mat: string, points: V[], r: number) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    return mesh(
      g,
      reuse(
        'tube' + points.flat().join('/') + '@' + r,
        () => new T.TubeGeometry(path, 24, r, 8, false),
      ),
      mat,
      [0, 0, 0],
    )
  }
  return {
    group,
    color,
    mesh,
    oval,
    box,
    ring,
    cyl,
    stem,
    curve,
    dispose() {
      for (const m of colors.values()) m.dispose()
      for (const geo of geometries.values()) geo.dispose()
    },
  }
}
type Shop = ReturnType<typeof workshop>

function professor(parent: T.Scene, id: Role, at: number, shop: Shop) {
  const { group, oval, box, ring, cyl, curve, stem } = shop
  const base = group(parent, [at, 0, -0.08])
  const tech = id === 'tech',
    data = id === 'data'
  const face = data ? '#ffccab' : tech ? '#efaf82' : '#f6bd90'
  const hair = data ? '#362735' : tech ? '#49444b' : '#673a26'
  const accent = data ? '#614249' : tech ? '#cbc2b9' : '#8c5036'
  const suit = data ? '#147459' : tech ? '#213c60' : '#e8c79b'
  const edge = data ? '#369576' : tech ? '#3c587d' : '#ffeacf'
  const shirt = tech || data ? '#fff4dc' : '#cc622d'
  const dark = '#2f1e1e'
  const chair = group(base, [0, 0.93, -0.42])
  box(chair, '#c3a57d', [0, 0.1, -0.04], [1.45, 1.57, 0.28], 0.14)
  box(chair, '#fff0d4', [0, 0.11, 0.018], [1.39, 1.51, 0.28], 0.14)
  box(chair, '#ebccb2', [0, -0.48, 0.27], [1.32, 0.21, 0.84], 0.1)
  // Tailored jacket, lapels, shirt and articulated arms.
  const body = group(base, [0, 1.19, 0])
  body.rotation.y = -at * 0.045
  oval(body, suit, [0, -0.03, 0], [0.565, 0.59, 0.333])
  oval(body, shirt, [0, 0.14, 0.208], [0.247, 0.376, 0.164])
  cyl(body, face, [0, 0.48, 0.04], 0.181, 0.34)
  for (const side of [-1, 1]) {
    const s = side
    box(body, edge, [s * 0.211, 0.181, 0.296], [0.165, 0.594, 0.068], 0.029).rotation.z = -s * 0.36
    box(body, '#fff7ea', [s * 0.126, 0.382, 0.289], [0.146, 0.224, 0.065]).rotation.z = s * 0.49
    const wrist: V = [s * (s < 0 ? 0.37 : 0.28), -0.04, 0.683]
    const elbow: V = [s * 0.62, -0.024, 0.27]
    const shoulder: V = [s * 0.411, 0.26, 0.024]
    oval(body, suit, shoulder, [0.188, 0.193, 0.214])
    stem(body, suit, shoulder, elbow, 0.187)
    oval(body, suit, elbow, [0.186, 0.182, 0.175])
    stem(body, suit, elbow, wrist, 0.168)
    oval(body, suit, wrist, [0.145, 0.152, 0.14])
    oval(body, shirt, [wrist[0] - 0.038 * s, -0.047, 0.727], [0.133, 0.131, 0.11])
    const hand = group(body, [wrist[0] - 0.145 * s, -0.062, 0.797])
    hand.rotation.y = -s * 0.34
    oval(hand, face, [0, 0, 0], [0.167, 0.096, 0.122])
    for (let k = 0; k < 4; k++)
      oval(
        hand,
        face,
        [-s * (0.107 - (k % 3) * 0.006), -0.016, k * 0.04 - 0.049],
        [0.089, 0.065, 0.035],
      )
    oval(hand, face, [-s * 0.04, 0.05, 0.06], [0.087, 0.048, 0.053], s * 0.34)
  }
  if (!data && !tech) {
    stem(body, '#dd8534', [0.081, -0.118, 0.91], [0.364, 0.36, 0.78], 0.023)
    stem(body, dark, [0.071, -0.134, 0.915], [0.094, -0.101, 0.904], 0.013)
  } else if (data) {
    for (let i = 0; i < 9; i++)
      oval(
        body,
        '#fff2da',
        [(i - 4) * 0.039, 0.239 + 0.006 * (i - 4) ** 2, 0.38],
        [0.024, 0.024, 0.021],
      )
  }
  // Oversized designer-toy heads with separate hair masses, eyes and facial features.
  const head = group(base, [0, 2.12, 0])
  const eyes: T.Group[] = []
  const ears = group(head)
  for (const s of [-1, 1]) {
    oval(ears, face, [s * 0.506, -0.04, 0.011], [0.105, 0.143, 0.078])
    oval(ears, '#df8965', [s * 0.544, -0.035, 0.066], [0.042, 0.077, 0.028])
    if (data) oval(ears, '#fff5db', [s * 0.558, -0.148, 0.118], [0.045, 0.045, 0.047])
  }
  if (data) {
    oval(head, hair, [0, 0.096, -0.11], [0.681, 0.663, 0.532])
    oval(head, hair, [0, -0.205, -0.152], [0.69, 0.45, 0.41])
    for (const s of [-1, 1]) {
      oval(head, hair, [s * 0.51, -0.062, -0.053], [0.202, 0.521, 0.312], s * 0.09)
      oval(head, accent, [s * 0.58, 0.052, 0.062], [0.107, 0.373, 0.156], s * 0.08)
    }
  }
  oval(head, face, [0, 0.015, 0], [0.534, 0.582, 0.476])
  oval(head, hair, [0, 0.279, -0.09], [0.584, 0.462, 0.494])
  for (const s of [-1, 1]) {
    oval(head, tech ? accent : hair, [s * 0.481, 0.184, 0.081], [0.093, 0.23, 0.222], -0.16 * s)
    oval(head, hair, [s * 0.438, 0.301, 0.165], [0.122, 0.221, 0.207], s * 0.15)
  }
  if (data) {
    oval(head, hair, [-0.229, 0.472, 0.286], [0.392, 0.196, 0.176], 0.52)
    oval(head, hair, [0.304, 0.428, 0.243], [0.341, 0.158, 0.17], -0.77)
    oval(head, accent, [-0.234, 0.55, 0.42], [0.29, 0.068, 0.054], 0.51)
  } else {
    for (let k = 0; k < 5; k++) {
      const t = (k - 2) * 0.158
      oval(head, hair, [t, 0.509 + 0.063 * Math.cos(k * 1.16), 0.266], [0.198, 0.174, 0.227], 0.46)
    }
    oval(head, hair, [-0.243, 0.503, 0.344], [0.316, 0.153, 0.158], 0.42)
    oval(head, tech ? '#77737a' : accent, [-0.217, 0.578, 0.426], [0.239, 0.049, 0.064], 0.39)
    if (!tech) oval(head, hair, [0.275, 0.546, 0.235], [0.188, 0.214, 0.21], -0.62)
  }
  for (const s of [-1, 1]) {
    const eye = group(head, [s * 0.197, 0.006, 0.44])
    eyes.push(eye)
    eye.rotation.y = s * 0.32
    oval(eye, dark, [0, 0, 0], [0.045, 0.072, 0.037])
    oval(eye, '#fffafa', [-0.012, 0.031, 0.03], [0.012, 0.014, 0.011])
    curve(
      head,
      hair,
      [
        [s * 0.124, 0.157, 0.442],
        [s * 0.205, 0.179, 0.413],
        [s * 0.282, 0.151, 0.38],
      ],
      0.018,
    )
    oval(
      head,
      data ? '#f18e73' : '#e99268',
      [s * 0.322, -0.113, 0.358],
      [0.071, 0.03, 0.018],
    ).rotation.y = 0.63 * s
    if (tech) {
      const rim = ring(head, '#302a2b', [s * 0.217, 0.006, 0.474], 0.169, 0.016)
      rim.rotation.y = 0.21 * s
      rim.scale.y = 0.91
      stem(head, '#302a2b', [s * 0.38, 0.04, 0.448], [s * 0.546, 0.07, 0.041], 0.013)
    }
  }
  if (tech)
    curve(
      head,
      '#302a2b',
      [
        [-0.06, 0.031, 0.499],
        [0, 0.055, 0.509],
        [0.06, 0.031, 0.499],
      ],
      0.016,
    )
  oval(head, face, [0, -0.064, 0.47], [0.062, 0.065, 0.062])
  const mouth = group(head, [0, -0.192, 0.442])
  curve(
    mouth,
    data ? '#a53639' : '#713729',
    [
      [-0.107, 0.029, -0.007],
      [-0.057, 0.004, 0.009],
      [0, -0.003, 0.014],
      [0.057, 0.004, 0.009],
      [0.107, 0.029, -0.007],
    ],
    0.012,
  )
  const lip = oval(mouth, '#8c3e30', [0, -0.004, 0.013], [0.058, 0.003, 0.011])
  // Desk microphone, notes, and a softly lit indicator for the current speaker.
  const desk = group(base, [0, 1.02, 1.04 + Math.abs(at) * -0.032])
  const mx = tech ? 0.697 : -0.694
  cyl(desk, '#303e41', [mx, 0.029, 0.064], 0.112, 0.069, 0.15)
  curve(
    desk,
    '#344345',
    [
      [mx, 0.051, 0.064],
      [mx, 0.31, 0.05],
      [mx, 0.44, -0.038],
      [mx * 0.867, 0.573, -0.21],
    ],
    0.021,
  )
  const mic = oval(desk, '#222b30', [mx * 0.864, 0.584, -0.216], [0.079, 0.079, 0.115])
  mic.rotation.x = 0.69
  const led = cyl(desk, '#ec9560', [mx, 0.083, 0.064], 0.052, 0.016)
  box(desk, '#fff7ea', [0, 0.006, 0.016], [0.78, 0.032, 0.474], 0.014)
  for (let i = 0; i < 3; i++)
    box(desk, '#a6b8b7', [0, 0.026, 0.041 + i * 0.055], [0.5 - i * 0.02, 0.004, 0.009], 0)
  if (tech) {
    const laptop = group(desk, [-0.27, 0, 0.169])
    box(laptop, '#99aeb3', [0, 0.055, -0.147], [0.966, 0.048, 0.543])
    const screen = box(laptop, '#b2c0c9', [0, 0.291, 0.15], [0.999, 0.589, 0.05], 0.025)
    screen.rotation.x = 0.17
    oval(laptop, '#f7f6f0', [0, 0.288, 0.18], [0.058, 0.058, 0.012])
  } else {
    cyl(desk, '#eeeee1', [0.707, 0.137, 0.013], 0.098, 0.269, 0.087)
    ring(desk, '#e2a858', [0.707, 0.272, 0.013], 0.093, 0.01).rotation.x = Math.PI / 2
    cyl(desk, '#805537', [0.707, 0.27, 0.013], 0.086, 0.012)
    ring(desk, '#f3eada', [0.807, 0.154, 0.012], 0.06, 0.015)
  }
  return { head, eyes, lip, led, base, at, id }
}

function furniture(scene: T.Scene, shop: Shop) {
  const { box, oval, ring, stem, cyl, group, color } = shop
  box(scene, '#d2dfca', [0, -0.24, -1], [32, 0.3, 19], 0)
  box(scene, '#badfcd', [0, 2, -3.25], [32, 11, 0.2], 0)
  box(scene, '#93d9bf', [-3.3, 1, -2.94], [6.7, 7, 0.35], 0.15)
  for (let i = 0; i < 22; i++) {
    box(
      scene,
      i % 2 ? '#e1ab6d' : '#d9a371',
      [2.75 + 0.226 * i, 1.3, -2.32],
      [0.167, 8, 0.16],
      0.026,
    )
  }
  // Curved wall arches and a raised orbit emblem.
  for (const [i, r] of [5.43, 4.82, 4.04].entries()) {
    const arc = oval(
      scene,
      ['#e5f6df', '#84cdb6', '#c4ebd4'][i]!,
      [0.09, -0.4, -2.3 + 0.2 * i],
      [r, r, 0.23],
    )
    arc.castShadow = false
  }
  const art = group(scene, [0, 2.57, -1.578])
  for (const s of [-1, 1]) {
    const orbit = ring(art, '#e5f4e2', [0, 0, 0], 2.478, 0.017)
    orbit.scale.y = 0.32
    orbit.rotation.z = 0.293 * s
    oval(art, '#f9ebbd', [s * 2.17, 0.238, 0], [0.092, 0.092, 0.09])
    oval(art, '#91c5ae', [s * 1.255, -0.367, 0.04], [0.074, 0.074, 0.068])
  }
  for (const sign of [-1, 1]) {
    const plant = group(scene, [sign * 4.04, 0, -1.04])
    cyl(plant, '#d9b896', [0, 0.49, 0], 0.451, 0.99, 0.35)
    cyl(plant, '#ffefd9', [0, 0.52, 0], 0.441, 0.98, 0.34)
    cyl(plant, '#81664b', [0, 1.02, 0], 0.394, 0.05)
    for (let i = 0; i < 8; i++) {
      const side = Math.cos(i * 2.502)
      const depth = Math.sin(i * 2.502)
      const end: V = [side * 0.32, 1.43 + i * 0.193, depth * 0.191]
      stem(plant, '#558656', [0, 0.804, 0], end, 0.019)
      const leaf = oval(
        plant,
        ['#8bb655', '#6f9d58', '#67964c', '#a8c56a'][i % 4]!,
        [side * 0.483, end[1] + 0.093, depth * 0.293],
        [0.178, 0.364, 0.06],
        -side * 0.951,
      )
      leaf.rotation.y = depth * 0.726
    }
  }
  // Dark green cylindrical apron, continuous oak top and light inlay.
  const panel = group(scene, [0, 0.469, 0.917])
  const section = (mat: string, width: number, height: number, depth: number, y: number) => {
    const body = cyl(panel, mat, [0, y, 0], width * 0.5, height)
    body.scale.z = depth * 0.5
    return body
  }
  box(panel, '#135746', [0, 0, 0], [7.58, 0.989, 1.095], 0.29)
  section('#0c5548', 8.55, 0.991, 1.54, 0)
  for (let i = 0; i <= 76; i++) {
    const a = (Math.PI * i) / 76
    const rib = cyl(panel, '#257465', [4.234 * Math.cos(a), 0, 0.762 * Math.sin(a)], 0.033, 0.862)
    rib.castShadow = false
  }
  section('#663a24', 8.62, 0.067, 1.634, -0.488)
  section('#b5ffd8', 8.58, 0.048, 1.571, 0.375)
  color('#b5ffd8').emissive.set('#2ee2b3')
  box(panel, '#e9ae72', [0, 0.476, 0], [7.983, 0.124, 1.401], 0.061)
  section('#edb478', 8.911, 0.124, 1.91, 0.475)
  section('#ffc98f', 8.916, 0.033, 1.94, 0.54)
}
export function mount(
  canvas: HTMLCanvasElement,
  role: Role,
  onPick: (r: Role) => void,
  onFailure: () => void,
): Stage {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: false,
    antialias: true,
    powerPreference: 'low-power',
  })
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene()
  scene.background = new T.Color('#cae9dd')
  const camera = new T.PerspectiveCamera(24, 2, 0.1, 50)
  const shop = workshop()
  const light = new T.DirectionalLight('#fff3de', 2.05)
  light.castShadow = true
  light.position.set(-4, 7, 5)
  light.shadow.mapSize.set(1024, 1024)
  Object.assign(light.shadow.camera, { near: 0.5, far: 24, left: -5, right: 5, top: 5, bottom: -4 })
  light.shadow.normalBias = 0.013
  light.shadow.bias = -0.0002
  const rim = new T.DirectionalLight('#fff6d4', 1.72)
  rim.position.set(2.3, 3.5, -4)
  const fill = new T.DirectionalLight('#d8f2ff', 0.78)
  fill.position.set(3, 1, 3)
  scene.add(light, rim, fill, new T.HemisphereLight('#fffcf4', '#ead5bf', 1.7))
  furniture(scene, shop)
  const panel = judges.map((j, i) => professor(scene, j.id, (i - 1) * 2.29, shop))
  const halo = shop.ring(scene, '#fffadc', [0, 2.04, -0.921], 0.993, 0.022)
  halo.material.emissive.set('#ffeaa7')
  const focusLight = new T.PointLight('#fff5cc', 1.85, 3.2)
  scene.add(focusLight)
  const active = shop.color('#00b37e')
  active.emissive.set('#26e77b')
  const passive = shop.color('#6f8483')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const current = { role, close: false, speaking: false }
  const cast = new T.Raycaster()
  const aim = new T.Vector2()
  function hit(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect()
    aim.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
    aim.y = 1 - ((e.clientY - rect.top) / rect.height) * 2
    cast.setFromCamera(aim, camera)
    let item = cast.intersectObjects(
      panel.map((x) => x.base),
      true,
    )[0]?.object as T.Object3D | undefined | null
    while (item && item.parent !== scene) item = item.parent
    return panel.find((x) => x.base === item)?.id
  }
  let offset = 0
  function hover(e: PointerEvent) {
    if (e.pointerType === 'touch') return
    canvas.style.cursor = hit(e) ? 'pointer' : 'default'
    offset = T.MathUtils.clamp(aim.x, -1, 1)
  }
  function leave() {
    offset = 0
  }
  function click(e: PointerEvent) {
    const id = hit(e)
    if (id) onPick(id)
  }
  let frame = 0,
    last = 0,
    alive = true,
    visible = true,
    dirty = true
  let targetX = 0,
    orbit = 0,
    detail = 0
  const motion = (t: number) => {
    if (!alive || !visible || document.hidden) return
    frame = requestAnimationFrame(motion)
    if ((reduce.matches && !dirty) || (!dirty && t - last < 40)) return
    const first = !last
    const dt = Math.min(0.125, (t - last) / 1000)
    const mix = reduce.matches || first ? 1 : 1 - Math.exp(-8 * dt)
    const time = reduce.matches ? 0 : t / 1000
    last = t
    dirty = false
    const x = panel.find((v) => v.id === current.role)!.at
    targetX = T.MathUtils.lerp(targetX, x, mix)
    detail = T.MathUtils.lerp(detail, current.close ? 1 : 0, mix)
    orbit = T.MathUtils.lerp(orbit, reduce.matches ? 0 : offset * 0.51, mix * 0.56)
    const z = Math.max(7.51, 4.24 / camera.aspect / Math.tan((camera.fov * Math.PI) / 360))
    camera.position.set(
      targetX * (0.25 + 0.65 * detail) + orbit,
      2.363 - 0.15 * detail,
      z * (1 - detail * 0.39),
    )
    camera.lookAt(targetX * (0.06 + 0.918 * detail), 1.668 + 0.28 * detail, 0)
    halo.position.x = x
    focusLight.position.set(x, 2.57, -0.68)
    for (const [i, p] of panel.entries()) {
      const isActive = current.role === p.id
      p.head.rotation.y = -p.at * 0.07 + Math.sin(time * 0.71 + i) * 0.045 + orbit * 0.121
      p.head.rotation.x =
        (isActive && current.speaking ? 0.067 : 0.033) *
        Math.sin(time * (isActive ? 2.414 : 1.247) + i)
      p.head.rotation.z = Math.cos(i * 2 + time * 0.69) * 0.035
      const blink = (time + i * 1.167 + 1.76) % 4.47
      for (const eye of p.eyes)
        eye.scale.y = blink > 0.16 ? 1 : Math.max(0.035, Math.abs(blink - 0.08) * 12.5)
      p.lip.scale.y =
        isActive && current.speaking ? 0.016 + 0.024 * Math.abs(Math.sin(time * 11)) : 0.002
      p.led.material = isActive ? active : passive
    }
    try {
      renderer.render(scene, camera)
    } catch {
      onFailure()
    }
  }
  function start() {
    cancelAnimationFrame(frame)
    if (alive && !document.hidden && visible) {
      dirty = true
      last = 0
      frame = requestAnimationFrame(motion)
    }
  }
  const observer = new ResizeObserver(() => {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(1.7, window.devicePixelRatio || 1, 1600 / w))
    renderer.setSize(w, h, false)
    start()
  })
  observer.observe(canvas)
  const viewport = new IntersectionObserver((v) => {
    visible = !!v[0]?.isIntersecting
    start()
  })
  viewport.observe(canvas)
  canvas.addEventListener('pointermove', hover)
  canvas.addEventListener('pointerleave', leave)
  canvas.addEventListener('pointerup', click)
  canvas.addEventListener('webglcontextlost', onFailure)
  document.addEventListener('visibilitychange', start)
  return {
    focus(r) {
      current.role = r
      dirty = true
    },
    speak(s) {
      current.speaking = s
      dirty = true
    },
    closeup(v) {
      current.close = v
      dirty = true
    },
    dispose() {
      alive = false
      cancelAnimationFrame(frame)
      observer.disconnect()
      viewport.disconnect()
      canvas.removeEventListener('pointermove', hover)
      canvas.removeEventListener('pointerleave', leave)
      canvas.removeEventListener('pointerup', click)
      canvas.removeEventListener('webglcontextlost', onFailure)
      document.removeEventListener('visibilitychange', start)
      light.shadow.dispose()
      shop.dispose()
      renderer.dispose()
    },
  }
}
