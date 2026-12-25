// Laboratoriya yadrosi: holat, jihozlar bilan harakatlar va "nima bilan nimaga tegilsa nima bo'ladi" qoidalari.
// Aniq ishga (Gram, Burri, ...) xos bosqichlar, savollar va baholash js/labs/ ichida.
import * as THREE from 'three';
import { V, EQ, clamp, smooth } from './geo.js';
import { tween, wait, moveTo, moveTip, dirQ } from './anim.js';
import { items, world, POS, pinset, oxd, plate, incub, INC_SLOT, PLATE_HOME, drawPlateTex, lamp, lampTip, FLAME, tubes, TUBE, slide, SL, tray, BRIDGE, stainTray, stagePos, stageQ, micro, match, paper, wireMat, setGlow } from './props.js';
import { hold, letGo, setPose, hands, plugPose, PLUG } from './hands.js';
import { flameTint, emit, drop, splash, setStream, setLamp, fxState, matchFlame, burnAt, shatter, spill, spatter, fizz } from './fx.js';
import { sfx, loop as sloop } from './audio.js';
import { frameShot, endShot } from './cam.js';
import { REAGENTS, speciesColors } from './sim.js';
import { drawPlate, grow, newPlate, COLONY } from './plate.js';
import { HAZ } from './hazards.js';

export const S = { lab: null, mode: 'train', time: 0, scale: 1, busy: false, finished: false, demo: false };
export function resetState() {
  Object.assign(S, { noteAns: null, plate: newPlate(), picked: null, plateAns: null, abxAns: null, lysoAns: null, lysoAct: 0, pinset: { temp: 20, sterile: false, disk: null }, slideHot: false, time: 0, right: null, left: null, plug: null, plugObj: null, busy: false, lamp: false, loop: { temp: 20, sterile: false, culture: null, dirty: false, contam: false }, slide: null, demo: false, demoSteps: new Set(), f: {}, viol: [], answer: null, finished: false, saved: false, dq: null,
    pip: null, dil: [], soft: null, phageTiter: 0, phageAns: null, vid: null, vidCase: null, vidAns: null, asc: null, ascCase: null, ascAns: null });
}
resetState();
export const ui = { toast() {}, openMicro() {}, openPlate() {}, openIncub() {}, openNote() {}, openVidal() {}, openAscoli() {}, accident() {} };                        // ui.js / main.js to'ldiradi
export const name = id => items[id]?.name || id;
export function violate(key, msg, safety = false) { if (!S.viol.some(v => v.key === key)) S.viol.push({ key, msg, safety }); if (safety || S.mode === 'train') { ui.toast(msg, safety ? 'danger' : 'warn'); sfx('bad'); } }
// Xavfli hodisa: tushuntirish, jarima, imtihonda og'ir xato uchun chetlashtirish (jadval — hazards.js)
const ALIAS = { hotLoopTB: 'hotLoop', dirtyLoopTB: 'dirtyLoop', phenolBoil: 'boiled' };
export function hazard(key) {
  const h = HAZ[key], v = S.viol.find(x => x.key === key); if (v) v.n++; else { S.viol.push({ key, msg: `${h.t}. ${h.w}`, safety: true, d: h.d, p: h.p, n: 1 }); if (ALIAS[key] && !S.viol.some(x => x.key === ALIAS[key])) S.viol.push({ key: ALIAS[key], msg: '', hidden: true }); }
  if (h.d === 3 && S.mode === 'exam') S.dq ||= key; ui.accident(h, key); sfx(h.d === 3 ? 'alarm' : 'bad');
}
export const penalty = () => S.viol.reduce((a, v) => a + (v.p || 0) * Math.min(2, v.n || 1), 0);
// Tanlangan ish moduli: o'ziga xos qoidalar, ranglar va harakatlar
export const cfg = { lab: null };
export const newSlide = () => ({ ink: false, inkMixed: false, spread: false, where: 'hand', degreased: false, saline: false, salineUsed: false, liquid: null, smear: null, contam: false, clumped: false, wet: 0, temp: 20, passes: 0, fixed: false, overheated: false, washedAway: false, reagent: null, rStart: 0, hist: [], blotted: false, oil: false, seed: (Math.random() * 1e9) | 0 });

// ---------------- Ushlash ----------------
const UP = V(0, 1, 0);
export function gripOf(id, low) { // low — probirka shtativdan chiqqach, pastrog'idan ushlanadi
  const it = items[id], home = dir => ({ p: it.home, dir }); if (it.grip) return { obj: it.obj, ...it.grip, home: it.grip.homeDir && home(it.grip.homeDir) }; if (id === 'loop') return { obj: it.obj, at: V(0, LOOP_AT, 0), axis: UP, pose: S.plug != null ? 'penplug' : 'pen', home: home(V(.5, 1, 0)) };
  if (id === 'slide') return { obj: it.obj, at: V(.030, .0006, 0), pose: 'slide' };
  if (id === 'paper') return { obj: it.obj, at: V(.034, .0007, .019), pose: 'paper' };
  if (id === 'wash') return { obj: it.obj, at: V(0, .056, 0), axis: UP, pose: 'wash', home: home(V(.75, .25, .6)) };
  if (id.startsWith('b_')) return { obj: it.obj, at: V(0, it.pinchY, 0), axis: UP, pose: (it.small ? 'dropS' : 'drop') + (S.plug != null ? 'plug' : ''), home: home(id === 'b_oil' ? V(.8, .4, .5) : V(.35, .45, .85)) };
  if (id.startsWith('tube')) return { obj: it.obj, at: V(0, low ? .066 : .126, 0), axis: UP, pose: 'tube', dir: low ? V(-1, -.62, -.30) : undefined, home: home(V(-.45, .10, .9)) };
}
const LOOP_AT = .168, capGrip = { at: V(0, .0395, 0), axis: UP, pose: 'cap', dir: V(1, .35, .25) }, matchGrip = { at: V(0, .038, 0), axis: UP, pose: 'match', dir: V(.7, .95, -.12) }, plugGrip = { at: V(0, .012, 0), axis: UP, pose: 'plug', dir: V(1, .45, .10) };
const REST1 = V(.10, .125, .235), REST2 = V(.03, .125, .225);
export const HOLD_POS = REST1.clone();                                   // o'ng qo'ldagi narsa bo'sh turgandagi joy (chap qo'lda probirka bo'lsa — yaqinroq)
// narsaning tinch turgandagi o'rni
export function restPos(id, at, out = V()) { const it = items[id]; if (id === 'wash') return out.set(at.x + .05, Math.max(.04, at.y - .05), at.z); out.copy(at); if (id === 'slide' || id === 'paper') out.y -= .012; return out.sub(V().copy(it.tip || V()).applyQuaternion(it.heldQ)); }
const tipOf = id => items[id].tip || V();
export const LEFT = { p: V(-.115, .085, .095), q: dirQ(.52, .80, .30) };
export const at = (p, x, y, z) => p.clone().add(V(x, y, z));

export async function pickUp(id) {
  const it = items[id]; if (id === 'slide' && !S.slide) return;
  HOLD_POS.copy(S.left != null ? REST2 : REST1); hold('right', gripOf(id)); await wait(.26); if (id === 'slide') S.slide.where = 'hand'; S.right = id;
  sfx(it.snd ? it.snd : id === 'paper' ? 'paper' : id === 'loop' ? 'metal' : id.startsWith('b_') ? 'screw' : id === 'wash' ? 'soft' : 'glass');
  await moveTo(it.obj, at(it.obj.position, 0, it.lift || .07, .01), it.lift || id === 'paper' ? null : it.heldQ, .38);
}
export async function putDown() {
  const id = S.right, it = items[id]; if (it.onDown && await it.onDown() === false) return;
  if (id === 'slide') { const p = POS.slide; await moveTo(it.obj, at(p, 0, .03, 0), EQ(0, 0, 0), .4, .02); await moveTo(it.obj, p, null, .18); S.slide.where = 'bench'; S.right = null; sfx('glass'); letGo('right'); return; }
  if (id === 'loop' && S.f.loopSterileAfter && !S.loop.dirty) S.f.loopDown = true;
  if (id === 'loop' && S.loop.dirty) hazard(S.lab === 'ziehl' ? 'dirtyLoopTB' : 'dirtyLoop');
  await moveTo(it.obj, at(it.home, 0, it.lift || .04, 0), it.homeQ, .45, .03); await moveTo(it.obj, it.home, null, it.lift ? .32 : .18);
  S.right = null; sfx(it.snd ? it.snd : id === 'paper' ? 'paper' : id === 'loop' ? 'metal' : 'glass'); letGo('right');
}
export async function takeSlide() {
  const g = slide.g, b = items.slidebox.obj; S.slide = newSlide(); resetSlideLook(); g.position.copy(b.localToWorld(V(0, .0292, .0145))); g.quaternion.copy(b.quaternion); g.visible = true;
  hold('right', gripOf('slide')); await wait(.28); S.right = 'slide'; sfx('glass'); await moveTo(g, at(g.position, .02, .10, .03), EQ(0, 0, 0), .5);
}
function resetSlideLook() { slide.film.visible = slide.drop.visible = slide.oil.visible = slide.ink.visible = slide.pap.visible = false; slide.smear.visible = true; setPx(SL.cx); slide.smearMat.opacity = 0; }
export async function placeSlide(where) {
  const g = slide.g, br = where === 'bridge', p = br ? at(BRIDGE, 0, 0, 0) : stagePos(), q = br ? EQ(0, 0, 0) : stageQ();
  if (br) shotSlide('bridge', p); else frameShot([.34, .27, .36], [.42, .13, -.08], { aper: 14, range: .14 });
  if (!br) await moveTo(g, at(p, 0, .008, .13), q, .55, .02); else await moveTo(g, at(p, 0, .045, 0), q, .5, .02);
  await moveTo(g, at(p, 0, br ? .004 : .006, 0), null, br ? .3 : .45); await moveTo(g, p, null, .14); S.right = null; S.slide.where = where; sfx('glass'); letGo('right'); if (br) S.f.onBridge = true; endShot(.45);
}
// Oynacha turgan joyga qarab yaqin kadr
export function shotSlide(where = S.slide?.where, p) {
  const c = p ? p : slide.g.position;
  if (where === 'stage') frameShot([.36, .25, .27], [.43, .125, -.07], { aper: 16, range: .09 });
  else frameShot([c.x + .015, c.y + .155, c.z + .245], [c.x + .012, c.y + .022, c.z - .006], { aper: 16, range: .06 });
}
export const shotLamp = () => frameShot([lampTip.x + .10, .185, .43], [lampTip.x + .015, .115, .02], { aper: 15, range: .10 });
// surtma va tomchining oynachadagi o'rni (Burri usulida tomchi chetga tomiziladi)
let px = SL.cx; export function setPx(x) { px = x; for (const m of [slide.drop, slide.smear, slide.oil]) m.position.x = x; }
export const slideTop = () => slide.g.localToWorld(V(px, SL.H, 0));

