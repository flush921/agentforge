import { useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Compass,
  Flag,
  Layers3,
  Mic,
  Timer,
  ListOrdered,
} from 'lucide-react'
import { challenges, stations, stationOf } from '@/defense/academy/trail'
import { Meter, type School } from './common'
import { MiniatureWorld } from '../miniature-world'
import { chime } from '../glass-audio'
import { TrailArt, pins, Seal, tones } from './trail-art'
import './trail.css'
export const types = { oral: '口述', interrupt: '打断', pick: '选择', order: '排序' }
export const icons = { oral: Mic, interrupt: Timer, pick: Layers3, order: ListOrdered }
export function Trail({ s, id }: { s: School; id?: string }) {
  const pass = s.data.passes
  const recommended =
    stations.find((a) => a.drills.some((x) => !pass.includes(x.id))) ?? stations[0]!
  const [index, set] = useState(stations.indexOf(stationOf(id) ?? recommended))
  const progress = stations.map(
    (c) => c.drills.filter((d) => pass.includes(d.id)).length / c.drills.length,
  )
  const current = stations[index]!
  function visit(i: number) {
    set(i)
    chime('pick', i / stations.length)
  }
  const first = current.drills.find((a) => !pass.includes(a.id)) ?? current.drills[0]!
  const firstIndex = current.drills.indexOf(first)
  const selected = current.drills.filter((d) => pass.includes(d.id)).length
  return (
    <section className="ac-trail">
      <div className="ac-trail-map">
        <div className="ac-trail-info">
          <span>
            <Compass size={15} /> 山水实训地图
          </span>
          <h2>问辩之路</h2>
          <small>
            {pass.length} / {challenges.length} 关
          </small>
        </div>
        <MiniatureWorld
          kind="trail"
          places={stations.map((c, i) => ({
            title: c.place,
            sub: c.title,
            complete: c.drills.every((x) => pass.includes(x.id)),
            x: pins[i]!.x,
            y: pins[i]!.y,
          }))}
          selected={index}
          select={set}
        >
          <TrailArt index={index} progress={progress} select={visit} />
        </MiniatureWorld>
      </div>
      <aside
        className={'ac-checkpoint tone-' + tones[index]}
        key={current.id}
        aria-label={current.title}
      >
        <div className="ac-stop">
          <div className="ac-row">
            <span className="ac-label">
              <Flag size={15} />第 0{index + 1} 站　{current.place}
            </span>
            <small>
              {selected} / {current.drills.length}
            </small>
          </div>
          <h2 aria-live="polite">{current.title}</h2>
          <p>{current.topic}</p>
          <Seal n={index} />
        </div>
        <Meter total={current.drills.length} done={selected} />
        <div className="ac-levels">
          {current.drills.map((d, i) => {
            const Icon = icons[d.type]
            return (
              <a
                key={d.id}
                href={'#/academy/drill/' + d.id}
                className={d.id === first.id ? 'recommended' : ''}
              >
                <span>
                  {pass.includes(d.id) ? (
                    <CheckCircle2 size={18} />
                  ) : (
                    String(i + 1).padStart(2, '0')
                  )}
                </span>
                <strong>{d.title}</strong>
                <small>
                  <Icon size={13} />
                  {types[d.type]}
                </small>
                <ChevronRight size={14} />
              </a>
            )
          })}
        </div>
        <div className="ac-destination">
          <a className="btn primary" href={'#/academy/drill/' + first.id}>
            {selected === current.drills.length
              ? '重游本站'
              : selected
                ? '继续第 ' + (firstIndex + 1) + ' 关'
                : '从第一关出发'}
            <ArrowRight size={16} />
          </a>
          <a className="link" href={'#/academy/lesson/' + current.unit}>
            <BookOpen size={15} />
            配套课程
          </a>
        </div>
      </aside>
      <nav aria-label="六站路线">
        {stations.map((c, i) => (
          <button
            key={c.id}
            className={'tone-' + tones[i]}
            onClick={() => visit(i)}
            aria-pressed={index === i}
          >
            <small>
              0{i + 1}　{c.place}
            </small>
            <strong>{c.title}</strong>
            <Seal n={i} />
            <Meter
              done={c.drills.filter((k) => pass.includes(k.id)).length}
              total={c.drills.length}
            />
          </button>
        ))}
      </nav>
    </section>
  )
}
