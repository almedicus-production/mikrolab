// MikroLab — 3D virtual mikrobiologiya laboratoriyasi. 1-modul: surtma tayyorlash va Gram usulida bo'yash.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { MicroscopeView } from './microscope.js?v=15';
import { VID_DIL, VID_N, VID_ROWS, DIAG_TITER, fmtDil, newVidalCase, vidIntensity, vidRowTiter, vidVerdict, VID_ANSWERS, drawVidal, vidHit, scoreVidal,
  ASC_RING_T, ASC_TUBES, ASC_ANSWERS, newAscCase, ascRing, ascTruth, drawAscoli, scoreAscoli } from './sero.js?v=6';
import { newPlate, grow, drawPlate, PlateView, ABX, SIR_NAME, COLONY, scoreCulture, scoreBiochem, scoreAbx, scoreLyso, LYSO_STD, lysoMg, lysoVerdict, newLysoAct, scorePhage, phageTiter, fmtTiter, newPhageTiter, PLATE_VOL } from './culture.js?v=18';
import { REAGENTS, speciesColors, neisserColors, ziehlColors, scoreRun, scoreZiehl } from './sim.js?v=14';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Q = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const $ = id => document.getElementById(id);

// ---------------- Renderer / sahna ----------------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; let shadowT = 1;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.82;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x26313a);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, 1, 0.01, 20);
camera.position.set(0.06, 0.52, 0.78);
const controls = new OrbitControls(camera, canvas);
controls.target.set(0.07, 0.06, 0.0);
controls.enableDamping = true; controls.enablePan = false;
controls.minDistance = 0.3; controls.maxDistance = 1.25;
controls.minPolarAngle = 0.35; controls.maxPolarAngle = 1.32;
controls.minAzimuthAngle = -0.95; controls.maxAzimuthAngle = 0.95;

scene.add(new THREE.HemisphereLight(0xe4eefa, 0x1c2024, 0.3));
const fill = new THREE.DirectionalLight(0xcfe0ff, 0.45); fill.position.set(-1.2, 0.8, 0.6); scene.add(fill);
const rim = new THREE.DirectionalLight(0xffffff, 0.35); rim.position.set(0.2, 0.9, -1.2); scene.add(rim);
const sun = new THREE.DirectionalLight(0xfff3e2, 1.35);
sun.position.set(0.5, 1.4, 0.9);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -0.9, right: 0.9, top: 0.9, bottom: -0.9, near: 0.1, far: 4 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.002; sun.shadow.radius = 3;
scene.add(sun);

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...o });
const M = {
  glass: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.03, transmission: 1, thickness: 0.0015, ior: 1.5, specularIntensity: 1, envMapIntensity: 1.4, attenuationColor: 0xe6f4f0, attenuationDistance: 0.05, side: THREE.DoubleSide }),
  amber: new THREE.MeshPhysicalMaterial({ color: 0x7a3d0a, roughness: 0.06, transparent: true, opacity: 0.62, clearcoat: 1, envMapIntensity: 2, depthWrite: false }),
  white: std(0xf3f3ef, { roughness: 0.4 }),
  cream: std(0xebe7dc, { roughness: 0.42 }),
  black: std(0x1d1f22, { roughness: 0.45 }),
  metal: std(0xc9cdd2, { metalness: 1, roughness: 0.25 }),
  cotton: std(0xf8f5ec, { roughness: 1 }),
  enamel: std(0xf7f7f4, { roughness: 0.25 }),
  rack: std(0xe07b2a, { roughness: 0.45 }),
};
function mesh(geo, mat, shadow = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; return m; }
function lathe(pts, mat, seg = 40) { return mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg), mat, mat.transparent ? false : true); }
function cyl(r, h, mat, y = 0, seg = 32) { const m = mesh(new THREE.CylinderGeometry(r, r, h, seg), mat); m.position.y = y; return m; }
function box(w, h, d, mat) {
  const r = Math.min(w, h, d) * 0.22;
  return mesh(r < 0.0006 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 2, Math.min(r, 0.004)), mat);
}
function at(o, x, y, z) { o.position.set(x, y, z); return o; }
function liquid(color, op = 1) { return op < 1 ? std(color, { transparent: true, opacity: op, roughness: 0.1, depthWrite: false }) : std(color, { roughness: 0.15 }); }
function labelMesh(lines, r, h, y, opt = {}) {
  const tex = canvasTex(512, 200, (g, w, hh) => {
    g.fillStyle = opt.bg || '#fbfaf4'; g.fillRect(0, 0, w, hh);
    g.fillStyle = opt.band || '#1f6f8b'; g.fillRect(0, 0, w, 26);
    g.fillStyle = '#1b1b1b'; g.textAlign = 'center';
    lines.forEach((t, i) => { g.font = `${i ? 500 : 700} ${i ? 40 : 54}px system-ui, sans-serif`; g.fillText(t, w / 2, 92 + i * 58); });
  });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 32, 1, true, -1.0, 2.0), std(0xffffff, { map: tex, roughness: 0.7 }));
  m.position.y = y;
  return m;
}

// ---------------- Xona ----------------
const benchTex = canvasTex(1024, 512, (g, w, h) => {
  g.fillStyle = '#25292d'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) { const x = Math.random() * w, y = Math.random() * h, r = 40 + Math.random() * 160, gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},0.025)`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < 14000; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.03})`; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); }
  g.strokeStyle = 'rgba(255,255,255,0.035)'; g.lineWidth = 1;
  for (let i = 0; i < 40; i++) { g.beginPath(); const x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 160, y + (Math.random() - 0.5) * 30); g.stroke(); }
});
const benchRough = canvasTex(512, 256, (g, w, h) => {
  g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 80; i++) { const x = Math.random() * w, y = Math.random() * h, r = 20 + Math.random() * 90, gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${Math.random() < 0.6 ? '40,40,40' : '200,200,200'},0.35)`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
});
benchRough.colorSpace = THREE.NoColorSpace;
const bench = box(1.5, 0.04, 0.74, new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: benchTex, roughness: 0.95, clearcoat: 0, envMapIntensity: 0.12, specularIntensity: 0.25 }));
bench.position.set(0.08, -0.02, 0);
bench.castShadow = false;
scene.add(bench);
const cabinet = box(1.48, 0.8, 0.02, std(0x39424a, { roughness: 0.6 }));
cabinet.position.set(0.08, -0.44, 0.35); scene.add(cabinet);
const tileDraw = bump => (g, w, h) => {
  g.fillStyle = bump ? '#000' : '#3b4549'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const v = Math.random() * 10 - 5, X = x * 128 + 3, Y = y * 128 + 3;
    if (bump) { const gr = g.createRadialGradient(X + 61, Y + 61, 20, X + 61, Y + 61, 90); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#d8d8d8'); g.fillStyle = gr; }
    else g.fillStyle = `rgb(${150 + v},${164 + v},${168 + v})`;
    g.beginPath(); g.roundRect(X, Y, 122, 122, 5); g.fill();
    if (!bump) { const gr = g.createLinearGradient(X, Y, X + 122, Y + 122); gr.addColorStop(0, 'rgba(255,255,255,0.08)'); gr.addColorStop(1, 'rgba(0,0,0,0.06)'); g.fillStyle = gr; g.fill(); }
  }
};
const tileTex = canvasTex(512, 512, tileDraw(false)), tileBump = canvasTex(512, 512, tileDraw(true));
tileBump.colorSpace = THREE.NoColorSpace;
[tileTex, tileBump].forEach(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 5); });
const wall = mesh(new THREE.PlaneGeometry(3.2, 1.6), new THREE.MeshPhysicalMaterial({ color: 0x8e9ba2, map: tileTex, bumpMap: tileBump, bumpScale: 1.2, roughness: 0.55, clearcoat: 0.15, clearcoatRoughness: 0.4 }), false);
wall.position.set(0.08, 0.6, -0.37); scene.add(wall);
const shelf = box(0.95, 0.014, 0.12, M.white); shelf.position.set(0.1, 0.4, -0.31); scene.add(shelf);
[[-0.2, 0x3a8fd0], [-0.05, 0xe7c84a], [0.12, 0x6bbf7a], [0.32, 0xd05a6a]].forEach(([x, col]) => {
  const fl = new THREE.Group();
  fl.add(lathe([[0, 0], [0.035, 0], [0.036, 0.004], [0.012, 0.07], [0.012, 0.1], [0.014, 0.102]], M.glass));
  fl.add(lathe([[0, 0.002], [0.032, 0.002], [0.022, 0.03], [0, 0.03]], liquid(col)));
  fl.position.set(x, 0.407, -0.3); scene.add(fl);
});

// ---------------- Interaktiv obyektlar ----------------
const items = {}, roots = [];
function reg(id, name, obj, opt = {}) {
  obj.traverse(o => { o.userData.id = id; });
  scene.add(obj); roots.push(obj);
  items[id] = { id, name, obj, home: obj.position.clone(), homeQ: obj.quaternion.clone(), tip: opt.tip || V(0, 0, 0), heldQ: opt.heldQ || new THREE.Quaternion(), holdable: !!opt.holdable };
  return items[id];
}
bench.userData.id = 'bench'; roots.push(bench);

// Spirtovka
const LAMP_POS = V(-0.12, 0, 0.04);
const lamp = new THREE.Group();
lamp.add(lathe([[0, 0], [0.03, 0], [0.036, 0.006], [0.038, 0.02], [0.034, 0.04], [0.02, 0.055], [0.012, 0.06], [0.012, 0.065]], M.glass));
lamp.add(lathe([[0, 0.002], [0.033, 0.002], [0.035, 0.02], [0.03, 0.034], [0, 0.034]], liquid(0xcfe9f2, 0.1)));
lamp.add(cyl(0.0115, 0.012, M.metal, 0.068));
lamp.add(cyl(0.0035, 0.014, std(0xe9e0c8, { roughness: 1 }), 0.078));
lamp.position.copy(LAMP_POS);
reg('lamp', `Spirtovka`, lamp);
const flameMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, s: { value: 1 } },
  vertexShader: `uniform float t; varying float h; void main(){ vec3 p=position; h=clamp(p.y/0.05,0.,1.);
    p.x+=sin(t*13.+p.y*90.)*0.0022*h; p.z+=cos(t*11.+p.y*70.)*0.0018*h; p.y*=1.+0.06*sin(t*17.);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);} `,
  fragmentShader: `uniform float s; varying float h; void main(){ vec3 blue=vec3(0.12,0.28,1.0); vec3 yel=vec3(1.0,0.62,0.16);
    vec3 c=mix(blue,yel,smoothstep(0.08,0.5,h)); float a=(1.-h)*0.85*s; gl_FragColor=vec4(c*a,a);} `,
});
const flame = new THREE.Group();
flame.add(new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.0055, 0.004], [0.0075, 0.013], [0.0058, 0.028], [0.003, 0.041], [0, 0.05]].map(p => new THREE.Vector2(...p)), 24), flameMat));
const core = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.003, 0.003], [0.0035, 0.009], [0, 0.017]].map(p => new THREE.Vector2(...p)), 16), flameMat);
flame.add(core);
flame.position.copy(LAMP_POS).add(V(0, 0.084, 0));
flame.visible = false;
scene.add(flame);
const flameLight = new THREE.PointLight(0xffa24a, 0, 0.7, 1.6);
flameLight.position.copy(LAMP_POS).add(V(0, 0.11, 0));
scene.add(flameLight);
const FLAME = () => LAMP_POS.clone().add(V(0, 0.103, 0));
const cap = lathe([[0, 0.048], [0.008, 0.046], [0.015, 0.036], [0.017, 0.0], [0.0185, 0.0]], M.glass);
const CAP_ON = LAMP_POS.clone().add(V(0, 0.062, 0)), CAP_OFF = LAMP_POS.clone().add(V(0.065, 0, -0.04));
cap.position.copy(CAP_ON); scene.add(cap);

// Probirkalar va shtativ
const RACK = V(-0.38, 0, -0.1);
const rack = new THREE.Group();
rack.add(at(box(0.18, 0.008, 0.06, M.rack), 0, 0.004, 0));
rack.add(at(box(0.18, 0.006, 0.06, M.rack), 0, 0.07, 0));
[[-0.085, -0.025], [0.085, -0.025], [-0.085, 0.025], [0.085, 0.025]].forEach(([x, z]) => rack.add(at(cyl(0.003, 0.07, M.metal, 0.035), x, 0.035, z)));
rack.position.copy(RACK); scene.add(rack);

const LEFT_POS = V(-0.25, 0.1, 0.13), LEFT_Q = Q(0, 0, -0.7);
function makeTube(label, growth) {
  const g = new THREE.Group();
  g.add(lathe([[0, 0], [0.004, 0.0006], [0.0068, 0.003], [0.0078, 0.008], [0.0078, 0.12], [0.0085, 0.1215]], M.glass, 28));
  g.add(cyl(0.0071, 0.04, std(0xe6d6a2, { roughness: 0.3 }), 0.022, 20));
  const top = mesh(new THREE.CircleGeometry(0.0071, 20), std(growth, { roughness: 0.6 }));
  top.rotation.x = -Math.PI / 2; top.position.y = 0.0425; g.add(top);
  const plug = cyl(0.0074, 0.026, M.cotton, 0.124, 16); g.add(plug);
  g.add(labelMesh([label], 0.0082, 0.026, 0.085, { band: '#a23b3b' }));
  g.userData.plug = plug;
  return g;
}

// Buyum oynachalari qutisi
const boxG = new THREE.Group();
boxG.add(at(box(0.09, 0.004, 0.04, std(0x9c7748, { roughness: 0.9 })), 0, 0.002, 0));
[[0, 0.012, 0.0195, 0.09, 0.02, 0.002], [0, 0.012, -0.0195, 0.09, 0.02, 0.002], [0.044, 0.012, 0, 0.002, 0.02, 0.04], [-0.044, 0.012, 0, 0.002, 0.02, 0.04]]
  .forEach(([x, y, z, w, h, d]) => boxG.add(at(box(w, h, d, std(0xb08a58, { roughness: 0.9 })), x, y, z)));
for (let i = 0; i < 6; i++) boxG.add(at(box(0.076, 0.0012, 0.026, M.glass), 0, 0.005 + i * 0.0014, 0));
boxG.position.set(-0.36, 0, 0.21);
reg('slidebox', `Buyum oynachalari`, boxG);

// Buyum oynachasi (preparat)
const slideG = new THREE.Group();
slideG.add(box(0.076, 0.0012, 0.026, new THREE.MeshPhysicalMaterial({ color: 0xbfe3d6, roughness: 0.05, transparent: true, opacity: 0.6, clearcoat: 1, depthWrite: false })));
// shisha qirralari (haqiqiy oynachada yashilroq ko'rinadi) — oq fonda ham bilinadi
slideG.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.076, 0.0012, 0.026)), new THREE.LineBasicMaterial({ color: 0x5f9f8c, transparent: true, opacity: 0.95 })));
const frost = box(0.018, 0.0013, 0.026, std(0xd8dcd8, { roughness: 1 })); frost.position.x = -0.029; slideG.add(frost);
const slidePaper = box(0.024, 0.0004, 0.022, std(0xf2eee2, { roughness: 1 }));
slidePaper.position.set(0.008, 0.0012, 0); slidePaper.visible = false; slideG.add(slidePaper);
const smearMat = std(0xe8dfc8, { transparent: true, opacity: 0, roughness: 0.8 });
const smear = mesh(new THREE.CircleGeometry(0.0058, 32), smearMat, false); smear.rotation.x = -Math.PI / 2; smear.position.set(0.008, 0.00075, 0); slideG.add(smear);
const puddleMat = std(0xffffff, { transparent: true, opacity: 0, roughness: 0.05, depthWrite: false });
const puddle = mesh(new THREE.CircleGeometry(0.011, 32), puddleMat, false); puddle.rotation.x = -Math.PI / 2; puddle.position.set(0.008, 0.0011, 0); slideG.add(puddle);
const oilDrop = mesh(new THREE.SphereGeometry(0.003, 16, 8), std(0xf0dc8c, { transparent: true, opacity: 0.7, roughness: 0.02 }), false);
oilDrop.scale.y = 0.3; oilDrop.position.set(0.008, 0.001, 0); oilDrop.visible = false; slideG.add(oilDrop);
slideG.visible = false;
const SLIDE_BENCH = V(0.02, 0.0006, 0.23);
slideG.position.copy(SLIDE_BENCH);
reg('slide', `Buyum oynachasi`, slideG, { tip: V(0.008, 0, 0) });
roots.splice(roots.indexOf(slideG), 1); // ko'rinmaguncha bosib bo'lmaydi

// Bakteriologik qovuzloq
const loopG = new THREE.Group();
const handle = mesh(new THREE.CylinderGeometry(0.0042, 0.0038, 0.11, 16), M.black); handle.rotation.z = Math.PI / 2; handle.position.x = -0.055; loopG.add(handle);
const wireMat = std(0xb8b8b8, { metalness: 1, roughness: 0.3, emissive: 0xff3a00, emissiveIntensity: 0 });
const wire = mesh(new THREE.CylinderGeometry(0.0006, 0.0006, 0.06, 8), wireMat); wire.rotation.z = Math.PI / 2; wire.position.x = 0.03; loopG.add(wire);
const ring = mesh(new THREE.TorusGeometry(0.0026, 0.00055, 8, 20), wireMat); ring.position.x = 0.0626; ring.rotation.x = Math.PI / 2; loopG.add(ring);
loopG.position.set(-0.17, 0.0045, 0.21);
reg('loop', `Bakteriologik qovuzloq`, loopG, { holdable: true, tip: V(0.0626, 0, 0), heldQ: Q(0, 0, -0.5) });

// Tomizgichli flakonlar
function makeBottle(lines, liqColor, amber, band) {
  const g = new THREE.Group();
  g.add(lathe([[0, 0], [0.016, 0], [0.017, 0.003], [0.017, 0.045], [0.012, 0.052], [0.0072, 0.056], [0.0072, 0.062]], amber ? M.amber : M.glass));
  g.add(lathe([[0, 0.002], [0.0155, 0.002], [0.0158, 0.036], [0, 0.036]], liquid(liqColor, amber ? 1 : 0.5)));
  g.add(lathe([[0, 0.058], [0.0088, 0.058], [0.0088, 0.07], [0.0045, 0.081], [0.0013, 0.09], [0, 0.09]], std(band === '#333' ? 0x2a2a2a : 0xf6f6f6, { roughness: 0.35 })));
  g.add(labelMesh(lines, 0.0174, 0.026, 0.022, { band }));
  return g;
}
const BOTTLES = [
  ['b_nacl', 'nacl', [`NaCl 0,9%`, `fiz. eritma`], 0xdde9f2, false, '#2a7ab0'],
  ['b_cv', 'cv', [`Genstian`, `binafsha`], 0x3d0f60, false, '#5b2a86'],
  ['b_lug', 'lug', [`Lyugol`, `eritmasi`], 0x5a2e08, true, '#8a5a1a'],
  ['b_alc', 'alc', [`Spirt 96°`, `C₂H₅OH`], 0xe8f0fa, false, '#c0392b'],
  ['b_fuk', 'fuk', [`Fuksin`, `Pfeyffer`], 0xa0103a, false, '#b3134a'],
];
BOTTLES.forEach(([id, r, lines, col, am, band], i) => {
  const b = makeBottle(lines, col, am, band);
  b.position.set(-0.13 + i * 0.075, 0, -0.19);
  reg(id, REAGENTS[r].name, b, { holdable: true, tip: V(0, 0.09, 0) });
});
const inkB = makeBottle([`Tush`, `(Burri)`], 0x121110, false, '#111');
inkB.position.set(-0.055, 0, -0.19);
reg('b_ink', REAGENTS.ink.name, inkB, { holdable: true, tip: V(0, 0.09, 0) });
const nblB = makeBottle([`Neysser`, `ko'ki`], 0x1d2f86, false, '#1d3a9a');
nblB.position.set(-0.055, 0, -0.19);
reg('b_nbl', REAGENTS.nbl.name, nblB, { holdable: true, tip: V(0, 0.09, 0) });
const vesB = makeBottle([`Vezuvin`, `(xrizoidin)`], 0x9a5512, true, '#a0601a');
vesB.position.set(0.17, 0, -0.19);
reg('b_ves', REAGENTS.ves.name, vesB, { holdable: true, tip: V(0, 0.09, 0) });
const cfukB = makeBottle([`Karbolli`, `fuksin`], 0x8c0c2c, false, '#9c0f33');
cfukB.position.set(-0.055, 0, -0.19);
reg('b_cfuk', REAGENTS.cfuk.name, cfukB, { holdable: true, tip: V(0, 0.09, 0) });
const acidB = makeBottle([`H₂SO₄ 5%`, `sulfat kislota`], 0xeaf0f6, false, '#c0392b');
acidB.position.set(0.02, 0, -0.19);
reg('b_h2so4', REAGENTS.h2so4.name, acidB, { holdable: true, tip: V(0, 0.09, 0) });
const mblB = makeBottle([`Metilen`, `ko'ki`], 0x16328c, false, '#16328c');
mblB.position.set(0.095, 0, -0.19);
reg('b_mbl', REAGENTS.mbl.name, mblB, { holdable: true, tip: V(0, 0.09, 0) });
const oilB = makeBottle([`Immersion`, `yog'i`], 0xe8c860, true, '#333');
oilB.scale.setScalar(0.8); oilB.position.set(0.41, 0, 0.19);
reg('b_oil', REAGENTS.oil.name, oilB, { holdable: true, tip: V(0, 0.072, 0) });

// Silliqlangan oyna (Burri usulida surtmani yoyish uchun)
const spreadG = new THREE.Group();
spreadG.add(box(0.076, 0.0012, 0.026, new THREE.MeshPhysicalMaterial({ color: 0xe6f2ff, roughness: 0.05, transparent: true, opacity: 0.55, clearcoat: 1, depthWrite: false })));
spreadG.add(at(box(0.003, 0.0014, 0.026, std(0x9fd0e8, { roughness: 0.2 })), 0.0365, 0, 0));
spreadG.add(at(box(0.016, 0.0013, 0.026, std(0x6aa8d8, { roughness: 0.9 })), -0.03, 0, 0));
spreadG.position.set(-0.27, 0.0006, 0.265);
reg('spreader', `Silliqlangan oyna`, spreadG, { holdable: true, tip: V(0.038, 0, 0), heldQ: Q(0, 0, 0.6) });

// ---------- 5–8 ishlar uchun jihozlar ----------
// Petri kosachasi (GPA): tubi, agar (tekstura bilan), qopqoq
const plateCv = document.createElement('canvas'); plateCv.width = plateCv.height = 512;
const plateTex = new THREE.CanvasTexture(plateCv); plateTex.colorSpace = THREE.SRGBColorSpace;
const plateG = new THREE.Group();
plateG.add(lathe([[0, 0], [0.045, 0], [0.0455, 0.002], [0.0455, 0.012], [0.0445, 0.012]], M.glass));
const agar = mesh(new THREE.CylinderGeometry(0.0435, 0.0435, 0.005, 48), [std(0xd9bd78, { roughness: 0.3 }), std(0xffffff, { map: plateTex, roughness: 0.22 }), std(0xd9bd78)], false);
agar.position.y = 0.0035; plateG.add(agar);
const plateLid = new THREE.Group();
plateLid.add(lathe([[0, 0.0145], [0.0472, 0.0145], [0.0475, 0.013], [0.0475, 0.004], [0.0466, 0.004]], M.glass));
plateG.add(plateLid);
const PLATE_HOME = V(0.15, 0, 0.06);
plateG.position.copy(PLATE_HOME);
reg('plate', `Petri kosachasi (GPA)`, plateG, { holdable: true, tip: V(0, 0, 0) });
// Termostat (37°C), shisha eshikli
const incG = new THREE.Group();
const incBody = std(0xe9e6dd, { roughness: 0.45 });
[[0, 0.005, 0, 0.22, 0.01, 0.2], [0, 0.235, 0, 0.22, 0.01, 0.2], [-0.105, 0.12, 0, 0.01, 0.22, 0.2], [0.105, 0.12, 0, 0.01, 0.22, 0.2], [0, 0.12, -0.095, 0.22, 0.22, 0.01]]
  .forEach(([x, y, z, w, h, d]) => incG.add(at(box(w, h, d, incBody), x, y, z)));
