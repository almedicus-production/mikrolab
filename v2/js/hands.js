// Nitril qo'lqopli qo'llar. Asos: WebXR "generic-hand" (MIT) skeletli modeli; panja holatlari kodda beriladi.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { M } from './materials.js';
import { V, EQ, mesh, clamp } from './geo.js';
import { scene } from './engine.js';

const F = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'], J = ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal'];
// [bukilish p, i, d, yoyilish] — har barmoq uchun; thumb: [mcp-bukish, mcp-yon, prox, dist]
export const POSES = {
  open:  { f: [[.25, .3, .2, .05], [.25, .3, .2, 0], [.3, .35, .2, -.03], [.35, .4, .25, -.1]], t: [.1, .0, .1, .1] },
  // uchi bilan ushlash (gugurt, qalpoqcha, qog'oz); a — asbob o'qi, n — barmoqlar siqish chizig'i (qo'l koordinatalarida)
  pinch: { f: [[.526, 1.181, .441, .03], [.796, 1.169, .533, 0], [1.28, 1.25, .7, -.01], [1.38, 1.3, .8, -.05]], t: [.311, 1.075, -.225, .169], a: [-.45, .1, -.9] },
  // qovuzloq dastasi — ruchka kabi, dasta bosh va ko'rsatkich barmoq orasidan chiqadi
  pen:   { f: [[.606, 1.06, .463, .03], [.526, 1.445, .672, 0], [1.28, 1.25, .7, -.01], [1.38, 1.3, .8, -.05]], t: [.5, .926, -.119, -.012], a: [-.12, .58, -.80] },
  // probirka, tomizgich
  tube:  { f: [[.629, .9, .489, .03], [.497, 1.306, .625, 0], [1.28, 1.25, .7, -.01], [1.38, 1.3, .8, -.05]], t: [.5, .778, .022, .172], a: [-.08, .42, -.90] },
  // oynachaning ikki uzun qirrasidan ushlash
  wide:  { f: [[.665, .609, .358, .03], [.537, .975, .542, 0], [1.28, 1.25, .7, -.01], [1.38, 1.3, .8, -.05]], t: [.55, .462, .2, .134], n: 1 },
  // flakonni kaft bilan ushlash
  grip:  { f: [[.42, .62, .42, .06], [.46, .66, .44, .02], [.52, .70, .46, -.02], [.60, .74, .48, -.08]], t: [.10, .95, -.10, .20], c: [-.026, -.040, .004], a: [0, .1, -1] },
};
let src = null;
export async function loadHands() {
  const g = await new GLTFLoader().loadAsync(new URL('../assets/hand-right.glb', import.meta.url).href);
  src = g.scene; return true;
}
export class Hand {
  constructor(side = 'right') {
    this.root = new THREE.Group(); this.flip = new THREE.Group(); this.root.add(this.flip); this.side = side; scene.add(this.root);
    const inst = src; let sm; const clone = inst.clone(true); clone.traverse(o => { if (o.isSkinnedMesh) sm = o; }); // skeletni qayta bog'lash
    const bones = {}; clone.traverse(o => { if (o.isBone || /finger|thumb|wrist/.test(o.name)) bones[o.name] = o; });
    const old = sm.skeleton, nb = old.bones.map(b => bones[b.name]);
    this.flip.add(clone); clone.updateMatrixWorld(true);
    // tekis ro'yxatdan bo'g'imlar ierarxiyasini tiklash
    const chain = (a, b) => bones[a].attach(bones[b]);
    chain('wrist', 'thumb-metacarpal'); chain('thumb-metacarpal', 'thumb-phalanx-proximal'); chain('thumb-phalanx-proximal', 'thumb-phalanx-distal'); chain('thumb-phalanx-distal', 'thumb-tip');
    for (const f of F) { chain('wrist', f + '-metacarpal'); chain(f + '-metacarpal', f + '-phalanx-proximal'); chain(f + '-phalanx-proximal', f + '-phalanx-intermediate'); chain(f + '-phalanx-intermediate', f + '-phalanx-distal'); chain(f + '-phalanx-distal', f + '-tip'); }
    clone.updateMatrixWorld(true); this.bones = bones; this.rest = {}; for (const k in bones) this.rest[k] = { q: bones[k].quaternion.clone(), wq: bones[k].getWorldQuaternion(new THREE.Quaternion()) };
    // dam olish holatidagi yo'nalishlar bo'yicha bukilish o'qlari
    const wp = n => bones[n].getWorldPosition(V()); this.ax = {};
    const palm = V(-1, 0, 0);
    for (const f of F) { const d = wp(f + '-tip').sub(wp(f + '-phalanx-proximal')).normalize(); this.ax[f] = [d.clone().cross(palm).normalize(), palm]; }
    { const d = wp('thumb-tip').sub(wp('thumb-metacarpal')).normalize(); const to = wp('index-finger-phalanx-intermediate').add(V(-.03, 0, 0)).sub(wp('thumb-metacarpal')).normalize(); this.ax.thumb = [d.clone().cross(to).normalize(), V(0, 1, 0)]; }
    sm.skeleton = new THREE.Skeleton(nb, old.boneInverses); sm.bind(sm.skeleton, sm.bindMatrix); sm.frustumCulled = false; sm.castShadow = sm.receiveShadow = true;
    // silliq normal va qo'lqop materiali
    sm.material = M.glove().clone(); const uv = sm.geometry.attributes.uv; this.mesh = sm; sm.material.normalMap = sm.material.normalMap.clone(); sm.material.normalMap.repeat.set(3, 3); sm.material.normalMap.needsUpdate = true;
    // manjet va xalat yengi
    const w = wp('wrist'), cuff = new THREE.Group(); cuff.position.copy(w).add(V(-.0045, 0, .001)); this.flip.add(cuff);
    const tubeG = (pts, seg = 48) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg); g.computeVertexNormals(); return g; };
    const wr = (g, amp, f, ph) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + amp * (Math.sin(y * f + a * 2 + ph) * .6 + Math.sin(y * f * 1.9 - a * 3 + ph * 2) * .4); p.setX(i, x * k); p.setZ(i, z * k); } g.computeVertexNormals(); return g; };
    const g1 = wr(tubeG([[.0245, -.012], [.0252, .002], [.0262, .018], [.0285, .036], [.0300, .046], [.0306, .0475], [.0298, .0482], [.0285, .046]]), .022, 210, 0); g1.scale(.86, 1, 1.13);
    const gm = M.glove().clone(); gm.side = THREE.DoubleSide; cuff.add(mesh(g1, gm));
    const g2 = wr(tubeG([[.0318, .030], [.0330, .0285], [.0338, .032], [.0342, .060], [.0360, .12], [.0390, .20], [.0420, .30], [.0455, .42], [.047, .60]], 56), .035, 95, 1.3); g2.scale(.92, 1, 1.06); const sl = mesh(g2, M.coat()); cuff.add(sl);
    this.cuff = cuff; if (side === 'left') this.flip.scale.x = -1;
    this.pose('pinch'); this.root.visible = false;
  }
  pose(p) { const P = typeof p === 'string' ? POSES[p] : p; this.cur = P;
    const set = (n, ax, a, ax2, b) => { const r = this.rest[n], bone = this.bones[n]; // dunyo o'qi atrofida (dam olish holatiga nisbatan) burish
      const inv = r.wq.clone().invert(), l1 = ax.clone().applyQuaternion(inv), q = new THREE.Quaternion().setFromAxisAngle(l1, a); if (b) q.premultiply(new THREE.Quaternion().setFromAxisAngle(ax2.clone().applyQuaternion(inv), b)); bone.quaternion.copy(r.q).multiply(q); };
    F.forEach((f, i) => { const v = P.f[i], [a, s] = this.ax[f]; set(f + '-phalanx-proximal', a, v[0], s, v[3]); set(f + '-phalanx-intermediate', a, v[1]); set(f + '-phalanx-distal', a, v[2]); });
    const [a, s] = this.ax.thumb, t = P.t; set('thumb-metacarpal', a, t[0], s, t[1]); set('thumb-phalanx-proximal', a, t[2]); set('thumb-phalanx-distal', a, t[3]);
    this.root.updateMatrixWorld(true);
  }
  tip(n) { return this.root.worldToLocal(this.bones[n].getWorldPosition(V())); }
}

