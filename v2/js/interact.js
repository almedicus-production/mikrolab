// Tanlash va bosish: sichqoncha (bir bosish) va sensor (1-teginish tanlaydi, 2-si bajaradi)
import * as THREE from 'three';
import { canvas, camera } from './engine.js';
import { items, setGlow, slide, lamp, POS } from './props.js';
import { benchTop } from './room.js';
import { S, resolve, HOLD_POS, restPos, LEFT, name } from './core.js';
import { V, clamp } from './geo.js';
import { hint } from './ui.js';
import { setRing } from './fx.js';
import { sfx } from './audio.js';
import { orbit, zoom, inShot } from './cam.js';
import { world } from './props.js';

const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), plane = new THREE.Plane(V(0, 1, 0), -.10); ray.layers.enableAll();
const follow = HOLD_POS.clone(); let mouse = false, sel = null, selT = 0, hover = null; export const pointer = { get sel() { return sel; } };
const shown = o => { if (!o.visible && !o.userData.hit) return false; for (let q = o.parent; q; q = q.parent) if (!q.visible) return false; return true; };
const under = (o, a) => { for (let q = o; q; q = q.parent) if (q === a) return true; return false; };       // stolda yotgan qalpoqcha narsa ushlaganda xalaqit bermaydi
const ownBase = (o, id) => { const b = items[id].base; if (!b) return false; for (let q = o; q; q = q.parent) if (q === b) return true; return false; };
const roots = [], _w = V(); let candR = 0;
// Nurga yaqin jihozlarnigina qoldiramiz: har sichqoncha harakatida butun sahna uchburchaklarini tekshirmaslik uchun
function aim(x, y) { const r = canvas.getBoundingClientRect(); ptr.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2); ray.setFromCamera(ptr, camera); }
function near(o, rad) { o.getWorldPosition(_w); const d = _w.distanceTo(ray.ray.origin), R = rad + d * candR; return ray.ray.distanceSqToPoint(_w) < R * R; }
function gather(x, y, px) {
  aim(x, y); candR = px * 2 * Math.tan(camera.fov * Math.PI / 360) / innerHeight; roots.length = 0;
  for (const id in items) { const it = items[id]; if ((id !== S.right || !it.base) && near(it.obj, it.rad || .3)) roots.push(it.obj); if (it.base && near(it.base, it.rad || .3)) roots.push(it.base); }
  if (S.left != null && near(lamp.rack, .16)) roots.push(lamp.rack); roots.push(benchTop);
}
function rayAt(x, y) {
  aim(x, y);
  // qo'ldagi narsa kursor ostida bo'lsa ham orqasidagi jihoz tanlanadi
  let held = null; for (const h of ray.intersectObjects(roots, true)) { if (!shown(h.object)) continue; const id = h.object === benchTop || (S.right && under(h.object, lamp.cap)) ? 'bench' : under(h.object, lamp.rack) ? 'rack' : h.object.userData.item; if (id === S.right && !ownBase(h.object, id)) { if (!mouse) return id; held = id; continue; } return id === 'bench' ? held || id : id; } return held;
}
// qo'ldagi narsa kursor ortidan yuradi; ikkala qo'l band bo'lsa — o'ng qo'l joyida turadi
function track(x, y) { aim(x, y); const p = _w; if (mouse && S.left == null && ray.ray.intersectPlane(plane, p)) follow.set(clamp(p.x, -.46, .46), .11, clamp(p.z, -.16, .27)); }
export function pick(x, y, touch) { track(x, y); const R = touch ? [12, 24] : [7]; gather(x, y, R[R.length - 1]);
  let id = rayAt(x, y); if (id && id !== 'bench' && resolve(id)) return id; if (roots.length < 2) return id;
  for (const r of R) for (let k = 0; k < 8; k++) { const q = rayAt(x + Math.cos(k * .785) * r, y + Math.sin(k * .785) * r); const a = q && q !== 'bench' && resolve(q); if (a && !(a.bad && id === 'bench' && S.right)) return q; } return id;
}
export async function doAction(a) { if (!a || S.busy || S.finished) return; if (a.bad) { sfx('tap'); a.run(); return; } S.busy = true; sel = hover = null; canvas.style.cursor = 'default'; hint(a.label); try { await a.run(); } catch (e) { console.error(e); } S.busy = false; hint(''); }
function show(id) { const a = S.busy ? null : resolve(id); hover = id && id !== 'bench' && a && !a.bad ? id : null; if (!S.busy) hint(a ? a.label : '', a?.bad); canvas.style.cursor = a && !a.bad ? 'pointer' : 'default'; return a; }

