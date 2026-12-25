import { Stage, Thumbs } from './stage.js';
import { CHARACTERS } from './characters.js';
import { loadPackage } from './human.js';
import { Local, Online, savedToken } from './net.js';
import * as Pain from './pain.js';
import { isMuted, play, setMuted, unlock } from './sound.js';
import { CHARACTER_IDS, CHOICES, CHOICE_NAMES, ITEMS, MAX_HP, MAX_PLAYERS, damageLevel, STREAK_COINS, WIN_COINS, itemById } from '../shared/rules.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const mem = { get: (k) => { try { return localStorage.getItem('zerikma.' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('zerikma.' + k, v); } catch { /* xotira yopiq */ } } };

let stage, thumbs = {}, thumbMaker, session = null, me = null, view = null, screen = 'load', lobby = null;
let char = CHARACTER_IDS.includes(mem.get('char')) ? mem.get('char') : 'jasur';
let shownHp = {}, deadline = 0, phaseMs = 1, lastTick = 0, seated = '';

// ------------------------------------------------------------ umumiy
function show(name) {
  screen = name; document.body.dataset.screen = name;
  $('load').hidden = name !== 'load'; $('menu').hidden = name !== 'menu'; $('lobby').hidden = name !== 'lobby'; $('hud').hidden = name !== 'game';
  $('exit').hidden = name !== 'game';
}
let toastTimer;
function toast(text, ms = 4200) { const t = $('toast'); t.textContent = text; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, ms); }
function caption(text = '', sub = '', pop = true) {
  const c = $('caption'); c.replaceChildren(text); if (sub) c.append(el('small', '', sub));
  c.classList.remove('pop'); if (pop && text) { void c.offsetWidth; c.classList.add('pop'); }
}
const coins = (n) => el('span', 'coins', el('i', 'coin'), String(n));
const nameOf = (id) => view.players.find((p) => p.id === id)?.name ?? '';

// ------------------------------------------------------------ menyu
const other = (c) => CHARACTER_IDS[(CHARACTER_IDS.indexOf(c) + 1) % CHARACTER_IDS.length];
function toMenu(message) {
  session?.close(); session = null; view = null; lobby = null; me = null; seated = ''; Pain.calm();
  show('menu'); $('who').textContent = CHARACTERS[char].label;
  stage.showMenu(char, other(char));
  if (message) toast(message, 6000);
}
let picking = 0;
async function pick(step) {
  play('tap');
  char = CHARACTER_IDS[(CHARACTER_IDS.indexOf(char) + step + CHARACTER_IDS.length) % CHARACTER_IDS.length];
  mem.set('char', char); $('who').textContent = CHARACTERS[char].label + '…';
  const n = ++picking;
  try { await stage.showMenu(char, other(char)); } catch { return toast('Qahramon yuklanmadi. Internetni tekshirib, qayta urining.'); }
  if (n === picking) $('who').textContent = CHARACTERS[char].label;
}
const profile = () => { const name = $('name').value; mem.set('name', name); return { name, char }; };

const handlers = {
  message(m) {
    if (m.t === 'welcome') me = m.id;
    else if (m.t === 'error') toMenu(m.msg);
    else if (m.t === 'lobby') showLobby(m);
    else if (m.t === 'state') onState(m.view);
  },
  lost() { if (screen === 'game') caption('Aloqa uzildi', 'Qayta ulanyapmiz…', false); },
  failed(why) {
    session = null;
    if (why === 'expired') return screen === 'load' ? undefined : toMenu('Bu o‘yin tugagan. Yangisini boshlang.');
    toMenu(why === 'server' ? 'Serverga ulanib bo‘lmadi. Hozircha bot bilan o‘ynab turing.' : 'Aloqa uzilib qoldi. Internetni tekshirib, qayta kiring.');
  },
};
function online(first) {
  session?.close(); lobby = null;
  show('lobby'); $('lobby-title').textContent = 'Serverga ulanyapmiz…';
  for (const id of ['code-box', 'start', 'add-bot', 'lobby-bot']) $(id).hidden = true;
  $('seats').replaceChildren(); $('lobby-hint').textContent = '';
  session = new Online({ ...first, ...profile() }, handlers);
}
function local(bots) { session?.close(); session = new Local({ ...profile(), bots }, handlers); }

