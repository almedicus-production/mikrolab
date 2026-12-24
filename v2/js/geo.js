// Geometriya yordamchilari
import * as THREE from 'three';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const EQ = (x, y, z, o = 'XYZ') => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, o));
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = k => k * k * (3 - 2 * k);
export function mesh(geo, mat, { cast = true, recv = true, pos, rot, name } = {}) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast && !mat.transparent; m.receiveShadow = recv; if (pos) m.position.set(...pos); if (rot) m.rotation.set(...rot); if (name) m.name = name; return m; }
// Silliq profil: [r, y, silliqlik?] — burchaklar mayda radius bilan yumaloqlanadi
export function lathe(pts, seg = 48, rnd = .0012) {
  const out = [];
  pts.forEach((p, i) => {
    const a = pts[i - 1], b = pts[i + 1]; if (!a || !b || p[2] === 0) { out.push(new THREE.Vector2(p[0], p[1])); return; }
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), r = Math.min(p[2] ?? rnd, la * .45, lb * .45);
    const A = [p[0] + (a[0] - p[0]) / la * r, p[1] + (a[1] - p[1]) / la * r], B = [p[0] + (b[0] - p[0]) / lb * r, p[1] + (b[1] - p[1]) / lb * r];
    for (let k = 0; k <= 4; k++) { const t = k / 4, u = 1 - t; out.push(new THREE.Vector2(u * u * A[0] + 2 * u * t * p[0] + t * t * B[0], u * u * A[1] + 2 * u * t * p[1] + t * t * B[1])); }
  });
  return new THREE.LatheGeometry(out, seg);
}
export function rrect(w, d, r, n = 6) { const p = []; for (const [cx, cy, a] of [[w / 2 - r, d / 2 - r, 0], [-w / 2 + r, d / 2 - r, 1], [-w / 2 + r, -d / 2 + r, 2], [w / 2 - r, -d / 2 + r, 3]]) for (let i = 0; i <= n; i++) { const t = (a + i / n) * Math.PI / 2; p.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); } return p; }
// Yumaloq to'rtburchak halqalarni bir-biriga ulash (lotok, quti, ...): rings = [[w, d, r, y], ...]
export function loft(rings, { capStart = false, capEnd = false } = {}) {
  const pos = [], idx = [], uv = []; let n = 0;
  rings.forEach(([w, d, r, y], k) => { const p = rrect(w, d, r); n = p.length; p.forEach(([x, z], i) => { pos.push(x, y, z); uv.push(i / n, k / rings.length); }); });
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n, c = a + n, d = b + n; idx.push(a, c, b, b, c, d); }
  const cap = (k, up) => { const [w, d, , y] = rings[k], c = pos.length / 3; pos.push(0, y, 0); uv.push(.5, .5); const base = pos.length / 3; for (let i = 0; i < n; i++) { const o = (k * n + i) * 3; pos.push(pos[o], pos[o + 1], pos[o + 2]); uv.push(pos[o] / w + .5, pos[o + 2] / d + .5); } for (let i = 0; i < n; i++) { const a = base + i, b = base + (i + 1) % n; idx.push(...(up ? [c, b, a] : [c, a, b])); } };
  if (capStart) cap(0, false); if (capEnd) cap(rings.length - 1, true);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export const tube = (pts, r, seg = 40, rs = 12) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), seg, r, rs);
export function noisy(geo, amp, f = 60, seed = 1) { const p = geo.attributes.position, v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = Math.sin(v.x * f + seed) * Math.cos(v.y * f * 1.3 + seed * 2) + Math.sin(v.z * f * 1.7 + v.x * f * .6) * .7 + Math.sin((v.x + v.y + v.z) * f * 3.1) * .35; const l = Math.hypot(v.x, v.z) || 1; p.setXYZ(i, v.x + v.x / l * n * amp, v.y + n * amp * .3, v.z + v.z / l * n * amp); } geo.computeVertexNormals(); return geo; }
