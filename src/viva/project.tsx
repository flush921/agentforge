import { useState, type ReactNode } from 'react'
import {
  PanelsTopLeft,
  Files,
  Network,
  Mic,
  ClipboardCheck,
  ChartNoAxesCombined,
  Archive,
  CopyPlus,
  ChevronRight,
  RefreshCw,
  Users,
  SquarePen,
  ArrowRight,
  Plus,
  Search,
  ScanSearch,
  Waypoints,
  ArrowUpRight,
  Check,
  Lightbulb,
  TriangleAlert,
  NotebookPen,
  MessageCircleQuestion,
  SlidersHorizontal,
  ShieldCheck,
  LoaderCircle,
} from 'lucide-react'
import {
  judge,
  judges,
  keyOf,
  passages,
  refOf,
  resolved,
  type Role,
  type Issue,
} from '@/defense/core'
import {
  Avatar,
  Empty,
  Field,
  Modal,
  IconButton,
  Status,
  Confirm,
  Face,
  To,
  go,
  fmt,
  Segments,
  useViva,
  useProject,
} from './shared'
import { pathFor } from './client'
import { Importer } from './import'
import { FileDesk, NoMaterials, Citations } from './evidence'
import { Calculation } from './calculation'
import { EvidenceGraph } from './graph'
import { Tasks, TaskForm } from './team'
import { Report } from './report'
import { Room } from './room'
import { ChangeHint } from './changes'
import { useTeamPresence, SyncHint } from './presence'

const links = [
  ['overview', '评审台', PanelsTopLeft],
  ['files', '项目材料', Files],
  ['graph', '证据图谱', Network],
  ['room', '答辩厅', Mic],
  ['tasks', '团队整改', ClipboardCheck],
  ['report', '复盘报告', ChartNoAxesCombined],
] as const
const origins = { model: '模型评审', rule: '本地初审', example: '案例核查', team: '成员追问' }
const modes = { model: '模型', rule: '本地', example: '案例', fallback: '回退' }
export function ProjectPage() {
  const {
    show,
    route,
    refresh,
    busy,
    state: { actor },
    run,
  } = useViva()
  const p = useProject()
  const mine = actor.id === p.creator
  const team = useTeamPresence()
  const archive = () =>
    show(
      <Confirm
        title="归档这个项目？"
        yes="归档项目"
        danger
        perform={async () => {
          if (await run({ op: 'archive' })) {
            go('projects')
            return true
          }
        }}
      >
        归档后，所有成员将暂时无法访问「{p.title}
        」。你可以从项目空间恢复原成员和项目记录。公开摘要、广场留言与尚未使用的邀请码会被清除，无法恢复。
      </Confirm>,
    )
  return (
    <div className={'project ' + route.tab}>
      <div className="project-head">
        <div className="row flex1">
          <a className="crumb" href="#/projects">
            项目空间
          </a>
          <ChevronRight className="crumb" size={16} />
          <h1 title={p.title} className="clip">
            {p.title}
          </h1>
          <span className="chip gray">材料 V{p.revision}</span>
          {mine && (
            <IconButton
              icon={SquarePen}
              label="编辑项目信息"
              onClick={() => show(<Importer mode="edit" />)}
            />
          )}
        </div>
        <div className="row">
          <a href={'#/' + pathFor(p.id, 'tasks')} className="members row" aria-label="查看项目成员">
            <span className="avatar-pile">
              {p.members.slice(0, 4).map((m) => (
                <Avatar size={28} name={m.name} key={m.id} />
              ))}
            </span>
            <Users size={16} />
            {p.members.length}
          </a>
          <IconButton icon={RefreshCw} label="刷新团队进度" disabled={busy} onClick={refresh} />
          {p.sample && (
            <IconButton
              icon={CopyPlus}
              label="用原始案例新开一轮练习"
              disabled={busy}
              onClick={() => {
                const sample = p.sample!
                show(
                  <Confirm
                    title="重新体验原始案例？"
                    yes="新开一轮"
                    perform={async () => {
                      const s = await run({ op: 'example', sample, fresh: true })
                      if (s?.project) {
                        go(pathFor(s.project.id, 'room'))
                        return true
                      }
                    }}
                  >
                    将使用原始材料新建一份个人练习，保留当前项目的回答与改动。新练习不会复制成员、任务或后续上传的文件。
                  </Confirm>,
                )
              }}
            />
          )}
          {mine && <IconButton icon={Archive} label="归档项目" onClick={archive} />}
        </div>
      </div>
      <nav className="tabs" aria-label="项目功能">
        {links.map(([key, name, Icon]) => (
          <a
            key={key}
            aria-current={route.tab === key ? 'page' : undefined}
            href={'#/' + pathFor(p.id, key)}
          >
            <Icon size={17} />
            {name}
            {key === 'tasks' && p.tasks.some((t) => t.state !== 'done') && (
              <b>{p.tasks.filter((t) => t.state !== 'done').length}</b>
            )}
          </a>
        ))}
      </nav>
      {team && team.version > p.version && <SyncHint />}
      {(route.tab === 'overview' || route.tab === 'files') && <ChangeHint />}
      {route.tab === 'overview' ? (
        <Overview />
      ) : route.tab === 'files' ? (
        <FileDesk />
      ) : route.tab === 'graph' ? (
        <EvidenceGraph />
      ) : route.tab === 'room' ? (
        <Room />
      ) : route.tab === 'tasks' ? (
        <Tasks active={team?.active} />
      ) : (
        <Report />
      )}
    </div>
  )
}

