// Une src/*.js en un solo planetas.js (módulo ES autocontenido).
// Uso: node construir.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const src = join(aqui, 'src');
const partes = readdirSync(src).filter((f) => /^\d\d-.*\.js$/.test(f)).sort();
const salida = partes.map((f) => readFileSync(join(src, f), 'utf8').trimEnd()).join('\n\n') + '\n';
writeFileSync(join(aqui, 'planetas.js'), salida);
console.log(`planetas.js: ${partes.length} partes, ${(salida.length / 1024).toFixed(0)} KB`);
