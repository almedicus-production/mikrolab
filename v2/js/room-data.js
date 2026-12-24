// Xona geometriyasi: faqat o'qlarga parallel qutilar (AABB).
// Shu ma'lumot ikki joyda ishlatiladi: tools/bake.mjs (yorug'lik xaritasini hisoblash) va room.js (chizish).
// Birlik — metr. y = 0 — ish stolining usti, pol y = -0.9. x — o'ngga, z — talaba tomonga.

export const FLOOR = -0.9, CEIL = 2.1, X0 = -3.4, X1 = 3.4, Z0 = -3.2, Z1 = 3.0;
export const SUN_DIR = norm([-1, 0.5, -0.42]);      // quyosh tomonga yo'nalish (derazadan)
export const SUN_RAD = [26, 22, 16.5];                // to'g'ridan-to'g'ri quyosh (irradiance)
export const SKY = [7.4, 8.8, 10.4];                   // deraza yorqinligi (radiance)
export const LED = [6.4, 5.9, 5.1];                  // shift paneli yorqinligi

function norm(v) { const l = Math.hypot(...v); return v.map(x => x / l); }

// mat: albedo (chiziqli RGB). d — 1 metrga to'g'ri keladigan teksellar.
export const MATS = {
  wall: [0.60, 0.65, 0.65], ceil: [0.80, 0.80, 0.79], floor: [0.30, 0.31, 0.31], tile: [0.74, 0.77, 0.77],
  cab: [0.72, 0.73, 0.72], cab2: [0.13, 0.27, 0.36], plinth: [0.10, 0.10, 0.11], counter: [0.13, 0.14, 0.15],
  bench: [0.135, 0.15, 0.162], leg: [0.55, 0.56, 0.57], frame: [0.78, 0.78, 0.77], door: [0.42, 0.29, 0.18], board: [0.85, 0.85, 0.85],
  equip: [0.74, 0.74, 0.72], dark: [0.05, 0.055, 0.06], shelf: [0.7, 0.7, 0.69], blue: [0.10, 0.23, 0.36], paper: [0.75, 0.73, 0.66],
};

const B = [];
const add = (mat, x0, y0, z0, x1, y1, z1, o = {}) => B.push({ mat, a: [x0, y0, z0], b: [x1, y1, z1], d: 24, ...o });

// ---- qobiq ----
add('floor', X0 - .2, FLOOR - .2, Z0 - .2, X1 + .2, FLOOR, Z1 + .2, { d: 26 });
add('ceil', X0 - .2, CEIL, Z0 - .2, X1 + .2, CEIL + .2, Z1 + .2, { d: 12 });
add('wall', X0 - .2, FLOOR, Z0 - .2, X1 + .2, CEIL, Z0, { d: 26 });
add('wall', X0 - .2, FLOOR, Z1, X1 + .2, CEIL, Z1 + .2, { d: 10 });
add('wall', X1, FLOOR, Z0, X1 + .2, CEIL, Z1, { d: 16 });
// chap devor va derazalar
export const WINDOWS = [[-2.75, -1.45], [-1.15, 0.15], [0.45, 1.75]];
const WY0 = 0.02, WY1 = 1.78;
add('wall', X0 - .2, FLOOR, Z0, X0, WY0, Z1, { d: 16 });
add('wall', X0 - .2, WY1, Z0, X0, CEIL, Z1, { d: 16 });
let pz = Z0;
for (const [a, b] of WINDOWS) { add('wall', X0 - .2, WY0, pz, X0, WY1, a, { d: 20 }); pz = b; }
add('wall', X0 - .2, WY0, pz, X0, WY1, Z1, { d: 16 });
for (const [a, b] of WINDOWS) {
  const x = X0 - .14, w = .05, t = .045;
  add('frame', x, WY0, a, x + w, WY0 + t, b); add('frame', x, WY1 - t, a, x + w, WY1, b);
  for (const z of [a, (a + b) / 2 - t / 2, b - t]) add('frame', x, WY0 + t, z, x + w, WY1 - t, z + t);
  add('frame', x, 1.28, a + t, x + w, 1.28 + t, b - t);
  add('shelf', X0 - .2, WY0 - .03, a - .05, X0 + .14, WY0, b + .05);          // deraza tokchasi
}
// plitkali qism (orqa devor, stol usti)
add('tile', X0, 0.0, Z0, X1, 0.62, Z0 + .012, { d: 46, tex: 'tile' });

