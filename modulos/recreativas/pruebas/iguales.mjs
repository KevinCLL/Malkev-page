#!/usr/bin/env node
/**
 * Comprueba que un cambio interno no cambia lo que se ve: juega la misma partida (misma semilla, mismo piloto) en dos copias
 * del módulo y compara 19 momentos, del título a los 100 s de juego.
 *
 *   git worktree add /tmp/antes HEAD~1
 *   node pruebas/iguales.mjs [<id> …] --antes /tmp/antes/modulos/recreativas
 *
 * Deja las capturas de los momentos distintos en $RECREATIVAS_TRABAJO/iguales/<id>/. Púlsar no se repite nunca igual (sigue el
 * reloj del sonido): de él solo valen los momentos sin jugador. En la carrera, el planeta gira desde que se crea: si un cambio lo
 * crea antes o después, sale girado otro poco en todos los momentos de la partida.
 */
import fs from 'node:fs';
import path from 'node:path';
import { abrir, MODULO, opcion, pedidos, TRABAJO } from './_banco.mjs';

const args = process.argv.slice(2), ANTES = opcion(args, 'antes', '');
if (!fs.existsSync(path.join(ANTES, 'nucleo.js'))) { console.error('Falta --antes con la carpeta de la otra copia del módulo'); process.exit(2); }

async function partida(id, raiz) {
  const b = await abrir(id, { raiz: path.resolve(raiz) });
  const fotos = await b.page.evaluate(async () => {
    const B = window.__banco, g = B.game, dt = 1 / 60, S = {}, fotos = [], lz = g.canvas.getContext('2d'), { juego, api } = g._depurar;
    const ceder = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
    const foto = nombre => {
      const d = lz.getImageData(0, 0, g.canvas.width, g.canvas.height).data; let h = 2166136261;
      for (let i = 0; i < d.length; i++) h = Math.imul(h ^ d[i], 16777619);
      fotos.push({ nombre, huella: h >>> 0, puntos: g.score, png: g.canvas.toDataURL('image/png') });
    };
    const pasar = async (seg, antes) => { for (let i = 0; i < seg * 60; i++) { antes?.(); g.update(dt); if (i % 20 === 19) { lz.getImageData(0, 0, 1, 1); await ceder(); } } };
    const piloto = () => { const q = g.state === 'jugando' ? juego.piloto(dt, api) || {} : {}; for (const k of ['left', 'right', 'up', 'down', 'a', 'b']) if (!!q[k] !== !!S[k]) { S[k] = !!q[k]; g.input({ type: S[k] ? 'down' : 'up', button: k }); } };
    for (const [nombre, seg] of [['título', 3], ['título-7', 4], ['récords', 4], ['demo', 8], ['demo-2', 12]]) { await pasar(seg); foto(nombre); }
    B.activo(true); await pasar(0.5); foto('sentado');
    g.input({ type: 'down', button: 'start' }); g.update(dt); g.input({ type: 'up', button: 'start' });
    let t = 0; for (const s of [0.5, 2, 5, 10, 20, 23, 25, 30, 45, 47, 60, 80, 100]) { await pasar(s - t, piloto); t = s; foto('partida-' + s); }
    return fotos;
  });
  await b.cerrar();
  return { fotos, errores: b.errores };
}

for (const id of pedidos(args)) {
  const [a, d] = await Promise.all([partida(id, ANTES), partida(id, MODULO)]);
  const otras = d.fotos.filter((f, i) => f.huella !== a.fotos[i].huella), puntos = d.fotos.filter((f, i) => f.puntos !== a.fotos[i].puntos);
  console.log(`${id}: ${d.fotos.length - otras.length} de ${d.fotos.length} momentos idénticos${otras.length ? ` · distintos: ${otras.map(f => f.nombre).join(', ')}` : ''}${puntos.length ? ` · otra puntuación en ${puntos.length}` : ''}`);
  if (a.errores.length || d.errores.length) console.log('  ERRORES', a.errores.slice(0, 3), d.errores.slice(0, 3));
  if (puntos.length || d.errores.length) process.exitCode = 1;
  const dir = path.join(TRABAJO, 'iguales', id); if (otras.length) fs.mkdirSync(dir, { recursive: true });
  for (const f of otras) for (const [k, v] of [['antes', a.fotos.find(x => x.nombre === f.nombre)], ['ahora', f]]) fs.writeFileSync(path.join(dir, `${f.nombre}-${k}.png`), Buffer.from(v.png.split(',')[1], 'base64'));
}
