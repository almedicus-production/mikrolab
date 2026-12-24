// MikroLab — simulyatsiya mantig'i: bo'yalish modeli va baholash.
// Manba: TTA "Mikrobiologiya, virusologiya va immunologiya fanidan laboratoriya ishlari" (2019), 1–2 ishlar.

export const REAGENTS = {
  nacl:  { name: `Fiziologik eritma (0,9% NaCl)`, color: 0xdbe9f5, op: 0.3 },
  cv:    { name: `Genstian binafsha`, color: 0x4b1470, op: 0.9, target: [90, 150], show: `2 daqiqa` },
  lug:   { name: `Lyugol eritmasi`, color: 0x6b3a0c, op: 0.85, target: [45, 90], show: `1 daqiqa` },
  alc:   { name: `96° etil spirti`, color: 0xe6eef8, op: 0.25, target: [30, 60], show: `30–60 soniya` },
  fuk:   { name: `Pfeyffer fuksini`, color: 0xb0123f, op: 0.9, target: [120, 180], show: `2–3 daqiqa` },
  water: { name: `Distillangan suv`, color: 0xd6eaff, op: 0.2 },
  oil:   { name: `Immersion yog'`, color: 0xf0dc8c, op: 0.6 },
  ink:   { name: `Tush (Burri)`, color: 0x121110, op: 0.95 },
  h2o2:  { name: `Vodorod peroksid 3%`, color: 0xe8f4ff, op: 0.35 },
  nbl:   { name: `Neysser ko'ki (sinka)`, color: 0x1d2f86, op: 0.9, target: [45, 90], show: `1 daqiqa` },
  ves:   { name: `Vezuvin`, color: 0x9a5512, op: 0.9, target: [60, 180], show: `1–3 daqiqa` },
  cfuk:  { name: `Karbolli fuksin (Sil fuksini)`, color: 0x9c0f33, op: 0.95 },
  h2so4: { name: `5% H₂SO₄ eritmasi`, color: 0xeaf0f6, op: 0.25, target: [25, 45], show: `30 soniya` },
  mbl:   { name: `Metilen ko'ki`, color: 0x16328c, op: 0.9, target: [30, 90], show: `1 daqiqa` },
};

export const SPECIES = {
  sa: { name: `Staphylococcus aureus`, gram: true },
  ec: { name: `Escherichia coli`, gram: false },
  bs: { name: `Bacillus subtilis`, gram: true }, // ifloslanish
  kp: { name: `Klebsiella pneumoniae`, gram: false, capsule: true },
  cd: { name: `Corynebacterium diphtheriae`, gram: true, volutin: true },
  dp: { name: `Difteroid (C. pseudodiphtheriticum)`, gram: true },
  mt: { name: `Mycobacterium tuberculosis`, gram: true, acidFast: true },
  nf: { name: `Og'iz bo'shlig'i normal florasi (kokklar)`, gram: true },
  ca: { name: `Candida albicans (xamirturushsimon zamburug')`, gram: true, yeast: true },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);

// hist: [{r, dur}] — oynachaga tushgan reaktivlar ketma-ketligi va ta'sir vaqti (soniya)
export function computeStain(hist) {
  const d = {}, first = {};
  hist.forEach((h, i) => {
    d[h.r] = (d[h.r] || 0) + h.dur;
    if (first[h.r] === undefined) first[h.r] = i;
  });
  const g = r => d[r] || 0;
  const cv = clamp(g('cv') / 60, 0, 1);
  let alc = 0;
  hist.forEach((h, i) => { if (h.r === 'alc' && first.cv !== undefined && i > first.cv) alc += h.dur; });
  const lugOk = first.lug !== undefined && (first.alc === undefined || first.lug < first.alc);
  const iodF = lugOk ? clamp(g('lug') / 45, 0, 1) : 0;
  // Spirt — asosiy differensiallovchi modda
  const retNeg = cv * Math.exp(-alc / 12);
  const retPos = cv * (iodF * Math.exp(-Math.max(0, alc - 60) / 35) + (1 - iodF) * Math.exp(-alc / 15));
  const saf = clamp(g('fuk') / 90, 0, 1);
  return { d, first, cv, iodF, alc, saf, retNeg, retPos, lugOk };
}

export function cellColor(ret, saf, distorted) {
  const V = [70, 32, 135], P = [214, 64, 124], U = [190, 192, 198];
  const pink = saf * (1 - ret);
  let c = mix(U, P, Math.min(1, pink * 1.15));
  c = mix(c, V, ret);
  let a = 0.1 + 0.88 * Math.max(ret, pink);
  if (distorted) c = mix(c, [110, 72, 38], 0.5);
  return { r: c[0] | 0, g: c[1] | 0, b: c[2] | 0, a };
}

export function speciesColors(hist, distorted) {
  const st = computeStain(hist);
  const out = {};
  for (const k in SPECIES) out[k] = cellColor(SPECIES[k].gram ? st.retPos : st.retNeg, st.saf, distorted);
  return out;
}

