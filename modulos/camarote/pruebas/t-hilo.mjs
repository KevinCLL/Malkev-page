// Las texturas pintadas en otro hilo: qué pasa si va bien y si algo falla.   node t-hilo.mjs [calidad] [raiz] [casos separados por comas]
//   antes (se encargan antes de que haya sala) · antes-otra (se encargan con otra calidad: hay que volver a empezar) ·
//   solo-blob (la página solo deja abrir hilos desde un Blob) · sin-data (el navegador se niega a abrirlos desde una dirección data:) ·
//   normal · sin-worker (el navegador no lo tiene) · csp (la página lo prohíbe) · sin-offscreen (sin lienzos en el otro hilo) · a-medias (revienta en la alfombra)
// Un hilo que ha trabajado no se cierra hasta que nadie mira la página: cerrarlo durante la carga la para hasta que la tarjeta contesta.
//   antes-tarde (ya están todas cuando se monta) · mudo (no contesta nunca: 9 s de espera) · cierre (se desmonta a mitad de la carga) · cambio (cambia la calidad mientras llegan) ·
//   dormida (la nave carga detrás de la web: la página dice que está oculta, pero alguien la está mirando)
import { S } from './sesion.mjs'; import fs from 'fs'; import http from 'http'; import path from 'path'; import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright');
const [,, cal = 'alta', raiz = S + '/camarote', cuales = 'normal,antes,antes-tarde,antes-otra,solo-blob,sin-data,sin-worker,csp,sin-offscreen,a-medias,mudo,cierre,cambio,dormida'] = process.argv;
const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css' };
let csp = null;
const srv = http.createServer((q, r) => { const f = path.join(raiz, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': tipos[path.extname(f)] || 'application/octet-stream', ...(csp && f.endsWith('.html') ? { 'content-security-policy': csp } : {}) }); r.end(d); } }); }).listen(0);
const espia = () => {
  window.__H = { hechos: 0, cerrados: 0, mensajes: 0, fallos: 0, largas: [] };
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__H.largas.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch {}
  const W = window.Worker; if (!W) return;
  window.Worker = class extends W { constructor(...a) { super(...a); __H.hechos++; this.addEventListener('message', (e) => { __H.mensajes++; }); this.addEventListener('error', (e) => { __H.fallos++; __H.motivo = e.message || 'sin motivo'; }); } terminate() { __H.cerrados++; super.terminate(); } };
};
// cambia el código que viaja al otro hilo, vaya en la propia dirección o en un Blob
const conCodigo = (f) => `(() => { const f = ${f}, B = window.Blob; window.Blob = class extends B { constructor(p = [], o) { super(p.length === 1 && typeof p[0] === 'string' && p[0].includes('const OBRAS') ? [f(p[0])] : p, o); } };
  const W = window.Worker, d = 'data:text/javascript;charset=utf-8,'; window.Worker = class extends W { constructor(u, ...x) { super(String(u).startsWith(d) ? d + encodeURIComponent(f(decodeURIComponent(String(u).slice(d.length)))) : u, ...x); } }; })();`;
const CASOS = {
  normal: {}, antes: { mas: '&adelanta=' + cal }, 'antes-tarde': { mas: `&adelanta=${cal}&tras=6000` }, 'antes-otra': { mas: `&adelanta=${cal === 'baja' ? 'alta' : 'baja'}&tras=150`, hilos: 2 }, 'sin-worker': { antes: 'delete window.Worker; window.Worker = undefined;' }, csp: { csp: "worker-src 'none'", hilos: 2 }, 'solo-blob': { csp: 'worker-src blob:', hilos: 2 }, 'sin-data': { antes: `(() => { const W = window.Worker; window.Worker = class extends W { constructor(u, ...x) { if (String(u).startsWith('data:')) throw new DOMException('aposta', 'SecurityError'); super(u, ...x); } }; })();` },
  'sin-offscreen': { antes: conCodigo(`(t) => 'self.OffscreenCanvas = undefined;' + t`) }, 'a-medias': { antes: conCodigo(`(t) => t.replace('const pintarAlfombra = function pintarAlfombra(c) {', 'const pintarAlfombra = function pintarAlfombra(c) { throw new Error("aposta");')`) },
  mudo: { antes: conCodigo(`(t) => 'onmessage = () => {};'`) }, cierre: { cierra: true }, cambio: { cambia: true },
  dormida: { mas: '&adelanta=' + cal, antes: `Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });` },
};
const huella = () => {
  const r = {}, M = C._interno.M; const h = (d) => { let a = 2166136261; for (let i = 0; i < d.length; i++) { a ^= d[i]; a = Math.imul(a, 16777619); } return (a >>> 0).toString(16); };
  for (const k in M) for (const c of ['map', 'normalMap']) { const t = M[k][c]; if (!t?.isDataTexture) continue; const im = t.image; r[k + '.' + c] = `${im.width}x${im.height} ${im.data ? h(im.data) : 'VACÍA'} v${t.version}`; } return r;
};
// como si se cambiara de pestaña: entonces se cierran los que quedan abiertos. Se cambia lo que dice el navegador, no lo que diga la página
const ocultar = () => { const a = __H.cerrados, P = Document.prototype, d = Object.getOwnPropertyDescriptor(P, 'hidden'); Object.defineProperty(P, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); Object.defineProperty(P, 'hidden', d); return a; };
let base = null, mal = 0; const guarda = {};
for (const n of cuales.split(',')) {
  const k = CASOS[n]; csp = k.csp || null;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), ctx = await b.newContext({ viewport: { width: 640, height: 360 } }), p = await ctx.newPage(), av = [];
  p.on('console', (m) => { if (/GPU stall|GL Driver|Automatic fallback/.test(m.text())) return; if (['error', 'warning'].includes(m.type())) av.push(m.type() + ': ' + m.text().slice(0, 260)); }); p.on('pageerror', (e) => av.push('excepción: ' + e.message));
  await p.route('**://cdn.jsdelivr.net/npm/three@0.160.0/**', (r) => { const u = new URL(r.request().url()).pathname.replace('/npm/three@0.160.0/', ''); r.fulfill({ path: path.join(S, 'cdn/three', u), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.route('**://fonts.googleapis.com/**', (r) => r.fulfill({ path: path.join(S, 'cdn/fuentes', /family=Caveat/.test(r.request().url()) && !/Orbitron/.test(r.request().url()) ? 'caveat.css' : 'base.css'), contentType: 'text/css', headers: { 'access-control-allow-origin': '*' } }));
  await p.route('**://fonts.gstatic.com/**', (r) => { const f = path.join(S, 'cdn/fuentes', new URL(r.request().url()).pathname.slice(1).replaceAll('/', '_')); fs.existsSync(f) ? r.fulfill({ path: f, contentType: 'font/woff2', headers: { 'access-control-allow-origin': '*' } }) : r.abort(); });
  await p.addInitScript(espia); if (k.antes) await p.addInitScript(k.antes);
  await p.goto(`http://localhost:${srv.address().port}/completa.html?calidad=${cal}${k.mas || ''}`);
  if (k.cierra || k.cambia) {
    await p.waitForFunction('!!window.C && __H.hechos > 0', null, { polling: 5, timeout: 60000 });
    if (k.cierra) { const r = await p.evaluate(async (o) => { const antes = __H.mensajes; C.dispose(); const l = await C.listo; await new Promise((r) => setTimeout(r, 1500)); const pronto = (0, eval)(o)(); return { mensajesAntes: antes, mensajes: __H.mensajes, listo: l === null ? 'null' : typeof l, hechos: __H.hechos, cerradosPronto: pronto, cerrados: __H.cerrados, hijos: scene.children.map((q) => q.name || q.type).join(','), dom: document.querySelectorAll('[class^=cmr-]').length }; }, `(${ocultar})`); console.log(n.padEnd(14), JSON.stringify(r), 'avisos', av.length, av.join(' | ')); const bien = r.hechos === r.cerrados && r.cerradosPronto === 0 && r.listo === 'null' && r.dom === 0 && !av.filter((x) => !/reading 'calls'|Cannot read/.test(x)).length; if (!bien) mal++; await b.close(); continue; }
    await p.evaluate(() => { C.setCalidad('media'); setTimeout(() => C.setCalidad('baja'), 30); setTimeout(() => C.setCalidad('alta'), 90); });
  }
  await p.waitForFunction('!!window.listo', null, { timeout: 120000, polling: 100 }).catch(() => { av.push('NO LLEGA A listo'); });
  const h = await p.evaluate(huella), pronto = await p.evaluate(ocultar), e = await p.evaluate(() => ({ ...__H, largas: undefined, ms: info.ms, peor: Math.max(0, ...__H.largas.map((x) => x[1])), larga: __H.largas.filter((x) => x[1] >= 50).length, vis: C.grupo.visible }));
  await p.evaluate('ver(1.5,1.65,2.6,-0.5,1.1,-2.5)'); await p.screenshot({ path: `${S}/shots/hilo-${cal}-${n}.png` }); base ??= h; guarda[n] = h;
  const dif = Object.keys(base).filter((q) => base[q].split(' v')[0] !== h[q]?.split(' v')[0]), vacias = Object.entries(h).filter(([, v]) => /VACÍA/.test(v)).map(([q]) => q);
  console.log(n.padEnd(14), JSON.stringify(e), 'cerrados antes de tiempo', pronto, 'texturas', Object.keys(h).length, 'distintas de la primera:', dif.join(' ') || 'ninguna', vacias.length ? 'VACÍAS: ' + vacias : '', 'avisos', av.length, av.join(' | '));
  if (vacias.length || av.some((x) => /excepción|NO LLEGA/.test(x)) || (/^(normal|antes|antes-tarde|dormida)$/.test(n) && (e.fallos || e.mensajes !== 13)) || (/^(normal|antes|solo-blob|sin-data|dormida)/.test(n) && (dif.length || e.hechos !== (k.hilos || 1))) || e.hechos !== e.cerrados || pronto > e.fallos) { mal++; console.log('   ^ mal'); }
  await b.close();
}
fs.writeFileSync(`${S}/logs/hilo-${cal}.json`, JSON.stringify(guarda, null, 1)); console.log(mal ? `MAL: ${mal}` : 'BIEN'); srv.close();
