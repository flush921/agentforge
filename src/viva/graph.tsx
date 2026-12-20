import { useMemo, useState } from 'react'
import {
  FileText,
  MessageCircleQuestion,
  MessagesSquare,
  ClipboardCheck,
  ZoomIn,
  ZoomOut,
  Focus,
  ArrowUpRight,
  Network,
  Check,
} from 'lucide-react'
import {
  type SessionProject,
  type Issue,
  judge,
  keyOf,
  locate,
  verdicts,
  resolved,
} from '@/defense/core'
import { unique } from '@/defense/retrieve'
import { pathFor } from './client'
import { useViva, useProject, Status, Face, IconButton, To, Empty, Segments } from './shared'
import { Citations, NoMaterials } from './evidence'
import { OpenLab } from './calculation'
import { TaskForm } from './team'

const column = ['原文片段', '评审问题', '答辩与整改']
const symbols = {
  source: FileText,
  issue: MessageCircleQuestion,
  answer: MessagesSquare,
  task: ClipboardCheck,
}
type Node = {
  key: string
  kind: keyof typeof symbols
  title: string
  sub: string
  col: number
  x: number
  y: number
}
function makeGraph(p: SessionProject, qs: Issue[]) {
  const valid = new Set(qs.map((q) => q.id))
  const answers = p.answers.filter((a) => valid.has(a.issue) && a.revisionNumber === p.revision)
  const tasks = p.tasks.filter((t) => t.issue && valid.has(t.issue) && t.revision === p.revision)
  const refs = unique([...qs.flatMap((q) => q.refs), ...answers.flatMap((a) => a.refs)]).filter(
    (r) => locate(p.documents, r),
  )
  const edges: { from: string; to: string }[] = []
  const data: Node[][] = [[], [], []]
  function point(col: number, kind: Node['kind'], key: string, title: string, sub: string) {
    data[col]!.push({ key, kind, col, x: col * 264 + 14, y: 0, title, sub })
  }
  for (const r of refs) {
    const x = locate(p.documents, r)!
    point(0, 'source', keyOf(r), x.file, x.label)
  }
  for (const q of qs) {
    point(1, 'issue', q.id, q.title, judge(q.role).name + ' · ' + verdicts[q.status])
    for (const r of q.refs) edges.push({ from: keyOf(r), to: q.id })
    for (const a of answers.filter((a) => a.issue === q.id)) {
      point(2, 'answer', a.id, a.body, a.name + ' · ' + verdicts[a.status])
      edges.push({ from: q.id, to: a.id })
      for (const r of a.refs)
        if (!q.refs.some((x) => keyOf(x) === keyOf(r))) edges.push({ from: keyOf(r), to: a.id })
    }
    for (const t of tasks.filter((t) => t.issue === q.id)) {
      point(2, 'task', t.id, t.title, { todo: '待整改', verify: '待复核', done: '已复核' }[t.state])
      edges.push({ from: q.id, to: t.id })
    }
  }
  const height = Math.max(400, ...data.map((row) => row.length * 84 + 10))
  for (const row of data) row.forEach((n, i) => (n.y = ((i + 0.5) / row.length) * height - 31))
  const nodes = data.flat()
  return {
    edges,
    nodes,
    lookup: new Map(nodes.map((n) => [n.key, n])),
    height,
    refs,
    answers,
    tasks,
  }
}

