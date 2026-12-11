import './style.css'
import { LEVELS } from './levels.js'
import { HATS, createGame, step, player, actionOf, progress, itemOf, needOf, crewOn, stars, starChecks, isGoal, messRate, clear, ITEMS } from './sim.js'
import { View } from './render.js'
import { music, play, unlock, setMuted } from './audio.js'

const $ = id => document.getElementById(id)
const KEY = 'raccoon-heist-v1'
const save = { cash: 0, stars: [0, 0, 0], owned: ['none'], hat: 'none', muted: false }
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')) } catch { /* 저장소가 막힌 환경에서는 저장 없이 진행 */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)) } catch { /* 위와 같음 */ } }

let view
try { view = new View($('view')) } catch (err) {
  $('title').innerHTML = '<h1>야밤 너구리단</h1><p>이 기기에서는 3D 화면을 열 수 없어요. 다른 브라우저로 열어 주세요.</p>'
  throw err
}
let g, playing = false, ui = {}, toastEnd = 0, last = performance.now(), endAt = 0, touch = null, look = null
const input = { x: 0, z: 0, grab: false, dash: false, whistle: false, jump: false }
const keys = new Set()
const stick = $('stick')

/* 메뉴 */
const VERB = { steal: '훔치기', smash: '부수기' }
const starRow = n => `<span class="st" role="img" aria-label="별 ${n}개">${[0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`
function show(id) {
  for (const s of document.querySelectorAll('#menu section')) s.hidden = s.id !== id
  $('menu').hidden = !id; $('menu').classList.toggle('shade', !!id && id !== 'title'); $('menu').scrollTop = 0
  $('hud').hidden = !!id
  playing = !id
  if (!playing) stopInput()
}
function home() {
  g = createGame(0, save.hat)
  g.raccoons.forEach((r, i) => { r.x = 18.9 + i * 0.72; r.z = [23.75, 24.2, 23.7][i]; r.dir = [0.35, 0.1, -0.3][i] }); g.ctrl = 1
  Object.assign(g.humans[0], { x: 20, z: 20.2, dir: 0.1 })
  g.doors['19,21'].open = true
  view.load(g)
  $('levels').innerHTML = LEVELS.map((l, i) => {
    const locked = i > 0 && !save.stars[i - 1]
    return `<button class="level" data-i="${i}" ${locked ? 'disabled' : ''}><span><b>${l.name}</b>${locked ? '앞 미션을 깨면 열려요' : l.goals.map(q => `${q.text} ${q.n}`).join(' · ')}</span>${starRow(save.stars[i])}</button>`
  }).join('')
  show('title')
}
// 시작 전에 무엇을 해야 깨지는지 먼저 보여 준다
function start(i) {
  g = createGame(i, save.hat); view.load(g); ui = {}
  const l = g.level, food = Object.values(ITEMS).filter(x => x.cat === 'food').map(x => x.name).join(', ')
  $('briefName').textContent = l.name
  $('briefGoals').innerHTML = l.goals.map(q => `<li><b>${q.text} ${q.n}개 ${VERB[q.kind]}</b><span>${q.where}${q.tip ? '. ' + q.tip : ''}${q.type === 'food' ? `<br>${food}` : ''}</span></li>`).join('')
  $('briefStars').innerHTML = starChecks(g).map(c => `<li>${c[0]}</li>`).join('')
  $('briefTime').textContent = `제한시간 ${l.time / 60 | 0}분${l.time % 60 ? ' ' + l.time % 60 + '초' : ''}`
  show('brief')
}
function hats() {
  $('wallet').textContent = `가진 돈 ${save.cash}원`
  $('hatList').innerHTML = HATS.map(h => `<button class="hat ${save.hat === h.id ? 'on' : ''}" data-id="${h.id}"><span><b>${h.name}</b>${h.desc}</span><em>${save.hat === h.id ? '쓰는 중' : save.owned.includes(h.id) ? '쓰기' : h.cost + '원'}</em></button>`).join('')
  show('hats')
}
function finish() {
  const win = g.status === 'win', n = stars(g), i = g.index
  if (win) { save.stars[i] = Math.max(save.stars[i], n); save.cash += g.cash; store() }
  $('resTitle').textContent = win ? '탈출 성공!' : '작전 실패'
  $('stars').innerHTML = starRow(n)
  $('resList').innerHTML = (win ? starChecks(g) : [...g.level.goals.map(q => [`${q.text} ${VERB[q.kind]} ${progress(g, q)}/${q.n}`, progress(g, q) >= q.n]), ['쓰레기통에서 탈출', false]]).map(c => `<li class="${c[1] ? 'done' : ''}">${c[0]}</li>`).join('')
  $('resText').textContent = win ? `${g.cash}원을 벌었어요` : g.reason
  const rate = messRate(g), rank = [[60, '동네의 전설'], [35, '제대로 난장판'], [15, '꽤 어질렀어요'], [0, '너무 얌전했어요']].find(x => rate >= x[0])[1]
  $('resMess').textContent = `난장판 ${rate}%, ${rank}`
  $('next').hidden = !win || i === LEVELS.length - 1
  show('result')
}
function mute() { setMuted(save.muted); $('mute').textContent = save.muted ? '소리 꺼짐' : '소리 켜짐' }
/* 전체 화면. 아이폰처럼 지원하지 않는 브라우저에서는 홈 화면에 추가하는 방법을 알려 준다 */
const root = document.documentElement
const enter = root.requestFullscreen || root.webkitRequestFullscreen, leave = document.exitFullscreen || document.webkitExitFullscreen
const canFull = !!enter && !!(document.fullscreenEnabled ?? document.webkitFullscreenEnabled)
const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement)
const installed = navigator.standalone || (matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches && !isFull())
function full() {
  $('full').hidden = !!installed; $('fullPaused').hidden = !!installed || !canFull
  for (const b of document.querySelectorAll('.full')) b.textContent = isFull() ? '전체 화면 끄기' : '전체 화면'
}
async function toggleFull(b) {
  if (!canFull) { show('fullHelp'); return }
  try { await (isFull() ? leave.call(document) : enter.call(root, { navigationUI: 'hide' })) } catch { b.textContent = '전체 화면을 열 수 없어요' }
}
for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, full)
document.addEventListener('click', e => {
  const b = e.target.closest('button')
  if (!b) return
  unlock()
  if (b.classList.contains('level')) start(+b.dataset.i)
  else if (b.classList.contains('hat')) {
    const h = HATS.find(x => x.id === b.dataset.id)
    if (!save.owned.includes(h.id)) {
      if (save.cash < h.cost) { $('wallet').textContent = `${h.cost - save.cash}원이 모자라요`; return }
      save.cash -= h.cost; save.owned.push(h.id); play('bank')
    }
    save.hat = h.id; store(); hats()
  } else if (b.classList.contains('back')) home()
  else if (b.classList.contains('retry')) start(g.index)
  else if (b.id === 'next') start(g.index + 1)
  else if (b.id === 'resume' || b.id === 'go') show(null)
  else if (b.id === 'pause') show('paused')
  else if (b.classList.contains('full')) toggleFull(b)
  else if (b.id === 'toHats') hats()
  else if (b.id === 'toHelp') show('help')
  else if (b.id === 'mute') { save.muted = !save.muted; store(); mute() }
})
document.addEventListener('visibilitychange', () => { if (document.hidden && playing && g.status === 'play') show('paused') })

