import * as T from 'three'
import { type Shop, type V, brass, contact, halo, batchStatic } from './atelier'

// Angles are measured from the rear of the building toward the right.
function arc(
  parent: T.Group,
  s: Shop,
  mat: string,
  r: number,
  h: number,
  y: number,
  a: number,
  b: number,
  width: number,
) {
  const geo = s.reuse('arc' + [r, h, a, b, width].join(':'), () => {
    const path = new T.Shape()
    path.absarc(0, 0, r, Math.PI / 2 - b, Math.PI / 2 - a, false)
    path.absarc(0, 0, r - width, Math.PI / 2 - a, Math.PI / 2 - b, true)
    path.closePath()
    return new T.ExtrudeGeometry(path, { depth: h, bevelEnabled: false, curveSegments: 72 })
  })
  const mesh = s.mesh(parent, geo, mat, [0, y, 0])
  mesh.rotation.x = -Math.PI / 2
  return mesh
}
function emblem(parent: T.Group, s: Shop, at: V, scale: number, color: string) {
  const mark = s.group(parent, at)
  mark.scale.setScalar(scale)
  for (const sign of [-1, 1]) {
    s.curve(
      mark,
      color,
      [
        [0, -0.21, 0],
        [sign * 0.16, -0.095, 0],
        [sign * 0.39, -0.035, 0],
      ],
      0.038,
    )
    s.curve(
      mark,
      color,
      [
        [sign * 0.025, -0.075, 0],
        [sign * 0.16, 0.045, 0],
        [sign * 0.32, 0.102, 0],
        [sign * 0.32, 0.28, 0],
      ],
      0.036,
    )
    s.stem(mark, color, [sign * 0.39, -0.035, 0], [sign * 0.39, 0.108, 0], 0.037)
  }
  s.oval(mark, color, [0, 0.228, 0], [0.079, 0.079, 0.079])
  return mark
}
function fern(parent: T.Group, s: Shop, at: V, scale: number) {
  const g = s.group(parent, at)
  g.scale.setScalar(scale)
  s.cyl(g, '#b3794f', [0, 0.05, 0], 0.35, 0.1, 0.32)
  s.cyl(g, '#f8ead6', [0, 0.46, 0], 0.463, 0.78, 0.337)
  s.cyl(g, '#d9c09d', [0, 0.846, 0], 0.473, 0.051)
  s.cyl(g, '#533c32', [0, 0.877, 0], 0.407, 0.017)
  for (let i = 0; i < 13; i++) {
    const angle = i * 2.399 + at[0]
    const v = 0.41 + 0.13 * Math.sin(i * 2.37)
    const height = 1.21 + i * 0.086
    const end: V = [Math.cos(angle) * v, height, Math.sin(angle) * v]
    const leaf = s.group(g, end)
    leaf.rotation.y = -angle
    leaf.rotation.z = -0.75 + i * 0.034
    s.stem(g, '#3c7751', [0, 0.77, 0], end, 0.013)
    const shade = ['#226556', '#499269', '#699e55', '#93b965'][i % 4]!
    for (const d of [-1, 1]) {
      const m = s.oval(leaf, shade, [0, 0.174, d * 0.068], [0.044, 0.329, 0.099])
      m.rotation.y = d * 0.39
      m.rotation.x = d * 0.09
    }
    s.stem(leaf, '#9fb76e', [0.046, -0.067, 0], [0.043, 0.392, 0], 0.008)
  }
  contact(g, s, [0, 0.008, 0], 1.36, 1.34, 0.44)
}
function island(parent: T.Group, s: Shop, mini: boolean) {
  const warm = brass(s, '#eab574', '#bc702a', 0.18)
  const line = brass(s, '#adf6db', '#79edc9', 0.58)
  if (mini) {
    s.cyl(parent, '#153835', [0, -0.635, 0], 5.08, 0.33, 4.85)
    s.cyl(parent, '#186758', [0, -0.403, 0], 5.306, 0.29, 5.27)
    s.cyl(parent, '#ffedce', [0, -0.161, 0], 5.4, 0.23, 5.34)
    halo(parent, s, [0, -0.539, 0], 5.262, 0.036, warm)
    halo(parent, s, [0, -0.301, 0], 5.304, 0.026, line)
    halo(parent, s, [0, -0.048, 0], 5.368, 0.035, '#fff6de')
    contact(parent, s, [0, -0.88, 0.31], 14.6, 13, 0.37)
  } else {
    // Continue the carpet beyond the dais in the wide-angle and high shots.
    s.cyl(parent, '#234c49', [0, -0.38, 0], 17, 0.5)
    s.cyl(parent, '#246459', [0, -0.105, 0], 8.5, 0.075)
    halo(parent, s, [0, -0.061, 0], 5.87, 0.024, warm)
    halo(parent, s, [0, -0.056, 0], 6.03, 0.018, '#95c8af')
    halo(parent, s, [0, -0.058, 0], 7.29, 0.028, '#267864')
    arc(parent, s, '#183e3b', 9.4, 9, -0.24, -2.36, 2.36, 0.26)
  }
  s.cyl(parent, '#ebd3aa', [0, -0.082, 0], 5.35, 0.13)
  halo(parent, s, [0, -0.006, 0], 5.02, 0.014, warm)
  halo(parent, s, [0, -0.003, 0], 4.92, 0.02, '#fff1cd')
  s.cyl(parent, '#1b7066', [0, -0.02, 0], 4.52, 0.056)
  halo(parent, s, [0, 0.011, 0], 4.43, 0.021, '#d8ba83')
  halo(parent, s, [0, 0.012, 0], 4.33, 0.012, '#b2d8be')
  return { warm, line }
}

