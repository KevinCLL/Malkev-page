// Prepara lo que se pone encima de la nave construida para comparar dos camarotes sin construir otra nave.
//   node capas.mjs <nave construida> <rama con el camarote de antes> <carpeta carga/ del hilo de la carga> <destino>
// ahora: el camarote de antes · nuevo: el de esta rama, con la terminal · pronto-sola y pronto-capas: la nave encarga además las texturas del
// camarote nada más saber la calidad (una línea en unificada/capa.js: sobre la nave tal cual y sobre la que ya lleva carga/trozos)
import fs from 'node:fs'; import path from 'node:path';
const [,, nave, antes, carga, destino] = process.argv, modulos = path.resolve(import.meta.dirname, '../../..');
const lee = (...r) => fs.readFileSync(path.join(...r), 'utf8'), pon = (t, ...r) => { const f = path.join(destino, ...r); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); console.log(f, t.length); };
const cambia = (t, a, b) => { if (t.split(a).length !== 2) throw new Error(`no está una sola vez: ${a.slice(0, 60)}`); return t.replace(a, () => b); };
for (const f of ['camarote.js', 'montaje.js']) { pon(lee(antes, 'modulos/camarote', f), 'ahora/modulos/camarote', f); pon(lee(modulos, 'camarote', f), 'nuevo/modulos/camarote', f); }
// La terminal de la nave lleva cambios de la construcción (salas y destinos): se le ponen a ella los signos dibujados
const T = 'ordenador-abordo/ordenador-abordo.js', mia = lee(modulos, T), desde = mia.indexOf('/* -------------------------------------------- marcos'), hasta = mia.indexOf('/* ---------------------------------------------------------- datos base'), linea = mia.split('\n').find((l) => l.includes('dibujaSigno(tctx'));
let suya = lee(nave, 'modulos', T); suya = cambia(suya, '/* ---------------------------------------------------------- datos base', mia.slice(desde, hasta) + '/* ---------------------------------------------------------- datos base');
pon(cambia(suya, suya.split('\n').find((l) => l.includes('tctx.fillText(c.ch, x0 + col * charW, y)')), linea), 'nuevo/modulos', T);
const L = '  try { RP?.onChange?.(', pronto = `  import('../modulos/camarote/camarote.js').then(m => m.adelantar?.({ calidad: calidad() }), () => {});\n`;
pon(cambia(lee(nave, 'unificada/capa.js'), L, pronto + L), 'pronto-sola/unificada/capa.js'); pon(cambia(lee(carga, 'trozos/unificada/capa.js'), L, pronto + L), 'pronto-capas/unificada/capa.js');
