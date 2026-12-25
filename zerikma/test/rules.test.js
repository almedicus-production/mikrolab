import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../src/shared/match.js';
import { botItem, driveBots } from '../src/shared/bot.js';
import { CHOICES, ITEMS, MAX_HP, START_COINS, STREAK_COINS, WIN_COINS, cleanName, compare, damageLevel, itemById } from '../src/shared/rules.js';

/** Qo'lda boshqariladigan soat: tick() navbatdagi rejalashtirilgan ishni bajaradi. */
function clock() {
  const q = [];
  return {
    schedule: (ms, fn) => { const e = { ms, fn }; q.push(e); return () => { const i = q.indexOf(e); if (i >= 0) q.splice(i, 1); }; },
    tick: () => { const e = q.shift(); e?.fn(); return !!e; },
  };
}
function setup(n = 2) {
  const c = clock();
  const m = new Match({ players: Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i, char: 'jasur' })), schedule: c.schedule });
  m.start(); c.tick(); // intro -> choose
  return { m, c };
}
/** birinchi o'yinchi yutadi */
const win = (m, c) => { m.choose(m.pair[0], 'tosh'); m.choose(m.pair[1], 'qaychi'); c.tick(); };

test('tosh-qaychi-qog‘oz: kim kimni yengadi', () => {
  assert.equal(compare('tosh', 'qaychi'), 1);
  assert.equal(compare('qaychi', 'qogoz'), 1);
  assert.equal(compare('qogoz', 'tosh'), 1);
  for (const a of CHOICES) for (const b of CHOICES) assert.equal(compare(a, b) + compare(b, a), 0);
});

test('jihozlar jadvali: bolta 5, arra 6 tiyin, bepul chertish bor', () => {
  assert.equal(itemById('bolta').price, 5);
  assert.equal(itemById('arra').price, 6);
  assert.equal(itemById('chertish').price, 0);
  assert.equal(new Set(ITEMS.map((i) => i.id)).size, ITEMS.length);
  for (let i = 1; i < ITEMS.length; i++) { assert.ok(ITEMS[i].price > ITEMS[i - 1].price); assert.ok(ITEMS[i].dmg > ITEMS[i - 1].dmg); }
});

test('g‘olib tiyin oladi, jihoz sotib oladi va raqibga zarar yetkazadi', () => {
  const { m, c } = setup();
  win(m, c);
  assert.equal(m.phase, 'shop');
  assert.equal(m.player('p0').coins, START_COINS + WIN_COINS);
  assert.equal(m.buy('p1', 'chertish'), false, 'yutqazgan sotib ololmaydi');
  assert.equal(m.buy('p0', 'arra'), false, 'puli yetmaydi');
  assert.equal(m.buy('p0', 'tank'), false, 'yo‘q jihoz');
  assert.equal(m.buy('p0', 'bolta'), true);
  assert.equal(m.buy('p0', 'chertish'), false, 'ikki marta urolmaydi');
  assert.equal(m.player('p0').coins, 0);
  assert.equal(m.player('p1').hp, MAX_HP - itemById('bolta').dmg);
  c.tick();
  assert.equal(m.phase, 'choose');
  win(m, c);
  assert.equal(m.player('p0').coins, WIN_COINS + STREAK_COINS, 'ketma-ket g‘alaba uchun qo‘shimcha');
});

test('durangda tiyin berilmaydi va o‘sha juftlik qayta o‘ynaydi', () => {
  const { m, c } = setup(3);
  const pair = m.pair;
  m.choose(pair[0], 'tosh'); m.choose(pair[1], 'tosh');
  assert.equal(m.result.winner, null);
  c.tick();
  assert.equal(m.phase, 'choose');
  assert.deepEqual(m.pair, pair);
  assert.ok(m.players.every((p) => p.coins === START_COINS));
});

test('raqib tanlovi ikkalasi tanlamaguncha ko‘rinmaydi', () => {
  const { m } = setup();
  m.choose('p0', 'qogoz');
  const v = m.viewFor('p1');
  assert.equal(v.players[0].ready, true);
  assert.ok(!JSON.stringify(v).includes('qogoz'));
  assert.equal(m.viewFor('p0').myChoice, 'qogoz');
  m.choose('p1', 'tosh');
  assert.equal(m.viewFor('p1').result.choices.p0, 'qogoz');
});

test('yaroqsiz tanlovlar rad etiladi, tanlovni o‘zgartirib bo‘lmaydi', () => {
  const { m } = setup();
  for (const bad of ['bomba', null, undefined, {}, '__proto__']) assert.equal(m.choose('p0', bad), false);
  assert.equal(m.choose('begona', 'tosh'), false);
  assert.equal(m.choose('p0', 'tosh'), true);
  assert.equal(m.choose('p0', 'qaychi'), false);
  assert.equal(m.choices.p0, 'tosh');
});

test('nokaut o‘yinni tugatadi', () => {
  const { m, c } = setup();
  let guard = 0;
  while (m.phase !== 'over' && guard++ < 50) { win(m, c); m.buy('p0', botItem(m.player('p0').coins, () => 0)); c.tick(); }
  assert.equal(m.phase, 'over');
  assert.equal(m.winner, 'p0');
  assert.equal(m.reason, 'ko');
  assert.equal(m.player('p1').hp, 0);
  assert.equal(m.choose('p0', 'tosh'), false);
});

test('vaqt tugasa: tanlov tasodifiy, zarba — chertish', () => {
  const { m, c } = setup();
  m.choose('p0', 'tosh');
  c.tick();
  assert.equal(m.phase, 'reveal');
  assert.ok(CHOICES.includes(m.choices.p1));
  const n = setup(); win(n.m, n.c); n.c.tick();
  assert.equal(n.m.strike.item, 'chertish');
});

test('o‘yinchi chiqib ketsa: ikkitada g‘alaba, uchtada davom etadi', () => {
  const two = setup(); two.m.leave('p1');
  assert.equal(two.m.phase, 'over'); assert.equal(two.m.winner, 'p0'); assert.equal(two.m.reason, 'left');
  const three = setup(3); three.m.leave(three.m.pair[0]);
  assert.equal(three.m.phase, 'choose');
  assert.ok(three.m.pair.every((id) => three.m.player(id).alive));
});

test('to‘rt kishida juftliklar navbat bilan almashadi', () => {
  const { m, c } = setup(4);
  const seen = new Set();
  for (let i = 0; i < 6; i++) { seen.add(m.pair.join()); win(m, c); m.buy(m.pair[0], 'chertish'); c.tick(); }
  assert.equal(seen.size, 6);
});

test('to‘rt bot o‘yinni oxirigacha yetkazadi', () => {
  const c = clock();
  const m = new Match({
    players: ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id, char: 'jasur', bot: true })), schedule: c.schedule,
    onChange: (x) => { driveBots(x, (ms, fn) => queueMicrotaskList.push(fn)); },
  });
  const queueMicrotaskList = [];
  m.start();
  for (let i = 0; i < 5000 && m.phase !== 'over'; i++) queueMicrotaskList.length ? queueMicrotaskList.shift()() : c.tick();
  assert.equal(m.phase, 'over');
  assert.equal(m.alive.length, 1);
});

test('ism tozalanadi, zarar darajasi monoton', () => {
  assert.equal(cleanName('  <b>Ali\u0000   Vali '), 'bAli Vali');
  assert.equal(cleanName(''), 'Mehmon');
  assert.equal([...cleanName('a'.repeat(99))].length, 14);
  const levels = [100, 90, 70, 40, 20, 0].map(damageLevel);
  assert.deepEqual(levels, [0, 1, 2, 3, 4, 5]);
});
