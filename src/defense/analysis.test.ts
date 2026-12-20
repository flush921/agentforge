import { describe, it, expect } from 'vitest'
import { exampleProject, templateAnswer } from './examples'
import { localReview, claims, inferPair, evaluate, roleContext } from './analysis'
import { savings, routing, pct, calculate } from './numbers'
import { passages, refOf, type Project } from './core'
import { indexOfEvidence } from './retrieve'
describe('答辩 · 从原始记录复算', () => {
  it('60 轮判分与三项双标注分开', () => {
    const r = routing(true)
    expect([r.correct, r.count, r.extras.length]).toEqual([52, 60, 4])
    expect(routing(false).correct).toBe(48)
    expect(r.matrix[3]).toEqual([0, 0, 0, 8, 4])
    expect(pct(r.value)).toBe('86.7%')
  })
  it('改变题目分布重算估值', () => {
    expect(savings(0).cost).toBeCloseTo(651697.5)
    expect(pct(savings(3).value)).toBe('20.9%')
    expect(savings(3).count).toBe(24)
    expect(calculate('fraction', 8, 0)).toBeNull()
    expect(calculate('fraction', 11, 10)).toBeNull()
  })
  it('回答需关联与结论匹配的材料', () => {
    const p = exampleProject('forge', '1')
    const [a, b] = localReview(p)
    expect(evaluate(p, a!, templateAnswer('accuracy'), [], false).status).toBe('refine')
    expect(evaluate(p, a!, templateAnswer('accuracy'), a!.refs, false).status).toBe('justified')
    expect(evaluate(p, b!, templateAnswer('cost'), b!.refs, true).status).toBe('revised')
    p.documents = p.documents.filter((d) => d.id !== 'experiments')
    expect(
      localReview(p).some((q) => q.check?.kind === 'accuracy' || q.check?.kind === 'cost'),
    ).toBe(false)
  })
})
describe('未见材料', () => {
  it.each([
    ['测试集共 200 张，正确 172 张。', 172, 200],
    ['总数为300，命中 230 个', 230, 300],
    ['共 500 个关键词，识别正确 380 个。', 380, 500],
    ['通过 83 例，总计 98 例', 83, 98],
    ['正确率：72/90', 72, 90],
    ['total,correct\n200,180', 180, 200],
    ['改造前 1200 吨，改造后 900 吨', 900, 1200],
    ['平均延迟从 50 ms 降至 21 ms', 21, 50],
  ] as const)('%s', (s, a, b) => {
    expect(inferPair(s)).toMatchObject({ a, b })
  })
  it('排除单位混用、空分母、百分比和缺失原始数据', () => {
    for (const text of ['从 60 秒降到 20 分钟', '准确率 100%', '命中 8/0', '共20条，正确率95%'])
      expect(inferPair(text)).toBeNull()
    expect(claims('识别准确率达到了 92.5%。')).toMatchObject([{ metric: '准确率', number: 92.5 }])
  })
  it('换题后使用新资料，给出可追溯的问题', () => {
    const p: Project = {
      ...exampleProject('voice', '1'),
      sample: undefined,
      documents: [
        {
          id: 'm',
          kind: 'text',
          added: 1,
          name: '材料',
          parts: [
            { label: '摘要', text: '分拣机器人测试准确率达到95%。' },
            { label: '实验', text: '测试集共100张，正确80张。' },
          ],
        },
      ],
    }
    const q = localReview(p)
    expect(q.map((x) => x.role)).toEqual(['data', 'tech', 'product'])
    expect(q[0]!.check).toMatchObject({ a: 80, b: 100, claim: 95 })
    expect(q[0]!.question).toContain('80%')
    expect(q[0]!.refs).toHaveLength(2)
    expect(roleContext(p, 'tech')).toHaveLength(2)
    expect(indexOfEvidence(passages(p.documents))('分拣机器人')[0]!.n).toBe(0)
    expect(
      evaluate(
        p,
        q[0]!,
        '本次只说明试点样本，依据100张中80张正确，更正准确率为80%。',
        q[0]!.refs.map(refOf),
        true,
      ).status,
    ).toBe('revised')
  })
  it('节水和课堂案例的分子按材料变化', () => {
    expect(localReview(exampleProject('water', '1'))[0]!.check).toMatchObject({
      kind: 'reduction',
      a: 900,
      b: 1200,
      claim: 30,
    })
    expect(localReview(exampleProject('voice', '1'))[0]!.check).toMatchObject({
      kind: 'fraction',
      a: 195,
      b: 200,
      claim: 97.5,
    })
  })
})
