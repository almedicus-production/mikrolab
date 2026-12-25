// Til qatlami: matnlar ekranga chiqayotgan joyda (sahifa matni, 3D yozuvlar, oynalar) tarjima qilinadi.
// Asosiy til — o'zbekcha; jadvalda topilmagan matn o'zgarishsiz qoladi.
const KEY = 'mikrolab2_lang', LANGS = ['uz', 'ru', 'en'];
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
const asked = new URLSearchParams(location.search).get('lang');
export const lang = LANGS.includes(asked) ? asked : LANGS.includes(store(KEY)) ? store(KEY) : 'uz';
if (asked && LANGS.includes(asked)) store(KEY, asked);
document.documentElement.lang = lang;
export function setLang(l) { store(KEY, l); const u = new URL(location.href); u.searchParams.delete('lang'); location.href = u.href; }
export const misses = new Set(); window.__i18nMiss = misses;

const norm = s => s.replace(/[\u00a0\s]+/g, ' ').trim();
let table = null; const exact = new Map(), tpl = [], cache = new Map();
if (lang !== 'uz') {
  table = (await import(`./lang/${lang}.js`)).default;
  for (const [k, v] of Object.entries(table)) {
    const nk = norm(k); if (!/\$\{\d+\}/.test(nk)) { exact.set(nk, v); continue; }
    const names = []; const src = nk.split(/(\$\{\d+\})/).map(p => { const m = p.match(/^\$\{(\d+)\}$/); if (m) { names.push(m[1]); return '(.+?)'; } return p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('');
    tpl.push([new RegExp('^' + src + '$'), names, v]);
  }
  tpl.sort((a, b) => b[0].source.length - a[0].source.length);
}
const NO = { en: n => `Exercise ${n}`, ru: n => `Работа ${n}` };
function tr1(s) {
  const n = norm(s); if (!n) return s;
  let r = exact.get(n); if (r !== undefined) return r;
  for (const [re, names, v] of tpl) { const m = n.match(re); if (m) return v.replace(/\$\{(\d+)\}/g, (_, i) => { const j = names.indexOf(i); return j >= 0 ? (deep(m[j + 1]) ?? m[j + 1]) : ''; }); }
  const w = n.match(/^(\d[\d–-]*)-ish$/); if (w) return NO[lang](w[1]);
  return null;
}
const UNITS = { en: [[/\bdaqiqa\b/g, 'min'], [/\bsoniya\b/g, 's']], ru: [[/\bmm\b/g, 'мм'], [/\bdaqiqa\b/g, 'мин'], [/\bsoniya\b/g, 'с'], [/\bsoat\b/g, 'ч']] };
function unit(p) { let r = p, hit = false; for (const [re, to] of UNITS[lang] || []) { const x = r.replace(re, to); if (x !== r) { r = x; hit = true; } } return hit ? r : null; }
const SEPS = ['; ', '. ', ' · ', ' — ', '\n', '|', ', ', ' ('];
function deep(s) {
  const r = tr1(s); if (r !== null) return r;
  const m = s.match(/^(\s*\[)(.*)(\]\s*)$/s); if (m) { const x = deep(m[2]); return x === null ? null : m[1] + x + m[3]; }
  // «Sarlavha. Izoh.» — sarlavha va izoh alohida kalit bo'lishi mumkin
  for (let i = s.indexOf('. '); i > 0; i = s.indexOf('. ', i + 2)) {
    const L = tr1(s.slice(0, i)), R = tr1(s.slice(i + 2));
    if (L !== null) return L + '. ' + (R ?? deep(s.slice(i + 2)) ?? s.slice(i + 2));
    if (R !== null) return (deep(s.slice(0, i)) ?? s.slice(0, i)) + '. ' + R;
  }
  for (const sep of SEPS) {
    if (!s.includes(sep)) continue; let any = false;
    const out = s.split(sep).map(p => { if (!p.trim()) return p; const x = deep(p); if (x === null) return p; any = true; return (p.match(/^\s+/)?.[0] || '') + x.trim() + (p.match(/\s+$/)?.[0] || ''); });
    if (any) return out.join(sep);
  }
  return unit(s);
}
function translate(s) {
  if (lang === 'uz' || typeof s !== 'string' || s.length < 2) return s;
  let r = cache.get(s); if (r !== undefined) return r;
  r = deep(s);
  if (r === null) { r = s; if (/[A-Za-z]{3,}/.test(s) && /[a-z]/.test(s) && !/^[\d\s.,:;%×°±+\-–—/()·]+$/.test(s)) misses.add(norm(s)); }
  else r = (s.match(/^\s+/)?.[0] || '') + r.trim() + (s.match(/\s+$/)?.[0] || '');
  if (cache.size > 4000) cache.clear(); cache.set(s, r); return r;
}
export const t = translate;
if (lang !== 'uz') {
  // 3D yozuvlar (canvas) va oynalar
  const P = CanvasRenderingContext2D.prototype;
  for (const f of ['fillText', 'strokeText']) { const o = P[f]; P[f] = function (s, ...a) { return o.call(this, translate(String(s)), ...a); }; }
  for (const f of ['alert', 'confirm', 'prompt']) { const o = window[f].bind(window); window[f] = (s, ...a) => o(translate(String(s)), ...a); }
  // sahifa matni
  const ATTR = ['title', 'placeholder', 'aria-label', 'alt'];
  const doText = n => { const v = n.nodeValue; if (!v || !/[A-Za-zА-Яа-я]/.test(v)) return; const p = n.parentNode; if (p && /^(SCRIPT|STYLE|TEXTAREA)$/.test(p.nodeName)) return; const r = translate(v); if (r !== v) { n.__uz = v; n.nodeValue = r; } };
  const doEl = el => { if (el.nodeType !== 1) return; for (const a of ATTR) if (el.hasAttribute(a)) { const v = el.getAttribute(a), r = translate(v); if (r !== v) el.setAttribute(a, r); } };
  const walk = root => { if (root.nodeType === 3) return doText(root); if (root.nodeType !== 1) return; doEl(root); const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) n.nodeType === 3 ? doText(n) : doEl(n); };
  let busy = false;
  const mo = new MutationObserver(list => { if (busy) return; busy = true; try { for (const m of list) { if (m.type === 'characterData') doText(m.target); else if (m.type === 'attributes') doEl(m.target); else m.addedNodes.forEach(walk); } } finally { busy = false; mo.takeRecords(); } });
  const start = () => { document.title = translate(document.title); walk(document.body); mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTR }); };
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', start) : start();
}
