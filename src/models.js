// 캐릭터, 훔칠 물건, 소품 모델
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { cap, ell, sdfGeometry, rig } from './sdf.js'
import { tex, rnd } from './textures.js'

// 반짝이는 재질만 무거운 물리 기반 재질을 쓴다
export const std = (color, roughness = 0.75, o = {}) => o.metalness || roughness < 0.3 ? new T.MeshStandardMaterial({ color, roughness, ...o }) : new T.MeshLambertMaterial({ color, ...o })
const shiny = { metalness: 1 }
export const M = {
  white: std(0xf2efe8, 0.45), cream: std(0xe9ddc4), black: std(0x16161b, 0.35), eye: std(0x0c0a09, 0.05), eyeshine: std(0xe8c64a, 0.5, { emissive: 0xffc02e, emissiveIntensity: 0.9 }), dark: std(0x2b2d33, 0.6), red: std(0xc23b30, 0.4), redcar: std(0xb8261f, 0.22, { metalness: 0.3 }),
  steel: std(0xb9c0c6, 0.28, shiny), iron: std(0x555b63, 0.45, shiny), gold: std(0xffc23a, 0.2, shiny), rubber: std(0x1b1c20, 0.9), blue: std(0x2f5fa8, 0.6), yellow: std(0xf2b928, 0.45), orange: std(0xdf7a2b, 0.7),
  skin: std(0xd9a07a, 0.65), hair: std(0x4a2c1a, 0.9), leaf: std(0x3f7d35, 0.85), green: std(0x1f6b55, 0.5, { metalness: 0.25 }), green2: std(0x174f40, 0.55, { metalness: 0.25 }), bun: std(0xc98538, 0.55), meat: std(0x4d2a18, 0.8), cheese: std(0xffb41f, 0.5), tomato: std(0xd23b26, 0.4),
  cloth: std(0x4b6f86, 0.95), cloth2: std(0x9c4a45, 0.95), sheet: std(0xe8e4da, 0.95), glass: std(0xa9d8ea, 0.06, { transparent: true, opacity: 0.28, depthWrite: false }), lampOn: std(0xfff0c8, 0.5, { emissive: 0xffc878, emissiveIntensity: 2.2 }), redOn: std(0xff5040, 0.5, { emissive: 0xff2010, emissiveIntensity: 1.6 }),
  screen: std(0x2a6f9a, 0.15, { emissive: 0x2a8fd0, emissiveIntensity: 0.9 }), gem: new T.MeshStandardMaterial({ color: 0xff3d8b, roughness: 0.04, metalness: 0.35, flatShading: true, emissive: 0x8a0a3c, emissiveIntensity: 0.55 }),
  porcelain: std(0x2f7fb5, 0.15), concrete: std(0x8d8f90, 0.95),
}
let woods
export const wood = () => woods ||= { light: std(0xffffff, 0.6, { map: tex.grainy() }), dark: std(0x8a6250, 0.55, { map: tex.grainy() }) }

const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o }
export const box = (w, h, d, m, x, y, z, r = 0.03) => mesh(r < 0.025 ? new T.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, r > 0.05 ? 2 : 1, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m, x, y, z)
export const ball = (r, m, x, y, z, sy = 1) => { const o = mesh(new T.SphereGeometry(r, 20, 14), m, x, y, z); o.scale.y = sy; return o }
export const tube = (a, b, h, m, x, y, z, n = 20) => mesh(new T.CylinderGeometry(a, b, h, n), m, x, y, z)
export const ring = (r, t, m, x, y, z) => mesh(new T.TorusGeometry(r, t, 10, 28), m, x, y, z)
export const turn = (pts, m, x, y, z) => mesh(new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), 28), m, x, y, z)
export const group = (...kids) => { const g = new T.Group(); if (kids.length) g.add(...kids); return g }
const rot = (o, x = 0, y = 0, z = 0) => { o.rotation.set(x, y, z); return o }
export const at = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; return o }

// 움직이지 않는 모델을 재질별 한 덩어리로 합쳐 그리기 횟수를 줄인다
// userData.tag가 달린 부분은 나중에 hide(tag)로 그 부분만 지울 수 있다
export function bake(src) {
  src.updateMatrixWorld(true)
  const by = new Map(), tags = new Map()
  src.traverse(o => {
    if (!o.isMesh) return
    let g = o.geometry.clone().applyMatrix4(o.matrixWorld); if (g.index) g = g.toNonIndexed()
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k)
    if (!by.has(o.material)) by.set(o.material, [])
    by.get(o.material).push(g); o.geometry.dispose()
    let a = o; while (a && a.userData.tag == null) a = a.parent
    if (a) tags.set(g, a.userData.tag)
  })
  const parts = {}
  const out = group(...[...by].map(([m, gs]) => {
    const o = mesh(mergeGeometries(gs), m); o.castShadow = !m.transparent
    let n = 0
    for (const g of gs) { const c = g.attributes.position.count; if (tags.has(g)) (parts[tags.get(g)] ||= []).push([o, n * 3, c * 3]); n += c }
    return o
  }))
  out.userData.hide = tag => { for (const [o, at, len] of parts[tag] || []) { const p = o.geometry.attributes.position; p.array.fill(0, at, at + len); p.addUpdateRange(at, len); p.needsUpdate = true } }
  return out
}

