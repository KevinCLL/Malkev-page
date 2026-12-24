// Deja caer la manta en cada calidad y guarda cómo queda en fuente/a2-poso.js.   node poso.mjs   (después, montar.sh otra vez)
import { abrir, S } from './sesion.mjs'; import fs from 'fs';
const f = S + '/camarote/parts/a2-poso.js', cab = fs.readFileSync(f, 'utf8').split('const POSO')[0], sale = {};
for (const cal of ['alta', 'baja']) { const s = await abrir({ pagina: `completa.html?calidad=${cal}&sinposo=1`, w: 320, h: 180 }); const [k, v] = await s.p.evaluate(() => { const m = C._interno.manta, M = C.medidas; return [`${M.W}x${M.D}x${M.H}:${m.nx}x${m.nz}`, m.poso()]; }); sale[k] = v; console.log(cal, k, v.length); await s.cerrar(); }
fs.writeFileSync(f, cab + 'const POSO = {\n' + Object.entries(sale).map(([k, v]) => `  '${k}': '${v}',\n`).join('') + '};\n');
