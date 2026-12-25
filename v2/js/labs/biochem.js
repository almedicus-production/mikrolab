// 7-ish: katalaza va oksidaza testlari
import { S } from '../core.js';
import { scoreBiochem } from '../plate.js';
import { ST, hold, g, makeStain } from './stain.js';

const sl = () => S.slide;
export default makeStain({
  id: 'biochem', no: '7-ish', title: `Katalaza va oksidaza testlari`, short: `7 · Katalaza/oksidaza`,
  task: `Buyum oynachasida katalaza (H₂O₂ bilan) va oksidaza (fenilendiaminli disk bilan) testlarini qo'ying va natijalarni daftarga yozing.`,
  bench: { slideText: ['Katalaza', '7-ish'], bottles: ['h2o2'], pinset: [.215, -.075], biochem: true, hide: ['micro', 'wash', 'b_oil'] },
  TUBES: [
    { label: 'E. coli', sp: ['ec'], growth: 0xdcd5bd },
    { label: 'P. aeruginosa', sp: ['pa'], growth: 0xc3d08a },
    { label: 'S. aureus', sp: ['sa'], growth: 0xe8b23c },
  ],
  biochem: true, material: `kultura`,
  steps: [
    ST.lamp, ST.degrease, ST.bridge,
    [`Oynachaga 1 tomchi 3% H₂O₂ tomizing`, () => sl()?.h2o2, 'h2o2'],
    [`Pinset bilan 2 ta oksidaza diskini oynachaga qo'ying`, () => (sl()?.disks || []).length >= 2, 'oxDisks'],
    ST.loop1,
    [`«E. coli» probirkani oling, og'zini alangadan o'tkazing`, () => S.f.tubeFlameOpen, 'tubeOpen'],
    [`Qovuzloqni sovutib, kultura oling`, () => S.f.cultureTaken, 'culture'],
    ST.tubeBack,
    [`Katalaza: E. coli kulturasini H₂O₂ tomchisiga aralashtiring`, () => S.f.catalase, 'catalase'],
    [`Qovuzloqni cho'g'lantirib, P. aeruginosa kulturasini 1-diskka surting`, () => sl()?.disks?.[0]?.sp, 'oxPa'],
    [`Qovuzloqni cho'g'lantirib, E. coli kulturasini 2-diskka surting`, () => sl()?.disks?.[1]?.sp, 'oxEc'],
    [`Qovuzloqni cho'g'lantirib, joyiga qo'ying`, () => S.f.loopSterileAfter && S.f.loopDown, 'loop2'],
    [`Natijalarni ish daftariga yozing`, () => S.f.noteSaved, 'note'],
    ST.off,
  ],
  guide(key, { R, L }) {
    // kultura olish oqimi: har test uchun yangi, cho'g'lantirilgan qovuzloq
    const flow = (sp, text) => {
      const i = S.tubes.findIndex(t => t.sp[0] === sp), id = 'tube' + i;
      if (L == null) {
        if (S.loop.culture?.includes(sp)) return hold('loop', g(text, 'slide'));
        if (S.loop.dirty || !S.loop.sterile) return hold('loop', g(`Qovuzloqni alangada cho'g'lantiring`, 'lamp'));
        return R && R !== 'loop' ? hold('loop', null) : g(`«${S.tubes[i].label}» probirkaga teging — chap qo'lga olinadi`, id);
      }
      const tb = S.tubes[L];
      if (L !== i || (tb.taken && S.loop.culture)) return g(`Probirkaga teging — yopilib joyiga qaytadi`, 'tube' + L);
      if (!tb.taken) return !tb.flamedOpen ? g(`Spirtovka alangasiga teging — probirka og'zi kuydiriladi`, 'lamp') : hold('loop', S.loop.sterile ? g(`Chap qo'ldagi probirkaga teging — kultura olinadi`, id) : g(`Qovuzloqni alangada cho'g'lantiring`, 'lamp'));
      return !tb.flamedClose ? g(`Spirtovka alangasiga teging — probirka og'zi kuydiriladi`, 'lamp') : g(`Probirkaga teging — yopilib joyiga qaytadi`, id);
    };
    switch (key) {
      case 'h2o2': return hold('b_h2o2', g(`Oynachaga teging — H₂O₂ tomchisi tushadi`, 'slide'));
      case 'oxDisks': return hold('pinset', S.pinset.disk ? g(`Oynachaga teging — disk qo'yiladi`, 'slide') : g(`Oksidaza disklari flakoniga teging`, 'oxvial'));
      case 'catalase': return flow('ec', `Oynachadagi H₂O₂ tomchisiga teging — kultura aralashtiriladi`);
      case 'oxPa': return flow('pa', `Oynachaga teging — 1-diskka surtiladi`);
      case 'oxEc': return flow('ec', `Oynachaga teging — 2-diskka surtiladi`);
      case 'note': return hold(null, g(`Ish daftariga teging — natijalarni yozing`, 'notebook'));
    }
  },
  quiz: [], names: {}, score: () => scoreBiochem(S),
});
