import { ModelSwitch, usePanelEntry } from './model-session'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  RotateCcw,
  MoveHorizontal,
  Box,
  ScanLine,
  Network,
  FilePlus2,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  LoaderCircle,
} from 'lucide-react'
import { examples, judge, judges, type Role } from '@/defense/core'
import type { Stage } from './stage'
import type { Space, qualityLabel } from './stage-view'
import { go, Face, IconButton, Modal, useViva } from './shared'
import { useActions } from './import'
import { pathFor, type Tab } from './client'
import { Journey } from './journey'
import { Scene } from './scene'
import { Landscape } from './landscape'
import { LensFilters } from './glass-light'
import { LiquidRail } from './liquid-rail'

const modes = [
  ['hall', '答辩厅', Box, 'room', '走进答辩厅'],
  ['archive', '材料台', ScanLine, 'overview', '查看多模态分析'],
  ['atlas', '证据图谱', Network, 'graph', '查看项目图谱'],
] as const
const profile = {
  data: '如果只能展示一个你们自己的设计，你会选哪一步？',
  tech: '刚才演示的这一步，系统是怎么决定接下来做什么的？',
  product: '以前这个人怎么做？用了你们的产品，他少走了哪一步？',
}
function Meet({ role, title, open }: { role: Role; title: string; open: (r: Role) => void }) {
  const { busy } = useViva()
  const j = judge(role)
  return (
    <Modal title="认识评委" width={422}>
      <div className="judge-card">
        <Face id={role} size={95} />
        <h2>{j.name}</h2>
        <span className="chip">
          {j.title} · {j.field}
        </span>
        <p>{j.bio}</p>
        <blockquote>“{profile[role]}”</blockquote>
        <button className="btn primary" disabled={busy} onClick={() => open(role)}>
          请{j.name}提问 <ArrowRight size={16} />
        </button>
        <small>当前项目 · {title}</small>
      </div>
    </Modal>
  )
}
// The clock advances only while the exhibit is actually visible. Dragging or
// picking a view restarts its reading time. A manual pause lasts for the visit.
function useShowcase(ready: boolean) {
  const [space, switchSpace] = useState<Space>('hall')
  const [intent, setIntent] = useState<boolean>()
  const [reduced, reduce] = useState(false)
  const auto = intent ?? !reduced
  const region = useRef<HTMLDivElement>(null)
  const arc = useRef<SVGCircleElement>(null)
  const elapsed = useRef(0)
  const reset = () => {
    elapsed.current = 0
    if (arc.current) arc.current.style.strokeDashoffset = '100'
  }
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const change = () => reduce(media.matches)
    const frame = requestAnimationFrame(change)
    media.addEventListener('change', change)
    return () => {
      cancelAnimationFrame(frame)
      media.removeEventListener('change', change)
    }
  }, [])
  useEffect(() => {
    const el = region.current
    if (!el || !auto || !ready) return
    let visible = false,
      held = false,
      frame = 0,
      last = 0
    const interval = space === 'hall' ? 8400 : 6700
    const tick = (now: number) => {
      if (!visible || document.hidden) {
        frame = 0
        return
      }
      if (last && now - last < 31) {
        frame = requestAnimationFrame(tick)
        return
      }
      const dt = last ? Math.max(0, Math.min(130, now - last)) : 0
      last = now
      const focused = document.activeElement
      if (
        !held &&
        !document.querySelector('dialog[open]') &&
        !(focused && el.contains(focused) && focused.matches(':focus-visible:not(.showcase-play)'))
      ) {
        elapsed.current += dt
        if (arc.current)
          arc.current.style.strokeDashoffset = String(
            Math.max(0, 100 * (1 - elapsed.current / interval)),
          )
        if (elapsed.current >= interval) {
          reset()
          switchSpace(modes[(modes.findIndex((x) => x[0] === space) + 1) % modes.length]![0])
          return
        }
      }
      frame = requestAnimationFrame(tick)
    }
    const sync = () => {
      cancelAnimationFrame(frame)
      last = 0
      if (visible && !document.hidden) frame = requestAnimationFrame(tick)
    }
    const observer = new IntersectionObserver(
      (entries) => {
        visible = (entries[0]?.intersectionRatio ?? 0) > 0.21
        sync()
      },
      { threshold: [0, 0.22] },
    )
    const down = (event: PointerEvent) => {
      if ((event.target as Element).closest('.showcase-play')) return
      held = true
      reset()
    }
    const up = () => {
      held = false
    }
    observer.observe(el)
    el.addEventListener('pointerdown', down, true)
    window.addEventListener('pointerup', up, true)
    window.addEventListener('pointercancel', up, true)
    window.addEventListener('blur', up)
    document.addEventListener('visibilitychange', sync)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      el.removeEventListener('pointerdown', down, true)
      window.removeEventListener('pointerup', up, true)
      window.removeEventListener('pointercancel', up, true)
      window.removeEventListener('blur', up)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [auto, space, ready])
  return {
    region,
    arc,
    auto,
    toggle: () => setIntent(!auto),
    space,
    selectSpace: (v: Space) => {
      reset()
      switchSpace(v)
    },
  }
}

