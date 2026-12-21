import type { Draft } from '@/defense/core'

export function methodFor(doc: Draft) {
  const steps = {
    video: '视频 · 字幕时间轴',
    sub: '字幕 · 起止时间',
    pdf: doc.parts.some((x) => x.label.includes('OCR')) ? 'PDF · 页码和 OCR' : 'PDF · 原页定位',
    image: '图片 · 中英文 OCR',
    data: '数据 · 表头与行号',
    pptx: '幻灯片 · 逐页提取',
    docx: 'Word · 段落提取',
    code: '代码 · 行号索引',
    text: '文本 · 分段索引',
  }
  if (doc.kind === 'data' && doc.parts.every((x) => !x.label.includes('表头')))
    return '数据 · 记录摘录'
  return steps[doc.kind]
}
