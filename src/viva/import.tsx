import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  ArrowRight,
  UploadCloud,
  Trash2,
  LoaderCircle,
  ChevronsUpDown,
  ShieldCheck,
  Download,
  FolderOpen,
  Plus,
} from 'lucide-react'
import {
  type Draft,
  type Material,
  type Example,
  examples,
  VivaError,
  MAX_DOCS,
  maxProject,
} from '@/defense/core'
import { textDraft } from '@/defense/document'
import {
  allowed,
  readDocument,
  storeLocal,
  forgetLocal,
  abortable,
  practiceFiles,
} from '@/defense/importer'
import { Modal, Field, IconButton, num, DocIcon, Segments, go, useViva } from './shared'
import { pathFor, type Tab } from './client'
import { Login } from './account'
import { methodFor } from './source-summary'

type Entry = { doc: Draft; file?: File }
const video = /\.(mp4|webm)$/i
const sub = /\.(srt|vtt)$/i
const base = (file: File) => file.name.replace(/\.[^.]+$/, '').toLowerCase()
function pair(files: File[]) {
  const videos = files.filter((f) => video.test(f.name))
  const subtitles = new Set(files.filter((f) => sub.test(f.name)))
  const pairs = videos.map((file) => {
    const subtitle =
      Array.from(subtitles).find((s) => base(s) === base(file)) ??
      (videos.length === 1 && subtitles.size === 1 ? Array.from(subtitles)[0] : undefined)
    if (subtitle) subtitles.delete(subtitle)
    return { file, subtitle }
  })
  return [
    ...files
      .filter((f) => !video.test(f.name) && (!sub.test(f.name) || subtitles.has(f)))
      .map((file) => ({ file, subtitle: undefined })),
    ...pairs,
  ]
}
function Preview({ doc, remove }: { doc: Draft; remove: () => void }) {
  return (
    <div className="preview">
      <details>
        <summary>
          <DocIcon kind={doc.kind} />
          <span className="clip">{doc.name}</span>
          <small>
            {methodFor(doc)} · {doc.parts.length} 段
          </small>
          <ChevronsUpDown size={16} />
        </summary>
        <div className="preview-text">
          {doc.parts.map((part, i) => (
            <div key={i}>
              <strong>{part.label}</strong>
              <p>{part.text}</p>
            </div>
          ))}
        </div>
      </details>
      <IconButton icon={Trash2} label={'移除 ' + doc.name} onClick={remove} />
    </div>
  )
}
export function Importer({
  mode = 'create',
  next,
  replace,
}: {
  mode?: 'create' | 'add' | 'edit'
  next?: 'rehearse' | 'reverse'
  replace?: Material
}) {
  const { state, show, run, busy, notify } = useViva()
  const p = mode === 'create' ? undefined : state.project
  const [title, setTitle] = useState(p?.title ?? '')
  const [tag, setTag] = useState(p?.category ?? '')
  const [about, setAbout] = useState(p?.about ?? '')
  const [entries, update] = useState<Entry[]>([])
  const [tab, switchTab] = useState<'paste' | 'upload'>('upload')
  const [name, setName] = useState('')
  const [text, setText] = useState('')
  const [progress, setProgress] = useState('')
  const [errors, report] = useState<string[]>([])
  const [over, setOver] = useState(false)
  const picker = useRef<HTMLInputElement>(null)
  const reading = useRef<AbortController | null>(null)
  useEffect(
    () => () => {
      reading.current?.abort()
    },
    [],
  )
  const locked = busy || !!progress
  const current = p?.documents.filter((x) => x.id !== replace?.id) ?? []
  const count = current.length + entries.length
  const used =
    [...current, ...entries.map((x) => x.doc)].reduce(
      (n, d) => n + d.parts.reduce((m, s) => m + s.text.length, 0),
      0,
    ) + text.trim().length
  function addText() {
    if (!text.trim()) return
    try {
      const doc = textDraft(name || '文字说明 ' + (count + 1), text)
      update([...entries, { doc }])
      setText('')
      setName('')
      report([])
    } catch (e) {
      report([e instanceof VivaError ? e.message : '文字读取失败。'])
    }
  }
  async function load(files?: File[]) {
    if (locked || reading.current || files?.length === 0) return
    const batch = new AbortController()
    reading.current = batch
    const warnings: string[] = []
    report([])
    try {
      if (!files) {
        setProgress('正在载入练习材料…')
        files = await practiceFiles(
          !!replace,
          AbortSignal.any([batch.signal, AbortSignal.timeout(15000)]),
        )
        if (!replace) {
          setTitle((current) => current || '微灯 · 自习室空座识别')
          setTag((current) => current || '智慧校园')
          setAbout(
            (current) =>
              current || '练习项目，数据均为虚构。比较昼夜观测，核对路演稿中的识别准确率。',
          )
        }
      }
      const list = pair(files)
      if (list.length + count > MAX_DOCS)
        throw new VivaError('最多还能添加 ' + (MAX_DOCS - count) + ' 份材料。')
      for (const [index, { file, subtitle }] of list.entries()) {
        batch.signal.throwIfAborted()
        const signal = AbortSignal.any([batch.signal, AbortSignal.timeout(180000)])
        const progress = (text: string) => {
          if (!signal.aborted) setProgress(index + 1 + ' / ' + list.length + '　' + text)
        }
        try {
          const doc = await abortable(readDocument(file, progress, subtitle, signal), signal)
          batch.signal.throwIfAborted()
          update((items) => [...items, { doc, file }])
        } catch (e) {
          batch.signal.throwIfAborted()
          warnings.push(
            file.name +
              ' · ' +
              (signal.aborted
                ? '读取超时，请节选或粘贴文字。'
                : e instanceof VivaError
                  ? e.message
                  : '未能解析文件，请检查格式、加密状态或改用粘贴文字。'),
          )
        }
      }
    } catch (e) {
      warnings.push(
        batch.signal.aborted
          ? '已停止读取，已读完的材料仍可使用。'
          : e instanceof VivaError
            ? e.message
            : '练习包读取失败，请重试或自行选择文件。',
      )
    } finally {
      reading.current = null
      report(warnings)
      setProgress('')
    }
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (locked) return
    report([])
    const props = { title: title.trim(), category: tag.trim(), about: about.trim() }
    if (mode !== 'add' && !props.title) return report(['请输入项目名称。'])
    if (mode === 'edit') {
      if (await run({ op: 'edit', ...props })) {
        show(null)
        notify('项目信息已更新')
      }
      return
    }
    const docs = entries.map((x) => x.doc)
    try {
      if (text.trim()) docs.push(textDraft(name || '文字说明 ' + (count + 1), text))
    } catch (e) {
      return report([e instanceof VivaError ? e.message : '读取文本失败。'])
    }
    if (!docs.length && mode === 'add') return report(['请添加一份材料。'])
    if (used > maxProject || docs.length + current.length > MAX_DOCS)
      return report(['超过项目上限，请节选后再导入。'])
    const result = await run(
      mode === 'create'
        ? { op: 'create', docs, ...props }
        : { op: 'add', docs, replace: replace?.id },
    )
    if (result?.project) {
      let lost = false
      setProgress('正在保存本机副本…')
      for (const { file, doc } of entries)
        if (file && doc.localKey) {
          try {
            await storeLocal(state.actor.id, doc.localKey, file)
          } catch {
            lost = true
          }
        }
      if (replace?.localKey) await forgetLocal(state.actor.id, replace.localKey).catch(() => {})
      setProgress('')
      show(null)
      go(
        next
          ? 'rehearse/' + result.project.id + (next === 'reverse' ? '/reverse' : '')
          : pathFor(
              result.project.id,
              result.project.documents.length ? 'overview' : 'files',
              docs.length ? 'walk' : undefined,
            ),
      )
      notify(
        lost
          ? '文字已保存。浏览器空间不足，部分原件未留存。'
          : docs.length
            ? '材料已保存，已完成本地初审。'
            : '已创建项目，可随时补充材料。',
        lost,
      )
    }
  }
  return (
    <Modal
      width={620}
      lock={!!progress}
      title={
        mode === 'edit'
          ? '编辑项目信息'
          : replace
            ? '替换材料'
            : mode === 'add'
              ? '添加项目材料'
              : '新建项目'
      }
      desc={
        p && mode === 'add' ? (
          <>
            {replace ? '替换「' + replace.name + '」后' : '添加后'}
            将重建问题清单，历史回答和任务保留在原版本。
          </>
        ) : undefined
      }
    >
      <form onSubmit={submit} className="stack">
        {mode !== 'add' && (
          <>
            <div className="prop-row">
              <Field label="项目名称">
                <input
                  required
                  placeholder="给项目起个名字"
                  maxLength={48}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </Field>
              <Field label="项目领域" desc="选填">
                <input
                  placeholder="如 智慧校园"
                  list="categories"
                  maxLength={20}
                  value={tag}
                  onChange={(e) => setTag(e.target.value)}
                />
                <datalist id="categories">
                  {[
                    '人工智能',
                    '智慧校园',
                    '教育科技',
                    '绿色低碳',
                    '文化创意',
                    '智能制造',
                    '社会服务',
                    '数据分析',
                  ].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </datalist>
              </Field>
            </div>
            <details className="more" open={mode === 'edit' || undefined}>
              <summary>项目简介（选填）</summary>
              <textarea
                aria-label="项目简介"
                rows={2}
                placeholder="用一两句话介绍项目。需要评审的内容请放入材料。"
                value={about}
                onChange={(e) => setAbout(e.target.value)}
                maxLength={600}
              />
            </details>
          </>
        )}
        {mode !== 'edit' && (
          <>
            <div className="row apart">
              <h4>多模态材料 {mode === 'create' && <span className="muted">可稍后添加</span>}</h4>
              <Segments
                label="添加方式"
                value={tab}
                choose={switchTab}
                items={[
                  ['upload', '上传文件'],
                  ['paste', '粘贴文字'],
                ]}
              />
            </div>
            {tab === 'upload' ? (
              <>
                <input
                  type="file"
                  hidden
                  ref={picker}
                  multiple
                  accept={allowed}
                  onChange={(e) => {
                    void load(Array.from(e.target.files ?? []))
                    e.target.value = ''
                  }}
                />
                <button
                  type="button"
                  className={'dropzone ' + (over ? 'over' : '')}
                  disabled={locked}
                  onClick={() => picker.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault()
                    setOver(true)
                  }}
                  onDragLeave={() => setOver(false)}
                  onDrop={(e) => {
                    e.preventDefault()
                    setOver(false)
                    void load(Array.from(e.dataTransfer.files))
                  }}
                >
                  <span className="upload-types">
                    <DocIcon kind="pdf" />
                    <DocIcon kind="image" />
                    <UploadCloud size={30} />
                    <DocIcon kind="video" />
                    <DocIcon kind="data" />
                  </span>
                  <strong>拖放到这里，或点击选择文件</strong>
                  <small>文档分页 · 图片 OCR · 视频字幕定位 · 表格复算 · 代码索引</small>
                </button>
                <p className="hint">
                  文档 ≤ 28 MB。MP4 / WebM ≤ 300 MB，需与 SRT 或 VTT
                  字幕一起选择。批量视频请配同名字幕。
                </p>
                {((mode === 'create' && !text) || replace?.name === '01 路演稿.pptx') &&
                  !entries.length &&
                  !progress && (
                    <div className="row wrap apart practice-files">
                      <button
                        type="button"
                        className="link"
                        disabled={locked}
                        onClick={() => void load()}
                      >
                        <FolderOpen size={16} />
                        {replace ? '试用微灯修订稿' : '试读一组练习材料'}
                      </button>
                      <a className="link" href="/viva/weideng.zip" download="微灯-课堂练习.zip">
                        <Download size={15} />
                        下载练习包
                      </a>
                      <small>
                        微灯 · 虚构校园试点。
                        {replace ? '请核对新稿再替换。' : '用 5 份原件体验解析和复算。'}
                      </small>
                    </div>
                  )}
              </>
            ) : (
              <div className="stack tight">
                <input
                  aria-label="材料名称"
                  placeholder="材料名称，如「实验记录」"
                  maxLength={140}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <textarea
                  aria-label="材料原文"
                  placeholder="粘贴讲稿、作品说明或实验记录。提交时会自动加入本段文字。"
                  maxLength={maxProject}
                  rows={5}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
                <div>
                  <button
                    className="btn small"
                    type="button"
                    disabled={!text.trim() || locked}
                    onClick={addText}
                  >
                    <Plus size={15} />
                    保存这份，继续添加
                  </button>
                </div>
              </div>
            )}
            {progress && (
              <div className="row muted" role="status">
                <LoaderCircle size={18} className="spin" />
                <span className="flex1 clip">{progress}</span>
                {progress !== '正在保存本机副本…' && (
                  <button type="button" className="link" onClick={() => reading.current?.abort()}>
                    停止读取
                  </button>
                )}
              </div>
            )}
            {!!entries.length && (
              <div className="stack tight">
                {entries.map(({ doc }, i) => (
                  <Preview
                    key={doc.localKey ?? i}
                    doc={doc}
                    remove={() => update(entries.filter((_, j) => j !== i))}
                  />
                ))}
              </div>
            )}
            {tab === 'upload' && text.trim() && (
              <button className="link" type="button" onClick={() => switchTab('paste')}>
                有一段待添加的文字 · 查看
              </button>
            )}
            <div className="hint row">
              <ShieldCheck size={16} />
              <span>
                原件仅保存在本机。提取的文字会存入项目供成员查看，请先检查隐私和识别结果。本次使用本地规则初审。
              </span>
            </div>
          </>
        )}
        {errors.length > 0 && (
          <div className="callout amber" role="alert">
            {errors.map((x, i) => (
              <p key={i}>{x}</p>
            ))}
          </div>
        )}
        <div className="actions apart">
          {mode !== 'edit' && (
            <small className={used > maxProject ? 'red' : 'muted'}>
              {count + Number(!!text.trim())} / {MAX_DOCS} 份 · {num(used)} 字
            </small>
          )}
          <button className="btn primary" disabled={locked || used > maxProject || !state.actor.id}>
            {mode === 'edit'
              ? '保存修改'
              : mode === 'create'
                ? entries.length || text.trim()
                  ? '创建并查看分析'
                  : '创建项目'
                : replace
                  ? '替换并查看分析'
                  : '添加并查看分析'}
            <ArrowRight size={16} />
          </button>
        </div>
      </form>
    </Modal>
  )
}

export function Join() {
  const { show, run, busy } = useViva()
  return (
    <Modal title="加入团队项目" desc="请向项目创建者获取 12 位邀请码。每个邀请码仅可使用一次。">
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault()
          const s = await run({
            op: 'join',
            code: String(new FormData(e.currentTarget).get('code')).trim(),
          })
          if (s?.project) {
            show(null)
            go(pathFor(s.project.id, 'tasks'))
          }
        }}
      >
        <Field label="项目邀请码">
          <input
            name="code"
            placeholder="输入 12 位邀请码"
            required
            minLength={12}
            maxLength={12}
            pattern="[A-Fa-f0-9]{12}"
          />
        </Field>
        <button className="btn primary" disabled={busy}>
          加入项目
        </button>
      </form>
    </Modal>
  )
}
export function useActions() {
  const { run, show, state } = useViva()
  return {
    create: () => show(<Importer />),
    join: () => show(state.actor.guest ? <Login register /> : <Join />),
    tryCase: async (sample: Example = examples[0]!.id, tab: Tab = 'overview') => {
      const s = await run({ op: 'example', sample })
      if (s?.project) {
        show(null)
        go(pathFor(s.project.id, tab, tab === 'overview' ? 'walk' : undefined))
      }
    },
  }
}