// ---------------- Spirtovka ----------------
export async function lampOn() {
  const cap = lamp.cap, g = match.g; frameShot([lampTip.x + .12, .215, .50], [lampTip.x + .05, .078, .04]);
  const pk = S.plug != null ? 'plug' : ''; hold('right', { obj: cap, ...capGrip, pose: 'cap' + pk }); await wait(.42);
  await moveTo(cap, lamp.capOn.clone().add(V(0, .035, 0)), null, .28); sfx('glass'); await moveTo(cap, lamp.capOff.clone().add(V(0, .015, 0)), null, .34, .01); await moveTo(cap, lamp.capOff, null, .16); sfx('glass'); letGo('right'); await wait(.22);
  // gugurt
  const b = match.box; g.visible = true; g.quaternion.copy(dirQ(.85, .62, .30)); g.position.copy(b.localToWorld(V(-.018, .009, .021))); hold('right', { obj: g, ...matchGrip, pose: 'match' + pk }); await wait(.28);
  sfx('strike'); await moveTo(g, b.localToWorld(V(.026, .010, .021)), null, .24); matchFlame.o.visible = true; matchFlame.m.uniforms.k.value = .1; await tween(.25, k => { matchFlame.m.uniforms.k.value = .1 + k * .9; matchFlame.o.position.copy(g.position); g.position.y += .0012; });
  const F = at(lampTip, .004, .003, .004), p0 = g.position.clone(); await tween(.55, k => { const e = smooth(k); g.position.lerpVectors(p0, F, e); g.position.y += Math.sin(e * Math.PI) * .03; matchFlame.o.position.copy(g.position); });
  setLamp(true); S.lamp = true; S.f.lit = true; sfx('puff'); sloop('flame', true); await wait(.3);
  const p1 = g.position.clone(); await tween(.32, k => { g.position.lerpVectors(p1, at(F, .07, .05, .06), smooth(k)); g.position.x += Math.sin(k * 40) * .004; matchFlame.o.position.copy(g.position); matchFlame.m.uniforms.k.value = Math.max(.05, 1 - k * 1.4); });
  matchFlame.o.visible = false; emit('smoke', g.position, 4); g.visible = false; letGo('right'); endShot(.7);
}
export async function lampOff() {
  const cap = lamp.cap; shotLamp(); hold('right', { obj: cap, ...capGrip }); await wait(.42);
  await moveTo(cap, lamp.capOn.clone().add(V(.012, .06, .01)), null, .42, .02); await moveTo(cap, lamp.capOn, null, .2); setLamp(false); sloop('flame', false); S.lamp = false; sfx('glass'); emit('smoke', at(lampTip, 0, .05, 0), 5); letGo('right');
  if (S.f.cultureTaken || S.slide) S.f.capOff = true; endShot(.7);
}
// ---------------- Qovuzloq va probirka ----------------
export async function flameLoop() {
  const o = items.loop.obj, q = dirQ(.62, .70, .42), T = at(FLAME, 0, -.006, 0); shotLamp(); await moveTip(o, V(), T, q, .55, .02);
  if (S.loop.culture && !S.f.smear && !S.f.inoculated) { spatter(T, 0xe2c77a, 9, 1.3); hazard('loopSpatter'); } if (S.loop.culture || S.loop.dirty) { emit('smoke', at(T, 0, .02, 0), 6); sfx('sizzle'); }
  const b = o.position.clone(); let burned = false;
  await tween(1.7, k => { S.loop.temp = Math.max(S.loop.temp, 20 + 900 * Math.min(1, k * 1.5)); const u = k < .5 ? 0 : (k - .5) * 2; o.position.copy(b).addScaledVector(V(0, 1, 0).applyQuaternion(q), -.03 * Math.sin(u * Math.PI)); o.position.x += Math.sin(k * 21) * .0006; if (k > .4 && !burned) { burned = true; blob().visible = false; } });
  if (S.loop.dirty) { if (S.f.smear || S.f.inoculated) S.f.loopSterileAfter = true; } else if (!S.f.cultureTaken) S.f.loopSterile1 = true;
  if (S.loop.culture && !S.f.smear) ui.toast(`Kultura alangada kuyib ketdi — qaytadan oling.`, 'warn'); cfg.lab?.onFlame?.();
  Object.assign(S.loop, { sterile: true, culture: null, dirty: false, contam: false }); if (items.plate) S.plate.flamedSince = true; await moveTip(o, V(), at(T, .05, .02, .07), items.loop.heldQ, .35); endShot(.35);
}
const blob = () => items.loop.obj.userData.blob;
// Paxta tiqin. O'ng qo'lda narsa bo'lsa, u joyidan qimirlamaydi: chap qo'l probirka og'zini jimjiloqqa olib keladi,
// jimjiloq tiqinni ushlab qoladi (yopishda — aksincha). O'ng qo'l bo'sh bo'lsa, tiqinni o'zi sug'uradi.
const _pp = V(), _pq = new THREE.Quaternion();
function holdPlug() { const pl = S.plugObj; hands.right.h.root.add(pl); pl.quaternion.setFromUnitVectors(UP, V().copy(PLUG.a).normalize()); pl.position.copy(PLUG.c).sub(V().copy(PLUG.at).applyQuaternion(pl.quaternion)); pl.scale.setScalar(1); pl.visible = true; }
function seatPlug(o) { const pl = S.plugObj; o.add(pl); pl.position.set(0, TUBE.L, 0); pl.quaternion.identity(); pl.scale.setScalar(1); pl.visible = true; S.plug = null; S.plugObj = null; sfx('cork'); }
// probirka og'zi jimjiloqdagi tiqin ostida turishi kerak bo'lgan holat
function atFinger() { hands.right.h.root.updateMatrixWorld(true); plugPose(_pp, _pq); const u = V(0, 1, 0).applyQuaternion(_pq); return { u, q: dirQ(u.x, u.y, u.z), p: _pp.clone().addScaledVector(u, -TUBE.L) }; }
const mouth = o => { o.updateMatrixWorld(true); return { p: o.localToWorld(V(0, TUBE.L, 0)), u: V(0, 1, 0).transformDirection(o.matrixWorld), q: o.getWorldQuaternion(new THREE.Quaternion()) }; };
const basePose = () => S.right === 'loop' ? 'pen' : items[S.right].small ? 'dropS' : 'drop';
const shotAt = c => frameShot([c.x + .03, c.y + .10, c.z + .44], [c.x + .015, c.y - .012, c.z]);
const shotHands = f => shotAt(f.p.clone().addScaledVector(f.u, TUBE.L).add(V(-.035, -.01, 0)));
async function pullPlug(i) {
  const o = items['tube' + i].obj, pl = o.userData.plug;
  if (S.right) {
    const f = atFinger(), b = basePose(); shotHands(f); setPose('right', b + 'open'); await moveTo(o, f.p.clone().addScaledVector(f.u, -.06).add(V(0, 0, -.02)), f.q, .55); await moveTo(o, f.p, null, .34); setPose('right', b + 'plug'); await wait(.26);
    S.plug = i; S.plugObj = pl; holdPlug(); sfx('cork'); await moveTo(o, f.p.clone().addScaledVector(f.u, -.045), null, .32); await moveTo(o, LEFT.p, LEFT.q, .5);
  } else {
    await moveTo(o, LEFT.p, LEFT.q, .5, .01); const m = mouth(o), grip = m.p.clone().addScaledVector(m.u, .010);
    hold('right', { obj: pl, ...plugGrip }); await wait(.42); world.attach(pl); S.plug = i; S.plugObj = pl; sfx('cork'); await moveTo(pl, grip.clone().addScaledVector(m.u, .035), null, .3); await moveTo(pl, grip.clone().add(V(.10, .07, .05)), null, .35); hands.right.h.root.attach(pl); letGo('right'); await wait(.32); holdPlug();
  }
}
async function pushPlug(i) {
  const o = items['tube' + i].obj, pl = S.plugObj;
  if (S.right) {
    const f = atFinger(), b = basePose(); shotHands(f); await moveTo(o, f.p.clone().addScaledVector(f.u, -.06).add(V(0, 0, -.02)), f.q, .55); await moveTo(o, f.p, null, .32); seatPlug(o); setPose('right', b + 'open'); await wait(.22);
    await moveTo(o, f.p.clone().addScaledVector(f.u, -.055), null, .32); setPose('right', b);
  } else {
    shotMouth(); const m = mouth(o); world.attach(pl); pl.scale.setScalar(1); pl.visible = true; pl.position.copy(m.p).add(V(.10, .07, .05)); pl.quaternion.copy(m.q); hold('right', { obj: pl, ...plugGrip }); await wait(.3); await moveTo(pl, m.p.clone().addScaledVector(m.u, .035), m.q, .4); await moveTo(pl, m.p, null, .25); seatPlug(o); hold('right', { obj: pl, ...plugGrip }); await wait(.08); letGo('right'); await wait(.2);
  }
}
const withTube = id => id === 'loop' || id.startsWith('b_');               // chap qo'lda probirka turganda o'ng qo'lda ushlash mumkin bo'lgan narsalar
export async function takeTube(i) {
  const it = items['tube' + i], o = it.obj; HOLD_POS.copy(REST2); if (S.right) moveTo(items[S.right].obj, restPos(S.right, HOLD_POS), items[S.right].heldQ, .6); // o'ng qo'l ish joyiga keladi va shu yerda qoladi
  hold('left', gripOf('tube' + i)); await wait(.36); S.left = i; sfx('glass'); await moveTo(o, at(o.position, 0, .145, .01), null, .42); hold('left', gripOf('tube' + i, true)); if (!S.right) shotMouth(); await pullPlug(i); endShot(.3);
}
const shotMouth = () => shotAt(LEFT.p.clone().add(V(0, TUBE.L, 0).applyQuaternion(LEFT.q)));
export async function flameTube() {
  const i = S.left, o = items['tube' + i].obj, tb = S.tubes[i], q = dirQ(.72, .62, .25), m = V(0, TUBE.L - .002, 0).applyQuaternion(q); shotLamp();
  for (let p = 0; p < 2; p++) { await moveTo(o, at(FLAME, -.022, -.002, 0).sub(m), q, p ? .28 : .55, p ? 0 : .02); await tween(.42, k => { o.position.copy(at(FLAME, -.022 + .034 * smooth(k), -.002, 0).sub(m)); o.rotateY(.02); }); }
  await moveTo(o, LEFT.p, LEFT.q, .5); if (!tb.taken) { tb.flamedOpen = true; S.f.tubeFlameOpen = true; } else { tb.flamedClose = true; S.f.tubeFlameClose = true; }
  const now = performance.now(); tb.heat = (tb.heat || 0) * Math.exp(-(now - (tb.heatT || now)) / 14000) + 1; tb.heatT = now; if (tb.heat > 2.9) { await tubeBurst(i); return; } if (tb.heat > 1.95) { emit('steam', mouth(o).p, 3); hazard('tubeHot'); } endShot(.3);
}
// Uzoq qizdirilgan probirka yoriladi: siniqlar va tirik kultura stolga to'kiladi
async function tubeBurst(i) {
  const it = items['tube' + i], o = it.obj, tb = S.tubes[i], p = V(0, .07, 0).applyMatrix4(o.matrixWorld), pl = o.userData.plug; sfx('burst'); fxState.shake = .5; shatter(p, 1, .0015); splash(p, tb.growth, 12, 1.2); o.visible = false; if (S.plugObj) S.plugObj.visible = false; S.left = null; letGo('left'); S.plug = null; S.plugObj = null; if (S.right) setPose('right', gripOf(S.right).pose);
  frameShot([p.x + .10, .24, p.z + .38], [p.x + .01, .02, p.z], { aper: 15 }); await wait(.32); spill(p.x, p.z, 0xc99a45, .055, .75); sfx('splat'); hazard('tubeBurst'); await wait(1.7);
  if (!S.dq) { o.add(pl); pl.position.set(0, TUBE.L, 0); pl.quaternion.identity(); pl.scale.setScalar(1); pl.visible = true; o.position.copy(it.home); o.quaternion.copy(it.homeQ); o.visible = true; Object.assign(tb, { heat: 0, taken: false, flamedOpen: false, flamedClose: false }); ui.toast(`Laborant yangi probirka qo'ydi.`); } endShot(.6);
}
export async function takeCulture() {
  const i = S.left, t = items['tube' + i].obj, tb = S.tubes[i], o = items.loop.obj, q = LEFT.q; t.updateMatrixWorld(); const L = (x, y, z) => t.localToWorld(V(x, y, z));
  const c = L(0, .10, 0); frameShot([c.x + .02, c.y + .07, c.z + .30], [c.x, c.y - .008, c.z], { aper: 16, range: .07 });
  await moveTip(o, V(), L(0, .20, 0), q, .6, .02); await moveTip(o, V(), L(0, .125, 0), null, .3); await moveTip(o, V(), L(-.0045, .092, -.002), null, .28);
  const glowing = S.loop.temp > 500; if (!glowing) S.loop.temp = Math.min(S.loop.temp, 45); await wait(.3); await moveTip(o, V(), L(0, .060, .0012), null, .4); await moveTip(o, V(), L(0, .050, .0022), null, .25);
  if (glowing) { emit('smoke', L(0, .15, 0), 9); sfx('sizzle'); spatter(L(0, .13, 0), tb.growth, 8, 1.1); hazard(S.lab === 'ziehl' ? 'hotLoopTB' : 'hotLoop'); }
  S.loop.temp = Math.min(S.loop.temp, 40); if (!S.loop.sterile) { S.loop.contam = true; violate('loopContam', `Qovuzloq oldindan cho'g'lantirilmadi — preparatga begona mikroblar tushadi.`); }
  if (!tb.flamedOpen) { S.loop.contam = true; violate('tubeMouth', `Probirka og'zi alangadan o'tkazilmadi — kultura ifloslanishi mumkin.`); }
  await tween(.8, k => { const a = L(Math.sin(k * 18) * .002, .050 + k * .010, .0022 - k * .002); o.position.copy(a); }); const bl = blob(); bl.material.color.setHex(tb.growth); bl.visible = true;
  Object.assign(S.loop, { culture: tb.sp.slice(), sterile: false, dirty: true }); tb.taken = true; S.f.cultureTaken = true; await moveTip(o, V(), L(0, .175, 0), q, .5); await moveTip(o, V(), at(L(0, .16, 0), .07, .03, .06), items.loop.heldQ, .35); endShot(.2);
}
export async function returnTube() {
  const i = S.left, it = items['tube' + i], o = it.obj, tb = S.tubes[i]; if (tb.taken && !tb.flamedClose) violate('tubeClose', `Probirka og'zi yopishdan oldin alangadan o'tkazilmadi.`);
  await pushPlug(i); endShot(0); hold('left', gripOf('tube' + i)); await moveTo(o, at(it.home, 0, .145, .01), it.homeQ, .5, .02);
  await moveTo(o, it.home, null, .4); sfx('wood'); S.left = null; letGo('left'); if (tb.taken) S.f.tubeReturned = true; tb.flamedOpen = tb.flamedClose = tb.taken = false;
}
export async function loopOnSlide() {
  const wetOn = cfg.lab.smearOn;   const sl = S.slide, o = items.loop.obj, top = slideTop(), q = sl.where === 'stage' ? dirQ(.3, .5, 1) : dirQ(.62, .62, .55); shotSlide(); await moveTip(o, V(), at(top, 0, .02, 0), q, .55, .01); await moveTip(o, V(), at(top, 0, .0014, 0), q, .24);
  if (!S.loop.culture) { await moveTip(o, V(), at(top, 0, .04, 0), q, .25); ui.toast(`Qovuzloqda kultura yo'q.`, 'warn'); endShot(.2); return; }
  if (S.loop.temp > 200 && sl.liquid) { emit('steam', top, 5); sfx('sizzle'); }
  const R = .0072; slide.smear.scale.setScalar(.25); const had = !!sl.smear;
  await tween(2.4, k => { const a = k * Math.PI * 9, r = R * smooth(Math.min(1, k * 1.15)); o.position.set(top.x + Math.cos(a) * r, top.y + .0014, top.z + Math.sin(a) * r * .9); if (!had && wetOn !== 'ink') { slide.smearMat.opacity = .55 * k; slide.smearMat.color.setHex(0xe9e2cd); slide.smear.scale.setScalar(.3 + .7 * smooth(k)); slide.drop.scale.set(1 + k * .9, Math.max(.12, 1 - k * .9), 1 + k * .9); } });
  slide.smear.scale.setScalar(1); if (wetOn !== 'ink') slide.drop.visible = false; blob().visible = false; sl.smear = new Set([...(sl.smear || []), ...S.loop.culture]); if (S.loop.contam) { sl.contam = true; sl.smear.add('bs'); }
  if (!sl.degreased) { sl.clumped = true; violate('noDegrease', `Oynacha yog'sizlantirilmagan — surtma bir joyga to'planib qoladi.`); }
  if (wetOn === 'ink') { if (sl.liquid === 'ink') sl.inkMixed = true; else violate('noInk', `Burri usulida kultura oynacha chetidagi tush tomchisiga aralashtiriladi.`); } else if (sl.liquid === 'nacl') sl.salineUsed = true; else if (wetOn !== null) { sl.clumped = true; violate('noSaline', `Zich muhitdagi kultura uchun oynachaga avval 1–2 tomchi fiziologik eritma tomiziladi.`); }
  S.loop.culture = null; S.loop.dirty = true; sl.liquid = null; sl.wet = 1; S.f.smear = true; await moveTip(o, V(), at(top, .04, .05, .04), items.loop.heldQ, .35); endShot(.4);
}
// ---------------- Oynacha ----------------
export async function flameSlide() {
  const sl = S.slide, g = slide.g, y = lampTip.y + .040, c = -.004; shotLamp(); await moveTo(g, V(lampTip.x - c + .055, y + .012, lampTip.z), EQ(0, 0, 0), .5, .015); fxState.squash = 1;
  await moveTo(g, V(lampTip.x - c + .010, y, lampTip.z), null, .26); await tween(.42, k => { g.position.x = lampTip.x - c + .010 - .024 * smooth(k); }); await moveTo(g, V(lampTip.x - c + .06, y + .014, lampTip.z + .02), null, .32); fxState.squash = 0; sl.temp += 38;
  const wetR = sl.reagent || (sl.liquid === 'h2o2' ? 'h2o2' : null), tp = slideTop();
  if (wetR) {
    if (wetR === 'alc') { burnAt(tp, 1.9, 3, .55, .018); hazard('slideFire'); } else if (wetR === 'h2so4') { spatter(tp, REAGENTS.h2so4.color, 16, 2); emit('steam', tp, 14); fxState.shake = .4; sfx('boil'); hazard('acidHeat'); } else if (wetR === 'h2o2') { spatter(tp, 0xe8f4ff, 12, 1.5); emit('steam', tp, 8); hazard('peroxHeat'); sl.liquid = null; sl.h2o2 = false; slide.drop.visible = false; } else { emit('smoke', tp, 9); sfx('boil'); hazard(wetR === 'cfuk' ? 'phenolBoil' : 'boilStain'); } if (sl.smear) sl.overheated = true; if (wetR === 'alc') { endReagent(); slide.film.visible = false; } await wait(.5);
  } else if (sl.oil) { burnAt(tp, 1.6, 2, .4, .01); emit('smoke', at(tp, 0, .02, 0), 12, 0x1d1d1e); sl.oil = false; slide.oil.visible = false; sl.overheated = true; hazard('oilFlame'); await wait(.5); }
  else if (!sl.smear) { if (sl.liquid) { emit('steam', slideTop(), 4); sl.liquid = null; sl.saline = false; slide.drop.visible = false; } else { sl.degreased = true; S.f.degrease = true; } }
  else if (sl.liquid === 'water' || sl.wet > 0) { emit('steam', slideTop(), 4); if (sl.liquid === 'water') sl.liquid = null; sl.wet = Math.max(0, sl.wet - .5); if (sl.wet > 0 && S.mode === 'train') ui.toast(`Surtma hali nam — quriguncha kuting yoki yana ehtiyotlab quriting.`); }
  else { sl.passes++; if (sl.passes >= 3 && !sl.fixed) { sl.fixed = true; if (S.mode === 'train') ui.toast(`Surtma fiksatsiya qilindi.`, 'ok'); } }
  if (sl.smear && sl.temp > 124 && !sl.overheated) { sl.overheated = true; emit('smoke', slideTop(), 10); sfx('sizzle'); violate('overheat', `Surtma kuyib ketdi — oynacha juda tez-tez qizdirildi.`); }
  endShot(.5);
}
// Qizigan oynachaga sovuq suyuqlik tegsa — yoriladi. Yangi oynacha olib, surtma boshidan tayyorlanadi
export async function crackSlide() {
  const p = slide.g.position.clone(), held = S.right === 'slide'; emit('steam', p, 8); sfx('sizzle'); await wait(.25); slide.g.visible = false; shatter(at(p, 0, .004, 0), .7, S.slide.where === 'bridge' ? tray.y + .001 : .0015); S.slide = null; if (held) { S.right = null; letGo('right'); }
  Object.assign(S.f, { smear: false, cultureTaken: false, tubeReturned: false, tubeFlameOpen: false, tubeFlameClose: false, loopSterile1: false, loopSterileAfter: false, loopDown: false, onBridge: false }); slide.g.position.copy(POS.slide); hazard('glassCrack'); await wait(1.2);
}
const HOT = 96;
export function endReagent() { const sl = S.slide; if (sl.reagent) { sl.hist.push({ r: sl.reagent, dur: S.time - sl.rStart }); sl.reagent = null; } }
export function setFilm(r, small) { const m = slide.filmMat, R = REAGENTS[r], clear = R.op < .5; m.color.setHex(R.color); m.opacity = clear ? .09 : .93; m.emissive.setHex(R.color).multiplyScalar(clear ? .02 : .10); m.userData.u.uEdge.value.set(2, clear ? .38 : .1, 1); (small ? slide.drop : slide.film).visible = true; (small ? slide.film : slide.drop).visible = false; }
export async function bottleOnSlide(id) {
  const r = id.slice(2), sl = S.slide, o = items[id].obj, top = slideTop(), stage = sl.where === 'stage', q = stage ? dirQ(.28, .60, 1) : dirQ(.30, 1, .34), small = r === 'oil' || r === 'nacl' || r === 'ink' || r === 'h2o2'; if (r === 'ink' && !sl.smear) setPx(.021); top.copy(slideTop()); shotSlide();
  await moveTip(o, V(), at(top, 0, stage ? .012 : .026, 0), q, .6, .015); await wait(.15); const n = small ? 1 : 3; let grow = 0;
  for (let i = 0; i < n; i++) await drop(() => o.position, at(top, (i - (n - 1) / 2) * .008, 0, 0), REAGENTS[r].color, r === 'oil' ? .0021 : .0019, () => {
    if (r === 'oil') { slide.oil.visible = true; tween(.7, k => slide.oil.scale.set(.45 + .55 * smooth(k), 1.6 - .6 * k, .45 + .55 * smooth(k))); return; }
    if (sl.smear && small) return; if (!i) setFilm(r, small); const M = small ? slide.drop : slide.film, a = grow, b = (i + 1) / n; grow = b; tween(.55, k => { const s = .28 + .72 * (a + (b - a) * smooth(k)); M.scale.set(s, .55 + .45 * s, Math.min(1, s * 1.5)); });
  });
  if (!small && sl.temp > HOT) { await moveTip(o, V(), at(top, .05, .075, .05), items[id].heldQ, .3); await crackSlide(); endShot(.6); return; }
  if (r === 'ink') { if (!sl.smear) { sl.liquid = 'ink'; sl.ink = true; } else ui.toast(`Surtma allaqachon tayyor — tush kerak emas.`, 'warn'); }
  else if (r === 'h2o2') { sl.liquid = 'h2o2'; sl.h2o2 = true; }
  else if (r === 'nacl') { if (sl.reagent) endReagent(); if (!sl.smear) { sl.liquid = 'nacl'; sl.saline = true; } else ui.toast(`Surtma allaqachon tayyor — eritma kerak emas.`, 'warn'); }
  else if (r === 'oil') { sl.oil = true; if (sl.reagent || sl.liquid) violate('oilWet', `Immersion yog'i faqat quruq preparatga tomiziladi.`); }
  else {
    endReagent(); sl.liquid = null; sl.reagent = r; sl.rStart = S.time; runoff(r, 3);
    if (sl.where !== 'bridge') { violate('bench', `Bo'yash lotok ustidagi shisha ko'prikchada bajariladi — bo'yoq stolga oqdi.`); if (stage) hazard('waterMicro'); else { spill(top.x + .004, top.z + .012, REAGENTS[r].color, .045, REAGENTS[r].op < .5 ? .18 : .8); sfx('splat'); if (r === 'h2so4') hazard('acidSpill'); } } if (sl.smear && !sl.fixed && r === 'alc') sl.washedAway = true;
    if (sl.smear && !sl.fixed) violate('unfixed', `Surtma fiksatsiya qilinmagan — bakteriyalar oynachaga qotmagan!`); if (sl.smear && sl.wet > .05) violate('wetstain', `Surtma qurimasdan bo'yaldi.`);
    if (r === 'alc' && S.lamp && lampTip.distanceTo(top) < .12) await fireSpirit(true);
  }
  await moveTip(o, V(), at(top, .05, .075, .05), items[id].heldQ, .4); endShot(small ? .45 : .8);
}
// Ortiqcha suyuqlik oynacha chetidan lotokka oqadi
function runoff(r, n) {
  const sl = S.slide; if (!sl || sl.where !== 'bridge') return; const col = REAGENTS[r].color;
  for (let i = 0; i < n; i++) setTimeout(() => { const s = Math.random() < .5 ? -1 : 1, e = slide.g.localToWorld(V(-.012 + Math.random() * .045, 0, s * SL.W / 2)), f = V(e.x, tray.y, e.z + s * .002); drop(() => e, f, col, .0014, () => stainTray(col, f.x, f.z, r === 'water' || r === 'alc' ? .25 : .8)); }, i * 170 + 120);
}
export async function washSlide() {
  const wasHot = S.slide.temp > HOT, sl = S.slide, o = items.wash.obj, top = slideTop(), q = EQ(0, .25, .9), tip = items.wash.tip; shotSlide(); if (sl.where !== 'stage') frameShot([top.x - .03, top.y + .20, top.z + .33], [top.x + .02, top.y + .035, top.z], { aper: 15, range: .10 });
  await moveTip(o, tip, at(top, .008, .052, 0), q, .75, .02); const was = sl.reagent || (sl.hist.length ? sl.hist[sl.hist.length - 1].r : 'water'), c0 = slide.filmMat.color.clone(), op0 = slide.film.visible ? slide.filmMat.opacity : .09, em0 = slide.filmMat.emissive.clone(), wc = new THREE.Color(REAGENTS.water.color); slide.film.visible = true; slide.drop.visible = false; if (op0 <= .1) setFilm('water');
  sloop('water', true); let next = 0; const T0 = performance.now(); runoff(was === 'water' ? 'water' : was, 5);
  await tween(1.9, k => { const p = o.localToWorld(tip.clone()), x = Math.sin(k * 9) * .012; const hit = at(top, x, .0008, Math.cos(k * 7) * .004); setStream(p, V(-.68, -.73, 0).applyQuaternion(o.quaternion), hit); if (k > next) { next += .05; if (wasHot && k < .2) emit('steam', hit, 1); splash(hit, REAGENTS.water.color, 2, .8); } const e = smooth(Math.min(1, k * 1.3)); slide.filmMat.color.lerpColors(c0, wc, e); slide.filmMat.emissive.copy(em0).multiplyScalar(1 - e); slide.filmMat.opacity = op0 + (.09 - op0) * e; slide.film.scale.set(1, 1 + .15 * Math.sin(k * 40), 1); });
  setStream(null); sloop('water', false); if (wasHot) { await moveTip(o, tip, at(top, .06, .12, .05), items.wash.heldQ, .35); await crackSlide(); endShot(.6); return; } setFilm('water'); if (slide.pap.visible) slide.pap.material.color.lerp(new THREE.Color(0xffffff), .5); slide.film.scale.set(1, 1, 1); runoff('water', 4); endReagent(); sl.hist.push({ r: 'water', dur: 0 }); sl.liquid = 'water'; sl.wetT = 0; if (sl.smear && !sl.fixed) sl.washedAway = true;
  if (sl.where !== 'bridge') { violate('bench', `Yuvish lotok ustida bajariladi — suv stolga oqdi.`); if (sl.where === 'stage') hazard('waterMicro'); else { spill(top.x, top.z + .01, 0xcfe0ea, .07, .22); sfx('splat'); } } await moveTip(o, tip, at(top, .06, .12, .05), items.wash.heldQ, .5); endShot(.5);
}
const pressPad = new THREE.Object3D();
export async function blotSlide() {
  const sl = S.slide, o = items.paper.obj, top = slideTop(), stage = sl.where === 'stage', bench = sl.where === 'bench', yaw = stage ? slide.g.rotation.y : 0, flat = EQ(0, yaw, bench ? .20 : 0), lay = at(top, .004, bench ? .008 : .0008, .004), wet = sl.liquid || sl.reagent;
  frameShot([top.x - .02, top.y + .215, top.z + .29], [top.x + .02, top.y + .012, top.z - .002]);
  // qog'oz chap cheti bilan tushib, yotqiziladi
  await moveTo(o, at(lay, .006, .055, .012), EQ(.06, yaw, .16), .6, .02); await moveTo(o, at(lay, .001, .007, 0), EQ(0, yaw, .16), .34); await moveTo(o, lay, flat, .28); sfx('paper');
  paper.mark.material.color.setHex(wet && REAGENTS[wet].op > .5 ? REAGENTS[wet].color : 0x9fb0ba).lerp(new THREE.Color(0xffffff), .25); const soak = tween(1.5, k => { if (wet) paper.mark.material.opacity = .8 * k; });
  if (!stage && !bench) { // barmoq uchlari bilan ustidan yengil bosib chiqadi
    const Y = lay.y + .0012, P = (x, y, z) => V(top.x + x, Y + y, top.z + z); pressPad.position.copy(P(.030, .020, .004)); pressPad.quaternion.identity(); hold('right', { obj: pressPad, at: V(), pose: 'press' }); await wait(.22);
    await moveTo(pressPad, P(-.010, .012, .002), null, .26); for (const x of [-.012, .010]) { await moveTo(pressPad, P(x, 0, .002), null, .16); await moveTo(pressPad, P(x + .004, 0, .002), null, .22); await moveTo(pressPad, P(x + .012, .010, .002), null, .14); }
    await moveTo(pressPad, P(.034, .018, .010), null, .2); hold('right', gripOf('paper')); await wait(.36);
  }
  await soak; endReagent(); slide.film.visible = slide.drop.visible = false; if (sl.liquid || sl.wet > 0) { sl.liquid = null; sl.wet = 0; }
  if (sl.hist.some(h => ['fuk', 'ves', 'mbl'].includes(h.r))) sl.blotted = true; await moveTo(o, at(lay, .002, .012, .002), EQ(0, yaw, .14), .28); await moveTo(o, at(top, .05, .085, .06), items.paper.heldQ, .5); endShot(.6);
}
// ---------------- Burri: silliq oyna bilan yupqa surtma ----------------
export async function spreadSmear() {
  const sl = S.slide, o = items.spreader.obj, top = slideTop(), q = EQ(0, 0, .60);
  if (!sl.smear) { ui.toast(`Avval kulturani tush tomchisiga aralashtiring.`, 'warn'); return; }
  if (sl.spread) { ui.toast(`Surtma allaqachon yoyilgan.`); return; }
  shotSlide(); const SPT = V(-.034, .0006, 0); await moveTip(o, SPT, at(top, .004, .010, 0), q, .55, .015); await moveTip(o, SPT, at(top, .004, .0013, 0), q, .22); await wait(.2);
  if (sl.wet <= 0) { violate('drySpread', `Tomchi qurib qolgan — yupqa surtma chiqmadi. Yoyish tomchi nam paytida bajariladi.`); }
  else {
    slide.ink.visible = true; slide.ink.scale.set(.06, 1, 1); slide.drop.visible = false; slide.smear.visible = false; sfx('rub');
    await tween(1.25, k => { const e = smooth(k); slide.ink.scale.x = .06 + .94 * e; o.position.copy(at(top, .004 - .040 * e, .0013, 0)).sub(SPT.clone().applyQuaternion(q)); });
    sl.spread = true; S.f.spread = true; sl.wet = Math.min(sl.wet, .55); sfx('glass');
  }
  await moveTip(o, SPT, at(top, -.03, .05, .03), items.spreader.heldQ, .4); endShot(.5);
}
// ---------------- Sil–Nilsen: filtr qog'oz, par hosil qilish, pinset ----------------
export async function paperOnSlide() {
  const o = items.paper.obj, top = slideTop(); shotSlide();
  await moveTo(o, at(top, .004, .045, .010), EQ(.05, 0, .14), .55, .015); await moveTo(o, at(top, .001, .005, 0), EQ(0, 0, .10), .3); await moveTo(o, at(top, 0, .0012, 0), EQ(0, 0, 0), .24); sfx('paper');
  slide.pap.visible = true; slide.pap.material.color.setHex(0xe6e4dc); S.slide.paperUsed = true;
  await moveTo(o, at(top, .05, .085, .06), items.paper.heldQ, .5); endShot(.5);
}
export async function removePaper() {
  const sl = S.slide, o = items.pinset.obj, top = slideTop(), q = dirQ(.45, .92, .35); shotSlide();
  if (S.slideHot) violate('hotPaper', `Qog'oz issiq preparatdan olindi — avval sovishini kutish kerak.`);
  await moveTip(o, V(0, 0, 0), at(top, -.016, .012, 0), q, .5, .01); pinset.squeeze(0); await moveTip(o, V(), at(top, -.016, .0016, 0), q, .28); pinset.squeeze(1); sfx('tweez'); await wait(.25);
  slide.pap.visible = false; sl.paperRemoved = true;
  await moveTip(o, V(), at(top, -.01, .06, .02), items.pinset.heldQ, .45); pinset.squeeze(0); endShot(.5);
}
export async function steamSlide() {
  const sl = S.slide, g = slide.g, y = lampTip.y + .058; shotLamp();
  if (sl.reagent !== 'cfuk') { ui.toast(`Avval qog'oz ustiga karbolli fuksin tomizing.`, 'warn'); return; }
  await moveTo(g, V(lampTip.x + .02, y + .01, lampTip.z), EQ(0, 0, 0), .55, .015); await moveTo(g, V(lampTip.x + .004, y, lampTip.z), null, .3);
  sl.steam = (sl.steam || 0) + 1; sfx('hiss'); for (let i = 0; i < 4; i++) { emit('steam', slideTop(), 3); await wait(.28); }
  sl.temp = Math.max(sl.temp, 86); S.slideHot = true; S.slideHotT = S.time;
  if (sl.steam > 3) { sl.boiled = true; emit('smoke', slideTop(), 10, 0x4a3a40); spatter(slideTop(), REAGENTS.cfuk.color, 10, 1.3); hazard('phenolBoil'); }
  else ui.toast(sl.steam < 3 ? `Par ko'tarildi (${sl.steam}/3).` : `Par ko'tarildi (3/3) — yetarli.`, sl.steam < 3 ? 'info' : 'ok');
  await moveTo(g, V(lampTip.x + .06, y + .02, lampTip.z + .04), null, .4); endShot(.6);
}
export async function flamePinset() {
  const o = items.pinset.obj, q = dirQ(.55, .78, .32), T = at(FLAME, 0, -.004, 0); shotLamp();
  if (S.pinset.disk) { await moveTip(o, V(), T, q, .5, .02); burnAt(at(FLAME, 0, 0, 0), 1.1, 1, .5, .01); S.pinset.disk = null; pinset.disk.visible = false; hazard('diskFire'); await wait(1.0); await moveTip(o, V(), at(T, .05, .03, .06), items.pinset.heldQ, .4); endShot(.5); return; }
  await moveTip(o, V(), T, q, .55, .02); await tween(1.0, k => { S.pinset.temp = Math.max(S.pinset.temp, 20 + 620 * Math.min(1, k * 1.6)); o.position.x += Math.sin(k * 24) * .0005; });
  S.pinset.sterile = true; await moveTip(o, V(), at(T, .05, .02, .07), items.pinset.heldQ, .35); endShot(.4);
}
export function stepTools(dt) { S.pinset.temp = 20 + (S.pinset.temp - 20) * Math.exp(-dt / 2.6); if (S.slideHot && S.slide && S.slide.temp < 60) S.slideHot = false; }

