import type { RatioCheck } from './core'
import { calculate, samePercent } from './numbers'

// Only reject contradictions we can identify. The surrounding UI explicitly labels
// this as a rule-based check. A numerical match is not a semantic proof.
export function readings(input: string) {
  return Array.from(input.matchAll(/(?<![\d.])([+-]?\d+(?:\.\d+)?)%/g), (m) => ({
    value: Number(m[1]),
    digits: m[1]!.split('.')[1]?.length ?? 0,
    before: input
      .slice(Math.max(0, m.index - 36), m.index)
      .split(/[。；;，,！？!?\n%]/)
      .at(-1)!,
    after: input
      .slice(m.index + m[0].length, m.index + m[0].length + 20)
      .split(/[。；;，,！？!?\n%]/)[0]!,
  }))
}
const close = (a: number, b: number) => Math.abs(a - b) < 0.050001
const whole = /(?:全部|全量|总体|总计|综合|合计|整体|总样本|汇总|加权)/
const old =
  /(?:原先|原本|原稿|原文|旧版|旧稿|此前|海报|路演|宣传|材料中|原来|声称|误写|误报|并非|不是|撤回|从)/
const correcting = /(?:改为|调整为|修正为|改成|更正|应为|修订为|实际为|有误|不对|错误)/
export function compareReadings(input: string, pair: RatioCheck) {
  const observed = calculate(pair.kind, pair.a, pair.b)!
  const groups =
    pair.groups?.map((g) => ({
      label: g.label.normalize('NFKC').replace(/\s/g, ''),
      ratio: calculate(pair.kind, g.a, g.b)!,
    })) ?? []
  let exact = false,
    conflict = false,
    scoped = false,
    separate = false
  for (const { value, before, after, digits } of readings(input)) {
    const matches = close(observed * 100, value)
    const earlier =
      pair.claim !== undefined &&
      close(value, pair.claim) &&
      ((old.test(before) && !correcting.test(before)) || correcting.test(after))
    // A quoted original value ("原稿写 95%，更正为…") need not be the measured rate.
    if (earlier && !matches) continue
    const label = groups
      .filter((g) => before.includes(g.label))
      .sort((a, b) => before.lastIndexOf(b.label) - before.lastIndexOf(a.label))[0]
    const total =
      whole.test(before) &&
      (!label ||
        before.lastIndexOf(label.label) <
          (before.match(/.*(?:全部|全量|总体|总计|综合|合计|整体|总样本|汇总|加权)/)?.[0]?.length ??
            0) -
            1)
    const ground = (x: number) => samePercent(x, value, Math.max(1, digits))
    if (label && !total) {
      if (!ground(label.ratio)) conflict = true
      if (pair.claim !== undefined && close(pair.claim, value) && ground(label.ratio))
        separate = true
    } else if (matches && !/(不是|并非|未达|不到|低于|高于|不等于|不足)$/.test(before)) {
      exact = true
      if (total) scoped = true
    } else if (total || !groups.some((g) => ground(g.ratio))) conflict = true
  }
  // “总体 95%、夜间 85%”不能仅因出现了 85% 就通过。
  return {
    exact,
    conflict,
    distinguished: scoped && separate && !/(撤回|更正|修正|改为|改成|应为|修订)/.test(input),
  }
}

export function routeExplained(input: string) {
  const figures = readings(input)
  const total = /(?<![\d.])52(?:\/|÷)60(?![\d.])/.test(input)
  const sixty = /(?<![\d.])60(?:轮|次|条|个)|六十(?:轮|次|条|个)/.test(input)
  const hits = /(?<![\d.])52(?:轮|次|条|个)|五十二(?:轮|次|条|个)/.test(input)
  const corrected = figures.some(
    (x) => close(x.value, 86.6666667) && !/(?:并非|不是|不应为|不到)$/.test(x.before),
  )
  const wrong = figures.some(
    (x) =>
      !close(x.value, 86.6666667) &&
      !(
        x.value === 80 &&
        (/矩阵|对角|原来|表格|只看|表面|仅为|误算|不是|并非/.test(x.before) ||
          /是对角|来自矩阵/.test(x.after))
      ),
  )
  const tag = /(?:双标签|双重标注|可接受|两个级别|L3.{0,10}L4)/i.test(input)
  const three = /(?<![\d.十百千万])(?:3|三)(?:道|个|题|条)(?:双标签|题目|题)?/.test(input)
  const extra = /(?<![\d.十百千万])(?:4|四)(?:次|轮|个|条)/.test(input)
  const badRatio = Array.from(input.matchAll(/(?<!\d)(\d+)(?:\/|÷)(\d+)/g)).some(
    (m) =>
      (Number(m[2]) === 60 && ![48, 52].includes(Number(m[1]))) ||
      (Number(m[1]) === 52 && Number(m[2]) !== 60),
  )
  return tag && three && extra && !wrong && !badRatio && (total || (sixty && (hits || corrected)))
}

export function costExplained(input: string) {
  const values = readings(input)
  const complex = /(复杂|子集|高难|困难|难题|最低.{0,4}L3|L3.{0,6}(及以上|以上|起|和L4)|仅看L3)/i
  const right =
    values.some((x) => close(x.value, 20.9) || (x.value === 21 && /约|近|大概/.test(x.before))) ||
    /约两成/.test(input)
  const wrong = values.some(
    (x) =>
      (complex.test(x.before) && x.value > 22 && !/并非|不是|未达/.test(x.before)) ||
      (whole.test(x.before) && x.value < 60) ||
      ![20.9, 21, 63.3, 63, 60, 57.2].some((n) => close(n, x.value)),
  )
  return (
    right &&
    !wrong &&
    complex.test(input) &&
    /估算|估计|历史均值|预估/.test(input) &&
    /L4|一律满配|全量满配/i.test(input) &&
    !/(?:全部|实际|逐题|来自|均为|这是|属于|真正的)(?:对照)?实测/.test(
      input.replace(
        /(?:并非|不是|缺少|没有)(?:来自|同题|逐题|真实|对照|的|全部|实际|三种策略)*实测/g,
        '',
      ),
    )
  )
}
