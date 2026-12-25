// Ish stolidagi jihozlar. Har bir jihozning mahalliy boshi (0,0,0) — uning "ish uchi" yoki tagi.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as T from './textures.js';
import { M, std, phys, glass, liquid } from './materials.js';
import { V, EQ, mesh, lathe, loft, tube, noisy, clamp, smooth } from './geo.js';
import { scene } from './engine.js';
import { SUN_VIS, mirrorHide } from './room.js';
import { REAGENTS } from './sim.js';
import { dirQ } from './anim.js';
import * as P2 from './props2.js';

export const items = {};            // id -> { name, obj, home, homeQ, heldQ, ... }
export const world = new THREE.Group(); scene.add(world);
export const RB = (w, h, d, r = .003, s = 3) => new RoundedBoxGeometry(w, h, d, s, r);
function reg(id, name, obj, o = {}) {
  obj.userData.id = id; world.add(obj);
  const it = items[id] = { id, name, obj, home: obj.position.clone(), homeQ: obj.quaternion.clone(), heldQ: o.heldQ || obj.quaternion.clone(), grip: null, occ: null, ...o };
  prep(it); return it;
}
// Yonib turish (blink) uchun har jihozning materiallari alohida nusxalanadi
export function prep(it) {
  const map = new Map(); it.mats = [];
  for (const root of [it.obj, it.base].filter(Boolean)) root.traverse(o => {
    o.userData.item = it.id; if (!o.isMesh || o.userData.noGlow) return;
    if (!o.material.emissive) return;
    let m = map.get(o.material);
    if (!m) { m = o.material.clone(); m.onBeforeCompile = o.material.onBeforeCompile; m.customProgramCacheKey = o.material.customProgramCacheKey; if (o.material.userData.u) { m.userData.u = {}; for (const k in o.material.userData.u) m.userData.u[k] = { value: o.material.userData.u[k].value }; m.userData.u.uGlow = { value: V() }; const u = m.userData.u, base = o.material.onBeforeCompile; m.onBeforeCompile = s => { base(s); Object.assign(s.uniforms, u); }; } map.set(o.material, m); it.mats.push([m, m.emissive.clone()]); }
    o.material = m;
  });
}
const GLOW = new THREE.Color(.30, .85, 1.0);
export function setGlow(it, k) {
  if (it.glow === k) return; it.glow = k;
  for (const [m, e] of it.mats) { m.emissive.copy(e); if (m.userData.u?.uGlow) m.userData.u.uGlow.value.set(GLOW.r, GLOW.g, GLOW.b).multiplyScalar(k); else { m.emissive.r += GLOW.r * k * .55; m.emissive.g += GLOW.g * k * .55; m.emissive.b += GLOW.b * k * .55; } }
}
const wrap = (tex, r, h, y, ang, rot = 0) => { const g = new THREE.CylinderGeometry(r, r, h, 40, 1, true, -ang / 2 + rot, ang); return mesh(g, std(0xffffff, { map: tex, roughness: .62 }), { cast: false, pos: [0, y, 0] }); };
export const wood = () => wood.m || (wood.m = std(0xffffff, { roughness: .55, map: T.canvasTex(512, 512, g => { const n = T.fbm(512, 3, 40, 5, 71), f = T.fbm(512, 8, 200, 2, 72), im = g.createImageData(512, 512); for (let i = 0; i < 262144; i++) { const v = .82 + Math.sin(n[i] * 26) * .055 + f[i] * .2; im.data[i * 4] = Math.min(255, 214 * v); im.data[i * 4 + 1] = 168 * v; im.data[i * 4 + 2] = 116 * v; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); }) }));

// ---------------- Joylashuv ----------------
export const POS = {
  lamp: V(-.205, 0, .02), rack: V(-.40, 0, -.15), bottles: ['nacl', 'cv', 'lug', 'alc', 'fuk'].map((k, i) => [k, V(-.185 + i * .076, 0, -.17)]),
  wash: V(.225, 0, -.13), micro: V(.435, 0, -.09), tray: V(.055, 0, .015), oil: V(.262, 0, .085), slidebox: V(-.385, 0, .115), slide: V(-.005, .0011, .185),
  loop: V(-.265, 0, .185), paper: V(.185, 0, .195), match: V(-.112, 0, .104), petri: V(-.50, 0, .01), timer: V(.335, 0, .075), jar: V(-.09, 0, -.29),
};
export const MICRO_ROT = -.30;
export const lampTip = V(0, .083, 0).add(POS.lamp);                     // pilik uchi
export const FLAME = V(0, .112, 0).add(POS.lamp);                     // alanganing eng issiq qismi

// ---------------- Spirtovka ----------------
export const lamp = {};
function buildLamp() {
  const g = new THREE.Group(); g.position.copy(POS.lamp);
  const body = lathe([[0, .0015, 0], [.027, 0], [.036, .004, .003], [.040, .016, .006], [.0385, .030, .008], [.026, .046, .008], [.0135, .054, .004], [.0125, .0635], [.0145, .0655], [.0145, .068], [.0115, .0685]], 72);
  g.add(mesh(body, glass({ opacity: .05, edge: [2.2, .55, 1.1], tint: [.72, .9, .88] })));
  const base = mesh(lathe([[0, .0015, 0], [.0255, .0015], [.034, .0052], [.026, .0056], [0, .005, 0]], 60), glass({ opacity: .22, edge: [2, .5, 1], side: THREE.FrontSide })); g.add(base);
  const liq = mesh(lathe([[0, .0055, 0], [.030, .0058], [.0375, .016, .005], [.0362, .0285], [.0366, .0298, 0], [.0345, .0291, 0], [0, .0289, 0]], 60), liquid(0xb9c9ea, .16, { edge: .25, glow: .05 })); liq.renderOrder = -1; g.add(liq);
  g.add(mesh(lathe([[.0085, .066, 0], [.0155, .066], [.0162, .0672], [.0162, .0725], [.0148, .0738], [.0075, .0748], [.0068, .0805], [.0052, .0808]], 48), M.brass()));
  const wickM = std(0xd8cfba, { roughness: 1, normalMap: T.cottonNormal().normal }), burnt = std(0x18130f, { roughness: 1 });
  g.add(mesh(noisy(new THREE.CylinderGeometry(.0044, .0046, .008, 18, 5), .0004, 900), wickM, { pos: [0, .0815, 0] })); g.add(mesh(noisy(new THREE.CylinderGeometry(.0036, .0044, .0035, 18, 3), .0005, 1100), burnt, { pos: [0, .0868, 0] }));
  g.add(mesh(tube([[0, .066, 0], [.002, .045, .002], [-.006, .02, .008], [.012, .009, .012], [.020, .008, -.006], [.004, .0085, -.017]], .0038, 50, 10), wickM, { cast: false }));
  // qalpoqcha
  const cap = new THREE.Group(); cap.add(mesh(lathe([[.0185, 0], [.0190, .002], [.0182, .004], [.0178, .024, .008], [.010, .0315, .006], [.0042, .0335, .002], [.0040, .0365], [.0062, .0395, .003], [.0040, .0435, .002], [0, .0442, 0]], 48), glass({ opacity: .07, edge: [2, .6, 1.1] })));
  g.add(cap); lamp.capOn = V(0, .066, 0); lamp.capOff = V(.052, 0.001, .026); cap.position.copy(lamp.capOn); lamp.cap = cap;
  lamp.it = reg('lamp', 'Spirtovka', g, { occ: [.04, .03] });
}

