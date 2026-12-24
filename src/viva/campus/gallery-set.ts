import * as T from 'three'
import { batchStatic, brass, contact, graphic, halo, type Shop, type V } from '../atelier'
import type { Landscape } from '../diorama'

const pi = Math.PI
const ivory = '#fff4da',
  metal = '#d99e54',
  inlay = '#ffdf9a',
  deep = '#133738',
  jade = '#198677',
  brassEdge = '#f1c779'
type Move = (t: number, phase: number, ease: number) => void
function sign(g: T.Group, s: Shop, text: string, at: V, width: number, color = ivory, size = 50) {
  const height = width * (96 / 512)
  const card = graphic(g, s, at, width, height, 512, 96, (c) => {
    c.fillStyle = color
    c.font = 'bold ' + size + 'px "Microsoft YaHei",sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(text, 256, 51, 506)
  })
  card.renderOrder = 2
  return card
}
function plaque(g: T.Group, s: Shop, pages: string[], ink: string) {
  const badge = s.group(g, [0, 0.561, 1.805])
  badge.rotation.x = -0.14
  s.box(badge, metal, [0, 0, -0.029], [2.16, 0.493, 0.105], 0.045)
  s.box(badge, ink, [0, 0, 0.026], [2.095, 0.441, 0.074], 0.033)
  const labels = pages.map((p) => sign(badge, s, p, [0, 0, 0.067], 1.89, inlay, 63))
  return (step: number) =>
    labels.forEach((label, i) => {
      label.visible = i === step + 1
    })
}

