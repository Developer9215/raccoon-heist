// 화면과 무관한 게임 규칙. 높이(y)가 있는 공간에서 움직인다.
import { LEVELS } from './levels.js'
import { KINDS, MESS, TOPPLE, spin } from './things.js'

const food = (name, value, slow = 1) => ({ name, value, slow, need: 1, cat: 'food' })
export const ITEMS = {
  s: food('햄버거', 10), q: food('피자', 15), z: food('냉동 피자', 15), k: food('케이크', 20), a: food('과자', 10), w: food('포도주', 30), u: food('수박', 25, 0.85),
  j: { name: '보석', value: 60, slow: 1, need: 1 }, m: { name: '돈다발', value: 40, slow: 1, need: 1 }, l: { name: '노트북', value: 50, slow: 0.95, need: 1 }, o: { name: '그림', value: 80, slow: 0.85, need: 1 },
  t: { name: 'TV', value: 70, slow: 0.72, need: 1 }, C: { name: '금전등록기', value: 70, slow: 0.75, need: 1 },
  S: { name: '금고', value: 150, slow: 0.62, need: 2 }, G: { name: '황금상', value: 300, slow: 0.58, need: 3 },
}
export const HATS = [
  { id: 'none', name: '맨머리', desc: '능력 없음', cost: 0 },
  { id: 'ninja', name: '닌자 두건', desc: '들키는 속도가 느려져요', cost: 150 },
  { id: 'cap', name: '달리기 모자', desc: '더 빨리 달려요', cost: 300 },
  { id: 'helmet', name: '안전모', desc: '무거운 물건을 한 마리 적게 들어요', cost: 500 },
]
export const VIEW = { range: 5.5, half: 0.55 }
export const SILL = 0.75
export const HEAVY = 0.68
const R = 0.28, SPEED = 3.9, GRAV = 15, JUMP = 5.9, STEP = 0.24, BODY = 0.55, CLIMB = 2.9
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const emit = (g, type, data = {}) => g.events.push({ type, ...data })
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]

/* ── 준비 ── */
export function createGame(index, hat = 'none') {
  const level = LEVELS[index], cells = level.rows.map(r => [...r]), w = cells[0].length, h = cells.length
  const g = {
    index, level, hat, w, h, cells, items: [], props: [], raccoons: [], humans: [], things: [], spots: [], doors: {}, boxAt: Array.from({ length: w * h }, () => []),
    dumpster: { x: level.dumpster[0], z: level.dumpster[1] }, truck: { x: level.truck[0], z: level.truck[1] },
    time: level.time, cash: 0, counts: {}, ctrl: 0, mode: 'follow', rescue: 0, dark: false, darkFor: 0, mess: 0, messMax: 0, status: 'play', caughtEver: false, events: [],
  }
  const addItem = (type, x, y, z, rot = 0, inside = null) => g.items.push({ id: g.items.length, type, x, y, z, rot, inside, state: 'free', holder: null, vx: 0, vz: 0, vy: 0 })
  const addOn = (type, x, y, z, rot) => {
    if (ITEMS[type]) addItem(type, x, y, z, rot)
    else if (type === 'R') g.spots.push({ kind: 'radio', x, y, z, rot, wait: 0 })
    else g.props.push({ type, x, y, z, rot, broken: false })
  }
  for (const [kind, x, z, r = 0, opt = {}] of level.things) {
    const def = KINDS[kind](opt), rot = r * Math.PI / 2, t = { id: g.things.length, kind, x, z, r, rot, opt, w: def.w, d: def.d, top: def.top, open: false, holds: !!def.holds, messed: false, fall: null, boxes: [], tall: def.tall || Math.max(0, ...def.boxes.map(b => b[3])), fixed: (opt.on || []).some(o => o[0] === 'R') }
    g.things.push(t)
    if (kind in MESS) g.messMax++
    for (const [x0, x1, y0, y1, z0, z1] of def.boxes) { const [a, b] = spin(r, x0, z0), [c, d] = spin(r, x1, z1); addBox(g, { x0: x + Math.min(a, c), x1: x + Math.max(a, c), z0: z + Math.min(b, d), z1: z + Math.max(b, d), y0, y1, bounce: def.bounce, thing: t }) }
    for (const [type, lx = 0, lz = 0] of opt.on || []) {
      const [a, b] = spin(r, lx, lz)
      addOn(type, x + a, def.top, z + b, rot)
    }
    ;(opt.in || []).forEach((type, i) => { const [lx, y, lz] = def.holds[i], [a, b] = spin(r, lx, lz); addItem(type, x + a, y, z + b, rot, t.id) })
    if (def.holds) { const [a, b] = spin(r, 0, def.d / 2); g.spots.push({ kind: 'box', x: x + a, y: 0.3, z: z + b, thing: t.id }) }
  }
  for (const [type, x, y, z, r] of level.items) addItem(type, x, y, z, r * Math.PI / 2)
  for (const [type, x, z] of level.props) addOn(type, x, 0, z, 0)
  const [sx, sz, sr] = level.switch; g.switch = { kind: 'switch', x: sx, y: 0.5, z: sz, rot: sr * Math.PI / 2 }; g.spots.push(g.switch)
  addBox(g, { x0: g.dumpster.x - 0.78, x1: g.dumpster.x + 0.78, z0: g.dumpster.z - 0.6, z1: g.dumpster.z + 0.6, y0: 0, y1: 1.12 })
  addBox(g, { x0: g.truck.x - 1.35, x1: g.truck.x + 2, z0: g.truck.z - 0.65, z1: g.truck.z + 0.65, y0: 0, y1: 1.55 })
  cells.forEach((row, z) => row.forEach((c, x) => {
    if (c === 'F') addBox(g, { x0: x, x1: x + 1, z0: z + 0.4, z1: z + 0.6, y0: 0, y1: 0.72, auto: true })
    if (c === 'D') g.spots.push(g.doors[x + ',' + z] = { kind: 'door', x: x + 0.5, y: 0.4, z: z + 0.5, cx: x, cz: z, open: false })
  }))
  g.messMax += g.props.length
  buildNav(g)
  for (let i = 0; i < 3; i++) g.raccoons.push({ id: i, x: level.start[0] + i * 0.8, y: 0, z: level.start[1], vy: 0, ground: 0, air: false, dir: Math.PI, speed: 0, caged: false, safe: 0, dash: 0, cool: 0, hold: null, assist: null, attached: false, path: [], think: i * 0.1, hidden: false, stuck: 0 })
  level.humans.forEach(([x, z], i) => g.humans.push({ x, z, dir: Math.PI, state: 'patrol', route: level.routes[i], leg: 0, suspicion: 0, target: null, lost: 0, wait: 0, stun: 0, path: [], think: 0, goal: null, speed: 0, stuck: 0 }))
  return g
}
function addBox(g, b) {
  b.thing?.boxes.push(b)
  for (let z = Math.max(0, Math.floor(b.z0)); z <= Math.min(g.h - 1, Math.ceil(b.z1) - 1); z++) for (let x = Math.max(0, Math.floor(b.x0)); x <= Math.min(g.w - 1, Math.ceil(b.x1) - 1); x++) g.boxAt[z * g.w + x].push(b)
}
// 칸마다 너구리·사람이 지나갈 수 있는지 미리 계산한다
function buildNav(g) {
  g.navR = new Uint8Array(g.w * g.h); g.navH = new Uint8Array(g.w * g.h)
  for (let z = 0; z < g.h; z++) for (let x = 0; x < g.w; x++) {
    const i = z * g.w + x, c = g.cells[z][x], bs = g.boxAt[i].filter(b => b.x0 < x + 0.82 && b.x1 > x + 0.18 && b.z0 < z + 0.82 && b.z1 > z + 0.18)
    g.navR[i] = !'#W'.includes(c) && !bs.some(b => b.y0 < 0.5 && b.y1 > STEP && !b.auto)
    g.navH[i] = !'#WwF'.includes(c) && !bs.some(b => b.y0 < 1.6 && b.y1 > STEP)
  }
  // 두 칸 사이에 낀 가는 물건도 길을 막는다
  for (const [nav, high] of [[g.navR, 0.5], [g.navH, 1.6]]) for (let z = 0; z < g.h; z++) for (let x = 0; x < g.w; x++) for (const [dx, dz] of [[1, 0], [0, 1]]) {
    const i = z * g.w + x, j = (z + dz) * g.w + x + dx
    if (x + dx >= g.w || z + dz >= g.h || !nav[i] || !nav[j]) continue
    if ([...g.boxAt[i], ...g.boxAt[j]].some(b => !b.auto && b.y0 < high && b.y1 > STEP && b.x0 < x + 0.8 + dx && b.x1 > x + 0.2 && b.z0 < z + 0.8 + dz && b.z1 > z + 0.2)) nav[j] = 0
  }
}

