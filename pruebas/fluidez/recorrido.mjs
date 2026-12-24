// La nave entera como la vive un visitante, en una ventana de verdad y al ritmo de la pantalla: anda de sala en sala, mira, usa
// lo que encuentra, abre los menús y los viajes. Apunta cada fotograma que llega tarde y qué lo provocó.
//
//   npm run recorrido                                todo, unos diez minutos
//   npm run recorrido -- salas menus                 solo esas partes: salas, menus, viajes, una sala (biblioteca) o un viaje (universo)
//   npm run recorrido -- --web http://…  --salida carpeta  --sin-ventana  --pantalla 3440x1440  --calidad ultra
//
// La ventana se mueve sola y no captura el ratón. Lo que falsea la medida es taparla entera, minimizarla o jugar a algo a la vez.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { arrastrar, embarcar, navegador, pedirViaje, sinCandado, volver } from './comun.mjs';
import { piloto } from './piloto.mjs';

const { values: op, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    web: { type: 'string', default: 'http://localhost:4480' }, salida: { type: 'string', default: 'recorrido' }, 'sin-ventana': { type: 'boolean' }, pantalla: { type: 'string', default: '1920x1080' },
    calidad: { type: 'string' }, angle: { type: 'string' }, viaje: { type: 'string', default: '20' },
  },
});
const VIAJES = ['superficie', 'universo', 'vuelo', 'sistema', 'orbitas', 'atlas', 'paseo', 'museo'];
const ORDEN = ['puente', 'esclusa', 'camarote', 'ordenador', 'bitacora', 'biblioteca', 'proyeccion', 'juegos', 'recreativa', 'maquinas'];
const partes = positionals.length ? positionals : ['salas', 'menus', 'viajes'], pedidas = (todas, grupo) => (partes.includes(grupo) ? todas : todas.filter((x) => partes.includes(x)));
const [width, height] = op.pantalla.split('x').map(Number), ventana = !op['sin-ventana'], salida = resolve(op.salida), EN_VIAJE = Number(op.viaje) * 1000;
mkdirSync(salida, { recursive: true });

const b = await navegador(op.angle, { ventana });
const contexto = await b.newContext(ventana ? { viewport: null, locale: 'es-ES' } : { viewport: { width, height }, locale: 'es-ES' });
await contexto.addInitScript(sinCandado);
await contexto.addInitScript(piloto);
if (op.calidad) await contexto.addInitScript((preset) => localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset })), op.calidad);
const p = await contexto.newPage(), errores = [];
p.on('pageerror', (e) => errores.push(e.message.slice(0, 160)));
await p.goto(`${op.web}/modulos/nave-unificada/index.html?intro=0`, { waitUntil: 'load' });
const embarque = await embarcar(p);

