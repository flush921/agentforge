import { locate, type Issue, type Project, type LinkRef } from './core'
import { historian, pct, records, routing, savings } from './numbers'

const ref = (doc: string, n = 0): LinkRef => ({ doc, n })
const anchors = {
  accuracy: [ref('paper'), ref('experiments'), ref('code'), ref('speech')],
  cost: [ref('speech', 1), ref('paper', 1), ref('experiments', 1), ref('experiments', 2)],
  value: [ref('brief'), ref('paper'), ref('experiments', 2)],
}
type EditKey = keyof typeof anchors

// These examples are a reading layer on the original public material. They never
// enter the task store, revision history, team activity, or reported outcomes.
export const hasForgeEdits = (p: Project) =>
  p.sample === 'forge' &&
  Object.values(anchors).every((refs) => refs.every((r) => locate(p.documents, r)))

export function editKeyFor(q: Issue): EditKey | undefined {
  if (q.origin !== 'example') return
  if (q.check?.kind === 'accuracy' || q.check?.kind === 'cost') return q.check.kind
  if (q.title === '用户最终拿到什么？') return 'value'
}

type Caption = {
  line: string
  estimates: { label: string; amount: string }[]
  note: string
}
export type ForgeEdit = {
  key: EditKey
  title: string
  file: string
  owner: string
  reviewer: string
  before: string
  correction: string
  caption?: Caption
  review: string
  action: string
  refs: LinkRef[]
  issue?: string
}

export function forgeEdits(p: Project): ForgeEdit[] {
  if (!hasForgeEdits(p)) return []
  const strict = routing(false),
    full = routing(true)
  const total = savings(0),
    complex = savings(3)
  const count = (min: number) => new Set(records.filter((r) => r.min >= min).map((r) => r.id)).size
  const cases = new Set(records.filter((r) => r.allowed.length > 1).map((r) => r.id)).size
  const caption: Caption = {
    line: '对比固定 L4，预计省六成。',
    estimates: [
      { label: '全部 ' + count(0) + ' 题', amount: pct(total.value) },
      { label: '最低标注 L3 及以上 · ' + count(3) + ' 题', amount: pct(complex.value) },
    ],
    note: 'Token 节省比例 · 按 ' + historian.flat().length + ' 次历史运行均值估算',
  }
  const issue = (key: EditKey) => p.issues.find((q) => editKeyFor(q) === key)?.id
  const source = (key: EditKey) => locate(p.documents, anchors[key][0]!)!.text
  return [
    {
      key: 'accuracy',
      title: '给混淆矩阵补一条脚注',
      file: '技术文档 · 第 25 页',
      owner: '算法组',
      reviewer: '数据组',
      before: source('accuracy').split('\n')[0]!,
      correction: `表注　矩阵按最低可接受级别归行，对角线共 ${strict.correct} 轮。${cases} 道题同时接受 L3 和 L4，另有 ${full.extras.length} 轮预测为 L4，也计为命中。共 ${full.correct} / ${full.count} 轮命中，路由准确率为 ${pct(full.value)}。`,
      review: `逐轮对照原始标注，确认对角线外另有 ${full.extras.length} 轮命中。保留 ${pct(full.value)}，补齐判分依据。`,
      action: '在技术文档第 25 页的矩阵下补上双标签判分脚注，附命中明细并请队友复算。',
      refs: anchors.accuracy,
      issue: issue('accuracy'),
    },
    {
      key: 'cost',
      title: '写清“省六成”的条件',
      file: '路演视频 · 06:57',
      owner: '主讲人',
      reviewer: '算法组',
      before: source('cost'),
      caption,
      correction: [
        '口播　' + caption.line,
        '画面　' + caption.estimates.map((row) => row.label + ' 约省 ' + row.amount).join('，'),
        '字幕　' + caption.note + '，基线为固定使用 L4。',
      ].join('\n'),
      review:
        '核对两组题目的范围和共同基线。画面常驻“历史均值估算”，避免观众误以为逐题做了对照实测。',
      action: '改写视频 06:57 的口播并补充对照字幕，注明基线、历史估算和复杂题子集的结果。',
      refs: anchors.cost,
      issue: issue('cost'),
    },
    {
      key: 'value',
      title: '把功能介绍改成演示脚本',
      file: '作品介绍 · 用户场景',
      owner: '产品组',
      reviewer: '主讲人',
      before: source('value'),
      correction:
        '演示时输入“预算五千元，帮我选一台做设计的电脑”。先看系统怎么拆解要求，再回放任务，核对最终推荐有没有遗漏预算。路由准确率只衡量任务分级，能否帮助用户选得更好还需单独验证。',
      review:
        '脚本包含输入、可观察的操作和核对标准。仅完成讲稿修订，未把计划中的用户试用写成实测效果。',
      action:
        '用同一个选购需求重写演示脚本，标出可观察的步骤，并说明路由评测不能证明用户决策质量。',
      refs: anchors.value,
      issue: issue('value'),
    },
  ]
}
