import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Check,
  Dices,
  History,
  Lightbulb,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Timer,
  Trash2,
} from 'lucide-react'
import { judges, judge, type Role } from '@/defense/core'
import { exercises, type Exercise } from '@/defense/workshop'
import type { Practice } from '@/defense/campus'
import { stamp } from '@/defense/document'
import { Face, Empty, Confirm, IconButton, Segments, To, fmt, go, useViva } from '../shared'
import { VoiceInput } from '../voice'
import { pathFor } from '../client'
import { Back, Missing, SearchBox, Tabs, TakeNote, useCampus, usePageDraft, tagMatch } from './kit'
import { Bring } from './bring'
import { Comparison } from './compare'
import { Speech } from '../speech'
import { Bench } from './bench'

const paths = [
  ['practice', '题库'],
  ['practice/compare', '同题对照'],
  ['practice/saved', '已收藏'],
  ['practice/again', '待加强'],
  ['practice/history', '练习记录'],
] as const
function Pick({ q }: { q: Exercise }) {
  const { busy, state, act } = useCampus()
  const saved = state.campus.bookmarks.includes(q.id)
  return (
    <IconButton
      icon={saved ? BookmarkCheck : Bookmark}
      disabled={busy}
      aria-pressed={saved}
      label={saved ? '取消收藏题目' : '收藏题目'}
      className={saved ? 'wb-pin' : ''}
      onClick={() => act({ kind: 'bookmark', question: q.id })}
    />
  )
}
function PracticeNote({ q, body }: { q: Exercise; body: string }) {
  return (
    <TakeNote
      title={q.question}
      book="试讲记录"
      body={
        '## 评委提问\n\n> ' +
        q.question +
        '\n\n## 我的试答\n\n' +
        body +
        '\n\n## 再追问\n\n' +
        q.follow +
        '\n\n## 要补充的依据\n\n'
      }
      source={{ type: 'exercise', question: q.id }}
      tags={[judge(q.role).title, q.topic]}
    />
  )
}
export function HistoryItem({ r }: { r: Practice }) {
  const { act, busy, show } = useCampus()
  const q = exercises.find((x) => x.id === r.question)
  if (!q) return null
  return (
    <article className="card wb-panel stack">
      <div className="row apart wrap">
        <div className="row">
          <Face id={q.role} size={38} />
          <div>
            <strong>{judge(q.role).title}</strong>
            <small className="wb-line">
              {fmt(r.at)} · {stamp(r.duration)}
            </small>
          </div>
        </div>
        <span className={'wb-badge ' + (r.result === 'again' ? 'making' : '')}>
          {r.result === 'again' ? '待加强' : '已讲清'}
        </span>
      </div>
      <h3>{q.question}</h3>
      <p className="wb-long">{r.body}</p>
      <div className="row apart wrap">
        <div className="row wrap">
          <a className="btn small" href={'#/practice/' + q.id}>
            <RotateCcw size={14} />
            再练一次
          </a>
          <PracticeNote q={q} body={r.body} />
        </div>
        <IconButton
          icon={Trash2}
          label="删除练习记录"
          disabled={busy}
          onClick={() =>
            show(
              <Confirm
                title="删除这次练习？"
                danger
                yes="删除"
                perform={() => act({ kind: 'erasePractice', id: r.id })}
              >
                记录会从个人练习和成长页移除，已经保存的笔记不受影响。
              </Confirm>,
            )
          }
        />
      </div>
    </article>
  )
}
function Rehearse({ q }: { q: Exercise }) {
  const { state, busy, act, notify } = useCampus()
  const who = judge(q.role)
  const { draft, save, clear, hint } = usePageDraft('rehearse:' + q.id, { body: '' })
  const [recording, record] = useState(false)
  const [reveal, flip] = useState(false)
  const [limit, select] = useState('60')
  const [timing, startAt] = useState<number | null>(null)
  const [passed, display] = useState(0)
  const accumulated = useRef(0)
  const output = useRef(draft.body)
  const latest = state.campus.practice.find((x) => x.question === q.id)
  const [submitted, setSubmitted] = useState<string>()
  const next = exercises[(exercises.indexOf(q) + 1) % exercises.length]!
  const expired = passed >= Number(limit)
  useEffect(() => {
    if (timing === null) return
    const timer = window.setInterval(() => {
      const elapsed = accumulated.current + Math.floor((Date.now() - timing) / 1000)
      if (elapsed >= Number(limit)) {
        display(Number(limit))
        accumulated.current = Number(limit)
        startAt(null)
      } else display(elapsed)
    }, 200)
    return () => window.clearInterval(timer)
  }, [timing, limit])
  function start() {
    if (!expired && timing === null) startAt(Date.now())
  }
  function pause() {
    startAt(null)
    accumulated.current = passed
  }
  function reset() {
    startAt(null)
    display(0)
    accumulated.current = 0
  }
  function write(body: string) {
    output.current = body
    save({ body })
    setSubmitted(undefined)
  }
  async function finish(result: 'clear' | 'again') {
    if (!draft.body.trim()) return notify('写下一句试答或复盘，再做自评。', true)
    pause()
    const s = await act({
      kind: 'practice',
      question: q.id,
      duration: passed,
      body: draft.body,
      result,
    })
    if (s?.savedId) {
      clear()
      setSubmitted(s.savedId)
      notify(result === 'again' ? '已收进待加强清单' : '已记入练习记录')
    }
  }
  return (
    <div className="wb-space">
      <div className="row apart wrap">
        <Back to="practice">答辩练习室</Back>
        <div className="row wrap">
          <To path="practice/history">练习记录</To>
          <Pick q={q} />
        </div>
      </div>
      <div className="wb-columns wb-rehearsal">
        <div className="stack">
          <section className="wb-cue">
            <div className="row apart wrap">
              <div className="row">
                <Face id={q.role} size={54} />
                <div>
                  <strong>
                    {who.name} · {who.title}
                  </strong>
                  <small className="wb-line">题库练习　/　{q.level}</small>
                </div>
              </div>
              <div className="row wrap">
                <span>{q.topic}</span>
                <Speech role={q.role} text={q.question} />
              </div>
            </div>
            <h1>{q.question}</h1>
            <div className="row wrap apart">
              <span>
                第 {exercises.indexOf(q) + 1} / {exercises.length} 题
              </span>
              <a className="btn small" href={'#/practice/' + next.id}>
                下一题 <ArrowRight size={14} />
              </a>
            </div>
          </section>
          <section className="card wb-panel stack">
            <div className="row apart wrap">
              <h2>我的试答</h2>
              <small>{submitted ? '已保存这次练习' : hint}</small>
            </div>
            <p className="hint wb-answer-hint">
              <Lightbulb size={15} />
              {q.role === 'tech'
                ? '挑一次点击，顺着输入、处理和结果讲一遍。'
                : q.role === 'product'
                  ? '从一个人的具体困境讲起，再说你的方案改变了哪一步。'
                  : '先说结论，再举一条材料里的例子，最后交代适用范围。'}
            </p>
            <VoiceInput
              key={q.id}
              append={(v) => write((output.current + v).slice(0, 3000))}
              start={start}
              blocked={busy}
              onBusy={record}
            />
            <textarea
              rows={7}
              maxLength={3000}
              aria-label="试答或复盘"
              value={draft.body}
              onChange={(e) => write(e.target.value)}
              placeholder="可以直接作答，或录音回听后记下最想改善的一句。录音只在本页回放。"
            />
            <div className="row wrap apart">
              <small>{draft.body.length} / 3000 · 仅保存文字和自评</small>
              <PracticeNote q={q} body={draft.body} />
            </div>
            <button className="btn" onClick={() => flip(!reveal)} aria-expanded={reveal}>
              <Lightbulb size={17} />
              {reveal ? '收起提示' : '看看思路和下一道追问'}
            </button>
            {reveal && (
              <div className="wb-prompt stack tight">
                <strong>回答思路</strong>
                <p>{q.hint}</p>
                <strong>评委可能会接着问</strong>
                <p>{q.follow}</p>
              </div>
            )}
            <div className="row wrap apart">
              <strong>给这次练习做个自评</strong>
              <div className="row wrap">
                <button
                  className="btn"
                  onClick={() => finish('again')}
                  disabled={busy || recording || !!submitted}
                >
                  还需加强
                </button>
                <button
                  className="btn primary"
                  onClick={() => finish('clear')}
                  disabled={busy || recording || !!submitted}
                >
                  <Check size={16} />
                  我讲清了
                </button>
              </div>
            </div>
            {submitted && (
              <a className="link" href={'#/practice/' + next.id}>
                继续下一道 <ArrowRight size={15} />
              </a>
            )}
          </section>
        </div>
        <aside className="stack">
          <div className="card wb-panel stack">
            <div className="row apart">
              <h3 className="row">
                <Timer size={18} />
                限时表达
              </h3>
              <IconButton icon={RotateCcw} label="重置计时" onClick={reset} />
            </div>
            <div className={'wb-clock ' + (expired ? 'expired' : '')}>
              <svg viewBox="0 0 150 150" aria-hidden="true">
                <circle cx="75" cy="75" r="65" fill="none" stroke="#e3eee8" strokeWidth="8" />
                <circle
                  cx="75"
                  cy="75"
                  r="65"
                  pathLength="100"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={100 - (passed / Number(limit)) * 100 + ' 100'}
                  transform="rotate(-90 75 75)"
                />
              </svg>
              <b>{stamp(Number(limit) - passed)}</b>
              <small>
                {expired ? '时间到，仍可继续写' : timing !== null ? '正在计时' : '剩余时间'}
              </small>
            </div>
            <Segments
              value={limit}
              label="限时"
              choose={(v) => {
                select(v)
                reset()
              }}
              items={[
                ['30', '30 秒'],
                ['60', '1 分'],
                ['90', '90 秒'],
                ['120', '2 分'],
              ]}
            />
            <button
              className="btn primary"
              onClick={expired ? reset : timing !== null ? pause : start}
            >
              {timing !== null ? <Pause size={15} /> : <Play size={15} />}
              {expired ? '重新计时' : timing !== null ? '暂停' : passed ? '继续' : '开始计时'}
            </button>
          </div>
          <div className="card wb-panel stack">
            <h3>换成你的作品</h3>
            <p className="hint">改成项目里的具体情境，带着原文继续练。</p>
            <Bring seed={q.question} role={q.role} />
            <To path={'practice/compare/' + q.id}>同题对照 · 看不同答法</To>
            <To path="community/defense">去答辩互助</To>
          </div>
          {latest && (
            <div className="card wb-panel stack">
              <h3>最近一次试答</h3>
              <p className="wb-long">{latest.body}</p>
              <small>
                {fmt(latest.at)} · {latest.result === 'clear' ? '已讲清' : '待加强'}
              </small>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
export function PracticeRoom() {
  const {
    state,
    route: { item, detail },
  } = useViva()
  const [role, set] = useState<'any' | Role>('any')
  const [level, filter] = useState('全部')
  const [query, find] = useState('')
  const q = exercises.find((q) => q.id === item)
  if (item === 'compare' && detail) return <Comparison key={detail} detail={detail} />
  if (q) return <Rehearse key={q.id} q={q} />
  if (item && !['again', 'saved', 'history', 'compare'].includes(item))
    return <Missing path="practice" label="返回题库" />
  const records = state.campus.practice
  const last = (id: string) => records.find((x) => x.question === id)
  const list = exercises.filter(
    (q) =>
      (role === 'any' || q.role === role) &&
      (level === '全部' || q.level === level) &&
      tagMatch(query, q.topic + ' ' + q.question) &&
      (item === 'saved'
        ? state.campus.bookmarks.includes(q.id)
        : item === 'again'
          ? last(q.id)?.result === 'again'
          : true),
  )
  const project = state.projects.find((p) => p.count > 0)
  const actions = (
    <>
      <button
        className="btn primary"
        disabled={!list.length && item !== 'history'}
        onClick={() => {
          const pool = item === 'history' ? exercises : list
          go('practice/' + pool[Math.floor(Math.random() * pool.length)]!.id)
        }}
      >
        <Dices size={17} />
        随机抽一题
      </button>
      <a className="btn" href="#/rehearse">
        路演排练室
      </a>
      <To path="replay">回放与推演</To>
      <To path={project ? pathFor(project.id, 'room') : 'works/featured'}>进入项目答辩厅</To>
    </>
  )
  return (
    <div className="wb-space">
      <Bench
        role={role}
        choose={(v) => {
          set(v)
          find('')
          filter('全部')
        }}
      >
        {actions}
      </Bench>
      <Tabs
        label="练习记录"
        links={paths}
        current={item ? 'practice/' + item : 'practice'}
        action={
          <span className="hint">
            {item === 'history'
              ? '最近 ' + records.length + ' 次自评'
              : '精选题库 · ' + exercises.length + ' 题'}
          </span>
        }
      />
      {item === 'compare' ? (
        <Comparison />
      ) : item === 'history' ? (
        records.length ? (
          <div className="wb-two">
            {records.map((r) => (
              <HistoryItem r={r} key={r.id} />
            ))}
          </div>
        ) : (
          <Empty icon={History} title="还没有试答记录">
            <To path="practice">挑一道题</To>
          </Empty>
        )
      ) : (
        <>
          <div className="wb-feed-bar">
            <Segments
              value={role}
              choose={set}
              label="评委类型"
              items={[['any', '全部评委'], ...judges.map((j) => [j.id, j.title] as const)]}
            />
            <div className="row wb-filters">
              <select aria-label="题目难度" value={level} onChange={(e) => filter(e.target.value)}>
                {['全部', '开场', '深挖', '应变'].map((t) => (
                  <option key={t} value={t}>
                    {t === '全部' ? '全部难度' : t}
                  </option>
                ))}
              </select>
              <SearchBox placeholder="搜索题目" value={query} set={find} />
            </div>
          </div>
          {list.length ? (
            <div className="wb-grid">
              {list.map((q) => {
                const j = judge(q.role)
                return (
                  <article key={q.id} className="card wb-panel stack wb-exercise wb-lift">
                    <div className="row apart">
                      <div className="row">
                        <Face id={q.role} size={36} />
                        <strong>{j.title}</strong>
                        <span
                          className={
                            'wb-badge ' +
                            (q.level === '应变' ? 'making' : q.level === '深挖' ? 'campus' : '')
                          }
                        >
                          {q.level}
                        </span>
                      </div>
                      <Pick q={q} />
                    </div>
                    <a className="stack" href={'#/practice/' + q.id}>
                      <h3>{q.question}</h3>
                      <div className="row apart">
                        <small>
                          {q.topic}{' '}
                          {last(q.id)
                            ? last(q.id)?.result === 'clear'
                              ? ' · 已讲清'
                              : ' · 待加强'
                            : ''}
                        </small>
                        <span className="link">
                          开始练习 <ArrowRight size={15} />
                        </span>
                      </div>
                    </a>
                  </article>
                )
              })}
            </div>
          ) : (
            <Empty
              title={
                item === 'again'
                  ? '暂时没有待加强的题'
                  : item === 'saved'
                    ? '暂时没有匹配的收藏'
                    : '换个条件试试'
              }
              icon={Mic}
            >
              <button
                className="btn"
                onClick={() => {
                  set('any')
                  find('')
                  filter('全部')
                  go('practice')
                }}
              >
                查看全部题目
              </button>
            </Empty>
          )}
        </>
      )}
    </div>
  )
}
