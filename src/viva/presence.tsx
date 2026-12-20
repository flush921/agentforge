import { useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { type ActiveMembers, pulseInterval, pulseLifetime } from '@/defense/presence'
import { useProject, useViva } from './shared'

export function useTeamPresence() {
  const p = useProject()
  const {
    state: { actor },
    route,
    refresh,
  } = useViva()
  const [session, update] = useState<ActiveMembers>()
  const area = route.tab,
    pid = p.id
  useEffect(() => {
    if (actor.guest) return
    const controller = new AbortController()
    let pending = false
    let expiry: ReturnType<typeof setTimeout> | undefined
    async function check() {
      if (controller.signal.aborted || pending || document.visibilityState !== 'visible') return
      pending = true
      try {
        const response = await fetch('/api/viva', {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'content-type': 'application/json',
            'x-wenbian': '1',
            'x-wenbian-actor': actor.id,
          },
          body: JSON.stringify({ op: 'pulse', pid, area }),
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]),
        })
        if (controller.signal.aborted) return
        if (response.status === 401 || response.status === 404) {
          refresh()
          return
        }
        if (!response.ok) return
        const value: ActiveMembers = await response.json()
        if (controller.signal.aborted) return
        update(value)
        clearTimeout(expiry)
        expiry = setTimeout(() => update(undefined), pulseLifetime)
      } catch {
        // A background check must not interrupt writing or discard local drafts.
      } finally {
        pending = false
      }
    }
    const interval = setInterval(check, pulseInterval)
    document.addEventListener('visibilitychange', check)
    window.addEventListener('focus', check)
    void check()
    return () => {
      controller.abort()
      clearInterval(interval)
      clearTimeout(expiry)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('focus', check)
    }
  }, [pid, area, actor.id, actor.guest, refresh])
  return session
}

export function SyncHint() {
  const { busy, refresh } = useViva()
  return (
    <div className="sync-hint row wrap" role="status">
      <span className="flex1">团队项目有更新。同步后可查看最新记录。</span>
      <button className="link" disabled={busy} onClick={refresh}>
        <RefreshCw size={15} />
        立即同步
      </button>
    </div>
  )
}
