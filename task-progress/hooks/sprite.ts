// 小像素人（原本的 pixel-runner），現在住在任務進度框裡

// 像素圖：# 身體、e 眼睛。每格 3px。
const BODY = [
  '..##########..',
  '..##########..',
  '####e####e####',
  '####e####e####',
  '..##########..',
  '..##########..',
]
// 兩組腳輪流出現，看起來像在跑
const LEGS_A = ['..#.#....#.#..', '..#.#....#.#..']
const LEGS_B = ['...#.#..#.#...', '...#.#..#.#...']

const PX = 2 // 原本 3，壓扁成約 3/4 高
const W = BODY[0]!.length * PX // 42
const H = (BODY.length + 2) * PX // 24
export const TRACK = 600
const ORANGE = '#D97757'

const rects = (rows: string[], top: number, fill: (c: string) => string | null) =>
  rows
    .flatMap((row, y) =>
      [...row].map((c, x) => {
        const f = fill(c)
        return f
          ? `<rect x="${x * PX}" y="${(y + top) * PX}" width="${PX}" height="${PX}" fill="${f}"/>`
          : ''
      }),
    )
    .join('')

// 眼睛的表情：open 平常、half 累到半閉、happy 開心的 ^ ^、wide 嚇一跳睜大
export type Eyes = 'open' | 'half' | 'happy' | 'wide'
const EYE_ROWS: Record<Eyes, [string, string]> = {
  open: ['####e####e####', '####e####e####'],
  half: ['##############', '###ee###ee####'],
  happy: ['####e####e####', '###e#e##e#e###'],
  wide: ['###ee###ee####', '###ee###ee####'],
}
const bodyWith = (eyes: Eyes) =>
  rects([BODY[0]!, BODY[1]!, ...EYE_ROWS[eyes], BODY[4]!, BODY[5]!], 0, c => (c === '#' ? ORANGE : c === 'e' ? '#1F1F1F' : null))
const body = bodyWith('open')
const legsA = rects(LEGS_A, BODY.length, c => (c === '#' ? ORANGE : null))
const legsB = rects(LEGS_B, BODY.length, c => (c === '#' ? ORANGE : null))

const END = TRACK - W
const TOP = 6 // 頭上留空間給跳躍和驚嘆號
export const CH = H + TOP // 畫布高度：腳底貼齊下緣，才像站在框上
const INK = '#F0EEE6'

// 共用的互動樣式：滑過時跳兩下、冒「!」；點一下（取得焦點）時做出反應並說「嗨！」
// 互動模式會把 SVG 放進沙盒框架；框架的配色模式跟 App 不同時，瀏覽器會替它墊一層不透明底色。
// 宣告 light dark 讓它跟著 App 的配色模式，並明確要求背景透明，小像素人就能直接融進聊天室背景
const SHARED = `
  :root, svg { color-scheme: light dark; background: transparent !important; }
  .char { outline: none; cursor: pointer; }
  .hop, .react { transform-box: fill-box; transform-origin: 50% 100%; }
  .bang, .hi { opacity: 0; transition: opacity .15s; }
  .char:hover .hop { animation: hop .5s ease-out 2; }
  .char:hover .bang { opacity: 1; }
  .char:active .hop { animation: hop .25s ease-out 1; }
  .char:focus .bang { opacity: 0; }
  .char:focus .hi { animation: say 2.4s ease-out 1 forwards; }
  @keyframes hop { 0%, 100% { transform: translateY(0); } 40% { transform: translateY(-4px); } }
  @keyframes say { 0% { opacity: 0; } 10%, 75% { opacity: 1; } 100% { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) {
    .char:hover .hop, .char:active .hop, .char:focus .react { animation: none; }
  }
`

// 角色頭上的「!」和旁邊的「嗨！」，座標是角色自己的
const bang = `<text class="bang" x="${W + 2}" y="8" font-family="monospace" font-weight="bold" font-size="11" fill="${INK}">!</text>`
const bubbles = `${bang}
  <text class="hi" x="${W + 4}" y="6" font-family="sans-serif" font-weight="bold" font-size="11" fill="${INK}">嗨！</text>`

