// O'z ko'zimiz bilan ko'rgan zarba: ekran yorig'i, chaqnash va yumilayotgan qovoqlar. 3D ga tegmaydi — oddiy qatlam.
const box = document.getElementById('pain'), canvas = box.querySelector('canvas'), g = canvas.getContext('2d');
let level = 0, hits = [], fresh = null, raf = 0;

const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
/** Shishadagi yoriq: markazdan tarqalgan siniq nurlar va ularni bog'lagan halqalar (0..1 o'lchamda). */
function shatter(seed, x, y, size, rays) {
  const r = rng(seed), arms = [];
  for (let i = 0; i < rays; i++) {
    let a = (i + r() * 0.7) / rays * Math.PI * 2, d = 0; const pts = [[0, 0]], len = size * (0.55 + r() * 0.6);
    while (d < len) { d += size * (0.07 + r() * 0.1); a += (r() - 0.5) * 0.34; pts.push([Math.cos(a) * d, Math.sin(a) * d]); }
    arms.push(pts);
  }
  const webs = [];
  for (let k = 1; k <= 3; k++) for (let i = 0; i < rays; i++) if (r() < 0.62) { const p = arms[i][k], q = arms[(i + 1) % rays][k]; if (p && q) webs.push([p, q]); }
  return { x, y, arms, webs };
}
function draw({ x, y, arms, webs }, alpha) {
  const s = Math.max(canvas.width, canvas.height), X = x * canvas.width, Y = y * canvas.height, px = canvas.width / innerWidth;
  for (const [style, off, k] of [[`rgba(8,10,20,${0.5 * alpha})`, 1.6, 1.5], [`rgba(240,248,255,${0.9 * alpha})`, 0, 1]]) {
    g.strokeStyle = style; g.lineJoin = 'bevel';
    for (const p of arms) for (let i = 1; i < p.length; i++) { g.lineWidth = Math.max(0.6, 2.8 * (1 - i / p.length)) * k * px; g.beginPath(); g.moveTo(X + p[i - 1][0] * s + off, Y + p[i - 1][1] * s + off); g.lineTo(X + p[i][0] * s + off, Y + p[i][1] * s + off); g.stroke(); }
    g.lineWidth = 0.9 * k * px; g.beginPath(); for (const [a, b] of webs) { g.moveTo(X + a[0] * s + off, Y + a[1] * s + off); g.lineTo(X + b[0] * s + off, Y + b[1] * s + off); } g.stroke();
  }
  g.fillStyle = `rgba(230,242,255,${0.1 * alpha})`;
  for (const [a, b] of webs) { g.beginPath(); g.moveTo(X, Y); g.lineTo(X + a[0] * s, Y + a[1] * s); g.lineTo(X + b[0] * s, Y + b[1] * s); g.fill(); }
}
function render() {
  raf = 0;
  const px = Math.min(1.5, devicePixelRatio); canvas.width = innerWidth * px; canvas.height = innerHeight * px;
  for (const h of hits) draw(h, 0.42);
  if (!fresh) return;
  const age = (performance.now() - fresh.t) / 1000, a = age < 0.5 ? 1 : Math.max(0, 1 - (age - 0.5) / 1.6);
  if (a > 0) { draw(fresh.crack, a); raf = requestAnimationFrame(render); } else fresh = null;
}
const CORNERS = [[0.97, 0.3], [0.03, 0.62], [0.9, 0.97], [0.06, 0.1], [0.55, 0.0]];
/** Doimiy izlar — markazni to'smaslik uchun faqat chekkalarda. */
export function setCracks(n) {
  if (n === level) return;
  level = n; hits = CORNERS.slice(0, Math.max(0, n - 1)).map(([x, y], i) => shatter(97 + i * 31, x, y, 0.13 + i * 0.012, 8));
  if (!raf) render();
}
export function pain(power, final) {
  box.style.setProperty('--p', Math.min(1, 0.35 + power * 0.5));
  box.classList.remove('hit'); void box.offsetWidth; box.classList.add('hit');
  if (final && power > 0.7) { fresh = { t: performance.now(), crack: shatter(1 + Math.floor(Math.random() * 1e6), 0.42 + Math.random() * 0.16, 0.16, 0.2 + power * 0.12, 11) }; if (!raf) render(); }
}
/** Qovoqlar: 0 — ochiq, 1 — yumilgan */
export function lids(k) { box.style.setProperty('--lid', k); }
export function calm() { setCracks(0); lids(0); fresh = null; box.classList.remove('hit'); }
addEventListener('resize', () => { if (!raf) render(); });
