import {
  type Project,
  type Issue,
  type Role,
  type Passage,
  type Check,
  type Feedback,
  type LinkRef,
  refOf,
  newId,
  passages,
  locate,
  keyOf,
} from './core'
import { indexOfEvidence, unique, excerpt, tokens } from './retrieve'
import { forgeQuestions } from './examples'
import { calculate, pct, toolSummary } from './numbers'

const norm = (t: string) =>
  t
    .normalize('NFKC')
    .replace(/(?<=\d),(?=\d{3}\b)/g, '')
    .replace(/[ \t]/g, '')
const number = String.raw`(\d{1,10}(?:\.\d{1,5})?)`
const units = String.raw`(毫秒|分钟|小时|秒|ms|kg|千克|公里|吨|元|次|张|条|件|个|份|人|台|组|道|页|帧|项|例|s|万)?`
const denominator =
  '(?:共计|总计|总数|总量|样本量|测试集|样本数|测试了?|总共|一共|共|收集|采集|抽取|合计|total|samples?)'
const numerator =
  '(?:正确识别|识别正确|正确预测|预测正确|正确|分类正确|识别成功|成功|通过|命中|达标|回收|有效|匹配|完成|检出|correct|passed|success)'
const div1 = new RegExp(
  denominator +
    '(?:为|有|约|数|=|:|是|了|包含){0,3}' +
    number +
    units +
    '[^%\\d。！？]{0,120}?' +
    numerator +
    '(?:率以外|为|数|了|有|=|:|是|识别|共){0,4}' +
    number +
    units,
  'i',
)
const div2 = new RegExp(
  numerator +
    '(?:数|为|=|:|是|了|共){0,3}' +
    number +
    units +
    '[^%\\d。！？]{0,90}?' +
    denominator +
    '(?:为|数|=|:|是){0,3}' +
    number +
    units,
  'i',
)
const reduce = new RegExp(
  '(?:改造前|优化前|原始|原来|此前|基线|原方案|由|从|before|baseline)(?:耗时|用量|用水量|为|约|=|:|是|的|时间|延迟|花费){0,4}' +
    number +
    units +
    '[^\\d%。！？]{0,65}?(?:改造后|优化后|下降到|降至|减少到|降为|降到|压缩到|缩短为|缩至|缩短至|降低至|after)(?:耗时|用量|用水量|为|约|=|:|是|的|时间|延迟|花费){0,4}' +
    number +
    units,
  'i',
)
const titleRE =
  /(?:正确率|命中率|通过率|成功率|准确率|回收率|达标率|召回率|覆盖率|精确率|检出率|有效率|节水率|节省|节约|下降|减少|降低|缩短|降幅|降低了|accuracy|saving)/gi
