// Píxeles rotos: los que en Windows, en un Mac o en un móvil dan NaN y el resplandor convierte en un cuadrado negro.
//
//   node dev/rotos.cjs planetas [ini] [fin]      las 88 variantes (por tandas: 0 22, 22 44…)
//   node dev/rotos.cjs civ [ini] [fin]           104 civilizaciones: 13 niveles y estados × 4 tipos de planeta × 2 semillas
//
//   COMO=mac      imita a Mac y móviles, donde ninguna base negativa se salva (por defecto, COMO=win)
//   VISTAS=40     distancias por planeta, con el planeta en el centro justo de la imagen
//   PLANETAS=, CIV=   otro fichero de la carpeta del módulo, para comparar con una versión anterior
//
// Pinta cada vista dos veces, con las cuentas normales y con las de herramientas/estricto (carpeta compartida), y compara. Que
// el fallo salga depende de la suerte del redondeo, así que aquí cae siempre del peor lado: normalize() da una pizca más de 1.
// «cambia» es un píxel que se mueve sin llegar a romperse; en los bordes es normal, un negro donde había color no.
const fs = require('fs'), path = require('path');
const { abrir } = require('./navegador.cjs');
const ESTRICTO = process.env.ESTRICTO || '/mnt/project-files/herramientas/estricto/estricto.js';

function estricto(como) {
  let s = fs.readFileSync(ESTRICTO, 'utf8');
  const cambia = (a, b, n) => { if (s.split(a).length !== n + 1) throw new Error('estricto.js ha cambiado: ' + a.slice(0, 60)); s = s.split(a).join(b); };
  cambia('?normalize(v):vec', '?normalize(v)*1.0000004:vec', 3);
  if (como === 'mac') cambia('if(a<0.){ highp float e=floor(b+.5); if(abs(b-e)<1e-5&&b>=-5.&&b<=8.){ highp float r=pow(-a,b); return mod(e,2.)==0.?r:-r; } return _xN(); }', 'if(a<0.) return _xN();', 1);
  return s;
}

(async () => {
  const [que = 'planetas', ini = 0, fin = 999] = process.argv.slice(2), como = process.env.COMO || 'win';
  const n = await abrir('/planetas-procedurales/dev/rotos.html', { antes: estricto(como) });
  const total = await n.page.evaluate(([p, c]) => window.prepara(p, c), [process.env.PLANETAS || 'planetas.js', process.env.CIV || 'civilizaciones.js']);
  const control = await n.page.evaluate(() => window.control());
  console.log(`control: una esfera con el fallo conocido lo da en ${control} de 150 vistas`);
  if (!control) throw new Error('el control no falla: así no se ve nada');
  const suma = {}; let vistas = 0, malos = 0, casos = 0;
  for (let i = +ini; i < Math.min(+fin, total[que]); i++) {
    const r = await n.page.evaluate(([q, i, v]) => window.caso(q, i, v), [que, i, +(process.env.VISTAS || 40)]);
    casos++; vistas += r.vistas; const l = Object.entries(r.rotos);
    if (l.length) { malos++; console.log(r.nombre, l.map(([k, v]) => `${k} ×${v}`).join(' · ')); for (const [k, v] of l) suma[k] = (suma[k] || 0) + v; }
  }
  console.log(`${que} como ${como}: ${casos} casos, ${vistas} vistas, ${malos} con algo`, suma, await n.page.evaluate(() => `${window.__estricto.fallidos.length} sombreadores sin imitar`));
  const avisos = [...new Set(n.consola)].filter((t) => !/GL Driver|KHR_parallel/.test(t)); if (avisos.length) console.log('CONSOLA', avisos.slice(0, 4).join('\n').slice(0, 2000));
  await n.cerrar();
})().catch((e) => { console.error(e); process.exit(1); });
