import { NextRequest, NextResponse } from 'next/server'
import { commandSchema, VivaError } from '@/defense/core'
import { getDb, lifetime, identify } from '@/server/viva/database'
import { execute, type Runtime } from '@/server/viva/service'
import { getEnv } from '@/server/env'
import { supportsSpeech } from '@/server/viva/speech'
import { getLlm } from '@/server/llm'
import { checkAccess } from '@/server/access'
import { checkRateLimit, getClientKey } from '@/server/rate-limit'
import { pulseSchema } from '@/defense/presence'
import { pulse } from '@/server/viva/presence'
import { rehearsalRequest } from '@/defense/rehearsal'
import { rehearse } from '@/server/viva/rehearsal'
import { z } from 'zod'
import { studyRequest } from '@/defense/academy/state'
import { study } from '@/server/viva/academy'
import { hasModelSession, setModelSession } from '@/server/viva/model-session'

const switchModel = z.object({
  op: z.literal('modelAccess'),
  enabled: z.boolean(),
  pid: z.string().min(1).max(128).optional(),
})
const requests = z.union([commandSchema, rehearsalRequest, studyRequest, switchModel])

export const runtime = 'nodejs'
const COOKIE = 'wenbian.session'
const headers = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }
const MAX_BYTES = 2_100_000
function errorInfo(error: unknown) {
  if (error instanceof VivaError) return { message: error.message, status: error.status }
  if (error instanceof Error && error.name === 'AbortError')
    return { message: '已取消本次操作。', status: 408 }
  return { message: '本次操作未能完成，请检查服务后重试。', status: 500 }
}
async function readBody(req: Request) {
  if (!req.body || Number(req.headers.get('content-length')) > MAX_BYTES)
    throw new VivaError('请求内容过大或为空。', 413)
  const reader = req.body.getReader(),
    decoder = new TextDecoder()
  let raw = '',
    length = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    length += value.byteLength
    if (length > MAX_BYTES) {
      await reader.cancel()
      throw new VivaError('请缩小上传批次。', 413)
    }
    raw += decoder.decode(value, { stream: true })
  }
  try {
    return JSON.parse(raw + decoder.decode())
  } catch {
    throw new VivaError('无法识别请求。')
  }
}
export async function POST(req: NextRequest) {
  try {
    const origin = req.headers.get('origin')
    if (
      req.headers.get('x-wenbian') !== '1' ||
      !req.headers.get('content-type')?.startsWith('application/json') ||
      req.headers.get('sec-fetch-site') === 'cross-site' ||
      (origin && (!URL.canParse(origin) || new URL(origin).host !== req.headers.get('host')))
    )
      throw new VivaError('请从本站操作。', 403)
    const payload: unknown = await readBody(req)
    const token = req.cookies.get(COOKIE)?.value ?? ''
    const db = getDb()
    const actor = identify(db, token)
    const expected = req.headers.get('x-wenbian-actor')
    if (expected && expected !== actor?.id) throw new VivaError('会话已变化，请刷新后再操作。', 401)
    const key = getClientKey(req)
    if (payload && typeof payload === 'object' && 'op' in payload && payload.op === 'pulse') {
      const data = pulseSchema.safeParse(payload)
      if (!data.success) throw new VivaError('项目或页面无效。')
      const limit = checkRateLimit('run', 'presence:' + (actor?.id ?? key))
      if (!limit.ok) throw new VivaError('同步过于频繁，请稍后重试。', 429)
      return NextResponse.json(pulse(db, actor, data.data), { headers })
    }
    const parsed = requests.safeParse(payload)
    if (!parsed.success) throw new VivaError('输入信息不完整或超出限制，请检查后再试。')
    const cmd = parsed.data
    // Bad optional model configuration must not disable the offline workspace.
    let env: ReturnType<typeof getEnv> | undefined
    try {
      env = getEnv()
    } catch {
      env = undefined
    }
    const isLive = 'live' in cmd && cmd.live
    const restricted = ['register', 'login', 'join', 'modelAccess'].includes(cmd.op)
    const limit = checkRateLimit(
      isLive || restricted ? 'generate' : 'run',
      (isLive ? 'model:' : restricted ? 'account:' : 'base:') + key,
    )
    if (!limit.ok) throw new VivaError('操作频繁，请在 ' + limit.retryAfterSec + ' 秒后再试。', 429)
    const active = !!actor && hasModelSession(db, token, env)
    const rt: Runtime = {
      aiActive: active,
      strictModel: active && !!isLive,
      signal: req.signal,
      live: env?.LLM_MODE === 'live',
      gated: !!env?.ACCESS_CODE,
      speech: supportsSpeech(env),
    }
    if (cmd.op === 'modelAccess') {
      if (!actor || !expected || expected !== actor.id)
        throw new VivaError('请刷新后再开启模型。', 401)
      if (!env?.ACCESS_CODE || env.LLM_MODE !== 'live')
        throw new VivaError('暂无可开启的评审通道。', 409)
      if (cmd.enabled && checkAccess(req, env))
        throw new VivaError('访问码不正确，请核对评审说明。', 403)
      const result = await execute(db, token, { op: 'open', pid: cmd.pid }, rt)
      setModelSession(db, token, env, cmd.enabled)
      result.state.aiActive = cmd.enabled
      return NextResponse.json({ state: result.state }, { headers })
    }
    if (isLive) {
      if (!actor) throw new VivaError('会话过期，请刷新。', 401)
      if (!env || !rt.live) throw new VivaError('服务未配置大模型。', 409)
      if (!active && checkAccess(req, env))
        throw new VivaError('模型授权已过期或访问码无效，请重新开启 AI。', 403)
      rt.client = getLlm()
    }
    if (cmd.op === 'academy') {
      return NextResponse.json({ data: await study(db, token, cmd, rt) }, { headers })
    }
    if (cmd.op === 'rehearsal') {
      return NextResponse.json({ data: await rehearse(db, token, cmd, rt) }, { headers })
    }
    if (isLive) {
      const encoder = new TextEncoder()
      const stream = new ReadableStream({
        async start(controller) {
          const send = (payload: unknown) => {
            if (!req.signal.aborted)
              controller.enqueue(encoder.encode(JSON.stringify(payload) + '\n'))
          }
          try {
            const result = await execute(db, token, cmd, {
              ...rt,
              emit: (part) => send({ step: part }),
            })
            send({ state: result.state })
          } catch (e) {
            send({ error: errorInfo(e) })
          } finally {
            controller.close()
          }
        },
      })
      return new Response(stream, {
        headers: {
          ...headers,
          'content-type': 'application/x-ndjson; charset=utf-8',
          'x-accel-buffering': 'no',
        },
      })
    }
    const result = await execute(db, token, cmd, rt)
    const res = NextResponse.json({ state: result.state }, { headers })
    if (result.token !== token)
      res.cookies.set(COOKIE, result.token, {
        httpOnly: true,
        maxAge: lifetime / 1000,
        sameSite: 'lax',
        secure:
          req.nextUrl.protocol === 'https:' || req.headers.get('x-forwarded-proto') === 'https',
        path: '/',
      })
    return res
  } catch (err) {
    const error = errorInfo(err)
    return NextResponse.json({ error }, { status: error.status, headers })
  }
}