function showLobby(l) {
  lobby = l; show('lobby');
  const host = l.host === me, n = l.players.length;
  $('lobby-title').textContent = l.quick ? (n > 1 ? 'Raqib topildi!' : 'Raqib kutyapmiz') : 'Xona ochildi';
  $('code-box').hidden = l.quick; $('code').textContent = l.code;
  const rows = l.players.map((p) => el('li', '', p.name, el('small', '', p.id === me ? 'siz' : p.bot ? 'bot' : p.id === l.host ? 'xona egasi' : '')));
  if (n < (l.quick ? 2 : MAX_PLAYERS)) rows.push(el('li', 'empty', 'Bo‘sh stul'));
  $('seats').replaceChildren(...rows);
  $('lobby-hint').textContent = l.quick ? (n > 1 ? 'Stolga o‘tiryapsizlar…' : 'Kimdir kirishi bilan o‘yin boshlanadi.')
    : host ? (n < 2 ? 'Kodni do‘stingizga bering. Stolda 2 dan 4 kishigacha o‘tirishi mumkin.' : 'Hamma yig‘ilgan bo‘lsa, boshlang.') : 'Xona egasi boshlashini kutyapmiz.';
  $('start').hidden = l.quick || !host; $('start').disabled = n < 2;
  $('add-bot').hidden = l.quick || !host || n >= MAX_PLAYERS; $('lobby-bot').hidden = !l.quick || n > 1;
}

// ------------------------------------------------------------ o'yin
let queue = Promise.resolve(), struck = ''; // struck — ko‘rsatib bo‘lingan oxirgi zarba
function onState(v) {
  view = v; phaseMs = v.msLeft || 1; deadline = performance.now() + v.msLeft;
  const total = { choose: 15000, shop: 20000 }[v.phase]; if (total) phaseMs = Math.max(total, v.msLeft);
  if (screen !== 'game') { show('game'); caption(); }
  const key = v.players.map((p) => p.id + p.char).join();
  if (v.phase === 'intro') struck = '';
  if (key !== seated || v.phase === 'intro') for (const p of v.players) shownHp[p.id] = p.hp;
  seated = key;
  if (v.phase !== 'strike') for (const p of v.players) shownHp[p.id] = p.hp;
  else shownHp[v.strike.to] ??= v.strike.hpBefore;
  if (v.phase === 'strike' && !strikeDone(v)) shownHp[v.strike.to] = v.strike.hpBefore;
  if (v.phase !== 'strike') Pain.setCracks(damageLevel(v.players.find((p) => p.id === me)?.hp ?? MAX_HP));
  paint();
  queue = queue.then(async () => {
    if (!session || view !== v) return;
    const ok = await stage.seat(v.players, me);
    if (ok && session && view.seq >= v.seq) stage.apply({ ...view, msLeft: Math.max(0, deadline - performance.now()) });
  }).catch((e) => { console.error(e); if (session) toMenu('O‘yinchilar yuklanmadi. Internetni tekshirib, qayta urining.'); });
}

const strikeKey = (v) => v.round + ':' + v.strike.by + v.strike.hpBefore;
const strikeDone = (v) => struck === strikeKey(v);

function plates(v) {
  const mine = Math.max(0, v.players.findIndex((p) => p.id === me)), list = [...v.players.slice(mine), ...v.players.slice(0, mine)];
  const box = $('plates'); box.classList.toggle('many', list.length > 2);
  if (box.children.length !== list.length || [...box.children].some((c, i) => c.dataset.id !== list[i].id)) {
    box.replaceChildren(...list.map((p) => { const e = el('div', 'plate', el('div', 'top', el('b', '', p.id === me && p.name !== 'Siz' ? p.name + ' (siz)' : p.name), coins(0)), el('div', 'hp', el('em'), el('i')), el('div', 'state')); e.dataset.id = p.id; return e; }));
  }
  list.forEach((p, i) => {
    const e = box.children[i], k = (shownHp[p.id] ?? p.hp) / MAX_HP, hidden = v.phase === 'reveal' && v.result.winner === p.id && !v.shown;
    e.classList.toggle('on', v.pair.includes(p.id) && v.phase !== 'over'); e.classList.toggle('out', !p.alive && k === 0 || p.left);
    e.querySelector('.coins').lastChild.data = p.coins - (hidden ? v.result.gain : 0);
    for (const b of e.querySelectorAll('.hp i, .hp em')) b.style.transform = `scaleX(${k})`;
    e.style.setProperty('--c', k > 0.5 ? '#4fae6a' : k > 0.25 ? '#e8a22e' : '#dd4b3c');
    e.querySelector('.state').textContent = p.left ? 'chiqib ketdi' : v.offline.includes(p.id) ? 'aloqasi uzildi…' : k === 0 ? 'boshi yorildi' : v.phase === 'choose' && v.pair.includes(p.id) ? (p.ready ? 'tayyor' : p.id === me ? '' : 'o‘ylayapti…') : p.streak > 1 && v.phase !== 'over' ? `${p.streak} marta ketma-ket yutdi` : '';
  });
}

