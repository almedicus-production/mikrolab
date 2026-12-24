// Xona: oldindan hisoblangan yorug'lik xaritasi + shu xonaning o'zidan olingan akslar (env map).
import * as THREE from 'three';
import * as D from './room-data.js';
import * as T from './textures.js';
import { M, std, phys, glass, liquid } from './materials.js';
import { scene, camera, renderer, Q, onTier, before } from './engine.js';

export const room = new THREE.Group(); scene.add(room);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const NODIR = s => s.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(/NUM_DIR_LIGHTS > 0/g, '0 > 1').replace(/NUM_POINT_LIGHTS > 0/g, '0 > 1').replace(/NUM_SPOT_LIGHTS > 0/g, '0 > 1'));
const NOIBL = s => s.replace('#include <lights_fragment_maps>', THREE.ShaderChunk.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', ''));

// Xaritalangan yuzalar: faqat lightmap (bevosita+bilvosita) va env-akslar
function lmMat(m) { m.onBeforeCompile = s => { s.fragmentShader = NOIBL(NODIR(s.fragmentShader)); }; m.customProgramCacheKey = () => 'lm'; return m; }

// Stol usti: lightmap + jihozlar tushirgan yumshoq soyalar (sfera-okklyuziya) + ko'zgu aksi
export const OCC = Array.from({ length: 20 }, () => new THREE.Vector4(0, -9, 0, 0));
export const benchU = { uOcc: { value: OCC }, uMir: { value: null }, uMirM: { value: new THREE.Matrix4() }, uMirK: { value: 0 }, uWet: { value: new THREE.Vector4(0, 0, 0, 0) } };
function benchMat() {
  const { map, rough } = T.benchTex(); [map, rough].forEach(t => t.repeat.set(2.6, 2.6));
  const m = std(0xffffff, { map, roughnessMap: rough, roughness: 1, color: new THREE.Color(1.02, 1.1, 1.17) });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, benchU);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec4 vMir; uniform mat4 uMirM;').replace('#include <fog_vertex>', '#include <fog_vertex>\n vW=(modelMatrix*vec4(position,1.)).xyz; vMir=uMirM*vec4(vW,1.);');
    s.fragmentShader = NOIBL(s.fragmentShader).replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec4 vMir; uniform vec4 uOcc[20]; uniform sampler2D uMir; uniform float uMirK;')
      .replace('#include <lights_fragment_end>', `
        float occ=1.; if(vW.y>-.001) for(int i=0;i<20;i++){ vec4 o=uOcc[i]; if(o.w<=0.) continue; vec3 d=o.xyz-vW; float l2=dot(d,d); occ*=1.-min(.92,max(0.,d.y+o.w*.35)/sqrt(l2)*o.w*o.w/l2); }
        irradiance*=occ;
        if(uMirK>0.&&vW.y>-.001){ vec2 q=vMir.xy/vMir.w; float lod=1.2+material.roughness*2.2; vec4 r=textureLod(uMir,q,lod)*.5+textureLod(uMir,q+vec2(.0025,0.),lod)*.25+textureLod(uMir,q-vec2(.0025,0.),lod)*.25; radiance=mix(radiance*mix(.6,1.,occ),r.rgb/max(r.a,.001),r.a*uMirK); }
        else radiance*=mix(.35,1.,occ);
        #include <lights_fragment_end>`);
  };
  m.customProgramCacheKey = () => 'bench'; return m;
}

export const sun = new THREE.DirectionalLight(0xffdfb4, 10.5);
export const SUN_VIS = new THREE.Vector3(-1, .98, -.62).normalize();
export let benchTop;

