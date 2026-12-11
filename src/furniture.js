// 가구 모델. 앞면은 +z, 바닥은 y=0. { base: 고정 부분, lid: 열리는 부분 }
import * as T from 'three'
import { M, std, box, ball, tube, ring, turn, group, at, wood, shelf, furniture } from './models.js'
import { tex } from './textures.js'
import { KINDS } from './things.js'

const F = {
  brass: std(0xd9a441, 0.3, { metalness: 1 }), oak: null, carton: std(0xb58a55, 0.95), tape: std(0xd8bd86, 0.8), book: [0x8c3a2e, 0x2f4d6b, 0x4d6b3a, 0xb88a3c, 0x5a3a5e, 0xd8cdb4].map(c => std(c, 0.9)),
  water: std(0x4aa6d8, 0.1, { transparent: true, opacity: 0.75 }), fire: std(0xff8a2a, 0.9, { emissive: 0xff5a10, emissiveIntensity: 1.8 }), car: [0x2c5f8a, 0x8a8f96, 0x7a2f2f, 0x2f5a45].map(c => std(c, 0.2, { metalness: 0.35 })),
  ice: std(0xcfe6ee, 0.6, { emissive: 0x6fa8c0, emissiveIntensity: 0.4 }), pink: std(0xd98fa0, 0.95), leather: std(0x5a3322, 0.6), tarp: std(0x2b4f9c, 0.8), fruit: [0xd8402f, 0xe9a23b, 0x7fb33d].map(c => std(c, 0.6)),
}
// 어지를 때 따로 떨어져 나가는 부분
const loose = o => { o.userData.loose = true; return o }
const rot = (o, x = 0, y = 0, z = 0) => { o.rotation.set(x, y, z); return o }
const four = (w, d, f) => [-1, 1].flatMap(x => [-1, 1].map(z => f(x * w, z * d)))
// 서랍장. skip 번째 서랍은 비워 둔다(따로 움직이는 서랍용)
function chest(w, h, d, mat, rows, cols, skip = -1) {
  const o = group(box(w, h - 0.1, d, mat, 0, h / 2 + 0.02, 0, 0.02), box(w + 0.06, 0.05, d + 0.04, mat, 0, h - 0.025, 0.01, 0.015), ...four(w / 2 - 0.08, d / 2 - 0.08, (x, z) => tube(0.03, 0.02, 0.12, mat, x, 0.06, z, 8)))
  const fh = (h - 0.2) / rows, fw = (w - 0.08) / cols
  for (let i = 0; i < rows * cols; i++) if (i !== skip) o.add(loose(at(drawer(fw - 0.03, fh - 0.03, mat), (i % cols - (cols - 1) / 2) * fw, h - 0.1 - fh * (Math.floor(i / cols) + 0.5), d / 2 + 0.01)))
  return o
}
const drawer = (w, h, mat) => group(box(w, h, 0.03, mat, 0, 0, 0, 0.012), ball(0.025, F.brass, w > 0.8 ? -w * 0.25 : 0, 0, 0.035), ball(0.025, F.brass, w > 0.8 ? w * 0.25 : 0, 0, 0.035))
const cushion = (w, h, d, m, x, y, z) => box(w, h, d, m, x, y, z, 0.08)