const estado = () => p.evaluate(async () => {
  const M = window.Malkevnia, gl = M.renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'), RP = await import(new URL('modulos/rendimiento/rendimiento.js', document.baseURI).href);
  return { version: M.unificada, tarjeta: e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?', lienzo: `${gl.drawingBufferWidth}×${gl.drawingBufferHeight}`, ventana: `${innerWidth}×${innerHeight}`, calidad: RP.ajustes()?.nombre, escala: Math.round(100 * (RP.escala?.() ?? 1)) };
});
const inicio = await estado();
console.log(`nave ${inicio.version} · ${inicio.tarjeta} · ventana ${inicio.ventana} · lienzo ${inicio.lienzo} · calidad ${inicio.calidad} ${inicio.escala} % · embarcar ${embarque.toFixed(1)} s`);

const esperar = (ms) => p.waitForTimeout(ms), en = (nombre) => p.evaluate((n) => window.__piloto.en(n), nombre);
const saltos = []; // lo que la nave apunta de cada fotograma tardío (desde la 1.8), recogido antes de que lo olvide
async function recoger() {
  saltos.push(...(await p.evaluate(() => { const d = window.Malkevnia.diagnostico; if (!d?.saltos) return []; const l = [...d.saltos, ...d.tirones].map((x) => ({ ...x })); d.saltos.length = d.tirones.length = 0; return l; })));
}

/* ---------- las salas, andando ---------- */
// una cosa de cada sala, de las que se abren y se cierran sin salir de la nave
const USAR = { puente: /vitrina de logros/i, bitacora: /leer la entrada/i, proyeccion: /encender el proyector/i, juegos: /coger la caja/i, biblioteca: /apunta a un libro/i, ordenador: /sentarse en la consola/i, recreativa: /jugar a/i, maquinas: /v[aá]lvula de refrigerante/i };
async function salas() {
  for (const id of pedidas(ORDEN, 'salas')) {
    const { nota, cosa } = await p.evaluate(async ([sala, re]) => {
      const P = window.__piloto, M = window.Malkevnia, j = M.player, s = M.layout.rooms.find((x) => x.id === sala), nota = [];
      const dentro = () => j.x >= s.x && j.x <= s.x + s.width && j.z >= s.z && j.z <= s.z + s.depth;
      if (!dentro()) await P.ir(s.spawn.x, s.spawn.z); if (!dentro()) return { nota: ['no se llega andando'] };
      await P.mirar(Math.PI * 0.8, 5000);
      for (const [x, z] of P.rincones(sala)) { if (!(await P.ir(x, z, { correr: s.width * s.depth > 120 }))) nota.push('un rincón sin alcanzar'); await P.mirar(1.2, 2600); }
      const c = re && window.__nave.interact.find((i) => new RegExp(re, 'i').test(typeof i.label === 'string' ? i.label : ''));
      if (c) { await P.ir(c.x, c.z); await P.encarar(c.x, c.z); await P.esperar(400); }
      return { nota, cosa: c?.label };
    }, [id, USAR[id]?.source]);
    if (cosa) {
      await en(`${id}: usar`); await p.keyboard.press('KeyE'); await esperar(3500);
      if (await libre()) nota.push(`«${cosa}» no abre nada`);
      for (let i = 0; i < 5 && !(await libre()); i++) { await p.keyboard.press(i % 2 ? 'KeyE' : 'Escape'); await esperar(1300); }
      if (!(await libre())) nota.push(`«${cosa}» no se cierra`);
      await en('');
    } else if (USAR[id]) nota.push('no encuentra qué usar');
    if (nota.length) console.log(`  ${id}: ${nota.join(', ')}`);
    await recoger();
  }
}
/** A bordo y sin nada abierto. */
const libre = () => p.evaluate(() => { const M = window.Malkevnia; return M.modos.actual === 'nave' && !M.modal && !M.player.seated; });

/* ---------- los menús ---------- */
async function menus() {
  await p.evaluate(() => window.Malkevnia.irASala('pasillo'));
  await esperar(2500);
  for (const [nombre, abre, cierra] of [['plano', 'KeyM', 'Escape'], ['logros', 'KeyL', 'Escape'], ['pausa', 'Escape', 'Escape']]) {
    for (let i = 0; i < 2; i++) { // la segunda vez dice si lo que costó la primera era prepararlo
      await en(`menú ${nombre}${i ? ' (2.ª vez)' : ''}`);
      await p.keyboard.press(abre); await esperar(2200);
      const abierto = await p.evaluate(() => !!window.Malkevnia.modal);
      await p.keyboard.press(cierra); await esperar(1500);
      if (!abierto) console.log(`  menú ${nombre}: no parece abrirse`);
    }
  }
  await en(''); await recoger();
}

/* ---------- los viajes ---------- */
async function pasear(ms) {
  const fin = Date.now() + ms;
  await p.keyboard.down('KeyW');
  for (let i = 0; Date.now() < fin; i++) {
    if (i % 4 === 1) await p.keyboard.down('ShiftLeft');
    if (i % 4 === 3) await p.keyboard.up('ShiftLeft');
    await arrastrar(p, [420, -300, 260, -420][i % 4], [-80, 40, 110, -60][i % 4], 60);
    await esperar(900);
  }
  await p.keyboard.up('ShiftLeft'); await p.keyboard.up('KeyW');
}
const entradas = [];
async function viaje(id) {
  await p.evaluate(() => window.Malkevnia.irASala('puente')); await esperar(2500); await recoger();
  await p.evaluate(() => { // el universo sigue preparándose con la cortina ya abierta: cuándo se ve la nave, cuándo salta y cuándo llega
    const P = window.__piloto; P.extra = {}; P.listo = null;
    addEventListener('malkevnia:modeready', (e) => {
      P.listo = performance.now(); const u = e.detail?.instancia, raiz = document.querySelector('#uniWrap .uv-loading, #uniWrap.uv-loading');
      if (e.detail?.mode !== 'universo') return;
      u?.on?.('jump', () => { P.extra.salta ??= performance.now(); }); u?.on?.('planet', () => { P.extra.llega ??= performance.now(); });
      const mira = () => { if (!document.querySelector('.uv-loading')) P.extra.visible = performance.now(); else requestAnimationFrame(mira); }; if (raiz || document.querySelector('.uv-loading')) mira(); else P.extra.visible = P.listo;
    }, { once: true });
  });
  await en(`${id}: entrar`);
  const t0 = await pedirViaje(p, id);
  await p.waitForFunction(() => window.__piloto.listo, null, { timeout: 180_000 });
  if (id === 'superficie') await p.waitForFunction(() => window.Malkevnia.superficies.instancia?.superficie.estado === 'a-pie', null, { timeout: 120_000 });
  if (id === 'universo') await p.waitForFunction(() => window.__piloto.extra.visible, null, { timeout: 120_000 });
  await en(id); await esperar(1500); await pasear(id === 'superficie' || id === 'universo' ? EN_VIAJE * 1.5 : EN_VIAJE);
  const x = await p.evaluate(() => ({ listo: window.__piloto.listo, ...window.__piloto.extra }));
  await recoger(); await en(`${id}: salir`);
  const t1 = await p.evaluate(() => performance.now()); await volver(p); const t2 = await p.evaluate(() => performance.now());
  await esperar(2500); await en(''); await recoger();
  const s = (v) => (v ? +((v - t0) / 1000).toFixed(1) : undefined);
  entradas.push({ viaje: id, 'se abre s': s(x.listo), 'se ve la nave s': s(x.visible), 'primer salto s': s(x.salta), 'llega s': s(x.llega), 'volver s': +((t2 - t1) / 1000).toFixed(1) });
}

const probar = async (nombre, f) => {
  try { await f(); } catch (e) {
    console.log(`  ${nombre}: FALLO ${e.message.split('\n')[0].slice(0, 160)}`);
    await p.screenshot({ path: join(salida, `fallo-${nombre}.jpg`), type: 'jpeg', quality: 70 }).catch(() => {});
    await en('').catch(() => {}); await volver(p).catch(() => {});
  }
};
await esperar(3000); await recoger();
const empieza = await p.evaluate(() => performance.now());
await probar('salas', salas);
if (partes.includes('menus')) await probar('menus', menus);
for (const v of pedidas(VIAJES, 'viajes')) await probar(v, () => viaje(v));

/* ---------- lo que ha salido ---------- */
await recoger();
const { resumen, cuadros, largos, marcas, fin } = await p.evaluate((d) => { const P = window.__piloto; return { resumen: P.resumen(d), cuadros: P.cuadros.map((c) => [Math.round(c[0] * 10) / 10, c[1]]), largos: P.largos, marcas: P.marcas, salas: window.Malkevnia.diagnostico?.salas }; }, empieza).then(async (r) => ({ ...r, fin: await estado() }));
writeFileSync(join(salida, 'recorrido.json'), JSON.stringify({ inicio, fin, resumen, saltos, largos, marcas, entradas, cuadros }));
const { periodo, por } = resumen;
console.log(`\nLa pantalla da un fotograma cada ${periodo.toFixed(1)} ms (${Math.round(1000 / periodo)} por segundo). Al acabar: calidad ${fin.calidad} ${fin.escala} %, lienzo ${fin.lienzo}`);
console.table(Object.entries(por).map(([sitio, s]) => ({ sitio, s: Math.round(s.ms / 1000), fps: Math.round((1000 * s.cuadros) / s.ms), 'llegan tarde': s.tarde, 'por minuto': Math.round((60_000 * s.tarde) / s.ms), 'más de 100 ms': s.tirones, 'peor ms': Math.round(s.peor), 'el paso tiembla %': s.temblor == null ? '' : Math.round(s.temblor * 100) })));
if (entradas.length) console.table(entradas);

// por qué: cada fotograma tardío, con lo que la nave dice de él, agrupado por causa y sitio
const causa = (x) => {
  const l = [];
  if (x.programas > 0) l.push('sombreadores nuevos'); if (x.texturas > 2) l.push('texturas nuevas'); if (x.geometrias > 3) l.push('piezas nuevas'); if (x.resolucion) l.push('cambia la resolución'); if (x.luz) l.push('rehace la luz'); if (x.puerta) l.push('puerta');
  if (x.cpu != null && x.cpu + (x.espera || 0) < periodo * 0.8) l.push('la tarjeta');
  else {
    if (x.trabajos?.length && x.trabajos[0][1] > periodo * 0.3) l.push(x.trabajos[0][0]);
    if (x.dibujar > periodo * 0.6) l.push('dibujar');
    if (x.espera > periodo * 0.5) l.push('otra tarea justo antes');
  }
  if (!l.length && x.quien?.length) l.push(`${x.quien[0].f} (${x.quien[0].donde})`);
  return l.join(' + ') || 'sin saber';
};
const grupos = {};
for (const x of saltos) { const k = `${x.modo === 'nave' ? x.sala || 'pasillo' : x.modo} · ${causa(x)}`, g = (grupos[k] ??= { n: 0, peor: 0, ms: 0, uno: x }); g.n++; g.ms += x.ms - periodo; if (x.ms > g.peor) { g.peor = x.ms; g.uno = x; } }
console.log(`\nPor qué (${saltos.length} fotogramas tardíos que apuntó la nave), de lo que más tiempo quita a lo que menos:`);
for (const [k, g] of Object.entries(grupos).sort((x, y) => y[1].ms - x[1].ms).slice(0, 40)) console.log(`  ${String(g.n).padStart(4)}×  peor ${String(Math.round(g.peor)).padStart(4)} ms  ${k}${g.uno.trabajos?.length ? `   [${g.uno.trabajos.slice(0, 3).map(([q, v]) => `${q} ${v}`).join(' · ')}; dibujar ${g.uno.dibujar}]` : ''}`);
const lentos = {};
for (const l of largos.filter((x) => x.t >= empieza)) for (const [q, ms] of l.quien.slice(0, 1)) { const g = (lentos[q] ??= { n: 0, peor: 0, ms: 0 }); g.n++; g.ms += ms; g.peor = Math.max(g.peor, ms); }
console.log('\nFotogramas de más de 50 ms, según el navegador:');
for (const [q, g] of Object.entries(lentos).sort((x, y) => y[1].ms - x[1].ms).slice(0, 25)) console.log(`  ${String(g.n).padStart(4)}×  peor ${String(g.peor).padStart(4)} ms  ${q}`);
if (errores.length) console.log('Errores de la página:\n  ' + [...new Set(errores)].join('\n  '));
console.log(`\nLos datos, en ${salida}`);
await b.close();
