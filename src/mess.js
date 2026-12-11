// 난장판: 엎어지는 가구, 쏟아지는 물건, 파편과 발자국
import * as T from 'three'
import { cellAt, floorAt } from './sim.js'
import { MESS } from './things.js'
import { buildThing } from './furniture.js'
import { bake } from './models.js'

const GEO = {
  flat: () => new T.PlaneGeometry(1, 1), box: () => new T.BoxGeometry(1, 1, 1), can: () => new T.CylinderGeometry(0.5, 0.5, 1, 10), ball: () => new T.SphereGeometry(0.5, 10, 7), chip: () => new T.TetrahedronGeometry(0.6),
}
// 모양, 크기, 색
const KIND = {
  paper: ['flat', [0.26, 0.35, 1], [0xf2efe6, 0xe6e2d4, 0xd9e4ee]], feather: ['flat', [0.09, 0.22, 1], [0xffffff, 0xf3ead8]], leaf: ['flat', [0.09, 0.13, 1], [0x4f7d35, 0x6b8f3a, 0x8a7a35]],
  book: ['box', [0.16, 0.05, 0.22], [0x8c3a2e, 0x2f4d6b, 0x4d6b3a, 0xb88a3c, 0x5a3a5e]], cloth: ['box', [0.34, 0.03, 0.26], [0x4b6f86, 0x9c4a45, 0xe0d5b8, 0x6a5a8a, 0xd98fa0]], pack: ['box', [0.14, 0.2, 0.09], [0xe4572e, 0xf3b700, 0x4aa96c, 0x3d7dca, 0xc14f8a]],
  can: ['can', [0.1, 0.15, 0.1], [0xd8402f, 0x2f6fb0, 0x3f8f4f, 0xb9c0c6]], fruit: ['ball', [0.16, 0.16, 0.16], [0xd8402f, 0xe9a23b, 0x7fb33d]], soil: ['ball', [0.1, 0.07, 0.1], [0x3b2a1c, 0x4d3624]], shard: ['chip', [0.15, 0.08, 0.15], [0xf2efe8, 0x2f7fb5, 0xd9cdb5]],
}
const TRASH = ['paper', 'can', 'pack', 'fruit', 'soil'], CAP = 260, PAWS = 180
const UP = new T.Vector3(0, 1, 0), FALL_TIME = 0.6
const rand = v => (Math.random() - 0.5) * v
const pick = a => a[Math.floor(Math.random() * a.length)]

