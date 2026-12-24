import {
  type Issue,
  type Project,
  type Role,
  type LinkRef,
  judges,
  passages,
  locate,
  keyOf,
  refOf,
} from './core'
import { indexOfEvidence, unique } from './retrieve'

type Card = {
  role: Role
  title: string
  question: string
  why: string
  advice: string
  probes: string[]
  refs: LinkRef[]
}
const r = (doc: string, n = 0) => ({ doc, n })

// Every case prompt is attached to a surviving source. A proposed counterexample
// is phrased as a hypothetical; it must never be attributed to the original team.
const forge: Card[] = [
  {
    role: 'tech',
    title: '一句话怎样变成一组 Agent？',
    question:
      '我输入“帮我选一台适合做设计的电脑”。你们的系统拿到这句话以后，哪一步决定让一个 Agent 直接答，还是拆给几个 Agent 一起做？',
    why: '作品介绍提到两种执行方式，需要讲清做决定的那个环节。',
    advice: '跟着这个输入，讲一次路由的输入、返回值和真正创建任务的地方。',
    probes: [
      '这个决定是代码做的还是模型做的？能指一下它返回的具体字段吗？',
      '如果我又补一句“预算只有五千”，它会重新规划吗？上一步结果还用不用？',
    ],
    refs: [r('brief'), r('experiments', 0)],
  },
  {
    role: 'tech',
    title: '并行任务如何汇合？',
    question:
      '你刚才提到了并行。假设一个 Agent 查价格，另一个做性能对比，性能结果先回来，谁在等价格？代码里怎么知道可以往下走了？',
    why: '同时发起请求和处理有依赖的子任务是两件事。',
    advice: '画出任务依赖，说明状态写在哪里、哪个条件触发合并。只讲做过的实现。',
    probes: [
      '如果这两个任务拿到的其实是不同型号，汇总之前谁来发现？',
      '如果查价一直没返回，界面和调度器分别会停在哪一步？',
    ],
    refs: [r('brief')],
  },
  {
    role: 'tech',
    title: '同一道题，为什么走了两条路线？',
    question:
      '我注意到有道题，第一次走了 L4，第二次走了 L3。能带我对着这两次的记录，找找从哪一步开始不一样的吗？',
    why: 'h2d08 两次预测不同。要区分记录能证明的结果和仍需排查的原因。',
    advice: '从 h2d08 的两轮记录出发，说明如何对照输入、路由结果和执行过程。缺哪一步的记录就直说。',
    probes: [
      '要是两次送给模型的内容完全一样，你会接着看哪里？',
      '这两次都算命中。那你还会保存哪些信息，才能判断多走的那几步值不值得？',
    ],
    refs: [r('experiments'), r('experiments', 2), r('brief')],
  },
  {
    role: 'tech',
    title: '回放到底重放了什么？',
    question:
      '我点“回放历史任务”，看到的是当时保存的步骤，还是系统又发了一次模型请求？你们具体保存了哪些东西？',
    why: '运行记录和重新推理的结果可能不同，需要解释回放的边界。',
    advice: '讲一次结果从写入到恢复的路径，标明目前能恢复到哪一步。',
    probes: [
      '如果模型版本变了，我还能看到当时的原答案吗？',
      '如果执行到一半关掉网页，再打开时进度从哪里恢复？',
    ],
    refs: [r('brief')],
  },
  {
    role: 'data',
    title: '六十轮是六十道题吗？',
    question: '逐题记录里，同一个题号怎么出现了两次？你们说的 60 轮，究竟测了多少道不同的题？',
    why: '重复测量可以观察稳定性，但和新增一道题的含义不同。',
    advice: '按题号数独立题目，按轮次看重复试验。分别说清两个分母。',
    probes: [
      '同一道题两次选了不同级别，你会说它不稳定，还是两次都合理？',
      '只看每道题第一次的结果，结论会不会变？能当场指出怎么算吗？',
    ],
    refs: [r('experiments', 2), r('experiments'), r('paper')],
  },
  {
    role: 'data',
    title: '标签是谁定的？',
    question:
      '这三道题允许 L3 或 L4。这个规则是看见预测结果之前就定好的，还是算完以后才放宽的？有什么记录能说明时间顺序？',
    why: '允许多个答案时，标注的独立性会直接影响结论的可信程度。',
    advice: '区分原始标签、版本记录与事后推测。没有时间戳就直说还缺什么。',
    probes: [
      '如果两个标注者意见不一，最后谁来决定？',
      '假设只接受较低的标签，对外展示的结果要怎么改？',
    ],
    refs: [r('experiments'), r('experiments', 2), r('code')],
  },
  {
    role: 'product',
    title: '和直接问大模型相比多了什么？',
    question:
      '如果我现在直接打开一个聊天助手，同样让它帮我选电脑，少掉的哪一步最可能影响我的决定？',
    why: '多智能体是实现方式，评委还会追问用户能感知的差别。',
    advice: '用相同输入对照两条路径，指出用户少做了什么，避免猜测实际效果。',
    probes: [
      '你会用哪个可观察的行为证明他真的少走了弯路？',
      '哪类小问题，直接问聊天助手反而更合适？',
    ],
    refs: [r('brief')],
  },
  {
    role: 'product',
    title: '用户怎么纠正错误建议？',
    question:
      '假设我看完推荐才发现预算理解错了。我应该点哪里改？之前已经查好的资料会不会跟着丢掉？',
    why: '纠错成本往往比第一次生成的速度更影响体验。',
    advice: '按照用户实际能点到的控件讲，明确能改的是要求、过程还是最终答案。',
    probes: ['如果我没看懂编排图，有没有更直接的入口？', '改完以后，我怎么知道哪些结论是新算的？'],
    refs: [r('brief')],
  },
  {
    role: 'product',
    title: '最后一步怎样验证有用？',
    question:
      '如果只给你们一周找同学试用，你会让他们完成什么任务？什么结果会让你承认多 Agent 在这个场景里没帮上忙？',
    why: '路由测得准和用户真的作出更好选择，需要分别验证。',
    advice: '说明参与者、同一任务的对照方法和判定无效的条件。计划和实测要分开。',
    probes: [
      '除了问“满不满意”，你会记录哪个动作？',
      '如果完成得更快，但最后选错了产品，你怎么看这个结果？',
    ],
    refs: [r('brief'), r('paper')],
  },
]

