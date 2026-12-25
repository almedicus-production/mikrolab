// O'yin seansi: onlayn (server) yoki mahalliy (bot). Ikkalasi ham bir xil xabarlar yuboradi.
import { Match } from '../shared/match.js';
import { BOT_NAMES, driveBots } from '../shared/bot.js';
import { CHARACTER_IDS, cleanName } from '../shared/rules.js';

const KEY = 'zerikma.token';
const store = { get: () => { try { return sessionStorage.getItem(KEY); } catch { return null; } }, set: (v) => { try { v ? sessionStorage.setItem(KEY, v) : sessionStorage.removeItem(KEY); } catch { /* xotira yopiq */ } } };
export const savedToken = store.get;

export function serverUrl() {
  return window.ZERIKMA_SERVER || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
}

export class Online {
  /** handlers: { message(msg), lost(), failed(reason) } */
  constructor(first, handlers) { this.h = handlers; this.first = first; this.tries = 0; this.open(first); }
  open(first) {
    let ws;
    try { ws = new WebSocket(serverUrl()); } catch { return this.h.failed('server'); }
    this.ws = ws;
    const slow = setTimeout(() => ws.readyState === 0 && ws.close(), 9000);
    ws.onopen = () => { clearTimeout(slow); ws.send(JSON.stringify(first)); };
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      this.tries = 0;
      if (m.t === 'welcome') { this.token = m.token; store.set(m.token); }
      if (m.t === 'expired') { this.close(); return this.h.failed('expired'); }
      if (m.t === 'state') this.live = m.view.phase !== 'over';
      this.h.message(m);
    };
    ws.onclose = () => {
      clearTimeout(slow);
      if (this.done) return;
      if (!this.token && first.t !== 'resume') return this.h.failed('server');
      if (!this.live && this.token) return this.fail('lost');
      if (++this.tries > 12) return this.fail('lost');
      this.h.lost();
      this.timer = setTimeout(() => this.open({ t: 'resume', token: this.token ?? first.token }), 1500);
    };
  }
  fail(why) { this.done = true; store.set(null); this.h.failed(why); }
  send(m) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
  close() { this.done = true; clearTimeout(this.timer); this.send({ t: 'leave' }); store.set(null); this.ws.close(); }
}

export class Local {
  constructor({ name, char, bots }, handlers) {
    this.h = handlers; this.name = cleanName(name, 'Siz'); this.char = char; this.bots = bots; this.timers = new Set();
    queueMicrotask(() => { handlers.message({ t: 'welcome', id: 'men' }); this.start(); });
  }
  start() {
    this.stop();
    const others = CHARACTER_IDS.filter((c) => c !== this.char).sort(() => Math.random() - 0.5).slice(0, this.bots);
    this.others = this.others ?? others;
    const players = [{ id: 'men', name: this.name, char: this.char }, ...this.others.map((c) => ({ id: 'bot-' + c, name: BOT_NAMES[c], char: c, bot: true }))];
    const schedule = (ms, fn) => { const t = setTimeout(() => { this.timers.delete(t); fn(); }, ms); this.timers.add(t); return () => { clearTimeout(t); this.timers.delete(t); }; };
    const match = this.match = new Match({
      players, schedule,
      onChange: () => {
        if (this.match !== match) return;
        this.h.message({ t: 'state', view: { ...match.viewFor('men'), present: players.map((p) => p.id), offline: [], again: [] } });
        driveBots(match, schedule);
      },
    });
    match.start();
  }
  stop() { this.timers.forEach(clearTimeout); this.timers.clear(); this.match = null; }
  send(m) {
    if (m.t === 'choose') this.match?.choose('men', m.c);
    if (m.t === 'buy') this.match?.buy('men', m.item);
    if (m.t === 'rematch') this.start();
  }
  close() { this.stop(); }
}
