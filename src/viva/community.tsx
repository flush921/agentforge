import { useState, useMemo } from 'react'
import {
  ArrowRight,
  Bookmark,
  ChevronRight,
  MessageCircle,
  RefreshCw,
  Trash2,
  History,
  BarChart3,
  NotebookPen,
  Send,
  UsersRound,
  BookOpen,
  Clock3,
} from 'lucide-react'
import { examples, judges, judge, type Post, verdicts } from '@/defense/core'
import { stamp } from '@/defense/document'
import { Login } from './account'
import { CaseCards } from './home'
import { pathFor } from './client'
import {
  Avatar,
  Modal,
  Segments,
  Empty,
  To,
  go,
  Face,
  Confirm,
  Status,
  useViva,
  fmt,
  IconButton,
} from './shared'
import { useActions } from './import'
function Discussion({ post }: { post: Post }) {
  const {
    run,
    state: { actor },
    busy,
    show,
  } = useViva()
  const { tryCase } = useActions()
  const [text, write] = useState('')
  const [login, toggle] = useState(false)
  return (
    <Modal title={post.title} width={635} onClose={() => go('community')}>
      <div className="stack">
        <div className="row">
          <Avatar name={post.author} size={34} />
          <strong>{post.author}</strong>
          <small>{post.at ? fmt(post.at, true) : '精选案例'}</small>
        </div>
        <p className="prose">{post.description}</p>
        <div className="row apart wrap">
          <button
            type="button"
            className="btn small"
            onClick={() => run({ op: 'star', post: post.id })}
            disabled={busy}
          >
            <Bookmark size={16} fill={post.saved ? 'currentColor' : 'none'} />
            {post.saved ? '已收藏' : '收藏'} · {post.stars}
          </button>
          {post.example && (
            <button className="btn primary" disabled={busy} onClick={() => tryCase(post.example!)}>
              进入案例
              <ArrowRight size={15} />
            </button>
          )}
          {post.mine && (
            <button
              className="link red"
              onClick={() =>
                show(
                  <Confirm
                    title="撤回公开摘要？"
                    yes="确认撤回"
                    danger
                    perform={async () => {
                      if (await run({ op: 'unshare', post: post.id })) {
                        go('community')
                        return true
                      }
                    }}
                  >
                    这篇摘要下的讨论和收藏也会被撤回，私有项目保留。
                  </Confirm>,
                )
              }
            >
              撤回分享
            </button>
          )}
        </div>
        <div className="comments">
          <h3>案例讨论 · {post.comments.length}</h3>
          {actor.guest ? (
            <div className="callout">
              请先
              <button className="link" onClick={() => toggle(true)}>
                登录或注册
              </button>
              再参与讨论。
            </div>
          ) : (
            <form
              className="stack tight"
              onSubmit={async (e) => {
                e.preventDefault()
                if (await run({ op: 'comment', post: post.id, body: text })) write('')
              }}
            >
              <textarea
                aria-label="公开留言"
                rows={3}
                required
                maxLength={500}
                placeholder="分享你会怎么回答，或给团队留个问题。留言对本站访客可见。"
                value={text}
                onChange={(e) => write(e.target.value)}
              />
              <div className="row apart">
                <small>{text.length} / 500</small>
                <button className="btn small primary" disabled={busy || !text.trim()}>
                  <Send size={15} />
                  公开留言
                </button>
              </div>
            </form>
          )}
          {post.comments.map((c) => (
            <div key={c.id} className="comment">
              <div className="row">
                <Avatar size={28} name={c.name} />
                <strong className="flex1">{c.name}</strong>
                <small>{fmt(c.at)}</small>
                {c.mine && (
                  <IconButton
                    icon={Trash2}
                    label="删除我的留言"
                    onClick={() =>
                      show(
                        <Confirm
                          title="删除这条留言？"
                          yes="删除"
                          danger
                          perform={() => run({ op: 'removeComment', comment: c.id })}
                        >
                          {c.text}
                        </Confirm>,
                      )
                    }
                  />
                )}
              </div>
              <p className="prose">{c.text}</p>
            </div>
          ))}
          {!post.comments.length && <small>还没有讨论，欢迎留下你的想法。</small>}
        </div>
        {login && <Login register onDismiss={() => toggle(false)} />}
      </div>
    </Modal>
  )
}
export function Community() {
  const {
    state: { posts },
    run,
    busy,
    route,
    refresh,
  } = useViva()
  const [filter, choose] = useState<'all' | 'saved' | 'mine'>('all')
  const filtered = posts.filter((p) => filter === 'all' || (filter === 'saved' ? p.saved : p.mine))
  const shared = filtered.filter((p) => !p.example)
  const entries = examples.filter((e) => filtered.some((p) => p.id === e.id))
  const current = posts.find((p) => p.id === route.item)
  return (
    <>
      {current && <Discussion post={current} />}
      <div className="page-head">
        <div>
          <h1>案例广场</h1>
          <p>拆解一场答辩，交流评委最关心的问题。</p>
        </div>
        <button className="btn" onClick={refresh} disabled={busy}>
          <RefreshCw size={16} />
          刷新
        </button>
      </div>
      <div className="toolbar">
        <Segments
          label="案例来源"
          value={filter}
          choose={choose}
          items={[
            ['all', '全部案例'],
            ['saved', '我的收藏'],
            ['mine', '我的分享'],
          ]}
        />
        <To path="projects">从项目复盘分享经验</To>
      </div>
      {entries.length > 0 && <CaseCards allowStar ids={entries.map((e) => e.id)} />}
      <section className="shared-posts">
        {filter === 'all' && (
          <div className="section-head">
            <h2>团队经验</h2>
            <small>仅显示主动公开的摘要</small>
          </div>
        )}
        {shared.length ? (
          <div className="case-grid">
            {shared.map((p) => (
              <article key={p.id} className="card shared-entry">
                <a href={'#/community/' + p.id} className="stack flex1">
                  <div className="row">
                    <Avatar name={p.author} />
                    <strong className="flex1 clip">{p.author}</strong>
                    <small>{fmt(p.at)}</small>
                  </div>
                  <h3>{p.title}</h3>
                  <p className="prose">{p.description}</p>
                </a>
                <div className="row apart">
                  <a className="link" href={'#/community/' + p.id}>
                    <MessageCircle size={16} />
                    讨论 {p.comments.length}
                    <ChevronRight size={14} />
                  </a>
                  <button
                    className="link"
                    onClick={() => run({ op: 'star', post: p.id })}
                    disabled={busy}
                  >
                    <Bookmark size={16} fill={p.saved ? 'currentColor' : 'none'} />
                    {p.saved ? '已收藏' : '收藏'} {p.stars}
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : filter === 'all' || !entries.length ? (
          <Empty
            icon={UsersRound}
            title={
              filter === 'all'
                ? '还没有公开的团队经验'
                : filter === 'mine'
                  ? '还没有分享经验'
                  : '还没有收藏案例'
            }
            desc={
              filter === 'saved'
                ? '点击案例旁的书签，下次可以从这里继续。'
                : '在项目复盘报告中手写一段公开摘要，项目材料和答辩原文仍留在团队内。'
            }
          >
            {filter === 'saved' ? (
              <button className="btn" onClick={() => choose('all')}>
                浏览案例
              </button>
            ) : (
              <To path="projects">打开项目空间</To>
            )}
          </Empty>
        ) : null}
      </section>
    </>
  )
}

export function Growth() {
  const {
    state: { recent, actor, projects },
    show,
  } = useViva()
  const [kind, choose] = useState<'all' | 'own' | 'case'>('all')
  const [status, set] = useState('all')
  const records = useMemo(
    () =>
      recent.filter(
        (a) =>
          kind === 'all' ||
          (kind === 'case') === !!projects.find((p) => p.id === a.project)?.sample,
      ),
    [recent, projects, kind],
  )
  const time = records.reduce((n, a) => n + a.duration, 0)
  const answered = new Set(records.map((a) => a.issue))
  const history = records.filter((a) => status === 'all' || a.status === status)
  const dates = new Set(records.map((a) => new Date(a.at).toLocaleDateString('zh-CN')))
  const byRole = judges.map((j) => {
    const form = records.filter((a) => a.role === j.id)
    return {
      j,
      all: form.length,
      clear: form.filter((a) => a.status === 'justified').length,
      revised: form.filter((a) => a.status === 'revised').length,
    }
  })
  return (
    <>
      <div className="page-head">
        <div>
          <h1>成长记录</h1>
          <p>只统计你在可访问项目中提交的回答，案例练习可单独查看。</p>
        </div>
        {actor.guest && (
          <button className="btn" onClick={() => show(<Login register />)}>
            注册保留记录
            <ArrowRight size={15} />
          </button>
        )}
      </div>
      <div className="toolbar">
        <Segments
          label="统计范围"
          value={kind}
          choose={choose}
          items={[
            ['all', '全部记录'],
            ['own', '实际项目'],
            ['case', '案例练习'],
          ]}
        />
      </div>
      {!records.length ? (
        <Empty
          icon={History}
          title="还没有可统计的回答"
          desc="完成一次答辩后，可以查看每轮回答、花费时间和需要补证的方向。"
        >
          <To path={kind === 'own' ? 'projects' : 'community'} bold>
            {kind === 'own' ? '打开项目' : '挑一个案例'}
          </To>
        </Empty>
      ) : (
        <>
          <div className="growth-stats">
            {(
              [
                [BookOpen, '练习天数', dates.size],
                [NotebookPen, '回答轮次', records.length],
                [MessageCircle, '练过的问题', answered.size],
                [Clock3, '答题用时', stamp(time)],
              ] as const
            ).map(([Icon, t, v]) => (
              <div className="card" key={t}>
                <span>
                  <Icon size={22} />
                </span>
                <div>
                  <small>{t}</small>
                  <strong>{v}</strong>
                </div>
              </div>
            ))}
          </div>
          <div className="growth-layout">
            <section className="card padded stack">
              <div className="row apart">
                <h3 className="row">
                  <History size={18} />
                  我的回答
                </h3>
                <select
                  aria-label="按复核状态筛选"
                  value={status}
                  onChange={(e) => set(e.target.value)}
                >
                  <option value="all">全部状态</option>
                  {(['refine', 'justified', 'revised'] as const).map((k) => (
                    <option key={k} value={k}>
                      {verdicts[k]}
                    </option>
                  ))}
                </select>
              </div>
              {history.map((a) => (
                <a
                  key={a.id}
                  className="history-row row"
                  href={'#/' + pathFor(a.project, 'report', a.id)}
                >
                  <Face id={a.role} size={42} />
                  <span className="flex1">
                    <strong>{a.issueTitle}</strong>
                    <small>
                      {a.projectTitle} · {judge(a.role).title} · {fmt(a.at)} · {stamp(a.duration)}
                    </small>
                  </span>
                  <Status status={a.status} />
                  <ChevronRight size={15} />
                </a>
              ))}
              {!history.length && <p className="hint">当前筛选下还没有对应的轮次。</p>}
            </section>
            <aside className="card padded stack">
              <h3 className="row">
                <BarChart3 size={18} />
                按评委查看
              </h3>
              <div className="legend row wrap">
                <Status status="justified" />
                <Status status="revised" />
                <Status status="refine" />
              </div>
              {byRole.map(({ j, all, clear, revised }) => (
                <div key={j.id} className="stack tight">
                  <div className="row apart">
                    <strong>
                      {j.title} · {j.name}
                    </strong>
                    <small>{all} 轮</small>
                  </div>
                  <div
                    className="ratio-bar"
                    role="img"
                    aria-label={`已澄清 ${clear} 轮，已修订 ${revised} 轮，待补证 ${all - clear - revised} 轮`}
                  >
                    {[clear, revised, all - clear - revised].map((count, i) => (
                      <i key={i} style={{ width: (100 * count) / (all || 1) + '%' }} />
                    ))}
                  </div>
                  <small>
                    {all
                      ? `澄清 ${clear}　修订 ${revised}　补证 ${all - clear - revised}`
                      : '暂无此类练习'}
                  </small>
                </div>
              ))}
              <p className="callout gray">
                每次提交按当时的复核结果计入，补充回答不会覆盖前一轮。数据用于练习复盘，不预测比赛得分。
              </p>
            </aside>
          </div>
        </>
      )}
    </>
  )
}
