import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from '@/app/api/viva/route'
import { getDb, openDatabase, type DB } from './database'
import { resetRateLimitForTests } from '../rate-limit'
import { getEnv } from '../env'
import { getLlm } from '../llm'
import { units } from '@/defense/academy/courses'
import type { Snapshot } from '@/defense/core'

vi.mock('./database', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./database')>()),
  getDb: vi.fn(),
}))
vi.mock('../env', () => ({ getEnv: vi.fn() }))
vi.mock('../llm', () => ({ getLlm: vi.fn() }))
let database: DB
beforeEach(() => {
  database = openDatabase(':memory:')
  vi.mocked(getDb).mockReturnValue(database)
  vi.mocked(getEnv).mockReturnValue({
    LLM_MODE: 'mock',
    LLM_MODEL: 'offline',
    ACCESS_CODE: undefined,
  })
  resetRateLimitForTests()
})
afterEach(() => {
  database.close()
  vi.resetAllMocks()
})
const origin = 'http://localhost:3000'
const address = origin + '/api/viva'
const client = () => {
  let cookie = ''
  const post = async (data: unknown, headers: Record<string, string> = {}) => {
    const response = await POST(
      new NextRequest(address, {
        method: 'POST',
        headers: {
          host: 'localhost:3000',
          origin,
          'x-wenbian': '1',
          'content-type': 'application/json',
          cookie,
          ...headers,
        },
        body: typeof data === 'string' ? data : JSON.stringify(data),
      }),
    )
    cookie = response.headers.get('set-cookie')?.split(';')[0] ?? cookie
    return response
  }
  const run = async (cmd: unknown): Promise<Snapshot> => {
    const res = await post(cmd)
    expect(res.status).toBe(200)
    return (await res.json()).state
  }
  return { post, run }
}
const open = { op: 'open' }
const create = { op: 'example', sample: 'water' }
describe('问辩 HTTP 请求边界', () => {
  it('生成的会话不可由脚本读取，状态不缓存，匿名项目相互隔离', async () => {
    const a = client(),
      b = client()
    const response = await a.post(open, { 'x-forwarded-proto': 'https' })
    expect(response.headers.get('cache-control')).toBe('no-store')
    for (const attr of ['HttpOnly', 'Secure', 'SameSite=lax'])
      expect(response.headers.get('set-cookie')).toContain(attr)
    const state = await a.run(create)
    const pid = state.project!.id
    expect((await a.run({ ...open, pid })).project?.id).toBe(pid)
    const other = await b.run(open)
    expect((await b.post({ ...open, pid })).status).toBe(404)
    expect((await a.post(open, { 'x-wenbian-actor': other.actor.id })).status).toBe(401)
    expect(JSON.stringify(state)).not.toContain('wenbian.session')
  })
  it.each([
    [{ origin: 'https://external.invalid' }, 403],
    [{ origin: 'null' }, 403],
    [{ 'x-wenbian': '' }, 403],
    [{ 'sec-fetch-site': 'cross-site' }, 403],
    [{ 'content-type': 'text/plain' }, 403],
    [{ 'content-length': '2100001' }, 413],
  ] as [Record<string, string>, number][])('校验来源与请求大小 %#', async (headers, status) => {
    expect((await client().post(open, headers)).status).toBe(status)
  })
  it('检查分块后的体积、解析错误和参数约束', async () => {
    const { post } = client()
    expect((await post('观'.repeat(710000))).status).toBe(413)
    expect((await post('{"op":')).status).toBe(400)
    expect((await post({ op: 'register', password: '1234' })).status).toBe(400)
    expect((await post({ op: 'pulse', area: 'notes', pid: 'abc' })).status).toBe(400)
    expect((await post(create)).status).toBe(401)
  })
  it('在线状态只回传有权看到的成员标识、页面与版本', async () => {
    const a = client(),
      b = client()
    await a.run(open)
    const s = await a.run({
      op: 'register',
      handle: 'test_01',
      name: '队员',
      password: 'local-only-sample',
    })
    const project = (await a.run(create)).project!
    const pulse = { op: 'pulse', pid: project.id, area: 'room' }
    expect(await (await a.post(pulse)).json()).toEqual({
      version: project.version,
      active: [{ id: s.actor.id, area: 'room' }],
    })
    expect((await b.post(pulse)).status).toBe(401)
    await b.run(open)
    expect((await b.post(pulse)).status).toBe(404)
    await a.run({ op: 'archive', pid: project.id, version: project.version })
    expect((await a.post(pulse)).status).toBe(404)
  })
  it('模型配置缺项时保留本地功能，未启用时禁止调用', async () => {
    const a = client()
    vi.mocked(getEnv).mockImplementation(() => {
      throw new Error('test-invalid')
    })
    expect((await a.run(open)).live).toBe(false)
    const { project: p } = await a.run(create)
    expect(
      (await a.post({ op: 'review', pid: p!.id, version: p!.version, live: true })).status,
    ).toBe(409)
    expect(getLlm).not.toHaveBeenCalled()
  })
  it('仅在明确启用且访问码正确时走流式路径，错误和正常结束均可读取', async () => {
    const a = client()
    vi.mocked(getEnv).mockReturnValue({
      LLM_MODE: 'live',
      LLM_MODEL: 'fixture',
      ACCESS_CODE: 'qa-only',
    })
    vi.mocked(getLlm).mockReturnValue({
      mode: 'live',
      async generateJson() {
        throw new Error('internal trace not for clients')
      },
      async *streamAgent() {
        throw new Error('unused')
      },
    })
    await a.run(open)
    const { project: p } = await a.run(create)
    const cmd = { op: 'review', pid: p!.id, version: p!.version, live: true }
    expect((await a.post(cmd)).status).toBe(403)
    expect(getLlm).not.toHaveBeenCalled()
    const response = await a.post(cmd, { 'x-access-code': 'qa-only' })
    expect(response.headers.get('content-type')).toContain('ndjson')
    const text = await response.text()
    expect(text).not.toMatch(/internal trace|qa-only/)
    const frames = text
      .trim()
      .split('\n')
      .map((s) => JSON.parse(s))
    expect(frames[0].step.stage).toBe('材料索引')
    expect(frames.at(-1).state.project.version).toBe(p!.version + 1)
    const stale = await a.post(cmd, { 'x-access-code': 'qa-only' })
    expect(JSON.parse(await stale.text()).error.status).toBe(409)
  })
})

