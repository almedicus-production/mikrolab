// npm paketlaridan kerakli fayllarni vendor/ ga ko'chiradi (o'yin CDN siz, statik hostingda ham ishlashi uchun).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = {
  'three/build/three.module.js': 'three/three.module.js',
  'three/build/three.core.js': 'three/three.core.js',
  'three/examples/jsm/libs/fflate.module.js': 'three/fflate.module.js',
  'three/LICENSE': 'three/LICENSE',
  '@fontsource-variable/onest/files/onest-latin-wght-normal.woff2': 'fonts/onest.woff2',
  '@fontsource-variable/onest/LICENSE': 'fonts/onest-LICENSE',
  '@fontsource-variable/unbounded/files/unbounded-latin-wght-normal.woff2': 'fonts/unbounded.woff2',
  '@fontsource-variable/unbounded/LICENSE': 'fonts/unbounded-LICENSE',
};
for (const [from, to] of Object.entries(files)) {
  const out = path.join(root, 'vendor', to);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.copyFileSync(path.join(root, 'node_modules', from), out);
}
console.log('vendor/ yangilandi');
