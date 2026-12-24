import { useState } from 'react'
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Play,
  RotateCcw,
  Plus,
  Landmark,
  ArrowLeft,
  Check,
  MousePointerClick,
  BadgeInfo,
} from 'lucide-react'
import { examples, type Post } from '@/defense/core'
import { exhibitions } from '@/defense/workshop'
import { MiniatureWorld } from '../miniature-world'
import { chime } from '../glass-audio'
import { CaseArt } from '../case-art'
import './exhibit.css'

const shows = [
  {
    title: '三校择校，谁来拦下草率的建议？',
    source: 'AgentForge · 根据省赛流程改编的交互示范',
    steps: [
      [
        '调研',
        '三份调查汇成初稿',
        '三个调研任务分别整理一所学校。写作环节据此给出了建议。',
        '初稿　/　建议把甲校放在第一档。',
        '送去审校',
      ],
      [
        '退回',
        '审校发现一处遗漏',
        '学生的选科组合还没有确认，直接给出档位有风险。你想把意见交给谁？',
        '审校意见　/　标出推荐的前提。',
        '带上意见交回写作',
      ],
      [
        '修订',
        '写作环节拿到初稿和意见',
        '保留三份调研，改写有问题的建议。修改前后可以单独查看。',
        '修订稿　/　若选科满足要求，再考虑甲校。',
        '复核修订稿',
      ],
      [
        '复核',
        '核对前提，结束本轮',
        '不确定的条件已经标出。真实运行时还要检查剩余预算和轮次，避免无限返工。',
        '保留了初稿、退回意见和修订稿。',
        '再来一次',
      ],
    ],
  },
  {
    title: '水表降了多少？自己拨一次表。',
    source: '澄流 · 两栋宿舍试点抄表记录（练习）',
    steps: [
      [
        '改造前',
        '读取试点基线',
        '两栋宿舍，改造前两周合计用水 1 200 吨。记住表盘现在的位置。',
        '1 200 吨　/　改造前两周',
        '切换到改造后',
      ],
      [
        '改造后',
        '指针回落了三格',
        '同一组宿舍在改造后两周用水 900 吨。宣传页说下降了 30%，和表盘一致吗？',
        '900 吨　/　改造后两周',
        '核算降幅',
      ],
      [
        '核算',
        '降幅为 25%',
        '这张表只记录两栋宿舍。入住人数、节假日还没校正，暂时无法推算全校节水效果。',
        '(1 200 − 900) ÷ 1 200 = 25%',
        '重新读表',
      ],
    ],
  },
  {
    title: '如果实时字幕少听了一个字',
    source: '拾声 · 听写测试摘要（练习），例句为模拟字幕',
    steps: [
      [
        '安静',
        '领夹麦克风，安静教室',
        '实验课的 200 个关键词里，有 195 个识别正确。现在换到后排听同一句话。',
        '这项结果不能推广到全校。',
        '切到嘈杂教室',
      ],
      [
        '嘈杂',
        '固定座位，环境声增加',
        '嘈杂教室里，100 个关键词只识别对了 79 个。看看字幕少了哪个关键字。',
        '这项结果能推广到全校。',
        '标记并对照原话',
      ],
      [
        '对照',
        '一个“不”改变了结论',
        '把听不清的词标出来，请主讲确认。即使安静场景准确率高，也要单独说明嘈杂环境下的表现。',
        '原话　/　这项结果不能推广到全校。',
        '重新对照',
      ],
    ],
  },
] as const
const places = examples.map((m, i) => ({
  title: m.title,
  sub: '查看' + m.sub,
  x: [50, 81, 19][i]!,
  y: [26, 13, 13][i]!,
}))
function Guide({ selected, select }: { selected: number; select: (i: number) => void }) {
  return (
    <div className="ex-flat">
      {examples.map((e, i) => (
        <button
          key={e.id}
          onClick={() => select(i)}
          aria-pressed={i === selected}
          aria-label={'查看' + e.title + '展品'}
        >
          <CaseArt id={e.id} />
        </button>
      ))}
    </div>
  )
}
export function Exhibit({
  works,
  reviewing,
  browse,
}: {
  works: Post[]
  reviewing: boolean
  browse: () => void
}) {
  const [index, set] = useState(0)
  const [phase, step] = useState(-1)
  const [hint, showHint] = useState(false)
  const sample = examples[index]!
  const post = works.find((w) => w.example === sample.id)
  const info = exhibitions[sample.id]
  const show = shows[index]!
  const frame = show.steps[phase]
  const last = phase === show.steps.length - 1
  function play(n: number) {
    showHint(false)
    chime(n < 0 ? 'return' : n === 0 ? 'on' : 'step', n / show.steps.length)
    step(n)
  }
  function select(i: number) {
    if (i === index) {
      play(frame ? (last ? 0 : phase + 1) : 0)
      return
    }
    step(-1)
    showHint(false)
    set(i)
    chime('seat', i / 3)
  }
  return (
    <section aria-label="三维作品展厅" className="exhibit">
      <div className="ex-heading">
        <h1>
          <Landmark size={23} /> 作品展厅
        </h1>
        <div className="row">
          <a
            className="link"
            href={reviewing ? '#/works' : '#/reviews'}
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey) browse()
            }}
          >
            {reviewing ? '看全部作品' : '去互评中心'} <ArrowUpRight size={15} />
          </a>
          <a className="btn small" href="#/works/new">
            <Plus size={14} /> 发布作品
          </a>
        </div>
      </div>
      <div className="ex-room">
        <div className="ex-theatre">
          <MiniatureWorld
            kind="gallery"
            places={places}
            selected={index}
            select={select}
            phase={phase}
          >
            <Guide selected={index} select={select} />
          </MiniatureWorld>
          {frame && (
            <button className="ex-back" onClick={() => play(-1)}>
              <ArrowLeft size={15} />
              全景
            </button>
          )}
        </div>
        <aside className="ex-panel">
          <div className="ex-toolbar">
            <span>
              <i /> 常设展　/　0{index + 1}　{frame && sample.title}
            </span>
            <div>
              <button aria-label="上一件展品" onClick={() => select((index + 2) % 3)}>
                <ChevronLeft size={18} />
              </button>
              <button aria-label="下一件展品" onClick={() => select((index + 1) % 3)}>
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
          <div key={index + ':' + phase} className="ex-copy" aria-live="polite">
            {frame ? (
              <>
                <div className="ex-steps">
                  {show.steps.map(([name], j) => (
                    <button key={j} aria-pressed={j === phase} onClick={() => play(j)}>
                      {name}
                    </button>
                  ))}
                </div>
                <h2>{frame[1]}</h2>
                <p>{frame[2]}</p>
                <div className="ex-result">
                  {index === 1 && (
                    <span
                      className="ex-dial"
                      style={{ '--ratio': phase === 0 ? '100%' : '75%' } as React.CSSProperties}
                    />
                  )}
                  {index === 2 && phase === 2 ? (
                    <>
                      原话　/　这项结果<mark>不</mark>能推广到全校。
                    </>
                  ) : (
                    frame[3]
                  )}
                </div>
                {hint && (
                  <p className="ex-hint">
                    调研已经完成。重跑调研不会自动修正写作时省略的前提，试试只改动建议。
                  </p>
                )}
                <small>{show.source}</small>
              </>
            ) : (
              <>
                <div className="ex-id">
                  {sample.tag}　·　{sample.category}
                </div>
                <h2>{sample.title}</h2>
                <strong>{sample.sub}</strong>
                <p>{info.lead}</p>
                <div className="ex-invite">
                  <MousePointerClick size={17} />
                  {show.title}
                </div>
              </>
            )}
          </div>
          <div className="ex-actions">
            {index === 0 && phase === 1 && !hint && (
              <button className="btn small" onClick={() => showHint(true)}>
                重跑调研
              </button>
            )}
            <button
              className="btn primary"
              onClick={() => play(frame ? (last ? 0 : phase + 1) : 0)}
            >
              {last ? <RotateCcw size={15} /> : frame ? <Check size={15} /> : <Play size={15} />}
              {frame ? frame[4] : '动手试一遍'}
            </button>
            {post && (!frame || last) && (
              <a className="link" href={'#/works/' + post.id}>
                进入展位
                <ArrowUpRight size={16} />
              </a>
            )}
            {frame && !last && phase > 0 && (
              <button aria-label="上一步" className="link" onClick={() => play(phase - 1)}>
                <ChevronLeft size={14} />
                上一步
              </button>
            )}
          </div>
        </aside>
      </div>
      <div className="ex-foot">
        <BadgeInfo size={14} /> 互动模型仅作原理演示，点击展位可查看项目介绍和同学评价。
      </div>
    </section>
  )
}
