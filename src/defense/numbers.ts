import dataset from './t16.json'
import type { Check } from './core'
const total = (v: number[]) => v.reduce((a, b) => a + b, 0)
export const historian = dataset.costs
export const means = historian.map((g) => total(g) / g.length)
export const records = (dataset.routes as [string, number[], number, number][]).flatMap(
  ([id, allowed, ...levels]) =>
    levels.map((level, i) => ({ id, allowed, round: i + 1, level, min: Math.min(...allowed) })),
)
export const pct = (v: number) => Number((v * 100).toFixed(1)) + '%'
export const samePercent = (ratio: number, claim: number, digits = 0) =>
  Math.abs(ratio * 100 - claim) <= 0.500001 * 10 ** -digits
export function routing(original: boolean) {
  const matrix = Array.from({ length: 5 }, () => Array<number>(5).fill(0))
  for (const r of records) {
    matrix[r.min]![r.level]!++
  }
  const extra = records.filter((r) => r.min !== r.level && r.allowed.includes(r.level))
  const correct = records.filter((r) =>
    original ? r.allowed.includes(r.level) : r.min === r.level,
  ).length
  return { matrix, extras: extra, correct, count: records.length, value: correct / records.length }
}
export function savings(floor: number) {
  const subset = records.filter((r) => r.min >= floor)
  const cost = total(subset.map((r) => means[r.level]!))
  const full = subset.length * means[4]!
  return {
    count: subset.length,
    cost,
    full,
    levels: means.map((_, i) => subset.filter((r) => r.level === i).length),
    value: 1 - cost / full,
  }
}
export function calculate(kind: 'fraction' | 'reduction', a: number, b: number) {
  if (
    !Number.isFinite(a) ||
    !Number.isFinite(b) ||
    b <= 0 ||
    a < 0 ||
    a > 1e12 ||
    b > 1e12 ||
    (kind === 'fraction' && a > b)
  )
    return null
  return kind === 'fraction' ? a / b : (b - a) / b
}
export function toolSummary(check?: Check) {
  if (!check) return ''
  switch (check.kind) {
    case 'accuracy': {
      const d = routing(false),
        s = routing(true)
      return `仅读对角线 ${d.correct}/${d.count} = ${pct(d.value)}。原始标签允许并列级别，另有 ${s.extras.length} 轮命中，所以 ${s.correct}/${s.count} = ${pct(s.value)}。指标只反映路由命中。`
    }
    case 'cost':
      return `18 次历史运行按级别取均值，相对全部用 L4，全题估计节省 ${pct(savings(0).value)}，最低标注 L3 以上（含）的 24 轮约 ${pct(savings(3).value)}。没有逐题对照实测。`
    default: {
      const value = calculate(check.kind, check.a, check.b)
      if (value === null) return '分母或范围异常，需核查数据。'
      return (
        (check.method === 'sum'
          ? '共汇总 ' + check.rows + ' 行计数。'
          : check.method === 'predictions'
            ? '逐行匹配 ' + check.rows + ' 组标注。'
            : '') +
        (check.kind === 'fraction'
          ? `${check.a} ÷ ${check.b}`
          : `(${check.b} − ${check.a}) ÷ ${check.b}`) +
        ' = ' +
        pct(value) +
        (check.claim !== undefined ? '，材料写作 ' + check.claim + '%。请核对样本和单位。' : '。') +
        (check.groups?.length
          ? '分组结果为 ' +
            check.groups
              .slice(0, 8)
              .map((g) => g.label + ' ' + pct(calculate(check.kind, g.a, g.b)!))
              .join('、') +
            '。'
          : '')
      )
    }
  }
}
