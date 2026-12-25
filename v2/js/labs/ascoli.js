// 13-ish: Askoli halqali termopretsipitatsiya reaksiyasi (kuydirgi antigenini aniqlash)
import { S, ui } from '../core.js';
import { initPip, takePipette, dropPipette, pipDraw, ascFill, ascTilt, ascLayer, ascUpright, ascT } from '../pip.js';
import { newAscCase, scoreAscoli, ASC_RING_T } from '../sero.js';
import { speciesColors } from '../sim.js';
import { g, hold } from './stain.js';

const T0 = () => S.asc?.tubes[0] || {}, T1 = () => S.asc?.tubes[1] || {};
const bad = msg => ({ label: msg, bad: true, run: () => ui.toast(msg, 'warn') });

export default {
  id: 'ascoli', no: '13-ish', title: `Askoli halqali termopretsipitatsiya reaksiyasi`, short: `13 · Askoli`,
  task: `Pretsipitatsiyalovchi zardob ustiga teri termoekstraktini devor bo'ylab asta qatlang, nazorat probirkasini ham qo'ying va 2–5 daqiqadan keyin chegaradagi oq halqa bo'yicha xulosa chiqaring.`,
  bench: { bottles: ['nacl'], pipette: true, ascoli: true, hide: ['slidebox', 'wash', 'paper', 'tray', 'micro', 'b_oil', 'loop', 'lamp', 'match'] },
  tubes: () => [], quiz: [], names: {}, colors: speciesColors, waitSteps: ['aWait'],
  target: () => null, sample: () => ({ onStage: false, species: [], colors: {} }),
  onStart() { initPip(); S.asc = { tubes: [] }; S.ascCase = newAscCase(); S.ascAns = null; },
  steps: [
    [`Steril pipetka bilan 1-probirkaga pretsipitatsiyalovchi zardob (AT) quying`, () => T0().base === 'serum', 'aSer'],
    [`Yangi pipetka bilan 2-nazorat probirkasiga fiziologik eritma quying`, () => T1().base === 'nacl', 'aNacl'],
    [`1-probirkani 45° qiyalatib ushlang`, () => T0().tilted || T0().layered, 'aTilt'],
    [`Termoekstraktni (AG) devor bo'ylab asta qatlang`, () => T0().layered, 'aLayer'],
    [`Probirkani asta vertikal holatga keltiring`, () => T0().upright && T0().layered, 'aUp'],
    [`Nazorat probirkasida ham xuddi shunday qatlang`, () => T1().layered && T1().upright, 'aCtrl'],
    [`2–5 daqiqa kuting (vaqtni tezlashtiring)`, () => T0().layerT && S.time - T0().layerT >= ASC_RING_T, 'aWait'],
    [`Halqani ko'zdan kechirib xulosa yozing`, () => S.f.ascAnswered, 'aRead'],
  ],
  guide(key) {
    const free = () => S.right === 'pipette' ? g(`Ishlatilgan pipetkani dez. eritmaga tashlang`, 'dezjar') : hold(null, null);
    const R = S.right, newPip = g(`Steril pipetkalar qutisiga teging — yangi pipetka`, 'pipbox');
    const fill = (src, tube, what) => {
      if (R !== 'pipette') return R ? free() : newPip;
      if (S.pip.content) return g(`${tube === 'ptube0' ? `1-probirkaga` : `2-nazorat probirkasiga`} teging`, tube);
      return S.pip.sterile ? g(`«${what}» idishiga teging`, src) : newPip;
    };
    switch (key) {
      case 'aSer': return fill('pser', 'ptube0', `Pretsipitatsiyalovchi zardob`);
      case 'aNacl': return fill('b_nacl', 'ptube1', `NaCl 0,9%`);
      case 'aTilt': return R && R !== 'pipette' ? free() : g(`1-probirkaga teging — chap qo'lda 45° qiyalatiladi`, 'ptube0');
      case 'aLayer': return fill('pext', 'ptube0', `Teri termoekstrakti`);
      case 'aUp': return g(`1-probirkaga teging — asta vertikal holatga keltiriladi`, 'ptube0');
      case 'aCtrl': {
        const t = T1();
        if (!t.tilted && !t.layered) return g(`2-probirkaga teging — 45° qiyalatiladi`, 'ptube1');
        if (!t.layered) return fill('pext', 'ptube1', `Teri termoekstrakti`);
        return g(`2-probirkaga teging — vertikal holatga keltiriladi`, 'ptube1');
      }
      case 'aWait': return g(`20× tugmasiga teging — halqa 2 daqiqadan keyin ko'rinadi`, null);
      case 'aRead': return R ? free() : g(`1-probirkaga teging — natija oynasi ochiladi`, 'ptube0');
    }
    return g('', null);
  },
  resolve(id, { R }) {
    if (id === 'pipbox') return R && R !== 'pipette' ? bad(`Avval qo'ldagi narsani qo'ying`) : { label: R === 'pipette' ? `Ishlatilgan pipetkani dez. eritmaga tashlab, yangi steril pipetka olish` : `Steril pipetka olish`, run: takePipette };
    if (id === 'dezjar') return R === 'pipette' ? { label: `Ishlatilgan pipetkani dez. eritmaga tashlash`, run: dropPipette } : bad(`Bu yerga ishlatilgan pipetkalar tashlanadi`);
    if (id === 'pser') return R === 'pipette' ? (S.pip.content ? bad(`Pipetkada suyuqlik bor`) : { label: `Pretsipitatsiyalovchi zardobdan olish`, run: () => pipDraw('pser', 'serum', 0) }) : bad(`Zardob pipetka bilan olinadi`);
    if (id === 'pext') return R === 'pipette' ? (S.pip.content ? bad(`Pipetkada suyuqlik bor`) : { label: `Teri termoekstraktidan olish`, run: () => pipDraw('pext', 'ext', 0) }) : bad(`Antigen pipetka bilan olinadi`);
    if (id === 'b_nacl' && R === 'pipette') return S.pip.content ? bad(`Pipetkada suyuqlik bor`) : { label: `Fiziologik eritmadan olish`, run: () => pipDraw('b_nacl', 'nacl', 0) };
    if (id.startsWith('ptube')) {
      const i = +id.slice(5), t = ascT(i), c = S.pip?.content;
      if (R === 'pipette' && c) {
        if (!t.base) {
          if (c.kind === 'ext') return bad(`Avval probirkaga zardob yoki nazorat eritmasi quyiladi`);
          if (i === 0 && c.kind !== 'serum') return bad(`1-probirkaga pretsipitatsiyalovchi zardob quyiladi`);
          if (i === 1 && c.kind !== 'nacl') return bad(`2-probirka nazorat: unga fiziologik eritma quyiladi`);
          return { label: i === 0 ? `1-probirkaga zardob quyish` : `Nazorat probirkasiga fiziologik eritma quyish`, run: () => ascFill(i, c.kind) };
        }
        if (c.kind !== 'ext') return bad(`Probirkada allaqachon suyuqlik bor`);
        if (t.layered) return bad(`Bu probirka qatlantirilgan`);
        return { label: t.tilted ? `Termoekstraktni devor bo'ylab asta qatlash` : `Termoekstraktni quyish (probirka qiyalatilmagan!)`, run: () => ascLayer(i) };
      }
      if (R && R !== 'pipette') return bad(`Qo'lingizdagi narsa bu yerda ishlatilmaydi`);
      if (!t.base) return bad(`Avval probirkaga reagent quying`);          // pipetka bo'sh bo'lsa ham probirkani ushlash mumkin
      if (t.tilted) return { label: `Probirkani asta vertikal holatga keltirish`, run: () => ascUpright(i) };
      if (!t.layered) return S.asc.tubes.some((x, k) => x && x.tilted && k !== i) ? bad(`Avval chap qo'ldagi probirkani joyiga qo'ying`) : { label: `Probirkani chap qo'lga olib, 45° qiyalatish`, run: () => ascTilt(i) };
      if (i === 0) return { label: `Halqani ko'rib, natijani baholash`, run: async () => ui.openAscoli() };
      return bad(`Natija 1-probirkada baholanadi`);
    }
    return undefined;
  },
  score: () => scoreAscoli(S),
};