function Overview() {
  const { route, show, state } = useViva()
  const p = useProject()
  const [filter, choose] = useState<'all' | 'open' | 'done'>('all')
  const [query, find] = useState('')
  const items = p.issues.filter(
    (q) =>
      (filter === 'all' || (filter === 'done') === resolved(q)) &&
      (q.title + q.question + judge(q.role).title + judge(q.role).name)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  const selected = items.find((q) => q.id === route.item) ?? items[0]
  const done = p.issues.filter(resolved).length
  if (!p.documents.length) return <NoMaterials />
  return (
    <>
      <section className="review-head">
        <div>
          <h2>
            评审问题 <span>{p.issues.length}</span>
          </h2>
          <p>
            已澄清或修订 {done} 条 ·{' '}
            {p.issues.filter((q) => !resolved(q) && q.risk === 'high').length} 条重点问题待处理
          </p>
        </div>
        <div className="row wrap">
          <button className="link trace-open" onClick={() => show(<TraceDialog />)}>
            <Waypoints size={16} />
            评审过程
          </button>
          <button className="btn" onClick={() => show(<Challenge />)}>
            <Plus size={17} />
            添加追问
          </button>
          <button className="btn primary" onClick={() => show(<ReviewForm />)}>
            <ScanSearch size={17} />
            {state.live ? 'AI 深度评审' : '发起评审'}
          </button>
        </div>
      </section>
      <div className="review-columns">
        <aside className="card questions">
          <div className="row apart">
            <Segments
              label="问题状态"
              value={filter}
              choose={choose}
              items={[
                ['all', '全部'],
                ['open', '待处理'],
                ['done', '已处理'],
              ]}
            />
            <IconButton
              label="筛选与搜索"
              icon={SlidersHorizontal}
              onClick={() => document.getElementById('find-question')?.focus()}
            />
          </div>
          <label className="search">
            <Search size={16} />
            <input
              type="search"
              id="find-question"
              aria-label="搜索问题或评委"
              placeholder="搜索问题或评委"
              value={query}
              onChange={(e) => find(e.target.value)}
            />
          </label>
          <div className="question-list">
            {items.map((q) => {
              const j = judge(q.role)
              return (
                <a
                  key={q.id}
                  href={'#/' + pathFor(p.id, 'overview', q.id)}
                  aria-current={q.id === selected?.id ? 'true' : undefined}
                >
                  <div className="row">
                    <Face id={j.id} size={30} />
                    <span className="flex1">
                      {j.name} · {j.title}
                    </span>
                    <Status status={q.status} />
                  </div>
                  <h4>{q.title}</h4>
                  <div className="row">
                    <small>{q.refs.length} 处依据</small>
                    {q.risk === 'high' && !resolved(q) && <span className="risk">优先核对</span>}
                  </div>
                </a>
              )
            })}
          </div>
          <div className="hint row">
            <ShieldCheck size={15} />
            材料 V{p.revision} · {p.lastRun ? fmt(p.lastRun) + ' 评审' : '尚未初审'}
          </div>
        </aside>
        {selected ? (
          <Detail key={selected.id} q={selected} />
        ) : (
          <Empty
            icon={MessageCircleQuestion}
            title="此处暂无问题"
            desc="可以更换筛选条件，或从材料里添加一个具体的追问。"
          >
            <button
              className="btn"
              onClick={() => {
                find('')
                choose('all')
              }}
            >
              显示全部
            </button>
          </Empty>
        )}
      </div>
    </>
  )
}
function Detail({ q }: { q: Issue }) {
  const { show } = useViva()
  const p = useProject()
  const reviewer = judge(q.role)
  const last = p.answers.findLast((a) => a.issue === q.id && a.revisionNumber === p.revision)
  return (
    <article className="card detail">
      <div className="row apart wrap">
        <div className="row">
          <Face id={q.role} size={47} />
          <div>
            <h3>
              {reviewer.name} <span className="muted">· {reviewer.title}</span>
            </h3>
            <small>{reviewer.field}</small>
          </div>
        </div>
        <div className="row">
          <span className="chip gray">{origins[q.origin]}</span>
          <Status status={q.status} />
        </div>
      </div>
      <blockquote>{q.question}</blockquote>
      <div className="basis row start">
        <Lightbulb size={17} />
        <p>{q.why}</p>
      </div>
      {last && (
        <div className="callout">
          <h4>上次反馈 · {last.name}</h4>
          {last.follow || last.note} <To path={pathFor(p.id, 'report', last.id)}>查看回答</To>
        </div>
      )}
      <div className="detail-actions row wrap">
        <a className="btn primary" href={'#/' + pathFor(p.id, 'room', q.id)}>
          <Mic size={17} />
          {last?.follow ? '继续答辩' : '进入答辩厅'}
          <ArrowRight size={16} />
        </a>
        <button className="btn" onClick={() => show(<TaskForm issue={q.id} />)}>
          <NotebookPen size={16} />
          转为整改任务
        </button>
      </div>
      <hr />
      <div className="row apart">
        <h3>
          关联证据 <small>{q.refs.length} 处</small>
        </h3>
        <To path={pathFor(p.id, 'graph', q.id)}>查看图谱</To>
      </div>
      {q.quote && (
        <div className="callout">
          <strong>首条依据已匹配</strong>　「{q.quote}」
        </div>
      )}
      <Citations refs={q.refs} query={q.quote || q.question} />
      {q.check && <Calculation check={q.check} />}
      <details className="more">
        <summary>查看答题提示</summary>
        <p className="callout gray">{q.advice}</p>
      </details>
    </article>
  )
}
function TraceDialog() {
  const p = useProject()
  const metered = p.trace.filter((t) => t.tokens !== undefined)
  const native = p.trace.filter((t) => t.channel === 'native' && t.tool).length
  const accepted = p.trace.filter((t) => t.mode === 'model' && t.stage !== '主评委规划').length
  return (
    <Modal
      title="评审过程"
      desc={'材料 V' + p.revision + ' · ' + (p.lastRun ? fmt(p.lastRun, true) : '暂无记录')}
      width={640}
    >
      <div className="callout gray trace-intro">
        {metered.length ? (
          <>
            <strong>通过原文校验的模型评委 {accepted} / 3</strong>
            <p>
              原生工具调用 {native} 次，已返回用量的步骤合计{' '}
              {metered.reduce((n, t) => n + t.tokens!, 0).toLocaleString('zh-CN')}{' '}
              Token。耗时按步骤显示，三席可同时工作。
            </p>
          </>
        ) : (
          <p>
            {p.trace.some((t) => t.mode === 'fallback')
              ? '本次没有获得可核验的模型输出，以下采用本地取证。'
              : '本次使用本地检索、复算与提问规则，未请求外部模型。'}
          </p>
        )}
      </div>
      <div className="timeline">
        {p.trace.map((t, i) => (
          <div key={i}>
            <div className="row">
              <h4>{t.stage}</h4>
              <span
                className={
                  'chip ' +
                  (t.mode === 'fallback' ? 'orange' : t.mode === 'model' ? 'blue' : 'gray')
                }
              >
                {modes[t.mode]}
              </span>
              {t.channel && (
                <small>
                  {{ native: '工具调用', structured: '结构化计划', local: '本地策略' }[t.channel]}
                </small>
              )}
              {t.elapsedMs !== undefined && (
                <small>
                  {t.elapsedMs < 1000
                    ? t.elapsedMs + ' ms'
                    : (t.elapsedMs / 1000).toFixed(1) + ' s'}
                </small>
              )}
            </div>
            <p>{t.info}</p>
            {t.tool && (
              <p>
                <code>{t.tool}</code>　{t.query}
              </p>
            )}
            {!!t.refs.length && <Citations refs={t.refs} compact />}
          </div>
        ))}
      </div>
    </Modal>
  )
}

function ReviewForm() {
  const { state, run, show, busy } = useViva()
  const [live, select] = useState(state.live)
  const [access, set] = useState('')
  return (
    <Modal
      title="发起新一轮评审"
      width={535}
      desc="本版已回答的问题和成员追问会保留，未回答的自动问题将重新生成。"
    >
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault()
          const focus = String(new FormData(e.currentTarget).get('focus'))
          const result = await run({ op: 'review', focus, live, access: live ? access : undefined })
          if (result?.project) {
            show(<TraceDialog />)
          }
        }}
      >
        <div className="choice-cards">
          <button type="button" aria-pressed={!live} onClick={() => select(false)}>
            <strong>本地评审</strong>
            <small>片段检索、数据复算和规则提问</small>
          </button>
          <button
            type="button"
            aria-pressed={live}
            disabled={!state.live}
            onClick={() => select(true)}
          >
            <strong>AI 深度评审</strong>
            <small>{state.live ? '三位评委并行核查原文' : '服务端尚未启用模型'}</small>
          </button>
        </div>
        <Field label="希望重点核查什么？" desc="选填">
          <textarea
            name="focus"
            rows={3}
            maxLength={240}
            placeholder="例如，样本数、识别准确率和推广范围是否一致？"
          />
        </Field>
        {live && <ModelNote access={access} set={set} />}
        <button className="btn primary" disabled={busy}>
          {busy ? <LoaderCircle size={17} className="spin" /> : <ScanSearch size={18} />}
          {live ? '同意并启动 AI 评审' : '开始本地评审'}
        </button>
      </form>
    </Modal>
  )
}
export function ModelNote({
  access,
  set,
  children,
}: {
  access: string
  set: (v: string) => void
  children?: ReactNode
}) {
  const { state } = useViva()
  return (
    <div className="stack tight">
      <div className="callout amber row start">
        <TriangleAlert size={17} />
        <p>
          将向本站配置的模型服务发送项目名称、相关材料片段和本次输入，可能产生调用费用。请确认已获授权并移除敏感内容。
          {children}
        </p>
      </div>
      {state.gated && (
        <Field label="模型访问码">
          <input
            type="password"
            required
            value={access}
            autoComplete="off"
            maxLength={128}
            placeholder="由站点维护者提供"
            onChange={(e) => set(e.target.value)}
          />
        </Field>
      )}
    </div>
  )
}
export function Challenge({ initial = 'data' }: { initial?: Role }) {
  const { show, run, busy } = useViva()
  const p = useProject()
  const refs = passages(p.documents)
  const [role, pick] = useState<Role>(initial)
  const [key, select] = useState(keyOf(refs[0]!))
  const chosen = refs.find((x) => keyOf(x) === key) ?? refs[0]!
  return (
    <Modal title="添加成员追问" width={570}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault()
          const result = await run({
            op: 'challenge',
            question: String(new FormData(e.currentTarget).get('question')),
            role,
            ref: refOf(chosen),
          })
          if (result?.project) {
            show(null)
            go(pathFor(p.id, 'overview', result.project.issues[0]!.id))
          }
        }}
      >
        <Field label="由谁来问？">
          <select value={role} onChange={(e) => pick(e.target.value as Role)}>
            {judges.map((j) => (
              <option value={j.id} key={j.id}>
                {j.name} · {j.title} · {j.field}
              </option>
            ))}
          </select>
        </Field>
        <Field label="对应原文">
          <select value={key} onChange={(e) => select(e.target.value)}>
            {refs.map((x) => (
              <option value={keyOf(x)} key={keyOf(x)}>
                {x.file} · {x.label}
              </option>
            ))}
          </select>
        </Field>
        <div className="callout gray preview-text">{chosen.text}</div>
        <Field label="追问内容">
          <textarea
            name="question"
            rows={4}
            required
            maxLength={400}
            placeholder="明确指出你希望团队解释的地方…"
          />
        </Field>
        <button className="btn primary" disabled={busy}>
          <Check size={18} />
          加入问题清单
        </button>
      </form>
    </Modal>
  )
}

export function SourceLink({ id }: { id: string }) {
  const p = useProject()
  return p.issues.some((q) => q.id === id) ? (
    <a className="link" href={'#/' + pathFor(p.id, 'overview', id)}>
      原问题
      <ArrowUpRight size={14} />
    </a>
  ) : null
}