function paint() {
  const v = view, act = $('actions'), playing = v.pair.includes(me), foe = v.pair.find((id) => id !== me);
  plates(v);
  $('timer').parentElement.classList.toggle('off', !(v.phase === 'choose' || v.phase === 'shop'));
  const key = [v.phase, v.round, v.myChoice, v.pair, v.again, v.present, v.players.find((p) => p.id === foe)?.ready].join();
  if (paint.key === key) return;
  paint.key = key;
  act.className = ''; act.replaceChildren(); $('prompt').textContent = '';
  if (v.phase === 'intro') caption(playing ? 'O‘yin boshlandi' : 'Stolga xush kelibsiz', v.players.length > 2 ? 'Juftliklar navbat bilan o‘ynaydi' : `${nameOf(v.pair[0])} va ${nameOf(v.pair[1])}`);
  else if (v.phase === 'choose') {
    if (!v.myChoice) caption(v.players.length > 2 && !playing ? `${nameOf(v.pair[0])} — ${nameOf(v.pair[1])}` : '');
    if (!playing) { $('prompt').textContent = v.players.find((p) => p.id === me)?.alive ? 'Navbatingiz kelguncha tomosha qiling' : 'Boshingiz yorilgan. Endi tomoshabinsiz'; return; }
    $('prompt').textContent = v.myChoice ? (v.players.find((p) => p.id === foe).ready ? '' : `${nameOf(foe)} tanlashini kutyapmiz…`) : v.players.length > 2 ? `${nameOf(foe)} bilan o‘ynaysiz. Tanlang` : 'Tanlang';
    act.append(...CHOICES.map((c) => { const b = el('button', 'pick' + (v.myChoice ? (v.myChoice === c ? ' sel' : ' dim') : ''), img(thumbs[c]), CHOICE_NAMES[c]); b.dataset.choice = c; b.disabled = !!v.myChoice; b.onclick = () => choose(c); return b; }));
  } else if (v.phase === 'reveal') caption();
  else if (v.phase === 'shop') {
    const w = v.players.find((p) => p.id === v.result.winner);
    if (w.id !== me) { caption(`${w.name} jihoz tanlayapti`, v.result.loser === me ? 'Boshingizni tayyorlang' : ''); return; }
    caption(); $('prompt').textContent = `Nima bilan urasiz? Sizda ${w.coins} tiyin bor`; act.className = 'shop';
    const best = ITEMS.filter((i) => i.price <= w.coins).at(-1);
    act.append(...ITEMS.map((i) => {
      const b = el('button', 'item' + (i === best ? ' best' : ''), img(thumbs[i.id]), el('b', '', i.name), i.price ? coins(i.price) : el('span', 'coins', 'tekin'), el('span', 'dmg', `zarba ${i.dmg}`));
      b.dataset.item = i.id; b.disabled = i.price > w.coins; b.title = i.note; b.setAttribute('aria-label', `${i.name}, ${i.price ? i.price + ' tiyin' : 'tekin'}, zarbasi ${i.dmg}`);
      b.onclick = () => { act.querySelectorAll('button').forEach((x) => { x.disabled = true; }); session.send({ t: 'buy', item: i.id }); };
      return b;
    }));
  } else if (v.phase === 'strike') { const it = itemById(v.strike.item); caption(it.name, `${nameOf(v.strike.by)} → ${nameOf(v.strike.to)}`); setTimeout(() => { if (view === v && !strikeDone(v)) caption(); }, 1300); }
  else if (v.phase === 'over') over(v, act);
}
const img = (src) => { const i = new Image(); if (src) i.src = src; i.alt = ''; i.draggable = false; return i; };

