import { useRef, useState } from 'react'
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

const modes = [
  ['hall', '答辩厅', Box, 'room', '走进答辩厅'],
  ['archive', '材料台', ScanLine, 'overview', '查看多模态分析'],
  ['atlas', '证据图谱', Network, 'graph', '查看项目图谱'],
] as const
const profile = {
  data: '你们刚刚演示的数字，我能从哪条原始记录算出来？',
  tech: '能用一次具体的输入，带我走一遍代码吗？',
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
export function Foyer() {
  const { state, run, busy, show } = useViva()
  const { create } = useActions()
  const scene = useRef<Stage | null>(null)
  const [space, switchSpace] = useState<Space>('hall')
  const [quality, qualityTo] = useState<keyof typeof qualityLabel>('loading')
  const [selected, setProject] = useState('forge')
  const [role, select] = useState<Role>('data')
  const [entering, enter] = useState(false)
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
              {entering ? '正在入场' : '开始评审'}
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
            <span className="fee-mode">{state.live ? '可选 AI 深度评审' : '本地评审'}</span>
          </div>
        </div>
        <div className="model-gallery">
          <div className="model-sun" />
          <div className="model-map" />
          <div className="model-ring">
            <i />
            <i />
          </div>
          <div className="model-field" key={space}>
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
                onClick={() => switchSpace(key)}
              >
                <Icon size={16} />
                {title}
              </button>
            ))}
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
