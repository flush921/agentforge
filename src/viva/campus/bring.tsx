import dynamic from 'next/dynamic'
import { useState } from 'react'
import { ArrowRight, FolderPlus, MessageSquarePlus } from 'lucide-react'
import { type Role } from '@/defense/core'
import { Field, Modal, To, useViva } from '../shared'

const Challenge = dynamic(() => import('../followup').then((m) => m.Challenge))
const TaskForm = dynamic(() => import('../team').then((m) => m.TaskForm))

function PickProject({ seed, role, task }: { seed: string; role: Role; task?: string }) {
  const { state, run, show, busy, notify } = useViva()
  const [pid, choose] = useState(task ?? '')
  const eligible = state.projects.filter((x) => (task ? x.id === task : x.docs > 0))
  return (
    <Modal title={task ? '把建议交给团队' : '拿这道题问我的项目'} width={500}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault()
          const target = pid || eligible[0]?.id
          if (!target) return
          const s = await run({ op: 'open', pid: target })
          if (s?.project?.id !== target) return
          if (!task && !s.project.documents.length) return notify('请先添加项目材料。', true)
          show(
            task ? (
              <TaskForm preset={seed.slice(0, 160)} />
            ) : (
              <Challenge draft={seed} initial={role} />
            ),
          )
        }}
      >
        <p className="callout">{seed}</p>
        {eligible.length ? (
          <>
            <Field label="选择项目">
              <select value={pid || eligible[0]?.id} onChange={(e) => choose(e.target.value)}>
                {eligible.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                    {p.sample ? ' · 练习副本' : ''}
                  </option>
                ))}
              </select>
            </Field>
            <small>
              {task
                ? '下一步可以调整任务内容和负责人，确认后才会加入团队看板。'
                : '下一步可修改问法并匹配项目材料，确认后才会写入团队的评审台。'}
            </small>
            <button className="btn primary" disabled={busy}>
              继续 <ArrowRight size={15} />
            </button>
          </>
        ) : (
          <>
            <p>请先打开一个有材料的项目，或在展厅里试用练习案例。</p>
            <div className="row wrap">
              <To path="projects">打开项目空间</To>
              <To path="works">作品展厅</To>
            </div>
          </>
        )}
      </form>
    </Modal>
  )
}
export function Bring({
  seed,
  role = 'data',
  task,
  label,
}: {
  seed: string
  role?: Role
  task?: string
  label?: string
}) {
  const { show, busy } = useViva()
  return (
    <button
      className="btn small"
      type="button"
      disabled={busy}
      onClick={() => show(<PickProject seed={seed} role={role} task={task} />)}
    >
      {task ? <FolderPlus size={15} /> : <MessageSquarePlus size={15} />}
      {label ?? (task ? '加入团队整改' : '拿这道题问我的项目')}
    </button>
  )
}
