// Sestaví samostatnou aplikaci Jeskyně do jednoho souboru Apps/Jeskyne/jeskyne.html (npm run jeskyne).
// Zdroj je v hub/jeskyne/ (jádro, aplikace, adaptéry okna). Výsledek se otevírá dvojklikem
// bez serveru, proto je skript klasický (IIFE), ne modul: Chrome moduly ze souboru nenačte.
// Hotový soubor je v repu; test hlídá, že odpovídá zdroji.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { HUB_DIR } from '../server/cesty.js';

const ZDROJ = path.join(HUB_DIR, 'jeskyne', 'aplikace');
export const CIL = path.join(HUB_DIR, '..', 'Apps', 'Jeskyne', 'jeskyne.html');

export async function sestavit() {
  const [sablona, styl, vystup] = await Promise.all([
    fs.readFile(path.join(ZDROJ, 'sablona.html'), 'utf8'),
    fs.readFile(path.join(ZDROJ, 'styl.css'), 'utf8'),
    build({
      entryPoints: [path.join(ZDROJ, 'start.js')],
      bundle: true, format: 'iife', write: false, target: 'es2022', charset: 'utf8', legalComments: 'none',
    }),
  ]);
  const skript = vystup.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  return sablona
    .replace('/*STYL*/', () => styl.trim())
    .replace('/*SKRIPT*/', () => skript.trim())
    .replace(/\r\n/g, '\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const html = await sestavit();
  await fs.mkdir(path.dirname(CIL), { recursive: true });
  await fs.writeFile(CIL, html);
  console.log(`Apps/Jeskyne/jeskyne.html: ${(Buffer.byteLength(html) / 1024).toFixed(0)} kB`);
}
