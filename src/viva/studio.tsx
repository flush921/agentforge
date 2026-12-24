'use client'
import {
  useState,
  useRef,
  useCallback,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import {
  CircleHelp,
  Volume2,
  VolumeX,
  LayoutGrid,
  Folders,
  GraduationCap,
  GalleryVerticalEnd,
  NotebookPen,
  Mic,
  MessagesSquare,
  Search,
  Bell,
  ChartNoAxesCombined,
  LoaderCircle,
  RefreshCw,
  ChevronDown,
} from 'lucide-react'
import { type Snapshot, type Intent, type StageEvent, VivaError } from '@/defense/core'
import {
  Logo,
  Avatar,
  context,
  useViva,
  go,
  IconButton,
  Empty,
  Notice,
  type Message,
} from './shared'
import { initial, request, routeOf, projectTarget } from './client'
import { createPageStore } from './page-flow'
import { Login, Help, Profile } from './account'
import { Home, Projects } from './home'
import { GlassLight } from './glass-light'
import { ModelSwitch } from './model-session'
import { ThemeToggle } from './theme'
import { LiquidRail } from './liquid-rail'
import { setSound, soundEnabled, subscribeSound } from './glass-audio'
import dynamic from 'next/dynamic'
const opening = () => (
  <div className="working">
    <LoaderCircle className="spin" size={22} />
    正在打开…
  </div>
)
const CampusPage = dynamic(() => import('./campus').then((m) => m.CampusPage), { loading: opening })
const ProjectPage = dynamic(() => import('./project').then((mod) => mod.ProjectPage), {
  loading: opening,
})

const mainLinks = [
  ['home', '首页', LayoutGrid],
  ['projects', '项目空间', Folders],
  ['practice', '练习室', Mic],
  ['academy', '学院', GraduationCap],
  ['notes', '笔记', NotebookPen],
  ['works', '作品展厅', GalleryVerticalEnd],
  ['community', '社区', MessagesSquare],
  ['growth', '成长记录', ChartNoAxesCombined],
] as const
function SoundToggle() {
  const on = useSyncExternalStore(subscribeSound, soundEnabled, () => true)
  const Icon = on ? Volume2 : VolumeX
  return (
    <button
      type="button"
      className="icon-btn sound-toggle"
      aria-pressed={on}
      aria-label="交互音效"
      title={on ? '交互音效已开启，点击关闭' : '交互音效已关闭，点击开启'}
      onClick={() => setSound(!on)}
    >
      <Icon size={18} />
    </button>
  )
}

function Header() {
  const {
    state: { actor, campus },
    show,
    route,
  } = useViva()
  const active = route.pid
    ? 'projects'
    : ['stage', 'rehearse', 'replay'].includes(route.section)
      ? 'practice'
      : route.section === 'reviews'
        ? 'works'
        : ['people', 'post'].includes(route.section)
          ? 'community'
          : route.section === 'inbox'
            ? 'growth'
            : route.section
  const unread = campus.alerts.filter((x) => x.at > campus.seen).length
  return (
    <header className="topbar wb-site-head">
      <div className="frame">
        <Logo />
        <nav aria-label="主导航">
          {mainLinks.map(([id, title, Icon]) => (
            <a key={id} href={'#/' + id} aria-current={active === id ? 'page' : undefined}>
              <Icon size={17} />
              <span className="wb-nav-label">{title}</span>
              <span className="wb-short" aria-hidden="true">
                {id === 'growth'
                  ? '成长'
                  : id === 'projects'
                    ? '项目'
                    : id === 'works'
                      ? '展厅'
                      : id === 'practice'
                        ? '练习'
                        : title}
              </span>
            </a>
          ))}
          <LiquidRail variant="main" value={active} />
        </nav>
        <div className="account">
          <ModelSwitch variant="header" />
          <div className="header-tools">
            <IconButton icon={Search} label="全站搜索" onClick={() => go('search')} />
            <a
              className="icon-btn wb-bell"
              href="#/inbox"
              title="互动消息"
              aria-label={'互动消息，' + unread + ' 条未读'}
            >
              <Bell size={18} />
              {unread > 0 && <b>{unread > 99 ? '99+' : unread}</b>}
            </a>
            <ThemeToggle />
            <SoundToggle />
            <IconButton icon={CircleHelp} label="使用帮助" onClick={() => show(<Help />)} />
          </div>
          <span className="divider" />
          {actor.guest ? (
            <>
              <button className="link login" onClick={() => show(<Login />)}>
                登录
              </button>
              <button className="btn primary small" onClick={() => show(<Login register />)}>
                注册
              </button>
            </>
          ) : (
            <button className="as-user" onClick={() => show(<Profile />)}>
              <Avatar name={actor.name} />
              <span className="clip">{actor.name}</span>
              <ChevronDown size={14} />
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
const readHash = () => window.location.hash
function clearDrafts(actor: string) {
  if (!actor) return
  try {
    const keys = Object.keys(sessionStorage).filter((k) => k.startsWith('wb:draft:' + actor + ':'))
    for (const k of keys) sessionStorage.removeItem(k)
  } catch {}
}
const serverHash = () => ''
export function Studio() {
  const [page] = useState(createPageStore)
  const hash = useSyncExternalStore(page.subscribe, page.read, serverHash)
  const route = routeOf(hash)
  const [state, setState] = useState<Snapshot>(initial)
  const [busy, setBusy] = useState(false)
  const [failed, fail] = useState('')
  const [notice, setNotice] = useState<Message>()
  const [dialog, modal] = useState<ReactNode>(null)
  const [stages, setStages] = useState<StageEvent[]>([])
  const inFlight = useRef<AbortController | null>(null)
  const accountBus = useRef<BroadcastChannel | null>(null)
  const latest = useRef(state)
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    let bus: BroadcastChannel
    try {
      bus = new BroadcastChannel('wenbian-session')
    } catch {
      return
    }
    accountBus.current = bus
    bus.onmessage = ({ data }) => {
      if (data?.type === 'model' && data.actor === latest.current.actor.id) {
        const updated = { ...latest.current, aiActive: data.enabled === true }
        latest.current = updated
        setState(updated)
        return
      }
      if (data !== 'changed') return
      clearDrafts(latest.current.actor.id)
      inFlight.current?.abort()
      window.location.reload()
    }
    return () => {
      bus.close()
      accountBus.current = null
    }
  }, [])
  const notify = useCallback((text?: string, error = false) => {
    setNotice(text ? { body: text, type: error ? 'error' : 'ok' } : undefined)
  }, [])
  const show = useCallback((node: ReactNode) => {
    modal(node)
    if (node) setNotice(undefined)
  }, [])
  useEffect(() => {
    if (!notice || notice.type === 'conflict') return
    const timer = setTimeout(() => setNotice(undefined), notice.type === 'ok' ? 3500 : 9000)
    return () => clearTimeout(timer)
  }, [notice])
  useEffect(() => {
    const onNavigate = () => {
      modal(null)
      fail('')
    }
    window.addEventListener('hashchange', onNavigate)
    return () => window.removeEventListener('hashchange', onNavigate)
  }, [])
  const run = useCallback(
    async (cmd: Intent) => {
      if (inFlight.current) return
      const ctrl = new AbortController()
      inFlight.current = ctrl
      setBusy(true)
      setNotice(undefined)
      const live = 'live' in cmd && cmd.live
      setStages(
        live
          ? [
              {
                stage:
                  cmd.op === 'review'
                    ? '启动评审'
                    : cmd.op === 'challenge'
                      ? '准备现场追问'
                      : '核对答复',
                info: '与模型服务建立连接',
              },
            ]
          : [],
      )
      const watchdog = setTimeout(() => ctrl.abort('timeout'), live ? 165000 : 25000)
      try {
        const result = await request(cmd, latest.current, ctrl.signal, (step) =>
          setStages((s) => [...s, step]),
        )
        if (ctrl.signal.aborted) return
        if (cmd.op === 'login' || cmd.op === 'logout' || cmd.op === 'register') {
          if (latest.current.actor.id !== result.actor.id) clearDrafts(latest.current.actor.id)
          accountBus.current?.postMessage('changed')
        }
        if (cmd.op === 'modelAccess') {
          accountBus.current?.postMessage({
            type: 'model',
            actor: result.actor.id,
            enabled: result.aiActive,
          })
        }
        latest.current = result
        setState(result)
        fail('')
        if (result.notice) notify(result.notice)
        return result
      } catch (e) {
        const msg = ctrl.signal.aborted
          ? ctrl.signal.reason === 'timeout'
            ? '等待时间过长，请刷新后核对保存状态。'
            : '已取消本次操作。'
          : e instanceof VivaError
            ? e.message
            : '无法连接问辩，请检查网络或本地服务后重试。'
        if (e instanceof VivaError && e.status === 401 && /会话/.test(msg)) {
          clearDrafts(latest.current.actor.id)
          latest.current = initial
          setState(initial)
          modal(null)
          fail(msg)
          return
        }
        if (e instanceof VivaError && e.status === 403 && /授权已过期/.test(msg)) {
          const reset = { ...latest.current, aiActive: false }
          latest.current = reset
          setState(reset)
        }
        if (cmd.op === 'open') {
          if (e instanceof VivaError && e.status === 404 && cmd.pid) {
            const old = latest.current
            const fresh = {
              ...old,
              project: undefined,
              invite: undefined,
              projects: old.projects.filter((p) => p.id !== cmd.pid),
              recent: old.recent.filter((a) => a.project !== cmd.pid),
            }
            latest.current = fresh
            setState(fresh)
            modal(null)
          }
          fail(msg)
        } else
          setNotice({
            body: msg,
            type:
              e instanceof VivaError &&
              e.status === 409 &&
              'project' in latest.current &&
              /队友|版本|已更新/.test(msg)
                ? 'conflict'
                : 'error',
          })
      } finally {
        clearTimeout(watchdog)
        inFlight.current = null
        setBusy(false)
        setStages([])
      }
    },
    [notify],
  )
  useEffect(() => {
    const quick = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 'k' &&
        !document.querySelector('dialog[open]') &&
        !e.altKey
      ) {
        e.preventDefault()
        go('search')
      }
    }
    window.addEventListener('keydown', quick)
    return () => window.removeEventListener('keydown', quick)
  }, [])
  const pid = projectTarget(route)
  const refresh = useCallback(() => {
    void run({ op: 'open', pid: latest.current.actor.id ? pid : undefined })
  }, [pid, run])
  useEffect(() => {
    if (busy || failed) return
    if (state.actor.id && (!pid || state.project?.id === pid)) return
    let active = true
    // 等到地址在水合后稳定，再建立访客会话。
    queueMicrotask(() => {
      const now = routeOf(readHash())
      const target = projectTarget(now)
      if (active && pid === target) refresh()
    })
    return () => {
      active = false
    }
  }, [pid, busy, failed, refresh, state.actor.id, state.project?.id])
  const ready = !pid || state.project?.id === pid
  const screen = pid ? (
    ready ? (
      route.pid ? (
        <ProjectPage key={pid} />
      ) : (
        <CampusPage key={state.actor.id} />
      )
    ) : (
      <div className="working">
        <LoaderCircle className="spin" />
        正在打开项目…
      </div>
    )
  ) : route.section === 'projects' ? (
    <Projects />
  ) : route.section !== 'home' ? (
    <CampusPage key={state.actor.id} />
  ) : (
    <Home />
  )
  return (
    <context.Provider value={{ state, run, busy, show, notice, notify, refresh, route }}>
      <GlassLight />
      <Header />
      {busy && <div className="loading-line" />}
      <main className="frame main">
        {failed && (!ready || !state.actor.id) ? (
          <Empty title="暂时无法打开" desc={failed}>
            <div className="row">
              {pid && (
                <button className="btn" onClick={() => go('home')}>
                  返回工作台
                </button>
              )}
              <button className="btn primary" disabled={busy} onClick={refresh}>
                <RefreshCw size={16} />
                重试
              </button>
            </div>
          </Empty>
        ) : (
          <>
            {failed && (
              <div className="callout amber row">
                {failed}
                <button className="link" onClick={refresh}>
                  重试
                </button>
              </div>
            )}
            {screen}
          </>
        )}
      </main>
      <footer className="frame footer">
        <span>问辩 · AI 项目答辩与实训</span>
        <span>AdAstra 团队</span>
      </footer>
      <Notice />
      {dialog}
      {stages.length > 0 && <Progress stages={stages} cancel={() => inFlight.current?.abort()} />}
    </context.Provider>
  )
}
function Progress({ stages, cancel }: { stages: StageEvent[]; cancel: () => void }) {
  const modal = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = modal.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      className="modal progress"
      ref={modal}
      aria-label="模型评审进行中"
      onCancel={(e) => {
        e.preventDefault()
        cancel()
      }}
    >
      <div className="modal-top">
        <h2 className="row">
          <LoaderCircle size={21} className="spin" />
          评审进行中
        </h2>
      </div>
      <div className="modal-body">
        <div className="timeline" aria-live="polite">
          {stages.slice(-6).map((s, i) => (
            <div key={i}>
              <strong>{s.stage}</strong>
              <p>{s.info}</p>
            </div>
          ))}
        </div>
        <div className="actions">
          <button className="btn" onClick={cancel}>
            取消评审
          </button>
        </div>
      </div>
    </dialog>
  )
}
