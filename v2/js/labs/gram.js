// 1–2-ish: surtma tayyorlash va Gram usulida bo'yash (TTA qo'llanmasi, 2019)
import { S, name } from '../core.js';
import { REAGENTS, speciesColors, scoreRun } from '../sim.js';

const TUBES = [
  { label: 'S. aureus', sp: ['sa'], growth: 0xe8b23c },
  { label: 'E. coli', sp: ['ec'], growth: 0xdcd5bd },
  { label: 'Aralash', sp: ['sa', 'ec'], growth: 0xe3c983 },
];
const has = r => !!S.slide && (S.slide.hist.some(h => h.r === r) || S.slide.reagent === r);
const hasAfter = (a, b) => { const h = S.slide?.hist || [], ib = h.findIndex(x => x.r === b); return ib >= 0 && h.slice(ib + 1).some(x => x.r === a); };
const mix = () => { const i = S.tubes.findIndex(t => t.sp.length > 1); return 'tube' + Math.max(0, i); };

export default {
  id: 'gram', no: '1–2-ish', title: `Surtma tayyorlash va Gram usulida bo'yash`, short: `1–2 · Gram`,
  tubes(exam) { let l = TUBES.map(t => ({ ...t })); if (exam) { l.sort(() => Math.random() - .5); l = l.map((t, i) => ({ ...t, label: `№ ${i + 1}`, growth: 0xe2cf98 })); } return l.map(t => ({ ...t, flamedOpen: false, flamedClose: false, taken: false })); },
  target: r => REAGENTS[r],
  // [matn, bajarildimi, kalit]
  steps: [
    [`Spirtovkani yoqing`, () => S.f.lit, 'lamp'],
    [`Buyum oynachasini olib, alangada yog'sizlantiring`, () => S.slide?.degreased, 'degrease'],
    [`Oynachaga 1 tomchi fiziologik eritma tomizing`, () => S.slide?.saline, 'nacl'],
    [`Qovuzloqni qizarguncha cho'g'lantiring`, () => S.f.loopSterile1, 'loop1'],
    [`Probirkani chap qo'lga oling, og'zini alangadan o'tkazing`, () => S.f.tubeFlameOpen, 'tubeOpen'],
    [`Qovuzloqni sovutib, kultura oling`, () => S.f.cultureTaken, 'culture'],
    [`Probirka og'zini yana alangadan o'tkazib, shtativga qo'ying`, () => S.f.tubeReturned, 'tubeBack'],
    [`Kulturani tomchiga aralashtirib, 1 sm doira qilib yoying`, () => S.f.smear, 'smear'],
    [`Qovuzloqni yana cho'g'lantirib, joyiga qo'ying`, () => S.f.loopSterileAfter && S.f.loopDown, 'loop2'],
    [`Surtmani havoda quriting`, () => S.slide?.smear && S.slide.wet <= 0, 'dry'],
    [`Fiksatsiya: oynachani alangadan 3 marta o'tkazing`, () => S.slide?.fixed, 'fix'],
    [`Oynachani lotokdagi shisha ko'prikchaga qo'ying`, () => S.f.onBridge, 'bridge'],
    [`Genstian binafsha tomizing — 2 daqiqa`, () => has('cv'), 'cv'],
    [`Yuvmasdan Lyugol tomizing — 1 daqiqa`, () => has('lug'), 'lug'],
    [`96° spirt tomizing — 30–60 soniya`, () => has('alc'), 'alc'],
    [`Suv bilan yaxshilab yuving`, () => hasAfter('water', 'alc'), 'wash'],
    [`Pfeyffer fuksini tomizing — 2–3 daqiqa`, () => has('fuk'), 'fuk'],
    [`Suv bilan yuvib, filtr qog'ozda quriting`, () => hasAfter('water', 'fuk') && S.slide?.blotted, 'washBlot'],
    [`Mikroskop stoliga qo'yib, immersion yog'i tomizing`, () => S.slide?.where === 'stage' && S.slide?.oil, 'stageOil'],
    [`100× obyektivda fokuslab ko'ring va xulosa bering`, () => S.f.answered, 'view'],
    [`Spirtovkani qalpoqcha bilan o'chiring`, () => S.f.capOff, 'off'],
  ],
  // Hozir AYNAN qaysi narsaga tegish kerak: [matn, id]. id bo'lmasa — kutish kerak.
  guide(key) {
    const R = S.right, L = S.left, sl = S.slide, g = (t, id) => [t, id];
    const hold = (want, then) => {
      if (R === want) return then; if (R === 'loop' && S.loop.dirty) return g(`Avval qovuzloqni alangada cho'g'lantiring`, 'lamp');
      if (R) return g(`Avval qo'ldagi narsani qo'ying: stolning bo'sh joyiga teging`, R); return want ? g(`«${name(want)}» — teging, qo'lga olasiz`, want) : then;
    };
    // lotokdagi bosqich oldidan bo'yoq me'yoriy vaqtgacha turishi kerak
    const ripe = then => { const t = sl?.reagent && REAGENTS[sl.reagent].target; return t && S.time - sl.rStart < t[0] ? g(`${REAGENTS[sl.reagent].name}: ${REAGENTS[sl.reagent].show} turishi kerak — 20× bilan tezlashtiring`, null) : then; };
    const bottle = b => sl?.where !== 'bridge' ? (R === 'slide' ? g(`Oynachani lotokka qo'ying`, 'tray') : hold('slide')) : ripe(hold(b, g(`Oynachaga teging — tomiziladi`, 'slide')));
    const flame = `Spirtovka alangasiga teging — probirka og'zi kuydiriladi`;
    // probirka hali chap qo'lda: bu bosqichlarda ikkala qo'l kerak
    if (L != null && !R && ['degrease', 'fix', 'bridge', 'wash', 'washBlot', 'stageOil', 'view', 'off'].includes(key)) return g(`Avval chap qo'ldagi probirkani shtativga qo'ying: unga teging`, 'tube' + L);
    switch (key) {
      case 'lamp': return hold(null, g(`Spirtovkaga teging`, 'lamp'));
      case 'degrease': return !sl ? hold(null, g(`Oynachalar qutisiga teging`, 'slidebox')) : hold('slide', g(`Endi spirtovka alangasiga teging`, 'lamp'));
      case 'nacl': return hold('b_nacl', g(`Oynachaga teging — tomchi tushadi`, 'slide'));
      case 'loop1': return hold('loop', g(`Endi spirtovka alangasiga teging`, 'lamp'));
      case 'tubeOpen': return L == null ? (R && R !== 'loop' ? hold('loop') : g(`«Aralash» probirkaga teging — unda ikki xil bakteriya bor`, mix())) : g(flame, 'lamp');
      case 'culture': return L == null ? g(`«Aralash» probirkaga teging — chap qo'lga olinadi`, mix()) : hold('loop', g(`Chap qo'ldagi probirkaga teging — qovuzloq ichiga kiradi`, 'tube' + L));
      case 'tubeBack': return L == null ? g(`Probirkani qayta oling`, mix()) : S.tubes[L].flamedClose || !S.tubes[L].taken ? g(`Probirkaga teging — yopilib shtativga qaytadi`, 'tube' + L) : g(flame, 'lamp');
      case 'smear': return hold('loop', S.loop.culture ? g(`Oynachaga teging — kultura surtiladi`, 'slide') : g(`Qovuzloqda kultura yo'q — probirkadan qayta oling`, L == null ? mix() : 'tube' + L));
      case 'loop2': return S.loop.dirty || !S.f.loopSterileAfter ? hold('loop', g(`Spirtovka alangasiga teging — qovuzloq cho'g'lantiriladi`, 'lamp')) : hold('loop', g(`Qovuzloqni joyiga qo'ying: stolning bo'sh joyiga teging`, 'loop'));
      case 'dry': return g(`Yuqoridagi 20× tugmasiga teging — surtma tezroq quriydi`, null);
      case 'fix': return hold('slide', g(`Spirtovka alangasiga teging (${sl?.passes || 0}/3)`, 'lamp'));
      case 'bridge': return hold('slide', g(`Endi po'lat lotokka teging`, 'tray'));
      case 'cv': return bottle('b_cv'); case 'lug': return bottle('b_lug'); case 'alc': return bottle('b_alc'); case 'fuk': return bottle('b_fuk');
      case 'wash': return ripe(hold('wash', g(`Oynachaga teging — yuviladi`, 'slide')));
      case 'washBlot': return !hasAfter('water', 'fuk') ? ripe(hold('wash', g(`Oynachaga teging — yuviladi`, 'slide'))) : hold('paper', g(`Oynachaga teging — quritiladi`, 'slide'));
      case 'stageOil': return sl?.where !== 'stage' ? hold('slide', g(`Endi mikroskopga teging`, 'micro')) : hold('b_oil', g(`Oynachaga teging — yog' tomiziladi`, 'slide'));
      case 'view': return hold(null, g(`Mikroskopga teging — ko'rish oynasi ochiladi`, 'micro'));
      case 'off': return hold(null, g(`Spirtovkaga teging — o'chadi`, 'lamp'));
    }
    return g('', null);
  },
  waitSteps: ['dry'],
  quiz: [
    ['sa', `Gram musbat kokklar, uzum boshiga o'xshash to'plamlar`, `stafilokokk`],
    ['ec', `Gram manfiy tayoqchalar`, `ichak tayoqchasi`],
    ['gnc', `Gram manfiy kokklar`, ``],
    ['bs', `Yirik gram musbat tayoqchalar (zanjir)`, ``],
  ],
  names: { sa: `Staphylococcus aureus (gram musbat kokklar)`, ec: `Escherichia coli (gram manfiy tayoqchalar)` },
  // mikroskop uchun preparat tavsifi
  sample() {
    const sl = S.slide, on = !!sl && sl.where === 'stage', hist = on ? sl.hist.concat(sl.reagent ? [{ r: sl.reagent, dur: S.time - sl.rStart }] : []) : [];
    return { onStage: on, seed: on ? sl.seed : 1, species: on && sl.smear ? [...sl.smear] : [], contaminated: on && sl.contam, density: on && sl.washedAway ? .12 : 1, floating: on && !!sl.smear && !sl.fixed && !sl.washedAway, clumped: on && sl.clumped, distorted: on && sl.overheated,
      colors: speciesColors(hist, on && sl.overheated), haze: on && sl.reagent ? REAGENTS[sl.reagent].color : null, oil: on && sl.oil, wet: on && !!sl.liquid };
  },
  score: () => scoreRun(S),
};
