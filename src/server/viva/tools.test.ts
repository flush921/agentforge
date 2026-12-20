import { describe, it, expect, vi, afterEach } from 'vitest'
import { createLiveClient } from '@/server/llm/openai-compatible'
import { parseEnv } from '@/server/env-schema'
import { exampleProject } from '@/defense/examples'
import { type StageEvent, type Project } from '@/defense/core'
import { review, judgeAnswer } from './agents'
import { panelTools } from './toolbox'
import { localReview } from '@/defense/analysis'

const client = createLiveClient(
  parseEnv({
    LLM_MODE: 'live',
    LLM_BASE_URL: 'https://local-model.invalid/v1',
    LLM_API_KEY: 'test-only',
    LLM_MODEL: 'test-model',
  }),
)
const calls = [
  { role: 'data', tool: 'recompute', query: '试点 节水率' },
  { role: 'tech', tool: 'lookup', query: '采样' },
  { role: 'product', tool: 'compare', query: '用户 试点' },
]
function response(payload: string | typeof calls) {
  const chunks: object[] = []
  const add = (delta: object, finish?: string) =>
    chunks.push({
      id: 'test',
      object: 'chat.completion.chunk',
      created: 1,
      model: 'test-model',
      choices: [{ index: 0, delta, finish_reason: finish ?? null }],
    })
  add({ role: 'assistant', content: '' })
  if (typeof payload === 'string') {
    add({ content: payload.slice(0, 6) })
    add({ content: payload.slice(6) })
    add({}, 'stop')
  } else {
    payload.forEach(({ role, tool, query }, index) => {
      const args = JSON.stringify({ role, query })
      add({
        tool_calls: [
          {
            id: 't' + index,
            type: 'function',
            index,
            function: { name: tool, arguments: args.slice(0, 10) },
          },
        ],
      })
      add({ tool_calls: [{ index, function: { arguments: args.slice(10) } }] })
    })
    add({}, 'tool_calls')
  }
  chunks.push({
    id: 'test',
    model: 'test-model',
    choices: [],
    created: 1,
    usage: { prompt_tokens: 140, completion_tokens: 23, total_tokens: 163 },
  })
  const stream =
    chunks.map((c) => 'data: ' + JSON.stringify(c) + '\n\n').join('') + 'data: [DONE]\n\n'
  return new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } })
}
type RequestSpec = {
  tools?: { function: { name: string } }[]
  messages: { role: string; content: string }[]
  stream: boolean
  tool_choice?: string
}
type Scenario = 'native' | 'json' | 'misquote' | 'number' | 'missing' | 'duplicate' | 'wrong-claim'
function relay(mode: Scenario) {
  const requests: RequestSpec[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, options: RequestInit) => {
      if (!String(url).startsWith('https://local-model.invalid/'))
        throw new Error('禁止发出其他请求')
      const req = JSON.parse(String(options.body)) as RequestSpec
      requests.push(req)
      if (req.tools)
        return mode === 'json'
          ? response('没有调用工具')
          : response(mode === 'duplicate' ? [calls[0]!, calls[0]!] : calls)
      const value = JSON.parse(req.messages.find((m) => m.role === 'user')!.content)
      if (value.files) return response(JSON.stringify({ calls }))
      if (value.answer)
        return response(
          JSON.stringify({
            status: 'justified',
            note: mode === 'wrong-claim' ? '试点的复测证实有 96% 用户接受。' : '引用依据充分。',
            follow: '',
            cite: [0],
          }),
        )
      const quote = value.evidence[0].content.slice(0, 12)
      return response(
        JSON.stringify({
          title: '试点如何复现',
          question:
            mode === 'number' ? '能再解释 97.125% 的命中率吗？' : '不同宿舍的样本是否可比？',
          why: '使用者不同',
          advice: '补充两个时间段的入住率。',
          cite: mode === 'missing' ? [15] : [0],
          quote: mode === 'misquote' ? '和原始记录不一致的捏造内容' : quote,
        }),
      )
    }),
  )
  return requests
}
const run = (p: Project, events: StageEvent[] = []) =>
  review(p, '复核试点结果', {
    signal: new AbortController().signal,
    client,
    emit: (x) => events.push(x),
  })
afterEach(() => vi.unstubAllGlobals())
describe('兼容模型协议流和取证工具', () => {
  it('原生函数调用触发三种取证，评委分别拿到结果与真实片段', async () => {
    const requests = relay('native'),
      events: StageEvent[] = []
    const p = exampleProject('water', 'test')
    p.about = '用户说明：API_KEY = "do-not-include"'
    const result = await run(p, events)
    const native = result.trace.filter((t) => t.channel === 'native' && t.tool)
    expect(native.map((t) => t.tool).sort()).toEqual(['compare', 'lookup', 'recompute'])
    expect(requests).toHaveLength(4)
    expect(requests[0]!.tool_choice).toBe('required')
    expect(requests[0]!.stream).toBe(true)
    expect(requests[0]!.tools?.map((t) => t.function.name)).toEqual([
      'lookup',
      'compare',
      'recompute',
    ])
    expect(result.trace.filter((t) => t.tokens === 163)).toHaveLength(4)
    expect(result.issues.filter((q) => q.origin === 'model')).toHaveLength(3)
    expect(events.some((e) => e.info.includes('项复算'))).toBeTruthy()
    expect(JSON.stringify(requests)).not.toContain('do-not-include')
    expect(JSON.stringify(requests.slice(1))).toContain('25%')
  })
  it('兼容不支持原生工具调用的服务', async () => {
    const reqs = relay('json')
    const result = await run(exampleProject('water', 'test'))
    expect(reqs).toHaveLength(5)
    expect(result.trace.filter((t) => t.channel === 'structured' && t.tool)).toHaveLength(3)
    expect(result.issues.filter((q) => q.origin === 'model')).toHaveLength(3)
  })
  it('每席最多调用一次，空席由本地策略补齐', async () => {
    relay('duplicate')
    const { trace } = await run(exampleProject('water', 'test'))
    expect(trace.filter((t) => t.channel === 'native' && t.tool)).toHaveLength(1)
    expect(trace.filter((t) => t.channel === 'local' && t.tool)).toHaveLength(2)
  })
  it.each(['number', 'missing', 'misquote'] as const)('拦截不可溯源的评审内容 %s', async (mode) => {
    relay(mode)
    const result = await run(exampleProject('water', 'test'))
    expect(result.issues.every((i) => i.origin === 'rule')).toBe(true)
    expect(result.trace.filter((t) => t.mode === 'fallback').length).toBeGreaterThanOrEqual(3)
  })
  it('无论模型是否让通过，缺少原文支持的数字都不能作为复核依据', async () => {
    relay('wrong-claim')
    const p = exampleProject('water', 'test')
    const q = localReview(p).find((q) => q.role === 'product')!
    const r = await judgeAnswer(
      p,
      q,
      '我们在两栋宿舍的节水试点里比较了使用前后住户的用水量，需要考虑入住房间数量。',
      q.refs,
      false,
      { signal: new AbortController().signal, client, emit: () => {} },
    )
    expect(r.mode).toBe('rule')
    expect(r.status).toBe('refine')
  })
  it('取消后禁止读取材料与继续评审', async () => {
    const controller = new AbortController()
    const p = exampleProject('water', 'test')
    const box = panelTools(p, [], '', controller.signal)
    controller.abort()
    expect(() => box.forRole('data')).toThrow()
  })
})
