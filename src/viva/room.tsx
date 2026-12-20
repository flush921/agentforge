import Image from 'next/image'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  Check,
  ArrowRight,
  ArrowUpRight,
  Box,
  Camera,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  FilePenLine,
  History,
  Image as Photo,
  LoaderCircle,
  Maximize2,
  MessageSquareText,
  Minimize2,
  Paperclip,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  Lightbulb,
  List,
  Volume2,
  Sparkles,
} from 'lucide-react'
import {
  judge,
  judges,
  lastQuestion,
  verdicts,
  resolved,
  type LinkRef,
  type Role,
  type Issue,
  type Answer,
} from '@/defense/core'
import { templateAnswer } from '@/defense/examples'
import { stamp } from '@/defense/document'
import {
  useProject,
  useViva,
  go,
  Face,
  Status,
  Segments,
  IconButton,
  Modal,
  Empty,
  To,
  fmt,
} from './shared'
import { pathFor } from './client'
import { Citations, NoMaterials, EvidencePicker } from './evidence'
import { OpenLab } from './calculation'
import { Challenge, ModelNote } from './project'
import { TaskForm } from './team'
import { ReadAloud, VoiceInput } from './voice'
import type { Stage } from './stage'
import { qualityLabel } from './stage-view'

function Theater({
  role,
  speaking,
  choose,
  question,
  index,
  total,
  step,
  onSpeak,
}: {
  role: Role
  speaking: boolean
  choose: (r: Role) => void
  question: string
  index: number
  total: number
  step: (n: number) => void
  onSpeak: (value: boolean) => void
}) {
  const [quality, qualityTo] = useState<keyof typeof qualityLabel>('loading')
  const [close, detail] = useState(false)
  const [large, expand] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const target = useRef<HTMLDivElement>(null)
  const controller = useRef<Stage | null>(null)
  const latest = useRef({ role, speaking, choose, close })
  const interactive = quality === 'loading' || quality === 'ready'
  useEffect(() => {
    latest.current = { role, speaking, choose, close }
    controller.current?.focus(role)
    controller.current?.speak(speaking)
    controller.current?.closeup(close)
  }, [role, speaking, choose, close])
  useEffect(() => {
    if (!interactive) return
    let current = true
    const fallback = () => {
      if (current) qualityTo('failed')
    }
    import('./stage')
      .then(({ mount }) => {
        if (current && canvas.current) {
          const scene = mount(
            canvas.current,
            latest.current.role,
            (id) => latest.current.choose(id),
            fallback,
          )
          controller.current = scene
          scene.speak(latest.current.speaking)
          scene.closeup(latest.current.close)
          qualityTo('ready')
        }
      })
      .catch(fallback)
    return () => {
      current = false
      controller.current?.dispose()
      controller.current = null
    }
  }, [interactive])
  useEffect(() => {
    const fn = () => expand(document.fullscreenElement === target.current)
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) expand(false)
    }
    document.addEventListener('fullscreenchange', fn)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('fullscreenchange', fn)
      document.removeEventListener('keydown', escape)
    }
  }, [])
  async function full() {
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => expand(false))
    else if (large) expand(false)
    else if (target.current?.requestFullscreen)
      await target.current.requestFullscreen().catch(() => expand((v) => !v))
    else expand((v) => !v)
  }
  return (
    <div className={'theater ' + (large ? 'expanded' : '')} ref={target}>
      <div className="stage-window">
        {quality !== 'ready' && (
          <div className="still">
            <Image
              src="/viva/panel.png"
              alt="三位模拟评委"
              fill
              sizes="(max-width:900px) 100vw, 735px"
              loading="eager"
            />
            {judges.map((j) => (
              <button key={j.id} aria-label={'选择' + j.name} onClick={() => choose(j.id)} />
            ))}
          </div>
        )}
        {interactive && (
          <canvas className={quality} aria-label="交互式三维答辩厅，下方可切换评委" ref={canvas} />
        )}
        <div className="venue-tags">
          <span>
            {quality === 'loading' ? (
              <LoaderCircle className="spin" size={14} />
            ) : quality === 'ready' ? (
              <Box size={14} />
            ) : (
              <Photo size={14} />
            )}
            {qualityLabel[quality]}
          </span>
        </div>
        <div className="scene-tools">
          {quality === 'ready' && (
            <IconButton
              icon={Camera}
              className={close ? 'on' : ''}
              label={close ? '全景镜头' : '聚焦当前评委'}
              onClick={() => detail(!close)}
            />
          )}
          <IconButton
            icon={interactive ? Photo : Box}
            label={interactive ? '切换到插画视图' : '启用 3D 场景'}
            onClick={() => qualityTo(interactive ? 'still' : 'loading')}
          />
          <IconButton
            icon={large ? Minimize2 : Maximize2}
            label={large ? '退出全屏' : '全屏场景'}
            onClick={full}
          />
        </div>
      </div>
      <div className="jury">
        {judges.map((j) => (
          <button key={j.id} onClick={() => choose(j.id)} aria-pressed={role === j.id}>
            <Face id={j.id} size={39} />
            <span>
              <strong>{j.name}</strong>
              <small>{j.title}</small>
            </span>
            {j.id === role && (speaking ? <Volume2 size={16} /> : <span className="dot" />)}
          </button>
        ))}
      </div>
      {large && (
        <div className="stage-caption">
          <div className="row apart wrap">
            <strong>
              {judge(role).name} · {judge(role).title}
            </strong>
            <div className="row">
              <ReadAloud text={question} role={role} speaking={speaking} onSpeak={onSpeak} />
              <IconButton
                icon={ChevronLeft}
                label="全屏上一题"
                onClick={() => step(index - 1)}
                disabled={!index}
              />
              <span>
                {index + 1} / {total}
              </span>
              <IconButton
                icon={ChevronRight}
                label="全屏下一题"
                onClick={() => step(index + 1)}
                disabled={index >= total - 1}
              />
            </div>
          </div>
          <h2 aria-live="polite" key={question}>
            {question}
          </h2>
        </div>
      )}
    </div>
  )
}

