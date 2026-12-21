import 'server-only'
import { upgradeSample } from '@/defense/panel'
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto'
import {
  VivaError,
  examples,
  newId,
  resolved,
  type Actor,
  type Person,
  type Project,
  type Post,
  type Snapshot,
  type SessionProject,
  type Summary,
  type Command,
} from '@/defense/core'
const DAY = 86400_000
export const lifetime = 30 * DAY
const digest = (s: string) => createHash('sha256').update(s).digest('hex')
export type DB = DatabaseSync
export function openDatabase(filename: string) {
  if (filename !== ':memory:') mkdirSync(path.dirname(filename), { recursive: true })
  const db = new DatabaseSync(filename)
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS people(id TEXT PRIMARY KEY, name TEXT NOT NULL, handle TEXT UNIQUE COLLATE NOCASE, secret TEXT, created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,uid TEXT NOT NULL REFERENCES people(id) ON DELETE CASCADE,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS projects(id TEXT PRIMARY KEY, author TEXT NOT NULL REFERENCES people(id), updated INTEGER NOT NULL, version INTEGER NOT NULL, body TEXT NOT NULL, archived INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS members(pid TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,uid TEXT NOT NULL REFERENCES people(id), PRIMARY KEY(pid,uid));
 CREATE INDEX IF NOT EXISTS by_user ON members(uid);
 CREATE TABLE IF NOT EXISTS invites(hash TEXT PRIMARY KEY,pid TEXT NOT NULL UNIQUE REFERENCES projects(id) ON DELETE CASCADE,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS cases(id TEXT PRIMARY KEY, uid TEXT NOT NULL REFERENCES people(id),pid TEXT UNIQUE NOT NULL REFERENCES projects(id) ON DELETE CASCADE,title TEXT NOT NULL,description TEXT NOT NULL, created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS stars(post TEXT NOT NULL,uid TEXT NOT NULL REFERENCES people(id), PRIMARY KEY(post,uid));
 CREATE TABLE IF NOT EXISTS comments(id TEXT PRIMARY KEY,post TEXT NOT NULL, uid TEXT NOT NULL REFERENCES people(id), body TEXT NOT NULL, created INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS by_post ON comments(post,created);
 `)
  return db
}
let database: DB | undefined
export function getDb() {
  return (database ??= openDatabase(
    path.resolve(process.env.WENBIAN_DB_DIR || '.wenbian', 'projects.sqlite'),
  ))
}
export function transaction<T>(db: DB, fn: () => T) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = fn()
    db.exec('COMMIT')
    return result
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}
function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 2, maxmem: 64 * 1024 * 1024 }, (e, result) =>
      e ? reject(e) : resolve(result),
    ),
  )
}
function issueSession(db: DB, id: string, now: number) {
  const token = randomBytes(32).toString('base64url')
  db.prepare('DELETE FROM sessions WHERE expires < ?').run(now)
  db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(token), id, now + lifetime)
  return token
}
export function identify(db: DB, token: string, now = Date.now()): Actor | undefined {
  if (!token) return
  const row = db
    .prepare(
      'SELECT p.id,p.name,p.handle FROM sessions s JOIN people p ON s.uid=p.id WHERE s.hash=? AND s.expires>?',
    )
    .get(digest(token), now)
  if (!row) return
  return {
    id: String(row.id),
    name: String(row.name),
    guest: !row.handle,
    handle: row.handle ? String(row.handle) : undefined,
  }
}
export function guest(db: DB, now = Date.now()) {
  const id = newId()
  db.prepare('INSERT INTO people(id,name,created) VALUES(?,?,?)').run(id, '体验访客', now)
  return issueSession(db, id, now)
}
export async function authenticate(
  db: DB,
  actor: Actor,
  old: string,
  cmd: Extract<Command, { op: 'login' | 'register' | 'logout' }>,
  now: number,
) {
  if (cmd.op === 'logout') {
    db.prepare('DELETE FROM sessions WHERE hash=?').run(digest(old))
    return guest(db, now)
  }
  if (!actor.guest) throw new VivaError('请退出当前账号后再切换。', 409)
  let id = actor.id
  let secret: string | undefined
  if (cmd.op === 'register') {
    const salt = randomBytes(16).toString('hex')
    secret = salt + ':' + (await derive(cmd.password, salt)).toString('hex')
  } else {
    const p = db.prepare('SELECT id,secret FROM people WHERE handle=?').get(cmd.handle)
    const [salt, key] = String(p?.secret ?? '').split(':')
    const actual = await derive(cmd.password, salt || 'wenbian-guest')
    if (!p || !key || !timingSafeEqual(Buffer.from(key, 'hex'), actual))
      throw new VivaError('账号或密码不匹配。', 401)
    id = String(p.id)
  }
  return transaction(db, () => {
    if (!identify(db, old, now)?.guest) throw new VivaError('会话已变化，请刷新。', 409)
    if (cmd.op === 'register') {
      if (db.prepare('SELECT id FROM people WHERE handle=?').get(cmd.handle))
        throw new VivaError('此账号已存在，请换一个账号或直接登录。', 409)
      db.prepare('UPDATE people SET handle=?,name=?,secret=? WHERE id=? AND handle IS NULL').run(
        cmd.handle,
        cmd.name,
        secret!,
        actor.id,
      )
    }
    db.prepare('DELETE FROM sessions WHERE hash=?').run(digest(old))
    return issueSession(db, id, now)
  })
}
export function mustAccount(a: Actor) {
  if (a.guest) throw new VivaError('请先注册或登录个人账号。', 403)
}
export function ownerOf(a: Actor, p: Project) {
  if (a.id !== p.creator) throw new VivaError('仅项目创建者可执行此操作。', 403)
}
export function members(db: DB, pid: string) {
  return db
    .prepare(
      'SELECT p.id,p.name FROM members m JOIN people p ON m.uid=p.id WHERE m.pid=? ORDER BY m.rowid',
    )
    .all(pid) as Person[]
}
export function getProject(db: DB, a: Actor, pid: string): Project {
  const r = db
    .prepare(
      'SELECT body FROM projects p JOIN members m ON m.pid=p.id WHERE p.id=? AND m.uid=? AND p.archived=0',
    )
    .get(pid, a.id)
  if (!r) throw new VivaError('项目不存在或尚未加入。', 404)
  return upgradeSample(JSON.parse(String(r.body)) as Project)
}
function roomForProject(db: DB, author: string) {
  const cap = db
    .prepare('SELECT count(*) AS n FROM projects WHERE author=? AND archived=0')
    .get(author)!
  if (Number(cap.n) >= 40) throw new VivaError('最多保留 40 个使用中的项目。请先整理项目。')
}
export function insertProject(db: DB, p: Project) {
  transaction(db, () => {
    roomForProject(db, p.creator)
    db.prepare('INSERT INTO projects(id,author,updated,version,body) VALUES(?,?,?,?,?)').run(
      p.id,
      p.creator,
      p.updated,
      p.version,
      JSON.stringify(p),
    )
    db.prepare('INSERT INTO members VALUES(?,?)').run(p.id, p.creator)
  })
}
export function save(db: DB, p: Project, actor: Actor, now = Date.now()) {
  const old = p.version++
  p.updated = now
  const result = db
    .prepare(
      'UPDATE projects SET body=?,version=?,updated=? WHERE id=? AND version=? AND archived=0 AND EXISTS(SELECT 1 FROM members WHERE pid=? AND uid=?)',
    )
    .run(JSON.stringify(p), p.version, now, p.id, old, p.id, actor.id)
  if (!result.changes)
    throw new VivaError('项目已被队友更新。请刷新后再提交，本次内容没有覆盖队友的修改。', 409)
}
export function invite(db: DB, p: Project, a: Actor, now: number) {
  ownerOf(a, p)
  mustAccount(a)
  const code = randomBytes(6).toString('hex').toUpperCase()
  db.prepare('INSERT OR REPLACE INTO invites VALUES(?,?,?)').run(digest(code), p.id, now + DAY)
  return code
}
export function join(db: DB, a: Actor, code: string, now: number) {
  mustAccount(a)
  return transaction(db, () => {
    const r = db
      .prepare(
        'SELECT i.pid FROM invites i JOIN projects p ON p.id=i.pid WHERE hash=? AND expires>? AND p.archived=0',
      )
      .get(digest(code), now)
    if (!r) throw new VivaError('邀请码无效、已使用或已过期。')
    const pid = String(r.pid)
    const list = members(db, pid)
    if (list.some((x) => x.id === a.id)) throw new VivaError('你已经在该项目中。')
    if (list.length >= 12) throw new VivaError('该项目已满员。')
    db.prepare('INSERT INTO members VALUES(?,?)').run(pid, a.id)
    db.prepare('DELETE FROM invites WHERE pid=?').run(pid)
    const p = getProject(db, a, pid)
    p.activity.unshift({ event: '加入项目', by: a.name, at: now, detail: '通过一次性邀请码加入' })
    save(db, p, a, now)
    return pid
  })
}
export function personChange(db: DB, p: Project, user: string, a: Actor) {
  ownerOf(a, p)
  if (user === a.id) throw new VivaError('不能移除项目创建者。')
  const result = db.prepare('DELETE FROM members WHERE uid=? AND pid=?').run(user, p.id)
  if (!result.changes) throw new VivaError('找不到该成员。')
  db.prepare('DELETE FROM invites WHERE pid=?').run(p.id)
  for (const t of p.tasks)
    if (t.owner === user) {
      t.owner = a.id
      if (t.state === 'verify') {
        t.state = 'todo'
        t.submitted = undefined
      }
    }
}
function cleanPost(db: DB, id: string) {
  db.prepare('DELETE FROM cases WHERE id=?').run(id)
  db.prepare('DELETE FROM comments WHERE post=?').run(id)
  db.prepare('DELETE FROM stars WHERE post=?').run(id)
}
export function archive(db: DB, p: Project, a: Actor) {
  ownerOf(a, p)
  const post = db.prepare('SELECT id FROM cases WHERE pid=?').get(p.id)
  if (post) cleanPost(db, String(post.id))
  db.prepare('DELETE FROM invites WHERE pid=?').run(p.id)
  db.prepare('UPDATE projects SET archived=1 WHERE id=?').run(p.id)
}
export function restore(db: DB, actor: Actor, id: string, version: number, now: number) {
  return transaction(db, () => {
    roomForProject(db, actor.id)
    const row = db
      .prepare(
        'UPDATE projects SET archived=0 WHERE author=? AND id=? AND archived=1 AND version=?',
      )
      .run(actor.id, id, version)
    if (!row.changes) throw new VivaError('未找到你创建的这份归档，请刷新列表。', 404)
    const p = getProject(db, actor, id)
    p.activity.unshift({
      at: now,
      by: actor.name,
      event: '恢复项目',
      detail: '恢复原有成员权限，公开摘要保持撤回。',
    })
    p.activity = p.activity.slice(0, 150)
    save(db, p, actor, now)
    return id
  })
}
export function publish(db: DB, p: Project, a: Actor, title: string, text: string, now: number) {
  mustAccount(a)
  ownerOf(a, p)
  db.prepare(
    `INSERT INTO cases(id,pid,uid,title,description,created) VALUES(?,?,?,?,?,?)
 ON CONFLICT(pid) DO UPDATE SET title=excluded.title,description=excluded.description,created=excluded.created`,
  ).run(newId(), p.id, a.id, title, text, now)
}
export function boardAction(
  db: DB,
  a: Actor,
  cmd: Extract<Command, { op: 'comment' | 'star' | 'unshare' | 'removeComment' }>,
  now: number,
) {
  if (cmd.op === 'removeComment') {
    if (!db.prepare('DELETE FROM comments WHERE id=? AND uid=?').run(cmd.comment, a.id).changes)
      throw new VivaError('仅可删除自己的留言。', 403)
    return
  }
  const row = db.prepare('SELECT uid FROM cases WHERE id=?').get(cmd.post)
  if (cmd.op === 'unshare') {
    if (row?.uid !== a.id) throw new VivaError('仅作者可撤回。', 403)
    cleanPost(db, cmd.post)
    return
  }
  if (!row && !examples.some((x) => x.id === cmd.post)) throw new VivaError('案例已下架。', 404)
  if (cmd.op === 'comment') {
    mustAccount(a)
    db.prepare('INSERT INTO comments VALUES(?,?,?,?,?)').run(newId(), cmd.post, a.id, cmd.body, now)
  } else {
    if (!db.prepare('DELETE FROM stars WHERE post=? AND uid=?').run(cmd.post, a.id).changes)
      db.prepare('INSERT INTO stars VALUES(?,?)').run(cmd.post, a.id)
  }
}
export function board(db: DB, a: Actor): Post[] {
  const base = examples.map((x) => ({
    id: x.id,
    title: x.title,
    description: x.description,
    author: '问辩案例库',
    mine: false,
    at: 0,
    example: x.id,
  }))
  const shared = db
    .prepare(
      'SELECT c.id,c.title,c.description,p.name AS author,c.uid,c.created AS at FROM cases c JOIN people p ON p.id=c.uid ORDER BY c.created DESC LIMIT 100',
    )
    .all()
    .map((r) => ({
      id: String(r.id),
      title: String(r.title),
      description: String(r.description),
      author: String(r.author),
      mine: r.uid === a.id,
      at: Number(r.at),
    }))
  const comments = db.prepare(
    'SELECT c.id,c.body,p.name,c.created AS at,c.uid FROM comments c JOIN people p ON p.id=c.uid WHERE post=? ORDER BY c.created DESC LIMIT 50',
  )
  const stars = db.prepare(
    'SELECT count(*) AS n,MAX(CASE WHEN uid=? THEN 1 ELSE 0 END) AS mine FROM stars WHERE post=?',
  )
  return [...base, ...shared].map((item) => {
    const r = stars.get(a.id, item.id)!
    return {
      ...item,
      stars: Number(r.n),
      saved: !!r.mine,
      comments: comments.all(item.id).map((c) => ({
        id: String(c.id),
        text: String(c.body),
        name: String(c.name),
        at: Number(c.at),
        mine: c.uid === a.id,
      })),
    }
  })
}
export function snapshot(
  db: DB,
  a: Actor,
  pid?: string,
): Pick<Snapshot, 'projects' | 'recent' | 'project' | 'posts' | 'actor' | 'archived'> {
  const projects: Summary[] = []
  const archived = db
    .prepare(
      "SELECT p.id,p.updated AS at,p.version,json_extract(p.body,'$.title') AS title,(SELECT COUNT(*) FROM members WHERE pid=p.id) AS members FROM projects p WHERE p.author=? AND p.archived=1 ORDER BY p.updated DESC",
    )
    .all(a.id) as NonNullable<Snapshot['archived']>
  let project: SessionProject | undefined
  const recent: Snapshot['recent'] = []
  const list = db
    .prepare(
      'SELECT body FROM projects p JOIN members m ON p.id=m.pid WHERE m.uid=? AND archived=0 ORDER BY p.updated DESC',
    )
    .iterate(a.id)
  for (const record of list) {
    const p = upgradeSample(JSON.parse(String(record.body)) as Project)
    const roster = members(db, p.id)
    if (p.id === pid) project = { ...p, members: roster }
    projects.push({
      id: p.id,
      title: p.title,
      about: p.about,
      category: p.category,
      updated: p.updated,
      sample: p.sample,
      creator: p.creator,
      members: roster,
      docs: p.documents.length,
      count: p.issues.length,
      solved: p.issues.filter(resolved).length,
      todos: p.tasks.filter((t) => t.state !== 'done').length,
      turns: p.answers.length,
      lastRun: p.lastRun,
    })
    for (const answer of p.answers) {
      if (answer.by !== a.id) continue
      const {
        id,
        role,
        issueTitle,
        question,
        issue,
        by,
        name,
        at,
        duration,
        revisionNumber,
        status,
        mode,
      } = answer
      recent.push({
        id,
        role,
        issueTitle,
        question,
        issue,
        by,
        name,
        at,
        duration,
        revisionNumber,
        status,
        mode,
        project: p.id,
        projectTitle: p.title,
      })
    }
  }
  if (pid && !project) throw new VivaError('找不到这个项目，请确认当前账号已加入。', 404)
  return {
    projects,
    archived,
    project,
    posts: board(db, a),
    actor: a,
    recent: recent.sort((a, b) => b.at - a.at),
  }
}
