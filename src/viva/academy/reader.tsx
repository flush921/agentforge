import { useState, useEffect, useRef, useEffectEvent, useLayoutEffect } from 'react'
import {
  BookOpen,
  ArrowRight,
  ArrowLeft,
  ChevronRight,
  Repeat2,
  Check,
  Mic,
  LibraryBig,
} from 'lucide-react'
import { units, findCourse, findUnit, type Unit } from '@/defense/academy/courses'
import { VoiceInput } from '../voice'
import { go, useViva, Empty } from '../shared'
import { chime } from '../glass-audio'
import { Mark, Mentor, Meter, type School } from './common'

export function Reader({ s, id }: { s: School; id?: string }) {
  const u = findUnit(id),
    c = findCourse(u?.course)
  const reader = useRef<HTMLElement>(null)
  const landing = useRef<{ id: string; top: number } | undefined>(undefined)
  useLayoutEffect(() => {
    const turn = landing.current
    landing.current = undefined
    if (turn && turn.id === id) window.scrollTo({ top: turn.top, behavior: 'instant' })
  }, [id])
  const [font, scale] = useState(16)
  const [listening, setListening] = useState<string>()
  const voice = !!id && id === listening
  const locked = s.busy || voice
  const index = u ? units.indexOf(u) : -1
  function to(n: number) {
    const target = units[n]
    if (locked || !target || index === n) return
    // If the toolbar has already stuck, align the new spread directly below
    // it. The controls stay under the pointer, even deep into a long lesson.
    const book = reader.current
    const toolbar = book?.querySelector('nav')
    if (book && toolbar) {
      const offset = book.getBoundingClientRect().top - toolbar.getBoundingClientRect().top
      landing.current = { id: target.id, top: window.scrollY + Math.min(0, offset) }
    }
    chime('step')
    go('academy/lesson/' + target.id)
  }
  const keyTurn = useEffectEvent((e: KeyboardEvent) => {
    if (
      index < 0 ||
      locked ||
      e.repeat ||
      e.isComposing ||
      e.defaultPrevented ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.shiftKey
    )
      return
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    if (
      document.querySelector('dialog[open], [aria-modal="true"]') ||
      (e.target instanceof Element &&
        e.target.closest('textarea,input,select,[contenteditable],audio,.segments,[role="slider"]'))
    )
      return
    const target = index + (e.key === 'ArrowRight' ? 1 : -1)
    if (!units[target]) return
    e.preventDefault()
    to(target)
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyTurn(e)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  if (!u || !c)
    return (
      <Empty title="找不到该课">
        <a href="#/academy">回到书架</a>
      </Empty>
    )
  const idx = index,
    next = units[idx + 1],
    prev = units[idx - 1]
  return (
    <section ref={reader} className={'ac-read tone-' + c.tone}>
      <nav className="ac-chapter-nav" aria-label="课程阅读工具">
        <div className="ac-row">
          <a className="link" href="#/academy">
            <LibraryBig size={16} />
            书架
          </a>
          <span className="clip">{c.title}</span>
        </div>
        <div className="ac-pager" aria-label="章节翻页">
          <button
            className="link"
            disabled={!prev || locked}
            aria-keyshortcuts="ArrowLeft"
            title={prev ? '上一节 · ' + prev.title : '已是第一节'}
            onClick={() => to(idx - 1)}
          >
            <ArrowLeft size={16} />
            上一节
          </button>
          <div>
            <span aria-live="polite">
              {idx + 1} / {units.length}
            </span>
            <Meter done={idx + 1} total={units.length} />
          </div>
          {next ? (
            <button
              className="link"
              disabled={locked}
              aria-keyshortcuts="ArrowRight"
              title={'下一节 · ' + next.title}
              onClick={() => to(idx + 1)}
            >
              下一节
              <ArrowRight size={16} />
            </button>
          ) : (
            <button className="link" disabled={locked} onClick={() => go('academy/trail')}>
              去闯关 <ArrowRight size={16} />
            </button>
          )}
        </div>
        <div className="row ac-type">
          <button disabled={font === 14} onClick={() => scale(font - 2)} aria-label="缩小字号">
            A−
          </button>
          <button disabled={font === 22} onClick={() => scale(font + 2)} aria-label="放大字号">
            A＋
          </button>
          <Mark s={s} id={u.id} />
        </div>
      </nav>
      <Spread
        key={u.id}
        s={s}
        u={u}
        c={c}
        font={font}
        voice={voice}
        mic={(on) => setListening(on ? u.id : undefined)}
        to={to}
      />
    </section>
  )
}

function Spread({
  s,
  u,
  c,
  font,
  voice,
  mic,
  to,
}: {
  s: School
  u: Unit
  c: NonNullable<ReturnType<typeof findCourse>>
  font: number
  voice: boolean
  mic: (on: boolean) => void
  to: (n: number) => void
}) {
  const id = u.id
  const chapter = c.units.indexOf(u) + 1
  const done = u && s.data.progress[u.id]
  const {
    state: { actor },
    notify,
  } = useViva()
  const draftKey = 'wb:draft:' + actor.id + ':lesson:' + id
  const [draft, edit] = useState(() => {
    try {
      return sessionStorage.getItem(draftKey) ?? done?.text ?? ''
    } catch {
      return done?.text ?? ''
    }
  })
  const [after, turn] = useState(false)

  useEffect(() => {
    try {
      if (draft) sessionStorage.setItem(draftKey, draft)
      else sessionStorage.removeItem(draftKey)
    } catch {}
  }, [draft, draftKey])
  const save = async () => {
    const result = await s.act({ kind: 'finish', item: u.id, text: draft })
    if (result) {
      notify(draft.trim() ? '已保存随堂回答和阅读进度' : '本节已读，稍后可以回来试答')
      try {
        sessionStorage.removeItem(draftKey)
      } catch {}
    }
  }
  return (
    <>
      <div className="ac-book-open" style={{ fontSize: font }}>
        <article>
          <div className="ac-running">
            <span>问辩学院　/　{c.tag}</span>
            <span>0{chapter}　方法</span>
          </div>
          <h2 aria-live="polite">{u.title}</h2>
          <p>{u.idea}</p>
          <div className="ac-note">
            <strong>拿自己的项目试一次</strong>
            <p>{u.action}</p>
          </div>
          <div className="ac-toc">
            {c.units.map((v, i) => (
              <button
                key={v.id}
                disabled={voice || s.busy}
                onClick={() => to(units.indexOf(v))}
                aria-current={u.id === v.id ? 'step' : undefined}
              >
                <span>0{i + 1}</span>
                {v.title}
                {s.data.progress[v.id] ? <Check size={14} /> : <ChevronRight size={14} />}
              </button>
            ))}
          </div>
        </article>
        <article>
          <div className="ac-running">
            <span>0{chapter}　示范</span>
            <span>听一听两种说法</span>
          </div>
          <div className="ac-flip" key={String(after)}>
            <small>{after ? '改写示范' : '第一次试讲'}</small>
            <blockquote>“{after ? u.after : u.before}”</blockquote>
            <button
              className="link"
              onClick={() => {
                turn(!after)
                chime('pick')
              }}
            >
              <Repeat2 size={16} />
              {after ? '回看原来的说法' : '翻看改写示范'}
            </button>
          </div>
          <h3>换你来讲</h3>
          <p>{u.prompt}</p>
          <textarea
            value={draft}
            aria-label="随堂试答"
            onChange={(e) => edit(e.target.value)}
            maxLength={2000}
            placeholder="写一句属于你自己项目的回答…"
            rows={2}
          />
          <VoiceInput
            onBusy={mic}
            append={(x) => edit((q) => (q + x).slice(0, 2000))}
            blocked={s.busy}
            start={() => {}}
          />
          <div className="row wrap">
            <button
              className="btn primary"
              disabled={voice || s.busy || (!!done && done.text === draft.trim())}
              onClick={save}
            >
              <Check size={16} />
              {done
                ? done.text === draft.trim()
                  ? '本节已完成'
                  : '更新试答'
                : draft.trim()
                  ? '保存并学完本节'
                  : '标为已读'}
            </button>
            <a className="link" href="#/rehearse">
              <Mic size={16} />
              进排练室
            </a>
          </div>
        </article>
      </div>
      <Mentor s={s} item={u.id} student={draft} role={c.role} />
      <div className="ac-row">
        <span className="row">
          <BookOpen size={16} />
          章节进度与个人试答仅本人可见
        </span>
      </div>
    </>
  )
}
