// 3-ish: kapsulani Burri–Gins usulida bo'yash (TTA qo'llanmasi, 2019)
import { S } from '../core.js';
import { speciesColors, explainBurri, scoreRun } from '../sim.js';
import { ST, dye, wash, hold, g, makeStain, hasAfter } from './stain.js';

export default makeStain({
  id: 'burri', no: '3-ish', title: `Kapsulani Burri–Gins usulida bo'yash`, short: `3 · Burri–Gins`,
  task: `Kapsulali bakteriyalardan tush bilan yupqa surtma tayyorlab, fuksin bilan bo'yang: qora fonda rangsiz kapsula ko'rinadi.`,
  bench: { bottles: ['ink', 'fuk'], spreader: true, slideText: ['Burri', '3-ish'] },
  TUBES: [
    { label: 'K. pneumoniae', sp: ['kp'], growth: 0xeeeadc },
    { label: 'E. coli', sp: ['ec'], growth: 0xd8d0b8 },
    { label: 'Aralash', sp: ['kp', 'ec'], growth: 0xe6dfc8 },
  ],
  mixNote: `unda kapsulali va kapsulasiz bakteriyalar bor`, smearOn: 'ink', smearLabel: `Kulturani tush tomchisiga aralashtirish`, smearHint: `Oynachadagi tush tomchisiga teging — kultura aralashtiriladi`,
  targets: { fuk: { name: `Fuksin (suvli eritma)`, color: 0xb0123f, op: .9, target: [150, 210], show: `3 daqiqa` } },
  steps: [
    ST.lamp, ST.degrease,
    [`Oynacha chetiga 1 tomchi tush tomizing`, () => S.slide?.ink, 'ink'],
    ST.loop1, ST.tubeOpen, ST.culture, ST.tubeBack,
    [`Kulturani tush tomchisiga yaxshilab aralashtiring`, () => S.f.smear, 'smear'],
    ST.loop2,
    [`Silliq oyna bilan yupqa surtma qiling (qon surtmasidek)`, () => S.slide?.spread, 'spread'],
    [`Surtmani xona haroratida quriting`, () => S.slide?.smear && S.slide.wet <= 0, 'dry'],
    ST.fix, ST.bridge,
    dye('fuk', `Suvli fuksin tomizing — 3 daqiqa`), wash('fuk', `Suv bilan yuving`),
    [`Xona haroratida quriting`, () => hasAfter('water', 'fuk') && !S.slide?.liquid, 'airDry'],
    ST.stageOil, ST.view, ST.off,
  ],
  guide(key, { R, sl }) {
    if (key === 'ink') return hold('b_ink', g(`Oynacha chetiga teging — tush tomchisi tushadi`, 'slide'));
    if (key === 'spread') return hold('spreader', g(`Oynachaga teging — tomchi yupqa yoyiladi (tez bajaring, qurib qolmasin)`, 'slide'));
    if (key === 'airDry') return R ? hold(null, null) : g(`20× tugmasiga teging va suv qurishini kuting`, null);
  },
  waitSteps: ['dry', 'airDry'],
  // Tush qora fon beradi, kapsula rangsiz halqa bo'lib ko'rinadi
  sampleExtra: sl => sl.inkMixed ? { ink: true, inkThick: !sl.spread } : null,
  quiz: [
    ['kp', `Qora fonda rangsiz kapsula bilan o'ralgan qizil tayoqchalar`, `Klebsiella pneumoniae`],
    ['ec', `Kapsulasiz qizil tayoqchalar`, `ichak tayoqchasi`],
    ['sa', `Kapsulasiz kokklar to'plami`, ``],
    ['bs', `Yirik sporali tayoqchalar (zanjir)`, ``],
  ],
  names: { kp: `Klebsiella pneumoniae (kapsulali tayoqchalar)`, ec: `Escherichia coli (kapsulasiz tayoqchalar)` },
  colors: (hist, dist) => speciesColors(hist, dist),
  score: () => scoreRun(S), explain: explainBurri,
});
