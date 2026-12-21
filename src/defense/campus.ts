import { z } from 'zod'

const id = z.string().regex(/^[\w-]{1,80}$/)
const line = z.string().trim()
const required = line.min(1)
const tags = z.array(required.max(16)).max(5)
const board = z.enum(['defense', 'making', 'campus'])
export type Board = z.infer<typeof board>
export const boards = {
  defense: {
    name: '答辩互助',
    title: '这道题，你会怎么答？',
    intro: '分享评委的追问，练习技术表达，交换答辩经验。',
    prompt: '写下让你卡住的问题，说明当时的情境和试过的答法。',
  },
  making: {
    name: '项目工坊',
    title: '一起把作品打磨好',
    intro: '做个小实验，找人试用原型，也聊聊实现里的意外。',
    prompt: '这次做了什么改动？希望大家重点看哪里？',
  },
  campus: {
    name: '校园同好',
    title: '认识一起做事的人',
    intro: '找组队伙伴，约一次互练，聊聊课堂之外的兴趣。',
    prompt: '介绍你的兴趣、擅长的事和希望一起完成的小目标。请勿公开电话、学号等个人信息。',
  },
} as const
export const channels = Object.keys(boards) as Board[]
const color = z.enum(['jade', 'sun', 'lake', 'iris', 'rose'])
export type Ink = z.infer<typeof color>
export const inks: Record<Ink, string> = {
  jade: '青瓷',
  sun: '杏黄',
  lake: '湖蓝',
  iris: '藤紫',
  rose: '珊瑚',
}
const source = z.discriminatedUnion('type', [
  z.object({ type: z.literal('note'), note: id }),
  z.object({
    type: z.literal('project'),
    project: id,
    tab: z.enum(['overview', 'files', 'graph', 'room', 'tasks', 'report']),
    item: id.optional(),
  }),
  z.object({ type: z.literal('post'), post: id }),
  z.object({ type: z.literal('exercise'), question: id }),
])
export type NoteSource = z.infer<typeof source>
export const exhibitSchema = z.object({
  category: required.max(20),
  approach: line.max(600),
  request: line.max(280),
  color,
  tags,
})
export type Exhibit = z.infer<typeof exhibitSchema>
export const campusSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('note'),
    id: id.optional(),
    stamp: z.number().int().optional(),
    title: required.max(80),
    body: required.max(12000),
    book: required.max(24),
    tags,
    color,
    source: source.optional(),
  }),
  z.object({
    kind: z.literal('organize'),
    id,
    stamp: z.number().int(),
    action: z.enum(['pin', 'trash', 'restore', 'erase']),
  }),
  z.object({
    kind: z.literal('post'),
    id: id.optional(),
    stamp: z.number().int().optional(),
    board,
    title: required.max(80),
    body: required.max(4000),
    tags,
    work: id.optional(),
    question: id.optional(),
  }),
  z.object({ kind: z.literal('like'), post: id }),
  z.object({ kind: z.literal('follow'), person: id }),
  z.object({ kind: z.literal('resolve'), post: id, comment: id.optional() }),
  z.object({ kind: z.literal('profile'), bio: line.max(180), tags, color, available: z.boolean() }),
  z.object({
    kind: z.literal('rating'),
    post: id,
    values: z.tuple([
      z.int().min(1).max(5),
      z.int().min(1).max(5),
      z.int().min(1).max(5),
      z.int().min(1).max(5),
    ]),
    strength: required.max(400),
    advice: required.max(400),
  }),
  z.object({ kind: z.literal('withdraw'), post: id }),
  z.object({ kind: z.literal('read') }),
  z.object({ kind: z.literal('bookmark'), question: id }),
  z.object({
    kind: z.literal('practice'),
    question: id,
    body: required.max(3000),
    duration: z.number().int().min(0).max(3600),
    result: z.enum(['again', 'clear']),
  }),
  z.object({ kind: z.literal('erasePractice'), id }),
])
export type CampusAction = z.infer<typeof campusSchema>
export type NotebookEntry = Omit<Extract<CampusAction, { kind: 'note' }>, 'kind'> & {
  id: string
  stamp: number
  created: number
  pinned: boolean
  trash: boolean
}
export type Critique = Pick<
  Extract<CampusAction, { kind: 'rating' }>,
  'strength' | 'advice' | 'values'
> & { uid: string; name: string; at: number; post: string }
export type CardProfile = Pick<
  Extract<CampusAction, { kind: 'profile' }>,
  'bio' | 'tags' | 'color' | 'available'
> & { id: string; name: string; fans: number; following: boolean }
export type Practice = Omit<Extract<CampusAction, { kind: 'practice' }>, 'kind'> & {
  id: string
  at: number
}
export type ActivityAlert = {
  who: string
  kind: 'like' | 'comment' | 'reply' | 'rating' | 'follow' | 'resolve'
  at: number
  post?: string
  uid: string
}
export type Campus = {
  notes: NotebookEntry[]
  profiles: CardProfile[]
  ratings: Critique[]
  alerts: ActivityAlert[]
  seen: number
  bookmarks: string[]
  practice: Practice[]
}
export const emptyCampus: Campus = {
  notes: [],
  profiles: [],
  ratings: [],
  alerts: [],
  seen: 0,
  bookmarks: [],
  practice: [],
}
export const criteria = [
  ['需求价值', '能看出给谁用、解决哪件事吗？'],
  ['方案新意', '和熟悉的做法相比有何不同？'],
  ['实现说明', '核心流程、取舍与限制讲清了吗？'],
  ['表达清晰', '看完能复述它怎么用吗？'],
] as const
export function score(r: Critique) {
  return r.values.reduce((a, b) => a + b, 0) / r.values.length
}
export function mean(items: number[]) {
  return items.length ? items.reduce((sum, n) => sum + n, 0) / items.length : 0
}
