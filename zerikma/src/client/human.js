// Haqiqiy odam modeli: CC0 MakeHuman ma'lumotlarini (assets/human) yuklaydi va berilgan sozlama bo'yicha
// tana, soch, kiyim va skeletni brauzerda yig'adi. Fayl formati va shakl formulalari humanforge
// loyihasidan moslashtirilgan (MIT, github.com/abdulrehman043/humanforge) — litsenziya: assets/LICENSE.md.
import * as THREE from 'three';
import { gunzipSync } from '../../vendor/three/fflate.module.js';
import { EXPRESSIONS } from './human-config.js';
import { refine, mapSkin, sculptHands, skinMaterial, eyeMaterial } from './skin.js';

const ROOT = new URL('../../assets/human/', import.meta.url).href;
const V3 = THREE.Vector3;

async function bytes(path) {
  const res = await fetch(ROOT + path);
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  const u = new Uint8Array(await res.arrayBuffer());
  return u[0] === 0x1f && u[1] === 0x8b ? gunzipSync(u) : u;
}

const ARRAYS = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const GETTERS = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' };
const SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const NORM = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };

/** GLB dagi birinchi to'rning atributlari (nostandart _REFS, _MH ham). */
function readGlb(u8) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const jsonLen = dv.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(u8.subarray(20, 20 + jsonLen)));
  const read = (i, asFloat) => {
    const acc = json.accessors[i], view = json.bufferViews[acc.bufferView], T = ARRAYS[acc.componentType], size = SIZES[acc.type];
    const div = acc.normalized ? NORM[acc.componentType] : 1;
    const out = new (asFloat ? Float32Array : T)(acc.count * size);
    const start = 28 + jsonLen + (view.byteOffset ?? 0) + (acc.byteOffset ?? 0), stride = view.byteStride ?? size * T.BYTES_PER_ELEMENT;
    const get = GETTERS[acc.componentType];
    for (let e = 0; e < acc.count; e++) for (let k = 0; k < size; k++) out[e * size + k] = dv[get](start + e * stride + k * T.BYTES_PER_ELEMENT, true) / div;
    return out;
  };
  const p = json.meshes[0].primitives[0];
  return { index: read(p.indices), get: (name, asFloat = true) => (name in p.attributes ? read(p.attributes[name], asFloat) : null), sizeOf: (name) => SIZES[json.accessors[p.attributes[name]].type] };
}

// ------------------------------------------------------------------ umumiy paket
function unplane(src, at, n, wide) {
  const out = new Int32Array(n);
  let acc = 0;
  for (let i = 0; i < n; i++) {
    acc = wide ? (acc + (src[at + i] | (src[at + n + i] << 8))) & 0xffff : (acc + src[at + i]) & 0xff;
    out[i] = acc;
  }
  return out;
}
const signed = (v, wide) => (wide ? (v > 32767 ? v - 65536 : v) : v > 127 ? v - 256 : v);

let packagePromise;
export const loadPackage = () => (packagePromise ??= (async () => {
  const man = await (await fetch(ROOT + 'manifest.json')).json();
  const [shapes, body] = await Promise.all([bytes(man.shapes.file), bytes(man.body.file).then(readGlb)]);
  const N = man.vertexCount, base = new Float32Array(N * 3), sh = man.shapes;
  for (let k = 0; k < 3; k++) {
    const q = unplane(shapes, sh.baseOffset + k * N * 2, N, true);
    for (let i = 0; i < N; i++) base[i * 3 + k] = sh.baseMin[k] + q[i] * sh.baseScale[k];
  }
  const index = new Map(sh.morphs.map((m) => [m.name, m])), cache = new Map();
  /** Morf faqat kerak bo'lganda ochiladi. */
  const morph = (name) => {
    if (cache.has(name)) return cache.get(name);
    const m = index.get(name);
    if (!m) return null;
    const wide = m.bits === 16, idx = unplane(shapes, m.offset, m.count, true), d = new Float32Array(m.count * 3);
    for (let k = 0; k < 3; k++) {
      const v = unplane(shapes, m.offset + m.count * 2 + k * m.count * (wide ? 2 : 1), m.count, wide);
      for (let i = 0; i < m.count; i++) d[i * 3 + k] = signed(v[i], wide) * m.scale;
    }
    const r = { idx, d };
    cache.set(name, r);
    return r;
  };
  const units = Object.fromEntries(Object.entries(man.expressions).map(([unit, alias]) => [alias, unit]));
  const exprDeltas = EXPRESSIONS.map((e) => {
    const full = new Float32Array(N * 3), m = morph(`expr/${units[e]}`);
    m?.idx.forEach((v, i) => { for (let k = 0; k < 3; k++) full[v * 3 + k] = m.d[i * 3 + k]; });
    return full;
  });
  return { man, base, morph, body, exprDeltas, units, glb: new Map(), tex: new Map() };
})().catch((e) => { packagePromise = null; throw e; }));