// The same grain is painted once and sampled along the grain direction of each
// piece. Fine rings and a satin bump catch light as the visitor rotates the model.
function veneer(s: Shop, colors: string[], vertical = false) {
  const tile = document.createElement('canvas')
  tile.width = 512
  tile.height = 256
  const ctx = tile.getContext('2d')
  if (!ctx) return
  ctx.fillStyle = '#f8f7f5'
  ctx.fillRect(0, 0, 512, 256)
  const tau = Math.PI * 2
  for (let i = -10; i < 273; i++) {
    const phase = 0.11 * i + Math.sin(i * 0.317) * 0.64
    const distance = (i + 33) * 0.49
    ctx.strokeStyle = i % 4 === 0 ? '#ffffff72' : i % 3 === 0 ? '#663a2731' : '#4c331617'
    ctx.lineWidth = 0.24 + 0.76 * (0.5 + 0.5 * Math.cos(distance))
    ctx.beginPath()
    for (let x = 0; x <= 512; x += 4) {
      const u = (x * tau) / 512
      const y =
        i +
        3.15 * Math.sin(u + phase) +
        0.48 * Math.sin(u * 5 + phase) +
        0.24 * Math.sin(u * 11 + i)
      if (!x) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  const map = new T.CanvasTexture(tile)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  if (vertical) {
    map.rotation = Math.PI * 0.5
    map.repeat.set(2.5, 0.37)
  }
  for (const color of colors) {
    const mat = s.color(color)
    mat.map = map
    mat.bumpMap = map
    mat.bumpScale = 0.018
    mat.roughness = 0.53
  }
}

export function auditorium(scene: T.Scene, s: Shop, mini: boolean) {
  const room = s.group(scene)
  const { warm, line } = island(room, s, mini)
  const light = brass(s, '#fff4c9', '#ffd289', 0.77)
  const emerald = '#124e47'
  const oak = '#cf8d58'
  const deep = '#0c3c39'
  veneer(s, ['#f5c780', '#cc8c58', '#854a31'])
  veneer(s, ['#e2ae75', '#cb8a55'], true)
  // Walnut acoustic fins set into a curved double wall. The cutaway stays open to the audience.
  const span = mini ? 1.49 : 2.14
  arc(room, s, deep, 5.26, mini ? 3.3 : 6, 0, -span, span, 0.254)
  arc(room, s, oak, 5.295, 0.095, mini ? 3.3 : 6, -span, span, 0.376)
  arc(room, s, light, 5.011, 0.044, mini ? 3.229 : 5.911, -span + 0.028, span - 0.028, 0.103)
  for (const side of [-1, 1]) {
    const wing = s.group(room)
    const amount = mini ? 20 : 33
    for (let i = 0; i < amount; i++) {
      const a = side * (0.61 + i * 0.043)
      const h = mini ? 3.22 + 0.68 * Math.cos(i * 0.145) : 6.1
      const slat = s.box(
        wing,
        i % 3 === 1 ? '#e2ae75' : '#cb8a55',
        [4.91 * Math.sin(a), h / 2, -4.91 * Math.cos(a)],
        [0.133, h, 0.198],
        0.024,
      )
      slat.rotation.y = -a
    }
    const sconce = s.group(room)
    sconce.rotation.y = -side * 0.966
    const h = mini ? 2.8 : 3.04
    s.box(sconce, deep, [0, h, -4.72], [0.364, 1.464, 0.095], 0.043)
    s.box(sconce, warm, [0, h, -4.65], [0.131, 1.28, 0.139], 0.047)
    s.cyl(sconce, light, [0, h, -4.53], 0.093, 1.085).castShadow = false
    for (const sign of [-1, 1]) s.cyl(sconce, warm, [0, h + sign * 0.553, -4.53], 0.121, 0.106)
    if (mini) {
      // A continuous edge made of stacked bands. The old nested sectors shared
      // their end caps, so the front-facing section flickered at the cut line.
      const skin = s.group(room)
      skin.rotation.y = -side * 1.04
      let height = 0
      for (const [finish, thickness, radius] of [
        [deep, 0.215, 5.345],
        [warm, 0.04, 5.36],
        [emerald, 1.238, 5.35],
        [warm, 0.036, 5.356],
        ['#f5e6c7', 1.226, 5.342],
        [warm, 0.047, 5.36],
        ['#f5e6c7', 0.184, 5.342],
      ] as const) {
        arc(skin, s, finish, radius, thickness, height, -0.482, 0.482, radius - 5.264)
        height += thickness
      }
      for (let i = -2; i <= 2; i++)
        s.stem(skin, warm, [i * 0.212, 1.051, -5.365], [i * 0.212, 0.647, -5.365], 0.018)
      // Wrap the edge in one rounded stile rather than overlaying front plates.
      const edge = s.group(room)
      edge.rotation.y = -side * 1.506
      s.box(edge, deep, [0, 1.624, -5.153], [0.219, 3.248, 0.492], 0.073)
      s.box(edge, oak, [0, 3.267, -5.153], [0.238, 0.098, 0.517], 0.039)
      s.box(edge, warm, [side * 0.114, 1.62, -5.152], [0.026, 3.083, 0.064], 0.011)
    } else {
      const wallEnd = s.group(room)
      wallEnd.rotation.y = -side * span
      s.box(wallEnd, oak, [0, 2.99, -5.133], [0.242, 6.08, 0.35], 0.05)
      s.box(wallEnd, light, [side * 0.128, 3.04, -5.148], [0.036, 5.92, 0.056], 0.014)
    }
    fern(room, s, [side * 3.93, 0.01, -1.63], 1.24)
    fern(room, s, [side * 4.48, 0.01, 0.31], 0.76)
  }
  // Recessed arched proscenium with warm brass edging, inlaid book motif.
  const wall = s.group(room, [0, 0, -3.386])
  for (const [i, [r, color]] of (
    [
      [3.66, '#f4e5c9'],
      [3.51, '#bd8d51'],
      [3.43, '#215e56'],
      [3.24, '#184f49'],
      [2.99, '#0f423f'],
    ] as [number, string][]
  ).entries()) {
    const a = s.cyl(wall, color, [0, 1.13, 0.105 * i], r, 0.19)
    // The semicircle rises from the vertical side panels.
    a.geometry = s.reuse(
      'archway',
      () => new T.CylinderGeometry(1, 1, 1, 96, 1, false, -Math.PI * 0.5, Math.PI),
    )
    a.rotation.x = -Math.PI / 2
    s.box(wall, color, [0, 0.562, i * 0.105], [r * 2, 1.134, 0.188], 0)
  }
  for (const [r, c, z, th] of [
    [3.453, light, 0.282, 0.032],
    [3.16, warm, 0.427, 0.025],
    [2.93, '#407468', 0.539, 0.015],
  ] as [number, string, number, number][]) {
    const g = s.reuse('half' + r, () => new T.TorusGeometry(r, th, 8, 86, Math.PI))
    const m = s.mesh(wall, g, c, [0, 1.13, z])
    m.castShadow = false
    for (const side of [-1, 1]) s.stem(wall, c, [side * r, 0.02, z], [side * r, 1.14, z], th)
  }
  emblem(wall, s, [0, 3.48, 0.58], 1.25, light)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++)
      s.box(
        wall,
        warm,
        [side * (1.11 - 0.062 * i), 3.478 - i * 0.087, 0.57],
        [1.13 - 0.156 * i, 0.018, 0.012],
        0,
      )
    for (let i = 0; i < 6; i++)
      s.cyl(
        wall,
        '#236057',
        [side * (1.25 + 0.254 * i), 1.29, 0.55],
        0.028,
        1.94 - 0.45 * Math.cos(i * 1.98),
      )
  }
  // Continuous oval desk with inset profile and hand-spaced tambour.
  const desk = s.group(room, [0, 0, 0.88])
  const layer = (color: string, r: number, d: number, y: number, h: number) => {
    const m = s.cyl(desk, color, [0, y, 0], r, h)
    m.scale.z = d
    m.geometry = s.reuse('deskArc', () => new T.CylinderGeometry(1, 1, 1, 96))
    return m
  }
  contact(desk, s, [0, 0.019, 0.17], 9.4, 2.91, 0.6)
  layer('#342820', 4.211, 0.97, 0.085, 0.158)
  layer(emerald, 4.22, 0.925, 0.487, 0.798)
  s.box(desk, emerald, [0, 0.47, 0], [7.7, 0.822, 1.19], 0.24)
  for (let i = 0; i <= 80; i++) {
    const a = (i / 80) * Math.PI
    const fluted = s.cyl(
      desk,
      i % 2 === 0 ? '#236459' : '#1f5b52',
      [4.219 * Math.cos(a), 0.456, 0.919 * Math.sin(a)],
      0.031,
      0.62,
    )
    fluted.castShadow = false
  }
  layer(warm, 4.252, 0.953, 0.147, 0.046)
  layer(line, 4.266, 0.947, 0.821, 0.046)
  layer('#854a31', 4.339, 1.02, 0.892, 0.081)
  s.box(desk, '#d19058', [0, 0.944, 0], [7.59, 0.139, 1.58], 0.066)
  layer('#cc8c58', 4.435, 1.15, 0.947, 0.117)
  layer('#f5c780', 4.438, 1.153, 1.002, 0.041)
  for (let i = -1; i <= 1; i++) contact(desk, s, [i * 2.29, 1.025, 0.17], 2.25, 1.2, 0.34)
  const plate = s.cyl(desk, warm, [0, 0.48, 0.966], 0.287, 0.03)
  plate.rotation.x = Math.PI / 2
  s.cyl(desk, deep, [0, 0.48, 0.989], 0.264, 0.035).rotation.x = Math.PI / 2
  emblem(desk, s, [0, 0.45, 1.022], 0.474, light)
  if (mini) {
    // Presenter lectern with a sloped tablet, two brass risers and a three-step entry.
    const lectern = s.group(room, [0, 0.02, 3.44])
    s.box(lectern, '#0c3c39', [0, 0.061, 0], [1.4, 0.127, 0.86], 0.06)
    for (const side of [-1, 1])
      s.box(lectern, warm, [side * 0.509, 0.585, 0], [0.078, 1.022, 0.427])
    s.box(lectern, '#875234', [0, 0.585, 0], [0.967, 0.999, 0.405])
    s.box(lectern, '#d59461', [0, 1.094, 0], [1.51, 0.134, 0.852], 0.052).rotation.x = 0.13
    s.box(lectern, '#163942', [0, 1.184, 0.009], [0.919, 0.058, 0.601]).rotation.x = 0.13
    s.box(lectern, '#6fb5ac', [0, 1.218, 0.014], [0.833, 0.024, 0.526]).rotation.x = 0.13
    s.curve(
      lectern,
      deep,
      [
        [0.57, 1.17, 0.01],
        [0.53, 1.455, 0.032],
        [0.379, 1.54, 0.062],
      ],
      0.018,
    )
    s.oval(lectern, deep, [0.351, 1.54, 0.068], [0.092, 0.052, 0.045])
    emblem(lectern, s, [0, 0.65, 0.229], 0.695, light)
    contact(lectern, s, [0, 0.003, 0.08], 2.89, 1.9, 0.46)
    for (let i = 0; i < 3; i++) {
      const w = 1.94 + 0.32 * i
      s.box(
        room,
        i === 1 ? '#dcac70' : '#f2d49e',
        [0, -0.174 - 0.193 * i, 5.28 + 0.247 * i],
        [w, 0.207, 0.55],
        0.058,
      )
      s.box(room, warm, [0, -0.187 - 0.193 * i, 5.549 + 0.247 * i], [w - 0.109, 0.029, 0.026], 0)
    }
    for (const side of [-1, 1]) {
      const railing = s.group(room)
      railing.rotation.y = side * 0.47
      const offset = side < 0 ? 1.4 : -2.85
      arc(railing, s, '#116258', 5.095, 0.283, -0.026, offset, offset + 1.45, 0.139)
      arc(railing, s, warm, 5.119, 0.045, 0.257, offset, offset + 1.45, 0.173)
    }
  }
  batchStatic(room, s)
}

