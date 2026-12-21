import { openDB } from 'idb'
import { VivaError, type Material, type Draft, type Part, newId, documentInput } from './core'
import { segments, scrub, textDraft, checkOfficeEntries } from './document'
export const allowed =
  '.pdf,.pptx,.docx,.md,.txt,.csv,.tsv,.json,.ts,.tsx,.js,.py,.java,.cpp,.c,.srt,.vtt,.jpg,.jpeg,.png,.webp,.mp4,.webm'
const vault = () =>
  openDB('wenbian-materials', 1, {
    upgrade(db) {
      db.createObjectStore('files')
    },
  })
export async function original(doc: Material, actor: string) {
  if (doc.asset === 'clip') return '/viva/agentforge-0650.mp4'
  if (doc.asset === 'page') return '/viva/agentforge-p25.pdf'
  if (!doc.localKey) return
  const file = await (await vault()).get('files', actor + '_' + doc.localKey)
  if (file instanceof Blob) {
    // A browser-provided MIME type is not a safe way to decide what to render under
    // this origin. Non-preview formats are always offered as a binary download.
    const type =
      doc.kind === 'image'
        ? /\.png$/i.test(doc.name)
          ? 'image/png'
          : /\.webp$/i.test(doc.name)
            ? 'image/webp'
            : 'image/jpeg'
        : doc.kind === 'video'
          ? /\.webm$/i.test(doc.name)
            ? 'video/webm'
            : 'video/mp4'
          : doc.kind === 'pdf'
            ? 'application/pdf'
            : 'application/octet-stream'
    return URL.createObjectURL(file.slice(0, file.size, type))
  }
}
export async function pdfBytes(doc: Material, actor: string) {
  if (doc.asset === 'page') {
    const res = await fetch('/readers/case-page.json')
    if (!res.ok) throw new VivaError('样例原页不可用。')
    const { page } = await res.json()
    return Uint8Array.from(atob(page), (x) => x.charCodeAt(0))
  }
  const file = await (await vault()).get('files', actor + '_' + doc.localKey)
  if (!(file instanceof Blob)) throw new VivaError('本机原件不可用。')
  return new Uint8Array(await file.arrayBuffer())
}
export async function storeLocal(actor: string, key: string, file: File) {
  await (await vault()).put('files', file, actor + '_' + key)
}
export async function forgetLocal(actor: string, key: string) {
  await (await vault()).delete('files', actor + '_' + key)
}
type Progress = (text: string) => void
const support = '/readers/'
export async function practiceFiles(revised: boolean, signal: AbortSignal) {
  const res = await fetch(support + 'practice.json', { signal })
  if (!res.ok) throw new VivaError('练习材料暂时不可用，可下载压缩包后自行导入。')
  const pack: { name: string; bytes: string }[] = await res.json()
  return pack
    .filter(({ name }) => name.startsWith('06 ') === revised)
    .map(
      ({ name, bytes }) =>
        new File([Uint8Array.from(atob(bytes), (x) => x.charCodeAt(0))], name, {
          type: name.endsWith('.png') ? 'image/png' : 'application/octet-stream',
        }),
    )
}
export function abortable<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const stop = () => reject(signal.reason)
    if (signal.aborted) stop()
    else signal.addEventListener('abort', stop, { once: true })
    work.then(resolve, reject).finally(() => signal.removeEventListener('abort', stop))
  })
}
export async function ocr(
  image: File | HTMLCanvasElement,
  progress: Progress,
  signal: AbortSignal,
) {
  const { createWorker, OEM } = await import('tesseract.js')
  signal.throwIfAborted()
  const url = location.origin + support
  const timeout = AbortSignal.timeout(90000)
  const failure = new AbortController()
  const stop = AbortSignal.any([signal, timeout, failure.signal])
  const pending = createWorker(['chi_sim', 'eng'], OEM.LSTM_ONLY, {
    workerPath: location.origin + '/viva/ocr-worker.js',
    cachePath: 'wenbian-ocr-v1',
    corePath: url,
    langPath: url,
    workerBlobURL: false,
    errorHandler: () => failure.abort(),
    logger: (m) =>
      !stop.aborted &&
      progress(
        m.status === 'recognizing text'
          ? '本机文字识别 ' + Math.round(m.progress * 100) + '%'
          : '准备中英文识别组件…',
      ),
  })
  try {
    const worker = await abortable(pending, stop)
    const r = await abortable(worker.recognize(image), stop)
    return r.data.text.replace(/([\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g, '$1').trim()
  } catch {
    signal.throwIfAborted()
    throw new VivaError(
      timeout.aborted
        ? '文字识别超时，请缩小图片或粘贴文字。'
        : '本机文字识别未完成，请重试或粘贴文字。',
    )
  } finally {
    failure.abort()
    void pending.then((worker) => worker.terminate()).catch(() => {})
  }
}
async function parsePdf(file: File, progress: Progress, signal: AbortSignal) {
  const pdf = await import('pdfjs-dist/legacy/build/pdf.mjs')
  signal.throwIfAborted()
  pdf.GlobalWorkerOptions.workerSrc = support + 'pdf.worker.min.mjs'
  const load = pdf.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    cMapUrl: support + 'cmaps/',
    cMapPacked: true,
    standardFontDataUrl: support + 'standard_fonts/',
    wasmUrl: support + 'wasm/',
    useSystemFonts: true,
    enableXfa: false,
  })
  const parts: Part[] = []
  let scanned = 0
  const cancel = () => {
    void load.destroy().catch(() => {})
  }
  signal.addEventListener('abort', cancel, { once: true })
  try {
    const doc = await load.promise
    if (doc.numPages > 100) throw new VivaError('请截取最多 100 页的 PDF。')
    for (let page = 1; page <= doc.numPages; page++) {
      signal.throwIfAborted()
      progress('提取 PDF 第 ' + page + ' / ' + doc.numPages + ' 页')
      const source = await doc.getPage(page)
      const data = await source.getTextContent()
      let text = data.items
        .map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : ''))
        .join('')
        .trim()
      const raster = !text
      if (raster) {
        if (scanned++ >= 5) throw new VivaError('一次最多识别 5 页扫描件，请节选后导入。')
        const view = source.getViewport({ scale: 1 })
        const viewport = source.getViewport({
          scale: Math.min(2, 1900 / Math.max(view.width, view.height)),
        })
        const canvas = document.createElement('canvas')
        canvas.width = viewport.width
        canvas.height = viewport.height
        await source.render({ canvas, viewport }).promise
        text = await ocr(canvas, progress, signal)
        canvas.width = canvas.height = 0
      }
      if (text)
        parts.push(...segments(scrub(text), '第 ' + page + ' 页' + (raster ? ' · OCR' : ''), page))
      source.cleanup()
    }
    return parts
  } finally {
    signal.removeEventListener('abort', cancel)
    if (!load.destroyed) await load.destroy()
  }
}
const slideIndex = 'ppt/presentation.xml'
const slideLinks = 'ppt/_rels/presentation.xml.rels'
function officeXml(data: Uint8Array) {
  const xml = new TextDecoder().decode(data)
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new VivaError('不支持含外部实体的文档。')
  const dom = new DOMParser().parseFromString(xml, 'application/xml')
  if (dom.getElementsByTagNameNS('*', 'parsererror').length)
    throw new VivaError('Office 文档内容无法读取，请另存为 PDF 或复制关键段落。')
  return dom
}

