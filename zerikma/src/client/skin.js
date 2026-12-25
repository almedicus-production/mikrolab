// Teri va ko'z materiallari hamda teri to'rini silliqlash. Tashqi rasm ishlatilmaydi: teshikcha, ajin, bo'g'im burmasi,
// tirnoq va ko'z kamalagi shu yerda kod bilan hosil qilinadi, MakeHuman terisining rangi ustiga qo'shiladi.
import * as THREE from 'three';

const V3 = THREE.Vector3;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------------ mayda relyef teksturasi
function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }

/** Takrorlanadigan katak shovqini: teri burmalari katak chegaralari bo'lib chiqadi. */
function cells(S, n, seed) {
  const r = rng(seed), px = new Float32Array(n * n), py = new Float32Array(n * n), sz = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) { px[i] = 0.1 + r() * 0.8; py[i] = 0.1 + r() * 0.8; sz[i] = r(); }
  const f1 = new Float32Array(S * S), edge = new Float32Array(S * S), size = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S * n, v = y / S * n, cx = Math.floor(u), cy = Math.floor(v);
    let a = 9, b = 9, s = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const k = ((cy + j + n) % n) * n + (cx + i + n) % n, d = Math.hypot(cx + i + px[k] - u, cy + j + py[k] - v);
      if (d < a) { b = a; a = d; s = sz[k]; } else if (d < b) b = d;
    }
    f1[y * S + x] = a; edge[y * S + x] = b - a; size[y * S + x] = s;
  }
  return { f1, edge, size };
}
/** Takrorlanadigan yumshoq shovqin (dog'lar, tomirlar, kamalak tolalari uchun). */
function fbm(S, seed) {
  const out = new Float32Array(S * S);
  for (let o = 0, n = 4, amp = 0.5; o < 5; o++, n *= 2, amp *= 0.55) {
    const r = rng(seed + o), g = Float32Array.from({ length: n * n }, r);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S * n, v = y / S * n, i = Math.floor(u), j = Math.floor(v), a = smooth(0, 1, u - i), b = smooth(0, 1, v - j), i1 = (i + 1) % n, j1 = (j + 1) % n;
      out[y * S + x] += amp * ((g[j * n + i] * (1 - a) + g[j * n + i1] * a) * (1 - b) + (g[j1 * n + i] * (1 - a) + g[j1 * n + i1] * a) * b);
    }
  }
  let lo = 9, hi = -9; for (const v of out) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  return out.map((v) => (v - lo) / (hi - lo));
}
/** RG — balandlik qiyaligi, B — balandlik, A — yumshoq shovqin. */
function reliefTexture(S, height, soft) {
  const d = new Uint8Array(S * S * 4), at = (x, y) => height[((y + S) % S) * S + (x + S) % S], k = S / 256;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4;
    d[i] = clamp(0.5 + (at(x + 1, y) - at(x - 1, y)) * k) * 255; d[i + 1] = clamp(0.5 + (at(x, y + 1) - at(x, y - 1)) * k) * 255;
    d[i + 2] = clamp(at(x, y)) * 255; d[i + 3] = soft[y * S + x] * 255;
  }
  const t = new THREE.DataTexture(d, S, S);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
let relief;
/** Yuz (teshikchalar) va qo'l (ko'pburchak burmalar) uchun relyef; hamma odam uchun bitta. */
function reliefs() {
  if (relief) return relief;
  const S = 512, soft = fbm(S, 7), a = cells(S, 30, 11), b = cells(S, 19, 23), c = cells(S, 46, 5);
  const pore = new Float32Array(S * S), crease = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) {
    pore[i] = 0.8 - 0.55 * (1 - smooth(0.05, 0.12 + 0.24 * a.size[i], a.f1[i])) - 0.2 * (1 - smooth(0, 0.18, c.edge[i])) + 0.2 * (soft[i] - 0.5);
    crease[i] = 0.85 - 0.45 * (1 - smooth(0, 0.22, b.edge[i])) - 0.3 * (1 - smooth(0, 0.24, c.edge[i])) + 0.15 * (soft[i] - 0.5);
  }
  return relief = { pore: reliefTexture(S, pore, soft), crease: reliefTexture(S, crease, soft) };
}

// ------------------------------------------------------------------ to'rni silliqlash
/**
 * Tanlangan uchburchaklarni to'rtga bo'ladi; yangi nuqtalar normalga qarab egilgan sirtga qo'yiladi (PN-uchburchak),
 * shuning uchun barmoq va yuz chetlari burchakli ko'rinmaydi. Tekstura choklari yorilmaydi: ikki tomon bir xil hisoblanadi.
 */
