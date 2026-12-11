import test from 'node:test'
import assert from 'node:assert/strict'
import { LEVELS } from '../src/levels.js'
import { createGame, step, findPath, player, stars, ITEMS, actionOf, smashAt, isGoal, sees, viewRange, messRate, topple } from '../src/sim.js'

const idle = { x: 0, z: 0, grab: false, dash: false, whistle: false, jump: false }
const DT = 1 / 60
const run = (g, s, input = idle) => { for (let t = 0; t < s && g.status === 'play'; t += DT) step(g, input, DT) }
const tap = (g, key) => step(g, { ...idle, [key]: true }, DT)
const put = (a, x, z, y = 0) => Object.assign(a, { x, z, y, vy: 0, air: false })
const calm = i => { const g = createGame(i); g.humans = []; return g }
const d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

LEVELS.forEach((l, i) => test(`AC1 ${l.name}: 모든 곳에 갈 수 있고 배치가 올바르다`, () => {
  const g = createGame(i), p = player(g)
  assert.ok(l.rows.every(r => r.length === g.w))
  const near = (to, human, from = p) => { const e = findPath(g, from, to, human).at(-1) || from; return Math.hypot(e.x - to.x, e.z - to.z) }
  for (const it of g.items) assert.ok(near(it) < 1.7, `물건 ${near(it)} ${JSON.stringify([it.type, it.x, it.z])}`)
  for (const q of g.props) assert.ok(near(q) < 1.7, `소품 ${q.type} ${q.x},${q.z}`)
  for (const s of g.spots) assert.ok(near(s) < 1.6, `장치 ${near(s)} ${s.kind} ${s.x},${s.z}`)
  g.humans.forEach((h, n) => { for (const [x, z] of h.route) assert.ok(near({ x, z }, true, h) < 0.8, `순찰 ${n}: ${x},${z} (${near({ x, z }, true, h)})`) })
  for (const t of g.things) for (const [x, z] of [[-1, -1], [1, 1], [-1, 1], [1, -1]].map(([a, b]) => [t.x + a * ((t.r % 2 ? t.d : t.w) / 2 - 0.06), t.z + b * ((t.r % 2 ? t.w : t.d) / 2 - 0.06)])) assert.ok(!'#WD'.includes(g.cells[Math.floor(z)]?.[Math.floor(x)] ?? '#'), `벽에 낀 가구 ${t.kind} ${t.x},${t.z}`)
  for (const q of l.goals) {
    const have = q.kind === 'steal' ? g.items.filter(x => isGoal(q, x.type)).length : g.props.filter(x => x.type === q.type).length
    assert.ok(have >= q.n, q.text)
  }
  assert.ok(l.time <= 420)
}))

