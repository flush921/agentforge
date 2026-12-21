import { it, describe, expect, afterEach, beforeEach } from 'vitest'
import { openDatabase, identify, type DB } from './database'
import { execute, type Runtime } from './service'
import { type Command, type SessionProject, type Snapshot } from '@/defense/core'
import { templateAnswer } from '@/defense/examples'
import { textDraft } from '@/defense/document'
import { comparisons, revisionLimit } from '@/defense/changes'
import { reportMarkdown } from '@/defense/report'
import { pulse } from './presence'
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
    const here = { op: 'pulse' as const, pid: id, area: 'room' as const }
    expect(() => pulse(db, c.s.actor, here)).toThrow('项目')
    expect(() => pulse(db, undefined, here)).toThrow('会话')
    expect(pulse(db, a.s.actor, here, 0).active).toEqual([{ id: a.s.actor.id, area: 'room' }])
    await expect(
      b.run({ op: 'task', ...a.fields, title: '未授权', owner: b.s.actor.id }),
    ).rejects.toMatchObject({ status: 404 })
    const code = (await a.run({ op: 'invite', ...a.fields })).invite!
    await b.run({ op: 'join', code })
    expect(b.p.members).toHaveLength(2)
    expect(pulse(db, b.s.actor, { ...here, area: 'tasks' }, 100)).toEqual({
      version: b.p.version,
      active: [
        { id: a.s.actor.id, area: 'room' },
        { id: b.s.actor.id, area: 'tasks' },
      ],
    })
    expect(pulse(db, a.s.actor, here, 32000).active).toHaveLength(1)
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
    expect(() => pulse(db, b.s.actor, here)).toThrow('项目')
    await expect(b.run({ op: 'open', pid: id })).rejects.toMatchObject({ status: 404 })
    await a.run({ op: 'unshare', post })
    expect(a.s.posts.some((p) => p.id === post)).toBe(false)
  })
})

