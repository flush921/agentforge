import { type Project, type Issue, type LinkRef, keyOf, locate } from './core'

export type OrbitKind = 'source' | 'concept' | 'issue' | 'answer' | 'task'
export interface OrbitNode {
  key: string
  title: string
  sub: string
  kind: OrbitKind
}
export type Relation = '提及' | '引用' | '涉及' | '作答' | '整改' | '引证'
export interface OrbitLink {
  from: string
  to: string
  relation?: Relation
}
export const orbitLegend: Record<OrbitKind, { title: string; color: string }> = {
  source: { title: '原文', color: '#79c6ff' },
  concept: { title: '知识点', color: '#f7c274' },
  issue: { title: '提问', color: '#68e5c6' },
  answer: { title: '回答', color: '#beafff' },
  task: { title: '整改', color: '#ff947d' },
}
export interface Topic extends OrbitNode {
  kind: 'concept'
  refs: LinkRef[]
  issues: string[]
  sub: string
}

// Concepts point to an exact occurrence in an indexed source. Interest expressed
// by a judge alone cannot create a new knowledge point or an evidence edge.
const lexicon = [
  '复杂度路由',
  '路由准确率',
  '混淆矩阵',
  '允许多个级别',
  '平均消耗',
  '判分',
  '任务复杂程度',
  '回放',
  '多 Agent',
  '单 Agent',
  '并行',
  '审校',
  '正确率',
  '准确率',
  '节水率',
  '用水量',
  '试点',
  '空座识别',
  '实时字幕',
  '听障学生',
  '噪声',
  '嘈杂教室',
  '对照实验',
  '响应时间',
  '时间复杂度',
  '数据清洗',
  '向量检索',
  '向量数据库',
  '知识库',
  '检索增强',
  '模型微调',
  '提示词',
  '数据集',
  '基线',
  '可接受级别',
  '标注',
  '对照组',
  '异常处理',
  '降级',
  '漏水',
  '语音识别',
  '隐私',
  '图像识别',
  '实时监测',
  '采样',
  '夜间',
  '白天',
  '关键词',
  '用户反馈',
  '问卷',
  '召回率',
  '识别正确',
  '成功率',
  '样本量',
  '缓存',
  '同步',
  '离线',
  '状态管理',
  '负载均衡',
  '多模态',
]
const normalized = (text: string) => text.normalize('NFKC').toLowerCase().replace(/\s+/g, '')
const latin =
  /\b(?:[A-Z][A-Za-z0-9.+_-]{1,21}|[a-z]{2,15}[A-Z][a-z]+|[a-z]{3,16}\.[a-z]{2,14}|token|includes|predicted|minimum)\b/g
const filter =
  /^(?:pptx|pdf|json|html|test|total|http|https|png|csv|docx|ts|id|web|title|name|file|data|true|false|let|const|var)$/i
export function subjects(p: Project, questions: Issue[], refs: LinkRef[]): Topic[] {
  const sources = refs.flatMap((r) => {
    const passage = locate(p.documents, r)
    return passage ? [{ r, text: passage.text, body: normalized(passage.text) }] : []
  })
  const candidates = new Map<string, string>()
  function add(name: string) {
    const tag = normalized(name)
    if (tag.length < 2 || tag.length > 26 || filter.test(name) || candidates.has(tag)) return
    candidates.set(tag, name)
  }
  for (const name of lexicon) add(name)
  for (const q of questions) {
    if (q.check && 'metric' in q.check && q.check.metric) add(q.check.metric)
    for (const word of (q.title + ' ' + q.question).match(latin) ?? []) add(word)
  }
  for (const source of sources) {
    const words = source.text.match(latin) ?? []
    for (const w of words.slice(0, 14)) if (candidates.size < 160) add(w)
    for (const value of source.text.matchAll(/[“「《]([^<>。，“」”》\n]{2,14})[”」》]/g))
      if (candidates.size < 178) add(value[1]!)
    for (const m of source.text.matchAll(
      /(?:^|[\s，。；、])([\u4e00-\u9fa5]{2,6}(?:系统|平台|算法|模型|识别|监测|模块|指标|实验))(?=[，。；、\s]|$)/g,
    ))
      if (candidates.size < 190) add(m[1]!)
  }
  const list: Topic[] = []
  const descriptions = questions.map((q) => ({
    q,
    text: normalized(q.title + ' ' + q.question + ' ' + q.why),
  }))
  for (const [tag, title] of candidates) {
    const linked = sources.filter((s) => s.body.includes(tag))
    if (!linked.length) continue
    const keys = new Set(linked.map((x) => keyOf(x.r)))
    const issues = descriptions
      .filter(({ q, text }) => text.includes(tag) && q.refs.some((r) => keys.has(keyOf(r))))
      .map(({ q }) => q.id)
    if (!issues.length && (linked.length < 2 || !lexicon.includes(title))) continue
    list.push({
      kind: 'concept',
      key: 'concept:' + tag,
      title,
      refs: linked.map((s) => s.r),
      issues,
      sub: linked.length + ' 处原文 · ' + issues.length + ' 道问题',
    })
  }
  const weight = (t: Topic) =>
    Math.min(t.issues.length, 6) * 4 + Math.min(4, t.refs.length) * 2 + Math.min(6, t.title.length)
  const sorted = list.sort((a, b) => weight(b) - weight(a))
  const terms: Topic[] = []
  for (const t of sorted) {
    if (
      terms.some(
        (k) =>
          normalized(k.title).includes(normalized(t.title)) &&
          k.refs.length === t.refs.length &&
          k.issues.length === t.issues.length,
      )
    )
      continue
    terms.push(t)
    if (terms.length === 16) break
  }
  return terms
}

export function connect(nodes: OrbitNode[], edges: OrbitLink[], topics: Topic[]) {
  const kind = new Map(nodes.map((n) => [n.key, n.kind]))
  const links: OrbitLink[] = edges.map((e) => ({
    ...e,
    relation:
      kind.get(e.to) === 'issue'
        ? '引用'
        : kind.get(e.to) === 'task'
          ? '整改'
          : kind.get(e.from) === 'source'
            ? '引证'
            : '作答',
  }))
  for (const t of topics) {
    for (const id of t.issues) links.push({ from: t.key, to: id, relation: '涉及' })
    for (const ref of t.refs) links.push({ from: keyOf(ref), to: t.key, relation: '提及' })
  }
  return { vertices: [...nodes, ...topics], links }
}

export function neighborhood(nodes: OrbitNode[], links: OrbitLink[], id: string) {
  const adjacent = new Set<string>(),
    degree = new Map<string, number>()
  for (const l of links) {
    degree.set(l.from, (degree.get(l.from) ?? 0) + 1)
    degree.set(l.to, (degree.get(l.to) ?? 0) + 1)
    if (l.from === id) adjacent.add(l.to)
    if (l.to === id) adjacent.add(l.from)
  }
  const priority = (n: OrbitNode) =>
    (n.key === id ? 1e6 : adjacent.has(n.key) ? 1e4 : 0) + (degree.get(n.key) ?? 0)
  const set = [...nodes].sort((a, b) => priority(b) - priority(a)).slice(0, 72)
  const wanted = new Set(set.map((n) => n.key))
  return {
    set,
    adjacent,
    links: links.filter((l) => wanted.has(l.from) && wanted.has(l.to)),
    degree,
  }
}
