// Cuánto trabaja la página mientras la nave carga, sin nada en medio que la estorbe. Para comparar cambios pequeños.
//
//   node carga/trabajo.mjs --nave <carpeta> --caso antes= --caso despues=<capa>+<capa>?<dirección> [--veces 5] [--visitas 2] [--nivel ultra]
//                          [--three <carpeta>] [--espera 4000] [--angle d3d11] [--punto]
//
// medir.mjs mide el reloj, que depende de la tarjeta y de lo que haga la máquina, y su sonda cuenta también. Aquí Chrome dice cuánto ha estado
// ocupado el hilo de la página hasta que la nave está lista: en total, ejecutando JavaScript, compilándolo y con los estilos. Son milisegundos de
// procesador, así que se notan cambios de un 2 % con cinco vueltas. Los casos se alternan y cada vuelta empieza con un perfil vacío.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { parseArgs } from 'node:util';
import { servir } from './servidor.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const { values: op } = parseArgs({ options: { nave: { type: 'string' }, caso: { type: 'string', multiple: true }, veces: { type: 'string', default: '5' }, visitas: { type: 'string', default: '2' }, nivel: { type: 'string', default: 'ultra' }, three: { type: 'string' }, punto: { type: 'boolean' }, espera: { type: 'string', default: '4000' }, angle: { type: 'string' }, puerto: { type: 'string', default: '4960' }, json: { type: 'string' } } });
const windows = process.platform === 'win32';
const casos = op.caso.map((c, i) => { const [nombre, ...dir] = c.split('='), [rutas, consulta = 'intro=0'] = dir.join('=').split('?'); return { nombre, encima: rutas.split('+').filter(Boolean), consulta, puerto: Number(op.puerto) + i, visitas: [] }; });
for (const c of casos) await servir(op.nave, c.puerto, { encima: c.encima, three: op.three });
const args = ['--ignore-gpu-blocklist', ...(op.angle ? [`--use-angle=${op.angle}`] : windows ? ['--use-angle=d3d11'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-angle-features=enableParallelCompileAndLink'])];
const abrir = async (perfil) => { for (const channel of windows ? ['chrome', 'msedge', undefined] : [undefined]) try { return await chromium.launchPersistentContext(perfil, { headless: true, channel, viewport: { width: 640, height: 360 }, locale: 'es-ES', args }); } catch (e) { if (!channel) throw e; } };

for (let vez = 1; vez <= Number(op.veces); vez++) for (const caso of vez % 2 ? casos : [...casos].reverse()) {
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'trabajo-'));
  for (let visita = 1; visita <= Number(op.visitas); visita++) {
    const c = await abrir(perfil), p = c.pages()[0] ?? (await c.newPage()), cdp = await c.newCDPSession(p);
    p.on('pageerror', (e) => console.log(`   excepción en ${caso.nombre}: ${e.message}`));
    await p.addInitScript((preset) => { try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset, dinamica: false })); } catch { /* sin almacén */ } }, op.nivel);
    // --punto, como en medir.mjs: se dibuja todo, recortado a un píxel. Sin tarjeta gráfica, dibujar la nave entera ocupa todos los núcleos
    if (op.punto) await p.addInitScript(() => {
      const P = WebGL2RenderingContext.prototype, TIJERA = 0x0c11, { enable, disable, scissor } = P, vistos = new WeakSet();
      P.disable = function (que) { if (que !== TIJERA) disable.call(this, que); }; P.scissor = () => {};
      for (const L of [HTMLCanvasElement, window.OffscreenCanvas]) { const g = L.prototype.getContext; L.prototype.getContext = function (...a) { const c = g.apply(this, a); if (c instanceof WebGL2RenderingContext && !vistos.has(c)) { vistos.add(c); enable.call(c, TIJERA); scissor.call(c, 0, 0, 1, 1); } return c; }; }
    });
    await p.addInitScript(() => { window.__fases = {}; for (const e of ['ready', 'loaded']) addEventListener(`malkevnia:${e}`, () => { window.__fases[e] ??= performance.now(); }); });
    await cdp.send('Performance.enable', { timeDomain: 'threadTicks' });
    await p.goto(`http://localhost:${caso.puerto}/index.html?${caso.consulta}`, { waitUntil: 'commit' });
    await p.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 200_000, polling: 100 });
    const { lista: reloj, nave = 0, modulos = 0 } = await p.evaluate(async () => { await window.Malkevnia.preparada; const lista = performance.now(); return { lista, nave: window.__fases.ready, modulos: window.__fases.loaded }; });
    const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
    (caso.visitas[visita - 1] ??= []).push({ total: m.TaskDuration * 1000, js: m.ScriptDuration * 1000, compilar: (m.V8CompileDuration || 0) * 1000, estilos: ((m.LayoutDuration || 0) + (m.RecalcStyleDuration || 0)) * 1000, nave, modulos, lista: reloj });
    await p.evaluate(() => document.getElementById('go').click()); await p.waitForTimeout(Number(op.espera)); await c.close();
  }
  fs.rmSync(perfil, { recursive: true, force: true });
  const u = caso.visitas.map((v) => { const x = v.at(-1); return `${Math.round(x.total)} (nave ${(x.nave / 1000).toFixed(1)}, módulos ${(x.modulos / 1000).toFixed(1)}, lista ${(x.lista / 1000).toFixed(1)} s)`; });
  console.log(`${caso.nombre.padEnd(10)} vuelta ${vez}  ${u.join(' · ')}`);
}
const media = (l) => { const s = [...l].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
const seg = (ms) => (ms / 1000).toFixed(2).replace('.', ',');
// la diferencia de cada vuelta con la misma vuelta del primer caso: la mediana y en cuántas gana. Una máquina de GitHub se queda a veces parada varios segundos, y
// una sola vuelta así tuerce cualquier media
const frente = (a, b) => { const d = a.map((x, i) => x.lista - b[i].lista), m = media(d); return `${m > 0 ? '+' : ''}${seg(m)} (antes en ${d.filter((x) => x < 0).length} de ${d.length})`; };
console.log(`\nMedianas, en ms de procesador del hilo de la página hasta que la nave está lista${op.veces > 1 ? ` (${op.veces} vueltas)` : ''}`);
console.log('caso        visita   trabajo  frente al primero       JS  estilos    nave  módulos   lista  frente al primero, vuelta a vuelta');
for (let v = 0; v < Number(op.visitas); v++) for (const c of casos) {
  const de = (k, x = c) => media(x.visitas[v].map((r) => r[k])), base = de('total', casos[0]);
  console.log(`${c.nombre.padEnd(12)}${String(v + 1).padEnd(9)}${String(Math.round(de('total'))).padStart(7)}${(c === casos[0] ? '' : `${Math.round(de('total') - base)} (${((de('total') / base - 1) * 100).toFixed(1).replace('.', ',')} %)`).padStart(20)}${String(Math.round(de('js'))).padStart(9)}${String(Math.round(de('estilos'))).padStart(9)}${seg(de('nave')).padStart(8)}${seg(de('modulos')).padStart(9)}${seg(de('lista')).padStart(8)}${(c === casos[0] ? '' : frente(c.visitas[v], casos[0].visitas[v])).padStart(28)}`);
}
if (op.json) fs.writeFileSync(op.json, JSON.stringify(casos.map(({ nombre, visitas }) => ({ nombre, visitas }))));
process.exit(0);