/* ── 공간 ── */
export const cellAt = (g, x, z) => g.cells[Math.floor(z)]?.[Math.floor(x)] ?? '#'
export const doorShut = (g, x, z) => { const d = g.doors[Math.floor(x) + ',' + Math.floor(z)]; return !!d && !d.open }
const wallAt = (g, x, z) => { const c = cellAt(g, x, z); return c === '#' || c === 'W' || (c === 'D' && doorShut(g, x, z)) }
function eachBox(g, x, z, r, f) {
  for (let cz = Math.floor(z - r); cz <= Math.floor(z + r); cz++) for (let cx = Math.floor(x - r); cx <= Math.floor(x + r); cx++) for (const b of g.boxAt[cz * g.w + cx] || []) if (b.x0 < x + r && b.x1 > x - r && b.z0 < z + r && b.z1 > z - r && f(b)) return b
  return null
}
const walls = (g, x, z, r = R) => wallAt(g, x - r, z - r) || wallAt(g, x + r, z - r) || wallAt(g, x - r, z + r) || wallAt(g, x + r, z + r)
const bump = (g, x, y, z, r = R, body = BODY) => eachBox(g, x, z, r, b => y < b.y1 - STEP && y + body > b.y0)
// 발밑에서 가장 높은 면
export function floorAt(g, x, z, y, r = R) {
  let top = 0, box = null
  eachBox(g, x, z, r, b => { if (b.y1 <= y + STEP + 0.01 && b.y1 > top) { top = b.y1; box = b } })
  return { y: top, box }
}
// 벽과 닫힌 문만 따진 시야
export function clear(g, a, b) {
  const n = Math.ceil(dist(a, b) / 0.2)
  for (let i = 1; i < n; i++) { const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n, c = cellAt(g, x, z); if (c === '#' || (c === 'D' && doorShut(g, x, z))) return false }
  return true
}
// 가구에 가려지는 것까지 따진 시야
export function sees(g, a, b, ya = 1.5, yb = (b.y || 0) + 0.35) {
  const n = Math.ceil(dist(a, b) / 0.2)
  for (let i = 1; i < n; i++) {
    const k = i / n, x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k, y = ya + (yb - ya) * k, c = cellAt(g, x, z)
    if (c === '#' || (c === 'D' && doorShut(g, x, z)) || eachBox(g, x, z, 0.01, q => y > q.y0 && y < q.y1)) return false
  }
  return true
}
export const underCover = (g, r) => r.y < 0.15 && !!eachBox(g, r.x, r.z, 0.05, b => b.y0 > 0.5 && b.y0 < 1)

