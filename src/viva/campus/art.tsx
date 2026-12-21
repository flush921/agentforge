import { useId } from 'react'
import type { Ink } from '@/defense/campus'

export type Motif = 'notebook' | 'stage' | 'talk' | 'mic' | 'award' | 'post' | 'compass' | 'friends'
export const hue: Record<Motif, Ink> = {
  notebook: 'sun',
  stage: 'lake',
  talk: 'jade',
  mic: 'iris',
  award: 'sun',
  post: 'rose',
  compass: 'jade',
  friends: 'lake',
}

// Original cut-paper miniatures with translucent ceramic edges. All paint servers
// use per-instance IDs so the same object can reappear in a list or the header.
export function Miniature({ motif }: { motif: Motif }) {
  const k = 'wb' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const paint = (id: string) => 'url(#' + k + id + ')'
  const body = paint('body'),
    light = paint('light'),
    gold = paint('gold'),
    dark = paint('dark')
  return (
    <svg className="wb-object" viewBox="0 0 300 182" aria-hidden="true">
      <defs>
        {(
          [
            ['body', ['#f8fffd', 'var(--w-foam)', 'var(--w-mid)', 'var(--w-deep)']],
            ['light', ['#ffffff', '#fffcee', '#ecede0', '#c8cdbc']],
            ['gold', ['#fff6cf', '#ffda93', '#d79443', '#a26025']],
            ['dark', ['var(--w-mid)', 'var(--w-deep)', 'var(--w-ink)']],
          ] as const
        ).map(([id, steps]) => (
          <linearGradient id={k + id} key={id} x1=".12" x2=".88" y2=".86">
            {steps.map((stop, i) => (
              <stop key={stop} offset={i / (steps.length - 1)} stopColor={stop} />
            ))}
          </linearGradient>
        ))}
        <radialGradient id={k + 'bead'} cx=".31" cy=".23" r=".77">
          <stop stopColor="white" />
          <stop offset=".4" stopColor="#ffdf9b" />
          <stop offset="1" stopColor="#c98238" />
        </radialGradient>
        <linearGradient id={k + 'base'}>
          <stop stopColor="var(--w-deep)" />
          <stop offset=".28" stopColor="var(--w-foam)" />
          <stop offset=".78" stopColor="var(--w-mid)" />
          <stop offset="1" stopColor="var(--w-deep)" />
        </linearGradient>
      </defs>
      <g className="wb-plinth">
        <ellipse cx="150" cy="153" rx="112" ry="20" fill="var(--w-deep)" opacity=".12" />
        <path d="M50 138v8a100 22 0 0 0 200 0v-8Z" fill={paint('base')} />
        <ellipse cx="150" cy="138" rx="100" ry="22" fill={light} stroke="white" />
        <ellipse cx="150" cy="138" rx="91" ry="18" fill="none" stroke="#d9ad5a" />
        <ellipse cx="153" cy="136" rx="64" ry="12" fill="var(--w-deep)" opacity=".14" />
      </g>
      <g className="wb-mobile" strokeLinejoin="round" strokeLinecap="round">
        {motif === 'notebook' ? (
          <>
            <g transform="matrix(.94 .19 -.29 .82 111 14)">
              <rect x="4" y="14" width="110" height="127" rx="10" fill={dark} />
              <rect
                x="1"
                y="6"
                width="110"
                height="129"
                rx="9"
                fill={light}
                stroke="#c8bea8"
                strokeWidth="2"
              />
              {[121, 125, 129].map((y) => (
                <path key={y} d={`M10 ${y}h91`} stroke="#c6b384" />
              ))}
              <rect width="110" height="124" rx="10" fill={body} stroke="#fff9ed" strokeWidth="2" />
              <path d="M19 2v120" stroke={dark} strokeWidth="5" />
              <rect x="33" y="23" width="58" height="36" rx="4" fill={light} stroke="#fffcf7" />
              <path d="M42 36h39M42 45h24" stroke="var(--w-deep)" opacity=".65" strokeWidth="3" />
              {[17, 39, 61, 83, 105].map((y) => (
                <path
                  key={y}
                  d={`M8 ${y}c-17 -9 -17 10 -9 10`}
                  fill="none"
                  stroke={gold}
                  strokeWidth="6"
                />
              ))}
              <path d="M76 124v25l7-5 7 5v-25" fill="#b64934" />
            </g>
            <g transform="translate(229 35)rotate(27)">
              <rect width="11" height="101" rx="5" fill={dark} />
              <path d="M0 97l5.5 17L11 97M0 12H11V18H0" fill={gold} />
              <path stroke="#fff" opacity=".7" d="M3 23v67" />
            </g>
          </>
        ) : motif === 'friends' ? (
          <>
            <ellipse cx="148" cy="139" rx="80" ry="13" fill="var(--w-deep)" opacity=".2" />
            <g transform="rotate(-8 110 128)">
              <path d="M61 123C67 68 143 64 155 121Q157 140 114 142Q60 143 61 123Z" fill={dark} />
              <path
                d="M61 118C65 66 143 61 152 117Q154 134 110 136Q59 136 61 118Z"
                fill={body}
                stroke="#fff"
                strokeWidth="2"
              />
              <circle cx="107" cy="56" r="30" fill={body} stroke="#fff" strokeWidth="2.4" />
              <path
                d="M84 48Q89 35 103 34"
                stroke="#fff"
                opacity=".68"
                strokeWidth="5"
                strokeLinecap="round"
                fill="none"
              />
            </g>
            <g transform="rotate(9 192 133)">
              <path
                d="M143 128C144 82 223 76 231 125Q231 141 189 144Q145 144 143 128Z"
                fill={gold}
              />
              <path
                d="M143 123C144 77 223 71 230 120Q230 137 188 139Q145 140 143 123Z"
                fill={light}
                stroke="#fff"
                strokeWidth="2"
              />
              <circle
                cx="187"
                cy="63"
                r="26"
                fill={paint('bead')}
                stroke="#fff7e2"
                strokeWidth="2"
              />
            </g>
            <g transform="translate(124 74) rotate(-6 27 27)">
              <circle cx="28" cy="27" r="28" fill={light} stroke="#fff" strokeWidth="2" />
              <path d="M28 43 12 27C3 16 19 8 28 19 36 7 53 16 44 28Z" fill="#d7795f" />
            </g>
          </>
        ) : motif === 'talk' ? (
          <>
            <g transform="translate(62 37)rotate(-7)">
              <path
                d="M19 5h80q21 0 21 21v39q0 18-20 18H55L23 105 26 83H19Q0 83 0 64V24Q0 5 19 5Z"
                fill={dark}
              />
              <path
                d="M19 0h77q21 0 21 21v39q0 18-20 18H51L23 97 26 78H19Q0 78 0 59V19Q0 0 19 0Z"
                fill={body}
                stroke="#fff"
                strokeWidth="2"
              />
              {[32, 55, 78].map((x) => (
                <circle key={x} cx={x} cy="38" r="6.5" fill={light} />
              ))}
            </g>
            <g transform="translate(152 56) rotate(9)">
              <path
                d="M16 0H78Q96 0 96 18V46Q96 62 78 62H73L80 80 51 62H16Q0 62 0 46V18Q0 0 16 0Z"
                fill={light}
                stroke="#fff"
                strokeWidth="2"
              />
              <path d="M49 47L30 30C19 17 38 9 48 22 57 8 78 17 66 32Z" fill={gold} />
            </g>
          </>
        ) : motif === 'mic' ? (
          <>
            <g transform="rotate(14 148 88)">
              <path d="M152 94v38" stroke={dark} strokeWidth="11" />
              <ellipse cx="152" cy="135" rx="33" ry="8" fill={dark} />
              <path d="M106 66v7a46 39 0 0 0 92 0v-7" fill="none" stroke={gold} strokeWidth="9" />
              <rect
                x="119"
                y="9"
                width="66"
                height="87"
                rx="33"
                fill={body}
                stroke="white"
                strokeWidth="2"
              />
              {[34, 45, 56, 67].map((y, i) => (
                <path
                  key={y}
                  d={`M${134 + (i % 2) * 4} ${y}h${36 - (i % 2) * 8}`}
                  stroke={dark}
                  strokeWidth="5"
                />
              ))}
            </g>
            {[0, 1, 2].map((i) => (
              <g key={i} stroke="var(--w-deep)" strokeWidth="4" opacity=".65">
                <path d={`M${65 + 10 * i} ${76 - i * 7}v${9 + i * 14}`} />
                <path d={`M${225 + 10 * i} ${55 + i * 6}v${39 - i * 12}`} />
              </g>
            ))}
          </>
        ) : motif === 'stage' ? (
          <>
            <g transform="translate(46 35)skewY(7)">
              <rect width="88" height="86" rx="8" fill={dark} />
              <rect x="4" y="3" width="79" height="78" rx="6" fill={body} />
              <circle cx="28" cy="25" r="12" fill={gold} />
              <path d="M4 69L42 41 57 59 72 46 83 58V81H4Z" fill={light} />
            </g>
            <g transform="translate(138 37)skewY(-8)">
              <rect width="104" height="101" rx="8" fill={dark} />
              <rect x="3" y="3" width="96" height="93" rx="6" fill={light} stroke="#fff" />
              <path d="M18 18H68M18 28H53" stroke={dark} strokeWidth="4" />
              <path d="M50 40L80 56 51 70 21 56Z" fill={body} />
              <path d="M21 56L51 70V87L21 72" fill={paint('base')} />
              <path d="M51 70V87L80 72V56" fill={dark} />
            </g>
          </>
        ) : motif === 'post' ? (
          <>
            <g transform="rotate(-12 150 96)">
              <rect x="78" y="49" width="144" height="93" rx="11" fill={dark} />
              <path d="M80 52L148 98 220 52" fill={light} />
              <rect
                x="100"
                y="19"
                width="100"
                height="90"
                rx="6"
                fill={light}
                stroke="#fff"
                strokeWidth="3"
              />
              <path d="M116 40H180M116 51H166" stroke="var(--w-mid)" strokeWidth="5" />
              <path d="M79 53L149 96 221 53V131Q221 141 210 141H89Q79 141 79 131Z" fill={body} />
              <path d="M81 136L137 91Q150 81 163 91L219 136" fill="var(--w-foam)" />
              <circle cx="150" cy="99" r="14" fill={paint('bead')} />
            </g>
          </>
        ) : (
          <>
            <g transform="rotate(-9 150 75)">
              <path
                d="M108 94L89 148 114 139 125 156 151 104 179 155 190 137 214 146 190 84Z"
                fill={dark}
              />
              <circle cx="150" cy="70" r="57" fill={gold} stroke="#ffedc9" strokeWidth="3" />
              <circle cx="150" cy="70" r="46" fill={body} stroke="#fff" strokeWidth="2" />
              {motif === 'award' ? (
                <path
                  d="M150 34L161 57 188 61 169 80 173 105 150 93 127 105 131 80 112 61 139 57Z"
                  fill={light}
                  stroke={gold}
                  strokeWidth="2"
                />
              ) : (
                <path d="M113 99L139 59 184 38 162 79Z" fill={dark} stroke="#fff" strokeWidth="3" />
              )}
            </g>
          </>
        )}
        <circle cx="244" cy="36" r="6" fill={paint('bead')} />
        <circle cx="51" cy="96" r="4" fill={paint('bead')} />
        <path
          d="M65 12q1 10 11 11-10 1-11 11-1-10-11-11 10-1 11-11Z"
          fill="#fffdf6"
          stroke="#f1daa2"
        />
      </g>
    </svg>
  )
}