incG.add(at(box(0.2, 0.004, 0.18, M.metal), 0, 0.06, 0));
incG.add(at(box(0.2, 0.004, 0.18, M.metal), 0, 0.15, 0));
incG.add(at(box(0.21, 0.21, 0.004, new THREE.MeshPhysicalMaterial({ color: 0xdcecff, roughness: 0.05, transparent: true, opacity: 0.18, clearcoat: 1, depthWrite: false })), 0, 0.12, 0.1));
const incLbl = canvasTex(256, 64, (g) => { g.fillStyle = '#10161a'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#ff5a3a'; g.font = '700 40px monospace'; g.fillText('37.0°C', 40, 46); });
const incDisp = mesh(new THREE.PlaneGeometry(0.07, 0.018), new THREE.MeshBasicMaterial({ map: incLbl }), false);
incDisp.position.set(0.05, 0.25, 0.101); incG.add(incDisp);
const incTop = box(0.22, 0.03, 0.2, incBody); incTop.position.y = 0.255; incG.add(incTop);
incG.position.set(0.56, 0, -0.1); incG.rotation.y = -0.38;
reg('incub', `Termostat (37°C)`, incG);
const INC_SLOT = () => incG.localToWorld(V(0, 0.0625, 0.0));
// Qiyshiq agar (toza kultura uchun)
const slantG = new THREE.Group();
slantG.add(lathe([[0, 0], [0.004, 0.0006], [0.0068, 0.003], [0.0078, 0.008], [0.0078, 0.12], [0.0085, 0.1215]], M.glass, 28));
const slantAgar = mesh(new THREE.CylinderGeometry(0.0071, 0.0071, 0.05, 20), std(0xe2c98a, { roughness: 0.3 }), false);
slantAgar.position.y = 0.027; slantAgar.scale.set(1, 1, 1); slantG.add(slantAgar);
const slantFace = mesh(new THREE.CircleGeometry(0.0071, 20), std(0xe9d29a, { roughness: 0.25 }), false);
slantFace.rotation.x = -Math.PI / 2 + 0.75; slantFace.scale.y = 1.4; slantFace.position.y = 0.052; slantG.add(slantFace);
slantG.add(cyl(0.0074, 0.026, M.cotton, 0.124, 16));
slantG.add(labelMesh([`Qiyshiq GPA`], 0.0082, 0.026, 0.085, { band: '#2a7a4a' }));
slantG.position.set(-0.27, 0.004, -0.02);
reg('slant', `Qiyshiq agarli probirka`, slantG);
// Pinset
const pinG = new THREE.Group();
[-1, 1].forEach(s2 => { const arm = box(0.09, 0.0012, 0.0035, M.metal); arm.position.set(0, 0.0012, s2 * 0.0022); arm.rotation.y = s2 * 0.025; pinG.add(arm); });
pinG.position.set(0.37, 0.001, 0.10);
reg('pinset', `Pinset`, pinG, { holdable: true, tip: V(0.045, 0, 0), heldQ: Q(0, 0, -0.5) });
const pinDisk = mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.0006, 16), std(0xfbfbf6, { roughness: 1 }), false);
pinDisk.position.set(0.045, 0, 0); pinDisk.visible = false; pinG.add(pinDisk);
// Hexa disk qutichasi (antibiotiklar)
const abxG = new THREE.Group();
abxG.add(cyl(0.028, 0.014, std(0x7d5bb8, { roughness: 0.4 }), 0.007, 32));
abxG.add(cyl(0.029, 0.004, std(0xf3f0fa, { roughness: 0.4 }), 0.016, 32));
abxG.add(labelMesh([`Hexa Discs`, `antibiotiklar`], 0.0285, 0.012, 0.007, { band: '#7d5bb8' }));
abxG.position.set(0.41, 0, 0.19);
reg('abxbox', `Hexa disk (antibiotiklar)`, abxG);
// Oksidaza disklari flakoni
// ---------- 9-ish: bakteriofag titri ----------
// Suyultirish qatori: 10⁻¹…10⁻⁶ (har birida 9 ml distillangan suv)
const DILN = 6, SUP = ['¹', '²', '³', '⁴', '⁵', '⁶'];
const dilRack = new THREE.Group();
dilRack.add(at(box(0.26, 0.008, 0.05, M.rack), 0, 0.028, 0));
dilRack.add(at(box(0.26, 0.006, 0.05, M.rack), 0, 0.001, 0));
[-0.125, 0.125].forEach(x => [-0.02, 0.02].forEach(z => dilRack.add(at(cyl(0.002, 0.03, M.metal, 0.015), x, 0, z))));
dilRack.position.set(-0.3, 0, -0.11);
scene.add(dilRack);
const dilTubes = [];
for (let i = 0; i < DILN; i++) {
  const g = new THREE.Group();
  g.add(lathe([[0, 0], [0.0088, 0.004], [0.0088, 0.085], [0.0098, 0.087], [0.0098, 0.091]], M.glass));
  const liq = lathe([[0, 0.004], [0.008, 0.006], [0.008, 0.042], [0, 0.042]], liquid(0xd8ecf6, 0.4));
  g.add(liq);
  g.add(labelMesh([`10⁻${SUP[i]}`], 0.01, 0.013, 0.058, { band: '#2a7ab0' }));
  g.position.copy(dilRack.position).add(V(-0.105 + i * 0.042, 0.004, 0));
  reg('dil' + i, `Suyultirish probirkasi 10⁻${SUP[i]}`, g);
  dilTubes.push({ g, liq });
}
// Fag suspenziyasi, E. coli suspenziyasi, yarim suyuq agar
function makeVial(lines, col, band, y = 0) {
  const g = new THREE.Group();
  g.add(lathe([[0, 0], [0.011, 0.004], [0.011, 0.075], [0.0122, 0.077], [0.0122, 0.081]], M.glass));
  g.add(lathe([[0, 0.004], [0.0102, 0.006], [0.0102, 0.046], [0, 0.046]], liquid(col, 0.55)));
  g.add(labelMesh(lines, 0.0112, 0.018, 0.05, { band }));
  return g;
}
const phageV = makeVial([`T4 fagi`], 0xdfe8ee, '#6a3aa0');
phageV.position.set(0.0, 0.001, -0.19); reg('phage', `T4 bakteriofagi suspenziyasi`, phageV);
const ecoliV = makeVial([`E. coli`], 0xe2dcc2, '#8a6a2a');
ecoliV.position.set(0.06, 0.001, -0.19); reg('ecoli', `E. coli suspenziyasi`, ecoliV);
const softG = makeVial([`0,7% agar`], 0xe9e3cc, '#2a8a6a');
softG.position.set(0.12, 0.001, -0.19); reg('soft', `Yarim suyuq agar (0,7%)`, softG);
// Steril pipetkalar
const pipBox = new THREE.Group();
pipBox.add(at(box(0.11, 0.018, 0.035, std(0xcfc4a8, { roughness: 0.9 })), 0, 0.009, 0));
for (let i = 0; i < 3; i++) pipBox.add(at(mesh(new THREE.CylinderGeometry(0.0022, 0.0012, 0.1, 10), M.glass), 0, 0.021, -0.009 + i * 0.009).rotateZ(Math.PI / 2));
pipBox.add(labelMesh([`Steril pipetkalar`], 0.0, 0.0, 0, {}));
pipBox.children.pop();
pipBox.position.set(-0.3, 0, 0.17); reg('pipbox', `Steril pipetkalar`, pipBox);
// Qo'ldagi pipetka
const pipG = new THREE.Group();
pipG.add(mesh(new THREE.CylinderGeometry(0.0024, 0.0013, 0.105, 12), M.glass));
pipG.add(at(lathe([[0, 0.05], [0.006, 0.054], [0.006, 0.066], [0, 0.07]], std(0xe06a4a, { roughness: 0.6 })), 0, 0, 0));
const pipLiq = mesh(new THREE.CylinderGeometry(0.0017, 0.0017, 0.02, 10), liquid(0xcfe4f0, 0.75));
pipLiq.position.y = -0.03; pipLiq.visible = false; pipG.add(pipLiq);
pipG.position.set(-0.3, 0.03, 0.17); pipG.visible = false;
reg('pipette', `Pipetka`, pipG, { holdable: true, tip: V(0, -0.055, 0), heldQ: Q(0, 0, 0.35) });
// ---------- 12-ish: kengaytirilgan aglyutinatsiya (Vidal) reaksiyasi ----------
const VID_POS = V(0.30, 0, -0.10);
const vrack = new THREE.Group();
vrack.add(at(box(0.2, 0.008, 0.115, M.rack), 0, 0.03, 0));
vrack.add(at(box(0.2, 0.006, 0.115, M.rack), 0, 0.001, 0));
[-0.095, 0.095].forEach(x => [-0.05, 0.05].forEach(z => vrack.add(at(cyl(0.002, 0.032, M.metal, 0.016), x, 0, z))));
vrack.position.copy(VID_POS);
const vidTubes = [];
for (let ri = 0; ri < 3; ri++) {
  const row = [];
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group();
    g.add(lathe([[0, 0], [0.0062, 0.003], [0.0062, 0.072], [0.0072, 0.074], [0.0072, 0.078]], M.glass, 20));
    const liq = lathe([[0, 0.004], [0.0056, 0.006], [0.0056, 0.03], [0, 0.03]], liquid(0xd6e8f2, 0.42));
    liq.visible = false; g.add(liq);
    g.position.set(-0.075 + i * 0.03, 0.006, -0.038 + ri * 0.038);
    vrack.add(g); row.push({ g, liq });
  }
  vidTubes.push(row);
}
scene.add(vrack);
[0, 1, 2].forEach(ri => {
  const hit = mesh(new THREE.BoxGeometry(0.18, 0.08, 0.03), new THREE.MeshBasicMaterial({ visible: false }), false);
  hit.position.copy(VID_POS).add(V(0, 0.045, -0.038 + ri * 0.038));
  reg('vrow' + ri, `${ri + 1}-qator probirkalar`, hit);
});
const serumV = makeVial([`Bemor`, `zardobi`], 0xf0e2b8, '#a23b3b');
serumV.position.set(-0.25, 0.001, 0.08); reg('serum', `Bemor qon zardobi`, serumV, { holdable: true, tip: V(0, 0.08, 0) });
const DIAGS = [['dg_ty', [`Qorin tifi`, `diagnostikum`], 0xc4d4de, '#2a5f8a'], ['dg_pa', [`Paratif A`, `diagnostikum`], 0xd8cfe4, '#6a3aa0'], ['dg_pb', [`Paratif B`, `diagnostikum`], 0xd6e2cc, '#2a8a4a']];
DIAGS.forEach(([id, lines, col, band], i) => {
  const g = makeVial(lines, col, band);
  g.position.set(-0.01 + i * 0.058, 0.001, -0.19);
  reg(id, lines.join(' '), g, { holdable: true, tip: V(0, 0.08, 0) });
});
const DIAG_IDS = DIAGS.map(d => d[0]);
// ---------- 13-ish: Askoli halqali termopretsipitatsiya reaksiyasi ----------
const ASC_POS = V(0.1, 0, 0.02);
const prack = new THREE.Group();
prack.add(at(box(0.07, 0.008, 0.045, M.rack), 0, 0.022, 0));
prack.add(at(box(0.07, 0.006, 0.045, M.rack), 0, 0.001, 0));
[-0.03, 0.03].forEach(x => [-0.018, 0.018].forEach(z => prack.add(at(cyl(0.0018, 0.024, M.metal, 0.012), x, 0, z))));
prack.position.copy(ASC_POS);
scene.add(prack);
const ascTubes = [];
for (let i = 0; i < 2; i++) {
  const g = new THREE.Group();
  g.add(lathe([[0, 0], [0.0042, 0.002], [0.0042, 0.062], [0.005, 0.064], [0.005, 0.067]], M.glass, 20));
  const base = lathe([[0, 0.003], [0.0037, 0.004], [0.0037, 0.026], [0, 0.026]], liquid(0xe2d6aa, 0.55));
  const top = lathe([[0, 0.026], [0.0037, 0.027], [0.0037, 0.05], [0, 0.05]], liquid(0xc6ceba, 0.45));
  const ring = cyl(0.0041, 0.0032, std(0xfbfaf4, { roughness: 0.25, emissive: 0xe8e4d4, emissiveIntensity: 0.9 }), 0.0262, 18);
  base.visible = top.visible = ring.visible = false;
  g.add(base); g.add(top); g.add(ring);
  g.position.copy(ASC_POS).add(V(-0.019 + i * 0.038, 0.005, 0));
  reg('ptube' + i, `${i + 1}-pretsipitatsiya probirkasi`, g);
  ascTubes.push({ g, base, top, ring });
}
const pserV = makeVial([`Pretsipitat-`, `lovchi zardob`], 0xe6d9ae, '#a23b3b');
pserV.position.set(0.22, 0.001, 0.19); reg('pser', `Pretsipitatsiyalovchi zardob (AT)`, pserV, { holdable: true, tip: V(0, 0.08, 0) });
const pextV = makeVial([`Teri termo-`, `ekstrakti`], 0xd8ddc8, '#6a6a2a');
pextV.position.set(0.33, 0.001, 0.19); reg('pext', `Teri termoekstrakti, filtrat (AG)`, pextV, { holdable: true, tip: V(0, 0.08, 0) });
// Steril qog'oz disklar solingan Petri kosachasi (11-ish)
const discG = new THREE.Group();
discG.add(lathe([[0, 0], [0.03, 0], [0.03, 0.012], [0.0305, 0.012]], M.glass));
for (let i = 0; i < 5; i++) {
  const a = i / 5 * 6.283, d = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.0006, 16), std(0xf6f4ea, { roughness: 1 }));
  d.position.set(Math.cos(a) * 0.013, 0.002 + i * 0.0002, Math.sin(a) * 0.013); discG.add(d);
}
discG.add(labelMesh([`Steril`, `disklar`], 0.0306, 0.008, 0.007, { band: '#2a7ab0' }));
discG.position.set(0.41, 0, 0.19);
reg('discbox', `Steril qog'oz disklar`, discG);
// So'lak namunasi (probirkada)
const salG = new THREE.Group();
salG.add(lathe([[0, 0], [0.011, 0.004], [0.011, 0.07], [0.0122, 0.072], [0.0122, 0.076]], M.glass));
salG.add(lathe([[0, 0.004], [0.0102, 0.006], [0.0102, 0.03], [0, 0.03]], liquid(0xe9eee4, 0.55)));
salG.add(labelMesh([`So'lak`], 0.0112, 0.016, 0.045, { band: '#8a6a2a' }));
salG.position.set(0.30, 0.001, 0.275);
reg('saliva', `So'lak namunasi`, salG);
const oxG = makeBottle([`Oksidaza`, `disklari`], 0xf0f0ea, true, '#4a3aa0');
oxG.scale.setScalar(0.75); oxG.position.set(0.17, 0, -0.19);
reg('oxvial', `Oksidaza disklari (fenilendiamin)`, oxG);
// Vodorod peroksid
const h2o2B = makeBottle([`H₂O₂ 3%`, `vodorod perok.`], 0xe8f4ff, false, '#2a9a8a');
h2o2B.position.set(-0.055, 0, -0.19);
reg('b_h2o2', `Vodorod peroksid 3%`, h2o2B, { holdable: true, tip: V(0, 0.09, 0) });
// Ish daftari
const noteTex = canvasTex(256, 192, (g, w, h) => { g.fillStyle = '#f7f3e6'; g.fillRect(0, 0, w, h); g.strokeStyle = '#9ab6d8'; for (let y = 30; y < h; y += 16) { g.beginPath(); g.moveTo(10, y); g.lineTo(w - 10, y); g.stroke(); } g.fillStyle = '#c33'; g.fillRect(30, 0, 2, h); g.fillStyle = '#334'; g.font = '700 20px system-ui'; g.fillText('Ish daftari', 50, 22); });
const noteG = new THREE.Group();
noteG.add(at(box(0.1, 0.006, 0.075, std(0x2b4f8a, { roughness: 0.7 })), 0, 0.003, 0));
const notePage = mesh(new THREE.PlaneGeometry(0.094, 0.07), std(0xffffff, { map: noteTex, roughness: 0.9 }), false);
notePage.rotation.x = -Math.PI / 2; notePage.position.y = 0.0062; noteG.add(notePage);
noteG.position.set(0.48, 0, 0.08); noteG.rotation.y = -0.2;
reg('notebook', `Ish daftari`, noteG);
// Oynachadagi oksidaza disklari
const oxDisks = [-0.014, 0.027].map(x => { const m = mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.0005, 16), std(0xfbfbf6, { roughness: 1 }), false); m.position.set(x, 0.0009, 0); m.visible = false; slideG.add(m); return m; });

// Yuvish uchun suvli flakon
const wash = new THREE.Group();
wash.add(lathe([[0, 0], [0.024, 0], [0.026, 0.005], [0.026, 0.08], [0.02, 0.09], [0.01, 0.095], [0.01, 0.1]], std(0xf2f5f7, { transparent: true, opacity: 0.82, roughness: 0.3 })));
wash.add(cyl(0.011, 0.012, std(0x2b7bd0), 0.104));
const nozzle = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0.108, 0), V(0, 0.13, 0), V(0.012, 0.142, 0), V(0.036, 0.136, 0)]), 20, 0.0017, 8), std(0xf2f5f7, { roughness: 0.3 }));
wash.add(nozzle);
wash.add(labelMesh([`Distillangan`, `suv`], 0.0262, 0.03, 0.045, { band: '#2b7bd0' }));
wash.position.set(0.27, 0, -0.17);
reg('wash', `Distillangan suv (yuvgich)`, wash, { holdable: true, tip: V(0.036, 0.136, 0) });

// Filtr qog'oz
const paper = new THREE.Group();
for (let i = 0; i < 4; i++) paper.add(Object.assign(cyl(0.034, 0.0012, std(0xfbfbf8, { roughness: 1 }), 0.0006 + i * 0.0013, 40), {}));
paper.position.set(0.3, 0, 0.21);
reg('paper', `Filtr qog'oz`, paper, { holdable: true, tip: V(0, 0, 0) });

// Lotok va shisha ko'prikcha
const TRAY = V(0.15, 0, 0.06);
const tray = new THREE.Group();
// lotok tubi: bo'yoq oqib, dog' qoldiradigan tekstura
const trayCv = document.createElement('canvas'); trayCv.width = 400; trayCv.height = 260;
const trayG = trayCv.getContext('2d'); trayG.fillStyle = '#c4ccd0'; trayG.fillRect(0, 0, 400, 260);
const trayTex = new THREE.CanvasTexture(trayCv); trayTex.colorSpace = THREE.SRGBColorSpace;
tray.add(at(box(0.2, 0.004, 0.13, std(0xffffff, { map: trayTex, roughness: 0.25 })), 0, 0.002, 0));
function stainTray(color, wx, wz, amt = 1) {
  // dunyo koordinatasidan lotok tekstura koordinatasiga
  const u = (wx - TRAY.x + 0.1) / 0.2 * 400, v = (wz - TRAY.z + 0.065) / 0.13 * 260;
  const c = new THREE.Color(color), rgb = `${c.r * 255 | 0},${c.g * 255 | 0},${c.b * 255 | 0}`;
  for (let i = 0; i < 3; i++) {
    const x = u + (Math.random() - 0.5) * 40, y = v + (Math.random() - 0.5) * 30, r = (8 + Math.random() * 18) * amt;
    const gr = trayG.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${rgb},0.22)`); gr.addColorStop(0.7, `rgba(${rgb},0.12)`); gr.addColorStop(1, `rgba(${rgb},0)`);
    trayG.fillStyle = gr; trayG.beginPath(); trayG.ellipse(x, y, r * 1.3, r, Math.random() * 3, 0, 7); trayG.fill();
  }
  trayTex.needsUpdate = true;
}
[[0, 0.011, 0.064, 0.2, 0.018, 0.003], [0, 0.011, -0.064, 0.2, 0.018, 0.003], [0.099, 0.011, 0, 0.003, 0.018, 0.13], [-0.099, 0.011, 0, 0.003, 0.018, 0.13]]
  .forEach(([x, y, z, w, h, d]) => tray.add(at(box(w, h, d, std(0x2f6db5, { roughness: 0.3 })), x, y, z)));
[-0.022, 0.022].forEach(x => { const rod = mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.13, 16), M.glass); rod.rotation.x = Math.PI / 2; rod.position.set(x, 0.0235, 0); tray.add(rod); });
tray.position.copy(TRAY);
reg('tray', `Lotok va shisha ko'prikcha`, tray);
const BRIDGE = TRAY.clone().add(V(0, 0.0271, 0));

// Mikroskop
const micro = new THREE.Group();
const mb = (w, h, d, mat, x, y, z) => { const b = box(w, h, d, mat); b.position.set(x, y, z); micro.add(b); return b; };
mb(0.13, 0.024, 0.17, M.cream, 0, 0.012, 0);
const lightPort = cyl(0.011, 0.002, std(0xfff4d0, { emissive: 0xfff0c0, emissiveIntensity: 1.2 }), 0.025); lightPort.position.z = 0.035; micro.add(lightPort);
mb(0.034, 0.24, 0.04, M.cream, 0, 0.13, -0.06);
mb(0.1, 0.008, 0.09, M.black, 0, 0.1, 0.03);
const cond = cyl(0.012, 0.02, M.black, 0.085); cond.position.z = 0.035; micro.add(cond);
[[-1, 0.018], [1, 0.018]].forEach(([s]) => {
  const k = mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.012, 32), M.black); k.rotation.z = Math.PI / 2; k.position.set(s * 0.024, 0.07, -0.055); micro.add(k);
  const k2 = mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.01, 24), M.metal); k2.rotation.z = Math.PI / 2; k2.position.set(s * 0.034, 0.07, -0.055); micro.add(k2);
});
mb(0.05, 0.045, 0.085, M.cream, 0, 0.225, -0.015);
const nose = cyl(0.026, 0.012, M.metal, 0.196); nose.position.z = 0.03; micro.add(nose);
[[-0.013, 0xd23a3a], [0, 0xe0c030], [0.013, 0x2f6fd0]].forEach(([x, col], i) => {
  const ob = cyl(0.0062, 0.03 + i * 0.004, M.metal, 0.175 - i * 0.002); ob.position.set(x, 0.175 - i * 0.002, 0.03); micro.add(ob);
  const rg = cyl(0.0064, 0.003, std(col), 0.18); rg.position.set(x, 0.182, 0.03); micro.add(rg);
});
[-0.016, 0.016].forEach(x => { const e = mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.065, 24), M.black); e.position.set(x, 0.27, 0.02); e.rotation.x = -0.6; micro.add(e); });
micro.position.set(0.56, 0, -0.09); micro.rotation.y = -0.38;
reg('micro', `Mikroskop`, micro);
const STAGE = () => micro.localToWorld(V(0, 0.1048, 0.03));

// Bezak: Petri kosachalari
const petriTex = canvasTex(256, 256, (g) => {
  g.fillStyle = '#d9a43a'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill();
  for (let i = 0; i < 70; i++) { const a = Math.random() * 7, r = Math.random() * 105; g.fillStyle = `rgba(250,232,170,${0.7 + Math.random() * 0.3})`; g.beginPath(); g.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 2 + Math.random() * 5, 0, 7); g.fill(); }
});
const petriDeco = [];
[[-0.52, 0.0, 0.12], [-0.52, 0.012, 0.12]].forEach(([x, y, z], i) => {
  const p = new THREE.Group(); petriDeco.push(p);
  p.add(lathe([[0, 0], [0.045, 0], [0.045, 0.011], [0.0455, 0.011]], M.glass));
  if (i === 0) { const ag = mesh(new THREE.CylinderGeometry(0.043, 0.043, 0.005, 40), std(0xffffff, { map: petriTex, roughness: 0.35 })); ag.position.y = 0.003; p.add(ag); }
  p.position.set(x, y, z); scene.add(p);
});

// ---------------- Holat ----------------
const BURRI_TUBES = [
  { label: `K. pneumoniae`, sp: ['kp'], growth: 0xeeeadc },
  { label: `E. coli`, sp: ['ec'], growth: 0xd8d0b8 },
  { label: `Aralash`, sp: ['kp', 'ec'], growth: 0xe6dfc8 },
];
const PHAGE_TUBES = [], VIDAL_TUBES = [], ASC_T = [];
const LYSO_TUBES = [
  { label: `M. lysodeikticus`, sp: ['ml'], growth: 0xe6d460 },
];
const ZIEHL_TUBES = [
  { label: `Balg'am (sil)`, sp: ['mt', 'nf'], growth: 0xd8d2c0 },
  { label: `Nazorat (flora)`, sp: ['nf'], growth: 0xe4ded0 },
];
const NEISSER_TUBES = [
  { label: `C. diphtheriae`, sp: ['cd'], growth: 0xd9d4c4 },
  { label: `Difteroid`, sp: ['dp'], growth: 0xe8e2cc },
  { label: `Aralash`, sp: ['cd', 'dp'], growth: 0xdfd9c6 },
];
const CAND_TUBES = [
  { label: `Kandida (Saburo)`, sp: ['ca'], growth: 0xf2ead2 },
  { label: `Bemor ajralmasi`, sp: ['ca', 'nf'], growth: 0xeae4cc },
];
const TRAIN_TUBES = [
  { label: `S. aureus`, sp: ['sa'], growth: 0xeab845 },
  { label: `E. coli`, sp: ['ec'], growth: 0xd8d0b8 },
  { label: `Aralash`, sp: ['sa', 'ec'], growth: 0xe2c77a },
];
const CULT_TUBES = {
  culture: [{ label: `S. aureus`, sp: ['sa'], growth: 0xeab845 }, { label: `E. coli`, sp: ['ec'], growth: 0xd8d0b8 }, { label: `Aralash`, sp: ['sa', 'ec'], growth: 0xe2c77a }],
  biochem: [{ label: `E. coli`, sp: ['ec'], growth: 0xd8d0b8 }, { label: `P. aeruginosa`, sp: ['pa'], growth: 0xb8c98a }, { label: `S. aureus`, sp: ['sa'], growth: 0xeab845 }],
  abx: [{ label: `S. aureus`, sp: ['sa'], growth: 0xeab845 }, { label: `E. coli`, sp: ['ec'], growth: 0xd8d0b8 }, { label: `P. aeruginosa`, sp: ['pa'], growth: 0xb8c98a }],
};
const S = {
  lab: 'gram', mode: 'train', time: 0, scale: 1, right: null, left: null, busy: false, lamp: false,
  loop: { temp: 20, sterile: false, culture: null, dirty: false, contam: false },
  plate: newPlate(), pinset: { temp: 20, sterile: false, disk: null }, plateAns: null, noteAns: null, abxAns: null, lysoAns: null, lysoAct: 0, picked: null,
  pip: null, dil: [], phageTiter: 0, phageAns: null,
  vid: null, vidCase: null, vidAns: null,
  asc: null, ascCase: null, ascAns: null,
  slide: null, tubes: [], demo: false, demoSteps: new Set(), f: {}, viol: [], answer: null, finished: false,
};
function newSlide() {
  return { where: 'hand', degreased: false, saline: false, salineUsed: false, liquid: null, smear: null, contam: false, clumped: false,
    wet: 0, temp: 20, passes: 0, fixed: false, overheated: false, washedAway: false, reagent: null, rStart: 0, hist: [], blotted: false, oil: false,
    seed: (Math.random() * 1e9) | 0 };
}

// ---------------- Animatsiya ----------------
const tweens = [];
const ease = k => k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
function tween(dur, fn) { return new Promise(res => tweens.push({ t: 0, dur, fn, res })); }
const wait = s => tween(s, () => {});
async function moveObj(obj, to, q, dur = 0.35) {
  const p0 = obj.position.clone(), q0 = obj.quaternion.clone();
  await tween(dur, k => { const e = ease(k); obj.position.lerpVectors(p0, to, e); if (q) obj.quaternion.slerpQuaternions(q0, q, e); });
}
async function toTip(id, target, q, dur = 0.35) {
  const it = items[id]; q = q || it.obj.quaternion.clone();
  const off = it.tip.clone().multiplyScalar(it.obj.userData.base ?? it.obj.scale.x).applyQuaternion(q);
  await moveObj(it.obj, target.clone().sub(off), q, dur);
}
function tipWorld(id) { const it = items[id]; return it.obj.localToWorld(it.tip.clone()); }

