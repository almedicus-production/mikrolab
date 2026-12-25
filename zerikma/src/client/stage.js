// Sahna: kamera, aktyorlar, zarbalar xoreografiyasi va effektlar.
// O'yin mantig'i yo'q — faqat match dan kelgan holatni ko'rsatadi.
import * as THREE from 'three';
import { Actor, FINGERS } from './actor.js';
import { CHARACTERS } from './characters.js';
import { SEAT_R, TABLE_Y, buildRoom, makeChair } from './room.js';
import { makeProp } from './props.js';
import { damageLevel, itemById, ITEMS } from '../shared/rules.js';
import { play } from './sound.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const rand = (a, b) => a + Math.random() * (b - a);

// AgX — fotoplyonkaga yaqin rang uzatish; kontrast va to'yinganlik biroz oshiriladi (oq-qora tumanli bo'lib qolmasin).
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('color = agxDefaultContrastApprox( color );',
  'color = agxDefaultContrastApprox( color );\n\tcolor = pow( max( color, vec3( 0.0 ) ), vec3( 1.2 ) );\n\tcolor = max( mix( vec3( dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ) ), color, 1.06 ), vec3( 0.0 ) );');

export class Stage {
  constructor(canvas, hooks) {
    this.hooks = hooks; // { chant, revealed, impact, sfx, label }
    this.mobile = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.toneMapping = THREE.AgXToneMapping; r.toneMappingExposure = 1.5;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.05, 30);
    this.set = buildRoom(r, this.scene, { mobile: this.mobile });
    this.chairs = Array.from({ length: 4 }, () => {
      this.chairMat ??= new THREE.MeshStandardMaterial({ color: '#6a3c20', roughness: 0.45 });
      this.cushion ??= new THREE.MeshStandardMaterial({ color: '#a3283a', roughness: 0.95 });
      const c = makeChair(this.chairMat, this.cushion); this.scene.add(c); return c;
    });
    this.cache = new Map(); this.actors = new Map(); // o'yinchi id -> Actor
    this.cues = []; this.clock = 0; this.freeze = 0; this.kick = 0;
    this.cam = { pos: V(0, 1.6, 2.6), at: V(0, 1, 0), fov: 38, goal: { pos: V(0, 1.6, 2.6), at: V(0, 1, 0), v: 38, h: 40 }, rate: 3 };
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.stars = this.makeStars(); this.bits = [];
    addEventListener('resize', () => this.resize());
    this.resize();
    let last = performance.now();
    const loop = (now) => { requestAnimationFrame(loop); const dt = Math.min(0.25, (now - last) / 1000); last = now; this.tick(dt); };
    requestAnimationFrame(loop);
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.mobile ? 1.75 : 2) * (this.quality ?? 1));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (this.shotFn) this.shot(this.shotFn, true);
  }

  // ------------------------------------------------------------ aktyorlar
  actorFor(char) {
    let p = this.cache.get(char);
    if (!p) {
      p = Actor.create(CHARACTERS[char], { hi: !this.mobile && (this.quality ?? 1) >= 0.7 });
      this.cache.set(char, p);
      p.catch(() => this.cache.delete(char));
    }
    return p;
  }

  /** O'tirganlarni almashtiradi. players: [{ id, char, seat }]; `me` — pastki/chap tomonda bo'ladi. */
  async seat(players, me, eyes = true) {
    const key = JSON.stringify([players.map((p) => [p.id, p.char]), me, eyes]);
    if (key === this.seatKey) return true;
    this.seatKey = key;
    const list = await Promise.all(players.map((p) => this.actorFor(p.char)));
    if (this.seatKey !== key) return false;
    for (const a of this.actors.values()) { a.group.removeFromParent(); a.returnDoppi(); a.firstPerson(false); }
    this.actors.clear();
    const n = players.length, mine = Math.max(0, players.findIndex((p) => p.id === me));
    players.forEach((p, i) => {
      const a = list[i], ang = Math.PI * 1.5 + ((i - mine) / n) * Math.PI * 2;
      a.group.position.set(Math.sin(ang) * SEAT_R, 0, Math.cos(ang) * SEAT_R);
      a.group.rotation.y = ang + Math.PI;
      a.id = p.id;
      this.scene.add(a.group); a.group.updateMatrixWorld(true);
      this.reset(a); this.actors.set(p.id, a);
    });
    this.chairs.forEach((c, i) => {
      c.visible = i < n;
      if (i < n) { const g = [...this.actors.values()][i].group; c.position.copy(g.position).addScaledVector(V(0, 0, -0.03).applyQuaternion(g.quaternion), 1); c.rotation.y = g.rotation.y; }
    });
    this.order = players.map((p) => p.id); this.me = me;
    this.setEyes(eyes ? this.actors.get(me) ?? null : null);
    // stol ustidagi choynak hech kimning qo'li tagida qolmasin
    this.set.tea.rotation.y = n === 2 ? 0 : Math.PI / n - Math.PI / 2 * (n === 4 ? 0 : 1);
    this.set.tea.visible = n < 4;
    return true;
  }
  reset(a) { a.drop(); a.dizzy = a.shake = a.laugh = 0; a.jolt.x.set(0, 0, 0); a.jolt.v.set(0, 0, 0); a.sit(1); a.face('neytral'); a.setDamage(0); this.dropRind(a); }

  // ------------------------------------------------------------ vaqt
  at(ms, fn) { this.cues.push({ t: this.clock + ms / 1000, fn }); }
  clear() { this.cues.length = 0; this.freeze = 0; }

  tick(dt) {
    if (this.paused) return;
    this.adapt(dt); // o'lcham almashsa tuval tozalanadi — shuning uchun chizishdan oldin
    this.realTime = (this.realTime ?? 0) + dt;
    this.clock += dt;
    const due = this.cues.filter((c) => c.t <= this.clock).sort((a, b) => a.t - b.t);
    if (due.length) { this.cues = this.cues.filter((c) => c.t > this.clock); due.forEach((c) => c.fn()); }
    this.freeze = Math.max(0, this.freeze - dt);
    const adt = this.freeze ? dt * 0.06 : dt;
    for (const a of this.actors.values()) a.update(adt);
    if (this.carry) this.updateCarry();
    if (this.fly) { const f = this.fly; f.t = Math.min(1, f.t + dt / 0.14); f.prop.group.position.lerpVectors(f.from, f.to, f.t).add(V(0, 0.08 * Math.sin(Math.PI * f.t), 0)); f.prop.group.rotation.x += dt * 6; }
    this.updateBits(adt); this.updateStars(dt); this.updateCamera(dt);
    this.set.lamp.rotation.z = 0.012 * Math.sin(this.realTime * 0.7) + this.kick * 0.05 * Math.sin(this.realTime * 9);
    this.renderer.render(this.scene, this.camera);
  }
  /** Sekin qurilmalarda piksel zichligini pasaytiradi. */
  adapt(dt) {
    this.slow = (this.slow ?? 0) * 0.98 + (dt > 0.04 ? 1 : 0) * 0.02;
    if (this.slow > 0.7 && (this.quality ?? 1) > 0.55) { this.quality = (this.quality ?? 1) * 0.8; this.slow = 0; this.resize(); if (this.quality < 0.7) for (const a of this.actors.values()) a.h.simplify(); }
  }

  // ------------------------------------------------------------ kamera
  shot(fn, snap = false, rate = 3) {
    this.shotFn = fn;
    const portrait = this.camera.aspect < 0.85, s = fn(portrait);
    Object.assign(this.cam.goal, { v: 38, h: 40, ...s }); this.cam.rate = rate;
    if (snap) { this.cam.pos.copy(s.pos); this.cam.at.copy(s.at); this.cam.fov = this.fovOf(this.cam.goal); }
  }
  fovOf(g) { return Math.min(72, Math.max(g.v, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(g.h / 2)) / this.camera.aspect)))); }
  /**
   * Birinchi shaxs ko'rinishi: kamera o'yinchining ko'zida turadi va boshi bilan yuradi.
   * look: { at: () => nuqta, drop, fov, roll, eye, rate } — drop: nuqta ekran o'rtasidan qancha yuqorida turadi (0..1).
   */
  setEyes(actor) {
    this.eyes = actor; this.look = null; this.ko = false; this.hooks.lids?.(0);
    actor?.firstPerson(true);
  }
  see(look) { const first = !this.look; this.look = { drop: 0.45, roll: 0, rate: 5, ...look }; if (first) this.eyeState = null; }
  updateEyes(dt) {
    const v = this.look, me = this.eyes, cam = this.camera, a = cam.aspect, t = this.realTime, j = me.jolt.x;
    const fov = (v.fov ?? 1) * (a < 0.85 ? 74 : a > 1.9 ? 59 : 62), eye = v.eye ? me.group.localToWorld(v.eye.clone()) : me.eyePoint(), at = v.at();
    const e = this.eyeState ??= { pos: eye.clone(), at: at.clone(), fov, roll: v.roll, drop: v.drop };
    const k = 1 - Math.exp(-dt * v.rate), kp = 1 - Math.exp(-dt * (v.eye ? 5 : 16));
    e.pos.lerp(eye, kp); e.at.lerp(at, k); e.fov += (fov - e.fov) * k; e.roll += (v.roll - e.roll) * k * 0.7; e.drop += (v.drop - e.drop) * k;
    this.kick *= Math.exp(-dt * 6);
    const d = e.at.clone().sub(e.pos), calm = this.calm ? 0.25 : 1, s = this.kick * 0.012 * calm;
    const yaw = Math.atan2(-d.x, -d.z), pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)) - Math.atan(e.drop * Math.tan(THREE.MathUtils.degToRad(e.fov / 2)));
    cam.position.copy(e.pos).add(V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(s * 0.5));
    const woozy = (me.dizzy + (v.eye ? 0.25 : 0)) * calm;
    cam.rotation.set(pitch - j.x * 0.7 * calm + rand(-s, s) + 0.004 * Math.sin(t * 0.7) + woozy * 0.03 * Math.sin(t * 1.9), yaw + j.y * 0.5 * calm + rand(-s, s) + 0.005 * Math.sin(t * 0.5), e.roll - j.z * 0.6 * calm + rand(-s, s) + woozy * 0.09 * Math.sin(t * 1.3), 'YXZ');
    // stolda yotganda o'z yoqamiz ko'zga kirmasin
    const near = this.ko && v.eye ? 0.17 : 0.05;
    if (Math.abs(cam.fov - e.fov) > 0.01 || cam.near !== near) { cam.fov = e.fov; cam.near = near; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
    this.set.key.position.copy(e.pos).add(V(0, 0.95, 0)).addScaledVector(V(-1, 0, 0).applyQuaternion(cam.quaternion), 1.15);
    this.set.key.target.position.copy(e.at);
  }
  /** Fazaga mos qarash. Kamera ko'zda bo'lmasa (menyu) eski umumiy planlar ishlaydi. */
  watch(kind, a, b, snap = false, rate = 3) {
    const me = this.eyes;
    if (!me) return this.shot(this.shots[kind](a, b), snap, rate);
    const mine = a === me || b === me, foe = a === me ? b : a, mid = () => a.headCenter().add(b.headCenter()).multiplyScalar(0.5);
    const seat = V(0, me.eyeSeat, 0.12); // yiqilgan tomoshabin ham stolni ko'rib tursin
    if (!mine) return this.see({ at: mid, drop: kind === 'strike' ? 0.2 : 0.35, eye: this.ko ? seat : null });
    const face = () => foe.headCenter();
    if (this.ko) return this.see({ at: face, drop: -0.05, roll: 0.75, fov: 1.05, eye: V(-0.02, 0.865, 0.27), rate: 3 });
    if (kind === 'hands') return this.see({ at: () => face().lerp(this.axes(a, b).mid.setY(1.0), 0.25), drop: 0.36, fov: 0.92 });
    if (kind === 'strike') return this.see({ at: face, drop: this.swinging ? -0.14 : 0.16 });
    if (kind === 'faceOf') return this.see({ at: face, drop: 0.12, fov: 0.72, rate: 7 });
    this.see({ at: face, drop: this.camera.aspect < 0.85 ? 0.5 : this.actors.size > 2 ? Math.min(0.66, 1 - 230 / innerHeight) : 0.66 });
  }
  updateCamera(dt) {
    if (this.eyes && this.look) return this.updateEyes(dt);
    this.camera.near = 0.05;
    const c = this.cam, k = 1 - Math.exp(-dt * c.rate), t = this.realTime;
    c.pos.lerp(c.goal.pos, k); c.at.lerp(c.goal.at, k); c.fov += (this.fovOf(c.goal) - c.fov) * k;
    this.kick *= Math.exp(-dt * 7);
    const cam = this.camera;
    cam.position.copy(c.pos).add(V(0.012 * Math.sin(t * 0.5), 0.008 * Math.sin(t * 0.7), 0)).add(V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(this.kick * 0.03));
    cam.lookAt(c.at);
    if (Math.abs(cam.fov - c.fov) > 0.01) { cam.fov = c.fov; cam.updateProjectionMatrix(); }
    this.set.key.position.copy(cam.position).add(V(0, 1.3, 0)).addScaledVector(V(1, 0, 0).applyQuaternion(cam.quaternion), 0.9);
    this.set.key.target.position.copy(c.at);
  }
  /** A→B juftligiga nisbatan o'qlar */
  axes(a, b) {
    const pa = a.group.position, dir = b.group.position.clone().sub(pa).setY(0).normalize();
    return { pa, pb: b.group.position, mid: pa.clone().add(b.group.position).multiplyScalar(0.5), dir, side: dir.clone().cross(UP) };
  }
  shots = {
    menu: (a) => (portrait) => { const f = V(0, 0, 1).applyQuaternion(a.group.quaternion), s = V(1, 0, 0).applyQuaternion(a.group.quaternion), p = a.group.position; return portrait ? { pos: p.clone().addScaledVector(f, 1.5).addScaledVector(s, 0.25).setY(1.3), at: p.clone().setY(0.72), v: 40, h: 34 } : { pos: p.clone().addScaledVector(f, 1.55).addScaledVector(s, 0.1).setY(1.32), at: p.clone().addScaledVector(s, this.camera.aspect > 1.2 ? -0.42 : 0).setY(1.04), v: 38, h: 40 }; },
    duel: (a, b) => (portrait) => { const x = this.axes(a, b); return portrait
      ? { pos: x.pa.clone().addScaledVector(x.dir, -0.85).addScaledVector(x.side, 0.72).setY(1.78), at: x.mid.clone().addScaledVector(x.dir, 0.1).setY(0.86), v: 40, h: 40 }
      : { pos: x.mid.clone().addScaledVector(x.dir, -0.8).addScaledVector(x.side, 1.75).setY(1.6), at: x.mid.clone().addScaledVector(x.dir, -0.04).setY(0.9), v: 40, h: 54 }; },
    hands: (a, b) => (portrait) => { const x = this.axes(a, b); return portrait
      ? { pos: x.mid.clone().addScaledVector(x.dir, -0.75).addScaledVector(x.side, 1.35).setY(1.6), at: x.mid.clone().addScaledVector(x.dir, 0.02).setY(0.93), v: 40, h: 40 }
      : { pos: x.mid.clone().addScaledVector(x.dir, -0.35).addScaledVector(x.side, 1.6).setY(1.4), at: x.mid.clone().setY(1.0), v: 36, h: 50 }; },
    strike: (a, b) => (portrait) => { const x = this.axes(a, b); return portrait
      ? { pos: x.mid.clone().addScaledVector(x.dir, -0.55).addScaledVector(x.side, 1.75).setY(1.6), at: x.mid.clone().addScaledVector(x.dir, 0.12).setY(1.12), v: 40, h: 42 }
      : { pos: x.mid.clone().addScaledVector(x.dir, -0.45).addScaledVector(x.side, 2.0).setY(1.55), at: x.mid.clone().setY(1.14), v: 40, h: 52 }; },
    faceOf: (b, a) => (portrait) => { const x = this.axes(a, b), h = b.headCenter(); return { pos: h.clone().addScaledVector(x.dir, portrait ? -0.72 : -0.78).addScaledVector(x.side, 0.42).add(V(0, 0.1, 0)), at: h.clone().add(V(0, portrait ? -0.1 : -0.07, 0)), v: 30, h: 26 }; },
  };

  // ------------------------------------------------------------ sahnalar
  async showMenu(char, other) {
    this.clear(); this.phaseKey = null; this.stars.visible = false; this.dropCarry();
    const ok = await this.seat([{ id: 'men', char }, { id: 'raqib', char: other }], 'men', false);
    if (!ok) return;
    const a = this.actors.get('men'), b = this.actors.get('raqib');
    for (const x of [a, b]) this.reset(x);
    a.lookAt = () => this.camera.position; a.face('tabassum'); b.lookAt = () => a.headCenter();
    this.shot(this.shots.menu(a), !this.menuShown, 4); this.menuShown = true;
  }

  /** Yangi holat keldi. Sahna shu fazaga o'tadi; oldingi faza yarim qolgan bo'lsa to'g'rilanadi. */
  apply(view) {
    const key = [view.phase, view.round, view.pair, view.phase === 'choose' ? view.seq : ''].join();
    const same = view.phase === this.phase && view.round === this.round && String(view.pair) === this.pairKey && view.phase !== 'strike';
    for (const p of view.players) if (p.left) this.actors.get(p.id)?.face('hushsiz');
    if (same && this.phaseKey) { this.phaseKey = key; return; }
    if (view.phase === 'strike' && this.phase === 'strike' && this.round === view.round) return;
    Object.assign(this, { phaseKey: key, phase: view.phase, round: view.round, pairKey: String(view.pair) });
    this.clear(); this.dropCarry();
    if (this.eyes && view.players.find((p) => p.id === this.me)?.hp > 0 && this.ko) { this.ko = false; this.hooks.lids?.(0); }
    const [a, b] = view.pair.map((id) => this.actors.get(id));
    const lead = view.pair.includes(this.me) ? this.actors.get(this.me) : a, foe = lead === a ? b : a;
    for (const p of view.players) {
      const x = this.actors.get(p.id); if (!x) continue;
      x.drop(); x.shake = 0; x.laugh = 0; this.dropRind(x);
      const hp = view.phase === 'strike' && view.strike.to === p.id ? view.strike.hpBefore : p.hp;
      x.setDamage(damageLevel(hp));
      if (hp > 0) { x.dizzy = 0; if (!view.pair.includes(p.id)) { x.sit(500); x.face(x.level > 2 ? 'xavotir' : 'tabassum', 0.6); x.lookAt = () => V(0, 1.05, 0); } } else this.slump(x, 10);
    }
    this.stars.visible = this.stars.sticky = view.players.some((p) => p.hp <= 0) && view.phase !== 'strike';
    const down = view.players.find((p) => p.hp <= 0); this.starOn = down && this.actors.get(down.id);
    const skip = view.msLeft; // qayta ulanganda faza yarmida bo'lishi mumkin
    this[view.phase]?.(view, lead, foe, a, b, skip);
  }

  intro(view, lead, foe) {
    for (const x of this.actors.values()) { x.sit(500); x.face('tabassum'); x.lookAt = () => (x === lead ? foe : lead).headCenter(); }
    this.watch('duel', lead, foe, false, 2);
  }

  /** Mushtni stol ustida ushlash holati */
  rps(x, foe, gesture, lift = 0) {
    const t = x.group.worldToLocal(foe.group.position.clone()).setY(0), near = Math.min(1, t.length() / (SEAT_R * 2)); t.normalize();
    const left = UP.clone().cross(t), p = t.clone().multiplyScalar(0.465 * near ** 1.5).addScaledVector(left, -0.08).setY(0.99 + lift);
    // Qog'oz va qaychi panjasi sal ko'tarilib turadi: ishora o'zimizga ham, ro'paradagiga ham ochiq ko'rinadi.
    const open = gesture !== 'tosh', tilt = open ? 0.62 : lift > 0 ? 0.45 : 0.1;
    const palm = open ? V(0, -1, 0).addScaledVector(t, tilt).addScaledVector(left, gesture === 'qaychi' ? 0.18 : 0.1) : left.clone().add(V(0, -0.35, 0));
    return x.hand('R', open ? p.add(V(0, -0.03, 0)) : p, t.clone().add(V(0, tilt, 0)).addScaledVector(left, 0.12), palm);
  }
  toward(x, foe) { const t = x.group.worldToLocal(foe.group.position.clone()); return Math.atan2(t.x, t.z); }

  choose(view, lead, foe, a, b) {
    for (const [x, y] of [[a, b], [b, a]]) {
      const yaw = this.toward(x, y);
      x.move({ hips: V(0, 0.58, 0), hipsRot: V(0, yaw * 0.25, 0), spine: V(0.16, yaw * 0.45, 0), head: V(), handR: this.rps(x, y, 'tosh', 0), handL: x.tableHand('L'), fingR: FINGERS.tosh, fingL: FINGERS.dam }, 550);
      x.face('diqqat'); x.lookAt = () => y.headCenter();
    }
    this.watch('duel', lead, foe, false, 2.6);
  }

  reveal(view, lead, foe, a, b, left) {
    const r = view.result, beat = 430, T0 = 120;
    this.watch('hands', lead, foe, false, 3.4);
    for (const [x, y] of [[a, b], [b, a]]) { x.lookAt = () => this.axes(a, b).mid.setY(1.0); x.face('diqqat'); x.move({ handR: this.rps(x, y, 'tosh'), fingR: FINGERS.tosh }, 100); }
    if (left > 3000) ['Don', 'don', 'zik!'].forEach((w, i) => {
      this.at(T0 + i * beat, () => { for (const [x, y] of [[a, b], [b, a]]) x.move({ handR: this.rps(x, y, 'tosh', 0.13) }, beat * 0.45, 'out'); });
      this.at(T0 + i * beat + beat * 0.5, () => {
        for (const [x, y] of [[a, b], [b, a]]) { const g = i === 2 ? r.choices[x.id] : 'tosh'; x.move({ handR: this.rps(x, y, g), fingR: FINGERS[g] }, beat * 0.36, 'in'); }
        play(i === 2 ? 'zik' : 'don'); this.hooks.chant(w, i);
      });
    });
    const T = left > 3000 ? T0 + 3 * beat + 250 : 0;
    this.at(T, () => {
      if (left <= 3000) for (const [x, y] of [[a, b], [b, a]]) x.move({ handR: this.rps(x, y, r.choices[x.id]), fingR: FINGERS[r.choices[x.id]] }, 200);
      this.hooks.revealed(view);
      if (!r.winner) { play('draw'); for (const x of [a, b]) x.face('hayrat', 0.7); return; }
      const w = this.actors.get(r.winner), l = this.actors.get(r.loser);
      w.face('kulgi'); l.face('hayrat'); w.lookAt = () => l.headCenter(); l.lookAt = () => w.headCenter();
      this.at(900, () => { play('coin'); w.move({ handR: w.hand('R', V(-0.3, 1.22, 0.24), V(0.1, 1, 0.1), V(0.6, 0, -0.8)), fingR: FINGERS.tosh }, 350, 'back'); l.face('xavotir'); });
    });
  }

  shop(view, lead, foe) {
    const w = this.actors.get(view.result.winner), l = this.actors.get(view.result.loser);
    w.sit(500).face('mugambir'); w.lookAt = () => l.headCenter();
    // G'olib kaftlarini ustma-ust qo'yib tanlaydi; o'z ko'zimizda esa ikkala qo'l ham ochiq ko'rinib turadi.
    const y = TABLE_Y + 0.031 * w.limb.RightHand.size.k;
    if (w !== this.eyes) w.move({ handL: w.hand('L', V(0.115, y, 0.42), V(-0.84, 0.06, 0.52), V(-0.05, -1, 0)), handR: w.hand('R', V(-0.105, y + 0.047, 0.44), V(0.88, 0.02, 0.36), V(0.05, -1, 0)) }, 600);
    l.sit(500).face('xavotir'); l.lookAt = () => w.headCenter(); l.shake = 0.35;
    this.watch('duel', lead, foe, false, 2.4);
  }

  strike(view, lead, foe, _a, _b, left) {
    const s = view.strike, item = itemById(s.item), A = this.actors.get(s.by), B = this.actors.get(s.to);
    const total = item.ms + (s.ko ? 1800 : 0), after = damageLevel(s.hpBefore - s.dmg);
    if (left < total - 1500) { // kech ulandik — natijani darhol ko'rsatamiz
      B.setDamage(after); this.hooks.impact(view); if (s.ko) { this.slump(B, 400); this.orbit(B, true); } this.watch('duel', lead, foe); return;
    }
    play('buy');
    const prop = item.move === 'flick' ? null : makeProp(item.id);
    B.lookAt = () => (prop?.group.parent ? prop.group.getWorldPosition(V()) : A.headCenter()); A.lookAt = () => B.headCenter();
    B.face('hayrat', 0.9); A.face('mugambir'); B.shake = 0.5;
    this.swinging = false; this.watch('strike', lead, foe, false, 3);
    if (A === this.eyes) this.at(1150, () => { this.swinging = true; this.watch('strike', lead, foe, false, 3); });
    const ctx = { view, s, item, A, B, prop, after };
    const hitAt = this[{ flick: 'doFlick', saw: 'doSaw', smash: 'doSmash' }[item.move] ?? 'doSwing'](ctx);
    // yakun: joyiga o'tiradi
    this.at(hitAt + 1500, () => { A.sit(700); A.face('kulgi'); A.laugh = 1; });
    this.at(hitAt + 1750, () => A.drop());
    this.at(hitAt + 2300, () => { A.laugh = 0; A.face('tabassum'); this.watch('duel', lead, foe, false, 2.4); });
  }

  /** Aktyor kafti `hands` nuqtalariga yetadigan darajada turib-engashadi. */
  lean(A, B, hands, min = 0) {
    const yaw = this.toward(A, B), save = A.pose, twist = hands.handL ? 0 : 0.42;
    const goal = (k) => ({ hips: V(0, THREE.MathUtils.lerp(0.58, A.standY, Math.min(1, k * 1.7)), 0.21 * k), hipsRot: V(0.42 * k, yaw * 0.6, 0), spine: V(0.06 + 1.0 * Math.max(0, k - 0.18), yaw * 0.4 + twist * k, 0), head: V(-0.4 * k, 0, 0) });
    const joints = Object.keys(hands).map((h) => (h === 'handR' ? 'Right' : 'Left'));
    let g;
    for (let k = min; k <= 1.001; k += 0.05) {
      g = goal(k);
      A.pose = { ...save, ...g, ...hands }; A.solve(A.time);
      if (joints.every((j) => A.P[j + 'Arm'].distanceTo(hands[j === 'Right' ? 'handR' : 'handL'].p) < (A.limb[j + 'Arm'].l1 + A.limb[j + 'Arm'].l2) * 0.97)) break;
    }
    const short = Math.max(...joints.map((j) => A.P[j + 'Arm'].distanceTo(hands[j === 'Right' ? 'handR' : 'handL'].p) - (A.limb[j + 'Arm'].l1 + A.limb[j + 'Arm'].l2) * 0.97));
    A.pose = save;
    // Qo'l baribir yetmasa, raqib boshini yaqinroq tutib beradi.
    if (short > 0.005) B.move({ hipsRot: V(B.pose.hipsRot.x + Math.min(0.25, short * 0.6), B.pose.hipsRot.y, 0), spine: V(Math.min(1, B.pose.spine.x + short * 1.7), B.pose.spine.y, 0) }, 380);
    return g;
  }
  local(A, w) { return A.group.worldToLocal(w.clone()); }
  bow(B) { B.move({ hipsRot: V(0.14, B.pose.hipsRot.y, 0), spine: V(0.4, B.pose.spine.y, 0), head: V(-0.05, 0, 0), handR: B.tableHand('R'), handL: B.tableHand('L') }, 600); }

  /** Dastasi ushlanadigan jihozlar: tepadan (bolta, bolg'a) yoki yondan (tova, tovuq, gazeta) */
  doSwing({ view, item, A, B, prop, after }) {
    const over = item.move === 'overhead', hits = item.hits ?? 1, gap = 430;
    A.hold(prop, over ? 'chop' : 'slap'); this.pop(prop.group);
    const dirL = this.local(A, B.group.position).setY(0).normalize(), right = dirL.clone().cross(UP);
    const sx = A === this.eyes && this.camera.aspect < 0.85 ? -0.09 : -0.19; // tik ekranda jihoz chetda qolib ketmasin
    const show = A.toolHand(prop, null, V(0.1, 0.9, 0.42), over ? dirL.clone() : right.clone().negate(), V(sx, 0.97, 0.42));
    A.move({ handR: show, fingR: A.grip, spine: V(-0.04, 0, 0) }, 420, 'back');
    this.at(80, () => { A.lookAt = () => prop.group.localToWorld(prop.head.clone()); });
    let lean;
    this.at(850, () => {
      A.lookAt = () => B.headCenter(); this.bow(B); B.face('qorquv'); B.shake = 1; A.face('gazab');
    });
    const windup = () => {
      const sh = A.P.RightArm.clone();
      return over
        ? A.toolHand(prop, null, V(0, 0.45, 0).addScaledVector(dirL, -0.9), V(0, 1, 0).addScaledVector(dirL, 0.4), sh.clone().add(V(0, 0.33, 0)).addScaledVector(right, 0.05))
        : A.toolHand(prop, null, right.clone().addScaledVector(dirL, 0.15).add(V(0, 0.45, 0)), dirL.clone().addScaledVector(right, -0.2), sh.clone().addScaledVector(right, 0.3).add(V(0, 0.08, 0)).addScaledVector(dirL, 0.1));
    };
    const target = () => {
      if (over) { const p = this.local(A, B.headTop()).add(V(0, -0.012, 0)); return A.toolHand(prop, p, dirL.clone().add(V(0, -0.12, 0)), V(0, -1, 0)); }
      const p = this.local(A, B.headCenter()).addScaledVector(right, B.h.head.width / 2 + 0.004).add(V(0, 0.045, 0)).addScaledVector(dirL, -0.02);
      return A.toolHand(prop, p, dirL.clone().add(V(0, 0.06, 0)).addScaledVector(right, -0.1), right.clone().negate());
    };
    this.at(1250, () => { lean = this.lean(A, B, { handR: target() }, over ? 0.45 : 0.3); this.at(400, () => { lean = this.lean(A, B, { handR: target() }, over ? 0.45 : 0.3); }); A.move({ ...lean, spine: lean.spine.clone().add(V(-0.38, over ? 0 : -0.3, 0)), handL: A.hand('L', V(0.24, 0.79, 0.44), V(0.1, -0.1, 1), V(0, -1, 0)) }, 520, 'inOut'); });
    this.at(1420, () => A.move({ handR: windup() }, 420));
    const T = 2050;
    for (let i = 0; i < hits; i++) {
      this.at(T + i * gap, () => { play('whoosh'); A.move({ handR: target(), spine: lean.spine }, 150, 'in'); });
      this.at(T + i * gap + 150, () => this.impact(view, B, item, after, i, hits, over ? V(0, -1, 0) : right.clone().negate().applyQuaternion(A.group.quaternion), i === hits - 1));
      if (i < hits - 1) this.at(T + i * gap + 215, () => A.move({ handR: windup(), spine: lean.spine.clone().add(V(-0.15, -0.3, 0)) }, 200));
    }
    const end = T + (hits - 1) * gap + 150;
    this.at(end + 420, () => A.move({ handR: A.toolHand(prop, null, V(-0.25, 1, 0.1), over ? dirL.clone() : right.clone().negate(), V(-0.28, 1.12, 0.36)), spine: V(0.02, 0, 0), hips: V(0, A.standY, 0.06) }, 520));
    return end;
  }

  doFlick({ view, item, A, B, after }) {
    const dirL = this.local(A, B.group.position).setY(0).normalize(), left = UP.clone().cross(dirL);
    A.move({ handR: A.hand('R', V(-0.13, 1.0, 0.46), V(0.12, 0.85, 0.5), V(0.75, 0.1, -0.65)), fingR: FINGERS.chert }, 420, 'back');
    A.lookAt = () => A.group.localToWorld(A.pose.handR.p.clone());
    for (const t of [560, 760]) { this.at(t, () => { A.move({ fingR: FINGERS.chertdi }, 60); play('tick'); }); this.at(t + 90, () => A.move({ fingR: FINGERS.chert }, 90)); }
    this.at(950, () => { A.lookAt = () => B.forehead(); this.bow(B); B.move({ hipsRot: V(0.2, 0, 0), spine: V(0.52, 0, 0), head: V(-0.3, 0, 0) }, 600); B.face('qorquv'); B.shake = 0.8; });
    // chertadigan o'rta barmoq uchi: bilakdan ~0.17 m
    const target = (gap) => { const f = this.local(A, B.forehead()); return A.hand('R', f.addScaledVector(dirL, -0.176 - gap).add(V(0, -0.012, 0)), dirL.clone().add(V(0, 0.08, 0)), left.clone().add(V(0, -0.25, 0))); };
    this.at(1550, () => A.move({ ...this.lean(A, B, { handR: target(0) }), handR: target(0.02) }, 560));
    this.at(2130, () => A.move({ ...this.lean(A, B, { handR: target(0) }), handR: target(0.004) }, 260));
    this.at(2500, () => { A.move({ fingR: FINGERS.chertdi }, 60, 'linear'); });
    this.at(2545, () => this.impact(view, B, item, after, 0, 1, V(0, 0, 0).addScaledVector(dirL, 1).applyQuaternion(A.group.quaternion), true));
    return 2545;
  }

  doSaw({ view, item, A, B, prop, after }) {
    A.hold(prop, 'saw'); this.pop(prop.group);
    const dirL = this.local(A, B.group.position).setY(0).normalize(), right = dirL.clone().cross(UP);
    A.move({ handR: A.toolHand(prop, null, V(0.12, 0.8, 0.6), dirL.clone().add(V(0, -0.6, 0)), V(A === this.eyes && this.camera.aspect < 0.85 ? -0.09 : -0.18, 0.97, 0.42)), fingR: A.grip }, 420, 'back');
    this.at(850, () => { this.bow(B); B.face('qorquv'); B.shake = 1.2; A.face('diqqat'); });
    const target = (o) => A.toolHand(prop, this.local(A, B.headTop()).add(V(0, 0.004, 0)).addScaledVector(dirL, o), dirL.clone().addScaledVector(right, -0.12).add(V(0, -0.05, 0)), V(0, -1, 0));
    this.at(1200, () => A.move({ ...this.lean(A, B, { handR: target(0.05) }, 0.35), handR: target(-0.08) }, 480));
    this.at(1660, () => A.move({ ...this.lean(A, B, { handR: target(0.05) }, 0.35), handR: target(-0.08) }, 190));
    const n = 7, step = 300, T = 1850;
    for (let i = 0; i < n; i++) this.at(T + i * step, () => {
      play('saw'); A.move({ handR: target(i % 2 ? -0.1 : 0.09) }, step * 0.92);
      B.hit(0.5, i % 2 ? 0.8 : -0.8, i % 2 ? 0.7 : -0.7); this.kick = 0.25;
      this.burst(B.headTop(), 9, { colors: ['#e8c48c', '#d8ab6a', '#f4deb0'], size: 0.009, speed: 0.9, up: 1.3, dir: dirL.clone().applyQuaternion(A.group.quaternion).multiplyScalar(i % 2 ? -0.5 : 0.5) });
      if (i % 2 === 0) this.hooks.sfx('G‘IRT', B.headTop(), i);
    });
    const end = T + n * step + 60;
    this.at(end, () => { play('crack'); this.impact(view, B, item, after, 0, 1, V(0, -1, 0), true); });
    this.at(end + 380, () => A.move({ handR: A.toolHand(prop, null, V(-0.2, 1, 0.1), dirL, V(-0.28, 1.12, 0.34)), hips: V(0, A.standY, 0.05), spine: V(0.02, 0, 0) }, 500));
    return end;
  }

  doSmash({ view, item, A, B, prop, after }) {
    const dirL = this.local(A, B.group.position).setY(0).normalize(), right = dirL.clone().cross(UP), R = 0.14;
    // tarvuz ikki kaft orasida yuradi
    this.scene.add(prop.group); this.carry = { A, prop }; prop.group.scale.setScalar(0.01); this.pop(prop.group);
    const both = (c, f) => ({ handR: A.hand('R', c.clone().addScaledVector(right, R + 0.012).addScaledVector(f, -0.08), f.clone().addScaledVector(right, -0.25), right.clone().negate()), handL: A.hand('L', c.clone().addScaledVector(right, -R - 0.012).addScaledVector(f, -0.08), f.clone().addScaledVector(right, 0.25), right.clone()) });
    A.move({ ...both(V(0, 0.95, 0.49), dirL.clone()), fingR: FINGERS.yoy, fingL: FINGERS.yoy }, 420, 'back');
    this.at(850, () => { this.bow(B); B.face('qorquv'); B.shake = 1.2; A.face('gazab'); });
    const target = () => both(this.local(A, B.headTop()).add(V(0, 0.13, 0)).addScaledVector(dirL, -0.03), dirL.clone().add(V(0, -0.35, 0)));
    let lean;
    this.at(1150, () => { lean = this.lean(A, B, target(), 0.5); A.move({ ...lean, spine: lean.spine.clone().add(V(-0.55, 0, 0)), ...both(A.P.Neck.clone().add(V(0, 0.75, 0.06)).setY(1.95), V(0, 0.8, 0.5)) }, 700); });
    this.at(2150, () => { play('whoosh'); A.move({ ...target(), spine: lean.spine }, 210, 'in'); });
    this.at(2290, () => { const from = prop.group.position.clone(), to = B.headTop().add(V(0, 0.02, 0)); this.carry = null; this.fly = { prop, from, to, t: 0 }; });
    this.at(2430, () => {
      prop.group.removeFromParent(); this.fly = null;
      this.impact(view, B, item, after, 0, 1, V(0, -1, 0), true); this.rind(B);
      const p = B.headTop();
      this.burst(p, 46, { colors: ['#e5383b', '#ef5a50', '#d62839'], size: 0.026, speed: 2, up: 1.8 }); this.burst(p, 20, { colors: ['#1d1414'], size: 0.007, speed: 2.2, up: 1.7 });
      this.burst(p, 14, { colors: ['#2f7d32', '#0f3d18', '#dfeac0'], size: 0.04, speed: 1.7, up: 1.6, flat: true });
    });
    this.at(2800, () => A.move({ hips: V(0, A.standY, 0.04), spine: V(0, 0, 0), handR: A.hand('R', V(-0.3, 1.2, 0.3), V(-0.3, 1, 0.2), V(0.4, 0.1, 0.9)), handL: A.hand('L', V(0.3, 1.2, 0.3), V(0.3, 1, 0.2), V(-0.4, 0.1, 0.9)) }, 450));
    return 2430;
  }
  dropCarry() { this.carry?.prop.group.removeFromParent(); this.fly?.prop.group.removeFromParent(); this.carry = this.fly = null; }
  updateCarry() {
    const { A, prop } = this.carry, c = V();
    for (const s of ['Right', 'Left']) c.add(A.P[s + 'Hand'].clone().add(A.limb[s + 'Hand'].fwd.clone().multiplyScalar(0.09).addScaledVector(A.limb[s + 'Hand'].palm, 0.0).applyQuaternion(A.D[s + 'Hand'])));
    prop.group.position.copy(A.group.localToWorld(c.multiplyScalar(0.5))).add(V(0, -0.12, 0));
  }

  impact(view, B, item, after, i, hits, dir, final) {
    const heavy = Math.min(1.5, 0.35 + item.dmg / 30) / (hits > 1 ? 1.5 : 1), loc = dir.clone().applyQuaternion(B.group.quaternion.clone().invert());
    play(item.sound); this.freeze = 0.05 + 0.05 * heavy; this.kick = heavy;
    B.hit(Math.abs(loc.y) * 5 * heavy - loc.z * -6 * heavy * (item.move === 'flick' ? 1 : 0.6), loc.x * 6 * heavy, -loc.x * 7 * heavy);
    if (Math.abs(loc.y) > 0.5) B.move({ hips: V(0, 0.56, 0), spine: V(0.56, 0, 0) }, 70, 'out');
    const at = item.move === 'flick' ? B.forehead() : B.headTop();
    this.hooks.sfx({ flick: 'CHIRT!', paper: 'SHAP!', squeak: 'CHIYQ!', clang: 'DANG!', thud: 'DO‘P!', chop: 'QARS!', saw: 'QARS!', splat: 'SHALOP!' }[item.sound] ?? 'TAQ!', at, i, true);
    B.face('ogriq');
    if (B === this.eyes) this.hooks.pain?.(heavy, final ? after : B.level, final);
    if (item.id === 'tovuq') this.burst(at, 6, { colors: ['#f4c52b', '#ffe27a'], size: 0.02, speed: 1, up: 1.2, flat: true });
    if (!final) return;
    B.shake = 0; B.setDamage(after); B.knockDoppi(dir.clone().setY(0).add(V(0.2, 0, 0.3)));
    if (after >= 2) { this.burst(at, 8 + after * 5, { colors: ['#f3dcc0', '#e6bd97', '#fff3df'], size: 0.013, speed: 1.6, up: 1.5, flat: true }); if (item.sound !== 'chop') play('crack'); }
    this.hooks.impact(view);
    const ko = view.strike.ko, A = this.actors.get(view.strike.by);
    this.at(480, () => this.watch('faceOf', B, A, false, 8));
    if (item.dmg > 12 || ko) { this.orbit(B, ko); this.at(260, () => play('dizzy')); }
    if (ko) {
      B.dizzy = 1; this.at(320, () => B.face('karaxt'));
      this.at(1700, () => { this.slump(B, 650); play('thud'); this.at(500, () => { this.kick = 0.6; play('don'); }); this.watch('strike', A, B); });
      return;
    }
    // boshini changallaydi
    this.at(420, () => {
      const c = B.P.Head.clone().add(V(0, 0.09, B === this.eyes ? 0.1 : 0.02));
      B.move({ spine: V(0.28, 0, 0), handR: B.hand('R', c.clone().add(V(-0.15, 0.0, 0.05)), V(0.35, 1, -0.1), V(0.95, -0.2, -0.2)), handL: B.hand('L', c.clone().add(V(0.15, 0.0, 0.05)), V(-0.35, 1, -0.1), V(-0.95, -0.2, -0.2)), fingR: FINGERS.yoy, fingL: FINGERS.yoy }, 320, 'out');
      if (item.dmg > 20) B.dizzy = 0.45;
    });
    this.at(1700, () => { B.dizzy = 0; B.sit(600); B.face('xafa'); B.lookAt = () => A.headCenter(); if (!this.stars.sticky) this.stars.visible = false; this.dropRind(B); });
  }

  slump(x, ms) {
    if (x === this.eyes) { this.ko = true; this.hooks.lids?.(0.55); }
    x.dizzy = 0; x.shake = 0; x.laugh = 0; x.lookAt = null; x.face('hushsiz');
    x.move({ hips: V(0, 0.57, 0.02), hipsRot: V(0.12, 0, 0), spine: V(1.1, 0.1, 0.05), head: V(0.12, 0.75, 0.12), handR: x.hand('R', V(-0.3, 0.785, 0.55), V(0.35, -0.03, 0.9), V(0, -1, 0)), handL: x.hand('L', V(0.3, 0.785, 0.5), V(-0.5, -0.03, 0.85), V(0, -1, 0)), fingR: FINGERS.dam, fingL: FINGERS.dam }, ms, ms > 100 ? 'in' : 'linear');
  }

  over(view, lead, foe) {
    const w = this.actors.get(view.winner);
    if (!w) return;
    const l = this.actors.get(view.pair.find((id) => id !== view.winner)) ?? foe;
    const cheer = () => {
      const own = w === this.eyes, up = (sd) => (own ? w.hand(sd > 0 ? 'L' : 'R', V(sd * 0.21, 1.02, 0.44), V(-sd * 0.12, 1, 0.3), V(-sd * 0.6, 0.1, -0.75)) : w.hand(sd > 0 ? 'L' : 'R', V(sd * 0.34, 1.78, 0.12), V(-sd * 0.05, 1, 0.1), V(-sd * 0.4, 0, 0.9)));
      w.move({ hips: own ? V(0, 0.6, 0) : V(0, w.standY, 0.2), hipsRot: V(), spine: V(own ? 0.08 : -0.03, 0, 0), handR: up(-1), handL: up(1), fingR: FINGERS.tosh, fingL: FINGERS.tosh }, 650, 'back');
      w.face('kulgi'); w.lookAt = () => this.camera.position; w.laugh = 0.6;
    };
    w.sit(200); this.at(250, cheer); this.at(3800, () => { w.laugh = 0; w.sit(900); w.face('tabassum'); });
    const x = this.axes(w, l);
    if (this.eyes) this.see(w === this.eyes ? { at: () => l.headCenter(), drop: 0.3 } : this.ko ? { at: () => w.headCenter(), drop: 0.1, roll: 0.55, fov: 1.1, eye: V(-0.02, 0.9, 0.24), rate: 2.5 } : { at: () => w.headCenter(), drop: 0.2 });
    else this.shot((p) => p ? { pos: x.mid.clone().addScaledVector(x.dir, 0.55).addScaledVector(x.side, 1.7).setY(1.6), at: x.mid.clone().addScaledVector(x.dir, -0.12).setY(1.28), v: 44, h: 46 } : { pos: x.mid.clone().addScaledVector(x.dir, 0.75).addScaledVector(x.side, 2.05).setY(1.5), at: x.mid.clone().addScaledVector(x.dir, -0.1).setY(1.3), v: 52, h: 54 }, false, 2.2);
    play(view.players.some((p) => p.id === this.me) && view.winner !== this.me ? 'lose' : 'win');
  }

  // ------------------------------------------------------------ effektlar
  pop(g) { const t0 = this.realTime; const grow = () => { const k = Math.min(1, (this.realTime - t0) / 0.3); g.scale.setScalar(Math.max(0.01, 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2)); if (k < 1) this.at(8, grow); else g.scale.setScalar(1); }; grow(); }

  burst(at, n, { colors, size, speed = 1, up = 1, dir = V(), flat = false }) {
    this.geoBox ??= new THREE.DodecahedronGeometry(1, 0); this.geoFlat ??= (() => { const g = new THREE.TetrahedronGeometry(1, 0); g.scale(1, 0.25, 1); return g; })();
    this.bitMats ??= new Map();
    for (let i = 0; i < n; i++) {
      const c = colors[i % colors.length];
      if (!this.bitMats.has(c)) this.bitMats.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }));
      const m = new THREE.Mesh(flat ? this.geoFlat : this.geoBox, this.bitMats.get(c));
      m.position.copy(at).add(V(rand(-0.04, 0.04), 0, rand(-0.04, 0.04))); m.userData.s = size * rand(0.5, 1.3); m.scale.setScalar(m.userData.s); m.castShadow = true;
      const a = rand(0, 7), v = speed * rand(0.2, 1);
      this.scene.add(m); this.bits.push({ m, v: V(Math.cos(a) * v, up * rand(0.4, 1.3), Math.sin(a) * v).add(dir), w: V(rand(-9, 9), rand(-9, 9), rand(-9, 9)), t: 0, life: rand(1.4, 2.8) });
    }
  }
  updateBits(dt) {
    this.bits = this.bits.filter((b) => {
      b.t += dt; b.v.y -= 7 * dt; const p = b.m.position; p.addScaledVector(b.v, dt);
      const floor = Math.hypot(p.x, p.z) < 0.46 && p.y > 0.6 ? 0.745 : 0.02;
      if (p.y < floor) { p.y = floor; b.v.set(b.v.x * 0.4, Math.abs(b.v.y) * 0.3, b.v.z * 0.4); b.w.multiplyScalar(0.4); }
      b.m.rotation.x += b.w.x * dt; b.m.rotation.y += b.w.y * dt; b.m.rotation.z += b.w.z * dt;
      const left = b.life - b.t; if (left < 0.4) b.m.scale.setScalar(b.m.userData.s * Math.max(0.01, left / 0.4));
      if (left <= 0) b.m.removeFromParent();
      return left > 0;
    });
  }
  /** Tarvuz po'chog'i boshda qalpoqdek qoladi */
  rind(B) {
    const h = B.h.head, g = new THREE.Group(), geo = new THREE.SphereGeometry(0.128, 36, 14, 0, Math.PI * 2, 0, Math.PI * 0.46), src = makeProp('tarvuz');
    const p = geo.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.05) p.setY(i, p.getY(i) + 0.016 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 9));
    geo.computeVertexNormals();
    const skin = src.group.children[0].material.clone(); skin.side = THREE.FrontSide;
    g.add(new THREE.Mesh(geo, skin), new THREE.Mesh(geo.clone().scale(0.96, 0.96, 0.96), new THREE.MeshStandardMaterial({ color: '#e0474a', side: THREE.DoubleSide, roughness: 0.5 })));
    g.traverse((o) => { o.castShadow = true; });
    B.attachToHead(g, V(0, h.top - 0.075, (h.front + h.back) / 2 - 0.012), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.18, 0, 0.12))); g.visible = !B.fp; B.rindG = g;
  }
  dropRind(B) { B.rindG?.removeFromParent(); B.rindG = null; }

  makeStars() {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    g.translate(32, 32); g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 12 : 28; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath();
    g.fillStyle = '#ffd23f'; g.fill(); g.lineWidth = 3; g.lineJoin = 'round'; g.strokeStyle = '#b26a00'; g.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const grp = new THREE.Group(); grp.visible = false;
    for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, toneMapped: false, transparent: true })); s.scale.setScalar(0.05); grp.add(s); }
    this.scene.add(grp); return grp;
  }
  orbit(B, sticky) { this.starOn = B; this.stars.visible = true; this.stars.sticky = sticky; }
  updateStars() {
    if (!this.stars.visible || !this.starOn) return;
    const own = this.starOn === this.eyes, c = own ? this.camera.position.clone().add(V(0, 0.1, 0)) : this.starOn.headTop().add(V(0, 0.05, 0)), r = own ? 0.36 : 0.17;
    this.stars.children.forEach((s, i) => { const a = this.realTime * 3.2 + i / 6 * Math.PI * 2; s.position.set(c.x + Math.cos(a) * r, c.y + 0.025 * Math.sin(a * 2), c.z + Math.sin(a) * r); s.material.rotation = a; });
  }
  project(w) { const p = w.clone().project(this.camera); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight }; }
}