/* ── 너구리 ── */
const side = f => [-1, 1].flatMap(f)
// 뼈: 0 몸통 1 머리 2~4 꼬리 5 왼앞 6 오른앞 7 왼뒤 8 오른뒤
const RB = [[-1, [0, 0.33, 0]], [0, [0, 0.47, 0.26]], [0, [0, 0.37, -0.28]], [2, [0, 0.42, -0.47]], [3, [0, 0.5, -0.64]], [0, [-0.12, 0.29, 0.17]], [0, [0.12, 0.29, 0.17]], [0, [-0.13, 0.28, -0.17]], [0, [0.13, 0.28, -0.17]]]
const RACCOON = [
  cap([0, 0.35, -0.17], [0, 0.36, 0.12], 0.205, 0.165, 0, 0.1), cap([0, 0.38, 0.13], [0, 0.49, 0.27], 0.15, 0.125, 0, 0.1),
  ell([0, 0.55, 0.36], [0.19, 0.155, 0.16], 1, 0.06), cap([0, 0.505, 0.44], [0, 0.49, 0.575], 0.085, 0.042, 1, 0.07),
  ...side(s => [
    ell([s * 0.115, 0.505, 0.38], [0.09, 0.07, 0.085], 1, 0.05), ell([s * 0.135, 0.695, 0.32], [0.062, 0.075, 0.032], 1, 0.035),
    cap([s * 0.115, 0.29, 0.17], [s * 0.12, 0.08, 0.19], 0.08, 0.052, s < 0 ? 5 : 6, 0.06), ell([s * 0.12, 0.04, 0.23], [0.058, 0.042, 0.085], s < 0 ? 5 : 6, 0.04),
    ell([s * 0.14, 0.27, -0.18], [0.095, 0.14, 0.13], s < 0 ? 7 : 8, 0.06), cap([s * 0.15, 0.2, -0.17], [s * 0.15, 0.07, -0.2], 0.075, 0.052, s < 0 ? 7 : 8, 0.05), ell([s * 0.15, 0.04, -0.15], [0.06, 0.042, 0.1], s < 0 ? 7 : 8, 0.04),
  ]),
  cap([0, 0.37, -0.3], [0, 0.43, -0.48], 0.08, 0.1, 2), cap([0, 0.43, -0.48], [0, 0.5, -0.64], 0.1, 0.105, 3), cap([0, 0.5, -0.64], [0, 0.6, -0.8], 0.105, 0.05, 4),
]
const NOISE = `
float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){return .5+.25*(sin(p.x+2.*sin(p.y*1.3))+sin(p.z*1.1+2.*sin(p.x*.9+p.y)));}
float blob(vec2 p,vec2 r){return 1.-smoothstep(.75,1.15,length(p/r));}`
const FUR = `
vec3 coat(vec3 p){
  float ax=abs(p.x),n=n3(p*38.);p+=.004*sin(p.yzx*190.+3.*sin(p.zxy*120.));
  vec3 c=mix(vec3(.17,.155,.145),vec3(.36,.33,.3),n)*mix(.8,1.25,smoothstep(.2,.5,p.y));
  c=mix(c,vec3(.62,.56,.48),(1.-smoothstep(.2,.3,p.y))*(1.-smoothstep(.07,.13,ax))*step(-.3,p.z));
  c=mix(c,vec3(.035,.03,.028),1.-smoothstep(.1,.19,p.y));
  if(p.z<-.34){float t=length(p.yz-vec2(.37,-.3));float s=smoothstep(-.25,.25,sin(t*52.-1.2));c=mix(vec3(.04,.034,.03),vec3(.5,.45,.4),s);if(p.z<-.74)c=vec3(.03);}
  if(p.z>.2&&p.y>.39){
    vec3 w=vec3(.86,.82,.74);
    if(p.z>.3){
      c=mix(c,w,blob(vec2(ax-.1,p.y-.618),vec2(.105,.034)));
      c=mix(c,w,blob(vec2(ax-.14,p.y-.49),vec2(.085,.05)));
      c=mix(c,vec3(.022,.018,.016),blob(vec2(ax-.1,p.y-.553+(ax-.1)*.55),vec2(.105,.047)));
      c=mix(c,w,smoothstep(.44,.49,p.z)*smoothstep(.018,.03,ax)*(1.-smoothstep(.53,.545,p.y)));
      c=mix(c,vec3(.09,.075,.065),(1.-smoothstep(.016,.03,ax))*smoothstep(.49,.51,p.y)*smoothstep(.4,.44,p.z));
      c=mix(c,w,(1.-smoothstep(.45,.475,p.y))*smoothstep(.38,.43,p.z));
    }
    if(p.y>.665&&ax>.06){float e=length((vec2(ax,p.y)-vec2(.135,.695))/vec2(.062,.075));c=mix(vec3(.05,.04,.036),w,smoothstep(.62,.82,e));}
  }
  return c;}`
const SUIT = `
vec3 coat(vec3 p){
  float ax=abs(p.x);vec3 c=vec3(.62,.17,.035);
  c*=.88+.24*n3(p*26.);
  if(p.y<.2)c=vec3(.05,.035,.025);
  else if(p.y<.235)c=vec3(.02);
  if(p.y>.4&&p.y<.45&&ax<.3)c=vec3(.95,.85,.35);
  if(ax<.28&&p.y>.86&&p.y<.92)c=vec3(.035,.025,.02);
  if(ax<.28&&p.y>1.16&&p.y<1.21)c=vec3(.95,.85,.35);
  if(ax<.008&&p.z>0.&&p.y>.9&&p.y<1.35)c*=.35;
  if((ax>.25&&p.y<.93)||(p.x<-.2&&p.z>.23&&p.y>.8&&p.y<1.2))c=vec3(.08,.07,.06);
  if(p.y>1.385)c=vec3(.66,.33,.19)*(.94+.1*n3(p*20.));
  if(p.y>1.385&&ax<.07&&p.z>.12&&p.y>1.5&&p.y<1.6)c=mix(c,vec3(.75,.24,.16),.45);
  if(p.y>1.57&&p.z<.04)c=vec3(.07,.035,.015);
  return c;}`
