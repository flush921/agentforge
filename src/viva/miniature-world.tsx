import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Maximize, ZoomIn, ZoomOut, RotateCcw, RotateCw, Map as MapIcon, Box } from 'lucide-react'
import type { DioramaAPI } from './diorama'
import { chime } from './glass-audio'
import './miniature-world.css'
export type Marker = { title: string; sub?: string; complete?: boolean; x: number; y: number }
export function MiniatureWorld({
  places,
  selected,
  select,
  kind,
  phase = -1,
  children,
}: {
  places: Marker[]
  selected: number
  select: (i: number) => void
  kind: 'trail' | 'gallery'
  phase?: number
  children: ReactNode
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const labels = useRef<(HTMLButtonElement | null)[]>([])
  const api = useRef<DioramaAPI | null>(null)
  const [flat, flip] = useState(false)
  const [failed, fail] = useState(false)
  const latest = useRef({ selected, phase, select })
  useEffect(() => {
    latest.current = { selected, phase, select }
  }, [selected, phase, select])
  useEffect(() => {
    api.current?.select(selected, phase)
  }, [selected, phase])
  useEffect(() => {
    if (flat || failed) return
    let alive = true
    async function draw() {
      try {
        const [{ diorama }, world] = await Promise.all([
          import('./diorama'),
          kind === 'trail'
            ? import('./academy/islands').then((m) => m.archipelago)
            : import('./campus/gallery-set').then((m) => m.gallerySet),
        ])
        if (!alive || !canvas.current) return
        api.current = diorama(
          canvas.current,
          labels.current.filter((e): e is HTMLButtonElement => !!e),
          world,
          () => {
            if (alive) fail(true)
          },
          (i) => {
            if (!alive) return
            chime('seat', i / labels.current.length)
            latest.current.select(i)
          },
        )
        api.current.select(latest.current.selected, latest.current.phase)
      } catch (error) {
        if (alive) {
          if (process.env.NODE_ENV === 'development') console.warn('三维场景初始化失败', error)
          fail(true)
        }
      }
    }
    void draw()
    return () => {
      alive = false
      api.current?.dispose()
      api.current = null
    }
  }, [flat, failed, kind])
  return (
    <div className={'mw-world mw-' + kind} data-closeup={phase >= 0 || undefined}>
      <div className="mw-canvas" key={Number(flat || failed)}>
        <div className="mw-underlay">{children}</div>
        {!flat && !failed && (
          <canvas
            aria-label={kind === 'trail' ? '问辩群山，可拖动旋转' : '作品展厅，可拖动旋转'}
            ref={canvas}
          />
        )}
        {places.map(({ title, x, y, sub, complete }, i) => (
          <button
            ref={(el) => {
              labels.current[i] = el
            }}
            key={i}
            style={{ left: x + '%', top: y + '%' }}
            className="mw-label"
            data-complete={complete || undefined}
            title={sub}
            aria-label={
              (complete ? '已通过 · ' : String(i + 1).padStart(2, '0') + ' ') +
              title +
              (sub ? ' · ' + sub : '')
            }
            onClick={() => {
              chime('seat', i / places.length)
              select(i)
            }}
            aria-pressed={selected === i}
          >
            <b>{complete ? '✓' : String(i + 1).padStart(2, '0')}</b>
            <span>{title}</span>
          </button>
        ))}
      </div>
      <div className="mw-bottom">
        <span>{failed ? '轻量导览' : flat ? '平面导览' : '拖动旋转'}</span>
        {failed ? (
          <div>
            <button type="button" onClick={() => fail(false)} title="重试三维场景">
              <Box />
              重试三维
            </button>
          </div>
        ) : (
          <div>
            {!flat && (
              <>
                <button
                  title="向左旋转"
                  aria-label="向左旋转"
                  onClick={() => api.current?.turn(-0.48)}
                >
                  <RotateCcw />
                </button>
                <button
                  title="向右旋转"
                  aria-label="向右旋转"
                  onClick={() => api.current?.turn(0.48)}
                >
                  <RotateCw />
                </button>
                <button aria-label="拉近" title="拉近" onClick={() => api.current?.zoom(0.15)}>
                  <ZoomIn />
                </button>
                <button title="拉远" aria-label="拉远" onClick={() => api.current?.zoom(-0.15)}>
                  <ZoomOut />
                </button>
                <button aria-label="回到正面" title="回到正面" onClick={() => api.current?.reset()}>
                  <Maximize />
                </button>
              </>
            )}
            <button title={flat ? '三维场景' : '平面导览'} onClick={() => flip(!flat)}>
              {flat ? <Box /> : <MapIcon />}
              {flat ? '三维' : '平面'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
