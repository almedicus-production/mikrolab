// Serologik reaksiyalar — 12-ish: kengaytirilgan aglyutinatsiya (Vidal) reaksiyasi
// Bemor qon zardobidagi noma'lum antitelalar ma'lum antigenlar (diagnostikumlar) yordamida aniqlanadi.

export const VID_DIL = [50, 100, 200, 400, 800];      // 1-5 probirka; 6-chisi — antigen nazorati
export const VID_N = 6;
export const VID_ROWS = [
  { key: 'ty', ag: 'dg_ty', label: `Qorin tifi (O)`, dis: `Qorin tifi` },
  { key: 'pa', ag: 'dg_pa', label: `Paratif A`, dis: `Paratif A` },
  { key: 'pb', ag: 'dg_pb', label: `Paratif B`, dis: `Paratif B` },
];
export const DIAG_TITER = 200;                         // diagnostik titr: 1:200 va undan yuqori
export const fmtDil = i => `1:${VID_DIL[i]}`;

const CASES = [
  { d: 'ty', T: 400, note: `o'tkir qorin tifi` },
  { d: 'ty', T: 800, note: `o'tkir qorin tifi` },
  { d: 'pa', T: 400, note: `paratif A` },
  { d: 'pb', T: 200, note: `paratif B` },
  { d: 'ty', T: 100, note: `emlangan yoki o'tkazgan (anamnestik titr)` },
  { d: null, T: 0, note: `sog'lom` },
];
export const newVidalCase = () => ({ ...CASES[(Math.random() * CASES.length) | 0] });

// Bitta probirkadagi aglyutinatsiya darajasi: 0 (−) … 4 (++++)
export function vidIntensity(cs, rowKey, i) {
  if (i === VID_N - 1) return 0;                       // nazorat probirkasi — har doim manfiy
  const dil = VID_DIL[i];
  if (cs.d === rowKey && cs.T) {
    const k = VID_DIL.indexOf(cs.T), diff = k - i;
    if (diff >= 1) return 4;
    if (diff === 0) return 3;
    if (diff === -1) return 2;
    if (diff === -2) return 1;
    return 0;
  }
  // guruhli (nospetsifik) aglyutinatsiya: umumiy O-antigenlar hisobiga faqat kuchsiz suyultirishda
  if (cs.d && dil <= 100) return dil === 50 ? 2 : 1;
  if (!cs.d && dil === 50) return 1;
  return 0;
}
// Qatorning haqiqiy titri: 3+ yoki 4+ bergan eng yuqori suyultirish (yo'q bo'lsa 0)
export function vidRowTiter(cs, rowKey) {
  let t = 0;
  for (let i = 0; i < VID_N - 1; i++) if (vidIntensity(cs, rowKey, i) >= 3) t = VID_DIL[i];
  return t;
}
export function vidVerdict(cs) {
  let best = null, bt = 0;
  VID_ROWS.forEach(r => { const t = vidRowTiter(cs, r.key); if (t > bt) { bt = t; best = r; } });
  return bt >= DIAG_TITER ? { key: best.key, dis: best.dis, titer: bt } : { key: 'neg', dis: `Manfiy (diagnostik titrdan past)`, titer: bt };
}
export const VID_ANSWERS = [...VID_ROWS.map(r => ({ key: r.key, label: r.dis })), { key: 'neg', label: `Manfiy` }];

