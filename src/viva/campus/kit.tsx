import { useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronRight,
  Heart,
  LockKeyhole,
  MessageCircle,
  NotebookPen,
  Plus,
  Search,
  UserPlus,
  UsersRound,
  X,
} from 'lucide-react'
import { boards, inks, type Ink, type CampusAction, type NoteSource } from '@/defense/campus'
import type { Post } from '@/defense/core'
import { useViva, fmt, Avatar, Empty, To, go } from '../shared'
import { Login } from '../account'
import { LiquidRail } from '../liquid-rail'
import { Miniature, hue, type Motif } from './art'

export const postPath = (p: Pick<Post, 'board' | 'id'>) =>
  (p.board === 'work' ? 'works/' : 'post/') + p.id
export const kindName = (p: Post) => (p.board === 'work' ? '作品展厅' : boards[p.board].name)
export const tagList = (text: string) =>
  [
    ...new Set(
      text
        .split(/[,，、#\s]+/)
        .map((t) => t.trim().slice(0, 16))
        .filter(Boolean),
    ),
  ].slice(0, 5)
export const tagMatch = (q: string, s: string) => s.toLowerCase().includes(q.trim().toLowerCase())
export function useCampus() {
  const shell = useViva()
  return {
    ...shell,
    act: (action: CampusAction) => shell.run({ op: 'campus', action }),
    auth: () => {
      if (shell.state.actor.guest) {
        shell.show(<Login />)
        return false
      }
      return true
    },
  }
}
export function SignIn({
  title = '登录后继续',
  desc = '注册新账号可以保留当前的练习、笔记和收藏。',
}: {
  title?: string
  desc?: string
}) {
  const { show } = useViva()
  return (
    <Empty title={title} desc={desc} icon={LockKeyhole}>
      <button className="btn primary" onClick={() => show(<Login />)}>
        登录
      </button>
      <button className="btn" onClick={() => show(<Login register />)}>
        注册
      </button>
    </Empty>
  )
}
export function Missing({
  path = 'community',
  label = '返回社区',
}: {
  path?: string
  label?: string
}) {
  const { refresh, busy } = useViva()
  return (
    <Empty title="暂时找不到这条内容" desc="内容可能已经被撤回，或当前账号无权查看。">
      <div className="row">
        <button className="btn" disabled={busy} onClick={refresh}>
          重新获取
        </button>
        <To path={path}>{label}</To>
      </div>
    </Empty>
  )
}
export function Back({ to, children }: { to: string; children: ReactNode }) {
  return (
    <a className="link wb-back" href={'#/' + to}>
      <ArrowLeft size={16} />
      {children}
    </a>
  )
}
export function Hero({
  motif,
  label,
  title,
  desc,
  children,
  color = hue[motif],
}: {
  motif: Motif
  label: string
  title: string
  desc: string
  children?: ReactNode
  color?: Ink
}) {
  return (
    <section className={'wb-hero ink-' + color}>
      <div className="wb-hero-copy">
        <div className="wb-kicker">
          <i />
          {label}
        </div>
        <h1>{title}</h1>
        <p>{desc}</p>
        {children && <div className="row wrap">{children}</div>}
      </div>
      <div className="wb-hero-art">
        <Miniature motif={motif} />
      </div>
    </section>
  )
}
export function Tabs({
  label,
  links,
  current,
  action,
}: {
  label: string
  links: readonly (readonly [string, string])[]
  current: string
  action?: ReactNode
}) {
  return (
    <div className="wb-tabs-line">
      <div className="wb-tabs-wrap">
        <nav aria-label={label} className="segments wb-tabs">
          {links.map(([href, text]) => (
            <a
              key={href}
              className="wb-tab"
              href={'#/' + href}
              aria-current={href === current ? 'page' : undefined}
            >
              {text}
            </a>
          ))}
          <LiquidRail value={current} />
        </nav>
      </div>
      {action}
    </div>
  )
}
export function SearchBox({
  value,
  set,
  placeholder,
}: {
  value: string
  set: (x: string) => void
  placeholder: string
}) {
  return (
    <div className="wb-search">
      <Search size={17} />
      <input
        type="search"
        placeholder={placeholder}
        aria-label={placeholder}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </div>
  )
}
export function Palette({ color, set }: { color: Ink; set: (x: Ink) => void }) {
  return (
    <div className="row wrap" role="group" aria-label="配色">
      {(Object.keys(inks) as Ink[]).map((c) => (
        <button
          key={c}
          type="button"
          aria-label={inks[c]}
          aria-pressed={color === c}
          className={'wb-swatch ink-' + c}
          onClick={() => set(c)}
        >
          {color === c && <Check size={15} />}
        </button>
      ))}
      <small>{inks[color]}</small>
    </div>
  )
}
export function Tags({ items, select }: { items: string[]; select?: (tag: string) => void }) {
  if (!items.length) return null
  return (
    <div className="wb-tags">
      {items.map((t) =>
        select ? (
          <button type="button" key={t} onClick={() => select(t)}>
            # {t}
          </button>
        ) : (
          <span key={t}># {t}</span>
        ),
      )}
    </div>
  )
}
export function TagsField({ value, set }: { value: string; set: (v: string) => void }) {
  const tags = tagList(value)
  return (
    <div className="stack tight">
      <label className="field">
        <span className="field-label">
          标签 <small>空格分隔，最多 5 个</small>
        </span>
        <input
          value={value}
          onChange={(e) => set(e.target.value)}
          maxLength={100}
          placeholder="例如 技术实现 组队"
        />
      </label>
      <Tags items={tags} />
    </div>
  )
}
export function Author({ p }: { p: Pick<Post, 'uid' | 'author' | 'at'> }) {
  const name = (
    <>
      <Avatar name={p.author} size={31} />
      <strong>{p.author}</strong>
    </>
  )
  return (
    <div className="wb-author">
      {p.uid ? (
        <a className="row" href={'#/people/' + p.uid}>
          {name}
        </a>
      ) : (
        <span className="row">{name}</span>
      )}
      <small>{p.at ? fmt(p.at) : p.uid ? '发布预览' : '精选内容'}</small>
    </div>
  )
}
export function Follow({ id }: { id: string }) {
  const { act, auth, busy, state } = useCampus()
  const card = state.campus.profiles.find((p) => p.id === id)
  if (!card || card.id === state.actor.id) return null
  return (
    <button
      type="button"
      className={'btn small ' + (card.following ? '' : 'primary')}
      aria-pressed={card.following}
      disabled={busy}
      onClick={() => {
        if (auth()) void act({ kind: 'follow', person: id })
      }}
    >
      {card.following ? <Check size={15} /> : <UserPlus size={15} />}
      {card.following ? '已关注' : '关注'}
    </button>
  )
}
export function Reactions({ p, detail = false }: { p: Post; detail?: boolean }) {
  const { auth, busy, act, run } = useCampus()
  return (
    <div className="wb-actions">
      <button
        type="button"
        title={p.liked ? '取消点赞' : '点赞'}
        className="wb-like"
        aria-pressed={p.liked}
        disabled={busy}
        onClick={() => {
          if (auth()) void act({ kind: 'like', post: p.id })
        }}
      >
        <Heart size={17} fill={p.liked ? 'currentColor' : 'none'} />
        {p.liked ? '已赞' : '点赞'}
        {p.likes ? ' ' + p.likes : ''}
      </button>
      {detail ? (
        <span>
          <MessageCircle size={17} />
          评论 {p.comments.length}
        </span>
      ) : (
        <a href={'#/' + postPath(p) + '/comments'}>
          <MessageCircle size={17} />
          评论 {p.comments.length || ''}
        </a>
      )}
      <button
        type="button"
        title={p.saved ? '取消收藏' : '收藏'}
        className="wb-save"
        aria-pressed={p.saved}
        disabled={busy}
        onClick={() => run({ op: 'star', post: p.id })}
      >
        <Bookmark size={17} fill={p.saved ? 'currentColor' : 'none'} />
        {p.saved ? '已收藏' : '收藏'}
        {p.stars ? ' ' + p.stars : ''}
      </button>
    </div>
  )
}
export function PostCard({ p, select }: { p: Post; select?: (tag: string) => void }) {
  const { state } = useViva()
  const work = p.work && state.posts.find((x) => x.id === p.work)
  return (
    <article className="wb-post card">
      <div className="row apart wrap">
        <Author p={p} />
        <div className="row wrap">
          {p.accepted && (
            <span className="wb-badge">
              <Check size={13} />
              已解决
            </span>
          )}
          <a
            className={'wb-badge ' + p.board}
            href={p.board === 'work' ? '#/works' : '#/community/' + p.board}
          >
            {kindName(p)}
          </a>
        </div>
      </div>
      <a className="wb-post-body" href={'#/' + postPath(p)}>
        <h3>{p.title}</h3>
        <p>{p.description}</p>
      </a>
      <Tags items={p.tags} select={select} />
      {p.question && <To path={'practice/compare/' + p.question}>看这道题的其他答法</To>}
      {work && (
        <a
          className={'wb-quote ink-' + (work.exhibit?.color ?? 'jade')}
          href={'#/works/' + work.id}
        >
          <span>关联作品</span>
          <strong className="clip">{work.title}</strong>
          <ArrowUpRight size={16} />
        </a>
      )}
      <Reactions p={p} />
    </article>
  )
}
export function PersonList({ openOnly = false }: { openOnly?: boolean }) {
  const { state } = useViva()
  const people = state.campus.profiles.filter(
    (x) => x.id !== state.actor.id && (!openOnly || x.available),
  )
  return (
    <aside className="card wb-panel stack">
      <h3 className="row">
        <UsersRound size={18} />
        {openOnly ? '正在找搭档' : '认识创作者'}
      </h3>
      {people.slice(0, 5).map((p) => (
        <a className="row wb-person" key={p.id} href={'#/people/' + p.id}>
          <Avatar name={p.name} size={36} />
          <span className="flex1 clip">
            <strong>{p.name}</strong>
            <small>{p.tags.join(' / ') || p.bio || '查看公开内容'}</small>
          </span>
          <ChevronRight size={15} />
        </a>
      ))}
      {!people.length && <p className="hint">填写你想一起练的内容，让同方向的同学找到你。</p>}
      <To path="people">同好名片</To>
    </aside>
  )
}

export function draftId(actor: string, key: string) {
  return 'wb:draft:' + actor + ':' + key
}
export function usePageDraft<T>(key: string, base: T) {
  const {
    state: { actor },
  } = useViva()
  const storage = draftId(actor.id, key)
  const [draft, set] = useState<T>(() => {
    try {
      const s = sessionStorage.getItem(storage)
      // A complete draft may deliberately omit a previously attached source.
      // Merging with the initial value here would silently attach it again.
      if (s) return JSON.parse(s) as T
    } catch {}
    return base
  })
  const [flag, mark] = useState<'saved' | 'error' | 'idle'>(() => {
    try {
      return sessionStorage.getItem(storage) ? 'saved' : 'idle'
    } catch {
      return 'idle'
    }
  })
  function save(patch: Partial<T>) {
    const next = { ...draft, ...patch }
    set(next)
    try {
      sessionStorage.setItem(storage, JSON.stringify(next))
      mark('saved')
    } catch {
      mark('error')
    }
  }
  function clear() {
    try {
      sessionStorage.removeItem(storage)
    } catch {}
    mark('idle')
  }
  return {
    draft,
    save,
    clear,
    reset: () => {
      clear()
      set(base)
    },
    hint:
      flag === 'error'
        ? '浏览器无法暂存，请及时保存'
        : flag === 'saved'
          ? '草稿已暂存至当前标签页'
          : '草稿仅在当前标签页保留',
  }
}
export type DraftNote = {
  title: string
  body: string
  book: string
  tags: string
  color: Ink
  source?: NoteSource
}
export function TakeNote({
  title,
  body,
  source,
  book = '答辩摘记',
  label = '记笔记',
  tags = [],
}: {
  title: string
  body: string
  source: NoteSource
  book?: string
  label?: string
  tags?: string[]
}) {
  const { state, notify } = useViva()
  return (
    <button
      className="btn small"
      type="button"
      onClick={() => {
        const key = crypto.randomUUID()
        const seed: DraftNote = {
          title: title.slice(0, 80),
          body: body.slice(0, 12000),
          book,
          tags: tags.join(' '),
          color: 'jade',
          source,
        }
        try {
          sessionStorage.setItem(draftId(state.actor.id, 'note-draft:' + key), JSON.stringify(seed))
          go('notes/new/' + key)
        } catch {
          notify('浏览器无法暂存摘记，请检查站点存储设置。', true)
        }
      }}
    >
      <NotebookPen size={16} />
      {label}
    </button>
  )
}
export function StartPost({
  to = 'community/write',
  label = '发帖子',
}: {
  to?: string
  label?: string
}) {
  return (
    <a className="btn primary" href={'#/' + to}>
      <Plus size={16} />
      {label}
    </a>
  )
}
export function ClearFilter({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button className="btn small" type="button" onClick={onClick}>
      {children}
      <X size={15} />
    </button>
  )
}
