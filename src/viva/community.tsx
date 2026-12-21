import { useMemo, useState } from 'react'
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  ChevronRight,
  Clock3,
  History,
  MessageCircle,
  NotebookPen,
} from 'lucide-react'
import { judges, judge, verdicts } from '@/defense/core'
import { stamp } from '@/defense/document'
import { Login } from './account'
import { pathFor } from './client'
import { useViva, Segments, Empty, To, Face, Status, fmt } from './shared'

export function AnswerHistory() {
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
          <h2>项目答辩档案</h2>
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
          <To path={kind === 'own' ? 'projects' : 'works'} bold>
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
