import { useState, useLayoutEffect, useEffect, useMemo, useRef, useId } from 'react'
import {
  BookOpen,
  FileText,
  Hash,
  FolderOpen,
  Link2,
  ArrowUpRight,
  ChevronRight,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Pin,
  PinOff,
  LocateFixed,
  RotateCcw,
  Scan,
  Search,
  MousePointer2,
} from 'lucide-react'
import { IconButton, To, go } from '../shared'
import { connectedNotes, nodeKinds, type Network, type NodeKind } from './note-network'
import { bindMap } from './note-input'

const kinds = {
  note: { icon: FileText, stops: ['#9bf2da', '#2ab494', '#068268', '#034836'] },
  tag: { icon: Hash, stops: ['#e8ddff', '#ab92e9', '#7860c6', '#483292'] },
  book: { icon: BookOpen, stops: ['#fff3b5', '#f4ba5b', '#dc8a27', '#955021'] },
  project: { icon: FolderOpen, stops: ['#c4eaff', '#62b8ea', '#3686bf', '#1e517f'] },
  source: { icon: Link2, stops: ['#ffdece', '#f59784', '#ce534b', '#8c3536'] },
} as const
const entries = Object.keys(kinds) as NodeKind[]

function FindVertex({ graph, choose }: { graph: Network; choose: (index: number) => void }) {
  const [query, set] = useState('')
  const [current, highlight] = useState(0)
  const list = useId()
  const terms = query.trim().toLowerCase()
  const options = terms
    ? graph.vertices
        .map((v, i) => ({ v, i }))
        .filter(({ v }) => v.title.toLowerCase().includes(terms))
        .slice(0, 8)
    : []
  const pick = (i: number) => {
    choose(i)
    set('')
    highlight(0)
  }
  return (
    <div
      className="nm-find"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          set('')
          highlight(0)
        }
      }}
    >
      <Search size={16} />
      <input
        type="search"
        placeholder="查找节点"
        aria-label="查找图谱节点"
        value={query}
        role="combobox"
        aria-expanded={!!terms}
        aria-controls={terms ? list : undefined}
        aria-activedescendant={options[current] ? list + '-' + current : undefined}
        onChange={(e) => {
          set(e.target.value)
          highlight(0)
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'Escape' && terms) {
            e.preventDefault()
            e.stopPropagation()
            set('')
            highlight(0)
          }
          if (options.length && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
            e.preventDefault()
            highlight(
              (current + options.length + (e.key === 'ArrowDown' ? 1 : -1)) % options.length,
            )
          }
          if (e.key === 'Enter' && options[current]) {
            e.preventDefault()
            pick(options[current]!.i)
          }
        }}
      />
      {!!terms && (
        <div className="nm-results" id={list} role="listbox" aria-label="节点搜索结果">
          {options.length ? (
            options.map(({ v, i }, index) => (
              <button
                type="button"
                key={v.key}
                id={list + '-' + index}
                role="option"
                aria-selected={index === current}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(i)}
              >
                <i className={'nm-dot nm-' + v.kind} />
                <span className="clip">{v.title}</span>
                <small>{nodeKinds[v.kind]}</small>
              </button>
            ))
          ) : (
            <p>没找到这个节点</p>
          )}
        </div>
      )}
    </div>
  )
}

