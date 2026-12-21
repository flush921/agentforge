import { useRef, useState } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Bold,
  Boxes,
  ChevronRight,
  ClipboardList,
  Code2,
  Download,
  FilePenLine,
  FileText,
  Heading2,
  Highlighter,
  Link2,
  List,
  ListChecks,
  LockKeyhole,
  Mic,
  Network,
  Pin,
  PinOff,
  Plus,
  Printer,
  Quote,
  RotateCcw,
  Save,
  ScrollText,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import type { NotebookEntry, NoteSource } from '@/defense/campus'
import { exercises } from '@/defense/workshop'
import { saveFile } from '@/defense/report'
import { pathFor } from '../client'
import { Confirm, Empty, Field, IconButton, Segments, To, fmt, go, useViva } from '../shared'
import {
  Back,
  ClearFilter,
  Hero,
  Missing,
  Palette,
  SearchBox,
  Tabs,
  Tags,
  TagsField,
  TakeNote,
  postPath,
  tagList,
  draftId,
  tagMatch,
  useCampus,
  usePageDraft,
  type DraftNote,
} from './kit'
import { fieldbook, type PageText } from './fieldbook'

const samples = [
  [
    'opening',
    '开场一分钟',
    '试讲记录',
    'sun',
    Mic,
    '从用户的一个瞬间开始，先说理由，再带出做法。',
    '## 用户遇到了什么\n\n上一次遇到这个问题时，用户正在……\n\n## 我们做了什么\n\n- 原有办法\n- 我们的改变\n\n## 现在就能演示的一步\n\n',
  ],
  [
    'decision',
    '技术选型记录',
    '项目日志',
    'lake',
    Code2,
    '留下备选方案、取舍和一次可以重现的验证。',
    '## 这次要做的决定\n\n## 对照方案\n\n| 方案 | 优点 | 代价 |\n| --- | --- | --- |\n| A | | |\n| B | | |\n\n## 我们选了什么\n\n## 如何验证\n\n- [ ] 复现一次\n- [ ] 让队友检查',
  ],
  [
    'meeting',
    '组会纪要',
    '项目日志',
    'jade',
    Users,
    '把讨论里的分歧和下次要做的事记到一起。',
    '## 今天解决了什么\n\n## 还没谈拢的地方\n\n> 两位队员各自的说法\n\n## 下次见面前\n\n- [ ] 负责人 · 要做的事 · 截止时间\n- [ ] 需要别人帮忙的地方',
  ],
  [
    'debrief',
    '答辩复盘',
    '答辩摘记',
    'iris',
    ClipboardList,
    '从原话出发，再练一遍你理想中的回答。',
    '## 评委当时怎么问\n\n> \n\n## 我是怎么答的\n\n## 漏掉了什么\n\n## 能找回的依据\n\n## 下次换个问法再讲\n\n',
  ],
  [
    'peer',
    '同伴互评单',
    '作品观察',
    'rose',
    Highlighter,
    '先描述看见的事实，再写感受和可操作的建议。',
    '## 作品目标\n\n## 第一次使用时\n\n- 最意外的地方\n- 最容易卡住的地方\n\n## 我想追问\n\n## 如果只能改一处\n\n',
  ],
  [
    'field',
    '用户访谈',
    '需求调研',
    'sun',
    ScrollText,
    '区分观察、原话和团队想象，少做一次错误判断。',
    '## 时间与场景\n\n## 我观察到的动作\n\n## 对方的原话\n\n> \n\n## 我们的理解\n\n## 需要再次验证的猜测\n\n',
  ],
] as const
const noteTabs = [
  ['notes', '我的笔记'],
  ['notes/books', '笔记本'],
  ['notes/links', '关联视图'],
  ['notes/templates', '模板库'],
  ['notes/drafts', '草稿箱'],
  ['notes/trash', '回收站'],
] as const
function WriterLink() {
  return (
    <a className="btn primary" href="#/notes/new">
      <Plus size={17} />
      写笔记
    </a>
  )
}
function TemplateCards({ limited = false }: { limited?: boolean }) {
  return (
    <div className="wb-grid">
      {samples
        .slice(0, limited ? 3 : samples.length)
        .map(([id, title, book, color, Icon, desc]) => (
          <a key={id} className={'wb-template wb-lift ink-' + color} href={'#/notes/new/' + id}>
            <div className="row apart">
              <div className="wb-square">
                <Icon size={22} />
              </div>
              <small>{book}</small>
            </div>
            <h3>{title}</h3>
            <p>{desc}</p>
            <span className="link">
              使用模板 <ArrowRight size={15} />
            </span>
          </a>
        ))}
    </div>
  )
}
function MarkdownPage({ body }: { body: string }) {
  return (
    <div className="wb-prose">
      <Markdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        allowedElements={[
          'p',
          'h1',
          'h2',
          'h3',
          'h4',
          'h5',
          'h6',
          'strong',
          'em',
          'br',
          'hr',
          'del',
          'code',
          'pre',
          'blockquote',
          'ul',
          'ol',
          'li',
          'table',
          'thead',
          'tbody',
          'th',
          'td',
          'tr',
          'input',
        ]}
        unwrapDisallowed
      >
        {body}
      </Markdown>
    </div>
  )
}
function sourceOf(s: ReturnType<typeof useViva>['state'], ref?: NoteSource) {
  if (!ref) return
  if (ref.type === 'note') {
    const n = s.campus.notes.find((x) => x.id === ref.note && !x.trash)
    return n && { title: n.title, path: 'notes/' + n.id }
  }
  if (ref.type === 'project') {
    const project = s.projects.find((p) => p.id === ref.project)
    return (
      project && {
        path: pathFor(project.id, ref.tab, ref.item),
        title:
          project.title +
          ' · ' +
          {
            overview: '评审台',
            files: '项目材料',
            graph: '证据图谱',
            report: '复盘报告',
            room: '答辩厅',
            tasks: '团队整改',
          }[ref.tab],
      }
    )
  }
  if (ref.type === 'post') {
    const p = s.posts.find((p) => p.id === ref.post)
    return p && { title: p.title, path: postPath(p) }
  }
  const q = exercises.find((q) => q.id === ref.question)
  return q && { title: q.question, path: 'practice/' + q.id }
}
function Reference({ source }: { source: NoteSource }) {
  const { state } = useViva()
  const ref = sourceOf(state, source)
  return ref ? (
    <a className="wb-note-reference" href={'#/' + ref.path}>
      <Link2 size={16} />
      <span>{ref.title}</span>
      <ChevronRight size={14} />
    </a>
  ) : (
    <small>原始来源已不可访问。</small>
  )
}
function useNoteCommands(n: NotebookEntry) {
  const { act, show, busy, notify } = useCampus()
  async function doIt(action: 'trash' | 'erase' | 'restore' | 'pin') {
    const s = await act({ kind: 'organize', action, id: n.id, stamp: n.stamp })
    if (s) {
      notify(
        {
          trash: '已移入回收站',
          erase: '已永久删除',
          restore: '笔记已恢复',
          pin: n.pinned ? '已取消置顶' : '已置顶',
        }[action],
      )
      if (action === 'trash') go('notes')
    }
    return s
  }
  const pin = (
    <IconButton
      icon={n.pinned ? PinOff : Pin}
      label={n.pinned ? '取消置顶' : '置顶笔记'}
      disabled={busy}
      onClick={() => doIt('pin')}
    />
  )
  const trash = (
    <IconButton
      icon={Trash2}
      label={n.trash ? '永久删除' : '移入回收站'}
      disabled={busy}
      onClick={() =>
        show(
          <Confirm
            title={n.trash ? '永久删除这篇笔记？' : '移到回收站？'}
            yes={n.trash ? '永久删除' : '移入回收站'}
            danger
            perform={() => doIt(n.trash ? 'erase' : 'trash')}
          >
            {n.title}　{n.trash ? '永久删除后无法恢复。' : '可以从回收站恢复。'}
          </Confirm>,
        )
      }
    />
  )
  return {
    pin,
    trash,
    restore: (
      <button className="btn small" disabled={busy} onClick={() => doIt('restore')}>
        <RotateCcw size={14} />
        恢复
      </button>
    ),
  }
}
function NoteCard({ n, select }: { n: NotebookEntry; select?: (label: string) => void }) {
  const { pin, trash, restore } = useNoteCommands(n)
  const content = (
    <>
      <h3>{n.title}</h3>
      <p>{n.body.replace(/[#*>|`_-]/g, ' ')}</p>
    </>
  )
  return (
    <article className={'card wb-note ink-' + n.color}>
      <div className="row apart">
        <span className="wb-book-name">
          <BookMarked size={16} />
          {n.book}
        </span>
        {n.trash ? (
          <div className="row">
            {restore}
            {trash}
          </div>
        ) : (
          <div className={'row ' + (n.pinned ? 'wb-pin' : '')}>{pin}</div>
        )}
      </div>
      {n.trash ? <div>{content}</div> : <a href={'#/notes/' + n.id}>{content}</a>}
      <Tags items={n.tags} select={select} />
      <div className="row apart wrap">
        <small>
          {fmt(n.stamp)} · {n.body.length} 字
        </small>
        {!n.trash && (
          <a className="link" href={'#/notes/edit/' + n.id}>
            <FilePenLine size={14} />
            编辑
          </a>
        )}
      </div>
    </article>
  )
}
function Reader({ n }: { n: NotebookEntry }) {
  const { state } = useViva()
  const { pin, trash } = useNoteCommands(n)
  const related = state.campus.notes
    .filter(
      (x) =>
        !x.trash && x.id !== n.id && (x.book === n.book || x.tags.some((t) => n.tags.includes(t))),
    )
    .slice(0, 6)
  return (
    <div className="wb-space wb-reader">
      <div className="row apart wrap wb-no-print">
        <Back to="notes">我的笔记</Back>
        <div className="row wrap">
          {pin}
          {trash}
          <IconButton label="打印或导出 PDF" icon={Printer} onClick={() => window.print()} />
          <button
            className="btn small"
            onClick={() => saveFile(n.title + '.md', '# ' + n.title + '\n\n' + n.body)}
          >
            <Download size={15} />
            Markdown
          </button>
          <a className="btn primary small" href={'#/notes/edit/' + n.id}>
            <FilePenLine size={14} />
            编辑笔记
          </a>
        </div>
      </div>
      <div className="wb-columns">
        <article className={'card wb-panel wb-paper ink-' + n.color}>
          <div className="wb-kicker">
            <i />
            {n.book}
          </div>
          <h1>{n.title}</h1>
          <div className="row wrap">
            <small>{fmt(n.stamp, true)} 更新</small>
            <small>{n.body.length} 字</small>
            <small className="row">
              <LockKeyhole size={13} />
              仅自己可见
            </small>
          </div>
          <Tags items={n.tags} />
          <hr />
          <MarkdownPage body={n.body} />
        </article>
        <aside className="stack wb-sticky wb-no-print">
          {n.source && (
            <div className="card wb-panel stack">
              <h3>回到来源</h3>
              <Reference source={n.source} />
            </div>
          )}
          <div className="card wb-panel stack">
            <h3>相近笔记</h3>
            {related.length ? (
              related.map((x) => (
                <a className="wb-related" key={x.id} href={'#/notes/' + x.id}>
                  {x.title}
                  <small>{x.book}</small>
                </a>
              ))
            ) : (
              <p className="hint">同一本或使用共同标签的其他笔记会出现在这里。</p>
            )}
            <To path="notes/links">探索关联视图</To>
          </div>
          <div className="card wb-panel stack">
            <h3>从笔记到答辩</h3>
            <p className="hint">试着合上笔记，重新讲一次你刚记下的要点。</p>
            <To path={'notes/recall/' + n.id} bold>
              开始回想
            </To>
          </div>
        </aside>
      </div>
    </div>
  )
}
function Recall({ n }: { n: NotebookEntry }) {
  const [answer, write] = useState('')
  const [show, reveal] = useState(false)
  return (
    <div className="wb-space">
      <Back to={'notes/' + n.id}>返回原文</Back>
      <Hero
        motif="mic"
        title={n.title}
        label="合上笔记 · 主动回想"
        desc="从最重要的一句话讲起。想想有哪些依据，再写下一个还想追问的地方。"
      />
      <div className="wb-two">
        <section className="card wb-panel stack">
          <Field label="我记得的要点">
            <textarea
              rows={10}
              maxLength={4000}
              value={answer}
              onChange={(e) => write(e.target.value)}
              placeholder="写出你记得的内容，完成后再展开对照。"
            />
          </Field>
          <div className="row wrap">
            <button className="btn primary" onClick={() => reveal(!show)}>
              {show ? '收起原文' : '对照原文'}
            </button>
            {answer.trim() && (
              <TakeNote
                title={'回想 · ' + n.title}
                body={'## 我的回想\n\n' + answer + '\n\n## 对照后要补充的内容\n\n'}
                source={{ type: 'note', note: n.id }}
                book={n.book}
                tags={n.tags}
                label="整理为新笔记"
              />
            )}
          </div>
        </section>
        <section className="card wb-panel stack">
          {show ? (
            <MarkdownPage body={n.body} />
          ) : (
            <Empty
              icon={BookOpen}
              title="原文已合上"
              desc="对照之前，先试试能否讲给完全不了解项目的人听。"
            />
          )}
        </section>
      </div>
    </div>
  )
}
const tools = [
  [Heading2, '小标题', '\n## ', '', '小标题'],
  [Bold, '加粗', '**', '**', '重点'],
  [Quote, '引用', '\n> ', '', '原话'],
  [List, '列表', '\n- ', '', '一条内容'],
  [ListChecks, '待办', '\n- [ ] ', '', '待确认'],
  [Code2, '代码块', '\n```\n', '\n```\n', '内容'],
] as const
function Editor({ n, seed, recover }: { n?: NotebookEntry; seed?: string; recover?: string }) {
  const { state, act, busy, notify } = useCampus()
  const sample = samples.find((x) => x[0] === seed)
  const [mode, choose] = useState<'write' | 'split' | 'preview'>('write')
  const box = useRef<HTMLTextAreaElement>(null)
  const base: DraftNote & { stamp?: number } = {
    title: n?.title ?? sample?.[1] ?? '',
    book: n?.book ?? sample?.[2] ?? '随手记',
    body: n?.body ?? sample?.[6] ?? '',
    color: n?.color ?? sample?.[3] ?? 'jade',
    tags: n?.tags.join(' ') ?? '',
    source: n?.source,
    stamp: n?.stamp,
  }
  const { draft, save, hint, clear, reset } = usePageDraft(
    n || recover ? 'note-edit:' + (n?.id ?? recover) : 'note-draft:' + (seed ?? 'blank'),
    base,
  )
  const { book, title, body, source, tags, color } = draft
  const changed = !!n && n.stamp !== draft.stamp
  const names = [
    ...new Set([
      '随手记',
      '答辩摘记',
      '作品观察',
      '项目日志',
      ...state.campus.notes.filter((x) => !x.trash).map((x) => x.book),
    ]),
  ]
  const format = (start: string, end: string, placeholder: string) => {
    const t = box.current
    if (!t) return
    const from = t.selectionStart
    const selection = body.slice(from, t.selectionEnd) || placeholder
    const text = body.slice(0, from) + start + selection + end + body.slice(t.selectionEnd)
    if (text.length > 12000) return notify('这篇笔记已经达到字数上限。', true)
    save({ body: text })
    requestAnimationFrame(() => {
      t.focus()
      t.setSelectionRange(from + start.length, from + start.length + selection.length)
    })
  }
  return (
    <form
      className="wb-space"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!body.trim() || !title.trim() || !book.trim()) {
          choose('write')
          return notify('请填写标题、笔记本和正文。', true)
        }
        const s = await act({
          kind: 'note',
          id: changed ? undefined : n?.id,
          stamp: changed || recover ? undefined : draft.stamp,
          title,
          body,
          book,
          tags: tagList(tags),
          color,
          source,
        })
        if (s?.savedId) {
          clear()
          go('notes/' + s.savedId)
          notify('已保存到「' + book + '」')
        }
      }}
    >
      <div className="row apart wrap">
        <Back to={n ? 'notes/' + n.id : 'notes'}>{n ? '返回阅读' : '我的笔记'}</Back>
        <div className="row wrap">
          <small>{hint}</small>
          <button className="btn primary" disabled={busy}>
            <Save size={16} />
            {changed || recover ? '另存为新笔记' : '保存笔记'}
          </button>
        </div>
      </div>
      {(changed || recover) && (
        <div className="callout amber">
          {changed
            ? '原笔记已经更新。本次会保留原文，将草稿另存一份。'
            : '原笔记已移除，可以把这份草稿恢复成新笔记。'}
        </div>
      )}
      <div className="wb-columns wb-edit">
        <div className={'card wb-panel wb-sheet wb-paper ink-' + color}>
          <div className="row wrap apart">
            <div className="wb-kicker">
              <i />
              {n ? '编辑笔记' : '新建笔记'}
            </div>
            <Segments
              label="阅读模式"
              value={mode}
              choose={choose}
              items={[
                ['write', '编辑'],
                ['split', '对照'],
                ['preview', '预览'],
              ]}
            />
          </div>
          <textarea
            rows={2}
            className="wb-title-input"
            maxLength={80}
            placeholder="起一个容易找回的标题"
            value={title}
            aria-label="笔记标题"
            onChange={(e) => save({ title: e.target.value.replace(/[\r\n]+/g, ' ') })}
          />
          {mode !== 'preview' && (
            <div className="row wrap wb-tools">
              {tools.map(([Icon, label, left, right, seed]) => (
                <IconButton
                  type="button"
                  key={label}
                  label={label}
                  icon={Icon}
                  onClick={() => format(left, right, seed)}
                />
              ))}
              <small>Markdown</small>
            </div>
          )}
          <div className={mode === 'split' ? 'wb-two wb-edit-split' : 'stack'}>
            {mode !== 'preview' && (
              <textarea
                ref={box}
                aria-label="笔记正文"
                className="wb-writing"
                maxLength={12000}
                rows={16}
                placeholder="写一段思考，或者从工具栏插入引用、待办、代码块…"
                value={body}
                onChange={(e) => save({ body: e.target.value })}
              />
            )}
            {mode !== 'write' && <MarkdownPage body={body || '开始写作后，这里会显示排版效果。'} />}
          </div>
          <div className="row apart wrap">
            <small className="row">
              <LockKeyhole size={13} />
              仅自己可见
            </small>
            <small>{body.length} / 12000</small>
          </div>
        </div>
        <aside className="stack">
          <div className="card wb-panel stack">
            <h3>归档设置</h3>
            <Field label="笔记本" desc="直接输入可新建">
              <input
                list="wb-notebooks"
                value={book}
                required
                maxLength={24}
                onChange={(e) => save({ book: e.target.value })}
              />
            </Field>
            <datalist id="wb-notebooks">
              {names.map((x) => (
                <option key={x} value={x} />
              ))}
            </datalist>
            <TagsField value={tags} set={(tags) => save({ tags })} />
            <Palette color={color} set={(color) => save({ color })} />
            {source ? (
              <>
                <Reference source={source} />
                <button type="button" className="link" onClick={() => save({ source: undefined })}>
                  <X size={14} />
                  解除关联
                </button>
              </>
            ) : (
              <Field label="关联我的项目">
                <select
                  value=""
                  onChange={(e) =>
                    save({
                      source: e.target.value
                        ? { type: 'project', project: e.target.value, tab: 'overview' }
                        : undefined,
                    })
                  }
                >
                  <option value="">不关联</option>
                  {state.projects.map((p) => (
                    <option value={p.id} key={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </Field>
            )}
          </div>
          <div className="card wb-panel stack">
            <To path="notes/templates">查看写作模板</To>
            <button
              className="link"
              type="button"
              onClick={() => {
                if (window.confirm('放弃当前未保存的笔记修改？')) reset()
              }}
            >
              放弃草稿
            </button>
          </div>
        </aside>
      </div>
    </form>
  )
}

function SampleBook({ page }: { page?: string }) {
  const index = fieldbook.findIndex((n) => n.id === page)
  const entry = fieldbook[index]
  if (page && !entry) return <Missing path="notes/examples" label="翻阅示范笔记" />
  if (!entry)
    return (
      <div className="wb-space">
        <Back to="notes/books">返回书架</Back>
        <Hero
          motif="notebook"
          label="示范笔记本 · 只读"
          title="答辩备忘录"
          desc="从一个真实的追问开始，练习讲清技术、方案取舍和使用边界。喜欢哪种写法，可以存一份副本再修改。"
        >
          <To path={'notes/examples/' + fieldbook[0]!.id} bold>
            从第一篇开始
          </To>
          <To path="notes/links/examples">查看关联</To>
        </Hero>
        <div className="wb-grid">
          {fieldbook.map((n, i) => (
            <a
              key={n.id}
              className={'card wb-template wb-lift ink-' + n.color}
              href={'#/notes/examples/' + n.id}
            >
              <div className="row apart">
                <span className="wb-square">{String(i + 1).padStart(2, '0')}</span>
                <small>{n.caption}</small>
              </div>
              <h3>{n.title}</h3>
              <p>{plain(n.body).slice(0, 60)}…</p>
              <span className="link">
                打开笔记 <ArrowRight size={15} />
              </span>
            </a>
          ))}
        </div>
      </div>
    )
  const next = fieldbook[index + 1]
  return (
    <div className="wb-space wb-reader">
      <div className="row apart wrap wb-no-print">
        <Back to="notes/examples">答辩备忘录</Back>
        <div className="row wrap">
          <small>
            示范笔记 · {index + 1} / {fieldbook.length}
          </small>
          <TakeNote
            source={entry.source}
            title={entry.title}
            body={entry.body}
            tags={entry.tags}
            book={entry.book}
            label="存为我的副本"
          />
        </div>
      </div>
      <div className="wb-columns">
        <article className={'card wb-panel wb-paper ink-' + entry.color}>
          <div className="wb-kicker">
            <i />
            {entry.caption}
          </div>
          <h1>{entry.title}</h1>
          <Tags items={entry.tags} />
          <hr />
          <MarkdownPage body={entry.body} />
          <hr />
          <div className="row apart wrap wb-no-print">
            <To path={'notes/links/' + entry.id}>查看关联</To>
            <To path={next ? 'notes/examples/' + next.id : 'notes/examples'} bold>
              {next ? '下一篇 · ' + next.title : '返回目录'}
            </To>
          </div>
        </article>
        <aside className="stack wb-sticky wb-no-print">
          <div className="card wb-panel stack">
            <h3>回到来源</h3>
            <Reference source={entry.source} />
          </div>
          <div className="card wb-panel stack">
            <h3>本册目录</h3>
            {fieldbook.map((n, i) => (
              <a
                key={n.id}
                className="wb-related"
                aria-current={entry.id === n.id ? 'page' : undefined}
                href={'#/notes/examples/' + n.id}
              >
                {n.title}
                <small>{String(i + 1).padStart(2, '0')}</small>
              </a>
            ))}
          </div>
        </aside>
      </div>
    </div>
  )
}
function plain(body: string) {
  return body
    .replace(/^#+[^\n]*\n+/gm, '')
    .replace(/[>_*`|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}
function readDrafts(actor: string) {
  const prefix = draftId(actor, 'note-')
  const drafts: { key: string; edit: boolean; id: string; note: DraftNote }[] = []
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (!key.startsWith(prefix)) continue
      const m = /^(draft|edit):([\w-]{1,80})$/.exec(key.slice(prefix.length))
      if (!m) continue
      try {
        const note = JSON.parse(sessionStorage.getItem(key) ?? 'null') as DraftNote | null
        if (note && typeof note.title === 'string' && typeof note.body === 'string') {
          drafts.push({ key, edit: m[1] === 'edit', id: m[2]!, note })
        }
      } catch {}
    }
  } catch {}
  return drafts
}
function DraftShelf() {
  const { state, notify } = useViva()
  const [drafts, list] = useState(() => readDrafts(state.actor.id))
  if (!drafts.length)
    return (
      <Empty
        icon={FilePenLine}
        title="暂时没有草稿"
        desc="编辑中途切换到其他页面，可以从这里接着写。"
      >
        <WriterLink />
      </Empty>
    )
  return (
    <div className="wb-grid">
      {drafts.map(({ key, edit, id, note }) => {
        const original = edit && state.campus.notes.find((x) => x.id === id && !x.trash)
        const path = original
          ? 'edit/' + id
          : edit
            ? 'recover/' + id
            : id === 'blank'
              ? 'new'
              : 'new/' + id
        return (
          <article key={key} className={'card wb-note ink-' + note.color}>
            <div className="row apart">
              <span className="wb-book-name">
                <BookMarked size={16} />
                {note.book || '未分类'}
              </span>
              <small>{edit ? (original ? '编辑中的笔记' : '原笔记已移除') : '新笔记'}</small>
            </div>
            <a href={'#/notes/' + path}>
              <h3>{note.title || '无标题草稿'}</h3>
              <p>{plain(note.body) || '尚未填写正文'}</p>
            </a>
            <div className="row apart wrap">
              <button
                type="button"
                className="link"
                onClick={() => {
                  if (!window.confirm('确定丢弃这份未保存的草稿？')) return
                  try {
                    sessionStorage.removeItem(key)
                    list(drafts.filter((d) => d.key !== key))
                  } catch {
                    notify('未能删除草稿，请检查站点存储设置。', true)
                  }
                }}
              >
                丢弃
              </button>
              <To path={'notes/' + path}>{edit && !original ? '恢复为新笔记' : '继续编辑'}</To>
            </div>
          </article>
        )
      })}
    </div>
  )
}
function LinksView({ notes, anchor }: { notes: NotebookEntry[]; anchor?: string }) {
  const [mode, choose] = useState<'mine' | 'sample'>(() =>
    anchor || !notes.length ? 'sample' : 'mine',
  )
  const sample = mode === 'sample'
  return (
    <div className="stack">
      <div className="row apart wrap">
        <Segments
          value={mode}
          choose={choose}
          label="关联来源"
          items={[
            ['mine', '我的笔记'],
            ['sample', '示范笔记本'],
          ]}
        />
        <small>
          {sample ? '只读示范 · 不计入个人记录' : '根据标签、出处、引用和笔记本自动关联'}
        </small>
      </div>
      <Constellation
        key={mode}
        notes={sample ? fieldbook : notes}
        sample={sample}
        anchorId={anchor}
      />
    </div>
  )
}

function noteLinks(n: PageText, notes: PageText[]) {
  return notes
    .filter((x) => x.id !== n.id)
    .map((x) => {
      const shared = x.tags.filter((t) => n.tags.includes(t))
      const linked =
        (x.source?.type === 'note' && x.source.note === n.id) ||
        (n.source?.type === 'note' && n.source.note === x.id)
      const same =
        x.source?.type === 'project' &&
        n.source?.type === 'project' &&
        x.source.project === n.source.project
      return {
        note: x,
        weight:
          Number(linked) * 10 + shared.length * 2 + Number(same) * 3 + Number(x.book === n.book),
        label: linked ? '互相关联' : same ? '同一项目' : shared[0] ? '# ' + shared[0] : '同一本',
      }
    })
    .filter((x) => x.weight)
    .sort((a, b) => b.weight - a.weight)
}
function Constellation({
  notes,
  sample,
  anchorId,
}: {
  notes: PageText[]
  sample: boolean
  anchorId?: string
}) {
  const [anchor, set] = useState(anchorId ?? '')
  const prefix = sample ? 'notes/examples/' : 'notes/'
  const focus = notes.find((n) => n.id === anchor) ?? notes[0]
  if (!focus)
    return (
      <Empty
        icon={Network}
        title="让笔记慢慢连起来"
        desc="同一笔记本、共同标签、互相引用或同一项目都能建立联系。"
      >
        <WriterLink />
      </Empty>
    )
  const related = noteLinks(focus, notes)
  const visible = related.slice(0, 8)
  return (
    <div className="wb-columns">
      <section className="card wb-panel stack">
        <div className="row apart wrap">
          <h2>笔记关联</h2>
          <small>点一篇相邻笔记，查看它的联系</small>
        </div>
        <div className="wb-constellation">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {visible.map(({ note }, i) => {
              const a = (2 * Math.PI * i) / visible.length - Math.PI / 2
              return (
                <path
                  key={note.id}
                  d={`M50 50Q${50 + Math.cos(a + 0.38) * 21} ${50 + Math.sin(a + 0.38) * 21} ${50 + Math.cos(a) * 35} ${50 + Math.sin(a) * 36}`}
                  fill="none"
                  stroke="#a2cbbf"
                  strokeWidth="1.8"
                  vectorEffect="non-scaling-stroke"
                />
              )
            })}
          </svg>
          <a className="wb-node wb-center-node" href={'#/' + prefix + focus.id}>
            <small>打开笔记</small>
            <strong>{focus.title}</strong>
          </a>
          {visible.map(({ note, label }, i) => {
            const a = (2 * Math.PI * i) / visible.length - Math.PI / 2
            return (
              <button
                className={'wb-node ink-' + note.color}
                key={note.id}
                style={{ left: 50 + Math.cos(a) * 35 + '%', top: 50 + Math.sin(a) * 36 + '%' }}
                onClick={() => set(note.id)}
              >
                <small>{label}</small>
                <strong>{note.title}</strong>
              </button>
            )
          })}
        </div>
        {!related.length && (
          <p className="hint">还没有相邻笔记。可以通过项目、标签和笔记本建立联系。</p>
        )}
      </section>
      <aside className="card wb-panel stack">
        <Field label="中心笔记">
          <select value={focus.id} onChange={(e) => set(e.target.value)}>
            {notes.map((n) => (
              <option value={n.id} key={n.id}>
                {n.title}
              </option>
            ))}
          </select>
        </Field>
        <Tags items={focus.tags} />
        <p className="wb-excerpt">{plain(focus.body)}</p>
        <To path={prefix + focus.id}>查看原文</To>
        <hr />
        <h3>全部关联 · {related.length}</h3>
        {related.map(({ note, label }) => (
          <a className="wb-related" key={note.id} href={'#/' + prefix + note.id}>
            {note.title}
            <small>{label}</small>
          </a>
        ))}
      </aside>
    </div>
  )
}
function Shelf({ notes }: { notes: NotebookEntry[] }) {
  const [book, open] = useState('')
  const books = [...new Set(notes.map((x) => x.book))]
  if (book && books.includes(book))
    return (
      <>
        <div className="row apart">
          <h2>{book}</h2>
          <button className="link" onClick={() => open('')}>
            返回书架
          </button>
        </div>
        <div className="wb-grid">
          {notes
            .filter((n) => n.book === book)
            .map((n) => (
              <NoteCard key={n.id} n={n} />
            ))}
        </div>
      </>
    )
  return (
    <div className="wb-grid wb-shelf">
      <a className="wb-volume ink-sun" href="#/notes/examples">
        <span className="wb-binding">
          <BookOpen size={26} />
          <strong>答辩备忘录</strong>
          <small>{fieldbook.length} 篇</small>
        </span>
        <span className="wb-index">
          <b>示范笔记本 · 只读</b>
          {fieldbook.slice(0, 3).map((n) => (
            <small className="clip" key={n.id}>
              {n.title}
            </small>
          ))}
          <span>
            翻阅示范 <ArrowRight size={15} />
          </span>
        </span>
      </a>
      {!books.length && (
        <a className="wb-volume ink-jade" href="#/notes/new">
          <span className="wb-binding">
            <Plus size={26} />
            <strong>我的第一本</strong>
          </span>
          <span className="wb-index">
            <b>新建笔记本</b>
            <small>写第一篇时给笔记本起个名字，之后就会在这里看到它。</small>
            <span>
              开始写 <ArrowRight size={15} />
            </span>
          </span>
        </a>
      )}
      {books.map((name) => {
        const group = notes.filter((n) => n.book === name)
        return (
          <button
            key={name}
            type="button"
            className={'wb-volume ink-' + group[0]!.color}
            onClick={() => open(name)}
          >
            <span className="wb-binding">
              <BookOpen size={26} />
              <strong>{name}</strong>
              <small>{group.length} 篇</small>
            </span>
            <span className="wb-index">
              <b>{name}</b>
              {group.slice(0, 3).map((n) => (
                <small className="clip" key={n.id}>
                  {n.title}
                </small>
              ))}
              <span>
                翻阅笔记本 <ArrowRight size={15} />
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
export function Notes() {
  const {
    state,
    route: { item, detail },
  } = useViva()
  const [q, find] = useState('')
  const [sort, order] = useState<'latest' | 'pinned' | 'source'>('latest')
  const notes = state.campus.notes.filter((n) => !n.trash)
  if (item === 'examples') return <SampleBook page={detail} />
  if (item === 'recover' && detail) return <Editor recover={detail} />
  if (item === 'edit' || item === 'new' || item === 'recall') {
    const n = notes.find((n) => n.id === detail)
    if (item !== 'new' && !n) return <Missing path="notes" label="返回笔记" />
    if (item === 'recall' && n) return <Recall key={n.id} n={n} />
    return (
      <Editor
        key={state.actor.id + item + detail}
        n={item === 'edit' ? n : undefined}
        seed={detail}
      />
    )
  }
  if (item && !['templates', 'trash', 'links', 'books', 'drafts'].includes(item)) {
    const n = notes.find((n) => n.id === item)
    return n ? <Reader key={n.id} n={n} /> : <Missing path="notes" label="返回笔记" />
  }
  const list = (item === 'trash' ? state.campus.notes.filter((x) => x.trash) : notes).filter(
    (x) =>
      tagMatch(q, [x.book, x.title, x.body, ...x.tags].join(' ')) &&
      (item === 'trash' || sort === 'latest' || (sort === 'pinned' ? x.pinned : x.source)),
  )
  const template = item === 'templates',
    trash = item === 'trash'
  const tags = [...new Set(notes.flatMap((n) => n.tags))].slice(0, 12)
  return (
    <div className="wb-space">
      <Hero
        motif="notebook"
        label="私人笔记"
        title={
          item === 'drafts'
            ? '继续上次的写作'
            : template
              ? '从一个好问题开始'
              : trash
                ? '回收站'
                : item === 'books'
                  ? '我的书架'
                  : item === 'links'
                    ? '想法之间的联系'
                    : '把想法留在这里'
        }
        desc={
          item === 'drafts'
            ? '未保存的修改只保留在当前标签页，关闭标签页或退出账号前请保存。'
            : template
              ? '挑一种写法，带着提示开始写。'
              : trash
                ? '移除的笔记可以恢复。确认永久删除后无法找回。'
                : '从项目材料、评委追问和同学作品摘记，随时回到当时的出处。'
        }
      >
        <WriterLink />
        {!template && <To path="notes/templates">选一个模板</To>}
        <To path="notes/examples">翻阅示范笔记</To>
      </Hero>
      <Tabs
        label="笔记分区"
        links={noteTabs}
        current={item ? 'notes/' + item : 'notes'}
        action={
          <small className="row">
            <LockKeyhole size={14} />
            仅自己可见 · {notes.length} 篇
          </small>
        }
      />
      {template ? (
        <TemplateCards />
      ) : item === 'links' ? (
        <LinksView notes={notes} anchor={detail} />
      ) : item === 'drafts' ? (
        <DraftShelf />
      ) : item === 'books' ? (
        <Shelf notes={notes} />
      ) : (
        <>
          <div className="wb-feed-bar">
            <SearchBox value={q} set={find} placeholder="查找标题、正文、笔记本或标签" />
            {!trash && (
              <Segments
                value={sort}
                choose={order}
                items={[
                  ['latest', '全部'],
                  ['pinned', '置顶'],
                  ['source', '有来源'],
                ]}
                label="筛选笔记"
              />
            )}
          </div>
          {!trash && !!tags.length && <Tags items={tags} select={find} />}
          {list.length ? (
            <div className="wb-grid">
              {list.map((n) => (
                <NoteCard key={n.id} n={n} select={find} />
              ))}
            </div>
          ) : trash || notes.length || q ? (
            <Empty icon={FileText} title={q || !trash ? '没有符合条件的笔记' : '回收站是空的'}>
              {q && <ClearFilter onClick={() => find('')}>清除筛选</ClearFilter>}
            </Empty>
          ) : (
            <>
              <div className="section-head">
                <h2>第一篇想记什么？</h2>
                <To path="notes/templates">全部模板</To>
              </div>
              <TemplateCards limited />
              <div className="wb-two">
                <a className="wb-compact wb-panel card" href="#/practice">
                  <Mic size={22} />
                  <div>
                    <strong>从一道追问开始</strong>
                    <small>试答后，把回答和复盘写在一起。</small>
                  </div>
                  <ChevronRight size={16} />
                </a>
                <a className="wb-compact wb-panel card" href="#/works">
                  <Boxes size={22} />
                  <div>
                    <strong>收集作品灵感</strong>
                    <small>带着来源，记下可以借鉴的细节。</small>
                  </div>
                  <ChevronRight size={16} />
                </a>
              </div>
            </>
          )}
        </>
      )}
    </div>
  )
}
