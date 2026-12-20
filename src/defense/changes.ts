import { type Project, type Reading, type Revision, type LinkRef, locate } from './core'
import { calculate, samePercent } from './numbers'

export const revisionLimit = 12
export function measurements(project: Project) {
  function label(ref?: LinkRef) {
    const part = ref && locate(project.documents, ref)
    return part ? part.file + ' · ' + part.label : ''
  }
  const result: Reading[] = []
  for (const issue of project.issues) {
    const c = issue.check
    if (
      !c ||
      (c.kind !== 'fraction' && c.kind !== 'reduction') ||
      c.claim === undefined ||
      !c.metric
    )
      continue
    result.push({
      issue: issue.id,
      metric: c.metric,
      formula: c.kind,
      unit: c.unit,
      claim: c.claim,
      digits: c.digits ?? 0,
      a: c.a,
      b: c.b,
      source: label(issue.refs[0]),
      data: label(c.sources?.[0] ?? issue.refs[1]),
      competing: c.competing,
    })
  }
  return result
}

export function recordChange(previous: Project, next: Project, by: string, at: number) {
  const added = next.documents.filter((d) => !previous.documents.some((x) => x.id === d.id))
  const removed = previous.documents.find((d) => !next.documents.some((x) => x.id === d.id))
  const change: Revision = {
    revision: next.revision,
    by,
    at,
    removed: removed?.name,
    added: added.map((d) => d.name),
    oldAnswers: previous.answers.filter((a) => a.revisionNumber === previous.revision).length,
    before: measurements(previous),
    after: measurements(next),
  }
  next.changes = [change, ...(previous.changes ?? [])].slice(0, revisionLimit)
}
export function updateLabel(c: Revision) {
  if (c.removed)
    return c.added.length
      ? '将「' + c.removed + '」替换为「' + c.added.join('、') + '」'
      : '移除「' + c.removed + '」'
  return '补充「' + c.added.join('、') + '」'
}
export const outcomes = {
  clear: '数值已对齐',
  conflict: '仍有差异',
  changed: '出现新差异',
  close: '数值一致',
  missing: '本版未复现',
  added: '新增复算',
  uncertain: '多种口径待核',
} as const
export type Outcome = keyof typeof outcomes
type Comparison = { old?: Reading; current?: Reading; outcome: Outcome }
const key = (m: Reading) => [m.metric.toLowerCase(), m.formula, m.unit].join('|')
export function checked(m: Reading) {
  const value = calculate(m.formula, m.a, m.b)
  return value !== null && samePercent(value, m.claim, m.digits)
}
export function displayReading(m: Reading) {
  const value = calculate(m.formula, m.a, m.b)
  const precision = Math.max(m.digits, 1)
  return (
    '陈述 ' +
    m.claim +
    '% · 复算 ' +
    (value === null ? '无法计算' : Number((value * 100).toFixed(precision)) + '%')
  )
}
export function comparisons(c: Revision): Comparison[] {
  const output: Comparison[] = []
  const matched = new Set<string>()
  for (const old of c.before) {
    const current = c.after.find((v) => key(v) === key(old) && !matched.has(v.issue))
    if (!current) {
      output.push({ old, outcome: 'missing' })
      continue
    }
    matched.add(current.issue)
    const outcome: Outcome =
      old.competing ||
      current.competing ||
      [c.before, c.after].some((s) => s.filter((i) => key(i) === key(old)).length > 1)
        ? 'uncertain'
        : checked(current)
          ? checked(old)
            ? 'close'
            : 'clear'
          : checked(old)
            ? 'changed'
            : 'conflict'
    output.push({ old, current, outcome })
  }
  for (const current of c.after)
    if (!matched.has(current.issue))
      output.push({ current, outcome: current.competing ? 'uncertain' : 'added' })
  return output
}
export function summaryOfChange(c: Revision) {
  const diffs = comparisons(c)
  if (!diffs.length) return '本次没有可直接对照的计数，请复查原文。'
  return diffs.map((d) => (d.current ?? d.old)!.metric + ' · ' + outcomes[d.outcome]).join('　')
}