const percent = /(\d{1,3}(?:\.\d{1,4})?)%/
export type Computable = { kind: 'fraction' | 'reduction'; a: number; b: number; unit: string }
// 只对识别出明确分子、分母或前后值的语句做运算。百分比本身不作为另一条原始观测。
export function inferPair(input: string): Computable | null {
  const s = norm(input)
  const rows = input
    .normalize('NFKC')
    .split(/\r?\n/)
    .map((l) => l.split(/[,，|\t]/).map((v) => v.trim()))
  if (rows.length >= 2) {
    const h = rows[0]!,
      values = rows[1]!
    for (const kind of ['fraction', 'reduction'] as const) {
      const i = h.findIndex((v) =>
        kind === 'fraction'
          ? /^(正确|通过|成功|命中|correct|success)/i.test(v)
          : /^(优化后|之后|after)/i.test(v),
      )
      const j = h.findIndex((v) =>
        kind === 'fraction'
          ? /^(总数|总量|总样本|样本数|total)/i.test(v)
          : /^(优化前|之前|baseline|before)/i.test(v),
      )
      if (
        i >= 0 &&
        j >= 0 &&
        i !== j &&
        values[i] &&
        values[j] &&
        /^\d+(\.\d+)?$/.test(values[i]!) &&
        /^\d+(\.\d+)?$/.test(values[j]!)
      ) {
        const a = Number(values[i]),
          b = Number(values[j])
        if (calculate(kind, a, b) !== null) return { kind, a, b, unit: '' }
      }
    }
  }
  for (const [re, kind, reverse] of [
    [div1, 'fraction', true],
    [div2, 'fraction', false],
    [reduce, 'reduction', true],
  ] as const) {
    const m = s.match(re)
    if (!m || s[(m.index ?? 0) + m[0].length] === '%' || (m[2] && m[4] && m[2] !== m[4])) continue
    const a = Number(m[reverse ? 3 : 1]),
      b = Number(m[reverse ? 1 : 3])
    if (calculate(kind, a, b) !== null && (kind === 'fraction' || a <= b))
      return { kind, a, b, unit: m[2] || m[4] || '' }
  }
  const fraction = s.match(
    /(?:正确|命中|通过|准确|成功|识别|答对|达标|有效|accuracy)[^%\d。]{0,12}(\d{1,9})\/(\d{1,9})(?![\d/])/i,
  )
  if (fraction && calculate('fraction', +fraction[1]!, +fraction[2]!) !== null)
    return { kind: 'fraction', a: +fraction[1]!, b: +fraction[2]!, unit: '' }
  return null
}
export function claims(text: string) {
  const s = norm(text)
  const out: { metric: string; number: number; kind: Computable['kind']; digits: number }[] = []
  for (const m of s.matchAll(titleRE)) {
    const rest = s
      .slice(m.index + m[0].length, m.index + m[0].length + 24)
      .split(/[。；!?！？，,]/)[0]!
    const val = rest.match(percent)
    if (!val || val.index! > 10) continue
    out.push({
      metric: m[0],
      number: Number(val[1]),
      digits: val[1]!.split('.')[1]?.length ?? 0,
      kind: /节|降|减少|缩短|saving/i.test(m[0]) ? 'reduction' : 'fraction',
    })
  }
  return out
}
const queries = {
  data: '准确率 提升 降低 下降 百分比 样本 测试 实验 结果 统计 评测 指标 调研 证据 识别',
  tech: '架构 技术 方案 模型 方法 工具 性能 失败 安全 数据 代码 实现 优化 算法 测试 对照 系统',
  product: '用户 产品 需求 使用 场景 推广 试点 目标 效果 问题 价值 创新 损失 体验 解决 反馈 成本',
}
export function roleContext(project: Project, role: Role, focus = '') {
  const parts = passages(project.documents)
  const ranked = indexOfEvidence(parts)(focus + ' ' + queries[role] + ' ' + project.about, 10, true)
  return unique([
    ...ranked.slice(0, 6),
    ...project.documents.map((d) => parts.find((p) => p.doc === d.id)!),
    ...ranked,
    ...parts,
  ])
    .filter(Boolean)
    .slice(0, 9)
}
function firstClaim(p: Passage) {
  const s = excerpt(p.text, queries.product + ' ' + queries.tech, 80)
  return (s.split(/[。\n！？]/).find((x) => x.trim().length > 7) || s).slice(0, 54)
}
export function localReview(project: Project, focus = '') {
  const parts = passages(project.documents),
    issues = forgeQuestions(project)
  if (!parts.length) return []
  const search = indexOfEvidence(parts)
  function add(
    role: Role,
    title: string,
    question: string,
    why: string,
    advice: string,
    refs: Passage[],
    check?: Check,
    risk: Issue['risk'] = 'normal',
  ) {
    issues.push({
      id: newId(),
      role,
      title,
      question,
      why,
      advice,
      refs: unique(refs).slice(0, 5).map(refOf),
      check,
      status: 'open',
      origin: 'rule',
      risk,
      revision: project.revision,
    })
  }
  const evidence = parts
    .map((p) => ({ p, pair: inferPair(p.text) }))
    .filter((x): x is { p: Passage; pair: Computable } => !!x.pair)
  const values = parts.flatMap((p) => claims(p.text).map((c) => ({ ...c, p })))
  if (focus) {
    const matched = search(focus, 3, true)
    if (matched.length)
      add(
        'tech',
        '本轮指定追问',
        `围绕“${focus.slice(0, 90)}”，请结合「${matched[0]!.file}」说明你们的判断。哪些条件会推翻它？`,
        '优先检查你指定的评审重点。',
        '给出一条可回到材料定位的证据，并说明适用条件。',
        matched,
      )
  }
  if (project.sample !== 'forge' || issues.length < 3) {
    const seen = new Set<string>()
    for (const v of values) {
      if (seen.has(v.metric) || issues.length >= 5) continue
      seen.add(v.metric)
      const other = values.find(
        (c) => c.metric === v.metric && c.number !== v.number && keyOf(c.p) !== keyOf(v.p),
      )
      if (other) {
        add(
          'data',
          v.metric + '的两种口径',
          `“${v.metric}”在两处分别是 ${v.number}% 与 ${other.number}%。分母、时间窗口和测试场景相同吗？`,
          '同一指标出现不同值，可能来自不同实验条件。',
          '逐项说明两条记录的范围，再决定是否要改数字。',
          [v.p, other.p],
          undefined,
          'high',
        )
      }
      const pairs = evidence.filter((e) => e.pair.kind === v.kind)
      const one = pairs[0]
      if (one) {
        const check: Check = { ...one.pair, claim: v.number }
        const observed = calculate(one.pair.kind, one.pair.a, one.pair.b)!
        const same = Math.abs(observed * 100 - v.number) <= 0.500001 * 10 ** -v.digits
        const title = same ? v.metric + '适用于哪些样本？' : v.metric + '与原始计数是否一致？'
        add(
          'data',
          title,
          `你们写到“${v.metric} ${v.number}%”。按「${one.p.file}」中的数值试算是 ${pct(observed)}。${same ? '这组样本能代表哪些用户和环境？' : '两处是否为同一批样本？请解释分母和适用条件。'}`,
          '从材料提取了一组候选数字。需先确认指标、单位与范围是否相同。',
          '结合原始计数给出计算方式，说明样本范围和排除项。',
          [v.p, ...pairs.slice(0, 3).map((x) => x.p)],
          check,
          same ? 'normal' : 'high',
        )
      } else if (!other)
        add(
          'data',
          '核查' + v.metric + '的来源',
          `“${v.metric} ${v.number}%”的分母和对照条件在哪里？请给出能让别人复算的数据。`,
          '只找到指标陈述，尚未识别可以直接复算的原始计数。',
          '补充同口径的原始样本数、成功数或前后观测值。',
          [v.p, ...search(v.metric + ' 原始 样本 计数 对照', 3, true)],
          undefined,
          'high',
        )
    }
  }
  for (const role of ['data', 'tech', 'product'] as const) {
    if (issues.some((q) => q.role === role)) continue
    const support = roleContext(project, role, focus)
    const p = support[0]!
    const claim = firstClaim(p)
    if (role === 'data' && evidence[0]) {
      const e = evidence[0]
      add(
        role,
        '样本能支持什么结论？',
        `在「${e.p.file}」里，${e.pair.a} 和 ${e.pair.b} 两个数各采用什么口径？能推到其他场景吗？`,
        '提取到了可以试算的数值，但口径仍需要人为确认。',
        '解释两个观测值的来源与单位，并给出无法推广的边界。',
        [e.p, p],
        e.pair,
      )
    } else if (role === 'data')
      add(
        role,
        '可复核的依据在哪里？',
        `你们写到“${claim}”。能用哪条原始记录验证？如果暂时没有，准备怎么测？`,
        '未找到可直接复算的分子和分母。',
        '给出证据位置、具体样本和测量方法。',
        support.slice(0, 2),
      )
    else if (role === 'tech')
      add(
        role,
        '如何复现实验？',
        `围绕“${claim}”，请选一个真实输入，说明系统怎样处理它，以及失败时如何识别和恢复。`,
        '技术评委需要一条从输入到输出都可观察的路径。',
        '指出具体输入、关键处理、验证方法和失败情形。',
        support.slice(0, 3),
      )
    else
      add(
        role,
        '用户从中获得了什么？',
        `“${claim}”对应哪位用户的哪次操作？相比原来的做法，什么结果能说明它确实有用？`,
        '需要把产品主张和具体任务联系起来。',
        '给出使用者、原流程和可比较的结果，限定适用范围。',
        support.slice(0, 3),
      )
  }
  return issues.slice(0, 8)
}