describe('评审访问码与会话授权', () => {
  const settings = {
    LLM_MODE: 'live' as const,
    LLM_MODEL: 'fixture',
    ACCESS_CODE: 'test-in-memory',
  }
  const enable = { op: 'modelAccess', enabled: true }
  const credentials = (state: Snapshot) => ({
    'x-wenbian-actor': state.actor.id,
    'x-access-code': settings.ACCESS_CODE,
  })
  const init = async () => {
    vi.mocked(getEnv).mockReturnValue(settings)
    const a = client(),
      b = client()
    const owner = await a.run(open),
      other = await b.run(open)
    return { a, b, owner, other }
  }
  it('只给当前会话授权，口令不随状态返回。手动关闭、过期、换码和退出均撤销授权', async () => {
    const { a, b, owner, other } = await init()
    expect((await a.post(enable)).status).toBe(401)
    expect((await a.post(enable, credentials(other))).status).toBe(401)
    expect(
      (await a.post(enable, { 'x-wenbian-actor': owner.actor.id, 'x-access-code': 'wrong' }))
        .status,
    ).toBe(403)
    expect((await a.run(open)).aiActive).toBe(false)
    const grant = async () => a.post(enable, credentials(owner))
    const active = await (await grant()).text()
    expect(active).not.toContain(settings.ACCESS_CODE)
    expect(JSON.parse(active).state.aiActive).toBe(true)
    expect((await b.run(open)).aiActive).toBe(false)
    expect((await a.run(open)).aiActive).toBe(true)
    await a.post({ ...enable, enabled: false }, { 'x-wenbian-actor': owner.actor.id })
    expect((await a.run(open)).aiActive).toBe(false)
    await grant()
    database.exec('UPDATE model_sessions SET expires = 1')
    expect((await a.run(open)).aiActive).toBe(false)
    await grant()
    vi.mocked(getEnv).mockReturnValue({ ...settings, ACCESS_CODE: 'rotated' })
    expect((await a.run(open)).aiActive).toBe(false)
    vi.mocked(getEnv).mockReturnValue(settings)
    expect((await a.run({ op: 'logout' })).aiActive).toBe(false)
    expect(database.prepare('SELECT * FROM model_sessions').all()).toHaveLength(0)
    expect(getLlm).not.toHaveBeenCalled()
  })
  it('模型中断不把规则结果当作回复，不覆盖项目、路演或课程记录', async () => {
    const { a, owner } = await init()
    await a.post(enable, credentials(owner))
    const generateJson = vi.fn(async () => {
      throw new Error('provider-error-private')
    })
    vi.mocked(getLlm).mockReturnValue({
      mode: 'live',
      generateJson,
      async *streamAgent() {
        throw new Error('not used')
      },
    })
    const p = (await a.run({ op: 'example', sample: 'forge' })).project!
    const review = await a.post({ op: 'review', pid: p.id, version: p.version, live: true })
    const stream = await review.text()
    expect(stream).not.toContain('provider-error-private')
    expect(JSON.parse(stream.trim().split('\n').at(-1)!).error.status).toBe(502)
    const after = (await a.run({ op: 'open', pid: p.id })).project!
    expect(after.version).toBe(p.version)
    expect(after.issues).toEqual(p.issues)
    const start = await a.post({
      op: 'rehearsal',
      pid: p.id,
      action: {
        kind: 'start',
        mode: 'pitch',
        doc: 'forge-talk',
        revision: p.revision,
        page: 2,
        seconds: 90,
      },
    })
    const take = (await start.json()).data.take
    const failed = await a.post({
      op: 'rehearsal',
      pid: p.id,
      live: true,
      action: {
        kind: 'turn',
        take: take.id,
        rev: take.rev,
        act: 'ask',
        say: '',
        role: 'tech',
        page: 2,
        elapsed: 12,
      },
    })
    expect(failed.status).toBe(502)
    const saved = await a.post({
      op: 'rehearsal',
      pid: p.id,
      action: { kind: 'read', take: take.id },
    })
    expect((await saved.json()).data.take.events).toEqual(take.events)
    const lesson = await a.post({
      op: 'academy',
      live: true,
      action: { kind: 'mentor', item: units[0]!.id, text: '如何说明架构选择？', goal: 'query' },
    })
    expect(lesson.status).toBe(502)
    expect(generateJson).toHaveBeenCalled()
  })
  it('只需一次授权，三席问题、无引证时的追问和助教点评均走服务端模型', async () => {
    const { a, owner } = await init()
    await a.post(enable, credentials(owner))
    const p = (await a.run({ op: 'example', sample: 'forge' })).project!
    vi.mocked(getLlm).mockReturnValue({
      mode: 'live',
      async *streamAgent() {
        throw new Error('not used')
      },
      async generateJson(req) {
        const body = JSON.parse(req.messages[0]!.content)
        const response =
          req.kind === 'plan'
            ? { calls: [] }
            : body.lesson
              ? {
                  body: '请先举一个具体操作。',
                  follow: '从哪里验证？',
                  quote: body.lesson[1].slice(0, 10),
                }
              : req.kind === 'judge'
                ? {
                    status: 'refine',
                    note: '请说明依据。',
                    follow: '你会调取哪一条日志来验证？',
                    cite: [0],
                  }
                : {
                    title: '查看现场记录',
                    question: '你们怎样根据记录解释实际的操作？',
                    why: '核对实施过程',
                    advice: '打开实际日志',
                    quote: body.evidence[0].content.slice(0, 15),
                    cite: [0],
                  }
        return { text: JSON.stringify(response), usage: { inputTokens: 1, outputTokens: 1 } }
      },
    })
    const last = async (body: object) =>
      JSON.parse(
        (await (await a.post({ ...body, pid: p.id, live: true })).text())
          .trim()
          .split('\n')
          .at(-1)!,
      )
    const panel = await last({ op: 'review', version: p.version })
    expect(panel.state.project.issues).toHaveLength(3)
    expect(panel.state.project.issues.every((q: { origin: string }) => q.origin === 'model')).toBe(
      true,
    )
    const exam = await last({
      op: 'answer',
      version: panel.state.project.version,
      issue: panel.state.project.issues[0].id,
      body: '我不知道',
      amend: false,
      duration: 10,
      refs: [],
    })
    expect(exam.state.project.answers.at(-1)).toMatchObject({
      mode: 'model',
      status: 'refine',
      follow: '你会调取哪一条日志来验证？',
    })
    const lesson = await a.post({
      op: 'academy',
      live: true,
      action: { kind: 'mentor', item: units[0]!.id, text: '要如何说明？', goal: 'query' },
    })
    expect((await lesson.json()).data.reply.origin).toBe('model')
  })
})
