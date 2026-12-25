// Qahramonlar. Shakl, teri, soch va kiyim — CC0 (MakeHuman / MPFB), batafsil: assets/LICENSE.md.
// Yangi soch/kiyim ishlatilsa: node scripts/human-assets.mjs <humanforge klon papkasi>
const base = { proportions: 0.62, firmness: 0.5, cupSize: 0.45, african: 0, eyebrowColor: '#1c1411', eyelashes: 'eyelashes01', detail: {} };

export const CHARACTERS = {
  jasur: {
    ...base, label: 'Jasur', gender: 1, age: 0.06, muscle: 0.62, weight: 0.42, height: 0.56, asian: 0.42, caucasian: 0.58,
    skin: 'young_caucasian_male', skinTint: '#e6c5a4', eyes: 'brown', eyebrows: 'eyebrow008',
    hair: 'culturalibre_hair_02', hairColor: '#2a1d16', clothes: ['male_casualsuit01', 'shoes05'],
  },
  dilnoza: {
    ...base, label: 'Dilnoza', gender: 0, age: 0.05, muscle: 0.45, weight: 0.42, height: 0.5, asian: 0.4, caucasian: 0.6,
    skin: 'young_caucasian_female', skinTint: '#f2dcc6', eyes: 'brownlight', eyebrows: 'eyebrow001', eyelashes: 'eyelashes04',
    hair: 'ponytail01', hairColor: '#4a3022', clothes: ['toigo_female_suit_2', 'shoes03'], garment: '#7f9a88',
  },
  karim: {
    ...base, label: 'Karim aka', gender: 1, age: 0.52, muscle: 0.5, weight: 0.68, height: 0.5, asian: 0.5, caucasian: 0.5,
    skin: 'old_caucasian_male', skinTint: '#e3c0a0', eyes: 'brown', eyebrows: 'eyebrow009', eyebrowColor: '#5a5048',
    hair: 'short04', hairColor: '#8d8680', clothes: ['male_casualsuit05', 'shoes04'], doppi: true,
  },
  madina: {
    ...base, label: 'Madina', gender: 0, age: 0.12, muscle: 0.48, weight: 0.5, height: 0.48, asian: 0.62, caucasian: 0.38,
    skin: 'young_asian_female', skinTint: '#f3dfca', eyes: 'brown', eyebrows: 'eyebrow002', eyelashes: 'eyelashes02',
    hair: 'toigo_curled_under_bob', hairColor: '#241a16', clothes: ['female_elegantsuit01', 'shoes03'],
  },
  sardor: {
    ...base, label: 'Sardor', gender: 1, age: 0.2, muscle: 0.66, weight: 0.56, height: 0.6, asian: 0.55, caucasian: 0.45,
    skin: 'middleage_asian_male', skinTint: '#e2bd97', eyes: 'brownlight', eyebrows: 'eyebrow008',
    hair: 'short04', hairColor: '#2a201a', clothes: ['toigo_male_suit_3', 'shoes04'],
  },
  zulfiya: {
    ...base, label: 'Zulfiya opa', gender: 0, age: 0.4, muscle: 0.45, weight: 0.66, height: 0.46, asian: 0.5, caucasian: 0.5,
    skin: 'middleage_caucasian_female', skinTint: '#eed3b8', eyes: 'green', eyebrows: 'eyebrow003', eyelashes: 'eyelashes02',
    hair: 'rehmanpolanski_hair_bun_brown', hairColor: '#6e5344', clothes: ['toigo_female_double-breasted_suit', 'shoes04'],
  },
};