function coatMat(fn, tint, shell) {
  const m = std(0xffffff, shell ? 0.95 : 0.85)
  m.onBeforeCompile = s => {
    s.uniforms.uH = { value: shell || 0 }; s.uniforms.uTint = { value: new T.Color(tint) }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;uniform float uH;' + (shell ? 'attribute float fur;varying float vFur;' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=position;' + (shell ? 'vFur=fur;transformed+=(objectNormal+vec3(0.,-.45,-.35)*uH)*fur*uH;' : ''))
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;uniform float uH;uniform vec3 uTint;' + (shell ? 'varying float vFur;' : '') + NOISE + fn)
      .replace('#include <color_fragment>', (shell ? 'vec3 fc=vRest*vec3(105.);float fr=h3(floor(fc));if(vFur<.004||fr<uH*.92+.05||length(fract(fc)-.5)>.8-uH*.45)discard;' : '') + `diffuseColor.rgb=coat(vRest)*uTint*${shell ? 'mix(.42,.95,uH)' : '.45'};`)
  }
  m.customProgramCacheKey = () => fn.length + (shell ? 's' : 'b')
  return m
}
let raccoonGeo
function raccoonGeometry() {
  if (raccoonGeo) return raccoonGeo
  const g = raccoonGeo = sdfGeometry(RACCOON, [-0.3, -0.04, -0.94], [0.3, 0.84, 0.7], 0.024), p = g.attributes.position, fur = new Float32Array(p.count)
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), z = p.getZ(i)
    let f = 0.05
    if (z < -0.34) f = 0.075
    if (y < 0.18) f = 0.05 * Math.max(0, (y - 0.06) / 0.12)
    if (z > 0.3 && y > 0.39) f = z > 0.48 ? 0.004 : Math.abs(p.getX(i)) > 0.12 ? 0.045 : 0.022
    if (y > 0.67 && z > 0.2) f = 0.014
    fur[i] = f
  }
  g.setAttribute('fur', new T.BufferAttribute(fur, 1))
  return g
}
function hat(id) {
  if (id === 'ninja') return group(rot(ring(0.172, 0.03, M.red, 0, 0.645, 0.345), Math.PI / 2 - 0.2), rot(box(0.05, 0.02, 0.2, M.red, 0.06, 0.64, 0.1), 0.5, -0.3), rot(box(0.05, 0.02, 0.18, M.red, -0.03, 0.63, 0.1), 0.7, 0.2))
  if (id === 'cap') return group(turn([[0, 0.13], [0.09, 0.115], [0.14, 0.06], [0.15, 0]], M.blue, 0, 0.655, 0.34), rot(box(0.22, 0.02, 0.17, M.blue, 0, 0.665, 0.52), 0.12), ball(0.018, M.white, 0, 0.785, 0.34))
  if (id === 'helmet') return group(turn([[0, 0.14], [0.08, 0.13], [0.14, 0.08], [0.16, 0.02], [0.22, 0.01], [0.22, 0]], M.yellow, 0, 0.655, 0.35), box(0.04, 0.03, 0.26, M.yellow, 0, 0.785, 0.35))
  return group()
}
const BANDANA = [M.yellow, M.red, M.blue], TINT = [0xffffff, 0xffe0c0, 0xc8d4ea]
export function raccoon(id, hatId, shells) {
  const r = rig(RB), geo = raccoonGeometry()
  r.skin(geo, coatMat(FUR, TINT[id], 0)).castShadow = true
  for (let i = 1; i <= shells; i++) r.skin(geo, coatMat(FUR, TINT[id], i / shells))
  for (const s of [-1, 1]) {
    r.attach(1, ball(0.036, M.eyeshine, s * 0.083, 0.56, 0.488), ball(0.029, M.eye, s * 0.084, 0.56, 0.501), ball(0.009, M.lampOn, s * 0.083 + 0.01, 0.573, 0.523))
  }
  r.attach(1, ball(0.03, M.eye, 0, 0.508, 0.606, 0.8), at(hat(hatId), 0, hatId === 'ninja' ? 0 : 0.045, 0))
  const b = rot(ring(0.152, 0.028, BANDANA[id], 0, 0.45, 0.225), 0.85); b.scale.set(1, 1.05, 1.3)
  const knot = rot(mesh(new T.ConeGeometry(0.1, 0.16, 4), BANDANA[id], 0, 0.35, 0.335), Math.PI - 0.15, 0.78); knot.scale.z = 0.35
  r.attach(0, b, knot)
  r.phase = id; r.y = 0
  r.pose = (t, dt, speed, o = {}) => {
    const B = r.bones, run = Math.min(1, speed / 3.5); r.phase += dt * (3 + speed * 3.6)
    const a = r.phase, swing = run * 0.95
    B[5].rotation.x = Math.sin(a) * swing; B[8].rotation.x = Math.sin(a + 0.4) * swing; B[6].rotation.x = Math.sin(a + 3.14) * swing; B[7].rotation.x = Math.sin(a + 3.54) * swing
    B[0].position.y = B[0].userData.y + Math.abs(Math.sin(a)) * run * 0.05 + (1 - run) * Math.sin(t * 2.4 + id) * 0.006
    B[0].rotation.x = (o.air ? -0.4 : 0) + Math.sin(a * 2) * run * 0.05 - (o.carry ? 0.1 : 0); B[0].rotation.z = Math.sin(a) * run * 0.06
    B[1].rotation.x = -B[0].rotation.x * 0.8 + (1 - run) * Math.sin(t * 0.9 + id) * 0.08; B[1].rotation.y = (1 - run) * Math.sin(t * 0.7 + id * 2) * 0.35
    for (let i = 2; i < 5; i++) { B[i].rotation.y = Math.sin(t * (2 + run * 5) - i * 0.8 + id) * (0.16 + run * 0.1); B[i].rotation.x = ((i === 2 ? 0.5 : 0.28) - run * 0.12) * (1 - (o.low || 0)) - (i === 2 ? 0.75 : 0.1) * (o.low || 0) + Math.sin(t * 1.6 + i) * 0.05 }
    // 물건을 들 때는 두 발로 서서 앞발로 받쳐 든다
    r.up = (r.up || 0) + ((o.carry && !o.climb ? 1 : 0) - (r.up || 0)) * Math.min(1, dt * 9)
    if (r.up > 0.01) {
      const u = r.up, mix = (b, v) => { b.rotation.x += (v - b.rotation.x) * u }
      mix(B[0], -0.98 + Math.sin(a * 2) * run * 0.05); B[0].rotation.z += Math.sin(a) * run * 0.09 * u; B[0].position.y += 0.12 * u
      mix(B[1], 0.72); B[1].rotation.y *= 1 - u * 0.7
      for (const i of [5, 6]) { mix(B[i], -1.3 + Math.sin(a * 2) * run * 0.06); B[i].rotation.z = (i === 5 ? 0.12 : -0.12) * u }
      for (const i of [7, 8]) mix(B[i], 0.98 + Math.sin(a + (i === 7 ? 0 : 3.14)) * run * 0.75)
      B[2].rotation.x += 0.55 * u
    } else B[5].rotation.z = B[6].rotation.z = 0
    if (o.climb) { B[0].rotation.x = -1.15; B[1].rotation.x = 0.7; for (const i of [5, 6, 7, 8]) B[i].rotation.x = -0.5 + Math.sin(t * 16 + (i % 2) * 3.14) * 0.6 } else if (o.air) for (const i of [5, 6]) B[i].rotation.x = -1
  }
  return r
}