export function refine(geo, index, pick) {
  const src = geo.attributes, n0 = src.position.count, mids = new Map(), pairs = [], out = [], chosen = [];
  for (let i = 0; i < index.length; i += 3) chosen.push(pick(index[i]) || pick(index[i + 1]) || pick(index[i + 2]));
  // chok bo'ylab ikkala tomon ham bo'linishi uchun qirralar joylashuv bo'yicha solishtiriladi
  const weld = welded(src.position), ek = (a, b) => { a = weld[a]; b = weld[b]; return a < b ? a * 1e6 + b : b * 1e6 + a; }, split = new Set();
  for (let i = 0; i < index.length; i += 3) if (chosen[i / 3]) for (let k = 0; k < 3; k++) split.add(ek(index[i + k], index[i + (k + 1) % 3]));
  const mid = (a, b) => {
    if (!split.has(ek(a, b))) return -1;
    const k = a < b ? a * 1e6 + b : b * 1e6 + a;
    let m = mids.get(k);
    if (m === undefined) { mids.set(k, m = n0 + pairs.length); pairs.push([Math.min(a, b), Math.max(a, b)]); }
    return m;
  };
  for (let i = 0; i < index.length; i += 3) {
    let t = [index[i], index[i + 1], index[i + 2]], m = [mid(t[0], t[1]), mid(t[1], t[2]), mid(t[2], t[0])];
    const c = m.filter((x) => x >= 0).length;
    if (!c) { out.push(...t); continue; }
    if (c === 3) { out.push(t[0], m[0], m[2], m[0], t[1], m[1], m[2], m[1], t[2], m[0], m[1], m[2]); continue; }
    while (c === 1 ? m[0] < 0 : m[2] >= 0) { t = [t[1], t[2], t[0]]; m = [m[1], m[2], m[0]]; }
    if (c === 1) out.push(t[0], m[0], t[2], m[0], t[1], t[2]);
    else out.push(m[0], t[1], m[1], t[0], m[0], m[1], t[0], m[1], t[2]);
  }
  const N = n0 + pairs.length, res = new THREE.BufferGeometry(), a = new V3(), b = new V3(), na = new V3(), nb = new V3(), d = new V3();
  const grow = (at) => { const arr = new at.array.constructor(N * at.itemSize); arr.set(at.array); return new THREE.BufferAttribute(arr, at.itemSize); };
  const lerp = (at) => { const o = grow(at), s = at.itemSize; pairs.forEach(([p, q], i) => { for (let k = 0; k < s; k++) o.array[(n0 + i) * s + k] = (at.array[p * s + k] + at.array[q * s + k]) / 2; }); return o; };
  const pos = grow(src.position), nor = grow(src.normal), si = grow(src.skinIndex), sw = grow(src.skinWeight);
  pairs.forEach(([p, q], i) => {
    a.fromBufferAttribute(src.position, p); b.fromBufferAttribute(src.position, q); na.fromBufferAttribute(src.normal, p); nb.fromBufferAttribute(src.normal, q);
    d.subVectors(b, a);
    const wa = d.dot(na), wb = -d.dot(nb), v = 2 * (d.dot(na) + d.dot(nb)) / Math.max(1e-12, d.lengthSq());
    a.add(b).multiplyScalar(0.5);
    // o'tkir burchakda (tirnoq cheti, qovoq) bo'rttirilmaydi
    if (na.dot(nb) > 0.2) a.addScaledVector(na, -wa / 8).addScaledVector(nb, -wb / 8);
    pos.setXYZ(n0 + i, a.x, a.y, a.z);
    na.add(nb); if (na.lengthSq() > 0.8) na.addScaledVector(d, -v * 0.5);
    na.normalize(); nor.setXYZ(n0 + i, na.x, na.y, na.z);
    const w = new Map();
    for (const u of [p, q]) for (let k = 0; k < 4; k++) { const j = src.skinIndex.getComponent(u, k); w.set(j, (w.get(j) ?? 0) + src.skinWeight.getComponent(u, k)); }
    const top = [...w].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = top.reduce((s, x) => s + x[1], 0) || 1;
    for (let k = 0; k < 4; k++) { si.setComponent(n0 + i, k, top[k]?.[0] ?? 0); sw.setComponent(n0 + i, k, (top[k]?.[1] ?? 0) / sum); }
  });
  for (const [k, v] of Object.entries({ position: pos, normal: nor, uv: lerp(src.uv), skinIndex: si, skinWeight: sw })) res.setAttribute(k, v);
  if (geo.morphAttributes.position) { res.morphAttributes.position = geo.morphAttributes.position.map(lerp); res.morphTargetsRelative = true; }
  return { geo: res, index: out };
}
/** Bir joydagi (tekstura choki uchun ikkilangan) nuqtalarga bitta raqam beradi. */
function welded(p) {
  const m = new Map(), r = new Int32Array(p.count);
  for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1e6)).join(); let v = m.get(k); if (v === undefined) m.set(k, v = i); r[i] = v; }
  return r;
}

