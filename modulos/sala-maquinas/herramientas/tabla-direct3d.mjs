// Tabla de lo que tarda cada programa de la sala: node herramientas/tabla-direct3d.mjs <salida de sombreadores.mjs> <carpeta D3D>
import fs from 'node:fs';
const [d, D3D] = process.argv.slice(2), L = JSON.parse(fs.readFileSync(d + '/lista.json')), det = JSON.parse(fs.readFileSync(D3D + '/det.json'));
const f = L.map(q => ({ ...q, f: det[q.hf], v: det[q.hv] })).sort((a, b) => ((b.f?.ms || 0) + (b.v?.ms || 0)) - ((a.f?.ms || 0) + (a.v?.ms || 0))); let s = 0;
const vistos = new Set(); for (const q of f) { const nuevo = h => (vistos.has(h) ? 0 : (vistos.add(h), 1)); s += (nuevo(q.hf) * (q.f?.ms || 0)) + (nuevo(q.hv) * (q.v?.ms || 0)); }
for (const q of f.slice(0, +process.argv[4] || 30)) console.log(`${String(q.f?.ms ?? '?').padStart(6)} ${String(q.v?.ms ?? '?').padStart(5)} ms  ${String(q.f?.ins ?? '?').padStart(5)} ${String(q.v?.ins ?? '?').padStart(5)} instr  ${q.q.join(' | ').slice(0, 90)}  ${q.u.join(' ')}  ${q.hf}/${q.hv}`);
console.log('total de un hilo:', s, 'ms en', f.length, 'programas');