/* ── 구제업자 ── */
const HB = [[-1, [0, 0.9, 0]], [0, [0, 1.4, 0]], [0, [0.24, 1.28, 0]], [0, [-0.24, 1.28, 0]], [-1, [0.12, 0.85, 0]], [-1, [-0.12, 0.85, 0]]]
const HUMAN = [
  cap([0, 0.95, 0], [0, 1.22, -0.01], 0.22, 0.19, 0, 0.1), ell([0, 1, 0.07], [0.24, 0.22, 0.2], 0, 0.1), cap([-0.16, 1.27, 0], [0.16, 1.27, 0], 0.11, 0.11, 0, 0.08), cap([0, 1.3, 0], [0, 1.46, 0.01], 0.075, 0.07, 0, 0.04),
  ell([0, 1.58, 0.02], [0.155, 0.185, 0.165], 1, 0.04), ell([0, 1.49, 0.06], [0.12, 0.09, 0.12], 1, 0.06), ell([0, 1.555, 0.195], [0.04, 0.045, 0.05], 1, 0.03), ...side(s => [ell([s * 0.16, 1.57, 0.01], [0.025, 0.045, 0.03], 1, 0.02)]),
  cap([0.22, 1.28, 0], [0.33, 1.06, 0], 0.095, 0.075, 2, 0.05), cap([0.33, 1.06, 0], [0.34, 0.9, 0.13], 0.075, 0.06, 2, 0.04), ell([0.34, 0.87, 0.18], [0.06, 0.065, 0.075], 2, 0.03),
  cap([-0.22, 1.28, 0], [-0.33, 1.06, 0.03], 0.095, 0.075, 3, 0.05), cap([-0.33, 1.06, 0.03], [-0.3, 1, 0.25], 0.075, 0.06, 3, 0.04), ell([-0.3, 1, 0.31], [0.06, 0.065, 0.075], 3, 0.03),
  ...side(s => [cap([s * 0.11, 0.86, 0], [s * 0.13, 0.5, 0.02], 0.135, 0.1, s > 0 ? 4 : 5, 0.06), cap([s * 0.13, 0.5, 0.02], [s * 0.13, 0.15, -0.01], 0.1, 0.09, s > 0 ? 4 : 5, 0.05), ell([s * 0.13, 0.09, 0.06], [0.1, 0.09, 0.18], s > 0 ? 4 : 5, 0.04)]),
]
let humanGeo
export function human(lit) {
  const r = rig(HB); humanGeo ||= sdfGeometry(HUMAN, [-0.5, -0.05, -0.35], [0.5, 1.85, 0.5], 0.032)
  r.skin(humanGeo, coatMat(SUIT, 0xffffff, 0)).castShadow = true
  for (const s of [-1, 1]) r.attach(1, ball(0.032, M.white, s * 0.062, 1.605, 0.153), ball(0.017, M.eye, s * 0.06, 1.605, 0.178), rot(box(0.085, 0.024, 0.03, M.hair, s * 0.065, 1.655, 0.165), 0, 0, s * 0.3), rot(mesh(new T.CapsuleGeometry(0.026, 0.07, 6, 12), M.hair, s * 0.045, 1.515, 0.19), 0, s * 0.3, s * 1.15))
  r.attach(1, turn([[0, 0.12], [0.1, 0.105], [0.16, 0.04], [0.172, -0.03]], M.red, 0, 1.7, 0.01), rot(box(0.24, 0.02, 0.18, M.red, 0, 1.68, 0.21), 0.12), mesh(new T.CylinderGeometry(0.04, 0.04, 0.01, 20).rotateX(Math.PI / 2), M.white, 0, 1.745, 0.155))
  r.attach(0, tube(0.085, 0.085, 0.36, M.steel, 0.09, 1.15, -0.27), tube(0.085, 0.085, 0.36, M.steel, -0.09, 1.15, -0.27), ball(0.085, M.steel, 0.09, 1.33, -0.27), ball(0.085, M.steel, -0.09, 1.33, -0.27), box(0.34, 0.05, 0.1, M.dark, 0, 1.12, -0.24), box(0.1, 0.07, 0.02, M.gold, 0, 0.89, 0.255), box(0.12, 0.07, 0.015, M.white, 0.11, 1.27, 0.115))
  const webGeo = new T.SphereGeometry(0.27, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), web = new T.LineSegments(new T.WireframeGeometry(webGeo), new T.LineBasicMaterial({ color: 0xe8e8e0, transparent: true, opacity: 0.65 }))
  web.rotation.x = -Math.PI / 2; web.position.set(0, 1.12, 0); web.scale.y = 1.5
  const net = group(tube(0.022, 0.022, 1.2, wood().light, 0, 0.28, 0), ring(0.27, 0.025, M.steel, 0, 1.12, 0), web)
  net.position.set(-0.3, 1, 0.31); net.rotation.x = 0.75; r.attach(3, net)
  r.attach(2, mesh(new T.CylinderGeometry(0.035, 0.028, 0.2, 14).rotateX(Math.PI / 2), M.dark, 0.34, 0.88, 0.27), mesh(new T.CylinderGeometry(0.055, 0.035, 0.06, 14).rotateX(Math.PI / 2), M.iron, 0.34, 0.88, 0.39), mesh(new T.CircleGeometry(0.048, 16), M.lampOn, 0.34, 0.88, 0.422))
  const spot = new T.SpotLight(0xfff0c8, 40, 11, 0.5, 0.5, 1.3); spot.position.set(0.34, 0.95, 0.45); spot.target.position.set(0.1, 0, 4.5); if (lit) r.root.add(spot, spot.target)
  r.phase = 0
  r.pose = (t, dt, speed, state, stun) => {
    const B = r.bones, run = Math.min(1, speed / 3); r.phase += dt * (2 + speed * 2.5)
    const a = Math.sin(r.phase) * run
    B[4].rotation.x = a * 0.8; B[5].rotation.x = -a * 0.8; B[2].rotation.x = -a * 0.35; B[3].rotation.x = a * 0.15 - (state === 'chase' ? 0.9 + Math.sin(t * 9) * 0.25 : state === 'gloat' ? 1.4 : 0)
    B[0].rotation.x = run * 0.12; B[0].position.y = B[0].userData.y + Math.abs(Math.cos(r.phase)) * run * 0.04 + Math.sin(t * 2) * 0.004
    B[1].rotation.y = state === 'check' ? Math.sin(t * 2.5) * 0.6 : Math.sin(t * 0.8) * 0.12; B[1].rotation.z = stun ? Math.sin(t * 8) * 0.2 : 0
    spot.intensity = stun ? 0 : 40
  }
  return r
}

