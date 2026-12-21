import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  BookmarkCheck,
  Check,
  CheckCheck,
  ChevronRight,
  ClipboardList,
  FilePenLine,
  Heart,
  Lightbulb,
  MessageCircle,
  MessagesSquare,
  RefreshCw,
  Reply,
  Send,
  Share2,
  Trash2,
  UsersRound,
  X,
} from 'lucide-react'
import { boards, channels, type Board } from '@/defense/campus'
import type { Post } from '@/defense/core'
import { exercises } from '@/defense/workshop'
import { Confirm, Empty, Field, IconButton, Segments, To, go, useViva } from '../shared'
import { Login } from '../account'
import {
  Author,
  Back,
  Follow,
  Hero,
  Missing,
  PersonList,
  PostCard,
  Reactions,
  SearchBox,
  SignIn,
  StartPost,
  Tabs,
  Tags,
  TagsField,
  TakeNote,
  kindName,
  postPath,
  tagList,
  tagMatch,
  useCampus,
  usePageDraft,
} from './kit'
import { Miniature } from './art'
import { Bring } from './bring'
const topics = {
  defense: ['talk', 'jade', MessagesSquare],
  making: ['stage', 'sun', Lightbulb],
  campus: ['friends', 'lake', UsersRound],
} as const
const links = [
  ['community', '发现'],
  ...channels.map((c) => ['community/' + c, boards[c].name] as const),
  ['community/following', '关注'],
  ['community/mine', '我的发布'],
] as const
function isBoard(s?: string): s is Board {
  return channels.includes(s as Board)
}
function Channels() {
  return (
    <div className="wb-channels">
      {channels.map((id) => {
        const [motif, color, Icon] = topics[id]
        return (
          <a key={id} className={'wb-channel ink-' + color} href={'#/community/' + id}>
            <div>
              <h3 className="row">
                <Icon size={19} />
                {boards[id].name}
              </h3>
              <p>{boards[id].intro}</p>
              <span>
                进入分区 <ArrowRight size={14} />
              </span>
            </div>
            <Miniature motif={motif} />
          </a>
        )
      })}
    </div>
  )
}
export function Forum() {
  const { route, state } = useViva()
  const { item, detail } = route
  if (item === 'write' || item === 'edit') {
    const old =
      item === 'edit'
        ? state.posts.find((p) => p.id === detail && p.mine && p.board !== 'work')
        : undefined
    if (state.actor.guest)
      return (
        <SignIn title="登录后发帖" desc="用一个昵称参与讨论，也可以在帖子下方展示你的公开作品。" />
      )
    if (item === 'edit' && !old) return <Missing />
    return <Composer key={state.actor.id + item + detail} post={old} initial={detail} />
  }
  if (item && !isBoard(item) && !['following', 'mine'].includes(item)) {
    return <Thread key={item} />
  }
  return <Feed key={item ?? 'discover'} channel={item} />
}
function Feed({ channel }: { channel?: string }) {
  const {
    state: { posts, actor, campus },
    busy,
    refresh,
  } = useViva()
  const board = isBoard(channel) ? channel : undefined
  const [query, setQuery] = useState('')
  const [sort, order] = useState<'recent' | 'active' | 'waiting'>('recent')
  const [count, more] = useState(8)
  const list = posts.filter(
    (p) =>
      p.board !== 'work' &&
      (!board || p.board === board) &&
      (channel !== 'mine' || p.mine) &&
      (channel !== 'following' || campus.profiles.some((x) => x.id === p.uid && x.following)) &&
      tagMatch(query, [p.title, p.author, p.description, ...p.tags].join(' ')) &&
      (sort !== 'waiting' || (!p.accepted && !p.comments.length)),
  )
  const activity = (p: Post) => p.comments.length * 3 + p.likes + p.stars
  if (sort === 'active') list.sort((a, b) => activity(b) - activity(a) || b.at - a.at)
  const teams = posts.filter((p) => p.board === 'work' && !p.example)
  const recent = posts.filter((p) => p.board === 'work').sort((a, b) => b.at - a.at)
  const tagSet = [
    ...new Set(
      posts
        .filter((p) => p.board !== 'work' && (!board || p.board === board))
        .flatMap((p) => p.tags),
    ),
  ].slice(0, 12)
  const current = channel ? 'community/' + channel : 'community'
  const compose = 'community/write' + (board ? '/' + board : '')
  const [motif, color] = board ? topics[board] : topics.defense
  const chooseTag = (s: string) => {
    setQuery(s)
    order('recent')
    more(8)
    document.getElementById('wb-feed-top')?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }
  return (
    <div className="wb-space">
      {board ? (
        <Hero
          motif={motif}
          color={color}
          label={'问辩社区  /  ' + boards[board].name}
          title={boards[board].title}
          desc={boards[board].intro}
        >
          <StartPost
            to={compose}
            label={board === 'defense' ? '提出问题' : board === 'campus' ? '发布邀约' : '交流想法'}
          />
          {board === 'defense' && <To path="practice/compare">同题对照</To>}
          {board === 'campus' ? (
            <To path="people">找同好</To>
          ) : (
            <To path={board === 'making' ? 'works' : 'practice'}>
              {board === 'making' ? '看看大家的作品' : '去练一道题'}
            </To>
          )}
        </Hero>
      ) : (
        <>
          <div className="page-head">
            <div>
              <h1>
                {channel === 'mine'
                  ? '我的发布'
                  : channel === 'following'
                    ? '关注动态'
                    : '问辩社区'}
              </h1>
              <p>
                {channel === 'mine'
                  ? '管理你写过的帖子，回看同学们的回应。'
                  : channel === 'following'
                    ? '看看关注的同学最近在讨论什么。'
                    : '谈一场答辩，交换项目灵感，认识有共同兴趣的同学。'}
              </p>
            </div>
            <div className="row wrap">
              <a className="btn" href="#/people">
                <UsersRound size={17} />
                同好名片
              </a>
              <StartPost />
            </div>
          </div>
          {!channel && <Channels />}
        </>
      )}
      <Tabs
        label="社区分区"
        links={links}
        current={current}
        action={<IconButton icon={RefreshCw} disabled={busy} label="刷新社区" onClick={refresh} />}
      />
      <div className="wb-columns">
        <section className="stack" id="wb-feed-top">
          <div className="wb-feed-bar">
            <SearchBox value={query} set={setQuery} placeholder="搜索帖子、作者、标签" />
            <Segments
              label="帖子排序"
              items={[
                ['recent', '最新'],
                ['active', '热议'],
                ['waiting', '等回答'],
              ]}
              value={sort}
              choose={order}
            />
          </div>
          {actor.guest && (channel === 'following' || channel === 'mine') ? (
            <SignIn />
          ) : list.length ? (
            <>
              {list.slice(0, count).map((p) => (
                <PostCard key={p.id} p={p} select={chooseTag} />
              ))}
              {count < list.length && (
                <button className="btn" onClick={() => more(count + 8)}>
                  再看一些
                </button>
              )}
            </>
          ) : (
            <Empty
              icon={MessagesSquare}
              title={
                query
                  ? '没有匹配的帖子'
                  : channel === 'following'
                    ? '关注的同学还没有发帖'
                    : channel === 'mine'
                      ? '还没有发布过帖子'
                      : '这里暂时没有待答的问题'
              }
            >
              {channel === 'following' ? (
                <To path="people">认识同学</To>
              ) : query ? (
                <button className="link" onClick={() => setQuery('')}>
                  清除搜索
                </button>
              ) : (
                <StartPost to={compose} label="写一篇帖子" />
              )}
            </Empty>
          )}
        </section>
        <aside className="stack">
          <div className="card wb-panel stack">
            <div className="row apart">
              <h3>讨论话题</h3>
              <a className="link" href="#/growth/saved">
                <BookmarkCheck size={15} />
                收藏夹
              </a>
            </div>
            <Tags items={tagSet} select={chooseTag} />
          </div>
          {board === 'campus' && <PersonList openOnly />}
          <div className="card wb-panel stack">
            <div className="row apart">
              <h3>作品展厅</h3>
              <To path="reviews">去互评</To>
            </div>
            {(teams.length ? teams : recent).slice(0, 3).map((p) => (
              <a className="wb-compact" key={p.id} href={'#/works/' + p.id}>
                <span className={'wb-square ink-' + (p.exhibit?.color ?? 'jade')}>
                  <ClipboardList size={18} />
                </span>
                <div>
                  <strong>{p.title}</strong>
                  <small>{p.author}</small>
                </div>
                <ChevronRight size={15} />
              </a>
            ))}
            <To path="works">全部公开作品</To>
          </div>
          {board !== 'campus' && <PersonList />}
        </aside>
      </div>
    </div>
  )
}
function Composer({ post, initial }: { post?: Post; initial?: string }) {
  const { state, act, busy, notify } = useCampus()
  const [mode, choose] = useState<'write' | 'preview'>('write')
  const works = state.posts.filter((x) => x.board === 'work' && (x.mine || x.example))
  const seed = exercises.find((x) => x.id === (post ? post.question : initial))
  const board: Board =
    post && post.board !== 'work'
      ? post.board
      : isBoard(initial)
        ? initial
        : works.some((x) => x.id === initial)
          ? 'making'
          : 'defense'
  const { draft, save, clear, hint, reset } = usePageDraft(
    'post:' + (post?.id ?? initial ?? 'new'),
    {
      board,
      title: post?.title ?? (seed ? '我的答法 · ' + seed.question : ''),
      question: seed?.id ?? '',
      body: post?.description ?? '',
      stamp: post?.edited,
      tags: post?.tags.join(' ') ?? (seed ? '同题对照 ' + seed.topic.replaceAll(' ', '') : ''),
      work: post?.work ?? works.find((x) => x.id === initial)?.id ?? '',
    },
  )
  const [consent, confirm] = useState(false)
  const work = works.find((w) => w.id === draft.work)
  const question = draft.board === 'defense' && exercises.find((q) => q.id === draft.question)
  const attempts = question ? state.campus.practice.filter((x) => x.question === question.id) : []
  return (
    <div className="wb-space">
      <Back to={post ? postPath(post) : 'community'}>{post ? '返回原帖' : '返回社区'}</Back>
      <div className="page-head">
        <div>
          <h1>{post ? '编辑帖子' : '发布新帖'}</h1>
          <p>公开展示昵称、帖子内容和你选中的作品卡片。</p>
        </div>
        <Segments
          items={[
            ['write', '编辑'],
            ['preview', '预览'],
          ]}
          value={mode}
          choose={choose}
          label="编辑方式"
        />
      </div>
      <form
        className="wb-columns"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!draft.title.trim() || !draft.body.trim()) {
            choose('write')
            return notify('请补全标题和正文。', true)
          }
          if (!consent) return notify('请确认公开范围。', true)
          const s = await act({
            kind: 'post',
            id: post?.id,
            stamp: draft.stamp,
            board: draft.board,
            title: draft.title,
            body: draft.body,
            tags: tagList(draft.tags),
            work: draft.work || undefined,
            question: question ? question.id : undefined,
          })
          if (s?.savedId) {
            clear()
            go('post/' + s.savedId)
            notify(post ? '已保存修改' : '已发布到' + boards[draft.board].name)
          }
        }}
      >
        <div className="card wb-panel wb-sheet stack">
          {mode === 'write' ? (
            <>
              <div className="wb-board-choose">
                {channels.map((b) => (
                  <button
                    key={b}
                    type="button"
                    className={'ink-' + topics[b][1]}
                    aria-pressed={draft.board === b}
                    onClick={() => save({ board: b })}
                  >
                    {boards[b].name}
                  </button>
                ))}
              </div>
              {question && (
                <div className="wb-quote stack">
                  <span>同题对照 · 公开后可与其他答法并排阅读</span>
                  <strong>{question.question}</strong>
                  {!!attempts.length && (
                    <Field
                      label="从我的练习复制一份到正文"
                      desc="仅复制选中的文字，请在发布前移除敏感信息"
                    >
                      <select
                        value=""
                        onChange={(e) => {
                          const r = attempts.find((x) => x.id === e.target.value)
                          if (
                            r &&
                            (!draft.body.trim() || window.confirm('用这段试答替换草稿正文？'))
                          ) {
                            save({ body: r.body })
                            confirm(false)
                          }
                        }}
                      >
                        <option value="">不复制，自己写</option>
                        {attempts.map((x, i) => (
                          <option key={x.id} value={x.id}>
                            第 {attempts.length - i} 次 · {x.body.slice(0, 38)}
                          </option>
                        ))}
                      </select>
                    </Field>
                  )}
                </div>
              )}
              <textarea
                rows={2}
                className="wb-title-input"
                aria-label="帖子标题"
                required
                maxLength={80}
                placeholder="用一句话说说这篇帖子"
                value={draft.title}
                onChange={(e) => save({ title: e.target.value.replace(/[\r\n]+/g, ' ') })}
              />
              <textarea
                className="wb-writing"
                aria-label="帖子正文"
                required
                maxLength={4000}
                rows={12}
                placeholder={
                  question ? '把它当成现场提问，写下你会怎么答。' : boards[draft.board].prompt
                }
                value={draft.body}
                onChange={(e) => save({ body: e.target.value })}
              />
              <div className="row apart wrap">
                <small>{hint}</small>
                <small>{draft.body.length} / 4000</small>
              </div>
            </>
          ) : (
            <>
              <div className="row apart wrap">
                <Author p={{ uid: state.actor.id, author: state.actor.name, at: post?.at ?? 0 }} />
                <span className="wb-badge">{boards[draft.board].name}</span>
              </div>
              {question && <p className="callout">同题对照 · {question.question}</p>}
              <h2>{draft.title || '还没有标题'}</h2>
              <p className="wb-long">{draft.body || '还没有正文'}</p>
              <Tags items={tagList(draft.tags)} />
              {work && (
                <div className="wb-quote">
                  <span>关联作品</span>
                  <strong>{work.title}</strong>
                </div>
              )}
            </>
          )}
        </div>
        <aside className="card wb-panel stack">
          <h3>发布设置</h3>
          <TagsField value={draft.tags} set={(tags) => save({ tags })} />
          {draft.board === 'defense' && (
            <Field label="关联一道练习题" desc="选填。关联后将收录到同题对照。">
              <select
                value={draft.question ?? ''}
                onChange={(e) => save({ question: e.target.value })}
              >
                <option value="">普通讨论</option>
                {exercises.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.question}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="关联公开作品">
            <select value={draft.work} onChange={(e) => save({ work: e.target.value })}>
              <option value="">不关联作品</option>
              {works.map((w) => (
                <option value={w.id} key={w.id}>
                  {w.mine ? '我的 · ' : '精选 · '}
                  {w.title}
                </option>
              ))}
              {draft.work && !work && <option value={draft.work}>原作品已撤回</option>}
            </select>
          </Field>
          {work ? (
            <a className="wb-quote" href={'#/works/' + work.id}>
              <span>预览</span>
              <strong className="clip">{work.title}</strong>
              <ArrowUpRight size={15} />
            </a>
          ) : (
            <To path="works/new">先发布我的作品</To>
          )}
          <label className="row start wb-consent">
            <input
              type="checkbox"
              required
              checked={consent}
              onChange={(e) => confirm(e.target.checked)}
            />
            我已检查内容，同意向本站所有访客展示。
          </label>
          <button type="submit" className="btn primary" disabled={busy}>
            <Send size={16} />
            {post ? '保存修改' : '发布帖子'}
          </button>
          <button
            type="button"
            className="link"
            onClick={() => {
              reset()
              confirm(false)
              choose('write')
            }}
          >
            重置为{post ? '已发布内容' : '空白草稿'}
          </button>
        </aside>
      </form>
    </div>
  )
}
export function RemovePost({ p }: { p: Post }) {
  const { run, show, busy } = useViva()
  const work = p.board === 'work'
  return (
    <button
      className="btn small"
      disabled={busy}
      onClick={() =>
        show(
          <Confirm
            danger
            title={work ? '撤回公开作品？' : '删除这篇帖子？'}
            yes={work ? '撤回作品' : '删除帖子'}
            perform={async () => {
              const s = await run({ op: 'unshare', post: p.id })
              if (s) go(work ? 'works' : 'community/mine')
              return s
            }}
          >
            {work
              ? '私有项目完整保留。作品卡、关联评价、评论和收藏将被移除，相关帖子会解除关联。'
              : '删除后，帖子、回复、点赞和收藏都会移除。'}
          </Confirm>,
        )
      }
    >
      <Trash2 size={15} />
      {work ? '撤回作品' : '删除'}
    </button>
  )
}
export function CopyLink({ p }: { p: Post }) {
  const { notify } = useViva()
  return (
    <button
      className="btn small"
      onClick={async () => {
        const url = window.location.href.split('#')[0] + '#/' + postPath(p)
        try {
          await navigator.clipboard.writeText(url)
          notify('链接已复制')
        } catch {
          notify('可从地址栏复制当前链接。', true)
        }
      }}
    >
      <Share2 size={15} />
      复制链接
    </button>
  )
}
export function Comments({ p }: { p: Post }) {
  const {
    state: { actor },
    show,
    run,
    busy,
    route,
    act,
    auth,
    notify,
  } = useCampus()
  const [reply, to] = useState('')
  const parent = p.comments.find((c) => c.id === reply)
  const { draft, save, clear } = usePageDraft('comment:' + p.id, { body: '' })
  const box = useRef<HTMLTextAreaElement>(null)
  const target = useRef<HTMLElement>(null)
  useEffect(() => {
    if (route.detail === 'comments') {
      const id = requestAnimationFrame(() => target.current?.scrollIntoView({ block: 'start' }))
      return () => cancelAnimationFrame(id)
    }
  }, [route.detail])
  const sorted = p.accepted
    ? [...p.comments].sort((a, b) => Number(b.id === p.accepted) - Number(a.id === p.accepted))
    : p.comments
  return (
    <section ref={target} className="card wb-panel stack">
      <div className="row apart">
        <h2>
          评论 <small>{p.comments.length}</small>
        </h2>
        {p.accepted && (
          <span className="wb-badge">
            <CheckCheck size={15} />
            楼主已采纳
          </span>
        )}
      </div>
      {actor.guest ? (
        <div className="row wrap apart callout">
          <p>登录后可以留言、回复和点赞。</p>
          <button className="btn small" onClick={() => show(<Login />)}>
            登录参与
          </button>
        </div>
      ) : (
        <form
          className="stack tight"
          onSubmit={async (e) => {
            e.preventDefault()
            if (reply && !parent) {
              to('')
              return notify('这条留言已删除，请重新选择回复对象。', true)
            }
            const s = await run({ op: 'comment', post: p.id, body: draft.body, parent: parent?.id })
            if (s) {
              save({ body: '' })
              clear()
              to('')
              notify('留言已发布')
            }
          }}
        >
          {parent && (
            <div className="wb-quote">
              <strong>回复 {parent.name}</strong>
              <span className="clip">{parent.text}</span>
              <IconButton label="取消回复" icon={X} onClick={() => to('')} />
            </div>
          )}
          <textarea
            placeholder={
              p.board === 'defense' ? '给出你的回答，或者补充一个思路…' : '写下公开评论…'
            }
            aria-label="评论内容"
            required
            maxLength={500}
            rows={3}
            ref={box}
            value={draft.body}
            onChange={(e) => save({ body: e.target.value })}
          />
          <div className="row apart">
            <small>{draft.body.length} / 500</small>
            <button
              type="submit"
              disabled={busy || !draft.body.trim()}
              className="btn small primary"
            >
              <Send size={15} />
              {parent ? '发布回复' : '发表评论'}
            </button>
          </div>
        </form>
      )}
      {sorted.map((c) => {
        const quoted = p.comments.find((x) => x.id === c.parent)
        return (
          <div key={c.id} className="wb-comment stack tight">
            <div className="row apart wrap">
              <Author p={{ uid: c.uid, author: c.name, at: c.at }} />
              {c.id === p.accepted && <span className="wb-badge">采纳回答</span>}
            </div>
            {quoted && (
              <blockquote>
                {quoted.name}　{quoted.text}
              </blockquote>
            )}
            <p className="wb-long">{c.text}</p>
            <div className="row wrap">
              <button
                className="link"
                onClick={() => {
                  if (auth()) {
                    to(c.id)
                    box.current?.focus()
                    box.current?.scrollIntoView({ block: 'center' })
                  }
                }}
              >
                <Reply size={15} />
                回复
              </button>
              {p.mine && p.board === 'defense' && !c.mine && (
                <button
                  className="link"
                  disabled={busy}
                  onClick={() =>
                    act({
                      kind: 'resolve',
                      post: p.id,
                      comment: p.accepted === c.id ? undefined : c.id,
                    })
                  }
                >
                  <Check size={15} />
                  {c.id === p.accepted ? '取消采纳' : '采纳回答'}
                </button>
              )}
              {c.mine && (
                <button
                  className="link red"
                  disabled={busy}
                  onClick={() =>
                    show(
                      <Confirm
                        danger
                        title="删除这条评论？"
                        yes="删除"
                        perform={() => run({ op: 'removeComment', comment: c.id })}
                      >
                        删除后无法恢复，别人的回复将保留。
                      </Confirm>,
                    )
                  }
                >
                  删除
                </button>
              )}
            </div>
          </div>
        )
      })}
      {!sorted.length && <p className="hint">还没有留言。可以从你最想追问的那一步聊起。</p>}
    </section>
  )
}
export function Thread() {
  const { route, state, refresh, busy } = useViva()
  const p = state.posts.find((x) => x.id === route.item)
  if (!p || p.board === 'work') return <Missing />
  const work = state.posts.find((x) => x.id === p.work)
  const authorWorks = p.uid
    ? state.posts.filter((x) => x.board === 'work' && x.uid === p.uid && x.id !== p.work)
    : []
  const related = state.posts.filter((x) => x.board === p.board && x.id !== p.id).slice(0, 4)
  return (
    <div className="wb-space">
      <div className="row apart">
        <Back to={'community/' + p.board}>{boards[p.board].name}</Back>
        <IconButton icon={RefreshCw} label="刷新讨论" onClick={refresh} disabled={busy} />
      </div>
      <div className="wb-columns">
        <div className="stack">
          <article className="card wb-panel wb-sheet stack">
            <div className="row apart wrap">
              <span className={'wb-badge ' + p.board}>{kindName(p)}</span>
              <div className="row wrap">
                {p.mine && (
                  <>
                    <a className="btn small" href={'#/community/edit/' + p.id}>
                      <FilePenLine size={15} />
                      编辑
                    </a>
                    <RemovePost p={p} />
                  </>
                )}
                <CopyLink p={p} />
              </div>
            </div>
            <h1>{p.title}</h1>
            <div className="row apart wrap">
              <Author p={p} />
              {p.uid && <Follow id={p.uid} />}
            </div>
            {p.question && (
              <a className="wb-quote" href={'#/practice/compare/' + p.question}>
                <span>同题对照 · 查看其他答法</span>
                <strong>{exercises.find((q) => q.id === p.question)?.question}</strong>
              </a>
            )}
            <p className="wb-long">{p.description}</p>
            <Tags items={p.tags} />
            {work && (
              <a
                href={'#/works/' + work.id}
                className={'wb-work-inline ink-' + (work.exhibit?.color ?? 'jade')}
              >
                <Miniature motif="stage" />
                <div>
                  <small>文中作品</small>
                  <h3>{work.title}</h3>
                  <span className="link">
                    查看项目与评价
                    <ArrowRight size={15} />
                  </span>
                </div>
              </a>
            )}
            <div className="row wrap apart wb-article-bottom">
              <Reactions p={p} detail />
              {p.board === 'defense' && <Bring seed={p.title} />}
              <TakeNote
                title={p.title}
                body={p.title + '\n\n## 我的想法\n'}
                source={{ type: 'post', post: p.id }}
                book="社区灵感"
                tags={p.tags}
              />
            </div>
          </article>
          <Comments key={p.id} p={p} />
        </div>
        <aside className="stack">
          {p.uid && (
            <div className="card wb-panel stack">
              <h3>关于作者</h3>
              <To path={'people/' + p.uid}>{p.author} 的主页</To>
              {authorWorks.map((w) => (
                <To key={w.id} path={postPath(w)}>
                  {w.title}
                </To>
              ))}
              {!authorWorks.length && !work && <p className="hint">作者还没有公开作品。</p>}
            </div>
          )}
          <div className="card wb-panel stack">
            <h3>同区讨论</h3>
            {related.map((t) => (
              <a className="wb-related" key={t.id} href={'#/post/' + t.id}>
                {t.title}
                <small>
                  <MessageCircle size={13} />
                  {t.comments.length} <Heart size={13} />
                  {t.likes}
                </small>
              </a>
            ))}
            <StartPost to={'community/write/' + p.board} />
          </div>
        </aside>
      </div>
    </div>
  )
}