/** Jihozlar va qo'l ishoralari uchun kichik rasmlar (3D modelning o'zidan). */
export class Thumbs {
  constructor() {
    this.r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    this.r.setSize(256, 256); this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.15;
    this.s = new THREE.Scene();
    const k = new THREE.DirectionalLight('#fff2dc', 3); k.position.set(1.5, 2, 2.5); const f = new THREE.DirectionalLight('#9fc0ff', 1.6); f.position.set(-2, 0.5, 1); this.s.add(k, f, new THREE.HemisphereLight('#fff', '#a98', 1.5));
    this.cam = new THREE.PerspectiveCamera(24, 1, 0.01, 10);
  }
  snap(obj, box, dir) {
    const c = box.getCenter(V()), rad = box.getSize(V()).length() / 2;
    this.cam.position.copy(c).addScaledVector(dir.normalize(), rad / Math.sin(THREE.MathUtils.degToRad(12)) * 0.93); this.cam.lookAt(c);
    this.r.render(this.s, this.cam);
    return this.r.domElement.toDataURL('image/png');
  }
  items(actor) {
    const out = {};
    for (const it of ITEMS) {
      if (it.move === 'flick') { out[it.id] = actor ? this.hand(actor, 'chert') : ''; continue; }
      const p = makeProp(it.id), g = new THREE.Group(); g.add(p.group);
      if (it.move !== 'smash') { p.group.rotation.set(0, it.move === 'side' ? 0.35 : Math.PI / 2 - 0.35, 0); g.rotation.z = -0.75; }
      this.s.add(g); g.updateMatrixWorld(true);
      // metall qop-qora ko'rinmasin (bu sahnada atrof aksi yo'q)
      g.traverse((o) => { if (o.material?.metalness > 0.5) { o.material = o.material.clone(); o.material.metalness = 0.35; } });
      out[it.id] = this.snap(g, new THREE.Box3().setFromObject(g), V(0, 0.12, 1)); g.removeFromParent();
    }
    return out;
  }
  hand(a, gesture) {
    const parent = a.group.parent, pos = a.group.position.clone(), rot = a.group.rotation.y, pose = a.pose, tw = a.tweens;
    this.s.add(a.group); a.group.position.set(0, 0, 0); a.group.rotation.y = 0; a.tweens = new Map();
    const palm = { tosh: V(0.6, 0, 0.8), qogoz: V(0.1, 0.05, 1), qaychi: V(0.1, 0, 1), chert: V(0.95, 0, 0.2) }[gesture], fwd = { tosh: V(0.05, 1, 0.1), qogoz: V(0.08, 1, 0), qaychi: V(0.08, 1, 0), chert: V(0.1, 0.85, 0.5) }[gesture];
    const p = V(-0.42, 1.15, 0.36);
    a.pose = { ...pose, hips: V(0, 0.58, 0), hipsRot: V(), spine: V(), handR: a.hand('R', p, fwd, palm), fingR: [...FINGERS[gesture]] };
    a.solve(0); a.group.updateMatrixWorld(true);
    // faqat qo'l ko'rinsin
    const planes = [new THREE.Plane(V(-1, 0, 0), -0.32), new THREE.Plane(V(0, 1, 0), -1.03)]; this.r.clippingPlanes = planes;
    const h = gesture === 'tosh' || gesture === 'chert' ? 0.13 : 0.19;
    const url = this.snap(null, new THREE.Box3(p.clone().add(V(-0.07, -0.05, -0.04)), p.clone().add(V(0.09, h, 0.06))), V(-0.1, 0.1, 1));
    this.r.clippingPlanes = [];
    a.pose = pose; a.tweens = tw; a.group.removeFromParent(); parent?.add(a.group); a.group.position.copy(pos); a.group.rotation.y = rot; a.update(0);
    return url;
  }
}
