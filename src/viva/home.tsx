import Image from 'next/image'
import { useState } from 'react'
import {
  Plus,
  Play,
  ChevronRight,
  ArrowUpRight,
  AudioLines,
  Users,
  FolderOpen,
  Files,
  Clock3,
  MoveRight,
  Search,
  UserPlus,
  Bookmark,
  Library,
  PanelTop,
  ArchiveRestore,
  ChevronDown,
} from 'lucide-react'
import { examples, judges, type Example, type Summary } from '@/defense/core'
import {
  useViva,
  To,
  Modal,
  Face,
  Empty,
  Avatar,
  fmt,
  Segments,
  IconButton,
  Confirm,
  go,
} from './shared'
import { useActions } from './import'
import { pathFor } from './client'
function MeetPanel({ id }: { id: number }) {
  const { busy, run, show } = useViva()
  const judge = judges[id]!
  return (
    <Modal title="认识模拟评委" width={410}>
      <div className="judge-card">
        <Face id={judge.id} size={100} />
        <h2>{judge.name}</h2>
        <span className="chip">
          {judge.title} · {judge.field}
        </span>
        <p>{judge.bio}</p>
        <button
          className="btn primary"
          disabled={busy}
          onClick={async () => {
            const s = await run({ op: 'example', sample: 'forge' })
            if (s?.project) {
              show(null)
              window.location.hash =
                '/' +
                pathFor(s.project.id, 'room', s.project.issues.find((q) => q.role === judge.id)?.id)
            }
          }}
        >
          练习这位评委的追问
          <MoveRight size={17} />
        </button>
      </div>
    </Modal>
  )
}
function Hero() {
  const { show, busy } = useViva()
  const { create, tryCase } = useActions()
  return (
    <section className="hero">
      <div className="hero-art">
        <Image
          src="/viva/panel.png"
          sizes="(max-width:760px) 100vw,(max-width:1320px) 65vw, 785px"
          alt="三位模拟评委在答辩厅等你"
          fill
          preload
        />
        {judges.map((j, i) => (
          <button
            type="button"
            key={j.id}
            aria-label={'认识' + j.title + j.name}
            onClick={() => show(<MeetPanel id={i} />)}
          >
            <span>
              {j.name} · {j.title}
            </span>
          </button>
        ))}
      </div>
      <div className="hero-copy">
        <div className="kicker">
          <AudioLines size={17} strokeWidth={2.5} />
          AI 项目预答辩
        </div>
        <h1>
          让你的项目
          <br />
          <em>
            经得起追问
            <svg viewBox="0 0 244 16" preserveAspectRatio="none" aria-hidden="true">
              <path fill="#8fdabb" d="M2 12Q95-6 223 6Q246 8 242 12T220 13Q118 7 5 16Q-2 16 2 12" />
            </svg>
          </em>
          。
        </h1>
        <p>上传项目材料，和三位 AI 评委来一场模拟答辩。</p>
        <div className="row hero-actions">
          <button className="btn primary" onClick={create}>
            <Plus size={20} />
            新建项目
          </button>
          <button className="btn" disabled={busy} onClick={() => tryCase('forge', 'room')}>
            <Play size={16} fill="currentColor" />
            体验模拟答辩
          </button>
        </div>
      </div>
    </section>
  )
}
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
                title={'打开' + item.title + '评审台'}
              >
                <div className="cover">
                  <Image
                    src={'/viva/' + item.id + '.png'}
                    alt=""
                    fill
                    sizes="(max-width:720px) 100vw,(max-width:1250px) 33vw,400px"
                  />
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
                  <a href={'#/community/' + post.id} className="link">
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
          {p.sample ? (
            <Image width={48} height={48} src={'/viva/' + p.sample + '.png'} alt="" />
          ) : (
            <FolderOpen size={22} />
          )}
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
export function Home() {
  const { state } = useViva()
  return (
    <div className="home">
      <Hero />
      {state.projects.length > 0 && (
        <section>
          <div className="section-head">
            <h2>最近项目</h2>
            <To path="projects">全部项目</To>
          </div>
          <div className="case-grid">
            {state.projects.slice(0, 3).map((p) => (
              <ProjectCard key={p.id} p={p} />
            ))}
          </div>
        </section>
      )}
      <section>
        <div className="section-head">
          <h2>精选答辩案例</h2>
          <To path="community">案例广场</To>
        </div>
        <CaseCards />
      </section>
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
          ? p.creator !== actor.id
          : type === 'cases'
            ? p.sample
            : p.creator === actor.id)) &&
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
          <To path="community">先看看答辩案例</To>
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
