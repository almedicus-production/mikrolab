// Xona: gilam, stol, stullar, suzani, oyna, chiroq. Hamma naqsh tuvalda chiziladi.
import * as THREE from 'three';
import { canvasTexture } from './props.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });
const mesh = (geo, mat, pos, rot) => { const m = new THREE.Mesh(geo, mat); if (pos) m.position.set(...pos); if (rot) m.rotation.set(...rot); m.castShadow = m.receiveShadow = true; return m; };
const lathe = (pts, mat, pos, seg = 48) => mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg), mat, pos);

export const TABLE_R = 0.47, TABLE_Y = 0.74, SEAT_R = 0.73;

function grain(g, w, h, base, dark, n = 220) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    g.strokeStyle = dark + (0.04 + Math.random() * 0.13).toFixed(2) + ')'; g.lineWidth = 0.5 + Math.random() * 2.2;
    const y = Math.random() * h, a = Math.random() * 14; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + a, w * 0.6, y - a, w, y + a * 0.4); g.stroke();
  }
}

/** Anor/ikat ruhidagi gilam naqshi */
function carpet(g, w, h) {
  g.fillStyle = '#6e1420'; g.fillRect(0, 0, w, h);
  const band = (m, t, c) => { g.strokeStyle = c; g.lineWidth = t; g.strokeRect(m, m, w - 2 * m, h - 2 * m); };
  band(14, 28, '#1d2340'); band(46, 30, '#e2c99a'); band(82, 40, '#8f1d28'); band(112, 14, '#1d2340');
  const gul = (x, y, s, a, b, c) => { for (const [r, col] of [[1, a], [0.74, b], [0.46, c], [0.2, a]]) { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 8; i++) { const t = i / 8 * Math.PI * 2 + Math.PI / 8, rr = s * r * (i % 2 ? 1 : 1); g.lineTo(x + Math.cos(t) * rr, y + Math.sin(t) * rr * 0.82); } g.closePath(); g.fill(); } };
  for (let i = 0; i < 34; i++) for (const [x, y] of [[46 + i * (w - 92) / 33, 46], [46 + i * (w - 92) / 33, h - 46], [46, 46 + i * (h - 92) / 33], [w - 46, 46 + i * (h - 92) / 33]]) { g.fillStyle = i % 2 ? '#8f1d28' : '#1d2340'; g.beginPath(); g.moveTo(x, y - 12); g.lineTo(x + 10, y); g.lineTo(x, y + 12); g.lineTo(x - 10, y); g.fill(); }
  for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) { const x = 200 + i * (w - 400) / 4, y = 200 + j * (h - 400) / 4; gul(x, y, 62, '#e2c99a', '#1d2340', '#b8323a'); if (i < 4 && j < 4) gul(x + (w - 400) / 8, y + (h - 400) / 8, 30, '#d98a2b', '#6e1420', '#e2c99a'); }
  for (let i = 0; i < 26000; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,240,210,.05)' : 'rgba(0,0,0,.09)'; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1); }
}

function suzani(g, w, h) {
  g.fillStyle = '#efe3ca'; g.fillRect(0, 0, w, h);
  const flower = (x, y, r) => {
    for (const [k, c, n] of [[1, '#1f2b3f', 24], [0.86, '#b3202c', 24], [0.56, '#e9b04a', 16], [0.38, '#7c1420', 12], [0.16, '#efe3ca', 8]]) { g.fillStyle = c; g.beginPath(); for (let i = 0; i <= n * 6; i++) { const a = i / (n * 6) * Math.PI * 2, q = r * k * (1 + 0.05 * Math.cos(a * n)); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); }
    g.lineWidth = 1; g.strokeStyle = 'rgba(255,220,190,.25)'; for (let i = 0; i < 90; i++) { const a = i / 90 * Math.PI * 2; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.4); g.lineTo(x + Math.cos(a) * r * 0.84, y + Math.sin(a) * r * 0.84); g.stroke(); }
  };
  const leaf = (x, y, a, s) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#2f5d4a'; g.beginPath(); g.moveTo(0, -s); g.bezierCurveTo(s * 0.7, -s * 0.3, s * 0.5, s * 0.6, 0, s); g.bezierCurveTo(-s * 0.5, s * 0.6, -s * 0.7, -s * 0.3, 0, -s); g.fill(); g.restore(); };
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; leaf(w / 2 + Math.cos(a) * w * 0.33, h / 2 + Math.sin(a) * w * 0.33, a + Math.PI / 2, 42); }
  flower(w / 2, h / 2, w * 0.25);
  for (const [x, y] of [[0.17, 0.14], [0.83, 0.14], [0.17, 0.86], [0.83, 0.86], [0.5, 0.12], [0.5, 0.88], [0.13, 0.5], [0.87, 0.5]]) flower(w * x, h * y, w * 0.095);
  g.strokeStyle = '#7c1420'; g.lineWidth = 18; g.strokeRect(9, 9, w - 18, h - 18);
}

