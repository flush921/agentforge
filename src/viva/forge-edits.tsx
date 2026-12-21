import { useState } from 'react'
import {
  ArrowRight,
  Check,
  CheckCheck,
  CircleCheckBig,
  Copy,
  Download,
  FileText,
  Mic,
  Plus,
  Presentation,
  Speech,
  ChevronRight,
  BookOpenCheck,
} from 'lucide-react'
import { type ForgeEdit, forgeEdits } from '@/defense/forge-edits'
import { records } from '@/defense/numbers'
import { locate, judge, type Project } from '@/defense/core'
import { CopyButton, Face, useProject } from './shared'
import { pathFor } from './client'
import { Citations } from './evidence'
import { OpenLab } from './calculation'

const marks = { accuracy: FileText, cost: Speech, value: Presentation }

function RevisionCopy({ item }: { item: ForgeEdit }) {
  const caption = item.caption
  if (caption) {
    return (
      <>
        <p className="spoken-line">“{caption.line}”</p>
        <figure className="cost-caption">
          <figcaption>与固定 L4 比较</figcaption>
          <div>
            {caption.estimates.map((row) => (
              <span key={row.label}>
                <strong>{row.amount}</strong>
                {row.label}
              </span>
            ))}
          </div>
          <figcaption>{caption.note}</figcaption>
        </figure>
      </>
    )
  }
  if (item.key !== 'accuracy') return <p>{item.correction}</p>
  const bars = records.map((r) =>
    r.level === r.min ? 'diagonal' : r.allowed.includes(r.level) ? 'bonus' : 'miss',
  )
  const labels = { diagonal: '对角线', bonus: '另计命中', miss: '未命中' } as const
  return (
    <>
      <p>{item.correction}</p>
      <figure className="route-proof">
        <div aria-hidden="true">
          {bars.map((kind, i) => (
            <i key={i} className={kind} />
          ))}
        </div>
        <figcaption>
          {(['diagonal', 'bonus', 'miss'] as const).map((key) => (
            <span key={key}>
              <i className={key} />
              {labels[key]} {bars.filter((k) => k === key).length}
            </span>
          ))}
        </figcaption>
      </figure>
    </>
  )
}

function exportEdits(p: Project, items: ForgeEdit[]) {
  const text = [
    '# AgentForge · 团队整改示范',
    '本例展示如何把评审意见改写成可交付的文字。分工和复核均为示范，不代表真实成员、试用结果或对源文件的修改。',
    ...items.map((item, i) => {
      const sources = item.refs.map((r) => {
        const x = locate(p.documents, r)!
        return '- ' + x.file + ' · ' + x.label
      })
      return [
        '## ' + (i + 1) + '. ' + item.title,
        item.file + '　｜　' + item.owner + ' 修订　→　' + item.reviewer + ' 复核',
        '### 原稿摘录',
        item.before,
        '### 修订稿',
        item.correction.replaceAll('\n', '  \n'),
        '### 复核意见',
        item.review,
        '### 核对材料',
        sources.join('\n'),
      ].join('\n\n')
    }),
  ].join('\n\n')
  const url = URL.createObjectURL(
    new Blob(['\uFEFF', text], { type: 'text/markdown;charset=utf-8' }),
  )
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'AgentForge-整改示范.md'
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 3000)
}

export function CompletedEdits({
  create,
  initial,
}: {
  create: (item: ForgeEdit) => void
  initial?: string
}) {
  const p = useProject()
  const items = forgeEdits(p)
  const [at, select] = useState(() =>
    Math.max(
      0,
      items.findIndex((x) => x.key === initial),
    ),
  )
  const item = items[at]
  if (!item) return null
  const question = p.issues.find((q) => q.id === item.issue)
  return (
    <div className="completed-edits">
      <aside className="edit-index">
        <div className="edit-overview">
          <div>
            <small>AgentForge</small>
            <h3>整改已完成</h3>
          </div>
          <span className="done-medal" aria-label="已完成三项">
            <CheckCheck size={20} />
            <b>
              {items.length} / {items.length}
            </b>
          </span>
        </div>
        <div className="edit-list" role="group" aria-label="查看已完成的整改示范">
          {items.map((x, i) => {
            const Icon = marks[x.key]
            return (
              <button type="button" aria-pressed={i === at} key={x.key} onClick={() => select(i)}>
                <span className="edit-icon">
                  <Icon size={19} />
                </span>
                <span>
                  <strong>{x.title}</strong>
                  <small>
                    <CircleCheckBig size={13} /> {x.owner}提交 · {x.reviewer}复核
                  </small>
                </span>
                <ChevronRight size={16} />
              </button>
            )
          })}
        </div>
        <button className="edit-download" onClick={() => exportEdits(p, items)}>
          <Download size={16} />
          导出全部修订稿
        </button>
      </aside>
      <article className="edit-folio" aria-label="修订前后对照">
        <div className="edit-sheet" key={item.key}>
          <div className="row apart wrap">
            <h3 aria-live="polite">
              <span>0{at + 1}</span>
              {item.file}
            </h3>
            <span className="edit-signed">
              <Check size={15} /> 同伴已复核
            </span>
          </div>
          {question && (
            <a
              className="edit-question"
              href={'#/' + pathFor(p.id, 'graph', question.id)}
              title="回到这道题的证据图谱"
            >
              <Face id={question.role} size={33} />
              <p>
                <b>{judge(question.role).title}</b>
                {question.question}
              </p>
              <ChevronRight size={15} />
            </a>
          )}
          <div className="draft-pair">
            <div className="draft-before">
              <small>原稿摘录</small>
              <p>{item.before}</p>
            </div>
            <ArrowRight className="draft-arrow" size={16} />
            <div className="draft-after">
              <div className="row apart">
                <small>{item.caption ? '口播与字幕' : '修订稿'}</small>
                <CopyButton value={item.correction}>
                  <Copy size={13} />
                  复制
                </CopyButton>
              </div>
              <RevisionCopy item={item} />
            </div>
          </div>
          <div className="edit-sources">
            <Citations refs={item.refs} compact />
            {item.key !== 'value' && <OpenLab check={{ kind: item.key }} />}
          </div>
          <div className="edit-review">
            <BookOpenCheck size={18} />
            <p>
              <b>{item.reviewer}复核</b>
              {item.review}
            </p>
          </div>
        </div>
        <footer className="row apart wrap">
          <span className="hint">分工与复核为示范，不改原件、不计成绩。</span>
          <div className="row wrap">
            <button className="btn small" onClick={() => create(item)}>
              <Plus size={15} />
              以此新建任务
            </button>
            {question && (
              <a className="btn primary small" href={'#/' + pathFor(p.id, 'room', question.id)}>
                <Mic size={15} />
                练习这道题
              </a>
            )}
          </div>
        </footer>
      </article>
    </div>
  )
}