function shift(g, a, vx, vz, dt, ok) {
  const n = Math.max(1, Math.ceil(Math.hypot(vx, vz) * dt / 0.15))
  let hit = false
  for (let i = 0; i < n; i++) {
    const nx = a.x + vx * dt / n, nz = a.z + vz * dt / n
    if (ok(nx, a.z)) a.x = nx; else if (Math.abs(vx) > 0.3) hit = true
    if (ok(a.x, nz)) a.z = nz; else if (Math.abs(vz) > 0.3) hit = true
  }
  a.speed = Math.hypot(vx, vz)
  if (a.speed > 0.1) a.dir = Math.atan2(vx, vz)
  return hit
}
// 막힌 목표라면 닿을 수 있는 가장 가까운 칸까지 안내한다
export function findPath(g, from, to, human = false) {
  const { w, h } = g, nav = human ? g.navH : g.navR, sx = Math.floor(from.x), sz = Math.floor(from.z), tx = Math.floor(to.x), tz = Math.floor(to.z), s = sz * w + sx
  const prev = new Int32Array(w * h).fill(-1), queue = [s]
  let best = s, score = Math.hypot(from.x - to.x, from.z - to.z) + (clear(g, from, to) ? 0 : 4)
  prev[s] = s
  for (let q = 0; q < queue.length; q++) {
    const cur = queue[q], cx = cur % w, cz = (cur - cx) / w, d = Math.hypot(cx + 0.5 - to.x, cz + 0.5 - to.z)
    // 벽 너머의 칸은 가까워도 닿지 않으므로 뒤로 미룬다
    if (d < score) { const e = d < 4 && !clear(g, { x: cx + 0.5, z: cz + 0.5 }, to) ? d + 4 : d; if (e < score) { score = e; best = cur } }
    if (cx === tx && cz === tz) { best = cur; break }
    for (const [dx, dz] of DIRS) {
      const x = cx + dx, z = cz + dz, i = z * w + x
      if (x < 0 || z < 0 || x >= w || z >= h || prev[i] >= 0 || !nav[i]) continue
      if (dx && dz && (!nav[cz * w + x] || !nav[z * w + cx] || 'DwF'.includes(g.cells[cz][cx]) || 'DwF'.includes(g.cells[z][x]))) continue
      prev[i] = cur; queue.push(i)
    }
  }
  const path = []
  for (let k = best; k !== s; k = prev[k]) path.push({ x: k % w + 0.5, z: Math.floor(k / w) + 0.5 })
  return path.reverse()
}
function walk(g, a, goal, speed, dt, human = false) {
  a.think -= dt
  if (a.think <= 0) { a.path = findPath(g, a, goal, human); a.think = 0.4 }
  while (a.path.length && dist(a, a.path[0]) < 0.15) a.path.shift()
  let p = a.path[0]
  const nav = human ? g.navH : g.navR
  if (!p && nav[Math.floor(goal.z) * g.w + Math.floor(goal.x)] && dist(a, goal) < 1.5) p = goal
  const d = p ? dist(a, p) : 0
  if (d < 0.05) { a.speed = 0; return }
  // 닫힌 문은 열고 지나간다
  for (const q of Object.values(g.doors)) if (!q.open && dist(a, q) < 1.2 && a.path.slice(0, 3).some(c => Math.floor(c.x) === q.cx && Math.floor(c.z) === q.cz)) { q.open = true; emit(g, 'door', { x: q.x, z: q.z }) }
  const v = Math.min(speed, d / dt), bx = a.x, bz = a.z
  shift(g, a, (p.x - a.x) / d * v, (p.z - a.z) / d * v, dt, (x, z) => !walls(g, x, z) && (!human || !eachBox(g, x, z, 0.2, b => b.y0 < 1.6 && b.y1 > STEP)))
  // 어딘가에 걸리면 가장 가까운 칸 가운데로 살짝 옮긴다
  a.stuck = Math.hypot(a.x - bx, a.z - bz) < v * dt * 0.2 ? a.stuck + dt : 0
  if (a.stuck > 0.6) { a.x += (p.x - a.x) * Math.min(1, dt * 5); a.z += (p.z - a.z) * Math.min(1, dt * 5) }
}

/* ── 상태 묻기 ── */
const free = g => g.raccoons.filter(r => !r.caged)
export const player = g => g.raccoons[g.ctrl]
export const itemOf = (g, r) => r.hold == null ? null : g.items[r.hold]
export const needOf = (g, it) => Math.max(1, ITEMS[it.type].need - (g.hat === 'helmet' ? 1 : 0))
export const crewOn = (g, it) => 1 + g.raccoons.filter(r => r.assist === it.id && r.attached).length
export const isGoal = (q, type) => q.type === type || q.type === ITEMS[type]?.cat
export const progress = (g, q) => Math.min(q.n, g.counts[q.kind + q.type] || 0)
export const goalsDone = g => g.level.goals.every(q => progress(g, q) >= q.n)
const atDumpster = (g, p) => dist(p, g.dumpster) < 1.7
const locked = (g, it) => it.inside != null && !g.things[it.inside].open