function Field({ graph }: { graph: Network }) {
  const id = 'net' + useId().replace(/[^a-zA-Z0-9]/g, '')
  return (
    <svg
      className="nm-field"
      tabIndex={0}
      aria-label="笔记关系图。拖动圆点，拖动空白处平移，滚轮缩放。方向键移动，空格选中，回车打开选中的笔记。"
      role="group"
    >
      <defs>
        {entries.map((kind) => {
          const { stops } = kinds[kind]
          return (
            <radialGradient key={kind} id={id + kind} cx=".29" cy=".22" r=".85">
              <stop stopColor={stops[0]} />
              <stop offset=".36" stopColor={stops[1]} />
              <stop offset=".79" stopColor={stops[2]} />
              <stop offset="1" stopColor={stops[3]} />
            </radialGradient>
          )
        })}
      </defs>
      <g className="nm-links">
        {graph.bonds.map((b, i) => (
          <path
            data-bond={i}
            key={i}
            fill="none"
            className={'nm-wire nm-' + graph.vertices[b.b]!.kind}
          />
        ))}
      </g>
      {graph.vertices.map((v, i) => {
        const { icon: Icon } = kinds[v.kind]
        const r = v.radius
        const size = Math.round(r * 1.05)
        return (
          <g
            key={v.key}
            className={'nm-mark nm-' + v.kind}
            data-vertex={i}
            tabIndex={0}
            role="button"
            aria-label={nodeKinds[v.kind] + ' · ' + v.title}
          >
            <circle r={Math.max(23, r + 7)} fill="transparent" />
            <g className="nm-orb">
              <circle className="nm-ripple" r={r + 9} />
              <circle className="nm-trim" r={r + 3.8} />
              <circle className="nm-shade" cy="3" r={r + 0.7} />
              <circle
                r={r}
                fill={'url(#' + id + v.kind + ')'}
                stroke="#ffffffdc"
                strokeWidth="1.3"
              />
              <path
                d={`M${-r * 0.76} ${-r * 0.22} Q${-r * 0.44} ${-r} ${r * 0.34} ${-r * 0.73}`}
                fill="none"
                stroke="#ffffffa1"
                strokeLinecap="round"
                strokeWidth="1.35"
              />
              <Icon
                x={-size / 2}
                y={-size / 2 + 0.4}
                size={size}
                strokeWidth={2.35}
                color="white"
                aria-hidden="true"
              />
              <g className="nm-held-pin" transform={`translate(${r * 0.79} ${-r * 0.74})`}>
                <circle r="8" fill="#174c41" stroke="white" strokeWidth="1.35" />
                <Pin x={-5} y={-5} size={10} color="#fff" strokeWidth="2.45" />
              </g>
            </g>
            <g className="nm-caption">
              <rect y="-11" height="22" rx="8" />
              <text textAnchor="middle" y="4.6" />
            </g>
          </g>
        )
      })}
    </svg>
  )
}

