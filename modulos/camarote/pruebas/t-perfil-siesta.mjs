// En qué se va el tiempo de cada fotograma al acostarse, soñar y despertar (sin pintar la escena).   node t-perfil-siesta.mjs [raiz] [calidad]
import { abrir, S } from './sesion.mjs';
const [,, raiz = S + '/camarote', cal = 'alta'] = process.argv, s = await abrir({ raiz, pagina: `completa.html?calidad=${cal}`, w: 640, h: 360 }), { p, ctx } = s, c = await ctx.newCDPSession(p);
await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 200 });
await p.evaluate(() => { window.tandas = async (n, dt, hasta) => { const L = []; for (let i = 0; i < n; i++) { const t = performance.now(); C.update(dt, player); L.push(performance.now() - t); if (hasta && hasta()) break; if (i % 4 === 3) await new Promise((r) => setTimeout(r, 0)); } L.sort((a, b) => a - b); return { n: L.length, med: +(L.reduce((a, b) => a + b, 0) / L.length).toFixed(2), p95: +L[Math.floor(L.length * 0.95)].toFixed(2), max: +L[L.length - 1].toFixed(2) }; }; });
const fase = async (nombre, f) => { await c.send('Profiler.start'); const r = await p.evaluate(f); const { profile } = await c.send('Profiler.stop'); const dt = (profile.endTime - profile.startTime) / profile.samples.length, m = new Map(); const n = new Map(profile.nodes.map((x) => [x.id, x])); for (const id of profile.samples) { const q = n.get(id).callFrame, k = `${q.functionName || '(anónima)'} ${q.url.split('/').pop()}:${q.lineNumber + 1}`; m.set(k, (m.get(k) || 0) + dt / 1000); } console.log(nombre, JSON.stringify(r)); for (const [k, v] of [...m].filter(([k]) => !/idle|program/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 7)) console.log('   ', (v / r.n).toFixed(3), 'ms/fotograma', k); };
await p.evaluate(() => { ver(0.1, 1.6, -0.9, 0.2, 0.6, -3, 1); C.dormir('hexagonos'); });
await fase('acostarse', () => tandas(400, 1 / 60, () => C.modo === 'durmiendo' && C._interno.sueno?.()));
await fase('acostarse y soñar', () => tandas(600, 1 / 60));
await p.evaluate(() => C.despertar()); await fase('despertar', () => tandas(300, 1 / 60, () => C.modo === 'tumbado')); await p.evaluate(() => C.levantarse()); await fase('levantarse', () => tandas(200, 1 / 60));
console.log(s.errores); await s.cerrar();
