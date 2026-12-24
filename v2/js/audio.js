// Barcha tovushlar kodda sintez qilinadi (tashqi audio fayl yo'q).
let ac, master, noiseBuf = null; try { noiseBuf = new AudioBuffer({ length: 88200, sampleRate: 44100 }); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch (e) { /* ovozsiz */ }
const loops = {}; export let muted = false;
function ctx() {
  if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = .8; const c = ac.createDynamicsCompressor(); master.connect(c).connect(ac.destination); }
  if (ac.state === 'suspended') ac.resume(); return ac;
}
export function mute(v) { muted = v; if (master) master.gain.value = v ? 0 : .8; }
function noise(dur, type, f0, f1, vol, q = 1, atk = .005, at = 0) { const a = ctx(), t = a.currentTime + at, s = a.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = a.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); const g = a.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + dur + .02); }
function ping(freqs, dur, vol, at = 0) { const a = ctx(), t = a.currentTime + at; freqs.forEach(([f, v, d], i) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f * (1 + (Math.random() - .5) * .012); g.gain.setValueAtTime(vol * v, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur * d); o.connect(g).connect(master); o.start(t); o.stop(t + dur * d + .02); }); }
const S = {
  glass: () => { ping([[2350, .5, .5], [4210, .4, .35], [6890, .22, .2], [9100, .1, .12]], .5, .11); noise(.02, 'highpass', 5000, 5000, .06); },
  metal: () => { ping([[1480, .5, .8], [2730, .4, .6], [4920, .25, .4], [7350, .1, .3]], .5, .07); noise(.03, 'highpass', 3000, 3000, .05); },
  wood: () => { ping([[310, .8, .16], [720, .4, .1]], .5, .2); noise(.04, 'lowpass', 1400, 300, .16); },
  soft: () => noise(.09, 'lowpass', 900, 250, .14), paper: () => { noise(.22, 'bandpass', 3200, 1800, .10, .8, .04); noise(.12, 'bandpass', 5200, 3400, .06, 1, .02, .12); },
  drip: () => { const a = ctx(), t = a.currentTime, o = a.createOscillator(), g = a.createGain(); o.frequency.setValueAtTime(620 + Math.random() * 160, t); o.frequency.exponentialRampToValueAtTime(1650, t + .055); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.13, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + .09); o.connect(g).connect(master); o.start(t); o.stop(t + .1); },
  strike: () => { noise(.28, 'bandpass', 2600, 4200, .3, .9, .02); noise(.7, 'highpass', 1400, 700, .22, .6, .05, .22); }, puff: () => noise(.35, 'lowpass', 700, 180, .4, 1, .02), sizzle: () => { noise(.95, 'highpass', 3800, 2300, .22, .7, .02); noise(.5, 'bandpass', 6200, 4200, .1, 2, .02, .1); },
  fire: () => { noise(1.4, 'lowpass', 900, 200, .9, .8, .05); noise(.5, 'bandpass', 500, 160, .5, 1, .02); }, cork: () => { noise(.05, 'lowpass', 1200, 300, .3); ping([[240, 1, .12]], .5, .14); }, screw: () => { for (let i = 0; i < 3; i++) noise(.045, 'bandpass', 2400, 1700, .07, 2, .005, i * .08); },
  click: () => noise(.025, 'bandpass', 2300, 1700, .14, 1.4), tap: () => ping([[880, .5, .12]], .3, .05), ok: () => { ping([[660, .6, .5]], .5, .07); ping([[990, .6, .7]], .5, .07, .09); }, bad: () => { ping([[220, .8, .5], [233, .5, .5]], .5, .12); }, turret: () => { for (let i = 0; i < 4; i++) noise(.03, 'bandpass', 1500, 1100, .06, 3, .004, i * .05); ping([[1900, .5, .2], [3300, .3, .15]], .4, .07, .23); },
};
export function sfx(k) { if (muted) return; try { S[k] && S[k](); } catch (e) { /* ovozsiz davom etadi */ } }
// uzluksiz tovushlar: alanga, suv oqimi
export function loop(k, on) {
  try {
    if (on && !loops[k]) { const a = ctx(), s = a.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = a.createBiquadFilter(), g = a.createGain(); f.type = k === 'water' ? 'bandpass' : 'lowpass'; f.frequency.value = k === 'water' ? 2600 : 210; f.Q.value = .6; g.gain.value = 0; g.gain.linearRampToValueAtTime(k === 'water' ? .10 : .05, a.currentTime + .2); s.connect(f).connect(g).connect(master); s.start(); loops[k] = [s, g]; }
    if (!on && loops[k]) { const [s, g] = loops[k]; g.gain.linearRampToValueAtTime(0, ac.currentTime + .15); s.stop(ac.currentTime + .2); delete loops[k]; }
  } catch (e) { /* */ }
}
