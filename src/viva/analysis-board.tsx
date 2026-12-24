import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  FileStack,
  Focus,
  Network,
  ScanSearch,
  Play,
  Pause,
  RotateCcw,
  Check,
  MessageCircleQuestion,
  Calculator,
  Waypoints,
  FileSearch,
} from 'lucide-react'
import { type Issue, sourceKinds, judge, judges, keyOf, locate } from '@/defense/core'
import { calculate, pct, routing, savings, toolSummary } from '@/defense/numbers'
import { excerpt, unique } from '@/defense/retrieve'
import { ReviewEntry } from './model-session'
import { DocIcon, Face, useProject, useViva, IconButton } from './shared'
import { pathFor } from './client'
import { useReader, Sheet } from './evidence'
import { OpenLab } from './calculation'
import { methodFor } from './source-summary'

const steps = [
  ['识别材料', FileStack],
  ['原文定位', Focus],
  ['交叉核验', Calculator],
  ['图谱关联', Network],
  ['分席提问', MessageCircleQuestion],
] as const
function Documents() {
  const p = useProject()
  const open = useReader()
  return (
    <div className="lab-files">
      {p.documents.map((d) => (
        <button type="button" key={d.id} onClick={() => open({ doc: d.id, n: 0 })} title={d.name}>
          <DocIcon kind={d.kind} />
          <span className="flex1">
            <strong className="clip">{d.name}</strong>
            <small className="clip">
              {methodFor(d)} · {d.parts.length} 段
            </small>
          </span>
          <Check size={14} />
        </button>
      ))}
    </div>
  )
}

function Snippets({ q }: { q: Issue }) {
  const p = useProject(),
    open = useReader()
  return (
    <div className="lab-quotes">
      {q.refs.map((ref) => {
        const doc = p.documents.find((x) => x.id === ref.doc)
        const part = doc?.parts[ref.n]
        if (!doc || !part) return null
        return (
          <button type="button" className="lab-quote" key={keyOf(ref)} onClick={() => open(ref)}>
            <Sheet doc={doc} n={ref.n} />
            <span className="flex1">
              <small className="clip">
                {sourceKinds[doc.kind]} · {part.label}
              </small>
              <span>{excerpt(part.text, q.quote || q.question, 104)}</span>
            </span>
            <ArrowUpRight size={15} />
          </button>
        )
      })}
    </div>
  )
}

function Recompute({ q }: { q: Issue }) {
  const c = q.check
  if (!c)
    return (
      <div className="lab-numbers">
        <div className="lab-lens">
          <ScanSearch size={28} />
        </div>
        <div>
          <h3>需要人工核对</h3>
          <p>{q.why}</p>
          <small>这条问题没有可独立复算的数值。请结合原文说明。</small>
        </div>
      </div>
    )
  const acc = routing(true),
    diag = routing(false)
  const metrics =
    c.kind === 'accuracy'
      ? [
          [diag.correct + '/' + diag.count, '矩阵对角线'],
          ['+' + acc.extras.length + ' 轮', '双标签命中'],
          [pct(acc.value), '逐轮判分'],
        ]
      : c.kind === 'cost'
        ? [
            [pct(savings(0).value), '全部题目'],
            [savings(3).count + ' 轮', '复杂子集'],
            [pct(savings(3).value), '子集节省估算'],
          ]
        : [
            [c.claim === undefined ? '—' : c.claim + '%', '材料陈述'],
            [c.a + ' / ' + c.b, c.kind === 'fraction' ? '原始计数' : '变化后 / 前'],
            [pct(calculate(c.kind, c.a, c.b)!), c.kind === 'fraction' ? '复算比例' : '复算降幅'],
          ]
  return (
    <div className="lab-arithmetic">
      <div className="lab-stats">
        {metrics.map(([value, label], i) => (
          <div key={i}>
            <strong>{value}</strong>
            <small>{label}</small>
          </div>
        ))}
      </div>
      <div className="row apart">
        <p>{toolSummary(c)}</p>
        <OpenLab check={c} />
      </div>
    </div>
  )
}