const techExamples: [RegExp, string, string, string][] = [
  [
    /多智能体|Agent|智能体/i,
    '任务怎样被分配',
    '用户发来一句话，哪段逻辑决定交给哪个智能体？用一个具体输入带我走一遍。',
    '两个智能体给出冲突结果时，最后听谁的？',
  ],
  [
    /字幕|语音识别|转写/,
    '声音如何变成字幕',
    '从麦克风收到一段声音到屏幕出现字幕，中间具体经过哪些步骤？哪一步最耗时？',
    '一个词刚显示出来又被改了，前端怎么合并这两次结果？',
  ],
  [
    /水表|抄表|漏水/,
    '水表读数怎样触发提醒',
    '假设宿舍突然用掉一大桶水。从水表上传读数到值班员收到提醒，中间是怎么判定漏水的？',
    '两条读数乱序到达，会不会多发一条提醒？',
  ],
  [
    /空座|座位|自习室/,
    '空座状态是怎么更新的？',
    '我刚从座位上站起来，门口的屏幕什么时候会把它改为空座？从采集到显示，具体讲讲怎么实现的。',
    '如果我只是去接水，回来时位置会不会已经显示为空？',
  ],
  [
    /检索|知识库|向量|RAG\b/i,
    '答案从哪里找回来？',
    '拿一句用户会问的话演示一下。你们怎么把它和文档里的一段话匹配起来？最后给模型的是哪几段？',
    '如果检索到的两份文件互相矛盾，程序会怎么处理？',
  ],
  [
    /图像|视觉|视频|摄像|照片|识别/,
    '识别结果怎么产生？',
    '拿一条真实样本说说，从原始输入到界面显示识别结果，你们自己的代码具体做了哪几步？',
    '如果置信度很低，用户会看到什么？这个阈值怎么定的？',
  ],
  [
    /模型|生成式|大语言|LLM/i,
    '模型接口前后做了什么？',
    '能不能把一次请求拆开讲？发给模型之前你们做了什么，拿到结果又是怎样变成页面内容的？',
    '如果结果缺少一个字段，程序怎么发现和恢复？',
  ],
  [
    /数据|统计|分析|报表|可视化/,
    '数据从哪儿进入系统？',
    '挑一条原始数据，从它进入你们的系统开始，讲到页面上出现结果为止。中间哪些计算是自己写的？',
    '同一份数据重复导入，结果会被多算一遍吗？',
  ],
]
export function engineeringBrief(p: Project, source: string) {
  const picked = techExamples.find(([pattern]) => pattern.test(source))
  const topic = picked?.[1] ?? '核心功能怎样实现？'
  return {
    title: topic,
    question:
      picked?.[2] ??
      `我想了解「${p.title}」最核心的那一步。拿一个真实输入，讲讲它进来后由哪段代码处理，最后返回什么？`,
    probes: [
      picked?.[3] ?? '这里哪一步是你们自己实现的，哪一步用到了现成服务？',
      '我现在断开网络再试一次，用户会卡在哪个步骤？你们做了什么处理？',
    ],
  }
}
const defaultProbes: Record<Role, string[]> = {
  data: [
    '你能指着原始记录告诉我，这个结论具体从哪一行得来的吗？',
    '换一批条件不同的样本，刚才的结论还能成立吗？',
  ],
  tech: ['先停在这一步。传进去的是什么，返回的又是什么？', '如果这一环超时，程序在哪儿把它接住？'],
  product: [
    '能以一个第一次使用的同学为例，告诉我他接下来会点哪里吗？',
    '怎么知道他最后真的解决了问题？你们记录了什么？',
  ],
}

