import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type ButtonHTMLAttributes,
} from 'react'
import {
  AlertCircle,
  ArrowRight,
  Check,
  ChevronRight,
  CircleHelp,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  Film,
  Presentation,
  Subtitles,
  X,
  type LucideIcon,
} from 'lucide-react'
import {
  type Intent,
  type Snapshot,
  type Role,
  judge,
  type Issue,
  type Material,
  verdicts,
} from '@/defense/core'
import { type Route } from './client'
import { Portrait } from './portrait'
import { LiquidRail } from './liquid-rail'
export type Message = { body: string; type: 'ok' | 'error' | 'conflict' }
export type Shell = {
  state: Snapshot
  run: (cmd: Intent) => Promise<Snapshot | undefined>
  busy: boolean
  show: (node: ReactNode) => void
  notice?: Message
  notify: (message?: string, error?: boolean) => void
  refresh: () => void
  route: Route
}
export const context = createContext<Shell | null>(null)
export const useViva = () => useContext(context)!
export const useProject = () => useViva().state.project!
export function go(path: string) {
  if (window.location.hash === '#/' + path) window.scrollTo({ top: 0, behavior: 'smooth' })
  else window.location.hash = '/' + path
}
export const fmt = (n: number, full = false) =>
  new Intl.DateTimeFormat('zh-CN', {
    year: full ? 'numeric' : undefined,
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(n)
export const num = (v: number) =>
  new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 }).format(v)
