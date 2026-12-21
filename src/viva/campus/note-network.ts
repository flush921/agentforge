import type { PageText } from './fieldbook'

export const nodeKinds = {
  note: '笔记',
  tag: '标签',
  book: '笔记本',
  project: '项目',
  source: '共同出处',
} as const
export type NodeKind = keyof typeof nodeKinds
export type Vertex = {
  key: string
  kind: NodeKind
  title: string
  description: string
  page?: PageText
  path?: string
  radius: number
  adjacent: Map<number, string>
}
export type Bond = { a: number; b: number; reason: string; length: number; strength: number }
export type Network = { vertices: Vertex[]; bonds: Bond[]; index: Map<string, number> }
type Origin = { title: string; path: string }

export function plain(body: string) {
  return body
    .replace(/^#+[^\n]*\n+/gm, '')
    .replace(/[>_*`|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

// Each tag, book or shared source is a junction. A book of N notes needs N
// links, not a clique of N * (N - 1) / 2. A direct citation stays a single link.
export function noteNetwork(
  pages: PageText[],
  source: (page: PageText) => Origin | undefined,
): Network {
  const vertices: Vertex[] = []
  const bonds: Bond[] = []
  const index = new Map<string, number>()
  const add = (kind: NodeKind, id: string, title: string, page?: PageText, path?: string) => {
    const key = kind + ':' + id
    const found = index.get(key)
    if (found !== undefined) return found
    const i = vertices.length
    index.set(key, i)
    vertices.push({
      key,
      title,
      kind,
      page,
      path,
      description: page ? plain(page.body.slice(0, 500)).slice(0, 128) : '',
      radius: 0,
      adjacent: new Map(),
    })
    return i
  }
  const link = (a: number, b: number, reason: string, length: number, strength: number) => {
    if (a === b || vertices[a]!.adjacent.has(b)) return
    vertices[a]!.adjacent.set(b, reason)
    vertices[b]!.adjacent.set(a, reason)
    bonds.push({ a, b, reason, length, strength })
  }
  const sources = new Map<string, number[]>()
  for (const page of pages) add('note', page.id, page.title, page)
  for (const [i, page] of pages.entries()) {
    const book = add('book', page.book, page.book)
    link(i, book, '收录于「' + page.book + '」', 164, 0.012)
    for (const tag of page.tags) link(i, add('tag', tag, tag), '标签 · ' + tag, 111, 0.024)
    const s = page.source
    if (!s) continue
    if (s.type === 'note') {
      const other = index.get('note:' + s.note)
      if (other !== undefined) link(i, other, '笔记引用', 122, 0.03)
    } else {
      const key =
        s.type + ':' + (s.type === 'project' ? s.project : s.type === 'post' ? s.post : s.question)
      const group = sources.get(key)
      if (group) group.push(i)
      else sources.set(key, [i])
    }
  }
  for (const [key, group] of sources) {
    const isProject = key.startsWith('project:')
    if (!isProject && group.length < 2) continue
    const ref = source(pages[group[0]!]!)
    if (!ref) continue
    const junction = add(isProject ? 'project' : 'source', key, ref.title, undefined, ref.path)
    for (const i of group) link(i, junction, isProject ? '摘自项目' : '共同出处', 137, 0.018)
  }
  for (const v of vertices) {
    const n = v.adjacent.size
    v.radius =
      (v.kind === 'note' ? 13 : v.kind === 'tag' ? 7 : 10) + Math.min(5, Math.sqrt(n) * 1.7)
    if (!v.page)
      v.description =
        v.kind === 'tag'
          ? '有 ' + n + ' 篇笔记标记了「' + v.title + '」'
          : v.kind === 'book'
            ? '收录了 ' + n + ' 篇笔记'
            : '关联了 ' + n + ' 篇笔记'
  }
  // A popular tag or a large book needs a wider ring of neighbours.
  // Scale the spring with its fan-out so the centre stays easy to drag.
  for (const bond of bonds) {
    const degree = Math.max(vertices[bond.a]!.adjacent.size, vertices[bond.b]!.adjacent.size)
    const stretch = Math.max(1, Math.sqrt(degree / 14))
    bond.length *= stretch
    bond.strength /= stretch
  }
  return { vertices, bonds, index }
}

export function connectedNotes(graph: Network, center: number) {
  const v = graph.vertices[center]!
  const found = new Map<number, { weight: number; reasons: { label: string; weight: number }[] }>()
  const mark = (i: number, weight: number, label: string) => {
    if (i === center || !graph.vertices[i]?.page) return
    const score = found.get(i) ?? { weight: 0, reasons: [] }
    score.weight += weight
    score.reasons.push({ label, weight })
    found.set(i, score)
  }
  for (const [i, reason] of v.adjacent) {
    const neighbor = graph.vertices[i]!
    if (neighbor.page) mark(i, 10, v.page ? reason : neighbor.page.book)
    else if (v.page) {
      const tag = neighbor.kind === 'tag',
        book = neighbor.kind === 'book'
      for (const j of neighbor.adjacent.keys())
        mark(
          j,
          book ? 1 : tag ? 2 : 3,
          book
            ? '同一本'
            : tag
              ? '# ' + neighbor.title
              : neighbor.kind === 'project'
                ? '同一项目'
                : '共同出处',
        )
    }
  }
  return [...found]
    .sort((a, b) => b[1].weight - a[1].weight)
    .map(([i, record]) => ({
      i,
      note: graph.vertices[i]!.page!,
      reasons: record.reasons.sort((a, b) => b.weight - a.weight).map((x) => x.label),
    }))
}