export async function buildRoom(onProgress = () => {}) {
  const lm = await new THREE.TextureLoader().loadAsync(new URL('../assets/lightmap.webp', import.meta.url).href);
  lm.colorSpace = THREE.NoColorSpace; lm.channel = 1; lm.flipY = false; lm.generateMipmaps = false; lm.minFilter = lm.magFilter = THREE.LinearFilter;
  // sqrt kodlash: shaderda kvadratga ko'tariladi
  THREE.ShaderChunk.lights_fragment_maps = THREE.ShaderChunk.lights_fragment_maps.replace('vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;', 'vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapTexel.rgb * lightMapIntensity;');
  onProgress(.3);
  const rep = (t, a, b) => { t.repeat.set(a, b); return t; };
  const fl = T.floorTex(), ti = T.tileTex(); rep(fl.map, 1 / 1.2, 1 / 1.2); rep(fl.rough, 1 / 1.2, 1 / 1.2); rep(ti.map, 1 / .4, 1 / .4); rep(ti.normal, 1 / .4, 1 / .4);
  const pn = T.paintNormal().clone(); rep(pn, 4, 4); pn.needsUpdate = true;
  const wood = T.canvasTex(256, 256, g => { const n = T.fbm(256, 24, 2, 4, 77), im = g.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const v = .7 + n[i] * .5; im.data[i * 4] = 150 * v; im.data[i * 4 + 1] = 108 * v; im.data[i * 4 + 2] = 72 * v; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); });
  const col = k => new THREE.Color(...D.MATS[k]);
  const mats = {
    floor: std(0xffffff, { map: fl.map, roughnessMap: fl.rough, roughness: 1 }), tile: std(0xffffff, { map: ti.map, normalMap: ti.normal, roughness: .16 }),
    door: std(0xffffff, { map: wood, roughness: .5 }), dark: std(col('dark'), { roughness: .12 }), counter: std(col('counter'), { roughness: .28 }), frame: std(col('frame'), { roughness: .35 }),
  };
  for (const k in D.MATS) if (!mats[k]) mats[k] = std(col(k), { roughness: k === 'wall' || k === 'ceil' ? .9 : .42, normalMap: pn, normalScale: new THREE.Vector2(.15, .15) });
  for (const k in mats) { lmMat(mats[k]); mats[k].lightMap = lm; mats[k].lightMapIntensity = D.LM_SCALE; mats[k].name = k; }
  const bm = benchMat(); bm.lightMap = lm; bm.lightMapIntensity = D.LM_SCALE;

  // ---- yuzalarni materiallar bo'yicha birlashtirish ----
  const faces = D.buildFaces(), geo = {};
  for (const f of faces) {
    const bx = D.BOXES[f.bi], key = bx.id === 'bench' ? 'BENCH' : bx.mat, g = geo[key] || (geo[key] = { p: [], n: [], uv: [], l: [], i: [] }), base = g.p.length / 3;
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const p = [0, 0, 0], n = [0, 0, 0]; n[f.ax] = f.s; p[f.ax] = f.pos; p[f.u] = bx.a[f.u] + a * f.lu; p[f.v] = bx.a[f.v] + b * f.lv;
      g.p.push(...p); g.n.push(...n);
      const uv = f.ax === 1 ? [p[0], -p[2]] : f.ax === 0 ? [p[2], p[1]] : [p[0], p[1]]; g.uv.push(...uv);
      g.l.push((f.x + a * f.w) / D.ATLAS, (f.y + b * f.h) / D.ATLAS_H);
    }
    g.i.push(...(f.s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map(x => x + base));
  }
  for (const k in geo) {
    const g = geo[k], G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(g.uv, 2)); G.setAttribute('uv1', new THREE.Float32BufferAttribute(g.l, 2)); G.setIndex(g.i);
    const m = new THREE.Mesh(G, k === 'BENCH' ? bm : mats[k]); room.add(m); if (k === 'BENCH') { benchTop = m; m.receiveShadow = true; }
  }
  // ---- deraza ortidagi manzara va shift panellari ----
  const sky = T.canvasTex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#b9d2ee'); gr.addColorStop(.55, '#e6eef4'); gr.addColorStop(.7, '#f1efe6'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const r = T.rng(3); g.filter = 'blur(5px)'; for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${70 + r() * 50},${105 + r() * 45},${70 + r() * 20},.6)`; g.beginPath(); g.ellipse(r() * w, h * (.86 + r() * .2), 10 + r() * 22, 14 + r() * 26, 0, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(190,180,170,.8)'; g.fillRect(w * .62, h * .55, w * .2, h * .5); g.fillRect(w * .1, h * .66, w * .16, h * .4);
  });
  const skyM = new THREE.MeshBasicMaterial({ map: sky, color: new THREE.Color(7.4, 8.2, 9.2) });
  for (const [a, b] of D.WINDOWS) { const m = new THREE.Mesh(new THREE.PlaneGeometry(b - a, D.WIN.y1 - D.WIN.y0), skyM); m.rotation.y = Math.PI / 2; m.position.set(D.WIN.x + .002, (D.WIN.y0 + D.WIN.y1) / 2, (a + b) / 2); room.add(m); }
  const ledM = new THREE.MeshBasicMaterial({ color: new THREE.Color(...D.LED) }), rim = std(0xcfd0cf, { roughness: .4 });
  for (const [x, z, hx, hz] of D.PANELS) { const f = new THREE.Mesh(new THREE.BoxGeometry(hx * 2 + .05, .03, hz * 2 + .05), rim), m = new THREE.Mesh(new THREE.PlaneGeometry(hx * 2, hz * 2), ledM); f.position.set(x, D.CEIL - .01, z); m.rotation.x = Math.PI / 2; m.position.set(x, D.CEIL - .026, z); room.add(f, m); }
  decor();
  onProgress(.5);

  // ---- akslar: xonaning o'zi env map bo'ladi ----
  const cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const cc = new THREE.CubeCamera(.03, 12, cubeRT); cc.position.set(0, .16, .02); scene.add(cc);
  cc.update(renderer, scene); scene.remove(cc);
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromCubemap(cubeRT.texture); scene.environment = env.texture; cubeRT.dispose();
  onProgress(.7);

  // ---- quyosh (jonli soya faqat ish stoli atrofida) ----
  sun.position.copy(SUN_VIS).multiplyScalar(1.6); sun.target.position.set(0.02, 0, .02); sun.castShadow = true;
  const c = sun.shadow.camera; c.left = -.72; c.right = .72; c.top = .52; c.bottom = -.52; c.near = .6; c.far = 2.6; sun.shadow.bias = -.0006; sun.shadow.normalBias = .0009; sun.shadow.radius = .55;
  scene.add(sun, sun.target);
  onTier.push(q => { if (sun.shadow.mapSize.x !== q.shadow) { sun.shadow.mapSize.set(q.shadow, q.shadow); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } sun.shadow.radius = q.taps ? q.taps * 100 + .55 : 1.6; });
  setupMirror();
}

