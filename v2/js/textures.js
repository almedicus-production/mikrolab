// Protsedurali teksturalar: hammasi shu yerda, kodda yaratiladi (tashqi rasm fayllari yo'q).
import * as THREE from 'three';
import { MAX_ANISO } from './engine.js';

export function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// Takrorlanadigan (tileable) fBm shovqin, natija 0..1
export function fbm(n, fx, fy, oct = 4, seed = 1, gain = 0.5) {
  const out = new Float32Array(n * n), r = rng(seed); let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++, fx *= 2, fy *= 2, amp *= gain) {
    const g = new Float32Array(fx * fy).map(() => r()); tot += amp;
    for (let y = 0; y < n; y++) {
      const v = y / n * fy, y0 = v | 0, y1 = (y0 + 1) % fy; let ty = v - y0; ty = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < n; x++) {
        const u = x / n * fx, x0 = u | 0, x1 = (x0 + 1) % fx; let tx = u - x0; tx = tx * tx * (3 - 2 * tx);
        const a = g[y0 * fx + x0], b = g[y0 * fx + x1], c = g[y1 * fx + x0], d = g[y1 * fx + x1];
        out[y * n + x] += amp * (a + (b - a) * tx + (c + (d - c) * tx - a - (b - a) * tx) * ty);
      }
    }
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}
export let ANISO = MAX_ANISO;
function finish(t, rep, srgb) {
  t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(rep[0], rep[1]);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = ANISO; t.needsUpdate = true; return t;
}
export function dataTex(n, fn, { rep, srgb = false } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n), p = [0, 0, 0];
  for (let i = 0; i < n * n; i++) { fn(i % n, (i / n) | 0, p, i); im.data[i * 4] = p[0] * 255; im.data[i * 4 + 1] = p[1] * 255; im.data[i * 4 + 2] = p[2] * 255; im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); return finish(new THREE.CanvasTexture(c), rep, srgb);
}
export function normalTex(n, h, strength, opt) {
  const at = (x, y) => h[((y + n) % n) * n + ((x + n) % n)];
  return dataTex(n, (x, y, p) => {
    const dx = (at(x - 1, y) - at(x + 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1);
    p[0] = dx / l * .5 + .5; p[1] = dy / l * .5 + .5; p[2] = 1 / l * .5 + .5;
  }, opt);
}
export function canvasTex(w, h, draw, { srgb = true, rep, hi = 1 } = {}) { // hi — matnli yorliqlar uchun yuqori aniqlik
  const c = document.createElement('canvas'); c.width = w * hi; c.height = h * hi; const g = c.getContext('2d'); if (hi > 1) g.scale(hi, hi); draw(g, w, h); return finish(new THREE.CanvasTexture(c), rep, srgb);
}

const cache = {};
const memo = (k, f) => (...a) => cache[k + a] || (cache[k + a] = f(...a));

// Stol usti: mayda donador epoksid
export const benchTex = memo('bench', () => {
  const n = 512, a = fbm(n, 6, 6, 5, 3), r = rng(9), sp = new Float32Array(n * n);
  for (let i = 0; i < 9000; i++) { const x = (r() * n) | 0, y = (r() * n) | 0, v = r() < .62 ? .45 + r() * .6 : -.35 - r() * .35; sp[y * n + x] = v; if (r() < .35) sp[y * n + (x + 1) % n] = v * .8; if (r() < .25) sp[((y + 1) % n) * n + x] = v * .7; }
  const map = dataTex(n, (x, y, p, i) => { const v = .40 + (a[i] - .5) * .035 + sp[i] * .13; p[0] = v * 1.0; p[1] = v * 1.02; p[2] = v * 1.04; }, { rep: [1, 1], srgb: true });
  const sm = fbm(n, 5, 5, 5, 17), sc = new Float32Array(n * n);
  for (let k = 0; k < 90; k++) { let x = r() * n, y = r() * n, an = r() * 6.28; const L = 20 + r() * 120, w = r() * .5; for (let s = 0; s < L; s++) { sc[((y | 0) + n) % n * n + ((x | 0) + n) % n] = w; x += Math.cos(an); y += Math.sin(an); an += (r() - .5) * .02; } }
  const rough = dataTex(n, (x, y, p, i) => { const v = .30 + (sm[i] - .35) * .32 + sc[i] * .3 + (sp[i] ? .06 : 0); p[0] = 1; p[1] = Math.max(.12, Math.min(1, v)); p[2] = 0; }, { rep: [1, 1] });
  return { map, rough };
});
export const floorTex = memo('floor', () => {
  const n = 512, a = fbm(n, 8, 8, 5, 5), r = rng(4), sp = new Float32Array(n * n);
  for (let i = 0; i < 16000; i++) sp[(r() * n * n) | 0] = r() - .5;
  const j = (x, y) => (x % 256 < 1.5 || y % 256 < 1.5) ? 1 : 0;
  return { map: dataTex(n, (x, y, p, i) => { const t = (((x >> 8) + (y >> 8)) & 1) * .03, v = (.58 + (a[i] - .5) * .2 + sp[i] * .22 + t) * (1 - .45 * j(x, y)); p[0] = v * .98; p[1] = v; p[2] = v; }, { srgb: true }),
    rough: dataTex(n, (x, y, p, i) => { p[0] = 1; p[1] = .24 + a[i] * .22 + j(x, y) * .4; p[2] = 0; }) };
});
export const tileTex = memo('tile', () => {
  const n = 512, r = rng(2), tone = Array.from({ length: 32 }, () => r()), a = fbm(n, 4, 4, 4, 8);
  // g'isht terish usulidagi oq sirlangan plitka 2 x 4
  const cell = (x, y) => { const row = (y / 128) | 0, xx = (x + (row % 2) * 128) % n, cx = (xx / 256) | 0; return [xx % 256, y % 128, row * 2 + cx]; };
  const h = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const [u, v] = cell(x, y), d = Math.min(u, 256 - u, v, 128 - v); h[y * n + x] = Math.min(1, Math.max(0, (d - 2) / 5)) + a[y * n + x] * .25; }
  return { map: dataTex(n, (x, y, p) => { const [u, v, k] = cell(x, y), d = Math.min(u, 256 - u, v, 128 - v), g = d < 2.2 ? .62 : .90 + tone[k] * .045; p[0] = g * .985; p[1] = g; p[2] = g * .995; }, { srgb: true }), normal: normalTex(n, h, 1.6) };
});
export const paintNormal = memo('paint', () => normalTex(256, fbm(256, 48, 48, 2, 6), .8));
export const brushed = memo('brushed', () => { const h = fbm(256, 2, 128, 2, 12); return { normal: normalTex(256, h, .35), rough: dataTex(256, (x, y, p, i) => { p[0] = 1; p[1] = .55 + h[i] * .5; p[2] = 1; }) }; });
export const cottonNormal = memo('cotton', () => { const a = fbm(256, 10, 10, 5, 31, .72); return { normal: normalTex(256, a, 7), map: dataTex(256, (x, y, p, i) => { const v = .78 + a[i] * .28; p[0] = v; p[1] = v * .992; p[2] = v * .97; }, { srgb: true }) }; });
export const gloveNormal = memo('glove', () => { const a = fbm(256, 40, 40, 3, 21, .7), b = fbm(256, 5, 9, 3, 22); for (let i = 0; i < a.length; i++) a[i] = a[i] * .35 + b[i] * 1.6; return normalTex(256, a, 1.7); });
export const weave = memo('weave', () => { const n = 128, h = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x % 8, v = y % 8, o = ((x >> 3) + (y >> 3)) & 1; h[y * n + x] = o ? Math.sin(u / 8 * Math.PI) : Math.sin(v / 8 * Math.PI) * .9; } return normalTex(n, h, 1.0); });
export const paperNormal = memo('paper', () => normalTex(256, fbm(256, 32, 32, 4, 41, .8), 1.4));
export const knurl = memo('knurl', () => { const n = 128, h = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] = Math.max(Math.abs(((x + y) % 16) / 8 - 1), Math.abs(((x - y + 128) % 16) / 8 - 1)); return normalTex(n, h, 3); });
export const ribs = memo('ribs', () => { const n = 64, h = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] = .5 + .5 * Math.cos(x / n * Math.PI * 2 * 4); return normalTex(n, h, 2.2); });
export const puff = memo('puff', () => {
  const n = 128, a = fbm(n, 4, 4, 4, 51);
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n);
  for (let i = 0; i < n * n; i++) { const x = (i % n) / n * 2 - 1, y = ((i / n) | 0) / n * 2 - 1, r = Math.hypot(x, y), f = Math.max(0, 1 - r), v = Math.max(0, f * f * (3 - 2 * f) * (0.35 + a[i] * 1.2) - .06); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = Math.min(255, v * 255); }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
});

