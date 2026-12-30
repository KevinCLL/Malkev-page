#!/usr/bin/env node
// hornear.mjs · La luz de un sitio, con calma: sombras suaves, tres rebotes y muchas direcciones, repartida entre los procesadores.
//   node modulos/historia/horno/hornear.mjs modulos/historia/sitios/telmo.js [otro.js …] [--rayos 160] [--rebotes 3] [--hilos 4] [--comprobar] [--sella]
// Deja <sitio>.luz.json al lado. Hay que volver a pasarlo cuando cambien las piezas o las lámparas; --comprobar solo dice si hace falta.
// --sella no hornea: da por buena la luz que ya hay si el sitio tiene los mismos vértices. Es para cuando se ha movido algo pequeño que ni da sombra ni luz, como una placa.
import './tres.mjs'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import os from 'node:os'; import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL, fileURLToPath } from 'node:url';
const { preparar, Horno, empaquetar, aTexto, deTexto, cuantas } = await import('../motor/luz.js');
const comun = (T, n) => new T(new SharedArrayBuffer(n * T.BYTES_PER_ELEMENT)), pasa = a => { const s = comun(a.constructor, a.length); s.set(a); return s; };

if (!isMainThread) {
  const { d, turno } = workerData, h = new Horno(d); parentPort.postMessage('listo');
  parentPort.on('message', o => {
    const paso = o.paso; for (;;) { const a = Atomics.add(turno, 0, paso); if (a >= o.n) break; const b = Math.min(o.n, a + paso); if (o.que === 'directo') h.directo(a, b, o.E, o.D, o.muestras); else if (o.que === 'rebote') h.rebote(a, b, o.E, o.R, o.DR, o.mal, o.rayos); else h.sondas(o.rejas, a, b, o.E, o.P, o.mala, o.rayos); } parentPort.postMessage('hecho');
  });
} else {
  const arg = process.argv.slice(2), op = (n, v) => { const i = arg.indexOf('--' + n); if (i < 0) return v; return +arg.splice(i, 2)[1]; }, si = n => { const i = arg.indexOf('--' + n); if (i < 0) return false; arg.splice(i, 1); return true; };
  const rayos = op('rayos', 160), rebotes = op('rebotes', 3), hilos = op('hilos', Math.max(1, os.cpus().length)), sondas = op('sondas', 4000), comprobar = si('comprobar'), sella = si('sella'); let mal = 0; if (!arg.length) { console.log('uso: node hornear.mjs <sitio.js> … [--rayos 160] [--rebotes 3] [--hilos 4] [--comprobar] [--sella]'); process.exit(2); }
  for (const f of arg) try { mal += await uno(path.resolve(f)); } catch (e) { console.error(f, e); mal++; } process.exit(mal ? 1 : 0);

  async function uno(fichero) {
    const t0 = performance.now(), { crearS } = await import('../motor/sitio.js'), m = await import(pathToFileURL(fichero).href), { S, R } = crearS({ ficha: m.ficha }); await m.construir(S); await R.obra.cierra(); for (const p of R.obra.piezas) if (!p.geo.attributes.position.count) throw new Error('una pieza sin vértices');
    const salida = fichero.replace(/\.js$/, '.luz.json'), V = R.obra.tejido.vertices, malos = R.obra.tejido.pos.findIndex(x => !Number.isFinite(x)); if (malos >= 0) { const v = malos / 3 | 0, p = R.obra.piezas.findIndex(p => v >= p.r.v0 && v < p.r.v1); throw new Error(`la pieza ${p} (${R.obra.piezas[p]?.geo.type}) tiene un vértice que no es un número`); }
    if (sella) { const j = fs.existsSync(salida) ? JSON.parse(fs.readFileSync(salida)) : null, ok = j?.V === V, igual = j?.huella === R.obra.huella; if (ok && !igual) fs.writeFileSync(salida, JSON.stringify({ ...j, huella: R.obra.huella })); console.log(`${ok ? '✓' : '✗'} ${m.ficha.id}: ${!j ? 'sin hornear' : !ok ? `tiene ${V} vértices y su luz es de ${j.V}: hay que hornearla` : igual ? 'la luz está al día' : `sellada, la luz de antes le vale (${j.huella} → ${R.obra.huella})`}`); return ok ? 0 : 1; }
    if (comprobar) { const j = fs.existsSync(salida) ? JSON.parse(fs.readFileSync(salida)) : null, ok = j?.huella === R.obra.huella; console.log(`${ok ? '✓' : '✗'} ${m.ficha.id}: ${ok ? 'la luz está al día' : j ? 'ha cambiado desde que se horneó' : 'sin hornear'} (${V} vértices)`); return ok ? 0 : 1; }
    const d = preparar(R.obra), G = d.G, zonas = [...R.zonas.filter(z => z.sondas !== false), ...R.sondeos].map(({ caja, exterior }) => ({ caja, exterior })); for (const k of ['pos', 'nor', 'alb', 'mat', 'tras', 'idx', 'salta']) d[k] = pasa(d[k]);
    const h = new Horno(d), E0 = comun(Float32Array, V * G * 3), E = comun(Float32Array, V * G * 3), Rb = comun(Float32Array, V * G * 3), D = comun(Float32Array, V * 4), DR = comun(Float32Array, V * 4), dentro = comun(Uint8Array, V), turno = comun(Int32Array, 1);
    const T = await Promise.all(Array.from({ length: hilos }, () => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { d, turno } }); w.once('message', () => ok(w)); w.once('error', no); }))), todos = o => { Atomics.store(turno, 0, 0); return Promise.all(T.map(w => new Promise((ok, no) => { w.once('message', ok); w.once('error', no); w.postMessage(o); }))); };
    await todos({ que: 'directo', n: V, paso: 256, E: E0, D, muestras: 24 }); E.set(E0);
    for (let r = 0; r < rebotes; r++) { const ultimo = r === rebotes - 1; await todos({ que: 'rebote', n: V, paso: 128, E, R: Rb, DR: ultimo ? DR : null, mal: dentro, rayos: ultimo ? rayos : Math.min(64, rayos) }); h.sanear(Rb, Uint8Array.from(dentro), 4); h.suaviza(Rb, G * 3, ultimo ? 2 : 3, ultimo ? 0.5 : 0.7); for (let i = 0; i < E.length; i++) E[i] = E0[i] + Rb[i]; }
    h.suaviza(DR, 4, 2, 0.5); for (let i = 0; i < D.length; i++) D[i] += DR[i]; const tapados = dentro.reduce((a, b) => a + b, 0); h.sanear(D, Uint8Array.from(dentro), 6, 4); h.sanear(E, dentro, 6);
    let P = null, rejas = null, mala = null; if (zonas.length) { rejas = h.rejillas(zonas, m.ficha.sondas ?? sondas); const n = cuantas(rejas); P = comun(Float32Array, n * G * 18); mala = comun(Uint8Array, n); await todos({ que: 'sondas', n, paso: 32, rejas, E, P, mala, rayos: 128 }); }
    for (const w of T) w.terminate(); const l = empaquetar({ E, D, V, G, P, rejas, mala, huella: R.obra.huella }), t = await aTexto(l); fs.writeFileSync(salida, t); const v = await deTexto(JSON.parse(t)); if (Buffer.compare(Buffer.from(v.grupos[0]), Buffer.from(l.grupos[0])) || (l.sondas && Buffer.compare(Buffer.from(v.sondas), Buffer.from(l.sondas)))) throw new Error('lo guardado no sale igual al leerlo');
    let maxE = 0, sum = 0; for (let i = 0; i < E.length; i++) { if (!Number.isFinite(E[i])) throw new Error('una luz que no es un número'); maxE = Math.max(maxE, E[i]); sum += E[i]; }
    console.log(`✓ ${m.ficha.id}: ${V} vértices, ${d.idx.length / 3} triángulos, ${G} grupo(s), ${d.luces.length} luces, ${rejas ? `${cuantas(rejas)} sondas en ${rejas.length} zona(s)` : 'sin sondas'} · luz media ${(sum / E.length).toFixed(2)}, máxima ${maxE.toFixed(1)} · ${tapados} tapados · ${(t.length / 1024).toFixed(0)} KB · ${((performance.now() - t0) / 1000).toFixed(1)} s`); return 0;
  }
}