/* 터치 조작 */
function stopLook() { look = null }
function stopStick() { touch = null; stick.style.display = 'none'; input.x = input.z = 0 }
function stopInput() { stopStick(); stopLook(); input.grab = input.dash = input.whistle = input.jump = false; keys.clear() }
addEventListener('pointerdown', e => {
  unlock()
  if (!playing || e.target.closest('button')) return
  // 왼쪽은 이동, 오른쪽은 시점. 마우스는 어디서나 시점
  if (touch || e.pointerType === 'mouse' || e.clientX > innerWidth * 0.48) { look ||= { id: e.pointerId, x: e.clientX, y: e.clientY }; return }
  touch = { id: e.pointerId, x: e.clientX, y: e.clientY }
  Object.assign(stick.style, { display: 'block', left: e.clientX + 'px', top: e.clientY + 'px' }); stick.firstChild.style.transform = ''
})
addEventListener('pointermove', e => {
  if (look && e.pointerId === look.id) { view.turn((e.clientX - look.x) * 0.0065, (e.clientY - look.y) * 0.0045); look.x = e.clientX; look.y = e.clientY; return }
  if (!touch || e.pointerId !== touch.id) return
  const dx = e.clientX - touch.x, dy = e.clientY - touch.y, d = Math.hypot(dx, dy), k = d ? Math.min(d, 50) / d : 0, on = d > 8 ? 1 : 0
  stick.firstChild.style.transform = `translate(${dx * k}px,${dy * k}px)`
  input.x = dx * k / 50 * on; input.z = dy * k / 50 * on
})
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, e => { if (e.pointerId === touch?.id) stopStick(); if (e.pointerId === look?.id) stopLook() })
for (const id of ['grab', 'dash', 'whistle', 'jump']) $(id).addEventListener('pointerdown', e => { e.preventDefault(); input[id] = true })
document.addEventListener('contextmenu', e => e.preventDefault())
document.addEventListener('touchmove', e => { if (playing) e.preventDefault() }, { passive: false })