// ------------------------------------------------------------------ teri xaritasi (nuqta bo'yicha)
const FINGERS = ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb'];
/**
 * aFinger = [barmoq bo'ylab joy (0,1,2 — bo'g'imlar, 3 — uchi), yonlama joy (±1 — barmoq cheti), orqa tomonlik (+1 orqa, −1 kaft), qo'l]
 * aTone   = [qizillik, chuqurlik (soya), soqol, lab atrofi]
 */
export function mapSkin(geo, index, { rest, joints, male, mouth, eyeY, headBox }) {
  const P = geo.attributes.position, N = geo.attributes.normal, J = geo.attributes.skinIndex, W = geo.attributes.skinWeight, n = P.count;
  const F = new Float32Array(n * 4), T = new Float32Array(n * 4), p = new V3(), nn = new V3(), d = new V3();
  // chuqurliklar: qo'shni nuqtalar normal tomonda bo'lsa joy botiq
  const w = welded(P), acc = new Float32Array(n * 3), cnt = new Float32Array(n), len = new Float32Array(n);
  const edges = []; for (let i = 0; i < index.length; i += 3) for (let k = 0; k < 3; k++) edges.push(w[index[i + k]], w[index[i + (k + 1) % 3]]);
  for (let i = 0; i < edges.length; i += 2) for (const [a, b] of [[edges[i], edges[i + 1]], [edges[i + 1], edges[i]]]) {
    d.fromBufferAttribute(P, b).sub(p.fromBufferAttribute(P, a)); const l = d.length(); len[a] += l; cnt[a]++; acc[a * 3] += d.x; acc[a * 3 + 1] += d.y; acc[a * 3 + 2] += d.z;
  }
  let cav = new Float32Array(n);
  for (let i = 0; i < n; i++) if (cnt[i]) cav[i] = clamp((acc[i * 3] * N.getX(i) + acc[i * 3 + 1] * N.getY(i) + acc[i * 3 + 2] * N.getZ(i)) / len[i] * 2.4, -0.5, 1);
  for (let r = 0; r < 3; r++) { const s = new Float32Array(n), c = new Float32Array(n); for (let i = 0; i < edges.length; i += 2) { const a = edges[i], b = edges[i + 1]; s[a] += cav[b]; c[a]++; s[b] += cav[a]; c[b]++; } cav = cav.map((v, i) => (c[i] ? v * 0.5 + s[i] / c[i] * 0.5 : v)); }

  const hands = ['Left', 'Right'].map((s) => {
    const W0 = rest[s + 'Hand'].p, f = rest[s + 'HandMiddle1'].p.clone().sub(W0).normalize();
    const a = rest[s + 'HandIndex1'].p.clone().sub(rest[s + 'HandPinky1'].p); a.addScaledVector(f, -a.dot(f)).normalize();
    const back = f.clone().cross(a).multiplyScalar(s === 'Right' ? 1 : -1); // kaft orqasiga qaragan
    const ids = new Set(joints.map((j, i) => (j.name.startsWith(s + 'Hand') ? i : -1)).filter((i) => i >= 0));
    const rays = FINGERS.map((name) => {
      const q = [1, 2, 3].map((i) => rest[`${s}Hand${name}${i}`].p), dir = q[2].clone().sub(q[1]).normalize(), id = joints.findIndex((j) => j.name === `${s}Hand${name}3`);
      let tip = 0.01; const sum = new V3(), own = [];
      for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) if (J.getComponent(i, k) === id && W.getComponent(i, k) > 0.6) { d.fromBufferAttribute(P, i).sub(q[2]); const t = d.dot(dir); tip = Math.max(tip, t); sum.add(d.addScaledVector(dir, -t)); own.push(i); }
      // barmoq uchining yumshoq tomoni o'qdan kaft tomonga chiqib turadi — bosh barmoq orqasi shundan topiladi
      const b = name === 'Thumb' ? sum.negate().normalize() : back.clone().addScaledVector(dir, -back.dot(dir)).normalize(), side = b.clone().cross(dir).normalize();
      let lo = 9, hi = -9; for (const i of own) { const l = d.fromBufferAttribute(P, i).sub(q[2]).dot(side); lo = Math.min(lo, l); hi = Math.max(hi, l); }
      return { q: [...q, q[2].clone().addScaledVector(dir, tip)], b, side, half: (hi - lo) / 2, mid: (hi + lo) / 2, ids: [1, 2, 3].map((i) => joints.findIndex((j) => j.name === `${s}Hand${name}${i}`)) };
    });
    return { ids, rays, back, W0 };
  });
  const [ex, front] = [headBox.max.x, headBox.max.z], head = joints.findIndex((j) => j.name === 'Head');
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(P, i); nn.fromBufferAttribute(N, i);
    let red = 0, beard = 0, lip = 0;
    const own = (id) => { let s = 0; for (let k = 0; k < 4; k++) if (id(J.getComponent(i, k))) s += W.getComponent(i, k); return s; };
    for (const H of hands) {
      const hw = own((j) => H.ids.has(j));
      if (hw < 0.02) continue;
      let best = null, bw = -1;
      for (const r of H.rays) {
        const fw = own((j) => r.ids.includes(j));
        // kaftda eng yaqin barmoq nuri olinadi
        const base = d.subVectors(p, r.q[0]), l = base.dot(r.side), score = fw * 10 - Math.abs(l) * 10;
        if (score > bw) { bw = score; best = r; }
      }
      const r = best; let s = 0, near = 1e9, lat = 0;
      for (let k = 0; k < 3; k++) {
        const u = r.q[k + 1].clone().sub(r.q[k]), L = u.length(); u.divideScalar(L);
        const t = d.subVectors(p, r.q[k]).dot(u), tc = clamp(t / L, k === 0 ? -9 : 0, k === 2 ? 1.1 : 1), dist = d.addScaledVector(u, -tc * L).length();
        if (dist < near) { near = dist; s = k + tc; lat = (d.dot(r.side) - (k === 2 ? r.mid : 0)) / r.half; }
      }
      let dorsal = clamp(nn.dot(s > 0 ? r.b : H.back) * 1.3, -1, 1);
      // bosh barmoq tagidagi do'mboqda bo'g'im burmasi bo'lmaydi
      if (r === H.rays[4] && dorsal < 0) dorsal *= smooth(1.25, 1.7, s);
      F.set([s, clamp(lat, -2, 2), dorsal, smooth(0.02, 0.5, hw)], i * 4);
      const kn = Math.max(Math.exp(-((s - 0) ** 2) / 0.03), 0.8 * Math.exp(-((s - 1) ** 2) / 0.03), 0.6 * Math.exp(-((s - 2) ** 2) / 0.05));
      red = hw * Math.max(kn * smooth(0, 0.6, dorsal) * 0.75, smooth(2.3, 3, s) * 0.75, smooth(0.1, 0.8, -dorsal) * 0.5);
    }
    if (own((j) => j === head) > 0.5) {
      const x = Math.abs(p.x), z = p.z, up = (p.y - mouth.y) / (eyeY - mouth.y); // 0 — og'iz, 1 — ko'z
      const face = smooth(front - 0.11, front - 0.06, z);
      const nose = Math.exp(-((x / 0.016) ** 2) - ((up - 0.42) / 0.2) ** 2) * smooth(mouth.z - 0.004, mouth.z + 0.012, z);
      const cheek = Math.exp(-(((x - 0.043) / 0.022) ** 2) - ((up - 0.45) / 0.3) ** 2), ear = smooth(ex - 0.02, ex - 0.005, x) * smooth(-0.3, 0.2, up) * (1 - smooth(1.4, 1.8, up));
      const eye = Math.exp(-(((x - 0.031) / 0.02) ** 2) - ((up - 0.86) / 0.13) ** 2), chin = Math.exp(-((x / 0.02) ** 2) - ((up + 0.55) / 0.2) ** 2);
      red = Math.max(face * Math.max(nose * 0.8, cheek * 0.7, eye * 0.45, chin * 0.4), ear * 0.5);
      lip = Math.exp(-((x / 0.034) ** 4) - ((up) / 0.26) ** 4) * face;
      if (male) beard = face * smooth(0.36, 0.06, up - 0.35 * smooth(0.03, 0.065, x)) * smooth(-1.25, -0.75, up);
    }
    T.set([red, clamp(cav[w[i]]), beard, lip], i * 4);
  }
  geo.setAttribute('aFinger', new THREE.BufferAttribute(F, 4)); geo.setAttribute('aTone', new THREE.BufferAttribute(T, 4));
}

