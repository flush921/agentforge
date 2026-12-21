import { useEffect, useRef, useState } from 'react'
import { ZoomIn, ZoomOut, Focus, Orbit, Pause, Search, Move, ArrowUpRight, X } from 'lucide-react'
import { orbitLegend, type OrbitNode, type OrbitLink, type OrbitKind } from '@/defense/knowledge'
import { renderOrbit, type OrbitController } from './orbit-engine'
import { IconButton } from './shared'

export function OrbitView({
  nodes,
  links,
  selected,
  choose,
  fallback,
}: {
  nodes: OrbitNode[]
  links: OrbitLink[]
  selected: string
  choose: (id: string) => void
  fallback: () => void
}) {
  const element = useRef<HTMLCanvasElement>(null)
  const engine = useRef<OrbitController | undefined>(undefined)
  const [spin, rotate] = useState(false)
  const [hovered, describe] = useState('')
  const hint = nodes.find((node) => node.key === hovered)
  const [scale, zoom] = useState(1)
  const [query, search] = useState('')
  const [fold, expand] = useState<OrbitKind>()
  const [show, open] = useState(false)
  const latest = useRef({ selected, choose, fallback })
  const center = nodes.find((n) => n.key === selected)
  useEffect(() => {
    latest.current = { selected, choose, fallback }
    engine.current?.focus(selected)
  }, [selected, choose, fallback])
  useEffect(() => {
    const el = element.current!
    const world = renderOrbit(
      el,
      nodes,
      links,
      latest.current.selected,
      (id) => latest.current.choose(id),
      describe,
    )
    if (!world) {
      latest.current.fallback()
      return
    }
    engine.current = world
    return () => {
      world.dispose()
      engine.current = undefined
    }
  }, [nodes, links])
  useEffect(() => {
    engine.current?.scale(scale)
    engine.current?.rotate(spin)
  }, [scale, spin, nodes, links])
  const tag = query.toLowerCase().trim()
  const results = nodes.filter(
    (n) =>
      (!fold || n.kind === fold) && (!tag || (n.title + ' ' + n.sub).toLowerCase().includes(tag)),
  )
  const select = (id: string) => {
    choose(id)
    search('')
    expand(undefined)
    open(false)
  }
  return (
    <section className="orbit-window">
      <div className="orbit-legend">
        {(Object.keys(orbitLegend) as OrbitKind[]).map((k) => {
          const count = nodes.filter((n) => n.kind === k).length
          return (
            <button
              key={k}
              type="button"
              aria-pressed={show && k === fold}
              disabled={!count}
              onClick={() => {
                if (show && k === fold) {
                  expand(undefined)
                  open(false)
                } else {
                  search('')
                  expand(k)
                  open(true)
                }
              }}
            >
              <i style={{ background: orbitLegend[k].color }} />
              {orbitLegend[k].title} <b>{count}</b>
            </button>
          )
        })}
        <IconButton
          icon={show ? X : Search}
          label={show ? '收起节点目录' : '查找节点'}
          onClick={() => {
            search('')
            expand(undefined)
            open(!show)
          }}
        />
      </div>
      <div className="orbit-canvas">
        <canvas
          ref={element}
          tabIndex={0}
          role="img"
          aria-label={
            '空间证据图谱，中心为' +
            (center?.title ?? '') +
            '。拖动或用方向键旋转，也可从节点目录选择。'
          }
        />
        {show && (
          <div
            className="node-directory"
            onKeyDown={(e) => {
              if (e.key === 'Escape') open(false)
            }}
          >
            <label className="search">
              <Search size={15} />
              <input
                type="search"
                maxLength={100}
                value={query}
                onChange={(e) => search(e.target.value)}
                placeholder={fold ? '搜索' + orbitLegend[fold].title : '搜索节点、页码或评委'}
                aria-label="搜索图谱节点"
              />
            </label>
            <div>
              {results.map((n) => (
                <button key={n.key} aria-pressed={n.key === selected} onClick={() => select(n.key)}>
                  <i style={{ background: orbitLegend[n.kind].color }} />
                  <span className="flex1">
                    <strong className="clip">{n.title}</strong>
                    <small className="clip">{n.sub}</small>
                  </span>
                  <ArrowUpRight size={14} />
                </button>
              ))}
              {!results.length && <p>没有匹配的节点</p>}
            </div>
          </div>
        )}
      </div>
      <div className="orbit-tools">
        <small>
          <Move size={14} />
          <b className="clip" title={hint?.title}>
            {hint
              ? orbitLegend[hint.kind].title + ' · ' + hint.title
              : nodes.length > 72
                ? '显示中心附近的 72 个节点'
                : '拖动旋转 · 点选聚焦'}
          </b>
        </small>
        <div>
          <button
            className="orb-spin"
            type="button"
            aria-pressed={spin}
            onClick={() => rotate((x) => !x)}
          >
            {spin ? <Pause size={15} /> : <Orbit size={15} />}
            {spin ? '停止旋转' : '自动旋转'}
          </button>
          <IconButton
            icon={ZoomOut}
            label="缩小空间图谱"
            onClick={() => zoom((t) => Math.max(0.58, t - 0.16))}
            disabled={scale <= 0.58}
          />
          <span>{Math.round(scale * 100)}%</span>
          <IconButton
            icon={ZoomIn}
            label="放大空间图谱"
            onClick={() => zoom((t) => Math.min(2, t + 0.16))}
            disabled={scale >= 2}
          />
          <IconButton
            icon={Focus}
            label="图谱回正"
            onClick={() => {
              rotate(false)
              zoom(1)
              engine.current?.recenter()
            }}
          />
        </div>
      </div>
    </section>
  )
}
