// Lo que cuestan los sombreadores de la nave sin la nave: todos de golpe, de uno en uno, y otra vez cuando el navegador ya los conoce.
//
//   node carga/sombreadores.mjs --lista <sombreadores-ultra.json> [--angle d3d11-warp] [--salida carpeta] [--modos todos,uno,hilo]
//
//   todos   se piden los ciento y pico a la vez, como hace la nave. Tres visitas con el mismo perfil: la segunda y la tercera dicen cuánto
//           ahorra lo que Chrome guarda, y cuántos guarda.
//   uno     de uno en uno: lo que tarda cada uno, y cuáles son los caros. La segunda visita enseña cuáles no estaban guardados.
//   hilo    primero en un Worker y luego en la página: si el navegador los reparte entre los dos, los de la página salen gratis.
//
// La lista la hace construir.py: los textos exactos que pide la nave en su orden, sin repetir.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { parseArgs } from 'node:util';
import { guardado } from './guardado.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const { values: op } = parseArgs({ options: { lista: { type: 'string' }, angle: { type: 'string' }, salida: { type: 'string', default: 'medidas-carga' }, modos: { type: 'string', default: 'todos,uno,hilo' }, puerto: { type: 'string', default: '4590' } } });
const windows = process.platform === 'win32', salida = path.resolve(op.salida); fs.mkdirSync(salida, { recursive: true });

// vale también unificada/horno/gemelos.json, que lleva los de los cuatro niveles: el lienzo se pide entonces como el de la lista de siempre
const lista = JSON.parse(fs.readFileSync(op.lista, 'utf8'));
if (!lista.ext) { const { ext, atributos } = JSON.parse(fs.readFileSync(new URL('./sombreadores-ultra.json', import.meta.url), 'utf8')); Object.assign(lista, { ext, atributos }); }
const COMPILAR = `
const { ext, atributos, lineas, p } = await (await fetch('/lista.json')).json(), l = lineas.split('\\n');
const poner = (q) => { const o = []; for (let i = 0; i < q.length; i += 2) for (let k = 0; k < q[i + 1]; k++) o.push(l[q[i] + k]); return o.join('\\n'); };
const textos = p.map(([v, f, fijos]) => [poner(v), poner(f), fijos]);
export const nombres = textos.map(([v, f]) => ((f.match(/#define SHADER_NAME (.*)/) || v.match(/#define SHADER_NAME (.*)/) || f.match(/#define SHADER_TYPE (.*)/) || [])[1] || '?').trim() + ' ' + v.length + '+' + f.length);
const canal = new MessageChannel(), soltar = () => new Promise((r) => { canal.port1.onmessage = r; canal.port2.postMessage(0); });
export async function compilar(lienzo, cupo) {
  const gl = lienzo.getContext('webgl2', atributos); for (const x of ext) gl.getExtension(x);
  const K = gl.getExtension('KHR_parallel_shader_compile').COMPLETION_STATUS_KHR, t0 = performance.now(), T = [], vuelo = []; let a = 0, pedirlos = 0, malos = 0;
  const uno = (tipo, texto) => { const s = gl.createShader(tipo); gl.shaderSource(s, texto); gl.compileShader(s); return s; };
  while (a < textos.length || vuelo.length) {
    const t = performance.now();
    for (; vuelo.length < cupo && a < textos.length; a++) {
      const [vs, fs, fijos] = textos[a], q = gl.createProgram(), v = uno(gl.VERTEX_SHADER, vs), f = uno(gl.FRAGMENT_SHADER, fs), t = performance.now();
      gl.attachShader(q, v); gl.attachShader(q, f); for (const [i, n] of fijos) gl.bindAttribLocation(q, i, n);
      gl.linkProgram(q); vuelo.push([a, q, t]);
    }
    gl.flush(); pedirlos += performance.now() - t; await soltar();
    // Chrome solo sabe sin esperar si están listos los 128 últimos: a los más viejos no se les pregunta hasta que estos acaban
    const mirar = vuelo.slice(-100), hechos = mirar.filter(([, q]) => gl.getProgramParameter(q, K));
    for (const x of hechos.length === mirar.length ? vuelo.slice() : hechos) { if (!gl.getProgramParameter(x[1], gl.LINK_STATUS)) malos++; T[x[0]] = Math.round((performance.now() - x[2]) * 10) / 10; vuelo.splice(vuelo.indexOf(x), 1); }
  }
  gl.finish(); return { total: Math.round(performance.now() - t0), pedirlos: Math.round(pedirlos), malos, T };
}`;
const PAGINA = `<!doctype html><meta charset="utf-8"><title>sombreadores</title><script type="module">
import { compilar, nombres } from '/compilar.js';
window.nombres = nombres; window.compilar = (cupo) => compilar(document.createElement('canvas'), cupo);
window.enHilo = (cupo) => new Promise((ok, mal) => { const w = new Worker('/hilo.js', { type: 'module' }); w.onmessage = (e) => ok(e.data); w.onerror = (e) => mal(new Error(e.message)); w.postMessage(cupo); });
</script>`;
const HILO = `let cupo; const c = new Promise((r) => { onmessage = (e) => r(e.data); }); const { compilar } = await import('/compilar.js'); postMessage(await compilar(new OffscreenCanvas(4, 4), await c));`;
const cosas = { '/': ['text/html', PAGINA], '/compilar.js': ['text/javascript', COMPILAR], '/hilo.js': ['text/javascript', HILO], '/lista.json': ['application/json', JSON.stringify(lista)] };
await new Promise((ok) => http.createServer((q, r) => { const c = cosas[q.url]; if (!c) return r.writeHead(404).end(); r.writeHead(200, { 'Content-Type': c[0] + '; charset=utf-8' }).end(c[1]); }).listen(Number(op.puerto), '127.0.0.1', ok));