/** Qo'l orqasiga paylar va mushak bo'g'imlarini bo'rttiradi, so'ng qo'l normallarini qayta hisoblaydi. */
export function sculptHands(geo, index, strength = 1) {
  const P = geo.attributes.position, N = geo.attributes.normal, F = geo.attributes.aFinger, n = P.count, w = welded(P), move = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const s = F.getX(i), lat = Math.abs(F.getY(i)), back = smooth(-0.05, 0.5, F.getZ(i)) * F.getW(i);
    if (!back) continue;
    const rope = Math.exp(-((lat / 0.42) ** 2)), dip = smooth(0.6, 1.15, lat);
    const tendon = smooth(-2.1, -1.1, s) * smooth(0.25, -0.15, s), knuckle = Math.exp(-(((s + 0.02) / 0.2) ** 2)), pip = Math.exp(-(((s - 1) / 0.13) ** 2)), dipj = Math.exp(-(((s - 2) / 0.12) ** 2));
    move[i] = back * strength * 0.001 * (tendon * (1.5 * rope - 1.1 * dip) + knuckle * (1.7 * Math.exp(-((lat / 0.6) ** 2)) - 1.2 * dip) + 0.8 * pip + 0.4 * dipj);
  }
  for (let i = 0; i < n; i++) { const m = move[w[i]]; if (m) P.setXYZ(i, P.getX(i) + N.getX(w[i]) * m, P.getY(i) + N.getY(w[i]) * m, P.getZ(i) + N.getZ(w[i]) * m); }
  const acc = new Float32Array(n * 3), a = new V3(), b = new V3(), c = new V3();
  for (let i = 0; i < index.length; i += 3) {
    if (F.getW(index[i]) < 0.02) continue;
    a.fromBufferAttribute(P, index[i]); b.fromBufferAttribute(P, index[i + 1]).sub(a); c.fromBufferAttribute(P, index[i + 2]).sub(a); b.cross(c);
    for (let k = 0; k < 3; k++) { const v = w[index[i + k]] * 3; acc[v] += b.x; acc[v + 1] += b.y; acc[v + 2] += b.z; }
  }
  for (let i = 0; i < n; i++) if (F.getW(i) > 0.9) { a.fromArray(acc, w[i] * 3); if (a.lengthSq()) { a.normalize(); N.setXYZ(i, a.x, a.y, a.z); } }
}

