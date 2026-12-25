// Qué hacen los hilos que pintan los lienzos de la carga (unificada/grabadora.js y pintor.js): cuánto trabajan, cuándo acaban, qué dibujos les cuestan más y cuánto
// les queda por hacer cuando la nave ya no tiene otra cosa que esperar.
//
//   node carga/pintores.mjs --nave <carpeta> [--encima carga/grab] [--hilos 1,2,3] [--veces 1] [--visitas 2] [--ventana] [--angle d3d11] [--three carpeta]
//
// Los hilos van cronometrados, y eso los frena un poco: para saber cuánto tarda la nave está medir.mjs. Con --ventana abre un navegador de verdad, que es
// como se ve lo que cuesta con la tarjeta.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { parseArgs } from 'node:util';
import { servir } from './servidor.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const { values: op } = parseArgs({ options: { nave: { type: 'string' }, encima: { type: 'string', default: '' }, hilos: { type: 'string', default: '1,2,3' }, veces: { type: 'string', default: '1' }, visitas: { type: 'string', default: '2' }, ventana: { type: 'boolean', default: false }, angle: { type: 'string' }, three: { type: 'string' }, puerto: { type: 'string', default: '4750' }, nivel: { type: 'string', default: 'ultra' } } });
const windows = process.platform === 'win32', s = (ms) => (ms / 1000).toFixed(2); await servir(op.nave, +op.puerto, { encima: op.encima.split('+').filter(Boolean) });
const args = ['--ignore-gpu-blocklist', ...(op.angle ? [`--use-angle=${op.angle}`] : windows ? ['--use-angle=d3d11'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-angle-features=enableParallelCompileAndLink'])];
const abrir = async (perfil) => { for (const channel of windows ? ['chrome', 'msedge', undefined] : [undefined]) try { return await chromium.launchPersistentContext(perfil, { headless: !op.ventana, viewport: { width: 1280, height: 720 }, locale: 'es-ES', args, channel }); } catch (e) { if (!channel) throw e; } };
const cambiar = (t, cambios) => { for (const [a, b] of cambios) { if (t.split(a).length !== 2) throw new Error(`pintores.mjs: ha cambiado el fichero y ya no está «${a.slice(0, 70)}»`); t = t.replace(a, () => b); } return t; };

// en el hilo: de qué lienzo es cada rato, cuánto cuesta entregarlo y cuándo entra y sale cada mensaje
const PINTOR = [
  ['textos, lienzo: id => (quien = lienzos.get(id)).ahora,', 'textos, lienzo: id => { rato(id); return (quien = lienzos.get(id)).ahora; },'],
  ['case O.ENTREGA: entregar(id, n[i + 1]); return i + 2;', 'case O.ENTREGA: { rato(-1); const t = performance.now(), c = lienzos.get(id).g.canvas; C.px[id] = c.width * c.height; entregar(id, n[i + 1]); const d = performance.now() - t; C.da[id] = (C.da[id] || 0) + d; C.desde.push([t0 + t, d, id]); rato(-1); return i + 2; }'],
  ['let cola = Promise.resolve(), actual = null;', `const t0 = performance.timeOrigin, C = { dibuja: {}, da: {}, px: {}, letras: 0, mensajes: [], desde: [] }; let suyo = -1, va = performance.now(), sigue = -1;
function rato(id) { const t = performance.now(); C.dibuja[suyo] = (C.dibuja[suyo] || 0) + t - va; suyo = id; va = t; }
let cola = Promise.resolve(), actual = null;`],
  ['  actual = ejecutar(actual, n, 0, n.length, mundo);', '  const empieza = performance.now(); C.letras += empieza - entra; rato(sigue); actual = ejecutar(actual, n, 0, n.length, mundo); sigue = suyo; rato(-1); C.mensajes.push([t0 + empieza, performance.now() - empieza, n.length]);'],
  ['async function pintar({ n, textos: t, cosas: c, letras, hojas: h, caras }) {', 'async function pintar({ n, textos: t, cosas: c, letras, hojas: h, caras }) { const entra = performance.now();'],
  ['function vaciar() {', 'function vaciar() { console.log("PINTOR " + JSON.stringify(C));'],
];
// en la página: qué módulo pidió cada lienzo
const GRABADORA = [['cuenta.lienzos++;', "cuenta.lienzos++; (globalThis.__nace ||= {})[this._.id] = new Error().stack.split('\\n').slice(2).map((x) => x.match(/\\/([^/?)]+\\.(?:js|html))[^:]*:(\\d+)/)).filter((m) => m && !/^(lienzos|grabadora)/.test(m[1])).map((m) => m[1] + ':' + m[2])[0];"]];

for (let vez = 1; vez <= +op.veces; vez++) for (const hilos of op.hilos.split(',')) {
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'pintores-'));
  for (let visita = 1; visita <= +op.visitas; visita++) {
    const c = await abrir(perfil), p = c.pages()[0] ?? (await c.newPage()), partes = [];
    p.on('pageerror', (e) => console.log('ERROR', e.message)); p.on('console', (m) => { if (m.text().startsWith('PINTOR ')) partes.push(JSON.parse(m.text().slice(7))); else if (/grabadora/.test(m.text())) console.log('·', m.text()); });
    await p.addInitScript((preset) => { try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset, dinamica: false })); } catch { /* sin almacén */ } }, op.nivel);
    for (const [f, l] of [['pintor', PINTOR], ['grabadora', GRABADORA]]) await c.route(`**/unificada/${f}.js`, async (r) => r.fulfill({ body: cambiar(await (await r.fetch()).text(), l), contentType: 'text/javascript' }));
    if (op.three) await c.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', (r) => r.fulfill({ path: path.join(op.three, new URL(r.request().url()).pathname.replace('/npm/three@0.160.0/', '')), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
    await p.goto(`http://localhost:${op.puerto}/index.html?intro=0&grabadora=1&pintores=${hilos}`, { waitUntil: 'commit' }); await p.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 240_000 });
    const r = await p.evaluate(async () => { await window.Malkevnia.preparada; const lista = performance.now(); await new Promise((ok) => setTimeout(ok, 1500)); return { lista, origen: performance.timeOrigin, nace: window.__nace, cuenta: window.MALKEVNIA_GRABADORA?.cuenta, nucleos: navigator.hardwareConcurrency, navegador: navigator.userAgent.match(/Chrome\/[\d.]+/)?.[0], fases: Object.fromEntries((window.Malkevnia.diagnostico?.arranque || []).map((f) => [f.fase.trim(), [f.desde, f.ms]])) }; });
    const obra = r.fases.obra ?? [0, 0]; console.log(`\n── ${hilos} ${hilos === '1' ? 'hilo' : 'hilos'} · vez ${vez} · visita ${visita} (${r.navegador}, ${r.nucleos} núcleos): lista a los ${s(r.lista)} s · módulos ${s(r.fases['módulos']?.[0] ?? 0)}+${s(r.fases['módulos']?.[1] ?? 0)} · obra ${s(obra[0])}+${s(obra[1])}`);
    console.log('   en la página ', JSON.stringify(r.cuenta)); const M = new Map();
    partes.forEach((C, k) => {
      const m = C.mensajes.map(([t, d, n]) => [t - r.origen, d, n]).filter(([, , n]) => n), tarde = m.filter(([t, d]) => t + d > obra[0]), suma = (l) => l.reduce((x, [, d]) => x + d, 0), ids = Object.keys(C.px);
      if (m.length) console.log(`   hilo ${k + 1}  ${Math.round(suma(m))} ms de trabajo entre los ${s(m[0][0])} y los ${s(Math.max(...m.map(([t, d]) => t + d)))} s · ${ids.length} lienzos, ${(ids.reduce((x, id) => x + C.px[id], 0) / 1e6).toFixed(1)} Mpx · entregarlos ${Math.round(Object.values(C.da).reduce((a, b) => a + b, 0))} ms · letras ${Math.round(C.letras)} ms · con los módulos ya acabados, ${Math.round(suma(tarde))} ms en ${C.desde.filter(([t]) => t - r.origen > obra[0]).length} entregas`);
      for (const id of new Set([...Object.keys(C.dibuja), ...ids])) if (+id >= 0) { const q = r.nace?.[id] ?? 'traído de otro hilo', x = M.get(q) ?? M.set(q, { n: 0, px: 0, ms: 0, da: 0 }).get(q); x.n++; x.px += C.px[id] || 0; x.ms += C.dibuja[id] || 0; x.da += C.da[id] || 0; }
    });
    console.log('   lo que más cuesta  ' + [...M].sort((a, b) => b[1].ms + b[1].da - a[1].ms - a[1].da).slice(0, 14).map(([q, x]) => `${q} ${x.n}: ${(x.px / 1e6).toFixed(1)} Mpx, ${Math.round(x.ms)}+${Math.round(x.da)} ms`).join(' · '));
    await c.close();
  }
  fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
}
process.exit(0);
