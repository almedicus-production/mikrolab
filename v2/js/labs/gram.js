// 1–2-ish: surtma tayyorlash va Gram usulida bo'yash (TTA qo'llanmasi, 2019)
import { S } from '../core.js';
import { ST, dye, wash, washBlot, makeStain } from './stain.js';

export default makeStain({
  id: 'gram', no: '1–2-ish', title: `Surtma tayyorlash va Gram usulida bo'yash`, short: `1–2 · Gram`,
  task: `Aralash kulturadan surtma tayyorlab, Gram usulida bo'yang va immersion mikroskopda bakteriyalarni aniqlang.`,
  bench: { bottles: ['nacl', 'cv', 'lug', 'alc', 'fuk'], slideText: ['Gram', '1-ish'] },
  TUBES: [
    { label: 'S. aureus', sp: ['sa'], growth: 0xe8b23c },
    { label: 'E. coli', sp: ['ec'], growth: 0xdcd5bd },
    { label: 'Aralash', sp: ['sa', 'ec'], growth: 0xe3c983 },
  ],
  mixNote: `unda ikki xil bakteriya bor`,
  steps: [
    ST.lamp, ST.degrease, ST.nacl, ST.loop1, ST.tubeOpen, ST.culture, ST.tubeBack, ST.smear, ST.loop2, ST.dry, ST.fix, ST.bridge,
    dye('cv', `Genstian binafsha tomizing — 2 daqiqa`), dye('lug', `Yuvmasdan Lyugol tomizing — 1 daqiqa`), dye('alc', `96° spirt tomizing — 30–60 soniya`),
    wash('alc'), dye('fuk', `Pfeyffer fuksini tomizing — 2–3 daqiqa`), washBlot('fuk'), ST.stageOil, ST.view, ST.off,
  ],
  quiz: [
    ['sa', `Gram musbat kokklar, uzum boshiga o'xshash to'plamlar`, `stafilokokk`],
    ['ec', `Gram manfiy tayoqchalar`, `ichak tayoqchasi`],
    ['gnc', `Gram manfiy kokklar`, ``],
    ['bs', `Yirik gram musbat tayoqchalar (zanjir)`, ``],
  ],
  names: { sa: `Staphylococcus aureus (gram musbat kokklar)`, ec: `Escherichia coli (gram manfiy tayoqchalar)` },
});
