import { describe, it, expect } from 'vitest'
import { exampleProject } from './examples'
import { textDraft, subtitles, checkOfficeEntries, scrub, segments } from './document'
import { type Material, type Draft, type Project, type SessionProject, passages } from './core'
import { rowsOf, tabulate } from './tables'
import { localReview, evaluate } from './analysis'
import { toolSummary } from './numbers'
import { reportMarkdown } from './report'

function material(
  text: string,
  id = 'log',
  kind: Draft['kind'] = 'data',
  filename = '数据.csv',
): Material {
  return { ...textDraft(filename, text, kind), id, added: 0 }
}
function study(...docs: Material[]): Project {
  return {
    ...exampleProject('voice', '1'),
    title: '外部项目',
    about: '',
    documents: docs,
    sample: undefined,
  }
}
function calculate(raw: string) {
  return tabulate(passages([material(raw)]))
}

describe('表格取证', () => {
  it('分子分母分别相加，避免把大组小组直接平均', () => {
    const out = calculate('场景,样本数,命中数\n白天,80,76\n夜间,20,9')!
    expect(out).toMatchObject({
      a: 85,
      b: 100,
      method: 'sum',
      groups: [
        { label: '白天', a: 76, b: 80 },
        { label: '夜间', a: 9, b: 20 },
      ],
    })
    expect(toolSummary(out)).toContain('白天 95%、夜间 45%')
  })
  it('支持引号内的逗号、UTF-8 BOM 与制表符', () => {
    expect(rowsOf('\uFEFF分组,总数,命中数\n"校内,东区",50,40')?.[1]).toEqual([
      '校内,东区',
      '50',
      '40',
    ])
    expect(
      calculate('分组\t优化前\t优化后\t单位\n甲\t49.3\t18.5\tms\n乙\t50.7\t21.5\tms'),
    ).toMatchObject({ a: 40, b: 100, kind: 'reduction', unit: 'ms' })
  })
  it('逐项核对分类与允许多个期望的记录', () => {
    const csv = 'group,expected,prediction\nA,红/绿,绿\nA,红,红\nB,黑,白'
    expect(calculate(csv)).toMatchObject({
      method: 'predictions',
      a: 2,
      b: 3,
      groups: [
        { label: 'A', a: 2 },
        { label: 'B', a: 0 },
      ],
    })
  })
  it('JSON 输入也可按列复算', () => {
    expect(
      calculate(
        JSON.stringify([
          { 批次: '1', 总数: 11, 成功: 8 },
          { 批次: '2', 总数: 12, 成功: 4 },
        ]),
      ),
    ).toMatchObject({ a: 12, b: 23 })
  })
  it.each([
    '分组,样本数,正确\nA,10,9\n总计,10,9',
    '分组,样本数,正确\nA,100,99\nB,20,29',
    '总数,通过率\n100,86',
    '总数,正确,命中\n100,10,50',
    '优化前,优化后,单位\n12,11,小时\n78,33,分钟',
    'total,correct\n100,60\n30,',
    '总数,正确\n10,9\n5',
    '总数,正确\n10,=SUM(E1:E4)',
    '总数,正确\n10,6.5',
  ])('有歧义、格式损坏或混合口径时停止复算 %s', (raw) => {
    expect(calculate(raw)).toBeNull()
    const q = localReview(study(material('准确率为 93%。', 'intro', 'text', '摘要'), material(raw)))
    expect(q.some((x) => x.check)).toBe(false)
  })
  it('200 行跨片段仍保留完整分组及行号', () => {
    const raw = [
      '场景,总数,正确',
      ...Array.from({ length: 200 }, (_, i) => (i % 2 ? '阴天' : '晴天') + ',3,2'),
    ].join('\n')
    const d = material(raw)
    expect(d.parts).toHaveLength(4)
    expect(d.parts[1]?.label).toMatch(/62–121/)
    const p = study(material('准确率 90%。', 'intro', 'text', '简介'), d)
    const item = localReview(p)[0]!
    expect(item.check).toMatchObject({ a: 400, b: 600, claim: 90, rows: 200 })
    expect(
      evaluate(p, item, '总体限于试点，200 批合并后更正为 66.7%，夜间未测。', [item.refs[0]!], true)
        .status,
    ).toBe('refine')
    expect(
      evaluate(p, item, '总体限于试点，200 批合并后更正为 66.7%，夜间未测。', item.refs, true)
        .status,
    ).toBe('revised')
    expect(
      evaluate(p, item, '总体在试点范围内测量，准确率更正为 166.7%。', item.refs, true).status,
    ).toBe('refine')
  })
  it('正确率的依据不会串到问卷回收率上', () => {
    const p = study(
      material('模型的准确率达到 85%。', 'x', 'text', '简介'),
      material('共发放 100 份问卷，回收 20 份。', 'y', 'text', '用户调研'),
      material('测试集共 40 张，正确 30 张。', 'z', 'text', '实验'),
    )
    expect(localReview(p)[0]?.check).toMatchObject({ a: 30, b: 40 })
  })
  it('同一材料的两段原文产生不同锚点', () => {
    const p = study(
      material('识别准确率为 86%。\n\n新版本的识别准确率为 72%。', 'x', 'text', '项目记录'),
    )
    expect(p.documents[0]?.parts).toHaveLength(2)
    const q = localReview(p)[0]!
    expect(q.refs.map((x) => x.n)).toEqual([0, 1])
    expect(q.question).toContain('分母')
  })
})
describe('导入、定位与报告', () => {
  it('识别 SRT、VTT 的正确时间，忽略样式标签，拒绝无效区间', () => {
    expect(subtitles('WEBVTT\n\n00:09.200 --> 00:12.022\n<b>口径</b>')[0]).toMatchObject({
      text: '口径',
      at: 9.2,
      until: 12.022,
    })
    expect(subtitles('1\n00:02:01,200 --> 00:02:08,022\n新结论')[0]?.label).toBe('02:01 – 02:08')
    expect(() => subtitles('00:64.00 --> 00:66.00\nx')).toThrow('时间')
    expect(() => subtitles('00:06.2 --> 00:03.1\nx')).toThrow('时间')
    expect(() => subtitles('假字幕')).toThrow('SRT')
  })
  it('源码只作为文本，行号可查，凭据格式被屏蔽', () => {
    const d = textDraft('hello.ts', 'const API_KEY = "fake-token"\nconsole.log("示例文本")', 'code')
    expect(d.parts[0]?.label).toContain('1–2')
    expect(d.parts[0]?.text).not.toContain('fake-token')
    expect(scrub('Bearer ABCDEFGH')).not.toContain('ABCDEFGH')
    expect(
      scrub('-----BEGIN RSA PRIVATE KEY-----\nexample\n-----END RSA PRIVATE KEY-----'),
    ).not.toContain('example')
  })
  it('长段落可重组，超大文档受控', () => {
    const text = '新的场景'.repeat(4000)
    expect(
      segments(text)
        .map((x) => x.text)
        .join(''),
    ).toEqual(text)
    expect(() => textDraft('note', 'x'.repeat(300001))).toThrow()
    expect(() => checkOfficeEntries([{ name: 'slide.xml', size: 32 * 1024 * 1024 }])).toThrow()
  })
  it('导出的 Markdown 避免把用户的标记变成主动内容', () => {
    const p: SessionProject = {
      ...study(),
      members: [],
      title: '<b>竞赛</b>',
      about: '![文本](url)',
    }
    const md = reportMarkdown(p)
    expect(md).not.toContain('<b>')
    expect(md).not.toContain('![文本](url)')
    expect(md).not.toContain('undefined')
  })
})