// ---------------- Yorliqlar ----------------
const F = 'Onest, "Segoe UI", system-ui, sans-serif';
export function labelTex({ title, sub = '', band = '#1f6fa8', w = 512, h = 300, note = '', code = '', fit = .9 }) {
  return canvasTex(w, h, g => {
    g.fillStyle = '#f6f4ee'; g.fillRect(0, 0, w, h);
    g.fillStyle = band; g.fillRect(0, 0, w, h * .13);
    g.fillStyle = '#fff'; g.font = `600 ${h * .072}px ${F}`; g.textBaseline = 'middle'; g.fillText('MikroLab', w * .05, h * .068); if (code) { g.textAlign = 'right'; g.fillText(code, w * .95, h * .068); }
    g.textAlign = 'center'; g.fillStyle = '#14202b';
    const lines = title.split('|'); let fs = h * (lines.length > 1 ? .19 : .24);
    g.font = `700 ${fs}px ${F}`; const mw = Math.max(...lines.map(t => g.measureText(t).width)); if (mw > w * fit) { fs *= w * fit / mw; g.font = `700 ${fs}px ${F}`; }
    lines.forEach((t, i) => g.fillText(t, w / 2, h * .38 + (i - (lines.length - 1) / 2) * fs * 1.08));
    g.fillStyle = '#4b5a66'; g.font = `500 ${h * .1}px ${F}`; g.fillText(sub, w / 2, h * .66);
    g.strokeStyle = '#c9c6bd'; g.lineWidth = 2; g.beginPath(); g.moveTo(w * .05, h * .77); g.lineTo(w * .95, h * .77); g.stroke();
    g.fillStyle = '#75818b'; g.font = `500 ${h * .062}px ${F}`; g.textAlign = 'left'; g.fillText(note, w * .05, h * .87);
    const r = rng(title.length * 77 + 5); for (let x = w * .7; x < w * .94;) { const b = 1 + r() * 4; g.fillRect(x, h * .81, b, h * .12); x += b + 1.5 + r() * 3; }
  }, { hi: 2 });
}
// yozilgan (qo'lda) yorliq
export function handLabel(text, w = 256, h = 128, bg = '#f3f0e6') {
  return canvasTex(w, h, g => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = '#b9c6d2'; g.lineWidth = 2; for (const y of [.36, .68]) { g.beginPath(); g.moveTo(8, h * y + 12); g.lineTo(w - 8, h * y + 12); g.stroke(); }
    g.fillStyle = '#1b2c57'; g.textAlign = 'center'; g.textBaseline = 'middle'; const L = text.split('|'); let fs = h * (L.length > 1 ? .3 : .36); g.font = `italic 600 ${fs}px ${F}`; const m = Math.max(...L.map(t => g.measureText(t).width)); if (m > w * .92) { fs *= w * .92 / m; g.font = `italic 600 ${fs}px ${F}`; }
    L.forEach((t, i) => g.fillText(t, w / 2, h / 2 + (i - (L.length - 1) / 2) * fs * 1.15)); }, { hi: 2 });
}