function noise(g, p, radius) {
  for (const h of g.humans) if (h.state !== 'chase' && h.state !== 'gloat' && h.stun <= 0 && dist(h, p) < radius) { h.state = 'check'; h.goal = { x: p.x, z: p.z }; h.wait = 1.6; h.think = 0; h.busy = 8 }
}
function count(g, kind, type) {
  for (const k of [type, ITEMS[type]?.cat]) if (k) g.counts[kind + k] = (g.counts[kind + k] || 0) + 1
  if (goalsDone(g) && !g.ready) { g.ready = true; emit(g, 'ready') }
}
export function smashAt(g, x, y, z, radius) {
  let hit = false
  for (const p of g.props) if (!p.broken && dist(p, { x, z }) < radius && Math.abs(p.y - y) < 0.85) { p.broken = hit = true; g.mess++; count(g, 'smash', p.type); emit(g, 'smash', { x: p.x, y: p.y, z: p.z, kind: p.type }) }
  for (let cz = Math.floor(z - radius); cz <= z + radius; cz++) for (let cx = Math.floor(x - radius); cx <= x + radius; cx++) {
    if (g.cells[cz]?.[cx] !== 'W' || dist({ x: cx + 0.5, z: cz + 0.5 }, { x, z }) > radius) continue
    g.cells[cz][cx] = 'w'; hit = true
    addBox(g, { x0: cx, x1: cx + 1, z0: cz, z1: cz + 1, y0: 0, y1: SILL, auto: true }); g.navR[cz * g.w + cx] = 1
    count(g, 'smash', 'W'); emit(g, 'smash', { x: cx + 0.5, y: 1.2, z: cz + 0.5, kind: 'W', cx, cz })
  }
  if (hit) noise(g, { x, z }, 9)
  return hit
}
// 가구를 어지른다. 한 가구에 한 번씩, 돈이 조금 오르고 소리가 난다
const MESS_PAY = 5
function messUp(g, t, dir) {
  if (!t.messed) { t.messed = true; g.mess++; g.cash += MESS_PAY }
  noise(g, t, 5); emit(g, 'mess', { thing: t, dir, fell: false })
}
const half = t => t.r % 2 ? [t.d / 2, t.w / 2] : [t.w / 2, t.d / 2]
// 넘어지는 방향: 0 +z, 1 +x, 2 -z, 3 -x
const FALL = [[0, 1], [1, 0], [0, -1], [-1, 0]]
function flood(g, nav, x, z) {
  const seen = new Uint8Array(nav.length), queue = [Math.floor(z) * g.w + Math.floor(x)]
  seen[queue[0]] = 1
  for (let q = 0; q < queue.length; q++) for (const [dx, dz] of FALL) {
    const cx = queue[q] % g.w + dx, cz = Math.floor(queue[q] / g.w) + dz, i = cz * g.w + cx
    if (cx >= 0 && cz >= 0 && cx < g.w && cz < g.h && nav[i] && !seen[i]) { seen[i] = 1; queue.push(i) }
  }
  return seen
}
function dropBoxes(g, t) { for (const list of g.boxAt) for (let i = list.length; i--;) if (list[i].thing === t) list.splice(i, 1); t.boxes = [] }
// 가구를 엎는다. 벽·문·다른 가구에 막히거나 길이 끊기는 쪽으로는 넘어지지 않는다
export function topple(g, t, dir, depth = 0) {
  if (!TOPPLE.has(t.kind) || t.fall || t.fixed) return false
  const [hx, hz] = half(t), want = ([dx, dz]) => dx * Math.sin(dir) + dz * Math.cos(dir), wide = t.w > t.d * 1.2
  for (const d of FALL.filter((_, i) => !wide || i % 2 === t.r % 2).sort((a, b) => want(b) - want(a))) {
    const [dx, dz] = d, H = t.tall, f = dx ? { x0: dx > 0 ? t.x + hx : t.x - hx - H, z0: t.z - hz } : { x0: t.x - hx, z0: dz > 0 ? t.z + hz : t.z - hz - H }
    Object.assign(f, { x1: f.x0 + (dx ? H : hx * 2), z1: f.z0 + (dx ? hz * 2 : H), y0: 0, y1: 2 * (dx ? hx : hz), thing: t })
    if (fits(g, t, f, dir, depth) && settle(g, t, f)) { fallen(g, t, f, dx, dz); return true }
  }
  return false
}
function fits(g, t, f, dir, depth) {
  const cells = []
  for (let z = Math.floor(f.z0 + 0.08); z <= Math.floor(f.z1 - 0.08); z++) for (let x = Math.floor(f.x0 + 0.08); x <= Math.floor(f.x1 - 0.08); x++) { if ('#WwDF'.includes(cellAt(g, x, z))) return false; cells.push(z * g.w + x) }
  const inWay = () => cells.flatMap(i => g.boxAt[i]).filter(b => b.thing !== t && b.x0 < f.x1 - 0.1 && b.x1 > f.x0 + 0.1 && b.z0 < f.z1 - 0.1 && b.z1 > f.z0 + 0.1 && b.y1 > 0.1 && b.y0 < f.y1 - 0.06)
  // 앞에 다른 가구가 있으면 도미노처럼 함께 넘어뜨려 본다
  if (depth < 3) for (const b of inWay()) if (b.thing) topple(g, b.thing, dir, depth + 1)
  return !inWay().length
}
function settle(g, t, f) {
  const starts = [[g.level.start, 'navR'], ...g.level.routes.map(r => [r[0], 'navH'])], was = starts.map(([p, nav]) => flood(g, g[nav], ...p)), old = t.boxes
  dropBoxes(g, t); addBox(g, f); buildNav(g)
  if (starts.every(([p, nav], i) => { const now = flood(g, g[nav], ...p); let lost = 0; g[nav].forEach((v, k) => { if (v && was[i][k] && !now[k]) lost++ }); return lost < 2 })) return true
  dropBoxes(g, t); for (const b of old) addBox(g, b); buildNav(g)
  return false
}
// 위에 있던 물건은 굴러떨어지고 꽃병은 깨진다
function spillItems(g, t, dx, dz, over) {
  const [hx, hz] = half(t), on = p => Math.abs(p.x - t.x) < hx + 0.05 && Math.abs(p.z - t.z) < hz + 0.05 && Math.abs(p.y - t.top) < 0.2
  for (const it of g.items) if (it.state === 'free' && ITEMS[it.type].need === 1 && (it.inside === t.id || on(it))) {
    const v = 1.6 + it.id % 4 * 0.5, side = (it.id % 3 - 1) * 0.8
    Object.assign(it, { state: 'fly', inside: null, quiet: true, y: Math.max(it.y, over) + 0.1, vx: dx * v + dz * side, vz: dz * v + dx * side, vy: 2 + it.id % 3 * 0.4 })
  }
  for (const p of g.props) if (!p.broken && on(p)) { p.broken = true; g.mess++; count(g, 'smash', p.type); emit(g, 'smash', { x: p.x, y: p.y, z: p.z, kind: p.type }) }
}
function fallen(g, t, f, dx, dz) {
  t.fall = { dx, dz }; t.open = true
  g.spots = g.spots.filter(s => s.thing !== t.id)
  if (!t.messed) { t.messed = true; g.mess++; g.cash += MESS_PAY }
  spillItems(g, t, dx, dz, f.y1)
  const under = p => p.x > f.x0 - R && p.x < f.x1 + R && p.z > f.z0 - R && p.z < f.z1 + R
  for (const h of g.humans) if (h.stun <= 0 && under(h)) { h.stun = 4; h.state = 'patrol'; h.suspicion = 0; h.target = null; emit(g, 'stun', { x: h.x, z: h.z }) }
  const r = player(g)
  if (under(r) && r.y < f.y1) Object.assign(r, { y: f.y1, vy: 3, air: true, dash: 0 })
  noise(g, t, 7); emit(g, 'mess', { thing: t, dir: Math.atan2(dx, dz), fell: true })
}
function messAt(g, r) {
  const { y, dir } = r, x = r.x + Math.sin(dir) * 0.5, z = r.z + Math.cos(dir) * 0.5
  for (const t of g.things) {
    if (t.fall || !(t.kind in MESS) || y > t.tall + 0.3) continue
    const [hw, hd] = half(t)
    if (Math.hypot(Math.max(0, Math.abs(x - t.x) - hw), Math.max(0, Math.abs(z - t.z) - hd)) < 0.4 && clear(g, r, t) && !topple(g, t, dir) && !t.messed) { spillItems(g, t, -Math.sin(dir), -Math.cos(dir), 0); messUp(g, t, dir) }
  }
}
export const messRate = g => Math.round(g.mess / g.messMax * 100)
function release(g, r) {
  const it = itemOf(g, r)
  r.hold = null
  // 안고 있던 자리, 곧 앞쪽에 내려놓는다
  const fx = r.x + Math.sin(r.dir) * 0.45, fz = r.z + Math.cos(r.dir) * 0.45, ok = it && !walls(g, fx, fz, 0.15) && !bump(g, fx, r.y + 0.3, fz, 0.15, 0.2)
  if (it) Object.assign(it, { state: 'fly', holder: null, x: ok ? fx : r.x, z: ok ? fz : r.z, y: r.y + 0.3, vx: 0, vz: 0, vy: 0, quiet: true })
  for (const b of g.raccoons) if (it && b.assist === it.id) { b.assist = null; b.attached = false }
  return it
}
function take(g, r, it) { it.state = 'held'; it.holder = r.id; it.inside = null; r.hold = it.id; emit(g, 'grab') }
function bankItem(g, it) { it.state = 'banked'; g.cash += ITEMS[it.type].value; count(g, 'steal', it.type); emit(g, 'bank', { value: ITEMS[it.type].value, name: ITEMS[it.type].name, item: it.type, x: g.dumpster.x, z: g.dumpster.z }) }
const bank = (g, r) => bankItem(g, release(g, r))

