#!/usr/bin/env node
// telar.mjs · Que las texturas finas salgan iguales las teja quien las teja: el otro hilo, la página o los dos a medias; y que nadie se quede esperando si el otro hilo falla.   node pruebas/telar.mjs
import { crearTelar } from '../motor/telar.js'; import { TIPOS, capa } from '../motor/detalle.js';
const L = 64, bien = new Map(TIPOS.map(t => [t, Buffer.from(capa(t, L)).toString('base64')])), pausa = ms => new Promise(r => setTimeout(r, ms)); let mal = 0;
/** Un hilo de mentira: teje de verdad, pero contesta a su ritmo. */
const hilo = ({ cada = 3, callaEn = 1e9, caeEn = 1e9 } = {}) => () => { let n = 0; const h = { vivo: true, terminate() { h.vivo = false; }, postMessage({ tipo, lado }) { const k = n++; setTimeout(() => { if (!h.vivo || k >= callaEn) return; if (k >= caeEn) return h.onerror?.({}); h.onmessage({ data: { tipo, capa: capa(tipo, lado) } }); }, cada); } }; ultimo = h; return h; }; let ultimo = null;
const caso = async (nombre, hilos, antes, tandas, { paciencia = 60, luego = () => null } = {}) => {
  const t = crearTelar(L, { hilos, paciencia }), t0 = performance.now(), veces = new Map(); await pausa(antes); let falla = '';
  for (const tanda of tandas) { const m = await Promise.race([t.pide(tanda, () => pausa(0)), pausa(3000)]); if (!m) { falla = 'se queda esperando'; break; } for (const [k, c] of m) { veces.set(k, (veces.get(k) || 0) + 1); if (Buffer.from(c).toString('base64') !== bien.get(k)) falla = 'distinta: ' + k; } for (const k of tanda) if (!veces.has(k)) falla = 'falta ' + k; await pausa(5); }
  if ([...veces.values()].some(v => v > 1)) falla ||= 'repetida'; falla ||= luego(veces) || ''; t.acaba(); if (ultimo?.vivo) falla ||= 'el hilo sigue vivo'; if (falla) mal++; console.log(falla ? 'MAL ' + falla : 'bien', '·', nombre, `(${Math.round(performance.now() - t0)} ms, ${veces.size} capas)`); ultimo = null;
};
const A = ['piedra', 'chapa', 'liso'], B = ['madera', 'piedra', 'nieve', 'roca'];
await caso('sin otro hilo', [], 0, [A, B], { luego: v => v.size !== 6 && 'ha tejido de más' });
await caso('el hilo ha tenido tiempo de hacerlas todas', [hilo()], 120, [A, B], { luego: v => v.size !== TIPOS.length && 'no estaban todas' });
await caso('a medias entre los dos', [hilo({ cada: 8 })], 10, [A, B]);
await caso('el hilo no se deja abrir', [() => { throw new Error('no'); }, () => { throw new Error('no'); }], 0, [A, B]);
await caso('no se deja el primero y sí el segundo', [() => { throw new Error('no'); }, hilo()], 120, [A, B], { luego: v => v.size !== TIPOS.length && 'no ha probado el segundo' });
await caso('el primero avisa de que no puede y el segundo sí', [hilo({ caeEn: 0 }), async () => { await pausa(5); return hilo()(); }], 150, [A, B], { luego: v => v.size !== TIPOS.length && 'no ha probado el segundo' });
await caso('se cae a la tercera', [hilo({ caeEn: 2 })], 0, [A, B]);
await caso('se queda callado', [hilo({ callaEn: 0 })], 0, [['liso'], A, B]);
await caso('todas de golpe', [hilo({ cada: 1 })], 0, [TIPOS]);
{ const t = crearTelar(L, { hilos: [hilo()] }); await pausa(8); const h = ultimo; t.acaba(); await pausa(20); if (h.vivo) { mal++; console.log('MAL sigue vivo tras acabar'); } else console.log('bien · se acaba a medias'); }
console.log(mal ? mal + ' fallos' : 'sin fallos'); process.exit(mal ? 1 : 0);
