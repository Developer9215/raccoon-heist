// 3인칭 화면: 카메라, 빛, 캐릭터 움직임
import * as T from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { Mess } from './mess.js'
import { HEAVY, VIEW, sees, cellAt, player, doorShut, underCover, viewRange } from './sim.js'
import { buildWorld, wind, WALL, SILL } from './world.js'
import { raccoon, human, ITEM, PROP, bake } from './models.js'

const RAYS = 24
// 앞발로 든 물건의 높이와 거리
const HOLD = { s: [0.72, 0.43], q: [0.74, 0.46], z: [0.84, 0.42], k: [0.74, 0.44], a: [0.7, 0.38], w: [0.7, 0.36], u: [0.64, 0.46], j: [0.74, 0.37], m: [0.86, 0.38], l: [0.8, 0.42], o: [0.5, 0.4], t: [0.48, 0.42], C: [0.66, 0.46], S: [0.26, HEAVY], G: [0.26, HEAVY] }
const NIGHT = 0.42
const turnTo = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * Math.min(1, k)

export class View {
  constructor(canvas) {
    this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.r.shadowMap.enabled = true
    this.r.toneMapping = T.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.1
    this.ratio = Math.min(devicePixelRatio || 1, 1.75); this.r.setPixelRatio(this.ratio)
    this.cam = new T.PerspectiveCamera(60, 1, 0.08, 120)
    const pm = new T.PMREMGenerator(this.r); this.env = pm.fromScene(new RoomEnvironment(), 0.04).texture
    this.yaw = Math.PI; this.pitch = 0.32; this.dist = 3; this.idle = 9; this.t = 0; this.shake = 0; this.slow = 0; this.phone = matchMedia('(pointer: coarse)').matches; this.shells = this.phone ? 6 : 9
    this.focus = new T.Vector3(); this.v = new T.Vector3()
    addEventListener('resize', () => this.resize()); this.resize()
  }
  resize() {
    const w = innerWidth, h = innerHeight
    this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w < h ? 66 : 56; this.cam.updateProjectionMatrix()
  }
  // 손가락으로 시점 돌리기
  turn(dx, dy) { this.yaw -= dx; this.pitch = Math.max(-0.12, Math.min(0.95, this.pitch + dy)); this.idle = 0 }
  load(g) {
    this.scene?.traverse(o => {
      if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose()
      if (o.isInstancedMesh || o.isLight) o.dispose?.()
      if (o.isSkinnedMesh) { o.skeleton.dispose(); o.material.dispose() }
    })
    const s = this.scene = new T.Scene()
    s.fog = new T.Fog(0x120f2b, 9, 46); s.environment = this.env; s.environmentIntensity = 0.16
    s.add(new T.HemisphereLight(0x6f7fe0, 0x241c3c, NIGHT))
    const sun = this.sun = new T.DirectionalLight(0x8f9dff, 1.05)
    sun.castShadow = true; sun.shadow.mapSize.setScalar(this.phone ? 1024 : 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03
    Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, far: 50 })
    s.add(sun, sun.target)
    const world = buildWorld(g, s); Object.assign(this, world)
    // 방 조명 세 개를 가까운 전등으로 옮겨 가며 쓴다
    this.lamps = g.level.lamps.map(([x, z]) => ({ x, z, used: null }))
    this.pool = [0, 1, 2].map(() => { const l = new T.PointLight(g.level.theme === 1 ? 0xb9dcff : 0xff9a4a, 0, 10, 1.4); l.position.y = WALL - 0.8; s.add(l); return { l, lamp: null } })
    this.hemi = s.children.find(o => o.isHemisphereLight)