function Connections({ q }: { q: Issue }) {
  const p = useProject(),
    open = useReader()
  const refs = q.refs.slice(0, 5)
  const answered = p.answers.filter((x) => x.issue === q.id && x.revisionNumber === p.revision)
  const work = p.tasks.filter((x) => x.issue === q.id && x.revision === p.revision)
  return (
    <div className="lab-edges">
      <div>
        {refs.map((r, i) => {
          const info = locate(p.documents, r)
          return info ? (
            <button
              key={keyOf(r)}
              type="button"
              className="clip"
              onClick={() => open(r)}
              title={info.file}
            >
              <i>{i + 1}</i>
              {info.label}
            </button>
          ) : null
        })}
      </div>
      <svg viewBox="0 0 180 155" preserveAspectRatio="none" aria-hidden="true">
        {refs.map((x, i) => (
          <path
            key={keyOf(x)}
            d={`M 0 ${((i + 0.5) * 155) / refs.length} C66 ${((i + 0.5) * 155) / refs.length}, 84 77.5, 178 77.5`}
          />
        ))}
      </svg>
      <a href={'#/' + pathFor(p.id, 'graph', q.id)}>
        <Network size={25} />
        <strong className="clip">{q.title}</strong>
        <span>
          {answered.length} 轮回答 · {work.length} 项整改
        </span>
      </a>
    </div>
  )
}

function Speakers({ q, choose }: { q: Issue; choose: (q: Issue) => void }) {
  const p = useProject()
  return (
    <div className="lab-speakers">
      {judges.map((j) => {
        const options = p.issues.filter((x) => x.role === j.id)
        const option = options[(options.indexOf(q) + 1) % options.length]
        return (
          <button
            key={j.id}
            type="button"
            disabled={!option}
            aria-pressed={q.role === j.id}
            onClick={() => option && choose(option)}
          >
            <Face id={j.id} size={48} />
            <strong>{j.name}</strong>
            <span>
              {j.title} · {options.length} 题
            </span>
            <small>{j.field}</small>
          </button>
        )
      })}
    </div>
  )
}

