import { it, expect, beforeEach, afterEach } from 'vitest'
import { strFromU8, unzipSync } from 'fflate'
import { guest, openDatabase, type DB } from './database'
import { study } from './academy'
import { challenges, stations } from '@/defense/academy/trail'
import { units, courses, findUnit } from '@/defense/academy/courses'
import { library, shelves } from '@/defense/academy/library'
import { makeSlides } from '@/defense/academy/pptx'
import { studyRequest, type StudyAction } from '@/defense/academy/state'
let db: DB
beforeEach(() => {
  db = openDatabase(':memory:')
})
afterEach(() => db.close())
const play = (token: string, action: StudyAction) =>
  study(db, token, studyRequest.parse({ op: 'academy', action }), {
    signal: new AbortController().signal,
    gated: false,
    live: false,
  })
it('章节、关卡和资源有独立入口，四份模板含可编辑标题与内部幻灯片关系', () => {
  expect(courses).toHaveLength(10)
  expect(units).toHaveLength(30)
  expect(challenges).toHaveLength(48)
  expect(library).toHaveLength(63)
  expect(library.filter((x) => x.category === 'PPT 模板')).toHaveLength(4)
  expect(stations.every((s) => !!findUnit(s.unit))).toBe(true)
  const ids = [...units, ...challenges, ...library].map((x) => x.id)
  expect(new Set(ids).size).toBe(ids.length)
  expect(shelves.every((c) => library.some((x) => x.category === c))).toBe(true)
  for (const f of library.filter((x) => x.category === 'PPT 模板')) {
    const files = unzipSync(makeSlides(f))
    const relations = strFromU8(files['ppt/_rels/presentation.xml.rels']!)
    const manifest = strFromU8(files['ppt/presentation.xml']!)
    expect(manifest.match(/<p:sldId /g)).toHaveLength(6)
    f.pages.forEach(([title], i) => {
      const path = 'slides/slide' + (i + 2) + '.xml'
      expect(relations).toContain(path)
      expect(strFromU8(files['ppt/' + path]!)).toContain('<a:t>' + title + '</a:t>')
    })
  }
})
it('重进可读本人进度、清单与收藏，另一名访客无权查看', async () => {
  const a = guest(db),
    b = guest(db)
  await play(a, { kind: 'finish', item: units[2]!.id, text: '我选择当场展示。' })
  const item = library.find((f) => f.category === '备赛清单')!.id
  await play(a, { kind: 'list', item, done: [1, 2] })
  await play(a, { kind: 'bookmark', item, on: true })
  const now = await play(a, { kind: 'read' })
  expect(now.lists[item]).toEqual([1, 2])
  expect(now.progress[units[2]!.id]?.text).toBe('我选择当场展示。')
  expect(now.bookmarks).toEqual([item])
  const other = await play(b, { kind: 'read' })
  expect(other.bookmarks).toHaveLength(0)
  expect(other.progress).toEqual({})
  expect(other.lists).toEqual({})
})
it('客观题在服务端校对，禁用词、超时和主动再练均不可伪装成通过', async () => {
  const t = guest(db)
  const go = (item: string, choices: number[], text = '', elapsed = 1) =>
    play(t, { kind: 'attempt', item, text, elapsed, result: 'ok', choices })
  const pick = challenges.find((c) => c.type === 'pick')!
  expect((await go(pick.id, [(pick.answer! + 1) % 3])).passes).toEqual([])
  expect((await go(pick.id, [pick.answer!])).passes).toEqual([pick.id])
  const order = challenges.find((c) => c.type === 'order')!
  await expect(go(order.id, [0, 1, 2, 2])).rejects.toThrow()
  expect((await go(order.id, [0, 1, 2, 3])).passes).toContain(order.id)
  const oral = challenges.find((c) => !!c.forbid)!
  expect((await go(oral.id, [], '这个AI能够回答')).passes).not.toContain(oral.id)
  expect((await go(oral.id, [], '根据问题找回原文', 90)).passes).not.toContain(oral.id)
  expect((await go(oral.id, [], '根据问题找回原文')).passes).toContain(oral.id)
})
it('关闭模型时随堂助手只返回指定章节中已有的内容', async () => {
  const item = units[10]!
  const r = await play(guest(db), {
    kind: 'mentor',
    goal: 'query',
    item: item.id,
    text: '举个例子？',
  })
  expect(r.reply).toMatchObject({ origin: 'rule', quote: item.idea, body: item.after })
})
