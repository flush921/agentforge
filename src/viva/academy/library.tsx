import { useState } from 'react'
import { deckArt } from '@/defense/academy/deck-art'
import {
  Download,
  ArrowUpRight,
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  BookOpen,
  FolderOpen,
  Bookmark,
  SquareCheck,
  Layers,
  Workflow,
  FileQuestion,
  Mic2,
  TriangleAlert,
  Presentation,
  LibraryBig,
  ChevronLeft,
} from 'lucide-react'
import { library, resource, shelves, type Publication } from '@/defense/academy/library'
import { Empty, go, useViva } from '../shared'
import { SearchBox, tagMatch } from '../campus/kit'
import { Mark, Meter, type School } from './common'
import { chime } from '../glass-audio'
import './library.css'

const glyphs = [
  Presentation,
  Layers,
  FileQuestion,
  TriangleAlert,
  Mic2,
  Workflow,
  SquareCheck,
  BookOpen,
  Bookmark,
]
const tones = ['jade', 'blue', 'violet', 'coral', 'amber', 'ink', 'jade', 'blue', 'coral']
const categories = [...shelves, '已收藏']
function Motif({ id, cover = false }: { id: string; cover?: boolean }) {
  return (
    <svg aria-hidden="true" className="ac-motif" viewBox="0 0 400 400">
      {deckArt(id, cover).forms.map(([x, y, w, h, color, geo], i) =>
        geo === 'ellipse' ? (
          <ellipse key={i} cx={x + w / 2} cy={y + h / 2} rx={w / 2} ry={h / 2} fill={'#' + color} />
        ) : (
          <rect
            key={i}
            x={x}
            y={y}
            width={w}
            height={h}
            rx={geo === 'roundRect' ? Math.min(w, h) * 0.17 : 0}
            fill={'#' + color}
          />
        ),
      )}
    </svg>
  )
}
const tone = (f: Publication, i: number) =>
  i === 0 ? ['jade', 'blue', 'coral', 'violet'][Number(f.id.split('-')[1]) - 1] : tones[i]