// ---- Agglyutinoskop ko'rinishi: probirka tubidagi cho'kma va suyuqlik tiniqligi ----
export function drawVidal(g, S, W, H) {
  const cs = S.vidCase, V = S.vid || {}, done = S.vid?.incubH >= 18;
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#0d1114'; g.fillRect(0, 0, W, H);
  const padL = 112, padT = 54, cw = (W - padL - 24) / VID_N, tw = Math.min(46, cw - 10), th = (H - padT - 30) / 3 - 30;
  g.font = '600 15px system-ui, sans-serif'; g.textBaseline = 'middle';
  for (let i = 0; i < VID_N; i++) {
    g.fillStyle = '#9fb0bb'; g.textAlign = 'center';
    g.fillText(i === VID_N - 1 ? `nazorat` : fmtDil(i), padL + cw * i + cw / 2, 26);
  }
  VID_ROWS.forEach((row, ri) => {
    const y0 = padT + ri * (th + 30);
    g.fillStyle = '#cfe0ea'; g.textAlign = 'left';
    g.fillText(row.label, 10, y0 + th / 2);
    for (let i = 0; i < VID_N; i++) {
      const x = padL + cw * i + cw / 2, inten = done ? vidIntensity(cs, row.key, i) : 0;
      const filled = (V.rows?.[ri]?.filled ?? 0) > i || V.rows?.[ri]?.ag;
      // probirka
      g.save();
      g.beginPath();
      g.moveTo(x - tw / 2, y0 + 6); g.lineTo(x - tw / 2, y0 + th - tw / 2);
      g.arc(x, y0 + th - tw / 2, tw / 2, Math.PI, 0, true); g.lineTo(x + tw / 2, y0 + 6);
      g.closePath();
      g.clip();
      // suyuqlik: aglyutinatsiya kuchli bo'lsa ustki qavat tiniqlashadi
      const clear = inten / 4;
      const lg = g.createLinearGradient(0, y0 + 10, 0, y0 + th);
      lg.addColorStop(0, `rgba(205,222,232,${0.30 - 0.20 * clear})`);
      lg.addColorStop(1, `rgba(205,222,232,${0.34 - 0.10 * clear})`);
      g.fillStyle = lg; g.fillRect(x - tw / 2, y0 + 10, tw, th);
      if (inten > 0) {
        // "ipir-ipir" — tubidagi donador cho'kma
        const cy = y0 + th - tw / 2 - 2, rad = tw / 2 - 2;
        const sg = g.createRadialGradient(x, cy, 0, x, cy, rad * (0.5 + 0.5 * clear));
        sg.addColorStop(0, `rgba(226,214,176,${0.35 + 0.5 * clear})`); sg.addColorStop(1, 'rgba(226,214,176,0)');
        g.fillStyle = sg; g.beginPath(); g.arc(x, cy, rad, 0, 7); g.fill();
        let sd = (ri * 97 + i * 31 + 7) % 1000, rnd = () => (sd = (sd * 1103515245 + 12345) % 2147483648) / 2147483648;
        for (let k = 0; k < 20 + inten * 55; k++) {
          const a = rnd() * 6.283, r2 = Math.sqrt(rnd()) * rad * (0.45 + 0.55 * clear);
          g.fillStyle = `rgba(236,226,192,${0.25 + 0.5 * rnd() * clear})`;
          g.fillRect(x + Math.cos(a) * r2, cy + Math.sin(a) * r2 * 0.55, 1 + inten * 0.5, 1 + inten * 0.5);
        }
      }
      g.restore();
      // shisha
      g.strokeStyle = filled || done ? 'rgba(190,214,228,0.55)' : 'rgba(150,170,184,0.3)'; g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x - tw / 2, y0 + 6); g.lineTo(x - tw / 2, y0 + th - tw / 2);
      g.arc(x, y0 + th - tw / 2, tw / 2, Math.PI, 0, true); g.lineTo(x + tw / 2, y0 + 6);
      g.stroke();
      // tanlangan titr
      if (S.vidAns?.rows?.[ri] === i) {
        g.strokeStyle = '#2ec4e8'; g.lineWidth = 3;
        g.strokeRect(x - tw / 2 - 5, y0 + 1, tw + 10, th + 6);
      }
      if (done) {
        g.fillStyle = inten >= 3 ? '#8fe3b0' : inten > 0 ? '#e8cf8a' : '#78858d';
        g.textAlign = 'center'; g.font = '700 13px system-ui, sans-serif';
        g.fillText(inten ? '+'.repeat(inten) : '−', x, y0 + th + 14);
        g.font = '600 15px system-ui, sans-serif';
      }
    }
  });
  return { padL, cw, padT, th, rowH: th + 30 };
}
export function vidHit(x, y, lay) {
  const ri = Math.floor((y - lay.padT + 8) / lay.rowH), i = Math.floor((x - lay.padL) / lay.cw);
  if (ri < 0 || ri > 2 || i < 0 || i >= VID_N) return null;
  if (y - (lay.padT + ri * lay.rowH) > lay.th + 20) return null;
  return { ri, i };
}

