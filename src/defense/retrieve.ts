import { keyOf, type Passage } from './core'

// 用词频与逆文档频率检索。连续汉字取双字组，百分数和版本号保留作独立词。
export function tokens(input: string) {
  const words =
    input
      .normalize('NFKC')
      .toLowerCase()
      .match(/\p{Script=Han}+|[a-z]+[a-z0-9_]*|\d+(?:\.\d+)?%?/gu) ?? []
  return words.flatMap((w) => {
    if (!/^\p{Script=Han}/u.test(w) || w.length === 1) return [w]
    return Array.from({ length: w.length - 1 }, (_, i) => w.slice(i, i + 2))
  })
}
// 小型同义词表在本地运行，原词的权重高于扩展词。不需要另传一份材料到向量服务。
const terms = [
  ['花费', '费用', '成本', '消耗', '开销'],
  ['耗时', '延迟', '时延', '响应时间'],
  ['离线', '断网', '无网', '网络中断'],
  ['故障', '异常', '失败', '报错'],
  ['告警', '提醒', '通知', '预警', '报警'],
  ['招募', '入组', '受试者', '参与者'],
  ['基准', '对照组', '基线'],
  ['命中率', '准确率', '正确率', '识别正确'],
  ['平均值', '均值', '平均'],
  ['分母', '样本数', '样本量', '总样本'],
  ['标签', '标注', '可接受级别'],
  ['安静', '无噪声', '低噪声', '静音'],
  ['嘈杂', '吵闹', '噪声', '噪音'],
  ['日间', '白天', '白昼'],
  ['夜间', '夜晚', '晚上', '夜里'],
  ['用水', '水耗', '耗水'],
  ['听障', '听力障碍'],
  ['判分', '评分', '计分'],
  ['源码', '代码', '实现代码'],
  ['隐私', '个人信息', '个人数据'],
]
const stop = new Set(
  tokens(
    '你们 我们 多少 什么 如何 怎么 为什么 哪些 哪个 有没有 是否 可以 项目 这个 这些 这里 说的 依据 请问 一下 到底 说明 关于 能否 真的',
  ),
)

function time(t: string) {
  return t.split(':').reduce((n, v) => n * 60 + Number(v), 0)
}
const clock = /\b(?:\d{1,3}:)?\d{1,4}:[0-5]\d\b/g
function locationQuery(query: string) {
  query = query.replace(/幻灯片\s*(\d+)/g, '第 $1 页')
  const stamps = query.match(clock)?.map(time) ?? []
  const labels = Array.from(
    query.matchAll(/(?:第\s*)?(\d{1,5})\s*(页|行|题|段|张|章|节)/g),
    (m) => ({
      n: +m[1]!,
      kind: m[2] === '张' ? '页' : m[2],
    }),
  )
  return {
    stamps,
    labels,
    clean: query.replace(clock, ' ').replace(/(?:第\s*)?\d{1,5}\s*(?:页|行|题|段|张|章|节)/g, ' '),
  }
}
function atLocation(label: string, query: ReturnType<typeof locationQuery>) {
  if (query.stamps.length) {
    const [a, b] = label.match(clock)?.map(time) ?? []
    if (
      a !== undefined &&
      query.stamps.some((s) => s === a || (b !== undefined && s >= a && s < b))
    )
      return true
  }
  if (query.labels.length) {
    const range = label.match(/(\d+)\s*[-–—~至]\s*(\d+)\s*(行|页|段)/)
    if (
      range &&
      query.labels.some((s) => s.kind === range[3] && s.n >= +range[1]! && s.n <= +range[2]!)
    )
      return true
    const titles = locationQuery(label).labels
    if (query.labels.some((t) => titles.some((s) => s.n === t.n && s.kind === t.kind))) return true
  }
  return false
}
function expansion(query: string) {
  const extras = new Set<string>()
  for (const words of terms)
    if (words.some((w) => query.includes(w))) {
      for (const word of words) if (!query.includes(word)) extras.add(word)
    }
  return [...extras]
}