export function makeChair(woodMat, cushionMat) {
  const g = new THREE.Group(), H = 0.44;
  g.add(mesh(new THREE.BoxGeometry(0.46, 0.035, 0.44), woodMat, [0, H, 0]));
  const c = mesh(new THREE.SphereGeometry(0.5, 32, 16), cushionMat, [0, H + 0.03, 0.005]); c.scale.set(0.42, 0.07, 0.4); g.add(c);
  for (const [x, z] of [[-0.2, 0.19], [0.2, 0.19]]) g.add(mesh(new THREE.CylinderGeometry(0.02, 0.015, H, 14), woodMat, [x, H / 2, z]));
  for (const x of [-0.2, 0.2]) {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(x, 0, -0.24), new THREE.Vector3(x, H, -0.2), new THREE.Vector3(x, 0.72, -0.235), new THREE.Vector3(x, 0.98, -0.3)]);
    g.add(mesh(new THREE.TubeGeometry(curve, 24, 0.018, 10), woodMat), mesh(new THREE.SphereGeometry(0.024, 14, 10), woodMat, [x, 0.985, -0.301]));
  }
  g.add(mesh(new THREE.BoxGeometry(0.41, 0.085, 0.018), woodMat, [0, 0.92, -0.283], [-0.22, 0, 0]), mesh(new THREE.BoxGeometry(0.41, 0.035, 0.016), woodMat, [0, 0.62, -0.217], [-0.1, 0, 0]));
  for (let i = -2; i <= 2; i++) g.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.28, 8), woodMat, [i * 0.07, 0.76, -0.246], [-0.2, 0, 0]));
  return g;
}

/** Sahna yoritilishi uchun kichik "studiya" — aks va yumshoq to'ldiruvchi nur beradi. */
function environment(renderer) {
  const s = new THREE.Scene(), box = (c, i, p, q) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...q), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(...p); s.add(m); };
  s.add(new THREE.Mesh(new THREE.BoxGeometry(12, 7, 12), new THREE.MeshBasicMaterial({ color: '#4a4038', side: THREE.BackSide })));
  box('#ffd9a8', 9, [0, 3.2, 0], [2.4, 0.1, 2.4]); box('#9fc4ff', 5, [-5.8, 1, 1], [0.1, 2.6, 3]); box('#ffb57a', 3, [4, 0.6, -5.6], [2.5, 1.6, 0.1]); box('#5a2020', 1, [0, -3.4, 0], [11, 0.1, 11]);
  const gen = new THREE.PMREMGenerator(renderer), t = gen.fromScene(s, 0.03).texture;
  gen.dispose();
  return t;
}