export function NoteMap({
  graph,
  sample,
  anchor,
}: {
  graph: Network
  sample: boolean
  anchor?: string
}) {
  const initial = graph.index.get('note:' + anchor) ?? 0
  const [index, select] = useState(initial)
  const [pinned, pins] = useState<Set<number>>(() => new Set())
  const [expanded, expand] = useState(false)
  const surface = useRef<HTMLElement>(null)
  const container = useRef<HTMLDivElement>(null)
  const details = useRef<HTMLElement>(null)
  const runtime = useRef<ReturnType<typeof bindMap> | null>(null)
  const prefix = sample ? 'notes/examples/' : 'notes/'
  const active = graph.vertices[index] ? index : initial
  const v = graph.vertices[active]!
  const page = v.page
  const related = useMemo(() => connectedNotes(graph, active), [graph, active])
  const selected = (i: number) => runtime.current?.focus(i, true)
  const locked = pinned.has(active)
  const picture = useMemo(() => <Field graph={graph} />, [graph])
  useLayoutEffect(() => {
    const engine = bindMap(surface.current!, graph, initial, select, (i) => {
      const target = graph.vertices[i]!
      if (target.page) go(prefix + target.page.id)
      else runtime.current?.focus(i, true)
    })
    runtime.current = engine
    return () => {
      engine.dispose()
      runtime.current = null
    }
  }, [graph, initial, prefix])
  useLayoutEffect(() => {
    if (details.current) details.current.scrollTop = 0
  }, [active])
  useEffect(() => {
    if (!expanded) return
    const wrapper = container.current!
    const excluded: HTMLElement[] = []
    for (let p: HTMLElement | null = wrapper; p && p !== document.body; p = p.parentElement) {
      for (const n of p.parentElement?.children ?? [])
        if (n instanceof HTMLElement && n !== p && !n.inert) {
          n.inert = true
          excluded.push(n)
        }
    }
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') expand(false)
    }
    window.addEventListener('keydown', close)
    return () => {
      window.removeEventListener('keydown', close)
      for (const n of excluded) n.inert = false
    }
  }, [expanded])
  const Kind = kinds[v.kind].icon
  return (
    <div
      ref={container}
      className={'nm-layout' + (expanded ? ' nm-expanded' : '')}
      role={expanded ? 'dialog' : undefined}
      aria-modal={expanded || undefined}
      aria-label="笔记关联图谱"
    >
      <section className="nm-stage" ref={surface}>
        <div className="nm-toolbar">
          <FindVertex graph={graph} choose={selected} />
          <button
            type="button"
            className={'nm-picked nm-' + v.kind}
            aria-label={'定位到' + nodeKinds[v.kind] + '「' + v.title + '」'}
            onClick={() => selected(active)}
          >
            <Kind size={14} />
            <span className="clip">{v.title}</span>
          </button>
          <small>
            {graph.vertices.length} 个节点 · {graph.bonds.length} 条关联
          </small>
          <div className="nm-actions">
            <IconButton icon={Scan} label="适应画布" onClick={() => runtime.current?.fit()} />
            <IconButton
              icon={RotateCcw}
              label="重排并解除固定"
              onClick={() => {
                pins(new Set())
                runtime.current?.reset()
              }}
            />
            <IconButton
              icon={expanded ? Minimize2 : Maximize2}
              label={expanded ? '退出全屏' : '全屏查看'}
              onClick={() => expand(!expanded)}
            />
          </div>
        </div>
        <div className="nm-viewport">
          {picture}
          <div className="nm-tip" hidden aria-hidden="true">
            <strong />
            <span />
          </div>
        </div>
        <div className="nm-footer">
          <div className="nm-legend">
            {entries
              .filter((k) => graph.vertices.some((x) => x.kind === k))
              .map((k) => (
                <span key={k}>
                  <i className={'nm-dot nm-' + k} />
                  {nodeKinds[k]}
                </span>
              ))}
          </div>
          <small>
            <MousePointer2 size={14} />
            <span>拖动节点 · 滚轮缩放 · 双击打开</span>
          </small>
          <div className="nm-zoom">
            <IconButton
              icon={Minus}
              label="缩小图谱"
              onClick={() => runtime.current?.zoom(1 / 1.24)}
            />
            <button
              className="nm-ratio"
              type="button"
              title="恢复全图"
              aria-label="恢复全图"
              onClick={() => runtime.current?.fit()}
            >
              100%
            </button>
            <IconButton icon={Plus} label="放大图谱" onClick={() => runtime.current?.zoom(1.24)} />
          </div>
        </div>
      </section>
      <aside className="nm-detail" ref={details}>
        <div className="row apart">
          <span className={'nm-kind nm-' + v.kind}>
            <Kind size={16} />
            {sample ? '示范 · ' : ''}
            {nodeKinds[v.kind]}
          </span>
          <div className="nm-actions">
            <IconButton
              icon={LocateFixed}
              label="定位到所选节点"
              onClick={() => selected(active)}
            />
            <IconButton
              icon={locked ? PinOff : Pin}
              aria-pressed={locked}
              label={locked ? '取消固定' : '固定节点'}
              onClick={() => {
                const next = new Set(pinned)
                if (locked) next.delete(active)
                else next.add(active)
                pins(next)
                runtime.current?.lock(active, !locked)
              }}
            />
          </div>
        </div>
        <div aria-live="polite" aria-atomic="true">
          <h2>{v.title}</h2>
          <p>{v.description}</p>
        </div>
        {page && !!page.tags.length && (
          <div className="nm-tags">
            {[...new Set(page.tags)].map((tag) => (
              <button
                type="button"
                key={tag}
                onClick={() => selected(graph.index.get('tag:' + tag)!)}
              >
                # {tag}
              </button>
            ))}
          </div>
        )}
        {page ? (
          <To path={prefix + page.id} bold>
            查看原文
          </To>
        ) : v.path ? (
          <To path={v.path}>查看来源</To>
        ) : null}
        <div className="nm-neighbors">
          <h3>
            {page ? '关联笔记' : '包含的笔记'}
            <small>{related.length}</small>
          </h3>
          {related.map(({ i, note, reasons }) => (
            <div className="nm-neighbor" key={note.id}>
              <button type="button" onClick={() => selected(i)} title={'定位 · ' + note.title}>
                <strong>{note.title}</strong>
                <small>{reasons.join(' · ')}</small>
              </button>
              <a
                href={'#/' + prefix + note.id}
                title="打开原文"
                aria-label={'打开原文 · ' + note.title}
              >
                <ArrowUpRight size={16} />
              </a>
            </div>
          ))}
          {!related.length && <p>同一笔记本、共同标签、同一出处或相互引用的笔记会显示在这里。</p>}
        </div>
        {page && (
          <button
            className="nm-folder"
            type="button"
            onClick={() => selected(graph.index.get('book:' + page.book)!)}
          >
            <BookOpen size={16} />
            <span className="clip">{page.book}</span>
            <ChevronRight size={14} />
          </button>
        )}
      </aside>
    </div>
  )
}
