// 이미지 파일 없이 캔버스로 그리는 질감
import * as T from 'three'

let seed = 5
export const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647
export const reseed = n => { seed = n }
const cache = {}
const shade = (hex, f) => '#' + new T.Color(hex).multiplyScalar(f).getHexString()

function make(name, size, draw) {
  return cache[name] ||= (() => {
    const c = document.createElement('canvas'); c.width = c.height = size
    const x = c.getContext('2d'); reseed(name.length * 991 + 7); draw(x, size)
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8
    return t
  })()
}
function grain(x, s, n, a) {
  for (let i = 0; i < n; i++) { x.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${rnd() * a})`; x.fillRect(rnd() * s, rnd() * s, 1 + rnd() * 2, 1 + rnd() * 2) }
}
function planks(x, s, rows, color, gap, vertical) {
  x.save()
  if (vertical) { x.translate(s, 0); x.rotate(Math.PI / 2) }
  const h = s / rows
  for (let r = 0; r < rows; r++) {
    const cut = rnd() * s
    for (const [a, b] of [[0, cut], [cut, s]]) {
      x.fillStyle = shade(color, 0.82 + rnd() * 0.3); x.fillRect(a, r * h, b - a, h)
      x.save(); x.beginPath(); x.rect(a, r * h, b - a, h); x.clip()
      for (let i = 0; i < 9; i++) { x.strokeStyle = `rgba(40,15,0,${0.05 + rnd() * 0.12})`; x.lineWidth = 1 + rnd() * 1.5; const y = r * h + rnd() * h; x.beginPath(); x.moveTo(a, y); x.bezierCurveTo(a + s / 4, y + rnd() * 8 - 4, a + s / 2, y + rnd() * 8 - 4, b, y); x.stroke() }
      x.restore()
      if (gap) { x.fillStyle = 'rgba(20,8,0,.55)'; x.fillRect(b - 1, r * h, 2, h) }
    }
    x.fillStyle = 'rgba(20,8,0,.55)'; x.fillRect(0, r * h, s, gap || 2); x.fillStyle = 'rgba(255,240,210,.14)'; x.fillRect(0, r * h + (gap || 2), s, 2)
  }
  x.restore()
}
export const tex = {
  label: text => make('label ' + text, 512, (x, s) => { x.fillStyle = '#16806a'; x.fillRect(0, 0, s, s); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.translate(s / 2, s / 2); x.scale(1, 3.4); x.font = '84px Jua, sans-serif'; x.fillText(text, 0, 4, s * 0.9) }),
  wood: () => make('wood', 512, (x, s) => planks(x, s, 6, '#c07a3f', 3)),
  darkwood: () => make('darkwood', 512, (x, s) => planks(x, s, 6, '#7b4527', 3)),
  grainy: () => make('grainy', 256, (x, s) => planks(x, s, 3, '#a9683a', 1)),
  board: () => make('board', 256, (x, s) => planks(x, s, 4, '#8a6a4c', 4, true)),
  siding: () => make('siding', 256, (x, s) => {
    for (let i = 0; i < 4; i++) { const g = x.createLinearGradient(0, i * 64, 0, i * 64 + 64); g.addColorStop(0, '#e9dfcc'); g.addColorStop(0.86, '#d6c9b2'); g.addColorStop(0.9, '#8f836f'); g.addColorStop(1, '#a89b85'); x.fillStyle = g; x.fillRect(0, i * 64, s, 64) }
    grain(x, s, 900, 0.05)
  }),
  brick: () => make('brick', 256, (x, s) => {
    x.fillStyle = '#8f8579'; x.fillRect(0, 0, s, s)
    for (let r = 0; r < 8; r++) for (let c = -1; c < 4; c++) { x.fillStyle = shade('#b4553f', 0.75 + rnd() * 0.45); x.fillRect(c * 64 + (r % 2) * 32 + 2, r * 32 + 2, 60, 28) }
    grain(x, s, 1500, 0.12)
  }),
  stone: () => make('stone', 256, (x, s) => {
    x.fillStyle = '#77736f'; x.fillRect(0, 0, s, s)
    for (let r = 0; r < 4; r++) for (let c = -1; c < 3; c++) { const v = shade('#c4bcae', 0.82 + rnd() * 0.28); x.fillStyle = v; x.beginPath(); x.roundRect(c * 128 + (r % 2) * 64 + 3, r * 64 + 3, 122, 58, 8); x.fill() }
    grain(x, s, 1800, 0.1)
  }),
  paper: () => make('paper', 256, (x, s) => {
    x.fillStyle = '#e8d3ae'; x.fillRect(0, 0, s, s)
    for (let i = 0; i < 8; i += 2) { x.fillStyle = '#dfc595'; x.fillRect(i * 32, 0, 32, s) }
    x.fillStyle = '#c98f63'
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const a = i * 64 + 48, b = j * 64 + (i % 2) * 32 + 16; for (let k = 0; k < 4; k++) { x.beginPath(); x.ellipse(a + Math.cos(k * 1.57) * 5, b + Math.sin(k * 1.57) * 5, 4, 4, 0, 0, 7); x.fill() } }
  }),
  damask: () => make('damask', 256, (x, s) => {
    x.fillStyle = '#7d2f3d'; x.fillRect(0, 0, s, s); x.fillStyle = '#92404c'
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (const o of [0, 64]) { const a = i * 128 + 32 + o, b = j * 128 + 32 + o; for (let k = 0; k < 6; k++) { x.save(); x.translate(a, b); x.rotate(k * Math.PI / 3); x.beginPath(); x.ellipse(0, -18, 8, 18, 0, 0, 7); x.fill(); x.restore() } }
  }),
  plaster: () => make('plaster', 256, (x, s) => { x.fillStyle = '#dfe7e4'; x.fillRect(0, 0, s, s); x.fillStyle = '#3f9d8f'; x.fillRect(0, 196, s, 60); grain(x, s, 1500, 0.05) }),
  tile: () => make('tile', 256, (x, s) => {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#e9ece6' : '#b9cfcc'; x.fillRect(i * 64, j * 64, 64, 64); x.strokeStyle = '#8fa3a0'; x.lineWidth = 2; x.strokeRect(i * 64, j * 64, 64, 64) }
    grain(x, s, 900, 0.05)
  }),
  marble: () => make('marble', 512, (x, s) => {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      x.save(); x.beginPath(); x.rect(i * 128, j * 128, 127, 127); x.clip(); x.fillStyle = (i + j) % 2 ? '#efe6d8' : '#57453d'; x.fillRect(i * 128, j * 128, 128, 128)
      for (let k = 0; k < 5; k++) { x.strokeStyle = `rgba(150,130,110,${0.1 + rnd() * 0.25})`; x.lineWidth = 1 + rnd() * 2; x.beginPath(); x.moveTo(i * 128 + rnd() * 128, j * 128); x.bezierCurveTo(i * 128 + rnd() * 128, j * 128 + 40, i * 128 + rnd() * 128, j * 128 + 80, i * 128 + rnd() * 128, j * 128 + 128); x.stroke() }
      x.restore()
    }
  }),
  roof: () => make('roof', 256, (x, s) => {
    x.fillStyle = '#4c2622'; x.fillRect(0, 0, s, s)
    for (let r = 0; r < 8; r++) for (let c = -1; c < 8; c++) { x.fillStyle = shade('#a5473c', 0.7 + rnd() * 0.45); x.beginPath(); x.roundRect(c * 32 + (r % 2) * 16 + 1, r * 32 - 6, 30, 36, [0, 0, 10, 10]); x.fill() }
  }),
  grass: () => make('grass', 512, (x, s) => {
    x.fillStyle = '#4c7d3a'; x.fillRect(0, 0, s, s)
    for (let i = 0; i < 9000; i++) { x.strokeStyle = shade(rnd() < 0.5 ? '#5f9444' : '#3d6b30', 0.8 + rnd() * 0.45); x.lineWidth = 1.2; const a = rnd() * s, b = rnd() * s; x.beginPath(); x.moveTo(a, b); x.lineTo(a + rnd() * 8 - 4, b - 4 - rnd() * 8); x.stroke() }
  }),
  asphalt: () => make('asphalt', 256, (x, s) => { x.fillStyle = '#4a4d55'; x.fillRect(0, 0, s, s); grain(x, s, 5000, 0.14) }),
  rug: () => make('rug', 256, (x, s) => {
    x.fillStyle = '#6e3038'; x.fillRect(0, 0, s, s)
    for (const [m, c] of [[14, '#b39a6c'], [20, '#2a3f49'], [40, '#b39a6c'], [45, '#6e3038']]) { x.fillStyle = c; x.fillRect(m, m, s - 2 * m, s - 2 * m) }
    x.fillStyle = '#b39a6c'; x.translate(s / 2, s / 2); for (let i = 0; i < 8; i++) { x.rotate(Math.PI / 4); x.beginPath(); x.ellipse(0, -18, 5, 14, 0, 0, 7); x.fill() }
    x.setTransform(1, 0, 0, 1, 0, 0); grain(x, s, 4000, 0.1)
  }),
  // 상품 포장 16종 (4×4칸)
  goods: () => make('goods', 512, (x, s) => {
    const kinds = [['감자칩', '#f2b705'], ['새우칩', '#e8613c'], ['쿠키', '#7a4a2b'], ['팝콘', '#c8323c'], ['매운면', '#c9252d'], ['우동', '#2f6fb0'], ['짜장', '#3b2a24'], ['컵면', '#e98a1f'], ['참치', '#2a5fa5'], ['카레', '#e3a81c'], ['시리얼', '#3f8f4f'], ['콩', '#8aa63a'], ['세제', '#3a7fd0'], ['샴푸', '#d77fb0'], ['휴지', '#e9edf0'], ['비누', '#63b8a8']], q = s / 4
    kinds.forEach(([name, color], i) => {
      const a = i % 4 * q, b = Math.floor(i / 4) * q, g = x.createLinearGradient(0, b, 0, b + q); g.addColorStop(0, shade(color, 1.12)); g.addColorStop(1, shade(color, 0.8))
      x.fillStyle = g; x.fillRect(a, b, q, q); x.fillStyle = 'rgba(255,255,255,.92)'; x.beginPath(); x.ellipse(a + q / 2, b + q * 0.36, q * 0.42, q * 0.2, 0, 0, 7); x.fill()
      x.fillStyle = i === 14 ? '#35597a' : shade(color, 0.75); x.font = '34px Jua, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, a + q / 2, b + q * 0.37, q * 0.72)
      x.fillStyle = 'rgba(255,255,255,.4)'; x.beginPath(); x.arc(a + q * 0.5, b + q * 0.76, q * 0.13, 0, 7); x.fill()
    })
  }),
  stripes: (p, r) => make('stripes ' + p + r, 256, (x, s) => { x.fillStyle = p; x.fillRect(0, 0, s, s); x.fillStyle = r; for (let i = 0; i < 4; i++) x.fillRect(i * 64, 0, 30, s); grain(x, s, 900, 0.04) }),
  bluepaper: () => tex.stripes('#8aa0b4', '#96acbf'), cream: () => tex.stripes('#d9cfba', '#d6cbb4'),
  walltile: () => make('walltile', 256, (x, s) => { x.fillStyle = '#c4cbc8'; x.fillRect(0, 0, s, s); for (let r = 0; r < 8; r++) for (let c = -1; c < 4; c++) { x.fillStyle = shade('#eef0ea', 0.94 + rnd() * 0.06); x.fillRect(c * 64 + r % 2 * 32 + 1, r * 32 + 1, 62, 30) } }),
  art: i => make('art' + 'x'.repeat(i), 128, (x, s) => {
    const p = [['#26445e', '#e9b44c', '#d9603b'], ['#dbe7c9', '#51803f', '#e8a0a8'], ['#352f44', '#b9b4c7', '#faf0e6']][i % 3]
    x.fillStyle = p[0]; x.fillRect(0, 0, s, s); x.fillStyle = p[1]; x.beginPath(); x.arc(84, 44, 22, 0, 7); x.fill(); x.fillStyle = p[2]; x.beginPath(); x.moveTo(0, 128); x.lineTo(44, 58); x.lineTo(76, 98); x.lineTo(98, 76); x.lineTo(128, 128); x.fill()
  }),
  sign: () => make('sign', 512, (x, s) => { x.fillStyle = '#12806f'; x.fillRect(0, 0, s, s); x.fillStyle = '#fff'; x.font = 'bold 300px Jua,"Malgun Gothic",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.scale(0.28, 1); x.fillText('24시 너굴마트', s / 2 / 0.28, s / 2) }),
  city: () => make('city', 128, (x, s) => { x.fillStyle = '#232c44'; x.fillRect(0, 0, s, s); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { x.fillStyle = rnd() < 0.6 ? '#ffd58a' : '#161c30'; x.fillRect(i * 64 + 18, j * 64 + 16, 28, 34) } }),
}
