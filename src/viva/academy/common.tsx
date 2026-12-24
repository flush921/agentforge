import { ModelSwitch } from '../model-session'
import { useState } from 'react'
import {
  Bookmark,
  ArrowRight,
  ChevronLeft,
  Mic,
  Send,
  Sparkles,
  RefreshCw,
  BookOpen,
  LibraryBig,
  MountainSnow,
  Milestone,
  Check,
  LoaderCircle,
} from 'lucide-react'
import { type StudyAction, type StudyState, type Reply } from '@/defense/academy/state'
import { type Role, judge } from '@/defense/core'
import { useChannel } from '../channel'
import { useViva, Face } from '../shared'
import { LiquidRail } from '../liquid-rail'
export function useStudy() {
  const channel = useChannel<StudyState>({ op: 'academy', action: { kind: 'read' } })
  const act = (action: StudyAction, live = false, key = '') =>
    channel.send({ op: 'academy', action, live }, key)
  return { ...channel, act, data: channel.value! }
}
export type School = ReturnType<typeof useStudy>
const sections = [
  ['academy', '课程书架', BookOpen],
  ['academy/library', '资源库', LibraryBig],
  ['academy/trail', '问辩之路', MountainSnow],
  ['academy/record', '学习足迹', Milestone],
] as const
export function AcadHead({ item }: { item?: string }) {
  const current =
    item === 'lesson'
      ? 'academy'
      : item === 'drill'
        ? 'academy/trail'
        : item === 'read'
          ? 'academy/library'
          : (sections.find(([p]) => p === 'academy/' + item)?.[0] ?? 'academy')
  return (
    <header className="ac-head">
      <div>
        <a
          href={current === 'academy' && item !== 'lesson' ? '#/home' : '#/' + current}
          aria-label="返回上一级"
        >
          <ChevronLeft size={19} />
        </a>
        <h1>答辩学院</h1>
      </div>
      <div className="ac-navigation">
        <nav className="segments" aria-label="学院分区">
          {sections.map(([url, label, Icon]) => (
            <a key={url} href={'#/' + url} aria-current={current === url ? 'page' : undefined}>
              <Icon size={16} />
              {label}
            </a>
          ))}
          <LiquidRail value={current} />
        </nav>
      </div>
      <a className="ac-stage-link" href="#/rehearse">
        <Mic size={16} />
        去排练
        <ArrowRight size={14} />
      </a>
    </header>
  )
}
export function Mark({ s, id }: { s: School; id: string }) {
  const marked = s.data.bookmarks.includes(id)
  return (
    <button
      className="link ac-mark"
      aria-pressed={marked}
      disabled={s.busy}
      onClick={() => s.act({ kind: 'bookmark', item: id, on: !marked })}
    >
      <Bookmark size={16} fill={marked ? 'currentColor' : 'none'} />
      {marked ? '已收藏' : '收藏'}
    </button>
  )
}
export function Meter({ done, total }: { done: number; total: number }) {
  return (
    <div
      className="ac-meter"
      role="progressbar"
      aria-label="完成进度"
      aria-valuemin={0}
      aria-valuenow={done}
      aria-valuemax={total}
    >
      <i style={{ width: (100 * done) / (total || 1) + '%' }} />
    </div>
  )
}

export function Mentor({
  s,
  item,
  student,
  role,
}: {
  s: School
  item: string
  student: string
  role: Role
}) {
  const { state } = useViva()
  const [query, edit] = useState('')
  const [conversation, set] = useState<{ question: string; r: Reply }[]>([])
  const [preferred, enable] = useState(false)
  const live = state.gated ? !!state.aiActive : preferred
  const [sending, wait] = useState(false)
  const [open, toggle] = useState(false)
  const last = conversation.at(-1)
  async function submit(goal: 'query' | 'response') {
    const text = goal === 'query' ? query : student
    if (!text.trim()) return
    wait(true)
    const res = await s.act({ kind: 'mentor', item, text, goal, previous: last?.r.body }, live)
    wait(false)
    if (res?.reply) {
      set((v) => [...v.slice(-2), { question: text, r: res.reply! }])
      if (goal === 'query') edit('')
    }
  }
  return (
    <div className="ac-mentor">
      <button className="ac-mentor-head" aria-expanded={open} onClick={() => toggle(!open)}>
        <Face id={role} size={41} />
        <span>
          <strong>{judge(role).name} · 随堂助教</strong>
          <small>{state.live ? '本节提问和试答点评' : '本节导读与示范回看'}</small>
        </span>
        <Sparkles size={18} />
      </button>
      {open && (
        <div className="ac-mentor-body">
          {conversation.map(({ question, r }, i) => (
            <div key={i} className="ac-response">
              <small>{question}</small>
              <p>{r.body}</p>
              <blockquote>“{r.quote}”</blockquote>
              <strong>{r.follow}</strong>
              <span>
                {r.origin === 'model'
                  ? '模型点评 · 本节引用已核对'
                  : r.origin === 'fallback'
                    ? '模型未返回有效引用，已切换到本地导读'
                    : '本地导读 · 取自本节内容'}
              </span>
            </div>
          ))}
          <textarea
            aria-label="询问助教"
            rows={2}
            maxLength={520}
            placeholder="例如，有没有更具体的例子？"
            value={query}
            onChange={(e) => edit(e.target.value)}
          />
          {state.live && state.gated && <ModelSwitch />}
          {state.live && !state.gated && (
            <>
              <label className="row">
                <input type="checkbox" checked={live} onChange={(e) => enable(e.target.checked)} />
                授权 DeepSeek 在线答疑
              </label>
              {live && (
                <>
                  <small>发送当前课程或关卡、这次问题或试答和上一条建议，消耗模型额度。</small>
                </>
              )}
            </>
          )}
          <div className="row wrap">
            <button
              className="btn small"
              disabled={s.busy || !query.trim()}
              onClick={() => submit('query')}
            >
              {sending ? <LoaderCircle className="spin" size={14} /> : <Send size={14} />}
              {live ? '提问' : '查本节'}
            </button>
            {student.trim() && (
              <button className="link" disabled={s.busy} onClick={() => submit('response')}>
                {live ? '点评我的回答' : '对照练习要点'}
              </button>
            )}
            {sending && (
              <button className="link" onClick={s.cancel}>
                取消
              </button>
            )}
            {last && (
              <button className="link" aria-label="清空本节对话" onClick={() => set([])}>
                <RefreshCw size={15} />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
export function Done({ on }: { on: boolean }) {
  return on ? <Check size={16} /> : <i className="ac-pip" />
}
