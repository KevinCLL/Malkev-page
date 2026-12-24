// Qué pasos del montaje duran más: necesita la copia que deja pasos.py (cada yield apunta por dónde va).   node t-pasos.mjs <raiz> [calidad] [veces] [horno.js]
import { abrir, S } from './sesion.mjs'; import fs from 'fs';
const [,, raiz, cal = 'alta', veces = '3', horno = ''] = process.argv, T = new Map();
const antes = horno ? `window.__h = (async () => { const N = ${fs.readFileSync(horno, 'utf8').replace(/^\/\/.*\n/, '').replace('export default ', '').replace(/;\s*$/, '')}; window.__NOTA = N; })();` : null;
for (let i = 0; i < +veces; i++) { const s = await abrir({ raiz, pagina: 'completa.html?calidad=' + cal, w: 320, h: 180, antes }); for (const [a, b, d] of await s.p.evaluate('window.__P')) { const k = a + ' → ' + b; (T.get(k) || T.set(k, []).get(k)).push(d); } await s.cerrar(); }
const L = [...T].map(([k, v]) => { v.sort((a, b) => a - b); return [k, v.length / +veces, v[v.length >> 1], v.at(-1), v.reduce((a, b) => a + b, 0) / +veces]; });
console.log(cal, 'pasos', L.reduce((a, l) => a + l[1], 0), 'suma', Math.round(L.reduce((a, l) => a + l[4], 0)), 'ms'); for (const l of L.sort((a, b) => b[3] - a[3]).slice(0, 26)) console.log(l[0].padEnd(52), 'veces', l[1].toFixed(0).padStart(4), ' mediana', l[2].toFixed(1).padStart(6), ' peor', l[3].toFixed(1).padStart(6), ' total', l[4].toFixed(0).padStart(5));
