// Interfeys: bosqich paneli, holat, taymer, natija va jurnal
import * as THREE from 'three';
import { S, ui, name, penalty } from './core.js';
import { TIER } from './hazards.js';
import { icon, hydrate } from './icons.js';
import { slide, items } from './props.js';
import { camera } from './engine.js';
import { V, clamp } from './geo.js';
import { sfx } from './audio.js';

export const $ = id => document.getElementById(id);
export const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const fmtT = s => s >= 3600 ? `${Math.floor(s / 3600)} soat ${String(Math.floor(s % 3600 / 60)).padStart(2, '0')} daq` : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
hydrate();

ui.toast = (msg, kind = 'info') => {
  const same = [...$('toasts').children].find(e => e.dataset.m === msg); if (same) return;
  const el = document.createElement('div'); el.className = `toast ${kind}`; el.dataset.m = msg; el.innerHTML = icon({ ok: 'check', warn: 'warn', danger: 'warn' }[kind] || 'info') + `<span></span>`; el.lastChild.textContent = msg; const T = $('toasts'); T.append(el); while (T.children.length > 3) T.firstChild.remove();
  const life = kind === 'danger' ? 6500 : kind === 'warn' ? 4800 : 3400; setTimeout(() => el.classList.add('out'), life); setTimeout(() => el.remove(), life + 500);
};
export function hint(text, bad) { const h = $('hint'); h.textContent = text || ''; h.className = text ? (bad ? 'on bad' : 'on') : ''; }

let last = {};
const put = (k, el, html) => { if (last[k] !== html) { last[k] = html; el.innerHTML = html; } };
export function resetUI() { last = {}; }
export const cur = lab => lab.steps.findIndex(s => !s[1]());
// guide: [matn, id]
export function refresh(lab) {
  if (S.mode === 'train') {
    const i = cur(lab), n = lab.steps.filter(s => s[1]()).length, g = i < 0 ? null : lab.guide(lab.steps[i][2]);
    put('list', $('stepList'), lab.steps.map(([t, f], k) => `<li class="${f() ? 'done' : k === i ? 'cur' : ''}">${t}</li>`).join(''));
    put('num', $('step').querySelector('.num'), i < 0 ? icon('check') : `${i + 1}<small> / ${lab.steps.length}</small>`); put('txt', $('step').querySelector('.txt'), i < 0 ? `<b>Barcha bosqichlar bajarildi</b><span>Natijani ko'rish uchun «Yakunlash» tugmasini bosing</span>` : `<b>${lab.steps[i][0]}</b><span>${g[0]}</span>`);
    $('btnShow').classList.toggle('hidden', i < 0); $('step').style.setProperty('--p', n / lab.steps.length * 100); S.guideId = g ? g[1] : null;
  } else { S.guideId = null; put('list', $('stepList'), `<li>Imtihon rejimida bosqichlar ko'rsatilmaydi. Ishni xotiradan bajaring — xatolar natijada ko'rsatiladi.</li>`); }
  const sl = S.slide, row = (k, v, c = '') => `<div>${k}: <b class="${c}">${v}</b></div>`; let h = '';
  if (S.right) h += row(`O'ng qo'l`, name(S.right)); if (S.left != null) h += row(`Chap qo'l`, S.tubes[S.left].label);
  if (S.right === 'loop') h += row(`Qovuzloq`, S.loop.temp > 200 ? `cho'g'langan` : S.loop.culture ? 'kultura bor' : S.loop.sterile ? 'steril' : 'steril emas', S.loop.temp > 200 ? 'r' : S.loop.sterile ? 'g' : '');
  if (sl) { h += row(`Surtma`, sl.smear ? (sl.wet > 0 ? `nam, ${Math.round(sl.wet * 100)}%` : 'quruq') : sl.liquid === 'nacl' ? 'eritma tomchisi' : `yo'q`); if (sl.smear) h += row(`Fiksatsiya`, sl.overheated ? 'kuyib ketgan' : sl.fixed ? 'bajarildi' : `${sl.passes} / 3`, sl.overheated ? 'r' : sl.fixed ? 'g' : ''); if (sl.oil) h += row(`Immersion yog'`, 'bor', 'g'); }
  put('state', $('state'), h); put('clock', $('clock'), fmtT(S.time));
}
// Bo'yoq vaqtini ko'rsatuvchi halqa — oynacha ustida suzib turadi
const p = V(), arc = (a, b) => { const q = t => [60 + 50 * Math.cos(t * 6.28318), 60 + 50 * Math.sin(t * 6.28318)], [x0, y0] = q(a), [x1, y1] = q(Math.min(b, .9999)); return `M${x0} ${y0}A50 50 0 ${b - a > .5 ? 1 : 0} 1 ${x1} ${y1}`; };
export function stepTimer(lab, zoomCss = 1) {
  const el = $('timer'), sl = S.slide, r = sl?.reagent, t = r && lab.target(r); if (!t || !t.target || S.scopeOpen || (S.busy && (S.right === 'wash' || S.right === 'paper'))) { el.classList.add('hidden'); return; }
  el.classList.remove('hidden'); const e = S.time - sl.rStart, [a, b] = t.target, full = b * 1.35; slide.g.getWorldPosition(p); p.y += .055; p.project(camera); const z = +getComputedStyle(el).zoom || 1;
  el.style.left = clamp((p.x * .5 + .5) * innerWidth, 80 * z, innerWidth - 80 * z) / z + 'px'; el.style.top = clamp((-p.y * .5 + .5) * innerHeight - 30 * z, 140 * z, innerHeight - 220 * z) / z + 'px';
  const train = S.mode === 'train', fg = el.querySelector('.fg'); el.style.setProperty('--c', '#' + new THREE.Color(t.color).lerp(new THREE.Color(0x4a2391), r === 'alc' ? .8 : 0).getHexString()); fg.style.strokeDasharray = `${Math.min(1, e / full) * 314.16} 400`; el.querySelector('.band').setAttribute('d', train ? arc(a / full, b / full) : 'M0 0'); el.className = train ? (e < a ? '' : e <= b ? 'good' : 'over') : ''; el.querySelector('b').textContent = fmtT(e); el.querySelector('span').textContent = train ? t.show : '';
}