test('훔칠 물건은 맨바닥이 아니라 가구나 벽에 있다 (바닥용 금고 제외)', () => {
  LEVELS.forEach((l, i) => { for (const it of createGame(i).items) if (it.type !== 'S') assert.ok(it.y > 0.1, `${l.name} ${it.type}`) })
})
test('AC2 음식을 쓰레기통에 넣으면 돈과 목표가 오른다', () => {
  const g = calm(0), it = g.items.find(i => i.type === 's' && i.inside == null)
  put(player(g), it.x, it.z, it.y); tap(g, 'grab'); assert.equal(it.state, 'held')
  put(player(g), g.dumpster.x + 1.3, g.dumpster.z); step(g, idle, DT)
  assert.equal(it.state, 'banked'); assert.equal(g.cash, ITEMS.s.value); assert.equal(g.counts.stealfood, 1)
})
test('AC3 금고는 동료가 와야 움직이고, 모자라면 들 수 없다', () => {
  const g = calm(1), it = g.items.find(i => i.type === 'S')
  put(player(g), it.x - 0.9, it.z); tap(g, 'grab')
  const x = player(g).x
  step(g, { ...idle, x: -1 }, DT); assert.equal(player(g).x, x)
  run(g, 25); run(g, 0.5, { ...idle, x: -1 }); assert.ok(player(g).x < x - 0.3)
  const q = calm(2), s = q.items.find(i => i.type === 'G')
  q.raccoons[2].caged = true; put(player(q), s.x, s.z + 1.2); tap(q, 'grab')
  assert.equal(s.state, 'free'); assert.ok(q.events.some(e => e.type === 'toast'))
})
test('AC4 잡히면 동료로 넘어가고 구출할 수 있다', () => {
  const g = createGame(0), h = g.humans[0]
  g.raccoons.slice(1).forEach((r, i) => put(r, 1.5, 4.5 + i))
  put(player(g), 12.5, 26.5); put(h, 14.5, 26.5); h.dir = -Math.PI / 2
  run(g, 4)
  assert.ok(g.raccoons[0].caged); assert.notEqual(g.ctrl, 0); assert.equal(g.status, 'play')
  g.humans = []; put(player(g), g.truck.x, g.truck.z - 1.3); run(g, 2)
  assert.ok(g.raccoons.every(r => !r.caged))
})
test('AC5 전원 잡힘과 시간 초과는 실패', () => {
  const a = calm(0); a.time = 0.01; run(a, 1); assert.equal(a.status, 'lose')
  const g = createGame(0), h = g.humans[0]
  g.raccoons[1].caged = g.raccoons[2].caged = true
  put(player(g), 12.5, 26.5); put(h, 14.5, 26.5); h.dir = -Math.PI / 2
  run(g, 4); assert.equal(g.status, 'lose')
})
test('AC6 덤불과 탁자 밑에서는 들키지 않는다', () => {
  const spots = g => { const t = g.things.find(x => x.kind === 'table'); return [[16.5, 28.5, 19], [t.x, t.z, t.x + 2.6]] }
  for (const n of [0, 1]) {
    const g = createGame(0), h = g.humans[0], [x, z, hx] = spots(g)[n]
    g.raccoons[1].caged = g.raccoons[2].caged = true
    put(player(g), x, z); put(h, hx, z)
    for (let i = 0; i < 60; i++) { h.dir = -Math.PI / 2; step(g, idle, DT) }
    assert.ok(player(g).hidden); assert.equal(h.suspicion, 0)
  }
})
test('AC7 던진 물건에 맞으면 기절한다', () => {
  const g = createGame(0), h = g.humans[0], it = g.items.find(i => i.type === 's')
  put(player(g), 10.5, 26.5); Object.assign(it, { x: 10.5, z: 26.5, y: 0, inside: null }); tap(g, 'grab')
  put(h, 12.5, 26.5); h.dir = Math.PI / 2; player(g).dir = Math.PI / 2
  tap(g, 'grab'); run(g, 0.5); assert.ok(h.stun > 0)
})
test('AC8 목표를 끝내고 탈출하면 승리', () => {
  const g = calm(0)
  g.counts = { stealfood: 5, stealt: 1, smashg: 3 }; put(player(g), g.dumpster.x + 1.3, g.dumpster.z)
  assert.equal(actionOf(g), 'escape'); tap(g, 'grab'); assert.equal(g.status, 'win'); assert.ok(stars(g) >= 1)
})
test('AC11 점프로 식탁에 올라가 음식을 잡는다. 바닥에서는 손이 닿지 않는다', () => {
  const g = calm(0), t = g.things.find(x => x.kind === 'table'), cake = g.items.find(i => i.type === 'k' && Math.abs(i.x - t.x) < 0.1)
  put(player(g), t.x, t.z + 1.2); step(g, idle, DT); assert.notEqual(actionOf(g), 'grab')
  tap(g, 'jump'); run(g, 0.9, { ...idle, z: -0.35 })
  assert.ok(Math.abs(player(g).y - 0.78) < 0.05, `높이 ${player(g).y}`); assert.equal(actionOf(g), 'grab'); tap(g, 'grab'); assert.equal(cake.state, 'held')
})
test('AC12 높은 책장은 점프 후 밀어서 기어오른다', () => {
  const g = calm(0), b = g.things.find(x => x.kind === 'bookshelf')
  put(player(g), b.x + 0.6, b.z); tap(g, 'jump'); run(g, 2, { ...idle, x: -0.6 })
  assert.ok(player(g).y > 2, `높이 ${player(g).y}`)
})
test('AC13 냉장고는 열어야 음식을 꺼낼 수 있다', () => {
  const g = calm(0), t = g.things.find(x => x.kind === 'fridge')
  put(player(g), t.x, t.z + 0.95); assert.equal(actionOf(g), 'open')
  tap(g, 'grab'); assert.ok(t.open); assert.equal(actionOf(g), 'grab')
})
test('AC14 닫힌 문은 길과 시야를 막고, 열면 지나간다', () => {
  const g = calm(0), door = g.doors['19,21']
  put(player(g), 19.5, 23); run(g, 1, { ...idle, z: -1 }); assert.ok(player(g).z > 22)
  assert.ok(!sees(g, { x: 19.5, z: 23 }, { x: 19.5, z: 19 })); assert.equal(actionOf(g), 'open'); tap(g, 'grab'); assert.ok(door.open)
  assert.ok(sees(g, { x: 19.5, z: 23 }, { x: 19.5, z: 19 })); run(g, 1, { ...idle, z: -1 }); assert.ok(player(g).z < 21)
})
test('AC15 불을 끄면 시야가 줄고, 구제업자가 다시 켠다', () => {
  const g = createGame(0), h = g.humans[0]
  put(h, 19.5, 17.5); const before = viewRange(g, h); put(player(g), 20.2, 15.6); player(g).safe = 999; g.raccoons.forEach(r => { r.safe = 999 })
  tap(g, 'grab'); assert.ok(g.dark); assert.ok(viewRange(g, h) < before)
  put(player(g), 2, 2); run(g, 40); assert.ok(!g.dark)
})
test('AC16 라디오를 켜면 구제업자가 소리 난 곳으로 간다', () => {
  const g = createGame(0), h = g.humans[0], s = g.spots.find(x => x.kind === 'radio')
  put(h, 12.5, 16.5); put(player(g), s.x, s.z, s.y); tap(g, 'grab')
  assert.equal(h.state, 'check'); assert.ok(d(h.goal, s) < 0.1)
})
test('트램펄린에서는 더 높이 튄다', () => {
  const g = calm(0), t = g.things.find(x => x.kind === 'trampoline'); let top = 0
  put(player(g), t.x, t.z, 1.2); for (let i = 0; i < 60; i++) { step(g, idle, DT); top = Math.max(top, i > 15 ? player(g).y : 0) }
  assert.ok(top > 1.8, top)
})
test('창문을 깨면 너구리만 지나갈 수 있다', () => {
  const g = calm(0); smashAt(g, 6.5, 0, 17.5, 0.6); assert.equal(g.cells[17][6], 'w')
  put(player(g), 5, 17.5); run(g, 1.5, { ...idle, x: 1 }); assert.ok(player(g).x > 7, player(g).x)
  assert.ok(findPath(g, { x: 5.5, z: 17.5 }, { x: 7.5, z: 17.5 }, true).length > 4)
})
test('울타리는 밀면 넘어간다', () => { const g = calm(0); put(player(g), 10.5, 27); run(g, 2, { ...idle, z: -1 }); assert.ok(player(g).z < 25) })
test('무작위 입력 30판을 돌려도 오류가 없고 아무도 벽에 끼지 않는다', () => {
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647
  for (let n = 0; n < 30; n++) {
    const g = createGame(n % 3); let inp = { ...idle }; g.time = 90
    for (let i = 0; i < 60 * 100 && g.status === 'play'; i++) {
      if (i % 40 === 0) inp = { x: rnd() * 2 - 1, z: rnd() * 2 - 1 }
      step(g, { ...inp, grab: rnd() < 0.02, dash: rnd() < 0.01, whistle: rnd() < 0.002, jump: rnd() < 0.02 }, DT)
      for (const r of g.raccoons) { assert.ok(Number.isFinite(r.x + r.y + r.z)); assert.ok(r.y > -0.01 && r.y < 3); if (!r.caged) assert.ok(!'#W'.includes(g.cells[Math.floor(r.z)][Math.floor(r.x)]), '벽에 낌') }
      g.events.length = 0
    }
    assert.notEqual(g.status, 'play')
  }
})
test('AC19 돌진하면 가구가 어질러지고 난장판 지수와 돈이 오른다', () => {
  const g = calm(0), b = g.things.find(x => x.kind === 'bookshelf'), p = player(g)
  put(p, b.x + 0.9, b.z); p.dir = -Math.PI / 2; tap(g, 'dash'); run(g, 0.4)
  assert.ok(b.messed); assert.equal(g.mess, 1); assert.equal(g.cash, 5); assert.ok(messRate(g) > 0)
  put(p, b.x + 0.9, b.z); p.dir = -Math.PI / 2; run(g, 1.5); tap(g, 'dash'); run(g, 0.4); assert.equal(g.mess, 1)
})
test('벽 너머의 가구는 어질러지지 않는다', () => {
  for (let i = 0; i < 3; i++) { const g = calm(i), p = player(g); for (const t of g.things) for (const a of [0, 1.57, 3.14, 4.71]) { const x = t.x + Math.sin(a) * 1.2, z = t.z + Math.cos(a) * 1.2; if (sees(g, { x, z }, t, 5, 5)) continue; put(p, x, z); p.dir = a + Math.PI; p.cool = 0; const was = t.messed; tap(g, 'dash'); assert.equal(t.messed, was, `${t.kind} ${t.x},${t.z}`) } }
})
test('전등 스위치는 벽 밖으로 나와 있다', () => { LEVELS.forEach((l, i) => { const g = calm(i), s = g.switch; assert.ok(!'#W'.includes(g.cells[Math.floor(s.z)][Math.floor(s.x)]), l.name) }) })
test('물건을 들고 닫힌 문을 밀면 열린다', () => {
  const g = calm(0), it = g.items.find(i => i.type === 's' && i.inside == null), p = player(g)
  put(p, it.x, it.z, it.y); tap(g, 'grab'); put(p, 10.5, 9); run(g, 1.5, { ...idle, z: -1 })
  assert.ok(p.z < 7, p.z); assert.equal(it.state, 'held')
})
test('AC23 의자에 돌진하면 엎어지고 부딪히는 상자도 바뀐다', () => {
  const g = calm(0), t = g.things.find(x => x.kind === 'chair'), p = player(g)
  put(p, t.x, t.z - 0.75); p.dir = 0; tap(g, 'dash'); run(g, 0.4); assert.ok(t.fall); assert.equal(t.boxes.length, 1); assert.ok(t.boxes[0].y1 < 0.6)
})
test('AC23 가구가 엎어지면 위에 있던 물건이 떨어지고 다시 잡을 수 있다', () => {
  const g = calm(0), t = g.things.find(x => x.kind === 'coffee'), on = g.items.filter(i => Math.abs(i.x - t.x) < 0.8 && Math.abs(i.z - t.z) < 0.5 && i.y > 0.3)
  assert.ok(on.length); assert.ok(topple(g, t, 0) ); run(g, 2)
  for (const it of on) { assert.equal(it.state, 'free'); assert.ok(Math.hypot(it.x - t.x, it.z - t.z) > 0.2) }
})
test('AC23 가구를 모두 엎어도 물건·쓰레기통·순찰로가 막히지 않고 벽에 박히지 않는다', () => {
  LEVELS.forEach((l, i) => {
    const g = createGame(i); let n = 0
    for (const t of g.things) if (topple(g, t, n * 1.57)) n++
    g.humans = []; run(g, 3); assert.ok(n > 5, n)
    console.log(l.name, '엎어진 가구', n)
    for (const t of g.things) for (const b of t.boxes) if (t.fall) for (const [x, z] of [[b.x0 + 0.1, b.z0 + 0.1], [b.x1 - 0.1, b.z1 - 0.1]]) assert.ok(!'#W'.includes(g.cells[Math.floor(z)][Math.floor(x)]), t.kind)
    for (const it of g.items) { const e = findPath(g, { x: l.start[0], z: l.start[1] }, it).at(-1); assert.ok(d(e, it) < 2.4, `${l.name} ${it.type} ${it.x},${it.z} ${d(e, it)}`) }
  })
})
