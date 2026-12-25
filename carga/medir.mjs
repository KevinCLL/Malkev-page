// Mide la carga de la nave con y sin unos cambios, uno detrás de otro en la misma máquina.
//
//   node carga/medir.mjs --nave <carpeta> --caso antes --caso despues=carga/parche [--veces 2] [--visitas 2] [--nivel ultra]
//                        [--viajes universo,museo] [--angle d3d11-warp] [--pantalla 640x360] [--salida carpeta] [--three carpeta] [--mudo | --punto] [--textos]
//                        [--perfil 100] [--lienzos] [--subidas]
//
// En un ordenador sin tarjeta gráfica, dibujar tapa todo lo demás. Con --mudo no se dibuja nada, solo se compila y se mandan datos; con
// --punto se dibuja todo, pero recortado a un píxel: cada sombreador se estrena de verdad y casi no cuesta.
//
// Cada caso es una carpeta con los ficheros cambiados (sin carpeta, la nave tal cual; varias se juntan con +, y manda la última). Detrás de un
// «?» va lo que se le añade a la dirección: sin nada, `intro=0`; con `intro=1` se prepara también la cinemática, como en la primera visita de verdad. Cada vez empieza con el perfil del
// navegador vacío; las visitas siguientes lo reutilizan. Con --perfil dice qué código hay detrás de cada tarea de la carga que pase de esos
// milisegundos; grabarlo frena un poco, así que los tiempos se miran sin él. Con --lienzos cuenta
// también lo que espera cada orden de los lienzos 2D y del almacén del navegador. En Linux hay que abrir el navegador con la compilación en paralelo, que
// allí viene apagada: si no, la nave no pregunta por los sombreadores y no se parece a Windows.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { parseArgs } from 'node:util';
import { servir } from './servidor.mjs';
import { guardado } from './guardado.mjs';
import { grabar, explicar, repartir } from './tareas.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const lista = (v) => (v ?? '').split(',').filter(Boolean);
const { values: op } = parseArgs({
  options: {
    nave: { type: 'string' }, caso: { type: 'string', multiple: true }, veces: { type: 'string', default: '2' }, visitas: { type: 'string', default: '2' }, nivel: { type: 'string', default: 'ultra' },
    viajes: { type: 'string' }, angle: { type: 'string' }, pantalla: { type: 'string', default: '640x360' }, salida: { type: 'string', default: 'medidas-carga' }, three: { type: 'string' }, puerto: { type: 'string', default: '4600' }, perfil: { type: 'string' }, espera: { type: 'string', default: '6000' }, mudo: { type: 'boolean', default: false }, textos: { type: 'boolean', default: false }, punto: { type: 'boolean', default: false }, lienzos: { type: 'boolean', default: false }, subidas: { type: 'boolean', default: false },
  },
});
const windows = process.platform === 'win32', [width, height] = op.pantalla.split('x').map(Number), aqui = import.meta.dirname, salida = path.resolve(op.salida);
fs.mkdirSync(salida, { recursive: true });
const casos = (op.caso ?? ['antes']).map((c, i) => { const [nombre, ...dir] = c.split('='); const [rutas, consulta = 'intro=0'] = dir.join('=').split('?'); return { nombre, encima: rutas.split('+').filter(Boolean), consulta, puerto: Number(op.puerto) + i }; });
for (const c of casos) await servir(op.nave, c.puerto, { encima: c.encima, three: op.three });

