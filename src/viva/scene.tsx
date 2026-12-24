import { useEffect, useId, useRef, useState } from 'react'
import { judges, type Role } from '@/defense/core'
import type { Stage } from './stage'
import type { Space, Angle, qualityLabel } from './stage-view'
import { Portrait } from './portrait'

function SceneDrawing({
  space,
  role,
  choose,
}: {
  space?: Space
  role: Role
  choose: (role: Role) => void
}) {
  const id = useId().replace(/:/g, '')
  const hall = !space || space === 'hall'
  return (
    <div className="model-drawing">
      <svg
        aria-hidden="true"
        viewBox="0 0 720 414"
        width="100%"
        height="100%"
        preserveAspectRatio={space ? 'xMidYMid meet' : 'xMidYMid slice'}
      >
        <defs>
          <linearGradient id={id + 'floor'} x2=".21" y2=".98">
            <stop stopColor="#7fbfb3" />
            <stop offset="1" stopColor="#255c55" />
          </linearGradient>
          <linearGradient id={id + 'teal'}>
            <stop stopColor="#12453f" />
            <stop offset=".4" stopColor="#32736a" />
            <stop offset="1" stopColor="#0c3836" />
          </linearGradient>
          <linearGradient id={id + 'gold'}>
            <stop stopColor="#a97c4e" />
            <stop offset=".3" stopColor="#f0c183" />
            <stop offset=".88" stopColor="#ddb77c" />
            <stop offset="1" stopColor="#c78053" />
          </linearGradient>
        </defs>
        {!space && <rect x="-120" width="960" height="414" fill="#194946" />}
        <g transform={space ? 'translate(30 6) scale(.917)' : 'translate(-44 -27) scale(1.125)'}>
          {space && (
            <>
              <ellipse cx="360" cy="335" rx="319" ry="85" fill="#224e44" opacity=".13" />
              <path
                d="M39 291A321 104 0 0 0 681 291V314A321 104 0 0 1 39 314Z"
                fill={'url(#' + id + 'teal)'}
              />
              <ellipse
                cx="360"
                cy="293"
                rx="321"
                ry="103"
                stroke="#f9e2ad"
                strokeWidth="9"
                fill={'url(#' + id + 'floor)'}
              />
              <ellipse
                cx="360"
                cy="294"
                rx="294"
                ry="89"
                stroke="#ffdc93"
                strokeWidth="2"
                fill="none"
              />
            </>
          )}
          {hall ? (
            <>
              <path d="M50 299V105Q360-14 670 105V299Z" fill={'url(#' + id + 'gold)'} />
              {Array.from({ length: 45 }, (_, i) => (
                <path
                  key={i}
                  d={
                    'M' +
                    (60 + i * 13.6).toFixed(1) +
                    ' ' +
                    (108 - 58 * Math.sin((i / 44) * Math.PI)).toFixed(3) +
                    'V278'
                  }
                  stroke="#9e6039"
                  strokeWidth="5"
                />
              ))}
              <path
                d="M107 270A253 253 0 0 1 613 270Z"
                fill={'url(#' + id + 'teal)'}
                stroke="#ffe2a7"
                strokeWidth="12"
              />
              <path
                d="M127 270A233 233 0 0 1 593 270"
                fill="none"
                stroke="#9dcbba"
                strokeWidth="2"
              />
              <path
                d="M330 68V80L360 90 390 80V68M337 62L360 72 383 62"
                fill="none"
                stroke="#ffd797"
                strokeWidth="5"
                strokeLinecap="round"
              />
              {judges.map((j, i) => (
                <g key={j.id} transform={'translate(' + (111 + i * 168) + ' 97)'}>
                  <rect width="162" height="136" y="65" fill="#92633e" rx="40" />
                  {role === j.id && (
                    <ellipse
                      cx="81"
                      cy="70"
                      rx="77"
                      ry="77"
                      stroke="#9cf6c6"
                      strokeWidth="3"
                      fill="#80e4bf"
                      fillOpacity=".18"
                    />
                  )}
                  <svg width="162" height="188">
                    <Portrait role={j.id} body />
                  </svg>
                </g>
              ))}
              <path d="M75 278Q360 226 645 278V321Q360 383 75 321Z" fill={'url(#' + id + 'teal)'} />
              <ellipse cx="360" cy="274" rx="286" ry="34" fill={'url(#' + id + 'gold)'} />
              <path d="M78 307Q360 366 642 307" fill="none" stroke="#72ffd2" strokeWidth="4" />
              {judges.map((j, i) => (
                <g key={j.id} transform={'translate(' + (154 + i * 168) + ' 267)'}>
                  <rect
                    width="76"
                    height="27"
                    rx="4"
                    fill="#17413b"
                    stroke="#e0bf8d"
                    strokeWidth="2"
                  />
                  <text
                    x="38"
                    y="19"
                    textAnchor="middle"
                    fill="#ffedbd"
                    fontSize="14"
                    fontWeight="600"
                  >
                    {j.title}
                  </text>
                  <path d="M89 9Q100-30 79-34" fill="none" stroke="#343a3b" strokeWidth="4" />
                  <circle cx="79" cy="-34" r="6" fill="#233632" />
                </g>
              ))}
            </>
          ) : space === 'archive' ? (
            <>
              {[-1, 1, 0].map((i) => (
                <g
                  key={i}
                  transform={
                    'translate(' +
                    (272 + i * 152) +
                    ' ' +
                    (50 + 45 * Math.abs(i)) +
                    ') rotate(' +
                    13 * i +
                    ' 88 115)'
                  }
                >
                  <rect
                    width="176"
                    height="230"
                    rx="14"
                    fill={i < 0 ? '#28736b' : i ? '#f7d7a4' : '#fffcf4'}
                    stroke="#c9b292"
                    strokeWidth="4"
                  />
                  <path
                    d="M22 35H96M22 62H135M22 80H144"
                    stroke={i < 0 ? '#dcecd8' : '#278879'}
                    strokeWidth="8"
                    strokeLinecap="round"
                  />
                  {[57, 37, 85, 49, 92].map((h, k) => (
                    <rect
                      key={k}
                      width="17"
                      x={22 + k * 28}
                      y={202 - h}
                      height={h}
                      rx="4"
                      fill={i < 0 ? '#fcde9d' : '#3c9f89'}
                    />
                  ))}
                </g>
              ))}
            </>
          ) : (
            <>
              {[0, 1, 2].map((i) => (
                <ellipse
                  key={i}
                  cx="360"
                  cy="190"
                  rx="220"
                  ry="82"
                  stroke="#50aca1"
                  strokeWidth="4"
                  fill="none"
                  transform={'rotate(' + (i * 54 - 31) + ' 360 190)'}
                />
              ))}
              {Array.from({ length: 9 }, (_, i) => {
                const a = (i / 9) * 2 * Math.PI,
                  x = (360 + 215 * Math.cos(a)).toFixed(3),
                  y = (190 + 129 * Math.sin(a)).toFixed(3)
                return (
                  <g key={i}>
                    <path d={'M360 190L' + x + ' ' + y} stroke="#227a65" strokeWidth="3" />
                    <circle
                      cx={x}
                      cy={y}
                      r="24"
                      fill={['#328578', '#ffc16f', '#719bc9'][i % 3]}
                      stroke="#fff"
                      strokeWidth="4"
                    />
                  </g>
                )
              })}
              <circle
                cx="360"
                cy="190"
                r="68"
                fill={'url(#' + id + 'teal)'}
                stroke="#fce6ae"
                strokeWidth="6"
              />
            </>
          )}
        </g>
      </svg>
      {hall &&
        judges.map((j, i) => (
          <button
            key={j.id}
            style={{ left: 19 + 21 * i + '%' }}
            aria-label={'选择' + j.name}
            onClick={() => choose(j.id)}
            type="button"
          />
        ))}
    </div>
  )
}