// Stol yuzasidagi haqiqiy aks: jihozlar pastdan "ko'zgu" kamerasi bilan kichik o'lchamda chiziladi
export const mirrorHide = [];
function setupMirror() {
  let rt = null; const mc = new THREE.PerspectiveCamera();
  onTier.push(q => { rt && rt.dispose(); rt = null; benchU.uMirK.value = 0; benchU.uMir.value = null; if (q.mirror) { rt = new THREE.WebGLRenderTarget(768, 432, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); benchU.uMir.value = rt.texture; benchU.uMirK.value = 1; } });
  const p = V(), l = V(), bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), cc = new THREE.Color();
  before.push(() => {
    if (!rt) return;
    camera.updateMatrixWorld(); p.setFromMatrixPosition(camera.matrixWorld); if (p.y < .01) return;
    camera.getWorldDirection(l).add(p); mc.position.set(p.x, -p.y, p.z); mc.up.set(0, -1, 0); mc.near = camera.near; mc.far = 3;
    mc.lookAt(l.x, -l.y, l.z); mc.updateMatrixWorld(); mc.projectionMatrix.copy(camera.projectionMatrix); mc.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    benchU.uMirM.value.copy(bias).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse);
    room.visible = false; mirrorHide.forEach(o => { o.userData._v = o.visible; o.visible = false; });
    renderer.getClearColor(cc); const ca = renderer.getClearAlpha(); renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, mc); renderer.setClearColor(cc, ca);
    room.visible = true; mirrorHide.forEach(o => { o.visible = o.userData._v; });
  });
}

