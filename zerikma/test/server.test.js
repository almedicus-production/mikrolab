import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { createServer } from '../server/server.js';

const times = { intro: 20, choose: 3000, reveal: 20, shop: 3000, koExtra: 0 };
async function boot(opts = {}) {
  const s = createServer({ times, quickDelay: 5, grace: 150, ...opts });
  await new Promise((r) => s.server.listen(0, r));
  const port = s.server.address().port;
  const client = async () => {
    const ws = new WebSocket(`ws://localhost:${port}/ws`), log = [], waiters = [];
    ws.on('message', (d) => { const m = JSON.parse(d); log.push(m); waiters.slice().forEach((w) => w()); });
    await new Promise((r) => ws.on('open', r));
    const until = (fn) => new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error('kutish vaqti tugadi')), 4000);
      const check = () => { const m = log.findLast(fn); if (m) { clearTimeout(t); waiters.splice(waiters.indexOf(check), 1); res(m); } };
      waiters.push(check); check();
    });
    return { ws, log, until, send: (m) => ws.send(JSON.stringify(m)), phase: (p) => until((m) => m === log.findLast((x) => x.t === 'state') && m.view.phase === p) };
  };
  return { ...s, port, client, stop: () => { s.wss.clients.forEach((w) => w.terminate()); s.server.close(); } };
}

test('tez o‘yin: ikki kishi juftlanadi, tanlov sizib chiqmaydi, uzilsa g‘alaba', async () => {
  const s = await boot();
  try {
    const a = await s.client(), b = await s.client();
    a.send({ t: 'quick', name: 'Ali', char: 'jasur' });
    await a.until((m) => m.t === 'lobby');
    b.send({ t: 'quick', name: 'Vali', char: 'jasur' });
    const va = (await a.phase('choose')).view; await b.phase('choose');
    assert.equal(new Set(va.players.map((p) => p.char)).size, 2, 'qahramonlar takrorlanmaydi');
    a.send({ t: 'choose', c: 'bomba' }); a.send({ t: 'buy', item: 'arra' }); a.ws.send('buzuq json');
    a.send({ t: 'choose', c: 'tosh' });
    await b.until((m) => m.t === 'state' && m.view.players.some((p) => p.ready));
    assert.ok(!JSON.stringify(b.log).includes('tosh'));
    b.send({ t: 'choose', c: 'qaychi' });
    const shop = (await a.phase('shop')).view;
    const me = a.log.find((m) => m.t === 'welcome').id;
    assert.equal(shop.result.winner, me);
    b.send({ t: 'buy', item: 'chertish' }); // yutqazganning xaridi hisobga olinmaydi
    a.send({ t: 'buy', item: 'bolta' });
    const st = (await b.phase('strike')).view;
    assert.equal(st.strike.item, 'bolta');
    assert.equal(st.strike.by, me);
    b.ws.close();
    const over = (await a.phase('over')).view;
    assert.equal(over.winner, me); assert.equal(over.reason, 'left');
  } finally { s.stop(); }
});

test('xona kodi, bot, qayta ulanish va noto‘g‘ri kod', async () => {
  const s = await boot({ grace: 2000 });
  try {
    const a = await s.client(), b = await s.client();
    a.send({ t: 'create', name: 'Ali', char: 'karim' });
    const { code } = await a.until((m) => m.t === 'lobby');
    b.send({ t: 'join', code: 'XXXX', name: 'V' });
    assert.match((await b.until((m) => m.t === 'error')).msg, /topilmadi/);
    b.send({ t: 'join', code: code.toLowerCase(), name: 'Vali', char: 'madina' });
    await a.until((m) => m.t === 'lobby' && m.players.length === 2);
    b.send({ t: 'start' }); // egasi emas
    a.send({ t: 'addBot' });
    await a.until((m) => m.t === 'lobby' && m.players.length === 3);
    assert.ok(!a.log.some((m) => m.t === 'state'));
    a.send({ t: 'start' });
    await b.phase('choose');
    const { token, id } = b.log.find((m) => m.t === 'welcome');
    b.ws.terminate();
    await a.until((m) => m.t === 'state' && m.view.offline.includes(id));
    const b2 = await s.client();
    b2.send({ t: 'resume', token });
    assert.equal((await b2.until((m) => m.t === 'welcome')).id, id);
    assert.equal((await b2.until((m) => m.t === 'state')).view.offline.length, 0);
    const c = await s.client();
    c.send({ t: 'resume', token: 'soxta' });
    await c.until((m) => m.t === 'expired');
  } finally { s.stop(); }
});

test('fayl serveri faqat ochiq papkalarni beradi', async () => {
  const s = await boot();
  try {
    const get = (u) => fetch(`http://localhost:${s.port}${u}`).then((r) => r.status);
    assert.equal(await get('/'), 200);
    assert.equal(await get('/src/shared/rules.js'), 200);
    for (const u of ['/server/server.js', '/package.json', '/src/client/..%2f..%2fserver/lobby.js', '/node_modules/ws/index.js', '/%2e%2e/README.md']) assert.equal(await get(u), 404, u);
  } finally { s.stop(); }
});
