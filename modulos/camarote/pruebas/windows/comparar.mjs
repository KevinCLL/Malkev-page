// Diferencia de cada caso con el primero, máquina a máquina:  node comparar.mjs <caso base> <carpeta de medidas>…   (los JSON que deja carga/medir.mjs)
// «montando» va desde que la nave empieza con los módulos hasta que se puede embarcar: deja fuera lo que tarda en llegar la página, que en estas máquinas
// se va a 10 s de vez en cuando sin que nadie de la nave tenga la culpa.
// Da la mediana de «para embarcar» y de cada fase, en segundos, y la media de las diferencias entre máquinas, que es lo que se puede comparar: una máquina va el doble de rápida que otra.
import fs from 'node:fs'; import path from 'node:path';
const [,, base, ...dirs] = process.argv, med = (l) => { const o = l.filter(Number.isFinite).sort((a, b) => a - b); return o.length ? (o[(o.length - 1) >> 1] + o[o.length >> 1]) / 2000 : NaN; };
const FASES = ['módulos', 'sombreadores', 'texturas', 'salas'], suma = new Map();
for (const d of dirs) {
  const G = new Map();
  for (const f of fs.readdirSync(d)) { const m = f.match(/^(.*)-(\d+)-(\d+)\.json$/); if (!m) continue; const r = JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')), A = r.arranque || [], fase = (n) => A.find((x) => x.fase.trim() === n);
    const g = G.get(m[3] + m[1]) || G.set(m[3] + m[1], { visita: m[3], caso: m[1], embarcar: [], montando: [], ...Object.fromEntries(FASES.map((x) => [x, []])) }).get(m[3] + m[1]); g.embarcar.push(fase('lista')?.desde ?? NaN); g.montando.push((fase('lista')?.desde ?? NaN) - (fase('módulos')?.desde ?? NaN)); for (const x of FASES) g[x].push(fase(x)?.ms ?? NaN); }
  for (const g of [...G.values()].sort((a, b) => a.visita - b.visita)) { if (g.caso === base) continue; const b = G.get(g.visita + base); for (const q of ['embarcar', 'montando', ...FASES]) { const k = `visita ${g.visita} · ${g.caso} · ${q}`; (suma.get(k) || suma.set(k, []).get(k)).push([med(b[q]), med(g[q])]); } }
}
for (const [k, l] of [...suma].sort()) { const difs = l.map(([a, b]) => b - a); console.log(k.padEnd(38), (difs.reduce((a, x) => a + x, 0) / difs.length).toFixed(2).padStart(6), ' ', l.map(([a, b]) => `${a.toFixed(1)}→${b.toFixed(1)}`).join('  ')); }