function texture(pkg, file, srgb = true) {
  let t = pkg.tex.get(file);
  if (!t) {
    t = new THREE.TextureLoader().loadAsync(ROOT + file).then((x) => {
      x.flipY = false; x.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; x.anisotropy = 4;
      return x;
    });
    pkg.tex.set(file, t);
  }
  return t;
}
function mesh(pkg, file) {
  let g = pkg.glb.get(file);
  if (!g) pkg.glb.set(file, g = bytes(file).then(readGlb));
  return g;
}

// ------------------------------------------------------------------ shakl
function shapeWeights(c) {
  const w = {}, g = c.gender, add = (k, f, m) => { w[`macro/${k}F`] = (w[`macro/${k}F`] ?? 0) + f * (1 - g); w[`macro/${k}M`] = (w[`macro/${k}M`] ?? 0) + m * g; };
  w['macro/sexF'] = Math.max(0, 1 - 2 * g); w['macro/sexM'] = Math.max(0, 2 * g - 1);
  const split = (v, key) => { const a = 2 * v - 1; add(key + (a >= 0 ? 'Up' : 'Down'), Math.abs(a), Math.abs(a)); };
  split(c.muscle, 'muscle'); split(c.weight, 'weight'); split(0.5 + (c.height - 0.5) * 0.36, 'height');
  split(c.proportions, 'proportions'); split(c.cupSize, 'cup'); split(c.firmness, 'firm');
  const years = 18 + 72 * c.age, t = years < 25 ? (25 - years) / 7 : (years - 25) / 65;
  add(years < 25 ? 'ageYoung' : 'ageOld', t, t);
  for (const r of ['african', 'asian', 'caucasian']) add(r, c[r], c[r]);
  return w;
}

/** Indeksda ishlatilmagan nuqtalarni tashlab yuboradi (kiyim ostidagi tana). */
function compact(geo, index) {
  const map = new Int32Array(geo.attributes.position.count).fill(-1), order = [], ni = new (geo.attributes.position.count > 65535 ? Uint32Array : Uint16Array)(index.length);
  for (let i = 0; i < index.length; i++) { const v = index[i]; if (map[v] < 0) map[v] = order.push(v) - 1; ni[i] = map[v]; }
  const take = (a) => {
    const s = a.itemSize, arr = new a.array.constructor(order.length * s);
    order.forEach((v, i) => { for (let k = 0; k < s; k++) arr[i * s + k] = a.array[v * s + k]; });
    return new THREE.BufferAttribute(arr, s);
  };
  const out = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(geo.attributes)) out.setAttribute(k, take(a));
  if (geo.morphAttributes.position) { out.morphAttributes.position = geo.morphAttributes.position.map(take); out.morphTargetsRelative = true; }
  out.setIndex(new THREE.BufferAttribute(ni, 1));
  return out;
}

const attr = (geo, name, arr, size) => geo.setAttribute(name, new THREE.BufferAttribute(arr, size));

