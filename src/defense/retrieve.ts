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
export function indexOfEvidence(items: Passage[]) {
  const freq = new Map<string, number>()
  const data = items.map((p) => {
    const words = tokens(p.text + ' ' + p.file)
    const tf = new Map<string, number>()
    for (const w of words) tf.set(w, (tf.get(w) ?? 0) + 1)
    for (const w of tf.keys()) freq.set(w, (freq.get(w) ?? 0) + 1)
    return { p, tf, len: words.length }
  })
  const n = items.length
  const average = data.reduce((s, d) => s + d.len, 0) / (n || 1) || 1
  return (query: string, limit = 6, diverse = false) => {
    const q = [...new Set(tokens(query))].slice(0, 180)
    const ranked = data
      .map(({ p, tf, len }) => {
        let score = 0
        for (const t of q) {
          const f = tf.get(t) ?? 0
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
export function unique<T extends { doc: string; n: number }>(parts: T[]) {
  const seen = new Set<string>()
  return parts.filter((x) => {
    const key = keyOf(x)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
export function excerpt(text: string, query: string, size = 220) {
  if (text.length <= size) return text
  const terms = Array.from(new Set(tokens(query)))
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
  return (pos ? '…' : '') + text.slice(pos, pos + size) + (pos + size < text.length ? '…' : '')
}
