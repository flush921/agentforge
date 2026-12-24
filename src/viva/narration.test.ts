import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { narrator, stopNarration } from './narration'

const getVoice = vi.fn<typeof fetch>()
class Clip {
  static clips: Clip[] = []
  constructor(readonly url: string) {
    Clip.clips.push(this)
  }
  ended = false
  pause = vi.fn()
  play = vi.fn(async () => {})
  removeAttribute = vi.fn()
  onended: (() => void) | null = null
}
const wave = () => new Response(new Blob(['test audio'], { type: 'audio/wav' }))
beforeEach(() => {
  Clip.clips = []
  vi.stubGlobal('Audio', Clip)
  vi.stubGlobal(
    'fetch',
    getVoice.mockReset().mockImplementation(async () => wave()),
  )
})
afterEach(() => {
  stopNarration()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
describe('由用户点按触发的评委朗读', () => {
  it.each([
    ['data', 'stella'],
    ['tech', 'tide'],
    ['product', 'tide'],
  ] as const)('%s 默认使用 %s，暂停、继续、重听只请求一次', async (role, voice) => {
    const set = vi.fn(),
      report = vi.fn(),
      dispose = vi.spyOn(URL, 'revokeObjectURL')
    const clip = narrator(set, report)
    const press = () => clip.toggle('actor', '', role, '怎么实现的？')
    expect(getVoice).not.toHaveBeenCalled()
    await press()
    expect(getVoice).toHaveBeenCalledWith(
      '/api/viva/speech',
      expect.objectContaining({
        body: JSON.stringify({ text: '怎么实现的？', voice }),
        headers: expect.objectContaining({ 'x-wenbian-actor': 'actor' }),
      }),
    )
    expect(set).toHaveBeenLastCalledWith('playing')
    const audio = Clip.clips[0]!
    expect(audio.play).toHaveBeenCalledTimes(1)
    await press()
    expect(set).toHaveBeenLastCalledWith('paused')
    await press()
    audio.ended = true
    audio.onended?.()
    await press()
    expect(audio.play).toHaveBeenCalledTimes(3)
    expect(getVoice).toHaveBeenCalledTimes(1)
    expect(report).not.toHaveBeenCalled()
    clip.dispose()
    expect(dispose).toHaveBeenCalledWith(audio.url)
  })
  it('切题或点取消后不播放迟到的音频', async () => {
    const report = vi.fn()
    const clip = narrator(vi.fn(), report)
    const pending = clip.toggle('actor', '', 'data', '第一句')
    const signal = getVoice.mock.calls[0]?.[1]?.signal
    clip.dispose()
    await pending
    expect(signal?.aborted).toBe(true)
    expect(Clip.clips).toHaveLength(0)
    expect(report).not.toHaveBeenCalled()
  })
  it('切换发言人和开始录音时打断当前朗读', async () => {
    const a = narrator(vi.fn(), vi.fn()),
      b = narrator(vi.fn(), vi.fn())
    await a.toggle('actor', '', 'tech', '第一句')
    await b.toggle('actor', '', 'data', '第二句')
    expect(Clip.clips[0]?.pause).toHaveBeenCalledOnce()
    stopNarration()
    expect(Clip.clips[1]?.pause).toHaveBeenCalledOnce()
    a.dispose()
    b.dispose()
  })
  it('保留被浏览器阻止自动播放的音频，在下一次点击时直接播放', async () => {
    const set = vi.fn(),
      report = vi.fn(),
      clip = narrator(set, report)
    class Blocked extends Clip {
      constructor(s: string) {
        super(s)
        this.play.mockRejectedValueOnce(new DOMException('play', 'NotAllowedError'))
      }
    }
    vi.stubGlobal('Audio', Blocked)
    await clip.toggle('actor', '', 'product', '第二句')
    expect(set).toHaveBeenLastCalledWith('ready')
    await clip.toggle('actor', '', 'product', '第二句')
    expect(set).toHaveBeenLastCalledWith('playing')
    expect(getVoice).toHaveBeenCalledTimes(1)
    clip.dispose()
  })
  it('错误可见，手动重试才会再次请求', async () => {
    const report = vi.fn(),
      clip = narrator(vi.fn(), report)
    getVoice.mockResolvedValueOnce(Response.json({ error: '语音服务繁忙' }, { status: 429 }))
    await clip.toggle('actor', '', 'data', '第一句')
    expect(report).toHaveBeenCalledWith('语音服务繁忙')
    expect(Clip.clips).toHaveLength(0)
    await clip.toggle('actor', '', 'data', '第一句')
    expect(Clip.clips).toHaveLength(1)
    clip.dispose()
  })
})
