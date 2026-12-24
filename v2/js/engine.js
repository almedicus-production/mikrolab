// Renderer, sifat darajalari va yakuniy ishlov (AO, chuqurlik xiraligi, bloom, rang).
import * as THREE from 'three';

export const canvas = document.getElementById('c');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
renderer.autoClear = false;
renderer.toneMapping = THREE.NoToneMapping;               // rang ishlovi yakuniy bosqichda
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(34, 1, 0.02, 14);

// Yumshoq soya: to'siqqacha masofaga qarab kengayadigan penumbra (PCSS).
// Namunalar soni shadowRadius ichida uzatiladi (100 * son + radius): sifat almashganda birorta shader qayta kompilyatsiya qilinmaydi.
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace('#if defined( SHADOWMAP_TYPE_PCF )', `#if defined( SHADOWMAP_TYPE_PCF )
	if ( shadowRadius > 90.0 ) {
	int taps = int( shadowRadius / 100.0 ); float softR = shadowRadius - 100.0 * float( taps );
	float ign = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.2831853;
	float bz = 0.0, bn = 0.0;
	for ( int i = 0; i < 8; i ++ ) { float f = float( i ) + 0.5, r = sqrt( f / 8.0 ) * 0.022, a = f * 2.3999632 + ign;
		float d = unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + r * vec2( cos( a ), sin( a ) ) ) );
		if ( d < shadowCoord.z ) { bz += d; bn += 1.0; } }
	if ( bn > 0.0 ) {
		float pen = clamp( ( shadowCoord.z - bz / bn ) * softR, 0.0011, 0.026 ); shadow = 0.0;
		for ( int i = 0; i < taps; i ++ ) { float f = float( i ) + 0.5, r = sqrt( f / float( taps ) ) * pen, a = f * 2.3999632 + ign;
			shadow += texture2DCompare( shadowMap, shadowCoord.xy + r * vec2( cos( a ), sin( a ) ), shadowCoord.z ); }
		shadow /= float( taps );
	}
	} else {`).replace('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )', '\t}\n\t#elif defined( SHADOWMAP_TYPE_PCF_SOFT )');

// Teksturalar bir pog'ona aniqroq mip bilan o'qiladi — yorliqlar qiyshiq burchakda ham o'qiladi
THREE.ShaderChunk.map_fragment = THREE.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )', 'texture2D( map, vMapUv, -0.6 )');
export const MAX_ANISO = Math.min(16, renderer.capabilities.getMaxAnisotropy());

// ---------------- Sifat ----------------
// Tiniqlik birinchi o'rinda: hamma darajada ekranning haqiqiy piksellarida chiziladi, faqat effektlar kamayadi.
export const TIERS = [
  { name: 'past', px: 2, msaa: 4, ao: 0, dof: 0, bloom: 3, taps: 0, shadow: 1024, mirror: 0 },
  { name: "o'rta", px: 2, msaa: 4, ao: 6, dof: 12, bloom: 4, taps: 8, shadow: 1536, mirror: 0 },
  { name: 'yuqori', px: 2, msaa: 4, ao: 10, dof: 24, bloom: 5, taps: 16, shadow: 2048, mirror: 1 },
];
export const Q = { tier: 2, scale: 1, ...TIERS[2] };
export const onTier = [];
export function setTier(t, scale = 1) {
  Object.assign(Q, TIERS[t], { tier: t, scale }); onTier.forEach(f => f(Q)); if (!P.final) buildPasses(); P.ao = P['ao' + Q.ao]; P.dof = P['dof' + Q.dof]; resize();
}
// ---------------- Yakuniy ishlov ----------------
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsMesh = new THREE.Mesh(tri), fsScene = new THREE.Scene(); fsMesh.frustumCulled = false; fsScene.add(fsMesh);
const VS = 'varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (fs, uniforms, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + fs, uniforms, defines, depthTest: false, depthWrite: false });
function draw(mat, target) { fsMesh.material = mat; renderer.setRenderTarget(target); renderer.render(fsScene, fsCam); }
const u = v => ({ value: v });
const U = {
  tColor: u(null), tDepth: u(null), tAO: u(null), tHalf: u(null), tDof: u(null), tBloom: u(null), res: u(new THREE.Vector2()), hres: u(new THREE.Vector2()),
  near: u(.02), far: u(14), proj: u(new THREE.Vector4()), focus: u(1), range: u(.45), aper: u(.0), maxCoc: u(12), time: u(0), haze: u(new THREE.Vector4(0, 0, 0, 0)), hazeA: u(1), fade: u(1), exposure: u(1.04), aoOn: u(1), dofOn: u(1),
};
export const post = U;
const DEPTH = `uniform sampler2D tDepth; uniform float near, far; float lin(float d){ return near*far/(far-d*(far-near)); } float Z(vec2 p){ return lin(texture2D(tDepth,p).x); }`;
let P = {}, RT = {};
const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });

function buildPasses() {
  // hamma sifat darajasining bosqichlari bir marta tayyorlanadi — almashish kompilyatsiyasiz bo'ladi
  for (const n of [6, 10]) P['ao' + n] = pass(DEPTH + `
    uniform vec4 proj; uniform vec2 hres;
    vec3 VP(vec2 p){ float z=Z(p); return vec3((p*2.-1.)*proj.xy*z, -z); }
    void main(){
      vec3 c=VP(vUv); float z=-c.z; if(z>7.){ gl_FragColor=vec4(1.,z,0.,1.); return; }
      vec2 e=1./hres; vec3 l=c-VP(vUv-vec2(e.x,0.)), r=VP(vUv+vec2(e.x,0.))-c, d=c-VP(vUv-vec2(0.,e.y)), t=VP(vUv+vec2(0.,e.y))-c;
      vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r, abs(d.z)<abs(t.z)?d:t));
      float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853, ao=0.;
      float R=mix(.045,.35,smoothstep(1.4,4.,z)); vec2 k=R/(proj.xy*2.*z); k=min(k,vec2(.13));
      for(int i=0;i<TAPS;i++){ float f=(float(i)+.5)/float(TAPS), a=float(i)*2.3999632+ign; vec2 o=vec2(cos(a),sin(a))*f*k;
        vec3 v=VP(vUv+o)-c; float dd=dot(v,v), nd=dot(v,n)-.0012*z; float w=max(0.,1.-dd/(R*R)); ao+=w*w*max(0.,nd)/(sqrt(dd)+.0015); }
      gl_FragColor=vec4(clamp(1.-ao*2.6/float(TAPS),0.,1.), z, 0., 1.); }`, { tDepth: U.tDepth, near: U.near, far: U.far, proj: U.proj, hres: U.hres }, { TAPS: n });
  P.aoBlur = pass(`uniform sampler2D tAO; uniform vec2 hres; void main(){ vec2 c=texture2D(tAO,vUv).xy; float s=0.,w=0.;
      for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){ vec2 q=texture2D(tAO,vUv+(vec2(x,y)+.5)/hres).xy; float k=exp(-abs(q.y-c.y)*90./c.y)+1e-4; s+=q.x*k; w+=k; } gl_FragColor=vec4(s/w,c.y,0.,1.); }`, { tAO: u(null), hres: U.hres });
  // yarim o'lchamli rasm + xiralik doirasi (CoC)
  P.half = pass(DEPTH + `uniform sampler2D tColor; uniform vec2 res; uniform float focus, range, aper, maxCoc;
    void main(){ vec2 e=.5/res; vec3 c=vec3(0.); float ws=0.; for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1., mod(float(i),2.)<.5?-1.:1.)*e; vec3 s=min(texture2D(tColor,vUv+o).rgb,vec3(30.)); float w=1./(1.+max(s.r,max(s.g,s.b))*.3); c+=s*w; ws+=w; }
      float z=Z(vUv); float dz=z-focus; float k=aper*sign(dz)*max(0.,abs(dz)-range)/z; gl_FragColor=vec4(c/ws, clamp(k,-maxCoc*.5,maxCoc)); }`, { tDepth: U.tDepth, near: U.near, far: U.far, tColor: U.tColor, res: U.res, focus: U.focus, range: U.range, aper: U.aper, maxCoc: U.maxCoc });
  for (const n of [12, 24]) P['dof' + n] = pass(`uniform sampler2D tHalf; uniform vec2 hres; uniform float maxCoc;
    void main(){ vec4 c=texture2D(tHalf,vUv); float ign=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853; vec3 s=c.rgb; float w=1., near=0.;
      for(int i=0;i<TAPS;i++){ float f=sqrt((float(i)+.5)/float(TAPS)), a=float(i)*2.3999632+ign, r=f*maxCoc; vec4 q=texture2D(tHalf,vUv+vec2(cos(a),sin(a))*r*.5/hres);
        float cc=q.a>0.?min(q.a,max(abs(c.a),q.a*step(0.,c.a-q.a+1.))):-q.a; float k=smoothstep(r-1.2,r+1.2,cc); float b=1.+min(3.,max(0.,dot(q.rgb,vec3(.33))-1.))*.6; s+=q.rgb*k*b; w+=k*b; if(q.a<0.) near+=k; }
      gl_FragColor=vec4(s/w, min(maxCoc,near*maxCoc/float(TAPS)*1.6)); }`, { tHalf: U.tHalf, hres: U.hres, maxCoc: U.maxCoc }, { TAPS: n });
  P.bright = pass(`uniform sampler2D tHalf; void main(){ vec3 c=max(texture2D(tHalf,vUv).rgb,0.); float l=max(c.r,max(c.g,c.b)); c=min(c,vec3(12.)); gl_FragColor=vec4(c*smoothstep(1.5,4.5,l),1.); }`, { tHalf: U.tHalf });
  P.down = pass(`uniform sampler2D t; uniform vec2 e; void main(){ vec3 c=texture2D(t,vUv).rgb*4.; c+=texture2D(t,vUv+e).rgb+texture2D(t,vUv-e).rgb+texture2D(t,vUv+vec2(e.x,-e.y)).rgb+texture2D(t,vUv-vec2(e.x,-e.y)).rgb; gl_FragColor=vec4(c/8.,1.); }`, { t: u(null), e: u(new THREE.Vector2()) });
  P.up = pass(`uniform sampler2D t; uniform vec2 e; uniform float k; void main(){ vec3 c=vec3(0.); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++) c+=texture2D(t,vUv+vec2(x,y)*e).rgb*(2.-abs(float(x)))*(2.-abs(float(y))); gl_FragColor=vec4(c/16.*k,1.); }`, { t: u(null), e: u(new THREE.Vector2()), k: u(1) });
  P.up.blending = THREE.CustomBlending; P.up.blendSrc = P.up.blendDst = THREE.OneFactor; P.up.transparent = true;
  P.final = pass(DEPTH + `uniform sampler2D tColor,tAO,tDof,tBloom; uniform vec2 res,hres; uniform float time,exposure,fade,aoOn,dofOn,hazeA; uniform vec4 haze; uniform float focus,range,aper;
    vec3 agx(vec3 v){ const mat3 m=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
      v=m*v; v=clamp(log2(max(v,1e-10)),-12.47393,4.026069); v=(v+12.47393)/16.5; vec3 x2=v*v,x4=x2*x2; v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;
      float l=dot(v,vec3(.2126,.7152,.0722)); v=pow(max(v,0.),vec3(1.42)); l=dot(v,vec3(.2126,.7152,.0722)); v=l+1.38*(v-l);
      const mat3 i=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116); return clamp(i*v,0.,1.); }
    float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    void main(){ vec2 p=vUv; 
      if(haze.w>0.){ vec2 d=(p-haze.xy)*vec2(res.x/res.y,1.)/haze.z; float m=exp(-dot(d*vec2(1.6,.75),d*vec2(1.6,.75)))*haze.w; p+=vec2(sin(p.y*150.-time*9.),cos(p.x*130.-time*7.))*m*.0011; }
      vec3 c=texture2D(tColor,p).rgb; vec4 b=texture2D(tDof,p); float fz=Z(p), dz=fz-focus, ck=aper*sign(dz)*max(0.,abs(dz)-range)/fz; float bl=dofOn*max(smoothstep(.5,2.4,abs(ck)),smoothstep(.8,3.,b.a));
      vec2 e=1./res; vec3 nb=(texture2D(tColor,p+vec2(e.x,0.)).rgb+texture2D(tColor,p-vec2(e.x,0.)).rgb+texture2D(tColor,p+vec2(0.,e.y)).rgb+texture2D(tColor,p-vec2(0.,e.y)).rgb)*.25;
      c=max(c+clamp(c-nb,-.10,.10)*.55*(1.-bl),0.);
      c=mix(c,b.rgb,bl);
      if(aoOn>.5){ float a=texture2D(tAO,p).x; float l=dot(c,vec3(.33)); c*=mix(mix(vec3(a*a*.35+a*.65)*vec3(1.),vec3(1.),0.)+(1.-a)*vec3(.035,.025,.02), vec3(1.), smoothstep(1.2,3.,l)); }
      c+=texture2D(tBloom,p).rgb*.055;
      vec2 v=(p-.5)*vec2(1.,.82); c*=1.-dot(v,v)*.42;
      c=agx(c*exposure); 
      c=pow(c,vec3(1.0))*fade; c+=(h12(gl_FragCoord.xy+fract(time)*61.)-.5)*.007;
      gl_FragColor=vec4(c,1.); }`,
    { tDepth: U.tDepth, near: U.near, far: U.far, tColor: U.tColor, tAO: U.tAO, tDof: U.tDof, tBloom: U.tBloom, res: U.res, hres: U.hres, time: U.time, exposure: U.exposure, fade: U.fade, aoOn: U.aoOn, dofOn: U.dofOn, focus: U.focus, range: U.range, aper: U.aper, haze: U.haze, hazeA: U.hazeA });
}
let native = null;                                       // brauzer bergan aniq fizik o'lcham (125–150% masshtabda ham 1:1)
export const minScale = () => { const dpr = Math.min(devicePixelRatio || 1, 2); return Math.min(1, Math.max(1 / dpr, .8), Math.max(.6, Math.sqrt(3.7e6 / (innerWidth * innerHeight * dpr * dpr)))); }; // 4K dagina pasayishi mumkin
export function resize() {
  const w = innerWidth, h = innerHeight, dpr = devicePixelRatio || 1; let W = native ? native[0] : Math.round(w * dpr), H = native ? native[1] : Math.round(h * dpr);
  const k = Math.min(1, Q.px / dpr, Math.sqrt(8.4e6 / (W * H))) * Q.scale; W = Math.round(W * k); H = Math.round(H * k);
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  camera.aspect = w / h; camera.fov = camera.aspect < 1.5 ? 34 * Math.min(1.6, 1.5 / camera.aspect) : 34; camera.updateProjectionMatrix();
  if (RT.scene && RT.scene.width === W && RT.scene.height === H) return;                    // faqat effektlar o'zgardi — buferlar joyida qoladi
  Object.values(RT).flat().forEach(t => t && t.dispose());
  RT.scene = rt(W, H, { samples: 4, depthBuffer: true }); RT.scene.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
  const hw = Math.ceil(W / 2), hh = Math.ceil(H / 2);
  RT.half = rt(hw, hh); RT.dof = rt(hw, hh); RT.ao = rt(hw, hh); RT.ao2 = rt(hw, hh);
  RT.bloom = []; let bw = hw, bh = hh; for (let i = 0; i < 5; i++) { bw = Math.ceil(bw / 2); bh = Math.ceil(bh / 2); RT.bloom.push(rt(bw, bh)); }
  U.res.value.set(W, H); U.hres.value.set(hw, hh); U.maxCoc.value = Math.min(20, H / 64);
}
export const before = [];     // asosiy chizishdan oldingi ishlar (stol aksi)
export function render(t) {
  renderer.info.reset();
  before.forEach(f => f());
  U.near.value = camera.near; U.far.value = camera.far; U.time.value = t;
  const ty = Math.tan(camera.fov * Math.PI / 360); U.proj.value.set(ty * camera.aspect, ty, 0, 0);
  renderer.setRenderTarget(RT.scene); renderer.clear(); renderer.render(scene, camera);
  U.tColor.value = RT.scene.texture; U.tDepth.value = RT.scene.depthTexture;
  U.aoOn.value = Q.ao ? 1 : 0; U.dofOn.value = Q.dof ? 1 : 0;
  if (Q.ao) { draw(P.ao, RT.ao); P.aoBlur.uniforms.tAO.value = RT.ao.texture; draw(P.aoBlur, RT.ao2); U.tAO.value = RT.ao2.texture; }
  draw(P.half, RT.half); U.tHalf.value = RT.half.texture;
  if (Q.dof) { draw(P.dof, RT.dof); U.tDof.value = RT.dof.texture; } else U.tDof.value = RT.half.texture;
  const B = RT.bloom.slice(0, Q.bloom); draw(P.bright, B[0]);
  for (let i = 1; i < B.length; i++) { P.down.uniforms.t.value = B[i - 1].texture; P.down.uniforms.e.value.set(1 / B[i - 1].width, 1 / B[i - 1].height); draw(P.down, B[i]); }
  for (let i = B.length - 1; i > 0; i--) { P.up.uniforms.t.value = B[i].texture; P.up.uniforms.e.value.set(1 / B[i].width, 1 / B[i].height); P.up.uniforms.k.value = 1; draw(P.up, B[i - 1]); }
  U.tBloom.value = B[0].texture;
  draw(P.final, null);
}
renderer.info.autoReset = false;
export function benchFrame(n = 4) {
  const gl = renderer.getContext(), px = new Uint8Array(4); render(0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const t = performance.now(); for (let i = 0; i < n; i++) { renderer.shadowMap.needsUpdate = true; render(i); } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return (performance.now() - t) / n;
}
addEventListener('resize', () => { native = null; resize(); });
try { new ResizeObserver(e => { const b = e[0].devicePixelContentBoxSize?.[0]; const d = devicePixelRatio || 1; if (!b || Math.abs(b.inlineSize - innerWidth * d) > 3 || Math.abs(b.blockSize - innerHeight * d) > 3) return; const n = [b.inlineSize, b.blockSize]; if (!native || n[0] !== native[0] || n[1] !== native[1]) { native = n; if (RT.scene) resize(); } }).observe(canvas, { box: 'device-pixel-content-box' }); } catch (e) { /* eski brauzer */ }
// Yuklash paytida hamma narsani (yashirinlarini ham) bir marta chizib qo'yish: shaderlar, bufer va teksturalar oldindan tayyor bo'ladi,
// aks holda har bir narsa birinchi ko'ringanda kadr qotadi.
export async function warmUp() {
  const was = []; scene.traverse(o => { was.push([o, o.visible, o.frustumCulled]); if (!o.userData.hit) o.visible = true; o.frustumCulled = false; });
  try { await Promise.race([renderer.compileAsync(scene, camera), new Promise(r => setTimeout(r, 20000))]); } catch (e) { console.warn('warm', e); }
  const t = Q.tier; for (const k of [0, 1, 2]) { setTier(k); renderer.shadowMap.needsUpdate = true; render(0); }
  const gl = renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  setTier(t); was.forEach(([o, v, f]) => { o.visible = v; o.frustumCulled = f; }); renderer.shadowMap.needsUpdate = true;
}
