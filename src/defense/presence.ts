import { z } from 'zod'

export const projectAreas = {
  overview: '多模态分析',
  files: '项目材料',
  graph: '证据图谱',
  room: '答辩厅',
  tasks: '团队整改',
  report: '复盘报告',
} as const
export type ProjectArea = keyof typeof projectAreas
export const pulseSchema = z.object({
  op: z.literal('pulse'),
  pid: z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/),
  area: z.enum(['overview', 'files', 'graph', 'room', 'tasks', 'report']),
})
export type Pulse = z.infer<typeof pulseSchema>
export type ActiveMembers = { version: number; active: { id: string; area: ProjectArea }[] }
export const pulseInterval = 10000
export const pulseLifetime = pulseInterval * 3
