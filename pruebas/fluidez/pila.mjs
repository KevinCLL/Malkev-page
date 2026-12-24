// De un perfil guardado (.cpuprofile), quién llama a una función: cada rato seguido que pasa en ella y toda la pila.
//
//   node fluidez/pila.mjs recorrido/universo.cpuprofile getProgramParameter        los ratos de 30 ms o más
//   node fluidez/pila.mjs recorrido/universo.cpuprofile getProgramParameter 5
import { readFileSync } from 'node:fs';
import { fichero } from './perfil.mjs';

const [archivo, nombre, min = '30'] = process.argv.slice(2);
const p = JSON.parse(readFileSync(archivo, 'utf8'));
const nodos = new Map(p.nodes.map((n) => [n.id, n])), padre = new Map(p.nodes.flatMap((n) => (n.children ?? []).map((h) => [h, n.id])));
const ratos = [];
let t = p.startTime, rato = null;
p.samples.forEach((id, i) => {
  t += p.timeDeltas[i];
  if (nodos.get(id).callFrame.functionName !== nombre) { rato = null; return; }
  if (rato?.id !== id) ratos.push(rato = { id, desde: (t - p.startTime) / 1e6, ms: 0 });
  rato.ms += (p.timeDeltas[i + 1] ?? 0) / 1000;
});
for (const { id, desde, ms } of ratos.filter((r) => r.ms >= Number(min)).sort((a, b) => b.ms - a.ms)) {
  console.log(`${Math.round(ms)} ms, a los ${desde.toFixed(1)} s del perfil`);
  for (let q = id; q; q = padre.get(q)) {
    const c = nodos.get(q).callFrame;
    if (c.url) console.log(`    ${c.functionName || '(anónima)'} ${fichero(c.url)}:${c.lineNumber + 1}`);
  }
}
