import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { getDb, identify } from '@/server/viva/database'
import { getEnv } from '@/server/env'
import { supportsSpeech } from '@/server/viva/speech'
import { hasModelSession } from '@/server/viva/model-session'
import { checkAccess } from '@/server/access'
import { checkRateLimit, getClientKey } from '@/server/rate-limit'
import { scrub } from '@/defense/document'
import { VivaError } from '@/defense/core'
import { wavDuration } from '@/defense/audio'

export const runtime = 'nodejs'
const headers = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }
const options = z.object({
  text: z.string().trim().min(1).max(600),
  voice: z.enum(['stella', 'tide']),
})
const base = 'https://api.deepseek.com/v1/tools/'
async function bytes(message: Request | Response, limit: number) {
  if (!message.body || Number(message.headers.get('content-length')) > limit)
    throw new VivaError('请缩短录音或朗读内容。', 413)
  const reader = message.body.getReader()
  let length = 0
  const chunks: Uint8Array[] = []
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    length += value.length
    if (length > limit) {
      await reader.cancel()
      throw new VivaError('音频超出大小限制。', 413)
    }
    chunks.push(value)
  }
  const data = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) {
    data.set(chunk, offset)
    offset += chunk.length
  }
  return data
}
export async function POST(req: NextRequest) {
  try {
    const origin = req.headers.get('origin')
    if (
      req.headers.get('x-wenbian') !== '1' ||
      req.headers.get('sec-fetch-site') === 'cross-site' ||
      (origin && (!URL.canParse(origin) || new URL(origin).host !== req.headers.get('host')))
    )
      throw new VivaError('请从本站操作。', 403)
    const token = req.cookies.get('wenbian.session')?.value ?? ''
    const actor = identify(getDb(), token)
    if (!actor || actor.id !== req.headers.get('x-wenbian-actor'))
      throw new VivaError('会话已变化，请刷新。', 401)
    const env = getEnv()
    if (!supportsSpeech(env))
      throw new VivaError('当前服务未启用 DeepSeek 语音。可以继续用文字或本机录音。', 409)
    if (!hasModelSession(getDb(), token, env) && checkAccess(req, env))
      throw new VivaError('请核对模型访问码。', 403)
    if (!checkRateLimit('generate', 'speech:' + getClientKey(req)).ok)
      throw new VivaError('调用较多，稍后再试。', 429)
    const kind = req.headers.get('content-type')?.split(';')[0]
    const asr = kind === 'audio/wav'
    const h = new Headers({ Authorization: 'Bearer ' + env.LLM_API_KEY })
    let body: FormData | string
    if (asr) {
      const data = await bytes(req, 3840044)
      if (!wavDuration(data)) throw new VivaError('请使用 120 秒以内的有效录音。')
      body = new FormData()
      body.append('file', new Blob([data], { type: 'audio/wav' }), 'utterance.wav')
    } else {
      if (kind !== 'application/json') throw new VivaError('不支持的音频请求。')
      const raw = new TextDecoder().decode(await bytes(req, 8192))
      let json: unknown
      try {
        json = JSON.parse(raw)
      } catch {
        throw new VivaError('朗读请求格式有误。')
      }
      const parsed = options.safeParse(json)
      if (!parsed.success) throw new VivaError('请选择 600 字以内的发言。')
      body = JSON.stringify({
        text: scrub(parsed.data.text),
        voice_id: parsed.data.voice,
        format: 'wav',
        filter_markdown: true,
      })
      h.set('Content-Type', 'application/json')
    }
    const response = await fetch(base + (asr ? 'asr' : 'tts'), {
      method: 'POST',
      headers: h,
      body,
      signal: AbortSignal.any([req.signal, AbortSignal.timeout(65000)]),
      redirect: 'error',
      cache: 'no-store',
    })
    if (!response.ok)
      throw new VivaError(
        response.status === 429
          ? '语音服务繁忙，稍后再试。'
          : response.status === 402
            ? '语音额度不足。'
            : '语音服务暂不可用，请检查录音、账号或稍后再试。',
        502,
      )
    if (asr) {
      const result = z.object({ text: z.string().max(6000) }).safeParse(await response.json())
      if (!result.success || !result.data.text.trim())
        throw new VivaError('未识别到清晰的发言，请重录。', 422)
      return NextResponse.json({ text: scrub(result.data.text) }, { headers })
    }
    const out = await bytes(response, 16 * 1024 * 1024)
    const magic = new TextDecoder().decode(out.slice(0, 12))
    if (!magic.startsWith('RIFF') || !magic.endsWith('WAVE') || out.length <= 44)
      throw new VivaError('未收到可播放的语音。', 502)
    return new Response(out, { headers: { ...headers, 'content-type': 'audio/wav' } })
  } catch (e) {
    const problem =
      e instanceof VivaError ? e : new VivaError('未能处理语音。可重试或继续用文字。', 502)
    return NextResponse.json({ error: problem.message }, { status: problem.status, headers })
  }
}
