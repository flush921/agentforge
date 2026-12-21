import { it, expect, beforeEach, afterEach } from 'vitest'
import { commandSchema, type Command } from '@/defense/core'
import type { CampusAction } from '@/defense/campus'
import { exercises } from '@/defense/workshop'
import { openDatabase, type DB } from './database'
import { execute } from './service'

let db: DB
beforeEach(() => {
  db = openDatabase(':memory:')
})
afterEach(() => db.close())

async function visitor(name?: string) {
  let token = ''
  const run = async (cmd: Command) => {
    const result = await execute(db, token, commandSchema.parse(cmd), {
      live: false,
      gated: false,
      signal: new AbortController().signal,
    })
    token = result.token
    return result.state
  }
  const open = () => run({ op: 'open' })
  const register = (handle: string) =>
    run({ op: 'register', handle, name: '同学' + handle, password: 'example-for-memory-db' })
  await open()
  if (name) await register(name)
  return { open, register, run, act: (action: CampusAction) => run({ op: 'campus', action }) }
}

it('访客私有记录随注册保留，跨账户和过期版本都不能覆盖，移除后可以恢复', async () => {
  const a = await visitor()
  const b = await visitor()
  const text = {
    kind: 'note',
    title: '一次试讲',
    book: '排练',
    tags: ['讨论'],
    color: 'jade',
    body: '个人原稿',
    source: { type: 'exercise', question: 'q01' },
  } as const
  const n = (await a.act({ ...text, tags: [...text.tags] })).campus.notes[0]!
  await a.act({
    kind: 'practice',
    question: 'q01',
    body: '个人试讲内容',
    duration: 47,
    result: 'again',
  })
  await a.act({ kind: 'bookmark', question: 'q01' })
  const s = (await a.register('mira')).campus
  expect(s.practice[0]?.duration).toBe(47)
  expect(s.bookmarks).toEqual(['q01'])
  expect(s.notes[0]?.id).toBe(n.id)
  const other = await b.open()
  expect(other.campus.notes).toEqual([])
  expect(other.campus.practice).toEqual([])
  expect(other.campus.bookmarks).toEqual([])
  const patch = { ...text, id: n.id, stamp: n.stamp, tags: ['修改'], body: '修改后的内容' }
  await expect(b.act(patch)).rejects.toMatchObject({ status: 409 })
  await expect(
    b.act({ ...text, tags: [], source: { type: 'note', note: n.id } }),
  ).rejects.toMatchObject({ status: 404 })
  await expect(b.act({ kind: 'erasePractice', id: s.practice[0]!.id })).rejects.toMatchObject({
    status: 404,
  })
  const current = (await a.act(patch)).campus.notes[0]!
  await expect(a.act(patch)).rejects.toMatchObject({ status: 409 })
  const organize = { kind: 'organize' as const, id: n.id, stamp: current.stamp }
  await expect(a.act({ ...organize, action: 'erase' })).rejects.toMatchObject({ status: 409 })
  const trashed = (await a.act({ ...organize, action: 'trash' })).campus.notes[0]!
  expect(trashed.trash).toBe(true)
  const restored = await a.act({ ...organize, action: 'restore', stamp: trashed.stamp })
  expect(restored.campus.notes[0]).toMatchObject({ trash: false, body: patch.body })
})

