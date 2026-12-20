import { useState } from 'react'
import { ArrowRight, ArrowUpRight, GitCompareArrows, History } from 'lucide-react'
import { type Reading } from '@/defense/core'
import {
  comparisons,
  displayReading,
  outcomes,
  summaryOfChange,
  updateLabel,
} from '@/defense/changes'
import { useProject, fmt } from './shared'
import { pathFor } from './client'

export function ChangeHint() {
  const p = useProject()
  const latest = p.changes?.[0]
  if (!latest) return null
  return (
    <a className="change-link" href={'#/' + pathFor(p.id, 'report', 'changes')}>
      <GitCompareArrows size={19} />
      <strong>
        材料 V{latest.revision - 1} → V{latest.revision}
      </strong>
      <span className="flex1">{summaryOfChange(latest)}</span>
      <b className="row">
        对照变更 <ArrowUpRight size={16} />
      </b>
    </a>
  )
}
function Measure({ version, m }: { version: number; m?: Reading }) {
  return (
    <div className="change-measure">
      <small>V{version}</small>
      {m ? (
        <>
          <strong>{displayReading(m)}</strong>
          <p>
            {m.formula === 'fraction' ? m.a + ' ÷ ' + m.b : '(' + m.b + ' − ' + m.a + ') ÷ ' + m.b}
            {m.unit ? ' · ' + m.unit : ''}
          </p>
          <small>{m.source}</small>
          {m.data && m.data !== m.source && <small>{m.data}</small>}
        </>
      ) : (
        <p>未找到可比的计数</p>
      )}
    </div>
  )
}
export function ChangeReview() {
  const p = useProject()
  const [version, select] = useState(0)
  const c = p.changes?.find((x) => x.revision === version) ?? p.changes?.[0]
  if (!c) return null
  const diffs = comparisons(c)
  const prior = c.revision - 1
  return (
    <section className="card padded stack change-review">
      <div className="row apart wrap">
        <h3 className="row">
          <GitCompareArrows size={19} />
          换版复查
        </h3>
        {p.changes!.length === 1 ? (
          <strong>
            V{prior} → V{c.revision}
          </strong>
        ) : (
          <label className="row">
            <History size={16} />
            <select
              aria-label="对照相邻版本"
              value={c.revision}
              onChange={(e) => select(Number(e.target.value))}
            >
              {p.changes!.map((v) => (
                <option key={v.revision} value={v.revision}>
                  V{v.revision - 1} → V{v.revision}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div>
        <p>
          {c.by} {updateLabel(c)}
        </p>
        <small>
          {fmt(c.at, true)} · V{prior} 的 {c.oldAnswers} 轮回答留在原版本，新版需重新核查。
        </small>
      </div>
      {diffs.map(({ old, current, outcome }) => {
        const item = current ?? old!
        const question =
          c.revision === p.revision && current && p.issues.find((q) => q.id === current.issue)
        const answer =
          old &&
          p.answers.findLast(
            (a) => a.issue === old.issue && a.revisionNumber === prior && a.revision,
          )
        const changedData = old && current && (old.a !== current.a || old.b !== current.b)
        const improved = outcome === 'clear' || outcome === 'close'
        return (
          <div className="stack tight change-item" key={item.issue}>
            <div className="row wrap apart">
              <div className="row">
                <strong>{item.metric}</strong>
                <span
                  className={
                    'chip ' + (improved ? 'jade' : outcome === 'added' ? 'gray' : 'orange')
                  }
                >
                  {outcomes[outcome]}
                </span>
              </div>
              {question && (
                <a href={'#/' + pathFor(p.id, 'overview', question.id)} className="link">
                  查看本版问题 <ArrowUpRight size={15} />
                </a>
              )}
            </div>
            <div className="change-grid">
              <Measure version={prior} m={old} />
              <ArrowRight size={17} />
              <Measure version={c.revision} m={current} />
            </div>
            {changedData && (
              <p className="hint">原始计数有变动，请确认两次复算的样本和统计方法可比。</p>
            )}
            {outcome === 'missing' && (
              <p className="hint">原有陈述或依据未能再次配对，该问题仍需人工检查。</p>
            )}
            {answer && (
              <details className="more">
                <summary>
                  对照 V{prior} 的修订建议 · {answer.name}
                </summary>
                <p className="prose">{answer.revision}</p>
              </details>
            )}
          </div>
        )
      })}
      <p className="hint">
        {diffs.length
          ? '按同名指标、单位和公式对照。数字一致只说明算术相符，还需复核范围与原文。'
          : '未提取可直接对比的计数。可结合下方历史答辩与本版材料人工核对。'}
      </p>
    </section>
  )
}