// Zarrachalar: tutun, bug', olov
const puffTex = canvasTex(64, 64, g => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
puffTex.colorSpace = THREE.NoColorSpace;
const parts = [];
function emit(type, pos, n = 8) {
  for (let i = 0; i < n; i++) {
    const fire = type === 'fire';
    if (type === 'bubble') {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
      s.position.copy(pos).add(V(rand(-0.004, 0.004), 0.0008, rand(-0.003, 0.003))); s.scale.setScalar(0.001); scene.add(s);
      parts.push({ s, type, age: 0, life: rand(0.5, 1.1), vel: V(0, rand(0.004, 0.01), 0), s0: rand(0.0012, 0.0026), grow: 0.0012 }); continue;
    }
    const mat = new THREE.SpriteMaterial({ map: puffTex, color: fire ? 0xff8a2a : type === 'steam' ? 0xffffff : 0x7d7d7d, transparent: true, opacity: 0, depthWrite: false, blending: fire ? THREE.AdditiveBlending : THREE.NormalBlending });
    const s = new THREE.Sprite(mat);
    s.position.copy(pos).add(V(rand(-0.006, 0.006), 0, rand(-0.006, 0.006)));
    s.scale.setScalar(0.001);
    scene.add(s);
    parts.push({ s, type, age: -i * (fire ? 0.02 : 0.06), life: fire ? rand(0.5, 0.9) : type === 'steam' ? rand(1, 1.5) : rand(2.2, 3.2),
      vel: V(rand(-0.012, 0.012), fire ? rand(0.12, 0.2) : rand(0.04, 0.07), rand(-0.012, 0.012)), s0: fire ? 0.018 : 0.012, grow: fire ? 0.05 : 0.07 });
  }
}
let flash = 0, shake = 0, puddleK = 1;

// Ovoz effektlari
let actx;
function sfx(kind) {
  try {
    actx = actx || new AudioContext();
    const P = { sizzle: [0.9, 'highpass', 2600, 0.22, 3], fire: [1.3, 'lowpass', 650, 0.7, 1.4], puff: [0.35, 'lowpass', 450, 0.35, 2], drip: [0.05, 'bandpass', 1900, 0.12, 4], glass: [0.07, 'highpass', 4200, 0.08, 5] }[kind];
    const n = Math.floor(actx.sampleRate * P[0]), buf = actx.createBuffer(1, n, actx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, P[4]);
    const src = actx.createBufferSource(); src.buffer = buf;
    const f = actx.createBiquadFilter(); f.type = P[1]; f.frequency.value = P[2];
    const gn = actx.createGain(); gn.gain.value = P[3];
    src.connect(f).connect(gn).connect(actx.destination); src.start();
  } catch (e) { /* ovozsiz davom etadi */ }
}

// ---------------- UI yordamchilar ----------------
function toast(msg, kind = 'info') {
  const el = document.createElement('div'); el.className = `toast ${kind}`; el.textContent = msg;
  $('toasts').appendChild(el);
  setTimeout(() => el.classList.add('out'), kind === 'danger' ? 5200 : 3600);
  setTimeout(() => el.remove(), kind === 'danger' ? 5800 : 4200);
}
function violate(key, msg, safety = false) {
  const first = !S.viol.some(v => v.key === key);
  if (first) S.viol.push({ key, msg, safety });
  if (safety || S.mode === 'train') toast(msg, safety ? 'danger' : 'warn');
}
const name = id => items[id]?.name || id;

// ---------------- Harakatlar ----------------
async function pickUp(id) {
  const it = items[id];
  if (id === 'slide') { if (!S.slide) return; S.slide.where = 'hand'; }
  S.right = id; sfx('glass');
  await moveObj(it.obj, it.obj.position.clone().add(V(0, 0.08, 0)), it.heldQ, 0.22);
}
async function putDown() {
  const id = S.right, it = items[id];
  S.right = null;
  if (id === 'slide') { S.slide.where = 'bench'; await moveObj(it.obj, SLIDE_BENCH.clone().add(V(0, 0.03, 0)), new THREE.Quaternion(), 0.3); await moveObj(it.obj, SLIDE_BENCH, null, 0.15); return; }
  if (id === 'loop' && S.f.loopSterileAfter && !S.loop.dirty) S.f.loopDown = true;
  if (id === 'loop' && S.loop.dirty) violate('dirtyLoop', `Ishlatilgan qovuzloq cho'g'lantirilmasdan qo'yildi — infeksiya xavfi! Qovuzloq ishdan keyin albatta sterillanadi.`, true);
  await moveObj(it.obj, it.home.clone().add(V(0, 0.03, 0)), it.homeQ, 0.3);
  await moveObj(it.obj, it.home, null, 0.15);
  sfx('glass');
}
async function takeSlide() {
  S.slide = newSlide();
  slideG.visible = true; roots.push(slideG);
  slideG.position.copy(boxG.position).add(V(0, 0.015, 0));
  slideG.quaternion.identity();
  S.right = 'slide'; sfx('glass');
  await moveObj(slideG, slideG.position.clone().add(V(0, 0.09, 0.03)), null, 0.3);
}
async function placeSlide(where) {
  const sl = S.slide;
  const pos = where === 'bridge' ? BRIDGE : STAGE();
  const q = where === 'bridge' ? new THREE.Quaternion() : micro.quaternion.clone();
  S.right = null;
  await moveObj(slideG, pos.clone().add(V(0, 0.03, 0)), q, 0.35);
  await moveObj(slideG, pos, null, 0.15);
  sl.where = where; sfx('glass');
  if (where === 'bridge') S.f.onBridge = true;
}
async function lampOn() {
  await moveObj(cap, CAP_OFF.clone().add(V(0, 0.05, 0)), null, 0.25);
  await moveObj(cap, CAP_OFF, null, 0.15);
  S.lamp = true; S.f.lit = true; flame.visible = true; sfx('puff');
}
async function lampOff() {
  await moveObj(cap, CAP_ON.clone().add(V(0, 0.04, 0)), null, 0.25);
  await moveObj(cap, CAP_ON, null, 0.15);
  S.lamp = false; flame.visible = false; emit('smoke', FLAME(), 3);
  if (S.f.cultureTaken || S.slide) S.f.capOff = true;
}
async function flameLoop() {
  const it = items.loop, F = FLAME();
  await toTip('loop', F.clone().add(V(0, 0.008, 0)), it.heldQ, 0.35);
  if (S.loop.culture) { emit('smoke', F.clone().add(V(0, 0.02, 0)), 5); sfx('sizzle'); }
  await tween(1.0, k => { S.loop.temp = Math.max(S.loop.temp, 20 + 900 * k); it.obj.position.x += Math.sin(k * 30) * 0.0004; });
  if (S.loop.dirty) { if (S.f.smear || S.f.inoculated) S.f.loopSterileAfter = true; if (S.plate.streaks.length) S.plate.flamedSince = true; }
  else if (!S.f.cultureTaken) S.f.loopSterile1 = true;
  if (S.loop.culture && !S.f.smear) toast(`Kultura alangada kuyib ketdi — qaytadan oling.`, 'warn');
  S.loop.sterile = true; S.loop.culture = null; S.loop.dirty = false; S.loop.contam = false;
}
async function takeTube(i) {
  const t = items['tube' + i];
  S.left = i; t.obj.userData.plug.visible = false; sfx('glass');
  await moveObj(t.obj, t.obj.position.clone().add(V(0, 0.1, 0)), null, 0.25);
  await moveObj(t.obj, LEFT_POS, LEFT_Q, 0.4);
}
async function flameTube() {
  const i = S.left, t = items['tube' + i].obj, tb = S.tubes[i];
  const F = FLAME(), mouth = V(0, 0.122, 0).applyQuaternion(LEFT_Q);
  for (let p = 0; p < 2; p++) {
    await moveObj(t, F.clone().add(V(-0.025, -0.004, 0)).sub(mouth), null, 0.25);
    await moveObj(t, F.clone().add(V(0.012, 0.004, 0)).sub(mouth), null, 0.3);
  }
  await moveObj(t, LEFT_POS, null, 0.3);
  if (!tb.taken) { tb.flamedOpen = true; S.f.tubeFlameOpen = true; } else { tb.flamedClose = true; S.f.tubeFlameClose = true; }
}
async function takeCulture() {
  const i = S.left, t = items['tube' + i].obj, tb = S.tubes[i];
  const insQ = Q(0, 0, -2.27);
  const mouth = t.localToWorld(V(0, 0.135, 0)), deep = t.localToWorld(V(0, 0.046, 0)), wallP = t.localToWorld(V(0.004, 0.09, 0));
  await toTip('loop', mouth, insQ, 0.4);
  await toTip('loop', wallP, insQ, 0.3);
  // probirka devorida sovutish (qo'llanma, 5-qadam); hali cho'g'dek qizil bo'lsa — sovushga ulgurmaydi
  const glowing = S.loop.temp > 500;
  if (!glowing) S.loop.temp = Math.min(S.loop.temp, 45);
  await wait(0.15);
  await toTip('loop', deep, insQ, 0.35);
  if (glowing) {
    emit('smoke', mouth.clone(), 9); sfx('sizzle');
    violate('hotLoop', `Qovuzloq sovutilmadi — kultura vishillab kuydi! Qovuzloqni avval probirka devoriga tegizib soviting.`);
  }
  S.loop.temp = Math.min(S.loop.temp, 40);
  if (!S.loop.sterile) { S.loop.contam = true; violate('loopContam', `Qovuzloq oldindan cho'g'lantirilmadi — preparatga begona mikroblar tushadi.`); }
  if (!tb.flamedOpen) { S.loop.contam = true; violate('tubeMouth', `Probirka og'zi alangadan o'tkazilmadi — kultura ifloslanishi mumkin.`); }
  await tween(0.5, k => { t; items.loop.obj.position.y += Math.sin(k * 25) * 0.0003; });
  S.loop.culture = tb.sp.slice(); S.loop.sterile = false; S.loop.dirty = true;
  tb.taken = true; S.f.cultureTaken = true;
  await toTip('loop', mouth.clone().add(V(0.03, 0.04, 0)), insQ, 0.4);
  await moveObj(items.loop.obj, items.loop.obj.position.clone(), items.loop.heldQ, 0.25);
}
async function returnTube() {
  const i = S.left, it = items['tube' + i], tb = S.tubes[i];
  if (tb.taken && !tb.flamedClose) violate('tubeClose', `Probirka og'zi yopishdan oldin alangadan o'tkazilmadi.`);
  await moveObj(it.obj, it.home.clone().add(V(0, 0.1, 0)), it.homeQ, 0.4);
  it.obj.userData.plug.visible = true;
  await moveObj(it.obj, it.home, null, 0.25);
  S.left = null; sfx('glass');
  if (tb.taken) S.f.tubeReturned = true;
  tb.flamedOpen = tb.flamedClose = tb.taken = false;
}
function slideTop() { return slideG.localToWorld(V(0.008, 0.0008, 0)); }
let bubbleUntil = 0;
async function loopBiochem() {
  const sl = S.slide, it = items.loop;
  if (!S.loop.culture) { toast(`Qovuzloqda kultura yo'q.`, 'warn'); return; }
  const sp = S.loop.culture[0];
  sl.disks = sl.disks || [];
  const free = sl.disks.findIndex(d => !d.sp);
  let target;
  if (sl.h2o2 && !sl.catSp) target = slideTop();
  else if (free >= 0) target = slideG.localToWorld(oxDisks[free].position.clone());
  else { toast(`Kulturani qo'yadigan joy yo'q: H₂O₂ tomchisi yoki bo'sh disk kerak.`, 'warn'); return; }
  await toTip('loop', target.clone().add(V(0, 0.012, 0)), it.heldQ, 0.3);
  await toTip('loop', target, it.heldQ, 0.18);
  if (sl.h2o2 && !sl.catSp) {
    const hot = S.loop.temp > 100;
    if (hot) { emit('steam', target, 4); sfx('sizzle'); violate('hotH2O2', `Qizigan qovuzloq H₂O₂ ga tegdi — qaynab pufakcha chiqdi (yolg'on musbat). Qovuzloqni avval soviting.`); }
    await tween(0.8, k => { const a = k * 20, p = target.clone().add(V(Math.cos(a) * 0.003, 0, Math.sin(a) * 0.003)); it.obj.position.copy(p.sub(it.tip.clone().applyQuaternion(it.obj.quaternion))); });
    sl.catSp = sp; S.f.catalase = true;
    if (COLONY[sp]?.cat || hot) bubbleUntil = performance.now() + 7000;
  } else {
    await tween(0.6, k => { it.obj.position.y += Math.sin(k * 30) * 0.0002; });
    sl.disks[free].sp = sp; sl.disks[free].t = S.time;
  }
  S.loop.culture = null; S.loop.dirty = true; S.loop.sterile = false; S.f.inoculated = true;
  await toTip('loop', target.clone().add(V(0, 0.04, 0)), it.heldQ, 0.25);
}
async function loopOnSlide() {
  if (S.lab === 'biochem') return loopBiochem();
  const sl = S.slide, it = items.loop, top = slideTop();
  await toTip('loop', top.clone().add(V(0, 0.012, 0)), it.heldQ, 0.3);
  await toTip('loop', top, it.heldQ, 0.18);
  if (!S.loop.culture) { await toTip('loop', top.clone().add(V(0, 0.03, 0)), it.heldQ, 0.2); toast(`Qovuzloqda kultura yo'q.`, 'warn'); return; }
  if (S.loop.temp > 200 && sl.liquid) { emit('steam', top, 5); sfx('sizzle'); }
  await tween(1.1, k => {
    const a = k * Math.PI * 7, r = 0.0045 * Math.min(1, k * 1.4);
    const p = top.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r));
    it.obj.position.copy(p.sub(it.tip.clone().applyQuaternion(it.obj.quaternion)));
  });
  sl.smear = new Set([...(sl.smear || []), ...S.loop.culture]);
  if (S.loop.contam) { sl.contam = true; sl.smear.add('bs'); }
  if (!sl.degreased) { sl.clumped = true; violate('noDegrease', `Oynacha yog'sizlantirilmagan — surtma bir joyga to'planib qoladi.`); }
  if (S.lab === 'burri') {
    if (sl.liquid === 'ink') sl.inkMixed = true;
    else violate('noInk', `Burri usulida kultura oynacha chetidagi tush tomchisiga aralashtiriladi.`);
  } else if (S.lab === 'ziehl') {
    // balg'am suyuq material — fiziologik eritma kerak emas
  } else if (sl.liquid === 'nacl') sl.salineUsed = true;
  else { sl.clumped = true; violate('noSaline', `Zich muhitdagi kultura uchun oynachaga avval 1–2 tomchi fiziologik eritma tomiziladi.`); }
  sl.liquid = null; sl.wet = 1; S.f.smear = true;
  await toTip('loop', top.clone().add(V(0, 0.04, 0)), it.heldQ, 0.25);
}
async function flameSlide() {
  const sl = S.slide, F = FLAME(), q = new THREE.Quaternion();
  await moveObj(slideG, F.clone().add(V(-0.06, 0.004, 0)), q, 0.3);
  await moveObj(slideG, F.clone().add(V(0.05, 0.004, 0)), null, 0.45);
  sl.temp += 32;
  if (sl.reagent) {
    emit('smoke', slideTop(), 8); sfx('sizzle');
    violate('boilStain', `Bo'yoq qaynab, tutun chiqdi — bo'yoqli oynachani qizdirish mumkin emas.`);
    if (sl.smear) sl.overheated = true;
  } else if (!sl.smear) {
    if (sl.liquid) { emit('steam', slideTop(), 4); sl.liquid = null; sl.saline = false; }
    else { sl.degreased = true; S.f.degrease = true; }
  } else if (sl.liquid === 'water' || sl.wet > 0) {
    emit('steam', slideTop(), 3);
    if (sl.liquid === 'water') sl.liquid = null;
    sl.wet = Math.max(0, sl.wet - 0.5);
    if (sl.wet > 0 && S.mode === 'train') toast(`Surtma hali nam — quriguncha kuting yoki yana ehtiyotlab quriting.`);
  } else {
    sl.passes++;
    if (sl.passes >= 3 && !sl.fixed) { sl.fixed = true; if (S.mode === 'train') toast(`Surtma fiksatsiya qilindi.`, 'ok'); }
  }
  if (sl.smear && sl.temp > 160 && !sl.overheated) {
    sl.overheated = true; emit('smoke', slideTop(), 10); sfx('sizzle');
    violate('overheat', `Surtma kuyib ketdi — oynacha juda tez-tez qizdirildi.`);
  }
}
async function drop(from, to, color, size = 0.0016) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(size, 10, 8), std(color, { roughness: 0.05, transparent: true, opacity: 0.85 }));
  m.position.copy(from); scene.add(m);
  await tween(0.22, k => m.position.lerpVectors(from, to, k * k));
  scene.remove(m); m.geometry.dispose(); m.material.dispose(); sfx('drip');
}
function endReagent() {
  const sl = S.slide;
  if (sl.reagent) { sl.hist.push({ r: sl.reagent, dur: S.time - sl.rStart }); sl.reagent = null; }
}
async function bottleOnSlide(id) {
  const r = id.slice(2), sl = S.slide, it = items[id], top = slideTop();
  const q = Q(2.6, 0, 0);
  await toTip(id, top.clone().add(V(0, 0.035, 0)), q, 0.4);
  const n = r === 'oil' || r === 'nacl' || r === 'ink' || r === 'h2o2' ? 1 : 3;
  for (let i = 0; i < n; i++) await drop(tipWorld(id), top, REAGENTS[r].color);
  if (r === 'nacl') {
    if (sl.reagent) endReagent();
    if (!sl.smear) { sl.liquid = 'nacl'; sl.saline = true; puddleK = 0.25; } else toast(`Surtma allaqachon tayyor — eritma kerak emas.`, 'warn');
  } else if (r === 'h2o2') {
    sl.liquid = 'h2o2'; sl.h2o2 = true; puddleK = 0.25;
  } else if (r === 'ink') {
    if (!sl.smear) { sl.liquid = 'ink'; sl.ink = true; puddleK = 0.25; } else toast(`Surtma allaqachon tayyor — tush kerak emas.`, 'warn');
  } else if (r === 'oil') {
    sl.oil = true;
    if (sl.reagent || sl.liquid) violate('oilWet', `Immersion yog'i faqat quruq preparatga tomiziladi.`);
  } else {
    endReagent();
    if (sl.liquid === 'water' || sl.liquid === 'nacl') sl.liquid = null;
    sl.reagent = r; sl.rStart = S.time; puddleK = 0.25;
    runoff(r, 2);
    if (sl.where === 'bench' || sl.where === 'hand') violate('bench', `Bo'yash lotok ustidagi shisha ko'prikchada bajariladi — bo'yoq stolga oqdi.`);
    if (sl.smear && !sl.fixed && r === 'alc') sl.washedAway = true;
    if (sl.smear && !sl.fixed) violate('unfixed', `Surtma fiksatsiya qilinmagan — bakteriyalar oynachaga qotmagan!`);
    if (sl.smear && sl.wet > 0.05) violate('wetstain', `Surtma qurimasdan bo'yaldi.`);
    if (r === 'alc' && S.lamp && LAMP_POS.distanceTo(slideTop()) < 0.12) await fireSpirit(true);
  }
  await toTip(id, top.clone().add(V(0, 0.09, 0)), it.heldQ, 0.3);
}
async function spreadSmear() {
  const sl = S.slide, top = slideTop(), q = Q(0, 0, 0.6);
  if (!sl.smear) { toast(`Avval kulturani tush tomchisiga aralashtiring.`, 'warn'); return; }
  if (sl.spread) { toast(`Surtma allaqachon yoyilgan.`); return; }
  await toTip('spreader', top.clone().add(V(-0.022, 0.012, 0)), q, 0.35);
  await toTip('spreader', top.clone().add(V(-0.022, 0.0012, 0)), q, 0.2);
  await wait(0.25);
  if (sl.wet <= 0) {
    violate('drySpread', `Tomchi qurib qolgan — yupqa surtma chiqmadi. Yoyish tomchi nam paytida bajariladi.`);
  } else {
    await toTip('spreader', top.clone().add(V(0.028, 0.0012, 0)), q, 0.9);
    sl.spread = true; S.f.spread = true; sl.wet = Math.min(sl.wet, 0.5); sfx('glass');
  }
  await toTip('spreader', top.clone().add(V(0.03, 0.04, 0)), items.spreader.heldQ, 0.3);
}
// Oynachadan ortiqcha suyuqlik chetidan oqib tushadi
function runoff(r, n) {
  const sl = S.slide; if (!sl || sl.where !== 'bridge') return;
  const col = (REAGENTS[r] || REAGENTS.water).color;
  for (let i = 0; i < n; i++) {
    const edge = slideG.localToWorld(V(rand(-0.03, 0.036), 0, (Math.random() < 0.5 ? -1 : 1) * 0.0135));
    const floor = V(edge.x + rand(-0.004, 0.004), TRAY.y + 0.0045, edge.z + Math.sign(edge.z - BRIDGE.z) * rand(0.002, 0.01));
    setTimeout(() => drop(edge, floor, col, 0.0011).then(() => stainTray(col, floor.x, floor.z, r === 'water' ? 0.5 : 1)), i * 90 + Math.random() * 60);
  }
}
// ---------- Petri kosachasi, pinset, termostat ----------
let plateDirty = true;
async function setLid(open) {
  const P = S.plate;
  if (open && P.lid === 'closed') { P.lid = 'open'; P.openT = S.time; sfx('glass'); await moveObj(plateLid, V(-0.032, 0.03, 0), Q(0, 0, 0.6), 0.3); }
  else if (!open && P.lid === 'open') { P.airMin += (S.time - P.openT) / 60; P.lid = 'closed'; await moveObj(plateLid, V(0, 0, 0), new THREE.Quaternion(), 0.3); sfx('glass'); }
}
function platePt(x, z) { return plateG.localToWorld(V(x, 0.0068, z)); }
async function streakPlate() {
  const P = S.plate, it = items.loop, i = P.streaks.length;
  await setLid(true);
  const ac = [-Math.PI / 2, Math.PI / 6, Math.PI * 5 / 6][i % 3], q = Q(0, 0, -0.9);
  const pt = u => { const f = u * 9, j = Math.min(8, Math.floor(f)), t = f - j, a = ac + ((j + t) / 9 - 0.5) * 1.5, r0 = j % 2 ? 0.039 : 0.016, r1 = j % 2 ? 0.016 : 0.039, rr = (r0 + (r1 - r0) * t) * 0.95; return platePt(Math.cos(a) * rr, Math.sin(a) * rr); };
  await toTip('loop', pt(0).add(V(0, 0.012, 0)), q, 0.3);
  if (S.loop.temp > 100) { emit('steam', pt(0), 4); sfx('sizzle'); violate('hotAgar', `Qizigan qovuzloq agarga tegib vishilladi — bakteriyalar nobud bo'ladi. Avval soviting.`); }
  await tween(1.4, k => { const p = pt(k); items.loop.obj.position.copy(p.sub(it.tip.clone().multiplyScalar(it.obj.userData.base ?? 1).applyQuaternion(q))); });
  if (i === 0) { P.sp = (S.loop.culture || []).slice(); P.loopContam = S.loop.contam; if (!S.loop.culture) toast(`Qovuzloqda kultura yo'q edi.`, 'warn'); }
  const prev = P.streaks[i - 1], flamed = i > 0 && !!P.flamedSince;
  P.streaks.push({ dens: i === 0 ? (S.loop.culture ? 1 : 0) : flamed ? prev.dens * 0.12 + 0.004 : prev.dens * 0.55, flamed });
  P.flamedSince = false; plateDirty = true;
  S.loop.culture = null; S.loop.dirty = true; S.loop.sterile = false; S.f.inoculated = true;
  await toTip('loop', pt(1).add(V(0, 0.04, 0)), it.heldQ, 0.25);
}
async function lawnPlate() {
  const P = S.plate, it = items.loop, q = Q(0, 0, -0.9);
  if (!S.loop.culture) { toast(`Qovuzloqda kultura yo'q.`, 'warn'); return; }
  await setLid(true);
  await tween(2.2, k => { const a = k * 6.283 * 4, rr = 0.038 * (1 - k * 0.9); const p = platePt(Math.cos(a) * rr, Math.sin(a) * rr); items.loop.obj.position.copy(p.sub(it.tip.clone().applyQuaternion(q))); items.loop.obj.quaternion.copy(q); });
  if (S.loop.temp > 100) violate('hotAgar', `Qizigan qovuzloq agarga tegdi — bakteriyalar nobud bo'ladi.`);
  P.lawn = S.loop.culture[0]; P.sp = S.loop.culture.slice(); P.lawnT = S.time; P.loopContam = S.loop.contam; plateDirty = true;
  S.loop.culture = null; S.loop.dirty = true; S.loop.sterile = false; S.f.inoculated = true;
  await toTip('loop', platePt(0, 0).add(V(0, 0.05, 0)), it.heldQ, 0.25);
}
async function flamePinset() {
  await toTip('pinset', FLAME().add(V(0, 0.006, 0)), items.pinset.heldQ, 0.35);
  await tween(0.9, k => { S.pinset.temp = Math.max(S.pinset.temp, 20 + 600 * k); items.pinset.obj.position.x += Math.sin(k * 30) * 0.0004; });
  S.pinset.sterile = true;
}
async function takeDisk(kind, from) {
  const top = from.localToWorld(V(0, kind === 'hexa' ? 0.02 : 0.07, 0));
  await toTip('pinset', top.clone().add(V(0, 0.02, 0)), items.pinset.heldQ, 0.3);
  await toTip('pinset', top, items.pinset.heldQ, 0.2);
  if (S.pinset.temp > 200) { emit('smoke', top, 4); sfx('sizzle'); violate('hotPinset', `Qizigan pinset diskni kuydirdi — pinsetni bir oz sovuting.`); }
  S.pinset.disk = kind; pinDisk.visible = true; pinDisk.material.color.setHex(kind === 'hexa' ? 0xc9b6e6 : 0xfbfbf6);
  pinDisk.scale.setScalar(kind === 'hexa' ? 3 : kind === 'paper' ? 1.5 : 1);
  await toTip('pinset', top.clone().add(V(0, 0.05, 0)), items.pinset.heldQ, 0.25);
}
async function placeHexa() {
  const P = S.plate; await setLid(true);
  const c = platePt(0, 0);
  await toTip('pinset', c.clone().add(V(0, 0.015, 0)), items.pinset.heldQ, 0.3);
  await toTip('pinset', c.clone().add(V(0, 0.001, 0)), items.pinset.heldQ, 0.2);
  await wait(0.35);
  P.disks = true; P.diskT = S.time; P.pinsetContam = !S.pinset.sterile; plateDirty = true;
  S.pinset.disk = null; pinDisk.visible = false; S.pinset.sterile = false;
  await toTip('pinset', c.clone().add(V(0, 0.05, 0)), items.pinset.heldQ, 0.25);
}
async function placeOxDisk() {
  const sl = S.slide; sl.disks = sl.disks || [];
  const n = sl.disks.length, target = slideG.localToWorld(oxDisks[n].position.clone());
  await toTip('pinset', target.clone().add(V(0, 0.01, 0)), items.pinset.heldQ, 0.3);
  await toTip('pinset', target, items.pinset.heldQ, 0.15);
  sl.disks.push({ sp: null, t: 0 }); oxDisks[n].visible = true;
  S.pinset.disk = null; pinDisk.visible = false;
  await toTip('pinset', target.clone().add(V(0, 0.04, 0)), items.pinset.heldQ, 0.25);
}
async function soakSaliva() {
  const top = salG.localToWorld(V(0, 0.065, 0));
  await toTip('pinset', top.clone().add(V(0, 0.03, 0)), items.pinset.heldQ, 0.35);
  await toTip('pinset', salG.localToWorld(V(0, 0.03, 0)), items.pinset.heldQ, 0.35);
  await wait(0.5);
  S.pinset.disk = 'saliva'; pinDisk.material.color.setHex(0xf0efe0);
  await toTip('pinset', top.clone().add(V(0, 0.05, 0)), items.pinset.heldQ, 0.3);
}
async function placeLysoDisk() {
  const P = S.plate; await setLid(true);
  const c = platePt(0, 0);
  await toTip('pinset', c.clone().add(V(0, 0.015, 0)), items.pinset.heldQ, 0.3);
  await toTip('pinset', c.clone().add(V(0, 0.001, 0)), items.pinset.heldQ, 0.2);
  await wait(0.35);
  P.lysoDisk = { kind: S.pinset.disk === 'saliva' ? 'saliva' : 'dry', act: S.lysoAct, t: S.time, dry: S.pinset.disk !== 'saliva' ? true : false };
  P.pinsetContam = P.pinsetContam || !S.pinset.sterile;
  plateDirty = true;
  S.pinset.disk = null; pinDisk.visible = false; S.pinset.sterile = false;
  await toTip('pinset', c.clone().add(V(0, 0.05, 0)), items.pinset.heldQ, 0.25);
}
// ---------- 9-ish harakatlari ----------
function pipSet(c) { S.pip.content = c; pipLiq.visible = !!c; }
async function takePipette() {
  if (S.right === 'pipette') { items.pipette.obj.visible = false; S.right = null; }
  const home = items.pipette.home;
  pipG.visible = true; pipG.position.copy(home); pipG.quaternion.copy(items.pipette.homeQ);
  S.pip = { sterile: true, content: null };
  pipLiq.visible = false;
  await pickUp('pipette');
  S.f.pipTaken = true;
}
async function pipDraw(id, kind, d) {
  const obj = items[id].obj, top = obj.localToWorld(V(0, 0.05, 0));
  if (!S.pip.sterile) violate('pipReuse', `Ishlatilgan pipetka bilan boshqa probirkadan material olindi — qoldiq fag keyingi suyultirishga o'tadi.`);
  await toTip('pipette', top.clone().add(V(0, 0.03, 0)), items.pipette.heldQ, 0.35);
  await toTip('pipette', obj.localToWorld(V(0, 0.02, 0)), items.pipette.heldQ, 0.3);
  await wait(0.4);
  pipSet({ kind, d });
  S.pip.sterile = false; S.pip.usedKind = kind;
  await toTip('pipette', top.clone().add(V(0, 0.05, 0)), items.pipette.heldQ, 0.3);
}
async function pipInto(i) {
  const t = dilTubes[i], top = t.g.localToWorld(V(0, 0.05, 0));
  await toTip('pipette', top.clone().add(V(0, 0.03, 0)), items.pipette.heldQ, 0.35);
  await toTip('pipette', t.g.localToWorld(V(0, 0.03, 0)), items.pipette.heldQ, 0.3);
  await wait(0.35);
  const src = S.pip.content;
  S.dil[i] = { filled: true, d: i + 1, from: src.kind === 'phage' ? 0 : src.d };
  t.liq.material.color.lerp(new THREE.Color(0xcddfe8), 0.5);
  pipSet(null);
  // aralashtirish
  await tween(0.7, k => { t.g.rotation.z = Math.sin(k * 26) * 0.14; });
  t.g.rotation.z = 0;
  await toTip('pipette', top.clone().add(V(0, 0.05, 0)), items.pipette.heldQ, 0.3);
}
async function pipIntoSoft() {
  const top = softG.localToWorld(V(0, 0.05, 0));
  await toTip('pipette', top.clone().add(V(0, 0.03, 0)), items.pipette.heldQ, 0.35);
  await toTip('pipette', softG.localToWorld(V(0, 0.03, 0)), items.pipette.heldQ, 0.3);
  await wait(0.35);
  const c = S.pip.content;
  S.soft = S.soft || {};
  if (c.kind === 'ecoli') S.soft.ecoli = true;
  else { S.soft.d = c.d; S.soft.phage = true; }
  pipSet(null);
  await tween(0.8, k => { softG.rotation.z = Math.sin(k * 24) * 0.2; });
  softG.rotation.z = 0;
  await toTip('pipette', top.clone().add(V(0, 0.05, 0)), items.pipette.heldQ, 0.3);
}
async function pourOverlay() {
  const P = S.plate; await setLid(true);
  const c = platePt(0, 0);
  await toTip('soft', c.clone().add(V(0.01, 0.06, 0.01)), Q(0, 0, 2.3), 0.5);
  await wait(0.5);
  P.overlay = { d: S.soft.d, ecoli: !!S.soft.ecoli, titer: S.phageTiter, spread: false, contam: S.viol.some(v => v.key === 'pipReuse') };
  plateDirty = true;
  await toTip('soft', c.clone().add(V(0, 0.08, 0.04)), items.soft.heldQ, 0.4);
  await putDown();
  // kosachani sekin aylantirib yoyish
  await tween(1.4, k => { plateG.rotation.y = Math.sin(k * 12) * 0.25; });
  plateG.rotation.y = 0;
  P.overlay.spread = true;
  await setLid(false);
}
// ---------- 12-ish harakatlari ----------
function vidRow(ri) { return (S.vid.rows[ri] = S.vid.rows[ri] || { salin: false, diluted: false, ag: null, filled: 0 }); }
async function vidSaline(ri) {
  const r = vidRow(ri), t = vidTubes[ri];
  const b = items.b_nacl.obj;
  for (let i = 0; i < VID_N; i++) {
    await toTip('b_nacl', t[i].g.getWorldPosition(V(0, 0, 0)).add(V(0, 0.09, 0)), Q(0, 0, 0.5), i ? 0.22 : 0.4);
    await wait(i ? 0.12 : 0.3);
    t[i].liq.visible = true;
    t[i].liq.scale.y = i === 0 ? 1.25 : 1;
    r.filled = i + 1;
  }
  r.salin = true;
  await toTip('b_nacl', items.b_nacl.home.clone().add(V(0, 0.1, 0)), items.b_nacl.heldQ, 0.3);
}
async function vidDilute(ri) {
  const r = vidRow(ri), t = vidTubes[ri];
  if (S.pip.usedRow != null && S.pip.usedRow !== ri) violate('pipReuse', `Bitta pipetka bilan ikkinchi qatorga o'tildi — zardob va antigen aralashib ketadi.`);
  S.pip.usedRow = ri;
  // 0,1 ml zardob 1-probirkaga (1:50)
  await toTip('pipette', t[0].g.getWorldPosition(V(0, 0, 0)).add(V(0, 0.06, 0)), items.pipette.heldQ, 0.4);
  await wait(0.3);
  S.pip.sterile = false;
  pipSet(null);
  // ketma-ket 1 ml: 1→2→3→4→5
  for (let i = 1; i < VID_N - 1; i++) {
    await toTip('pipette', t[i - 1].g.getWorldPosition(V(0, 0, 0)).add(V(0, 0.05, 0)), items.pipette.heldQ, 0.22);
    await wait(0.12);
    await toTip('pipette', t[i].g.getWorldPosition(V(0, 0, 0)).add(V(0, 0.05, 0)), items.pipette.heldQ, 0.22);
    await wait(0.12);
    t[i].liq.material.color.lerp(new THREE.Color(0xe4ecd8), 0.25);
  }
  // 5-probirkadan 1 ml dez. eritmaga; 6-chisi — nazorat
  await toTip('pipette', t[VID_N - 2].g.getWorldPosition(V(0, 0, 0)).add(V(0, 0.05, 0)), items.pipette.heldQ, 0.22);
  await wait(0.2);
  await toTip('pipette', VID_POS.clone().add(V(0, 0.16, 0.12)), items.pipette.heldQ, 0.3);
  await wait(0.2);
  r.diluted = true;
  r.titer = VID_DIL[VID_N - 2];
}
async function vidAg(ri, id) {
  const r = vidRow(ri), t = vidTubes[ri], want = VID_ROWS[ri].ag;
  if (id !== want) violate('wrongAg', `${items[id].name} ${ri + 1}-qatorga tomizildi — bu qator uchun ${items[want].name} kerak edi.`);
  for (let i = 0; i < VID_N; i++) {
    await toTip(id, t[i].g.getWorldPosition(V(0, 0, 0)).add(V(0, 0.085, 0)), Q(0, 0, 0.5), i ? 0.2 : 0.4);
    await wait(0.1);
    t[i].liq.visible = true;
    t[i].liq.material.color.lerp(new THREE.Color(0xdfe6ce), 0.3);
  }
  r.ag = id;
  await toTip(id, items[id].home.clone().add(V(0, 0.1, 0)), items[id].heldQ, 0.3);
  await putDown();
}
async function vidToInc() {
  S.vid.where = 'thermo';
  const to = items.incub.home.clone().add(V(0, 0.09, 0.02));
  await tween(0.9, k => { vrack.position.lerpVectors(VID_POS, to, ease(k)); });
  [0, 1, 2].forEach(i => { items['vrow' + i].obj.visible = false; });
  sfx('glass');
}
async function vidOut() {
  S.vid.where = 'bench';
  const from = vrack.position.clone();
  await tween(0.9, k => { vrack.position.lerpVectors(from, VID_POS, ease(k)); });
  [0, 1, 2].forEach(i => { items['vrow' + i].obj.visible = true; });
}
// ---------- 13-ish harakatlari ----------
function ascT(i) { return (S.asc.tubes[i] = S.asc.tubes[i] || { base: null, layered: false, mixed: false, tilted: false, upright: false, layerT: 0 }); }
async function ascFill(i, kind) {
  const t = ascT(i), o = ascTubes[i];
  await toTip('pipette', o.g.getWorldPosition(V(0, 0, 0)).add(V(0, 0.055, 0)), items.pipette.heldQ, 0.4);
  await wait(0.35);
  t.base = kind;
  o.base.material.color.setHex(kind === 'serum' ? 0xe2d6aa : 0xdfeaf2);
  o.base.visible = true;
  pipSet(null);
  await toTip('pipette', o.g.getWorldPosition(V(0, 0, 0)).add(V(0, 0.09, 0)), items.pipette.heldQ, 0.3);
}
async function ascTilt(i) {
  const t = ascT(i), o = ascTubes[i];
  await tween(0.7, k => { o.g.rotation.z = ease(k) * 0.78; });
  t.tilted = true; t.upright = false;
}
async function ascUpright(i) {
  const t = ascT(i), o = ascTubes[i], r0 = o.g.rotation.z;
  await tween(1.1, k => { o.g.rotation.z = r0 * (1 - ease(k)); });
  o.g.rotation.z = 0; t.tilted = false; t.upright = true;
}
async function ascLayer(i) {
  const t = ascT(i), o = ascTubes[i];
  if (!S.pip.sterile && S.pip.usedKind && S.pip.usedKind !== 'ext')
    violate('pipReuse', `Zardob olingan pipetka bilan antigen olindi — reagentlar aralashib ketadi.`);
  await toTip('pipette', o.g.localToWorld(V(0, 0.07, 0)), Q(0, 0, 0.78), 0.4);
  if (t.tilted) {
    // devor bo'ylab asta: ingichka oqim, qavat buzilmaydi
    await toTip('pipette', o.g.localToWorld(V(0.0035, 0.03, 0)), Q(0, 0, 0.78), 0.5);
    await tween(1.6, k => { o.top.scale.y = Math.max(0.02, k); o.top.visible = true; });
    o.top.scale.y = 1;
    t.layered = true; t.mixed = false;
  } else {
    await toTip('pipette', o.g.localToWorld(V(0, 0.05, 0)), Q(0, 0, 0.3), 0.3);
    await wait(0.3);
    o.top.visible = true; o.top.scale.y = 1;
    o.base.material.color.lerp(new THREE.Color(0xd6d2ba), 0.6);
    t.layered = true; t.mixed = true;
    violate('noLayer', `Probirka qiyalatilmagan — termoekstrakt zardob bilan aralashib ketdi, chegara yo'qoldi.`);
  }
  t.layerT = S.time;
  S.pip.usedKind = 'ext';
  pipSet(null);
  await toTip('pipette', o.g.getWorldPosition(V(0, 0, 0)).add(V(0, 0.1, 0)), items.pipette.heldQ, 0.3);
}
async function plateToInc() {
  const P = S.plate; S.right = null;
  const slot = INC_SLOT(), q = incG.quaternion.clone().multiply(Q(Math.PI, 0, 0));
  await moveObj(plateG, slot.clone().add(V(0, 0.05, 0.12)), q, 0.45);
  await moveObj(plateG, slot.clone().add(V(0, 0.014, 0)), null, 0.4);
  P.where = 'thermo'; P.inverted = true; sfx('glass');
}
async function plateFromInc() {
  const P = S.plate;
  await moveObj(plateG, INC_SLOT().add(V(0, 0.05, 0.12)), null, 0.4);
  await moveObj(plateG, PLATE_HOME.clone().add(V(0, 0.04, 0)), new THREE.Quaternion(), 0.45);
  await moveObj(plateG, PLATE_HOME, null, 0.2);
  P.where = 'bench'; sfx('glass');
}
async function incubate(h) {
  const P = S.plate;
  $('incModal').classList.add('hidden');
  S.busy = true;
  incDisp.material.color.setHex(0xffd0a0);
  const t0 = S.time;
  await tween(1.6, k => { S.time = t0 + h * 3600 * k; incDisp.material.color.setHSL(0.08, 1, 0.6 + 0.3 * Math.sin(k * 20)); });
  if (S.lab === 'vidal') {
    S.vid.incubH += h;
    incDisp.material.color.setHex(0xffffff);
    S.busy = false; refreshUI();
    toast(`${h} soat 37°C da inkubatsiya qilindi.`, 'ok');
    return;
  }
  P.incubH += h; grow(P); plateDirty = true;
  incDisp.material.color.setHex(0xffffff);
  S.busy = false; refreshUI();
  toast(`${h} soat 37°C da inkubatsiya qilindi.`, 'ok');
}
async function streakSlant() {
  const top = slantG.localToWorld(V(0, 0.055, 0)), it = items.loop;
  await toTip('loop', top.clone().add(V(0, 0.09, 0)), it.heldQ, 0.3);
  await toTip('loop', top, Q(0, 0, -1.4), 0.4);
  await tween(0.9, k => { it.obj.position.y += Math.sin(k * 30) * 0.0005; });
  S.f.slant = true; S.slantSp = (S.loop.culture || []).slice();
  S.loop.culture = null; S.loop.dirty = true; S.loop.sterile = false; S.f.inoculated = true;
  await toTip('loop', top.clone().add(V(0, 0.1, 0)), it.heldQ, 0.3);
}
// ---------- 10-ish: Sil-Nilsen ----------
async function paperOnSlide() {
  const it = items.paper, top = slideTop();
  await toTip('paper', top.clone().add(V(0, 0.03, 0)), Q(0, 0, 0), 0.35);
  await toTip('paper', top.clone().add(V(0, 0.002, 0)), Q(0, 0, 0), 0.25);
  slidePaper.visible = true; S.slide.paperUsed = true;
  await toTip('paper', top.clone().add(V(0, 0.06, 0)), it.heldQ, 0.3);
}
async function removePaper() {
  const sl = S.slide;
  if (S.slideHot) { violate('hotPaper', `Qog'oz issiq preparatdan olindi — avval sovishini kutish kerak.`); }
  await toTip('pinset', slideTop().clone().add(V(0, 0.004, 0)), items.pinset.heldQ, 0.35);
  await wait(0.2);
  slidePaper.visible = false; sl.paperRemoved = true;
  await toTip('pinset', slideTop().clone().add(V(0, 0.06, 0)), items.pinset.heldQ, 0.35);
}
async function steamSlide() {
  const sl = S.slide, it = items.slide;
  if (!sl.reagent || sl.reagent !== 'cfuk') { toast(`Avval qog'oz ustiga karbolli fuksin tomizing.`, 'warn'); return; }
  const over = FLAME().clone().add(V(0, 0.055, 0));
  await toTip('slide', over, Q(0, 0, 0), 0.4);
  sl.steam = (sl.steam || 0) + 1;
  for (let i = 0; i < 3; i++) { emit('steam', slideTop(), 3); await wait(0.25); }
  S.slideHot = true; S.slideHotT = S.time;
  if (sl.steam > 3) { sl.boiled = true; sfx('sizzle'); emit('smoke', slideTop(), 6); violate('boiled', `Fuksin qaynab ketdi — bakteriyalar parchalandi. 3 martadan ortiq isitmang.`); }
  else toast(sl.steam < 3 ? `Par hosil bo'ldi (${sl.steam}/3).` : `Par hosil bo'ldi (3/3) — yetarli.`, sl.steam < 3 ? '' : 'ok');
  await toTip('slide', over.clone().add(V(0.02, 0.03, 0.05)), it.heldQ, 0.35);
}
async function washSlide() {
  const sl = S.slide, top = slideTop(), q = Q(0, 0, -1.1);
  await toTip('wash', top.clone().add(V(-0.012, 0.03, 0)), q, 0.45);
  for (let i = 0; i < 7; i++) { drop(tipWorld('wash'), top.clone().add(V(rand(-0.004, 0.006), 0, rand(-0.004, 0.004))), 0xcfe6ff, 0.0012); await wait(0.07); }
  runoff(sl.reagent || sl.liquid || 'water', 6);
  await wait(0.25);
  endReagent();
  sl.hist.push({ r: 'water', dur: 0 });
  sl.liquid = 'water'; sl.wetT = 0;
  if (sl.smear && !sl.fixed) sl.washedAway = true;
  if (sl.where !== 'bridge') violate('bench', `Yuvish lotok ustida bajariladi — suv stolga oqdi.`);
  await toTip('wash', top.clone().add(V(0, 0.1, 0)), items.wash.heldQ, 0.3);
}
async function blotSlide() {
  const sl = S.slide, top = slideTop();
  await moveObj(paper, top.clone().add(V(-0.008, 0.012, 0)), new THREE.Quaternion(), 0.35);
  await moveObj(paper, top.clone().add(V(-0.008, 0.0004, 0)), null, 0.15);
  await wait(0.4);
  endReagent();
  if (sl.liquid || sl.wet > 0) { sl.liquid = null; sl.wet = 0; }
  if (sl.hist.some(h => h.r === 'fuk' || h.r === 'ves' || h.r === 'mbl')) sl.blotted = true;
  await moveObj(paper, top.clone().add(V(0, 0.08, 0)), null, 0.3);
}
async function fireSpirit(fromSlide) {
  const F = FLAME();
  if (!fromSlide) await toTip('b_alc', F.clone().add(V(0.035, 0.03, 0)), Q(0, 0, 0.9), 0.4);
  emit('fire', F.clone().add(V(0.02, 0.01, 0)), 26); flash = 1; shake = 0.6; sfx('fire');
  violate('fire', `XAVF! Spirt bug'lari alangalanib ketdi. Spirt va bo'yoqlar bilan hech qachon ochiq olov yonida ishlamang!`, true);
  await wait(0.5);
  if (!fromSlide) await moveObj(items.b_alc.obj, items.b_alc.obj.position.clone().add(V(0.05, 0.05, 0.03)), items.b_alc.heldQ, 0.35);
}
async function waterOnLamp() {
  const F = FLAME();
  await toTip('wash', F.clone().add(V(-0.01, 0.03, 0)), Q(0, 0, -1.1), 0.4);
  emit('steam', F, 12); sfx('sizzle');
  S.lamp = false; flame.visible = false;
  violate('waterLamp', `Spirtovka suv bilan o'chirilmaydi — faqat qalpoqcha bilan yopib o'chiriladi.`, true);
  await moveObj(wash, wash.position.clone().add(V(0.04, 0.05, 0)), items.wash.heldQ, 0.3);
}
async function paperFire() {
  const F = FLAME();
  await moveObj(paper, F.clone().add(V(0.02, 0.005, 0)), Q(0, 0, 0.3), 0.4);
  emit('fire', F.clone().add(V(0.02, 0.01, 0)), 14); emit('smoke', F.clone().add(V(0.02, 0.03, 0)), 8); sfx('fire'); flash = 0.6;
  violate('paperFire', `Filtr qog'oz yonib ketdi! Yonuvchi narsalarni alangadan uzoq tuting.`, true);
  await moveObj(paper, paper.position.clone().add(V(0.06, 0.05, 0.03)), new THREE.Quaternion(), 0.35);
}
async function reagentOnFlame(id) {
  const F = FLAME();
  await toTip(id, F.clone().add(V(0, 0.04, 0)), Q(2.6, 0, 0), 0.4);
  await drop(tipWorld(id), F, REAGENTS[id.slice(2)].color);
  emit('smoke', F.clone().add(V(0, 0.02, 0)), 10); sfx('sizzle');
  violate('dyeFlame', `Reaktiv alangaga tomdi — achchiq tutun chiqdi.`, true);
  await moveObj(items[id].obj, items[id].obj.position.clone().add(V(0.03, 0.05, 0.03)), items[id].heldQ, 0.3);
}

