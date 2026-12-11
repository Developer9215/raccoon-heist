let ctx, muted = false
const sounds = {
  grab: [[520, 0.06], [780, 0.08]], throw: [[500, 0.05], [300, 0.1]], land: [[140, 0.08]], dash: [[260, 0.05], [420, 0.08]], bank: [[660, 0.07], [880, 0.07], [1320, 0.14]],
  whistle: [[1200, 0.09], [1600, 0.12]], alert: [[900, 0.1], [700, 0.1], [900, 0.14]], caught: [[300, 0.15], [220, 0.15], [150, 0.3]], rescue: [[440, 0.08], [660, 0.08], [880, 0.15]],
  jump: [[340, 0.05], [520, 0.07]], bounce: [[260, 0.06], [420, 0.06], [680, 0.1]], door: [[180, 0.05], [130, 0.09]], slam: [[120, 0.12]], open: [[300, 0.05], [380, 0.06]], light: [[1400, 0.03], [700, 0.04]], step: [[120, 0.05]],
  radio: [[523, 0.12], [659, 0.12], [523, 0.12], [784, 0.12], [659, 0.12], [523, 0.2]],
  stun: [[200, 0.08], [900, 0.05], [1100, 0.05]], ready: [[523, 0.1], [659, 0.1], [784, 0.2]], win: [[523, 0.12], [659, 0.12], [784, 0.12], [1047, 0.35]], lose: [[392, 0.2], [330, 0.2], [262, 0.45]],
}
// 살금살금 걷는 듯한 배경 음악. 쫓기면 빨라진다
const TUNE = [110, 0, 130.8, 0, 164.8, 155.6, 146.8, 0, 130.8, 0, 123.5, 0, 82.4, 0, 98, 103.8], TOP = [0, 0, 0, 440, 0, 0, 523, 0, 0, 0, 494, 0, 415, 0, 0, 0]
let beat = 0, beatAt = 0
function pluck(f, t, len, vol, type) { const o = ctx.createOscillator(), v = ctx.createGain(); o.type = type; o.frequency.value = f; v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(v).connect(ctx.destination); o.start(t); o.stop(t + len) }
export function music(chased) {
  if (!ctx || muted || ctx.state !== 'running') return
  if (beatAt < ctx.currentTime) beatAt = ctx.currentTime + 0.05
  while (beatAt < ctx.currentTime + 0.15) {
    const i = beat++ % 16
    if (TUNE[i]) pluck(TUNE[i], beatAt, 0.22, 0.11, 'triangle')
    if (TOP[i] && (chased || Math.floor(beat / 16) % 2)) pluck(TOP[i], beatAt, 0.12, 0.028, 'square')
    if (i % 4 === 2) pluck(2600, beatAt, 0.03, 0.012, 'square')
    beatAt += chased ? 0.125 : i % 2 ? 0.17 : 0.23
  }
}
// 휴대폰 브라우저는 사용자가 화면을 누른 뒤에만 소리를 허용한다
export const unlock = () => { try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume() } catch { ctx = null } }
export const setMuted = v => { muted = v }
export function play(name) {
  if (!ctx || muted || ctx.state !== 'running') return
  let t = ctx.currentTime
  if (name === 'smash' || name === 'mess') {
    const len = Math.floor(ctx.sampleRate * 0.25), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3
    const s = ctx.createBufferSource(), v = ctx.createGain()
    s.buffer = buf; v.gain.value = 0.25; s.connect(v).connect(ctx.destination); s.start()
    return
  }
  for (const [f, len] of sounds[name] || []) {
    const o = ctx.createOscillator(), v = ctx.createGain()
    o.type = 'triangle'; o.frequency.value = f
    v.gain.setValueAtTime(0.16, t); v.gain.exponentialRampToValueAtTime(0.001, t + len)
    o.connect(v).connect(ctx.destination); o.start(t); o.stop(t + len); t += len * 0.85
  }
}
