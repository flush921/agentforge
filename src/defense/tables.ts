import {
  refOf,
  type Part,
  type Passage,
  type RatioCheck,
  type Observation,
  type LinkRef,
} from './core'
import { calculate } from './numbers'

// Tabular evidence stays in line order. Never treat a pasted formula, HTML or code as executable.
const number = /^\d{1,12}(?:\.\d{1,8})?$/
const normalize = (x: string) => x.trim().normalize('NFKC').toLowerCase()
const col = (x: string) => normalize(x).replace(/[\s_-]/g, '')
const groups =
  /^(场景|环境|分组|类别|条件|组别|样本组|批次|子集|日期|区域|班级|地区|地点|时段|班次|楼栋|cohort|class|condition|scenario|labelgroup|group|site|batch|period|split)$/
const total =
  /^(总数|总样本|总样本数|总量|样本数|测试数|样本量|分母|总计|total|count|samples?|totalcount|n)$/
const correct =
  /^(正确|通过|成功|命中|检出|匹配|达标|回收|识别正确|答对|分子|correct|passed|hits?|success|positive)(?:数|次数|个数|数量|量|count)?$/
const before = /^(优化前|改造前|之前|原始值|基线|baseline|before)$/
const after = /^(优化后|改造后|之后|新值|after)$/
const truth =
  /^(真实|真值|标注|预期|期望|标准|标准答案|actual|truth|expected|target|groundtruth|gold|ytrue)(?:标签|级别|分类|结果|类别)?$/
const pred = /^(预测|实际预测|pred|predicted|prediction|ypred)(?:标签|级别|分类|结果|类别)?$/
const unit = /^(单位|unit|units)$/
function cells(line: string, sep: string) {
  const values: string[] = []
  let current = '',
    quoted = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (c === '"') {
      if (quoted && line[i + 1] === '"') {
        current += '"'
        i++
      } else quoted = !quoted
    } else if (!quoted && c === sep) {
      values.push(current.trim())
      current = ''
    } else current += c
  }
  values.push(current.trim())
  return quoted ? [] : values
}
function structured(text: string): string[][] | null {
  if (!text.trim().startsWith('[')) return null
  try {
    const data = JSON.parse(text)
    if (
      !Array.isArray(data) ||
      !data.length ||
      typeof data[0] !== 'object' ||
      data[0] === null ||
      Array.isArray(data[0])
    )
      return null
    const headers = Object.keys(data[0])
    if (!headers.length || headers.length > 90) return null
    const out = [headers]
    for (const entry of data) {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null
      out.push(
        headers.map((h) => {
          if (!Object.hasOwn(entry, h) || entry[h] == null) return ''
          return typeof entry[h] === 'object' ? '' : String(entry[h])
        }),
      )
    }
    return out
  } catch {
    return null
  }
}
export function rowsOf(input: string) {
  const text = input.replace(/^\uFEFF/, '').trim()
  const json = structured(text)
  if (json) return json
  const lines = text.split(/\r?\n/).filter((l) => l.trim())
  if (lines.length < 2) return null
  const line = lines[0]!
  const sep = line.includes('\t')
    ? '\t'
    : line.includes(',')
      ? ','
      : line.includes('，')
        ? '，'
        : line.includes('|')
          ? '|'
          : null
  if (!sep) return null
  const rows = lines
    .map((s) => cells(s, sep))
    .filter((r) => !(sep === '|' && r.length && r.every((v) => !v || /^:?-{2,}:?$/.test(v))))
  if (!rows[0] || rows[0].length > 90 || rows[0].length < 2 || rows.length < 2) return null
  if (rows.some((row) => row.length !== rows[0]!.length)) return null
  return rows
}
export function tableParts(raw: string): Part[] | undefined {
  const rows = rowsOf(raw)
  if (!rows || raw.trimStart().startsWith('[')) return undefined
  const lines = raw.replace(/\r/g, '').trim().split('\n')
  const header = lines[0]!
  if (header.length > 480 || lines.some((l) => l.length + header.length > 6900)) return undefined
  const output: Part[] = []
  let from = 1,
    body = header
  const add = (end: number) => {
    if (body !== header)
      output.push({
        label: '第 ' + (from + 1) + (end > from ? '–' + (end + 1) : '') + ' 行 · 含表头',
        text: body,
      })
    body = header
  }
  for (let i = 1; i < lines.length; i++) {
    const row = lines[i]!
    if (!row.trim()) continue
    if (body.length + row.length > 7200 || i - from >= 60) {
      add(i - 1)
      from = i
    }
    body += '\n' + row
  }
  add(lines.length - 1)
  return output.length ? output : undefined
}

