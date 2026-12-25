// 9, 12, 13-ishlarning harakatlari: pipetka bilan ishlash, suyultirish qatori,
// Vidal qatorlarini tayyorlash va Askoli usulida qavatlantirish.
import { V, EQ, smooth } from './geo.js';
import { tween, wait, moveTo, moveTip, dirQ } from './anim.js';
import { items, plate, incub, INC_SLOT, drawPlateTex } from './props.js';
import { dil, vr, asc, setPipLiq, fillTube, tintTube } from './props2.js';
import { S, ui, at, pickUp, putDown, violate, hazard, name, setLid } from './core.js';
import { hold, letGo } from './hands.js';
import { sfx, loop as sloop } from './audio.js';
import { frameShot, endShot } from './cam.js';
import { drop, splash, spill } from './fx.js';
import { drawPlate } from './plate.js';

const UP = V(0, 1, 0);
const mouthOf = o => o.localToWorld(V(0, o.userData.mouth ?? .055, 0));
const shotAt = (p, aper = 14, range = .08) => frameShot([p.x + .055, p.y + .135, p.z + .225], [p.x, p.y - .02, p.z], { aper, range });
const tipTo = (target, q, dur = .4, arc = 0) => moveTip(items.pipette.obj, V(), target, q, dur, arc);
const QDOWN = dirQ(.26, 1, .20);                               // pipetka ozgina qiya ushlanadi
const LIQ = { serum: 0xe8dcae, nacl: 0xdfeaf2, phage: 0xdfe8ee, ecoli: 0xe2dcc2, dil: 0xd8ecf6, ext: 0xd9ddc6, ag: 0xd8c8a0 };

export function initPip() {
  S.pip = { sterile: true, content: null, usedKind: null, usedRow: null };
  // to'la pipetka stolga qo'yilsa — suyuqlik tomadi (tirik material bo'lsa biologik avariya)
  const it = items.pipette; if (!it) return;
  it.obj.visible = true;
  it.onDown = async () => {
    const c = S.pip?.content; if (!c) return;
    const bio = ['phage', 'ecoli', 'dil'].includes(c.kind), p = it.obj.position;
    spill(p.x, p.z + .02, bio ? 0xd9e6ee : 0xe4dcb8, .035, .5); sfx('splat'); splash(V(p.x, .004, p.z + .02), LIQ[c.kind] || 0xdfeaf2, 6, .7);
    setPipLiq(false); S.pip.content = null; hazard(bio ? 'bioSpill' : 'reagentSpill');
  };
}
// ishlatilgan pipetka dez. eritmaga tashlanadi — qo'l bo'shaydi
export async function dropPipette() {
  const dz = items.dezjar, it = items.pipette;
  if (dz) { const m = mouthOf(dz.obj); shotAt(m); await tipTo(at(m, 0, .085, 0), dirQ(.12, 1, .10), .5, .02); await tipTo(at(m, 0, .02, 0), null, .32); sfx('glass'); await wait(.25); }
  letGo('right'); S.right = null; setPipLiq(false); it.obj.visible = false;
  S.pip = { sterile: false, content: null, usedKind: S.pip?.usedKind ?? null, usedRow: S.pip?.usedRow ?? null };
  endShot(.4);
}

// ---------------- Pipetka ----------------
export async function takePipette() {
  const it = items.pipette, box = items.pipbox.obj;
  if (S.right === 'pipette') await dropPipette();              // ishlatilgani dez. eritmaga tashlanadi
  it.obj.visible = true; it.obj.position.copy(it.home); it.obj.quaternion.copy(it.homeQ); setPipLiq(false);
  S.pip = { sterile: true, content: null, usedKind: null, usedRow: null };
  shotAt(box.position); await pickUp('pipette'); S.f.pipTaken = true; endShot(.4);
}
function dirty(kind) {
  if (S.pip.sterile) return;
  violate('pipReuse', `Ishlatilgan pipetka bilan yangi material olindi — qoldiq suyuqlik keyingi idishga o'tib, natijani buzadi. Har safar yangi steril pipetka olinadi.`);
}
export async function pipDraw(id, kind, d = 0) {
  const o = items[id].obj, m = mouthOf(o); shotAt(m);
  dirty(kind);
  await tipTo(at(m, 0, .055, 0), QDOWN, .5, .02); await tipTo(at(m, 0, -.014, 0), QDOWN, .32);
  sfx('suck'); await wait(.55); setPipLiq(true, LIQ[kind] || 0xd8ecf6);
  S.pip.content = { kind, d }; S.pip.sterile = false; S.pip.usedKind = kind;
  await tipTo(at(m, 0, .06, 0), items.pipette.heldQ, .38); endShot(.4);
}
// probirkani shtativda ohista chayqatib aralashtirish
async function mix(g) { const r0 = g.rotation.z; sfx('shake'); await tween(.9, k => { g.rotation.z = r0 + Math.sin(k * 30) * .055 * (1 - k); }); g.rotation.z = r0; }
async function expel(m) { await tipTo(at(m, 0, -.010, 0), QDOWN, .3); sfx('expel'); await wait(.45); setPipLiq(false); }