// ---------------- Mikroskop ----------------
const hex = c => '#' + c.toString(16).padStart(6, '0');
const microView = new MicroscopeView({
  onView: (obj, focused, oil) => { if (obj === 100) { S.f.view100 = true; if (focused && oil) S.f.focused = true; } },
  onAnswer: sel => { S.answer = sel; S.f.answered = true; },
  onClose: () => refreshUI(),
});
function openMicro() {
  const sl = S.slide, on = sl && sl.where === 'stage';
  const hist = on ? sl.hist.concat(sl.reagent ? [{ r: sl.reagent, dur: S.time - sl.rStart }] : []) : [];
  const sample = {
    onStage: on, seed: on ? sl.seed : 1, species: on && sl.smear ? [...sl.smear] : [], contaminated: on && sl.contam,
    density: on && sl.washedAway ? 0.12 : 1, floating: on && sl.smear && !sl.fixed && !sl.washedAway,
    clumped: on && sl.clumped, distorted: on && sl.overheated,
    colors: S.lab === 'ziehl' ? ziehlColors(sl, on && sl.overheated)
      : S.lab === 'neisser' ? neisserColors(hist, on && sl.overheated) : speciesColors(hist, on && sl.overheated),
    zbg: S.lab === 'ziehl' && on ? ziehlColors(sl, false).bg : 0,
    gran: S.lab === 'neisser' && on ? neisserColors(hist, sl.overheated).gran : null,
    burri: on && S.lab === 'burri' && sl.inkMixed ? { ink: true, thick: !sl.spread } : null,
    haze: on && sl.reagent ? hex(REAGENTS[sl.reagent].color) : null, oil: on && sl.oil, wet: on && !!sl.liquid,
  };
  microView.open(sample);
}