export function indexOfEvidence(items: Passage[], options: { baseline?: boolean } = {}) {
  const enhanced = !options.baseline
  const freq = new Map<string, number>()
  const data = items.map((p) => {
    const words = tokens(p.text + ' ' + p.file)
    const tf = new Map<string, number>()
    for (const w of words) tf.set(w, (tf.get(w) ?? 0) + 1)
    for (const w of tf.keys()) freq.set(w, (freq.get(w) ?? 0) + 1)
    const label = p.label.normalize('NFKC').toLowerCase()
    return {
      p,
      tf,
      len: words.length,
      label,
      title: new Set(tokens(label)),
      haystack: [label, p.file, p.text].join(' ').normalize('NFKC').toLowerCase(),
    }
  })
  const n = items.length
  const average = data.reduce((s, d) => s + d.len, 0) / (n || 1) || 1
  return (query: string, limit = 6, diverse = false) => {
    const value = query.normalize('NFKC').toLowerCase()
    const location = locationQuery(value)
    const q = [...new Set(tokens(enhanced ? location.clean : value))]
      .filter((t) => !enhanced || (!stop.has(t) && !/^\p{Script=Han}$/u.test(t)))
      .slice(0, 180)
    const expand = enhanced ? expansion(location.clean) : []
    const literal = location.clean.trim().replace(/[?？。]+$/, '')
    const positioned = (location.stamps.length || location.labels.length) && enhanced
    const ranked = data
      .map(({ p, tf, len, label, title, haystack }) => {
        let score = 0
        if (enhanced) {
          if (positioned && atLocation(label, location)) score += 10 * Math.log(n + 1)
          if (literal.length > 1 && !stop.has(literal) && haystack.includes(literal)) score += 2.5
          for (const term of expand) if (haystack.includes(term)) score += 0.85
        }
        for (const t of q) {
          const f = (tf.get(t) ?? 0) + (enhanced && title.has(t) ? 2 : 0)
          if (!f) continue
          const df = freq.get(t) ?? 0
          const idf = Math.log(1 + (n - df + 0.5) / (df + 0.5))
          score +=
            ((idf * f * 2.4) / (f + 1.4 * (0.25 + (0.75 * len) / average))) *
            (/^[0-9]/.test(t) ? 2 : 1)
        }
        return { p, score }
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
    if (!diverse) return ranked.slice(0, limit).map((x) => x.p)
    const used = new Set<string>(),
      out: Passage[] = []
    for (const x of ranked) {
      if (!used.has(x.p.doc)) {
        out.push(x.p)
        used.add(x.p.doc)
      }
    }
    return unique([...out, ...ranked.map((x) => x.p)]).slice(0, limit)
  }
}
// 现场追问的预览和服务端从同一版材料独立构建。手选片段优先，绝不默认关联第一份材料。
export function suggestions(
  search: ReturnType<typeof indexOfEvidence>,
  query: string,
  anchor?: Passage,
) {
  const ranked = query.trim() ? search(query, 6) : []
  return unique([...(anchor ? [anchor] : []), ...ranked]).slice(0, 4)
}
export function unique<T extends { doc: string; n: number }>(parts: T[]) {
  const seen = new Set<string>()
  return parts.filter((x) => {
    const key = keyOf(x)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
export function excerpt(text: string, query: string, size = 220, exact = false) {
  if (text.length <= size) return text
  const terms = Array.from(new Set([...tokens(query), ...expansion(query)]))
    .filter((t) => t.length > 1)
    .slice(0, 60)
  let high = -1,
    pos = 0
  for (let start = 0; start < text.length; start += Math.max(1, Math.floor(size * 0.65))) {
    const sample = text.slice(start, start + size).toLowerCase()
    const score = terms.reduce((s, t) => s + (sample.includes(t) ? (/^\d/.test(t) ? 4 : 1) : 0), 0)
    if (score > high) {
      pos = start
      high = score
    }
  }
  if (exact) return text.slice(pos, pos + size)
  return (pos ? '…' : '') + text.slice(pos, pos + size) + (pos + size < text.length ? '…' : '')
}
