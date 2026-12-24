import * as T from 'three'
import type { Shop, V } from '../atelier'

// Local coordinates in each clearing. Forward is +Z. The static pieces are
// merged with the island after construction, keeping the scene cheap to draw.
export function landmarks(s: Shop) {
  const { box, group, cyl, oval, mesh, stem, curve, ring } = s
  const dark = '#133e43',
    ridge = '#24635b',
    timber = '#a45434',
    gold = '#ffd286'
  function lantern(g: T.Group, x: number, y: number, z: number) {
    cyl(g, timber, [x, y, z], 0.057, 0.34)
    oval(g, '#f5a349', [x, y, z], [0.112, 0.14, 0.112])
    cyl(g, gold, [x, y - 0.2, z], 0.019, 0.084)
  }
  function corridor(parent: T.Group) {
    const g = group(parent, [0, 0, -0.07])
    g.rotation.y = -0.32
    box(g, '#f4dbab', [0, 0.09, 0], [1.91, 0.17, 0.86])
    for (const side of [-1, 1]) {
      for (const x of [-0.79, -0.29, 0.29, 0.79]) {
        cyl(g, timber, [x, 0.64, side * 0.267], 0.052, 1.08)
        cyl(g, '#e9ba73', [x, 0.24, side * 0.267], 0.073, 0.099)
        cyl(g, '#e9ba73', [x, 1.063, side * 0.267], 0.073, 0.1)
      }
      for (const y of [0.34, 0.47, 1]) {
        box(g, '#9c5237', [0.54 * side, y, 0.27], [0.5, 0.059, 0.064], 0)
      }
      box(g, timber, [0, 1.119, side * 0.267], [2.05, 0.12, 0.121])
      box(g, dark, [0, 1.255, side * 0.27], [2.153, 0.093, 0.726]).rotation.x = side * 0.47
      for (let n = -5; n <= 5; n++) {
        stem(g, ridge, [0.2 * n, 1.478, 0], [0.2 * n, 1.193, 0.58 * side], 0.029)
      }
      curve(
        g,
        '#d8a361',
        [
          [-1.19, 1.235, 0.585 * side],
          [-0.89, 1.108, 0.585 * side],
          [0.89, 1.108, 0.585 * side],
          [1.19, 1.235, 0.585 * side],
        ],
        0.036,
      )
      lantern(g, 0.861 * side, 0.925, 0.482)
      // Flanking bamboo, with narrow joint rings and slanted leaves.
      for (let i = 0; i < 3; i++) {
        const b = group(g, [side * (0.94 + i * 0.064), 0, -0.422 + i * 0.113])
        b.rotation.z = side * (i - 1.7) * 0.126
        const h = 1.1 + (i === 1 ? 0.695 : i * 0.186)
        cyl(b, '#689678', [0, h / 2, 0], 0.031, h)
        for (let j = 0; j < 3; j++) {
          const y = h - j * 0.282
          cyl(b, '#b6c887', [0, y, 0], 0.042, 0.032)
          oval(
            b,
            j % 2 ? '#175e58' : '#277f6c',
            [j === 1 ? -0.107 : 0.107, y + 0.057, 0],
            [0.181, 0.042, 0.044],
            j === 1 ? -0.48 : 0.48,
          )
        }
      }
    }
    cyl(g, ridge, [0, 1.471, 0], 0.071, 2.297).rotation.z = Math.PI / 2
    box(g, '#f6ce83', [0, 1.045, 0.391], [0.393, 0.25, 0.055])
  }

  function observatory(parent: T.Group) {
    const g = group(parent, [0, 0.06, 0.045])
    g.rotation.y = 0.14
    for (let i = 0; i < 3; i++)
      cyl(g, i === 1 ? '#c59954' : '#eee1ba', [0, i * 0.099, 0], 0.91 - 0.08 * i, 0.109)
    cyl(g, dark, [0, 0.408, 0], 0.254, 0.344, 0.42)
    cyl(g, '#d8a361', [0, 0.589, 0], 0.389, 0.077)
    const axis = group(g, [0, 1.196, 0])
    axis.rotation.z = -0.4
    const brass = s.color('#c0893d')
    brass.metalness = 0.37
    brass.roughness = 0.36
    ring(axis, '#c0893d', [0, 0, 0], 0.634, 0.057)
    ring(axis, '#f3bd69', [0, 0, 0], 0.602, 0.032).rotation.y = 1.29
    ring(axis, ridge, [0, 0, 0], 0.742, 0.052).rotation.x = Math.PI / 2
    ring(axis, '#e6ad59', [0, 0, 0], 0.497, 0.025).rotation.x = -0.74
    cyl(axis, dark, [0, 0, 0], 0.031, 1.647)
    oval(axis, gold, [0, 0, 0], [0.224, 0.224, 0.224])
    oval(axis, gold, [0, 0.82, 0], [0.109, 0.109, 0.109])
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4
      oval(axis, gold, [0.746 * Math.cos(a), 0, 0.746 * Math.sin(a)], [0.044, 0.044, 0.044])
    }
    for (const k of [-1, 1]) {
      const x = 0.715 * k
      cyl(g, dark, [x, 0.466, 0.284], 0.069, 0.584)
      box(g, '#ffe193', [x, 0.746, 0.284], [0.216, 0.335, 0.216])
      box(g, dark, [x, 0.927, 0.284], [0.289, 0.082, 0.289])
    }
  }

  function bridge(parent: T.Group) {
    const g = group(parent, [0, 0, 0])
    g.rotation.y = 0.35
    // The mouth of the stream continues over the front edge of the cliff.
    oval(g, '#409f9a', [0, 0.05, 0], [0.63, 0.047, 1.25])
    for (const side of [-1, 1]) {
      const rail: V[] = [],
        slab: V[] = []
      for (let i = -7; i <= 7; i++) {
        const x = i * 0.149,
          y = 0.14 + 0.467 * Math.cos((i * Math.PI) / 14),
          z = side * 0.31
        if (side === 1)
          box(g, i % 2 ? '#f4dbab' : '#d6b484', [x, y, 0], [0.173, 0.12, 0.718], 0.009).rotation.z =
            -0.59 * Math.sin((i * Math.PI) / 14)
        slab.push([x, y - 0.046, z])
        rail.push([x, y + 0.34, z])
        if (i % 2 !== 0) {
          cyl(g, '#a74328', [x, y + 0.146, z], 0.039, 0.487)
          oval(g, gold, [x, y + 0.398, z], [0.048, 0.056, 0.048])
        }
      }
      curve(g, timber, slab, 0.08)
      curve(g, '#bd4528', rail, 0.043)
      curve(
        g,
        '#bd4528',
        rail.map(([x, y, z]) => [x, y - 0.147, z]),
        0.023,
      )
      const mast = group(g, [side * 0.916, 0, -0.472])
      cyl(mast, dark, [0, 0.72, 0], 0.043, 1.429)
      box(mast, timber, [side * 0.11, 1.393, 0], [0.586, 0.061, 0.06])
      lantern(mast, side * 0.315, 1.155, 0)
      oval(mast, gold, [0, 1.483, 0], [0.06, 0.084, 0.06])
    }
  }

  function ferry(parent: T.Group) {
    const g = group(parent, [0, 0.05, 0.071])
    g.rotation.y = -0.247
    for (let i = -4; i <= 4; i++)
      box(g, i % 2 ? '#c59461' : '#e4b97c', [i * 0.158, 0.105, 0.137], [0.149, 0.136, 1.213], 0.012)
    for (const side of [-1, 1]) {
      for (const z of [-0.432, 0.63]) {
        cyl(g, '#7b5335', [side * 0.649, 0.312, z], 0.059, 0.647)
        cyl(g, '#ffe5ae', [side * 0.649, 0.582, z], 0.069, 0.068)
      }
      curve(
        g,
        '#f1b470',
        [
          [side * 0.649, 0.53, -0.432],
          [side * 0.649, 0.386, 0.099],
          [side * 0.649, 0.53, 0.63],
        ],
        0.022,
      )
    }
    const boat = group(g, [0, 0.19, 0.091])
    boat.rotation.y = -0.241
    oval(boat, '#7f432a', [0, 0.127, 0], [0.97, 0.224, 0.348])
    oval(boat, '#ffdd91', [0, 0.289, 0], [0.818, 0.084, 0.293])
    cyl(boat, '#623f2f', [-0.094, 1, 0], 0.036, 1.77)
    const cloth = s.reuse('silk', () => {
      const geo = new T.PlaneGeometry(1, 1, 8, 8)
      const p = geo.getAttribute('position')
      for (let j = 0; j < p.count; j++) {
        const u = p.getX(j) + 0.5,
          v = p.getY(j) + 0.5
        p.setXYZ(j, u * (1 - 0.47 * v), v * (1.08 - 0.13 * u), 0.205 * Math.sin(u * Math.PI))
      }
      geo.computeVertexNormals()
      return geo
    })
    for (const side of [-1, 1]) {
      const sail = mesh(boat, cloth, side === 1 ? '#d7683c' : '#ffe5ae', [-0.1, 0.496, 0])
      sail.scale.set(side * (side === 1 ? 0.771 : 0.454), side === 1 ? 1 : 0.707, 0.7)
      sail.material.side = T.DoubleSide
      for (let i = 0; i < 4; i++) {
        const v = i / 3,
          w = side * (side === 1 ? 0.771 : 0.454) * (1 - 0.47 * v),
          height = (side === 1 ? 1 : 0.707) * v
        curve(
          boat,
          '#d6a157',
          [
            [-0.1, 0.496 + 1.08 * height, 0],
            [-0.1 + w / 2, 0.496 + 1.015 * height, 0.147],
            [-0.1 + w, 0.496 + 0.95 * height, 0],
          ],
          0.014,
        )
      }
    }
    box(boat, '#df6337', [-0.255, 1.758, 0], [0.335, 0.137, 0.03])
  }
  return { ferry, corridor, observatory, bridge }
}