function over(v, act) {
  const won = v.winner === me, w = nameOf(v.winner), loser = v.strike?.ko ? nameOf(v.strike.to) : '';
  caption(won ? 'Siz yutdingiz!' : `${w} yutdi`, v.reason === 'left' ? 'Raqib stolni tashlab ketdi' : won ? `${loser}ning boshi yorildi` : v.strike?.to === me ? 'Boshingiz yorildi. Lekin hali o‘ch olsa bo‘ladi' : `${loser}ning boshi yorildi`);
  act.className = 'end';
  const alone = v.present.length < 2, waiting = v.again.includes(me);
  if (!alone) {
    const b = el('button', 'big', waiting ? 'Raqib rozi bo‘lishini kutyapmiz…' : won ? 'Yana o‘ynash' : 'O‘ch olish'); b.id = 'again'; b.disabled = waiting;
    b.onclick = () => { play('tap'); session.send({ t: 'rematch' }); }; act.append(b);
    const ask = v.again.filter((id) => id !== me); if (ask.length && !waiting) $('prompt').textContent = `${nameOf(ask[0])} yana o‘ynashni so‘rayapti`;
  } else if (lobby?.quick) { const b = el('button', 'big', 'Yangi raqib topish'); b.onclick = () => online({ t: 'quick' }); act.append(b); }
  const m = el('button', '', 'Menyuga qaytish'); m.onclick = () => toMenu(); act.append(m);
}

function choose(c) {
  if (view?.phase !== 'choose' || view.myChoice || !view.pair.includes(me)) return;
  play('tap'); $('actions').querySelectorAll('button').forEach((b) => { b.disabled = true; b.classList.add(b.dataset.choice === c ? 'sel' : 'dim'); });
  session.send({ t: 'choose', c });
}

const hooks = {
  pain: (power, level, final) => { Pain.pain(power, final); if (final) Pain.setCracks(level); },
  lids: Pain.lids,
  chant: (w) => caption(w),
  revealed(v) {
    const r = v.result; v.shown = true; if (view === v || view.phase === 'reveal') { view.shown = true; }
    if (screen !== 'game' || view.phase !== 'reveal') return;
    const [a, b] = v.pair, line = `${nameOf(a)}: ${CHOICE_NAMES[r.choices[a]].toLowerCase()}, ${nameOf(b)}: ${CHOICE_NAMES[r.choices[b]].toLowerCase()}`;
    if (!r.winner) return caption('Durang', line + '. Yana bir marta!');
    caption(r.winner === me ? 'Yutdingiz!' : r.loser === me ? 'Yutqazdingiz' : `${nameOf(r.winner)} yutdi`, `${line}. +${r.gain} tiyin`);
    setTimeout(() => view && screen === 'game' && plates(view), 900);
  },
  impact(v) { struck = strikeKey(v); if (!view || screen !== 'game') return; shownHp[v.strike.to] = v.strike.hpBefore - v.strike.dmg; plates(view); caption(`−${v.strike.dmg}`, v.strike.ko ? `${nameOf(v.strike.to)}ning boshi yorildi!` : ''); },
  sfx(text, at, i, big) {
    const p = stage.project(at), s = el('span', 'sfx' + (big ? '' : ' small'), text);
    s.style.left = Math.min(innerWidth * 0.82, Math.max(innerWidth * 0.18, p.x + (i % 2 ? 60 : -30))) + 'px'; s.style.top = Math.max(150, p.y - 70) + 'px'; s.style.setProperty('--a', (i % 2 ? 9 : -9) + 'deg');
    $('fx').append(s); setTimeout(() => s.remove(), 700);
  },
};

function timerLoop() {
  requestAnimationFrame(timerLoop);
  if (screen !== 'game' || !view || (view.phase !== 'choose' && view.phase !== 'shop')) return;
  const left = Math.max(0, deadline - performance.now()), bar = $('timer');
  bar.style.transform = `scaleX(${Math.min(1, left / phaseMs)})`; bar.parentElement.classList.toggle('low', left < 5000);
  const s = Math.ceil(left / 1000), mine = view.phase === 'choose' ? view.pair.includes(me) && !view.myChoice : view.result?.winner === me;
  if (mine && s <= 5 && s > 0 && s !== lastTick) play('tick');
  lastTick = s;
}

// ------------------------------------------------------------ ishga tushirish
function ask(id) { const d = $(id); d.returnValue = ''; d.showModal(); return new Promise((r) => d.addEventListener('close', () => r(d.returnValue === 'ok'), { once: true })); }
async function joinByCode(code) { online({ t: 'join', code }); }

