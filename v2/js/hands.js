// Nitril qo'lqopli qo'llar. Asos: WebXR "generic-hand" (MIT) skeletli modeli; panja holatlari kodda beriladi.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { M } from './materials.js';
import { V, EQ, mesh, clamp, smooth } from './geo.js';
import { scene, camera } from './engine.js';

const F = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'], J = ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal'];
// Panja holatlari har bir jihozning haqiqiy o'lchamiga moslab hisoblangan: barmoq yostiqchalari sirtga tegadi,
// lekin ichiga kirmaydi (kirish chuqurligi < 0,3 mm). f — [bukilish p, i, d, yoyilish] har barmoq uchun, t — bosh barmoq,
// c — ushlash nuqtasi (qo'l koordinatasida), a — jihoz o'qi (qo'l koordinatasida) yoki rq — yassi jihozga nisbatan burilish.
export const POSES = {
  open: { f: [[.25, .3, .2, .05], [.25, .3, .2, 0], [.3, .35, .2, -.03], [.35, .4, .25, -.1]], t: [.1, 0, .1, .1], c: [-.0264, -.0522, -.0121], a: [-.1, .4, -.9] },
  // qovuzloq
  pen: { f: [[0.649, 1.057, 0.166, 0.169], [0.524, 1.096, 0.369, -0.195], [1.2, 1.251, 0.697, -0.01], [1.3, 1.3, 0.8, -0.05]], t: [0.492, 1.23, -0.456, 0.464], c: [-0.01897, -0.05753, -0.01225], a: [0.121, 0.706, -0.698] },
  // qovuzloq + jimjiloqda paxta tiqin
  penplug: { f: [[0.649, 1.057, 0.166, 0.169], [0.524, 1.096, 0.369, -0.195], [0.679, 1.579, 1.092, -0.027], [0.397, 1.049, 0.809, -0.053]], t: [0.492, 1.23, -0.456, 0.464], c: [-0.01897, -0.05753, -0.01225], a: [0.121, 0.706, -0.698] },
  // tomizgich
  drop: { f: [[0.512, 1.178, 0.847, 0.118], [0.331, 0.82, 0.979, 0.045], [1.1, 1.199, 0.653, -0.01], [1.2, 1.25, 0.7, -0.05]], t: [0.787, -0.286, -0.024, 0.959], c: [-0.01271, -0.05027, -0.00579], a: [-0.164, 0.477, -0.864] },
  // kichik tomizgich
  dropS: { f: [[0.661, 1.074, 0.959, -0.087], [0.19, 1.468, 0.864, -0.091], [1.55, 1.199, 0.652, 0.06], [1.2, 1.25, 0.7, -0.05]], t: [0.464, 0.268, -0.175, 0.909], c: [-0.01662, -0.04824, -0.01814], a: [-0.447, 0.074, -0.892] },
  // probirka
  tube: { f: [[0.45, 0.832, 0.725, -0.096], [0.448, 0.953, 1.001, -0.058], [1.012, 1.147, 0.607, -0.01], [1, 1.2, 0.65, -0.05]], t: [0.93, 0.233, -0.44, -0.305], c: [-0.01575, -0.05945, -0.0156], a: [-0.215, 0.056, -0.975] },
  // spirtovka qalpoqchasi
  cap: { f: [[0.723, 0.668, 0.205, -0.126], [1.211, 1.157, 0.557, 0], [1.28, 1.251, 0.697, -0.01], [1.38, 1.3, 0.8, -0.05]], t: [0.289, 1.159, -0.304, 0.285], c: [-0.03079, -0.0565, -0.00956], a: [-0.113, 0.362, -0.925] },
  // gugurt
  match: { f: [[0.502, 1.171, 0.441, 0.017], [0.796, 1.156, 0.557, 0], [1.28, 1.251, 0.697, -0.01], [1.38, 1.3, 0.8, -0.05]], t: [0.305, 1.182, -0.234, 0.26], c: [-0.02657, -0.05371, -0.01205], a: [-0.246, 0.937, -0.247] },
  // paxta tiqin
  plug: { f: [[0.856, 0.241, 0.089, 0.018], [0.796, 1.156, 0.557, 0], [1.28, 1.252, 0.697, -0.01], [1.38, 1.3, 0.8, -0.05]], t: [0.212, 0.522, 0.094, -0.014], c: [-0.02956, -0.06411, -0.02948], a: [-0.858, 0.514, 0.019] },
  // yuvgich
  wash: { f: [[0.45, 0.728, 0.853, 0.121], [0.48, 0.85, 0.526, 0.074], [0.093, 0.879, 0.735, 0.059], [0.095, 1.553, 0.173, 0.065]], t: [0.497, -0.326, -0.017, 0.86], c: [-0.02796, -0.03561, -0.00762], a: [-0.347, 0.145, -0.927] },
  // buyum oynachasi
  slide: { f: [[0.993, 0.1, 0.605, -0.133], [1.403, 0.901, 0.498, 0.005], [1.31, 1.207, 0.688, -0.01], [1.25, 1.25, 0.8, -0.05]], t: [0.494, 1.264, -0.051, -0.247], c: [-0.02523, -0.06113, -0.00419], rq: [0.1731, 0.8152, -0.2386, 0.4986] },
  // filtr qog'oz
  paper: { f: [[0.611, 0.949, 0.957, -0.125], [0.764, 0.322, 0.589, 0.078], [0.9, 0.793, 0.413, 0], [1, 0.85, 0.45, -0.03]], t: [0.068, 1.017, -0.067, 0.293], c: [-0.0317, -0.05017, -0.01627], rq: [0.5917, 0.7476, 0.2929, 0.0728] },
  // Petri kosachasi: bosh barmoq qopqoqda, barmoqlar taglikda
  dish: { f: [[0.11, 1.403, 0.137, -0.007], [0.446, 1.298, 0.421, -0.092], [0.801, 1.009, 0.585, -0.01], [1, 1.1, 0.649, -0.05]], t: [-0.238, 1.161, 0.341, 0.165], c: [-0.05156, -0.06774, -0.03577], a: [0.132, 0.851, -0.509] },
  // qog'oz ustidan bosish
  press: { f: [[0.816, 0.099, 0.05, 0.142], [0.69, 0.738, 0.047, 0.002], [0.888, 0.562, 0.055, 0.034], [0.9, 0.5, 0.3, -0.03]], t: [0.316, 0.4, 0.1, 0.108], c: [-0.03643, -0.07334, 0.01242], rq: [0.5979, 0.6092, 0.5005, 0.1445] },
};
// jimjiloq va nomsiz barmoq bo'sh bo'lgan ushlashlarda tiqin ham o'sha qo'lda turadi; 'open' — tiqinni olish/qo'yish uchun barmoqlar ochiladi
for (const k of ['drop', 'dropS', 'cap', 'match', 'dish']) POSES[k + 'plug'] = { ...POSES[k], f: [POSES[k].f[0], POSES[k].f[1], POSES.penplug.f[2], POSES.penplug.f[3]] };
for (const k of ['pen', 'drop', 'dropS']) POSES[k + 'open'] = { ...POSES[k], f: [POSES[k].f[0], POSES[k].f[1], [.42, .75, .45, .02], [.12, .45, .35, -.04]] };
export const PLUG = { at: V(0, .010, 0), c: V(0.00152, -0.0228, 0.03592), a: V(0.394, 0.518, -0.759) };       // tiqinning qo'ldagi o'rni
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
    this.pose('open'); this.root.visible = false;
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
// Silindrsimon jihozda qo'l o'q atrofida erkin buriladi va bilak "dir" tomonga ketadi; yassi jihozda (rq) qo'l unga qattiq bog'langan.
export const hands = {};
const D0 = { right: V(1, .30, .22), left: V(-1, -.05, .40) };           // bilakning odatdagi yo'nalishi (dunyo)
const _p = V(), _a = V(), _y = V(), _d = V(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), YH = V(0, 1, 0);
// p yo'nalish va unga yaqin s yo'nalishdan ortonormal bazis
const basis = (p, s) => { const e1 = p.clone().normalize(), e3 = e1.clone().cross(s).normalize(); return new THREE.Matrix4().makeBasis(e1, e3.clone().cross(e1), e3); };
const quatFor = (axis, dir, a) => new THREE.Quaternion().setFromRotationMatrix(basis(axis, dir).multiply(basis(a, YH).transpose()));
const copyPose = P => ({ f: P.f.map(v => v.slice()), t: P.t.slice() });
export function initHands() { for (const s of ['right', 'left']) hands[s] = { h: new Hand(s), spec: null, reach: 0, want: 0, side: s, q: null, pos: null, off: V(), offQ: new THREE.Quaternion(), j: copyPose(POSES.open) }; }
// spec: { obj, at: V (mahalliy nuqta), axis: V (mahalliy o'q), pose, dir?: V, home?: {p, dir} — joyidan olayotgandagi bilak yo'nalishi }
export function hold(side, spec) {
  const H = hands[side]; if (!H) return; const vis = H.reach > .02 && H.q; if (!vis) { H.q = null; H.j = copyPose(POSES[spec.pose]); H.off.set(0, 0, 0); H.offQ.identity(); }
  else { const P0 = H.rootP.clone(), Q0 = H.rootQ.clone(); H.spec = spec; target(H, H.rootP, H.rootQ); H.off.copy(P0).sub(H.rootP); H.offQ.copy(Q0).multiply(_q.copy(H.rootQ).invert()); H.t = 0; } // bir ushlashdan ikkinchisiga silliq o'tish
  H.spec = spec; H.want = 1;
}
export function letGo(side) { const H = hands[side]; if (H) H.want = 0; }
export const setPose = (side, pose) => { const H = hands[side]; if (H?.spec) H.spec = { ...H.spec, pose }; };
// Qo'l ildizining dunyodagi o'rni
function target(H, P, Q) {
  const sp = H.spec, L = H.side === 'left' ? -1 : 1, po = POSES[sp.pose]; sp.obj.updateWorldMatrix(true, false); _p.copy(sp.at).applyMatrix4(sp.obj.matrixWorld); H.pos = _p.clone();
  if (po.rq) { sp.obj.getWorldQuaternion(_q2); Q.copy(_q2).multiply(_q.set(...po.rq)); }
  else {
    _a.copy(sp.axis || YH).transformDirection(sp.obj.matrixWorld); _d.copy(sp.dir || D0[H.side]).normalize();
    if (sp.home) { const k = clamp(sp.obj.position.distanceTo(sp.home.p) / .13, 0, 1); _d.lerp(_y.copy(sp.home.dir).normalize(), 1 - k * k * (3 - 2 * k)).normalize(); }
    const a = V(po.a[0] * L, po.a[1], po.a[2]); Q.copy(quatFor(_a, _d, a));
    // yeng kamera oldini to'smasin: bilak kameraga yaqinlashsa, o'ngga (chapga) buriladi
    for (let i = 0; i < 6; i++) { _y.set(0, 1, 0).applyQuaternion(Q); const w = _y.dot(camera.position) - _y.dot(_p), u = clamp(w, .05, .62), near = _d.copy(_p).addScaledVector(_y, u).distanceTo(camera.position); if (near > .17) break; Q.copy(quatFor(_a, _y.add(_d.set(.35 * L, -.10, -.22)).clone(), a)); }
  }
  P.copy(_p).sub(_d.set(po.c[0] * L, po.c[1], po.c[2]).applyQuaternion(Q));
}
export function updateHands(dt) {
  for (const s in hands) {
    const H = hands[s], sp = H.spec; H.reach += clamp(H.want - H.reach, -dt * 3.4, dt * 4); H.h.root.visible = !!sp && H.reach > .01; if (!H.h.root.visible) { if (!H.want) { H.spec = null; H.q = null; } continue; }
    H.rootP ||= V(); H.rootQ ||= new THREE.Quaternion();
    if (H.want) { const q0 = H.q; target(H, H.rootP, H.rootQ); if (!POSES[sp.pose].rq && q0) { H.rootQ.copy(q0.slerp(_q.copy(H.rootQ), 1 - Math.exp(-dt * 16))); const c = POSES[sp.pose].c; H.rootP.copy(H.pos).sub(_d.set(s === 'left' ? -c[0] : c[0], c[1], c[2]).applyQuaternion(H.rootQ)); } H.q = H.rootQ.clone();
      const k = Math.exp(-dt * 11); H.off.multiplyScalar(k); H.offQ.slerp(_q.identity(), 1 - k); H.rootP.add(H.off); H.rootQ.premultiply(H.offQ); }
    // barmoqlar: yaqinlashganda ochiq, tegganda yopiq
    const po = POSES[sp.pose], g = H.want ? smooth(clamp((H.reach - .55) / .45, 0, 1)) : clamp(H.reach * 1.6 - .6, 0, 1), k = 1 - Math.exp(-dt * 18);
    H.j.f.forEach((v, i) => v.forEach((x, m) => { const spread = m < 2 ? (1 - g) * .22 : 0; v[m] += (po.f[i][m] - spread - x) * k; })); H.j.t.forEach((x, m) => { H.j.t[m] += (po.t[m] - (m === 0 ? (1 - g) * .30 : 0) - x) * k; }); H.h.pose(H.j);
    _y.set(0, 1, 0).applyQuaternion(H.rootQ); const e = 1 - H.reach; H.h.root.quaternion.copy(H.rootQ); H.h.root.position.copy(H.rootP).addScaledVector(_y, e * e * .55); H.h.root.updateMatrixWorld(true);
  }
}
// Paxta tiqinning o'ng qo'ldagi joyi (jimjiloq va kaft orasi), dunyo koordinatasida
export function plugPose(P, Q) { const H = hands.right; Q.copy(H.h.root.quaternion).multiply(_q.setFromUnitVectors(YH, _d.copy(PLUG.a).normalize())); P.copy(PLUG.c).applyQuaternion(H.h.root.quaternion).add(H.h.root.position).sub(_d.copy(PLUG.at).applyQuaternion(Q)); }
