// node dev/busca.mjs tipo [n] : qué variante, civilización y anillos salen en cada semilla corta (para elegir las del escaparate)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), tipo = process.argv[2], n = +(process.argv[3] || 24);
const tmp = fs.mkdtempSync(path.join(ROOT, 'dev', '.tmp-')); fs.mkdirSync(path.join(tmp, 'tipos'));
try {
  fs.writeFileSync(path.join(tmp, 'nucleo.mjs'), fs.readFileSync(path.join(ROOT, 'mundos-exoticos.js'), 'utf8').replace("'./tipos/index.js'", "'./tipos/index.mjs'"));
  fs.copyFileSync(path.join(ROOT, 'tipos', tipo + '.js'), path.join(tmp, 'tipos', 't.mjs')); fs.writeFileSync(path.join(tmp, 'tipos/index.mjs'), "import t from './t.mjs';\nexport const TIPOS = [t];\n");
  const { planetSpec } = await import(pathToFileURL(path.join(tmp, 'nucleo.mjs'))); const L = {};
  for (let i = 0; i < n; i++) { const s = 'abcdefghijklmnopqrstuvwxyz'[i % 26] + (i % 9 + 1 + (i >= 26 ? 10 * Math.floor(i / 26) : 0)), m = planetSpec(s, { tipo }).meta; (L[m.extras.Variante] ??= []).push(`${s}(c${m.civilizacion.nivel}${m.anillos ? ',anillos' : ''},${m.lunas.length}l)`); }
  for (const [v, l] of Object.entries(L)) console.log(v.padEnd(26), l.join(' '));
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
