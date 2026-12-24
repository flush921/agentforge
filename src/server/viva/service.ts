import 'server-only'
import { boardAction, performCampus, updateExhibit } from './campus'
import {
  VivaError,
  newId,
  locate,
  keyOf,
  passages,
  resolved,
  type Issue,
  maxProject,
  MAX_DOCS,
  lastQuestion,
  type Actor,
  type StageEvent,
  type Project,
  type Draft,
  type Command,
  type Snapshot,
  type Material,
} from '@/defense/core'
import { buildPanel, syncLocalSeats } from '@/defense/panel'
import { exampleProject } from '@/defense/examples'
import { recordChange } from '@/defense/changes'
import { scrub } from '@/defense/document'
import { leavePresence } from './presence'
import { excerpt, unique, indexOfEvidence } from '@/defense/retrieve'
import { review, judgeAnswer, prepare } from './agents'
import {
  identify,
  guest,
  authenticate,
  mustAccount,
  ownerOf,
  snapshot,
  insertProject,
  getProject,
  join,
  transaction,
  save,
  archive,
  restore,
  personChange,
  publish,
  invite,
  members,
  type DB,
} from './database'
import type { LlmClient } from '../llm/types'

export interface Runtime {
  live: boolean
  aiActive?: boolean
  strictModel?: boolean
  gated: boolean
  speech?: boolean
  signal: AbortSignal
  emit?: (event: StageEvent) => void
  client?: LlmClient
}
function normalizeDocs(docs: Draft[], now: number): Material[] {
  return docs.map((d) => ({
    ...d,
    name: scrub(d.name),
    parts: d.parts.map((part) => ({ ...part, text: scrub(part.text), label: scrub(part.label) })),
    added: now,
    id: newId(),
  }))
}
function validateDocs(docs: Material[]) {
  if (
    docs.length > MAX_DOCS ||
    docs.reduce((s, d) => s + d.parts.length, 0) > 1200 ||
    docs.flatMap((d) => d.parts).reduce((s, p) => s + p.text.length, 0) > maxProject
  )
    throw new VivaError('每个项目最多 20 份材料、1200 个片段和 30 万字。请缩小范围。')
}
function record(p: Project, a: Actor, event: string, detail: string) {
  p.activity.unshift({ at: Date.now(), by: a.name, event, detail: detail.slice(0, 250) })
  p.activity = p.activity.slice(0, 150)
}
async function run(p: Project, focus: string, runtime: Runtime) {
  if (!p.documents.length) throw new VivaError('请先添加可阅读的材料。')
  const { issues: primary, trace } = await review(p, focus, {
    client: runtime.client,
    strictModel: runtime.strictModel,
    signal: runtime.signal,
    emit: runtime.emit ?? (() => {}),
  })
  const issues = runtime.strictModel && runtime.client ? primary : buildPanel(p, primary)
  const extra = issues.length - primary.length
  if (extra > 0)
    trace.push({
      stage: '分席提问',
      mode: p.sample === 'forge' ? 'example' : 'rule',
      info: '基于材料补充 ' + extra + ' 道场景题，三位评委轮流提问。',
      refs: unique(issues.filter((q) => q.id.startsWith('panel-')).flatMap((q) => q.refs)).slice(
        0,
        5,
      ),
    })
  // Preserve links from tasks, in-progress drafts and submitted answers within this revision.
  const prior = p.issues.filter((q) => q.revision === p.revision)
  const keep = prior.filter(
    (q) => q.origin === 'team' || q.status !== 'open' || p.tasks.some((t) => t.issue === q.id),
  )
  const signature = (q: Project['issues'][number]) =>
    JSON.stringify([q.origin, q.role, q.question, q.refs.map(keyOf)])
  const seen = new Set(keep.map(signature))
  const added = issues.flatMap((q) => {
    const hash = signature(q)
    if (seen.has(hash) || keep.some((x) => x.id === q.id)) return []
    seen.add(hash)
    const old = prior.find((x) => signature(x) === hash)
    return [old ? { ...q, id: old.id } : q]
  })
  if (runtime.strictModel && runtime.client && keep.length + added.length > 60)
    throw new VivaError('本项目已达题量上限，请在新副本中继续。')
  p.issues = (
    runtime.strictModel && runtime.client ? [...added, ...keep] : [...keep, ...added]
  ).slice(0, 60)
  p.trace = trace
  syncLocalSeats(p)
  p.lastRun = Date.now()
}
function teamQuestion(
  p: Project,
  role: Issue['role'],
  question: string,
  result: Awaited<ReturnType<typeof prepare>>,
): Issue {
  const { refs, preparation } = result
  return {
    id: newId(),
    title: question.slice(0, 26),
    role,
    origin: 'team',
    question,
    why: refs.length
      ? '来自项目成员的现场追问。请先判断材料能支持到哪一步。'
      : '这道题还没有找到相关依据。可以安排队友补充材料。',
    advice: refs.length
      ? '请引用材料、解释依据和适用范围。'
      : '先说明目前无法证实的部分，再提出验证方法。',
    preparation,
    risk: refs.length ? 'normal' : 'high',
    status: 'open',
    revision: p.revision,
    refs,
  }
}
async function reindex(
  p: Project,
  documents: Material[],
  by: string,
  at: number,
  runtime: Runtime,
) {
  const previous = { ...p }
  p.documents = documents
  validateDocs(p.documents)
  p.revision++
  p.issues = []
  p.lastRun = undefined
  p.trace = []
  if (p.documents.length) {
    await run(p, '', { ...runtime, client: undefined })
    // Carry the team's question forward, never a previous answer or a stale quotation.
    // Rebuild every reference locally, with a shared index and no model request.
    const pending = previous.issues.filter((q) => q.origin === 'team' && !resolved(q))
    if (pending.length) {
      const search = indexOfEvidence(passages(p.documents))
      const refreshed: Issue[] = []
      for (const older of pending.slice(0, 60 - p.issues.length)) {
        runtime.signal.throwIfAborted()
        const ref = older.preparation?.anchor
        const next = await prepare(
          p,
          older.role,
          older.question,
          ref ? locate(p.documents, ref) : undefined,
          {
            signal: runtime.signal,
            emit: () => {},
          },
          search,
        )
        refreshed.push(teamQuestion(p, older.role, older.question, next))
      }
      p.issues.push(...refreshed)
      const cited = refreshed.filter((q) => q.refs.length).length
      p.trace.push({
        stage: '现场追问重新取证',
        mode: 'rule',
        info:
          `重新查找 ${refreshed.length} 道追问，${cited} 道找到候选原文，${refreshed.length - cited} 道待补证。` +
          (pending.length > refreshed.length
            ? `本版已达 60 题上限，另有 ${pending.length - refreshed.length} 道未带入。`
            : ''),
        refs: unique(refreshed.flatMap((q) => q.refs)).slice(0, 6),
      })
    }
  }
  recordChange(previous, p, by, at)
}
type Mutation = Extract<Command, { version: number }>
async function mutate(db: DB, a: Actor, p: Project, cmd: Mutation, runtime: Runtime) {
  if (p.version !== cmd.version) throw new VivaError('项目已更新，请刷新后再操作。', 409)
  const now = Date.now()
  const roster = members(db, p.id)
  const assertMember = (uid: string) => {
    if (!roster.some((x) => x.id === uid)) throw new VivaError('成员不在此项目中。')
  }
  let effect: (() => void) | undefined
  let code, notice, savedId
  switch (cmd.op) {
    case 'edit':
      ownerOf(a, p)
      p.title = cmd.title
      p.about = cmd.about
      p.category = cmd.category
      record(p, a, '更新项目信息', p.title)
      break
    case 'archive':
      ownerOf(a, p)
      record(p, a, '归档项目', '暂时关闭访问，撤回公开摘要和邀请。')
      effect = () => archive(db, p, a)
      break
    case 'add': {
      if (cmd.replace && !p.documents.some((d) => d.id === cmd.replace))
        throw new VivaError('原材料已被移除。')
      const docs = normalizeDocs(cmd.docs, now)
      await reindex(
        p,
        [...p.documents.filter((d) => d.id !== cmd.replace), ...docs],
        a.name,
        now,
        runtime,
      )
      record(
        p,
        a,
        cmd.replace ? '替换材料' : '补充材料',
        `第 ${p.revision} 版 · ${docs.map((d) => d.name).join('、')}`,
      )
      break
    }
    case 'remove': {
      const doc = p.documents.find((d) => d.id === cmd.doc)
      if (!doc) throw new VivaError('材料未找到。')
      await reindex(
        p,
        p.documents.filter((d) => d !== doc),
        a.name,
        now,
        runtime,
      )
      record(p, a, '移除材料', doc.name)
      break
    }
    case 'review':
      await run(p, cmd.focus ?? '', runtime)
      if (cmd.live && !p.trace.some((t) => t.mode === 'model' && t.stage !== '主评委规划'))
        notice = '外部评审未获得有效引文，已保留本地分析。'
      record(
        p,
        a,
        '完成评审',
        `${p.issues.length} 条问题 · ${p.trace.filter((t) => t.mode === 'model' && t.stage !== '主评委规划').length} 位模型评委通过引用校验`,
      )
      break
    case 'challenge': {
      if (!p.documents.length) throw new VivaError('请先添加可阅读的材料。')
      const anchor = cmd.ref && locate(p.documents, cmd.ref)
      if (cmd.ref && !anchor) throw new VivaError('请选择有效的材料片段。')
      if (p.issues.length >= 60) throw new VivaError('本版最多保留 60 个问题。')
      const question = scrub(cmd.question)
      const { refs, preparation } = await prepare(p, cmd.role, question, anchor, {
        client: cmd.live ? runtime.client : undefined,
        strictModel: runtime.strictModel,
        signal: runtime.signal,
        emit: runtime.emit ?? (() => {}),
      })
      if (preparation.mode === 'fallback') notice = preparation.reason + '，已列出原文。'
      if (!refs.length) notice = '未找到匹配的原文，已记为待补证问题。'
      p.issues.unshift(teamQuestion(p, cmd.role, question, { refs, preparation }))
      record(p, a, '新增追问', question)
      break
    }
    case 'answer': {
      if (p.answers.length >= 250)
        throw new VivaError('本项目已记录 250 轮回答，请导出记录再新建项目。')
      const issue = p.issues.find((x) => x.id === cmd.issue && x.revision === p.revision)
      if (!issue) throw new VivaError('问题版本已变化，请重新选择。', 409)
      if (cmd.refs.some((r) => !locate(p.documents, r)))
        throw new VivaError('引用的材料位置已失效。')
      const f = await judgeAnswer(p, issue, cmd.body, unique(cmd.refs), cmd.amend, {
        client: runtime.client,
        strictModel: runtime.strictModel,
        signal: runtime.signal,
        emit: runtime.emit ?? (() => {}),
      })
      const proofs = f.refs
        .map((r) => locate(p.documents, r)!)
        .map((x) => ({
          file: x.file,
          label: x.label,
          excerpt: excerpt(x.text, issue.question + ' ' + cmd.body, 320),
        }))
      const question = lastQuestion(p, issue)
      p.answers.push({
        ...f,
        id: newId(),
        role: issue.role,
        by: a.id,
        name: a.name,
        at: Date.now(),
        issue: issue.id,
        issueTitle: issue.title,
        duration: cmd.duration,
        question,
        body: cmd.body,
        revisionNumber: p.revision,
        proofs,
      })
      issue.status = f.status
      if (cmd.live && f.mode === 'rule') notice = '本轮采用本地规则复核。'
      record(p, a, cmd.amend ? '提交修订' : '回答追问', issue.title)
      break
    }
    case 'invite':
      effect = () => {
        code = invite(db, p, a, now)
      }
      record(p, a, '生成邀请', '24 小时内单次使用')
      break
    case 'revoke':
      effect = () => personChange(db, p, cmd.user, a)
      record(p, a, '移除成员', roster.find((x) => x.id === cmd.user)?.name ?? '')
      break
    case 'task': {
      assertMember(cmd.owner)
      if (p.tasks.length >= 200) throw new VivaError('本项目已有 200 个任务。')
      if (cmd.issue && !p.issues.some((q) => q.id === cmd.issue))
        throw new VivaError('找不到对应问题。')
      p.tasks.unshift({
        id: newId(),
        title: cmd.title,
        owner: cmd.owner,
        state: 'todo',
        at: now,
        createdBy: a.id,
        notes: [],
        issue: cmd.issue,
        revision: p.revision,
      })
      record(p, a, '安排整改', cmd.title)
      break
    }
    case 'taskEdit': {
      const t = p.tasks.find((t) => t.id === cmd.task)
      if (!t) throw new VivaError('任务不存在。')
      if (!cmd.note && !cmd.owner && !cmd.state) throw new VivaError('请选择需要更新的内容。')
      if (cmd.owner) {
        if (t.state !== 'todo' || cmd.state) throw new VivaError('请先重新打开任务，再调整负责人。')
        assertMember(cmd.owner)
        t.owner = cmd.owner
      }
      if (cmd.state) {
        if (cmd.state === 'verify') {
          if (t.state !== 'todo') throw new VivaError('仅待办任务可以提交复核。')
          if (t.owner !== a.id) throw new VivaError('请由负责人提交复核。', 403)
          t.submitted = { by: a.id, name: a.name, at: now }
        }
        if (cmd.state === 'done' && t.state !== 'verify')
          throw new VivaError('先提交复核再确认完成。')
        if (
          cmd.state === 'done' &&
          roster.length > 1 &&
          (t.owner === a.id || t.submitted?.by === a.id)
        )
          throw new VivaError('请让另一位队友完成复核。')
        if (cmd.state === 'done')
          t.verified = { by: a.id, name: a.name, at: now, solo: roster.length === 1 }
        if (cmd.state === 'todo') {
          t.verified = undefined
          t.submitted = undefined
        }
        t.state = cmd.state
      }
      if (cmd.note) {
        if (t.notes.length >= 60) throw new VivaError('本条任务已记录 60 条讨论。')
        t.notes.push({ by: a.name, at: now, text: cmd.note })
      }
      record(
        p,
        a,
        cmd.state
          ? { todo: '重新打开', verify: '提交复核', done: '复核通过' }[cmd.state]
          : cmd.owner
            ? '调整负责人'
            : '添加讨论',
        t.title,
      )
      break
    }
    case 'share':
      effect = () => {
        savedId = publish(db, p, a, cmd.title, cmd.description, now)
        updateExhibit(db, savedId, cmd.exhibit)
      }
      record(p, a, '分享项目摘要', cmd.title)
      break
  }
  runtime.signal.throwIfAborted()
  transaction(db, () => {
    if (!p.id) throw new VivaError('项目无效。')
    // 先校验乐观锁，再一并写入邀请、成员、公开摘要等关系表。
    if (cmd.op === 'revoke') {
      effect?.()
      save(db, p, a)
    } else {
      save(db, p, a)
      effect?.()
    }
  })
  if (cmd.op === 'revoke') leavePresence(db, cmd.user, p.id)
  if (cmd.op === 'archive') leavePresence(db, '', p.id)
  return { pid: cmd.op === 'archive' ? undefined : p.id, invite: code, notice, savedId }
}

