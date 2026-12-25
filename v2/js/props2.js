// 9, 12, 13-ishlar jihozlari: pipetka, suyultirish qatori, Vidal shtativi va Askoli probirkalari.
// Har bir jihozning mahalliy boshi (0,0,0) — uning ish uchi yoki tagi (pipetkada — uchi).
import * as THREE from 'three';
import * as T from './textures.js';
import { M, std, phys, glass, liquid } from './materials.js';
import { V, EQ, mesh, lathe, clamp } from './geo.js';
import { reg, wrap, world, RB, wood } from './props.js';
import { dirQ } from './anim.js';

export const pip = {}, dil = { tubes: [] }, vr = { rows: [] }, asc = { tubes: [] };
const UP = V(0, 1, 0);

// kichik flakon: tagi mahalliy bosh, ichida suyuqlik sathi ko'rinadi
function vial(label, color, { R = .0105, H = .050, lvl = .55, op = .45, cap = 0 } = {}) {
  const g = new THREE.Group();
  g.add(mesh(lathe([[0, .0012, 0], [R - .003, .0012], [R, .004, .003], [R, H, .004], [R - .0016, H + .002, .001], [0, H + .002, 0]], 48), glass({ opacity: .05, edge: [2, .5, 1.1], side: THREE.FrontSide })));
  const lq = mesh(lathe([[0, .003, 0], [R - .0018, .003], [R - .0016, H * lvl, 0], [R - .0024, H * lvl + .0006, 0], [0, H * lvl + .0004, 0]], 40), liquid(color, op, { edge: .3, glow: .05 })); lq.renderOrder = -1; g.add(lq);
  if (cap) g.add(mesh(lathe([[0, H + .001, 0], [R - .0008, H + .0014], [R - .0006, H + .009], [R - .004, H + .0115, .002], [0, H + .012, 0]], 32), phys(cap, { roughness: .45, clearcoat: .3 })));
  g.add(wrap(T.handLabel(label, 230, 150), R + .0003, .017, H * .38, 2.2));
  g.userData.lq = lq; g.userData.mouth = H + .006; return g;
}
// probirka (yassi tagli, paxta tiqinsiz) — mahalliy bosh tagida
function stube(label, { R = .0088, H = .088, color = 0, lvl = 0, band = '#2a7ab0' } = {}) {
  const g = new THREE.Group();
  const pts = []; for (let k = 0; k <= 8; k++) { const a = k / 8 * Math.PI / 2; pts.push([Math.sin(a) * R, R - Math.cos(a) * R, 0]); }
  pts.push([R, H - .004, 0], [R + .0007, H - .0015, 0], [R - .0003, H, 0]);
  g.add(mesh(lathe(pts, 36), glass({ opacity: .045, edge: [1.8, .55, 1.1] })));
  const lq = mesh(lathe([[0, R * .35, 0], [R - .0012, R * .9], [R - .0011, R + (H - R) * Math.max(.06, lvl), 0], [R - .0019, R + (H - R) * Math.max(.06, lvl) + .0006, 0], [0, R + (H - R) * Math.max(.06, lvl) + .0004, 0]], 32), liquid(color || 0xdfeaf2, .52, { edge: .25, glow: .06 }));
  lq.renderOrder = -1; lq.visible = lvl > 0; g.add(lq); g.userData.lq = lq; g.userData.R = R; g.userData.H = H; g.userData.mouth = H + .004;
  if (label) g.add(wrap(T.labelTex({ title: label, band, w: 256, h: 150, fit: .8 }), R + .0003, .014, H * .62, 2.1));
  return g;
}
// probirka shtativi (yog'och): ustki taxta teshikli
function rackBase(w, d, cols, rows, sx, sz, topY = .036) {
  const g = new THREE.Group(), wm = wood();
  const plate = (y, holes) => {
    const s = new THREE.Shape(), r = .004;
    s.moveTo(-w / 2 + r, -d / 2); s.lineTo(w / 2 - r, -d / 2); s.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r); s.lineTo(w / 2, d / 2 - r); s.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2); s.lineTo(-w / 2 + r, d / 2); s.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r); s.lineTo(-w / 2, -d / 2 + r); s.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2);
    if (holes) for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const h = new THREE.Path(); h.absarc((i - (cols - 1) / 2) * sx, (j - (rows - 1) / 2) * sz, .0105, 0, Math.PI * 2, true); s.holes.push(h); }
    const e = new THREE.ExtrudeGeometry(s, { depth: .007, bevelEnabled: true, bevelSize: .001, bevelThickness: .001, bevelSegments: 2, curveSegments: 20 });
    const uv = e.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 5, uv.getY(i) * 5);
    e.rotateX(-Math.PI / 2); return mesh(e, wm, { pos: [0, y, 0] });
  };
  g.add(plate(.002, false), plate(topY, true));
  for (const x of [-w / 2 + .006, w / 2 - .006]) for (const z of [-d / 2 + .006, d / 2 - .006]) g.add(mesh(RB(.010, topY - .002, .010, .002), wm, { pos: [x, topY / 2, z] }));
  return g;
}

