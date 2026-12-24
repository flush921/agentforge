import { useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  Check,
  ChevronRight,
  Eye,
  Flag,
  History,
  LibraryBig,
  MapPinned,
  MessageCircle,
  Undo2,
  type LucideIcon,
} from 'lucide-react'
import { units } from '@/defense/academy/courses'
import type { StudyState } from '@/defense/academy/state'
import { mission, challenges } from '@/defense/academy/trail'
import { Segments, fmt } from '../shared'
import { exampleStudy, journalOf } from './journal-data'
import { Seal, tones } from './trail-art'
import './journal.css'

function Stat({
  label,
  icon: Icon,
  value,
  total,
  action,
  to,
  tone,
}: {
  label: string
  icon: LucideIcon
  value: number
  total?: number
  action: string
  to: string
  tone: string
}) {
  return (
    <a href={'#/academy/' + to} className={'aj-stat tone-' + tone}>
      <div className="aj-dial">
        {total && (
          <svg viewBox="0 0 72 72" aria-hidden="true">
            <circle
              cx="36"
              cy="36"
              r="31"
              fill="none"
              stroke="currentColor"
              strokeWidth="5"
              opacity=".15"
            />
            {value > 0 && (
              <circle
                cx="36"
                cy="36"
                r="31"
                pathLength="100"
                strokeLinecap="round"
                fill="none"
                stroke="currentColor"
                strokeWidth="5"
                transform="rotate(-90 36 36)"
                strokeDasharray={(100 * value) / total + ' 100'}
              />
            )}
          </svg>
        )}
        <Icon size={25} />
      </div>
      <div className="aj-tally">
        <span>{label}</span>
        <strong>
          {value}
          {total ? <small> / {total}</small> : <small> 份</small>}
        </strong>
      </div>
      <span className="aj-jump">
        {action}
        <ArrowRight size={15} />
      </span>
    </a>
  )
}

export function Journal({ value }: { value: StudyState }) {
  const [preview, show] = useState(false)
  return (
    <div className="aj" data-example={preview || undefined}>
      <header className="ac-row">
        <div className="row wrap">
          <h2>{preview ? '示例足迹' : '学习足迹'}</h2>
          <small aria-live="polite">
            {preview
              ? '虚构同学的练习记录，仅供预览，不计入我的进度。'
              : '标记已读、收藏资料或提交闯关后，进度会更新。'}
          </small>
        </div>
        <button
          type="button"
          className="btn small"
          aria-pressed={preview}
          onClick={() => show(!preview)}
        >
          {preview ? (
            <>
              <Undo2 size={16} />
              回到我的足迹
            </>
          ) : (
            <>
              <Eye size={16} />
              查看示例足迹
            </>
          )}
        </button>
      </header>
      <Entries key={String(preview)} data={preview ? exampleStudy : value} preview={preview} />
    </div>
  )
}

