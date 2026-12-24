import 'server-only'
import { getProject, members, transaction, identify, type DB } from './database'
import { VivaError, newId, type Actor, type Person, type Project, type Role } from '@/defense/core'
import { scrub } from '@/defense/document'
import {
  currentPage,
  canIntroduce,
  pendingCue,
  noteKey,
  decks,
  preferredDeck,
  type RehearsalCommand,
  type RehearsalState,
  type Take,
  type Cue,
  type TakeBrief,
} from '@/defense/rehearsal'
import { reply } from './rehearsal-coach'
import type { Runtime } from './service'

const conflict = () => new VivaError('记录已更新，请刷新本场排练再试。', 409)
function read(db: DB, pid: string, uid: string, id: string): Take {
  const r = db
    .prepare('SELECT body FROM stage_takes WHERE id=? AND pid=? AND (uid=? OR shared=1)')
    .get(id, pid, uid)
  if (!r) throw new VivaError('排练不可见或已经移除。', 404)
  return JSON.parse(String(r.body))
}
function persist(db: DB, t: Take, pid: string, create: boolean) {
  const { events, ...rest } = t
  const brief: TakeBrief = { ...rest, count: events.length, elapsed: events.at(-1)?.elapsed ?? 0 }
  if (create) {
    const count = db
      .prepare('SELECT count(*) AS n FROM stage_takes WHERE uid=? AND pid=?')
      .get(t.owner.id, pid)
    if (Number(count?.n) >= 80) throw new VivaError('这个项目已保存 80 场个人排练，请先整理记录。')
    db.prepare('INSERT INTO stage_takes VALUES(?,?,?,?,?,?,?,?)').run(
      t.id,
      pid,
      t.owner.id,
      Number(t.mode === 'relay'),
      t.rev,
      t.updated,
      JSON.stringify(brief),
      JSON.stringify(t),
    )
  } else if (
    !db
      .prepare(
        'UPDATE stage_takes SET rev=?,updated=?,brief=?,body=? WHERE id=? AND pid=? AND rev=?',
      )
      .run(t.rev, t.updated, JSON.stringify(brief), JSON.stringify(t), t.id, pid, t.rev - 1).changes
  )
    throw conflict()
}
function state(db: DB, p: Project, actor: Actor, take?: Take, comparison?: Take): RehearsalState {
  const takes = db
    .prepare(
      'SELECT brief FROM stage_takes WHERE pid=? AND (uid=? OR shared=1) ORDER BY updated DESC',
    )
    .all(p.id, actor.id)
    .map((r) => JSON.parse(String(r.brief)) as TakeBrief)
  const notes: Record<string, string> = {}
  const ids = new Set(decks(p).map((d) => d.id))
  for (const r of db
    .prepare('SELECT doc,page,note FROM stage_speaker_notes WHERE pid=? AND uid=?')
    .all(p.id, actor.id)) {
    if (ids.has(String(r.doc))) notes[noteKey(String(r.doc), Number(r.page))] = String(r.note)
  }
  return { takes, notes, take, comparison }
}
function guard(p: Project, revision: number, doc: string, n: number) {
  if (revision !== p.revision)
    throw new VivaError('项目材料已变化，历史记录仅可回看，请用新材料另开一场。', 409)
  if (!decks(p).find((d) => d.id === doc)?.parts[n]) throw new VivaError('请先选择有效的讲解页。')
}
const person = (a: Person): Person => ({ id: a.id, name: a.name })
export async function rehearse(
  db: DB,
  token: string,
  cmd: RehearsalCommand,
  rt: Runtime,
): Promise<RehearsalState> {
  const actor = identify(db, token)
  if (!actor) throw new VivaError('会话已失效，请刷新。', 401)
  const p = getProject(db, actor, cmd.pid)
  const a = cmd.action
  const now = Date.now(),
    me = person(actor)
  const ai = cmd.live ? rt : { ...rt, client: undefined }
  if (a.kind === 'list') return state(db, p, actor)
  if (a.kind === 'read') {
    const t = read(db, p.id, me.id, a.take)
    const original = a.compare ?? t.parent?.take
    const visible =
      original &&
      db
        .prepare('SELECT 1 FROM stage_takes WHERE id=? AND pid=? AND (uid=? OR shared=1)')
        .get(original, p.id, me.id)
    return state(db, p, actor, t, original && visible ? read(db, p.id, me.id, original) : undefined)
  }
  if (a.kind === 'note') {
    guard(p, a.revision, a.doc, a.page)
    if (a.text)
      db.prepare('INSERT OR REPLACE INTO stage_speaker_notes VALUES(?,?,?,?,?)').run(
        p.id,
        me.id,
        a.doc,
        a.page,
        scrub(a.text),
      )
    else
      db.prepare('DELETE FROM stage_speaker_notes WHERE pid=? AND uid=? AND doc=? AND page=?').run(
        p.id,
        me.id,
        a.doc,
        a.page,
      )
    return state(db, p, actor)
  }
  const fresh = {
    id: newId(),
    owner: me,
    speaker: me,
    created: now,
    updated: now,
    rev: 0,
    revision: p.revision,
    ended: false,
  }
  let t: Take,
    create = true
  if (a.kind === 'start') {
    guard(p, a.revision, a.doc, a.page)
    const deck = decks(p).find((d) => d.id === a.doc)!
    t = {
      ...fresh,
      mode: a.mode,
      doc: a.doc,
      filename: deck.name,
      seconds: a.seconds,
      start: a.page,
      events: [],
    }
  } else if (a.kind === 'historic') {
    const answer = p.answers.find((x) => x.id === a.answer && x.revisionNumber === p.revision)
    if (!answer) throw new VivaError('仅支持从当前材料版本的答辩记录重答。')
    const source = answer.refs.find((ref) =>
      p.documents.some((d) => d.id === ref.doc && d.parts[ref.n]),
    )
    const deck = p.documents.find((d) => d.id === source?.doc) ?? preferredDeck(p)
    if (!deck) throw new VivaError('当前版本没有可引用的材料。')
    const page = source?.n ?? 0
    t = {
      ...fresh,
      mode: 'single',
      doc: deck.id,
      filename: deck.name,
      start: page,
      seconds: 90,
      historic: answer.id,
      events: [
        {
          kind: 'question',
          text: answer.question,
          at: answer.at,
          role: answer.role,
          page,
          elapsed: 0,
          refs: answer.refs,
          origin: 'person',
          by: { id: 'history', name: '原场提问' },
        },
        {
          kind: 'answer',
          text: scrub(a.say),
          by: me,
          role: answer.role,
          page,
          elapsed: 0,
          refs: [],
          at: now,
          origin: 'person',
        },
      ],
    }
    t.events.push(await reply(p, t, 'question', answer.role, page, 0, ai))
  } else {
    const prev = read(db, p.id, me.id, a.take)
    if (prev.rev !== a.rev) throw conflict()
    if (a.kind === 'erase') {
      if (me.id !== prev.owner.id) throw new VivaError('仅发起者可以删除排练。', 403)
      db.prepare('DELETE FROM stage_takes WHERE id=? AND uid=? AND rev=?').run(
        prev.id,
        me.id,
        a.rev,
      )
      return state(db, p, actor)
    }
    if (a.kind === 'fork') {
      const old = prev.events[a.index]
      if (!old || !['answer', 'partner', 'present', 'judge'].includes(old.kind))
        throw new VivaError('请选择讲解、回答或评委发问重试。')
      guard(p, prev.revision, prev.doc, old.page)
      t = {
        ...prev,
        ...fresh,
        mode: prev.mode === 'relay' ? 'pitch' : prev.mode,
        historic: undefined,
        parent: { take: prev.id, index: a.index },
        events: prev.events.slice(0, a.index),
      }
      t.events.push({
        ...old,
        kind: old.kind === 'partner' ? 'answer' : old.kind,
        by: me,
        text: scrub(a.say),
        origin: 'person',
        refs: [],
        at: now,
        hint: undefined,
      })
      t.events.push(
        await reply(
          p,
          t,
          old.kind === 'judge' ? 'student' : 'question',
          old.role,
          old.page,
          old.elapsed,
          ai,
        ),
      )
    } else {
      create = false
      t = prev
      if (t.ended) throw new VivaError('排练已结束，请从回放重答。')
      const roster = members(db, p.id)
      const canReclaim = t.owner.id === actor.id && !roster.some((m) => m.id === t.speaker.id)
      if (t.speaker.id !== actor.id && !canReclaim && !(a.act === 'end' && t.owner.id === me.id))
        throw new VivaError('请等待讲解者交接。', 403)
      if (canReclaim) t.speaker = me
      guard(p, t.revision, t.doc, a.page)
      if (a.page !== currentPage(t) && (a.act !== 'next' || t.mode === 'single'))
        throw new VivaError('讲解页不一致，请刷新。', 409)
      if (t.events.length >= 196 && a.act !== 'end')
        throw new VivaError('本场接近 200 个片段，请结束后另开一场。')
      const elapsed = Math.max(t.events.at(-1)?.elapsed ?? 0, a.elapsed)
      const { page, role, act } = a
      const say = scrub(a.say)
      const pending = pendingCue(t)
      const add = (kind: Cue['kind'], text: string, r: Role = role) =>
        t.events.push({
          by: me,
          kind,
          text,
          page,
          role: r,
          at: now,
          elapsed,
          refs: [{ doc: t.doc, n: page }],
          origin: 'person',
        })
      if (act === 'end') {
        t.ended = true
        add('end', '本场结束')
      } else if (act === 'handoff') {
        const target = roster.find((m) => m.id === a.speaker && m.id !== me.id)
        if (t.mode !== 'relay' || !target) throw new VivaError('请选择其他团队成员。')
        t.speaker = person(target)
        add('handoff', '交给 ' + target.name + ' 继续讲解')
      } else if (act === 'next') {
        if (pending) throw new VivaError('请先回答或将当前问题留到稍后。')
        if (t.mode === 'sprint' && elapsed >= t.seconds)
          throw new VivaError('讲解时间已到，请进入问答。')
        add('page', decks(p).find((x) => x.id === t.doc)!.parts[page]!.label)
      } else if (t.mode === 'reverse') {
        if (act === 'introduce' && canIntroduce(t)) {
          t.events.push(await reply(p, t, 'student', role, page, elapsed, ai, true))
        } else {
          if (act !== 'judge' || !say) throw new VivaError('请以评委身份提出一个具体问题。')
          add('judge', say)
          t.events.push(await reply(p, t, 'student', role, page, elapsed, ai))
        }
      } else if (act === 'return' && !pending && a.index !== undefined) {
        const q = t.events[a.index]
        if (!q || q.kind !== 'question') throw new VivaError('找不到原提问。')
        t.events.push({ ...q, at: now, elapsed, interrupted: undefined })
      } else if (pending) {
        if (act === 'answer' && say) {
          add('answer', say, pending.role)
          t.events.push(await reply(p, t, 'question', pending.role, page, elapsed, ai))
        } else if (act === 'finish' && say) add('answer', say, pending.role)
        else if (
          act === 'partner' &&
          t.events.findLast((e) => e.kind !== 'handoff')?.kind !== 'partner'
        ) {
          t.events.push(await reply(p, t, 'partner', pending.role, page, elapsed, ai))
        } else if (act === 'pass') add('pass', '暂存问题，继续讲解', pending.role)
        else throw new VivaError('请回答这位评委，或选择继续讲解。')
      } else if (act === 'ask' || act === 'present') {
        if (act === 'present' && !say) throw new VivaError('请先说一段或输入讲解内容。')
        if (t.mode === 'sprint' && say && (t.events.at(-1)?.elapsed ?? 0) >= t.seconds)
          throw new VivaError('讲解时间已到，请进入问答。')
        if (say) add('present', say)
        if (
          act === 'ask' ||
          (t.mode !== 'talk' && t.mode !== 'relay' && t.mode !== 'sprint') ||
          (t.mode === 'sprint' && elapsed >= t.seconds)
        ) {
          const question = await reply(p, t, 'question', role, page, elapsed, ai)
          if (t.mode === 'stress' && a.interrupted && act === 'ask') question.interrupted = true
          t.events.push(question)
        }
      } else throw new VivaError('请先邀请评委提问。')
    }
  }
  rt.signal.throwIfAborted()
  return transaction(db, () => {
    if (identify(db, token)?.id !== me.id) throw new VivaError('会话已变化，请刷新。', 401)
    const latest = getProject(db, actor, p.id)
    if (latest.revision !== t.revision) throw conflict()
    // Only the initial fork depends on the source revision. Later turns
    // use their own rev and may continue after the parent is removed.
    if (a.kind === 'fork' && read(db, p.id, me.id, a.take).rev !== a.rev) throw conflict()
    t.rev++
    t.updated = Date.now()
    persist(db, t, p.id, create)
    return state(db, latest, actor, t)
  })
}