function Queue({ issue }: { issue: string }) {
  const p = useProject()
  const { show } = useViva()
  return (
    <Modal title="本轮答辩清单" desc={p.title + ' · ' + p.issues.length + ' 个问题'} width={560}>
      <div className="queue">
        {p.issues.map((q, i) => (
          <a
            key={q.id}
            href={'#/' + pathFor(p.id, 'room', q.id)}
            aria-current={q.id === issue ? 'true' : undefined}
            onClick={() => show(null)}
          >
            <span>{String(i + 1).padStart(2, '0')}</span>
            <Face id={q.role} size={33} />
            <strong className="flex1">{q.title}</strong>
            <Status status={q.status} />
          </a>
        ))}
      </div>
      <div className="actions">
        <button className="btn" onClick={() => show(<Challenge />)}>
          添加追问
        </button>
        <a className="btn primary" onClick={() => show(null)} href={'#/' + pathFor(p.id, 'report')}>
          结束并查看复盘
        </a>
      </div>
    </Modal>
  )
}
export function Room() {
  const p = useProject()
  const { route, show } = useViva()
  const first = p.issues.find((q) => !resolved(q)) ?? p.issues[0]
  const [start] = useState(first?.id)
  const [speaking, speak] = useState(false)
  const q = p.issues.find((x) => x.id === (route.item ?? start)) ?? first
  if (!p.documents.length) return <NoMaterials />
  if (!q)
    return (
      <Empty title="当前版本还没有答辩问题">
        <To path={pathFor(p.id)}>回评审台生成问题</To>
      </Empty>
    )
  const i = p.issues.indexOf(q)
  const question = lastQuestion(p, q)
  const follow = question !== q.question
  const goTo = (v: number) => go(pathFor(p.id, 'room', p.issues[v]!.id))
  const pick = (role: Role) => {
    const options = p.issues.filter((x) => x.role === role)
    const picked =
      (q.role === role
        ? options[(options.indexOf(q) + 1) % options.length]
        : options.find((x) => !resolved(x))) ?? options[0]
    if (picked) goTo(p.issues.indexOf(picked))
    else show(<Challenge initial={role} />)
  }
  const done = p.issues.filter(resolved).length
  const last = p.answers.findLast((a) => a.issue === q.id && a.revisionNumber === p.revision)
  const next = (i + 1) % p.issues.length
  const pending = [...p.issues.slice(i + 1), ...p.issues.slice(0, i)].find((x) => !resolved(x))
  return (
    <div className="room-layout">
      <section className="stage-column">
        <div className="card theater-card">
          <Theater
            role={q.role}
            choose={pick}
            speaking={speaking}
            question={question}
            index={i}
            total={p.issues.length}
            step={goTo}
            onSpeak={speak}
          />
          <div className="prompt">
            <div className="row apart">
              <div className="row">
                <span className="chip">{follow ? '评委追问' : '评委提问'}</span>
                <strong>{judge(q.role).name}</strong>
              </div>
              <ReadAloud text={question} role={q.role} speaking={speaking} onSpeak={speak} />
            </div>
            {follow && (
              <details className="more">
                <summary>查看最初的问题</summary>
                <p>{q.question}</p>
              </details>
            )}
            <h2>{question}</h2>
            <div className="row between wrap">
              <div className="row">
                <button className="link" onClick={() => show(<Queue issue={q.id} />)}>
                  <List size={17} />第 {i + 1} / {p.issues.length} 题
                </button>
                <IconButton
                  icon={ChevronLeft}
                  label="上一题"
                  onClick={() => goTo(i - 1)}
                  disabled={i === 0}
                />
                <IconButton
                  icon={ChevronRight}
                  label="下一题"
                  onClick={() => goTo(i + 1)}
                  disabled={i >= p.issues.length - 1}
                />
              </div>
              <div className="row">
                {q.check && <OpenLab check={q.check} />}
                <button className="btn small" onClick={() => show(<TaskForm issue={q.id} />)}>
                  <ClipboardCheck size={15} />
                  转为任务
                </button>
              </div>
            </div>
          </div>
        </div>
        <div className="room-progress">
          <span className="row">
            <Check size={16} />
            {done} / {p.issues.length} 已澄清或修订
          </span>
          <span>
            <i style={{ width: (done / p.issues.length) * 100 + '%' }} />
          </span>
          <To path={pathFor(p.id, 'report')}>结束并复盘</To>
        </div>
      </section>
      <Practice
        key={q.id}
        q={q}
        last={last}
        next={
          pending
            ? () => goTo(p.issues.indexOf(pending))
            : !resolved(q) && p.issues.length > 1
              ? () => goTo(next)
              : undefined
        }
      />
    </div>
  )
}
type AnswerDraft = { body: string; refs: LinkRef[]; amend: boolean; elapsed: number }
function readDraft(key: string, q: Issue): AnswerDraft {
  try {
    const s = JSON.parse(sessionStorage.getItem(key) ?? 'null') as AnswerDraft | null
    if (s && typeof s.body === 'string' && Array.isArray(s.refs) && typeof s.elapsed === 'number')
      return s
  } catch {}
  return { body: '', refs: q.refs.slice(0, 6), amend: false, elapsed: 0 }
}
function Practice({ q, last, next }: { q: Issue; last?: Answer; next?: () => void }) {
  const p = useProject()
  const {
    state: { actor, live: configured },
    run,
    busy,
    notify,
  } = useViva()
  const key = 'wb:draft:' + actor.id + ':' + q.id
  const [draft] = useState(() => readDraft(key, q))
  const [body, write] = useState(draft.body)
  const [refs, cite] = useState(draft.refs)
  const [amend, change] = useState(draft.amend)
  const [reply, setReply] = useState(!!last && !draft.body)
  const [recording, record] = useState(false)
  const [writing, begin] = useState(false)
  const [elapsed, elapsedTo] = useState(draft.elapsed)
  const [live, setModel] = useState(false)
  const [access, code] = useState('')
  const [selecting, pick] = useState(false)
  const [saved, persist] = useState(true)
  const started = useRef(0)
  const cached = useRef(elapsed)
  function pause() {
    cached.current = elapsed
    begin(false)
  }
  function start() {
    if (!writing) {
      cached.current = elapsed
      started.current = Date.now()
      begin(true)
    }
  }
  function reset() {
    cached.current = 0
    started.current = Date.now()
    elapsedTo(0)
    begin(false)
  }
  useEffect(() => {
    if (!writing) return
    const timer = setInterval(() => {
      const n = cached.current + Math.floor((Date.now() - started.current) / 1000)
      elapsedTo(Math.min(7200, n))
      if (n >= 7200) begin(false)
    }, 500)
    return () => clearInterval(timer)
  }, [writing])
  useEffect(() => {
    if (reply) return
    try {
      sessionStorage.setItem(key, JSON.stringify({ body, refs, amend, elapsed }))
    } catch {
      queueMicrotask(() => persist(false))
    }
  }, [refs, amend, elapsed, key, body, reply])
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!body.trim()) return notify('请先写下你的回答。', true)
    if (busy || recording) return
    pause()
    const result = await run({
      op: 'answer',
      issue: q.id,
      body,
      refs,
      duration: elapsed,
      amend,
      live,
      access: live ? access : undefined,
    })
    if (result?.project) {
      try {
        sessionStorage.removeItem(key)
      } catch {}
      setReply(true)
      reset()
      write('')
      code('')
      setModel(false)
    }
  }
  if (last && reply)
    return (
      <div className="card practice result">
        <div className="row apart">
          <h2>评审反馈</h2>
          <Status status={last.status} />
        </div>
        <div className={'feedback ' + last.status}>
          <div className="row">
            <Face id={q.role} size={40} />
            <strong>
              {judge(q.role).name} · {judge(q.role).title}
            </strong>
          </div>
          <h3>
            {last.status === 'justified'
              ? '已撤回这条质疑'
              : last.status === 'revised'
                ? '已记录你的修订'
                : '还需要补充依据'}
          </h3>
          <p>{last.note}</p>
          {last.follow && (
            <div className="follow">
              <strong>继续追问</strong>
              <p>{last.follow}</p>
            </div>
          )}
        </div>
        <small>
          {last.mode === 'model' ? '模型复核' : '本地规则复核'} · {fmt(last.at)} ·{' '}
          {stamp(last.duration)}
        </small>
        {last.basis && <p className="hint">{last.basis}</p>}
        <details className="more">
          <summary>查看{last.name}的回答和引文</summary>
          <p className="prose">{last.body}</p>
          <Citations refs={last.refs} compact />
        </details>
        <div className="stack tight practice-actions">
          <button
            className={'btn ' + (last.status === 'refine' ? 'primary' : '')}
            onClick={() => {
              setReply(false)
              if (!body) {
                const resume = last.status === 'refine' && last.by === actor.id
                write(resume ? last.body : '')
                cite(resume ? last.refs.slice(0, 6) : q.refs.slice(0, 6))
                if (!resume) change(false)
              }
            }}
          >
            <RefreshCw size={16} />
            {body ? '继续编辑草稿' : last.status === 'refine' ? '补充回答' : '重新练习'}
          </button>
          {next ? (
            <button className={'btn ' + (last.status === 'refine' ? '' : 'primary')} onClick={next}>
              换一道题
              <ArrowRight size={16} />
            </button>
          ) : (
            <To path={pathFor(p.id, 'report', last.id)} bold>
              查看复盘报告
            </To>
          )}
        </div>
      </div>
    )
  const builtin =
    q.check?.kind === 'accuracy' || q.check?.kind === 'cost' ? q.check.kind : undefined
  const desc = amend
    ? '写出准备替换原文的新表述，保留必要的数据和适用范围。'
    : '说出你的结论，引用资料解释理由，再说明适用条件…'
  return (
    <form onSubmit={submit} className="card practice">
      <div className="row apart">
        <h2>我的回答</h2>
        <div className="timer row">
          <Clock3 size={16} />
          <output>{stamp(elapsed)}</output>
          <IconButton
            label={writing ? '暂停计时' : '开始计时'}
            icon={writing ? Pause : Play}
            onClick={writing ? pause : start}
          />
          <IconButton label="重置计时" icon={RotateCcw} onClick={reset} />
        </div>
      </div>
      <Segments
        label="答辩方式"
        items={[
          ['explain', '解释原结论'],
          ['amend', '修订原结论'],
        ]}
        value={amend ? 'amend' : 'explain'}
        choose={(v) => change(v === 'amend')}
      />
      {last && (
        <button
          type="button"
          className="link"
          disabled={busy || recording}
          onClick={() => {
            pause()
            setReply(true)
          }}
        >
          <History size={15} />
          上轮反馈 · {verdicts[last.status]}
        </button>
      )}
      <div className="writing">
        <textarea
          placeholder={desc}
          maxLength={5000}
          aria-label={amend ? '修订陈述' : '答辩内容'}
          required
          rows={6}
          value={body}
          onChange={(e) => {
            write(e.target.value)
            start()
          }}
        />
        <div className="row apart">
          <span>
            {saved ? (body ? '草稿已存本标签页' : '输入时自动计时') : '当前浏览器未保存草稿'}
          </span>
          <span>{body.length} / 5000</span>
        </div>
      </div>
      <VoiceInput
        append={(v) => write((s) => (s + v).slice(0, 5000))}
        start={start}
        blocked={busy}
        onBusy={record}
      />
      <div className="row apart">
        <h4 className="row">
          <Paperclip size={16} />
          回答依据 <small>{refs.length} / 6</small>
        </h4>
        <button className="link" type="button" onClick={() => pick(true)}>
          调整引用
          <ArrowUpRight size={15} />
        </button>
      </div>
      {refs.length ? (
        <Citations refs={refs} query={q.question} compact />
      ) : (
        <p className="hint">未关联原文。评委会要求补充证据。</p>
      )}
      {selecting && <EvidencePicker refs={refs} setRefs={cite} close={() => pick(false)} />}
      <details className="hint-guide">
        <summary>
          <Lightbulb size={16} />
          答题提示{builtin ? '与示范' : ''}
        </summary>
        <p>{q.advice}</p>
        {builtin && (
          <button
            type="button"
            className="link"
            disabled={busy || !!body.trim()}
            onClick={() => {
              write(templateAnswer(builtin))
              cite(q.refs)
              change(false)
              start()
            }}
          >
            填入示范回答
          </button>
        )}
        {builtin && !!body.trim() && <small>清空输入后可填入。</small>}
      </details>
      <div className="practice-actions stack tight">
        <div className="model-switch row apart">
          <span className="row">
            {live ? <Sparkles size={16} /> : <MessageSquareText size={15} />}
            {live ? 'AI 复核' : '本地规则复核'}
          </span>
          {configured ? (
            <label className="row">
              <input type="checkbox" checked={live} onChange={(e) => setModel(e.target.checked)} />
              启用 AI
            </label>
          ) : (
            <small>模型未启用</small>
          )}
        </div>
        {live && (
          <ModelNote access={access} set={code}>
            同时会发送本题前两轮回答摘要。
          </ModelNote>
        )}
        <button type="submit" className="btn primary" disabled={busy || recording || !body.trim()}>
          {busy ? (
            <LoaderCircle size={17} className="spin" />
          ) : amend ? (
            <FilePenLine size={16} />
          ) : (
            <Send size={16} />
          )}
          {live ? '同意并' : ''}
          {amend ? '提交修订稿' : '提交回答'}
        </button>
      </div>
    </form>
  )
}