/* ── 잡기 버튼 ── */
function nearItem(g, r) {
  let best = null, score = 9
  for (const it of g.items) {
    const dy = it.y - r.y, d = dist(it, r)
    if (it.state !== 'free' || locked(g, it) || d > 1.25 || dy > 0.72 || dy < -0.6 || !clear(g, r, it)) continue
    if (d < score) { score = d; best = it }
  }
  return best
}
function nearSpot(g, r) {
  let best = null, score = 1.4
  for (const s of g.spots) {
    if ((s.kind === 'box' && g.things[s.thing].open) || (s.kind === 'radio' && s.wait > 0) || Math.abs(s.y - r.y) > 1) continue
    const d = dist(s, r)
    if (d < score && (s.kind === 'door' || clear(g, r, s) || d < 0.7)) { score = d; best = s }
  }
  return best
}
export function actionOf(g) {
  const r = player(g), it = itemOf(g, r)
  if (it) return ITEMS[it.type].need > 1 ? 'drop' : 'throw'
  if (nearItem(g, r)) return 'grab'
  if (goalsDone(g) && atDumpster(g, r)) return 'escape'
  const s = nearSpot(g, r)
  return !s ? 'none' : s.kind === 'door' ? (s.open ? 'shut' : 'open') : s.kind === 'box' ? 'open' : s.kind === 'switch' ? (g.dark ? 'lighton' : 'lightoff') : 'radio'
}
function act(g) {
  const r = player(g), what = actionOf(g)
  if (what === 'grab') {
    const it = nearItem(g, r), need = needOf(g, it)
    if (free(g).length < need) return emit(g, 'toast', { text: '힘이 모자라요. 트럭에 갇힌 동료를 먼저 구하세요' })
    take(g, r, it)
    if (need > 1) {
      free(g).filter(b => b !== r).sort((a, b) => dist(a, it) - dist(b, it)).slice(0, need - 1).forEach(b => { release(g, b); b.assist = it.id; b.think = 0 })
      emit(g, 'toast', { text: `${need}마리가 필요해요. 동료가 오고 있어요` })
    }
  } else if (what === 'drop') release(g, r)
  else if (what === 'throw') {
    const it = release(g, r)
    Object.assign(it, { vx: Math.sin(r.dir) * 8, vz: Math.cos(r.dir) * 8, y: r.y + 0.7, vy: 2.6, quiet: false }); emit(g, 'throw')
  } else if (what === 'escape') { g.status = 'win'; emit(g, 'win') }
  else if (what !== 'none') {
    const s = nearSpot(g, r)
    if (s.kind === 'door') {
      if (s.open && [...free(g), ...g.humans].some(a => dist(a, s) < 0.8)) return
      s.open = !s.open; emit(g, 'door', { x: s.x, z: s.z })
    } else if (s.kind === 'box') {
      const t = g.things[s.thing]; t.open = true; emit(g, 'open', { x: s.x, z: s.z })
      if (!g.items.some(i => i.inside === t.id)) emit(g, 'toast', { text: '텅 비었어요' })
    } else if (s.kind === 'switch') { g.dark = !g.dark; g.darkFor = 0; emit(g, 'light') }
    else { s.wait = 12; noise(g, s, 16); emit(g, 'radio', { x: s.x, z: s.z }) }
  }
}

