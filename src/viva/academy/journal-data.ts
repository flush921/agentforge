import type { RecordEntry, StudyState } from '@/defense/academy/state'
import { units, findUnit } from '@/defense/academy/courses'
import { challenges, stations, mission } from '@/defense/academy/trail'
import { resource } from '@/defense/academy/library'

// Only the journal can read this fixture. Never initialize useStudy or send a
// study action from it. Dates belong to a fictional practice week.
const day = Date.UTC(2026, 11, 7, 10)
const sampleAttempts: RecordEntry[] = [
  {
    id: 'ex-5',
    item: 'evidence-3',
    at: day + 29600000,
    result: 'again',
    seconds: 31,
    body: '这次测试效果很好，但我还没指出具体是哪张表。',
    choices: [],
  },
  {
    id: 'ex-4',
    item: 'evidence-2',
    at: day + 29100000,
    result: 'ok',
    seconds: 0,
    body: '',
    choices: [0, 1, 2, 3],
  },
  {
    id: 'ex-3',
    item: 'evidence-1',
    at: day + 28600000,
    result: 'ok',
    seconds: 0,
    body: '',
    choices: [2],
  },
  {
    id: 'ex-2',
    item: 'words-2',
    at: day + 7700000,
    result: 'ok',
    seconds: 18,
    body: '请看最右边的状态栏。第二行的任务已经从待补充变成了待复核。',
    choices: [],
  },
  {
    id: 'ex-1',
    item: 'words-1',
    at: day + 7200000,
    result: 'ok',
    seconds: 0,
    body: '',
    choices: [0],
  },
]
export const exampleStudy: StudyState = {
  progress: {
    'speak-1': {
      at: day,
      text: '晚自习前，小夏爬到三楼才发现自习室满了。我们让她在宿舍就能查到空座。',
    },
    'speak-2': { at: day + 600000, text: '点一下楼层，就能看到哪些教室还有空位。' },
    'speak-3': { at: day + 1500000, text: '' },
    'tech-1': {
      at: day + 2400000,
      text: '点击楼层后，后端筛掉未开放的教室，按更新时间返回余座信息。',
    },
    'slides-1': { at: day + 5300000, text: '' },
    'research-1': { at: day + 27400000, text: '只展示两栋教学楼的记录，把试点范围写进图表标题。' },
  },
  bookmarks: ['research-1', 'deck-1', 'speak-2', 'guide-1'],
  lists: {},
  passes: [
    ...stations[0]!.drills.map((d) => d.id),
    ...sampleAttempts.filter((a) => a.result === 'ok').map((a) => a.item),
  ],
  attempts: sampleAttempts,
}

export function journalOf(data: StudyState) {
  const { bookmarks, progress, passes, attempts } = data
  const saved = bookmarks.map((id) => resource(id) ?? findUnit(id)).filter((x) => !!x)
  const read = units
    .filter((u) => progress[u.id])
    .sort((a, b) => progress[b.id]!.at - progress[a.id]!.at)
  const completed = new Set(passes)
  const trail = stations.map((c) => {
    const steps = c.drills.map((d) => completed.has(d.id))
    return { ...c, steps, done: steps.filter(Boolean).length }
  })
  const retry = attempts.find(
    (a) => a.result === 'again' && !completed.has(a.item) && mission(a.item),
  )
  const nextDrill = mission(retry?.item) ?? challenges.find((d) => !completed.has(d.id))
  const nextLesson =
    units.find((u) => u.course === read[0]?.course && !progress[u.id]) ??
    units.find((u) => !progress[u.id])
  return {
    saved,
    read,
    trail,
    nextLesson,
    nextDrill,
    passed: trail.reduce((n, stop) => n + stop.done, 0),
    stamps: trail.filter((c) => c.done === c.steps.length).length,
    answers: read.filter((u) => progress[u.id]!.text.trim()).length,
    records: attempts.filter((a) => !!mission(a.item)),
  }
}
