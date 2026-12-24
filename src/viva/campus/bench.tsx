import { useState, type ReactNode } from 'react'
import { ArrowUpRight, BookOpen, MessagesSquare, Mic, RefreshCw, MapPin } from 'lucide-react'
import { judge, judges, type Role } from '@/defense/core'
import { exercises } from '@/defense/workshop'
import { Portrait } from '../portrait'
import { chime } from '../glass-audio'
import { useGaze } from '../welcome'
import { useViva } from '../shared'
import './bench.css'

const seats = {
  data: {
    color: 'jade',
    lesson: 'research-1',
    station: 'evidence',
    lessonName: '证据与结论',
    line: '挑一句你最有把握的话，说说哪里能找到依据。',
  },
  tech: {
    color: 'lake',
    lesson: 'tech-1',
    station: 'inside',
    lessonName: '技术实现',
    line: '选一项操作，讲讲从点击到拿到结果，中间发生了什么。',
  },
  product: {
    color: 'sun',
    lesson: 'speak-1',
    station: 'first',
    lessonName: '开场与表达',
    line: '先讲一位同学遇到的麻烦，再介绍你的方案。',
  },
}
type Props = { role?: Role | 'any'; choose?: (role: Role | 'any') => void; children?: ReactNode }

export function Bench({ role, choose, children }: Props) {
  const { state } = useViva()
  const gaze = useGaze()
  const practice = state.campus.practice
  const latest = practice[0]
  const initial =
    exercises.find((q) => q.id === latest?.question)?.role ?? state.recent[0]?.role ?? 'data'
  const [chosen, pick] = useState<Role>(initial)
  const focus = role && role !== 'any' ? role : chosen
  const isGrowth = !choose
  const seat = seats[focus]
  const person = judge(focus)
  const questions = exercises.filter((q) => q.role === focus)
  const records = practice.filter((p) => questions.some((q) => q.id === p.question))
  const latestFor = (id: string) => records.find((r) => r.question === id)
  const pending = questions.filter((q) => latestFor(q.id)?.result === 'again')
  const known = questions.filter((q) => latestFor(q.id)?.result === 'clear')
  const projectRounds = state.recent.filter((r) => r.role === focus)
  const ordered = [...pending, ...questions.filter((q) => !latestFor(q.id)), ...known]
  const [offset, advance] = useState(0)
  const [detail, explain] = useState<'tip' | 'follow'>()
  const current = ordered[offset % ordered.length]!
  function change(id: Role) {
    chime('seat', judges.findIndex((x) => x.id === id) / 2)
    pick(id)
    if (choose) choose(id === role ? 'any' : id)
    advance(0)
    explain(undefined)
  }
  const lastAttempt = latestFor(current.id)
  return (
    <section
      className={'mentor-bench ink-' + seat.color + (isGrowth ? ' mentor-reflect' : '')}
      aria-label={isGrowth ? '评委练习建议' : '选择陪练评委'}
    >
      <div className="mentor-copy">
        <div className="mentor-intro">
          <span className="wb-kicker">
            <i />
            {isGrowth ? '下一步练什么' : '答辩练习室'}　/　{person.title} · {person.name}
          </span>
          <button
            type="button"
            className="link"
            onClick={() => {
              explain(undefined)
              advance(offset + 1)
              chime('step')
            }}
          >
            <RefreshCw size={14} /> 换一题
          </button>
        </div>
        {isGrowth ? (
          <div className="mentor-totals">
            <span>
              最近项目回答 <strong>{projectRounds.length}</strong> 轮
            </span>
            <span>
              独立试讲 <strong>{records.length}</strong> 次
            </span>
            <span>
              自评待加强 <strong>{pending.length}</strong> 题
            </span>
          </div>
        ) : null}
        <div className="mentor-voice" key={focus + current.id + (detail ?? '')} aria-live="polite">
          {isGrowth ? <h3>{current.question}</h3> : <h1>{current.question}</h1>}
          <p>
            {detail === 'tip'
              ? current.hint
              : detail === 'follow'
                ? '追问　' + current.follow
                : isGrowth
                  ? lastAttempt?.result === 'again'
                    ? '上次你把这题标为待加强。这次先回看提示，再换个说法。'
                    : seat.line
                  : current.level +
                    '　·　' +
                    current.topic +
                    '　/　' +
                    (lastAttempt?.result === 'again'
                      ? '上次你标记为待加强，试试换个例子。'
                      : lastAttempt
                        ? '试过这题了，能再说得简短一点吗？'
                        : '先试讲一分钟，再看看我会怎么追问。')}
          </p>
        </div>
        <div className="row wrap mentor-options">
          <a className="btn primary" href={'#/practice/' + current.id}>
            <Mic size={16} />
            {lastAttempt ? '再练这一题' : '试答这一题'}
          </a>
          <button
            type="button"
            className="link"
            aria-pressed={detail === 'tip'}
            onClick={() => explain(detail === 'tip' ? undefined : 'tip')}
          >
            {detail === 'tip' ? '收起提示' : '要个提示'}
          </button>
          <button
            type="button"
            className="link"
            aria-pressed={detail === 'follow'}
            onClick={() => explain(detail === 'follow' ? undefined : 'follow')}
          >
            <MessagesSquare size={15} />
            {detail === 'follow' ? '收起追问' : '看看追问'}
          </button>
        </div>
      </div>
      <div className="mentor-audience">
        <div className="mentor-curve" />
        <div className="mentor-seats" ref={gaze}>
          {judges.map(({ id, name, title }) => (
            <button
              key={id}
              type="button"
              onClick={() => change(id)}
              aria-label={'请' + title + name + '出题'}
              aria-pressed={id === focus}
            >
              <div className="mentor-cameo" data-gaze="">
                <Portrait role={id} body />
              </div>
              <span>{name}</span>
            </button>
          ))}
        </div>
        <small>
          {isGrowth ? '切换评委，查看分项练习记录' : '点击评委换人出题，也能筛选下方题库'}
        </small>
      </div>
      <div className="mentor-links">
        {children}
        <a className="link" href={'#/academy/lesson/' + seat.lesson}>
          <BookOpen size={15} />
          {seat.lessonName}
        </a>
        <a className="link" href={'#/academy/trail/' + seat.station}>
          <MapPin size={15} />
          去闯关
          <ArrowUpRight size={14} />
        </a>
      </div>
    </section>
  )
}
