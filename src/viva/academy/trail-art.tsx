import { useId } from 'react'

export const tones = ['jade', 'blue', 'amber', 'ink', 'coral', 'violet']

// A single set of site silhouettes for the travel journal and the flat atlas.
// The drawing sits on y=0 so it can be planted on any island or seal.
function Pine({ x, y, k = 1 }: { x: number; y: number; k?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <path d="M-2 0L0 -48L3 0" fill="#845a39" />
      <path
        d="M0 -57Q-6 -36 -16 -28L-10 -29Q-15 -22 -21 -17L-12 -18L-23 -8Q0 -1 22 -8L12 -18L19 -16Q11 -24 9 -30L15 -28Z"
        fill="#185b53"
      />
      <path d="M0 -57L0 -7L-23 -8L-12 -18L-21 -17L-10 -29L-16 -28Z" fill="#498369" />
      <path
        d="M-16 -28Q-2 -24 15 -28M-21 -17Q-5 -12 19 -16"
        stroke="#96b989"
        strokeWidth="1.5"
        fill="none"
      />
    </g>
  )
}
function Hall({ floors }: { floors: number }) {
  return (
    <g>
      <path d="M-34 2L-29 -5H29L34 2" fill="#e3b970" />
      {Array.from({ length: floors }, (_, i) => (
        <g key={i} transform={`translate(0 ${-24 * i}) scale(${1 - 0.108 * i} 1)`}>
          <path d="M-25 0V-26H25V0" fill="#ffd483" />
          <path d="M-19 0V-20H19V0" fill="#702e21" />
          <path d="M-12 -3V-16H12V-3" fill="#ffe5a2" />
          <path d="M-23 0v-25M-8 0v-25M8 0v-25M23 0v-25" stroke="#9e402b" strokeWidth="4" />
          <path d="M-32 -1H32M-26 -17H26" stroke="#f1b867" strokeWidth="3" />
          <path
            d="M-41 -25Q-20 -22 0 -44Q20 -22 41 -25L32 -19H-32Z"
            fill="#154043"
            stroke="#e3ad57"
            strokeWidth="1.7"
          />
          <path d="M-29 -22Q-15 -26 0 -41L14 -23Z" fill="#35756b" />
          <g fill="#ee6d41" stroke="#ffc074">
            <ellipse cx="-29" cy="-14" rx="3" ry="5" />
            <ellipse cx="29" cy="-14" rx="3" ry="5" />
          </g>
        </g>
      ))}
      <path d={`M0 ${-40 - (floors - 1) * 24}v-12`} stroke="#b87233" strokeWidth="3" />
      <circle cy={-52 - (floors - 1) * 24} r="3.1" fill="#ffd478" />
    </g>
  )
}
function Landmark({ n }: { n: number }) {
  switch (n) {
    case 0:
      return (
        <g>
          <path d="M-46 -16Q-21 -9 46 -17L32 -1Q-2 6 -37 0Z" fill="#773f2c" />
          <path d="M-44 -13Q-22 -7 43 -13" fill="none" stroke="#ffb660" strokeWidth="3" />
          <path d="M-4 -9V-73" stroke="#754534" strokeWidth="3" />
          <path d="M-6 -69L-28 -63L-6 -60" fill="#bf4e31" />
          <path d="M-2 -64Q24 -55 29 -19L-2 -16Q5 -32 -2 -64Z" fill="#dc7040" />
          <path d="M-7 -54Q-31 -36 -32 -22L-6 -19Z" fill="#fff0ca" stroke="#e5b469" />
          <path
            d="M1 -53L16 -49M2 -43L22 -39M2 -31H27M-6 -40L-21 -36M-7 -29L-30 -27"
            stroke="#ffe0a5"
            strokeWidth="1.6"
          />
        </g>
      )
    case 1:
      return (
        <g>
          <path
            d="M-34 1V-34H34V1M-12 1V-29M12 1V-29"
            fill="none"
            stroke="#99452d"
            strokeWidth="5"
          />
          <path d="M-40 -11h30M10 -11h30M-39 -24H39" stroke="#b66e39" strokeWidth="3" />
          <path
            d="M-52 -37Q-42 -30 -28 -47H28Q42 -30 52 -37L42 -29H-42Z"
            fill="#195153"
            stroke="#ecbb69"
            strokeWidth="2"
          />
          <path d="M-30 -48H30" stroke="#43786c" strokeWidth="4" />
          <path d="M-29 -40H30" stroke="#528f81" strokeWidth="2" />
          <rect x="-10" y="-32" width="20" height="9" rx="2" fill="#fbd588" />
          <g fill="#f58941">
            <ellipse cx="40" cy="-23" rx="4.5" ry="6" />
            <ellipse cx="-40" cy="-23" rx="4.5" ry="6" />
          </g>
          <path d="M-47 2L-56 -62M-50 1L-39 -55" stroke="#578651" strokeWidth="3" />
          <path
            d="M-54 -47Q-73 -40 -70 -30L-54 -47L-63 -60Q-55 -58 -54 -47M-42 -37Q-34 -52 -23 -52L-42 -37"
            fill="#32735a"
          />
        </g>
      )
    case 2:
      return (
        <g transform="scale(1.21)">
          <Hall floors={1} />
        </g>
      )
    case 3:
      return (
        <g>
          <path
            d="M-33 0L-26 -8H-13L-8 -20H8L13 -8H26L33 0"
            fill="#194b50"
            stroke="#ebb451"
            strokeWidth="2"
          />
          <g transform="translate(0 -40) rotate(-26)" fill="none" stroke="#ac622c" strokeWidth="3">
            <circle r="24" fill="#eecc795a" />
            <circle r="21" stroke="#fee7a0" strokeWidth="1" />
            <ellipse rx="11" ry="25" stroke="#c2883a" />
            <ellipse rx="34" ry="8" stroke="#145855" />
            <path d="M0 -31V29" stroke="#8b5828" strokeWidth="2" />
            <circle r="7" fill="#ffda73" stroke="#dc9441" />
            <circle cy="-33" r="3" fill="#ffe6a5" stroke="none" />
          </g>
        </g>
      )
    case 4:
      return (
        <g>
          <path d="M-24 6L-14 -8H14L24 6" fill="#69b7ae" />
          <path
            d="M-59 -4Q0 -55 59 -4L56 6H34Q0 -37 -35 6H-56Z"
            fill="#ffdf9f"
            stroke="#a76234"
            strokeWidth="2"
          />
          <g fill="none" stroke="#b74c2f" strokeWidth="3.4">
            <path d="M-58 -18Q0 -70 58 -18M-58 -8Q0 -60 58 -8M-49 -6V-40M-29 -17V-42M-10 -24V-47M10 -24V-47M29 -17V-42M49 -6V-40" />
          </g>
          {[-49, 49].map((x) => (
            <g key={x} transform={`translate(${x} -46)`}>
              <rect x="-4" y="-8" width="8" height="14" fill="#ffb654" />
              <path d="M-8 -7L0 -13L8 -7" fill="#234441" />
            </g>
          ))}
        </g>
      )
    default:
      return <Hall floors={3} />
  }
}

