// Cuánto dura cada trozo de la construcción por partes (de un `yield` al siguiente) y qué hay dentro de los más largos.
// Uso: node pruebas/pasos.mjs [carpeta] [calidad] [mínimo en ms] [--perfil]
// Construye la sala en frío, como en la nave, en una página vacía. Mide tres veces, con un navegador nuevo cada vez, y da el mejor tiempo de cada trozo.
import { abrir } from './navegador.mjs';
import { servir } from './servidor.mjs';
const arg = process.argv.slice(2), PERFIL = arg.includes('--perfil'), [dir = '.', cal = 'alta', min = '6'] = arg.filter(a => !a.startsWith('--')), S = await servir(dir);
const PAGINA = '<!DOCTYPE html><meta charset="utf-8"><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script><canvas id="c"></canvas>';
async function medir(perfil) {
  const nav = await abrir(), page = await (await nav.newContext({ viewport: { width: 320, height: 180 } })).newPage();
  page.on('pageerror', e => console.log('EXC', e.stack)); page.on('console', m => { if (m.type() === 'error') console.log('ERR', m.text().slice(0, 200)); });
  await page.route('**/vacia.html', r => r.fulfill({ contentType: 'text/html', body: PAGINA })); await page.goto(S.url + '/vacia.html');
  const cdp = await page.context().newCDPSession(page); if (perfil) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 100 }); }
  await page.evaluate(async () => { window.THREE = await import('three'); window.renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c') }); window.camera = new THREE.PerspectiveCamera(60, 16 / 9, .1, 100); window.M = await import('/sala-maquinas.js'); window.__marca = function __marca() { const t = performance.now(), f = t + 6; while (performance.now() < f); return t; }; });
  if (perfil) await cdp.send('Profiler.start');
  const r = await page.evaluate(async cal => {
    // cada trozo se apunta envolviendo el generador: porPartes solo llama a next()
    const pasos = [], P = Object.getPrototypeOf(Object.getPrototypeOf((function* () {})())), antes = P.next; let hondo = 0;
    P.next = function (...a) { if (hondo) return antes.apply(this, a); hondo++; const t = performance.now(); try { return antes.apply(this, a); } finally { hondo--; const u = performance.now(); if (/levantar/.test(this.__n ?? '') || true) pasos.push([t, u]); } };
    const marca = __marca(), g = new THREE.Group(), t0 = performance.now();
    const sala = await M.initPorPartes(null, { x0: 1.5, z0: 1.5, x1: 10.5, z1: 22.5, cx: 6, cz: 12, y: 0 }, { parent: g, renderer, camera, calidad: () => cal });
    const t1 = performance.now(); P.next = antes; await sala.lista; return { marca, t0, t1, t2: performance.now(), pasos };
  }, cal);
  let prof = null; if (perfil) prof = (await cdp.send('Profiler.stop')).profile;
  await nav.close(); return { r, prof };
}
const V = []; for (let i = 0; i < (PERFIL ? 1 : 3); i++) V.push(await medir(PERFIL)); S.cerrar();
const dur = V.map(v => v.r.pasos.map(([a, b]) => b - a)), n = dur[0].length, mejor = Array.from({ length: n }, (_, i) => Math.min(...dur.map(d => d[i] ?? 1e9)));
console.log(`${cal}: ${n} trozos · suma ${V.map((_, i) => dur[i].reduce((a, b) => a + b, 0).toFixed(0)).join(' / ')} ms · construida en ${V.map(v => (v.r.t1 - v.r.t0).toFixed(0)).join(' / ')} · con lo del otro hilo ${V.map(v => (v.r.t2 - v.r.t0).toFixed(0)).join(' / ')}`);
console.log('trozos de más de', min, 'ms:', mejor.map((d, i) => [i, d]).filter(x => x[1] > +min).sort((a, b) => b[1] - a[1]).map(([i, d]) => `#${i} ${d.toFixed(1)}`).join('  '));
if (PERFIL) {
  const { r, prof } = V[0], N = new Map(prof.nodes.map(q => [q.id, q])); for (const q of prof.nodes) for (const c of q.children || []) N.get(c).padre = q;
  const T = []; { let t = prof.startTime; prof.timeDeltas.forEach((d, i) => { t += d; T.push(t / 1000); }); }
  const k = prof.samples.findIndex(id => N.get(id).callFrame.functionName === '__marca'), des = T[k] - r.marca, f = q => `${q.callFrame.functionName || '(anónima)'} ${q.callFrame.url.split('/').slice(-1)[0]}:${q.callFrame.lineNumber + 1}`;
  // en qué se va el tiempo de la construcción entera, función por función
  { const solo = new Map(); let j = 0; for (const [a, b] of r.pasos) { while (j < T.length && T[j] < a + des) j++; while (j < T.length && T[j] <= b + des) { const kk = f(N.get(prof.samples[j])); solo.set(kk, (solo.get(kk) || 0) + prof.timeDeltas[j] / 1000); j++; } }
    console.log('todo junto, solo ella:\n' + [...solo].sort((x, y) => y[1] - x[1]).slice(0, 40).map(([x, y]) => `${y.toFixed(1).padStart(7)}  ${x}`).join('\n')); }
  for (const [i, d] of mejor.map((d, i) => [i, d]).filter(x => x[1] > +min).sort((a, b) => a[0] - b[0])) {
    const [a, b] = r.pasos[i], tot = new Map(), solo = new Map(); prof.samples.forEach((id, j) => { if (T[j] < a + des || T[j] > b + des) return; const w = prof.timeDeltas[j] / 1000, vis = new Set(); solo.set(f(N.get(id)), (solo.get(f(N.get(id))) || 0) + w); for (let q = N.get(id); q; q = q.padre) { const kk = f(q); if (!vis.has(kk) && q.callFrame.url && !/vacia|evaluate/.test(kk) && !/^(next|porPartes|levantar|construir|initPorPartes) /.test(kk)) { vis.add(kk); tot.set(kk, (tot.get(kk) || 0) + w); } } });
    const top = (m, c) => [...m].sort((x, y) => y[1] - x[1]).slice(0, c).map(([x, y]) => `${x} ${y.toFixed(1)}`).join(' · ');
    console.log(`#${i} ${d.toFixed(1)} ms (a los ${(a - r.t0).toFixed(0)})\n     con lo que llama: ${top(tot, 9)}\n     solo ella: ${top(solo, 6)}`);
  }
}
