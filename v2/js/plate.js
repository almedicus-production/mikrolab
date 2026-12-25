// 5–8, 11-ishlar: Petri kosachasi, koloniyalar, o'sish, antibiotik zonalari va lizotsim.
// Manba: TTA "Laboratoriya ishlari" (2019). Zonalar chegaralari o'quv maqsadida soddalashtirilgan (CLSI ga yaqin).
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Koloniya ko'rinishi (GPA, 37°C, 24 soat)
export const COLONY = {
  sa: { name: `Staphylococcus aureus`, desc: `oltin-sariq, qavariq, yaltiroq, chetlari tekis, 1–2 mm`, col: [226, 170, 46], r: 0.8, cat: true, ox: false },
  ec: { name: `Escherichia coli`, desc: `kulrang-oq, nam, biroz yassi, yarim shaffof, 2–3 mm`, col: [214, 207, 186], r: 1.3, cat: true, ox: false },
  pa: { name: `Pseudomonas aeruginosa`, desc: `yassi, chetlari notekis, yashil pigment muhitga tarqaladi`, col: [176, 196, 132], r: 1.4, cat: true, ox: true },
  bs: { name: `Havo mikroflorasi (bacillalar)`, desc: `quruq, burishgan, oq-xira`, col: [228, 226, 214], r: 2.2 },
  mold: { name: `Mog'or zamburug'i`, desc: `paxtasimon, kulrang-yashil`, col: [120, 140, 110], r: 3.2 },
  ml: { name: `Micrococcus lysodeikticus`, desc: `limon-sariq, dumaloq, yaltiroq`, col: [230, 212, 96], r: 1.0, cat: true, ox: true },
};

// Antibiotiklar: zona diametri (mm) turlar bo'yicha; R ≤ r, S ≥ s, oralig'i — I (o'rtacha)
export const ABX = [
  { id: 'PEN', name: `Penitsillin`, r: 28, s: 29, zone: { sa: 12, ec: 0, pa: 0 } },
  { id: 'AMP', name: `Ampitsillin`, r: 13, s: 17, zone: { sa: 14, ec: 11, pa: 0 } },
  { id: 'CIP', name: `Siprofloksatsin`, r: 15, s: 21, zone: { sa: 25, ec: 31, pa: 27 } },
  { id: 'GEN', name: `Gentamitsin`, r: 12, s: 15, zone: { sa: 21, ec: 19, pa: 17 } },
  { id: 'TET', name: `Tetratsiklin`, r: 14, s: 19, zone: { sa: 24, ec: 16, pa: 9 } },
  { id: 'ERY', name: `Eritromitsin`, r: 13, s: 23, zone: { sa: 18, ec: 0, pa: 0 } },
];
export const sir = (a, d) => d <= a.r ? 'R' : d >= a.s ? 'S' : 'I';
export const SIR_NAME = { S: `Sezgir`, I: `O'rtacha`, R: `Chidamli` };
const HEXA_R = 22; // disklar markazdan 22 mm da
export const hexaPos = i => { const a = -Math.PI / 2 + i * Math.PI / 3; return [Math.cos(a) * HEXA_R, Math.sin(a) * HEXA_R]; };

export function newPlate() {
  return { where: 'bench', lid: 'closed', streaks: [], sp: [], lawn: null, lawnT: 0, disks: false, diskT: 0, airMin: 0, openT: 0,
    loopContam: false, pinsetContam: false, incubH: 0, inverted: false, col: null, zones: null, seed: (Math.random() * 1e9) | 0,
    lysoDisk: null, lysoZone: 0, overlay: null, plaques: null };
}

// Inkubatsiya vaqtiga qarab o'sish koeffitsienti
export const growF = h => h <= 0 ? 0 : h < 10 ? 0.25 : h < 16 ? 0.6 : h <= 30 ? 1 : 1.35;