/* ── 훔칠 물건 ── */
const wheel = (r, w) => group(rot(tube(r, r, w, M.rubber, 0, 0, 0, 26), Math.PI / 2), rot(tube(r * 0.6, r * 0.6, w + 0.02, M.steel, 0, 0, 0, 18), Math.PI / 2))
export const ITEM = {
  s: () => { // 햄버거
    const o = group(turn([[0, 0], [0.16, 0], [0.19, 0.025], [0.18, 0.06], [0, 0.07]], M.bun, 0, 0.02, 0), turn([[0, 0], [0.19, 0], [0.205, 0.025], [0.19, 0.05], [0, 0.05]], M.meat, 0, 0.11, 0), at(box(0.3, 0.015, 0.3, M.cheese, 0, 0, 0, 0.005), 0, 0.168, 0, 0.6), tube(0.17, 0.17, 0.025, M.tomato, 0, 0.19, 0), turn([[0.2, 0], [0.205, 0.04], [0.17, 0.11], [0.1, 0.15], [0, 0.165]], M.bun, 0, 0.215, 0))
    const l = mesh(new T.TorusGeometry(0.175, 0.04, 6, 26), M.leaf, 0, 0.1, 0); l.rotation.x = Math.PI / 2; l.scale.z = 0.5
    const p = l.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + Math.sin(Math.atan2(p.getY(i), p.getX(i)) * 9) * 0.025)
    o.add(l)
    for (let i = 0; i < 16; i++) { const a = i * 2.4, q = 0.03 + (i % 5) * 0.028; o.add(ball(0.011, M.cream, Math.cos(a) * q, 0.378 - q * q * 3, Math.sin(a) * q, 0.6)) }
    return o
  },
  j: () => { const g = new T.CylinderGeometry(0.1, 0.17, 0.07, 8), o = group(mesh(g, M.gem, 0, 0.365, 0), mesh(new T.ConeGeometry(0.17, 0.2, 8).rotateX(Math.PI), M.gem, 0, 0.23, 0), turn([[0, 0], [0.16, 0], [0.17, 0.03], [0.06, 0.06], [0.05, 0.13], [0, 0.13]], M.gold)); return o },
  t: () => group(box(0.86, 0.52, 0.06, M.black, 0, 0.42, 0, 0.02), box(0.8, 0.46, 0.012, M.screen, 0, 0.42, 0.031, 0.004), box(0.08, 0.14, 0.05, M.dark, 0, 0.12, 0), box(0.42, 0.03, 0.22, M.dark, 0, 0.03, 0, 0.012)),
  f: () => group(box(0.72, 1.3, 0.62, M.white, 0, 0.7, 0, 0.06), box(0.7, 0.012, 0.64, M.dark, 0, 0.86, 0.005), box(0.035, 0.28, 0.04, M.steel, -0.27, 1.06, 0.33, 0.015), box(0.035, 0.4, 0.04, M.steel, -0.27, 0.58, 0.33, 0.015), box(0.66, 0.06, 0.56, M.dark, 0, 0.04, 0), box(0.07, 0.07, 0.01, M.red, 0.12, 1.12, 0.315), box(0.07, 0.09, 0.01, M.yellow, 0.2, 0.6, 0.315)),
  S: () => { const o = group(box(0.82, 0.82, 0.7, M.iron, 0, 0.47, 0, 0.05), box(0.66, 0.66, 0.05, M.dark, 0, 0.47, 0.35, 0.02), rot(tube(0.1, 0.11, 0.06, M.steel, 0.1, 0.5, 0.39, 28), Math.PI / 2), rot(tube(0.03, 0.03, 0.08, M.gold, 0.1, 0.5, 0.41), Math.PI / 2)); for (let i = 0; i < 3; i++) o.add(rot(tube(0.014, 0.014, 0.24, M.gold, -0.15, 0.47, 0.42, 8), 0, 0, i * Math.PI / 3)); for (const x of [-0.3, 0.3]) for (const z of [-0.25, 0.25]) o.add(tube(0.06, 0.07, 0.08, M.dark, x, 0.04, z)); for (const y of [0.25, 0.7]) o.add(tube(0.03, 0.03, 0.12, M.steel, -0.35, y, 0.36, 12)); return o },
  G: () => { const g = raccoonGeometry().clone(); g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); g.deleteAttribute('fur'); const r = mesh(g, M.gold, 0, 0.2, 0); r.rotation.x = -0.25; r.scale.setScalar(1.2); r.position.z = 0.1; return group(turn([[0, 0], [0.46, 0], [0.46, 0.06], [0.4, 0.1], [0.4, 0.2], [0, 0.2]], wood().dark), r) },
}
const extra = { box: std(0xc9a06a, 0.95), crust: std(0xd29a52, 0.8), cheese: std(0xf5c451, 0.7), bag: std(0xe8b62a, 0.5), glassy: std(0x1f4a2c, 0.12), rind: std(0x2f7d3a, 0.5), rind2: std(0x1c5527, 0.5), cash: std(0x6fae6a, 0.9), silver: std(0xc4c9ce, 0.3, shiny) }
Object.assign(ITEM, {
  q: () => { const o = group(box(0.56, 0.04, 0.56, extra.box, 0, 0.02, 0), rot(box(0.56, 0.56, 0.03, extra.box, 0, 0.31, -0.3), -0.12), tube(0.25, 0.25, 0.03, extra.crust, 0, 0.06, 0, 28), tube(0.22, 0.22, 0.035, extra.cheese, 0, 0.065, 0, 28)); for (let i = 0; i < 8; i++) o.add(tube(0.035, 0.035, 0.012, M.tomato, Math.cos(i * 2.4) * (0.06 + i * 0.016), 0.088, Math.sin(i * 2.4) * (0.06 + i * 0.016), 12)); return o },
  z: () => group(box(0.42, 0.06, 0.42, M.blue, 0, 0.03, 0, 0.005), box(0.36, 0.004, 0.1, M.white, 0, 0.061, 0.12), tube(0.11, 0.11, 0.006, extra.crust, 0, 0.061, -0.06, 20), tube(0.095, 0.095, 0.009, extra.cheese, 0, 0.061, -0.06, 20)),
  k: () => { const o = group(tube(0.26, 0.26, 0.02, M.white, 0, 0.12, 0, 28), tube(0.04, 0.12, 0.12, M.white, 0, 0.06, 0), tube(0.21, 0.21, 0.12, M.bun, 0, 0.19, 0, 28), tube(0.215, 0.215, 0.05, M.white, 0, 0.19, 0, 28), tube(0.22, 0.22, 0.04, M.sheet, 0, 0.265, 0, 28)); for (let i = 0; i < 8; i++) o.add(ball(0.038, M.white, Math.cos(i * 0.785) * 0.16, 0.295, Math.sin(i * 0.785) * 0.16), ball(0.03, M.tomato, Math.cos(i * 0.785) * 0.16, 0.335, Math.sin(i * 0.785) * 0.16)); o.add(ball(0.045, M.tomato, 0, 0.31, 0)); return o },
  a: () => group(box(0.26, 0.34, 0.12, extra.bag, 0, 0.19, 0, 0.055), box(0.25, 0.04, 0.02, M.red, 0, 0.36, 0), box(0.18, 0.12, 0.124, M.red, 0, 0.2, 0), rot(tube(0.05, 0.05, 0.13, M.white, 0, 0.2, 0, 14), Math.PI / 2)),
  w: () => group(turn([[0, 0], [0.065, 0], [0.07, 0.02], [0.07, 0.24], [0.03, 0.33], [0.027, 0.43], [0, 0.43]], extra.glassy), tube(0.072, 0.072, 0.13, M.cream, 0, 0.14, 0), tube(0.03, 0.03, 0.08, M.red, 0, 0.41, 0)),
  u: () => { const b = ball(0.24, extra.rind, 0, 0.22, 0); b.scale.set(1.25, 0.95, 0.95); const o = group(b); for (let i = 0; i < 7; i++) { const r = rot(ring(0.238, 0.014, extra.rind2, 0, 0.22, 0), i * 0.449, 0, 0); r.scale.set(1.25, 0.97, 0.97); o.add(r) } return o },
  m: () => { const o = group(); for (let i = 0; i < 3; i++) o.add(at(group(box(0.34, 0.07, 0.17, extra.cash, 0, 0, 0, 0.01), box(0.07, 0.074, 0.174, M.white, 0, 0, 0, 0.005)), i === 2 ? 0.02 : (i - 0.5) * 0.05, 0.04 + (i === 2 ? 0.08 : 0), i === 2 ? 0 : (i - 0.5) * 0.2, i * 0.15)); return o },
  l: () => group(box(0.5, 0.025, 0.34, extra.silver, 0, 0.015, 0), box(0.42, 0.006, 0.16, M.black, 0, 0.03, -0.04), rot(box(0.5, 0.33, 0.02, extra.silver, 0, 0.19, -0.2), -0.25), rot(box(0.45, 0.28, 0.01, M.screen, 0, 0.193, -0.187), -0.25)),
  o: () => { const p = mesh(new T.PlaneGeometry(0.74, 0.56), std(0xffffff, 0.8, { map: tex.art(2) }), 0, 0.36, 0.032); return group(box(0.92, 0.72, 0.04, M.gold, 0, 0.36, 0, 0.018), box(0.78, 0.6, 0.05, wood().dark, 0, 0.36, 0, 0.01), p) },
  C: () => { const o = group(box(0.46, 0.14, 0.46, M.dark, 0, 0.07, 0), box(0.4, 0.02, 0.02, extra.silver, 0, 0.07, 0.235), rot(box(0.44, 0.06, 0.3, M.cream, 0, 0.2, 0.06), 0.35), rot(box(0.36, 0.24, 0.04, M.black, 0, 0.38, -0.12), -0.2), rot(box(0.31, 0.19, 0.01, M.screen, 0, 0.385, -0.095), -0.2), box(0.12, 0.08, 0.12, M.white, 0.14, 0.2, -0.14)); for (let i = 0; i < 12; i++) o.add(rot(box(0.05, 0.02, 0.035, i === 11 ? M.green : M.white, -0.14 + (i % 4) * 0.07, 0.25 - Math.floor(i / 4) * 0.022, 0.0 + Math.floor(i / 4) * 0.06, 0.008), 0.35)); return o },
})
// 턱을 감싸고 배 위로 내려오며 끝이 뾰족한 수염
const beard = () => { const o = rot(turn([[0, 0], [0.028, 0.03], [0.062, 0.09], [0.092, 0.16], [0.108, 0.22], [0.1, 0.262], [0, 0.275]], M.white, 0, 0.17, 0.17), -0.3); o.scale.z = 0.62; return o }
export const PROP = {
  L: () => group(turn([[0, 0], [0.1, 0], [0.1, 0.02], [0.03, 0.05], [0.07, 0.14], [0.06, 0.2], [0.015, 0.24], [0.015, 0.36], [0, 0.36]], M.porcelain), tube(0.1, 0.18, 0.2, M.cream, 0, 0.42, 0), ball(0.06, M.lampOn, 0, 0.36, 0)),
  d: () => { const o = group(); for (let i = 0; i < 5; i++) o.add(turn([[0, 0.01], [0.1, 0.01], [0.17, 0.03], [0.175, 0.025], [0.1, 0], [0, 0]], i % 2 ? M.porcelain : M.white, 0, i * 0.025, 0)); return o.add(turn([[0, 0], [0.06, 0], [0.12, 0.09], [0.11, 0.09], [0.05, 0.02], [0, 0.02]], M.white, 0.22, 0, 0.12)) },
  g: () => group(turn([[0, 0], [0.17, 0], [0.19, 0.08], [0.14, 0.3], [0.07, 0.38], [0, 0.38]], M.blue), ball(0.115, M.skin, 0, 0.45, 0), rot(turn([[0.14, 0], [0.145, 0.02], [0.09, 0.17], [0.035, 0.33], [0, 0.38]], M.red, 0, 0.5, 0), -0.12), beard(), ...[-1, 1].map(s => { const o = ball(0.04, M.white, s * 0.036, 0.437, 0.118, 0.5); o.scale.x = 1.25; o.rotation.z = -s * 0.35; return o }), ball(0.034, M.skin, 0, 0.468, 0.128), ball(0.016, M.eye, -0.045, 0.49, 0.105), ball(0.016, M.eye, 0.045, 0.49, 0.105), ball(0.065, M.dark, -0.08, 0.03, 0.1, 0.7), ball(0.065, M.dark, 0.08, 0.03, 0.1, 0.7), ball(0.055, M.skin, -0.18, 0.24, 0.06), ball(0.055, M.skin, 0.18, 0.24, 0.06), rot(ring(0.15, 0.02, M.dark, 0, 0.17, 0), Math.PI / 2)),
  v: () => { const o = group(turn([[0, 0], [0.09, 0], [0.11, 0.03], [0.18, 0.2], [0.17, 0.32], [0.08, 0.44], [0.07, 0.5], [0.11, 0.55], [0.09, 0.55], [0.05, 0.5]], M.porcelain), rot(ring(0.178, 0.008, M.gold, 0, 0.24, 0), Math.PI / 2), rot(ring(0.1, 0.01, M.gold, 0, 0.545, 0), Math.PI / 2)); for (let i = 0; i < 5; i++) { const a = i * 1.26, x = Math.cos(a) * 0.12, z = Math.sin(a) * 0.12, y = 0.8 + (i % 2) * 0.09; o.add(rot(tube(0.008, 0.008, 0.36, M.leaf, x * 0.6, y - 0.17, z * 0.6, 6), z * 2, 0, -x * 2), ball(0.035, M.yellow, x, y + 0.01, z)); for (let k = 0; k < 6; k++) o.add(ball(0.032, i % 2 ? M.white : M.tomato, x + Math.cos(k * 1.05) * 0.05, y, z + Math.sin(k * 1.05) * 0.05, 0.5)) } return o },
}

