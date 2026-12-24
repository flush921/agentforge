import { describe, it, expect } from 'vitest'
import { freshStudy } from '@/defense/academy/state'
import { stations } from '@/defense/academy/trail'
import { exampleStudy, journalOf } from './journal-data'

describe('学习足迹', () => {
  it('新账号不计入预览记录，预览能展示完整站点和待重试任务', () => {
    const start = journalOf(freshStudy)
    const example = journalOf(exampleStudy)
    expect(start.passed).toBe(0)
    expect(start.read.length + start.saved.length + start.stamps).toBe(0)
    expect(example.stamps).toBe(1)
    expect(example.nextDrill?.id).toBe('evidence-3')
    expect(example.saved).toHaveLength(exampleStudy.bookmarks.length)
    expect(example.read).toHaveLength(Object.keys(exampleStudy.progress).length)
    expect(journalOf(freshStudy)).toEqual(start)
  })
  it('只按已过关卡计数，重复挑战不会重复点亮也不抹去通关', () => {
    const first = stations[0]!.drills.map((d) => d.id)
    const result = journalOf({ ...freshStudy, passes: [...first, first[0]!] })
    expect(result.passed).toEqual(first.length)
    expect(result.trail[0]?.steps.every(Boolean)).toBe(true)
    expect(result.stamps).toBe(1)
    expect(result.nextDrill?.station).toBe(stations[1]?.id)
  })
  it('从上次阅读的卷继续，区分标记已读、试答和收藏', () => {
    const progress = {
      'tech-1': { at: 121, text: '先确认输入。' },
      'speak-1': { at: 30, text: '' },
    }
    const result = journalOf({ ...freshStudy, progress, bookmarks: ['tech-1'] })
    expect(result.read).toHaveLength(2)
    expect(result.read[0]?.id).toBe('tech-1')
    expect(result.nextLesson?.id).toBe('tech-2')
    expect(result.answers).toBe(1)
    expect(result.saved[0]?.id).toBe('tech-1')
  })
})