// ---------------- 5–11-ishlar: kosachaga ekish, termostat, disklar ----------------

export function redrawPlate() { if (!items.plate) return; drawPlateTex((c, S0) => drawPlate(c, S0, S.plate)); }
const platePt = (x, z) => plate.g.localToWorld(V(x, .0105, z));
const shotPlate = () => { const c = plate.g.position; frameShot([c.x + .06, c.y + .20, c.z + .30], [c.x, c.y + .01, c.z], { aper: 14, range: .12 }); };
export async function setLid(open) {
  const P = S.plate, L = plate.lid;
  if (open && P.lid === 'closed') { P.lid = 'open'; P.openT = S.time; sfx('dish'); await moveTo(L, V(-.055, .030, .018), EQ(0, 0, .55), .45, .01); }
  else if (!open && P.lid === 'open') { P.airMin += (S.time - P.openT) / 60; P.lid = 'closed'; await moveTo(L, V(0, 0, 0), EQ(0, 0, 0), .45, .01); sfx('dish'); }
}
// Zigzag shtrix: sektor bo'ylab qovuzloq uchi agar yuzasida yuradi
function sectorPt(i, u) { const ac = [-Math.PI / 2, Math.PI / 6, Math.PI * 5 / 6][i % 3], f = u * 9, j = Math.min(8, Math.floor(f)), t = f - j, a = ac + ((j + t) / 9 - .5) * 1.5, r0 = j % 2 ? .039 : .016, r1 = j % 2 ? .016 : .039, r = (r0 + (r1 - r0) * t) * .92; return platePt(Math.cos(a) * r, Math.sin(a) * r); }
export async function streakPlate() {
  const P = S.plate, o = items.loop.obj, i = P.streaks.length, q = dirQ(.42, .80, .42); shotPlate(); await setLid(true);
  await moveTip(o, V(), at(sectorPt(i, 0), 0, .012, 0), q, .5, .015);
  if (S.loop.temp > 100) { emit('steam', sectorPt(i, 0), 5); spatter(sectorPt(i, 0), 0xc99a45, 6, .8); hazard('hotAgar'); }
  sfx('scratch'); await tween(1.5, k => { o.quaternion.copy(q); o.position.copy(sectorPt(i, k)); });
  if (!i) { P.sp = (S.loop.culture || []).slice(); P.loopContam = S.loop.contam; if (!S.loop.culture) ui.toast(`Qovuzloqda kultura yo'q edi.`, 'warn'); }
  const prev = P.streaks[i - 1], flamed = i > 0 && !!P.flamedSince;
  P.streaks.push({ dens: i === 0 ? (S.loop.culture ? 1 : 0) : flamed ? prev.dens * .12 + .004 : prev.dens * .55, flamed }); P.flamedSince = false; redrawPlate();
  S.loop.culture = null; S.loop.dirty = true; S.loop.sterile = false; S.f.inoculated = true;
  await moveTip(o, V(), at(sectorPt(i, 1), .02, .05, .02), items.loop.heldQ, .35); endShot(.4);
}
export async function lawnPlate() {
  const P = S.plate, o = items.loop.obj, q = dirQ(.42, .80, .42); if (!S.loop.culture) { ui.toast(`Qovuzloqda kultura yo'q.`, 'warn'); return; }
  shotPlate(); await setLid(true); await moveTip(o, V(), at(platePt(.034, 0), 0, .012, 0), q, .5, .015); sfx('scratch');
  if (S.loop.temp > 100) { emit('steam', platePt(0, 0), 5); hazard('hotAgar'); }
  await tween(2.4, k => { const a = k * 6.283 * 4.5, r = .038 * (1 - k * .92); o.quaternion.copy(q); o.position.copy(platePt(Math.cos(a) * r, Math.sin(a) * r)); });
  P.lawn = S.loop.culture[0]; P.sp = S.loop.culture.slice(); P.lawnT = S.time; P.loopContam = S.loop.contam; redrawPlate();
  S.loop.culture = null; S.loop.dirty = true; S.loop.sterile = false; S.f.inoculated = true;
  await moveTip(o, V(), at(platePt(0, 0), .03, .05, .03), items.loop.heldQ, .35); endShot(.4);
}
export async function plateToInc() {
  const P = S.plate, g = plate.g, slot = INC_SLOT(); frameShot([slot.x + .32, .30, slot.z + .42], [slot.x + .02, .07, slot.z], { aper: 16, range: .2 });
  await moveTo(incub.door, incub.door.position.clone(), EQ(0, -1.15, 0), .5); sfx('door');
  await moveTo(g, at(slot, .02, .05, .10), EQ(Math.PI, .42, 0), .6, .03); await moveTo(g, at(slot, 0, .014, 0), null, .45); P.where = 'thermo'; P.inverted = true; sfx('dish'); S.right = null; letGo('right');
  await moveTo(incub.door, incub.door.position.clone(), EQ(0, 0, 0), .45); sfx('door'); sloop('incub', true); endShot(.5);
}
export async function plateFromInc() {
  const g = plate.g, slot = INC_SLOT(); frameShot([slot.x + .32, .30, slot.z + .42], [slot.x + .02, .07, slot.z], { aper: 16, range: .2 });
  await moveTo(incub.door, incub.door.position.clone(), EQ(0, -1.15, 0), .5); sfx('door'); hold('right', { obj: g, ...gripOf('plate') }); await wait(.3);
  await moveTo(g, at(slot, .03, .05, .12), null, .5); await moveTo(g, at(PLATE_HOME, 0, .035, 0), EQ(0, 0, 0), .6, .02); await moveTo(g, PLATE_HOME, null, .25); sfx('dish'); letGo('right');
  S.plate.where = 'bench'; await moveTo(incub.door, incub.door.position.clone(), EQ(0, 0, 0), .45); sfx('door'); sloop('incub', false); endShot(.5);
}
export async function incubate(h) {
  S.busy = true; const t0 = S.time; sfx('beep'); sloop('incub', true);
  await tween(1.8, k => { S.time = t0 + h * 3600 * k; });
  if (cfg.lab?.onIncubate) cfg.lab.onIncubate(h); else { S.plate.incubH += h; grow(S.plate); redrawPlate(); } sfx('ding');
  ui.toast(`${h} soat 37 °C da inkubatsiya qilindi.`, 'ok'); S.busy = false;
}
export async function takeDisk(kind, id) {
  const o = items.pinset.obj, src = items[id].obj, top = src.localToWorld(V(0, .021, 0)), q = dirQ(.45, .92, .35);
  frameShot([top.x + .06, top.y + .14, top.z + .24], [top.x, top.y, top.z], { aper: 14, range: .08 });
  await moveTip(o, V(), at(top, 0, .02, 0), q, .5, .01); pinset.squeeze(0); await moveTip(o, V(), top, q, .25); pinset.squeeze(1); sfx('tweez'); await wait(.2);
  if (S.pinset.temp > 200) { emit('smoke', top, 4); sfx('sizzle'); hazard('hotPinset'); }
  S.pinset.disk = kind; buildDisk(kind); await moveTip(o, V(), at(top, .01, .05, .02), items.pinset.heldQ, .35); endShot(.4);
}
function buildDisk(kind) { const d = pinset.disk; d.clear(); if (!kind) { d.visible = false; return; } const r = kind === 'hexa' ? .0095 : .0032; const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, .0005, 30), new THREE.MeshStandardMaterial({ color: kind === 'hexa' ? 0xc9b6e6 : 0xfbfbf6, roughness: .85 })); m.position.y = .0005; m.castShadow = m.receiveShadow = true; d.add(m); d.position.set(0, -.0015, 0); d.visible = true; }
export async function placeDisk() {
  const P = S.plate, o = items.pinset.obj, c = platePt(0, 0), q = dirQ(.45, .92, .35); shotPlate(); await setLid(true);
  await moveTip(o, V(), at(c, 0, .016, 0), q, .45, .01); await moveTip(o, V(), at(c, 0, .0018, 0), q, .25); pinset.squeeze(0); sfx('tweez'); await wait(.3);
  const kind = S.pinset.disk; P.pinsetContam = P.pinsetContam || !S.pinset.sterile;
  if (kind === 'hexa') { P.disks = true; P.diskT = S.time; } else { P.lysoDisk = { kind: S.pinset.wet ? 'saliva' : 'dry', act: S.lysoAct, t: S.time, dry: !S.pinset.wet }; }
  S.pinset.disk = null; S.pinset.wet = false; S.pinset.sterile = false; buildDisk(null); redrawPlate();
  await moveTip(o, V(), at(c, .02, .05, .02), items.pinset.heldQ, .35); endShot(.4);
}
export async function soakSaliva() {
  const o = items.pinset.obj, s = items.saliva.obj, top = s.localToWorld(V(0, .052, 0)), q = dirQ(.45, .92, .35);
  frameShot([top.x + .07, top.y + .13, top.z + .22], [top.x, top.y - .02, top.z], { aper: 14, range: .08 });
  await moveTip(o, V(), at(top, 0, .02, 0), q, .45, .01); await moveTip(o, V(), at(top, 0, -.022, 0), q, .35); sfx('drip'); await wait(.5);
  S.pinset.wet = true; pinset.disk.children[0]?.material.color.setHex(0xf0efe0);
  await moveTip(o, V(), at(top, .01, .05, .02), items.pinset.heldQ, .4); endShot(.4);
}
export async function streakSlant() {
  const o = items.loop.obj, g = items.slant.obj, top = g.localToWorld(V(0, .055, 0)), q = dirQ(.3, .9, .3);
  frameShot([top.x + .08, top.y + .12, top.z + .25], [top.x, top.y - .01, top.z], { aper: 14, range: .09 });
  await moveTip(o, V(), at(top, 0, .05, 0), q, .5, .02); await moveTip(o, V(), at(top, 0, -.012, .002), q, .35); sfx('scratch');
  await tween(1.0, k => { o.position.y += Math.sin(k * 26) * .0006; });
  S.f.slant = true; S.slantSp = (S.loop.culture || []).slice(); S.loop.culture = null; S.loop.dirty = true; S.loop.sterile = false;
  await moveTip(o, V(), at(top, .02, .08, .03), items.loop.heldQ, .4); endShot(.4);
}
// ---------------- 7-ish: katalaza va oksidaza testlari ----------------
export async function placeOxDisk() {
  const sl = S.slide, o = items.pinset.obj, n = (sl.disks || []).length, m = oxd.disks[n], top = slide.g.localToWorld(m.position.clone()), q = dirQ(.45, .92, .35); shotSlide();
  await moveTip(o, V(), at(top, 0, .014, 0), q, .45, .01); await moveTip(o, V(), at(top, 0, .0012, 0), q, .22); pinset.squeeze(0); sfx('tweez'); await wait(.25);
  sl.disks = sl.disks || []; sl.disks.push({ sp: null, t: 0 }); m.visible = true; m.material.color.setHex(0xfbfbf6); S.pinset.disk = null; buildDisk(null);
  await moveTip(o, V(), at(top, .015, .05, .02), items.pinset.heldQ, .35); endShot(.4);
}
export async function loopBiochem() {
  const sl = S.slide, o = items.loop.obj, q = dirQ(.62, .62, .55); if (!S.loop.culture) { ui.toast(`Qovuzloqda kultura yo'q.`, 'warn'); return; }
  const sp = S.loop.culture[0], free = (sl.disks || []).findIndex(d => !d.sp), onDrop = sl.h2o2 && !sl.catSp;
  if (!onDrop && free < 0) { ui.toast(`Kulturani qo'yadigan joy yo'q: H₂O₂ tomchisi yoki bo'sh disk kerak.`, 'warn'); return; }
  const top = onDrop ? slideTop() : slide.g.localToWorld(oxd.disks[free].position.clone()); shotSlide();
  await moveTip(o, V(), at(top, 0, .014, 0), q, .5, .012); await moveTip(o, V(), at(top, 0, .0016, 0), q, .22);
  if (onDrop) {
    const hot = S.loop.temp > 100; if (hot) { emit('steam', top, 5); spatter(top, 0xe8f4ff, 8, 1.2); hazard('hotH2O2'); }
    await tween(.9, k => { const a = k * 22; o.quaternion.copy(q); o.position.set(top.x + Math.cos(a) * .0028, top.y + .0016, top.z + Math.sin(a) * .0028); });
    sl.catSp = sp; S.f.catalase = true; if (COLONY[sp]?.cat || hot) { fizz(at(top, 0, .0008, 0), 8, .006); ui.toast(`Kislorod pufakchalari ajralmoqda — katalaza musbat.`, 'ok'); } else ui.toast(`Pufakcha yo'q — katalaza manfiy.`);
  } else {
    await tween(.7, k => { o.position.y += Math.sin(k * 26) * .0002; }); sfx('rub');
    sl.disks[free].sp = sp; sl.disks[free].t = S.time;
    const ox = COLONY[sp]?.ox, m = oxd.disks[free]; if (ox) tween(5, k => m.material.color.setRGB(.98 - .72 * k, .98 - .78 * k, .96 - .30 * k));
    ui.toast(ox ? `Disk ko'k-binafsha rangga kirmoqda — oksidaza musbat.` : `Disk rangi o'zgarmadi — oksidaza manfiy.`, ox ? 'ok' : 'info');
  }
  S.loop.culture = null; S.loop.dirty = true; S.loop.sterile = false; S.f.inoculated = true;
  await moveTip(o, V(), at(top, .03, .05, .03), items.loop.heldQ, .35); endShot(.6);
}
// ---------------- Xatolar oqibati ----------------
async function fireSpirit(fromSlide) {
  const o = items.b_alc.obj; shotLamp(); if (!fromSlide) await moveTip(o, V(), at(FLAME, .03, .015, .01), dirQ(.5, 1, .3), .55); emit('fire', at(FLAME, .012, 0, 0), 30); fxState.flash = 1.2; fxState.shake = .8; sfx('burst'); burnAt(V(lampTip.x + .035, .004, lampTip.z + .03), 3.0, 5, 1.25, .05); spill(lampTip.x + .04, lampTip.z + .035, 0xb9c9ea, .06, .15); emit('smoke', at(FLAME, .02, .07, 0), 10);
  hazard('fire'); if (!fromSlide) await moveTo(o, at(o.position, .16, .07, .10), items.b_alc.heldQ, .35); await wait(2.4); endShot(.9);
}
async function waterOnLamp() { const o = items.wash.obj, tip = items.wash.tip, F = at(FLAME, 0, .03, 0); shotLamp(); await moveTip(o, tip, F, EQ(0, .2, .9), .6); sloop('water', true); await tween(.5, () => setStream(o.localToWorld(tip.clone()), V(0, -1, 0), lampTip)); setStream(null); sloop('water', false); sloop('flame', false); emit('steam', FLAME, 14); sfx('sizzle'); S.lamp = false; setLamp(false); splash(lampTip, 0xcfe0ea, 12, 1.5); spill(lampTip.x, lampTip.z + .02, 0xcfe0ea, .06, .2); hazard('waterLamp'); await moveTo(o, at(o.position, .06, .05, .05), items.wash.heldQ, .4); endShot(.8); }
async function paperFire() { const o = items.paper.obj; shotLamp(); await moveTo(o, at(FLAME, .045, .004, 0), EQ(0, 0, .3), .55); emit('fire', at(FLAME, .015, 0, 0), 18); emit('smoke', at(FLAME, .01, .03, 0), 9); sfx('fire'); fxState.flash = .6; burnAt(at(FLAME, .035, -.02, .01), 1.8, 3, .7, .02); hazard('paperFire'); await wait(1.3); await moveTo(o, at(o.position, .08, .06, .06), items.paper.heldQ, .4); endShot(.8); }
async function reagentOnFlame(id) { const o = items[id].obj; shotLamp(); await moveTip(o, V(), at(FLAME, 0, .05, 0), dirQ(.3, 1, .35), .55); const r = id.slice(2), F = at(FLAME, 0, .01, 0), col = REAGENTS[r].color, dye = () => { spatter(F, col, 10, 1.2); emit('smoke', F, 12); hazard('dyeFlame'); }; await drop(() => o.position, lampTip, col);
  if (r === 'lug') { spatter(F, col, 8, 1.1); emit('smoke', F, 18, 0x8a3fc4); hazard('iodineFlame'); } else if (r === 'h2so4') { spatter(F, col, 18, 2); emit('steam', F, 16); fxState.shake = .35; hazard('acidFlame'); } else if (r === 'cfuk') { emit('fire', F, 18); fxState.flash = .7; sfx('burst'); burnAt(lampTip, 1.3, 2, 1, .012); emit('smoke', at(F, 0, .03, 0), 14, 0x3a2a30); hazard('phenolFlame'); }
  else if (r === 'h2o2') { spatter(F, col, 14, 1.7); emit('steam', F, 12); fxState.flash = .25; hazard('peroxFlame'); } else if (r === 'oil') { burnAt(lampTip, 1.8, 1, 1, .01); emit('smoke', at(F, 0, .04, 0), 18, 0x1a1a1b); hazard('oilFlame'); } else if (r === 'nacl') { spatter(F, col, 6, 1); flameTint(1); emit('steam', F, 5); hazard('saltFlame'); } else dye();
  await wait(.7); await moveTo(o, at(o.position, .06, .05, .05), items[id].heldQ, .4); endShot(.8); }