export function EvidenceGraph() {
  const { route, show } = useViva()
  const p = useProject()
  const [status, filter] = useState<'all' | 'open'>('all')
  const [key, pick] = useState(route.item ?? p.issues[0]?.id)
  const [focus, scope] = useState(route.item ?? '')
  const [zoom, resize] = useState(1)
  const qs = useMemo(
    () => p.issues.filter((q) => (!focus || q.id === focus) && (status === 'all' || !resolved(q))),
    [p.issues, status, focus],
  )
  const { edges, nodes, lookup, height, refs, answers, tasks } = useMemo(
    () => makeGraph(p, qs),
    [p, qs],
  )
  const selected = key && lookup.has(key) ? key : qs[0]?.id
  const linked = new Set(
    edges.flatMap((e) => (e.from === selected ? [e.to] : e.to === selected ? [e.from] : [])),
  )
  const q = qs.find((q) => selected === q.id)
  const ref = refs.find((r) => selected === keyOf(r))
  const a = answers.find((a) => selected === a.id)
  const t = tasks.find((t) => selected === t.id)
  if (!p.documents.length) return <NoMaterials />
  return (
    <>
      <div className="review-head">
        <div>
          <h2>证据图谱</h2>
          <p>
            材料 V{p.revision} · {refs.length} 处原文 · {qs.length} 条问题 · {answers.length} 轮回答
            · {tasks.length} 项整改
          </p>
        </div>
        <div className="row wrap">
          <Segments
            label="筛选问题"
            value={status}
            items={[
              ['all', '全部'],
              ['open', '待处理'],
            ]}
            choose={(x) => {
              filter(x)
              scope('')
            }}
          />
          <select
            className="node-filter"
            value={focus}
            aria-label="聚焦问题"
            onChange={(e) => {
              scope(e.target.value)
              pick(e.target.value)
            }}
          >
            <option value="">全部问题</option>
            {p.issues
              .filter((q) => status === 'all' || !resolved(q))
              .map((q) => (
                <option value={q.id} key={q.id}>
                  {q.title}
                </option>
              ))}
          </select>
        </div>
      </div>
      {!nodes.length ? (
        <Empty title="暂无关联问题" icon={Network}>
          <To path={pathFor(p.id)}>返回评审台</To>
        </Empty>
      ) : (
        <div className="network">
          <div className="card">
            <div className="row graph-top apart">
              <div className="row">
                {column.map((s, i) => (
                  <small key={i}>
                    <i className={'point p' + i} />
                    {s}
                  </small>
                ))}
              </div>
              <div className="row">
                <IconButton
                  label="缩小图谱"
                  icon={ZoomOut}
                  disabled={zoom < 0.65}
                  onClick={() => resize(zoom - 0.15)}
                />
                <button type="button" className="link" title="还原视图" onClick={() => resize(1)}>
                  {Math.round(zoom * 100)}%
                </button>
                <IconButton
                  label="放大图谱"
                  icon={ZoomIn}
                  disabled={zoom > 1.4}
                  onClick={() => resize(zoom + 0.15)}
                />
              </div>
            </div>
            <div className="graph-scroll">
              <div style={{ width: 768 * zoom, height: height * zoom, margin: 'auto' }}>
                <div
                  className="graph-area"
                  style={{ width: 768, height, transform: `scale(${zoom})` }}
                >
                  <svg aria-hidden="true" width={768} height={height}>
                    {edges.map(({ from, to }) => {
                      const left = lookup.get(from),
                        right = lookup.get(to)
                      if (!left || !right) return null
                      const x = left.x + 211,
                        y = left.y + 31,
                        r = right.y + 31
                      const active = selected === to || selected === from
                      return (
                        <path
                          key={from + '_' + to}
                          d={`M${x} ${y} C ${x + 47} ${y}, ${right.x - 47} ${r}, ${right.x} ${r}`}
                          fill="none"
                          stroke={active ? '#0e9b74' : '#c7d5d1'}
                          strokeWidth={active ? 2 : 1.4}
                        />
                      )
                    })}
                  </svg>
                  {nodes.map((n) => {
                    const Icon = symbols[n.kind]
                    return (
                      <button
                        title={n.title}
                        onClick={() => pick(n.key)}
                        key={n.key}
                        className={'graph-node p' + n.col + (linked.has(n.key) ? ' linked' : '')}
                        style={{ left: n.x, top: n.y }}
                        aria-pressed={selected === n.key}
                      >
                        <span>
                          <Icon size={17} />
                        </span>
                        <span className="flex1">
                          <strong className="clip">{n.title}</strong>
                          <small className="clip">{n.sub}</small>
                        </span>
                      </button>
                    )
                  })}
                  {!answers.length && !tasks.length && (
                    <div className="graph-blank">
                      开始答辩或创建任务后
                      <br />
                      在此查看关联
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
          <aside className="card padded stack">
            {q && (
              <>
                <div className="row">
                  <Face id={q.role} />
                  <strong className="flex1">{judge(q.role).name}</strong>
                  <Status status={q.status} />
                </div>
                <h3>{q.question}</h3>
                <p className="muted">{q.why}</p>
                {q.check && (
                  <div>
                    <OpenLab check={q.check} />
                  </div>
                )}
                <Citations refs={q.refs} compact />
                <To path={pathFor(p.id, 'room', q.id)} bold>
                  去答辩
                </To>
                <button className="btn" onClick={() => show(<TaskForm issue={q.id} />)}>
                  <ClipboardCheck size={16} />
                  转为任务
                </button>
                <button className="link" onClick={() => scope(focus ? '' : q.id)}>
                  <Focus size={15} />
                  {focus ? '查看全部问题' : '仅看这条问题'}
                </button>
              </>
            )}
            {ref && (
              <>
                <h3>引用原文</h3>
                <Citations refs={[ref]} />
              </>
            )}
            {a && (
              <>
                <div className="row apart">
                  <h3>{a.name} 的回答</h3>
                  <Status status={a.status} />
                </div>
                <p className="prose">{a.body}</p>
                <p className="callout">{a.note}</p>
                <Citations refs={a.refs} compact />
                <To path={pathFor(p.id, 'report', a.id)}>查看该轮记录</To>
              </>
            )}
            {t && (
              <>
                <h3>{t.title}</h3>
                <p>负责人 · {p.members.find((m) => m.id === t.owner)?.name}</p>
                {t.state === 'done' && (
                  <div className="row green">
                    <Check size={16} />
                    已通过复核
                  </div>
                )}
                <To path={pathFor(p.id, 'tasks', t.id)} bold>
                  查看整改记录
                </To>
              </>
            )}
            {!q && (
              <div className="stack tight">
                <h4>关联节点</h4>
                {nodes
                  .filter((n) => linked.has(n.key))
                  .map((n) => (
                    <button key={n.key} className="row graph-link" onClick={() => pick(n.key)}>
                      <span className="clip flex1">{n.title}</span>
                      <ArrowUpRight size={15} />
                    </button>
                  ))}
              </div>
            )}
          </aside>
        </div>
      )}
    </>
  )
}
