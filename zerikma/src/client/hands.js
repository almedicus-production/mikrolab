// Qo'l va barmoqlar anatomiyasi. Kaft koordinatalari: f — barmoqlar tomon, a — bosh barmoq (ko'rsatkich) tomon,
// p — kaft yuzidan tashqariga. Chap va o'ng qo'l uchun bir xil sonlar ishlatiladi.
import * as THREE from 'three';

const R = Math.PI / 180;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const NAMES = ['Index', 'Middle', 'Ring', 'Pinky'];

/**
 * Holat = 25 son (oraliqlari silliq o'tishi uchun tekis massiv):
 * 4 barmoq × [1-bo'g'im, 2-bo'g'im, 3-bo'g'im bukilishi, yonga burilishi] (daraja), so'ng bosh barmoqning
 * uch bo'lagi yo'nalishi [f, a, p] ×3 — jami 16 + 9.
 */
const pose = (index, middle, ring, pinky, thumb) => [...index, ...middle, ...ring, ...pinky, ...thumb.flat()];

const EASY = [[0.55, 0.72, 0.42], [0.86, 0.42, 0.28], [0.95, 0.12, 0.28]];
const LOCK = [[0.7, 0.42, 0.58], [0.74, -0.3, 0.6], [0.3, -0.95, -0.06]]; // bukilgan barmoqlar ustidan bosadi
export const FINGERS = {
  // stolda bo'shashib yotgan kaft
  dam: pose([5, 21, 13, 5], [8, 24, 14, -1], [11, 27, 15, -7], [13, 29, 16, -14], EASY),
  tosh: pose([82, 104, 44, 0], [86, 105, 46, -3], [88, 104, 46, -6], [90, 102, 46, -10], LOCK),
  qogoz: pose([-3, 5, 3, 7], [-3, 4, 3, 0], [-3, 5, 3, -7], [-4, 7, 4, -16], [[0.5, 0.8, 0.3], [0.72, 0.68, 0.1], [0.82, 0.57, 0.02]]),
  qaychi: pose([0, 5, 3, 13], [2, 5, 3, -11], [86, 104, 46, -6], [88, 102, 46, -10], [[0.74, 0.28, 0.6], [0.62, -0.62, 0.5], [0.16, -0.98, 0.02]]),
  // chertish: o'rta barmoq bosh barmoq uchiga taqalib turadi
  chert: pose([14, 30, 16, 8], [62, 90, 36, -2], [30, 44, 24, -8], [28, 42, 24, -15], [[0.5, 0.32, 0.8], [0.66, -0.48, 0.58], [0.34, -0.93, -0.12]]),
  chertdi: pose([10, 24, 13, 8], [-2, 5, 3, -2], [22, 34, 18, -8], [22, 34, 18, -15], [[0.6, 0.55, 0.58], [0.82, 0.2, 0.53], [0.93, 0, 0.36]]),
  // katta narsani (tarvuz, bosh) changallash
  yoy: pose([8, 18, 12, 14], [9, 19, 12, 1], [10, 20, 13, -12], [10, 22, 13, -25], [[0.42, 0.78, 0.46], [0.62, 0.7, 0.36], [0.72, 0.52, 0.46]]),
};
const GRIP_THUMB = {
  chop: [[0.47, 0.47, 0.72], [0.66, -0.16, 0.73], [0.62, -0.76, 0.2]],
  saw: [[0.48, 0.5, 0.72], [0.68, -0.12, 0.72], [0.66, -0.74, 0.12]],
  slap: [[0.47, 0.52, 0.7], [0.7, -0.02, 0.71], [0.76, -0.6, 0.24]],
};

