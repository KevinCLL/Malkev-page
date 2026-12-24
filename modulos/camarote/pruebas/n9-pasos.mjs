// Qué pasos del montaje del camarote duran más dentro de la nave (con la luz guardada). Necesita la copia que apunta cada yield.   node n9-pasos.mjs <raiz> [preset] [veces]
import { abrirNave } from './nave.mjs';
const [,, raiz, preset = 'alto', veces = '2'] = process.argv, T = new Map();
for (let v = 0; v < +veces; v++) { const N = await abrirNave({ raiz, preset, w: 256, h: 144, pagina: 'index.html?intro=0', extra: () => { window.MALKEVNIA_MEDIR = true; } });
  for (let i = 0; i < 600 && !(await N.ev(() => window.Malkevnia.diagnostico?.arranque?.some((a) => a.fase === 'lista'))); i++) { await N.pasos(1); await N.p.waitForTimeout(100); }
  for (const [a, b, d] of await N.ev(() => window.__P)) { const k = a + ' → ' + b; (T.get(k) || T.set(k, []).get(k)).push(d); } if (v === +veces - 1) console.log(JSON.stringify(await N.ev(() => window.MALKEVNIA_HORNO?.piezas))); await N.b.close(); N.srv.close(); }
const L = [...T].map(([k, v]) => { v.sort((a, b) => a - b); return [k, v.length / +veces, v[v.length >> 1], v.at(-1), v.reduce((a, b) => a + b, 0) / +veces]; });
console.log(preset, 'pasos', L.reduce((a, l) => a + l[1], 0), 'suma', Math.round(L.reduce((a, l) => a + l[4], 0)), 'ms'); for (const l of L.sort((a, b) => b[3] - a[3]).slice(0, 24)) console.log(l[0].padEnd(52), 'veces', l[1].toFixed(0).padStart(4), ' mediana', l[2].toFixed(1).padStart(6), ' peor', l[3].toFixed(1).padStart(6), ' total', l[4].toFixed(0).padStart(5));
