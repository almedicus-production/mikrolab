// Surtma va bo'yash ishlarining umumiy asosi (1–2, 3, 4, 10, 19-ishlar): bosqichlar, yo'l-yo'riq, mikroskop namunasi.
import { S, name } from '../core.js';
import { items } from '../props.js';
import { REAGENTS, speciesColors, scoreRun } from '../sim.js';

export const has = r => !!S.slide && (S.slide.hist.some(h => h.r === r) || S.slide.reagent === r);
export const hasAfter = (a, b) => { const h = S.slide?.hist || [], ib = h.findIndex(x => x.r === b); return ib >= 0 && h.slice(ib + 1).some(x => x.r === a); };
// Yo'l-yo'riq yordamchilari barcha ishlar uchun: [matn, id]; id bo'lmasa — kutish kerak
export const g = (t, id) => [t, id];
export function hold(want, then) {
  const R = S.right; if (R === want) return then; if (R === 'loop' && S.loop.dirty) return g(`Avval qovuzloqni alangada cho'g'lantiring`, 'lamp');
  if (R) return g(`Avval qo'ldagi narsani qo'ying: stolning bo'sh joyiga teging`, R); return want ? g(`«${name(want)}» — teging, qo'lga olasiz`, want) : typeof then === 'function' ? then() : then;
}
export const flameTxt = `Spirtovka alangasiga teging — probirka og'zi kuydiriladi`;
const mixTube = () => 'tube' + Math.max(0, S.tubes.findIndex(t => t.sp.length > 1));

// Bosqich bloklari: [matn, bajarildimi, kalit]
export const ST = {
  lamp: [`Spirtovkani yoqing`, () => S.f.lit, 'lamp'],
  degrease: [`Buyum oynachasini olib, alangada yog'sizlantiring`, () => S.slide?.degreased, 'degrease'],
  nacl: [`Oynachaga 1 tomchi fiziologik eritma tomizing`, () => S.slide?.saline, 'nacl'],
  loop1: [`Qovuzloqni qizarguncha cho'g'lantiring`, () => S.f.loopSterile1, 'loop1'],
  tubeOpen: [`Probirkani chap qo'lga oling, og'zini alangadan o'tkazing`, () => S.f.tubeFlameOpen, 'tubeOpen'],
  culture: [`Qovuzloqni sovutib, kultura oling`, () => S.f.cultureTaken, 'culture'],
  tubeBack: [`Probirka og'zini yana alangadan o'tkazib, shtativga qo'ying`, () => S.f.tubeReturned, 'tubeBack'],
  smear: [`Kulturani tomchiga aralashtirib, 1 sm doira qilib yoying`, () => S.f.smear, 'smear'],
  loop2: [`Qovuzloqni yana cho'g'lantirib, joyiga qo'ying`, () => S.f.loopSterileAfter && S.f.loopDown, 'loop2'],
  dry: [`Surtmani havoda quriting`, () => S.slide?.smear && S.slide.wet <= 0, 'dry'],
  fix: [`Fiksatsiya: oynachani alangadan 3 marta o'tkazing`, () => S.slide?.fixed, 'fix'],
  bridge: [`Oynachani lotokdagi shisha ko'prikchaga qo'ying`, () => S.f.onBridge, 'bridge'],
  stageOil: [`Mikroskop stoliga qo'yib, immersion yog'i tomizing`, () => S.slide?.where === 'stage' && S.slide?.oil, 'stageOil'],
  view: [`100× obyektivda fokuslab ko'ring va xulosa bering`, () => S.f.answered, 'view'],
  off: [`Spirtovkani qalpoqcha bilan o'chiring`, () => S.f.capOff, 'off'],
};
export const dye = (r, text) => [text, () => has(r), r];
export const wash = (after, text = `Suv bilan yaxshilab yuving`) => [text, () => hasAfter('water', after), 'wash'];
export const washBlot = after => [`Suv bilan yuvib, filtr qog'ozda quriting`, () => hasAfter('water', after) && S.slide?.blotted, 'washBlot:' + after];