function capture(g, h, r) {
  release(g, r)
  Object.assign(r, { assist: null, attached: false, caged: true, hidden: false, speed: 0, x: g.truck.x, z: g.truck.z, y: 0, vy: 0, dash: 0 })
  g.caughtEver = true; h.state = 'gloat'; h.wait = 3.5; h.target = null; h.suspicion = 0
  for (const o of g.humans) if (o.target === r.id) { o.target = null; o.suspicion = 0; if (o.state === 'chase') { o.state = 'check'; o.goal = { x: o.x, z: o.z }; o.wait = 1; o.busy = 8 } }
  const left = free(g)
  if (!left.length) { g.status = 'lose'; g.reason = '모두 잡혔어요'; return emit(g, 'lose') }
  if (r.id === g.ctrl) {
    g.ctrl = left[0].id
    const p = player(g); p.assist = null; p.attached = false; p.vy = 0; p.safe = 2.5
    emit(g, 'caught', { mine: true })
  } else emit(g, 'caught', { mine: false })
  const held = itemOf(g, player(g))
  if (held && needOf(g, held) > left.length) release(g, player(g))
}

/* ── 조작하는 너구리 ── */
function stepPlayer(g, input, dt) {
  const r = player(g)
  if (input.grab) act(g)
  if (g.status !== 'play') return
  if (input.whistle) { g.mode = g.mode === 'follow' ? 'loot' : 'follow'; emit(g, 'whistle') }
  const it = itemOf(g, r), heavy = it && ITEMS[it.type].need > 1
  let m = Math.hypot(input.x, input.z), mx = input.x, mz = input.z
  if (m > 1) { mx /= m; mz /= m; m = 1 }
  if (input.dash && r.cool <= 0 && !it) { r.dash = 0.28; r.cool = 1.2; emit(g, 'dash') }
  if (input.jump) r.want2 = 0.15
  r.want2 = Math.max(0, (r.want2 || 0) - dt)
  if (r.want2 > 0 && !r.air && !heavy) { r.vy = JUMP * (it ? 0.94 : 1); r.air = true; r.want2 = 0; emit(g, 'jump') }
  let v = SPEED * (g.hat === 'cap' ? 1.14 : 1)
  if (it) v *= crewOn(g, it) >= needOf(g, it) ? ITEMS[it.type].slow : 0
  let vx = mx * v, vz = mz * v
  if (r.dash > 0) {
    r.dash -= dt
    const dx = Math.sin(r.dir), dz = Math.cos(r.dir)
    vx = dx * 8.5; vz = dz * 8.5
    smashAt(g, r.x + dx * 0.5, r.y, r.z + dz * 0.5, 0.95)
    messAt(g, r)
    for (const q of Object.values(g.doors)) if (!q.open && dist(r, q) < 1) { q.open = true; emit(g, 'slam', { x: q.x, z: q.z }); noise(g, q, 7) }
  }
  // 뛰어오를 때는 머리를 들어 탁자 밑으로 빨려 들어가지 않고 위로 올라간다
  const under = !!eachBox(g, r.x, r.z, R, b => b.y0 > r.y + 0.3), body = r.air && !under ? BODY + 0.35 : BODY
  let box = null
  const hit = shift(g, r, vx, vz, dt, (x, z) => { if (walls(g, x, z)) return false; const b = bump(g, x, r.y, z, R, body); if (b) box = b; return !b })
  // 두 손에 물건을 들었으면 몸으로 밀어 문을 연다
  if (it && m > 0.3) for (const q of Object.values(g.doors)) if (!q.open && dist({ x: r.x + mx * 0.5, z: r.z + mz * 0.5 }, q) < 0.75) { q.open = true; emit(g, 'door', { x: q.x, z: q.z }) }
  // 오르기: 공중에서 가구에 부딪히면 기어오른다. 울타리와 창턱은 그냥 밀어도 오른다
  r.climb = !!(hit && box && !heavy && box.y1 - r.y < 2.4 && !under && box.y0 < r.y + body && (r.air || box.auto))
  if (r.climb) { r.vy = CLIMB; r.air = true }
  // 위아래
  r.vy -= GRAV * dt * (r.climb ? 0 : 1)
  const ny = r.y + r.vy * dt
  if (r.vy > 0 && (ny > 2.3 || eachBox(g, r.x, r.z, R, b => b.y0 > r.y + 0.3 && ny + BODY > b.y0))) r.vy = 0
  else r.y = ny
  const floor = floorAt(g, r.x, r.z, Math.max(r.y, ny))
  r.ground = floor.y
  if (r.y <= floor.y && r.vy <= 0) {
    const fall = r.vy, t = floor.box?.thing
    if (t && fall < -2.5 && !t.messed && t.kind in MESS) messUp(g, t, r.dir)
    r.y = floor.y; r.vy = 0; r.air = false
    if (floor.box?.bounce && !heavy) { r.vy = 8; r.air = true; emit(g, 'bounce') } else if (fall < -5) emit(g, 'step')
  } else r.air = r.y > floor.y + 0.02
  if (itemOf(g, r) && atDumpster(g, r)) bank(g, r)

  if (g.raccoons.some(o => o.caged) && dist(r, g.truck) < 2.1) {
    g.rescue += dt / 1.8
    if (g.rescue >= 1) {
      g.rescue = 0
      const out = findPath(g, r, g.truck).at(-1) || { x: r.x, z: r.z }
      for (const o of g.raccoons) if (o.caged) Object.assign(o, { caged: false, safe: 3, x: out.x, z: out.z, y: 0, think: 0, path: [] })
      emit(g, 'rescue')
    }
  } else g.rescue = Math.max(0, g.rescue - dt)
}

