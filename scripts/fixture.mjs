// 从省赛的离线记录提取可复算的列。去掉人名、模型输入及完整输出。
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
const base = '../collab/reports/'
const read = (path) => JSON.parse(readFileSync(base + path, 'utf8'))
const routes = read('eval/T16/holdout2-final/raw.json').routes.map(({ id, expected, rounds }) => [
  id,
  expected,
  ...rounds.map((r) => r.level),
])
const costs = Array.from({ length: 5 }, () => [])
function collect(level, run) {
  costs[level].push(run.usage.inputTokens + run.usage.outputTokens)
}
for (const group of ['T11', 'T15']) {
  const dir = 'live/' + group + '/'
  for (const file of readdirSync(base + dir)
    .filter((f) => f.endsWith('.json'))
    .sort()) {
    const events = read(dir + file)
    if (events.at(-1).type === 'run.completed')
      collect(events.filter((e) => e.type === 'plan.completed').at(-1).plan.level, events.at(-1))
  }
}
for (const r of read('live/T13/results.json')) if (r.status === 'completed') collect(r.level, r)
assert.equal(routes.length, 30)
assert.equal(costs.flat().length, 18)
assert.equal(
  routes.flatMap(([, expected, ...rs]) => rs.filter((l) => expected.includes(l))).length,
  52,
)
writeFileSync('src/defense/t16.json', JSON.stringify({ routes, costs }) + String.fromCharCode(10))