/** Faqat tekstura choki uchun ikkilangan nuqtalar (bir xil tayanch) normalini birlashtiradi — chok ko'rinmaydi. */
function weldNormals(geo, refs, rw, off) {
  const n = geo.attributes.normal, sums = new Map(), keys = [];
  for (let i = 0; i < n.count; i++) {
    let k = '';
    for (let c = i * 3; c < i * 3 + 3; c++) k += `${refs[c]},${Math.round(rw[c] * 1e4)},${Math.round(off[c] * 1e5)},`;
    keys.push(k);
    const s = sums.get(k);
    if (s) { s.x += n.getX(i); s.y += n.getY(i); s.z += n.getZ(i); } else sums.set(k, new V3().fromBufferAttribute(n, i));
  }
  for (const s of sums.values()) s.normalize();
  for (let i = 0; i < n.count; i++) { const s = sums.get(keys[i]); n.setXYZ(i, s.x, s.y, s.z); }
}

const EYES = { brown: '#4a2410', brownlight: '#7a4a20', green: '#48512e' };

/** Sochning ikki yarmi tutashgan joyda bir xil nuqtalar normali o'rtachalanadi — o'rtadagi chok yo'qoladi. */
function weldHair(geo) {
  const p = geo.attributes.position, n = geo.attributes.normal, at = new Map(), a = new V3(), b = new V3(), out = n.array.slice();
  for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 2500)).join(); (at.get(k) ?? at.set(k, []).get(k)).push(i); }
  for (const ids of at.values()) if (ids.length > 1) for (const i of ids) {
    a.fromBufferAttribute(n, i); const s = new V3();
    for (const j of ids) if (b.fromBufferAttribute(n, j).dot(a) > 0) s.add(b);
    s.normalize().toArray(out, i * 3);
  }
  n.array.set(out);
}

