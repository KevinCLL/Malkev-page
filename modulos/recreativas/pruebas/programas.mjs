#!/usr/bin/env node
/**
 * Qué programas suyos prepara Chrome para pintar las pantallas de los juegos. Mientras prepara uno nuevo, la imagen se para; los guarda,
 * así que solo pasa la primera vez, y por eso cada juego se mira en un navegador recién estrenado. Primero se pinta el ensayo
 * (ensayo.js) y luego se pasa por todas las pantallas del juego: con `graphite`, detrás del ensayo no tiene que salir ninguno.
 * Cada fotograma se parte además en dos, por un dibujo al azar, como hace Chrome cuando un panel de la página se repinta a la vez.
 *
 *   xvfb-run -a -s "-screen 0 1400x900x24" node pruebas/programas.mjs [<id> …] [--motor graphite|ganesh] [--seg 60] [--sin-ensayo]
 *
 * `graphite` es el motor de dibujo de Chrome en Windows y en Mac; `ganesh`, el de siempre en Linux y en Android: junta los dibujos
 * vecinos en un mismo programa, así que pide pocos y siempre se le escapa alguno, y aquí solo se cuentan. Hace falta un Chrome con
 * ventana: el que va sin ella no pinta los lienzos con la gráfica. Con --sin-ensayo dice qué pide cada juego, y el ensayo va al final,
 * para saber si pinta algo que ya no usa nadie.
 */
import { abrir, opcion, pedidos, TODOS } from './_banco.mjs';

const args = process.argv.slice(2), MOTOR = opcion(args, 'motor', 'graphite'), SEG = +opcion(args, 'seg', 60), SOLOS = args.includes('--sin-ensayo');
const SUCESO = MOTOR === 'graphite' ? 'createGraphicsPipeline' : 'shader_compile', piden = new Map(), nadie = [];
if (process.platform === 'linux' && !process.env.DISPLAY) { console.error('Hace falta una ventana: xvfb-run -a -s "-screen 0 1400x900x24" node pruebas/programas.mjs …'); process.exit(2); }

