// O'yin qoidalari — server ham, brauzer ham aynan shu fayldan foydalanadi.

/**
 * JIHOZLAR JADVALI. Yangi jihoz qo'shish uchun shu yerga bitta qator yozing:
 *   id     — ichki nom (o'zgarmasin)
 *   name   — ekrandagi nomi
 *   price  — narxi, tiyinda
 *   dmg    — raqib sog'lig'idan qancha oladi (jami 100)
 *   move   — urish harakati: 'flick' | 'overhead' | 'side' | 'saw' | 'smash'
 *   sound  — src/client/sound.js dagi tovush nomi
 *   hits   — necha marta urishi (ixtiyoriy)
 *   ms     — sahnaning umumiy davomiyligi
 * 3D ko'rinishi src/client/props.js da, xuddi shu id bilan. U yerda bo'lmasa oddiy tayoq chiqadi.
 */
export const ITEMS = [
  { id: 'chertish', name: 'Chertish', price: 0, dmg: 6, move: 'flick', sound: 'flick', ms: 4600, note: 'Tekin. Peshonaga bitta' },
  { id: 'gazeta', name: 'Gazeta', price: 1, dmg: 10, move: 'side', sound: 'paper', hits: 2, ms: 5200, note: 'O‘ralgan, ikki marta' },
  { id: 'tovuq', name: 'Rezina tovuq', price: 2, dmg: 14, move: 'side', sound: 'squeak', hits: 3, ms: 5700, note: 'Chiyillaydi' },
  { id: 'tova', name: 'Tova', price: 3, dmg: 19, move: 'side', sound: 'clang', ms: 5000, note: 'Jaranglaydi' },
  { id: 'bolga', name: 'Bolg‘a', price: 4, dmg: 24, move: 'overhead', sound: 'thud', ms: 5000, note: 'G‘urra kafolat' },
  { id: 'bolta', name: 'Bolta', price: 5, dmg: 30, move: 'overhead', sound: 'chop', ms: 5200, note: 'Boshni yoradi' },
  { id: 'arra', name: 'Arra', price: 6, dmg: 36, move: 'saw', sound: 'saw', ms: 6400, note: 'Qirt-qirt-qirt' },
  { id: 'tarvuz', name: 'Tarvuz', price: 8, dmg: 48, move: 'smash', sound: 'splat', ms: 5600, note: 'Butunlay boshga' },
];
export const itemById = (id) => ITEMS.find((i) => i.id === id) ?? null;

export const CHOICES = ['tosh', 'qaychi', 'qogoz'];
export const CHOICE_NAMES = { tosh: 'Tosh', qaychi: 'Qaychi', qogoz: 'Qog‘oz' };
const BEATS = { tosh: 'qaychi', qaychi: 'qogoz', qogoz: 'tosh' };

/** 1 — a yutdi, -1 — b yutdi, 0 — durang */
export const compare = (a, b) => (a === b ? 0 : BEATS[a] === b ? 1 : -1);

export const MAX_HP = 100;
export const START_COINS = 2;
export const WIN_COINS = 3;
/** Ketma-ket ikkinchi va undan keyingi g'alabalar uchun qo'shimcha */
export const STREAK_COINS = 1;
export const MAX_PLAYERS = 4;

export const TIMES = { intro: 1800, choose: 15000, reveal: 4300, shop: 20000, koExtra: 1800 };

export const CHARACTER_IDS = ['jasur', 'dilnoza', 'karim', 'madina', 'sardor', 'zulfiya'];

/** Boshdagi izlar darajasi (0..5) — faqat sog'liqdan kelib chiqadi, shuning uchun qayta ulanganda ham bir xil. */
export const damageLevel = (hp) => (hp <= 0 ? 5 : hp <= 25 ? 4 : hp <= 50 ? 3 : hp <= 75 ? 2 : hp < MAX_HP ? 1 : 0);

export function cleanName(raw, fallback = 'Mehmon') {
  const s = String(raw ?? '').normalize('NFC').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim();
  return [...s].slice(0, 14).join('').trim() || fallback;
}