// A physical reading station. Each sheet has its own pivot and responds to the active scene.
export function archiveScene(scene: T.Scene, s: Shop) {
  const base = s.group(scene)
  const { warm, line } = island(base, s, true)
  const ink = '#123e3a',
    ivory = '#fffbec'
  s.cyl(base, '#d6b17b', [0, 0.163, 0], 3.978, 0.268)
  s.cyl(base, ivory, [0, 0.327, 0], 3.927, 0.075)
  s.cyl(base, ink, [0, 0.409, 0], 3.752, 0.094)
  halo(base, s, [0, 0.463, 0], 3.52, 0.025, line)
  arc(base, s, '#21685c', 4.799, 1.125, 0, -1.428, 1.428, 0.219)
  arc(base, s, warm, 4.829, 0.057, 1.13, -1.44, 1.44, 0.265)
  for (let i = -12; i <= 12; i++) {
    const a = 0.11 * i
    s.cyl(base, ivory, [4.597 * Math.sin(a), 0.551, -4.597 * Math.cos(a)], 0.039, 1)
  }
  for (let i = 0; i < 3; i++) {
    const tile = s.group(base, [0.31 * Math.cos(i * 2), 0.55 + i * 0.176, 0.191 * Math.sin(i)])
    tile.rotation.y = (i - 1) * 0.093
    s.box(tile, [warm, ivory, '#b4e0c7'][i]!, [0, 0, 0], [4.72, 0.15, 2.676], 0.069)
  }
  const g = s.group(scene, [0, 2.647, -0.87])
  g.rotation.y = -0.12
  g.rotation.x = -0.085
  s.box(g, '#98cbb7', [0.224, 0.156, -0.195], [3.01, 3.796, 0.17], 0.075).rotation.z = -0.21
  s.box(g, ivory, [0, 0, 0], [3.033, 3.829, 0.169], 0.077)
  s.box(g, ink, [-0.95, 1.308, 0.1], [0.437, 0.149, 0.042])
  s.box(g, warm, [-0.395, 1.308, 0.1], [0.437, 0.149, 0.042])
  for (let i = 0; i < 4; i++)
    s.box(
      g,
      i === 0 ? ink : '#8faea4',
      [-0.221 + 0.231 * (i % 2), 0.796 - i * 0.232, 0.1],
      [1.854 + 0.453 * (i % 2), i === 0 ? 0.123 : 0.065, 0.048],
    )
  for (let i = 0; i < 7; i++) {
    const h = 0.398 + i * 0.127 + Math.sin(i * 1.432) * 0.248
    s.box(
      g,
      i === 6 ? '#d58042' : '#2a9477',
      [-0.978 + i * 0.317, -1.447 + h / 2, 0.092],
      [0.218, h, 0.124],
      0.035,
    )
  }
  const film = s.group(scene, [-2.579, 2.172, 0.436])
  film.rotation.y = 0.497
  film.rotation.x = -0.069
  s.box(film, '#173c38', [0, 0, 0], [3.247, 2.188, 0.279], 0.132)
  s.box(film, '#268575', [0, 0.046, 0.149], [2.96, 1.725, 0.046])
  const play = s.cyl(film, ivory, [0, 0.011, 0.19], 0.582, 0.082)
  play.rotation.x = Math.PI / 2
  const tri = s.mesh(
    film,
    s.reuse('tri', () => new T.CylinderGeometry(0.32, 0.32, 0.105, 3)),
    ink,
    [0.045, 0.015, 0.278],
  )
  tri.rotation.x = Math.PI / 2
  tri.rotation.y = Math.PI / 2
  s.box(film, '#93d9bc', [0, -0.838, 0.185], [2.763, 0.043, 0.049])
  s.box(film, '#fcce77', [-0.654, -0.838, 0.21], [1.47, 0.068, 0.071])
  s.oval(film, ivory, [0.072, -0.838, 0.23], [0.095, 0.095, 0.095])
  const table = s.group(scene, [2.513, 2.026, 0.494])
  table.rotation.y = -0.502
  table.rotation.x = -0.114
  s.box(table, '#f3bf72', [0, 0, 0], [2.742, 2.557, 0.213], 0.093)
  s.box(table, ivory, [0, 0, 0.128], [2.516, 2.325, 0.069])
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 3; j++)
      s.box(
        table,
        !i ? '#406da6' : i === 3 ? '#b8d6e7' : '#d6e3ed',
        [(j - 1) * 0.737, 0.858 - i * 0.41, 0.189],
        [0.632, 0.275, 0.04],
      )
  const voice = s.group(scene, [0.07, 1.211, 2.096])
  voice.rotation.x = -0.241
  s.box(voice, ink, [0, 0, 0], [4.229, 1.047, 0.381], 0.182)
  const wave = Array.from({ length: 37 }, (_, i) =>
    s.box(voice, i < 23 ? '#72fac9' : '#f9c991', [(i - 18) * 0.1, 0, 0.216], [0.05, 0.757, 0.059]),
  )
  const beam = s.group(scene, [0, 2, 1.332])
  s.box(beam, line, [0, 0, 0], [7.83, 0.044, 0.06])
  for (const a of [-1, 1]) s.oval(beam, warm, [a * 3.901, 0, 0], [0.097, 0.097, 0.097])
  batchStatic(base, s)
  batchStatic(g, s)
  batchStatic(table, s)
  return (time: number) => {
    g.position.y = 2.724 + 0.126 * Math.sin(time)
    film.position.y = 2.232 + 0.114 * Math.sin(time + 2.267)
    table.position.y = 2.179 + 0.115 * Math.sin(time + 4.487)
    beam.position.y = 2.799 + 1.331 * Math.sin(time * 0.833)
    wave.forEach(
      (bar, i) =>
        (bar.scale.y =
          0.119 +
          0.793 * Math.abs(Math.cos(i * 4.99 + time * 1.399) * Math.sin(i * 0.877 + time * 2.319))),
    )
  }
}