export async function execute(
  db: DB,
  token: string,
  cmd: Command,
  rt: Runtime,
): Promise<{ token: string; state: Snapshot }> {
  const now = Date.now()
  const sessionBefore = token
  let actor = identify(db, token, now)
  if (!actor) {
    if (cmd.op !== 'open') throw new VivaError('会话到期，请刷新页面。', 401)
    if (cmd.pid) throw new VivaError('会话已到期，请登录后再打开项目。', 401)
    token = guest(db, now)
    actor = identify(db, token, now)!
  }
  if ('live' in cmd && cmd.live && !rt.client)
    throw new VivaError('模型尚未启用。可以先进行本地评审。', 409)
  let pid, code, notice, savedId
  switch (cmd.op) {
    case 'open':
      pid = cmd.pid
      break
    case 'login':
    case 'register':
    case 'logout':
      token = await authenticate(db, actor, token, cmd, now)
      if (cmd.op === 'logout') leavePresence(db, actor.id)
      actor = identify(db, token, now)!
      break
    case 'rename':
      mustAccount(actor)
      db.prepare('UPDATE people SET name=? WHERE id=?').run(cmd.name, actor.id)
      actor.name = cmd.name
      break
    case 'restore':
      pid = restore(db, actor, cmd.pid, cmd.archivedVersion, now)
      notice = '已恢复项目与原成员权限。'
      break
    case 'example':
    case 'create': {
      if (cmd.op === 'example' && !cmd.fresh) {
        const existing = db
          .prepare(
            "SELECT id FROM projects WHERE author=? AND archived=0 AND json_extract(body,'$.sample')=? ORDER BY updated DESC LIMIT 1",
          )
          .get(actor.id, cmd.sample)
        if (existing) {
          pid = String(existing.id)
          break
        }
      }
      const p: Project =
        cmd.op === 'example'
          ? exampleProject(cmd.sample, actor.id, now)
          : {
              id: newId(),
              creator: actor.id,
              title: cmd.title,
              category: cmd.category || '其他项目',
              about: cmd.about,
              created: now,
              updated: now,
              version: 1,
              revision: 1,
              documents: normalizeDocs(cmd.docs, now),
              issues: [],
              answers: [],
              tasks: [],
              activity: [],
              trace: [],
            }
      if (cmd.op === 'example' && cmd.fresh) {
        const copies = db
          .prepare(
            "SELECT COUNT(*) AS n FROM projects WHERE author=? AND json_extract(body,'$.sample')=?",
          )
          .get(actor.id, cmd.sample)!
        if (Number(copies.n) > 0) p.title += ' · 练习 ' + (Number(copies.n) + 1)
      }
      validateDocs(p.documents)
      if (p.documents.length) await run(p, '', { ...rt, client: undefined })
      record(p, actor, cmd.op === 'example' ? '开启案例' : '创建项目', p.title)
      insertProject(db, p)
      pid = p.id
      break
    }
    case 'join':
      pid = join(db, actor, cmd.code, now)
      break
    case 'campus': {
      const current = actor
      savedId = transaction(db, () => performCampus(db, current, cmd.action, now))
      break
    }
    case 'star':
    case 'comment':
    case 'unshare':
    case 'removeComment': {
      const a = actor
      transaction(db, () => boardAction(db, a, cmd, now))
      break
    }
    default: {
      const project = getProject(db, actor, cmd.pid)
      const result = await mutate(db, actor, project, cmd, rt)
      pid = result.pid
      code = result.invite
      savedId = result.savedId
      notice = result.notice
    }
  }
  return {
    token,
    state: {
      ...snapshot(db, actor, pid),
      invite: code,
      notice,
      savedId,
      live: rt.live,
      aiActive: !!rt.aiActive && token === sessionBefore,
      gated: rt.gated,
      speech: !!rt.speech,
    },
  }
}