/** Soch: shaffof chetlaridagi oqish hoshiyani qoraytiradi. */
function hairShader(m) {
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      diffuseColor.rgb *= mix(0.35, 1.0, smoothstep(0.05, 0.85, diffuseColor.a));
      // tolalar orasi qorayadi, tolalarning o'zi yaltiraydi — silliq dubulg'aga o'xshamaydi
      float strand = dot(sampledDiffuseColor.rgb, vec3(0.33)) / max(0.02, dot(textureLod(map, vMapUv, 5.0).rgb, vec3(0.33)));
      strand = clamp(strand, 0.3, 1.9); diffuseColor.rgb *= mix(0.55, 1.3, smoothstep(0.4, 1.5, strand));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness + 0.22 * (1.0 - strand);')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular *= smoothstep(0.35, 1.5, strand) * vec3(1.0, 0.86, 0.72); reflectedLight.indirectSpecular *= smoothstep(0.2, 1.4, strand) * 0.7;');
  };
  m.customProgramCacheKey = () => 'soch';
}
export async function buildHuman(c, { hi = true } = {}) {
  const pkg = await loadPackage(), { man } = pkg;
  const wanted = ['eyes-high-poly', 'teeth-teeth_base', 'tongue-tongue01', `eyebrows-${c.eyebrows}`, `eyelashes-${c.eyelashes}`, ...c.clothes.map((x) => `clothes-${x}`)];
  if (c.hair) wanted.push(`hair-${c.hair}`);
  const metas = wanted.map((id) => man.proxies.find((p) => `${p.kind}-${p.id}` === id));
  const [skinTex, ...parts] = await Promise.all([
    texture(pkg, `skins/${c.skin}_${hi ? '2k' : '1k'}.webp`),
    ...metas.map(async (meta) => ({
      meta, glb: await mesh(pkg, meta.file),
      map: meta.kind !== 'eyes' && meta.texture ? await texture(pkg, meta.texture) : null,
      normalMap: meta.normalTexture ? await texture(pkg, meta.normalTexture, false) : null,
    })),
  ]);

  // 1) tana shakli
  const P = pkg.base.slice();
  for (const [name, w] of Object.entries(shapeWeights(c))) {
    const m = Math.abs(w) > 1e-4 && pkg.morph(name);
    if (m) for (let i = 0; i < m.idx.length; i++) for (let k = 0; k < 3; k++) P[m.idx[i] * 3 + k] += m.d[i * 3 + k] * w;
  }
  const ground = man.groundVerts.reduce((s, i) => s + P[i * 3 + 1], 0) / man.groundVerts.length;
  for (let i = 1; i < P.length; i += 3) P[i] -= ground;

  // 2) skelet: har suyakning tinch holatdagi joyi va burilishi
  const mean = (idx) => idx.reduce((s, i) => s.add(new V3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])), new V3()).divideScalar(idx.length);
  const joints = man.bones.map((b) => {
    const p = mean(b.head), q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), mean(b.tail).sub(p).normalize());
    const bone = new THREE.Bone();
    bone.name = b.name.replace('mixamorig:', '');
    return { name: bone.name, parent: b.parent, p, q, bone };
  });
  for (const j of joints) {
    if (j.parent < 0) { j.bone.position.copy(j.p); j.bone.quaternion.copy(j.q); continue; }
    const par = joints[j.parent], inv = par.q.clone().invert();
    j.bone.position.copy(j.p).sub(par.p).applyQuaternion(inv);
    j.bone.quaternion.copy(inv).multiply(j.q);
    par.bone.add(j.bone);
  }
  const root = new THREE.Group();
  root.add(joints[0].bone);
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(joints.map((j) => j.bone));
  const bone = Object.fromEntries(joints.map((j) => [j.name, j.bone]));
  const rest = Object.fromEntries(joints.map((j) => [j.name, j]));

  const morphable = [];
  const addMesh = (geo, mat, { morphs = false, order = 0, shadow = true } = {}) => {
    const m = new THREE.SkinnedMesh(geo, mat);
    m.frustumCulled = false; m.renderOrder = order; m.castShadow = shadow; m.receiveShadow = true;
    m.bind(skeleton, new THREE.Matrix4());
    if (morphs) { m.morphTargetInfluences = EXPRESSIONS.map(() => 0); morphable.push(m); }
    root.add(m);
    return m;
  };

  // 3) tana to'ri
  const mh = pkg.body.get('_MH', false), n = mh.length, full = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), acc = new Float32Array(P.length);
  const hidden = new Uint8Array(man.vertexCount);
  for (const { meta } of parts) meta.deleteVerts?.forEach(([a, b]) => hidden.fill(1, a, b + 1));
  const kept = [], a = new V3(), b = new V3(), d = new V3();
  for (let i = 0; i < pkg.body.index.length; i += 3) {
    const t = [pkg.body.index[i], pkg.body.index[i + 1], pkg.body.index[i + 2]], m = t.map((v) => mh[v]);
    if (!m.some((v) => hidden[v])) kept.push(...t);
    a.fromArray(P, m[0] * 3); b.fromArray(P, m[1] * 3).sub(a); d.fromArray(P, m[2] * 3).sub(a); b.cross(d);
    for (const v of m) { acc[v * 3] += b.x; acc[v * 3 + 1] += b.y; acc[v * 3 + 2] += b.z; }
  }
  for (let i = 0; i < n; i++) {
    a.fromArray(acc, mh[i] * 3).normalize();
    for (let k = 0; k < 3; k++) pos[i * 3 + k] = P[mh[i] * 3 + k];
    a.toArray(nor, i * 3);
  }
  attr(full, 'position', pos, 3); attr(full, 'normal', nor, 3); attr(full, 'uv', pkg.body.get('TEXCOORD_0'), 2);
  attr(full, 'skinIndex', pkg.body.get('JOINTS_0', false), 4); attr(full, 'skinWeight', pkg.body.get('WEIGHTS_0'), 4);
  full.morphAttributes.position = pkg.exprDeltas.map((x) => {
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) arr[i * 3 + k] = x[mh[i] * 3 + k];
    return new THREE.BufferAttribute(arr, 3);
  });
  full.morphTargetsRelative = true;
  // Bosh va bo'yin alohida guruh: birinchi shaxs ko'rinishida o'z boshimiz ko'rinmaydi, soyasi esa qoladi.
  const headIdx = joints.findIndex((j) => j.name === 'Head'), neckIdx = joints.findIndex((j) => j.name === 'Neck'), box = new THREE.Box3();
  // Bosh va qo'llar silliqlanadi; telefonda faqat qo'llar (ular ko'z oldida, eng yaqin turadi).
  const part = (v) => { let k = 0; const a4 = full.attributes; for (let q = 1; q < 4; q++) if (a4.skinWeight.getComponent(v, q) > a4.skinWeight.getComponent(v, k)) k = q; return joints[a4.skinIndex.getComponent(v, k)].name; };
  const fine = refine(full, kept, (v) => { const p = part(v); return p.includes('Hand') || (hi && p === 'Head'); });
  const J4 = fine.geo.attributes.skinIndex, W4 = fine.geo.attributes.skinWeight, onHead = (v) => { let w = 0; for (let k = 0; k < 4; k++) if ([headIdx, neckIdx].includes(J4.getComponent(v, k))) w += W4.getComponent(v, k); return w > 0.4; };
  const lower = [], upper = [];
  for (let i = 0; i < fine.index.length; i += 3) { const t = fine.index.slice(i, i + 3); (t.some(onHead) ? upper : lower).push(...t); }
  const bodyGeo = compact(fine.geo, [...lower, ...upper]), look = { map: skinTex, color: c.skinTint, hi };
  const skinMat = skinMaterial({ ...look, part: 'tana' }), headMat = skinMaterial({ ...look, part: 'yuz' }), ownHead = [headMat];
  bodyGeo.addGroup(0, lower.length, 0); bodyGeo.addGroup(lower.length, upper.length, 1);
  const body = addMesh(bodyGeo, [skinMat, headMat], { morphs: true });

  // 4) bosh o'lchamlari (jarohat izlari, do'ppi va ko'z qarashi uchun)
  const si = body.geometry.attributes.skinIndex, sw = body.geometry.attributes.skinWeight, bp = body.geometry.attributes.position;
  for (let i = 0; i < bp.count; i++) for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === headIdx && sw.getComponent(i, k) > 0.6) { box.expandByPoint(a.fromBufferAttribute(bp, i)); break; }

  const upper1 = pkg.morph(`expr/${pkg.units.mouthUpperUp}`), lower1 = pkg.morph(`expr/${pkg.units.mouthLowerDown}`);
  const peak = (m) => { let v = 0, best = -1; for (let i = 0; i < m.idx.length; i++) { const l = Math.hypot(m.d[i * 3], m.d[i * 3 + 1], m.d[i * 3 + 2]); if (l > best && P[m.idx[i] * 3 + 2] > box.max.z - 0.04) { best = l; v = m.idx[i]; } } return new V3().fromArray(P, v * 3); };
  const mouth = peak(upper1).add(peak(lower1)).multiplyScalar(0.5), eyeRef = man.proxies.find((p) => p.kind === 'eyes');
  const eyeGlb = parts.find((p) => p.meta === eyeRef).glb.get('_REFS', false), eyeY = eyeGlb.reduce((s, v) => s + P[v * 3 + 1], 0) / eyeGlb.length;
  mapSkin(bodyGeo, bodyGeo.index.array, { rest, joints, male: c.gender > 0.5, mouth, eyeY, headBox: box });
  sculptHands(bodyGeo, bodyGeo.index.array, c.gender > 0.5 ? 1 : 0.55);

  // 5) ko'z, qosh, kiprik, tish, soch, kiyim
  const eyes = [];
  let hair = null;
  for (const { meta, glb, map, normalMap } of parts) {
    const refs = glb.get('_REFS', false), rw = glb.get('_REFW'), off = glb.get('_OFFS'), count = refs.length / 3;
    const scale = meta.scale.map(([i, j, den], k) => Math.abs(P[i * 3 + k] - P[j * 3 + k]) / den);
    const from = (src, i, k) => rw[i * 3] * src[refs[i * 3] * 3 + k] + rw[i * 3 + 1] * src[refs[i * 3 + 1] * 3 + k] + rw[i * 3 + 2] * src[refs[i * 3 + 2] * 3 + k];
    const geo = new THREE.BufferGeometry(), pp = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) pp[i * 3 + k] = from(P, i, k) + off[i * 3 + k] * scale[k];
    attr(geo, 'position', pp, 3); attr(geo, 'uv', glb.get('TEXCOORD_0'), 2);
    attr(geo, 'skinIndex', glb.get('_JOINTS', false), 4); attr(geo, 'skinWeight', glb.get('_WEIGHTS'), 4);
    const col = glb.get('COLOR_0');
    if (col) attr(geo, 'color', col, glb.sizeOf('COLOR_0'));
    geo.setIndex(new THREE.BufferAttribute(glb.index, 1));
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      map, normalMap, vertexColors: !!col, side: meta.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
      roughness: meta.roughness ?? { hair: 0.5, teeth: 0.3 }[meta.kind] ?? 0.85,
    });
    if (!meta.id.startsWith('shoes') && meta.kind !== 'clothes') ownHead.push(mat);
    if (meta.kind === 'eyes') {
      // Ko'z soqqalari alohida jism: bosh suyagiga ulanadi va qarash yo'nalishiga buriladi.
      const ball = eyeMaterial(EYES[c.eyes]); ownHead.push(ball);
      for (const sideSign of [1, -1]) {
        const ids = [];
        for (let i = 0; i < glb.index.length; i += 3) if (Math.sign(pp[glb.index[i] * 3]) === sideSign) ids.push(glb.index[i], glb.index[i + 1], glb.index[i + 2]);
        const g = compact(geo, ids);
        g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight');
        g.computeBoundingBox();
        const ctr = g.boundingBox.getCenter(new V3()), size = g.boundingBox.getSize(new V3());
        ctr.z = g.boundingBox.max.z - size.x / 2 - 0.001;
        const eye = new THREE.Mesh(new THREE.SphereGeometry(size.x / 2, 48, 32), ball), pivot = new THREE.Group();
        pivot.position.copy(ctr).sub(rest.Head.p).applyQuaternion(rest.Head.q.clone().invert());
        pivot.quaternion.copy(rest.Head.q).invert();
        eye.receiveShadow = true;
        pivot.add(eye); eye.userData.center = ctr;
        bone.Head.add(pivot);
        eyes.push(eye);
      }
      continue;
    }
    if (meta.kind === 'hair') {
      Object.assign(mat, { alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }); mat.color.set(c.hairColor); mat.roughness = 0.64; mat.normalScale.setScalar(0.5); hairShader(mat);
      weldHair(geo);
      // Soch butunlay bosh bilan yursin: bo'yin egilganda uchlari cho'zilib ketmaydi.
      const hi4 = geo.attributes.skinIndex, hw4 = geo.attributes.skinWeight;
      for (let i = 0; i < count; i++) { hi4.setXYZW(i, headIdx, 0, 0, 0); hw4.setXYZW(i, 1, 0, 0, 0); }
      hair = addMesh(geo, mat);
      const tips = mat.clone(); hairShader(tips); ownHead.push(tips);
      Object.assign(tips, { alphaTest: 0.04, alphaToCoverage: false, transparent: true, depthWrite: false });
      addMesh(geo, tips, { order: 3, shadow: false });
      continue;
    }
    if (meta.transparent) Object.assign(mat, { transparent: true, depthWrite: false });
    if (meta.kind === 'eyebrows') { mat.color.set(c.eyebrowColor); mat.opacity = 0.88; }
    const face = ['eyebrows', 'eyelashes', 'teeth', 'tongue'].includes(meta.kind);
    if (face) {
      geo.morphAttributes.position = pkg.exprDeltas.map((x) => {
        const arr = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) arr[i * 3 + k] = from(x, i, k);
        return new THREE.BufferAttribute(arr, 3);
      });
      geo.morphTargetsRelative = true;
    } else {
      weldNormals(geo, refs, rw, off);
      if (c.garment && !meta.id.startsWith('shoes')) mat.color.set(c.garment);
    }
    addMesh(geo, mat, { morphs: face, order: meta.transparent ? 2 + meta.zDepth / 100 : 0, shadow: !face });
  }

  // 6) yuz ustidagi shaffof qatlam: yoriq, plastir va ko'karishlar shu tuvalga chiziladi
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const overlay = new THREE.CanvasTexture(canvas);
  overlay.colorSpace = THREE.SRGBColorSpace; overlay.anisotropy = 4;
  const fw = (box.max.x - box.min.x) * 0.5, fh = 0.25, top = box.max.y + 0.005, midZ = (box.max.z + box.min.z) / 2 - 0.01, tri = [];
  const g0 = body.geometry, ix = g0.index.array;
  for (let i = 0; i < ix.length; i += 3) if ([0, 1, 2].every((k) => bp.getY(ix[i + k]) > top - fh && bp.getZ(ix[i + k]) > midZ)) tri.push(ix[i], ix[i + 1], ix[i + 2]);
  const fg = compact(g0, tri), fp = fg.attributes.position, fn = fg.attributes.normal, uv = new Float32Array(fp.count * 2);
  for (let i = 0; i < fp.count; i++) {
    // Yuz silindrsimon yoyiladi: chekkalarda chizma cho'zilib ketmaydi.
    uv[i * 2] = 0.5 + Math.atan2(fp.getX(i), fp.getZ(i) - midZ + 0.02) / Math.PI;
    uv[i * 2 + 1] = (fp.getY(i) - (top - fh)) / fh;
    fp.setXYZ(i, fp.getX(i) + fn.getX(i) * 0.0006, fp.getY(i) + fn.getY(i) * 0.0006, fp.getZ(i) + fn.getZ(i) * 0.0006);
  }
  attr(fg, 'uv', uv, 2);
  const faceMat = new THREE.MeshStandardMaterial({ map: overlay, transparent: true, depthWrite: false, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const face = addMesh(fg, faceMat, { morphs: true, order: 1, shadow: false });
  face.visible = false; ownHead.push(faceMat);
  const depthOf = new Map(ownHead.map((m) => [m, m.depthWrite]));
  /** Yuzdagi nuqtaning (tinch holat, metr) tuvaldagi piksel koordinatasi. */
  const toCanvas = (x, y, z) => [(0.5 + Math.atan2(x, z - midZ + 0.02) / Math.PI) * 1024, (1 - (y - (top - fh)) / fh) * 1024];

  return {
    root, bone, rest, joints, body, skinMat, eyes, hair,
    head: { box, top: box.max.y, width: fw * 2, front: box.max.z, back: box.min.z },
    face: { mesh: face, canvas, ctx: canvas.getContext('2d'), texture: overlay, toCanvas },
    setMorph(i, w) { for (const m of morphable) m.morphTargetInfluences[i] = w; },
    /** Sekin qurilmada teri yengil hisobga o'tadi. */
    simplify() { for (const m of [skinMat, headMat]) if ('HI' in m.defines) { delete m.defines.HI; m.needsUpdate = true; } },
    /** O'z boshini yashiradi: materiallar faqat soyaga yoziladi. */
    hideHead(on) { for (const [m, d] of depthOf) { m.colorWrite = !on; m.depthWrite = on ? false : d; } },
    dispose() { root.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); [o.material].flat().forEach((m) => m.dispose()); } }); overlay.dispose(); skeleton.dispose(); },
  };
}