type Parsed = { label: string; num: number; den: number; source: LinkRef }
type ParsedBatch = {
  header: string
  mode: 'counts' | 'predictions' | 'change'
  row: Parsed[]
  unit: string
  metric: string
}
function unpack(p: Passage): ParsedBatch | null {
  const rows = rowsOf(p.text)
  if (!rows) return null
  const [headers, ...data] = rows
  const h = headers!.map(col)
  const pairs = (
    [
      [correct, total, 'counts'],
      [pred, truth, 'predictions'],
      [after, before, 'change'],
    ] as const
  ).filter(([a, b]) => h.some((x) => a.test(x)) && h.some((x) => b.test(x)))
  if (
    pairs.length !== 1 ||
    new Set(h).size !== h.length ||
    h.some((x) => !x) ||
    h.filter((x) => groups.test(x)).length > 1 ||
    h.filter((x) => unit.test(x)).length > 1
  )
    return null
  const pair = pairs[0]!
  const [a, b, mode] = pair
  const ai = h.findIndex((x) => a.test(x)),
    bi = h.findIndex((x) => b.test(x))
  // More than one possible numerator or denominator is ambiguous.
  if (h.filter((s) => a.test(s)).length > 1 || h.filter((s) => b.test(s)).length > 1) return null
  const group = h.findIndex((x) => groups.test(x)),
    u = h.findIndex((x) => unit.test(x))
  const units = u < 0 ? '' : data[0]![u]!.trim()
  const row: Parsed[] = []
  for (const values of data) {
    const label = values[group]?.trim() ?? ''
    if (
      (data.length > 1 || p.n > 0) &&
      values.some((v) => /^(?:合计|总计|总体|全部|平均|all|sum|total|overall|汇总|均值)$/i.test(v))
    )
      return null
    if (u >= 0 && (!units || units !== values[u]?.trim())) return null
    const v = values[ai]!,
      w = values[bi]!
    if (mode === 'predictions') {
      if (!v || !w) return null
      const acceptable = w
        .split(/[/|、]/)
        .map((x) => x.trim())
        .filter(Boolean)
      if (
        !acceptable.length ||
        /^(?:[=+@]|-\D)/.test(v) ||
        acceptable.some((v) => /^(?:[=+@]|-\D)/.test(v))
      )
        return null
      row.push({ label, num: Number(acceptable.includes(v)), den: 1, source: refOf(p) })
    } else {
      if (!number.test(v) || !number.test(w)) return null
      const num = Number(v),
        den = Number(w)
      if (mode === 'counts' && (!Number.isInteger(num) || !Number.isInteger(den))) return null
      if (!den || (mode === 'counts' && num > den)) return null
      row.push({ label, num, den, source: refOf(p) })
    }
  }
  return { header: h.join('|'), mode, row, unit: units.slice(0, 22), metric: h[ai]! }
}
export function tabulate(parts: Passage[]): RatioCheck | null {
  if (!parts.length) return null
  const batches = parts.map(unpack)
  const head = batches[0]
  if (!head || batches.some((x) => !x || x.header !== head.header || x.unit !== head.unit))
    return null
  const kind = head.mode === 'change' ? 'reduction' : 'fraction'
  const method = head.mode === 'predictions' ? 'predictions' : 'sum'
  const groups = new Map<string, Observation>()
  let a = 0,
    b = 0,
    rows = 0
  for (const batch of batches) {
    for (const entry of batch!.row) {
      a += entry.num
      b += entry.den
      rows++
      if (!entry.label || groups.size > 30) continue
      const label = entry.label
      const current = groups.get(label) ?? {
        a: 0,
        b: 0,
        rows: 0,
        label: label.slice(0, 52),
        source: entry.source,
      }
      current.a += entry.num
      current.b += entry.den
      current.rows++
      groups.set(label, current)
    }
  }
  if (!rows || calculate(kind, a, b) === null) return null
  const subsets = [...groups.values()]
  const split =
    subsets.length > 1 && subsets.length <= 30 && subsets.reduce((n, x) => n + x.rows, 0) === rows
  return {
    kind,
    method,
    unit: head.unit,
    metric: head.metric,
    a,
    b,
    rows,
    sources: parts.map(refOf),
    groups: split ? subsets : undefined,
  }
}