type Quality = keyof typeof qualityLabel
export function Scene({
  role,
  choose,
  space,
  angle = 'panel',
  projection = '',
  speaking = false,
  raised = false,
  still = false,
  report,
  api,
}: {
  role: Role
  choose: (id: Role) => void
  space?: Space
  angle?: Angle
  projection?: string
  speaking?: boolean
  raised?: boolean
  still?: boolean
  report?: (q: Quality) => void
  api?: { current: Stage | null }
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const manager = useRef<Stage | null>(null)
  const [quality, update] = useState<Quality>('loading')
  const latest = useRef({ role, speaking, raised, angle, choose, report, space, projection })
  useEffect(() => {
    latest.current = { role, speaking, raised, angle, choose, report, space, projection }
    manager.current?.focus(role)
    manager.current?.speak(speaking)
    manager.current?.raise(raised)
    if (space) manager.current?.display(space)
  }, [role, speaking, raised, angle, choose, report, space, projection])
  useEffect(() => {
    manager.current?.project(projection)
  }, [projection])
  useEffect(() => {
    manager.current?.angle(angle)
  }, [angle])
  useEffect(() => {
    let active = true
    const set = (v: Quality) => {
      if (active) {
        update(v)
        latest.current.report?.(v)
      }
    }
    const fail = () => {
      if (active) {
        set('failed')
        manager.current?.dispose()
        manager.current = null
        if (api) api.current = null
      }
    }
    void Promise.resolve()
      .then(async () => {
        if (!active) return
        if (still) {
          set('still')
          return
        }
        set('loading')
        const { mount } = await import('./stage')
        if (!active || !canvas.current) return
        const scene = mount(
          canvas.current,
          latest.current.role,
          (id) => latest.current.choose(id),
          fail,
          latest.current.space,
          () => set('ready'),
        )
        manager.current = scene
        if (api) api.current = scene
        scene.project(latest.current.projection)
        scene.angle(latest.current.angle)
        scene.speak(latest.current.speaking)
        scene.raise(latest.current.raised)
      })
      .catch(fail)
    return () => {
      active = false
      manager.current?.dispose()
      manager.current = null
      if (api) api.current = null
    }
  }, [still, api])
  return (
    <div className={'live-model model-' + quality}>
      {(quality !== 'ready' || still) &&
        (angle === 'audience' ? (
          <div className="rp-student-silhouette">
            <svg viewBox="0 0 380 180" aria-label="台上的模拟主讲">
              <rect width="380" height="180" fill="#165851" />
              <rect x="128" y="26" width="229" height="125" rx="6" fill="#eee3c8" />
              <path stroke="#41857f" strokeWidth="7" d="M150 52h126 M150 74h162 M150 96h109" />
              <ellipse cx="89" cy="128" rx="39" ry="46" fill="#208473" />
              <circle cx="89" cy="63" r="32" fill="#f6bc91" />
              <path d="M56 67Q40 10 91 21Q125 18 123 59L100 40Q69 45 56 67" fill="#402820" />
              <path
                fill="none"
                stroke="#38252a"
                strokeWidth="4"
                d="M80 60v6m21-6v6m-16 9q6 7 12 0"
              />
              <path d="M32 184V123H136V184" fill="#a67441" />
            </svg>
          </div>
        ) : (
          <SceneDrawing space={space} role={role} choose={choose} />
        ))}
      {!still && (
        <canvas
          ref={canvas}
          className={quality}
          aria-label={
            angle === 'audience'
              ? '评委视角 · 模拟主讲'
              : space === 'archive'
                ? '多模态材料展台'
                : space === 'atlas'
                  ? '证据图谱模型'
                  : '三维答辩厅，可拖动视角或点选评委'
          }
        />
      )}
    </div>
  )
}