export function atlasScene(scene: T.Scene, s: Shop) {
  const base = s.group(scene)
  const { warm, line } = island(base, s, true)
  const glow = brass(s, '#ffe9ab', '#ffb450', 0.7)
  const blue = brass(s, '#81cafd', '#4486fc', 0.34)
  const ink = '#073b39'
  s.cyl(base, '#f8e8cb', [0, 0.227, 0], 3.97, 0.44, 4.28)
  s.cyl(base, ink, [0, 0.475, 0], 3.763, 0.14)
  s.cyl(base, '#126359', [0, 0.668, 0], 2.411, 0.243)
  for (const [i, r] of [1.1, 1.434, 1.818, 2.411, 3.116, 3.612].entries())
    halo(base, s, [0, i < 4 ? 0.8 : 0.555, 0], r, 0.028, i % 2 ? warm : line)
  const chart = s.group(scene, [0, 2.57, 0])
  const root = s.group(chart)
  const crystal = s.mesh(
    root,
    s.reuse('emerald', () => new T.IcosahedronGeometry(0.854, 1)),
    '#0f9078',
    [0, 0, 0],
  )
  crystal.material.flatShading = true
  const outer = s.mesh(
    root,
    s.reuse('outer', () => new T.IcosahedronGeometry(0.932, 1)),
    line,
    [0, 0, 0],
  )
  outer.material = s.color('#7efed5')
  outer.material.wireframe = true
  for (let i = 0; i < 3; i++) {
    const m = halo(chart, s, [0, 0, 0], 1.243 + i * 0.168, 0.028, i === 1 ? glow : line)
    m.rotation.set(0.61 + i * 0.742, 0.4, i * 1.13)
  }
  const planets: T.Group[] = []
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.26
    const b: V = [3.44 * Math.cos(a), 1.19 * Math.sin(a * 2 + 0.76), 3.033 * Math.sin(a)]
    const col = [line, glow, blue, '#ffac74'][i % 4]!
    const g = s.group(chart, b)
    planets.push(g)
    s.oval(g, col, [0, 0, 0], [0.318, 0.318, 0.318])
    halo(g, s, [0, 0, 0], 0.492, 0.035, col).rotation.z = 0.489 + i
    const path: V[] = [[0, 0, 0], [b[0] * 0.639, b[1] * 0.73 + 0.32, b[2] * 0.469], b]
    s.curve(chart, col, path, 0.036)
    for (let j = 0; j < 3; j++) {
      const a = (j / 3) * Math.PI * 2 + i
      const end: V = [0.817 * Math.sin(a), 0.661 * Math.sin(a * 2 + 0.442), 0.82 * Math.cos(a)]
      s.stem(g, col, [0, 0, 0], end, 0.018)
      s.oval(g, col, end, [0.128, 0.128, 0.128])
    }
  }
  batchStatic(base, s)
  return (time: number) => {
    root.rotation.set(0.11 * time, 0.412 * time, 0.193 * time)
    chart.rotation.y = 0.127 * time
    planets.forEach((g, i) => (g.rotation.y = time * 0.243 + i))
  }
}
