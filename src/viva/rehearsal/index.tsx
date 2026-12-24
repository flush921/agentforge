import { useState } from 'react'
import dynamic from 'next/dynamic'
import {
  ArrowUpRight,
  BookOpen,
  CircleGauge,
  Clock3,
  FileUp,
  History,
  Mic2,
  PanelTop,
  Presentation,
  Radio,
  UsersRound,
  Armchair,
  ChevronRight,
  Check,
} from 'lucide-react'
import { modes, preferredDeck, modeIds, decks, type Mode } from '@/defense/rehearsal'
import { go, useViva, Empty } from '../shared'
import { pathFor } from '../client'
import { Importer } from '../import'
import { PickProject, Top, useBooth, TakeRow, WaitBooth, type Booth } from './kit'
import { Projection } from './projection'
import './rehearsal.css'
const Stage = dynamic(() => import('./live').then((x) => x.Live))
const Replay = dynamic(() => import('./replay').then((x) => x.Replay))
const icons = {
  talk: Mic2,
  pitch: Presentation,
  stress: CircleGauge,
  single: PanelTop,
  relay: UsersRound,
  sprint: Clock3,
  reverse: Armchair,
}
export function Rehearsal() {
  const { route, state } = useViva()
  if (route.section === 'rehearse' && route.item === 'reverse') return <PickProject reverse />
  if (!route.item || !state.project) return <PickProject history={route.section === 'replay'} />
  return (
    <Inside
      key={[state.actor.id, route.section, route.item, route.detail, state.project.revision].join(
        ':',
      )}
    />
  )
}
function Inside() {
  const { route } = useViva()
  const detail = route.detail
  const historic = route.section === 'replay' && detail?.startsWith('old-')
  const take = route.section === 'rehearse' || historic ? undefined : detail
  const b = useBooth(take)
  if (!b.value) return <WaitBooth b={b} />
  if (route.section === 'replay' || b.value.take?.ended)
    return <Replay b={b} historic={historic ? detail!.slice(4) : undefined} />
  if (route.section === 'stage' && b.value.take) return <Stage b={b} t={b.value.take} />
  return <Lobby b={b} />
}

function Lobby({ b }: { b: Booth }) {
  const { route, show, state } = useViva()
  const p = b.p
  const docs = decks(p)
  const [deck, setDeck] = useState(preferredDeck(p)?.id)
  const doc = docs.find((d) => d.id === deck) ?? docs[0]
  const [page, turn] = useState(0)
  const [mode, choose] = useState<Mode>(
    modeIds.includes(route.detail as Mode) ? (route.detail as Mode) : 'pitch',
  )
  const [seconds, budget] = useState(180)
  const Icon = icons[mode]
  async function start() {
    if (!doc) return
    const res = await b.act({
      kind: 'start',
      mode,
      doc: doc.id,
      page,
      seconds,
      revision: p.revision,
    })
    if (res?.take) go('stage/' + p.id + '/' + res.take.id)
  }
  const history = b.value!.takes
  return (
    <div className="rp wb-space">
      <Top title="路演排练室" desc="切换项目">
        <select
          aria-label="排练项目"
          value={p.id}
          onChange={(e) => go('rehearse/' + e.target.value)}
        >
          {state.projects.map((proj) => (
            <option key={proj.id} value={proj.id}>
              {proj.title}
            </option>
          ))}
        </select>
        <a className="btn" href={'#/replay/' + p.id}>
          <History size={16} />
          回放与推演
        </a>
        <a className="btn" href={'#/' + pathFor(p.id, 'room')}>
          项目答辩厅 <ArrowUpRight size={15} />
        </a>
      </Top>
      <div className="rp-setup">
        <section className="rp-poster">
          <div className="row apart">
            <span className="rp-kicker">
              <Radio size={17} />
              问辩剧场　/　候场
            </span>
            <span>材料 V{p.revision}</span>
          </div>
          {doc ? (
            <>
              <Projection doc={doc} n={page} />
              <div className="rp-sources">
                <select
                  aria-label="选择讲稿"
                  value={doc.id}
                  onChange={(e) => {
                    setDeck(e.target.value)
                    turn(0)
                  }}
                >
                  {docs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <select aria-label="起始页" value={page} onChange={(e) => turn(+e.target.value)}>
                  {doc.parts.map((part, i) => (
                    <option key={i} value={i}>
                      {i + 1} · {part.label}
                    </option>
                  ))}
                </select>
                <button
                  className="btn"
                  onClick={() => show(<Importer mode="add" next="rehearse" />)}
                >
                  <FileUp size={16} />
                  上传
                </button>
              </div>
              <small>
                {doc.id === 'forge-talk'
                  ? '三校择校是排练用的示范讲稿，不计入项目证据。'
                  : doc.kind === 'pptx'
                    ? 'PPTX 按页展示文字。需要保留图表和原始版式时，请上传 PDF。'
                    : '从已解析的材料片段中选择起点。支持 PPTX、PDF 与讲稿。'}
              </small>
            </>
          ) : (
            <Empty title="先添加一份材料">
              <button className="btn" onClick={() => show(<Importer mode="add" next="rehearse" />)}>
                导入讲稿
              </button>
            </Empty>
          )}
        </section>
        <section className="rp-modes card">
          <span className="rp-kicker">
            <Icon size={18} />
            {mode === 'reverse' ? '评委席' : '主讲席'}　/　选择模式
          </span>
          <div className="rp-mode-grid">
            {modeIds.map((key, i) => {
              const Glyph = icons[key]
              return (
                <button key={key} aria-pressed={mode === key} onClick={() => choose(key)}>
                  <Glyph size={18} />
                  {modes[key][0]}
                  {mode === key ? <Check size={15} /> : <small>0{i + 1}</small>}
                </button>
              )
            })}
          </div>
          <div className="rp-mode-copy" key={mode}>
            <h2>{modes[mode][0]}</h2>
            <p>{modes[mode][1]}</p>
          </div>
          <div className="row apart wrap">
            <label htmlFor="rp-time">
              <Clock3 size={16} /> {mode === 'sprint' ? '倒计时' : '目标时长'}
            </label>
            <select id="rp-time" value={seconds} onChange={(e) => budget(+e.target.value)}>
              {[30, 60, 90, 180, 300, 480, 600, 900, 1200].map((v) => (
                <option key={v} value={v}>
                  {v < 120 ? v + ' 秒' : v / 60 + ' 分钟'}
                </option>
              ))}
            </select>
          </div>
          <button className="btn primary rp-begin" disabled={b.busy || !doc} onClick={start}>
            {mode === 'reverse' ? '坐到评委席' : '进入排练'}
            <ChevronRight size={18} />
          </button>
          <small>
            {mode === 'relay'
              ? '本场记录对项目成员可见。可以在讲解过程中交给队友。'
              : '个人练习仅自己可见，不计入项目答辩结果。'}
          </small>
        </section>
      </div>
      <div className="row apart wrap">
        <h2>最近排练</h2>
        <a className="link" href={'#/replay/' + p.id}>
          全部记录 <ChevronRight size={15} />
        </a>
      </div>
      <div className="rp-records card">
        {history.length ? (
          history.slice(0, 5).map((r) => <TakeRow r={r} key={r.id} b={b} />)
        ) : (
          <p className="row">
            <BookOpen size={18} />
            第一场排练后，可以从这里接着练，或逐句回放。
          </p>
        )}
      </div>
    </div>
  )
}
