import { useState } from 'react'
import {
  FileDown,
  Printer,
  Share2,
  ArrowUpRight,
  History,
  FilePenLine,
  ArrowRight,
  ClipboardCheck,
  Check,
  Square,
  Quote,
  MessageCircleQuestion,
} from 'lucide-react'
import { judge, resolved, verdicts, locate, type Answer } from '@/defense/core'
import { stamp } from '@/defense/document'
import { reportMarkdown, saveFile, revisionSets } from '@/defense/report'
import { pathFor } from './client'
import {
  useProject,
  useViva,
  Face,
  Status,
  Modal,
  Field,
  Segments,
  To,
  Empty,
  go,
  fmt,
} from './shared'
import { Login } from './account'
import { Citations } from './evidence'
import { tasks } from './team'
import { hasForgeEdits } from '@/defense/forge-edits'
import { SourceLink } from './project'
import { ChangeReview } from './changes'

function Publish() {
  const { show, run, busy } = useViva()
  return (
    <Modal title="分享经验到案例广场" width={530}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault()
          const fields = new FormData(e.currentTarget)
          const result = await run({
            op: 'share',
            title: String(fields.get('title')),
            description: String(fields.get('description')),
          })
          if (result) {
            show(null)
            go('community')
          }
        }}
      >
        <div className="callout amber">
          本站访客可查看下面的标题、摘要和你的昵称。原件、回答、团队记录与项目入口均不公开。再次分享会更新同一条帖子。
        </div>
        <Field label="帖子标题">
          <input
            name="title"
            placeholder="例如，我们怎样发现宣传页统计范围不对"
            maxLength={48}
            required
          />
        </Field>
        <Field label="公开经验" desc="仅填写可以对外公开的内容">
          <textarea
            name="description"
            required
            rows={7}
            maxLength={1200}
            placeholder="遇到了什么追问？团队怎么解决的？给其他选手什么建议？"
          />
        </Field>
        <label className="row">
          <input type="checkbox" required />
          已取得团队同意，内容可在本站公开。
        </label>
        <button className="btn primary" disabled={busy}>
          <Share2 size={17} />
          确认公开摘要
        </button>
      </form>
    </Modal>
  )
}

