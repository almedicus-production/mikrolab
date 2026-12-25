// MikroLab 2 — ishga tushirish va asosiy sikl
import { lang, setLang } from './i18n.js';
import * as THREE from 'three';
import * as E from './engine.js';
import { buildRoom, OCC } from './room.js';
import * as P from './props.js';
import { loadHands, initHands, updateHands, letGo } from './hands.js';
import { S, resetState, ui, resolve, stepLab, violate, cfg, hazard, incubate, redrawPlate } from './core.js';
import { PlateView, ABX, LYSO_STD, newLysoAct, sir, isoCount, lysoMg, COLONY, phageTiter, fmtTiter, PLATE_VOL } from './plate.js';
import { $, refresh, resetUI, stepTimer, showResult, cur, hint, fmtT } from './ui.js';
import { doAction, stepInteract, measure, setDemoTarget } from './interact.js';
import { stepTweens } from './anim.js';
import { stepFx, setLamp } from './fx.js';
import { stepCam, intro, resetView, frameShot, endShot, snap } from './cam.js';
import { MicroscopeView } from './microscope.js';
import { sfx, mute, muted, loop as sloop } from './audio.js';
import { icon } from './icons.js';
import { SUP as SUPX } from './props2.js';
import * as SERO from './sero.js';
import { V } from './geo.js';
import gram from './labs/gram.js';
import { initStart } from './info.js';

// Ishlar ro'yxati: moduli faqat tanlanganda yuklanadi (ishga tushish tez bo'lsin)
const LABS = [
  { id: 'gram', short: `1–2 · Gram`, mod: () => gram },
  { id: 'burri', short: `3 · Burri–Gins`, mod: () => import('./labs/burri.js') },
  { id: 'neisser', short: `4 · Neysser`, mod: () => import('./labs/neisser.js') },
  { id: 'ziehl', short: `10 · Sil-Nilsen`, mod: () => import('./labs/ziehl.js') },
  { id: 'culture', short: `5–6 · Ekish`, mod: () => import('./labs/culture.js') },
  { id: 'abx', short: `8 · Antibiotiklar`, mod: () => import('./labs/abx.js') },
  { id: 'biochem', short: `7 · Katalaza/oksidaza`, mod: () => import('./labs/biochem.js') },
  { id: 'lyso', short: `11 · Lizotsim`, mod: () => import('./labs/lyso.js') },
  { id: 'phage', short: `9 · Fag titri`, mod: () => import('./labs/phage.js') },
  { id: 'vidal', short: `12 · Vidal`, mod: () => import('./labs/vidal.js') },
  { id: 'ascoli', short: `13 · Askoli`, mod: () => import('./labs/ascoli.js') },
  { id: 'cand', short: `19 · Kandida`, mod: () => import('./labs/cand.js') },
];
let lab = gram; cfg.lab = gram; const bar = $('load').querySelector('u'), prog = k => { bar.style.width = k * 100 + '%'; return new Promise(r => setTimeout(r)); };

// ---------------- Yuklash ----------------
await prog(.08); await Promise.race([document.fonts.load('700 40px Onest'), new Promise(r => setTimeout(r, 1500))]).catch(() => {});
await buildRoom(k => prog(.1 + k * .5)); P.buildProps(); await prog(.7); P.buildTubes(gram.tubes(false)); await loadHands().then(initHands).catch(e => console.warn('hands', e)); measure(); await prog(.85);

