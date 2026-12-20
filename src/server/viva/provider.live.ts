import { mkdirSync, writeFileSync } from 'node:fs'
import { describe, it, expect, vi } from 'vitest'
import { getEnv } from '@/server/env'
import { createLiveClient } from '@/server/llm/openai-compatible'
import { openDatabase } from './database'
import { execute } from './service'
import { textDraft } from '@/defense/document'
import { locate } from '@/defense/core'

// Explicitly gated and not imported by the ordinary test suite. All input below is fictional.
// Bound HTTP attempts, including SDK retries. Never report credentials or provider response bodies.
const enabled = process.env.WENBIAN_VERIFY_PROVIDER === '1'
describe.skipIf(!enabled)('问辩 · 虚构数据联网验收', () => {
  it('材料 → 工具 → 三席评审 → 提交修订', async () => {
    const env = getEnv()
    if (env.LLM_MODE !== 'live' || !env.LLM_BASE_URL) throw new Error('需要 live 环境。')
    const origin = new URL(env.LLM_BASE_URL)
    if (origin.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(origin.hostname))
      throw new Error('远端模型需使用 HTTPS。')
    const send = globalThis.fetch
    let attempts = 0
    const statuses: number[] = []
    const start = performance.now()
    vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(input instanceof Request ? input.url : input)
      if (
        url.origin !== origin.origin ||
        !url.pathname.endsWith('/chat/completions') ||
        attempts >= 6
      )
        throw new Error('请求不在验收预算内')
      attempts++
      try {
        const r = await send(input, { ...init, redirect: 'error' })
        statuses.push(r.status)
        return r
      } catch {
        statuses.push(0)
        throw new Error('模型请求未能建立连接')
      }
    })
    const db = openDatabase(':memory:')
    const rt = { live: true, gated: false, signal: AbortSignal.timeout(135000) }
    const trace: string[] = []
    const client = createLiveClient(env)
    const run = { ...rt, client, emit: (e: { stage: string }) => trace.push(e.stage) }
    try {
      const { token } = await execute(db, '', { op: 'open' }, rt)
      const { state } = await execute(
        db,
        token,
        {
          op: 'create',
          title: '微灯 · 自习室空座识别',
          about: '虚构的校园试点，供测试使用。',
          category: '智慧校园',
          docs: [
            textDraft(
              '路演稿',
              '校园自习室的空座识别准确率为 95%，准备推广到所有楼层。现有学生可以通过走廊屏幕看到空座并减少寻找时间。',
            ),
            textDraft('测试集.csv', '场景,样本数,正确数\n白天,80,76\n夜间,20,9', 'data'),
            textDraft(
              '设备记录',
              '传感器每隔半分钟采样，网关按阈值合并连续读数，脱网期间显示灰色。仅在一栋楼的两间自习室内进行了试点。夜间灯光较弱，外套放在椅子上可能被误认为有人。暂未记录学生的寻座时长。',
            ),
          ],
        },
        rt,
      )
      const p = state.project!
      const { state: r } = await execute(
        db,
        token,
        {
          op: 'review',
          pid: p.id,
          version: p.version,
          live: true,
          focus: '请检查统计口径和夜间识别误差，关注用户是否真的节省时间。',
        },
        run,
      )
      const reviewed = r.project!
      const q = reviewed.issues.find((x) => x.check?.kind === 'fraction')!
      const { state: s } = await execute(
        db,
        token,
        {
          op: 'answer',
          pid: p.id,
          version: reviewed.version,
          issue: q.id,
          body: '将宣传数字改为本次试点 100 个样本中正确 85 个，整体准确率 85%。白天 76/80 为 95%，夜间 9/20 只有 45%。仅限本楼两间自习室的试点，不能直接推广到其他楼。',
          refs: q.refs,
          amend: true,
          duration: 28,
          live: true,
        },
        run,
      )
      const final = s.project!
      const answer = final.answers.at(-1)!
      const ai = reviewed.issues.filter((x) => x.origin === 'model')
      const metrics = {
        synthetic: true,
        at: new Date().toISOString(),
        attempts,
        statuses,
        ms: Math.round(performance.now() - start),
        native: reviewed.trace.filter((t) => t.tool && t.channel === 'native').map((t) => t.tool),
        actions: reviewed.trace
          .filter((t) => t.tool)
          .map((t) => ({ channel: t.channel, tool: t.tool, fragments: t.refs.length })),
        primary: ai.map((q) => q.role),
        verified: ai.every(
          (x) => x.refs.length > 0 && x.refs.every((ref) => !!locate(reviewed.documents, ref)),
        ),
        reviewReportedTokens: reviewed.trace.reduce((n, t) => n + (t.tokens || 0), 0),
        computed: q.check?.kind === 'fraction' ? [q.check.a, q.check.b] : [],
        feedback: answer.mode,
        verdict: answer.status,
        proofs: answer.proofs.length,
        stageCount: trace.length,
      }
      console.info('联网验收计数', JSON.stringify(metrics))
      mkdirSync('.wenbian', { recursive: true })
      writeFileSync('.wenbian/last-provider-check.json', JSON.stringify(metrics, null, 2))
      expect(attempts).toBeLessThanOrEqual(6)
      expect(metrics.computed).toEqual([85, 100])
      expect(metrics.verified).toBe(true)
      expect(ai.length).toBeGreaterThan(0)
      expect(answer.mode).toBe('model')
    } finally {
      db.close()
      vi.unstubAllGlobals()
    }
  })
})
