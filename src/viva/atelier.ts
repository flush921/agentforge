import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { type Role } from '@/defense/core'

export type V = [number, number, number]
type Shape = T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
type Backdrop = T.Group | T.Scene
// Reusable primitives keep the room light enough for an integrated GPU. World Y is vertical.
export function workshop() {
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
    reuse,
    color,
    mesh,
    oval,
    box,
    ring,
    cyl,
    stem,
    curve,
    dispose() {
      const textures = new Set<T.Texture>()
      for (const m of colors.values()) {
        if (m.map) textures.add(m.map)
        if (m.bumpMap) textures.add(m.bumpMap)
        m.dispose()
      }
      for (const map of textures) map.dispose()
      for (const geo of geometries.values()) geo.dispose()
    },
  }
}
export type Shop = ReturnType<typeof workshop>

export function professor(parent: Backdrop, id: Role, at: number, shop: Shop) {
  const { group, oval, box, ring, cyl, curve, stem } = shop
  const base = group(parent, [at, 0, -0.08])
  const tech = id === 'tech',
    data = id === 'data'
  const face = data ? '#ffccab' : tech ? '#efaf82' : '#f6bd90'
  const hair = data ? '#362735' : tech ? '#49444b' : '#673a26'
  const accent = data ? '#614249' : tech ? '#cbc2b9' : '#8c5036'
  const suit = data ? '#116555' : tech ? '#1a3456' : '#d09254'
  const edge = data ? '#268477' : tech ? '#3c587d' : '#f8d4a3'
  const shirt = tech || data ? '#fff4dc' : '#cc622d'
  const dark = '#2f1e1e'
  const chair = group(base, [0, 0.93, -0.42])
  box(chair, '#845834', [0, 0.1, -0.04], [1.45, 1.57, 0.28], 0.14)
  box(chair, '#dbb58c', [0, 0.11, 0.018], [1.39, 1.51, 0.28], 0.14)
  box(chair, '#ae775a', [0, -0.48, 0.27], [1.32, 0.21, 0.84], 0.1)
  // Tailored jacket, lapels, shirt and articulated arms.
  const shoulders: T.Group[] = [],
    elbows: T.Group[] = [],
    hands: T.Group[] = []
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
    const swivel = group(body, shoulder)
    shoulders.push(swivel)
    const arm = group(swivel, [-shoulder[0], -shoulder[1], -shoulder[2]])
    stem(arm, suit, shoulder, elbow, 0.187)
    oval(arm, suit, elbow, [0.186, 0.182, 0.175])
    const joint = group(arm, elbow)
    elbows.push(joint)
    const lower = group(joint, [-elbow[0], -elbow[1], -elbow[2]])
    stem(lower, suit, elbow, wrist, 0.168)
    oval(lower, suit, wrist, [0.145, 0.152, 0.14])
    oval(lower, shirt, [wrist[0] - 0.038 * s, -0.047, 0.727], [0.133, 0.131, 0.11])
    const hand = group(lower, [wrist[0] - 0.145 * s, -0.062, 0.797])
    hands.push(hand)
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
  // A beveled, inlaid plaque for each desk.
  const tag = group(desk, [0, 0.133, 0.626])
  tag.rotation.x = -0.19
  box(tag, '#946d42', [0, 0, 0], [0.846, 0.26, 0.077], 0.032)
  box(tag, '#ffdd91', [0, 0, 0.026], [0.825, 0.24, 0.04], 0.017)
  box(tag, '#133d39', [0, 0, 0.05], [0.787, 0.214, 0.035], 0.009)
  for (const side of [-1, 1]) oval(tag, '#f5c47b', [side * 0.337, 0, 0.07], [0.015, 0.015, 0.01])
  for (const item of [...eyes, lip, ...shoulders, ...elbows]) item.userData.moving = true
  batchStatic(head, shop)
  batchStatic(body, shop)
  return { head, eyes, lip, led, base, at, id, shoulders, elbows, hands, tag, lift: 0 }
}

