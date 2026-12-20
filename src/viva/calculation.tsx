import { useState } from 'react'
import { ArrowRight, RotateCcw, Calculator, Check, Info } from 'lucide-react'
import { type Check as Test } from '@/defense/core'
import { routing, records, means, historian, savings, calculate, pct } from '@/defense/numbers'
import { Segments, num, Modal, useViva } from './shared'
export function Calculation({ check }: { check: Test }) {
  return (
    <div className="lab">
      <div className="row apart">
        <h4 className="row">
          <Calculator size={18} />
          数据复算
        </h4>
        <small>{check.kind === 'cost' ? '历史样本估算' : '按原始记录计算'}</small>
      </div>
      {check.kind === 'accuracy' ? (
        <Matrix />
      ) : check.kind === 'cost' ? (
        <Costs />
      ) : (
        <Trial check={check} />
      )}
    </div>
  )
}
function Matrix() {
  const [version, pick] = useState<'diag' | 'all'>('diag')
  const [cell, select] = useState<[number, number]>()
  const original = version === 'all'
  const { value, correct, count, matrix, extras } = routing(original)
  const filtered = cell ? records.filter((r) => r.min === cell[0] && r.level === cell[1]) : extras
  return (
    <>
      <div className="calc-read">
        <span>
          {correct} <small>/ {count} 轮</small>
        </span>
        <ArrowRight size={18} />
        <strong>{pct(value)}</strong>
        <Segments
          label="判分规则"
          items={[
            ['diag', '只看对角线'],
            ['all', '按原始标签'],
          ]}
          value={version}
          choose={pick}
        />
      </div>
      <div className="matrix-pair">
        <div>
          <table className="matrix" aria-label="混淆矩阵">
            <thead>
              <tr>
                <th title="行按最低期望级别，列为预测级别">行 / 列</th>
                {matrix.map((_, i) => (
                  <th key={i}>L{i}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrix.map((row, i) => (
                <tr key={i}>
                  <th>L{i}</th>
                  {row.map((n, j) => {
                    const extra = extras.filter((x) => x.min === i && x.level === j).length
                    return (
                      <td key={j}>
                        <button
                          type="button"
                          className={
                            i === j
                              ? 'correct'
                              : extra
                                ? original
                                  ? 'correct extra'
                                  : 'possible'
                                : ''
                          }
                          aria-label={`标注 L${i}，预测 L${j}，共 ${n} 轮${extra ? '，其中 ' + extra + ' 轮允许双标签' : ''}`}
                          aria-pressed={!!cell && i === cell[0] && j === cell[1]}
                          onClick={() =>
                            select(cell && i === cell[0] && j === cell[1] ? undefined : [i, j])
                          }
                          disabled={!n}
                        >
                          {n}
                          {extra > 0 && <sup>*</sup>}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <small>行按最低标注分组，列为预测。点击格子查看逐轮记录。</small>
        </div>
        <div className="records">
          <div className="row apart">
            <strong>
              {cell ? `L${cell[0]} → L${cell[1]} · ${filtered.length} 轮` : '* 对角线外的 4 次命中'}
            </strong>
            {cell && (
              <button type="button" className="link" onClick={() => select(undefined)}>
                返回
              </button>
            )}
          </div>
          <div>
            {filtered.map((x) => (
              <div key={x.id + x.round}>
                <span>
                  {x.id} · 第 {x.round} 轮
                </span>
                <b>{x.allowed.map((v) => 'L' + v).join('/')}</b>
                <ArrowRight size={13} /> L{x.level}
                <span>
                  {(original ? x.allowed.includes(x.level) : x.min === x.level) ? (
                    <Check aria-label="计入" size={14} />
                  ) : (
                    <i>−</i>
                  )}
                </span>
              </div>
            ))}
          </div>
          <p>
            {original
              ? '3 道双标签题同时接受 L3 和 L4。按原判分代码，另有 4 轮预测为 L4 也算命中。'
              : '矩阵把多标签题放在较低级别这一行。切换到原始标签，再算一次。'}
          </p>
        </div>
      </div>
    </>
  )
}
function Costs() {
  const [floor, pick] = useState(0)
  const { full, cost, levels, count, value } = savings(floor)
  return (
    <>
      <div className="calc-read">
        <span>
          {count / 2} 题 <small>/ {count} 轮</small>
        </span>
        <ArrowRight size={18} />
        <strong>省 {pct(value)}</strong>
        <Segments
          label="题目范围"
          items={[
            ['0', '全部'],
            ['3', '仅 L3 及以上'],
            ['4', '仅 L4'],
          ]}
          value={String(floor)}
          choose={(f) => pick(Number(f))}
        />
      </div>
      <div className="cost-bars">
        {[full, cost].map((n, i) => (
          <div key={i}>
            <span>{i ? '自适应' : '固定 L4'}</span>
            <div>
              <i style={{ width: (100 * n) / full + '%' }} />
            </div>
            <strong>{num(Math.round(n))}</strong>
          </div>
        ))}
      </div>
      <label className="floor row">
        <span>最低标注 ≥ L{floor}</span>
        <input
          type="range"
          min={0}
          max={4}
          step={1}
          value={floor}
          onChange={(e) => pick(Number(e.target.value))}
        />
      </label>
      <details className="more">
        <summary>查看 Token 估算明细</summary>
        <table className="plain-table">
          <thead>
            <tr>
              <th>级别</th>
              <th>样本数</th>
              <th>均值</th>
              <th>预测轮次</th>
              <th>用量</th>
            </tr>
          </thead>
          <tbody>
            {means.map((mean, i) => (
              <tr key={i}>
                <td>L{i}</td>
                <td>{historian[i]!.length}</td>
                <td>{num(mean)}</td>
                <td>{levels[i]}</td>
                <td>{num(mean * levels[i]!)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      <p className="hint">
        18 次历史运行按级别估算消耗，基线为同轮数全部使用 L4。结果受题目构成影响，尚无逐题对照实测。
      </p>
    </>
  )
}
function Trial({ check }: { check: Extract<Test, { a: number }> }) {
  const [a, setA] = useState(String(check.a))
  const [b, setB] = useState(String(check.b))
  const ratio = check.kind === 'fraction'
  const value = a.trim() && b.trim() ? calculate(check.kind, Number(a), Number(b)) : null
  const trial = Number(a) !== check.a || Number(b) !== check.b || value === null
  return (
    <>
      <div className="calc-read">
        <span>
          {check.claim === undefined ? '待确认' : check.claim + '%'} <small>材料陈述</small>
        </span>
        <ArrowRight size={18} />
        <strong>{value === null ? '—' : pct(value)}</strong>
        <small>{trial ? '试算值' : '复算值'}</small>
        {trial && (
          <button
            type="button"
            className="link"
            onClick={() => {
              setA(String(check.a))
              setB(String(check.b))
            }}
          >
            <RotateCcw size={14} />
            还原
          </button>
        )}
      </div>
      {check.groups && check.groups.length > 1 && (
        <div className="groups-check">
          <div className="row apart wrap">
            <strong>{check.method === 'sentence' ? '对照材料中的不同场景' : '逐组核对'}</strong>
            <small>
              {check.method === 'predictions'
                ? check.rows + ' 条预测，逐行核对标注'
                : check.method === 'sum'
                  ? check.rows + ' 行，按合计值复算'
                  : '各自试算，不合并样本'}
            </small>
          </div>
          {check.groups.map((group, i) => {
            const ratio = calculate(check.kind, group.a, group.b)!
            const active = Number(a) === group.a && Number(b) === group.b
            return (
              <button
                key={i}
                type="button"
                className="scope-bar"
                aria-pressed={active}
                onClick={() => {
                  setA(String(group.a))
                  setB(String(group.b))
                }}
              >
                <span title={group.label} className="clip">
                  {group.label}
                </span>
                <span className="scope-track">
                  <i style={{ width: Math.min(100, Math.abs(ratio) * 100) + '%' }} />
                </span>
                <span>
                  {group.a} / {group.b}
                </span>
                <strong>{pct(ratio)}</strong>
              </button>
            )
          })}
          <p className="hint">
            点击分组可代入试算。
            {check.method === 'sum' || check.method === 'predictions'
              ? '汇总时先加总计数，再计算比例。'
              : '用户群体或测试条件不同，不能直接外推。'}
          </p>
        </div>
      )}
      <div className="row trial">
        <label>
          {ratio ? '命中数' : '变更后'}
          <input type="number" step="any" value={a} onChange={(e) => setA(e.target.value)} />
        </label>
        <label>
          {ratio ? '样本量' : '变更前'}
          <input type="number" step="any" value={b} onChange={(e) => setB(e.target.value)} />
        </label>
        <span>{check.unit}</span>
      </div>
      {value === null ? (
        <p className="red hint">请检查分母、数值大小和单位。</p>
      ) : (
        <p className="hint">
          {ratio ? `${a} ÷ ${b}` : `(${b} − ${a}) ÷ ${b}`} = {pct(value)}。
          {trial ? '试算不会改动原始证据。' : '修改输入可试算其他情况。'}
        </p>
      )}
      <p className="hint row">
        <Info size={14} />
        请先核对样本、时间与单位是否一致，再决定是否更正。
      </p>
    </>
  )
}
export function OpenLab({ check }: { check: Test }) {
  const { show } = useViva()
  return (
    <button
      className="btn small soft"
      type="button"
      onClick={() =>
        show(
          <Modal title="核对计算依据" width={715}>
            <Calculation check={check} />
          </Modal>,
        )
      }
    >
      <Calculator size={16} />
      动手复算
    </button>
  )
}