export async function pipInto(i) {
  const g = dil.tubes[i], m = mouthOf(g); shotAt(m);
  await tipTo(at(m, 0, .055, 0), QDOWN, .45, .02); await expel(m);
  S.dil[i] = { filled: true, d: i + 1 }; S.pip.content = null;
  fillTube(g, 0xd8ecf6, .48); await tipTo(at(m, 0, .06, 0), items.pipette.heldQ, .3);
  await mix(g); endShot(.4);
}
export async function pipIntoSoft() {
  const g = dil.soft, m = mouthOf(g), c = S.pip.content; shotAt(m);
  await tipTo(at(m, 0, .055, 0), QDOWN, .45, .02); await expel(m);
  S.soft = S.soft || {};
  if (c.kind === 'ecoli') { S.soft.ecoli = true; tintTube(g, 0xe6e0c4, .4); }
  else { S.soft.phage = true; S.soft.d = c.d; }
  S.pip.content = null;
  await tipTo(at(m, 0, .06, 0), items.pipette.heldQ, .3); await mix(g); endShot(.4);
}
// yarim suyuq agarni zich agar ustiga quyish va kosachani aylantirib yoyish
export async function pourOverlay() {
  const P = S.plate, g = items.soft.obj, c = plate.g.localToWorld(V(0, .0105, 0));
  frameShot([c.x + .06, c.y + .22, c.z + .30], [c.x, c.y + .01, c.z], { aper: 14, range: .12 });
  await setLid(true);
  const q = dirQ(.72, .60, .34);
  await moveTip(g, V(0, .058, 0), at(c, .012, .048, .008), q, .55, .02);
  sloop('water', false); sfx('pour');
  await tween(1.5, k => { const a = .34 + k * .62; g.quaternion.copy(dirQ(Math.sin(a), Math.cos(a), .3)); });
  P.overlay = { d: S.soft.d, ecoli: !!S.soft.ecoli, titer: S.phageTiter, spread: false, contam: S.viol.some(v => v.key === 'pipReuse') };
  drawPlateTex((cv, Sz) => drawPlate(cv, Sz, P));
  await wait(.4);
  await moveTip(g, V(0, .058, 0), at(c, .03, .075, .04), items.soft.heldQ, .45);
  await putDown();
  // kosachani sekin aylantirib qatlamni bir tekis yoyish
  sfx('dish'); await tween(1.6, k => { plate.g.rotation.y = Math.sin(k * 11) * .22 * (1 - k * .5); });
  plate.g.rotation.y = 0; P.overlay.spread = true;
  await setLid(false); S.f.poured = true; endShot(.6);
}