/* ── 큰 소품 ── */
export function dumpster() {
  const s = new T.Shape([[-0.5, 0.18], [0.5, 0.18], [0.62, 1.02], [-0.56, 1.14]].map(p => new T.Vector2(...p)))
  const body = mesh(new T.ExtrudeGeometry(s, { depth: 1.55, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }), M.green, 0, 0, -0.775)
  const o = group(body)
  for (const z of [-0.55, -0.18, 0.18, 0.55]) o.add(rot(box(0.05, 0.82, 0.08, M.green2, 0.58, 0.6, z), 0, 0, -0.14))
  for (const z of [-0.4, 0.4]) o.add(rot(box(1.2, 0.05, 0.74, M.dark, -0.06, z < 0 ? 1.13 : 1.4, z, 0.02), 0, 0, z < 0 ? -0.1 : 0.62))
  o.add(box(0.5, 0.06, 0.06, M.iron, 0, 0.8, 0.8), box(0.5, 0.06, 0.06, M.iron, 0, 0.8, -0.8), box(0.04, 0.06, 1.55, M.green2, 0.62, 0.99, 0))
  for (const x of [-0.35, 0.35]) for (const z of [-0.6, 0.6]) o.add(at(wheel(0.09, 0.06), x, 0.09, z, Math.PI / 2))
  for (const [x, y, z, r] of [[0.1, 1.1, 0.4, 0.28], [0.95, 0.2, -0.5, 0.22], [-0.2, 1.1, 0.25, 0.2]]) o.add(ball(r, M.black, x, y, z, 0.85), mesh(new T.ConeGeometry(0.06, 0.12, 8).rotateX(Math.PI), M.black, x, y + r * 0.85, z))
  o.rotation.y = -Math.PI / 2
  return o
}
export function truck() {
  const s = new T.Shape([[0.5, 0.35], [1.95, 0.35], [1.95, 0.78], [1.75, 0.9], [1.35, 0.95], [1.1, 1.5], [0.5, 1.55]].map(p => new T.Vector2(...p)))
  const cab = mesh(new T.ExtrudeGeometry(s, { depth: 1.2, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 }), M.redcar, 0, 0, -0.6)
  const o = group(cab, box(1.9, 0.12, 1.3, M.dark, -0.4, 0.42, 0), box(1.9, 0.06, 1.3, M.steel, -0.4, 1.5, 0), rot(box(0.03, 0.56, 1.06, M.glass, 1.28, 1.22, 0), 0, 0, 0.42), box(0.4, 0.4, 1.32, M.black, 0.83, 1.2, 0, 0.05), box(0.12, 0.16, 1.32, M.steel, 2, 0.42, 0), box(0.02, 0.2, 0.6, M.black, 2, 0.66, 0))
  for (const z of [-0.45, 0.45]) o.add(rot(tube(0.1, 0.1, 0.06, M.lampOn, 2, 0.68, z), 0, 0, Math.PI / 2))
  for (const x of [-0.85, 1.3]) for (const z of [-0.6, 0.6]) o.add(at(wheel(0.3, 0.2), x, 0.3, z))
  for (let i = 0; i < 10; i++) for (const z of [-0.6, 0.6]) o.add(tube(0.018, 0.018, 1.06, M.steel, -1.3 + i * 0.2, 0.97, z, 8))
  for (let i = 0; i < 6; i++) o.add(tube(0.018, 0.018, 1.06, M.steel, -1.32, 0.97, -0.5 + i * 0.2, 8))
  o.add(box(0.16, 0.1, 0.5, M.redOn, 0.8, 1.64, 0), box(0.7, 0.32, 0.015, M.white, 0.95, 0.68, 0.655), box(0.5, 0.05, 0.016, M.red, 0.95, 0.74, 0.657))
  return o
}
export function furniture(kind, w, d) {
  const loose = o => { o.userData.loose = true; return o }
  const W = wood(), o = group()
  if (kind === 'sofa') {
    o.add(box(w * 0.94, 0.32, d * 0.8, M.cloth, 0, 0.25, 0.05, 0.08), box(w * 0.94, 0.6, 0.3, M.cloth, 0, 0.6, -d * 0.34, 0.12))
    for (const s of [-1, 1]) o.add(box(0.26, 0.55, d * 0.8, M.cloth, s * w * 0.42, 0.36, 0.05, 0.12), box(w * 0.36, 0.16, d * 0.5, M.cloth, s * w * 0.19, 0.46, 0.15, 0.07), loose(at(box(0.36, 0.36, 0.13, M.cloth2, 0, 0, 0, 0.06), s * w * 0.24, 0.68, -0.1, s * 0.2)))
    for (const x of [-1, 1]) for (const z of [-1, 1]) o.add(tube(0.04, 0.03, 0.1, W.dark, x * w * 0.4, 0.05, z * d * 0.32))
  } else if (kind === 'bed') {
    o.add(box(w * 0.94, 0.22, d * 0.94, W.dark, 0, 0.24, 0, 0.04), box(w * 0.9, 0.24, d * 0.9, M.sheet, 0, 0.44, 0, 0.1), box(w * 0.93, 0.2, d * 0.6, M.cloth2, 0, 0.5, d * 0.16, 0.09), box(w * 0.94, 1, 0.1, W.dark, 0, 0.55, -d * 0.46, 0.05))
    for (const s of [-1, 1]) o.add(loose(box(w * 0.36, 0.16, 0.4, M.white, s * w * 0.22, 0.62, -d * 0.28, 0.08)))
  } else if (kind === 'counter') {
    o.add(box(w * 0.94, 0.78, d * 0.9, M.cream, 0, 0.43, 0, 0.02), box(w * 0.98, 0.06, d * 0.96, M.black, 0, 0.86, 0, 0.02), box(w * 0.9, 0.08, d * 0.86, M.dark, 0, 0.04, 0))
    for (let i = 0; i < w * 2; i++) for (const s of [-1, 1]) { const x = (i + 0.5) / 2 - w / 2; o.add(box(0.4, 0.6, 0.02, M.white, x * 0.92, 0.47, s * d * 0.455, 0.008), box(0.12, 0.02, 0.03, M.steel, x * 0.92, 0.7, s * d * 0.47, 0.008)) }
    o.add(tube(0.13, 0.11, 0.16, M.steel, -0.3, 0.97, 0), tube(0.14, 0.14, 0.02, M.steel, -0.3, 1.06, 0), rot(tube(0.15, 0.1, 0.06, M.porcelain, 0.4, 0.92, 0.1)))
  } else {
    o.add(box(w * 0.94, 0.07, d * 0.94, W.light, 0, 0.74, 0, 0.03), box(w * 0.8, 0.1, d * 0.8, W.dark, 0, 0.66, 0))
    for (const x of [-1, 1]) for (const z of [-1, 1]) o.add(tube(0.055, 0.035, 0.68, W.dark, x * w * 0.4, 0.34, z * d * 0.4))
    o.add(turn([[0, 0], [0.1, 0], [0.2, 0.08], [0.21, 0.1], [0.18, 0.09], [0, 0.03]], M.white, 0, 0.78, 0))
    for (let i = 0; i < 4; i++) o.add(ball(0.065, i % 2 ? M.tomato : M.leaf, Math.cos(i * 1.6) * 0.08, 0.88, Math.sin(i * 1.6) * 0.08))
    for (const s of [-1, 1]) o.add(tube(0.14, 0.11, 0.015, M.white, s * w * 0.28, 0.785, d * 0.2), tube(0.04, 0.035, 0.1, M.porcelain, s * w * 0.28, 0.83, -d * 0.15))
  }
  return o
}
export function shelf(w) {
  const o = group(box(w * 0.96, 0.12, 0.84, M.dark, 0, 0.07, 0), box(w * 0.96, 1.5, 0.06, M.white, 0, 0.8, 0))
  for (let y = 0; y < 3; y++) {
    o.add(box(w * 0.96, 0.04, 0.8, M.white, 0, 0.2 + y * 0.48, 0, 0.01))
    for (const s of [-1, 1]) {
      o.add(box(w * 0.96, 0.06, 0.02, M.red, 0, 0.2 + y * 0.48, s * 0.41, 0.005))
    }
  }
  for (const s of [-1, 1]) o.add(box(0.05, 1.6, 0.84, M.white, s * w * 0.48, 0.82, 0))
  return o
}
export const lampPost = () => group(tube(0.05, 0.08, 3, M.dark, 0, 1.5, 0), rot(tube(0.03, 0.03, 0.7, M.dark, 0.3, 3, 0), 0, 0, Math.PI / 2), tube(0.1, 0.2, 0.14, M.dark, 0.6, 2.95, 0), ball(0.12, M.lampOn, 0.6, 2.88, 0))
export const pendant = h => group(tube(0.01, 0.01, 0.5, M.dark, 0, h - 0.25, 0, 6), tube(0.06, 0.22, 0.16, M.cloth2, 0, h - 0.55, 0), ball(0.08, M.lampOn, 0, h - 0.63, 0))
