import { NextRequest, NextResponse } from 'next/server'
import { commandSchema, VivaError } from '@/defense/core'
import { getDb, lifetime, identify } from '@/server/viva/database'
import { execute, type Runtime } from '@/server/viva/service'
import { getEnv } from '@/server/env'
import { getLlm } from '@/server/llm'
import { checkAccess } from '@/server/access'
import { checkRateLimit, getClientKey } from '@/server/rate-limit'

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
      (origin && new URL(origin).host !== req.headers.get('host'))
    )
      throw new VivaError('请从本站操作。', 403)
    const parsed = commandSchema.safeParse(await readBody(req))
    if (!parsed.success) throw new VivaError('输入信息不完整或超出限制，请检查后再试。')
    const cmd = parsed.data
    const token = req.cookies.get(COOKIE)?.value ?? ''
    const db = getDb(),
      env = getEnv()
    const isLive = 'live' in cmd && cmd.live
    const key = getClientKey(req)
    const restricted = ['register', 'login', 'join'].includes(cmd.op)
    const limit = checkRateLimit(
      isLive || restricted ? 'generate' : 'run',
      (isLive ? 'model:' : restricted ? 'account:' : 'base:') + key,
    )
    if (!limit.ok) throw new VivaError('操作频繁，请在 ' + limit.retryAfterSec + ' 秒后再试。', 429)
    const rt: Runtime = {
      signal: req.signal,
      live: env.LLM_MODE === 'live',
      gated: !!env.ACCESS_CODE,
    }
    if (isLive) {
      if (!identify(db, token)) throw new VivaError('会话过期，请刷新。', 401)
      if (!rt.live) throw new VivaError('服务未配置大模型。', 409)
      if (checkAccess(req, env)) throw new VivaError('模型访问码未填写或不正确。', 403)
      rt.client = getLlm()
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