export function Library({ s, doc, shelf }: { s: School; doc?: string; shelf?: string }) {
  const [q, search] = useState('')
  const active = Number(shelf ?? 0)
  const label = categories[active] ?? categories[0]
  const subset = library.filter((f) =>
    label === '已收藏' ? s.data.bookmarks.includes(f.id) : f.category === label,
  )
  const list = q.trim()
    ? library.filter((f) =>
        tagMatch(q.trim(), [f.title, f.intro, f.category, ...f.pages.flat()].join(' ')),
      )
    : subset
  const f = resource(doc)
  if (doc)
    return f ? (
      <PublicationView f={f} s={s} />
    ) : (
      <Empty title="没有这份材料">
        <a href="#/academy/library">返回资源库</a>
      </Empty>
    )
  return (
    <div className="ac-library">
      <aside className="ac-shelves">
        <div>
          <LibraryBig size={19} />
          <strong>馆藏目录</strong>
        </div>
        {categories.map((cat, i) => {
          const Icon = glyphs[i]!
          return (
            <a
              key={cat}
              href={'#/academy/library/' + i}
              aria-current={cat === label ? 'page' : undefined}
              onClick={() => search('')}
            >
              <Icon size={17} />
              {cat}
              <small>
                {
                  library.filter((x) =>
                    cat === '已收藏' ? s.data.bookmarks.includes(x.id) : x.category === cat,
                  ).length
                }
              </small>
            </a>
          )
        })}
      </aside>
      <section>
        <div className="ac-row">
          <h2>
            <FolderOpen size={23} /> {q ? '搜索结果' : label} <small>{list.length} 份</small>
          </h2>
          <SearchBox value={q} set={search} placeholder="在全部资源中搜索" />
        </div>
        <div className="ac-files">
          {list.map((f) => {
            const i = shelves.indexOf(f.category),
              Icon = glyphs[i]!
            return (
              <article key={f.id} className={'ac-file tone-' + tone(f, i)}>
                <a href={'#/academy/read/' + f.id}>
                  <div className="ac-paper">
                    <div>
                      <Icon size={24} strokeWidth={1.6} />
                      <span>{i === 0 ? 'PPTX' : f.category}</span>
                    </div>
                    <div
                      className={'ac-preview ac-kind-' + i}
                      style={
                        i === 0 ? { backgroundColor: '#' + deckArt(f.id, true).ink } : undefined
                      }
                    >
                      {i === 5 ? (
                        <>
                          <i />
                          <b />
                          <i />
                          <b />
                          <i />
                        </>
                      ) : i === 0 ? (
                        <>
                          <strong aria-hidden="true">{f.title}</strong>
                          <i />
                          <i />
                          <Motif id={f.id} cover />
                        </>
                      ) : (
                        <>
                          <i />
                          <i />
                          <i />
                        </>
                      )}
                    </div>
                  </div>
                  <h3>{f.title}</h3>
                  <p>{f.intro}</p>
                </a>
                <footer>
                  <Mark s={s} id={f.id} />
                  <a className="link" href={'#/academy/read/' + f.id}>
                    打开
                    <ChevronRight size={14} />
                  </a>
                </footer>
              </article>
            )
          })}
        </div>
        {!list.length && (
          <Empty
            title={q ? '没有匹配的内容' : '还没有收藏资源'}
            desc={q ? '试试“演示”“失败”或“技术”。' : '点击资源下方的收藏，把它放进这里。'}
          >
            <button
              className="link"
              onClick={() => {
                search('')
                go('academy/library')
              }}
            >
              回到模板库
            </button>
          </Empty>
        )}
      </section>
    </div>
  )
}
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 30000)
}
function PublicationView({ f, s }: { f: Publication; s: School }) {
  const { notify } = useViva()
  const [page, show] = useState(0)
  const template = f.category === 'PPT 模板',
    diagram = f.category === '架构图例',
    check = f.category === '备赛清单'
  const checked = s.data.lists[f.id] ?? []
  const n = shelves.indexOf(f.category)
  const here = f.pages[page]!
  const [making, busy] = useState(false)
  async function exportItem() {
    busy(true)
    try {
      if (template) {
        const { makeSlides } = await import('@/defense/academy/pptx')
        download(
          new Blob([makeSlides(f)], {
            type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          }),
          '问辩 · ' + f.title + '.pptx',
        )
      } else {
        const content = [
          '# ' + f.title,
          f.intro,
          ...f.pages.map(([title, copy], i) =>
            check
              ? '- [' + (checked.includes(i) ? 'x' : ' ') + '] ' + copy
              : '## ' + title + '\n\n' + copy,
          ),
        ]
        download(
          new Blob([content.join('\n\n')], { type: 'text/markdown;charset=utf-8' }),
          '问辩 · ' + f.title + '.md',
        )
      }
    } catch {
      notify('文件生成失败，请重新尝试。', true)
    } finally {
      busy(false)
    }
  }
  function pick(i: number) {
    chime('step', i / f.pages.length)
    show(i)
  }
  return (
    <div className={'ac-resource tone-' + tone(f, n)}>
      <div className="ac-row">
        <a href={'#/academy/library/' + n} className="link">
          <ArrowLeft size={15} />
          {f.category}
        </a>
        <div className="row wrap">
          <Mark s={s} id={f.id} />
          <button onClick={exportItem} disabled={making} className="btn">
            <Download size={16} />
            {template ? '下载可编辑 PPTX' : '下载 Markdown'}
          </button>
        </div>
      </div>
      <header>
        <small>问辩学院　/　{f.category}</small>
        <h2>{f.title}</h2>
        <p>{f.intro}</p>
      </header>
      {template ? (
        <>
          <div className="ac-template">
            <div className="ac-filmstrip">
              {f.pages.map(([title], i) => (
                <button key={title} aria-pressed={page === i} onClick={() => pick(i)}>
                  <span>0{i + 1}</span>
                  {title}
                </button>
              ))}
            </div>
            <div
              className="ac-template-slide"
              key={page}
              style={{ '--cover': '#' + deckArt(f.id, false).ink } as React.CSSProperties}
            >
              <span>问辩　/　{f.title}</span>
              <h3>{here[0]}</h3>
              <p>{here[1]}</p>
              <Motif id={f.id} />
              <small>
                0{page + 1} / 0{f.pages.length}
              </small>
            </div>
          </div>
          <div className="ac-row">
            <small>五页内容提纲预览 · 下载另含封面，可直接编辑</small>
            <div className="row">
              <button
                className="icon-btn"
                aria-label="上一页"
                disabled={!page}
                onClick={() => pick(page - 1)}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                className="icon-btn"
                aria-label="下一页"
                disabled={page === f.pages.length - 1}
                onClick={() => pick(page + 1)}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        </>
      ) : diagram ? (
        <>
          <div className="ac-pipeline">
            {f.pages.map(([title], i) => (
              <button key={i} onClick={() => pick(i)} aria-pressed={page === i}>
                <span>0{i + 1}</span>
                <strong>{title}</strong>
                <ArrowRight size={18} />
              </button>
            ))}
          </div>
          <article key={page} className="ac-node-note">
            <h3>{here[0]}</h3>
            <p>{here[1]}</p>
            <button className="link" onClick={() => pick((page + 1) % f.pages.length)}>
              {page === f.pages.length - 1 ? '从头看' : '下一步'}
              <ArrowRight size={15} />
            </button>
          </article>
        </>
      ) : check ? (
        <div className="ac-check">
          <div className="ac-row">
            <strong>
              {checked.length} / {f.pages.length} 项已确认
            </strong>
            <Meter done={checked.length} total={f.pages.length} />
          </div>
          {f.pages.map(([, copy], i) => (
            <label key={i}>
              <input
                type="checkbox"
                checked={checked.includes(i)}
                disabled={s.busy}
                onChange={() =>
                  s.act({
                    kind: 'list',
                    item: f.id,
                    done: checked.includes(i) ? checked.filter((x) => x !== i) : [...checked, i],
                  })
                }
              />
              <span>{copy}</span>
            </label>
          ))}
        </div>
      ) : (
        <div className="ac-essay">
          {f.pages.map(([title, copy], i) => (
            <article key={i}>
              <div>
                <span>0{i + 1}</span>
                <h3>{title}</h3>
              </div>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      )}
      <div className="row wrap">
        {f.link && (
          <a href={'#/' + f.link} className="btn primary">
            {f.action}
            <ArrowUpRight size={16} />
          </a>
        )}
        <a href="#/rehearse" className="link">
          带着这份准备去排练 <ArrowRight size={15} />
        </a>
      </div>
    </div>
  )
}
