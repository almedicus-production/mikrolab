// Barcha tovushlar kodda sintez qilinadi (tashqi audio fayl yo'q). Har ijroda balandlik va kuch biroz o'zgaradi — bir xil takror eshitilmaydi.
let ac, master, wet, noiseBuf = null; try { noiseBuf = new AudioBuffer({ length: 88200, sampleRate: 44100 }); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch (e) { /* ovozsiz */ }
const loops = {}; export let muted = false; const rnd = (a, b) => a + Math.random() * (b - a);
function ctx() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = .8;
    const c = ac.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 5; c.attack.value = .004; c.release.value = .18; const top = ac.createBiquadFilter(); top.type = 'highshelf'; top.frequency.value = 7500; top.gain.value = -5; master.connect(top).connect(c).connect(ac.destination);
    // kafel devorli kichik xonaning qisqa aks-sadosi
    const n = ac.sampleRate * .55 | 0, ir = ac.createBuffer(2, n, ac.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { const t = i / n; lp += ((Math.random() * 2 - 1) - lp) * (.6 - .45 * t); d[i] = lp * Math.pow(1 - t, 3.2) * (i < 300 ? i / 300 : 1); } }
    const cv = ac.createConvolver(); cv.buffer = ir; wet = ac.createGain(); wet.gain.value = .22; wet.connect(cv).connect(master);
  }
  if (ac.state === 'suspended') ac.resume(); return ac;
}
export function mute(v) { muted = v; if (master) master.gain.value = v ? 0 : .8; }
const out = (n, send = 1) => { n.connect(master); if (send) { const g = ac.createGain(); g.gain.value = send; n.connect(g).connect(wet); } };
function noise(dur, type, f0, f1, vol, q = 1, atk = .005, at = 0, send = .6) { const a = ctx(), t = a.currentTime + at, s = a.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = a.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); const g = a.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f).connect(g); out(g, send); s.start(t, Math.random()); s.stop(t + dur + .02); }
function ping(fr, dur, vol, at = 0, send = .8) { const a = ctx(), t = a.currentTime + at, k = rnd(.975, 1.025); fr.forEach(([f, v, d]) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f * k * rnd(.995, 1.005); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol * v, t + .0015); g.gain.exponentialRampToValueAtTime(.0001, t + dur * d); o.connect(g); out(g, send); o.start(t); o.stop(t + dur * d + .02); }); }
function blip(f0, f1, dur, vol, at = 0, type = 'sine') { const a = ctx(), t = a.currentTime + at, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * .7); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.01, dur * .2)); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g); out(g, .5); o.start(t); o.stop(t + dur + .02); }
const GL = [[2350, .5, .42], [4210, .32, .28], [6890, .14, .16]], TB = [[3150, .5, .30], [5480, .26, .2], [7900, .1, .1]];
const S = {
  glass: () => { ping(GL, .5, rnd(.07, .10)); noise(.016, 'highpass', 4500, 4500, .035); }, tube: () => { ping(TB, .45, rnd(.05, .075)); noise(.012, 'highpass', 5200, 5200, .03); },
  dish: () => { ping([[1240, .5, .20], [2690, .35, .14], [4300, .12, .08]], .5, .09); noise(.05, 'bandpass', 2600, 1500, .05, 1.2); },
  metal: () => { ping([[1480, .45, .6], [2730, .3, .45], [4920, .14, .3]], .5, .055); noise(.03, 'highpass', 3000, 3000, .035); }, tweez: () => { ping([[2050, .4, .22], [3620, .3, .18], [5900, .1, .1]], .4, .045); },
  wood: () => { ping([[310, .8, .16], [720, .4, .1]], .5, .2); noise(.04, 'lowpass', 1400, 300, .14); }, soft: () => noise(.09, 'lowpass', 900, 250, .13), paper: () => { noise(.22, 'bandpass', 3200, 1800, .08, .8, .04); noise(.12, 'bandpass', 5000, 3200, .045, 1, .02, .12); },
  drip: () => { const f = rnd(560, 800); blip(f, f * 2.5, .09, .11); }, dripTray: () => { ping([[1900, .4, .12], [3300, .2, .08]], .3, .03); const f = rnd(420, 560); blip(f, f * 2.2, .08, .06); },
  strike: () => { noise(.28, 'bandpass', 2600, 4000, .22, .9, .02); noise(.7, 'lowpass', 2400, 600, .2, .6, .05, .22); }, puff: () => noise(.35, 'lowpass', 700, 180, .32, 1, .02),
  sizzle: () => { noise(1.0, 'bandpass', 4600, 2600, .15, .7, .02); for (let i = 0; i < 7; i++) noise(.025, 'bandpass', rnd(2500, 5200), 1800, .08, 2, .003, rnd(.02, .7)); },
  hiss: () => noise(1.5, 'bandpass', 2400, 1500, .09, .5, .35), boil: () => { noise(1.4, 'lowpass', 500, 380, .16, .8, .2); for (let i = 0; i < 14; i++) { const f = rnd(180, 420); blip(f, f * 1.8, .07, .06, rnd(0, 1.3)); } },
  fizz: () => { noise(2.6, 'highpass', 5200, 4200, .05, .5, .2); for (let i = 0; i < 26; i++) { const f = rnd(1500, 3600); blip(f, f * 1.4, .03, .018, Math.pow(Math.random(), 1.6) * 2.5); } },
  fire: () => { noise(1.6, 'lowpass', 900, 170, .7, .8, .05); noise(.5, 'bandpass', 480, 150, .35, 1, .02); for (let i = 0; i < 8; i++) noise(.03, 'bandpass', rnd(900, 2400), 700, .1, 1.5, .003, rnd(.2, 1.4)); },
  burst: () => { noise(.42, 'lowpass', 1500, 90, .85, .7, .003); blip(130, 42, .30, .5); noise(1.0, 'bandpass', 900, 300, .12, .7, .05, .12); },
  shatter: () => { noise(.07, 'highpass', 2600, 2600, .22, .7, .002); for (let i = 0; i < 13; i++) ping([[rnd(2300, 5200), .5, .22], [rnd(5200, 8200), .22, .12]], .5, rnd(.02, .055), Math.pow(Math.random(), 1.8) * .7); },
  splat: () => { noise(.13, 'lowpass', 900, 240, .3, 1, .004); blip(320, 120, .1, .1, .02); noise(.25, 'bandpass', 1500, 600, .05, .8, .02, .1); },
  pour: () => { noise(.9, 'bandpass', 1100, 1900, .06, 1.1, .12); for (let i = 0; i < 12; i++) { const f = rnd(420, 700) + i * 30; blip(f, f * 1.5, .06, .045, i * .07 + rnd(0, .03)); } }, suck: () => { noise(.38, 'bandpass', 700, 1500, .06, 2.2, .06); blip(260, 420, .3, .025); }, expel: () => { for (let i = 0; i < 4; i++) { const f = rnd(420, 640); blip(f, f * 1.9, .07, .06, i * .075); } },
  scratch: () => noise(.24, 'bandpass', rnd(1500, 2100), 1300, .035, 1.4, .05), rub: () => noise(.3, 'lowpass', 1100, 800, .05, .7, .08), shake: () => { for (let i = 0; i < 3; i++) { ping(TB, .2, .022, i * .16); noise(.1, 'bandpass', 700, 1100, .05, 1, .03, i * .16); } },
  cork: () => { noise(.05, 'lowpass', 1200, 300, .24); ping([[240, 1, .12]], .5, .12); }, screw: () => { for (let i = 0; i < 3; i++) noise(.045, 'bandpass', 2400, 1700, .055, 2, .005, i * .08); }, wrap: () => { for (let i = 0; i < 5; i++) noise(.05, 'bandpass', rnd(2500, 4800), 2500, .06, 1, .008, i * .045); },
  door: () => { noise(.09, 'lowpass', 500, 160, .4); ping([[180, .7, .22], [410, .25, .12]], .6, .16); ping([[1300, .2, .12]], .3, .04, .03); }, beep: () => { ping([[1046, .5, .22]], .5, .06, 0, .3); ping([[1046, .5, .22]], .5, .06, .26, .3); }, ding: () => { ping([[784, .6, .9], [1568, .2, .5]], .6, .07); ping([[1175, .5, .9]], .6, .05, .16); }, tick: () => noise(.018, 'bandpass', 3100, 2500, .03, 3),
  click: () => noise(.025, 'bandpass', 2300, 1700, .11, 1.4), tap: () => ping([[880, .5, .12]], .3, .045), ok: () => { ping([[660, .6, .5]], .5, .06); ping([[990, .6, .7]], .5, .055, .09); }, bad: () => { blip(230, 205, .22, .10, 0, 'triangle'); blip(205, 180, .28, .09, .16, 'triangle'); },
  alarm: () => { for (let i = 0; i < 3; i++) { blip(620, 610, .16, .075, i * .42, 'triangle'); blip(465, 460, .18, .075, i * .42 + .18, 'triangle'); } }, turret: () => { for (let i = 0; i < 4; i++) noise(.03, 'bandpass', 1500, 1100, .05, 3, .004, i * .05); ping([[1900, .5, .2], [3300, .3, .15]], .4, .055, .23); },
};
export const SOUNDS = Object.keys(S);
export function sfx(k) { if (muted) return; try { S[k] && S[k](); } catch (e) { /* ovozsiz davom etadi */ } }
// uzluksiz tovushlar: alanga, suv oqimi, termostat. Past ovozda va sekin suzuvchi — zeriktirmaydi
const LP = { water: ['bandpass', 1900, .085, 900], flame: ['lowpass', 190, .038, 60], incub: ['lowpass', 120, .05, 20], burn: ['lowpass', 620, .22, 260] };
export function loop(k, on) {
  try {
    if (on && !loops[k]) { const a = ctx(), t = a.currentTime, s = a.createBufferSource(), [ty, fr, vol, dev] = LP[k]; s.buffer = noiseBuf; s.loop = true; const f = a.createBiquadFilter(), g = a.createGain(), l = a.createOscillator(), lg = a.createGain(); f.type = ty; f.frequency.value = fr; f.Q.value = .6; l.frequency.value = k === 'burn' ? 5.3 : k === 'water' ? 3.1 : .7; lg.gain.value = dev * .4; l.connect(lg).connect(f.frequency); l.start(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .25); s.connect(f).connect(g); out(g, .3); s.start(); loops[k] = [s, g, l, vol]; }
    if (!on && loops[k]) { const [s, g, l, vol] = loops[k], t = ac.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(vol, t); g.gain.linearRampToValueAtTime(0, t + .2); s.stop(t + .25); l.stop(t + .25); delete loops[k]; }
  } catch (e) { /* */ }
}
