// 9-ish: T4 bakteriofagi titrini qatlamli agar (Grasia) usulida aniqlash
import { S, ui, pickUp, putDown, setLid } from '../core.js';
import { SUP } from '../props2.js';
import { initPip, takePipette, dropPipette, pipDraw, pipInto, pipIntoSoft, pourOverlay } from '../pip.js';
import { scorePhage, newPhageTiter, PLATE_VOL } from '../plate.js';
import { speciesColors } from '../sim.js';
import { g, hold } from './stain.js';

const P = () => S.plate, DILN = 6, TARGET = 5;                 // sanash uchun qulay suyultirish: 10⁻⁵
const made = () => (S.dil || []).filter(t => t && t.filled).length;
const bad = msg => ({ label: msg, bad: true, run: () => ui.toast(msg, 'warn') });
const pipOnly = () => bad(`Bu idishdan material faqat steril pipetka bilan olinadi`);

export default {
  id: 'phage', no: '9-ish', title: `Bakteriofag titrini aniqlash`, short: `9 · Fag titri`,
  task: `Fag suspenziyasini 10⁻⁶ gacha suyultiring, qulay suyultirishdan E. coli bilan birga yarim suyuq agarga qo'shib zich agar ustiga quying va negativ koloniyalarni sanab titrni hisoblang.`,
  bench: { bottles: [], plate: true, pipette: true, dil: true, hide: ['slidebox', 'wash', 'paper', 'tray', 'micro', 'b_oil', 'loop', 'lamp', 'match'] },
  tubes: () => [], quiz: [], names: {}, colors: speciesColors, waitSteps: ['incubate'],
  plateMode: 'overlay', plateView: 'phage',
  target: () => null, sample: () => ({ onStage: false, species: [], colors: {} }),
  onStart() { initPip(); S.dil = []; S.soft = null; S.phageTiter = newPhageTiter(); S.phageAns = null; },
  steps: [
    [`Steril pipetka oling`, () => S.f.pipTaken, 'pipTake'],
    [`Fag suspenziyasidan 1 ml olib 10⁻¹ probirkaga quying va aralashtiring`, () => S.dil[0]?.filled, 'phage1'],
    [`Har safar yangi steril pipetka bilan 10⁻⁶ gacha ketma-ket suyultiring`, () => made() >= DILN, 'dilSeries'],
    [`Yangi pipetka bilan E. coli suspenziyasini yarim suyuq agarga qo'shing`, () => S.soft?.ecoli, 'ecoliAdd'],
    [`Yangi pipetka bilan 10⁻⁵ dan ${PLATE_VOL} ml olib agarga qo'shing`, () => S.soft?.phage, 'phageAdd'],
    [`Yarim suyuq agarni zich agar ustiga quyib, kosachani aylantiring`, () => P().overlay, 'pour'],
    [`Kosachani to'ntarib termostatga qo'ying`, () => P().where === 'thermo' || P().incubH > 0, 'toInc'],
    [`37 °C da 18–24 soat inkubatsiya qiling`, () => P().incubH > 0, 'incubate'],
    [`Kosachani termostatdan oling`, () => P().incubH > 0 && P().where === 'bench', 'takeOut'],
    [`Negativ koloniyalarni sanab, fag titrini hisoblang`, () => S.f.phageAnswered, 'count'],
  ],
  guide(key) {
    const free = () => S.right === 'pipette' ? g(`Ishlatilgan pipetkani dez. eritmaga tashlang`, 'dezjar') : hold(null, null);
    const R = S.right, p = P(), newPip = g(`Steril pipetkalar qutisiga teging — yangi pipetka olinadi`, 'pipbox');
    switch (key) {
      case 'pipTake': return R && R !== 'pipette' ? free() : g(`Steril pipetkalar qutisiga teging`, 'pipbox');
      case 'phage1':
        if (R !== 'pipette') return R ? free() : newPip;
        if (S.pip.content) return g(`10⁻¹ probirkasiga teging — quyilib aralashtiriladi`, 'dil0');
        return S.pip.sterile ? g(`«T4 fagi» idishiga teging — 1 ml olinadi`, 'phage') : newPip;
      case 'dilSeries': {
        const n = made();
        if (R !== 'pipette') return R ? free() : newPip;
        if (S.pip.content) return g(`10⁻${SUP[S.pip.content.d]} probirkasiga teging`, 'dil' + S.pip.content.d);
        if (!S.pip.sterile) return newPip;
        return g(`10⁻${SUP[n - 1]} dan 1 ml oling`, 'dil' + (n - 1));
      }
      case 'ecoliAdd':
        if (R !== 'pipette') return R ? free() : newPip;
        if (S.pip.content) return g(`Yarim suyuq agar probirkasiga teging`, 'soft');
        return S.pip.sterile ? g(`«E. coli» suspenziyasiga teging`, 'ecoli') : newPip;
      case 'phageAdd':
        if (R !== 'pipette') return R ? free() : newPip;
        if (S.pip.content) return g(`Yarim suyuq agar probirkasiga teging`, 'soft');
        return S.pip.sterile ? g(`10⁻⁵ probirkasiga teging — sanash uchun qulay suyultirish`, 'dil' + (TARGET - 1)) : newPip;
      case 'pour': return R === 'soft' ? g(`Kosachaga teging — qatlam quyilib yoyiladi`, 'plate') : R ? free() : g(`Yarim suyuq agar probirkasiga teging — qo'lga olasiz`, 'soft');
      case 'toInc': return R === 'plate' ? g(`Termostatga teging — kosacha to'ntarib qo'yiladi`, 'incub') : R ? free() : p.lid === 'open' ? g(`Avval kosacha qopqog'ini yoping`, 'plate') : g(`Kosachaga teging — qo'lga olasiz`, 'plate');
      case 'incubate': return hold(null, g(`Termostatga teging va 18–24 soatni tanlang`, 'incub'));
      case 'takeOut': return hold(null, g(`Termostatga teging — kosacha olinadi`, 'incub'));
      case 'count': return hold(null, g(`Kosachaga teging — dog'larni teginib sanang`, 'plate'));
    }
    return g('', null);
  },
  // bu ishning o'ziga xos qoidalari
  resolve(id, { R }) {
    if (id === 'pipbox') return R && R !== 'pipette' ? bad(`Avval qo'ldagi narsani qo'ying`) : { label: R === 'pipette' ? `Ishlatilgan pipetkani dez. eritmaga tashlab, yangi steril pipetka olish` : `Steril pipetka olish`, run: takePipette };
    if (id === 'dezjar') return R === 'pipette' ? { label: `Ishlatilgan pipetkani dez. eritmaga tashlash`, run: dropPipette } : bad(`Bu yerga ishlatilgan pipetkalar tashlanadi`);
    if (id === 'phage') return R === 'pipette' ? (S.pip.content ? bad(`Pipetkada suyuqlik bor`) : { label: `Fag suspenziyasidan 1 ml olish`, run: () => pipDraw('phage', 'phage', 0) }) : pipOnly();
    if (id === 'ecoli') return R === 'pipette' ? (S.pip.content ? bad(`Pipetkada suyuqlik bor`) : { label: `E. coli suspenziyasidan olish`, run: () => pipDraw('ecoli', 'ecoli', 0) }) : pipOnly();
    if (id === 'soft') {
      if (R === 'pipette' && S.pip.content) return { label: `Yarim suyuq agarga ${S.pip.content.kind === 'ecoli' ? `E. coli` : `${PLATE_VOL} ml suyultirilgan fag`} qo'shib aralashtirish`, run: pipIntoSoft };
      if (R === 'soft') return { label: `Probirkani joyiga qo'yish`, run: putDown };
      if (R) return bad(`Qo'lingiz band`);
      if (!S.soft || !S.soft.phage) return bad(`Avval agarga E. coli va suyultirilgan fag qo'shing`);
      return { label: `Yarim suyuq agarni qo'lga olish`, run: () => pickUp('soft') };
    }
    if (id === 'plate') {
      const p = P();
      if (R === 'soft') return S.soft?.phage && S.soft?.ecoli ? { label: `Yarim suyuq agar qatlamini zich agar ustiga quyish`, run: pourOverlay } : bad(`Agarda E. coli yoki suyultirilgan fag yo'q`);
      if (p.where === 'thermo') return bad(`Kosacha termostatda`);
      if (R === 'plate') return p.lid === 'open' ? bad(`Avval qopqog'ini yoping`) : { label: `Kosachani joyiga qo'yish`, run: putDown };
      if (R) return bad(`Qo'lingiz band — avval qo'ldagi narsani qo'ying`);
      if (p.lid === 'open') return { label: `Kosacha qopqog'ini yopish`, run: () => setLid(false) };
      if (p.incubH > 0) return { label: `Negativ koloniyalarni sanash`, run: async () => ui.openPlate('phage') };
      if (p.overlay) return { label: `Kosachani qo'lga olish`, run: () => pickUp('plate') };
      return bad(`Avval yarim suyuq agar qatlamini tayyorlang`);
    }
    if (id.startsWith('dil')) {
      const i = +id.slice(3);
      if (R !== 'pipette') return R ? bad(`Suyultirish pipetka bilan bajariladi`) : bad(`Avval steril pipetka oling`);
      const c = S.pip.content;
      if (c) {
        if (c.kind === 'ecoli') return bad(`E. coli agarga qo'shiladi`);
        if (c.d !== i) return bad(`Bu probirka 10⁻${SUP[i]} — ketma-ketlikni buzmang`);
        return S.dil[i]?.filled ? bad(`Bu probirkaga allaqachon quyilgan`) : { label: `1 ml ni 10⁻${SUP[i]} probirkaga quyib aralashtirish`, run: () => pipInto(i) };
      }
      if (!S.dil[i]?.filled) return bad(`Bu probirka hali suyultirilmagan`);
      return { label: `10⁻${SUP[i]} dan ${i + 1 === TARGET ? `${PLATE_VOL} ml` : `1 ml`} olish`, run: () => pipDraw(id, 'dil', i + 1) };
    }
    return undefined;
  },
  score: () => scorePhage(S),
};