// ---------------- Narsani ushlab turish ----------------
// Bilak doim talabaning yelkasi tomonga, bosh barmoq tomoni esa asbob o'qi bo'ylab yo'naladi —
// shuning uchun asbob qanday burilmasin, qo'l tabiiy ko'rinadi.
export const hands = {};
const D0 = { right: V(1, .30, .22), left: V(-1, .12, .55) };             // bilak yo'nalishi (dunyo)
const _p = V(), _a = V(), _c = V(), _y = V(), _h = V(), YH = V(0, 1, 0);
// p yo'nalish va unga yaqin s yo'nalishdan ortonormal bazis
const basis = (p, s) => { const e1 = p.clone().normalize(), e3 = e1.clone().cross(s).normalize(); return new THREE.Matrix4().makeBasis(e1, e3.clone().cross(e1), e3); };
export function initHands() { for (const s of ['right', 'left']) hands[s] = { h: new Hand(s), spec: null, reach: 0, want: 0, side: s, q: null }; }
// spec: { obj, at: V (mahalliy nuqta), axis: V (mahalliy) yoki up: V (dunyo), pose }
export function hold(side, spec) { const H = hands[side]; if (!H) return; H.spec = spec; H.want = 1; if (H.reach < .02) H.q = null; H.h.pose(spec.pose); }
export function letGo(side) { const H = hands[side]; if (H) { H.want = 0; if (H.spec) H.frozen = H.pos?.clone(); } }
export function updateHands(dt) {
  for (const s in hands) {
    const H = hands[s], sp = H.spec; H.reach += clamp(H.want - H.reach, -dt * 3.6, dt * 4.2); H.h.root.visible = !!sp && H.reach > .01; if (!H.h.root.visible) { if (!H.want) { H.spec = null; H.frozen = null; H.q = null; } continue; }
    if (H.want) { sp.obj.updateWorldMatrix(true, false); _p.copy(sp.at).applyMatrix4(sp.obj.matrixWorld); H.pos = _p.clone(); if (sp.up) _a.copy(sp.up); else _a.copy(sp.axis).transformDirection(sp.obj.matrixWorld); H.axis = _a.clone(); } else { _p.copy(H.frozen || H.pos); _a.copy(H.axis); }
    const L = s === 'left' ? -1 : 1, P = H.h.cur, T1 = H.h.tip('thumb-tip'), T2 = H.h.tip('index-finger-tip');
    if (P.n || sp.n) _h.copy(T1).sub(T2); else _h.set(P.a[0] * L, P.a[1], P.a[2]); // yarim yo'l: qaysi hand-vektor dunyo o'qiga mos keladi
    _y.copy(sp.dir || D0[s]).normalize(); const q = new THREE.Quaternion().setFromRotationMatrix(basis(_a, _y).multiply(basis(_h, YH).transpose())); H.q = H.q ? H.q.slerp(q, Math.min(1, dt * 14)) : q; H.h.root.quaternion.copy(H.q);
    if (P.c) _c.set(P.c[0] * L, P.c[1], P.c[2]); else _c.copy(T1).add(T2).multiplyScalar(.5); _y.set(0, 1, 0).applyQuaternion(H.q); _c.applyQuaternion(H.q); const e = 1 - H.reach; H.h.root.position.copy(_p).sub(_c).addScaledVector(_y, e * e * .55);
  }
}
