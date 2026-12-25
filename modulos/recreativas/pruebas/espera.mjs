#!/usr/bin/env node
/**
 * Comprueba cuándo se crean los juegos de una sala con `aplazar`.
 *
 *   node pruebas/espera.mjs
 *
 * Con `cuando`, ninguno empieza hasta que se cumple la promesa, salvo el de la máquina en la que alguien se siente. De
 * viaje (`Malkevnia.modos.actual` distinto de 'nave') tampoco: siguen a la vuelta. `sala.preparada` avisa cuando están los seis.
 */
import fs from 'node:fs';
import path from 'node:path';
import { abrir, TRABAJO } from './_banco.mjs';

const THREE_DIR = process.env.RECREATIVAS_THREE || path.join(TRABAJO, 'tools/node_modules/three');
const b = await abrir(null);
await b.page.route(/\/_three\//, ruta => {
  try { return ruta.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(THREE_DIR, ruta.request().url().split('/_three/')[1])) }); } catch { return ruta.abort(); }
});
const r = await b.page.evaluate(async base => {
  const mapa = document.createElement('script'); mapa.type = 'importmap';
  mapa.textContent = JSON.stringify({ imports: { three: base + '/_three/build/three.module.js', 'three/addons/': base + '/_three/examples/jsm/' } });
  document.head.append(mapa);
  const { crearSalaPorTandas } = await import(base + '/sala-recreativa.js'), { JUEGOS } = await import(base + '/recreativas.js');
  const espera = ms => new Promise(r => setTimeout(r, ms));
  const nueva = async cuando => {
    const sala = await crearSalaPorTandas({ juegos: JUEGOS, casco: false, luces: false, aplazar: true, cuando }), q = { sala, lista: false };
    sala.preparada.then(() => { q.lista = true; });
    q.hechos = () => sala.maquinas.filter(m => m.juego.preparada).map(m => m.id);
    return q;
  };
  const f = [], dice = (bien, que) => f.push([!!bien, que]);
  let abrirPaso; const paso = new Promise(r => { abrirPaso = r; });

  const a = await nueva(paso);
  await espera(4000);   // más que los 2,5 s que se espera a las letras
  dice(!a.hechos().length && !a.lista, 'antes de que se cumpla no se crea ninguno: ' + a.hechos().length);
  a.sala.jugar('kallax');
  dice(a.hechos().join() === 'kallax', 'sentarse en una crea la suya, y solo esa: ' + a.hechos());
  a.sala.soltar();

  globalThis.Malkevnia = { modos: { actual: 'universo' } };
  abrirPaso(); await espera(1500);
  dice(a.hechos().length === 1 && !a.lista, 'de viaje no se crea ninguno más: ' + a.hechos().length);
  globalThis.Malkevnia.modos.actual = 'nave';
  const t = performance.now(); await Promise.race([a.sala.preparada, espera(60000)]);
  dice(a.lista && a.hechos().length === 6, `a la vuelta se crean todos: ${a.hechos().length}, en ${((performance.now() - t) / 1000).toFixed(1)} s`);
  a.sala.dispose();

  const c = await nueva(new Promise(() => {})); await espera(300); c.sala.dispose(); await espera(50);
  dice(c.lista && !c.hechos().length, 'si se quita la sala esperando, avisa y no crea nada');
  const rota = Promise.reject(new Error('la nave no pudo')); rota.catch(() => {});
  const d = await nueva(rota); await Promise.race([d.sala.preparada, espera(60000)]);
  dice(d.hechos().length === 6, 'si la promesa falla, se crean igual: ' + d.hechos().length);
  d.sala.dispose();
  const e = await nueva(); await Promise.race([e.sala.preparada, espera(60000)]);
  dice(e.hechos().length === 6, 'sin `cuando`, se empieza en cuanto se puede: ' + e.hechos().length);
  e.sala.dispose();
  return f;
}, b.base).catch(e => [[false, String(e.stack || e)]]);
for (const [bien, que] of r) console.log(bien ? '✓' : '✗', que);
if (b.errores.length) console.log('ERRORES', b.errores.slice(0, 5));
await b.cerrar();
if (b.errores.length || r.some(([bien]) => !bien)) process.exitCode = 1;
