// 거리 함수(SDF)로 이어진 몸체를 만들고 뼈대 가중치까지 자동으로 계산한다.
import * as T from 'three'

// 도형: cap(a→b, 굵기 ra→rb), ell(중심 c, 반지름 r). bone은 따라 움직일 뼈 번호, k는 이웃과 섞이는 정도
export const cap = (a, b, ra, rb, bone, k = 0.07) => ({ a, b, ra, rb, bone, k })
export const ell = (c, r, bone, k = 0.07) => ({ c, r, bone, k })

function distance(p, x, y, z) {
  if (p.c) {
    const dx = x - p.c[0], dy = y - p.c[1], dz = z - p.c[2], [a, b, c] = p.r
    const k0 = Math.hypot(dx / a, dy / b, dz / c), k1 = Math.hypot(dx / a / a, dy / b / b, dz / c / c)
    return k1 < 1e-6 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1
  }
  const [ax, ay, az] = p.a, bx = p.b[0] - ax, by = p.b[1] - ay, bz = p.b[2] - az, px = x - ax, py = y - ay, pz = z - az
  const h = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)))
  return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (p.ra + (p.rb - p.ra) * h)
}
function field(prims, x, y, z) {
  let d = 9
  for (const p of prims) {
    const e = distance(p, x, y, z), h = Math.max(p.k - Math.abs(d - e), 0) / p.k
    d = Math.min(d, e) - h * h * p.k / 4
  }
  return d
}

export function sdfGeometry(prims, min, max, cell) {
  const n = [0, 1, 2].map(i => Math.ceil((max[i] - min[i]) / cell) + 1), [nx, ny, nz] = n
  const at = (i, j, k) => i + nx * (j + ny * k), vals = new Float32Array(nx * ny * nz)
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) vals[at(i, j, k)] = field(prims, min[0] + i * cell, min[1] + j * cell, min[2] + k * cell)
  const ids = new Int32Array(vals.length).fill(-1), pos = [], index = []
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]]
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = C.map(c => vals[at(i + c[0], j + c[1], k + c[2])])
    let s = [0, 0, 0], m = 0
    for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) {
      const t = v[a] / (v[a] - v[b]); m++
      for (let q = 0; q < 3; q++) s[q] += C[a][q] + (C[b][q] - C[a][q]) * t
    }
    if (!m) continue
    ids[at(i, j, k)] = pos.length / 3
    pos.push(min[0] + (i + s[0] / m) * cell, min[1] + (j + s[1] / m) * cell, min[2] + (k + s[2] / m) * cell)
  }
  const step = [1, nx, nx * ny]
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const c = at(i, j, k)
    for (let a = 0; a < 3; a++) {
      const v0 = vals[c], v1 = vals[c + step[a]]
      if ((v0 < 0) === (v1 < 0)) continue
      const u = step[(a + 1) % 3], w = step[(a + 2) % 3]
      let q = [ids[c - u - w], ids[c - w], ids[c], ids[c - u]]
      if (v0 > 0) q = q.reverse()
      if (q.every(x => x >= 0)) index.push(q[0], q[1], q[2], q[0], q[2], q[3])
    }
  }
  const count = pos.length / 3, normal = new Float32Array(pos.length), si = new Uint16Array(count * 4), sw = new Float32Array(count * 4), e = cell * 0.5
  for (let v = 0; v < count; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2]
    const g = [field(prims, x + e, y, z) - field(prims, x - e, y, z), field(prims, x, y + e, z) - field(prims, x, y - e, z), field(prims, x, y, z + e) - field(prims, x, y, z - e)], l = Math.hypot(...g) || 1
    g.forEach((q, i) => { normal[v * 3 + i] = q / l })
    const w = {}
    for (const p of prims) w[p.bone] = Math.max(w[p.bone] || 0, Math.exp(-Math.max(0, distance(p, x, y, z)) * 45))
    const top = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((s, t) => s + t[1], 0)
    top.forEach(([b, q], i) => { si[v * 4 + i] = +b; sw[v * 4 + i] = q / sum })
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(normal, 3))
  geo.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new T.BufferAttribute(sw, 4))
  geo.setIndex(index); geo.userData.keep = true
  return geo
}

// 뼈 목록 [부모 번호, 위치] → 움직일 수 있는 몸
export function rig(defs) {
  const root = new T.Group()
  const bones = defs.map(([parent, p]) => {
    const b = new T.Bone(), o = parent < 0 ? [0, 0, 0] : defs[parent][1]
    b.position.set(p[0] - o[0], p[1] - o[1], p[2] - o[2]); b.userData.rest = p; b.userData.y = b.position.y
    return b
  })
  defs.forEach(([parent], i) => (parent < 0 ? root : bones[parent]).add(bones[i]))
  root.updateMatrixWorld(true)
  const skeleton = new T.Skeleton(bones)
  const skin = (geo, mat) => { const m = new T.SkinnedMesh(geo, mat); m.bind(skeleton, new T.Matrix4()); m.frustumCulled = false; root.add(m); return m }
  // 모델 좌표로 만든 장식을 뼈에 붙인다
  const attach = (i, ...objs) => { const r = bones[i].userData.rest; for (const o of objs) { o.position.x -= r[0]; o.position.y -= r[1]; o.position.z -= r[2]; bones[i].add(o) } }
  return { root, bones, skin, attach }
}
