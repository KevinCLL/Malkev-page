#!/usr/bin/env node
/**
 * Textos que no se leen: los que se escriben encima de otro o se salen de la pantalla más de dos décimas seguidas. Mira cada fotograma
 * del título, el salón de la fama, la demostración y una partida del piloto. El texto que ya se está desvaneciendo no cuenta.
 *
 *   node pruebas/textos.mjs [<id> …] [--seg 240] [--semilla 1234] [--sin-letras]
 *
 * Con --sin-letras, como los ve quien no recibe las de Google.
 *
 * No ve los textos pintados de antemano en un dibujo ni los que tocan una línea o un marco: para eso, las capturas de probar.mjs.
 */
import { abrir, opcion, pedidos } from './_banco.mjs';

const letras = !process.argv.includes('--sin-letras'), args = process.argv.slice(2).filter(a => a !== '--sin-letras'), SEG = +opcion(args, 'seg', 240), semilla = +opcion(args, 'semilla', 1234);
const PAISAJE = { atraque: 'HANGAR 2' };   // rótulos del decorado, que entran y salen con la cámara

async function repasar(id) {
  const b = await abrir(id, { semilla, letras });
  const r = await b.page.evaluate(async ([SEG, paisaje]) => {
    const B = window.__banco, g = B.game, dt = 1 / 60, { juego, api } = g._depurar, lz = g.canvas.getContext('2d'), esc = g.canvas.width / api.ancho, S = {};
    let lista = [], previa = [], fase = '', t = 0, textos = 0; const vivos = new Map(), malos = new Map(), pinta = lz.fillText;
    lz.fillText = function (s, x, y, max) {
      const m = this.measureText(s), f = max && m.width > max ? max / m.width : 1, T = this.getTransform();
      if (this.globalAlpha > 0.35 && String(s).trim() && s !== paisaje) lista.push({ s: String(s), a: this.globalAlpha, x0: (T.a * (x - m.actualBoundingBoxLeft * f) + T.e) / esc, x1: (T.a * (x + m.actualBoundingBoxRight * f) + T.e) / esc, y0: (T.d * (y - m.actualBoundingBoxAscent) + T.f) / esc, y1: (T.d * (y + m.actualBoundingBoxDescent) + T.f) / esc });
      return pinta.apply(this, arguments);
    };
    const mirar = () => {
      const ahora = new Set(), clave = s => s.replace(/\d/g, '0'), todos = lista;
      lista = lista.filter(o => !previa.some(p => p.s === o.s && p.a > o.a + 0.005 && Math.abs(p.x0 - o.x0) < 3 && Math.abs(p.y0 - o.y0) < 3));   // se va
      const mal = (k, d) => { if (ahora.has(k)) return; ahora.add(k); const n = (vivos.get(k) || 0) + 1; vivos.set(k, n); if (n * dt > 0.2 && !(malos.get(k)?.n > n)) malos.set(k, { n, d, fase, t }); };
      lista.forEach((a, i) => {
        if (Math.max(-a.x0, -a.y0, a.x1 - api.ancho, a.y1 - api.alto) > 5) mal(`se sale «${clave(a.s)}»`, a.s);   // cinco: lo que mueve un temblor
        for (const c of lista.slice(i + 1)) {
          if (c.s === a.s && Math.abs(c.x0 - a.x0) < 4 && Math.abs(c.y0 - a.y0) < 4) continue;                       // su propia sombra
          if (Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0) > 1 && Math.min(a.y1, c.y1) - Math.max(a.y0, c.y0) > 1) mal(`se pisan «${clave(a.s)}» y «${clave(c.s)}»`, `${a.s} / ${c.s}`);
        }
      });
      for (const k of vivos.keys()) if (!ahora.has(k)) vivos.delete(k);
      textos += lista.length; previa = todos; lista = [];
    };
    const ceder = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
    const pasar = async (nombre, seg, antes) => { fase = nombre; t = 0; for (let i = 0; i < seg * 60; i++) { antes?.(); g.update(dt); t += dt; mirar(); if (i % 30 === 29) await ceder(); } };
    const piloto = () => { const q = g.state === 'jugando' ? juego.piloto(dt, api) || {} : {}; for (const k of ['left', 'right', 'up', 'down', 'a', 'b']) if (!!q[k] !== !!S[k]) { S[k] = !!q[k]; g.input({ type: S[k] ? 'down' : 'up', button: k }); } };
    await pasar('en reposo', 42); B.activo(true); await pasar('título', 3);
    g.input({ type: 'down', button: 'start' }); g.update(dt); g.input({ type: 'up', button: 'start' }); lista = [];
    await pasar('partida', SEG, piloto);
    return { textos, malos: [...malos] };
  }, [SEG, PAISAJE[id]]);
  await b.cerrar();
  const mal = r.malos.length || b.errores.length || !r.textos; if (mal) process.exitCode = 1;
  console.log(`${mal ? '✗' : '✓'} ${id.padEnd(9)} ${r.textos} textos${r.malos.length ? '' : ', ninguno se pisa ni se sale'}`);
  for (const [k, v] of r.malos.sort((x, y) => y[1].n - x[1].n)) console.log(`    ${(v.n / 60).toFixed(1).replace('.', ',')} s · ${k} · ${v.fase}, a los ${v.t.toFixed(0)} s: ${v.d}`);
  if (b.errores.length) console.log('    ERRORES', b.errores.slice(0, 3));
}

const cola = pedidos(args); await Promise.all([0, 1].map(async () => { while (cola.length) await repasar(cola.shift()); }));
