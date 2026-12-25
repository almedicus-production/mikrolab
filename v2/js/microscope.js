// Mikroskop ko'rish maydoni: hujayralar 2D qatlamlarda chiziladi, optika (fokus, rang aberratsiyasi, yoritish) shaderda.
import { rng } from './textures.js';
import { sfx } from './audio.js';

// ko'rish maydoni ekran piksellariga teng o'lchamda chiziladi
const W = Math.round(Math.max(700, Math.min(1500, Math.min(innerHeight - 28, innerWidth * .62) * (devicePixelRatio || 1)))), K = W / 600, C = W / 2;
const SCALE = { 10: 1.3 * K, 40: 5 * K, 100: 13 * K };          // px / µm
const TARGET = { 10: 0.55, 40: 0.585, 100: 0.61 };            // aniq fokus nuqtasi
const DEPTH = { 10: 90 * K, 40: 190 * K, 100: 420 * K };      // fokus sezgirligi

const FS = `precision highp float; varying vec2 v; uniform sampler2D a, b; uniform float ra, rb, light, t, oil, zoom; uniform vec3 tint, bgA, bgB; uniform vec4 haze; uniform vec2 pan;
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
// premultiplied qatlamdan o'tgan yorug'lik ulushi
vec3 T(sampler2D s, vec2 p){ vec4 c=texture2D(s,p); return c.rgb+(1.-c.a); }
vec3 blur(sampler2D s, vec2 p, float r, float ig){ if(r<.45) return T(s,p); vec3 q=vec3(0.); float w=0.; for(int i=0;i<30;i++){ float f=(float(i)+.5)/30.; float R=sqrt(f)*r, A=float(i)*2.3999632+ig; float k=.55+.45*f; q+=T(s,p+vec2(cos(A),sin(A))*R/${W}.)*k; w+=k; } return q/w; }
void main(){
  vec2 p=v, d=p-.5; float r=length(d)*2.; if(r>1.){ gl_FragColor=vec4(0.); return; }
  float ig=h(gl_FragCoord.xy)*6.283; float ca=r*r*(.0011+ra*.00006); vec2 e=normalize(d+1e-5)*ca;
  vec3 A=vec3(blur(a,p-e,ra,ig).r, blur(a,p,ra,ig).g, blur(a,p+e,ra,ig).b);
  if(ra<2.5){ vec2 o=vec2(1.7/${W}.); vec3 m=(T(a,p+o)+T(a,p-o)+T(a,p+vec2(o.x,-o.y))+T(a,p+vec2(-o.x,o.y)))*.25; A+=clamp(A-m,-.35,.35)*.55*(1.-ra/2.5); }
  vec3 B=blur(b,p,rb,ig+2.); vec3 c=clamp(A,0.,1.4)*clamp(B,0.,1.);
  float il=1.-.12*dot(d-vec2(.05,-.04),d-vec2(.05,-.04))*4.; float u=n(p*3.+pan*.002)*.05+n(p*9.+pan*.006)*.025;
  vec3 bg=mix(bgA,bgB,light)*(il-u*.8);
  c=mix(c,mix(vec3(dot(c,vec3(.33))),c,.6)*.55+.42,oil)*bg*tint; c=mix(c,haze.rgb*(.35+.65*c),haze.a);
  float L=mix(.12,1.75,light); c*=L; c=1.-exp(-c*2.35); c=pow(c,vec3(1.08)); c+=(h(gl_FragCoord.xy+fract(t)*91.)-.5)*.022*(1.5-light);
  float edge=smoothstep(1.,.965,r); c*=mix(.0,1.,edge)*(1.-smoothstep(.55,1.,r)*.20); c+=vec3(.05,.10,.22)*smoothstep(.95,.975,r)*smoothstep(1.,.975,r)*.6*light;
  gl_FragColor=vec4(c,smoothstep(1.,.992,r)); }`;