// ---------------- Qoidalar: id ga tegilsa nima bo'ladi ----------------
export function resolve(id) {
  if (!id) return null; const R = S.right, L = S.left, sl = S.slide, bad = msg => ({ label: msg, bad: true, run: () => ui.toast(msg) }), need = () => bad(`Avval spirtovkani yoqing`), both = () => bad(`Avval chap qo'ldagi probirkani shtativga qo'ying: shtativga teging`);
  const own = cfg.lab?.resolve?.(id, { R, L, sl, bad, need, both }); if (own !== undefined) return own;
  if (id === 'plate' && items.plate) {
    const P = S.plate, grown = P.incubH > 0, kind = cfg.lab.plateMode;
    if (P.where === 'thermo') return bad(`Kosacha termostatda`);
    if (R === 'plate') return P.lid === 'open' ? bad(`Avval qopqog'ini yoping`) : { label: `Kosachani joyiga qo'yish`, run: putDown };
    if (R === 'loop') {
      if (grown) return kind === 'colony' ? { label: `Alohida koloniyadan kultura olish`, run: () => ui.openPlate('pick') } : bad(`Bu ishda koloniyadan olinmaydi`);
      if (kind === 'lawn') { if (P.lawn) return P.lid === 'open' ? { label: `Kosacha qopqog'ini yopish`, run: () => setLid(false) } : bad(`Gazon allaqachon ekilgan`); return S.loop.culture ? { label: `Gazon usulida yaxlit ekish`, run: lawnPlate } : bad(`Qovuzloqda kultura yo'q`); }
      if (P.streaks.length >= 3) return P.lid === 'open' ? { label: `Kosacha qopqog'ini yopish`, run: () => setLid(false) } : bad(`3 sektor yetarli`);
      if (!P.streaks.length && !S.loop.culture) return bad(`Qovuzloqda kultura yo'q`);
      return { label: `Shtrix: ${P.streaks.length + 1}-sektorga ekish`, run: streakPlate };
    }
    if (R === 'pinset') { if (!S.pinset.disk) return P.lid === 'open' ? { label: `Kosacha qopqog'ini yopish`, run: () => setLid(false) } : bad(`Pinsetda disk yo'q`); if (!P.lawn) return bad(`Avval gazon eking`); if (P.disks || P.lysoDisk) return bad(`Disk allaqachon qo'yilgan`); return { label: S.pinset.disk === 'hexa' ? `Hexa diskni agar yuzasiga qo'yish` : `Diskni gazon yuzasiga qo'yish`, run: placeDisk }; }
    if (R) return bad(`Qo'lingiz band`);
    if (P.lid === 'open') return { label: `Kosacha qopqog'ini yopish`, run: () => setLid(false) };
    if (grown) return { label: kind === 'lawn' ? `Zonani lineyka bilan o'lchash` : `Koloniyalarni lupa bilan o'rganish`, run: () => ui.openPlate(cfg.lab.plateView) };
    if (P.streaks.length || P.lawn) return { label: `Kosachani qo'lga olish`, run: () => pickUp('plate') };
    return { label: `Kosacha qopqog'ini alanga yonida qiya ochish`, run: () => setLid(true) };
  }
  if (id === 'incub' && items.incub) {
    if (R === 'plate') return S.plate.lid === 'open' ? bad(`Avval qopqog'ini yoping`) : { label: `Kosachani to'ntarib termostatga qo'yish`, run: plateToInc };
    if (R) return bad(`Qo'lingiz band`);
    if (S.plate.where !== 'thermo') return bad(`Termostatda kosacha yo'q`);
    if (S.plate.incubH > 0) return { label: `Kosachani termostatdan olish`, run: plateFromInc };
    return { label: `Inkubatsiya vaqtini tanlash (37 °C)`, run: async () => ui.openIncub() };
  }
  if (id === 'oxvial' && items.oxvial) return R === 'pinset' ? (S.pinset.disk ? bad(`Pinsetda disk bor`) : S.pinset.temp > 200 ? bad(`Pinset juda qizigan — soviting`) : { label: `Oksidaza diskini pinset bilan olish`, run: () => takeDisk('ox', 'oxvial') }) : bad(`Disk faqat pinset bilan olinadi`);
  if (id === 'notebook' && items.notebook) return R ? bad(`Avval qo'ldagi narsani qo'ying`) : { label: `Natijalarni daftarga yozish`, run: async () => ui.openNote() };
  if ((id === 'abxbox' || id === 'discbox') && items[id]) return R === 'pinset' ? (S.pinset.disk ? bad(`Pinsetda disk bor`) : S.pinset.temp > 200 ? bad(`Pinset juda qizigan — soviting`) : { label: `${name(id)}dan disk olish`, run: () => takeDisk(id === 'abxbox' ? 'hexa' : 'paper', id) }) : bad(`Disk faqat steril pinset bilan olinadi`);
  if (id === 'saliva' && items.saliva) return R === 'pinset' ? (S.pinset.disk !== 'paper' ? bad(`Avval steril qog'oz diskni oling`) : S.pinset.wet ? bad(`Disk allaqachon namlangan`) : { label: `Diskka so'lak shimdirish`, run: soakSaliva }) : bad(`So'lakka disk pinset bilan botiriladi`);
  if (id === 'slant' && items.slant) return R === 'loop' && S.loop.culture ? { label: `Qiyshiq agarga shtrix qilib ekish`, run: streakSlant } : bad(R === 'loop' ? `Qovuzloqda kultura yo'q` : `Qiyshiq agarga qovuzloq bilan ekiladi`);
  if (id === 'rack') return L != null ? { label: `Probirkani yopib, shtativga qo'yish`, run: returnTube } : null;
  if (R && id === R) return { label: `${name(R)} — joyiga qo'yish`, run: putDown };
  if (id === 'bench') return R ? { label: `${name(R)} — joyiga qo'yish`, run: putDown } : null;
  if (id === 'lamp') {
    if (L != null && (!R || R === 'loop')) { const tb = S.tubes[L]; if (!S.lamp) return R ? need() : { label: `Spirtovkani yoqish`, run: lampOn }; if (!R || (!tb.taken && !tb.flamedOpen) || (tb.taken && !tb.flamedClose)) return { label: `Probirka og'zini alangadan o'tkazish`, run: flameTube }; }
    if (R === 'loop') return S.lamp ? { label: `Qovuzloqni alangada qizarguncha cho'g'lantirish`, run: flameLoop } : need();
    if (R === 'pinset') return S.lamp ? { label: S.pinset.disk ? `Pinsetdagi qog'ozni alangaga tutish` : `Pinsetni alangada zararsizlantirish`, run: flamePinset } : need();
    if (R === 'slide' && S.lamp && cfg.lab.steam && sl?.reagent === 'cfuk') return { label: `Preparatni alangada par hosil bo'lguncha ushlab turish (${sl.steam || 0}/3)`, run: steamSlide };
    if (R === 'spreader') return bad(`Silliq oyna alangaga tutilmaydi`);
    if (R === 'slide') return S.lamp ? { label: `Oynachani alangadan o'tkazish`, run: flameSlide } : need();
    if (R === 'b_alc') return S.lamp ? { label: `Spirtni alangaga yaqinlashtirish`, run: () => fireSpirit(false) } : bad(`Bu yerda spirt kerak emas`);
    if (R === 'wash') return S.lamp ? { label: `Alangaga suv sepish`, run: waterOnLamp } : bad(`Spirtovka yoqilmagan`);
    if (R === 'paper') return S.lamp ? { label: `Filtr qog'ozni alangaga tutish`, run: paperFire } : bad(`Spirtovka yoqilmagan`);
    if (R && R.startsWith('b_')) return S.lamp ? { label: `${name(R)}ni alangaga tomizish`, run: () => reagentOnFlame(R) } : bad(`Spirtovka yoqilmagan`);
    return S.lamp ? { label: `Spirtovkani qalpoqcha bilan o'chirish`, run: lampOff } : { label: `Spirtovkani yoqish`, run: lampOn };
  }
  if (id.startsWith('tube')) {
    const i = +id[4]; if (L === i) { if (R === 'loop' && !S.loop.culture && !(S.tubes[i].taken && S.loop.dirty)) return { label: `Qovuzloq bilan kultura olish`, run: takeCulture }; return { label: `Probirkani yopib, shtativga qo'yish`, run: returnTube }; }
    if (L != null) return bad(`Chap qo'lda boshqa probirka bor`); if (R && !withTube(R)) return bad(`Avval o'ng qo'ldagi narsani (${name(R)}) qo'ying`); return { label: `Probirkani chap qo'lga olish — ${S.tubes[i].label}`, run: () => takeTube(i) };
  }
  if (id === 'slidebox') { if (sl) return bad(`Bitta buyum oynachasi yetarli`); if (R) return bad(`Avval o'ng qo'ldagi narsani qo'ying`); if (L != null) return both(); return { label: `Toza buyum oynachasini olish`, run: takeSlide }; }
  if (id === 'slide') {
    if (!R && L != null) return both(); if (!R) return { label: `Buyum oynachasini olish`, run: () => pickUp('slide') }; if (R === 'loop' && cfg.lab.biochem) return { label: S.loop.culture ? `Kulturani tomchiga yoki diskka surtish` : `Qovuzloqda kultura yo'q`, run: loopBiochem };
    if (R === 'loop') return { label: S.loop.culture ? cfg.lab.smearLabel || `Kulturani oynachaga surtish` : `Qovuzloqni oynachaga tekkizish`, run: loopOnSlide };
    if (R.startsWith('b_')) return { label: `${name(R)} tomizish`, run: () => bottleOnSlide(R) }; if (R === 'wash') return { label: `Suv bilan yuvish`, run: washSlide }; if (R === 'paper') return cfg.lab.steam && sl.smear && sl.fixed && !sl.paperUsed ? { label: `Surtma yuzasiga filtr qog'oz qo'yish`, run: paperOnSlide } : { label: `Filtr qog'ozda quritish`, run: blotSlide };
    if (R === 'spreader') return { label: `Silliq oyna bilan yupqa surtma qilish`, run: spreadSmear };
    if (R === 'pinset' && S.pinset.disk === 'ox') return (sl.disks || []).length >= 2 ? bad(`2 ta disk yetarli`) : { label: `Oksidaza diskini oynachaga qo'yish`, run: placeOxDisk };
    if (R === 'pinset') return slide.pap.visible ? { label: `Qog'ozni pinset bilan olib tashlash`, run: removePaper } : bad(`Pinset bu yerda kerak emas`);
  }
  if (id === 'tray') { if (R === 'slide') return { label: `Oynachani shisha ko'prikchaga qo'yish`, run: () => placeSlide('bridge') }; if (sl?.where === 'bridge') return resolve('slide'); return R ? { label: `${name(R)} — joyiga qo'yish`, run: putDown } : null; }
  if (id === 'micro') { if (R === 'slide') return { label: `Oynachani mikroskop stoliga qo'yish`, run: () => placeSlide('stage') }; if (!R) return { label: `Mikroskopga qarash`, run: async () => ui.openMicro() }; if (sl?.where === 'stage') return resolve('slide'); return bad(`Qo'lingiz band`); }
  if (items[id]) { if (R) return bad(`O'ng qo'lingiz band — avval qo'ldagi narsani (${name(R)}) qo'ying`); if (L != null && !withTube(id)) return both(); return { label: `${name(id)} — qo'lga olish`, run: () => pickUp(id) }; }
  return null;
}

