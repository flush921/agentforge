import { useMemo, useState, type ReactNode } from 'react'
import {
  ArrowUpRight,
  Check,
  Search,
  TriangleAlert,
  MessageCircleQuestion,
  Pin,
  LoaderCircle,
} from 'lucide-react'
import { judges, keyOf, locate, passages, refOf, type Role, type Preparation } from '@/defense/core'
import { suggestions, excerpt, indexOfEvidence } from '@/defense/retrieve'
import { useReader } from './evidence'
import { pathFor } from './client'
import { Field, Modal, go, useViva, useProject } from './shared'

export function ModelNote({
  access,
  set,
  children,
}: {
  access: string
  set: (v: string) => void
  children?: ReactNode
}) {
  const { state } = useViva()
  return (
    <div className="stack tight">
      <div className="callout amber row start">
        <TriangleAlert size={17} />
        <p>
          将向本站配置的模型服务发送项目名称、相关材料片段和本次输入，可能产生调用费用。请确认已获授权并移除敏感内容。
          {children}
        </p>
      </div>
      {state.gated && (
        <Field label="模型访问码">
          <input
            type="password"
            required
            value={access}
            autoComplete="off"
            maxLength={128}
            placeholder="由站点维护者提供"
            onChange={(e) => set(e.target.value)}
          />
        </Field>
      )}
    </div>
  )
}

export function Challenge({ initial = 'data', draft = '' }: { initial?: Role; draft?: string }) {
  const { show, run, busy, state, route } = useViva()
  const p = useProject()
  const refs = useMemo(() => passages(p.documents), [p.documents])
  const search = useMemo(() => indexOfEvidence(refs), [refs])
  const [role, pick] = useState<Role>(initial)
  const [key, select] = useState('')
  const [question, ask] = useState(draft.slice(0, 400))
  const [consent, allow] = useState(false)
  const [access, set] = useState('')
  const chosen = key ? refs.find((x) => keyOf(x) === key) : undefined
  const found = useMemo(() => suggestions(search, question, chosen), [search, question, chosen])
  const live = consent && state.live && !!found.length
  const sample =
    p.sample === 'forge' && refs.some((x) => x.doc === 'experiments')
      ? '哪些题能同时接受 L3 和 L4？'
      : p.sample === 'water'
        ? '漏水报警有多少次被核实？'
        : p.sample === 'voice'
          ? '吵闹的教室里能识别多少关键词？'
          : undefined
  const inRoom = route.tab === 'room'
  return (
    <Modal title="现场追问" desc="输入评委的原话，查找这版材料里可以引用的段落。" width={620}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault()
          const result = await run({
            op: 'challenge',
            question,
            role,
            ref: chosen ? refOf(chosen) : undefined,
            live,
            access: live ? access : undefined,
          })
          if (result?.project) {
            show(null)
            go(pathFor(p.id, inRoom ? 'room' : 'overview', result.project.issues[0]!.id))
          }
        }}
      >
        <Field label="追问内容" desc={question.length + ' / 400'}>
          <textarea
            name="question"
            rows={3}
            required
            maxLength={400}
            value={question}
            onChange={(e) => ask(e.target.value)}
            placeholder="例如，夜间样本和白天的结果差多少？"
          />
        </Field>
        {!question && sample && (
          <button type="button" className="link trial-query" onClick={() => ask(sample)}>
            <MessageCircleQuestion size={15} />
            试一问　{sample}
          </button>
        )}
        <div className="follow-fields">
          <Field label="提问席位">
            <select value={role} onChange={(e) => pick(e.target.value as Role)}>
              {judges.map((j) => (
                <option value={j.id} key={j.id}>
                  {j.name} · {j.title}
                </option>
              ))}
            </select>
          </Field>
          <Field label="指定出处" desc="选填">
            <select value={key} onChange={(e) => select(e.target.value)}>
              <option value="">按问题匹配</option>
              {refs.map((x) => (
                <option value={keyOf(x)} key={keyOf(x)}>
                  {x.file} · {x.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <section className="follow-preview">
          <div className="row apart wrap">
            <strong className="row">
              <Search size={15} />
              候选原文
            </strong>
            <small aria-live="polite">{found.length} 处 · 本地检索</small>
          </div>
          {found.length ? (
            <div className="follow-list">
              {found.map((x) => (
                <button
                  type="button"
                  key={keyOf(x)}
                  aria-pressed={keyOf(x) === key}
                  title={keyOf(x) === key ? '取消指定' : '指定为首条出处'}
                  onClick={() => select(keyOf(x) === key ? '' : keyOf(x))}
                >
                  <span className="row">
                    <strong className="clip flex1">
                      {x.file} · {x.label}
                    </strong>
                    <Pin size={14} />
                    {keyOf(x) === key && '已指定'}
                  </span>
                  <span>{excerpt(x.text, question, 88)}</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="hint">
              {question.trim()
                ? '没匹配到原文。可以换个问法、指定出处，或保留这道题交给队友补证。'
                : '试试写上原词、页码或视频时间。点击匹配结果可以指定首条出处。'}
            </p>
          )}
        </section>
        {state.live && !!found.length && (
          <label className="row">
            <input type="checkbox" checked={consent} onChange={(e) => allow(e.target.checked)} />用
            AI 从候选原文整理提纲
          </label>
        )}
        {live && <ModelNote access={access} set={set} />}
        <button className="btn primary" disabled={busy || !question.trim()}>
          {busy ? <LoaderCircle className="spin" size={17} /> : <Check size={18} />}
          {live
            ? '同意并整理提纲'
            : inRoom
              ? '加入清单并开始回答'
              : found.length
                ? '加入问题清单'
                : '记为待补证问题'}
        </button>
      </form>
    </Modal>
  )
}

export function PreparationView({ value }: { value: Preparation }) {
  const p = useProject(),
    open = useReader()
  return (
    <section className="follow-guide">
      <div className="row apart wrap">
        <strong>{value.mode === 'model' ? 'AI 回答提纲' : '候选原文'}</strong>
        <small>
          {value.mode === 'model' ? '引文已匹配 · 观点需复核' : '本地检索 · 点击查看出处'}
        </small>
      </div>
      {value.reason && <small>{value.reason}，已保留本地检索结果。</small>}
      {value.points.map(({ text, quote, ref }) => {
        const x = locate(p.documents, ref)
        return (
          x && (
            <button className="follow-point" key={keyOf(x)} type="button" onClick={() => open(ref)}>
              {text && <strong>{text}</strong>}
              <span>{quote}</span>
              <small className="row">
                {value.anchor && keyOf(x) === keyOf(value.anchor) && <Pin size={13} />}
                <span className="clip flex1">
                  {x.file} · {x.label}
                </span>
                <ArrowUpRight size={14} />
              </small>
            </button>
          )
        )
      })}
      <div className="callout amber">
        <strong>还需确认　</strong>
        {value.gap}
      </div>
    </section>
  )
}
