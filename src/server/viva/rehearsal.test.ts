import { it, expect, beforeEach, afterEach } from 'vitest'
import { openDatabase, guest, identify, insertProject, save, getProject, type DB } from './database'
import { exampleProject } from '@/defense/examples'
import { rehearse } from './rehearsal'
import {
  rehearsalRequest,
  pendingCue,
  type RehearsalAction,
  type Take,
  type Mode,
} from '@/defense/rehearsal'
import { wave, wavDuration } from '@/defense/audio'

let db: DB
beforeEach(() => {
  db = openDatabase(':memory:')
})
afterEach(() => db.close())
function lab() {
  const owner = guest(db),
    member = guest(db),
    stranger = guest(db)
  const a = identify(db, owner)!,
    b = identify(db, member)!
  const p = exampleProject('forge', a.id)
  insertProject(db, p)
  db.prepare('INSERT INTO members(pid,uid) VALUES(?,?)').run(p.id, b.id)
  const run = (action: RehearsalAction, token = owner) =>
    rehearse(db, token, rehearsalRequest.parse({ op: 'rehearsal', pid: p.id, action }), {
      live: false,
      gated: false,
      signal: new AbortController().signal,
    })
  async function start(mode: Mode) {
    return (
      await run({
        kind: 'start',
        mode,
        doc: 'forge-talk',
        revision: p.revision,
        page: 2,
        seconds: 90,
      })
    ).take!
  }
  function turn(
    t: Take,
    act: Extract<RehearsalAction, { kind: 'turn' }>['act'],
    say = '',
    token = owner,
  ) {
    return run(
      {
        kind: 'turn',
        take: t.id,
        rev: t.rev,
        act,
        role: 'tech',
        page: 2,
        elapsed: 14,
        say,
        speaker: b.id,
      },
      token,
    )
  }
  return { run, start, turn, p, a, b, member, stranger }
}
it('现场讲解跟进技术细节，队友试答后仍允许本人补充，另开分支不改原记录', async () => {
  const { run, turn, start, member, stranger, p, a } = lab()
  const t = await start('pitch')
  const first = (await turn(t, 'present', '审校退回以后，写作负责修改。')).take!
  expect(first.events.at(-1)?.text).toContain('原稿')
  await expect(turn(t, 'present', '覆盖')).rejects.toMatchObject({ status: 409 })
  const partner = (await turn(first, 'partner')).take!
  expect(pendingCue(partner)?.kind).toBe('question')
  await expect(turn(partner, 'partner')).rejects.toThrow()
  const own = (await turn(partner, 'answer', '我们把上一次的反馈传给模型。')).take!
  const branch = (
    await run({
      kind: 'fork',
      take: t.id,
      rev: own.rev,
      index: 3,
      say: '先检查预算，超过了就停止。',
    })
  ).take!
  expect(branch.id).not.toBe(t.id)
  expect(branch.events.at(-1)?.text).toContain('叫停')
  const copy = await run({ kind: 'read', take: branch.id })
  expect(copy.comparison).toStrictEqual(JSON.parse(JSON.stringify(own)))
  const continued = (await turn(branch, 'finish', '我们先核对余额和剩余轮次。')).take!
  expect(continued.rev).toBe(branch.rev + 1)
  expect(continued.events.at(-1)?.kind).toBe('answer')
  expect((await run({ kind: 'read', take: t.id })).take).toStrictEqual(
    JSON.parse(JSON.stringify(own)),
  )
  await expect(turn(branch, 'pass')).rejects.toMatchObject({ status: 409 })
  expect((await turn(continued, 'end')).take?.ended).toBe(true)
  expect(getProject(db, a, p.id).answers).toHaveLength(0)
  for (const token of [member, stranger])
    await expect(run({ kind: 'read', take: t.id }, token)).rejects.toMatchObject({ status: 404 })
})
it('团队接力按发言人授权，私有备注和分支不会交给队员', async () => {
  const { turn, run, start, member, b, p } = lab()
  const t = await start('relay')
  await run({ kind: 'note', doc: t.doc, page: 2, text: '只有我能看到', revision: p.revision })
  const hand = (await turn(t, 'handoff')).take!
  expect(hand.speaker.id).toBe(b.id)
  await expect(turn(hand, 'present', '旧成员抢写')).rejects.toMatchObject({ status: 403 })
  const result = await turn(hand, 'present', '换我讲解', member)
  expect(result.notes).toEqual({})
  expect(result.take?.events.at(-1)?.by.id).toBe(b.id)
  const branch = await run(
    { kind: 'fork', take: t.id, rev: result.take!.rev, index: 1, say: '我来重讲这一次的交接。' },
    member,
  )
  await expect(run({ kind: 'read', take: branch.take!.id })).rejects.toMatchObject({ status: 404 })
})
it('压力模式能区分举手打断和稍后重提，回放保留当时的决定', async () => {
  const { start, turn, run } = lab()
  const t = await start('stress')
  const take = (
    await run({
      kind: 'turn',
      take: t.id,
      rev: t.rev,
      role: 'tech',
      page: 2,
      elapsed: 18,
      say: '给出选科条件后会重新交给审校处理。',
      act: 'ask',
      interrupted: true,
    })
  ).take!
  expect(pendingCue(take)?.interrupted).toBe(true)
  const saved = (await turn(take, 'pass')).take!
  const again = (
    await run({
      kind: 'turn',
      take: t.id,
      rev: saved.rev,
      role: 'tech',
      page: 2,
      elapsed: 34,
      say: '',
      act: 'return',
      index: 1,
    })
  ).take!
  expect(pendingCue(again)?.interrupted).toBeUndefined()
  expect(again.events[1]?.interrupted).toBe(true)
  expect(pendingCue(again)?.text).toBe(take.events[1]?.text)
})
it('评委可先听一次本页开场，其他模式不能冒充主讲', async () => {
  const { start, turn } = lab()
  const opened = (await turn(await start('reverse'), 'introduce')).take!
  expect(opened.events[0]).toMatchObject({
    kind: 'student',
    origin: 'rule',
    refs: [{ doc: opened.doc, n: 2 }],
  })
  await expect(turn(opened, 'introduce')).rejects.toThrow()
  const response = (await turn(opened, 'judge', '审校退回之后哪些内容发生了变化？')).take!
  expect(response.events.map((e) => e.kind)).toEqual(['student', 'judge', 'student'])
  await expect(turn(await start('pitch'), 'introduce')).rejects.toThrow()
})
it('限时结束时提交最后一段，在问答环节仍然能回答', async () => {
  const { start, turn, run } = lab()
  const t = await start('sprint')
  const a = {
    kind: 'turn',
    take: t.id,
    rev: t.rev,
    role: 'tech',
    page: 2,
    elapsed: 90,
    act: 'ask',
    say: '把退回和修订后的内容放到一起看。',
  } as const
  await expect(run({ ...a, act: 'next', page: 3, say: '' })).rejects.toThrow('讲解时间已到')
  const saved = (await run(a)).take!
  expect(saved.events.map((e) => e.kind)).toEqual(['present', 'question'])
  const answered = (await turn(saved, 'finish', '保存上一轮提到的意见。')).take!
  await expect(turn(answered, 'present', '又过了两分钟')).rejects.toThrow('讲解时间已到')
  expect(pendingCue((await turn(answered, 'ask')).take!)).toBeDefined()
})
it('反向提问保留两种身份，旧版只读，材料更新后禁止错引', async () => {
  const { turn, start, a, p, run } = lab()
  const t = await start('reverse')
  const pair = (await turn(t, 'judge', '如何避免不满足选科条件？')).take!
  expect(pair.events.map((e) => e.kind)).toEqual(['judge', 'student'])
  p.revision++
  save(db, p, a)
  await expect(turn(pair, 'judge', '下一问')).rejects.toMatchObject({ status: 409 })
  expect((await run({ kind: 'read', take: t.id })).take?.events).toHaveLength(2)
})
it('浏览器 WAV 转换与服务端时长和格式约束一致', () => {
  const audio = wave(new Float32Array(16000))
  expect(wavDuration(audio)).toBe(1)
  audio[20] = 2
  expect(wavDuration(audio)).toBe(0)
  expect(wavDuration(new Uint8Array(3840046))).toBe(0)
})