// A raised workstation. The three fact cards feed the central draft. The
// review stamp lifts on a rejection and the draft returns for revision.
function desk(parent: T.Group, s: Shop): Move {
  const { group, box, oval, ring } = s
  const board = group(parent, [0, 1.72, -0.065])
  board.rotation.x = -0.16
  const frame = group(board)
  box(frame, deep, [0, 0, -0.15], [2.23, 1.52, 0.356], 0.108)
  box(frame, brassEdge, [0, 0, 0.005], [2.13, 1.42, 0.105], 0.056)
  box(frame, '#154e4a', [0, 0, 0.026], [2.04, 1.357, 0.107], 0.042)
  box(frame, deep, [0, -0.77, -0.32], [0.51, 0.77, 0.305])
  box(frame, jade, [0, -0.9, 0.09], [2.131, 0.153, 0.99], 0.06)
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < 12; i++) {
      box(
        frame,
        ivory,
        [(i - 5.5) * 0.139, -0.811, 0.124 + 0.129 * k],
        [0.107, 0.038, 0.105],
        0.012,
      )
    }
  const leaves = Array.from({ length: 3 }, (_, i) => {
    const chip = group(board, [(i - 1) * 0.747, 1, 0.06])
    box(chip, ivory, [0, 0, 0], [0.551, 0.686, 0.105], 0.045)
    box(chip, [jade, metal, '#4d7ba2'][i]!, [0, 0.188, 0.053], [0.39, 0.121, 0.02], 0.01)
    box(chip, '#849f95', [-0.029, 0.036, 0.054], [0.326, 0.044, 0.025])
    box(chip, '#9eb6a4', [-0.069, -0.078, 0.054], [0.243, 0.044, 0.025])
    box(chip, '#9eb6a4', [-0.033, -0.181, 0.054], [0.319, 0.044, 0.025])
    const a = (i - 1) * 0.16
    chip.rotation.z = -a
    s.curve(
      frame,
      brassEdge,
      [
        [(i - 1) * 0.747, 0.846, 0.127],
        [(i - 1) * 0.61, 0.38, 0.15],
        [0, 0.09, 0.159],
      ],
      0.025,
    )
    return chip
  })
  const pen = group(board)
  pen.position.set(-0.24, -0.17, 0.19)
  box(pen, ivory, [0, 0, 0], [0.841, 0.779, 0.091], 0.045)
  const rows = Array.from({ length: 4 }, (_, i) =>
    box(
      pen,
      i === 0 ? metal : jade,
      [-0.023, 0.222 - i * 0.15, 0.055],
      [i === 3 ? 0.41 : 0.539, 0.058, 0.035],
      0.017,
    ),
  )
  const glass = group(board, [0.376, -0.073, 0.381])
  ring(glass, inlay, [0, 0, 0], 0.36, 0.058)
  ring(glass, metal, [0, 0, -0.049], 0.361, 0.048)
  s.stem(glass, metal, [0.261, -0.271, -0.019], [0.514, -0.527, -0.019], 0.059)
  const lens = oval(glass, '#9de5d7', [0, 0, 0], [0.35, 0.35, 0.041])
  Object.assign(lens.material, {
    transparent: true,
    opacity: 0.39,
    roughness: 0.1,
    depthWrite: false,
  })
  lens.castShadow = false
  const verdict = group(glass)
  const ok = group(verdict)
  s.stem(ok, '#51eebe', [-0.183, 0.028, 0.067], [-0.059, -0.1, 0.067], 0.041)
  s.stem(ok, '#51eebe', [-0.059, -0.1, 0.067], [0.181, 0.145, 0.067], 0.041)
  const alert = group(verdict)
  box(alert, '#ff744d', [0, 0.052, 0.071], [0.079, 0.237, 0.065])
  oval(alert, '#ff744d', [0, -0.154, 0.071], [0.044, 0.044, 0.044])
  const orbital = group(parent, [0, 1.92, -0.06])
  const axis = ring(orbital, brassEdge, [0, 0, 0], 1.608, 0.031)
  axis.scale.y = 0.469
  const dot = oval(orbital, inlay, [0, 0, 0], [0.104, 0.104, 0.104])
  const change = plaque(
    parent,
    s,
    ['任务编排', '三校并行调研', '审校 · 退回', '交回写作', '复核通过'],
    deep,
  )
  batchStatic(frame, s)
  return (t, step, k) => {
    change(step)
    orbital.rotation.set(0.61, 0.13 * Math.sin(t), 0.572 + Math.cos(t * 0.59) * 0.169)
    dot.position.set(1.608 * Math.cos(t * 1.4), 0.754 * Math.sin(t * 1.4), 0)
    leaves.forEach((m, i) => {
      m.position.y +=
        (0.929 + 0.084 * Math.sin(1.85 * t + i) + (step === 0 ? 0.23 : 0) - m.position.y) * k
    })
    ok.visible = step === 3
    alert.visible = step === 1
    glass.position.x +=
      ((step === 1 || step === 3 ? -0.106 : 0.392 + 0.175 * Math.sin(t * 1.8)) - glass.position.x) *
      k
    glass.position.y +=
      ((step === 1 || step === 3 ? -0.076 : -0.13 + 0.156 * Math.cos(t * 2)) - glass.position.y) * k
    glass.scale.setScalar(step === 1 || step === 3 ? 1.233 : 1)
    pen.position.x += ((step === 2 ? -0.53 : -0.203) - pen.position.x) * k
    rows[3]!.material = s.color(step === 1 ? '#e2794d' : step === 3 ? '#16bf91' : jade)
    rows[3]!.scale.x = step >= 2 ? 1.36 : 1
  }
}

