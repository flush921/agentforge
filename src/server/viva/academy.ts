import 'server-only'
import { z } from 'zod'
import { newId, VivaError } from '@/defense/core'
import { mission } from '@/defense/academy/trail'
import { findUnit } from '@/defense/academy/courses'
import { resource } from '@/defense/academy/library'
import {
  type StudyState,
  type StudyRequest,
  type StudyAction,
  type Reply,
} from '@/defense/academy/state'
import { scrub } from '@/defense/document'
import { identify, transaction, type DB } from './database'
import { ask, supportedOutput } from './agents'
import type { Runtime } from './service'

const feedback = z.object({
  body: z.string().trim().min(2).max(550),
  follow: z.string().trim().min(2).max(160),
  quote: z.string().trim().min(3).max(160),
})
async function mentor(a: Extract<StudyAction, { kind: 'mentor' }>, rt: Runtime): Promise<Reply> {
  const u = findUnit(a.item),
    level = mission(a.item)
  if (!u && !level) throw new VivaError('未找到当前章节。')
  const lines = u
    ? [u.title, u.idea, u.action, u.before, u.after, u.prompt]
    : [level!.scene, level!.task, level!.twist ?? '', level!.check]
  if (rt.client)
    try {
      const { data } = await ask(
        { ...rt, emit: () => {} },
        feedback,
        '你是课堂答辩助教，只允许参考提供的本节原文，不代写完整答辩、不虚构经历或评价分数。' +
          (a.goal === 'query'
            ? '回答学生关于这一节的疑问，超出范围请说明。'
            : '点评这一次试答，选一句具体的话，给一个能马上尝试的改法。') +
          '给出一句像真人的后续提问，最好问实际操作或做法。返回 {"body":"具体建议","follow":"下一问","quote":"本节原文内的连续片段"}，原文逐字引用。',
        { lesson: lines, previous: a.previous, student: a.text },
        'judge',
      )
      if (
        lines.some((line) => line.includes(data.quote)) &&
        supportedOutput(data.body + data.follow, [...lines, a.text])
      )
        return { ...data, item: a.item, origin: 'model' }
    } catch (e) {
      if (rt.signal.aborted) throw e
    }
  if (rt.strictModel) throw new VivaError('助教暂未返回可核验的原文，请重试。', 502)
  let body = u?.action ?? level!.check
  if (u && a.goal === 'query')
    body = /示例|例子|比如|怎么说/.test(a.text)
      ? u.after
      : /为什么|原因|理解/.test(a.text)
        ? u.idea
        : u.action
  return {
    item: a.item,
    origin: rt.client ? 'fallback' : 'rule',
    body,
    quote: u?.idea ?? level!.scene,
    follow: u?.prompt ?? '如果马上再讲一次，你会先改哪一句？',
  }
}
function getStudy(db: DB, uid: string): StudyState {
  const data: StudyState = { progress: {}, bookmarks: [], lists: {}, passes: [], attempts: [] }
  for (const r of db
    .prepare('SELECT category,item,body,created FROM wb_study WHERE uid=? ORDER BY created DESC')
    .all(uid)) {
    const item = String(r.item)
    if (r.category === 'bookmark') data.bookmarks.push(item)
    if (r.category === 'list') data.lists[item] = JSON.parse(String(r.body))
    if (r.category === 'finish')
      data.progress[item] = { at: Number(r.created), text: String(r.body) }
    if (r.category === 'pass') data.passes.push(item)
  }
  data.attempts = db
    .prepare(
      'SELECT id,item,body,seconds,choices,result,created FROM wb_drills WHERE uid=? ORDER BY created DESC,rowid DESC LIMIT 80',
    )
    .all(uid)
    .map((r) => ({
      id: String(r.id),
      item: String(r.item),
      body: String(r.body),
      seconds: Number(r.seconds),
      choices: JSON.parse(String(r.choices)),
      result: r.result === 'ok' ? 'ok' : 'again',
      at: Number(r.created),
    }))
  return data
}
export async function study(
  db: DB,
  token: string,
  cmd: StudyRequest,
  rt: Runtime,
): Promise<StudyState> {
  const actor = identify(db, token)
  if (!actor) throw new VivaError('会话已变化，请刷新。', 401)
  const uid = actor.id,
    a = cmd.action
  if (a.kind === 'read') return getStudy(db, uid)
  if (a.kind === 'mentor') {
    const reply = await mentor(a, cmd.live ? rt : { ...rt, client: undefined })
    if (identify(db, token)?.id !== uid) throw new VivaError('会话已变化，请刷新。', 401)
    return { ...getStudy(db, uid), reply }
  }
  const now = Date.now()
  return transaction(db, () => {
    const write = (category: string, body = '') =>
      db
        .prepare('INSERT OR REPLACE INTO wb_study VALUES (?,?,?,?,?)')
        .run(uid, category, a.item, body, now)
    if (a.kind === 'bookmark') {
      if (!resource(a.item) && !findUnit(a.item)) throw new VivaError('未找到这份资源。')
      if (a.on) write('bookmark')
      else
        db.prepare('DELETE FROM wb_study WHERE uid=? AND item=? AND category=?').run(
          uid,
          a.item,
          'bookmark',
        )
    } else if (a.kind === 'finish') {
      if (!findUnit(a.item)) throw new VivaError('未找到这节课。')
      write('finish', scrub(a.text))
    } else if (a.kind === 'list') {
      const paper = resource(a.item)
      if (!paper || paper.category !== '备赛清单' || a.done.some((i) => !paper.pages[i]))
        throw new VivaError('清单已变化，请刷新。')
      write('list', JSON.stringify([...new Set(a.done)]))
    } else {
      const drill = mission(a.item)
      if (!drill) throw new VivaError('未找到这项挑战。')
      const selected = a.choices
      let result = a.result
      if (drill.choices) {
        if (
          selected.length !== (drill.type === 'pick' ? 1 : drill.choices.length) ||
          new Set(selected).size !== selected.length ||
          selected.some((i) => !drill.choices![i])
        )
          throw new VivaError('请完成本关的选择。')
        const correct =
          drill.type === 'pick' ? drill.answer === selected[0] : selected.every((x, i) => x === i)
        result = correct ? 'ok' : 'again'
      } else {
        if (!a.text) throw new VivaError('请先写下你的回答。')
        if (
          drill.forbid?.some((v) => a.text.toLowerCase().includes(v.toLowerCase())) ||
          a.elapsed > drill.seconds
        )
          result = 'again'
      }
      if (result === 'ok') write('pass')
      db.prepare('INSERT INTO wb_drills VALUES(?,?,?,?,?,?,?,?)').run(
        newId(),
        uid,
        a.item,
        scrub(a.text),
        a.elapsed,
        JSON.stringify(selected),
        result,
        now,
      )
      db.prepare(
        'DELETE FROM wb_drills WHERE uid=? AND rowid NOT IN (SELECT rowid FROM wb_drills WHERE uid=? ORDER BY created DESC,rowid DESC LIMIT 80)',
      ).run(uid, uid)
    }
    return getStudy(db, uid)
  })
}