// ------------------------------------------------------------------ teri materiali
const LIGHT = `
  vec3 gSoft; float gOcc = 1.0;
  // Terida yorug'lik ichkariga kirib tarqaladi: qizil nur uzoqroq, ko'k nur yaqinroq — soya chegarasi yumshoq va iliq chiqadi.
  void RE_Direct_Skin( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
    float soft = dot(gSoft, directLight.direction), fine = dot(geometryNormal, directLight.direction);
    vec3 nl = mix(vec3(soft), vec3(fine), vec3(0.35, 0.7, 0.85)), wrap = vec3(0.24, 0.14, 0.1);
    vec3 k = saturate((nl + wrap) / (1.0 + wrap)); k *= mix(vec3(1.0), k, wrap);
    reflectedLight.directDiffuse += directLight.color * k * BRDF_Lambert(material.diffuseContribution);
    vec3 spec = BRDF_GGX(directLight.direction, geometryViewDir, geometryNormal, material);
    #ifdef HI
      PhysicalMaterial oil = material; oil.roughness = max(0.2, material.roughness * 0.6);
      spec = mix(spec, BRDF_GGX(directLight.direction, geometryViewDir, geometryNormal, oil), 0.22);
    #endif
    reflectedLight.directSpecular += directLight.color * saturate(fine) * spec * gOcc;
  }
  #undef RE_Direct
  #define RE_Direct RE_Direct_Skin`;

