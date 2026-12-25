// Jihozlarning 3D ko'rinishi. Har biri: dasta koordinata boshida, uchi +Y tomonda, uradigan yuzi +Z tomonda.
// `head` — raqib boshiga tegadigan nuqta. id lar src/shared/rules.js dagi jadval bilan bir xil.
import * as THREE from 'three';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
const steel = () => std('#c9ced4', { metalness: 0.95, roughness: 0.26 });
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function canvasTexture(w, h, draw, { repeat, srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const woodTex = () => canvasTexture(128, 512, (g, w, h) => {
  g.fillStyle = '#b07a45'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(${70 + Math.random() * 50},${35 + Math.random() * 25},12,${0.08 + Math.random() * 0.2})`; g.lineWidth = 0.6 + Math.random() * 2; const x = Math.random() * w; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 9, h * 0.3, x - 9, h * 0.6, x + 4, h); g.stroke(); }
});
let _wood;
const wood = () => (_wood ??= std('#ffffff', { map: woodTex(), roughness: 0.55 }));
const mesh = (geo, mat, pos, rot) => { const m = new THREE.Mesh(geo, mat); if (pos) m.position.set(...pos); if (rot) m.rotation.set(...rot); return m; };
const cyl = (r1, r2, h, mat, pos, rot, seg = 24) => mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat, pos, rot);
function plate(points, depth, mat, bevel = 0.0015) {
  const s = new THREE.Shape();
  points.forEach(([y, x, c], i) => (i === 0 ? s.moveTo(x, y) : c ? s.quadraticCurveTo(c[1], c[0], x, y) : s.lineTo(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 16 });
  g.translate(0, 0, -depth / 2); g.rotateY(-Math.PI / 2); // shakl (z, y) tekisligida
  return mesh(g, mat);
}

const BUILD = {
  gazeta() {
    const paper = canvasTexture(256, 512, (g, w, h) => {
      g.fillStyle = '#e9e3d3'; g.fillRect(0, 0, w, h); g.fillStyle = '#26221d'; g.font = '900 40px serif'; g.fillText('ZERIKMA', 14, 50); g.fillRect(12, 62, 232, 3);
      g.font = '700 17px serif'; g.fillText('Kim yutdi? Kim yedi?', 14, 86);
      for (let y = 100; y < h; y += 9) for (const x of [14, 136]) { if (y > 190 && y < 280 && x === 14) continue; g.fillStyle = 'rgba(40,36,30,.6)'; g.fillRect(x, y, 70 + Math.random() * 38, 3); }
      g.fillStyle = '#8b877c'; g.fillRect(14, 192, 106, 84);
    });
    const m = std('#fff', { map: paper, roughness: 0.95 }), g = new THREE.Group();
    g.add(cyl(0.024, 0.021, 0.5, m, [0, 0.17, 0]), cyl(0.017, 0.017, 0.502, std('#cfc8b6', { side: THREE.BackSide }), [0, 0.17, 0]));
    for (const y of [-0.08, 0.418]) for (let i = 0; i < 3; i++) g.add(mesh(new THREE.TorusGeometry(0.021 - i * 0.006, 0.0012, 6, 24), std('#b8b09c'), [0, y, 0], [Math.PI / 2, 0, 0]));
    return { group: g, head: V(0, 0.33, 0.024), grip: 0.0215 };
  },
  tovuq() {
    const y = std('#f4c52b', { roughness: 0.42 }), red = std('#d92f23', { roughness: 0.4 }), or = std('#f08a1d', { roughness: 0.45 }), g = new THREE.Group();
    // oyoqlaridan ushlanadi
    for (const s of [-1, 1]) { g.add(cyl(0.007, 0.006, 0.16, or, [s * 0.014, 0.02, 0], [0, 0, s * -0.06])); for (const a of [-0.6, 0, 0.6]) g.add(cyl(0.005, 0.003, 0.045, or, [s * 0.018 + Math.sin(a) * 0.018, -0.07, 0.012], [0.4, 0, -a + Math.PI])); }
    const body = new THREE.LatheGeometry([[0, 0.07], [0.03, 0.08], [0.056, 0.12], [0.06, 0.17], [0.048, 0.23], [0.03, 0.27], [0.021, 0.31], [0.019, 0.37], [0.021, 0.39]].map(([x, z]) => new THREE.Vector2(x, z)), 28);
    g.add(mesh(body, y), mesh(new THREE.SphereGeometry(0.034, 24, 18), y, [0, 0.415, 0]));
    g.add(mesh(new THREE.ConeGeometry(0.014, 0.045, 16), or, [0, 0.415, 0.048], [Math.PI / 2, 0, 0]));
    for (const [dy, dz, r] of [[0.036, 0.012, 0.013], [0.041, -0.004, 0.015], [0.033, -0.02, 0.012]]) g.add(mesh(new THREE.SphereGeometry(r, 14, 10), red, [0, 0.415 + dy, dz]));
    g.add(mesh(new THREE.SphereGeometry(0.011, 12, 10), red, [0, 0.388, 0.038]));
    for (const s of [-1, 1]) {
      g.add(mesh(new THREE.SphereGeometry(0.0115, 14, 10), std('#fff', { roughness: 0.2 }), [s * 0.02, 0.425, 0.022]), mesh(new THREE.SphereGeometry(0.0055, 10, 8), std('#111', { roughness: 0.2 }), [s * 0.024, 0.427, 0.031]));
      const w = mesh(new THREE.SphereGeometry(0.036, 18, 12), y, [s * 0.058, 0.17, 0], [0, 0, s * 0.35]); w.scale.set(0.35, 1.5, 0.8); g.add(w);
    }
    return { group: g, head: V(0, 0.36, 0.03), grip: 0.017 };
  },
  tova() {
    const iron = std('#26282b', { metalness: 0.75, roughness: 0.42 }), g = new THREE.Group();
    const p = new THREE.LatheGeometry([[0, 0], [0.095, 0], [0.108, 0.006], [0.128, 0.042], [0.132, 0.043], [0.112, 0.001], [0.098, -0.007], [0, -0.007]].map(([x, y]) => new THREE.Vector2(x, y)), 48);
    iron.side = THREE.DoubleSide;
    g.add(mesh(p, iron, [0, 0.31, 0.012], [-Math.PI / 2, 0, 0]), cyl(0.009, 0.012, 0.13, iron, [0, 0.13, -0.01], [-0.1, 0, 0]));
    g.add(mesh(new THREE.CapsuleGeometry(0.0165, 0.14, 8, 18), wood(), [0, 0, 0]));
    return { group: g, head: V(0, 0.31, 0.02) };
  },
  bolga() {
    const g = new THREE.Group(), s = steel();
    g.add(cyl(0.0135, 0.017, 0.47, wood(), [0, 0.145, 0]));
    g.add(mesh(new THREE.BoxGeometry(0.04, 0.042, 0.06), s, [0, 0.37, 0]), cyl(0.026, 0.022, 0.035, s, [0, 0.37, 0.045], [Math.PI / 2, 0, 0], 8), cyl(0.027, 0.027, 0.012, std('#e4e8ec', { metalness: 1, roughness: 0.15 }), [0, 0.37, 0.066], [Math.PI / 2, 0, 0]));
    g.add(plate([[0.352, -0.028], [0.388, -0.028], [0.363, -0.1, [0.385, -0.075]], [0.359, -0.1], [0.352, -0.028, [0.365, -0.07]]], 0.022, s));
    return { group: g, head: V(0, 0.37, 0.072), grip: 0.0155 };
  },
  bolta() {
    const g = new THREE.Group(), s = std('#8f979f', { metalness: 0.9, roughness: 0.38 }), red = std('#b3261c', { roughness: 0.45, metalness: 0.2 });
    const curve = new THREE.CatmullRomCurve3([V(0, -0.13, 0.018), V(0, -0.06, 0), V(0, 0.16, 0.006), V(0, 0.47, 0)]);
    const h = mesh(new THREE.TubeGeometry(curve, 40, 0.0165, 14), wood()); h.scale.x = 0.8;
    g.add(h, mesh(new THREE.SphereGeometry(0.02, 16, 12), wood(), [0, -0.13, 0.018]));
    g.add(plate([[0.395, -0.035], [0.455, -0.035], [0.46, 0.035], [0.495, 0.105, [0.465, 0.075]], [0.345, 0.105, [0.42, 0.128]], [0.393, 0.035, [0.385, 0.075]]], 0.022, red, 0.002));
    g.add(plate([[0.493, 0.1], [0.346, 0.1], [0.34, 0.118], [0.5, 0.118, [0.42, 0.146]]], 0.007, steel(), 0.002));
    g.add(plate([[0.398, -0.05], [0.452, -0.05], [0.452, -0.034], [0.398, -0.034]], 0.026, s));
    return { group: g, head: V(0, 0.42, 0.13) };
  },
  arra() {
    // Dasta halqasi: ushlagich tig'ga ko'ndalang (Z bo'ylab), barmoqlar teshikdan o'tadi — haqiqiy arradek.
    const g = new THREE.Group(), teeth = [[0.085, 0.056], [0.085, -0.052], [0.53, -0.014], [0.53, 0.04]];
    for (let y = 0.525; y > 0.09; y -= 0.0125) { teeth.push([y, 0.047], [y - 0.006, 0.056]); }
    g.add(plate(teeth, 0.0016, steel(), 0.0004));
    const h = new THREE.Shape(), hole = new THREE.Path();
    h.moveTo(-0.062, -0.026); h.bezierCurveTo(-0.045, -0.013, 0.045, -0.013, 0.066, -0.028); h.bezierCurveTo(0.083, -0.02, 0.078, 0.03, 0.066, 0.075); h.quadraticCurveTo(0.055, 0.105, 0.04, 0.128); h.bezierCurveTo(0.015, 0.105, -0.015, 0.115, -0.04, 0.128); h.quadraticCurveTo(-0.07, 0.09, -0.07, 0.04); h.quadraticCurveTo(-0.078, 0, -0.062, -0.026);
    hole.moveTo(-0.046, 0.017); hole.quadraticCurveTo(0, 0.012, 0.05, 0.017); hole.quadraticCurveTo(0.06, 0.035, 0.046, 0.055); hole.quadraticCurveTo(0, 0.062, -0.042, 0.055); hole.quadraticCurveTo(-0.056, 0.035, -0.046, 0.017); h.holes.push(hole);
    const hg = new THREE.ExtrudeGeometry(h, { depth: 0.012, bevelEnabled: true, bevelSize: 0.0035, bevelThickness: 0.006, bevelSegments: 4, curveSegments: 14 }); hg.translate(0, 0, -0.006); hg.rotateY(-Math.PI / 2);
    g.add(mesh(hg, std('#b9672a', { roughness: 0.42 })));
    for (const [y, z] of [[0.082, -0.03], [0.085, 0.03]]) g.add(cyl(0.006, 0.006, 0.027, std('#d9b45a', { metalness: 0.9, roughness: 0.3 }), [0, y, z], [0, 0, Math.PI / 2]));
    return { group: g, head: V(0, 0.33, 0.054), grip: 0.014 };
  },
  tarvuz() {
    const skin = canvasTexture(1024, 512, (g, w, h) => {
      g.fillStyle = '#2f7d32'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 11; i++) {
        g.beginPath(); const x0 = (i + 0.5) * w / 11;
        for (let y = 0; y <= h; y += 8) g.lineTo(x0 + (22 + 9 * Math.sin(y * 0.05 + i)) * Math.sin(y / h * Math.PI) + Math.random() * 12, y);
        for (let y = h; y >= 0; y -= 8) g.lineTo(x0 - (22 + 9 * Math.cos(y * 0.06 + i)) * Math.sin(y / h * Math.PI) - Math.random() * 12, y);
        g.fillStyle = '#0f3d18'; g.fill();
      }
    });
    const g = new THREE.Group(), m = mesh(new THREE.SphereGeometry(0.15, 40, 28), std('#fff', { map: skin, roughness: 0.32 }), [0, 0.12, 0]);
    m.scale.set(1, 1, 1.12);
    g.add(m, cyl(0.006, 0.009, 0.03, std('#6b7a33'), [0.02, 0.275, 0], [0, 0, -0.4]));
    return { group: g, head: V(0, -0.03, 0), twoHands: true };
  },
};

export function makeProp(id) {
  const b = (BUILD[id] ?? (() => { const g = new THREE.Group(); g.add(cyl(0.014, 0.018, 0.5, wood(), [0, 0.17, 0])); return { group: g, head: V(0, 0.38, 0.016) }; }))();
  b.group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  b.id = id;
  return b;
}

/** Chust do'ppisi: qora baxmal, oq qalampir naqshi. */
export function makeDoppi() {
  const g = new THREE.Group();
  const paisley = (c, x, y, s, r) => {
    c.save(); c.translate(x, y); c.rotate(r); c.scale(s, s); c.strokeStyle = '#f4efe2'; c.fillStyle = '#f4efe2'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(0, -46); c.bezierCurveTo(38, -30, 34, 30, 0, 34); c.bezierCurveTo(-34, 34, -36, -4, -6, -10); c.bezierCurveTo(14, -14, 14, -34, 0, -46); c.stroke();
    for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(Math.cos(i) * 11, 12 + Math.sin(i) * 11, 3.6, 0, 7); c.fill(); }
    c.restore();
  };
  const side = canvasTexture(1024, 128, (c, w, h) => {
    c.fillStyle = '#15161c'; c.fillRect(0, 0, w, h); c.fillStyle = '#f4efe2'; c.fillRect(0, h - 10, w, 4); c.fillRect(0, 8, w, 2);
    for (let i = 0; i < 16; i++) { const x = (i + 0.5) * w / 16; c.lineWidth = 3; c.strokeStyle = '#f4efe2'; c.beginPath(); c.arc(x, h - 14, 24, Math.PI, 0); c.stroke(); c.beginPath(); c.arc(x, h - 14, 13, Math.PI, 0); c.stroke(); c.beginPath(); c.arc(x, h - 58, 4, 0, 7); c.fill(); }
  });
  const top = canvasTexture(512, 512, (c, w) => {
    c.fillStyle = '#15161c'; c.fillRect(0, 0, w, w); c.strokeStyle = '#8a8472'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 256); c.lineTo(512, 256); c.moveTo(256, 0); c.lineTo(256, 512); c.stroke();
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y], i) => paisley(c, 256 + x * 100, 256 + y * 100, 1.7, Math.PI / 4 + i * Math.PI / 2 + Math.PI));
  });
  const R = 0.089, n = 64, H = 0.05;
  // to'rt qirrali: yuqorisi kvadratga yaqinlashadi
  const sq = (a, r, k) => { const c = Math.cos(a), s = Math.sin(a), q = r / Math.pow(Math.abs(c) ** (2 + k) + Math.abs(s) ** (2 + k), 1 / (2 + k)); return [c * q, s * q]; };
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const a = i / n * Math.PI * 2, [x1, z1] = sq(a, R, 0), [x2, z2] = sq(a, R * 0.9, 1.4);
    pos.push(x1, -0.045, z1 * 1.12, x2, H - 0.045, z2 * 1.12); uv.push(i / n, 0, i / n, 1);
    if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); s.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); s.setIndex(idx); s.computeVertexNormals();
  const tp = [0, H - 0.045 + 0.024, 0], tu = [0.5, 0.5], ti = [];
  for (let ring = 1; ring <= 5; ring++) for (let i = 0; i <= n; i++) {
    const a = i / n * Math.PI * 2, k = ring / 5, [x, z] = sq(a, R * 0.9 * k, 1.4), ridge = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    tp.push(x, H - 0.045 + 0.024 * (1 - k * k) + 0.007 * (1 - k) * ridge, z * 1.12); tu.push(0.5 + x / R / 2.4, 0.5 + z / R / 2.4);
  }
  for (let i = 0; i < n; i++) { ti.push(0, i + 2, i + 1); for (let r = 0; r < 4; r++) { const a = 1 + r * (n + 1) + i, b = a + n + 1; ti.push(a, a + 1, b, a + 1, b + 1, b); } }
  const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)); t.setAttribute('uv', new THREE.Float32BufferAttribute(tu, 2)); t.setIndex(ti); t.computeVertexNormals();
  for (const [geo, map] of [[s, side], [t, top]]) { const m = mesh(geo, std('#fff', { map, roughness: 0.9, side: THREE.DoubleSide })); m.castShadow = true; g.add(m); }
  return g;
}
