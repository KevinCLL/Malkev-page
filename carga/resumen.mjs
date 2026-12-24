// Resume varias medidas: node carga/resumen.mjs <tabla.json> → la mediana de cada caso, por visita y por viaje.
import fs from 'node:fs';
const filas = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), n = (x) => (x === undefined || x === '—' ? NaN : Number(x));
const mediana = (l) => { const o = l.filter((x) => !Number.isNaN(x)).sort((a, b) => a - b); return o.length ? (o[(o.length - 1) >> 1] + o[o.length >> 1]) / 2 : NaN; };
const casos = [...new Set(filas.map((f) => f.caso))], tabla = (que, campos) => {
  const claves = [...new Set(filas.filter((f) => (que === 'viaje' ? f.viaje : !f.viaje)).map((f) => `${f.viaje ?? 'embarcar'} · visita ${f.visita}`))];
  console.table(Object.fromEntries(claves.map((k) => [k, Object.fromEntries(campos.flatMap((c) => casos.map((caso) => { const v = mediana(filas.filter((f) => f.caso === caso && `${f.viaje ?? 'embarcar'} · visita ${f.visita}` === k).map((f) => n(f[c]))); return [`${c} (${caso})`, Number.isNaN(v) ? '—' : +v.toFixed(2)]; })))])));
};
tabla('embarcar', ['módulos listos', 'sala lista', 'página parada', 'peor parón']);
if (filas.some((f) => f.viaje)) tabla('viaje', ['se abre', 'peor parón', 'peor ya abierto', 'compila después', 'estrena después']);
