import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { Match } from '../src/shared/match.js';
import { BOT_NAMES, driveBots } from '../src/shared/bot.js';
import { CHARACTER_IDS, MAX_PLAYERS, cleanName } from '../src/shared/rules.js';

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVXYZ23456789';
const secureRng = () => randomInt(0, 2 ** 32) / 2 ** 32;

/** Xonalar va o'yinchilar. Tarmoqdan mustaqil: har ulanishga `send` funksiyasi beriladi. */
export class Lobby {
  constructor({ times, grace = 20000, quickDelay = 1200 } = {}) {
    this.times = times;
    this.grace = grace;
    this.quickDelay = quickDelay;
    this.rooms = new Map();
    this.tokens = new Map(); // token -> member
  }

  connect(send) { return { send, member: null }; }

  handle(conn, m) {
    const { member } = conn, room = member?.room;
    switch (m.t) {
      case 'quick': case 'create': case 'join': {
        if (member) return;
        let target;
        if (m.t === 'join') {
          target = this.rooms.get(String(m.code ?? '').toUpperCase().trim());
          if (!target || target.quick) return conn.send({ t: 'error', msg: 'Bunday xona topilmadi. Kodni tekshirib ko‘ring.' });
          if (target.match) return conn.send({ t: 'error', msg: 'Bu xonada o‘yin allaqachon boshlangan.' });
          if (target.members.length >= MAX_PLAYERS) return conn.send({ t: 'error', msg: 'Stol to‘lgan: 4 kishi o‘tiribdi.' });
        } else if (m.t === 'quick') {
          target = [...this.rooms.values()].find((r) => r.quick && !r.match && r.members.length === 1) ?? this.createRoom(true);
        } else target = this.createRoom(false);
        this.addMember(target, { conn, name: cleanName(m.name), char: m.char });
        if (target.quick && target.members.length === 2) {
          target.timer = setTimeout(() => target.members.length === 2 && !target.match && this.startMatch(target), this.quickDelay);
        }
        return this.sendLobby(target);
      }
      case 'resume': {
        const back = typeof m.token === 'string' ? this.tokens.get(m.token) : null;
        if (member || !back) return conn.send({ t: 'expired' });
        if (back.conn) back.conn.member = null;
        clearTimeout(back.timer);
        back.conn = conn; conn.member = back;
        conn.send({ t: 'welcome', id: back.id, token: back.token });
        back.room.match ? this.sendState(back.room) : this.sendLobby(back.room);
        return;
      }
    }
    if (!room) return;
    switch (m.t) {
      case 'addBot':
        if (room.quick || room.match || room.members[0] !== member || room.members.length >= MAX_PLAYERS) return;
        this.addMember(room, { bot: true, char: this.freeChar(room) });
        return this.sendLobby(room);
      case 'start':
        if (room.quick || room.match || room.members[0] !== member || room.members.length < 2) return;
        return this.startMatch(room);
      case 'choose': return void room.match?.choose(member.id, m.c);
      case 'buy': return void room.match?.buy(member.id, m.item);
      case 'rematch': {
        if (room.match?.phase !== 'over') return;
        member.again = true;
        const humans = room.members.filter((x) => !x.bot);
        if (room.members.length >= 2 && humans.every((x) => x.again)) this.startMatch(room);
        else this.sendState(room);
        return;
      }
      case 'leave': return this.removeMember(member);
    }
  }

  disconnect(conn) {
    const m = conn.member;
    if (!m) return;
    conn.member = null; m.conn = null;
    if (!m.room.match || m.room.match.phase === 'over') return this.removeMember(m);
    // O'yin o'rtasida uzilsa — qaytib kelishi uchun vaqt beramiz.
    m.timer = setTimeout(() => this.removeMember(m), this.grace);
    this.sendState(m.room);
  }

  createRoom(quick) {
    let code;
    do code = Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join(''); while (this.rooms.has(code));
    const room = { code, quick, members: [], match: null };
    this.rooms.set(code, room);
    return room;
  }
  freeChar(room, want) {
    const used = new Set(room.members.map((m) => m.char));
    if (CHARACTER_IDS.includes(want) && !used.has(want)) return want;
    return CHARACTER_IDS.find((c) => !used.has(c));
  }
  addMember(room, { conn = null, name, char, bot = false }) {
    char = this.freeChar(room, char);
    const m = { id: randomUUID().slice(0, 8), token: bot ? null : randomBytes(18).toString('base64url'), name: bot ? BOT_NAMES[char] : name, char, bot, conn, room, again: false };
    room.members.push(m);
    if (!bot) { conn.member = m; this.tokens.set(m.token, m); conn.send({ t: 'welcome', id: m.id, token: m.token }); }
    return m;
  }
  removeMember(m) {
    const { room } = m;
    clearTimeout(m.timer);
    this.tokens.delete(m.token);
    if (m.conn) { m.conn.member = null; m.conn = null; }
    room.members = room.members.filter((x) => x !== m);
    if (!room.members.some((x) => !x.bot)) {
      room.match?.stop();
      clearTimeout(room.timer);
      this.rooms.delete(room.code);
      return;
    }
    // Xona egasi doim odam bo'lsin.
    room.members.sort((a, b) => a.bot - b.bot);
    if (room.match) {
      room.match.leave(m.id);
      const humans = room.members.filter((x) => !x.bot);
      if (room.match.phase === 'over' && room.members.length >= 2 && humans.every((x) => x.again)) this.startMatch(room);
    } else this.sendLobby(room);
  }

  startMatch(room) {
    room.match?.stop();
    room.members.forEach((m) => { m.again = false; });
    const schedule = (ms, fn) => { const t = setTimeout(fn, ms); return () => clearTimeout(t); };
    const match = room.match = new Match({
      players: room.members, schedule, times: this.times, rng: secureRng,
      onChange: () => { if (room.match !== match) return; this.sendState(room); driveBots(match, schedule, secureRng); },
    });
    match.start();
  }

  sendLobby(room) {
    const players = room.members.map(({ id, name, char, bot }) => ({ id, name, char, bot }));
    for (const m of room.members) m.conn?.send({ t: 'lobby', code: room.code, quick: room.quick, host: room.members[0].id, players });
  }
  sendState(room) {
    const present = room.members.map((m) => m.id);
    const offline = room.members.filter((m) => !m.bot && !m.conn).map((m) => m.id);
    const again = room.members.filter((m) => m.again).map((m) => m.id);
    for (const m of room.members) m.conn?.send({ t: 'state', view: { ...room.match.viewFor(m.id), present, offline, again } });
  }
}
