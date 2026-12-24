#!/usr/bin/env node
/**
 * Busca tirones, juego a juego: en cuántos trozos se crea y cuánto dura el peor, y qué fotogramas de una partida se salen.
 *
 *   node pruebas/ritmo.mjs [<id> …] [--seg 60] [--umbral 5]
 *
 * `cuentas` son los milisegundos de update(); `pintar`, lo que tarda el navegador en dibujar de verdad el lienzo. Cada
 * fotograma cede el paso: en un bucle seguido el navegador junta las órdenes y salen picos que en la nave no existen.
 * Los tiempos dependen de la máquina: sirven para comparar antes y después.
 */
import { abrir, opcion, pedidos } from './_banco.mjs';

const args = process.argv.slice(2), SEG = +opcion(args, 'seg', 60), UMBRAL = +opcion(args, 'umbral', 5);
const cifras = q => `la mitad ${q.p50}, el 99 % ${q.p99}, peor ${q.peor}`;

for (const id of pedidos(args)) {
  const vacia = await abrir(null);
  const c = await vacia.page.evaluate(async ([base, id]) => {
    const { crearMaquina } = await import(base + '/nucleo.js'), { JUEGOS } = await import(base + '/recreativas.js');
    const m = crearMaquina(JUEGOS.find(j => j.id === id), document.createElement('canvas'), { crt: false, semilla: 7, aplazar: true }), t = [];
    for (let fin = false; !fin;) { const a = performance.now(); fin = m.preparar(0); t.push(performance.now() - a); await new Promise(r => setTimeout(r)); }
    return { n: t.length, total: t.reduce((a, b) => a + b, 0), peor: Math.max(...t), averia: m.error && String(m.error) };
  }, [vacia.base, id]);
  await vacia.cerrar();

  const b = await abrir(id);
  const r = await b.page.evaluate(async ([SEG, UMBRAL]) => {
    const B = window.__banco, g = B.game, J = g._depurar.juego, api = g._depurar.api, dt = 1 / 60, S = {}, picos = [], js = [], pinta = [], lz = g.canvas.getContext('2d');
    const ceder = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
    const paso = async donde => {
      const t = performance.now(); g.update(dt); const a = performance.now(); lz.getImageData(0, 0, 1, 1); const z = performance.now();
      js.push(a - t); pinta.push(z - a);
      if (a - t > UMBRAL || z - a > UMBRAL * 3) picos.push({ donde, s: +api.tiempo.toFixed(1), cuentas: +(a - t).toFixed(1), pintar: +(z - a).toFixed(1) });
      await ceder();
    };
    for (let i = 0; i < 180; i++) await paso('en reposo');
    B.activo(true); for (let i = 0; i < 30; i++) await paso('título');
    g.input({ type: 'down', button: 'start' }); await paso('empezar'); g.input({ type: 'up', button: 'start' });
    for (let i = 0; i < SEG * 60; i++) {
      const q = g.state === 'jugando' ? J.piloto(dt, api) || {} : {};
      for (const k of ['left', 'right', 'up', 'down', 'a', 'b']) if (!!q[k] !== !!S[k]) { S[k] = !!q[k]; g.input({ type: S[k] ? 'down' : 'up', button: k }); }
      await paso('partida');
    }
    const de = l => { const o = l.slice().sort((a, b) => a - b), en = q => +o[Math.min(o.length - 1, Math.floor(o.length * q))].toFixed(1); return { p50: en(0.5), p99: en(0.99), peor: en(1) }; };
    return { js: de(js), pintar: de(pinta), n: picos.length, picos: picos.sort((a, b) => b.cuentas + b.pintar / 3 - a.cuentas - a.pintar / 3).slice(0, 8), puntos: g.score };
  }, [SEG, UMBRAL]);
  console.log(`\n${id}: se crea en ${c.n} trozos, ${c.total.toFixed(0)} ms en total, el peor ${c.peor.toFixed(1)}${c.averia ? ' · AVERÍA ' + c.averia : ''}`);
  console.log(`  cuentas: ${cifras(r.js)} ms · pintar: ${cifras(r.pintar)} ms · ${r.n} fotogramas por encima · ${r.puntos} puntos`);
  for (const p of r.picos) console.log(`    ${p.donde} a los ${p.s} s: ${p.cuentas} + ${p.pintar} ms`);
  if (b.errores.length || vacia.errores.length) { console.log('  ERRORES', [...vacia.errores, ...b.errores].slice(0, 3)); process.exitCode = 1; }
  await b.cerrar();
}