export function scoreVidal(S) {
  const rows = [], f = S.f, v = k => S.viol.some(x => x.key === k), cs = S.vidCase, V = S.vid || { rows: [] };
  const add = (group, text, max, got) => rows.push({ group, text, max, got: Math.max(0, Math.min(max, got)) });
  const ex = [], R = V.rows || [];
  const salin = R.filter(r => r && r.salin).length, dil = R.filter(r => r && r.diluted).length, ag = R.filter(r => r && r.ag).length;
  const A = `Qatorni tayyorlash`;
  add(A, `Uch qator 6 tadan probirka fiziologik eritma bilan to'ldirildi`, 12, salin * 4);
  add(A, `1-probirkaga 4,9 ml, qolganlariga 1 ml dan quyildi`, 6, salin === 3 ? 6 : salin * 2);
  const B = `Suyultirish`;
  add(B, `Zardobdan 0,1 ml olinib 1:50 ishchi suyultirish hosil qilindi`, 12, dil * 4);
  add(B, `1:800 gacha ketma-ket suyultirildi, 5-probirkadan 1 ml to'kib tashlandi`, 10, dil === 3 ? 10 : dil * 3);
  add(B, `Har qatorga yangi steril pipetka ishlatildi`, 6, v('pipReuse') ? 0 : dil ? 6 : 0);
  add(B, `6-probirka nazorat sifatida zardobsiz qoldirildi`, 6, dil && !v('ctrlSerum') ? 6 : 0);
  const C = `Antigen`;
  add(C, `Har bir qatorga 0,1 ml dan diagnostikum tomizildi`, 12, ag * 4);
  add(C, `Diagnostikumlar o'z qatoriga to'g'ri taqsimlandi`, 8, v('wrongAg') ? 0 : ag === 3 ? 8 : ag * 2);
  add(`Inkubatsiya`, `37°C da 18–24 soat`, 8, V.incubH >= 18 && V.incubH <= 26 ? 8 : V.incubH >= 12 ? 4 : 0);
  const D = `Natija`;
  const ans = S.vidAns || {}, truth = vidVerdict(cs);
  let tOk = 0;
  VID_ROWS.forEach((r, ri) => {
    const real = vidRowTiter(cs, r.key), picked = ans.rows?.[ri] != null ? VID_DIL[ans.rows[ri]] : 0;
    if (picked === real) tOk++;
  });
  const valid = ag === 3 && V.incubH >= 12;     // reaksiya haqiqatda qo'yilgan bo'lsa
  add(D, `Har qatorning titri agglyutinoskopda to'g'ri aniqlandi`, 10, valid && S.vidAns ? tOk * 10 / 3 : 0);
  add(D, `Xulosa to'g'ri${S.vidAns ? ` (${truth.dis}${truth.titer ? `, titr 1:${truth.titer}` : ''})` : ''}`, 10, valid && ans.verdict === truth.key ? 10 : 0);
  const sum = rows.reduce((a, r) => a + r.got, 0);
  if (!salin) ex.push(`Probirkalarga fiziologik eritma quyilmadi — suyultirish qatorini hosil qilib bo'lmaydi.`);
  if (v('pipReuse')) ex.push(`Bitta pipetka bir necha qatorda ishlatildi — zardob va diagnostikum aralashib, soxta musbat natija beradi.`);
  if (v('ctrlSerum')) ex.push(`Nazorat probirkasiga ham zardob tushdi — endi u antigen nazorati bo'lolmaydi.`);
  if (v('wrongAg')) ex.push(`Diagnostikum noto'g'ri qatorga tomizildi — qaysi antigen bilan reaksiya ketganini aytib bo'lmaydi.`);
  ex.push(`Natija: ${truth.key === 'neg' ? `diagnostik titr yo'q (eng yuqori 1:${truth.titer || 50} gacha)` : `${truth.dis}, titr 1:${truth.titer}`}. Bemor holati — ${cs.note}.`);
  ex.push(`Aglyutinatsiya kuchi 4+ va 3+ musbat, 2+ va undan past manfiy hisoblanadi. Diagnostik titr 1:${DIAG_TITER} va undan yuqori; nazorat probirkasida aglyutinatsiya bo'lmasligi shart.`);
  return { rows, total: Math.round(sum), explain: ex, truth: [] };
}

// ---------------- 13-ish: Askoli halqali termopretsipitatsiya reaksiyasi ----------------
// Kuydirgi (B. anthracis) antigenini aniqlash: probirkadagi pretsipitatsiyalovchi zardob ustiga
// teri termoekstrakti devor bo'ylab asta qatlanadi. Mos kelsa chegarada oq halqa hosil bo'ladi.
export const ASC_RING_T = 120;        // halqa hosil bo'lish vaqti (s)
export const ASC_LATE_T = 900;        // bundan keyin nospetsifik loyqalanish boshlanadi
export const ASC_CASES = [
  { ag: true, note: `teri namunasida kuydirgi antigeni bor` },
  { ag: true, note: `teri namunasida kuydirgi antigeni bor` },
  { ag: false, note: `namunada kuydirgi antigeni yo'q` },
];
export const newAscCase = () => ({ ...ASC_CASES[(Math.random() * ASC_CASES.length) | 0] });
export const ASC_TUBES = [{ base: 'serum', label: `1 — zardob (AT)` }, { base: 'nacl', label: `2 — nazorat (fiz. eritma)` }];
export const ASC_ANSWERS = [{ key: 'pos', label: `Musbat — kuydirgi antigeni bor` }, { key: 'neg', label: `Manfiy` }];

// Probirkadagi halqa kuchi: 0…1 (0 — halqa yo'q)
export function ascRing(S, i) {
  const t = S.asc?.tubes[i];
  if (!t || !t.layered || t.mixed) return 0;
  const age = S.time - t.layerT;
  if (age < ASC_RING_T) return 0;
  if (t.base !== 'serum') return 0;             // nazorat probirkasida halqa bo'lmaydi
  if (!S.ascCase.ag) return 0;                  // antigen yo'q — reaksiya ketmaydi
  return Math.min(1, 0.45 + (age - ASC_RING_T) / 260);
}
export const ascTruth = S => (S.ascCase.ag ? 'pos' : 'neg');

export function drawAscoli(g, S, W, H) {
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#0d1114'; g.fillRect(0, 0, W, H);
  const tw = 86, th = H - 130, x0 = W / 2 - 130;
  ASC_TUBES.forEach((tt, i) => {
    const t = S.asc.tubes[i], x = x0 + i * 260, y = 54, ring = ascRing(S, i);
    g.save();
    g.beginPath();
    g.moveTo(x - tw / 2, y); g.lineTo(x - tw / 2, y + th - tw / 2);
    g.arc(x, y + th - tw / 2, tw / 2, Math.PI, 0, true); g.lineTo(x + tw / 2, y);
    g.closePath(); g.clip();
    const lvl = y + th * 0.42;                   // ikki qavat chegarasi
    if (t.base) { g.fillStyle = t.base === 'serum' ? 'rgba(226,214,170,0.5)' : 'rgba(205,222,232,0.34)'; g.fillRect(x - tw / 2, lvl, tw, th); }
    if (t.layered) {
      g.fillStyle = t.mixed ? 'rgba(214,210,186,0.44)' : 'rgba(198,206,186,0.38)';
      g.fillRect(x - tw / 2, y, tw, t.mixed ? th : lvl - y);
    }
    if (ring > 0) {
      const rg = g.createLinearGradient(0, lvl - 14, 0, lvl + 14);
      rg.addColorStop(0, 'rgba(248,246,238,0)'); rg.addColorStop(0.5, `rgba(252,251,245,${0.65 + 0.35 * ring})`); rg.addColorStop(1, 'rgba(248,246,238,0)');
      g.fillStyle = rg; g.fillRect(x - tw / 2, lvl - 14, tw, 28);
      g.fillStyle = `rgba(255,255,255,${0.75 + 0.25 * ring})`; g.fillRect(x - tw / 2, lvl - 2.5, tw, 5);
    } else if (t.layered && !t.mixed) {
      g.strokeStyle = 'rgba(190,206,216,0.35)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x - tw / 2, lvl); g.lineTo(x + tw / 2, lvl); g.stroke();
    }
    g.restore();
    g.strokeStyle = 'rgba(190,214,228,0.5)'; g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x - tw / 2, y); g.lineTo(x - tw / 2, y + th - tw / 2);
    g.arc(x, y + th - tw / 2, tw / 2, Math.PI, 0, true); g.lineTo(x + tw / 2, y);
    g.stroke();
    g.fillStyle = '#cfe0ea'; g.font = '600 15px system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText(tt.label, x, H - 46);
    if (t.mixed) { g.fillStyle = '#e8cf8a'; g.font = '700 14px system-ui, sans-serif'; g.fillText(`qavatlar aralashgan`, x, H - 22); }
  });
  // Qaerga qarash kerakligini ko'rsatuvchi belgi: ikki qavat chegarasi
  const lvl = 54 + (H - 130) * 0.42, xa = x0 - tw / 2 - 12;
  g.strokeStyle = '#2ec4e8'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(xa - 46, lvl); g.lineTo(xa, lvl); g.lineTo(xa - 7, lvl - 5); g.moveTo(xa, lvl); g.lineTo(xa - 7, lvl + 5); g.stroke();
  g.fillStyle = '#2ec4e8'; g.font = '700 13px system-ui, sans-serif'; g.textAlign = 'left';
  g.fillText(`chegara`, xa - 46, lvl - 14);
  // Halqa hali shakllanmagan bo'lsa — qancha kutish kerakligi
  const t0 = S.asc.tubes[0];
  if (t0 && t0.layered && !t0.mixed) {
    const age = Math.max(0, S.time - t0.layerT);
    if (age < ASC_RING_T) {
      const sec = Math.ceil(ASC_RING_T - age);
      g.fillStyle = '#e8cf8a'; g.font = '700 13px system-ui, sans-serif'; g.textAlign = 'center';
      g.fillText(`Halqa shu chegarada hosil bo'ladi — yana ${sec} s kuting (20× bilan tezlashtiring)`, W / 2, H - 6);
    }
  }
  return true;
}

