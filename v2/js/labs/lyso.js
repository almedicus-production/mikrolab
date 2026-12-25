// 11-ish: so'lakda lizotsim faolligini qog'ozli disk usulida aniqlash
import { S } from '../core.js';
import { scoreLyso } from '../plate.js';
import { ST, hold, g, makeStain } from './stain.js';

const P = () => S.plate;
export default makeStain({
  id: 'lyso', no: '11-ish', title: `So'lakda lizotsim faolligini aniqlash`, short: `11 · Lizotsim`,
  task: `M. lysodeikticus gazonini eking, so'lak shimdirilgan diskni qo'ying va o'sishdan to'xtagan zonani o'lchab lizotsim miqdorini aniqlang.`,
  bench: { slideText: ['Lizotsim', '11-ish'], bottles: [], plate: true, pinset: [.215, -.075], discs: 'paper', hide: ['slidebox', 'wash', 'paper', 'tray', 'micro', 'b_oil'] },
  TUBES: [{ label: 'M. lysodeikticus', sp: ['ml'], growth: 0xe6d460 }],
  plateMode: 'lawn', plateView: 'lyso',
  steps: [
    ST.lamp, ST.loop1,
    [`Probirkani oling, og'zini alangadan o'tkazing`, () => S.f.tubeFlameOpen, 'tubeOpen'],
    [`Qovuzloqni sovutib, kultura oling`, () => S.f.cultureTaken, 'culture'],
    ST.tubeBack,
    [`M. lysodeikticus gazonini kosachaga eking`, () => P().lawn, 'lawn'],
    [`Kosacha qopqog'ini yoping`, () => P().lawn && (P().lid === 'closed' || P().lysoDisk), 'close'],
    ST.loop2,
    [`Kosachani 10 daqiqa xona sharoitida qoldiring`, () => P().lawn && (S.time - P().lawnT >= 600 || P().lysoDisk), 'wait10'],
    [`Pinsetni alangada zararsizlantiring`, () => S.pinset.sterile || S.pinset.disk || P().lysoDisk, 'pinsetFlame'],
    [`Steril qog'oz diskni pinset bilan oling`, () => S.pinset.disk || P().lysoDisk, 'takeDisc'],
    [`Diskka so'lak shimdiring`, () => S.pinset.wet || P().lysoDisk, 'soak'],
    [`Diskni gazon yuzasiga qo'ying`, () => P().lysoDisk, 'placeDisc'],
    [`Kosacha qopqog'ini yoping`, () => P().lysoDisk && P().lid === 'closed', 'close'],
    [`Kosachani to'ntarib termostatga qo'ying`, () => P().where === 'thermo' || P().incubH > 0, 'toInc'],
    [`37 °C da 24 soat inkubatsiya qiling`, () => P().incubH > 0, 'incubate'],
    [`Kosachani termostatdan oling`, () => P().incubH > 0 && P().where === 'bench', 'takeOut'],
    [`Zonani lineyka bilan o'lchab, lizotsim faolligini aniqlang`, () => S.f.lysoAnswered, 'measureL'],
    ST.off,
  ],
  guide(key, { R }) {
    const p = P();
    switch (key) {
      case 'lawn': return hold('loop', S.loop.culture ? g(`Kosachaga teging — qopqoq ochilib, gazon ekiladi`, 'plate') : g(`Qovuzloqda kultura yo'q — probirkadan oling`, 'tube0'));
      case 'close': return R && R !== 'loop' && R !== 'pinset' ? hold(null, null) : g(`Kosachaga teging — qopqoq yopiladi`, 'plate');
      case 'wait10': return g(`20× tugmasiga teging — agar yuzasi qurishi uchun 10 daqiqa kerak (shu orada pinsetni sterillashingiz mumkin)`, null);
      case 'pinsetFlame': return hold('pinset', g(`Spirtovka alangasiga teging — pinset zararsizlantiriladi`, 'lamp'));
      case 'takeDisc': return hold('pinset', S.pinset.temp > 150 ? g(`Pinset sovishini kuting`, null) : g(`Steril disklar qutichasiga teging`, 'discbox'));
      case 'soak': return hold('pinset', g(`«So'lak namunasi» probirkasiga teging — disk namlanadi`, 'saliva'));
      case 'placeDisc': return hold('pinset', g(`Kosachaga teging — disk gazon ustiga qo'yiladi`, 'plate'));
      case 'toInc': return S.right === 'plate' ? g(`Termostatga teging — kosacha to'ntarib qo'yiladi`, 'incub') : S.right ? g(`Avval qo'ldagi narsani qo'ying`, S.right) : p.lid === 'open' ? g(`Avval kosacha qopqog'ini yoping`, 'plate') : g(`Kosachaga teging — qo'lga olasiz`, 'plate');
      case 'incubate': return hold(null, g(`Termostatga teging va 24 soatni tanlang`, 'incub'));
      case 'takeOut': return hold(null, g(`Termostatga teging — kosacha olinadi`, 'incub'));
      case 'measureL': return hold(null, g(`Kosachaga teging — lineyka bilan zonani o'lchang`, 'plate'));
    }
  },
  waitSteps: ['wait10', 'takeDisc'],
  quiz: [], names: {}, score: () => scoreLyso(S),
});
