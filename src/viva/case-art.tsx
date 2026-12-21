import { useId } from 'react'
import { type Example } from '@/defense/core'

// Three miniature models use the same ceramic, brass and colored-paper palette as the hall.
export function CaseArt({ id }: { id: Example }) {
  const uid = useId().replace(/:/g, '')
  const [a, b, ink, mid, bright] = (
    {
      forge: ['#c6f1df', '#9fd7cb', '#15534e', '#378e83', '#aff4d3'],
      water: ['#d9eefc', '#b7d5e8', '#215671', '#428cb5', '#9be2ff'],
      voice: ['#fff0d3', '#f3c290', '#8e4423', '#d77541', '#ffdc83'],
    } as const
  )[id]
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 166"
      preserveAspectRatio="xMidYMid slice"
      width="100%"
      height="100%"
    >
      <defs>
        <linearGradient id={uid + 'b'} x2=".8" y2="1">
          <stop stopColor={a} />
          <stop offset="1" stopColor={b} />
        </linearGradient>
        <linearGradient id={uid + 'side'}>
          <stop stopColor={mid} />
          <stop offset=".4" stopColor={ink} />
          <stop offset="1" stopColor={mid} />
        </linearGradient>
        <linearGradient id={uid + 'top'} x2=".6" y2="1">
          <stop stopColor="white" />
          <stop offset="1" stopColor={bright} />
        </linearGradient>
        <radialGradient id={uid + 'drop'} cx=".34" cy=".25" r=".92">
          <stop stopColor="#d4f7ff" />
          <stop offset=".5" stopColor={mid} />
          <stop offset="1" stopColor={ink} />
        </radialGradient>
        <pattern id={uid + 'paper'} width="54" height="26" patternUnits="userSpaceOnUse">
          <path
            d="M0 13L27 0L54 13L27 26Z"
            fill="none"
            stroke="white"
            strokeWidth=".9"
            opacity=".44"
          />
        </pattern>
      </defs>
      <rect width="400" height="166" fill={'url(#' + uid + 'b)'} />
      <rect width="400" height="166" fill={'url(#' + uid + 'paper)'} />
      <g opacity=".55" stroke="#fff" fill="none">
        <ellipse cx="204" cy="117" rx="180" ry="60" />
        <ellipse cx="204" cy="117" rx="148" ry="49" />
      </g>
      <ellipse cx="205" cy="132" rx="105" ry="27" fill={ink} opacity=".14" />
      <path d="M104 112a96 28 0 0 0 192 0v13a96 28 0 0 1-192 0Z" fill={'url(#' + uid + 'side)'} />
      <ellipse
        cx="200"
        cy="111"
        rx="96"
        ry="28"
        fill={'url(#' + uid + 'top)'}
        stroke="#fff"
        strokeWidth="2"
      />
      <ellipse cx="200" cy="111" rx="80" ry="21" fill={mid} opacity=".24" />
      {id === 'forge' ? (
        <>
          <g stroke={ink} strokeWidth="2.2" opacity=".8" fill="none" strokeDasharray="4 3">
            <path d="M126 89L201 43 276 89 201 113Z M201 113V43" />
          </g>
          {[
            [200, 46, 1],
            [125, 92, 0.67],
            [275, 92, 0.67],
            [200, 116, 0.75],
          ].map(([x, y, k], i) => (
            <g key={i} transform={'translate(' + x + ' ' + y + ') scale(' + k + ')'}>
              <path d="M0 -30L35 -13V25L0 42-35 25V-13Z" fill={i === 0 ? ink : mid} />
              <path d="M-35 -13L0 4V42L-35 25Z" fill={i === 0 ? mid : ink} />
              <path
                d="M0 -30L35 -13 0 4 -35 -13Z"
                stroke="#fff"
                strokeWidth="1.2"
                fill={'url(#' + uid + 'top)'}
              />
              <path d="M-13 -13L0 -19 13 -13 0 -7Z" fill={i ? '#eda055' : mid} />
              <path
                d="M-27 0L-7 10M-27 9L-16 14"
                stroke={bright}
                strokeWidth="3"
                strokeLinecap="round"
              />
            </g>
          ))}
        </>
      ) : id === 'water' ? (
        <>
          {[48, 68, 85].map((r) => (
            <ellipse
              key={r}
              cx="200"
              cy="109"
              rx={r}
              ry={r * 0.285}
              fill="none"
              stroke="#fff"
              strokeWidth="2"
            />
          ))}
          <path
            d="M202 9C196 40 162 55 162 79A40 36 0 0 0 242 79C242 52 213 36 202 9Z"
            fill={'url(#' + uid + 'drop)'}
            stroke="#e9ffff"
            strokeWidth="2"
          />
          <path
            d="M176 83 Q173 70 190 54"
            fill="none"
            stroke="#fff"
            strokeWidth="6"
            strokeLinecap="round"
            opacity=".82"
          />
          {[
            [127, 75, 12],
            [282, 67, 21],
            [259, 35, 7],
          ].map(([cx, cy, r], i) => (
            <circle key={i} cx={cx} cy={cy} r={r} fill={'url(#' + uid + 'drop)'} />
          ))}
        </>
      ) : (
        <>
          <path
            d="M139 95V78C139 7 261 7 261 78V95"
            fill="none"
            stroke={ink}
            strokeWidth="18"
            strokeLinecap="round"
          />
          <path
            d="M139 90V74C139 2 261 2 261 74V90"
            fill="none"
            stroke="#fff5dd"
            strokeWidth="9"
            strokeLinecap="round"
          />
          {[139, 261].map((x) => (
            <g key={x}>
              <rect x={x - 19} y="71" width="38" height="52" rx="16" fill={ink} />
              <rect
                x={x - 16}
                y="75"
                width="30"
                height="42"
                rx="12"
                fill={'url(#' + uid + 'drop)'}
              />
            </g>
          ))}
          {[14, 28, 47, 22, 59, 36, 19, 31, 12].map((h, i) => (
            <rect
              key={i}
              x={165 + i * 8}
              y={87 - h / 2}
              width="6"
              height={h}
              rx="3"
              fill={i % 2 === 0 ? ink : mid}
            />
          ))}
        </>
      )}
      <g fill={ink} opacity=".42">
        {[0, 1, 2].map((i) => (
          <path d={'M' + (355 + 9 * i) + ' 20v9m-4 -4.5h8'} key={i} fill="none" stroke={ink} />
        ))}
      </g>
    </svg>
  )
}
