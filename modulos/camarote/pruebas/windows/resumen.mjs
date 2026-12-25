// Qué le cuesta el camarote a la carga: node resumen.mjs <carpeta de medidas>…   (los JSON que deja carga/medir.mjs)
// Por caso y visita: cuándo acaba el camarote, cuánto después que el siguiente más lento, cuándo está todo montado y cuándo se puede embarcar (mediana, s),
// cuánto se queda quieta la pantalla hasta entonces (fotogramas de más de 100 ms, en total y el peor), y las esperas de más de 30 ms que nacen en
// camarote.js o en la terminal. Un camarote que no se monta (variantes.mjs) no tiene hora: sale NaN.
import fs from 'node:fs'; import path from 'node:path';
const med = (l) => { const o = [...l].sort((a, b) => a - b); return o.length ? (o[(o.length - 1) >> 1] + o[o.length >> 1]) / 2 : NaN; }, s = (x) => +(x / 1000).toFixed(2), G = new Map();
for (const d of process.argv.slice(2)) for (const f of fs.readdirSync(d).filter((x) => /^[a-z-]+-\d+-\d+\.json$/.test(x))) {
  const [, caso, , visita] = f.match(/^(.*)-(\d+)-(\d+)\.json$/), r = JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')), A = r.arranque || [], fin = (x) => x.desde + x.ms;
  const m = A.filter((x) => x.fase.startsWith('  ')), c = m.find((x) => x.fase.trim() === 'camarote'), otros = m.filter((x) => x !== c), mod = A.find((x) => x.fase.trim() === 'módulos'), lista = A.find((x) => x.fase.trim() === 'lista'); if (!mod) continue;
  const ultimo = otros.reduce((a, b) => (fin(b) > fin(a) ? b : a)), quieta = (r.latidos || []).slice(1).map((t, i) => [r.latidos[i], t - r.latidos[i]]).filter((x) => x[1] >= 100 && x[0] < (lista?.desde ?? 1e9)).map((x) => x[1]), mias = (r.caras || []).filter((x) => /(camarote|ordenador-abordo)\.js/.test(x[3]) && x[0] < fin(mod));
  const k = `${caso} · visita ${visita}`, g = G.get(k) || G.set(k, { acaba: [], retraso: [], modulos: [], lista: [], espera: [], quien: [], ultimos: [], quieta: [], peor: [] }).get(k);
  g.quieta.push(quieta.reduce((a, x) => a + x, 0)); g.peor.push(Math.max(0, ...quieta)); g.acaba.push(c ? fin(c) : NaN); g.retraso.push(c ? fin(c) - fin(ultimo) : NaN); g.modulos.push(fin(mod)); if (lista) g.lista.push(lista.desde); g.espera.push(mias.reduce((a, x) => a + x[1], 0)); g.quien.push(...mias.map((x) => `${x[1]} ms ${x[2]} ${x[3].split(' ← ')[0]}`)); g.ultimos.push(ultimo.fase.trim());
}
console.table(Object.fromEntries([...G].sort().map(([k, g]) => [k, { n: g.acaba.length, 'camarote acaba': s(med(g.acaba)), 'después del siguiente': s(med(g.retraso)), 'módulos listos': s(med(g.modulos)), 'para embarcar': s(med(g.lista)), 'pantalla quieta': s(med(g.quieta)), 'la peor': s(med(g.peor)), 'esperas suyas (ms)': Math.round(med(g.espera)) }])));
for (const [k, g] of [...G].sort()) console.log(`${k}: retrasos ${g.retraso.map(s).join(' ')} · módulos ${g.modulos.map(s).join(' ')} · embarcar ${g.lista.map(s).join(' ')} · peor parada ${g.peor.map(s).join(' ')}${g.quien.length ? '\n   ' + g.quien.sort((a, b) => parseInt(b) - parseInt(a)).slice(0, 14).join(' | ') : ''}`);