export function Seal({ n }: { n: number }) {
  return (
    <svg aria-hidden="true" viewBox="-68 -108 136 132" className="ac-seal">
      <circle cy="-39" r="57" fill="var(--tint)" opacity=".75" />
      <circle cy="-39" r="52" fill="none" stroke="var(--bind)" opacity=".28" />
      <ellipse cy="2" rx="49" ry="5" fill="var(--bind)" opacity=".24" />
      <Pine x={-37} y={-2} k={0.72} />
      <Pine x={39} y={-1} k={0.56} />
      <g transform={n === 5 ? 'scale(.92)' : 'translate(0 -7)'}>
        <Landmark n={n} />
      </g>
    </svg>
  )
}

export const pins = [
  { x: 16, y: 41, h: 105 },
  { x: 35, y: 66, h: 99 },
  { x: 62, y: 62, h: 99 },
  { x: 83, y: 38, h: 104 },
  { x: 64, y: 16, h: 95 },
  { x: 35, y: 7, h: 137 },
]

function ScrollSky({ id }: { id: string }) {
  return (
    <g className="ta-sky">
      <defs>
        <linearGradient id={id + 'sky'} x2="0" y2="1">
          <stop stopColor="var(--ta-sky)" />
          <stop stopColor="var(--ta-light)" offset=".39" />
          <stop stopColor="var(--ta-mist)" offset=".66" />
          <stop stopColor="var(--ta-lake)" offset="1" />
        </linearGradient>
        <linearGradient id={id + 'ridge'} x2=".2" y2="1">
          <stop stopColor="var(--ta-high)" />
          <stop stopColor="var(--ta-low)" offset="1" />
        </linearGradient>
        <linearGradient id={id + 'sun'} x2="0" y2="1">
          <stop stopColor="var(--ta-sun)" />
          <stop offset="1" stopColor="var(--ta-glow)" />
        </linearGradient>
        <radialGradient id={id + 'aura'}>
          <stop stopColor="var(--ta-sun)" stopOpacity=".75" />
          <stop offset="1" stopColor="var(--ta-sun)" stopOpacity="0" />
        </radialGradient>
        <pattern id={id + 'waves'} width="115" height="52" patternUnits="userSpaceOnUse">
          <path
            d="M4 12H23M29 12H33M53 33H93M32 29H51M111 18H109"
            stroke="var(--ta-foam)"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </pattern>
        <path
          id={id + 'cloud'}
          d="M0 0H163Q162 -7 151 -6Q141 -14 130 -10Q126 -30 107 -30Q96 -31 90 -22C78 -39 48 -34 45 -15Q24 -22 22 -9Q7 -8 0 0M33 7H133Q135 12 94 12H38Z"
        />
        <path id={id + 'crane'} d="M-15 -5Q-6 -5 0 3Q5 -8 18 -11Q7 -5 1 6L-1 6Q-6 -1 -15 -5" />
      </defs>
      <path d="M0 0H900V610H0Z" fill={`url(#${id}sky)`} />
      <g transform="translate(740 101)">
        <circle r="194" fill={`url(#${id}aura)`} />
        <circle r="63" fill={`url(#${id}sun)`} />
        <g fill="none" stroke="var(--ta-sun)" opacity=".79">
          <circle r="71" />
          <circle r="88" strokeDasharray="2 5" />
          <circle r="120" opacity=".62" />
          <circle r="160" opacity=".37" />
        </g>
      </g>
      <g fill="var(--ta-foam)" opacity=".67" className="ta-cloud">
        <use href={'#' + id + 'cloud'} transform="translate(602 149) scale(.93 .6)" />
        <use href={'#' + id + 'cloud'} transform="translate(755 112) scale(.61 .46)" />
        <use href={'#' + id + 'cloud'} transform="translate(113 142) scale(1.16 .75)" />
        <use href={'#' + id + 'cloud'} transform="translate(398 69) scale(.71 .56)" />
      </g>
      <g fill="var(--ta-ink)" opacity=".75" className="ta-birds">
        <use href={'#' + id + 'crane'} transform="translate(632 65) scale(.67)" />
        <use href={'#' + id + 'crane'} transform="translate(662 83) scale(.94) rotate(17)" />
        <use href={'#' + id + 'crane'} transform="translate(698 72) scale(.53)" />
        <use href={'#' + id + 'crane'} transform="translate(675 101) scale(.45)" />
      </g>
      <g fill={`url(#${id}ridge)`}>
        <path
          opacity=".41"
          d="M0 195L59 169L91 180L112 169L154 194L201 135L233 165L288 115L334 157L362 132L392 150L403 140L435 168L477 124L502 132L524 117L549 159L570 149L614 178L658 155L690 189L715 177L746 193L808 136L829 145L853 113L890 142L915 130V264H0Z"
        />
        <path
          opacity=".62"
          d="M0 165Q30 144 59 177L130 237L168 226L189 240L214 199L263 227L289 200L352 255L402 202L432 222L514 184L569 235L636 202L695 208L749 231L771 203L799 217L840 170L900 191V350H0Z"
        />
        <path
          opacity=".78"
          d="M0 342V197L20 180L41 170L57 187L62 213L78 222L93 260L120 268L132 283L177 298L204 264L242 288L263 253L289 282L301 257L350 286L386 256L452 311L533 250L576 312L636 278L670 296L706 257L763 278L792 259L814 232L829 223L848 190L870 172L900 193V342Z"
        />
        <path d="M0 221L27 238L65 290L86 300L91 322L159 359L248 365H0ZM900 188L870 215L851 250L838 261L821 301L723 336L745 353H900Z" />
      </g>
      <g fill="none" stroke="var(--ta-foam)" opacity=".38" strokeWidth="2">
        <path d="M41 171L23 207L6 221M42 179L37 204L27 220M50 195L47 215L42 228M870 181L867 209L857 221L846 248M871 190L876 205M869 223L856 257L842 274" />
        <path d="M-5 346H132M73 358H175M751 352H905M816 345H871M12 299H53M801 295H889" />
      </g>
      <path d="M0 353H900V610H0Z" fill={`url(#${id}waves)`} opacity=".54" />
      <g className="ta-stars" fill="#fffada">
        {Array.from({ length: 34 }, (_, i) => (
          <circle
            key={i}
            cx={(i * 277 + 35) % 899}
            cy={11 + ((37 * i * i) % 142)}
            r={i % 4 === 1 ? 1.72 : 0.96}
          />
        ))}
      </g>
      <g opacity=".68" fill="var(--ta-foam)">
        <use href={'#' + id + 'cloud'} transform="translate(-50 274) scale(.88 .53)" />
        <use href={'#' + id + 'cloud'} transform="translate(788 284) scale(1.05 .56)" />
      </g>
    </g>
  )
}
const coords = pins.map(({ x, y, h }) => [x * 9, y * 6.1 + h] as const)
const bends = ['Q119 485', 'Q448 562', 'Q759 484', 'Q773 198', 'Q481 256']
const parts = coords.slice(1).map(([x, y], i) => `M${coords[i]!.join(' ')} ${bends[i]} ${x} ${y}`)
export function TrailArt({
  index,
  progress,
  select,
}: {
  index: number
  progress: number[]
  select: (i: number) => void
}) {
  const id = 'ta' + useId().replaceAll(':', '')
  return (
    <svg aria-hidden="true" viewBox="0 0 900 610" preserveAspectRatio="none" className="ta-scroll">
      <ScrollSky id={id} />
      <g className="ta-atlas">
        <g fill="none" strokeLinecap="round">
          {parts.map((d, i) => (
            <g key={i}>
              <path d={d} stroke="var(--ta-shadow)" strokeWidth="13" />
              <path
                d={d}
                stroke={progress[i] === 1 ? '#fad78b' : '#fffae5'}
                strokeWidth="5"
                strokeDasharray={progress[i] === 1 ? undefined : '7 11'}
              />
              {i === index - 1 && (
                <path
                  className="ta-current"
                  d={d}
                  stroke="#ffb754"
                  strokeWidth="5"
                  strokeDasharray="7 29"
                />
              )}
            </g>
          ))}
        </g>
        {[5, 4, 3, 0, 2, 1].map((i) => {
          const [x, y] = coords[i]!
          const active = index === i
          return (
            <g
              key={i}
              transform={`translate(${x} ${y})`}
              className="ta-pin"
              data-active={active || undefined}
              onClick={() => select(i)}
            >
              <ellipse cy="39" rx="95" ry="27" fill="var(--ta-shadow)" />
              <ellipse
                cy="43"
                rx="108"
                ry="29"
                fill="none"
                stroke="var(--ta-foam)"
                strokeWidth="2"
                opacity=".6"
              />
              <path d="M-84 0Q-80 48 -44 49Q-17 64 39 50Q70 52 84 0Z" fill="#215451" />
              <path
                d="M-84 1Q-68 28 -57 34L-38 50L-71 34ZM-24 7L3 17L22 55L-8 58Z"
                fill="#498475"
              />
              <path d="M-10 16Q13 29 39 19L27 53L6 56Z" fill="#326659" />
              <path d="M-84 -1V8C-65 45 64 41 84 8V-1" fill="#f4c875" />
              <ellipse
                rx="84"
                ry="28"
                fill={active ? '#fff0bd' : '#d5ddb0'}
                stroke={active ? '#ffb654' : '#faf6d1'}
                strokeWidth="3"
              />
              <ellipse rx="70" ry="20" fill="#8aba85" opacity=".62" />
              <Pine x={-57} y={-5} k={0.85} />
              <Pine x={-44} y={-13} k={0.62} />
              <Pine x={53} y={-9} k={0.78} />
              <Pine x={66} y={-4} k={0.48} />
              <ellipse cy="6" rx="44" ry="8" fill="#164b433c" />
              {i === 0 || i === 4 || i === 5 ? (
                <g>
                  <path d="M-23 19L-6 22Q-3 41 -10 58L-32 53Q-17 36 -23 19" fill="#75c8c5" />
                  <path
                    d="M-18 24L-20 41M-11 26L-15 51M-25 37L-27 46"
                    stroke="#e5fff3"
                    strokeWidth="2"
                  />
                  <ellipse rx="16" ry="4" cx="-21" cy="56" fill="#e8fff1" />
                </g>
              ) : null}
              <g className="ta-building">
                <Landmark n={i} />
              </g>
              <ellipse
                cy="1"
                rx="91"
                ry="35"
                stroke="#fff1b0"
                opacity={active ? 1 : 0}
                strokeWidth="3"
                fill="none"
                className="ta-orbit"
              />
              {progress[i]! > 0 && (
                <ellipse
                  cy="3"
                  rx="86"
                  ry="29"
                  stroke="#edaa48"
                  pathLength="1"
                  strokeWidth="5"
                  fill="none"
                  strokeDasharray={`${progress[i]} 1`}
                />
              )}
            </g>
          )
        })}
        <g className="ta-skiff" transform="translate(769 497) scale(.7)">
          <Landmark n={0} />
        </g>
      </g>
    </svg>
  )
}