export function scoreAscoli(S) {
  const rows = [], f = S.f, v = k => S.viol.some(x => x.key === k), A = S.asc || { tubes: [] };
  const add = (group, text, max, got) => rows.push({ group, text, max, got: Math.max(0, Math.min(max, got)) });
  const ex = [], T = A.tubes || [], t0 = T[0] || {}, t1 = T[1] || {};
  const P = `Probirkalarni tayyorlash`;
  add(P, `1-probirkaga pretsipitatsiyalovchi zardob olindi`, 10, t0.base === 'serum' ? 10 : 0);
  add(P, `2-probirkaga nazorat sifatida fiziologik eritma olindi`, 10, t1.base === 'nacl' ? 10 : 0);
  const Q = `Qavatlantirish`;
  add(Q, `1-probirka 45° qiyalatilib, termoekstrakt devor bo'ylab asta qo'yildi`, 25, t0.layered ? (t0.mixed ? 5 : 25) : 0);
  add(Q, `Nazorat probirkasida ham xuddi shunday qavatlantirildi`, 25, t1.layered ? (t1.mixed ? 5 : 25) : 0);
  add(Q, `Probirkalar asta vertikal holatga keltirildi`, 10, T.filter(t => t && t.upright && !t.mixed).length * 5);
  const R = `Natija`;
  const ring = ascRing(S, 0), ans = S.ascAns || {};
  const ok = t0.layered && t1.layered;           // ikkala probirka ham qo'yilgan bo'lsa
  add(R, `Halqa 2–5 daqiqadan keyin to'g'ri baholandi`, 10,
    ok && ans.verdict ? (ans.readT != null && ans.readT >= ASC_RING_T ? 10 : 4) : 0);
  add(R, `Xulosa to'g'ri`, 10, ok && ans.verdict === ascTruth(S) ? 10 : 0);
  if (!t1.base) ex.push(`Nazorat probirkasi qo'yilmadi — halqaning o'ziga xosligini isbotlab bo'lmaydi.`);
  if (t0.mixed || t1.mixed) ex.push(`Termoekstrakt tez quyilib, zardob bilan aralashib ketdi — chegara yo'qoladi va halqa hosil bo'lmaydi. Probirkani 45° qiyalatib, Paster pipetkasini devorga tiragan holda asta tomiziladi.`);
  if (v('pipReuse')) ex.push(`Bitta pipetka bilan ham zardob, ham antigen olindi — reagentlar aralashib, natija ishonchsiz bo'ladi.`);
  if (ans.readT != null && ans.readT < ASC_RING_T) ex.push(`Natija juda erta (${Math.round(ans.readT)} s) o'qildi — halqa 2 daqiqadan keyin ko'rinadi, shuning uchun soxta manfiy javob olinadi.`);
  if (ans.readT > ASC_LATE_T) ex.push(`Natija juda kech o'qildi — 15 daqiqadan keyin nospetsifik loyqalanish paydo bo'lib, natijani buzadi.`);
  ex.push(`Haqiqiy holat: ${S.ascCase.note}. ${S.ascCase.ag ? `Zardob (antitelo) va termoekstrakt (antigen) chegarasida oq pretsipitat halqasi hosil bo'ladi; nazoratda halqa bo'lmaydi.` : `Ikkala probirkada ham halqa yo'q — reaksiya manfiy.`}`);
  ex.push(`Askoli reaksiyasi teri, jun, go'sht namunalaridagi kuydirgi antigenini aniqlashda qo'llanadi: antigen qaynatib, filtrlab olinadi, shuning uchun u termobardosh.`);
  return { rows, total: rows.reduce((a, r) => a + r.got, 0), explain: ex, truth: [] };
}
