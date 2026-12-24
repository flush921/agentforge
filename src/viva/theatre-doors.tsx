import { ArrowUpRight, Ticket } from 'lucide-react'
import { chime } from './glass-audio'
import './theatre-doors.css'
const entries = [
  ['rehearse', '路演排练室', '带讲稿上台 · 七种模式'],
  ['rehearse/reverse', '我当评委', '换个视角向主讲人提问'],
  ['replay', '回放与推演', '回到原话，试另一种回答'],
  ['academy/trail', '问辩之路', '六站山水 · 48 关'],
] as const
function Emblem({ n }: { n: number }) {
  return (
    <svg
      aria-hidden="true"
      className="door-emblem"
      viewBox="0 0 68 68"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <ellipse fill="#062a2c" opacity=".26" cx="35" cy="57" rx="27" ry="5" />
      <ellipse fill="#b98c53" cx="34" cy="54" rx="27" ry="5" />
      <ellipse fill="#f9db9f" cx="34" cy="52" rx="27" ry="5" />
      <ellipse fill="#fff1c7" cx="34" cy="51" rx="23" ry="3" />
      {n === 0 ? (
        <g className="door-object">
          <path stroke="#deb676" strokeWidth="4" d="M34 26L22 51M34 26L45 51" />
          <path d="M10 11L57 8L59 38L12 43Z" fill="#69b5a4" stroke="#ffe3a7" strokeWidth="2.1" />
          <path d="M13 12L54 10L56 35L15 39Z" fill="#fcf5dd" />
          <path fill="#237265" d="M29 18L41 24L30 32Z" />
          <path stroke="#e5b661" strokeWidth="4" d="M9 10L58 7" />
        </g>
      ) : n === 1 ? (
        <g className="door-object">
          <path
            d="M19 41L17 25C15 5 54 4 52 25L49 42Z"
            fill="#be7c43"
            stroke="#edc174"
            strokeWidth="2"
          />
          <path d="M21 36L21 26C21 12 48 12 48 26L47 36Z" fill="#cb8d64" />
          <path
            d="M13 49V34Q34 29 55 34V49Q37 57 13 49"
            fill="#ae693c"
            stroke="#efc17a"
            strokeWidth="1.8"
          />
          <path fill="#f0bb77" d="M9 33Q34 26 59 33V37Q34 31 9 37Z" />
          <path d="M23 32V23L28 19" stroke="#374747" strokeWidth="1.8" />
          <circle cx="29" cy="18" r="3.8" fill="#fff7cf" />
          <path
            d="M40 25L36 29L37 24Q31 23 31 15Q31 6 44 6Q57 6 57 15Q57 25 40 25"
            fill="#fff4cf"
          />
          <path d="M41 13C42 9 49 11 46 14L44 16M44 19V19.2" stroke="#3c605a" strokeWidth="2.2" />
        </g>
      ) : n === 2 ? (
        <g className="door-object">
          <circle cx="34" cy="29" r="22" fill="#66b7a7" stroke="#ffe8b3" strokeWidth="2" />
          <circle cx="34" cy="29" r="17" fill="#275268" stroke="#fff0bf" strokeWidth="1.5" />
          <path d="M29 20L42 29L29 38Z" fill="#ffde9e" />
          <path d="M5 32Q7 6 33 3M8 28L5 34L2 29" stroke="#fff7da" strokeWidth="2.1" />
          <path d="M54 26L63 18M55 32L64 36" stroke="#fcca80" strokeWidth="2.2" />
          <circle cx="62" cy="18" r="3.6" fill="#fff5d6" />
          <circle cx="63" cy="36" r="3.6" fill="#ffd389" />
        </g>
      ) : (
        <g className="door-object">
          <circle cx="42" cy="18" r="13" fill="#ffc96e" />
          <path d="M8 49L25 16L41 48Z" fill="#5eaa90" />
          <path d="M25 16L30 28L24 26L19 29Z" fill="#fff4cc" />
          <path d="M25 52L45 25L59 51Z" fill="#124c47" />
          <path d="M37 51 Q12 45 34 39T28 31" stroke="#feeab3" strokeWidth="1.9" />
          <path d="M44 29V12" stroke="#cd8b44" strokeWidth="2.4" />
          <path fill="#fff0cb" d="M45 10L58 13L45 18Z" />
        </g>
      )}
    </svg>
  )
}
export function TheatreDoors() {
  return (
    <section className="theatre-doors" aria-label="问辩剧场与实训地图">
      <div className="door-brand">
        <Ticket size={22} />
        <h2>问辩剧场</h2>
      </div>
      {entries.map(([path, title, hint], i) => (
        <a key={path} href={'#/' + path} onClick={() => chime('seat', i / 4)}>
          <Emblem n={i} />
          <div>
            <h3>
              {title}
              <ArrowUpRight size={14} />
            </h3>
            <small>{hint}</small>
          </div>
        </a>
      ))}
    </section>
  )
}
