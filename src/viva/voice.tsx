import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react'
import { Mic, Square, Trash2, AudioLines, Headphones, Download } from 'lucide-react'
import { IconButton, Modal, useViva } from './shared'

import { Speech } from './speech'
import { stopNarration } from './narration'
interface Recognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult:
    | ((event: {
        resultIndex: number
        results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>
      }) => void)
    | null
  onend: (() => void) | null
  onerror: ((e: { error: string }) => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}
type Recognizer = new () => Recognition
function speechEngine() {
  const w = window as Window & {
    SpeechRecognition?: Recognizer
    webkitSpeechRecognition?: Recognizer
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}
const noSubscription = () => () => {}
const supportsDictation = () => !!speechEngine()
function CaptureTimer({ short }: { short: boolean }) {
  const [elapsed, set] = useState(0)
  useEffect(() => {
    const at = performance.now()
    const timer = window.setInterval(() => set(Math.floor((performance.now() - at) / 1000)), 300)
    return () => clearInterval(timer)
  }, [])
  const limit = short ? 119 : 300
  return (
    <span className="capture-info">
      本机录音 {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, '0')} ·{' '}
      {short ? '转写片段' : '练习'}
      <progress aria-label="已录音时长" max={limit} value={elapsed} />
    </span>
  )
}
export function VoiceInput({
  append,
  start,
  blocked,
  deadlineReached = false,
  onBusy,
}: {
  append: (v: string) => void
  start: () => void
  blocked: boolean
  deadlineReached?: boolean
  onBusy: (v: boolean) => void
}) {
  const { notify, state } = useViva()
  const browserDictation = useSyncExternalStore(noSubscription, supportsDictation, () => false)
  const [short, shortMode] = useState(false)
  const [consent, ask] = useState(false)
  const [active, mode] = useState<'dictate' | 'record' | 'prepare' | null>(null)
  const [url, play] = useState('')
  const [partial, interim] = useState('')
  const recorder = useRef<MediaRecorder | null>(null)
  const recognition = useRef<Recognition | null>(null)
  const pending = useRef(false)
  const cancelTimer = useRef<number>(0)
  function finish() {
    clearTimeout(cancelTimer.current)
    onBusy(false)
    mode(null)
    interim('')
  }
  useEffect(
    () => () => {
      pending.current = false
      clearTimeout(cancelTimer.current)
      const rec = recognition.current
      if (rec) {
        rec.onresult = rec.onend = rec.onerror = null
        rec.abort()
      }
      const mic = recorder.current
      if (mic) {
        mic.onstop = mic.onerror = mic.ondataavailable = null
        if (mic.state !== 'inactive') mic.stop()
        mic.stream.getTracks().forEach((t) => t.stop())
      }
    },
    [],
  )
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url)
    },
    [url],
  )
  function dictate() {
    ask(false)
    stopNarration()
    const Engine = speechEngine()
    if (!Engine) return notify('当前浏览器不支持语音转写，可以录音回听或直接打字。', true)
    try {
      const rec = new Engine()
      recognition.current = rec
      rec.lang = 'zh-CN'
      rec.continuous = true
      rec.interimResults = true
      rec.onresult = (e) => {
        let draft = ''
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i]!
          if (r.isFinal) append(r[0].transcript)
          else draft += r[0].transcript
        }
        interim(draft)
      }
      rec.onend = () => {
        recognition.current = null
        finish()
      }
      rec.onerror = (e) => {
        if (e.error !== 'aborted')
          notify(
            e.error === 'not-allowed'
              ? '没有获得麦克风权限，可直接键入回答。'
              : '未能转写语音，请检查浏览器语音服务，或改用文字。',
            true,
          )
        finish()
      }
      mode('dictate')
      onBusy(true)
      rec.start()
      start()
      cancelTimer.current = window.setTimeout(() => rec.stop(), 300000)
    } catch {
      notify('语音识别启动失败，请用文字回答。', true)
      finish()
    }
  }
  async function record(forAsr = false) {
    stopNarration()
    shortMode(forAsr)
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
      return notify('当前浏览器无法录音。请使用支持麦克风的浏览器和安全连接。', true)
    try {
      pending.current = true
      mode('prepare')
      onBusy(true)
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!pending.current) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      const parts: Blob[] = []
      try {
        const mic = new MediaRecorder(stream)
        recorder.current = mic
        mic.ondataavailable = (e) => {
          if (e.data.size) parts.push(e.data)
        }
        mic.onstop = () => {
          stream.getTracks().forEach((t) => t.stop())
          if (parts.length) play(URL.createObjectURL(new Blob(parts, { type: mic.mimeType })))
          recorder.current = null
          finish()
        }
        mic.onerror = () => {
          stream.getTracks().forEach((t) => t.stop())
          notify('录音发生错误。', true)
          finish()
        }
        mic.start(1000)
        mode('record')
        start()
        cancelTimer.current = window.setTimeout(
          () => {
            if (mic.state !== 'inactive') mic.stop()
          },
          forAsr ? 119000 : 300000,
        )
      } catch (e) {
        stream.getTracks().forEach((t) => t.stop())
        throw e
      }
    } catch {
      if (pending.current) {
        notify('未取得麦克风权限或录音设备不可用。', true)
        finish()
      }
    }
  }
  function stop() {
    if (active === 'prepare') {
      pending.current = false
      finish()
    } else if (active === 'record') {
      if (recorder.current?.state === 'recording') recorder.current.stop()
    } else {
      recognition.current?.stop()
      finish()
    }
  }
  // End capture on the bell. A recording made in time can still be reviewed
  // and transcribed before the speaker submits this final segment.
  const endCapture = useEffectEvent(() => {
    ask(false)
    if (active) stop()
  })
  useEffect(() => {
    if (!deadlineReached || (!active && !consent)) return
    const timer = window.setTimeout(() => endCapture(), 0)
    return () => window.clearTimeout(timer)
  }, [deadlineReached, active, consent])
  return (
    <div className="voice-box">
      {active ? (
        <div className="recording row">
          <span className="live-dot" />
          <span className="flex1">
            {active === 'dictate' ? (
              '正在转写…'
            ) : active === 'record' ? (
              <CaptureTimer short={short} />
            ) : (
              '等待麦克风授权…'
            )}
          </span>
          <button className="btn small" type="button" onClick={stop}>
            <Square size={12} fill="currentColor" />
            停止
          </button>
        </div>
      ) : deadlineReached ? null : (
        <div className="row wrap">
          {browserDictation && (
            <button type="button" className="link" disabled={blocked} onClick={() => ask(true)}>
              <Mic size={16} /> 浏览器听写
            </button>
          )}
          {!browserDictation && state.speech && !url && (
            <button
              type="button"
              className="link"
              disabled={blocked}
              onClick={() => record(true)}
              title="先录 2 分钟以内的音频，停止后可确认转写"
            >
              <AudioLines size={16} />
              录音转写 · DeepSeek
            </button>
          )}
          <button
            type="button"
            className="link muted"
            disabled={blocked || !!url}
            onClick={() => record()}
            title="录音仅供本机回听"
          >
            <AudioLines size={16} />
            录音练习
          </button>
        </div>
      )}
      {partial && <p className="hint">{partial}</p>}
      {url && (
        <div className="recorded">
          <div className="row">
            <Headphones size={16} />
            <audio src={url} controls onPlay={stopNarration} />
            <a className="icon-btn" aria-label="保存录音" download="问辩练习录音" href={url}>
              <Download size={16} />
            </a>
            <IconButton label="清除录音" icon={Trash2} onClick={() => play('')} />
          </div>
          {!blocked && <Speech key={url} url={url} append={append} lock={onBusy} />}
          <small>
            录音保留在本机，提交或切题前请先下载。
            {state.speech ? '单次转写最多 120 秒，点击确认后才上传。' : ''}
          </small>
        </div>
      )}
      {consent && (
        <Modal title="语音转写" onClose={() => ask(false)}>
          <p>
            转写使用浏览器的中文语音服务，语音可能发送给浏览器的服务商。请避免谈及敏感信息。转出的文字可在提交前修改。
          </p>
          <div className="actions">
            <button type="button" className="btn" onClick={() => ask(false)}>
              取消
            </button>
            <button type="button" className="btn primary" onClick={dictate}>
              同意并开始转写
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
