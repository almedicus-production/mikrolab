// 8-ish: antibiotiklarga sezgirlikni disk-diffuziya (Hexa disk) usulida aniqlash
import { S } from '../core.js';
import { scoreAbx } from '../plate.js';
import { ST, hold, g, makeStain } from './stain.js';

const P = () => S.plate;
export default makeStain({
  id: 'abx', no: '8-ish', title: `Antibiotiklarga sezgirlik (disk-diffuziya)`, short: `8 · Antibiotiklar`,
  task: `S. aureus kulturasini gazon qilib eking, Hexa diskni qo'ying va inkubatsiyadan keyin to'siq zonalarini o'lchab sezgirlikni aniqlang.`,
  bench: { slideText: ['Antibiotik', '8-ish'], bottles: [], plate: true, pinset: [.215, -.075], discs: 'hexa', hide: ['slidebox', 'wash', 'paper', 'tray', 'micro', 'b_oil'] },
  TUBES: [
    { label: 'S. aureus', sp: ['sa'], growth: 0xe8b23c },
    { label: 'E. coli', sp: ['ec'], growth: 0xdcd5bd },
    { label: 'P. aeruginosa', sp: ['pa'], growth: 0xc3d08a },
  ],
  plateMode: 'lawn', plateView: 'abx',
  steps: [
    ST.lamp, ST.loop1,
    [`«S. aureus» probirkani oling, og'zini alangadan o'tkazing`, () => S.f.tubeFlameOpen, 'tubeOpen'],
    [`Qovuzloqni sovutib, kultura oling`, () => S.f.cultureTaken, 'culture'],
    ST.tubeBack,
    [`Kulturani kosachaga gazon usulida eking`, () => P().lawn, 'lawn'],
    [`Kosacha qopqog'ini yoping`, () => P().lawn && (P().lid === 'closed' || P().disks), 'close'],
    ST.loop2,
    [`Kosachani 10 daqiqa qoldiring (vaqtni tezlashtiring)`, () => P().lawn && (S.time - P().lawnT >= 600 || P().disks), 'wait10'],
    [`Pinsetni alangada zararsizlantiring`, () => S.pinset.sterile || S.pinset.disk || P().disks, 'pinsetFlame'],
    [`Pinset bilan Hexa diskni olib, agar yuzasiga qo'ying`, () => P().disks, 'hexa'],
    [`Kosacha qopqog'ini yoping`, () => P().disks && P().lid === 'closed', 'close'],
    [`Kosachani to'ntarib termostatga qo'ying`, () => P().where === 'thermo' || P().incubH > 0, 'toInc'],
    [`37 °C da 18–24 soat inkubatsiya qiling`, () => P().incubH > 0, 'incubate'],
    [`Kosachani termostatdan oling`, () => P().incubH > 0 && P().where === 'bench', 'takeOut'],
    [`Zonalarni lineyka bilan o'lchab, sezgirlikni aniqlang`, () => S.f.abxAnswered, 'measure'],
    ST.off,
  ],
  guide(key, { R }) {
    const p = P();
    switch (key) {
      case 'lawn': return hold('loop', S.loop.culture ? g(`Kosachaga teging — qopqoq ochilib, gazon ekiladi`, 'plate') : g(`Qovuzloqda kultura yo'q — probirkadan oling`, 'tube0'));
      case 'close': return R && R !== 'loop' && R !== 'pinset' ? hold(null, null) : g(`Kosachaga teging — qopqoq yopiladi`, 'plate');
      case 'wait10': return g(`20× tugmasiga teging — agar yuzasi qurishi uchun 10 daqiqa kerak (shu orada pinsetni sterillashingiz mumkin)`, null);
      case 'pinsetFlame': return hold('pinset', g(`Spirtovka alangasiga teging — pinset zararsizlantiriladi`, 'lamp'));
      case 'hexa': return hold('pinset', S.pinset.disk ? g(`Kosachaga teging — disk agarga qo'yiladi`, 'plate') : S.pinset.temp > 150 ? g(`Pinset sovishini kuting`, null) : g(`Hexa disk qutichasiga teging`, 'abxbox'));
      case 'toInc': return S.right === 'plate' ? g(`Termostatga teging — kosacha to'ntarib qo'yiladi`, 'incub') : S.right ? g(`Avval qo'ldagi narsani qo'ying`, S.right) : p.lid === 'open' ? g(`Avval kosacha qopqog'ini yoping`, 'plate') : g(`Kosachaga teging — qo'lga olasiz`, 'plate');
      case 'incubate': return hold(null, g(`Termostatga teging va 18–24 soatni tanlang`, 'incub'));
      case 'takeOut': return hold(null, g(`Termostatga teging — kosacha olinadi`, 'incub'));
      case 'measure': return hold(null, g(`Kosachaga teging — lineyka bilan zonalarni o'lchang`, 'plate'));
    }
  },
  waitSteps: ['wait10', 'hexa'],
  quiz: [], names: {}, score: () => scoreAbx(S),
});