/** part: 'yuz' | 'tana'. hi=false — telefonlar uchun yengil variant (relyef bitta yo'nalishda olinadi). */
export function skinMaterial({ map, color, part, hi }) {
  const m = new THREE.MeshStandardMaterial({ map, color, roughness: 0.5, envMapIntensity: 0.9 }), r = reliefs(), face = part === 'yuz';
  if (hi) m.defines.HI = '';
  m.onBeforeCompile = (sh) => {
    sh.uniforms.tRelief = { value: face ? r.pore : r.crease };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aFinger; attribute vec4 aTone;
      varying vec4 vFinger; varying vec4 vTone; varying vec3 vRest; varying vec3 vRestN; varying mat3 vTurn;`)
      .replace('#include <skinnormal_vertex>', `#include <skinnormal_vertex>
      vFinger = aFinger; vTone = aTone; vRest = position; vRestN = normal;
      #ifdef USE_SKINNING
        vTurn = normalMatrix * mat3(skinMatrix);
      #else
        vTurn = normalMatrix;
      #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D tRelief;
      varying vec4 vFinger; varying vec4 vTone; varying vec3 vRest; varying vec3 vRestN; varying mat3 vTurn;
      ${face ? '#define YUZ' : ''}
      vec3 gW, gGrad = vec3(0.0); vec4 gSoftNoise; float gRough = 0.5, gNail = 0.0, gLip = 0.0;
      // relyef uch tomondan proyeksiya qilinadi — tekstura choki va cho'zilish yo'q
      #ifdef HI
        vec4 relief(float scale) {
          vec4 x = texture2D(tRelief, vRest.zy * scale), y = texture2D(tRelief, vRest.xz * scale), z = texture2D(tRelief, vRest.xy * scale);
          x.xy -= 0.5; y.xy -= 0.5; z.xy -= 0.5;
          return vec4(vec3(0.0, x.y, x.x) * gW.x + vec3(y.x, 0.0, y.y) * gW.y + vec3(z.x, z.y, 0.0) * gW.z, x.z * gW.x + y.z * gW.y + z.z * gW.z);
        }
        float softNoise(float scale) { return texture2D(tRelief, vRest.zy * scale).a * gW.x + texture2D(tRelief, vRest.xz * scale + 0.3).a * gW.y + texture2D(tRelief, vRest.xy * scale + 0.6).a * gW.z; }
      #else
        // telefon: faqat asosiy yo'nalish, bitta o'qish
        vec4 single(float scale) {
          vec3 p = vRest * scale, dx = dFdx(p), dy = dFdy(p);
          return gW.x > 0.5 ? textureGrad(tRelief, p.zy, dx.zy, dy.zy) : gW.y > 0.5 ? textureGrad(tRelief, p.xz, dx.xz, dy.xz) : textureGrad(tRelief, p.xy, dx.xy, dy.xy);
        }
        vec4 relief(float scale) {
          vec4 t = single(scale); vec2 g = t.xy - 0.5;
          return vec4(gW.x > 0.5 ? vec3(0.0, g.y, g.x) : gW.y > 0.5 ? vec3(g.x, 0.0, g.y) : vec3(g, 0.0), t.z);
        }
        float softNoise(float scale) { return single(scale).a; }
      #endif
      float line(float x, float w) { return exp(-x * x / (w * w)); }`)
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${LIGHT}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      gW = pow(abs(normalize(vRestN)), vec3(4.0)); gW /= gW.x + gW.y + gW.z;
      vec3 skin = diffuseColor.rgb;
      float blot = softNoise(9.0) - 0.5;
      #ifdef HI
        float spot = softNoise(34.0) - 0.5;
      #else
        float spot = 0.0;
      #endif
      float red = vTone.x * (0.75 + blot);
      skin *= 1.0 + 0.16 * blot + 0.12 * spot;
      skin *= mix(vec3(1.0), vec3(1.03, 0.83, 0.79), saturate(red * 0.85 + blot * 0.35));
      float cav = saturate(vTone.y);
      gOcc = 1.0 - 0.75 * smoothstep(0.02, 0.5, cav);
      #ifdef YUZ
        vec4 rel = relief(38.0);
        float zone = 0.55 + 0.6 * vTone.x;
        gGrad += rel.xyz * 0.95 * zone;
        skin *= mix(1.0, 0.72 + 0.4 * rel.w, 0.5 * zone);
        // lab: rangi teksturadan ajratiladi, ustida vertikal mayda burmalar
        float ratio = skin.g / max(0.001, skin.r) * diffuse.r / diffuse.g;
        gLip = vTone.w * (1.0 - smoothstep(0.45, 0.62, ratio));
        float fold = texture2D(tRelief, vec2(vRest.x * 55.0, vRest.y * 9.0)).a - 0.5;
        skin = mix(skin, skin * vec3(0.92, 0.7, 0.7) * (1.0 + 0.35 * fold), gLip);
        gGrad = mix(gGrad, vec3(fold * 0.9, 0.0, 0.0), gLip * 0.8);
        // qirilgan soqol izi
        float dots = smoothstep(0.62, 0.42, rel.w);
        skin = mix(skin, skin * vec3(0.7, 0.74, 0.8), vTone.z * (0.34 + 0.4 * dots) * (1.0 - gLip));
        gRough = 0.56 - 0.13 * saturate(vTone.x) + 0.1 * (0.7 - rel.w) + 0.12 * blot;
        gRough = mix(gRough, 0.36, gLip);
      #else
        float hand = vFinger.w, back = vFinger.z, s = vFinger.x, lat = vFinger.y;
        float dorsal = smoothstep(-0.1, 0.55, back) * hand, palm = smoothstep(0.1, 0.65, -back) * hand;
        vec4 rel = relief(33.0);
        gGrad += rel.xyz * mix(0.7, 1.15, dorsal) * (1.0 - 0.45 * palm);
        skin *= mix(1.0, 0.66 + 0.45 * rel.w, 0.55);
        skin *= mix(vec3(1.0), vec3(1.07, 0.92, 0.87), palm);
        // bo'g'im burmalari: orqada bir nechta to'lqinli ajin, kaft tomonda ikki aniq chiziq
        float c = 0.0;
        #ifdef HI
          float wob = (softNoise(16.0) - 0.5) * 0.2 + 0.03 * lat * lat;
        #else
          float wob = blot * 0.2 + 0.03 * lat * lat;
        #endif
        float inside = smoothstep(0.35, 0.8, hand) * (1.0 - smoothstep(0.75, 1.1, abs(lat)));
        for (int i = 1; i <= 2; i++) {
          float j = s - float(i) + wob * (i == 1 ? 1.0 : 1.3), wide = i == 1 ? 1.0 : 1.35;
          float b = line(j, 0.021 * wide) + 0.8 * line(j - 0.085 * wide, 0.017 * wide) + 0.75 * line(j + 0.08 * wide, 0.018 * wide) + 0.5 * line(j - 0.16 * wide, 0.014 * wide) + 0.45 * line(j + 0.15 * wide, 0.014 * wide);
          c += b * dorsal * 0.85 + (line(j - 0.02, 0.022 * wide) + 0.6 * line(j + 0.07, 0.016 * wide)) * palm;
        }
        c *= inside;
        c += palm * line(s - 0.42 + wob, 0.022) * 0.9 * inside;
        skin *= mix(vec3(1.0), vec3(0.66, 0.46, 0.4), saturate(c) * (0.4 + 0.2 * palm));
        gOcc *= 1.0 - 0.5 * saturate(c);
        #ifdef HI
          // teri ostidagi tomirlar
          float v = abs(softNoise(7.5) - 0.52), vein = (1.0 - smoothstep(0.004, 0.03, v)) * dorsal * smoothstep(0.25, -0.15, s);
          skin *= mix(vec3(1.0), vec3(0.86, 0.95, 1.0), vein * 0.55);
        #endif
        // barmoqlarga boradigan paylar va bo'g'im bo'rtiqlari
        float ridge = (1.0 - smoothstep(0.1, 0.75, abs(lat))) * dorsal * smoothstep(-1.9, -0.9, s) * smoothstep(0.1, -0.25, s);
        skin *= 1.0 + 0.1 * ridge - 0.07 * dorsal * smoothstep(0.75, 1.3, abs(lat)) * smoothstep(-1.6, -0.6, s) * smoothstep(0.1, -0.2, s);
        // tirnoq
        float t = s - 2.0, nx = lat / 0.74, cut = 0.46 + 0.1 * nx * nx;
        float across = 1.0 - smoothstep(0.86, 1.0, abs(nx)), along = smoothstep(cut - 0.025, cut + 0.025, t);
        gNail = across * along * smoothstep(0.15, 0.4, back) * step(0.35, t);
        float fold2 = max(line(t - cut, 0.045) * step(abs(nx), 1.1), line(abs(nx) - 1.02, 0.1) * step(cut, t)) * smoothstep(0.0, 0.35, back) * step(0.3, t);
        skin *= mix(vec3(1.0), vec3(0.72, 0.5, 0.46), fold2 * 0.6);
        float tip = smoothstep(0.93, 0.955, t - 0.05 * nx * nx + 0.05), moon = 1.0 - smoothstep(0.0, 0.05, t - cut - 0.1 + 0.09 * nx * nx);
        vec3 plate = diffuse * mix(vec3(0.7, 0.4, 0.36), vec3(0.78, 0.58, 0.52), moon * 0.6);
        plate = mix(plate, vec3(0.62, 0.53, 0.44), tip * 0.65);
        skin = mix(skin, plate, gNail * 0.92);
        gGrad = mix(gGrad, vec3(0.0), gNail);
        gRough = 0.55 + 0.12 * (0.7 - rel.w) - 0.05 * dorsal + 0.05 * palm;
        gRough = mix(gRough, 0.27, gNail);
      #endif
      diffuseColor.rgb = skin;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gRough, 0.2, 1.0);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      gSoft = normal;
      { vec3 g = vTurn * gGrad; normal = normalize(normal - (g - dot(g, normal) * normal)); }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec3 ao = pow(vec3(gOcc), vec3(0.88, 1.04, 1.1)); reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= gOcc; reflectedLight.directDiffuse *= mix(vec3(1.0), ao, 0.5); }`);
  };
  m.customProgramCacheKey = () => `teri-${part}`;
  return m;
}

