// Kirish sahifasi: 1) loyiha pasporti, 2) mashqlar va yozma yo'riqnoma, 3) bajarish va baholash

// Pasport. Bo'sh ('') qiymatlar sahifada «kiritiladi» deb ko'rinadi — ma'lumot kelganda shu yerga yoziladi.
const PASSPORT = [
  [`Loyiha nomi`, `MikroLab — virtual mikrobiologiya laboratoriyasi`],
  [`Fan`, `Mikrobiologiya`],
  [`Kimlar uchun`, `Tibbiyot oliygohi talabalari`],
  [`Shakli`, `Brauzerda ishlaydigan 3D laboratoriya, o'rnatish talab qilinmaydi`],
  [`Tarkibi`, `12 ta amaliy ish, mashq va imtihon rejimlari, natijalar jurnali`],
  [`Loyiha asoschisi va yaratuvchisi`, `Xazratkulov Muhammadali`], [`Ilmiy rahbar`, `Ozodbek Ilhomovich Ergashev`],
  [`Muassasa`, `Kimyo International University in Tashkent (KIUT)`], [`Yil`, `2026`],
];

// Har bir ishning qisqa nazariyasi (kafedra tasdig'idan o'tkazilishi kerak)
const THEORY = {
  gram: `Gram usuli bakteriyalarni hujayra devori tuzilishiga ko'ra ikki guruhga ajratadi. Gram musbat bakteriyalarning qalin peptidoglikan qavati genstian binafsha–yod birikmasini spirtdan keyin ham saqlab qoladi va binafsha rangda qoladi. Gram manfiy bakteriyalar rangsizlanib, fuksin bilan qizil-pushti bo'yaladi.`,
  burri: `Kapsula oddiy bo'yoqlar bilan deyarli bo'yalmaydi. Burri–Gins usulida tush qora fon beradi, bakteriya tanasi fuksin bilan qizil bo'yaladi, kapsula esa ular orasida rangsiz hoshiya bo'lib ko'rinadi.`,
  neisser: `Volyutin donachalari — bakteriya hujayrasida to'planadigan polifosfat zaxirasi. Neysser usulida ular to'q ko'k, hujayra tanasi sariq-jigarrang bo'yaladi. Bu belgi difteriya qo'zg'atuvchisini tanishda ahamiyatli.`,
  ziehl: `Sil tayoqchasining devorida mikol kislotalari ko'p, shuning uchun u oddiy usulda yomon bo'yaladi. Qizdirib karbolli fuksin bilan bo'yalgach, kislota ham uni rangsizlantira olmaydi: kislotaga chidamli bakteriyalar qizil, qolganlari ko'k ko'rinadi.`,
  culture: `Shtrix usulida ekishda qovuzloqdagi bakteriyalar soni sektordan sektorga kamayib boradi va oxirgi sektorda alohida koloniyalar hosil bo'ladi. Bitta koloniya bitta hujayradan o'sgan deb hisoblanadi, undan toza kultura ajratiladi.`,
  abx: `Disk-diffuziya usulida antibiotik diskdan agarga tarqaladi. Bakteriya sezgir bo'lsa, disk atrofida o'sish to'xtagan zona hosil bo'ladi. Zona diametri jadval bilan solishtirilib, sezgir, oraliq yoki chidamli deb baholanadi.`,
  biochem: `Katalaza vodorod peroksidni suv va kislorodga parchalaydi (pufakchalar chiqadi) — stafilokokklarni streptokokklardan ajratishda ishlatiladi. Oksidaza testida ferment reaktivni oksidlab, rangini o'zgartiradi.`,
  lyso: `Lizotsim — so'lak va boshqa suyuqliklardagi tabiiy himoya fermenti, u bakteriya devoridagi peptidoglikanni parchalaydi. M. lysodeikticus unga juda sezgir: disk atrofida o'sish to'xtagan zona qancha katta bo'lsa, faollik shuncha yuqori.`,
  phage: `Bakteriofag — bakteriyani zararlaydigan virus. Gazonda har bir faol fag zarrasi bitta shaffof dog' (negativ koloniya) hosil qiladi. Dog'lar soni va suyultirish darajasidan 1 ml dagi fag zarralari soni (titr) hisoblanadi.`,
  vidal: `Vidal reaksiyasida bemor zardobidagi antitanalar ma'lum diagnostikum bilan agglyutinatsiya beradi. Zardob ketma-ket suyultiriladi; reaksiya kuzatilgan eng yuqori suyultirish titr hisoblanadi va ich terlama hamda paratiflarni tashxislashda ishlatiladi.`,
  ascoli: `Askoli reaksiyasi kuydirgi antigenini teri va jun xomashyosida aniqlaydi. Termoekstrakt pretsipitatsiyalovchi zardob ustiga qatlanganda, antigen bo'lsa, chegarada oq halqa paydo bo'ladi.`,
  cand: `Candida — achitqisimon zamburug'. Gram usulida u bakteriyalardan ancha yirik, gram musbat oval hujayralar bo'lib ko'rinadi; kurtaklanish va psevdomitseliy faol ko'payayotganini ko'rsatadi.`,
};
const SAFETY = [`Spirtli idishni yonib turgan spirtovkaga yaqinlashtirmang.`, `Qovuzloqni ishdan oldin va keyin cho'g'lantiring.`, `Ishlatilgan asboblarni dezinfeksiya eritmasiga tashlang.`, `Ish tugagach spirtovkani qalpoqcha bilan o'chiring.`];

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function initStart({ LABS, pick }) {
  $('tabAbout').innerHTML = `<div class="isheet glass"><h2>Loyiha pasporti</h2>
    <p>MikroLab talabaga mikrobiologiya amaliy ishlarini xavfsiz sharoitda, istalgancha takrorlab o'rganish imkonini beradi.</p>
    <dl>${PASSPORT.map(([k, v]) => `<dt>${k}</dt><dd${v ? '' : ' class="empty"'}>${v ? esc(v) : 'kiritiladi'}</dd>`).join('')}</dl></div>
    <button class="pill next" data-go="guide">Mashqlar va yo'riqnoma</button>`;

  const load = async l => { const m = await l.mod(); return m.default || m; };
  const body = lab => `<h4>Maqsad</h4><p>${esc(lab.task)}</p><h4>Qisqa nazariya</h4><p>${esc(THEORY[lab.id] || '')}</p>
    <h4>Bajarish tartibi</h4><ol>${lab.steps.map(s => `<li>${esc(s[0])}</li>`).join('')}</ol>`;
  const no = l => parseInt(l.short, 10);
  const sorted = [...LABS].sort((a, b) => no(a) - no(b));
  $('tabGuide').innerHTML = `<div class="isheet glass"><h2>Mashqlar va yozma yo'riqnoma</h2>
    <p>Ishni tanlang: maqsadi, nazariyasi va bajarish tartibi ochiladi.</p>
    ${sorted.map(l => `<details data-id="${l.id}"><summary>${l.short}</summary><div></div></details>`).join('')}
    <h3>Umumiy xavfsizlik qoidalari</h3><ul>${SAFETY.map(s => `<li>${s}</li>`).join('')}</ul></div>
    <button class="pill glass" id="btnPrint">Yo'riqnomani chop etish</button>`;
  $('tabGuide').querySelectorAll('details').forEach(d => d.addEventListener('toggle', async () => {
    const box = d.lastElementChild; if (!d.open || box.childElementCount) return;
    box.textContent = 'Yuklanmoqda…';
    try { const lab = await load(LABS.find(l => l.id === d.dataset.id)); box.innerHTML = body(lab) + `<button class="pill next">Shu ishni bajarish</button>`; }
    catch (e) { console.error(e); box.textContent = `Yuklab bo'lmadi. Yopib qayta oching.`; return; }
    box.querySelector('.next').onclick = async () => { show('run'); await pick(d.dataset.id); };
  }));
  $('btnPrint').onclick = async () => {
    const labs = await Promise.all(sorted.map(load));
    const page = document.createElement('div'); page.className = 'print guidePrint';
    page.innerHTML = `<h1>MikroLab — yozma yo'riqnoma</h1>` + labs.map(l => `<section><h2>${l.no}. ${esc(l.title)}</h2>${body(l)}</section>`).join('');
    document.body.appendChild(page); addEventListener('afterprint', () => page.remove(), { once: true }); print();
  };

  function show(name) {
    document.querySelectorAll('#tabs button').forEach(b => { const on = b.dataset.tab === name; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    document.querySelectorAll('#start .tab').forEach(t => t.hidden = t.dataset.tab !== name);
    $('start').scrollTop = 0;
  }
  document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => show(b.dataset.tab));
  $('start').addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) show(g.dataset.go); });
  show('about');
}
