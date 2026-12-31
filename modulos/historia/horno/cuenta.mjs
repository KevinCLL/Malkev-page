// cuenta.mjs (de paso) · vértices de cada pieza, en orden, para comparar dos versiones:  node horno/cuenta.mjs sitio.js > lista
import "./tres.mjs";
import { pathToFileURL } from 'node:url'; import path from 'node:path';
const f = path.resolve(process.argv[2]); const src = (await import('node:fs')).readFileSync(new URL('./hornear.mjs', import.meta.url), 'utf8');
globalThis.__cuenta = 1; const { crearS } = await import('../motor/sitio.js'), m = await import(pathToFileURL(f).href), { S, R } = crearS({ ficha: m.ficha }); await m.construir(S); await R.obra.cierra();
R.obra.piezas.forEach((p, i) => { const P = p.geo.attributes.position; console.log([i, p.r.v1 - p.r.v0, P.count, p.zona, p.mt.tipo, typeof p.mt.color === 'string' ? p.mt.color : 'f', [p.M.elements[12], p.M.elements[13], p.M.elements[14]].map(x => x.toFixed(2)).join(' ')].join(' · ')); });
process.exit(0);
