// Alanga, tutun/bug', tomchilar, suv oqimi, belgi halqasi
import * as THREE from 'three';
import { V, mesh, clamp, smooth } from './geo.js';
import { scene, camera, post, renderer } from './engine.js';
import { puff } from './textures.js';
import { liquid } from './materials.js';
import { tween, wait } from './anim.js';
import { lampTip } from './props.js';
import { mirrorHide } from './room.js';
import { sfx } from './audio.js';

const rand = (a, b) => a + Math.random() * (b - a);
// ---------------- Alanga ----------------
const flameFS = `uniform float t, k, seed; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){
  float y=vUv.y, x=(vUv.x-.5)*2.; float T=t+seed;
  float len=.80+.12*n(vec2(T*2.3,1.))+.05*n(vec2(T*7.,4.)); y/=len*k;
  x+=(n(vec2(y*1.5-T*1.9,seed))-.5)*.42*y*y + (n(vec2(y*4.-T*4.6,seed+7.))-.5)*.14*y;
  if(y>1.) discard;
  float w=.40*pow(y+.012,.38)*pow(max(1.-y,0.),.72)*1.28; float d=abs(x)/max(w,.001); if(d>1.25) discard;
  float body=1.-smoothstep(.55,1.05,d), mantle=smoothstep(.45,.88,d)*(1.-smoothstep(.92,1.22,d));
  float lum=smoothstep(.22,.55,y)*(1.-smoothstep(.80,1.,y)); float core=1.-smoothstep(0.,.75,d);
  vec3 c=vec3(1.0,.50,.12)*body*lum*1.5 + vec3(1.,.74,.32)*core*lum*4.6;
  c+=vec3(.10,.26,1.)*mantle*(1.-smoothstep(.15,.85,y))*1.1 + vec3(.08,.22,.95)*body*(1.-smoothstep(.0,.42,y))*.65;
  c+=vec3(.9,.28,.05)*mantle*smoothstep(.35,.9,y)*.6;
  float a=clamp(body*lum*.55+mantle*.08+body*.08,0.,.7);
  gl_FragColor=vec4(c*smoothstep(0.,.03,y),a*smoothstep(0.,.05,y)); }`;
