// A quién deja sin procesador la compilación de sombreadores mientras carga la nave: cuándo se pide, arranca y contesta cada hilo auxiliar, qué
// ficheros llegan tarde y, con dos testigos, cuánto le toca a un hilo que ya estaba abierto y cuánto tarda en arrancar uno nuevo.
//
//   node pruebas/hilos.mjs <carpeta de la nave[+encima…]> [--veces 1] [--nivel ultra] [--hasta sombreadores] [--tarde 400] [--three <carpeta>]
//
// Los tiempos salen del reloj de cada hilo, así que valen aunque la página esté parada. Dibuja recortado a un píxel, como las demás pruebas de carga.
import http from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { join, normalize, extname } from 'node:path';
import { abrir, WINDOWS } from './navegador.mjs';

const a = process.argv.slice(2), op = (n, d) => { const i = a.indexOf('--' + n); return i < 0 ? d : a[i + 1]; };
const carpetas = a[0].split('+').reverse(), veces = +op('veces', 1), hasta = op('hasta', 'sombreadores'), three = op('three', ''), TARDE = +op('tarde', 400);
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const S = http.createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  for (const d of carpetas) { const f = join(d, normalize(p).replace(/^(\.\.[/\\])+/, '')); if (statSync(f, { throwIfNoEntry: false })?.isFile()) { const b = readFileSync(f); r.writeHead(200, { 'content-type': TIPOS[extname(f).toLowerCase()] || 'application/octet-stream', 'content-length': b.length, 'cache-control': 'no-store' }); return r.end(b); } }
  r.writeHead(404); r.end();
});
await new Promise(ok => S.listen(0, '127.0.0.1', ok));