const fmt = s => s >= 60 ? `${Math.floor(s / 60)} daq ${Math.round(s % 60)} s` : `${Math.round(s)} s`;

export function explain(sl) {
  const out = [];
  if (!sl) return [`Preparat tayyorlanmadi.`];
  const st = computeStain(sl.hist);
  const d = st.d;
  if (sl.washedAway) out.push(`Surtma fiksatsiya qilinmagan — bakteriyalar oynachaga qotmadi va yuvilib ketdi. Bunday surtma atrofdagilar uchun ham xavfli: bakteriyalar tirik qoladi.`);
  if (sl.overheated) out.push(`Fiksatsiyada oynacha haddan tashqari qizdirildi — hujayralar kuyib, shakli buzildi.`);
  if (sl.clumped) out.push(!sl.degreased
    ? `Oynacha yog'sizlantirilmadi — surtma bir joyga to'planib qoldi, bakteriyalar to'p-to'p ko'rinadi.`
    : `Fiziologik eritmasiz quruq surtma qilindi — kultura bir tekis yoyilmadi.`);
  if (sl.contam) out.push(`Preparatda begona mikroblar bor (yirik gram musbat tayoqchalar): qovuzloq yoki probirka og'zi sterillanmagan.`);
  if (!sl.smear) return out.length ? out : [`Oynachaga kultura surtilmadi.`];
  if (!d.cv) out.push(`Genstian binafsha tomizilmadi — gram musbat bakteriyalar binafsha rangga bo'yalmaydi.`);
  else if (d.cv < 60) out.push(`Genstian binafsha juda qisqa turdi (${fmt(d.cv)}) — birlamchi bo'yalish kuchsiz.`);
  if (d.cv && !d.lug) out.push(`Lyugol tomizilmadi — bo'yoq-yod kompleksi hosil bo'lmadi, shuning uchun gram musbat bakteriyalar ham spirtda rangsizlandi.`);
  else if (d.lug && !st.lugOk) out.push(`Lyugol spirtdan keyin tomizildi — kompleks o'z vaqtida hosil bo'lmadi.`);
  if (d.cv) {
    if (!st.alc) out.push(`Spirt bilan rangsizlantirilmadi — barcha bakteriyalar binafsha bo'lib qoldi, Gram bo'yicha farqlab bo'lmaydi.`);
    else if (st.alc < 20) out.push(`Spirt juda qisqa turdi (${fmt(st.alc)}) — gram manfiy bakteriyalar rangsizlanmay binafsha qoldi (yolg'on gram musbat natija).`);
    else if (st.alc > 90) out.push(`Spirt juda uzoq turdi (${fmt(st.alc)}) — gram musbat bakteriyalar ham rangsizlanib, fuksindan qizil tusga kirdi (yolg'on gram manfiy natija).`);
  }
  if (!d.fuk) out.push(`Fuksin tomizilmadi — rangsizlangan gram manfiy bakteriyalar deyarli ko'rinmaydi.`);
  else if (d.fuk < 60) out.push(`Fuksin juda qisqa turdi (${fmt(d.fuk)}) — gram manfiy bakteriyalar xira pushti.`);
  if (!out.length) out.push(`Bo'yash to'g'ri bajarildi: gram musbat bakteriyalar to'q binafsha, gram manfiylar qizil-pushti rangda.`);
  return out;
}

