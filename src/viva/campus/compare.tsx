import { useState } from 'react'
import { ArrowLeftRight, ArrowRight, MessageCircle, Mic, PenLine, RefreshCw } from 'lucide-react'
import { judge } from '@/defense/core'
import { exercises, type Exercise } from '@/defense/workshop'
import { Face, Field, Empty, To, Segments, IconButton, useViva, fmt } from '../shared'
import {
  Back,
  Hero,
  Missing,
  SearchBox,
  StartPost,
  Tabs,
  TakeNote,
  tagMatch,
  usePageDraft,
} from './kit'
import { answerExamples } from './answer-examples'

type Paths = readonly (readonly [string, string])[]
type Side = { id: string; title: string; body: string; label: string; post?: string }
function QuestionPair({ q }: { q: Exercise }) {
  const { state, refresh, busy } = useViva()
  const attempts = state.campus.practice.filter((a) => a.question === q.id)
  const publicAnswers = state.posts.filter((p) => p.question === q.id)
  const preset = answerExamples[q.id]
  const variants: Side[] = [
    ...attempts.map((a, i) => ({
      id: 'own-' + a.id,
      title: fmt(a.at) + ' · 第 ' + (attempts.length - i) + ' 次',
      label: '我的试答 · 仅自己可见',
      body: a.body,
    })),
    ...publicAnswers.map((p) => ({
      id: 'post-' + p.id,
      title: p.title,
      label: '同学发帖 · ' + p.author,
      body: p.description,
      post: p.id,
    })),
    ...(preset
      ? [
          { id: 'a', title: preset[0], label: '示范答法 A', body: preset[1] },
          { id: 'b', title: preset[2], label: '示范答法 B', body: preset[3] },
        ]
      : []),
  ]
  const [ids, pair] = useState<[string, string]>([variants[0]?.id ?? '', variants[1]?.id ?? ''])
  const { draft, save, hint } = usePageDraft('compare:' + q.id, { idea: '' })
  const left = variants.find((x) => x.id === ids[0]) ?? variants[0]
  const right =
    variants.find((x) => x.id === ids[1] && x.id !== left?.id) ??
    variants.find((x) => x.id !== left?.id)
  if (!left || !right) return <Missing path="practice/compare" label="回到同题对照" />
  const choices = [left, right]
  const copy = (v: Side) => '## ' + v.label + ' · ' + v.title + '\n\n' + v.body
  return (
    <div className="wb-space">
      <div className="row apart wrap">
        <Back to="practice/compare">同题对照</Back>
        <div className="row wrap">
          <To path={'practice/' + q.id}>回到个人试讲</To>
          <IconButton icon={RefreshCw} label="刷新公开答法" onClick={refresh} disabled={busy} />
        </div>
      </div>
      <div className="card wb-panel stack wb-pair-head">
        <div className="row wrap">
          <Face id={q.role} size={44} />
          <strong>
            {judge(q.role).name} · {judge(q.role).title}
          </strong>
          <span className="wb-badge">{q.topic}</span>
          <small>{q.level}</small>
        </div>
        <h1>{q.question}</h1>
        <p>{q.hint}</p>
        <div className="row wrap apart">
          <div className="row wrap">
            <span className="wb-badge">示范 {preset ? 2 : 0}</span>
            <span className="wb-badge making">我的试答 {attempts.length}</span>
            <span className="wb-badge campus">公开答法 {publicAnswers.length}</span>
          </div>
          <button className="btn small" type="button" onClick={() => pair([right.id, left.id])}>
            <ArrowLeftRight size={15} />
            交换两侧
          </button>
        </div>
      </div>
      <div className="wb-two wb-pair">
        {choices.map((v, i) => (
          <article className={'card wb-panel stack ink-' + (i ? 'lake' : 'jade')} key={i}>
            <div className="row apart wrap">
              <span className="wb-kicker">
                <i />
                {v.label}
              </span>
              <small>{v.body.length} 字</small>
            </div>
            <select
              aria-label={i ? '右侧答法' : '左侧答法'}
              value={v.id}
              onChange={(e) => {
                const key = e.target.value
                if (key === choices[1 - i]?.id) pair([right.id, left.id])
                else pair(i ? [left.id, key] : [key, right.id])
              }}
            >
              {variants.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label} · {item.title}
                </option>
              ))}
            </select>
            <h2>{v.title}</h2>
            <p className="wb-long">{v.body}</p>
            {v.post ? (
              <To path={'post/' + v.post}>原帖与讨论</To>
            ) : v.id.startsWith('own-') ? (
              <To path="practice/history">我的练习记录</To>
            ) : (
              <small>问辩编写的情境示例，使用时请换成自己项目的事实。</small>
            )}
          </article>
        ))}
      </div>
      <div className="wb-columns">
        <section className="card wb-panel stack">
          <h2 className="row">
            <PenLine size={20} />
            用你的话再讲一次
          </h2>
          <Field label="我准备怎样改" desc="仅自己可见">
            <textarea
              rows={5}
              value={draft.idea}
              maxLength={3000}
              onChange={(e) => save({ idea: e.target.value })}
              placeholder="哪个开头更自然？哪句话听起来像套话？把你自己的做法讲给评委听。"
            />
          </Field>
          <div className="row apart wrap">
            <small>{hint}</small>
            <TakeNote
              source={{ type: 'exercise', question: q.id }}
              title={'同题对照 · ' + q.question}
              book="试讲记录"
              tags={[q.topic, '同题对照']}
              label="整理为私密笔记"
              body={[
                '> ' + q.question,
                copy(left),
                copy(right),
                '## 我的改写',
                draft.idea,
                '## 接着想一想',
                q.follow,
              ].join('\n\n')}
            />
          </div>
        </section>
        <aside className="card wb-panel stack">
          <h3 className="row">
            <MessageCircle size={19} />
            评委再问
          </h3>
          <p>{q.follow}</p>
          <hr />
          <p className="hint">发帖时可选一段历史试答。这里的草稿和对照内容不会自动公开。</p>
          <StartPost to={'community/write/' + q.id} label="写一篇公开答法" />
        </aside>
      </div>
    </div>
  )
}
export function Comparison({ detail, paths }: { detail?: string; paths: Paths }) {
  const { state } = useViva()
  const [query, search] = useState('')
  const [kind, set] = useState<'all' | 'answered' | 'posted'>('all')
  if (detail) {
    const q = exercises.find((x) => x.id === detail)
    return q ? <QuestionPair q={q} /> : <Missing path="practice/compare" label="回到同题对照" />
  }
  const candidates = exercises
    .map((q) => ({
      q,
      own: state.campus.practice.filter((x) => x.question === q.id).length,
      publicCount: state.posts.filter((x) => x.question === q.id).length,
    }))
    .filter(
      ({ q, own, publicCount }) =>
        (kind === 'all' || (kind === 'answered' ? own : publicCount)) &&
        tagMatch(query, [q.question, q.topic, judge(q.role).title].join(' ')),
    )
    .sort((a, b) => b.publicCount - a.publicCount || b.own - a.own)
  return (
    <div className="wb-space">
      <Hero
        motif="talk"
        title="同一道题，换一种讲法"
        label="同题对照"
        desc="把个人试答、情境示范和社区里的公开答法放在一起，听听哪种说法更贴近现场。"
      >
        <To path="practice/compare/q22" bold>
          先看多智能体这题
        </To>
        <To path="community/defense">去答辩互助</To>
      </Hero>
      <Tabs label="练习分区" links={paths} current="practice/compare" />
      <div className="wb-feed-bar">
        <SearchBox value={query} set={search} placeholder="搜索问题、评委或话题" />
        <Segments
          value={kind}
          choose={set}
          label="题目范围"
          items={[
            ['all', '全部'],
            ['answered', '我练过的'],
            ['posted', '有同学发帖'],
          ]}
        />
      </div>
      {candidates.length ? (
        <div className="wb-grid">
          {candidates.map(({ q, own, publicCount }) => {
            const sample = answerExamples[q.id]
            return (
              <a
                href={'#/practice/compare/' + q.id}
                key={q.id}
                className="card wb-template wb-lift ink-jade"
              >
                <div className="row apart">
                  <span className="row">
                    <Face id={q.role} size={32} />
                    {q.topic}
                  </span>
                  <small>{q.level}</small>
                </div>
                <h3>{q.question}</h3>
                {sample && (
                  <div className="wb-tags">
                    <span>{sample[0]}</span>
                    <span>{sample[2]}</span>
                  </div>
                )}
                <div className="row apart wrap">
                  <small>
                    {own} 次试答 · {publicCount} 篇公开答法
                  </small>
                  <span className="link">
                    对照 <ArrowRight size={15} />
                  </span>
                </div>
              </a>
            )
          })}
        </div>
      ) : (
        <Empty
          icon={Mic}
          title={
            query
              ? '换个关键词试试'
              : kind === 'posted'
                ? '还没人分享这组题的答法'
                : '先完成一次试答'
          }
        >
          <To path="practice">去试讲</To>
          <button
            type="button"
            className="link"
            onClick={() => {
              set('all')
              search('')
            }}
          >
            查看全部题目
          </button>
        </Empty>
      )}
    </div>
  )
}
