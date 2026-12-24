import { afterEach, beforeEach, it, expect, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from '@/app/api/viva/speech/route'
import { getDb, openDatabase, guest, identify, type DB } from './database'
import { getEnv } from '../env'
import { wave } from '@/defense/audio'
import { resetRateLimitForTests } from '../rate-limit'

vi.mock('./database', async (original) => ({
  ...(await original<typeof import('./database')>()),
  getDb: vi.fn(),
}))
vi.mock('../env', () => ({ getEnv: vi.fn() }))
const env = {
  ACCESS_CODE: undefined,
  LLM_MODE: 'live',
  LLM_MODEL: 'offline',
  LLM_BASE_URL: 'https://api.deepseek.com/v1',
  LLM_API_KEY: 'local-test-credential',
} as const
const gateway = vi.fn<typeof fetch>()
const clip = wave(new Float32Array(1600))
const sentence = JSON.stringify({
  text: '从点击生成开始，你们在服务端做了哪些检查？',
  voice: 'tide',
})
let db: DB, token: string, actor: string
beforeEach(() => {
  db = openDatabase(':memory:')
  vi.mocked(getDb).mockReturnValue(db)
  vi.mocked(getEnv).mockReturnValue(env)
  resetRateLimitForTests()
  token = guest(db)
  actor = identify(db, token)!.id
  // No test in this file can issue a model request.
  vi.stubGlobal('fetch', gateway)
})
afterEach(() => {
  db.close()
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})
function send(body: string | Uint8Array<ArrayBuffer>, extra: Record<string, string> = {}) {
  return POST(
    new NextRequest('http://localhost:3000/api/viva/speech', {
      method: 'POST',
      headers: {
        'x-wenbian': '1',
        host: 'localhost:3000',
        origin: 'http://localhost:3000',
        'x-wenbian-actor': actor,
        cookie: 'wenbian.session=' + token,
        'content-type': typeof body === 'string' ? 'application/json' : 'audio/wav',
        ...extra,
      },
      body,
    }),
  )
}
it('转写使用单个 WAV 表单，前端仅拿到文本', async () => {
  gateway.mockResolvedValueOnce(
    Response.json({ request_id: 'offline', duration_ms: 100, text: '举一个显示结果的例子。' }),
  )
  const r = await send(clip)
  expect(r.status).toBe(200)
  expect(await r.json()).toEqual({ text: '举一个显示结果的例子。' })
  const [path, req] = gateway.mock.calls[0]!
  expect(path).toBe('https://api.deepseek.com/v1/tools/asr')
  expect(req?.body).toBeInstanceOf(FormData)
  const part = (req!.body as FormData).get('file') as File
  expect(part.type).toBe('audio/wav')
  expect(part.size).toBe(clip.length)
  expect(new Headers(req?.headers).get('Authorization')).toBe('Bearer ' + env.LLM_API_KEY)
})
it('朗读只发所选发言和音色，回复为禁止缓存的 WAV', async () => {
  gateway.mockResolvedValueOnce(new Response(clip))
  const r = await send(sentence)
  const [path, req] = gateway.mock.calls[0]!
  expect(path).toBe('https://api.deepseek.com/v1/tools/tts')
  expect(JSON.parse(String(req?.body))).toEqual({
    text: JSON.parse(sentence).text,
    voice_id: 'tide',
    format: 'wav',
    filter_markdown: true,
  })
  expect(r.headers.get('content-type')).toBe('audio/wav')
  expect(r.headers.get('cache-control')).toBe('no-store')
  expect((await r.arrayBuffer()).byteLength).toBe(clip.byteLength)
})
it('跨站、过期身份、访问码、非官方地址和本地模式都会在外发前停止', async () => {
  expect((await send(sentence, { origin: 'https://example.org' })).status).toBe(403)
  expect((await send(sentence, { 'x-wenbian-actor': 'another' })).status).toBe(401)
  vi.mocked(getEnv).mockReturnValue({ ...env, ACCESS_CODE: 'test-only' })
  expect((await send(sentence)).status).toBe(403)
  vi.mocked(getEnv).mockReturnValue({
    ...env,
    LLM_BASE_URL: 'https://example.org/api.deepseek.com',
  })
  expect((await send(sentence)).status).toBe(409)
  vi.mocked(getEnv).mockReturnValue({ ...env, LLM_MODE: 'mock' })
  expect((await send(clip)).status).toBe(409)
  expect(gateway).not.toHaveBeenCalled()
})
it('拒绝损坏录音、超长录音和无效音色，忽略上游错误详情', async () => {
  expect((await send(clip.slice(10))).status).toBe(400)
  expect((await send(new Uint8Array(3840046))).status).toBe(413)
  expect((await send(JSON.stringify({ voice: 'other', text: '试一试' }))).status).toBe(400)
  expect(gateway).not.toHaveBeenCalled()
  gateway.mockResolvedValueOnce(new Response('not-for-client', { status: 402 }))
  const res = await send(sentence)
  expect(res.status).toBe(502)
  expect(await res.text()).not.toContain('not-for-client')
})
