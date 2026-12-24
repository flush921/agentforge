import { z } from 'zod'
import { campusSchema, exhibitSchema, type Board, type Campus, type Exhibit } from './campus'

export const judges = [
  {
    id: 'tech',
    name: '周衡',
    title: '技术评委',
    field: '架构与代码实现',
    tone: 'blue',
    bio: '从演示中的一次操作出发，追问系统如何决策、调度和排查故障。',
  },
  {
    id: 'data',
    name: '林知遥',
    title: '主评委',
    field: '数据与证据',
    tone: 'jade',
    bio: '追查数据出处、统计口径与例外，证据充分时会撤回质疑。',
  },
  {
    id: 'product',
    name: '陈屿',
    title: '产品评委',
    field: '用户价值与创新',
    tone: 'orange',
    bio: '从用户的实际处境出发，追问替代方案和使用效果。',
  },
] as const
export const roleSchema = z.enum(['tech', 'data', 'product'])
export type Role = z.infer<typeof roleSchema>
export const judge = (r: Role) => judges.find((x) => x.id === r)!
export const exampleSchema = z.enum(['forge', 'water', 'voice'])
export type Example = z.infer<typeof exampleSchema>
export const examples = [
  {
    id: 'forge',
    title: 'AgentForge',
    category: '人工智能',
    sub: '多智能体自适应编排',
    description: '路由准确率 86.7%，为什么从表格里只能算出 80%？从视频原话出发，查证三道双标签题。',
    tag: '真实复盘',
  },
  {
    id: 'water',
    title: '澄流',
    category: '绿色校园',
    sub: '校园节水监测系统',
    description: '试点节水率和宣传页的数字对不上。用抄表数据核算，并找出无法外推的条件。',
    tag: '练习案例',
  },
  {
    id: 'voice',
    title: '拾声',
    category: '无障碍教育',
    sub: '课堂实时字幕助手',
    description: '普通教室与嘈杂环境中的可用性有何不同？核对一次转写实验的统计范围。',
    tag: '练习案例',
  },
] as const
export const sourceKinds = {
  text: '文字',
  pdf: 'PDF',
  pptx: '幻灯片',
  docx: '文档',
  image: '图片',
  sub: '字幕',
  data: '数据',
  video: '视频',
  code: '代码',
}
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/)
const name = z.string().trim().min(1).max(48)
const partSchema = z.object({
  label: z.string().trim().min(1).max(80),
  text: z.string().trim().min(1).max(8000),
  page: z.number().int().positive().max(100000).optional(),
  at: z.number().finite().min(0).max(360000).optional(),
  until: z.number().finite().positive().max(360000).optional(),
})
export type Part = z.infer<typeof partSchema>
export const documentInput = z.object({
  name: z.string().trim().min(1).max(145),
  kind: z.enum(['text', 'pdf', 'pptx', 'docx', 'image', 'sub', 'data', 'video', 'code']),
  parts: z.array(partSchema).min(1).max(500),
  localKey: id.optional(),
})
export type Draft = z.infer<typeof documentInput>
export type Material = Draft & { id: string; added: number; asset?: 'clip' | 'page' | 'raw' }
export type Passage = { doc: string; n: number; label: string; text: string; file: string }
export const linkSchema = z.object({ doc: id, n: z.number().int().min(0).max(499) })
export type LinkRef = z.infer<typeof linkSchema>
export const keyOf = (r: LinkRef) => r.doc + '#' + r.n
export const refOf = ({ doc, n }: LinkRef): LinkRef => ({ doc, n })
export type Counter = { a: number; b: number }
export type Observation = Counter & {
  label: string
  rows: number
  source: LinkRef
}
export type RatioCheck = Counter & {
  kind: 'fraction' | 'reduction'
  claim?: number
  unit: string
  metric?: string
  method?: 'sum' | 'predictions' | 'sentence'
  sources?: LinkRef[]
  groups?: Observation[]
  rows?: number
  digits?: number
  competing?: boolean
}
export type Check = { kind: 'accuracy' } | { kind: 'cost' } | RatioCheck
export type Status = 'open' | 'refine' | 'justified' | 'revised'
export const verdicts = { open: '待回应', refine: '待补证', justified: '已澄清', revised: '已修订' }
export type Preparation = {
  mode: 'rule' | 'model' | 'fallback'
  points: { text: string; quote: string; ref: LinkRef }[]
  gap: string
  anchor?: LinkRef
  reason?: string
}
export type Issue = {
  id: string
  role: Role
  title: string
  question: string
  why: string
  advice: string
  refs: LinkRef[]
  check?: Check
  preparation?: Preparation
  probes?: string[]
  quote?: string
  origin: 'model' | 'rule' | 'example' | 'team'
  risk: 'high' | 'normal'
  status: Status
  revision: number
}
export type Feedback = {
  status: Exclude<Status, 'open'>
  note: string
  follow: string
  basis: string
  refs: LinkRef[]
  mode: 'model' | 'rule'
  revision?: string
}
export type Answer = Feedback & {
  id: string
  issue: string
  question: string
  issueTitle: string
  role: Role
  by: string
  name: string
  at: number
  body: string
  duration: number
  revisionNumber: number
  proofs: { file: string; label: string; excerpt: string }[]
}
export type Task = {
  id: string
  title: string
  issue?: string
  owner: string
  state: 'todo' | 'verify' | 'done'
  at: number
  createdBy: string
  submitted?: { by: string; name: string; at: number }
  verified?: { by: string; name: string; at: number; solo: boolean }
  notes: { by: string; text: string; at: number }[]
  revision: number
}
export type Person = { id: string; name: string }
export type Actor = Person & { guest: boolean; handle?: string }
export type Activity = { at: number; by: string; event: string; detail: string }
export type Trace = {
  tokens?: number
  elapsedMs?: number
  tool?: 'lookup' | 'recompute' | 'compare'
  channel?: 'native' | 'structured' | 'local'
  query?: string
  stage: string
  info: string
  mode: 'rule' | 'model' | 'fallback' | 'example'
  refs: LinkRef[]
}
export type StageEvent = { stage: string; info: string }
// A material change retains measurements and source labels only. Never retain a
// hidden copy of a removed file. Deliberately separate it from the database CAS.
export type Reading = {
  issue: string
  metric: string
  formula: 'fraction' | 'reduction'
  unit: string
  claim: number
  digits: number
  a: number
  b: number
  source: string
  data: string
  competing?: boolean
}
export type Revision = {
  revision: number
  at: number
  by: string
  added: string[]
  removed?: string
  oldAnswers: number
  before: Reading[]
  after: Reading[]
}
export type Project = {
  id: string
  title: string
  about: string
  category: string
  sample?: Example
  creator: string
  created: number
  updated: number
  version: number
  revision: number
  documents: Material[]
  issues: Issue[]
  answers: Answer[]
  tasks: Task[]
  activity: Activity[]
  changes?: Revision[]
  trace: Trace[]
  lastRun?: number
  headline?: string
}
export type Summary = Pick<
  Project,
  'id' | 'title' | 'about' | 'category' | 'sample' | 'updated' | 'creator'
