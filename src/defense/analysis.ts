import {
  type Project,
  type Issue,
  type Role,
  type Passage,
  type Check,
  type Feedback,
  type RatioCheck,
  type LinkRef,
  refOf,
  newId,
  passages,
  locate,
  keyOf,
} from './core'
import { indexOfEvidence, unique, excerpt, tokens } from './retrieve'
import { tabulate, rowsOf } from './tables'
import { forgeQuestions } from './examples'
import { engineeringBrief, followUp } from './panel'
import { calculate, pct, samePercent, toolSummary } from './numbers'
import { compareReadings, routeExplained, costExplained } from './statements'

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
const percent = /(?<![\d.+-])(\d{1,3}(?:\.\d{1,4})?)%/
export type Computable = { kind: 'fraction' | 'reduction'; a: number; b: number; unit: string }
// 只对识别出明确分子、分母或前后值的语句做运算。百分比本身不作为另一条原始观测。
export function inferPair(input: string): Computable | null {
  const s = norm(input)
  if (rowsOf(input)) {
    const table = tabulate([{ text: input, file: '', label: '', doc: 'source', n: 0 }])
    return table ? { kind: table.kind, a: table.a, b: table.b, unit: table.unit } : null
  }
  for (const [re, kind, reverse] of [
    [div1, 'fraction', true],
    [div2, 'fraction', false],
    [reduce, 'reduction', true],
  ] as const) {
    const m = s.match(re)
    if (
      !m ||
      /[\d%‰]/.test(s[(m.index ?? 0) + m[0].length] ?? '') ||
      (m[2] && m[4] && m[2].toLowerCase() !== m[4].toLowerCase())
    )
      continue
    if (kind === 'fraction' && (!Number.isInteger(Number(m[1])) || !Number.isInteger(Number(m[3]))))
      continue
    if (kind === 'reduction' && !!m[2] !== !!m[4] && (m[2] === '万' || m[4] === '万')) continue
    const a = Number(m[reverse ? 3 : 1]),
      b = Number(m[reverse ? 1 : 3])
    if (calculate(kind, a, b) !== null && (kind === 'fraction' || a <= b))
      return { kind, a, b, unit: m[2] || m[4] || '' }
  }
  const fraction = s.match(
    /(?:正确|命中|通过|准确|成功|识别|答对|达标|有效|accuracy)[^%\d。]{0,12}(\d{1,9})\/(\d{1,9})(?![\d/%‰.])/i,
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
    if (!val || val.index! > 10 || Number(val[1]) > 100) continue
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
export function roleContext(
  project: Project,
  role: Role,
  focus = '',
  parts = passages(project.documents),
  search = indexOfEvidence(parts),
) {
  const ranked = search(focus + ' ' + queries[role] + ' ' + project.about, 10, true)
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
type Finding = { p: Passage; parts: Passage[]; pair: RatioCheck }
function observations(parts: Passage[], p: Project) {
  const found: Finding[] = []
  for (const document of p.documents) {
    if (document.kind === 'code') continue
    const group = parts.filter((x) => x.doc === document.id)
    const first = group[0]
    if (!first) continue
    const series = tabulate(group)
    if (series) {
      found.push({ p: first, parts: group, pair: series })
      continue
    }
    // An invalid or partially read table must not silently become a calculation on row 1.
    if (
      document.kind === 'data' &&
      (/\.(?:csv|tsv|json)$/i.test(document.name) || group.some((x) => /含表头/.test(x.label)))
    )
      continue
    const items = group.flatMap((x) => {
      const pair = inferPair(x.text)
      return pair ? [{ x, pair }] : []
    })
    for (const { x, pair } of items) {
      const related = items
        .filter((t) => t.pair.kind === pair.kind && t.pair.unit === pair.unit)
        .slice(0, 8)
      const near = related.length > 1 && related.some((t) => t.x === x)
      const source = near ? related.map((t) => t.x) : [x]
      found.push({
        p: x,
        parts: [x, ...source],
        pair: {
          ...pair,
          method: 'sentence',
          sources: [refOf(x)],
          groups: near
            ? related.map((t) => ({
                a: t.pair.a,
                b: t.pair.b,
                rows: 1,
                label: t.x.label,
                source: refOf(t.x),
              }))
            : undefined,
        },
      })
    }
  }
  return found
}
function topic(t: string) {
  if (/问卷|回收/.test(t)) return '回收'
  if (/节水|用水量|耗水/.test(t)) return '用水'
  if (/时延|延迟|时间|耗时|毫秒|分钟/.test(t)) return '耗时'
  if (/命中|准确率|正确率|识别|分类|正确|预测|correct|accuracy/i.test(t)) return '正确'
  return ''
}
function rankFor(v: { metric: string; kind: string; p: Passage }, evidence: Finding[]) {
  const goal = topic(v.metric) || topic(v.p.text.slice(0, 80))
  const tokensInClaim = new Set(tokens(v.p.text.slice(0, 300)))
  const all = evidence
    .filter((x) => x.pair.kind === v.kind)
    .map((item) => {
      const probable = topic(item.pair.metric ?? '') || topic(item.p.text.slice(0, 180))
      const common = new Set(
        tokens(item.p.text.slice(0, 300)).filter((w) => tokensInClaim.has(w) && !/^\d/.test(w)),
      )
      const score =
        (goal && goal === probable ? 12 : 0) +
        (keyOf(item.p) === keyOf(v.p) ? 10 : 0) +
        Math.min(8, common.size) +
        (item.pair.method === 'sum' || item.pair.method === 'predictions' ? 2 : 0)
      return { item, score, compatible: !goal || !probable || goal === probable }
    })
  return all
    .filter((x) => x.compatible)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.item)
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
  const evidence = observations(parts, project)
  const values = parts.flatMap((p) => claims(p.text).map((c) => ({ ...c, p })))
  if (focus) {
    const matched = search(focus, 3, true)
    const source = matched[0]
    if (source) {
      const topic = focus
        .trim()
        .replace(/[。？?！!]+$/, '')
        .slice(0, 54)
      const role: Role =
        /耗费|成本|节省|省了|基线|分母|样本|准确率|正确率|数据集|评测|标注|统计|实验|增幅|降幅|百分比|口径|验证效果|对照|\d%/.test(
          topic,
        )
          ? 'data'
          : /价值|受众|用户体验|用户需求|人群|市场|竞品|推广|反馈|使用场景|交互|创新点/.test(topic)
            ? 'product'
            : 'tech'
      const prompt = {
        tech: `关于“${topic}”，能用一次真实操作讲讲你们具体是怎么做的吗？我想知道你们自己的代码接手了哪一步。`,
        data: `我想再核对一下“${topic}”。打开「${source.file}」的${source.label}，能从这里带我算一遍吗？还缺哪条记录？`,
        product: `咱们聊一下“${topic}”。挑一个真的会用它的人，他平时怎么做这件事，换成你们的产品会有什么不同？`,
      }
      add(
        role,
        '本轮指定追问',
        prompt[role],
        '优先讨论你指定的评审重点。',
        '先指出原文，再对照你们实际做过的工作说明。',
        matched,
      )
    }
  }
  const hasOriginal =
    project.sample === 'forge' && issues.filter((q) => q.origin === 'example').length === 3
  // A supplement to a case is a new source. Check its claims alongside the fixed
  // walkthrough, without counting the walkthrough's built-in observations twice.
  const originals = new Set(['paper', 'speech', 'brief', 'code', 'experiments'])
  const incoming = hasOriginal ? values.filter((v) => !originals.has(v.p.doc)) : values
  if (incoming.length) {
    const seen = new Set<string>()
    for (const v of incoming) {
      if (
        hasOriginal &&
        v.p.label.startsWith('视频帧') &&
        /路由/.test(v.p.text) &&
        /准确率/.test(v.metric) &&
        v.number === 86.7
      ) {
        const q = issues.find((q) => q.check?.kind === 'accuracy')
        if (q && q.refs.length < 6) q.refs = unique([...q.refs, refOf(v.p)])
        continue
      }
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
      const pairs = rankFor(v, evidence)
      const one = pairs[0]
      if (one) {
        const check: Check = {
          ...one.pair,
          claim: v.number,
          metric: v.metric,
          digits: v.digits,
          competing: !!other,
        }
        const observed = calculate(one.pair.kind, one.pair.a, one.pair.b)!
        const same = samePercent(observed, v.number, v.digits)
        const title = same ? v.metric + '适用于哪些样本？' : v.metric + '与原始计数是否一致？'
        const alternate = one.pair.groups
          ?.slice()
          .sort(
            (a, b) =>
              Math.abs(calculate(v.kind, b.a, b.b)! - observed) -
              Math.abs(calculate(v.kind, a.a, a.b)! - observed),
          )
          .find((x) => Math.abs(calculate(v.kind, x.a, x.b)! - observed) > 0.01)
        const context = alternate
          ? `若只看「${alternate.label}」，按同一公式是 ${pct(calculate(v.kind, alternate.a, alternate.b)!)}。请解释样本构成，明确能对外使用的表述。`
          : ''
        const intro =
          check.method === 'predictions'
            ? `逐行比对 ${check.rows} 组标注和预测`
            : check.method === 'sum'
              ? `汇总 ${check.rows} 行原始计数`
              : '提取到一组候选数字'
        add(
          'data',
          title,
          `你们写到“${v.metric} ${v.number}%”。按「${one.p.file}」中的数值试算是 ${pct(observed)}。${same ? '这组样本能代表哪些用户和环境？' : '两处是否为同一批样本？请解释分母和适用条件。'}`,
          intro + '。' + (context || '需先确认指标、单位与范围是否相同。'),
          '结合原始计数给出计算方式，说明样本范围和排除项。',
          [v.p, ...one.parts, ...pairs.slice(1, 3).map((x) => x.p)],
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
  if (hasOriginal) return issues
  for (const role of ['data', 'tech', 'product'] as const) {
    if (issues.some((q) => q.role === role)) continue
    const support = roleContext(project, role, focus, parts, search)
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
        [...e.parts, p],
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
    else if (role === 'tech') {
      const design = engineeringBrief(
        project,
        [project.title, project.about, ...parts.slice(0, 20).map((p) => p.text.slice(0, 260))].join(
          ' ',
        ),
      )
      const linked = unique([...search(design.question, 2, true), ...support]).slice(0, 3)
      add(
        role,
        design.title,
        design.question,
        '技术评委希望跟着一次真实输入看清负责处理的模块。',
        '指出实际输入、处理逻辑和最终输出，讲清楚你们自己做了什么。',
        linked,
      )
      issues.at(-1)!.probes = design.probes
    } else
      add(
        role,
        '用户从中获得了什么？',
        `「${project.title}」最先要帮到的是谁？你能拿那个人每天都要做的一件事，演示一下用了它以后有什么区别吗？`,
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
    if (!routeExplained(input))
      return needs(
        '评委仍不能把当前回答与 60 轮数据对齐。',
        '请说明有几道题接受多个级别、矩阵外还能计入几轮，再给出命中轮数和总轮数。',
      )
  } else if (q.check?.kind === 'cost') {
    if (
      !refs.some((r) => (r.doc === 'experiments' && r.n > 0) || (r.doc === 'paper' && r.n === 1)) ||
      !costExplained(input)
    )
      return needs(
        '请同时给出历史成本的计算方式与复杂子集结果。',
        '仅保留最低为 L3 的题和 L4 题时，节省比例如何变化？这是否来自实际逐题对照？',
      )
  } else if (q.check) {
    const pair = q.check
    const observed = calculate(pair.kind, pair.a, pair.b)!
    const supported = pair.sources?.length
      ? pair.sources.some((s) => refs.some((r) => keyOf(s) === keyOf(r)))
      : norm(evidence).includes(String(pair.a)) && norm(evidence).includes(String(pair.b))
    const checked = compareReadings(input, pair)
    if (checked.conflict)
      return needs(
        '回答中的比例与引用数据或分组对不上。',
        '请分别列出整体和各组结果，说明哪个是原稿的数字、哪个是实际测得的值。',
      )
    if (
      !supported ||
      !checked.exact ||
      !/(样本|试点|仅|只|范围|场景|条件|不能|限于|这批|分母|边界|期间)/.test(input)
    )
      return needs(
        '数值、证据或条件仍不充分。',
        `请说明 ${pair.b} 的来源、对应的复算结果与适用范围。若原始数值有误，请先更换材料。`,
      )
    if (
      pair.claim !== undefined &&
      !samePercent(observed, pair.claim, pair.digits) &&
      !amend &&
      !checked.distinguished
    )
      return needs(
        '当前解释还不能证实原来的陈述。',
        '若原数字只对应一个子组，请给出组名、该组和整体的比例。若要改动原数字，请切换到「提交修订稿」。',
      )
    if (
      pair.groups?.length &&
      !(
        pair.groups.some(
          (g) =>
            input.includes(norm(g.label)) ||
            (input.includes(pct(calculate(pair.kind, g.a, g.b)!)) && g.a / g.b !== pair.a / pair.b),
        ) || /(综合|合计|加权|按组|分组|全量|整体|总体|总样本|其中|场景|安静|嘈杂)/.test(input)
      )
    )
      return needs('还需要解释分组差异。', '请比较两个子组的结果，并说明汇总数字能否代表各个场景。')
  } else {
    const common = new Set(tokens(evidence))
    const matches = new Set(tokens(body).filter((w) => w.length > 1 && common.has(w)))
    if (!core || matches.size < 2 || input.length < 24)
      return needs('目前的回答与引用材料之间缺少明确联系。', followUp(project, q, body))
    // 不用字数或相似度判定开放回答正确；交给队友或联网评委复核。
    if (!amend)
      return needs('已经记录出处与回答。开放问题需要进一步核查。', followUp(project, q, body))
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
