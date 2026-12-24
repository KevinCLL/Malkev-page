// Cuánto tarda cada cosa en un solo fotograma: coger un favorito, cada sueño y la manta.   node t-tiempos.mjs <carpeta> [calidad]
import { abrir, S } from './sesion.mjs';
const [,, raiz = S + '/camarote', cal = 'alta'] = process.argv; const s = await abrir({ raiz, pagina: 'completa.html?calidad=' + cal, w: 640, h: 360 }); const { p } = s;
const r = await p.evaluate(async () => {
  const sale = [], med = (a) => a.reduce((x, y) => x + y, 0) / a.length, f1 = (v) => v.toFixed(1), fot = (n, dt = 1 / 60) => { const T = []; for (let i = 0; i < n; i++) { const t = performance.now(); C.update(dt, player); T.push(performance.now() - t); } return T; };
  const gl = renderer.getContext(); let subida = 0; const orig = renderer.initTexture; renderer.initTexture = function (t) { const a = performance.now(); orig.call(this, t); gl.finish(); subida = performance.now() - a; };
  // favoritos: mirar un momento, y cogerlo
  for (const q of C.objetivos.filter((x) => x.id.startsWith('fav:'))) {
    const c = q.caja, x = (c[0] + c[1]) / 2, y = (c[2] + c[3]) / 2, z = (c[4] + c[5]) / 2; ver(x, y, z + 0.8, x, y, z, 0); player.eye = y; cam.updateMatrixWorld(); subida = 0;
    const T = fot(16), mira = C.objetivo?.id; const t0 = performance.now(); C.interact(q.id); const t1 = performance.now(); const tex = C._interno.M.enMano.map; let sub = 0; { const a = performance.now(); orig.call(renderer, tex); gl.finish(); sub = performance.now() - a; }
    const T2 = fot(80); C.interact(); fot(90); sale.push(`${q.id.padEnd(24)} mira ${mira === q.id ? 'sí' : mira} · al mirar: peor fotograma ${f1(Math.max(...T))} ms (subir ${f1(subida)}) · al cogerlo ${f1(t1 - t0)} ms + subir ${f1(sub)} · después peor ${f1(Math.max(...T2))} · ${C.modo}`);
  }
  // la manta: sacudida
  player.eye = undefined; ver(0.3, 1.65, 0.5, 0.7, 0.5, -2.6, 0); player.eye = undefined; for (let k = 0; k < 2; k++) { C.interact('manta'); const T = fot(200); sale.push(`manta, sacudida ${k + 1}: primeros ${T.slice(0, 10).map(f1).join(' ')} · media ${med(T.slice(20)).toFixed(2)} ms`); fot(200); }
  // los sueños
  for (const id of ['hexagonos', 'mar', 'biblioteca', 'abismo', 'dados', 'estrellas'].concat((await import('./modulos/camarote/camarote.js')).SUENOS.map((x) => x.id)).filter((x, i, a) => a.indexOf(x) === i)) {
    if (!C.dormir(id)) { sale.push(id + ': no se duerme (' + C.modo + ')'); continue; } if (eventos.filter((e) => e[0] === 'sleep').at(-1)?.[1].phase !== 'start') continue; let n = 0; while (eventos.filter((e) => e[0] === 'sleep').at(-1)?.[1].phase !== 'dream' && n++ < 900) C.update(1 / 60, player);
    const T = fot(300); await new Promise((r) => setTimeout(r, 0)); C.despertar(); n = 0; while (C.modo !== 'tumbado' && n++ < 900) C.update(1 / 60, player); C.levantarse(); n = 0; while (C.modo !== 'libre' && n++ < 900) C.update(1 / 60, player); fot(260);
    sale.push(`sueño ${id.padEnd(14)} primeros ${T.slice(0, 4).map(f1).join(' ')} · media ${med(T.slice(40)).toFixed(2)} · peor ${f1(Math.max(...T.slice(10)))} ms`);
  }
  return sale;
});
console.log(raiz.split('/').pop(), cal); r.forEach((l) => console.log('  ' + l)); console.log('errores', s.errores); await s.cerrar();
