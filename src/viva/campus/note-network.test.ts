import { describe, expect, it } from 'vitest'
import { fieldbook, type PageText } from './fieldbook'
import { connectedNotes, noteNetwork } from './note-network'
import { createMotion, framing } from './note-motion'

function note(id: string, fields: Partial<PageText> = {}): PageText {
  return { id, title: id, book: '备忘录', tags: [], color: 'jade', body: '', ...fields }
}

describe('笔记关联图谱', () => {
  it('示范笔记地址互不重复，标签都有多篇笔记可读，多个笔记本之间有共同标签', () => {
    const graph = noteNetwork(fieldbook, () => undefined)
    expect(new Set(fieldbook.map((page) => page.id)).size).toBe(fieldbook.length)
    const tags = graph.vertices.filter((v) => v.kind === 'tag')
    expect(tags.every((v) => v.adjacent.size >= 2)).toBe(true)
    const linkedBooks = new Set<string>()
    for (const tag of tags) {
      const books = new Set([...tag.adjacent.keys()].map((i) => graph.vertices[i]!.page!.book))
      if (books.size > 1) for (const book of books) linkedBooks.add(book)
    }
    expect(linkedBooks.size).toBeGreaterThan(1)
    expect(linkedBooks).toEqual(new Set(fieldbook.map((n) => n.book)))
  })
  it('显示整本笔记，同一本只生成一组连线，引用和重复标签都去重', () => {
    const pages = [
      note('a', { source: { type: 'note', note: 'b' }, tags: ['图谱', '图谱'] }),
      note('b', { source: { type: 'note', note: 'a' }, tags: ['图谱'] }),
      ...Array.from({ length: 30 }, (_, i) => note('entry-' + i)),
    ]
    const graph = noteNetwork(pages, () => undefined)
    expect(graph.vertices.length).toBe(pages.length + 2)
    expect(graph.bonds.length).toBe(pages.length + 3)
    expect(connectedNotes(graph, 0)).toHaveLength(pages.length - 1)
    expect(connectedNotes(graph, 0)[0]).toMatchObject({
      note: { id: 'b' },
      reasons: ['笔记引用', '# 图谱', '同一本'],
    })
  })
  it('只连接能访问的来源，找不到的页面和已移出的笔记不会变成节点', () => {
    const pages = [
      note('a', { book: '甲', source: { type: 'note', note: 'removed' } }),
      note('b', { book: '乙', source: { type: 'project', project: 'missing', tab: 'room' } }),
      note('c', { book: '丙', source: { type: 'post', post: 'same' } }),
      note('d', { book: '丁', source: { type: 'post', post: 'same' } }),
      note('e', { book: '戊', source: { type: 'project', project: 'same', tab: 'tasks' } }),
    ]
    const graph = noteNetwork(pages, ({ source }) => {
      if (source?.type === 'post') return { title: '讨论', path: 'community/same' }
      if (source?.type === 'project' && source.project === 'same')
        return { title: '项目', path: 'project/same' }
    })
    expect(connectedNotes(graph, 0)).toHaveLength(0)
    expect(connectedNotes(graph, 1)).toHaveLength(0)
    expect(connectedNotes(graph, 2)).toMatchObject([{ note: { id: 'd' }, reasons: ['共同出处'] }])
    expect(graph.vertices.filter((v) => v.path).map((v) => v.title)).toEqual(['讨论', '项目'])
    expect(graph.vertices.filter((v) => v.page)).toHaveLength(5)
  })
  it('按住标签时牵动邻居，放手后回弹，固定节点保持原位', () => {
    const graph = noteNetwork(fieldbook, () => undefined)
    const motion = createMotion(graph, 2)
    const handle = graph.index.get('tag:技术表达')!
    const hub = motion.points[handle]!
    const group = connectedNotes(graph, handle)
    expect(group).toHaveLength(4)
    const pinned = motion.points[group[0]!.i]!
    const neighbor = motion.points[group[1]!.i]!
    pinned.locked = true
    const origin = { x: pinned.x, y: pinned.y }
    const start = neighbor.x
    hub.held = true
    const end = hub.x + 240
    hub.x = end
    motion.settle(18)
    expect(hub.x).toBe(end)
    expect(neighbor.x).toBeGreaterThan(start + 3)
    hub.held = false
    motion.settle(90)
    expect(hub.x).toBeLessThan(end - 3)
    expect(pinned).toMatchObject(origin)
    motion.resize(0.72)
    expect(pinned).toMatchObject(origin)
  })
  it('桌面转为竖屏后利用纵向空间，适应画布时每个圆点都在可见范围', () => {
    const graph = noteNetwork(fieldbook, () => undefined)
    const motion = createMotion(graph, 2)
    const width = 336,
      height = 410
    motion.resize(width / height)
    const { x, y, k } = framing(motion.points, width, height)
    const ys = motion.points.map((p) => p.y)
    expect((Math.max(...ys) - Math.min(...ys)) * k).toBeGreaterThan(height * 0.5)
    for (const p of motion.points) {
      expect((Math.abs(p.x - x) + p.radius) * k).toBeLessThan(width / 2)
      expect((Math.abs(p.y - y) + p.radius) * k).toBeLessThan(height / 2)
    }
  })
})