// ------------------------------------------------------------------ ko'z
/** Ko'z soqqasi: kamalak tolalari, qorachiq, ho'l shox parda, qovoq soyasi va deraza aksi — hammasi hisoblanadi. */
export function eyeMaterial(iris) {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.12, envMapIntensity: 0.4 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.tRelief = { value: reliefs().pore }; sh.uniforms.uIris = { value: new THREE.Color(iris) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vEye; varying vec3 vSee;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEye = normalize(position); vSee = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz - position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D tRelief; uniform vec3 uIris; uniform mat3 normalMatrix; varying vec3 vEye; varying vec3 vSee; float gShade = 1.0;
      const float IRIS = 0.4;`)
      .replace('#include <map_fragment>', `
      vec3 e = normalize(vEye), see = normalize(vSee);
      float r0 = length(e.xy), inIris = 1.0 - smoothstep(IRIS * 0.96, IRIS * 1.04, r0);
      // shox parda nurni sindiradi: kamalak ichkarida turgandek ko'rinadi
      vec2 q = e.xy - see.xy / max(0.35, see.z) * 0.1 * (1.0 - r0 * r0 / (IRIS * IRIS)) * inIris;
      float r = length(q) / IRIS, a = atan(q.y, q.x) / 6.2831853;
      float fib = texture2D(tRelief, vec2(a * 9.0, r * 0.12)).a * 0.6 + texture2D(tRelief, vec2(a * 26.0, r * 0.2 + 0.4)).a * 0.4;
      float pupil = 1.0 - smoothstep(0.33, 0.39, r), ring = smoothstep(0.7, 1.0, r), coll = exp(-pow((r - 0.5) / 0.12, 2.0));
      vec3 ic = uIris * (0.72 + 0.55 * fib) * (1.0 + 0.55 * coll);
      ic *= 1.0 - 0.75 * ring; ic = mix(vec3(dot(ic, vec3(0.3, 0.6, 0.1))), ic, 0.8); ic *= 1.0 + 0.5 * smoothstep(0.2, -0.9, q.y / IRIS); ic = mix(ic, vec3(0.004), pupil);
      float vein = 1.0 - smoothstep(0.0, 0.035, abs(texture2D(tRelief, e.xy * vec2(0.9, 1.7)).a - 0.5));
      float edge = smoothstep(0.45, 0.95, abs(e.x));
      vec3 white = mix(vec3(0.56, 0.51, 0.47), vec3(0.5, 0.28, 0.23), edge * 0.6);
      white *= mix(vec3(1.0), vec3(0.95, 0.6, 0.55), vein * (0.12 + 0.5 * edge));
      diffuseColor.rgb = mix(white, ic, inIris);
      gShade = (1.0 - 0.8 * smoothstep(0.02, 0.4, e.y)) * (1.0 - 0.45 * smoothstep(0.16, 0.42, -e.y)) * (1.0 - 0.55 * edge);
      diffuseColor.rgb *= gShade;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.2, 0.06, inIris);')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normalMatrix * vec3(e.xy * mix(1.0, 1.45, 1.0 - smoothstep(IRIS * 0.7, IRIS * 1.15, r0)), e.z));')
      .replace('#include <opaque_fragment>', `
      { vec3 v = normalize(vViewPosition), b = reflect(-v, normal), up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        // chiroq va derazaning ho'l ko'zdagi aksi
        vec3 l = normalize(vec3(-0.42, 0.0, 0.8) + up * 0.4), l2 = normalize(vec3(0.6, 0.0, 0.7) + up * 0.1);
        outgoingLight += (vec3(1.0, 0.94, 0.84) * 1.1 * smoothstep(0.962, 0.976, dot(b, l)) + vec3(0.55, 0.7, 1.0) * 0.16 * smoothstep(0.93, 0.97, dot(b, l2))) * mix(1.0, gShade, 0.5); }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'koz';
  return m;
}
