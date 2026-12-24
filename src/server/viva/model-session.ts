import 'server-only'
import { createHash, createHmac } from 'node:crypto'
import type { DB } from './database'
import type { Env } from '../env-schema'

const ttl = 12 * 60 * 60 * 1000
const sessionId = (token: string) => createHash('sha256').update(token).digest('hex')

// The browser keeps just the original HttpOnly session. Rotate the deployment
// code to invalidate all grants, or revoke a single session without signing out.
function scope(env: Env, token: string) {
  return createHmac('sha256', env.ACCESS_CODE ?? '')
    .update('wenbian/model-access/v1\0')
    .update(token)
    .digest('hex')
}
export function setModelSession(
  db: DB,
  token: string,
  env: Env,
  enabled: boolean,
  now = Date.now(),
) {
  const key = sessionId(token)
  if (!enabled) {
    db.prepare('DELETE FROM model_sessions WHERE session = ?').run(key)
    return
  }
  db.prepare('INSERT OR REPLACE INTO model_sessions(session,scope,expires) VALUES(?,?,?)').run(
    key,
    scope(env, token),
    now + ttl,
  )
}
export function hasModelSession(db: DB, token: string, env?: Env, now = Date.now()) {
  if (!token || !env?.ACCESS_CODE || env.LLM_MODE !== 'live') return false
  return !!db
    .prepare('SELECT 1 FROM model_sessions WHERE session=? AND scope=? AND expires>?')
    .get(sessionId(token), scope(env, token), now)
}
