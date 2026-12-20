// Browser workers, language packs and PDF fonts must be available without a public CDN.
import {
  copyFileSync,
  mkdirSync,
  readdirSync,
  statSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { unzipSync } from 'fflate'
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
function copy(from, to) {
  const dest = resolve(root, 'public/readers', to)
  const src = resolve(root, 'node_modules', from)
  if (statSync(src).isDirectory()) {
    for (const file of readdirSync(src)) copy(from + '/' + file, to + '/' + file)
    return
  }
  mkdirSync(dirname(dest), { recursive: true })
  copyFileSync(src, dest)
}
copy('pdfjs-dist/legacy/build/pdf.worker.min.mjs', 'pdf.worker.min.mjs')
// Serve the built-in single page as local JSON too. Embedded browsers can hand off
// binary PDF responses to their native viewer before the client renderer sees them.
const page = readFileSync(resolve(root, 'public/viva/agentforge-p25.pdf'))
writeFileSync(
  resolve(root, 'public/readers/case-page.json'),
  JSON.stringify({ page: page.toString('base64') }),
)
// The practice pack is the same collection of original files we offer as a download.
// Only unpack this small, checked-in archive at build time.
const pack = unzipSync(readFileSync(resolve(root, 'public/viva/weideng.zip')))
writeFileSync(
  resolve(root, 'public/readers/practice.json'),
  JSON.stringify(
    Object.entries(pack)
      .filter(([name]) => /^0[1-6] /.test(name))
      .map(([name, data]) => ({ name, bytes: Buffer.from(data).toString('base64') })),
  ),
)
for (const folder of ['cmaps', 'standard_fonts', 'wasm']) copy('pdfjs-dist/' + folder, folder)
copy('tesseract.js/dist/worker.min.js', 'ocr.min.js')
for (const kind of ['', '-simd', '-relaxedsimd']) {
  const f = 'tesseract-core' + kind + '-lstm.wasm.js'
  copy('tesseract.js-core/' + f, f)
}
for (const lang of ['chi_sim', 'eng']) {
  const f = lang + '.traineddata.gz'
  const input = readFileSync(
    resolve(root, 'node_modules/@tesseract.js-data', lang, '4.0.0_best_int', f),
  )
  writeFileSync(
    resolve(root, 'public/readers', f + '.json'),
    JSON.stringify({ data: input.toString('base64') }),
  )
}
console.log('问辩 · 已准备 PDF 阅读器与中英文识别包')
