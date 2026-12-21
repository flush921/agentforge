import 'server-only'
import { type Actor, VivaError } from '@/defense/core'
import { type ActiveMembers, pulseLifetime, type Pulse } from '@/defense/presence'
import type { DB } from './database'

type Seen = { pid: string; id: string; area: Pulse['area']; until: number }
// In-memory only. No answers, URLs, drafts or per-user history. This intentionally
// matches our single-process SQLite deployment. A restart resets all active flags.
const sessions = new WeakMap<DB, Map<string, Seen>>()
export function pulse(
  db: DB,
  actor: Actor | undefined,
  cmd: Pulse,
  now = Date.now(),
): ActiveMembers {
  if (!actor) throw new VivaError('会话已变化，请重新打开项目。', 401)
  const roster = db
    .prepare(
      'SELECT p.version,m.uid FROM projects p JOIN members m ON m.pid=p.id WHERE p.id=? AND p.archived=0 ORDER BY m.rowid',
    )
    .all(cmd.pid)
  const me = roster.find((row) => row.uid === actor.id)
  if (!me) throw new VivaError('该项目已归档或你已不在项目中。', 404)
  const cache = sessions.get(db) ?? new Map<string, Seen>()
  sessions.set(db, cache)
  for (const [key, row] of cache) if (row.until <= now) cache.delete(key)
  while (cache.size > 4000) cache.delete(cache.keys().next().value!)
  if (!actor.guest)
    cache.set(cmd.pid + '#' + actor.id, {
      pid: cmd.pid,
      id: actor.id,
      area: cmd.area,
      until: now + pulseLifetime,
    })
  const active = roster.flatMap(({ uid }) => {
    const seen = cache.get(cmd.pid + '#' + uid)
    return seen ? [{ id: seen.id, area: seen.area }] : []
  })
  return { version: Number(me.version), active }
}
export function leavePresence(db: DB, uid: string, pid?: string) {
  const cache = sessions.get(db)
  if (!cache) return
  for (const [key, item] of cache)
    if ((!uid || item.id === uid) && (!pid || item.pid === pid)) cache.delete(key)
}