export class MicroscopeView {
  constructor(cv, { onView, onObj }) {
    this.cv = cv; cv.width = cv.height = W; const gl = this.gl = cv.getContext('webgl', { premultipliedAlpha: false, antialias: false }); this.onView = onView; this.onObj = onObj;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
    const pr = this.pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 v; void main(){ v=vec2(p.x*.5+.5,.5-p.y*.5); gl_Position=vec4(p,0.,1.); }')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0);
    this.u = {}; for (const k of ['a', 'b', 'ra', 'rb', 'light', 't', 'oil', 'tint', 'bgA', 'bgB', 'haze', 'pan', 'zoom']) this.u[k] = gl.getUniformLocation(pr, k); gl.uniform1i(this.u.a, 0); gl.uniform1i(this.u.b, 1);
    this.L = [0, 1].map(i => { const c = document.createElement('canvas'); c.width = c.height = W; const tx = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tx); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return { c, g: c.getContext('2d'), tx }; });
    this.sprites = {}; this.obj = 10; this.pan = { x: 0, y: 0 }; this.macro = .3; this.micro = .5; this.light = .62; this.swap = 0;
    let drag = null; const P = new Map();
    cv.addEventListener('pointerdown', e => { P.set(e.pointerId, e); if (P.size === 1) drag = { x: e.clientX, y: e.clientY, px: this.pan.x, py: this.pan.y }; else drag = null; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => { if (!drag) return; const k = W / cv.getBoundingClientRect().width / SCALE[this.obj], c = v => Math.max(-300, Math.min(300, v)); this.pan.x = c(drag.px - (e.clientX - drag.x) * k); this.pan.y = c(drag.py - (e.clientY - drag.y) * k); this.cellsDirty = true; });
    for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => { P.delete(e.pointerId); drag = null; });
    cv.addEventListener('wheel', e => { e.preventDefault(); this.micro = Math.max(0, Math.min(1, this.micro - Math.sign(e.deltaY) * .01)); this.onFine && this.onFine(this.micro); }, { passive: false });
  }
  open(sample) { this.sample = sample; this.generate(); this.macro = .3; this.micro = .5; this.light = .62; this.pan = { x: 0, y: 0 }; this.obj = 10; this.swap = 0; this.cellsDirty = true; this.fc = .3; this.running = true; const f = t => { if (!this.running) return; this.render(t / 1000); requestAnimationFrame(f); }; requestAnimationFrame(f); }
  close() { this.running = false; }
  setObj(o) { if (o === this.obj) return; this.next = o; this.swap = 1; sfx('turret'); }
  get focus() { return this.macro + (this.micro - .5) * .06; }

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
    const share = sp.length ? 1 / sp.length : 0, dens = s.density * 1.45;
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
    const RR = R;
    this.specks = Array.from({ length: 2000 }, () => ({ x: (r() * 2 - 1) * RR, y: (r() * 2 - 1) * RR, s: 0.12 + r() * 0.45 * (r() < 0.1 ? 3 : 1), a: r() * 6.28 }));
    this.smudges = Array.from({ length: 170 }, () => ({ x: (r() * 2 - 1) * RR, y: (r() * 2 - 1) * RR, s: 3 + r() * 16, o: 0.04 + r() * 0.08 }));
    this.fibers = Array.from({ length: 14 + (r() * 8 | 0) }, () => { let x = (r() * 2 - 1) * RR, y = (r() * 2 - 1) * RR, a = r() * 6.28; const pts = [];
      for (let k = 0; k < 14; k++) { pts.push([x, y]); a += (r() - 0.5) * 0.5; x += Math.cos(a) * 3; y += Math.sin(a) * 3; } return { pts, w: 0.5 + r() * 0.9 }; });
    this.debris = s.distorted ? Array.from({ length: 500 }, () => ({ x: (r() * 2 - 1) * R, y: (r() * 2 - 1) * R, s: 0.3 + r() * 1.2 })) : [];
    this.cells = cells;
    this.cellsDirty = true;
  }

  sprite(col, v) { // kokk: qirrasi to'q, markazi yorug'roq — linza effekti
    const key = `${col.r},${col.g},${col.b},${col.a.toFixed(2)},${v}`; if (this.sprites[key]) return this.sprites[key]; const S = 72, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), m = .80 + v * .13, f = (k, a) => `rgba(${Math.min(255, col.r * k) | 0},${Math.min(255, col.g * k) | 0},${Math.min(255, col.b * k) | 0},${Math.min(1, a)})`;
    const gr = g.createRadialGradient(S * .44, S * .42, 0, S / 2, S / 2, S / 2); gr.addColorStop(0, f(1.35 * m, col.a * .72)); gr.addColorStop(.45, f(1.08 * m, col.a * .9)); gr.addColorStop(.80, f(.72 * m, col.a * 1.05)); gr.addColorStop(.93, f(.66 * m, col.a * .7)); gr.addColorStop(1, f(.7, 0)); g.fillStyle = gr; g.fillRect(0, 0, S, S); return (this.sprites[key] = cv);
  }
  drawCells(t) { // maydon 220 µm qadam bilan takrorlanadi — preparatning cheti ko'rinmaydi
    for (const l of this.L) l.g.clearRect(0, 0, W, W); if (!this.sample.onStage) return;
    // Burri: tush — yorug'likni to'sadigan qora qatlam; kapsula undagi "teshik" bo'lib oq ko'rinadi
    if (this.sample.ink) { const g1 = this.L[1].g; g1.fillStyle = this.sample.inkThick ? 'rgba(10,8,7,.995)' : 'rgba(20,17,13,.975)'; g1.fillRect(0, 0, W, W); } const D = 220, h = C / SCALE[this.obj] + 112, { x, y } = this.pan;
    for (let i = Math.ceil((x - h) / D); i * D <= x + h; i++) for (let j = Math.ceil((y - h) / D); j * D <= y + h; j++) this.drawTile(t, x - i * D, y - j * D);
  }
  drawTile(t, px, py) {
    const s = this.sample, sc = SCALE[this.obj], L0 = this.L[0].g, L1 = this.L[1].g, fl = s.floating ? 1 : 0;
    const X = c => C + (c.x + fl * Math.sin(t * 1.3 + c.ph) * 1.2 - px) * sc, Y = c => C + (c.y + fl * Math.cos(t * 1.1 + c.ph * 1.7) * 1.2 - py) * sc, sx = v => C + (v - px) * sc, sy = v => C + (v - py) * sc, vis = (x, y, m = 45) => x > -m && x < W + m && y > -m && y < W + m;
    const rgba = (c, k, a) => `rgba(${Math.min(255, c.r * k) | 0},${Math.min(255, c.g * k) | 0},${Math.min(255, c.b * k) | 0},${Math.min(1, a)})`;
    // bo'yoq va oqsil qoldig'i pardasi
    const res = s.colors.ec || { r: 150, g: 110, b: 130 };
    for (const m of this.smudges) { const x = sx(m.x), y = sy(m.y), rr = m.s * sc; if (!vis(x, y, rr)) continue; const g = L1.createRadialGradient(x, y, rr * .1, x, y, rr), c = `${(res.r + 150) / 2 | 0},${(res.g + 120) / 2 | 0},${(res.b + 140) / 2 | 0}`; g.addColorStop(0, `rgba(${c},${m.o})`); g.addColorStop(.7, `rgba(${c},${m.o * .7})`); g.addColorStop(1, `rgba(${c},0)`); L1.fillStyle = g; L1.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    L1.lineCap = L1.lineJoin = 'round'; for (const f of this.fibers.slice(0, 7)) { L1.beginPath(); f.pts.forEach(([a, b], i) => i ? L1.lineTo(sx(a), sy(b)) : L1.moveTo(sx(a), sy(b))); L1.lineWidth = f.w * sc; L1.strokeStyle = 'rgba(96,86,78,.20)'; L1.stroke(); L1.lineWidth = f.w * sc * .45; L1.strokeStyle = 'rgba(255,255,250,.3)'; L1.stroke(); }
    // cho'kma kristallari
    L0.fillStyle = 'rgba(62,38,84,.62)'; L0.beginPath(); this.specks.forEach((k, i) => { if (i % 3) return; const x = sx(k.x), y = sy(k.y); if (!vis(x, y)) return; const rr = Math.max(.7, k.s * sc * .34); L0.moveTo(x + rr, y); for (let q = 1; q <= 6; q++) { const a = k.a + q * 1.047, w = rr * (.7 + .5 * Math.abs(Math.sin(k.a * 9 + q * 2.3))); L0.lineTo(x + Math.cos(a) * w, y + Math.sin(a) * w); } }); L0.fill();
    if (this.debris.length) { L0.fillStyle = 'rgba(95,62,30,.55)'; this.debris.forEach(d => { const x = sx(d.x), y = sy(d.y); if (vis(x, y)) L0.fillRect(x, y, d.s * sc * .6, d.s * sc * .4); }); }
    // Burri: tush fonida kapsula rangsiz halqa bo'lib ko'rinadi
    if (s.ink) { const caps = this.cells.filter(c => c.t === 'kp' || c.t === 'ca');
      if (caps.length) { L1.save(); L1.globalCompositeOperation = 'destination-out'; L1.lineCap = 'round';
        for (const pass of [[1.45, .5], [1.05, 1]]) { L1.beginPath(); caps.forEach(c => { const x = X(c), y = Y(c); if (!vis(x, y, 60)) return; const h = Math.max(.02, (c.l * c.k - c.w) / 2 * sc), dx = Math.cos(c.a) * h, dy = Math.sin(c.a) * h; L1.moveTo(x - dx, y - dy); L1.lineTo(x + dx, y + dy); }); L1.lineWidth = (caps[0].w + pass[0]) * sc; L1.strokeStyle = `rgba(0,0,0,${pass[1]})`; L1.stroke(); }
        L1.restore(); } }
    for (const sp of ['sa', 'nf', 'ca', 'ec', 'kp', 'cd', 'dp', 'mt', 'bs']) {
      const list = this.cells.filter(c => c.t === sp); if (!list.length) continue; const col = s.colors[sp];
      if (sp === 'ca') { // yirik oval blastosporalar va psevdomitseliy
        for (const z of [0, 1]) { const o = z ? L1 : L0;
          for (const c of list) { if (c.z !== z) continue; const x = X(c), y = Y(c); if (!vis(x, y, 90)) continue; const rl = c.l / 2 * sc * c.k, rw = c.w / 2 * sc * c.k, el = (ox, k) => { o.beginPath(); o.ellipse(ox, 0, rl * k, rw * k, 0, 0, 6.2832); };
            o.save(); o.translate(x, y); o.rotate(c.a); el(0, 1); o.fillStyle = rgba(col, .98, col.a * .60); o.fill(); o.lineWidth = Math.max(.8, rw * .28); o.strokeStyle = rgba(col, .60, Math.min(1, col.a + .22)); o.stroke();
            if (c.bud) { el(rl, .44); o.fillStyle = rgba(col, .98, col.a * .60); o.fill(); o.stroke(); } o.restore(); } }
        continue; }
      if (sp === 'sa' || sp === 'nf') { for (const c of list) { const x = X(c), y = Y(c); if (!vis(x, y)) continue; const r = .53 * sc * c.k, o = c.z ? L1 : L0, im = this.sprite(col, Math.min(3, (c.v - .78) * 9 | 0)); o.drawImage(im, x - r, y - r * (.93 + .1 * Math.sin(c.ph + c.x * 9)), r * 2, r * 2 * (.93 + .1 * Math.sin(c.ph + c.x * 9))); } continue; }
      for (const z of [0, 1]) for (let q = 0; q < 4; q++) {
        const o = z ? L1 : L0, sub = list.filter(c => c.z === z && Math.min(3, (c.v - .78) * 10 | 0) === q); if (!sub.length) continue; o.lineCap = 'round'; const m = .80 + q * .14, w = sub[0].w * sc;
        const path = e => { o.beginPath(); sub.forEach(c => { const x = X(c), y = Y(c); if (!vis(x, y, 70)) return; const h = Math.max(.02, (c.l * c.k - c.w) / 2 * sc * e), dx = Math.cos(c.a) * h, dy = Math.sin(c.a) * h, bw = c.bow ?? Math.sin(c.ph * 3) * .13; o.moveTo(x - dx, y - dy); o.quadraticCurveTo(x - dy * bw, y + dx * bw, x + dx, y + dy); }); };
        path(1); o.lineWidth = w; o.strokeStyle = rgba(col, .66 * m, col.a * .72); o.stroke(); path(1); o.lineWidth = w * .80; o.strokeStyle = rgba(col, .88 * m, col.a * .8); o.stroke(); path(.9); o.lineWidth = Math.max(.4, w * .42); o.strokeStyle = rgba(col, 1.18 * m, col.a * .5); o.stroke();
      }
    }
    this.drawGran(X, Y, vis, sc);
  }
  // volyutin donachalari (Neysser): tayoqcha uchlaridagi to'q ko'k nuqtalar
  drawGran(X, Y, vis, sc) {
    const gc = this.sample.gran; if (!gc) return;
    for (const z of [0, 1]) { const o = z ? this.L[1].g : this.L[0].g; o.beginPath();
      this.cells.forEach(c => { if (c.t !== 'cd' || !c.g || c.z !== z) return; const x = X(c), y = Y(c); if (!vis(x, y)) return; const h = (c.l * c.k / 2 - .34) * sc, dx = Math.cos(c.a) * h, dy = Math.sin(c.a) * h, rr = .33 * sc; o.moveTo(x + dx + rr, y + dy); o.arc(x + dx, y + dy, rr, 0, 6.2832); if (c.g > 1) { o.moveTo(x - dx + rr, y - dy); o.arc(x - dx, y - dy, rr, 0, 6.2832); } });
      o.fillStyle = `rgba(${gc.r | 0},${gc.g | 0},${gc.b | 0},${gc.a})`; o.fill(); }
  }
  render(t) {
    const s = this.sample, gl = this.gl, u = this.u;
    const dt = Math.min(.12, Math.max(.001, t - (this.lt || t))); this.lt = t; if (this.swap > 0) { this.swap -= dt * 2.4; if (this.next && this.swap < .5) { this.obj = this.next; this.next = null; this.cellsDirty = true; this.onObj && this.onObj(this.obj); } } const dark = this.swap > 0 ? Math.abs(this.swap - .5) * 2 : 1;
    if (this.cellsDirty || s.floating) { this.drawCells(t); this.cellsDirty = false; this.L.forEach((l, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, l.tx); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, l.c); }); }
    this.fc += (this.focus - this.fc) * (1 - Math.exp(-dt * 16)); const noOil = this.obj === 100 && !s.oil, extra = (noOil ? 5 * K : 0) + (s.wet ? 1.5 * K : 0), d = Math.abs(this.fc - TARGET[this.obj]) * DEPTH[this.obj], ra = Math.min(60, d) + extra, rb = Math.min(60, Math.abs(this.fc - TARGET[this.obj] - 2.7 * K / DEPTH[this.obj]) * DEPTH[this.obj]) + extra + .8;
    const focused = Math.abs(this.focus - TARGET[this.obj]) * DEPTH[this.obj] / K + extra / K < 1.3; this.focused = focused; if (this.swap <= 0) this.onView && this.onView(this.obj, focused, s.oil);
    gl.viewport(0, 0, W, W); gl.uniform1f(u.ra, ra); gl.uniform1f(u.rb, rb); gl.uniform1f(u.light, this.light * dark); gl.uniform1f(u.t, t); gl.uniform1f(u.oil, noOil ? .62 : 0); gl.uniform2f(u.pan, this.pan.x, this.pan.y); const B = s.bg || [[1, .965, .90], [1, .985, .965]]; gl.uniform3f(u.bgA, B[0][0], B[0][1], B[0][2]); gl.uniform3f(u.bgB, B[1][0], B[1][1], B[1][2]); const tc = s.colors.ec || s.colors.ca || s.colors.cd || s.colors.mt || { r: 230, g: 230, b: 230 }; gl.uniform3f(u.tint, 1 - (255 - tc.r) / 255 * .06, 1 - (255 - tc.g) / 255 * .06, 1 - (255 - tc.b) / 255 * .06);
    if (s.haze != null) gl.uniform4f(u.haze, (s.haze >> 16) / 255, (s.haze >> 8 & 255) / 255, (s.haze & 255) / 255, .6); else gl.uniform4f(u.haze, 0, 0, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  scaleBar() { const um = this.obj === 10 ? 50 : 10; return { um, frac: um * SCALE[this.obj] / W }; }
}
