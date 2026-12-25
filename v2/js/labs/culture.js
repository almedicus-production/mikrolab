// 5–6-ish: shtrix usulida ekish, koloniyalarni o'rganish va toza kultura ajratish
import { S, name } from '../core.js';
import { isoCount, scoreCulture, COLONY } from '../plate.js';
import { ST, hold, g, makeStain } from './stain.js';

const P = () => S.plate;
export default makeStain({
  id: 'culture', no: '5–6-ish', title: `Shtrix usulida ekish, koloniyalar va toza kultura`, short: `5–6 · Ekish`,
  task: `Aralash kulturani Petri kosachasiga 3 sektor shtrix bilan eking, inkubatsiyadan keyin koloniyalarni o'rganing va alohida koloniyadan toza kultura ajrating.`,
  bench: { slideText: ['Ekish', '5-ish'], bottles: [], plate: true, slant: true, hide: ['slidebox', 'wash', 'paper', 'tray', 'micro', 'b_oil'] },
  TUBES: [
    { label: 'S. aureus', sp: ['sa'], growth: 0xe8b23c },
    { label: 'E. coli', sp: ['ec'], growth: 0xdcd5bd },
    { label: 'Aralash', sp: ['sa', 'ec'], growth: 0xe3c983 },
  ],
  mixNote: `unda ikki xil bakteriya bor`, plateMode: 'colony', plateView: 'study',
  steps: [
    ST.lamp, ST.loop1, ST.tubeOpen, ST.culture, ST.tubeBack,
    [`Kosachani alanga yonida qiya ochib, 3 sektorga shtrix qiling (sektorlar orasida qovuzloqni cho'g'lantiring)`, () => P().streaks.length >= 3, 'streak'],
    [`Kosacha qopqog'ini yoping`, () => P().streaks.length >= 3 && P().lid === 'closed', 'close'],
    ST.loop2,
    [`Kosachani to'ntarib termostatga qo'ying`, () => P().where === 'thermo' || P().incubH > 0, 'toInc'],
    [`37 °C da 18–24 soat inkubatsiya qiling`, () => P().incubH > 0, 'incubate'],
    [`Kosachani termostatdan oling`, () => P().incubH > 0 && P().where === 'bench', 'takeOut'],
    [`Koloniyalarni lupa bilan o'rganib, xulosa yozing`, () => S.f.plateAnswered, 'study'],
    [`Qovuzloqni cho'g'lantirib, alohida yotgan koloniyadan oling`, () => S.f.colonyPicked, 'pick'],
    [`Qiyshiq agarga shtrix qilib eking (toza kultura)`, () => S.f.slant, 'slant'],
    [`Qovuzloqni cho'g'lantirib, joyiga qo'ying`, () => S.f.slant && !S.loop.dirty && S.right !== 'loop', 'loopEnd'],
    ST.off,
  ],
  guide(key, { R }) {
    const p = P();
    switch (key) {
      case 'streak': {
        if (R !== 'loop') return hold('loop', null);
        if (!p.streaks.length) return g(`Kosachaga teging — qopqoq ochilib, 1-sektorga zich shtrix qilinadi`, 'plate');
        if (!p.flamedSince) return g(`Qovuzloqni alangada cho'g'lantiring (sektorlar orasida)`, 'lamp');
        if (S.loop.temp > 150) return g(`Qovuzloq sovishini kuting (2–3 soniya)`, null);
        return g(`Kosachaga teging — ${p.streaks.length + 1}-sektorga shtrix (oldingi sektordan boshlab)`, 'plate');
      }
      case 'close': return R && R !== 'loop' ? hold(null, null) : g(`Kosachaga teging — qopqoq yopiladi`, 'plate');
      case 'toInc': return S.right === 'plate' ? g(`Termostatga teging — kosacha to'ntarib qo'yiladi`, 'incub') : S.right ? g(`Avval qo'ldagi narsani qo'ying`, S.right) : p.lid === 'open' ? g(`Avval kosacha qopqog'ini yoping`, 'plate') : g(`Kosachaga teging — qo'lga olasiz`, 'plate');
      case 'incubate': return hold(null, g(`Termostatga teging va 18–24 soatni tanlang`, 'incub'));
      case 'takeOut': return hold(null, g(`Termostatga teging — kosacha olinadi`, 'incub'));
      case 'study': return hold(null, g(`Kosachaga teging — koloniyalarni o'rganib, xulosani saqlang`, 'plate'));
      case 'pick': return hold('loop', !S.loop.sterile ? g(`Avval qovuzloqni alangada cho'g'lantiring`, 'lamp') : S.loop.temp > 150 ? g(`Qovuzloq sovishini kuting`, null) : g(`Kosachaga teging va ALOHIDA yotgan koloniyani tanlang`, 'plate'));
      case 'slant': return hold('loop', g(`«Qiyshiq GPA» probirkasiga teging — ekiladi`, 'slant'));
      case 'loopEnd': return S.loop.dirty ? hold('loop', g(`Spirtovka alangasiga teging`, 'lamp')) : hold('loop', g(`Qovuzloqni joyiga qo'ying`, 'loop'));
    }
  },
  waitSteps: ['streak', 'pick'],
  quiz: [], names: {},
  score: () => scoreCulture(S),
});
