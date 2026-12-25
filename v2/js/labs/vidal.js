// 12-ish: kengaytirilgan aglyutinatsiya (Vidal) reaksiyasi — bemor zardobidagi antitelolarni aniqlash
import { S, ui, name, pickUp, putDown } from '../core.js';
import { initPip, takePipette, dropPipette, pipDraw, vidSaline, vidDilute, vidAg, vidToInc, vidOut, VID_AG } from '../pip.js';
import { VID_ROWS, newVidalCase, scoreVidal, DIAG_TITER } from '../sero.js';
import { speciesColors } from '../sim.js';
import { g, hold } from './stain.js';

const rows = () => S.vid?.rows || [];
const done = k => rows().filter(r => r && r[k]).length >= 3;
const nth = k => rows().filter(r => r && r[k]).length;
const bad = msg => ({ label: msg, bad: true, run: () => ui.toast(msg, 'warn') });

export default {
  id: 'vidal', no: '12-ish', title: `Kengaytirilgan aglyutinatsiya (Vidal) reaksiyasi`, short: `12 · Vidal`,
  task: `Bemor zardobini uch qatorda 1:50 dan 1:800 gacha suyultiring, har qatorga o'z diagnostikumini qo'shing va inkubatsiyadan keyin agglyutinoskopda titrni aniqlab tashxis qo'ying.`,
  bench: { bottles: ['nacl'], incub: true, pipette: true, vidal: true, hide: ['slidebox', 'wash', 'paper', 'tray', 'micro', 'b_oil', 'loop', 'lamp', 'match'] },
  tubes: () => [], quiz: [], names: {}, colors: speciesColors, waitSteps: ['vInc'],
  target: () => null, sample: () => ({ onStage: false, species: [], colors: {} }),
  onIncubate(h) { S.vid.incubH += h; },
  onStart() { initPip(); S.vid = { rows: [], where: 'bench', incubH: 0 }; S.vidCase = newVidalCase(); S.vidAns = null; },
  steps: [
    [`Uch qator (6 tadan) probirkani fiziologik eritma bilan to'ldiring`, () => done('salin'), 'vSalin'],
    [`Steril pipetka bilan bemor zardobidan 0,1 ml oling`, () => S.pip?.content?.kind === 'serum' || done('diluted'), 'vSerum'],
    [`Har qatorda zardobni 1:50 dan 1:800 gacha suyultiring (6-chisi — nazorat)`, () => done('diluted'), 'vDil'],
    [`Har bir qatorga o'z diagnostikumidan 0,1 ml dan tomizing`, () => done('ag'), 'vAg'],
    [`Shtativni termostatga qo'ying`, () => S.vid?.where === 'thermo' || S.vid?.incubH > 0, 'vToInc'],
    [`37 °C da 18–24 soat saqlang`, () => S.vid?.incubH > 0, 'vInc'],
    [`Shtativni termostatdan oling`, () => S.vid?.incubH > 0 && S.vid.where === 'bench', 'vOut'],
    [`Agglyutinoskopda har qatorning titrini aniqlab, xulosa yozing`, () => S.f.vidAnswered, 'vRead'],
  ],
  guide(key) {
    const free = () => S.right === 'pipette' ? g(`Ishlatilgan pipetkani dez. eritmaga tashlang`, 'dezjar') : hold(null, null);
    const R = S.right, newPip = g(`Steril pipetkalar qutisiga teging — yangi pipetka`, 'pipbox');
    switch (key) {
      case 'vSalin': return R === 'b_nacl' ? g(`${nth('salin') + 1}-qatorga teging — 6 ta probirkaga eritma quyiladi`, 'vrow' + nth('salin')) : hold('b_nacl', null);
      case 'vSerum':
        if (R !== 'pipette') return R ? free() : newPip;
        return S.pip.sterile ? g(`«Bemor zardobi» idishiga teging`, 'serum') : newPip;
      case 'vDil': {
        const n = nth('diluted');
        if (R !== 'pipette') return R ? free() : newPip;
        if (S.pip.content?.kind === 'serum') return g(`${n + 1}-qatorga teging — 1:50 dan 1:800 gacha suyultiriladi`, 'vrow' + n);
        if (!S.pip.sterile) return newPip;
        return g(`«Bemor zardobi» idishiga teging — 0,1 ml olinadi`, 'serum');
      }
      case 'vAg': {
        const n = nth('ag'), want = VID_AG[n];
        if (R === want) return g(`${n + 1}-qatorga teging — har probirkaga tomiziladi`, 'vrow' + n);
        if (R) return free();
        return g(`«${name(want)}» idishiga teging`, want);
      }
      case 'vToInc': return R ? free() : g(`Shtativga (qatorlarga) teging — termostatga qo'yiladi`, 'vrow0');
      case 'vInc': return R ? free() : g(`Termostatga teging va 18–24 soatni tanlang`, 'incub');
      case 'vOut': return R ? free() : g(`Termostatga teging — shtativ olinadi`, 'incub');
      case 'vRead': return R ? free() : g(`Qatorlarga teging — agglyutinoskop ochiladi`, 'vrow0');
    }
    return g('', null);
  },
  resolve(id, { R }) {
    if (id === 'pipbox') return R && R !== 'pipette' ? bad(`Avval qo'ldagi narsani qo'ying`) : { label: R === 'pipette' ? `Ishlatilgan pipetkani dez. eritmaga tashlab, yangi steril pipetka olish` : `Steril pipetka olish`, run: takePipette };
    if (id === 'dezjar') return R === 'pipette' ? { label: `Ishlatilgan pipetkani dez. eritmaga tashlash`, run: dropPipette } : bad(`Bu yerga ishlatilgan pipetkalar tashlanadi`);
    if (id === 'serum') return R === 'pipette' ? (S.pip.content ? bad(`Pipetkada suyuqlik bor`) : { label: `Bemor zardobidan 0,1 ml olish`, run: () => pipDraw('serum', 'serum', 0) }) : bad(`Zardob pipetka bilan olinadi`);
    if (VID_AG.includes(id)) {
      if (R === id) return { label: `${name(id)}ni joyiga qo'yish`, run: putDown };
      if (R) return bad(`Qo'lingiz band`);
      return { label: `${name(id)}ni qo'lga olish`, run: () => pickUp(id) };
    }
    if (id.startsWith('vrow')) {
      const ri = +id.slice(4), r = rows()[ri] || {};
      if (R === 'b_nacl') return r.salin ? bad(`Bu qator allaqachon to'ldirilgan`) : { label: `${ri + 1}-qatorning 6 ta probirkasiga fiziologik eritma quyish`, run: () => vidSaline(ri) };
      if (R === 'pipette' && S.pip.content?.kind === 'serum') {
        if (!r.salin) return bad(`Avval qatorga fiziologik eritma quying`);
        if (r.diluted) return bad(`Bu qator allaqachon suyultirilgan`);
        return { label: `${ri + 1}-qatorda zardobni 1:50 dan 1:800 gacha suyultirish`, run: () => vidDilute(ri) };
      }
      if (R && VID_AG.includes(R)) {
        if (!r.diluted) return bad(`Avval qatorni suyultiring`);
        if (r.ag) return bad(`Bu qatorga diagnostikum tomizilgan`);
        return { label: `${ri + 1}-qator probirkalariga 0,1 ml dan ${name(R)} tomizish`, run: () => vidAg(ri, R) };
      }
      if (R === 'pipette') return bad(`Pipetkada zardob yo'q`);
      if (R) return bad(`Qo'lingizdagi narsa bu yerda ishlatilmaydi`);
      if (!done('ag')) return bad(`Qator hali to'liq tayyor emas`);
      if (S.vid.where === 'thermo') return bad(`Shtativ termostatda`);
      if (S.vid.incubH > 0) return { label: `Natijani agglyutinoskopda o'qish`, run: async () => ui.openVidal() };
      return { label: `Shtativni termostatga qo'yish (37 °C)`, run: vidToInc };
    }
    if (id === 'incub') {
      if (R) return bad(`Qo'lingiz band`);
      if (S.vid.where !== 'thermo') return bad(`Termostatda shtativ yo'q`);
      if (S.vid.incubH > 0) return { label: `Shtativni termostatdan olish`, run: vidOut };
      return { label: `Inkubatsiya vaqtini tanlash (37 °C)`, run: async () => ui.openIncub() };
    }
    return undefined;
  },
  diagTiter: DIAG_TITER, vidRows: VID_ROWS,
  score: () => scoreVidal(S),
};