const ids = pedidos(args.filter(a => a !== '--sin-ensayo'));
for (const id of ids) {
  const b = await abrir(null, { ventana: MOTOR });
  await b.navegador.startTracing(b.page, { categories: ['disabled-by-default-skia.shaders', 'blink.user_timing'] });
  const fin = await b.page.evaluate(async ([base, id, SEG, SOLOS]) => {
    const { crearMaquina } = await import(base + '/nucleo.js'), { JUEGOS } = await import(base + '/recreativas.js'), { ensayar, ensayarMitades } = await import(base + '/ensayo.js');
    const fase = n => performance.mark('px-' + n), cuadro = () => new Promise(r => requestAnimationFrame(r)), espera = ms => new Promise(r => setTimeout(r, ms));
    const ensayo = async () => { fase('ensayo'); const l = [...ensayar(), ...ensayarMitades()]; for (const c of l) { c.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:.004'; document.body.append(c); } await espera(900); for (const c of l) c.remove(); };
    const ojo = document.createElement('canvas').getContext('2d', { willReadFrequently: false }), mirar = c => ojo.drawImage(c, 0, 0, 1, 1);
    mirar(Object.assign(document.createElement('canvas'), { width: 640, height: 480 })); await cuadro();
    if (!SOLOS) await ensayo();
    await espera(200);
    const g = crearMaquina(JUEGOS.find(j => j.id === id), document.createElement('canvas'), { crt: false, semilla: 7, aplazar: true });
    // si a Chrome le llega un panel de la página con la pantalla a medio dibujar, la deja en dos mitades, y la segunda usa programas aparte. Aquí se
    // parte aposta cada fotograma, siempre por otro sitio: usar la pantalla obliga a dibujar lo que lleva hasta ahí
    let van = 0, corte = 0;
    for (const m of ['fill', 'stroke', 'fillRect', 'drawImage', 'fillText']) { const P = CanvasRenderingContext2D.prototype, pinta = P[m]; P[m] = function (...a) { if (this.canvas === g.canvas && ++van === corte) mirar(g.canvas); return pinta.apply(this, a); }; }
    const otroCorte = () => { corte = 1 + Math.floor(Math.random() * van); van = 0; };
    // como en la nave: un fotograma pintado por tarea, y los de en medio solo contados
    const corre = async (seg, mando = () => ({}), cada = 3) => { const S = {}; for (let i = 0; i < seg * 60; i++) { const q = mando() || {}; for (const k of ['left', 'right', 'up', 'down', 'a', 'b']) if (!!q[k] !== !!S[k]) { S[k] = !!q[k]; g.input({ type: S[k] ? 'down' : 'up', button: k }); } const pinta = i % cada === 0; g.update(1 / 60, pinta); if (pinta) { otroCorte(); await cuadro(); } } for (const k in S) if (S[k]) g.input({ type: 'up', button: k }); };
    const pulsa = async k => { g.input({ type: 'down', button: k }); await corre(0.1, undefined, 1); g.input({ type: 'up', button: k }); await corre(0.1, undefined, 1); };
    fase('sin crear'); await corre(16);  // quien entra con prisa ve la pantalla antes de que exista el juego
    fase('crear'); await espera(300); while (!g.preparar(4)) await cuadro(); await espera(400);
    fase('reposo'); await corre(42);
    fase('título'); g.setActive(true); await corre(1);
    fase('partida'); await pulsa('start'); const J = g._depurar.juego, api = g._depurar.api;
    await corre(SEG, () => (g.state === 'jugando' ? J.piloto(1 / 60, api) : {}));
    fase('pausa'); if (g.state === 'jugando') { await pulsa('start'); await corre(1); await pulsa('start'); }
    fase('final'); for (let i = 0; i < 40 && g.state !== 'titulo'; i++) { if (g.state === 'jugando') { api.puntos = 999000 + i; api.fin(); } else if (g.state === 'iniciales') await pulsa('a'); await corre(1); }
    if (SOLOS) await ensayo();
    fase('fin'); await espera(300);
    return { averia: g.error && String(g.error) };
  }, [b.base, id, SEG, SOLOS]);
  const suc = JSON.parse((await b.navegador.stopTracing()).toString()).traceEvents, marcas = suc.filter(e => e.name.startsWith('px-')).sort((x, y) => x.ts - y.ts);
  // los de formato BGRA8 son de la ventana de Chrome, no de los lienzos
  const nuevos = suc.filter(e => e.name === SUCESO && (e.ph === 'X' || e.ph === 'B') && !/BGRA8/.test(e.args?.desc)).sort((x, y) => x.ts - y.ts), por = new Map(marcas.map(m => [m.name.slice(3), []]));
  for (const e of nuevos) { const m = marcas.filter(m => m.ts <= e.ts).at(-1); if (m) por.get(m.name.slice(3)).push((e.args?.desc || '').trim()); }
  const suyos = [...por].filter(([k]) => k !== 'ensayo' && k !== 'fin'), n = suyos.reduce((s, [, l]) => s + l.length, 0), mal = b.errores.length || fin.averia || (!SOLOS && MOTOR === 'graphite' && n > 0);
  console.log(`${mal ? '✗' : '✓'} ${id.padEnd(9)} ${[...por].filter(([k]) => k !== 'fin').map(([k, l]) => `${k} ${l.length}`).join(' · ')}`); if (mal) process.exitCode = 1;
  for (const [k, l] of suyos) for (const d of l) { if (!piden.has(d)) piden.set(d, []); piden.get(d).push(`${id}/${k}`); if (!SOLOS && d) console.log(`    falta en el ensayo, ${k}: ${d}`); }
  if (SOLOS) nadie.push(new Set(por.get('ensayo')));
  if (b.errores.length || fin.averia) console.log('    ERRORES', fin.averia || '', b.errores.slice(0, 3));
  await b.cerrar();
}
if (SOLOS && MOTOR === 'graphite') {
  console.log(`\n${piden.size} distintos entre todos:`); for (const [d, q] of [...piden].sort()) console.log(`  ${d}   ← ${[...new Set(q)].join(', ')}`);
  if (ids.length === TODOS.length) { const sobran = [...nadie[0]].filter(d => nadie.every(s => s.has(d))); console.log(sobran.length ? `sobran en el ensayo:\n  ${sobran.join('\n  ')}` : 'en el ensayo no sobra ninguno'); }
}