// ---------------- Sifat ----------------
const TXT = { sLead: 'title', sSub: 'task' };
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
const url = new URLSearchParams(location.search); let qmode = url.get('q') ?? store('mikrolab2_q') ?? 'auto';
function setQ(m, first) {
  qmode = String(m); if (!first) store('mikrolab2_q', qmode);
  if (qmode === 'auto') { let t = first ? 2 : E.Q.tier; if (first) for (; t > 0; t--) { E.setTier(t); if (E.benchFrame(3) < 12) break; } E.setTier(t); }
  else E.setTier(+qmode); shadowT = .5; document.querySelectorAll('#qseg button').forEach(b => b.classList.toggle('on', b.dataset.q === qmode)); qinfo();
}
const qinfo = () => { $('qinfo').textContent = qmode === 'auto' ? `Kompyuterga moslashadi. Hozir: ${E.Q.name}` : ''; };
let shadowT = 1; E.setTier(2); snap(); await E.warmUp(); await prog(.95); setQ(qmode, true); await prog(1);
document.querySelectorAll('#qseg button').forEach(b => b.onclick = () => setQ(b.dataset.q));
// Ish paytida kadrlar uzoq vaqt sekin bo'lsa, sifat bir pog'ona tushadi — faqat harakatlar orasida, bitta-yarimta sakrash hisobga olinmaydi va qayta ko'tarilmaydi
let slow = 0, calm = 0; function adapt(dt) {
  if (qmode !== 'auto' || document.hidden || S.scopeOpen) return; calm -= dt; if (dt > .25) return; slow = dt > .030 ? slow + dt : Math.max(0, slow - dt * 2); if (slow < 3 || S.busy || calm > 0) return; slow = 0; calm = 8;
  if (E.Q.tier > 0) E.setTier(E.Q.tier - 1); else if (E.Q.scale > E.minScale() + .01) E.setTier(0, Math.max(E.minScale(), E.Q.scale - .2)); else return; shadowT = .5; qinfo();
}

// ---------------- Mikroskop oynasi ----------------
const micro = new MicroscopeView($('mcv'), {
  onView: (o, focused, oil) => { if (o === 100) { S.f.view100 = true; if (focused && oil) S.f.focused = true; } const n = $('mnote'), s = micro.sample; const t = !s.onStage ? `Mikroskop stolida preparat yo'q.` : !s.species.length ? `Oynachada surtma yo'q.` : o === 100 && !s.oil ? `Immersion yog'siz 100× obyektivda tasvir xira bo'ladi.` : focused ? `Tasvir aniq fokusda. Preparatni surish uchun ko'rish maydonini sudrang.` : `Makrovint bilan tasvirni toping, so'ng mikrovint bilan aniqlang.`; if (n.textContent !== t && !n.dataset.lock) { n.textContent = t; n.className = focused && s.species.length ? 'ok' : ''; } },
  onObj: o => { document.querySelectorAll('#mObj button').forEach(b => b.classList.toggle('on', +b.dataset.obj === o)); P.micro.setObj(o); const b = micro.scaleBar(), e = document.querySelector('.ocular .bar'); e.style.width = b.frac * 100 + '%'; e.firstChild.textContent = b.um + ' µm'; },
});
document.querySelectorAll('#mObj button').forEach(b => b.onclick = () => micro.setObj(+b.dataset.obj));
for (const [id, k] of [['mMacro', 'macro'], ['mMicro', 'micro'], ['mLight', 'light']]) $(id).oninput = e => { micro[k] = +e.target.value; }; micro.onFine = v => { $('mMicro').value = v; };
ui.openMicro = async () => {
  frameShot([.40, .405, .135], [.418, .30, -.03], { aper: 20, range: .05, speed: 3 }); const f = E.post.fade, t0 = performance.now(); await new Promise(r => { const i = setInterval(() => { if (performance.now() - t0 > 850) { clearInterval(i); r(); } }, 40); });
  S.scopeOpen = true; $('scope').classList.remove('hidden'); micro.open(lab.sample()); $('mMacro').value = .3; $('mMicro').value = .5; $('mLight').value = .62; micro.onObj(10); $('mnote').dataset.lock = '';
};
$('mClose').onclick = () => { micro.close(); S.scopeOpen = false; $('scope').classList.add('hidden'); endShot(.05); };
$('mAnswer').onclick = () => { const v = [...document.querySelectorAll('#mQuiz input:checked')].map(x => x.value), n = $('mnote'); n.dataset.lock = '1'; if (!v.length) { n.textContent = `Kamida bitta javobni belgilang.`; n.className = ''; } else { S.answer = v; S.f.answered = true; n.textContent = `Xulosa saqlandi. Mikroskopdan chiqib, ishni yakunlang.`; n.className = 'ok'; sfx('ok'); } setTimeout(() => { n.dataset.lock = ''; }, 3200); };