// Shtrix sektorlari: zigzag yo'llar (mm, markaz 0)
function sectorPath(i, n = 9) {
  const ac = [-Math.PI / 2, Math.PI / 6, Math.PI * 5 / 6][i % 3], pts = [];
  for (let j = 0; j <= n; j++) { const t = j / n, a = ac + (t - 0.5) * 1.5, r = j % 2 ? 39 : 16; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  return pts;
}
function along(pts, u) {
  const seg = pts.length - 1, f = u * seg, k = Math.min(seg - 1, Math.floor(f)), t = f - k;
  return [pts[k][0] + (pts[k + 1][0] - pts[k][0]) * t, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * t];
}

// Inkubatsiyadan keyin o'sishni hisoblash
export function grow(P) {
  const r = rng(P.seed), g = growF(P.incubH), col = [], bands = [];
  const pickSp = () => P.sp[(r() * P.sp.length) | 0];
  if (g > 0) {
    P.streaks.forEach((s, i) => {
      const path = sectorPath(i);
      if (s.dens > 0.35) bands.push({ path, sp: P.sp.slice(), w: 2.6 + s.dens * 1.5 });
      const n = Math.round(Math.min(1, s.dens) * (s.dens > 0.35 ? 60 : 650));
      for (let k = 0; k < n; k++) {
        const [x, y] = along(path, r()), sp = pickSp();
        col.push({ x: x + (r() - 0.5) * 2.4, y: y + (r() - 0.5) * 2.4, sp, r: COLONY[sp].r * g * (0.75 + r() * 0.5) });
      }
      if (P.loopContam && i === 0) for (let k = 0; k < 4; k++) { const [x, y] = along(path, r()); col.push({ x, y, sp: 'bs', r: COLONY.bs.r * g }); }
    });
    // havodan tushgan mikroblar: qopqoq uzoq ochiq qolsa
    const air = Math.floor(P.airMin / 2.5) + (P.pinsetContam ? 2 : 0);
    for (let k = 0; k < air; k++) {
      const a = r() * 6.28, d = Math.sqrt(r()) * 40, sp = r() < 0.4 ? 'mold' : 'bs';
      col.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, sp, r: COLONY[sp].r * g * (0.7 + r() * 0.6), air: true });
    }
  }
  // alohida koloniyalar: qo'shnisiga tegmaydi
  col.forEach(c => {
    c.iso = !c.air && col.every(o => o === c || Math.hypot(o.x - c.x, o.y - c.y) > o.r + c.r + 0.8)
      && bands.every(b => b.path.every(p => Math.hypot(p[0] - c.x, p[1] - c.y) > b.w + 2));
  });
  P.col = col; P.bands = bands;
  if (P.overlay) {
    const o = P.overlay, f = P.incubH >= 10 ? 1 : 0;
    if (f) {
      const exp = PHAGE_EXPECT(o.titer, o.d) * (o.contam ? 1.35 : 1);
      if (exp > 180) { o.confluent = true; P.plaques = []; }
      else {
        o.confluent = false;
        const n = Math.max(0, Math.round(exp + (r() - 0.5) * Math.sqrt(Math.max(1, exp)) * 2));
        const pl = [];
        for (let i = 0; i < n; i++) {
          for (let t = 0; t < 40; t++) {
            const a = r() * 6.283, rad = Math.sqrt(r()) * 40, x = Math.cos(a) * rad, y = Math.sin(a) * rad;
            const rr2 = 1.1 + r() * 0.9;
            if (pl.every(q => Math.hypot(q.x - x, q.y - y) > q.r + rr2 + 0.6)) { pl.push({ x, y, r: rr2 }); break; }
          }
        }
        P.plaques = pl;
      }
    }
  }
  if (P.lysoDisk && P.lawn === 'ml') {
    const f = P.incubH >= 16 ? (P.incubH > 30 ? 0.94 : 1) : 0;
    const base = P.lysoDisk.kind === 'saliva' ? LYSO_ZONE(P.lysoDisk.act) : 7;
    P.lysoZone = f ? Math.max(6, Math.round((base + (r() - 0.5) * 1.4) * (P.lysoDisk.dry ? 0.6 : 1))) : 0;
  }
  if (P.lawn) {
    const f = P.incubH >= 16 ? (P.incubH > 30 ? 0.92 : 1) : 0;
    P.zones = ABX.map(a => { const z = a.zone[P.lawn] || 0; return z ? Math.max(6, Math.round(z * f + (r() - 0.5) * 2)) : 0; });
  }
  return P;
}
export const isoCount = P => (P.col || []).filter(c => c.iso && c.sp !== 'bs' && c.sp !== 'mold').length;

