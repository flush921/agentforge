import { type Project, type SessionProject, judge, verdicts, resolved } from './core'
import { toolSummary } from './numbers'
import { stamp } from './document'
import { comparisons, displayReading, outcomes, updateLabel } from './changes'
export function revisionSets(p: Project) {
  return Array.from(new Set([p.revision, ...p.answers.map((x) => x.revisionNumber)])).sort(
    (a, b) => b - a,
  )
}
const md = (x: string) => x.replace(/[\\`*_[\]<>~|#!()]/g, '\\$&').replace(/\r?\n/g, '  \n')
const utc = (n: number) => new Date(n).toISOString().replace('T', ' ').slice(0, 16) + ' UTC'
export function reportMarkdown(p: SessionProject) {
  const out: string[] = [
    '# ' + md(p.title) + ' · 答辩复盘',
    '问辩  /  ' + md(p.category) + '  /  材料 V' + p.revision + '  /  最近更新 ' + utc(p.updated),
    md(p.about),
    '共 ' +
      p.documents.length +
      ' 份当前材料，' +
      p.issues.filter(resolved).length +
      ' / ' +
      p.issues.length +
      ' 条问题已澄清或修订，累计 ' +
      p.answers.length +
      ' 轮回答。',
    '> ' +
      (p.sample ? '包含案例练习。' : '') +
      '反馈仅用于训练，不代表比赛结果。修订稿需要另行同步到源文件。',
    '## 本版问题与待办',
  ]
  for (const [i, q] of p.issues.entries()) {
    out.push(
      '### ' + (i + 1) + '. ' + md(q.title) + '（' + verdicts[q.status] + '）',
      judge(q.role).title + ' · ' + md(q.question),
      '建议　' + md(q.advice),
    )
    if (q.check) out.push('复算　' + md(toolSummary(q.check)))
    if (q.preparation) {
      const prep = q.preparation
      out.push(prep.mode === 'model' ? '**AI 提纲 · 请人工复核**' : '**候选原文 · 本地检索**')
      for (const x of prep.points) {
        const d = p.documents.find((d) => d.id === x.ref.doc)
        const part = d?.parts[x.ref.n]
        if (d && part)
          out.push(
            '- ' +
              (x.text ? md(x.text) + '　' : '') +
              '「' +
              md(x.quote) +
              '」　' +
              md(d.name + ' · ' + part.label),
          )
      }
      out.push('待确认　' + md(prep.gap))
    }
    q.refs.forEach((r) => {
      const doc = p.documents.find((d) => d.id === r.doc),
        part = doc?.parts[r.n]
      if (doc && part) out.push('- ' + md(doc.name + ' · ' + part.label))
    })
  }
  if (!p.issues.length) out.push('暂无问题。')
  if (p.changes?.length) {
    out.push(
      '## 换版复查',
      '按同名指标、单位和公式配对。未复现的计数仍需人工检查，数值一致不代表确认了样本范围。',
    )
    for (const c of p.changes) {
      out.push(
        '### V' + (c.revision - 1) + ' → V' + c.revision,
        utc(c.at) + ' · ' + md(c.by + ' ' + updateLabel(c)),
      )
      for (const { old, current, outcome } of comparisons(c)) {
        out.push('**' + md((current ?? old)!.metric) + '**　' + outcomes[outcome])
        for (const [v, m] of [
          [c.revision - 1, old],
          [c.revision, current],
        ] as const)
          if (m)
            out.push(
              '- V' +
                v +
                '　' +
                md(
                  [displayReading(m), m.source, m.data !== m.source ? m.data : '']
                    .filter(Boolean)
                    .join('　'),
                ),
            )
      }
    }
  }
  for (const version of revisionSets(p)) {
    const group = p.answers.filter((a) => a.revisionNumber === version)
    if (!group.length) continue
    out.push('## 材料 V' + version + ' 的答辩记录')
    group.forEach((a, i) => {
      out.push(
        '### 第 ' + (i + 1) + ' 轮 · ' + md(a.issueTitle),
        [
          md(a.name),
          utc(a.at),
          stamp(a.duration),
          a.mode === 'model' ? '模型复核' : '本地规则复核',
          verdicts[a.status],
        ].join('  /  '),
        '**' + judge(a.role).name + '**　' + md(a.question),
        (a.revision ? '**修订稿**' : '**回答**') + '　' + md(a.body),
        '**评委反馈**　' + md(a.note),
      )
      if (a.basis) out.push('复算　' + md(a.basis))
      if (a.follow) out.push('待追问　' + md(a.follow))
      for (const proof of a.proofs)
        out.push(
          '> ' + md(proof.file + ' · ' + proof.label + '　' + proof.excerpt).replace(/\n/g, '\n> '),
        )
    })
  }
  out.push('## 整改清单')
  if (!p.tasks.length) out.push('暂无整改任务。')
  for (const t of p.tasks) {
    const name = p.members.find((m) => m.id === t.owner)?.name ?? '原成员'
    out.push(
      '- [' +
        (t.state === 'done' ? 'x' : ' ') +
        '] V' +
        t.revision +
        ' · ' +
        md(name) +
        ' · ' +
        md(t.title) +
        '（' +
        { todo: '待整改', verify: '待复核', done: '已完成' }[t.state] +
        '）',
    )
    if (t.submitted) out.push('  - ' + md(t.submitted.name) + ' 提交于 ' + utc(t.submitted.at))
    if (t.verified)
      out.push(
        '  - ' +
          md(t.verified.name) +
          (t.verified.solo ? ' 自查' : ' 复核') +
          '于 ' +
          utc(t.verified.at),
      )
    for (const n of t.notes) out.push('  - ' + md(n.by) + '　' + md(n.text))
  }
  return out.filter(Boolean).join('\n\n') + '\n'
}
export function saveFile(filename: string, content: string, type = 'text/markdown;charset=utf-8') {
  const anchor = document.createElement('a')
  const url = URL.createObjectURL(new Blob([content], { type }))
  anchor.href = url
  anchor.download = filename.replace(/[\\/:*?"<>|]/g, '_')
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