const abrir = async (perfil) => {
  const args = ['--ignore-gpu-blocklist', ...(op.angle ? [`--use-angle=${op.angle}`] : windows ? ['--use-angle=d3d11'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-angle-features=enableParallelCompileAndLink'])];
  for (const channel of windows ? ['chrome', 'msedge', undefined] : [undefined]) try { return await chromium.launchPersistentContext(perfil, { headless: true, args, channel }); } catch (e) { if (!channel) throw e; }
};
const s = (ms) => (ms / 1000).toFixed(2), todo = {};
async function visita(perfil, etiqueta, hacer, { espera = 3000 } = {}) {
  const c = await abrir(perfil), p = c.pages()[0] ?? (await c.newPage()); p.on('pageerror', (e) => console.log('ERROR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('consola', m.text()));
  let r; try { await p.goto(`http://localhost:${op.puerto}/`); await p.waitForFunction(() => window.compilar, null, { timeout: 60_000 }); r = await p.evaluate(hacer); r.nombres = await p.evaluate(() => window.nombres); await p.waitForTimeout(espera); } catch (e) { console.log(etiqueta, 'FALLO', e.message.split('\n')[0]); }
  await c.close(); const g = guardado(perfil); if (r) { todo[etiqueta] = r; r.guardado = g; } return r;
}
const dice = (r) => `${s(r.total)} s (${s(r.pedirlos)} en pedirlos)${r.malos ? ` · ${r.malos} MAL` : ''}`, resto = (r) => ` · quedan guardados ${JSON.stringify(r.guardado)}`;
for (const modo of op.modos.split(',')) {
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'sombras-'));
  if (modo === 'todos') for (let v = 1; v <= 3; v++) { const r = await visita(perfil, `todos-${v}`, () => window.compilar(1e9)); if (r) console.log(`todos de golpe, visita ${v}: ${r.T.length} en ${dice(r)}${resto(r)}`); }
  if (modo === 'cupo') for (let v = 1; v <= 2; v++) { const r = await visita(perfil, `cupo-${v}`, () => window.compilar(16)); if (r) console.log(`de dieciséis en dieciséis, visita ${v}: ${dice(r)}${resto(r)}`); }
  if (modo === 'uno') {
    const a = await visita(perfil, 'uno-1', () => window.compilar(1)), b = await visita(perfil, 'uno-2', () => window.compilar(1));
    if (a) { const o = a.T.map((t, i) => [t, i]).sort((x, y) => y[0] - x[0]), suma = a.T.reduce((x, y) => x + y, 0); console.log(`de uno en uno: ${dice(a)}${resto(a)} · los diez más caros son el ${Math.round((o.slice(0, 10).reduce((x, y) => x + y[0], 0) / suma) * 100)} %`); console.log(o.slice(0, 45).map(([t, i]) => `   ${String(t).padStart(7)} ms  n.º ${i} ${a.nombres[i]}${b ? `  (luego ${b.T[i]})` : ''}`).join('\n')); }
    if (b) console.log(`otra vez, de uno en uno: ${dice(b)} · ${b.T.filter((t, i) => t > 0.5 * a.T[i] && a.T[i] > 10).length} vuelven a costar más de la mitad que la primera vez${resto(b)}`);
  }
  if (modo === 'hilo') { const r = await visita(perfil, 'hilo', async () => { const h = await window.enHilo(1e9), g = await window.compilar(1e9); return { ...g, hilo: h }; }); if (r) console.log(`en un Worker: ${dice(r.hilo)} · y luego en la página: ${dice(r)}${resto(r)}`); }
  fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
}
fs.writeFileSync(path.join(salida, 'sombreadores.json'), JSON.stringify(todo));
process.exit(0);
