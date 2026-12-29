// pesos.mjs · Qué piezas de un sitio gastan más triángulos:  node horno/pesos.mjs sitios/telmo.js [cuántas]
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import './tres.mjs';
const { crearS } = await import('../motor/sitio.js'); const [, , f, n = 24] = process.argv, m = await import(pathToFileURL(resolve(f)).href), { S, R } = crearS({ ficha: m.ficha }); await m.construir(S); await R.obra.cierra();
const l = new Map(); for (const p of R.obra.piezas) { const t = (p.r.i1 - p.r.i0) / 3, k = `${p.geo.type}·${(p.r.i1 - p.r.i0) / 3 > 300 ? p.i : ''}·${typeof p.mt.color === 'string' ? p.mt.tipo : 'fn'}·${p.fino ?? 'def'}`, q = l.get(k) || { t: 0, v: 0, n: 0, y: p.M.elements.slice(12, 15).map(x => +x.toFixed(2)).join(' ') }; q.t += t; q.v += p.r.v1 - p.r.v0; q.n++; l.set(k, q); }
const T = [...l].sort((a, b) => b[1].t - a[1].t); console.log('total', R.obra.piezas.reduce((s, p) => s + (p.r.i1 - p.r.i0) / 3, 0), 'triángulos,', R.obra.piezas.length, 'piezas'); for (const [k, q] of T.slice(0, +n)) console.log(String(q.t).padStart(7), String(q.v).padStart(7), String(q.n).padStart(4), k, '·', q.y);
{ const z = {}; for (const p of R.obra.piezas) { const q = z[p.zona || '(todas)'] ||= { t: 0, v: 0, n: 0, chicas: 0 }; const t = (p.r.i1 - p.r.i0) / 3; q.t += t; q.v += p.r.v1 - p.r.v0; q.n++; if (t < 1500) q.chicas += t; } console.log('por zona', JSON.stringify(z)); }