/* ── 동료 ── */
function stepBuddy(g, r, dt) {
  // 울타리·창턱을 넘을 때의 높이
  let top = 0
  eachBox(g, r.x, r.z, R, b => { if (b.y0 < 0.1 && b.y1 < 1.3) top = Math.max(top, b.y1) })
  const boss = player(g)
  if (!r.attached) r.y += (top - r.y) * Math.min(1, dt * 12)
  r.ground = top; r.vy = 0; r.air = false
  if (r.assist != null) {
    const it = g.items[r.assist]
    if (it.state !== 'held' || boss.hold !== it.id) { r.assist = null; r.attached = false; return }
    if (r.attached || dist(r, boss) < 1.1) {
      r.attached = true
      // 물건을 둘러싸고 함께 든다: 둘이면 맞은편, 셋이면 양옆
      const cx = boss.x + Math.sin(boss.dir) * HEAVY, cz = boss.z + Math.cos(boss.dir) * HEAVY, mates = g.raccoons.filter(o => o.assist === it.id), n = mates.indexOf(r)
      const turns = mates.length > 1 ? [n ? -1.05 : 1.05, n ? -1.9 : 1.9, n ? -2.4 : 2.4] : [0, 1.2, -1.2, 2, -2]
      const spot = turns.map(a => ({ x: cx + Math.sin(boss.dir + a) * HEAVY, z: cz + Math.cos(boss.dir + a) * HEAVY })).find(p => !walls(g, p.x, p.z)) || { x: boss.x - Math.sin(boss.dir) * 0.5, z: boss.z - Math.cos(boss.dir) * 0.5 }
      const k = Math.min(1, dt * 12)
      r.x += (spot.x - r.x) * k; r.z += (spot.z - r.z) * k; r.y = boss.y; r.dir = Math.atan2(cx - r.x, cz - r.z); r.speed = boss.speed
    } else walk(g, r, boss, SPEED, dt)
    return
  }
  const threat = g.humans.filter(h => h.stun <= 0 && dist(h, r) < 3.8 && clear(g, h, r)).sort((a, b) => dist(a, r) - dist(b, r))[0]
  if (threat) {
    if (r.think <= 0) {
      let best = null, score = -1
      for (let a = 0; a < 8; a++) for (const d of [2, 4]) {
        const p = { x: r.x + Math.sin(a * Math.PI / 4) * d, z: r.z + Math.cos(a * Math.PI / 4) * d }
        if (!g.navR[Math.floor(p.z) * g.w + Math.floor(p.x)] || p.x < 0 || p.x >= g.w) continue
        if (findPath(g, r, p).length <= 7 && dist(p, threat) > score) { score = dist(p, threat); best = p }
      }
      r.flee = best
    }
    if (r.flee) return walk(g, r, r.flee, SPEED * 0.95, dt)
  }
  const it = itemOf(g, r)
  if (it) {
    walk(g, r, g.dumpster, SPEED * 0.85 * ITEMS[it.type].slow, dt)
    if (atDumpster(g, r)) bank(g, r)
    return
  }
  if (g.mode === 'loot') {
    const claimed = new Set(g.raccoons.filter(o => o !== r).map(o => o.want))
    const target = g.items.filter(i => i.state === 'free' && !locked(g, i) && ITEMS[i.type].need === 1 && !claimed.has(i.id)).sort((a, b) => dist(a, r) - dist(b, r))[0]
    r.want = target?.id
    if (target) {
      if (dist(r, target) < 1.6 && clear(g, r, target)) { take(g, r, target); r.y = Math.min(target.y, 0.8); r.want = null; r.think = 0 } else walk(g, r, target, SPEED * 0.85, dt)
      return
    }
  }
  r.want = null
  if (dist(r, boss) > 1.4 + r.id * 0.25) walk(g, r, boss, SPEED * 0.98, dt)
  else r.speed = 0
}

