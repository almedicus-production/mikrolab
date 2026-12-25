// characters.js da ishlatilgan CC0 fayllarnigina humanforge klonidan assets/human/ ga ko'chiradi.
//   git clone https://github.com/abdulrehman043/humanforge /tmp/humanforge && node scripts/human-assets.mjs /tmp/humanforge
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHARACTERS } from '../src/client/characters.js';
import { EXPRESSIONS } from '../src/client/human-config.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(path.resolve(process.argv[2]), 'assets/human'), out = path.join(root, 'assets/human');
const man = JSON.parse(fs.readFileSync(path.join(src, 'manifest.json')));
const ids = new Set(['eyes-high-poly', 'teeth-teeth_base', 'tongue-tongue01']), files = new Set(), eyes = new Set(), skins = new Set();
for (const c of Object.values(CHARACTERS)) {
  ids.add(`eyebrows-${c.eyebrows}`); ids.add(`eyelashes-${c.eyelashes}`);
  if (c.hair) ids.add(`hair-${c.hair}`);
  c.clothes.forEach((x) => ids.add(`clothes-${x}`));
  eyes.add(c.eyes); skins.add(c.skin);
}
const proxies = man.proxies.filter((p) => ids.has(`${p.kind}-${p.id}`)).map(({ preview, ...p }) => p);
if (proxies.length !== ids.size) throw new Error('topilmagan jihoz bor');
for (const p of proxies) { files.add(p.file); if (p.kind !== 'eyes' && p.texture) files.add(p.texture); if (p.normalTexture) files.add(p.normalTexture); }
eyes.forEach((e) => files.add(`eyes/${e}.webp`));
skins.forEach((s) => files.add(`skins/${s}_1k.webp`).add(`skins/${s}_2k.webp`));
files.add(man.body.file).add(man.shapes.file);
fs.rmSync(out, { recursive: true, force: true });
for (const f of files) { fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true }); fs.copyFileSync(path.join(src, f), path.join(out, f)); }
const { vertexCount, groundVerts, body, shapes, bones, expressions } = man;
if (!EXPRESSIONS.every((e) => Object.values(expressions).includes(e))) throw new Error('mimika yetishmaydi');
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify({ license: man.license, vertexCount, groundVerts, body, shapes, bones, proxies, expressions }));
console.log(files.size + 1, 'fayl');
