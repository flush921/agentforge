import { it, expect, describe } from 'vitest'
import { passages, keyOf, type Example, type Passage } from './core'
import { exampleProject } from './examples'
import { indexOfEvidence, suggestions } from './retrieve'

// 这是开源的小规模开发集，只有“目标段是否出现在前 k 条”。用于回归，不能外推为模型正确率。
const extra: Passage[] = [
  {
    doc: 'runtime',
    n: 0,
    file: '调试记录',
    label: '现场',
    text: '网络中断时转用设备缓存，恢复后重新同步。',
  },
  { doc: 'runtime', n: 1, file: '调试记录', label: '耗时', text: '响应时间中位数为 370 毫秒。' },
  {
    doc: 'runtime',
    n: 2,
    file: '调试记录',
    label: '试验设计',
    text: '对照组使用纸质排班表，参与者未按学院分层。',
  },
  {
    doc: 'logs',
    n: 0,
    file: '采集.csv',
    label: '第 1 行',
    text: '白天共有 80 个样本，识别正确 76 个。',
  },
  {
    doc: 'logs',
    n: 1,
    file: '采集.csv',
    label: '第 2 行',
    text: '夜间共有 20 个样本，识别正确 9 个。',
  },
  {
    doc: 'consent',
    n: 0,
    file: '服务协议',
    label: '第 4 段',
    text: '仅保存匿名编号，不采集个人信息。',
  },
]
type Corpus = Example | 'extra'
type Case = [Corpus, string, string]
const cases: Case[] = [
  ['forge', '第 25 页混淆矩阵', 'paper#0'],
  ['forge', '06:54 这句话怎么说的？', 'speech#0'],
  ['forge', '06:57', 'speech#1'],
  ['forge', '路由准确率 86.7%', 'paper#0'],
  ['forge', '历史运行花费的均值', 'experiments#1'],
  ['forge', '哪三道题能同时接受 L3 和 L4？', 'experiments#0'],
  ['forge', '第 43 行', 'code#0'],
  ['forge', '究竟用了什么计分源码？', 'code#0'],
  ['forge', '如何回放历史任务', 'brief#0'],
  ['forge', '只算挑错级别的损失有多大', 'paper#1'],
  ['forge', '逐题评测 60 轮', 'experiments#2'],
  ['water', '漏水报警有多少次被核实？', 'meters#1'],
  ['water', '水耗优化前后各是多少吨？', 'meters#0'],
  ['water', '第 5 张', 'proposal#1'],
  ['water', '面向全校推广', 'proposal#0'],
  ['water', '入住人数有校正吗？', 'meters#0'],
  ['voice', '00:45 听力障碍的同学怎么用？', 'intro#1'],
  ['voice', '关键词准确率 97.5%', 'intro#0'],
  ['voice', '吵闹的教室里测得怎么样？', 'testing#1'],
  ['voice', '用的哪种麦克风', 'testing#0'],
  ['voice', '固定座位的限制', 'testing#1'],
  ['extra', '断网了怎么办？', 'runtime#0'],
  ['extra', '延迟中位数', 'runtime#1'],
  ['extra', '基线方案', 'runtime#2'],
  ['extra', '收集了用户隐私吗', 'consent#0'],
  ['extra', '日间命中率', 'logs#0'],
  ['extra', '晚上有多少个样本', 'logs#1'],
  ['extra', '招募的是哪些人', 'runtime#2'],
]
const controls: [Corpus, string][] = [
  ['water', '硕士论文查重率'],
  ['voice', '卫星发射次数'],
  ['forge', '获奖奖金多少元？'],
  ['extra', '校车到站时刻'],
  ['forge', '第 99 页'],
  ['voice', '05:20'],
  ['extra', '财务表格'],
  ['water', '怎么说？'],
]
function lookup(baseline: boolean) {
  const out = {} as Record<Corpus, ReturnType<typeof indexOfEvidence>>
  for (const k of ['water', 'voice', 'forge', 'extra'] as const) {
    const items = k === 'extra' ? extra : passages(exampleProject(k, 'eval').documents)
    for (const [source, , id] of cases)
      if (source === k) expect(items.some((x) => keyOf(x) === id)).toBe(true)
    out[k] = indexOfEvidence(items, { baseline })
  }
  return out
}
function measure(baseline: boolean) {
  const search = lookup(baseline)
  const results = cases.map(([c, q, id]) => {
    const hits = search[c](q, 3).map(keyOf)
    return { q, id, hits }
  })
  return {
    queries: cases.length,
    hit1: results.filter((x) => x.hits[0] === x.id).length,
    hit3: results.filter((x) => x.hits.includes(x.id)).length,
    misses: results.filter((x) => !x.hits.includes(x.id)).map((x) => x.q),
    controls: controls.length,
    empty: controls.filter(([c, q]) => !search[c](q, 3).length).length,
  }
}

describe('证据检索开发集', () => {
  it('对照正文与文件名 BM25 和加入位置、同义词后的检索', () => {
    const result = { baseline: measure(true), current: measure(false) }
    console.log('evidence-eval', JSON.stringify(result))
    expect(result.current.hit3).toBeGreaterThanOrEqual(result.baseline.hit3)
    expect(result.current.hit1).toBeGreaterThanOrEqual(result.baseline.hit1)
    expect(result.current.empty).toBeGreaterThanOrEqual(result.baseline.empty)
  })
  it('时间区间左闭右开，分钟和全角冒号按同一时间处理', () => {
    const search = lookup(false)
    expect(search.voice('０：１８').map(keyOf)).toEqual(['intro#0'])
    expect(search.voice('00:00:23').map(keyOf)).toEqual(['intro#0'])
    expect(search.voice('00:24')).toHaveLength(0)
    expect(search.forge('06:52')[0]?.label).toContain('06:52')
    expect(search.forge('第 46 行')[0]?.doc).toBe('code')
  })
  it('手选片段优先，结果去重，空检索不拿任意原文补齐', () => {
    const search = lookup(false).extra
    expect(suggestions(search, '太空飞船')).toEqual([])
    expect(suggestions(search, '响应时间', extra[0])[0]).toEqual(extra[0])
    expect(suggestions(search, '断网', extra[0])).toHaveLength(1)
  })
})