export function scoreRun(S) {
  if (S.lab === 'burri') return scoreBurri(S);
  if (S.lab === 'neisser') return scoreNeisser(S);
  const sl = S.slide || { hist: [] };
  const f = S.f, v = k => S.viol.some(x => x.key === k);
  const st = computeStain(sl.hist);
  const d = st.d, hist = sl.hist;
  const idx = r => hist.map((h, i) => h.r === r ? i : -1).filter(i => i >= 0);
  const after = (a, b) => idx(a).some(i => idx(b).some(j => i > j));
  const between = (a, b, c) => idx(a).some(i => idx(b).some(j => i > j) && idx(c).every(k => i < k));
  const band = (x, lo, hi, wlo, whi, full, part, any) => x >= lo && x <= hi ? full : x >= wlo && x <= whi ? part : x > 0 ? any : 0;
  const rows = [];
  const add = (group, text, max, got) => rows.push({ group, text, max, got: Math.max(0, Math.min(max, got)) });

  const A = `Surtma tayyorlash`;
  add(A, `Buyum oynachasi alangada yog'sizlantirildi`, 4, sl.degreased ? 4 : 0);
  add(A, `Fiziologik eritma tomizildi`, 4, sl.salineUsed ? 4 : 0);
  add(A, `Qovuzloq ekishdan oldin cho'g'lantirildi`, 5, f.cultureTaken && !v('loopContam') ? 5 : 0);
  add(A, `Probirka og'zi ochilganda va yopilganda alangadan o'tkazildi`, 5, (f.tubeFlameOpen ? 2.5 : 0) + (f.tubeFlameClose ? 2.5 : 0));
  add(A, `Qovuzloq sovutilib, kultura olindi`, 3, f.cultureTaken && !v('hotLoop') ? 3 : 0);
  add(A, `Kultura tekis yoyildi`, 4, sl.smear ? (sl.clumped ? 2 : 4) : 0);
  add(A, `Ishdan keyin qovuzloq qayta cho'g'lantirildi`, 5, f.loopSterileAfter && !v('dirtyLoop') ? 5 : f.loopSterileAfter ? 2 : 0);
  add(A, `Surtma quritilib, fiksatsiya qilindi`, 5, sl.fixed ? (v('wetstain') ? 3 : 5) : 0);
  add(A, `Fiksatsiya me'yorida (kuydirilmadi)`, 5, sl.fixed && !sl.overheated ? 5 : 0);

  const B = `Gram usulida bo'yash`;
  add(B, `Bo'yash lotokdagi ko'prikchada bajarildi`, 2, hist.length && !v('bench') ? 2 : 0);
  add(B, `Genstian binafsha ≈ 2 daqiqa`, 6, band(d.cv || 0, 90, 150, 60, 180, 6, 4, 2));
  add(B, `Lyugol ≈ 1 daqiqa, spirtdan oldin`, 5, st.lugOk ? band(d.lug || 0, 45, 90, 30, 120, 5, 3, 1) : (d.lug ? 1 : 0));
  add(B, `96° spirt 30–60 soniya`, 10, band(st.alc, 30, 60, 20, 90, 10, 5, 2));
  add(B, `Spirtdan keyin suv bilan yuvildi`, 3, d.alc && between('water', 'alc', 'fuk') ? 3 : 0);
  add(B, `Pfeyffer fuksini 2–3 daqiqa`, 5, band(d.fuk || 0, 120, 180, 90, 240, 5, 3, 1));
  add(B, `Yuvildi va filtr qog'ozda quritildi`, 4, (after('water', 'fuk') ? 2 : 0) + (sl.blotted ? 2 : 0));

  const C = `Mikroskopiya`;
  add(C, `Immersion yog' tomizildi`, 4, sl.oil ? 4 : 0);
  add(C, `100× immersion obyektivda ko'rildi`, 3, f.view100 ? 3 : 0);
  add(C, `Tasvir aniq fokuslandi`, 3, f.focused ? 3 : 0);

  const D = `Xulosa`;
  const truth = new Set([...(sl.smear || [])].filter(x => x !== 'bs'));
  const ans = new Set([...(S.answer || [])].filter(x => x !== 'bs'));
  const correct = [...ans].filter(x => truth.has(x)).length, wrong = [...ans].filter(x => !truth.has(x)).length;
  add(D, `Bakteriyalar to'g'ri aniqlandi`, 10, !S.answer ? 0 : wrong === 0 && correct === truth.size && truth.size ? 10 : wrong === 0 && correct ? 5 : 0);

  const E = `Xavfsizlik`;
  let safe = 5;
  if (v('fire')) safe -= 5;
  if (v('paperFire')) safe -= 3;
  if (v('dirtyLoop')) safe -= 2;
  if (v('waterLamp') || v('lampOn')) safe -= 2;
  add(E, `Texnika xavfsizligi qoidalariga rioya qilindi`, 5, safe);

  const total = Math.round(rows.reduce((a, r) => a + r.got, 0));
  return { rows, total, explain: explain(S.slide), truth: [...truth] };
}

// ---------------- 3-ish: Burri–Gins usuli (kapsula) ----------------
// Qo'llanma: tush tomchisi + kultura → silliq oyna bilan yupqa surtma → quritish, fiksatsiya →
// suvli fuksin 3 daq → yuvish, xona haroratida quritish → immersion. Natija: qora fonda rangsiz kapsula, tanasi qizil.
export function explainBurri(sl) {
  const out = [];
  if (!sl) return [`Preparat tayyorlanmadi.`];
  const d = computeStain(sl.hist).d;
  if (sl.washedAway) out.push(`Surtma fiksatsiya qilinmagan — bakteriyalar yuvilib ketdi.`);
  if (sl.overheated) out.push(`Fiksatsiyada oynacha haddan tashqari qizdirildi — hujayralar kuyib, shakli buzildi.`);
  if (!sl.smear) return out.length ? out : [`Oynachaga kultura surtilmadi.`];
  if (!sl.inkMixed) out.push(`Kultura tushga aralashtirilmadi — qora fon hosil bo'lmadi. Kapsula rangsiz, shuning uchun och fonda u umuman ko'rinmaydi.`);
  else {
    if (!sl.degreased) out.push(`Oynacha yog'sizlantirilmadi — tush bir joyga yig'ilib qoldi (qo'llanma, 7-izoh).`);
    if (!sl.spread) out.push(`Surtma silliq oyna bilan yupqa yoyilmadi — tush qatlami juda qalin: fon qop-qora, bakteriyalar deyarli ko'rinmaydi.`);
  }
  if (sl.contam) out.push(`Preparatda begona mikroblar bor: qovuzloq yoki probirka og'zi sterillanmagan.`);
  if (!d.fuk) out.push(`Fuksin tomizilmadi — bakteriya tanasi bo'yalmadi, fon ichida faqat oq "teshiklar" ko'rinadi.`);
  else if (d.fuk < 90) out.push(`Fuksin juda qisqa turdi (${fmt(d.fuk)}) — bakteriya tanasi xira pushti.`);
  if (!out.length) out.push(`To'g'ri bajarildi: qora fonda bakteriya tanasi fuksindan qizil, uning atrofida rangsiz kapsula "halqasi" ko'rinadi.`);
  return out;
}