function Turn({ a, selected }: { a: Answer; selected: boolean }) {
  const p = useProject()
  const active = p.revision === a.revisionNumber && p.issues.some((q) => q.id === a.issue)
  const [proof, toggle] = useState(selected)
  const prior = p.answers
    .slice(0, p.answers.indexOf(a))
    .findLast((x) => x.issue === a.issue && x.revisionNumber === a.revisionNumber)
  return (
    <article className={'turn card padded stack ' + (selected ? 'selected' : '')}>
      <div className="row apart wrap">
        <div className="row">
          <Face id={a.role} size={42} />
          <div>
            <h4>
              {judge(a.role).name} · {judge(a.role).title}
            </h4>
            <small>
              材料 V{a.revisionNumber} · {fmt(a.at)} ·{' '}
              {a.mode === 'model' ? '模型复核' : '规则复核'}
            </small>
          </div>
        </div>
        <Status status={a.status} />
      </div>
      <h3>{a.question}</h3>
      <div className="answer-block">
        <div className="row">
          <MessageCircleQuestion size={16} />
          <strong>
            {a.name} · {a.revision ? '修订稿' : '回答'}
          </strong>
          <small>{stamp(a.duration)}</small>
        </div>
        <p className="prose">{a.body}</p>
        {prior && (
          <details className="more">
            <summary>对比上一轮 · {verdicts[prior.status]}</summary>
            <p className="prose">{prior.body}</p>
            <small>
              {prior.name} · {fmt(prior.at)}
            </small>
          </details>
        )}
      </div>
      <div className="feedback-copy">
        <strong>评委反馈</strong>
        <p>{a.note}</p>
        {a.basis && <p className="hint">{a.basis}</p>}
        {a.follow && <p className="follow-line">继续追问　{a.follow}</p>}
      </div>
      {a.proofs.length > 0 && (
        <div className="proofs">
          <button className="link" onClick={() => toggle(!proof)} aria-expanded={proof}>
            <Quote size={15} />
            {proof ? '收起' : '展开'}当时的引文 · {a.proofs.length}
          </button>
          <div hidden={!proof}>
            {a.proofs.map((pf, i) => (
              <div className="proof" key={i}>
                <strong>
                  {pf.file} · {pf.label}
                </strong>
                <p className="prose">{pf.excerpt}</p>
              </div>
            ))}
          </div>
        </div>
      )}
      {active && (
        <div className="row apart wrap turn-actions">
          <SourceLink id={a.issue} />
          <To path={pathFor(p.id, 'room', a.issue)}>回到答辩厅</To>
        </div>
      )}
    </article>
  )
}
export function Report() {
  const p = useProject()
  const {
    state: { actor },
    show,
    route,
  } = useViva()
  const [filter, choose] = useState<'all' | 'revised' | 'refine'>('all')
  const [version, select] = useState(0)
  const selected = route.item && p.answers.some((a) => a.id === route.item) ? route.item : undefined
  const ordered = p.answers
    .filter(
      (a) =>
        (filter === 'all' || filter === a.status) && (!version || version === a.revisionNumber),
    )
    .reverse()
  const target = ordered.find((a) => a.id === selected)
  const visible = target ? [target, ...ordered.filter((x) => x !== target)] : ordered
  const pending = p.issues.filter((q) => !resolved(q))
  const revised = p.answers.filter((a) => a.status === 'revised')
  const turns = p.answers.filter((a) => a.revisionNumber === p.revision)
  const time = p.answers.reduce((s, a) => s + a.duration, 0)
  return (
    <div className="report-wrap">
      <div className="review-head">
        <div>
          <h2>复盘报告</h2>
          <p>
            {p.title} · {fmt(p.updated, true)} 更新
          </p>
        </div>
        <div className="row wrap report-export">
          {p.creator === actor.id && (
            <button
              className="btn"
              onClick={() => show(actor.guest ? <Login register /> : <Publish />)}
            >
              <Share2 size={16} />
              分享经验
            </button>
          )}
          <button className="btn" onClick={() => window.print()}>
            <Printer size={16} />
            打印 / PDF
          </button>
          <button
            className="btn primary"
            onClick={() =>
              saveFile(p.title + '-问辩复盘-V' + p.revision + '.md', reportMarkdown(p))
            }
          >
            <FileDown size={16} />
            导出 Markdown
          </button>
        </div>
      </div>
      <div className="report-hero">
        <div>
          <p>本版已澄清或修订</p>
          <strong>
            {p.issues.length - pending.length} <small>/ {p.issues.length} 个问题</small>
          </strong>
          <div>
            <i
              style={{
                width:
                  100 * (1 - pending.length / (p.issues.length || 1)) * (p.issues.length ? 1 : 0) +
                  '%',
              }}
            />
          </div>
        </div>
        <div>
          <p>累计回答</p>
          <strong>
            {p.answers.length} <small>轮</small>
          </strong>
          <p>本版 {turns.length} 轮</p>
        </div>
        <div>
          <p>累计用时</p>
          <strong>{stamp(time)}</strong>
          <p>仅统计已提交的回答</p>
        </div>
        <div>
          <p>整改完成</p>
          <strong>
            {p.tasks.filter((t) => t.state === 'done').length} <small>/ {p.tasks.length} 项</small>
          </strong>
          <p>按项目累计</p>
        </div>
      </div>
      <ChangeReview key={p.revision} />
      <div className="report-columns">
        <div className="stack">
          <div className="row apart wrap turn-filters">
            <Segments
              label="回答类型"
              value={filter}
              choose={choose}
              items={[
                ['all', '全部记录'],
                ['refine', '待补证'],
                ['revised', '修订稿'],
              ]}
            />
            <select
              value={version}
              aria-label="材料版本"
              onChange={(e) => select(Number(e.target.value))}
            >
              <option value={0}>全部版本</option>
              {revisionSets(p).map((v) => (
                <option value={v} key={v}>
                  材料 V{v}
                </option>
              ))}
            </select>
          </div>
          {visible.length ? (
            visible.map((a) => <Turn key={a.id} a={a} selected={a.id === selected} />)
          ) : p.answers.length ? (
            <Empty icon={History} title="暂无匹配的回答" desc="切换记录类型或材料版本。" />
          ) : (
            <Empty
              icon={History}
              title="等待你的第一次回答"
              desc="提交回答后，这里会记录评委意见、原文快照和后续修订。"
            >
              <To path={pathFor(p.id, p.issues.length ? 'room' : 'files')} bold>
                {p.issues.length ? '去练一轮' : '准备材料'}
              </To>
            </Empty>
          )}
        </div>
        <aside className="stack">
          <section className="card padded stack">
            <h3 className="row">
              <ClipboardCheck size={18} />
              本版待处理 · {pending.length}
            </h3>
            {pending.map((q) => (
              <a className="follow-tile" key={q.id} href={'#/' + pathFor(p.id, 'room', q.id)}>
                <div className="row apart">
                  <strong>{q.title}</strong>
                  <ArrowUpRight size={16} />
                </div>
                <p>{q.advice}</p>
              </a>
            ))}
            {!pending.length && (
              <p className="hint">
                {p.issues.length ? '本版问题均已澄清或修订。请再核查源文件。' : '等待导入材料。'}
              </p>
            )}
          </section>
          <section className="card padded stack">
            <h3 className="row">
              <FilePenLine size={18} />
              历次修订建议
            </h3>
            {!revised.length && (
              <p className="hint">提交修订稿后可在这里对照原文。问辩不会直接改写文件。</p>
            )}
            {revised.map((a) => (
              <div key={a.id} className="stack tight">
                <small>
                  V{a.revisionNumber} · {a.issueTitle}
                </small>
                <p className="prose">{a.revision}</p>
                {p.revision === a.revisionNumber && (
                  <Citations refs={a.refs.filter((r) => locate(p.documents, r))} compact />
                )}
              </div>
            ))}
          </section>
          <section className="card padded stack">
            <h3>团队任务</h3>
            {p.tasks.map((t) => (
              <a key={t.id} className="row task-jump" href={'#/' + pathFor(p.id, 'tasks', t.id)}>
                {t.state === 'done' ? <Check size={18} className="green" /> : <Square size={15} />}
                <span className="flex1">
                  {t.title}
                  <small> · {tasks[t.state]}</small>
                </span>
              </a>
            ))}
            {!p.tasks.length && hasForgeEdits(p) && (
              <a className="row task-jump" href={'#/' + pathFor(p.id, 'tasks', 'example')}>
                <span className="flex1">
                  查看 3 份整改示范稿<small> · 不计入报告</small>
                </span>
                <ArrowRight size={16} />
              </a>
            )}
            <a className="link" href={'#/' + pathFor(p.id, 'tasks', 'board')}>
              我的整改看板
              <ArrowRight size={16} />
            </a>
          </section>
        </aside>
      </div>
      <p className="hint sub-footer">
        打印使用当前筛选，Markdown 包含全部轮次与任务，请妥善保管。评审反馈仅供练习。
      </p>
    </div>
  )
}