// ---------------- Kosachani chizish (3D tekstura va ko'rish oynasi uchun) ----------------
const rgb = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export function drawPlate(g, S, P, opt = {}) {
  const k = S / 2 / 48, C = S / 2, X = x => C + x * k, rr = v => v * k;
  g.clearRect(0, 0, S, S);
  if (opt.bg) { g.fillStyle = opt.bg; g.fillRect(0, 0, S, S); }
  // agar
  const ag = g.createRadialGradient(C - rr(10), C - rr(12), rr(4), C, C, rr(45));
  ag.addColorStop(0, '#efdca6'); ag.addColorStop(0.8, '#e2c98a'); ag.addColorStop(1, '#cfb06c');
  g.fillStyle = ag; g.beginPath(); g.arc(C, C, rr(45), 0, 7); g.fill();
  const gf = growF(P.incubH);
  // yangi ekilgan iz (o'smagan)
  if (!gf) {
    g.lineCap = 'round'; g.lineJoin = 'round';
    P.streaks.forEach((s, i) => { const p = sectorPath(i); g.beginPath(); p.forEach(([x, y], j) => j ? g.lineTo(X(x), X(y)) : g.moveTo(X(x), X(y))); g.lineWidth = rr(0.8); g.strokeStyle = 'rgba(255,255,255,0.35)'; g.stroke(); });
    if (P.lawn) { g.fillStyle = 'rgba(255,255,255,0.08)'; g.beginPath(); g.arc(C, C, rr(43), 0, 7); g.fill(); }
  }
  // gazon
  if (P.lawn && gf) {
    const c = COLONY[P.lawn].col;
    g.save(); g.beginPath(); g.arc(C, C, rr(43.5), 0, 7); g.clip();
    g.fillStyle = rgb(c, 0.45 + 0.4 * Math.min(1, gf)); g.fillRect(0, 0, S, S);
    const r = rng(P.seed + 3);
    for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '120,100,60'},${0.06 + r() * 0.08})`; g.fillRect(X((r() * 2 - 1) * 44), X((r() * 2 - 1) * 44), rr(0.6), rr(0.6)); }
    // to'siq zonalari: agar ochiq ko'rinadi
    if (P.disks && P.zones) P.zones.forEach((z, i) => {
      if (z <= 6) return; const [x, y] = hexaPos(i);
      const zg = g.createRadialGradient(X(x), X(y), rr(z / 2 - 1.2), X(x), X(y), rr(z / 2 + 0.6));
      zg.addColorStop(0, 'rgba(232,206,142,1)'); zg.addColorStop(1, 'rgba(232,206,142,0)');
      g.fillStyle = zg; g.beginPath(); g.arc(X(x), X(y), rr(z / 2 + 0.6), 0, 7); g.fill();
    });
    g.restore();
  }
  // yaxlit o'sish chiziqlari
  if (gf && P.bands) {
    g.lineCap = 'round'; g.lineJoin = 'round';
    P.bands.forEach(b => {
      const c = b.sp.length > 1 ? [236, 214, 160] : COLONY[b.sp[0]].col;
      g.beginPath(); b.path.forEach(([x, y], j) => j ? g.lineTo(X(x), X(y)) : g.moveTo(X(x), X(y)));
      g.lineWidth = rr(b.w * gf + 0.6); g.strokeStyle = 'rgba(150,120,60,0.45)'; g.stroke();
      g.lineWidth = rr(b.w * gf); g.strokeStyle = rgb(c, 0.97); g.stroke();
      g.lineWidth = rr(b.w * gf * 0.45); g.strokeStyle = 'rgba(255,255,240,0.25)'; g.stroke();
    });
  }
  // koloniyalar
  if (gf && P.col) for (const c of P.col) {
    const x = X(c.x), y = X(c.y), R = Math.max(0.6, rr(c.r)), col = COLONY[c.sp].col;
    if (c.sp === 'pa') { const h = g.createRadialGradient(x, y, R, x, y, R * 3); h.addColorStop(0, 'rgba(90,150,80,0.35)'); h.addColorStop(1, 'rgba(90,150,80,0)'); g.fillStyle = h; g.beginPath(); g.arc(x, y, R * 3, 0, 7); g.fill(); }
    if (c.sp === 'mold') {
      for (let i = 0; i < 3; i++) { g.fillStyle = rgb(i ? [235, 236, 226] : col, i ? 0.35 : 0.85); g.beginPath(); g.arc(x, y, R * (1 - i * 0.18) + (i ? R * 0.25 : 0), 0, 7); g.fill(); }
      continue;
    }
    const gr = g.createRadialGradient(x - R * 0.35, y - R * 0.4, R * 0.05, x, y, R);
    const hi = c.sp === 'sa' ? 0.9 : c.sp === 'bs' ? 0.15 : 0.5;
    gr.addColorStop(0, `rgba(255,255,245,${hi})`); gr.addColorStop(0.35, rgb(col, 0.95)); gr.addColorStop(0.9, rgb(col.map(v => v * 0.86), 0.95)); gr.addColorStop(1, rgb(col, 0));
    g.fillStyle = gr; g.beginPath();
    if (c.sp === 'bs' || c.sp === 'pa') { for (let i = 0; i <= 14; i++) { const a = i / 14 * 6.283, q = R * (0.82 + 0.18 * Math.sin(i * 2.7 + c.x)); i ? g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) : g.moveTo(x + q, y); } }
    else g.arc(x, y, R, 0, 7);
    g.fill();
  }
  // Bakteriofag: yarim suyuq agar qatlami va negativ koloniyalar (o'lik dog'lar)
  if (P.overlay) {
    const o = P.overlay, gf2 = P.incubH >= 10 ? 1 : 0;
    g.save(); g.beginPath(); g.arc(C, C, rr(43.5), 0, 7); g.clip();
    if (!gf2) { g.fillStyle = 'rgba(236,228,200,0.35)'; g.fillRect(0, 0, S, S); }
    else if (o.confluent) { g.fillStyle = 'rgba(228,208,160,0.9)'; g.fillRect(0, 0, S, S); }
    else {
      g.fillStyle = 'rgba(226,220,196,0.92)'; g.fillRect(0, 0, S, S);
      const r2 = rng(P.seed + 11);
      for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(${r2() < 0.5 ? '255,255,255' : '130,118,86'},${0.05 + r2() * 0.07})`; g.fillRect(X((r2() * 2 - 1) * 44), X((r2() * 2 - 1) * 44), rr(0.6), rr(0.6)); }
      (P.plaques || []).forEach(q => {
        const pg = g.createRadialGradient(X(q.x), X(q.y), 0, X(q.x), X(q.y), rr(q.r));
        pg.addColorStop(0, 'rgba(203,170,98,1)'); pg.addColorStop(0.8, 'rgba(206,174,104,0.97)'); pg.addColorStop(1, 'rgba(210,180,112,0)');
        g.fillStyle = pg; g.beginPath(); g.arc(X(q.x), X(q.y), rr(q.r), 0, 7); g.fill();
        g.strokeStyle = 'rgba(146,120,58,0.30)'; g.lineWidth = Math.max(1, rr(0.22)); // tiniq dog'ning cheti
        g.beginPath(); g.arc(X(q.x), X(q.y), rr(q.r * 0.88), 0, 7); g.stroke();
      });
    }
    g.restore();
  }
  // Lizotsim diski va o'sishdan to'xtagan zona
  if (P.lysoDisk) {
    if (P.lysoZone > 6) {
      const R0 = P.lysoZone / 2;
      const zg = g.createRadialGradient(C, C, rr(R0 - 0.5), C, C, rr(R0 + 0.5));
      zg.addColorStop(0, 'rgba(222,194,126,1)'); zg.addColorStop(0.75, 'rgba(222,194,126,0.92)'); zg.addColorStop(1, 'rgba(222,194,126,0)');
      g.fillStyle = zg; g.beginPath(); g.arc(C, C, rr(R0 + 0.5), 0, 7); g.fill();
      g.strokeStyle = 'rgba(150,120,60,0.25)'; g.lineWidth = Math.max(1, rr(0.35));
      g.beginPath(); g.arc(C, C, rr(R0), 0, 7); g.stroke();
    }
    g.fillStyle = P.lysoDisk.kind === 'saliva' ? '#fdfdf6' : '#eef0ea';
    g.beginPath(); g.arc(C, C, rr(3), 0, 7); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 1; g.stroke();
  }
  // Hexa disk (romashka)
  if (P.disks) {
    g.lineWidth = rr(2.2); g.strokeStyle = 'rgba(196,176,226,0.95)';
    for (let i = 0; i < 6; i++) { const [x, y] = hexaPos(i); g.beginPath(); g.moveTo(C, C); g.lineTo(X(x), X(y)); g.stroke(); }
    g.fillStyle = '#c9b6e6'; g.beginPath(); g.arc(C, C, rr(5), 0, 7); g.fill();
    g.font = `700 ${rr(2.1)}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle';
    ABX.forEach((a, i) => { const [x, y] = hexaPos(i); g.fillStyle = '#fbfbf7'; g.beginPath(); g.arc(X(x), X(y), rr(3), 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.15)'; g.lineWidth = 1; g.stroke(); g.fillStyle = '#333'; g.fillText(a.id, X(x), X(y)); });
  }
  // shisha cheti
  g.lineWidth = rr(1.6); g.strokeStyle = 'rgba(235,245,255,0.55)'; g.beginPath(); g.arc(C, C, rr(46.2), 0, 7); g.stroke();
}

// ---------------- Kosachani ko'rish oynasi (lupa, koloniya tanlash, lineyka) ----------------
export class PlateView {
  constructor() {
    this.cv = document.getElementById('pcv'); this.ctx = this.cv.getContext('2d');
    this.off = document.createElement('canvas'); this.off.width = this.off.height = this.cv.width;
    this.ruler = { x: -40, y: 30, a: 0 }; this.lens = null; this.sel = null;
    let down = null, drag = null;
    const mm = e => { const b = this.cv.getBoundingClientRect(), k = this.cv.width / b.width, S = this.cv.width; return [((e.clientX - b.left) * k - S / 2) / (S / 2 / 48), ((e.clientY - b.top) * k - S / 2) / (S / 2 / 48), (e.clientX - b.left) * k, (e.clientY - b.top) * k]; };
    this.cv.addEventListener('pointerdown', e => {
      try { this.cv.setPointerCapture(e.pointerId); } catch (_) {} const [x, y, px, py] = mm(e); down = { x, y, px, py };
      if ((this.mode === 'abx' || this.mode === 'lyso') && this.onRuler(x, y)) drag = { dx: x - this.ruler.x, dy: y - this.ruler.y };
      else this.lens = { px, py };
      this.draw();
    });
    this.cv.addEventListener('pointermove', e => {
      if (!down) return; const [x, y, px, py] = mm(e);
      if (drag) { this.ruler.x = x - drag.dx; this.ruler.y = y - drag.dy; } else this.lens = { px, py };
      this.draw();
    });
    this.cv.addEventListener('pointerup', e => {
      const [x, y, px, py] = mm(e);
      if (down && !drag && Math.hypot(px - down.px, py - down.py) < 14 && this.mode !== 'abx' && this.mode !== 'lyso') {
        if (this.mode === 'phage') {
          const q = (this.P.plaques || []).filter(q => Math.hypot(q.x - x, q.y - y) < q.r + 1.2).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
          if (q) { q.marked = !q.marked; this.onPick && this.onPick(q); this.draw(); }
        } else {
          const c = (this.P.col || []).filter(c => Math.hypot(c.x - x, c.y - y) < c.r + 1.5).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
          if (c) { this.sel = c; this.onPick && this.onPick(c); }
        }
      }
      down = null; drag = null; this.lens = null; this.draw();
    });
  }
  onRuler(x, y) {
    const a = -this.ruler.a, dx = x - this.ruler.x, dy = y - this.ruler.y;
    const u = dx * Math.cos(a) - dy * Math.sin(a), v = dx * Math.sin(a) + dy * Math.cos(a);
    return u > -2 && u < 82 && v > -2 && v < 10;
  }
  open(P, mode, onPick) {
    this.P = P; this.mode = mode; this.onPick = onPick; this.sel = null;
    drawPlate(this.off.getContext('2d'), this.off.width, P, { bg: '#16202a' });
    document.getElementById('plate').classList.remove('hidden');
    this.draw();
  }
  close() { document.getElementById('plate').classList.add('hidden'); }
  rotate(d) { this.ruler.a += d; this.draw(); }
  draw() {
    const c = this.ctx, S = this.cv.width, k = S / 2 / 48, X = v => S / 2 + v * k;
    c.drawImage(this.off, 0, 0);
    if (this.mode === 'phage') {
      c.strokeStyle = '#2ec4e8'; c.lineWidth = 2;
      (this.P.plaques || []).forEach(q => { if (!q.marked) return; c.beginPath(); c.arc(X(q.x), X(q.y), (q.r + 1.1) * k, 0, 7); c.stroke(); });
    }
    if (this.sel) { c.strokeStyle = '#2ec4e8'; c.lineWidth = 3; c.beginPath(); c.arc(X(this.sel.x), X(this.sel.y), (this.sel.r + 1.4) * k, 0, 7); c.stroke(); }
    if (this.mode === 'abx' || this.mode === 'lyso') {
      const R = this.ruler; c.save(); c.translate(X(R.x), X(R.y)); c.rotate(R.a);
      c.fillStyle = 'rgba(250,250,255,0.55)'; c.strokeStyle = 'rgba(40,60,90,0.8)'; c.lineWidth = 1.5;
      c.fillRect(0, 0, 80 * k, 8 * k); c.strokeRect(0, 0, 80 * k, 8 * k);
      c.fillStyle = '#1d2a3a'; c.font = `600 ${2.2 * k}px system-ui`; c.textAlign = 'center';
      for (let i = 0; i <= 80; i++) { const h = i % 10 === 0 ? 3.6 : i % 5 === 0 ? 2.5 : 1.5; c.fillRect(i * k - 0.5, 0, 1, h * k); if (i % 10 === 0) c.fillText(i, i * k, 6.6 * k); }
      c.restore();
    }
    if (this.lens) {
      const { px, py } = this.lens, L = 95, cy = Math.max(L + 4, py - 120), z = 2.6;
      c.save(); c.beginPath(); c.arc(px, cy, L, 0, 7); c.clip();
      c.drawImage(this.cv === null ? this.off : this.off, px - L / z, py - L / z, 2 * L / z, 2 * L / z, px - L, cy - L, 2 * L, 2 * L);
      c.restore(); c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 4; c.beginPath(); c.arc(px, cy, L, 0, 7); c.stroke();
    }
  }
}

// ---------------- Baholash ----------------
const mkRows = () => { const rows = []; return { rows, add: (group, text, max, got) => rows.push({ group, text, max, got: clamp(got, 0, max) }) }; };
const safety = (S, v) => { let s = 5; if (v('fire')) s -= 5; if (v('paperFire') || v('diskFire')) s -= 3; if (v('dirtyLoop') || v('dirtyLoopTB')) s -= 2; if (v('waterLamp') || v('lampOn') || v('hotAgar')) s -= 2; return Math.max(0, s); };
const total = rows => Math.round(rows.reduce((a, r) => a + r.got, 0));
const incubPts = (h, full) => h >= 16 && h <= 30 ? full : h > 30 ? full / 2 : h > 0 ? full / 5 : 0;

export function scoreCulture(S) {
  const P = S.plate || newPlate(), f = S.f, v = k => S.viol.some(x => x.key === k), { rows, add } = mkRows(), ex = [];
  const st = P.streaks, between = st.slice(1).filter(s => s.flamed).length;
  const A = `Aseptika`;
  add(A, `Qovuzloq ekishdan oldin cho'g'lantirildi`, 5, f.cultureTaken && !v('loopContam') ? 5 : 0);
  add(A, `Probirka og'zi ochilganda va yopilganda alangadan o'tkazildi`, 5, (f.tubeFlameOpen ? 2.5 : 0) + (f.tubeFlameClose ? 2.5 : 0));
  add(A, `Qovuzloq sovutilib, kultura olindi`, 3, f.cultureTaken && !v('hotLoop') ? 3 : 0);
  add(A, `Kosacha qopqog'i qisqa vaqt ochildi`, 5, !st.length ? 0 : P.airMin <= 2 ? 5 : P.airMin <= 5 ? 2 : 0);
  add(A, `Ishdan keyin qovuzloq cho'g'lantirildi`, 5, f.loopSterileAfter && !v('dirtyLoop') ? 5 : 0);
  add(A, `Kosacha yopildi`, 2, st.length && P.lid === 'closed' ? 2 : 0);
  const B = `Shtrix usulida ekish`;
  add(B, `3 sektorga shtrix qilindi`, 10, st.length >= 3 ? 10 : st.length === 2 ? 5 : st.length ? 2 : 0);
  add(B, `Sektorlar orasida qovuzloq cho'g'lantirildi`, 10, between * 5);
  add(B, `Alohida koloniyalar olindi`, 10, P.col ? (isoCount(P) >= 6 ? 10 : isoCount(P) >= 2 ? 5 : 0) : 0);
  const C = `Inkubatsiya`;
  add(C, `Kosacha to'ntarilib termostatga qo'yildi`, 5, P.incubH > 0 && P.inverted ? 5 : 0);
  add(C, `37°C da 18–24 soat`, 10, incubPts(P.incubH, 10));
  const D = `Kultural xususiyatlar`;
  const A2 = S.plateAns || {}, sp = new Set((P.col || []).map(c => c.sp));
  const isoTrue = isoCount(P) >= 2, contTrue = sp.has('bs') || sp.has('mold');
  add(D, `Alohida koloniyalar bor/yo'qligi to'g'ri baholandi`, 5, S.plateAns && !!A2.iso === isoTrue ? 5 : 0);
  add(D, `Koloniya turlari to'g'ri aniqlandi`, 7, S.plateAns ? ((!!A2.sa === sp.has('sa')) + (!!A2.ec === sp.has('ec'))) * 3.5 : 0);
  add(D, `Begona (havo) koloniyalari to'g'ri baholandi`, 3, S.plateAns && !!A2.contam === contTrue ? 3 : 0);
  const E = `Toza kultura`;
  add(E, `Alohida yotgan koloniya tanlandi (sovuq qovuzloq bilan)`, 5, S.picked ? (S.picked.iso ? (v('hotColony') ? 3 : 5) : 1) : 0);
  add(E, `Qiyshiq agarga ekildi`, 5, f.slant ? 5 : 0);
  add(`Xavfsizlik`, `Texnika xavfsizligi qoidalariga rioya qilindi`, 5, safety(S, v));
  if (!st.length) ex.push(`Kosachaga ekilmadi.`);
  else {
    if (st.length < 3) ex.push(`Faqat ${st.length} ta sektorga ekildi — bakteriyalar suyultirilmadi, alohida koloniyalar kam.`);
    if (st.length > 1 && !between) ex.push(`Sektorlar orasida qovuzloq cho'g'lantirilmadi — har sektorga deyarli bir xil ko'p bakteriya tushdi, koloniyalar bir-biriga qo'shilib o'sdi.`);
    if (P.airMin > 2) ex.push(`Qopqoq ${Math.round(P.airMin)} daqiqa ochiq qoldi — havodan mikroblar va mog'or tushdi (sedimentatsiya).`);
    if (P.loopContam) ex.push(`Qovuzloq sterillanmagan — begona bakteriyalar ekildi.`);
    if (!P.incubH) ex.push(`Kosacha termostatga qo'yilmadi — koloniyalar o'smadi.`);
    else if (P.incubH < 16) ex.push(`Inkubatsiya qisqa (${P.incubH} soat) — koloniyalar juda mayda, xususiyatlarini o'rganib bo'lmaydi.`);
    else if (P.incubH > 30) ex.push(`Inkubatsiya uzoq (${P.incubH} soat) — koloniyalar kattalashib, bir-biriga qo'shilib ketdi.`);
    if (!P.inverted && P.incubH) ex.push(`Kosacha to'ntarilmagan — qopqoqdagi bug' tomchilari agarga tushib, koloniyalarni yoyib yuborishi mumkin.`);
  }
  if (!ex.length) ex.push(`To'g'ri bajarildi: 1-sektorda yaxlit o'sish, 2–3-sektorlarda alohida koloniyalar — ulardan toza kultura ajratib olinadi.`);
  ex.push(`Kosachadagi koloniyalar: ${[...sp].map(s => `${COLONY[s].name} — ${COLONY[s].desc}`).join('; ') || 'yo\'q'}.`);
  return { rows, total: total(rows), explain: ex, truth: [] };
}

