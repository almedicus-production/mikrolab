import { CHOICES, ITEMS } from './rules.js';

export const BOT_NAMES = { jasur: 'Jasur', dilnoza: 'Dilnoza', karim: 'Karim aka', madina: 'Madina', sardor: 'Sardor', zulfiya: 'Zulfiya opa' };

export function botItem(coins, rng = Math.random) {
  const can = ITEMS.filter((i) => i.price <= coins).sort((a, b) => b.price - a.price);
  // Ko'pincha eng zo'rini oladi, ba'zan arzonrog'ini tanlab tiyin yig'adi.
  return (rng() < 0.6 ? can[0] : can[Math.floor(rng() * can.length)]).id;
}

/** match.onChange dan keyin chaqiriladi: navbati kelgan botlar uchun harakatni rejalashtiradi. */
export function driveBots(match, schedule, rng = Math.random) {
  const seq = match.seq;
  if (match.phase === 'choose') {
    for (const id of match.pair) {
      if (!match.player(id).bot || match.choices[id] || match.botBusy?.[id] === match.endsAt) continue;
      (match.botBusy ??= {})[id] = match.endsAt;
      schedule(700 + rng() * 1600, () => match.choose(id, CHOICES[Math.floor(rng() * 3)]));
    }
  } else if (match.phase === 'shop' && match.player(match.result.winner).bot) {
    const w = match.player(match.result.winner);
    schedule(1300 + rng() * 1200, () => { if (match.seq >= seq) match.buy(w.id, botItem(w.coins, rng)); });
  }
}
