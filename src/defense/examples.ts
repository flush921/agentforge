import {
  type Example,
  type Material,
  type Project,
  type Issue,
  type LinkRef,
  newId,
  examples,
} from './core'
import { historian, records, means, routing, pct, savings } from './numbers'
export function exampleProject(id: Example, creator: string, now = Date.now()): Project {
  const e = examples.find((x) => x.id === id)!
  const documents: Material[] = []
  const doc = (d: Omit<Material, 'added'>) => documents.push({ ...d, added: now })
  if (id === 'forge') {
    const acc = routing(true)
    doc({
      id: 'speech',
      name: 'AgentForge · 省赛演示片段.mp4',
      kind: 'video',
      asset: 'clip',
      parts: [
        { label: '06:52 – 06:56', at: 2.64, text: '在新题集上，复杂度路由准确率 86.7%。' },
        { label: '06:57 – 07:01', at: 7.28, text: '比一律用 L4，节省六成以上的 token。' },
      ],
    })
    doc({
      id: 'paper',
      name: '技术文档 · 第 25 页.pdf',
      kind: 'pdf',
      asset: 'page',
      parts: [
        {
          page: 25,
          label: '第 25 页 · 混淆矩阵',
          text:
            '最终结果（holdout-2）　路由准确率（60 轮）86.7%。\n期望 / 预测　 L0  L1  L2  L3  L4\n' +
            acc.matrix.map((r, i) => 'L' + i + '　　　　　　　 ' + r.join('　 ')).join('\n'),
        },
        {
          page: 25,
          label: '第 25 页 · 成本与局限',
          text: '以 18 条真实运行的各级别平均消耗估算，按 holdout-2 的预测分布。自适应编排 65.2 万 token，一律 L4 177.4 万 token。相比一律满配，节省 63.3% token、57.2% 耗时。成本是历史均值估算，不是三种策略的对照实测。',
        },
      ],
    })
    doc({
      id: 'experiments',
      name: '路由与成本 · 原始记录摘录.json',
      kind: 'data',
      asset: 'raw',
      parts: [
        {
          label: '留出集 · 第 08 题',
          text:
            '三道题原始标注均接受 L3 或 L4。下表依次为题号、可接受级别、两轮实际预测。\n' +
            ['h2k08', 'h2d08', 'h2a08']
              .map(
                (x) =>
                  x +
                  '　L3 / L4　' +
                  records
                    .filter((r) => r.id === x)
                    .map((r) => 'L' + r.level)
                    .join('、'),
              )
              .join('\n') +
            '\n其余 27 题只有一个可接受级别。',
        },
        {
          label: '历史成本 · 18 次运行',
          text:
            '每次消耗为输入及输出 Token 之和。按各级均值和实际路由轮次估计。\n' +
            historian
              .map(
                (v, i) =>
                  'L' +
                  i +
                  '　' +
                  v.length +
                  ' 次，均值 ' +
                  means[i]!.toFixed(2) +
                  '，样本 ' +
                  v.join(' / '),
              )
              .join('\n'),
        },
        {
          label: '逐题评测 · 全部 60 轮',
          text: records
            .map(
              (r) =>
                r.id +
                ' · 第 ' +
                r.round +
                ' 轮　标注 ' +
                r.allowed.map((n) => 'L' + n).join('/') +
                '，预测 L' +
                r.level,
            )
            .join('\n'),
        },
      ],
    })
    doc({
      id: 'code',
      name: 'metrics.ts · 判分代码',
      kind: 'code',
      parts: [
        {
          label: '第 40–50 行 · 节选',
          text: 'const minimum = Math.min(...result.expected)\nconst isCorrect = result.expected.includes(predicted)\nif (isCorrect) correct += 1\nconfusion[minimum]![predicted]! += 1',
        },
      ],
    })
    doc({
      id: 'brief',
      name: '作品介绍 · 摘录',
      kind: 'text',
      parts: [
        {
          label: '产品定位',
          text: '用户用一句话生成专属 Agent。运行时根据任务复杂程度选择单 Agent 或带规划、并行、审校的多 Agent 流程。用户可以观看编排过程，回放历史任务。',
        },
      ],
    })
  } else if (id === 'water') {
    doc({
      id: 'proposal',
      kind: 'pptx',
      name: '澄流 · 项目路演（练习）',
      parts: [
        {
          label: '第 3 页',
          page: 3,
          text: '校内两栋宿舍试点中，相比改造前，用水量下降 30%。我们计划面向全校推广。',
        },
        {
          label: '第 5 页',
          page: 5,
          text: '水表每 15 分钟一次采样，异常时向值班人员发出通知。第一版在两个校区分别挑选一栋宿舍，记录试点前后两周内的用水量。',
        },
      ],
    })
    doc({
      id: 'meters',
      kind: 'data',
      name: '试点抄表记录（练习）',
      parts: [
        {
          label: '合计 · 同口径 14 天',
          text: '两栋宿舍试点的用水量，改造前 1200 吨，改造后 900 吨。2026 年 5 月。入住人数和节假日差异暂未校正。',
        },
        {
          label: '异常回访',
          text: '值班人员共收到漏水提醒 18 次，核实为漏水 12 次，另有 6 次为正常集中用水。',
        },
      ],
    })
  } else {
    doc({
      id: 'intro',
      kind: 'sub',
      name: '拾声 · 讲解字幕（练习）',
      parts: [
        {
          label: '00:18 – 00:24',
          at: 18,
          text: '课堂字幕对关键词的识别准确率达到 97.5%，即使在嘈杂环境下也可以可靠使用。',
        },
        {
          label: '00:43 – 00:49',
          at: 43,
          text: '学生可回看课程重点，听障学生和普通学生共用同一版实时字幕。',
        },
      ],
    })
    doc({
      id: 'testing',
      kind: 'data',
      name: '听写测试摘要（练习）',
      parts: [
        {
          label: '第 1 行 · 安静教室',
          text: '安静教室使用领夹麦克风。共 200 个关键词，识别正确 195 个。课堂内容仅覆盖计算机基础实验课。',
        },
        {
          label: '第 2 行 · 嘈杂教室',
          text: '嘈杂教室固定座位测试，共 100 个关键词，识别正确 79 个，其他课程暂未采样。',
        },
      ],
    })
  }
  return {
    id: newId(),
    title: e.title,
    about: e.sub,
    category: e.category,
    creator,
    sample: id,
    created: now,
    updated: now,
    documents,
    version: 1,
    revision: 1,
    issues: [],
    answers: [],
    activity: [],
    trace: [],
    tasks: [],
  }
}
export function forgeQuestions(project: Project): Issue[] {
  // 仅原始样例的确定性工具可读取 T16 记录。移除材料后相应结论立即失效。
  if (project.sample !== 'forge') return []
  const out: Issue[] = []
  function add(q: Omit<Issue, 'id' | 'origin' | 'status' | 'revision'>) {
    if (q.refs.every((r) => project.documents.some((d) => d.id === r.doc && d.parts[r.n])))
      out.push({ ...q, id: newId(), origin: 'example', status: 'open', revision: project.revision })
  }
  const r = (doc: string, n = 0): LinkRef => ({ doc, n })
  add({
    role: 'data',
    title: '准确率为何有两种结果？',
    question:
      '你们在视频里说路由准确率是 86.7%。但我把技术文档第 25 页的混淆矩阵对角线加起来，只有 80%。这四轮差在哪儿？',
    why: '矩阵按较低期望级别归行，真正的判分规则需要回到原始标注核对。',
    advice: '说明 60 轮的分母、3 道双标签题，以及额外 4 轮的判分依据。',
    refs: [r('speech'), r('paper'), r('experiments'), r('code')],
    check: { kind: 'accuracy' },
    risk: 'high',
  })
  add({
    role: 'data',
    title: '复杂任务也能省六成吗？',
    question:
      '片子里说能省六成。我平时拿来做的都是复杂任务，还能省这么多吗？这个结论是跑出来的，还是用以前的消耗估的？',
    why: '全量题的分布包含很多简单任务，且各级别的成本来自历史样本。',
    advice: '同时说明基线、历史均值、任务分布和复杂子集的估算值。',
    refs: [r('speech', 1), r('paper', 1), r('experiments', 1), r('experiments', 2)],
    check: { kind: 'cost' },
    risk: 'high',
  })
  add({
    role: 'product',
    title: '用户最终拿到什么？',
    question:
      '一个学生只想做出选择，为什么需要看这么多编排节点？你们如何知道他最后作出的选择更好？',
    why: '目前的路由评测衡量任务分级，不能直接测量用户决策质量。',
    advice: '明确现在能证明的范围，给出一次同任务、同材料的用户对照测试方案。',
    probes: [
      '你能拿一个具体的选择，指出哪一步会让这个学生改变主意吗？',
      '如果把编排节点都藏起来，用户还能感受到什么区别？',
    ],
    refs: [r('brief'), r('paper')],
    risk: 'normal',
  })
  return out
}
export const templateAnswer = (k: 'accuracy' | 'cost') =>
  k === 'accuracy'
    ? `我们共测 60 轮，表格按较低级别归行。3 道双标签题都允许 L3 或 L4，有 4 次预测为 L4 也算命中，因此是 52/60，即 ${pct(routing(true).value)}。这衡量路由准确率，我会给表格补上判分注释。`
    : `按 18 次历史运行均值估算，与固定 L4 相比，全部题目约省 ${pct(savings(0).value)}，只看复杂题约省 ${pct(savings(3).value)}。这不是同题三种策略的实测，结论受题目分布影响。`