const abrir = async (perfil) => {
  const args = ['--ignore-gpu-blocklist', ...(op.angle ? [`--use-angle=${op.angle}`] : windows ? ['--use-angle=d3d11'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-angle-features=enableParallelCompileAndLink'])];
  const opciones = { headless: true, viewport: { width, height }, locale: 'es-ES', args };
  for (const channel of windows ? ['chrome', 'msedge', undefined] : [undefined]) {
    try { return await chromium.launchPersistentContext(perfil, { ...opciones, channel }); } catch (e) { if (!channel) throw e; }
  }
};
const s = (ms) => (ms === undefined || ms === null ? '—' : (ms / 1000).toFixed(1)), filas = [];
const paradas = (l, a, b, min) => l.slice(1).map((t, i) => [l[i], t - l[i]]).filter(([t, d]) => d >= min && t + d > a && t < b);

for (let vez = 1; vez <= Number(op.veces); vez++) for (const caso of casos) {
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'carga-'));
  for (let visita = 1; visita <= Number(op.visitas); visita++) {
    const c = await abrir(perfil), p = c.pages()[0] ?? (await c.newPage()), errores = [];
    p.on('pageerror', (e) => errores.push(e.message.slice(0, 200)));
    p.on('console', (m) => { if (m.type() === 'error' || /grabadora/.test(m.text())) errores.push(m.text().slice(0, 200)); });
    if (op.mudo) await p.addInitScript(() => { window.__mudo = true; });
    if (op.punto) await p.addInitScript(() => { window.__punto = true; });
    if (op.lienzos) await p.addInitScript(() => { window.__lienzos = true; });
    if (op.subidas) await p.addInitScript(() => { window.__subidas = true; });
    const parar = op.perfil ? await grabar(p) : null;
    await p.addInitScript({ path: path.join(aqui, 'sonda.js') });
    await p.addInitScript((preset) => { try { localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset, dinamica: false })); } catch { /* sin almacén */ } }, op.nivel);
    // three sale de una copia local si se le da: sin red, o para que la descarga no cuente
    const etiqueta = `${caso.nombre} · vez ${vez} · visita ${visita}`, libres = [], reloj = setInterval(() => libres.push(os.freemem()), 250);
    try {
      await p.goto(`http://localhost:${caso.puerto}/index.html?${caso.consulta}`, { waitUntil: 'commit', timeout: 120_000 });
      await p.waitForFunction(() => window.__sonda.h.loaded, null, { timeout: 400_000 });
      await p.waitForFunction(() => window.Malkevnia?.preparada, null, { timeout: 60_000 });
      const res = await p.evaluate(async () => { const r = await window.Malkevnia.preparada; try { return JSON.stringify({ ...r, adelanto: window.Malkevnia.adelanto?.res }); } catch { return ''; } });
      const lista = await p.evaluate(() => Math.round(performance.now()));
      // con la cinemática (?intro=1) no se embarca: se espera a que ella también esté lista, que es lo que espera quien llega por primera vez
      const conIntro = /intro=1/.test(caso.consulta), introLista = conIntro ? await p.waitForFunction(() => performance.getEntriesByName('malkevnia:intro-lista')[0]?.startTime, null, { timeout: 120_000 }).then((h) => h.jsonValue()).catch(() => null) : undefined;
      if (conIntro) console.log(`\n   cinemática lista a los ${s(introLista)}`);
      const grabado = await parar?.();
      if (!conIntro) { await p.evaluate(() => document.getElementById('go').click()); await p.waitForFunction(() => document.querySelector('#start')?.hidden, null, { timeout: 120_000 }); }
      const aBordo = await p.evaluate(() => Math.round(performance.now()));
      await p.waitForTimeout(Number(op.espera));
      const r = await p.evaluate(() => { const M = window.Malkevnia, gl = M.renderer.getContext(); return { ...window.__sonda, arranque: M.diagnostico?.arranque, version: M.unificada, paralelo: !!gl.getExtension('KHR_parallel_shader_compile'), programas: M.renderer.info.programs?.length, navegador: navigator.userAgent.match(/Chrome\/[\d.]+/)?.[0], hilos: navigator.hardwareConcurrency }; });
      if (!filas.length) console.log(`nave ${r.version} · ${r.navegador} · ${r.tarjeta} · ${r.hilos} hilos · compilación en paralelo: ${r.paralelo ? 'sí' : 'no'}`);
      const q = r.clases['¿listo?'] ?? { n: 0, ms: 0, peor: 0 }, par = paradas(r.latidos, 0, lista, 100), tras = paradas(r.latidos, aBordo, aBordo + Number(op.espera), 60);
      const antesDePreguntar = r.enlaces.filter((t) => t < (r.arranque?.find((f) => f.fase.trim() === 'módulos')?.desde ?? 0) + (r.arranque?.find((f) => f.fase.trim() === 'módulos')?.ms ?? 0)).length;
      filas.push({ caso: caso.nombre, vez, visita, 'nave creada': s(r.h.ready?.[0]), 'módulos listos': s(r.h.loaded?.[0]), 'sala lista': s(lista), ...(conIntro ? { 'con cinemática': s(Math.max(lista, introLista ?? 0)) } : {}), 'preguntas ms': Math.round(q.ms), 'la peor ms': Math.round(q.peor), 'página parada': s(par.reduce((x, [, d]) => x + d, 0)), 'peor parón': s(Math.max(0, ...par.map(([, d]) => d))), programas: r.programas });
      console.log(`\n── ${etiqueta}: nave creada ${s(r.h.ready?.[0])} · módulos ${s(r.h.loaded?.[0])} · lista ${s(lista)} · ${r.programas} programas (${antesDePreguntar} enlazados antes de acabar los módulos)`);
      if (r.arranque) console.log('   fases  ' + r.arranque.slice().sort((a, b) => a.desde - b.desde).map((f) => `${f.fase.trim()} ${s(f.desde)}${f.ms ? `+${(f.ms / 1000).toFixed(2)}` : ''}`).join(' · '));
      console.log('   pantalla de carga  ' + r.pasos.map(([t, x]) => `${s(t)} ${x.replace(/^Sistemas en línea: /, '')}`).join(' · '));
      if (r.lentas.length) console.log('   tardan en contestar  ' + r.lentas.sort((a, b) => a[0] - b[0]).slice(0, 30).map(([t, d, k]) => `${d} ms desde los ${s(t)} ${k}`).join(' | '));
      console.log('   esperas  ' + Object.entries(r.clases).filter(([, x]) => x.ms > 15).sort((a, b) => b[1].ms - a[1].ms).map(([k, x]) => `${k} ${Math.round(x.ms)} ms en ${x.n} (peor ${Math.round(x.peor)})`).join(' · '));
      console.log('   las peores  ' + r.caras.sort((a, b) => b[1] - a[1]).slice(0, 14).map(([t, d, k, w]) => `${d} ms a los ${s(t)} ${k} ${w}`).join(' | '));
      if (r.subidas) {
        const l = Object.entries(r.subidas).sort((x, y) => y[1].ms - x[1].ms), suma = (k) => l.reduce((x, [, c]) => x + c[k], 0);
        console.log(`   subidas  ${Math.round(suma('ms'))} ms en ${suma('n')} · ${Math.round(suma('mp'))} megapíxeles\n` + l.slice(0, 24).map(([k, c]) => `      ${Math.round(c.ms)} ms · ${c.n} de ${k} (${c.mp.toFixed(1)} Mpx, ${(c.ms / c.mp).toFixed(1)} ms cada uno; la peor, ${Math.round(c.peor)}) ← ${Object.entries(c.de).sort((x, y) => y[1][1] - x[1][1]).slice(0, 2).map(([w]) => w.split(' ← ').slice(0, 2).join(' ← ')).join(' / ')}`).join('\n'));
      }
      if (r.sonido?.length) console.log('   sonido  ' + r.sonido.slice().sort((a, b) => a[0] - b[0]).map(([t, d, k]) => `${k} a los ${s(t)}, ${d} ms`).join(' · '));
      // quién estrena sombreadores, desde cuándo y cuánto espera
      const por = new Map(); for (const [t, d, w] of r.usos) { const x = por.get(w) ?? [t, 0, 0]; x[1]++; x[2] += d; por.set(w, x); }
      console.log(`   estrenos  ${r.usos.length} programas  ` + [...por].sort((a, b) => a[1][0] - b[1][0]).slice(0, 16).map(([w, [t, n, d]]) => `${n} a los ${s(t)} (${Math.round(d)} ms) ${w || 'la nave'}`).join(' | '));
      if (res && res !== '{}') console.log('   preparación  ' + res.slice(0, 1800));
      console.log('   página parada  ' + par.map(([t, d]) => `${d} ms a los ${s(t)}`).join(' · '));
      console.log('   ya a bordo, parones de más de 60 ms  ' + (tras.map(([t, d]) => `${d} ms a los ${s(t - aBordo)}`).join(' · ') || 'ninguno'));
      // si se compilan antes de tiempo en un Worker (unificada/precalentar.js), cuántos llevaba hechos cuando la nave empezó a pedir los suyos
      const pre = await p.evaluate(() => window.MALKEVNIA_PRECALOR?.notas ?? null); if (pre) console.log('   por adelantado  ' + pre.map((n) => JSON.stringify(n)).join(' · '));
      // si van escritos con la nave y se piden todos al principio (unificada/gemelos.js), cuántos se han aprovechado
      const gem = await p.evaluate(() => { const g = window.MALKEVNIA_GEMELOS; return g ? JSON.stringify({ ...g, apuntados: undefined }) : null; }); if (gem) console.log('   gemelos  ' + gem);
      // si los sombreadores esperan a que se monten las salas (carga/cola), cuántos salieron antes y cuándo se soltó el resto
      const cola = await p.evaluate(() => { const c = window.MALKEVNIA_COLA; return c ? JSON.stringify(c) : null; }); if (cola) console.log('   cola  ' + cola);
      // quién ha pintado los lienzos: cuántos ha apuntado la grabadora y cuáles ha tenido que hacer la página, y por qué
      const grab = await p.evaluate(() => { const g = window.MALKEVNIA_GRABADORA; return g ? JSON.stringify(g.cuenta) : 'no hay'; }); console.log(`   grabadora  ${grab}`);
      const letras = await p.evaluate(() => window.MALKEVNIA_LETRAS?.then((x) => x && Math.round(x))); if (letras) console.log(`   letras del sistema  ${letras} ms en otro hilo`);
      console.log(`   memoria libre  ${(Math.min(...libres) / 2 ** 30).toFixed(1)} GB como poco, de ${(os.totalmem() / 2 ** 30).toFixed(0)}`);
      if (op.textos && vez === 1 && visita === 1) fs.writeFileSync(path.join(salida, `textos-${caso.nombre}.json.gz`), zlib.gzipSync(await p.evaluate(() => { const g = [...new Set(window.__textos.map((x) => x[0]))]; return JSON.stringify(window.__textos.map(([c, ...x]) => [g.indexOf(c), ...x])); })));
      if (grabado) console.log('   tareas largas\n' + explicar(grabado, r.tareas, { minimo: Number(op.perfil) || 100, hasta: lista }).map((x) => '      ' + x).join('\n'));
      if (grabado) {
        const F = (r.arranque ?? []).map((f) => [f.fase.trim(), f.desde, f.desde + (f.ms || 0)]), de = (n) => F.find((f) => f[0] === n), corte = [['hasta nacer la nave', 0, r.h.ready?.[0] ?? 0], ['montar el motor', r.h.ready?.[0] ?? 0, de('módulos')?.[1] ?? lista], ['montar las salas', de('módulos')?.[1] ?? 0, de('módulos')?.[2] ?? 0], ['preparar', de('módulos')?.[2] ?? 0, lista]];
        console.log('   reparto\n' + repartir(grabado, corte).map((x) => '      ' + x).join('\n'));
      }
      if (errores.length) console.log('   ERRORES  ' + [...new Set(errores)].slice(0, 6).join(' | '));
      fs.writeFileSync(path.join(salida, `${caso.nombre}-${vez}-${visita}.json`), JSON.stringify(r));
      for (const id of lista_(op.viajes)) await viajar(p, id, caso, vez, visita);
    } catch (e) {
      console.log(`\n── ${etiqueta}: FALLO ${e.message.split('\n')[0]} ${errores.slice(0, 3).join(' | ')}`);
    }
    clearInterval(reloj); await c.close();
    // lo que Chrome se guarda de los sombreadores para la próxima visita; por encima de unos 6 MB olvida los que hace más que no se usan
    const g = guardado(perfil), f = filas.findLast((x) => !x.viaje); if (g) { console.log(`   guardado para la próxima visita  ${g.carpetas ? g.carpetas.join(' · ') : `${g.programas} programas, ${g.MB} MB`}`); if (f && g.programas) Object.assign(f, { guardados: g.programas, 'guardados MB': g.MB }); }
  }
  fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
}
function lista_(v) { return lista(v); }

