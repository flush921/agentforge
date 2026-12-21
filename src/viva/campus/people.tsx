import { useState } from 'react'
import {
  ArrowRight,
  CheckCheck,
  ChevronRight,
  Heart,
  Inbox,
  MessageCircle,
  PenLine,
  RefreshCw,
  Star,
  UserPlus,
  UsersRound,
} from 'lucide-react'
import type { CardProfile, Ink } from '@/defense/campus'
import { Avatar, Empty, Field, IconButton, Segments, To, fmt, go, useViva } from '../shared'
import {
  Back,
  Follow,
  Hero,
  Missing,
  Palette,
  PostCard,
  SearchBox,
  SignIn,
  StartPost,
  Tags,
  TagsField,
  tagList,
  tagMatch,
  useCampus,
  postPath,
} from './kit'
import { WorkCard } from './works'

function EditProfile({ person }: { person?: CardProfile }) {
  const {
    state: { actor },
    act,
    notify,
    busy,
  } = useCampus()
  const [bio, write] = useState(person?.bio ?? '')
  const [tags, set] = useState(person?.tags.join(' ') ?? '')
  const [color, paint] = useState<Ink>(person?.color ?? 'jade')
  const [available, invite] = useState(person?.available ?? false)
  return (
    <div className="wb-space">
      <Back to="people">同好名片</Back>
      <div className="page-head">
        <div>
          <h1>我的公开名片</h1>
          <p>让同方向的人了解你正在寻找的伙伴。</p>
        </div>
      </div>
      <form
        className="wb-columns"
        onSubmit={async (e) => {
          e.preventDefault()
          const s = await act({ kind: 'profile', bio, tags: tagList(tags), available, color })
          if (s) {
            go('people/' + actor.id)
            notify('公开名片已更新')
          }
        }}
      >
        <div className="card wb-panel stack">
          <Field label="自我介绍" desc="不超过 180 字">
            <textarea
              rows={5}
              maxLength={180}
              value={bio}
              onChange={(e) => write(e.target.value)}
              placeholder="我在做什么，擅长哪一块，想和什么人一起练…"
            />
          </Field>
          <TagsField value={tags} set={set} />
          <div className="row wrap">
            <strong>名片配色</strong>
            <Palette color={color} set={paint} />
          </div>
          <label className="row">
            <input type="checkbox" checked={available} onChange={(e) => invite(e.target.checked)} />
            我愿意组队、互练或参加体验
          </label>
          <p className="callout amber">
            昵称、名片、公开发言和作品会展示给本站访客。请勿填写电话或私人账号。可随时清空简介和标签、关闭组队状态。
          </p>
          <button className="btn primary" disabled={busy}>
            保存公开名片 <ArrowRight size={15} />
          </button>
        </div>
        <aside className="stack">
          <h3>名片预览</h3>
          <ProfileTile
            p={{
              name: actor.name,
              id: actor.id,
              bio,
              tags: tagList(tags),
              color,
              available,
              fans: person?.fans ?? 0,
              following: false,
            }}
            preview
          />
        </aside>
      </form>
    </div>
  )
}
function ProfileTile({ p, preview }: { p: CardProfile; preview?: boolean }) {
  const { state } = useViva()
  const works = state.posts.filter((x) => x.uid === p.id && x.board === 'work')
  const content = (
    <>
      <div className="row apart wrap">
        <Avatar name={p.name} size={56} />
        {p.available && <span className="wb-badge">开放组队</span>}
      </div>
      <h3>{p.name}</h3>
      <p className="wb-excerpt">{p.bio || '来看看最近分享的内容。'}</p>
      <Tags items={p.tags} />
    </>
  )
  return (
    <article className={'card wb-person-tile ink-' + p.color}>
      {preview ? (
        <div className="stack tight">{content}</div>
      ) : (
        <a href={'#/people/' + p.id} className="stack tight">
          {content}
        </a>
      )}
      <div className="row apart wrap">
        <small>
          {works.length} 件作品 · {p.fans} 人关注
        </small>
        {!preview &&
          (p.id === state.actor.id ? <To path="people/edit">编辑</To> : <Follow id={p.id} />)}
      </div>
    </article>
  )
}
function Member({ p }: { p: CardProfile }) {
  const { state } = useViva()
  const [type, pick] = useState<'posts' | 'works' | 'comments'>('posts')
  const all = state.posts.filter((x) => x.uid === p.id)
  const mine = state.actor.id === p.id
  const works = all.filter((x) => x.board === 'work')
  const posts = all.filter((x) => x.board !== 'work')
  const comments = state.posts
    .flatMap((x) => x.comments.filter((c) => c.uid === p.id).map((c) => ({ ...c, post: x })))
    .sort((a, b) => b.at - a.at)
  return (
    <div className="wb-space">
      <Back to="people">同好名片</Back>
      <section className={'wb-member ink-' + p.color}>
        <Avatar name={p.name} size={82} />
        <div className="flex1 stack tight">
          <div className="row wrap">
            <h1>{p.name}</h1>
            {p.available && <span className="wb-badge">开放组队</span>}
          </div>
          {p.bio && <p>{p.bio}</p>}
          <Tags items={p.tags} />
          <small>
            {p.fans} 人关注 · {works.length} 件作品 · {posts.length} 篇帖子
          </small>
        </div>
        {mine ? (
          <a className="btn" href="#/people/edit">
            <PenLine size={16} />
            编辑名片
          </a>
        ) : (
          <Follow id={p.id} />
        )}
      </section>
      <div className="wb-columns">
        <section className="stack">
          <div className="row">
            <Segments
              label="作者内容"
              value={type}
              choose={pick}
              items={[
                ['posts', '发布的帖子'],
                ['works', '公开作品'],
                ['comments', '评论'],
              ]}
            />
          </div>
          {type === 'posts' ? (
            posts.length ? (
              posts.map((x) => <PostCard key={x.id} p={x} />)
            ) : (
              <Empty icon={MessageCircle} title="尚未发布帖子">
                {mine && <StartPost />}
              </Empty>
            )
          ) : type === 'works' ? (
            works.length ? (
              <div className="wb-two">
                {works.map((x) => (
                  <WorkCard key={x.id} p={x} />
                ))}
              </div>
            ) : (
              <Empty title="还没有公开的项目">{mine && <To path="works/new">发布作品</To>}</Empty>
            )
          ) : comments.length ? (
            comments.map((c) => (
              <a
                key={c.id}
                href={'#/' + postPath(c.post) + '/comments'}
                className="card wb-panel stack tight"
              >
                <small>
                  {fmt(c.at)} · 回复「{c.post.title}」
                </small>
                <p>{c.text}</p>
              </a>
            ))
          ) : (
            <Empty title="还没有评论" />
          )}
        </section>
        <aside className="card wb-panel stack">
          <h3>代表作品</h3>
          {works.slice(0, 4).map((x) => (
            <a className="wb-related" key={x.id} href={'#/works/' + x.id}>
              {x.title}
              <small>{x.exhibit?.category ?? '公开项目'}</small>
            </a>
          ))}
          {!works.length && <p className="hint">作者暂未公开作品。</p>}
          <To path="community/campus">校园同好区</To>
          {mine && <To path="growth">我的成长记录</To>}
        </aside>
      </div>
    </div>
  )
}
export function People() {
  const {
    state: { actor, campus },
    route: { item },
    refresh,
    busy,
  } = useViva()
  const [q, set] = useState('')
  const [tab, choose] = useState<'all' | 'open' | 'follow'>('all')
  const visible = campus.profiles.filter(
    (x) =>
      (tab === 'all' || (tab === 'open' ? x.available : x.following)) &&
      tagMatch(q, [x.name, x.bio, ...x.tags].join(' ')),
  )
  const card = campus.profiles.find((x) => x.id === (item === 'edit' ? actor.id : item))
  if (item === 'edit') return actor.guest ? <SignIn /> : <EditProfile person={card} />
  if (item)
    return card ? <Member p={card} key={card.id} /> : <Missing path="people" label="同好名片" />
  return (
    <div className="wb-space">
      <Back to="community/campus">校园同好</Back>
      <Hero
        motif="friends"
        label="同好名片"
        title="一起练，比一个人练多一种视角"
        desc="按兴趣寻找同学，关注他们的作品，或在公开帖子下约一次互评。"
      >
        <a className="btn primary" href="#/people/edit">
          <PenLine size={16} />
          编辑我的名片
        </a>
        <To path="community/write/campus">发布组队邀约</To>
      </Hero>
      <div className="wb-feed-bar">
        <Segments
          label="同好范围"
          value={tab}
          choose={choose}
          items={[
            ['all', '全部'],
            ['open', '找搭档'],
            ['follow', '我关注的'],
          ]}
        />
        <SearchBox value={q} set={set} placeholder="搜索昵称、兴趣、技能" />
        <IconButton label="刷新名片" icon={RefreshCw} onClick={refresh} disabled={busy} />
      </div>
      {visible.length ? (
        <div className="wb-grid">
          {visible.map((p) => (
            <ProfileTile key={p.id} p={p} />
          ))}
        </div>
      ) : (
        <Empty
          icon={UsersRound}
          title="暂时没有匹配的同学"
          desc="可以先去校园同好区介绍自己，发出一次互练邀请。"
        >
          <To path="community/campus" bold>
            看看大家在聊什么
          </To>
        </Empty>
      )}
    </div>
  )
}
const alertLabels = {
  like: ['赞了你的内容', Heart],
  comment: ['评论了你的内容', MessageCircle],
  reply: ['回复了你的评论', MessageCircle],
  follow: ['关注了你', UserPlus],
  rating: ['评价了你的作品', Star],
  resolve: ['采纳了你的回答', CheckCheck],
} as const
export function Mailbox() {
  const {
    state: { actor, campus, posts },
    act,
    busy,
    notify,
    refresh,
  } = useCampus()
  const [mode, pick] = useState<'all' | 'new' | 'words' | 'social' | 'score'>('all')
  if (actor.guest)
    return (
      <SignIn
        title="登录后查看互动消息"
        desc="收到回复、点赞、采纳、关注和作品评价时，在这里回看。"
      />
    )
  const list = campus.alerts.filter(
    (x) =>
      mode === 'all' ||
      (mode === 'new'
        ? x.at > campus.seen
        : mode === 'words'
          ? ['reply', 'comment', 'resolve'].includes(x.kind)
          : mode === 'social'
            ? ['follow', 'like'].includes(x.kind)
            : x.kind === 'rating'),
  )
  const unread = campus.alerts.filter((x) => x.at > campus.seen).length
  return (
    <div className="wb-space">
      <Hero
        motif="post"
        label="互动消息"
        title={unread ? unread + ' 条新消息' : '消息中心'}
        desc="查看最近 100 条互动。内容撤回后，对应提醒也会移除。"
      >
        <button
          className="btn primary"
          disabled={busy || !unread}
          onClick={async () => {
            if (await act({ kind: 'read' })) notify('已标记为已读')
          }}
        >
          <CheckCheck size={16} />
          全部已读
        </button>
        <button className="btn" onClick={refresh} disabled={busy}>
          <RefreshCw size={15} />
          刷新
        </button>
      </Hero>
      <div className="wb-tabs-wrap">
        <Segments
          label="消息类型"
          value={mode}
          choose={pick}
          items={[
            ['all', '全部'],
            ['new', '未读'],
            ['words', '评论回复'],
            ['social', '点赞关注'],
            ['score', '作品评价'],
          ]}
        />
      </div>
      {list.length ? (
        <div className="card wb-panel stack">
          {list.map((alert, i) => {
            const [label, Icon] = alertLabels[alert.kind]
            const post = posts.find((p) => p.id === alert.post)
            const path = post
              ? alert.kind === 'rating'
                ? 'reviews/' + post.id
                : postPath(post) + (alert.kind === 'like' ? '' : '/comments')
              : 'people/' + alert.uid
            return (
              <a key={i} className="wb-compact wb-alert" href={'#/' + path}>
                <span className={'wb-square ink-' + (alert.at > campus.seen ? 'sun' : 'jade')}>
                  <Icon size={19} />
                </span>
                <div>
                  <strong>
                    {alert.who}　{label}
                  </strong>
                  <small>
                    {fmt(alert.at)}　{post?.title}
                  </small>
                </div>
                {alert.at > campus.seen && <span className="wb-badge">未读</span>}
                <ChevronRight size={15} />
              </a>
            )
          })}
        </div>
      ) : (
        <Empty icon={Inbox} title="这里暂时没有新消息">
          <To path="community">看看同学们的讨论</To>
        </Empty>
      )}
    </div>
  )
}
