import { useState, useRef, useEffect, useCallback } from 'react'
import Image from 'next/image'
import { MousePointer2, Scan, FileText } from 'lucide-react'
import type { Material } from '@/defense/core'
import { PdfPage, Movie, useOriginalUrl } from '../evidence'

type SlideProps = { doc: Material; n: number }
export function Projection(props: SlideProps) {
  return <Screen key={props.doc.id} {...props} />
}

function Screen({ doc, n }: SlideProps) {
  const [laser, set] = useState(false)
  const [layout, original] = useState(true)
  const [failed, missing] = useState<number>()
  const url = useOriginalUrl(doc, doc.kind === 'image' || doc.kind === 'video')
  const frame = useRef<HTMLDivElement>(null)
  const unavailable = useCallback(() => missing(n), [n])
  useEffect(() => {
    const exit = (event: KeyboardEvent) => {
      if (event.key === 'Escape') frame.current?.classList.remove('rp-large')
    }
    document.addEventListener('keydown', exit)
    return () => document.removeEventListener('keydown', exit)
  }, [])
  const part = doc.parts[n]
  if (!part) return <p>原材料已变化。</p>
  const pdf = doc.kind === 'pdf' && (doc.localKey || doc.asset === 'page')
  const media = pdf || doc.kind === 'image' || doc.kind === 'video'
  const fallback = media && (url === null || failed === n)
  const showMedia = media && layout && !fallback
  return (
    <div className="rp-screen" ref={frame}>
      <div className="rp-screen-tools">
        <span>
          投影　{n + 1} / {doc.parts.length}
        </span>
        <div>
          {media &&
            (fallback ? (
              <span
                className="rp-text-source"
                title="当前浏览器无法打开原件，正在显示该页已提取的文字。"
              >
                <FileText size={14} />
                文字投影
              </span>
            ) : (
              <button
                onClick={() => original(!layout)}
                aria-label={layout ? '切换到文字投影' : '切换到材料原件'}
              >
                <FileText size={14} />
                {layout ? '文字' : '原件'}
              </button>
            ))}
          <button aria-pressed={laser} onClick={() => set(!laser)}>
            <MousePointer2 size={14} />
            激光笔
          </button>
          <button
            aria-label="投影全屏"
            onClick={async () => {
              try {
                if (frame.current?.classList.contains('rp-large'))
                  frame.current.classList.remove('rp-large')
                else if (document.fullscreenElement) await document.exitFullscreen()
                else await frame.current?.requestFullscreen()
              } catch {
                frame.current?.classList.toggle('rp-large')
              }
            }}
          >
            <Scan size={15} />
          </button>
        </div>
      </div>
      <div
        className={'rp-slide' + (laser ? ' with-laser' : '')}
        onPointerMove={(e) => {
          if (!laser) return
          const el = e.currentTarget,
            rect = el.getBoundingClientRect()
          el.style.setProperty('--rp-x', e.clientX - rect.left + el.scrollLeft + 'px')
          el.style.setProperty('--rp-y', e.clientY - rect.top + el.scrollTop + 'px')
        }}
      >
        {showMedia ? (
          <div className="rp-original">
            {pdf ? (
              <PdfPage
                key={n}
                source={doc}
                page={doc.asset === 'page' ? 1 : (part.page ?? n + 1)}
                onUnavailable={unavailable}
              />
            ) : !url ? (
              <span className="working">正在打开原件…</span>
            ) : doc.kind === 'video' ? (
              <Movie url={url} doc={doc} n={n} projecting onUnavailable={unavailable} />
            ) : (
              <Image
                src={url}
                alt={doc.name}
                unoptimized
                width={1280}
                height={720}
                onError={unavailable}
              />
            )}
          </div>
        ) : (
          <article
            className={'rp-card-slide' + (part.text.length > 180 ? ' long' : '')}
            key={doc.id + n}
          >
            <span>
              <i /> {doc.id === 'forge-talk' ? 'AgentForge　/　三校择校' : doc.name}
            </span>
            <h2>{part.label}</h2>
            <p>{part.text}</p>
            {fallback && (
              <small className="rp-unavailable">
                原件在此浏览器中不可用，以上为导入时提取的内容。
              </small>
            )}
            <div className="rp-hills" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
          </article>
        )}
      </div>
    </div>
  )
}
