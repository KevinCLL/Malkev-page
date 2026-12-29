#!/usr/bin/env node
// construir.mjs · Junta en una carpeta la página suelta de la historia, lista para publicar: node modulos/historia/construir.mjs CARPETA
//   Solo entra lo que hace falta: sigue los import desde pagina.js y, de los capítulos, los que están marcados como listos en capitulos/indice.js.
import fs from 'node:fs'; import path from 'node:path';
const MIO = new URL('../', import.meta.url).pathname, COMUN = '/mnt/project-files/modulos/', NAVE = '/mnt/project-files/malkevnia-unificada/', sal = path.resolve(process.argv[2] || 'salida'), hechos = new Map(), faltan = [];
const { CAPITULOS } = await import('./capitulos/indice.js'), fuera = new Set(CAPITULOS.filter(c => !c.listo).map(c => /import\('(.+?)'\)/.exec(String(c.carga))?.[1]).filter(Boolean).map(r => path.posix.join('historia/capitulos', r)));
// hasta que estén los trece, el final no viaja con la página
if (CAPITULOS.some(c => !c.listo)) for (const r of ['historia/capitulos/14-casa.js', 'historia/historia/ultima.js']) fuera.add(r);
const busca = r => [MIO + r, COMUN + r].find(f => fs.existsSync(f) && fs.statSync(f).isFile()), pon = (r, t) => { const f = path.join(sal, r); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); hechos.set(r, t.length); };
function sigue(r) {
  if (hechos.has(r) || fuera.has(r)) return; const f = busca(r); if (!f) { faltan.push(r); return; } const t = fs.readFileSync(f); pon(r, t); if (!r.endsWith('.js')) return; const s = t.toString('utf8').replace(/^\s*\/\/.*$/gm, ''), d = path.posix.dirname(r);
  for (const m of s.matchAll(/(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g)) sigue(path.posix.join(d, m[1])); for (const m of s.matchAll(/new URL\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*,\s*import\.meta\.url/g)) sigue(path.posix.join(d, m[1]));
}
fs.rmSync(sal, { recursive: true, force: true }); sigue('historia/pagina.js'); for (const f of fs.readdirSync(MIO + 'historia/portada')) sigue('historia/portada/' + f);
pon('three/three.module.js', fs.readFileSync(NAVE + 'three/build/three.module.js')); pon('three/LICENSE.txt', fs.readFileSync(NAVE + 'three/LICENSE.txt')); for (const f of fs.readdirSync(NAVE + 'letras')) pon('letras/' + f, fs.readFileSync(NAVE + 'letras/' + f));
// las letras van con la página; si donde se publica no las dejan pasar, el navegador coge las mismas de jsDelivr, que es la segunda de la lista
pon('letras/letras.css', Buffer.from(fs.readFileSync(NAVE + 'letras/letras.css', 'utf8').replace(/url\(((orbitron|exo-2|jetbrains-mono|vt323)[\w-]*\.woff2)\) format\("woff2"\)/g, (m, f, familia) => `${m},url(https://cdn.jsdelivr.net/npm/@fontsource${familia === 'vt323' ? '' : '-variable'}/${familia}@6.0.0/files/${f}) format("woff2")`)));
pon('index.html', Buffer.from(fs.readFileSync(MIO + 'historia/index.html', 'utf8').replace('/three/build/three.module.js', './three/three.module.js').replace('/letras/letras.css', './letras/letras.css').replaceAll('./portada/', './historia/portada/').replace('src="./pagina.js"', 'src="./historia/pagina.js"')));
const n = [...hechos.values()].reduce((a, b) => a + b, 0); console.log(`${hechos.size} ficheros, ${(n / 1e6).toFixed(1)} MB en ${sal}`); if (faltan.length) { console.error('Faltan:', faltan); process.exit(1); }
