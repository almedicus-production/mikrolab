// Vaqt bo'yicha animatsiyalar
import * as THREE from 'three';
import { V, smooth } from './geo.js';
const tweens = [];
export const tween = (dur, fn) => new Promise(res => tweens.push({ t: 0, dur, fn, res }));
export const wait = s => tween(s, () => {});
export function stepTweens(dt) { for (let i = tweens.length - 1; i >= 0; i--) { const w = tweens[i]; w.t += dt; const k = Math.min(1, w.t / w.dur); w.fn(k); if (k >= 1) { tweens.splice(i, 1); w.res(); } } }
// Narsani silliq (yoy bo'ylab) ko'chirish. arc — yo'l o'rtasidagi qo'shimcha balandlik
export function moveTo(obj, to, q, dur = .45, arc = 0) {
  const p0 = obj.position.clone(), q0 = obj.quaternion.clone(), q1 = q ? q.clone() : null;
  return tween(dur, k => { const e = smooth(k); obj.position.lerpVectors(p0, to, e); if (arc) obj.position.y += Math.sin(e * Math.PI) * arc; if (q1) obj.quaternion.slerpQuaternions(q0, q1, e); });
}
export function moveTip(obj, tip, target, q, dur = .45, arc = 0) { const Q = q || obj.quaternion; return moveTo(obj, target.clone().sub(tip.clone().applyQuaternion(Q)), q, dur, arc); }
export const dirQ = (x, y, z) => new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(x, y, z).normalize());