export function makeStain(o) {
  const own = o.guide;
  const lab = {
    waitSteps: ['dry'], target: r => o.targets?.[r] || REAGENTS[r], colors: speciesColors, smearOn: 'nacl', material: `kultura`,
    tubes(exam) { let l = o.TUBES.map(t => ({ ...t })); if (exam) { l.sort(() => Math.random() - .5); l = l.map((t, i) => ({ ...t, label: `№ ${i + 1}`, growth: o.TUBES[o.TUBES.length - 1].growth })); } return l.map(t => ({ ...t, flamedOpen: false, flamedClose: false, taken: false })); },
    guide(key) {
      const R = S.right, L = S.left, sl = S.slide, tg = mixTube(), lbl = S.tubes[+tg[4]]?.label;
      // lotokdagi bosqich oldidan bo'yoq me'yoriy vaqtgacha turishi kerak
      const ripe = then => { const T = sl?.reagent && lab.target(sl.reagent), t = T?.target; return t && S.time - sl.rStart < t[0] ? g(`${T.name}: ${T.show} turishi kerak — 20× bilan tezlashtiring`, null) : then; };
      const bottle = b => sl?.where !== 'bridge' ? (R === 'slide' ? g(`Oynachani lotokka qo'ying`, 'tray') : hold('slide')) : ripe(hold(b, g(`Oynachaga teging — tomiziladi`, 'slide')));
      if (L != null && !R && ['degrease', 'fix', 'bridge', 'wash', 'washBlot', 'stageOil', 'view', 'off', 'spread', 'zpaper', 'steam', 'zpaperOff', 'airDry'].includes(key.split(':')[0])) return g(`Avval chap qo'ldagi probirkani shtativga qo'ying: unga teging`, 'tube' + L);
      const x = own?.(key, { R, L, sl, ripe, bottle }); if (x) return x; if (items['b_' + key] && key !== 'nacl') return bottle('b_' + key);
      switch (key.split(':')[0]) {
        case 'lamp': return hold(null, g(`Spirtovkaga teging`, 'lamp'));
        case 'degrease': return !sl ? hold(null, g(`Oynachalar qutisiga teging`, 'slidebox')) : hold('slide', g(`Endi spirtovka alangasiga teging`, 'lamp'));
        case 'nacl': return hold('b_nacl', g(`Oynachaga teging — tomchi tushadi`, 'slide'));
        case 'loop1': return hold('loop', g(`Endi spirtovka alangasiga teging`, 'lamp'));
        case 'tubeOpen': return L == null ? (R && R !== 'loop' ? hold('loop') : g(`«${lbl}» probirkaga teging${o.mixNote ? ` — ${o.mixNote}` : ''}`, tg)) : g(flameTxt, 'lamp');
        case 'culture': return L == null ? g(`«${lbl}» probirkaga teging — chap qo'lga olinadi`, tg) : hold('loop', g(`Chap qo'ldagi probirkaga teging — qovuzloq ichiga kiradi`, 'tube' + L));
        case 'tubeBack': return L == null ? g(`Probirkani qayta oling`, tg) : S.tubes[L].flamedClose || !S.tubes[L].taken ? g(`Probirkaga teging — yopilib shtativga qaytadi`, 'tube' + L) : g(flameTxt, 'lamp');
        case 'smear': return hold('loop', S.loop.culture ? g(o.smearHint || `Oynachaga teging — kultura surtiladi`, 'slide') : g(`Qovuzloqda ${lab.material} yo'q — probirkadan qayta oling`, L == null ? tg : 'tube' + L));
        case 'loop2': return S.loop.dirty || !S.f.loopSterileAfter ? hold('loop', g(`Spirtovka alangasiga teging — qovuzloq cho'g'lantiriladi`, 'lamp')) : hold('loop', g(`Qovuzloqni joyiga qo'ying: stolning bo'sh joyiga teging`, 'loop'));
        case 'dry': return g(`Yuqoridagi 20× tugmasiga teging — surtma tezroq quriydi`, null);
        case 'fix': return hold('slide', g(`Spirtovka alangasiga teging (${sl?.passes || 0}/3)`, 'lamp'));
        case 'bridge': return hold('slide', g(`Endi po'lat lotokka teging`, 'tray'));
        case 'wash': return ripe(hold('wash', g(`Oynachaga teging — yuviladi`, 'slide')));
        case 'washBlot': return !hasAfter('water', key.split(':')[1]) ? ripe(hold('wash', g(`Oynachaga teging — yuviladi`, 'slide'))) : hold('paper', g(`Oynachaga teging — quritiladi`, 'slide'));
        case 'stageOil': return sl?.where !== 'stage' ? hold('slide', g(`Endi mikroskopga teging`, 'micro')) : hold('b_oil', g(`Oynachaga teging — yog' tomiziladi`, 'slide'));
        case 'view': return hold(null, g(`Mikroskopga teging — ko'rish oynasi ochiladi`, 'micro'));
        case 'off': return hold(null, g(`Spirtovkaga teging — o'chadi`, 'lamp'));
      }
      return g('', null);
    },
    // mikroskop uchun preparat tavsifi
    sample() {
      const sl = S.slide, on = !!sl && sl.where === 'stage', hist = on ? sl.hist.concat(sl.reagent ? [{ r: sl.reagent, dur: S.time - sl.rStart }] : []) : [], dist = on && sl.overheated, colors = lab.colors(hist, dist, sl || { hist: [] });
      return { onStage: on, seed: on ? sl.seed : 1, species: on && sl.smear ? [...sl.smear] : [], contaminated: on && sl.contam, density: on && sl.washedAway ? .12 : 1, floating: on && !!sl.smear && !sl.fixed && !sl.washedAway, clumped: on && sl.clumped, distorted: dist, colors, haze: on && sl.reagent ? REAGENTS[sl.reagent].color : null, oil: on && sl.oil, wet: on && !!sl.liquid, ...(on ? o.sampleExtra?.(sl, colors) : null) };
    },
    score: () => scoreRun(S),
  };
  const { guide: _g, ...rest } = o; Object.assign(lab, rest); return lab;
}