// Batch only rigid, immovable objects. Facial joints, controls and shadows remain separate.
export function batchStatic(parent: T.Group, shop: Shop) {
  const buckets = new Map<T.MeshStandardMaterial, Shape[]>()
  parent.updateWorldMatrix(true, true)
  const inverse = parent.matrixWorld.clone().invert()
  parent.traverse((obj) => {
    const m = obj as Shape
    if (
      !m.isMesh ||
      Array.isArray(m.material) ||
      !m.material.isMeshStandardMaterial ||
      m.material.transparent ||
      m.userData.moving
    )
      return
    for (let joint = m.parent; joint && joint !== parent; joint = joint.parent)
      if (joint.userData.moving) return
    const bucket = buckets.get(m.material) ?? []
    bucket.push(m)
    buckets.set(m.material, bucket)
  })
  const matrix = new T.Matrix4()
  for (const [mat, list] of buckets) {
    if (list.length < 4) continue
    const geo = shop.reuse('static' + parent.uuid + mat.uuid, () => {
      const positions: number[] = [],
        normals: number[] = [],
        uvs: number[] = [],
        indices: number[] = []
      const point = new T.Vector3(),
        normalMatrix = new T.Matrix3()
      for (const m of list) {
        const g = m.geometry,
          original = positions.length / 3
        const pos = g.getAttribute('position'),
          norm = g.getAttribute('normal'),
          tex = mat.map ? g.getAttribute('uv') : undefined
        matrix.multiplyMatrices(inverse, m.matrixWorld)
        normalMatrix.getNormalMatrix(matrix)
        for (let k = 0; k < pos.count; k++) {
          point.fromBufferAttribute(pos, k).applyMatrix4(matrix)
          positions.push(point.x, point.y, point.z)
          point.fromBufferAttribute(norm, k).applyNormalMatrix(normalMatrix)
          normals.push(point.x, point.y, point.z)
          if (mat.map) uvs.push(tex?.getX(k) ?? 0, tex?.getY(k) ?? 0)
        }
        const size = g.index?.count ?? pos.count
        for (let k = 0; k < size; k++) indices.push(original + (g.index?.getX(k) ?? k))
      }
      const merged = new T.BufferGeometry()
      merged.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
      merged.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
      if (mat.map) merged.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
      merged.setIndex(indices)
      return merged
    })
    for (const m of list) m.removeFromParent()
    const merged = shop.mesh(parent, geo, mat, [0, 0, 0])
    merged.castShadow = list.some((m) => m.castShadow)
  }
}

export function graphic(
  parent: Backdrop,
  shop: Shop,
  at: V,
  w: number,
  h: number,
  px: number,
  py: number,
  paint: (ctx: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement('canvas')
  canvas.width = px
  canvas.height = py
  const ctx = canvas.getContext('2d')
  if (ctx) paint(ctx)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const material = new T.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  })
  const mesh = new T.Mesh(
    shop.reuse('graphic' + w + '/' + h, () => new T.PlaneGeometry(w, h)),
    material,
  )
  mesh.position.set(...at)
  parent.add(mesh)
  return mesh
}
export function releaseGraphics(scene: T.Scene) {
  scene.traverse((o) => {
    const m = (o as T.Mesh).material
    if (m instanceof T.MeshBasicMaterial) {
      m.map?.dispose()
      m.dispose()
    }
  })
}
export function contact(parent: Backdrop, shop: Shop, at: V, w: number, d: number, strength = 0.3) {
  const shade = graphic(parent, shop, at, w, d, 96, 96, (ctx) => {
    const g = ctx.createRadialGradient(48, 48, 0, 48, 48, 48)
    g.addColorStop(0, 'rgba(10,38,34,' + strength + ')')
    g.addColorStop(0.57, 'rgba(13,34,33,' + strength * 0.57 + ')')
    g.addColorStop(1, 'rgba(18,51,46,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 96, 96)
  })
  shade.rotation.x = -Math.PI / 2
  shade.renderOrder = 1
  return shade
}
export function brass(shop: Shop, shade: string, emission: string, power = 0.32) {
  const m = shop.color(shade)
  m.metalness = 0.25
  m.roughness = 0.34
  m.emissive.set(emission)
  m.emissiveIntensity = power
  return shade
}
export function halo(
  parent: Backdrop,
  shop: Shop,
  at: V,
  radius: number,
  thickness: number,
  shade: string,
) {
  const m = shop.ring(parent, shade, at, radius, thickness)
  m.rotation.x = Math.PI / 2
  m.castShadow = false
  return m
}