function espiar({ nivel, windows }) {
  try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset: nivel, dinamica: false })); } catch { /* sin almacén */ }
  const P = WebGL2RenderingContext.prototype, { enable, disable, scissor, getParameter } = P, TIJERA = 0x0c11, vistos = new WeakSet();
  if (!windows) P.getParameter = function (q) { const v = getParameter.call(this, q); return q === 0x9246 && v ? 'ANGLE (Tarjeta de pruebas Direct3D11 vs_5_0 ps_5_0, D3D11)' : v; };
  P.disable = function (q) { if (q !== TIJERA) disable.call(this, q); }; P.scissor = () => {};
  for (const L of [HTMLCanvasElement, window.OffscreenCanvas]) { const g = L.prototype.getContext; L.prototype.getContext = function (...x) { const c = g.apply(this, x); if (c instanceof WebGL2RenderingContext && !vistos.has(c)) { vistos.add(c); enable.call(c, TIJERA); scissor.call(c, 0, 0, 1, 1); } return c; }; }

  // delante del código de cada hilo va este, que apunta cuándo nace, cuándo ejecuta su primera línea y cuánto le lleva cada mensaje
  const sonda = '(()=>{const ya=()=>performance.timeOrigin+performance.now(),P=self.postMessage.bind(self),n=ya();P({__sonda:["arranca",performance.timeOrigin,n]});let h=null;addEventListener("message",e=>{const a=ya();try{h&&h.call(self,e)}finally{P({__sonda:["hace",a,ya()]})}});Object.defineProperty(self,"onmessage",{configurable:true,get:()=>h,set:f=>{h=f}})})();';
  const Nativo = window.Worker, l = window.__hilos = [], ya = () => performance.now(), { createObjectURL } = URL, DATA = 'data:text/javascript,';
  URL.createObjectURL = function (o) { return createObjectURL.call(this, /javascript/.test(o?.type || '') ? new Blob([sonda, o], { type: o.type }) : o); };
  window.Worker = class extends Nativo {
    constructor(url, ...x) {
      const pide = ya(); super(String(url).startsWith(DATA) ? DATA + encodeURIComponent(sonda) + String(url).slice(DATA.length) : url, ...x);
      const pila = (new Error().stack || '').split('\n').slice(2), q = this.__q = { de: (pila.find(f => !/three@/.test(f)) || '').trim().replace(/^at /, '').replace(/https?:\/\/[^/]+\//, ''), pide, costo: ya() - pide, enviados: 0, tareas: [], llega: 0 }; l.push(q);
      this.addEventListener('message', e => { const s = e.data?.__sonda; if (!s) { q.llega ||= ya(); return; } e.stopImmediatePropagation(); const t0 = performance.timeOrigin; if (s[0] === 'arranca') Object.assign(q, { nace: s[1] - t0, arranca: s[2] - t0 }); else q.tareas.push([s[1] - t0, s[2] - t0]); });
    }
    postMessage(...x) { if (this.__q) this.__q.enviados++; return super.postMessage(...x); }
  };
  // Testigo 1: un hilo abierto lo primero hace siempre la misma cuenta. Cuanto más tarda, menos procesador le toca
  const T = window.__testigos = { pulso: [], nuevos: [], origen: performance.timeOrigin };
  const pulso = new Nativo(DATA + encodeURIComponent('let x=0;const l=[];const g=()=>{const t=performance.now();for(let i=0;i<8e5;i++)x=(x*1.0000001+i)%1e9;l.push([performance.timeOrigin+t,performance.now()-t]);setTimeout(g,100)};onmessage=()=>postMessage(l);g();')); T.pedir = () => new Promise(r => { pulso.onmessage = e => r(e.data); pulso.postMessage(0); });
  // Testigo 2: cada segundo, un hilo nuevo y un fichero pequeño
  const cada = setInterval(() => {
    if (performance.now() > 60000) return clearInterval(cada);
    const n = { pide: performance.now() }; T.nuevos.push(n); const w = new Nativo(DATA + 'postMessage(performance.timeOrigin+performance.now())'); w.onmessage = e => { n.arranca = e.data - performance.timeOrigin; w.terminate(); };
    fetch('version.json?t=' + Math.round(n.pide)).then(r => r.arrayBuffer()).catch(() => {});
  }, 1000);
}

for (let v = 0; v < veces; v++) {
  const nav = await abrir(), page = await (await nav.newContext({ viewport: { width: 640, height: 360 }, locale: 'es-ES' })).newPage(); page.on('pageerror', e => console.log('ERROR', e.message.slice(0, 200)));
  if (three) await page.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', r => r.fulfill({ path: join(three, new URL(r.request().url()).pathname.replace('/npm/three@0.160.0/', '')), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  await page.addInitScript(() => performance.setResourceTimingBufferSize(4000)); await page.addInitScript(espiar, { nivel: op('nivel', 'ultra'), windows: WINDOWS });
  await page.goto(`http://127.0.0.1:${S.address().port}/index.html?intro=0`, { waitUntil: 'commit', timeout: 120000 });
  await page.waitForFunction(h => window.Malkevnia?.diagnostico?.arranque?.some(f => f.fase.trim() === h), hasta, { timeout: 400000, polling: 100 });
  const r = await page.evaluate(async () => {
    const T = window.__testigos, pulso = await T.pedir();
    return { pulso: pulso.map(([t, d]) => [t - T.origen, d]), nuevos: T.nuevos, hilos: window.__hilos, version: window.Malkevnia.unificada, nucleos: navigator.hardwareConcurrency, fases: window.Malkevnia.diagnostico.arranque.map(f => ({ ...f, fase: f.fase.trim() })), tandas: window.Malkevnia.adelanto?.res?.tandas,
      ficheros: performance.getEntriesByType('resource').map(q => [q.name.replace(/https?:\/\/[^/]+\//, ''), q.startTime, q.responseEnd, q.initiatorType]) };
  });
  await nav.close();
  const s = x => (Number.isFinite(x) ? (x / 1000).toFixed(2) : '—').padStart(8), F = r.fases.find(f => f.fase === hasta);
  console.log(`\n■ vez ${v + 1} · nave ${r.version} · ${r.nucleos} hilos de procesador · «${hasta}» acaba a los ${s(F.desde + F.ms).trim()} s`);
  console.log('HILOS          se pide    nace arranca  empieza    acaba  trabajó  le llega a la página');
  for (const q of r.hilos) console.log(`             ${s(q.pide)}${s(q.nace)}${s(q.arranca)}${s(q.tareas[0]?.[0])} ${s(q.tareas.at(-1)?.[1])} ${s(q.tareas.reduce((x, [d, h]) => x + h - d, 0))} ${s(q.llega)}   ${q.tareas.length}/${q.enviados} · ${q.de}`);
  const base = r.pulso.map(x => x[1]).sort((x, y) => x - y)[Math.floor(r.pulso.length * .1)], seg = Math.ceil((F.desde + F.ms) / 1000);
  const filas = Array.from({ length: seg }, (_, i) => { const l = r.pulso.filter(([t]) => t >= i * 1000 && t < i * 1000 + 1000), n = r.nuevos.find(x => x.pide >= i * 1000 && x.pide < i * 1000 + 1000), f = n && r.ficheros.find(x => x[0] === 'version.json?t=' + Math.round(n.pide));
    return `${String(i).padStart(4)} s   ${l.length ? String(Math.round(100 * base * l.length / l.reduce((x, y) => x + y[1], 0))).padStart(4) + ' %' : '   0 %'}   ${n ? (n.arranca ? Math.round(n.arranca - n.pide) + ' ms' : 'nunca').padStart(9) : '        —'}   ${f ? (Math.round(f[2] - f[1]) + ' ms').padStart(9) : '        —'}`; });
  console.log('TESTIGOS   procesador de uno ya abierto · arrancar uno nuevo · traer un fichero pequeño\n' + filas.join('\n'));
  const tarde = r.ficheros.filter(x => x[2] - x[1] > TARDE && !/version\.json\?t=/.test(x[0]) && x[2] > 3000).sort((x, y) => y[2] - x[2]);
  console.log(`FICHEROS que tardan más de ${TARDE} ms (${tarde.length})`); for (const x of tarde.slice(0, 25)) console.log(`${s(x[1])} →${s(x[2])}   ${x[3]} ${x[0].slice(0, 110)}`);
  console.log('FASES'); for (const f of r.fases.filter(f => f.ms > 0).sort((x, y) => x.desde + x.ms - y.desde - y.ms).slice(-9)) console.log(`${s(f.desde)} →${s(f.desde + f.ms)}   ${f.fase}`);
}
S.close();