// ---------------- Boshlash ----------------
function setSpeed(n) { S.scale = n; document.querySelectorAll('[data-speed]').forEach(b => b.classList.toggle('on', +b.dataset.speed === n)); } document.querySelectorAll('[data-speed]').forEach(b => b.onclick = () => { setSpeed(+b.dataset.speed); sfx('click'); });
let loading = null;
async function pickLab(id) {
  const e = LABS.find(l => l.id === id); if (!e || lab.id === id || loading) return; loading = id;
  document.querySelectorAll('#labs button').forEach(b => b.classList.toggle('on', b.dataset.lab === id));
  try { const m = await e.mod(); lab = m.default || m; } catch (err) { console.error(err); ui.toast(`Ishni yuklab bo'lmadi.`, 'warn'); loading = null; return; }
  cfg.lab = lab; P.setBench({ ...lab.bench }); P.buildTubes(lab.tubes(false)); if (lab.bench?.plate) redrawPlate(); occList(); measure();
  await E.warmUp(); shadowT = .5; // yangi jihozlar shaderlari ish boshlanishidan oldin tayyorlanadi (aks holda qotadi)
  $('sLead').textContent = lab.title; $('sSub').textContent = lab.task; loading = null; sfx('click');
}
$('labs').innerHTML = LABS.map(l => `<button data-lab="${l.id}"${l.id === lab.id ? ' class="on"' : ''}>${l.short}</button>`).join('');
document.querySelectorAll('#labs button').forEach(b => b.onclick = () => pickLab(b.dataset.lab));
$('sSub').textContent = lab.task;
initStart({ LABS, pick: pickLab });
document.querySelectorAll('#langs button').forEach(b => { b.classList.toggle('on', b.dataset.l === lang); b.onclick = () => b.dataset.l !== lang && setLang(b.dataset.l); });

function start(mode) {
  if (loading) { ui.toast(`Ish yuklanmoqda — bir soniya kuting.`); return; }
  resetState(); resetUI(); S.mode = mode; S.lab = lab.id; S.tubes = lab.tubes(mode === 'exam'); P.buildTubes(S.tubes); if (lab.bench?.plate) { S.lysoAct = newLysoAct(); redrawPlate(); } lab.onStart?.(); occList(); measure(); document.body.className = mode === 'exam' ? 'exam' : 'train';
  $('task').innerHTML = `${lab.no} · ${lab.title}<em>${mode === 'exam' ? 'Imtihon' : 'Mashq'}</em>`; $('mQuiz').innerHTML = lab.quiz.map(([v, t, g]) => `<label><input type="checkbox" value="${v}"><span>${t}${g && mode === 'train' ? ` <small>(${g})</small>` : ''}</span></label>`).join('');
  intro.on = false; resetView(); setSpeed(1); sfx('ok'); shadowT = 1; refresh(lab); if (mode === 'exam') ui.toast(`Imtihon boshlandi. Ko'rsatmalar yo'q — ishni xotiradan bajaring.`);
}
$('btnTrain').onclick = () => start('train'); $('btnExam').onclick = () => start('exam'); $('btnRestart').onclick = $('resAgain').onclick = () => location.reload();
$('btnSteps').onclick = () => $('steps').classList.toggle('hidden'); $('stepsClose').onclick = () => $('steps').classList.add('hidden'); $('btnView').onclick = resetView; $('btnGear').onclick = () => $('quality').classList.toggle('hidden');
const mb = $('btnMute'), mico = () => { mb.innerHTML = icon(muted ? 'mute' : 'sound'); }; if (store('mikrolab2_mute') === '1') mute(true); mico(); mb.onclick = () => { mute(!muted); store('mikrolab2_mute', muted ? '1' : '0'); mico(); };
$('btnFinish').onclick = () => { if (S.busy || S.demo) return; if (!S.finished) { if (S.lamp) hazard('lampOn'); S.finished = true; } showResult(lab); };