function scoreBurri(S) {
  const sl = S.slide || { hist: [] };
  const f = S.f, v = k => S.viol.some(x => x.key === k);
  const d = computeStain(sl.hist).d, hist = sl.hist;
  const idx = r => hist.map((h, i) => h.r === r ? i : -1).filter(i => i >= 0);
  const after = (a, b) => idx(a).some(i => idx(b).some(j => i > j));
  const band = (x, lo, hi, wlo, whi, full, part, any) => x >= lo && x <= hi ? full : x >= wlo && x <= whi ? part : x > 0 ? any : 0;
  const rows = [];
  const add = (group, text, max, got) => rows.push({ group, text, max, got: Math.max(0, Math.min(max, got)) });

  const A = `Surtma tayyorlash (Burri)`;
  add(A, `Buyum oynachasi alangada yog'sizlantirildi`, 4, sl.degreased ? 4 : 0);
  add(A, `Oynacha chetiga tush tomizildi`, 5, sl.ink ? 5 : 0);
  add(A, `Qovuzloq ekishdan oldin cho'g'lantirildi`, 5, f.cultureTaken && !v('loopContam') ? 5 : 0);
  add(A, `Probirka og'zi ochilganda va yopilganda alangadan o'tkazildi`, 5, (f.tubeFlameOpen ? 2.5 : 0) + (f.tubeFlameClose ? 2.5 : 0));
  add(A, `Qovuzloq sovutilib, kultura olindi`, 3, f.cultureTaken && !v('hotLoop') ? 3 : 0);
  add(A, `Kultura tushga yaxshilab aralashtirildi`, 4, sl.inkMixed ? 4 : 0);
  add(A, `Silliq oyna bilan yupqa surtma qilindi (qon surtmasidek)`, 10, sl.spread ? 10 : 0);
  add(A, `Ishdan keyin qovuzloq qayta cho'g'lantirildi`, 5, f.loopSterileAfter && !v('dirtyLoop') ? 5 : f.loopSterileAfter ? 2 : 0);
  add(A, `Surtma quritilib, fiksatsiya qilindi`, 5, sl.fixed ? (v('wetstain') ? 3 : 5) : 0);
  add(A, `Fiksatsiya me'yorida (kuydirilmadi)`, 4, sl.fixed && !sl.overheated ? 4 : 0);

  const B = `Fuksin bilan bo'yash`;
  add(B, `Bo'yash lotokdagi ko'prikchada bajarildi`, 2, hist.length && !v('bench') ? 2 : 0);
  add(B, `Suvli fuksin ≈ 3 daqiqa`, 10, band(d.fuk || 0, 150, 210, 120, 240, 10, 6, 2));
  add(B, `Suv bilan yuvildi`, 4, after('water', 'fuk') ? 4 : 0);
  add(B, `Xona haroratida quritildi`, 4, after('water', 'fuk') && !sl.liquid ? 4 : 0);

  const C = `Mikroskopiya`;
  add(C, `Immersion yog' tomizildi`, 4, sl.oil ? 4 : 0);
  add(C, `100× immersion obyektivda ko'rildi`, 3, f.view100 ? 3 : 0);
  add(C, `Tasvir aniq fokuslandi`, 3, f.focused ? 3 : 0);

  const D = `Xulosa`;
  const truth = new Set([...(sl.smear || [])].filter(x => x !== 'bs'));
  const ans = new Set([...(S.answer || [])].filter(x => x !== 'bs'));
  const correct = [...ans].filter(x => truth.has(x)).length, wrong = [...ans].filter(x => !truth.has(x)).length;
  add(D, `Kapsulali bakteriyalar to'g'ri aniqlandi`, 15, !S.answer ? 0 : wrong === 0 && correct === truth.size && truth.size ? 15 : wrong === 0 && correct ? 7 : 0);

  const E = `Xavfsizlik`;
  let safe = 5;
  if (v('fire')) safe -= 5;
  if (v('paperFire')) safe -= 3;
  if (v('dirtyLoop')) safe -= 2;
  if (v('waterLamp') || v('lampOn')) safe -= 2;
  add(E, `Texnika xavfsizligi qoidalariga rioya qilindi`, 5, safe);

  const total = Math.round(rows.reduce((a, r) => a + r.got, 0));
  return { rows, total, explain: explainBurri(S.slide), truth: [...truth] };
}