const codes = { Space: 'jump', KeyE: 'grab', ShiftLeft: 'dash', ShiftRight: 'dash', KeyQ: 'whistle' }
addEventListener('keydown', e => {
  if (e.repeat) return
  if (e.code === 'Escape' && g.status === 'play') { if (playing) show('paused'); else if (!$('paused').hidden) show(null); return }
  if (!playing) return
  if (codes[e.code]) { e.preventDefault(); input[codes[e.code]] = true } else keys.add(e.code)
})
addEventListener('keyup', e => keys.delete(e.code))
addEventListener('blur', () => keys.clear())
const key = (...c) => c.some(k => keys.has(k)) ? 1 : 0

/* 게임 화면 */
function toast(text) { $('toast').textContent = text; $('toast').className = 'on'; toastEnd = performance.now() + 2600 }
const set = (id, v, f) => { if (ui[id] !== v) { ui[id] = v; f($(id), v) } }
const LABEL = { grab: '잡기', throw: '던지기', drop: '놓기', escape: '탈출', none: '잡기', open: '열기', shut: '닫기', lightoff: '불 끄기', lighton: '불 켜기', radio: '라디오' }
function hud() {
  set('goals', g.level.goals.map(q => { const n = progress(g, q); return `<span class="${n >= q.n ? 'done' : ''}">${q.text} ${VERB[q.kind]} <em>${n}/${q.n}</em></span>` }).join('') + `<span class="${g.ready ? 'now' : 'later'}">쓰레기통에서 탈출</span>`, (el, v) => { el.innerHTML = v })
  const s = Math.ceil(g.time)
  set('time', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, (el, v) => { el.textContent = v; el.classList.toggle('hurry', s <= 30) })
  set('mess', messRate(g), (el, v) => { el.textContent = `난장판 ${v}%`; el.style.setProperty('--m', v + '%'); if (v) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop') } })
  set('cash', `${g.cash}원`, (el, v) => { el.textContent = v })
  const r = player(g), it = itemOf(g, r), what = actionOf(g)
  const label = it && crewOn(g, it) < needOf(g, it) ? `${crewOn(g, it)}/${needOf(g, it)}` : LABEL[what]
  set('grab', what + '|' + label, el => { el.textContent = label; el.className = what })
  set('whistle', g.mode, (el, v) => { el.textContent = v === 'follow' ? '훔쳐 와' : '따라와' })
  set('dash', r.cool > 0, (el, v) => el.classList.toggle('cool', v))
  $('rescue').style.display = g.rescue > 0 ? 'block' : 'none'
  $('rescue').firstElementChild.style.transform = `scaleX(${g.rescue})`
  if (performance.now() > toastEnd) $('toast').className = ''
  const aim = target(r, it)
  set('guide', guide(r, it, what, aim), (el, v) => { el.textContent = v })
  markers(r, aim)
}
// 지금 해야 할 일을 한 줄로 알려 준다
const BOX = { fridge: '냉장고', freezer: '냉동고', dresser: '서랍', cabinet: '서랍', wardrobe: '옷장' }
function guide(r, it, what, [p, , q]) {
  const far = Math.hypot(p.x - r.x, p.z - r.z), near = far < 2
  if (it) {
    if (crewOn(g, it) < needOf(g, it)) return `동료를 기다려요 ${crewOn(g, it)}/${needOf(g, it)}`
    return (g.level.goals.some(x => x.kind === 'steal' && isGoal(x, it.type)) ? ITEMS[it.type].name : `${ITEMS[it.type].name}(목표 아님)`) + ', 초록 쓰레기통에 넣어요'
  }
  if (g.ready) return what === 'escape' ? '탈출 버튼을 눌러요' : '목표 완료! 초록 쓰레기통으로 가서 탈출해요'
  if (g.raccoons.some(o => o.caged)) return near ? '구출 중, 트럭 옆에서 기다려요' : '빨간 트럭 옆으로 가서 동료를 구해요'
  if (!q) return ''
  if (!near) return `${q.text} 찾기: ${q.where}`
  if (q.kind === 'smash') return p.y - r.y > 0.8 ? '점프해서 올라간 뒤 돌진으로 부숴요' : `돌진 버튼으로 ${q.text} 부수기`
  const t = g.things[p.inside]
  if (t && !t.open) return `${BOX[t.kind]} 앞에서 열기 버튼을 눌러요`
  if (what === 'grab') return `잡기 버튼으로 ${ITEMS[p.type].name} 들기`
  if (p.type === 'o') return '점프하면서 잡기 버튼을 눌러요'
  return p.y - r.y > 0.72 ? '점프해서 올라가요' : '조금 더 가까이 가요'
}
// 3인칭에서는 목표와 구제업자가 화면 밖에 있을 수 있으므로 방향을 표시한다
function target(r, it) {
  if (it || g.ready) return [g.dumpster, 1.6, null, '쓰레기통']
  if (g.raccoons.some(o => o.caged)) return [g.truck, 1.9, null, '트럭']
  let best = [g.dumpster, 1.6, null, '쓰레기통'], score = 1e9
  const look = (q, p, y) => { const d = Math.hypot(p.x - r.x, p.z - r.z); if (d < score) { score = d; best = [p, y, q, q.text] } }
  for (const q of g.level.goals) {
    if (progress(g, q) >= q.n) continue
    if (q.kind === 'steal') g.items.forEach(i => { if (isGoal(q, i.type) && i.state === 'free') look(q, i, i.y + 0.6) })
    else g.props.forEach(p => { if (p.type === q.type && !p.broken) look(q, p, p.y + 0.8) })
  }
  return best
}
function place(el, p, y) {
  const s = view.project(p.x, y, p.z), m = { l: 52, r: 52, t: innerHeight > innerWidth ? 190 : 70, b: innerHeight > innerWidth ? 240 : 40 }
  let x = s.x * innerWidth, v = s.y * innerHeight
  const off = s.behind || x < m.l || x > innerWidth - m.r || v < m.t || v > innerHeight - m.b
  if (s.behind) v = innerHeight - m.b
  x = Math.max(m.l, Math.min(innerWidth - m.r, x)); v = Math.max(m.t, Math.min(innerHeight - m.b, v))
  el.style.display = 'block'; el.style.transform = `translate(${x}px,${v}px)`; el.classList.toggle('off', off)
}
function markers(r, [p, y, , name]) {
  place($('goalMark'), p, y); set('goalDist', `${name} ${Math.round(Math.hypot(p.x - r.x, p.z - r.z))}m`, (e, v) => { e.textContent = v })
  const sw = $('switchMark')
  if (Math.hypot(g.switch.x - r.x, g.switch.z - r.z) < 5 && clear(g, r, { x: g.switch.x + Math.sin(g.switch.rot) * 0.3, z: g.switch.z + Math.cos(g.switch.rot) * 0.3 })) { place(sw, g.switch, 1.55); if (sw.classList.contains('off')) sw.style.display = 'none' } else sw.style.display = 'none'
  const box = $('foes')
  while (box.children.length < g.humans.length) box.append(document.createElement('i'))
  ;[...box.children].forEach((e, n) => {
    const h = g.humans[n], d = h ? Math.hypot(h.x - r.x, h.z - r.z) : 99, hot = h && (h.state === 'chase' || h.suspicion > 0.1)
    if (!h || h.stun > 0 || (d > 8 && !hot)) { e.style.display = 'none'; return }
    place(e, h, 2.15); e.textContent = h.state === 'chase' ? '!!' : hot || h.state === 'check' ? '?' : ''; e.classList.toggle('hot', h.state === 'chase')
  })
}
function handle(e) {
  play(e.type)
  if (e.type === 'toast') toast(e.text)
  else if (e.type === 'smash') { view.burst(e.x, e.z, { g: 0xe2574c, v: 0x3f8fc5, W: 0x8fe3f0, L: 0xf2e6c8, d: 0xffffff }[e.kind], e.y); view.shake = 0.35; if (e.kind === 'W') view.breakWindow(e.cx, e.cz); view.mess.scatter(e.kind === 'v' ? 'leaf' : 'shard', 10, e.x, e.y, e.z); navigator.vibrate?.(40) }
  else if (e.type === 'mess') { view.mess.crash(e.thing, e.dir, e.fell); view.shake = e.fell ? 0.5 : 0.3; navigator.vibrate?.(e.fell ? 50 : 25); if (!save.messed) { save.messed = true; store(); toast('난장판! 가구를 엎을 때마다 5원을 벌어요') } }
  else if (e.type === 'bank') { view.burst(e.x, e.z, 0xffd23f); const q = g.level.goals.find(x => x.kind === 'steal' && isGoal(x, e.item)), n = q && progress(g, q); toast(g.ready ? '목표 완료! 쓰레기통에서 탈출하세요' : `${e.name} +${e.value}원` + (q ? n >= q.n ? `, ${q.text} 목표 완료!` : `, ${q.text} ${n}/${q.n}` : '')) }
  else if (e.type === 'alert') toast('들켰다! 도망쳐!')
  else if (e.type === 'stun') { view.burst(e.x, e.z, 0xffffff); toast('명중! 잠시 기절했어요') }
  else if (e.type === 'caught') { view.shake = 0.5; toast(e.mine ? '잡혔어요! 동료로 바꿨으니 트럭에서 구하세요' : '동료가 잡혔어요! 트럭에서 구하세요') }
  else if (e.type === 'light') toast(g.dark ? '불을 껐어요. 구제업자가 잘 못 봐요' : '불이 다시 켜졌어요')
  else if (e.type === 'radio') toast('라디오 소리에 구제업자가 몰려와요')
  else if (e.type === 'rescue') toast('구출 성공!')
  else if (e.type === 'whistle') toast(g.mode === 'loot' ? '동료들이 훔치러 가요' : '동료들이 따라와요')
  else if (e.type === 'ready') toast('목표 완료! 쓰레기통에서 탈출하세요')
}
function frame(now) {
  requestAnimationFrame(frame)
  const dt = Math.max(0.001, Math.min(0.05, (now - last) / 1000)); last = now
  document.body.classList.toggle('loading', !view.ready)
  if (playing && view.ready && g.status === 'play') {
    const kx = key('ArrowRight', 'KeyD') - key('ArrowLeft', 'KeyA'), kz = key('ArrowDown', 'KeyS') - key('ArrowUp', 'KeyW')
    // 화면 기준 방향을 카메라가 보는 방향에 맞춘다
    const ix = kx || kz ? kx : input.x, iz = kx || kz ? kz : input.z, s = Math.sin(view.yaw), c = Math.cos(view.yaw)
    step(g, { ...input, x: -ix * c - iz * s, z: ix * s - iz * c }, dt)
    input.grab = input.dash = input.whistle = input.jump = false
    g.events.splice(0).forEach(handle)
    music(g.humans.some(h => h.state === 'chase'))
    hud()
    if (g.status !== 'play') endAt = now + 900
  } else if (playing && g.status !== 'play' && now > endAt) finish()
  view.draw(g, dt, !$('title').hidden && !$('menu').hidden)
}
if (import.meta.env.DEV) { window.__game = () => g; window.__view = view }
mute(); full(); home(); requestAnimationFrame(frame)
