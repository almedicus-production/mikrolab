// 19-ish: kandidamikozga shubha qilingan bemor ajralmasidan surtma, Gram usulida bo'yash
import { S } from '../core.js';
import { ST, dye, wash, washBlot, makeStain } from './stain.js';

export default makeStain({
  id: 'cand', no: '19-ish', title: `Kandidamikoz: ajralmadan surtma va Gram usulida bo'yash`, short: `19 · Kandida`,
  task: `Bemor ajralmasidan surtma tayyorlab, Gram usulida bo'yang va zamburug'ning kurtaklanuvchi hujayralari bilan psevdomitseliyni toping.`,
  bench: { bottles: ['nacl', 'cv', 'lug', 'alc', 'fuk'], slideText: ['Kandida', '19-ish'] },
  TUBES: [
    { label: `Kandida (Saburo)`, sp: ['ca'], growth: 0xf2ead2 },
    { label: `Bemor ajralmasi`, sp: ['ca', 'nf'], growth: 0xeae4cc },
  ],
  mixNote: `bemor ajralmasi`, material: `material`,
  steps: [
    ST.lamp, ST.degrease, ST.nacl, ST.loop1, ST.tubeOpen, ST.culture, ST.tubeBack, ST.smear, ST.loop2, ST.dry, ST.fix, ST.bridge,
    dye('cv', `Genstian binafsha tomizing — 2 daqiqa`), dye('lug', `Yuvmasdan Lyugol tomizing — 1 daqiqa`), dye('alc', `96° spirt tomizing — 30–60 soniya`),
    wash('alc'), dye('fuk', `Pfeyffer fuksini tomizing — 2–3 daqiqa`), washBlot('fuk'), ST.stageOil, ST.view, ST.off,
  ],
  quiz: [
    ['ca', `Yirik oval kurtaklanuvchi hujayralar va psevdomitseliy (gram musbat)`, `kandida zamburug'i`],
    ['nf', `Mayda gram musbat kokklar — normal flora`, `og'iz florasi`],
    ['ec', `Gram manfiy tayoqchalar`, ``],
    ['bs', `Yirik gram musbat tayoqchalar (zanjir)`, ``],
  ],
  names: { ca: `Candida albicans (yirik oval blastosporalar, psevdomitseliy)`, nf: `Normal flora (mayda kokklar)` },
});