function meter(parent: T.Group, s: Shop): Move {
  const { group, box, cyl, ring, oval } = s
  const blue = '#1d6690',
    navy = '#133652',
    sea = '#55cde0'
  const g = group(parent, [0, 1.139, 0])
  for (const side of [-1, 1]) {
    s.curve(
      g,
      blue,
      [
        [side * 0.3, 0.58, 0],
        [side * 0.981, 0.58, 0],
        [side * 1.29, 0.56, 0],
        [side * 1.37, 0.31, 0],
        [side * 1.37, -0.406, 0],
      ],
      0.196,
    )
    cyl(g, metal, [side * 1.37, -0.114, 0], 0.243, 0.154)
    cyl(g, navy, [side * 1.37, -0.256, 0], 0.258, 0.067)
    cyl(g, inlay, [side * 1.035, 0.58, 0], 0.237, 0.151).rotation.z = pi / 2
    for (let i = 0; i < 5; i++)
      box(g, ivory, [side * 1.364, 0.363 - i * 0.096, 0.191], [0.093, 0.025, 0.021])
  }
  const face = group(g, [0, 0.818, 0.046])
  face.rotation.x = -0.167
  cyl(face, navy, [0, 0, 0], 0.975, 0.645).rotation.x = pi / 2
  cyl(face, metal, [0, 0, 0.335], 0.922, 0.112).rotation.x = pi / 2
  cyl(face, ivory, [0, 0, 0.4], 0.837, 0.088).rotation.x = pi / 2
  ring(face, inlay, [0, 0, 0.449], 0.823, 0.024)
  for (let i = 0; i <= 24; i++) {
    const a = (i - 12) * 0.174
    const tick = box(
      face,
      i < 19 ? blue : '#d86145',
      [Math.sin(a) * 0.716, Math.cos(a) * 0.716, 0.45],
      [i % 3 ? 0.023 : 0.043, i % 3 ? 0.082 : 0.146, 0.035],
      0.008,
    )
    tick.rotation.z = -a
  }
  sign(face, s, 'WATER   /   吨', [0, -0.378, 0.463], 0.78, blue, 68)
  const pointer = group(face, [0, 0, 0.478])
  box(pointer, '#e56c44', [0, 0.276, 0], [0.069, 0.692, 0.04], 0.02)
  oval(pointer, navy, [0, 0, 0.025], [0.138, 0.138, 0.087])
  oval(pointer, inlay, [0, 0, 0.082], [0.078, 0.078, 0.055])
  const drop = group(g, [0, 2.094, -0.036])
  oval(drop, sea, [0, -0.027, 0], [0.251, 0.261, 0.251])
  cyl(drop, sea, [0, 0.197, 0], 0.008, 0.443, 0.23)
  oval(drop, '#eafefd', [-0.11, 0.002, 0.211], [0.043, 0.076, 0.03], -0.21)
  const liquid = group(g, [0, -0.342, 0.725])
  box(liquid, navy, [0, 0.027, 0], [1.963, 0.332, 0.18], 0.06)
  const row = Array.from({ length: 12 }, (_, i) =>
    box(liquid, sea, [(i - 5.5) * 0.148, 0.038, 0.092], [0.119, 0.204, 0.05], 0.023),
  )
  const change = plaque(parent, s, ['试点水表', '1 200 吨', '900 吨', '下降 25%'], navy)
  return (t, step, k) => {
    change(step)
    const n = step < 0 ? 10.5 + 1.5 * Math.sin(t) : step === 0 ? 12 : 9
    pointer.rotation.z += (2.088 - n * 0.313 - pointer.rotation.z) * k
    drop.position.y = 2.146 + Math.sin(t * 2.3) * 0.09
    drop.rotation.y = 0.381 * Math.sin(t * 1.81)
    row.forEach((m, i) => {
      m.material = s.color(i < n ? sea : step === 2 ? inlay : '#2c435e')
    })
  }
}