const MAKE = {
  counter: (W, w) => counter(w), sink: (W, w) => { const o = counter(w); o.add(box(0.62, 0.02, 0.5, M.steel, 0, 0.925, 0), box(0.5, 0.012, 0.38, M.iron, 0, 0.936, 0), tube(0.018, 0.018, 0.3, M.steel, 0, 1.07, -0.28), rot(tube(0.018, 0.018, 0.22, M.steel, 0, 1.22, -0.18), Math.PI / 2)); return o },
  stove: () => { const o = group(box(0.93, 0.9, 0.86, M.white, 0, 0.45, 0, 0.02), box(0.95, 0.03, 0.9, M.black, 0, 0.91, 0), box(0.72, 0.42, 0.02, M.black, 0, 0.4, 0.435), box(0.7, 0.03, 0.04, M.steel, 0, 0.66, 0.46), box(0.93, 0.25, 0.06, M.steel, 0, 1.04, -0.42), loose(at(group(tube(0.14, 0.13, 0.16, M.steel, 0, 0, 0), rot(tube(0.015, 0.015, 0.22, M.black, 0.22, 0.04, 0), 0, 0, Math.PI / 2)), -0.22, 1.01, 0.18))); for (const [x, z] of four(0.22, 0.2, (x, z) => [x, z])) o.add(rot(ring(0.1, 0.012, M.iron, x, 0.93, z), Math.PI / 2)); for (let i = 0; i < 4; i++) o.add(rot(tube(0.03, 0.03, 0.03, M.dark, -0.3 + i * 0.2, 0.8, 0.45, 12), Math.PI / 2)); return o },
  fridge: () => { const o = group(box(0.93, 1.93, 0.06, M.white, 0, 0.97, -0.38), box(0.06, 1.93, 0.76, M.white, -0.44, 0.97, -0.02), box(0.06, 1.93, 0.76, M.white, 0.44, 0.97, -0.02), box(0.93, 0.08, 0.76, M.white, 0, 1.9, -0.02), box(0.93, 0.14, 0.76, M.white, 0, 0.07, -0.02), box(0.8, 0.03, 0.03, M.lampOn, 0, 1.84, 0.3)); for (const y of [0.48, 0.97, 1.4]) o.add(box(0.82, 0.02, 0.66, M.ice || F.ice, 0, y, -0.03)); o.add(...[box(0.14, 0.26, 0.14, M.white, -0.25, 1.55, 0), tube(0.05, 0.05, 0.26, F.fruit[1], 0, 1.54, 0), tube(0.05, 0.05, 0.22, M.leaf, 0.2, 1.52, 0), ball(0.08, F.fruit[0], -0.2, 0.24, 0), ball(0.08, F.fruit[2], 0.1, 0.24, 0.05)].map(loose)); return o },
  table: (W, w, d) => group(box(w, 0.06, d, W.light, 0, 0.75, 0, 0.03), box(w * 0.86, 0.09, d * 0.82, W.dark, 0, 0.68, 0), ...four(w / 2 - 0.12, d / 2 - 0.12, (x, z) => tube(0.055, 0.035, 0.68, W.dark, x, 0.34, z))),
  desk: (W, w, d) => group(box(w, 0.06, d, W.dark, 0, 0.75, 0, 0.025), ...[-1, 1].map(s => box(0.06, 0.72, d * 0.9, W.dark, s * (w / 2 - 0.05), 0.36, 0)), box(w * 0.9, 0.14, 0.04, W.dark, 0, 0.66, -d * 0.4), loose(tube(0.04, 0.035, 0.1, M.porcelain, w * 0.36, 0.83, 0.1)), loose(box(0.22, 0.01, 0.3, M.white, 0.1, 0.785, 0.12))),
  console: (W, w, d) => group(box(w, 0.05, d, W.light, 0, 0.795, 0, 0.02), ...four(w / 2 - 0.06, d / 2 - 0.06, (x, z) => tube(0.03, 0.02, 0.78, W.dark, x, 0.39, z)), box(w * 0.8, 0.03, d * 0.7, W.light, 0, 0.2, 0)),
  coffee: (W, w, d) => group(box(w, 0.06, d, W.light, 0, 0.41, 0, 0.03), box(w * 0.82, 0.03, d * 0.75, W.dark, 0, 0.17, 0), ...four(w / 2 - 0.09, d / 2 - 0.09, (x, z) => box(0.07, 0.39, 0.07, W.dark, x, 0.2, z)), loose(box(0.3, 0.03, 0.22, F.book[1], -w * 0.1, 0.2, 0.05))),
  picnic: W => group(box(2.2, 0.06, 0.95, W.light, 0, 0.75, 0), ...[-1, 1].flatMap(s => [box(2.2, 0.05, 0.3, W.light, 0, 0.45, s * 0.85), rot(box(0.08, 1, 0.08, W.dark, s * 0.8, 0.38, 0.3), 0.6), rot(box(0.08, 1, 0.08, W.dark, s * 0.8, 0.38, -0.3), -0.6), box(0.08, 0.08, 1.9, W.dark, s * 0.8, 0.4, 0)])),
  chair: W => group(box(0.48, 0.05, 0.48, W.light, 0, 0.45, 0, 0.02), loose(cushion(0.42, 0.05, 0.42, M.cloth2, 0, 0.49, 0)), ...four(0.19, 0.19, (x, z) => tube(0.025, 0.02, 0.44, W.dark, x, 0.22, z, 8)), ...[-0.18, 0, 0.18].map(x => box(0.04, 0.5, 0.03, W.dark, x, 0.72, -0.21)), box(0.46, 0.1, 0.04, W.dark, 0, 0.95, -0.21)),
  sofa: (W, w, d) => furniture('sofa', w, d), bed: (W, w) => furniture('bed', w, 2.2),
  armchair: () => group(cushion(1, 0.36, 0.85, F.leather, 0, 0.26, 0.03), cushion(0.95, 0.7, 0.28, F.leather, 0, 0.62, -0.32), ...[-1, 1].map(s => cushion(0.22, 0.55, 0.85, F.leather, s * 0.42, 0.36, 0.03)), loose(cushion(0.36, 0.32, 0.12, M.yellow, 0.05, 0.62, -0.12))),
  bench: (W, w) => group(cushion(w, 0.14, 0.5, M.cloth2, 0, 0.39, 0), ...four(w / 2 - 0.12, 0.18, (x, z) => tube(0.04, 0.03, 0.34, F.brass, x, 0.17, z, 10))),
  streetbench: W => group(...[-0.18, 0, 0.18].map(z => box(1.7, 0.04, 0.14, W.light, 0, 0.45, z)), ...[0.6, 0.78].map(y => box(1.7, 0.12, 0.04, W.light, 0, y, -0.26)), ...[-0.7, 0.7].flatMap(x => [box(0.06, 0.46, 0.5, M.dark, x, 0.23, 0), box(0.06, 0.5, 0.05, M.dark, x, 0.66, -0.28)])),
  nightstand: W => chest(0.6, 0.58, 0.5, W.dark, 2, 1), dresser: (W, w) => chest(w, 0.88, 0.55, W.dark, 3, 2, 0), cabinet: () => chest(0.58, 1.15, 0.55, M.steel, 3, 1, 1),
  wardrobe: (W, w) => { const o = group(box(w, 2, 0.05, W.dark, 0, 1.02, -0.34), box(0.05, 2, 0.68, W.dark, -w / 2 + 0.03, 1.02, 0), box(0.05, 2, 0.68, W.dark, w / 2 - 0.03, 1.02, 0), box(w + 0.1, 0.1, 0.8, W.dark, 0, 2.03, 0), box(w, 0.12, 0.7, W.dark, 0, 0.06, 0), tube(0.015, 0.015, w - 0.1, M.steel, 0, 1.8, 0)); o.children[5].rotation.z = Math.PI / 2; for (let i = 0; i < 6; i++) o.add(loose(box(0.06, 0.95, 0.42, [M.cloth, M.cloth2, M.cream, M.green, F.pink, M.yellow][i], -w * 0.36 + i * w * 0.145, 1.27, -0.05, 0.03))); return o },
  freezer: (W, w) => { const o = group(box(w, 0.1, 1, M.dark, 0, 0.05, 0), ...[-1, 1].map(s => box(w, 0.74, 0.07, M.white, 0, 0.45, s * 0.46)), ...[-1, 1].map(s => box(0.07, 0.74, 1, M.white, s * (w / 2 - 0.04), 0.45, 0)), box(w, 0.05, 0.05, M.blue, 0, 0.8, 0.47), box(w - 0.15, 0.04, 0.85, F.ice, 0, 0.48, 0)); for (let i = 0; i < w * 5; i++) o.add(box(0.16, 0.1, 0.2, F.fruit[i % 3], -w / 2 + 0.25 + i * 0.18, 0.54, i % 2 ? -0.28 : -0.05)); return o },
  bookshelf: (W, w) => { const o = group(box(w, 2.1, 0.04, W.dark, 0, 1.05, -0.22), ...[-1, 1].map(s => box(0.06, 2.1, 0.48, W.dark, s * (w / 2 - 0.03), 1.05, 0))); for (let i = 0; i < 6; i++) o.add(box(w, 0.05, 0.48, W.dark, 0, 0.06 + i * 0.4, 0)); let k = 3; for (let i = 0; i < 5; i++) for (let x = -w / 2 + 0.1; x < w / 2 - 0.1;) { k = k * 37 % 101; const bw = 0.045 + (k % 5) * 0.012, bh = 0.23 + (k % 4) * 0.03; if (k % 9) o.add(loose(box(bw, bh, 0.26, F.book[k % 6], x + bw / 2, 0.09 + i * 0.4 + bh / 2, 0.02, 0.006))); x += bw + 0.006 } return o },
  tvstand: (W, w) => group(box(w, 0.06, 0.6, W.dark, 0, 0.49, 0, 0.02), box(w, 0.06, 0.58, W.dark, 0, 0.1, 0), ...[-1, -0.33, 0.33, 1].map(s => box(0.05, 0.36, 0.56, W.dark, s * (w / 2 - 0.04), 0.29, 0)), box(0.42, 0.08, 0.3, M.black, 0, 0.17, 0.1), ...[-0.1, 0, 0.1].map((x, i) => loose(box(0.05, 0.26, 0.2, F.book[i], w * 0.33 + x, 0.27, 0)))),
  fireplace: () => group(box(2, 1.15, 0.5, M.concrete, 0, 0.575, -0.05), box(1.1, 0.75, 0.2, M.black, 0, 0.4, 0.15), box(2.2, 0.1, 0.66, M.white, 0, 1.2, 0), box(2.1, 0.05, 0.7, M.dark, 0, 0.025, 0.05), ...[0, 1, 2].map(i => rot(tube(0.06, 0.06, 0.7, wood().dark, 0, 0.12 + (i === 2 ? 0.1 : 0), 0.22 + i * 0.05 - 0.05, 8), 0, i * 0.4, Math.PI / 2)), ...[-0.18, 0, 0.18].map(x => at(new T.Mesh(new T.ConeGeometry(0.1, 0.36 - Math.abs(x), 8), F.fire), x, 0.36, 0.26))),
  piano: () => { const s = new T.Shape([[-0.8, -0.5], [0.8, -0.5], [0.8, 0.1], [0.4, 0.5], [0.1, 0.75], [-0.5, 0.75], [-0.8, 0.5]].map(p => new T.Vector2(...p))), b = new T.Mesh(new T.ExtrudeGeometry(s, { depth: 0.26, bevelSize: 0.02, bevelThickness: 0.02 }).rotateX(-Math.PI / 2), M.black); b.position.y = 0.62; b.castShadow = true; return group(b, box(1.4, 0.04, 0.24, M.white, 0, 0.78, 0.62), ...Array.from({ length: 11 }, (_, i) => box(0.05, 0.03, 0.14, M.black, -0.6 + i * 0.12, 0.81, 0.58)), box(1.56, 0.1, 0.3, M.black, 0, 0.71, 0.62), box(0.6, 0.35, 0.03, M.black, 0, 1.05, 0.4), ...[[-0.6, 0.4], [0.6, 0.4], [-0.2, -0.5]].map(([x, z]) => tube(0.06, 0.04, 0.64, M.black, x, 0.32, z))) },
  globe: W => group(tube(0.03, 0.22, 0.4, W.dark, 0, 0.2, 0), ball(0.26, M.porcelain, 0, 0.66, 0), rot(ring(0.29, 0.015, F.brass, 0, 0.66, 0), 0, 0, 0.4), ball(0.12, M.leaf, 0.14, 0.72, 0.14), ball(0.1, M.leaf, -0.16, 0.62, 0.12)),
  toilet: () => group(turn([[0, 0], [0.16, 0], [0.13, 0.15], [0.23, 0.38], [0.24, 0.42], [0, 0.42]], M.white, 0, 0, 0.08), tube(0.24, 0.24, 0.04, M.white, 0, 0.45, 0.08), box(0.46, 0.4, 0.18, M.white, 0, 0.62, -0.27), box(0.06, 0.02, 0.06, M.steel, 0, 0.83, -0.27)),
  tub: () => group(...[-1, 1].flatMap(s => [cushion(1.9, 0.55, 0.12, M.white, 0, 0.3, s * 0.39), cushion(0.12, 0.55, 0.9, M.white, s * 0.89, 0.3, 0)]), box(1.7, 0.06, 0.7, M.white, 0, 0.12, 0), box(1.7, 0.02, 0.7, F.water, 0, 0.42, 0), tube(0.02, 0.02, 0.3, M.steel, -0.85, 0.7, 0), ball(0.07, M.yellow, 0.3, 0.47, 0.1), ball(0.045, M.yellow, 0.36, 0.55, 0.1)),
  basin: () => group(box(0.98, 0.7, 0.5, M.white, 0, 0.43, 0), box(1, 0.08, 0.55, M.porcelain, 0, 0.82, 0), turn([[0, 0.01], [0.16, 0.02], [0.2, 0.04], [0.22, 0.04]], M.white, 0, 0.83, 0.03), tube(0.015, 0.015, 0.2, M.steel, 0, 0.94, -0.2), box(0.8, 0.8, 0.03, M.steel, 0, 1.5, -0.26)),
  washer: () => group(box(0.74, 0.9, 0.72, M.white, 0, 0.46, 0, 0.04), rot(ring(0.22, 0.04, M.steel, 0, 0.45, 0.37), 0), at(new T.Mesh(new T.CircleGeometry(0.21, 24), M.black), 0, 0.45, 0.375), box(0.3, 0.06, 0.02, M.dark, 0.15, 0.82, 0.365), tube(0.03, 0.03, 0.03, M.steel, -0.22, 0.82, 0.36)),
  gondola: (W, w, d, o) => group(shelf(w), stock(w, o.row || 0)),
  display: (W, w, d) => group(box(w, 0.46, d, W.dark, 0, 0.25, 0, 0.01), ...[0.1, 0.25, 0.4].flatMap(y => [box(w + 0.02, 0.12, d + 0.02, W.light, 0, y, 0, 0.01)]), box(w + 0.04, 0.04, d + 0.04, W.light, 0, 0.5, 0, 0.01)),
  winerack: (W, w) => {
    const o = group(box(w, 1.9, 0.04, W.dark, 0, 0.95, -0.2), ...[-1, 1].map(s => box(0.06, 1.9, 0.46, W.dark, s * (w / 2 - 0.03), 0.95, 0)), ...[0.08, 0.5, 0.95, 1.4, 1.87].map(y => box(w, 0.05, 0.46, W.light, 0, y, 0)))
    for (const y of [0.165, 0.585, 1.035, 1.485]) for (let x = -w / 2 + 0.2, n = 0; x < w / 2 - 0.15; x += n % 6 ? 0.15 : 0.34) { n++; for (const k of [0, 1]) if (!k || n % 6 && n % 6 < 5) o.add(loose(at(group(rot(tube(0.06, 0.06, 0.26, M.green2, 0, 0, -0.02, 10), Math.PI / 2), rot(tube(0.024, 0.024, 0.14, n % 2 ? M.red : F.brass, 0, 0, 0.17, 8), Math.PI / 2)), x + k * 0.075, y + k * 0.105, 0))) }
    return o
  },
  rack: (W, w) => { const o = group(...four(w / 2 - 0.05, 0.38, (x, z) => box(0.08, 2.2, 0.08, M.blue, x, 1.1, z))); for (const y of [0.12, 0.85, 1.55, 2.17]) o.add(box(w, 0.07, 0.86, M.orange, 0, y, 0)); for (let i = 0; i < w * 3; i++) { const s = 0.36 + (i * 7 % 5) * 0.05; o.add(loose(carton(s, (i % Math.floor(w)) - w / 2 + 0.6, [0.16, 0.89, 1.59][Math.floor(i / w)], (i % 2) * 0.1 - 0.05))) } return o },
  checkout: () => group(box(2.4, 0.84, 0.8, M.cream, 0, 0.42, 0, 0.02), box(1.4, 0.04, 0.5, M.black, -0.45, 0.89, 0), box(2.4, 0.06, 0.85, M.steel, 0, 0.87, 0), box(2.42, 0.12, 0.82, M.green, 0, 0.6, 0), box(0.2, 0.26, 0.06, M.dark, 0.95, 1.04, -0.2), tube(0.03, 0.03, 1.2, M.steel, 1.1, 1.5, -0.3), box(0.32, 0.32, 0.08, M.lampOn, 1.1, 2.1, -0.3)),
  produce: (W, w) => { const o = group(box(w, 0.5, 1, W.dark, 0, 0.25, 0), box(w, 0.08, 1.06, W.light, 0, 0.52, 0), box(w, 0.3, 0.06, W.light, 0, 0.64, 0.5), box(w, 0.4, 0.06, W.light, 0, 0.68, -0.5), box(w - 0.1, 0.12, 0.95, M.leaf, 0, 0.6, 0)); for (let i = 0; i < w * 14; i++) { const a = (i % 7) / 7 - 0.43, x = -w / 2 + 0.2 + Math.floor(i / 7) * 0.5; o.add(loose(ball(0.085, F.fruit[Math.floor(x * 2 + 10) % 3], x + (i % 2) * 0.14, 0.72, a * 0.9))) } return o },
  cooler: (W, w) => {
    const o = group(box(w, 2.1, 0.06, M.white, 0, 1.05, -0.4), ...[-1, 1].map(s => box(0.06, 2.1, 0.86, M.white, s * (w / 2 - 0.03), 1.05, 0)), box(w, 0.3, 0.88, M.blue, 0, 1.95, 0), box(w, 0.25, 0.86, M.white, 0, 0.125, 0), ...[0.28, 0.72, 1.16, 1.6].map(y => box(w - 0.1, 0.03, 0.7, F.ice, 0, y, -0.03)))
    for (const [k, y] of [0.295, 0.735, 1.175].entries()) for (let i = 0; i < w * 6; i++) o.add(loose(turn([[0, 0], [0.055, 0], [0.055, 0.17], [0.022, 0.25], [0.022, 0.3], [0, 0.3]], [F.fruit[0], F.fruit[1], F.fruit[2], F.water][(Math.floor(i / 3) + k) % 4], -w / 2 + 0.2 + i * 0.155, y, 0.2)))
    for (let i = 0; i < 2; i++) o.add(box(w / 2 - 0.08, 1.5, 0.02, M.glass, (i - 0.5) * (w / 2 - 0.02), 1.03, 0.42), box(0.03, 0.5, 0.05, M.steel, (i - 0.5) * 0.2, 1.05, 0.45), ...[0.27, 1.79].map(y => box(w / 2 - 0.06, 0.04, 0.04, M.steel, (i - 0.5) * (w / 2 - 0.02), y, 0.43)))
    return o
  },
  sign: (W, w, d, o) => { const m = new T.MeshLambertMaterial({ map: tex.label(o.text) }), p = y => { const a = new T.Mesh(new T.PlaneGeometry(1.5, 0.42), m); a.position.set(0, 2.5, y ? -0.032 : 0.032); a.rotation.y = y; return a }; return group(box(1.56, 0.48, 0.06, M.white, 0, 2.5, 0), p(0), p(Math.PI), ...[-0.6, 0.6].map(x => tube(0.008, 0.008, 0.3, M.steel, x, 2.86, 0, 6))) },
  vending: () => group(box(1, 1.95, 0.78, M.redcar, 0, 0.975, 0, 0.04), box(0.6, 1.2, 0.03, M.screen, -0.14, 1.2, 0.39), box(0.16, 0.5, 0.03, M.dark, 0.36, 1.2, 0.4), box(0.6, 0.18, 0.03, M.black, -0.14, 0.35, 0.4), ...Array.from({ length: 15 }, (_, i) => loose(tube(0.05, 0.05, 0.16, F.fruit[i % 3], -0.34 + (i % 5) * 0.1, 0.8 + Math.floor(i / 5) * 0.35, 0.42, 10)))),
  crate: (W, w, d, o) => carton(w, 0, 0, 0, o.h || 0.8), pallet: W => group(...[-0.45, -0.15, 0.15, 0.45].map(x => box(0.22, 0.03, 1.2, W.light, x, 0.13, 0)), ...[-0.5, 0, 0.5].map(z => box(1.2, 0.1, 0.1, W.light, 0, 0.06, z)), ...[[0.56, -0.29, 0.15, -0.29], [0.56, 0.29, 0.15, -0.29], [0.56, -0.29, 0.15, 0.29], [0.56, 0.29, 0.15, 0.29], [0.5, -0.27, 0.62, 0], [0.5, 0.27, 0.62, 0.05]].map(c => loose(carton(...c)))),
  cart: () => { const o = group(); for (let i = 0; i < 7; i++) o.add(...[-1, 1].map(s => tube(0.01, 0.01, 0.4, M.steel, s * 0.27, 0.72, -0.42 + i * 0.14, 6))); for (const y of [0.52, 0.72, 0.92]) o.add(...[-1, 1].flatMap(s => [box(0.015, 0.015, 0.9, M.steel, s * 0.27, y, 0), box(0.54, 0.015, 0.015, M.steel, 0, y, s * 0.45)])); o.add(box(0.54, 0.015, 0.9, M.iron, 0, 0.52, 0), box(0.6, 0.05, 0.05, M.red, 0, 0.98, -0.5), box(0.5, 0.03, 0.8, M.steel, 0, 0.22, 0), ...four(0.24, 0.38, (x, z) => rot(tube(0.07, 0.07, 0.04, M.rubber, x, 0.08, z, 12), 0, 0, Math.PI / 2))); return o },
  pedestal: () => group(box(0.6, 0.1, 0.6, M.white, 0, 0.05, 0, 0.02), tube(0.2, 0.24, 0.72, M.white, 0, 0.45, 0), box(0.58, 0.1, 0.58, M.white, 0, 0.85, 0, 0.02)), dais: () => group(box(1.8, 0.12, 1.8, M.redcar, 0, 0.06, 0), box(1.4, 0.1, 1.4, M.white, 0, 0.17, 0), ...four(0.85, 0.85, (x, z) => tube(0.03, 0.04, 0.7, F.brass, x, 0.35, z))),
  column: () => group(box(0.78, 0.2, 0.78, M.white, 0, 0.1, 0), tube(0.27, 0.31, 2.7, M.white, 0, 1.5, 0, 18), box(0.78, 0.2, 0.78, M.white, 0, 2.9, 0)),
  armor: () => group(box(0.65, 0.12, 0.65, wood().dark, 0, 0.06, 0), ...[-1, 1].flatMap(s => [tube(0.1, 0.08, 0.7, M.steel, s * 0.13, 0.5, 0), tube(0.07, 0.06, 0.5, M.steel, s * 0.32, 1.15, 0), ball(0.13, M.steel, s * 0.28, 1.42, 0)]), tube(0.24, 0.16, 0.6, M.steel, 0, 1.15, 0), loose(at(group(ball(0.16, M.steel, 0, 0, 0, 1.15), box(0.2, 0.03, 0.06, M.black, 0, 0.03, 0.14), ball(0.06, M.red, 0, 0.22, -0.04, 1.6)), 0, 1.65, 0)), loose(box(0.04, 1.3, 0.02, M.steel, 0.38, 0.8, 0.2))),
  grill: () => group(rot(tube(0.36, 0.36, 0.95, M.black, 0, 0.72, 0, 20), 0, 0, Math.PI / 2), box(0.98, 0.03, 0.58, M.iron, 0, 0.9, 0), ...four(0.4, 0.22, (x, z) => tube(0.025, 0.025, 0.6, M.dark, x, 0.3, z, 8)), box(0.3, 0.03, 0.5, wood().light, -0.64, 0.78, 0)),
  trampoline: () => group(tube(1.1, 1.1, 0.03, M.black, 0, 0.46, 0, 32), rot(ring(1.13, 0.06, M.blue, 0, 0.47, 0), Math.PI / 2), ...Array.from({ length: 6 }, (_, i) => tube(0.03, 0.03, 0.46, M.steel, Math.cos(i * 1.05) * 1.1, 0.23, Math.sin(i * 1.05) * 1.1, 8))),
  doghouse: W => group(box(0.95, 0.62, 1.05, M.red, 0, 0.31, 0), box(0.4, 0.44, 0.02, M.black, 0, 0.25, 0.53), ...[-1, 1].map(s => rot(box(0.72, 0.05, 1.2, W.dark, s * 0.27, 0.77, 0), 0, 0, -s * 0.62))),
  pool: () => group(rot(ring(1.1, 0.14, M.yellow, 0, 0.16, 0), Math.PI / 2), rot(ring(1.1, 0.1, M.blue, 0, 0.27, 0), Math.PI / 2), tube(1.1, 1.1, 0.02, F.water, 0, 0.2, 0, 30), ball(0.16, M.white, 0.3, 0.28, 0.2)),
  car: (W, w, d, o, n) => car(F.car[n % 4]), mailbox: W => group(box(0.1, 0.9, 0.1, W.dark, 0, 0.45, 0), box(0.3, 0.28, 0.5, M.blue, 0, 1.02, 0, 0.08), box(0.02, 0.18, 0.08, M.red, 0.17, 1.14, 0.1)),
  bin: () => group(tube(0.32, 0.26, 0.82, M.steel, 0, 0.41, 0), turn([[0, 0.14], [0.2, 0.1], [0.34, 0.02], [0.34, 0]], M.steel, 0, 0.82, 0), rot(ring(0.06, 0.015, M.iron, 0, 0.97, 0), 0)),
  fountain: () => { const o = group(turn([[1.2, 0], [1.5, 0], [1.5, 0.5], [1.55, 0.55], [1.3, 0.55], [1.3, 0.3], [0, 0.3]], M.concrete), tube(1.3, 1.3, 0.02, F.water, 0, 0.44, 0, 32), turn([[0, 0], [0.3, 0], [0.16, 0.3], [0.13, 0.8], [0.7, 1.05], [0.72, 1.1], [0, 1]], M.concrete, 0, 0.3, 0), tube(0.64, 0.64, 0.02, F.water, 0, 1.36, 0, 24), turn([[0, 0], [0.12, 0], [0.08, 0.5], [0.3, 0.7], [0, 0.68]], M.concrete, 0, 1.35, 0)); for (let i = 0; i < 10; i++) o.add(tube(0.02, 0.04, 0.9, F.water, Math.cos(i * 0.628) * 0.75, 0.88, Math.sin(i * 0.628) * 0.75, 6)); return o },
  plant: () => { const o = group(tube(0.22, 0.16, 0.36, M.tomato, 0, 0.18, 0), tube(0.2, 0.2, 0.02, M.dark, 0, 0.36, 0)); for (let i = 0; i < 11; i++) { const a = i * 2.4, l = rot(ball(0.07, M.leaf, Math.cos(a) * (0.1 + i * 0.012), 0.68 + (i % 4) * 0.14, Math.sin(a) * (0.1 + i * 0.012)), Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); l.scale.set(1, 4, 0.45); o.add(l) } return o },
  floorlamp: () => group(tube(0.17, 0.19, 0.03, M.dark, 0, 0.015, 0), tube(0.015, 0.015, 1.5, M.dark, 0, 0.76, 0), tube(0.13, 0.22, 0.28, M.cream, 0, 1.6, 0), ball(0.08, M.lampOn, 0, 1.52, 0)),
  rug: (W, w, d) => { F.rug ||= std(0xffffff, 0.95, { map: tex.rug() }); const o = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), F.rug); o.position.y = 0.038; return group(o) }, mat: () => group(box(1.1, 0.02, 0.6, M.dark, 0, 0.04, 0), box(0.95, 0.02, 0.45, F.carton, 0, 0.045, 0)),
  bollard: () => group(tube(0.11, 0.11, 0.8, M.yellow, 0, 0.4, 0), tube(0.115, 0.115, 0.12, M.black, 0, 0.6, 0)), hedge: (W, w) => group(box(w - 0.15, 0.85, 0.6, M.leaf, 0, 0.43, 0, 0.1)), tree: () => group(),
}
// 진열대 상품. 같은 상품을 서너 개씩 줄 맞춰 세운다 [모양, 폭, 높이, 두께]
const PACK = [
  [['bag', 0.24, 0.31, 0.12], ['bag', 0.22, 0.28, 0.12], ['box', 0.2, 0.26, 0.1], ['can', 0.18, 0.3]],
  [['bag', 0.26, 0.2, 0.1], ['box', 0.24, 0.24, 0.12], ['bag', 0.24, 0.22, 0.1], ['cup', 0.2, 0.2]],
  [['can', 0.15, 0.13], ['box', 0.17, 0.25, 0.08], ['box', 0.22, 0.33, 0.1], ['can', 0.14, 0.19]],
  [['box', 0.26, 0.33, 0.16], ['can', 0.13, 0.3], ['can', 0.26, 0.24], ['box', 0.16, 0.12, 0.14]],
]
function stock(w, row) {
  const m = F.goods ||= std(0xffffff, 0.6, { map: tex.goods() }), o = group()
  let k = row
  for (const s of [-1, 1]) for (let y = 0; y < 3; y++) for (let x = -w / 2 + 0.22; x < w / 2 - 0.4; x += 0.14) {
    const c = k++ % 4, [kind, pw, ph, pd] = PACK[row][c], n = 3 + k % 2
    for (let i = 0; i < n && x + pw < w / 2 - 0.16; i++, x += pw + 0.03) {
      const p = kind === 'can' || kind === 'cup' ? tube(pw / 2, pw / (kind === 'cup' ? 2.7 : 2), ph, m, 0, 0, 0, 12) : box(pw, ph, pd, m, 0, 0, 0, kind === 'bag' ? 0.045 : 0)
      const uv = p.geometry.attributes.uv; for (let q = 0; q < uv.count; q++) uv.setXY(q, (c + 0.02 + (pd ? uv.getX(q) : Math.max(0, Math.min(1, uv.getX(q) * 2 - 0.5))) * 0.96) / 4, (3 - row + 0.02 + uv.getY(q) * 0.96) / 4)
      o.add(loose(at(p, x + pw / 2, 0.22 + y * 0.48 + ph / 2, s * 0.27, (s < 0 ? Math.PI : 0) + (pd ? 0 : Math.PI))))
    }
  }
  return o
}
function counter(w) {
  const o = group(box(w, 0.78, 0.82, M.cream, 0, 0.47, -0.02, 0.01), box(w + 0.02, 0.06, 0.92, M.concrete, 0, 0.89, 0), box(w - 0.04, 0.1, 0.74, M.dark, 0, 0.05, -0.02)), n = Math.max(1, Math.round(w / 0.5))
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const x = (i + 0.5) / n * w - w / 2; o.add(box(w / n - 0.04, 0.6, 0.02, M.white, x, 0.45, s * 0.41 - 0.02, 0.008), box(0.12, 0.02, 0.03, M.steel, x, 0.68, s * 0.43 - 0.02, 0.008)) }
  return o
}
function carton(s, x, y, z, h = s * 0.8) { return at(group(box(s, h, s, F.carton, 0, h / 2, 0, 0.01), box(s + 0.005, 0.005, 0.07, F.tape, 0, h, 0), box(0.07, h * 0.3, s + 0.006, F.tape, 0, h * 0.85, 0)), x, y, z) }
function car(paint) {
  const side = (pts, w, m) => { const g = new T.ExtrudeGeometry(new T.Shape(pts.map(p => new T.Vector2(...p))), { depth: w, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 3 }); g.translate(0, 0, -w / 2).rotateY(-Math.PI / 2); const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o }
  const o = group(side([[-2, 0.3], [2, 0.3], [2, 0.62], [1.85, 0.74], [0.8, 0.8], [-1.5, 0.82], [-2, 0.72]], 1.6, paint), side([[0.8, 0.8], [0.1, 1.28], [-1, 1.3], [-1.65, 0.82]], 1.36, M.black), side([[0.08, 1.24], [0.02, 1.34], [-0.98, 1.35], [-1.05, 1.26]], 1.36, paint))
  for (const z of [-1.25, 1.25]) for (const x of [-0.8, 0.8]) o.add(at(group(rot(tube(0.31, 0.31, 0.2, M.rubber, 0, 0, 0, 24), 0, 0, Math.PI / 2), rot(tube(0.18, 0.18, 0.22, M.steel, 0, 0, 0, 14), 0, 0, Math.PI / 2)), x, 0.31, z))
  for (const x of [-0.6, 0.6]) o.add(box(0.36, 0.13, 0.06, M.lampOn, x, 0.6, 2.05), box(0.36, 0.12, 0.06, M.redOn, x, 0.62, -2.05))
  o.add(box(1.7, 0.14, 0.12, M.dark, 0, 0.36, 2.05), box(1.7, 0.14, 0.12, M.dark, 0, 0.36, -2.05), box(0.5, 0.13, 0.02, M.white, 0, 0.5, -2.08))
  return o
}
// 열리는 부분. lid.userData.move(0~1)로 움직인다
function lidOf(t) {
  const W = wood(), o = group()
  if (t.kind === 'fridge') {
    o.position.set(-0.46, 0, 0.36); o.add(box(0.92, 1.86, 0.08, M.white, 0.46, 1, 0.04, 0.03), box(0.04, 0.9, 0.05, M.steel, 0.82, 1.1, 0.11), box(0.09, 0.09, 0.01, M.red, 0.4, 1.5, 0.085), box(0.12, 0.15, 0.01, M.yellow, 0.25, 1.35, 0.085))
    o.userData.move = k => { o.rotation.y = -k * 2 }
  } else if (t.kind === 'wardrobe') {
    const doors = [-1, 1].map(s => { const d = group(box(t.w / 2 - 0.02, 1.88, 0.04, W.dark, -s * t.w / 4, 0, 0), box(t.w / 2 - 0.22, 1.5, 0.05, W.light, -s * t.w / 4, 0, 0), ball(0.03, F.brass, -s * (t.w / 2 - 0.1), 0, 0.05)); d.position.set(s * t.w / 2, 1.06, 0.36); o.add(d); return d })
    o.userData.move = k => doors.forEach((d, i) => { d.rotation.y = (i ? 1 : -1) * k * 1.8 })
  } else if (t.kind === 'freezer') {
    o.add(box(t.w - 0.1, 0.03, 0.9, M.glass, 0, 0.83, 0), box(t.w - 0.1, 0.05, 0.06, M.blue, 0, 0.84, 0.42)); o.userData.move = k => { o.position.z = -k * 0.5 }
  } else {
    const cab = t.kind === 'cabinet', h = cab ? 1.15 : 0.88, rows = 3, cols = cab ? 1 : 2, fh = (h - 0.2) / rows, fw = (t.w - 0.08) / cols, x = cab ? 0 : -fw / 2, y = h - 0.1 - fh * (cab ? 1.5 : 0.5), m = cab ? M.steel : W.dark
    o.add(at(drawer(fw - 0.03, fh - 0.03, m), x, y, 0), box(fw - 0.08, 0.02, 0.4, m, x, y - fh * 0.35, -0.2), ...[-1, 1].map(s => box(0.02, fh * 0.6, 0.4, m, x + s * (fw / 2 - 0.05), y - fh * 0.1, -0.2)))
    o.userData.move = k => { o.position.z = 0.285 + k * 0.32 }
  }
  o.userData.move(0)
  return group(o)
}
export function buildThing(t) {
  const def = KINDS[t.kind](t.opt), lid = t.holds ? lidOf(t) : null
  return { base: MAKE[t.kind](wood(), def.w, def.d, t.opt, t.id), lid, move: lid?.children[0].userData.move }
}
export const doorLeaf = () => { const o = group(box(0.94, 2.1, 0.07, wood().dark, 0.47, 1.06, 0, 0.015), ...[0.55, 1.5].map(y => box(0.66, y > 1 ? 0.75 : 0.6, 0.085, wood().light, 0.47, y, 0, 0.01)), ...[-1, 1].map(s => ball(0.04, F.brass, 0.85, 1, s * 0.07))); return o }
export const radio = () => group(box(0.42, 0.24, 0.16, M.red, 0, 0.13, 0, 0.04), ...[-1, 1].map(s => rot(tube(0.07, 0.07, 0.02, M.dark, s * 0.11, 0.13, 0.085), Math.PI / 2)), box(0.1, 0.05, 0.01, M.lampOn, 0, 0.2, 0.085), rot(tube(0.006, 0.006, 0.35, M.steel, 0.17, 0.4, 0, 6), 0, 0, -0.3), rot(ring(0.14, 0.012, M.dark, 0, 0.24, 0), 0))
// 어두운 곳에서도 보이게 빛나는 큼직한 벽 스위치. userData.set(켜짐)
export const wallSwitch = () => {
  const lever = box(0.11, 0.2, 0.09, M.yellow, 0, 1.06, 0.07, 0.02), on = ball(0.035, std(0xffd86a, 0.5, { emissive: 0xffb020, emissiveIntensity: 2 }), 0, 1.25, 0.05), off = ball(0.035, std(0x6fff9a, 0.5, { emissive: 0x30ff70, emissiveIntensity: 2 }), 0, 1.25, 0.05)
  const o = group(box(0.42, 0.6, 0.05, M.black, 0, 1.1, 0.01, 0.02), box(0.36, 0.54, 0.05, M.white, 0, 1.1, 0.025, 0.02), box(0.16, 0.28, 0.02, M.dark, 0, 1.06, 0.05, 0.01), lever, on, off)
  o.userData.set = lit => { lever.rotation.x = lit ? -0.4 : 0.4; lever.position.y = lit ? 1.1 : 1.02; on.visible = lit; off.visible = !lit }
  o.userData.set(true); return o
}
export const plate = () => group(turn([[0, 0.01], [0.17, 0.012], [0.26, 0.035], [0.27, 0.03], [0.18, 0], [0, 0]], M.white))
