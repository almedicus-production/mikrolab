// Hamma tovush WebAudio bilan shu yerda hosil qilinadi — fayl yo'q.
let ctx, out, noiseBuf, muted = false;
try { muted = localStorage.getItem('zerikma.mute') === '1'; } catch { /* xotira yopiq */ }

function ready() {
  if (!ctx) {
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    out = ctx.createGain(); out.gain.value = muted ? 0 : 0.8; out.connect(comp).connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return ctx.state === 'running';
}
/** Brauzer tovushni faqat foydalanuvchi tekkanidan keyin yoqadi. */
export function unlock() { ready(); ctx?.resume(); }
export const isMuted = () => muted;
export function setMuted(m) {
  muted = m;
  if (out) out.gain.setTargetAtTime(m ? 0 : 0.8, ctx.currentTime, 0.02);
  try { localStorage.setItem('zerikma.mute', m ? '1' : '0'); } catch { /* xotira yopiq */ }
}

function tone(f, { at = 0, dur = 0.2, type = 'sine', vol = 0.3, to = f, attack = 0.004, vib = 0, vibRate = 20 } = {}) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  if (vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = vibRate; lg.gain.value = vib; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur); }
  o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function noise({ at = 0, dur = 0.1, vol = 0.3, type = 'bandpass', f = 1000, to = f, q = 1, attack = 0.002 } = {}) {
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(b).connect(g).connect(out); s.start(t, Math.random() * 0.8); s.stop(t + dur + 0.02);
}

const S = {
  tap: () => { tone(620, { dur: 0.06, type: 'triangle', vol: 0.16 }); noise({ dur: 0.02, f: 3000, vol: 0.08 }); },
  don: () => { tone(170, { to: 80, dur: 0.24, vol: 0.55 }); noise({ dur: 0.05, f: 500, vol: 0.3 }); }, // doira zarbi
  zik: () => { tone(330, { to: 260, dur: 0.12, vol: 0.4, type: 'triangle' }); noise({ dur: 0.16, f: 5200, q: 0.7, vol: 0.3 }); for (const f of [4100, 5300, 6700]) tone(f, { dur: 0.25, vol: 0.035 }); },
  whoosh: () => noise({ dur: 0.28, f: 350, to: 2100, q: 1.3, vol: 0.4, attack: 0.12 }),
  coin: () => [988, 1319].forEach((f, i) => tone(f, { at: i * 0.08, dur: 0.3, type: 'square', vol: 0.06 })),
  buy: () => { [784, 988, 1175].forEach((f, i) => tone(f, { at: i * 0.06, dur: 0.18, type: 'triangle', vol: 0.18 })); noise({ dur: 0.05, f: 6000, vol: 0.12 }); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => { tone(f, { at: i * 0.11, dur: i === 3 ? 0.6 : 0.2, type: 'triangle', vol: 0.24 }); tone(f / 2, { at: i * 0.11, dur: 0.25, type: 'square', vol: 0.05 }); }),
  lose: () => [392, 370, 349, 311].forEach((f, i) => tone(f, { at: i * 0.24, dur: i === 3 ? 0.9 : 0.24, to: i === 3 ? 280 : f, type: 'sawtooth', vol: 0.11, vib: i === 3 ? 9 : 0, vibRate: 7 })),
  draw: () => { tone(440, { dur: 0.13, type: 'triangle', vol: 0.2 }); tone(440, { at: 0.16, dur: 0.16, type: 'triangle', vol: 0.2 }); },
  dizzy: () => { for (let i = 0; i < 7; i++) tone(1500 + (i % 3) * 320, { at: i * 0.13, to: 2300 + (i % 2) * 300, dur: 0.1, vol: 0.09 }); },
  crack: () => { for (let i = 0; i < 7; i++) noise({ at: i * 0.022 + Math.random() * 0.02, dur: 0.035, f: 1500 + Math.random() * 3200, q: 3, vol: 0.45 }); },
  tick: () => tone(1100, { dur: 0.04, vol: 0.1, type: 'square' }),
  // jihozlar
  flick: () => { noise({ dur: 0.03, f: 2600, vol: 0.5 }); tone(720, { to: 260, dur: 0.09, vol: 0.45, type: 'triangle' }); },
  paper: () => { noise({ dur: 0.09, f: 1600, to: 700, q: 0.6, vol: 0.8 }); tone(210, { to: 120, dur: 0.08, vol: 0.3 }); },
  squeak: () => { tone(900, { to: 1750, dur: 0.12, type: 'sawtooth', vol: 0.14, vib: 60, vibRate: 34 }); tone(1650, { at: 0.12, to: 620, dur: 0.26, type: 'sawtooth', vol: 0.14, vib: 80, vibRate: 30 }); tone(160, { to: 90, dur: 0.1, vol: 0.4 }); },
  clang: () => { for (const [f, v, d] of [[523, 0.3, 1.5], [1187, 0.2, 1.2], [1711, 0.14, 0.9], [2694, 0.09, 0.6], [4011, 0.06, 0.4]]) tone(f, { dur: d, vol: v, vib: 5, vibRate: 9 }); noise({ dur: 0.05, f: 3000, vol: 0.5 }); },
  thud: () => { tone(230, { to: 70, dur: 0.22, vol: 0.8 }); tone(1250, { dur: 0.12, vol: 0.12 }); noise({ dur: 0.05, f: 900, vol: 0.6 }); },
  chop: () => { tone(310, { to: 95, dur: 0.16, vol: 0.7, type: 'triangle' }); noise({ dur: 0.07, f: 1300, q: 0.8, vol: 0.9 }); S.crack(); },
  saw: () => { noise({ dur: 0.21, f: 1500, to: 2700, q: 2.2, vol: 0.5, attack: 0.05 }); for (let i = 0; i < 9; i++) noise({ at: i * 0.022, dur: 0.018, f: 2100 + i * 90, q: 5, vol: 0.35 }); },
  splat: () => { noise({ dur: 0.32, f: 900, to: 220, q: 0.7, vol: 1 }); tone(140, { to: 50, dur: 0.25, vol: 0.8 }); for (let i = 0; i < 6; i++) tone(300 + Math.random() * 500, { at: 0.1 + i * 0.06, to: 160, dur: 0.05, vol: 0.13 }); },
};
export function play(name) { if (!muted && ready()) S[name]?.(); }
