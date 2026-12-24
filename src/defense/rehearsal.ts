import { z } from 'zod'
import {
  roleSchema,
  type Role,
  type Project,
  type LinkRef,
  type Material,
  type Person,
} from './core'

export const modes = {
  talk: ['自由试讲', '逐页练讲，自己决定什么时候接受提问。'],
  pitch: ['模拟路演', '讲完一页，听评委从现场讲解里找出问题。'],
  stress: ['压力测试', '讲到关键处，评委可举手打断。'],
  single: ['单页特训', '锁定一页，集中回答三位评委的追问。'],
  relay: ['团队接力', '接续队友的上一段，用同一份讲稿轮流上台。'],
  sprint: ['限时挑战', '倒计时内讲清重点，时间到后进入问答。'],
  reverse: ['我当评委', '从评委席发问，听模拟主讲回答，复盘自己的提问。'],
} as const
export type Mode = keyof typeof modes
const id = z.string().regex(/^[\w-]{1,80}$/)
const point = {
  page: z.number().int().min(0).max(499),
  elapsed: z.number().int().min(0).max(86400),
}
const target = { take: id, rev: z.number().int().nonnegative() }
export const rehearsalAction = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('list') }),
  z.object({ kind: z.literal('read'), take: id, compare: id.optional() }),
  z.object({
    kind: z.literal('start'),
    mode: z.enum(modesKeys()),
    doc: id,
    page: point.page,
    seconds: z.number().int().min(30).max(1800),
    revision: z.number().int().positive(),
  }),
  z.object({
    kind: z.literal('turn'),
    ...target,
    ...point,
    role: roleSchema,
    say: z.string().trim().max(2400),
    act: z.enum([
      'present',
      'ask',
      'answer',
      'finish',
      'pass',
      'next',
      'partner',
      'judge',
      'introduce',
      'handoff',
      'end',
      'return',
    ]),
    speaker: id.optional(),
    interrupted: z.boolean().optional(),
    index: z.number().int().min(0).max(199).optional(),
  }),
  z.object({
    kind: z.literal('fork'),
    ...target,
    index: z.number().int().min(0).max(199),
    say: z.string().trim().min(1).max(2400),
  }),
  z.object({ kind: z.literal('erase'), ...target }),
  z.object({
    kind: z.literal('note'),
    doc: id,
    page: point.page,
    revision: z.number().int().positive(),
    text: z.string().trim().max(3200),
  }),
  z.object({ kind: z.literal('historic'), answer: id, say: z.string().trim().min(1).max(2400) }),
])
function modesKeys() {
  return Object.keys(modes) as [Mode, ...Mode[]]
}
export const rehearsalRequest = z.object({
  op: z.literal('rehearsal'),
  pid: id,
  action: rehearsalAction,
  live: z.boolean().optional(),
})
export type RehearsalCommand = z.infer<typeof rehearsalRequest>
export type RehearsalAction = z.infer<typeof rehearsalAction>
export type Cue = {
  kind:
    | 'present'
    | 'question'
    | 'answer'
    | 'partner'
    | 'student'
    | 'judge'
    | 'page'
    | 'handoff'
    | 'pass'
    | 'end'
  role: Role
  text: string
  page: number
  at: number
  by: Person
  elapsed: number
  refs: LinkRef[]
  origin: 'person' | 'rule' | 'model' | 'fallback'
  hint?: string
  interrupted?: boolean
}
export type TakeInfo = {
  id: string
  owner: Person
  speaker: Person
  mode: Mode
  doc: string
  filename: string
  revision: number
  created: number
  updated: number
  seconds: number
  start: number
  rev: number
  ended: boolean
  parent?: { take: string; index: number }
  historic?: string
}
export type Take = TakeInfo & { events: Cue[] }
export type TakeBrief = TakeInfo & { count: number; elapsed: number }
export type RehearsalState = {
  takes: TakeBrief[]
  take?: Take
  comparison?: Take
  notes: Record<string, string>
  notice?: string
}

export function currentPage(t: Take) {
  return t.events.at(-1)?.page ?? t.start
}
export function canIntroduce(t: Take) {
  const page = currentPage(t)
  return (
    t.mode === 'reverse' &&
    !t.events.some((e) => e.page === page && (e.kind === 'student' || e.kind === 'judge'))
  )
}
export function pendingCue(t: Take) {
  for (let i = t.events.length - 1; i >= 0; i--) {
    const event = t.events[i]!
    if (event.kind === 'handoff' || event.kind === 'page' || event.kind === 'partner') continue
    return event.kind === 'question' ? event : undefined
  }
}
export const secondsText = (v: number) =>
  String(Math.floor(v / 60)).padStart(2, '0') + ':' + String(Math.floor(v % 60)).padStart(2, '0')

// The example talk is kept out of the project's evidence index and assessments.
export function decks(p: Project): Material[] {
  const docs = p.documents.slice().sort((a, b) => weight(b) - weight(a))
  if (p.sample === 'forge' && p.documents.some((x) => x.id === 'experiments')) {
    docs.push({
      id: 'forge-talk',
      kind: 'pptx',
      name: '三校择校 · 示范讲稿',
      added: 0,
      parts: [
        {
          page: 1,
          label: '三校择校',
          text: '一个学生，三所学校，怎样说清取舍？\n把招生条件、学生偏好和待核实的事项放在同一份建议中。',
        },
        {
          page: 2,
          label: '协作过程',
          text: '调研 → 写作 → 审校\n调研整理材料，写作提出建议。审校检查是否遗漏了重要前提。',
        },
        {
          page: 3,
          label: '一次具体的返工',
          text: '原建议给出了固定档位。\n审校指出考试科目组合还没有核实，修订稿把分档改成了有条件的建议。',
        },
        {
          page: 4,
          label: '停止条件',
          text: '退回并非无限重试。\n编排器检查轮次和预算。预算不足时给出警告，停止追加返工。',
        },
        {
          page: 5,
          label: '交付与复核',
          text: '从初稿、退回意见到修订稿，沿事件记录回看改动。\n哪些建议已经核实，哪些仍需要学生补充？',
        },
      ],
    })
  }
  return docs
}
function weight(d: Material) {
  return d.kind === 'pptx' ? 4 : d.kind === 'pdf' ? 3 : d.kind === 'text' ? 2 : 1
}
export function preferredDeck(p: Project) {
  const ds = decks(p)
  return (
    ds.find((d) => d.kind === 'pptx' && d.added) || ds.find((d) => d.id === 'forge-talk') || ds[0]
  )
}
export function noteKey(doc: string, n: number) {
  return doc + '#' + n
}
export const modeIds = modesKeys()
