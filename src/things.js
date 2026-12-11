// 가구 목록: 크기, 부딪히는 상자, 윗면 높이, 수납 위치. (그림은 furniture.js)
// 상자: [x0, x1, y0, y1, z0, z1]  앞면은 +z
const solid = (w, d, h, more = {}) => ({ w, d, top: h, boxes: [[-w / 2, w / 2, 0, h, -d / 2, d / 2]], ...more })
const slab = (w, d, h) => ({ w, d, top: h, boxes: [[-w / 2, w / 2, h - 0.12, h, -d / 2, d / 2]] })
const seat = (w, d, h, back, t) => ({ w, d, top: h, boxes: [[-w / 2, w / 2, 0, h, -d / 2, d / 2], [-w / 2, w / 2, 0, back, -d / 2, -d / 2 + t]] })

export const KINDS = {
  counter: o => solid(o.w || 2, o.d || 0.9, 0.92), sink: o => solid(o.w || 2, 0.9, 0.92), stove: () => solid(0.95, 0.9, 0.92),
  fridge: () => solid(0.95, 0.85, 1.95, { holds: [[-0.18, 0.5, 0.2], [0.18, 0.5, 0.2], [0, 1, 0.2], [-0.2, 1, 0.2]] }),
  dresser: o => solid(o.w || 1.6, 0.6, 0.88, { holds: [[-0.25, 0.6, 0.46], [0.25, 0.6, 0.46]] }), cabinet: () => solid(0.6, 0.6, 1.15, { holds: [[0, 0.75, 0.46]] }),
  wardrobe: o => solid(o.w || 1.8, 0.75, 2.05, { holds: [[-0.3, 0.14, 0.15], [0.3, 0.14, 0.15]] }), freezer: o => solid(o.w || 2, 1, 0.85, { holds: [[-0.55, 0.62, 0.15], [0, 0.62, 0.15], [0.55, 0.62, 0.15]] }),
  table: o => slab(o.w || 2, o.d || 1.4, 0.78), desk: o => slab(o.w || 1.8, o.d || 0.85, 0.78), console: o => slab(o.w || 1.2, 0.45, 0.82), coffee: o => solid(o.w || 1.4, 0.8, 0.44), picnic: () => slab(2.2, 1, 0.78),
  chair: () => seat(0.5, 0.5, 0.47, 0.98, 0.08), sofa: o => seat(o.w || 2.6, 1, 0.46, 0.88, 0.3), armchair: () => seat(1.05, 0.95, 0.46, 0.88, 0.28), bench: o => solid(o.w || 1.6, 0.5, 0.46),
  bed: o => ({ w: o.w || 2, d: 2.2, top: 0.6, boxes: [[-(o.w || 2) / 2, (o.w || 2) / 2, 0, 0.6, -1.1, 1.1], [-(o.w || 2) / 2, (o.w || 2) / 2, 0, 1.1, -1.1, -1]] }),
  nightstand: () => solid(0.6, 0.55, 0.58), bookshelf: o => solid(o.w || 1.8, 0.5, 2.1), tvstand: o => solid(o.w || 2.2, 0.6, 0.52), fireplace: () => solid(2, 0.6, 1.25), piano: () => solid(1.7, 1.5, 1), globe: () => solid(0.6, 0.6, 0.95),
  toilet: () => solid(0.5, 0.75, 0.48), tub: () => solid(1.9, 0.9, 0.58), basin: () => solid(1, 0.55, 0.86), washer: () => solid(0.75, 0.75, 0.92),
  gondola: o => ({ w: o.w || 5, d: 1, top: 1.55, boxes: [[-(o.w || 5) / 2, (o.w || 5) / 2, 0, 1.55, -0.5, 0.5]] }), rack: o => solid(o.w || 3, 0.9, 2.2), checkout: () => solid(2.4, 0.85, 0.92), produce: o => solid(o.w || 2.4, 1.1, 0.8), vending: () => solid(1, 0.8, 1.95),
  crate: o => solid(o.w || 0.9, o.w || 0.9, o.h || 0.8), pallet: () => solid(1.2, 1.2, 1.1), cart: () => solid(0.6, 0.95, 0.95),
  pedestal: () => solid(0.6, 0.6, 0.9), dais: () => solid(1.8, 1.8, 0.22), column: () => solid(0.8, 0.8, 3.1), armor: () => solid(0.7, 0.7, 1.9),
  grill: () => solid(1, 0.6, 0.92), trampoline: () => solid(2.4, 2.4, 0.5, { bounce: true }), doghouse: () => solid(1, 1.1, 0.95), pool: () => solid(2.4, 2.4, 0.3), car: () => ({ w: 1.8, d: 4.1, top: 1.4, boxes: [[-0.9, 0.9, 0, 0.82, -2.05, 2.05], [-0.75, 0.75, 0, 1.4, -1.3, 0.75]] }),
  mailbox: () => solid(0.35, 0.5, 1.15), bin: () => solid(0.65, 0.65, 0.95), fountain: () => solid(3, 3, 0.55), plant: () => solid(0.5, 0.5, 0.5), hedge: o => solid(o.w || 3, 0.8, 1), tree: () => solid(0.5, 0.5, 3), streetbench: () => seat(1.7, 0.55, 0.46, 0.88, 0.1),
  display: o => solid(o.w || 1, o.d || 0.8, 0.52), winerack: o => solid(o.w || 4, 0.46, 1.9),
  cooler: o => solid(o.w || 2.4, 0.9, 2.1), sign: () => ({ w: 1.6, d: 0.1, top: 0, boxes: [] }),
  rug: o => ({ w: o.w || 3, d: o.d || 2, top: 0, boxes: [] }), floorlamp: () => ({ w: 0.4, d: 0.4, top: 0, tall: 1.6, boxes: [] }), mat: () => ({ w: 1.1, d: 0.6, top: 0, boxes: [] }), bollard: () => solid(0.25, 0.25, 0.8),
}
// 어질러지는 가구. 모델에 떨어질 것이 따로 없으면 [파편 종류, 개수]를 더 뿌린다
export const MESS = {
  bookshelf: null, desk: ['paper', 10], console: ['paper', 3], coffee: ['paper', 4], cabinet: ['paper', 12], nightstand: ['paper', 4], tvstand: null, piano: ['paper', 10], picnic: null, mailbox: ['paper', 10],
  dresser: ['cloth', 8], wardrobe: null, washer: ['cloth', 6], bed: ['feather', 26], sofa: ['feather', 14], armchair: ['feather', 10], table: null, counter: null, sink: null, stove: null, winerack: null, gondola: null, display: null, rack: null, pallet: null, crate: null,
  produce: null, cooler: null, vending: null, cart: null, bin: ['trash', 14], plant: ['soil', 14], hedge: ['leaf', 18], fireplace: ['soil', 12], chair: null, floorlamp: null, bench: null, streetbench: null, fridge: null, pedestal: null, armor: null, globe: null, grill: ['soil', 10], doghouse: null,
}
// 돌진하면 통째로 엎어지는 가구
export const TOPPLE = new Set('chair armchair sofa bench streetbench table desk console coffee picnic nightstand dresser cabinet wardrobe bookshelf tvstand fridge gondola rack winerack cooler vending display crate pallet cart pedestal armor globe plant bin floorlamp grill mailbox doghouse washer'.split(' '))
// 돌린 뒤의 좌표. r: 0 남쪽(+z), 1 동쪽(+x), 2 북쪽, 3 서쪽을 바라본다
export const spin = (r, x, z) => [[x, z], [z, -x], [-x, -z], [-z, x]][r]
