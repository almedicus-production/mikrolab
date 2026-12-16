// MikroLab — mikroskop ko'rish maydoni (yorug' maydon, immersion tizimi)

function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SCALE = { 10: 1.3, 40: 5, 100: 13 };     // px / µm
const TARGET = { 10: 0.55, 40: 0.585, 100: 0.61 }; // aniq fokus nuqtasi
const DEPTH = { 10: 90, 40: 190, 100: 420 };    // fokus chuqurligi (kichik = sezgir)
const W = 600, C = 300, RAD = 292;

export class MicroscopeView {
  constructor({ onView, onAnswer, onClose }) {
    this.cv = document.getElementById('mcv');
    this.ctx = this.cv.getContext('2d');
    this.off = document.createElement('canvas');
    this.off.width = this.off.height = W;
    this.octx = this.off.getContext('2d');
    this.off2 = document.createElement('canvas'); this.off2.width = this.off2.height = W;
    this.octx2 = this.off2.getContext('2d');
    this.grain = document.createElement('canvas'); this.grain.width = this.grain.height = W;
    { const g = this.grain.getContext('2d'), im = g.createImageData(W, W);
      for (let i = 0; i < im.data.length; i += 4) { const v = 228 + Math.random() * 27 | 0; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
      g.putImageData(im, 0, 0); }
    this.sprites = {};
    this.modal = document.getElementById('microModal');
    this.note = document.getElementById('mnote');
    this.macro = document.getElementById('mMacro');
    this.micro = document.getElementById('mMicro');
    this.light = document.getElementById('mLight');
    this.onView = onView; this.onAnswer = onAnswer; this.onClose = onClose;
    this.obj = 10; this.pan = { x: 0, y: 0 };
    document.querySelectorAll('[data-obj]').forEach(b => b.onclick = () => this.setObj(+b.dataset.obj));
    [this.macro, this.micro, this.light].forEach(el => el.oninput = () => { this.dirty = true; });
    document.getElementById('mClose').onclick = () => this.close();
    document.getElementById('mAnswer').onclick = () => {
      const sel = [...document.querySelectorAll('#mQuiz input:checked')].map(x => x.value);
      if (!sel.length) { this.note.textContent = `Kamida bitta javobni belgilang.`; return; }
      this.onAnswer(sel);
      this.note.textContent = `Xulosa saqlandi. "Yakunlash" tugmasi orqali natijani ko'ring.`;
    };
    let drag = null;
    this.cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, px: this.pan.x, py: this.pan.y }; this.cv.setPointerCapture(e.pointerId); });
    this.cv.addEventListener('pointermove', e => {
      if (!drag) return;
      const k = this.cv.width / this.cv.getBoundingClientRect().width / SCALE[this.obj];
      this.pan.x = Math.max(-100, Math.min(100, drag.px - (e.clientX - drag.x) * k));
      this.pan.y = Math.max(-100, Math.min(100, drag.py - (e.clientY - drag.y) * k));
      this.cellsDirty = true;
    });
    this.cv.addEventListener('pointerup', () => drag = null);
    this.cv.addEventListener('wheel', e => {
      e.preventDefault();
      this.micro.value = Math.max(0, Math.min(1, +this.micro.value - Math.sign(e.deltaY) * 0.01));
      this.dirty = true;
    }, { passive: false });
  }

  open(sample) {
    this.sample = sample;
    this.generate();
    this.modal.classList.remove('hidden');
    this.macro.value = 0.3; this.micro.value = 0.5;
    this.setObj(10);
    this.note.textContent = sample.species.length
      ? `Makrovint bilan tasvirni toping, so'ng mikrovint bilan aniqlang.`
      : sample.onStage ? `Oynachada surtma yo'q.` : `Mikroskop stolida preparat yo'q.`;
    this.running = true;
    const loop = t => { if (!this.running) return; this.render(t / 1000); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  close() { this.running = false; this.modal.classList.add('hidden'); this.onClose && this.onClose(); }

  setObj(o) {
    this.obj = o;
    document.querySelectorAll('[data-obj]').forEach(b => b.classList.toggle('on', +b.dataset.obj === o));
    if (o === 100 && !this.sample.oil) this.note.textContent = `Immersion yog'siz 100× obyektivda tasvir xira bo'ladi.`;
    this.cellsDirty = true; this.dirty = true;
  }

  generate() {
    const s = this.sample, r = rng(s.seed || 7);
    const g = () => { let u = 0; for (let i = 0; i < 6; i++) u += r(); return (u - 3) / 1.2; };
    const R = 110, cells = [];
    const blobs = s.clumped ? Array.from({ length: 16 }, () => ({ x: (r() * 2 - 1) * R, y: (r() * 2 - 1) * R, s: 3 + r() * 6 })) : null;
    const pos = () => {
      if (blobs) { const b = blobs[(r() * blobs.length) | 0]; return [b.x + g() * b.s, b.y + g() * b.s]; }
      return [(r() * 2 - 1) * R, (r() * 2 - 1) * R];
    };
    const sp = s.species.filter(x => x !== 'bs');
    const share = sp.length ? 1 / sp.length : 0, dens = s.density;
    const ph = () => r() * 6.28;
    const dk = () => s.distorted ? 0.65 + r() * 0.7 : 0.9 + r() * 0.2;
    for (const ct of ['sa', 'nf']) {
    if (sp.includes(ct)) {
      const n = Math.round((ct === 'nf' ? 170 : 240) * share * dens);
      for (let i = 0; i < n; i++) {
        const [cx, cy] = pos(), m = 3 + ((r() * 16) | 0), cl = [[cx, cy]];
        for (let j = 1, tries = 0; j < m && tries < 80; tries++) {
          const b = cl[(r() * cl.length) | 0], a = r() * 6.28;
          const nx = b[0] + Math.cos(a) * 0.95, ny = b[1] + Math.sin(a) * 0.95;
          if (cl.every(c => (c[0] - nx) ** 2 + (c[1] - ny) ** 2 > 0.72)) { cl.push([nx, ny]); j++; }
        }
        const p = ph();
        cl.forEach(c => cells.push({ t: ct, x: c[0], y: c[1], k: dk(), ph: p }));
      }
    } }
    // Mikobakteriyalar: ingichka, biroz egilgan tayoqchalar; ko'pincha 2–5 tadan "jgut" (kord)
    if (sp.includes('mt')) {
      const groups = Math.round(150 * share * dens);
      for (let i = 0; i < groups; i++) {
        const [x0, y0] = pos(), a0 = r() * Math.PI, m = 1 + ((r() * 5) | 0), p = ph();
        let x = x0, y = y0;
        for (let j = 0; j < m; j++) {
          const a = a0 + (r() - 0.5) * 0.9, l = 2.4 + r() * 1.8;
          cells.push({ t: 'mt', x, y, a, l, w: 0.34 + r() * 0.06, k: dk(), ph: p, bow: (r() - 0.5) * 1.1 });
          x += Math.cos(a0) * (l * 0.55) + (r() - 0.5) * 0.7; y += Math.sin(a0) * (l * 0.55) + (r() - 0.5) * 0.7;
        }
      }
    }
    if (sp.includes('ec')) {
      const n = Math.round(1600 * share * dens);
      for (let i = 0; i < n; i++) {
        const [x, y] = pos(), a = r() * Math.PI, l = 1.8 + r() * 0.9;
        cells.push({ t: 'ec', x, y, a, l, w: 0.58 + r() * 0.1, k: dk(), ph: ph() });
        if (r() < 0.15) cells.push({ t: 'ec', x: x + Math.cos(a) * l, y: y + Math.sin(a) * l, a, l: 1.9, w: 0.6, k: dk(), ph: ph() });
      }
    }
    if (sp.includes('kp')) {
      const n = Math.round(1100 * share * dens);
      for (let i = 0; i < n; i++) {
        const [x, y] = pos(), a = r() * Math.PI, l = 1.3 + r() * 0.9;
        cells.push({ t: 'kp', x, y, a, l, w: 0.78 + r() * 0.1, k: dk(), ph: ph() });
        if (r() < 0.3) cells.push({ t: 'kp', x: x + Math.cos(a) * (l + 0.15), y: y + Math.sin(a) * (l + 0.15), a, l: 1.4, w: 0.8, k: dk(), ph: ph() });
      }
    }
    // Korinebakteriyalar: V, "X" va palisad (yonma-yon) joylashuv
    for (const t of ['cd', 'dp']) {
      if (!sp.includes(t)) continue;
      const groups = Math.round(260 * share * dens);
      for (let i = 0; i < groups; i++) {
        const [x0, y0] = pos(), a0 = r() * Math.PI, m = 2 + ((r() * 4) | 0);
        for (let j = 0; j < m; j++) {
          const v = r() < 0.5, a = a0 + (v ? (j % 2 ? 0.5 : -0.5) : (r() - 0.5) * 0.15);
          const l = t === 'cd' ? 2.6 + r() * 1.4 : 1.5 + r() * 0.7;
          const off = v ? 0 : j * 0.75;
          const x = x0 + Math.cos(a) * l / 2 - Math.sin(a0) * off, y = y0 + Math.sin(a) * l / 2 + Math.cos(a0) * off;
          cells.push({ t, x, y, a, l, w: t === 'cd' ? 0.6 : 0.68, k: dk(), ph: ph(), g: t === 'cd' ? (r() < 0.85 ? 2 : 1) : 0 });
        }
      }
    }
    if (sp.includes('ca')) {
      // Candida: yirik oval blastosporalar, kurtaklanish va psevdomitseliy
      const n = Math.round(95 * share * dens);
      for (let i = 0; i < n; i++) {
        const [x, y] = pos();
        cells.push({ t: 'ca', x, y, a: r() * 6.28, l: 5 + r() * 2.8, w: 3.6 + r() * 1.5, bud: r() < 0.55, k: dk(), ph: ph() });
      }
      const ch = Math.max(3, Math.round(13 * share * dens));
      for (let i = 0; i < ch; i++) {
        let [x, y] = pos(), a = r() * 6.28;
        const m = 3 + ((r() * 4) | 0);
        for (let j = 0; j < m; j++) {
          const l = 7.5 + r() * 3.5, w = 2.4 + r() * 0.7;
          cells.push({ t: 'ca', x, y, a, l, w, bud: j === m - 1 && r() < 0.5, k: dk(), ph: ph() });
          a += (r() - 0.5) * 0.3; x += Math.cos(a) * l * 0.8; y += Math.sin(a) * l * 0.8;
        }
      }
    }
    if (s.contaminated) {
      for (let i = 0; i < 14; i++) {
        let [x, y] = pos(); const a = r() * Math.PI, m = 2 + ((r() * 4) | 0), p = ph();
        for (let j = 0; j < m; j++) { cells.push({ t: 'bs', x, y, a, l: 3.6, w: 0.95, k: 1, ph: p }); x += Math.cos(a) * 3.8; y += Math.sin(a) * 3.8; }
      }
    }
    cells.forEach(c => { c.z = r() < 0.22 ? 1 : 0; c.v = 0.78 + r() * 0.4; });
    // Haqiqiy preparat "axlati": bo'yoq cho'kmalari, oqsil pardasi, tolalar
    const RR = R * 1.25;
    this.specks = Array.from({ length: 3000 }, () => ({ x: (r() * 2 - 1) * RR, y: (r() * 2 - 1) * RR, s: 0.12 + r() * 0.45 * (r() < 0.1 ? 3 : 1), a: r() * 6.28 }));
    this.smudges = Array.from({ length: 260 }, () => ({ x: (r() * 2 - 1) * RR, y: (r() * 2 - 1) * RR, s: 3 + r() * 16, o: 0.04 + r() * 0.08 }));
    this.fibers = Array.from({ length: 14 + (r() * 8 | 0) }, () => { let x = (r() * 2 - 1) * RR, y = (r() * 2 - 1) * RR, a = r() * 6.28; const pts = [];
      for (let k = 0; k < 14; k++) { pts.push([x, y]); a += (r() - 0.5) * 0.5; x += Math.cos(a) * 3; y += Math.sin(a) * 3; } return { pts, w: 0.5 + r() * 0.9 }; });
    this.debris = s.distorted ? Array.from({ length: 500 }, () => ({ x: (r() * 2 - 1) * R, y: (r() * 2 - 1) * R, s: 0.3 + r() * 1.2 })) : [];
    this.cells = cells;
    this.cellsDirty = true;
  }

  sprite(col) {
    const key = `${col.r},${col.g},${col.b},${col.a}`;
    if (this.sprites[key]) return this.sprites[key];
    const S = 64, cv = document.createElement('canvas'); cv.width = cv.height = S;
    const g = cv.getContext('2d'), gr = g.createRadialGradient(S * 0.42, S * 0.4, 0, S / 2, S / 2, S / 2);
    const f = (d, a) => `rgba(${Math.max(0, col.r - d) | 0},${Math.max(0, col.g - d) | 0},${Math.max(0, col.b - d) | 0},${Math.min(1, a)})`;
    gr.addColorStop(0, f(-28, col.a * 0.55)); gr.addColorStop(0.55, f(0, col.a * 0.95));
    gr.addColorStop(0.86, f(55, col.a + 0.25)); gr.addColorStop(0.97, f(70, (col.a + 0.2) * 0.6)); gr.addColorStop(1, f(70, 0));
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    return (this.sprites[key] = cv);
  }

  drawCells(t) {
    const s = this.sample, sc = SCALE[this.obj], px = this.pan.x, py = this.pan.y;
    const L0 = this.octx, L1 = this.octx2;
    L0.clearRect(0, 0, W, W); L1.clearRect(0, 0, W, W);
    const fl = s.floating ? 1 : 0;
    const X = c => C + (c.x + fl * Math.sin(t * 1.3 + c.ph) * 1.2 - px) * sc;
    const Y = c => C + (c.y + fl * Math.cos(t * 1.1 + c.ph * 1.7) * 1.2 - py) * sc;
    const sx = v => C + (v - px) * sc, sy = v => C + (v - py) * sc;
    const vis = (x, y, m = 30) => x > -m && x < W + m && y > -m && y < W + m;
    const rgba = (c, a, dk = 0) => `rgba(${Math.max(0, c.r - dk) | 0},${Math.max(0, c.g - dk) | 0},${Math.max(0, c.b - dk) | 0},${Math.min(1, a)})`;
    const ink = s.burri && s.burri.ink;
    // oqsil pardasi / bo'yoq dog'lari (boshqa tekislikda, xira)
    for (const m of this.smudges) {
      const x = sx(m.x), y = sy(m.y), rr = m.s * sc; if (!vis(x, y, rr)) continue;
      const g = L1.createRadialGradient(x, y, 0, x, y, rr);
      const mc = ink ? (m.o > 0.08 ? '20,16,12' : '140,128,112') : '150,110,130', mo = ink ? m.o * 2.2 : m.o;
      g.addColorStop(0, `rgba(${mc},${mo})`); g.addColorStop(1, `rgba(${mc},0)`);
      L1.fillStyle = g; L1.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
    // tolalar (paxta/qog'oz)
    L1.lineCap = L1.lineJoin = 'round';
    for (const f of this.fibers) {
      L1.beginPath(); f.pts.forEach(([a, b], i) => i ? L1.lineTo(sx(a), sy(b)) : L1.moveTo(sx(a), sy(b)));
      L1.lineWidth = f.w * sc; L1.strokeStyle = 'rgba(90,80,70,0.28)'; L1.stroke();
      L1.lineWidth = f.w * sc * 0.45; L1.strokeStyle = 'rgba(255,255,250,0.35)'; L1.stroke();
    }
    // bo'yoq cho'kmasi kristallari
    L0.fillStyle = 'rgba(70,45,80,0.55)';
    L0.beginPath();
    for (const k of this.specks) { const x = sx(k.x), y = sy(k.y); if (!vis(x, y)) continue; const rr = Math.max(0.6, k.s * sc * 0.5); L0.moveTo(x + rr, y); L0.ellipse(x, y, rr, rr * 0.6, k.a, 0, 6.2832); }
    L0.fill();
    if (this.debris.length) {
      L0.fillStyle = 'rgba(95,62,30,0.55)';
      this.debris.forEach(d => { const x = sx(d.x), y = sy(d.y); if (vis(x, y)) L0.fillRect(x, y, d.s * sc * 0.6, d.s * sc * 0.4); });
    }
    if (ink) {
      const caps = this.cells.filter(c => c.t === 'kp');
      for (const z of [0, 1]) {
        const o = z ? L1 : L0, sub = caps.filter(c => c.z === z);
        if (!sub.length) continue;
        o.lineCap = 'round'; o.beginPath();
        sub.forEach(c => {
          const x = X(c), y = Y(c); if (!vis(x, y)) return;
          const h = (c.l * c.k - c.w) / 2 * sc, dx = Math.cos(c.a) * h, dy = Math.sin(c.a) * h;
          o.moveTo(x - dx, y - dy); o.lineTo(x + dx, y + dy);
        });
        const thick = s.burri.thick ? 0.35 : 1;
        o.lineWidth = (0.8 + 1.3) * sc; o.strokeStyle = `rgba(200,190,170,${0.35 * thick})`; o.stroke();
        o.lineWidth = (0.8 + 1.05) * sc; o.strokeStyle = `rgba(244,238,222,${0.92 * thick})`; o.stroke();
      }
    }
    for (const sp of ['sa', 'nf', 'ca', 'mt', 'ec', 'kp', 'cd', 'dp', 'bs']) {
      const list = this.cells.filter(c => c.t === sp);
      if (!list.length) continue;
      const col = s.colors[sp];
      if (sp === 'sa' || sp === 'nf') {
        const img = this.sprite(col);
        for (const c of list) {
          const x = X(c), y = Y(c); if (!vis(x, y)) continue;
          const r = 0.5 * sc * c.k, o = c.z ? L1 : L0;
          o.globalAlpha = Math.min(1, c.v); o.drawImage(img, x - r, y - r, r * 2, r * 2);
        }
        L0.globalAlpha = L1.globalAlpha = 1;
      } else if (sp === 'ca') {
        for (const z of [0, 1]) {
          const o = z ? L1 : L0;
          for (const c of list) {
            if (c.z !== z) continue;
            const x = X(c), y = Y(c); if (!vis(x, y, 80)) continue;
            const rl = c.l / 2 * sc * c.k, rw = c.w / 2 * sc * c.k;
            o.save(); o.translate(x, y); o.rotate(c.a);
            const el = (ox, k) => { o.beginPath(); o.ellipse(ox, 0, rl * k, rw * k, 0, 0, 6.2832); };
            el(0, 1);
            o.fillStyle = rgba(col, col.a * 0.72); o.fill();
            o.lineWidth = Math.max(0.7, rw * 0.34); o.strokeStyle = rgba(col, Math.min(1, col.a + 0.3), 55); o.stroke();
            if (c.bud) { el(rl * 1.02, 0.46); o.fillStyle = rgba(col, col.a * 0.72); o.fill(); o.stroke(); }
            o.restore();
          }
        }
      } else {
        for (const z of [0, 1]) {
          const o = z ? L1 : L0, sub = list.filter(c => c.z === z);
          o.lineCap = 'round';
          const path = () => {
            o.beginPath();
            sub.forEach(c => {
              const x = X(c), y = Y(c); if (!vis(x, y)) return;
              const h = (c.l * c.k - c.w) / 2 * sc, dx = Math.cos(c.a) * h, dy = Math.sin(c.a) * h;
              o.moveTo(x - dx, y - dy);
              if (c.bow) o.quadraticCurveTo(x - dy * c.bow, y + dx * c.bow, x + dx, y + dy);
              else o.lineTo(x + dx, y + dy);
            });
          };
          const w = list[0].w * sc;
          path(); o.lineWidth = w; o.strokeStyle = rgba(col, (col.a + 0.3) * 0.85, 60); o.stroke();
          path(); o.lineWidth = Math.max(0.5, w * 0.74); o.strokeStyle = rgba(col, col.a); o.stroke();
          path(); o.lineWidth = Math.max(0.3, w * 0.28); o.strokeStyle = rgba(col, col.a * 0.45, -40); o.stroke();
        }
      }
    }
    this.drawGranules(X, Y, vis, sc);
  }

  drawGranules(X, Y, vis, sc) {
    const s = this.sample, gc = s.gran; if (!gc) return;
    for (const z of [0, 1]) {
      const o = z ? this.octx2 : this.octx;
      o.beginPath();
      this.cells.forEach(c => {
        if (c.t !== 'cd' || !c.g || c.z !== z) return;
        const x = X(c), y = Y(c); if (!vis(x, y)) return;
        const h = (c.l * c.k / 2 - 0.36) * sc, dx = Math.cos(c.a) * h, dy = Math.sin(c.a) * h, rr = 0.33 * sc;
        o.moveTo(x + dx + rr, y + dy); o.arc(x + dx, y + dy, rr, 0, 6.2832);
        if (c.g > 1) { o.moveTo(x - dx + rr, y - dy); o.arc(x - dx, y - dy, rr, 0, 6.2832); }
      });
      o.fillStyle = `rgba(${gc.r},${gc.g},${gc.b},${gc.a})`; o.fill();
    }
  }

  render(t) {
    const s = this.sample, c = this.ctx;
    if (this.cellsDirty || s.floating) { this.drawCells(t); this.cellsDirty = false; this.dirty = true; }
    if (!this.dirty) return;
    this.dirty = false;
    const L = +this.light.value;
    const focus = +this.macro.value + (+this.micro.value - 0.5) * 0.06;
    const noOil = this.obj === 100 && !s.oil;
    const extra = (noOil ? 5 : 0) + (s.wet ? 1.5 : 0);
    const blur = Math.min(26, Math.abs(focus - TARGET[this.obj]) * DEPTH[this.obj]) + extra;
    const blur2 = Math.min(26, Math.abs(focus - TARGET[this.obj] - 0.9 / DEPTH[this.obj] * 3) * DEPTH[this.obj]) + extra + 0.6;
    const focused = blur < 1.3;
    this.onView && this.onView(this.obj, focused, s.oil);

    c.save();
    c.fillStyle = '#050607'; c.fillRect(0, 0, W, W);
    c.beginPath(); c.arc(C, C, RAD, 0, 6.2832); c.clip();
    const bg = c.createRadialGradient(C + 35, C - 25, 10, C, C, RAD * 1.05);
    const ink = s.burri && s.burri.ink;
    if (ink && s.burri.thick) { bg.addColorStop(0, '#1d1a17'); bg.addColorStop(1, '#0c0b0a'); }
    else if (ink) { bg.addColorStop(0, '#4a433c'); bg.addColorStop(0.6, '#36302b'); bg.addColorStop(1, '#221e1b'); }
    else if (s.zbg > 0.05) { const k = Math.min(1, s.zbg);
      const m2 = (a, b) => `rgb(${(a[0] + (b[0] - a[0]) * k) | 0},${(a[1] + (b[1] - a[1]) * k) | 0},${(a[2] + (b[2] - a[2]) * k) | 0})`;
      bg.addColorStop(0, m2([252, 248, 238], [176, 198, 233])); bg.addColorStop(0.6, m2([241, 233, 216], [138, 166, 214])); bg.addColorStop(1, m2([221, 208, 184], [96, 124, 180])); }
    else { bg.addColorStop(0, '#fcf8ee'); bg.addColorStop(0.6, '#f1e9d8'); bg.addColorStop(1, '#ddd0b8'); }
    c.fillStyle = bg; c.fillRect(0, 0, W, W);
    const tc = s.colors?.ec || s.colors?.sa;   // fon ham biroz bo'yoqni oladi
    if (tc && !ink && !(s.zbg > 0.05)) { c.fillStyle = `rgba(${tc.r},${tc.g},${tc.b},0.07)`; c.fillRect(0, 0, W, W); }
    c.globalAlpha = noOil ? 0.55 : 1;
    c.filter = `blur(${blur2.toFixed(1)}px)`; c.drawImage(this.off2, 0, 0);
    c.filter = 'none'; c.globalAlpha = 1;
    if (s.haze) { c.fillStyle = s.haze; c.globalAlpha = 0.35; c.fillRect(0, 0, W, W); c.globalAlpha = 1; }
    c.filter = blur > 0.3 ? `blur(${blur.toFixed(1)}px)` : 'none';
    c.globalAlpha = noOil ? 0.55 : 1;
    c.drawImage(this.off, 0, 0);
    c.filter = 'none'; c.globalAlpha = 1;
    if (noOil) { c.fillStyle = 'rgba(255,255,255,0.2)'; c.fillRect(0, 0, W, W); }
    c.globalCompositeOperation = 'multiply'; c.globalAlpha = 0.8; c.drawImage(this.grain, 0, 0);
    c.globalAlpha = 1; c.fillStyle = `rgba(255,214,150,${0.05 + (1 - L) * 0.12})`; c.fillRect(0, 0, W, W);
    c.globalCompositeOperation = 'source-over';
    if (L < 0.5) { c.fillStyle = `rgba(0,0,0,${(0.5 - L) * 1.5})`; c.fillRect(0, 0, W, W); }
    if (L > 0.75) { c.fillStyle = `rgba(255,255,255,${(L - 0.75) * 2})`; c.fillRect(0, 0, W, W); }
    const vg = c.createRadialGradient(C, C, RAD * 0.62, C, C, RAD);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.6)');
    c.fillStyle = vg; c.fillRect(0, 0, W, W);
    // o'lchov chizig'i
    const um = this.obj === 10 ? 50 : 10, len = um * SCALE[this.obj];
    c.fillStyle = ink ? 'rgba(235,230,220,0.85)' : 'rgba(20,20,20,0.75)'; c.fillRect(C - len / 2, W - 62, len, 3);
    c.font = '600 13px system-ui'; c.textAlign = 'center'; c.fillText(`${um} µm`, C, W - 70);
    c.restore();
  }
}