// ---------------- Natija va jurnal ----------------
const KEY = 'mikrolab2_journal'; const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } };
export function showResult(lab) {
  const R = lab.score(), pen = penalty(), dq = S.dq; R.total = Math.max(0, R.total - pen); if (dq) R.total = 0;
  const grade0 = R.total >= 86 ? `A'lo` : R.total >= 71 ? `Yaxshi` : R.total >= 55 ? `Qoniqarli` : `Qoniqarsiz`, groups = [...new Set(R.rows.map(r => r.group))], grade = dq ? `Chetlashtirildi` : grade0;
  $('resTotal').innerHTML = `<b>${R.total}</b><span>/ 100 ball · ${grade}</span>`;
  $('resRows').innerHTML = groups.map(g => { const rs = R.rows.filter(r => r.group === g), sum = k => rs.reduce((a, r) => a + r[k], 0); return `<h4>${g}<span>${+sum('got').toFixed(1)} / ${sum('max')}</span></h4>` + rs.map(r => `<div class="rrow ${r.got >= r.max ? 'ok' : r.got > 0 ? 'part' : 'no'}"><span>${r.text}</span><b>${+r.got.toFixed(1)} / ${r.max}</b></div>`).join(''); }).join('');
  $('resDq') || $('resWho').insertAdjacentHTML('afterend', '<div id="resDq" class="hidden"></div>');
  const dqEl = $('resDq'); dqEl.classList.toggle('hidden', !dq && !pen);
  if (dq) dqEl.textContent = `Imtihondan chetlashtirildi: ${S.viol.find(v => v.key === dq).msg.split('.')[0]}. Og'ir xavfsizlik xatosi — ish to'xtatildi, natija 0 ball.`;
  else if (pen) dqEl.textContent = `Xavfsizlik xatolari uchun ${pen} ball ayirildi.`;
  $('resExplain').innerHTML = `<h4>Preparat nega shunday ko'rindi</h4><ul>${R.explain.map(x => `<li>${x}</li>`).join('')}</ul>` + (R.truth.length ? `<div>Preparatdagi bakteriyalar: <b>${R.truth.map(t => lab.names[t] || t).join('; ')}</b></div>` : '') + (S.viol.filter(v => !v.hidden).length ? `<h4>Qayd etilgan xatolar</h4><ul>${S.viol.filter(v => !v.hidden).map(v => `<li class="${v.safety ? 's' : ''}">${v.msg}${v.d ? ` <b>[${TIER[v.d]}${v.p ? `, −${v.p * Math.min(2, v.n)} ball` : ''}${v.n > 1 ? `, ${v.n} marta` : ''}]</b>` : ''}</li>`).join('')}</ul>` : '');
  const nm = $('stuName').value.trim() || `Noma'lum talaba`, gr = $('stuGroup').value.trim(), when = new Date(); $('resWho').innerHTML = `<b>${esc(nm)}</b>${gr ? ` · ${esc(gr)}-guruh` : ''} · ${lab.title} · ${S.mode === 'exam' ? 'imtihon' : 'mashq'} · ${when.toLocaleString('uz-UZ')} · lab vaqti ${fmtT(S.time)}${S.demoSteps.size ? ` · ko'rsatib berilgan qadamlar: ${S.demoSteps.size}` : ''}`;
  if (!S.saved) { S.saved = true; const J = load(); J.unshift({ t: when.toISOString(), name: nm, group: gr, lab: lab.id, short: lab.short, mode: S.mode, total: R.total, grade, dq: !!dq, dur: Math.round(S.time), demo: S.demoSteps.size, errors: S.viol.filter(v => !v.hidden).map(v => v.msg) }); try { localStorage.setItem(KEY, JSON.stringify(J.slice(0, 2000))); } catch (e) { /* */ } }
  $('result').classList.remove('hidden'); sfx('ok');
}
export function showJournal() {
  const J = load(); $('jBody').innerHTML = J.length ? `<table><tr><th>Sana</th><th>Talaba</th><th>Guruh</th><th>Ish</th><th>Rejim</th><th>Xatolar</th><th>Ko'rsatildi</th><th>Ball</th></tr>` + J.map(r => `<tr><td>${new Date(r.t).toLocaleString('uz-UZ')}</td><td>${esc(r.name)}</td><td>${esc(r.group || '')}</td><td>${esc(r.short || r.lab)}</td><td>${r.mode === 'exam' ? 'imtihon' : 'mashq'}</td><td>${r.errors.length}</td><td>${r.demo || 0}</td><td><b>${r.total}</b> · ${r.grade}</td></tr>`).join('') + `</table>` : `<p>Hali natija yo'q.</p>`; $('journal').classList.remove('hidden');
}
$('btnJournal').onclick = showJournal; $('jClose').onclick = () => $('journal').classList.add('hidden'); $('jClear').onclick = () => { if (confirm(`Jurnaldagi barcha natijalar o'chirilsinmi?`)) { localStorage.removeItem(KEY); showJournal(); } };
$('jCsv').onclick = () => { const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`, rows = [['Sana', 'Talaba', 'Guruh', 'Ish', 'Rejim', 'Ball', 'Baho', 'Davomiyligi (s)', 'Xatolar', `Ko'rsatib berilgan qadamlar`]].concat(load().map(r => [new Date(r.t).toLocaleString('uz-UZ'), r.name, r.group, r.short, r.mode === 'exam' ? 'imtihon' : 'mashq', r.total, r.grade, r.dur, r.errors.join(' | '), r.demo || 0])); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(q).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' })); a.download = `mikrolab-natijalar-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); };
document.querySelectorAll('[data-print]').forEach(b => b.onclick = () => { document.querySelectorAll('.print').forEach(e => e.classList.remove('print')); b.closest('.sheet').classList.add('print'); print(); });
$('resClose').onclick = () => $('result').classList.add('hidden');
try { $('stuGroup').value = localStorage.getItem('mikrolab_group') || ''; } catch (e) { /* */ }
$('stuGroup').onchange = () => { try { localStorage.setItem('mikrolab_group', $('stuGroup').value); } catch (e) { /* */ } };
