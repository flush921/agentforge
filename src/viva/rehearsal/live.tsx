import { useEffect, useState, useRef } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  Check,
  Hand,
  ClipboardPlus,
  ArrowRightLeft,
  Flag,
  NotebookPen,
  Send,
  Clock3,
  LoaderCircle,
  Mic,
  RotateCcw,
} from 'lucide-react'
import { judges, judge, type Role } from '@/defense/core'
import {
  modes,
  secondsText,
  decks,
  currentPage,
  canIntroduce,
  pendingCue,
  noteKey,
  type Take,
  type RehearsalAction,
  type RehearsalState,
  type Cue,
} from '@/defense/rehearsal'
import { go, useViva, Face, Empty, Modal } from '../shared'
import { Scene } from '../scene'
import { chime } from '../glass-audio'
import { Speech } from '../speech'
import { VoiceInput } from '../voice'
import { TaskForm } from '../team'
import { callChannel } from '../channel'
import { Top, ModelOption, type Booth } from './kit'
import { Projection } from './projection'

type Action = Extract<RehearsalAction, { kind: 'turn' }>['act']
export const origins = {
  person: '本人提交',
  rule: '本地练习',
  model: '现场生成',
  fallback: '模型未返回可用结果 · 本地练习',
}
function Notes({ b, doc, page }: { b: Booth; doc: string; page: number }) {
  const { state, notify } = useViva()
  const key = noteKey(doc, page),
    initial = b.value?.notes[key] ?? ''
  const [body, write] = useState(initial)
  const [saving, wait] = useState(false)
  const [stored, remember] = useState(initial)
  const control = useRef<AbortController | null>(null)
  useEffect(
    () => () => {
      control.current?.abort()
    },
    [],
  )
  async function save() {
    control.current = new AbortController()
    wait(true)
    try {
      const result = await callChannel<RehearsalState>(
        state.actor.id,
        {
          op: 'rehearsal',
          pid: b.p.id,
          action: { kind: 'note', doc, page, revision: b.p.revision, text: body },
        },
        control.current.signal,
      )
      b.set((old) => (old ? { ...old, notes: result.notes } : old))
      remember(result.notes[key] ?? '')
      write(result.notes[key] ?? '')
      notify('已保存本页的个人备注')
    } catch {
      if (!control.current.signal.aborted) notify('未能保存备注，请再试一次。', true)
    } finally {
      wait(false)
    }
  }
  return (
    <details className="rp-notes">
      <summary>
        <NotebookPen size={16} /> 演讲者备注 <small>仅自己可见</small>
      </summary>
      <textarea
        aria-label="演讲者备注"
        placeholder="记下本页要讲的例子、演示动作或过渡句…"
        rows={3}
        maxLength={3200}
        disabled={saving}
        value={body}
        onChange={(e) => write(e.target.value)}
      />
      <button className="link" disabled={saving || body === stored} onClick={save}>
        <Check size={15} />
        {body === stored ? '已同步' : '保存本页备注'}
      </button>
    </details>
  )
}
export function Assign({ cue }: { cue: Cue }) {
  const { show } = useViva()
  return (
    <button
      className="link"
      onClick={() =>
        show(<TaskForm preset={('排练第 ' + (cue.page + 1) + ' 页 · ' + cue.text).slice(0, 160)} />)
      }
    >
      <ClipboardPlus size={15} />
      加入团队整改
    </button>
  )
}
function useTimer(elapsed: number, enabled: boolean) {
  const [on, run] = useState(false)
  const [seconds, set] = useState(elapsed)
  useEffect(() => {
    if (!on || !enabled) return
    let prior = performance.now()
    const timer = window.setInterval(() => {
      const now = performance.now(),
        inc = Math.floor((now - prior) / 1000)
      if (inc > 0) {
        prior += inc * 1000
        set((n) => Math.min(86400, Math.max(n, elapsed) + inc))
      }
    }, 250)
    return () => clearInterval(timer)
  }, [on, enabled, elapsed])
  return { on, run, time: Math.max(elapsed, seconds) }
}
function draftAt(key: string) {
  try {
    return sessionStorage.getItem(key) ?? ''
  } catch {
    return ''
  }
}
export function Live({ b, t }: { b: Booth; t: Take }) {
  const {
    state: { actor },
    notify,
    show,
  } = useViva()
  const doc = decks(b.p).find((d) => d.id === t.doc)
  const page = currentPage(t)
  const slide = doc?.parts[page]
  const last = t.events.at(-1)
  const pending = pendingCue(t)
  const [role, pick] = useState<Role>(last?.role ?? 'tech')
  const reverse = t.mode === 'reverse',
    relay = t.mode === 'relay'
  const me =
    actor.id === t.speaker.id ||
    (actor.id === t.owner.id && !b.p.members.some((m) => m.id === t.speaker.id))
  const [rec, record] = useState(false)
  const [target, choose] = useState('')
  const [defer, postpone] = useState(0)
  const [view, setView] = useState(reverse)
  const key = 'wb:draft:' + actor.id + ':stage:' + t.id
  const [say, write] = useState(() => draftAt(key))
  const { refresh } = b
  const { on, run, time } = useTimer(last?.elapsed ?? 0, me && !b.busy)
  const expired = t.mode === 'sprint' && time >= t.seconds
  const sealed = expired && !pending
  const [startAt, begin] = useState(last?.elapsed ?? 0)
  const raise =
    t.mode === 'stress' &&
    !pending &&
    on &&
    (time - startAt >= 16 || say.trim().length >= 50) &&
    time >= defer
  useEffect(() => {
    if (raise && !rec) chime('seat')
  }, [raise, rec])
  const hold = rec || b.busy || !me
  const waiting = !!pending
  const speaker = pending?.role ?? role
  const partner = t.events.findLast((e) => e.kind !== 'handoff')?.kind === 'partner'
  const deferred = t.events.flatMap((cue, index) => {
    if (cue.kind !== 'question') return []
    const reaction = t.events.slice(index + 1).find((e) => !['partner', 'handoff'].includes(e.kind))
    return reaction?.kind === 'pass' &&
      !t.events.slice(index + 1).some((x) => x.kind === 'question' && x.text === cue.text)
      ? [{ cue, index }]
      : []
  })
  useEffect(() => {
    try {
      if (say) sessionStorage.setItem(key, say)
      else sessionStorage.removeItem(key)
    } catch {}
  }, [say, key])
  useEffect(() => {
    if (!relay || me) return
    const timer = setInterval(() => {
      if (!document.hidden) void refresh(true)
    }, 4800)
    return () => clearInterval(timer)
  }, [relay, me, refresh])
  if (!doc || !slide || b.p.revision !== t.revision)
    return (
      <Empty title="材料版本已有变化" desc="原场保留在历史记录中。">
        <a href={'#/replay/' + b.p.id + '/' + t.id} className="btn">
          回看这一场
        </a>
      </Empty>
    )
  const enter = (text: string) => {
    if (!say && text) begin(time)
    write(text.slice(0, 2400))
    if (text) run(true)
  }
  async function send(act: Action, x?: number) {
    const include = ['present', 'ask', 'answer', 'judge', 'finish'].includes(act)
    const result = await b.act({
      kind: 'turn',
      take: t.id,
      rev: t.rev,
      page: act === 'next' ? x! : page,
      elapsed: time,
      role: speaker,
      say: include ? say : '',
      act,
      speaker: act === 'handoff' ? target : undefined,
      index: act === 'return' ? x : undefined,
      interrupted: raise && act === 'ask',
    })
    if (!result?.take) return
    if (include || act === 'end') write('')
    begin(time)
    postpone(0)
    if (act === 'end') go('replay/' + b.p.id + '/' + t.id)
    else run(!['handoff', 'partner'].includes(act))
  }
  function next(n: number) {
    if (say.trim()) {
      notify('请先提交这一段或清空输入框再翻页。', true)
      return
    }
    void send('next', n)
  }
  const projection = slide.label + '\n' + slide.text
  return (
    <div className="rp wb-space">
      <Top title={modes[t.mode][0]} back={'rehearse/' + b.p.id}>
        <span className="chip">
          {b.p.title} · V{t.revision}
        </span>
        <a className="link" href={'#/replay/' + b.p.id + '/' + t.id}>
          查看回放
        </a>
        {(me || actor.id === t.owner.id) && (
          <button
            className="btn"
            disabled={rec || b.busy}
            onClick={() =>
              show(
                <Modal
                  title="结束本场排练"
                  desc={
                    say
                      ? '输入框还有未提交的内容。结束后只保留已提交的片段。'
                      : '结束后可以在回放中从任意一次回答重新开练。'
                  }
                >
                  <div className="actions">
                    <button className="btn" onClick={() => show(null)}>
                      继续排练
                    </button>
                    <button
                      className="btn primary"
                      onClick={() => {
                        show(null)
                        void send('end')
                      }}
                    >
                      结束并回放
                    </button>
                  </div>
                </Modal>,
              )
            }
          >
            <Flag size={15} />
            结束
          </button>
        )}
      </Top>
      {b.error && (
        <div className="callout amber">
          {b.error}{' '}
          <button className="link" onClick={() => refresh()}>
            刷新本场
          </button>
        </div>
      )}
      <div className="rp-live">
        <section className="rp-desk">
          <div className="rp-live-head">
            <span>
              <i />
              {relay ? t.speaker.name + ' · 接力中' : reverse ? '评委视角' : '演讲者视图'}
            </span>
            <button
              className={'rp-clock' + (time >= t.seconds ? ' over' : '')}
              disabled={!me}
              onClick={() => run(!on)}
              aria-label={on ? '暂停计时' : '开始计时'}
            >
              {on ? <Pause size={15} /> : <Play size={15} />}{' '}
              {secondsText(t.mode === 'sprint' ? Math.abs(t.seconds - time) : time)}{' '}
              <small>
                {expired
                  ? '问答计时'
                  : t.mode === 'sprint'
                    ? '倒计时'
                    : ' / ' + secondsText(t.seconds)}
              </small>
            </button>
          </div>
          <div className="rp-meter">
            <i style={{ width: Math.min(100, (time / t.seconds) * 100) + '%' }} />
          </div>
          <Projection doc={doc} n={page} />
          <div className="rp-flip">
            <button
              aria-label="上一页"
              disabled={hold || waiting || expired || t.mode === 'single' || page === 0}
              onClick={() => next(page - 1)}
            >
              <ChevronLeft size={19} />
            </button>
            <select
              value={page}
              disabled={hold || waiting || expired || t.mode === 'single'}
              aria-label="当前投影页"
              onChange={(e) => next(+e.target.value)}
            >
              {doc.parts.map((part, i) => (
                <option key={i} value={i}>
                  {i + 1}　{part.label}
                </option>
              ))}
            </select>
            <button
              aria-label="下一页"
              disabled={
                hold || waiting || expired || t.mode === 'single' || page === doc.parts.length - 1
              }
              onClick={() => next(page + 1)}
            >
              <ChevronRight size={19} />
            </button>
          </div>
          <Notes b={b} key={noteKey(t.doc, page)} doc={t.doc} page={page} />
          {relay && (
            <div className="row wrap">
              {me ? (
                <>
                  <select
                    aria-label="下一位讲解者"
                    onChange={(e) => choose(e.target.value)}
                    value={target}
                  >
                    <option value="">选择队友</option>
                    {b.p.members
                      .filter((m) => m.id !== actor.id)
                      .map((m) => (
                        <option value={m.id} key={m.id}>
                          {m.name}
                        </option>
                      ))}
                  </select>
                  <button
                    className="btn small"
                    disabled={hold || !target || !!say}
                    onClick={() => send('handoff')}
                  >
                    <ArrowRightLeft size={15} />
                    交接
                  </button>
                  {b.p.members.length === 1 && (
                    <a href={'#/p/' + b.p.id + '/tasks'}>邀请队友加入项目</a>
                  )}
                </>
              ) : (
                <span>当前由 {t.speaker.name} 讲解，交接后自动解锁。</span>
              )}
              <button className="link" onClick={() => refresh()}>
                同步
              </button>
            </div>
          )}
          {deferred.length > 0 && (
            <details className="rp-notes">
              <summary>
                <Clock3 size={16} />
                稍后回答 · {deferred.length}
              </summary>
              {deferred.map(({ cue, index }) => (
                <p key={index}>
                  {cue.text}{' '}
                  <button
                    disabled={hold || waiting || !!say}
                    className="link"
                    onClick={() => send('return', index)}
                  >
                    回到这题
                  </button>
                </p>
              ))}
            </details>
          )}
        </section>
        <section className="rp-talk card">
          <div className="stage-window">
            <Scene
              role={speaker}
              angle={view ? 'audience' : 'panel'}
              choose={(r) => {
                if (!pending && !view && !hold) pick(r)
              }}
              projection={projection}
              speaking={view ? reverse && last?.kind === 'student' : waiting}
              raised={!view && raise}
            />
            {raise && (
              <span className="rp-signal">
                <Hand size={15} />
                {judge(speaker).title}举手
              </span>
            )}
            <button className="rp-switch" onClick={() => setView(!view)}>
              <ArrowRightLeft size={15} />
              {view ? '看评委' : '看讲台'}
            </button>
          </div>
          <div className="rp-say">
            <div className="rp-seats">
              {judges.map((j) => (
                <button
                  key={j.id}
                  aria-pressed={j.id === speaker}
                  disabled={waiting || hold}
                  onClick={() => pick(j.id)}
                >
                  <Face id={j.id} size={25} />
                  {j.title}
                </button>
              ))}
            </div>
            <div className="rp-words" aria-live="polite">
              {pending ? (
                <>
                  <span>
                    {judge(pending.role).name}　·　{origins[pending.origin]}
                  </span>
                  <h3>{pending.text}</h3>
                  <div className="row wrap">
                    <Speech key={pending.at} text={pending.text} role={pending.role} />
                    <Assign cue={pending} />
                  </div>
                </>
              ) : reverse ? (
                <>
                  <span>
                    模拟主讲　·　{last?.kind === 'student' ? origins[last.origin] : '讲稿摘录'}
                  </span>
                  <h3>{last?.kind === 'student' ? last.text : slide.text.slice(0, 150)}</h3>
                  {last?.kind === 'student' && (
                    <>
                      <p>{last.hint}</p>
                      <Speech key={last.at} role={speaker} speaker="主讲" text={last.text} />
                    </>
                  )}
                  {canIntroduce(t) && (
                    <button
                      className="link rp-open-mic"
                      disabled={hold || !!say.trim()}
                      onClick={() => send('introduce')}
                    >
                      <Mic size={15} /> 请主讲先讲这一页
                    </button>
                  )}
                </>
              ) : raise ? (
                <>
                  <div className="rp-raise-head">
                    <h3>
                      <Hand size={18} /> {judge(role).name}举手了
                    </h3>
                    <button className="link" onClick={() => postpone(time + 25)}>
                      先让我讲完
                    </button>
                  </div>
                  <p>
                    {rec
                      ? '等你结束这段录音，再请评委提问。'
                      : '可以现在停一下，也可以先讲完这一页。'}
                  </p>
                </>
              ) : expired ? (
                <>
                  <h3>
                    {say.trim()
                      ? '时间到。最后这一段将随提问一起保存。'
                      : '讲解结束，可以请评委提问了。'}
                  </h3>
                  <p>讲稿已锁定。问答环节仍然可以输入和录音。</p>
                </>
              ) : (
                <>
                  <span>{doc.name}</span>
                  <h3>
                    {last?.kind === 'answer'
                      ? '已记下这段回答，可以接着讲了。'
                      : '第 ' + (page + 1) + ' 页，准备好就开始讲。'}
                  </h3>
                  <p>{modes[t.mode][1]}</p>
                </>
              )}
              {last?.kind === 'partner' && (
                <div className="rp-partner">
                  <strong>模拟队友 · {origins[last.origin]}</strong>
                  <p>{last.text}</p>
                  <small>{last.hint}</small>
                  <Speech key={last.at} role={speaker} speaker="队友" text={last.text} />
                </div>
              )}
            </div>
            {me && (
              <>
                <textarea
                  aria-label={reverse ? '向主讲提问' : waiting ? '回答评委' : '本页讲解'}
                  maxLength={2400}
                  rows={4}
                  disabled={b.busy}
                  readOnly={sealed}
                  value={say}
                  onChange={(e) => enter(e.target.value)}
                  placeholder={
                    reverse
                      ? '就刚才的讲解，提出一个你想弄清的问题…'
                      : waiting
                        ? '把你具体做了什么讲清楚…'
                        : sealed
                          ? '本页讲解已截止'
                          : '在这里输入讲解，或用下方的语音转写。'
                  }
                />
                <VoiceInput
                  key={t.events.length}
                  deadlineReached={sealed}
                  append={(text) => {
                    run(true)
                    write((s) => (s + text).slice(0, 2400))
                  }}
                  start={() => {
                    if (!say) begin(time)
                    run(true)
                  }}
                  blocked={b.busy || (sealed && (last?.elapsed ?? 0) >= t.seconds)}
                  onBusy={record}
                />
                <div className="rp-submit">
                  {reverse ? (
                    <button
                      className="btn primary"
                      disabled={hold || !say.trim()}
                      onClick={() => send('judge')}
                    >
                      <Send size={15} />
                      向主讲提问
                    </button>
                  ) : waiting ? (
                    <>
                      <button
                        className="btn primary"
                        disabled={hold || !say.trim()}
                        onClick={() => send('answer')}
                      >
                        回答并听追问
                      </button>
                      <button
                        className="btn"
                        disabled={hold || !say.trim()}
                        onClick={() => send('finish')}
                      >
                        答完接着讲
                      </button>
                      <button
                        className="link"
                        disabled={hold || partner}
                        onClick={() => send('partner')}
                      >
                        队友试答
                      </button>
                      <button
                        className="link"
                        disabled={hold || !!say}
                        onClick={() => send('pass')}
                      >
                        稍后回答
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        className="btn primary"
                        disabled={hold || (!say.trim() && !expired && !raise)}
                        onClick={() => send(expired || raise ? 'ask' : 'present')}
                      >
                        <Mic size={15} />
                        {raise
                          ? '停下听问题'
                          : expired
                            ? '进入问答'
                            : ['talk', 'relay', 'sprint'].includes(t.mode)
                              ? '记下这一段'
                              : '讲完，听提问'}
                      </button>
                      {!expired &&
                        !raise &&
                        (!say.trim() || ['talk', 'relay', 'sprint'].includes(t.mode)) && (
                          <button className="btn" disabled={hold} onClick={() => send('ask')}>
                            请评委提问
                          </button>
                        )}
                    </>
                  )}
                  {b.busy && (
                    <button className="link" onClick={b.cancel}>
                      <LoaderCircle className="spin" size={15} />
                      取消
                    </button>
                  )}
                </div>
                <ModelOption b={b} />
              </>
            )}
          </div>
        </section>
      </div>
      <div className="row apart">
        <h2>本场记录　{t.events.length}</h2>
        <a className="link" href={'#/replay/' + b.p.id + '/' + t.id}>
          <RotateCcw size={15} />
          从某一句重答
        </a>
      </div>
      <div className="rp-records card">
        {t.events.length ? (
          t.events
            .slice()
            .reverse()
            .map((e, i) => (
              <div className="rp-record" key={t.events.length - i}>
                <time>{secondsText(e.elapsed)}</time>
                <div>
                  <strong>
                    {e.by.name} · 第 {e.page + 1} 页
                  </strong>
                  <p>{e.text}</p>
                </div>
                {e.kind === 'question' && <Assign cue={e} />}
              </div>
            ))
        ) : (
          <p>已提交的讲解和问答会保留在这里。录音仅保留在本机。</p>
        )}
      </div>
    </div>
  )
}
