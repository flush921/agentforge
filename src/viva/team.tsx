import { useState } from 'react'
import {
  Circle,
  Eye,
  CheckCircle2,
  UserPlus,
  Plus,
  ChevronRight,
  Users,
  ArrowUpRight,
  UserMinus,
  RefreshCw,
  MessageSquareText,
  ClipboardCheck,
  Link2,
  ArrowRight,
} from 'lucide-react'
import { type Task } from '@/defense/core'
import { hasForgeEdits } from '@/defense/forge-edits'
import { CompletedEdits } from './forge-edits'
import { projectAreas, type ActiveMembers } from '@/defense/presence'
import {
  Field,
  Modal,
  useViva,
  useProject,
  Avatar,
  CopyButton,
  Confirm,
  IconButton,
  go,
  fmt,
  Segments,
} from './shared'
import { pathFor } from './client'
import { Login } from './account'

export const tasks = { todo: '待整改', verify: '待复核', done: '已完成' }
const states = [
  ['todo', Circle],
  ['verify', Eye],
  ['done', CheckCircle2],
] as const
function Invite() {
  const p = useProject()
  const { run, busy, show } = useViva()
  const [code, change] = useState('')
  return (
    <Modal title="邀请队友" desc={p.title + ' · ' + p.members.length + ' / 12 人'}>
      <div className="stack">
        <p>加入的成员可以查看提取的项目文字和答辩记录，添加或移除材料，参与答辩和协作整改。</p>
        {code ? (
          <>
            <div className="invite-box row">
              <strong>{code}</strong>
              <CopyButton value={code}>复制邀请码</CopyButton>
            </div>
            <p className="hint">
              请让队友在同一站点登录，前往「项目空间」选择「加入项目」。关闭弹窗后无法再次查看该码。
            </p>
          </>
        ) : null}
        <div className="callout">邀请码 24 小时内单次有效。生成新码后，之前的邀请码将失效。</div>
        <div className="actions">
          <button className="btn" disabled={busy} onClick={() => show(null)}>
            {code ? '完成' : '取消'}
          </button>
          <button
            className="btn primary"
            disabled={busy || p.members.length >= 12}
            onClick={async () => {
              const s = await run({ op: 'invite' })
              if (s?.invite) change(s.invite)
            }}
          >
            <Link2 size={16} />
            {code ? '重新生成' : '生成邀请码'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
export function TaskForm({ issue, preset }: { issue?: string; preset?: string }) {
  const { show, run, state, busy, notify } = useViva()
  const p = useProject()
  const seed = p.issues.find((q) => q.id === issue)
  const [subject, choose] = useState(issue ?? '')
  const [title, edit] = useState(preset ?? seed?.advice.slice(0, 160) ?? '')
  const [owner, assign] = useState(state.actor.id)
  return (
    <Modal title="新建整改任务" width={510}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault()
          const result = await run({ op: 'task', title, owner, issue: subject || undefined })
          if (result?.project) {
            show(null)
            go(pathFor(p.id, 'tasks'))
            notify('任务已加入待整改清单')
          }
        }}
      >
        <Field label="关联问题">
          <select
            value={subject}
            onChange={(e) => {
              choose(e.target.value)
              if (!title.trim())
                edit(p.issues.find((x) => x.id === e.target.value)?.advice.slice(0, 160) ?? '')
            }}
          >
            <option value="">独立任务</option>
            {p.issues.map((q) => (
              <option value={q.id} key={q.id}>
                {q.title}
              </option>
            ))}
          </select>
        </Field>
        <Field label="具体改动" desc={title.length + ' / 160'}>
          <textarea
            value={title}
            rows={4}
            placeholder="例如，在表格下方补充双标签的判分说明与计数。"
            onChange={(e) => edit(e.target.value)}
            maxLength={160}
            required
          />
        </Field>
        <Field label="负责人">
          <select value={owner} onChange={(e) => assign(e.target.value)}>
            {p.members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
                {state.actor.id === m.id ? '（我）' : ''}
              </option>
            ))}
          </select>
        </Field>
        <button className="btn primary" disabled={!title.trim() || busy}>
          <Plus size={18} />
          创建任务
        </button>
      </form>
    </Modal>
  )
}