// ---------------- 12-ish: Vidal ----------------
export const vidRow = ri => (S.vid.rows[ri] = S.vid.rows[ri] || { salin: false, diluted: false, ag: null, filled: 0, titer: 0 });
export async function vidSaline(ri) {
  const r = vidRow(ri), T = vr.rows[ri].tubes, o = items.b_nacl.obj;
  const c = T[2].getWorldPosition(V()); frameShot([c.x + .02, c.y + .20, c.z + .28], [c.x + .03, c.y + .02, c.z], { aper: 15, range: .12 });
  for (let i = 0; i < T.length; i++) {
    const m = mouthOf(T[i]);
    await moveTip(o, V(), at(m, 0, .032, 0), dirQ(.22, 1, .26), i ? .26 : .5, i ? 0 : .02);
    await drop(() => o.position, at(m, 0, -.004, 0), 0xdfeaf2, .0019, () => { fillTube(T[i], 0xdfeaf2, i === 0 ? .62 : .42); sfx('drip'); });
    r.filled = i + 1;
  }
  r.salin = true;
  await moveTip(o, V(), at(items.b_nacl.home, 0, .11, 0), items.b_nacl.heldQ, .35); endShot(.5);
}
export async function vidDilute(ri) {
  const r = vidRow(ri), T = vr.rows[ri].tubes;
  if (S.pip.usedRow != null && S.pip.usedRow !== ri) violate('pipReuse', `Bitta pipetka bilan ikkinchi qatorga o'tildi — qatorlar aralashib, natija ishonchsiz bo'ladi.`);
  S.pip.usedRow = ri;
  const c = T[2].getWorldPosition(V()); frameShot([c.x + .02, c.y + .19, c.z + .26], [c.x + .03, c.y + .02, c.z], { aper: 15, range: .12 });
  // 0,1 ml zardob 1-probirkaga (4,9 ml eritma ustiga) — 1:50
  await tipTo(at(mouthOf(T[0]), 0, .05, 0), QDOWN, .45, .02); await expel(mouthOf(T[0]));
  S.pip.content = null; tintTube(T[0], 0xe4ecd8, .35); await tipTo(at(mouthOf(T[0]), 0, .05, 0), QDOWN, .28); await mix(T[0]);
  // ketma-ket 1 ml: 1→2→3→4→5
  for (let i = 1; i < T.length - 1; i++) {
    const a = mouthOf(T[i - 1]), b = mouthOf(T[i]);
    await tipTo(at(a, 0, -.012, 0), QDOWN, .3); sfx('suck'); setPipLiq(true, 0xe4ecd8); await wait(.3);
    await tipTo(at(b, 0, .05, 0), QDOWN, .3, .015); await expel(b);
    tintTube(T[i], 0xe4ecd8, .3); await mix(T[i]);
  }
  // 5-probirkadan ortiqcha 1 ml dez. eritmaga tashlanadi, 6-chisi — antigen nazorati
  const last = mouthOf(T[T.length - 2]);
  await tipTo(at(last, 0, -.012, 0), QDOWN, .3); sfx('suck'); setPipLiq(true, 0xe4ecd8); await wait(.3);
  const dz = items.dezjar ? mouthOf(items.dezjar.obj) : at(last, .12, .06, .06);
  await tipTo(at(dz, 0, .05, 0), QDOWN, .45, .03); await expel(dz);
  r.diluted = true; r.titer = 800; S.pip.content = null;
  endShot(.5);
}
export async function vidAg(ri, id) {
  const r = vidRow(ri), T = vr.rows[ri].tubes, o = items[id].obj, want = VID_AG[ri];
  if (id !== want) violate('wrongAg', `${name(id)} ${ri + 1}-qatorga tomizildi — bu qator uchun ${name(want)} kerak edi. Endi reaksiya qaysi antigen bilan ketganini aytib bo'lmaydi.`);
  const c = T[2].getWorldPosition(V()); frameShot([c.x + .02, c.y + .19, c.z + .26], [c.x + .03, c.y + .02, c.z], { aper: 15, range: .12 });
  for (let i = 0; i < T.length; i++) {
    const m = mouthOf(T[i]);
    await moveTip(o, V(), at(m, 0, .030, 0), dirQ(.20, 1, .24), i ? .24 : .45, i ? 0 : .02);
    await drop(() => o.position, at(m, 0, -.004, 0), LIQ.ag, .0017, () => { fillTube(T[i], 0xdfe6ce, i === 0 ? .62 : .44); sfx('drip'); });
  }
  r.ag = id;
  await moveTip(o, V(), at(items[id].home, 0, .09, 0), items[id].heldQ, .35);
  await putDown(); endShot(.5);
}
export const VID_AG = ['dg_ty', 'dg_pa', 'dg_pb'];
export async function vidToInc() {
  const slot = INC_SLOT(), from = vr.base.position.clone();
  frameShot([slot.x + .32, .30, slot.z + .42], [slot.x + .02, .07, slot.z], { aper: 16, range: .2 });
  await moveTo(incub.door, incub.door.position.clone(), EQ(0, -1.15, 0), .5); sfx('door');
  const to = V(slot.x - .01, .02, slot.z), rows = vr.rows.map(r => ({ g: r.g, p: r.g.position.clone() }));
  await tween(1.1, k => { const e = smooth(k), d = V().lerpVectors(from, to, e).sub(from); vr.base.position.copy(from).add(d); rows.forEach(r => r.g.position.copy(r.p).add(d)); vr.base.position.y = from.y + Math.sin(e * Math.PI) * .05; });
  sfx('glass'); S.vid.where = 'thermo';
  await moveTo(incub.door, incub.door.position.clone(), EQ(0, 0, 0), .45); sfx('door'); sloop('incub', true); endShot(.5);
}
export async function vidOut() {
  const slot = INC_SLOT(); frameShot([slot.x + .32, .30, slot.z + .42], [slot.x + .02, .07, slot.z], { aper: 16, range: .2 });
  await moveTo(incub.door, incub.door.position.clone(), EQ(0, -1.15, 0), .5); sfx('door');
  const from = vr.base.position.clone(), to = vr.home.clone(), rows = vr.rows.map(r => ({ g: r.g, p: r.g.position.clone() }));
  await tween(1.1, k => { const e = smooth(k), d = V().lerpVectors(from, to, e).sub(from); vr.base.position.copy(from).add(d); rows.forEach(r => r.g.position.copy(r.p).add(d)); vr.base.position.y = from.y + Math.sin(e * Math.PI) * .05; });
  vr.base.position.copy(to); sfx('glass'); S.vid.where = 'bench';
  await moveTo(incub.door, incub.door.position.clone(), EQ(0, 0, 0), .45); sfx('door'); sloop('incub', false); endShot(.5);
  // aglyutinatsiya: cho'kma probirka tubida yig'iladi
  vr.rows.forEach(r => r.tubes.forEach(t => tintTube(t, 0xe8e2c8, .25)));
}

