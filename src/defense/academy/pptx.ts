import { strToU8, zipSync } from 'fflate'
import type { Publication } from './library'
import { deckArt } from './deck-art'

// Editable text boxes and drawing primitives only. No macros or remote relationships.
const office = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const header =
  'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="' +
  office +
  '" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"'
const xml = (s: string) => strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + s)
const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const links = (targets: [string, string][]) =>
  xml(
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      targets
        .map(
          ([type, url], i) =>
            '<Relationship Id="rId' +
            (i + 1) +
            '" Type="' +
            office +
            '/' +
            type +
            '" Target="' +
            url +
            '"/>',
        )
        .join('') +
      '</Relationships>',
  )
const tree =
  '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>'
const fill = (color: string) => '<a:solidFill><a:srgbClr val="' + color + '"/></a:solidFill>'
function shape(
  i: number,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  text = '',
  size = 18,
  geom = 'rect',
) {
  const id =
    '<p:nvSpPr><p:cNvPr id="' +
    i +
    '" name="元素 ' +
    i +
    '"/><p:cNvSpPr' +
    (text ? ' txBox="1"' : '') +
    '/><p:nvPr/></p:nvSpPr>'
  const bounds =
    '<a:xfrm><a:off x="' +
    x * 9525 +
    '" y="' +
    Math.round(y * 9525) +
    '"/><a:ext cx="' +
    w * 9525 +
    '" cy="' +
    h * 9525 +
    '"/></a:xfrm>'
  const style =
    '<p:spPr>' +
    bounds +
    '<a:prstGeom prst="' +
    geom +
    '"><a:avLst/></a:prstGeom>' +
    (text ? '<a:noFill/>' : fill(color)) +
    '<a:ln><a:noFill/></a:ln></p:spPr>'
  const body =
    '<p:txBody><a:bodyPr wrap="square" anchor="ctr"><a:normAutofit/></a:bodyPr><a:lstStyle/><a:p><a:r><a:rPr lang="zh-CN" sz="' +
    size * 100 +
    '" b="' +
    (size >= 30 ? 1 : 0) +
    '">' +
    fill(color) +
    '<a:latin typeface="Aptos"/><a:ea typeface="Microsoft YaHei"/></a:rPr><a:t>' +
    esc(text) +
    '</a:t></a:r></a:p></p:txBody>'
  return '<p:sp>' + id + style + (text ? body : '') + '</p:sp>'
}

