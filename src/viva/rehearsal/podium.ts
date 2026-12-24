import * as T from 'three'
import { graphic, contact, batchStatic, type Shop } from '../atelier'

// A second set, viewed from the desk. Its projection uses only the visible slide,
// never an external image, HTML or a texture fetched from the uploaded file.
export function podium(scene: T.Scene, s: Shop) {
  const { box, group, oval, ring, cyl, stem, curve } = s
  const root = group(scene),
    set = group(root)
  box(set, '#134540', [0, 2, -2.8], [20, 10, 0.25])
  for (let i = -29; i <= 29; i++) {
    const x = i * 0.265
    box(set, i % 3 ? '#936039' : '#b67f4f', [x, 1.9, -2.54], [0.166, 6, 0.126])
  }
  box(set, '#194d47', [0, 1.84, -2.16], [9.2, 5, 0.38], 0.27)
  box(set, '#c69d6c', [0, -0.16, 0], [20, 0.28, 10])
  for (let i = -16; i <= 16; i++) box(set, '#98643f', [i * 0.51, -0.01, 0], [0.008, 0.02, 10])
  const display = group(root, [1.37, 1.99, -1.81])
  box(display, '#d4ad78', [0, 0, 0], [5.15, 3.16, 0.14], 0.09)
  box(display, '#143b38', [0, 0, 0.065], [5.02, 3.03, 0.08], 0.05)
  const panel = graphic(display, s, [0, 0, 0.114], 4.86, 2.86, 1020, 600, () => {})
  const texture = panel.material.map!,
    ctx = (texture.image as HTMLCanvasElement).getContext('2d')!
  function project(copy: string) {
    const [heading, ...rest] = copy.split('\n')
    ctx.fillStyle = '#faf9ef'
    ctx.fillRect(0, 0, 1020, 600)
    ctx.fillStyle = '#11776b'
    ctx.fillRect(63, 66, 78, 9)
    ctx.fillStyle = '#194841'
    ctx.font = '700 58px "Microsoft YaHei",sans-serif'
    ctx.fillText(heading || '问辩 · 路演现场', 62, 168, 890)
    ctx.fillStyle = '#366a64'
    ctx.font = '36px "Microsoft YaHei",sans-serif'
    let row = 0
    for (const line of rest
      .join(' ')
      .replace(/\s+/g, ' ')
      .match(/.{1,23}/gu) ?? []) {
      if (row === 5) break
      ctx.fillText(line, 67, 250 + row * 56, 884)
      row++
    }
    ctx.fillStyle = '#c59151'
    ctx.fillRect(66, 550, 888, 3)
    texture.needsUpdate = true
  }
  for (const x of [-4.15, 4.15]) {
    stem(set, '#d2ac67', [x, 0.16, -1.87], [x, 3.98, -1.87], 0.029)
    for (let i = 0; i < 4; i++)
      oval(set, '#ffdb8e', [x, 2.5 + i * 0.314, -1.8], [0.076, 0.076, 0.076])
  }
  for (let i = 0; i < 9; i++)
    oval(
      set,
      '#298273',
      [-3.51 + Math.sin(i * 3) * 0.23, 0.5 + i * 0.063, -0.98],
      [0.12, 0.58, 0.12],
      Math.cos(i) * 0.69,
    )
  cyl(set, '#f9e6ba', [-3.51, 0.288, -0.98], 0.35, 0.59, 0.243)
  const body = group(root, [-1.995, 0, 0])
  const skin = '#f2b585',
    hair = '#302027',
    coat = '#237b6e'
  oval(body, coat, [0, 1.13, 0], [0.56, 0.718, 0.327])
  oval(body, '#fff4db', [0, 1.427, 0.187], [0.262, 0.322, 0.175])
  const head = group(body, [0, 2.15, 0])
  oval(head, skin, [0, 0, 0], [0.627, 0.624, 0.57])
  oval(head, hair, [0, 0.227, -0.104], [0.687, 0.584, 0.624])
  oval(head, hair, [-0.32, 0.45, 0.355], [0.42, 0.195, 0.252], 0.48)
  oval(head, hair, [0.27, 0.48, 0.355], [0.403, 0.186, 0.26], -0.304)
  const eyes: T.Group[] = []
  for (const side of [-1, 1]) {
    oval(head, skin, [side * 0.619, -0.016, 0], [0.112, 0.145, 0.132])
    oval(head, hair, [side * 0.559, 0.194, 0.072], [0.08, 0.263, 0.204], 0.19 * side)
    const eye = group(head, [side * 0.226, -0.011, 0.529])
    oval(eye, hair, [0, 0, 0], [0.054, 0.08, 0.039])
    oval(eye, '#ffeedb', [0.012, 0.026, 0.036], [0.014, 0.015, 0.008])
    eyes.push(eye)
    oval(head, hair, [side * 0.24, 0.135, 0.481], [0.101, 0.024, 0.032], -0.12 * side)
    oval(head, '#f39f7b', [side * 0.318, -0.123, 0.458], [0.106, 0.037, 0.033])
    oval(body, coat, [side * 0.488, 1.31, 0.061], [0.186, 0.285, 0.192], side * 0.29)
    curve(
      body,
      '#fdc662',
      [
        [side * 0.208, 1.64, 0.251],
        [side * 0.136, 1.436, 0.356],
        [0, 1.18, 0.368],
      ],
      0.018,
    )
  }
  box(body, '#faf2da', [0, 1.112, 0.389], [0.223, 0.262, 0.031], 0.014)
  oval(head, '#ffba88', [0, -0.106, 0.561], [0.055, 0.041, 0.067])
  const mouth = oval(head, '#863e2c', [0, -0.234, 0.526], [0.073, 0.011, 0.014])
  const arm = group(body, [0.489, 1.34, 0.031])
  stem(arm, coat, [0, 0, 0], [0.252, -0.237, 0.161], 0.152)
  oval(arm, coat, [0.24, -0.218, 0.161], [0.152, 0.156, 0.166])
  stem(arm, coat, [0.24, -0.22, 0.162], [0.534, -0.075, 0.254], 0.128)
  oval(arm, skin, [0.608, -0.044, 0.267], [0.161, 0.092, 0.11], 0.353)
  oval(arm, skin, [0.611, 0.027, 0.267], [0.06, 0.082, 0.054], 0.437)
  stem(body, coat, [-0.467, 1.33, 0.104], [-0.444, 1.049, 0.426], 0.14)
  oval(body, skin, [-0.402, 1.071, 0.516], [0.19, 0.085, 0.117])
  box(set, '#12413f', [-2, 0.48, 0.64], [1.57, 1, 0.607], 0.073)
  box(set, '#ba7e45', [-2, 0.993, 0.612], [1.88, 0.126, 0.967], 0.051)
  box(set, '#ecc178', [-2, 0.934, 0.951], [1.613, 0.033, 0.041])
  ring(set, '#ecc178', [-2, 0.594, 0.956], 0.162, 0.019)
  curve(
    set,
    '#2e3634',
    [
      [-2.561, 1.044, 0.708],
      [-2.517, 1.414, 0.637],
      [-2.282, 1.621, 0.548],
    ],
    0.024,
  )
  oval(set, '#222f32', [-2.257, 1.637, 0.539], [0.093, 0.073, 0.096], 0.22)
  contact(root, s, [-2, 0.002, 0.689], 1.65, 1.13)
  batchStatic(set, s)
  project('')
  return {
    root,
    project,
    animate(time: number, talk: number) {
      const f = Math.sin(time * 2.6)
      head.rotation.y = 0.23 + Math.sin(time * 1.23) * 0.123
      head.rotation.x = 0.038 * f + talk * 0.047 * Math.sin(time * 3.92)
      arm.rotation.z = 0.235 + talk * (0.494 + 0.354 * f)
      mouth.scale.y = 0.009 + talk * 0.044 * Math.abs(Math.sin(time * 10))
      for (const e of eyes) e.scale.y = time % 3.971 > 3.813 ? 0.128 : 1
    },
  }
}
