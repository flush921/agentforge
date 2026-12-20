import { useEffect, useRef, useState } from 'react'
import {
  Mic,
  Square,
  Volume2,
  VolumeX,
  Trash2,
  AudioLines,
  Headphones,
  Download,
} from 'lucide-react'
import { type Role } from '@/defense/core'
import { IconButton, Modal, useViva } from './shared'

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
export function ReadAloud({
  text,
  role,
  speaking,
  onSpeak,
}: {
  text: string
  role: Role
  speaking: boolean
  onSpeak: (b: boolean) => void
}) {
  const { notify } = useViva()
  const utter = useRef<SpeechSynthesisUtterance | null>(null)
  useEffect(() => {
    return () => {
      if (utter.current) {
        utter.current.onend = utter.current.onerror = null
        utter.current = null
        window.speechSynthesis?.cancel()
        onSpeak(false)
      }
    }
  }, [text, role, onSpeak])
  function speak() {
    const engine = window.speechSynthesis
    if (!engine || !window.SpeechSynthesisUtterance)
      return notify('此浏览器未提供语音朗读。可直接阅读文字问题。', true)
    if (speaking) {
      engine.cancel()
      onSpeak(false)
      return
    }
    engine.cancel()
    const line = new SpeechSynthesisUtterance(text)
    utter.current = line
    line.lang = 'zh-CN'
    line.pitch = role === 'data' ? 1.05 : role === 'tech' ? 0.86 : 0.94
    line.rate = role === 'tech' ? 0.93 : 1
    const voices = engine.getVoices().filter((v) => /^zh[-_]?(cn|hans)/i.test(v.lang))
    const voice = voices.find((v) => v.localService) ?? voices[0]
    if (voice) line.voice = voice
    const finish = () => {
      if (utter.current === line) {
        onSpeak(false)
        utter.current = null
      }
    }
    line.onend = finish
    line.onerror = (e) => {
      if (utter.current === line && !['interrupted', 'canceled'].includes(e.error))
        notify('语音朗读不可用。请检查系统的中文语音包。', true)
      finish()
    }
    try {
      onSpeak(true)
      engine.speak(line)
    } catch {
      finish()
      notify('系统暂时无法朗读，请阅读文字。', true)
    }
  }
  return (
    <button type="button" className="link" onClick={speak}>
      {speaking ? (
        <>
          <VolumeX size={16} />
          停止朗读
        </>
      ) : (
        <>
          <Volume2 size={16} />
          朗读问题
        </>
      )}
    </button>
  )
}
// Dictation is opt-in. Recording and playback use a local Blob and never enter an API request.
export function VoiceInput({
  append,
  start,
  blocked,
  onBusy,
}: {
  append: (v: string) => void
  start: () => void
  blocked: boolean
  onBusy: (v: boolean) => void
}) {
  const { notify } = useViva()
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
  async function record() {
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
        cancelTimer.current = window.setTimeout(() => {
          if (mic.state !== 'inactive') mic.stop()
        }, 300000)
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
  return (
    <div className="voice-box">
      {active ? (
        <div className="recording row">
          <span className="live-dot" />
          <span className="flex1">
            {active === 'dictate'
              ? '正在转写…'
              : active === 'record'
                ? '正在本机录音 · 最长 5 分钟'
                : '等待麦克风授权…'}
          </span>
          <button className="btn small" type="button" onClick={stop}>
            <Square size={12} fill="currentColor" />
            停止
          </button>
        </div>
      ) : (
        <div className="row wrap">
          <button
            type="button"
            className="link"
            disabled={blocked}
            onClick={() =>
              speechEngine()
                ? ask(true)
                : notify('当前浏览器不支持语音转写。可以录音回听或直接打字。', true)
            }
          >
            <Mic size={16} />
            语音转写
          </button>
          <button
            type="button"
            className="link muted"
            disabled={blocked || !!url}
            onClick={record}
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
            <audio src={url} controls />
            <a className="icon-btn" aria-label="保存录音" download="问辩练习录音" href={url}>
              <Download size={16} />
            </a>
            <IconButton label="清除录音" icon={Trash2} onClick={() => play('')} />
          </div>
          <small>仅供本机回听，提交或切题前请先下载需要的录音。</small>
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
