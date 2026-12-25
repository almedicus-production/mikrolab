import { CHOICES, MAX_HP, START_COINS, STREAK_COINS, TIMES, WIN_COINS, compare, itemById } from './rules.js';

/**
 * Bitta o'yin (2–4 kishi) holat mashinasi. Vaqt va tarmoqdan mustaqil: `schedule(ms, fn)` bekor qilish
 * funksiyasini qaytaradi, `onChange(match)` har o'zgarishda chaqiriladi.
 *
 * intro → choose → reveal → (durang: choose) | shop → strike → choose … → over
 */
export class Match {
  constructor({ players, schedule, onChange = () => {}, rng = Math.random, times = {} }) {
    if (players.length < 2) throw new Error('kamida 2 o‘yinchi kerak');
    this.players = players.map((p, seat) => ({
      id: p.id, name: p.name, char: p.char, bot: !!p.bot, seat,
      hp: MAX_HP, coins: START_COINS, streak: 0, alive: true, left: false, duels: 0,
    }));
    this.times = { ...TIMES, ...times };
    this.schedule = schedule;
    this.onChange = onChange;
    this.rng = rng;
    this.round = 0;
    this.seq = 0;
    this.pair = [];
    this.choices = {};
    this.result = null;
    this.strike = null;
    this.winner = null;
    this.reason = null;
    this.met = {};
  }

  start() { this.pair = this.nextPair(); this.enter('intro', this.times.intro, () => this.startRound()); }
  stop() { this.cancel?.(); this.cancel = null; }

  player(id) { return this.players.find((p) => p.id === id); }
  get alive() { return this.players.filter((p) => p.alive); }

  enter(phase, ms, next) {
    this.cancel?.();
    this.phase = phase;
    this.endsAt = ms ? Date.now() + ms : 0;
    this.cancel = ms ? this.schedule(ms, next) : null;
    this.changed();
  }
  changed() { this.seq++; this.onChange(this); }

  /** Eng kam uchrashgan tirik juftlik. Ikki kishida doim o'sha juftlik. */
  nextPair() {
    const a = this.alive;
    let best = null, score = Infinity;
    for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) {
      const s = (this.met[a[i].id + '|' + a[j].id] ?? 0) * 100 + a[i].duels + a[j].duels;
      if (s < score) { score = s; best = [a[i].id, a[j].id]; }
    }
    return best;
  }

  startRound(samePair = false) {
    const alive = this.alive;
    if (alive.length < 2) return this.finish(alive[0]?.id ?? null, this.players.some((p) => p.left) && !this.strike?.ko ? 'left' : 'ko');
    if (!samePair || !this.pair.every((id) => this.player(id).alive)) this.pair = this.nextPair();
    if (!samePair) this.round++;
    this.choices = {};
    this.result = null;
    this.strike = null;
    this.enter('choose', this.times.choose, () => this.autoChoose());
  }

  /** @returns {boolean} qabul qilindimi */
  choose(id, c) {
    if (this.phase !== 'choose' || !this.pair.includes(id) || !CHOICES.includes(c) || Object.hasOwn(this.choices, id)) return false;
    this.choices[id] = c;
    if (this.pair.every((p) => this.choices[p])) this.reveal();
    else this.changed();
    return true;
  }
  autoChoose() {
    for (const id of this.pair) this.choices[id] ??= CHOICES[Math.floor(this.rng() * 3)];
    this.reveal();
  }

  reveal() {
    const [a, b] = this.pair, cmp = compare(this.choices[a], this.choices[b]);
    this.result = { choices: { ...this.choices }, winner: null, loser: null, gain: 0 };
    if (cmp) {
      const w = this.player(cmp > 0 ? a : b), l = this.player(cmp > 0 ? b : a);
      w.streak++; l.streak = 0;
      const gain = WIN_COINS + (w.streak > 1 ? STREAK_COINS : 0);
      w.coins += gain;
      Object.assign(this.result, { winner: w.id, loser: l.id, gain });
      w.duels++; l.duels++;
      this.met[a + '|' + b] = (this.met[a + '|' + b] ?? 0) + 1;
    }
    this.enter('reveal', this.times.reveal, () => {
      if (!this.pair.every((id) => this.player(id).alive)) return this.startRound();
      if (!cmp) return this.startRound(true);
      this.enter('shop', this.times.shop, () => this.buy(this.result.winner, 'chertish'));
    });
  }

  buy(id, itemId) {
    const item = itemById(itemId);
    if (this.phase !== 'shop' || id !== this.result.winner || !item) return false;
    const w = this.player(id), l = this.player(this.result.loser);
    if (w.coins < item.price) return false;
    w.coins -= item.price;
    const before = l.hp;
    l.hp = Math.max(0, l.hp - item.dmg);
    if (!l.hp) l.alive = false;
    this.strike = { item: item.id, by: w.id, to: l.id, dmg: before - l.hp, hpBefore: before, ko: !l.hp };
    this.enter('strike', item.ms + (l.hp ? 0 : this.times.koExtra), () => this.startRound());
    return true;
  }

  /** O'yinchi butunlay chiqib ketdi. */
  leave(id) {
    const p = this.player(id);
    if (!p || p.left) return;
    p.left = true;
    p.alive = false;
    if (this.phase === 'over') return this.changed();
    // Hal qiluvchi zarba ijro etilayotgan bo'lsa yoki juftlik ochilayotgan bo'lsa — sahna o'zi tugaydi.
    const busy = this.phase === 'reveal' || this.phase === 'strike';
    if (this.alive.length < 2 && !this.strike?.ko) return this.finish(this.alive[0]?.id ?? null, 'left');
    if (!busy && this.pair.includes(id)) return this.startRound();
    this.changed();
  }

  finish(winner, reason) {
    this.winner = winner;
    this.reason = reason;
    this.enter('over', 0);
  }

  /** Muayyan o'yinchi ko'ra oladigan holat. Raqib tanlovi ikkalasi tanlamaguncha hech qachon yuborilmaydi. */
  viewFor(id) {
    return {
      seq: this.seq, phase: this.phase, round: this.round, pair: this.pair,
      msLeft: this.endsAt ? Math.max(0, this.endsAt - Date.now()) : 0,
      players: this.players.map((p) => ({
        id: p.id, name: p.name, char: p.char, bot: p.bot, seat: p.seat, hp: p.hp, coins: p.coins,
        streak: p.streak, alive: p.alive, left: p.left,
        ready: this.phase === 'choose' && Object.hasOwn(this.choices, p.id),
      })),
      myChoice: this.choices[id] ?? null,
      result: this.result, strike: this.strike, winner: this.winner, reason: this.reason,
    };
  }
}
