import { describe, expect, it } from 'vitest'
import { routeOf } from './client'
import { withinPanel } from './page-flow'
describe('局部导航保留页面、滑轨与滚动位置', () => {
  it.each([
    ['practice', 'practice/compare'],
    ['practice/again', 'practice/history'],
    ['notes', 'notes/links/examples'],
    ['notes/templates', 'notes/drafts'],
    ['community/campus', 'community/defense'],
    ['works/featured', 'works/mine'],
    ['works', 'reviews/received'],
    ['growth/calendar', 'growth/medals'],
    ['academy/lesson/speak-1', 'academy/lesson/tech-2'],
    ['academy/record', 'academy/trail'],
  ])('%s → %s 是同一分区的内容变化', (a, b) => {
    expect(withinPanel(routeOf(a), routeOf(b))).toBe(true)
    expect(withinPanel(routeOf(b), routeOf(a))).toBe(true)
  })
  it.each([
    ['notes', 'notes/new'],
    ['community/defense', 'community/write'],
    ['practice/compare', 'practice/compare/q22'],
    ['practice', 'practice/q1'],
    ['academy', 'academy/lesson/speak-1'],
    ['academy/trail', 'academy/drill/first-1'],
    ['works', 'works/project42'],
    ['works', 'practice'],
    ['p/m/graph', 'p/m/tasks'],
  ])('%s → %s 保持原有的跨页切换', (a, b) => {
    expect(withinPanel(routeOf(a), routeOf(b))).toBe(false)
  })
})
