// Caza los cuadros negros que aparecen de vez en cuando: dónde salen, cómo se ven y qué sombreador los pinta.
//
//   npm run cuadros                                  baja a todos los planetas de la lanzadera y los recorre
//   npm run cuadros -- vergel--rocio universo        solo a esos sitios (un planeta, un viaje o una sala)
//   npm run cuadros -- --todo                        los planetas, los demás viajes y todas las salas
//   npm run cuadros -- --ventana                     a la vista, en vez de sin enseñar nada
//   npm run cuadros -- --web http://…  --pantalla 3440x1440  --calidad ultra  --andar 25  --salida carpeta
//
// Solo tiene sentido en Windows y con tarjeta gráfica: un píxel roto en Direct3D sale bien en el navegador de pruebas.
// No mide la fluidez, porque mirar cada fotograma cuesta. Cómo mira, en ojo.mjs.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { arrastrar, embarcar, navegador, sinCandado } from './comun.mjs';
import { ojo } from './ojo.mjs';

const { values: op, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    web: { type: 'string', default: 'http://localhost:4480' }, pantalla: { type: 'string', default: '1920x1080' }, andar: { type: 'string', default: '25' },
    salida: { type: 'string', default: 'cuadros' }, ventana: { type: 'boolean' }, todo: { type: 'boolean' }, calidad: { type: 'string' }, angle: { type: 'string' }, romper: { type: 'boolean' },
  },
});
const [width, height] = op.pantalla.split('x').map(Number), ANDAR = Number(op.andar) * 1000, salida = resolve(op.salida);
mkdirSync(salida, { recursive: true });
const VIAJES = ['universo', 'vuelo', 'sistema', 'orbitas', 'atlas', 'paseo', 'museo-verdanza', 'museo-lumen'];
const SALAS = ['puente', 'pasillo', 'maquinas', 'recreativa', 'proyeccion', 'bitacora', 'camarote', 'juegos', 'biblioteca', 'ordenador', 'esclusa'];

const b = await navegador(op.angle, { ventana: op.ventana });
const contexto = await b.newContext(op.ventana ? { viewport: null, locale: 'es-ES' } : { viewport: { width, height }, locale: 'es-ES' });
await contexto.exposeBinding('__guardar', (_, nombre, datos) => writeFileSync(join(salida, nombre), Buffer.from(datos, 'base64')));
await contexto.addInitScript(sinCandado);
if (op.calidad) await contexto.addInitScript((preset) => localStorage.setItem('malkevnia.rendimiento.v1', JSON.stringify({ preset })), op.calidad);
await contexto.addInitScript(ojo);
const p = await contexto.newPage();
const errores = [];
p.on('pageerror', (e) => errores.push(e.message.slice(0, 160)));
await p.goto(`${op.web}/modulos/nave-unificada/index.html?intro=0`, { waitUntil: 'load' });
const embarque = await embarcar(p);
const cabecera = await p.evaluate(async () => {
  const gl = window.Malkevnia.renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'), RP = await import(new URL('modulos/rendimiento/rendimiento.js', document.baseURI).href);
  return `nave ${window.Malkevnia.unificada} · ${e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'} · ${gl.drawingBufferWidth}×${gl.drawingBufferHeight} · calidad ${RP.ajustes()?.nombre}`;
});
console.log(`${cabecera} · embarcar ${embarque.toFixed(1)} s`);
const planetas = await p.evaluate(() => window.Malkevnia.superficies.destinos().filter((d) => d.semilla).map((d) => `${d.exo || d.tipo}--${d.semilla}`));
const lista = positionals.length ? positionals : op.todo ? [...planetas, ...VIAJES, ...SALAS] : planetas;