it('发帖、同题对照、点赞、收藏、回复、采纳和撤回只改变相应的公开内容', async () => {
  const a = await visitor('aria'),
    b = await visitor('bravo'),
    guest = await visitor()
  const draft = {
    kind: 'post' as const,
    board: 'defense' as const,
    question: 'q22',
    title: '我这样回答',
    body: '一条公开的答法',
    tags: ['现场演示'],
    work: 'forge',
  }
  await expect(guest.act(draft)).rejects.toMatchObject({ status: 403 })
  await expect(a.act({ ...draft, board: 'campus' })).rejects.toThrow('答辩互助')
  const created = await a.act(draft)
  const post = created.savedId!
  const row = created.posts.find((p) => p.id === post)!
  expect(row).toMatchObject({ question: 'q22', work: 'forge', mine: true })
  await expect(b.act({ ...draft, id: post, stamp: row.edited })).rejects.toMatchObject({
    status: 409,
  })
  await b.act({ kind: 'like', post })
  await b.act({ kind: 'follow', person: created.actor.id })
  const saved = await b.run({ op: 'star', post })
  expect(saved.posts.find((p) => p.id === post)).toMatchObject({
    saved: true,
    liked: true,
    likes: 1,
    mine: false,
  })
  const comments = (await b.run({ op: 'comment', post, body: '能看看修订过程吗？' })).posts.find(
    (p) => p.id === post,
  )!.comments
  const parent = comments[0]!.id
  await expect(b.act({ kind: 'resolve', post, comment: parent })).rejects.toMatchObject({
    status: 403,
  })
  await expect(
    a.run({ op: 'comment', post: 'forge', parent, body: '不能串帖' }),
  ).rejects.toMatchObject({ status: 404 })
  await a.run({ op: 'comment', post, parent, body: '在审校意见下方可以对照。' })
  const state = await a.act({ kind: 'resolve', post, comment: parent })
  expect(state.posts.find((p) => p.id === post)?.accepted).toBe(parent)
  expect(state.campus.alerts.map((x) => x.kind)).toEqual(
    expect.arrayContaining(['like', 'follow', 'comment']),
  )
  expect((await b.open()).campus.alerts.map((x) => x.kind)).toEqual(
    expect.arrayContaining(['resolve', 'reply']),
  )
  await b.run({ op: 'removeComment', comment: parent })
  expect((await a.open()).posts.find((p) => p.id === post)?.accepted).toBeUndefined()
  await expect(b.run({ op: 'unshare', post })).rejects.toMatchObject({ status: 403 })
  await a.run({ op: 'unshare', post })
  expect((await b.open()).posts.some((p) => p.id === post)).toBe(false)
  expect(db.prepare('SELECT 1 FROM practice_topics WHERE post=?').get(post)).toBeUndefined()
})

it('公开作品不泄露私有项目，同一评价原地更新，撤展时解除帖子关联并移除互评', async () => {
  const a = await visitor('alfa'),
    b = await visitor('beta')
  const project = (
    await a.run({
      op: 'create',
      title: '私有工程名称',
      category: '课堂',
      about: '组内方案',
      docs: [],
    })
  ).project!
  const data = await a.run({
    op: 'share',
    pid: project.id,
    version: project.version,
    title: '给同学看的摘要',
    description: '声音的故事',
    exhibit: {
      category: '课堂',
      approach: '课堂速记',
      request: '欢迎提问',
      tags: ['课堂'],
      color: 'sun',
    },
  })
  const post = data.savedId!
  expect(data.posts.find((p) => p.id === post)?.ownProject).toBe(project.id)
  const thread = {
    kind: 'post' as const,
    board: 'making' as const,
    title: '方案讨论',
    body: '请看作品',
    tags: [],
    work: post,
  }
  const id = (await a.act(thread)).savedId
  await expect(b.act(thread)).rejects.toMatchObject({ status: 403 })
  const publicView = await b.open()
  expect(JSON.stringify(publicView)).not.toContain(project.id)
  expect(JSON.stringify(publicView)).not.toContain(project.title)
  expect(publicView.posts.find((p) => p.id === post)?.exhibit?.approach).toBe('课堂速记')
  const rating: Extract<CampusAction, { kind: 'rating' }> = {
    kind: 'rating',
    post,
    values: [2, 3, 4, 5],
    strength: '演示清楚',
    advice: '补一句限制',
  }
  await expect(a.act(rating)).rejects.toMatchObject({ status: 403 })
  expect(
    commandSchema.safeParse({ op: 'campus', action: { ...rating, values: [2, 3, 4, 6] } }).success,
  ).toBe(false)
  await b.act(rating)
  const feedback = (await b.act({ ...rating, advice: '更新后的建议' })).campus.ratings
  expect(feedback).toHaveLength(1)
  expect(feedback[0]?.advice).toBe('更新后的建议')
  expect((await a.open()).campus.alerts[0]?.kind).toBe('rating')
  await a.run({ op: 'unshare', post })
  const after = await b.open()
  expect(after.campus.ratings).toHaveLength(0)
  expect(after.posts.find((p) => p.id === id)?.work).toBeUndefined()
  expect((await a.open()).projects.some((p) => p.id === project.id)).toBe(true)
})

it('每道练习的两段示范和示范笔记的出处可用，不混入用户记录', async () => {
  const { answerExamples } = await import('@/viva/campus/answer-examples')
  const { fieldbook } = await import('@/viva/campus/fieldbook')
  const s = await (await visitor()).open()
  for (const q of exercises) expect(answerExamples[q.id]).toHaveLength(4)
  for (const { source } of fieldbook) {
    if (source.type === 'post') expect(s.posts.some((x) => x.id === source.post)).toBe(true)
    else if (source.type === 'exercise')
      expect(exercises.some((q) => q.id === source.question)).toBe(true)
  }
  expect(s.campus.notes.length + s.campus.practice.length + s.campus.ratings.length).toBe(0)
})
