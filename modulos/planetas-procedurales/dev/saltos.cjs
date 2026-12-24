// Los huecos entre fotogramas de la demo: mientras viaja a otro planeta y mientras se mira el que hay (que es cuando prepara el siguiente).
//
//   node dev/saltos.cjs [viajes] [url]      sin url, la demo.html de esta carpeta
//
//   MIRA=9000   milisegundos que se queda en cada planeta
//
// Las semillas son siempre las mismas, así que dos versiones se pueden comparar viaje a viaje. Un «programa» nuevo al llegar es un
// sombreador que la tarjeta ha tenido que preparar a la vista: ahí debería salir siempre +0.
const { abrir } = require('./navegador.cjs');
const [viajes = 5, url = '/planetas-procedurales/demo.html'] = process.argv.slice(2), MIRA = +(process.env.MIRA || 9000);

(async () => {
  const antes = `globalThis.MK_FIJO = true; { let u = 0; globalThis.__huecos = []; const f = (t) => { if (u) __huecos.push([t, t - u]); u = t; requestAnimationFrame(f); }; requestAnimationFrame(f); }`;
  const t0 = Date.now(), n = await abrir(url, { w: 480, h: 320, antes, args: ['--enable-angle-features=enableParallelCompileAndLink'] }), p = n.page;
  const llega = () => p.waitForFunction('globalThis.visor?.P && !visor.viaje && visor.P.planeta.listo', null, { polling: 50 });
  await llega(); console.log(`primer planeta a los ${((Date.now() - t0) / 1000).toFixed(1)} s`); await p.waitForTimeout(MIRA + 3000);
  const reloj = () => p.evaluate('performance.now()'), programas = () => p.evaluate('visor.R.info.programs.length');
  const tramo = (a, z) => p.evaluate(([a, z]) => { const h = __huecos.filter((x) => x[0] > a && x[0] <= z).map((x) => x[1]); return { pierde: Math.round(h.reduce((s, x) => s + Math.max(0, x - 50), 0)), peor: Math.round(Math.max(0, ...h)), largos: h.filter((x) => x > 100).length }; }, [a, z]);
  const dice = (r) => `${r.pierde} ms perdidos, el peor de ${r.peor}, ${r.largos} de más de 100`; let v = 0, m = 0;
  for (let i = 1; i <= +viajes; i++) {
    const p0 = await programas(), a = await reloj(); await p.evaluate('visor.siguiente();0'); await p.waitForTimeout(300); await llega();
    const p1 = await programas(); await p.waitForTimeout(1500); const b = await reloj(); await p.waitForTimeout(MIRA - 1500); const c = await reloj();
    const viaja = await tramo(a, b), mira = await tramo(b, c); v += viaja.pierde; m += mira.pierde;
    console.log(`${i} · ${await p.evaluate('visor.P.meta.tipo + (visor.P.civ ? " habitado" : "")')} · al viajar ${dice(viaja)}, programas +${p1 - p0} · al mirar ${dice(mira)}, programas +${await programas() - p1}`);
  }
  console.log(`en total, ${v} ms al viajar y ${m} al mirar`);
  const avisos = [...new Set(n.consola)].filter((t) => !/GL Driver|KHR_parallel/.test(t)); if (avisos.length) console.log('CONSOLA', avisos.slice(0, 3).join('\n').slice(0, 1500));
  await n.cerrar();
})().catch((e) => { console.error(e.message); process.exit(1); });