export function Foyer() {
  const { state, run, busy, show } = useViva()
  const { create } = useActions()
  const enterAI = usePanelEntry()
  const scene = useRef<Stage | null>(null)
  const [quality, qualityTo] = useState<keyof typeof qualityLabel>('loading')
  const [selected, setProject] = useState('forge')
  const [role, select] = useState<Role>('data')
  const [entering, enter] = useState(false)
  const { region, arc, auto, toggle, space, selectSpace } = useShowcase(
    !busy && !entering && quality !== 'loading',
  )
  const own = state.projects.find((x) => x.id === selected)
  const sample = examples.find((e) => e.id === selected) ?? examples[0]!
  const title = own?.title ?? sample.title
  const current = modes.find((x) => x[0] === space)!
  const open = async (tab: Tab, r?: Role) => {
    if (busy || entering) return
    enter(true)
    try {
      const next = own
        ? await run({ op: 'open', pid: own.id })
        : await run({ op: 'example', sample: sample.id })
      if (next?.project) {
        show(null)
        const p = next.project
        if (tab === 'room' && p.documents.length && next.aiActive) {
          await enterAI(r)
          return
        }
        const to = r ? p.issues.find((q) => q.role === r) : undefined
        const destination = p.documents.length ? tab : 'files'
        go(pathFor(p.id, destination, destination === 'overview' ? 'walk' : to?.id))
      }
    } finally {
      enter(false)
    }
  }
  const meet = (r: Role) => {
    select(r)
    show(<Meet role={r} title={title} open={(r) => open('room', r)} />)
  }
  return (
    <div className="foyer">
      <section className={'panorama view-' + space}>
        <LensFilters />
        <Landscape />
        <div className="foyer-intro">
          <div className="foyer-eyebrow">
            <i /> AI 项目预答辩
          </div>
          <h1>
            下一场答辩，
            <br />
            <em>现在彩排</em>
            <span>。</span>
          </h1>
          <p>
            从路演视频、文档与实验记录里找出疑点。
            <br className="desktop-split" />
            三位模拟评委，围绕你的项目轮流追问。
          </p>
          <div className="foyer-actions">
            <button
              className="btn primary"
              disabled={busy || entering}
              onClick={() => open('room')}
            >
              {entering ? (
                <LoaderCircle size={17} className="spin" />
              ) : (
                <Play size={15} fill="currentColor" />
              )}
              {entering ? (state.aiActive ? '评委正在出题' : '正在入场') : '开始评审'}
              <ArrowRight size={19} />
            </button>
            <button className="btn import-project" onClick={create}>
              <FilePlus2 size={18} />
              导入我的项目
            </button>
          </div>
          <div className="foyer-context">
            <span>{own ? '当前项目' : '体验案例'}</span>
            <label className="context-selector">
              <strong className="clip">{title}</strong>
              <ChevronDown size={14} />
              <select
                aria-label="选择评审项目"
                value={own?.id ?? sample.id}
                disabled={busy}
                onChange={(e) => setProject(e.target.value)}
              >
                <optgroup label="体验案例">
                  {examples.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.title} · {x.sub}
                    </option>
                  ))}
                </optgroup>
                {state.projects.length > 0 && (
                  <optgroup label="我的项目">
                    {state.projects.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.title}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </label>
            <span className="context-line" />
            {state.live && state.gated ? (
              <ModelSwitch variant="home" />
            ) : (
              <span className="fee-mode">{state.live ? '可选 AI 深度评审' : '本地评审'}</span>
            )}
          </div>
        </div>
        <div
          className="model-gallery"
          ref={region}
          aria-label="三维展台"
          role="region"
          aria-roledescription="轮播"
        >
          <div className="model-sun" />
          <div className="model-map" />
          <div className="model-ring">
            <i />
            <i />
          </div>
          <div className="model-field">
            <Scene space={space} choose={meet} role={role} report={qualityTo} api={scene} />
          </div>
          {quality === 'ready' && (
            <div className="turn-gallery">
              <MoveHorizontal size={15} /> 拖动旋转
              <span />
              <IconButton
                icon={ChevronLeft}
                label="向左旋转"
                onClick={() => scene.current?.turn(-1)}
              />
              <IconButton
                icon={RotateCcw}
                label="回到初始视角"
                onClick={() => scene.current?.turn(0)}
              />
              <IconButton
                icon={ChevronRight}
                label="向右旋转"
                onClick={() => scene.current?.turn(1)}
              />
            </div>
          )}
          {space === 'hall' ? (
            <div className="seat-set">
              {judges.map((j) => (
                <button
                  type="button"
                  key={j.id}
                  onClick={() => meet(j.id)}
                  title={'认识' + j.name}
                  aria-label={j.title + ' ' + j.name}
                >
                  <Face id={j.id} size={31} />
                </button>
              ))}
              <button type="button" onClick={() => meet(role)}>
                认识评委 <ArrowUpRight size={13} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              key={space}
              className="space-go"
              disabled={busy}
              onClick={() => open(current[3])}
            >
              {current[4]} <ArrowUpRight size={14} />
            </button>
          )}
          <div className="gallery-dock" role="group" aria-label="三维场景切换">
            {modes.map(([key, title, Icon]) => (
              <button
                key={key}
                type="button"
                aria-pressed={space === key}
                onClick={() => selectSpace(key)}
              >
                <Icon size={16} />
                <span className="lens-word">{title}</span>
              </button>
            ))}
            <LiquidRail variant="showcase" value={space} />
            <button
              className="showcase-play"
              type="button"
              aria-label={auto ? '暂停场景轮播' : '播放场景轮播'}
              title={auto ? '暂停轮播' : '继续轮播'}
              onClick={toggle}
            >
              <svg
                width="32"
                height="32"
                viewBox="0 0 32 32"
                className="duration-ring"
                aria-hidden="true"
              >
                <circle
                  cx="16"
                  cy="16"
                  r="13.2"
                  stroke="currentColor"
                  opacity=".16"
                  strokeWidth="1.55"
                  fill="none"
                />
                <circle
                  ref={arc}
                  cx="16"
                  cy="16"
                  r="13.2"
                  stroke="currentColor"
                  fill="none"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  pathLength="100"
                  strokeDasharray="100"
                  strokeDashoffset="100"
                />
              </svg>
              {auto ? (
                <Pause size={12} strokeWidth={2.7} fill="currentColor" />
              ) : (
                <Play size={12} fill="currentColor" />
              )}
            </button>
          </div>
        </div>
      </section>
      <div className="tour-shell">
        <div className="tour-title">
          <h2>答辩流程</h2>
          <i />
          <small className="clip">{title}</small>
          <button className="link" disabled={busy} onClick={() => open('overview')}>
            查看分析过程 <ArrowUpRight size={15} />
          </button>
        </div>
        <Journey onOpen={open} busy={busy} />
      </div>
    </div>
  )
}
