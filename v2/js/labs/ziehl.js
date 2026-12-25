// 10-ish: kislotaga chidamli bakteriyalarni Sil-Nilsen (Ziehl–Neelsen) usulida aniqlash
import { S } from '../core.js';
import { ziehlColors, explainZiehl, scoreZiehl } from '../sim.js';
import { ST, dye, wash, washBlot, hold, g, makeStain } from './stain.js';

export default makeStain({
  id: 'ziehl', no: '10-ish', title: `Sil-Nilsen usulida kislotaga chidamli bakteriyalar`, short: `10 · Sil-Nilsen`,
  task: `Balg'amdan surtma tayyorlab, karbolli fuksin bilan isitib bo'yang va kislota bilan farqlang: sil tayoqchasi qizil, qolgan flora ko'k bo'ladi.`,
  bench: { bottles: ['cfuk', 'h2so4', 'mbl'], pinset: [.215, -.075], slideText: ['Sil-Nilsen', '10-ish'] },
  TUBES: [
    { label: `Balg'am (sil)`, sp: ['mt', 'nf'], growth: 0xd8d2c0 },
    { label: `Nazorat (flora)`, sp: ['nf'], growth: 0xe4ded0 },
  ],
  material: `material`, smearOn: null, smearLabel: `Balg'amni oynachaga surtish`, smearHint: `Oynachaga teging — material surtiladi`, steam: true,
  steps: [
    ST.lamp, ST.degrease, ST.loop1,
    [`«Balg'am (sil)» probirkani oling, og'zini alangadan o'tkazing`, () => S.f.tubeFlameOpen, 'tubeOpen'],
    [`Qovuzloqni sovutib, material oling`, () => S.f.cultureTaken, 'culture'],
    ST.tubeBack,
    [`Materialni oynachaga surting`, () => S.f.smear, 'smear'],
    ST.loop2, ST.dry, ST.fix, ST.bridge,
    [`Surtma yuzasiga filtr qog'oz qo'ying`, () => S.slide?.paperUsed, 'zpaper'],
    [`Qog'oz ustiga karbolli fuksin tomizing`, () => S.slide?.reagent === 'cfuk' || S.slide?.hist.some(h => h.r === 'cfuk'), 'cfuk'],
    [`Oynachani qo'lga olib, alangada par hosil bo'lguncha 3 marta ushlang`, () => (S.slide?.steam || 0) >= 3, 'steam'],
    [`Preparat sovugandan keyin qog'ozni pinset bilan oling`, () => S.slide?.paperRemoved, 'zpaperOff'],
    dye('h2so4', `Yuvmasdan 5% H₂SO₄ tomizing — 30 soniya`), wash('h2so4'),
    dye('mbl', `Metilen ko'ki bilan qayta bo'yang — 1 daqiqa`), washBlot('mbl'),
    ST.stageOil, ST.view, ST.off,
  ],
  guide(key, { R, sl }) {
    if (key === 'zpaper') return hold('paper', g(`Oynachaga teging — qog'oz surtma ustiga qo'yiladi`, 'slide'));
    if (key === 'steam') return R === 'slide' ? g(`Spirtovka alangasiga teging — par hosil bo'lguncha ushlanadi (${sl?.steam || 0}/3)`, 'lamp') : hold('slide', null);
    if (key === 'zpaperOff') { if (R !== 'pinset' && sl?.where !== 'bridge') return hold('slide', g(`Oynachani lotokdagi ko'prikchaga qo'ying`, 'tray')); if (S.slideHot) return g(`Preparat sovishini kuting (20× bilan tezlashtiring)`, null); return hold('pinset', g(`Oynachaga teging — qog'oz olinadi`, 'slide')); }
  },
  waitSteps: ['dry', 'zpaperOff'],
  colors: (hist, dist, sl) => ziehlColors(sl, dist),
  sampleExtra: (sl, cols) => { const k = Math.min(1, cols.bg || 0); const m = (a, b) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; return { bg: [m([.95, .92, .85], [.60, .72, .90]), m([1, .97, .92], [.72, .82, .96])] }; },
  quiz: [
    ['mt', `Ko'k fonda ingichka, biroz egilgan qizil tayoqchalar`, `sil qo'zg'atuvchisi`],
    ['nf', `Ko'k rangga bo'yalgan kokklar — normal flora`, ``],
    ['ec', `Qizil gram manfiy yirik tayoqchalar`, ``],
    ['bs', `Yirik sporali tayoqchalar (zanjir)`, ``],
  ],
  names: { mt: `Mycobacterium tuberculosis (kislotaga chidamli qizil tayoqchalar)`, nf: `Normal flora (ko'k kokklar)` },
  score: () => scoreZiehl(S), explain: explainZiehl,
});
