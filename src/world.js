// 맵 문자 격자를 집, 마당, 동네 풍경으로 바꾼다
import * as T from 'three'
import { tex, rnd, reseed } from './textures.js'
import { M, std, box, ball, tube, group, at, bake, dumpster, truck, lampPost, pendant, wood } from './models.js'
import { buildThing, doorLeaf, radio, wallSwitch, plate } from './furniture.js'

export const WALL = 3, SILL = 0.75, HEAD = 2.2
const THEME = [
  { out: 'siding', inn: 'paper', floor: 'wood', roof: 'gable' },
  { out: 'brick', inn: 'plaster', floor: 'tile', roof: 'flat' },
  { out: 'stone', inn: 'damask', floor: 'marble', roof: 'gable' },
]
const map = (name, r = 0.9, o = {}) => std(0xffffff, r, { map: tex[name](), ...o })

export function houseBounds(g) {
  let x0 = 99, z0 = 99, x1 = 0, z1 = 0
  g.level.rows.forEach((row, z) => [...row].forEach((c, x) => { if (c === '#') { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x + 1); z1 = Math.max(z1, z + 1) } }))
  return { x0, z0, x1, z1, has: (x, z) => x > x0 && x < x1 && z > z0 && z < z1 }
}

class Quads {
  p = []; n = []; u = []; c = []
  // 왼쪽 아래부터 반시계 방향 네 점
  add(a, b, c, d, n, ua, ub, uc, ud, low = 1, high = 1) {
    for (const [v, t, s] of [[a, ua, low], [b, ub, low], [c, uc, high], [a, ua, low], [c, uc, high], [d, ud, high]]) { this.p.push(...v); this.n.push(...n); this.u.push(...t); this.c.push(s, s, s) }
  }
  mesh(m) {
    const g = new T.BufferGeometry()
    for (const [k, v, s] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['color', this.c, 3]]) g.setAttribute(k, new T.Float32BufferAttribute(v, s))
    m.vertexColors = true
    const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o
  }
}
function sky() {
  return new T.Mesh(new T.SphereGeometry(70, 24, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 v;float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
    void main(){vec3 d=normalize(v);float y=max(d.y,0.);vec3 c=mix(vec3(.16,.12,.34),vec3(.012,.012,.06),pow(y,.45));
    vec3 q=d*90.;vec3 i=floor(q);float s=h(i);c+=step(.985,s)*smoothstep(.45,.05,length(fract(q)-.5))*y*1.3;
    float m=dot(d,normalize(vec3(-.45,.42,-.8)));c+=vec3(1.,.96,.82)*smoothstep(.9925,.9935,m)*1.2+vec3(.3,.36,.5)*pow(max(m,0.),60.)*.6;
    gl_FragColor=vec4(c,1.);#include <colorspace_fragment>
    }`.replace('#include', '\n#include'),
  }))
}

// 잎사귀 뭉치. 덤불과 나무에 함께 쓴다
function leaves(spots, color) {
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute([0, -0.5, 0, 0.28, 0, 0.06, 0, 0.6, 0, -0.28, 0, 0.06], 3)); geo.setAttribute('normal', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); geo.setIndex([0, 1, 2, 0, 2, 3])
  const o = new T.InstancedMesh(geo, new T.MeshLambertMaterial({ color: 0xffffff, side: T.DoubleSide }), spots.length), k = new T.Object3D(), col = new T.Color()
  spots.forEach(([x, y, z, nx, ny, nz, s, f], i) => {
    k.position.set(x, y, z); k.lookAt(x + nx, y + ny + 0.35, z + nz); k.rotateZ(rnd() * 6.3); k.scale.setScalar(s); k.updateMatrix()
    o.setMatrixAt(i, k.matrix); o.setColorAt(i, col.set(color).multiplyScalar(f * (0.75 + rnd() * 0.5)))
  })
  o.receiveShadow = true
  return o
}
function blob(out, x, y, z, r, n, s) {
  for (let i = 0; i < n; i++) {
    const b = rnd() * 2 - 1, a = rnd() * 6.28, q = Math.sqrt(1 - b * b), nx = Math.cos(a) * q, nz = Math.sin(a) * q, e = r * (0.82 + rnd() * 0.25)
    if (y + b * e > 0.03) out.push([x + nx * e, y + b * e * 0.85, z + nz * e, nx, b, nz, s * (0.7 + rnd() * 0.6), 0.65 + 0.5 * (b + 1) / 2])
  }
}
export const wind = { value: 0 }
function grassField(cells) {
  const geo = new T.BufferGeometry(), p = [], n = []
  for (let i = 0; i < 4; i++) { const a = i * 1.7, x = Math.cos(a) * 0.05, z = Math.sin(a) * 0.05, h = 0.07 + (i % 3) * 0.025; p.push(x - Math.sin(a) * 0.011, 0, z + Math.cos(a) * 0.011, x + Math.sin(a) * 0.011, 0, z - Math.cos(a) * 0.011, x * 2.3, h, z * 2.3); n.push(0, 1, 0, 0, 1, 0, 0, 1, 0) }
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(n, 3))
  const m = new T.MeshLambertMaterial({ side: T.DoubleSide })
  m.onBeforeCompile = s => { s.uniforms.uT = wind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.xz+=position.y*.35*vec2(sin(uT*1.8+instanceMatrix[3].x*1.3),cos(uT*1.4+instanceMatrix[3].z));') }
  const N = 14, o = new T.InstancedMesh(geo, m, cells.length * N), k = new T.Object3D(), c = new T.Color()
  cells.forEach(([x, z], i) => { for (let j = 0; j < N; j++) { k.position.set(x - 0.5 + rnd(), 0, z - 0.5 + rnd()); k.rotation.y = rnd() * 6.3; k.scale.setScalar(0.6 + rnd() * 0.9); k.updateMatrix(); o.setMatrixAt(i * N + j, k.matrix); o.setColorAt(i * N + j, c.setHSL(0.25 + rnd() * 0.06, 0.42, 0.24 + rnd() * 0.14)) } })
  o.receiveShadow = true
  return o
}

export function buildWorld(g, scene) {
  reseed(77 + g.index)
  const th = THEME[g.level.theme], H = houseBounds(g), cell = (x, z) => g.cells[z]?.[x] ?? '.', list = {}
  g.cells.forEach((row, z) => row.forEach((c, x) => (list[c] ||= []).push([x, z])))
  const outM = map(th.out), innM = map(th.inn), outQ = new Quads(), innQ = new Quads(), rooms = (g.level.rooms || []).map(([x0, z0, x1, z1, inn, floor]) => ({ x0, z0, x1, z1, floor, q: inn && new Quads(), m: inn && map(inn) })), trimM = std(0xf0ebe0, 0.55)
  const still = group() // 움직이지 않는 것
  const put = (o, x, y, z, ry) => still.add(at(group(o), x, y, z, ry))
  const busy = (x, z) => g.things.some(t => t.top > 1.2 && Math.hypot(t.x - x, t.z - z) < 1.4) || g.items.some(i => i.type === 'o' && Math.hypot(i.x - x, i.z - z) < 1.6) || Math.hypot(g.switch.x - x, g.switch.z - z) < 1
  scene.add(sky())
  const bits = [], far = []
  const tree = (x, z) => { const s = 0.85 + rnd() * 0.5; put(tube(0.13 * s, 0.24 * s, 2.4 * s, wood().dark, 0, 1.2 * s, 0, 9), x, 0, z); for (let i = 0; i < 4; i++) { const a = i * 1.7 + rnd(), r = i ? 0.75 : 0, bx = x + Math.cos(a) * r * s, by = (3 + rnd() * 0.7) * s, bz = z + Math.sin(a) * r * s; blob(far, bx, by, bz, (1.05 + rnd() * 0.3) * s, 60, 0.72); put(ball(0.95 * s, M.leaf), bx, by, bz) } }

  /* 벽: 바깥이나 방을 향한 면만 만든다 */
  const solid = c => c === '#' || c === 'W'
  const wall = (x, z, dx, dz, y0, y1) => {
    const inside = H.has(x + 0.5 + dx, z + 0.5 + dz), cx = x + 0.5 + dx / 2, cz = z + 0.5 + dz / 2, q = inside ? rooms.find(o => cx >= o.x0 && cx <= o.x1 && cz >= o.z0 && cz <= o.z1)?.q || innQ : outQ, rx = dz, rz = -dx, u = cx * rx + cz * rz, k = inside ? 0.5 : 0.6
    const A = [cx - rx / 2, y0, cz - rz / 2], B = [cx + rx / 2, y0, cz + rz / 2]
    q.add(A, B, [B[0], y1, B[2]], [A[0], y1, A[2]], [dx, 0, dz], [(u - 0.5) * k, y0 * k], [(u + 0.5) * k, y0 * k], [(u + 0.5) * k, y1 * k], [(u - 0.5) * k, y1 * k], y0 < 0.1 ? 0.62 : 0.95, 1)
    if (y0 < 0.1 && inside) { put(box(Math.abs(rx) || 0.03, 0.14, Math.abs(rz) || 0.03, trimM, 0, 0, 0, 0.005), cx + dx * 0.015, 0.07, cz + dz * 0.015); put(box(Math.abs(rx) || 0.04, 0.07, Math.abs(rz) || 0.04, trimM, 0, 0, 0, 0.005), cx + dx * 0.015, WALL - 0.04, cz + dz * 0.015) }
    if (inside && y1 - y0 > 2 && rnd() < 0.2 && g.index === 0 && !busy(cx, cz)) { // 액자
      const w = 0.5 + rnd() * 0.3, a = new T.Mesh(new T.PlaneGeometry(w * 0.82, w * 0.82), std(0xffffff, 0.6, { map: tex.art(Math.floor(rnd() * 3)) }))
      a.position.set(cx + dx * 0.065, 1.55, cz + dz * 0.065); a.rotation.y = Math.atan2(dx, dz); scene.add(a)
      const f = box(w, w, 0.05, M.gold, 0, 0, 0, 0.015); f.rotation.y = Math.atan2(dx, dz); f.position.set(cx + dx * 0.03, 1.55, cz + dz * 0.03); still.add(f)
    }
  }
  const D = [[1, 0], [-1, 0], [0, 1], [0, -1]]
  const glass = {}
  for (const [x, z] of list['#'] || []) for (const [dx, dz] of D) { const c = cell(x + dx, z + dz); if (!solid(c)) wall(x, z, dx, dz, 0, WALL); else if (c === 'W') wall(x, z, dx, dz, SILL, HEAD) }
  for (const [x, z] of list.W || []) {
    const alongX = !solid(cell(x, z - 1)) || !solid(cell(x, z + 1)), mid = [x + 0.5, z + 0.5]
    for (const [dx, dz] of D) if (!solid(cell(x + dx, z + dz))) { wall(x, z, dx, dz, 0, SILL); wall(x, z, dx, dz, HEAD, WALL) }
    put(box(1, 0.06, 1, trimM, 0, 0, 0, 0.01), mid[0], SILL, mid[1]); put(box(1, 0.06, 1, trimM, 0, 0, 0, 0.01), mid[0], HEAD, mid[1])
    const f = group(box(0.07, 1.45, 0.1, trimM, -0.46, 1.475, 0), box(0.07, 1.45, 0.1, trimM, 0.46, 1.475, 0)), pane = group(box(0.9, 1.4, 0.03, M.glass, 0, 1.475, 0, 0.005), box(0.04, 1.4, 0.06, trimM, 0, 1.475, 0), box(0.9, 0.04, 0.06, trimM, 0, 1.475, 0))
    put(f, mid[0], 0, mid[1], alongX ? 0 : Math.PI / 2); at(pane, mid[0], 0, mid[1], alongX ? 0 : Math.PI / 2); pane.children[0].castShadow = false; scene.add(pane); glass[`${x},${z}`] = pane
  }
  // 바깥으로 난 문 위의 벽과 문틀
  for (const [x, z] of [...(list[','] || []), ...(list.D || [])]) if (cell(x, z) === 'D' || x === H.x0 || x === H.x1 - 1 || z === H.z0 || z === H.z1 - 1) {
    put(box(1, WALL - 2.15, 1.02, trimM, 0, 0, 0, 0.005), x + 0.5, (WALL + 2.15) / 2, z + 0.5)
    for (const [dx, dz] of D) if (cell(x + dx, z + dz) === '#') put(box(dx ? 0.1 : 1.06, 2.2, dz ? 0.1 : 1.06, trimM, 0, 0, 0, 0.01), x + 0.5 + dx * 0.47, 1.1, z + 0.5 + dz * 0.47)
  }
  scene.add(outQ.mesh(outM), innQ.mesh(innM), ...rooms.filter(o => o.q).map(o => o.q.mesh(o.m)))

  /* 바닥, 천장, 지붕 */
  const w = H.x1 - H.x0, d = H.z1 - H.z0, cx = (H.x0 + H.x1) / 2, cz = (H.z0 + H.z1) / 2
  const plane = (pw, pd, m, rep, x, y, z, flip) => { const geo = new T.PlaneGeometry(pw, pd), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * pw * rep, uv.getY(i) * pd * rep); const o = new T.Mesh(geo, m); o.rotation.x = flip ? Math.PI / 2 : -Math.PI / 2; o.position.set(x, y, z); o.receiveShadow = true; scene.add(o); return o }
  plane(w, d, map(th.floor, g.index ? 0.35 : 0.55), g.index === 1 ? 0.5 : 0.33, cx, 0.03, cz)
  for (const o of rooms) if (o.floor) plane(o.x1 - o.x0, o.z1 - o.z0, map(o.floor), 0.33, (o.x0 + o.x1) / 2, 0.034, (o.z0 + o.z1) / 2)
  plane(w, d, std(0xd9d2c4, 0.95), 1, cx, WALL, cz, true).castShadow = true
  plane(160, 160, new T.MeshLambertMaterial({ map: tex.grass() }), 0.5, g.w / 2, 0, g.h / 2)
  plane(160, 5, new T.MeshLambertMaterial({ map: tex.asphalt() }), 0.25, g.w / 2, 0.012, g.h + 5.5)
  if (th.roof === 'flat') {
    put(box(w + 0.7, 0.5, d + 0.7, M.concrete, 0, 0, 0, 0.02), cx, WALL + 0.28, cz); put(box(w + 0.9, 0.14, d + 0.9, M.red, 0, 0, 0, 0.02), cx, WALL + 0.5, cz)
    put(box(1.8, 0.7, 1.4, M.steel), cx + 4, WALL + 0.85, cz - 1)
    const s = new T.Mesh(new T.BoxGeometry(7, 1.15, 0.2), std(0xffffff, 0.5, { map: tex.sign(), emissive: 0xffffff, emissiveMap: tex.sign(), emissiveIntensity: 0.8 })); s.position.set(cx, WALL + 1.05, H.z1 + 0.35); scene.add(s)
  } else {
    const q = new Quads(), o = 0.6, y = WALL - 0.02, rise = Math.min(4, d * 0.27), X0 = H.x0 - o, X1 = H.x1 + o, Z0 = H.z0 - o, Z1 = H.z1 + o, len = Math.hypot(rise, d / 2 + o), ny = (d / 2 + o) / len, nz = rise / len, r = 0.4
    q.add([X0, y, Z1], [X1, y, Z1], [X1, y + rise, cz], [X0, y + rise, cz], [0, ny, nz], [0, 0], [(X1 - X0) * r, 0], [(X1 - X0) * r, len * r], [0, len * r])
    q.add([X1, y, Z0], [X0, y, Z0], [X0, y + rise, cz], [X1, y + rise, cz], [0, ny, -nz], [0, 0], [(X1 - X0) * r, 0], [(X1 - X0) * r, len * r], [0, len * r])
    const rm = map('roof'); rm.side = T.DoubleSide; scene.add(q.mesh(rm))
    const k = new Quads()
    for (const [x, s] of [[H.x0, -1], [H.x1, 1]]) { const a = [x, WALL, s > 0 ? H.z1 : H.z0], b = [x, WALL, s > 0 ? H.z0 : H.z1], t = [x, WALL + rise * 0.92, cz]; k.add(a, b, t, t, [s, 0, 0], [0, 0], [d * 0.6, 0], [d * 0.3, rise * 0.6], [d * 0.3, rise * 0.6]) }
    scene.add(k.mesh(outM))
    for (const z of [Z0, Z1]) put(box(X1 - X0, 0.16, 0.1, trimM), cx, y, z)
    put(box(0.9, 2, 0.9, std(0xffffff, 0.9, { map: tex.brick() }), 0, 0, 0, 0.02), H.x0 + w * 0.25, WALL + rise * 0.8, cz - 1)
  }

  /* 가구 */
  const lids = [], doors = []
  for (const t of g.things) {
    if (t.kind === 'tree') { tree(t.x, t.z); continue }
    const { base, lid, move } = buildThing(t), y = H.has(t.x, t.z) ? 0.03 : 0
    const o = at(group(base), t.x, y, t.z, t.rot); o.userData.tag = t.id; still.add(o)
    if (t.kind === 'hedge') for (let i = -1; i <= 1; i += 0.5) blob(bits, t.x + i * (t.r % 2 ? 0 : 1) * t.w * 0.42, 0.5, t.z + i * (t.r % 2 ? 1 : 0) * t.w * 0.42, 0.5, 60, 0.24)
    if (lid) { at(lid, t.x, y, t.z, t.rot); scene.add(lid); lids.push({ t, o: lid, move, k: 0 }) }
  }
  for (const it of g.items) if (it.type === 's' && it.inside == null) { const p = at(plate(), it.x, it.y + 0.005, it.z), t = g.things.find(q => Math.abs(q.x - it.x) < (q.r % 2 ? q.d : q.w) / 2 && Math.abs(q.z - it.z) < (q.r % 2 ? q.w : q.d) / 2 && q.top > 0); if (t) p.userData.tag = t.id; still.add(p) }
  for (const d of Object.values(g.doors)) {
    const alongX = '#D'.includes(cell(d.cx - 1, d.cz)) && '#D'.includes(cell(d.cx + 1, d.cz)), pivot = doorLeaf(), o = group(pivot)
    pivot.position.x = -0.47; at(o, d.x, 0.02, d.z, alongX ? 0 : Math.PI / 2); scene.add(o); doors.push({ d, pivot, k: 0 })
  }
  for (const s of g.spots) if (s.kind === 'radio') put(radio(), s.x, s.y + 0.03, s.z, s.rot)
  const sw = wallSwitch(); scene.add(at(sw, g.switch.x, 0, g.switch.z, g.switch.rot))
  // 창으로 들어와 바닥에 비치는 달빛
  const beams = new Quads()
  for (const [x, z] of list.W || []) for (const [dx, dz] of D) {
    if (!H.has(x + 0.5 + dx, z + 0.5 + dz) || solid(cell(x + dx, z + dz))) continue
    const a = [x + 0.5 + dx * 0.6, z + 0.5 + dz * 0.6], sx = dx ? 0 : 0.4, sz = dz ? 0 : 0.4, L = 1.9, p = (s, l, o) => [a[0] + sx * s + dx * l + dz * o, 0.05, a[1] + sz * s + dz * l + dx * o]
    beams.add(p(-1, 0, 0), p(1, 0, 0), p(1.25, L, 0.5), p(-1.25, L, 0.5), [0, 1, 0], [0, 0], [0, 0], [0, 0], [0, 0], 1, 0.1)
  }
  scene.add(Object.assign(new T.Mesh(beams.mesh(new T.MeshBasicMaterial()).geometry, new T.MeshBasicMaterial({ color: 0x6f8fff, vertexColors: true, transparent: true, opacity: 0.26, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })), { renderOrder: 1 }))
  g.level.lamps.forEach(([x, z]) => put(g.level.theme === 1 ? group(box(1.7, 0.05, 0.34, M.steel, 0, WALL - 0.03, 0), box(1.6, 0.03, 0.26, M.lampOn, 0, WALL - 0.065, 0)) : pendant(WALL), x, 0, z))

  /* 마당 */
  const inMap = (list['.'] || [])
  const plots = {}
  for (const [x, z] of inMap) (plots[Math.floor(x / 12) + ',' + Math.floor(z / 12)] ||= []).push([x + 0.5, z + 0.5])
  for (const p of Object.values(plots)) scene.add(grassField(p))
  if (list._) { // 포장길
    const q = new Quads()
    for (const [x, z] of list._) q.add([x, 0.02, z + 1], [x + 1, 0.02, z + 1], [x + 1, 0.02, z], [x, 0.02, z], [0, 1, 0], [x * 0.5, -z * 0.5 - 0.5], [x * 0.5 + 0.5, -z * 0.5 - 0.5], [x * 0.5 + 0.5, -z * 0.5], [x * 0.5, -z * 0.5])
    const pm = new T.MeshLambertMaterial({ map: g.level.theme === 1 ? tex.asphalt() : tex.stone() }); scene.add(q.mesh(pm))
    for (const x of g.level.bays || []) put(box(0.1, 0.02, 4.4, M.white, 0, 0, 0, 0.005), x, 0.02, 27)
  }
  for (const [x, z] of list.b || []) { blob(bits, x + 0.5, 0.42, z + 0.5, 0.52, 110, 0.24); put(ball(0.42, M.leaf, 0, 0.36, 0), x + 0.5, 0, z + 0.5) }
  for (const [x, z] of list.F || []) {
    for (const i of [-0.375, -0.125, 0.125, 0.375]) { put(box(0.13, 0.72, 0.04, M.white, 0, 0.38, 0, 0.015), x + 0.5 + i, 0, z + 0.53); const tip = box(0.093, 0.093, 0.038, M.white, 0, 0.74, 0, 0.01); tip.rotation.z = Math.PI / 4; put(tip, x + 0.5 + i, 0, z + 0.53) }
    put(box(1, 0.07, 0.05, M.white, 0, 0, 0, 0.01), x + 0.5, 0.25, z + 0.49); put(box(1, 0.07, 0.05, M.white, 0, 0, 0, 0.01), x + 0.5, 0.55, z + 0.49)
  }
  // 맵 경계의 높은 판자 울타리(길 쪽은 낮은 연석)
  const bm = std(0xffffff, 0.9, { map: tex.board() })
  const fence = (len, x, z, ry) => { const geo = new T.BoxGeometry(len, 1.5, 0.08), uv = geo.attributes.uv; for (let i = 16; i < 24; i++) uv.setXY(i, uv.getX(i) * len, uv.getY(i)); const o = new T.Mesh(geo, bm); o.position.set(x, 0.75, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; scene.add(o) }
  fence(g.w, g.w / 2, -0.04, 0); fence(g.h, -0.04, g.h / 2, Math.PI / 2); fence(g.h, g.w + 0.04, g.h / 2, Math.PI / 2)
  for (let i = 0; i <= g.w; i += 2) put(box(0.12, 1.62, 0.14, wood().dark), i, 0.81, -0.04)
  put(box(160, 0.16, 0.35, M.concrete), g.w / 2, 0.06, g.h + 0.2); put(box(160, 0.1, 2.4, M.concrete), g.w / 2, 0.02, g.h + 1.5)
  for (let x = -16; x < g.w + 16; x += 3) put(box(1.4, 0.02, 0.14, M.white, 0, 0, 0, 0.005), x, 0.02, g.h + 5.5)

  /* 동네 */
  for (let x = -3; x < g.w + 3; x += 3.3) tree(x + rnd() * 1.5, -2.4 - rnd() * 2)
  for (let z = 1; z < g.h; z += 4) { tree(-2.6 - rnd() * 2, z + rnd()); tree(g.w + 2.6 + rnd() * 2, z + rnd()) }
  const cm = [0x6d5a52, 0x55657a, 0x77705c].map(c => std(c, 0.95)), rm2 = std(0xffffff, 0.9, { map: tex.roof() }), litM = std(0xffd58a, 0.8, { emissive: 0xffb860, emissiveIntensity: 1 }), offM = std(0x18213a, 0.3)
  const neighbor = (x, z, i, face) => {
    const o = group(box(7, 3.6, 5.5, cm[i % 3], 0, 1.8, 0, 0.02)), r = new T.Mesh(new T.CylinderGeometry(0.05, 4.2, 2.2, 4, 1), rm2); r.rotation.y = Math.PI / 4; r.scale.set(1.28, 1, 1); r.position.y = 4.65; o.add(group(r))
    for (const a of [-2.2, 0, 2.2]) o.add(box(1.05, 1.15, 0.08, M.white, a, 1.95, 2.75, 0.01), box(0.9, 1, 0.1, rnd() < 0.5 ? litM : offM, a, 1.95, 2.76, 0.01))
    put(o, x, 0, z, face)
  }
  for (let i = 0; i < 8; i++) { neighbor(-12 + i * 10, g.h + 14, i, Math.PI); neighbor(-12 + i * 10, -11, i + 1, 0) }
  for (let i = 0; i < 3; i++) { neighbor(-11, 5 + i * 10, i, Math.PI / 2); neighbor(g.w + 11, 5 + i * 10, i + 2, -Math.PI / 2) }
  scene.add(leaves(bits, 0x5d9c45), leaves(far, 0x47803f))
  for (const x of [3, g.w / 2 + 4, g.w + 8]) put(lampPost(), x, 0, g.h + 1, Math.PI / 2)

  put(dumpster(), g.dumpster.x, 0, g.dumpster.z, Math.PI / 2)
  const lamp = new T.PointLight(0xffd08a, 20, 11, 1.5); lamp.position.set(g.dumpster.x + 0.6, 2.4, g.dumpster.z + 1.2); scene.add(lamp)
  put(truck(), g.truck.x, 0, g.truck.z)
  // 구역별로 합쳐 화면 밖은 그리지 않는다
  const zones = {}
  for (const o of [...still.children]) (zones[Math.floor(o.position.x / 14) + ',' + Math.floor(o.position.z / 14)] ||= group()).add(o)
  const baked = Object.values(zones).map(o => bake(o))
  scene.add(...baked)
  // 움직이게 된 가구를 고정된 덩어리에서 지운다
  const remove = t => {
    baked.forEach(o => o.userData.hide(t.id))
    const i = lids.findIndex(l => l.t === t)
    if (i >= 0) scene.remove(lids.splice(i, 1)[0].o)
  }
  return { glass, bounds: H, lids, doors, sw, remove }
}
