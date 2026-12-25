// En qué se va el tiempo de carga, como lo vive un visitante: la primera vez (perfil vacío), la segunda (con lo que guardó
// el navegador) y la entrada a cada viaje.
//
//   npm run carga                                      http://localhost:4480, dos visitas y los viajes
//   npm run carga -- --web http://…  --pantalla 3440x1440  --visitas 2  --viajes superficie,universo  --salida carpeta
//   npm run carga -- --ventana  --a-bordo 10  --viajes ''    en una ventana de verdad, y los parones de los diez primeros segundos a bordo
//
// De cada tramo dice lo que esperó a la red, lo que tuvo parada la página y qué módulo y qué función se llevaron el tiempo
// (perfil.mjs).
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { borrarPerfil, navegadorConPerfil, pedirViaje, sinCandado, volver } from './comun.mjs';
import { describir, fichero, horaDeLaMarca, marcar, resumir } from './perfil.mjs';

const { values: op } = parseArgs({
  options: {
    web: { type: 'string', default: 'http://localhost:4480' }, pantalla: { type: 'string', default: '1920x1080' }, visitas: { type: 'string', default: '2' },
    viajes: { type: 'string', default: 'superficie,universo,vuelo,sistema,orbitas,atlas,paseo,museo' }, salida: { type: 'string', default: 'carga' }, calidad: { type: 'string' }, funciones: { type: 'string', default: '14' }, angle: { type: 'string' },
    ventana: { type: 'boolean' }, 'a-bordo': { type: 'string', default: '6' },
  },
});
const [width, height] = op.pantalla.split('x').map(Number), salida = resolve(op.salida), N = Number(op.funciones), DENTRO = Number(op['a-bordo']) * 1000;
mkdirSync(salida, { recursive: true });
const perfil = mkdtempSync(join(tmpdir(), 'malkevnia-carga-'));

/** Se mete en la página antes que nada: cada latido, para saber cuándo estuvo parada. */
function sondas() {
  const s = (window.__carga = { latidos: [], listo: false }), raf = window.requestAnimationFrame.bind(window), latir = (t) => { s.latidos.push(t); raf(latir); };
  raf(latir);
  performance.setResourceTimingBufferSize?.(2000);
  addEventListener('malkevnia:modeready', () => { s.listo = true; });
}

/* ---------- el perfil del procesador, resumido ---------- */
const pintar = (titulo, r) => {
  console.log(`\n  ${titulo}: ${(r.total / 1000).toFixed(1)} s, de ellos ${(r.ocupado / 1000).toFixed(1)} con el procesador ocupado`);
  console.log('    por módulo  ' + r.modulos.filter(([, v]) => v >= 20).map(([k, v]) => `${k} ${v}`).join(' · '));
  for (const [k, v, q] of r.funciones.filter(([, v]) => v >= 15)) console.log(`    ${String(v).padStart(6)} ms  ${k}${q ? `   ← ${q}` : ''}`);
};
/** Los ratos sin un latido: cuándo empiezan y cuánto duran. */
const huecos = (l, desde, hasta, min = 100) => l.slice(1).map((t, i) => [l[i], t - l[i]]).filter(([t, d]) => d >= min && t >= desde - d && t < hasta);
const parones = (l, desde, hasta) => huecos(l, desde, hasta).map(([t, d]) => `${Math.round(d)} ms a los ${(t / 1000).toFixed(1)} s`);

