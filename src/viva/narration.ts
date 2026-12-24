import type { Role } from '@/defense/core'

export const judgeVoices = {
  data: { id: 'stella', label: '海星 · 女声' },
  tech: { id: 'tide', label: '暗潮 · 男声' },
  product: { id: 'tide', label: '暗潮 · 男声' },
} as const satisfies Record<Role, { id: 'stella' | 'tide'; label: string }>

export async function speechRequest(
  actor: string,
  key: string,
  body: string | Blob,
  signal: AbortSignal,
) {
  const r = await fetch('/api/viva/speech', {
    method: 'POST',
    headers: {
      'content-type': typeof body === 'string' ? 'application/json' : 'audio/wav',
      'x-wenbian': '1',
      'x-wenbian-actor': actor,
      ...(key ? { 'x-access-code': key } : {}),
    },
    body,
    signal,
  })
  if (!r.ok) {
    const failure = await r.json().catch(() => null)
    throw new Error(failure?.error || '语音服务暂时不可用，请稍后重试。')
  }
  return r
}

export type Listening = 'idle' | 'loading' | 'playing' | 'paused' | 'ready' | 'ended'
let stopCurrent: (() => void) | undefined
export function stopNarration() {
  stopCurrent?.()
}

// One instance per mounted utterance. Replays stay in memory until the
// speaker, question, or signed-in actor changes. Never cache voice on disk.
export function narrator(update: (next: Listening) => void, report: (reason: string) => void) {
  let request: AbortController | undefined
  let audio: HTMLAudioElement | undefined
  let source = ''
  function release() {
    if (stopCurrent === stop) stopCurrent = undefined
    request?.abort()
    request = undefined
  }
  function stop() {
    release()
    audio?.pause()
    update(audio ? 'paused' : 'idle')
  }
  function dispose() {
    release()
    if (audio) {
      audio.onended = null
      audio.pause()
      audio.removeAttribute('src')
      audio = undefined
    }
    if (source) URL.revokeObjectURL(source)
    source = ''
  }
  async function toggle(actor: string, key: string, role: Role, text: string) {
    if (stopCurrent === stop) return stop()
    stopNarration()
    stopCurrent = stop
    const active = new AbortController()
    request = active
    try {
      if (!audio) {
        update('loading')
        const response = await speechRequest(
          actor,
          key,
          JSON.stringify({ text, voice: judgeVoices[role].id }),
          active.signal,
        )
        const blob = await response.blob()
        if (active.signal.aborted) return
        if (!blob.size) throw new Error('没有收到朗读音频，请重试。')
        source = URL.createObjectURL(blob)
        audio = new Audio(source)
        audio.onended = () => {
          if (stopCurrent !== stop) return
          release()
          update('ended')
        }
      }
      if (audio.ended) audio.currentTime = 0
      update('playing')
      await audio.play()
    } catch (error) {
      if (active.signal.aborted) return
      if (audio && error instanceof Error && error.name === 'NotAllowedError') {
        release()
        update('ready')
        report('朗读已准备好，请再点一次播放。')
      } else {
        dispose()
        update('idle')
        report(
          error instanceof Error && !(error instanceof TypeError)
            ? error.message
            : '暂时无法朗读，请检查网络后重试。',
        )
      }
    }
  }
  return { toggle, dispose }
}
