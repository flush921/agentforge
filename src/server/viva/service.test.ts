import { it, describe, expect, afterEach, beforeEach } from 'vitest'
import { openDatabase, identify, type DB } from './database'
import { execute, type Runtime } from './service'
import { type Command, type SessionProject, type Snapshot } from '@/defense/core'
import { templateAnswer } from '@/defense/examples'
import type { LlmClient } from '../llm/types'

let db: DB
const rt = { signal: new AbortController().signal, live: false, gated: false }
beforeEach(() => {
  db = openDatabase(':memory:')
})
afterEach(() => db.close())
async function setup() {
  let token = '',
    s: Snapshot
  const run = async (cmd: Command, cfg: Runtime = rt) => {
    const res = await execute(db, token, cmd, cfg)
    token = res.token
    s = res.state
    return s
  }
  await run({ op: 'open' })
  return {
    run,
    get token() {
      return token
    },
    get s() {
      return s
    },
    get p(): SessionProject {
      return s.project!
    },
    get fields() {
      return { pid: s.project!.id, version: s.project!.version }
    },
  }
}
describe('问辩 · 项目与会话', () => {
  it('访客可以先试再注册；旧会话立即失效，退出后私有项目隔离', async () => {
    const a = await setup()
    await a.run({ op: 'example', sample: 'forge' })
    const old = a.token
    const { pid } = a.fields
    await a.run({ op: 'register', handle: 'demo', name: '甲', password: 'temporary-sample' })
    expect(identify(db, old)).toBeUndefined()
    expect(a.s.projects).toHaveLength(1)
    await a.run({ op: 'logout' })
    await expect(a.run({ op: 'open', pid })).rejects.toMatchObject({ status: 404 })
    await expect(
      a.run({ op: 'login', handle: 'demo', password: 'wrong-password' }),
    ).rejects.toMatchObject({ status: 401 })
    await a.run({ op: 'login', handle: 'demo', password: 'temporary-sample' })
    await a.run({ op: 'open', pid })
    expect(a.p.title).toBe('AgentForge')
  })
  it('更换材料后不沿用之前判决，历史保留证据快照', async () => {
    const a = await setup()
    await a.run({ op: 'example', sample: 'forge' })
    const q = a.p.issues[0]!
    await a.run({
      op: 'answer',
      ...a.fields,
      issue: q.id,
      body: templateAnswer('accuracy'),
      refs: q.refs,
      duration: 45,
      amend: false,
      live: false,
    })
    expect(a.p.issues[0]!.status).toBe('justified')
    const stale = a.fields
    await a.run({ op: 'remove', ...a.fields, doc: 'experiments' })
    expect(a.p.answers[0]?.proofs.length).toBeGreaterThan(0)
    expect(
      a.p.issues.some(
        (i) => i.refs.some((r) => r.doc === 'experiments') || i.status === 'justified',
      ),
    ).toBe(false)
    await expect(a.run({ op: 'remove', ...stale, doc: 'code' })).rejects.toMatchObject({
      status: 409,
    })
    await expect(
      a.run({
        op: 'answer',
        ...a.fields,
        issue: q.id,
        body: '旧答案',
        refs: [],
        duration: 1,
        amend: false,
        live: false,
      }),
    ).rejects.toMatchObject({ status: 409 })
  })
  it('持久化文本材料，引用不能跨版本或越界', async () => {
    const a = await setup()
    await a.run({ op: 'create', title: '测试', about: '试用', category: '实验', docs: [] })
    expect(a.p.issues).toHaveLength(0)
    await a.run({
      op: 'add',
      ...a.fields,
      docs: [
        {
          name: '试验记录',
          kind: 'text',
          parts: [{ text: '一共 150 份，回收 100 份问卷。', label: '第1页' }],
        },
      ],
    })
    expect(a.p.issues).toHaveLength(3)
    await expect(
      a.run({
        op: 'challenge',
        ...a.fields,
        question: '怎么办',
        role: 'tech',
        ref: { doc: a.p.documents[0]!.id, n: 2 },
      }),
    ).rejects.toThrow('有效')
    await a.run({ op: 'open', pid: a.p.id })
    expect(a.p.revision).toBe(2)
  })
  it('项目单次邀请、多人互审、撤权及公开边界', async () => {
    const a = await setup(),
      b = await setup(),
      c = await setup()
    for (const [i, x] of [a, b, c].entries())
      await x.run({
        op: 'register',
        handle: 'test' + i,
        name: '队员' + i,
        password: 'just-testing-password',
      })
    await a.run({ op: 'example', sample: 'water' })
    const id = a.p.id
    await expect(
      b.run({ op: 'task', ...a.fields, title: '未授权', owner: b.s.actor.id }),
    ).rejects.toMatchObject({ status: 404 })
    const code = (await a.run({ op: 'invite', ...a.fields })).invite!
    await b.run({ op: 'join', code })
    expect(b.p.members).toHaveLength(2)
    await expect(c.run({ op: 'join', code })).rejects.toThrow('无效')
    await expect(
      b.run({ op: 'share', ...b.fields, title: 'xx', description: '私有' }),
    ).rejects.toMatchObject({ status: 403 })
    await b.run({ op: 'task', ...b.fields, title: '补充水表读数', owner: b.s.actor.id })
    const task = b.p.tasks[0]!.id
    await b.run({ op: 'taskEdit', ...b.fields, task, state: 'verify', note: '已校正' })
    await expect(b.run({ op: 'taskEdit', ...b.fields, task, state: 'done' })).rejects.toThrow(
      '另一位',
    )
    await a.run({ op: 'open', pid: id })
    await a.run({ op: 'taskEdit', ...a.fields, task, state: 'done' })
    expect(a.p.tasks[0]!.state).toBe('done')
    await a.run({ op: 'share', ...a.fields, title: '公开部分', description: '梳理试点范围' })
    await c.run({ op: 'open' })
    expect(JSON.stringify(c.s)).not.toContain('已校正')
    const post = c.s.posts.find((p) => p.title === '公开部分')!.id
    await c.run({ op: 'comment', post, body: '讲得清楚' })
    expect(c.s.posts.find((p) => p.id === post)!.comments[0]!.text).toBe('讲得清楚')
    await a.run({ op: 'revoke', ...a.fields, user: b.s.actor.id })
    await expect(b.run({ op: 'open', pid: id })).rejects.toMatchObject({ status: 404 })
    await a.run({ op: 'unshare', post })
    expect(a.s.posts.some((p) => p.id === post)).toBe(false)
  })
})
function stub(good: boolean): LlmClient {
  return {
    mode: 'live',
    generateJson: async (req) => {
      const visible = JSON.parse(req.messages[0]!.content)
      const value =
        req.kind === 'plan'
          ? { calls: [{ role: 'tech', tool: 'lookup', query: '监测' }] }
          : req.kind === 'review'
            ? {
                title: '复核现场',
                question: '试点样本如何选择？',
                why: '核对',
                advice: '说明',
                cite: [0],
                quote: good ? visible.evidence[0].content.slice(0, 12) : '虚构外部内容',
              }
            : { status: 'justified', note: '样本数符合', follow: '', cite: [0] }
      return { text: JSON.stringify(value), usage: { inputTokens: 1, outputTokens: 1 } }
    },
    async *streamAgent() {
      throw new Error('unused')
    },
  }
}
it.each([false, true])('检验模型引文 %s，未定位原文就使用本地分析', async (good) => {
  const a = await setup()
  await a.run({ op: 'example', sample: 'water' })
  const data = await a.run(
    { op: 'review', ...a.fields, live: true },
    { ...rt, client: stub(good), live: true },
  )
  expect(data.project?.issues.some((x) => x.origin === 'model')).toBe(good)
  const q = a.p.issues.find((i) => i.check)!
  await a.run(
    {
      op: 'answer',
      ...a.fields,
      issue: q.id,
      body: '我不想回答这个问题。',
      refs: q.refs,
      duration: 15,
      amend: false,
      live: true,
    },
    { ...rt, client: stub(true), live: true },
  )
  expect(a.p.answers[0]?.status).toBe('refine')
})
