// Aktyor: skeletni jonlantiradi (teskari kinematika), mimika, nafas, ko'z qarashi va boshdagi izlar.
// Hamma hisob aktyorning o'z fazosida: oyoq osti (0,0,0), old tomoni +Z, chap qo'li +X.
import * as THREE from 'three';
import { buildHuman } from './human.js';
import { EXPRESSIONS } from './human-config.js';
import { makeDoppi } from './props.js';
import { TABLE_Y } from './room.js';
import { FINGERS, gripPose, measureHand, solveFingers } from './hands.js';

export { FINGERS };

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Q = () => new THREE.Quaternion();
const X = V(1), Y = V(0, 1), Z = V(0, 0, 1);
const clamp = THREE.MathUtils.clamp;
const euler = (x, y, z) => Q().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
/** (yo'nalish, normal) juftligidan burilish */
function frame(dir, normal) {
  const x = dir.clone().normalize(), y = normal.clone().addScaledVector(x, -normal.dot(x)).normalize();
  return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
}

export const EASE = {
  inOut: (t) => t * t * (3 - 2 * t), out: (t) => 1 - (1 - t) ** 3, in: (t) => t * t * t, linear: (t) => t,
  back: (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2,
};

const M = {
  neytral: {},
  tabassum: { mouthSmile: 0.65, eyeSquintLeft: 0.25, eyeSquintRight: 0.25, browOuterUpLeft: 0.15, browOuterUpRight: 0.15 },
  mugambir: { mouthSmile: 0.55, mouthLeft: 0.35, browDownLeft: 0.5, browOuterUpRight: 0.8, eyeSquintLeft: 0.45, eyeSquintRight: 0.2 },
  kulgi: { mouthSmile: 1, jawOpen: 0.45, eyeSquintLeft: 0.75, eyeSquintRight: 0.75, eyeBlinkLeft: 0.3, eyeBlinkRight: 0.3, browOuterUpLeft: 0.35, browOuterUpRight: 0.35 },
  xavotir: { browInnerUpLeft: 0.9, browInnerUpRight: 0.9, mouthFrown: 0.4, mouthStretch: 0.35, eyeWideLeft: 0.4, eyeWideRight: 0.4 },
  qorquv: { eyeBlinkLeft: 1, eyeBlinkRight: 1, eyeSquintLeft: 0.7, eyeSquintRight: 0.7, browInnerUpLeft: 0.7, browInnerUpRight: 0.7, mouthStretch: 0.9, mouthLowerDown: 0.5, noseSneerLeft: 0.5, noseSneerRight: 0.5 },
  ogriq: { eyeBlinkLeft: 0.92, eyeBlinkRight: 0.92, browDownLeft: 0.9, browDownRight: 0.9, browInnerUpLeft: 0.5, browInnerUpRight: 0.5, jawOpen: 0.7, mouthStretch: 0.35, mouthUpperUp: 0.25, noseSneerLeft: 0.9, noseSneerRight: 0.9 },
  hayrat: { eyeWideLeft: 1, eyeWideRight: 1, browOuterUpLeft: 0.9, browOuterUpRight: 0.9, browInnerUpLeft: 0.8, browInnerUpRight: 0.8, jawOpen: 0.4, mouthFunnel: 0.45 },
  gazab: { browDownLeft: 1, browDownRight: 1, eyeSquintLeft: 0.35, eyeSquintRight: 0.35, noseSneerLeft: 0.7, noseSneerRight: 0.7, mouthUpperUp: 0.35, mouthStretch: 0.4, jawOpen: 0.12 },
  diqqat: { browDownLeft: 0.45, browDownRight: 0.45, eyeSquintLeft: 0.25, eyeSquintRight: 0.25, mouthPucker: 0.15 },
  xafa: { browInnerUpLeft: 1, browInnerUpRight: 1, mouthFrown: 0.9, eyeSquintLeft: 0.2, eyeSquintRight: 0.2 },
  karaxt: { eyeBlinkLeft: 0.5, eyeBlinkRight: 0.38, browInnerUpLeft: 0.6, browOuterUpRight: 0.6, jawOpen: 0.16, mouthLeft: 0.6, mouthSmile: 0.2 },
  hushsiz: { eyeBlinkLeft: 1, eyeBlinkRight: 1, browInnerUpLeft: 0.4, browInnerUpRight: 0.4, jawOpen: 0.32, mouthLeft: 0.35 },
};

export class Actor {
  static async create(cfg, opts) { return new Actor(await buildHuman(cfg, opts), cfg); }

  constructor(h, cfg) {
    this.h = h; this.cfg = cfg;
    this.group = new THREE.Group();
    this.group.add(h.root);
    this.time = Math.random() * 50;
    this.order = h.joints;
    this.D = Object.fromEntries(h.joints.map((j) => [j.name, Q()]));
    this.P = Object.fromEntries(h.joints.map((j) => [j.name, j.p.clone()]));
    this.tweens = new Map();
    this.expr = EXPRESSIONS.map(() => 0); this.exprGoal = EXPRESSIONS.map(() => 0);
    this.nextBlink = 1; this.blink = 0;
    this.gaze = V(); this.gazeGoal = V(); this.nextGaze = 0;
    this.lookAt = null; // dunyo fazosidagi nuqta yoki funksiya
    this.look = V(); // [yaw, pitch]
    this.jolt = { x: V(), v: V() }; // bosh silkinishi (prujina)
    this.shake = 0; this.dizzy = 0; this.laugh = 0;
    this.setupRest();
    this.pose = {
      hips: V(0, 0.58, 0), hipsRot: V(), spine: V(0.15, 0, 0), head: V(),
      handR: this.tableHand('R'), handL: this.tableHand('L'), fingR: [...FINGERS.dam], fingL: [...FINGERS.dam],
    };
    this.level = 0;
    this.bumps = [];
    if (cfg.doppi) {
      const s = h.head.width / 0.17;
      this.doppi = makeDoppi(); this.doppi.scale.setScalar(s * 0.9);
      this.attachToHead(this.doppi, V(0, h.head.top + 0.001, (h.head.front + h.head.back) / 2 - 0.02), euler(-0.13, 0, 0));
    }
    this.update(0);
  }

  setupRest() {
    const r = this.h.rest;
    const dir = (a, b) => r[b].p.clone().sub(r[a].p);
    this.limb = {};
    for (const s of ['Left', 'Right']) {
      const sg = s === 'Right' ? 1 : -1;
      const arm = (a, b, c, bend) => {
        const u = dir(a, b), f = dir(b, c), n = u.clone().cross(bend).normalize();
        return { l1: u.length(), l2: f.length(), u0: frame(u, n).invert(), f0: frame(f, n).invert(), fDir: f.clone().normalize() };
      };
      this.limb[s + 'Arm'] = arm(s + 'Arm', s + 'ForeArm', s + 'Hand', Z);
      this.limb[s + 'UpLeg'] = arm(s + 'UpLeg', s + 'Leg', s + 'Foot', V(0, 0, -1));
      const fwd = dir(s + 'Hand', s + 'HandMiddle1').normalize();
      const across = dir(s + 'HandPinky1', s + 'HandIndex1'); across.addScaledVector(fwd, -across.dot(fwd)).normalize();
      const palm = across.clone().cross(fwd).multiplyScalar(sg).normalize();
      const L = this.limb[s + 'Hand'] = { fwd, across, palm, inv: frame(fwd, palm).invert(), curl: fwd.clone().cross(palm).normalize(), yawAx: fwd.clone().cross(across).normalize(), t: 0, q: {} };
      for (const n of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) for (const i of [1, 2, 3]) L.q[n + i] = Q();
      L.size = measureHand(r, s, L);
    }
    this.eyeSeat = 1.24;
    this.eyeY = this.h.eyes[0].userData.center.y;
    // Son suyagi uzunligiga qarab oyoq joyi
    this.feet = { L: V(0.13, r.LeftFoot.p.y, 0.4), R: V(-0.13, r.RightFoot.p.y, 0.36) };
    this.standY = r.Hips.p.y * 0.93;
  }

  /** Kaft holati: bilak nuqtasi, barmoqlar yo'nalishi, kaft yuzi yo'nalishi. */
  hand(side, p, fwd, palm) {
    const L = this.limb[side === 'R' ? 'RightHand' : 'LeftHand'];
    return { p: p.clone(), q: frame(fwd, palm).multiply(L.inv) };
  }
  /** Stolda bo'shashib yotgan kaft: bilak va barmoq uchlari yog'ochga tegadi, bo'g'imlar biroz ko'tarilgan. */
  tableHand(side) {
    const k = this.limb.RightHand.size.k;
    return side === 'R' ? this.hand('R', V(-0.15, TABLE_Y + 0.031 * k, 0.475), V(0.34, 0.1, 0.94), V(0.1, -1, 0.1))
      : this.hand('L', V(0.165, TABLE_Y + 0.031 * k, 0.45), V(-0.55, 0.1, 0.84), V(-0.06, -1, 0.1));
  }
  /**
   * Jihoz ushlagan kaft holati. d — dastadan uchiga yo'nalish, face — jihozning uradigan yuzi qaragan tomon.
   * `point` berilsa jihoz uchi shu nuqtaga tegadi; aks holda bilak `wrist` da turadi.
   */
  toolHand(prop, point, d, face, wrist) {
    const q = frame(d, face).multiply(frame(prop.tilt.d, prop.tilt.face).invert());
    return { p: wrist ?? point.clone().sub(prop.tip.clone().applyQuaternion(q)), q };
  }

  /**
   * Jihozni o'ng kaftga joylaydi. tilt — dastaning kaftdagi qiyaligi.
   * 'chop' (bolta, bolg'a): tig' barmoq bo'g'imlari tomonda; 'slap' (tova, gazeta): yuzi kaft bilan bir tomonda;
   * 'saw' (arra): tig' musht davomi bo'lib oldinga chiqadi.
   */
  hold(prop, mode = 'chop', tilt = { chop: 0.32, slap: 0.62, saw: 0.16 }[mode]) {
    const r = this.h.rest.RightHand, L = this.limb.RightHand;
    const bar = L.across.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(L.fwd, Math.sin(tilt)).normalize();
    const along = L.fwd.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(L.across, -Math.sin(tilt)).normalize();
    const d = mode === 'saw' ? along : bar, face = mode === 'saw' ? bar.clone().negate() : mode === 'slap' ? L.palm.clone() : along;
    const m = L.size, rad = prop.grip ?? 0.0165, at = V(0.097 * m.k, 0, m.palmH + rad - 0.002);
    const palmC = L.fwd.clone().multiplyScalar(at.x).addScaledVector(L.palm, at.z);
    this.grip = gripPose(m, at, V(Math.sin(tilt), Math.cos(tilt), 0), rad, mode);
    // jihoz: +Y — dasta bo'ylab uchiga, +Z — yuzi
    const q = Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(d.clone().cross(face), d, face));
    prop.tilt = { d, face };
    prop.tip = palmC.clone().add(prop.head.clone().applyQuaternion(q));
    const inv = r.q.clone().invert();
    prop.group.position.copy(palmC).applyQuaternion(inv);
    prop.group.quaternion.copy(inv).multiply(q);
    this.h.bone.RightHand.add(prop.group);
    this.prop = prop;
  }
  drop() { this.prop?.group.removeFromParent(); this.prop = null; }

  attachToHead(obj, restPos, restQ = Q()) {
    const r = this.h.rest.Head, inv = r.q.clone().invert();
    obj.position.copy(restPos).sub(r.p).applyQuaternion(inv);
    obj.quaternion.copy(inv).multiply(restQ);
    this.h.bone.Head.add(obj); obj.visible = !this.fp;
  }
  /** Birinchi shaxs: kamera shu aktyorning ko'zida — boshi va boshidagi narsalar chizilmaydi. */
  firstPerson(on) {
    if (this.fp === on) return;
    this.fp = on; this.h.hideHead(on);
    for (const o of [this.doppi, this.band, ...this.bumps.map((b) => b.mesh)]) if (o) o.visible = !on || (o === this.doppi && !!this.flying);
  }
  eyePoint() { return this.headPoint(V(0, this.eyeY + 0.004, this.h.head.front - 0.03)); }

  // ------------------------------------------------------------ harakat
  /** Kanallarni `ms` ichida yangi holatga olib boradi. Shu kanaldagi oldingi harakat bekor bo'ladi. */
  move(goal, ms = 400, ease = 'inOut') {
    for (const [k, to] of Object.entries(goal)) {
      const cur = this.pose[k];
      const from = Array.isArray(cur) ? [...cur] : cur.p ? { p: cur.p.clone(), q: cur.q.clone() } : cur.clone();
      this.tweens.set(k, { from, to: Array.isArray(to) || to.p ? to : to.clone(), t: 0, d: Math.max(1, ms) / 1000, ease: EASE[ease] });
    }
    return this;
  }
  face(name, k = 1) { const m = M[name] ?? {}; this.exprGoal = EXPRESSIONS.map((e) => (m[e] ?? 0) * k); this.mood = name; return this; }
  /** Boshga turtki: x — oldinga/orqaga, y — yonga burilish, z — yonga og'ish */
  hit(x, y = 0, z = 0) { this.jolt.v.add(V(x, y, z)); }

  sit(ms = 600) {
    return this.move({
      hips: V(0, 0.58, 0), hipsRot: V(), spine: V(0.15, 0, 0), head: V(), handR: this.tableHand('R'), handL: this.tableHand('L'),
      fingR: FINGERS.dam, fingL: FINGERS.dam,
    }, ms);
  }

  update(dt) {
    this.time += dt;
    const t = this.time, p = this.pose;
    for (const [k, w] of this.tweens) {
      w.t += dt;
      const e = w.ease(Math.min(1, w.t / w.d)), cur = p[k];
      if (Array.isArray(cur)) cur.forEach((_, i) => { cur[i] = w.from[i] + (w.to[i] - w.from[i]) * e; });
      else if (cur.p) { cur.p.lerpVectors(w.from.p, w.to.p, e); if (w.arc) cur.p.addScaledVector(w.arc, Math.sin(Math.PI * e)); cur.q.slerpQuaternions(w.from.q, w.to.q, clamp(e, 0, 1)); } else cur.lerpVectors(w.from, w.to, e);
      if (w.t >= w.d) this.tweens.delete(k);
    }
    // bosh silkinishi — so'nuvchi prujina
    for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120), j = this.jolt;
      j.v.addScaledVector(j.x, -170 * h).multiplyScalar(Math.exp(-7.5 * h));
      j.x.addScaledVector(j.v, h);
    }
    this.solve(t);
    this.updateFace(dt, t);
  }

  solve(t) {
    const { D, P, pose, h } = this, r = h.rest;
    const breath = Math.sin(t * 1.55), lazy = Math.sin(t * 0.43), lazy2 = Math.sin(t * 0.31 + 1);
    const lg = this.laugh * Math.sin(t * 17), dz = this.dizzy;
    const j = this.jolt.x, tremble = this.shake * Math.sin(t * 46) * 0.012;
    P.Hips.copy(pose.hips);
    D.Hips.copy(euler(pose.hipsRot.x, pose.hipsRot.y, pose.hipsRot.z));
    const spine = {
      Spine: euler(pose.spine.x * 0.4 + 0.02 * lazy + j.x * 0.12, pose.spine.y * 0.3, pose.spine.z * 0.35 + 0.012 * lazy2 + dz * 0.05 * Math.sin(t * 2.1)),
      Spine1: euler(pose.spine.x * 0.35 - 0.012 * breath + lg * 0.025, pose.spine.y * 0.35, pose.spine.z * 0.35 + j.z * 0.12),
      Spine2: euler(pose.spine.x * 0.25 - 0.016 * breath + j.x * 0.1, pose.spine.y * 0.35 + j.y * 0.1, pose.spine.z * 0.3 + tremble),
    };
    for (const b of this.order) {
      const n = b.name, par = b.parent < 0 ? null : this.order[b.parent].name;
      if (!par) continue;
      P[n].copy(b.p).sub(r[par].p).applyQuaternion(D[par]).add(P[par]);
      if (spine[n]) D[n].copy(D[par]).multiply(spine[n]);
      else if (n === 'Neck') this.headLook(t, lazy, lazy2, lg, dz, j);
      else if (n === 'Head') D.Head.copy(D.Neck).multiply(this.headQ);
      else if (n.endsWith('Shoulder')) {
        const s = n[0] === 'R' ? 1 : -1, hand = pose[s > 0 ? 'handR' : 'handL'];
        const lift = clamp((hand.p.y - P[n].y) * 0.9, 0, 0.45) + 0.02 * breath * 0.5 + this.shake * 0.12, fore = clamp((hand.p.z - P[n].z - 0.25) * 0.6, -0.1, 0.35);
        D[n].copy(D[par]).multiply(euler(0, s * fore, -s * lift));
      } else if (this.limb[n]?.l1) this.reach(n);
      else if (n.endsWith('ForeArm') || n === 'LeftLeg' || n === 'RightLeg') { /* reach() hisoblab bo'lgan */ }
      else if (n.endsWith('Hand')) this.limb[n].fresh = false; // holati reach() da, barmoqlar qayta hisoblanadi
      else if (n.endsWith('Foot')) D[n].copy(euler(0, n[0] === 'L' ? 0.18 : -0.18, 0));
      else if (n.includes('Hand')) this.finger(n);
      else D[n].copy(D[par]);
    }
    for (const b of this.order) {
      const w = tmpQ.copy(D[b.name]).multiply(b.q);
      if (b.parent < 0) { b.bone.position.copy(P.Hips); b.bone.quaternion.copy(w); } else {
        const pr = this.order[b.parent];
        b.bone.quaternion.copy(tmpQ2.copy(D[pr.name]).multiply(pr.q).invert().multiply(w));
      }
    }
  }

  reach(n) {
    const { D, P, pose } = this, L = this.limb[n], S = P[n], isArm = n.endsWith('Arm'), right = n[0] === 'R';
    const low = isArm ? (right ? 'RightForeArm' : 'LeftForeArm') : (right ? 'RightLeg' : 'LeftLeg');
    const target = isArm ? pose[right ? 'handR' : 'handL'].p : this.feet[right ? 'R' : 'L'];
    const to = target.clone().sub(S), dist = clamp(to.length(), Math.abs(L.l1 - L.l2) + 0.01, (L.l1 + L.l2) * 0.998);
    const dir = to.normalize();
    const pole = isArm ? V(right ? -0.55 : 0.55, -1, -0.35).applyQuaternion(tmpQ.slerpQuaternions(Q(), D.Spine2, 0.4)) : V(right ? -0.12 : 0.12, 0.5, 1);
    pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const a = (L.l1 ** 2 - L.l2 ** 2 + dist ** 2) / (2 * dist), hgt = Math.sqrt(Math.max(0, L.l1 ** 2 - a ** 2));
    if (isArm) pole.applyAxisAngle(dir, this.elbow(L, S, dir, pole, a, hgt, dist, right));
    const u = dir.clone().multiplyScalar(a).addScaledVector(pole, hgt), f = dir.clone().multiplyScalar(dist).sub(u);
    const nrm = dir.clone().cross(pole.negate()).normalize();
    D[n].copy(frame(u, nrm)).multiply(L.u0);
    D[low].copy(frame(f, nrm)).multiply(L.f0);
    if (!isArm) return;
    // Bilakning yarim burilishi kaftga ergashadi, aks holda teri "burab" qo'yiladi.
    const hd = right ? 'RightHand' : 'LeftHand';
    D[hd].copy(pose[right ? 'handR' : 'handL'].q);
    const rel = D[low].clone().invert().multiply(D[hd]), d = rel.x * L.fDir.x + rel.y * L.fDir.y + rel.z * L.fDir.z;
    const tw = new THREE.Quaternion(L.fDir.x * d, L.fDir.y * d, L.fDir.z * d, rel.w);
    if (tw.length() > 1e-3) { tw.normalize(); if (tw.w < 0) tw.set(-tw.x, -tw.y, -tw.z, -tw.w); D[low].multiply(Q().slerp(tw, 0.55)); }
  }

  /**
   * Tirsakni yelka–bilak o'qi atrofida shunday buradiki, bilak bo'g'imi iloji boricha kam bukilsin
   * va tirsak stolga kirmasin. Yumshoq o'rtacha olinadi — harakatda sakramaydi.
   */
  elbow(L, S, dir, pole, a, hgt, dist, right) {
    const H = this.limb[right ? 'RightHand' : 'LeftHand'], fwd = H.fwd.clone().applyQuaternion(this.pose[right ? 'handR' : 'handL'].q);
    let sum = 0, tot = 0;
    for (let i = -5; i <= 5; i++) {
      const w = i * 0.24, p = pole.clone().applyAxisAngle(dir, w), u = dir.clone().multiplyScalar(a).addScaledVector(p, hgt);
      const f = dir.clone().multiplyScalar(dist).sub(u).normalize(), bend = f.angleTo(fwd), e = u.add(S);
      const side = right ? -e.x : e.x, low = e.z > 0.24 ? Math.max(0, TABLE_Y + 0.05 - e.y) : 0;
      const cost = 1.5 * bend * bend + 0.35 * w * w + 60 * low + 14 * Math.max(0, 0.17 - side) + 1.2 * Math.max(0, e.y - S.y - 0.02);
      const k = Math.exp(-cost * 7); sum += k * w; tot += k;
    }
    return tot > 1e-9 ? sum / tot : 0;
  }

  finger(n) {
    const s = n[0] === 'R' ? 'Right' : 'Left', L = this.limb[s + 'Hand'], f = n.slice(s.length + 4);
    if (!L.fresh) { L.fresh = true; L.t = this.time; solveFingers(L, L.size, this.pose[s === 'Right' ? 'fingR' : 'fingL'], L.q, 0.012); }
    this.D[n].copy(this.D[s + 'Hand']).multiply(L.q[f]);
  }

  headLook(t, lazy, lazy2, lg, dz, j) {
    const { D, P, pose } = this;
    let yaw = 0, pitch = 0;
    const at = typeof this.lookAt === 'function' ? this.lookAt() : this.lookAt;
    if (at) {
      const eye = P.Neck.clone().add(V(0, 0.15, 0.05));
      const d = this.group.worldToLocal(at.clone()).sub(eye).applyQuaternion(D.Spine2.clone().invert());
      yaw = clamp(Math.atan2(d.x, Math.max(0.05, d.z)), -1.15, 1.15);
      pitch = clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z)), -0.95, 0.75);
    }
    this.look.x += (yaw - this.look.x) * 0.09; this.look.y += (pitch - this.look.y) * 0.09;
    const y = this.look.x * 0.85 + pose.head.y + 0.02 * lazy + j.y + dz * 0.12 * Math.sin(t * 1.7);
    const x = this.look.y * 0.85 + pose.head.x + 0.015 * lazy2 + j.x + lg * 0.03 + dz * 0.1 * Math.cos(t * 1.7);
    const z = pose.head.z + 0.015 * lazy + j.z + dz * 0.16 * Math.sin(t * 1.7 + 0.8);
    D.Neck.copy(D.Spine2).multiply(euler(x * 0.42, y * 0.42, z * 0.45));
    this.headQ = euler(x * 0.58, y * 0.58, z * 0.55);
    this.eyeOff = V(clamp(yaw - this.look.x * 0.85, -0.45, 0.45), clamp(pitch - this.look.y * 0.85, -0.3, 0.3));
  }

  updateFace(dt, t) {
    this.nextBlink -= dt;
    if (this.nextBlink < 0) { this.blink = 1; this.nextBlink = Math.random() < 0.15 ? 0.25 : 1.8 + Math.random() * 4; }
    this.blink = Math.max(0, this.blink - dt * 6.5);
    const lid = Math.sin(Math.min(1, this.blink) * Math.PI), k = 1 - Math.exp(-dt * 11);
    EXPRESSIONS.forEach((e, i) => {
      this.expr[i] += (this.exprGoal[i] - this.expr[i]) * k;
      let w = this.expr[i];
      if (e.startsWith('eyeBlink')) w = Math.max(w, lid);
      if (e === 'jawOpen') w += this.laugh * (0.18 + 0.18 * Math.sin(t * 17)) + 0.012 * Math.sin(t * 1.55);
      this.h.setMorph(i, w);
    });
    this.nextGaze -= dt;
    if (this.nextGaze < 0) { this.nextGaze = 0.6 + Math.random() * 2.2; this.gazeGoal.set((Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.07, 0); }
    this.gaze.lerp(this.gazeGoal, 1 - Math.exp(-dt * 25));
    this.h.eyes.forEach((e, i) => {
      if (this.dizzy > 0.5) e.rotation.set(0.35 * Math.sin(t * 7 + i * 2), 0.35 * Math.cos(t * 7 + i * 2), 0);
      else e.rotation.set(this.gaze.y + this.eyeOff.y, this.gaze.x + this.eyeOff.x, 0, 'YXZ');
    });
    for (const b of this.bumps) { b.k += (1 - b.k) * (1 - Math.exp(-dt * 9)); b.v = (b.v ?? 0) + (1 - (b.s ?? 0)) * 260 * dt; b.v *= Math.exp(-9 * dt); b.s = (b.s ?? 0) + b.v * dt; b.mesh.scale.setScalar(Math.max(0.01, b.s)); }
    if (this.flying) this.flyDoppi(dt);
  }

  /** Aktyor fazosidagi nuqtani (tinch holatdagi boshga nisbatan) hozirgi dunyo nuqtasiga aylantiradi. */
  headPoint(restPoint) {
    return this.group.localToWorld(restPoint.clone().sub(this.h.rest.Head.p).applyQuaternion(this.D.Head).add(this.P.Head));
  }
  headTop() { const h = this.h.head; return this.headPoint(V(0, h.top, (h.front + h.back) / 2 + 0.01)); }
  forehead() { const h = this.h.head; return this.headPoint(V(0, this.eyeY + 0.055, h.front - 0.018)); }
  headCenter() { return this.headPoint(V(0, this.eyeY + 0.01, (this.h.head.front + this.h.head.back) / 2)); }

  // ------------------------------------------------------------ izlar
  setDamage(level) {
    if (level === this.level) return;
    const prev = this.level;
    this.level = level;
    const { face, head } = this.h, g = face.ctx;
    g.clearRect(0, 0, 1024, 1024);
    face.mesh.visible = level > 0;
    drawFace(g, face.toCanvas, { level, eyeY: this.eyeY, top: head.top, front: head.front });
    face.texture.needsUpdate = true;
    if (level < prev) { this.bumps.forEach((b) => b.mesh.removeFromParent()); this.bumps = []; this.band?.removeFromParent(); this.band = null; this.returnDoppi(); }
    const midZ = (head.front + head.back) / 2;
    const spots = [[1, V(0.026, head.top - 0.012, midZ + 0.05), 0.017], [3, V(-0.042, head.top - 0.012, midZ + 0.035), 0.019], [5, V(0.0, head.top + 0.002, midZ + 0.02), 0.025]];
    for (const [lv, at, size] of spots) {
      if (level < lv || this.bumps.some((b) => b.lv === lv)) continue;
      const geo = new THREE.SphereGeometry(size, 24, 16); geo.scale(1, 1.25, 1);
      const col = new THREE.Color('#b8624f');
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 }));
      m.castShadow = true; m.scale.setScalar(0.01);
      this.attachToHead(m, at, euler((at.z - midZ) * 6, 0, -at.x * 9));
      this.bumps.push({ mesh: m, lv, k: 0 });
    }
    if (level >= 4 && !this.band) {
      this.band = makeBandage(head, this.eyeY);
      this.attachToHead(this.band, V(0, this.eyeY + 0.058, midZ + 0.002), euler(-0.12, 0, 0.09));
    }
  }

  knockDoppi(dir) {
    if (!this.doppi || this.flying) return;
    this.home = { p: this.doppi.position.clone(), q: this.doppi.quaternion.clone() };
    this.group.parent.attach(this.doppi);
    this.doppi.visible = true;
    this.flying = { v: dir.clone().multiplyScalar(1.3).add(V(0, 2.4, 0)), t: 0 };
  }
  flyDoppi(dt) {
    const f = this.flying, d = this.doppi;
    f.t += dt; f.v.y -= 6.5 * dt; d.position.addScaledVector(f.v, dt);
    if (d.position.y > 0.05) { d.rotation.x += dt * 5; d.rotation.z += dt * 4; } else { d.position.y = 0.04; f.v.set(0, 0, 0); d.rotation.set(0, d.rotation.y, 0); }
    if (f.t > 4 && this.level < 4) this.returnDoppi();
  }
  returnDoppi() {
    if (!this.doppi || !this.home) return;
    this.h.bone.Head.add(this.doppi); this.doppi.visible = !this.fp; this.doppi.position.copy(this.home.p); this.doppi.quaternion.copy(this.home.q);
    this.doppi.scale.setScalar((this.h.head.width / 0.17) * 0.9);
    this.flying = null; this.home = null;
  }

  dispose() { this.drop(); this.doppi?.removeFromParent(); this.group.removeFromParent(); this.h.dispose(); }
}
const tmpQ = Q(), tmpQ2 = Q();

