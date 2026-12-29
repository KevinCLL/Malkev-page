// cuida.mjs · Cómo se ajusta la resolución en aparatos de mentira: node pruebas/cuida.mjs
import { crearCuida } from '../motor/cuida.js';
let mal = 0; const di = (ok, que, x) => { if (!ok) mal++; console.log(ok ? 'bien' : 'MAL ', que, x); };
/** coste(escala) en milisegundos por imagen; hz: lo que refresca la pantalla; tope: lo que deja el sistema. */
function juega({ coste, hz = 60, seg = 60, baches = 0 }) {
  let t = 0, lento = null, r = 1; const azar = () => (r = (r * 16807) % 2147483647) / 2147483647, c = crearCuida({ alLento: () => { lento = +t.toFixed(1); } }), pasos = []; let ult = 0;
  while (t < seg) { const ms = Math.max(1000 / hz, coste(c.escala)) * (0.97 + 0.06 * azar()) + (baches && azar() < baches ? 260 : 0); t += ms / 1000; if (c.paso(ms / 1000)) { pasos.push([+t.toFixed(1), +c.escala.toFixed(2)]); ult = t; } } return { escala: +c.escala.toFixed(2), fps: Math.round(1000 / Math.max(1000 / hz, coste(c.escala))), pasos, lento, ult: +ult.toFixed(1) };
}
let x = juega({ coste: () => 9 }); di(x.escala === 1 && !x.pasos.length, 'uno que llega: ni se toca', JSON.stringify(x));
x = juega({ coste: () => 9, baches: 0.01 }); di(x.escala === 1, 'con algún parón suelto, tampoco', JSON.stringify(x));
x = juega({ coste: e => 2 + 48 * e * e }); di(x.fps >= 47 && x.pasos[0][0] < 1.6 && x.pasos.filter(p => p[0] < 8).at(-1)[1] < 0.66, 'uno a veinte por segundo: arreglado en pocos segundos', JSON.stringify(x));
x = juega({ coste: e => 1000 / 30 }); di(x.escala === 1 && x.lento === null && x.ult < 8, 'móvil que ahorra batería, a treinta fijos: se queda con la imagen buena y no dice nada', JSON.stringify(x));
x = juega({ coste: e => 24 + 2 * e * e }); di(x.escala > 0.9 && x.lento, 'justo de procesador: no se emborrona por nada, y lo dice', JSON.stringify(x));
x = juega({ coste: e => 15 + 60 * e * e }); di(x.escala < 0.7 && x.lento, 'muy lento: baja lo que puede y lo dice', JSON.stringify(x));
x = juega({ coste: e => 1300 * e * e, seg: 120 }); di(x.pasos[0]?.[0] < 7 && x.lento < 60, 'sin tarjeta: baja ya, y lo dice', JSON.stringify(x));
x = juega({ coste: e => 2 + 17.5 * e * e, seg: 600 }); di(x.pasos.length < 14, 'uno que va al límite: no sube y baja sin parar', JSON.stringify(x));
x = juega({ coste: e => 2 + 19.6 * e * e, seg: 900 }); di(x.pasos.length < 14, 'otro al límite, un poco peor', JSON.stringify(x));
x = juega({ coste: e => 1 + 11 * e * e, hz: 144, seg: 60 }); di(x.escala === 1, 'pantalla de 144', JSON.stringify(x));
console.log(mal ? `${mal} mal` : 'todo bien'); process.exit(mal ? 1 : 0);