const esperar = (ms) => p.waitForTimeout(ms);
const enNave = () => p.waitForFunction(() => window.Malkevnia.modos.actual === 'nave', null, { timeout: 60_000 });
/** Anda, corre, salta y mira a todas partes, como un visitante. */
async function pasear(ms) {
  const fin = Date.now() + ms;
  await p.keyboard.down('KeyW');
  for (let i = 0; Date.now() < fin; i++) {
    if (i % 4 === 1) await p.keyboard.down('ShiftLeft');
    if (i % 4 === 3) await p.keyboard.up('ShiftLeft');
    await arrastrar(p, [520, -380, 300, -640][i % 4], [-160, 60, 220, -90][i % 4], 30);
    if (i % 3 === 0) await p.keyboard.press('Space');
    await esperar(700);
  }
  await p.keyboard.up('ShiftLeft');
  await p.keyboard.up('KeyW');
}

async function planeta(id) {
  await p.evaluate((x) => { window.Malkevnia.superficies.bajar(x); }, id);
  await p.waitForFunction(() => { const i = window.Malkevnia.superficies.instancia; if (!i) return false; window.__ojo.vigilar(i.renderer); return i.superficie.estado !== 'cargando'; }, null, { timeout: 240_000 });
  if (op.romper) await p.evaluate(romper); // para comprobar que esta caza funciona: un píxel roto a propósito
  await p.waitForFunction(() => window.Malkevnia.superficies.instancia?.superficie.estado === 'a-pie', null, { timeout: 120_000 }); // el aterrizaje, entero
  await pasear(ANDAR);
  // las mismas vistas a otras horas y con otro tiempo, que un visitante tardaría en ver
  const climas = await p.evaluate(() => window.Malkevnia.superficies.instancia.superficie.climas ?? []);
  const horas = [1, 5.5, 7, 12, 18.3, 20.5];
  for (let i = 0; i < Math.max(horas.length, climas.length); i++) {
    await p.evaluate(([h, c]) => { const s = window.Malkevnia.superficies.instancia.superficie; s.setHora(h); if (c) s.setClima(c, true); }, [horas[i % horas.length], climas[i % (climas.length || 1)]]);
    await arrastrar(p, i % 2 ? 700 : -700, i % 2 ? 120 : -120, 40);
    await esperar(500);
  }
  await p.evaluate(() => window.Malkevnia.superficies.cerrar());
  await enNave();
}

async function viaje(id) {
  await p.evaluate((x) => {
    const M = window.Malkevnia, usar = (re) => window.__nave.interact.find((i) => re.test(typeof i.label === 'string' ? i.label : ''))?.run();
    window.__listo = false; addEventListener('malkevnia:modeready', () => { window.__listo = true; }, { once: true });
    if (x === 'universo') M.openUniverse(); else if (x === 'vuelo') usar(/vuelo libre/i); else if (x.startsWith('museo-')) M.descender(x.slice(6)); else M.bus.emit('destino', { modo: x, id: null });
  }, id);
  await p.waitForFunction(() => window.__listo, null, { timeout: 180_000 }).catch(() => console.log(`  ${id}: no avisa de que está listo`));
  await p.evaluate(() => window.__ojo.vigilar(window.Malkevnia.modos.instancia?.renderer));
  await esperar(3000);
  await pasear(ANDAR);
  for (let i = 0; i < 6; i++) { await p.mouse.wheel(0, i < 3 ? 600 : -900); await esperar(400); }
  for (let i = 0; i < 4 && (await p.evaluate(() => window.Malkevnia.modos.actual !== 'nave')); i++) {
    await p.evaluate(() => (document.querySelector('.mk-salir') ?? document.querySelector('#uniWrap [data-k="exit"], #uniWrap [data-a="exit"]'))?.click());
    await esperar(2500);
    if (await p.evaluate(() => window.Malkevnia.modos.actual !== 'nave')) await p.keyboard.press('Escape');
    await esperar(1500);
  }
  await enNave();
}