const P = new Map(); let down = null, pinch = 0, moved = null;               // kursor harakati kadrda bir marta qayta ishlanadi
canvas.addEventListener('pointerdown', e => { P.set(e.pointerId, e); try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* */ } if (P.size === 1) down = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, drag: false }; else { down = null; pinch = dist(); } });
const dist = () => { const [a, b] = [...P.values()]; return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); };
canvas.addEventListener('pointermove', e => {
  if (P.has(e.pointerId)) P.set(e.pointerId, e); if (P.size === 2) { const d = dist(); if (pinch) zoom(pinch / d); pinch = d; return; }
  if (down) { if (!down.drag && Math.hypot(e.clientX - down.x, e.clientY - down.y) > (e.pointerType === 'mouse' ? 6 : 16)) down.drag = true; if (down.drag) { orbit(e.clientX - down.lx, e.clientY - down.ly); down.lx = e.clientX; down.ly = e.clientY; } return; }
  if (e.pointerType === 'mouse' && !S.demo && S.lab) { mouse = true; moved = e; }
});
const up = e => {
  P.delete(e.pointerId); pinch = 0; const d = down; down = null; if (!d || d.drag || e.type === 'pointercancel' || S.demo || !S.lab || S.finished) return;
  if (e.pointerType === 'mouse') { mouse = true; const id = pick(e.clientX, e.clientY); show(id); doAction(resolve(id)); return; }
  mouse = false; const id = pick(e.clientX, e.clientY, true), a = show(id); hover = null; if (S.busy) return;
  if (!a) { sel = null; hint(''); return; } if (a.bad) { sel = null; doAction(a); return; }
  if (id === sel && performance.now() - selT < 8000) { sel = null; doAction(a); return; }
  sel = id; selT = performance.now(); sfx('tap'); if (id === 'bench') { sel = null; doAction(a); return; } hint(a.label + ' — tasdiqlash uchun yana teging');
};
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', e => { e.preventDefault(); if (S.lab) zoom(e.deltaY > 0 ? 1.07 : .935); }, { passive: false }); canvas.addEventListener('contextmenu', e => e.preventDefault());
export function setDemoTarget(id) { sel = id; selT = performance.now() + 1e6; }

// Qo'ldagi narsaning joyi, yonib-o'chish va halqalar
const box = new THREE.Box3(), sz = V(), ct = V();
export function measure() { for (const id in items) { const it = items[id]; it.rad = Math.max(...[it.obj, it.base].filter(Boolean).map(o => { box.makeEmpty(); o.updateMatrixWorld(true); o.traverse(m => { if (m.isMesh) box.expandByObject(m); }); o.getWorldPosition(ct); return V(Math.max(box.max.x - ct.x, ct.x - box.min.x), Math.max(box.max.y - ct.y, ct.y - box.min.y), Math.max(box.max.z - ct.z, ct.z - box.min.z)).length(); })) + .01; box.makeEmpty(); (it.base ? [it.base] : [it.obj]).forEach(o => { const v = o.visible; o.visible = true; o.updateMatrixWorld(true); o.traverse(m => { if (m.isMesh && !m.userData.hit) box.expandByObject(m); }); o.visible = v; }); box.getSize(sz); box.getCenter(ct); it.ring = { c: V(ct.x, 0, ct.z), r: Math.min(.11, Math.max(sz.x, sz.z) * .5 * 1.12 + .004) }; } items.loop.ring.r = .09; items.wash.ring = { c: V(POS.wash.x, 0, POS.wash.z), r: .048 }; }
const tq = new THREE.Quaternion(), T = V();
export function stepInteract(dt, now) {
  if (moved) { const e = moved; moved = null; if (S.busy || S.demo) track(e.clientX, e.clientY); else show(pick(e.clientX, e.clientY)); }
  if (S.left != null) follow.copy(HOLD_POS);
  if (S.right && !S.busy) { const it = items[S.right], at = mouse && !S.demo ? follow : HOLD_POS; restPos(S.right, at, T); T.y += Math.sin(now * 1.7) * .0012; const k = 1 - Math.exp(-dt * 9); it.obj.position.lerp(T, k); it.obj.quaternion.slerp(it.heldQ, k); }
  if (S.left != null && !S.busy) { const o = items['tube' + S.left].obj, k = 1 - Math.exp(-dt * 9); T.copy(LEFT.p); T.y += Math.sin(now * 1.5 + 1) * .001; o.position.lerp(T, k); o.quaternion.slerp(tq.copy(LEFT.q), k); }
  if (sel && now * 1000 - selT > 8000 && selT < now * 1000 + 1e5) { sel = null; }
  const fast = .5 + .5 * Math.sin(now * 9.5), slow = .5 + .5 * Math.sin(now * 5), gid = S.guideId; let n = 0;
  for (const id in items) {
    let g = 0, r = 0; const active = !S.busy || S.demo;
    if (active && sel === id) { g = .15 + .85 * fast; r = .35 + .65 * fast; } else if (S.right === id && !S.busy) { g = .10 + .42 * fast; r = gid === id ? 1 : 0; } else if (active && hover === id) { g = .28; r = .55; } else if (active && gid === id && S.mode === 'train') { g = .05 + .38 * slow; r = .15 + .7 * slow; } else if (S.left != null && id === 'tube' + S.left && !S.busy) g = .06 + .25 * fast;
    const it = items[id]; if (id === 'slide' && !S.slide) g = r = 0; setGlow(it, g);
    if (r && n < 4 && (S.right !== id || (gid === id && S.mode === 'train' && (r = .15 + .7 * slow))) && !(S.left != null && id === 'tube' + S.left)) { let c = it.ring.c, y = .0009, R = it.ring.r; if (id === 'slide') { c = S.right === id ? POS.slide : it.obj.position; y = c.y + .0006; R = .047; } else if (id.startsWith('tube')) { y = .0125; R = .016; } setRing(n++, c.x, y, c.z, R, r * .9); }
  }
  while (n < 4) setRing(n++, 0, 0, 0, 1, 0);
}
