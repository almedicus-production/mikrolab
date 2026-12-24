// Xona yorug'ligini oldindan hisoblash (path tracing, ko'p marta qaytgan yorug'lik bilan).
// Faqat xona geometriyasi (js/room-data.js) o'zgarganda kerak:  node tools/bake.mjs [spp] > lightmap.rgb
// Natija: 1024x512 RGB, sqrt(E / LM_SCALE). Keyin istalgan vosita bilan assets/lightmap.webp ga o'giriladi:
//   ffmpeg -f rawvideo -pix_fmt rgb24 -s 1024x512 -i lightmap.rgb -quality 92 assets/lightmap.webp
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import os from 'node:os';
import { BOXES, MATS, PANELS, WIN, WINDOWS, SUN_DIR, SUN_RAD, SKY, LED, buildFaces, ATLAS, ATLAS_H, LM_SCALE, CEIL } from '../js/room-data.js';

const N = BOXES.length, A = new Float64Array(N * 3), B = new Float64Array(N * 3);
BOXES.forEach((b, i) => { A.set(b.a, i * 3); B.set(b.b, i * 3); });
const lights = [
  ...PANELS.map(([x, z, hx, hz]) => ({ o: [x - hx, CEIL - .012, z - hz], u: [2 * hx, 0, 0], v: [0, 0, 2 * hz], n: [0, -1, 0], L: LED, area: 4 * hx * hz })),
  ...WINDOWS.map(([a, b]) => ({ o: [WIN.x, WIN.y0, a], u: [0, WIN.y1 - WIN.y0, 0], v: [0, 0, b - a], n: [1, 0, 0], L: SKY, area: (WIN.y1 - WIN.y0) * (b - a) })),
];
let hAx = 0, hS = 0, hId = -1;
function hit(ox, oy, oz, dx, dy, dz, tmax, any) {
  const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; let best = tmax; hId = -1;
  for (let i = 0, k = 0; i < N; i++, k += 3) {
    let a = (A[k] - ox) * ix, b = (B[k] - ox) * ix, t0 = a < b ? a : b, t1 = a < b ? b : a, ax = 0;
    a = (A[k + 1] - oy) * iy; b = (B[k + 1] - oy) * iy; let n = a < b ? a : b, f = a < b ? b : a;
    if (n > t0) { t0 = n; ax = 1; } if (f < t1) t1 = f; if (t0 > t1) continue;
    a = (A[k + 2] - oz) * iz; b = (B[k + 2] - oz) * iz; n = a < b ? a : b; f = a < b ? b : a;
    if (n > t0) { t0 = n; ax = 2; } if (f < t1) t1 = f;
    if (t0 > t1 || t0 < 1e-5 || t0 >= best) continue;
    best = t0; hAx = ax; hId = i; if (any) return best;
  }
  if (hId >= 0) hS = (hAx === 0 ? dx : hAx === 1 ? dy : dz) > 0 ? -1 : 1;
  return best;
}
const rnd = Math.random;
// p nuqtadagi (normal n) bevosita yoritilganlik E
function direct(p, n, sun, out) {
  out[0] = out[1] = out[2] = 0;
  for (const l of [lights[(rnd() * lights.length) | 0]]) {
    const a = rnd(), b = rnd();
    const dx = l.o[0] + l.u[0] * a + l.v[0] * b - p[0], dy = l.o[1] + l.u[1] * a + l.v[1] * b - p[1], dz = l.o[2] + l.u[2] * a + l.v[2] * b - p[2];
    const d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2), c1 = (dx * n[0] + dy * n[1] + dz * n[2]) / d, c2 = -(dx * l.n[0] + dy * l.n[1] + dz * l.n[2]) / d;
    if (c1 <= 0 || c2 <= 0) continue;
    hit(p[0], p[1], p[2], dx / d, dy / d, dz / d, d - .002, true);
    if (hId >= 0) continue;
    const k = c1 * c2 / Math.max(d2, .02) * l.area * lights.length;
    for (let i = 0; i < 3; i++) out[i] += l.L[i] * k;
  }
  if (sun) {
    const s = SUN_DIR, j = .012, dx = s[0] + (rnd() - .5) * j, dy = s[1] + (rnd() - .5) * j, dz = s[2] + (rnd() - .5) * j, c = dx * n[0] + dy * n[1] + dz * n[2];
    if (c > 0) { hit(p[0], p[1], p[2], dx, dy, dz, 30, true); if (hId < 0) for (let i = 0; i < 3; i++) out[i] += SUN_RAD[i] * c; }
  }
}
function texel(f, i, j, spp, res) {
  const bx = BOXES[f.bi], sum = [0, 0, 0], e = [0, 0, 0]; let ok = 0;
  for (let s = 0; s < spp; s++) {
    let p = [0, 0, 0], n = [0, 0, 0]; n[f.ax] = f.s;
    p[f.ax] = f.pos + f.s * .0008;
    p[f.u] = bx.a[f.u] + f.lu * Math.min(.999, Math.max(.001, (i + rnd()) / f.w)); p[f.v] = bx.a[f.v] + f.lv * Math.min(.999, Math.max(.001, (j + rnd()) / f.h));
    let inside = false;
    for (let k = 0; k < N && !inside; k++) inside = k !== f.bi && p[0] > A[k * 3] && p[0] < B[k * 3] && p[1] > A[k * 3 + 1] && p[1] < B[k * 3 + 1] && p[2] > A[k * 3 + 2] && p[2] < B[k * 3 + 2];
    if (inside) continue;
    ok++;
    direct(p, n, !bx.noSun, e); sum[0] += e[0]; sum[1] += e[1]; sum[2] += e[2];
    let tr = 1, tg = 1, tb = 1;
    for (let b = 0; b < 5; b++) {
      const ph = rnd() * 6.283185, r2 = rnd(), r = Math.sqrt(r2), z = Math.sqrt(1 - r2), ax = n[0] ? 0 : n[1] ? 1 : 2, d = [0, 0, 0];
      d[ax] = z * n[ax]; d[(ax + 1) % 3] = r * Math.cos(ph); d[(ax + 2) % 3] = r * Math.sin(ph);
      const t = hit(p[0], p[1], p[2], d[0] || 1e-9, d[1] || 1e-9, d[2] || 1e-9, 40, false);
      if (hId < 0) break;
      const m = MATS[BOXES[hId].mat]; tr *= m[0]; tg *= m[1]; tb *= m[2];
      p = [p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t]; const na = hAx, ns = hS; n = [0, 0, 0]; n[na] = ns; p[na] += ns * .0005;
      if (p[0] < WIN.x + .2 && p[0] < -3.39 && !n[0]) { /* deraza ochig'i */ }
      direct(p, n, true, e);
      sum[0] += Math.min(60, e[0]) * tr; sum[1] += Math.min(60, e[1]) * tg; sum[2] += Math.min(60, e[2]) * tb;
      if (b > 1) { const q = Math.max(tr, tg, tb); if (rnd() > q) break; tr /= q; tg /= q; tb /= q; }
    }
  }
  res[0] = ok ? sum[0] / ok : 0; res[1] = ok ? sum[1] / ok : 0; res[2] = ok ? sum[2] / ok : 0; res[3] = ok / spp;
}
if (!isMainThread) {
  const faces = buildFaces(), { spp } = workerData, res = [0, 0, 0, 0];
  parentPort.on('message', k => {
    if (k < 0) process.exit(0);
    const f = faces[k], out = new Float32Array(f.w * f.h * 4);
    for (let j = 0; j < f.h; j++) for (let i = 0; i < f.w; i++) { texel(f, i, j, BOXES[f.bi].id === 'bench' && f.ax === 1 && f.s > 0 ? spp * 3 : spp, res); out.set(res, (j * f.w + i) * 4); }
    parentPort.postMessage({ k, out });
  });
} else {
  const spp = +(process.argv[2] || 128), faces = buildFaces(), img = new Float32Array(ATLAS * ATLAS_H * 3);
  const jobs = faces.map((f, k) => k).sort((a, b) => faces[b].w * faces[b].h - faces[a].w * faces[a].h);
  let left = jobs.length;
  const put = (f, src) => {
    const { w, h } = f, get = (i, j) => (j * w + i) * 4;
    // yaroqsiz (boshqa quti ichidagi) teksellarni qo'shnilaridan to'ldirish
    for (let it = 0; it < 64; it++) {
      let ch = false; const cp = src.slice();
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const o = get(i, j); if (cp[o + 3] > .15) continue; let n = 0, r = 0, g = 0, b = 0;
        for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + c; if (x < 0 || y < 0 || x >= w || y >= h) continue; const q = get(x, y); if (cp[q + 3] > .15) { n++; r += cp[q]; g += cp[q + 1]; b += cp[q + 2]; } }
        if (n) { src[o] = r / n; src[o + 1] = g / n; src[o + 2] = b / n; src[o + 3] = 1; ch = true; }
      }
      if (!ch) break;
    }
    // shovqinni bilateral filtr bilan tekislash
    const tmp = src.slice(), R = 3;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const o = get(i, j), l0 = Math.log(.05 + tmp[o] + tmp[o + 1] + tmp[o + 2]); let W = 0, r = 0, g = 0, b = 0;
      for (let y = Math.max(0, j - R); y <= Math.min(h - 1, j + R); y++) for (let x = Math.max(0, i - R); x <= Math.min(w - 1, i + R); x++) {
        const q = get(x, y), dl = Math.log(.05 + tmp[q] + tmp[q + 1] + tmp[q + 2]) - l0, k = Math.exp(-((x - i) ** 2 + (y - j) ** 2) / 6 - dl * dl / .06);
        W += k; r += tmp[q] * k; g += tmp[q + 1] * k; b += tmp[q + 2] * k;
      }
      src[o] = r / W; src[o + 1] = g / W; src[o + 2] = b / W;
    }
    for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) {
      const q = get(Math.min(w - 1, Math.max(0, i)), Math.min(h - 1, Math.max(0, j))), o = ((f.y + j) * ATLAS + f.x + i) * 3;
      img[o] = src[q]; img[o + 1] = src[q + 1]; img[o + 2] = src[q + 2];
    }
  };
  for (let w = 0; w < os.cpus().length; w++) {
    const W = new Worker(new URL(import.meta.url), { workerData: { spp } });
    const next = () => W.postMessage(jobs.length ? jobs.shift() : -1);
    W.on('message', ({ k, out }) => { put(faces[k], out); next(); if (--left % 50 === 0) console.error('qoldi', left); if (!left) done(); });
    next();
  }
  const done = () => {
    const out = Buffer.alloc(ATLAS * ATLAS_H * 3); let mx = 0;
    for (let i = 0; i < out.length; i++) { mx = Math.max(mx, img[i]); out[i] = Math.min(255, Math.max(0, Math.sqrt(img[i] / LM_SCALE) * 255 + rnd() - .0)); }
    console.error('max E', mx); process.stdout.write(out);
  };
}
