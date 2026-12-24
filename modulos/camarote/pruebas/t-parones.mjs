// Cuánto para la página el camarote mientras se monta, con dos versiones alternadas en navegadores nuevos.   node t-parones.mjs <raizA> <raizB> [calidad] [veces]
import { abrir, S } from './sesion.mjs';
const [,, A, B = S + '/camarote', cal = 'alta', veces = '3'] = process.argv, sale = { A: [], B: [] };
const espia = () => { window.__T = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) __T.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true });
  // un latido por mensajes: el hueco entre dos es lo que ha estado parada la página
  window.__L = []; const c = new MessageChannel(); let u = performance.now(); c.port1.onmessage = () => { const n = performance.now(); if (n - u > 8) __L.push([u, n - u]); u = n; if (!window.__alto) setTimeout(() => c.port2.postMessage(0), 0); }; c.port2.postMessage(0);
  let C; Object.defineProperty(window, 'C', { configurable: true, get: () => C, set: (v) => { C = v; window.__ini = window.__ini || performance.now(); v.listo.then(() => { window.__fin = performance.now(); }); } }); };
for (let i = 0; i < +veces; i++) for (const [n, raiz] of [['A', A], ['B', B]]) {
  const s = await abrir({ raiz, pagina: 'completa.html?calidad=' + cal, w: 320, h: 180, antes: espia });
  const r = await s.p.evaluate(async () => { await new Promise((r) => setTimeout(r, 300)); const a = __ini, b = __fin, e = (l) => l.map(([t, d]) => Math.min(t + d, b) - Math.max(t, a)).filter((d) => d > 0);   // solo lo que cae entre init() y listo: el primer dibujo de la página viene justo detrás
    const L = e(__L), T = e(__T); return { ms: b - a, parones: L.filter((d) => d > 50).length, suma: L.filter((d) => d > 50).reduce((x, y) => x + y, 0), peor: Math.max(0, ...L), tareas: T.length }; });
  sale[n].push(r); console.log(n, i, JSON.stringify(Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Math.round(v)])))); await s.cerrar();
}
const med = (l, k) => { const v = l.map((x) => x[k]).sort((a, b) => a - b); return Math.round(v[v.length >> 1]); };
for (const n of ['A', 'B']) console.log(n, 'mediana', Object.keys(sale[n][0]).map((k) => `${k} ${med(sale[n], k)}`).join(' · '));