// ---------------- Fizika: sovish, qurish, rang ----------------
const _c = new THREE.Color(), hotA = new THREE.Color(.9, .06, .0), hotB = new THREE.Color(3.4, 1.0, .16);
export function stepLab(dt, simDt) {
  stepTools(dt);
  S.loop.temp = 20 + (S.loop.temp - 20) * Math.exp(-dt / 2.2); const g = clamp((S.loop.temp - 360) / 540, 0, 1); wireMat.emissive.lerpColors(hotA, hotB, g).multiplyScalar(g * 1.7);
  const sl = S.slide; if (!sl) return; sl.temp = 20 + (sl.temp - 20) * Math.exp(-dt / 6);
  if (sl.smear && sl.wet > 0 && !sl.liquid && !sl.reagent) sl.wet = Math.max(0, sl.wet - simDt / 60);
  if (sl.liquid === 'water' && !sl.reagent) { sl.wetT = (sl.wetT || 0) + simDt; slide.film.scale.y = Math.max(.1, 1 - sl.wetT / 100); if (sl.wetT > 90) { sl.liquid = null; slide.film.visible = false; } }
  if (sl.spread) slide.ink.material.roughness = .2 + .7 * (1 - sl.wet); if (sl.smear && !S.busy) {
    const hist = sl.hist.concat(sl.reagent ? [{ r: sl.reagent, dur: S.time - sl.rStart }] : []), cols = (cfg.lab.colors || speciesColors)(hist, sl.overheated, sl), sp = [...sl.smear].filter(x => x !== 'bs'); let r = 0, gg = 0, b = 0, a = 0; sp.forEach(k => { const c = cols[k]; r += c.r; gg += c.g; b += c.b; a += c.a; }); const n = sp.length || 1; a /= n;
    const m = slide.smearMat, dry = 1 - sl.wet; if (a < .2) m.color.setRGB(.86, .84, .78, THREE.SRGBColorSpace); else m.color.setRGB(r / n / 255, gg / n / 255, b / n / 255, THREE.SRGBColorSpace); if (sl.overheated) m.color.lerp(_c.setRGB(.12, .06, .02), .5);
    m.opacity = sl.washedAway ? .1 : a < .2 ? .30 + dry * .28 : .45 + .5 * a; m.roughness = .9 - sl.wet * .8;
  }
}
