# Zerikma

Stol atrofida o‘tirib don-donzik (tosh-qaychi-qog‘oz) o‘ynaladigan 3D brauzer o‘yini. Yutgan odam tiyin oladi, tiyinga jihoz sotib olib, raqibning boshiga uradi. Sog‘lig‘i tugagan o‘yinchining boshi yoriladi va o‘yin tugaydi. O‘yin birinchi shaxsda ko‘rinadi: o‘z qo‘lingiz stolda, raqib ro‘parangizda.

## Kompyuterda ishga tushirish

[Node.js](https://nodejs.org) 20 yoki undan yangisi kerak.

```bash
cd zerikma
npm install
npm start
```

Brauzerda `http://localhost:3000` ni oching. Boshqa port kerak bo‘lsa: `PORT=8080 npm start`.

Bir xil Wi-Fi dagi telefon ham kira oladi: `http://KOMPYUTER-IP:3000` (masalan `http://192.168.1.20:3000`).

## O‘yin turlari

- **Onlayn raqib topish** — kim birinchi kirsa, o‘sha bilan juftlaydi.
- **Xona ochish** — 4 belgili kod yoki havolani do‘stlarga yuborasiz. Stolga 2–4 kishi o‘tiradi, bo‘sh joyga bot qo‘shsa bo‘ladi.
- **Bot bilan** (1 yoki 3 bot) — server kerak emas.

## Do‘stlar internetdan kirishi uchun

Onlayn o‘yinga doim ishlab turadigan Node server kerak. GitHub Pages kabi oddiy sayt xostingida faqat bot bilan o‘ynaladi.

**Render, Railway yoki shunga o‘xshash xizmat:**

1. Repozitoriyni GitHub’dan ulang va yangi *Web Service* oching.
2. Root directory: `zerikma`
3. Build command: `npm install --omit=dev`
4. Start command: `npm start`

Port `PORT` o‘zgaruvchisidan olinadi, HTTPS va WebSocket (`/ws`) alohida sozlanmaydi. Xizmat bergan havolani do‘stlaringizga yuborasiz. Xonalar server xotirasida turadi, shuning uchun **bitta nusxa (instance)** ishlating; server qayta yoqilsa, ketayotgan o‘yinlar yo‘qoladi.

**O‘z serveringizda (VPS):** `npm install --omit=dev`, so‘ng `PORT=3000 npm start` ni systemd yoki pm2 orqali doimiy ishlating. Oldiga nginx qo‘ysangiz, `/ws` uchun `Upgrade` va `Connection` sarlavhalarini o‘tkazing.

**Sahifa GitHub Pages’da, server boshqa joyda:** `config.js` ga server manzilini yozing, masalan `window.ZERIKMA_SERVER = 'wss://zerikma.onrender.com/ws'`.

## Qoidalar

Har kim 2 tiyin va 100 sog‘liq bilan boshlaydi. Yutgan 3 tiyin oladi, ketma-ket yutsa yana 1 tiyin. Durangda hech kim hech narsa olmaydi. Tanlashga 15, jihoz olishga 20 soniya beriladi.

| Jihoz | Narxi | Zarbasi |
|---|---|---|
| Chertish | tekin | 6 |
| Gazeta | 1 | 10 |
| Rezina tovuq | 2 | 14 |
| Tova | 3 | 19 |
| Bolg‘a | 4 | 24 |
| Bolta | 5 | 30 |
| Arra | 6 | 36 |
| Tarvuz | 8 | 48 |

## Yangi jihoz qo‘shish

1. `src/shared/rules.js` dagi `ITEMS` ga bitta qator qo‘shing (nomi, narxi, zarbasi, harakati, tovushi). Shuning o‘zi yetadi: jihoz oddiy tayoq ko‘rinishida ishlaydi.
2. O‘z ko‘rinishi bo‘lsin desangiz, `src/client/props.js` dagi `BUILD` ga shu `id` bilan model yozing.

## Papkalar

- `src/shared/` — qoidalar, o‘yin mantig‘i va bot (server ham, brauzer ham ishlatadi)
- `server/` — sayt va WebSocket serveri; tanlov, tiyin va zarbalarni server hisoblaydi
- `src/client/` — 3D sahna, qahramonlar, tovush, interfeys
- `assets/`, `vendor/` — modellar, three.js va shriftlar ([litsenziyalar](assets/LICENSE.md))

```bash
npm test         # qoidalar va server testlari
npm run vendor   # npm dagi three.js/shriftlarni vendor/ ga yangilash
```