export class Flame {
  constructor(w, h) {
    this.m = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, k: { value: 1 }, seed: { value: Math.random() * 50 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; vec4 o=modelMatrix*vec4(0.,0.,0.,1.); vec3 d=cameraPosition-o.xyz; d.y=0.; d=normalize(d); vec3 r=vec3(d.z,0.,-d.x); float s=length(modelMatrix[1].xyz); vec3 p=o.xyz+(r*position.x+vec3(0.,1.,0.)*position.y)*s; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }', fragmentShader: flameFS, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    this.o = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), this.m); this.o.frustumCulled = false; this.o.renderOrder = 5; this.o.visible = false; scene.add(this.o);
  }
}
export const flame = new Flame(.052, .078), matchFlame = new Flame(.026, .034);
export const flameLight = new THREE.PointLight(0xffa050, 0, .9, 2); scene.add(flameLight);
const glow = new THREE.Mesh(new THREE.CircleGeometry(.17, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: puff(), color: 0xff9a4a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); glow.position.y = .0012; glow.renderOrder = -2; scene.add(glow); mirrorHide.push(glow);
export const fxState = { lit: false, flash: 0, shake: 0, squash: 0 };
flame.o.position.copy(lampTip).add(V(0, .001, 0)); flameLight.position.copy(lampTip).add(V(0, .04, 0)); glow.position.x = lampTip.x; glow.position.z = lampTip.z;
const _v = V();
export function setLamp(on) { fxState.lit = on; if (on) { flame.o.visible = true; flame.m.uniforms.k.value = .15; } }

// ---------------- Zarrachalar ----------------
// Spraytlar hovuzda qayta ishlatiladi: har safar yangi material (va u bilan shader) yaratilmaydi
const parts = [], pool = Array.from({ length: 48 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff(), transparent: true, opacity: 0, depthWrite: false })); s.visible = false; s.scale.setScalar(.001); s.renderOrder = 6; scene.add(s); return s; });
export function emit(type, pos, n = 8) {
  const fire = type === 'fire', steam = type === 'steam';
  for (let i = 0; i < n; i++) {
    const s = pool.pop(); if (!s) return; const m = s.material; if (fire) m.color.setRGB(5, 1.6, .3); else m.color.setHex(steam ? 0xffffff : 0x5d6064); m.opacity = 0; m.rotation = rand(0, 6.3); m.blending = fire ? THREE.AdditiveBlending : THREE.NormalBlending; s.visible = true;
    s.position.copy(pos).add(V(rand(-.005, .005), 0, rand(-.005, .005))); s.scale.setScalar(.001);
    parts.push({ s, type, age: -i * (fire ? .02 : .07), life: fire ? rand(.5, .95) : steam ? rand(1, 1.7) : rand(2.2, 3.4), vel: V(rand(-.012, .012), fire ? rand(.14, .24) : rand(.045, .08), rand(-.01, .01)), s0: fire ? .022 : .011, grow: fire ? .06 : .10, spin: rand(-.6, .6) });
  }
}
// ---------------- Tomchi ----------------
const dropG = new THREE.LatheGeometry([[0, -1], [.45, -.92], [.8, -.6], [.95, -.2], [.86, .22], [.55, .62], [.25, 1.05], [.08, 1.45], [0, 1.6]].map(p => new THREE.Vector2(...p)), 20);
export async function drop(tipFn, to, color, size = .0019, onHit) {
  const clear = new THREE.Color(color).getHSL({}).l > .55, m = new THREE.Mesh(dropG, liquid(color, clear ? .22 : .94, { edge: clear ? .5 : .1, glow: clear ? .1 : .22 })); m.renderOrder = 4; scene.add(m);
  await tween(.30, k => { const p = tipFn(); m.scale.setScalar(size * (.15 + .85 * smooth(k))); m.position.copy(p); m.position.y -= size * (.2 + 1.2 * k); });
  const a = m.position.clone(), h = Math.max(.004, a.y - to.y), T = Math.max(.10, Math.sqrt(h / 1.4)); // sekinlashtirilgan tushish
  await tween(T, k => { m.position.lerpVectors(a, to, k * k); m.position.x = a.x + (to.x - a.x) * k; m.position.z = a.z + (to.z - a.z) * k; m.scale.set(size * (1 - .12 * k), size * (1 + .25 * k), size * (1 - .12 * k)); });
  scene.remove(m); m.material.dispose(); sfx('drip'); onHit && onHit(); splash(to, color, 5, .5);
}
const sg = new THREE.SphereGeometry(1, 10, 8);
export function splash(pos, color, n = 6, k = 1) { const clear = new THREE.Color(color).getHSL({}).l > .55, mt = liquid(color, clear ? .25 : .9, { glow: .2 }); let left = n; for (let i = 0; i < n; i++) { const m = new THREE.Mesh(sg, mt), a = rand(0, 6.28), v = V(Math.cos(a) * rand(.03, .09), rand(.10, .22), Math.sin(a) * rand(.03, .09)).multiplyScalar(k), s = rand(.0004, .0009); m.scale.setScalar(s); m.position.copy(pos); scene.add(m); const T = rand(.16, .3); tween(T, q => { m.position.copy(pos).addScaledVector(v, q * T * 1); m.position.y = pos.y + v.y * q * T - 1.1 * k * (q * T) ** 2 * 2.2; }).then(() => { scene.remove(m); if (!--left) mt.dispose(); }); } }
// ---------------- Suv oqimi ----------------
const strM = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, a: { value: 1 } }, vertexShader: 'varying vec2 vUv; varying vec3 vN,vE; uniform float t; void main(){ vUv=uv; vec3 p=position+normal*(sin(uv.x*46.-t*40.)*.00022+sin(uv.x*19.-t*27.+uv.y*6.283)*.0003)*smoothstep(0.,.3,uv.x); vec4 m=modelViewMatrix*vec4(p,1.); vN=normalMatrix*normal; vE=-m.xyz; gl_Position=projectionMatrix*m; }',
  fragmentShader: 'varying vec2 vUv; varying vec3 vN,vE; uniform float t,a; void main(){ float f=1.-abs(dot(normalize(vN),normalize(vE))); float s=pow(max(0.,sin(vUv.y*6.283+vUv.x*17.-t*30.)),10.)*.8; float al=(.13+.55*f*f)*a; gl_FragColor=vec4(vec3(.75,.86,.94)*(al*.9)+vec3(1.)*(s*.5+pow(f,3.)*.5)*a,al); }', transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide });
const stream = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(), V(0, -.01, 0), V(0, -.02, 0)), 24, .0013, 10), strM); stream.renderOrder = 4; stream.visible = false; stream.frustumCulled = false; scene.add(stream);
export function setStream(from, dir, to) { stream.visible = !!from; if (!from) return; const c = new THREE.QuadraticBezierCurve3(from, from.clone().addScaledVector(dir, from.distanceTo(to) * .45), to); const g = new THREE.TubeGeometry(c, 24, .0013, 10); for (const k of ['position', 'normal']) { const a = stream.geometry.attributes[k]; a.array.set(g.attributes[k].array); a.needsUpdate = true; } }

// ---------------- Belgi halqasi (tanlangan / kerakli narsa ostida) ----------------
const ringT = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.strokeStyle = '#fff'; g.lineWidth = 7; g.shadowColor = '#fff'; g.shadowBlur = 14; g.beginPath(); g.arc(128, 128, 104, 0, 7); g.stroke(); return new THREE.CanvasTexture(c); })();
const rings = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ringT, color: new THREE.Color(.55, 1.5, 1.7), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4 })); m.renderOrder = -1; m.visible = false; scene.add(m); mirrorHide.push(m); return m; });
export function setRing(i, x, y, z, r, k) { const m = rings[i]; m.visible = k > .01; if (!m.visible) return; m.position.set(x, y, z); m.scale.setScalar(r * 2.46); m.material.opacity = k; }

export function stepFx(dt, t) {
  const F = flame.m.uniforms; F.t.value = t; matchFlame.m.uniforms.t.value = t; strM.uniforms.t.value = t;
  F.k.value += ((fxState.lit ? (fxState.squash ? .52 : 1) + fxState.flash * .9 : 0) - F.k.value) * Math.min(1, dt * (fxState.squash ? 9 : fxState.lit ? 4 : 14)); flame.o.visible = F.k.value > .04;
  const fl = fxState.lit ? F.k.value * (1 + Math.sin(t * 23) * .08 + Math.sin(t * 7.3) * .07 + Math.sin(t * 41) * .04) : 0; flameLight.intensity = fl * .16 + fxState.flash * 1.6; glow.material.opacity = fl * .16 + fxState.flash * .7; glow.visible = glow.material.opacity > .01;
  fxState.flash = Math.max(0, fxState.flash - dt * 1.3); fxState.shake = Math.max(0, fxState.shake - dt * 1.5);
  if (fxState.lit) { _v.copy(lampTip); _v.y += .10; _v.project(camera); const d = camera.position.distanceTo(lampTip); post.haze.value.set(_v.x * .5 + .5, _v.y * .5 + .5, .085 / d, 1); } else post.haze.value.w = 0;
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.age += dt; if (p.age < 0) continue; const k = p.age / p.life; if (k >= 1) { p.s.visible = false; pool.push(p.s); parts.splice(i, 1); continue; }
    p.vel.x += Math.sin(p.age * 5 + p.spin * 9) * dt * .05; p.s.position.addScaledVector(p.vel, dt); p.s.scale.setScalar(p.s0 + p.grow * k); p.s.material.rotation += p.spin * dt; p.s.material.opacity = p.type === 'fire' ? (1 - k) * .8 : (k < .12 ? k / .12 : (1 - (k - .12) / .88) ** 1.4) * (p.type === 'smoke' ? .55 : .34); }
}
