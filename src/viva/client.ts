import {
  VivaError,
  type Intent,
  type StageEvent,
  type Snapshot,
  type Command,
} from '@/defense/core'

// 项目写入在这里统一带上读取时的版本。切换页面或账号不能让旧请求写进另一个项目。
import { emptyCampus } from '@/defense/campus'
type Editing = Extract<Command, { version: number }>['op']
const edits: Record<Editing, true> = {
  add: true,
  remove: true,
  review: true,
  challenge: true,
  answer: true,
  invite: true,
  revoke: true,
  task: true,
  taskEdit: true,
  share: true,
  edit: true,
  archive: true,
}
export async function request(
  cmd: Intent,
  state: Snapshot,
  signal: AbortSignal,
  onStep: (step: StageEvent) => void,
) {
  const mut = Object.hasOwn(edits, cmd.op)
  if (mut && !state.project) throw new VivaError('请先打开项目。')
  const p = state.project
  const headers: Record<string, string> = { 'content-type': 'application/json', 'x-wenbian': '1' }
  if (state.actor.id) headers['x-wenbian-actor'] = state.actor.id
  if ('access' in cmd && cmd.access) headers['x-access-code'] = cmd.access
  const body = JSON.stringify({
    ...cmd,
    access: undefined,
    ...(mut ? { pid: p!.id, version: p!.version } : {}),
  })
  const response = await fetch('/api/viva', {
    method: 'POST',
    credentials: 'same-origin',
    signal,
    headers,
    body,
  })
  type Update = { error?: { message: string; status: number }; step?: StageEvent; state?: Snapshot }
  let result: Snapshot | undefined
  const handle = (v: Update) => {
    if (v.error) throw new VivaError(v.error.message, v.error.status)
    if (v.step) onStep(v.step)
    if (v.state) result = v.state
  }
  if (response.headers.get('content-type')?.includes('application/x-ndjson') && response.body) {
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
    let rest = ''
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      rest += value
      const lines = rest.split('\n')
      rest = lines.pop()!
      for (const line of lines) if (line.trim()) handle(JSON.parse(line))
    }
    if (rest.trim()) handle(JSON.parse(rest))
  } else handle(await response.json())
  if (!result) throw new VivaError('连接中断，请刷新检查本次操作是否已保存。', 502)
  return result
}
export const initial: Snapshot = {
  campus: emptyCampus,
  actor: { id: '', name: '体验访客', guest: true },
  projects: [],
  posts: [],
  recent: [],
  live: false,
  gated: false,
}
export type Tab = import('@/defense/presence').ProjectArea
export const pathFor = (id: string, tab: Tab = 'overview', item?: string) =>
  'p/' + id + '/' + tab + (item ? '/' + item : '')
export type Route = { section: string; pid?: string; tab: Tab; item?: string; detail?: string }
export function projectTarget(r: Route) {
  return (
    r.pid ??
    (r.section === 'works' && r.item === 'publish'
      ? r.detail
      : r.section === 'rehearse' && r.item === 'reverse'
        ? undefined
        : ['stage', 'replay', 'rehearse'].includes(r.section)
          ? r.item
          : undefined)
  )
}
export function routeOf(href: string): Route {
  const [section, pid, tab, item] = href.replace(/^#?\/?/, '').split('/')
  const def: Route = { section: 'home', tab: 'overview' }
  if (!section) return def
  const safe = /^[a-zA-Z0-9_-]{1,80}$/
  if (
    [
      'projects',
      'rehearse',
      'replay',
      'stage',
      'community',
      'post',
      'people',
      'works',
      'reviews',
      'notes',
      'growth',
      'practice',
      'academy',
      'inbox',
      'search',
    ].includes(section)
  )
    return {
      ...def,
      section,
      item: pid && safe.test(pid) ? pid : undefined,
      detail: tab && safe.test(tab) ? tab : undefined,
    }
  if (section === 'p' && pid && safe.test(pid))
    return {
      section,
      pid,
      tab: (tab && ['files', 'graph', 'room', 'tasks', 'report'].includes(tab)
        ? tab
        : 'overview') as Tab,
      item: item && safe.test(item) ? item : undefined,
    }
  return def
}
