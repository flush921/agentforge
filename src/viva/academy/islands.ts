import * as T from 'three'
import { batchStatic, type Shop, type V } from '../atelier'
import type { Landscape } from '../diorama'
import { landmarks } from './landmarks'

const sites: V[] = [
  [-4.44, 0.34, 1.21],
  [-2.03, 0.58, 3.34],
  [1.62, 0.79, 2.54],
  [4.66, 1.19, 0.09],
  [2.13, 1.58, -2.79],
  [-1.81, 2.11, -2.75],
]
const stone = ['#275b59', '#356960', '#689678', '#9dbb89']
export function archipelago(scene: T.Scene, s: Shop): Landscape {
  // The lantern map runs immediately, so initialize the mesh builders first.
  const { group, cyl, box, ring, mesh, stem, oval, curve } = s
  const ground = group(scene)
  const { ferry, corridor, observatory, bridge } = landmarks(s)
  const lamps = ['#ffd286', '#ffd892', '#f5a349', '#ffe193', '#ffe5a3', '#ffdd91', '#ffe599'].map(
    (color, i) => {
      const m = s.color(color)
      m.emissive.set(i === 4 ? '#ffd783' : i === 6 ? '#efa34c' : '#ff900f')
      return m
    },
  )
  const lanterns = sites.map(([x, y, z]) => {
    const orb = oval(scene, '#ffdd91', [x, y + 1, z], [0.078, 0.086, 0.078])
    orb.castShadow = false
    return orb
  })
  const mineral = (id: number, layer: number, r: number, h: number) => {
    const geom = new T.CylinderGeometry(0.955, 1.08, 1, 20, 1)
    const v = geom.getAttribute('position')
    for (let j = 0; j < v.count; j++) {
      const x = v.getX(j),
        z = v.getZ(j),
        angle = Math.atan2(x, z)
      const k = 1 + 0.074 * Math.sin(angle * 3 + id * 11) + 0.036 * Math.cos(angle * 7 + id)
      v.setXYZ(j, x * k * r, v.getY(j) * h, z * k * r * 0.89)
    }
    geom.computeVertexNormals()
    return s.reuse('cliff' + id + ':' + layer, () => geom)
  }
  const roof = s.reuse('roof', () => new T.CylinderGeometry(0.45, 1, 0.6, 6))
  const crown = s.reuse('pine', () => new T.ConeGeometry(0.332, 0.81, 8))
  function pine(g: T.Group, x: number, z: number, height: number, tone: number) {
    const tree = group(g, [x, 0, z])
    tree.scale.setScalar(height)
    cyl(tree, '#765333', [0, 0.24, 0], 0.055, 0.465)
    for (let f = 0; f < 3; f++)
      mesh(tree, crown, (tone + f) % 3 === 0 ? '#62a385' : f === 1 ? '#277f6c' : '#175e58', [
        0,
        0.48 + f * 0.23,
        0,
      ]).scale.setScalar(1 - 0.17 * f)
  }
  function tower(g: T.Group, stories: number) {
    const p = group(g, [0, 0.025, -0.12])
    p.rotation.y = 0.21
    cyl(p, '#e5cf9e', [0, 0.055, 0], 0.82, 0.13)
    cyl(p, '#fff3cf', [0, 0.152, 0], 0.723, 0.1)
    for (let i = 0; i < stories; i++) {
      const floor = group(p, [0, 0.2 + i * 0.745, 0])
      floor.scale.set(1 - 0.077 * i, 1, 1 - 0.077 * i)
      for (let j = 0; j < 6; j++) {
        const a = (j * Math.PI) / 3,
          x = 0.497 * Math.sin(a),
          z = 0.497 * Math.cos(a)
        cyl(floor, '#a45434', [x, 0.329, z], 0.045, 0.643)
        cyl(floor, '#f1b470', [x, 0.571, z], 0.079, 0.07)
        if (j % 2 === 1) oval(floor, '#f5a349', [x, 0.436, z], [0.093, 0.14, 0.093])
      }
      cyl(floor, '#ffe5a3', [0, 0.329, 0], 0.29, 0.6)
      mesh(floor, roof, '#d8a361', [0, 0.689, 0]).scale.set(0.865, 0.321, 0.865)
      mesh(floor, roof, '#133e43', [0, 0.772, 0]).scale.set(0.836, 0.504, 0.836)
      for (let j = 0; j < 6; j++) {
        const a = (j * Math.PI) / 3
        stem(
          floor,
          '#22645e',
          [Math.sin(a) * 0.68, 0.693, Math.cos(a) * 0.68],
          [Math.sin(a) * 0.905, 0.795, Math.cos(a) * 0.905],
          0.045,
        )
      }
    }
    const top = stories * 0.745 + 0.43
    cyl(p, '#916839', [0, top, 0], 0.045, 0.433)
    oval(p, '#ffd892', [0, top + 0.205, 0], [0.088, 0.147, 0.088])
  }
  function maple(g: T.Group, x: number, z: number, scale: number) {
    const tree = group(g, [x, 0, z])
    tree.scale.setScalar(scale)
    const bark = '#765333'
    cyl(tree, bark, [0, 0.29, 0], 0.053, 0.56)
    stem(tree, bark, [0, 0.33, 0], [-0.19, 0.61, 0.086], 0.029)
    oval(tree, '#c65737', [-0.25, 0.58, 0.04], [0.305, 0.227, 0.255])
    oval(tree, '#ed9550', [0.219, 0.67, 0.08], [0.317, 0.246, 0.276])
    oval(tree, '#f3b357', [0, 0.837, -0.042], [0.396, 0.301, 0.332])
  }
  const rings: T.Mesh[] = []
  for (const [i, [x, y, z]] of sites.entries()) {
    const g = group(ground, [x, y, z])
    const radius = i === 5 ? 1.84 : i === 0 ? 1.37 : 1.405
    const overall = y + 1.31
    for (let step = 0; step < 5; step++) {
      const h = step < 3 ? (overall - 0.25) / 3 : step === 3 ? 0.061 : 0.189
      const mid = step < 3 ? -overall + (step + 0.5) * h : step === 3 ? -0.219 : -0.0945
      mesh(
        g,
        mineral(i, step, radius * (1.034 - step * 0.019), h),
        step === 3 ? '#e3ba7c' : stone[step === 4 ? 3 : step]!,
        [0, mid, 0],
      )
    }
    for (let j = 0; j < 7; j++) {
      const a = (j - 3) * 0.524
      const plant = (j === 1 || j === 6) && i !== 1 ? maple : pine
      plant(
        g,
        Math.sin(a) * radius * 0.79,
        -Math.cos(a) * radius * 0.69,
        0.43 + 0.45 * (0.5 + 0.5 * Math.cos(j * 10 + i * 3)),
        i + j,
      )
    }
    for (let k = 0; k < 7; k++) {
      const a = k * 0.83
      oval(
        g,
        k % 2 ? '#b2b994' : '#718d75',
        [Math.sin(a) * radius * 0.83, 0.041, Math.cos(a) * radius * 0.689],
        [0.134, 0.113, 0.157],
      )
    }
    const stoneRing = ring(g, '#e3d69f', [0, 0.032, 0], 0.886, 0.036)
    stoneRing.rotation.x = Math.PI / 2
    if (i === 0) ferry(g)
    else if (i === 1) corridor(g)
    else if (i === 3) observatory(g)
    else if (i === 4) bridge(g)
    else tower(g, i === 5 ? 3 : 1)
    const halo = ring(scene, '#ffcd70', [x, y + 0.12, z], 1.006, 0.058)
    halo.rotation.x = Math.PI / 2
    halo.material.emissive.set('#ff9f36')
    halo.material.emissiveIntensity = 0.64
    rings.push(halo)
  }
  const all: V[] = []
  for (let i = 1; i < sites.length; i++) {
    const [x1, y1, z1] = sites[i - 1]!,
      [x2, y2, z2] = sites[i]!
    const angle = Math.atan2(x2 - x1, z2 - z1)
    const rails: V[][] = [[], []]
    const points: V[] = []
    for (let n = 0; n <= 18; n++) {
      const k = n / 18
      const x = x1 + (x2 - x1) * k,
        y = y1 + (y2 - y1) * k + 0.084 + 0.16 * Math.sin(k * Math.PI),
        z = z1 + (z2 - z1) * k
      const p: V = [x, y, z]
      all.push([x, y + 0.211, z])
      if (n < 4 || n > 14) continue
      box(ground, n % 2 ? '#b07d46' : '#d4a066', p, [0.564, 0.086, 0.198], 0.017).rotation.y = angle
      points.push([x, y + 0.053, z])
      if (n % 3 === 1)
        for (const side of [-1, 1]) {
          const xx = x + Math.cos(angle) * side * 0.271,
            zz = z - Math.sin(angle) * side * 0.271
          rails[side === 1 ? 0 : 1]!.push([xx, y + 0.228, zz])
          cyl(ground, '#855839', [xx, y + 0.117, zz], 0.035, 0.303)
          oval(ground, '#ffe193', [xx, y + 0.272, zz], [0.046, 0.054, 0.046])
        }
    }
    for (const rail of rails) curve(ground, '#9c5237', rail, 0.025)
    curve(ground, '#ffe599', points, 0.035)
  }
  // cyl already bakes radius into the X/Z scale. Preserve it when flattening the lake.
  const lake = cyl(ground, '#439e99', [0, -1.432, 0], 7.21, 0.31)
  lake.scale.z *= 0.806
  lake.material.roughness = 0.34
  cyl(ground, '#daaf67', [0, -1.642, 0], 7.17, 0.108).scale.z *= 0.804
  cyl(ground, '#184f4c', [0, -1.821, 0], 7.12, 0.277, 6.82).scale.z *= 0.801
  for (const radius of [7.14, 6.97]) {
    const rim = ring(ground, radius > 7 ? '#f3d496' : '#89c9b5', [0, -1.275, 0], radius, 0.024)
    rim.rotation.x = Math.PI / 2
    rim.scale.y = 0.806
  }
  const drops: { m: T.Mesh; x: number; y: number; z: number }[] = []
  for (const [i, direction] of [
    [5, 0.455],
    [3, -0.32],
    [4, 0.35],
    [0, -0.622],
  ] as const) {
    const [x, y, z] = sites[i]!
    const edge = i === 5 ? 1.63 : 1.18
    const dx = Math.sin(direction),
      dz = Math.cos(direction)
    const tx = x + dx * (edge + 0.475),
      tz = z + dz * (edge + 0.475)
    for (let j = -2; j <= 2; j++) {
      const sx = x + j * 0.08 * dz,
        sz = z - j * 0.08 * dx
      const row: V[] = [
        [sx + dx * (edge - 0.51), y + 0.034, sz + dz * (edge - 0.51)],
        [sx + dx * (edge - 0.04), y + 0.048, sz + dz * (edge - 0.04)],
        [sx + dx * (edge + 0.22), y - 0.135, sz + dz * (edge + 0.22)],
        [sx + dx * (edge + 0.403), y - 0.51, sz + dz * (edge + 0.403)],
        [tx + 0.08 * j * dz, -1.264, tz - 0.08 * j * dx],
      ]
      curve(ground, j === 0 ? '#87d2cb' : j % 2 ? '#62bbc0' : '#c1eee0', row, 0.065)
      oval(
        ground,
        '#d5f4e9',
        [tx + j * 0.112 * dz, -1.247, tz - j * 0.112 * dx],
        [0.148, 0.104, 0.139],
      )
    }
    const pool = ring(ground, '#a6e7db', [tx, -1.263, tz], 0.54, 0.025)
    pool.rotation.x = Math.PI / 2
    for (let n = 0; n < 3; n++) {
      const m = oval(scene, '#f6fff2', [tx, 0, tz], [0.033, 0.118, 0.033])
      m.castShadow = false
      drops.push({
        m,
        x: tx + 0.127 * (n - 1) * dz + 0.049 * dx,
        y,
        z: tz - 0.127 * (n - 1) * dx + 0.049 * dz,
      })
    }
  }
  for (let i = 0; i < 30; i++) {
    const a = i * 2.79
    const x = Math.cos(a) * (2 + (i % 5)),
      z = Math.sin(a) * (1 + (i % 5))
    box(ground, '#acd6bc', [x, -1.267, z], [0.5, 0.011, 0.03], 0.009)
  }
  const peaks = [
    [-5.4, -1.48, 2.86],
    [-4.35, -2.62, 4.39],
    [-2.95, -3.86, 3.71],
    [0.01, -3.46, 3.05],
    [4.61, -2.46, 3.41],
    [5.88, -1.46, 2.51],
  ]
  for (const [x, z, h] of peaks) {
    const cone = s.reuse('summit', () => new T.CylinderGeometry(0.213, 0.96, 1, 9))
    mesh(ground, cone, '#548c77', [x!, h! * 0.5 - 1.35, z!]).scale.set(1, h!, 1.12)
    mesh(ground, cone, '#d2d9b8', [x!, h! - 0.27 - 1.2, z!]).scale.set(0.381, 0.45, 0.398)
  }
  const fog = Array.from({ length: 7 }, (_, i) => {
    const cloud = group(scene)
    for (let n = -1; n <= 1; n++)
      oval(cloud, '#fff9e9', [0.427 * n, -Math.abs(n) * 0.061, 0], [0.53, n ? 0.112 : 0.203, 0.266])
    cloud.scale.setScalar(i % 3 === 1 ? 1.09 : 0.748)
    return cloud
  })
  const boat = group(scene)
  oval(boat, '#8e502d', [0, 0, 0], [0.67, 0.13, 0.195])
  stem(boat, '#604227', [0, 0, 0], [0, 0.964, 0], 0.024)
  mesh(
    boat,
    s.reuse('sail', () => new T.ConeGeometry(0.321, 0.783, 3)),
    '#fff1ca',
    [0.16, 0.563, 0],
  ).scale.z = 0.178
  batchStatic(ground, s)
  const point = oval(scene, '#fff6bc', [0, 0, 0], [0.089, 0.089, 0.089])
  point.material.emissive.set('#fdb354')
  return {
    targets: sites.map(([x, y, z], i) => {
      const height = i === 5 ? 3.55 : 1.95
      const target = cyl(scene, '#376753', [x, y + height / 2 - 0.35, z], 1.13, height)
      target.visible = false
      return target
    }),
    width: 15.6,
    height: 13.27,
    focus: 1.12,
    marks: sites.map(([x, y, z], i) => [x, y + [2.754, 2.49, 2.205, 2.763, 2.421, 3.873][i]!, z]),
    animate(t, selected, _dt, _phase, night) {
      drops.forEach(({ m, x, y, z }, i) => {
        const d = (t * 0.875 + i * 0.331) % 1
        m.position.set(x, y - 0.426 - (y + 0.71) * d * d, z)
      })
      lamps.forEach((m, i) => {
        m.emissiveIntensity = night
          ? (i === 6 ? 0.52 : 1.37) + (i === 4 ? 0 : Math.sin(t * 2.1 + i) * 0.146)
          : 0.04
      })
      lanterns.forEach((m, i) => {
        const [x, y, z] = sites[i]!
        const a = i * 2.227 + t * 0.31
        m.visible = night || i === selected
        m.position.set(
          x + Math.sin(a) * 1.24,
          y + 0.767 + 0.167 * Math.sin(t * 1.18 + i),
          z + 1.034 * Math.cos(a),
        )
        m.scale.setScalar(0.052 + 0.026 * Math.sin(t * 1.575 + i))
      })
      rings.forEach((o, i) => {
        o.visible = i === selected
        o.scale.setScalar(1 + Math.sin(3 * t) * 0.054)
      })
      fog.forEach((c, i) => {
        const a = i * 2.113 + 0.217
        c.position.set(
          6.28 * Math.sin(a) + Math.sin(t * 0.29 + i) * 0.446,
          -0.39 + 0.46 * (i % 3) + Math.sin(t * 0.36 + i) * 0.111,
          4.17 * Math.cos(a),
        )
      })
      boat.position.set(-1.3 + Math.cos(t * 0.25) * 2, -1.161 + 0.034 * Math.sin(t * 1.4), 4.54)
      boat.rotation.z = 0.063 * Math.cos(t * 1.4)
      const at = ((t * 0.064) % 1) * (all.length - 1)
      const a = all[Math.floor(at)]!,
        b = all[Math.ceil(at)]!
      point.position.set(
        T.MathUtils.lerp(a[0], b[0], at % 1),
        T.MathUtils.lerp(a[1], b[1], at % 1),
        T.MathUtils.lerp(a[2], b[2], at % 1),
      )
    },
  }
}