export function Logo() {
  return (
    <a className="brand" href="#/home" aria-label="问辩工作台">
      <svg width="40" height="40" viewBox="0 0 44 44" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="wenbian-stone" x1="0" x2=".76" y1="0" y2="1">
            <stop stopColor="#54b69f" />
            <stop offset=".36" stopColor="#158571" />
            <stop offset=".76" stopColor="#064b42" />
            <stop offset="1" stopColor="#0c6358" />
          </linearGradient>
          <linearGradient id="wenbian-edge" x1=".23" y1="0" x2=".68" y2="1">
            <stop stopColor="#effffb" stopOpacity=".9" />
            <stop offset=".55" stopColor="#69e4cb" stopOpacity=".15" />
            <stop offset="1" stopColor="#b9ffe1" stopOpacity=".68" />
          </linearGradient>
        </defs>
        <rect width="44" height="44" rx="14" fill="url(#wenbian-stone)" />
        <rect
          x="1.45"
          y="1.45"
          width="41.1"
          height="41.1"
          rx="12.8"
          fill="none"
          stroke="url(#wenbian-edge)"
        />
        <path d="M4 18Q7 2 20 3 H29 Q5 7 4 18" fill="white" opacity=".22" />
        <g strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.65">
          <path
            d="M8.5 16V26L22 32.5 35.5 26V16M13.5 11.5V19.3L22 23.5 30.5 19.3V11.5"
            stroke="#f9faed"
          />
          <path d="M22 23V32" stroke="#f9faed" />
        </g>
        <circle cx="22" cy="12.5" r="3.65" fill="#ffdaa1" />
        <circle cx="21.2" cy="11.3" r="1.65" fill="#fff9de" />
      </svg>
      <span>问辩</span>
    </a>
  )
}
export function Face({ id, size = 40 }: { id: Role; size?: number }) {
  return (
    <span
      className={'face ' + id}
      aria-label={judge(id).name}
      role="img"
      style={{ width: size, height: size }}
    >
      <Portrait role={id} />
    </span>
  )
}
export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, fontSize: size * 0.43 }}
      aria-hidden="true"
    >
      {Array.from(name)[0]?.toUpperCase()}
    </span>
  )
}
export function Status({ status }: { status: Issue['status'] }) {
  return (
    <span className={'status ' + status}>
      <i />
      {verdicts[status]}
    </span>
  )
}
export function DocIcon({ kind }: { kind: Material['kind'] }) {
  const Icon = {
    pdf: FileText,
    image: FileImage,
    text: FileText,
    docx: FileText,
    pptx: Presentation,
    sub: Subtitles,
    video: Film,
    code: FileCode2,
    data: FileSpreadsheet,
  }[kind]
  return (
    <span className={'doc-icon ' + kind}>
      <Icon size={19} />
    </span>
  )
}
export function IconButton({
  icon: Icon,
  label,
  className = '',
  ...props
}: { icon: LucideIcon; label: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={'icon-btn ' + className}
      title={label}
      aria-label={label}
      {...props}
    >
      <Icon size={18} />
    </button>
  )
}
export function Notice({ inline = false }: { inline?: boolean }) {
  const { notice, notify, refresh, busy } = useViva()
  if (!notice || (inline && notice.type === 'ok')) return null
  return (
    <div
      className={'notice ' + notice.type + (inline ? ' inline' : '')}
      role={notice.type === 'ok' ? 'status' : 'alert'}
    >
      {notice.type === 'ok' ? <Check size={18} /> : <AlertCircle size={18} />}
      <span>{notice.body}</span>
      {notice.type === 'conflict' && (
        <button className="link" type="button" disabled={busy} onClick={refresh}>
          重新获取
        </button>
      )}
      <IconButton icon={X} label="关闭提示" onClick={() => notify()} />
    </div>
  )
}
export function Modal({
  title,
  desc,
  children,
  width = 480,
  onClose,
  lock = false,
  extra,
}: {
  title: string
  desc?: ReactNode
  children: ReactNode
  width?: number
  onClose?: () => void
  lock?: boolean
  extra?: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const { show, notify, busy } = useViva()
  const close = () => {
    if (lock || busy) return
    notify()
    if (onClose) onClose()
    else show(null)
  }
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className="modal"
      style={{ width }}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const r = e.currentTarget.getBoundingClientRect()
          if (
            e.clientX < r.left ||
            e.clientX > r.right ||
            e.clientY < r.top ||
            e.clientY > r.bottom
          )
            close()
        }
      }}
    >
      <div className="modal-top">
        <div>
          <h2>{title}</h2>
          {desc && <div className="muted">{desc}</div>}
        </div>
        {extra}
        <IconButton icon={X} label="关闭" disabled={lock || busy} onClick={close} />
      </div>
      <div className="modal-body">{children}</div>
      <Notice inline />
    </dialog>
  )
}
export function Confirm({
  title,
  children,
  yes,
  perform,
  danger = false,
  cancel,
}: {
  title: string
  children: ReactNode
  yes: string
  perform: () => Promise<unknown>
  danger?: boolean
  cancel?: () => void
}) {
  const { busy, show } = useViva()
  const close = () => (cancel ? cancel() : show(null))
  return (
    <Modal title={title} onClose={close}>
      <div className="prose">{children}</div>
      <div className="actions">
        <button className="btn" disabled={busy} onClick={close}>
          取消
        </button>
        <button
          className={'btn ' + (danger ? 'danger' : 'primary')}
          disabled={busy}
          onClick={async () => {
            if (await perform()) close()
          }}
        >
          {yes}
        </button>
      </div>
    </Modal>
  )
}
export function Empty({
  icon: Icon = CircleHelp,
  title,
  desc,
  children,
}: {
  icon?: LucideIcon
  title: string
  desc?: string
  children?: ReactNode
}) {
  return (
    <div className="empty">
      <span>
        <Icon size={27} />
      </span>
      <h3>{title}</h3>
      {desc && <p>{desc}</p>}
      {children}
    </div>
  )
}
export function To({
  path,
  children,
  bold = false,
}: {
  path: string
  children: ReactNode
  bold?: boolean
}) {
  return (
    <a className={bold ? 'btn primary' : 'link'} href={'#/' + path}>
      {children}
      {bold ? <ArrowRight size={17} /> : <ChevronRight size={16} />}
    </a>
  )
}
export function Field({
  label,
  desc,
  children,
}: {
  label: string
  desc?: ReactNode
  children: ReactNode
}) {
  return (
    <label className="field">
      <span className="field-label">
        {label}
        {desc && <span className="muted">{desc}</span>}
      </span>
      {children}
    </label>
  )
}
export function Segments<T extends string>({
  items,
  value,
  choose,
  label,
}: {
  items: readonly (readonly [T, string])[]
  value: T
  choose: (x: T) => void
  label: string
}) {
  return (
    <div className="segments" role="group" aria-label={label}>
      {items.map(([k, v]) => (
        <button type="button" key={k} aria-pressed={k === value} onClick={() => choose(k)}>
          {v}
        </button>
      ))}
      <LiquidRail value={value} />
    </div>
  )
}
export function CopyButton({ value, children }: { value: string; children?: ReactNode }) {
  const [copied, setCopied] = useState(false)
  const { notify } = useViva()
  return (
    <button
      className="btn small"
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value)
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        } catch {
          notify('浏览器暂时无法复制，请选中文字后手动复制。', true)
        }
      }}
    >
      {copied ? (
        <>
          <Check size={15} />
          已复制
        </>
      ) : (
        (children ?? '复制')
      )}
    </button>
  )
}
