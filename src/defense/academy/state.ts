import { z } from 'zod'
const id = z.string().regex(/^[a-z0-9_-]{1,60}$/)
const body = z.string().trim().max(2000)
export const studyRequest = z.object({
  op: z.literal('academy'),
  live: z.boolean().optional(),
  action: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('read') }),
    z.object({ kind: z.literal('bookmark'), item: id, on: z.boolean() }),
    z.object({ kind: z.literal('finish'), item: id, text: body }),
    z.object({
      kind: z.literal('list'),
      item: id,
      done: z.array(z.number().int().min(0).max(30)).max(30),
    }),
    z.object({
      kind: z.literal('mentor'),
      item: id,
      text: body.min(1),
      goal: z.enum(['query', 'response']),
      previous: z.string().max(800).optional(),
    }),
    z.object({
      kind: z.literal('attempt'),
      item: id,
      text: body,
      elapsed: z.number().int().min(0).max(3600),
      result: z.enum(['again', 'ok']),
      choices: z.array(z.number().int().min(0).max(8)).max(8),
    }),
  ]),
})
export type StudyRequest = z.infer<typeof studyRequest>
export type StudyAction = StudyRequest['action']
export type Reply = {
  item: string
  body: string
  follow: string
  quote: string
  origin: 'model' | 'rule' | 'fallback'
}
export type RecordEntry = {
  id: string
  item: string
  body: string
  at: number
  seconds: number
  result: 'again' | 'ok'
  choices: number[]
}
export type StudyState = {
  progress: Record<string, { at: number; text: string }>
  bookmarks: string[]
  lists: Record<string, number[]>
  passes: string[]
  attempts: RecordEntry[]
  reply?: Reply
}
export const freshStudy: StudyState = {
  progress: {},
  bookmarks: [],
  lists: {},
  passes: [],
  attempts: [],
}
