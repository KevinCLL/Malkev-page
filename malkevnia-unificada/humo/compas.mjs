// ¿Dibuja la nave al paso que toca en cada pantalla? Pantallas de mentira, con la hora redondeada a décimas como la da Chrome, el aviso de cada paso
// que llega un poco antes o un poco después, y fotogramas que tardan.
//   node humo/compas.mjs
import { acompasar } from '../unificada/compas.js';

/** Pantallas `[[hz, segundos], …]`, una detrás de otra. `tarda(i)`: lo que le cuesta a la página el fotograma i, en ms. `tiembla`: cuánto baila la hora, en ms. `decimas`: a cuántas décimas se redondea. */
function pantalla(tramos, tarda, { tope = true, tiembla = .1, decimas = 1 } = {}) {
  if (typeof tramos === 'number') tramos = [[tramos, 12]];
  let numero = 0, ahora = 0, pedidos = new Map(), i = 0; const pedir = f => { pedidos.set(++numero, f); return numero; }, r = acompasar(pedir, n => pedidos.delete(n), tope), salen = [];
  let hechos; const dibujar = t => { hechos.push(t); ahora += tarda(i++); r.pedir(dibujar); }; r.pedir(dibujar);
  for (const [hz, s] of tramos) {
    const P = 1000 / hz, ini = ahora, l = []; hechos = [];
    while (ahora < ini + s * 1000) {
      const k = Math.floor((ahora - ini) / P + 1e-6) + 1, t = Math.round((ini + k * P + (Math.random() - .5) * 2 * tiembla) * 10 / decimas) * decimas / 10; ahora = ini + k * P;
      const n = hechos.length, tanda = pedidos; pedidos = new Map(); for (const f of tanda.values()) f(t);
      if (hechos.length > n) l.push(k);
    }
    const m = l.filter(k => k * P > 1500), pasos = m.slice(1).map((k, j) => k - m[j]), por = {}; for (const p of pasos) por[p] = (por[p] || 0) + 1;   // cuántos pasos dura cada fotograma, ya en marcha
    salen.push({ rapida: r.rapida, hz: r.hz, fps: Math.round(pasos.length / ((m.at(-1) - m[0]) * P) * 1000), igual: Math.round(Math.max(...Object.values(por)) / pasos.length * 1000) / 10 });
  }
  return salen;
}
let mal = 0; const dice = (ok, t) => { if (!ok) mal++; console.log(ok ? ' ok ' : 'FALLO', t); };
const ligero = () => 1.5, al_azar = (a, b) => () => a + Math.random() * (b - a);
const TOCA = [[60, 60], [75, 75], [120, 120], [144, 144], [165, 165], [180, 180], [200, 200], [240, 120], [280, 140], [300, 150], [360, 120], [480, 120], [500, 125], [540, 135]];
for (const tiembla of [.1, .4, .8]) for (const [hz, fps] of TOCA) {
  const [p] = pantalla(hz, ligero, { tiembla }), va = hz >= 240;
  if (tiembla > .4 && hz > 360) continue;      // ahí la hora baila casi medio paso: no hay quien lo mida
  const mide = !va && tiembla > .1;             // si la hora baila, una lenta puede parecer rápida una vez: la mide, ve que no y no vuelve a probar. Son 40 fotogramas menos en los 10 s
  dice(Math.abs(p.fps - fps) <= (tiembla > .4 || mide ? 5 : va ? 1 : 2) && p.igual >= (tiembla > .4 ? 90 : mide ? 96 : 99) && (mide || p.rapida === va) && (!va || tiembla > .4 || p.hz === hz), `${hz} Hz ±${tiembla} ms, fotogramas de 1,5 ms: ${p.fps} por segundo, ${p.igual} % al mismo paso${p.hz ? `, dice ${p.hz} Hz` : ''}`);
}
// Firefox: la hora, en milisegundos enteros
for (const [hz, fps] of TOCA.filter(q => q[0] <= 360)) { const [p] = pantalla(hz, ligero, { decimas: 10 }); dice(Math.abs(p.fps - fps) <= 5 && p.igual >= 97 && p.rapida === hz >= 240, `${hz} Hz con la hora en ms enteros: ${p.fps} por segundo, ${p.igual} % al mismo paso${p.hz ? `, dice ${p.hz} Hz` : ''}`); }
// lo que pasa en un ordenador de verdad: fotogramas de entre 2 y 7 ms
for (const [hz, tiembla] of [[360, .1], [360, .5], [240, .5]]) {
  const [con] = pantalla(hz, al_azar(2, 7), { tiembla }), [sin] = pantalla(hz, al_azar(2, 7), { tope: false, tiembla });
  dice(con.igual >= 98 && con.fps >= 118, `${hz} Hz ±${tiembla} ms, fotogramas de 2 a 7 ms: ${con.fps} por segundo, ${con.igual} % al mismo paso. Sin tope, ${sin.fps} y ${sin.igual} %`);
}
{
  const [p] = pantalla(360, al_azar(9, 14), { tiembla: .3 }), [s] = pantalla(360, al_azar(9, 14), { tope: false, tiembla: .3 }); dice(!p.rapida && Math.abs(p.fps - s.fps) < 3, `360 Hz y la tarjeta sin dar abasto: ${p.fps} por segundo, los mismos que sin tope (${s.fps})`);
  const [q] = pantalla(360, i => (i % 1600 < 800 ? 1.5 : 12), { tiembla: .3 }), [z] = pantalla(360, i => (i % 1600 < 800 ? 1.5 : 12), { tope: false, tiembla: .3 }); dice(q.fps > 70, `360 Hz, a ratos ligera y a ratos pesada: ${q.fps} por segundo de media (sin tope, ${z.fps})`);
}
{
  // la ventana, de una pantalla a otra
  const l = pantalla([[360, 6], [60, 6], [360, 6], [240, 6], [144, 6], [360, 6], [60, 6], [200, 6], [240, 6]], al_azar(1, 3), { tiembla: .3 }), toca = [120, 60, 120, 120, 144, 120, 60, 200, 120];
  dice(l.every((p, i) => Math.abs(p.fps - toca[i]) <= 2 && p.igual >= 97), `de una pantalla a otra, a 360, 60, 360, 240, 144, 360, 60, 200 y 240 Hz: ${l.map(p => `${p.fps} (${p.igual} %)`).join(', ')}`);
}