export function AnalysisBoard({
  trace,
  advanced,
  current,
  track,
}: {
  trace: () => void
  advanced: () => void
  current?: string
  track: (id: string) => void
}) {
  const p = useProject()
  const { state, route } = useViva()
  const [step, stepTo] = useState(route.item === 'walk' ? 0 : 1)
  const [playing, play] = useState(route.item === 'walk')
  const [paused, hold] = useState(false)
  const q = p.issues.find((x) => x.id === current) ?? p.issues[0]
  const index = q ? p.issues.indexOf(q) : 0
  const counts = useMemo(() => {
    const refs = unique(p.issues.flatMap((q) => q.refs))
    const documents = new Set(p.documents.map((d) => d.kind))
    return [
      documents.size + ' 类材料',
      p.documents.reduce((n, x) => n + x.parts.length, 0) + ' 个片段',
      p.issues.filter((x) => x.check).length + ' 个算式',
      refs.length + ' 处引文',
      p.issues.length + ' 道问题',
    ]
  }, [p])
  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(
      () => {
        if (step === steps.length - 1) {
          play(false)
          return
        }
        stepTo(step + 1)
      },
      step === 0 ? 2800 : 3600,
    )
    return () => clearTimeout(timer)
  }, [step, playing])
  if (!q) return null
  const change = (q: Issue) => {
    track(q.id)
    hold(false)
    play(false)
  }
  const marked =
    q.origin === 'model'
      ? '模型提问'
      : q.origin === 'team'
        ? '成员追问'
        : q.origin === 'example'
          ? '案例问题'
          : '本地拟题'
  const speaker = judge(q.role)
  const direct = '#/' + pathFor(p.id, 'room', q.id)
  return (
    <section
      className="analysis-chamber"
      onClick={(e) => {
        if (playing && (e.target as HTMLElement).closest('.laboratory button,.laboratory a')) {
          hold(true)
          play(false)
        }
      }}
    >
      <header className="analysis-bar">
        <div className="row">
          <span className="lab-icon">
            <ScanSearch size={22} />
          </span>
          <div>
            <h2>多模态分析</h2>
            <small>
              {p.documents.length} 份材料 ·{' '}
              {p.issues.some((x) => x.origin === 'model')
                ? '含模型评审'
                : p.sample
                  ? '案例与本地分析'
                  : '本地分析'}{' '}
              · V{p.revision}
            </small>
          </div>
        </div>
        <div className="row wrap">
          <button
            type="button"
            className="replay"
            onClick={() => {
              if (!playing && !paused) stepTo(0)
              hold(playing)
              play(!playing)
            }}
          >
            {playing ? <Pause size={15} /> : <RotateCcw size={15} />}
            {playing ? '暂停回放' : paused ? '继续回放' : '回放分析过程'}
          </button>
          <button
            type="button"
            className="minor"
            onClick={() => {
              if (playing) {
                hold(true)
                play(false)
              }
              trace()
            }}
          >
            <Waypoints size={16} />
            分析记录
          </button>
          <button
            type="button"
            className="minor"
            onClick={() => {
              if (playing) {
                hold(true)
                play(false)
              }
              advanced()
            }}
          >
            <ScanSearch size={16} />
            {state.live ? 'AI 深度评审' : '调整评审重点'}
          </button>
        </div>
      </header>
      <nav className="process-run" aria-label="分析过程">
        {steps.map(([title, Icon], i) => (
          <button
            type="button"
            key={title}
            aria-current={step === i ? 'step' : undefined}
            className={i < step ? 'passed' : ''}
            onClick={() => {
              play(false)
              hold(false)
              stepTo(i)
            }}
          >
            <span>
              <Icon size={18} />
            </span>
            <div>
              <strong>{title}</strong>
              <small>{counts[i]}</small>
            </div>
            {i < steps.length - 1 && (
              <b>
                <i />
              </b>
            )}
          </button>
        ))}
      </nav>
      <div className="lab-content">
        <div className="laboratory">
          <div className="lab-heading row apart">
            <strong>
              {
                [
                  '来源与解析方式',
                  '这道题引用的片段',
                  '原始数据与结论',
                  '问题与证据的连线',
                  '三位评委的关注点',
                ][step]
              }
            </strong>
            {step === 0 ? (
              <a href={'#/' + pathFor(p.id, 'files')}>
                管理材料 <ArrowUpRight size={14} />
              </a>
            ) : (
              <a href={'#/' + pathFor(p.id, 'graph', q.id)}>
                打开证据图谱 <ArrowUpRight size={14} />
              </a>
            )}
          </div>
          <div key={step + '-' + q.id} className="lab-view">
            {step === 0 ? (
              <Documents />
            ) : !q.refs.length && step < 4 ? (
              <div className="no-reference">
                <FileSearch size={26} />
                没有匹配的原文，请添加材料或请队友补证。
              </div>
            ) : step === 1 ? (
              <Snippets q={q} />
            ) : step === 2 ? (
              <Recompute q={q} />
            ) : step === 3 ? (
              <Connections q={q} />
            ) : (
              <Speakers q={q} choose={change} />
            )}
          </div>
        </div>
        <div className="lab-seating">
          <div className="row apart">
            <div className="row">
              <Face id={q.role} size={42} />
              <div>
                <strong>
                  {speaker.name} · {speaker.title}
                </strong>
                <small>{marked}</small>
              </div>
            </div>
            <div className="row">
              <IconButton
                label="查看上一问"
                icon={ChevronLeft}
                onClick={() => change(p.issues[(index + p.issues.length - 1) % p.issues.length]!)}
              />
              <small>
                {index + 1} / {p.issues.length}
              </small>
              <IconButton
                label="查看下一问"
                icon={ChevronRight}
                onClick={() => change(p.issues[(index + 1) % p.issues.length]!)}
              />
            </div>
          </div>
          <p key={q.id}>{q.question}</p>
          <div className="row apart">
            <a
              className="lab-more"
              href={'#/' + pathFor(p.id, 'overview', q.id)}
              onClick={() => {
                const target = document.getElementById('question-bank')
                if (target)
                  requestAnimationFrame(() =>
                    requestAnimationFrame(() =>
                      target.scrollIntoView({ behavior: 'smooth', block: 'start' }),
                    ),
                  )
              }}
            >
              查看问题详情 <ArrowUpRight size={15} />
            </a>
            <ReviewEntry issue={q} className="enter-room" href={direct}>
              <Play size={13} fill="currentColor" />
              开始评审 <ArrowRight size={16} />
            </ReviewEntry>
          </div>
        </div>
      </div>
    </section>
  )
}
