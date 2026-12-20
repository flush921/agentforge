import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from '@/app/api/viva/route'
import { getDb, openDatabase, type DB } from './database'
import { resetRateLimitForTests } from '../rate-limit'
import { getEnv } from '../env'
import { getLlm } from '../llm'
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