export function buildRoom(renderer, scene, { mobile }) {
  scene.environment = environment(renderer); scene.environmentIntensity = 0.6;
  scene.background = new THREE.Color('#1a1210');
  const room = new THREE.Group(); scene.add(room);
  const W = 6.4, D = 6.4, H = 3;

  const planks = canvasTexture(1024, 1024, (g, w, h) => {
    grain(g, w, h, '#7b5233', 'rgba(40,18,6,', 900);
    for (let r = 0; r < 8; r++) { const y = r * h / 8; g.fillStyle = `rgba(${r % 2 ? '255,200,140' : '30,12,4'},${0.05 + (r * 37 % 5) * 0.02})`; g.fillRect(0, y, w, h / 8); g.fillStyle = 'rgba(20,8,2,.75)'; g.fillRect(0, y, w, 3); const x = (r * 397) % w; g.fillRect(x, y, 3, h / 8); }
  }, { repeat: [3, 3] });
  room.add(mesh(new THREE.PlaneGeometry(W, D), std('#cbbba8', { map: planks, roughness: 0.5 }), [0, 0, 0], [-Math.PI / 2, 0, 0]));
  room.add(mesh(new THREE.BoxGeometry(3.7, 0.014, 3.7), std('#fff', { map: canvasTexture(1024, 1024, carpet), roughness: 1 }), [0, 0.007, 0]));

  const plaster = canvasTexture(512, 512, (g, w, h) => { g.fillStyle = '#d9c3a0'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,240,215' : '120,85,50'},.035)`; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 5 + Math.random() * 40, 3 + Math.random() * 14, Math.random() * 3, 0, 7); g.fill(); } }, { repeat: [3, 1.5] });
  const wallM = std('#e9d6b8', { map: plaster, roughness: 0.95 }), teal = std('#2a5a55', { roughness: 0.6 }), trim = std('#6b4226', { roughness: 0.5 });
  const walls = [];
  for (let i = 0; i < 4; i++) {
    const w = new THREE.Group(); w.rotation.y = i * Math.PI / 2;
    const add = (m, sh = false) => { m.castShadow = sh; w.add(m); };
    add(mesh(new THREE.PlaneGeometry(W, H), wallM, [0, H / 2, -D / 2]));
    add(mesh(new THREE.BoxGeometry(W, 0.95, 0.03), teal, [0, 0.475, -D / 2 + 0.015]));
    add(mesh(new THREE.BoxGeometry(W, 0.06, 0.07), trim, [0, 0.97, -D / 2 + 0.035])); add(mesh(new THREE.BoxGeometry(W, 0.12, 0.05), trim, [0, 0.06, -D / 2 + 0.035]));
    for (let k = 0; k < 7; k++) add(mesh(new THREE.BoxGeometry(0.72, 0.6, 0.012), std('#32685f', { roughness: 0.55 }), [(k - 3) * 0.9, 0.52, -D / 2 + 0.034]));
    room.add(w); walls.push(w);
  }
  const ceil = mesh(new THREE.PlaneGeometry(W, D), std('#c9b28e', { roughness: 1 }), [0, H, 0], [Math.PI / 2, 0, 0]); ceil.castShadow = false; room.add(ceil);
  for (let i = -3; i <= 3; i++) { const b = mesh(new THREE.BoxGeometry(W, 0.12, 0.13), trim, [0, H - 0.06, i * 0.95]); b.castShadow = false; room.add(b); }

  // old devor: suzani va lagan-choynakli tokcha
  const back = walls[0], z = -D / 2;
  back.add(mesh(new THREE.BoxGeometry(1.35, 1.35, 0.025), std('#fff', { map: canvasTexture(1024, 1024, suzani), roughness: 0.95 }), [0, 1.9, z + 0.03]));
  const blue = (g, w) => { g.fillStyle = '#f5f1e6'; g.fillRect(0, 0, w, w); const c = w / 2; for (const [r, n, col, s] of [[0.45, 36, '#17417e', 12], [0.33, 20, '#1f7fb0', 20], [0.17, 8, '#17417e', 26]]) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; g.fillStyle = col; g.beginPath(); g.ellipse(c + Math.cos(a) * r * w, c + Math.sin(a) * r * w, s, s * 0.45, a, 0, 7); g.fill(); } g.strokeStyle = '#17417e'; g.lineWidth = 6; for (const r of [0.49, 0.39, 0.25]) { g.beginPath(); g.arc(c, c, r * w, 0, 7); g.stroke(); } };
  const lagan = std('#fff', { map: canvasTexture(512, 512, blue), roughness: 0.18 });
  for (const s of [-1, 1]) {
    back.add(mesh(new THREE.BoxGeometry(1.15, 0.035, 0.24), trim, [s * 1.75, 1.55, z + 0.12]), mesh(new THREE.BoxGeometry(1.15, 0.035, 0.24), trim, [s * 1.75, 2.1, z + 0.12]));
    for (let i = -1; i <= 1; i++) back.add(mesh(new THREE.CylinderGeometry(0.17, 0.09, 0.022, 40), lagan, [s * 1.75 + i * 0.37, 2.29, z + 0.09], [Math.PI / 2 - 0.16, 0, 0]));
    for (let i = -1; i <= 1; i++) { const t = teapot(['#1d3f86', '#a3222c', '#1f6d5c'][(i + 1 + (s > 0 ? 1 : 0)) % 3]); t.position.set(s * 1.75 + i * 0.36, 1.57, z + 0.13); t.rotation.y = i + s; back.add(t); }
  }
  // chap devor: tungi derazalar
  const sky = canvasTexture(256, 512, (g, w, h) => { const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#0b1538'); k.addColorStop(0.6, '#34407c'); k.addColorStop(0.85, '#c96a55'); k.addColorStop(1, '#f0a45c'); g.fillStyle = k; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.8})`; g.fillRect(Math.random() * w, Math.random() * h * 0.6, 1.5, 1.5); } g.fillStyle = '#fdf0c8'; g.beginPath(); g.arc(178, 96, 17, 0, 7); g.fill(); g.fillStyle = '#141a3c'; g.beginPath(); g.arc(170, 91, 15, 0, 7); g.fill(); g.fillStyle = '#120f22'; for (let x = 0; x < w; x += 34) g.fillRect(x, h - 40 - (x * 7 % 50), 30, 100); g.beginPath(); g.arc(128, h - 74, 40, Math.PI, 0); g.fill(); g.fillRect(88, h - 76, 80, 80); });
  for (const wi of [1, 3]) for (const s of [-1, 1]) {
    const w = walls[wi], x = s * 1.35;
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.5), new THREE.MeshBasicMaterial({ map: sky })); pane.position.set(x, 1.85, z + 0.02); w.add(pane);
    for (const [bw, bh, bx, by] of [[1.14, 0.08, 0, 0.78], [1.2, 0.1, 0, -0.8], [0.08, 1.6, -0.53, 0], [0.08, 1.6, 0.53, 0], [0.04, 1.5, 0, 0], [1, 0.04, 0, 0.25]]) w.add(mesh(new THREE.BoxGeometry(bw, bh, 0.06), trim, [x + bx, 1.85 + by, z + 0.04]));
    for (const c of [-1, 1]) {
      const cg = new THREE.PlaneGeometry(0.36, 1.85, 40, 1), p = cg.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, 0.028 * Math.sin(p.getX(i) * 62));
      cg.computeVertexNormals(); w.add(mesh(cg, std('#7a2a30', { side: THREE.DoubleSide, roughness: 0.9 }), [x + c * 0.62, 1.78, z + 0.11]));
    }
    w.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.7, 12), std('#b58a3a', { metalness: 0.8, roughness: 0.35 }), [x, 2.72, z + 0.11], [0, 0, Math.PI / 2]));
  }
  walls[2].add(mesh(new THREE.BoxGeometry(1.35, 1.35, 0.025), std('#fff', { map: canvasTexture(1024, 1024, suzani), roughness: 0.95 }), [0, 1.9, z + 0.03]));

  // stol
  const tw = canvasTexture(1024, 1024, (g, w, h) => { grain(g, w, h, '#6d4227', 'rgba(35,14,5,', 700); g.lineWidth = 10; g.strokeStyle = 'rgba(235,190,110,.8)'; g.beginPath(); g.arc(w / 2, h / 2, w * 0.42, 0, 7); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(w / 2, h / 2, w * 0.4, 0, 7); g.stroke(); });
  const topG = new THREE.CylinderGeometry(TABLE_R, TABLE_R, 0.012, 80);
  const woodM = std('#7a4526', { roughness: 0.42 });
  room.add(mesh(topG, [woodM, std('#fff', { map: tw, roughness: 0.5 }), woodM], [0, TABLE_Y - 0.006, 0]));
  room.add(lathe([[0, 0], [TABLE_R - 0.04, 0], [TABLE_R - 0.005, 0.01], [TABLE_R + 0.004, 0.022], [TABLE_R, 0.035]], woodM, [0, TABLE_Y - 0.041, 0], 80));
  room.add(lathe([[0.24, 0], [0.25, 0.02], [0.1, 0.06], [0.055, 0.13], [0.075, 0.24], [0.045, 0.32], [0.06, 0.5], [0.09, 0.58], [0.05, 0.62], [0.2, 0.69], [0.22, 0.705]], woodM));

  // dasturxon ustidagi narsalar (o'rtasi bo'sh — qo'llar uchun)
  const tea = new THREE.Group(); room.add(tea);
  for (const [x, zz] of [[-0.09, -0.33], [0.09, -0.33]]) { const p = piyola(); p.position.set(x, TABLE_Y, zz); tea.add(p); }

  // chiroq
  const brass = std('#c39a45', { metalness: 0.9, roughness: 0.3, side: THREE.DoubleSide }), lamp = new THREE.Group();
  const shade = lathe([[0.03, 0.2], [0.05, 0.19], [0.1, 0.13], [0.2, 0.05], [0.23, 0]], brass); shade.castShadow = false;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 20, 14), new THREE.MeshBasicMaterial({ color: '#fff1cf' })); bulb.position.y = 0.05;
  lamp.add(shade, bulb, mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.7, 8), brass, [0, 0.53, 0])); lamp.position.y = 2.22; lamp.traverse((o) => { o.castShadow = false; });
  room.add(lamp);

  const spot = new THREE.SpotLight('#fff0de', 15, 8, 1.12, 0.65, 1.7);
  spot.position.set(0.15, 2.75, 0.25); spot.target.position.set(0, 0.6, 0); spot.castShadow = true;
  spot.shadow.mapSize.setScalar(mobile ? 1024 : 2048); spot.shadow.focus = 0.56; spot.shadow.bias = -0.0006; spot.shadow.normalBias = 0.011; spot.shadow.radius = mobile ? 2 : 3; spot.shadow.camera.near = 0.6; spot.shadow.camera.far = 5;
  scene.add(spot, spot.target);
  const key = new THREE.DirectionalLight('#fff4ea', 1.25); scene.add(key, key.target); // kameraga ergashadi — yuzlar doim yorug'
  const rim = new THREE.DirectionalLight('#7fa6ff', 0.9); rim.position.set(-3, 2.2, -1.5); scene.add(rim);
  scene.add(new THREE.HemisphereLight('#f3ece4', '#5c4438', 0.4));
  return { room, tea, lamp, key, rim, spot };
}