const filas = [];
for (let v = 1; v <= Number(op.visitas); v++) {
  const c = await navegadorConPerfil(perfil, op.angle, { ventana: op.ventana, pantalla: { width, height } });
  await c.addInitScript(sondas);
  await c.addInitScript(sinCandado);
  if (op.calidad) await c.addInitScript((preset) => localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset })), op.calidad);
  const p = c.pages()[0] ?? (await c.newPage()), cdp = await c.newCDPSession(p);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
  await cdp.send('Profiler.start');
  console.log(`\n═══ VISITA ${v}${v === 1 ? ' (perfil vacío)' : ' (con lo que guardó el navegador)'} ═══`);
  await p.goto(`${op.web}/modulos/nave-unificada/index.html?intro=0`, { waitUntil: 'commit' });
  await p.waitForSelector('#go', { state: 'attached', timeout: 60_000 });
  // pulsa en cuanto se puede, como quien tiene prisa: la 1.7 enseña lo que falta y embarca sola
  await p.waitForFunction(() => window.Malkevnia?.modos && /^EMBARCAR/.test(document.getElementById('go').textContent), null, { timeout: 180_000 });
  const boton = await p.evaluate(() => performance.now());
  await p.getByRole('button', { name: /^EMBARCAR/ }).click({ timeout: 180_000 });
  await p.waitForFunction(() => document.querySelector('#start')?.hidden, null, { timeout: 180_000 });
  const aBordo = await p.evaluate(() => performance.now());
  await p.waitForTimeout(DENTRO);
  const marca = await marcar(p), { profile } = await cdp.send('Profiler.stop');
  const d = await p.evaluate(() => {
    const M = window.Malkevnia, R = performance.getEntriesByType('resource').map((r) => ({ u: r.name, a: r.startTime, b: r.responseEnd, k: r.transferSize, d: r.decodedBodySize })), n = performance.getEntriesByType('navigation')[0], gl = M.renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info');
    return { R, html: n.responseEnd, latidos: window.__carga.latidos, arranque: M.diagnostico?.arranque, version: M.unificada, tarjeta: e && gl.getParameter(e.UNMASKED_RENDERER_WEBGL), lienzo: `${gl.drawingBufferWidth}×${gl.drawingBufferHeight}`, programas: M.renderer.info.programs?.length, texturas: M.renderer.info.memory.textures };
  });
  if (v === 1) console.log(`nave ${d.version} · ${d.tarjeta} · lienzo ${d.lienzo}`);
  const fuera = d.R.filter((r) => !r.u.startsWith(op.web)), antes = d.R.filter((r) => r.a < aBordo), kb = (l) => Math.round(l.reduce((s, r) => s + r.k, 0) / 1024), finRed = Math.max(...antes.map((r) => r.b));
  console.log(`  botón EMBARCAR a los ${(boton / 1000).toFixed(1)} s · a bordo a los ${(aBordo / 1000).toFixed(1)} s · ${d.programas} programas, ${d.texturas} texturas`);
  console.log(`  red: ${antes.length} ficheros antes de embarcar, ${kb(antes)} KB (${fuera.length} de fuera, ${kb(fuera)} KB). El primero a los ${(Math.min(...antes.map((r) => r.a)) / 1000).toFixed(2)} s, el último acaba a los ${(finRed / 1000).toFixed(1)} s`);
  console.log('    los que más tardan  ' + antes.sort((a, b) => b.b - b.a - (a.b - a.a)).slice(0, 8).map((r) => `${fichero(r.u).split('/').slice(-2).join('/')} ${Math.round(r.b - r.a)} ms desde ${(r.a / 1000).toFixed(1)} s (${Math.round(r.k / 1024)} KB)`).join(' · '));
  if (d.arranque) console.log('    fases  ' + d.arranque.slice().sort((a, b) => a.desde - b.desde).map((f) => `${f.fase.trim()} ${(f.desde / 1000).toFixed(1)}${f.ms ? `+${(f.ms / 1000).toFixed(2)}` : ''}`).join(' · '));
  console.log('    página parada  ' + (parones(d.latidos, 0, Infinity).join(' · ') || 'nunca más de 100 ms'));
  const cero = horaDeLaMarca(profile) - marca - profile.startTime / 1000, tramo = (a, b, n) => resumir(profile, Math.max(0, a + cero), b + cero, n);
  const r1 = tramo(-Infinity, aBordo, N), r2 = tramo(aBordo, marca, N);
  pintar('hasta estar a bordo', r1); pintar(`los ${op['a-bordo']} s siguientes`, r2);
  // de uno que empezó antes de embarcar, solo lo que quedaba
  const dentro = huecos(d.latidos, aBordo, marca, 60).map(([t, ms]) => [Math.max(t, aBordo), t + ms]).filter(([t, fin]) => fin - t >= 60 && fin <= marca)
    .map(([t, fin]) => ({ ms: Math.round(fin - t), a: +((t - aBordo) / 1000).toFixed(1), ...tramo(t, fin, 5) }));
  console.log(`\n  Parones de más de 60 ms ya a bordo: ${dentro.length || 'ninguno'}`);
  for (const x of dentro) console.log(describir(x.ms, `a los ${x.a} s de embarcar`, x));
  writeFileSync(join(salida, `visita-${v}.json`), JSON.stringify({ ...d, boton, aBordo, r1, r2, dentro }));
  writeFileSync(join(salida, `visita-${v}.cpuprofile`), JSON.stringify(profile));
  filas.push({ visita: v, qué: 'nave', 'lista s': +(boton / 1000).toFixed(1), 'a bordo s': +(aBordo / 1000).toFixed(1), 'procesador ocupado s': +(r1.ocupado / 1000).toFixed(1), 'peor parón ms': Math.round(Math.max(0, ...huecos(d.latidos, 0, aBordo, 0).map(([, ms]) => ms))), 'parones a bordo': dentro.map((x) => x.ms).join(' ') });

  for (const id of op.viajes.split(',').filter(Boolean)) {
    try {
      await cdp.send('Profiler.start');
      await p.evaluate(() => { window.__carga.listo = false; });
      const t0 = await pedirViaje(p, id);
      await p.waitForFunction(() => window.__carga.listo, null, { timeout: 240_000 });
      const listo = await p.evaluate(() => performance.now());
      await p.waitForTimeout(3000);
      const perfilViaje = (await cdp.send('Profiler.stop')).profile, e = await p.evaluate((x) => ({ l: window.__carga.latidos.filter((t) => t >= x - 100), R: performance.getEntriesByType('resource').filter((r) => r.startTime >= x).map((r) => ({ u: r.name, a: r.startTime, b: r.responseEnd, k: r.transferSize })) }), t0);
      const r = resumir(perfilViaje, 0, listo - t0 + 50, N);
      const paradas = e.l.slice(1).map((t, i) => t - e.l[i]);
      console.log(`\n  ─── ${id}: ${((listo - t0) / 1000).toFixed(1)} s hasta que se abre · ${e.R.length} ficheros, ${Math.round(e.R.reduce((s, x) => s + x.k, 0) / 1024)} KB${e.R.length ? `, el último a los ${((Math.max(...e.R.map((x) => x.b)) - t0) / 1000).toFixed(1)} s` : ''}`);
      console.log('    página parada  ' + (parones(e.l, t0, Infinity).map((x) => x.replace(/a los ([\d.]+) s/, (_, n) => `a los ${(n - t0 / 1000).toFixed(1)} s`)).join(' · ') || 'nunca más de 100 ms'));
      pintar(id, r);
      filas.push({ visita: v, qué: id, 'lista s': +((listo - t0) / 1000).toFixed(1), 'procesador ocupado s': +(r.ocupado / 1000).toFixed(1), 'peor parón ms': Math.round(Math.max(0, ...paradas)) });
      writeFileSync(join(salida, `visita-${v}-${id}.cpuprofile`), JSON.stringify(perfilViaje));
      await volver(p);
      await p.waitForTimeout(1000);
    } catch (e) {
      console.log(`  ${id}: FALLO ${e.message.split('\n')[0]}`);
      await cdp.send('Profiler.stop').catch(() => {});
    }
  }
  await c.close();
}
borrarPerfil(perfil);
console.log('');
console.table(filas);