export function evaluate(
  project: Project,
  q: Issue,
  body: string,
  selected: LinkRef[],
  amend: boolean,
): Feedback {
  const input = norm(body)
  const refs = unique(selected).filter((r) => locate(project.documents, r))
  const cited = refs.map((r) => locate(project.documents, r)!)
  const basis = toolSummary(q.check)
  const needs = (note: string, follow: string): Feedback => ({
    status: 'refine',
    note,
    follow,
    mode: 'rule',
    basis,
    refs,
  })
  if (!refs.length)
    return needs('回答还没有关联材料。', '请指出支持这句话的具体原文或数据，关联后再提交。')
  const evidence = cited.map((p) => p.text).join(' ')
  const core = q.refs.some((r) => refs.some((s) => keyOf(r) === keyOf(s)))
  if (input.length < 10 || /^(?:我?不知道|不清楚|随便|没有依据|无可奉告|没做)/.test(input))
    return needs('需要补充可核对的解释。', q.advice)
  if (q.check?.kind === 'accuracy') {
    if (!refs.some((r) => r.doc === 'experiments' && [0, 2].includes(r.n)))
      return needs(
        '尚未关联允许两个级别的原始记录。',
        '请用第 08 题的标注证明这几轮预测也可以计入。',
      )
    if (
      !/(双标签|双重|二选一|L3.{0,10}L4|两个级别)/i.test(input) ||
      !/(52\/60|52轮|52次|五十二|86\.7)/.test(input) ||
      !/[4四](次|轮|个|条)/.test(input) ||
      /(准确率|实际|应为|应改成|正确值)(是|为|改成|应该是)?80%/.test(input)
    )
      return needs(
        '评委仍不能把当前回答与 60 轮数据对齐。',
        '哪些预测落在矩阵对角线之外却仍算正确？请说明原因和最终命中数。',
      )
  } else if (q.check?.kind === 'cost') {
    if (
      !refs.some((r) => (r.doc === 'experiments' && r.n > 0) || (r.doc === 'paper' && r.n === 1)) ||
      !/估算|估计|历史均值|预估/.test(input) ||
      !/L4|全量|满配/i.test(input) ||
      !/20\.9|约21%|约两成/.test(input)
    )
      return needs(
        '请同时给出历史成本的计算方式与复杂子集结果。',
        '仅保留最低为 L3 的题和 L4 题时，节省比例如何变化？这是否来自实际逐题对照？',
      )
  } else if (q.check) {
    const pair = q.check
    const result = pct(calculate(pair.kind, pair.a, pair.b)!)
    if (
      !norm(evidence).includes(String(pair.a)) ||
      !norm(evidence).includes(String(pair.b)) ||
      !input.includes(result) ||
      !/(样本|试点|仅|只|范围|场景|条件|不能|限于|这批|分母|边界|期间)/.test(input)
    )
      return needs(
        '数值、证据或条件仍不充分。',
        `请说明 ${pair.b} 的来源、对应的复算结果与适用范围。若原始数值有误，请先更换材料。`,
      )
    if (
      pair.claim !== undefined &&
      Math.abs(pair.claim - parseFloat(result)) > 0.5 &&
      !amend &&
      !/(不同|另一个|两组|另一次|不一致|更正|修正|改为|应为|撤回)/.test(input)
    )
      return needs('两处数字依然存在差异。', '请说明是否来自不同观测，或明确修订原来的陈述。')
  } else {
    const common = new Set(tokens(evidence))
    const matches = new Set(tokens(body).filter((w) => w.length > 1 && common.has(w)))
    if (!core || matches.size < 2 || input.length < 24)
      return needs('目前的回答与引用材料之间缺少明确联系。', q.advice)
    // 不用字数或相似度判定开放回答正确；交给队友或联网评委复核。
    if (!amend)
      return needs(
        '已经记录出处与回答。开放问题需要进一步核查。',
        '可请团队复核，或提交注明范围的修订陈述。',
      )
  }
  if (amend && input.length < 20) return needs('修订陈述过短，缺少必要的条件。', q.advice)
  const ok = amend ? 'revised' : 'justified'
  return {
    status: ok,
    note: amend
      ? '修订稿已记录，原始材料保留不变。请在交付前同步修改源文件。'
      : '所选依据和复算结果支持这项解释，保留原文并补全适用条件。',
    follow: '',
    mode: 'rule',
    basis,
    refs,
    ...(amend ? { revision: body } : {}),
  }
}