// ---------------- 4-ish: Neysser usuli (volyutin donachalari) ----------------
// Neysser ko'ki 1 daq → suv → Lyugol 20–30 s → (to'kiladi) vezuvin 1–3 daq → suv → quritish → immersion.
// Natija: tanasi och jigarrang-sariq, qutblarida to'q ko'k volyutin donachalari (C. diphtheriae).
export function neisserStain(hist) {
  const d = {}, first = {};
  hist.forEach((h, i) => { d[h.r] = (d[h.r] || 0) + h.dur; if (first[h.r] === undefined) first[h.r] = i; });
  const nb = clamp((d.nbl || 0) / 45, 0, 1);
  const lugOk = first.lug !== undefined && first.nbl !== undefined && first.lug > first.nbl;
  const lug = lugOk ? clamp((d.lug || 0) / 20, 0, 1) : 0;
  const ves = clamp((d.ves || 0) / 60, 0, 1);
  return { d, first, nb, lug, lugOk, ves };
}
export function neisserColors(hist, distorted) {
  const st = neisserStain(hist);
  const U = [196, 196, 200], B = [92, 120, 196], Y = [188, 148, 78], G = [22, 26, 92];
  // tana: vezuvin sariq-jigarrang; vezuvinsiz — ko'k bo'yoqdan och ko'kish
  let body = mix(U, B, st.nb * 0.6 * (1 - st.ves));
  body = mix(body, Y, st.ves);
  const bodyA = 0.12 + 0.78 * Math.max(st.ves, st.nb * 0.55);
  // donachalar: Neysser ko'ki + Lyugol bilan mustahkamlanadi; Lyugolsiz vezuvin ularni ham bo'yab yuboradi
  const keep = st.nb * (0.45 + 0.55 * st.lug);
  let gran = mix(body, G, keep * (st.ves > 0 ? 1 - 0.5 * (1 - st.lug) : 1));
  if (distorted) { body = mix(body, [110, 72, 38], 0.5); gran = mix(gran, [80, 60, 40], 0.5); }
  const c = (v, a) => ({ r: v[0] | 0, g: v[1] | 0, b: v[2] | 0, a });
  return { cd: c(body, bodyA), dp: c(body, bodyA), bs: c(body, bodyA), gran: c(gran, 0.25 + 0.75 * keep), keep };
}
export function explainNeisser(sl) {
  const out = [];
  if (!sl) return [`Preparat tayyorlanmadi.`];
  if (sl.washedAway) out.push(`Surtma fiksatsiya qilinmagan — bakteriyalar yuvilib ketdi.`);
  if (sl.overheated) out.push(`Fiksatsiyada oynacha haddan tashqari qizdirildi — hujayralar kuyib, shakli buzildi.`);
  if (sl.clumped) out.push(!sl.degreased ? `Oynacha yog'sizlantirilmadi — surtma to'planib qoldi.` : `Fiziologik eritmasiz quruq surtma qilindi — kultura bir tekis yoyilmadi.`);
  if (sl.contam) out.push(`Preparatda begona mikroblar bor: qovuzloq yoki probirka og'zi sterillanmagan.`);
  if (!sl.smear) return out.length ? out : [`Oynachaga kultura surtilmadi.`];
  const st = neisserStain(sl.hist), d = st.d;
  if (!d.nbl) out.push(`Neysser ko'ki tomizilmadi — volyutin donachalari bo'yalmadi, ularni ko'rib bo'lmaydi.`);
  else if (d.nbl < 30) out.push(`Neysser ko'ki juda qisqa turdi (${fmt(d.nbl)}) — donachalar xira.`);
  if (d.nbl && !d.lug) out.push(`Lyugol tomizilmadi — donachalardagi ko'k bo'yoq mustahkamlanmadi, vezuvin uni qisman siqib chiqardi.`);
  else if (d.lug && !st.lugOk) out.push(`Lyugol Neysser ko'kidan oldin tomizildi — ketma-ketlik buzildi.`);
  if (!d.ves) out.push(`Vezuvin tomizilmadi — bakteriya tanasi sariq-jigarrang bo'yalmadi, donachalar bilan kontrast yo'q.`);
  else if (d.ves < 45) out.push(`Vezuvin juda qisqa turdi (${fmt(d.ves)}) — tana xira.`);
  if (!out.length) out.push(`To'g'ri bajarildi: tayoqchalar tanasi och jigarrang-sariq, qutblarida to'q ko'k volyutin donachalari ko'rinadi.`);
  return out;
}
function scoreNeisser(S) {
  const sl = S.slide || { hist: [] };
  const f = S.f, v = k => S.viol.some(x => x.key === k);
  const st = neisserStain(sl.hist), d = st.d, hist = sl.hist;
  const idx = r => hist.map((h, i) => h.r === r ? i : -1).filter(i => i >= 0);
  const between = (a, b, c) => idx(a).some(i => idx(b).some(j => i > j) && idx(c).every(k => i < k));
  const after = (a, b) => idx(a).some(i => idx(b).some(j => i > j));
  const band = (x, lo, hi, wlo, whi, full, part, any) => x >= lo && x <= hi ? full : x >= wlo && x <= whi ? part : x > 0 ? any : 0;
  const rows = [];
  const add = (group, text, max, got) => rows.push({ group, text, max, got: Math.max(0, Math.min(max, got)) });
  const A = `Surtma tayyorlash`;
  add(A, `Buyum oynachasi alangada yog'sizlantirildi`, 5, sl.degreased ? 5 : 0);
  add(A, `Fiziologik eritma tomizildi`, 3, sl.salineUsed ? 3 : 0);
  add(A, `Qovuzloq ekishdan oldin cho'g'lantirildi`, 4, f.cultureTaken && !v('loopContam') ? 4 : 0);
  add(A, `Probirka og'zi ochilganda va yopilganda alangadan o'tkazildi`, 4, (f.tubeFlameOpen ? 2 : 0) + (f.tubeFlameClose ? 2 : 0));
  add(A, `Qovuzloq sovutilib, kultura olindi`, 2, f.cultureTaken && !v('hotLoop') ? 2 : 0);
  add(A, `Kultura tekis yoyildi`, 3, sl.smear ? (sl.clumped ? 1 : 3) : 0);
  add(A, `Ishdan keyin qovuzloq qayta cho'g'lantirildi`, 4, f.loopSterileAfter && !v('dirtyLoop') ? 4 : f.loopSterileAfter ? 2 : 0);
  add(A, `Surtma quritilib, fiksatsiya qilindi`, 5, sl.fixed ? (v('wetstain') ? 3 : 5) : 0);
  add(A, `Fiksatsiya me'yorida (kuydirilmadi)`, 3, sl.fixed && !sl.overheated ? 3 : 0);
  const B = `Neysser usulida bo'yash`;
  add(B, `Bo'yash lotokdagi ko'prikchada bajarildi`, 2, hist.length && !v('bench') ? 2 : 0);
  add(B, `Neysser ko'ki ≈ 1 daqiqa`, 12, band(d.nbl || 0, 45, 90, 30, 120, 12, 7, 2));
  add(B, `Ko'k bo'yoq suv bilan yuvildi`, 3, between('water', 'nbl', 'lug') ? 3 : 0);
  add(B, `Lyugol 20–30 soniya`, 10, st.lugOk ? band(d.lug || 0, 15, 40, 8, 60, 10, 6, 2) : 0);
  add(B, `Vezuvin 1–3 daqiqa`, 12, band(d.ves || 0, 60, 180, 40, 240, 12, 7, 2));
  add(B, `Yuvilib, quritildi`, 3, after('water', 'ves') ? 3 : 0);
  const C = `Mikroskopiya`;
  add(C, `Immersion yog' tomizildi`, 4, sl.oil ? 4 : 0);
  add(C, `100× immersion obyektivda ko'rildi`, 3, f.view100 ? 3 : 0);
  add(C, `Tasvir aniq fokuslandi`, 3, f.focused ? 3 : 0);
  const D = `Xulosa`;
  const truth = new Set([...(sl.smear || [])].filter(x => x !== 'bs'));
  const ans = new Set([...(S.answer || [])].filter(x => x !== 'bs'));
  const correct = [...ans].filter(x => truth.has(x)).length, wrong = [...ans].filter(x => !truth.has(x)).length;
  add(D, `Bakteriyalar to'g'ri aniqlandi`, 10, !S.answer ? 0 : wrong === 0 && correct === truth.size && truth.size ? 10 : wrong === 0 && correct ? 5 : 0);
  const E = `Xavfsizlik`;
  let safe = 5;
  if (v('fire')) safe -= 5;
  if (v('paperFire')) safe -= 3;
  if (v('dirtyLoop')) safe -= 2;
  if (v('waterLamp') || v('lampOn')) safe -= 2;
  add(E, `Texnika xavfsizligi qoidalariga rioya qilindi`, 5, safe);
  const total = Math.round(rows.reduce((a, r) => a + r.got, 0));
  return { rows, total, explain: explainNeisser(S.slide), truth: [...truth] };
}


