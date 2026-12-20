import { type Draft, type Part, VivaError } from './core'
const blockSize = 1100
export function stamp(s: number) {
  const seconds = Math.max(0, Math.floor(s))
  return [Math.floor(seconds / 60), seconds % 60].map((x) => String(x).padStart(2, '0')).join(':')
}
export function segments(text: string, label = '第', page?: number): Part[] {
  const paras = text
    .replace(/\r/g, '')
    .trim()
    .split(/\n\s*\n+/)
  const out: Part[] = []
  let current = ''
  function push() {
    if (!current.trim()) return
    out.push({
      label:
        label === '第'
          ? '第 ' + (out.length + 1) + ' 段'
          : label + (out.length ? ' · 续 ' + out.length : ''),
      text: current.trim(),
      ...(page ? { page } : {}),
    })
    current = ''
  }
  for (let para of paras) {
    if (current.length + para.length > blockSize) push()
    while (para.length > blockSize) {
      const head = para.slice(0, blockSize)
      const pos =
        Math.max(...['\n', '。', '；', '！', '？', ' '].map((s) => head.lastIndexOf(s))) + 1
      const take = pos > blockSize * 0.45 ? pos : blockSize
      current = para.slice(0, take)
      push()
      para = para.slice(take)
    }
    if (current) current += '\n'
    current += para
  }
  push()
  return out
}
export function subtitles(text: string): Part[] {
  const out: Part[] = []
  const seconds = (s: string) =>
    s
      .replace(',', '.')
      .split(':')
      .reduce((a, v) => a * 60 + Number(v), 0)
  for (const block of text.replace(/\r/g, '').split(/\n[ \t]*\n/)) {
    const match = block.match(
      /((?:\d+:)?\d{2}:\d{2}[,.]\d+)\s*-->\s*((?:\d+:)?\d{2}:\d{2}[,.]\d+)[^\n]*\n([\s\S]*)/,
    )
    if (!match) continue
    const clean = match[3]!.replace(/<[^>]*>/g, '').trim()
    const at = seconds(match[1]!)
    if (clean) out.push({ label: stamp(at) + ' – ' + stamp(seconds(match[2]!)), text: clean, at })
  }
  if (!out.length) throw new VivaError('没有识别到有效的 SRT / VTT 时间轴。')
  return out
}
export function scrub(input: string) {
  // 资料入库前屏蔽几种常见凭据格式。原文件留在设备，导入者仍应自行检查。
  return input
    .replace(/\b(?:sk-[\w-]{16,}|gh[pousr]_[a-zA-Z0-9]{18,}|AKIA[A-Z0-9]{16})\b/g, '[已遮盖密钥]')
    .replace(
      /((?:API[_-]?KEY|PASSWORD|ACCESS[_-]?TOKEN|SECRET[_-]?KEY)\s*["']?\s*[:=]\s*)[^\n,;]+/gi,
      '$1[已遮盖]',
    )
    .replace(/Bearer\s+[a-zA-Z0-9_.-]+/gi, 'Bearer [已遮盖]')
    .replace(
      /-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?-----END [^-]*PRIVATE KEY-----/g,
      '[已遮盖私钥]',
    )
}
export function textDraft(name: string, input: string, kind: Draft['kind'] = 'text'): Draft {
  const text = scrub(input.replace(/\u0000/g, '')).trim()
  if (!text) throw new VivaError('请提供非空材料。')
  const parts = kind === 'sub' ? subtitles(text) : segments(text)
  if (parts.length > 500 || text.length > 300000)
    throw new VivaError('单份材料限 500 个片段和 30 万字，请先节选。')
  return { name: name.trim().slice(0, 145) || '现场补充说明', kind, parts }
}
export function checkOfficeEntries(entries: { name: string; size: number }[]) {
  if (
    entries.length > 3000 ||
    entries.some((f) => f.size > 8 * 1024 * 1024) ||
    entries.reduce((n, f) => n + f.size, 0) > 24 * 1024 * 1024
  )
    throw new VivaError('Office 文件解压后过大，请节选关键页面。')
}
