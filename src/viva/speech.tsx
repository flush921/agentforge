import { AccessForm, ModelSwitch } from './model-session'
import { useEffect, useRef, useState } from 'react'
import { LoaderCircle, AudioLines, Volume2, Pause, Play, RotateCcw } from 'lucide-react'
import { wave } from '@/defense/audio'
import type { Role } from '@/defense/core'
import { Modal, useViva } from './shared'
import { judgeVoices, narrator, speechRequest, stopNarration, type Listening } from './narration'
import './speech.css'

async function mono(url: string) {
  const source = await (await fetch(url)).arrayBuffer()
  const ctx = new AudioContext()
  try {
    const buffer = await ctx.decodeAudioData(source)
    if (buffer.duration > 120) throw new Error('转写一次最多 120 秒，请分段录制。')
    const render = new OfflineAudioContext(1, Math.ceil(buffer.duration * 16000), 16000)
    const player = render.createBufferSource()
    player.buffer = buffer
    player.connect(render.destination)
    player.start()
    const audio = await render.startRendering()
    return new Blob([wave(audio.getChannelData(0))], { type: 'audio/wav' })
  } finally {
    await ctx.close()
  }
}
type ReadAloud = { text: string; role: Role; speaker?: '评委' | '主讲' | '队友' }
type Recording = { url: string; append: (s: string) => void; lock: (v: boolean) => void }
export function Speech(props: ReadAloud | Recording) {
  const { state } = useViva()
  if (!state.speech) return null
  return 'url' in props ? (
    <Transcribe {...props} />
  ) : (
    <Listen
      key={JSON.stringify([state.actor.id, props.role, props.speaker, props.text])}
      {...props}
    />
  )
}

function Listen({ text, role, speaker = '评委' }: ReadAloud) {
  const { state, notify } = useViva()
  const [phase, set] = useState<Listening>('idle')
  const [player] = useState(() => narrator(set, (message) => notify(message, true)))
  useEffect(() => player.dispose, [player])
  const cached = phase !== 'idle' && phase !== 'loading'
  const gate = state.gated && !state.aiActive && !cached
  const [Icon, label] = {
    idle: [Volume2, '听' + speaker + '朗读'],
    loading: [LoaderCircle, '合成中 · 取消'],
    playing: [Pause, '暂停朗读'],
    paused: [Play, '继续朗读'],
    ended: [RotateCcw, '再听一遍'],
    ready: [Play, '播放朗读'],
  }[phase] as [typeof Volume2, string]
  const title =
    phase === 'loading'
      ? '取消本次合成'
      : judgeVoices[role].label +
        (cached ? ' · 本页回放' : ' · 点击将这段话交给 DeepSeek 合成，使用模型额度')
  return (
    <span className="speech-inline">
      {gate && <ModelSwitch />}
      <button
        type="button"
        className="link rp-speech"
        title={title}
        aria-live="polite"
        data-phase={phase}
        disabled={!text.trim() || (gate && phase === 'idle')}
        onClick={() => {
          if (document.querySelector('.voice-box .recording,[data-quiet-recording]')) {
            notify('请先结束录音或听写，再听朗读。', true)
            return
          }
          document
            .querySelectorAll<HTMLAudioElement>('.recorded audio')
            .forEach((clip) => clip.pause())
          void player.toggle(state.actor.id, '', role, text)
        }}
      >
        <Icon size={16} className={phase === 'loading' ? 'spin' : undefined} />
        {label}
      </button>
    </span>
  )
}

function Transcribe({ url, append, lock }: Recording) {
  const { state, notify } = useViva()
  const [opened, open] = useState(false)
  const [loading, busy] = useState(false)
  const [text, draft] = useState<string>()
  const active = useRef<AbortController | null>(null)
  useEffect(
    () => () => {
      active.current?.abort()
    },
    [],
  )
  function close() {
    active.current?.abort()
    active.current = null
    busy(false)
    open(false)
    lock(false)
  }
  async function send() {
    if (active.current) return
    const c = new AbortController()
    active.current = c
    busy(true)
    try {
      const body = await mono(url)
      if (c.signal.aborted) return
      const r = await speechRequest(state.actor.id, '', body, c.signal)
      const recognized = (await r.json()).text
      if (!c.signal.aborted) draft(recognized)
    } catch (e) {
      if (!c.signal.aborted) notify(e instanceof Error ? e.message : '无法处理音频，请重试。', true)
    } finally {
      if (active.current === c) {
        active.current = null
        busy(false)
      }
    }
  }
  return (
    <>
      <button
        type="button"
        className="link rp-speech"
        onClick={() => {
          stopNarration()
          open(true)
          lock(true)
        }}
      >
        <AudioLines size={16} />
        DeepSeek 转写
      </button>
      {opened && (
        <Modal title="转写这段录音" onClose={close}>
          <div className="stack">
            <p>确认后将本段录音发送给 DeepSeek，最长 120 秒。结果可修改后再加入正文。</p>
            <audio controls aria-label="回听录音" src={url} style={{ width: '100%' }} />
            {text !== undefined && (
              <textarea
                rows={6}
                aria-label="转写结果"
                value={text}
                onChange={(e) => draft(e.target.value)}
              />
            )}
            <small>使用服务端模型额度。请勿提交隐私信息。</small>
            {state.gated && !state.aiActive && text === undefined && <AccessForm />}
            <div className="actions">
              <button type="button" className="btn" onClick={close}>
                {loading ? '取消请求' : '关闭'}
              </button>
              {text !== undefined ? (
                <button
                  type="button"
                  className="btn primary"
                  disabled={!text.trim()}
                  onClick={() => {
                    append(text)
                    close()
                  }}
                >
                  添加到正文
                </button>
              ) : (
                <button
                  type="button"
                  className="btn primary"
                  disabled={loading || (state.gated && !state.aiActive)}
                  onClick={send}
                >
                  {loading ? <LoaderCircle size={16} className="spin" /> : null}
                  同意并转写
                </button>
              )}
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
