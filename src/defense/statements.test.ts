import { describe, it, expect } from 'vitest'
import { evaluate, inferPair, localReview, claims } from './analysis'
import { textDraft } from './document'
import { exampleProject, forgeQuestions, templateAnswer } from './examples'
import type { Project } from './core'

describe('数字不能碰巧命中', () => {
  const p = exampleProject('forge', 'test')
  const [accuracy, cost] = forgeQuestions(p)
  const acc = templateAnswer('accuracy')
  it.each([
    acc.replace('4 次', '14 次'),
    acc.replace('3 道', '13 道'),
    acc.replace('52/60', '152/60'),
    acc.replace('52/60', '52/600'),
    acc.replace('86.7%', '186.7%'),
    '3 道双标签题有 4 轮额外命中，按 52 轮计算。',
    acc + '实际准确率是 80%。',
  ])('数量错误或缺少分母时追问 %s', (answer) => {
    expect(evaluate(p, accuracy!, answer, accuracy!.refs, false).status).toBe('refine')
  })
  it('区分对角线和允许多个级别时的命中率', () => {
    expect(
      evaluate(
        p,
        accuracy!,
        '只看对角线是80%，三道双标签题还要加四轮，正确率52/60，约为86.7%。',
        accuracy!.refs,
        false,
      ).status,
    ).toBe('justified')
  })
  it.each([
    '按历史均值估算，固定 L4 的复杂子集节省 120.9%。',
    '按历史均值估算，固定 L4 的全量约省20.9%，复杂子集约省63.3%。',
    '固定 L4 估算约省 20.9%，这也是复杂子集逐题实测。',
  ])('成本子集有误 %s', (answer) => {
    expect(evaluate(p, cost!, answer, cost!.refs, false).status).toBe('refine')
  })
  it.each(['准确率 1100%', '命中率 101%', '节水率 -30%'])('不截取非法百分数尾部 %s', (text) =>
    expect(claims(text)).toEqual([]),
  )
  it.each([
    '命中 8/10%',
    '优化前 1万，优化后 20000',
    '共计 10.25 张，命中 3 张',
    '共计 12 张，命中 5.5 张',
    '总数,正确,优化前,优化后\n100,80,10,2',
    '总数,正确,场景,分组\n100,80,甲,乙',
  ])('有歧义不复算 %s', (text) => expect(inferPair(text)).toBeNull())
})

describe('分组说明与原稿修订', () => {
  const p: Project = {
    ...exampleProject('water', 'test'),
    sample: undefined,
    documents: [
      { ...textDraft('路演稿', '空座识别准确率为95%。'), id: 'intro', added: 0 },
      {
        ...textDraft('表格.csv', '场景,样本数,命中数\n白天,80,76\n夜间,20,9', 'data'),
        id: 'data',
        added: 0,
      },
    ],
  }
  const q = localReview(p).find((x) => x.check)!
  const verdict = (body: string, amend = false) => evaluate(p, q, body, q.refs, amend).status
  it('仅说改数字不支持原文，需要提交修订', () => {
    const revised = '试点范围内整体的正确率更正为85%，不能外推。'
    expect(verdict(revised)).toBe('refine')
    expect(verdict(revised, true)).toBe('revised')
    expect(verdict('本次试点原稿写95%，整体实际为85%，仅限当时的条件。', true)).toBe('revised')
  })
  it('用组名解释原数字，给出总体值可以澄清', () => {
    expect(verdict('95%只来自白天的试点样本。整体是85%，夜间45%。')).toBe('refine')
    expect(verdict('试点只看白天时为95%，整体85%，夜间45%。')).toBe('justified')
  })
  it.each([
    '试点整体为95%，白天为85%，夜间45%。',
    '本次试点的整体结果是85%，夜间95%，白天45%。',
    '本次试点整体85%，白天95%，夜间145%。',
    '试点整体不是85%，只限我们楼，白天95%。',
    '本次试点整体85%，夜间45%，其他楼层是72%。',
  ])('分组错位、否定或加入不明比例仍追问 %s', (body) => expect(verdict(body, true)).toBe('refine'))
})