function headphones(parent: T.Group, s: Shop): Move {
  const { group, box, cyl, oval } = s
  const peach = '#e27b48',
    red = '#a84235',
    chestnut = '#572e32'
  const g = group(parent, [0, 1.85, 0])
  const arc = (radius: number, y: number, z: number, r: number, shade: string) => {
    const arc = s.reuse(
      'headset' + radius + ':' + r,
      () => new T.TorusGeometry(radius, r, 18, 66, pi),
    )
    s.mesh(g, arc, shade, [0, y, z])
  }
  arc(1.046, 0.194, 0, 0.131, red)
  arc(1.15, 0.194, 0, 0.058, inlay)
  arc(0.929, 0.193, -0.017, 0.066, chestnut)
  for (const side of [-1, 1]) {
    const piece = group(g, [side * 1.074, -0.283, 0])
    piece.rotation.z = -side * 0.144
    box(piece, metal, [-side * 0.017, 0.452, 0], [0.18, 0.471, 0.22])
    oval(piece, chestnut, [-side * 0.133, -0.037, 0], [0.253, 0.583, 0.479])
    oval(piece, peach, [side * 0.1, -0.01, 0], [0.271, 0.612, 0.512])
    cyl(piece, brassEdge, [side * 0.28, -0.01, 0], 0.396, 0.133).rotation.z = pi / 2
    cyl(piece, ivory, [side * 0.362, -0.01, 0], 0.306, 0.087).rotation.z = pi / 2
    for (let i = 0; i < 3; i++)
      box(
        piece,
        red,
        [side * 0.422, 0.06 * Math.sin(i * 2), 0.107 * (i - 1)],
        [0.04, i === 1 ? 0.295 : 0.188, 0.052],
      )
  }
  const crystal = s.curve(
    g,
    metal,
    [
      [1.366, -0.436, 0.164],
      [1.23, -0.801, 0.484],
      [0.85, -0.931, 0.868],
      [0.401, -0.884, 1.07],
    ],
    0.048,
  )
  crystal.castShadow = false
  oval(g, chestnut, [0.385, -0.878, 1.066], [0.241, 0.134, 0.138])
  const wave = Array.from({ length: 11 }, (_, i) =>
    box(g, i % 3 ? peach : metal, [(i - 5) * 0.113, 0, 0.027], [0.077, 1, 0.113], 0.036),
  )
  const change = plaque(
    parent,
    s,
    ['课堂字幕', '安静 · 97.5%', '嘈杂 · 79%', '复核否定词'],
    chestnut,
  )
  return (t, step, k) => {
    change(step)
    g.rotation.y = Math.sin(t * 0.54) * 0.172 - 0.16
    wave.forEach((m, i) => {
      const envelope = Math.max(0.22, 1 - Math.abs((i - 5) / 6))
      const y =
        step === 1
          ? 0.3 + 0.71 * (0.5 + 0.5 * Math.sin(t * 7 + i * 13.32))
          : 0.14 + envelope * (0.7 + 0.49 * Math.sin(t * 4 + i))
      m.scale.y += (y - m.scale.y) * k
      m.material = s.color(
        step === 1 && i % 3 === 0 ? red : step === 2 && i === 5 ? jade : i % 2 ? peach : inlay,
      )
    })
  }
}

