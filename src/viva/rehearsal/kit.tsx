import { useState, type ReactNode } from 'react'
import {
  ChevronLeft,
  Play,
  Presentation,
  History,
  Plus,
  MonitorPlay,
  ShieldCheck,
  LoaderCircle,
} from 'lucide-react'
import { ModelSwitch } from '../model-session'
import { useChannel } from '../channel'
import { fmt, go, useViva, useProject, Modal, Empty } from '../shared'
import { Importer } from '../import'
import { examples } from '@/defense/core'
import {
  secondsText,
  modes,
  type TakeBrief,
  type RehearsalAction,
  type RehearsalState,
} from '@/defense/rehearsal'

export function useBooth(id?: string) {
  const { state, route } = useViva()
  const p = useProject()
  const [preferred, enable] = useState(false)
  const live = state.gated ? !!state.aiActive : preferred
  const build = (action: RehearsalAction) => ({ op: 'rehearsal', pid: p.id, action })
  const channel = useChannel<RehearsalState>(
    build(id ? { kind: 'read', take: id } : { kind: 'list' }),
  )
  const act = (a: RehearsalAction, silent = false) => {
    const model =
      live &&
      state.live &&
      (a.kind === 'historic' ||
        a.kind === 'fork' ||
        (a.kind === 'turn' &&
          ['answer', 'ask', 'partner', 'present', 'judge', 'introduce'].includes(a.act)))
    return channel.send({ ...build(a), live: model }, undefined, silent)
  }
  return { ...channel, act, p, route, live, enable }
}
export type Booth = ReturnType<typeof useBooth>

export function ModelOption({ b }: { b: Booth }) {
  const { state } = useViva()
  if (state.live && state.gated)
    return (
      <div className="rp-consent">
        <ModelSwitch />
        <small>
          {state.aiActive
            ? '现场生成评委提问、队友回答和分支追问。'
            : '当前使用本地练习，开启后可现场生成提问与回答。'}
        </small>
      </div>
    )
  return state.live ? (
    <div className="rp-consent">
      <label>
        <input type="checkbox" checked={b.live} onChange={(e) => b.enable(e.target.checked)} />{' '}
        授权本页用模型现场生成
      </label>
      {b.live && (
        <>
          <small>仅发送项目名、当前页与相关材料节选、近六条对话。会消耗模型额度。</small>
        </>
      )}
    </div>
  ) : (
    <small className="row">
      <ShieldCheck size={14} />
      本地练习 · 依据讲解与材料选题
    </small>
  )
}
export function WaitBooth({ b }: { b: Booth }) {
  return b.error ? (
    <Empty title="暂时无法打开记录" desc={b.error}>
      <button className="btn" onClick={() => b.refresh()}>
        重新加载
      </button>
      <a className="btn" href={'#/rehearse/' + b.p.id}>
        排练大厅
      </a>
    </Empty>
  ) : (
    <div className="working">
      <LoaderCircle className="spin" /> 正在准备场地…
    </div>
  )
}

export function Top({
  title,
  children,
  back = 'rehearse',
  desc = '返回排练大厅',
}: {
  title: string
  children?: ReactNode
  back?: string
  desc?: string
}) {
  return (
    <div className="rp-top">
      <div className="row">
        <a href={'#/' + back} className="icon-btn" aria-label={desc} title={desc}>
          <ChevronLeft size={20} />
        </a>
        <h1>{title}</h1>
      </div>
      <div className="row wrap">{children}</div>
    </div>
  )
}

