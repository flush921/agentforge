import { useMemo, useState } from 'react'
import {
  Award,
  BookMarked,
  Bookmark,
  CalendarDays,
  Check,
  Compass,
  Feather,
  Flag,
  GraduationCap,
  Heart,
  LockKeyhole,
  MessagesSquare,
  Mic,
  NotebookPen,
  Star,
  UsersRound,
  type LucideIcon,
} from 'lucide-react'
import { type Snapshot } from '@/defense/core'
import { exercises } from '@/defense/workshop'
import { AnswerHistory } from '../community'
import { pathFor } from '../client'
import { Empty, Segments, To, fmt, useViva } from '../shared'
import { Hero, PostCard, Tabs, postPath } from './kit'
import { WorkCard } from './works'
import { Bench } from './bench'

const tabs = [
  ['growth', '成长概览'],
  ['growth/calendar', '活动日历'],
  ['growth/medals', '成就墙'],
  ['academy/record', '学习足迹'],
  ['growth/answers', '答辩档案'],
  ['growth/saved', '收藏夹'],
] as const
type Moment = { at: number; kind: string; title: string; path: string }
function history(s: Snapshot) {
  const list: Moment[] = []
  for (const x of s.recent)
    list.push({
      at: x.at,
      kind: '项目答辩',
      title: x.question,
      path: pathFor(x.project, 'report', x.id),
    })
  for (const n of s.campus.notes)
    if (!n.trash)
      list.push({ at: n.created, kind: '写笔记', title: n.title, path: 'notes/' + n.id })
  for (const r of s.campus.practice)
    list.push({
      at: r.at,
      kind: '独立试讲',
      title: exercises.find((x) => x.id === r.question)?.question ?? '练习题',
      path: 'practice/history',
    })
  for (const p of s.posts) {
    if (p.mine)
      list.push({
        at: p.at,
        kind: p.board === 'work' ? '分享作品' : '发帖',
        title: p.title,
        path: postPath(p),
      })
    for (const c of p.comments)
      if (c.mine)
        list.push({ at: c.at, kind: '参与讨论', title: c.text, path: postPath(p) + '/comments' })
  }
  for (const r of s.campus.ratings)
    if (r.uid === s.actor.id)
      list.push({ at: r.at, kind: '作品互评', title: r.strength, path: 'reviews/' + r.post })
  return list.sort((a, b) => b.at - a.at)
}
function milestones(s: Snapshot): [LucideIcon, string, string, number, number, string][] {
  const own = s.posts.filter((p) => p.mine)
  const notes = s.campus.notes.filter((n) => !n.trash)
  return [
    [Mic, '开口第一问', '完成一次题库自评', s.campus.practice.length, 1, 'practice'],
    [NotebookPen, '随手一记', '保存第一篇笔记', notes.length, 1, 'notes/new'],
    [
      BookMarked,
      '归纳有方',
      '创建三个笔记本',
      new Set(notes.map((n) => n.book)).size,
      3,
      'notes/books',
    ],
    [
      Compass,
      '带着出处',
      '留下三篇有来源的笔记',
      notes.filter((n) => n.source).length,
      3,
      'notes/links',
    ],
    [GraduationCap, '走进答辩厅', '提交一次项目回答', s.recent.length, 1, 'projects'],
    [
      UsersRound,
      '换个角度',
      '回答过三类评委的问题',
      new Set(s.recent.map((x) => x.role)).size,
      3,
      'projects',
    ],
    [
      Flag,
      '再来一轮',
      '完成一轮项目回答修订',
      s.recent.filter((x) => x.status === 'revised').length,
      1,
      'growth/answers',
    ],
    [
      Feather,
      '发起讨论',
      '发布一篇社区帖子',
      own.filter((x) => x.board !== 'work').length,
      1,
      'community/write',
    ],
    [
      MessagesSquare,
      '认真倾听',
      '在三篇不同的内容下留言',
      s.posts.filter((x) => x.comments.some((c) => c.mine)).length,
      3,
      'community',
    ],
    [
      Star,
      '同伴评委',
      '给一件作品写评价',
      s.campus.ratings.filter((r) => r.uid === s.actor.id).length,
      1,
      'reviews',
    ],
    [
      Heart,
      '帮到了同学',
      '有一个回答被楼主采纳',
      s.posts.filter((p) => p.accepted && p.comments.some((c) => c.mine && c.id === p.accepted))
        .length,
      1,
      'community/defense',
    ],
    [
      Award,
      '第一次参展',
      '公开一件自己的作品',
      own.filter((x) => x.board === 'work').length,
      1,
      'works/new',
    ],
  ]
}
function dayId(date: Date) {
  return date.getFullYear() + '-' + (date.getMonth() + 1) + '-' + date.getDate()
}
function recentLabel(at: number) {
  return new Date(at).toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' })
}
function Log({ items }: { items: Moment[] }) {
  return items.length ? (
    <div className="wb-log">
      {items.map((item, i) => (
        <a href={'#/' + item.path} key={item.at + '-' + i}>
          <span className="wb-badge">{item.kind}</span>
          <span>{item.title}</span>
          <small>{fmt(item.at)}</small>
        </a>
      ))}
    </div>
  ) : (
    <Empty
      icon={CalendarDays}
      title="还没有活动记录"
      desc="写一篇笔记、完成一次试讲或在社区里答一题，这里就会记下第一天。"
    >
      <To path="practice" bold>
        抽一道题
      </To>
    </Empty>
  )
}
function Calendar({ events, full }: { events: Moment[]; full?: boolean }) {
  const [now] = useState(() => new Date())
  const [chosen, pick] = useState('')
  const today = dayId(now)
  const counts = new Map<string, Moment[]>()
  events.forEach((x) => {
    const k = dayId(new Date(x.at))
    counts.set(k, [...(counts.get(k) ?? []), x])
  })
  const length = full ? 365 : 91
  const days = Array.from({ length }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1 - length + i)
    const key = dayId(d)
    return { key, day: d.getDay(), date: d, n: counts.get(key)?.length ?? 0 }
  })
  const first = (days[0]!.day + 6) % 7
  const focus = chosen || [...days].reverse().find((d) => d.n)?.key || today
  const selected = days.find((d) => d.key === focus)
  const active = days.filter((d) => d.n > 0)
  const columns = Math.ceil((length + first) / 7)
  return (
    <section className="card wb-panel stack">
      <div className="row apart wrap">
        <h2>近 {length} 天</h2>
        <div className="row wrap">
          <small>有记录的日子</small>
          <strong>{active.length} 天</strong>
          {!full && <To path="growth/calendar">全年</To>}
        </div>
      </div>
      <div
        className="wb-heat-scroll"
        ref={(el) => {
          if (el && !chosen) el.scrollLeft = el.scrollWidth
        }}
      >
        <div
          className="wb-heat"
          style={{
            gridTemplateColumns:
              'repeat(' + columns + ',minmax(' + (full ? '11px' : '13px') + ',1fr))',
          }}
        >
          {days.map(({ key, date, n }, i) => (
            <button
              key={key}
              className={'wb-day intensity-' + Math.min(n, 4)}
              style={{
                gridColumn: Math.floor((first + i) / 7) + 1,
                gridRow: ((first + i) % 7) + 1,
              }}
              aria-label={date.toLocaleDateString('zh-CN') + ' · ' + n + ' 项活动'}
              title={date.toLocaleDateString('zh-CN') + ' · ' + n + ' 项活动'}
              aria-pressed={key === focus}
              onClick={() => pick(key)}
            />
          ))}
        </div>
      </div>
      <div className="row wrap apart">
        <small>{recentLabel(days[0]!.date.getTime())} 至今天</small>
        <div className="wb-heat-key">
          <small>少</small>
          {[0, 1, 2, 3, 4].map((i) => (
            <i key={i} className={'intensity-' + i} />
          ))}
          <small>多</small>
        </div>
      </div>
      {selected && (
        <div className="stack tight">
          <strong>
            {recentLabel(selected.date.getTime())} · {selected.n} 项活动
          </strong>
          {selected.n ? <Log items={counts.get(focus) ?? []} /> : <small>这天没有记录。</small>}
        </div>
      )}
      {full && (
        <p className="hint">
          按本地日期，统计当前保留的笔记、发言、作品、评价、可见项目答辩与最近 200
          次独立试讲。删除记录后会同步调整。
        </p>
      )}
    </section>
  )
}
function Awards({ list }: { list: ReturnType<typeof milestones> }) {
  return (
    <div className="wb-grid wb-awards">
      {list.map(([Icon, title, goal, done, total, link], i) => (
        <a
          key={title}
          className={
            'card wb-medal wb-lift ink-' +
            ['jade', 'sun', 'lake', 'rose', 'iris'][i % 5] +
            (done >= total ? ' unlocked' : '')
          }
          href={'#/' + link}
        >
          <div>
            <span>
              <Icon size={25} />
            </span>
          </div>
          <div className="flex1 stack tight">
            <h3>{title}</h3>
            <small>{goal}</small>
            <div className="wb-track">
              <i style={{ width: Math.min((done / total) * 100, 100) + '%' }} />
            </div>
            <small className="row">
              {done >= total ? (
                <>
                  <Check size={14} />
                  已达成
                </>
              ) : (
                <>
                  <LockKeyhole size={13} />
                  {done} / {total}
                </>
              )}
            </small>
          </div>
        </a>
      ))}
    </div>
  )
}
function Collection() {
  const { state } = useViva()
  const [mode, set] = useState<'posts' | 'works' | 'questions' | 'likes'>(() =>
    state.posts.some((x) => x.saved && x.board !== 'work')
      ? 'posts'
      : state.posts.some((x) => x.saved)
        ? 'works'
        : state.campus.bookmarks.length
          ? 'questions'
          : 'posts',
  )
  const list = state.posts.filter((x) =>
    mode === 'likes'
      ? x.liked
      : x.saved && (mode === 'works' ? x.board === 'work' : x.board !== 'work'),
  )
  return (
    <div className="stack">
      <div className="wb-feed-bar">
        <h2>我的收藏夹</h2>
        <Segments
          label="收藏内容"
          value={mode}
          choose={set}
          items={[
            ['posts', '帖子'],
            ['works', '作品'],
            ['questions', '练习题'],
            ['likes', '赞过的'],
          ]}
        />
      </div>
      {mode === 'questions' ? (
        state.campus.bookmarks.length ? (
          <div className="wb-grid">
            {exercises
              .filter((x) => state.campus.bookmarks.includes(x.id))
              .map((q) => (
                <a className="card wb-panel stack wb-lift" key={q.id} href={'#/practice/' + q.id}>
                  <small>
                    {q.level} · {q.topic}
                  </small>
                  <h3>{q.question}</h3>
                  <span className="link">开始练习</span>
                </a>
              ))}
          </div>
        ) : (
          <Empty title="还没有收藏的练习题">
            <To path="practice">浏览题库</To>
          </Empty>
        )
      ) : list.length ? (
        <div className={mode === 'works' ? 'wb-grid' : 'wb-two'}>
          {list.map((p) =>
            p.board === 'work' ? <WorkCard key={p.id} p={p} /> : <PostCard p={p} key={p.id} />,
          )}
        </div>
      ) : (
        <Empty icon={Bookmark} title="还没有收藏到这里的内容">
          <To path={mode === 'works' ? 'works' : 'community'}>去看看</To>
        </Empty>
      )}
    </div>
  )
}
export function GrowthCenter() {
  const {
    state,
    route: { item },
  } = useViva()
  const events = useMemo(() => history(state), [state])
  const medals = milestones(state)
  const done = medals.filter((x) => x[3] >= x[4]).length
  const upcoming = medals.filter((x) => x[3] < x[4]).slice(0, 3)
  const mine = state.campus.notes.filter((x) => !x.trash)
  const links = [
    [Mic, '独立试讲', state.campus.practice.length, 'practice/history'],
    [GraduationCap, '项目回答', state.recent.length, 'growth/answers'],
    [NotebookPen, '私人笔记', mine.length, 'notes'],
    [Award, '达成成就', done + ' / ' + medals.length, 'growth/medals'],
  ] as const
  return (
    <div className="wb-space">
      <Hero
        motif={item === 'medals' ? 'award' : 'compass'}
        label="我的成长"
        title={
          item === 'medals'
            ? '每一步都有迹可循'
            : item === 'answers'
              ? '回看每一轮回答'
              : item === 'saved'
                ? '值得再看一遍'
                : item === 'calendar'
                  ? '那些认真做事的日子'
                  : state.actor.guest
                    ? '留下第一次练习'
                    : '你好，' + state.actor.name
        }
        desc={
          item === 'medals'
            ? '根据保留的实际记录解锁。点亮或未点亮的徽章都能带你回到对应内容。'
            : '记录你的试讲、项目回答、笔记和互助经历。个人练习与项目答辩分开统计。'
        }
      >
        <To path={state.actor.guest ? 'practice' : 'people/' + state.actor.id}>
          {state.actor.guest ? '开始一次试讲' : '我的公开主页'}
        </To>
        <To path="reviews/received">收到的评价</To>
        <To path="inbox">互动消息</To>
      </Hero>
      <Tabs label="我的成长" links={tabs} current={item ? 'growth/' + item : 'growth'} />
      {item === 'answers' ? (
        <AnswerHistory />
      ) : item === 'calendar' ? (
        <Calendar events={events} full />
      ) : item === 'saved' ? (
        <Collection />
      ) : item === 'medals' ? (
        <Awards list={medals} />
      ) : (
        <>
          <div className="wb-statline">
            {links.map(([Icon, name, n, path]) => (
              <a key={path} className="card wb-lift" href={'#/' + path}>
                <Icon size={24} />
                <span>
                  <small>{name}</small>
                  <strong>{n}</strong>
                </span>
              </a>
            ))}
          </div>
          <Bench>
            <To path="academy/record">查看学习足迹</To>
            <To path="replay">回看项目排练</To>
          </Bench>
          <div className="wb-two">
            <Calendar events={events} />
            <div className="card wb-panel stack">
              <div className="row apart">
                <h2>最近活动</h2>
                <To path="growth/answers">答辩记录</To>
              </div>
              <Log items={events.slice(0, 7)} />
            </div>
          </div>
          <div className="row apart">
            <h2>{upcoming.length ? '下一枚徽章' : '全部达成'}</h2>
            <To path="growth/medals">成就墙</To>
          </div>
          <Awards list={upcoming.length ? upcoming : medals.slice(0, 3)} />
        </>
      )}
    </div>
  )
}