/* ── 구제업자 ── */
function inCone(h, r, range, half) {
  const d = dist(h, r)
  if (d > range) return false
  if (d < 1) return true
  const a = Math.atan2(r.x - h.x, r.z - h.z) - h.dir
  return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < half
}
export const viewRange = (g, h) => VIEW.range * (g.dark && ',D'.includes(cellAt(g, h.x, h.z)) ? 0.5 : 1)
function stepHuman(g, h, dt) {
  if (h.stun > 0) { h.stun -= dt; h.speed = 0; return }
  if (h.state === 'gloat') { h.speed = 0; h.wait -= dt; if (h.wait <= 0) { h.state = 'patrol'; h.think = 0 } return }
  const chasing = h.state === 'chase', range = viewRange(g, h)
  let seen = null
  for (const r of free(g)) {
    if (r.safe > 0 || !inCone(h, r, range, chasing ? 1.3 : VIEW.half) || !sees(g, h, r)) continue
    if (r.hidden && !(chasing && h.target === r.id && dist(h, r) < 2.2)) continue
    if (!seen || dist(h, r) < dist(h, seen)) seen = r
  }
  if (chasing) {
    const t = g.raccoons[h.target], visible = t && !t.caged && seen === t
    h.lost = visible ? 0 : h.lost + dt
    if (!t || t.caged || h.lost > 2.2) { h.state = 'check'; h.goal = { x: h.goal?.x ?? h.x, z: h.goal?.z ?? h.z }; h.wait = 1.6; h.busy = 8; h.suspicion = 0; h.target = null; return }
    if (h.lost < 0.8) h.goal = { x: t.x, z: t.z }
    if (dist(h, t) < (t.y > 0.3 && !t.air ? 1.35 : 0.85) && t.y < 1.9 && t.safe <= 0 && !(t.hidden && h.lost > 0.3) && clear(g, h, t)) return capture(g, h, t)
    return walk(g, h, h.goal, 3, dt, true)
  }
  if (seen) h.suspicion += dt * (1.9 - dist(h, seen) / VIEW.range) * (g.hat === 'ninja' ? 0.75 : 1.25)
  else h.suspicion = Math.max(0, h.suspicion - dt * 0.5)
  if (seen && h.suspicion >= 1) { h.state = 'chase'; h.target = seen.id; h.lost = 0; h.goal = { x: seen.x, z: seen.z }; h.think = 0; return emit(g, 'alert') }
  if (seen) { h.speed = 0; h.dir = Math.atan2(seen.x - h.x, seen.z - h.z); return }
  if (g.dark && dist(h, g.switch) < 1.4) { g.dark = false; emit(g, 'light') }
  if (h.state === 'check') {
    walk(g, h, h.goal, 2.3, dt, true)
    h.busy = (h.busy ?? 8) - dt
    if (dist(h, h.goal) < 0.9 || h.speed === 0 || h.busy <= 0) { h.speed = 0; h.wait -= dt; h.dir += dt * 2.2; if (h.wait <= 0 || h.busy < -3) { h.state = 'patrol'; h.think = 0 } }
    return
  }
  const [gx, gz] = h.route[h.leg % h.route.length], goal = { x: gx, z: gz }
  walk(g, h, goal, 1.5, dt, true)
  h.legFor = (h.legFor || 0) + dt
  if (dist(h, goal) < 0.5 || h.legFor > 25) { h.leg++; h.think = 0; h.legFor = 0 }
}

function stepItems(g, dt) {
  for (const it of g.items) {
    if (it.state === 'held') {
      const r = g.raccoons[it.holder]
      it.lifted = crewOn(g, it) >= needOf(g, it); it.x = r.x; it.z = r.z; it.y = r.y
    } else if (it.state === 'fly') {
      const nx = it.x + it.vx * dt, nz = it.z + it.vz * dt
      it.vy -= 9 * dt
      for (const h of g.humans) if (!it.quiet && h.stun <= 0 && dist(h, { x: nx, z: nz }) < 0.75 && it.y < 1.9) { h.stun = 3; h.state = 'patrol'; h.suspicion = 0; h.target = null; it.vx *= -0.2; it.vz *= -0.2; emit(g, 'stun', { x: h.x, z: h.z }) }
      if (!it.quiet) smashAt(g, nx, it.y, nz, 0.8)
      if (dist({ x: nx, z: nz }, g.dumpster) < 1) { bankItem(g, it); continue }
      if (!walls(g, nx, nz, 0.15) && !eachBox(g, nx, nz, 0.1, b => it.y < b.y1 - 0.05 && it.y + 0.2 > b.y0)) { it.x = nx; it.z = nz } else it.vx = it.vz = 0
      const floor = floorAt(g, it.x, it.z, it.y, 0.1).y
      it.y += it.vy * dt
      if (it.y <= floor) { it.y = floor; it.state = 'free'; if (!it.quiet) { noise(g, it, 4.5); emit(g, 'land') } }
    }
  }
}

export function step(g, input, dt) {
  if (g.status !== 'play') return
  g.time -= dt
  for (const r of g.raccoons) { r.safe = Math.max(0, r.safe - dt); r.cool = Math.max(0, r.cool - dt) }
  for (const s of g.spots) if (s.wait > 0) s.wait -= dt
  if (g.dark) {
    g.darkFor += dt
    if (g.darkFor > 6) { const h = g.humans.filter(o => o.state === 'patrol' && o.stun <= 0).sort((a, b) => dist(a, g.switch) - dist(b, g.switch))[0]; if (h) { h.state = 'check'; h.goal = { x: g.switch.x, z: g.switch.z }; h.wait = 0.5; h.busy = 30; h.think = 0; g.darkFor = -20 } }
  }
  stepPlayer(g, input, dt)
  for (const r of g.raccoons) if (r.id !== g.ctrl && !r.caged) stepBuddy(g, r, dt)
  for (const r of g.raccoons) r.hidden = !r.caged && r.hold == null && ((cellAt(g, r.x, r.z) === 'b' && r.y < 0.3) || underCover(g, r))
  for (const h of g.humans) if (g.status === 'play') stepHuman(g, h, dt)
  stepItems(g, dt)
  if (g.status === 'play' && g.time <= 0) { g.time = 0; g.status = 'lose'; g.reason = '해가 떠 버렸어요'; emit(g, 'lose') }
}
export const starCash = g => Math.ceil(g.items.reduce((s, i) => s + ITEMS[i.type].value, 0) * 0.06) * 10
export const starChecks = g => [['목표를 모두 끝내고 탈출', g.status === 'win'], ['한 번도 안 잡히기', g.status === 'win' && !g.caughtEver], [`${starCash(g)}원 이상 벌기`, g.status === 'win' && g.cash >= starCash(g)]]
export const stars = g => starChecks(g).filter(c => c[1]).length
