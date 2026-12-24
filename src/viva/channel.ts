import { useState, useEffect, useRef, useCallback } from 'react'
import { VivaError } from '@/defense/core'
import { useViva } from './shared'

// Extra classrooms and rehearsals are fetched only while their page is in use.
// Cancellation, actor binding and CSRF follow the main project protocol.
export async function callChannel<T>(
  actor: string,
  body: object,
  signal: AbortSignal,
  code?: string,
): Promise<T> {
  const r = await fetch('/api/viva', {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'content-type': 'application/json',
      'x-wenbian': '1',
      'x-wenbian-actor': actor,
      ...(code ? { 'x-access-code': code } : {}),
    },
    body: JSON.stringify(body),
    signal,
  })
  const result = await r.json()
  if (result.error) throw new VivaError(result.error.message, result.error.status)
  if (!r.ok || !result.data) throw new VivaError('未收到完整结果。请刷新检查。')
  return result.data
}

export function useChannel<T>(initial: object) {
  const {
    state: { actor },
    notify,
    refresh: refreshSession,
  } = useViva()
  const [value, set] = useState<T>()
  const [busy, wait] = useState(false)
  const [error, fail] = useState('')
  const current = useRef<AbortController | null>(null)
  const initialBody = JSON.stringify(initial)
  const send = useCallback(
    async (body: object, code?: string, silent = false) => {
      if (current.current || !actor.id) return
      const c = new AbortController()
      current.current = c
      if (!silent) wait(true)
      const timer = window.setTimeout(() => c.abort('timeout'), 90000)
      try {
        const next = await callChannel<T>(actor.id, body, c.signal, code)
        if (c.signal.aborted) return
        set(next)
        fail('')
        return next
      } catch (e) {
        if (c.signal.aborted && c.signal.reason !== 'timeout') return
        const msg = e instanceof VivaError ? e.message : '服务暂时没有响应，请稍后刷新检查。'
        if (e instanceof VivaError && e.status === 403 && /授权已过期/.test(msg)) refreshSession()
        fail(msg)
        if (!silent) notify(msg, true)
      } finally {
        clearTimeout(timer)
        if (current.current === c) {
          current.current = null
          if (!silent) wait(false)
        }
      }
    },
    [actor.id, notify, refreshSession],
  )
  const refresh = useCallback(
    (silent = false) => send(JSON.parse(initialBody), undefined, silent),
    [send, initialBody],
  )
  useEffect(() => {
    let active = true
    queueMicrotask(() => {
      if (active) void refresh()
    })
    return () => {
      active = false
      current.current?.abort()
      current.current = null
    }
  }, [refresh])
  return { value, busy, error, refresh, send, set, cancel: () => current.current?.abort('cancel') }
}
