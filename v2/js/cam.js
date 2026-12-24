// Kamera: umumiy ko'rinish (foydalanuvchi biroz bura oladi) va harakat paytidagi yaqin kadrlar
import * as THREE from 'three';
import { V, clamp } from './geo.js';
import { camera, post } from './engine.js';
import { fxState } from './fx.js';
export const view = { yaw: 0, pitch: .378, zoom: 1 };
const HOME = V(0, .083, 0), DIST = .925, cur = { p: V(0, .6, 1.5), t: V(0, .1, -.4) }, want = { p: V(), t: V() }; let shot = null, hold = 0, speed = 3.2;
export function frameShot(pos, target, o = {}) { shot = { p: V(...pos), t: V(...target) }; hold = 1e9; speed = o.speed ?? 3.4; }
export function endShot(delay = .5) { hold = delay; }
export const inShot = () => !!shot;
export function orbit(dx, dy) { view.yaw = clamp(view.yaw - dx * .004, -.75, .75); view.pitch = clamp(view.pitch + dy * .003, .16, 1.15); }
export function zoom(k) { view.zoom = clamp(view.zoom * k, .45, 1.2); }
export function resetView() { view.yaw = 0; view.pitch = .378; view.zoom = 1; }
export const intro = { on: true };
export function stepCam(dt, t) {
  if (shot && (hold -= dt) <= 0) { shot = null; speed = 2.6; }
  const asp = Math.max(1, 1.62 / camera.aspect);
  if (intro.on) { const a = Math.sin(t * .12) * .22; want.p.set(Math.sin(a) * .80 - .12, .30 + .03 * Math.sin(t * .17), Math.cos(a) * .80); want.t.set(-.17 * Math.min(1, camera.aspect / 1.6), .10, -.05); speed = 1.2; }
  else if (shot) { want.p.copy(shot.p); want.t.copy(shot.t); want.p.sub(want.t).multiplyScalar(Math.min(1.35, asp)).add(want.t); }
  else { const d = DIST * view.zoom * Math.min(1.5, asp), cp = Math.cos(view.pitch); want.t.copy(HOME); want.p.set(Math.sin(view.yaw) * cp * d, Math.sin(view.pitch) * d, Math.cos(view.yaw) * cp * d).add(HOME); }
  const k = 1 - Math.exp(-dt * speed); cur.p.lerp(want.p, k); cur.t.lerp(want.t, k);
  camera.position.copy(cur.p); camera.position.x += Math.sin(t * .5) * .0012; camera.position.y += Math.sin(t * .37) * .0009; if (fxState.shake > 0) camera.position.x += Math.sin(t * 60) * .003 * fxState.shake;
  camera.lookAt(cur.t); camera.updateMatrixWorld(); post.focus.value = cur.p.distanceTo(cur.t); post.aper.value = 3 * innerHeight / 768; post.range.value = .75; // jihozlar doim tiniq: faqat 0,75 m dan uzoq fon biroz yumshoq
}
export const settled = () => cur.p.distanceTo(want.p) < .02;
export function snap() { for (let i = 0; i < 80; i++) stepCam(.1, 0); }
