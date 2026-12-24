import { TakeNote } from './campus/kit'
import { Scene } from './scene'
import { LiquidRail } from './liquid-rail'
import { quiet, restore } from './glass-audio'
import { excerpt } from '@/defense/retrieve'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  Check,
  ArrowRight,
  ArrowUpRight,
  Box,
  Presentation,
  X,
  Network,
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
  MessageCircleQuestion,
  Sparkles,
} from 'lucide-react'
import {
  judge,
  judges,
  lastQuestion,
  locate,
  keyOf,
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
  DocIcon,
  To,
  fmt,
} from './shared'
import { pathFor } from './client'
import { Citations, NoMaterials, EvidencePicker, Sheet } from './evidence'
import { OpenLab } from './calculation'
import { ModelSwitch, usePanelEntry } from './model-session'
import { Challenge, ModelNote, PreparationView } from './followup'
import { TaskForm } from './team'
import { VoiceInput } from './voice'
import type { Stage } from './stage'
import { qualityLabel, type Angle } from './stage-view'

import { Speech } from './speech'
function Theater({
  role,
  choose,
  question,
  index,
  total,
  step,
  issue,
  speaking,
}: {
  role: Role
  choose: (r: Role) => void
  question: string
  index: number
  total: number
  step: (n: number) => void
  issue: Issue
  speaking: boolean
}) {
  const p = useProject()
  const [quality, qualityTo] = useState<keyof typeof qualityLabel>('loading')
  const [angle, view] = useState<Angle>('panel')
  const [large, expand] = useState(false)
  const [still, flat] = useState(false)
  const [display, select] = useState<{ issue: string; index: number }>()
  const active = display?.issue === issue.id ? display.index : -1
  const source = active >= 0 ? issue.refs[active] : undefined
  const page = source ? locate(p.documents, source) : undefined
  const documentSource = page ? p.documents.find((d) => d.id === page.doc) : undefined
  const target = useRef<HTMLDivElement>(null)
  const api = useRef<Stage | null>(null)
  const interactive = quality === 'ready'
  useEffect(() => {
    const fn = () => expand(document.fullscreenElement === target.current)
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) expand(false)
      if (document.fullscreenElement !== target.current || e.altKey || e.ctrlKey || e.metaKey)
        return
      if (e.key === 'ArrowLeft' && index > 0) {
        e.preventDefault()
        step(index - 1)
      }
      if (e.key === 'ArrowRight' && index < total - 1) {
        e.preventDefault()
        step(index + 1)
      }
    }
    document.addEventListener('fullscreenchange', fn)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('fullscreenchange', fn)
      document.removeEventListener('keydown', escape)
    }
  }, [index, total, step])
  async function full() {
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => expand(false))
    else if (large) expand(false)
    else if (target.current?.requestFullscreen)
      await target.current.requestFullscreen().catch(() => expand((v) => !v))
    else expand(true)
  }
  const cameras = [
    ['panel', '评委席'],
    ['portrait', '特写'],
    ['loft', '全景'],
  ] as const
  const section = judge(role)
  return (
    <div className={'theater ' + (large ? 'expanded' : '')} ref={target}>
      <div className="stage-window">
        <Scene
          role={role}
          choose={choose}
          angle={angle}
          speaking={speaking}
          still={still}
          api={api}
          report={qualityTo}
        />
        <div className="venue-tags">
          <span>
            {quality === 'loading' ? (
              <LoaderCircle className="spin" size={14} />
            ) : (
              <i className="status-glint" />
            )}
            {qualityLabel[quality]} <b> / </b> {String(index + 1).padStart(2, '0')} ·{' '}
            {String(total).padStart(2, '0')}
          </span>
        </div>
        <div className="scene-tools">
          {interactive && (
            <div className="camera-angles">
              {cameras.map(([value, name]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={angle === value}
                  onClick={() => {
                    view(value)
                    api.current?.turn(0)
                  }}
                >
                  <span className="lens-word">{name}</span>
                </button>
              ))}
              <LiquidRail variant="camera" value={angle} />
            </div>
          )}
          <IconButton
            icon={interactive ? Photo : Box}
            label={interactive ? '切换到轻量视图' : '启用 3D 场景'}
            onClick={() => {
              if (quality === 'failed' && !still) {
                flat(true)
                requestAnimationFrame(() => flat(false))
              } else flat(!still)
            }}
          />
          <IconButton
            icon={large ? Minimize2 : Maximize2}
            label={large ? '退出全屏' : '全屏场景'}
            onClick={full}
          />
        </div>
        <div className="stage-lower">
          <div className="lower-third" key={question}>
            <i />
            <strong>{section.name}</strong>
            <span>{section.title}</span>
            <small>{speaking ? '正在提问' : '等待作答'}</small>
          </div>
          {!!issue.refs.length && (
            <button
              className="projection"
              onClick={() => select(page ? undefined : { issue: issue.id, index: 0 })}
              aria-pressed={!!page}
            >
              <Presentation size={15} /> {page ? '收起投影' : '证据投影'} <b>{issue.refs.length}</b>
            </button>
          )}
        </div>
        {page && documentSource && (
          <div className="projection-screen">
            <div className="row apart">
              <span className="row flex1">
                <DocIcon kind={documentSource.kind} />
                <strong className="clip">{page.file}</strong>
              </span>
              <IconButton icon={X} label="关闭证据投影" onClick={() => select(undefined)} />
            </div>
            <div className="projected-body" key={keyOf(page)}>
              {['pdf', 'image', 'video'].includes(documentSource.kind) && (
                <Sheet doc={documentSource} n={page.n} />
              )}
              <strong>{page.label}</strong>
              <p>{excerpt(page.text, question, large ? 730 : 300)}</p>
            </div>
            <div className="row wrap">
              {issue.refs.map((ref, i) => (
                <button
                  key={keyOf(ref)}
                  type="button"
                  aria-label={'投影第 ' + (i + 1) + ' 处依据'}
                  aria-pressed={i === active}
                  onClick={() => select({ issue: issue.id, index: i })}
                >
                  {i + 1}
                </button>
              ))}
              <small>原文摘录</small>
            </div>
          </div>
        )}
      </div>
      <div className="jury">
        {judges.map((j) => {
          const items = p.issues.filter((q) => q.role === j.id)
          const count = items.findIndex((q) => q.id === issue.id)
          return (
            <button
              key={j.id}
              onClick={() => {
                select(undefined)
                choose(j.id)
              }}
              aria-pressed={role === j.id}
              title={role === j.id ? '切到同一位评委的下一问' : '请' + j.name + '提问'}
            >
              <Face id={j.id} size={38} />
              <span>
                <strong>{j.name}</strong>
                <small>{j.title}</small>
              </span>
              <span className="seat-count">
                {!items.length
                  ? '+'
                  : count >= 0
                    ? count + 1 + ' / ' + items.length
                    : items.length + ' 题'}
              </span>
            </button>
          )
        })}
        <LiquidRail variant="jury" value={role} />
      </div>
      {large && (
        <div className="stage-caption">
          <div className="row apart wrap">
            <strong>
              {section.name} · {section.title}
            </strong>
            <div className="row">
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
          现场追问
        </button>
        <a className="btn primary" onClick={() => show(null)} href={'#/' + pathFor(p.id, 'report')}>
          结束并查看复盘
        </a>
      </div>
    </Modal>
  )
}
function QuestionRail({ issue, step }: { issue: Issue; step: (n: number) => void }) {
  const p = useProject()
  const rail = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const box = rail.current
    const current = box?.querySelector<HTMLElement>('[aria-current="step"]')
    if (!box || !current) return
    const center = () => {
      if (box.scrollWidth <= box.clientWidth) return
      box.scrollLeft = current.offsetLeft - (box.clientWidth - current.offsetWidth) / 2
    }
    center()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(center)
    observer.observe(box)
    return () => observer.disconnect()
  }, [issue.id, p.issues.length])
  return (
    <div className="question-rail" role="group" aria-label="按题号切换评委问题" ref={rail}>
      {p.issues.map((q, i) => {
        const label = `第 ${i + 1} 题 · ${judge(q.role).name} · ${q.title} · ${verdicts[q.status]}`
        return (
          <button
            key={q.id}
            className={'seat-' + q.role + ' ' + q.status}
            type="button"
            aria-label={label}
            title={label}
            aria-current={issue.id === q.id ? 'step' : undefined}
            onClick={() => step(i)}
          >
            {resolved(q) && issue.id !== q.id ? (
              <Check size={14} strokeWidth={2.7} />
            ) : (
              String(i + 1).padStart(2, '0')
            )}
          </button>
        )
      })}
    </div>
  )
}
export function Room() {
  const p = useProject()
  const { route, show, state: roomState, busy: preparing } = useViva()
  const enterAI = usePanelEntry()
  const first = p.issues.find((q) => !resolved(q)) ?? p.issues[0]
  const [start] = useState(first?.id)
  const q = p.issues.find((x) => x.id === (route.item ?? start)) ?? first
  const [finished, finish] = useState('')
  const prompt = q ? lastQuestion(p, q) : ''
  const cue = q ? q.id + ':' + prompt : ''
  const speaking = !!cue && finished !== cue
  useEffect(() => {
    if (!cue) return
    const timer = setTimeout(
      () => finish(cue),
      Math.min(10500, Math.max(2900, prompt.length * 123)),
    )
    return () => clearTimeout(timer)
  }, [cue, prompt])
  if (!p.documents.length) return <NoMaterials />
  if (!q)
    return (
      <Empty title="当前版本还没有答辩问题">
        <To path={pathFor(p.id)}>回到多模态分析</To>
      </Empty>
    )
  const i = p.issues.indexOf(q)
  const question = prompt
  const follow = question !== q.question
  const goTo = (v: number) => {
    const next = p.issues[v]
    if (!next || next.id === q.id) return
    finish('')
    go(pathFor(p.id, 'room', next.id))
  }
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
            issue={q}
          />
          <div className="prompt">
            <div className="row apart">
              <div className="row">
                <span className="chip">{follow ? '评委追问' : '评委提问'}</span>
                <strong>{judge(q.role).name}</strong>
                <Speech key={cue} text={question} role={q.role} />
              </div>
              <a className="link evidence-shortcut" href={'#/' + pathFor(p.id, 'graph', q.id)}>
                <Network size={15} />
                证据图谱 <span>{q.refs.length}</span>
                <ArrowUpRight size={14} />
              </a>
            </div>
            {follow && (
              <details className="more">
                <summary>查看最初的问题</summary>
                <p>{q.question}</p>
              </details>
            )}
            {roomState.gated && (
              <div className="row wrap wb-question-origin">
                <span>
                  {follow
                    ? p.answers.findLast((a) => a.issue === q.id)?.mode === 'model'
                      ? '模型追问'
                      : '历史追问'
                    : q.origin === 'model'
                      ? '模型出题'
                      : q.origin === 'team'
                        ? '团队提问'
                        : q.origin === 'example'
                          ? '案例原题'
                          : '材料练习题'}
                </span>
                {roomState.aiActive && q.origin !== 'model' && (
                  <button
                    type="button"
                    className="link"
                    disabled={preparing}
                    onClick={() => void enterAI(q.role, q.title)}
                  >
                    <Sparkles size={14} />
                    现场出新题
                  </button>
                )}
              </div>
            )}
            <h2 key={cue} aria-live="polite">
              {question}
            </h2>
            <div className="row between wrap">
              <div className="row">
                <button className="link" onClick={() => show(<Queue issue={q.id} />)}>
                  <List size={17} />第 {i + 1} / {p.issues.length} 题
                </button>
                <a className="link" href={'#/rehearse/' + p.id}>
                  <Presentation size={15} />
                  去路演
                </a>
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
                <IconButton
                  label="现场追问"
                  icon={MessageCircleQuestion}
                  onClick={() => show(<Challenge initial={q.role} />)}
                />
                <button className="btn small" onClick={() => show(<TaskForm issue={q.id} />)}>
                  <ClipboardCheck size={15} />
                  转为任务
                </button>
                <TakeNote
                  title={q.title}
                  body={'> ' + question + '\n\n## 我的理解\n\n'}
                  source={{ type: 'project', project: p.id, tab: 'room', item: q.id }}
                />
              </div>
            </div>
          </div>
        </div>
        <div className="room-progress">
          <span className="row">
            <Check size={16} />
            {done} / {p.issues.length} 已处理
          </span>
          <QuestionRail issue={q} step={goTo} />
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
    state: { actor, live: configured, aiActive, gated },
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
  useEffect(() => {
    if (!recording) return
    quiet()
    return restore
  }, [recording])
  const [writing, begin] = useState(false)
  const [elapsed, elapsedTo] = useState(draft.elapsed)
  const [preferred, setModel] = useState(false)
  const live = gated ? !!aiActive : preferred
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
    })
    if (result?.project) {
      try {
        sessionStorage.removeItem(key)
      } catch {}
      setReply(true)
      reset()
      write('')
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
    <form
      onSubmit={submit}
      className="card practice"
      data-quiet-recording={recording ? '' : undefined}
    >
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
          {q.preparation ? '查看现场取证' : '答题提示'}
          {builtin ? '与示范' : ''}
        </summary>
        <p>{q.advice}</p>
        {q.preparation && <PreparationView value={q.preparation} />}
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
          {configured && gated ? (
            <ModelSwitch />
          ) : configured ? (
            <label className="row">
              <input type="checkbox" checked={live} onChange={(e) => setModel(e.target.checked)} />
              启用 AI
            </label>
          ) : (
            <small>模型未启用</small>
          )}
        </div>
        {live && !aiActive && <ModelNote>同时会发送本题前两轮回答摘要。</ModelNote>}
        <button type="submit" className="btn primary" disabled={busy || recording || !body.trim()}>
          {busy ? (
            <LoaderCircle size={17} className="spin" />
          ) : amend ? (
            <FilePenLine size={16} />
          ) : (
            <Send size={16} />
          )}
          {live && !aiActive ? '同意并' : ''}
          {amend ? '提交修订稿' : '提交回答'}
        </button>
      </div>
    </form>
  )
}