// ---------------- Shtativ va probirkalar ----------------
export const tubes = [];
const TUBE_R = .0092, TUBE_L = .148;
function buildRack() {
  const g = new THREE.Group(); g.position.copy(POS.rack); g.rotation.y = .16; const w = wood(), W = .20, D = .062;
  const plate = (y, holes) => { const s = new THREE.Shape(); const r = .004; s.moveTo(-W / 2 + r, -D / 2); s.lineTo(W / 2 - r, -D / 2); s.quadraticCurveTo(W / 2, -D / 2, W / 2, -D / 2 + r); s.lineTo(W / 2, D / 2 - r); s.quadraticCurveTo(W / 2, D / 2, W / 2 - r, D / 2); s.lineTo(-W / 2 + r, D / 2); s.quadraticCurveTo(-W / 2, D / 2, -W / 2, D / 2 - r); s.lineTo(-W / 2, -D / 2 + r); s.quadraticCurveTo(-W / 2, -D / 2, -W / 2 + r, -D / 2);
    if (holes) for (let i = 0; i < 5; i++) { const h = new THREE.Path(); h.absarc(-.072 + i * .036, 0, .0108, 0, Math.PI * 2, true); s.holes.push(h); }
    const e = new THREE.ExtrudeGeometry(s, { depth: .008, bevelEnabled: true, bevelSize: .0012, bevelThickness: .0012, bevelSegments: 2, curveSegments: 24 }); const uv = e.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 5 + y * 7, uv.getY(i) * 5); e.rotateX(-Math.PI / 2); return mesh(e, w, { pos: [0, y, 0] }); };
  g.add(plate(.002, false), plate(.074, true)); for (const x of [-W / 2 + .006, W / 2 - .006]) { const s = RB(.012, .092, D * .92, .002); g.add(mesh(s, w, { pos: [x, .048, 0] })); }
  world.add(g); decor.rack = [g]; g.userData.id = 'rack'; g.userData.occ = [.075, .05]; lamp.rack = g; return g;
}
export function buildTubes(list) {
  tubes.forEach(t => { world.remove(t.obj); delete items[t.id]; }); tubes.length = 0;
  const gl = glass({ opacity: .045, edge: [1.8, .55, 1.1] }), R = TUBE_R, ri = R - .0011;
  list.forEach((t, i) => {
    const g = new THREE.Group(), q = EQ(0, .16, 0), p = V(-.072 + (i + 1) * .036, .0115, 0).applyQuaternion(q).add(POS.rack); g.position.copy(p); g.quaternion.copy(EQ(0, .1 - i * .06, 0));
    const pts = []; for (let k = 0; k <= 8; k++) { const a = k / 8 * Math.PI / 2; pts.push([Math.sin(a) * R, R - Math.cos(a) * R, 0]); } pts.push([R, TUBE_L - .004, 0], [R + .0006, TUBE_L - .002, 0], [R + .0009, TUBE_L - .0006, 0], [R - .0003, TUBE_L, 0]);
    g.add(mesh(lathe(pts, 40), gl, { name: 'glass' }));
    // qiyshiq agar: tepa yuzasi qiya kesilgan silindr
    const A = new THREE.SphereGeometry(ri, 36, 24), ap = A.attributes.position, top = z => .064 - z / ri * .030;
    for (let k = 0; k < ap.count; k++) { let y = ap.getY(k), x = ap.getX(k), z = ap.getZ(k); if (y > 0) { const s = Math.min(1, y / ri * 3), l = Math.hypot(x, z), m = y / ri > .34 ? Math.cos(Math.asin(y / ri)) / Math.cos(Math.asin(.34)) : 1; if (l > 0 && m < 1) { } const kx = l ? ri * m / l : 0; x *= kx; z *= kx; y = R + (top(z) - R) * s; } else y += R; ap.setXYZ(k, x, y, z); }
    A.computeVertexNormals(); const agar = mesh(A, liquid(0xc99a45, .80, { edge: .15, glow: .16, tint: [.9, .85, .7] })); agar.material.roughness = .12; g.add(agar);
    // o'sgan kultura — agar yuzasidagi shtrix
    const n = 60, gg = new THREE.PlaneGeometry(1, 1, 10, n), gp = gg.attributes.position, r = T.rng(i * 31 + 7); const wob = Array.from({ length: 9 }, () => r());
    for (let k = 0; k < gp.count; k++) { const u = gp.getX(k) * 2, v = gp.getY(k) + .5, zz = ri * (.80 - 1.62 * v), hw = ri * Math.sqrt(Math.max(0, 1 - (zz / ri) ** 2)) * .82, wv = Math.min(hw, ri * (.36 + .13 * Math.sin(v * 24 + i) + .1 * wob[(v * 8) | 0])), x = u * wv + Math.sin(v * 17 + i) * ri * .12, h = .0007 * Math.sqrt(Math.max(0, 1 - u * u)) * (1 + .35 * Math.sin(v * 60 + u * 5)); gp.setXYZ(k, x, R + (top(zz) - R) + h * .9 + .00012, zz + h * .45); }
    gg.computeVertexNormals(); g.add(mesh(gg, phys(t.growth, { roughness: .28, clearcoat: .6, clearcoatRoughness: .2, side: THREE.DoubleSide }), { cast: false }));
    // paxta tiqin
    const plug = mesh(noisy(lathe([[0, -.020, 0], [.0062, -.019, .003], [.0078, -.008], [.0078, .000], [.0094, .002, .003], [.0112, .008, .006], [.0108, .016, .006], [.0062, .0205, .004], [0, .0215, 0]], 44), .00038, 420, i + 1), M.cotton(), { pos: [0, TUBE_L, 0] }); g.add(plug);
    g.add(wrap(T.handLabel(t.label, 256, 190), R + .0003, .026, .110, 2.15));
    g.userData.plug = plug; const id = 'tube' + i, it = reg(id, `Probirka: ${t.label}`, g, { occ: [.012, .05] }); tubes.push(it);
  });
  if (decor.rack) decor.rack[0].visible = list.length > 0;      // bo'sh shtativ stolda turmaydi
}
export const TUBE = { L: TUBE_L, slantY: .052, wall: .10 };

// ---------------- Qovuzloq ----------------
export let wireMat;
function buildLoop() {
  const g = new THREE.Group(); wireMat = M.nichrome().clone();
  const ring = mesh(new THREE.TorusGeometry(.0021, .00028, 10, 36), wireMat, { rot: [0, 0, 0], pos: [0, 0, 0] }); ring.userData.noGlow = true; g.add(ring);
  const wire = mesh(tube([[0, .0021, 0], [.0002, .012, 0], [-.0002, .03, .0001], [0, .062, 0]], .00032, 30, 8), wireMat); wire.userData.noGlow = true; g.add(wire);
  g.add(mesh(lathe([[.0004, .058, 0], [.0014, .059], [.0021, .066], [.0024, .068], [.0024, .076], [.0030, .078], [.0030, .094], [.0026, .095]], 28), M.brass()));
  g.add(mesh(lathe([[.0026, .095, 0], [.0036, .0965], [.0038, .145], [.0032, .147]], 28), M.knurl())); g.add(mesh(lathe([[.0032, .147, 0], [.0041, .1485], [.0043, .20, .006], [.0036, .236, .004], [.0022, .240], [0, .2405, 0]], 28), M.black()));
  // ustidagi kultura (tomchi)
  const blob = mesh(new THREE.SphereGeometry(.0021, 18, 12), phys(0xe2c77a, { roughness: .25, clearcoat: .6 }), { pos: [0, 0, 0] }); blob.scale.set(1, 1, .32); blob.visible = false; blob.userData.noGlow = true; g.add(blob); g.userData.blob = blob;
  // tayanch: chinni qoziq
  const rest = new THREE.Group(); const rm = phys(0xd9dbd8, { roughness: .2, clearcoat: .8 });
  rest.add(mesh(loft([[.020, .034, .005, 0], [.021, .035, .005, .002], [.017, .030, .005, .009], [.013, .026, .004, .0105]], { capEnd: true }), rm)); for (const z of [-.009, .009]) rest.add(mesh(new THREE.CapsuleGeometry(.0035, .008, 4, 10).rotateZ(Math.PI / 2), rm, { pos: [0, .0115, z] }));
  const q = EQ(0, 0, -Math.PI / 2 + .055, 'XYZ').premultiply(EQ(0, .10, 0)), dir = V(0, 1, 0).applyQuaternion(q);
  // dastasi o'ngda yotadi, ish uchi chapda, havoda turadi
  const q2 = EQ(0, 0, -Math.PI / 2 + .035).premultiply(EQ(0, .10, 0)); g.quaternion.copy(q2); const d2 = V(0, 1, 0).applyQuaternion(q2);
  g.position.copy(POS.loop).add(V(-.120, .0235, 0)); rest.position.copy(g.position).addScaledVector(d2, .118); rest.position.y = 0; rest.rotation.y = .12; world.add(rest); rest.userData.occ = [.016, .008]; decor.rest = [rest];
  g.position.y = .0168 + .004 - d2.y * .118; const end = g.position.clone().addScaledVector(d2, .24); // uchi stolga tegadi
  if (end.y < .0045) g.position.y += .0045 - end.y;
  reg('loop', 'Qovuzloq', g, { heldQ: EQ(.62, 0, -.72), occ: null });
}

