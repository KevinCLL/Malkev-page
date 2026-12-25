// Prepara lo que se pone encima de la nave construida para probar en ella el camarote de esta rama sin construir otra.
//   node capas.mjs <nave construida> <destino> [capa con los cambios que ya lleva la nave]
// nuevo: el camarote, con la terminal · pronto: además, la nave encarga sus texturas, su luz y sus letras nada más saber la calidad
// (una línea en unificada/capa.js) · espera: las recreativas no crean sus juegos hasta que la nave está lista (recreativas-esperan.py)
// cortina: la barra de la pantalla de carga la mueve el compositor y cuenta lo que falta (cortina-de-carga.py)
import fs from 'node:fs'; import path from 'node:path';
const [,, nave, destino, base = nave] = process.argv, modulos = path.resolve(import.meta.dirname, '../../..');
const lee = (...r) => fs.readFileSync(path.join(...r), 'utf8'), pon = (t, ...r) => { const f = path.join(destino, ...r); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); console.log(f, t.length); };
const deLaNave = (...r) => lee(fs.existsSync(path.join(base, ...r)) ? base : nave, ...r);
const cambia = (t, a, b) => { if (t.split(a).length !== 2) throw new Error(`no está una sola vez: ${a.slice(0, 60)}`); return t.replace(a, () => b); };
for (const f of ['camarote.js', 'montaje.js']) pon(lee(modulos, 'camarote', f), 'nuevo/modulos/camarote', f);
// La terminal de la nave lleva cambios de la construcción (salas y destinos): se le ponen a ella los signos dibujados
const T = 'ordenador-abordo/ordenador-abordo.js', mia = lee(modulos, T), desde = mia.indexOf('/* -------------------------------------------- marcos'), hasta = mia.indexOf('/* ---------------------------------------------------------- datos base'), linea = mia.split('\n').find((l) => l.includes('dibujaSigno(tctx'));
let suya = deLaNave('modulos', T); suya = cambia(suya, '/* ---------------------------------------------------------- datos base', mia.slice(desde, hasta) + '/* ---------------------------------------------------------- datos base');
pon(cambia(suya, suya.split('\n').find((l) => l.includes('tctx.fillText(c.ch, x0 + col * charW, y)')), linea), 'nuevo/modulos', T);
const L = '  try { RP?.onChange?.(', pronto = `  import('../modulos/camarote/camarote.js').then(m => m.adelantar?.({ calidad: calidad() }), () => {});\n`;
const capa = deLaNave('unificada/capa.js');   // desde la 1.9.2 ya la lleva
pon(capa.includes('.adelantar?.(') ? capa : cambia(capa, L, pronto + L), 'pronto/unificada/capa.js');
for (const f of ['sala-recreativa.js', 'montaje.js']) pon(deLaNave('modulos/recreativas', f), 'espera/modulos/recreativas', f);
for (const f of ['unificada/hud.js', 'unificada/capa.js', 'modulos/intro/carga.js']) pon(deLaNave(f), 'cortina', f);