export function followUp(p: Project, q: Issue, body: string) {
  const previous = p.answers.filter((a) => a.issue === q.id && a.revisionNumber === q.revision)
  const probes = q.probes?.length ? q.probes : defaultProbes[q.role]
  const probe = probes[previous.length]
  if (!probe)
    return '这部分先记作待补证。你能补上可核查的材料，或把结论改写成目前能证明的一句话吗？'
  const line = body
    .split(/[。！？；\n]/)
    .map((t) => t.trim())
    .find((t) => t.length >= 5 && t.length <= 36 && !/[<>]|https?:|密钥|密码/.test(t))
  return line ? '你刚提到“' + line + '”。' + probe : probe
}

function more(p: Project): Card[] {
  const all = passages(p.documents)
  const search = indexOfEvidence(all)
  const refs = (words: string) =>
    unique([...search(words, 3, true), ...all])
      .slice(0, 2)
      .map(refOf)
  const p0 = all.find((x) => p.documents.some((d) => d.id === x.doc && d.kind === 'code'))
  const context = [p.title, p.about, ...all.slice(0, 20).map((x) => x.text.slice(0, 260))].join(' ')
  const engineering = engineeringBrief(p, context)
  const roleName = /宿舍|漏水|水表/.test(context)
    ? '值班人员'
    : /字幕|自习室|课程|空座/.test(context)
      ? '同学'
      : '用户'
  return [
    {
      role: 'tech',
      title: p0 ? '演示中的哪一步用到了这段实现？' : '异常时怎么恢复？',
      question: p0
        ? `你们提交了「${p0.file}」。能拿刚才演示的一个操作，讲讲这部分在整个系统里做了什么，结果又交给了谁吗？`
        : engineering.probes[0]!,
      why: p0
        ? '把材料里的实现和演示中的操作对应起来，说明它在系统中承担的职责。'
        : '异常路径可以帮助评委判断实现是否经得起真实使用。',
      advice: '从实际输入讲到返回值、捕获条件和用户能看到的结果。',
      probes: ['在这一步你们留了什么可用来定位问题的记录？', '现在复现一次，需要准备哪些条件？'],
      refs: p0 ? [refOf(p0)] : refs('失败 异常 降级 识别 触发'),
    },
    {
      role: 'product',
      title: '第一次使用会遇到什么？',
      question: `假设一位${roleName}第一次用「${p.title}」，没有你们在旁边讲。他最可能卡在哪一步？界面上有什么提示？`,
      why: '演示有人讲解，日常使用需要用户自己理解。',
      advice: '按真实界面演示一次操作，清楚区分已经观察到的困难和自己的猜想。',
      probes: [
        '你们让一个完全没接触过项目的人试过吗？他在哪里停了下来？',
        '如果只能再改一处，你最想改哪个操作？',
      ],
      refs: refs('操作 使用 用户 同学 步骤'),
    },
    {
      role: 'data',
      title: '怎样选择测试样本？',
      question: `我在「${refsFile(all, refs('样本 测试 记录 参与')[0]!)}」里看到这段材料。这一批记录是怎么选出来的？有没有没被记进去的失败情况？`,
      why: '样本筛选会影响结论能否外推。',
      advice: '给出纳入、排除条件及没有覆盖到的情况。',
      probes: ['如果把失败的样本也放回去，哪个结论最可能变化？', '这批样本能代表正式使用环境吗？'],
      refs: refs('样本 测试 记录 参与'),
    },
    {
      role: 'tech',
      title: '现场怎么复现核心功能？',
      question: `如果换一台电脑，用你们给我的「${p.title}」材料，跑通最核心的功能还缺什么？你会先让我验证哪一步？`,
      why: '检验团队对依赖、运行环境和复现过程的掌握。',
      advice: '列举关键配置、一个最小输入和可核对的输出。不要给出密钥。',
      probes: ['哪一项依赖最容易出问题？', '怎么分辨是输入数据的问题还是程序的问题？'],
      refs: refs('部署 代码 输入 测试 设备'),
    },
    {
      role: 'product',
      title: '原来的办法差在哪儿？',
      question: `不用你们的项目，${roleName}以前靠什么完成这件事？现在具体少做了哪一步？`,
      why: '对比原有做法，才能看出新增的功能有没有价值。',
      advice: '按同一件事对照前后操作，不要把目标当成实测效果。',
      probes: [
        '如果用回原来的办法，哪一类人反而更方便？',
        '你们有实际观察或回访能支持这个判断吗？',
      ],
      refs: refs('原来 改造前 用户 回访 对比 使用'),
    },
    {
      role: 'data',
      title: '怎样验证换场景后的表现？',
      question: '如果把这套方案换到一个没试过的场景，你最担心哪个结论先失效？你准备怎样验证？',
      why: '区分当前记录能证明的范围和下一步验证计划。',
      advice: '选一个与现有样本明显不同的条件，保留其余条件不变。',
      probes: ['能给出一条决定继续或停止推广的标准吗？', '现有记录里有没有接近这种条件的样本？'],
      refs: refs('场景 条件 试点 样本 测试'),
    },
  ]
}
function refsFile(all: ReturnType<typeof passages>, ref: LinkRef) {
  return all.find((x) => keyOf(x) === keyOf(ref))!.file
}