// lo que se pide y se cancela, igual que en el navegador, también con la pantalla rápida
{
  let pedidos = new Map(), numero = 0, t = 0; const r = acompasar(f => { pedidos.set(++numero, f); return numero; }, n => pedidos.delete(n), true);
  const paso = (hz = 360) => { t += 1000 / hz; const x = pedidos; pedidos = new Map(); for (const f of x.values()) f(t); };
  const gira = () => r.pedir(gira); gira(); for (let i = 0; i < 200; i++) paso(); dice(r.rapida && r.hz === 360, `la reconoce a los 200 pasos: ${r.hz} Hz`);
  const l = []; let b; r.pedir(() => { l.push('a'); r.cancelar(b); r.pedir(() => l.push('d')); }); b = r.pedir(() => l.push('b')); r.pedir(() => l.push('c')); const e = r.pedir(() => l.push('e')); r.cancelar(e);
  for (let i = 0; i < 3; i++) paso(); dice(l.join('') === 'ac', `en un mismo fotograma, en orden y sin los cancelados: ${l.join('')}`);
  for (let i = 0; i < 3; i++) paso(); dice(l.join('') === 'acd', `lo pedido dentro sale en el siguiente: ${l.join('')}`);
  const errores = []; globalThis.reportError = x => errores.push(x.message); r.pedir(() => { throw new Error('uno'); }); r.pedir(() => l.push('f')); for (let i = 0; i < 3; i++) paso();
  dice(errores.join() === 'uno' && l.at(-1) === 'f', 'si uno falla, los demás salen y el error se ve');
  // un módulo que cancela lo que ya se atendió no puede llevarse por delante lo que espera: el navegador solo mira los 32 bits de abajo, así que
  // un número nuestro ya gastado puede ser, para él, el del paso que viene, y entonces no volvería a dibujarse nada
  { let p2 = new Map(), k = 0, h = 0, vueltas = 0, mias = []; const q = acompasar(f => { p2.set(++k, f); return k; }, n => p2.delete(n | 0), true);
    const gira2 = i => () => { if (!i) vueltas++; mias[i] = q.pedir(gira2(i)); }, viejos = []; for (let i = 0; i < 5; i++) gira2(i)();   // cinco módulos dibujando a la vez
    for (let i = 0; i < 3600; i++) { h += 1000 / 360; viejos.push(...mias); if (viejos.length > 600) viejos.splice(0, 5); const x = p2; p2 = new Map(); for (const f of x.values()) f(h); for (const v of viejos) if (!mias.includes(v)) q.cancelar(v); }
    dice(q.rapida && vueltas > 1200, `cancelando lo ya atendido, sigue dibujando: ${vueltas} fotogramas en 3600 pasos`); }
  // y al dejar de hacer falta, nada se queda en la cola
  let n = 0; const cuenta = () => { n++; r.pedir(cuenta); }; r.pedir(cuenta); for (let i = 0; i < 400; i++) paso(60); dice(!r.rapida && n === 400, `en una de 60 Hz vuelve a dejarla en paz, sin perder ninguno: ${n} de 400`);
}
console.log(mal ? `RESULTADO: ${mal} mal` : 'RESULTADO: todo bien'); process.exit(mal ? 1 : 0);
