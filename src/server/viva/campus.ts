import 'server-only'
import type { DatabaseSync as DB } from 'node:sqlite'
import { examples, newId, VivaError, type Post, type Actor, type Command } from '@/defense/core'
import type {
  CampusAction,
  NotebookEntry,
  Campus,
  Exhibit,
  NoteSource,
  Board,
  CardProfile,
  Critique,
  Practice,
} from '@/defense/campus'
import { exercises, exhibitions, prompts } from '@/defense/workshop'

// Only public case ids cross the boundary into posts. Neither private project ids
// nor notes are ever used to construct an author's public profile.
export function initializeCampus(db: DB) {
  db.exec(`
 CREATE TABLE IF NOT EXISTS showcases (
  post TEXT PRIMARY KEY REFERENCES cases(id) ON DELETE CASCADE, extra TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS threads (
  id TEXT PRIMARY KEY, uid TEXT NOT NULL REFERENCES people(id), board TEXT NOT NULL,
  title TEXT NOT NULL, body TEXT NOT NULL, tags TEXT NOT NULL, work TEXT,
  accepted TEXT REFERENCES comments(id) ON DELETE SET NULL, created INTEGER NOT NULL, stamp INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS thread_order ON threads(created DESC);
 CREATE TABLE IF NOT EXISTS practice_topics (
  post TEXT PRIMARY KEY REFERENCES threads(id) ON DELETE CASCADE, question TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS replies (
  id TEXT PRIMARY KEY REFERENCES comments(id) ON DELETE CASCADE,
  parent TEXT NOT NULL REFERENCES comments(id) ON DELETE CASCADE);
 CREATE TABLE IF NOT EXISTS likes (
  post TEXT NOT NULL,uid TEXT NOT NULL REFERENCES people(id),created INTEGER NOT NULL, PRIMARY KEY(post,uid));
 CREATE TABLE IF NOT EXISTS following (
  uid TEXT NOT NULL REFERENCES people(id),other TEXT NOT NULL REFERENCES people(id),created INTEGER NOT NULL, PRIMARY KEY(uid,other));
 CREATE INDEX IF NOT EXISTS following_to ON following(other,created);
 CREATE TABLE IF NOT EXISTS public_profiles (
  uid TEXT PRIMARY KEY REFERENCES people(id),info TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS mailbox (
  uid TEXT PRIMARY KEY REFERENCES people(id),seen INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS critiques (
  post TEXT NOT NULL,uid TEXT NOT NULL REFERENCES people(id),scores TEXT NOT NULL,
  strength TEXT NOT NULL,advice TEXT NOT NULL,created INTEGER NOT NULL,PRIMARY KEY(post,uid));
 CREATE TABLE IF NOT EXISTS notebook (
  id TEXT PRIMARY KEY,uid TEXT NOT NULL REFERENCES people(id),created INTEGER NOT NULL,stamp INTEGER NOT NULL,
  pinned INTEGER NOT NULL DEFAULT 0, trash INTEGER NOT NULL DEFAULT 0, payload TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS notes_by_user ON notebook(uid,stamp DESC);
 CREATE TABLE IF NOT EXISTS queue_cards (
  uid TEXT NOT NULL REFERENCES people(id),question TEXT NOT NULL,created INTEGER NOT NULL,PRIMARY KEY(uid,question));
 CREATE TABLE IF NOT EXISTS rehearsals (
  id TEXT PRIMARY KEY,uid TEXT NOT NULL REFERENCES people(id),question TEXT NOT NULL,
  body TEXT NOT NULL,duration INTEGER NOT NULL,result TEXT NOT NULL,created INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS rehearsal_history ON rehearsals(uid,created DESC);
 `)
}
const isCase = (id: string) => examples.some((x) => x.id === id)
const isQuestion = (id: string) => exercises.some((x) => x.id === id)
function existsWork(db: DB, id: string, owner?: string) {
  if (isCase(id)) return true
  const item = db.prepare('SELECT uid FROM cases WHERE id=?').get(id)
  return !!item && (!owner || item.uid === owner)
}
function existsPost(db: DB, id: string) {
  return (
    prompts.some((x) => x.id === id) ||
    existsWork(db, id) ||
    !!db.prepare('SELECT id FROM threads WHERE id=?').get(id)
  )
}
function checkSource(db: DB, uid: string, s?: NoteSource) {
  if (!s) return
  if (s.type === 'note') {
    if (!db.prepare('SELECT id FROM notebook WHERE uid=? AND id=? AND trash=0').get(uid, s.note))
      throw new VivaError('原笔记已移除，请解除关联再保存。', 404)
    return
  }
  const ok =
    s.type === 'post'
      ? existsPost(db, s.post)
      : s.type === 'exercise'
        ? isQuestion(s.question)
        : !!db
            .prepare(
              'SELECT 1 FROM members m JOIN projects p ON p.id=m.pid WHERE m.uid=? AND m.pid=? AND p.archived=0',
            )
            .get(uid, s.project)
  if (!ok) throw new VivaError('关联来源已撤回或不可访问，请解除关联再保存。', 404)
}
export function removePublic(db: DB, post: string) {
  db.prepare('UPDATE threads SET work=NULL WHERE work=?').run(post)
  db.prepare('DELETE FROM threads WHERE id=?').run(post)
  db.prepare('DELETE FROM cases WHERE id=?').run(post)
  for (const table of ['comments', 'stars', 'likes', 'critiques']) {
    db.prepare('DELETE FROM ' + table + ' WHERE post=?').run(post)
  }
}
export function updateExhibit(db: DB, post: string, info?: Exhibit) {
  if (info)
    db.prepare(
      'INSERT INTO showcases VALUES(?,?) ON CONFLICT(post) DO UPDATE SET extra=excluded.extra',
    ).run(post, JSON.stringify(info))
}
function account(a: Actor) {
  if (a.guest) throw new VivaError('请先登录或注册再参与公开互动。', 403)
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
  if (cmd.op === 'unshare') {
    const own = db
      .prepare('SELECT uid FROM cases WHERE id=? UNION ALL SELECT uid FROM threads WHERE id=?')
      .get(cmd.post, cmd.post)
    if (own?.uid !== a.id) throw new VivaError('仅作者可撤回。', 403)
    removePublic(db, cmd.post)
    return
  }
  if (!existsPost(db, cmd.post)) throw new VivaError('内容已撤回。', 404)
  if (cmd.op === 'comment') {
    account(a)
    if (
      cmd.parent &&
      !db.prepare('SELECT id FROM comments WHERE id=? AND post=?').get(cmd.parent, cmd.post)
    )
      throw new VivaError('要回复的留言已不存在。', 404)
    const id = newId()
    db.prepare('INSERT INTO comments VALUES(?,?,?,?,?)').run(id, cmd.post, a.id, cmd.body, now)
    if (cmd.parent) db.prepare('INSERT INTO replies VALUES(?,?)').run(id, cmd.parent)
  } else if (!db.prepare('DELETE FROM stars WHERE post=? AND uid=?').run(cmd.post, a.id).changes)
    db.prepare('INSERT INTO stars VALUES(?,?)').run(cmd.post, a.id)
}
function changed() {
  return new VivaError('内容已更新，请刷新后重试。', 409)
}
export function performCampus(
  db: DB,
  a: Actor,
  cmd: CampusAction,
  now: number,
): string | undefined {
  const uid = a.id
  switch (cmd.kind) {
    case 'note': {
      const { id, stamp, title, body, book, tags, color, source } = cmd
      checkSource(db, uid, source)
      const payload = JSON.stringify({ title, body, book, tags, color, source })
      if (id) {
        if (
          !db
            .prepare(
              'UPDATE notebook SET payload=?,stamp=MAX(stamp+1,?) WHERE id=? AND uid=? AND stamp=? AND trash=0',
            )
            .run(payload, now, id, uid, stamp ?? -1).changes
        )
          throw changed()
        return id
      }
      const key = newId()
      db.prepare('INSERT INTO notebook(id,uid,created,stamp,payload) VALUES(?,?,?,?,?)').run(
        key,
        uid,
        now,
        now,
        payload,
      )
      return key
    }
    case 'organize': {
      const { id, stamp, action } = cmd
      if (action === 'erase') {
        if (
          !db
            .prepare('DELETE FROM notebook WHERE id=? AND uid=? AND stamp=? AND trash=1')
            .run(id, uid, stamp).changes
        )
          throw new VivaError('请先将这篇笔记移入回收站。', 409)
        return
      }
      const update =
        action === 'pin' ? 'pinned=1-pinned' : action === 'trash' ? 'trash=1,pinned=0' : 'trash=0'
      if (
        !db
          .prepare(
            'UPDATE notebook SET ' +
              update +
              ',stamp=MAX(stamp+1,?) WHERE id=? AND uid=? AND stamp=? AND trash=?',
          )
          .run(now, id, uid, stamp, Number(action === 'restore')).changes
      )
        throw changed()
      return id
    }
    case 'bookmark': {
      if (!isQuestion(cmd.question)) throw new VivaError('练习题不存在。', 404)
      if (
        !db.prepare('DELETE FROM queue_cards WHERE question=? AND uid=?').run(cmd.question, uid)
          .changes
      )
        db.prepare('INSERT INTO queue_cards VALUES(?,?,?)').run(uid, cmd.question, now)
      return
    }
    case 'practice': {
      if (!isQuestion(cmd.question)) throw new VivaError('练习题不存在。', 404)
      const id = newId()
      db.prepare('INSERT INTO rehearsals VALUES(?,?,?,?,?,?,?)').run(
        id,
        uid,
        cmd.question,
        cmd.body,
        cmd.duration,
        cmd.result,
        now,
      )
      return id
    }
    case 'erasePractice': {
      if (!db.prepare('DELETE FROM rehearsals WHERE id=? AND uid=?').run(cmd.id, uid).changes)
        throw new VivaError('未找到自己的练习记录。', 404)
      return
    }
    case 'read': {
      db.prepare(
        'INSERT INTO mailbox VALUES(?,?) ON CONFLICT(uid) DO UPDATE SET seen=excluded.seen',
      ).run(uid, now)
      return
    }
  }
  account(a)
  switch (cmd.kind) {
    case 'post': {
      if (cmd.work && !existsWork(db, cmd.work, uid))
        throw new VivaError('请选择自己的公开作品或精选案例。', 403)
      const { id, title, body, tags, board, work, stamp, question } = cmd
      if (question && (board !== 'defense' || !isQuestion(question)))
        throw new VivaError('请在答辩互助区选择有效的练习题。')
      const linkQuestion = (post: string) => {
        if (question)
          db.prepare(
            'INSERT INTO practice_topics VALUES(?,?) ON CONFLICT(post) DO UPDATE SET question=excluded.question',
          ).run(post, question)
        else db.prepare('DELETE FROM practice_topics WHERE post=?').run(post)
      }
      if (id) {
        if (
          !db
            .prepare(
              `UPDATE threads SET board=?,title=?,body=?,tags=?,work=?,stamp=MAX(stamp+1,?),
     accepted=CASE WHEN board=? THEN accepted ELSE NULL END WHERE id=? AND uid=? AND stamp=?`,
            )
            .run(
              board,
              title,
              body,
              JSON.stringify(tags),
              work ?? null,
              now,
              board,
              id,
              uid,
              stamp ?? -1,
            ).changes
        )
          throw changed()
        linkQuestion(id)
        return id
      }
      const key = newId()
      db.prepare(
        'INSERT INTO threads(id,uid,board,title,body,tags,work,created,stamp) VALUES(?,?,?,?,?,?,?,?,?)',
      ).run(key, uid, board, title, body, JSON.stringify(tags), work ?? null, now, now)
      linkQuestion(key)
      return key
    }
    case 'like': {
      if (!existsPost(db, cmd.post)) throw new VivaError('这篇内容已撤回。', 404)
      if (!db.prepare('DELETE FROM likes WHERE post=? AND uid=?').run(cmd.post, uid).changes)
        db.prepare('INSERT INTO likes VALUES(?,?,?)').run(cmd.post, uid, now)
      return
    }
    case 'follow': {
      if (cmd.person === uid) throw new VivaError('不能关注自己。')
      if (
        !db.prepare('DELETE FROM following WHERE uid=? AND other=?').run(uid, cmd.person).changes
      ) {
        if (
          !db
            .prepare(
              `SELECT p.id FROM people p WHERE p.id=? AND p.handle IS NOT NULL AND (
      EXISTS(SELECT 1 FROM threads WHERE uid=p.id) OR EXISTS(SELECT 1 FROM cases WHERE uid=p.id)
      OR EXISTS(SELECT 1 FROM public_profiles WHERE uid=p.id) OR EXISTS(SELECT 1 FROM comments WHERE uid=p.id)
      OR EXISTS(SELECT 1 FROM critiques WHERE uid=p.id) OR EXISTS(SELECT 1 FROM following WHERE other=? AND uid=p.id))`,
            )
            .get(cmd.person, uid)
        )
          throw new VivaError('暂时找不到这位同学的公开主页。', 404)
        db.prepare('INSERT INTO following VALUES(?,?,?)').run(uid, cmd.person, now)
      }
      return
    }
    case 'resolve': {
      const row = db.prepare('SELECT uid,board FROM threads WHERE id=?').get(cmd.post)
      if (row?.uid !== uid || row.board !== 'defense')
        throw new VivaError('只有答辩互助的楼主可以采纳回答。', 403)
      if (
        cmd.comment &&
        !db
          .prepare('SELECT 1 FROM comments WHERE id=? AND post=? AND uid<>?')
          .get(cmd.comment, cmd.post, uid)
      )
        throw new VivaError('请从本帖中选择其他人的回答。')
      db.prepare('UPDATE threads SET accepted=?,stamp=MAX(stamp+1,?) WHERE id=?').run(
        cmd.comment ?? null,
        now,
        cmd.post,
      )
      return
    }
    case 'profile': {
      const { bio, tags, color, available } = cmd
      db.prepare(
        'INSERT INTO public_profiles VALUES(?,?) ON CONFLICT(uid) DO UPDATE SET info=excluded.info',
      ).run(uid, JSON.stringify({ bio, tags, color, available }))
      return uid
    }
    case 'rating': {
      if (!existsWork(db, cmd.post)) throw new VivaError('这件作品暂未公开。', 404)
      if (db.prepare('SELECT 1 FROM cases WHERE id=? AND uid=?').get(cmd.post, uid))
        throw new VivaError('不能评价自己发布的作品。', 403)
      db.prepare(
        `INSERT INTO critiques VALUES(?,?,?,?,?,?) ON CONFLICT(post,uid) DO UPDATE SET scores=excluded.scores,
    strength=excluded.strength,advice=excluded.advice,created=excluded.created`,
      ).run(cmd.post, uid, JSON.stringify(cmd.values), cmd.strength, cmd.advice, now)
      return cmd.post
    }
    case 'withdraw': {
      if (!db.prepare('DELETE FROM critiques WHERE post=? AND uid=?').run(cmd.post, uid).changes)
        throw new VivaError('找不到你的评价。', 404)
      return
    }
  }
}

