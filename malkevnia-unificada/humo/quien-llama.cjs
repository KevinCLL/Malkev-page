// Quién acaba llamando a una función en el último perfil del arranque (humo/arranque.cpuprofile): node humo/quien-llama.cjs onFirstUse
const fs = require('fs'), f = process.argv[2] || 'onFirstUse', p = JSON.parse(fs.readFileSync(process.argv[3] || __dirname + '/arranque.cpuprofile'));
const nodos = new Map(p.nodes.map(n => [n.id, n])), propio = new Map(); p.samples.forEach((s, i) => propio.set(s, (propio.get(s) || 0) + p.timeDeltas[i] / 1000));
for (const n of p.nodes) for (const h of n.children || []) nodos.get(h).padre = n;
const corto = u => (u || '').replace(/^https?:\/\/[^/]+\//, '').replace(/\?.*/, ''), ajeno = u => !u || /three|jsdelivr/.test(u);
const suma = new Map(); let total = 0;
for (const [id, ms] of propio) {
  let q = nodos.get(id), dentro = false; for (; q; q = q.padre) if (q.callFrame.functionName === f) { dentro = true; break; } if (!dentro) continue; total += ms;
  const pila = []; for (; q && pila.length < 3; q = q.padre) if (!ajeno(q.callFrame.url)) pila.push(`${q.callFrame.functionName || '(anónima)'} ${corto(q.callFrame.url)}:${q.callFrame.lineNumber + 1}`);
  const k = pila.join('  <  '); suma.set(k, (suma.get(k) || 0) + ms);
}
console.log(`${f}: ${total.toFixed(0)} ms`); for (const [k, v] of [...suma].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(v.toFixed(0).padStart(7), k);