> & {
  docs: number
  count: number
  solved: number
  turns: number
  members: Person[]
  todos: number
  lastRun?: number
}
export type SessionProject = Project & { members: Person[] }
export type Comment = {
  id: string
  name: string
  at: number
  text: string
  mine: boolean
  uid: string
  parent?: string
}
export type Post = {
  board: Board | 'work'
  uid?: string
  tags: string[]
  work?: string
  question?: string
  exhibit?: Exhibit
  ownProject?: string
  accepted?: string
  edited?: number
  liked: boolean
  likes: number
  id: string
  title: string
  description: string
  author: string
  mine: boolean
  at: number
  example?: Example
  stars: number
  saved: boolean
  comments: Comment[]
}
export type Snapshot = {
  campus: Campus
  savedId?: string
  actor: Actor
  projects: Summary[]
  archived?: { id: string; title: string; version: number; at: number; members: number }[]
  posts: Post[]
  recent: (Omit<Answer, 'proofs' | 'body' | 'note' | 'basis' | 'follow' | 'refs' | 'revision'> & {
    project: string
    projectTitle: string
  })[]
  project?: SessionProject
  live: boolean
  gated: boolean
  aiActive?: boolean
  speech?: boolean
  invite?: string
  notice?: string
}
export const maxProject = 300000
export const MAX_DOCS = 20
const pwd = z.string().min(8).max(100)
const login = {
  handle: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_]{3,28}$/),
  password: pwd,
}
const mut = { pid: id, version: z.number().int().positive() }
const text = z.string().trim().min(1)
const props = {
  title: name,
  about: z.string().trim().max(600),
  category: z.string().trim().max(20),
}
const access = { live: z.boolean(), access: z.string().max(128).optional() }
export const commandSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('open'), pid: id.optional() }),
  z.object({ op: z.literal('register'), ...login, name: name.max(20) }),
  z.object({ op: z.literal('login'), ...login }),
  z.object({ op: z.literal('logout') }),
  z.object({ op: z.literal('rename'), name: name.max(20) }),
  z.object({ op: z.literal('create'), ...props, docs: z.array(documentInput).max(MAX_DOCS) }),
  z.object({ op: z.literal('example'), sample: exampleSchema, fresh: z.boolean().optional() }),
  z.object({ op: z.literal('restore'), pid: id, archivedVersion: z.number().int().positive() }),
  z.object({ op: z.literal('edit'), ...mut, ...props }),
  z.object({ op: z.literal('archive'), ...mut }),
  z.object({
    op: z.literal('add'),
    ...mut,
    docs: z.array(documentInput).min(1).max(MAX_DOCS),
    replace: id.optional(),
  }),
  z.object({ op: z.literal('remove'), ...mut, doc: id }),
  z.object({
    op: z.literal('review'),
    ...mut,
    ...access,
    focus: z.string().trim().max(240).optional(),
  }),
  z.object({
    op: z.literal('challenge'),
    ...mut,
    question: text.max(400),
    role: roleSchema,
    ref: linkSchema.optional(),
    live: access.live.optional(),
    access: access.access,
  }),
  z.object({
    op: z.literal('answer'),
    ...mut,
    ...access,
    issue: id,
    body: text.max(5000),
    refs: z.array(linkSchema).max(6),
    duration: z.number().int().min(0).max(7200),
    amend: z.boolean(),
  }),
  z.object({ op: z.literal('invite'), ...mut }),
  z.object({
    op: z.literal('join'),
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-F0-9]{12}$/),
  }),
  z.object({ op: z.literal('revoke'), ...mut, user: id }),
  z.object({
    op: z.literal('task'),
    ...mut,
    title: text.max(160),
    owner: id,
    issue: id.optional(),
  }),
  z.object({
    op: z.literal('taskEdit'),
    ...mut,
    task: id,
    owner: id.optional(),
    state: z.enum(['todo', 'verify', 'done']).optional(),
    note: text.max(1000).optional(),
  }),
  z.object({
    op: z.literal('share'),
    ...mut,
    title: name,
    description: text.max(1200),
    exhibit: exhibitSchema.optional(),
  }),
  z.object({ op: z.literal('campus'), action: campusSchema }),
  z.object({ op: z.literal('unshare'), post: id }),
  z.object({ op: z.literal('star'), post: id }),
  z.object({ op: z.literal('comment'), post: id, body: text.max(500), parent: id.optional() }),
  z.object({ op: z.literal('removeComment'), comment: id }),
])
export type Command = z.infer<typeof commandSchema>
type Unwrap<T> = T extends { pid: string; version: number } ? Omit<T, 'pid' | 'version'> : T
export type Intent =
  Unwrap<Command> | { op: 'modelAccess'; enabled: boolean; access?: string; pid?: string }
export function resolved(x: Issue) {
  return x.status === 'justified' || x.status === 'revised'
}
export function lastQuestion(p: Project, q: Issue) {
  const last = p.answers.findLast((a) => a.issue === q.id && a.revisionNumber === p.revision)
  return last && last.status === 'refine' && last.follow ? last.follow : q.question
}
export function locate(docs: Material[], r: LinkRef): Passage | undefined {
  const source = docs.find((d) => d.id === r.doc)
  const part = source?.parts[r.n]
  if (source && part) return { ...refOf(r), file: source.name, label: part.label, text: part.text }
}
export function passages(docs: Material[]): Passage[] {
  return docs.flatMap((d) =>
    d.parts.map((p, n) => ({ doc: d.id, n, label: p.label, text: p.text, file: d.name })),
  )
}
export const newId = () => crypto.randomUUID()
export class VivaError extends Error {
  constructor(
    message: string,
    public readonly status = 400,
  ) {
    super(message)
  }
}