// ---------------- Kosacha va termostat oynalari ----------------
const pview = new PlateView(); let pmode = null;
ui.openPlate = async mode => {
  pmode = mode; const side = $('pSide'), train = S.mode === 'train', P = S.plate, info = () => $('pInfo');
  $('pTitle').textContent = mode === 'pick' ? `Toza kultura olish` : mode === 'phage' ? `Fag titrini aniqlash` : mode === 'abx' || mode === 'lyso' ? `Zonalarni o'lchash` : `Koloniyalarni o'rganish`;
  if (mode === 'phage') {
    const o = P.overlay || {}, conf = o.confluent;
    const upd = () => { const n = (P.plaques || []).filter(q => q.marked).length, t = phageTiter(n, o.d || 0); const c = $('pCount'), tt = $('pTiter'); if (c) c.textContent = n; if (tt) tt.textContent = n ? fmtTiter(t) : '—'; return n; };
    side.innerHTML = `${conf ? `<p class="muted">Uzluksiz lizis: dog'lar qo'shilib ketgan, sanab bo'lmaydi. Kuchliroq suyultirishdan ekish kerak edi.</p>`
      : `<p class="muted">Har bir yumaloq shaffof dog'ga teging — u belgilanadi va sanaladi. Bosib tursangiz — lupa.</p>`}
      <p>Ekilgan suyultirish: <b>10⁻${SUPX[(o.d || 1) - 1] || o.d}</b> · hajm: <b>${PLATE_VOL} ml</b></p>
      <p>Belgilangan dog'lar: <b id="pCount">0</b></p>
      <p class="muted">Titr = dog'lar soni ÷ ${PLATE_VOL} ml × 10<sup>${o.d || 0}</sup></p>
      <p>Hisoblangan titr: <b id="pTiter">—</b></p>
      <button class="glass pill pri" id="pSave">Natijani saqlash</button>`;
    $('pSave').onclick = () => { const n = upd(); if (!conf && !n) { ui.toast(`Avval dog'larni teginib sanang.`, 'warn'); return; } S.phageAns = { count: n, titer: phageTiter(n, o.d || 0) }; S.f.phageAnswered = true; ui.toast(`Natija saqlandi.`, 'ok'); sfx('ok'); };
    pview.open(P, 'phage', () => upd()); S.plateOpen = true; return;
  }
  if (mode === 'lyso') { const A = S.lysoAns ? { ...S.lysoAns } : {};
    side.innerHTML = `<p class="muted">Lineykani sudrab, o'sishdan to'xtagan shaffof zonaning diametrini o'lchang. Bosib tursangiz — lupa.</p>
      <div class="rrot"><button data-rot="-1">Burish ↺</button><button data-rot="1">Burish ↻</button></div>
      <label class="zrow">Zona diametri: <input id="lZone" type="number" min="0" max="40" step="0.5" value="${A.zone ?? ''}"> mm</label>
      <p class="muted">Standart jadval bo'yicha lizotsim miqdorini tanlang:</p>
      <div class="sir" data-k="mg">${LYSO_STD.map(b => `<button data-v="${b.mg}" class="${A.mg === b.mg ? 'on' : ''}">${b.mg}</button>`).join('')}</div>
      <table><tr><th>Zona (mm)</th><th>Lizotsim</th></tr>${LYSO_STD.map(b => `<tr><td>${b.hi > 90 ? `${b.lo} dan yuqori` : `${b.lo}–${b.hi}`}</td><td>${b.mg} mg%</td></tr>`).join('')}</table>
      <button class="glass pill pri" id="pSave">Natijani saqlash</button>`;
    side.querySelectorAll('[data-rot]').forEach(b => b.onclick = () => pview.rotate(+b.dataset.rot * Math.PI / 12));
    side.querySelectorAll('.sir button').forEach(b => b.onclick = () => { A.mg = +b.dataset.v; b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); });
    $('pSave').onclick = () => { const z = parseFloat($('lZone').value); if (!(z > 0) || A.mg == null) { ui.toast(`Zona diametrini kiriting va jadvaldan mg% ni tanlang.`, 'warn'); return; } S.lysoAns = { zone: z, mg: A.mg }; S.f.lysoAnswered = true; ui.toast(`Natija saqlandi.`, 'ok'); sfx('ok'); };
  } else if (mode === 'abx') { const ans = S.abxAns ? { ...S.abxAns } : {};
    side.innerHTML = `<p class="muted">Lineykani sudrab zona diametrini o'lchang, so'ng har disk uchun S / I / R ni belgilang.</p>
      <div class="rrot"><button data-rot="-1">Burish ↺</button><button data-rot="1">Burish ↻</button></div>
      <table><tr><th>Disk</th><th>R ≤</th><th>S ≥</th><th>Natija</th></tr>${ABX.map(a => `<tr><td><b>${a.id}</b> ${a.name}</td><td>${a.r}</td><td>${a.s}</td><td class="sir" data-id="${a.id}">${['S', 'I', 'R'].map(v => `<button data-v="${v}" class="${ans[a.id] === v ? 'on' : ''}">${v}</button>`).join('')}</td></tr>`).join('')}</table>
      <p class="muted">S — sezgir, I — o'rtacha, R — chidamli (zona diametri, mm)</p><button class="glass pill pri" id="pSave">Natijani saqlash</button>`;
    side.querySelectorAll('[data-rot]').forEach(b => b.onclick = () => pview.rotate(+b.dataset.rot * Math.PI / 12));
    side.querySelectorAll('.sir button').forEach(b => b.onclick = () => { ans[b.parentNode.dataset.id] = b.dataset.v; b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); });
    $('pSave').onclick = () => { S.abxAns = ans; S.f.abxAnswered = true; ui.toast(`Natija saqlandi.`, 'ok'); sfx('ok'); };
  } else if (mode === 'pick') side.innerHTML = `<p>Qovuzloq qo'lingizda. <b>Alohida yotgan</b> (boshqalariga tegmagan) koloniyaga teging.</p><p class="muted">Bosib tursangiz — lupa ochiladi.</p><div id="pInfo"></div>`;
  else { const A = S.plateAns || {};
    side.innerHTML = `<p class="muted">Bosib tursangiz — lupa. Koloniyaga tegsangiz, o'lchami ko'rsatiladi.</p><div id="pInfo"></div>
      <div class="pq">${[['iso', `Alohida (izolyatsiyalangan) koloniyalar hosil bo'lgan`], ['sa', `Oltin-sariq, qavariq, yaltiroq mayda koloniyalar`, `S. aureus`], ['ec', `Kulrang-oq, nam, yassiroq o'rtacha koloniyalar`, `E. coli`], ['contam', `Begona koloniyalar (mog'or, quruq burishgan)`]]
        .map(([v, t, n]) => `<label><input type="checkbox" value="${v}" ${A[v] ? 'checked' : ''}><span>${t}${n && train ? ` <small>(${n})</small>` : ''}</span></label>`).join('')}</div>
      <button class="glass pill pri" id="pSave">Xulosani saqlash</button>`;
    $('pSave').onclick = () => { const a = {}; side.querySelectorAll('.pq input').forEach(i => a[i.value] = i.checked); S.plateAns = a; S.f.plateAnswered = true; ui.toast(`Xulosa saqlandi.`, 'ok'); sfx('ok'); };
  }
  pview.open(P, mode === 'pick' ? 'pick' : mode, c => {
    const d = (c.r * 2).toFixed(1);
    if (pmode === 'pick') { if (S.loop.temp > 120) { sfx('sizzle'); hazard('hotAgar'); } S.picked = c; S.f.colonyPicked = true; S.loop.culture = [c.sp]; S.loop.dirty = true; S.loop.sterile = false;
      if (info()) info().innerHTML = `<p>${c.iso ? `Alohida koloniya olindi (≈${d} mm).` : `Bu koloniya boshqalarga tegib turibdi — toza kultura kafolatlanmaydi.`}</p>`;
      setTimeout(() => { pview.close(); S.plateOpen = false; }, 900); }
    else if (info()) info().innerHTML = `<p>Tanlangan koloniya: ≈ <b>${d} mm</b>${c.iso ? ', alohida' : ', boshqalarga tegib turibdi'}.</p>`;
  });
  S.plateOpen = true;
};
$('pClose').onclick = () => { pview.close(); S.plateOpen = false; };
ui.openIncub = async () => { $('incub').classList.remove('hidden'); };
$('incClose').onclick = () => $('incub').classList.add('hidden');
document.querySelectorAll('[data-hours]').forEach(b => b.onclick = async () => { $('incub').classList.add('hidden'); await incubate(+b.dataset.hours); });

ui.openNote = async () => {
  const N = S.noteAns ? { ...S.noteAns } : {};
  $('noteRows').innerHTML = [['cat', `Katalaza (H₂O₂ tomchisi)`], ['ox1', `Oksidaza — 1-disk`], ['ox2', `Oksidaza — 2-disk`]]
    .map(([k, t]) => `<div class="nrow"><span>${t}</span><span class="sir" data-k="${k}">${['+', '-'].map(v => `<button data-v="${v}" class="${N[k] === v ? 'on' : ''}">${v === '+' ? 'musbat (+)' : 'manfiy (−)'}</button>`).join('')}</span></div>`).join('');
  $('noteRows').querySelectorAll('button').forEach(b => b.onclick = () => { N[b.parentNode.dataset.k] = b.dataset.v; b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); sfx('click'); });
  $('noteSave').onclick = () => { S.noteAns = N; S.f.noteSaved = true; $('note').classList.add('hidden'); ui.toast(`Natijalar daftarga yozildi.`, 'ok'); sfx('ok'); };
  $('note').classList.remove('hidden');
};
$('noteClose').onclick = () => $('note').classList.add('hidden');

// ---------------- 12-ish: agglyutinoskop ----------------
let vidLay = null;
ui.openVidal = async () => {
  const ans = S.vidAns || { rows: [null, null, null], verdict: null }; S.vidAns = ans;
  const cv = $('vcv'), g2 = cv.getContext('2d');
  const upd = () => {
    vidLay = SERO.drawVidal(g2, S, cv.width, cv.height);
    SERO.VID_ROWS.forEach((r, ri) => { const el = $('vt' + ri); if (el) el.textContent = ans.rows[ri] != null ? SERO.fmtDil(ans.rows[ri]) : '—'; });
    document.querySelectorAll('#vSide .vans').forEach(b => b.classList.toggle('on', b.dataset.k === ans.verdict));
  };
  $('vSide').innerHTML = `<p class="muted">Har qatorda aglyutinatsiya (4+ yoki 3+) bergan <b>eng yuqori suyultirish</b> probirkasiga teging — o'sha qatorning titri.</p>
    ${SERO.VID_ROWS.map((r, ri) => `<p>${r.label}: <b id="vt${ri}">—</b></p>`).join('')}
    <p class="muted">4+ va 3+ — musbat, 2+ va undan past — manfiy. Nazorat probirkasida aglyutinatsiya bo'lmasligi kerak.</p>
    <p>Xulosa:</p><div class="sir" id="vAns">${SERO.VID_ANSWERS.map(a => `<button class="vans" data-k="${a.key}">${a.label}</button>`).join('')}</div>
    <p class="muted">Diagnostik titr — 1:${SERO.DIAG_TITER} va undan yuqori.</p>
    <button class="glass pill pri" id="vSave">Natijani saqlash</button>`;
  document.querySelectorAll('#vSide .vans').forEach(b => b.onclick = () => { ans.verdict = b.dataset.k; sfx('click'); upd(); });
  $('vSave').onclick = () => { if (!ans.verdict) { ui.toast(`Avval xulosani tanlang.`, 'warn'); return; } S.f.vidAnswered = true; ui.toast(`Natija saqlandi.`, 'ok'); sfx('ok'); };
  cv.onpointerup = e => { const b = cv.getBoundingClientRect(); const h = SERO.vidHit((e.clientX - b.left) * cv.width / b.width, (e.clientY - b.top) * cv.height / b.height, vidLay); if (!h || h.i === SERO.VID_N - 1) return; ans.rows[h.ri] = ans.rows[h.ri] === h.i ? null : h.i; sfx('tap'); upd(); };
  $('vid').classList.remove('hidden'); S.plateOpen = true; upd();
};
$('vClose').onclick = () => { $('vid').classList.add('hidden'); S.plateOpen = false; };

// ---------------- 13-ish: halqani o'qish ----------------
let ascT2 = null;
ui.openAscoli = async () => {
  const ans = S.ascAns || { verdict: null, readT: null }; S.ascAns = ans;
  const cv = $('acv'), g2 = cv.getContext('2d');
  const age = () => Math.max(0, S.time - (S.asc.tubes[0]?.layerT || S.time));
  const upd = () => { SERO.drawAscoli(g2, S, cv.width, cv.height); const el = $('ascAge'); if (el) el.textContent = fmtT(age()); document.querySelectorAll('#aSide .aans').forEach(b => b.classList.toggle('on', b.dataset.k === ans.verdict)); };
  $('aSide').innerHTML = `<p class="muted">Zardob va termoekstrakt chegarasida oq halqa bor-yo'qligiga qarang. Nazorat probirkasida halqa bo'lmasligi kerak.</p>
    <p>Qatlangandan beri: <b id="ascAge">—</b></p>
    <p class="muted">Halqa 2 daqiqadan keyin ko'rinadi, 15 daqiqadan keyin nospetsifik loyqalanish boshlanadi.</p>
    <p>Xulosa:</p><div class="sir" id="aAns">${SERO.ASC_ANSWERS.map(a => `<button class="aans" data-k="${a.key}">${a.label}</button>`).join('')}</div>
    <button class="glass pill pri" id="aSave">Natijani saqlash</button>`;
  document.querySelectorAll('#aSide .aans').forEach(b => b.onclick = () => { ans.verdict = b.dataset.k; sfx('click'); upd(); });
  $('aSave').onclick = () => { if (!ans.verdict) { ui.toast(`Avval xulosani tanlang.`, 'warn'); return; } ans.readT = age(); S.f.ascAnswered = true; ui.toast(`Natija saqlandi.`, 'ok'); sfx('ok'); };
  $('asc').classList.remove('hidden'); S.plateOpen = true; upd();
  clearInterval(ascT2); ascT2 = setInterval(() => { if ($('asc').classList.contains('hidden')) { clearInterval(ascT2); return; } upd(); }, 500);
};
$('aClose').onclick = () => { $('asc').classList.add('hidden'); S.plateOpen = false; clearInterval(ascT2); };

// ---------------- Avariya haqida xabar va imtihondan chetlashtirish ----------------
let accT = 0;
ui.accident = (h, key) => {
  const el = $('accident'), dq = h.d === 3 && S.mode === 'exam';
  el.className = h.d === 1 ? 'warn' : ''; el.querySelector('b').textContent = h.t; el.querySelector('p').textContent = h.w;
  el.querySelector('span').textContent = dq ? `Imtihondan chetlashtirildi` : h.d === 1 ? `Ogohlantirish` : `${h.p} ball ayirildi`;
  clearTimeout(accT); accT = setTimeout(() => el.classList.add('hidden'), dq ? 9000 : h.d === 1 ? 4500 : 6500);
  if (S.mode === 'train' || h.d > 1) el.classList.remove('hidden');
  if (dq) setTimeout(() => { if (!S.finished) { S.finished = true; showResult(lab); } }, 2600);
};

// ---------------- "Ko'rsatib ber" ----------------
const show = $('btnShow'), showLabel = on => { show.innerHTML = icon(on ? 'stop' : 'play') + (on ? `To'xtatish` : `Ko'rsatib ber`); }; showLabel(false); const pause = ms => new Promise(r => setTimeout(r, ms));
async function showMe() {
  if (S.demo) { S.demoStop = true; show.textContent = `To'xtatilmoqda`; return; } const i = cur(lab); if (S.mode !== 'train' || S.busy || S.finished || i < 0) return; S.demo = true; S.demoStop = false; S.demoSteps.add(i); const scale = S.scale, step = lab.steps[i]; document.body.classList.add('demo'); showLabel(true); setSpeed(1);
  try {
    let fails = 0;
    for (let n = 0; !S.demoStop && !S.finished && !step[1]() && n < 900; n++) {
      if (S.busy) { await pause(50); continue; } const [text, id] = lab.guide(step[2]); hint(text);
      if (!id) { setDemoTarget(null); setSpeed(20); await pause(60); continue; } setSpeed(1); setDemoTarget(id); await pause(850); if (S.demoStop) break;
      if (S.right === 'loop' && id !== 'lamp') while (S.loop.temp > 90 && !S.demoStop) await pause(60); if (S.right === 'slide' && id === 'lamp') while (S.slide.temp > 80 && !S.demoStop) await pause(60);
      const a = resolve(id); if (!a || a.bad) { if (++fails > 5) { ui.toast(a ? a.label : `Bu qadamni o'zingiz bajaring.`, 'warn'); break; } continue; } setDemoTarget(null); await doAction(a); if (S.scopeOpen || S.plateOpen || !$('incub').classList.contains('hidden') || !$('note').classList.contains('hidden')) { ui.toast(`Endi o'zingiz davom eting: natijani o'zingiz baholab, saqlang.`, 'ok'); break; }
    }
  } finally { S.demo = false; setDemoTarget(null); setSpeed(scale); document.body.classList.remove('demo'); showLabel(false); hint(''); }
}
show.onclick = showMe;

