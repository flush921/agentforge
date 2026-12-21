import { useId } from 'react'

// The ridges soften into the lake behind the live model. Keep the left-hand
// reading area clear and use vector lines for the thin gold inlay at any scale.
export function Landscape() {
  const id = 'lake-' + useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const url = (name: string) => 'url(#' + id + '-' + name + ')'
  const band = 'M-32 420 C145 357 288 567 545 478 S853 323 1120 431 S1475 468 1632 346'
  const bank =
    'M-32 382 C180 391 180 501 476 497 C765 493 776 325 1070 401 C1323 467 1488 430 1632 272'
  return (
    <div className="lake" aria-hidden="true">
      <span className="lake-sun" />
      <svg viewBox="0 0 1600 700" preserveAspectRatio="none" fill="none" focusable="false">
        <defs>
          <linearGradient id={id + '-mist'} x2="0" y2="1">
            <stop stopColor="#73b3aa" stopOpacity=".36" />
            <stop offset=".75" stopColor="#a6d4c3" stopOpacity=".05" />
            <stop offset="1" stopColor="#eff8e9" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={id + '-stone'} x2=".08" y2="1">
            <stop stopColor="#346f74" stopOpacity=".43" />
            <stop offset=".44" stopColor="#6bb6aa" stopOpacity=".24" />
            <stop offset=".94" stopColor="#9bc8be" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={id + '-celadon'} x2=".18" y2="1">
            <stop stopColor="#68aea8" stopOpacity=".54" />
            <stop offset=".49" stopColor="#85c6b4" stopOpacity=".31" />
            <stop offset=".96" stopColor="#d3ebdf" stopOpacity=".02" />
          </linearGradient>
          <linearGradient id={id + '-glaze'} x1=".05" y1=".49" x2="1" y2=".59">
            <stop stopColor="#78b9ae" stopOpacity=".33" />
            <stop offset=".31" stopColor="#7abee0" stopOpacity=".06" />
            <stop offset=".54" stopColor="#84bead" stopOpacity=".32" />
            <stop offset=".77" stopColor="#abdcd0" stopOpacity=".21" />
            <stop offset="1" stopColor="#5eb4b2" stopOpacity=".53" />
          </linearGradient>
          <linearGradient id={id + '-gold'}>
            <stop stopColor="#cc9c55" stopOpacity=".67" />
            <stop offset=".18" stopColor="#ecd19d" stopOpacity=".13" />
            <stop offset=".39" stopColor="#cb9d62" stopOpacity=".68" />
            <stop offset=".65" stopColor="#f4e6b7" stopOpacity=".35" />
            <stop offset=".87" stopColor="#fff4c8" />
            <stop offset="1" stopColor="#ba964d" stopOpacity=".88" />
          </linearGradient>
          <linearGradient id={id + '-foam'} y2="1" x2="0">
            <stop stopColor="white" stopOpacity=".95" />
            <stop offset="1" stopColor="#ffffed" stopOpacity=".01" />
          </linearGradient>
        </defs>
        <g className="lake-peaks">
          <path
            fill={url('mist')}
            d="M365 362 Q462 329 483 312 T540 297 Q578 308 652 253 L717 206 Q730 200 759 217 T873 253 Q1037 294 1202 173 C1257 132 1258 113 1306 137 Q1353 169 1402 125 L1477 61 Q1495 45 1543 71 L1603 55 V426 H367Z"
          />
          <path
            fill={url('stone')}
            d="M963 355 Q1173 276 1237 218 C1274 186 1300 208 1344 188 L1395 163 Q1429 154 1480 194 Q1496 205 1530 173 Q1561 151 1600 101 V426 H969Z"
          />
          <path
            fill={url('celadon')}
            d="M1235 378 Q1329 295 1367 302 Q1396 300 1465 248 Q1521 190 1558 207 L1605 189 V471 H1218Z"
          />
          <path
            fill={url('mist')}
            d="M0 270 Q72 285 117 335 T259 379 Q435 408 565 319 Q616 280 661 284 Q717 276 783 213 Q829 184 886 216 L981 313 V456 H0Z"
          />
          <path
            fill={url('mist')}
            opacity=".7"
            d="M-4 329 C159 306 229 446 428 390 Q547 332 637 335 T800 285 L800 482 H0Z"
          />
        </g>
        <path d={bank + 'V708H-32Z'} fill={url('celadon')} />
        <path d={band + 'V720H-32Z'} fill={url('glaze')} />
        <path
          d="M0 423C316 605 517 508 761 435 S1288 611 1600 348V700H0Z"
          fill={url('foam')}
          opacity=".64"
        />
        <path d={bank} stroke={url('gold')} strokeWidth="1.55" />
        <path d={band} stroke="white" strokeOpacity=".9" strokeWidth="1.8" />
        <g stroke="#fff" strokeWidth=".85">
          {Array.from({ length: 10 }, (_, i) => (
            <path
              d={band}
              key={i}
              transform={`translate(0 ${6 + i * 6})`}
              strokeOpacity={0.52 - i * 0.045}
            />
          ))}
        </g>
        <path
          d="M-9 398C225 434 362 644 778 450S1271 676 1611 403"
          stroke={url('gold')}
          strokeWidth="1.15"
          opacity=".88"
        />
        <g strokeLinecap="round" strokeWidth="1.15" stroke={url('gold')}>
          <path d="M612 283H756m-115 9h31m740 33h153m-158 8h54m-119 7h123M56 365h66m-114 7h153" />
        </g>
        <g className="lake-flight" strokeWidth="1.75" strokeLinecap="round" stroke="#497f7d">
          <path d="M660 123q10 1 16 7q3 -7 10 -9M627 148q8 -2 14 4q0 -5 6 -8M691 147q6 -2 11 4q1 -4 7 -7" />
        </g>
        <circle cx="489" cy="497" r="3.5" fill="#dfbb80" stroke="#fff" strokeWidth="1.5" />
      </svg>
    </div>
  )
}