const svg = (style: string, inner: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" viewBox="0 0 ${TRACK} ${CH}" width="${TRACK}" height="${CH}"><style>${SHARED}${style}</style>${inner}</svg>`

// 工作中：左右跑；點一下會原地轉一圈
export const runSource = (hat = '') => svg(
  `
  .runner { animation: run 9s linear infinite; }
  .bob { animation: bob .3s steps(2) infinite; }
  .a { animation: legA .3s steps(1) infinite; }
  .b { animation: legB .3s steps(1) infinite; }
  .char:focus .react { transform-origin: 50% 50%; animation: spin .6s ease-in-out 1; }
  @keyframes run {
    0%     { transform: translate(0px, ${TOP}px) scaleX(1); }
    49.99% { transform: translate(${END}px, ${TOP}px) scaleX(1); }
    50%    { transform: translate(${TRACK}px, ${TOP}px) scaleX(-1); }
    99.99% { transform: translate(${W}px, ${TOP}px) scaleX(-1); }
    100%   { transform: translate(0px, ${TOP}px) scaleX(1); }
  }
  @keyframes bob  { 0% { transform: translateY(0); } 100% { transform: translateY(-2px); } }
  @keyframes legA { 0% { opacity: 1; } 50% { opacity: 0; } }
  @keyframes legB { 0% { opacity: 0; } 50% { opacity: 1; } }
  @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) {
    .runner, .bob, .a, .b { animation: none; }
    .runner { transform: translate(24px, ${TOP}px); }
    .b { opacity: 0; }
  }`,
  `<g class="runner"><g class="char" tabindex="0"><title>嗨！</title>
    <rect x="-4" y="-${TOP}" width="${W + 8}" height="${CH}" fill="transparent"/>
    <g class="hop"><g class="react"><g class="bob">${body}${hat}<g class="a">${legsA}</g><g class="b">${legsB}</g></g></g></g>${bang}
  </g></g>`,
)

const solid = rects(BODY, 0, c => (c === '.' ? null : ORANGE)) // 眼睛位置先塗成身體色
const seat = rects(LEGS_A.slice(0, 1), BODY.length, c => (c === '#' ? ORANGE : null))
const SIT_X = 24
const zs = [0, 1, 2]
  .map(
    i =>
      `<text class="z z${i}" x="${W + 4 + i * 7}" y="${H - 3 - i * 4}" font-family="monospace" font-weight="bold" font-size="${8 + i * 2}" fill="${ORANGE}">z</text>`,
  )
  .join('')

const DARK = '#1F1F1F'
// 眼睛圖層（畫在第 2、3 列）：full 時連眼睛旁的身體色一起畫，才能蓋住底下的眼睛
const eyeLayer = (rows: [string, string], full = true) =>
  rects(rows, 2, c => (c === 'e' ? DARK : full && c === '#' ? ORANGE : null))
const SHUT = eyeLayer(['##############', '###eee##eee###']) // 睡著閉眼
const OPEN = eyeLayer(['....e....e....', '....e....e....'], false) // 睜眼（只有黑點，可以左右看）
const JOY = eyeLayer(EYE_ROWS.happy) // 被摸頭的 ^ ^
const WIDE = eyeLayer(EYE_ROWS.wide) // 被戳太多次
const HEART = ['.#.#.', '#####', '.###.', '..#..']
const heart = rects(HEART, 0, c => (c === '#' ? '#E8586B' : null))
const BALL = ['.bb.', 'bwbb', 'bbwb', '.bb.']
const ball = rects(BALL, 0, c => (c === 'b' ? '#7CC4E8' : c === 'w' ? '#F4F4F4' : null))
const BALL_X = W + 60
const ROLL = 2.6 // 球滾出去再回來的秒數

// 點一下就跳出的字，SMIL 控制（沙盒框架不能跑程式，但 SVG 內建的點擊動畫可以）
const say = (text: string, begin: string, dur: number, color = INK) =>
  `<text x="${W + 4}" y="6" font-family="sans-serif" font-weight="bold" font-size="11" fill="${color}" opacity="0">${text}<set attributeName="opacity" to="1" begin="${begin}" dur="${dur}s"/></text>`

// 疊起來的透明點擊層：點一下藏起最上面那層，下一下就點到下一層，做出「每次反應都不一樣」；點到最後一層全部歸位
const tap = (n: number, last: boolean) =>
  `<rect id="tap${n}" class="tap" x="-4" y="-${TOP}" width="${W + 8}" height="${CH}" fill="transparent">${
    last
      ? ''
      : `<set attributeName="visibility" to="hidden" begin="tap${n}.click" fill="freeze"/><set attributeName="visibility" to="visible" begin="tap4.click" fill="freeze"/>`
  }</rect>`

const HOP = `tap2.click; toy.click+${ROLL}s`
// 被點或踢球後，不管滑鼠在哪都保持清醒 8 秒
const WAKE = 'toy.click; tap1.click; tap2.click; tap3.click; tap4.click'
const stayAwake = `<set attributeName="visibility" to="hidden" begin="${WAKE}" dur="8s"/>`

// 閒置：坐在左邊打瞌睡。滑鼠靠近會醒來看你、停在身上會被摸頭，每次點都有不同反應，旁邊還有一顆球可以玩
export const idleSource = (hat = '') => svg(
  `
  text { pointer-events: none; }
  .tap, .toy { cursor: pointer; }
  .breathe { animation: breathe 2.4s ease-in-out infinite; }
  .z { opacity: 0; animation: float 3s ease-out infinite; }
  .z1 { animation-delay: 1s; }
  .z2 { animation-delay: 2s; }
  .shut { animation: nap 20s steps(1) infinite; }
  .look { animation: glance 20s steps(1) infinite; }
  .zs { animation: zz 20s steps(1) infinite; }
  .yawn { opacity: 0; animation: yawn 20s steps(1) infinite; }
  .joy { opacity: 0; transition: opacity .15s; }
  .pet { opacity: 0; }
  .lid, .zfade { transition: opacity .2s 5s; }
  .area:hover .lid, .area:hover .zfade { opacity: 0; transition-delay: 0s; }
  .area:hover .look { animation: none; transform: none; }
  .zl:hover ~ .char .look { transform: translateX(-2px); }
  .zr:hover ~ .char .look, .toy:hover ~ .char .look { transform: translateX(2px); }
  .char:hover .joy { opacity: 1; transition-delay: 1.2s; }
  .char:hover .pet { animation: pet 1.6s ease-out 1.2s infinite; }
  .pet2 { animation-delay: 2s !important; }
  @keyframes breathe { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(1px); } }
  @keyframes float {
    0%   { opacity: 0; transform: translate(0, 0); }
    30%  { opacity: .9; }
    100% { opacity: 0; transform: translate(4px, -6px); }
  }
  @keyframes nap { 0% { opacity: 1; } 72% { opacity: 0; } 90% { opacity: 1; } }
  @keyframes glance { 0% { transform: none; } 76% { transform: translateX(-2px); } 81% { transform: translateX(2px); } 86% { transform: none; } }
  @keyframes zz { 0% { opacity: 1; } 70% { opacity: 0; } 92% { opacity: 1; } }
  @keyframes yawn { 0% { opacity: 0; } 86% { opacity: 1; } 90% { opacity: 0; } }
  @keyframes pet { 0% { opacity: 0; transform: translate(0, 0); } 20% { opacity: 1; } 100% { opacity: 0; transform: translate(3px, -4px); } }
  @media (prefers-reduced-motion: reduce) {
    .breathe, .z, .shut, .look, .zs, .yawn, .pet { animation: none !important; }
    .z0 { opacity: .8; }
  }`,
  `<g class="area" transform="translate(${SIT_X}, ${TOP})">
    <rect class="zl" x="-${SIT_X}" y="-${TOP}" width="${SIT_X - 4}" height="${CH}" fill="transparent"/>
    <rect class="zr" x="${W + 4}" y="-${TOP}" width="280" height="${CH}" fill="transparent"/>
    <g id="toy" class="toy" transform="translate(${BALL_X}, ${H - 8})"><title>丟球給我！</title>
      <g><animateTransform attributeName="transform" type="translate" values="0 0;200 0;200 0;0 0" keyTimes="0;.4;.55;1" calcMode="spline" keySplines=".2 .7 .4 1;0 0 1 1;.5 0 .5 1" dur="${ROLL}s" begin="toy.click"/>
        <g><animateTransform attributeName="transform" type="rotate" values="0 4 4;720 4 4;720 4 4;0 4 4" keyTimes="0;.4;.55;1" dur="${ROLL}s" begin="toy.click"/>
          <rect x="-3" y="-3" width="14" height="14" fill="transparent"/>${ball}
        </g>
      </g>
    </g>
    <g class="char"><title>點我，或把滑鼠停在我身上摸摸頭</title>
      <rect x="-4" y="-${TOP}" width="${W + 8}" height="${CH}" fill="transparent"/>
      <g transform="translate(${W / 2}, ${H})"><g><animateTransform attributeName="transform" type="scale" values="1 1;.92 1.25;1.12 .9;.98 1.06;1 1" dur="1.2s" begin="tap1.click"/>
      <g><animateTransform attributeName="transform" type="translate" values="0 0;0 -6;0 0;0 -4;0 0" dur=".8s" begin="${HOP}"/>
      <g transform="translate(0, -${H / 2})"><g><animateTransform attributeName="transform" type="rotate" values="0;360" dur=".7s" begin="tap3.click"/>
      <g transform="translate(-${W / 2}, -${H / 2})"><g><animateTransform attributeName="transform" type="translate" values="0 0;-1 0;1 0;-1 0;1 0;-1 0;0 0" dur=".5s" begin="tap4.click"/>
        <g class="breathe">${solid}
          <g><animateTransform attributeName="transform" type="translate" values="0 0;2 0;2 0;0 0" keyTimes="0;.12;.9;1" dur="${ROLL}s" begin="toy.click"/><g class="look">${OPEN}</g></g>
          <g class="lid">${stayAwake}<g class="shut">${SHUT}</g></g><g class="joy">${JOY}</g>
          <g opacity="0">${JOY}<set attributeName="opacity" to="1" begin="${HOP}" dur="1.2s"/></g>
          <g opacity="0">${WIDE}<set attributeName="opacity" to="1" begin="tap4.click" dur="1.6s"/></g>
          ${hat}
        </g>${seat}
      </g></g></g></g></g></g></g>
      <g class="zfade">${stayAwake}<g class="zs">${zs}</g>
      <text class="yawn" x="${W + 4}" y="6" font-family="sans-serif" font-size="10" fill="${INK}">哈啊～</text></g>
      <g class="pet" transform="translate(${W - 4}, -1)"><g transform="scale(.8)">${heart}</g></g>
      <g class="pet pet2" transform="translate(${W + 4}, -2)"><g transform="scale(.6)">${heart}</g></g>
      ${say('嗨！', 'tap1.click', 2)}
      <g opacity="0" transform="translate(${W + 4}, -2)"><g>${heart}<animateTransform attributeName="transform" type="translate" values="0 4;0 -4" dur="1.2s" begin="${HOP}"/></g><set attributeName="opacity" to="1" begin="${HOP}" dur="1.2s"/></g>
      ${say('咻～', 'tap3.click', 1.2)}
      ${say('別戳了啦！', 'tap4.click', 1.8, ORANGE)}
      ${say('再來！', `toy.click+${ROLL}s`, 1.4, ORANGE).replace(`x="${W + 4}"`, `x="${W + 22}"`)}
      ${tap(4, true)}${tap(3, false)}${tap(2, false)}${tap(1, false)}
    </g>
  </g>`,
)

export const RUN_SOURCE = runSource()
export const IDLE_SOURCE = idleSource()

// 節日帽子：畫在頭頂上方預留的 3 列像素裡（聖誕帽的帽沿蓋住頭頂第一列）
const SANTA = ['..........ww..', '.......rrrr...', '.....rrrrrr...', '..wwwwwwwwww..']
const LUNAR = ['......gg......', '....rrrrrr....', '...rrrrrrrr...']
export const HATS: Record<'christmas' | 'lunar', string> = {
  christmas: rects(SANTA, -3, c => (c === 'r' ? '#D7263D' : c === 'w' ? '#F4F4F4' : null)),
  lunar: rects(LUNAR, -3, c => (c === 'r' ? '#C8102E' : c === 'g' ? '#E8B931' : null)),
}
// ---- 進階動作 ------------------------------------------------------------

/** 小像素人的狀態：閒置打瞌睡、跑、累、累壞、慶祝、出錯嚇一跳 */
export type Mood = 'idle' | 'run' | 'tired' | 'exhausted' | 'dance' | 'oops'

const SWEAT = '#7CC4E8'
const sweat = (x: number, delay: number) =>
  `<rect class="drop" x="${x}" y="2" width="2" height="3" fill="${SWEAT}" style="animation-delay:${delay}s"/>`

/** 跑步（含累的版本）：越累跑越慢、腳步越拖、會流汗，累壞時還會停下來喘 */
function runner(hat: string, mood: 'tired' | 'exhausted') {
  const slow = mood === 'tired'
  const lap = slow ? 14 : 24
  const step = slow ? 0.45 : 0.7
  const E = END
  // 累壞：每跑一段停下來喘一下
  const track = slow
    ? `0% { transform: translate(0px, ${TOP}px) scaleX(1); }
    49.99% { transform: translate(${E}px, ${TOP}px) scaleX(1); }
    50% { transform: translate(${TRACK}px, ${TOP}px) scaleX(-1); }
    99.99% { transform: translate(${W}px, ${TOP}px) scaleX(-1); }
    100% { transform: translate(0px, ${TOP}px) scaleX(1); }`
    : `0% { transform: translate(0px, ${TOP}px) scaleX(1); }
    16% { transform: translate(${E * 0.3}px, ${TOP}px) scaleX(1); }
    26% { transform: translate(${E * 0.3}px, ${TOP}px) scaleX(1); }
    49.99% { transform: translate(${E}px, ${TOP}px) scaleX(1); }
    50% { transform: translate(${TRACK}px, ${TOP}px) scaleX(-1); }
    66% { transform: translate(${TRACK - E * 0.3}px, ${TOP}px) scaleX(-1); }
    76% { transform: translate(${TRACK - E * 0.3}px, ${TOP}px) scaleX(-1); }
    99.99% { transform: translate(${W}px, ${TOP}px) scaleX(-1); }
    100% { transform: translate(0px, ${TOP}px) scaleX(1); }`
  const huff = slow
    ? ''
    : `<text class="huff" x="${W + 2}" y="6" font-family="sans-serif" font-size="9" fill="${INK}">呼…</text>`
  return svg(
    `
  .runner { animation: run ${lap}s linear infinite; }
  .bob { animation: bob ${step}s steps(2) infinite; }
  .a { animation: legA ${step}s steps(1) infinite; }
  .b { animation: legB ${step}s steps(1) infinite; }
  .drop { opacity: 0; animation: drip 1.4s ease-in infinite; }
  .huff { opacity: 0; animation: huff ${lap / 2}s steps(1) infinite; }
  @keyframes run { ${track} }
  @keyframes bob  { 0% { transform: translateY(0); } 100% { transform: translateY(${slow ? 1 : 2}px); } }
  @keyframes legA { 0% { opacity: 1; } 50% { opacity: 0; } }
  @keyframes legB { 0% { opacity: 0; } 50% { opacity: 1; } }
  @keyframes drip { 0% { opacity: 0; transform: translateY(0); } 20% { opacity: 1; } 100% { opacity: 0; transform: translateY(8px); } }
  @keyframes huff { 0%, 31% { opacity: 0; } 32%, 52% { opacity: 1; } 53% { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) {
    .runner, .bob, .a, .b, .drop, .huff { animation: none; }
    .runner { transform: translate(24px, ${TOP}px); }
    .b { opacity: 0; } .drop { opacity: 1; }
  }`,
    `<g class="runner"><g class="char" tabindex="0"><title>${slow ? '有點累了…' : '好累…'}</title>
    <rect x="-4" y="-${TOP}" width="${W + 8}" height="${CH}" fill="transparent"/>
    <g class="hop"><g class="react"><g class="bob">${bodyWith('half')}${hat}<g class="a">${legsA}</g><g class="b">${legsB}</g></g></g></g>
    ${sweat(W - 1, 0)}${slow ? '' : sweat(-2, 0.7)}${huff}${bang}
  </g></g>`,
  )
}

/** 慶祝：原地蹦跳、轉一圈、彩色紙片飄落，旁邊冒「完成！」 */
function dance(hat: string) {
  const X = 40
  const colors = ['#F5A524', '#2FB67C', '#7CC4E8', '#E07A8F', '#A78BFA', '#F4F4F4']
  let confetti = ''
  for (let i = 0; i < 18; i++) {
    const x = X - 16 + ((i * 37) % (W + 60))
    const dur = (1.1 + ((i * 7) % 9) / 10).toFixed(2)
    const delay = (-((i * 13) % 17) / 10).toFixed(2)
    confetti += `<rect class="cf" x="${x}" y="-4" width="2" height="${i % 3 === 0 ? 3 : 2}" fill="${colors[i % colors.length]}" style="animation-duration:${dur}s;animation-delay:${delay}s"/>`
  }
  return svg(
    `
  .jump { animation: jump .55s ease-in-out infinite; }
  .spin { transform-box: fill-box; transform-origin: 50% 50%; animation: spin2 2.2s ease-in-out infinite; }
  .a { animation: legA .28s steps(1) infinite; }
  .b { animation: legB .28s steps(1) infinite; }
  .cf { animation: fall linear infinite; }
  .yay { transform-box: fill-box; transform-origin: 0 100%; animation: pop 1.1s ease-out infinite alternate; }
  @keyframes jump { 0%, 100% { transform: translateY(0) scale(1.06, .94); } 35% { transform: translateY(-5px) scale(.96, 1.05); } 65% { transform: translateY(0) scale(1.03, .97); } }
  @keyframes spin2 { 0%, 60% { transform: rotate(0); } 85%, 100% { transform: rotate(360deg); } }
  @keyframes legA { 0% { opacity: 1; } 50% { opacity: 0; } }
  @keyframes legB { 0% { opacity: 0; } 50% { opacity: 1; } }
  @keyframes fall { 0% { transform: translateY(0) rotate(0); opacity: 1; } 100% { transform: translateY(${CH + 4}px) rotate(200deg); opacity: .2; } }
  @keyframes pop { from { transform: scale(.9); } to { transform: scale(1.1); } }
  @media (prefers-reduced-motion: reduce) { .jump, .spin, .a, .b, .cf, .yay { animation: none; } .b { opacity: 0; } }`,
    `${confetti}<g transform="translate(${X}, ${TOP})"><g class="char" tabindex="0"><title>完成了！</title>
    <rect x="-4" y="-${TOP}" width="${W + 40}" height="${CH}" fill="transparent"/>
    <g class="jump"><g class="spin">${bodyWith('happy')}${hat}<g class="a">${legsA}</g><g class="b">${legsB}</g></g></g>
    <text class="yay" x="${W + 6}" y="10" font-family="sans-serif" font-weight="bold" font-size="11" fill="${ORANGE}">完成！</text>
  </g></g>`,
  )
}

/** 出錯：停下來抖一下、眼睛睜大、冒「?!」 */
function oops(hat: string) {
  return svg(
    `
  .shake { animation: shake .12s linear 6; }
  .q { transform-box: fill-box; transform-origin: 0 100%; animation: pop .3s ease-out 1; }
  .drop { animation: drip 1.4s ease-in infinite; }
  @keyframes shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-1px); } 75% { transform: translateX(1px); } }
  @keyframes pop { from { transform: scale(.4); } to { transform: scale(1); } }
  @keyframes drip { 0% { opacity: 0; transform: translateY(0); } 20% { opacity: 1; } 100% { opacity: 0; transform: translateY(8px); } }
  @media (prefers-reduced-motion: reduce) { .shake, .q, .drop { animation: none; } }`,
    `<g transform="translate(${SIT_X}, ${TOP})"><g class="char" tabindex="0"><title>咦？出錯了</title>
    <rect x="-4" y="-${TOP}" width="${W + 30}" height="${CH}" fill="transparent"/>
    <g class="shake">${bodyWith('wide')}${hat}${legsA}</g>${sweat(W - 1, 0)}
    <text class="q" x="${W + 3}" y="9" font-family="sans-serif" font-weight="bold" font-size="11" fill="${INK}">?!</text>
  </g></g>`,
  )
}

/** 依狀態取得小像素人的 SVG 與說明文字 */
export function buddySource(mood: Mood, hat = ''): { source: string; alt: string } {
  switch (mood) {
    case 'idle':
      return { source: idleSource(hat), alt: '橘色像素小角色坐著打瞌睡' }
    case 'tired':
      return { source: runner(hat, 'tired'), alt: '橘色像素小角色跑得有點累，流著汗' }
    case 'exhausted':
      return { source: runner(hat, 'exhausted'), alt: '橘色像素小角色累壞了，走走停停喘著氣' }
    case 'dance':
      return { source: dance(hat), alt: '橘色像素小角色開心地跳舞慶祝完成' }
    case 'oops':
      return { source: oops(hat), alt: '橘色像素小角色嚇了一跳' }
    default:
      return { source: runSource(hat), alt: '橘色像素小角色正在跑來跑去' }
  }
}