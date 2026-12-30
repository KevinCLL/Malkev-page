// cuida.mjs · Cómo se ajusta la resolución en aparatos de mentira: node pruebas/cuida.mjs
import { crearCuida } from '../motor/cuida.js';
let mal = 0; const di = (ok, que, x) => { if (!ok) mal++; console.log(ok ? 'bien' : 'MAL ', que, x); };
/** coste(escala, segundo): lo que tarda en hacerse una imagen, en milisegundos; hz: lo que refresca la pantalla. Una imagen sale siempre en un refresco: a sesenta, una de 19 ms es una mezcla de 16,7 y 33,3, y eso son los saltos que se notan. otro: el segundo en que se pasa a otro sitio. */
function juega({ coste, hz = 60, seg = 60, baches = 0, otro = 0 }) {
  let t = 0, listo = 0, lento = null, r = 1, ult = 0; const azar = () => (r = (r * 16807) % 2147483647) / 2147483647, P = 1000 / hz, c = crearCuida({ alLento: () => { lento = +t.toFixed(1); } }), pasos = [], fin = [];
  while (t < seg) {
    if (otro && t > otro) { otro = 0; c.nuevo(); } const de = t * 1000; listo = Math.max(listo, de - P) + coste(c.escala, t) * (0.97 + 0.06 * azar()) + (baches && azar() < baches ? 260 : 0); const ms = Math.max(1, Math.ceil((listo - de) / P - 1e-6)) * P;
    t += ms / 1000; if (t > seg * 0.6) fin.push(ms); if (c.paso(ms / 1000)) { pasos.push([+t.toFixed(1), +c.escala.toFixed(2)]); ult = t; }
  }
  return { escala: +c.escala.toFixed(2), fps: +(1000 * fin.length / fin.reduce((a, b) => a + b, 0)).toFixed(1), saltos: Math.round(100 * fin.filter(x => x > P * 1.5).length / fin.length), pasos, lento, ult: +ult.toFixed(1) };
}
let x = juega({ coste: () => 9 }); di(x.escala === 1 && !x.pasos.length, 'uno que llega: ni se toca', JSON.stringify(x));
x = juega({ coste: () => 9, baches: 0.01 }); di(x.escala === 1, 'con algún parón suelto, tampoco', JSON.stringify(x));
x = juega({ coste: e => 2 + 48 * e * e }); di(x.fps >= 47 && x.pasos[0][0] < 2.8 && x.pasos.filter(p => p[0] < 8).at(-1)[1] < 0.66, 'uno a veinte por segundo: arreglado en pocos segundos', JSON.stringify(x));
x = juega({ coste: e => 1000 / 30 }); di(x.escala === 1 && x.lento === null && x.ult < 8, 'móvil que ahorra batería, a treinta fijos: se queda con la imagen buena y no dice nada', JSON.stringify(x));
x = juega({ coste: e => 24 + 2 * e * e }); di(x.escala > 0.9 && x.lento, 'justo de procesador: no se emborrona por nada, y lo dice', JSON.stringify(x));
x = juega({ coste: e => 15 + 60 * e * e }); di(x.escala < 0.7 && x.lento, 'muy lento: baja lo que puede y lo dice', JSON.stringify(x));
x = juega({ coste: e => 1300 * e * e, seg: 120 }); di(x.pasos[0]?.[0] < 7 && x.lento < 60, 'sin tarjeta: baja ya, y lo dice', JSON.stringify(x));
x = juega({ coste: e => 2 + 17.5 * e * e, seg: 600 }); di(x.pasos.length < 14, 'uno que va al límite: no sube y baja sin parar', JSON.stringify(x));
x = juega({ coste: e => 2 + 19.6 * e * e, seg: 900 }); di(x.pasos.length < 14, 'otro al límite, un poco peor', JSON.stringify(x));
x = juega({ coste: e => 1 + 11 * e * e, hz: 144, seg: 60 }); di(x.escala === 1, 'pantalla de 144', JSON.stringify(x));
// del que casi llega al que va a menos de treinta: a sesenta y sin saltos, y sin andar cambiando la imagen a cada rato
for (const c of [18, 20, 24, 30, 33]) { x = juega({ coste: e => c * (0.3 + 0.7 * e * e), seg: 180 }); di(x.fps >= 56 && x.saltos <= 7 && x.pasos.length <= 11, `${c} ms a tamaño completo`, JSON.stringify(x)); }
x = juega({ coste: (e, t) => 20 * (0.3 + 0.7 * e * e) * (1 + 0.25 * Math.sin(t / 4)), seg: 180 }); di(x.fps >= 57 && x.pasos.length <= 14, 'igual, mirando a sitios que cuestan más y menos', JSON.stringify(x));
x = juega({ coste: e => 22 * (0.3 + 0.7 * e * e), hz: 50, seg: 180 }); di(x.fps >= 49 && x.escala > 0.8, 'pantalla de 50', JSON.stringify(x));
// un rato malo que no es del aparato: la tarjeta anda subiendo cosas, o el equipo está con otra faena
x = juega({ coste: (e, t) => t < 1 ? 170 : 9 }); di(x.escala === 1 && !x.pasos.length, 'un segundo malo al abrir un sitio: ni se toca', JSON.stringify(x));
x = juega({ coste: (e, t) => t < 2.6 ? 170 : 9 }); di(x.escala === 1 && x.ult < 6 && x.lento === null, 'casi tres segundos malos al abrir: baja y vuelve enseguida', JSON.stringify(x));
x = juega({ coste: (e, t) => t > 20 && t < 21.6 ? 120 : 9 }); di(x.escala === 1 && x.ult < 26, 'segundo y medio malo a mitad: igual', JSON.stringify(x));
// los tirones de verdad, como los de un Mac: el resto de las imágenes va bien, y con menos píxeles seguirían ahí
const tiron = (t, a, z, cada, ms) => t > a && t < z && ((t - a) * 1000 | 0) % cada < 17 ? ms : 0;
x = juega({ coste: (e, t) => 9 + tiron(t, 20, 21, 150, 60) }); di(x.escala === 1 && !x.pasos.length, 'seis tirones en un segundo: ni se toca', JSON.stringify(x));
x = juega({ coste: (e, t) => 9 + tiron(t % 9, 3, 3.9, 200, 330), seg: 120 }); di(x.escala === 1 && !x.pasos.length, 'al llegar a cada vista, cuatro tirones de los largos: ni se toca', JSON.stringify(x));
x = juega({ coste: (e, t) => 9 + tiron(t, 20, 22.4, 80, 50) }); di(x.escala === 1 && !x.pasos.length, 'dos segundos y medio a tirones seguidos: tampoco', JSON.stringify(x));
// un equipo ocupado con otra cosa, que se lleva la tarjeta de cuando en cuando: unas veces más y otras menos
const robo = seg => { let r = 7; const azar = () => (r = (r * 16807) % 2147483647) / 2147483647, L = []; for (let t = 0; t < seg; t += -Math.log(azar()) / (Math.sin(t / 7) > 0 ? 3 : 0.4)) L.push([t, 40 + 70 * azar()]); let i = 0; return t => { let s = 0; while (i < L.length && L[i][0] <= t) s += L[i++][1]; return s; }; };
let q = robo(180); x = juega({ coste: (e, t) => 9 + q(t), seg: 180 }); di(x.escala === 1 && x.pasos.length <= 2, 'un equipo ocupado, a tirones a ratos: la imagen, entera', JSON.stringify(x));
q = robo(180); x = juega({ coste: (e, t) => 24 * (0.3 + 0.7 * e * e) + q(t), seg: 180 }); di(x.pasos.length <= 12 && x.escala > 0.65 && x.escala < 0.9, 'igual, y además le cuesta: baja lo suyo y no anda cambiando', JSON.stringify(x));
const solo = juega({ coste: e => 2 + 34 * e * e }).escala; x = juega({ coste: (e, t) => 2 + 34 * e * e + (t < 2.6 ? 130 : 0) }); di(Math.abs(x.escala - solo) < 0.12 && x.fps >= 47, 'lento de verdad, y además con un mal arranque: acaba donde debe', JSON.stringify(x));
x = juega({ coste: (e, t) => t % 20 < 14 ? 15 + 60 * e * e : 12, seg: 300 }); di(x.pasos.filter(p => p[1] < 0.6).length < 6, 'muy lento, y a ratos mira al cielo: no se pone a subir y bajar', JSON.stringify(x));
x = juega({ coste: (e, t) => t < 40 ? 2 + 34 * e * e : 9, otro: 40, seg: 75 }); di(x.escala === 1, 'de un sitio pesado a uno ligero: la imagen buena, en medio minuto', JSON.stringify(x));
console.log(mal ? `${mal} mal` : 'todo bien'); process.exit(mal ? 1 : 0);