function TaskDetails({ task: t }: { task: Task }) {
  const { run, busy, state, notify } = useViva()
  const p = useProject()
  const [note, write] = useState('')
  const canSign =
    p.members.length === 1 || (t.owner !== state.actor.id && t.submitted?.by !== state.actor.id)
  const issue = p.issues.find((q) => q.id === t.issue)
  async function save(move?: Task['state']) {
    const ok = await run({
      op: 'taskEdit',
      task: t.id,
      state: move,
      note: note.trim() || undefined,
    })
    if (ok) {
      write('')
      if (move) {
        go(pathFor(p.id, 'tasks'))
        notify('任务已更新为「' + tasks[move] + '」')
      }
    }
  }
  return (
    <Modal title="整改任务" width={570} onClose={() => go(pathFor(p.id, 'tasks'))}>
      <div className="stack">
        <div className="row apart">
          <span className="chip">{tasks[t.state]}</span>
          <small>
            材料 V{t.revision} · {fmt(t.at, true)}
          </small>
        </div>
        <h3>{t.title}</h3>
        {issue ? (
          <a className="task-issue row" href={'#/' + pathFor(p.id, 'overview', issue.id)}>
            <span className="flex1">{issue.question}</span>
            <ArrowUpRight size={16} />
          </a>
        ) : t.issue ? (
          <div className="callout amber">原问题来自此前的评审清单，请结合最新材料复核。</div>
        ) : null}
        <Field label="负责人">
          <select
            value={t.owner}
            disabled={busy || t.state !== 'todo'}
            onChange={(e) => run({ op: 'taskEdit', task: t.id, owner: e.target.value })}
          >
            {p.members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
                {m.id === state.actor.id ? '（我）' : ''}
              </option>
            ))}
          </select>
        </Field>
        {t.submitted && (
          <div className="callout">
            {t.submitted.name} 于 {fmt(t.submitted.at)} 提交复核。
            {t.verified ? (
              <div>
                {t.verified.name} 于 {fmt(t.verified.at)} 完成
                {t.verified.solo ? '单人自查' : '同伴复核'}。
              </div>
            ) : canSign ? (
              '请核对改动和相关材料。'
            ) : (
              '等待另一位队友复核。'
            )}
          </div>
        )}
        <div className="stack tight">
          <h4>讨论与改动记录 · {t.notes.length}</h4>
          <div className="note-list">
            {t.notes.map((v, i) => (
              <div key={i}>
                <div className="row">
                  <Avatar size={25} name={v.by} />
                  <strong>{v.by}</strong>
                  <small>{fmt(v.at)}</small>
                </div>
                <p className="prose">{v.text}</p>
              </div>
            ))}
          </div>
          <textarea
            rows={3}
            placeholder="写下改动位置、复核意见或补充证据…"
            aria-label="任务讨论"
            maxLength={1000}
            value={note}
            onChange={(e) => write(e.target.value)}
          />
        </div>
        <div className="row apart wrap">
          <button className="btn" disabled={busy || !note.trim()} onClick={() => save()}>
            添加留言
          </button>
          <div className="row wrap">
            {t.state !== 'todo' && (
              <button className="btn" disabled={busy} onClick={() => save('todo')}>
                {t.state === 'done' ? '重新打开' : '退回整改'}
              </button>
            )}
            {t.state === 'todo' && (
              <button
                className="btn primary"
                disabled={busy || t.owner !== state.actor.id}
                onClick={() => save('verify')}
              >
                {t.owner === state.actor.id ? '提交复核' : '等待负责人提交'}
              </button>
            )}
            {t.state === 'verify' && (
              <button
                className="btn primary"
                disabled={busy || !canSign}
                onClick={() => save('done')}
              >
                {p.members.length === 1 ? '完成单人自查' : '复核通过'}
              </button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  )
}
export function Tasks({ active }: { active?: ActiveMembers['active'] }) {
  const p = useProject()
  const {
    state: { actor },
    route,
    show,
    busy,
    run,
    refresh,
  } = useViva()
  const [view, filter] = useState<'all' | 'mine' | 'review'>('all')
  const owned = actor.id === p.creator
  const tasksHere = p.tasks.filter(
    (t) =>
      view === 'all' ||
      (view === 'mine'
        ? t.owner === actor.id
        : t.state === 'verify' && (t.owner !== actor.id || p.members.length === 1)),
  )
  const selected = p.tasks.find((t) => t.id === route.item)
  const examples = hasForgeEdits(p)
  const initial = route.item?.startsWith('example-') ? route.item.slice(8) : undefined
  const exampleOpen =
    examples && (route.item === 'example' || !!initial || (!route.item && !p.tasks.length))
  return (
    <div className="stack">
      {selected && <TaskDetails key={selected.id} task={selected} />}
      <div className="review-head">
        <div>
          <h2>团队整改</h2>
          {exampleOpen ? (
            <p>查看三份已复核的示范稿，逐条对照原文与改动。</p>
          ) : (
            <p>
              已完成 {p.tasks.filter((t) => t.state === 'done').length} / {p.tasks.length} 项 ·
              多人项目由另一位队友复核
            </p>
          )}
        </div>
        <div className="row wrap task-view">
          {examples && (
            <Segments<'example' | 'board'>
              label="整改视图"
              items={[
                ['example', '已完成示范'],
                ['board', '我的看板' + (p.tasks.length ? ' · ' + p.tasks.length : '')],
              ]}
              choose={(v) => go(pathFor(p.id, 'tasks', v))}
              value={exampleOpen ? 'example' : 'board'}
            />
          )}
          {!exampleOpen && owned && (
            <button
              type="button"
              className="btn"
              onClick={() => show(actor.guest ? <Login register /> : <Invite />)}
            >
              <UserPlus size={17} />
              邀请队友
            </button>
          )}
          <button className="btn primary" onClick={() => show(<TaskForm />)}>
            <Plus size={17} />
            新建任务
          </button>
        </div>
      </div>
      {exampleOpen ? (
        <CompletedEdits
          key={initial}
          initial={initial}
          create={(item) => show(<TaskForm issue={item.issue} preset={item.action} />)}
        />
      ) : (
        <>
          <div className="row apart wrap">
            <Segments
              label="任务范围"
              items={[
                ['all', '全部任务'],
                ['mine', '我负责的'],
                ['review', '等我复核'],
              ]}
              choose={filter}
              value={view}
            />
            <button className="link" disabled={busy} onClick={refresh}>
              <RefreshCw size={15} />
              同步进度
            </button>
          </div>
          <div className="kanban">
            {states.map(([status, Icon]) => {
              const pending = tasksHere.filter((t) => t.state === status)
              return (
                <div key={status} className={'board-col ' + status}>
                  <h4 className="row">
                    <Icon size={17} />
                    {tasks[status]}
                    <span>{pending.length}</span>
                  </h4>
                  {pending.map((t) => (
                    <a key={t.id} href={'#/' + pathFor(p.id, 'tasks', t.id)}>
                      <div className="row apart">
                        <small>
                          材料 V{t.revision} · {fmt(t.at)}
                        </small>
                        <ChevronRight size={16} />
                      </div>
                      <p>{t.title}</p>
                      <div className="row apart">
                        <span className="row">
                          <Avatar
                            size={24}
                            name={p.members.find((m) => m.id === t.owner)?.name ?? '？'}
                          />
                          {p.members.find((m) => m.id === t.owner)?.name}
                        </span>
                        {t.verified ? (
                          <span className="green">{t.verified.solo ? '单人自查' : '同伴复核'}</span>
                        ) : (
                          <span className="row">
                            <MessageSquareText size={15} />
                            {t.notes.length}
                          </span>
                        )}
                      </div>
                    </a>
                  ))}
                  {!pending.length && (
                    <div className="zero-col">
                      {status === 'todo' && view === 'all' ? (
                        <button className="link" onClick={() => show(<TaskForm />)}>
                          <Plus size={16} />
                          添加任务
                        </button>
                      ) : status === 'done' ? (
                        '复核后移到这里'
                      ) : (
                        '暂无任务'
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          <div className="roster">
            <section className="card padded stack">
              <h3 className="row">
                <Users size={18} />
                项目成员 · {p.members.length}
                {active && p.members.length > 1 && (
                  <span className="chip">{active.length} 人在线</span>
                )}
              </h3>
              {p.members.map((m) => {
                const area = active?.find((x) => x.id === m.id)?.area
                return (
                  <div className="row" key={m.id}>
                    <Avatar name={m.name} size={36} />
                    <div className="flex1">
                      <h4>
                        {m.name}
                        {actor.id === m.id ? '（我）' : ''}
                        {area && p.members.length > 1 && (
                          <small className="active-area">{projectAreas[area]}</small>
                        )}
                      </h4>
                      <small>
                        {p.answers.filter((a) => a.by === m.id).length} 轮回答 ·{' '}
                        {p.tasks.filter((t) => t.owner === m.id && t.state !== 'done').length}{' '}
                        个待办
                      </small>
                    </div>
                    {p.creator === m.id ? (
                      <span className="chip gray">创建者</span>
                    ) : owned ? (
                      <IconButton
                        label={'移除 ' + m.name}
                        icon={UserMinus}
                        onClick={() =>
                          show(
                            <Confirm
                              title="移除项目成员？"
                              yes="确认移除"
                              danger
                              perform={() => run({ op: 'revoke', user: m.id })}
                            >
                              「{m.name}
                              」会失去项目访问权限。已有任务将转交给你，尚未使用的邀请码也会撤销。
                            </Confirm>,
                          )
                        }
                      />
                    ) : null}
                  </div>
                )
              })}
              {p.members.length > 1 && (
                <small>在线状态显示近 30 秒打开的项目页，仅团队可见，不同步未提交的回答。</small>
              )}
              {actor.guest && (
                <button className="link" onClick={() => show(<Login register />)}>
                  注册保留记录，邀请同伴
                  <ArrowRight size={16} />
                </button>
              )}
              <a className="link" href={'#/' + pathFor(p.id, 'overview')}>
                从评审问题中挑选任务
                <ArrowRight size={16} />
              </a>
            </section>
            <section className="card padded stack">
              <h3 className="row">
                <ClipboardCheck size={18} />
                项目动态
              </h3>
              <div className="timeline activity">
                {p.activity.map((e, i) => (
                  <div key={i}>
                    <div className="row apart">
                      <strong>
                        {e.by} · {e.event}
                      </strong>
                      <small>{fmt(e.at)}</small>
                    </div>
                    <p>{e.detail}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  )
}
