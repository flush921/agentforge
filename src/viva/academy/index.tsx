import dynamic from 'next/dynamic'
import { useState } from 'react'
import {
  ChevronRight,
  ArrowRight,
  ArrowUpRight,
  Compass,
  BookOpen,
  MountainSnow,
  LibraryBig,
} from 'lucide-react'
import { courses, units } from '@/defense/academy/courses'
import { challenges } from '@/defense/academy/trail'
import { library } from '@/defense/academy/library'
import { useViva, Empty } from '../shared'
import { chime } from '../glass-audio'
import { AcadHead, Meter, useStudy, type School } from './common'
import { Reader } from './reader'
import './academy.css'
const Progress = dynamic(() => import('./journal').then((m) => m.Journal))
const Library = dynamic(() => import('./library').then((m) => m.Library))
const Trail = dynamic(() => import('./trail').then((m) => m.Trail))
const Drill = dynamic(() => import('./drill').then((m) => m.Drill))
export function Academy() {
  const {
    route: { item, detail },
  } = useViva()
  const s = useStudy()
  if (!s.value)
    return s.error ? (
      <Empty title="暂时无法获取学习进度" desc={s.error}>
        <button className="btn" onClick={() => s.refresh()}>
          重试
        </button>
      </Empty>
    ) : (
      <div className="working">正在打开学院…</div>
    )
  const page = () => {
    switch (item) {
      case 'lesson':
        return <Reader s={s} id={detail} />
      case 'library':
      case 'read':
        return (
          <Library
            s={s}
            doc={item === 'read' ? detail : undefined}
            shelf={item === 'library' ? detail : undefined}
            key={item + detail}
          />
        )
      case 'trail':
        return <Trail s={s} id={detail} key={detail} />
      case 'drill':
        return <Drill s={s} id={detail} key={detail} />
      case 'record':
        return <Progress value={s.data} />
      default:
        return <Shelf s={s} />
    }
  }
  return (
    <div className="ac">
      <AcadHead item={item} />
      {page()}
    </div>
  )
}
function Shelf({ s }: { s: School }) {
  const { progress } = s.data
  const [filter, set] = useState('全部')
  const next = units.find((u) => !progress[u.id]) ?? units[0]!
  const [selected, select] = useState(next.course)
  const current = courses.find((x) => x.id === selected) ?? courses[0]!
  const unit = current.units.find((x) => !progress[x.id]) ?? current.units[0]!
  const shelves = ['全部', ...new Set(courses.map((c) => c.shelf)), '未读完']
  return (
    <>
      <section className={'ac-shelf tone-' + current.tone}>
        <article key={current.id}>
          <span className="ac-label">
            <BookOpen size={16} />第 {String(courses.indexOf(current) + 1).padStart(2, '0')} 卷　/　
            {current.shelf}
          </span>
          <h2>{current.title}</h2>
          <p>{current.lead}</p>
          <div className="row wrap">
            <a href={'#/academy/lesson/' + unit.id} className="btn primary">
              {current.units.some((u) => progress[u.id]) ? '继续阅读' : '翻开这本书'}
              <ArrowRight size={16} />
            </a>
            <small>
              {current.units.filter((u) => progress[u.id]).length} / {current.units.length} 节
            </small>
          </div>
        </article>
        <div className="ac-books">
          <div className="ac-books-inner">
            {courses.map((c, i) => (
              <button
                key={c.id}
                onClick={() => {
                  select(c.id)
                  chime('pick', i / 10)
                }}
                aria-label={c.title}
                title={c.title}
                aria-pressed={selected === c.id}
                className={'ac-spine tone-' + c.tone}
                style={{ height: 84 + ((i * 7) % 17) + '%' }}
              >
                <em>{String(i + 1).padStart(2, '0')}</em>
                <b>{c.tag}</b>
                <i />
              </button>
            ))}
          </div>
          <div className="ac-wood" />
        </div>
      </section>
      <div className="ac-hub">
        <a href="#/academy/trail">
          <MountainSnow />
          <span>
            <strong>问辩之路</strong>
            <small>六站山水　·　{challenges.length} 关</small>
          </span>
          <ChevronRight />
        </a>
        <a href="#/academy/library">
          <LibraryBig />
          <span>
            <strong>资源库</strong>
            <small>八类资料　·　{library.length} 份</small>
          </span>
          <ChevronRight />
        </a>
        <a href="#/academy/record">
          <Compass />
          <span>
            <strong>我的进度</strong>
            <small>
              已读 {Object.keys(progress).length} / {units.length} 节
            </small>
          </span>
          <ChevronRight />
        </a>
      </div>
      <div className="ac-row">
        <h2>十门实训课</h2>
        <div className="ac-filters">
          {shelves.map((f) => (
            <button key={f} onClick={() => set(f)} aria-pressed={f === filter}>
              {f}
            </button>
          ))}
        </div>
      </div>
      <section className="ac-catalog">
        {courses
          .filter(
            (c) =>
              filter === '全部' ||
              filter === c.shelf ||
              (filter === '未读完' && c.units.some((u) => !progress[u.id])),
          )
          .map((c) => {
            const done = c.units.filter((u) => progress[u.id]).length
            return (
              <article className={'ac-book tone-' + c.tone} key={c.id}>
                <a className="ac-cover" href={'#/academy/lesson/' + c.units[0]!.id}>
                  <small>问辩　/　{String(courses.indexOf(c) + 1).padStart(2, '0')}</small>
                  <b>{c.tag}</b>
                  <i />
                  <i />
                  <i />
                </a>
                <div>
                  <a href={'#/academy/lesson/' + c.units[0]!.id}>
                    <h3>
                      {c.title} <ArrowUpRight size={15} />
                    </h3>
                  </a>
                  <div className="ac-chapters">
                    {c.units.map((u, i) => (
                      <a key={u.id} href={'#/academy/lesson/' + u.id}>
                        <span>{progress[u.id] ? '✓' : '0' + (i + 1)}</span>
                        {u.title}
                      </a>
                    ))}
                  </div>
                  <Meter done={done} total={3} />
                </div>
              </article>
            )
          })}
        {filter === '未读完' && units.every((u) => progress[u.id]) && (
          <p>十本书都已读完，可以到问辩之路继续挑战。</p>
        )}
      </section>
    </>
  )
}
