type Form = [
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  shape: 'roundRect' | 'ellipse' | 'rect',
]
// The gallery, slide preview and Office download share one editable drawing.
const themes = [
  ['124B46', 'D7ECE0', '519686', 'FFC969'],
  ['233E5A', 'DAE8F1', '5288BE', '84E1DA'],
  ['593750', 'F2E1E0', 'A96773', 'FBC888'],
  ['3B3D73', 'E6E2FA', '746BC2', 'C8F690'],
] as const
export function deckArt(id: string, cover: boolean) {
  const n = Number(id.split('-')[1]) - 1
  const [ink, fog, mid, sun] = themes[n] ?? themes[0]
  const base = cover ? mid : fog,
    strong = cover ? fog : ink,
    glow = cover ? sun : mid
  const forms: Form[] = []
  const rect = (x: number, y: number, w: number, h: number, c: string) =>
    forms.push([x, y, w, h, c, 'roundRect'])
  const oval = (x: number, y: number, d: number, c: string) =>
    forms.push([x, y, d, d, c, 'ellipse'])
  if (n === 1) {
    // An isometric stack of connected modules
    rect(88, 116, 228, 21, base)
    rect(190, 120, 21, 204, base)
    for (const [x, y, c] of [
      [22, 56, strong],
      [247, 56, glow],
      [136, 240, mid],
    ] as const) {
      rect(x, y, 136, 131, c)
      rect(x + 22, y + 24, 51, 11, ink)
      rect(x + 22, y + 52, 85, 11, ink)
      oval(x + 94, y + 87, 22, fog)
    }
  } else if (n === 2) {
    // Graduated arch and sun
    oval(12, 25, 368, base)
    rect(12, 201, 368, 177, base)
    oval(72, 88, 248, ink)
    rect(72, 204, 248, 169, ink)
    oval(135, 146, 122, glow)
    rect(23, 331, 355, 50, strong)
    rect(64, 287, 274, 29, strong)
  } else if (n === 3) {
    // Alternating sound bars
    ;[84, 155, 218, 112, 318, 247, 153, 92, 211].forEach((h, i) =>
      rect(12 + i * 43, 202 - h / 2, 30, h, [base, strong, glow][i % 3]!),
    )
    oval(176, 4, 47, glow)
    oval(324, 285, 33, strong)
  } else {
    oval(32, 17, 338, base)
    oval(134, 78, 130, glow)
    rect(10, 248, 381, 122, strong)
    rect(54, 219, 292, 38, mid)
    rect(105, 281, 190, 19, ink)
  }
  return { ink, fog, forms }
}
