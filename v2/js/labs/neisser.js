// 4-ish: volyutin donachalarini Neysser usulida bo'yash (TTA qo'llanmasi, 2019)
import { S } from '../core.js';
import { neisserColors, explainNeisser } from '../sim.js';
import { ST, dye, wash, washBlot, makeStain, hasAfter } from './stain.js';

export default makeStain({
  id: 'neisser', no: '4-ish', title: `Volyutin donachalarini Neysser usulida bo'yash`, short: `4 · Neysser`,
  task: `Korinebakteriyalardan surtma tayyorlab, Neysser usulida bo'yang: tanasi sariq-jigarrang, qutblarida to'q ko'k volyutin donachalari ko'rinadi.`,
  bench: { bottles: ['nacl', 'nbl', 'lug', 'ves'], slideText: ['Neysser', '4-ish'] },
  TUBES: [
    { label: 'C. diphtheriae', sp: ['cd'], growth: 0xd9d4c4 },
    { label: 'Difteroid', sp: ['dp'], growth: 0xe8e2cc },
    { label: 'Aralash', sp: ['cd', 'dp'], growth: 0xdfd9c6 },
  ],
  mixNote: `unda difteriya tayoqchasi va difteroid bor`,
  targets: { lug: { name: `Lyugol eritmasi`, color: 0x6b3a0c, op: .85, target: [15, 40], show: `20–30 soniya` } },
  steps: [
    ST.lamp, ST.degrease, ST.nacl, ST.loop1, ST.tubeOpen, ST.culture, ST.tubeBack, ST.smear, ST.loop2, ST.dry, ST.fix, ST.bridge,
    dye('nbl', `Neysser ko'kini tomizing — 1 daqiqa`), wash('nbl', `Bo'yoqni suv bilan yuvib tashlang`),
    dye('lug', `Lyugol tomizing — 20–30 soniya`), dye('ves', `Lyugolni to'kib, vezuvin tomizing — 1–3 daqiqa`),
    washBlot('ves'), ST.stageOil, ST.view, ST.off,
  ],
  colors: (hist, dist) => neisserColors(hist, dist),
  sampleExtra: (sl, cols) => ({ gran: cols.gran }),
  quiz: [
    ['cd', `Uchlarida to'q ko'k donachali, V shaklida joylashgan tayoqchalar`, `bo'g'ma qo'zg'atuvchisi`],
    ['dp', `Donachasiz kalta tayoqchalar, yonma-yon (palisad)`, `difteroid`],
    ['sa', `Kokklar to'plami`, ``],
    ['bs', `Yirik sporali tayoqchalar (zanjir)`, ``],
  ],
  names: { cd: `Corynebacterium diphtheriae (volyutin donachali tayoqchalar)`, dp: `Difteroid (donachasiz tayoqchalar)` },
  explain: explainNeisser,
});
