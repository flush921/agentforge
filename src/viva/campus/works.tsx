import { useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  Eye,
  FolderOpen,
  GalleryVerticalEnd,
  GraduationCap,
  MessageSquarePlus,
  Pencil,
  RefreshCw,
  Send,
  Star,
  Trash2,
} from 'lucide-react'
import type { Post } from '@/defense/core'
import { criteria, mean, score, type Critique, type Ink } from '@/defense/campus'
import { Avatar, Confirm, Empty, Field, IconButton, Segments, To, go, useViva } from '../shared'
import { useActions } from '../import'
import { Login } from '../account'
import { CaseArt } from '../case-art'
import { pathFor } from '../client'
import {
  Author,
  Back,
  Follow,
  Hero,
  Missing,
  Palette,
  PostCard,
  Reactions,
  SearchBox,
  SignIn,
  StartPost,
  Tabs,
  Tags,
  TagsField,
  TakeNote,
  tagList,
  tagMatch,
  useCampus,
  usePageDraft,
} from './kit'
import { Comments, CopyLink, RemovePost } from './forum'
import { Miniature } from './art'
import { Bring } from './bring'
import { Exhibit } from './exhibit'

const workTabs = [
  ['works', '全部作品'],
  ['works/featured', '精选案例'],
  ['works/shared', '同学作品'],
  ['works/mine', '我的展位'],
  ['reviews', '互评中心'],
] as const
function WorkTabs({ current }: { current: string }) {
  const { refresh, busy } = useViva()
  return (
    <Tabs
      links={workTabs}
      label="展厅分区"
      current={current}
      action={
        <IconButton label="刷新作品与评价" icon={RefreshCw} onClick={refresh} disabled={busy} />
      }
    />
  )
}
function useWorks() {
  const {
    state: { actor, posts, campus },
  } = useViva()
  const works = posts.filter((x) => x.board === 'work')
  const feedback = (id: string) => campus.ratings.filter((r) => r.post === id)
  const myRating = (id: string) => feedback(id).find((r) => r.uid === actor.id)
  const average = (id: string) => mean(feedback(id).map(score))
  return { works, feedback, myRating, average }
}
function WorkCover({ p }: { p: Post }) {
  return (
    <div className={'wb-work-cover ink-' + (p.exhibit?.color ?? 'jade')}>
      {p.example ? <CaseArt id={p.example} /> : <Miniature motif="stage" />}
      <span>
        {p.example
          ? p.example === 'forge'
            ? '真实复盘'
            : '练习案例'
          : (p.exhibit?.category ?? '同学作品')}
      </span>
    </div>
  )
}
export function WorkCard({ p }: { p: Post }) {
  const { feedback, average, myRating } = useWorks()
  const rows = feedback(p.id)
  return (
    <article className="card wb-work-card">
      <a href={'#/works/' + p.id}>
        <WorkCover p={p} />
        <div className="wb-work-copy">
          <div className="row apart">
            <h3>{p.title}</h3>
            <ArrowUpRight size={18} />
          </div>
          <p>{p.description}</p>
          <Tags items={p.tags} />
        </div>
      </a>
      <div className="wb-card-foot">
        <div className="row apart wrap">
          <Author p={p} />
          {rows.length > 0 && (
            <span className="wb-score">
              <Star size={15} fill="currentColor" />
              {average(p.id).toFixed(1)} · {rows.length} 人
            </span>
          )}
        </div>
        <div className="row apart wrap">
          <Reactions p={p} />
          <a className="link" href={'#/reviews/' + p.id}>
            {p.mine ? '收到的评价' : myRating(p.id) ? '我的评价' : '写评价'}
            <ChevronRight size={14} />
          </a>
        </div>
      </div>
    </article>
  )
}
export function Works() {
  const { route, state } = useViva()
  const { works } = useWorks()
  const { item, detail } = route
  if (route.section === 'reviews') {
    return !item || item === 'sent' || item === 'received' ? <Gallery /> : <Reviews key={item} />
  }
  if (item === 'new') return <SelectWork />
  if (item === 'publish') {
    if (state.actor.guest) return <SignIn title="登录后发布公开作品" />
    const project = state.project
    if (!project || detail !== project.id || project.creator !== state.actor.id)
      return <Missing path="works" label="返回展厅" />
    return (
      <Publish
        key={project.id}
        old={works.find((x) => x.ownProject === project.id)}
        project={project.title}
      />
    )
  }
  const p = works.find((w) => w.id === item)
  if (p) return <WorkPage key={p.id} p={p} />
  if (item && !['mine', 'shared', 'featured'].includes(item))
    return <Missing path="works" label="返回展厅" />
  return <Gallery />
}
function Gallery() {
  const {
    route: { item, section },
    state: { actor },
  } = useViva()
  const reviews = section === 'reviews'
  const bar = useRef<HTMLDivElement>(null)
  const [query, find] = useState('')
  const [sort, order] = useState<'new' | 'rated' | 'unrated'>('new')
  const { works, feedback, average } = useWorks()
  const list = works.filter(
    (p) =>
      (!item || (item === 'mine' ? p.mine : item === 'shared' ? !p.example : p.example)) &&
      tagMatch(
        query,
        [p.title, p.author, p.description, p.exhibit?.category, ...p.tags].join(' '),
      ) &&
      (sort !== 'unrated' || !feedback(p.id).length),
  )
  list.sort((a, b) =>
    sort === 'rated' ? average(b.id) - average(a.id) || b.at - a.at : b.at - a.at,
  )
  return (
    <div className="wb-space">
      <Exhibit
        works={works}
        reviewing={reviews}
        browse={() =>
          requestAnimationFrame(() =>
            bar.current?.scrollIntoView({
              block: 'start',
              behavior: matchMedia('(prefers-reduced-motion:reduce)').matches
                ? 'instant'
                : 'smooth',
            }),
          )
        }
      />
      <div ref={bar}>
        <WorkTabs current={reviews ? 'reviews' : item ? 'works/' + item : 'works'} />
      </div>
      {reviews ? (
        <Reviews />
      ) : (
        <>
          <div className="wb-feed-bar">
            <SearchBox value={query} set={find} placeholder="找项目、作者、领域…" />
            <Segments
              label="作品排序"
              value={sort}
              choose={order}
              items={[
                ['new', '最新'],
                ['rated', '口碑'],
                ['unrated', '等首评'],
              ]}
            />
          </div>
          {list.length ? (
            <div className="wb-grid">
              {list.map((p) => (
                <WorkCard key={p.id} p={p} />
              ))}
            </div>
          ) : item === 'mine' && actor.guest ? (
            <SignIn />
          ) : (
            <Empty
              icon={GalleryVerticalEnd}
              title={
                query
                  ? '没有匹配的作品'
                  : item === 'mine'
                    ? '为你的项目保留一个展位'
                    : '还没有符合条件的作品'
              }
              desc="可以先逛精选案例，或者把自己的一个项目介绍给大家。"
            >
              <div className="row wrap">
                <a className="btn" href="#/works/featured">
                  逛精选案例
                </a>
                <StartPost to="works/new" label="发布作品" />
              </div>
            </Empty>
          )}
        </>
      )}
    </div>
  )
}
function SelectWork() {
  const {
    state: { projects, actor },
  } = useViva()
  const { works } = useWorks()
  const own = projects.filter((p) => p.creator === actor.id)
  if (actor.guest)
    return <SignIn title="登录后发布作品" desc="可以先用访客身份创建项目，注册新账号后再公开。" />
  return (
    <div className="wb-space">
      <Back to="works">作品展厅</Back>
      <Hero
        motif="stage"
        label="申请展位"
        title="选一个你创建的项目"
        desc="下一步单独填写公开介绍。项目原件、队员身份、笔记和作答记录不会自动展示。"
      />
      <div className="wb-grid">
        {own.map((p) => {
          const old = works.find((w) => w.ownProject === p.id)
          return (
            <a key={p.id} href={'#/works/publish/' + p.id} className="card wb-panel stack wb-lift">
              <div className="row apart">
                <FolderOpen size={24} />
                <span className="wb-badge">
                  {old ? '已公开' : p.sample ? '练习副本' : '私有项目'}
                </span>
              </div>
              <h3>{p.title}</h3>
              <small>{old ? '展位 · ' + old.title : '仅限创建者登记'}</small>
              <span className="link">
                {old ? '更新展位' : '填写公开介绍'}
                <ArrowRight size={15} />
              </span>
            </a>
          )
        })}
        <a className="card wb-panel stack wb-lift" href="#/projects">
          <GraduationCap size={25} />
          <h3>回到项目空间</h3>
          <p>可以创建新项目，或整理你已有的材料。</p>
          <span className="link">
            打开项目空间
            <ArrowRight size={15} />
          </span>
        </a>
      </div>
    </div>
  )
}
function Publish({ old, project }: { old?: Post; project: string }) {
  const {
    state: { project: p, actor },
    busy,
    run,
    notify,
  } = useViva()
  const [ok, confirm] = useState(false)
  const { draft, save, clear, hint } = usePageDraft('exhibit:' + p!.id + ':' + (old?.at ?? 0), {
    title: old?.title ?? '',
    description: old?.description ?? '',
    category: old?.exhibit?.category ?? '',
    color: old?.exhibit?.color ?? ('jade' as Ink),
    approach: old?.exhibit?.approach ?? '',
    request: old?.exhibit?.request ?? '',
    tags: old?.tags.join(' ') ?? '',
  })
  const { title, description, category, approach, color, tags, request } = draft
  return (
    <div className="wb-space">
      <Back to="works/new">选择其他项目</Back>
      <div className="page-head">
        <div>
          <h1>{old ? '更新公开作品' : '发布作品'}</h1>
          <p>来源项目 · {project}（仅自己可见）</p>
        </div>
        <small>{hint}</small>
      </div>
      <form
        className="wb-columns"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!ok || !title.trim() || !description.trim() || !category.trim())
            return notify('请填写公开标题、领域和介绍，确认分享范围。', true)
          const next = await run({
            op: 'share',
            title,
            description,
            exhibit: { category, approach, color, tags: tagList(tags), request },
          })
          if (next?.savedId) {
            clear()
            go('works/' + next.savedId)
            notify(old ? '公开介绍已更新' : '作品已发布到展厅')
          }
        }}
      >
        <div className="card wb-panel stack">
          <Field label="公开标题">
            <input
              required
              maxLength={48}
              placeholder="作品名称或一次实践的标题"
              value={title}
              onChange={(e) => save({ title: e.target.value })}
            />
          </Field>
          <Field label="领域">
            <input
              required
              maxLength={20}
              placeholder="例如 无障碍教育"
              value={category}
              onChange={(e) => save({ category: e.target.value })}
            />
          </Field>
          <Field label="作品介绍" desc="面向谁？解决了什么？">
            <textarea
              required
              rows={5}
              maxLength={1200}
              value={description}
              onChange={(e) => save({ description: e.target.value })}
            />
          </Field>
          <Field label="关键做法" desc="可选">
            <textarea
              rows={4}
              placeholder="挑最有意思的一步，讲讲为什么这样做。"
              maxLength={600}
              value={approach}
              onChange={(e) => save({ approach: e.target.value })}
            />
          </Field>
          <Field label="希望大家重点看哪里" desc="可选">
            <textarea
              rows={3}
              maxLength={280}
              value={request}
              onChange={(e) => save({ request: e.target.value })}
            />
          </Field>
          <TagsField value={tags} set={(tags) => save({ tags })} />
          <div className="row wrap">
            <strong>展位配色</strong>
            <Palette color={color} set={(color) => save({ color })} />
          </div>
        </div>
        <aside className="stack wb-sticky">
          <div className="card wb-panel stack">
            <h3 className="row">
              <Eye size={17} />
              公开预览
            </h3>
            <div className={'wb-work-cover ink-' + color}>
              <Miniature motif="stage" />
              <span>{category || '项目领域'}</span>
            </div>
            <h2>{title || '你的公开标题'}</h2>
            <div className="row">
              <Avatar name={actor.name} />
              {actor.name}
            </div>
            <p className="wb-excerpt">{description || '作品介绍'}</p>
            <Tags items={tagList(tags)} />
            <small>
              以上内容、关键做法和提问将向本站访客展示。原始材料与团队记录保持私有。
              {old ? '更新后保留已有评论和评价。' : ''}
            </small>
            <label className="row start wb-consent">
              <input
                type="checkbox"
                required
                checked={ok}
                onChange={(e) => confirm(e.target.checked)}
              />
              已取得团队同意，确认填写的内容可以公开。
            </label>
            <button className="btn primary" disabled={busy}>
              <Send size={16} />
              {old ? '确认更新' : '确认公开'}
            </button>
          </div>
        </aside>
      </form>
    </div>
  )
}
function WorkPage({ p }: { p: Post }) {
  const { state, busy } = useViva()
  const { tryCase } = useActions()
  const linked = state.posts.filter((x) => x.work === p.id)
  const exhibit = p.exhibit
  return (
    <div className="wb-space">
      <div className="row apart wrap">
        <Back to="works">作品展厅</Back>
        <div className="row wrap">
          <CopyLink p={p} />
          {p.ownProject && (
            <>
              <a className="btn small" href={'#/works/publish/' + p.ownProject}>
                <Pencil size={15} />
                编辑展位
              </a>
              <RemovePost p={p} />
            </>
          )}
        </div>
      </div>
      <div className={'wb-showcase ink-' + (exhibit?.color ?? 'jade')}>
        <div className="stack">
          <div className="wb-kicker">
            <i />
            {p.example ? '问辩精选' : '同学作品'}　/　{exhibit?.category ?? '项目经验'}
          </div>
          <h1>{p.title}</h1>
          <Tags items={p.tags} />
          <div className="row wrap">
            <Author p={p} />
            {p.uid && <Follow id={p.uid} />}
          </div>
        </div>
        <WorkCover p={p} />
      </div>
      <div className="wb-columns">
        <div className="stack">
          <article className="card wb-panel wb-sheet stack">
            <h2>作品介绍</h2>
            <p className="wb-long">{p.description}</p>
            {exhibit?.approach && (
              <>
                <h3>关键做法</h3>
                <p className="wb-long">{exhibit.approach}</p>
              </>
            )}
            {exhibit?.request && (
              <blockquote className="wb-prompt">
                <strong>给看展同学的一个问题</strong>
                <p>{exhibit.request}</p>
                <Bring seed={exhibit.request} role="product" />
              </blockquote>
            )}
            <div className="row apart wrap wb-article-bottom">
              <Reactions p={p} detail />
              <TakeNote
                title={p.title}
                body={'## 值得借鉴的做法\n\n## 给自己项目的一问\n' + (exhibit?.request ?? '')}
                source={{ type: 'post', post: p.id }}
                book="作品观察"
                tags={p.tags}
              />
            </div>
          </article>
          {!!linked.length && (
            <section className="stack">
              <h2>关联讨论</h2>
              {linked.map((x) => (
                <PostCard key={x.id} p={x} />
              ))}
            </section>
          )}
          <Comments p={p} />
        </div>
        <aside className="stack">
          <RatingSummary p={p} />
          <div className="card wb-panel stack">
            <h3>继续探索</h3>
            {p.example && (
              <button
                className="btn primary"
                disabled={busy}
                onClick={() => p.example && tryCase(p.example)}
              >
                进入练习案例 <ArrowRight size={16} />
              </button>
            )}
            {(p.example || p.mine) && (
              <a className="btn" href={'#/community/write/' + p.id}>
                <MessageSquarePlus size={16} />
                关联作品发帖
              </a>
            )}
            {p.ownProject && <To path={pathFor(p.ownProject)}>打开私有工作室</To>}
            {p.uid && <To path={'people/' + p.uid}>访问作者主页</To>}
            <small>
              {p.example ? '练习记录只写入你的项目副本。' : '这里展示作者主动公开的内容。'}
            </small>
          </div>
        </aside>
      </div>
    </div>
  )
}
const reviewPrompts = [
  '写下最需要这件作品的人，以及他今天怎么处理同一件事。',
  '挑一项常见做法和这件作品并排比较。哪一个具体步骤变了？',
  '指出一个你没看懂的处理环节。想请作者补一张流程图，还是演示一次失败？',
  '用一句话复述使用过程。你从哪一步开始需要猜测？',
]
function RubricMap({ values, summary = false }: { values: number[]; summary?: boolean }) {
  const points = (v: number[]) =>
    [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ].map(([x, y], i) => [135 + 13 * x! * v[i]!, 95 + 13 * y! * v[i]!] as const)
  const polygon = (v: number[]) =>
    points(v)
      .map((p) => p.join(','))
      .join(' ')
  const complete = values.every(Boolean)
  const min = values.indexOf(Math.min(...values))
  const count = values.filter(Boolean).length
  return (
    <div className={'wb-radar' + (summary ? ' wb-radar-summary' : '')}>
      <svg
        viewBox="0 0 270 190"
        role="img"
        aria-label={criteria
          .map(([name], i) => name + ' ' + (values[i]?.toFixed(1) || '待评'))
          .join('，')}
      >
        {[5, 4, 3, 2, 1].map((n) => (
          <polygon
            key={n}
            points={polygon([n, n, n, n])}
            fill={n % 2 ? '#f9fffb' : '#eaf5ef'}
            stroke="#b1cec4"
          />
        ))}
        <path d="M135 30v130M70 95h130" stroke="#8db2a6" strokeDasharray="3 4" />
        {complete && (
          <polygon
            points={polygon(values)}
            fill="#239b7d42"
            stroke="#16836b"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        )}
        {points(values).map(([x, y], i) =>
          values[i] ? (
            <circle key={i} cx={x} cy={y} r="4" fill="#13755e" stroke="#fff" strokeWidth="1.6" />
          ) : null,
        )}
        {[
          [135, 16],
          [235, 95],
          [135, 176],
          [35, 95],
        ].map(([x, y], i) => (
          <text
            key={i}
            x={x}
            y={y}
            fill="#24574b"
            fontSize="13"
            textAnchor="middle"
            dominantBaseline="central"
          >
            {criteria[i]![0]}
          </text>
        ))}
      </svg>
      {!summary && (
        <div className="stack">
          <small>我的评价草稿 · 已评 {count} / 4 项</small>
          <strong>
            {complete ? '四项均分 ' + mean(values).toFixed(1) + ' / 5' : '给每一项点亮星星'}
          </strong>
          <p>
            {!complete
              ? '如果作品介绍里缺少关键信息，把你最想追问的地方写给作者。'
              : Math.min(...values) === Math.max(...values)
                ? '四项分数相同。想一想，哪一处具体细节最影响你的判断？'
                : reviewPrompts[min]}
          </p>
        </div>
      )}
    </div>
  )
}
const viewingGuide = {
  forge: [
    '找一条审校意见',
    '它要求补充什么？修订稿里，哪一句真的因此变了？',
    '再想一想，如果去掉审校，哪一处结果最有可能不同？',
  ],
  water: [
    '选两栋情况不同的楼',
    '一栋楼恰好放假，另一栋楼照常使用。哪条数据还能放在一起比较？',
    '建议作者补一个具体的对照条件，比如住校人数或同一教学周。',
  ],
  voice: [
    '盯住一句关键的字幕',
    '试读“这次作业不可以组队”。漏掉哪个字，会让同学做出完全相反的决定？',
    '除了指出识别错误，还可以想想看字幕的同学能怎样及时获得纠正。',
  ],
}
function RatingSummary({ p, link = true }: { p: Post; link?: boolean }) {
  const { feedback, average, myRating } = useWorks()
  const list = feedback(p.id)
  const guide = p.example
    ? viewingGuide[p.example]
    : [
        '回忆第一眼看作品的时候',
        '你原本期待下一步发生什么？作品实际给了什么反馈？',
        '试着给作者一个今天就能动手调整的小建议。',
      ]
  return (
    <section className="card wb-panel stack">
      <div className="row apart">
        <h3>同学评价</h3>
        <small>{list.length} 人参与</small>
      </div>
      {!!list.length ? (
        <div className="wb-rating-stats">
          <RubricMap summary values={criteria.map((_, i) => mean(list.map((c) => c.values[i]!)))} />
          <div className="wb-total">
            <b>{average(p.id).toFixed(1)}</b> / 5
          </div>
          {criteria.map(([name], i) => {
            const v = mean(list.map((c) => c.values[i]!))
            return (
              <div key={name}>
                <span>{name}</span>
                <div>
                  <i style={{ width: v * 20 + '%' }} />
                </div>
                <strong>{v.toFixed(1)}</strong>
              </div>
            )
          })}
        </div>
      ) : !link && !p.mine ? (
        <div className="stack">
          <p className="hint">还没有公开评分，你可以先从这里看。</p>
          <div className="wb-review-tip">
            <strong>{guide[0]}</strong>
            <p>{guide[1]}</p>
          </div>
          <p className="hint">{guide[2]}</p>
        </div>
      ) : (
        <div className="stack">
          <p className="hint">暂无公开评分，先从这四点看作品。</p>
          {criteria.map(([name, query]) => (
            <div key={name} className="wb-review-tip">
              <strong>{name}</strong>
              <small>{query}</small>
            </div>
          ))}
        </div>
      )}
      {link && (
        <a className="btn primary" href={'#/reviews/' + p.id}>
          <Star size={16} />
          {p.mine ? '查看反馈' : myRating(p.id) ? '查看与修改评价' : '评价这件作品'}
        </a>
      )}
    </section>
  )
}
function ReviewCard({ item: r, forWork = false }: { item: Critique; forWork?: boolean }) {
  const { state } = useViva()
  const work = state.posts.find((x) => x.id === r.post)
  return (
    <article className="card wb-panel stack">
      {!forWork && work && <To path={'reviews/' + r.post}>{work.title}</To>}
      <div className="row apart wrap">
        <Author p={{ uid: r.uid, author: r.name, at: r.at }} />
        <span className="wb-score">
          <Star size={16} fill="currentColor" />
          {score(r).toFixed(1)}
        </span>
      </div>
      <div className="wb-tags">
        {criteria.map(([label], i) => (
          <span key={label}>
            {label} {r.values[i]}
          </span>
        ))}
      </div>
      <div className="stack tight">
        <strong>值得保留</strong>
        <p className="wb-long">{r.strength}</p>
      </div>
      <div className="stack tight">
        <strong>下一步建议</strong>
        <p className="wb-long">{r.advice}</p>
      </div>
      {work?.mine && (
        <div className="row wrap">
          <TakeNote
            title={'互评 · ' + work.title}
            body={'## 值得保留\n' + r.strength + '\n\n## 建议\n' + r.advice + '\n\n## 计划怎么改\n'}
            book="互评反馈"
            source={{ type: 'post', post: work.id }}
            label="存为改进笔记"
          />
          {work.ownProject && <Bring seed={r.advice} task={work.ownProject} />}
        </div>
      )}
    </article>
  )
}
function Rubric({ p, old }: { p: Post; old?: Critique }) {
  const {
    act,
    state: { actor },
    show,
    busy,
    notify,
  } = useCampus()
  const { draft, save, clear, hint } = usePageDraft('review:' + p.id + ':' + (old?.at ?? 0), {
    values: old?.values ?? ([0, 0, 0, 0] as Critique['values']),
    strength: old?.strength ?? '',
    advice: old?.advice ?? '',
  })
  if (p.mine) return <div className="callout">这里汇集同学们给你的反馈。作者本人不参与评分。</div>
  const levels = ['待说明', '不太清楚', '基本清楚', '有说服力', '很出色']
  return (
    <form
      className="card wb-panel stack"
      onSubmit={async (e) => {
        e.preventDefault()
        if (actor.guest) return show(<Login />)
        if (!draft.values.every(Boolean) || !draft.advice.trim() || !draft.strength.trim())
          return notify('请为四个维度打分，并写下亮点和建议。', true)
        if (await act({ kind: 'rating', post: p.id, ...draft })) {
          clear()
          notify(old ? '评价已更新' : '已提交公开评价')
        }
      }}
    >
      <div className="row apart wrap">
        <h2>{old ? '修改我的评价' : actor.guest ? '先试着评一评' : '写一份评价'}</h2>
        <small>{hint}</small>
      </div>
      <p className="hint">根据能看到的作品介绍作答。分数只用于同学互评，不代表比赛成绩。</p>
      {criteria.map(([name, query], i) => (
        <div className="wb-criterion" key={name}>
          <div>
            <strong>{name}</strong>
            <small>{query}</small>
          </div>
          <div className="wb-stars" role="group" aria-label={name}>
            {levels.map((level, n) => (
              <button
                key={level}
                type="button"
                aria-label={name + ' ' + (n + 1) + ' 星 ' + level}
                aria-pressed={draft.values[i] === n + 1}
                className={n < draft.values[i]! ? 'on' : ''}
                title={level}
                onClick={() => {
                  const values: Critique['values'] = [...draft.values]
                  values[i] = n + 1
                  save({ values })
                }}
              >
                <Star fill={n < draft.values[i]! ? 'currentColor' : 'none'} size={23} />
              </button>
            ))}
            <small>{levels[draft.values[i]! - 1] ?? '点星评分'}</small>
          </div>
        </div>
      ))}
      <RubricMap values={draft.values} />
      <Field label="值得保留的地方">
        <textarea
          required
          maxLength={400}
          rows={3}
          placeholder="我最喜欢哪一处？为什么？"
          value={draft.strength}
          onChange={(e) => save({ strength: e.target.value })}
        />
      </Field>
      <Field label="下一步建议">
        <textarea
          required
          maxLength={400}
          rows={3}
          placeholder="下次可以先试试……"
          value={draft.advice}
          onChange={(e) => save({ advice: e.target.value })}
        />
      </Field>
      <div className="row wrap apart">
        <small>
          {actor.guest
            ? '访客可以私存笔记。注册可保留草稿，登录已有账号将切换到该账号的草稿。'
            : '提交后星级、评语和昵称对本站访客可见。'}
        </small>
        <div className="row wrap">
          {old && (
            <button
              className="btn"
              type="button"
              onClick={() =>
                show(
                  <Confirm
                    title="撤回这份评价？"
                    danger
                    yes="撤回"
                    perform={async () => {
                      const r = await act({ kind: 'withdraw', post: p.id })
                      if (r) clear()
                      return r
                    }}
                  >
                    文字和评分会从展厅移除。
                  </Confirm>,
                )
              }
            >
              <Trash2 size={15} />
              撤回
            </button>
          )}
          {(draft.values.some(Boolean) || draft.strength.trim() || draft.advice.trim()) && (
            <TakeNote
              source={{ type: 'post', post: p.id }}
              label="存为私密笔记"
              title={'互评 · ' + p.title}
              book="作品观察"
              body={[
                '## 四项观察',
                criteria
                  .map(
                    ([name], i) =>
                      '- ' + name + '　' + (draft.values[i] ? draft.values[i] + ' / 5' : '待评'),
                  )
                  .join('\n'),
                '## 值得保留的地方',
                draft.strength,
                '## 下一步建议',
                draft.advice,
              ].join('\n\n')}
            />
          )}
          {actor.guest ? (
            <>
              <button type="button" className="btn" onClick={() => show(<Login />)}>
                登录
              </button>
              <button
                type="button"
                className="btn primary"
                onClick={() => show(<Login register />)}
              >
                注册后继续
              </button>
            </>
          ) : (
            <button className="btn primary" disabled={busy}>
              <Check size={15} />
              {old ? '更新公开评价' : '提交公开评价'}
            </button>
          )}
        </div>
      </div>
    </form>
  )
}
function Reviews() {
  const {
    route,
    state: { actor, campus },
  } = useViva()
  const { works, feedback, myRating } = useWorks()
  const item = route.item
  const selected = works.find((w) => w.id === item)
  const mine = works.filter((w) => w.mine)
  if (selected) {
    const old = myRating(selected.id)
    return (
      <div className="wb-space">
        <Back to="reviews">互评中心</Back>
        <div className="wb-columns">
          <div className="stack">
            <article className="card wb-panel stack">
              <div className="row apart wrap">
                <h1>{selected.title}</h1>
                <To path={'works/' + selected.id}>作品详情</To>
              </div>
              <p className="wb-long">{selected.description}</p>
              {selected.exhibit?.approach && <p>{selected.exhibit.approach}</p>}
              {selected.exhibit?.request && <p className="callout">{selected.exhibit.request}</p>}
            </article>
            <Rubric key={selected.id + ':' + (old?.at ?? 0)} p={selected} old={old} />
            <h2>全部评价 · {feedback(selected.id).length}</h2>
            {feedback(selected.id).map((r) => (
              <ReviewCard key={r.uid} item={r} forWork />
            ))}
          </div>
          <aside className="stack wb-sticky">
            <WorkCover p={selected} />
            <RatingSummary p={selected} link={false} />
          </aside>
        </div>
      </div>
    )
  }
  if (item && item !== 'sent' && item !== 'received')
    return <Missing path="reviews" label="返回互评中心" />
  const records = campus.ratings.filter((r) =>
    item === 'sent' ? r.uid === actor.id : mine.some((w) => w.id === r.post),
  )
  const pending = works
    .filter((w) => !w.mine && !myRating(w.id))
    .sort((a, b) => feedback(a.id).length - feedback(b.id).length)
  return (
    <div className="wb-space">
      <div className="row apart wrap">
        <h2>同学互评</h2>
        <p className="hint">从需求价值、方案新意、实现说明和表达清晰四方面，给团队留下具体建议。</p>
      </div>
      <Tabs
        label="互评记录"
        current={item ? 'reviews/' + item : 'reviews'}
        links={[
          ['reviews', '等我评价'],
          ['reviews/received', '收到的评价'],
          ['reviews/sent', '我写的评价'],
        ]}
      />
      {!item ? (
        pending.length ? (
          <div className="wb-grid">
            {pending.map((p) => (
              <WorkCard key={p.id} p={p} />
            ))}
          </div>
        ) : (
          <Empty title="现有作品都看过了">
            <To path="reviews/sent">回看我的评价</To>
          </Empty>
        )
      ) : actor.guest ? (
        <SignIn />
      ) : records.length ? (
        <div className="wb-grid">
          {records.map((r) => (
            <ReviewCard key={r.uid + r.post} item={r} />
          ))}
        </div>
      ) : (
        <Empty title={item === 'sent' ? '你还没有写过评价' : '还没有收到评价'}>
          <To path={item === 'sent' ? 'reviews' : mine.length ? 'works/mine' : 'works/new'}>
            {item === 'sent' ? '选择一件作品' : mine.length ? '分享自己的展位' : '先发布作品'}
          </To>
        </Empty>
      )}
    </div>
  )
}
