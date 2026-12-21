import { useEffect, useRef, useState, type RefObject } from 'react'
import { ScanLine, Check, LoaderCircle, ImagePlus, X, AlertCircle } from 'lucide-react'
import { newId, VivaError, type Material, MAX_DOCS } from '@/defense/core'
import { scrub, segments, stamp } from '@/defense/document'
import { ocr, storeLocal } from '@/defense/importer'
import { CopyButton, IconButton, useProject, useViva, go } from './shared'
import { pathFor } from './client'

type Result = { at: number; caption: string; frame: string; blob: Blob }
function digits(input: string) {
  const flat = input
    .normalize('NFKC')
    .replace(/(\d)\s*([%.])\s*(?=\d|\s|$)/g, '$1$2')
    .replace(/(\d)\s+%/g, '$1%')
  return [...new Set(flat.match(/(?:\d+(?:\.\d+)?%|\d+\s*\/\s*\d+|\bL[0-9]\b)/g) ?? [])].slice(
    0,
    12,
  )
}
export function FrameCheck({
  movie,
  doc,
}: {
  movie: RefObject<HTMLVideoElement | null>
  doc: Material
}) {
  const p = useProject()
  const { run, show, notify, state, busy } = useViva()
  const work = useRef<AbortController | null>(null)
  const [progress, update] = useState('')
  const [error, warn] = useState('')
  const [draft, edit] = useState('')
  const [result, finish] = useState<Result>()
  const [saving, save] = useState(false)
  useEffect(() => () => work.current?.abort(), [])
  const offset = doc.asset === 'clip' ? 410 : 0
  async function capture() {
    if (work.current || saving) return
    const v = movie.current
    if (!v || v.seeking || v.readyState < 2 || !v.videoWidth) {
      warn('请等画面载入，或播放到要核对的位置再试。')
      return
    }
    const job = new AbortController()
    work.current = job
    v.pause()
    const t = v.currentTime
    const caption =
      doc.parts.findLast(
        (x, i) =>
          x.at !== undefined &&
          x.at <= t &&
          t < (x.until ?? Math.min(x.at + 4, doc.parts[i + 1]?.at ?? Infinity)),
      )?.text ?? ''
    const canvas = document.createElement('canvas')
    const ratio = Math.min(2, 2100 / Math.max(v.videoWidth, v.videoHeight))
    canvas.width = Math.max(1, Math.round(v.videoWidth * ratio))
    canvas.height = Math.max(1, Math.round(v.videoHeight * ratio))
    warn('')
    finish(undefined)
    update('正在读取 ' + stamp(offset + t) + ' 的画面…')
    try {
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error()
      ctx.drawImage(v, 0, 0, canvas.width, canvas.height)
      const text = scrub(
        await ocr(
          canvas,
          (info) => {
            if (!job.signal.aborted) update(info)
          },
          job.signal,
        ),
      )
      job.signal.throwIfAborted()
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((x) => (x ? resolve(x) : reject(new Error())), 'image/png'),
      )
      job.signal.throwIfAborted()
      finish({ at: t, caption, frame: text.slice(0, 7600), blob })
      edit(text.slice(0, 7600))
    } catch (e) {
      if (!job.signal.aborted)
        warn(e instanceof VivaError ? e.message : '这一帧无法读取，请换一个画面再试。')
    } finally {
      canvas.width = canvas.height = 0
      if (work.current === job) {
        work.current = null
        update('')
      }
    }
  }
  async function preserve() {
    if (!result || !draft.trim() || busy || saving) return
    const at = stamp(offset + result.at)
    const localKey = newId()
    const name =
      doc.name.replace(/\.[^.]+$/, '').slice(0, 97) + ' · ' + at.replace(':', '分') + '秒.png'
    const title = '视频帧 ' + at + ' · OCR' + (draft !== result.frame ? ' · 人工校订' : '')
    save(true)
    try {
      const snap = await run({
        op: 'add',
        docs: [{ kind: 'image', name, localKey, parts: segments(scrub(draft), title) }],
      })
      if (!snap?.project) return
      let local = true
      try {
        await storeLocal(
          state.actor.id,
          localKey,
          new File([result.blob], name, { type: 'image/png' }),
        )
      } catch {
        local = false
      }
      show(null)
      go(pathFor(p.id, 'overview', 'walk'))
      notify(
        local
          ? '已将画面文字加入材料，原始截图保留在这台设备。'
          : '已保存画面文字。本机空间不足，未留存截图。',
        !local,
      )
    } finally {
      save(false)
    }
  }
  const from = digits(result?.caption ?? ''),
    seen = digits(draft)
  const both = from.filter((v) => seen.includes(v))
  const different = from.filter((v) => !seen.includes(v))
  return (
    <div className="frame-check">
      <div className="row apart wrap">
        <div className="row">
          <button
            className="btn small"
            type="button"
            disabled={!!progress || saving || busy}
            onClick={capture}
          >
            <ScanLine size={16} />
            {result ? '重新识别当前帧' : '识别当前画面'}
          </button>
          {progress ? (
            <button
              type="button"
              className="link"
              onClick={() => {
                work.current?.abort()
                work.current = null
                update('')
              }}
            >
              停止
            </button>
          ) : (
            <small>本机 OCR · 对照字幕</small>
          )}
        </div>
        {result && (
          <IconButton
            icon={X}
            label="关闭画面对照"
            onClick={() => finish(undefined)}
            disabled={saving || busy}
          />
        )}
      </div>
      {progress && (
        <div role="status" className="row hint">
          <LoaderCircle size={15} className="spin" />
          {progress}
        </div>
      )}
      {error && (
        <div className="row hint">
          <AlertCircle size={15} />
          {error}
        </div>
      )}
      {result && (
        <div className="frame-reading">
          <div className="row apart">
            <strong>{stamp(offset + result.at)} · 画面与字幕</strong>
            <button
              type="button"
              className="link"
              onClick={() => {
                const v = movie.current
                if (v) {
                  v.pause()
                  v.currentTime = result.at
                }
              }}
            >
              返回这一帧
            </button>
          </div>
          <p>{result.caption || '此画面没有覆盖到对应字幕。'}</p>
          <label>
            画面识别结果 · 可校订
            <textarea
              value={draft}
              maxLength={7600}
              rows={4}
              placeholder="未识别出文字，可对照画面补充。"
              onChange={(e) => edit(e.target.value)}
            />
          </label>
          <div className="number-crosscheck">
            {both.length > 0 && (
              <span>
                <Check size={14} /> 两边均出现　{both.join('、')}
              </span>
            )}
            {different.length > 0 && <span>仅字幕识别到　{different.join('、')}</span>}
            {seen.some((x) => !from.includes(x)) && (
              <span>仅画面识别到　{seen.filter((x) => !from.includes(x)).join('、')}</span>
            )}
            {!seen.length && !from.length && <span>未找到可比对的百分数、分数或级别。</span>}
          </div>
          <small>数字出现位置不同不能直接判错。请核对画面、字幕与识别误差。</small>
          <div className="row wrap apart">
            <CopyButton
              value={stamp(offset + result.at) + '\n字幕　' + result.caption + '\n画面　' + draft}
            >
              复制对照
            </CopyButton>
            <button
              className="btn small primary"
              type="button"
              disabled={saving || busy || !draft.trim() || p.documents.length >= MAX_DOCS}
              onClick={preserve}
            >
              <ImagePlus size={15} />
              确认加入项目
            </button>
          </div>
          <small>
            {p.documents.length >= MAX_DOCS
              ? '材料数量已达上限，可复制对照。'
              : '加入后，画面文字供项目成员查看，将生成 V' +
                (p.revision + 1) +
                ' 并重新分析。原答辩记录保留在旧版。'}
          </small>
        </div>
      )}
    </div>
  )
}