// Stable IDs keep hand-offs and open drafts intact when an older sample is reopened.
export function buildPanel(p: Project, initial: Issue[]) {
  if (!p.documents.length || !initial.length) return initial
  const original = p.sample === 'forge' && p.documents.some((d) => d.id === 'brief')
  const small = !original && p.documents.length === 1 && p.documents[0]!.parts.length < 3
  const extra = original ? forge : small ? [] : more(p)
  const existing = new Set(initial.map((q) => q.title))
  const list = [...initial]
  for (const [i, card] of extra.entries()) {
    if (existing.has(card.title) || card.refs.some((ref) => !locate(p.documents, ref))) continue
    if (!original && list.filter((q) => q.role === card.role).length >= 3) continue
    list.push({
      ...card,
      id: `panel-${p.id}-${p.revision}-${i}`,
      origin: original ? 'example' : 'rule',
      status: 'open',
      risk: 'normal',
      revision: p.revision,
    })
  }
  const seats = (['data', 'tech', 'product'] as const).map((role) =>
    list
      .filter((q) => q.role === role)
      .sort((a, b) => Number(b.origin === 'model') - Number(a.origin === 'model')),
  )
  const result: Issue[] = []
  while (result.length < list.length)
    for (const seat of seats) if (seat.length) result.push(seat.shift()!)
  return result
}

// Local analysis records describe the same set of questions as the room.
// Keep tool calls, model responses and fallback notices in their original form.
export function syncLocalSeats(p: Project) {
  for (const item of p.trace) {
    if (item.mode !== 'rule' && item.mode !== 'example') continue
    const seat = judges.find((j) => j.title === item.stage)
    if (!seat) continue
    const items = p.issues.filter(
      (q) => q.role === seat.id && (q.origin === 'rule' || q.origin === 'example'),
    )
    if (!items.length) continue
    item.info = items.map((q) => q.title).join('、')
    item.refs = unique(items.flatMap((q) => q.refs))
    item.mode = items.every((q) => q.origin === 'example') ? 'example' : 'rule'
  }
}

export function upgradeSample(p: Project) {
  if (p.issues.some((q) => q.origin === 'model')) return p
  if (p.sample !== 'forge' || !p.issues.some((q) => q.origin === 'example')) return p
  if (p.issues.some((q) => q.id.startsWith('panel-'))) {
    // Keep the original question for past answers. Only update an untouched sample card.
    const previous = p.issues.find(
      (q) =>
        q.origin === 'example' &&
        q.role === 'tech' &&
        q.status === 'open' &&
        q.title === '同一条预测为什么记在两处？' &&
        q.question.startsWith('我看了 metrics.ts，算对错用的是 includes') &&
        !p.answers.some((a) => a.issue === q.id) &&
        !p.tasks.some((t) => t.issue === q.id),
    )
    const updated = forge[2]!
    if (previous && updated.refs.every((r) => locate(p.documents, r))) {
      Object.assign(previous, updated)
      syncLocalSeats(p)
    }
    return p
  }
  const notes = p.issues.filter((q) => q.origin === 'team')
  const base = p.issues
    .filter((q) => q.origin !== 'team')
    .map((q) =>
      q.check?.kind === 'cost' && q.status === 'open' && !p.answers.some((a) => a.issue === q.id)
        ? {
            ...q,
            role: 'data' as const,
            question:
              '片子里说能省六成。我平时拿来做的都是复杂任务，还能省这么多吗？这个结论是跑出来的，还是用以前的消耗估的？',
          }
        : q,
    )
  const previous = new Set(p.issues.map((q) => q.id))
  let available = 60 - previous.size
  const expanded = buildPanel(p, base).filter((q) => previous.has(q.id) || available-- > 0)
  p.issues = [...notes, ...expanded]
  syncLocalSeats(p)
  return p
}