function bind() {
  $('name').value = mem.get('name') ?? '';
  addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
  $('prev').onclick = () => pick(-1); $('next').onclick = () => pick(1);
  $('quick').onclick = () => { play('tap'); online({ t: 'quick' }); };
  $('create').onclick = () => { play('tap'); online({ t: 'create' }); };
  $('join').onclick = async () => { play('tap'); $('join-code').value = ''; if (await ask('dlg-join') && $('join-code').value.trim()) joinByCode($('join-code').value); };
  $('bot1').onclick = () => { play('tap'); local(1); }; $('bot3').onclick = () => { play('tap'); local(3); };
  $('rules').onclick = () => ask('dlg-rules');
  $('start').onclick = () => session.send({ t: 'start' }); $('add-bot').onclick = () => session.send({ t: 'addBot' });
  $('lobby-bot').onclick = () => local(1); $('lobby-leave').onclick = () => toMenu();
  $('exit').onclick = async () => { if (view?.phase === 'over' || await ask('dlg-exit')) toMenu(); };
  $('share').onclick = async () => {
    const url = new URL(location.href); url.search = ''; url.searchParams.set('xona', lobby.code);
    const data = { title: 'Zerikma', text: `Zerikma o‘ynaymizmi? Xona kodi: ${lobby.code}`, url: url.href };
    try { if (navigator.share) await navigator.share(data); else { await navigator.clipboard.writeText(url.href); toast('Havola nusxalandi. Do‘stingizga yuboring.'); } }
    catch (e) { if (e.name !== 'AbortError') toast(`Havola: ${url.href}`, 9000); }
  };
  const mute = $('mute'), sync = () => { mute.classList.toggle('muted', isMuted()); mute.setAttribute('aria-pressed', isMuted()); mute.setAttribute('aria-label', isMuted() ? 'Tovushni yoqish' : 'Tovushni o‘chirish'); };
  mute.onclick = () => { setMuted(!isMuted()); sync(); }; sync();
  addEventListener('keydown', (e) => { const i = ['1', '2', '3'].indexOf(e.key); if (i >= 0 && !document.querySelector('dialog[open]') && e.target.tagName !== 'INPUT') choose(CHOICES[i]); });
  $('rule-coins').textContent = `Yutgan ${WIN_COINS} tiyin oladi. Ketma-ket yutsa, har safar yana ${STREAK_COINS} tiyin qo‘shiladi.`;
  $('rule-items').append(...ITEMS.map((i) => el('tr', '', el('td', '', i.name), el('td', '', i.price ? `${i.price} tiyin` : 'tekin'), el('td', '', String(i.dmg)))));
}

async function boot() {
  const bar = (k) => { $('load-bar').style.width = k * 100 + '%'; };
  try { stage = new Stage($('scene'), hooks); } catch (e) { console.error(e); $('load-text').textContent = 'Bu brauzerda 3D (WebGL) ishlamayapti. Boshqa brauzerda ochib ko‘ring.'; return; }
  try {
    bar(0.15); await loadPackage(); bar(0.45);
    const actor = await stage.actorFor(char); bar(0.7);
    await stage.showMenu(char, other(char)); bar(0.85);
    thumbMaker = new Thumbs(); thumbs = thumbMaker.items(actor);
    for (const c of CHOICES) thumbs[c] = thumbMaker.hand(actor, c);
    thumbMaker.r.dispose(); thumbMaker.r.forceContextLoss(); bar(1);
  } catch (e) { console.error(e); $('load-text').textContent = 'O‘yin fayllari yuklanmadi. Internetni tekshirib, sahifani yangilang.'; return; }
  bind(); timerLoop();
  const token = savedToken(), code = new URLSearchParams(location.search).get('xona');
  show('menu'); $('who').textContent = CHARACTERS[char].label;
  if (token) session = new Online({ t: 'resume', token }, { ...handlers, failed: () => { session = null; try { sessionStorage.removeItem('zerikma.token'); } catch { /* */ } if (screen !== 'menu') toMenu(); } });
  else if (code) { $('join-code').value = code; joinByCode(code); history.replaceState(null, '', location.pathname); }
  // qolgan qahramonlarni bo'sh vaqtda tayyorlab qo'yamiz
  (window.requestIdleCallback ?? setTimeout)(() => { if (!stage.mobile) CHARACTER_IDS.reduce((p, c) => p.then(() => stage.actorFor(c)).catch(() => {}), Promise.resolve()); });
  window.__zerikma = { stage, get view() { return view; }, get me() { return me; } };
}
boot();