export function makeSlides(item: Publication) {
  const files: Record<string, Uint8Array> = {}
  const slides: [[string, string], ...[string, string][]] = [
    [item.title, item.intro],
    ...item.pages,
  ]
  const { ink, fog } = deckArt(item.id, false)
  const parts: [string, string][] = [
    ['presentation.xml', 'presentation.main'],
    ['slideMasters/slideMaster1.xml', 'slideMaster'],
    ['slideLayouts/slideLayout1.xml', 'slideLayout'],
  ]
  const targets: [string, string][] = [['slideMaster', 'slideMasters/slideMaster1.xml']]
  let ids = ''
  slides.forEach(([title, body], i) => {
    const n = i + 1,
      filename = 'slides/slide' + n + '.xml'
    parts.push([filename, 'slide'])
    targets.push(['slide', filename])
    ids += '<p:sldId id="' + (256 + i) + '" r:id="rId' + (2 + i) + '"/>'
    const dark = i === 0
    const text = dark ? 'FFFCF0' : ink
    const art =
      shape(2, 0, 0, 1280, 720, dark ? ink : 'FBFAF3') +
      deckArt(item.id, dark)
        .forms.map(([x, y, w, h, color, geo], idx) =>
          shape(13 + idx, x + 828, y + 143, w, h, color, '', 18, geo),
        )
        .join('') +
      shape(6, 83, 70, 65, 4, 'B98643') +
      shape(7, 162, 45, 530, 52, text, '问辩     /     ' + item.title, 14) +
      shape(8, 76, 175, 781, 127, text, title, 42) +
      shape(9, 79, 319, 720, 185, text, body, 23) +
      shape(10, 81, 623, 1114, 2, 'B9B6A9') +
      shape(
        11,
        78,
        634,
        940,
        55,
        text,
        dark ? '团队名称   ·   演讲者   ·   日期' : '在此填入你的项目或来源位置',
        14,
      ) +
      shape(
        12,
        1085,
        634,
        113,
        55,
        text,
        String(n).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0'),
        15,
      )
    files['ppt/' + filename] = xml(
      '<p:sld ' +
        header +
        '><p:cSld><p:spTree>' +
        tree +
        art +
        '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>',
    )
    files['ppt/slides/_rels/slide' + n + '.xml.rels'] = links([
      ['slideLayout', '../slideLayouts/slideLayout1.xml'],
    ])
  })
  files['[Content_Types].xml'] = xml(
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>' +
      parts
        .map(
          ([path, type]) =>
            '<Override PartName="/ppt/' +
            path +
            '" ContentType="application/vnd.openxmlformats-officedocument.presentationml.' +
            type +
            '+xml"/>',
        )
        .join('') +
      '</Types>',
  )
  files['_rels/.rels'] = links([['officeDocument', 'ppt/presentation.xml']])
  files['ppt/_rels/presentation.xml.rels'] = links(targets)
  files['ppt/presentation.xml'] = xml(
    '<p:presentation ' +
      header +
      '><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>' +
      ids +
      '</p:sldIdLst><p:sldSz cx="12192000" cy="6858000" type="screen16x9"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>',
  )
  const empty = '<p:cSld><p:spTree>' + tree + '</p:spTree></p:cSld>'
  files['ppt/slideMasters/slideMaster1.xml'] = xml(
    '<p:sldMaster ' +
      header +
      '>' +
      empty +
      '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>',
  )
  files['ppt/slideMasters/_rels/slideMaster1.xml.rels'] = links([
    ['slideLayout', '../slideLayouts/slideLayout1.xml'],
    ['theme', '../theme/theme1.xml'],
  ])
  files['ppt/slideLayouts/slideLayout1.xml'] = xml(
    '<p:sldLayout ' +
      header +
      ' type="blank" preserve="1">' +
      empty +
      '<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>',
  )
  files['ppt/slideLayouts/_rels/slideLayout1.xml.rels'] = links([
    ['slideMaster', '../slideMasters/slideMaster1.xml'],
  ])
  const scheme = {
    dk1: ink,
    lt1: 'FFFFFF',
    dk2: '243E38',
    lt2: fog,
    accent1: ink,
    accent2: 'B98643',
    accent3: '157163',
    accent4: '305D87',
    accent5: 'A25839',
    accent6: '5E4A76',
    hlink: '0563C1',
    folHlink: '855D98',
  }
  const colors = Object.entries(scheme)
    .map(([name, v]) => '<a:' + name + '><a:srgbClr val="' + v + '"/></a:' + name + '>')
    .join('')
  const type =
    '<a:latin typeface="Aptos"/><a:ea typeface="Microsoft YaHei"/><a:cs typeface="Arial"/>'
  const fills = fill(ink).repeat(3)
  const fmt =
    '<a:fillStyleLst>' +
    fills +
    '</a:fillStyleLst><a:lnStyleLst>' +
    ('<a:ln w="12700">' + fill(ink) + '<a:prstDash val="solid"/></a:ln>').repeat(3) +
    '</a:lnStyleLst><a:effectStyleLst>' +
    '<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3) +
    '</a:effectStyleLst><a:bgFillStyleLst>' +
    fills +
    '</a:bgFillStyleLst>'
  files['ppt/theme/theme1.xml'] = xml(
    '<a:theme ' +
      header +
      ' name="问辩"><a:themeElements><a:clrScheme name="青瓷">' +
      colors +
      '</a:clrScheme><a:fontScheme name="问辩"><a:majorFont>' +
      type +
      '</a:majorFont><a:minorFont>' +
      type +
      '</a:minorFont></a:fontScheme><a:fmtScheme name="问辩">' +
      fmt +
      '</a:fmtScheme></a:themeElements></a:theme>',
  )
  return new Uint8Array(zipSync(files))
}