// ---------------- 10-ish: Sil-Nilsen (Ziehl-Neelsen) usuli ----------------
// Surtma → filtr qog'oz → karbolli fuksin → alangada par hosil bo'lguncha 3 marta →
// qog'oz olinadi → 5% H2SO4 30 s → suv → metilen ko'ki → suv → quritish → immersion.
// Natija: kislotaga chidamli M. tuberculosis — qizil, boshqa flora va fon — ko'k.
export function ziehlStain(sl) {
  const hist = sl.hist || [];
  const d = {}, first = {};
  hist.forEach((h, i) => { d[h.r] = (d[h.r] || 0) + h.dur; if (first[h.r] === undefined) first[h.r] = i; });
  const steam = sl.steam || 0, boiled = !!sl.boiled;
  // par hosil qilish fuksinni hujayra mum-lipid qavatidan o'tkazadi
  const heat = boiled ? 0.35 : clamp(steam / 3, 0, 1);
  const paperOk = !!sl.paperUsed;
  const fx = clamp((d.cfuk || 0) / 45, 0, 1) * (0.25 + 0.75 * heat) * (paperOk ? 1 : 0.7);
  const acid = d.h2so4 || 0;
  // kislotaga chidamli: mikol kislotali qobiq fuksinni ushlab qoladi
  const retAF = fx * Math.exp(-Math.max(0, acid - 75) / 45);
  const retNF = fx * Math.exp(-acid / 11);
  const mb = clamp((d.mbl || 0) / 45, 0, 1);
  const mbOk = first.mbl !== undefined && (first.h2so4 === undefined || first.mbl > first.h2so4);
  return { d, first, steam, boiled, fx, acid, retAF, retNF, mb: mbOk ? mb : mb * 0.3, paperOk };
}
export function ziehlColors(sl, distorted) {
  const st = ziehlStain(sl);
  const U = [196, 196, 200], Rd = [196, 34, 54], Bl = [44, 74, 164];
  const one = ret => {
    let c = mix(U, Bl, Math.min(1, st.mb * (1 - ret) * 1.2));
    c = mix(c, Rd, ret);
    let a = 0.12 + 0.84 * Math.max(ret, st.mb * (1 - ret));
    if (distorted || st.boiled) c = mix(c, [110, 72, 38], 0.5);
    return { r: c[0] | 0, g: c[1] | 0, b: c[2] | 0, a };
  };
  const af = one(st.retAF), nf = one(st.retNF);
  return { mt: af, nf, bs: nf, sa: nf, ec: nf, kp: nf, cd: nf, dp: nf, bg: st.mb };
}
export function explainZiehl(sl) {
  const out = [];
  if (!sl) return [`Preparat tayyorlanmadi.`];
  if (sl.washedAway) out.push(`Surtma fiksatsiya qilinmagan — bakteriyalar yuvilib ketdi.`);
  if (sl.overheated) out.push(`Fiksatsiyada oynacha haddan tashqari qizdirildi — hujayralar kuyib, shakli buzildi.`);
  if (sl.clumped) out.push(!sl.degreased ? `Oynacha yog'sizlantirilmadi — surtma to'planib qoldi.` : `Fiziologik eritmasiz quruq surtma qilindi — kultura bir tekis yoyilmadi.`);
  if (!sl.smear) return out.length ? out : [`Oynachaga material surtilmadi.`];
  const st = ziehlStain(sl), d = st.d;
  if (!st.paperOk) out.push(`Surtma yuzasiga filtr qog'oz qo'yilmadi — fuksin qurib, cho'kma qoldiradi va bir tekis ta'sir qilmaydi.`);
  if (!d.cfuk) out.push(`Karbolli fuksin tomizilmadi — kislotaga chidamli bakteriyalar qizil rangga bo'yalmaydi.`);
  if (st.boiled) out.push(`Fuksin qaynab ketdi — bakteriyalar parchalandi. Alangada faqat par hosil bo'lguncha ushlab turish kerak.`);
  else if (!st.steam) out.push(`Preparat alangada isitilmadi — fuksin mikobakteriyaning mum-lipid qobig'idan o'ta olmadi.`);
  else if (st.steam < 3) out.push(`Alangada ${st.steam} marta isitildi (3 marta kerak) — fuksin to'liq singmadi.`);
  if (!d.h2so4) out.push(`5% H₂SO₄ bilan ishlov berilmadi — kislotaga chidamsiz bakteriyalar ham qizil qoldi (yolg'on musbat natija).`);
  else if (d.h2so4 < 18) out.push(`H₂SO₄ juda qisqa turdi (${fmt(d.h2so4)}) — kislotaga chidamsiz bakteriyalar rangsizlanmadi.`);
  else if (d.h2so4 > 75) out.push(`H₂SO₄ juda uzoq turdi (${fmt(d.h2so4)}) — kislotaga chidamli bakteriyalar ham fuksinni yo'qotdi (yolg'on manfiy natija).`);
  if (!d.mbl) out.push(`Metilen ko'ki tomizilmadi — fon va boshqa flora bo'yalmadi, kontrast yo'q.`);
  else if (d.mbl < 20) out.push(`Metilen ko'ki juda qisqa turdi (${fmt(d.mbl)}) — fon xira.`);
  if (!out.length) out.push(`To'g'ri bajarildi: ko'k fonda kislotaga chidamli M. tuberculosis — ingichka, biroz egilgan qizil tayoqchalar; qolgan flora ko'k rangda.`);
  return out;
}
export function scoreZiehl(S) {
  const sl = S.slide || { hist: [] };
  const f = S.f, v = k => S.viol.some(x => x.key === k);
  const st = ziehlStain(sl), d = st.d, hist = sl.hist || [];
  const idx = r => hist.map((h, i) => h.r === r ? i : -1).filter(i => i >= 0);
  const after = (a, b) => idx(a).some(i => idx(b).some(j => i > j));
  const band = (x, lo, hi, wlo, whi, full, part, any) => x >= lo && x <= hi ? full : x >= wlo && x <= whi ? part : x > 0 ? any : 0;
  const rows = [];
  const add = (group, text, max, got) => rows.push({ group, text, max, got: Math.max(0, Math.min(max, got)) });
  const A = `Surtma tayyorlash`;
  add(A, `Buyum oynachasi alangada yog'sizlantirildi`, 4, sl.degreased ? 5 : 0);
  add(A, `Balg'amdan surtma tayyorlandi`, 5, sl.smear ? (sl.clumped ? 2 : 5) : 0);
  add(A, `Probirka og'zi alangadan o'tkazildi`, 3, (f.tubeFlameOpen ? 1.5 : 0) + (f.tubeFlameClose ? 1.5 : 0));
  add(A, `Qovuzloq ishdan oldin va keyin cho'g'lantirildi`, 3, (f.loopSterile1 ? 1.5 : 0) + (f.loopSterileAfter ? 1.5 : 0));
  add(A, `Surtma quritilib, fiksatsiya qilindi`, 5, sl.fixed ? (sl.overheated ? 2 : 5) : 0);
  const B = `Sil-Nilsen usulida bo'yash`;
  add(B, `Bo'yash lotokdagi ko'prikchada bajarildi`, 2, hist.length && !v('bench') ? 2 : 0);
  add(B, `Surtma yuzasiga filtr qog'oz qo'yildi`, 7, st.paperOk ? 7 : 0);
  add(B, `Qog'oz ustiga karbolli fuksin tomizildi`, 6, d.cfuk ? (d.cfuk >= 30 ? 6 : 4) : 0);
  add(B, `Alangada par hosil bo'lguncha 3 marta ushlab turildi`, 10, st.boiled ? 2 : st.steam >= 3 ? 10 : st.steam * 2.5);
  add(B, `Fuksin qaynatilmadi`, 3, st.boiled ? 0 : 3);
  add(B, `Sovigandan keyin qog'oz olib tashlandi`, 3, sl.paperRemoved ? 3 : 0);
  add(B, `5% H₂SO₄ bilan 30 soniya ishlov berildi`, 10, band(d.h2so4 || 0, 25, 45, 18, 75, 10, 6, 2));
  add(B, `Suv bilan yaxshilab yuvildi`, 3, after('water', 'h2so4') ? 3 : 0);
  add(B, `Metilen ko'ki bilan qayta bo'yaldi`, 8, band(d.mbl || 0, 25, 120, 15, 180, 8, 5, 2));
  add(B, `Yuvilib, quritildi`, 3, after('water', 'mbl') ? 3 : 0);
  const C = `Mikroskopiya`;
  add(C, `Immersion yog' tomizildi`, 3, sl.oil ? 3 : 0);
  add(C, `100× immersion obyektivda ko'rildi`, 3, f.view100 ? 3 : 0);
  add(C, `Tasvir aniq fokuslandi`, 3, f.focused ? 3 : 0);
  const D = `Xulosa`;
  const truth = new Set([...(sl.smear || [])].filter(x => x !== 'bs'));
  const ans = new Set([...(S.answer || [])].filter(x => x !== 'bs'));
  const correct = [...ans].filter(x => truth.has(x)).length, wrong = [...ans].filter(x => !truth.has(x)).length;
  add(D, `Kislotaga chidamli bakteriyalar to'g'ri aniqlandi`, 11, !S.answer ? 0 : wrong === 0 && correct === truth.size && truth.size ? 11 : wrong === 0 && correct ? 5 : 0);
  const E = `Xavfsizlik`;
  let safe = 5;
  if (v('fire')) safe -= 5;
  if (v('paperFire')) safe -= 3;
  if (v('dirtyLoop')) safe -= 2;
  if (v('lampOn')) safe -= 2;
  add(E, `Texnika xavfsizligi qoidalariga rioya qilindi`, 5, safe);
  const total = Math.round(rows.reduce((a, r) => a + r.got, 0));
  return { rows, total, explain: explainZiehl(S.slide), truth: [...truth] };
}
