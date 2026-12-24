import { useId } from 'react'
import type { Role } from '@/defense/core'

// Independent vector portraits for the small seat selectors and the no-WebGL view.
export function Portrait({
  role,
  body = false,
  shield = false,
}: {
  role: Role
  body?: boolean
  shield?: boolean
}) {
  const id = useId().replace(/:/g, '')
  const lead = role === 'data',
    tech = role === 'tech'
  const skin = lead ? '#ffd1af' : tech ? '#efaf7e' : '#f9bb88'
  const hair = lead ? '#392e37' : tech ? '#383b46' : '#74412c'
  const shade = lead ? '#5a3b42' : tech ? '#626878' : '#9c5a3d'
  const suit = lead ? '#14745f' : tech ? '#233e60' : '#d49859'
  return (
    <svg
      viewBox={body ? '0 0 100 116' : '0 0 100 100'}
      aria-hidden="true"
      width="100%"
      height="100%"
    >
      <defs>
        <radialGradient id={id + 'skin'} cx=".32" cy=".28" r=".84">
          <stop stopColor="#ffe7c8" />
          <stop offset=".74" stopColor={skin} />
          <stop offset="1" stopColor="#d9855d" />
        </radialGradient>
        <linearGradient id={id + 'hair'} x2=".61" y2="1">
          <stop stopColor={shade} />
          <stop offset=".8" stopColor={hair} />
        </linearGradient>
      </defs>
      <g transform={body ? 'translate(0 0)' : 'translate(-4 -1) scale(1.08)'}>
        {lead && (
          <path d="M15 45Q11 9 48 7Q84 5 85 40L88 69Q80 83 50 76Q20 83 12 70Z" fill={hair} />
        )}
        <path d="M7 116V101Q8 73 50 74Q92 73 93 101V116Z" fill={suit} />
        <path d="M30 78L50 108 70 78Z" fill="#fff6df" />
        <path d="M39 61H61V79Q50 89 39 79Z" fill={skin} />
        {tech && <path d="M45 83H55L53 88 56 97 50 105 44 97 47 88Z" fill="#4e6e94" />}
        <g fill={skin}>
          <ellipse cx="18" cy="48" rx="6" ry="8" />
          <ellipse cx="82" cy="48" rx="6" ry="8" />
        </g>
        <path
          d="M19 43Q19 10 50 10Q81 11 81 43C81 66 70 76 50 76C30 76 19 65 19 43Z"
          fill={'url(#' + id + 'skin)'}
        />
        <path
          fill={'url(#' + id + 'hair)'}
          d={
            lead
              ? 'M15 51Q3 13 39 6Q75 -2 85 31L80 54Q74 29 58 20Q47 34 25 34L21 56Z'
              : tech
                ? 'M17 46Q12 29 19 21L12 18Q24 15 32 8Q49 -2 67 10Q83 12 84 28L81 50 74 31 67 23Q47 31 26 27L21 48Z'
                : 'M18 45Q11 39 16 25Q11 15 28 13Q33 4 47 9Q62 0 70 13Q90 14 80 45L72 29Q65 35 58 27Q47 36 41 28Q26 35 25 29Z'
          }
        />
        {[-1, 1].map((d) => (
          <g key={d} transform={'translate(50 0) scale(' + d + ' 1)'}>
            <g className={d < 0 ? 'host-gaze gaze-left' : 'host-gaze'}>
              <ellipse cx="13" cy="46" rx="2.75" ry="3.75" fill="#2d2326" />
              <circle cx="12.5" cy="45" r=".9" fill="#fff" />
            </g>
            <ellipse cx="20" cy="54" rx="5" ry="2.8" fill="#d36954" opacity=".36" />
            <path
              d="M7 37Q13 34 19 37"
              stroke={hair}
              strokeWidth="2.2"
              strokeLinecap="round"
              fill="none"
            />
            {tech && (
              <>
                <ellipse
                  cx="14"
                  cy="46"
                  rx="10.9"
                  ry="9.6"
                  stroke="#34343d"
                  strokeWidth="2.05"
                  fill="none"
                />
                <path d="M25 45L31 43M3 45H0" stroke="#34343d" strokeWidth="2" />
              </>
            )}
            {lead && <circle cx="32" cy="57" r="2.7" fill="#fff4d5" />}
          </g>
        ))}
        <path
          d="M49 48L47 53Q48 55 52 54"
          fill="none"
          stroke="#d48c68"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <path
          d="M44 60Q50 65 56 60"
          fill="none"
          stroke={lead ? '#ad4244' : '#794333'}
          strokeWidth="2"
          strokeLinecap="round"
        />
        {shield &&
          [-1, 1].map((d) => (
            <g key={'hand' + d} transform={'translate(50 0) scale(' + d + ' 1)'}>
              <g className="host-hand">
                <path
                  d="M39 120 Q56 91 33 52 L18 59 Q21 75 14 94 L13 120Z"
                  fill={suit}
                  stroke={hair}
                  strokeOpacity=".26"
                />
                <path d="M17 62 L32 55L35 61L19 68Z" fill="#fffbe7" />
                <path
                  d="M30 58 Q35 50 28 41 L17 31 Q13 28 11 32 L6 31Q1 32 4 37 Q-1 36 2 42Q0 45 4 48L12 54 Q5 51 6 56 Q6 59 18 62 Q24 64 30 58"
                  fill={'url(#' + id + 'skin)'}
                  stroke="#c68563"
                  strokeWidth=".96"
                />
                <path
                  d="M11 32L19 38M4 37L16 44M2 42L13 49"
                  fill="none"
                  stroke="#b97250"
                  strokeWidth=".94"
                  strokeLinecap="round"
                />
              </g>
            </g>
          ))}
      </g>
    </svg>
  )
}