// The turntable moves the physical exhibits. The spectator can still orbit
// and dolly independently, including during a close-up demonstration.
export function gallerySet(scene: T.Scene, s: Shop): Landscape {
  const { group, cyl, box, oval } = s
  const base = group(scene)
  const floor = '#488681'
  const lamp = brass(s, inlay, '#ffbb64', 0.58)
  brass(s, metal, '#ffae4b', 0.087)
  brass(s, brassEdge, '#ffbc61', 0.18)
  brass(s, '#55cde0', '#33defd', 0.16)
  s.color(floor).roughness = 0.26
  s.color(jade).roughness = 0.33
  cyl(base, deep, [0, -0.513, 0], 6.703, 0.383, 6.24)
  cyl(base, metal, [0, -0.291, 0], 6.739, 0.091)
  cyl(base, floor, [0, -0.152, 0], 6.658, 0.228)
  for (const r of [1.04, 2.46, 3.96, 5.721, 6.15, 6.448])
    halo(base, s, [0, -0.028, 0], r, 0.014, r > 6 ? lamp : '#b2cdac')
  for (let i = 0; i < 72; i++) {
    const a = (i * pi) / 36
    box(
      base,
      brassEdge,
      [Math.sin(a) * 6.28, -0.035, Math.cos(a) * 6.28],
      [0.032, 0.019, i % 3 === 0 ? 0.236 : 0.111],
      0,
    ).rotation.y = a
  }
  for (let i = -21; i <= 21; i++) {
    const a = i * 0.069
    const x = 6.42 * Math.sin(a),
      z = -6.42 * Math.cos(a)
    const h = 1.02 + 1.918 * Math.pow(Math.cos(a * 2.38), 2)
    const rod = group(base, [x, 0, z])
    rod.rotation.y = -a
    box(rod, i % 2 ? '#a0c4ab' : '#6a9f94', [0, h / 2, 0], [0.242, h, 0.267], 0.066)
    box(rod, lamp, [0, h, 0.005], [0.243, 0.064, 0.275])
    if (!(i % 3)) box(rod, metal, [0, h * 0.574, 0.132], [0.054, h * 0.729, 0.036])
  }
  for (const r of [2.024, 2.272, 2.53]) {
    const arch = s.reuse('arch' + r, () => new T.TorusGeometry(r, 0.029, 8, 70, pi))
    s.mesh(base, arch, brassEdge, [0, 0.795, -5.682])
  }
  batchStatic(base, s)
  const shine = new T.PointLight('#ffdda1', 6, 12)
  shine.position.set(0, 4.8, 3.7)
  scene.add(shine)
  const motes = Array.from({ length: 19 }, (_, i) =>
    oval(scene, lamp, [0, 0, 0], [0.032, 0.032, 0.032]).translateY(i),
  )
  const marks: V[] = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ]
  const stands = [desk, meter, headphones].map((build, i) => {
    const pivot = group(scene)
    const stone = group(pivot)
    const tint = [jade, '#236b8e', '#bd6145'][i]!
    contact(stone, s, [0, 0.001, 0], 4.64, 4.64, 0.63)
    cyl(stone, deep, [0, 0.104, 0], 1.82, 0.194)
    cyl(stone, metal, [0, 0.206, 0], 1.802, 0.086)
    cyl(stone, tint, [0, 0.331, 0], 1.718, 0.187)
    cyl(stone, ivory, [0, 0.481, 0], 1.658, 0.144)
    cyl(stone, '#f6e3ba', [0, 0.57, 0], 1.42, 0.061)
    halo(stone, s, [0, 0.593, 0], 1.393, 0.018, metal)
    halo(stone, s, [0, 0.424, 0], 1.699, 0.024, inlay)
    for (let j = 0; j < 44; j++) {
      const a = (2 * pi * j) / 44
      box(
        stone,
        brassEdge,
        [Math.sin(a) * 1.717, 0.337, Math.cos(a) * 1.717],
        [0.044, 0.118, 0.041],
        0,
      ).rotation.y = a
    }
    batchStatic(stone, s)
    const active = halo(pivot, s, [0, 0.063, 0], 1.972, 0.038, lamp)
    const move = build(pivot, s)
    return { pivot, move, active }
  })
  let angle = 0
  return {
    width: 12.96,
    height: 8.03,
    focus: 1.46,
    tilt: 0.297,
    marks,
    targets: stands.map((a) => a.pivot),
    animate(t, selected, dt, phase, night) {
      shine.intensity = night ? 11 : 4.5
      s.color(lamp).emissiveIntensity = night ? 1.316 : 0.38
      const k = 1 - Math.exp(-dt * 7)
      const goal = -selected * ((pi * 2) / 3)
      const diff = goal - angle
      angle += Math.atan2(Math.sin(diff), Math.cos(diff)) * k
      stands.forEach(({ pivot, active, move }, i) => {
        const a = angle + (i * 2 * pi) / 3
        const x = Math.sin(a) * 4.52,
          z = Math.cos(a) * 3.12
        const extent = 0.895 + 0.195 * Math.cos(a)
        pivot.scale.setScalar(extent)
        pivot.position.set(x, 0.015, z)
        pivot.rotation.y = -0.327 * Math.sin(a)
        active.visible = i === selected
        active.scale.setScalar(1.019 + 0.041 * Math.sin(t * 2.524))
        move(t, selected === i ? phase : -1, k)
        marks[i] = [x, 4.12 * extent + 0.22, z]
      })
      motes.forEach((m, i) => {
        const a = 5.783 * i + 0.058 * t
        m.position.set(
          Math.cos(a) * 5.35,
          1.22 + ((i * 3.841 + t * 0.13) % 3.65),
          Math.sin(a) * 4.34,
        )
        m.scale.setScalar(0.018 + 0.014 * Math.sin(i + t * 2))
      })
    },
  }
}