export function scoreBiochem(S) {
  const sl = S.slide || {}, f = S.f, v = k => S.viol.some(x => x.key === k), { rows, add } = mkRows(), ex = [];
  const d = sl.disks || [];
  const A = `Tayyorlash`;
  add(A, `Buyum oynachasi yog'sizlantirildi`, 10, sl.degreased ? 10 : 0);
  add(A, `Oynacha ko'prikchaga qo'yildi`, 5, f.onBridge ? 5 : 0);
  add(A, `3% H₂O₂ tomchisi tomizildi`, 10, sl.h2o2 ? 10 : 0);
  const B = `Katalaza testi`;
  add(B, `Qovuzloq oldindan cho'g'lantirildi`, 5, f.cultureTaken && !v('loopContam') ? 5 : 0);
  add(B, `Probirka og'zi alangadan o'tkazildi`, 5, (f.tubeFlameOpen ? 2.5 : 0) + (f.tubeFlameClose ? 2.5 : 0));
  add(B, `E. coli kulturasi H₂O₂ ga aralashtirildi`, 10, sl.catSp === 'ec' ? 10 : sl.catSp ? 4 : 0);
  add(B, `Sovuq qovuzloq ishlatildi (yolg'on pufakchasiz)`, 5, sl.catSp && !v('hotH2O2') ? 5 : 0);
  const C = `Oksidaza testi`;
  add(C, `Pinset bilan 2 ta disk qo'yildi`, 10, d.length >= 2 ? 10 : d.length ? 5 : 0);
  add(C, `1-diskka P. aeruginosa surtildi`, 10, d[0]?.sp === 'pa' ? 10 : 0);
  add(C, `2-diskka E. coli surtildi`, 10, d[1]?.sp === 'ec' ? 10 : 0);
  const D = `Natija`;
  const N = S.noteAns || {};
  const truth = { cat: sl.catSp ? (COLONY[sl.catSp].cat ? '+' : '-') : null, ox1: d[0]?.sp ? (COLONY[d[0].sp].ox ? '+' : '-') : null, ox2: d[1]?.sp ? (COLONY[d[1].sp].ox ? '+' : '-') : null };
  add(D, `Katalaza natijasi to'g'ri yozildi`, 5, truth.cat && N.cat === truth.cat ? 5 : 0);
  add(D, `1-disk oksidaza natijasi to'g'ri`, 5, truth.ox1 && N.ox1 === truth.ox1 ? 5 : 0);
  add(D, `2-disk oksidaza natijasi to'g'ri`, 5, truth.ox2 && N.ox2 === truth.ox2 ? 5 : 0);
  add(`Xavfsizlik`, `Qovuzloq ishdan keyin sterillandi, xavfsizlik qoidalari`, 5, Math.min(safety(S, v), !S.loop.dirty ? 5 : 2));
  if (!sl.h2o2) ex.push(`Vodorod peroksid tomizilmadi — katalaza testi qo'yilmadi.`);
  if (v('hotH2O2')) ex.push(`Qizigan qovuzloq H₂O₂ ga tegdi — qaynashdan pufakchalar chiqdi, bu yolg'on musbat natija beradi.`);
  if (sl.catSp) ex.push(`Katalaza: ${COLONY[sl.catSp].name} — ${COLONY[sl.catSp].cat ? `kislorod pufakchalari ajraldi (musbat): katalaza H₂O₂ ni suv va kislorodga parchalaydi` : `pufakcha yo'q (manfiy)`}.`);
  d.forEach((x, i) => x.sp && ex.push(`Oksidaza, ${i + 1}-disk: ${COLONY[x.sp].name} — ${COLONY[x.sp].ox ? `disk ko'k-binafsha rangga kirdi (musbat): sitoxromoksidaza fenilendiaminni oksidlaydi` : `rang o'zgarmadi (manfiy)`}.`));
  return { rows, total: total(rows), explain: ex.length ? ex : [`Testlar qo'yilmadi.`], truth: [] };
}

export function scoreAbx(S) {
  const P = S.plate || newPlate(), f = S.f, v = k => S.viol.some(x => x.key === k), { rows, add } = mkRows(), ex = [];
  const A = `Gazon usulida ekish`;
  add(A, `Qovuzloq oldindan cho'g'lantirildi`, 5, f.cultureTaken && !v('loopContam') ? 5 : 0);
  add(A, `Probirka og'zi alangadan o'tkazildi`, 5, (f.tubeFlameOpen ? 2.5 : 0) + (f.tubeFlameClose ? 2.5 : 0));
  add(A, `Kultura kosacha yuzasiga gazon qilib ekildi`, 10, P.lawn ? 10 : 0);
  add(A, `Disk qo'yishdan oldin 10 daqiqa kutildi`, 5, P.disks && P.diskT - P.lawnT >= 540 ? 5 : P.disks ? 1 : 0);
  const B = `Antibiotik disklari`;
  add(B, `Pinset alangada zararsizlantirildi`, 10, P.disks && !P.pinsetContam ? 10 : 0);
  add(B, `Hexa disk agar yuzasiga qo'yildi`, 10, P.disks ? 10 : 0);
  add(B, `Qopqoq qisqa vaqt ochildi`, 5, P.disks ? (P.airMin <= 3 ? 5 : P.airMin <= 6 ? 2 : 0) : 0);
  const C = `Inkubatsiya`;
  add(C, `Kosacha to'ntarilib termostatga qo'yildi`, 5, P.incubH > 0 && P.inverted ? 5 : 0);
  add(C, `37°C da 18–24 soat`, 10, incubPts(P.incubH, 10));
  const D = `Zonalarni o'lchash va baholash`;
  const ans = S.abxAns || {};
  ABX.forEach((a, i) => { const z = P.zones ? P.zones[i] : null; add(D, `${a.name} (${a.id}): ${z == null ? '—' : `${z} mm → ${SIR_NAME[sir(a, z)]}`}`, 5, z != null && ans[a.id] === sir(a, z) ? 5 : 0); });
  add(`Xavfsizlik`, `Texnika xavfsizligi qoidalariga rioya qilindi`, 5, safety(S, v));
  if (!P.lawn) ex.push(`Kultura gazon qilib ekilmadi — to'siq zonalari hosil bo'lmaydi.`);
  if (P.lawn && !P.disks) ex.push(`Antibiotik disklari qo'yilmadi.`);
  if (P.disks && P.diskT - P.lawnT < 540) ex.push(`Disklar ekishdan keyin darhol qo'yildi — agar yuzasi hali nam, antibiotik notekis tarqaladi.`);
  if (P.pinsetContam) ex.push(`Pinset alangada zararsizlantirilmadi — kosachaga begona mikroblar tushdi.`);
  if (P.lawn && P.incubH && P.incubH < 16) ex.push(`Inkubatsiya qisqa — gazon zich o'smadi, zonalar chegarasi aniq emas.`);
  if (P.incubH > 30) ex.push(`Inkubatsiya uzoq — zonalar biroz torayib ketdi.`);
  if (P.zones) ex.push(`${COLONY[P.lawn].name}: ` + ABX.map((a, i) => `${a.id} ${P.zones[i]} mm (${SIR_NAME[sir(a, P.zones[i])]})`).join(', ') + `. Chegaralar: R ≤ r mm, S ≥ s mm (jadvalda).`);
  return { rows, total: total(rows), explain: ex.length ? ex : [`Natija yo'q.`], truth: [] };
}


// ---------------- 11-ish: so'lakda lizotsim faolligi (qog'ozli disk usuli) ----------------
// M. lysodeikticus gazoni ustiga so'lak shimdirilgan disk qo'yiladi; lizotsim hujayra
// devorini (peptidoglikan) parchalab, o'sishdan to'xtagan shaffof zona hosil qiladi.
export const LYSO_STD = [
  { mg: 4, lo: 0, hi: 9 }, { mg: 8, lo: 9, hi: 13 }, { mg: 12, lo: 13, hi: 17 },
  { mg: 16, lo: 17, hi: 21 }, { mg: 20, lo: 21, hi: 99 },
];
export const LYSO_ZONE = mg => ({ 4: 7.5, 8: 11, 12: 15, 16: 19, 20: 23 }[mg] || 7);
export const lysoMg = z => (LYSO_STD.find(b => z >= b.lo && z < b.hi) || LYSO_STD[0]).mg;
export const lysoVerdict = mg => mg <= 4 ? `past (himoya kuchsizlangan)` : mg <= 12 ? `me'yorda` : `yuqori`;
export function newLysoAct() { return [4, 8, 12, 16, 20][(Math.random() * 5) | 0]; }

export function scoreLyso(S) {
  const P = S.plate || newPlate(), f = S.f, v = k => S.viol.some(x => x.key === k), { rows, add } = mkRows(), ex = [];
  const A = `Gazon tayyorlash`;
  add(A, `Qovuzloq oldindan cho'g'lantirildi`, 5, f.cultureTaken && !v('loopContam') ? 5 : 0);
  add(A, `Probirka og'zi alangadan o'tkazildi`, 5, (f.tubeFlameOpen ? 2.5 : 0) + (f.tubeFlameClose ? 2.5 : 0));
  add(A, `M. lysodeikticus gazon qilib ekildi`, 10, P.lawn === 'ml' ? 10 : 0);
  add(A, `Qopqoq yopilib, 10 daqiqa xona sharoitida qoldirildi`, 8, P.lysoDisk ? (P.lysoDisk.t - P.lawnT >= 540 ? 8 : 2) : 0);
  const B = `So'lak diski`;
  add(B, `Disk steril pinset bilan olindi`, 10, P.lysoDisk && !P.pinsetContam ? 10 : 0);
  add(B, `Diskka so'lak shimdirildi`, 10, P.lysoDisk ? (P.lysoDisk.kind === 'saliva' ? (P.lysoDisk.dry ? 4 : 10) : 2) : 0);
  add(B, `Disk gazon yuzasiga qo'yildi`, 7, P.lysoDisk ? 7 : 0);
  add(B, `Qopqoq qisqa vaqt ochildi`, 5, P.lysoDisk ? (P.airMin <= 3 ? 5 : P.airMin <= 6 ? 2 : 0) : 0);
  const C = `Inkubatsiya`;
  add(C, `Kosacha to'ntarilib termostatga qo'yildi`, 5, P.incubH > 0 && P.inverted ? 5 : 0);
  add(C, `37°C da 24 soat`, 10, incubPts(P.incubH, 10));
  const D = `O'lchash va xulosa`;
  const a = S.lysoAns || {};
  const zTrue = P.lysoZone || 0;
  add(D, `Zona diametri to'g'ri o'lchandi${zTrue ? ` (${zTrue} mm)` : ''}`, 10, zTrue && a.zone != null && Math.abs(a.zone - zTrue) <= 1.5 ? 10 : zTrue && a.zone != null && Math.abs(a.zone - zTrue) <= 3 ? 5 : 0);
  const mgTrue = zTrue ? lysoMg(zTrue) : null;
  add(D, `Standart jadval bo'yicha mg% aniqlandi${mgTrue != null ? ` (${mgTrue} mg%)` : ''}`, 10, mgTrue != null && a.mg === mgTrue ? 10 : 0);
  add(`Xavfsizlik`, `Texnika xavfsizligi qoidalariga rioya qilindi`, 5, safety(S, v));
  if (P.lawn !== 'ml') ex.push(`M. lysodeikticus gazoni ekilmadi — lizotsim ta'sirini ko'rsatadigan test kulturasi yo'q.`);
  if (P.lysoDisk && P.lysoDisk.kind !== 'saliva') ex.push(`Diskka so'lak shimdirilmadi — nazorat diski atrofida zona hosil bo'lmaydi.`);
  if (P.lysoDisk && P.lysoDisk.dry) ex.push(`Disk yetarli namlanmadi — zona haqiqiy ko'rsatkichdan kichik chiqdi.`);
  if (P.pinsetContam) ex.push(`Pinset zararsizlantirilmadi — diskka begona mikroblar o'tdi.`);
  if (P.lysoDisk && P.lysoDisk.t - P.lawnT < 540) ex.push(`Gazon ekilgandan keyin 10 daqiqa kutilmadi — agar yuzasi nam, disk siljib zona noaniq chiqdi.`);
  if (zTrue) ex.push(`Natija: o'sishdan to'xtagan zona ${zTrue} mm → lizotsim faolligi ${lysoMg(zTrue)} mg% — ${lysoVerdict(lysoMg(zTrue))}. Lizotsim M. lysodeikticus hujayra devoridagi peptidoglikanning β-1,4 bog'ini parchalaydi.`);
  else if (P.lysoDisk) ex.push(`Inkubatsiya qilinmagani uchun zona o'lchanmadi.`);
  return { rows, total: total(rows), explain: ex.length ? ex : [`Natija yo'q.`], truth: [] };
}

// ---------------- 9-ish: T4 bakteriofagi titrini qatlamli agar usulida aniqlash ----------------
// Ketma-ket 10 barobar suyultirish → har suyultirishdan 0,2 ml + E. coli suspenziyasi →
// 0,7% yarim suyuq agarga qo'shib, zich agar ustiga quyiladi (qatlamli agar, Grasia usuli).
// Fag zarrasi bakteriya gazonida yumaloq shaffof "negativ koloniya" (o'lik dog') hosil qiladi.
export const PLATE_VOL = 0.2;              // bir kosachaga ekilgan suyultirilgan fag hajmi, ml
export const PHAGE_EXPECT = (titer, d) => titer * Math.pow(10, -d) * PLATE_VOL;
export const phageTiter = (count, d) => count / PLATE_VOL * Math.pow(10, d);
export const newPhageTiter = () => [1, 2, 4, 5][(Math.random() * 4) | 0] * 1e7;
const SUPD = { 0: '\u2070', 1: '\u00b9', 2: '\u00b2', 3: '\u00b3', 4: '\u2074', 5: '\u2075', 6: '\u2076', 7: '\u2077', 8: '\u2078', 9: '\u2079' };
const sup = n => String(n).split('').map(c => SUPD[c] || c).join('');
export const fmtTiter = t => {
  const e = Math.floor(Math.log10(t)), m = t / Math.pow(10, e);
  return `${(Math.round(m * 10) / 10)}\u00d710${sup(e)} BOE/ml`;
};

export function scorePhage(S) {
  const P = S.plate || newPlate(), f = S.f, v = k => S.viol.some(x => x.key === k), { rows, add } = mkRows(), ex = [];
  const D = S.dil || [], o = P.overlay, ans = S.phageAns || {};
  const made = D.filter(t => t.filled).length;
  const A = `Suyultirish qatori`;
  add(A, `Steril pipetka bilan ishlandi`, 5, f.pipTaken ? 5 : 0);
  add(A, `Fag suspenziyasidan 1 ml olinib 10⁻¹ ga quyildi`, 10, D[0] && D[0].filled ? 10 : 0);
  add(A, `Ketma-ket 10⁻⁶ gacha suyultirildi`, 12, Math.min(12, made * 2));
  add(A, `Har o'tkazishda yangi steril pipetka ishlatildi`, 10, v('pipReuse') ? 0 : made ? 10 : 0);
  const B = `Qatlamli agar`;
  add(B, `E. coli suspenziyasi qo'shildi`, 10, o && o.ecoli ? 10 : 0);
  add(B, `Yarim suyuq agarga qo'shib aralashtirildi`, 8, o ? 8 : 0);
  add(B, `Zich agar ustiga bir tekis quyildi`, 7, o ? (o.spread ? 7 : 3) : 0);
  const C = `Inkubatsiya`;
  add(C, `37°C da 18–24 soat`, 10, incubPts(P.incubH, 10));
  const Dg = `Hisoblash`;
  const trueN = o && !o.confluent ? (P.plaques || []).length : null;
  const good = o && !o.confluent && trueN >= 10 && trueN <= 150;
  add(Dg, `Sanash uchun qulay suyultirish tanlandi`, 8, o ? (good ? 8 : o.confluent ? 0 : trueN > 0 ? 3 : 0) : 0);
  add(Dg, `Negativ koloniyalar to'g'ri sanaldi${trueN != null ? ` (${trueN} ta)` : ''}`, 8,
    trueN != null && ans.count != null && Math.abs(ans.count - trueN) <= Math.max(1, trueN * 0.1) ? 8 : 0);
  const trueT = trueN != null && o ? phageTiter(trueN, o.d) : null;
  add(Dg, `Titr to'g'ri hisoblandi${trueT ? ` (${fmtTiter(trueT)})` : ''}`, 7,
    trueT && ans.titer != null && Math.abs(Math.log10(ans.titer) - Math.log10(trueT)) < 0.35 ? 7 : 0);
  add(`Xavfsizlik`, `Texnika xavfsizligi qoidalariga rioya qilindi`, 5, safety(S, v));
  if (!made) ex.push(`Suyultirish qatori tayyorlanmadi — titrni aniqlab bo'lmaydi.`);
  if (v('pipReuse')) ex.push(`Bitta pipetka bilan bir necha probirkadan material olindi — qoldiq fag keyingi suyultirishga o'tib, natijani oshirib yuboradi.`);
  if (o && !o.ecoli) ex.push(`E. coli suspenziyasi qo'shilmadi — gazon o'smaydi, fag ko'payolmaydi va dog' hosil bo'lmaydi.`);
  if (o && o.confluent) ex.push(`Tanlangan suyultirish (10\u207b${sup(o.d)}) juda kuchsiz — dog'lar qo'shilib ketib uzluksiz lizis berdi, sanab bo'lmaydi. Kuchliroq suyultirishdan eking.`);
  else if (o && trueN === 0) ex.push(`Tanlangan suyultirish (10\u207b${sup(o.d)}) juda kuchli — kosachada dog' yo'q. Pastroq suyultirishdan eking.`);
  else if (o && trueN != null && trueN < 10) ex.push(`Dog'lar juda kam (${trueN} ta) — statistik ishonchsiz. 10–150 oralig'i qulay.`);
  if (trueT) ex.push(`Hisob: ${trueN} ta negativ koloniya ÷ ${PLATE_VOL} ml × 10${sup(o.d)} = ${fmtTiter(trueT)}. Bitta dog' bitta tirik fag zarrasidan (BOE — bosh o'choq birligi) hosil bo'ladi.`);
  return { rows, total: total(rows), explain: ex.length ? ex : [`Natija yo'q.`], truth: [] };
}
