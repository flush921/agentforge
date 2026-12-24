import { useState, type ReactNode } from 'react'
import { ArrowRight, CheckCircle2, KeyRound, LoaderCircle, Sparkles } from 'lucide-react'
import { type Issue, type Role } from '@/defense/core'
import { useViva, go, Modal } from './shared'
import { pathFor } from './client'

// A single unlock is tied to the current HttpOnly session. Never persist the code
// in URL parameters, browser storage, a project, or a lesson transcript.
export function AccessForm({ close }: { close?: () => void }) {
  const { state, run, notify, busy } = useViva()
  const [value, setValue] = useState('')
  const name = state.speech ? 'DeepSeek' : '在线模型'
  const active = !!state.aiActive
  async function submit() {
    if (busy || (!active && !value.trim())) return
    const result = await run({
      op: 'modelAccess',
      pid: state.project?.id,
      enabled: !active,
      access: active ? undefined : value.trim(),
    })
    if (!result) return
    setValue('')
    close?.()
    notify(
      result.aiActive
        ? name + ' 已开启，本次会话跨页面生效。'
        : '已退出在线评审，可以继续本地练习。',
    )
  }
  return (
    <div className="wb-access-body stack">
      <div className="wb-access-meta">
        <Sparkles size={18} />
        <strong>{active ? name + ' 已开启' : '一次验证，整场可用'}</strong>
      </div>
      <p>
        开启后，点击开始评审、提交答复、路演试答或向学院助教提问时，由{name}
        现场生成回复。历史问答、示范题和复算结果保留原有来源。
      </p>
      <p>
        模型会收到相关材料节选、项目名和本轮对话，会使用站点额度。请只使用获准分享的材料。语音转写仍需单独确认。
      </p>
      {!active && (
        <label className="stack tight">
          <strong>评审访问码</strong>
          <input
            type="password"
            maxLength={128}
            placeholder="见提交包中的评审体验说明"
            autoComplete="off"
            disabled={busy}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault()
                void submit()
              }
            }}
          />
        </label>
      )}
      <small>授权仅限当前会话，最长 12 小时。切换身份后需重新验证，可随时从顶部关闭。</small>
      <div className="row wrap">
        {close && (
          <button type="button" disabled={busy} className="btn" onClick={close}>
            {active ? '继续使用' : '先体验案例'}
          </button>
        )}
        <button
          className="btn primary"
          type="button"
          disabled={busy || (!active && !value.trim())}
          onClick={() => void submit()}
        >
          {busy ? (
            <LoaderCircle className="spin" size={16} />
          ) : active ? (
            <CheckCircle2 size={16} />
          ) : (
            <KeyRound size={16} />
          )}
          {active ? '关闭在线评审' : '同意并开启 ' + name}
        </button>
      </div>
    </div>
  )
}
function AccessDialog() {
  const { show } = useViva()
  return (
    <Modal title="AI 评审模式" width={475}>
      <AccessForm close={() => show(null)} />
    </Modal>
  )
}
export function ModelSwitch({ variant = 'link' }: { variant?: 'header' | 'home' | 'link' }) {
  const { state, show, busy } = useViva()
  if (!state.live || !state.gated) return null
  const live = !!state.aiActive
  const name = state.speech ? 'DeepSeek' : '在线模型'
  const text = live ? name + ' 已开启' : '填写评审访问码'
  return (
    <button
      type="button"
      title={text}
      aria-label={text}
      aria-pressed={live}
      disabled={busy}
      onClick={() => show(<AccessDialog />)}
      className={'wb-model-switch wb-model-' + variant}
    >
      {live ? <Sparkles size={15} /> : <KeyRound size={15} />}
      <span>{variant === 'header' ? (live ? 'AI 在线' : '访问码') : text}</span>
      {variant === 'home' && !live && <ArrowRight size={14} />}
    </button>
  )
}
export function usePanelEntry() {
  const { run, show } = useViva()
  return async (role?: Role, focus?: string) => {
    const result = await run({ op: 'review', live: true, focus: focus?.slice(0, 240) })
    if (!result?.project) return
    const p = result.project
    const fresh = p.issues.filter((item) => item.origin === 'model' && item.status === 'open')
    const target = fresh.find((item) => item.role === role) ?? fresh[0]
    if (!target) return
    show(null)
    go(pathFor(p.id, 'room', target.id))
  }
}
export function ReviewEntry({
  issue,
  children,
  href,
  className,
}: {
  issue?: Issue
  children: ReactNode
  href: string
  className: string
}) {
  const { state, busy } = useViva()
  const enter = usePanelEntry()
  if (
    !state.aiActive ||
    (issue && (issue.origin === 'model' || issue.origin === 'team' || issue.status !== 'open'))
  )
    return (
      <a className={className} href={href}>
        {children}
      </a>
    )
  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      onClick={() => void enter(issue?.role, issue?.title)}
    >
      {children}
    </button>
  )
}
