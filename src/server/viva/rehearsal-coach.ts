import 'server-only'
import { z } from 'zod'
import {
  judge,
  VivaError,
  locate,
  passages,
  refOf,
  type Project,
  type Role,
  type Passage,
} from '@/defense/core'
import { excerpt, indexOfEvidence, suggestions } from '@/defense/retrieve'
import { decks, type Cue, type Take } from '@/defense/rehearsal'
import type { Runtime } from './service'
import { ask, supportedOutput } from './agents'

const response = z.object({
  text: z.string().trim().min(3).max(420),
  hint: z.string().trim().min(1).max(180),
  cite: z.array(z.number().int().min(0).max(3)).max(4),
})
const seats = {
  tech: '从一次真实操作入手，问输入怎么到输出、状态和异常怎么处理、代码或模型实际做了哪步。别索要抽象指标。',
  product: '把自己当第一次使用产品的人。问一个具体的使用障碍、误解或替代做法。别套用商业话术。',
  data: '作为主评委判断价值、独创性、现场演示和团队贡献。仅在口头主动宣称某个数字而且有明显冲突时追问口径。',
}
const personas = {
  question:
    '你现在是现场评委。先听这一页和学生最后一句，抓住一个具体的词，追一个短问题，像人说话。不能用评分或证据模板替代提问。80字以内。不要把未来设想说成已经做完。后续必须承接新回答，不许重复上一问。hint写明此处为什么值得问。',
  student:
    '你现在是被学生评委提问的模拟主讲。用第一人称直接答刚才的问题，只按材料回答。没有材料就直说还不清楚，指出不知道哪一步。hint要点评对方的提问是否抓住了项目关键，建议下一问。严禁编成绩。',
  partner:
    '你是台上协作的模拟队友。试着回答一次。只能说材料里能查到的内容，材料缺失就明确说不清楚。hint写一个交给真人队员补充的具体缺口，切勿判定问题已解决。',
}
type Auto = 'question' | 'partner' | 'student'
const prompts: Record<Role, string[]> = {
  tech: [
    '能以刚才这一步为例，讲讲请求发出去以后，哪一段程序接手了吗？',
    '能把这一步的输入和输出分别指给我看吗？',
    '这一步如果中途失败，用户下次打开时会从哪里继续？',
    '你们怎么区分是前面的输入有误，还是这一步的实现出了问题？',
  ],
  product: [
    '如果我是第一次打开它的同学，我从哪里能看出下一步要做什么？',
    '要是我不同意这次结果，我能在原来的地方把它改回来吗？',
    '我原来用一张表也能做这件事。换成你们的工具，我具体省掉了哪一步？',
    '如果用户已经按错误的建议做了，后来更正时你如何通知他？',
  ],
  data: [
    '能现场给我们看一次，从没有这个功能到有它，究竟有什么区别吗？',
    '这里面你自己负责的部分，能挑一个做过取舍的地方讲讲吗？',
    '如果只能展示一个环节，你会挑哪一步来证明你们的做法有用？',
    '这部分已经能跑到哪一步了？你可以先把还在计划中的部分划出来吗？',
  ],
}
function localQuestion(role: Role, spoken: string, slide: string, previous: string[]) {
  const input = spoken || slide
  const options: [RegExp, string, string, string][] = [
    [
      /预算|轮次|重试|停止|失败/,
      '假设这一步被叫停，刚才的中间结果存在哪儿，下一次又怎么读回来？',
      '我刚拿到一半结果，现在还能做什么？你能在界面上点给我看吗？',
      '你们演示一下，正常完成和中途停止，交给学生的东西有什么区别？',
    ],
    [
      /返工|审核|审校|改稿|退回|重写|修订/,
      '退回以后，原稿和修改意见是怎么一起传给下一轮写作的？',
      '如果原本写对的地方也被改掉了，我在哪里能发现、撤销这次修改？',
      '能不能把退回的那条意见和修改后的那句话放在一起给我看？',
    ],
    [
      /推荐|择校|学校|分档/,
      '同一个学生改了一个选科条件，系统从哪一步开始重新判断？',
      '如果我还没确认选考科目，看到这份建议的时候怎么知道哪一条不能直接用？',
      '让一个模型直接比较三所学校，和用你们这套方法，差别最容易在哪一步看出来？',
    ],
    [
      /字幕|识别|转写|听障/,
      '老师改口之后，新的字幕怎么对应到已经显示过的那一句？',
      '如果我已经把错误的字幕抄下来了，你们更正后我怎么知道？',
      '能不能演示一次从老师说错到学生看到更正的完整过程？',
    ],
    [
      /水表|用水|漏水|报警/,
      '水表断了一段时间没传读数，你们怎么区分设备离线和真的没有用水？',
      '我值班时收到一条告警，要去哪里确认它已经有人处理了？',
      '谁去现场核实过这次异常？核实之后有什么改变？',
    ],
    [
      /智能体|模型|调度|路由|编排/,
      '是谁决定接下来调用哪个模型的？能沿着刚才那次请求走一遍吗？',
      '模型选错了处理方式，我作为用户能在什么位置纠正？',
      '这里把多个模型串起来，哪一步是你们自己做的关键决策？',
    ],
    [
      /权限|隐私|登录|分享/,
      '一个已经退出团队的人，拿旧链接再打开，哪一步会拦住他？',
      '我分享之前，怎么确认别人能看到哪些内容？',
      '能不能切换一次账号，演示两个角色实际看到的差别？',
    ],
  ]
  const at = role === 'tech' ? 1 : role === 'product' ? 2 : 3
  const matches = options.filter(([re]) => re.test(input)).map((r) => r[at])
  const phrase = input
    .replace(/[\s。！？]+$/g, '')
    .split(/[，。！？\n]/)
    .filter((x) => x.length > 3)
    .at(-1)
    ?.slice(0, 24)
  const first = [...matches, ...prompts[role]].find(
    (s) => !previous.some((line) => line.endsWith(s)),
  )
  if (first) return (!matches.includes(first) && phrase ? '你说“' + phrase + '”。' : '') + first
  return '回到“' + (phrase || '这一步') + '”，能挑一个没按预期运行的例子，讲讲你后来怎么处理的吗？'
}
function referenceAnswer(picks: Passage[], say: string) {
  const ranked = indexOfEvidence(picks)(say, 1)[0]
  if (!ranked)
    return { text: '这部分我还答不上来。现有材料里没有找到能具体说明这一步的记录。', refs: [] }
  const part = excerpt(ranked.text, say, 106).replace(/\s+/g, ' ')
  return {
    text: '我能确认的是“' + part + '”。具体到你刚才问的情况，我还需要再核实。',
    refs: [refOf(ranked)],
  }
}
export async function reply(
  p: Project,
  t: Take,
  kind: Auto,
  role: Role,
  page: number,
  elapsed: number,
  rt: Runtime,
  opening = false,
): Promise<Cue> {
  const ds = decks(p)
  const anchor = locate(ds, { doc: t.doc, n: page })
  const last = t.events.findLast((x) => !['handoff', 'page', 'pass'].includes(x.kind))
  const spoken = !opening && last?.page === page ? last.text : ''
  const query = spoken || anchor?.text || p.title
  const picks = suggestions(indexOfEvidence(passages(ds)), query, anchor)
  const sources = picks.map((s, index) => ({
    index,
    file: s.file,
    location: s.label,
    text: excerpt(s.text, query, 450),
  }))
  const previous = t.events.filter((e) => e.kind === 'question').map((e) => e.text)
  const base = {
    kind,
    role,
    page,
    elapsed,
    by: {
      id: kind === 'question' ? role : kind,
      name: kind === 'question' ? judge(role).name : kind === 'partner' ? '模拟队友' : '模拟主讲',
    },
  }
  if (rt.client)
    try {
      const { data } = await ask(
        { ...rt, emit: () => {} },
        response,
        (opening
          ? '你是正在做项目答辩的学生。用第一人称讲解当前投影页。挑一处具体操作，用两三句口语讲出这一步解决的问题和做法，不超过120字。不可编造，不要提前回答评委。hint写给扮演评委的同学，提示本页有一个什么值得深挖的细节，不直接给问题。'
          : personas[kind]) +
          (kind === 'question' ? seats[role] : '') +
          '只输出 {"text":"发言","hint":"简短练习建议","cite":[0]}。cite是支持发言的来源索引数组，没依据就空数组。示范讲稿只代表演练情境，不是验证过的事实。',
        {
          project: p.title,
          page: anchor?.label,
          questioner: judge(role).title,
          recent: t.events.slice(-6).map((e) => ({ kind: e.kind, text: e.text.slice(-800) })),
          sources,
        },
        'judge',
      )
      const refs = [...new Set(data.cite)].map((i) => picks[i]).filter((r): r is Passage => !!r)
      const lines = [...sources.map((s) => s.text), spoken]
      if (
        refs.length === new Set(data.cite).size &&
        supportedOutput(data.text + data.hint, lines) &&
        (kind === 'question'
          ? !previous.includes(data.text)
          : refs.length ||
            /没有|不清楚|不能确认|无法|不确定|不知道|核实|没写|答不上/.test(data.text))
      )
        return {
          ...base,
          text: data.text,
          hint: data.hint,
          origin: 'model',
          refs: refs.map(refOf),
          at: Date.now(),
        }
    } catch (error) {
      if (rt.signal.aborted) throw error
    }
  if (rt.strictModel)
    throw new VivaError('本次模型发言未通过校验或服务暂时不可用，请重试。当前轮次未更改。', 502)
  const local =
    opening && anchor
      ? {
          text:
            '这一页我想讲的是“' +
            anchor.label +
            '”。' +
            anchor.text.replace(/\s+/g, ' ').slice(0, 160),
          refs: [refOf(anchor)],
          hint: '试着从主讲提到的一处做法入手，追问它是怎么实现的。',
        }
      : kind === 'question'
        ? {
            text: localQuestion(role, spoken, anchor?.text ?? '', previous),
            hint: seats[role].split('。')[0] + '。',
            refs: anchor ? [refOf(anchor)] : [],
          }
        : {
            ...referenceAnswer(picks, spoken),
            hint:
              kind === 'partner'
                ? '如果还缺实现细节，请本人接答或加入团队整改。'
                : spoken.length < 10
                  ? '把问题落到刚才的一次操作上，可以先指出你想确认的是哪一步。'
                  : '可以接着要求主讲在这一页指出实际的例子，留意哪些地方还没有依据。',
          }
  return { ...base, ...local, origin: rt.client ? 'fallback' : 'rule', at: Date.now() }
}
