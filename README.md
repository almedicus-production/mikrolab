# MikroLab — virtual mikrobiologiya laboratoriyasi

Brauzerda ishlaydigan 3D mikrobiologiya laboratoriyasi. Talaba haqiqiy laboratoriyadagi kabi
jihozlarga tegib ish bajaradi, xatolari oqibati bilan ko'rsatiladi va ish 100 ballik tizimda baholanadi.

## Laboratoriya ishlari

| № | Ish |
|---|-----|
| 1–2 | Surtma tayyorlash va Gram usulida bo'yash |
| 3 | Kapsulani Burri–Gins usulida bo'yash |
| 4 | Volyutin donachalarini Neysser usulida bo'yash |
| 5–6 | Sof kultura ajratish, ekish usullari va kultural xususiyatlar |
| 7 | Katalaza va oksidaza fermentlari |
| 8 | Antibiotiklarga sezgirlikni disk usulida aniqlash |
| 9 | T4 bakteriofagi titrini qatlamli agar usulida aniqlash |
| 10 | Sil-Nilson usulida bo'yash (sil tayoqchasi) |
| 11 | So'lakda lizotsim faolligi |
| 12 | Kengaytirilgan aglyutinatsiya (Vidal) reaksiyasi |
| 13 | Askoli halqali termopretsipitatsiya reaksiyasi |
| 19 | Kandidamikoz — zamburug' surtmasi va mikroskopiya |

## Imkoniyatlari

- Haqiqiy 3D stol: spirtovka, qovuzloq, buyum oynachalari, bo'yoqlar, termostat, mikroskop, Petri kosachalari
- Sensorli monitor uchun: sichqonchasiz, ikki marta tegish bilan boshqarish
- Mikroskop: 10×/40×/100× immersion, makro/mikro fokus, diafragma, maydonni surish
- Bo'yash kimyosi vaqtga bog'liq modellashtirilgan (spirt bilan rangsizlantirish, haddan tashqari qizdirish va h.k.)
- Mashq va imtihon rejimlari
- O'qituvchi uchun jurnal: natijalar, CSV ga eksport, chop etish

## Ishga tushirish

Oddiy statik sayt — hech qanday o'rnatish kerak emas. Mahalliy sinash uchun:

```
python -m http.server 8780
```

so'ng brauzerda `http://localhost:8780` ni oching.

## Texnologiya

Three.js 0.170 (CDN orqali), toza JavaScript modullari, build qadami yo'q.
