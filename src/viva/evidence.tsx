import { TakeNote } from './campus/kit'
import Image from 'next/image'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  FileSearch,
  Info,
  Plus,
  Play,
  Waypoints,
  ScanLine,
  Search,
  Trash2,
  Replace,
  LoaderCircle,
  ArrowDownToLine,
  ZoomIn,
  ZoomOut,
  Check,
  Paperclip,
  Files,
} from 'lucide-react'
import { keyOf, locate, passages, type Material, type LinkRef, refOf } from '@/defense/core'
import { indexOfEvidence, excerpt } from '@/defense/retrieve'
import { forgetLocal, original, pdfBytes } from '@/defense/importer'
import {
  DocIcon,
  Modal,
  Confirm,
  CopyButton,
  IconButton,
  Empty,
  useViva,
  useProject,
  num,
  fmt,
} from './shared'
import { Importer } from './import'
import { FrameCheck } from './frame-check'
import { methodFor } from './source-summary'
import { pathFor } from './client'
export function Sheet({ doc, n }: { doc: Material; n: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const {
    state: { actor },
  } = useViva()
  const [ready, done] = useState(false)
  const part = doc.parts[n]!
  useEffect(() => {
    if (!['video', 'image'].includes(doc.kind)) return
    const output = canvas.current
    if (!output) return
    let active = true,
      url: string | undefined,
      movie: HTMLVideoElement | undefined
    function draw(image: CanvasImageSource, w: number, h: number) {
      if (!active || !output || !w || !h) return
      const scale = Math.min(420 / w, 330 / h)
      output.width = Math.max(1, Math.round(w * scale))
      output.height = Math.max(1, Math.round(h * scale))
      const ctx = output.getContext('2d')
      if (ctx) {
        ctx.drawImage(image, 0, 0, output.width, output.height)
        done(true)
      }
    }
    original(doc, actor.id)
      .then(async (uri) => {
        if (!uri) return
        if (!active) {
          if (uri.startsWith('blob:')) URL.revokeObjectURL(uri)
          return
        }
        url = uri
        if (doc.kind === 'video') {
          const video = document.createElement('video')
          movie = video
          video.muted = true
          video.playsInline = true
          video.preload = 'metadata'
          video.onloadedmetadata = () => {
            const t = (part.at ?? 0) + 0.08
            if (t < video.duration) video.currentTime = t
          }
          video.onseeked = () => {
            if (active && video.readyState >= 2) draw(video, video.videoWidth, video.videoHeight)
          }
          video.src = uri
        } else {
          const image = new window.Image()
          image.src = uri
          await image.decode()
          draw(image, image.naturalWidth, image.naturalHeight)
        }
      })
      .catch(() => {})
    return () => {
      active = false
      if (movie) {
        movie.onloadedmetadata = null
        movie.onseeked = null
        movie.removeAttribute('src')
        movie.load()
      }
      if (url?.startsWith('blob:')) URL.revokeObjectURL(url)
    }
  }, [actor.id, doc, part])
  if (doc.kind === 'pdf' && (doc.localKey || doc.asset === 'page'))
    return <PdfPage source={doc} page={doc.asset === 'page' ? 1 : (part.page ?? 1)} mini />
  return (
    <span className={'lab-thumb is-' + doc.kind}>
      {!ready && <DocIcon kind={doc.kind} />}
      {(doc.kind === 'video' || doc.kind === 'image') && <canvas hidden={!ready} ref={canvas} />}
      {ready && doc.kind === 'video' && (
        <i>
          <Play size={9} fill="currentColor" />
        </i>
      )}
    </span>
  )
}

export function PdfPage({
  source,
  page,
  mini = false,
  onUnavailable,
}: {
  source: Material
  page: number
  mini?: boolean
  onUnavailable?: () => void
}) {
  const {
    state: { actor },
  } = useViva()
  const canvas = useRef<HTMLCanvasElement>(null)
  const [scale, zoom] = useState(1)
  const [state, ready] = useState<'render' | 'ready' | 'error'>('render')
  useEffect(() => {
    let cancelled = false
    let release: (() => void) | undefined
    async function draw() {
      const [engine, bytes] = await Promise.all([
        import('pdfjs-dist/legacy/build/pdf.mjs'),
        pdfBytes(source, actor.id),
      ])
      if (cancelled) return
      engine.GlobalWorkerOptions.workerSrc = '/readers/pdf.worker.min.mjs'
      const job = engine.getDocument({
        data: bytes,
        cMapUrl: '/readers/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: '/readers/standard_fonts/',
        wasmUrl: '/readers/wasm/',
        enableXfa: false,
      })
      release = () => {
        void job.destroy()
      }
      const doc = await job.promise
      if (cancelled) return
      const p = await doc.getPage(page)
      if (cancelled) return
      const v = p.getViewport({ scale: 1 })
      const viewport = p.getViewport({
        scale: mini
          ? Math.min(380 / v.width, 540 / v.height)
          : Math.min(1600 / v.width, 2400 / v.height),
      })
      const el = canvas.current!
      el.height = Math.ceil(viewport.height)
      el.width = Math.ceil(viewport.width)
      await p.render({ canvas: el, viewport }).promise
      if (!cancelled) ready('ready')
    }
    draw().catch(() => {
      if (!cancelled) {
        ready('error')
        onUnavailable?.()
      }
    })
    return () => {
      cancelled = true
      release?.()
    }
  }, [source, actor.id, page, mini, onUnavailable])
  if (mini)
    return (
      <span className="lab-thumb is-pdf">
        {state !== 'ready' && <DocIcon kind="pdf" />}
        <canvas hidden={state !== 'ready'} ref={canvas} />
      </span>
    )
  return (
    <div className="pdf-shell">
      <div className="reader-tools row">
        <IconButton
          icon={ZoomOut}
          label="缩小"
          disabled={scale <= 0.75}
          onClick={() => zoom(scale - 0.25)}
        />
        <span>{scale * 100}%</span>
        <IconButton
          icon={ZoomIn}
          label="放大"
          disabled={scale >= 2}
          onClick={() => zoom(scale + 0.25)}
        />
      </div>
      {state === 'render' && (
        <div className="working">
          <LoaderCircle className="spin" />
          正在打开原页…
        </div>
      )}
      {state === 'error' && <div className="callout amber">无法渲染预览，可下载原件核对。</div>}
      <div className="pdf-page" hidden={state !== 'ready'}>
        <canvas style={{ width: scale * 100 + '%' }} aria-label="材料原页" ref={canvas} />
      </div>
    </div>
  )
}
function cue(v: number) {
  const ms = Math.max(0, Math.floor(v * 1000))
  return new Date(ms).toISOString().slice(11, 23)
}
export function Movie({
  url,
  doc,
  n,
  projecting = false,
  onUnavailable,
}: {
  url: string
  doc: Material
  n: number
  projecting?: boolean
  onUnavailable?: () => void
}) {
  const parts = doc.parts
  const movie = useRef<HTMLVideoElement>(null)
  const [captions, setCaptions] = useState<string>()
  const at = parts[n]?.at ?? 0
  useEffect(() => {
    const text =
      'WEBVTT\n\n' +
      parts
        .map(
          (p, i) =>
            cue(p.at ?? 0) +
            ' --> ' +
            cue(p.until ?? Math.min((p.at ?? 0) + 4, parts[i + 1]?.at ?? Infinity)) +
            '\n' +
            p.text.replace(/-->/g, '→').replace(/</g, '&lt;') +
            '\n',
        )
        .join('\n')
    const src = URL.createObjectURL(new Blob([text], { type: 'text/vtt' }))
    let active = true
    queueMicrotask(() => {
      if (active) setCaptions(src)
    })
    return () => {
      active = false
      URL.revokeObjectURL(src)
    }
  }, [parts])
  const seek = useCallback((time: number) => {
    const el = movie.current
    if (el && el.readyState > 0) {
      el.pause()
      el.currentTime = time
    }
  }, [])
  useEffect(() => seek(at), [at, seek])
  return (
    <>
      <video
        className="clip-view"
        src={url}
        ref={movie}
        onError={(e) => {
          if (e.target === e.currentTarget) onUnavailable?.()
        }}
        controls
        preload="metadata"
        playsInline
        onLoadedMetadata={(e) => {
          e.currentTarget.currentTime = at
        }}
      >
        {captions && <track kind="captions" src={captions} label="中文" srcLang="zh" default />}
      </video>
      {!projecting && <FrameCheck movie={movie} doc={doc} onSeek={seek} />}
    </>
  )
}
export function useOriginalUrl(doc: Material, enabled = true) {
  const {
    state: { actor },
  } = useViva()
  const [url, setUrl] = useState<string | null>()
  useEffect(() => {
    if (!enabled) return
    let current: string | undefined,
      active = true
    original(doc, actor.id)
      .then((value) => {
        if (active) {
          current = value
          setUrl(value ?? null)
        } else if (value?.startsWith('blob:')) URL.revokeObjectURL(value)
      })
      .catch(() => {
        if (active) setUrl(null)
      })
    return () => {
      active = false
      if (current?.startsWith('blob:')) URL.revokeObjectURL(current)
    }
  }, [doc, actor.id, enabled])
  return url
}
function Reader({
  doc,
  start,
  onClose,
  action,
}: {
  doc: Material
  start: number
  onClose?: () => void
  action?: (r: LinkRef) => ReactNode
}) {
  const [n, jump] = useState(start)
  const url = useOriginalUrl(doc)
  const part = doc.parts[n]!
  const rich = url && ['image', 'video', 'pdf'].includes(doc.kind)
  const nav = (
    <div className="part-nav">
      <IconButton icon={ChevronLeft} label="上一个片段" disabled={!n} onClick={() => jump(n - 1)} />
      <select aria-label="选择片段" value={n} onChange={(e) => jump(+e.target.value)}>
        {doc.parts.map((p, i) => (
          <option key={i} value={i}>
            {i + 1}/{doc.parts.length} · {p.label}
          </option>
        ))}
      </select>
      <IconButton
        icon={ChevronRight}
        label="下一个片段"
        disabled={n === doc.parts.length - 1}
        onClick={() => jump(n + 1)}
      />
    </div>
  )
  return (
    <Modal title="原文定位" width={rich ? 950 : 670} onClose={onClose}>
      <div className="reader">
        <div className="row file-line">
          <DocIcon kind={doc.kind} />
          <strong className="flex1">{doc.name}</strong>
          {url && (
            <a className="btn small" href={url} download={doc.name}>
              <ArrowDownToLine size={15} />
              原件
            </a>
          )}
        </div>
        <div className={'read-columns ' + (rich ? 'two' : '')}>
          {rich && (
            <div className="reader-screen">
              {doc.kind === 'video' && <Movie url={url} doc={doc} n={n} />}
              {doc.kind === 'pdf' && (
                <PdfPage
                  key={part.page ?? 1}
                  source={doc}
                  page={doc.asset === 'page' ? 1 : (part.page ?? 1)}
                />
              )}
              {doc.kind === 'image' && (
                <Image src={url} alt={doc.name} unoptimized width={640} height={490} />
              )}
              {doc.asset === 'clip' && (
                <p className="hint">节选自 06:50 起的原视频。播放器时间相对片段起点显示。</p>
              )}
              {doc.asset === 'page' && <p className="hint">单页节选 · 原技术文档第 25 页</p>}
            </div>
          )}
          <div className="stack">
            {nav}
            {url === null && doc.localKey && (
              <div className="callout gray row">
                <Info size={16} />
                本机没有原文件，可查看导入时提取的内容。
              </div>
            )}
            <div className="quote-box">
              <strong>{part.label}</strong>
              <pre key={n}>{part.text}</pre>
            </div>
            <div className="row apart wrap">
              <CopyButton value={part.text}>复制原文</CopyButton>
              {action?.({ doc: doc.id, n })}
            </div>
          </div>
        </div>
      </div>
    </Modal>
  )
}
export function useReader() {
  const project = useProject()
  const { show } = useViva()
  return (ref: LinkRef) => {
    const doc = project.documents.find((d) => d.id === ref.doc)
    if (doc && doc.parts[ref.n]) show(<Reader key={keyOf(ref)} doc={doc} start={ref.n} />)
  }
}
export function Citations({
  refs,
  query = '',
  compact = false,
}: {
  refs: LinkRef[]
  query?: string
  compact?: boolean
}) {
  const p = useProject()
  const open = useReader()
  return (
    <div className={compact ? 'citation-links' : 'citation-grid'}>
      {refs.map((r, i) => {
        const x = locate(p.documents, r)
        if (!x) return null
        const kind = p.documents.find((d) => d.id === r.doc)!.kind
        return compact ? (
          <button
            className="ref-pill"
            type="button"
            key={keyOf(r)}
            onClick={() => open(r)}
            title={x.file + ' · ' + x.label}
          >
            <span>{i + 1}</span>
            <span className="clip">{x.label}</span>
            <ArrowUpRight size={13} />
          </button>
        ) : (
          <button key={keyOf(r)} className="ref-card" type="button" onClick={() => open(r)}>
            <span className="row">
              <DocIcon kind={kind} />
              <span className="flex1">
                <strong className="clip">{x.file}</strong>
                <small className="clip">{x.label}</small>
              </span>
              <ArrowUpRight size={16} />
            </span>
            <span className="ref-text">{excerpt(x.text, query, 92)}</span>
          </button>
        )
      })}
    </div>
  )
}
export function EvidencePicker({
  refs,
  setRefs,
  close,
}: {
  refs: LinkRef[]
  setRefs: (v: LinkRef[]) => void
  close: () => void
}) {
  const { documents } = useProject()
  const [active, select] = useState(refs)
  const [key, find] = useState('')
  const [preview, see] = useState<LinkRef>()
  const [fileId, file] = useState('')
  const options = useMemo(
    () => passages(documents.filter((d) => !fileId || d.id === fileId)),
    [documents, fileId],
  )
  const search = useMemo(() => indexOfEvidence(options), [options])
  const matches = key.trim() ? search(key, 100) : options
  const add = (x: LinkRef) => {
    if (active.some((r) => keyOf(r) === keyOf(x)))
      select(active.filter((r) => keyOf(r) !== keyOf(x)))
    else if (active.length < 6) select([...active, refOf(x)])
  }
  return (
    <Modal
      title="选择回答依据"
      width={700}
      onClose={close}
      desc="引用原文，帮助评委核对你的解释。最多关联 6 处。"
    >
      <div className="stack">
        <div className="picker-search">
          <label className="search">
            <Search size={17} />
            <input
              type="search"
              value={key}
              onChange={(e) => find(e.target.value)}
              placeholder="检索材料"
            />
          </label>
          <select aria-label="选择材料" value={fileId} onChange={(e) => file(e.target.value)}>
            <option value="">全部材料</option>
            {documents.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
        <div className="picker-list">
          {[...matches]
            .sort(
              (a, b) =>
                Number(refs.some((r) => keyOf(r) === keyOf(b))) -
                Number(refs.some((r) => keyOf(r) === keyOf(a))),
            )
            .map((x) => {
              const checked = active.some((r) => keyOf(r) === keyOf(x))
              return (
                <div key={keyOf(x)} className="row">
                  <label className="row flex1">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => add(x)}
                      disabled={!checked && active.length >= 6}
                    />
                    <span className="flex1">
                      <strong>
                        {x.file} · {x.label}
                      </strong>
                      <span className="ref-text">{excerpt(x.text, key, 100)}</span>
                    </span>
                  </label>
                  <IconButton label="查看原文" icon={ArrowUpRight} onClick={() => see(x)} />
                </div>
              )
            })}
          {!matches.length && <p>没有匹配的片段。</p>}
        </div>
        {preview && (
          <Reader
            doc={documents.find((d) => d.id === preview.doc)!}
            start={preview.n}
            onClose={() => see(undefined)}
            action={(r) => (
              <button
                className="btn small primary"
                type="button"
                onClick={() => {
                  add(r)
                  see(undefined)
                }}
              >
                {active.some((x) => keyOf(x) === keyOf(r)) ? '取消引用' : '引用此处'}
              </button>
            )}
          />
        )}
        <div className="actions apart">
          <span className="row">
            <Paperclip size={15} />
            已选 {active.length} / 6
          </span>
          <button
            type="button"
            className="btn primary"
            onClick={() => {
              setRefs(active)
              close()
            }}
          >
            <Check size={17} />
            确认选择
          </button>
        </div>
      </div>
    </Modal>
  )
}
export function AddMaterial() {
  const { show } = useViva()
  return (
    <button className="btn primary" onClick={() => show(<Importer mode="add" />)}>
      <Plus size={17} />
      添加材料
    </button>
  )
}
export function NoMaterials() {
  return (
    <Empty
      icon={Files}
      title="从一份项目材料开始"
      desc="可以先粘贴一句你想核查的主张和一段实验记录，系统会据此生成问题。"
    >
      <AddMaterial />
    </Empty>
  )
}
export function FileDesk({ ask }: { ask: (draft: string) => void }) {
  const p = useProject()
  const { state, run, show, notify } = useViva()
  const [query, find] = useState('')
  const open = useReader()
  const search = useMemo(() => indexOfEvidence(passages(p.documents)), [p.documents])
  const hits = query.trim() ? search(query, 50) : []
  if (!p.documents.length) return <NoMaterials />
  const remove = (d: Material) =>
    show(
      <Confirm
        title="移除这份材料？"
        danger
        yes="移除并重新评审"
        perform={async () => {
          if (!(await run({ op: 'remove', doc: d.id }))) return false
          if (d.localKey) await forgetLocal(state.actor.id, d.localKey).catch(() => {})
          notify('已移除材料并更新问题清单。')
          return true
        }}
      >
        将从项目移除「{d.name}」。原有问题会全部更新，历史答辩保留当时的引文快照。
      </Confirm>,
    )
  const count = p.documents.reduce((s, d) => s + d.parts.length, 0)
  return (
    <section className="card file-desk padded">
      <div className="toolbar">
        <div>
          <h2>项目材料</h2>
          <p className="hint">
            第 {p.revision} 版 · 共 {p.documents.length} 份材料，{num(count)} 个可检索片段
          </p>
        </div>
        <div className="row">
          <label className="search">
            <Search size={17} />
            <input
              type="search"
              value={query}
              onChange={(e) => find(e.target.value)}
              placeholder="搜索材料原文"
              aria-label="搜索材料原文"
            />
          </label>
          <AddMaterial />
        </div>
      </div>
      {p.issues.length > 0 && (
        <div className="file-flow">
          <div>
            <ScanLine size={20} />
            <span>
              <strong>{new Set(p.documents.map((d) => d.kind)).size} 类材料</strong>已提取{' '}
              {num(count)} 个片段
            </span>
          </div>
          <i />
          <div>
            <Waypoints size={20} />
            <span>
              <strong>{p.issues.length} 道评审问题</strong>涉及{' '}
              {new Set(p.issues.flatMap((q) => q.refs.map((r) => keyOf(r)))).size} 处原文
            </span>
          </div>
          <a href={'#/' + pathFor(p.id, 'overview', 'walk')}>
            <Play size={13} fill="currentColor" />
            回放分析过程
            <ArrowUpRight size={15} />
          </a>
        </div>
      )}
      {query.trim() && (
        <div className="search-action row apart wrap">
          <small>
            {hits.length === 50 ? '显示前 50 处' : '匹配 ' + hits.length + ' 处'} · 当前材料
          </small>
          <button className="link" type="button" onClick={() => ask(query)}>
            转为现场追问 <ArrowUpRight size={15} />
          </button>
        </div>
      )}
      {query.trim() ? (
        hits.length ? (
          <Citations refs={hits} query={query} />
        ) : (
          <Empty
            icon={FileSearch}
            title="没有找到匹配的内容"
            desc="试试项目中的专有名词、数值或关键词。"
          />
        )
      ) : (
        <div className="files">
          {p.documents.map((d) => {
            const related = p.issues.filter((q) => q.refs.some((r) => r.doc === d.id))
            return (
              <div key={d.id}>
                <button className="row flex1" onClick={() => open({ doc: d.id, n: 0 })}>
                  <Sheet doc={d} n={0} />
                  <span className="flex1">
                    <strong>{d.name}</strong>
                    <small>
                      {methodFor(d)} · {num(d.parts.length)} 个片段 · {fmt(d.added)}
                    </small>
                  </span>
                </button>
                <div className="file-controls row">
                  <TakeNote
                    title={d.name}
                    body={'## 我读到的重点\n\n## 想继续追问\n\n'}
                    book="材料摘记"
                    source={{
                      type: 'project',
                      project: p.id,
                      tab: 'graph',
                      item: 'source-' + d.id,
                    }}
                  />
                  {related.length > 0 && (
                    <a
                      className="file-related"
                      href={'#/' + pathFor(p.id, 'graph', 'source-' + d.id)}
                      title={'查看引用「' + d.name + '」的所有问题'}
                    >
                      <Waypoints size={15} />
                      {related.length} 道关联题
                      <ArrowUpRight size={13} />
                    </a>
                  )}
                  <button className="btn small" onClick={() => open({ doc: d.id, n: 0 })}>
                    查看原文
                  </button>
                  <IconButton
                    icon={Replace}
                    label={'替换 ' + d.name}
                    onClick={() => show(<Importer mode="add" replace={d} />)}
                  />
                  <IconButton icon={Trash2} label={'移除 ' + d.name} onClick={() => remove(d)} />
                </div>
              </div>
            )
          })}
        </div>
      )}
      <p className="callout gray row">
        <Info size={17} />
        补充材料后会重新查找未解决的现场追问所需的证据。上个版本的回答保留在复盘报告中。
      </p>
    </section>
  )
}