// ---------------- Bosish mantig'i ----------------
const BOTTLE_IDS = ['b_nacl', 'b_cv', 'b_lug', 'b_alc', 'b_fuk', 'b_oil', 'b_ink', 'b_nbl', 'b_ves', 'b_h2o2', 'b_cfuk', 'b_h2so4', 'b_mbl'];
function resolve(id) {
  if (!id) return null;
  const R = S.right, L = S.left, sl = S.slide;
  const bad = msg => ({ label: msg, bad: true, run: () => toast(msg) });
  const need = () => bad(`Avval spirtovkani yoqing`);
  if (R && id === R) return { label: `${name(R)} — joyiga qo'yish`, run: putDown };
  if (id === 'bench') return R ? { label: `${name(R)} — stolga qo'yish`, run: putDown } : null;
  if (id === 'plate') {
    const P = S.plate, grown = P.incubH > 0;
    if (P.where === 'thermo') return R ? bad(`Qo'lingiz band`) : { label: `Kosachani termostatdan olish`, run: plateFromInc };
    if (R === 'loop') {
      if (grown) return S.lab === 'culture' ? { label: `Alohida koloniyadan kultura olish`, run: async () => openPlate('pick') } : bad(`Bu ishda koloniyadan olinmaydi`);
      if (S.lab === 'culture') {
        if (P.streaks.length >= 3) return P.lid === 'open' ? { label: `Kosacha qopqog'ini yopish`, run: () => setLid(false) } : bad(`3 sektor yetarli`);
        if (!P.streaks.length && !S.loop.culture) return bad(`Qovuzloqda kultura yo'q`);
        return { label: `Shtrix: ${P.streaks.length + 1}-sektorga ekish`, run: streakPlate };
      }
      if (S.lab === 'abx') {
        if (P.lawn) return P.lid === 'open' ? { label: `Kosacha qopqog'ini yopish`, run: () => setLid(false) } : bad(`Gazon allaqachon ekilgan`);
        return S.loop.culture ? { label: `Gazon usulida yaxlit ekish`, run: lawnPlate } : bad(`Qovuzloqda kultura yo'q`);
      }
      if (S.lab === 'lyso') {
        if (P.lawn) return P.lid === 'open' ? { label: `Kosacha qopqog'ini yopish`, run: () => setLid(false) } : bad(`Gazon allaqachon ekilgan`);
        return S.loop.culture ? { label: `M. lysodeikticus gazonini ekish`, run: lawnPlate } : bad(`Qovuzloqda kultura yo'q`);
      }
    }
    if (R === 'soft' && S.lab === 'phage') return P.overlay ? bad(`Qatlam allaqachon quyilgan`) : { label: `Yarim suyuq agarni zich agar ustiga quyish`, run: pourOverlay };
    if (R === 'pinset') {
      if (S.lab === 'lyso' && S.pinset.disk) return P.lysoDisk ? bad(`Disk allaqachon qo'yilgan`) : !P.lawn ? bad(`Avval gazon eking`) : { label: `Diskni gazon yuzasiga qo'yish`, run: placeLysoDisk };
      if (S.pinset.disk === 'hexa') return P.disks ? bad(`Disk allaqachon qo'yilgan`) : { label: `Hexa diskni agar yuzasiga qo'yib bosish`, run: placeHexa };
      return P.lid === 'open' ? { label: `Kosacha qopqog'ini yopish`, run: () => setLid(false) } : bad(`Pinsetda disk yo'q`);
    }
    if (R) return bad(`Qo'lingiz band`);
    if (P.lid === 'open') return { label: `Kosacha qopqog'ini yopish`, run: () => setLid(false) };
    if (grown) return { label: S.lab === 'phage' ? `Negativ koloniyalarni sanash` : S.lab === 'abx' || S.lab === 'lyso' ? `Zonani lineyka bilan o'lchash` : `Koloniyalarni lupa bilan o'rganish`,
      run: async () => openPlate(S.lab === 'abx' ? 'abx' : S.lab === 'lyso' ? 'lyso' : S.lab === 'phage' ? 'phage' : 'study') };
    if (P.streaks.length || P.lawn || P.overlay) return { label: `Kosachani qo'lga olish`, run: () => pickUp('plate') };
    if (S.lab === 'lyso') return { label: `Kosacha qopqog'ini ochish`, run: () => setLid(true) };
    if (S.lab === 'phage') return bad(`Avval yarim suyuq agar qatlamini tayyorlang`);
    return { label: `Kosacha qopqog'ini alanga yonida qiya ochish`, run: () => setLid(true) };
  }
  if (id === 'incub' && S.lab === 'vidal') {
    if (R) return bad(`Qo'lingiz band`);
    if (S.vid.where !== 'thermo') return bad(`Avval shtativni termostatga qo'ying`);
    if (S.vid.incubH > 0) return { label: `Shtativni termostatdan olish`, run: vidOut };
    return { label: `Inkubatsiya vaqtini tanlash (37°C)`, run: async () => $('incModal').classList.remove('hidden') };
  }
  if (id === 'incub') {
    if (R === 'plate') return S.plate.lid === 'open' ? bad(`Avval qopqog'ini yoping`) : { label: `Kosachani to'ntarib termostatga qo'yish`, run: plateToInc };
    if (R) return bad(`Qo'lingiz band`);
    if (S.plate.where === 'thermo') return { label: `Inkubatsiya vaqtini tanlash (37°C)`, run: async () => $('incModal').classList.remove('hidden') };
    return bad(`Termostatda kosacha yo'q`);
  }
  if (id.startsWith('ptube')) {
    const i = +id.slice(5), t = S.asc?.tubes[i] || {};
    if (R === 'pipette') {
      const c = S.pip.content;
      if (!c) return bad(`Pipetkaga reagent oling`);
      if (c.kind === 'ext') {
        if (!t.base) return bad(`Avval probirkaga zardob yoki fiziologik eritma quying`);
        if (t.layered) return bad(`Bu probirkaga allaqachon qatlangan`);
        return { label: t.tilted ? `Termoekstraktni devor bo'ylab asta qatlash` : `Termoekstraktni quyish (probirka qiyalatilmagan!)`, run: () => ascLayer(i) };
      }
      if (t.base) return bad(`Bu probirka allaqachon to'ldirilgan`);
      if (c.kind === 'serum' && i !== 0) return bad(`Zardob 1-probirkaga olinadi`);
      if (c.kind === 'nacl' && i !== 1) return bad(`Fiziologik eritma 2-nazorat probirkasiga olinadi`);
      return { label: `${i + 1}-probirkaga ${c.kind === 'serum' ? `pretsipitatsiyalovchi zardob` : `fiziologik eritma`} quyish`, run: () => ascFill(i, c.kind) };
    }
    if (R) return bad(`Qo'lingizdagi narsa bu yerda ishlatilmaydi`);
    if (!t.base) return bad(`Avval probirkani to'ldiring`);
    if (!t.layered) return t.tilted ? { label: `${i + 1}-probirkani vertikal holatga keltirish`, run: () => ascUpright(i) }
      : { label: `${i + 1}-probirkani 45° qiyalatib ushlash`, run: () => ascTilt(i) };
    if (t.tilted) return { label: `${i + 1}-probirkani asta vertikal holatga keltirish`, run: () => ascUpright(i) };
    const both = S.asc.tubes.filter(x => x && x.layered && x.upright).length === 2;
    if (!both) return bad(`Ikkinchi probirkani ham tayyorlang`);
    return { label: `Natijani ko'zdan kechirish`, run: async () => openAscoli() };
  }
  if (id === 'pser' || id === 'pext') {
    if (R === 'pipette') return S.pip.content ? bad(`Pipetkada suyuqlik bor`)
      : { label: `${items[id].name}dan olish`, run: () => pipDraw(id, id === 'pser' ? 'serum' : 'ext', 0) };
    return bad(`Reagent pipetka bilan olinadi`);
  }
  if (id === 'b_nacl' && S.lab === 'ascoli' && R === 'pipette')
    return S.pip.content ? bad(`Pipetkada suyuqlik bor`) : { label: `Fiziologik eritmadan olish`, run: () => pipDraw('b_nacl', 'nacl', 0) };
  if (id.startsWith('vrow')) {
    const ri = +id.slice(4), r = S.vid?.rows[ri] || {};
    if (R === 'b_nacl') return r.salin ? bad(`Bu qatorga eritma quyilgan`)
      : { label: `${ri + 1}-qatorga fiziologik eritma quyish (1-probirkaga 4,9 ml, qolganiga 1 ml)`, run: () => vidSaline(ri) };
    if (R === 'pipette') {
      if (!r.salin) return bad(`Avval qatorga fiziologik eritma quying`);
      if (r.diluted) return bad(`Bu qator allaqachon suyultirilgan`);
      if (!S.pip.content || S.pip.content.kind !== 'serum') return bad(`Pipetkaga bemor zardobini oling`);
      return { label: `${ri + 1}-qatorda zardobni 1:50 dan 1:800 gacha suyultirish`, run: () => vidDilute(ri) };
    }
    if (R && DIAG_IDS.includes(R)) {
      if (!r.diluted) return bad(`Avval qatorni suyultiring`);
      if (r.ag) return bad(`Bu qatorga diagnostikum tomizilgan`);
      return { label: `${ri + 1}-qator probirkalariga 0,1 ml dan ${items[R].name} tomizish`, run: () => vidAg(ri, R) };
    }
    if (R) return bad(`Qo'lingizdagi narsa bu yerda ishlatilmaydi`);
    const all = S.vid?.rows.filter(x => x && x.ag).length === 3;
    if (!all) return bad(`Qator hali to'liq tayyor emas`);
    if (S.vid.where === 'thermo') return bad(`Shtativ termostatda`);
    if (S.vid.incubH > 0) return { label: `Natijani agglyutinoskopda o'qish`, run: async () => openVidal() };
    return { label: `Shtativni termostatga qo'yish (37°C)`, run: vidToInc };
  }
  if (id === 'serum') return R === 'pipette'
    ? (S.pip.content ? bad(`Pipetkada suyuqlik bor`) : { label: `Bemor zardobidan 0,1 ml olish`, run: () => pipDraw('serum', 'serum', 0) })
    : bad(`Zardob pipetka bilan olinadi`);
  if (DIAG_IDS.includes(id) && S.lab === 'vidal') {
    if (R === id) return { label: `${items[id].name}ni joyiga qo'yish`, run: putDown };
    if (R) return bad(`Qo'lingiz band`);
    return { label: `${items[id].name}ni qo'lga olish`, run: () => pickUp(id) };
  }
  if (id === 'pipbox') return R && R !== 'pipette' ? bad(`Qo'lingiz band`)
    : { label: R === 'pipette' ? `Ishlatilgan pipetkani tashlab, yangi steril pipetka olish` : `Steril pipetka olish`, run: takePipette };
  if (id === 'phage') return R === 'pipette'
    ? (S.pip.content ? bad(`Pipetkada suyuqlik bor`) : { label: `Fag suspenziyasidan 1 ml olish`, run: () => pipDraw('phage', 'phage', 0) })
    : bad(`Material pipetka bilan olinadi`);
  if (id === 'ecoli') return R === 'pipette'
    ? (S.pip.content ? bad(`Pipetkada suyuqlik bor`) : { label: `E. coli suspenziyasidan 0,5 ml olish`, run: () => pipDraw('ecoli', 'ecoli', 0) })
    : bad(`Material pipetka bilan olinadi`);
  if (id === 'soft') {
    if (R === 'pipette' && S.pip.content) return { label: `Yarim suyuq agarga ${S.pip.content.kind === 'ecoli' ? `E. coli` : `0,2 ml suyultirilgan fag`} qo'shib aralashtirish`, run: pipIntoSoft };
    if (R) return bad(`Qo'lingiz band`);
    if (!S.soft || !S.soft.phage) return bad(`Avval agarga E. coli va fag qo'shing`);
    return { label: `Yarim suyuq agarni qo'lga olish`, run: () => pickUp('soft') };
  }
  if (id.startsWith('dil')) {
    const i = +id.slice(3);
    if (R !== 'pipette') return bad(`Suyultirish pipetka bilan bajariladi`);
    if (S.pip.content) {
      const c = S.pip.content;
      if (c.kind === 'ecoli') return bad(`E. coli agarga qo'shiladi`);
      if (c.d !== i) return bad(`Bu probirka 10⁻${SUP[i]} — ketma-ketlikni buzmang`);
      return S.dil[i]?.filled ? bad(`Bu probirkaga allaqachon quyilgan`) : { label: `1 ml ni 10⁻${SUP[i]} probirkaga quyib aralashtirish`, run: () => pipInto(i) };
    }
    if (!S.dil[i]?.filled) return bad(`Bu probirka hali suyultirilmagan`);
    return { label: `10⁻${SUP[i]} dan 0,2 ml olish`, run: () => pipDraw(id, 'dil', i + 1) };
  }
  if (id === 'discbox') return R === 'pinset'
    ? (S.pinset.disk ? bad(`Pinsetda disk bor`) : S.pinset.temp > 200 ? bad(`Pinset juda qizigan — soviting`) : { label: `Steril qog'oz diskni pinset bilan olish`, run: () => takeDisk('paper', discG) })
    : bad(`Disk faqat steril pinset bilan olinadi`);
  if (id === 'saliva') return R === 'pinset'
    ? (S.pinset.disk === 'paper' ? { label: `Diskka so'lak shimdirish`, run: soakSaliva } : S.pinset.disk ? bad(`Pinsetdagi disk allaqachon namlangan`) : bad(`Avval steril qog'oz diskni oling`))
    : bad(`So'lakka disk pinset bilan botiriladi`);
  if (id === 'abxbox') return R === 'pinset' ? (S.pinset.disk ? bad(`Pinsetda disk bor`) : { label: `Hexa diskni pinset bilan olish`, run: () => takeDisk('hexa', abxG) }) : bad(`Disk faqat pinset bilan olinadi`);
  if (id === 'oxvial') return R === 'pinset' ? (S.pinset.disk ? bad(`Pinsetda disk bor`) : { label: `Oksidaza diskini pinset bilan olish`, run: () => takeDisk('ox', oxG) }) : bad(`Disk faqat pinset bilan olinadi`);
  if (id === 'notebook') return R ? bad(`Avval qo'ldagi narsani qo'ying`) : { label: `Natijalarni daftarga yozish`, run: async () => openNote() };
  if (id === 'slant') return R === 'loop' && S.loop.culture ? { label: `Qiyshiq agarga shtrix qilib ekish`, run: streakSlant } : bad(R === 'loop' ? `Qovuzloqda kultura yo'q` : `Qiyshiq agarga qovuzloq bilan ekiladi`);
  if (id === 'lamp') {
    if (L != null && (!R || R === 'loop')) {
      const tb = S.tubes[L];
      if (!S.lamp) return need();
      if (!R || (!tb.taken && !tb.flamedOpen) || (tb.taken && !tb.flamedClose)) return { label: `Probirka og'zini alangadan o'tkazish`, run: flameTube };
    }
    if (R === 'loop') return S.lamp ? { label: `Qovuzloqni alangada qizarguncha cho'g'lantirish`, run: flameLoop } : need();
    if (R === 'pinset') return S.lamp ? (S.pinset.disk ? bad(`Pinsetda disk bor — avval uni qo'ying`) : { label: `Pinsetni alangada zararsizlantirish`, run: flamePinset }) : need();
    if (R === 'slide') {
      if (!S.lamp) return need();
      if (S.lab === 'ziehl' && sl.reagent === 'cfuk') return { label: `Preparatni alangada par hosil bo'lguncha ushlab turish (${(sl.steam || 0)}/3)`, run: steamSlide };
      return { label: `Oynachani alangadan o'tkazish`, run: flameSlide };
    }
    if (R === 'b_alc') return S.lamp ? { label: `Spirtni alangaga yaqinlashtirish`, run: () => fireSpirit(false) } : bad(`Bu yerda spirt kerak emas`);
    if (R === 'wash') return S.lamp ? { label: `Alangaga suv sepish`, run: waterOnLamp } : bad(`Spirtovka yoqilmagan`);
    if (R === 'paper') return S.lamp ? { label: `Filtr qog'ozni alangaga tutish`, run: paperFire } : bad(`Spirtovka yoqilmagan`);
    if (R && BOTTLE_IDS.includes(R)) return S.lamp ? { label: `${name(R)}ni alangaga tomizish`, run: () => reagentOnFlame(R) } : bad(`Spirtovka yoqilmagan`);
    if (!R && L != null) return S.lamp ? { label: `Probirka og'zini alangadan o'tkazish`, run: flameTube } : need();
    if (!R) return S.lamp ? { label: `Spirtovkani qalpoqcha bilan o'chirish`, run: lampOff } : { label: `Spirtovkani yoqish`, run: lampOn };
  }
  if (id.startsWith('tube')) {
    const i = +id[4];
    if (L === i) {
      if (R === 'loop' && !S.loop.culture) return { label: `Qovuzloq bilan kultura olish`, run: takeCulture };
      if (!R || R === 'loop') return { label: `Probirkani yopib, shtativga qo'yish`, run: returnTube };
      return bad(`O'ng qo'lingiz band`);
    }
    if (L != null) return bad(`Chap qo'lda boshqa probirka bor`);
    return { label: `Probirkani chap qo'lga olish — ${S.tubes[i].label}`, run: () => takeTube(i) };
  }
  if (id === 'slidebox') {
    if (sl) return bad(`Bitta buyum oynachasi yetarli`);
    if (R) return bad(`Avval o'ng qo'ldagi narsani qo'ying`);
    return { label: `Toza buyum oynachasini olish`, run: takeSlide };
  }
  if (id === 'slide') {
    if (R === 'pinset' && slidePaper.visible) return { label: `Qog'ozni pinset bilan olib tashlash`, run: removePaper };
    if (R === 'pinset') return S.pinset.disk === 'ox' ? ((sl.disks || []).length >= 2 ? bad(`2 ta disk yetarli`) : { label: `Oksidaza diskini oynachaga qo'yish`, run: placeOxDisk }) : bad(`Pinsetda oksidaza diski yo'q`);
    if (!R) return { label: `Buyum oynachasini olish`, run: () => pickUp('slide') };
    if (R === 'loop') return { label: S.loop.culture ? (S.lab === 'burri' ? `Kulturani tush tomchisiga aralashtirish` : `Kulturani oynachaga surtish`) : `Qovuzloqni oynachaga tekkizish`, run: loopOnSlide };
    if (R === 'spreader') return { label: `Silliq oyna bilan yupqa surtma qilish`, run: spreadSmear };
    if (BOTTLE_IDS.includes(R)) return { label: `${name(R)} tomizish`, run: () => bottleOnSlide(R) };
    if (R === 'wash') return { label: `Suv bilan yuvish`, run: washSlide };
    if (R === 'paper') return S.lab === 'ziehl' && sl.smear && sl.fixed && !sl.paperUsed
      ? { label: `Surtma yuzasiga filtr qog'oz qo'yish`, run: paperOnSlide }
      : { label: `Filtr qog'ozda quritish`, run: blotSlide };
  }
  if (id === 'tray') {
    if (R === 'slide') return { label: `Oynachani shisha ko'prikchaga qo'yish`, run: () => placeSlide('bridge') };
    if (sl?.where === 'bridge') return resolve('slide');
    return R ? { label: `${name(R)} — stolga qo'yish`, run: putDown } : null;
  }
  if (id === 'micro') {
    if (R === 'slide') return { label: `Oynachani mikroskop stoliga qo'yish`, run: () => placeSlide('stage') };
    if (!R) return { label: `Mikroskopga qarash`, run: async () => openMicro() };
    if (sl?.where === 'stage') return resolve('slide');
    return bad(`Qo'lingiz band`);
  }
  if (items[id]?.holdable) {
    if (R) return bad(`O'ng qo'lingiz band — avval ${name(R)}ni qo'ying`);
    return { label: `${name(id)} — qo'lga olish`, run: () => pickUp(id) };
  }
  return null;
}
async function doAction(a) {
  if (!a || S.busy || S.finished) return;
  if (a.bad) { a.run(); return; }
  S.busy = true; hoverOn = null; touchSel = null;
  try { await a.run(); } catch (e) { console.error(e); }
  S.busy = false; refreshUI();
}

const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), benchPlane = new THREE.Plane(V(0, 1, 0), 0);
// Oynacha qirralari chiziq (Line) bilan chizilgan. Three.js chiziqni 1 m masofadan "ushlaydi",
// shuning uchun oynacha butun stoldagi bosishlarni o'ziga tortib olardi — chegara qirraning o'lchamiga tushiriladi.
ray.params.Line.threshold = 0.0015;
ray.params.Points.threshold = 0.002;
const follow = V(0.05, 0.14, 0.15);
let hoverId = null, hoverOn = null, down = null;
function pick(e) {
  const r = canvas.getBoundingClientRect();
  ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ptr, camera);
  const p = new THREE.Vector3();
  if (ray.ray.intersectPlane(benchPlane, p)) follow.set(clamp(p.x, -0.55, 0.66), 0.14, clamp(p.z, -0.24, 0.3));
  const heldObj = S.right ? items[S.right].obj : null;
  const hits = ray.intersectObjects(roots.filter(o => o !== heldObj), true);
  return hits.length ? hits[0].object.userData.id : null;
}
// Hover (sichqoncha) yoki 1-teginish (sensor ekran): ko'rsatma + kattalashtirish
let touchSel = null, touchSelT = 0;
function showHover(id) {
  hoverId = id;
  const a = S.busy ? null : resolve(hoverId);
  const hint = $('hint');
  if (a) { hint.textContent = a.label; hint.className = a.bad ? 'bad' : ''; } else { hint.textContent = S.right ? `Qo'lingizda: ${name(S.right)}` : `Asbobga teging, so'ng uni ishlatmoqchi bo'lgan joyga teging`; hint.className = 'idle'; }
  hoverOn = hoverId && hoverId !== 'bench' && a && !a.bad ? hoverId : null;
  if ((hoverOn === 'tray' && S.slide?.where === 'bridge') || (hoverOn === 'micro' && S.slide?.where === 'stage')) hoverOn = 'slide';
  canvas.style.cursor = a && !a.bad ? 'pointer' : 'default';
  return a;
}
canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !S.demo) showHover(pick(e)); });
canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener('pointerup', e => {
  const tol = e.pointerType === 'mouse' ? 6 : 18;
  if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > tol) { down = null; return; }
  down = null;
  if (S.demo) return;
  const id = pick(e);
  if (e.pointerType === 'mouse') { doAction(resolve(id)); return; }
  // Sensor: 1-teginish tanlaydi va nima bo'lishini ko'rsatadi, 2-teginish bajaradi
  const a = showHover(id);
  const same = id && id === touchSel && performance.now() - touchSelT < 6000;
  if (!a || same) { touchSel = null; doAction(a); return; }
  touchSel = id; touchSelT = performance.now();
  if (!a.bad) $('hint').textContent = a.label + '  — tasdiqlash uchun yana teging';
});
canvas.addEventListener('contextmenu', e => e.preventDefault());