    this.ring = new T.Mesh(new T.RingGeometry(1.5, 1.62, 48), new T.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.6, depthWrite: false }))
    this.ring.rotation.x = -Math.PI / 2; this.ring.position.set(g.dumpster.x, 0.05, g.dumpster.z); s.add(this.ring)
    this.rac = g.raccoons.map(r => { const o = raccoon(r.id, g.hat, r.id ? Math.ceil(this.shells * 0.6) : this.shells); o.root.rotation.y = r.dir; s.add(o.root); return o })
    this.hum = g.humans.map((_, i) => { const o = human(i === 0); s.add(o.root); return o })
    this.cones = g.humans.map(() => {
      const geo = new T.BufferGeometry(), col = new Float32Array((RAYS + 2) * 4).fill(1)
      for (let i = 0; i < RAYS + 2; i++) col[i * 4 + 3] = i ? 0.06 : 0.75
      geo.setAttribute('position', new T.BufferAttribute(new Float32Array((RAYS + 2) * 3), 3)); geo.setAttribute('color', new T.BufferAttribute(col, 4))
      geo.setIndex(Array.from({ length: RAYS }, (_, i) => [0, i + 1, i + 2]).flat())
      const m = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, side: T.DoubleSide, depthWrite: false, fog: false })); m.frustumCulled = false; s.add(m)
      return m
    })
    // 발밑 그림자. 실내처럼 달빛이 없는 곳에서도 바닥에 붙어 보이게 한다
    const cv = document.createElement('canvas'); cv.width = cv.height = 64
    const x = cv.getContext('2d'), gr = x.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64)
    const sm = this.shadowMat ||= new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), transparent: true, depthWrite: false }), sg = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    const shadow = (w, d) => { const o = new T.Mesh(sg, sm); o.scale.set(w, 1, d); o.renderOrder = 1; s.add(o); return o }
    this.rsh = g.raccoons.map(() => shadow(0.8, 1.15)); this.hsh = g.humans.map(() => shadow(1.1, 1.1))
    this.items = g.items.map(i => { const o = bake(ITEM[i.type]()); if (!'fSG'.includes(i.type)) o.children.forEach(c => { c.castShadow = false }); s.add(o); return o })
    this.ish = g.items.map(i => { const k = 'fSG'.includes(i.type) ? 1.4 : 0.7; return shadow(k, k) })
    this.props = g.props.map(p => { const o = bake(PROP[p.type]()); o.position.set(p.x, p.y + 0.03, p.z); o.rotation.y = p.rot; s.add(o); return o })
    this.bits = []; this.mess = new Mess(g, s, world)
    const p = player(g); this.focus.set(p.x, 0, p.z); this.yaw = Math.PI; this.pitch = 0.32; this.idle = 9
    // 셰이더 준비가 끝날 때까지 그리지 않아 화면이 멈추지 않는다
    this.ready = false
    const go = () => { if (this.scene === s) this.ready = true }
    this.r.compileAsync(s, this.cam).then(go, go)
  }
  burst(x, z, color, y = 0.5, n = 16) {
    const m = new T.MeshLambertMaterial({ color, side: T.DoubleSide })
    this.bitGeo ||= Object.assign(new T.TetrahedronGeometry(0.08), { userData: { keep: true } })
    for (let i = 0; i < n; i++) {
      const o = new T.Mesh(this.bitGeo, m), a = Math.random() * 7, v = 0.6 + Math.random() * 2.4
      o.scale.set(0.5 + Math.random(), 0.3 + Math.random() * 0.5, 0.5 + Math.random())
      o.position.set(x, y + 0.2, z); o.userData = { vx: Math.sin(a) * v, vz: Math.cos(a) * v, vy: 1.5 + Math.random() * 3, t: 1.6 }
      this.scene.add(o); this.bits.push(o)
    }
  }
  breakWindow(x, z) { const o = this.glass[`${x},${z}`]; if (o) o.visible = false }
  // 화면 좌표. 카메라 뒤쪽이면 behind가 참
  project(x, y, z) {
    const v = this.v.set(x, y, z).applyMatrix4(this.cam.matrixWorldInverse), behind = v.z > -0.1
    v.applyMatrix4(this.cam.projectionMatrix)
    return { x: (behind ? -v.x : v.x) * 0.5 + 0.5, y: 0.5 - (behind ? -v.y : v.y) * 0.5, behind }
  }
  // 벽을 뚫지 않도록 카메라 거리를 줄인다
  reach(g, from, dir, max) {
    const inside = this.bounds.has(from.x, from.z)
    for (let d = 0.3; d < max; d += 0.08) {
      const x = from.x + dir.x * d, y = from.y + dir.y * d, z = from.z + dir.z * d
      if (y < 0.15 || (inside && y > WALL - 0.2)) return d - 0.1
      for (const [a, b] of [[0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2]]) {
        const c = z + b >= g.h || (y > 1.6 && (z + b < 0 || x + a < 0 || x + a >= g.w)) ? '.' : cellAt(g, x + a, z + b)
        if ((c === '#' && y < 4) || c === 'W' || (c === 'w' && (y < SILL + 0.15 || y > 2)) || (c === 'D' && (y > 2 || doorShut(g, x + a, z + b)))) return Math.max(0.35, d - 0.12)
      }
      // 가구 속으로 들어가지 않는다(얇은 탁자판은 예외)
      for (const b of g.boxAt[Math.floor(z) * g.w + Math.floor(x)] || []) if (b.y0 < 0.1 && b.y1 > 0.6 && y < b.y1 + 0.1 && x > b.x0 - 0.1 && x < b.x1 + 0.1 && z > b.z0 - 0.1 && z < b.z1 + 0.1) return Math.max(0.35, d - 0.12)
      if (!inside && this.bounds.has(x, z) && y > 2) return d - 0.12
    }
    return max
  }
  draw(g, dt, title) {
    if (!this.ready) return
    this.t += dt; wind.value = this.t
    const t = this.t, p = player(g)
    g.raccoons.forEach((r, i) => {
      const o = this.rac[i], up = r.caged ? 0.5 : r.y
      o.y += (up - o.y) * Math.min(1, dt * (r.air ? 40 : 18))
      const hop = r.dash > 0 ? Math.sin(r.dash / 0.28 * Math.PI) * 0.22 : 0
      o.root.position.set(r.caged ? g.truck.x - 0.95 + i * 0.48 : r.x, o.y + hop + 0.02, r.z)
      o.root.rotation.y = turnTo(o.root.rotation.y, r.dir, dt * 12)
      o.root.scale.setScalar(r.caged ? 0.8 : 1)
      o.pose(t, dt, r.caged ? 0 : r.speed, { air: r.dash > 0 || r.air, climb: r.climb, low: title || r.caged ? 0 : Math.max(0, Math.min(1, (2.3 - Math.hypot(this.cam.position.x - r.x, this.cam.position.z - r.z)) / 0.8)), carry: r.hold != null || r.attached })
      o.root.visible = !(r.safe > 0 && Math.sin(t * 25) > 0.4)
      this.rsh[i].position.set(r.x, (r.ground || 0) + 0.05, r.z); this.rsh[i].rotation.y = r.dir; this.rsh[i].visible = !r.caged
    })
    this.ring.visible = !title; this.ring.material.opacity = g.ready ? 0.6 + Math.sin(t * 8) * 0.35 : 0.45
    g.humans.forEach((h, i) => {
      const o = this.hum[i], down = h.stun > 0
      o.fall = (o.fall || 0) + ((down ? 1 : 0) - (o.fall || 0)) * Math.min(1, dt * 9)
      o.root.position.set(h.x, o.fall * 0.2, h.z); o.root.rotation.set(-o.fall * 1.45, turnTo(o.root.rotation.y, h.dir, dt * 8), 0, 'YXZ')
      o.pose(t, dt, h.speed, h.state, down)
      this.hsh[i].position.set(h.x, 0.045, h.z)
      const c = this.cones[i], a = c.geometry.attributes.position
      c.visible = !down && h.state !== 'gloat'
      c.material.color.set(h.state === 'chase' ? 0xff3a2a : h.suspicion > 0.1 || h.state === 'check' ? 0xff9a30 : 0xfff0b0)
      const far = viewRange(g, h)
      a.setXYZ(0, h.x, 0.06, h.z)
      for (let k = 0; k <= RAYS; k++) {
        const an = h.dir - VIEW.half + VIEW.half * 2 * k / RAYS, sx = Math.sin(an), sz = Math.cos(an)
        let d = 0.3
        while (d < far && sees(g, { x: h.x + sx * (d - 0.3), z: h.z + sz * (d - 0.3) }, { x: h.x + sx * (d + 0.2), z: h.z + sz * (d + 0.2) }, 1.2, 1.2)) d += 0.3
        a.setXYZ(k + 1, h.x + sx * d, 0.06, h.z + sz * d)
      }
      a.needsUpdate = true
    })
    g.items.forEach((it, i) => {
      const o = this.items[i]
      o.visible = it.state !== 'banked'; this.ish[i].visible = it.state === 'free'; this.ish[i].position.set(it.x, it.y + 0.045, it.z); if (it.type === 'o' && it.y > 1) this.ish[i].visible = false
      if (it.state === 'held') {
        const r = this.rac[it.holder], lift = it.lifted, by = r.root.rotation.y, [up, out] = HOLD[it.type], reach = out * (0.5 + 0.5 * (r.up || 0))
        o.position.set(it.x + Math.sin(by) * reach, (lift ? up * (r.up || 0) : 0.03) + r.y + (lift ? Math.abs(Math.sin(r.phase)) * 0.04 : 0), it.z + Math.cos(by) * reach); o.rotation.y = by
        o.scale.setScalar(it.type === 't' ? 0.8 : 1)
      } else {
        o.scale.setScalar(1)
        o.position.set(it.x, it.y + 0.03 + 0, it.z)
        if (it.state === 'fly') { o.rotation.y = t * 9; o.rotation.x = t * 7 } else { o.rotation.x = 0; if (it.vy) o.rotation.y = Math.round(o.rotation.y); else o.rotation.y = it.rot; o.visible = it.state === 'free' && !(it.inside != null && !g.things[it.inside].open && g.things[it.inside].kind !== 'freezer') }
      }
    })
    g.props.forEach((q, i) => { this.props[i].visible = !q.broken })
    for (const o of this.lids) { const to = o.t.open ? 1 : 0; if (o.k !== to) { o.k += Math.sign(to - o.k) * Math.min(Math.abs(to - o.k), dt * 3); o.move(o.k) } }
    for (const o of this.doors) { o.k += ((o.d.open ? 1 : 0) - o.k) * Math.min(1, dt * 8); o.pivot.rotation.y = o.k * 1.75 }
    this.sw.userData.set(!g.dark); this.mess.step(dt)
    // 가까운 전등 세 개에 불을 켠다
    const near = [...this.lamps].sort((a, b) => Math.hypot(a.x - this.focus.x, a.z - this.focus.z) - Math.hypot(b.x - this.focus.x, b.z - this.focus.z)).slice(0, 3)
    for (const q of this.pool) {
      const keep = near.includes(q.lamp)
      q.l.intensity += ((keep ? (g.dark ? 0.4 : g.level.theme === 1 ? (Math.sin(t * 2.3 + q.l.position.x) > 0.97 ? 1 : 4.5) : 10) : 0) - q.l.intensity) * Math.min(1, dt * 7)
      if (!keep && (q.l.intensity < 0.4 || !q.lamp)) { const n = near.find(a => !this.pool.some(p => p.lamp === a)); if (n) { q.lamp = n; q.l.position.x = n.x; q.l.position.z = n.z } }
    }
    this.hemi.intensity += ((g.dark && this.bounds.has(this.focus.x, this.focus.z) ? NIGHT * 0.6 : NIGHT) - this.hemi.intensity) * Math.min(1, dt * 6)
    this.bits = this.bits.filter(o => {
      const u = o.userData; u.t -= dt; u.vy -= 11 * dt
      const y = o.position.y + u.vy * dt
      if (y < 0.06) { u.vy *= -0.35; u.vx *= 0.6; u.vz *= 0.6 }
      o.position.set(o.position.x + u.vx * dt, Math.max(0.06, y), o.position.z + u.vz * dt); o.rotation.x += u.vx * dt * 4; o.rotation.z += u.vz * dt * 4
      if (u.t < 0.3) o.scale.multiplyScalar(1 - dt * 5)
      if (u.t <= 0) this.scene.remove(o)
      return u.t > 0
    })

    // 멀리 있는 작은 물건은 그리지 않는다
    const far = o => Math.hypot(o.position.x - this.focus.x, o.position.z - this.focus.z) > 17
    for (const o of [...this.items, ...this.props]) if (o.visible && far(o)) o.visible = false
    for (const o of this.ish) if (o.visible && far(o)) o.visible = false

    /* 카메라 */
    const cam = this.cam, tall = cam.aspect < 1
    if (title) {
      const a = Math.sin(t * 0.25) * 0.25, r = tall ? 3.3 : 2.4
      cam.position.set(p.x + Math.sin(a) * r, tall ? 0.85 : 0.62, p.z + Math.cos(a) * r)
      cam.lookAt(p.x, tall ? 0.42 : 0.5, p.z - 0.3)
      this.focus.set(p.x, 0, p.z)
    } else {
      const jump = Math.hypot(p.x - this.focus.x, p.z - this.focus.z) > 4
      this.focus.lerp(this.v.set(p.x, this.rac[g.ctrl].y, p.z), jump ? Math.min(1, dt * 4) : Math.min(1, dt * 14))
      this.idle += dt
      // 시점을 만지지 않으면 달리는 방향으로 천천히 따라 돈다
      if (this.idle > 0.9 && p.speed > 1 && p.dash <= 0) {
        const diff = Math.atan2(Math.sin(p.dir - this.yaw), Math.cos(p.dir - this.yaw))
        if (Math.abs(diff) < 2.4) this.yaw += diff * Math.min(1, dt * 0.8)
      }
      // 탁자 밑에서는 카메라도 몸을 낮춘다
      const low = underCover(g, p); this.crouch = (this.crouch || 0) + ((low ? 1 : 0) - (this.crouch || 0)) * Math.min(1, dt * 9)
      const from = new T.Vector3(this.focus.x, this.focus.y + 0.85 - this.crouch * 0.42, this.focus.z)
      const aim = q => new T.Vector3(-Math.sin(this.yaw) * Math.cos(q), Math.sin(q), -Math.cos(this.yaw) * Math.cos(q))
      // 벽에 막히면 카메라를 조금만 들어 올린다(탑뷰가 되지 않게)
      let lift = 0
      for (let best = 0, q = 0; q <= 0.3; q += 0.15) { const d = this.reach(g, from, aim(this.pitch + q), 3.5); if (d > best + 0.3) { best = d; lift = q } if (d > 1.4) break }
      this.lift = (this.lift || 0) + (lift - (this.lift || 0)) * Math.min(1, dt * 6)
      const dir = aim(Math.min(1.15, this.pitch + this.lift) * (1 - this.crouch) + Math.min(0.04, this.pitch) * this.crouch)
      const want = this.reach(g, from, dir, tall ? 3.5 : 3.1)
      this.dist = want < this.dist ? want : this.dist + (want - this.dist) * Math.min(1, dt * 4)
      this.shake = Math.max(0, this.shake - dt)
      const j = this.shake * 0.22, rj = () => (Math.random() - 0.5) * j
      cam.position.copy(from).addScaledVector(dir, this.dist); cam.position.x += rj(); cam.position.y += rj(); cam.position.z += rj()
      // 카메라가 너무 붙으면 너구리를 잠시 숨긴다
      if (this.dist < 0.62) this.rac[g.ctrl].root.visible = false
      // 카메라가 가까울수록 너구리 앞쪽을 바라봐 시야를 확보한다
      const ahead = Math.max(0, 2.6 - this.dist) * 0.7 * (1 - this.crouch)
      cam.lookAt(from.x + Math.sin(this.yaw) * ahead, from.y + 0.05, from.z + Math.cos(this.yaw) * ahead)
      // 벽을 등졌을 때 카메라 바로 앞의 물건이 화면을 덮지 않게 한다
      g.items.forEach((it, i) => { const o = this.items[i]; if (Math.hypot(o.position.x - cam.position.x, o.position.z - cam.position.z) < (it.state === 'held' ? 1.1 : 0.7)) o.visible = false })
    }
    cam.updateMatrixWorld()
    this.sun.position.set(this.focus.x - 8, 15, this.focus.z + 7); this.sun.target.position.copy(this.focus)
    this.r.render(this.scene, cam)
    // 느린 휴대폰에서는 해상도를 조금씩 낮춘다
    this.slow = this.slow * 0.95 + (dt > 0.03 ? 0.05 : 0)
    if (this.slow > 0.7 && this.ratio > 0.8) { this.ratio = Math.max(0.8, this.ratio - 0.25); this.r.setPixelRatio(this.ratio); this.resize(); this.slow = 0; this.shells = 4 }
  }
}