function piyola() {
  const g = new THREE.Group(), m = std('#f7f2e6', { roughness: 0.15, side: THREE.DoubleSide });
  g.add(lathe([[0, 0.006], [0.018, 0.006], [0.02, 0], [0.022, 0.008], [0.036, 0.024], [0.046, 0.05], [0.044, 0.05], [0.034, 0.026], [0.018, 0.012], [0, 0.011]], m), lathe([[0.0405, 0.034], [0.0452, 0.046]], std('#1d3f86', { roughness: 0.2, side: THREE.DoubleSide })), mesh(new THREE.CircleGeometry(0.039, 32), std('#6d8a2c', { roughness: 0.05 }), [0, 0.036, 0], [-Math.PI / 2, 0, 0]));
  return g;
}
function teapot(color) {
  const g = new THREE.Group(), white = '#f7f2e6';
  const map = canvasTexture(512, 256, (c, w, h) => {
    c.fillStyle = color; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) { const x = (i + 0.5) * w / 4, y = h * 0.52; c.fillStyle = white; c.beginPath(); for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * Math.PI * 2 / 5; c.moveTo(x, y); c.ellipse(x + Math.cos(a) * 24, y + Math.sin(a) * 24, 25, 15, a, 0, 7); } c.fill(); c.strokeStyle = color; c.lineWidth = 2; for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * Math.PI * 2 / 5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 40, y + Math.sin(a) * 40); c.stroke(); } c.fillStyle = '#d9a63c'; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); }
    c.fillStyle = '#d9a63c'; c.fillRect(0, 18, w, 6); c.fillRect(0, h - 26, w, 5);
  });
  const m = std('#fff', { map, roughness: 0.16 }), w = std(white, { roughness: 0.16 }), body = [];
  for (let i = 0; i <= 18; i++) { const t = i / 18; body.push([0.028 + 0.046 * Math.sin(Math.PI * (0.12 + t * 0.78)), t * 0.115]); }
  g.add(lathe([[0, 0], [0.043, 0], ...body, [0, 0.116]], m), lathe([[0.046, 0], [0.04, 0.012], [0.016, 0.02], [0.007, 0.024], [0.012, 0.034], [0, 0.042]], m, [0, 0.114, 0]));
  const sp = new THREE.CatmullRomCurve3([[0.06, 0.035], [0.098, 0.05], [0.108, 0.09], [0.13, 0.118]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const hd = new THREE.CatmullRomCurve3([[-0.058, 0.1], [-0.105, 0.105], [-0.115, 0.06], [-0.066, 0.03]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  g.add(mesh(new THREE.TubeGeometry(sp, 20, 0.011, 12), w), mesh(new THREE.TubeGeometry(hd, 20, 0.007, 10), w));
  return g;
}