// ---------------- Steril pipetkalar va qo'ldagi pipetka ----------------
export function buildPipette(p = V(.120, 0, .222)) {
  // qutidagi zapas pipetkalar
  // past bortli ochiq quti: pipetkalar ichida yotadi, yorlig'i old devorida
  const box = new THREE.Group(); box.position.copy(p); box.rotation.y = -.12;
  const card = M.card(), W = .186, D = .050, RIM = .021;
  box.add(mesh(RB(W, .005, D, .0015, 1), card, { pos: [0, .0025, 0] }));
  for (const z of [-D / 2 + .002, D / 2 - .002]) box.add(mesh(RB(W, RIM, .004, .0012, 1), card, { pos: [0, RIM / 2, z] }));
  for (const x of [-W / 2 + .002, W / 2 - .002]) box.add(mesh(RB(.004, RIM, D - .008, .0012, 1), card, { pos: [x, RIM / 2, 0] }));
  box.add(mesh(new THREE.PlaneGeometry(.168, .015), std(0xffffff, { roughness: .85, map: T.canvasTex(512, 48, (c, w, h) => { c.fillStyle = '#f3f1ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a6f8f'; c.fillRect(0, 0, w, 5); c.fillStyle = '#1d4a63'; c.font = '700 26px Onest, sans-serif'; c.textAlign = 'center'; c.fillText('STERIL PIPETKALAR · 1 ml', w / 2, 36); }, { hi: 2 }) }), { pos: [0, .0125, D / 2 + .0002], cast: false }));
  for (let i = 0; i < 3; i++) box.add(mesh(new THREE.CylinderGeometry(.0023, .0012, .14, 12).rotateZ(Math.PI / 2), glass({ opacity: .07, edge: [1.6, .5, 1.2], side: THREE.FrontSide }), { pos: [.004, .0075 + i * .0012, -.016 + i * .009], rot: [0, .01 * i, 0] }));
  world.add(box); box.userData.occ = [.085, .006];
  reg('pipbox', `Steril pipetkalar`, box, { occ: [.085, .006] });
  // ishchi pipetka: mahalliy bosh — uchi
  const g = new THREE.Group(), L = .150;
  g.add(mesh(lathe([[.0006, 0, 0], [.0013, .0016, .001], [.0020, .012, .004], [.0024, L * .76, .004], [.0031, L * .80, .002], [.0031, L * .90], [.0026, L * .915]], 26), glass({ opacity: .08, edge: [1.5, .5, 1.2], side: THREE.FrontSide })));
  // bo'linmalar: ingichka bosma shkala
  g.add(wrap(T.canvasTex(96, 256, (c, w, h) => { c.fillStyle = '#eef3f5'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2a4a5e'; c.lineWidth = 3; for (let i = 0; i <= 10; i++) { const y = 14 + i * (h - 28) / 10; c.beginPath(); c.moveTo(w * .22, y); c.lineTo(w * .22 + (i % 5 ? 16 : 30), y); c.stroke(); } c.fillStyle = '#2a4a5e'; c.font = '700 30px system-ui'; c.fillText('1,0', w * .22 + 34, 26); c.fillText('0,5', w * .22 + 34, h / 2 + 10); }, { hi: 2 }), .00248, L * .30, L * .50, 1.1));
  // qizil rezina grusha
  g.add(mesh(lathe([[.0026, L * .915, 0], [.0070, L * .935, .004], [.0082, L * .975, .006], [.0062, L * 1.012, .005], [.0030, L * 1.022, .002], [0, L * 1.024, 0]], 28), phys(0xc0503a, { roughness: .62 })));
  const lq = mesh(new THREE.CylinderGeometry(.0019, .0013, .030, 14), liquid(0xcfe4f0, .55, { edge: .25, glow: .06 }), { pos: [0, .030, 0], cast: false });
  lq.visible = false; lq.userData.noGlow = true; g.add(lq); pip.liq = lq;
  // quti ichida yotadi: grusha tagga tegib turadi, uchi boshqa pipetkalarning ustida
  g.position.copy(p).add(V(-.0772, .0123, -.0046)); g.quaternion.copy(dirQ(.993, .028, .118));
  pip.g = g; pip.it = reg('pipette', `Pipetka`, g, { heldQ: EQ(.55, 0, -.78), lift: .10, snd: 'glass', grip: { at: V(0, .062, 0), axis: UP, pose: 'pen', homeDir: V(1, .035, .10) } });
}
export function setPipLiq(on, color) { pip.liq.visible = !!on; if (on && color) pip.liq.material.color.setHex(color); }

// ---------------- 9-ish: suyultirish qatori va suspenziyalar ----------------
export const SUP = ['\u00b9', '\u00b2', '\u00b3', '\u2074', '\u2075', '\u2076'];
export function buildDil(p = V(-.27, 0, -.19)) {
  dil.tubes.length = 0;
  const base = keepBase(rackBase(.25, .046, 6, 1, .040, 0)); base.position.copy(p); base.rotation.y = .10; world.add(base);
  base.userData.occ = [.085, .004]; base.userData.id = 'dilrack'; dil.base = base;
  for (let i = 0; i < 6; i++) {
    const g = stube(`10\u207b${SUP[i]}`, { color: 0xd8ecf6, lvl: .42 });
    g.position.copy(base.localToWorld(V((i - 2.5) * .040, .0105, 0))); g.quaternion.copy(EQ(0, .10, 0));
    reg('dil' + i, `Suyultirish probirkasi 10\u207b${SUP[i]}`, g, { occ: [.011, .04], snd: 'tube' });
    dil.tubes.push(g);
  }
  dil.phage = vial(`T4 fagi`, 0xdfe8ee, { cap: 0x6a3aa0, op: .30 }); dil.phage.position.set(.02, 0, -.185); world.add(dil.phage);
  dil.phage.userData.occ = [.011, .02]; reg('phage', `T4 bakteriofagi suspenziyasi`, dil.phage, { occ: [.011, .02], snd: 'tube' });
  dil.ecoli = vial(`E. coli`, 0xe2dcc2, { cap: 0x8a6a2a, op: .55 }); dil.ecoli.position.set(.09, 0, -.185); world.add(dil.ecoli);
  dil.ecoli.userData.occ = [.011, .02]; reg('ecoli', `E. coli suspenziyasi`, dil.ecoli, { occ: [.011, .02], snd: 'tube' });
  const sg = vial(`0,7% agar`, 0xe9e3cc, { R: .0115, H: .058, lvl: .5, op: .6, cap: 0x2a8a6a });
  sg.position.set(.16, 0, -.185); world.add(sg); sg.userData.occ = [.012, .024];
  dil.soft = sg; reg('soft', `Yarim suyuq agar (0,7%)`, sg, { occ: [.012, .024], lift: .08, snd: 'tube', grip: { at: V(0, .042, 0), axis: UP, pose: 'dropS', homeDir: V(.4, .5, .8) } });
}

// ---------------- 12-ish: Vidal qatorlari, zardob va diagnostikumlar ----------------
export const VID_N = 6;
export function buildVidal(p = V(.105, 0, -.070)) {
  vr.rows.length = 0;
  const base = keepBase(rackBase(.162, .268, 3, VID_N, .050, .042, .050)); base.position.copy(p); world.add(base);
  base.userData.occ = [.095, .004]; base.userData.id = 'vidrack'; vr.base = base; vr.home = p.clone();
  for (let j = 0; j < 3; j++) {
    const row = new THREE.Group(), list = [];
    for (let i = 0; i < VID_N; i++) {
      const g = stube(i === VID_N - 1 ? `K` : `${i + 1}`, { R: .0085, H: .080, color: 0xdfeaf2, lvl: 0, band: i === VID_N - 1 ? '#8a6a2a' : '#2a7ab0' });
      g.position.set(p.x + (j - 1) * .050, .0105, p.z + (i - (VID_N - 1) / 2) * .042);
      row.add(g); list.push(g);
    }
    world.add(row); row.userData.occ = [.095, .04];
    vr.rows.push({ g: row, tubes: list });
    reg('vrow' + j, `${j + 1}-qator probirkalari`, row, { occ: [.095, .04], snd: 'tube' });
  }
  vr.serum = vial(`Bemor|zardobi`, 0xe8dcae, { R: .011, H: .052, lvl: .5, op: .6, cap: 0xb23b33 });
  vr.serum.position.set(-.10, 0, .205); world.add(vr.serum); vr.serum.userData.occ = [.011, .02];
  reg('serum', `Bemor qon zardobi`, vr.serum, { occ: [.011, .02], snd: 'tube' });
  const DG = [['dg_ty', `Qorin tifi|diagnostikum`, 0xd8c8a0, '#8c2f2f'], ['dg_pa', `Paratif A|diagnostikum`, 0xd4d0bc, '#2f6f8c'], ['dg_pb', `Paratif B|diagnostikum`, 0xd2cbb0, '#2f8c5a']];
  DG.forEach(([id, lb, col, band], i) => {
    const g = vial(lb, col, { R: .0098, H: .044, lvl: .55, op: .6, cap: parseInt(band.slice(1), 16) });
    g.position.set(-.30 + i * .068, 0, -.185); world.add(g); g.userData.occ = [.010, .018];
    reg(id, `${lb.replace('|', ' ')}`, g, { occ: [.010, .018], lift: .07, snd: 'tube', grip: { at: V(0, .036, 0), axis: UP, pose: 'dropS', homeDir: V(.35, .5, .85) } });
  });
}

// ---------------- 13-ish: Askoli probirkalari, zardob va termoekstrakt ----------------
export function buildAscoli(p = V(.09, 0, -.145)) {
  asc.tubes.length = 0;
  const base = keepBase(rackBase(.115, .046, 2, 1, .064, 0)); base.position.copy(p); base.rotation.y = -.08; world.add(base);
  base.userData.occ = [.05, .004]; base.userData.id = 'ascrack'; asc.base = base; asc.home = [];
  ['1 — zardob', '2 — nazorat'].forEach((lb, i) => {
    const g = stube(i ? `K` : `1`, { R: .0088, H: .090, lvl: 0, band: i ? '#8a6a2a' : '#8c2f2f' });
    const h = base.localToWorld(V((i - .5) * .064, .0105, 0)); g.position.copy(h); g.quaternion.copy(EQ(0, -.08, 0));
    // ikkinchi qavat (ustki suyuqlik) — qatlantirilganda ko'rinadi
    const R = .0088, top = mesh(lathe([[0, 0, 0], [R - .0012, .0004], [R - .0011, .030, 0], [R - .0019, .0306, 0], [0, .0304, 0]], 32), liquid(0xd8e0c8, .34, { edge: .3, glow: .04 }), { pos: [0, .040, 0], cast: false });
    top.visible = false; top.renderOrder = -1; top.userData.noGlow = true; g.add(top); g.userData.top = top;
    world.add(g); asc.home.push(h.clone());
    reg('ptube' + i, `${lb} probirkasi`, g, { occ: [.011, .045], snd: 'tube', grip: { at: V(0, .055, 0), axis: UP, pose: 'tube', homeDir: V(-.4, .9, .3) } });
    asc.tubes.push(g);
  });
  asc.ser = vial(`Pretsipitatsiyalovchi|zardob`, 0xe4d6a6, { R: .0105, H: .048, lvl: .55, op: .6, cap: 0x8c2f2f });
  asc.ser.position.set(-.18, 0, -.185); world.add(asc.ser); asc.ser.userData.occ = [.011, .02];
  reg('pser', `Pretsipitatsiyalovchi zardob (antitelo)`, asc.ser, { occ: [.011, .02], snd: 'tube' });
  asc.ext = vial(`Teri|termoekstrakti`, 0xd9ddc6, { R: .0105, H: .048, lvl: .5, op: .45, cap: 0x2f6f8c });
  asc.ext.position.set(-.11, 0, -.185); world.add(asc.ext); asc.ext.userData.occ = [.011, .02];
  reg('pext', `Teri termoekstrakti (antigen)`, asc.ext, { occ: [.011, .02], snd: 'tube' });
}
// dezinfeksiya eritmasi stakani: ishlatilgan pipetkalar shu yerga tashlanadi
export function buildDez(p = V(.315, 0, -.235)) {
  const g = new THREE.Group(); g.position.copy(p); const R = .030, H = .085;
  g.add(mesh(lathe([[0, .0015, 0], [R - .004, .0015], [R, .005, .004], [R, H, .003], [R - .0018, H + .0015, .001], [0, H + .0015, 0]], 56), glass({ opacity: .05, edge: [2, .5, 1.1], side: THREE.FrontSide })));
  g.add(mesh(lathe([[0, .004, 0], [R - .0022, .004], [R - .002, H * .62, 0], [R - .0032, H * .62 + .0008, 0], [0, H * .62 + .0006, 0]], 48), liquid(0xcfe0d8, .22, { edge: .3, glow: .04 })));
  for (let i = 0; i < 2; i++) g.add(mesh(new THREE.CylinderGeometry(.0023, .0012, .11, 10), glass({ opacity: .08, edge: [1.5, .5, 1.2], side: THREE.FrontSide }), { pos: [-.008 + i * .013, H * .52, .004 - i * .008], rot: [i ? .16 : -.12, 0, i ? .10 : -.14] }));
  g.add(wrap(T.handLabel(`Dez. eritma`, 240, 150), R + .0003, .018, H * .78, 2.1));
  world.add(g); g.userData.occ = [.031, .035];
  reg('dezjar', `Dezinfeksiya eritmasi stakani`, g, { occ: [.031, .035] });
}
// ishdan ish ga o'tganda: shtativ va tagliklarni olib qo'yish (jihozlarning o'zini setBench o'chiradi)
const bases = [];
export function keepBase(g) { bases.push(g); return g; }
export function clearSero() {
  for (const g of bases) { world.remove(g); g.traverse(m => { if (m.isMesh) m.geometry.dispose(); }); }
  bases.length = 0; dil.tubes.length = 0; vr.rows.length = 0; asc.tubes.length = 0;
}
// probirkadagi suyuqlik sathini ko'rsatish
export function fillTube(g, color, lvl = .42) { const lq = g.userData.lq; if (!lq) return; lq.visible = true; lq.material.color.setHex(color); lq.scale.y = clamp(lvl / .42, .2, 2.2); }
export function tintTube(g, color, k = .3) { const lq = g.userData.lq; if (lq) lq.material.color.lerp(new THREE.Color(color), k); }