// ---- orqa devor bo'ylab mebel ----
const CZ = Z0 + .62;
add('plinth', X0, FLOOR, Z0, X1, FLOOR + .1, CZ - .06, { d: 30 });
add('cab', X0, FLOOR + .1, Z0, X1, -.06, CZ - .02, { d: 30 });
add('counter', X0, -.06, Z0, X1, -.02, CZ + .02, { d: 46 });
for (let i = 0; i < 14; i++) {
  const x = X0 + .02 + i * .486, w = .472, drawer = i % 4 === 1;
  const m = i % 5 === 2 ? 'cab2' : 'cab';
  if (drawer) for (let k = 0; k < 3; k++) add(m, x, FLOOR + .115 + k * .24, CZ - .02, x + w, FLOOR + .345 + k * .24, CZ, { d: 46, handle: 'h' });
  else { add(m, x, FLOOR + .115, CZ - .02, x + w, -.255, CZ, { d: 46, handle: i % 2 ? 'l' : 'r' }); add(m, x, -.243, CZ - .02, x + w, -.075, CZ, { d: 46, handle: 'h' }); }
}
// yuqori javonlar
for (const [xa, xb] of [[-2.6, -0.7], [0.55, 2.9]]) {
  add('shelf', xa, .62, Z0, xb, .645, Z0 + .3, { d: 36 });
  add('shelf', xa, .98, Z0, xb, 1.005, Z0 + .3, { d: 30 });
  for (const x of [xa, xb - .025]) add('shelf', x, .645, Z0, x + .025, 1.3, Z0 + .3, { d: 30 });
  add('shelf', xa, 1.3, Z0, xb, 1.325, Z0 + .3, { d: 30 });
}
// stol usti uskunalari
add('equip', -2.55, -.02, Z0 + .08, -1.95, .46, Z0 + .54, { d: 60, id: 'incub' });          // termostat
add('dark', -2.50, .05, Z0 + .54, -2.12, .41, Z0 + .546, { d: 50, tex: 'glassdoor' });
add('equip', -0.52, -.02, Z0 + .14, -0.06, .20, Z0 + .52, { d: 60, id: 'centri' });           // sentrifuga
add('dark', -0.46, .03, Z0 + .52, -0.12, .10, Z0 + .524, { d: 50 });
add('equip', 1.72, -.02, Z0 + .08, 2.42, .34, Z0 + .54, { d: 60, id: 'bath' });
add('blue', 1.72, .34, Z0 + .08, 2.42, .37, Z0 + .54, { d: 40 });
add('paper', 0.30, -.02, Z0 + .2, 0.52, .05, Z0 + .5, { d: 60 });
add('blue', 0.31, .05, Z0 + .21, 0.50, .075, Z0 + .49, { d: 60 });
// o'ng tomondagi baland shkaf, eshik, doska
add('cab', 2.8, FLOOR, -2.3, X1, 1.2, -1.2, { d: 26 });
add('cab', 2.785, FLOOR + .08, -2.28, 2.8, 1.18, -1.76, { d: 26 }); add('cab', 2.785, FLOOR + .08, -1.74, 2.8, 1.18, -1.22, { d: 26 });
add('door', X1 - .04, FLOOR, 0.6, X1, 1.15, 1.5, { d: 20 });
add('board', -1.4, .1, Z1 - .03, 1.4, 1.3, Z1, { d: 12 });
add('cab', 1.9, FLOOR, Z1 - .5, 3.1, .9, Z1, { d: 12 });
// ikkinchi stol (orqada, o'ngda va chapda ko'rinadi)
for (const [xa, xb] of [[-3.0, -1.35], [1.35, 3.0]]) {
  add('bench', xa, -.04, -1.55, xb, 0, -.85, { d: 40 });
  add('cab', xa + .06, FLOOR + .1, -1.45, xa + .5, -.04, -.95, { d: 30 }); add('cab', xb - .5, FLOOR + .1, -1.45, xb - .06, -.04, -.95, { d: 30 });
  add('plinth', xa + .08, FLOOR, -1.42, xa + .48, FLOOR + .1, -.98, { d: 20 }); add('plinth', xb - .48, FLOOR, -1.42, xb - .08, FLOOR + .1, -.98, { d: 20 });
}
// asosiy ish stoli
add('bench', -1.0, -.032, -.42, 1.0, 0, .46, { d: 150, id: 'bench', noSun: true });
add('leg', -.94, FLOOR, -.36, -.48, -.032, .38, { d: 24 }); add('leg', .48, FLOOR, -.36, .94, -.032, .38, { d: 24 });

export const BOXES = B;
// Shift panellari: [x, z, yarim kenglik x, yarim z]
export const PANELS = [-1.9, 0, 1.9].flatMap(x => [-1.7, 0.35, 2.1].map(z => [x, z, .6, .15]));
export const WIN = { x: X0 - .2, y0: WY0, y1: WY1 };

// ---- yorug'lik xaritasi atlasini joylash (bake va runtime bir xil natija beradi) ----
export const ATLAS = 1024, ATLAS_H = 512;
export const LM_SCALE = 14;      // xaritadagi 1.0 = shuncha irradiance (sqrt bilan kodlangan)
const inBox = (p, b, e = 1e-4) => p.every((v, i) => v > b.a[i] - e && v < b.b[i] + e);

export function buildFaces() {
  const faces = [];
  BOXES.forEach((bx, bi) => {
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3, pos = s > 0 ? bx.b[ax] : bx.a[ax];
      const lu = bx.b[u] - bx.a[u], lv = bx.b[v] - bx.a[v];
      // tashqariga qaragan yoki boshqa quti ichida yashiringan yuzalar tashlab yuboriladi
      let vis = 0;
      for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) {
        const p = []; p[ax] = pos + s * .003; p[u] = bx.a[u] + lu * (i + .5) / 7; p[v] = bx.a[v] + lv * (j + .5) / 7;
        const inside = p[0] > X0 - .2 && p[0] < X1 && p[1] > FLOOR && p[1] < CEIL && p[2] > Z0 && p[2] < Z1;
        if (inside && !BOXES.some((o, k) => k !== bi && inBox(p, o, -1e-5))) vis++;
      }
      if (!vis) continue;
      faces.push({ bi, ax, s, u, v, pos, lu, lv, w: Math.max(3, Math.ceil(lu * bx.d)), h: Math.max(3, Math.ceil(lv * bx.d)) });
    }
  });
  // tokchali joylash (shelf packing)
  const order = [...faces].sort((a, b) => b.h - a.h || b.w - a.w);
  let x = 1, y = 1, row = 0;
  for (const f of order) {
    if (x + f.w + 2 > ATLAS) { x = 1; y += row + 2; row = 0; }
    f.x = x; f.y = y; x += f.w + 2; row = Math.max(row, f.h);
  }
  if (y + row > ATLAS_H) throw new Error('atlas toldi: ' + (y + row));
  faces.used = y + row;
  return faces;
}