async function sala(id) {
  await p.evaluate((x) => { window.__ojo.vigilar(window.Malkevnia.renderer); window.Malkevnia.irASala(x); }, id);
  await esperar(2500);
  await p.evaluate((ms) => new Promise((bien) => { // una vuelta y media despacio, mirando arriba y abajo
    const j = window.Malkevnia.player, y0 = j.yaw, t0 = performance.now();
    const paso = (t) => { const k = (t - t0) / ms; if (k >= 1) { j.pitch = 0; return bien(); } j.yaw = y0 + k * Math.PI * 3; j.pitch = Math.sin(k * Math.PI * 6) * 0.7; requestAnimationFrame(paso); };
    requestAnimationFrame(paso);
  }), Math.min(ANDAR, 14_000));
}

/** Un punto que devuelve NaN, delante de la cámara. */
function romper() {
  const { THREE } = window.Malkevnia, i = window.Malkevnia.superficies.instancia;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.02, 0.02), new THREE.ShaderMaterial({ name: 'RotoAPosta', vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }', fragmentShader: 'void main(){ gl_FragColor = vec4( uintBitsToFloat( 0x7fc00000u ) ); }', depthTest: false }));
  m.position.set(0.3, 0.1, -1); m.frustumCulled = false; m.renderOrder = 999; i.camera.add(m); i.scene.add(i.camera);
}

const filas = [];
for (const id of lista) {
  const antes = await p.evaluate(() => { const o = window.__ojo; o.activo = true; o.rotos = []; o.negros = []; o.culpables = []; o.destinos = {}; o.revisados = 0; return o.fotos; });
  const t0 = Date.now(); let fallo;
  try { await (SALAS.includes(id) ? sala(id) : VIAJES.includes(id) || id.startsWith('museo-') ? viaje(id) : planeta(id)); } catch (e) { fallo = e.message.split('\n')[0].slice(0, 140); }
  const r = await p.evaluate(() => { const o = window.__ojo; o.activo = false; return { rotos: o.rotos, negros: o.negros, culpables: o.culpables, destinos: o.destinos, revisados: o.revisados, fotos: o.fotos, error: o.error }; }).catch((e) => ({ rotos: [], negros: [], culpables: [], error: e.message }));
  writeFileSync(join(salida, `${id}.json`), JSON.stringify(r, null, 1));
  filas.push({ sitio: id, s: Math.round((Date.now() - t0) / 1000), fotogramas: r.revisados, 'con píxeles rotos': r.rotos.reduce((s, x) => s + x.veces, 0), 'bloques negros': r.negros.length, fotos: r.fotos - antes, fallo: fallo ?? r.error });
  console.log(`\n${id}  ${r.revisados} fotogramas · ${filas.at(-1)['con píxeles rotos']} con píxeles rotos · ${r.negros.length} bloques negros${fallo ? ` · FALLO ${fallo}` : ''}${r.error ? ` · ERROR ${r.error}` : ''}`);
  for (const x of r.rotos) console.log(`  roto ×${x.veces} (${x.primero}-${x.ultimo})  ${JSON.stringify(x.estado)}\n    ${x.malos.map((m) => `${m.destino} dibujo ${m.dibujo}: ${m.nan} NaN, ${m.inf} inf, en ${m.en} [${m.quien}]`).join('\n    ')}`);
  for (const x of r.culpables) console.log(`  CULPABLE  ${JSON.stringify({ ...x, uniformes: undefined, clave: undefined })}\n    uniformes ${JSON.stringify(x.uniformes)}`);
  for (const x of r.negros.sort((x, y) => y.px[2] * y.px[3] - x.px[2] * x.px[3]).slice(0, 6)) console.log(`  negro ${x.px[2]}×${x.px[3]} en ${x.px[0]},${x.px[1]}  antes ${x.antes}, alrededor ${x.borde}  ${JSON.stringify(x.estado)}`);
  if (fallo && (await p.evaluate(() => window.Malkevnia.modos.actual).catch(() => null)) !== 'nave') { // vuelta a empezar para el siguiente
    await p.reload({ waitUntil: 'load' });
    await embarcar(p);
  }
}
await b.close();
console.log('');
console.table(filas);
if (errores.length) console.log('Errores de la página:\n  ' + [...new Set(errores)].join('\n  '));
console.log(`Las imágenes y los datos, en ${salida}`);