// ---------------- Orqa fon jihozlari ----------------
function lathe(pts, seg = 28) { return new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg); }
function decor() {
  const g = new THREE.Group(); room.add(g); const r = T.rng(12);
  const place = (geo, mat, list) => { const im = new THREE.InstancedMesh(geo, mat, list.length), d = new THREE.Object3D(); list.forEach(([x, y, z, s = 1, sy = s], i) => { d.position.set(x, y, z); d.scale.set(s, sy, s); d.updateMatrix(); im.setMatrixAt(i, d.matrix); }); im.frustumCulled = false; g.add(im); return im; };
  const gl = glass({ opacity: .1, edge: [2, .5, 1], side: THREE.FrontSide }), amber = glass({ color: 0x4a1d04, opacity: .86, edge: [2, .3, 1], side: THREE.FrontSide }), blueL = liquid(0x2a62b8, .7), pinkL = liquid(0xb83a6a, .7), white = phys(0xd6d8d5, { roughness: .4 }), cap = std(0x1c5f9c, { roughness: .5 }), capR = std(0xa33a2c, { roughness: .5 });
  const beaker = lathe([[0, 0], [.036, 0], [.038, .004], [.038, .095], [.041, .1]]), flask = lathe([[0, 0], [.045, 0], [.047, .006], [.017, .085], [.017, .12], [.021, .125]]), bottle = lathe([[0, 0], [.034, 0], [.036, .004], [.036, .1], [.02, .125], [.016, .13], [.016, .15]]), capG = new THREE.CylinderGeometry(.02, .02, .028, 24), jar = lathe([[0, 0], [.05, 0], [.052, .005], [.052, .14], [.045, .15], [0, .15]]);
  const Z = D.Z0, L = { beaker: [], flask: [], amber: [], blue: [], pink: [], cap: [], capR: [], jar: [] };
  // tokchalar
  for (const [xa, xb] of [[-2.5, -.8], [.65, 2.8]]) for (const y of [.645, 1.005]) for (let x = xa; x < xb; x += .1 + r() * .05) {
    const z = Z + .1 + r() * .1, k = r(), s = .85 + r() * .5;
    if (k < .3) { L.amber.push([x, y, z, s]); L[r() < .5 ? 'cap' : 'capR'].push([x, y + .158 * s, z, s]); } else if (k < .5) L.flask.push([x, y, z, s]); else if (k < .65) L.beaker.push([x, y, z, s]); else if (k < .78) L.jar.push([x, y, z, s * .8]); else if (k < .9) { L.blue.push([x, y, z, s, s * .6]); L.beaker.push([x, y, z, s * 1.04]); }
  }
  // stol usti
  const C = -.02;
  for (const [x, z, t, s] of [[-1.75, .3, 'amber', 1.4], [-1.62, .34, 'amber', 1.2], [-1.5, .28, 'amber', 1.5], [-1.36, .36, 'flask', 1.3], [-1.2, .32, 'pink', 1.2], [-1.04, .26, 'blue', 1.4], [-.9, .38, 'beaker', 1.2], [-.72, .3, 'jar', 1.1], [.08, .3, 'flask', 1.6], [.2, .4, 'beaker', 1], [.68, .3, 'amber', 1.3], [.82, .26, 'amber', 1.6], [.95, .36, 'jar', .9], [1.5, .34, 'flask', 1.4], [2.62, .3, 'jar', 1.2], [2.75, .4, 'beaker', 1.4]]) {
    if (t === 'blue' || t === 'pink') { L[t].push([x, C, Z + z, s, s * .55]); L.beaker.push([x, C, Z + z, s * 1.04]); } else { L[t].push([x, C, Z + z, s]); if (t === 'amber') L[r() < .5 ? 'cap' : 'capR'].push([x, C + .158 * s, Z + z, s]); }
  }
  const T2 = 0; // ikkinchi stollar
  for (const [x, z, t, s] of [[-1.6, -1.1, 'amber', 1.3], [-1.75, -1.2, 'amber', 1.1], [-2.0, -1.05, 'pink', 1.1], [-2.3, -1.2, 'flask', 1.5], [1.6, -1.1, 'flask', 1.4], [1.78, -1.22, 'blue', 1.2], [2.05, -1.1, 'amber', 1.4], [2.25, -1.15, 'jar', 1]]) {
    if (t === 'blue' || t === 'pink') { L[t].push([x, T2, z, s, s * .55]); L.beaker.push([x, T2, z, s * 1.04]); } else { L[t].push([x, T2, z, s]); if (t === 'amber') L.cap.push([x, T2 + .158 * s, z, s]); }
  }
  place(beaker, gl, L.beaker); place(flask, gl, L.flask); place(bottle, amber, L.amber); place(jar, white, L.jar); place(capG, cap, L.cap); place(capG, capR, L.capR);
  place(new THREE.CylinderGeometry(.035, .035, .1, 24).translate(0, .05, 0), blueL, L.blue); place(new THREE.CylinderGeometry(.035, .035, .1, 24).translate(0, .05, 0), pinkL, L.pink);
  // tutqichlar
  const st = std(0xb8babb, { metalness: 1, roughness: .35 }), hs = [], vs = [];
  D.BOXES.forEach(b => { if (!b.handle) return; const cx = (b.a[0] + b.b[0]) / 2, y = b.b[1]; if (b.handle === 'h') hs.push([cx, y - .045, b.b[2] + .022]); else vs.push([b.handle === 'l' ? b.a[0] + .04 : b.b[0] - .04, y - .12, b.b[2] + .022]); });
  place(new THREE.CylinderGeometry(.005, .005, .14, 10).rotateZ(Math.PI / 2), st, hs); place(new THREE.CylinderGeometry(.005, .005, .14, 10), st, vs);
  // rakovina jo'mragi
  const tap = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(1.2, -.02, Z + .12), V(1.2, .2, Z + .12), V(1.2, .28, Z + .17), V(1.2, .28, Z + .27), V(1.2, .23, Z + .3)]), 30, .011, 12), M.chrome()); g.add(tap);
  const sink = new THREE.Mesh(new THREE.BoxGeometry(.46, .006, .38), std(0x9fa3a5, { metalness: 1, roughness: .4 })); sink.position.set(1.2, -.018, Z + .34); g.add(sink);
  // termostat ekrani, tugmalar
  const led = new THREE.Mesh(new THREE.PlaneGeometry(.1, .04), new THREE.MeshBasicMaterial({ map: T.canvasTex(256, 96, (c, w, h) => { c.fillStyle = '#0a0d0c'; c.fillRect(0, 0, w, h); c.fillStyle = '#ff5a3c'; c.font = '700 64px monospace'; c.textAlign = 'center'; c.fillText('37.0°', w / 2, 70); }), color: new THREE.Color(2.4, 2.4, 2.4) })); led.position.set(-2.03, .32, Z + .543); g.add(led);
  // taburetlar
  const seat = lathe([[0, 0], [.15, 0], [.165, .012], [.165, .04], [.15, .052], [0, .055]]), sm = std(0x1d2226, { roughness: .6 });
  for (const [x, z] of [[-.95, -1.0], [.62, -1.15], [-2.2, -.5], [2.2, -.45]]) { const s = new THREE.Mesh(seat, sm); s.position.set(x, -.34, z); const p = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, .5, 14), M.chrome()); p.position.set(x, -.6, z); const b = new THREE.Mesh(new THREE.TorusGeometry(.17, .012, 8, 30), M.chrome()); b.rotation.x = Math.PI / 2; b.position.set(x, -.86, z); g.add(s, p, b); }
  // devordagi plakat
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(.62, .44), std(0xffffff, { roughness: .7, map: T.canvasTex(512, 364, (c, w, h) => { c.fillStyle = '#eef1ef'; c.fillRect(0, 0, w, h); c.fillStyle = '#1c4b73'; c.fillRect(0, 0, w, 50); c.fillStyle = '#fff'; c.font = '700 26px sans-serif'; c.textAlign = 'center'; c.fillText('BIOLOGIK XAVFSIZLIK', w / 2, 34); const rr = T.rng(5); for (let i = 0; i < 6; i++) { c.fillStyle = ['#b8323f', '#4b2a86', '#d08a1f', '#2c7a55', '#2d6fb0', '#777'][i]; c.beginPath(); c.arc(70 + (i % 3) * 180, 120 + ((i / 3) | 0) * 130, 34, 0, 7); c.fill(); c.fillStyle = '#8a979f'; for (let k = 0; k < 4; k++) c.fillRect(112 + (i % 3) * 180, 95 + ((i / 3) | 0) * 130 + k * 14, 40 + rr() * 50, 5); } }) })); poster.position.set(-.05, .95, Z + .005); g.add(poster);
}