function Entries({ data, preview }: { data: StudyState; preview: boolean }) {
  const { read, trail, saved, nextLesson, nextDrill, passed, stamps, answers, records } =
    journalOf(data)
  const [view, choose] = useState<'drills' | 'classes'>(() =>
    read.length && (!records.length || data.progress[read[0]!.id]!.at > records[0]!.at)
      ? 'classes'
      : 'drills',
  )
  const [expanded, expand] = useState(false)
  const pageSize = expanded ? Infinity : 5
  const entries = view === 'classes' ? read.length : records.length
  return (
    <>
      <section className="aj-stats" aria-label={preview ? '示例进度' : '我的进度'}>
        <Stat
          tone="jade"
          label="学完章节"
          value={read.length}
          total={units.length}
          icon={BookOpen}
          to={nextLesson ? 'lesson/' + nextLesson.id : ''}
          action={nextLesson ? (read.length ? '继续阅读' : '读第一节') : '回到书架'}
        />
        <Stat
          tone="blue"
          label="已过关卡"
          value={passed}
          total={challenges.length}
          icon={Flag}
          to={nextDrill ? 'drill/' + nextDrill.id : 'trail'}
          action={nextDrill ? (records.length || passed ? '继续闯关' : '试第一关') : '重游六站'}
        />
        <Stat
          tone="amber"
          label="我的收藏"
          value={saved.length}
          icon={Bookmark}
          action="去资源库"
          to="library"
        />
      </section>
      <section className="ac-panel aj-journey">
        <div className="ac-row">
          <h2>
            <MapPinned size={19} />
            六站足迹{' '}
            <small>
              已集 {stamps} / {trail.length} 枚印章
            </small>
          </h2>
          <a className="link" href="#/academy/trail">
            问辩之路 <ChevronRight size={15} />
          </a>
        </div>
        <div className="aj-stations">
          {trail.map((station, i) => {
            const full = station.done === station.drills.length
            return (
              <a
                key={station.id}
                className={'tone-' + tones[i]}
                href={'#/academy/trail/' + station.id}
                data-lit={station.done > 0 || undefined}
                data-next={station.id === nextDrill?.station || undefined}
              >
                <span className="aj-medallion">
                  <Seal n={i} />
                  {full && (
                    <i title="本站已通关">
                      <Check size={14} />
                    </i>
                  )}
                </span>
                <strong>{station.place}</strong>
                <small>
                  {station.title} · {station.done}/{station.steps.length}
                </small>
                <span className="aj-pips" aria-hidden="true">
                  {station.steps.map((lit, i) => (
                    <i data-lit={lit || undefined} key={i} />
                  ))}
                </span>
              </a>
            )
          })}
        </div>
        <div className="aj-next">
          <span>
            {nextDrill ? (
              <>
                下一关　<strong>{nextDrill.title}</strong>
              </>
            ) : (
              '已通过全部关卡'
            )}
          </span>
          <small>每过一关点亮一格，集齐本站 {trail[0]!.steps.length} 格即可获得印章。</small>
          {nextDrill && (
            <a className="link" href={'#/academy/drill/' + nextDrill.id}>
              去试试 <ArrowRight size={14} />
            </a>
          )}
        </div>
      </section>
      <div className="ac-profile">
        <section className="ac-panel aj-recent">
          <div className="ac-row">
            <h2>
              <History size={18} />
              {preview ? '示例记录' : '最近练习'}
            </h2>
            <Segments
              label="练习类别"
              value={view}
              choose={(v) => {
                choose(v)
                expand(false)
              }}
              items={[
                ['drills', '闯关记录'],
                ['classes', '随堂回答'],
              ]}
            />
          </div>
          <small>
            {view === 'drills'
              ? '保留最近 80 次闯关。口述由本人自评，选择和排序按题目校对。'
              : '已读 ' + read.length + ' 节，已写下 ' + answers + ' 份回答。'}
          </small>
          {view === 'classes'
            ? read.slice(0, pageSize).map((u) => {
                const row = data.progress[u.id]!
                return (
                  <details key={u.id}>
                    <summary>
                      <ChevronRight size={15} />
                      <strong>{u.title}</strong>
                      <small>{row.text ? '已试答' : '已读'}</small>
                      <time>{fmt(row.at)}</time>
                    </summary>
                    <p>{row.text || '这节课已读完，还可以补上一句自己的回答。'}</p>
                    <a href={'#/academy/lesson/' + u.id} className="link">
                      回到课程 <ArrowRight size={14} />
                    </a>
                  </details>
                )
              })
            : records.slice(0, pageSize).map((a) => {
                const c = mission(a.item)!
                return (
                  <details key={a.id}>
                    <summary>
                      <ChevronRight size={15} />
                      <strong>{c.title}</strong>
                      <small data-retry={a.result === 'again' || undefined}>
                        {a.result === 'ok' ? '已通过' : '再练一次'}
                      </small>
                      <time>{fmt(a.at)}</time>
                    </summary>
                    <p>{a.body || a.choices.map((i) => c.choices?.[i]).join(' → ')}</p>
                    <p className="hint">{c.check}</p>
                    <a className="link" href={'#/academy/drill/' + a.item}>
                      再练一遍 <ArrowRight size={14} />
                    </a>
                  </details>
                )
              })}
          {!entries && (
            <a
              className="aj-blank"
              href={
                view === 'classes'
                  ? '#/academy/lesson/' + units[0]!.id
                  : '#/academy/drill/' + challenges[0]!.id
              }
            >
              <MessageCircle size={18} />
              {view === 'classes'
                ? '从第一节开始，试着写两句开场白。'
                : '试试第一道选择题，提交后就有第一条记录。'}
              <ArrowRight size={16} />
            </a>
          )}
          {entries > 5 && (
            <button className="link" type="button" onClick={() => expand(!expanded)}>
              {expanded ? '收起记录' : '展开全部 ' + entries + ' 条'}
            </button>
          )}
        </section>
        <aside className="ac-panel aj-saved">
          <div className="ac-row">
            <h2>
              <Bookmark size={18} />
              {preview ? '示例收藏' : '我的收藏'}
            </h2>
            <a href="#/academy/library" className="link">
              浏览资源库
              <ChevronRight size={15} />
            </a>
          </div>
          {saved.map((v) => (
            <a
              key={v.id}
              className="ac-logline"
              href={'#/academy/' + ('category' in v ? 'read' : 'lesson') + '/' + v.id}
            >
              <span>{'category' in v ? v.category : '实训课'}</span>
              <strong>{v.title}</strong>
              <ChevronRight size={15} />
            </a>
          ))}
          {!saved.length && (
            <a className="aj-blank" href="#/academy/library">
              <LibraryBig size={18} />
              在课程或资料里点「收藏」，就能在这里找到它。
              <ArrowRight size={16} />
            </a>
          )}
        </aside>
      </div>
    </>
  )
}
