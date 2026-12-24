import { useEffect, useState } from 'react'
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  GitFork,
  History,
  Pause,
  Play,
  RotateCcw,
  BookOpen,
  CornerDownRight,
  MessageCircle,
} from 'lucide-react'
import { type Answer, judge, locate, keyOf, verdicts } from '@/defense/core'
import { type Take, decks, modes, secondsText } from '@/defense/rehearsal'
import { useViva, go, Empty, fmt } from '../shared'
import { Scene } from '../scene'
import { useReader } from '../evidence'
import { origins, Assign } from './live'
import { Projection } from './projection'
import { type Booth, Top, TakeRow, ModelOption } from './kit'
const labels = {
  answer: '本人回答',
  present: '讲解',
  question: '评委追问',
  page: '换页',
  judge: '我的提问',
  student: '主讲发言',
  partner: '队友试答',
  pass: '稍后回答',
  handoff: '讲解交接',
  end: '结束',
}
export function Replay({ b, historic }: { b: Booth; historic?: string }) {
  const t = b.value?.take
  const old = b.p.answers.find((a) => a.id === historic)
  const record = b.p.answers.filter((a) => a.revisionNumber === b.p.revision)
  return (
    <div className="rp wb-space">
      <Top
        title="回放与推演"
        back={(t || old ? 'replay/' : 'rehearse/') + b.p.id}
        desc={t || old ? '全部排练' : '回到排练室'}
      >
        <span className="chip">{b.p.title}</span>
        {t && !t.ended && b.p.revision === t.revision && (
          <a className="btn" href={'#/stage/' + b.p.id + '/' + t.id}>
            回到这一场
          </a>
        )}
        <a href={'#/rehearse/' + b.p.id} className="btn primary">
          新排练
          <ArrowRight size={15} />
        </a>
      </Top>
      {t ? (
        <Playback t={t} key={t.id} b={b} />
      ) : old ? (
        <Historic answer={old} b={b} />
      ) : (
        <>
          <div className="rp-archive">
            <History />
            <div>
              <span className="rp-kicker">答辩档案　/　{b.value?.takes.length} 场排练</span>
              <h2>如果当时换一种回答呢？</h2>
              <p>沿时间轴回到一句话，重新讲一次。原来的发言和追问都会保留。</p>
            </div>
          </div>
          <h2>排练记录</h2>
          <div className="card rp-records">
            {b.value?.takes.length ? (
              b.value.takes.map((r) => <TakeRow r={r} b={b} key={r.id} />)
            ) : (
              <p>没有排练记录。可以先完成一次试讲，也可以从下方的项目答辩开始。</p>
            )}
          </div>
          <h2>项目答辩 · 当前版本</h2>
          <div className="card rp-records">
            {record.length ? (
              record
                .slice()
                .reverse()
                .map((a) => (
                  <div key={a.id} className="rp-record">
                    <MessageCircle size={18} />
                    <div>
                      <strong>{a.question}</strong>
                      <small>
                        {fmt(a.at)}　{a.name}　{verdicts[a.status]}
                      </small>
                    </div>
                    <a href={'#/replay/' + b.p.id + '/old-' + a.id} className="link">
                      重新回答 <ArrowRight size={15} />
                    </a>
                  </div>
                ))
            ) : (
              <p>正式答辩完成后，回答会出现在这里。</p>
            )}
          </div>
        </>
      )}
    </div>
  )
}
function Historic({ answer: a, b }: { answer: Answer; b: Booth }) {
  const [body, set] = useState('')
  return (
    <div className="card padded stack">
      <span className="rp-kicker">
        正式答辩 · {fmt(a.at)}　{judge(a.role).name}
      </span>
      <h2>{a.question}</h2>
      <p>
        {a.name}　{a.body}
      </p>
      <div className="callout">
        {a.note} {a.follow}
      </div>
      {a.revisionNumber === b.p.revision ? (
        <>
          <textarea
            aria-label="换一种回答"
            value={body}
            maxLength={2400}
            rows={5}
            placeholder="如果当时重新说一遍，你会怎么回答？"
            onChange={(e) => set(e.target.value)}
          />
          <ModelOption b={b} />
          <button
            className="btn primary"
            disabled={!body.trim() || b.busy}
            onClick={async () => {
              const next = await b.act({ kind: 'historic', say: body, answer: a.id })
              if (next?.take) go('replay/' + b.p.id + '/' + next.take.id)
            }}
          >
            <GitFork size={16} />
            从这句重新推演
          </button>
          <small>只创建个人练习，正式答辩结果保持原样。</small>
        </>
      ) : (
        <p>该材料版本已更新，仅可回看。</p>
      )}
    </div>
  )
}
function Playback({ b, t }: { b: Booth; t: Take }) {
  const { state } = useViva()
  const ev = t.events
  const [index, seek] = useState(t.parent?.index ?? (t.historic ? 1 : 0))
  const [auto, play] = useState(false)
  const [speed, rate] = useState(1)
  const [rewrite, change] = useState('')
  const [branch, show] = useState(false)
  const open = useReader()
  const e = ev[index]
  const available = b.p.revision === t.revision
  const docs = decks(b.p),
    d = available && docs.find((d) => d.id === t.doc)
  const old = t.parent && b.value?.comparison
  const historic = b.p.answers.find((a) => a.id === t.historic)
  const prev = t.parent?.index
  const point = prev ?? 1
  const original = old?.events[point]
  const after = old?.events[point + 1]
  const goal = t.mode === 'reverse'
  const labelsByRole = new Set(ev.filter((r) => r.kind === 'judge').map((r) => r.role))
  const questions = ev.filter((r) => r.kind === 'judge')
  function move(to: number) {
    play(false)
    seek(Math.max(0, Math.min(ev.length - 1, to)))
    show(false)
    change('')
  }
  useEffect(() => {
    if (!auto) return
    const tid = setTimeout(
      () => {
        if (index === ev.length - 1) play(false)
        else seek((n) => n + 1)
      },
      Math.min(6400, Math.max(1550, (e?.text.length ?? 1) * 102)) / speed,
    )
    return () => clearTimeout(tid)
  }, [auto, index, ev.length, e, speed])
  if (!e)
    return (
      <Empty title="这场还没有发言" desc="开始讲解后就能回放。">
        <a href={'#/rehearse/' + b.p.id} className="btn">
          回排练室
        </a>
      </Empty>
    )
  const can = available && ['answer', 'partner', 'present', 'judge'].includes(e.kind)
  const refs = available ? e.refs.map((r) => locate(docs, r)).filter((x) => !!x) : []
  const slides = d && d.parts[e.page]
  const frameCue = ['question', 'student'].includes(e.kind)
    ? e
    : ev[index + 1]?.kind === 'question'
      ? ev[index + 1]
      : undefined
  async function fork() {
    const result = await b.act({ kind: 'fork', take: t.id, rev: t.rev, index, say: rewrite })
    if (result?.take) go('replay/' + b.p.id + '/' + result.take.id)
  }
  return (
    <>
      <div className="rp-timeline">
        <div className="row apart wrap">
          <span className="rp-kicker">
            记录回放　/　{modes[t.mode][0]}　·　V{t.revision}
          </span>
          <small>按文字片段重现现场　·　{fmt(t.created)}</small>
        </div>
        <div className="rp-cut">
          <div>
            {d && slides ? (
              <Projection doc={d} n={e.page} />
            ) : (
              <div className="rp-outdated">原材料已有变化，仅回看当时的发言。</div>
            )}
          </div>
          <div className="rp-center">
            <div className="stage-window">
              <Scene
                angle={goal ? 'audience' : e.kind === 'question' ? 'portrait' : 'panel'}
                choose={() => {}}
                projection={slides ? slides.label + '\n' + slides.text : ''}
                role={e.role}
                speaking={auto && e === frameCue}
                raised={!!frameCue?.interrupted && e.kind === 'present'}
              />
            </div>
            <div className="rp-caption" key={index}>
              <span>
                {e.by.name}　·　{e.interrupted ? '举手提问' : labels[e.kind]}　·　
                {e.origin === 'person' ? '现场记录' : origins[e.origin]}
              </span>
              <p>{e.text}</p>
            </div>
          </div>
          <aside className="rp-context">
            <h3>
              <BookOpen size={16} /> 第 {e.page + 1} 页 · 当时的材料
            </h3>
            {refs.map((r) => (
              <button key={keyOf(r)} disabled={r.doc === 'forge-talk'} onClick={() => open(r)}>
                <strong>{r.label}</strong>
                <span>{r.text.slice(0, 144)}</span>
              </button>
            ))}
            {!refs.length && <p>没有额外引用。</p>}
            {frameCue && e !== frameCue && (
              <>
                <h3>{frameCue.interrupted ? '评委举手打断' : '接下来的追问'}</h3>
                <p>{frameCue.text}</p>
              </>
            )}
            {e.hint && <p>{e.hint}</p>}
            {e.kind === 'question' && available && <Assign cue={e} />}
          </aside>
        </div>
        <div className="rp-track" aria-label="发言时间轴">
          <div>
            {ev.map((x, i) => (
              <button
                key={i}
                aria-label={labels[x.kind] + ' ' + (i + 1)}
                title={secondsText(x.elapsed) + '　' + x.text.slice(0, 70)}
                className={'cue-' + x.kind}
                aria-current={i === index ? 'step' : undefined}
                onClick={() => move(i)}
              >
                <span>{x.interrupted ? '举手提问' : labels[x.kind]}</span>
                <small>{x.by.name}</small>
                <time>{secondsText(x.elapsed)}</time>
              </button>
            ))}
          </div>
          <input
            type="range"
            aria-label="定位发言"
            aria-valuetext={
              '第 ' + (index + 1) + ' 段，' + labels[e.kind] + '，' + secondsText(e.elapsed)
            }
            min={0}
            max={Math.max(0, ev.length - 1)}
            value={index}
            onChange={(x) => move(+x.target.value)}
          />
        </div>
        <div className="rp-controls">
          <div>
            <button aria-label="上一段" disabled={!index} onClick={() => move(index - 1)}>
              <ChevronLeft size={18} />
            </button>
            <button
              className="rp-play"
              aria-label={auto ? '暂停' : '逐句播放'}
              onClick={() => {
                if (index === ev.length - 1) move(0)
                show(false)
                play(!auto)
              }}
            >
              {auto ? <Pause size={17} /> : <Play size={17} />}
            </button>
            <button
              aria-label="下一段"
              disabled={index === ev.length - 1}
              onClick={() => move(index + 1)}
            >
              <ChevronRight size={18} />
            </button>
            <span>
              {secondsText(e.elapsed)}　·　{index + 1} / {ev.length} 段
            </span>
            <select aria-label="回放速度" value={speed} onChange={(ev) => rate(+ev.target.value)}>
              {[0.5, 1, 1.5, 2].map((x) => (
                <option key={x} value={x}>
                  ×{x}
                </option>
              ))}
            </select>
          </div>
          {can ? (
            <button
              className="btn rp-fork"
              onClick={() => {
                play(false)
                show(!branch)
                change('')
              }}
            >
              <GitFork size={15} />
              从这句{goal ? '重问' : '重答'}
            </button>
          ) : (
            <span>选择讲解、回答或自己的提问可重练</span>
          )}
        </div>
      </div>
      {branch && can && (
        <section className="card padded stack">
          <h3>试一条新的分支</h3>
          <p>原话　{e.text}</p>
          <textarea
            aria-label="新的发言"
            value={rewrite}
            placeholder="换个角度，重新说一遍…"
            maxLength={2400}
            rows={4}
            onChange={(e) => change(e.target.value)}
          />
          <ModelOption b={b} />
          <div className="row wrap">
            <button className="btn" onClick={() => change(e.text)}>
              在原话上改
            </button>
            <button
              className="btn primary"
              disabled={!rewrite.trim() || rewrite.trim() === e.text || b.busy}
              onClick={fork}
            >
              <RotateCcw size={16} />
              保存分支并{goal ? '听回答' : '听追问'}
            </button>
          </div>
        </section>
      )}
      {(t.parent || historic) && (
        <section className="rp-ab">
          <h2>
            <GitFork size={19} />
            两次说法，有什么不同？
          </h2>
          <div>
            <article>
              <span>原场　{original?.by.name ?? historic?.name}</span>
              <p>{original?.text ?? historic?.body ?? '原场已移除'}</p>
              <strong>{after?.text ?? historic?.follow ?? '没有后续发言'}</strong>
              {old && (
                <a className="link" href={'#/replay/' + b.p.id + '/' + old.id}>
                  回到原场
                </a>
              )}
            </article>
            <article>
              <span>新分支　{t.owner.id === state.actor.id ? '我' : t.owner.name}</span>
              <p>{ev[point]?.text}</p>
              <strong>{ev[point + 1]?.text}</strong>
              {!t.ended && available && (
                <a className="link" href={'#/stage/' + b.p.id + '/' + t.id}>
                  沿这条分支继续 <CornerDownRight size={15} />
                </a>
              )}
            </article>
          </div>
        </section>
      )}
      {goal && (
        <section className="card padded stack">
          <h2>我的评委复盘</h2>
          <p>
            提出 {questions.length} 个问题 · {labelsByRole.size} 个视角
          </p>
          {(['tech', 'product', 'data'] as const).map((r) => (
            <div className="rp-insight" key={r}>
              <strong>{judge(r).title}</strong>
              <p>
                {labelsByRole.has(r)
                  ? questions
                      .filter((q) => q.role === r)
                      .map((q) => q.text)
                      .join('　')
                  : '下一次可以从这里问起　' + judge(r).bio}
              </p>
            </div>
          ))}
          {ev
            .filter((x, i) => x.kind === 'student' && ev[i - 1]?.kind === 'judge' && x.hint)
            .slice(-2)
            .map((x, i) => (
              <p key={i}>{x.hint}</p>
            ))}
        </section>
      )}
      <h2>全部片段</h2>
      <div className="rp-records card">
        {ev.map((x, i) => (
          <button
            className="rp-record"
            key={i}
            aria-current={index === i ? 'step' : undefined}
            onClick={() => {
              move(i)
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
          >
            <time>{secondsText(x.elapsed)}</time>
            <div>
              <strong>
                {labels[x.kind]}　·　{x.by.name}
              </strong>
              <p>{x.text}</p>
            </div>
            <ChevronRight size={15} />
          </button>
        ))}
      </div>
    </>
  )
}