export class Mess {
  constructor(g, scene, world) {
    this.g = g; this.scene = scene; this.world = world; this.bodies = []; this.falls = []; this.things = new Map(); this.pile = new Map(); this.most = matchMedia('(pointer: coarse)').matches ? 45 : 80
    this.live = []; this.k = new T.Object3D(); this.col = new T.Color(); this.mesh = {}; this.next = {}
    const mat = new T.MeshLambertMaterial({ side: T.DoubleSide })
    for (const name in GEO) {
      const o = this.mesh[name] = new T.InstancedMesh(GEO[name](), mat, CAP); o.frustumCulled = false; o.receiveShadow = true; o.count = 0; this.next[name] = 0
      o.setColorAt(0, this.col); scene.add(o)
    }
    const c = document.createElement('canvas'); c.width = c.height = 64
    const x = c.getContext('2d'); x.fillStyle = '#fff'
    for (const [a, b, r] of [[32, 42, 13], [13, 27, 6], [25, 15, 6], [39, 15, 6], [51, 27, 6]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill() }
    this.paws = new T.InstancedMesh(new T.PlaneGeometry(0.15, 0.15).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), color: 0x1c120a, transparent: true, opacity: 0.5, depthWrite: false }), PAWS)
    this.paws.frustumCulled = false; this.paws.count = 0; this.paws.renderOrder = 1; this.pawAt = 0; this.trail = g.raccoons.map(r => ({ x: r.x, z: r.z, s: 1 })); scene.add(this.paws)
    // 처음부터 쓰레기통 둘레는 지저분하다
    for (let i = 0; i < 34; i++) { const a = Math.random() * 6.3, d = 1 + Math.random() * 2.4; this.drop('trash', g.dumpster.x + Math.sin(a) * d, 0.1, g.dumpster.z + Math.cos(a) * d, 0, 0, 0) }
  }
  drop(kind, x, y, z, vx, vy, vz) {
    const type = kind === 'trash' ? pick(TRASH) : kind, [name, size, colors] = KIND[type], o = this.mesh[name], i = this.next[name]
    this.next[name] = (i + 1) % CAP; o.count = Math.max(o.count, i + 1)
    this.live = this.live.filter(p => p.o !== o || p.i !== i)
    const s = 0.8 + Math.random() * 0.4
    o.setColorAt(i, this.col.set(pick(colors))); o.instanceColor.needsUpdate = true
    this.live.push({ o, i, x, y, z, vx, vy, vz, flat: name === 'flat', lay: type === 'pack' && Math.random() < 0.7, size: size.map(v => v * s), rx: Math.random() * 6, ry: Math.random() * 6, rz: Math.random() * 6, t: 0 })
  }
  // 가구 하나를 어지른다. fell이면 통째로 엎어진다
  crash(t, dir, fell) {
    const G = new T.Group(), inside = this.world.bounds.has(t.x, t.z) ? 0.03 : 0, hx = (t.r % 2 ? t.d : t.w) / 2, hz = (t.r % 2 ? t.w : t.d) / 2
    let m = this.things.get(t.id)
    if (!m) {
      // 고정되어 있던 가구를 지우고, 떨어질 것과 몸통으로 나눠 다시 만든다
      this.world.remove(t)
      const { base, lid, move } = buildThing(t), frame = new T.Group(), all = []
      const look = o => { for (const c of [...o.children]) c.userData.loose ? all.push(c) : look(c) }
      frame.position.set(t.x, inside, t.z); frame.rotation.y = t.rot; frame.add(base); if (lid) { frame.add(lid); if (t.open) move(1) }
      frame.updateMatrixWorld(true); look(base)
      all.sort(() => Math.random() - 0.5); const parts = all.slice(0, this.most)
      for (const o of parts) { frame.attach(o); o.traverse(c => { c.castShadow = false }) }
      const shape = new T.Group(); shape.add(base); if (lid) shape.add(lid)
      const body = bake(shape); frame.add(body)
      this.scene.add(frame); m = { frame, parts }; this.things.set(t.id, m)
    }
    const fling = () => { for (const o of m.parts.splice(0)) this.fling(o, dir, fell); this.spill(t, dir, m.frame) }
    if (!fell) return fling()
    const { dx, dz } = t.fall
    G.position.set(t.x + dx * hx, inside, t.z + dz * hz); this.scene.add(G); G.updateMatrixWorld(true); G.attach(m.frame)
    this.falls.push({ G, axis: new T.Vector3(dz, 0, -dx), k: 0, fling })
  }
  // 가구에서 떨어져 나온 부분을 날린다
  fling(o, dir, fell) {
    o.updateWorldMatrix(true, true)
    const p = new T.Vector3(), q = new T.Quaternion(), sc = new T.Vector3(), inv = new T.Matrix4().copy(o.matrixWorld).invert(), b = new T.Box3(), one = new T.Box3()
    o.matrixWorld.decompose(p, q, sc)
    o.traverse(c => { if (c.isMesh) { c.geometry.computeBoundingBox(); b.union(one.copy(c.geometry.boundingBox).applyMatrix4(c.matrixWorld).applyMatrix4(inv)) } })
    const c = b.getCenter(new T.Vector3()), h = b.getSize(new T.Vector3()).multiplyScalar(0.5), hold = new T.Group(), out = fell ? 0.8 + Math.random() * 2.6 : 0.6 + Math.random() * 1.2, s = fell ? 1 : -1
    hold.position.copy(c).applyQuaternion(q).add(p); hold.quaternion.copy(q)
    o.removeFromParent(); o.position.copy(c).negate(); o.quaternion.identity(); o.scale.copy(sc); hold.add(o); this.scene.add(hold)
    this.bodies.push({ o: hold, h, v: new T.Vector3(Math.sin(dir) * out * s + rand(1.8), (fell ? 0.5 : 1.2) + Math.random() * 2.2, Math.cos(dir) * out * s + rand(1.8)), w: new T.Vector3(rand(14), rand(10), rand(14)), t: 0, still: 0 })
  }
  spill(t, dir, frame) {
    if (!MESS[t.kind]) return
    const [kind, n] = MESS[t.kind], box = new T.Box3().setFromObject(frame), p = new T.Vector3()
    for (let i = 0; i < n; i++) {
      p.set(Math.random(), Math.random(), Math.random()).multiply(box.getSize(new T.Vector3())).add(box.min)
      const a = Math.random() * 6.3, v = 0.4 + Math.random() * 1.6
      this.drop(kind, p.x, Math.max(0.2, p.y), p.z, Math.sin(a) * v + Math.sin(dir), 1 + Math.random() * 2, Math.cos(a) * v + Math.cos(dir))
    }
  }
  scatter(kind, n, x, y, z) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, v = 0.5 + Math.random() * 2; this.drop(kind, x, y + 0.2, z, Math.sin(a) * v, 1 + Math.random() * 2, Math.cos(a) * v) } }
  // 넘어지는 가구와 날아가는 물건
  move(dt) {
    this.falls = this.falls.filter(f => {
      f.k += dt / FALL_TIME
      const k = Math.min(1, f.k), bounce = f.k > 1 ? Math.max(0, Math.sin((f.k - 1) * 9) * 0.09 * (1.5 - f.k)) : 0
      f.G.quaternion.setFromAxisAngle(f.axis, (k ** 2.2 - bounce) * Math.PI / 2)
      if (f.k > 0.5 && f.fling) { f.fling(); f.fling = null }
      return f.k < 1.5
    })
    const q = new T.Quaternion(), e = new T.Vector3(), g = this.g
    for (const b of this.bodies) {
      const p = b.o.position; if (b.done) continue
      b.t += dt; b.v.y -= 11 * dt
      const nx = p.x + b.v.x * dt, nz = p.z + b.v.z * dt, c = cellAt(g, nx, nz)
      if (c === '#' || c === 'W') { b.v.x *= -0.4; b.v.z *= -0.4 } else { p.x = nx; p.z = nz }
      p.y += b.v.y * dt
      const sp = b.w.length(); if (sp > 0.01) b.o.quaternion.premultiply(q.setFromAxisAngle(e.copy(b.w).divideScalar(sp), sp * dt))
      const m = b.o.matrix.makeRotationFromQuaternion(b.o.quaternion).elements, ext = Math.abs(m[1]) * b.h.x + Math.abs(m[5]) * b.h.y + Math.abs(m[9]) * b.h.z
      const key = Math.floor(p.x * 5) + ',' + Math.floor(p.z * 5), base = Math.max(0.035, floorAt(g, p.x, p.z, p.y, 0.05).y), floor = Math.max(base, Math.min(this.pile.get(key) || 0, p.y, base + 0.25))
      if (p.y - ext < floor) {
        p.y = floor + ext; b.v.y = b.v.y < -1.2 ? b.v.y * -0.28 : 0; b.v.x *= 0.72; b.v.z *= 0.72; b.w.multiplyScalar(0.7)
        // 넓은 면이 바닥에 닿게 눕는다
        const fit = [0, 1, 2].map(i => Math.abs(m[i * 4 + 1]) / [b.h.x, b.h.y, b.h.z][i] ** 0.7), i = fit.indexOf(Math.max(...fit)), sign = m[i * 4 + 1] < 0 ? -1 : 1
        e.set(m[i * 4], m[i * 4 + 1], m[i * 4 + 2]).multiplyScalar(sign)
        q.setFromUnitVectors(e, UP).multiply(b.o.quaternion); b.o.quaternion.slerp(q, Math.min(1, dt * 14))
        b.still += dt
      }
      if (b.still > 0.8 || b.t > 4) { b.done = true; this.pile.set(key, Math.max(this.pile.get(key) || 0, p.y + ext * 0.7)) }
    }
    // 다 멈추면 하나로 합쳐 그리기 부담을 없앤다
    if (this.bodies.length && this.bodies.every(b => b.done)) {
      const all = new T.Group(); for (const b of this.bodies) all.add(b.o)
      const o = bake(all); o.children.forEach(c => { c.castShadow = false }); this.scene.add(o); this.bodies = []
    }
  }
  step(dt) {
    const k = this.k
    this.move(dt)
    this.live = this.live.filter(p => {
      p.t += dt; p.vy -= (p.flat ? 2.6 : 10) * dt
      if (p.flat) { p.vy = Math.max(p.vy, -0.9); p.vx *= 1 - dt; p.vz *= 1 - dt; p.x += Math.sin(p.t * 5 + p.rz) * dt * 0.5 }
      const nx = p.x + p.vx * dt, nz = p.z + p.vz * dt, c = cellAt(this.g, nx, nz)
      if (c === '#' || c === 'W') { p.vx *= -0.3; p.vz *= -0.3 } else { p.x = nx; p.z = nz }
      p.y += p.vy * dt; p.rx += p.vx * dt * 5; p.rz += p.vz * dt * 5
      const floor = 0.05 + (p.flat ? 0.004 + p.i * 0.00008 : p.size[p.lay ? 0 : 1] / 2)
      let done = false
      if (p.y < floor) { p.y = floor; p.vy *= -0.3; p.vx *= 0.55; p.vz *= 0.55; if (p.vy < 0.4) { done = true; p.rx = p.flat ? -Math.PI / 2 : 0; p.rz = p.flat ? p.rz : p.lay ? Math.PI / 2 : 0 } }
      k.position.set(p.x, p.y, p.z); k.rotation.set(p.rx, p.flat && done ? 0 : p.ry, p.rz); k.scale.set(...p.size); k.updateMatrix(); p.o.setMatrixAt(p.i, k.matrix); p.o.instanceMatrix.needsUpdate = true
      return !done
    })
    this.g.raccoons.forEach((r, n) => {
      const q = this.trail[n], d = Math.hypot(r.x - q.x, r.z - q.z)
      if (d < 0.3) return
      if (d < 1.5 && !r.air && !r.caged) {
        q.s *= -1; k.position.set(r.x + Math.cos(r.dir) * 0.09 * q.s, (r.ground || 0) + 0.047, r.z - Math.sin(r.dir) * 0.09 * q.s); k.rotation.set(0, r.dir + Math.PI, 0); k.scale.setScalar(1); k.updateMatrix()
        this.paws.setMatrixAt(this.pawAt, k.matrix); this.paws.instanceMatrix.needsUpdate = true; this.pawAt = (this.pawAt + 1) % PAWS; this.paws.count = Math.max(this.paws.count, this.pawAt)
      }
      q.x = r.x; q.z = r.z
    })
  }
}