/** Tinch holatdagi suyaklardan kaft o'lchamlarini oladi. */
export function measureHand(rest, s, { fwd, across, palm }) {
  const W = rest[s + 'Hand'].p, at = (n) => { const v = rest[s + 'Hand' + n].p.clone().sub(W); return V(v.dot(fwd), v.dot(across), v.dot(palm)); };
  const k = rest[s + 'HandMiddle1'].p.distanceTo(W) / 0.106;
  const fingers = NAMES.map((n) => {
    const j = [1, 2, 3].map((i) => at(n + i)), l1 = j[0].distanceTo(j[1]), l2 = j[1].distanceTo(j[2]), d = [j[1].clone().sub(j[0]), j[2].clone().sub(j[1])];
    const yaw = Math.atan2(d[0].y + d[1].y, d[0].x + d[1].x), bend = d.map((v) => Math.atan2(v.z, Math.hypot(v.x, v.y)));
    return { base: j[0], len: [l1, l2, l2 * 1.12], yaw, bend: [bend[0], bend[1], bend[1] + (bend[1] - bend[0]) * 0.55] };
  });
  const t = [1, 2, 3].map((i) => at('Thumb' + i)), td = [t[1].clone().sub(t[0]).normalize(), t[2].clone().sub(t[1]).normalize()];
  return { k, fingers, thumb: [td[0], td[1], td[1].clone().multiplyScalar(1.35).addScaledVector(td[0], -0.35).normalize()], palmH: 0.0225 * k };
}

/** Holatdan har bir barmoq suyagining kaftga nisbatan burilishi. out: { Index1: Quaternion, … } */
export function solveFingers(L, m, c, out, sway = 0) {
  const yawAx = L.yawAx, q = tmp1, u = tmp2;
  NAMES.forEach((n, i) => {
    const f = m.fingers[i], o = i * 4, yaw = c[o + 3] * R;
    let sum = 0;
    for (let s = 0; s < 3; s++) {
      sum += c[o + s] * R + (s === 1 ? sway * Math.sin(L.t * 0.9 + i * 1.3) : 0);
      out[n + (s + 1)].setFromAxisAngle(yawAx, yaw).multiply(q.setFromAxisAngle(L.curl, sum - f.bend[s])).multiply(u.setFromAxisAngle(yawAx, -f.yaw));
    }
  });
  // bosh barmoq: har bo'lak oldingisining burilishini davom ettiradi (teri buralib ketmaydi)
  const prev = tmp3.identity();
  for (let s = 0; s < 3; s++) {
    const d = m.thumb[s], from = V().addScaledVector(L.fwd, d.x).addScaledVector(L.across, d.y).addScaledVector(L.palm, d.z).applyQuaternion(prev);
    const o = 16 + s * 3, to = V().addScaledVector(L.fwd, c[o]).addScaledVector(L.across, c[o + 1]).addScaledVector(L.palm, c[o + 2]).normalize();
    out['Thumb' + (s + 1)].setFromUnitVectors(from, to).multiply(prev);
    prev.copy(out['Thumb' + (s + 1)]);
  }
}
const tmp1 = new THREE.Quaternion(), tmp2 = new THREE.Quaternion(), tmp3 = new THREE.Quaternion();

/**
 * Dastani changallash: har bo'g'im barmoq dastaga tekkuncha bukiladi (robot qo'llaridagi kabi).
 * c, d — dasta o'qidagi nuqta va yo'nalish (kaft koordinatalarida), r — dasta radiusi.
 */
export function gripPose(m, c, d, r, mode) {
  const thick = [0.0088, 0.0072, 0.0052].map((x) => x * m.k), yaw = [2, -2, -6, -10], out = [];
  const near = (p) => { const v = p.clone().sub(c); return v.addScaledVector(d, -v.dot(d)).length(); };
  m.fingers.forEach((f, i) => {
    const y = yaw[i] * R, dir = (a) => V(Math.cos(a) * Math.cos(y), Math.cos(a) * Math.sin(y), Math.sin(a)), ang = [0, 0, 0], max = [70, 105, 62];
    const clear = () => {
      const p = f.base.clone(); let a = 0;
      for (let s = 0; s < 3; s++) {
        a += ang[s] * R; const u = dir(a), rad = r + thick[s] * (1 - i * 0.06) - 0.0012;
        for (let t = s ? 0.12 : 0.35; t <= 1; t += 0.11) if (near(p.clone().addScaledVector(u, f.len[s] * t)) < rad) return false;
        p.addScaledVector(u, f.len[s]);
      }
      return true;
    };
    for (let s = 0; s < 3; s++) { while (ang[s] < max[s]) { ang[s] += 2; if (!clear()) { ang[s] -= 2; break; } } }
    out.push(...ang, yaw[i]);
  });
  return [...out, ...GRIP_THUMB[mode].flat()];
}
