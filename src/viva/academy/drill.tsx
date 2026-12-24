import { useState, useEffect } from 'react'
import {
  ArrowRight,
  Check,
  ChevronLeft,
  Clock3,
  CornerDownRight,
  Hand,
  RefreshCw,
  RotateCcw,
  Undo2,
} from 'lucide-react'
import { challenges, mission, stationOf, type Challenge } from '@/defense/academy/trail'
import { secondsText } from '@/defense/rehearsal'
import { judge } from '@/defense/core'
import type { RecordEntry } from '@/defense/academy/state'
import { Empty, Face, useViva } from '../shared'
import { VoiceInput } from '../voice'
import { Speech } from '../speech'
import { chime } from '../glass-audio'
import { Mentor, type School } from './common'
import { types } from './trail'
import './drill.css'

export function Drill({ s, id }: { s: School; id?: string }) {
  const [n, restart] = useState(0)
  const d = mission(id)
  return d ? (
    <Attempt key={n} d={d} retry={() => restart(n + 1)} s={s} />
  ) : (
    <Empty title="找不到这一关">
      <a href="#/academy/trail">回到地图</a>
    </Empty>
  )
}
function Attempt({ d, retry, s }: { d: Challenge; retry: () => void; s: School }) {
  const { notify } = useViva()
  const station = stationOf(d.station)!
  const next = challenges[challenges.indexOf(d) + 1]
  const person = judge(d.role)
  const [body, write] = useState('')
  const [mic, record] = useState(false)
  const [began, begin] = useState(0)
  const [elapsed, tick] = useState(0)
  const [selected, select] = useState<number[]>([])
  const [review, ready] = useState(false)
  const [result, save] = useState<RecordEntry>()
  const [twist, interrupt] = useState(false)
  const active = !!began && !review && !result
  const time = d.seconds - elapsed
  const oral = !d.choices
  const choices = d.choices ?? []
  const sequence = d.type === 'order' ? [2, 0, 3, 1] : choices.map((_, i) => i)
  const blocked = (d.forbid ?? []).filter((x) => body.toLowerCase().includes(x.toLowerCase()))
  const old = s.data.attempts.find((r) => r.item === d.id)
  const reveal = twist || elapsed >= 13
  useEffect(() => {
    if (!active || !d.seconds) return
    const timer = window.setInterval(
      () => tick(Math.min(3600, Math.floor((performance.now() - began) / 1000))),
      250,
    )
    return () => clearInterval(timer)
  }, [active, began, d.seconds])
  function start() {
    if (!began) begin(performance.now())
  }
  function choose(i: number) {
    chime('pick', i / 4)
    if (d.type === 'pick') select([i])
    else select((v) => (v.includes(i) ? v.filter((x) => x !== i) : [...v, i]))
  }
  function finish() {
    if (d.twist && !reveal) {
      interrupt(true)
      notify('评委有一个临时问题，接着讲完再自评。')
      return
    }
    ready(true)
  }
  async function submit(mark: 'again' | 'ok') {
    const res = await s.act({
      kind: 'attempt',
      item: d.id,
      result: mark,
      elapsed,
      text: body,
      choices: selected,
    })
    if (res?.attempts[0]) {
      save(res.attempts[0])
      chime(res.attempts[0].result === 'ok' ? 'on' : 'return')
    }
  }
  return (
    <section className="ad">
      <header className="ac-row">
        <a className="link" href={'#/academy/trail/' + station.id}>
          <ChevronLeft size={15} />
          {station.place} · {station.title}
        </a>
        <div className="ad-dots">
          {station.drills.map((c, i) => (
            <a
              key={c.id}
              title={c.title}
              href={'#/academy/drill/' + c.id}
              aria-current={c === d ? 'step' : undefined}
              className={s.data.passes.includes(c.id) ? 'done' : ''}
            >
              {i + 1}
            </a>
          ))}
        </div>
      </header>
      <div className="ad-desk">
        <aside className="ad-prompt">
          <div className="ac-row">
            <span>
              {types[d.type]}挑战　/　第 {challenges.indexOf(d) + 1} 关
            </span>
            <Clock3 size={18} />
          </div>
          <h2>{d.title}</h2>
          <p>{d.scene}</p>
          <div className="ad-hourglass">
            <svg viewBox="0 0 160 160" aria-hidden="true">
              <circle cx="80" cy="80" r="71" stroke="#ffffff25" fill="none" strokeWidth="3" />
              <circle
                cx="80"
                cy="80"
                r="71"
                stroke="currentColor"
                strokeWidth="5"
                fill="none"
                strokeLinecap="round"
                strokeDasharray="446"
                strokeDashoffset={
                  oral
                    ? 446 * Math.min(1, elapsed / d.seconds)
                    : 446 * (1 - selected.length / (d.type === 'pick' ? 1 : choices.length))
                }
              />
            </svg>
            <strong>
              {oral
                ? secondsText(Math.max(0, time))
                : selected.length + ' / ' + (d.type === 'pick' ? 1 : choices.length)}
            </strong>
            <small>
              {oral ? (time < 0 ? '已超时' : active ? '剩余时间' : '目标时限') : '已选择'}
            </small>
          </div>
          <div className="ad-judge">
            <Face id={d.role} size={46} />
            <div>
              <strong>{person.name}</strong>
              <span>{person.title}</span>
            </div>
            <Speech key={d.id} text={d.task} role={d.role} />
          </div>
        </aside>
        <div className="ac-panel ad-response">
          <h3>{d.task}</h3>
          {oral ? (
            <>
              <small>输入或录音后开始计时。完成时请提交文字，录音可以在本机回听。</small>
              {d.forbid && (
                <div className="ad-forbid">
                  <span>避开这些词</span>
                  {d.forbid.map((x) => (
                    <b key={x} className={blocked.includes(x) ? 'caught' : ''}>
                      {x}
                    </b>
                  ))}
                </div>
              )}
              {d.twist && (
                <div className={'ad-twist' + (reveal ? ' show' : '')} aria-live="polite">
                  <Hand size={17} />
                  {reveal ? d.twist : '讲解时可能遇到临场追问'}
                  {began && !reveal && (
                    <button className="link" onClick={() => interrupt(true)}>
                      现在揭晓
                    </button>
                  )}
                </div>
              )}
              <textarea
                rows={6}
                aria-label="我的挑战回答"
                placeholder="像在现场一样，直接对评委说…"
                value={body}
                disabled={review || !!result || s.busy}
                maxLength={2000}
                onChange={(e) => {
                  start()
                  write(e.target.value)
                }}
              />
              <VoiceInput
                blocked={review || !!result || s.busy}
                append={(t) => write((v) => (v + t).slice(0, 2000))}
                onBusy={record}
                start={start}
              />
              {!review && !result && (
                <div className="row wrap">
                  <button className="btn primary" disabled={mic || !body.trim()} onClick={finish}>
                    讲完了 <ArrowRight size={15} />
                  </button>
                  {!began && (
                    <button className="link" onClick={start}>
                      先开始计时
                    </button>
                  )}
                </div>
              )}
              {review && !result && (
                <div className="ad-feedback">
                  <strong>对照要点，给自己复盘</strong>
                  <p>{d.check}</p>
                  {(!!blocked.length || time < 0) && (
                    <small>
                      {time < 0 ? '本次超过时限。' : '本次包含限制词。'}可以保存本次练习再重来。
                    </small>
                  )}
                  <div className="row wrap">
                    <button className="btn" disabled={s.busy} onClick={() => submit('again')}>
                      标记再练
                    </button>
                    <button
                      className="btn primary"
                      disabled={s.busy || !!blocked.length || time < 0}
                      onClick={() => submit('ok')}
                    >
                      <Check size={15} />
                      自评已做到
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              {d.type === 'order' && (
                <div className="ad-seq">
                  {selected.length ? (
                    selected.map((i, n) => (
                      <div key={i}>
                        <b>{n + 1}</b>
                        {choices[i]}
                      </div>
                    ))
                  ) : (
                    <p>在下方选择第一步</p>
                  )}
                </div>
              )}
              {sequence.map((i) => (
                <button
                  disabled={!!result || s.busy}
                  className="ad-option"
                  key={i}
                  aria-pressed={selected.includes(i)}
                  onClick={() => choose(i)}
                >
                  <span>
                    {d.type === 'order'
                      ? selected.includes(i)
                        ? selected.indexOf(i) + 1
                        : '+'
                      : String.fromCharCode(65 + i)}
                  </span>
                  {choices[i]}
                  {selected.includes(i) && <Check size={17} />}
                </button>
              ))}
              {!result && (
                <div className="row wrap">
                  <button
                    onClick={() => submit('ok')}
                    disabled={
                      s.busy || selected.length !== (d.type === 'pick' ? 1 : choices.length)
                    }
                    className="btn primary"
                  >
                    核对答案 <ArrowRight size={15} />
                  </button>
                  {d.type === 'order' && (
                    <button
                      className="link"
                      disabled={!selected.length}
                      onClick={() => select((v) => v.slice(0, -1))}
                    >
                      <Undo2 size={14} />
                      撤销上一步
                    </button>
                  )}
                </div>
              )}
            </>
          )}
          {result && (
            <section className="ad-feedback" aria-live="polite">
              <h3>
                {result.result === 'ok'
                  ? oral
                    ? '已记录自评 · 本关完成'
                    : '回答正确 · 本关完成'
                  : '已加入再练记录'}
              </h3>
              <p>{d.check}</p>
              {d.type === 'pick' && <strong>参考选择　{choices[d.answer!]}</strong>}
              {d.type === 'order' && <strong>参考顺序　{choices.join(' → ')}</strong>}
              <div className="row wrap">
                <button className="link" onClick={retry}>
                  <RotateCcw size={15} />
                  重来
                </button>
                <a
                  className="btn primary"
                  href={next ? '#/academy/drill/' + next.id : '#/academy/record'}
                >
                  {next ? '下一关' : '查看学习足迹'}
                  <ArrowRight size={15} />
                </a>
              </div>
            </section>
          )}
          {!result && began !== 0 && (
            <button className="link" disabled={mic || s.busy} onClick={retry}>
              <RefreshCw size={14} />
              清空重来
            </button>
          )}
        </div>
      </div>
      {oral && (review || !!result) && <Mentor s={s} item={d.id} student={body} role={d.role} />}
      <div className="ac-row">
        <a className="link" href={'#/academy/lesson/' + station.unit}>
          <CornerDownRight size={16} />
          回到配套课程
        </a>
        <a href="#/rehearse" className="link">
          换自己的作品排练 <ArrowRight size={16} />
        </a>
      </div>
      {old && !result && (
        <details className="ac-panel">
          <summary>查看最近一次练习</summary>
          <p>{old.body || old.choices.map((x) => choices[x]).join(' → ')}</p>
        </details>
      )}
    </section>
  )
}