// PowerPoint can retain filenames after slides are reordered. Cite the deck order,
// counting slides with no text as well, and never follow external targets.
function deckOrder(files: Record<string, Uint8Array>) {
  const manifest = files[slideIndex],
    relations = files[slideLinks]
  if (!manifest && !relations)
    return Object.keys(files).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
  const invalid = () => new VivaError('无法确定幻灯片顺序，请用 PowerPoint 重新保存或导出为 PDF。')
  if (!manifest || !relations) throw invalid()
  const order = officeXml(manifest).getElementsByTagNameNS('*', 'sldIdLst')[0]
  if (!order) throw invalid()
  const links = new Map<string, string>()
  for (const item of Array.from(officeXml(relations).getElementsByTagNameNS('*', 'Relationship'))) {
    if (item.getAttribute('TargetMode') === 'External') continue
    const id = item.getAttribute('Id')
    const slide = item.getAttribute('Target')?.match(/^(?:\/ppt\/|\.\/)?(slides\/slide\d+\.xml)$/)
    if (id && slide) links.set(id, 'ppt/' + slide[1])
  }
  const seen = new Set<string>()
  return Array.from(order.getElementsByTagNameNS('*', 'sldId'), (entry) => {
    const attr = Array.from(entry.attributes).find(
      (a) => a.localName === 'id' && a.namespaceURI?.endsWith('/relationships'),
    )
    const target = links.get(attr?.value ?? '')
    if (!target || !files[target] || seen.has(target)) throw invalid()
    seen.add(target)
    return target
  })
}
async function parseOffice(file: File, slides: boolean) {
  const { unzipSync } = await import('fflate')
  const selected: { name: string; size: number }[] = []
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (entry) => {
      if (
        !(slides
          ? entry.name === slideIndex ||
            entry.name === slideLinks ||
            /^ppt\/slides\/slide\d+\.xml$/.test(entry.name)
          : entry.name === 'word/document.xml')
      )
        return false
      selected.push({ name: entry.name, size: entry.originalSize })
      checkOfficeEntries(selected)
      return true
    },
  })
  const parts: Part[] = []
  const keys = slides ? deckOrder(files) : Object.keys(files)
  for (const [i, key] of keys.entries()) {
    const dom = officeXml(files[key]!)
    const content = Array.from(dom.getElementsByTagNameNS('*', 'p'), (p) =>
      Array.from(p.getElementsByTagNameNS('*', 't'), (node) => node.textContent).join(''),
    ).join('\n')
    const n = i + 1
    if (content.trim())
      parts.push(
        ...segments(scrub(content), slides ? '幻灯片 ' + n : '正文', slides ? n : undefined),
      )
  }
  return parts
}
export async function readDocument(
  file: File,
  progress: Progress,
  subtitle?: File,
  signal: AbortSignal = new AbortController().signal,
): Promise<Draft> {
  signal.throwIfAborted()
  const name = file.name.slice(-140)
  const ext = name.split('.').pop()?.toLowerCase()
  if (!ext || !allowed.split(',').includes('.' + ext)) throw new VivaError('暂不支持该文件格式。')
  const video = ['mp4', 'webm'].includes(ext)
  if (file.size > (video ? 300 : 28) * 1024 * 1024)
    throw new VivaError('文档最大 28 MB，视频最大 300 MB。')
  if (file.size === 0) throw new VivaError('文件为空。')
  progress('读取 ' + name)
  let draft: Draft
  if (ext === 'pdf') draft = { name, kind: 'pdf', parts: await parsePdf(file, progress, signal) }
  else if (['pptx', 'docx'].includes(ext))
    draft = {
      name,
      kind: ext === 'pptx' ? 'pptx' : 'docx',
      parts: await parseOffice(file, ext === 'pptx'),
    }
  else if (['png', 'jpg', 'jpeg', 'webp'].includes(ext)) {
    const bitmap = await createImageBitmap(file)
    const canvas = document.createElement('canvas')
    const scale = Math.min(2, 2200 / Math.max(bitmap.width, bitmap.height))
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    draft = {
      name,
      kind: 'image',
      parts: segments(scrub(await ocr(canvas, progress, signal)), '图片文字 · OCR'),
    }
  } else if (video) {
    if (!subtitle || subtitle.size > 1800000)
      throw new VivaError('请同时选中对应的 SRT 或 VTT 字幕（小于 1.8 MB），用于定位视频原话。')
    draft = { ...textDraft(name, await subtitle.text(), 'sub'), kind: 'video' }
  } else {
    if (file.size > 1800000) throw new VivaError('文本超过 1.8 MB，请节选后上传。')
    const body = await file.text()
    draft = textDraft(
      name,
      body,
      ['srt', 'vtt'].includes(ext)
        ? 'sub'
        : ['json', 'csv', 'tsv'].includes(ext)
          ? 'data'
          : ['md', 'txt'].includes(ext)
            ? 'text'
            : 'code',
    )
  }
  if (!draft.parts.length) throw new VivaError('没有读取到文本，请用截图识别或粘贴原文。')
  const checked = documentInput.safeParse({ ...draft, localKey: newId() })
  if (!checked.success) throw new VivaError('可检索片段超过限制，请节选后重试。')
  return checked.data
}