// ---------------- Asosiy sikl ----------------
// jihozlarning stoldagi yumshoq soyasi (sfera-okklyuziya)
const occSrc = []; function occList() { occSrc.length = 0; P.world.children.forEach(o => { const c = o.userData.occ || P.items[o.userData.id]?.occ; if (c) occSrc.push([o, c[0], c[1]]); }); occSrc.push([P.slide.g, .017, -.004]); } occList(); const wp = V();
function stepOcc() { let n = 0; for (const [o, r, h] of occSrc) { if (n >= 20) break; if (!o.visible) { OCC[n++].w = 0; continue; } o.getWorldPosition(wp); const lift = Math.max(0, wp.y - .02); OCC[n++].set(wp.x, wp.y + h, wp.z, r / (1 + lift * 8)); } while (n < 20) OCC[n++].w = 0; }
const clock = new THREE.Clock(); let tick = false, T = 0, uiT = 0, pending = false, frames = 0;
function step(dt) { T += dt; const sim = S.lab && !S.finished ? dt * S.scale : 0; S.time += sim; stepTweens(dt); stepLab(dt, sim); stepInteract(dt, performance.now() / 1000); updateHands(dt); stepCam(dt, T); stepFx(dt, T); const N = P.micro.nose; N.rotation.y += (P.micro.target - N.rotation.y) * Math.min(1, dt * 7); P.drawTimer(S.time); if (S.lab && (uiT += dt) > .12) { uiT = 0; refresh(lab); } }
function frame() {
  const raw = clock.getDelta(), dt = Math.min(.05, raw); step(dt); if (S.busy || shadowT > 0 || ((S.right || S.left != null) && (tick = !tick))) { E.renderer.shadowMap.needsUpdate = true; shadowT -= dt; }
  if (!S.scopeOpen && !window.__nodraw) { stepOcc(); E.render(T); if (frames++ > 20) adapt(raw); } if (S.lab) stepTimer(lab); next();
}
// yashirin oynada rAF to'xtaydi — harakatlar osilib qolmasligi uchun taymer ham bor
function next() { if (pending) return; pending = true; let done = false; const run = () => { if (done) return; done = true; pending = false; frame(); }; requestAnimationFrame(run); setTimeout(run, 150); }
snap(); next(); setTimeout(() => { $('load').classList.add('out'); setTimeout(() => $('load').remove(), 900); }, 120);
window.__lab = { S, E, P, SERO, resolve, doAction, step, ABX, sir, isoCount, lysoMg, COLONY, get lab() { return lab; }, micro, start, showMe, setSpeed, frameShot, endShot, snap, THREE };