/** Entra en un viaje, espera a que se abra, mira unos segundos y vuelve a la nave. */
async function viajar(p, id, caso, vez, visita) {
  try {
    // con la nave ya tranquila: si la tarjeta va con retraso, el viaje pagaría lo que no es suyo
    await p.waitForFunction(() => { const l = window.__sonda.latidos.slice(-20); return l.length === 20 && l[19] - l[0] < 1000 && performance.now() - l[19] < 100; }, null, { timeout: 20_000 }).catch(() => console.log(`   (la nave no llega a ir fluida antes de ${id})`));
    const t0 = await p.evaluate((x) => {
      const M = window.Malkevnia, usar = (re) => window.__nave.interact.find((i) => re.test(typeof i.label === 'string' ? i.label : ''))?.run(), S = window.__sonda, ya = performance.now();
      S.h.modeready = []; S.clases = {}; S.caras = []; S.usos = []; S.fundido = []; S.tareas = [];
      if (x === 'universo') M.openUniverse(); else if (x === 'vuelo') usar(/vuelo libre/i); else if (x === 'museo') M.descender('verdanza'); else M.bus.emit('destino', { modo: x, id: null });
      return ya;
    }, id);
    await p.waitForFunction(() => window.__sonda.h.modeready?.length, null, { timeout: 240_000 });
    // abierto es cuando la imagen vuelve, no cuando el viaje dice que está
    const listo = await p.evaluate(async () => { const S = window.__sonda, dicho = S.h.modeready[0], hay = () => S.fundido.find(([t, o]) => t >= dicho - 60 && o === '0'); for (const t = performance.now(); !hay() && performance.now() - t < 20000;) await new Promise((r) => setTimeout(r, 30)); return Math.max(dicho, hay()?.[0] ?? dicho); });
    // la cartografía se abre con su propio velo y calcula detrás: cuenta también cuándo se ve algo
    const visto = id === 'sistema' ? await p.waitForFunction(() => { const c = document.querySelector('.mkv-carto'); return c && !c.classList.contains('saltando') && document.querySelector('.mkv-carto .loading.hide') && performance.now(); }, null, { timeout: 60_000 }).then((h) => h.jsonValue(), () => null) : null;
    await p.waitForTimeout(3500);
    const r = await p.evaluate(() => ({ ...window.__sonda })), nuevos = r.usos.filter(([t]) => t > listo + 50).length, par = paradas(r.latidos, t0, listo + 3500, 60);
    // lo que se compila con el viaje ya abierto es un tirón a la vista de todos
    const antes = r.enlaces.filter((t) => t >= t0 && t <= listo).length, tarde = r.enlaces.filter((t) => t > listo).length, vistos = paradas(r.latidos, listo + 50, listo + 3500, 60);
    filas.push({ caso: caso.nombre, vez, visita, viaje: id, 'se abre': s(listo - t0), ...(visto ? { 'se ve': s(visto - t0) } : {}), 'peor parón': s(Math.max(0, ...par.map(([, d]) => d))), 'peor ya abierto': s(Math.max(0, ...vistos.map(([, d]) => d))), 'compila antes': antes, 'compila después': tarde, 'estrena después': nuevos });
    console.log(`   ─ ${id}: ${s(listo - t0)} s hasta que se abre · ${antes} programas antes y ${tarde} después; ${nuevos} se estrenan ya abierto · parones ${par.map(([t, d]) => `${d} ms a los ${s(t - t0)}`).join(' · ') || 'ninguno'}`);
    if (visto) console.log(`       se ve a los ${s(visto - t0)} s`);
    const largas = r.tareas.filter(([t, d]) => d >= 50 && t >= t0); console.log(`       la página trabajando sin soltar: ${largas.map(([t, d]) => `${d} ms a los ${s(t - t0)}`).join(' · ') || 'nunca más de 50 ms'}`);
    fs.writeFileSync(path.join(salida, `${caso.nombre}-${vez}-${visita}-${id}.json`), JSON.stringify({ t0, listo, visto, ...r }));
    console.log('       las peores  ' + r.caras.sort((a, b) => b[1] - a[1]).slice(0, 8).map(([t, d, k, w]) => `${d} ms a los ${s(t - t0)} ${k} ${w}`).join(' | '));
    for (let i = 0; i < 4 && (await p.evaluate(() => window.Malkevnia.modos.actual !== 'nave')); i++) {
      await p.evaluate(() => { const M = window.Malkevnia; if (M.modos.actual === 'superficie' && M.superficies?.abierta) return M.superficies.cerrar(); (document.querySelector('.mk-salir') ?? document.querySelector('#uniWrap [data-k="exit"], #uniWrap [data-a="exit"]'))?.click(); });
      await p.waitForTimeout(2500);
      if (await p.evaluate(() => window.Malkevnia.modos.actual !== 'nave')) await p.keyboard.press('Escape');
      await p.waitForTimeout(800);
    }
  } catch (e) { console.log(`   ─ ${id}: FALLO ${e.message.split('\n')[0]}`); }
}
console.log('');
console.table(filas);
fs.writeFileSync(path.join(salida, 'tabla.json'), JSON.stringify(filas, null, 1));
process.exit(0);