// ---------------- Bosqichlar va panel ----------------
const has = r => !!S.slide && (S.slide.hist.some(h => h.r === r) || S.slide.reagent === r);
const hasAfter = (a, b) => { const h = S.slide?.hist || []; const ib = h.findIndex(x => x.r === b); return ib >= 0 && h.slice(ib + 1).some(x => x.r === a); };
// Har bosqich: [matn, bajarildimi, ko'rsatma kaliti]
const STEPS_GRAM = [
  [`Spirtovkani yoqing`, () => S.f.lit, 'lamp'],
  [`Buyum oynachasini olib, alangada yog'sizlantiring`, () => S.slide?.degreased, 'degrease'],
  [`Oynachaga 1 tomchi fiziologik eritma tomizing`, () => S.slide?.saline, 'nacl'],
  [`Qovuzloqni qizarguncha cho'g'lantiring`, () => S.f.loopSterile1, 'loop1'],
  [`Probirkani chap qo'lga oling, og'zini alangadan o'tkazing`, () => S.f.tubeFlameOpen, 'tubeOpen'],
  [`Qovuzloqni sovutib, kultura oling`, () => S.f.cultureTaken, 'culture'],
  [`Probirka og'zini yana alangadan o'tkazib, shtativga qo'ying`, () => S.f.tubeReturned, 'tubeBack'],
  [`Kulturani tomchiga aralashtirib, 1 sm doira qilib yoying`, () => S.f.smear, 'smear'],
  [`Qovuzloqni yana cho'g'lantirib, joyiga qo'ying`, () => S.f.loopSterileAfter, 'loop2'],
  [`Surtmani havoda quriting (vaqtni tezlashtiring)`, () => S.slide?.smear && S.slide.wet <= 0, 'dry'],
  [`Fiksatsiya: oynachani alangadan 3 marta o'tkazing`, () => S.slide?.fixed, 'fix'],
  [`Oynachani lotokdagi shisha ko'prikchaga qo'ying`, () => S.f.onBridge, 'bridge'],
  [`Genstian binafsha tomizing — 2 daqiqa`, () => has('cv'), 'cv'],
  [`Yuvmasdan Lyugol tomizing — 1 daqiqa`, () => has('lug'), 'lug'],
  [`96° spirt tomizing — 30–60 soniya`, () => has('alc'), 'alc'],
  [`Suv bilan yaxshilab yuving`, () => hasAfter('water', 'alc'), 'wash'],
  [`Pfeyffer fuksini tomizing — 2–3 daqiqa`, () => has('fuk'), 'fuk'],
  [`Suv bilan yuvib, filtr qog'ozda quriting`, () => hasAfter('water', 'fuk') && S.slide?.blotted, 'washBlot'],
  [`Mikroskop stoliga qo'yib, immersion yog'i tomizing`, () => S.slide?.where === 'stage' && S.slide?.oil, 'stageOil'],
  [`100× obyektivda fokuslab ko'ring va xulosa bering`, () => S.f.answered, 'view'],
  [`Spirtovkani qalpoqcha bilan o'chiring`, () => S.f.capOff, 'off'],
];
// 3-ish. Burri–Gins usuli (TTA qo'llanmasi, 1–9 qadamlar)
const STEPS_BURRI = [
  [`Spirtovkani yoqing`, () => S.f.lit, 'lamp'],
  [`Buyum oynachasini olib, alangada yog'sizlantiring`, () => S.slide?.degreased, 'degrease'],
  [`Oynacha chetiga 1 tomchi tush tomizing`, () => S.slide?.ink, 'ink'],
  [`Qovuzloqni qizarguncha cho'g'lantiring`, () => S.f.loopSterile1, 'loop1'],
  [`Probirkani chap qo'lga oling, og'zini alangadan o'tkazing`, () => S.f.tubeFlameOpen, 'tubeOpen'],
  [`Qovuzloqni sovutib, kultura oling`, () => S.f.cultureTaken, 'culture'],
  [`Probirka og'zini yana alangadan o'tkazib, shtativga qo'ying`, () => S.f.tubeReturned, 'tubeBack'],
  [`Kulturani tush tomchisiga yaxshilab aralashtiring`, () => S.f.smear, 'smearInk'],
  [`Qovuzloqni yana cho'g'lantirib, joyiga qo'ying`, () => S.f.loopSterileAfter, 'loop2'],
  [`Silliq oyna bilan yupqa surtma qiling (qon surtmasidek)`, () => S.slide?.spread, 'spread'],
  [`Surtmani xona haroratida quriting (vaqtni tezlashtiring)`, () => S.slide?.smear && S.slide.wet <= 0, 'dry'],
  [`Fiksatsiya: oynachani alangadan 3 marta o'tkazing`, () => S.slide?.fixed, 'fix'],
  [`Oynachani lotokdagi shisha ko'prikchaga qo'ying`, () => S.f.onBridge, 'bridge'],
  [`Suvli fuksin tomizing — 3 daqiqa`, () => has('fuk'), 'fuk'],
  [`Suv bilan yuving`, () => hasAfter('water', 'fuk'), 'wash'],
  [`Xona haroratida quriting (vaqtni tezlashtiring)`, () => hasAfter('water', 'fuk') && !S.slide?.liquid, 'airDry'],
  [`Mikroskop stoliga qo'yib, immersion yog'i tomizing`, () => S.slide?.where === 'stage' && S.slide?.oil, 'stageOil'],
  [`100× obyektivda fokuslab ko'ring va xulosa bering`, () => S.f.answered, 'view'],
  [`Spirtovkani qalpoqcha bilan o'chiring`, () => S.f.capOff, 'off'],
];
// 4-ish. Neysser usuli (TTA qo'llanmasi)
const STEPS_NEISSER = [
  ...STEPS_GRAM.slice(0, 12),
  [`Neysser ko'kini tomizing — 1 daqiqa`, () => has('nbl'), 'nbl'],
  [`Bo'yoqni suv bilan yuvib tashlang`, () => hasAfter('water', 'nbl'), 'wash'],
  [`Lyugol tomizing — 20–30 soniya`, () => has('lug'), 'lug'],
  [`Lyugolni to'kib, vezuvin tomizing — 1–3 daqiqa`, () => has('ves'), 'ves'],
  [`Suv bilan yuvib, filtr qog'ozda quriting`, () => hasAfter('water', 'ves') && S.slide?.blotted, 'washBlotV'],
  ...STEPS_GRAM.slice(-3),
];
const STEPS_ZIEHL = [
  [`Spirtovkani yoqing`, () => S.f.lit, 'lamp'],
  [`Buyum oynachasini olib, alangada yog'sizlantiring`, () => S.slide?.degreased, 'degrease'],
  [`Qovuzloqni qizarguncha cho'g'lantiring`, () => S.f.loopSterile1, 'loop1'],
  [`«Balg'am (sil)» probirkani oling, og'zini alangadan o'tkazing`, () => S.f.tubeFlameOpen, 'tubeOpen'],
  [`Qovuzloqni sovutib, material oling`, () => S.f.cultureTaken, 'culture'],
  [`Probirka og'zini alangadan o'tkazib, shtativga qo'ying`, () => S.f.tubeReturned, 'tubeBack'],
  [`Materialni oynachaga surting`, () => S.f.smear, 'smear'],
  [`Qovuzloqni cho'g'lantirib, joyiga qo'ying`, () => S.f.loopSterileAfter, 'loop2'],
  [`Surtmani havoda quriting (vaqtni tezlashtiring)`, () => S.slide?.smear && S.slide.wet <= 0, 'dry'],
  [`Fiksatsiya: oynachani alangadan 3 marta o'tkazing`, () => S.slide?.fixed, 'fix'],
  [`Oynachani lotokdagi shisha ko'prikchaga qo'ying`, () => S.f.onBridge, 'bridge'],
  [`Surtma yuzasiga filtr qog'oz qo'ying`, () => S.slide?.paperUsed, 'zpaper'],
  [`Qog'oz ustiga karbolli fuksin (Sil fuksini) tomizing`, () => S.slide?.reagent === 'cfuk' || has('cfuk'), 'cfuk'],
  [`Oynachani qo'lga olib, alangada par hosil bo'lguncha 3 marta ushlang`, () => (S.slide?.steam || 0) >= 3, 'steam'],
  [`Preparat sovugandan keyin qog'ozni pinset bilan oling`, () => S.slide?.paperRemoved, 'zpaperOff'],
  [`Yuvmasdan 5% H₂SO₄ tomizing — 30 soniya`, () => has('h2so4'), 'acid'],
  [`Suv bilan yaxshilab yuving`, () => hasAfter('water', 'h2so4'), 'wash'],
  [`Metilen ko'ki bilan qayta bo'yang — 1 daqiqa`, () => has('mbl'), 'mbl'],
  [`Suv bilan yuvib, filtr qog'ozda quriting`, () => hasAfter('water', 'mbl') && S.slide?.blotted, 'washBlotZ'],
  [`Mikroskop stoliga qo'yib, immersion yog'i tomizing`, () => S.slide?.where === 'stage' && S.slide?.oil, 'stageOil'],
  [`100× obyektivda fokuslab ko'ring va xulosa bering`, () => S.f.answered, 'view'],
  [`Spirtovkani qalpoqcha bilan o'chiring`, () => S.f.capOff, 'off'],
];
const STEPS_LYSO = [
  [`Spirtovkani yoqing`, () => S.f.lit, 'lamp'],
  [`M. lysodeikticus kulturasini olib, kosachaga gazon qilib eking`, () => S.plate.lawn, 'lysoLawn'],
  [`Kosacha qopqog'ini yoping`, () => S.plate.lawn && (S.plate.lid === 'closed' || S.plate.lysoDisk), 'plateClose'],
  [`Qovuzloqni cho'g'lantirib, joyiga qo'ying`, () => S.f.loopSterileAfter && (S.right !== 'loop' || S.f.loopDown), 'loop2'],
  [`Kosachani 10 daqiqa xona sharoitida qoldiring (vaqtni tezlashtiring)`, () => S.plate.lawn && (S.time - S.plate.lawnT >= 600 || S.plate.lysoDisk), 'wait10'],
  [`Pinsetni alangada zararsizlantiring`, () => S.pinset.sterile || S.pinset.disk || S.plate.lysoDisk, 'pinsetFlame'],
  [`Steril qog'oz diskni pinset bilan oling`, () => S.pinset.disk || S.plate.lysoDisk, 'takeDisc'],
  [`Diskka so'lak shimdiring`, () => S.pinset.disk === 'saliva' || S.plate.lysoDisk, 'soak'],
  [`Diskni gazon yuzasiga qo'ying`, () => S.plate.lysoDisk, 'placeDisc'],
  [`Kosacha qopqog'ini yoping`, () => S.plate.lysoDisk && S.plate.lid === 'closed', 'plateClose'],
  [`Kosachani to'ntarib termostatga qo'ying`, () => S.plate.where === 'thermo' || S.plate.incubH > 0, 'toInc'],
  [`37°C da 24 soat inkubatsiya qiling`, () => S.plate.incubH > 0, 'incubate'],
  [`Kosachani termostatdan oling`, () => S.plate.incubH > 0 && S.plate.where === 'bench', 'takeOut'],
  [`Zonani lineyka bilan o'lchab, lizotsim faolligini aniqlang`, () => S.f.lysoAnswered, 'measureL'],
  [`Spirtovkani qalpoqcha bilan o'chiring`, () => S.f.capOff, 'off'],
];
const ascT0 = () => S.asc?.tubes[0] || {}, ascT1 = () => S.asc?.tubes[1] || {};
const STEPS_ASC = [
  [`Steril pipetka bilan 1-probirkaga pretsipitatsiyalovchi zardob (AT) quying`, () => ascT0().base === 'serum', 'aSer'],
  [`Yangi pipetka bilan 2-nazorat probirkasiga fiziologik eritma quying`, () => ascT1().base === 'nacl', 'aNacl'],
  [`1-probirkani 45° qiyalatib ushlang`, () => ascT0().tilted || ascT0().layered, 'aTilt'],
  [`Paster pipetkasi bilan termoekstraktni (AG) devor bo'ylab asta qatlang`, () => ascT0().layered, 'aLayer'],
  [`Probirkani asta vertikal holatga keltiring`, () => ascT0().upright, 'aUp'],
  [`Nazorat probirkasida ham xuddi shunday qatlang`, () => ascT1().layered && ascT1().upright, 'aCtrl'],
  [`2–5 daqiqa kuting (vaqtni tezlashtiring)`, () => ascT0().layerT && S.time - ascT0().layerT >= ASC_RING_T, 'aWait'],
  [`Halqani ko'zdan kechirib xulosa yozing`, () => S.f.ascAnswered, 'aRead'],
];
const vrowDone = (k) => () => (S.vid?.rows || []).filter(r => r && r[k]).length >= 3;
const STEPS_VIDAL = [
  [`Shtativdagi uch qator (6 tadan) probirkani fiziologik eritma bilan to'ldiring`, vrowDone('salin'), 'vSalin'],
  [`Steril pipetka bilan bemor zardobidan 0,1 ml oling`, () => S.pip?.content?.kind === 'serum' || vrowDone('diluted')(), 'vSerum'],
  [`Har qatorda zardobni 1:50 dan 1:800 gacha suyultiring (6-chisi nazorat)`, vrowDone('diluted'), 'vDil'],
  [`Har bir qatorga o'z diagnostikumidan 0,1 ml dan tomizing`, vrowDone('ag'), 'vAg'],
  [`Shtativni termostatga qo'ying va 24 soat 37°C da saqlang`, () => S.vid?.incubH > 0, 'vInc'],
  [`Shtativni termostatdan oling`, () => S.vid?.incubH > 0 && S.vid.where === 'bench', 'vOut'],
  [`Agglyutinoskopda har qatorning titrini aniqlab, xulosa yozing`, () => S.f.vidAnswered, 'vRead'],
];
const DIL_TARGET = 5;   // sanash uchun qulay suyultirish: 10⁻⁵
const STEPS_PHAGE = [
  [`Steril pipetka oling`, () => S.f.pipTaken, 'pipTake'],
  [`Fag suspenziyasidan 1 ml olib 10⁻¹ probirkaga quying va aralashtiring`, () => S.dil[0]?.filled, 'phage1'],
  [`Har safar yangi steril pipetka bilan 10⁻⁶ gacha ketma-ket suyultiring`, () => S.dil.filter(t => t?.filled).length >= DILN, 'dilSeries'],
  [`Yangi pipetka bilan E. coli suspenziyasini yarim suyuq agarga qo'shing`, () => S.soft?.ecoli, 'ecoliAdd'],
  [`Yangi pipetka bilan 10⁻⁵ dan 0,2 ml olib agarga qo'shing va aralashtiring`, () => S.soft?.phage, 'phageAdd'],
  [`Yarim suyuq agarni zich agar ustiga quyib, kosachani aylantiring`, () => S.plate.overlay, 'pour'],
  [`Kosachani to'ntarib termostatga qo'ying`, () => S.plate.where === 'thermo' || S.plate.incubH > 0, 'toInc'],
  [`37°C da 18–24 soat inkubatsiya qiling`, () => S.plate.incubH > 0, 'incubate'],
  [`Kosachani termostatdan oling`, () => S.plate.incubH > 0 && S.plate.where === 'bench', 'takeOut'],
  [`Negativ koloniyalarni sanab, fag titrini hisoblang`, () => S.f.phageAnswered, 'countPlq'],
];
const P_ = () => S.plate;
const STEPS_CULTURE = [
  [`Spirtovkani yoqing`, () => S.f.lit, 'lamp'],
  [`Qovuzloqni qizarguncha cho'g'lantiring`, () => S.f.loopSterile1, 'loop1'],
  [`«Aralash» probirkani chap qo'lga oling, og'zini alangadan o'tkazing`, () => S.f.tubeFlameOpen, 'tubeOpen'],
  [`Qovuzloqni sovutib, kultura oling`, () => S.f.cultureTaken, 'culture'],
  [`Probirka og'zini alangadan o'tkazib, shtativga qo'ying`, () => S.f.tubeReturned, 'tubeBack'],
  [`Kosachani alanga yonida qiya ochib, 3 sektorga shtrix qiling (sektorlar orasida qovuzloqni cho'g'lantiring)`, () => P_().streaks.length >= 3, 'streak'],
  [`Kosacha qopqog'ini yoping`, () => P_().streaks.length && P_().lid === 'closed', 'plateClose'],
  [`Qovuzloqni cho'g'lantirib, joyiga qo'ying`, () => S.f.loopSterileAfter && (S.right !== 'loop' || S.f.loopDown), 'loop2'],
  [`Kosachani to'ntarib termostatga qo'ying`, () => P_().where === 'thermo' || P_().incubH > 0, 'toInc'],
  [`37°C da 18–24 soat inkubatsiya qiling`, () => P_().incubH > 0, 'incubate'],
  [`Kosachani termostatdan oling`, () => P_().incubH > 0 && P_().where === 'bench', 'takeOut'],
  [`Koloniyalarni lupa bilan o'rganib, xulosa yozing`, () => S.f.plateAnswered, 'study'],
  [`Alohida yotgan koloniyadan qovuzloq bilan oling`, () => S.f.colonyPicked, 'pick'],
  [`Qiyshiq agarga shtrix qilib eking (toza kultura)`, () => S.f.slant, 'slant'],
  [`Qovuzloqni cho'g'lantirib, joyiga qo'ying`, () => S.f.slant && !S.loop.dirty && S.right !== 'loop', 'loopEnd'],
  [`Spirtovkani qalpoqcha bilan o'chiring`, () => S.f.capOff, 'off'],
];
const STEPS_BIOCHEM = [
  [`Spirtovkani yoqing`, () => S.f.lit, 'lamp'],
  [`Buyum oynachasini olib, alangada yog'sizlantiring`, () => S.slide?.degreased, 'degrease'],
  [`Oynachani lotokdagi ko'prikchaga qo'ying`, () => S.f.onBridge, 'bridge'],
  [`Oynachaga 1 tomchi 3% H₂O₂ tomizing`, () => S.slide?.h2o2, 'h2o2'],
  [`Katalaza: E. coli kulturasini H₂O₂ tomchisiga aralashtiring`, () => S.f.catalase, 'catalase'],
  [`Pinset bilan 2 ta oksidaza diskini oynachaga qo'ying`, () => (S.slide?.disks || []).length >= 2, 'oxDisks'],
  [`1-diskka P. aeruginosa kulturasini surting`, () => S.slide?.disks?.[0]?.sp, 'oxPa'],
  [`2-diskka E. coli kulturasini surting`, () => S.slide?.disks?.[1]?.sp, 'oxEc'],
  [`Qovuzloqni cho'g'lantirib, joyiga qo'ying`, () => S.slide?.disks?.[1]?.sp && !S.loop.dirty && S.right !== 'loop', 'loopEnd'],
  [`Natijalarni ish daftariga yozing`, () => S.f.noteSaved, 'note'],
  [`Spirtovkani qalpoqcha bilan o'chiring`, () => S.f.capOff, 'off'],
];
const STEPS_ABX = [
  [`Spirtovkani yoqing`, () => S.f.lit, 'lamp'],
  [`S. aureus kulturasini olib, kosachaga gazon usulida eking`, () => P_().lawn, 'lawnFlow'],
  [`Kosacha qopqog'ini yoping`, () => P_().lawn && (P_().lid === 'closed' || P_().disks), 'plateClose'],
  [`Qovuzloqni cho'g'lantirib, joyiga qo'ying`, () => S.f.loopSterileAfter && (S.right !== 'loop' || S.f.loopDown), 'loop2'],
  [`Kosachani 10 daqiqa qoldiring (vaqtni tezlashtiring)`, () => P_().lawn && (S.time - P_().lawnT >= 600 || P_().disks), 'wait10'],
  [`Pinsetni alangada zararsizlantiring`, () => S.pinset.sterile || S.pinset.disk || P_().disks, 'pinsetFlame'],
  [`Pinset bilan Hexa diskni olib, agar yuzasiga qo'ying`, () => P_().disks, 'hexa'],
  [`Kosacha qopqog'ini yoping`, () => P_().disks && P_().lid === 'closed', 'plateClose'],
  [`Kosachani to'ntarib termostatga qo'ying`, () => P_().where === 'thermo' || P_().incubH > 0, 'toInc'],
  [`37°C da 18–24 soat inkubatsiya qiling`, () => P_().incubH > 0, 'incubate'],
  [`Kosachani termostatdan oling`, () => P_().incubH > 0 && P_().where === 'bench', 'takeOut'],
  [`Zonalarni lineyka bilan o'lchab, sezgirlikni aniqlang`, () => S.f.abxAnswered, 'measure'],
  [`Spirtovkani qalpoqcha bilan o'chiring`, () => S.f.capOff, 'off'],
];
let STEPS = STEPS_GRAM;
// Har bir qadam uchun: hozir AYNAN qaysi narsaga tegish kerak (matn + yonib-o'chadigan nishon)
const TUBES = ['tube0', 'tube1', 'tube2'];
const MIX = () => { const i = S.tubes.findIndex(t => t.sp.length > 1); return i >= 0 ? 'tube' + i : TUBES; };
function guide(i) {
  const R = S.right, L = S.left, sl = S.slide;
  const g = (t, ids) => [t, [].concat(ids || [])];
  const hold = (want, then) => {
    if (R === want) return then;
    if (R === 'loop' && S.loop.dirty) return g(`Avval qovuzloqni alangada cho'g'lantiring`, 'lamp');
    if (R) return g(`Avval qo'ldagi narsaga (${name(R)}) teging — joyiga qaytadi`, R);
    return g(`«${name(want)}» — unga teging, qo'lga olasiz`, want);
  };
  const bottle = b => sl?.where !== 'bridge' ? g(`Oynachani lotokka qo'ying`, R === 'slide' ? 'tray' : 'slide') : hold(b, g(`Endi oynachaga teging — tomiziladi`, 'slide'));
  const flameTube = `Spirtovka alangasiga teging — probirka og'zi kuydiriladi`;
  const tubeOf = sp => 'tube' + S.tubes.findIndex(t => t.sp.length === 1 && t.sp[0] === sp);
  const cultureFlow = (sp, text, target = 'slide') => {
    const lbl = S.tubes.find(t => t.sp.length === 1 && t.sp[0] === sp)?.label;
    if (L == null) {
      if (S.loop.culture?.includes(sp)) return hold('loop', g(text, target));
      if (S.loop.dirty || !S.loop.sterile) return hold('loop', g(`Qovuzloqni alangada cho'g'lantiring`, 'lamp'));
      return R && R !== 'loop' ? hold('loop') : g(`«${lbl}» probirkaga teging — chap qo'lga olinadi`, tubeOf(sp));
    }
    const tb = S.tubes[L];
    if (tb.sp.length !== 1 || tb.sp[0] !== sp || (tb.taken && S.loop.culture?.includes(sp) && tb.flamedClose)) return g(`Probirkaga teging — yopilib joyiga qaytadi`, 'tube' + L);
    if (!tb.taken) return !tb.flamedOpen ? g(flameTube, 'lamp') : hold('loop', S.loop.sterile ? g(`Endi chap qo'ldagi probirkaga teging — kultura olinadi`, 'tube' + L) : g(`Qovuzloqni alangada cho'g'lantiring`, 'lamp'));
    return !tb.flamedClose ? g(flameTube, 'lamp') : g(`Probirkaga teging — yopilib joyiga qaytadi`, 'tube' + L);
  };
  const P = S.plate;
  switch (STEPS[i][2]) {
    case 'lamp': return g(`Spirtovkaga teging`, 'lamp');
    case 'degrease': return !sl ? (R ? hold('x') : g(`Oynachalar qutisiga teging`, 'slidebox')) : hold('slide', g(`Endi spirtovka alangasiga teging`, 'lamp'));
    case 'nacl': return hold('b_nacl', g(`Endi oynachaga teging — tomchi tushadi`, 'slide'));
    case 'ink': return hold('b_ink', g(`Endi oynachaga teging — tush tomchisi tushadi`, 'slide'));
    case 'loop1': return hold('loop', g(`Endi spirtovka alangasiga teging`, 'lamp'));
    case 'tubeOpen': return L == null ? (R && R !== 'loop' ? hold('loop') : g(`«Aralash» probirkaga teging — unda ikki xil bakteriya bor`, MIX())) : g(flameTube, 'lamp');
    case 'culture': return L == null ? g(`«Aralash» probirkaga teging — chap qo'lga olinadi`, MIX()) : hold('loop', g(`Endi chap qo'ldagi probirkaga teging — qovuzloq ichiga kiradi`, 'tube' + L));
    case 'tubeBack': return L == null ? g(`Probirkani qayta oling`, TUBES) : S.tubes[L].flamedClose ? g(`Probirkaga teging — yopilib shtativga qaytadi`, 'tube' + L) : g(flameTube, 'lamp');
    case 'smear': return hold('loop', g(`Endi oynachaga teging — kultura surtiladi`, 'slide'));
    case 'smearInk': return hold('loop', g(`Endi oynachaga teging — kultura tushga aralashtiriladi`, 'slide'));
    case 'loop2': return S.loop.dirty || !S.f.loopSterileAfter
      ? hold('loop', g(`Spirtovka alangasiga teging — qovuzloq cho'g'lantiriladi`, 'lamp'))
      : hold('loop', g(`Qovuzloqqa teging — joyiga qaytadi`, 'loop'));
    case 'spread': return hold('spreader', g(`Endi oynachaga teging — tomchi yupqa yoyiladi (tez bajaring, qurib qolmasin)`, 'slide'));
    case 'dry': return g(`Yuqoridagi 20× tugmasiga teging — surtma tezroq quriydi`, []);
    case 'fix': return hold('slide', g(`Spirtovka alangasiga 3 marta teging`, 'lamp'));
    case 'bridge': return hold('slide', g(`Endi ko'k lotokka teging`, 'tray'));
    case 'cv': return bottle('b_cv');
    case 'lug': return bottle('b_lug');
    case 'alc': return bottle('b_alc');
    case 'fuk': return bottle('b_fuk');
    case 'nbl': return bottle('b_nbl');
    case 'ves': return bottle('b_ves');
    case 'washBlotV': return !hasAfter('water', 'ves') ? hold('wash', g(`Endi oynachaga teging — yuviladi`, 'slide')) : hold('paper', g(`Endi oynachaga teging — quritiladi`, 'slide'));
    case 'wash': return hold('wash', g(`Endi oynachaga teging — yuviladi`, 'slide'));
    case 'washBlot': return !hasAfter('water', 'fuk') ? hold('wash', g(`Endi oynachaga teging — yuviladi`, 'slide')) : hold('paper', g(`Endi oynachaga teging — quritiladi`, 'slide'));
    case 'airDry': return R ? hold('x') : g(`20× tugmasiga teging va suv qurishini kuting`, []);
    case 'stageOil': return sl?.where !== 'stage' ? hold('slide', g(`Endi mikroskopga teging`, 'micro')) : hold('b_oil', g(`Endi oynachaga teging — yog' tomiziladi`, 'slide'));
    case 'view': return R ? hold('x') : g(`Mikroskopga teging — ko'rish oynasi ochiladi`, 'micro');
    case 'off': return R ? hold('x') : g(`Spirtovkaga teging — o'chadi`, 'lamp');
    case 'zpaper': return hold('paper', g(`Endi oynachaga teging — qog'oz surtma ustiga qo'yiladi`, 'slide'));
    case 'cfuk': return hold('b_cfuk', g(`Endi oynachaga teging — fuksin qog'ozga tomiziladi`, 'slide'));
    case 'steam': {
      if (R === 'slide') return g(`Spirtovka alangasiga teging — par hosil bo'lguncha ushlanadi (${S.slide?.steam || 0}/3)`, 'lamp');
      if (R) return hold('x');
      return g(`Oynachaga teging — qo'lga olasiz`, 'slide');
    }
    case 'zpaperOff': {
      if (R !== 'pinset' && S.slide?.where !== 'bridge') return hold('slide', g(`Oynachani lotokdagi ko'prikchaga qo'ying`, 'tray'));
      if (S.slideHot) return g(`Preparat sovishini kuting`, []);
      return hold('pinset', g(`Oynachaga teging — qog'oz olinadi`, 'slide'));
    }
    case 'acid': return hold('b_h2so4', g(`Endi oynachaga teging — kislota tomiziladi`, 'slide'));
    case 'mbl': return hold('b_mbl', g(`Endi oynachaga teging — metilen ko'ki tomiziladi`, 'slide'));
    case 'washBlotZ': return !hasAfter('water', 'mbl') ? hold('wash', g(`Endi oynachaga teging — yuviladi`, 'slide')) : hold('paper', g(`Endi oynachaga teging — quritiladi`, 'slide'));
    case 'streak': {
      if (R !== 'loop') return hold('loop');
      const n = P.streaks.length;
      if (!n) return g(`Kosachaga teging — qopqoq ochilib, 1-sektorga zich shtrix qilinadi`, 'plate');
      if (!P.flamedSince) return g(`Qovuzloqni alangada cho'g'lantiring (sektorlar orasida)`, 'lamp');
      if (S.loop.temp > 150) return g(`Qovuzloq sovishini kuting (2–3 soniya)`, []);
      return g(`Kosachaga teging — ${n + 1}-sektorga shtrix (oldingi sektordan boshlab)`, 'plate');
    }
    case 'plateClose': return R && R !== 'loop' && R !== 'pinset' ? hold('x') : g(`Kosachaga teging — qopqoq yopiladi`, 'plate');
    case 'loopEnd': return S.loop.dirty ? hold('loop', g(`Spirtovka alangasiga teging — qovuzloq zararsizlantiriladi`, 'lamp')) : hold('x');
    case 'toInc': return hold('plate', g(`Termostatga teging — kosacha to'ntarib qo'yiladi`, 'incub'));
    case 'incubate': return g(`Termostatga teging va 18–24 soatni tanlang`, 'incub');
    case 'takeOut': return g(`Termostatdagi kosachaga teging — olinadi`, 'plate');
    case 'study': return R ? hold('x') : g(`Kosachaga teging — lupa bilan koloniyalarni o'rganib, xulosani saqlang`, 'plate');
    case 'pick': return hold('loop', !S.loop.sterile ? g(`Avval qovuzloqni alangada cho'g'lantiring`, 'lamp') : S.loop.temp > 150 ? g(`Qovuzloq sovishini kuting`, []) : g(`Kosachaga teging va ALOHIDA yotgan koloniyani tanlang`, 'plate'));
    case 'slant': return hold('loop', g(`«Qiyshiq GPA» probirkasiga teging — ekiladi`, 'slant'));
    case 'h2o2': return hold('b_h2o2', g(`Endi oynachaga teging — H₂O₂ tomchisi tushadi`, 'slide'));
    case 'catalase': return cultureFlow('ec', `Endi oynachadagi H₂O₂ tomchisiga teging — kultura aralashtiriladi`);
    case 'oxDisks': return hold('pinset', S.pinset.disk ? g(`Oynachaga teging — disk qo'yiladi`, 'slide') : g(`Oksidaza disklari flakoniga teging`, 'oxvial'));
    case 'oxPa': return cultureFlow('pa', `Endi oynachaga teging — 1-diskka surtiladi`);
    case 'oxEc': return cultureFlow('ec', `Endi oynachaga teging — 2-diskka surtiladi`);
    case 'note': return R ? hold('x') : g(`Ish daftariga teging — natijalarni yozing`, 'notebook');
    case 'aSer': {
      if (R !== 'pipette') return R ? hold('x') : g(`Steril pipetkalar qutisiga teging`, 'pipbox');
      if (S.pip.content?.kind === 'serum') return g(`1-probirkaga teging`, 'ptube0');
      if (!S.pip.sterile) return g(`Yangi steril pipetka oling`, 'pipbox');
      return g(`«Pretsipitatsiyalovchi zardob» idishiga teging`, 'pser');
    }
    case 'aNacl': {
      if (R !== 'pipette') return R ? hold('x') : g(`Steril pipetkalar qutisiga teging`, 'pipbox');
      if (S.pip.content?.kind === 'nacl') return g(`2-nazorat probirkasiga teging`, 'ptube1');
      if (!S.pip.sterile) return g(`Yangi steril pipetka oling (zardobdan keyin yangisi)`, 'pipbox');
      return g(`«NaCl 0,9%» shishasiga teging`, 'b_nacl');
    }
    case 'aTilt': return R ? hold('x') : g(`1-probirkaga teging — 45° qiyalatiladi`, 'ptube0');
    case 'aLayer': {
      if (R !== 'pipette') return R ? hold('x') : g(`Steril pipetkalar qutisiga teging`, 'pipbox');
      if (S.pip.content?.kind === 'ext') return g(`1-probirkaga teging — devor bo'ylab asta qatlanadi`, 'ptube0');
      if (!S.pip.sterile) return g(`Yangi steril pipetka oling`, 'pipbox');
      return g(`«Teri termoekstrakti» idishiga teging`, 'pext');
    }
    case 'aUp': return R ? hold('x') : g(`1-probirkaga teging — asta vertikal holatga keltiriladi`, 'ptube0');
    case 'aCtrl': {
      const t = ascT1();
      if (!t.tilted && !t.layered) return R ? hold('x') : g(`2-probirkaga teging — 45° qiyalatiladi`, 'ptube1');
      if (!t.layered) {
        if (R !== 'pipette') return R ? hold('x') : g(`Steril pipetkalar qutisiga teging`, 'pipbox');
        if (S.pip.content?.kind === 'ext') return g(`2-probirkaga teging — qatlanadi`, 'ptube1');
        if (!S.pip.sterile) return g(`Yangi steril pipetka oling`, 'pipbox');
        return g(`«Teri termoekstrakti» idishiga teging`, 'pext');
      }
      return R ? hold('x') : g(`2-probirkaga teging — vertikal holatga keltiriladi`, 'ptube1');
    }
    case 'aWait': return g(`Vaqtni tezlashtiring (5× yoki 20×) — halqa 2 daqiqadan keyin ko'rinadi`, []);
    case 'aRead': return R ? hold('x') : g(`1-probirkaga teging — natija ko'rinadi`, 'ptube0');
    case 'vSalin': {
      const n = (S.vid?.rows || []).filter(r => r && r.salin).length;
      if (R !== 'b_nacl') return R ? hold('x') : g(`«NaCl 0,9%» shishasiga teging`, 'b_nacl');
      return g(`${n + 1}-qatorga teging — eritma quyiladi`, 'vrow' + n);
    }
    case 'vSerum': {
      if (R !== 'pipette') return R ? hold('x') : g(`Steril pipetkalar qutisiga teging`, 'pipbox');
      if (!S.pip.sterile) return g(`Yangi steril pipetka oling`, 'pipbox');
      return g(`«Bemor zardobi» probirkasiga teging`, 'serum');
    }
    case 'vDil': {
      const n = (S.vid?.rows || []).filter(r => r && r.diluted).length;
      if (R !== 'pipette') return R ? hold('x') : g(`Steril pipetkalar qutisiga teging`, 'pipbox');
      if (S.pip.content?.kind === 'serum') return g(`${n + 1}-qatorga teging — 1:50 dan 1:800 gacha suyultiriladi`, 'vrow' + n);
      if (!S.pip.sterile) return g(`Yangi steril pipetka oling (har qatorga yangisi)`, 'pipbox');
      return g(`«Bemor zardobi» probirkasiga teging`, 'serum');
    }
    case 'vAg': {
      const n = (S.vid?.rows || []).filter(r => r && r.ag).length, want = VID_ROWS[n]?.ag;
      if (R === want) return g(`${n + 1}-qatorga teging — har probirkaga tomiziladi`, 'vrow' + n);
      if (R) return hold('x');
      return g(`«${items[want].name}» ampulasiga teging`, want);
    }
    case 'vInc': return R ? hold('x') : S.vid.where === 'thermo' ? g(`Termostatga teging — 24 soat tanlang`, 'incub') : g(`Qator shtativiga teging — termostatga qo'yiladi`, 'vrow0');
    case 'vOut': return R ? hold('x') : g(`Termostatga teging — shtativni olasiz`, 'incub');
    case 'vRead': return R ? hold('x') : g(`Qator shtativiga teging — agglyutinoskop ochiladi`, 'vrow0');
    case 'pipTake': return R && R !== 'pipette' ? hold('x') : g(`Steril pipetkalar qutisiga teging`, 'pipbox');
    case 'phage1': {
      if (R !== 'pipette') return g(`Steril pipetkalar qutisiga teging`, 'pipbox');
      if (!S.pip.content) return S.pip.sterile ? g(`«T4 fagi» probirkasiga teging — 1 ml olinadi`, 'phage') : g(`Yangi steril pipetka oling`, 'pipbox');
      return g(`10⁻¹ probirkasiga teging — quyilib aralashtiriladi`, 'dil0');
    }
    case 'dilSeries': {
      const n = S.dil.filter(t => t?.filled).length;
      if (R !== 'pipette') return g(`Steril pipetkalar qutisiga teging — yangi pipetka`, 'pipbox');
      if (S.pip.content) return g(`10⁻${SUP[S.pip.content.d]} probirkasiga teging`, 'dil' + S.pip.content.d);
      if (!S.pip.sterile) return g(`Yangi steril pipetka oling (har o'tkazishda yangisi)`, 'pipbox');
      return g(`10⁻${SUP[n - 1]} dan 1 ml oling`, 'dil' + (n - 1));
    }
    case 'ecoliAdd': {
      if (R !== 'pipette') return g(`Steril pipetkalar qutisiga teging`, 'pipbox');
      if (S.pip.content) return g(`Yarim suyuq agar probirkasiga teging`, 'soft');
      if (!S.pip.sterile) return g(`Yangi steril pipetka oling`, 'pipbox');
      return g(`«E. coli» suspenziyasiga teging`, 'ecoli');
    }
    case 'phageAdd': {
      if (R !== 'pipette') return g(`Steril pipetkalar qutisiga teging`, 'pipbox');
      if (S.pip.content) return g(`Yarim suyuq agar probirkasiga teging`, 'soft');
      if (!S.pip.sterile) return g(`Yangi steril pipetka oling`, 'pipbox');
      return g(`10⁻⁵ probirkasiga teging — 0,2 ml olinadi (sanash uchun qulay suyultirish)`, 'dil' + (DIL_TARGET - 1));
    }
    case 'pour': return R === 'soft' ? g(`Kosachaga teging — qatlam quyiladi va yoyiladi`, 'plate')
      : R ? hold('x') : g(`Yarim suyuq agar probirkasiga teging — qo'lga olasiz`, 'soft');
    case 'countPlq': return R ? hold('x') : g(`Kosachaga teging — dog'larni teginib sanang`, 'plate');
    case 'lysoLawn': return cultureFlow('ml', `Kosachaga teging — qopqoq ochilib, gazon ekiladi`, 'plate');
    case 'takeDisc': return hold('pinset', S.pinset.temp > 150 ? g(`Pinset sovishini kuting`, []) : g(`Steril disklar kosachasiga teging`, 'discbox'));
    case 'soak': return hold('pinset', g(`«So'lak namunasi» probirkasiga teging — disk namlanadi`, 'saliva'));
    case 'placeDisc': return hold('pinset', g(`Kosachaga teging — disk gazon ustiga qo'yiladi`, 'plate'));
    case 'measureL': return R ? hold('x') : g(`Kosachaga teging — lineyka bilan zonani o'lchang`, 'plate');
    case 'lawnFlow': return cultureFlow('sa', `Kosachaga teging — qopqoq ochilib, gazon usulida ekiladi`, 'plate');
    case 'wait10': return R ? hold('x') : g(`20× tugmasiga teging va 10 daqiqa kuting`, []);
    case 'pinsetFlame': return hold('pinset', g(`Spirtovka alangasiga teging — pinset zararsizlantiriladi`, 'lamp'));
    case 'hexa': return hold('pinset', S.pinset.disk ? g(`Kosachaga teging — qopqoq ochilib, disk agarga qo'yiladi`, 'plate') : S.pinset.temp > 150 ? g(`Pinset sovishini kuting`, []) : g(`Hexa disk qutichasiga teging`, 'abxbox'));
    case 'measure': return R ? hold('x') : g(`Kosachaga teging — lineyka bilan zonalarni o'lchang`, 'plate');
  }
  return g('', []);
}
let guideIds = [];
const RT = r => S.lab === 'burri' && r === 'fuk' ? { ...REAGENTS.fuk, name: `Fuksin (suvli eritma)`, target: [150, 210], show: `3 daqiqa` }
  : S.lab === 'neisser' && r === 'lug' ? { ...REAGENTS.lug, target: [15, 40], show: `20–30 soniya` } : REAGENTS[r];
