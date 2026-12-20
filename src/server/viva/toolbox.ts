import 'server-only'
import { tool } from 'ai'
import { z } from 'zod'
import {
  roleSchema,
  locate,
  passages,
  refOf,
  type Project,
  type Role,
  type Issue,
  type Passage,
  type Trace,
} from '@/defense/core'
import { indexOfEvidence, unique, excerpt } from '@/defense/retrieve'
import { roleContext } from '@/defense/analysis'
import { toolSummary } from '@/defense/numbers'
import { scrub } from '@/defense/document'

export const agendaItem = z.object({
  role: roleSchema,
  query: z.string().trim().min(1).max(100),
  tool: z.enum(['lookup', 'compare', 'recompute']),
})
type Plan = z.infer<typeof agendaItem>
export const agenda = z.object({ calls: z.array(agendaItem).min(1).max(3) })
const definition = {
  lookup: ['定位原文', '按原始名词、数值或短语检索当前项目的具体证据。'],
  compare: ['交叉核对', '按同一指标优先取不同材料、不同情境中的相关原文，对照差异。'],
  recompute: ['数值复算', '从原始计数重算已识别的比例、变化量和分组结果。不能传任意公式。'],
} as const
const args = agendaItem.omit({ tool: true }).strict()
export type EvidencePack = {
  plan: Plan
  method: string
  hits: Passage[]
  calculations: string[]
  channel: NonNullable<Trace['channel']>
}
// Scoped to one authorized project. Calls carry no path, project ID, JS or free-form SQL.
export function panelTools(
  project: Project,
  computed: Issue[],
  focus: string,
  signal: AbortSignal,
) {
  const all = passages(project.documents)
  const lookup = indexOfEvidence(all)
  const packs = new Map<Role, EvidencePack>()
  function execute(plan: Plan, channel: EvidencePack['channel']) {
    signal.throwIfAborted()
    if (packs.has(plan.role)) return packs.get(plan.role)!
    const { role, tool: method } = plan
    const query = [focus, scrub(plan.query)].filter(Boolean).join(' ')
    const ranked = lookup(query, 8, method === 'compare')
    const matched =
      method === 'recompute'
        ? computed
            .map((q) => ({
              q,
              weight: q.refs.filter((r) => ranked.some((x) => x.doc === r.doc && x.n === r.n))
                .length,
            }))
            .sort((a, b) => b.weight - a.weight)
            .slice(0, 3)
            .map((x) => x.q)
        : []
    const chosen = matched.flatMap((q) => q.refs.map((r) => locate(project.documents, r)!))
    const roleParts = roleContext(project, role, focus, all, lookup)
    const balanced =
      method === 'compare'
        ? unique([...ranked, ...roleParts])
            .filter((p, i, arr) => arr.findIndex((x) => x.doc === p.doc) === i)
            .slice(0, 5)
        : []
    const hits = unique([
      ...chosen.slice(0, 6),
      ...balanced,
      ...ranked.slice(0, 6),
      ...roleParts,
      ...ranked,
    ]).slice(0, 10)
    const result: EvidencePack = {
      plan: { ...plan, query: scrub(plan.query) },
      method: definition[method][0],
      hits,
      calculations: matched.map((q) => toolSummary(q.check)),
      channel,
    }
    packs.set(role, result)
    return result
  }
  function fromCall(action: Plan['tool']) {
    return tool({
      description: definition[action][1] + ' role 为评委席位，query 使用材料中的词。',
      inputSchema: args,
      execute: async (input, { abortSignal }) => {
        abortSignal?.throwIfAborted()
        if (packs.has(input.role)) return { skipped: '该席位已完成取证。' }
        const checked = agendaItem.parse({ ...input, tool: action })
        const chosen = execute(checked, 'native')
        return {
          citations: chosen.hits.map((x) => ({
            file: x.file,
            label: x.label,
            excerpt: excerpt(x.text, chosen.plan.query, 160),
          })),
          results: chosen.calculations,
        }
      },
    })
  }
  const tools = {
    lookup: fromCall('lookup'),
    compare: fromCall('compare'),
    recompute: fromCall('recompute'),
  }
  function forRole(role: Role) {
    return (
      packs.get(role) ??
      execute(
        {
          role,
          query: {
            tech: '实现 测试 对照 失败',
            data: '结果 样本 总数 准确率',
            product: '用户 需求 试点 场景',
          }[role],
          tool:
            role === 'data' && computed.length
              ? 'recompute'
              : role === 'tech'
                ? 'lookup'
                : 'compare',
        },
        'local',
      )
    )
  }
  function trace(pack: EvidencePack, label: string): Trace {
    const { hits, plan, channel } = pack
    const scope = new Set(hits.map((x) => x.doc)).size
    return {
      stage: label + '取证',
      mode: 'rule',
      tool: plan.tool,
      channel,
      query: plan.query,
      info:
        pack.method +
        ' · ' +
        scope +
        ' 份材料 / ' +
        hits.length +
        ' 个片段' +
        (plan.tool === 'recompute' ? ' · ' + pack.calculations.length + ' 项复算' : ''),
      refs: hits.map(refOf),
    }
  }
  return { tools, packs, execute, forRole, trace }
}