// ---------------- Oynachalar qutisi va buyum oynachasi ----------------
export const SL = { L: .076, W: .026, H: .0011, cx: .010 };
export const slide = {};
export function slideMesh(txt = ['Gram', '1-ish']) {
  const g = new THREE.Group(), gl = glass({ opacity: .06, edge: [1.4, .35, 1.25], tint: [.55, .85, .75], side: THREE.FrontSide });
  g.add(mesh(new THREE.BoxGeometry(SL.L, SL.H, SL.W), gl, { pos: [0, SL.H / 2, 0] }));
  const eg = new THREE.BoxGeometry(SL.L + .0001, SL.H * .96, SL.W + .0001); eg.clearGroups(); eg.setIndex([...eg.index.array.slice(0, 12), ...eg.index.array.slice(24)]);  // faqat yon qirralar
  g.add(mesh(eg, glass({ color: 0x8fc9b8, opacity: .62, edge: [1, .1, 1.2], tint: [.7, 1, .9], side: THREE.FrontSide }), { pos: [0, SL.H / 2, 0] }));
  // xira (matlangan) uchi
  const fr = mesh(new THREE.PlaneGeometry(.018, SL.W * .985).rotateX(-Math.PI / 2), std(0xdfe4e2, { roughness: .95, transparent: true, opacity: .82, map: T.canvasTex(192, 260, (c, w, h) => { c.fillStyle = '#eceeec'; c.fillRect(0, 0, w, h); c.save(); c.translate(w / 2, h / 2); c.rotate(-Math.PI / 2); c.fillStyle = '#39414a'; c.font = 'italic 600 52px Onest, sans-serif'; c.textAlign = 'center'; c.fillText(txt[0], 0, -14, 230); c.font = 'italic 500 38px Onest, sans-serif'; c.fillText(txt[1], 0, 42); c.restore(); }, { hi: 2 }) }), { pos: [-SL.L / 2 + .0095, SL.H + .00008, 0], cast: false }); fr.material.polygonOffset = true; fr.material.polygonOffsetFactor = -2; g.add(fr); g.userData.fr = fr;
  return g;
}
function filmGeo(w, d, r, h, seg = 26) { // chetlari egilgan suyuqlik pardasi (meniskli)
  const rings = []; for (let k = 0; k <= 8; k++) { const a = k / 8, s = 1 - a, e = Math.sqrt(1 - s ** 2.6); rings.push([w * (1 - .16 * (1 - s)) - 0, d * (1 - .16 * (1 - s)), r, h * e]); }
  const g = loft(rings, { capEnd: true }); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x); const k = 1 + .035 * Math.sin(a * 3 + 1) + .03 * Math.sin(a * 5 + 2.2) + .015 * Math.sin(a * 9); p.setX(i, x * k); p.setZ(i, z * Math.min(1.01, k)); } g.computeVertexNormals(); return g;
}
function buildSlides() {
  const box = new THREE.Group(); box.position.copy(POS.slidebox); box.rotation.y = .3;
  const card = std(0xffffff, { roughness: .8, map: T.canvasTex(512, 160, (c, w, h) => { c.fillStyle = '#f2f1ec'; c.fillRect(0, 0, w, h); c.fillStyle = '#1f6fa8'; c.fillRect(0, 0, w, 34); c.fillStyle = '#16324a'; c.font = '700 37px Onest, sans-serif'; c.textAlign = 'center'; c.fillText('BUYUM OYNACHALARI', w / 2, 84, w * .9); c.font = '500 26px Onest, sans-serif'; c.fillStyle = '#51606c'; c.fillText('26 × 76 mm  ·  50 dona', w / 2, 126); }, { hi: 2 }) });
  const W = .088, H = .027, D = .062, t = .0016, wm = M.card();
  const wall = (w, h, d, x, y, z, m = wm) => box.add(mesh(RB(w, h, d, .0006, 1), m, { pos: [x, y, z] }));
  wall(W, t, D, 0, t / 2, 0); wall(W, H, t, 0, H / 2, -D / 2); wall(W, H, t, 0, H / 2, D / 2); wall(t, H, D, -W / 2, H / 2, 0); wall(t, H, D, W / 2, H / 2, 0);
  box.add(mesh(new THREE.PlaneGeometry(W * .99, H * .97), card, { pos: [0, H / 2, D / 2 + t / 2 + .0002], cast: false }));
  // ichidagi taxlam: ikki qator oynacha
  const eM = glass({ color: 0x7db9a8, opacity: .5, edge: [1.2, .3, 1.3], tint: [.7, 1, .9], side: THREE.FrontSide }), sg = new THREE.BoxGeometry(SL.L, SL.H * .93, SL.W), im = new THREE.InstancedMesh(sg, eM, 40), d = new THREE.Object3D(), r = T.rng(8);
  for (let i = 0; i < 40; i++) { const row = i % 2; d.position.set((r() - .5) * .002, t + .0006 + (i >> 1) * SL.H, (row ? 1 : -1) * .0145 + (r() - .5) * .0012); d.rotation.y = (r() - .5) * .02; d.updateMatrix(); im.setMatrixAt(i, d.matrix); } box.add(im);
  reg('slidebox', 'Buyum oynachalari qutisi', box, { occ: [.036, .014] });
  // ish oynachasi
  const g = slideMesh(); g.visible = false; g.position.copy(POS.slide);
  const smearTex = T.canvasTex(256, 256, c => { const im = c.createImageData(256, 256), n = T.fbm(256, 14, 14, 5, 91, .62); for (let i = 0; i < 65536; i++) { const x = (i % 256) / 128 - 1, y = ((i / 256) | 0) / 128 - 1, rr = Math.hypot(x, y), a = Math.atan2(y, x), edge = .84 + .07 * Math.sin(a * 3 + .5) + .05 * Math.sin(a * 7), sw = .5 + .5 * Math.sin(rr * 30 + a * 1.0 + n[i] * 7); const f = Math.max(0, Math.min(1, (edge - rr) * 9)); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = 255 * f * Math.min(1, .28 + sw * .3 + n[i] * .55 + Math.max(0, 1 - Math.abs(edge - rr - .06) * 16) * .25); } c.putImageData(im, 0, 0); }, { srgb: false });
  slide.smearMat = phys(0xe8e0cc, { map: smearTex, transparent: true, opacity: 0, roughness: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  slide.smear = mesh(new THREE.PlaneGeometry(.021, .019).rotateX(-Math.PI / 2), slide.smearMat, { pos: [SL.cx, SL.H + .0001, 0], cast: false }); slide.smear.userData.noGlow = true;
  slide.filmMat = liquid(0x4b1470, .9, { edge: .1 }); slide.film = mesh(filmGeo(.050, .0245, .007, .0013), slide.filmMat, { pos: [SL.cx, SL.H, 0], cast: false }); slide.film.visible = false; slide.film.userData.noGlow = true;
  slide.drop = mesh(filmGeo(.0095, .0088, .0043, .0019), slide.filmMat, { pos: [SL.cx, SL.H, 0], cast: false }); slide.drop.visible = false; slide.drop.userData.noGlow = true;
  slide.oil = mesh(filmGeo(.0075, .0072, .0035, .0014), liquid(0xf0dc8c, .3, { edge: .35, glow: .1 }), { pos: [SL.cx, SL.H + .0001, 0], cast: false }); slide.oil.visible = false; slide.oil.userData.noGlow = true;
  // Burri: tush qatlami (o'ngdan chapga yupqalashadi) va Sil–Nilsen: surtma ustidagi filtr qog'oz
  const inkT = T.canvasTex(512, 256, c => { const im = c.createImageData(512, 256), n = T.fbm(256, 10, 40, 5, 33, .6); for (let i = 0; i < 131072; i++) { const x = (i % 512) / 512, y = ((i / 512) | 0) / 128 - 1, q = n[(i % 512 >> 1) + ((i / 512) | 0) * 256], tail = Math.min(1, x / (.16 + .12 * Math.abs(q)) ), e = Math.min(1, (1 - Math.abs(y) - .05 * q) * 16), a = Math.max(0, tail * e) * (.35 + .62 * x ** .7 + .12 * q) * Math.min(1, (1 - x) * 40); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = 255 * Math.max(0, Math.min(.98, a)); } c.putImageData(im, 0, 0); }, { srgb: false });
  slide.ink = mesh(new THREE.PlaneGeometry(.045, .0225).rotateX(-Math.PI / 2).translate(-.0225, 0, 0), phys(0x17130f, { map: inkT, transparent: true, opacity: .95, roughness: .2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), { pos: [.027, SL.H + .00012, 0], cast: false }); slide.ink.visible = false; slide.ink.userData.noGlow = true; g.add(slide.ink);
  slide.pap = mesh(sheet(.042, .022, .0004, 2), M.paper().clone(), { pos: [SL.cx, SL.H + .0006, 0] }); slide.pap.visible = false; slide.pap.userData.noGlow = true; g.add(slide.pap);
  slide.film.renderOrder = slide.drop.renderOrder = 2; slide.oil.renderOrder = 3; g.add(slide.smear, slide.film, slide.drop, slide.oil);
  // teginish uchun kengroq ko'rinmas maydon (yupqa oynachani barmoq bilan topish oson bo'lsin)
  const hit = new THREE.Mesh(new THREE.BoxGeometry(SL.L + .008, .012, SL.W + .012)); hit.position.y = .005; hit.visible = false; hit.userData.hit = true; g.add(hit);
  slide.g = g; reg('slide', 'Buyum oynachasi', g, { heldQ: EQ(0, 0, 0) });
}

// ---------------- Tomizgichli flakonlar ----------------
export const droppers = {};
const lab = (title, sub, band, note, code) => ({ title, sub, band, note, code });
export const LB = { nacl: lab('NaCl 0,9%', 'fiziologik eritma', '#4a7f9e', 'steril · 50 ml', 'F-01'), cv: lab('GENSTIAN|BINAFSHA', "1-bo'yoq", '#4b1a86', '50 ml', 'G-01'), lug: lab('LYUGOL', 'yod eritmasi', '#a4581a', '50 ml', 'G-02'), alc: lab('SPIRT 96°', 'etil spirti · yonuvchan', '#c23a2b', '50 ml', 'G-03'), fuk: lab('PFEYFFER|FUKSINI', "2-bo'yoq", '#b0123f', '50 ml', 'G-04'),
  ink: lab('TUSH', 'qora, suyultirilgan', '#22201e', '50 ml', 'B-01'), nbl: lab("NEYSSER|KO'KI", 'sirka kislotali', '#1d2f86', '50 ml', 'N-01'), ves: lab('VEZUVIN', "qo'shimcha bo'yoq", '#8a4a10', '50 ml', 'N-02'), cfuk: lab('KARBOLLI|FUKSIN', 'fenol · zaharli', '#9c0f33', '50 ml', 'Z-01'), h2so4: lab('H₂SO₄ 5%', 'kislota · kuydiradi', '#c98a12', '50 ml', 'Z-02'), mbl: lab("METILEN|KO'KI", "qo'shimcha bo'yoq", '#16328c', '50 ml', 'Z-03'), h2o2: lab('H₂O₂ 3%', 'vodorod peroksid', '#2f7f96', '50 ml', 'K-01') };
export function buildBottle(k, pos, lab, amber, o = {}) {
  const s = o.s || 1, g = new THREE.Group(); g.position.copy(pos); const R = .0235 * s, H = .064 * s, N = .0125 * s;
  const prof = [[0, .0012, 0], [R - .004, 0], [R, .003, .003], [R, H, .010 * s], [N + .001, H + .0125 * s, .006 * s], [N, H + .015 * s], [N, H + .021 * s]];
  g.add(mesh(lathe(prof, 64), amber ? glass({ color: 0x5a2606, opacity: .62, edge: [2, .35, 1.1], tint: [.6, .35, .2], side: THREE.FrontSide }) : glass({ opacity: .05, edge: [2, .5, 1.1], side: THREE.FrontSide })));
  const L = REAGENTS[k], lv = H * (o.level || .80), ri = R - .0014, clear = L.op < .5;
  const liq = mesh(lathe([[0, .0034, 0], [ri - .003, .0034], [ri, .006, .002], [ri, lv, 0], [ri - .0002, lv + .0009, 0], [ri - .0012, lv + .0001, 0], [ri - .004, lv - .0004, 0], [0, lv - .0004, 0]], 56), liquid(L.color, clear ? .10 : k === 'oil' ? .55 : .96, { edge: clear ? .3 : .05, glow: clear ? .02 : .13, tint: clear ? [.8, .92, .95] : [1.6, 1.3, 1.6] })); liq.renderOrder = -1; g.add(liq);
  const lt = T.labelTex(lab); g.add(wrap(lt, R + .0003, H * .60, H * .44, 2.75, 0));
  // tomizgich: burama qopqoq + rezina + shisha naycha (uchi mahalliy boshda)
  const d = new THREE.Group(), PL = H + .012 * s, y0 = PL + .001; const cm = o.cap ? phys(o.cap, { roughness: .45, clearcoat: .3 }) : M.black();
  const rb = T.ribs().clone(); rb.repeat.set(9, 1); rb.needsUpdate = true; const capM = cm.clone(); capM.normalMap = rb; capM.normalScale = new THREE.Vector2(.9, .9);
  d.add(mesh(lathe([[N + .0012, y0, 0], [N + .0022, y0 + .0006], [N + .0022, y0 + .0135 * s], [N - .002, y0 + .0155 * s], [.006 * s, y0 + .0157 * s]], 48), capM));
  d.add(mesh(lathe([[.0072 * s, y0 + .0155 * s, 0], [.0072 * s, y0 + .021 * s, .002], [.0062 * s, y0 + .023 * s], [.0074 * s, y0 + .030 * s, .005], [.0066 * s, y0 + .043 * s, .006], [.0030 * s, y0 + .0485 * s, .003], [0, y0 + .0492 * s, 0]], 32), o.teat ? phys(o.teat, { roughness: .6 }) : M.rubber()));
  d.add(mesh(lathe([[.0007, 0, 0], [.0013, .0003, 0], [.0016, .004], [.0031, .016, .006], [.0033, PL + .006]], 20), glass({ opacity: .08, edge: [1.4, .5, 1.2], side: THREE.FrontSide })));
  const inn = mesh(lathe([[0, .0004, 0], [.0008, .0006, 0], [.0011, .004], [.0025, .016, .006], [.0026, .043 * s], [0, .0428 * s, 0]], 18), liquid(L.color, clear ? .14 : .96, { edge: .1, glow: clear ? .02 : .13 })); inn.renderOrder = -1; d.add(inn);
  // tomizgich flakon ichida turadi
  d.position.copy(pos).add(V(0, .0055, 0)); g.userData.id = 'b_' + k; world.add(g);
  const it = reg('b_' + k, L.name, d, { base: g, reagent: k, heldQ: EQ(.42, 0, -.34), occ: null, pinchY: y0 + .034 * s, small: s < 1, lift: PL + .03 }); g.userData.occ = [R * 1.05, H * .45]; droppers[k] = it; g.userData.caustic = [clear ? 0xf4fbff : L.color, clear ? .5 : .9, R, H]; return it;
}

// ---------------- Yuvgich flakon ----------------
function buildWash() {
  const g = new THREE.Group(); g.position.copy(POS.wash); const R = .031, H = .108, pl = phys(0xe9eceb, { roughness: .42, sheen: .15, transparent: false, clearcoat: .1 });
  // yarim shaffof polietilen: suv sathi ko'rinib turadi
  pl.map = T.canvasTex(8, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#eef0ef'); gr.addColorStop(.33, '#e8ebea'); gr.addColorStop(.345, '#c2ced4'); gr.addColorStop(.36, '#cfd9dd'); gr.addColorStop(1, '#c6d1d6'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  g.add(mesh(lathe([[0, .001, 0], [R - .005, 0], [R, .005, .004], [R, H - .018, .02], [.0155, H + .004, .008], [.0145, H + .010]], 64), pl));
  const capB = phys(0x2466a6, { roughness: .42, clearcoat: .3 }), rb = T.ribs().clone(); rb.repeat.set(10, 1); capB.normalMap = rb; rb.needsUpdate = true;
  g.add(mesh(lathe([[.0160, H + .006, 0], [.0172, H + .007], [.0172, H + .023], [.0135, H + .0255], [.0055, H + .0262], [.0048, H + .034], [0, H + .034, 0]], 48), capB));
  const nz = [[0, H + .02, 0], [0, H + .05, 0], [-.004, H + .068, 0], [-.022, H + .078, 0], [-.044, H + .070, 0], [-.058, H + .055, 0]]; g.add(mesh(tube(nz, .0028, 60, 12), phys(0xdfe3e3, { roughness: .35 }))); g.add(mesh(new THREE.ConeGeometry(.0028, .007, 12).rotateZ(Math.PI / 2 + .82), phys(0xdfe3e3, { roughness: .35 }), { pos: [-.0598, H + .0525, 0] }));
  g.add(wrap(T.labelTex({ title: 'DISTILLANGAN|SUV', sub: 'H₂O · yuvish uchun', band: '#2b84c6', note: '500 ml', w: 512, h: 340, fit: .72 }), R + .0003, .058, .046, 2.3, 0));
  g.userData.tip = V(-.0615, H + .051, 0); g.rotation.y = .25; reg('wash', 'Distillangan suv', g, { occ: [.034, .06], tip: g.userData.tip, heldQ: EQ(0, .1, .1) });
}

// ---------------- Lotok, shisha ko'prikcha ----------------
export const tray = { y: .0045 };
export const BRIDGE = V(POS.tray.x, .0305, POS.tray.z);
function buildTray() {
  const g = new THREE.Group(); g.position.copy(POS.tray); const W = .235, D = .150, H = .026, r = .016;
  const st = M.steel().clone(); st.roughness = .36; st.side = THREE.DoubleSide;
  g.add(mesh(loft([[W - .022, D - .022, r - .004, .003], [W - .012, D - .012, r, .0045], [W - .002, D - .002, r, H - .002], [W, D, r, H], [W + .010, D + .010, r + .004, H + .0006], [W + .0125, D + .0125, r + .005, H - .0008], [W + .0115, D + .0115, r + .005, H - .003]], {}), st));
  tray.cv = document.createElement('canvas'); tray.cv.width = 512; tray.cv.height = 336; tray.tex = new THREE.CanvasTexture(tray.cv); tray.tex.colorSpace = THREE.SRGBColorSpace;
  const floor = mesh(loft([[W - .022, D - .022, r - .004, .003]], { capEnd: true }), st); g.add(floor);
  tray.mat = phys(0xffffff, { map: tray.tex, transparent: true, roughness: .06, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); const liq = mesh(new THREE.PlaneGeometry(W - .024, D - .024).rotateX(-Math.PI / 2), tray.mat, { pos: [0, .0036, 0], cast: false }); g.add(liq);
  const rod = glass({ opacity: .16, edge: [1.4, .55, 1.3], side: THREE.FrontSide }), rb = M.rubber();
  for (const z of [-.0085, .0085]) g.add(mesh(new THREE.CapsuleGeometry(.0032, W + .004, 6, 18).rotateZ(Math.PI / 2), rod, { pos: [0, H + .0009, z] }));
  for (const x of [-W / 2 - .001, W / 2 + .001]) g.add(mesh(RB(.007, .0078, .027, .003), rb, { pos: [x, H + .001, 0] }));
  g.rotation.y = 0; tray.g = g; reg('tray', "Bo'yash lotogi", g, { occ: [.07, .004] });
}
export function stainTray(color, wx, wz, amt = 1) {
  const p = tray.g.worldToLocal(V(wx, 0, wz)), c = tray.cv.getContext('2d'), x = (p.x / .211 + .5) * 512, y = (p.z / .126 + .5) * 336, col = new THREE.Color(color), rgb = `${(col.r ** .4545 * 255) | 0},${(col.g ** .4545 * 255) | 0},${(col.b ** .4545 * 255) | 0}`;
  for (let i = 0; i < 5; i++) { const r = (14 + Math.random() * 34) * Math.sqrt(amt), X = x + (Math.random() - .5) * 50, Y = y + (Math.random() - .5) * 34; const g = c.createRadialGradient(X, Y, r * .1, X, Y, r); g.addColorStop(0, `rgba(${rgb},${.55 * amt})`); g.addColorStop(.82, `rgba(${rgb},${.42 * amt})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.beginPath(); c.ellipse(X, Y, r, r * .8, Math.random() * 3, 0, 7); c.fill(); }
  tray.tex.needsUpdate = true;
}

// ---------------- Filtr qog'oz ----------------
export const paper = {};
function sheet(w, d, curl, seed) { const g = new THREE.PlaneGeometry(w, d, 16, 12).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / w * 2, z = p.getZ(i) / d * 2; p.setY(i, curl * (Math.max(0, x * z * (seed % 2 ? 1 : -1)) ** 2 * 1.2 + .15 * Math.sin(x * 2 + seed) * .3)); } g.computeVertexNormals(); return g; }
function buildPaper() {
  const st = new THREE.Group(); st.position.copy(POS.paper); const pm = M.paper(), r = T.rng(4);
  st.add(mesh(RB(.048, .0195, .028, .003), M.white(), { pos: [-.007, .0098, -.005], rot: [0, -.15, 0] }));
  for (let i = 0; i < 9; i++) st.add(mesh(sheet(.088, .062, .0008, i), pm, { pos: [(r() - .5) * .0016 - .022, .0205 + i * .0006, (r() - .5) * .003], rot: [0, -.15 + (r() - .5) * .025, 0], cast: i === 0 || i === 8 })); st.userData.id = 'paper'; st.userData.occ = [.024, .012]; world.add(st);
  const g = new THREE.Group(); g.position.copy(POS.paper).add(V(0, .0268, 0)); g.rotation.y = -.15; g.add(mesh(sheet(.088, .062, .0012, 1), pm));
  paper.mark = mesh(new THREE.CircleGeometry(.017, 40).rotateX(-Math.PI / 2), std(0xffffff, { transparent: true, opacity: 0, roughness: .9, depthWrite: false, alphaMap: T.canvasTex(128, 128, c => { const im = c.createImageData(128, 128), n = T.fbm(128, 9, 9, 4, 14); for (let i = 0; i < 16384; i++) { const q = Math.hypot((i % 128) / 64 - 1, ((i >> 7)) / 64 - 1), v = Math.max(0, Math.min(1, (.8 + n[i] * .35 - .2 - q) * 7)) * (.5 + q * .5); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v * 255; im.data[i * 4 + 3] = 255; } c.putImageData(im, 0, 0); }, { srgb: false }) }), { pos: [0, .0012, 0], cast: false }); paper.mark.userData.noGlow = true; g.add(paper.mark);
  reg('paper', "Filtr qog'oz", g, { base: st, heldQ: EQ(.18, 0, .10) });
}

// ---------------- Gugurt ----------------
export const match = {};
function buildMatch() {
  const g = new THREE.Group(); g.position.copy(POS.match); g.rotation.y = .25; const lab = std(0xffffff, { roughness: .8, map: T.canvasTex(256, 176, (c, w, h) => { c.fillStyle = '#b5352b'; c.fillRect(0, 0, w, h); c.strokeStyle = '#f0d9a8'; c.lineWidth = 6; c.strokeRect(12, 12, w - 24, h - 24); c.fillStyle = '#f6e7c4'; c.font = '800 52px Onest, sans-serif'; c.textAlign = 'center'; c.fillText('GUGURT', w / 2, 106); }, { hi: 2 }) });
  g.add(mesh(RB(.050, .013, .035, .0008, 1), M.card(), { pos: [0, .0066, 0] })); g.add(mesh(new THREE.PlaneGeometry(.0495, .0345).rotateX(-Math.PI / 2), lab, { pos: [0, .0133, 0], cast: false })); g.add(mesh(new THREE.PlaneGeometry(.049, .010), std(0x4a2c24, { roughness: 1 }), { pos: [0, .0066, .0177], cast: false })); world.add(g); g.userData.occ = [.018, .006]; match.box = g; decor.match = [g];
  const m = new THREE.Group(); m.add(mesh(new THREE.BoxGeometry(.0021, .043, .0021).translate(0, .0235, 0), wood())); const head = mesh(new THREE.SphereGeometry(.0021, 14, 10), std(0x7a2018, { roughness: .8 }), { pos: [0, .001, 0] }); head.scale.y = 1.5; m.add(head); m.visible = false; world.add(m); match.g = m; match.head = head;
}

// ---------------- Mikroskop ----------------
export const micro = {};
function buildMicro() {
  const g = new THREE.Group(); g.position.copy(POS.micro); g.rotation.y = MICRO_ROT; const W = M.enamel(), B = M.black(), C = M.chrome();
  // tagi
  g.add(mesh(loft([[.142, .196, .030, 0], [.146, .200, .031, .002], [.146, .200, .031, .020], [.138, .190, .030, .030], [.126, .176, .028, .034]], { capEnd: true }), W, { pos: [0, 0, .012] })); g.add(mesh(loft([[.136, .19, .03, -.0005], [.136, .19, .03, .003]], {}), M.rubber(), { pos: [0, 0, .012] }));
  // ustun (yon profil)
  const s = new THREE.Shape(); s.moveTo(-.082, .026); s.lineTo(-.028, .026); s.bezierCurveTo(-.030, .060, -.046, .085, -.046, .118); s.lineTo(-.046, .180); s.bezierCurveTo(-.046, .205, -.030, .212, -.004, .214); s.lineTo(.030, .216); s.quadraticCurveTo(.038, .217, .038, .224); s.lineTo(.036, .246); s.quadraticCurveTo(.034, .254, .026, .254); s.lineTo(-.040, .252); s.bezierCurveTo(-.078, .250, -.092, .225, -.093, .185); s.lineTo(-.094, .090); s.bezierCurveTo(-.094, .060, -.086, .045, -.082, .026);
  const arm = new THREE.ExtrudeGeometry(s, { depth: .040, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 5, curveSegments: 18 }); arm.translate(0, 0, -.020); arm.rotateY(-Math.PI / 2); arm.computeVertexNormals(); g.add(mesh(arm, W));
  // stolcha
  const sy = .128; micro.stageY = sy;
  g.add(mesh(RB(.150, .010, .118, .003), B, { pos: [0, sy - .005, .018] })); g.add(mesh(RB(.128, .0065, .086, .002), B, { pos: [0, sy - .013, .014] })); g.add(mesh(RB(.05, .03, .03, .004), W, { pos: [0, sy - .026, -.052] }));
  const hole = mesh(new THREE.CircleGeometry(.0105, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(5.2, 4.8, 4.0) }), { pos: [0, sy + .0003, .018], cast: false }); g.add(hole); micro.hole = hole;
  // preparat ushlagich
  const clip = M.steel(); g.add(mesh(RB(.088, .0032, .007, .001), clip, { pos: [-.004, sy + .0017, -.0025] })); g.add(mesh(RB(.006, .0034, .034, .001), clip, { pos: [-.0505, sy + .0018, .013] })); g.add(mesh(tube([[.040, .002, -.004], [.046, .0025, .008], [.046, .0025, .022], [.038, .0022, .030]], .0016, 30, 8), clip, { pos: [0, sy, 0] }));
  g.add(mesh(new THREE.CylinderGeometry(.0045, .0045, .055, 18), B, { pos: [.062, sy - .036, .032] })); for (const [r, y, h] of [[.0115, .050, .014], [.0085, .066, .013]]) g.add(mesh(new THREE.CylinderGeometry(r, r, h, 32), M.knurl(), { pos: [.062, sy - y, .032] }));
  // kondensor va yoritgich
  g.add(mesh(lathe([[0, 0, 0], [.021, 0], [.023, .004], [.023, .018], [.017, .024], [.013, .034], [0, .034, 0]], 48), B, { pos: [0, sy - .052, .018] })); g.add(mesh(new THREE.CylinderGeometry(.0245, .0245, .006, 40), M.knurl(), { pos: [0, sy - .046, .018] }));
  g.add(mesh(lathe([[.030, 0, 0], [.030, .008], [.024, .013], [.021, .0135]], 48), B, { pos: [0, .033, .018] })); const lens = mesh(new THREE.SphereGeometry(.0225, 32, 10, 0, 7, 0, .9), new THREE.MeshBasicMaterial({ color: new THREE.Color(6.5, 5.9, 4.9) }), { pos: [0, .0315, .018], cast: false }); g.add(lens); micro.light = lens;
  // fokus vintlari
  for (const sx of [-1, 1]) { g.add(mesh(new THREE.CylinderGeometry(.0215, .0215, .016, 48).rotateZ(Math.PI / 2), M.knurl(), { pos: [sx * .038, .062, -.052] })); g.add(mesh(lathe([[0, 0, 0], [.0195, 0], [.0195, .0015], [.0125, .002]], 40).rotateZ(-sx * Math.PI / 2), B, { pos: [sx * .046, .062, -.052] })); g.add(mesh(new THREE.CylinderGeometry(.0125, .0125, .015, 40).rotateZ(Math.PI / 2), M.knurl(), { pos: [sx * .053, .062, -.052] })); g.add(mesh(new THREE.CylinderGeometry(.0112, .0112, .001, 40).rotateZ(Math.PI / 2), C, { pos: [sx * .0608, .062, -.052] })); }
  // revolver va obyektivlar
  const nose = new THREE.Group(), tl = .30; nose.position.set(0, .2135, .018 - Math.sin(tl) * .0); g.add(mesh(new THREE.CylinderGeometry(.030, .031, .010, 48), W, { pos: [0, .2105, .012] }));
  const piv = new THREE.Group(); piv.position.set(0, .199, .0035); piv.rotation.x = -tl; g.add(piv); piv.add(nose); nose.position.set(0, 0, 0);
  nose.add(mesh(lathe([[0, -.007, 0], [.014, -.0072], [.027, -.001, .004], [.0295, .005, .002], [.0295, .010], [.026, .012]], 48), C)); nose.add(mesh(new THREE.CylinderGeometry(.0305, .0305, .0045, 60), M.knurl(), { pos: [0, .0075, 0] }));
  const defs = [['10', 0xe0b92b, .030], ['40', 0x3b82c4, .038], ['100', 0xe9e9e6, .0415], ['4', 0xb8322c, .024]]; micro.nose = nose; micro.objs = {};
  defs.forEach(([k, c, len], i) => {
    const a = i * Math.PI / 2, o = new THREE.Group(), h = new THREE.Group(); h.rotation.y = a; nose.add(h); h.add(o); o.position.set(0, -.003, .0162); o.rotation.x = tl; const e = len;
    o.add(mesh(lathe([[.0085, 0, 0], [.0088, -.002], [.0088, -e * .42], [.0078, -e * .44], [.0078, -e * .52], [.0088, -e * .54], [.0086, -e * .74], [.0052, -e * .93], [.0042, -e], [0, -e, 0]].reverse(), 40), C)); o.add(mesh(new THREE.CylinderGeometry(.0089, .0089, .0022, 40), std(c, { roughness: .4 }), { pos: [0, -e * .60, 0] })); o.add(mesh(new THREE.CylinderGeometry(.0089, .0089, .0008, 40), std(0x111111), { pos: [0, -e * .68, 0] }));
    const t = wrap(T.canvasTex(256, 64, (cx, w, h) => { cx.fillStyle = '#d9dbdc'; cx.fillRect(0, 0, w, h); cx.fillStyle = '#15181b'; cx.font = '700 34px Onest, sans-serif'; cx.textAlign = 'center'; cx.fillText({ 10: '10× / 0.25', 40: '40× / 0.65', 100: '100× / 1.25 oil', 4: '4× / 0.10' }[k], w / 2, 44); }, { hi: 2 }), .00885, .0075, -e * .22, 2.6); o.add(t); micro.objs[k] = a;
  });
  // binokulyar bosh
  g.add(mesh(new THREE.CylinderGeometry(.0265, .0285, .012, 48), W, { pos: [0, .2595, .012] })); g.add(mesh(new THREE.CylinderGeometry(.0272, .0272, .003, 48), C, { pos: [0, .2645, .012] }));
  const head = new THREE.Group(); head.position.set(0, .287, .010); g.add(head); const ti = .95; // okulyarlar talabaga qaragan
  const hs = new THREE.Shape(); hs.moveTo(-.026, -.022); hs.lineTo(.026, -.022); hs.quadraticCurveTo(.034, -.018, .037, -.006); hs.lineTo(.030, .022); hs.quadraticCurveTo(.022, .030, .008, .028); hs.lineTo(-.018, .022); hs.quadraticCurveTo(-.032, .014, -.032, -.004); hs.quadraticCurveTo(-.032, -.018, -.026, -.022);
  const hg = new THREE.ExtrudeGeometry(hs, { depth: .050, bevelEnabled: true, bevelSize: .007, bevelThickness: .008, bevelSegments: 6, curveSegments: 14 }); hg.translate(0, 0, -.025); hg.rotateY(-Math.PI / 2); hg.computeVertexNormals(); head.add(mesh(hg, W)); head.scale.setScalar(.92);
  for (const sx of [-1, 1]) { const e = new THREE.Group(); e.position.set(sx * .030, .004, .026); e.rotation.x = ti; head.add(e); e.add(mesh(lathe([[.0205, -.012, 0], [.0212, .004, .004], [.0185, .010, .003], [.0135, .012], [.0135, .034], [.0150, .035], [.0150, .042], [.0138, .043]], 48), W)); e.add(mesh(lathe([[.0135, .036, 0], [.0162, .0365], [.0162, .056], [.0148, .061, .003], [.0150, .0665, .002], [.0118, .0675], [.0095, .0655, 0]], 48), B)); const l = mesh(new THREE.SphereGeometry(.020, 24, 8, 0, 7, 0, .5).translate(0, -.0142 + .062, 0), phys(0x1a2430, { roughness: .02, clearcoat: 1, metalness: .4, iridescence: .6 })); e.add(l); }
  // tamg'a
  const plate = mesh(new THREE.PlaneGeometry(.046, .012), std(0xffffff, { roughness: .35, metalness: .3, map: T.canvasTex(368, 96, (c, w, h) => { c.fillStyle = '#ccd0d1'; c.fillRect(0, 0, w, h); c.fillStyle = '#1b4c78'; c.font = '800 50px Onest, sans-serif'; c.textAlign = 'center'; c.fillText('MikroLab', w / 2, 66); }, { hi: 2 }) }), { pos: [0, .0165, .1125], cast: false }); g.add(plate);
  // immersion yog' tushganda slayd ustida bo'sh joy bo'lishi uchun revolver buriladi
  micro.g = g; micro.setObj = k => { micro.target = -micro.objs[k]; }; nose.rotation.y = -micro.objs['10'] + Math.PI / 4; micro.target = nose.rotation.y;
  g.scale.setScalar(.94); g.updateMatrixWorld(true); g.userData.occ = [.075, .045]; reg('micro', 'Mikroskop', g, { occ: [.078, .04] });
}
export const stagePos = () => micro.g.localToWorld(V(-SL.cx / .94, micro.stageY + .0012, .018));
export const stageQ = () => EQ(0, MICRO_ROT, 0);

// ---------------- Bezak: Petri kosachalari, taymer, dezinfeksiya stakani ----------------
export const timer = {};
function buildDecor() {
  const pg = new THREE.Group(); pg.position.copy(POS.petri); const gl = glass({ opacity: .05, edge: [2.2, .5, 1.1], side: THREE.FrontSide });
  const agar = seed => T.canvasTex(512, 512, (c, w) => { c.fillStyle = '#c9a24f'; c.fillRect(0, 0, w, w); const r = T.rng(seed); for (let i = 0; i < 80; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 220, x = w / 2 + Math.cos(a) * d, y = w / 2 + Math.sin(a) * d, q = 5 + r() * 9; const g = c.createRadialGradient(x - q * .3, y - q * .3, 0, x, y, q); g.addColorStop(0, '#fff6d8'); g.addColorStop(.7, seed % 2 ? '#ecd38c' : '#e9e4d2'); g.addColorStop(1, 'rgba(120,85,30,.5)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); } });
  for (let i = 0; i < 3; i++) { const d = new THREE.Group(), R = .046; d.add(mesh(lathe([[0, .001, 0], [R - .002, .001], [R - .002, .014]], 72), gl)); d.add(mesh(lathe([[R, .003, 0], [R, .0165], [0, .0168, 0]], 72), gl)); d.add(mesh(new THREE.CylinderGeometry(R - .003, R - .003, .0055, 60), phys(0xffffff, { map: agar(i + 1), roughness: .18, clearcoat: .5 }), { pos: [0, .0045, 0], cast: true })); d.position.set(i * .002 - .002, i * .0172, i * .003); d.rotation.y = i; pg.add(d); } pg.userData.occ = [.046, .025]; world.add(pg); decor.petri = [pg];
  // raqamli taymer: laboratoriya vaqtini ko'rsatadi
  const tg = new THREE.Group(); tg.position.copy(POS.timer); tg.rotation.y = -.45; tg.add(mesh(RB(.062, .046, .016, .006, 5), phys(0xd5d8d8, { roughness: .4, clearcoat: .3 }), { pos: [0, .0245, 0], rot: [-.28, 0, 0] })); timer.cv = document.createElement('canvas'); timer.cv.width = 256; timer.cv.height = 112; timer.tex = new THREE.CanvasTexture(timer.cv); timer.tex.colorSpace = THREE.SRGBColorSpace; const f = new THREE.Group(); f.position.set(0, .0245, 0); f.rotation.x = -.28; f.add(mesh(new THREE.PlaneGeometry(.050, .0215), std(0xffffff, { map: timer.tex, roughness: .15 }), { pos: [0, .0075, .00825], cast: false })); for (const [x, c] of [[-.016, 0x2f8f63], [0, 0x3a4650], [.016, 0xb23b33]]) f.add(mesh(new THREE.CylinderGeometry(.0052, .0055, .003, 24).rotateX(Math.PI / 2), std(c, { roughness: .5 }), { pos: [x, -.0125, .0088] })); tg.add(f); tg.userData.occ = [.022, .02]; world.add(tg); decor.timer = [tg]; drawTimer(0);
}
export function drawTimer(s) { if (timer.s === (s | 0)) return; timer.s = s | 0; const c = timer.cv.getContext('2d'); c.fillStyle = '#aebcae'; c.fillRect(0, 0, 256, 112); c.fillStyle = 'rgba(20,30,24,.07)'; c.font = '700 84px "Courier New", monospace'; c.textAlign = 'center'; c.fillText('88:88', 128, 84); c.fillStyle = '#18211c'; c.fillText(String(Math.floor(s / 60) % 100).padStart(2, '0') + ':' + String((s | 0) % 60).padStart(2, '0'), 128, 84); timer.tex.needsUpdate = true; }

// ---------------- Rangli shishadan tushgan kaustika ----------------
let cTex, cList = [];
function caustics() {
  cList.forEach(q => { world.remove(q); mirrorHide.splice(mirrorHide.indexOf(q), 1); }); cList = [];
  const tex = cTex ||= T.canvasTex(128, 128, c => { const im = c.createImageData(128, 128); for (let i = 0; i < 16384; i++) { const x = (i % 128) / 64 - 1, y = (i >> 7) / 128, w = .55 - y * .12, e = Math.max(0, 1 - Math.abs(x) / w), core = Math.exp(-(x * x) / (.012 + (1 - y) ** 2 * .05)); const v = Math.min(1, (smooth(e) * .5 + core * .75) * Math.min(1, y * 9) * Math.pow(1 - y, .7)); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = v * 255; } c.putImageData(im, 0, 0); }, { srgb: false });
  const add = (p, color, k, R, H) => { const L = H / SUN_VIS.y * Math.hypot(SUN_VIS.x, SUN_VIS.z), g = new THREE.PlaneGeometry(R * 3.4, L * 1.15).rotateX(-Math.PI / 2).translate(0, 0, L * .575 - R * .2); const col = new THREE.Color(color); const l = Math.max(col.r, col.g, col.b); col.multiplyScalar(.75 / l); const m = new THREE.MeshBasicMaterial({ map: tex, color: col, transparent: true, opacity: k, blending: THREE.AdditiveBlending, depthWrite: false }); const q = new THREE.Mesh(g, m); q.position.set(p.x, .0006, p.z); q.rotation.y = Math.atan2(-SUN_VIS.x, -SUN_VIS.z); q.renderOrder = -3; world.add(q); mirrorHide.push(q); cList.push(q); };
  world.children.slice().forEach(o => { const c = o.userData.caustic; if (c && o.visible) add(o.position, ...c); }); if (lamp.it.obj.visible) add(POS.lamp, 0xeaf2ff, .55, .036, .05);
}

function bottles(list) {
  for (const k in droppers) if (k !== 'oil') { const it = droppers[k]; world.remove(it.obj, it.base); delete items[it.id]; delete droppers[k]; }
  list.forEach((k, i) => buildBottle(k, V(-.185 + (i + (5 - list.length) / 2) * .076, 0, -.17), LB[k], k === 'lug' || k === 'h2o2', { level: .74 + (i * 37 % 10) / 60, teat: ['nacl', 'alc', 'h2so4', 'h2o2'].includes(k) ? 0x8f3a22 : 0 }));
}
// ---------------- Pinset va silliq oyna ----------------
export const pinset = {};
function buildPinset(p) {
  const j = new THREE.Group(); j.position.copy(p); j.add(mesh(lathe([[0, .002, 0], [.017, .002], [.017, .004, .002], [.017, .078], [.0185, .080], [.0195, .078], [.0195, .003, .003], [.017, 0], [0, 0, 0]], 56), glass({ opacity: .05, edge: [2, .5, 1.1] }))); j.userData.occ = [.02, .03]; world.add(j);
  const g = new THREE.Group(), st = M.steel(), arm = s => { const a = new THREE.Group(), pts = [[.0003, .0004, .0022], [.0010, .02, .0034], [.0026, .05, .0058], [.0040, .085, .0078], [.0036, .12, .0070], [.0012, .146, .0056], [.0004, .152, .0050]], P = [], I = [], t = .0011; pts.forEach(([x, y, w]) => { for (const [dx, dz] of [[0, -w / 2], [t, -w / 2], [t, w / 2], [0, w / 2]]) P.push((x + dx) * s, y, dz); }); for (let k = 0; k < pts.length - 1; k++) for (let q = 0; q < 4; q++) { const a0 = k * 4 + q, b0 = k * 4 + (q + 1) % 4; if (s > 0) I.push(a0, a0 + 4, b0, b0, a0 + 4, b0 + 4); else I.push(a0, b0, a0 + 4, b0, b0 + 4, a0 + 4); } let bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 0 ? P[i] * 60 : i % 3 === 1 ? P[i] * 20 : 0).filter((_, i) => i % 3 < 2), 2)); bg.setIndex(I); bg = bg.toNonIndexed(); bg.computeVertexNormals(); const m = st.clone(); m.side = THREE.DoubleSide; a.add(mesh(bg, m)); g.add(a); return a; };
  pinset.arms = [arm(1), arm(-1)]; g.add(mesh(RB(.0036, .010, .0056, .001), st, { pos: [0, .149, 0] })); pinset.disk = new THREE.Group(); g.add(pinset.disk); pinset.disk.visible = false; pinset.arms.forEach(a => { a.children[0].geometry.translate(0, -.15, 0); const h = new THREE.Group(); h.position.y = .15; h.add(a.children[0]); a.add(h); }); pinset.squeeze = k => pinset.arms.forEach((a, i) => { a.children[0].rotation.z = (i ? -1 : 1) * .022 * (1 - k); }); pinset.squeeze(0);
  g.position.copy(p).add(V(.009, .0045, .004)); g.quaternion.copy(dirQ(-.10, 1, -.05)); pinset.it = reg('pinset', 'Pinset', g, { base: j, heldQ: EQ(.62, 0, -.72), lift: .12, grip: { at: V(0, .092, 0), axis: V(0, 1, 0), pose: 'pen', homeDir: V(.5, .7, .5) }, snd: 'tweez' }); pinset.jar = j;
}
export const spreader = {};
function buildSpreader() { const g = slideMesh([' ', ' ']); g.userData.fr.visible = false; g.position.set(.330, .0011, .238); g.rotation.y = -.22; spreader.g = g; const hit = new THREE.Mesh(new THREE.BoxGeometry(.08, .012, .036)); hit.position.y = .005; hit.visible = false; hit.userData.hit = true; g.add(hit); reg('spreader', 'Silliq oyna', g, { heldQ: EQ(0, 0, .5), grip: { at: V(.030, .0006, 0), pose: 'slide' }, snd: 'glass' }); }
// Tanlangan ishga mos stol: flakonlar, qo'shimcha jihozlar, keraksizlarini olib qo'yish
// ---------------- 5–11-ishlar: Petri kosachasi, termostat, disklar ----------------
export const plate = {}, incub = {};
export const PLATE_HOME = V(.025, 0, .135), INC_POS = V(-.235, 0, -.355);
function buildPlate() {
  const g = new THREE.Group(); g.position.copy(PLATE_HOME); const gl = glass({ opacity: .05, edge: [2.1, .5, 1.1], side: THREE.FrontSide }), R0 = .046;
  const dish = new THREE.Group(); dish.add(mesh(lathe([[0, .0012, 0], [R0 - .003, .0012], [R0 - .0025, .0038, .002], [R0 - .0025, .0152, .004]], 80), gl));
  plate.cv = document.createElement('canvas'); plate.cv.width = plate.cv.height = 1024; plate.tex = new THREE.CanvasTexture(plate.cv); plate.tex.colorSpace = THREE.SRGBColorSpace; plate.tex.anisotropy = 8;
  const agar = mesh(new THREE.CylinderGeometry(R0 - .0035, R0 - .0035, .0062, 72), phys(0xffffff, { map: plate.tex, roughness: .16, clearcoat: .55, clearcoatRoughness: .2 }), { pos: [0, .0043, 0] }); dish.add(agar); plate.agar = agar;
  const lid = new THREE.Group(); lid.add(mesh(lathe([[R0, .0032, 0], [R0, .0168, .002], [R0 - .0028, .0172, .002], [0, .0172, 0]], 80), gl)); dish.add(lid); plate.lid = lid; plate.dish = dish; g.add(dish);
  g.userData.occ = [.047, .006]; reg('plate', 'Petri kosachasi', g, { occ: [.047, .006], lift: .05, snd: 'dish', grip: { at: V(0, .010, 0), axis: V(0, 1, 0), pose: 'dish', homeDir: V(.3, .8, .5) } }); plate.g = g;
}
export function drawPlateTex(fn) { const c = plate.cv.getContext('2d'); c.clearRect(0, 0, 1024, 1024); fn(c, 1024); plate.tex.needsUpdate = true; }
function buildIncub() {
  const g = new THREE.Group(); g.position.copy(INC_POS); g.rotation.y = .12; const W = .20, H = .175, D = .17, en = M.enamel(), st = M.steel();
  g.add(mesh(RB(W, H, D, .006, 4), en, { pos: [0, H / 2, 0] }));
  const door = new THREE.Group(); door.position.set(-W / 2 + .004, H / 2, D / 2 - .002); const dr = mesh(RB(W - .012, H - .014, .008, .004, 3), en, { pos: [(W - .012) / 2, 0, 0] }); door.add(dr);
  door.add(mesh(new THREE.PlaneGeometry(W * .52, H * .46), glass({ opacity: .10, edge: [2, .5, 1.2] }), { pos: [(W - .012) / 2, .012, .005], cast: false }));
  door.add(mesh(new THREE.CapsuleGeometry(.0042, .036, 4, 12), st, { pos: [W - .028, -.004, .009] })); g.add(door); incub.door = door;
  const disp = mesh(new THREE.PlaneGeometry(.05, .016), std(0xffffff, { emissive: 0xff8c3a, emissiveIntensity: .8, roughness: .3, map: T.canvasTex(256, 80, (c, w, h) => { c.fillStyle = '#140d08'; c.fillRect(0, 0, w, h); c.fillStyle = '#ff9a46'; c.font = '700 48px "Courier New", monospace'; c.textAlign = 'center'; c.fillText('37.0', w / 2, 58); }, { hi: 2 }) }), { pos: [-.034, H - .022, D / 2 + .007], cast: false }); g.add(disp); incub.disp = disp;
  g.add(mesh(new THREE.PlaneGeometry(.07, .012), std(0xffffff, { roughness: .4, map: T.canvasTex(320, 56, (c, w, h) => { c.fillStyle = '#cfd4d6'; c.fillRect(0, 0, w, h); c.fillStyle = '#1b4c78'; c.font = '700 34px Onest, sans-serif'; c.textAlign = 'center'; c.fillText('TERMOSTAT TS-80', w / 2, 40); }, { hi: 2 }) }), { pos: [.04, H - .022, D / 2 + .007], cast: false }));
  g.userData.occ = [.10, .02]; reg('incub', 'Termostat (37 °C)', g, { occ: [.10, .02] }); incub.g = g;
}
export const INC_SLOT = () => incub.g.localToWorld(V(.0, .055, .01));
function buildSlant(p) {
  const g = new THREE.Group(); g.position.copy(p); g.rotation.y = -.2; const R0 = .0092, L = .148;
  const pts = []; for (let k = 0; k <= 8; k++) { const a = k / 8 * Math.PI / 2; pts.push([Math.sin(a) * R0, R0 - Math.cos(a) * R0, 0]); } pts.push([R0, L - .004, 0], [R0 + .0009, L - .0006, 0], [R0 - .0003, L, 0]);
  g.add(mesh(lathe(pts, 40), glass({ opacity: .045, edge: [1.8, .55, 1.1] })));
  const A = new THREE.SphereGeometry(R0 - .0011, 30, 20), ap = A.attributes.position, top = z => .060 - z / R0 * .028;
  for (let k = 0; k < ap.count; k++) { let y = ap.getY(k), x = ap.getX(k), z = ap.getZ(k); if (y > 0) { const sgm = Math.min(1, y / R0 * 3), l = Math.hypot(x, z), m = y / R0 > .34 ? Math.cos(Math.asin(y / R0)) / Math.cos(Math.asin(.34)) : 1, kx = l ? (R0 - .0011) * m / l : 0; x *= kx; z *= kx; y = R0 + (top(z) - R0) * sgm; } else y += R0; ap.setXYZ(k, x, y, z); }
  A.computeVertexNormals(); g.add(mesh(A, liquid(0xc99a45, .8, { edge: .15, glow: .16, tint: [.9, .85, .7] })));
  g.add(mesh(noisy(lathe([[0, -.020, 0], [.0062, -.019, .003], [.0078, -.008], [.0078, 0], [.0094, .002, .003], [.0112, .008, .006], [.0108, .016, .006], [.0062, .0205, .004], [0, .0215, 0]], 44), .00038, 420, 3), M.cotton(), { pos: [0, L, 0] }));
  g.add(wrap(T.handLabel(`Qiyshiq GPA`, 256, 190), R0 + .0003, .026, .110, 2.15));
  const st = new THREE.Group(); st.position.copy(p); st.add(mesh(lathe([[0, 0, 0], [.021, 0], [.021, .004], [.013, .006], [.013, .030], [.0115, .030]], 40), wood())); world.add(st); st.userData.occ = [.02, .006];
  g.position.y = .006; reg('slant', 'Qiyshiq GPA probirkasi', g, { base: st, occ: [.012, .05], snd: 'tube' });
}
function buildBox(id, name, p, lab, col, fill) {
  const g = new THREE.Group(); g.position.copy(p); g.rotation.y = .18;
  g.add(mesh(RB(.044, .019, .030, .0016, 2), phys(col, { roughness: .4, clearcoat: .3 }), { pos: [0, .0095, 0] }));
  g.add(mesh(new THREE.PlaneGeometry(.040, .026).rotateX(-Math.PI / 2), std(0xffffff, { roughness: .7, map: T.canvasTex(320, 200, (c, w, h) => { c.fillStyle = '#f4f2ec'; c.fillRect(0, 0, w, h); c.fillStyle = col === 0xc9b6e6 ? '#5b3e8c' : '#20506e'; c.font = '700 30px Onest, sans-serif'; c.textAlign = 'center'; lab.split('|').forEach((t, i) => c.fillText(t, w / 2, 70 + i * 40, w * .9)); }, { hi: 2 }) }), { pos: [0, .0192, 0], cast: false }));
  if (fill) { const d = new THREE.Group(); for (let i = 0; i < 4; i++) d.add(mesh(new THREE.CylinderGeometry(.0030, .0030, .0004, 24), std(fill, { roughness: .85 }), { pos: [(i % 2 - .5) * .009, .0196 + i * .0005, ((i >> 1) - .5) * .008] })); g.add(d); }
  world.add(g); g.userData.occ = [.021, .006]; reg(id, name, g, { occ: [.021, .006] });
}
function buildSaliva(p) {
  const g = new THREE.Group(); g.position.copy(p); const R0 = .011, H = .052;
  g.add(mesh(lathe([[0, .0012, 0], [R0 - .003, .0012], [R0, .004, .003], [R0, H, .004], [R0 - .0016, H + .002, .001], [0, H + .002, 0]], 48), glass({ opacity: .05, edge: [2, .5, 1.1] })));
  g.add(mesh(lathe([[0, .003, 0], [R0 - .0018, .003], [R0 - .0016, H * .55, 0], [0, H * .55, 0]], 40), liquid(0xe8efe6, .22, { edge: .3, glow: .04 })));
  g.add(wrap(T.handLabel(`So'lak`, 200, 150), R0 + .0003, .018, .024, 2.2)); world.add(g); g.userData.occ = [.012, .02]; reg('saliva', `So'lak namunasi`, g, { occ: [.012, .02] });
}
// 7-ish: oksidaza disklari flakoni, ish daftari va oynachadagi disk o'rinlari
export const oxd = {};
function buildBiochem() {
  const v = new THREE.Group(); v.position.set(.252, 0, .105); const R0 = .011;
  v.add(mesh(lathe([[0, .0012, 0], [R0 - .003, .0012], [R0, .004, .003], [R0, .030, .004], [R0 - .0014, .0325, .001], [0, .0325, 0]], 48), glass({ opacity: .06, edge: [2, .5, 1.1] })));
  for (let i = 0; i < 5; i++) v.add(mesh(new THREE.CylinderGeometry(.0032, .0032, .0005, 24), std(0xfbfbf6, { roughness: .85 }), { pos: [(i % 2 - .5) * .003, .003 + i * .0008, ((i >> 1) - .5) * .003], rot: [0, i, .02 * i] }));
  v.add(mesh(lathe([[0, .0325, 0], [R0 - .0012, .0328], [R0 - .001, .040], [0, .040, 0]], 32), phys(0x2f6f8f, { roughness: .45 })));
  v.add(wrap(T.handLabel(`Oksidaza`, 220, 150), R0 + .0003, .013, .014, 2.2)); world.add(v); v.userData.occ = [.012, .014]; reg('oxvial', `Oksidaza disklari (fenilendiamin)`, v, { occ: [.012, .014] });
  const n = new THREE.Group(); n.position.set(.145, 0, .255); n.rotation.y = -.18;
  n.add(mesh(RB(.105, .006, .075, .002, 2), M.card(), { pos: [0, .003, 0] }));
  n.add(mesh(new THREE.PlaneGeometry(.10, .07).rotateX(-Math.PI / 2), std(0xffffff, { roughness: .9, map: T.canvasTex(420, 300, (c, w, h) => { c.fillStyle = '#fbfaf5'; c.fillRect(0, 0, w, h); c.strokeStyle = '#b8c6d2'; c.lineWidth = 2; for (let i = 1; i < 8; i++) { c.beginPath(); c.moveTo(18, 40 + i * 30); c.lineTo(w - 18, 40 + i * 30); c.stroke(); } c.fillStyle = '#20506e'; c.font = '700 26px Onest, sans-serif'; c.fillText('ISH DAFTARI', 20, 30); }, { hi: 2 }) }), { pos: [0, .0062, 0], cast: false }));
  n.add(mesh(new THREE.CapsuleGeometry(.0028, .07, 4, 10).rotateZ(Math.PI / 2), M.black(), { pos: [.005, .0095, .026] }));
  world.add(n); n.userData.occ = [.05, .004]; reg('notebook', `Ish daftari`, n, { occ: [.05, .004] });
  oxd.disks = [0, 1].map(i => { const m = mesh(new THREE.CylinderGeometry(.0032, .0032, .0005, 26), std(0xfbfbf6, { roughness: .85 }), { pos: [SL.cx - .012 + i * .024, SL.H + .0004, 0] }); m.visible = false; m.userData.noGlow = true; slide.g.add(m); return m; });
}
export const decor = {};
const extras = {};
function dispose(id) { const it = items[id]; if (!it) return; for (const o of [it.obj, it.base]) if (o) { world.remove(o); o.traverse(m => { if (m.isMesh) m.geometry.dispose(); }); } delete items[id]; delete extras[id]; }
// Tanlangan ishga mos stol: kerakli flakonlar va jihozlar qo'yiladi, keraksizlari olib qo'yiladi
export function setBench(o) {
  for (const id in extras) dispose(id);
  P2.clearSero();
  bottles(o.bottles || ['nacl', 'cv', 'lug', 'alc', 'fuk']);
  if (o.pinset) { buildPinset(V(o.pinset[0], 0, o.pinset[1])); extras.pinset = 1; }
  if (o.spreader) { buildSpreader(); extras.spreader = 1; }
  if (o.plate) { buildPlate(); extras.plate = 1; }
  if (o.plate || o.incub) { buildIncub(); extras.incub = 1; }
  if (o.pipette) { P2.buildPipette(); P2.buildDez(); extras.pipbox = 1; extras.pipette = 1; extras.dezjar = 1; }
  if (o.dil) { P2.buildDil(); for (const id of ['dil0', 'dil1', 'dil2', 'dil3', 'dil4', 'dil5', 'phage', 'ecoli', 'soft']) extras[id] = 1; }
  if (o.vidal) { P2.buildVidal(); for (const id of ['vrow0', 'vrow1', 'vrow2', 'serum', 'dg_ty', 'dg_pa', 'dg_pb']) extras[id] = 1; }
  if (o.ascoli) { P2.buildAscoli(); for (const id of ['ptube0', 'ptube1', 'pser', 'pext']) extras[id] = 1; }
  if (o.slant) { buildSlant(V(-.33, 0, .12)); extras.slant = 1; }
  if (o.discs === 'hexa') { buildBox('abxbox', 'Hexa disklar qutichasi', V(.252, 0, .105), 'HEXA|disk', 0xc9b6e6, 0xc9b6e6); extras.abxbox = 1; }
  if (o.biochem) { buildBiochem(); extras.oxvial = 1; extras.notebook = 1; }
  if (o.discs === 'paper') { buildBox('discbox', 'Steril qog\'oz disklar', V(.252, 0, .105), 'STERIL|DISKLAR', 0xdfe3e6, 0xfbfbf6); extras.discbox = 1; buildSaliva(V(.150, 0, .232)); extras.saliva = 1; }
  if (o.slideText) { const t = slideMesh(o.slideText).userData.fr.material.map; slide.g.userData.fr.material.map = t; slide.g.userData.fr.material.needsUpdate = true; }
  const hide = new Set(o.hide || []);
  for (const id of ['slidebox', 'wash', 'paper', 'tray', 'micro', 'loop', 'b_oil', 'match', 'lamp']) { const it = items[id]; if (!it) continue; const v = !hide.has(id); it.obj.visible = v; if (it.base) it.base.visible = v; }
  decor.rest[0].visible = !hide.has('loop');
  decor.match[0].visible = !hide.has('match');
  o.build?.(); caustics();
}
export { reg, wrap };

export function buildProps() {
  buildLamp(); buildRack(); buildLoop(); buildSlides(); buildMatch();
  bottles(['nacl', 'cv', 'lug', 'alc', 'fuk']);
  buildBottle('oil', POS.oil, lab("IMMERSION|YOG'", 'n = 1,515', '#2c7a55', '15 ml', 'M-01'), true, { s: .74, level: .7 });
  buildWash(); buildTray(); buildPaper(); buildMicro(); buildDecor(); caustics();
  // blink halqasi
  world.traverse(o => { if (o.isMesh) o.frustumCulled = true; });
}
