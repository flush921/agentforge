import { useEffect, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Bookmark,
  Bell,
  ChartNoAxesCombined,
  ChevronRight,
  FolderOpen,
  GraduationCap,
  Lightbulb,
  MessagesSquare,
  Mic,
  NotebookPen,
  PanelsTopLeft,
  Search,
  Star,
  UsersRound,
  type LucideIcon,
} from 'lucide-react'
import { boards } from '@/defense/campus'
import { judge } from '@/defense/core'
import { exercises } from '@/defense/workshop'
import { pathFor } from '../client'
import { useViva, Empty, Face, To, fmt } from '../shared'
import { Miniature } from './art'
import { postPath, tagMatch } from './kit'

const gates = [
  ['practice', '答辩练习室', '选题试讲，回听与追问', 'mic', 'iris'],
  ['notes', '私人笔记', '从材料和提问中摘记', 'notebook', 'sun'],
  ['reviews', '同学互评', '给作品写一份建议', 'award', 'lake'],
  ['community', '问辩社区', '发帖、答疑、找伙伴', 'talk', 'jade'],
] as const
export function Gateways() {
  return (
    <section className="wb-gates" aria-label="问辩日常">
      {gates.map(([path, name, text, motif, color]) => (
        <a key={path} className={'wb-gate ink-' + color} href={'#/' + path}>
          <div>
            <h3>{name}</h3>
            <p>{text}</p>
            <ArrowRight size={17} />
          </div>
          <Miniature motif={motif} />
        </a>
      ))}
    </section>
  )
}
export function Bulletin() {
  const { state } = useViva()
  const [n, choose] = useState(0)
  const day = new Date()
  const q =
    exercises[
      (Math.floor(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) / 86400000) + n) %
        exercises.length
    ]!
  const posts = state.posts.filter((x) => x.board !== 'work').slice(0, 3)
  return (
    <section className="wb-bulletin">
      <div className="wb-two">
        <div className="card wb-panel stack">
          <div className="row apart">
            <h2>社区新鲜事</h2>
            <To path="community">进入社区</To>
          </div>
          {posts.map((p) => (
            <a className="wb-compact wb-news" href={'#/post/' + p.id} key={p.id}>
              <span className={'wb-badge ' + p.board}>
                {p.board === 'work' ? '展厅' : boards[p.board].name}
              </span>
              <div>
                <strong>{p.title}</strong>
                <small>
                  {p.author} · {p.at ? fmt(p.at) : '话题讨论'}
                </small>
              </div>
              <ChevronRight size={15} />
            </a>
          ))}
          {!posts.length && <p className="hint">正在打开社区…</p>}
        </div>
        <article className="wb-cue wb-daily">
          <div className="row apart wrap">
            <span className="row">
              <Lightbulb size={18} />
              每日一问
            </span>
            <button type="button" onClick={() => choose(n + 1)}>
              换一题
            </button>
          </div>
          <div className="stack tight" key={q.id}>
            <div className="row">
              <Face id={q.role} size={40} />
              <strong>
                {judge(q.role).name} · {judge(q.role).title}
              </strong>
            </div>
            <h2>{q.question}</h2>
          </div>
          <div className="row wrap apart">
            <span>
              {q.topic} · {q.level}
            </span>
            <a className="btn small" href={'#/practice/' + q.id}>
              试讲一分钟 <ArrowRight size={15} />
            </a>
          </div>
        </article>
      </div>
    </section>
  )
}
type Result = { title: string; path: string; type: string; icon: LucideIcon; body?: string }
const corners: Result[] = [
  { title: '答辩学院 · 课程书架', path: 'academy', type: '工具', icon: GraduationCap },
  { title: '问辩之路 · 训练地图与闯关', path: 'academy/trail', type: '工具', icon: PanelsTopLeft },
  { title: '资源库 · PPT 模板与清单', path: 'academy/library', type: '工具', icon: FolderOpen },
  { title: '学习足迹 · 练习记录', path: 'academy/record', type: '工具', icon: Star },
  { title: '项目空间', path: 'projects', type: '工具', icon: FolderOpen },
  { title: '答辩练习室', path: 'practice', type: '工具', icon: Mic },
  { title: '练习记录', path: 'practice/history', type: '工具', icon: GraduationCap },
  { title: '同题对照', path: 'practice/compare', type: '工具', icon: MessagesSquare },
  { title: '待加强的题', path: 'practice/again', type: '工具', icon: GraduationCap },
  { title: '示范笔记本', path: 'notes/examples', type: '工具', icon: BookOpen },
  { title: '笔记草稿箱', path: 'notes/drafts', type: '工具', icon: NotebookPen },
  { title: '我的笔记', path: 'notes', type: '工具', icon: NotebookPen },
  { title: '笔记模板库', path: 'notes/templates', type: '工具', icon: BookOpen },
  { title: '笔记关联视图', path: 'notes/links', type: '工具', icon: PanelsTopLeft },
  { title: '作品展厅', path: 'works', type: '工具', icon: PanelsTopLeft },
  { title: '路演排练室 · 试讲与团队接力', path: 'rehearse', type: '工具', icon: Mic },
  { title: '我当评委 · 反向答辩', path: 'rehearse/reverse', type: '工具', icon: MessagesSquare },
  { title: '回放与推演 · 分支重答', path: 'replay', type: '工具', icon: PanelsTopLeft },
  { title: '互评中心', path: 'reviews', type: '工具', icon: Star },
  { title: '收到的评价', path: 'reviews/received', type: '工具', icon: Star },
  { title: '答辩互助', path: 'community/defense', type: '工具', icon: MessagesSquare },
  { title: '校园同好', path: 'community/campus', type: '工具', icon: UsersRound },
  { title: '项目工坊', path: 'community/making', type: '工具', icon: Lightbulb },
  { title: '发布帖子', path: 'community/write', type: '工具', icon: MessagesSquare },
  { title: '找同好与组队', path: 'people', type: '工具', icon: UsersRound },
  { title: '消息中心', path: 'inbox', type: '工具', icon: Bell },
  { title: '个人成长', path: 'growth', type: '工具', icon: ChartNoAxesCombined },
  { title: '成就墙', path: 'growth/medals', type: '工具', icon: Star },
  { title: '活动日历', path: 'growth/calendar', type: '工具', icon: ChartNoAxesCombined },
  { title: '答辩档案', path: 'growth/answers', type: '工具', icon: GraduationCap },
  { title: '我的收藏夹', path: 'growth/saved', type: '工具', icon: Bookmark },
]
export function SearchAll() {
  const { state } = useViva()
  const [q, find] = useState('')
  const [type, pick] = useState('全部')
  const [study, open] = useState<Result[] | null>()
  useEffect(() => {
    let live = true
    void import('../academy/catalog').then(
      (m) => {
        if (live) open(m.catalog)
      },
      () => {
        if (live) open(null)
      },
    )
    return () => {
      live = false
    }
  }, [])
  const list: Result[] = [...corners]
  for (const p of state.projects)
    list.push({
      title: p.title,
      type: '项目',
      icon: FolderOpen,
      path: pathFor(p.id),
      body: p.about,
    })
  for (const n of state.campus.notes)
    if (!n.trash)
      list.push({
        title: n.title,
        body: n.book + ' ' + n.tags.join(' ') + ' ' + n.body,
        type: '笔记',
        icon: NotebookPen,
        path: 'notes/' + n.id,
      })
  for (const p of state.posts)
    list.push({
      title: p.title,
      body: [p.author, p.description, ...p.tags].join(' '),
      type: p.board === 'work' ? '作品' : '帖子',
      icon: p.board === 'work' ? PanelsTopLeft : MessagesSquare,
      path: postPath(p),
    })
  for (const q of exercises)
    list.push({
      title: q.question,
      body: q.topic + ' ' + judge(q.role).title,
      type: '题库',
      icon: Mic,
      path: 'practice/' + q.id,
    })
  for (const x of state.campus.profiles)
    list.push({
      title: x.name,
      body: x.tags.join(' ') + ' ' + x.bio,
      type: '同好',
      icon: UsersRound,
      path: 'people/' + x.id,
    })
  if (study) list.push(...study)
  const matches = list.filter((x) => tagMatch(q, x.title + ' ' + (x.body ?? '')))
  const all = [
    '全部',
    '工具',
    '项目',
    '课程',
    '资源',
    '闯关',
    '笔记',
    '作品',
    '帖子',
    '题库',
    '同好',
  ]
  const current = matches.filter((x) => type === '全部' || x.type === type)
  const start = !q.trim() && type === '全部'
  return (
    <div className="wb-space">
      <div className="page-head">
        <div>
          <h1>全站搜索</h1>
          <p>查找我的项目、笔记、学院课程和站内公开内容。按 Ctrl / ⌘ + K 随时打开。</p>
        </div>
      </div>
      <div className="wb-omni">
        <Search size={23} />
        <input
          autoFocus
          type="search"
          value={q}
          onChange={(e) => find(e.target.value)}
          aria-label="全站搜索"
          placeholder="输入问题、标题、作者或功能名称…"
        />
      </div>
      <div className="wb-categories">
        {all.map((x) => (
          <button key={x} aria-pressed={x === type} onClick={() => pick(x)}>
            {x}{' '}
            <span>
              {x === '全部' ? matches.length : matches.filter((m) => m.type === x).length}
            </span>
          </button>
        ))}
      </div>
      {study === null && <p className="hint">学院目录暂时无法加载，仍可搜索其他内容。</p>}
      {study === undefined && !start && <p className="hint">正在读取学院目录…</p>}
      {start && <h2>常用入口</h2>}
      <div className={start ? 'wb-grid wb-directory' : 'wb-two'}>
        {(start ? corners : current).map((x) => (
          <a className="wb-compact wb-panel card wb-lift" href={'#/' + x.path} key={x.path}>
            <span className="wb-square ink-jade">
              <x.icon size={19} />
            </span>
            <div>
              <strong>{x.title}</strong>
              {!start && <small>{x.type}</small>}
            </div>
            <ArrowUpRight size={15} />
          </a>
        ))}
      </div>
      {study !== undefined && !current.length && (
        <Empty title="没找到相关内容" desc="换个关键词，或者切换上方范围。" />
      )}
    </div>
  )
}
