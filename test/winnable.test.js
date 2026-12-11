// 숨지는 않고 쫓길 때만 달아나는 단순한 봇이 구제업자가 있는 상태로 미션을 깰 수 있는지 확인한다.
import test from 'node:test'
import assert from 'node:assert/strict'
import { LEVELS } from '../src/levels.js'
import { createGame, step, findPath, player, itemOf, progress, goalsDone, actionOf, isGoal } from '../src/sim.js'

const d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
function playBot(level, seed, peaceful) {
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const g = createGame(level); if (peaceful) g.humans = []
  const wait = rnd() * 6
  let caught = 0, next = 0, path = [], plan = 0, aim = null, since = 0
  for (let t = 0; g.status === 'play' && t < 400; t += 1 / 60) {
    const r = player(g), held = itemOf(g, r), inp = { x: 0, z: 0, grab: false, dash: false, whistle: false, jump: false }, what = actionOf(g)
    let to = null, act = null
    if (t < wait) to = null
    else if (held) to = g.dumpster
    else if (g.raccoons.some(o => o.caged)) to = g.truck
    else if (goalsDone(g)) { to = g.dumpster; act = 'escape' }
    else {
      const q = g.level.goals.find(x => progress(g, x) < x.n)
      const pool = q.kind === 'steal' ? g.items.filter(i => isGoal(q, i.type) && i.state === 'free') : g.props.filter(p => p.type === q.type && !p.broken)
      if (!pool.includes(aim)) { aim = pool.sort((a, b) => findPath(g, r, a, true).length - findPath(g, r, b, true).length)[0]; since = t }
      if (t - since > 25) { aim = pool[Math.floor(rnd() * pool.length)]; since = t }
      to = aim; act = q.kind
    }
    const foe = g.humans.find(h => h.state === 'chase' && h.target === r.id && d(h, r) < 5)
    if (foe) {
      if (held && d(foe, r) < 2.2 && t > next) { r.dir = Math.atan2(foe.x - r.x, foe.z - r.z); inp.grab = true; next = t + 0.4 }
      let score = -1
      for (let a = 0; a < 8; a++) { const p = { x: r.x + Math.sin(a * 0.785) * 4, z: r.z + Math.cos(a * 0.785) * 4 }, e = findPath(g, r, p).at(-1); if (e && d(e, foe) > score) { score = d(e, foe); to = e } }
      act = null; if (t > plan) plan = 0
    }
    if (to) {
      if (t > plan) { path = findPath(g, r, to, true); plan = t + 0.3 }
      while (path.length && d(path[0], r) < 0.2) path.shift()
      const p = path[0] || to, l = d(p, r)
      if (l > 0.12) { inp.x = (p.x - r.x) / l; inp.z = (p.z - r.z) / l }
      if (to === g.truck && d(r, to) < 1.8) inp.x = inp.z = 0
      if (!path.length && act && !r.air && rnd() < 0.06) inp.jump = true
      if (t > next) {
        if (what === 'escape' || (act === 'steal' && what === 'grab' && d(r, to) < 1.5) || what === 'open') { inp.grab = true; next = t + 0.4 }
        if (act === 'smash' && d(r, to) < 1.3 && Math.abs(to.y - r.y) < 0.8) { r.dir = Math.atan2(to.x - r.x, to.z - r.z); inp.dash = true; next = t + 0.4 }
      }
    }
    step(g, inp, 1 / 60)
    caught += g.events.splice(0).filter(e => e.type === 'caught').length
  }
  return { win: g.status === 'win', left: Math.round(g.time), caught, counts: g.counts, reason: g.reason }
}
LEVELS.forEach((l, i) => test(`${l.name}: 깰 수 있다`, () => {
  const calm = Array.from({ length: 3 }, (_, n) => playBot(i, 5 + n * 31, true))
  console.log(`${l.name}: 구제업자 없이 남은 시간 ${calm.map(r => r.win ? r.left + '초' : '실패 ' + JSON.stringify(r.counts))}`)
  const runs = Array.from({ length: 10 }, (_, n) => playBot(i, 11 + n * 97)), wins = runs.filter(r => r.win)
  console.log(`${l.name}: 구제업자 있을 때 승리 ${wins.length}/10, 잡힘 평균 ${runs.reduce((s, r) => s + r.caught, 0) / 10}, ${runs.filter(r => !r.win).map(r => r.reason + r.left).join(' ')}`)
  assert.ok(calm.every(r => r.win), '구제업자가 없으면 항상 깰 수 있어야 한다')
}))