describe('现场追问与逐条引文', () => {
  const correct = {
    points: [{ text: '演示片段报告准确率为 86.7%。', quote: '复杂度路由准确率 86.7%', cite: 0 }],
    gap: '还需逐轮记录验证判分规则。',
  }
  const testRuntime = (val: unknown): Runtime => ({
    ...rt,
    live: true,
    client: {
      ...stub(true),
      generateJson: async (request) => {
        const input = JSON.parse(request.messages[0]!.content)
        expect(input.evidence).toHaveLength(1)
        expect(input.evidence[0].location).toContain('06:52')
        if (val instanceof Error) throw val
        return {
          text: typeof val === 'string' ? val : JSON.stringify(val),
          usage: { inputTokens: 4, outputTokens: 4 },
        }
      },
    },
  })
  it('按时间定位，支持提纲与原页关联，重新评审后保留，换版后清除', async () => {
    const a = await setup()
    await a.run({ op: 'example', sample: 'forge' })
    await a.run(
      { op: 'challenge', ...a.fields, question: '06:54', role: 'data', live: true },
      testRuntime(correct),
    )
    const q = a.p.issues[0]!
    expect(q.preparation).toMatchObject({
      mode: 'model',
      gap: correct.gap,
      points: [{ text: correct.points[0]!.text, ref: { doc: 'speech', n: 0 } }],
    })
    expect(q.refs).toEqual([{ doc: 'speech', n: 0 }])
    expect(reportMarkdown(a.p)).toContain('演示片段报告准确率')
    await a.run({ op: 'review', ...a.fields, live: false })
    expect(a.p.issues.find((x) => x.id === q.id)?.preparation).toEqual(q.preparation)
    await a.run({ op: 'remove', doc: 'speech', ...a.fields })
    expect(a.p.issues.some((x) => x.id === q.id)).toBe(false)
  })
  it.each([
    { name: '无效索引', value: { ...correct, points: [{ ...correct.points[0], cite: 4 }] } },
    {
      name: '拼接引文',
      value: { ...correct, points: [{ ...correct.points[0], quote: '复杂度 86.7%' }] },
    },
    {
      name: '捏造百分比',
      value: { ...correct, points: [{ ...correct.points[0], text: '覆盖 99.9% 的输入。' }] },
    },
    {
      name: '擅自新增次数',
      value: { ...correct, points: [{ ...correct.points[0], text: '用了 984 次。' }] },
    },
    { name: '错误重用同条', value: { ...correct, points: [...correct.points, ...correct.points] } },
    { name: '建议含链接', value: { ...correct, gap: 'https://example.invalid/' } },
    { name: '缺少字段', value: { points: [] } },
    { name: '上游错误', value: new Error('sensitive-upstream') },
    { name: '无法解析', value: 'sensitive-upstream' },
  ])('$name 时回到本地片段，错误信息不外泄', async ({ value }) => {
    const a = await setup()
    await a.run({ op: 'example', sample: 'forge' })
    await a.run(
      { op: 'challenge', ...a.fields, question: '06:54', role: 'tech', live: true },
      testRuntime(value),
    )
    const q = a.p.issues[0]!
    expect(q.preparation?.mode).toBe('fallback')
    expect(q.preparation?.points[0]?.quote).toContain('86.7%')
    expect(JSON.stringify(a.s)).not.toContain('sensitive-upstream')
  })
  it('无命中不联网、不默认选中原文，可指定真实锚点', async () => {
    const a = await setup()
    await a.run({ op: 'example', sample: 'water' })
    let requests = 0
    const runtime = testRuntime(correct)
    runtime.client!.generateJson = async () => {
      requests++
      throw new Error('unreachable')
    }
    const q = { op: 'challenge', role: 'tech', question: '火星卫星轨道', live: true } as const
    await a.run({ ...q, ...a.fields }, runtime)
    expect(a.p.issues[0]).toMatchObject({
      risk: 'high',
      refs: [],
      preparation: { mode: 'rule', points: [] },
    })
    const ref = { doc: 'meters', n: 1 }
    await a.run({ ...q, ...a.fields, live: false, ref }, runtime)
    expect(a.p.issues[0]).toMatchObject({ refs: [ref], preparation: { mode: 'rule', anchor: ref } })
    expect(requests).toBe(0)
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

describe('换版复查与关联保留', () => {
  const records = (night = 9) =>
    textDraft('试点记录.csv', '场景,样本数,正确数\n白天,80,76\n夜间,20,' + night, 'data')
  const slide = (value = 95) =>
    textDraft('路演稿', '空座识别准确率达' + value + '%，即将全校推广。')
  const start = async () => {
    const a = await setup()
    await a.run({
      op: 'create',
      title: '微灯',
      about: '校园实验',
      category: '练习',
      docs: [slide(), records()],
    })
    return a
  }
  it('保留上一版建议，定位新陈述，分开显示数字对齐、重新偏离与资料缺失', async () => {
    const a = await start()
    const q = a.p.issues[0]!
    const body = '本次试点整体为 85%，白天 95%，夜间 45%，不能推到其他楼层。'
    await a.run({
      op: 'answer',
      ...a.fields,
      issue: q.id,
      refs: q.refs,
      duration: 22,
      body,
      amend: true,
      live: false,
    })
    expect(a.p.issues[0]!.status).toBe('revised')
    expect(a.p.changes).toBeUndefined()
    await a.run({ op: 'add', ...a.fields, docs: [slide(85)], replace: a.p.documents[0]!.id })
    let c = a.p.changes![0]!
    expect(c.oldAnswers).toBe(1)
    expect(comparisons(c)).toMatchObject([
      { old: { claim: 95, a: 85 }, current: { claim: 85, a: 85 }, outcome: 'clear' },
    ])
    expect(a.p.issues[0]!.status).toBe('open')
    expect(a.p.answers[0]!.revision).toBe(body)
    await a.run({
      op: 'add',
      ...a.fields,
      docs: [records(14)],
      replace: a.p.documents.find((x) => x.kind === 'data')!.id,
    })
    c = a.p.changes![0]!
    expect(c.revision).toBe(3)
    expect(comparisons(c)).toMatchObject([{ current: { claim: 85, a: 90 }, outcome: 'changed' }])
    await a.run({
      op: 'remove',
      ...a.fields,
      doc: a.p.documents.find((x) => x.kind === 'data')!.id,
    })
    expect(comparisons(a.p.changes![0]!)).toMatchObject([{ outcome: 'missing' }])
    const md = reportMarkdown(a.p)
    for (const s of [
      '数值已对齐',
      '出现新差异',
      '本版未复现',
      '复算 90%',
      'V1 → V2',
      'V3 → V4',
      body,
    ])
      expect(md).toContain(s)
  })
  it('另加一份相互冲突的报告时不能将第一份对齐当作核验通过', async () => {
    const a = await start()
    await a.run({ op: 'add', ...a.fields, docs: [slide(85)] })
    expect(comparisons(a.p.changes![0]!)[0]?.outcome).toBe('uncertain')
  })
  it('只保留有限的变更摘要，旧正文不随变更无限保存', async () => {
    const a = await start()
    for (let i = 0; i < revisionLimit + 2; i++)
      await a.run({
        op: 'add',
        ...a.fields,
        docs: [slide(85 + i)],
        replace: a.p.documents.find((d) => d.kind === 'text')!.id,
      })
    expect(a.p.changes).toHaveLength(revisionLimit)
    expect(JSON.stringify(a.p.changes)).not.toContain('即将全校推广')
  })
  it('重新评审同一版时保留稳定链接，任务关联的追问不被清除', async () => {
    const a = await start()
    const original = a.p.issues[0]!.id
    await a.run({ op: 'review', ...a.fields, focus: '空座识别准确率', live: false })
    const focus = a.p.issues.find((q) => q.title === '本轮指定追问')!
    expect(a.p.issues.filter((q) => q.id === original)).toHaveLength(1)
    await a.run({
      op: 'task',
      ...a.fields,
      issue: focus.id,
      title: '核实条件',
      owner: a.s.actor.id,
    })
    await a.run({ op: 'review', ...a.fields, live: false })
    expect(a.p.issues.map((x) => x.id)).toContain(focus.id)
    expect(a.p.issues.filter((q) => q.id === original)).toHaveLength(1)
  })
  it('服务端再次遮盖常见凭据格式，即使客户端跳过预处理', async () => {
    const a = await start()
    await a.run({
      op: 'add',
      ...a.fields,
      docs: [
        {
          name: '代码',
          kind: 'code',
          parts: [{ text: 'API_KEY=fakeCredentialForTestOnly', label: '行 1' }],
        },
      ],
    })
    expect(JSON.stringify(a.p)).not.toContain('fakeCredentialForTestOnly')
  })
})

describe('案例新练习与可恢复的归档', () => {
  it('多次进入默认同一份，主动新开时保留旧回答且使用原始材料', async () => {
    const a = await setup()
    await a.run({ op: 'example', sample: 'forge' })
    const id = a.p.id
    await a.run({ op: 'remove', ...a.fields, doc: 'experiments' })
    await a.run({ op: 'example', sample: 'forge' })
    expect(a.p.id).toBe(id)
    await a.run({ op: 'example', sample: 'forge', fresh: true })
    expect(a.s.projects).toHaveLength(2)
    expect(a.p.id).not.toBe(id)
    expect(a.p.title).toContain('练习 2')
    expect(a.p.documents.some((d) => d.id === 'experiments')).toBe(true)
    expect(a.p.answers).toEqual([])
    await a.run({ op: 'open', pid: id })
    expect(a.p.documents.some((d) => d.id === 'experiments')).toBe(false)
  })
  it('仅创建者可查看并恢复归档，旧成员权限恢复，已撤回摘要、邀请码和旧版写入不复活', async () => {
    const a = await setup(),
      b = await setup(),
      c = await setup()
    for (const [i, x] of [a, b, c].entries()) {
      await x.run({
        op: 'register',
        handle: 'archive' + i,
        name: '演练' + i,
        password: 'archivetestlocal',
      })
    }
    await a.run({ op: 'example', sample: 'voice' })
    const pid = a.p.id
    await b.run({ op: 'join', code: (await a.run({ op: 'invite', ...a.fields })).invite! })
    await a.run({ op: 'open', pid })
    await a.run({ op: 'share', ...a.fields, title: '测试归档', description: '一段公开说明' })
    const code = (await a.run({ op: 'invite', ...a.fields })).invite!
    const stale = a.fields
    await a.run({ op: 'archive', ...a.fields })
    const archivedVersion = a.s.archived![0]!.version
    await b.run({ op: 'open' })
    expect(b.s.projects).toHaveLength(0)
    expect(b.s.archived).toEqual([])
    await expect(b.run({ op: 'restore', pid, archivedVersion })).rejects.toMatchObject({
      status: 404,
    })
    await a.run({ op: 'restore', pid, archivedVersion })
    expect(a.p.members).toHaveLength(2)
    expect(a.s.archived).toEqual([])
    expect(a.s.posts.some((x) => x.title === '测试归档')).toBe(false)
    await b.run({ op: 'open', pid })
    await expect(c.run({ op: 'join', code })).rejects.toThrow('无效')
    await expect(a.run({ op: 'archive', ...stale })).rejects.toMatchObject({ status: 409 })
    await expect(a.run({ op: 'restore', pid, archivedVersion })).rejects.toMatchObject({
      status: 404,
    })
  })
})
