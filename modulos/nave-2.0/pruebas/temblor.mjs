#!/usr/bin/env node
// temblor.mjs · ¿Se cierra sola la página en Safari con los sonidos de la historia? Toca miles, los suelta y llena la memoria, con y sin los cuidados de audio.js.
//   NAVEGADOR=webkit node pruebas/temblor.mjs SONIDO.js AUDIO.js [segundos=40] caso caso…
//   caso = cuidado:espera:qué   cuidado: sin | ahora (el de sonido.js) | nave (el de audio.js) · espera: lo que se guarda cada parámetro, en ms (20000, el de verdad; con menos se ve antes si se escapa algo)
//          qué: corto (tonos, maullidos), fondo (viento, mar… que empiezan y paran), todo, pausa (todo, y el sonido parándose y volviendo), cierra (todo, y la historia cerrándose y abriéndose)
import http from 'node:http'; import fs from 'node:fs'; import { createRequire } from 'node:module'; import path from 'node:path';
const [, , sonido, audio, seg = '40', ...casos] = process.argv, NAV = process.env.NAVEGADOR || 'webkit', { [NAV]: motor } = createRequire(path.resolve('x.js'))('playwright');
const js = { '/sonido.js': sonido, '/audio.js': audio }, srv = http.createServer((q, r) => { const f = js[q.url]; r.writeHead(200, { 'content-type': f ? 'text/javascript' : 'text/html; charset=utf-8' }); r.end(f ? fs.readFileSync(f) : '<!doctype html><button id="b">suena</button>'); });
await new Promise(ok => srv.listen(0, '127.0.0.1', ok)); let mal = 0;
for (const caso of casos) {
  const [cuidado, espera, que] = caso.split(':'), b = await motor.launch(), p = await b.newPage(), t0 = Date.now(), ya = () => (Date.now() - t0) / 1000; let cerrada = 0, van = '';
  for (const o of [p, b]) for (const e of ['crash', 'close', 'disconnected']) o.on(e, () => { cerrada ||= ya(); }); p.on('console', m => { if (/^van /.test(m.text())) van = m.text(); else if (m.type() === 'error') console.log('   ', m.text().slice(0, 200)); }); p.on('pageerror', e => console.log('   ', String(e).slice(0, 200)));
  await p.goto(`http://127.0.0.1:${srv.address().port}/`);
  await p.evaluate(([cuidado, espera, que]) => {
    const st = window.setTimeout.bind(window); window.setTimeout = (f, ms, ...a) => st(f, ms === 20000 ? +espera : ms, ...a); if (cuidado === 'sin') window.FinalizationRegistry = undefined;
    const Contexto = window.AudioContext || window.webkitAudioContext;   // el de la nave nace callado
    document.getElementById('b').onclick = async () => {
      if (cuidado === 'nave') (await import('/audio.js')).instalarRegistro(); const { Sonido } = await import('/sonido.js'), ctx = new Contexto(), bus = ctx.createGain(); bus.connect(ctx.destination); let S = new Sonido({ ctx, salida: bus }), n = 0, k = 0, fondos = 0; await ctx.resume();
      const T = ['mar', 'viento', 'maquina', 'fuego', 'hielo', 'voces', 'lluvia', 'radio', 'faro'], corto = que !== 'fondo', largo = que !== 'corto', vivos = new Set();
      const abre = () => { const f = S.fondo({ tipo: T[Math.random() * T.length | 0], fuerza: 0.02 }), de = S; vivos.add(f); fondos++; st(() => { vivos.delete(f); if (de === S) f.para(); }, 400 + Math.random() * 5000); };
      setInterval(() => {
        k++; if (corto) { for (let i = 0; i < 6; i++) { S.tono({ hz: 300 + i * 40, dura: 0.1, fuerza: 0.01, vibra: 0.01 }); n++; } S.maullido({ dura: 0.12, fuerza: 0.01, trino: true }); n++; if (k % 9 === 0) { S.ronroneo({ dura: 0.1, fuerza: 0.01 }); n++; } }
        if (largo && k % 10 === 0 && vivos.size < 40) abre(); if (que === 'pausa' && k % 50 === 0) { if (ctx.state === 'running') ctx.suspend(); else ctx.resume(); }
        if (que === 'cierra' && k % 350 === 0) { S.dispose(); vivos.clear(); S = new Sonido({ ctx, salida: bus }); }
        window.basura = Array.from({ length: 2e4 }, (_, i) => ({ i, l: [i] })); if (k % 60 === 0) console.log('van', n, 'cortos y', fondos, 'fondos', ctx.state, ctx.currentTime.toFixed(1));
      }, 8);
    };
  }, [cuidado, espera, que]); await p.click('#b');
  while (!cerrada && ya() < +seg) { await new Promise(r => setTimeout(r, 250)); if (Math.floor(ya()) % 5 === 0) await Promise.race([p.evaluate(() => 1).catch(() => { cerrada ||= ya(); }), new Promise(r => setTimeout(r, 4000))]); }
  console.log(`${caso.padEnd(20)} ${process.platform} ${b.version()} · ${cerrada ? `SE HA CERRADO a los ${cerrada.toFixed(0)} s` : `sigue abierta, ${ya().toFixed(0)} s`} · ${van}`); if (cerrada) mal++; await Promise.race([b.close().catch(() => {}), new Promise(r => setTimeout(r, 4000))]);
}
srv.close(); console.log(mal ? `SE CIERRA en ${mal} de ${casos.length}` : 'TODO BIEN'); process.exit(0);