export function PickProject({
  history = false,
  reverse = false,
}: {
  history?: boolean
  reverse?: boolean
}) {
  const { run, state, busy, show } = useViva()
  const base = history ? 'replay' : 'rehearse'
  const path = (id: string) => base + '/' + id + (reverse ? '/reverse' : '')
  return (
    <div className="rp wb-space">
      <Top
        title={history ? '回放与推演' : reverse ? '我当评委' : '路演排练室'}
        back="practice"
        desc="返回练习室"
      >
        <div className="row wrap">
          <a className="link" href={reverse ? '#/rehearse' : '#/rehearse/reverse'}>
            {reverse ? '换到主讲席' : '我当评委'}
          </a>
          <button
            className="btn"
            onClick={() => show(<Importer next={reverse ? 'reverse' : 'rehearse'} />)}
          >
            <Plus size={16} />
            导入项目
          </button>
        </div>
      </Top>
      <section className="rp-lobby">
        <div>
          <span className="rp-kicker">问辩剧场　/　排练入口</span>
          <h2>
            {history
              ? '回到你想重答的那一句'
              : reverse
                ? '坐到评委席，这次由你来问'
                : '选一件作品，站上讲台'}
          </h2>
          <p>
            {history
              ? '逐段回看材料、发言和追问。另开一条分支，试试新的说法。'
              : reverse
                ? '选择项目和投影。听完模拟主讲的陈述，再问一句你真正好奇的问题。'
                : '一份讲稿，七种演练。也可以坐到评委席上，向台上的同学发问。'}
          </p>
        </div>
        <LobbyArt />
      </section>
      {state.projects.length > 0 && (
        <>
          <h2>我的项目</h2>
          <div className="rp-project-list">
            {state.projects.map((p) => (
              <a key={p.id} href={'#/' + path(p.id)}>
                <Presentation size={22} />
                <span>
                  <strong>{p.title}</strong>
                  <small>
                    {p.docs} 份材料 · {p.members.length} 位成员
                  </small>
                </span>
                <Play size={16} />
              </a>
            ))}
          </div>
        </>
      )}
      <h2>直接体验</h2>
      <div className="rp-project-list">
        {examples.map((e) => (
          <button
            disabled={busy}
            key={e.id}
            onClick={async () => {
              const p =
                state.projects.find((p) => p.sample === e.id) ??
                (await run({ op: 'example', sample: e.id }))?.project
              if (p) go(path(p.id))
            }}
          >
            <MonitorPlay size={23} />
            <span>
              <strong>{e.title}</strong>
              <small>{e.sub}</small>
            </span>
            <Play size={16} />
          </button>
        ))}
      </div>
    </div>
  )
}
export function LobbyArt() {
  return (
    <div className="rp-lamp" aria-hidden="true">
      <i />
      <i />
      <i />
      <div>
        <Presentation strokeWidth={1.2} />
      </div>
      <b />
    </div>
  )
}
export function TakeRow({ r, b }: { r: TakeBrief; b: Booth }) {
  const { show, state } = useViva()
  const current = r.revision === b.p.revision
  return (
    <div className="rp-record">
      <History size={20} />
      <div>
        <strong>
          {modes[r.mode][0]}
          {r.parent ? ' · 重答分支' : ''}
          {r.historic ? ' · 从正式答辩重答' : ''}
        </strong>
        <small>
          {fmt(r.updated)}　{r.filename}　{r.count} 段　{secondsText(r.elapsed)}
          {r.mode === 'relay' ? ' · ' + r.speaker.name + ' 主讲' : ''}
          {!current ? ' · 历史版本' : ''}
        </small>
      </div>
      <div className="row wrap">
        {!r.ended && current && (
          <a href={'#/stage/' + b.p.id + '/' + r.id} className="btn small">
            {r.speaker.id === state.actor.id ? '继续' : '旁听'}
          </a>
        )}
        <a href={'#/replay/' + b.p.id + '/' + r.id} className="btn small">
          回放
        </a>
        {r.owner.id === state.actor.id && (
          <button
            className="link"
            disabled={b.busy}
            onClick={() =>
              show(
                <Modal title="移除这场排练" desc="原有项目和独立保存的重答分支不会被移除。">
                  <div className="row">
                    <button className="btn" onClick={() => show(null)}>
                      取消
                    </button>
                    <button
                      className="btn"
                      onClick={async () => {
                        show(null)
                        await b.act({ kind: 'erase', take: r.id, rev: r.rev })
                      }}
                    >
                      确认移除
                    </button>
                  </div>
                </Modal>,
              )
            }
          >
            移除
          </button>
        )}
      </div>
    </div>
  )
}