// ---------------- 13-ish: Askoli ----------------
export const ascT = i => (S.asc.tubes[i] = S.asc.tubes[i] || { base: null, layered: false, mixed: false, tilted: false, upright: true, layerT: 0 });
const WORK = i => V(-.085 + i * .01, .105, .085);              // chap qo'lda ushlab turiladigan joy
export async function ascFill(i, kind) {
  const t = ascT(i), g = asc.tubes[i], m = mouthOf(g); shotAt(m);
  await tipTo(at(m, 0, .055, 0), QDOWN, .45, .02); await expel(m);
  t.base = kind; S.pip.content = null;
  fillTube(g, kind === 'serum' ? 0xe2d6aa : 0xdfeaf2, .30);
  await tipTo(at(m, 0, .06, 0), items.pipette.heldQ, .3); endShot(.4);
}
export async function ascTilt(i) {
  const t = ascT(i), g = asc.tubes[i], p = WORK(i), q = dirQ(.72, .70, .20);   // ~45°
  frameShot([p.x + .06, p.y + .14, p.z + .25], [p.x, p.y - .01, p.z], { aper: 14, range: .09 });
  hold('left', { obj: g, at: V(0, .055, 0), axis: UP, pose: 'tube', dir: V(-.9, -.35, -.25) }); await wait(.34);
  sfx('tube'); await moveTo(g, at(g.position, 0, .07, .02), null, .45, .01);
  await moveTo(g, p.clone().sub(V(0, .055, 0).applyQuaternion(q)), q, .55);
  t.tilted = true; t.upright = false; endShot(.4);
}
export async function ascLayer(i) {
  const t = ascT(i), g = asc.tubes[i], top = g.userData.top;
  if (S.pip.usedKind && S.pip.usedKind !== 'ext') violate('pipReuse', `Zardob olingan pipetka bilan antigen olindi — reagentlar aralashib ketadi.`);
  g.updateMatrixWorld(true);
  const wall = g.localToWorld(V(.0062, .048, 0)), m = mouthOf(g);
  frameShot([m.x + .055, m.y + .09, m.z + .19], [m.x, m.y - .035, m.z], { aper: 16, range: .06 });
  await tipTo(at(m, 0, .03, 0), dirQ(.52, .82, .18), .5, .02);
  if (t.tilted) {
    // devor bo'ylab ingichka oqim: chegara buzilmaydi
    await tipTo(wall, dirQ(.62, .74, .16), .5);
    top.visible = true; top.scale.y = .02; sfx('pour');
    await tween(2.0, k => { top.scale.y = Math.max(.02, k); });
    top.scale.y = 1; t.layered = true; t.mixed = false;
    ui.toast(`Termoekstrakt devor bo'ylab asta qatlandi — chegara aniq ko'rinadi.`, 'ok');
  } else {
    await tipTo(at(m, 0, -.008, 0), QDOWN, .3); sfx('pour'); await wait(.3);
    top.visible = true; top.scale.y = 1; tintTube(g, 0xd6d2ba, .6);
    t.layered = true; t.mixed = true;
    splash(g.localToWorld(V(0, .044, 0)), 0xd9ddc6, 6, .7);
    violate('noLayer', `Probirka qiyalatilmasdan quyildi — termoekstrakt zardob bilan aralashib ketdi, chegara yo'qoldi va halqa hosil bo'lolmaydi.`);
  }
  t.layerT = S.time; S.pip.usedKind = 'ext'; S.pip.content = null; setPipLiq(false);
  await tipTo(at(m, .02, .06, .02), items.pipette.heldQ, .35); endShot(.5);
}
export async function ascUpright(i) {
  const t = ascT(i), g = asc.tubes[i], home = asc.home[i], p = WORK(i);
  frameShot([p.x + .06, p.y + .14, p.z + .25], [p.x, p.y - .02, p.z], { aper: 14, range: .09 });
  const q0 = g.quaternion.clone(), q1 = EQ(0, -.08, 0), p0 = g.position.clone(), mid = p.clone().sub(V(0, .055, 0));
  await tween(1.2, k => { const e = smooth(k); g.quaternion.slerpQuaternions(q0, q1, e); g.position.lerpVectors(p0, mid, e); });
  await moveTo(g, at(home, 0, .035, 0), q1, .45); await moveTo(g, home, null, .3);
  sfx('tube'); letGo('left'); t.upright = true; t.tilted = false; endShot(.4);
}