const fmtT = s => s >= 3600 ? `${Math.floor(s / 3600)} soat ${String(Math.floor(s % 3600 / 60)).padStart(2, '0')} daq` : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function refreshUI() {
  if (S.mode === 'train') {
    let cur = -1, nDone = 0;
    $('stepList').innerHTML = STEPS.map(([t, fn], i) => {
      const done = !!fn(); if (done) nDone++; if (!done && cur < 0) cur = i;
      return `<li class="${done ? 'done' : i === cur ? 'cur' : ''}">${t}</li>`;
    }).join('');
    $('btnShow').classList.toggle('hidden', cur < 0);
    $('stepBody').innerHTML = cur < 0
      ? `<div class="snum"><svg class="ic" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg></div><div class="stxt">Barcha bosqichlar bajarildi — "Yakunlash" tugmasini bosing</div>`
      : `<div class="snum">${cur + 1}<small>/${STEPS.length}</small></div><div class="stxt"><span>Keyingi qadam</span>${STEPS[cur][0]}<em><svg class="ic" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>${guide(cur)[0]}</em></div>`;
    guideIds = cur < 0 ? [] : guide(cur)[1].filter(id => items[id]);
    $('stepNow').style.setProperty('--p', `${nDone / STEPS.length * 100}%`);
  }
  const sl = S.slide;
  $('hands').innerHTML = `<div><span>O'ng qo'l</span><b>${S.right ? name(S.right) : '—'}</b></div><div><span>Chap qo'l</span><b>${S.left != null ? `Probirka: ${S.tubes[S.left].label}` : '—'}</b></div>`
    + (S.right === 'loop' ? `<div><span>Qovuzloq</span><b>${S.loop.temp > 200 ? '<svg class="ic" viewBox="0 0 24 24"><path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-2 1-3.5 2-4.500 0 1.5 1 2.5 2 2.500 0-4 0-7 2-10z"/></svg>cho\'g\'langan' : S.loop.culture ? 'kultura bor' : S.loop.sterile ? 'steril' : 'steril emas'}</b></div>` : '');
  let st = '';
  if (sl) {
    const row = (k, v, cls = '') => `<div><span>${k}</span><b class="${cls}">${v}</b></div>`;
    st += row(`Surtma`, sl.smear ? (sl.wet > 0 ? `nam (${Math.round(sl.wet * 100)}%)` : 'quruq') : sl.liquid === 'nacl' ? 'eritma tomchisi' : sl.liquid === 'ink' ? 'tush tomchisi' : 'yo\'q');
    if (S.lab === 'burri' && sl.smear) st += row(`Yoyilgan`, sl.spread ? 'yupqa' : 'yo\'q', sl.spread ? 'green' : '');
    st += row(`Fiksatsiya`, sl.overheated ? 'kuyib ketgan' : sl.fixed ? 'bajarildi' : sl.smear ? `${sl.passes}/3` : '—', sl.overheated ? 'red' : sl.fixed ? 'green' : '');
    st += row(`Joyi`, { hand: 'qo\'lda', bench: 'stolda', bridge: 'ko\'prikchada', stage: 'mikroskopda' }[sl.where]);
    if (sl.reagent) {
      const R = RT(sl.reagent), el = S.time - sl.rStart, tg = R.target;
      const pct = tg ? Math.min(100, el / tg[1] * 100) : 0;
      const cls = !tg ? '' : el < tg[0] ? 'wait' : el <= tg[1] ? 'good' : 'over';
      st += `<div class="timer ${cls}"><div class="tname">${R.name}</div><div class="tval">${fmtT(el)}</div>`
        + (tg && S.mode === 'train' ? `<div class="tbar"><i style="width:${pct}%"></i><em style="left:${tg[0] / tg[1] * 100}%"></em></div><div class="tgt">Me'yor: ${R.show}</div>` : '') + `</div>`;
    } else if (sl.liquid === 'water') st += row(`Ustida`, 'suv');
    if (sl.oil) st += row(`Immersion yog'`, 'bor');
  }
  $('slideState').innerHTML = st || `<p class="muted">Buyum oynachasi hali olinmagan</p>`;
  $('clock').textContent = fmtT(S.time);
}

// ---------------- "Ko'rsatib ber": joriy qadamni dasturning o'zi bajaradi ----------------
// Faqat mashq rejimida. Kuzatish va xulosa (mikroskop, o'lchash, daftar) talabaning o'ziga qoldiriladi.
const curStep = () => STEPS.findIndex(s => !s[1]());
const openModal = () => [...document.querySelectorAll('.modal')].find(m => !m.classList.contains('hidden'));
const setSpeed = n => document.querySelector(`[data-speed="${n}"]`).click();
const pause = ms => new Promise(res => setTimeout(res, ms));
// Bo'yoq tomizilgan bo'lsa, me'yordagi vaqt o'tguncha kutib turadi (talaba taymerni kuzatadi)
async function demoHold() {
  const sl = S.slide, tg = sl?.reagent && RT(sl.reagent).target;
  if (!tg || S.time - sl.rStart >= (tg[0] + tg[1]) / 2) return;
  toast(`${RT(sl.reagent).name}: ${RT(sl.reagent).show} kutiladi.`);
  setSpeed(20);
  while (!S.demoStop && S.time - sl.rStart < (tg[0] + tg[1]) / 2) await pause(30);
  setSpeed(1);
}
async function showMe() {
  if (S.demo) { S.demoStop = true; $('btnShow').textContent = `To'xtatilmoqda…`; return; }
  let i = curStep();
  if (S.mode !== 'train' || S.busy || S.finished || i < 0) return;
  S.demo = true; S.demoStop = false; S.demoSteps.add(i);
  const scale = S.scale, step = STEPS[i];
  document.body.classList.add('demo'); $('btnShow').innerHTML = `<svg class="ic" viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>To'xtatish`;
  setSpeed(1);
  try {
    await demoHold();
    let fails = 0;
    for (let n = 0; !S.demoStop && !S.finished && !step[1]() && n < 400; n++) {
      if (S.busy) { await pause(50); continue; }
      const [text, ids] = guide(i), id = ids.find(x => items[x]);
      showHover(null); $('hint').textContent = text; $('hint').className = '';
      guideIds = id ? [id] : [];
      if (!id) {
        if (['dry', 'airDry', 'wait10', 'aWait'].includes(step[2])) setSpeed(20);
        await pause(250); continue;
      }
      await pause(800);                                  // talaba qaysi narsa tanlanganini ko'rib ulgursin
      if (S.demoStop) break;
      if (S.right === 'loop' && id !== 'lamp') while (S.loop.temp > 90) await pause(100);
      if (S.right === 'slide' && id === 'lamp') while (S.slide.temp > 80) await pause(100);
      const a = resolve(id);
      if (!a || a.bad) { if (++fails > 5) { toast(a ? a.label : `Bu qadamni o'zingiz bajaring.`, 'warn'); break; } continue; }
      $('hint').textContent = a.label;
      await doAction(a);
      const m = openModal();
      if (m?.id === 'incModal') await incubate(24);
      else if (m) { toast(`Endi o'zingiz kuzatib, xulosani yozing.`, 'ok'); break; }
    }
    if (!S.demoStop) await demoHold();
  } finally {
    S.demo = false; setSpeed(scale);
    document.body.classList.remove('demo'); $('btnShow').innerHTML = `<svg class="ic" viewBox="0 0 24 24"><path d="M7 5v14l11-7z"/></svg>Ko'rsatib ber`;
    showHover(null); refreshUI();
  }
}
$('btnShow').onclick = showMe;