function makeBandage(head, eyeY) {
  const g = new THREE.Group(), rx = head.width * 0.445, rz = (head.front - head.back) / 2 - 0.004;
  for (let i = 0; i < 3; i++) {
    const n = 48, pos = [], idx = [], H = 0.02;
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * Math.PI * 2, wob = 0.0012 * Math.sin(a * 5 + i * 2);
      for (const v of [-1, 1]) pos.push(Math.cos(a) * (rx + wob + i * 0.0012), v * H / 2, Math.sin(a) * (rz + wob + i * 0.0012));
      if (k < n) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: ['#f3eee2', '#fbf8f0', '#ece5d6'][i], roughness: 0.95, side: THREE.DoubleSide }));
    m.rotation.set([0.05, -0.05, 0][i], 0, [0.09, -0.07, 0.01][i]); m.position.y = [0.009, -0.007, 0][i]; m.castShadow = true;
    g.add(m);
  }
  return g;
}

/** Yoriq, plastir va ko'karishlar. Koordinatalar metrda, tinch holatdagi yuzga nisbatan. Qon yo'q. */
function drawFace(g, at, { level, eyeY, top, front }) {
  const pt = (x, dy) => at(x, eyeY + dy, front - 0.012 - Math.abs(x) * 0.4);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const crack = (x, dy, ang, len, w) => {
    let [px, py] = pt(x, dy);
    const pts = [[px, py]], branches = [];
    const steps = Math.max(3, Math.round(len / 17));
    for (let i = 0; i < steps; i++) {
      const a = ang + (rnd() - 0.5) * 1.5;
      px += Math.cos(a) * len / steps; py += Math.sin(a) * len / steps; pts.push([px, py]);
      if (i && rnd() < 0.5 && len > 50) branches.push([px, py, ang + (rnd() < 0.5 ? 1 : -1) * (0.7 + rnd() * 0.6), len * 0.35, w * 0.6]);
    }
    // chinni yorig'i: och hoshiya + to'q chiziq
    for (const [style, off, k] of [['rgba(255,244,228,.75)', 2.2, 1.25], ['#38211a', 0, 1]]) {
      g.beginPath();
      for (let i = 0; i < pts.length - 1; i++) {
        const [x1, y1] = pts[i], [x2, y2] = pts[i + 1], t1 = w * k * (1 - i / pts.length), t2 = w * k * (1 - (i + 1) / pts.length), nx = -(y2 - y1), ny = x2 - x1, l = Math.hypot(nx, ny) || 1;
        g.moveTo(x1 + nx / l * t1 + off, y1 + ny / l * t1 + off); g.lineTo(x2 + nx / l * t2 + off, y2 + ny / l * t2 + off);
        g.lineTo(x2 - nx / l * t2 + off, y2 - ny / l * t2 + off); g.lineTo(x1 - nx / l * t1 + off, y1 - ny / l * t1 + off); g.closePath();
      }
      g.fillStyle = style; g.fill();
    }
    for (const [bx, by, a, l, bw] of branches) { const s = seed; crackPx(bx, by, a, l, bw); seed = s + 11; }
  };
  const crackPx = (px, py, ang, len, w) => {
    g.beginPath(); g.moveTo(px, py);
    for (let i = 0; i < 4; i++) { const a = ang + (rnd() - 0.5) * 1.3; px += Math.cos(a) * len / 4; py += Math.sin(a) * len / 4; g.lineTo(px, py); }
    g.strokeStyle = '#38211a'; g.lineWidth = Math.max(1.6, w * 1.3); g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke();
  };
  const blotch = (x, dy, r, color, a) => {
    const [cx, cy] = pt(x, dy), gr = g.createRadialGradient(cx, cy, 0, cx, cy, r);
    gr.addColorStop(0, color + a + ')'); gr.addColorStop(0.55, color + a * 0.65 + ')'); gr.addColorStop(1, color + '0)');
    g.fillStyle = gr; g.fillRect(cx - r, cy - r, r * 2, r * 2);
  };
  const plaster = (x, dy, rot, k = 1) => {
    const [cx, cy] = pt(x, dy);
    g.save(); g.translate(cx, cy); g.scale(k, k);
    for (const r of [rot, rot + Math.PI / 2]) {
      g.save(); g.rotate(r); g.shadowColor = 'rgba(60,30,10,.45)'; g.shadowBlur = 7; g.shadowOffsetY = 2;
      g.fillStyle = '#d79a63'; g.beginPath(); g.roundRect(-52, -15, 104, 30, 14); g.fill(); g.shadowColor = 'transparent';
      g.strokeStyle = 'rgba(140,85,45,.55)'; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = 'rgba(140,85,45,.5)'; for (const sx of [-38, -28, 28, 38]) for (const sy of [-6, 6]) { g.beginPath(); g.arc(sx, sy, 1.8, 0, 7); g.fill(); }
      g.restore();
    }
    g.fillStyle = '#ecc597'; g.save(); g.rotate(rot); g.beginPath(); g.roundRect(-15, -13, 30, 26, 4); g.fill(); g.restore();
    g.restore();
  };
  const up = 0.066;
  if (level >= 1) blotch(0.02, 0.058, 70, 'rgba(214,66,48,', 0.42);
  if (level >= 2) { crack(0.024, up, 1.8, 140, 7); crack(0.028, up - 0.006, 0.75, 80, 4.5); }
  if (level >= 3) { blotch(-0.048, -0.028, 74, 'rgba(120,60,140,', 0.36); crack(-0.018, up, 1.45, 165, 7.5); crack(-0.022, up - 0.004, 2.5, 95, 5); }
  if (level >= 2 && level < 4) plaster(level > 2 ? 0.035 : -0.03, level > 2 ? 0.045 : 0.05, 0.6, 0.85);
  if (level >= 4) { blotch(0.031, 0, 92, 'rgba(66,32,92,', 0.62); crack(0.05, 0.03, 0.9, 110, 5.5); plaster(-0.055, -0.045, 0.35, 0.8); }
  if (level >= 5) { crack(0.004, up + 0.01, 1.6, 230, 9); crack(-0.01, 0.05, 2.7, 130, 6); crack(0.01, 0.045, 0.35, 140, 6); crack(0.05, -0.03, 1.2, 80, 4); }
}
