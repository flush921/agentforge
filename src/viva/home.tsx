import { CaseArt } from './case-art'
import { Gateways, Bulletin } from './campus/portal'
import { Foyer } from './foyer'
import { TheatreDoors } from './theatre-doors'
import { useState } from 'react'
import {
  Plus,
  ArrowRight,
  ListChecks,
  Mic,
  ChevronRight,
  ArrowUpRight,
  Users,
  FolderOpen,
  Files,
  Clock3,
  Search,
  UserPlus,
  Bookmark,
  Library,
  PanelTop,
  ArchiveRestore,
  ChevronDown,
} from 'lucide-react'
import { examples, type Example, type Summary } from '@/defense/core'
import { useViva, To, Empty, Avatar, fmt, Segments, IconButton, Confirm, go } from './shared'
import { useActions } from './import'
import { pathFor } from './client'
export function CaseCards({ ids, allowStar = false }: { ids?: Example[]; allowStar?: boolean }) {
  const { state, busy, run } = useViva()
  const { tryCase } = useActions()
  return (
    <div className="case-grid">
      {examples
        .filter((e) => !ids || ids.includes(e.id))
        .map((item) => {
          const post = state.posts.find((p) => p.id === item.id)
          return (
            <article className={'case-card ' + item.id} key={item.id}>
              <button
                className="case-main"
                disabled={busy}
                onClick={() => tryCase(item.id)}
                title={'打开' + item.title + '多模态分析'}
              >
                <div className="cover">
                  <CaseArt id={item.id} />
                  <span className="cover-tag">{item.tag}</span>
                </div>
                <div className="case-info">
                  <div className="row apart">
                    <h3>
                      {item.title} <span>·</span> {item.sub}
                    </h3>
                    <span className="round-arrow">
                      <ArrowUpRight size={17} />
                    </span>
                  </div>
                  <p>{item.description}</p>
                </div>
              </button>
              {allowStar && post && (
                <div className="case-meta row apart">
                  <a href={'#/works/' + post.id} className="link">
                    查看讨论 {post.comments.length || ''}
                    <ChevronRight size={15} />
                  </a>
                  <IconButton
                    icon={Bookmark}
                    label={post.saved ? '取消收藏' : '收藏案例'}
                    className={post.saved ? 'saved' : ''}
                    disabled={busy}
                    onClick={() => run({ op: 'star', post: post.id })}
                  />
                </div>
              )}
            </article>
          )
        })}
    </div>
  )
}
function ProjectCard({ p }: { p: Summary }) {
  const { state } = useViva()
  return (
    <a className="project-card card" href={'#/' + pathFor(p.id)}>
      <div className="row">
        <span className={'project-art ' + (p.sample || '')}>
          {p.sample ? <CaseArt id={p.sample} /> : <FolderOpen size={22} />}
        </span>
        <div className="flex1">
          <h3 className="clip">{p.title}</h3>
          <small>
            {p.category} ·{' '}
            {p.sample ? '案例副本' : p.creator === state.actor.id ? '我创建的' : '我加入的'}
          </small>
        </div>
        <ChevronRight className="muted" size={18} />
      </div>
      <div className="p-stat">
        <span>
          <Files size={15} />
          {p.docs} 份材料
        </span>
        <span>
          <PanelTop size={15} />
          已处理 {p.solved} / {p.count} 题
        </span>
      </div>
      <div className="row apart">
        <span className="row">
          <Clock3 size={14} />
          {fmt(p.updated)}
        </span>
        <div className="avatar-pile">
          {p.members.slice(0, 4).map((m) => (
            <Avatar size={25} key={m.id} name={m.name} />
          ))}
          {p.members.length > 4 && <small>+{p.members.length - 4}</small>}
        </div>
      </div>
    </a>
  )
}
function ContinueWork({ project: p }: { project: Summary }) {
  const tab = p.todos
    ? 'tasks'
    : !p.docs
      ? 'files'
      : !p.count
        ? 'overview'
        : p.solved < p.count
          ? 'room'
          : 'report'
  const Icon = tab === 'tasks' ? ListChecks : tab === 'room' ? Mic : PanelTop
  const action = {
    tasks: '继续整改',
    room: '继续试答',
    report: '查看复盘',
    files: '补充材料',
    overview: '打开评审台',
  }[tab]
  return (
    <a className="wb-last-action card" href={'#/' + pathFor(p.id, tab)}>
      <div className="row apart">
        <span className="row">
          <Icon size={18} />
          接着上次准备
        </span>
        <small>
          {p.todos ? p.todos + ' 项待办' : p.count ? p.count - p.solved + ' 题待处理' : '准备中'}
        </small>
      </div>
      <strong className="clip">{p.title}</strong>
      <div className="wb-track">
        <i style={{ width: (p.count ? (p.solved / p.count) * 100 : 0) + '%' }} />
      </div>
      <span className="link">
        {action}
        <ArrowRight size={15} />
      </span>
    </a>
  )
}
export function Home() {
  const { state } = useViva()
  const { create, join } = useActions()
  const recent = state.projects.filter((p) => !p.sample).slice(0, 3)
  return (
    <div className="home frame">
      <Foyer />
      <TheatreDoors />
      <Gateways />
      {recent.length > 0 && (
        <section>
          <div className="section-head">
            <h2>最近项目</h2>
            <To path="projects">全部项目</To>
          </div>
          <div className="case-grid">
            {recent.map((p) => (
              <ProjectCard key={p.id} p={p} />
            ))}
            {recent.length === 1 && <ContinueWork project={recent[0]!} />}
            {recent.length < 3 && (
              <div className="wb-join-card card">
                <button type="button" onClick={create}>
                  <Plus size={21} />
                  <span>
                    导入新项目<small>从文档、视频或图片开始</small>
                  </span>
                  <ChevronRight size={16} />
                </button>
                <button type="button" onClick={join}>
                  <UserPlus size={21} />
                  <span>
                    加入队伍<small>输入队友给你的邀请码</small>
                  </span>
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
          </div>
        </section>
      )}
      <section>
        <div className="section-head">
          <h2>选择练习案例</h2>
          <To path="works">全部展品和讨论</To>
        </div>
        <CaseCards />
      </section>
      <Bulletin />
    </div>
  )
}
export function Projects() {
  const {
    state: { actor, projects, archived },
    run,
    show,
    busy,
    refresh,
  } = useViva()
  const [query, search] = useState('')
  const [type, filter] = useState<'all' | 'mine' | 'joined' | 'cases'>('all')
  const [order, sort] = useState('recent')
  const { create, join } = useActions()
  const list = projects.filter(
    (p) =>
      (type === 'all' ||
        (type === 'joined'
          ? !p.sample && p.creator !== actor.id
          : type === 'cases'
            ? p.sample
            : !p.sample && p.creator === actor.id)) &&
      (p.title + p.category + p.about).toLowerCase().includes(query.trim().toLowerCase()),
  )
  if (order === 'todos') list.sort((a, b) => b.todos - a.todos)
  if (order === 'title') list.sort((a, b) => a.title.localeCompare(b.title, 'zh-CN'))
  return (
    <>
      <div className="page-head">
        <div>
          <h1>项目空间</h1>
          <p>管理项目、材料和团队的答辩进度。</p>
        </div>
        <div className="row wrap">
          <To path="works/new">发布作品</To>
          <button className="btn" onClick={join}>
            <UserPlus size={17} />
            加入项目
          </button>
          <button className="btn primary" onClick={create}>
            <Plus size={19} />
            新建项目
          </button>
        </div>
      </div>
      <div className="toolbar">
        <Segments
          label="项目类型"
          items={[
            ['all', '全部 ' + projects.length],
            ['mine', '我创建的'],
            ['joined', '我加入的'],
            ['cases', '案例副本'],
          ]}
          value={type}
          choose={filter}
        />
        <div className="row">
          <label className="search">
            <Search size={17} />
            <input
              type="search"
              placeholder="搜索项目"
              aria-label="搜索项目"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <label className="select">
            <select aria-label="排序方式" value={order} onChange={(e) => sort(e.target.value)}>
              <option value="recent">最近更新</option>
              <option value="todos">待办最多</option>
              <option value="title">项目名称</option>
            </select>
            <ChevronDown size={14} />
          </label>
        </div>
      </div>
      {list.length ? (
        <div className="case-grid">
          {list.map((p) => (
            <ProjectCard key={p.id} p={p} />
          ))}
        </div>
      ) : projects.length > 0 ? (
        <Empty icon={Library} title="没有符合条件的项目" desc="换个关键词或筛选条件试试。" />
      ) : (
        <Empty
          icon={FolderOpen}
          title="从你的第一个项目开始"
          desc="准备好文档、路演材料或数据，就可以创建项目。"
        >
          <To path="works">先看看答辩案例</To>
        </Empty>
      )}
      <div className="sub-footer row apart">
        <span className="row">
          <Users size={15} />
          {actor.guest
            ? '注册可以保留访客记录，并邀请队友加入。'
            : '可在项目的团队整改页邀请同伴。'}
        </span>
        <button className="link" disabled={busy} onClick={refresh}>
          刷新列表
        </button>
      </div>
      {!!archived?.length && (
        <details className="card padded more archive-list">
          <summary>我的归档 · {archived.length}</summary>
          {archived.map((item) => (
            <div key={item.id} className="row">
              <div className="flex1">
                <h4 className="clip">{item.title}</h4>
                <small>
                  {item.members} 人 · {fmt(item.at, true)} 归档
                </small>
              </div>
              <button
                className="btn small"
                disabled={busy}
                onClick={() =>
                  show(
                    <Confirm
                      title="恢复这个项目？"
                      yes="恢复项目"
                      perform={async () => {
                        const s = await run({
                          op: 'restore',
                          pid: item.id,
                          archivedVersion: item.version,
                        })
                        if (s?.project) {
                          go(pathFor(s.project.id))
                          return true
                        }
                      }}
                    >
                      恢复「{item.title}」后，原有 {item.members}{' '}
                      位成员都能再次访问项目。原邀请码、公开摘要和广场留言不会恢复。
                    </Confirm>,
                  )
                }
              >
                <ArchiveRestore size={16} />
                恢复
              </button>
            </div>
          ))}
        </details>
      )}
    </>
  )
}