type Entry = Omit<Post, 'stars' | 'saved' | 'likes' | 'liked' | 'comments'>
export function board(db: DB, a: Actor): Post[] {
  const curated: Entry[] = examples.map((x) => ({
    id: x.id,
    example: x.id,
    title: x.title,
    description: exhibitions[x.id].lead,
    author: '问辩案例库',
    mine: false,
    at: 0,
    board: 'work',
    tags: exhibitions[x.id].tags,
    exhibit: exhibitions[x.id],
  }))
  const topics: Entry[] = prompts.map((x) => ({ ...x, author: '问辩编辑部', mine: false, at: 0 }))
  const shared: Entry[] = db
    .prepare(
      `SELECT c.*,p.name,s.extra FROM cases c JOIN people p ON c.uid=p.id
   LEFT JOIN showcases s ON c.id=s.post ORDER BY c.created DESC`,
    )
    .all()
    .map((r) => {
      const exhibit = r.extra ? (JSON.parse(String(r.extra)) as Exhibit) : undefined
      return {
        id: String(r.id),
        uid: String(r.uid),
        title: String(r.title),
        description: String(r.description),
        author: String(r.name),
        mine: r.uid === a.id,
        ownProject: r.uid === a.id ? String(r.pid) : undefined,
        at: Number(r.created),
        board: 'work',
        tags: exhibit?.tags ?? [],
        exhibit,
      }
    })
  const threads: Entry[] = db
    .prepare(
      'SELECT t.*,p.name,q.question FROM threads t JOIN people p ON p.id=t.uid LEFT JOIN practice_topics q ON q.post=t.id ORDER BY t.created DESC',
    )
    .all()
    .map((r) => ({
      id: String(r.id),
      uid: String(r.uid),
      author: String(r.name),
      title: String(r.title),
      description: String(r.body),
      mine: r.uid === a.id,
      at: Number(r.created),
      edited: Number(r.stamp),
      board: r.board as Board,
      tags: JSON.parse(String(r.tags)),
      work: r.work ? String(r.work) : undefined,
      question: r.question ? String(r.question) : undefined,
      accepted: r.accepted ? String(r.accepted) : undefined,
    }))
  const entries = [...curated, ...shared, ...threads, ...topics].map<Post>((p) => ({
    ...p,
    stars: 0,
    saved: false,
    likes: 0,
    liked: false,
    comments: [],
  }))
  const byId = new Map(entries.map((p) => [p.id, p]))
  for (const table of ['stars', 'likes'] as const) {
    for (const r of db
      .prepare('SELECT post,count(*) AS n,MAX(uid=?) AS mine FROM ' + table + ' GROUP BY post')
      .iterate(a.id)) {
      const entry = byId.get(String(r.post))
      if (entry) {
        entry[table] = Number(r.n)
        entry[table === 'likes' ? 'liked' : 'saved'] = !!r.mine
      }
    }
  }
  for (const c of db
    .prepare(
      `SELECT c.*,p.name,r.parent FROM comments c JOIN people p ON p.id=c.uid LEFT JOIN replies r ON r.id=c.id ORDER BY c.created DESC`,
    )
    .iterate()) {
    byId.get(String(c.post))?.comments.push({
      id: String(c.id),
      uid: String(c.uid),
      name: String(c.name),
      text: String(c.body),
      at: Number(c.created),
      mine: c.uid === a.id,
      parent: c.parent ? String(c.parent) : undefined,
    })
  }
  return entries
}
export function campusSnapshot(db: DB, a: Actor): Campus {
  const uid = a.id
  const notes: NotebookEntry[] = db
    .prepare(
      'SELECT id,stamp,payload,pinned,trash,created FROM notebook WHERE uid=? ORDER BY pinned DESC,stamp DESC',
    )
    .all(uid)
    .map((r) => ({
      ...JSON.parse(String(r.payload)),
      id: String(r.id),
      stamp: Number(r.stamp),
      created: Number(r.created),
      pinned: !!r.pinned,
      trash: !!r.trash,
    }))
  const practice = db
    .prepare(
      'SELECT id,question,body,duration,result,created AS at FROM rehearsals WHERE uid=? ORDER BY created DESC LIMIT 200',
    )
    .all(uid) as Practice[]
  const bookmarks = db
    .prepare('SELECT question FROM queue_cards WHERE uid=? ORDER BY created DESC')
    .all(uid)
    .map((r) => String(r.question))
  const profiles: CardProfile[] = db
    .prepare(
      `WITH visible(uid) AS (
 SELECT uid FROM public_profiles UNION SELECT uid FROM cases UNION SELECT uid FROM threads UNION SELECT uid FROM comments
 UNION SELECT uid FROM critiques UNION SELECT other FROM following WHERE uid=? UNION SELECT uid FROM following WHERE other=? UNION SELECT ?)
 SELECT p.id,p.name,pr.info,COUNT(f.uid) AS fans,MAX(f.uid=?) AS following FROM visible v JOIN people p ON p.id=v.uid
 LEFT JOIN public_profiles pr ON pr.uid=p.id LEFT JOIN following f ON f.other=p.id
 WHERE p.handle IS NOT NULL GROUP BY p.id ORDER BY fans DESC,p.name`,
    )
    .all(uid, uid, uid, uid)
    .map((r) => ({
      ...(r.info
        ? JSON.parse(String(r.info))
        : { bio: '', tags: [], color: 'jade', available: false }),
      id: String(r.id),
      name: String(r.name),
      fans: Number(r.fans),
      following: !!r.following,
    }))
  const ratings: Critique[] = db
    .prepare(
      `SELECT c.*,p.name FROM critiques c JOIN people p ON p.id=c.uid ORDER BY c.created DESC`,
    )
    .all()
    .map((r) => ({
      post: String(r.post),
      uid: String(r.uid),
      name: String(r.name),
      values: JSON.parse(String(r.scores)),
      at: Number(r.created),
      strength: String(r.strength),
      advice: String(r.advice),
    }))
  const alerts = db
    .prepare(
      `WITH mine AS (SELECT id FROM threads WHERE uid=? UNION SELECT id FROM cases WHERE uid=?),
 notices AS (
 SELECT 'comment' AS kind,c.post,c.uid,c.created AS at FROM comments c JOIN mine m ON m.id=c.post
 WHERE NOT EXISTS(SELECT 1 FROM replies r JOIN comments parent ON parent.id=r.parent WHERE r.id=c.id AND parent.uid=?)
 UNION ALL SELECT 'reply',c.post,c.uid,c.created FROM replies r JOIN comments c ON r.id=c.id JOIN comments p ON p.id=r.parent WHERE p.uid=?
 UNION ALL SELECT 'like',l.post,l.uid,l.created FROM likes l JOIN mine m ON m.id=l.post
 UNION ALL SELECT 'rating',c.post,c.uid,c.created FROM critiques c JOIN mine m ON m.id=c.post
 UNION ALL SELECT 'follow',NULL,uid,created FROM following WHERE other=?
 UNION ALL SELECT 'resolve',t.id,t.uid,t.stamp FROM threads t JOIN comments c ON c.id=t.accepted WHERE c.uid=?)
 SELECT n.*,p.name AS who FROM notices n JOIN people p ON n.uid=p.id WHERE n.uid<>? ORDER BY n.at DESC LIMIT 100`,
    )
    .all(uid, uid, uid, uid, uid, uid, uid) as Campus['alerts']
  const seen = Number(db.prepare('SELECT seen FROM mailbox WHERE uid=?').get(uid)?.seen ?? 0)
  return { practice, bookmarks, profiles, ratings, alerts, seen, notes }
}
