// PBR materiallar. Shisha va suyuqlik uchun arzon, lekin ishonarli shader: aks (specular) to'liq qo'shiladi,
// fon esa Frenel va qalinlik bo'yicha bo'yaladi — transmission bosqichi kerak emas, kuchsiz kompyuterda ham ishlaydi.
import * as THREE from 'three';
import * as T from './textures.js';

export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .5, ...o });
export const phys = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .5, ...o });

const OUT = `
	float ndv = saturate( abs( dot( normalize( normal ), normalize( vViewPosition ) ) ) );
	float fr = pow( 1.0 - ndv, uEdge.x );
	float ab = clamp( diffuseColor.a + uEdge.y * fr, 0.0, 1.0 );
	vec3 body = mix( totalDiffuse, totalDiffuse * uTint, fr ) + totalEmissiveRadiance;
	gl_FragColor = vec4( body * ab + totalSpecular * uEdge.z + uGlow * ( 0.10 + 0.55 * fr ), ab );`;
function glassy(m, { edge = [3, .45, 1], tint = [.75, .92, .88] } = {}) {
  m.userData.u = { uEdge: { value: new THREE.Vector3(...edge) }, uTint: { value: new THREE.Vector3(...tint) }, uGlow: { value: new THREE.Vector3() } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, m.userData.u);
    s.fragmentShader = 'uniform vec3 uEdge, uTint, uGlow;\n' + s.fragmentShader.replace('#include <opaque_fragment>', OUT).replace('#include <premultiplied_alpha_fragment>', '');
  };
  m.customProgramCacheKey = () => 'glassy';
  m.premultipliedAlpha = true; m.transparent = true; m.depthWrite = false; return m;
}
export const glass = (o = {}) => glassy(phys(o.color ?? 0xdfeae8, { opacity: o.opacity ?? .035, roughness: o.rough ?? .02, side: o.side ?? THREE.DoubleSide, envMapIntensity: o.env ?? 1.15, ior: 1.5 }), o);
// Suyuqlik: color — yorug'lik o'tgandagi rang; density — xiralik
export const liquid = (color, density = .85, o = {}) => {
  const c = new THREE.Color(color), m = glassy(phys(color, { opacity: density, roughness: .03, side: o.side ?? THREE.FrontSide, envMapIntensity: 1, ior: 1.34 }), { edge: [2, o.edge ?? .3, 1], tint: o.tint ?? [.8, .8, .8] });
  m.emissive.copy(c).multiplyScalar(o.glow ?? .22); return m;
};

const lazy = (f) => { let m; return () => m || (m = f()); };
export const M = {
  steel: lazy(() => std(0xdfe2e4, { metalness: 1, roughness: .32, envMapIntensity: 1.35, roughnessMap: T.brushed().rough, normalMap: T.brushed().normal, normalScale: new THREE.Vector2(.5, .5) })),
  chrome: lazy(() => std(0xdadcdd, { metalness: 1, roughness: .12 })),
  nichrome: lazy(() => std(0x9a958c, { metalness: 1, roughness: .35 })),
  brass: lazy(() => std(0xc9a458, { metalness: 1, roughness: .28 })),
  alu: lazy(() => std(0xb9bcbe, { metalness: 1, roughness: .42 })),
  knurl: lazy(() => { const t = T.knurl().clone(); t.repeat.set(5, 8); t.needsUpdate = true; return std(0xb0b3b5, { metalness: 1, roughness: .36, normalMap: t }); }),
  black: lazy(() => phys(0x111214, { roughness: .42, clearcoat: .25, clearcoatRoughness: .3 })),
  rubber: lazy(() => std(0x17181a, { roughness: .78 })),
  teat: lazy(() => phys(0x8f3a22, { roughness: .62, sheen: .4, sheenRoughness: .6 })),
  white: lazy(() => phys(0xd9dad6, { roughness: .38, clearcoat: .35, clearcoatRoughness: .25 })),
  enamel: lazy(() => phys(0xcfd2d0, { roughness: .45, clearcoat: .5, clearcoatRoughness: .3, normalMap: T.paintNormal(), normalScale: new THREE.Vector2(.12, .12) })),
  ldpe: lazy(() => phys(0xe4e7e6, { roughness: .4, transmission: 0, sheen: .2 })),
  cotton: lazy(() => std(0xffffff, { roughness: 1, map: T.cottonNormal().map, normalMap: T.cottonNormal().normal, normalScale: new THREE.Vector2(.55, .55), emissive: 0x2a2926 })),
  paper: lazy(() => std(0xe6e4dc, { roughness: .95, normalMap: T.paperNormal(), normalScale: new THREE.Vector2(.35, .35), side: THREE.DoubleSide })),
  card: lazy(() => std(0xdedbd2, { roughness: .85, normalMap: T.paperNormal(), normalScale: new THREE.Vector2(.25, .25) })),
  glove: lazy(() => phys(0x2f6fae, { roughness: .52, normalMap: T.gloveNormal(), normalScale: new THREE.Vector2(.55, .55), sheen: .35, sheenRoughness: .5, sheenColor: new THREE.Color(0x9cc6ee), clearcoat: .12, clearcoatRoughness: .5 })),
  coat: lazy(() => { const t = T.weave().clone(); t.repeat.set(26, 26); t.needsUpdate = true; return std(0xd6d9da, { roughness: .95, normalMap: t, normalScale: new THREE.Vector2(.5, .5), side: THREE.DoubleSide }); }),
};
