import {
  Files,
  ScanLine,
  Network,
  Mic,
  ClipboardCheck,
  ChartNoAxesCombined,
  ChevronRight,
} from 'lucide-react'
import { resolved, type SessionProject } from '@/defense/core'
import { hasForgeEdits } from '@/defense/forge-edits'
import { pathFor, type Tab } from './client'
import { LiquidRail } from './liquid-rail'

export const routeSteps = [
  ['files', '项目材料', '导入文档、视频与数据', Files],
  ['overview', '多模态分析', '对照原文，找出疑点', ScanLine],
  ['graph', '证据图谱', '追踪结论的出处', Network],
  ['room', '答辩厅', '三位评委现场提问', Mic],
  ['tasks', '团队整改', '分工补证与复核', ClipboardCheck],
  ['report', '复盘报告', '对照各版答辩记录', ChartNoAxesCombined],
] as const
function progress(p: SessionProject, tab: Tab) {
  const types = new Set(p.documents.map((x) => x.kind)).size
  switch (tab) {
    case 'files':
      return p.documents.length ? p.documents.length + ' 份 · ' + types + ' 类' : '导入材料'
    case 'overview':
      return p.issues.length ? p.issues.length + ' 条问题' : '提取疑点'
    case 'graph':
      return new Set(p.issues.flatMap((q) => q.refs.map((r) => r.doc + '/' + r.n))).size + ' 处原文'
    case 'room':
      return p.issues.filter(resolved).length + ' / ' + p.issues.length + ' 已处理'
    case 'tasks':
      return p.tasks.length
        ? p.tasks.filter((x) => x.state !== 'done').length + ' 项待办'
        : hasForgeEdits(p)
          ? '查看整改示范'
          : '分工与复核'
    case 'report':
      return p.answers.length ? p.answers.length + ' 轮记录' : '查看进展'
  }
}

export function Journey({
  project,
  tab,
  onOpen,
  busy,
  item,
}: {
  project?: SessionProject
  tab?: Tab
  onOpen?: (tab: Tab) => void
  busy?: boolean
  item?: string
}) {
  const active = project?.issues.some((q) => q.id === item) ? item : undefined
  return (
    <nav className={'journey ' + (project ? 'process-nav' : 'tour-nav')} aria-label="项目答辩流程">
      {routeSteps.map(([key, name, hint, Icon], i) => {
        const content = (
          <>
            <span className="journey-icon">
              <Icon size={project ? 18 : 21} strokeWidth={1.85} />
            </span>
            <span className="journey-copy">
              <b>
                <span>0{i + 1}</span>
                {name}
              </b>
              <small>{project ? progress(project, key) : hint}</small>
            </span>
            {i + 1 < routeSteps.length && <ChevronRight className="trail-arrow" size={15} />}
          </>
        )
        return project ? (
          <a
            key={key}
            className={'step-' + key}
            href={
              '#/' +
              pathFor(
                project.id,
                key,
                ['room', 'graph', 'overview'].includes(key) ? active : undefined,
              )
            }
            aria-current={tab === key ? 'step' : undefined}
          >
            {content}
          </a>
        ) : (
          <button
            key={key}
            type="button"
            className={'step-' + key}
            onClick={() => onOpen?.(key)}
            disabled={busy}
          >
            {content}
          </button>
        )
      })}
      {project && tab && <LiquidRail variant="journey" value={tab} />}
    </nav>
  )
}