// ---------------- Boshlash / yakunlash ----------------
function setupTubes(exam) {
  let list = ({ burri: BURRI_TUBES, neisser: NEISSER_TUBES, ziehl: ZIEHL_TUBES, lyso: LYSO_TUBES, phage: PHAGE_TUBES, vidal: VIDAL_TUBES, ascoli: ASC_T, cand: CAND_TUBES, ...CULT_TUBES }[S.lab] || TRAIN_TUBES).map(t => ({ ...t }));
  if (exam) { list.sort(() => Math.random() - 0.5); list = list.map((t, i) => ({ ...t, label: `${i + 1}-namuna`, growth: 0xe2cf98 })); }
  S.tubes = list.map(t => ({ ...t, flamedOpen: false, flamedClose: false, taken: false }));
  rack.visible = S.tubes.length > 0;
  S.tubes.forEach((t, i) => {
    const g = makeTube(t.label, t.growth);
    g.position.copy(RACK).add(V(-0.05 + i * 0.05, 0.004, 0));
    reg('tube' + i, `Probirka: ${t.label}`, g);
  });
}
// Laboratoriya ishlari
const LABS = {
  cand: {
    task: `19 laboratoriya ishi: kandidamikozga shubha qilingan bemor ajralmasidan surtma tayyorlash, Gram usulida bo'yash va mikroskopda ko'rish`,
    hide: ['b_ink', 'spreader', 'b_nbl', 'b_ves'],
    quiz: [
      ['ca', `Yirik oval kurtaklanuvchi hujayralar va psevdomitseliy (gram musbat)`, `kandida zamburug'i`],
      ['nf', `Mayda gram musbat kokklar — normal flora`, `og'iz florasi`],
      ['ec', `Gram manfiy tayoqchalar`, `ichak tayoqchasi`],
      ['bs', `Yirik gram musbat tayoqchalar (zanjir)`],
    ],
    names: {
      ca: `Candida albicans — yirik oval blastosporalar, kurtaklanish va psevdomitseliy`,
      nf: `Normal flora — mayda kokklar`,
    },
  },
  gram: {
    task: `1–2 laboratoriya ishi: surtma tayyorlash va Gram usulida bo'yash`,
    hide: ['b_ink', 'spreader', 'b_nbl', 'b_ves'],
    quiz: [['sa', `Gram musbat kokklar, uzum boshiga o'xshash to'plamlar`, `stafilokokk`], ['ec', `Gram manfiy tayoqchalar`, `ichak tayoqchasi`], ['gnc', `Gram manfiy kokklar`], ['bs', `Yirik gram musbat tayoqchalar (zanjir)`]],
    names: { sa: `Staphylococcus aureus — gram musbat kokklar`, ec: `Escherichia coli — gram manfiy tayoqchalar` },
  },
  burri: {
    task: `3 laboratoriya ishi: kapsulani Burri–Gins usulida bo'yash`,
    hide: ['b_cv', 'b_lug', 'b_alc', 'b_nbl', 'b_ves'],
    quiz: [['kp', `Qora fonda rangsiz kapsula bilan o'ralgan qizil tayoqchalar`, `Klebsiella pneumoniae`], ['ec', `Kapsulasiz qizil tayoqchalar`, `ichak tayoqchasi`], ['sa', `Kapsulasiz kokklar to'plami`], ['bs', `Yirik sporali tayoqchalar (zanjir)`]],
    names: { kp: `Klebsiella pneumoniae — kapsulali tayoqchalar`, ec: `Escherichia coli — kapsulasiz tayoqchalar` },
  },
  neisser: {
    task: `4 laboratoriya ishi: volyutin donachalarini Neysser usulida bo'yash`,
    hide: ['b_cv', 'b_alc', 'b_fuk', 'b_ink', 'spreader'],
    quiz: [['cd', `Uchlarida to'q ko'k donachali, V shaklida joylashgan tayoqchalar`, `bo'g'ma qo'zg'atuvchisi`], ['dp', `Donachasiz kalta tayoqchalar, yonma-yon (palisad)`, `difteroid`], ['sa', `Kokklar to'plami`], ['bs', `Yirik sporali tayoqchalar (zanjir)`]],
    names: { cd: `Corynebacterium diphtheriae — volyutin donachali tayoqchalar`, dp: `Difteroid — donachasiz tayoqchalar` },
  },
  ziehl: {
    task: `10 laboratoriya ishi: Sil-Nilsen usulida kislotaga chidamli bakteriyalarni aniqlash`,
    hide: ['b_cv', 'b_lug', 'b_alc', 'b_fuk', 'b_ink', 'b_nbl', 'b_ves', 'spreader', 'b_nacl'],
    // Bu ish uchun zarur: karbolli fuksin, kislota, metilen ko'ki va qog'ozni oladigan pinset
    keep: ['b_cfuk', 'b_h2so4', 'b_mbl', 'pinset'],
    quiz: [['mt', `Ko'k fonda ingichka, biroz egilgan qizil tayoqchalar`, `sil qo'zg'atuvchisi`], ['nf', `Ko'k rangga bo'yalgan kokklar — normal flora`], ['ec', `Qizil gram manfiy yirik tayoqchalar`], ['bs', `Yirik sporali tayoqchalar (zanjir)`]],
    names: { mt: `Mycobacterium tuberculosis — kislotaga chidamli qizil tayoqchalar`, nf: `Normal flora — ko'k kokklar` },
  },
  ascoli: {
    task: `13 laboratoriya ishi: Askoli halqali termopretsipitatsiya reaksiyasi (kuydirgi)`,
    show: ['pipbox', 'pipette', 'pser', 'pext', 'b_nacl', 'ptube0', 'ptube1'],
    quiz: [], names: {},
  },
  vidal: {
    task: `12 laboratoriya ishi: yuqumli kasalliklarga serologik tashxis — kengaytirilgan aglyutinatsiya (Vidal) reaksiyasi`,
    show: ['pipbox', 'pipette', 'serum', 'dg_ty', 'dg_pa', 'dg_pb', 'incub', 'b_nacl', 'vrow0', 'vrow1', 'vrow2'],
    quiz: [], names: {},
  },
  phage: {
    task: `9 laboratoriya ishi: T4 bakteriofagi titrini qatlamli agar usulida aniqlash`,
    show: ['plate', 'incub', 'pipbox', 'pipette', 'phage', 'ecoli', 'soft', 'dil0', 'dil1', 'dil2', 'dil3', 'dil4', 'dil5'],
    quiz: [], names: {},
  },
  lyso: {
    task: `11 laboratoriya ishi: so'lakda lizotsim faolligini qog'ozli disk usulida aniqlash`,
    show: ['plate', 'incub', 'pinset', 'discbox', 'saliva'], quiz: [], names: {},
  },
  culture: { task: `5–6 laboratoriya ishi: shtrix usulida ekish, koloniyalar va toza kultura`, show: ['plate', 'incub', 'slant'], quiz: [], names: {} },
  biochem: { task: `7 laboratoriya ishi: katalaza va oksidaza testlari`, show: ['slidebox', 'slide', 'tray', 'b_h2o2', 'oxvial', 'pinset', 'notebook'], quiz: [], names: {} },
  abx: { task: `8 laboratoriya ishi: antibiotiklarga sezgirlik (disk-diffuziya, Hexa disk)`, show: ['plate', 'incub', 'pinset', 'abxbox'], quiz: [], names: {} },
};
function pickLab(lab) {
  S.lab = lab;
  document.querySelectorAll('[data-lab]').forEach(b => b.classList.toggle('on', b.dataset.lab === lab));
}
document.querySelectorAll('[data-lab]').forEach(b => b.onclick = () => pickLab(b.dataset.lab));
function start(mode) {
  S.mode = mode;
  const lab = LABS[S.lab];
  STEPS = { burri: STEPS_BURRI, neisser: STEPS_NEISSER, ziehl: STEPS_ZIEHL, lyso: STEPS_LYSO, phage: STEPS_PHAGE, vidal: STEPS_VIDAL, ascoli: STEPS_ASC, culture: STEPS_CULTURE, biochem: STEPS_BIOCHEM, abx: STEPS_ABX }[S.lab] || STEPS_GRAM;
  const EXTRA = ['plate', 'incub', 'slant', 'pinset', 'abxbox', 'oxvial', 'b_h2o2', 'notebook', 'discbox', 'saliva', 'b_cfuk', 'b_h2so4', 'b_mbl',
    'pipbox', 'pipette', 'phage', 'ecoli', 'soft', ...Array.from({ length: DILN }, (_, i) => 'dil' + i),
    'serum', 'dg_ty', 'dg_pa', 'dg_pb', 'vrow0', 'vrow1', 'vrow2', 'pser', 'pext', 'ptube0', 'ptube1'];
  if (S.lab === 'lyso') S.lysoAct = newLysoAct();
  if (S.lab === 'phage') { S.phageTiter = newPhageTiter(); S.dil = []; S.soft = null; }
  dilRack.visible = S.lab === 'phage';
  prack.visible = S.lab === 'ascoli';
  if (S.lab === 'ascoli') {
    S.ascCase = newAscCase();
    S.asc = { tubes: [] };
    ascTubes.forEach((o, i) => {
      o.g.rotation.z = 0; o.base.visible = o.top.visible = o.ring.visible = false;
      o.base.material.color.setHex(0xe2d6aa); o.top.scale.y = 1;
    });
  }
  vrack.visible = S.lab === 'vidal';
  if (S.lab === 'vidal') {
    S.vidCase = newVidalCase();
    S.vid = { rows: [], incubH: 0, where: 'bench' };
    vrack.position.copy(VID_POS);
    vidTubes.forEach(row => row.forEach(t => { t.liq.visible = false; t.liq.scale.y = 1; t.liq.material.color.setHex(0xd6e8f2); }));
  }
  const keep = lab.keep || [];
  const hideIds = (lab.show ? Object.keys(items).filter(id => !id.startsWith('tube') && !['lamp', 'loop'].includes(id) && !lab.show.includes(id)) : [...lab.hide, ...EXTRA])
    .filter(id => !keep.includes(id));
  petriDeco.forEach(p => p.visible = !(lab.show || []).includes('plate'));
  hideIds.forEach(id => { items[id].obj.visible = false; const k = roots.indexOf(items[id].obj); if (k >= 0) roots.splice(k, 1); });
  renderer.shadowMap.needsUpdate = true; shadowT = 0.6;
  document.querySelector('header .task').textContent = lab.task;
  $('mQuiz').innerHTML = lab.quiz.map(([v, t, gn]) => `<label><input type="checkbox" value="${v}"> ${t}${gn ? `<span class="gname muted"> (${gn})</span>` : ''}</label>`).join('');
  setupTubes(mode === 'exam');
  document.body.classList.toggle('exam', mode === 'exam');
  $('modeTag').textContent = mode === 'exam' ? `Imtihon` : `Mashq`;
  if (mode === 'exam') $('stepList').innerHTML = `<li class="muted">Imtihon rejimida bosqichlar ko'rsatilmaydi. Ishni xotiradan bajaring — xatolar natijada ko'rsatiladi.</li>`;
  document.querySelectorAll('#mQuiz .gname').forEach(e => e.style.display = mode === 'exam' ? 'none' : '');
  $('startModal').classList.add('hidden');
  refreshUI();
}
$('btnTrain').onclick = () => start('train');
$('btnExam').onclick = () => start('exam');
document.querySelectorAll('[data-speed]').forEach(b => b.onclick = () => {
  S.scale = +b.dataset.speed;
  document.querySelectorAll('[data-speed]').forEach(x => x.classList.toggle('on', x === b));
});
document.body.classList.toggle('clean', localStorage.getItem('mikrolab_clean') === '1');
$('btnUi').onclick = () => localStorage.setItem('mikrolab_clean', document.body.classList.toggle('clean') ? '1' : '0');
$('btnSteps').onclick = () => $('steps').classList.toggle('hidden');
$('stepsClose').onclick = () => $('steps').classList.add('hidden');
$('btnRestart').onclick = () => location.reload();
$('btnFinish').onclick = () => {
  if (S.lamp) violate('lampOn', `Spirtovka o'chirilmay qoldi.`, true);
  if (S.plate.lid === 'open') S.plate.airMin += (S.time - S.plate.openT) / 60;
  const res = ({ culture: scoreCulture, biochem: scoreBiochem, abx: scoreAbx, ziehl: scoreZiehl, lyso: scoreLyso, phage: scorePhage, vidal: scoreVidal, ascoli: scoreAscoli }[S.lab] || scoreRun)(S);
  S.finished = true;
  const groups = [...new Set(res.rows.map(r => r.group))];
  const grade = res.total >= 86 ? `A'lo` : res.total >= 71 ? `Yaxshi` : res.total >= 55 ? `Qoniqarli` : `Qoniqarsiz`;
  $('resTotal').innerHTML = `<b>${res.total}</b><span>/ 100 ball · ${grade}</span>`;
  $('resRows').innerHTML = groups.map(g => {
    const rs = res.rows.filter(r => r.group === g), got = rs.reduce((a, r) => a + r.got, 0), max = rs.reduce((a, r) => a + r.max, 0);
    return `<h4>${g} <span>${Math.round(got)}/${max}</span></h4>` + rs.map(r => `<div class="rrow ${r.got >= r.max ? 'ok' : r.got > 0 ? 'part' : 'no'}"><span>${r.text}</span><b>${+r.got.toFixed(1)}/${r.max}</b></div>`).join('');
  }).join('');
  const names = LABS[S.lab].names;
  $('resExplain').innerHTML = `<h4>Preparat nega shunday ko'rindi</h4><ul>${res.explain.map(x => `<li>${x}</li>`).join('')}</ul>`
    + (res.truth.length ? `<p class="truth">Preparatdagi bakteriyalar: <b>${res.truth.map(t => names[t]).join('; ')}</b></p>` : '')
    + (S.viol.length ? `<h4>Qayd etilgan xatolar</h4><ul class="viol">${S.viol.map(v => `<li class="${v.safety ? 'safety' : ''}">${v.msg}</li>`).join('')}</ul>` : '');
  const stu = { name: $('stuName').value.trim() || `Noma'lum talaba`, group: $('stuGroup').value.trim() };
  const when = new Date();
  $('resWho').innerHTML = `<b>${esc(stu.name)}</b>${stu.group ? ` · ${esc(stu.group)}-guruh` : ''} · ${LABS[S.lab].task} · ${S.mode === 'exam' ? 'imtihon' : 'mashq'} · ${when.toLocaleString('uz-UZ')} · lab vaqti ${fmtT(S.time)}${S.demoSteps.size ? ` · <b>ko'rsatib berilgan qadamlar: ${S.demoSteps.size}</b>` : ''}`;
  if (!S.saved) {
    S.saved = true;
    const J = loadJ();
    J.unshift({ t: when.toISOString(), name: stu.name, group: stu.group, lab: S.lab, mode: S.mode, total: res.total, grade, dur: Math.round(S.time), demo: S.demoSteps.size, errors: S.viol.map(v => v.msg) });
    try { localStorage.setItem('mikrolab_journal', JSON.stringify(J.slice(0, 2000))); } catch (e) {}
  }
  document.querySelectorAll('.print-me').forEach(e => e.classList.remove('print-me'));
  $('resultModal').classList.add('print-me');
  $('resultModal').classList.remove('hidden');
};
// ---------------- Kosacha ko'rish oynasi, daftar, termostat ----------------
const plateView = new PlateView();
document.querySelectorAll('[data-hours]').forEach(b => b.onclick = () => incubate(+b.dataset.hours));
$('incCancel').onclick = () => $('incModal').classList.add('hidden');
$('vidClose').onclick = () => $('vidModal').classList.add('hidden');
$('ascClose').onclick = () => { $('ascModal').classList.add('hidden'); clearInterval(ascTimer); };
$('pClose').onclick = () => { plateView.close(); refreshUI(); };
// ---------- Askoli natijasi (13-ish) ----------
let ascTimer = null;
function openAscoli() {
  const ans = S.ascAns || { verdict: null, readT: null };
  S.ascAns = ans;
  $('ascModal').classList.remove('hidden');
  const cv = $('acv'), g = cv.getContext('2d');
  const age = () => Math.max(0, S.time - (S.asc.tubes[0]?.layerT || S.time));
  const upd = () => {
    drawAscoli(g, S, cv.width, cv.height);
    const el = $('ascAge'); if (el) el.textContent = fmtT(age());
    document.querySelectorAll('#ascSide .aans').forEach(b => b.classList.toggle('on', b.dataset.k === ans.verdict));
  };
  $('ascSide').innerHTML = `<h3>Reaksiya natijasi</h3>
    <p class="muted">Zardob va termoekstrakt chegarasida oq halqa bor-yo'qligiga qarang. Nazorat probirkasida halqa bo'lmasligi kerak.</p>
    <p>Qatlangandan beri: <b id="ascAge">—</b></p>
    <p class="muted small">Halqa 2 daqiqadan keyin ko'rinadi, 15 daqiqadan keyin nospetsifik loyqalanish boshlanadi.</p>
    <p>Xulosa:</p>
    <div class="vbtns">${ASC_ANSWERS.map(a => `<button class="btn aans" data-k="${a.key}">${a.label}</button>`).join('')}</div>
    <button class="btn pri" id="ascSave">Natijani saqlash</button>`;
  document.querySelectorAll('#ascSide .aans').forEach(b => b.onclick = () => { ans.verdict = b.dataset.k; upd(); });
  $('ascSave').onclick = () => {
    if (!ans.verdict) { toast(`Avval xulosani tanlang.`, 'warn'); return; }
    ans.readT = age();
    S.f.ascAnswered = true; toast(`Natija saqlandi.`, 'ok'); refreshUI();
  };
  upd();
  clearInterval(ascTimer);
  ascTimer = setInterval(() => { if ($('ascModal').classList.contains('hidden')) { clearInterval(ascTimer); return; } upd(); }, 500);
}
// ---------- Agglyutinoskop (12-ish) ----------
let vidLay = null;
function drawVid() {
  const cv = $('vcv'), g = cv.getContext('2d');
  vidLay = drawVidal(g, S, cv.width, cv.height);
}
function openVidal() {
  const ans = S.vidAns || { rows: [null, null, null], verdict: null };
  S.vidAns = ans;
  $('vidModal').classList.remove('hidden');
  drawVid();
  const upd = () => {
    VID_ROWS.forEach((r, ri) => {
      const el = $('vt' + ri);
      if (el) el.textContent = ans.rows[ri] != null ? fmtDil(ans.rows[ri]) : '—';
    });
    document.querySelectorAll('#vidSide .vans').forEach(b => b.classList.toggle('on', b.dataset.k === ans.verdict));
    drawVid();
  };
  $('vidSide').innerHTML = `<h3>Agglyutinoskop</h3>
    <p class="muted">Har qatorda aglyutinatsiya (4+ yoki 3+) bergan <b>eng yuqori suyultirish</b> probirkasiga teging — o'sha qatorning titri.</p>
    ${VID_ROWS.map((r, ri) => `<p>${r.label}: <b id="vt${ri}">—</b></p>`).join('')}
    <p class="muted small">4+ va 3+ — musbat, 2+ va undan past — manfiy. Nazorat probirkasida aglyutinatsiya bo'lmasligi kerak.</p>
    <p>Xulosa:</p>
    <div class="vbtns">${VID_ANSWERS.map(a => `<button class="btn vans" data-k="${a.key}">${a.label}</button>`).join('')}</div>
    <p class="muted small">Diagnostik titr — 1:${DIAG_TITER} va undan yuqori.</p>
    <button class="btn pri" id="vSave">Natijani saqlash</button>`;
  document.querySelectorAll('#vidSide .vans').forEach(b => b.onclick = () => { ans.verdict = b.dataset.k; upd(); });
  $('vSave').onclick = () => {
    if (!ans.verdict) { toast(`Avval xulosani tanlang.`, 'warn'); return; }
    S.f.vidAnswered = true; toast(`Natija saqlandi.`, 'ok'); refreshUI();
  };
  const cv = $('vcv');
  cv.onpointerup = e => {
    const b = cv.getBoundingClientRect();
    const h = vidHit((e.clientX - b.left) * cv.width / b.width, (e.clientY - b.top) * cv.height / b.height, vidLay);
    if (!h || h.i === VID_N - 1) return;
    ans.rows[h.ri] = ans.rows[h.ri] === h.i ? null : h.i;
    upd();
  };
  upd();
}
function openPlate(mode) {
  const P = S.plate, side = $('pSide'), train = S.mode === 'train';
  if (mode === 'phage') {
    const o = P.overlay || {}, conf = o.confluent;
    const upd = () => {
      const n = (P.plaques || []).filter(q => q.marked).length;
      const el = $('pCount'); if (el) el.textContent = n;
      const t = phageTiter(n, o.d || 0), tt = $('pTiter');
      if (tt) tt.textContent = n ? fmtTiter(t) : '—';
      return n;
    };
    side.innerHTML = `<h3>Fag titrini aniqlash</h3>
      ${conf ? `<p class="badc">Uzluksiz lizis: dog'lar qo'shilib ketgan, sanab bo'lmaydi. Kuchliroq suyultirishdan ekish kerak edi.</p>`
        : `<p class="muted">Har bir yumaloq shaffof dog'ga teging — u belgilanadi va sanaladi.</p>`}
      <p>Ekilgan suyultirish: <b>10⁻${SUP[(o.d || 1) - 1] || o.d}</b> · hajm: <b>${PLATE_VOL} ml</b></p>
      <p>Belgilangan dog'lar: <b id="pCount">0</b></p>
      <p class="muted small">Titr = dog'lar soni ÷ ${PLATE_VOL} ml × 10<sup>${o.d || 0}</sup> (suyultirish qaytarmasi)</p>
      <p>Hisoblangan titr: <b id="pTiter">—</b></p>
      <button class="btn pri" id="pSave">Natijani saqlash</button>`;
    $('pSave').onclick = () => {
      const n = upd();
      if (!conf && !n) { toast(`Avval dog'larni teginib sanang.`, 'warn'); return; }
      S.phageAns = { count: n, titer: phageTiter(n, o.d || 0) };
      S.f.phageAnswered = true; toast(`Natija saqlandi.`, 'ok');
    };
    plateView.open(P, 'phage', () => upd());
    return;
  }
  if (mode === 'lyso') {
    const A = S.lysoAns ? { ...S.lysoAns } : {};
    side.innerHTML = `<h3>Lizotsim faolligi</h3><p class="muted">Lineykani sudrab, o'sishdan to'xtagan shaffof zonaning diametrini o'lchang.</p>
      <div class="rrot"><button class="btn" data-rot="-1"><svg class="ic" viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/></svg>Burish</button><button class="btn" data-rot="1"><svg class="ic" viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-3-6.700L21 8M21 3v5h-5"/></svg>Burish</button></div>
      <label class="zrow">Zona diametri: <input id="lZone" type="number" min="0" max="40" step="0.5" value="${A.zone ?? ''}"> mm</label>
      <p class="muted small">Standart jadval bo'yicha lizotsim miqdorini tanlang:</p>
      <div class="sir" data-k="mg">${LYSO_STD.map(b => `<button data-v="${b.mg}" class="${A.mg === b.mg ? 'on' : ''}">${b.mg}</button>`).join('')}</div>
      <table class="abxt"><tr><th>Zona (mm)</th><th>Lizotsim</th></tr>${LYSO_STD.map(b => `<tr><td>${b.hi > 90 ? `${b.lo} dan yuqori` : `${b.lo}–${b.hi}`}</td><td>${b.mg} mg%</td></tr>`).join('')}</table>
      <button class="btn pri" id="pSave">Natijani saqlash</button>`;
    side.querySelectorAll('[data-rot]').forEach(b => b.onclick = () => plateView.rotate(+b.dataset.rot * Math.PI / 12));
    side.querySelectorAll('.sir button').forEach(b => b.onclick = () => { A.mg = +b.dataset.v; b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); });
    $('pSave').onclick = () => {
      const z = parseFloat($('lZone').value);
      if (!(z > 0) || A.mg == null) { toast(`Zona diametrini kiriting va jadvaldan mg% ni tanlang.`, 'warn'); return; }
      S.lysoAns = { zone: z, mg: A.mg }; S.f.lysoAnswered = true; toast(`Natija saqlandi.`, 'ok');
    };
  } else if (mode === 'abx') {
    const ans = S.abxAns ? { ...S.abxAns } : {};
    side.innerHTML = `<h3>Antibiotiklarga sezgirlik</h3><p class="muted">Lineykani sudrab zona diametrini o'lchang. Barmoq bilan bossangiz — lupa.</p>
      <div class="rrot"><button class="btn" data-rot="-1"><svg class="ic" viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/></svg>Burish</button><button class="btn" data-rot="1"><svg class="ic" viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-3-6.700L21 8M21 3v5h-5"/></svg>Burish</button></div>
      <table class="abxt"><tr><th>Disk</th><th>R ≤</th><th>S ≥</th><th>Natija</th></tr>${ABX.map(a => `<tr><td><b>${a.id}</b> ${a.name}</td><td>${a.r}</td><td>${a.s}</td><td class="sir" data-id="${a.id}">${['S', 'I', 'R'].map(v => `<button data-v="${v}" class="${ans[a.id] === v ? 'on' : ''}">${v}</button>`).join('')}</td></tr>`).join('')}</table>
      <p class="muted small">S — sezgir, I — o'rtacha, R — chidamli (mm, zona diametri)</p><button class="btn pri" id="pSave">Natijani saqlash</button>`;
    side.querySelectorAll('[data-rot]').forEach(b => b.onclick = () => plateView.rotate(+b.dataset.rot * Math.PI / 12));
    side.querySelectorAll('.sir button').forEach(b => b.onclick = () => { const id = b.parentNode.dataset.id; ans[id] = b.dataset.v; b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); });
    $('pSave').onclick = () => { S.abxAns = ans; S.f.abxAnswered = true; toast(`Natija saqlandi.`, 'ok'); };
  } else if (mode === 'pick') {
    side.innerHTML = `<h3>Toza kultura olish</h3><p>Qovuzloq qo'lingizda. <b>Alohida yotgan</b> (boshqalariga tegmagan) koloniyaga teging.</p><p class="muted">Barmoq bilan bosib turing — lupa ochiladi.</p><div id="pInfo"></div>`;
  } else {
    const A = S.plateAns || {};
    side.innerHTML = `<h3>Kultural xususiyatlar</h3><p class="muted">Barmoq bilan bosib turing — lupa. Koloniyaga tegsangiz, o'lchami ko'rsatiladi.</p><div id="pInfo"></div>
      <div class="pq">${[['iso', `Alohida (izolyatsiyalangan) koloniyalar hosil bo'lgan`], ['sa', `Oltin-sariq, qavariq, yaltiroq mayda koloniyalar`, `S. aureus`], ['ec', `Kulrang-oq, nam, yassiroq o'rtacha koloniyalar`, `E. coli`], ['contam', `Begona koloniyalar (mog'or, quruq burishgan)`]]
        .map(([v, t, n]) => `<label><input type="checkbox" value="${v}" ${A[v] ? 'checked' : ''}> ${t}${n && train ? `<span class="muted"> (${n})</span>` : ''}</label>`).join('')}</div>
      <button class="btn pri" id="pSave">Xulosani saqlash</button>`;
    $('pSave').onclick = () => { const a = {}; side.querySelectorAll('.pq input').forEach(i => a[i.value] = i.checked); S.plateAns = a; S.f.plateAnswered = true; toast(`Xulosa saqlandi.`, 'ok'); };
  }
  plateView.open(P, mode === 'lyso' ? 'lyso' : mode, c => {
    const info = $('pInfo');
    const d = (c.r * 2).toFixed(1);
    if (mode === 'pick') {
      if (S.loop.temp > 120) { sfx('sizzle'); violate('hotColony', `Qizigan qovuzloq koloniyaga tegib uni kuydirdi — avval soviting.`); }
      S.picked = c; S.f.colonyPicked = true; S.loop.culture = [c.sp]; S.loop.dirty = true; S.loop.sterile = false;
      if (info) info.innerHTML = `<p class="${c.iso ? 'okc' : 'badc'}">${c.iso ? `Alohida koloniya olindi (≈${d} mm).` : `Bu koloniya boshqalarga tegib turibdi — toza kultura kafolatlanmaydi.`}</p>`;
      setTimeout(() => { plateView.close(); refreshUI(); }, 900);
    } else if (info) info.innerHTML = `<p>Tanlangan koloniya: ≈ <b>${d} mm</b>${c.iso ? ', alohida' : ', boshqalarga tegib turibdi'}.</p>`;
  });
}
function openNote() {
  const N = S.noteAns ? { ...S.noteAns } : {};
  $('noteRows').innerHTML = [['cat', `Katalaza (H₂O₂ tomchisi)`], ['ox1', `Oksidaza — 1-disk`], ['ox2', `Oksidaza — 2-disk`]]
    .map(([k, t]) => `<div class="nrow"><span>${t}</span><span class="sir" data-k="${k}">${['+', '-'].map(v => `<button data-v="${v}" class="${N[k] === v ? 'on' : ''}">${v === '+' ? 'musbat (+)' : 'manfiy (−)'}</button>`).join('')}</span></div>`).join('');
  $('noteRows').querySelectorAll('button').forEach(b => b.onclick = () => { N[b.parentNode.dataset.k] = b.dataset.v; b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); });
  $('noteSave').onclick = () => { S.noteAns = N; S.f.noteSaved = true; $('noteModal').classList.add('hidden'); toast(`Natijalar daftarga yozildi.`, 'ok'); refreshUI(); };
  $('noteModal').classList.remove('hidden');
}
$('noteClose').onclick = () => $('noteModal').classList.add('hidden');

// ---------------- O'qituvchi uchun: natijalar jurnali ----------------
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const LAB_SHORT = { gram: `1–2 · Gram`, burri: `3 · Burri–Gins`, neisser: `4 · Neysser`, ziehl: `10 · Sil-Nilsen`, lyso: `11 · Lizotsim`, phage: `9 · Fag titri`, vidal: `12 · Vidal`, ascoli: `13 · Askoli`, cand: `19 · Kandidamikoz`, culture: `5–6 · Ekish, koloniyalar`, biochem: `7 · Katalaza/oksidaza`, abx: `8 · Antibiotiklar` };
function loadJ() { try { return JSON.parse(localStorage.getItem('mikrolab_journal') || '[]'); } catch (e) { return []; } }
function showJournal() {
  const J = loadJ();
  $('journal').innerHTML = J.length ? `<table><tr><th>Sana</th><th>Talaba</th><th>Guruh</th><th>Ish</th><th>Rejim</th><th>Xatolar</th><th>Ko'rsatildi</th><th>Ball</th></tr>`
    + J.map(r => `<tr><td>${new Date(r.t).toLocaleString('uz-UZ')}</td><td>${esc(r.name)}</td><td>${esc(r.group || '')}</td><td>${LAB_SHORT[r.lab] || r.lab}</td><td>${r.mode === 'exam' ? 'imtihon' : 'mashq'}</td><td>${r.errors.length}</td><td>${r.demo || 0}</td><td class="n">${r.total} · ${r.grade}</td></tr>`).join('') + `</table>`
    : `<p class="muted">Hali natija yo'q.</p>`;
  document.querySelectorAll('.print-me').forEach(e => e.classList.remove('print-me'));
  $('journalModal').classList.add('print-me');
  $('journalModal').classList.remove('hidden');
}
$('btnJournal').onclick = showJournal;
$('jClose').onclick = () => $('journalModal').classList.add('hidden');
$('jClear').onclick = () => { if (confirm(`Jurnaldagi barcha natijalar o'chirilsinmi?`)) { localStorage.removeItem('mikrolab_journal'); showJournal(); } };
$('jCsv').onclick = () => {
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['Sana', 'Talaba', 'Guruh', 'Ish', 'Rejim', 'Ball', 'Baho', 'Davomiyligi (s)', 'Xatolar', "Ko'rsatib berilgan qadamlar"]]
    .concat(loadJ().map(r => [new Date(r.t).toLocaleString('uz-UZ'), r.name, r.group, LAB_SHORT[r.lab] || r.lab, r.mode === 'exam' ? 'imtihon' : 'mashq', r.total, r.grade, r.dur, r.errors.join(' | '), r.demo || 0]));
  const blob = new Blob(['\ufeff' + rows.map(r => r.map(q).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `mikrolab-natijalar-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
};
// ismni eslab qolish
try { $('stuGroup').value = localStorage.getItem('mikrolab_group') || ''; } catch (e) {}
$('stuGroup').onchange = () => { try { localStorage.setItem('mikrolab_group', $('stuGroup').value); } catch (e) {} };
$('resClose').onclick = () => { $('resultModal').classList.add('hidden'); };

// ---------------- Asosiy sikl ----------------
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const gtao = new GTAOPass(scene, camera, 1, 1);
gtao.updateGtaoMaterial({ radius: 0.035, distanceExponent: 1.4, thickness: 0.6, scale: 1.2, samples: 12 });
gtao.blendIntensity = 0.9;
// shisha, alanga va zarrachalar AO hisobiga kirmasin
gtao.overrideVisibility = function () {
  const cache = this._visibilityCache;
  this.scene.traverse(o => { cache.set(o, o.visible); if (o.isPoints || o.isLine || o.isSprite || (o.material && (o.material.transparent || o.material.transmission > 0 || o.material.isShaderMaterial))) o.visible = false; });
};
composer.addPass(gtao);
composer.addPass(new OutputPass());
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
  // tor ekranda kamerani uzoqlashtirish
  const dir = camera.position.clone().sub(controls.target).normalize();
  const dist = 0.94 * Math.max(1, 1.75 / camera.aspect);
  camera.position.copy(controls.target).addScaledVector(dir, Math.min(dist, 1.2));
}
addEventListener('resize', resize); resize();
// Haddan oq yuzalarni tabiiy kulrang-oqqa tushirish (real oq plastmassa/qog'oz ~80% qaytaradi)
{ const seen = new Set();
  scene.traverse(o => [].concat(o.material || []).forEach(m => {
    if (seen.has(m) || !m.color || m.isShaderMaterial || m.isSpriteMaterial || m === M.glass || (m.emissiveIntensity > 0.5)) return;
    seen.add(m); const c = m.color, l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
    if (l > 0.78 && !m.transparent) { c.multiplyScalar(0.8 / l * (m.map ? 0.95 : 1)); m.roughness = Math.max(m.roughness ?? 0.5, 0.45); }
  })); }
// Moslashuvchan sifat: kuchsiz kompyuterda AO o'chadi, piksel zichligi pasayadi
function benchFrame() {
  const gl = renderer.getContext(), px = new Uint8Array(4);
  composer.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const t = performance.now();
  for (let i = 0; i < 5; i++) composer.render();
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  return (performance.now() - t) / 5;
}
setTimeout(() => {
  if (benchFrame() <= 22) return;
  gtao.enabled = false;
  if (benchFrame() <= 18) return;
  // yengil shisha: transmission o'rniga shaffof aks
  Object.assign(M.glass, { transmission: 0, transparent: true, opacity: 0.07, depthWrite: false, envMapIntensity: 0.6, color: new THREE.Color(0xb8c8cc), side: THREE.FrontSide }); M.glass.needsUpdate = true;
  if (benchFrame() > 22) { renderer.setPixelRatio(1); resize(); }
}, 1200);
const clock = new THREE.Clock();
// Fon rejimida (yashirin oyna) rAF to'xtaydi — harakatlar osilib qolmasligi uchun taymer bilan davom etadi
let framePending = false;
function nextFrame() {
  if (framePending) return;
  framePending = true;
  let done = false;
  const run = () => { if (done) return; done = true; framePending = false; frame(); };
  requestAnimationFrame(run);
  setTimeout(run, 120);   // oyna fonda bo'lsa rAF to'xtaydi — harakat osilib qolmaydi
}
let uiT = 0;
const tmpC = new THREE.Color();
function frame() {
  const dt = Math.min(0.05, clock.getDelta()), t = clock.elapsedTime;
  const simDt = S.finished ? 0 : dt * S.scale;
  S.time += simDt;
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i]; tw.t += dt; const k = Math.min(1, tw.t / tw.dur);
    tw.fn(k); if (k >= 1) { tweens.splice(i, 1); tw.res(); }
  }
  if (S.right && !S.busy && !S.demo) {
    const it = items[S.right];
    const target = follow.clone().sub(it.tip.clone().multiplyScalar(it.obj.userData.base ?? it.obj.scale.x).applyQuaternion(it.heldQ));
    it.obj.position.lerp(target, 0.22);
    it.obj.quaternion.slerp(it.heldQ, 0.2);
  }
  if (touchSel && performance.now() - touchSelT > 6000) touchSel = null;
  // Ko'rsatilgan predmet biroz kattalashadi
  for (const id in items) {
    const o = items[id].obj; if (o.userData.base === undefined) o.userData.base = o.scale.x;
    // Tanlangan va qo'ldagi narsa "miltillaydi" — talaba uning olinganiga ishonch hosil qiladi
    const blink = 0.5 + 0.5 * Math.sin(performance.now() / 150);
    const k = o.userData.base * (S.right === id ? 1.03 + 0.045 * blink
      : touchSel === id && !S.busy ? 1.1 + 0.07 * blink
      : hoverOn === id && S.right !== id && !S.busy ? 1.1
      : S.mode === 'train' && guideIds.includes(id) && S.right !== id && !S.busy ? 1.04 + 0.04 * Math.sin(performance.now() / 180) : 1);
    o.scale.setScalar(o.scale.x + (k - o.scale.x) * 0.25);
  }
  // Fizika: qovuzloq sovishi, oynacha harorati, surtmaning qurishi
  S.loop.temp = 20 + (S.loop.temp - 20) * Math.exp(-dt / 2.2);
  const glow = clamp((S.loop.temp - 380) / 520, 0, 1);
  wireMat.emissiveIntensity = glow * 2.2; wireMat.emissive.setHSL(0.03 + glow * 0.05, 1, 0.5);
  const sl = S.slide;
  if (sl) {
    sl.temp = 20 + (sl.temp - 20) * Math.exp(-dt / 6);
    if (sl.smear && sl.wet > 0 && !sl.liquid && !sl.reagent) sl.wet = Math.max(0, sl.wet - simDt / 60);
    if (sl.liquid === 'water' && !sl.reagent) { sl.wetT = (sl.wetT || 0) + simDt; if (sl.wetT > 90) sl.liquid = null; }
    // ko'rinish
    if (sl.smear) {
      const hist = sl.hist.concat(sl.reagent ? [{ r: sl.reagent, dur: S.time - sl.rStart }] : []);
      const cols = S.lab === 'neisser' ? neisserColors(hist, sl.overheated) : speciesColors(hist, sl.overheated), sp = [...sl.smear].filter(x => x !== 'bs');
      let r = 0, g = 0, b = 0, a = 0;
      sp.forEach(k => { const c = cols[k]; r += c.r; g += c.g; b += c.b; a += c.a; });
      r /= sp.length; g /= sp.length; b /= sp.length; a /= sp.length;
      if (a < 0.2) smearMat.color.setRGB(0.88, 0.85, 0.76, THREE.SRGBColorSpace);
      else smearMat.color.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
      smearMat.opacity = sl.washedAway ? 0.12 : 0.35 + 0.5 * Math.max(a, 0.2) + (sl.wet > 0 ? 0.1 : 0);
      if (sl.inkMixed) { smearMat.color.setRGB(0.09, 0.085, 0.08, THREE.SRGBColorSpace); smearMat.opacity = sl.washedAway ? 0.15 : sl.spread ? 0.62 : 0.95; }
    } else smearMat.opacity = 0;
    smear.scale.set(sl.spread ? 2.6 : 1, 1, sl.spread ? 1.25 : 1);
    const liq = sl.reagent || sl.liquid;
    if (liq) {
      const R = REAGENTS[liq]; puddleMat.color.setHex(R.color); puddleMat.opacity = R.op * 0.85;
      puddleK = Math.min(1, puddleK + dt * 1.2);
      puddle.scale.setScalar((liq === 'nacl' || liq === 'ink' ? 0.4 : 1) * (0.3 + 0.7 * Math.sqrt(puddleK)));
    } else puddleMat.opacity = 0;
    oilDrop.visible = sl.oil;
  }
  if (plateDirty) { plateDirty = false; drawPlate(plateCv.getContext('2d'), 512, S.plate); plateTex.needsUpdate = true; }
  S.pinset.temp = 20 + (S.pinset.temp - 20) * Math.exp(-dt / 2.5);
  if (S.slideHot && S.time - S.slideHotT > 20) S.slideHot = false;
  if (S.lab === 'ascoli' && S.asc) ascTubes.forEach((o, i) => { const r = ascRing(S, i); o.ring.visible = r > 0; if (r > 0) o.ring.scale.set(1, Math.min(1.2, 0.5 + r), 1); });
  if (performance.now() < bubbleUntil && Math.random() < 0.6) emit('bubble', slideTop(), 1);
  if (sl?.disks) sl.disks.forEach((d, i) => {
    const k = d.sp && COLONY[d.sp]?.ox ? clamp((S.time - d.t - 5) / 20, 0, 1) : 0;
    oxDisks[i].material.color.setRGB(0.98 - 0.75 * k, 0.98 - 0.82 * k, 0.96 - 0.4 * k, THREE.SRGBColorSpace);
    if (d.sp && !d.told && S.time - d.t > 25) { d.told = true; if (S.mode === 'train') toast(COLONY[d.sp]?.ox ? `${i + 1}-disk ko'k-binafsha rangga kirdi.` : `${i + 1}-disk rangi 30 soniyada o'zgarmadi.`); }
  });
  // Alanga
  flameMat.uniforms.t.value = t;
  flameMat.uniforms.s.value = 1 + flash * 2;
  flameLight.intensity = S.lamp ? 0.35 + Math.sin(t * 23) * 0.05 + Math.sin(t * 7) * 0.04 + flash * 4 : flash * 4;
  flash = Math.max(0, flash - dt * 1.6);
  core.scale.setScalar(1 + Math.sin(t * 19) * 0.05);
  // Zarrachalar
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.age += dt;
    if (p.age < 0) continue;
    const k = p.age / p.life;
    if (k >= 1) { scene.remove(p.s); p.s.material.dispose(); parts.splice(i, 1); continue; }
    p.s.position.addScaledVector(p.vel, dt);
    p.s.scale.setScalar(p.s0 + p.grow * k);
    p.s.material.opacity = p.type === 'fire' ? (1 - k) * 0.9 : (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85) * (p.type === 'smoke' ? 0.5 : 0.45);
  }
  controls.update();
  if (shake > 0) { camera.position.x += Math.sin(t * 60) * 0.002 * shake; shake = Math.max(0, shake - dt * 1.5); }
  uiT += dt; if (uiT > 0.15) { uiT = 0; refreshUI(); }
  // soyalar faqat harakat bo'lganda yangilanadi
  if (S.busy || S.right || S.left || hoverOn) shadowT = 0.4;
  if (shadowT > 0) { shadowT -= dt; renderer.shadowMap.needsUpdate = true; }
  composer.render();
  nextFrame();
}
refreshUI();
nextFrame();
window.__lab = { S, resolve, doAction, items, gtao, renderer, composer };
