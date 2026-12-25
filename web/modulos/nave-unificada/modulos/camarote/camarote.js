//# allFunctionsCalledOnLoad
// camarote.js · Camarote del capitán de La Malkevnia
// Módulo ES autocontenido para Three.js (probado con three@0.160.0 por import map: 'three' y 'three/addons/').
//
//   import { init } from './camarote.js';
//   const camarote = init(scene, { origin: { x: 48, z: 5.25 }, width: 9, depth: 7.5 }, { camera, renderer, shell: false });
//   // en el bucle:  camarote.update(dt, player);
//   // tecla E:      camarote.interact();        // usa lo que hay bajo la mira
//   // al salir:     camarote.dispose();
//
// Espacio local de la sala: centro del suelo en el origen, puerta en la pared +Z y ojo de buey en la pared −Z
// (la misma orientación que sala-cine). No es personalizable: es el sitio donde duerme el capitán.
// Ver README.md para la API completa.
import * as THREE from 'three';

export const VERSION = '1.0.0';
export const SALA = { id: 'camarote', nombre: 'Camarote del capitán', sub: 'Donde duerme el capitán', color: 0xe0a8ff };

const TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0);
const FONT_D = 'Orbitron, "Exo 2", system-ui, sans-serif';
const FONT_B = '"Exo 2", system-ui, sans-serif';
const FONT_M = '"JetBrains Mono", ui-monospace, monospace';
const LETRA_H = 'Caveat del camarote', FONT_H = `"${LETRA_H}", "Exo 2", sans-serif`;

/* ------------------------------------------------------------------------------------------------
   Datos reales de la colección de Malkev (lo que se ha traído al camarote)
   - Libros y manga: modulos/libreria-3d/libreria-datos.js (Goodreads + AniList).
   - Juegos y rol: poc-malkevnia/kallax-inventario.md (los dos con pósit «★» y el libro del clan Malkavian).
   - Pelis y series: datos/importacion-ejemplo/fichas.json (sus notas de 10).
   ------------------------------------------------------------------------------------------------ */
export const FAVORITOS = [
  { id: 'invariantes', tipo: 'libro', titulo: 'Invariantes', autor: 'Dr. Kevin Caracuel Llabrés', estado: 'Lo escribió el capitán', color: '#17121f', paginas: 219 },
  { id: 'ultima-respuesta', tipo: 'libro', titulo: 'La última respuesta', autor: 'Isaac Asimov', anio: 1980, nota: 10, estado: 'Leído', color: '#1d1626' },
  { id: 'ultima-humanidad', tipo: 'libro', titulo: 'La última y la primera humanidad', autor: 'Olaf Stapledon', anio: 1930, nota: 8, estado: 'Leído', color: '#b76fb1' },
  { id: 'monster', tipo: 'manga', titulo: 'Monster', original: 'MONSTER', autor: 'Naoki Urasawa', anio: 1994, capitulos: 162, estado: 'Leído entero', color: '#465e96', tomos: 3 },
  { id: '20th-century-boys', tipo: 'manga', titulo: '20th Century Boys', original: '20世紀少年', autor: 'Naoki Urasawa', anio: 1999, capitulos: 249, estado: 'Leído entero', color: '#592635', tomos: 3 },
  { id: 'dragon-ball', tipo: 'manga', titulo: 'Dragon Ball', original: 'ドラゴンボール', autor: 'Akira Toriyama', anio: 1984, capitulos: 520, estado: 'Leído entero', color: '#a38a57', tomos: 2 },
  { id: 'cryptid', tipo: 'juego', titulo: 'Cryptid', posit: '★', pegatina: '4', donde: 'Kallax 2 · fila 2, columnas 1 y 2', color: '#2f6b60' },
  { id: 'windward', tipo: 'juego', titulo: 'Windward', posit: '★', donde: 'Kallax 2 · fila 3, columna 1', color: '#38598c' },
  { id: 'clan-malkavian', tipo: 'rol', titulo: 'El Libro del Clan Malkavian', serie: 'Vampiro: La Mascarada', donde: 'Kallax 1 · fila 5, columna 2', color: '#3d2350' },
  { id: 'ghost-in-the-shell', tipo: 'pelicula', titulo: 'Ghost in the Shell', autor: 'Mamoru Oshii', anio: 1995, nota: 10, color: '#21656f' },
  { id: 'blade-runner', tipo: 'pelicula', titulo: 'Blade Runner', autor: 'Ridley Scott', anio: 1982, nota: 10, color: '#b4553a' },
  { id: 'primer', tipo: 'pelicula', titulo: 'Primer', autor: 'Shane Carruth', anio: 2004, nota: 10, color: '#7f8452' },
  { id: 'evangelion', tipo: 'serie', titulo: 'Neon Genesis Evangelion', autor: 'Hideaki Anno', anio: 1995, nota: 10, color: '#56358a' },
  { id: 'flcl', tipo: 'serie', titulo: 'FLCL', autor: 'Kazuya Tsurumaki', anio: 2000, nota: 10, color: '#d0603c' },
];

// Pósits reales de las cajas de la Kallax: la lista de tareas que el capitán tiene clavada sobre el escritorio.
export const POSITS = [
  { juego: 'Scythe', texto: 'arreglar inserto · mejoras 3D', color: '#ffe27a' },
  { juego: 'Spirit Island', texto: '2 expansiones · arreglar traducciones', color: '#ffb3d1' },
  { juego: 'Ark Nova', texto: 'inserto · expansión y mapas · ¿3D?', color: '#b9e6ff' },
  { juego: 'Gloomhaven', texto: 'traducción · insertos 3D', color: '#c9f2b8' },
  { juego: 'Twilight Imperium', texto: 'expansión · mejoras 3D', color: '#ffe27a' },
  { juego: 'Vampiro: Chapters', texto: 'fundas · monedas · falta el KS final', color: '#e2c8ff' },
  { juego: 'Dune: Imperium', texto: 'inserto · mezclar cartas', color: '#ffcf9e' },
];

// Sueños posibles (se elige uno al azar, distinto del anterior). `tema` decide el dibujo.
export const SUENOS = [
  { id: 'thalassa', tema: 'mar', lineas: ['Sueñas con el mar de Thalassa.', 'Las olas llegan despacio, sin prisa por llegar a ninguna parte.', 'La nave te espera en órbita, vigilando.'] },
  { id: 'cryptid', tema: 'hex', lineas: ['Un mapa de hexágonos se extiende hasta el horizonte.', 'En alguna casilla se esconde la criatura.', 'Todas las pistas dicen la verdad. Casi todas.'] },
  { id: 'babel', tema: 'biblioteca', lineas: ['Galerías hexagonales, una tras otra, sin final.', 'En algún anaquel está el libro que lo explica todo.', 'Lo tienes en la punta de los dedos.'] },
  { id: 'abismo', tema: 'abismo', lineas: ['Caes despacio hacia El Abismo.', 'La luz se curva a tu alrededor y no da miedo.', 'Al otro lado se oye el zumbido de los motores.'] },
  { id: 'dados', tema: 'dados', lineas: ['Una mesa de rol flota en el vacío.', 'El dado gira y gira, y nunca termina de caer.', 'Alguien susurra: «Malkavian, te toca».'] },
  { id: 'estrellas', tema: 'estrellas', lineas: ['Las estrellas pasan como farolas en una carretera de noche.', 'La Malkevnia sigue su rumbo mientras duermes.', 'Todo está en calma.'] },
];

// Plano por defecto para el cuadro del plano (el de la nave de 67,5 m). En la nave se usa el layout real.
const PLANO_DEFECTO = {
  ship: { width: 67.5, depth: 24 },
  rooms: [
    { id: 'maquinas', name: 'Sala de máquinas', x: 1.5, z: 1.5, width: 9, depth: 21 },
    { id: 'pasillo', name: 'Pasillo central', x: 10.5, z: 10.5, width: 43.5, depth: 3 },
    { id: 'recreativa', name: 'Sala recreativa', x: 12, z: 1.5, width: 9, depth: 7.5 },
    { id: 'proyeccion', name: 'Sala de proyección', x: 22.5, z: 1.5, width: 9, depth: 7.5 },
    { id: 'bitacora', name: 'Bitácora', x: 33, z: 1.5, width: 9, depth: 7.5 },
    { id: 'camarote', name: 'Camarote del capitán', x: 43.5, z: 1.5, width: 9, depth: 7.5 },
    { id: 'juegos', name: 'Sala de juegos', x: 12, z: 15, width: 9, depth: 7.5 },
    { id: 'biblioteca', name: 'Biblioteca', x: 22.5, z: 15, width: 9, depth: 7.5 },
    { id: 'ordenador', name: 'Ordenador de a bordo', x: 33, z: 15, width: 9, depth: 7.5 },
    { id: 'esclusa', name: 'Esclusa', x: 43.5, z: 15, width: 9, depth: 7.5 },
    { id: 'puente', name: 'Puente de mando', x: 54, z: 1.5, width: 12, depth: 21 },
  ],
};
// La ruta del universo (universo-3d): el cuadro de la carta de navegación.
const RUTA = [['Thalassa', '#5fb8ff'], ['Verdalia', '#72d17a'], ['Brasa Menor', '#ff8a5c'], ['Gélida', '#bfe8ff'], ['Opalia', '#e6b8ff'], ['Izaro', '#ffd27a'], ['El Abismo', '#a98cff']];

const TIPO = {
  libro: { nombre: 'Libro', sala: 'Biblioteca', salaId: 'biblioteca', evento: 'libro' },
  manga: { nombre: 'Manga', sala: 'Biblioteca', salaId: 'biblioteca', evento: 'manga' },
  juego: { nombre: 'Juego de mesa', sala: 'Sala de juegos', salaId: 'juegos', evento: 'juego' },
  rol: { nombre: 'Juego de rol', sala: 'Sala de juegos', salaId: 'juegos', evento: 'juego' },
  pelicula: { nombre: 'Película', sala: 'Sala de proyección', salaId: 'proyeccion', evento: 'pelicula' },
  serie: { nombre: 'Serie', sala: 'Sala de proyección', salaId: 'proyeccion', evento: 'serie' },
  recuerdo: { nombre: 'Recuerdo', sala: 'Camarote', salaId: 'camarote', evento: null },
};

/* ------------------------------------------------------------------------------------------------
   Utilidades
   ------------------------------------------------------------------------------------------------ */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const easeIO = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hashStr = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// Lienzo que pinta el procesador: el de las texturas, los papeles y las portadas. Sin avisar, el navegador lo pinta y lo guarda en la tarjeta gráfica:
// leerlo obliga a esperar a todo lo que ella tenga en cola (al arrancar la nave, los sombreadores de todas las salas), y pintarlo cuesta el triple.
const lienzoLeido = (w, h) => { const c = lienzo(w, h); c.getContext('2d', { willReadFrequently: true }); return c; };
const hexNum = (h) => typeof h === 'number' ? h : parseInt(String(h).replace('#', ''), 16);
const rgba = (h, a) => { const n = hexNum(h); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
const mixHex = (a, b, t) => {
  const x = hexNum(a), y = hexNum(b), ch = (s) => Math.round(lerp((x >> s) & 255, (y >> s) & 255, t));
  return '#' + ((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0');
};
const luz = (h, t) => t >= 0 ? mixHex(h, '#ffffff', t) : mixHex(h, '#000000', -t);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const textura = (c, o) => vestirTextura(new THREE.CanvasTexture(c), o);
function vestirTextura(t, { srgb = true, rep = null, aniso = 8 } = {}) {
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  t.anisotropy = aniso;
  return t;
}
// Píxeles de un lienzo, de abajo arriba: así suben tal cual a la tarjeta, sin que la página les dé la vuelta.
function pixeles(c) {
  const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data, f = w * 4, data = new Uint8Array(d.length);
  for (let y = 0; y < h; y++) data.set(d.subarray(y * f, (y + 1) * f), (h - 1 - y) * f);
  return { width: w, height: h, data };
}
// Mapa de normales a partir de un lienzo de alturas (gris) o de { width, height, alturas }, con bordes cíclicos para que se pueda repetir.
// Sale en píxeles, de abajo arriba, como los de `pixeles`.
function normalDesdeAltura(src, fuerza = 2.5) {
  const w = src.width, h = src.height; let H = src.alturas;
  if (!H) { const s = src.getContext('2d').getImageData(0, 0, w, h).data; H = new Uint8Array(w * h); for (let i = 0; i < H.length; i++) H[i] = s[i * 4]; }
  const o = new Uint8ClampedArray(w * h * 4), k = fuerza / 255;
  for (let y = 0; y < h; y++) {
    let i = (h - 1 - y) * w * 4; const f = y * w, arriba = (y ? y - 1 : h - 1) * w, abajo = (y < h - 1 ? y + 1 : 0) * w;
    for (let x = 0; x < w; x++, i += 4) {
      const dx = (H[f + (x < w - 1 ? x + 1 : 0)] - H[f + (x ? x - 1 : w - 1)]) * k, dy = (H[abajo + x] - H[arriba + x]) * k, nz = 127.5 / Math.sqrt(dx * dx + dy * dy + 1);
      o[i] = 127.5 - dx * nz; o[i + 1] = 127.5 + dy * nz; o[i + 2] = 127.5 + nz; o[i + 3] = 255;
    }
  }
  return { width: w, height: h, data: new Uint8Array(o.buffer) };
}
// Trama de lienzo para que los cuadros no parezcan pantallas.
function trama(g, w, h, a = 0.05) {
  g.save();
  g.globalAlpha = a;
  g.strokeStyle = '#000'; g.lineWidth = 1;
  for (let y = 0; y < h; y += 3) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(w, y + 0.5); g.stroke(); }
  g.strokeStyle = '#fff';
  for (let x = 0; x < w; x += 3) { g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, h); g.stroke(); }
  g.restore();
}
function textoAjustado(g, texto, maxW, tam, peso = 600, familia = FONT_B, min = 10) {
  // el ancho crece casi en proporción al cuerpo: se salta cerca del bueno y se afina, en vez de bajar de uno en uno
  const mide = (s) => { g.font = `${peso} ${s}px ${familia}`; return g.measureText(texto).width; }, w = mide(tam); if (w <= maxW) return tam;
  let s = tam - Math.max(1, Math.min(Math.ceil(tam * (1 - maxW / w)) - 1, Math.ceil(tam - min))); while (s > min && mide(s) > maxW) s -= 1;
  return s;
}
function lineas(g, texto, maxW) {
  const out = []; let l = '';
  for (const p of String(texto).split(/\s+/)) { const t = l ? l + ' ' + p : p; if (g.measureText(t).width > maxW && l) { out.push(l); l = p; } else l = t; }
  if (l) out.push(l);
  return out;
}
// Textos que no están en las letras de la nave, dibujados como trazos. Pedirle una letra al sistema para la página hasta que contesta, y en
// Windows, con la tarjeta compilando sombreadores, son de 0,1 a 1 s cada una. Aquí no se pide ninguna: ni Georgia, ni japonés, ni flechas.
// Son contornos de M PLUS 1p y de Gelasio (licencia OFL): [ancho, contorno], con 250 unidades por cuadratín y la línea base en y = 0.
const TRAZOS = {
  '20世紀少年': [1320, 'm20-28q34-27 53-45 18-18 25-30 6-12 6-25 0-28-30-28-21 0-48 17l-9-28q13-8 29-13 17-5 33-5 29 0 45 14 16 14 16 39 0 24-15 46-15 21-58 57v1h73v28h-120zm167-135q18-22 53-22 35 0 53 22 17 23 17 72 0 49-17 71-18 22-53 22-35 0-53-22-17-22-17-71 0-49 17-72zm27 123q8 15 26 15 18 0 26-15 8-15 8-51 0-37-8-52-8-15-26-15-18 0-26 15-8 15-8 52 0 36 8 51zm242-92v56h40v-56zm-32-28v-41h32v41h40v-41h32v41h34v28h-34v82h-104v-82h-34v110h161v29h-161v16h-33v-155h-29v-28h29v-41h33v41zm234 57q-4-15-6-22-4 8-14 23zm123 47l33 3q0 18-1 28-1 11-3 19-2 9-4 13-2 4-7 7-4 3-9 4-4 0-13 1-17 1-31 1-13 0-28-1-7 0-11-1-4 0-7-3-4-2-5-4-2-2-3-8-1-5-1-11l0-18v-91h79v-49h-86v-28h119v120h-33v-15h-46v62q0 12 2 15 1 2 8 2 8 1 16 1 7 0 18-1 8 0 9-6 2-6 4-40zm-203-94l14-30q1 2 4 6 4 5 5 7 9-19 17-39l26 9q-13 30-26 55l7 11q17-29 27-49l24 11q-8 17-21 39l18-5q9 29 15 62l-22 5q-1-3-2-8l-16 2v97h-33v-95l-35 2v-29l26-1q0-2 2-3 1-2 2-3-16-23-32-44zm-1 158q6-34 8-70l23 2q-2 34-8 72zm105-8l-23 2q-1-35-5-64l22-3q4 29 6 65zm237-86q8 0 10-1 1-2 1-11v-105h34v105l0 16q0 6-2 11-2 5-4 7-2 3-7 4-5 2-11 2l-15 0q-12 0-34-1l-1-28q25 1 29 1zm-21-87q-14 52-42 99l-29-14q27-45 41-93zm91 0l29-12q26 45 46 97l-30 10q-19-48-45-95zm-147 165q62-7 103-27 41-20 68-55l20 19q-55 78-180 93zm349-85h-37v41h37zm-49-62q-8 20-16 34h65v-34zm-14-53l32 6q-5 15-7 20h146v27h-73v34h66v28h-66v41h84v28h-84v47h-35v-47h-111v-28h42v-61q-7 13-13 22l-28-17q30-46 47-100z'],
  'ドラゴンボール': [1750, 'm178-144l-28 14q-10-19-23-43l28-15q11 21 23 44zm44-8l-28 13q-11-21-24-44l29-15q16 30 23 46zm-170-39h35v70q65 16 136 42l-11 31q-62-23-125-38v102h-35zm223 70h197v6q0 60-39 91-38 32-118 36l-5-30q55-2 86-20 32-17 40-53h-161zm18-35v-30h164v30zm455-19l-24 11q-14-26-20-36l24-12q12 20 20 37zm-48 7v169h-176v-30h143v-113h-143v-30h156q-3-6-14-25l24-12q10 19 19 37zm82 10l16-30q38 18 78 41l-17 29q-34-18-77-40zm169-6l31 8q-13 74-60 114-46 40-130 47l-4-33q72-6 111-39 39-33 52-97zm68 6h89v-40h34v40h84v30h-84v105q0 25-6 31-6 6-30 6-16 0-40-3l2-29q22 2 30 2 8 0 9-2 1-1 1-10v-100h-89zm190-14l-23 11q-8-16-20-36l24-12q10 19 19 37zm39-3l-24 11q-14-26-20-36l24-12q12 20 20 37zm-198 65l31 10q-19 49-40 90l-30-12q21-44 39-88zm114 10l30-11q21 44 40 91l-30 11q-17-41-40-91zm108 27v-34h206v34zm285-115h34v50q0 51-6 79-6 29-18 44-12 15-37 27l-18-28q12-7 20-12 6-6 12-14 6-8 8-21 2-13 4-30 1-17 1-45zm101 162q24-6 37-26 12-19 16-56l31 4q-10 113-113 113h-6v-197h35z'],
  'IZARO': [878, 'm18 0q-2 0-4-2-1-3-1-4 0-4 4-5 6 0 12-2 6-2 6-6v-132q0-5-3-7-3-3-7-3-4-1-8-1-3-1-4-2-1 0-1-3 0-1 1-4 1-2 3-2h78q2 0 3 2 1 3 1 4 0 4-4 5-6 0-12 2-6 1-6 5v132q0 6 3 8 4 2 8 3 4 1 8 1 2 1 3 1 1 1 1 4 0 1-1 4-1 2-3 2zm106 0q-3 0-4-1-1-2-1-3 0-2 1-4 1-2 5-7l87-132 16-20 2 4h-62q-4 0-8 3-4 4-7 10-3 5-6 12-3 7-4 14-1 4-5 4-1 0-4-1-3-1-3-4l3-43q3-5 6-5h130q1 0 3 1 1 0 1 2v2q0 2-1 4l-92 138-15 20-3-4h66q4 0 7-2 4-3 7-7 4-4 7-9 4-6 6-12 3-6 5-12 0-5 4-5 2 0 5 2 4 1 4 3l-6 47q-2 5-6 5zm163 0q-2 0-3-2-2-2-2-4 0-3 1-4 1 0 4-1l7 0q3 0 6-2 4-2 6-7l58-156h29l58 156q2 5 5 7 4 2 8 2l6 0q3 1 4 1 1 1 1 4 0 1-1 4-1 2-3 2h-76q-2 0-3-2-1-3-1-4 0-4 4-5l11 0q4 0 4-3l0-2-17-46 6 4h-67l6-6-17 48-1 1q0 3 6 4l12 0q4 1 4 5 0 1-1 4-1 2-3 2zm52-68l-2-1h58l-4 1-23-77zm152 68q-2 0-3-2-1-3-1-4 0-4 4-5 6 0 11-2 5-2 5-6l1-132q0-5-3-7-3-3-7-3-4-1-8-1-2-1-3-2-1 0-1-3 0-1 1-4 1-2 3-2l12 0 11 0q8 0 17-1l20 0 21 0q22 0 37 4 16 5 24 15 9 11 9 27 0 16-7 26-6 9-17 14-10 5-21 8 12 1 19 7 7 5 11 13 4 8 8 17 3 9 9 18 4 8 8 11 4 3 9 3 4 1 4 5 0 2-1 4-1 2-3 2h-42q-7 0-12-5-4-6-7-15-4-8-6-18-3-10-7-19-4-8-9-14-6-5-15-5h-14v53q0 6 3 8 3 2 8 3 5 1 9 1 3 1 4 1 1 1 1 4 0 1-1 4-1 2-3 2zm57-87h17q10 0 18-3 8-4 12-12 4-8 4-22 0-13-4-21-3-9-11-13-7-5-19-5h-17zm227 91q-21 0-38-8-17-7-28-19-12-13-18-29-7-17-7-35 0-25 11-46 11-20 32-32 20-12 48-12 28 0 49 12 20 12 31 32 11 21 11 46 0 18-6 35-6 16-18 29-12 12-29 19-17 8-38 8zm1-12q15 0 25-10 9-9 14-27 4-18 4-42 0-25-4-42-5-18-15-27-10-10-25-10-15 0-25 10-10 9-14 27-5 17-5 42 0 24 5 42 4 18 14 27 10 10 26 10z'],
  'Proyecto Arca': [1594, 'm3 0q-2 0-3-2-1-3-1-4 0-4 5-5 4 0 8-1 4-1 7-2 3-2 3-5l19-133q0-5-3-7-3-2-7-3l-7 0q-2-1-3-1-1-1-1-2 0-3 1-6 2-2 4-2h62q17 0 30 3 12 3 19 9 8 6 12 14 3 9 3 20 0 15-6 26-7 11-18 18-11 8-25 12-14 3-29 3h-18l-7 45q0 6 4 8 4 2 10 3 6 1 11 1 2 1 3 1 1 1 1 4-1 1-2 4-1 2-3 2zm53-78h18q22 0 36-12 14-12 14-38 0-10-4-18-3-8-12-12-9-4-26-4h-14zm151-16q2-2 6-7 3-5 8-10 5-5 12-9 6-4 14-4 10 0 15 6 5 6 5 14 0 4-2 10-1 5-6 8-4 4-11 4l-10-24q-5 0-11 4-6 5-11 10-6 6-10 11l-13 81h-23l15-95 0-4q0-5-4-7-4-2-9-3-5 0-7-1-3-1-3-4 0-2 1-4 2-2 3-2 14-1 25-1 12-1 17-1 1 0 2 1 1 1 1 3l-1 6q-1 5-3 18zm72 42q0-13 5-26 4-13 12-23 9-10 20-17 12-6 27-6 17 0 27 7 11 8 16 20 5 12 5 28 0 19-8 36-8 17-22 26-14 10-33 10-17 0-28-7-10-7-16-19-5-13-5-29zm48 45q10 0 17-6 8-6 12-16 4-10 6-22 2-12 2-24 0-17-4-28-4-10-17-10-11 0-18 6-7 6-11 15-5 10-7 22-2 12-2 24 0 17 5 28 4 11 17 11zm84 62q-10 0-13-3-3-4-3-6 0-7 6-10 6-2 13-2l16 0q6-1 11-5 5-4 8-8l6-6q2-3 5-6l6-8-9 0q-3 0-5-1-2-1-2-4 0-14-1-28-2-14-5-28-2-13-6-24-4-11-7-19l-2-2q-2-1-3-1-3 0-6 3l-5 5q-2 3-3 3-2 0-3-2-1-2-1-4l0-3q4-7 9-11 6-5 11-7 5-2 9-2 6 0 10 3 4 2 8 11 3 8 6 19 3 12 5 25 2 14 3 27 2 13 2 25l0 4 0 3q6-7 11-15 5-8 10-17 5-9 8-18 4-10 6-18 2-9 2-17l0-6q0-3-1-6l0-6q0-8 3-11 4-3 9-3 5 0 8 3 4 2 5 7 1 4 1 9 0 10-5 23-4 14-13 28-9 15-20 32-11 17-25 35-4 7-10 14l-14 14q-8 6-16 10-9 4-19 4zm240-153q0 10-6 18-6 7-16 13-10 6-24 10-13 5-27 7l0 3 0 3q0 13 3 20 3 8 9 11 5 4 11 4 11 0 19-5 8-4 17-12 0-1 1-2 1 0 2 1 1 0 2 1 1 1 2 3 1 0 1 1l-1 1-1 1q-8 10-19 17-11 7-27 7-22 0-34-15-11-14-11-37 0-16 5-30 5-14 15-24 9-10 21-16 11-6 24-6 13 0 21 4 7 5 10 11 3 6 3 11zm-35-16q-13 0-24 15-11 14-14 40 25-5 38-15 13-10 13-28-1-6-4-9-4-3-9-3zm116-10q15 0 26 7 10 7 10 21 0 7-4 11-4 4-8 4l-6 0q-2-1-3-5l-7-26q-1-1-4-1-2-1-6-1-9 0-17 8-9 9-14 24-5 16-5 38 0 13 3 20 3 8 8 11 5 4 11 4 11 0 19-5 8-4 16-12l2-2 1 1 5 4 0 1 0 1q-1 0-1 1-8 10-19 17-11 6-26 6-22 0-34-13-11-14-11-37 0-16 5-30 6-14 15-25 9-10 20-16 12-6 24-6zm77 127q-5 0-10-2-5-2-8-6-4-5-4-14 0-2 1-4l0-4 14-82h-13q-1 0-2-2l0-3q0-3 1-4 1-2 2-2 7-1 13-4 5-3 10-11 5-7 10-20 0-1 2-2 1-1 3-1h4q1 0 2 1l0 1-6 35h30q1 0 1 1 1 1 1 2 0 2-1 5-2 4-3 4h-30l-13 73 0 5 0 5q0 9 3 11 3 2 7 2 5 0 9-1 4-2 7-4 3-1 4-1 1 0 2 2 2 1 2 3 0 2-1 3-5 4-11 7-6 3-13 5-7 2-13 2zm62-55q0-13 5-26 4-13 13-23 8-10 20-17 11-6 26-6 17 0 28 7 10 8 15 20 5 12 5 28 0 19-8 36-7 17-21 26-14 10-34 10-17 0-27-7-11-7-16-19-6-13-6-29zm48 45q11 0 18-6 7-6 11-16 5-10 7-22 2-12 2-24 0-17-5-28-4-10-17-10-10 0-18 6-7 6-11 15-5 10-7 22-2 12-2 24 0 17 5 28 4 11 17 11zm254-9l-23-120-65 120q-1 0-1 1l0 1q0 2 5 3l13 0q2 1 3 2 1 1 1 3 0 1-1 4-2 2-4 2h-55q-2 0-3-2l0-4q0-3 1-4 1 0 3-1l8 0q4 0 8-2 4-2 7-7l85-156h11l34 156q1 5 5 7 3 2 6 2l6 0q3 1 4 1 1 1 1 4-1 1-2 4-1 2-3 2h-62q-2 0-3-2-1-3-1-4 0-4 5-5l13 0q5-1 5-4l-1-1zm-71-39l3-10h67l1 10zm175-39q2-2 6-7 3-5 8-10 5-5 12-9 6-4 14-4 10 0 15 6 5 6 5 14 0 4-2 10-2 5-6 8-4 4-11 4l-10-24q-5 0-11 4-6 5-11 10-6 6-10 11l-13 81h-23l15-95 0-4q0-5-4-7-4-2-9-3-5 0-8-1-2-1-2-4 0-2 1-4 1-2 3-2 14-1 25-1 12-1 17-1 1 0 2 1 1 1 1 3l-1 6q-1 5-3 18zm133-30q15 0 26 7 10 7 10 21 0 7-4 11-5 4-9 4l-5 0q-2-1-3-5l-7-26q-1-1-4-1-3-1-6-1-9 0-18 8-8 9-13 24-5 16-5 38 0 13 3 20 3 8 8 11 5 4 11 4 11 0 19-5 8-4 16-12l2-2 1 1 5 4 0 1 0 1q-1 0-1 1-8 10-19 17-11 6-26 6-22 0-34-13-11-14-11-37 0-16 5-30 5-14 15-25 9-10 20-16 12-6 24-6zm85 128q-13 0-21-6-8-5-11-14-3-10-3-21 0-15 6-31 6-15 16-28 11-12 24-20 14-8 29-8 10 0 16 3 5 2 11 6 3-1 6-4 4-3 7-3 1 0 2 1 1 1 1 3l-17 97 0 3q0 3 1 5 2 1 6 1 2 0 6-1 4-1 6-1 1 0 2 1 1 0 1 3 0 1-1 3 0 1-2 2-6 3-14 5-8 2-15 2-7 0-10-4-4-4-4-11l0-5q1-3 2-8 0-5 1-9 1-5 2-8l-7 14q-5 8-11 15-6 8-14 13-7 5-15 5zm7-17q4 0 10-4 5-4 10-11 5-6 10-14 5-8 8-16 4-8 6-15l6-27q-2-5-6-9-3-3-11-3-12 0-21 7-9 7-16 18-6 10-9 23-4 12-4 24 0 14 5 21 5 6 12 6z'],
};
// Centrado en `x`, con la línea base en `y`; si pasa de `maxW` se estrecha, como hace fillText.
function trazo(g, texto, x, y, cuerpo, maxW = Infinity) {
  const [w, d] = TRAZOS[texto], k = cuerpo / 250, kx = Math.min(k, maxW / w);
  g.save(); g.translate(x - w * kx / 2, y); g.scale(kx, k); g.fill(new Path2D(d)); g.restore();
}

/* ------------------------------------------------------------------------------------------------
   Texturas procedurales (todo en canvas: el CSP de los Artifacts no deja cargar imágenes de fuera)
   ------------------------------------------------------------------------------------------------ */
function pintarMadera(c, { base = '#5a3a2b', oscuro = '#2b170f', claro = '#86573e', seed = 3, vetas = 190 } = {}) {
  const g = c.getContext('2d'), w = c.width, h = c.height, R = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 16; i++) {
    const y = R() * h, hh = 8 + R() * 38, col = R() < 0.55 ? oscuro : claro;
    for (const dy of [-h, 0, h]) {
      const gr = g.createLinearGradient(0, y + dy - hh, 0, y + dy + hh);
      gr.addColorStop(0, rgba(col, 0)); gr.addColorStop(0.5, rgba(col, 0.1 + R() * 0.12)); gr.addColorStop(1, rgba(col, 0));
      g.fillStyle = gr; g.fillRect(0, y + dy - hh, w, hh * 2);
    }
  }
  for (let i = 0; i < vetas; i++) {
    const y0 = R() * h, amp = 1 + R() * 5, k = 1 + Math.floor(R() * 3), ph = R() * TAU, a = 0.05 + R() * 0.2;
    g.strokeStyle = R() < 0.72 ? rgba(oscuro, a) : rgba(claro, a * 0.8); g.lineWidth = 0.5 + R() * 1.6;
    for (const dy of [-h, 0, h]) {
      g.beginPath();
      for (let x = 0; x < w + 6; x += 6) {      // hasta pasar del borde: si no, quedan dos columnas sin veta y se ve la junta donde la textura se repite
        const y = y0 + dy + Math.sin((x / w) * TAU * k + ph) * amp + Math.sin((x / w) * TAU * (k + 2) + ph * 1.7) * amp * 0.35;
        if (x) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.stroke();
    }
  }
  for (let i = 0; i < 1600; i++) { g.fillStyle = rgba(oscuro, 0.08 + R() * 0.2); g.fillRect(R() * w, R() * h, 1 + R() * 3, 1); }
}
// Punto de lana (manta): color + alturas para el relieve.
function pintarPunto(col, alt, { base = '#5b42a0', claro = '#9a82e0', oscuro = '#251852', banda = '#d9c8ff' } = {}) {
  const g = col.getContext('2d'), a = alt.getContext('2d'), w = col.width, h = col.height;
  g.fillStyle = base; g.fillRect(0, 0, w, h); a.fillStyle = '#000'; a.fillRect(0, 0, w, h);
  const cw = 16, ch = 16, filas = h / ch;
  for (let r = -1; r <= filas; r++) {
    const y = r * ch, fila = ((r % filas) + filas) % filas;
    // franjas: dos filas claras cada 12 y una línea de rombos en medio
    const enBanda = fila % 12 === 5 || fila % 12 === 6;
    const c0 = enBanda ? banda : base, c1 = enBanda ? '#ffffff' : claro;
    for (let x = 0; x < w; x += cw) {
      const rombo = fila % 12 === 9 && ((x / cw) % 4 === 1);
      for (const s of [-1, 1]) {
        const cx = x + cw / 2 + s * cw * 0.22, cy = y + ch / 2;
        const gr = g.createLinearGradient(cx, cy - ch * 0.55, cx, cy + ch * 0.55);
        gr.addColorStop(0, rombo ? '#f2d6ff' : c1); gr.addColorStop(0.55, rombo ? '#c39af0' : c0); gr.addColorStop(1, oscuro);
        g.save(); g.translate(cx, cy); g.rotate(s * 0.5); g.beginPath(); g.ellipse(0, 0, cw * 0.27, ch * 0.62, 0, 0, TAU); g.fillStyle = gr; g.fill(); g.restore();
        a.save(); a.translate(cx, cy); a.rotate(s * 0.5); a.scale(0.27 / 0.62 * (cw / ch), 1);
        const ga = a.createRadialGradient(0, -ch * 0.12, 0, 0, 0, ch * 0.62); ga.addColorStop(0, '#fff'); ga.addColorStop(0.7, '#777'); ga.addColorStop(1, '#000');
        a.beginPath(); a.arc(0, 0, ch * 0.62, 0, TAU); a.fillStyle = ga; a.fill(); a.restore();
      }
    }
  }
}
function pintarSabana(c, base = '#e9e2f7') {
  const g = c.getContext('2d'), w = c.width, h = c.height, R = rng(21);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  g.globalAlpha = 0.07; g.fillStyle = '#6a5a90';
  for (let y = 0; y < h; y += 2) g.fillRect(0, y, w, 1);
  g.globalAlpha = 0.05; for (let x = 0; x < w; x += 2) g.fillRect(x, 0, 1, h);
  g.globalAlpha = 1;
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(90,70,140,${R() * 0.05})`; g.fillRect(R() * w, R() * h, 2, 2); }
}
function pintarCorcho(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height, R = rng(5);
  g.fillStyle = '#ad7f52'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 17000; i++) { const v = R(); g.fillStyle = v < 0.5 ? `rgba(84,50,26,${0.06 + R() * 0.2})` : `rgba(236,200,150,${0.06 + R() * 0.18})`; const s = 0.8 + R() * R() * 2.6; g.fillRect(R() * w, R() * h, s, s * (0.6 + R() * 0.8)); }
}
function pintarAlfombra(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height, cx = w / 2, cy = h / 2, R = rng(9);
  const disco = (r, col) => { g.fillStyle = col; g.beginPath(); g.arc(cx, cy, r * w, 0, TAU); g.fill(); };
  g.fillStyle = '#4b3358'; g.fillRect(0, 0, w, h);
  [[0.5, '#5d3f6b'], [0.478, '#d9c7b0'], [0.468, '#6e4a7c'], [0.43, '#52375f'], [0.352, '#d9c7b0'], [0.345, '#8a5f86'], [0.3, '#5d3f6b'], [0.292, '#c9925a'], [0.284, '#5d3f6b'], [0.165, '#d9c7b0'], [0.158, '#7b5480']].forEach(([r, col]) => disco(r, col));
  g.save(); g.translate(cx, cy);
  // estrella central, pétalos y cenefa de fases lunares
  const estrella = (n, r0, r1, col, giro = 0) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < n * 2; i++) { const rr = (i % 2 ? r1 : r0) * w, a = (i / (n * 2)) * TAU + giro; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill(); };
  estrella(8, 0.14, 0.05, '#e9dcc8'); estrella(8, 0.075, 0.03, '#c9925a', TAU / 16);
  g.fillStyle = '#4b3358'; g.beginPath(); g.arc(0, 0, 0.018 * w, 0, TAU); g.fill();
  for (let i = 0; i < 16; i++) { g.save(); g.rotate((i / 16) * TAU); g.fillStyle = i % 2 ? '#e0cdb4' : '#b98a5c'; g.beginPath(); g.moveTo(0.18 * w, 0); g.quadraticCurveTo(0.225 * w, 0.028 * w, 0.272 * w, 0); g.quadraticCurveTo(0.225 * w, -0.028 * w, 0.18 * w, 0); g.fill(); g.restore(); }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU, x = Math.cos(a) * 0.391 * w, y = Math.sin(a) * 0.391 * w, r = 0.021 * w, f = i / 16;
    g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#ead9bf'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
    g.fillStyle = '#4a3157'; g.beginPath(); g.arc((f - 0.5) * r * 3.4, 0, r * 1.02, 0, TAU); if (f > 0.03) { g.save(); g.beginPath(); g.arc(0, 0, r * 1.03, 0, TAU); g.clip(); g.beginPath(); g.arc((f - 0.5) * r * 4.2, 0, r * 1.05, 0, TAU); g.fill(); g.restore(); }
    g.restore();
  }
  g.restore();
  // pelo tejido en espiral y ruido fino
  g.strokeStyle = 'rgba(20,8,30,.12)'; g.lineWidth = 1.2; for (let r = 3; r < w * 0.5; r += 4) { g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke(); }
  for (let i = 0; i < 42000; i++) { const x = R() * w, y = R() * h; g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,.13)' : 'rgba(255,245,230,.08)'; g.fillRect(x, y, 1.6, 1.6); }
}
// Sombra de contacto (mancha suave) para apoyar los muebles en el suelo sin mapas de sombras.
function pintarSombra(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height;
  const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(0,0,0,.85)'); gr.addColorStop(0.55, 'rgba(0,0,0,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
}
// Hoja de monstera con sus agujeros y cortes (alfa) para la planta.
function pintarMonstera(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height, R = rng(17);
  g.clearRect(0, 0, w, h);
  const cx = w / 2;
  g.save();
  g.beginPath();
  g.moveTo(cx, h * 0.97);
  g.bezierCurveTo(w * 0.06, h * 0.9, -w * 0.02, h * 0.38, w * 0.2, h * 0.14);
  g.bezierCurveTo(w * 0.32, h * 0.0, w * 0.46, h * 0.05, cx, h * 0.16);
  g.bezierCurveTo(w * 0.54, h * 0.05, w * 0.68, h * 0.0, w * 0.8, h * 0.14);
  g.bezierCurveTo(w * 1.02, h * 0.38, w * 0.94, h * 0.9, cx, h * 0.97);
  g.closePath();
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#3d8a4e'); gr.addColorStop(0.5, '#2c6e3c'); gr.addColorStop(1, '#1d4f2b');
  g.fillStyle = gr; g.fill();
  // brillo y nervios
  g.globalCompositeOperation = 'source-atop';
  const gb = g.createRadialGradient(w * 0.38, h * 0.32, 0, w * 0.38, h * 0.32, w * 0.6); gb.addColorStop(0, 'rgba(160,230,150,.28)'); gb.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gb; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(170,220,150,.55)'; g.lineWidth = w * 0.012;
  g.beginPath(); g.moveTo(cx, h * 0.97); g.quadraticCurveTo(cx + w * 0.01, h * 0.55, cx, h * 0.17); g.stroke();
  g.lineWidth = w * 0.005; g.strokeStyle = 'rgba(170,220,150,.35)';
  for (let i = 0; i < 9; i++) {
    const t = 0.22 + i * 0.085, y = h * t;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx, y + h * 0.04); g.quadraticCurveTo(cx + s * w * 0.18, y, cx + s * w * (0.36 + 0.06 * Math.sin(t * 5)), y - h * 0.05); g.stroke(); }
  }
  // agujeros y cortes del borde
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 7; i++) {
    const t = 0.26 + i * 0.09, y = h * t;
    for (const s of [-1, 1]) {
      if (R() < 0.75) { g.beginPath(); g.ellipse(cx + s * w * (0.17 + R() * 0.04), y + h * 0.02, w * 0.025, h * 0.04, s * 0.6, 0, TAU); g.fill(); }
      if (i > 0 && i < 6) {
        g.beginPath(); const x0 = cx + s * w * 0.29, x1 = cx + s * w * 0.55;
        g.moveTo(x0, y + h * 0.015); g.lineTo(x1, y - h * 0.035); g.lineTo(x1, y + h * 0.03); g.lineTo(x0, y + h * 0.03); g.closePath(); g.fill();
      }
    }
  }
  g.restore();
}
function pintarCorazon(c) {
  // hoja de potus (corazón)
  const g = c.getContext('2d'), w = c.width, h = c.height;
  g.clearRect(0, 0, w, h);
  g.beginPath(); g.moveTo(w / 2, h * 0.95);
  g.bezierCurveTo(w * 0.05, h * 0.62, w * 0.02, h * 0.12, w * 0.34, h * 0.1);
  g.bezierCurveTo(w * 0.44, h * 0.1, w * 0.5, h * 0.2, w / 2, h * 0.24);
  g.bezierCurveTo(w * 0.5, h * 0.2, w * 0.56, h * 0.1, w * 0.66, h * 0.1);
  g.bezierCurveTo(w * 0.98, h * 0.12, w * 0.95, h * 0.62, w / 2, h * 0.95); g.closePath();
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#7cc46a'); gr.addColorStop(0.6, '#3f8a43'); gr.addColorStop(1, '#2b6a33');
  g.fillStyle = gr; g.fill();
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = 'rgba(230,240,160,.35)'; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(w * (0.3 + i * 0.1), h * (0.35 + (i % 2) * 0.2), w * 0.06, h * 0.02, 0.6, 0, TAU); g.fill(); }
  g.strokeStyle = 'rgba(220,255,200,.5)'; g.lineWidth = w * 0.02; g.beginPath(); g.moveTo(w / 2, h * 0.92); g.lineTo(w / 2, h * 0.26); g.stroke();
}
/* ------------------------------------------------------------------------------------------------
   La manta ya caída sobre la litera, para no repetir su caída en cada visita: son 150 pasos de física que siempre acaban igual.
   Clave: medidas de la sala y de la malla. La genera pruebas/poso.mjs; si no hay para esas medidas, la tela cae al montar la sala.
   ------------------------------------------------------------------------------------------------ */
const POSO = {
  '9x7.5x3:34x36': '1224,-0.33095842599868774,0.1615724265575409,-3.4779999256134033,0.000023574554248069693,0.000006866877544860304,0.000021727770701092823|2AJ17QAA3Qp17QQAlxJ17QoAGxp17QAAlyF17VkAYCl17WUAQzF17WAABTl17XQArUB17bUAa0h17f0A8k917V4AfFd17SIABl917QAAj2Z17QAAGm517QYAw3V17QAAxXx17QAAA4R17QAAf4t17QAAw5J17QAAJZp17QAAqqF17QAAD6l17QAAY7B17RcAEbh17RwAvb917UEARsd17bwA18517ewAkNZ17f0ASt517QcBLuZ17SUBQ+517foAN/Z17W4AMf547QAAwgJ17awImwp17e4IhxJ17RUJLxp17UYJ5SF17XgJsyl17bwJUTF17bYJCTl17dYJxUB17fsJdkh17QYKLlB17b0Jv1d17WgJel917TIJ2GZ17e4IQW517ewIyHV17fUI33x17dEII4R17bcIdot17a8IyZJ17cEIDpp17dYIXaF17bYIyah17eUIQLB17QMJ+7d17TsJkr917Y0JIMd17SEKzc517S8KedZ17VQKcN517UcKguZ17TAKt+517f4JtfZ17cgJr/6N7fYIhAJ17eARdAp17RYSSRJ17UQSMBp17WASAiJ17csSryl17c8SZjF17egSJjl17Q4T4kB17RsTpEh17RYTP1B17boS9Fd17ZISn1917WIS62Z17RkSWW517f4R0nV17RMS7Hx17eIRI4R17cgRXot17aQRv5J17c4RD5p17ewRWqF17QESr6h17TASPbB17SsS2rd17W0SWr917eAS68Z17UwTuM517VYTodZ17WUT49517UMT9eZ17TETSO917RATePd17acS///R6PcRmAJ17QYbcQp17WQbVRJ17WwbJBp17Z0b+iF17dUbwil17fYbkjF17R4cOzl17SkcukB17Uocj0h17QccO1B17dMbyVd17XkbWF917UUb9GZ17TQbW2517SMbmXV17fca7Hx27eoaRoR17ekaSovk7fIaY5J17dYa+5l27fwabqF17Rgb3qh17UMbZLB17Ygb4rd17Z4bZ7917fMb5sZ17WIc58517Vgc6tZ17UgcGN917TYcP+d17Rocnu917fcbyPd17bYb//8z5xwbogJ17VAkhwp17XYkZBJ17Z0kPxp17dAkESJ17fUk8yl17SEluzF17SolfTl17UQlPUF17Tclu0h17QklQFB17cokvFd17YEkR1917TAkqGZ17RckE2517fIjgHV37eYjA3117e4jMISB7QgkUIuP+MsjJJJ17dgjypl17e4ja6F17SMk5ah17U8kWrB17Y4kprd17cMkbr917RclHsd17TYlBc917UAlDNd17TMlO9917RklYud17f4ktO917ewk3/d17Z8k//+J5Q4klwJ17XItcwp17ZMtdBJ17bwtXhp17fctMyJ17SAuDCp17SYu3zF17SguzDl17TAuSEF17S8u00h17QYuVlB17dAt9Vd17ZotMV917TIte2Z17f0s3m117dEsSnV17dksxnx17b0su4MY+34snYoa7nQsI5J17aMs05l57eQsbqF17RUtGql17XgtcrB17ZMts7d17eQtaL917TEuOsd17SQuF8917S0uOdd17Qwufd917ecty+d17b0tBPB17a0tQPh17VQt///R4/cspgJ17ZA2mAp17Yo2iBJ17bU2Yxp17fE2XSJ17Rw3ESp17QM36TF17Sg3pzl17S43TEF17RI3zUh17eo2R1B17bk2pVd17Xo29F517UA2V2Z17ew1rW117b417nR17Zo1p3x17UY1tYMK+8w1o4p17VU1EJJ17Y41zpl37co1cKF17Qg2Jql17Sg2e7B17aI27rd17QQ3tL917Q43bMd17Qw3Ss917RU3ctd17dQ2oN917aY2/ed17YA2OfB17WA2Xvh17SM2//+e4tk1CgN17VQ/3gp17Yk/thJ17a4/ohp17d8/UyJ17eE/CSp17fI/xjF17eI/nTl17QJATUF17fI/zEh17dY/O1B17bA/pVd17X8/9l517Q0/T2Z17d4+n2117ag+CHV17VU+bHx17Qg+foP87Rw+kYp17XM+SpJ47YI+1Jl17bs+WKF17fk+56h17UE/WrB17YI/Q7h17ck//7917fY/wsd17ek/iM917dE/sdd17Zc/1N917WM/J+h17T8/X/B17Rc/kfh17fQ+///d4bg+PwN17VxIDQt17WlI8BJ17a5ImBp17aZIYiJ17cFILCp17SFJyTF17bpIfjl17Z9IP0F17bVIyEh17bxINVB17ZlIjFd17SxI6F527eRHO2Z17dxHoW117aVHtnTv7YFHxXt17QRHQYN17fZGz4p17U9HVJJ27WtH4Zl17b5HYaF17e5H/ah17TNIr7B17WlIYLh17atI7b917QxJ+Md17bpI6M917YZIydd17WFI9d917SxILuh17QJIRvB17elHc/h17dFH//+c4YlH0wJ17W9R0wp17V9RzhJ17W9RoBp17XxRfCJ17bVRXip17cBRFDJ17cNRhzl27WVRJEF17VxR0Uh17X9RNFB17ThRoVd37QZR5F517b5QKmaE7ZhQem117UlQgnTm+FNQent17R1QKYN17QtQvIp27TJQUZJ17VZQz5l17ZFQa6F17edQE6l17RVRw7B17UxRVbh17apRPsB17c9R+sd17ZtREdB17UBR+dd17SFRKuB17eZQWuh17cBQhvB17aNQjfh17YBQ//9v4E1QRwN17YJaAwt17UVa4hJ17T1ayBp17V5auCKt7S9aWyor9zZa2zGr7SlaoTl17S1aJ0F17Rtavkh17RBaWFB17epZ6Vd17cdZml917YpZMmYJ/ahYs2zi7QRZK3SM7dpYkHt17eFYNoN57f1YzIp17R5ZaZJ17fVYGpp17XhZlqF17cdZMql17f9ZtrB17Sta0biQ7S9ao8D/9DpabcjE7QpaedB27edZidh17cRZm+B17aJZs+h17XxZxfB67VtZ4fh17TRZ//8R3xpZYQN17UtjTgt17TRjCxN17fli8Rp17e5i+SJ17dBiwyp17Z5iPDJ17fFiqjl17ehiPkF17eFi0Uh17b9ifVB17YpiNFh17VVi+V917SRiGmaA/9thHGx17bRh/3N17ZNhmHt47cNhL4N27eRhsYp17QNibJJ17RViCJp17WFiv6F17aBiaql17eBiGrF17fNitLh17dViwMB17atioch17alie9B17ZhihNh17Wliu+B17V1i1Oh17Tpi4vB87Rhi//h17QFi//983u9hRAN17b5rSAt17bVrPxN17b5rABt17alrxyJ37ZJrnyp17VprGzJ27aprsjl27bVrQ0F27ZprAkl17YVraFB17SprIFh17fdq1V917fNq62V3//1q9mt27YZqynN17T9qjnt27Y5qLYN17c9q0op17eRqaZJ17QxrMJp17Tpr4aF17XRrg6l17dBrXLF27cBrK7l27bBrGsF17Z1r0ch27W5rstB17UZrfth17RdrxuB17RJr3uh17fhq4fB87dxq7vh17bJq//9w3sZqkQN17SR0qgt17T10iRN17X90Pxt17Y50wyJ17WJ0bip17VN0FzJ27Wl0yjl47Yd0ZUF17WV0g0h17UB05k947d1zSld17a5z516h7WVzpWUX/Rh0SWx17R1zGXR17TBzr3t17VtzWIN17Yxz+Ip17bhzrZJ17eNzXJp17RB0FaJ17U10ual17ZF0dbF17Y50RLl17Yl0CMF17WF02sh17S10rtB17RV0m9h17bZz2OB17ctz6Oh17bNz4/B87atz3vh17Xdz//9n3p9zhQN17e18SAt17S19ORN17VB9Mht17WB9BiN17Up9ZCp17Sl9FTJ27SV91zl17Sh9skF17bh9Vkis/E98/0447ph8mFZ17TN8312j7UZ8EmV17ch7i2x17bV7L3R87QJ81Ht17Sl8fYN17Vl8Iot17Yp8z5J17bx8gZp17eZ8VqJ37ft8AKp09jl9jrGA7VN9XLl17Yh9G8F17TZ90sh17fB8ydB17YF8y9h17U586uB17ZJ89uh17Yl87/B+7YJ88fh17Up8//9E3oR8/wJ17diFBQt17fyFCRN17Q2G6Rp17SiGhyJ17QeGNip17fqF4TF17dCFujl17dGFVEDv/H+FO0j//42FIE517R6FGVZ17TaFmF137SaF/GR17bOEnmx67dOEO3R37daE23t17eyEiIN17TOFKot17V2FwZJ17aCFoJp27aKFhaJ17baF86l17deFp7F17TeGe7l17TuGOsF17RSG/ch17cKFvdB17VeFuth17SqF5OB17WGF8+h17WmF7fB+7WWF6fh17SaF//903nyF5QJ17bWO9Qp17cOO5BJ17e6Orxp17c+OWyJ17cuOEip17cGO2zF17X6OxDl17XyO4T9T/7COp0e+/LOOJE517cCN3FV17bONeF127f+ND2V17c6Np2x17biNLnR17YqN6nt17aqNl4N17ROOQ4t17TCO2JJ17VuOi5p17U6OWqJ37ZOOF6p17bqO2LF27faOobl17T6PTcF17QaPE8l17Z+Ot9B17T+Oqth17QqO1eB17TeO5Oh17UWO3vB97U+O3vh17TSO///b3oaO/gJ17Z+X3gp17aiXvxJ17Z2Xfxp17Y+XKCJ17ZGX2Cl17ZaXijF17UaXETl17fyW2j+l+/KXokZ17ayWSU517bSW3FV97fOWeF117eWWFGV17Y6Wt2x17XGWanR17X+WGnx17e6Wz4N17cuWjot17fGWC5NS9U+XlZp17SqXSaJ17UGXFKp17ZuX5bF17dyXurl17eOXVMF17cOX98h17WuX2NB17VKXkNh17fiWruB17RKXvOh17SGXufB77UCXvvh17TWX///W36yXtQJ17X2goAp17YGgcxJ17W2gShp17VOg5CF17Tyggil17YagCzF17XygZjh17Tmguj8f7jigC0d17dmfe0567R6gAFZ27Q6gj1117cKfLmV17ZKf1mx17ZyfgXR17Z+fMnx17QCg3YN17S+ggIt17RGgG5N17RegvJp17TKgaqJ17ZCgKqp17U2g/7F17Vmgd7lH9bagT8Ey9aegwMh17USgl9B17Syge9h17TmgUeB17eafVeh17eifYfB17TGgaPh17UKg//8P4uSgggJ17WCpagp17VSpMxJ17V2p7Bl17VypmiF17WupRil17W6pxDB17a2pPDh17X2psT917T+pIEd17SapnU527XOpIFZ17Q2ptV117fKoVGV17e6o9Gx17fKolHR17euoP3x17fyo6oN17WGpiot17X6pK5N17V+pyJp17ZqpdKJ17a+pIKp17b6pwrF17Y6parl17XCpCMF17V6push17Wmpg9B27YCpSdh17V6pDuB17RCp9ud17SGp8O917TSp6fd17Wap///s5SSqTQJ17YiyKAp17aiyBRJ17YyysBl17aSyWyF17aiy+Ch17bKyjjB17b6yHDh17eeyoj917bCyJkd17cKytU517cKyQVZ17Xey1l117ViycmV17TmyEG117UWysXR17VGyVXx17Wqy+4N17XqymYt17cyyOpN17ayy1Jp17eiyfaJ17b6yGap17f2yurF17fKyVLl17bey9MB17a2yo8h17eCyWNB17b+yBth17Xuyw9917WGykOd17WCyde917aCyUPd17ayyPf917RqzJQJ17eO7+wl17Qa8zBF17fK7fhl17RS8JyF17Su8xyh17SW8YTB17SS89jd17SK8iD917R28G0d17QW8sk517Qa8S1Z17fO75F117dq7g2V17cm7IG117cy7wHR17bu7ZHx17eW7BYR17QO8pIt17Su8QJN17TO84Zp17Ry8eqJ17SC8EKp17TG8pbF17Si8Orl17TS81sB17Ry8e8h17Sa8GNB17e+7xNd17du7d9917ce7O+d17dS7Cu917e273vZ17QO83f527Xe8AgJ17V3F0Al17XrFmRF17XXFSxl17aHF+iB17afFnCh17bTFPTB17bHF2Td17aXFbj917aDFCEd17YjFpE517ZPFQFZ17XnF3V117WbFf2V17VLFIG117UrFw3R17VrFYnx17X7FB4R17XnFo4t17Z7FO5N17a7F1Jp17anFaKJ17b3F/al17bLFjLF17aDFHLl17aDFr8B17ZjFS8h17YnF5s917WHFjdd17VXFP9917VnF8uZ17U/FsO517VHFhfZ17XXFbf517bXF3wF17drOpwl17QDPcBF17fXOJhl17Q3P0iB17SjPeyh17SfPHzB17R7PvTd17R/PVj917RvP90Z17QXPlk517RHPNlZ17fvO11117e7Od2V17ePOGG117c3OuHR17ezOWnx17QDP+IN17RLPkot17TfPK5N17THPwZp17TzPVKJ17SvP5al17UDPdbF17T/PBrl17TfPlsB17RTPK8h17QfPzc917fXOZdd17dPOEd917c7O2+Z17ebOi+517fnOVvZ17QvPJv517RvPnwF17XvYbQl17Y3YNRF17Z7Y9Rh17bTYqyB17cfYWyh17dPYBDB17drYqTd17dvYSz917dfY60Z17c7YjE517cPYLFZ17bHYy1117aLYamV17ZfYCG117ZfYqXR17aDYSnx17bLY6YN17cfYiIt17d7YI5N17erYvZp17fHYVaJ17fPY7ql17fbYhrF17fLYHrl17efYuMB17dLYVch17bzY98917aPYntd17Y7YT9917X3YFOd17X3Y2O517YfYqPZ17Y7Yf/517YzYgQF17QriUAl17Q3iHxF17R/i3Rh17TvimCB17VHiRSh17WDi8C917Wnimjd17WriPT917Wni4EZ17WHigU517VXiIlZ17T7ixF117TDiY2V17SbiAm117Srio3R17TXiRHx17Uji4oN17Vzigot17XDiH5N17Xziu5p17YPiVqJ17Ybi86l17Yfij7F17YPiKbl17XniwMB17WHiX8h17Uji/M917Sjiptd17RPiYN917QHiI+d17e7h9u517QfizPZ17QPiof517QLigwF/7Y3rRAl+7ZDrCRF97ZDr0xh+7avrgyB+7cPrNyh+7cvr5y9/7dnrkTd/7eTrNj9/7eDr3EZ/7d3rfU5/7dDrIFZ+7cnru11+7cLrW2V+7bjr+mx+7b7rm3R+7b3rQHx+7cjr4IN/7drrfouA7e/rHJOB7fvrupqC7QHsWKKC7QLs+amC7QHsmbGC7f7rOrmB7fbr4MCA7efrish/7djrOdB+7cXr4dd+7bHrk9997ZjrTud87YnrDe987X3r1fZ87W7rsP6A7WrrlwF17ST1TAl17UL1DBF17SH1uxh17Tj1hCB17Wz1LCh17WP14S917Xf1jTd17Yz1OT917Yj1z0Z17Yb1ik517Xb1GVZ17Xr1ul117XX1W2V17WD1+2x17Xb1p3R17Wb1Q3x17XL14YN17Yb1fot17Zb1G5N17aD1uJp17aX1XqJ17aL1/Kl17aH1nLF17Z71Prl17Zb14sB17Yb1sch17Xv1X9B17XL1Cth17Wf1ud917T/1bOd17Sv1LO917Rv16/Z17QP1nf517en0fAFw0vr6Lgnu0fr66BCR0fr6ohhK0fr6WyAS0fr6Eyjq0Pr6yC/R0Pr6ejfH0Pr6KT/K0Pr61kbV0Pr6fk7g0Pr6Ilb00Pr6xV0U0fr6Z2Uk0fr6CW0m0fr6q3QP0fr6Snzr0Pr66IPZ0Pr6iYva0Pr6LJPV0Pr6z5rJ0Pr6c6LB0Pr6GKrA0Pr6vrHF0Pr6aLnS0Pr6FcHm0Pr6xsj60Pr6edAN0fr6Ldgi0fr649860fr6nOdW0fr6Vu960fr6Evez0fr6wv4/0vr6QwFptPr6BQncs/r6xxBzs/r6hxgis/r6RSDlsvr6Aii4svr6vC+bsvr6czeOsvr6Jz+Usvr610afsgL7hE6jsvr6LVa0svr6013fsvr6c2UCs4H7EW0Ps5j7r3TYsvr6Unypsvr69oOVsvr6mougsvr6OJO9spf72pqZsiP7hKKMsvr6LKqJsvr60rGfsk37e7mesvr6KcGysvr628jIsvz6kNDfsvr6SNj1svr6AuAOs/r6v+cts/r6f+9Ps/r6QveDs/r6Bv8AtPr6DAFqlvr62AjYlfr6ohBklfr6ahgKlfr6LyDHlPr68ieVlPr6sy91lPr6cjdmlPr6LT9rlPr63kaKlLv7i053lPr6PlaElPr68F23lPr6eWUJlan8JG0Tlcj8p3SylPr6VXx5lPr6BYRklPr6tYt2lPr6P5O9lLD86JqSlPr7jqJtlPr6QaphlPr64rGLlCr8hbl5lPr6O8GNlPr67ci2lKb7pdDMlIz7XtjYlPr6HeDxlPr63+cXlUr7pO80lfr6cPdolfr6PP/Xlfr61gCLePr6qgj0d/r6fRB5d/r6TBgYd/r6GSDPdvr65Ceadvr6rS93dvr6dDdodvr6Oz9tdvr66EaWdl78kk52dvr6VFaEdvr6GF6+dvr6d2Urd6H9O20rd7f9lXS2dvr6VHx4dvr6E4Ridvr61Yt5dvr6QJPLdn/9/pq1dtv8kKJ7dvr6U6pndvr677GLdrv8i7l6dvr6T8GRdvr6+cjKdlD8vNDgdiz8btjhdvr6NeD6dvr6+ectd7D7wu9Ed/r6lvdzd/r6af/Pd/r6oADLWvr6fAgxWvr6VhCyWfr6LhhLWfr6AyD9WPr61ifFWPr6qC+iWPr6eTeUWPr6Sz+bWPr68UbGWNj8mk6gWBT7a1a1WPr6QF7xWPr6dWVrWVj+Tm1mWWT+fnTgWPr6UXynWPr6H4SSWPr684umWPr6Q5P7WA3+Fpv3WJf9i6K1WPr6XaqbWPr6+bGwWAz9k7mmWPr6ZcHAWPr6A8kBWeT809AZWcH8edgTWfr6S+AsWfr6D+hnWRX81+98Wfr6s/ejWfr6jf/rWfr6agAsPfr6TgiQPPr6MBANPPr6EBijO/r67h9SO/r6yScXO/r6pC/0Ovr6fjfoOvr6Wj/zOvr6+EYdOzX9p073OlP7gVYSO/r6Y15NOw37dGXSO+f+Wm3LO/D+bXQ0Ox77THwBO/r6KITtOvr6CIz8OhD7SZNXO3b+K5taOyH+gqIWO/r6Yar4Ovr6/7EDOzj9nLn7Ovr6e8EaO/r6C8lcO1n96dB2Ozz9gdhrO/r6XeCFO/r6IejFO2z85O/ZO/r6xPcBPPr6qf8rPPr6NQCuH/r6IAgRH/r6CxCMHvr68xcfHvr62R/LHfr6vSePHfr6oS9rHfr6gzdjHfr6aD9wHfr6/UaZHYH9uE53HbD7lVaSHfr6gF7PHTf7cmVdHmT/Y21YHnT/YHSwHV77R3x+Hfr6LIRtHfr6Fox7HTz7TpPbHdL+PJvhHYz+dqKWHfv6Yap5Hfr6BLJ/HVL9p7l3HQf7kcGZHfr6E8ncHbP9/tD1HZr9h9jpHfr6buADHvr6L+hFHrb87u9UHvr60Pd9Hvr6qv+bHvr6AABUAvr69Ae2Afr65g8uAfr61he/APr6xB9pAPr6sCcrAPr6nC8HAPr6hzcAAPr6dD8XAPr6AEc/AMb9zk4cACr8p1Y1APr6m157AGT7b2UTAeH/a20QAf//VHRYAKr7QXwcAPr6MIQPAPr6IYwmAG37UZOLADD/S5uSAPL+bKI8AA37YKoiAPr6CLInAG/9srkZABn7pcE+APr6G8mEAP/9ENGdAOr9jdiKAPr6f+CnAPr6PujpAPj89u/yAPr62fcRAfr6qv83Afr6',
  '9x7.5x3:24x24': '576,-0.3401646614074707,0.10502637922763824,-3.4779999256134033,0.000023715032395758455,0.0000075990840209433565,0.00002195809465383441|/QKk8wAASA6k8wAAtxmk8wAAHyWk8wAAfzCk8wAA1Tuk8wAA9Uak8yYA6FGk8wAAZlyk8wAA+Wal8wAApXGl8wAAdHyk8wAArYa08wAAM5Gk8wAALZyl8wAACqel8wAAybGk8wAACb2k8wAAWMik8wAA/dOk8wAAb9+k8wAAzeqv8wAAJvak8wAA//8K3wAADQOk80kNTA6k8wcNuRmk89gMISWk8xcNiTCk8xwN2Tuk80oNyUak83INlVGk81YNSFyl814NBGel80kN4HGk8xgNRXyk81ENv4b//ygNAJGk89sM3Zuk8/YMDqel80MNJLKk81ENKL2k81ENhMik82ININSk84wNlN+k85AN9eqy84QNYvak81gN//9W3l8NIgOk89Majw6k86sa0Bmk85YaNCWk87YamzCk89QawDuk8/kas0ak8/wadFGl8wgbQVyl8wAbKGek8+YalnGk8/8a+3uM/+gaNIak82Ia7pCk838aApym88ga/aal898a3rGk898aKr2k8/gatcik8xUbS9Sk80Abw9+l80obLOu180EbpPak8+8a//+33RUbWQOk83MonQ6k81Mo/Bmk81soVSWk81conTCk82soyjuk86AojUak850oc1Gl86soalyk86EoJWek83woUXE4/sMolHuk8zYoOoak8zsoH5Gn83Mo/5ul84Ioz6ak83co67Gk84coT72k86Io0sik87wocdSk8/ko69+l8wspV+u48wUp3Pak888o//9C3eIomwOk8+c1CQ+k8ws2KBqk8/o1hSWk8/01qzCk8/41vDuk8zA2qEak81A2W1Gl81k2Elyl83M2vWak8zY2QnHV8042s3uk8zs2eIam81U2MJGl81o21Zuk8yk26qak8z02F7Kk80Y2hb2k8182/8ik83k2ldSk87c2CeCl89o2aOu589o24Pak86g2//8L3cg2wAOk879D6g6k87BDRxqk86RDiyWk84ZDmTCk84hDrTuk87tDlkak89xDQVGk8w9E7lul80pEo2ak80hEVHGk8x9E1nuk80NEkIal81JEOJGk8zREFZyk8yFEFqek8wtEUrKk8xhErr2k8yNEH8mk8zJEnNSk82NEHeCl87tEceu688ZE2fak84dE//8L3cJElQOk83xRAQ+k81dRPhqk815RSiWk84ZRXTCk84FRVTuk861RSEak89BRD1Gk8/lRx1uk8y1ShWak8w1SKnGk81xS3nuk81lSjYak8zRSYZGk8ztSTpyk8yBSX6ek8xVSkbKk8wxS5L2k8xFSRsmk8xJStdSk80RSL+Cl87BSfuu888VS4/ak851S//8G3c1SwwOk8zBf9Q6k80tfARqk83RfCiWk84xfATCk87Ff+jqk881f6kWk8+xfxFCk8yBgnFuk8zJgZ2ak80RgCHGk821gu3uk805gk4ak81FgfpGk80tgd5yk8ypgkKek8xlgzbKk8yVgFb6k8xhgasmk8yJg09Sk81dgOOCl87tgheu8889g7fak87lg//8B3eFgZAOk8ydtfg6k835tpBmk84NtniSk871tnS+k89JtmDqk8/NtkUWk8wZug1Ck8yFuVFuk819uOGak81Bu7XCk85Nus3uk825uoIak825ulZGk81Zum5yk8zZuxKek80hu+rKk8zduQb6k80tujsmk805u3NSk82ZuPOCl89Nuhuu98+du5fak87lu//8m3f5u8AKk8097FA6k8557Khmk88Z7NCSk8+V7OC+k8wF8Mzqk8yh8LEWk8018IlCk83J8DVuk86N8+WWk84B80HCk87l8snuk86N8qIak85F8qZGk86l8v5yk83t86aek83N8HLOk82h8Xb6k82l8ocmk84F89NSk86Z8PuCl8/V8g+u98wt93fak8+p8//9h3SR9hgKk85KJqg2k892Jxhik8/+J1COk8x+K3C6k8z2K3Tmk82CK2kSk84WK1k+k86KK0Fqk88GKxWWk89aKuXCk8+WKqHuk89+KrYak89KKuJGk87uKzpyk86iK+6ek85WKL7Ok87mKbb6k86+Kqsmk86eK89Sk88KKOOCl8x+LeOu88zaLy/ak8yeL//+v3VCLNgKk8/+XWg2k8yyYdBik8yqYhCOk80yYjC6k846YmDmk87KYmUSk88KYn0+k8+yYn1qk8wqZoWWk8wyZoXCk8waZnnuk8/+Ysoak8xSZzJGk8wiZ7Jyk8/eYEaik8+WYPLOk89qYdL6k8/uYrcmk8/uY7NSk8xKZKOCl81SZauu782yZsvak82OZ//8M3n+ZBwKk83qmJQ2k842mQRik86qmUyOk88umZC6k8+emazmk8xOnc0Sk8zOne0+k80yng1qk82SnimWk83mnmHCk84Snp3uk83qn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',
};
/* La letra a mano de los papeles: Caveat (© 2014 The Caveat Project Authors, github.com/googlefonts/caveat, licencia OFL 1.1), con los signos del
   castellano y los gruesos de 600 a 700. Va aquí dentro porque traerla de la web eran dos viajes más, y en Windows, con la tarjeta compilando
   sombreadores, llegaba tarde: los papeles se pintaban con una letra del sistema y la página esperaba tres segundos a que se la diera.
   La saca pruebas/letras/letra-a-mano.py. */
const LETRA_A_MANO = 'd09GMgABAAAAAOAYABIAAAABzvQAAN+rAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGnAb+lAclHI/SFZBUoIBBmA/U1RBVCoAgzovLhEICoP+fILtUjCB9UABNgIkA4dKC4NqAAQgBYJ+ByBbIINRI5s71DJ13rYNkZ6qDM6iA7HbgWufn3h11YEYdAdcKeRfpxT//4lJZYxtN/cDEqSClbVAMt0jEjznXAq2WkqpTzT0ZLxUhLr3A3mPTfyU2bS6U6eQNaZfGO40rYCaqcV6xHtBUF6nmx3tND6HWdeXeoovO0uUtguJK00jJxKEgkaDhv2RrBs3fiIXSTSm3Ngh6+bg9o/ujzl+PC+jlxxwR7gLPYUpIUHkQuICkYwv61oHJnJ9wEiW7ciVJ9/haW7/dvduzVixQa+IkrHBBr2GFhjRUiVSYVBiFAhGI6ComKgYGIAY0RgR3/gSfD/G7/fIRTQUTRoJzUMhiUroJLEUqXiDSGK62f+Rd/n/j4N17qM0CyNNMPDAYFF2/tB+/m6mZ89se2ITs4ZoJxQySTREL4VSCZFEw9sXBTS8Bn9SmYTD5eMRfQH8/3027f+e7b3bM1zpEvMGISkWL05VJ3HeOK1/ZFWFX5XH95+GZW/jbbIFW4Bs3DEGbHBMN9jQwe87Pc7u2O9N03JfrWt0mE0hXjdrb0fUFbj+qgIIWnQACXSDNvutWmJLmhBCz3qxrYpWUoPCMCusyqny/p4erbWVmVmTv0c8WSmQTVKgaeITqREKMRGayVkAaDlR6d/p3QgYHSBcThZQAFkbWxpaa+HJk3gjQxStJGqjNLH//p8QlRUfszMdWdd2MV8oAFqA8AAmW9p/nWvn2svf99PMfp39vJ2n5nQxV3PVhhCIBIEEwoYEjPCS2P3itNOJ37j/j4z23c+GIOXXeu+cO2sIC0naBgo739TqEySlntld+85cjvIfxyDVf3xEDoLMle/VLYkHgAfct/Z6s3M/QESKQag4VAgKXSp8XV9t/MHuDOLp1L5LNmcwD9FQ0T354Po5fPx4eSUyEhn50hIpOSmJtJz9q+Z/oaquAUCyJX0zzriXBBPkezYJBbb0ZnyQbRZvmI1RNwnVlIbtXMtLzEzLzoL+mziGt//9sPNtPYFxVbbOvmszdiYpwQJpYCMXkjWxNaLwUGNqxIScFBf7swnk4ecm7Qadanntd2ELjAdUYjQ4E6/ujayMy83dfTzpmx5v9iBzk7UFgv//X/vM/p2bsLphC+gahInyMabrdnX+On1T6wXopUJUAVTAQ6BR6Fl+HIGKzLQaS86MkH5k4Olb9r5072uVQ147Mwv5Cxqw2f8zNGNvempUv7e3XmuVX1JEThn5nOlZgd5xZgkQEep0uAk0NoIGFPr/X/tW75v31r2Jl2KadkMRDXlm1kbWzNrf2fWkmg1pkMwl0UlZNHViJ3EogUzNpGalUwqlY5VZqdt7fyTuKR+wQE+op0fDPCrhWHSsnqyev9nqOWC2Z++x7Dkw9noeiL3ZQ2C/5x5iFkIpk1L51D1QNwv1SyGUR3iw4Js0GTQtwqTv0f//0ky3v8AZC005oDk6MshxIB05jpR8vNh7uUTd9z6K9d4vgPi/AA6rCgxVmMCq7jEJtBKa0mlKDq1Mh5h2IXcrhLTyeGUt7bMPcbHeGMqT6GeXFnr8iYiIOtvs/Xb8pW6pjxCCiMggku3Xelr1KtK91+usVaMqKiJqTPb6VgQILJfnCa1sfreXu2U4a8w004oNaEnwyt296HuZ1T+3XKmcM1u6ZY1jCiQQgv7/PlL9npxqJ/c9qUqVLclb2hQYYADtZRF19dzTG9O3KJRRWkjTxE3sLUuy7GMXgAMAFbArgg4HuR8iwCGtKpPRdmMWbsXK+QQeJ94Tpfgk6Z4p07Pler4in6LCq1R5jdrJOABw0JAXYgp34VRZMbCE7NoTGg3Mf/WKYmAOQexJMHIA+u99oTq06Nbim1Hu6xAnMjhR7BPkYLuftGvQxrSGfMr2grmGOoz5Gf7kqwxULovNEl0hs9Nmk2EG47mkivuavpKUSKRSdNKfRvNhN3iKteFeW3lZ+GGPEQ9Ct/VCgg/ejeEzQYR2OtbAj7Rg9yaDMZ4P8SW+lRXsDQSh4D24hXIoYyYrqSp0lFgnzECg0wlPG4cJqIJrbulDuiSPRhTUACd3higkHlSBnxkbCG5qZ4UiFmdFbIrwOBLJcS0KcnFeCSr6Nb/mNU+y0pJ1CIr4Lc3jLG+oOeaU0FDGhclKNf6FJi40lZKq1S7xUfdhWCNuO2J1ahqIZk5hcuVPszHe0R6Hjbg5I0yrm3S067TA1D7eC+P/JhQ3YtpioOH901JT7NvEnN4cka7BWUg/6Tp0nIkA8deTW8hG26PZ2VQf5WyrprxMXK80axKLx1CjkRYCXVSf0pkJDWrMGtD8kPcV4U9Y1b459DPsu2VuxqrUnPZlHZtEqKRGteFM0w+dbpLMbN/L3EOBc0irojqez3Qcc1cAB2gxEdg1CIgDUk5dYa0cIAcRtKkboWnu31REpSqnAHc00ZxtAXt0uaVtFRIqS0qnTqe41DvkY4sZEGNayKOYxIFoiU29dR1+PpzBOEjQnwOpdB8aeakGt8LOV9W8JEhBqw1jPEddfKGamHXjyxi1jxmol24ws30jdRs7cD4oKSjPqBsYHda5CjbgDF1aSl1J8K4sB1WsykeuocFNEWlXVwzE79YdnzOg60kgUcmtskVO6FdEtVpnmKVEHQ2lkdYSnotdBojhElVBFgFceEgj2+gY2ccZKwzROcyWQpmlCk1RTLLK1CN0gjGzjiGiygJOtnFPyQeCvT3hBYJcz6dJUSl5aYjRj5m50BynyY54QrjwktNmaB4X67JJqFNJ3Qn0oLXQeE4KZJOTc/Vbdb1vv7f/jBf8P0uAFsIYMETCwETFxkbDYcaQJQ0jOnF8JEgWLlW6KFlyxMrb5wkK328nmaxslCr9zRlM4OZbBm4aYbYSWRjlPOIeXEameDEvUZytLr34ojFECW+JjszXphQ2ULkH1ApKJt9ttCYCp6zi7IWLdBUpizkTgizUJSlnWdJCIZjmA+uGUhibwx5PyCoX2LYkL3osgcKclIBkZtNt1cKFO/JUjhA8SZ8NaMiLtRwNDCJO159IGtTYSu1FwUpdIivPSssdshKGskyzYpYzCthqg4zWIwYbZa4m7VqBlX7KFlvtn47yRQ56gsAFFQlnIi0Jmyzlteuky8bQKeauJzVlt+RSeFQ8dzGicXZ6sqAk6q8lwxt5AwkbPeQAWFbJsjYoDYNrh83zvzRuJsrkVHwBKmfmnoQBkYvHNMs+zxvjP3XSdpXYNqpIdX6FiXM4y8ZyQPjlSIdqrUKG+PWwrWG1P61xSo4cXRg7NH7eU+bGfkMabdobRvNf4XZsNFZizdNGrEnBpiEzVzCneDpkky0O09HhJL2s9Ob0Rfpu+Wn/jm9vqLulCYRmfXS9NlT82RTaxI4t56IE+Lm8vMOPRx+bDaJQtnfD5GkixsHL5XxjhDR3dCNFe+I7ctHHZ2YgoOUeSx1h9T4amTlveB2NIAd+yU30o5Vq88ZK81NDSxEgoAPhuWSgJuzk9xTrNcf2NzbMxtJM374rivpL/Em+TE01Q65ywbaCmW1CwDMdPQqARpaQYTbragqZdzz1TCmIGAg+PjnVJZWsiKHlfBR990bjTce6eXEu9LPw6RbPEjbYxcUdYwq3SctQuwzLGwfP6lJPNrBCwkhESLDOTDLO4H1IzqWU7w4k9BBojb0nKkUOS0hGj6pFLM4OdH1cEJFCW8FwHxXQbE4KDBjflETMVNkS0omaZ4vc32RuAwdik7PeZvWhHWLhPJFc6zvPaIPyccolOw7ab5uxSAz9RXYmWKx09n9hBI5+Y9So/EqlXD8Wy2AjMr7JxvP+qwOaWbrHZh3c4vS1cP6WhYRBnPEFIMo67pS9CRf4zuKYvgmJsN4U+0Zvz2tmfGw2Y8tfIn+/N+AY+7F6D292MRreWfasMGAXRbgNkYnnpjaM0i+pCs7olxpXHHXP4sPwINPjYBW/LwdchJKo2oqj/wKZdWWU7gs7ZC563ugVAoR7B+XTREiObhap4lBCM+CKPYr9ibp2oEOYfXMZLKyvpLZbWs/bE1lOBSFYjeSoC4eJEFRDXc+eGCOOFNH0r2qnfBvNQEqiAuZAx0aONSUbr2ZPNZ4SLTBCxPojyLKE74lOYsaW3BTvW105uN4It48zbxYjp7+vo018SffOKir1KsD1SXVuPBRm6N9+vmCwQK0s4LzdUp0TTKwSazEJZORGk/0uXJ9YDvKWB7FndmqI4pHKwrVAo0zq2xVvKl96fjNCBUs1gUJVHtUEaqOXQ/f0FvQH0WjQk2cy13ktoCWzoc2WLW037LCrPTjjgkvdBJ541gu88U5z+1WE4StGA+NRCguNoxiMjTBMGnjSLx74aK2y/2BQEcIxkqTWIlYqqNGuCEZ3GD5q385Hd9kMOUDjYLW0ES8R8plVKfco0tDxIKajUeY9m+0qWxkPEbE4ioQ9l0MbaQbm0vzRg0hpPAYNTQdEKk9ncMHl8tVhaKh/HKf1Q0rMDkJmH0gYERCjJrdjab41GaQxA+XCeceTqWSpzgRISadzVz6sU1N2nSH1xILH9Wb46nMhNKsaQBlrBeLhBiFsrR2/LEoo35FJxWGQjSHwLfvhBrGKyqhxaGILS84vdJ4nxq8vdxchVvD4o7Xxiy3HyvnmcLD6a4QhjEROCTMlxmB+WYrO+kVz5bRMPreha5aBcprWitmHOTStcf1sVozcmeRlscnCwxCG0x8P25mY169mMME8yQL4uCk38SBiZChRoZZmndRCZrQ52IIGOocV7WOZSUBJ9OnULmWisqTy8FUqrPwnTWUZpQEQZw1A9ngH8HH8PmKOkv9AAg8o67lSjm4XdOpvICqgGL+2ic5c3rdnFTEZuEpSC3aKfTVnsw4gtv0y8haxiyQ4811AVgh/ntBGly8vw1bA87do/rclv01fs/+VKVuRBM9xSbim4L7Bp+2jBBhsj9m4TtbPpsBoOGoi+K1feW1Mw8GNVVsWETFiSErCVLx6mYg6eNfBclDqWwMmjcUugtBewEa+8iFB2TVWHJbVJ5u8A3wasrI+LYYuDNJLM5vMIgpAWQmX1+eu/8tDZd5NAU9g5t9M5K8VmlfzgTlW0vUGa4KulVGULAcqUmUEQhOP6OEEzJeWDnKypzlkzWGlFUnaOmntYcHXSfKZL3S1Nz7k3pay/FuqlDYTTp26nLoDvQykwUEZquCNGL8JQIF5nB0bu+V9bjjPodIRHJcTpiPf9yoMAQRYPHX6LPlK34P0o/zr/9ZJXrIA4qofA+oeLCkXBShYF6IK6SBPw50vlY0lx0jj1aEWG4BhXXBnTCpUPRg7UE8YgOBPEZhcJ5BVDu4YE5Ad/m3gRv8lKLbNqrHkusU2XTTm/UpkewKkiLLDi6yyhhWKIQX5EY6q10d3UiaEc/aafFAcKplVgAxnku7kUK1h2e/HKPYWS23XGW2br9R8NJ7DlxRodwjFbA4xlCGxTX8S8n5X8krS0/CLv14caWeIEJpvs0A89fq1kkje8ZebTTsb1HxZTI6KcjXAFWa4WsrzvXVP/S3DliKdJ7u07OYLJRayrBTFAFQH6doFOlhZAt9yU1PFnN4dqBVIRic1XaxEOgIiFmrIwvlVxhalB/pbMzFv7MVaaDlENall2b1dMVEbuce5UMnI2p/OVp7RRG0QtHJYnsyTzgMXWiCsFhUCGGUiZjMYI93v5rws0wIUDOpC6jFEZUuRU8CCceJMkmtPaEuwgQadjmGrQ8iEMfBQEgYARRSXVFgWAEXELmuyyw9tRkO4TO9R9jcYw7pAqHsDrmrpSEG30Z1cF/kCDVBwXYTF0BfBOtk0LncBSBBaMOs8FXygysmJGF0AEL7P62aFwV0ObAaH6sigZ3RP4midiz8VDQdXIOiVCfK0cj0GIcQzOt18tOqZfPmZ9ZTEp0cm8CPFtMkEfAnGoRdph17Hp5BpLZBA0prGKNMzfS723/iPy9lv1H3GVM2F10LDXvOJqLpZePQNASgL6GaJvR/TffNpkkeiKqm73QIfCJrF9m/mhaWoWm326ms2pmvTZzNPjxtx6jmaRGvRdPnd/mBDTZIKbeygKfq19u2aLjHWt8jp4+1SCLVxdxQf0Xp3XaJQYpHLJdzv37xjjTgMh22ndCEM9DtdPF71Tiu1kGhgY/KsZ/ZnjuZearfRfOlgpMPA0XCcE+UpD/DixbJ1nrTp+elWT3H97d1QxC4lZFmCTmlZi/VZVoGGSmc9XNey8qxE9esziDFIMA2J2jcS7zp7iGisMMebSwJPKu2WSkSAN/Oj9cMCztNWDb43U6qktVRpzGLgXNiFxiI3P9WVQr3NYZ8Rb2jUjvq+i/o+8XH7ntGNNkM11VksKdvtXHrkK9qv7pKHE2BklPjQWY8sVg4Zqfnjyh3bpGy/oRlfEAtr+9YlAYTOis/gHuDW4mTWVS2vvFkRpyWlQb0yEnLdoV2pDHn4ccmRXB5Ona5S+YUKUzvE5SIhhzOqO96o6lLV1lSRtZnxVV/TgqZfaGmk1kKz0uTZz5x37qZ5d6+dJR4Ol8tDePHFYbm8ePqnh4F56t04zL6cOfVsaYb+85e07YOsW2y50fj4jwHucbiKO9utDFM12nu7tJq/RvH/T+mJdDEPwNZyuwgdSzyE47ixIsgZsaDyoFOlbeJQYZMBH/UdfKHM1SayXkUO/uk2NkrakuVyd5H1PXLwL71i02W25KEOmmZObyi18IqOegWSLcnQ7vgGEWm53QOzS4NVKCVkycPhy5/s8hl9U/pboOvypAcO/75/Sp4s/Sk6L4YlHI4sw5HDypXIZQgrwwOMnNvzt2HPm5WQyJHK9E7uADpmy3nK/QtxW6eGsrd/l+9tZtE5S+skOrdMXDL1gHYmCaguKnp8KIRhGAYYhmW6gywr4TLtnIPlysSQYUSWAFdGhnAZwjAyIhty3WIyrSjD4K1+wS5Qhh1oKtWebchsax0eWqPAgiaaUxupPdAxoQqp9LZ5b3rv2XuIHmaWZjHhi6hIy2KFVdaO16lXWooPLT2llFJFytI5VtprA7S9Q0wfeFh6XGCXXldYbQSllNJ1x379XI+YUzWXTgADhZi/a6stkp9ngUXBXJxsG7IJnVzjBTV81gRnSQBJY6NsDWx5vB6Gkfo0TCAoEaEbAEQZgYBEgG4AAGUEAhIRJACAxbNW+9ASgTtnvA96Wql4m1VFRmZpdyIxPjJpJZ42yA/cUCSUc9asaHm5sqCnjT92JyJ7Ec7E48g7iyV+hAiChMgCoiCXEEGQEFlAfLMQIggS0l3EAFU4c+UKeWineSgbqjG6tGmkc7ZVLZa4eslpoLpNyUeZnKqAZZUKNNs3/oTWiwwIKqohOHOVQboR27TR40cphCqahYjjpRk9dmnXKrbNKYnzY1EgEBHMQrunBZe528g45jmvtOCvY9G60VHU7dwRw/pMbaPHVIOzYhI6KmWMWidpDPW2illJ2TaiHZcR9ft2bu8tNK1b+aqW+zdwlOd9r7jgLY411v0tY8Y13o74670004DWRmfjoFHXeBuaPRAxqO0DtE58Fr9aKBwAyIw5fZE66H48GHriWFFF9b+dn5sOQn9TMotAFAaNKqGi7/07RZJl2Q+APXA7t0fzwJGzwg2XAVzSwJVvb+2eP3oQoZdlLcCD5IHdf7+45bEl7dInT+WDqqm29uioQcREcSguZERm5dcio5tquIu6dShGcozH56zJ+cUrWd2qj93VB0fN6EyIcLIr91RoZTQR8vpavx87x7mviZ8gAwL6IRI+PipopYwsSnJa17eRkTGmrpwRxA0b6+iRF566B/8P5WiEHdOyHdfzg7BSrdUbzVa70+31B8PRePLEtGzH9fwgjOIkzfKirOqm7fphBHwBTmfzBQQjKIYTJEUzLMcLoiQrqqZP82K5Wm+2u/3heDpfrrf74/l6f76/vxBD4frXPU05I8v0ysuA5jypOgncjM13UIHpm6fw2fTBvOvwbWRYdsGWAuDryCBDpukWu/zqooG69oG69tVFa2vgAzX81ZHRqj5Uquvwerox4WvjQnVtdH1tHKzp3fmP0Z5+9nWmkzMBfzOv86pE9pwQbllEw9NQsYhP8LeMn+NnUcX0hHBLH+yDtVJWBvzN3u4tL2k5IbxhCIYgv/au1L9OxajIpffng0tYF1atqSnEC1iD2OeRRxBIF3Ak4nlOhdvTobtDJXcylg9k1t1GsEces/H4br3GPhvYPLPNwT492PC42+HYJ5Mu7worGvZI4iOJkK+w/Ip9/HlEcUK530vxPPbD7anc76lyJ9r4QKy9X154nqZweyr3iyd3YpAPJtitxPMogtuV7BrkTmh4f0Q9wacf9jH3kbmZ2nEmkH04IMUnBg9rFM89hdvT4Ye1Ue44yAecepgZeB4quF2Znulk7x4bNg/zCPba2Gh7mN3Yy+GjFenHFPS4GnzbyNT7lvN7hvB1pE7UxtpaA7W/oVG+D1NnuiazLVyaHidZukJl04VsOXIlv46DR/lqhRAWVm8aAGZohGo2C94cC1As0oHe5yI2bsfBnYhdQrbGg88mvARJniotvjxt+IFkstLxukq1jsKciBxfyl6Eb3AOU7ckeFe/wo2AODM1M7MyodmYndl/fS4QxkbEKfn1idIzQtcjldUodbjedI/W5DFme6yFHqfT4y33BKs9Ubcn2TQ52Xa7pRh/f6Yzw0NJxI2jzCoklGNsHc/RCVydSO4kvk6mdAqtU4W4gcikcTJDoxvbjM3MLLCc8W6id55c1MSMzNjMjDdY86PoX0VFw5lOMLFQEdxF2bxMYRoLtBALs3CLpuPTM0mQ2CiphVukRVucJWTqNFim5Vi+FX9buSWWqbHCqvHkNdabrkffzc12m+1PubsfRb/Pdk+1y9MNeI7d10vtgAbOnZfxUs8OWM62ysc4RsT9iBMbKZ4Pg6HIZv/xC0MAlGXB8m1pHhlWo6ZlmmVLucxIg90yEiL5HWZjc7eLLNYxf7N07d5Ks5edwzaLqQzGGwDGpow3tHjkbqILQMj6cYdJfAR+GwDUXtTfKC0Yxns7seEF26P1PrwpXD7uXmaoTB5UjTwxi2ffNzaH3DmTV5FbRKpoJXKITmQ5ZbOh1dJhbFT32wMPZMyFp+nW67fPkKNGnHbeZVfddMc9j7zyzidf/PJnA2OIhmo4/+vypIt5raMtLjtoQQ3BUDJbgSDMUUxjK1PZ7/ylqkK0yjWuXrFq7XWbNcD42+AkWMMZF6Bo8c7J+SD20OLWjzvhnFMeeem18667YdhjY2477aJjLnjuqWfOeAUH/c/3mUSkv2FTaYDG0Bm3z8bBZcyEKbOf5Od5f/Hqelw14pq3LvksToJESZKlmiRNuizZclwUFe6v2BQlSpWpVKX6b1+dymVvXPHCHnfsddctNz9kJMJpmiNrmbYk5o7pYBEOLhMScL2qmP8MgdJX8bhPAnsVYz+KSX9KYBR1VQKAQT4QIRzC9cWlPBbRLb1lezm0kQDZsm1FCIPws9StiPRKyMDIoALiDCTSmn0sIGBjdO45UiUScrjI+5GP+6L2g6NuMSIzaB8ZHIkvwM8rUp0IYdqyS9oIKE0I4SR2AwFisVgIBcRVAjdotHn8zxjLdLw0fuySshkRnRlZGr5DYWeeyD6a7yLguHCNK+UOmZOag5RuFjFpZipLfnKAfeWGyMVZJdMyN00N8q4I9sl1rCzPWNjaMasmTTjNLiHAt7i6fuaCeF1w3OWZMQGTuBGKFcLStAbdqlJ9o5xRGCZnutKbNcxsEUvkQ80IKIy3ZSTRPWk+2clq8aQYb16UzCSImaxl6Yyio80zjJlBhh4coc+qWCfzJI4ry9pLGRHgOdVKJpME6bhagSZayyycxNVbMBS0OlZcktqWqWIGmfjEVThpi8PjZessuy1NWess41rMmM1xR3wZrsae7rqihJTEOOtyvbmZl1ntRBaVyqdSqWpem8g7TNUnFiQbC0MtsopLOwPDrSyMXV3FYiuW6XM6xpaWJibll2aXELot3bbDLJVLn2jDZLFsWUwm27besIaWmZRVmFRTnxVfT40P+w98DHT62tR2wFhUu1hf107OVGlqeUScXAmtpVRkoNyfs6Bu+WTfdu/Po1UWShnAqib2WzWSA/PeDIghhB8cHEikoM2V4ZVuNc7Tq9tEM1o+WvPJrOkePxmfQfR0g3xye930faFOsVOH35MUQyYkJOfkMJSsfHq2ffMSQfUASJd/FpkVyP8PQYaIYREke9BCZi4qRbeXbuIs/SwAUBAU8wVYGlkqqxd+c10mJ2nYlfigTw9blz/Ph2MxJFfbCD03SLQ+lS5kAUGyxotWAIEh2FovzOYzmNei0iRQbAIITE8uTn0oyJe4I5pRv4zUzOWDE6eI/nZHohjSTt2j0ddk9aKPaK6o4Vmuau2WMQE0os8Su9jiZ5P449h2RdPyZ7mBGHmbBUHkR4dKf3an64kc7SIAgaFvJtYCMu+gynXNVHlzIdoaur/B8P/aau436dRFtwcUAbVoyKKXUTVk5EDURCwHkMILw53UzYIDhxaVHSuizETKG4feF0pBgcyu7Fc/gKiiKCgUd/tF9MZLVLFpLNkcElcX99+0f9Hdwd5dZALK1WRSqDJEzgN1mk6nLoYiWDR0yrsdSCga6v4FAAJBtPZ2sk/6OH05aCLDwXo+hHMmfUYMwJAYTjTFvQv7LAmQvEdPCmT/Gkr1JEGerkbw0NV2joGzxm529f0XeT4qVI+bkmU6C6DGdrRJn+zb9urt9fxyqU9tN7A9iyd62Ff6aNf6puqPZ/LWYkJ9bSoaQrDE9HquK+QB4THjzht04Dwrrvb7Z0d08KBUSqSwPvrFzNPrw+hfT6IDnTYFm8TE+sYagCC5YY7ZlWMPoU5RTQr1QwsqIm6Xcf8+le1Ue2Notj82QH+FU+nvIO+Lvlg/dXhyajHRnP80ZStmPaUDaWc+gtkfvhexH72xoEBCcH/3+P0jMws2KRAE79uewpKJZtOk5fCnVy8GFCJNn1d94RIv67vLF1MNk0l3QrpPJaaiqevaLlMXpE7aUKM2sI7yIar64sCfl7YCWIGeoSFIzPoGQZSANo9E4ZlSoU5CcRjgLnLFyvDS0Umx7hisG2DJmReIvf+TTQr1ntjkSmhZroU2Ub445mZMNDFcag/OsXBzc7k0kzVVSI4QD09U//wkbyWvSYsWMgiSQhri7TFkge8dAMIYFkP898VfEuJZ/8KhqMet1igcjjEQIpcFCll8oDxaDY7RyC9jfQUN0McOAFxr9PqEk7RUODMjo5sqLRvVVJgq9wff4e4/aOcY6dIOCDSQgEUVe8uDePOI5BBNxrjtVvsHWz/m5fslIoSlxs5ujzRQShbacbEWh8lq55VT99SJOa7JZVZHFJzaWtpTEMsv+wZkkvHi7x43teAGbcxDorZi+a+h1sucljvXDeHm55jcXBLNmcfBGzceTL4Xw9Ubu6bC6TXR0lzaBTC7cPfz+0fE1jbJvvWMdza7tlWr21fp0/Ff+REdl3xjb78zZneW9yK9uveb9ECUgnn5zO3pLziYDb12xvfOlD7aYTmSzeVa3Z5OyzHs7MFNzNIHoc2MFW1s2xCeNIkXqf0g9OC1TiQB8ibHHEc3J+lBLDxS+bTS+2ayQ7VUc8WJFwKc0Ssk40cTAybr3k2CvG6zyb6FqLGJ8jpSndj8Mq3f3IdDHoBYNHZnQwyGkO/N/xtJbKddkwtqLCH1BFXO5Y1v7y0jz1g6YerjJHZHMxgrFs8JOrp967mT+ueWFfdHjk6IA+KCHpON2TES22uum4eDpba8F9qZUKToQlN11mIr5TAD06BRSkfPt5P5nL/85PF+d3UmpycZU/5WYSvIw6vxy2q+8oWf/3L3k7r8s6cwyf81v8B8upz2qTzmi75nDZvYdZPXhxyCWObP6eJ7Si988azMVwX1g9fnLKv/z64P1O+3vrwU1RAfYpKnLrhY9MsTL9htOeWOwmTioXSzntKErYimJfGLVFVLQnz308tvNyhEBaJilG/Zuxhz0XTq0CQSnqKXDuOMMcW23MnArCcEFjbPm+Y2GtuyxqNNKSojNTKb+Xo2UIsz6guPASbBgvr30lS9UHSz9PUvn3SOMXPS1BdFAIvWFjMW5CoB9SZSDINF5MhBhlg37TWOmuv+CRGGBcl+aWdtmii/Q09AD09jtFdyEnVBTCgU+irdwSs3KcfU/4Y3vAx1IidXfGuFnY0Z2DRJv5nWTQ+Shper9dq0NYHdJ8bVYlNeqmqs8tyKGKt6dYSYlNxc/1gmcx0tgh30dnt/kjGWLpS8LZJeM3AzGZxlunt2bW2ffMm068hIlWZtT8UVHpPok8rYNm2SwCyUEutTNzlmnrlpUZ+Y2Cbn6SlFNXnpYDkuv95H+9XyDtWFj22lNQBtS921u7paRwhGzoRYLmK5/LWusUivPSaSpS5P5QUHIv7H4f7Wy2P59JoF+5yleOUB7cmitsWJ4j2C3RZhLjL5O/w7XJ14YUaciQYtFdH7t9+sblea+KDc1ZKLN+ynZ4XlaVLd7Zao3IE4+mEgGtJAfL1CL9oQBP5Xcnr86R0g3pUf/vqXDVCUfLNv2yRPh95vuNTtd+zrC0gS3QkiPb/3uq1DDvFYQkk0q4f/lfPzMc8y6y0tfejNliMCXM+oRW+4oIM5IGS7GYut29iKHffXBzyfrkU4HJHT+OIYyoKN0SstxEOcKF3s/U5op1JYBiORXOve71dLXVf6T2K4QpN4PlIwtZNd9T8PyVTmhXAIN6MPKAYrBJtU9sWmLgO/8OkF1xZ1nEcnT23nFjdhlNfzSBdnh0SQL/8eOEITULAlKAYhCmh5Fryl5XN3aU7xapOX83KmAQxllJth67+0JB7YYzfnRdNf1YFYTyyA0nkYCOr4fHKReOhqI51b3V5K49kKF0fEv1ahQ8J7JQUSAO4GzutHhAMtd9LcIo6XrotWc0H9v87rRP0jz4RaJyAjFrPUjomITWFgOC46NucuL3K5s7otOJZT39SjwosjImhmduJxpOr1bpJrCdCOiwscLS07I9nptaIJcjQ2SK4l0FY5C/6BDNW1Xyiyuv2srUYSuYlcyI+eEPsDUgRDETmfR2qeVpzMabYQ+4DdByBF0zGnqxPSw2Ew8yBIcJ/Os5CSn9tziyr9wcprcdLksoqW4ulVAmdFd87Ekzu4jSSxWXMJJjnUCkFIgkFZwlwOLHzuAyHfRJIennMGZNRnR/Y43O4xQDvTn3pNJKA9QQZTOAn9O4bySpzzSVi/iv+ZHEmgeC79Daavn7VAAaBdNAdCCT88JIUEhV6s/lvmb7lTbl1HzUdKv2Sdwgt2Q+lniEoRzOb988rP8/oybi9oc2Expq/ybkreGrJblKOUNxRzDofpH9KXH3iFa6jF4oYwCko4LiUcdcg4dpce0AuPBuRoQa0pjg7gQMMFHITIEI9+FvsTJ14BrGSKuo7UYfWHBhrQT6/GzDaDuOz7EGCYNYNTlzh2Qps5dTlMpu+AAvQBynYpK4wHvRyGyYQlvIQmCd9Hr1gnKGO1kpEWDXm8X2QDNjse3e82Pz8uKaPn7/3QtRng1cJrbLW9L1bRS/O60znFkJcpJxPjN/VUWlFZTE3KP0VTHW2YTnp91a/Xg2w2A6OCZNFcR8CbIYCFAN133ks39TTth1IyIVCsaBwGLvsQABCvWbwwHdP35qRqM0WLDBln3AIyFtemQKVkEvuUm4hOrhqrMN8OcH5Ude0ePna/E+JmlBpXFB2HqvoWGQZe3C2Hw9xvOEeyCLvSLoNgsba3vG/Gnu1J6bQ+nZOVdm0FUixHFKuOGG9X6t1mR8poUKz5CjBQXcmo1kQj1gfIK5CNx4FtbRhEcGXkAHe2lzRDjUEKcLu8zZS/ifb51AVQxBWmnB1uasd96+F/fzfWLtaQurhitYiGzE+PhKuByum6UB48HguyIAxxvCrXr/x4EzJxYD11mxwTE9SMzpD0bVpzjjB/ZEA9oH5va2TKtwLLuSwW89nDfolY91YVNh5qADHonRXq4mMOsE88yfJ66aJ8evol4G2VT2NeLCRPAaMbRYIMkNtS4VjlNtjCZLdFYZHavA+gJEcv47IrYtdaAU7PeJvlgYmcz8VhafP2i8qzGyZQWFp61jYI3RLN1qupwXZt/jHh9v6edDO0AI269GAR9GwjfqB+UvWkkQ6rVaF78OCYqfrCuniCiyzvv3H2kgyghWIDLxQ1uPSPHYMQ/7IvWipAd/+zVY5G4XZ4krFcJoq5iSOHIZAOko6WoIGMNlQ2zXbXoUN8NO821h5rrJMKtWap6auVLrraiHhOKcdpDUN4O5blTKVf0MHs2+Xb1N/c2KvcjtZuWCVF2TsilU0vw0i8ni/GB+IQiE89kiMnJQ+bTmv5dMutDeay9Sg0lLzPQ49YYAe7oh0KKITpy6lQYmfUA/KkVelllKXkddZJbuB8mfNXQzm96u6hbkeG7LPwSAbyKZ3f3bgbPxGzUJKlEVGweUKlkte7L30KM4zzluIcYDHLjBHHIznt28/rQDyUTjkNA3fyVKh+Kdhuotdfc1/wR8/nx6BiIYa4RjxREzlTfnufXEEGdiGEVqffdHesUJMFGYg/FiQnIQEFq6Clst1mrAdws7IVeNi4X9xPHt+sl0kN6g7X0/XXZwRDoK/FWrG9M8j1eSBfbstduhKDXd6WiOcrbXODtlmahPgo4P2i6HFheaIIHluQXa8uTzsndI/uTIbGN1qwR/supeBMq/YeeluenPfwMkLP+wXq9huOeAe6sWXABFhW3IxMUq4aIKAKeajaULYorXWmZ+AgUV3Ha/drKQ3N+8z7+u2r/yTSEtXvmapJEgnL9fvMR96RvthVVC/OEjSUpMc3O35zsSB+XcYFSFCGi/hvBxzluswLa7u68R5HPJlC0Ha0htgw+ZoBoiEB0SunUbavhW+PcsFoQ26x+2MvtOmeozAvCXaJrRo0HGtr23jRhRu5wJPaLn1/rbN9QalHg7oqOEbq1NOEPkdiuNOcv6oSys0tDzJryMCm4tgh/i58DlYtEg0ZHbgXQNVJfGB7DnUUWHBxhMK3XTZAQfrNppCi0wC1sULI0kWaPvCeeLOFXPb1a3y91VUCvVbX6wWvfrBTWG4pRpE2ZyeLhXus9zjok5heQ0UgNp+fueUyeLCIxaBZ2EWz4yHCj7KNln7uUYViGWldejqqsAiFHvw48i6ck7FvGERjnoGdLQh3UQNBQKFAq7ShytfEWqldtEcjGxnyCpLm845orIkqo6rZSeEml97ZnpBj/Uy5VmWRraBBq6D+6pVmr1q5/lozY+56VfLQCjSp3RO2JHNRS08WhtSxfYOh2bhGOuVEawFpV5NlranOoNqREwv8tGICMWXU33nMxhbVUBs8Gabv+UMuXsf1yFCkBsQgln2R3SHkyFr10hnXN/WU3WuLFiSzTOKyMEvql164ohyAB/bRiwDx+8PvBdDsekqeAz0RMRRn5kIS1w2RkcfDZXrlCQtq0x/ZHfqzOYw+aROF6BC0M9ot8Mx/7z3PbCHrhbOFYGjOSdXw8TJKCXbhjzKue3KoJZHatq528eB313v+quRQN/05WhH+ctWCHSjIJm3s3a0Pz6ucYM4D8Ke0gMJ1VlJGhv16z4SDKLuXemlIdnaIpntf3uyXL6pj1TQlDSZf2DkYr96uBmgNtXVD65P9XQqPzG+7YGW5+cubF1jKtujFbVhsdmx+CiB7IV4Me2yGvUY0N9mP3IHwh9uCes1jbXo/2T5khX4jGugre9fMCEfz0hp1J+3deW3Bu0GDMDuZkbJk3yLIJd52s92I55lixaiQZX19DSKfXj+N9UicHsE/V8yLs1YcskwF+Mq+sxoNvmhfg8G0mOVlpOulVJ0MKN3O5uf9UHhqOtS7pUpQVHe2InNWjtfcZuk/PIggR7t9AoofrBOORY3f7DrDg2gcBu4S5pfERcvuShXhff88J16ckS7OKv2CUb8sH9sDibUQpL7Yv41mgp5VAYnJkYFRYekdLzXL83v//0CrkBeC4JXMzYET0y5YXz1q3YXbGujC1J8fFGTrr5luh8UdYD4Ec2GNuJO6zlpicyvCSu9zrYRBoVsrOX8gs99simatpoZgmz/RBpcHnmjAAxG+sI4IUggixVId0XYypDREGOanoihAjsj1O79x5u5r/9p0ZnA8xsL+xJgpsUyPt77B48Wln7U/kb/g4f7deEN10z3WkKh+rykEBoFT2kli0OnR9M8geliGuGxiAsP42yfnc4W/yyT/2zAXJUQoFKOYrPS8qzFRfeO8PXk1abjEtZPyviEAhbKorRrp8Bxv4nLnJOIKjmG2PeyJGWPUEXtQSm0gEkQvgKBgfBi1FXfJaWQRS3Imah84FWysftN+CT+fsqSMYAdGjCNN1Dhe79Yt6oDZYHP7o8ZzTbEFwcdonG5VhQgvsYhwZzGSQbnb4xh8JGZRPj1J8TPAgJKbBqxqrAC95IrFY01tskt7w2U4Ok0OH+rg+jKpWug43ZA+rdKneI0EFCmEgEOINDBxqMTtWl0gRd6NAviRB1vqexYOGfBx46ZoTVzvDEEtxhNFOEuo1I978oJ1GsHgqAMIqcP+akwL3fPJW/FsLuTy6ILByikavmE1ShqmwCI21kOJQuwKYyv5aNhWtzgkAyHFiceWUaQQkPnLCckJseXv5zfcYS3h9SoIU6jfhgcwwgpB4xR0r62YLgyGo8HkaCfYOujDwKaSFxnaydCzE4Vy03ehYotA1NyQa6FIpHHfVxM1xKVZu/w0l0zGqGqI5YexldeZugBCX4iLZlLyqjabbKx38D62x83vxVEmGk7xPxfPmqAgNc/aGoO5Z+Nn3QhpeeSYXrcfwSy3AMIn6wuZngVP4D8EVNW4CiKSWsPyTDRrod9/Y10RrVDpJttES5IdQPNNNsgPeUtzbkPvF7EfZBpsjjTbWso/uEktBd6KirvAhcprDemaYQ8P6kKg4HTXkdrKnk+1SRYE9FIWC/XP6PyI3H9s/W59oZlVImDQrrzn8ezIFJpCLck4Mwj+98BJm9GvaeigsEbjY5UC6MFA1ZLc69XCP847+ayFUbUNN/S47gv0PQoRmqY0yojMT3Bl6oN4qTRqIrGUy1YYVhzuuDgiatbgdhRzdMXkyJQjdjOPocm+tphBJneAwqRqlvwJvmoFpfoLBQrocVAJAT0+92hNzCLDYYq8fV1rIR1XzHJgl8I15n03ryH18mz0VF6yJ/wWI/NjLFh7IxaJRNfir7atcgqBno9qJk+FhZn7UzcOCAf+GOITd6fcaXc0MlUe3ujdkvRJ32PqHxbQ/uVogc8OnG5dfQiHH29UHDZqgtfwlaQ9p8qhNV4kfLO/pTcs/lm8+F9ZHQvFfnP9qg/QQa3vBSlRomqjELUWRzoRHMZHTF2XJB5jcVZCWM1+8WOk8T9VcwuItoEQoOuU5hjrqB5JWNnx6zpLfsxN7IQaIoJ4f8Ta9y2NZVSoW3K6DMxt2+yXfKIgHqCoXjOLVLEtR6fc0yZFXKyaAClIW2qJgfqSUkjELEeXAY/y3fciBy26ldXTZTRnum9zAtQisPn6Cn3tJ2+evVHwWxBFNWDXFBppr1afH2uaObT5Bh3B40lqfDHUfWhUCGvbpNZQpHL+aKU9+hEJO3qFDbsiQCELpz7dz2ge2/itvS07l5ceR2/uUsM3FYnrMgqpD+JioSfOyGSRkPmiVIi/Qo4xhtLAGcefOPYxpXnI8zhORumQ7oPFF8oHy0nYFuSbBNvsA9VKSy0qyBLftY/Irlb9UA0VUuZtZT46hDPmD0B3V9QNWAAglP9KEpgTmKaZ5NCQyq/NCo8N5OcRFketsO/Xt4srj6son+DmuUpiRrB9Zwmb5PpV/2471/6knGVJGHjoByZM/QsrTnWHpYu3RwSVwxI6SqJe4ihlKJHe8TLx5JbyeROA+aS6to49TkaCaEtlqvBCHbFQeROX45EMkaXnTbiJsh2ixsxSCUIFuzgkHlBM+3wujwZpc5UsEdpMK+OnRC6cWACj0NB6g5jVsXh92H61/ykg9cBcOp0mr7h877TBmtuShIlIPYc8GQykt6FS6tYp7eiTl10S2WbZn2hyXe4cs5SuAPKQqs2lLhxIyXBGuWi+ZKO+FWqxQa1aygBqmCNnT9vdOXWpSB+URPSYAdI4n+Fv2LIqycYUzlAiJiaQaMKlaQAxHKoYTF/3sRjZTV+3iBapVcXYVwRKtWLAjeJYomiPpOlZo3JarkUoikWuy6rKVPaSCpT1aN91Uny4tF6lz27ybIhGUNZm/OfkB2nOcpRU7gvCNMT+Oz7KIgkB8iPKO7t8Wj5rr6k0U+wqrLTNVwEj1tPnAG2W3ePKPHZzhuFdoxlwMYy9uyh2HdcaPr9CUJnQ5ITMCXW8oI/a4CBQhUOJbVdbcwBgiElfdWCx7/64mZZRW113TW0FaMHRjwVAY2nGerNFvP4qdksG6PcYToLWs/dIUqcGygVKZ1weQ9oybsbcj36xioyQyvxszhQ2u7MdVA2n2s6FxTcbp6dlpCJNZqQzoNsEWIZwuL9F2iWgrbYM95yCpKl8Vt5cEmQPUpwN/HPmmjUlrInM3bB1MWH94zKW50qe24X1g/u27f5Pyuf2waYMn5egenzonbAx3IqvAwtEx1IB1kz+Y5WUdimAB9/kYHoe/TgnDRU8krxdyg8EBoCZeeFF5Uh5ulXCsCi3N4fc92c8mDej4xnSrB+45OWVbQokQ0hjsacLWibVisDJkSidxwIxR8S/J9GliXHSvcX2Zxbxau58SJX7IK0rNlVdR9k3QPw8wT4aN3HqslqXNWyzCCxW8MU8taVfmap6oElXlHsxiCpHJfZxxYZcu5UTBRuWapgxgahSaH1AAS7XADGDzWesrU1dVc2Zz6K1XZVuEaNCCa70G6fUhXg7aJXPgTZZ6SpWIGu6mWeIyNNXSwbRRmlOiMXD/qRne2ZtiLc7/uSilRaGv2TG4p8Q1cuZJB5rEArCElWK7dGQtUGpUF00hhKCz+66iIu1ilhtViutL1dMNBt1+xlUn3Somb20ocI6QhIkgXZIj9yFCP40klkPIsDK5bJFyypA9yH56Iq/aTo+cNq6H94rBVNtxh90d0PSYGNJeGqvrM/Wc+EFoN90uqe0GbYQ64NKOtcyQaC19ijx1rZK7EvI1q+2bb8qc9e52qkejiyprmYdZKvvSAzdOneYjnawk7s9MrueQa+8fia3rxLCs+aIe3JOhUgdSEQArMiIJorPYnYTia5RuszOnzmivag5VLpMo5VfeThaq5VwtOFn2m5NH5rSidaeGeoy5QdVWQ2weMXTPEdzXwD9ZlEX82AjGr84BhSjz42KS1Y/z3vb5J+fkRiptCwWKsnNThSC/DG9bR4SJDWMv+ZZpAizMycH93mVG+9dfRnlrdMHCSX+jIyl+WKRKXShgoEWQpO+AsKwyOT++aLInh30W0/k3ptvHrTnXpfUXJ5tuj4LL8gWL39OeTzpA4v4sjUTDo/IRK899gstlEIFCbbg/axqAOYjxVO+ALn5dRtLkPe7Dt6nKkfHbouNki3rLeuZKqRMFmq2dqx/+xenWyQ2sj51NXRC2W7ixYgC6GAzQyv3ImwqdCbJC9OpqC0CZyd0WVSTEux8RktaXnBQF0cUkknsNYTOZNPOyPXrnN88lcomZgin/2PzbY6GwwPnUqEMhjJdp2VkvXpijM2pdnk3x7YlsKDCVEqwpFD4eoXx+2h8kcrBoCFYuNs0/lJybCgcj/PhUPoeA2bcLqO8qLA/gdlJzLtJeqyNoJV/BMxa3axyDzxWgA23TXS7/Azql+S5cdeR2pHr+pblxZp+xkPZdiejwlrPh5izQsew0VllLUc8c6WDME6D0bqHtzsYMielpmpaVOVjZCMxl6J8Bg+ODK9mBQQpzVxWvJT9ospLrmP6ITxSbQE/muDqJe+r6rHFypsLCk82/wjZDHDrAJWiD1dlW2JGXHxNAu4WCsT8FpPoYdpHONOSn3bMWvB+/sIJsu/tgK3F+opPyeCei2IHTtSV4SFLstdUrTUey+DmftmMN1P/HOCrvNICWJyTFYKHOboztR341zwfAJdT6a+KqreCZmwUEhqBaEBXImmXL7XMIKVmyipN+rLMhrm/FMFswyQaKEpt4rWkBqR1G3AGp8RSPRi+6XNnQx27GxxSr/+pE8gQaErZAQVGUdtqIVUD14JmHh6ZLYvauAnQ/ZcLm5B9lcSly1r4KK0T6ZzUXWfF1NE6vaUhorqaWTilUEuiF6mgUL7ZjZ9wQI9nR0cVhutv2HC0hrKMpU3tn02l8SDRfYNpJiXwvIfKlD5HClvXbYA3vWTVJmCRIc8o8bPAGkFPi7PQptxP7Uo7aCy8MLH7DR8ZkHTEoNTXLt/P1PPridbwM/w6ojCdFwk6j+4+3Ga0BlkaNvvCXzMU8rTUxQW1BgsNJNvetYCKsXmJRrVZuE1ahkcM7kkZwWoBhzPcc26ktNMzbR5P8hyio6rnXnyZyl8LYAGZrN4iJlnK5zatVby4+i8sUDHz6cZ1P+qQIAEKzcurs3IhTZx1SQ0ZD1aAb8cNPgBbMt3zix5zh19DTwBHCK8fJsKieW8abHhikAOhYYLDDcDNfTki5Pz0e3yFIOIGL25qKkeNfEMZ1tjCWq9PEHckVVatnDgILod7OslcWSvGpCgdXwOgZN6oh+HlYa0TPXyRVofbr05q+2Nu+NQoQPfb2VkY22gx9jvvynH58wSUybybgN08Iu1ClWNIAvjrbG0ekJcshpCoI9s2bdazND1P+bAQFujOgRDlJ2Oc6qi+rEUOdQmlccr1MS3AxenFfAHDWtKnFrvHAZCwhU3eI+hDkL9JbsD0uBQfNvIYABK1kRQRoL+Xs56yz4I769J6zlrWDzPTapjCLerFZcO2PGZPDk87xFIeOM4xBMnGcNZZ54P8M69c4WgFRGjaV70MU14ld83ltfINtRPX22bdl37UZqTJ36PJxfQMWNyVqku5x+2MUDZvEXn/QggDz4NtB+ZH5UoUGTK6EMjdVoULCq3iVJ4tDf2ddDMTdvuINkg8YGB9sHZxfUj4hKEyygJhHCeqL90/f/vPuoZGR6f6RdmQX2YYlyO2+bF/W8mcCe3d+oKVfYiFFW3s0uIZfiPwoA5ZWfmyN6itM0wTFwtate0L+V6K2kWjk87EbiZWAUKULtV6kDRMi3V7qdtsNqfziS1BZlJS60Vu6vTw37Kr7gFhaZDKD2ra74rX6x2WPMS0F3zwItlWep39in00wOzifhmGWEA1nTkZxjpsl28myIMkOO3d9gxjr9OyzLjuplZmCRCXq25MIUtMpQRNzdD+m5pJU6tJfhhzhzFP6zInlyOhpf7uCFBdjMcKmBGSgy1DMrjSz0rQtafvtMxhFSrbNvGe94Gkre7UhLbDSbX8TzFAVM9dfY2hMfD6dZvUFjD1lWgAgALlk3En6EPMB1YVrdFCRtoAtido0BjmFuc3HHGhMqijy/lc8qtGAKUmYGsKmU5DoeAebIkoHL5mx4S454biyHdwiNM0XI2104OuUKiiHrszg5AnX90pyIB+J/gKm+ISjZZnQHYxZmo8W4qgBCZriNbIXl2lgu/wXwDJFsRCUeJskYYQgIh+VPpMshyxhycg19QIWSolR5F55dPrdl2HuJsVHlSyRJoRBy5Sr73waqlvzPbA+2RmJiIy3uaDbVUlgKXZKwaPA+0xssvhD8tsCGw55Psed+wmgiwTGesfKjWAZQzPjrr7CUWI1w7p7uXqowFn1tOphlFERwlNAPocjK1WX7P6Ih2Lf6Y5uIe5NldEPAwBQIM8zN5m6lioDfCKXax9pKVCMD2SLvharBXNGQySGsjnx1UGnG7rmcKkvm7hdoI4hjRLm7ZEJzfiUGOxd+ZE0VwZW1Wz5TFEC6zR0J1CpejOfQm9otrZ5uI8tof5JPKMlsIixl6dDcYG8JmZQNF8hJ4Hfhmp7qIrIwtJkAqz0+/HvoTo9wBgdFjClm6qO+Lv0oyqJd8CdiFROfCYVHZQqgw99zUE/PPUPAL2TFmXCtDbqMYBW1D7zC0sgsNUaKlEBT3dUXeHb897PHI6bBy9+RCmX3cZ1ftTmX3PIh7ZI0nJDKuAljlwvXQOp6YUubu+NKil6qQa83Z2wzAiOc2G+vNtDT7R6o9hk5N2h5dGEd95AJ9qmfMc3+hzvgeZS986coI42F9ibHqb+snt/8MLJ2BVtOwN0bYhqMZDrZX6kW/EGX3is0cMSUboGalY9JYr2TOfSFzxOCZlrp0tU+aM3J9GW0JIbU2APu+7TOzxOg6n+4ScHrtgTQ8y8QKWqbJNrm1HXmNjQ5iydPeTcsxpzK94Wblrk0rZ+9bwyY0wwNVafdA1FTbZfthAdJC8WnpC8RFb2AK6I5IUN6SZh+5xIH9cG1uk32AmKJu4VJT+j+WZIHs/TFTS7fnG+idiw5Hp9RIdinC8FElZ/25DGf1Jwh3yjoQkh7w3PG/yqbu25o36Ao92LgWLnilaya5SxPtbH0jCOdEFSe3QMsu75K4jQH5zjloEexDphaxHxR3VMJv4lOFIyEC30wdDn21E6g+iv97R5cj1cGMdqioZbvb9QI+MMr6Fw4rgT3ISvKMVAb3JBJgBRzk45ttM/tOrbDVfaVIDXbjCkS2W9wH12/esdWqzWWuaZqMXlD3BSj9lmIPYaNES+tp7ZwJcYLkWUFRXUNyR4k6rw6Yya7vxUKYpymbzVGZlTOtAa2PXXD8zRjxiRTo4TrYER8oBmsgzTC0gWq91V3FA6n9byeNn3XBvxYfcM69Xc5NZgBmo39N/e2s7boNvcyAYmhjhW/Y0rmLzA5n3BZnN/aTie7ObXEAg8i27JWLlu2sSVl787CYF0vkBWTJtaVJ2Iyx9rnGkWxdpWDTDCpZjm5j39eVaLGdQS40KuCP/CxP0Ff0QAMuJGKPtFcyGsnv9tT5wF/+0gbaNgYn/wQKxYNRVYfmK/AYZztfnBWGebxIxw03XrysSUgHLrmIWC4/7TGPVv7Ks7ry6FfYe6rVWSYHf5ACc7H4pqhXvfu89U/MPnZlHR93WCQqDcJurnjqsaKs8Aa3VS1D1/HUf4Ly6JfmAXAZW75H1Fb4IcDnxgSg27bIg3uN4QyX/a3eCpFQSt9ncDk7yA5v3seHKKB37FGo0Jp0QfFVnXljof6k1wDcgUkUXcKG1SS8UUH1C8Jty/X9ukk/Xv96/5ETo+6ofUyA0wA1IA7GeZhTvRdb6QVA80usoPpyLh/U5buavXyOC2EiHV2sEX6mwmzJ/gYrtwZhxC1nMF/slT2rER2aKYlbEDY+7pN0AvIHj9X7N/1U3R+QOlt07o35X2cbD9R7qqCaanVV39+RH2CwOJav1cCibcR0vC5/p7E7a9w3I4eZhq63YE8675UcwIFg/lU+//mlJ4TERuVUwMCY926IZtqDFZSeTuk2+2UZam5cGGNVkioX6u9zc38Kw34hYp1hrTGRu5rmBD6IUe+ieBhACMI33lCq9q6K/7//Z/pxXoy89ch+nwTub5ds3kZibtwqFchtqBV1TakhZRcXpQzSCCpDz8rjgIlhiENrJ0BpiVVDN5jxo4t2P4zoMVjnvNDGVItYqFkHaBEWwzEUU6rnpqXj9EhZHY0JQsNx6jQuWSQTLzIiADaMFzYxzJENVQ+HQ3UeTKfCZZOkUl0EKPl5X3aUR3307NM1kloCsy2Qx9qxMiLlnK9OyoQuTDi6z/bHv0XLuTvXqrUp/HvCDEmiWP89Vcny+fUpT7S62p0gLpcXA4TB8/q3IZBhj3iPRUwSC9BwFu51LtlKT0gPRFf11Nrj12zHcqYIA4YP8ACUsixmQFpKLihVkBq0fntUabxCIV9KgtOuklcuZDhd+28ejD5NRfpku09Xn6uxVKJ1F4LIdePDF5OorrssGyx5VYVCGjEI4mgxWBqTHN4QztuwTv3XzWZPSr+41HYeTKFutofZY4gLJ7yiLgieDrz7sFrCmDyOFTNSUhSGuwWZoehhs+2qx2Oj9COPZ1dE7Lj6NNLcQszuprEAuhSUWpgIO7D2dPO21mZEZtS4z8UQIO63dKzxAdwdsxAg03ct8WCCCQo/bhBynY7w/eLl6Qqbjd7pS5H1thNLxfYrHpJCYThlJgkI+nr23RT5dFWRAycd8d4L8uK/wUhoDECA291YbgTsLmKYof3x85sddhAATDDPLz9gs5bql/fRkI7GuCI5JzaPldSxdKeqHb3dYCHgMYV1OVpfaVPsW5AKJwldDQXqedQGHuYSlSnt3grRz1NqzPTlmJmHG/t5DNl+ZmvPeywOI4Dx7+UVh/4YzSuIPcywtQoMAayrqyxEFXw1Xo5QbYX8OyXawIcYcEyi4xULxtO87sOPGACRLpcSBfpA6tN9lmaUzdQH3wUeawJBGgfL7Dx8pfvbK72NFIp6hkqOXFYnmHoTyaTqqZNCyq++JY8uhmBBXq492yVg2VetRQGTUJxKZ0LaJ7jBxMl58LeW84kmWlWXyYMtFqUVMzYDy0K0c7uhGYDCNyt7fInvIA2HpljJLtxlD4jY71zx3UrYUf5bm5VaaVT8asevEevAg5eGTbl8mqQBHVR7iyGh9U8+gnUCxlHzzoDsGcdkEwkSec3PlLFdJj/9olf48Z7RkcRJ1Asdm6pde60tUGQHyWI+xytx2/gNUpX5Pyf2rzXlROrmuTpHhoZrbgd13/hu5Tc/63jxSk6ROXz/bLFS08tCD1UIl9wMPyh3lYb9e8oBMoDzJtHIvAbftZZTXAI4Yq49vxjIkFiMEdXzx1gpeaExNAGiqDYFxLH1uLOXaSVGa4UADS+t3Mu8vQ/K6S7VfagPqD1vliJkomGC8+hcHVJuLIA0AeHQ1WVSsw/pCXqYJd9Ipg76ZzWccM0h3eY9rN07P19VEkt++VhE1eo/NuXO5Aledw/m9acgv9T0F6zp9jYxqREF/JaJeMX8YOPgrkY2rW+T3O1b0kKculjcy3YY8DQf4Bw/AlaH9vr+1YP0eiOmPu/Y0iUZysEnSk6GK+eXkBZTtDqXzWoTdXhKM/qn52+x0kuDh+mlazT5gt2BAqzqCE+nKaczXbnKpuuMmB46EKeAOW4LnlA+CGSMBtZTAD3IHBD3xZJWrm7dNihuhlRJYOc4MH2NBO0RslIs0PCGt0mFbtHlv5uu6Njm+Mj25sswJhiAnY7keQUFxmShmODMULCumRjToXkBYBK5YhuaTt/HRmKapnbIN0edr0kMPpnSZfJWSYDFrlUlM1teR3+8BXfDqfiVH9Nkg85E1ZyaPzQNlI4pxTsICoSi8A/1YKwHBIcxhlYKJRawC2ukECsBK9Oi9cADNZv1iTDxxhM9K3PJ0r5jaM9sMAorGNL1RFdcIr+DP9wc0hZqgKLVXJzc5o5/nKh1KVk8IClOZBjKkcFUUHGaqXZdeZzre5oaaroVPabSADG1RMkRnaKJ22UazWWw2DMm1rw911zVf1y2utcs95sPDnwL7CvrwauVf3a9+Z6XDiv45Uk1TnWb1ZubiF9n971CefZHv73bTh+l68V4t4B/48tfXW78Zy8N9W/SgXC69yzvv215jAeYX9zvC3JX6Ue7fZC68h+1tIki9BpIefmcMPos4iY2ddK2fGQyPRx/Tr1apEcn7GUNAb4zWDd/pbqw9R55oP4h+iOjQp9L8SGQMoYapp0xqIDO0XKPfumDBoSkd/Ex1ImKS/FZu1ywLNiSlvOJzJj2v+OAuRjSc16FN0T5ezZ8EmajftImuR6bMijWR4nQqR00Du0ep7tosi2s6hoEGu2qCiIDvjj/RN4tBSeHW54i5rC3ot331fa+VD2z6fFXuv7zYZOKblR73+kj+DkV6DPxtCBPdvre3JTyRPAjqj5HcUDnH1WweHrrQ6/MC6PW9vXnf/ni9t68RxMCFWX/Gv/K4GcsXK0EYcMjazcvlzV/fWNCdi/vbYwhg86JfvVqt/mblkj9FL39+fYrWWmuo38Hh41zqGhTO+HwJG5Tnm7YXAFJWhJmGZvQlcG+Wy8gm/SpBiHgcCB1BKhx012p4rco5bfySb79rPdR/rwQUEwC3oNjgnd4E4losc6Sq7ZBXm7lz7bEzRWOD+YNxOG8urM7V+pARM5tUi82+ax4+eD1s7+p21IZ7X2K/SYVegrwXXm+L+YUDGar0X9TLc4wn+yiM2Y/2c8T9irifZsh9csqsTesknmCZmQpgelL7GpMiKas/jNrGVeMbyXU7RR4Ek9ERndWy0j9adVoaMsKs6GUewSa5d6YsBOeOyCuIs//hGsT54S8Ptk/Lwe4/ChiaegXerf5kZLURgSPGhj0BNBotc07Z5aBgjXigODk5Mr/cw6pnJyTo5vN1ovGjPbes9MU/9eaz4leTRgtSYdL/hyyCZk23X22d+pL3cdhUR4v9SL8mqOumEBKaLIlnb8J5TIYNTd3zWw2FXvdeGu3wOp2JwG+kDbJPbBzjdedZq6GNEf8FtPT1zznhblSNhH69o0qutapg4eSxns0iy3XERJpRWIbGv62vEwksTQIT1UEatvFeIHER2Xbu35oZZM2ft6tS4052/RzQ+LfD4twGhbQ/VyjIGsg/RMmqYf1sCoDmYYJ5xWPCXl+Dc77nlB4G14zKB5xZO4LuG1w3gjSxwVnw0cT27v9TBVrUuK5Z86q9pd5a9U3iFtWzbRKJlfV/agALC/K0o0wh12Il9kQrLEZsZizAWBS4apj0pep5E2lWt284ljUN4CdsutZ8Mgfor1FPGNGj3NIBTlc7XUdDLAHe0UkXuJiIMcwkZ8FZVb+kS/9rtmt80Gr7XcHfaSubwk2Ppu2NxqWX9iYlhw5orkx72B6Yqgo3D7bNciy0m3TpQZICi0fh36RG7BJEv/BVWKQCKMG+pfozJ8IB+NZ0KXObX+HB4pzpAPk1adUyco3NkJo46LwO2MzuUNmvuGfjsCFTfG6uZwk8dodCWq/BrwJw7XXT1+CO3zOV4bLVudCNFvqDufWRRwnR4UyW2y7OpG/9j3otWBpz1Vmnew2YONZV5l2bMlv6iJiv8n9V4R55hzUToNODt6EJNNX7U0ti7tVWL6+cT7rWTqdpp1WvvTbx/gdwM1tw9cXX84+3R+0fT3PoczpWdqU8qE9dC1i9ZbGba/nGXvjq7iMJd0lJtrpfm6IbX/HE9bwk63ya6vZ2rIulICgaa8XAXIBXDh1xYE1VkXxFPmkXatGf1qG/v6X17h6lR3qNG7GoALtLbmlsVzI3/w708p64yjGJqGWRXZHBMJNJy9tghhjbJsGr8cshQGG9+vq4fGl8p3oTHrzhP2ptBzYTJfUWpUMiRfD6HACwwBkfpFqWPLyobNQLzXi+S6trGr4UCdJLStPxLVc1VbYtxObnWQm9g7/dwBLYeazx4YcTbXfGJqUdu6BnKRhTdBgrk/Bqh4lX1f8mYn3tZq26XIuJNq2wrNsJEwLeISH1HABdNQl7hnGllxrBHGKhf03gaeIsV5XpcI391mynx87Bi7tTQ8mcXM3TJfaje1bgWFUcXyUsLdnVJW77RrJyGk9HnghNI1U5qHNY2h8DJPMah5H5FelSqwXRUg5wzZRkWFkiRKZ4QwiSG/ESQK85Ml/NT8ZVnyD4+fGXiPblJNBt122uMzTgNNofswi2Ul9/olSQ6oNpAUsJ71fuphrkn557rOn6RutVtKoVA+3b7VJf6N8d5uiaXYNbwic402tRut3XQxt4v5933PDy/E51m/6h8Wl4ZX5pjAFoiwNP2fgvd/ylnkQ5x5/3lqm1eiMABAgE9V4J0O15xqQnmwHEAall4Gb5fXioNTp4nTCAkgLByhOR2z0g0q5QAUW7m0VKvcnEVX8fUtEXv40OUr7/Ci+npkoZB1agBL3U6CFD4VNO6CR678Z0ffmocEqPw+SNAe+npz580M6AeMAo61IhxyjWRIohQAbGP2/muh5/uRnsty7I5l8+STOm4LsudXgV5/h+5N4z9rhzzsQk/J8YPpLs5utm2BMtVNlrkzJwpsua0IYK24iKrZNVfaBR1abGAqQBbmhfpc8/5JaNhwZeYqnGD9cDpP2pa6ud1/QSVwFGMPgKEo+FMJ9+zMX5KImUK/uzP6Quu1jlDfBStNrf643hJM14qPzj6kGfJUxgrcbTTSAG+CtKMOLIE4loRDLrkDaOPyNYkMLPuuTw6o5v2V0fYrkGXFlWzpsacg0CDIJozEjevwTkOp58qqdqUcwMJe6NLn0KiSUBIaHE5Pv+ERzlSJPJPRQQIPZnyto6AArdkj5WljMKS5deqHmB2Wdb3/EzCljfdaOLAJcmIQ2PHd/N/S4OPTjlGQ0oFDitke71wRF6npx0fcI8PMKPVMW6/W0JdBf8WdeQN//KLQpeXC69QzDZlpw/agSmH6sNrofZYvDLjT3cpveYvA8HTrvVppykOtkw+WRUZR9iiIJkaQwFoClCRhFA5xzZLEQ8C2BVcB81mXcWufs+pwaNyGz5NLbnXCJAWLj3klWxFoBuaqOmE9MHwql0OaEXI5Q06XEjJ0Z3RUfGtKrVjXZs8kFrjxeLwRoXUc/U6YhhlEkpbz49uONECsDFyHFgUdc8Y9Jfm+Ab9cfZXhOOxH/fCWDwpbcTDu27eMW7MZ0WaKgatrNRTU0QKZzjU+1CZFmOBvWMYe10Y7Su43SWVDeFoNVumLr1+qBTuDzzUNZmzvKWNlL8ltVfo2j5OU4rWTGGYdtt3JRLE/Kezx+1do3UVbvEZNhr/j2oI5gbUNSs6Nu86z9z0tfBRUk8mZWiCeSHkjdNUM1wmJD11Vh5G6Cf0jYZmqoGTffUhOuDCvSGxllYdAO/rLEBYk8KhVXcdAU9RJZ3dxtKIEGsjsxo0cyw2uVkSgulKSi7Tgo9VytMSjzWRlZpzH7alxqqM+fgI2MNsWW2LzOlqmvspO9aYYpgeuWqCWDQItjeiBFWP0EDAPyV7i2K8OTOUbi887bordcFULWFiM5AI4rE24SmFKR6xGCOYRk0zfAak7qih9OmGONFYH/NyskJe8R1jioCILmdN1cZR9P1dNQotTDBBZS4U6fGLJtjt2SASAkn4PdKxFkwYP2+aSxF4JTt+/VZAsutB21K6fZY8/JAFN+kIJwcTytZE0Kb7KZfhcG35d0HLzreWqXkHOYdw4eFzsNYx3HjYt/g6VrptzeyZselBzxEb5MXcJRBRrP0I8jXy4cmd8xmKC2Cvcge4FXE46VWk5tgGT1SQfL8gQhoGNh84oyn83z9AUIXc5eNu4+PGTmQoUslgwiMs/OtVULytGy/VTYfM3yyKQzXSw6Te28VMKtXhawVcV3gN7fo4KE8B0/fzLy7dZ2hEzUzLaJnrzYKtE+S1v0OsNTozbV2sU7N5JzVlgvBcm9PBXWo6AFeLg7yNVbwJlro0gnCOEuV50zGSu6GMNPXGcTB3ztQRX/FyPqXW+YNnvri1AM7xAuKssoeFR+ICyoOnP7tulHH54vx7Dta98PRnhtxM9I73p7vNn1oYkBbdqz2Wqoa/ZjWf2a/HmDe7FjAzu16dUnpUbyxt09ScmJ1EOI31EKyXeHPfz7vxo8F0kX/9847mfImxW1jNR1ADKgsJCqrRGMzABpufLXNNVbeWjD0ByFumPd/kSQSxu9HAF6MrLaxLgWmgd5vXfHXpkx8msNcXpG8M8/aZ8rjnd19GZkmG8A91/EIiuFv31L/PFQ44s8952h/l1NfierNIZYNJQxNSDgwK3urvggZx1D0BHuGr9uMKfkbxzeAcNUef8fU3vXWn9ENV/kjTQCVLunIahU7JpTnLLmmOfkUN+CAdcM2CRM88rB0C0Fns3MzTBIEqTbx/LxXl6OL+OStAo2Vp0U8K6xuziIHlDa1o5QQFRL0A7A1KBorLdu2wQVi1VrNc1HQe4ePLgzFYzPzErQ1Nykqjtu1hh3pNYcfCnDY4OTAIpVdCoD79EozYYSv8uNmTjrAeynlZpQD6JazeIU/08Vzopoz0yXbI5seRmZtso1URB1PIJtimKK4hhhtjEYSCm1RqxBUsXB28qktK028v056e5v0IeBiAn39QH6dvWmnr3iina4huLp2BV/5zyT8/FCLgoIVPLsDvnoNh3q6GZi5UKwdGUHYGhT23P9Q9ECkmXRzTsW+t9EnHNINlzsaOBB0RKX7IsuZVHX5aDa26nn+ilcPxaL5tEz5/Dxreklcn506eK4okCrQ/DF4lhnJXVrO5nrg3ySufMqr42bTswgUaw8umv+N735ngVuxuMjE2lgpWaI2nyX9RJloouPHWIVt7PUlQo9Xvl+2LUxoAbWzxE8Plua45A3DeZK7Llvcco4o0ZVsun6TGrf5Ur2HHVsOS10j6cDTNKHdq+iyJe8fFUHv52fRqrLPxoFVuNnM8ZrpipiznR0tvfxreSp5G1mvGmCgKiCQscEavlTD5ROB0f+C1+RSE9MYHInnDb3dCF4Q5jmZJMy45Hev79YgAzC7G7lkjvMp4Ic5+pZrcz3xRMxbblixk4oUcMosuh0+XzgkVzjOG3QnPAGl7HzWGoiO/9OcyVnrMaAJqsLNDkjXiVOW5vLqC/B05V7KkpeprNJd7pOWLKtz/hZx6PM4qHJVyjMyfq3A5ceEhywu/ROTKzRR6xtk/GuZ5H3pLtDNsNKzRFrekvl4vS9DEkTKmrnx2La9HoGB4VHl8RF79zkfWH2hMW3J9S5JKDQn9qxpErS0EmxaPg4Hwk5tHA680EO8NkdNotgwLYw8nBUkLzkzApWMCU0rQr+w5v8fi5HWL/WI8dFNAwhaqFaylBlGX8SdzRBZ+r95Xv+Ah4ax7n7a3GD7NaJej3wje5u8MCZqI7EkkTg0DEe1xIVPHC8AnTuRbteucroRogEBRJYeIAFNygC3hJvBCEgx/i8AH2bQS37cIF6vcTT08ggVGSseCBPssj9xgqPO29h/+Zcu96x4awsiASit7vvtB5WmwUZK9mF7xfLORnD1sBM5vCfPTRXkvVgsUhkeihowJD2/Y5sj+FeEB0OHUGVHHAtRbDOpJroYlKR+yVM6/NyRmGxCzPiggOY3EnUeD/VoJQGcVaTlA8AHPs4fO59aVO8zaDZU7rdRruVcyO7wLDveJLo0Xk7EdLk5PHx8Fc+zowDYA3atUDS/PBnjjGNxmzfc974TyN74zG9q6kNxE74WZXnqv8/sW+S4w8SagdFCIsU4CNelrQJPZHZK06kEJzxUEQwX7IvTs9XGwb4hoWH+GX8L/y65TzPMbm43oZo3C9YbjMeBKhh146FgAp+Gd/Cw+UZ/gOCNICnBMvDVp1iXJC4njvTo+EyN3aF/E7r5BJqe7+MY5HP9KY2UziCKP+ZMu3J1/R3bA7ZJDzcUU0ko8He2e9nxnBXF1AUex6DEXCmO4VfhgKXnSyLros816wBJ8Jxc9rwF/yn0zbJ0zqrjmmFxJ6ubb91PufoJICbKPyj5x47VCc2fKysMYYxqV5oiI+bfvxzqC3HKobObLpalFtz8X9q4xZSeiQXAOipC/0kh97PmvtkDWnHTiwzCLiKuBiTjR7vcDUmShq8OJMKxiFM+BQSuHiaWPQLMri875bOFDYosqfReZJvNKwZGgeIMXnl02scICBZ/LXlJMcdvKtHsTm8kR3VdNRF3GEaDDVBsYGnge3A44n/TbetMeNllG8SQlI7Su3phZi/peF6KiRrIetZLXUO/ZLHUKCKGphDGgRg8IITVvsxnSz8q1AvIaP22C2ddwSGXV69DDGmGZeYHzMMsFYOj3qqijQu5Mzs/Vx0NAcBhSX9Zhvy40OPt/sunehdZpx3331pqp6Bpv2yo3DGZzI/nixVtRqeA74/YsYKVFpFKC03ks8fT7pfF0MDSJKAp+bzFRWpPtOX6088Z6uiKswJAQIGgyCsIup3InHhsC4A4IDQPmivvgQHGc4Nd+IF3/SCYe0K5jgSRbgWiRvTtNiYpRZyJ8x9cpRqI5KcpL+64lFNS3Rib56D4aCm2k64wKMd3Erx7oWzPLFTY0uPwaGnAxeLwtvYyBsQDRtsjDTbWxS+hjANk8cXROST+4Mm5YJd/babg8r4JxpS+9Vc6Hfpifb+ZjxM9Hl4x4Uw0UEL4yG2Moav1JEJJ9oWiTJz5rGa0oTwtsqoqUxkAmp60s16ypAFurOU5Pp8J92zsNJihwiSBpW0B3R0i/jV7m6DjZdKWSjx2Wgwsjpy2Twug7elq3BSMEJLSU5duEh4h3Ll6Y1q/pTrXDsRy8OsNDFzv8HOs0thaokF6zuJI1njmOj/4DSfuEZdlrW+4DsSVzWlcIOjfYT0xd9KkfaGGyxLtn7AAwUOhgrJAKTCII9B3PsRffXEYMbYNqwm3UAKuM+xwvDoj7+FWzcVnQ84/StUzeMVDjqVNPj5TpCDRsW3jkqLvEAzkKmz8TDVSAsHoT7yqQE4BpEaMJLW1sLmNYLHCZZfuT4VJaWkHAPCkehgrpMDu/xUN3x+8r6OMVQ3KCgCpunCRziVYpnA/5ZWzjX/pK0Di3p3zlPz8tAXgHMtMtPDWHTWmBVBlGCTDwjEGBhQovsI48E2G1sznJpVT9NeqLZ7QRVKCzxhyL71fiAFwgn4fHxss/sLAiG4246cn+2o8UbGGEOBpSzNmceiBLDK2Op6FCdu66sFGK9B/6zIpwIUNNeQwaoBuGV1D0K7QjPW7zbcvlP2kIydkLqZsgjEHgwkGgvJElu0xEWdChs1Ea3P1gUhVaP5BQsk7yuI6OZ4I129HpTiRF+Y2Ocj4oIPHapkkReodtWowZ30S2JuvM4a8iAeVJGMjT392batQOgewzAlUOV61DiuQ68eIaxl1cS+yncY/nnfJPEALNPDQEYh6NcfBzDAdrTnRLSY6ELu3M/PbwWL+7PxKN79PHMof43DT0BXpK229gor+ATI++WLPtZuZuGueeKY1LwMXS8zEB9Cz2RtoHVUOYB7ltRdnwY4Q/6b5KKgJ4SomHaRUAHyOCadpiY+xWessucw6XTNx840V5088M/NcQtGSlGypPZXOZNJopBu3qj29lHOzUoqfvJxrhHSA+6jErZAaYv5OhnigRpceMJQEQEwQ+B+FqJwufJg24zEAR5WW1rFA7Y63w/bt50EZCr8kWSFAjOL+1TDAF+BefaI8FkYocn4IojNlW6x8HAok1fMqaGQkRcYiiShoUzkADCYvQ/EcX16AEu+1fBzsOb631lTrMcOmodKaTWWGWsd+BauNMQ8LIqDKiNCLkiijdPt1bfMj2h44ZyLFQ3B/G/siGlSUI00EyNCiBcdQljGxI1t4sPMRDKRaWgTKA0vaE7g2z04ZC0o/OvXUZfrsj1qwW29QK9APVDhUQDM54VBZtpuf/zYAN/tJLpb1GgYWpJn1Lv/8CZzxcHN2v3A3ygwwUvnpOdOtPLym/hv/QQsH9BNUHhoiE01aznECqB0qtAQspyO3k88SE87P2LZRgj9yOEdL98ojLikquB+fDCtvmp4VoVFNGOHkzWDOxWAcbAYlFxKnTxsn4KtnSKWdBH9S7Upe0UKfP+ZTrwkBaD8uxh6bRMQ5Rq2xDOnJvlxDoT0EzRbY7L7ZRERnEk9nzgO4XLWKjTC4AcIkl/yZAIurqi9cKTJcWhTK/sipUvcSccdEQpcD1lzXh98eJieprFmBgJho6Xc9ox1sBrTv/JytH3+t1gTUX3jzaLTkR7X1gBF7x9EA47H1xqvZajjIvrtZ+KryjmpuYSDRzyZz7/zKwLxeQGlIb8jy25SJ/uNUHOV7iLxxBSV8T1AvaR7y/9+hsvXx66xJz5byLynTxzr3rxlYoKUD3YN3+JGHU+Jvuc/mgSCbc5xYbB28BcHY0g35ODGd7cZ+lN9jz2vFb5bEiU3S+IfzRi6m018tyPNicOwnSxSBCBMR3j4NQbCnriyORt3JP3uWf6i3xcbFAxiLpG29ouQlsgt//x7hEhf59jaa+ve4+jdidOvxEe6j90ZmDz0i21VQymVhTmXTNTs82LlSBo8rIbRYPOLyRJAglaJyqRuVwKRmfuUbLsbg6diE4+5SSqrvFCJYKDOaLAVTiaS8cn77KbIeRkkI4IN1mFsoOoeel2dRbFvsEU9vF01Hfm+10oFLrBCqUj0rUcCc2l3KqfEJeglEbigaKy2/8lYDsRqtNGGwz+EyU0lXjTmap6NKblBUrknmNJrWqcZUBXDYpErok601TgWEm0poIdrsrTmyhVsGrJghV7ZGbmOu0jvznCGJRMSoDg5kMg9HFLAdeC4kzL0WT8w4f5dPN3ZwkiEuFoiFowEBMwNkEt3YUTgvpKE0GFeRgwgnbY4/efdlbWL+wuoazz2x6yYk2a6MyaDtRpTf5+VqZwnrNKtTUuocDsU5z9W1jM3X7TDWTCWybvjFX7EVbePGvC+uDyoIk4M9GlONgKgMBZ57vjCJvxbsOvDV1L+cEIiLKg9neRJemE3kxwkmvlrWX2FHkBm727t+/rLLqY7XSKs0N5gRZ13rdxuA081rrZT8MBONq283gZiXmZgknk9rAuWs8f+28/ZcCAegz6PhAqiaYa400ZgY+BVtqVB457EtDbTlnkvCCJvk+DvTE+Y+zA2ofeK1u/D0lH2ntwDfAsqQK7HbodlCdJQ+STYqX3L68NrNVyCQbDNO/v6TQASCAzcEkOshDZOTNsqIYQCbJJNHA48tP732AXkvAZIhSJSqF2dmV79zUZbDpGq3E3Kved7pQ8TFb6WhsuytGVIwUjWyq72t2iOn7oeXWwIFvZpRkRjX46grW1JoB1+l2x55HKr6PY5kVRwEULBhIaArL/nMc5+5xLvSHm5KcfhpqyvLhl4AHR7t20OKZiwSBnvL3Vgd0VaelLwt1mFI50YMsvhMkxbyoQIdE6JxEvkiNc4UgCGva30AjacMbJ+gVMbMbEs0l/QYes5YVeATVHVLLrutgDoIc6UtROTO5HPnqhqMNai9wPvnVQ5+jePvr8TsuaCLfu///ynVzAMpRZsvVHttdLSuNpTeIlelba7FkI8+gobF1bZHNBABSAtnjrTq3rG+rspvAwBYXrpCYTK/3a6mr8JQOt7V5OapYTsybvQfAgCAT9Q1duVyQ8AP3nM8TFTIehOoJE9EG6X2kEFnbXyiQ5LRr27P/wM3s0mPvRY3CTPo3o6GSSbHGuhdvQe9uMS7Qr2b0vrq7oc9LgAaHP0bVgFB42LCwzC2q63voEdQEgThMxCPWKIySZTkveQMAM2+9sWQXwA95l1arrBMIQjwhaS6Gus8DYKPJU06kII1Hbs0OpBhHULBqDR7fCgWwmWRppEMvM6Gx0y15Gi+lLSvAMa+swsEsziSiruLGammgY4/1byYM0IBK+7mifm78siWGmLHfaWp2fcfZPyqLcTty8u5SmMNj26xCmH/sK/GLNcVv5Id8VjJkEPEdEFRpPLt78inwq7l9U1jNWbmDjMMxv+L+T6QBx4kgCcVxaHV8+yoo8mPDyKuXwm5FkoQ/7P7lNwf97pj1sHbyyEKOreeu4GCjqJ57VzjbMnItVsn/ruyk1h/U76OdtcOQN90BddYdmF3IuJGQ/1YYQ6lFmo7v9SgWK1fLb7k0e7332/2G+unrBkR39rYugAAW++7XbkRKvfvJ9RFCyYZp3iaA2h2+bf0a5thLiUaCHe33Htxbnc30Hrp3MrGFIknd/4A+Zab30jVFtuPP/AhzE9Yb//iCugwV1oErkg0bh75+O/Ki9fOZV29cYyqxU0x6Xj1eSCQ9UrRBzWYbv5bn8yQCPWNVd3Ccu213q7ngqtP0tbrYi7txPcYAPiuo/l4v2vtCVIkZj366m0wNBY/+xZy8sbISrrMxI0shBbYDY9ZLPJas+C9yQjAW8i20NUtu4CFyE0z2w6rwgCCh0RVMaZihK4mpWN2X5Pj52IPfatnrlOs5NKGXy/5rSKJv9ABY7fPQiI+xTtq7ECHuzIDn0qhPsWD1bu/5XQxX5XO6bi9FILHBqgsw84BVz7z7VTznPGTKtr0yqKek1edCexqyVkwlRzDHPQ6Q1dyhUBfF4MjRqOallCDaZIEQzioaN8OYJwdvBfuuzXQ+Yd90jZhHcOLaq1msCEAgraNMWxvExS1YLMIuwy+G3Q39qVc8Ks7SOfvNRLP3ECCTDboffoF/0mNQT103+/sUwyZO16d9Nr30gMMTmBaWxpDCmsaCRgkhcwBikP3X1Ej22/1fdaZNFy+cTvgPKnKA9MGJf/f6RiARhx/EA3pAOTpbTNdG6JHX9ra+1Dd9P96WqOoVW+yVsUfKXAtHkyWYY64LsWeSxOWzZ6cr9ckecaJIwDW0U54DCtQVJ9CufDIptkiGXkxwaFG1goeJY6VhhntYQQahazh8/Cu+tub8y7v3DdMLxVhgtNf0Q9xE3KujESwcppfRxgo71XTtNkKuubcNF6MdSI/bGlVLX767rSR6jtBOemuQVPCCqw1Nqf6K3AM92uPFJpvqtuVKKhs8bu7dg+zy2VyTwAYS2eSk0Q+CrpjzV0MWTh7v9EEg+F+m03GYUaRBkqDrOPgCZc+jONFEHlAWbX4SowNUrWLpbzSyS8rmdtqR5f/QkhZeGHv5hTycdiEgwCAiEGqe8GKPG4FHTSiWFsa0RzeYENVJZ4QhwqMFz9NVxK7FCAaQWd74X98Yh2S0YTH31/jS82hb7oN3uJRKd9ysbLkkUGpfGczX9PGGbfklnyCkV8uRaVz4QzAPufQlu/ltQtcCDc7xSt5LG2QhRsppsRsy32KQx762yZOmwPhHnJo+DJW2/Dlrsv4kgqDeSZNGyQWcSmHphLm1i+10Iw71U7qGofgxwIT5RyPh/ap8+3wsz/2TNMzAN4Qvck/5LQt+1bbamLaj12OhPUl6KNx1cvTcbkC8Dyn5QJbWXrihTMgna2rj64oXdd/yLrHXe9ZBjbsm+O1V6Z1cXvaXmb+30oHRalFgJ2E0MGa3pTsEeO++hRbNmUCyyZwhPuwIrQWwAOLpj3h6T6eq7M2jnIK9gmPG10VaJMiBCFBRJHOvhigfhzP71MPGTwAtx2eGq5MH2rj03RjoD1tr3O6e5okkDrrVRvRCBE3FEbcBAAAnz7vGQCsDZnbhYHejSjIAtjAjrPPAlh46TqTrG3A2tibWu/2aNfXEVIU83Fe7lF7UUIY7RtY6UdMjMkAYYREGx8SB1qyjaFJsIzkmwMhzShsRw4AEx4SH71xuWjfeWj1dhx7shPHl2XFMQPgVlL4LmGQ9dZBy0sXqpa8CmD9P5WrnXRX/H/faEdNwavvxT8QzMODM8i2DUaRdCDwtvYpY/E5bE6YUJTNQMN16MB13eGvgi17IwEfApZv3SQAITcT4FGPBZaW5EBdtMlY1wvjdJOfJ+Mii4BQ6W8UWxLzdv8vEZ6OCIC5s8NUqX+OsWmwhSimJppJtTegOOP4yPwCMA+kr08yJ6r9cgkL7xppjJRPK8f2KJ02WE9TpY/Ud+Rsy2QpDXV8BLXx9MCbyLNTQtJbV5D+zleMPmsqTfKQZbEkmz3VU9OUG1Mm0HNnOK0K8oszwnoTZw2sXN2oXbsxXY7ddbftujCkeL7uGNc4Mtq3WEckuTMbnvw9pbt8Zn5cuxe5Y7G9gzYPPDZi4qclk8nq7xPkJBAA+O5MURyINiMjRqhWy5TogSvLjT10dZJIFZSskiW5lisj2mjE5QiMBBH1y9J3GFrQ1232RLZuZa88a/R4GPAh8jq0VUe9BiOs7e6tDvoJpNagSJrbC7DcTobg1VW6Jg4wbYgsbyBh0mdWCD1L19oAMNcjRkIf8d3hypzj3jdsvXajmdJYgfnmh/XXHgR1fqpcChHBouP0CxDXagaaHohOdHlgGTADiSxjEueficaverAXBxxXA2Gln6nrnAZ8SaDHcYERoB0bFf+0Mdvtmdyq4Palg1snBrvriZ1nXCcHq9VKslvwvkD5Pq+q9jLG+SBJ9eFH278NExNG81Z6KasOmKum3gETkieYu4e8BmBf6aNCegbfZIkfiiIacTTdMcB91vKfkinusdFrhg2fZsbeWV5RtOsY3eO1edDkczAiA5EDZgcr6Mlxy2kZF/eoWEmwYdrK/aVhT0lYWEXzNWZFJVtN2Pdma/ED0SY0lb53uWKVhO7DrYeu0ozs5UYaus4n0mDN8jWXj0odS7NtjMhcAik/LNwpoPOzVSwn1BanABnWsA1iCNGiCjHA26JoCISLbETVnoiB0i8CwRMBEZUCAEwz59qiwERnriLTdWVUgENaHh/IFeDQ4YgBAPbazhzFq8Wfpk2W6DNwU2gEAgJwZgvmRhBKrROo9BCNMwJv5vmM4tFvbbTTOEAhUP9mD7OCHJVR0TmMR1RZOYGKgaWTzVsghYuhcjyOZuI5G2LUqp6oHKJZ19KWQyBt6frSReEGNGWfIg6AF+uPB4jbF5AOj+LtQLblxiSGRnrSSwnJc4Qmc5o68h9IQIXFwgyH068a6Nd37hSw9bYlhxNnAcHEaGhpJN9xOtVfQQJgvc1iowyrWrGZAzFBO6qeONKMQmtrYKC1YVE1+ifWny2V4tLi5FrjEAT6IZzvzkbbDeSGYQgBh8fhb8SrwWv+08F/bQqhnQ1XnV/gQYFYg0dQGh4s/ru29SYecVgs7W68Qnd9EbrBlF3axGVD8kmWQScZs2HRfjy5Pb/WXW0aD3u+kPCz3Vz/f7ELA0XQ83TQC5ctnj4Wy3RZRNy6378Pg69OHw+8/PcmyMKQSSPopjGizLMjaYVySFRWzv7YmbZiH45dnZJndChQFiazTZWhyYh7MFqXbFQooyV7GGm4jQwVRcfl8Q243vURjxuHPj0IHs1WRzocwTUsMNWY6lmh1u6306V7lLvc2OU01askfJoRagdwJc6Klt1dS58WyIB0aGWcQVUNsKRftffNBtn2dH8k0JJui2ZiKcX8NMHlZ5wVPLwKi0TDvMlmE5PFwOZHhTTJJcUuvJGh8s7H+scE2hFX6VrpoRWMdN0LFB+5JmqmnZNy7U8A2SPD17PaAfbzEEpoBGCmgQ8esQFh/sRQCBr0EO9GkK/qcYxqK1mVYY/l55AX0uOZ2exMRtRVZnT77Pg5uDAT/YBpJjueqHLNdVR7VTtEVK1ZdE64tZZW4DNk2O9G1hNgstZ+j7yJlnMxCImO660aNFO7iTaczKaNSfYMUKzXLwRgzfHCwtMQmhO9Bu2kVnTlnRDZP2HJSUPukgz65zGI7gMP5tlmCTQHHLZtsr6gC1y61e2AdzqOIHxFAIe7N40OuI7u7hVk+eQ4TrLWPKgRWMkDgauFyZgmmgEidpNdm8hhLpGe91JAFHw6f3kvtk4d/wqgwV/RZTC7Zdon8rnokMDeo7Kq14B4dXbihU3v3863CrRUbpuc9x1g1jBPKvCtMLelJMQRRXKDnpBWKUyRQ46393v0JtN7uXS1uod/Ej70LvkfYlemrIl92P9KoO/el7zdZqos0C3UQbUOT1wXzR/egcGa8in+yH4iXQea807qNDZbACI5/HDr3AcPHdJyc9MON14AqFCV2VlKWA+DuYH9ARYEVQ0kbjzWOQqZlxAAgMxB2LmxmbKEKUgj4vYkk3MiZ1Q7FGa0neuPCl6AgAAtg8/E0IpuynISpUfrIYq+5OROBPT/dNQAShwe9gCwFKEkXe3F8IHX+qig0kSeAmGKVPvOQimo/k8KY2EyKr93e0nY8B8Br3y5Anfy7N7g1Msltymsy+1o/zT3Yej2OUYXkO1Em6SyajYXh+mXWhINZoo1R/bcBA9IrubJNfYoVoKg6WJevcrVoD2SFShXPNnim1xL3AlgIdH1jPHMFWRCvDbhxSk+KKWaNULJf7vQSz6KjJ0fMxQBRQEiYmtpyhAv2neFdu6Bjacrt66I4D1jcF4f7w29oV4N8aYI083JqOQauAXGosx4zowIYVSRvPr7dXfilygq0AD8WX2iJIII0zCMaWyLqSRJ6+ULAs21r2OLeFejN/y4/lq1rrxeSS39Wx8FIWAH/TuOJ+ORixNBKXM0IjjDjW1ZZnXaeP3uxKAUhcMpES6Rqwl64uy/YJ5xiCjmw0b/EsrRMA9c4klBuCDFImlxDEGN6vBcfTlnZ8XV4tc3kGn+Szbvl+grUzeYmABL465nVYSLLycGO8UrND7PFqdn/F/7YTUt1EW72ObTz5irwPgdS696sfHU5qzoZqzhk40bhWZxvrlTTqTurGwsz/sK3VqswJxyPfYw19XOC4X4whInnANinGhd00Vi3oSdMg8T1a3IJ7VFdpUHEs2MWNOyD6H2qVPLIvYGGBIowCRdVpjJ5PvH4FDQsTW/HUIOBBnTPBdLcaB1BQJNbb5cpR6r2KgVoWvUrP9sURiE0nRGLSuz8LFsotwc4vAIiUd3okrAlbGD51Ld7w3H8eXpOUY2jduk93OzqKK7vVatjg1SfMr7lbGPY2/+XZxaTFKP7L/tpy0nsnGm4nNPwoonrZ7vqQszCZ7x1zhaFu6sEb88SyLcNTY8PSLw9nyyag0JzHFI+y9rZTHkTbyxwGn9Ydv8twl/k5K3cInmxEuTa9q/8JItE56grXL5ZABjvDhxRF3svb+39vU5ATSax8sWRge0kKmTurbFehGrqCXkxdZAVS2uPLBxRrS5xV4/bwKFsi9BaX9kJcg3qi4ylxMDUVRvNwXgelHqx92966q9++TdZvKtPmx5QsBs59gNrZ04+ixmGJIv3ue/rinD6EkeyH38d2gHfmdjNKDG8VsmDfs+RDRsHe45sn71rNUZ+w1j2rw2QmgcZJgGBaixprqdE4CPXrPS2a8Djw2M4NEFD0LOPFvYs7Xi64XyM12+O+ZdAPVl1TRKML6nbr53yUR+6T0nxy3357mYEHLEKhxsK6XSLWNP84OtY45D4PFr4+720qzQaEePeVtr9qSGL8sG5PoZ+fLeh3lQniinnmn6GmpfcxwuEcrXAuP6KGJXQupoOdPgC5iDFx2aUxESSzAZvD3MgikEYqYUC4UwABblmWq56vcYsZ8oQCCorq5aTzWI5dqWMyGc4i1/8Hg5AglSSAbkX99Nk8yNNwCxRWSPJ2IQUhJhOwG3ZfncTZti0jgmQedWEhQR7TL4sCqOyTj7dDL6sXti8tCQX1Tm1r5JeDzt3y49w9HQoNV2S9mQP4rc0S9zGd50DJdTnyQzQfOyAXiX0Xqlx+egkkfleTKF39qv+f/3kgGOWEYememPuJBwhkSrEzc8Xev3xVHI5f8ty8VY1JBtyW5pCU7fpuzfbYMLEANcNmeO1ObClJMYMC+p0JjO27D0PCQdqeBCMkajmPgAFgOHAtSvMdHJBvSRDF5tEnrxbGlAI2HhTbnsFwklwwdaZkVHW3/I93dwputrmq8Ph+0LLc1O3SlzdoxcmvP7lqvmYRHtLPB5Bi8Fum0OUkQQoQ4LSKJQDxBzoTNbZ5lgEXN46D4ZuuWu2NA3NdPd8OQaep8avllkQb1uFQOnymsD/cqACkPuFtCNZjECUPy8fRhwdwP4AOIkOTUHijkYsb00nngYnlk6TJ4WPRR9SDpiBL493sdXBxP0xjnsgFnojWcMgzc6Ov2f97Qlj09WfC+vuA6/tO/e91pKpvff/xEGQ+0/W5tceZtYr6r3Pp/S8O3kO8Mzz2zlAz+8u4ZAlUXrZ6HjykIzkol69drliupNW4tL7jhFJv7x/hZVoXMt0KQS+gDEAKHp47D8esyXz7njUzXtxSiIyjuqAavg2T8U/Gwgo3RnSRUytbQDwtedkebuEAcIN+jM75336U99ln4RzGycJA+m0gMJQIGR3zr9zlNXSUEABmPBpmctGF5JLOW5z5IJIex/8sydM4lAfm9gH/7ZmBbf3/lDAbbh1rd42yNaIKEliCfKsjfXpc+DRDOoMGvnuVZxgqcVFjWu0+1uncV6W2u5oCS04Zv7jbEOuu1/NuV04jCxtDRPLv20+zYrPMatXdk1cLW3bkmLKQgw9Kau/XQ2mgwicCsex3LxmM2xaOngDfjR9g87iWmomhWYJHzqZZEwxrzMVYRda5nsZKoon46YnRx0u8X+KJ6h3hSSbXcaZc59u9GRYlwzCnbLsxNZEZHSeXbKgUFVhng3S1HhVwrlmmqp7GhI89f8uOjS8pne9S3SGfSfMdINO6vyQb/A8MAHK16OxJrA14hnCle3JDpGI9Fx7KAwZ/6hlxt8JYczJjZL5z3ZN+S+b8a7BXT2RiK1TTu7o5UG8XPj8jrLYa7ak+qw95JW6la/ILJaIx+5/cGGGArgscKGxRtBKx6OSKF7eYexRT4ew0AsJJPBWenQJiJxGt4QLNiXs2HKY++dxHoAqg/tw4vxRDqYcfABENz4oaosgBTqSS/zyMyozl+yp5lxr64hcElmteUyoD/3/eVpf7GwQ1uh7MzKulKfYhf80LYyNqkFhX+Lwz3bB982AdBqsGFoUPGm2kYbci6E2+7Zn+WgmrrcQV765BFOx8XwAJ8mJXLF9hTDnRIALM/DAC4u+Dk502jfRzCPHp1mu2wp+sGm5k/2r6D8Ceb7K9M6XM27Sg2x+Qo8GJJWzJSCyyVtWf1n/7n1S/NQsMvHSeuW6SMVqvfNiv4HGIweGc8YLk8vFzJhNP9qDAUMMUvbRCiGAYvmBcKDFjyNRJOdfH/EpDMxPNlBTLBV5rOYF0/srdw9yXs2jUbRg8hY/flWUeARNJj0/sZV/L+G18s0xvIpbscHmMKLa/F45y/gEHPU8UtObjIBDnMssiDi4On6Ex9uejloFX+iaOI+9+rPW+YuPyx7pauevPxV0x63mHdyoH6fr57QdslwMLQUteF0P+5bzos+9fNaeJDBWoL294vDRzgc6Xs9By04TEgHI1SOflmVnCP1459ZJp8EsJmvlueO9PSQDWlntzOmuqpnWZyXU7x87UgGyo+5xfrSrloA8ZB6YyM74cfp/zaehhAvjaNfR41jYKhUZ/MJiLOlVTdgZjpcMQhq0J2KLMMOmqUZUZr75wtjFp+xYJWRlqto2Vn1waa/TXSD7hlXUGik2GKuNNVc/zQkGCq429ufccT/tNilAFbfa3AxM7YhsH2fBHE2zHxHOEmF2Dd1eiV1W5tBLjhBlXoqfFGTaMeJIf2dWRRqzx7dsBWVHTry8345SjIyP1vlUZlGptoGuD0jE3YqWZGDrrgfNxiuyoF2A4yY3Usv5+PmkYiyneavqA5Vmb1bBelpXbuG1o6J03BRySvBkqjhhc/4HkY1RuF1FmG8kE5BJAX5r3g0r/3bM0NW1QCLXjyBRdWlDepgDB5pJjcTSQrCAQzFAd6oYndJOKX6U8mez+zFU/pACPopTep646l8Oqpx8I/LAwePdp1xjEpNJIq/5C7PnpEWtfNC5cLOKYmxBDow6d+zv/bpHlIKifDY+g90DYKoG8G1uzHNAADr3uO7PHGYaUmJrxNrSh6c3VWNoVO7U33cLwXuc4i1Zc9e+bcwvi0BmSNRNSuUU7h44o2TGufYYB7oZs87edCWIpkVaTcdws2Cih1WtlTDuxsdakQTSEGc2AmjqRS25vtJSCwUBdegmIcTdzL1P7f/TZS7wz9/XYEnfKyTu1bX1J5uIDIqygTxOLXdv5Z4IggZHP1OIXRDgIPIspegh6x44ENwtpK8enMQTXIcibOes7+vi+xZkLRSklaRNvExQgr4NA7dn01/Uwvsx1fwTmZ43cLD4Q486bFvA33Tx2MrPcQRi5e4mTXku1xjp8lT45aZf4mvyc0WdimYpQD/9/cdX1znBkwqcopqLY9Tv6L3cvakEY6fDduRqCcWug590AfgxKCacp0BLUsm8Zt3jJkFLnsyy2zpy295Re6J3bpjl7mUqdLp9T61wcF7Oa3B1VXMG/l8//RtMLtuEUy8jn76OWkoMv6qq+Lib036Zs9yB34ywdFhYCCi74SsBWUZZP83NWyJQPi5eWCE6XCouKJneWb38oq8438NQZ3VEgnFsMafkbVuAzd41ljg79mnbsQXuaOQ7sa72I1BZ3dpcZFPYrD3Bk6OY17ulRMFkbzIhTAmeAapgwBmiIRvIIJBwY2sroUqBwR0C6ZNNXHrAOKn+iniZV707KoQycbf4mU+LZfs7q4NIuiEVihQEgTZAP7500fKOSvUesedVXNKARCj6kEWfnZnYSPT0tnSSo4jGhgTrgwffFfkyLpLwtB3qpyzRNhLWDwvxmvQw9XCGuWisAoaD8x9yM8dmmodbTZ57Xo8gDfEc40aik+tB+vwBh04I8Ojm12JpeIySXrzG72VVUzWrZ8nmy6h6InKGMJ+myFbmU5rPazvPQbm86eWIWKeQ0TXS7VrOQB0gIxFNuZaklANTr+GQz9RMBVqOIRRcJyhJm3+MfcwUWAaaR8SPCTvKXkbh1ZAV0lgdBR+FyTAFJi21Nex1aEMrU7bZaGGHlHSM2Koe85x/zsRbcwkr9/0Bfzbg2fSDoDUvWN7rmUa1ZHwbRdlCUEETrobt0zHEYpRgo3p7eVbw56Vy2vLmhsEOEzBHDuIsXAQJC6Ugl6p/NU9DwPFFfaJAZC56NPS2838vjmhs1G8sQRw41aPVTuaetZLXItGG7U1KT625XZyECMm1nKC/6WAG4+OCXCU8gDYEpKPrny1ZXXTTpqcZkitxjGSmewQgSBhsCnFJmP3iKo5IwS69RlTVrjXG7UeVD1FghfixUUY3uHOYN1yYi7VeW9imosA9jxcWs3X9/3c7RtMRUe/HcoJQAnwvJG3ytdybtgdsI3LY2EM6W4GMejm22M29OJL5C1Mi66lnT3rYzILQvDLDp37NUimDMvblNtWo9KIGxgqnrUCWgcs3n8bjIBhm6dMh8A0/K2KX1l/zGBu8BJDjaVhi4uE9g2hZ2adKmIQr0+Xp9mE9uQaWo4ZuQkJBKr7g3MbDGkb8+mdU/kB9mrwBLla8vboFrYFdf76jZhTx7hKTAMwSsTavb5R4LBqZmaAG3F0nS7W/INh0HQgpu9cP9DOjUVNKWYkfmQ3wj93UpGOKSbOmb3uj2Vr6OjAnINAj2RO3laYYIJaWFTNHr5EUHiGxJKDuBOtAn7vvBSYJiNVzZtWQS+GtBG65g/l2EXP2zcXY4Ygorp8CPPEezgIouosRHLrhdEzQR24braUs4XPzUv2AEo481hHZzPTzRYVyvjv69QF2+yl8sOy7hoowcOcQUksxPbgVCBGytEbmA+v6QQx6E1+s4BJBEB0PT6qR7nkTKgRW+gQLUdthOCsI/QgKiFpxbnmZSu6TJcvEd9yIIRCAQHCKIpkrFz4pMB7VgwR2u1QB02DU+RdFEq5Q9V+gpQM0MmTS8laF7XeLyLgWAo2eJCEm7R8tutpnlIQ7xQfWTUAEaTm5OlPIOLjWIBmG/eR6dl1DwNLVqj4kPP2fjuKftJqtiYsCHzJI8hij73FTSYbI7a7CM+ib+iKZgXRay90V9Aeh+N2P2cvyIrz2GOLC11iI8PpcThEi9g0GYDA3/pvN/qWsVLXRZMz+VLg8Pl9efQCN9dyttpQBeKsslemRJMp+QWLmaNrXhdqt+g9b5mhy5aynJIqYjgmlFyZJ/+AxOdxeBEvPy42K2Eb8Y/XfojT6VHp4nwraHXaghJzY/oKYUowChQQWbkPzGCZZ5nwnq60n+se4CZM4+80jKygC3ICs1Wm69UlLsc69/s6pZZoa7qL+x8mPngqFbcR2/jlfU8i2hdH9ljAaOJL1mldiUgfMQGs4wyMFDi6veNpXFTNb0+Ojb24Wrt9+jRBjZ+0FgK8LDvfr/JHTN8sIoiGGF0d8B4DOVWm8tevd/kGjW55JxVmQ4gHcP5LEITfQdgYKx3Jyb+93muX7eBlyjaMArVguYToKy0VKyAO8K1JQ35iqvpCLTd88+HA4vvyGruiF0NbSipI+bT0x4zawqC1X/MChIKNSkHXs6/WATM+Cmj7JZmqGtXAzmG2og0ftWufaUeSLRbJIGHIL5oG7gHP3xzJn5M/OlD0Qwm+044zTiNhbvLv5ISFxedPRIE4olKjV4i3DIQi7cNu2kgLCncBIG6/ynCssPOcEpX2Ja7guuOu9B7sJ/FHEwZbeMjekyAB32NEnRdjYrnfYNQjt148EvWpos3DaFzemRnYgQ8hQ0WUNOjTDR51JyXW1un+SmlM7KyIX6yDy/k2OdGLNdKZjUu8SX9MvloG395u5JxAtD3+QWkoglNBn8EUM1WhpWazUAzxmWjkCVf4HMpgx7q3PzYolx0rodv2nyozmmxPn/5sNOpTVGaTowGflW8hERT8kZV/2Ui6bTP71JKHJU6P0RzlUy+moFrTl9FZc9WVtR6snjyMQbwXNDET2WoC50xWLuriH/ZesfYnHQh2RhtvWwpaKQYLD5o917qaY4rFDVPX1QcsL4fYH0H8WP5aJw/72ZkjPfYPqivmnJY7lKXvRW0MxNgKf8KnWR/TFOJyJTnAwNs+KBZOIqpHcqeBJ6PGgfa4mreBURVGGJxV0vEtenb/4wSnNazYLIJaozyuPx5Yumsn2uh0Zk4Ji0q30o0ITvzHxl/J+rp8cEYjk75UT1eIeQrlGn/owEZ0EJOx2AToZT8RkZoopROMYh3i9VPaFaTGCYPRE0OHeSPTt/+XTkfd+flPM8FJigj3fsF1M6SIVKHH1nNVag/7n9DwIIsEm97ts11hHLzaR+zqbfuTT7YnhgthG0AK0/ChNcQdE5fI8HpZ3rJJQYf1j3CNnXO8/WwtfCN9CqveeIPp1jAIwBCYudYrMbRK+wyF4pmbFjI4BA9emPztWMM06tMZTOzHc4TIytzEZ3JwwP7o2x/vHqWcrN/bAYdrgiLDUkKroVu1P99Nyg5JvA5R2wRaIZS0361uM96GNZ87GOpXi5ddPCxCdRD5ZRDSsf367C5ilkE1IihJ5FGZZUCFifNzmPceCFiHL2ZNRfSC3ec8RVOnz5e2rHCKp2ptDIyObDBTflt6fryPLh1L6Ep3U2YuY5Y5K3r22BXkx6IRGu5S+aQkJyNHIuNV3uMNNdEloyYpNuW7E6QNC/msWpVwHpNui0P5WbN6W2LWs5CFly9KVIuXRKHMg9yYIfUJ84OxOR+C0EuJpJUT2zi7PEAeZ+wayyA8CIE4lG6PJSo7p+JAlddHM+URxAMh24lYU4O8khlyO+NyEFhNom2lGVJzcYxUJjtEIFzw7sCkcBbCSRFR3WZGGZkLcAjO/z8GDocToWCJ9Y8wDnnG3fz2ZmjWspahUeo8+013NBudI4wbXsnHL3SXHaXov0ppWgCI+53dHqxhK73tk70P/SKQbXcz/Dg2kg0uc5QTHDfGbvJXPL9mJhct3XfGfOB0aVXTIFgqggukua7mPJNwS7V1uK7WDcXTSz6LDUq8a02VYPoM1Fdw/kTlifxoC643lC0uE41TBeu/0wzQJd6TjB1IafzMKveH58EJdPj7YMRqYOwMoiVoabztqU3BwoqV8c5xcvCnyix/Kgz/axO6xMXat/UZN82U5x0xdor1ORq0lxE+A483Gc22ePxieiA7eCs7b1OtidJMNWeOM2r0E89jHwtMKs2Ukx4NR5a4FGkuEcT9SU9edfwEsFUoSWvPXE+EOBPVNXtu4ImIqU3Wokc1k+NDl+54tA+729I8MwZ8f0gQOPjqxgrepF/ZN0v7e86eqnMBT0v31BtPfsIwP8Ev5+coFQwlznASngwJT3DOgehbu7/sSQ8/zBi8P9an3JCmOMvgMTXSoeKN0bnGOyc8vbD9QzBOD9Ogsme2WXsZBgtphmA2I3OizI3gHxAUo9Ln10zKpbR5/oqO4VYsya32eHSH9xxeKP89AU3vzoe03T5XPS5f2ntn4vuBNs07bfEAOO5eNpl6duVJE2rUiHqgFbfRWzmhhKvOq7yahhMa//d4FwnXI47Cjyx9b8Ge9Zi+QeUKIEtmRTRldV0ZMgjN2DVZlgQpmMWW9DQWn8HA4aZNmLUBd2UXOOoxsCguakImsBYYtBqlgYAVm7Sse1Z2yLKHp1mdUvG4evDwffGwYVO3kDd1qo8ZoDN201lPGl+1vHNbw6rgxNJcSiZDE3Ea/2mnjhuTgb1O0+CKOhn4k5Mj3gCID6lUFQBpiIy4IBRnIlY8gjfMQ38uAJtteS06xmGO9sD9I/c8thIGvMwjJtZxrwqH171IyfZQZ7dkN3/gWH/Z2hI7ZLtLA84alWQeKjiaZEKc32w8Z2pE/A15MybmTCOTE+pweBM7HfHq26GuiFMsOTlaay7T2Nm8NprgnfG/IeVv89OAGSSP6o9V1ulgDrNEemjBDsbZHTZfm0pksoWAbQ1NbFAiECFKlJWgeEzkx4r5lUYkBgejAwM6TUjWR85U/xDU2mYT7v83ueOZqW++r6/W3Y84+vbDaz1GLDvzbXBylL/uzLdsgdQ16qfyKf95xI1XYa4gFkd6vwSPPXmc62ERPrYQ8yoQEp5Wlf4474TmeeUIcg0gdLv/8AGk+9AIXM9JlWUfC+M22wPxXELIoafMtI18V9tPOeG1BUdZ0ti52TzQ9Zr/asDMd5PtOsqGwF185fDK0rcfRzkKd0RN1pRal1advXVDk3lh6htzqtgB37kX8x8Pa2ywikgmipXYc4R+eRxFlp9fhmMsPx/SZqKwSkpXJMsfk756MvOyjUEpNdD8g0/oivfN+HGpqtG5/vMQSWIr2VM2cD+GRuFsWXV360c3C9Gl3Jn3V5rDvs9kUEn4suXHcRBdqqejOAQP3Jsy2Vq1ypyauXQM57qpT34YlxYbh+7hCRSuHkbTjcLrzIIsA0pyF0o56+6ByZMV6OjpxD4j1sDZB540EyTTE+ZYEQ4B1EUWpOjm+0UBFJRsze9GIBEDkdM895R5FJfjQGeL/KRyU4BQ8bYc4gOSGbVtSrtPXqldkP0iI/GVW6cx0kxOn7SFqQggY5A3/9fukjhKNYgoK1lzbk6AhykTGupbJWwTaBrMuF9dOdnWMYbrkUNBtVYhVPbbnghegJxoVMUKnO0QweHouMVnpnzb/IyyuoLBfWz29LO4RJqLtFSLthWTOUlifDXGiS+ZGSl4gIgW5gdMRTwIEJfFSu2a670Mgexnx9saujP2bSdDNjO7elCqTMCTRN7rOqaQZCwuxwwCAkqawHDyN5/UO9P+X1lmIyJtJQvTWaOvJvcsCvzhgBWWDRsJ3pcpDhEzZ2uq0uIVpcc3BswhadNDt22JyI1YpbVg2efxBcuuNy6IVziRjulwubLQa0/RQdYHc+V2L4nNmpun+Dlt8xlvLi9ZdL66nEaOhMSiGY6QjfOdbNVY62tWbdQYKDdRnrJJFVYyhiuCfNnshQfPdZKdReky2JXmCBMYMJvISarIdOah+aypAXnFKDRCQfk0z8UaHJi1HIHosuH23eVLi8iEN4MVy49rIgswjIODdWVppnYMzH0yAcFQvJbtZOAmmPGxkcDIiI/8+m0fYr0zvYm5w8hMnLn+1uqQq/xd5ONTDLD2MrL3jk+StIhL6XtBQ7neiFp7qOx3ViFCM9SjKtZHc2p6e5gAKl/8Mz7SLMFExnQq+rTwH0aHX7KKfZJoHDUvsLFcn/QwF2fnZdBKxFWQ4nXaaLQDnINYCPIlvAycWu1U9NKBpiwdxWVmhJsbsWedrpU2/FUBNEEi5Gm6Khcrrt0Ut9DcnPezP1F7fUZ3LTgErx58e3TY04K6cGwTZu367AaLHITCFKN2dNbfwfqAhz6Go1pGEI6BQ1gMnPv+ef9r1roH4HDRdC+ji+pBc/uzv6lvHCRErHd6m77kNIlxsfGYl060nC065PYw0JkWDLeJN52zn9B5F09hzM9bdBz8P8Hg+tDFHD7bHNClCIOOo+MigREOP320KHBiyXLJPhHO/eN50n6OCUXz1W9DGu6PM6Yh7ZDDxLUcPpHCo+MqMs9pqCQTFd4U8IgEB/9NdyxU+ADFDt000tK/N7rFBPYlDplgVk5eLU+kkGPnLbGzJkM5Vy7VSpHO9ShQQNjGXzGvghpNkeWYJW/ePnyzbhKFgvmYmuVKjhMIByoyMYx2N5HRAmGSre7hBS4UGjIEIUEyRLi5ESTT+HyPbGmiWar04AKgtN3ny1Kunf8UgLU1E0kDpr2kljPsBHrqWIkK/TtTe8BeVy9GHV2w2P0elqEO0dNHthdMGT8yoXIp6KK6WqHWonzI39WLoC2SAKCtXeam+4wHOSqVQQz3x4r6exyHitjqF3ZX8ktc18R0jM8J4O6nsEHJyFDKj4UtWqPtQk0GCJiPoEZNT/efYAjYAsB5Zt19EoLA2D8nqkwRV9OdDNmspqQha/AFM/mwj2JIjeIE4l8KNjuMnlpUc6lBdyJ2JQu+eXNr6e2uWZcsOht5EOBQpdELBFeTjSrHatis4ke9V2P0O6/FZDkHmbguOr4661AdAp64a07/v+YBTf1bdDTMEGgxldcEc7qqOnIuAvRPyCpqzDvFipZ9RRAJYBX90/+Xk7EiMmJPOQIELOtvD47+/yjf0dezhNzDvqzNKB2TVh9ZWmazsHEjAp2qq+qtKTMtTt7pXxVbKfyK2dLwdWAz05zkjvFUtqjcXUXgbo7YKdj1dfJhKQacbcP98Ontjz52A8UkJsYBy3qHLkXyGocPHp3m/XbvLXRZABIssRaDWKgVSQEexc/kly9dePQsIUBpHXdtilYcaqbBARM2MVp9Z4YwnBEUXL7fuCJYq/PuX40Hqpm6GpPN7Z9+mYF/peJgEffZvdvrpehiEOmX/2HWQ9Y5D2CdjcJz6c3P2vU/jkhekehxW6cuWTDTNQtgY8u6w/wRRl7pMR5oJ9FcAwPxqShytaFbnLMyjVDK/BHZ9XDbRFEAaQN4wdl1MEVim2qlp7Ib9wp/qBrKU1ji9DRaJAUzjLi8/PK0vaeqZ6Z/Kkh5+3RDRDoebxpm4pSpXCIHGlTsk9A2cYLDdYk6CKBLtWg+Aq45/RDdox7HR/niy3QZQutgd9S1TpufGJcA53BkiUa80hyuLuZ/sNs+LVQcnRYpok7Mz3ympdZuQ7y8VkKgs3lHuvuFdrUrYRVhj8dNDM2BiUhk/LwO9dlS3RwoKYHItgOuAK8f2VXACX/qMDgMZqo4Y4rmlFN1EgNdGyXrlWnFyqS7AfGzVKA/eFuBLGdIgB6aFrOxT6taksiK/pgotCI5UgKu62gnokxLmpMBiciuB3KR4r97CMSADx7lEliGSqPA1VddSp86XjenbToeXjnW+XnXnmdYvGMa4/xfhyCH1L+38eo0iEEhOdjGKNvXuu3DCa7icIfkfElOAb/mc1iYtEQMxDDQYNVL0DV/6YF2m7mTqAQA7M8dMIlIm41DrGy04zHnJdX4KjcNBJhYZI9g4UACIhlAIYU2BTMqCOA148pLnVEtAJ5iAHJfMNxauR+GI1oRYNve+5ROvvW0pWoNBqyXtaawqTuNDMiqQBzEQxI6r54B8EA8/A+clMEyJssP1pw11Bgqr3ihtih0RqUCAtEPIlWbLq4qIHC1Zs7fnnCjU2TkPHIwNYKstcl2ZgGyWEpCcAkdbXIDJYrEtk132DGicqQoli71BEveaWZZowrcIIHcvo+8rqnM6Ek8eIHpun5Lbg448rhf0ouevvoQAu56Sp+MkF+1Itk50GuykkiV5tgIxe7lBzjTa1EYrZZ+BMulNg2v+WPtpjjulcldjNl+wfGePVvoqqQqgs/oAxFc8CsrUH/kWrjogrnWHc+tL5UMQ3Azt8qIiqz7s5i/dZgRkjDUiqK2y4uH8ztE/xtxz/t0yboogpMDjnRbtASYvAAvcnOtqaxFv8tZnp2FoNwLomHc+5lj/XRlUiXR6cp9azifSNSrYT0GNRhvTcK8kmO5UPslvUy+87fg5G4HHljQJupf/tM1m+B+5wRwdIC522LifF4UP95iIgsSLRxuhJObqzeyteUqwy8iu4/XbJaGE84KOkExPkLwxtN7DF/Jtk9Wd6vQRCQLlwI0gGbK2fL+fGYajgFLosEkEA/G8f6i/tliuKaBByGKkqwnAy0wMDUiF5AeEpqCtVJd1y+hqp/tUvDjwKcbVITOxR9I77n8u7UCwMEO0J6TE7srC9Hvr5pw8lEExZ6owsRZbcvBMCuOZphZkjw/kAnAOCPiEYYyiQPju3OzcQpGgLnCPeY3r58pDTnW52MzILM36G5v+yUNtD2KGIcL7nd/MP3jv0ogaWDw8SYVxxdEu3uUcsC9naCxKjZ2ZyUuen+l86nxmZIiWuki20TfELr6aq+ohiWZ8l2/BSd2m/HAyV2Xn2QbN+t2Pw83bWJhkhmq5vk8Uy6ij3mDopfL0ZERB+Uaq+nDgNE6hhEsOhyjp56yT0aozdkc6hvoNdmVSJVW2bAUHkMtBOmQ7gQPe0aDCy9N3Ja4AW9dZCBU/4pjKKbhue1KWIiisbB23EZhq3VOgJbM6HbwMT8P52De1NgRr4i6jaDbQ2Idw58jiK2K5wUIKzpEAQ7RthP7TWW3QRlF0/B6m0VqVAXDER2ObZqt5W9TsPbLO/F8NW4Y7Ji9AA+sdHUiQzITaCzwXJzHjN47ZPqGTMvV3guOGU7mLzh6SGyDf1d12WWD3DlLuTGHj2kMhbvEX8eY6TG+Ts6u05aOYZkk27lwMXnKkYrio0Rdu69bLMo6AQfzNs+JfRHzGcyv6ZpFwWKAmgCBF35s1aZARw1EHThmRFVQ9QSTcnEl4v69cbl1xGSIBx7u22fMWPrZYY48z9itmoBuOBskmUJxBJrM+0UaSTqE9IzZ0mIA6KpMwynG0+Q07MQJcxK0EllP7sOAGKFREKCbSyjbqZpBIOwwtHgrxC6TPjtUOU+xid3lpINsicWxyz9NHwvgwIGpDwXxsORwhqhPyNx/vw9h/O/x1diIaObt2d3lgQYEyLY4yKZClOIlJAFp+cyavcSQ68zWLEPWk5U1ci8Bc0uBim4ESPwN8sx4M1BdA1ntaQAZJyvASu3tPW4O+7VKVNJ1ZaWZHYyegtnuiLKSeehpZpYPafMsEgU59zdsAiBj5ElUG06AoeJpeJLLYemeJrS7Mj0LHSNPI8S509B+BGUrgBLjroZAiUF12GJfFKRw5BVW868Z2fMB2nIyCC6rla1go60YNFCLKABlAdQAb3TixvqynRIxMG+9qVTdsce1MrWqary978q5rZsc1BPU6ZUaqzSvaaTCA9OcAzw6HuTOjdFzSABnO/BjwaLelWjMghj2FOFFMuKgiafmx7M2J4yzYx+BgEbRGxpCl4HjX8T249tHQ39dScASBzZJMJBCimoho8awZxOmFpmb29avI6BaXzS/gUAWSg1Xp0RxjFlCYhQlfEo+N9A8aE498qJl6YKn3U1g6/aoZHQlGGZNmgjoQbHeeACIAMFB8tZtlk0Va4UhWgXCkkgdbjxnJfeZnem+uPbuWs/oUoMlSEnEX4ngESvY4HRGKQHM7dvjHNy/IvZ/GDkm2ehGAEHZZ26MZVT0zzRP3lt/e551wxG0mpfLxvSz+pdcZzBCivylWqbggonZd5cMRrrMFTT7qrQ29VFbn5Tw3kkEj5hJf2snK45MA3MPnqhzlO/vMkfoclteBsCUQ7/4PjYvomItEPRyT5drGKcgYOBxOEQQS/6XdtOug/hCuwOXd7QpwvFJut2PLuXruSRhqNGMMUdXugZti/CbzwWMDfEJ6q29bcqwP33B1nrcupAJZWrrvnP9FYjocarfR0S208H4IAP3txXi6Bs/nLVFgttwDSpEpyNYyDK5S27+sSgp0mgN5ayFxYVIEu0Um2EPeA7ZIzNNVRZBZlq2KWmasHunVDpyQ2FoEA0Jt/97NK549LG7acX0UN8gEtlQP3mmZ/1N3Z4o3De+TLuhlvgYxeZ3s7LJjbxbudUe3bsb6t/yBAsD1kVSWVk1h/8JN8g4GqCdhoDlrWziz9xNp3Xtmqsyvcggn/eK5a+fu4mhCgnDadmmJSvf/5FBkgUFb4TT0Wh4nJfhdrAvlLH3xMZSCq31IINqaPRnVO1/V/B22UFVtfRQ8GamCZeRVFhP2Dmet4UxQje64OT+5bDgfF2/sFp6tnclH3w0wPNQw+eyB3Efc+OwCVazt1iuK2/DpROa+GELO9x/oVs7SNuR2Rb5RR6FAyNmkS6S5WMEEJH9quPB/h1/z1GvRjoHG5M1ewu0BOd4Un8zY40XaUGJF31v2+ms46Wbsr+DjAnG/c28fi/j1aVeYLB9KOtE+qZYPIzwkyw7TgARWbdnXji4w/CQ+dUoxxAOMWZPos54J8g9ahzu8+rlp0c8wQg87Ao4RLxZ45+eZW/TKxltd3pXuJaJy9p2fqJgqSuDA6x65KA1ie+4o3TWBY6WeGXnE6Z4Bcf2bAS7CkWz0Nb+Vb6KICMk9GlmMzgaFM+I97pw+k5OzNA44ro5oYp3CMeMjgQ6ALG/X2RKD92KxAxx+NRP4jmONpLm0nMRzz8t214jCSafrPrHcuaQgZsrghnjKbsDlO3LlFYsEe2wzQiHe+RvKG8yeWfk/U+KWm8bVXnpubTnj+ZVpEHYCVBzjDoQoFK7dAj4/xHaUSBpFYRY/DQ02VPXi4DIo5NRGwz/tt7cUF04oa4zQ8yIfHxKPd06MMHXLSq5T7rQv9vQ4AASAh5supdlXyqK413xXEAgx/klBhC+m5zda0xizUxTeXhOoPFQMyNCHNvOwxbd9xViFqs+ut+IwnBkiUOMtnfUkDMYeCywRHC42yUv3XeB9QbLlLyTkaUaIs4lmEQrj8xu8no6M5JtjSsqPD+BwbXDuJm49Vc6r61POkNLmguWuVM2bjjyUnRxcqVpwz4lllG2a7dG5UBF7M6dDVtRxlAyw3at+wqacLJy6Nr2ZUx68vDrwrMkg5kWFzcBuKZsc/lfBGe2dywPGup8lHNKn+aMmNXghk9TT74H8w/ivHJfzXuSf+trYYLz/NzwS++6AaouSEgvez6FfqqY19+GX5ajYAUf2OlakdZioAZL2kRDs0ffP+/BTKF6EW8r7sPWRTbrlzxq6H31cFZaSH9GeUx4Jt7u1/v+xcdOw7AuF+D5OmcVyj6icWOItwxN+dLNNPu4lLD/kJEpO5u/SdUn/+IwdfX4163gzumcHBxcYG3esWeFGzfQlFy3zhrIbtAfWrQMUckXd6y3mRrdfoGm/HV4adi/8jm2Tx4HZNwpxchoyyXcUxC3tzKFAhe6OXePxktJspc/56+Tgy+7Z62GRlcOSGoVp7c2ddTZcPa0UFOeLBCz/cAJbZhevTC/JuNGmZ/DLV9k+33Q1MNe6NRyn0q+uHM9XMsevUwmXqHv6f0/64rtE/eAjDOlGOx7cakq9BmyEe4fgPd+EQAFgufWZBIK94wpGmpAMOqjopip/OErYVMBZjSz90f53S8+7qj8cauQzJhMlQyajwHOUR69wecz5S/bcKHyx6lSRuPjP8QVPi0H/EfnCgAfveVZAXx/u7tdfuULvgebk7zB/h6Wfnqpd6wnuV/IddfXipN3Z5alL66+sa1iB6UKBpOE6KVA4uLTGxKgUXF6E+9rOdkhidV4KRCHHA+onnM/G8oI1nyR9nAAwK13cQu+wisR/xgvSoudCeeYFi1xIUVZlLtyf36s5OqojgWC8fg9NMIFfMUCnuASVGQkL1b/NeZRpOTUpVqgvjWfPtFt2jNu5sEcmNphN3tte9yKO++Z/L7vDzOF52BHGJ+iTF14lbblSfQKhXiEX+Ij0kMekc0koC69yQiZL+wyO4e1uC73ltvjdO8Y/5gfEeILW6FRWBVexOLiPXGNuC0WBxalLZIr6V+0ODglf5aP5EtloLxT1pQP5ZtK1LVarN48J7OkWPqxl7pJlqssz1tRrXysplvts/rEC+Xt4L3kp/J7+RcE9oIpgoWCR0J/YbFwh/CVyFiULlonuij6aa2wrrDebv3ERmSTb7PO5rWt2rbTjm4XYFdut8ne377afp8DzkHmUOQw4PDN0d+xzHGt41knulOIU6PTdmeC84cJlS7OLgvEeHGiuFk8LH7lauFa4npNQpdESxZJrkpJUq10gbRbukt68uml+oMb263Ircat3+2hO9Nd4h7mvtB9g/t1GVmmllXLFsl2yc7KHsv+yn3l1fIe+SX5aw/oAT0Oezz1NPdUedZ57vJ87jXF6663zFvvXe/d673P+4n3Xx87H7VPmgI04AARqAGwsZ7rIHBIMIIAkSkAyAyIAJMiKG8HdE6YufPhd++dBOgeVpsKk9EiQn+Sg6P1Uhfks/UjYz9mTFThLOQ9AP5f/5PEwL52CwAu8DgIoN2RaUxAyTzuCOBmXcof/MmYYZlmp8cLwBqPo4iMWCatOVHp4aBkZjJL4KacD72OnPpmxPQcH0dZeprdiypLzFQYj9Qe+aYglEu4kJhY3SckA1bIKOVufFlMw7pHxrKuShpRL/ipL925HEH6QBZRE0Wggmt6wQEcUAVXs9KfTTOrnx92lZHqed8FKpPeEFKJFzOYKVLWF/j77rruvgzFq5mkGTGRkrkD1k+Zc4zV5U3x+Gl9EecDh3vRy8M9ksrW+yL/3Rlz7uFPWNWAOe/flFCZSzUE0UA1LkL1NUbvy0i776rVRJgylb46R3LfDFDrxF9n3Ma2cJ3w99Z7utcq9d5w6fKYc31/6VJk9i6JivIpLvIGVC22O049JLJdUVOc8Nh9hf1VI6PFIKstmo6z1UqVovolAc4xXmawTY18NT+UFAmiLZ0HXMELt4e1emouHkqjsJ4tzG9mdTO+jpydYMFl3dpa3FxjmLK0ouFozm8B4ZJdBpiRdr31S76/Bt9fAcuMWjPcs9oodjDjFJ6ExcIHoKlPjINCHNhWHYFCwNiz+4sO1TXQX/MLHH1oZN56Xu+eU8YCLBwWNXfH5p7gjGfRhqjIbBKbplW9BsSOtgdNQIgo7mQa3SHcLbIOqP5A6wRPQrOtrUoV8rbAjqEtcl2Wlv7DhiNuOum7yOnDDDrOV34vgOMDGRA0jT7wtYotIdEmCRMQ85myHdEGnkHcrZ2bjXOh0oCpp5gBUeEhJ0UAijxLP1iUX+Fwdsm03cG5MDMYHT+xzJhn8nYs00FhQ0IyGEuE407Af5UrWhUuyVpzIRExhKA1QUbZvePpLTK8u+YswgG88uriag531vBWCp5Utt1gHoBUbWiJzrcMiC7smRElAnzzDuwA8V2TM8IaNk6VaAOzbj/lsmYYqcS10xPM/Y8UFQe13vWIRiMSYHaHLCI92b////sHF2AEFRM6INnpVLoPgPPzBlMEJltsJRvNCM+CmirsS1GqdYxvyk/+InhZ3VXGqFTPKjSjduDMbQcLa1zvCw5oRSe9j8mzjy/+AyDuhgL7xjgnyLhda9swXNftwTyul2XpraZDtpJZ9JWUAic9xSQUQMn+r0rr2XXEot0i2kKKLqXi2afXdQvqVkWvuUoMZe2ysy24dauXfGweBccvgAG5Xsfj/f793WGmScPT4zB2pYACUviWaLKojVvr+xBLk1IlBOlvX24o+SbUf5k7yfsnNs/Xbxn/8an0nhdTOCd7DccotItdhP1vujHDu502SJCRbJUWRZMLZV96BIyuAMGfAs4NgKRU3dPrtrkb4cIg+opA7r32qCsUZkG93f4zkWEbKMJD7oTHw6krlu/F7D/fVF0mQvye6pembsf3YEnPOQLiZ/KGW3TJXfPBTHt+s8DweqbmYwHBA4HY12YIH7wJN21Ijj6i9mF1+ikU/eeLcbxqXZe2LClZr6bHmgFikI7XUYAuE12CHOllcbX8ljgj4Alz+maWrXXDSx2XRdDsHGYzf4UKHHGN13l3oy/qiGcrRN59Z9SOTH1M9cJzyVPFziz6Q7qzkyHufPNNPg3OJcR5A06zrcOscLgohgeOdPOm07D9vVip79sqsnOExBhznkwO05KHwfKGwWJaO7eiLHRlR2apsf+KetvmWh9ZWxt2ToJZ7b3WbE0ymMpMq95VPg8A7z79Imn63LEDYiKzQk+5FFImM1sNB+69SaycuqFrThciQkyajGU2udmSkR+Bcaq61lpIU2NbS9X5AiJukG2VFj0bW65dmC2Lf7c109OwHTWUQLG24qVjGGwlFAptMPbaOWPajK5OMNExqfuaCkDfwvcO/TK3Zz8/L4sA8wkRR3oWjSjic+vAgY80jlYFC7NvDzYqzOfx9ArJ2wfoSIMy8XamU/UxbxfPBlMzH+kVdCpbEw9zjhPt7tR7tfbqyQnTPXAObMuJO0PSjvg8MjK33lJ/xFGGl9RQZ0TluxHcc5llALYcmHGqpmkH7ZVO973v9Fcmig9mohj0weJ2IP5YFKEDaXA9OzWcyCLIQ16JstQvBQOt3T7tKCQHdIR43tTWVhglbWoGNHxtqTgZB1i6v7pVvxLIutZJXJnJeGI++WVERO/NWYBgJnWmcG6WZWvkGI5/2+LIXlDac6NPq5sA5yS+wEH+3U3FLjrRe6zVynlYBKP7WSqki3LIxQYyJY0JH3YUFqAJ+Yj5ChIt4AxlHyGVNA4CIsiLITenox37A5BX37iM1QE2OwajZsXLBB7Z+If7lV9QY3jThp2UXxm3ielag8m6BcNIRdQoROTIul3m8A1YecRswz0IYctjrZGlXdY6TOkxTxN7kFM7mAKQOa+mB6CMq6A/aAPD7C6V79GlPDXt7r50mW4WZ168BAWPydjcCh/IQnwtve94/Cpe+2aA9q/TSmKG8uunYnYgpriYExlLs4auvynPCU8QfCX3ec1bWvO+EFxrwuEHwytf2T92H32keG0eKHnTko5FyYCwErK0iJ55UjkYLXBKUQ8TNuuBaHc6ZK3moyr0ASvIm8VcsbueufNKDY4KWhTujMozlhxbAyzNxKuFkmZBwAFXWJISZ9/sdwR3i4CWjR9Ympudj9BAwglAMV/xzZ/lJAtGiUMo3NaaQyvFJ+odvBPPxPSWzQZFVITM5LKhJyWuohjbq4z37cePwCb0R9TLGp4BVAi/Hu50TywAzUPivJ4JdztuzGrqU03BbxY/1Lmc1w9mTRs4M9RW5VVkci5Zom+EF0DLNHRYV2SirUfX/4JHC/+fdxxUd0G1qr9rf64nuYFnp4zywZg27r6ERZhsaQ5zsQ7m/7Fm4hKp3iqcOJY4MzmMgmHyDOBaosi+XPzawyYBKtU/87wbNdN7sXolB2jEFn+sPoPYYXkDJbJo83xf9z2yqujY23Akm1FWMqQ4sS8WiFrlDgo7gVkvPo3OFr5XS6hTCVyGdLfaNXVLJeZV3fJbROqJEaVpgetNresG4NKhGKKn0t8UWWV8vLyaT0EHHK+X1Ab4WKXuW5grn5UGmF5qxWWXMvmmf8hkVnZtS0RBFF29XNZWe5dnqcoCT9ejJASZpe7NzESyqA9d+jShFFvEzlh8c8mj60CGEO6nxQ95p0ALALf4zmcrNhpsF16Kwkcn5YT6B8Qwx5Akf1VA78lrFppjQFJ4kmjgMW9aGJMqAZaU1vVJORVkSiDk0PnMS6B/sTieXg7Jh/MM7AG+RgK83IPeyKOa+BcUGRxK25t3U0bxnj7LcQc8B52kr4p1EPX+ybqxejEwaawMq8TojzK30HICOqs1u/yEtwdxQQZER2I1vGqYPFxrd0U3/aZWaRJO42hcrD3QK8NoImLFoTZwCzU3Esdh/Lf5GZLJRZTJAunqrnYarA/bjculN9tacIi1UAsnTaM4f2g/wu43K3b5aBMYEigIvVPqCBT1vpc9ntp5jSW/cD2TDFZRa+h+0WfUGontOIOpEq7r5v6XnkP34FsNYp/9bDQu5pQyqMmJnKbmdwuE0bCsJCCn0JPC4Hk/iwupRvgD/m0TwgWLbI/n4/Vw662t3YSkYMfnqb0H4DOSS0TB4Si8CUIB8Ir7S1hkdRq0b2KExFefx0mUBOVSya8bhcA9JC4m/D5vpMb55zxfr/dQnej6df1+6wPxsq6qjTlvYKvBlrQZP4fRlHqXwxUg+pnfiyBz3yOoOptVianVROf5SqmuIOHFggAr06loB8tMcWuxp7tGXn1vDkVMdetYE2qmDGMLkBq3zomSq4mZsUrhnH2lWVRTZap5v8QbSQniAw5cntxi74WS9zY/RotDDNrqgBI6ZqmazwCdGhF+i1uq0ftk5BHGjaoFWK1GiaeKPwyhhWD/jFCJKCGhmReqI+Nr89ytaCo9GLoTRc+JVik0r3hTQK3CP5ImIGHnMuMeQsmWIo5I6/1yqSldY64ESYcsUuh9ihJ+cgPy34CkiBYynwIulOb6lkcFNnjeVa/vVESr7mZ+X1aEkYwqHG7CrYWLojdnDmXY2v1SXDh/kqmG18AQqKDrRfJPfcM/tJ3teqrWzFSB13h6FghjTvWRHn/45TS3sOFHL6wbljVNLISRv7es2tN+hh2e/3tK1Znpsntwjbxqf0aJIW7+e1CTpEERWuJG+CEJZIFCi29O8GkiwOvmoGim9nBpT83SDHQILO2t49HN2s/33h/hzPIp9RacMkVSwfHHR/q2KSYyx2lEwSHMGB73b/5+isK2hfuri47z6ATda4lZYKuuXzYEjIUrV2BSduBVZXAiM+ErWQKTkqA9pYIQL7mAC5/heOsliG46V4fvjpt+Dwr984earNLQQRjvElApvlKBB1kK+i9yLK+HRYPe5B0o6R2YDfYlUNaqPROoObSBFxrRYO597e/h5hjrZeG/5zaGUSp20U/0zGmLx4mAxr+Vj3CDwUQhehoSAqtap3xOCX05WaW48PfbinhWlCUKnhKVjInXU0kWGMqxDEJFb1OmCMNccMaFVFAhNVpPKgxDCcb0xbyOzf+fpK+v6/MXkKOP74+vkHElOQRUmFxYx5K0sX4xGC2WQ2ddElhKiWh5VZuPfzgziR9CZkyzZHx+OBw6ejFKsST4BkjmrK9jRjBTlsGEYCw5WavGdnlyvbUQvG2XdetO5rJ93Mzt8pCB7eqPvUKyCluBtN84VdmAmW2SIUAkRvZY5P2FxW6tirL30KvcNKrNMOEpZdbXfrGa/7eXQCOmfLgG0b8b/5SfzYEX3FVGHMOO9UrmqoDk5oCw84K7uJ7W7xF3ebk8wZOl9zro/fLyh4c8Kdq2LZkFR7bw2BC/y9O/Zh1m0D34Wpr3WyEdpZ53bJRK+lI69EFyWC95iI74OsVVhQI3roK6RexaJ6FQ27ZIsC2ormJhTPtvnCymvHAdWOYjqRqpSYe7g8S+FWhNfMOvbW8tAmXlvXWIHrfGsc9zvWy7u3u46dG4+Ko9nA1WzYPbrDSwE6iHIltdtSbQ3JGMxvwhxzooDpMJhTniS+ThdD23vZt9k4Nj3gPe/adkWl06DDK7UQ+GfVk5gdwcKxwt4KDg2mnjNZaM674zEHgglciRHFb/b8RyubTqb3sHjsMsezgc2hN0WZp5IS00+UBfimxJ+F/JIWu5PTiJ3AMMkRQ3U6CMHA1wk4wsQjbREIoVye/kE5nvdhvbThczfyoc8tMJkUsqnEdHdJJAzdIVGbYHXzxCz20YOJraZWsL5xJlyA2aWN9JwweTpRHMXRwfmjIQ+MvmRN9aw65bWuvVotUExr4ha113+gZxfS3cG1gkoGzLckdcwfoPpi4wwOSAmOegxvCuuYMfbBvqJaA3+X7VcWbfSadaLrWwM8cw9qsCvMYyZU5HQIomgdLkqsMKNedpPwYv2xNcA+xXY/joPaq9v3+TQoSGJcOUXrW3LUuikJONl58ebLXr9QVyy2y5OsCXKulFhJEqP3o/Ba7BF07MYvVcxbuIF6FRd3fgoM4fJcI6f2scsJKD+PfVW8YnxXmjiMsHNQeclWx3+G2rtgjd1r1vaxorq1z5837IT3K2UQ+rM0qvw6w4uA3IL3Hs5vSY29ZQTlL0Dcl7xbJt6SEIUl2E/rJvgeHMpi5bxII5mPqoVU/hUoGotKV24pzrs7j0tTkutFuYmKDx2TNK3UaO02jlALEfFAFyTMMNfnIP1PDRUbGRkwumC7EQDBZCJSUztYRCxxjLLJ2ysKGJ57YZd5JY66ghxy3uWwPbzbHb69rWgYtDyPhqQKSR8ufiH2k8d52c/ZwUfYtUzQKSv+8WMUFTa475JDP7tj08PDW9PSy9h+p/CJSEAgsL5g/e6KQ8Ulj/M1VoyPxNNH9fCWWDAYUdT1VRsXNKXQWnY5xt3Hevjlac+oxxWVRwNUTZuFme+Fq70WMxv1wykStnj/VFYTC4p+SrmpcMUZCtTJm319WWmNp/a9s0C/aCP30iZKD8+C17/r1Zis6EpfR9XoVCR3zhAan7aKEvxawmsnCAZhYWkTF7YvuN0Zzfa0GQ6ef2erksIA0bKT9zdmnSf/Fp6V/4JuUqZk5qXg3N/oFkc/OVos2bqKUoYMMwy0dGPgbhU5LHmqcILjM7lKDT3uasCL53psqlGvDIK2f+L3R7nZXPk5BwInV65Ai96oQG5DV/2WqE7B3eH5Aw3oKrURCxkoPqMHN7nrlEtQpH7CmHHu8MvStr3wI35NNeyTNNUHbjwrqk4WOJ1vGXoX9wxL7B27IWtK5YVkWbQ0DHU536XtagxlN2kJz29FL7282ace1g2iYGDtfdEjVKnmImAmH4kmmu9NlhYXzDYYKqeT6tzmFDhrMue39kM9+t9HnZ7CssGyJDjTCESKVkz8tha6mMBhBjvLap6n30CfxVZlfAvtX1sVnGZHH7E6+s7YNJH+vS+tJb1r60dI8uYH3ArdeM2oM3eHkn6E+ou/O8erqij7lo5EpJxGr1zhC4MDmBY4zEXns4qMljZoQ3e3rzX4v//KFBs71aS5UliWLRqY/2N+9taqbFgorBGdkldJj4d1c3FyfHY3du9tQopuHWu4OGV5JVmYNF0Oz967Ao+hIpEBrBKyOav63X2/P7dytmyPr68mim1HVamR5WfRHBiqse3fzfd9oFBMRJ3PL9JcBZRWFbyL1vUYND/HIfDjzrpmD+aksqAnMSsGUxb669C5Al14znV4yNlq1XKTkEFmJS+4zbHjYEV1GQXxJYqeHHgrGmYg8DYNcKjjAf7oMGdxrXoYD/m+1vTE5vpyFDvxBIH5YayUYP/LutfaaVBI/r6A9sd8Duf19CPmsvg+wZjHsfW7KH4EScUWz265pZ6ZSUofcpRkXCMd+fiBSStOr7LXu+0S3LBDCs7Hh5ppgmpQy4AVrc/Ysuz7sG4JumXGdzy5KuVp0lK6Yv73ZqJm6lFB4k7Bg89mvhqFUH54zfxeNeYbs6SYZ2eCfppTXVufJhaX3GG5rQ1Dl9KOKEUs+6y3sBshmp93RFclQYHvOhUXgdjh/hkdEwyZq8KcR/ZQS9PpyRKfFnIfBbPLV8uM1wuPfznBryKq+hjiSMDCfD2+LUDK6BoVLwPvlRn8Pk+JaalOKm0A1orB3SpwS7E2OTs+cRBipgYDfJRLs/QpEw1BmwBfRMEyR6Fj+VNCaEWt9jyN5FUV2Wx7j07hSE0otiki5lrRaXw1pvNmdyhQu4rqr4pl5VHCJoOunvG+JVVwORlKU7rtZmV7RG4ZuQCIUzxVW76GzhOey6iXpLDQeVHwASRvrZCiYJ55Zlss/aJTTAu3HPqIHjil+VfokS2QJpiHnQXyPxEKq7jdZIzj/JtaQsvLp0pZj6QHYUeSIK4F0fnV7gJtM+i85DU9ybRrlBFI7cpVoHyESBWr4W2Ba5sBwKXYc7ZPqvaLdUIRKv7hjozxl9jVP3aag4XZXPr4B+IoaWpphSRT72RfMecgg3rzJsbCNrLLr/CMW/9wswcA/FlB98pgeucue6+t7e9ldOLXSVMiTM2MQxHmhlJZqm4yvlwcd38ZE+uB+LshoCRGFuLgI0oBk64pr7VGo6iZygTH0hNBr1QibIUHemmee5MopDP66NJ0xL/KRkOUnpyPvea9LQ6SqR6hbCvf06NW6EZysdTMo8H0U94Um5kendvg1uFaOK2RLJfLYS8CeyNbmYgRTu19LzNL6zhecy68Zrl0WKy1P3Ic1/biTpL6gJSAzeW/dtGEuViA2scjXIKUjQ9T03jNzMtgWof/XBRYyEf2gTP3yddHqXNdCQCSvkeDVhf3T6KgEqFNFtekuFsF4vvZegK9u2rVpvwNjLdMKYpVPve63Vgx78DekK99+ZtnOVEHaAhUs40qzHkkWT0U68V79LAYWuvxklPoJZ6KKa+0iD0QVrD62/4wmY8wjlRb1fWIHx9m1NMv9y0KB8qSCn7JbXfPapnMtHPyFD+q/BatLUZMTKxuhoeVqqGl1yg6c8PHNHwjhsCeMmgJC5erixvuBGZ8zORZAyg1E53jMncNDSpOY7YuGTIB2fhGp9gAjbREgl77SC43eOnKOLkF5aNWmG3abZawUS/jmimIqHBZNUSPNs2bs8qQmL1XgUZBrf+xdhvbgLxLHN/bQaHqGJm8BVKF0fJHHXBcfPbfyAzrksmdnpgHVEy92oNbDsd2t67X7hDn1Ow64saBj9RgReF082hh1Gr8DwmN2kwVoZCyKlqIWT+Zbmjbv8mZ4BhWzzsi7NSBfUvjT32sAMafjOxbG6qmgQq9yh7Gf5AGP163y9rt6HWmg4BvgNKRgTr5mkJstc5RqOiC4a7xxhwnEuMmP+UW5yqti0+GSaUA9TBVZ0r1bV8AaOVFf15X5zv5XrtjaX8v9MXgTljJLhatfw3iy7CaMfgMTyOTaZJ0FtSWNskZES4ni1w8ShF8B4Thn1Q72CL5w1nw+HFQALebK95xwCwRqUX6N6ESA2uyFWu1H8iM8CL9/Fdr9uEhOPIviKJyJzZrWVCV4XLLrV/9q4YS5/zzQ/bYppoamYwiZq/WcIGVcxO27n+zv4I/UrBMm0QjDFBd6Ju2TwN/0lSBoiwJPJZBrvHw9ezuUuw5u9wvH7k0V0JN2Pq9Yxno6SP7Pxzz5sf1OcINJbv+RFGHVWJLko79hm6uIsn2r9TrQOLQnhhtAGr7YKTJk5cjDvAtDj4s9OWqkh2kYbYZB94aWeh8A0ZhVoD9z2cYuc1ncDp4Ui5LAUwxZRNi+FV0mHx+cwfR4zCtPhuiVYRO2y4xBbvZpOca24Lc+s5LHc/FjmmzhX7t0k873shR1JyQTMGUpUlOhK+S0J0gjfSXa8Vbi8Kj/07S/4glN+zN8OzBMG2CeUNwmCxiVaHyx4aHURK9qNTQDY+MH0sXDl/Xt5GBIFxk3W1EFm/VIF2N1Q6z1LhXXBcfbyaH0eiCpwiBY+n6Zad+bV+ycj+wD/kFsRZOHQeWV+UdyHGEKAFqAD5aQQcO5A/gXtzUs2iLx1lZnv3KEPw58A+ojfRTCgxOX00ZlkSSamGAfhMT4NroLTSOK993rTV3sjjUutRETF9zIs9/jeKIxmC6QJYWyf4y20JEZx5MjeCEOiQhIN4w2ikvFS1HY7vYmJi3p/1suOw2Nm3HziQvGmscKQ4MQ3yqt627YsKAln/yt++b7vhSFKISc7fv7AQPV2dslz4bJsvCa4oMc4UsFsixwb8dNjBXnHMstC5BVkYXeokSd80+0CHkC32YQqduatJweSNmlzVTFgkP31DJAm+Ww1nlPPljSY5r/WSxculZaBl7sbdgX1JBA01zgJb7wMSCbuuiQ6+ymQG814BP8szZ9aWAQpN3Ykh0aaA0W6agM88jytmEV5has3f64E86u5DE5yXwgIsvI9HYxhbA4/EjuM6DXD4UkjpvwxG+M2rCjgV01iu2mbhlOFSRopSaZKwRfK0QIIvLo9jQbrMF7DXCvXBtoJwH5PkvNpQ3B7EZjB0O+hg1RLH2vqf4PwZETGDZOxehCY35dPaS4cXpKZMIm8qo90xEDmO0o186szecuI1PTaZARdQ39qUFjpxqObZBJNufjCWIE2LylVihs91NJrZ5hVfBWcg0oIz0gt0yzKmAl6jmDHE6uLLR5Pi5MIv31ab/MHNNZn3ZPl6Uow8hTs91FDY0mHOXlXivCpwbSiCWJqaUs5qJiyl3er33qvdPrD7FIhcVBJo5jVQqE/PSoVBJfYyRBCSwW31UeecgW6CJjjW2+253mvvo915SqWdm+eX11rKHvHSy8nK2fKynYnKR4SS7+BIvwsJ/ao1viWOBXlxWZzVunYEp8kSqUSQxgfrnjwTVmT/uYXvrv3hBDKhtC9QEnKxs9gUDOBwr65xKwrjSEO54tvH0WMHYELYtvI4hBNYGrJptAu3jdyXUxWbNHaLmZZ2SVuLgwqdayUkW7Ra++f9BSgVXoziK0qddTbUckWfclm2mTTAvW09dMBX1LLaZDrXH2MOCuj9Cx3WeHubmwjS+rsTjBeWYzX1vhlmnN2pKWy3rupzU1H/AnVd3OtrT/GiPVevutkqu73wUr42SrSbobSqOXJelmEzkDjUt5Jq/mVfy1efEdPhK/TlCz4WP9WIp6vuzuan4DbOTBnhSbP8YO5LoGSZWGqQpFkVwTmDesdAO1uzvYtaIm3Yn4TwfcYVmYpVGojuQvk7RU8L/M6b8iJhUfkkC4Ng+mAc2u7TaWsJs8/YX6/37e8V8odIqeau/nYFSlWQfS0T1KoSKNlriyEyky4kzyb1biHBmgT2jNCYWHLcBgoQPRADuUQFb10s1DkVcHY5jFkik4DF4jqniR3C/Rb4qhDbTBl/erkH7G2PmRMJnlutAZzMWlL0TKzxM9T24m5hRLum1jz/ZJfHqxyEjotemUi4QBkONzN8uWR+JCw0B3ta4UK32J64ogqKP8Gr42g8NnBCISDE0+f5nSJipaP/mDdOuBuMIGgjVRN6mHU7BMNCpZrtpuTyBAQxMwrq3LZhQ3/56Db6/sjyFP+0YDoEo0WirEnHxfmgbT+ck/QQeIhHJMOKW4UkepClh5+wtkk3OE07Ty/Hgb2lxLgelY1DIxniF02upTJR+CBOIH2GtMwgGO+LUcmCoBwPzCjX29b711c1xh9mLaaf7C5JbroB5eka4POKeGYUuAhoeEhyy+YTjePymbAILu8/QrRY138172YU1Y98nQ4gEvIzu0b3ai9WVZezLySS/cpAnKwoLnlN3e1xZ1JVrFhJ70xHdjwLv8uA6UGuKXY2bcGYej4JiiPkt3i+rFjOGPpz4gZtiQ4KW59r1lSMZQ8QXellOT4ocjPAW47g4oTH/jCKdq6eOxh+V0seq61nNVLSqwuXJyt9wiLvLQjrehqklXsugi9xsjBNz10bkgCOrLBKg/iizOSf2ySiw3xJZ9kZEHf4t1Q4n/eoBHEF5pdEjrofyCHZWZRe6JdsBsJinkPht1C1mTqy+feri3yueZagr/qLMP+rgG118ju0Dvuhp6w2kjGVZPuREq/PqdA3zJJ6HpH07/MUa9VnxzHDorLF6X+6GYWSlCxKK7vyKgQC4L89ZfwbCMnh6rpWNngTox62lulHpbzcVq9YJCd8lLVMYtF9crlTM6yF3Waz6dkfYGKgLKkKjTJh4I+fLm5/SLpLBY1Ed4un944mUL8jf0hH0aEoSsxGkDMz4DT2NmgVlIwiqQ9iE1pcrdwII5qr8eiw522gFals6jUdsDlh4++UXCsdHSrjj+vDdkf9SJjRkKdEM7UAG2agyjrWf+K3uff7IQtlGW3S9ZEpJYoRgjnYJUlJHPSkQpNTEbiC55gjWl/1EgcfzXj6T12lhjJwbBBO5kJ48ukbRBJZVZ5Sc7VzDAJ8z7TYl8arawZkHcw70fvMjIZ2Sj0aclhD6zJI1sacFA2jxxyGEBX9z5LwqnAWcCPZl0bu6pIDGK/JilVIY3M8aQhWGb/g4GnSatYECMlTJeg6G/2iFsTFvBL5WVLDW6alqJ7yZZSlo/mgptPbdneiOkeWe+Z0RuIMpRiixkp7oJgiZH/LwFOdizUVtQGTE+6HImmgr+chZRUmlKsjTZUJjyR8EnZe8zHQrslSIiQNlptxVLj+8iqlXDxKqB2R5klgeWpo6GyLWQy9jrxIqbQeAQ8DQlnqj2J3ggQ+sJ8KWuswSsu3QrFQ3AmKcLD5gGamLM89wiZ3HAEWOYnKMYQmHRbgCA/Rz9B8GjaxFQKikTtx6hbS5KPJNCvZysow8BltpLhTtak/Ln27miKRZd+1bzSBhzrKqEIeuCOfHJ1bzG79ff7N4dIR86jLPgnIjOhuEmxJ83uNyc+e05MneqwVAoyyiDlZ6w2b6hOn+MQ+Kaco08b6XB2tAOvf1YdG7cIYWtR9IA/WCb5OQG7NV0T01n4q+Ae3W1onQym7hk0wEkjizrVy5mUBob9NlwM6NqLM8QrZAmz4G5jbprLSdmXARgcxXxPmT2XAHyedNVMIiLKNKThY47U4WCRrtitqQFP52VvUmxJhrVRahZCbBM0vRdsaM5LSKebW9cnBgQ4eAiPoQNP2Q8XM7kfLGlHL32jr6jnAx5j6yxaKb3uh7v5rz5FQqZhNww0E+nL+WQaJJwNnluMoeXf4fmOOZxzF1od/AsuRGi1o7T6pS97LB1Ylvz0FYGSHRYnPiswfzmSN/aO13clJvuWWPLYQPqCMwvEQk0dj6ZrbelpVA8Cevz3NDFZYcBWnJkvgHdrU1ntXFL8PZJlWsQ4hk1SU8pHEX7gSrFxPl1Az2scw+ZFSxEUQUzr63a5LKrhBOVEWxaaTRKRGQK7y/vPE68o2zW9H8zM9UHftSqhnGSb4Af+PKZRyQkFLe//ckTQpwseJoDZJA6ooeBKTRKcVW6FhNdC+Otw0do9ZR58DbgPnZVCqiJXLtAJ0hXRpaQ+iPxZiQWrB/a6SzrCWBpNO3lG1oFa7bY1zYvnyR+2hAEcvLNxNHBO3CaOcEybLV4viJswcWgzgsDCcEcbl3PnjJxT6GNwXTKy7lfW5aZtCp4zRR2oIoBE1BrT0cAmRphkFm9ywh+ZHA7/S8MkRHGEXxTDGYlaWZyljt9PT900WRDCT3XGr8bSUSc5+Ov4uK7wY3yfBD1xqyqrMYd5YYhYtErX3HQ6acpi9gZRZfBcc5jiB2fhzGFj+hU6P8l8LJcLlLi8eDNKo8/Kxzp0zaEnQBOHn2cr3Irau37zAL1WY1ld12Q+yfcqeFej1COMY01gkea0aVfohNiftgMP3B4sJ8D0lRWda/aKgsw3mqlWZFA6hbLv0MLjZI4z0HgvzdFxcX+3ghHLLyIbiNhiROWJBSKa6XGyUO3D9iCvnemheeroEn7kTrKpErX8lxV4rmcWTmJTw80gvjDMvE41DzpzLMrZ2LBMMWSEoeadRMp6v2hRSf9lM2urkOZtz9V5jmEIpFZY9XuSoRAV4ZoIkObrx2vnl6e73PztVdIB/6dzFmIDBcCDSi2+dt8s7f3/wojh7cn6cXFGxzbUYDL1GL0xHYSqYAShI+WB9RJwAghVJrfetEzpNHwlOL+xVRS5okL+BSG2HI/lzWhVIvLdYJzsv+tePIKQCA1YGgkxykhU3CwiSrj3oTRmmFK7RxBhGaapAt+J3bV+Cb7CdWbVJLijWXSRl9Qn679JuGzAjdlwd6nhJmqxKC3YdR0iieMASAmwYZY2fQsea2ShbwgTwOQknFLsl1i/KQm3cJoMFparXelUrWVhYyp6xGDWfX/O7B5CR4dpMWuVie+E6BzVLYQG6DKrqOLbCnvL3AxJWROOE3L3qSaTgg8rcn8kd4bNAhYmSWMLM4ev3dNe7WFQFKWOtwWC+Ej1jVNZvpri7+yL/A9O1GczZXn9V9ArBC6AQm5KX5YP3hPgsCJPag+HKXdgEWcu1cvgNtWJTSpGm9iZmC/cjqltJs7TSSAY0l/Nk59LTKSa0xYVHT+HVACiBLOw7Cqbl7BkOA7NSICUf2e09iryTpn5n9XQFJggKgDrmU4femxO5s2d29h4vbqYfAocqutIk9FpBkqq+9IqZvkNAL5xsShWZzQORF6fs9WkQyoF7KUtG1EUFEnRVFXEye8/zHXwvcpUXn65uz2Mq41IJrNauWypiiopusbnlQH+H3EUgsx1UWA5SgtuRCeESkfBCYCYgighyVLS5xJJYQKbxc7wkMdAGBIBo8bh6kWBVrkMXWJcfPQUNc6lP3FvRG6Xh4cbaNh6uL73N9197VliIb+RfAX4LOQoUbJVVrxPJsySpemFyUVa7szQ5ZY7mZ5u/iWO2lm4k3LAiO1zM0HWGnDok6M4P3gTBrejHSeuUdXimSfuzXZlC1eZGyatqh8Oz16Vtim0DaBZKb5mmH/2qwTRNolBlrw30rCxr8WBbpuO57w3HhEEb2qvhhnKKWv3uNi1gqaaO5FxnzUzkOWbmeIT1bgkwpLEAStjFyNFqb10lmrBnAUQETYdjql/xTCPo2aqAob5wDlUD5TWMGpYx0f0KtpRdr3WEtziYeYbAQyO9DzVeh1TUXGG9ASsMvpPxgwXK7bg2Tf4xdaJqIBv4aye9W5X5qKcrMbr0ObibLlk8Ij4qq2HXTo84giPrS/frK6aLfog7syA2QitTv9fbIcb/K1LiXYkynDIWB8ZiJIkBNrBwoDu992m6sDr+WnNA4sgAFn6QaYIpuifH2rIf8VGZaRGhT4izyP7cVOptLNPURDrzRchXhI0ppTFZK+EwKf8K4AxgHJhMYJ1B+6043wqgpF8z4stWNHbs8zbvLtXaMYqSOgoEiWvlwD0hngtyV3VlSePCTy/ioEhTO//f1aMdxyZHsHbmFnD7XRLO0O8YHdCgNNMA5X93DdnnKVlrOfByWC5KfqanjbFC1GY3ACfqRQLeaQ4xvbFOS1lvbHgcWD8GYN+3XHRsO3Rdv71jq4kefcv4mE6r/Ma1++vV0/tw0m79Czi+llqfLZl2/r6UVrtbJKFWT9CFT0wpx8dS41sed2CXHyILVPvPyxsTKKyKyGo/KTUy4+75fIoSM+1G2uOE7yZDQTEvQRTnZc4gaqLiflwlF2v1Za4F+wq2CCtXMnquxleo2WI+or/tHc1mmLqj0Dr9c3m1ZX2jeZWTZ5JdbUtXCacKHI5ztQjInMabh5/Zh7oeogtpXSmiBDNaEKQhmiO73DX0jP9Oos/B8Plsm/hInb8kdbh/JReIH08uqmJIjas4dH/3OPGdUb4uFTgEELinvqcy+Q+76vXaRzdxO9QzfLT/ZE6nWbixTk2WcxLfh85C9E4gl1xbi3FI2abzzbERMXNV8K3Bc0j/2FSy8eLx+vxwZiX8vb2mB5L/WA6YCCQxTRLm7eTyxIb+pSCnBs0EBnNze9v3NzCWMjyDLdZuTv6beYIm315PEvpZI61MvIGrTC2lASpnGLZhnWK6piAFtTOWy/w58e9QDrSJ1EM2ZfHpfXi8jj+W+b+SKLCbnv0LvpcZi7SzfcyzxJ5sfPuOrhJM3nbfaZVv5dvCoC8E2W5MiK9Ij5UNDirKEDj/DW5+ANk0b5nHYrx9Jx6PHYz0j+MeUNX5mjnBu8kVxf8lvQbzOQ1W0udgbg+QQoDZSnjUWbR/7Yt8giPAjYU+P61ZWJeiQyNqQgJDA7hNrhTpu9MrbifO/cYjbGjW/hKQiYMlC8UdbU7fNHfwgMutOgwlfEw8TMK4nsR0/WaYw/mZPnl3Xuvk+tTrEHm/AMrkp1HktzUR0+hYHsgkZtleH1aYcYCVxsrfsieiL3TvvGLapmsG7g/QHdhB0qrqz4GbVktk2GtzZ+ZImRXaBznpyfn/JsDnsQnxMIeERYx10QBTFgVjX0zsg+ROaKhOzE9+pOWIgkPcYjUQPwHEMlEWiWxJsRXVOPowfrfycc7ziz7/hKPC4hrv7ytc1ITIDXECycce+2w7VOvfngTvRD4Ooc8JI8qPfTJfzLqAJ1zij/vo3suF7w0jpWztd4g2/NmV1i9kVu+eEMmHigK5B520l7IL/IZy4HjahYeNuvatLguFO2ZQHIgTVL7y5sR7Y50fD4iSIiYLAAVDA0VIWPW0YJ6xS5K7ZQbq+PuWhwsI+n2hbKVc+ieXbrYNq0zRiKxmXsqidGCyYyApmRO05xkkgHx8JbHnJrd+9hIxG2OxQD0hn41snIWgM7QzCZuBY9kVqtun6bpyWvf8lRwY2T0n8lHm1DQTaC0JYCcseSf63n9+ox5Z3uIforfO0tWY5mCgQsonYB2puZv38/f0pZodvPmPKUva4S1nFqdIBSRolWcEM/Pmg0kMgsFfsi55q90qKXVBkOCXyXgTXkOQypEIvoOfvDWttQq3P4+D/ECgYdhw40DdQvWzjpyJ+A+uGi2olAtc8IVcsugwMGcMuCv4/pWeujdcXtdn4osHp6uLg1tae6zyf3vlu7bjaKE2sOyNY6jmIxVJeDORiVW0LHBnwq2ddCH0AWuZ1PrcQXNe0oa2HxE5E3qgUbLTcuPQ4a9Xn2Sq510W2nvBzdP7z8lPpEnTvr6LAMfq/dBALIurYaoE+DyvT2yNr8tpqqXE3PlFCEkMeOB3IkM1eHmx97s81VtWjh0IvDlQ8o+SyShWE6WjS0p6QFsJ32lq9gIT6doAOa5xsFNC3rACTg7RuH3fUtARAsbug6LvZTnoB7ZC7NSXAKPIWQ4wxVSXDXh7R45i5vCORloKse3mSP4j5n7GQLVJcdRbnmTk93h8d2SJaYB/55KNpVfTSW0Uo3ulNaWPuXU+w6gfeRHImeUjsAsak4143kbKwAxXFuYfmLgrtLrM+uIzsu1mmG9Z/Tf4+P1GDHUfsnkRHiNE3Wvtf05tXUJSDP8/Ydklqw0m0NjdU/SFTTvvM+si88ilPHeQn7RGxcZl09yweEuotFuLOKJ5QP2ERoJgrPWWb4Mwg0uo3WWuEOd41omCqCsFus49BASpvg+zmEC5zTUXXoLPbH7p7U3PPs9AoyYJr5ecKKVbT5J8hetSOD9uZGQ7jFaWsNuwKdiUL7xnRwPLLx6DYPx9aJmzNtJG2cJFmgt2pXR2bP8CIUiLN4D9PRHHFXQC8FixsDu0B3faTiPBMEwavyijZnENQ3n409j9kwU+M22HZviE8WjN5Iky8jIH8fTsxB/Y6FZNZ3PxKCsC28MDwvPg4KZTOLg3RjzUU5HrLrnt+wHNFQMRU9WQrpYznkgeI6RHDlMfzec2V3rBDEt3YhrbmntUCdZkuUFE3vMbI3ETcRH6q9rreeALDh9I9jqWm89ArAE62IUb9PYpMGWTW8ClhjB3g14U1ThQTAqkT5rpm0fE98obdRTrrSAXwb3yIJtEkrrJheDgqY1B5YXoO10ZTWBWaQICw8vewAnPk8sd+y/AWn080urcUIUAFQw0CWWiFWC6kJk1PP+g5tnhTHulcFhgh3ZTs092jE7zq72qaS+HOmiZlxCrq/xLsN5Jo88KA3odDo3sJw4+wYTQoyx8VuSiP2OdybpafLnAKhkRo6XMv2J+o5Funga2DsmR/XWQ304LbrOHbozh+Qyc00ERG48o1HTTMZSwiRF9YgqVSR+S4FXdA+YwAFfsaq4Rk3z5bhsBRYips2MOVxYNhB5RsibOsfKJzGK7OAAajbUzUdaZZD4a3im+ThORezSBNbYhmBuTAbpcAzFJ6mEY4410Jnd5Bn4aLlUpcKgsJjKEeNtw/7M/4rmWpz0kUFnC8d3wmVCPba/MNNh/9VfFyj0ahjUpwkv6uvPHSAbP75mkS6mVl+OYnFF/Nh4rAorpBe4Lm095BEU93mnPgltIn4bXP9cfxyu9Xj3A0nj9buLm4E/rQCD0j4sxmxPDXMkx9B46bnO0pp03t4JGyP8GddeYn6o2aPGg3uZts81GgMCwFKcLQsvtR5dhANKziee0OMW2vCmx8yQtm+HhPxU4sn8eMqbFQk3cugUEWnlLfoxYEKkRxxHeJReCJrXUZpjb6434v6MMgPwTXrYSnx86KaNgqNJTfbKWiUd2MxXSnz3SKv2YQpp7E1n5AiQ/BZxz8m7O59uzwvae84G3YoRTFGo7dO/M4ji7p9vPm86qkP8tLsKjgiAtO4WquFBndHWkZw9rHf8KD6OasV/U3m8fDwH3Cj5ZRlAZNH/tvOrUjRRyDaRxcWu48QskypdldIpwef95eXFwy9K16chwf1k21i4SkXDsnSFZgHQxoozEZ6A3m4+7tSvI+W5wHGetLYG+VDbYhhH9AFHZ/Aaia1ZvzWq6oPMKFUYNalgWB06luGVaPacrUcnz6GYqTpu86KFSl889W96/wDMwOvz/vbtu0a/WdEoMmKd/V3c0tLYtuU0LJXkvhTUIU1Y2baqg+Vi6GYxGWOrbBhyOrEPt8SF2/st+cys13mPNpv3FbjpkxwFrG0Pj2k7qiM9s6hT+CEVPu4um3yy+CojhvCMTHYXNYZ1o6cc0xiVM1E/hmNdzPivny1sF31E/HyTsvyjMt5pHIiaIQVBeHDyS1wlD5cuZOTb/GtwDle1hipAQkn9pF7+3a07SYN7gGP/mP4K8R5CLyKjolCgAr0IOcNUM5sRhkrZBBBsgVJYyFY2ik8GcLsRt5O5eZ0QmW+25rbVxzxPoRgSikggOi22y7ai+uvVSsBm+GKUR5bkAVdRdf+aEe554WIP+3PNscZfBg/andnq423sIOMu3q/z8IT5Mx6EdG6dyhJFTjTrOdvStChNLt+9Sauis0AbIwE3k8xMMHY7wLhLo+lZA3qkQKnbiMgm2bmqPMtDGI6rJELY2hF4ub0de4LP8EFUnELJovUaeRLc37jsqORXmLkvHxopO3szIZNMOVTdvoAj/D7y6ui/t+m5+ocATeuUzID9d4iTxLIK+J7DR4RaWv+9z6y3BJBY6+fu2p2xAV980WvzT/foMmm2qZG2Sqq94xOTUr3hnlCE/yOBT38oLcdreR0t3kgK6ZCrBsy7XYTqhG7m51GtGTe/B0dB17iYg2qLhn6MWzeZkPxhkxU+TZEo73ddSR2wGxZs+edwGRB0jPUftlBl+4qDXJUYp8Mm86q6a6PWAjjHA6dr9XELAB+25OGLolxtW6ji9SH00pF4CKd51EXm7m4krsapbHCTuc6fCVu3hFAjS/5TxhUTMYcz25qAcRgid86lbCgZ9bigajKexTDKXPXwp2rLIV2yvHGGiqsWoJ4K9pTlSnvF66DGchiMNNuPJw13Axmne7DyExCcSDbPblU9Ud2ZlsjPoIWAYOKWs/Rft4YFwV1fhRQCQkkle+E33JkfvuNJg13nH/yFKQ62qtALMyppX8lB5QK6taXzn2BStKThxtoB2841uKFoDcVPyOnqaonui8SM1XYOswCN/SpTCeZNizojkO5Fze3cn+MO4CMceAq4e6gHOZZs4tzr0MalwhGGeKF8rdY0qJZWxb6V1qtIuEK+m7AKkP/o6zOUBfP8wGzd5vuueELckO1HRhW1edJv/hY2wentcKhWSBFDnZitt3Berz4LMGlp7s4O9ctvfLvddxQxz58IsYegD1sCsog2uUGSY4eCS+D6DD6F8bmFIN4qlhmgsu+N/AMYAV8wgZpz5FTAMUzgL2gCxAEAAaL/1Thptc//AUVfAgDc2PerzwAAeLFX6N98P6hFNQwAPIT6T+AA9PmCBZAPc/5O5kVw/vvrP2XSHOkPx76zGxmEdFfhAnmPLWwiwV0Q2luF8xLaUk61sc9jPvWf0LZI/bTA3SBalvDJhPRdYR/ldVVYHxTMcs0qzzZ2xoYeq8b/1WuHdknrqEDcT9eSDMT94T48CO2l4gUqm4P53TKrn+rmZWJLCfOY132laIui3RA2H5F9V9ktk3sttc9ie0vdGSt6rKnXBnfJ0lFBTj/dTjKI6g+v4cHEXopfoNA5aO+WhH4KD/vvMvOY//jVxLaYvBv856Oi72K7JWRmkvssqLdaOmNVjzX32rm8ZDSpwDLU6/MaEtZewR1QXb70FokvRFpaKdkLbu7274YkI14zJOH1r8zNLBdshyi/TZxMXKekNiqpXImll0MdbrVSnn4qyaRC5Fcm56LRm0HeMFBWHHkxczhvxi2T1AGTypbTIiGFSMxeSvn8OmeaEZNdmfNZLt4OKcuS0ynzy5VWHbtqpZenqiThhSiqTFYhGoaB4uJIi5k/8xZVl4QOqKpeUYvEFSIge0nl8+2cbCMiXJl9LKe3Q+hkSjulsFx51cFHrdDyZJek1Ixqapg7clsh+88J6avkLZS6tZI7S9c5iukoSrUmM3saNVP0UUHbt/e2T0uXTO+oQb1aaQcdj0L7CtZlyEwnhDPRfFFCXOF3bv6aS7r7hNCqzOdBsne6VVrTyOp6MO4IoTXTBI0mLJ/nVpi/q9FkUjoy0n3rWlVtzOYooPfXb1OpNnmPzwDuJXEMaKFIYxZTfj1z8dLXLHJufAqW2gw1AO4pvKtXI/25/sg/dXDCv9nXYMMsgs57IosnCBLbK5pEd7uwDYeqexuCZvtWGjeHDuDAcPHHEe4U0R9UCHgh1f9JG7W/ni9Xngo8EmKu3LKia7IHtXRVZHqXIm7qFAWlZValyqS8ppYp17ydWrNVUlUvLu+JXPl9zXjIMEHmnp/capKmrKFItpxHxUOVt+/PtPygvQNFJeVKRVUps2q3fbnMKFmipQlhyFdkgil70MVEOqHivDeuVHxRkSybcHg7XTHnrkOomz39O4MEAAA=';

/* ------------------------------------------------------------------------------------------------
   Cuadros (pintados en canvas)
   ------------------------------------------------------------------------------------------------ */
function estrellas(g, w, h, n, R, maxY = h, alfa = 0.9) {
  for (let i = 0; i < n; i++) {
    const y = Math.pow(R(), 1.25) * maxY, a = (1 - y / maxY) * R() * alfa, s = R() < 0.04 ? 2.4 : R() < 0.3 ? 1.5 : 1;
    g.fillStyle = `rgba(255,246,255,${a})`; g.fillRect(R() * w, y, s, s);
  }
}
function pintarThalassa(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height, R = rng(11), hz = h * 0.62;
  let gr = g.createLinearGradient(0, 0, 0, hz);
  gr.addColorStop(0, '#09061a'); gr.addColorStop(0.42, '#271a50'); gr.addColorStop(0.78, '#7a4a8f'); gr.addColorStop(1, '#eb9ba8');
  g.fillStyle = gr; g.fillRect(0, 0, w, hz);
  estrellas(g, w, h, 320, R, hz * 0.75);
  const px = w * 0.63, py = hz * 0.52, pr = w * 0.25;
  const anillo = (delante) => {
    g.save(); g.translate(px, py); g.rotate(-0.3); g.scale(1, 0.25);
    const a0 = delante ? 0 : Math.PI, a1 = delante ? Math.PI : TAU;
    g.lineWidth = pr * 0.36; g.strokeStyle = 'rgba(245,205,232,.32)'; g.beginPath(); g.arc(0, 0, pr * 1.9, a0, a1); g.stroke();
    g.lineWidth = pr * 0.06; g.strokeStyle = 'rgba(255,232,246,.6)'; g.beginPath(); g.arc(0, 0, pr * 1.68, a0, a1); g.stroke();
    g.lineWidth = pr * 0.03; g.strokeStyle = 'rgba(255,232,246,.4)'; g.beginPath(); g.arc(0, 0, pr * 2.12, a0, a1); g.stroke();
    g.restore();
  };
  anillo(false);
  gr = g.createRadialGradient(px - pr * 0.42, py - pr * 0.45, pr * 0.08, px, py, pr);
  gr.addColorStop(0, '#ffe2ee'); gr.addColorStop(0.42, '#c47cab'); gr.addColorStop(1, '#341b4c');
  g.fillStyle = gr; g.beginPath(); g.arc(px, py, pr, 0, TAU); g.fill();
  g.save(); g.beginPath(); g.arc(px, py, pr, 0, TAU); g.clip();
  for (let i = 0; i < 11; i++) { g.fillStyle = `rgba(255,240,250,${0.04 + R() * 0.07})`; g.fillRect(px - pr, py - pr + i * pr * 0.19 + R() * 6, pr * 2, pr * 0.05 + R() * 7); }
  const sh = g.createLinearGradient(px - pr, py, px + pr, py); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(15,5,30,.55)');
  g.fillStyle = sh; g.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  g.restore();
  anillo(true);
  g.fillStyle = '#f6e9ff'; g.beginPath(); g.arc(w * 0.2, hz * 0.28, w * 0.028, 0, TAU); g.fill();
  g.fillStyle = 'rgba(40,20,70,.85)'; g.beginPath(); g.arc(w * 0.209, hz * 0.274, w * 0.026, 0, TAU); g.fill();
  gr = g.createLinearGradient(0, hz, 0, h); gr.addColorStop(0, '#6e4a88'); gr.addColorStop(0.3, '#33215a'); gr.addColorStop(1, '#0b0717');
  g.fillStyle = gr; g.fillRect(0, hz, w, h - hz);
  for (let i = 0; i < 120; i++) {
    const t = Math.pow(R(), 1.5), y = hz + 3 + t * (h - hz) * 0.85, ww = (8 + R() * 60) * (1 - t * 0.4);
    g.fillStyle = `rgba(255,212,232,${(0.08 + R() * 0.24) * (1 - t * 0.6)})`; g.fillRect(px - ww / 2 + (R() - 0.5) * 34 * (1 + t * 2), y, ww, 1.2 + R() * 1.8);
  }
  for (let i = 0; i < 300; i++) {
    const t = Math.pow(R(), 0.85), y = hz + t * (h - hz), x = R() * w, ww = 10 + t * 70 * R();
    g.strokeStyle = R() < 0.5 ? `rgba(232,192,244,${0.08 + R() * 0.18})` : `rgba(110,80,160,${0.12 + R() * 0.2})`; g.lineWidth = 0.8 + t * 2.6;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + ww / 2, y - 1.5 - t * 4, x + ww, y); g.stroke();
  }
  gr = g.createLinearGradient(0, hz - 7, 0, hz + 9); gr.addColorStop(0, 'rgba(255,200,220,0)'); gr.addColorStop(0.5, 'rgba(255,214,228,.55)'); gr.addColorStop(1, 'rgba(255,200,220,0)');
  g.fillStyle = gr; g.fillRect(0, hz - 7, w, 16);
  trama(g, w, h, 0.05);
}
function pintarGelida(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height, R = rng(23), hz = h * 0.66;
  let gr = g.createLinearGradient(0, 0, 0, hz); gr.addColorStop(0, '#040713'); gr.addColorStop(0.7, '#0f1d3a'); gr.addColorStop(1, '#22385c');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  estrellas(g, w, h, 260, R, hz * 0.8);
  // auroras: cortinas de líneas verticales a lo largo de curvas suaves
  g.globalCompositeOperation = 'lighter';
  const cortinas = [['#4dffb8', 0.34, 1], ['#b07dff', 0.27, 0.85], ['#54e0ff', 0.45, 0.8], ['#4dffb8', 0.5, 0.7]];
  for (const [col, y0, a] of cortinas) {
    const ph = R() * TAU, k = 1 + R() * 1.5;
    for (let x = 0; x < w; x += 2) {
      const yb = h * y0 + Math.sin((x / w) * TAU * k + ph) * h * 0.06 + Math.sin((x / w) * TAU * 3.3 + ph) * h * 0.015;
      const alto = h * (0.2 + 0.09 * Math.sin((x / w) * 9 + ph)), rayo = 0.72 + 0.28 * Math.sin(x * 0.21 + Math.sin(x * 0.043 + ph) * 5);
      const gv = g.createLinearGradient(0, yb - alto, 0, yb);
      gv.addColorStop(0, rgba(col, 0)); gv.addColorStop(0.6, rgba(col, 0.2 * a * rayo)); gv.addColorStop(0.92, rgba(col, 0.62 * a * rayo)); gv.addColorStop(1, rgba(col, 0));
      g.fillStyle = gv; g.fillRect(x, yb - alto, 2, alto);
    }
  }
  g.globalCompositeOperation = 'source-over';
  // montañas de hielo
  for (const [base, alto, col, luzc] of [[hz + 6, 0.2, '#22324f', '#9fc4ef'], [hz + 16, 0.13, '#18243c', '#7fa6d8']]) {
    g.beginPath(); g.moveTo(0, base); let x = 0;
    const picos = [];
    while (x < w) { const px = x + 30 + R() * 70, py = base - h * alto * (0.35 + R() * 0.65); picos.push([px, py]); g.lineTo(px, py); x = px + 20 + R() * 60; g.lineTo(x, base - h * alto * R() * 0.25); }
    g.lineTo(w, base); g.closePath(); g.fillStyle = col; g.fill();
    g.strokeStyle = rgba(luzc, 0.55); g.lineWidth = 1.5;
    for (const [px, py] of picos) { g.beginPath(); g.moveTo(px, py); g.lineTo(px - 14 - R() * 20, py + 26 + R() * 30); g.stroke(); }
  }
  gr = g.createLinearGradient(0, hz + 12, 0, h); gr.addColorStop(0, '#6f8dbb'); gr.addColorStop(1, '#26395c');
  g.fillStyle = gr; g.fillRect(0, hz + 14, w, h - hz - 14);
  for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(255,255,255,${R() * 0.25})`; g.fillRect(R() * w, hz + 14 + R() * (h - hz), 10 + R() * 50, 1); }
  // reflejo verde de la aurora sobre la nieve
  gr = g.createLinearGradient(0, hz + 14, 0, h); gr.addColorStop(0, 'rgba(77,255,184,.42)'); gr.addColorStop(1, 'rgba(77,255,184,.05)');
  g.fillStyle = gr; g.fillRect(0, hz + 14, w, h - hz - 14);
  trama(g, w, h, 0.045);
}
function pintarRuta(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height, R = rng(31);
  let gr = g.createRadialGradient(w * 0.5, h * 0.5, 0, w * 0.5, h * 0.5, w * 0.7); gr.addColorStop(0, '#16123a'); gr.addColorStop(1, '#07061a');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  // nubes de gas muy tenues para que el fondo no sea plano
  for (const [x, y, r, col] of [[0.24, 0.72, 0.34, '#5b2f9a'], [0.72, 0.3, 0.3, '#244a8a'], [0.62, 0.86, 0.26, '#8a2f6a']]) { gr = g.createRadialGradient(w * x, h * y, 0, w * x, h * y, w * r); gr.addColorStop(0, rgba(col, 0.32)); gr.addColorStop(1, rgba(col, 0)); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
  g.strokeStyle = 'rgba(155,123,255,.16)'; g.lineWidth = 1;
  for (let x = 0; x <= w; x += w / 12) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y <= h; y += h / 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  // círculos de alcance desde el punto de salida y cotas en el margen
  g.strokeStyle = 'rgba(155,123,255,.2)'; for (let k = 1; k <= 6; k++) { g.beginPath(); g.arc(w * 0.1, h * 0.665, k * w * 0.145, -1.35, 0.55); g.stroke(); }
  g.fillStyle = 'rgba(205,190,255,.5)'; g.font = `400 ${Math.round(h * 0.018)}px ${FONT_M}`; g.textAlign = 'center'; for (let i = 1; i < 12; i++) g.fillText(String(i * 30).padStart(3, '0') + '°', (w / 12) * i, h - h * 0.014); g.textAlign = 'left'; for (let i = 1; i < 8; i++) if (i > 2) g.fillText((i < 4 ? '+' : '−') + String(Math.abs(4 - i) * 15).padStart(2, '0'), w * 0.008, (h / 8) * i - 5);
  estrellas(g, w, h, 520, R, h, 0.85);
  // constelaciones tenues
  g.strokeStyle = 'rgba(200,180,255,.18)';
  for (let k = 0; k < 4; k++) { g.beginPath(); let x = R() * w, y = R() * h; g.moveTo(x, y); for (let i = 0; i < 4; i++) { x += (R() - 0.5) * 120; y += (R() - 0.5) * 80; g.lineTo(x, y); g.fillStyle = 'rgba(230,220,255,.7)'; g.fillRect(x - 1.5, y - 1.5, 3, 3); } g.stroke(); }
  const pts = RUTA.map((p, i) => [w * (0.1 + 0.8 * (i / (RUTA.length - 1))), h * (0.52 + 0.26 * Math.sin(i * 1.25 + 0.6)), p]);
  g.setLineDash([8, 7]); g.strokeStyle = 'rgba(224,168,255,.8)'; g.lineWidth = 2.2;
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.setLineDash([]);
  pts.forEach(([x, y, [nombre, col]], i) => {
    const r = i === pts.length - 1 ? 15 : 9 + (i % 3) * 3;
    const gp = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r); gp.addColorStop(0, '#fff'); gp.addColorStop(0.35, col); gp.addColorStop(1, mixHex(col, '#000000', 0.6));
    if (i === pts.length - 1) {      // El Abismo: sombra negra, anillo de fotones y disco visto casi de canto
      g.save(); g.translate(x, y); g.rotate(-0.24); const R0 = r * 1.05; let q = g.createRadialGradient(0, 0, R0, 0, 0, R0 * 3.4); q.addColorStop(0, 'rgba(255,170,90,.55)'); q.addColorStop(0.35, 'rgba(255,110,70,.16)'); q.addColorStop(1, 'rgba(255,90,60,0)'); g.fillStyle = q; g.fillRect(-R0 * 4, -R0 * 4, R0 * 8, R0 * 8);
      const disco = (a0, a1) => { for (const [k, gr2, c2] of [[2.6, 1.5, 'rgba(200,80,50,.7)'], [2.15, 2.4, 'rgba(255,140,70,.9)'], [1.7, 2.4, 'rgba(255,225,170,1)']]) { g.strokeStyle = c2; g.lineWidth = gr2; g.beginPath(); g.ellipse(0, 0, R0 * k, R0 * k * 0.2, 0, a0, a1); g.stroke(); } };
      disco(Math.PI, TAU); g.fillStyle = '#000'; g.beginPath(); g.arc(0, 0, R0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,214,150,.95)'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, R0 * 1.08, 0, TAU); g.stroke(); disco(0, Math.PI); g.restore(); }
    else { g.fillStyle = gp; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    if (i < pts.length - 1) { g.strokeStyle = rgba(col, 0.4); g.lineWidth = 1.2; g.beginPath(); g.ellipse(x, y, r * 2.3, r * 0.8, -0.35, 0, TAU); g.stroke(); }
    // el nombre lleva un halo del color del fondo: la línea de ruta no lo cruza
    const ty = y + ([1, -1, 1, -1, 1, 1, 1][i] < 0 ? -r - 14 : r + 32), tx = x + [0, 0, 46, 0, -34, 44, 0][i]; g.font = `600 ${Math.round(h * 0.036)}px ${FONT_B}`; g.textAlign = 'center'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(14,11,40,.92)'; g.lineWidth = 9; g.strokeText(nombre, tx, ty); g.fillStyle = '#f3ecff'; g.fillText(nombre, tx, ty);
  });
  g.textAlign = 'left'; g.fillStyle = '#e0a8ff'; g.font = `700 ${Math.round(h * 0.05)}px ${FONT_D}`; g.fillText('CARTA DE NAVEGACIÓN', w * 0.05, h * 0.12);
  g.fillStyle = 'rgba(224,214,255,.7)'; g.font = `400 ${Math.round(h * 0.03)}px ${FONT_M}`; g.fillText('La Hoja Conocida · 7 destinos', w * 0.05, h * 0.18);
  // rosa de los vientos
  g.save(); g.translate(w * 0.9, h * 0.15); g.strokeStyle = 'rgba(224,168,255,.7)'; g.lineWidth = 1.5;
  g.beginPath(); g.arc(0, 0, h * 0.07, 0, TAU); g.stroke();
  g.fillStyle = 'rgba(224,168,255,.85)'; for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(0, -h * 0.1); g.lineTo(h * 0.015, 0); g.lineTo(-h * 0.015, 0); g.closePath(); g.fill(); }
  g.restore();
  trama(g, w, h, 0.03);
}
function pintarPlano(c, layout) {
  const g = c.getContext('2d'), w = c.width, h = c.height;
  const L = layout && layout.rooms ? layout : PLANO_DEFECTO;
  const SW = L.ship?.width || 67.5, SD = L.ship?.depth || 24;
  g.fillStyle = '#123a74'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 1;
  for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y < h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  const m = w * 0.06, s = Math.min((w - m * 2) / SW, (h - m * 2.6) / SD), ox = (w - SW * s) / 2, oy = m * 1.7;
  g.strokeStyle = 'rgba(235,245,255,.9)'; g.lineWidth = 2.5; g.lineJoin = 'round';
  // casco con la proa redondeada; la sala más a proa sigue la misma curva
  const proa = L.rooms.reduce((a, r) => Math.max(a, r.x + r.width), 0), nariz = (x, y, ww, hh, k) => { g.moveTo(x, y); g.lineTo(x + ww * k, y); g.bezierCurveTo(x + ww * (k + (1 - k) * 0.9), y + hh * 0.04, x + ww, y + hh * 0.26, x + ww, y + hh * 0.5); g.bezierCurveTo(x + ww, y + hh * 0.74, x + ww * (k + (1 - k) * 0.9), y + hh * 0.96, x + ww * k, y + hh); g.lineTo(x, y + hh); g.closePath(); };
  g.beginPath(); nariz(ox, oy, SW * s, SD * s, 0.86); g.stroke(); g.fillStyle = 'rgba(255,255,255,.035)'; g.fill();
  for (const [a, b] of [[0.12, 0.2], [0.8, 0.88]]) { g.strokeRect(ox - 14, oy + SD * s * a, 14, SD * s * (b - a)); }
  g.lineWidth = 1.4;
  for (const r of L.rooms) {
    const x = ox + r.x * s, y = oy + r.z * s, ww = r.width * s, hh = r.depth * s, yo = r.id === 'camarote';
    if (yo) { g.fillStyle = 'rgba(224,168,255,.28)'; g.fillRect(x, y, ww, hh); }
    g.strokeStyle = yo ? '#ffd6ff' : 'rgba(235,245,255,.75)'; if (r.x + r.width >= proa - 0.01) { g.beginPath(); nariz(x, y, ww, hh, 0.3); g.stroke(); } else g.strokeRect(x, y, ww, hh);
    if (ww > 40) {
      g.fillStyle = yo ? '#fff' : 'rgba(235,245,255,.8)'; g.textAlign = 'center';
      const fs = Math.max(9, Math.min(15, ww / 9)); g.font = `600 ${fs}px ${FONT_M}`;
      const nombre = (r.name || r.id).replace('Sala de ', '').replace(' del capitán', '').replace('Puente de mando', 'Puente').replace('Ordenador de a bordo', 'Ordenador');
      g.fillText(nombre.toUpperCase(), x + ww / 2, y + hh / 2 + fs * 0.35, ww - 6);
      if (yo) { g.font = `400 ${fs * 0.8}px ${FONT_M}`; g.fillText('estás aquí', x + ww / 2, y + hh / 2 + fs * 1.5); }
    }
  }
  g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = `700 ${Math.round(h * 0.055)}px ${FONT_D}`; g.fillText('LA MALKEVNIA', m, m * 1.1);
  g.fillStyle = 'rgba(235,245,255,.75)'; g.font = `400 ${Math.round(h * 0.03)}px ${FONT_M}`;
  g.fillText(`PLANO GENERAL · CUBIERTA PRINCIPAL · ${String(SW).replace('.', ',')} × ${SD} M`, m, h - m * 0.6);
  { // la flecha va a trazos: su signo no está en las letras de la nave
    const u = h * 0.03, x = w - m - 60, y = h - m * 0.6, a = x + g.measureText('PROA ').width; g.fillText('PROA', x, y);
    g.strokeStyle = g.fillStyle; g.lineWidth = u * 0.09; g.lineJoin = 'miter'; g.beginPath(); g.moveTo(a, y - u * 0.33); g.lineTo(a + u * 0.56, y - u * 0.33); g.moveTo(a + u * 0.33, y - u * 0.55); g.lineTo(a + u * 0.56, y - u * 0.33); g.lineTo(a + u * 0.33, y - u * 0.11); g.stroke();
  }
  trama(g, w, h, 0.03);
}
function pintarIzaro(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height, R = rng(41);
  let gr = g.createRadialGradient(w / 2, h / 2, w * 0.1, w / 2, h / 2, w * 0.7); gr.addColorStop(0, '#eedcb8'); gr.addColorStop(1, '#b89466');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(90,60,30,${R() * 0.07})`; g.fillRect(R() * w, R() * h, 2, 2); }
  // costa: polígono con ruido
  const cx = w * 0.5, cy = h * 0.615, pts = [];
  for (let i = 0; i < 80; i++) { const a = (i / 80) * TAU, r = (0.3 + 0.07 * Math.sin(a * 3 + 1) + 0.04 * Math.sin(a * 7) + (R() - 0.5) * 0.03) * w; pts.push([cx + Math.cos(a) * r * 1.12, cy + Math.sin(a) * r * 0.72]); }
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
  g.fillStyle = 'rgba(150,120,70,.25)'; g.fill(); g.strokeStyle = '#5a3d1e'; g.lineWidth = 2.2; g.stroke();
  for (let k = 1; k <= 3; k++) { g.save(); g.translate(cx, cy); g.scale(1 + k * 0.05, 1 + k * 0.08); g.translate(-cx, -cy); g.globalAlpha = 0.35 / k; g.stroke(); g.restore(); }
  // montañas, río, bosques
  g.strokeStyle = '#5a3d1e'; g.lineWidth = 1.6;
  for (let i = 0; i < 16; i++) { const x = cx - w * 0.2 + R() * w * 0.25, y = cy - h * 0.12 + R() * h * 0.15; g.beginPath(); g.moveTo(x - 9, y + 7); g.lineTo(x, y - 7); g.lineTo(x + 9, y + 7); g.stroke(); }
  g.strokeStyle = 'rgba(60,90,140,.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - w * 0.05, cy - h * 0.05); g.bezierCurveTo(cx + w * 0.05, cy + h * 0.05, cx + w * 0.1, cy + h * 0.02, cx + w * 0.3, cy + h * 0.12); g.stroke();
  g.fillStyle = 'rgba(70,90,50,.6)'; for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(cx + w * 0.08 + R() * w * 0.16, cy - h * 0.02 + R() * h * 0.16, 2.5, 0, TAU); g.fill(); }
  g.fillStyle = '#5a1e1e'; g.beginPath(); g.arc(cx + w * 0.02, cy + h * 0.08, 5, 0, TAU); g.fill();
  g.fillStyle = '#3a2410'; trazo(g, 'IZARO', w / 2, h * 0.15, h * 0.11); trazo(g, 'Proyecto Arca', w / 2, h * 0.215, h * 0.05);
  // rosa de los vientos en la esquina
  g.save(); g.translate(w * 0.86, h * 0.83); g.strokeStyle = 'rgba(90,58,28,.7)'; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, h * 0.06, 0, TAU); g.stroke(); g.fillStyle = 'rgba(90,58,28,.75)'; for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(0, -h * 0.085); g.lineTo(h * 0.014, 0); g.lineTo(-h * 0.014, 0); g.closePath(); g.fill(); } g.restore();
  g.strokeStyle = 'rgba(70,45,20,.6)'; g.lineWidth = 3; g.strokeRect(10, 10, w - 20, h - 20); g.lineWidth = 1; g.strokeRect(17, 17, w - 34, h - 34);
}

/* ------------------------------------------------------------------------------------------------
   Lomos y portadas de lo que hay en la balda (texto y formas; nada de carátulas reales)
   ------------------------------------------------------------------------------------------------ */
function motivo(g, x, y, w, h, item, R) {
  const col = item.color || '#5a4196', clar = luz(col, 0.45), osc = luz(col, -0.45);
  switch (hashStr(item.id) % 4) {
    case 0: for (let i = 0; i < 5; i++) { g.strokeStyle = rgba(clar, 0.5 - i * 0.08); g.lineWidth = 3; g.beginPath(); g.arc(x + w * 0.5, y + h * 0.55, w * (0.12 + i * 0.07), 0, TAU); g.stroke(); } break;
    case 1: for (let i = 0; i < 9; i++) { g.fillStyle = rgba(i % 2 ? clar : osc, 0.35); g.fillRect(x, y + h * (0.3 + i * 0.05), w, h * 0.025); } break;
    case 2: g.fillStyle = rgba(clar, 0.4); g.beginPath(); g.moveTo(x + w * 0.5, y + h * 0.3); g.lineTo(x + w * 0.85, y + h * 0.78); g.lineTo(x + w * 0.15, y + h * 0.78); g.closePath(); g.fill(); break;
    default: for (let i = 0; i < 40; i++) { g.fillStyle = rgba(clar, R() * 0.6); g.beginPath(); g.arc(x + R() * w, y + h * (0.3 + R() * 0.5), 1 + R() * 3, 0, TAU); g.fill(); }
  }
}
// Atlas de un libro (512×640): lomo [0,0,128,512] · tapa [128,0,512,512] · cantos [0,512,512,640]
function atlasLibro(item, { blu = false, esc: E = 1 } = {}) {
  const c = lienzoLeido(512 * E, 640 * E), g = c.getContext('2d'), R = rng(hashStr(item.id)), col = item.color || '#4a3480';
  const tinta = (hexNum(col) & 0xff) + ((hexNum(col) >> 8) & 0xff) + ((hexNum(col) >> 16) & 0xff) > 420 ? '#1a1024' : '#f6efff';
  g.scale(E, E);
  // tapa
  let gr = g.createLinearGradient(128, 0, 512, 512); gr.addColorStop(0, luz(col, 0.12)); gr.addColorStop(1, luz(col, -0.3));
  g.fillStyle = gr; g.fillRect(128, 0, 384, 512);
  motivo(g, 128, 0, 384, 512, item, R);
  if (blu) { g.fillStyle = '#1d4fb8'; g.fillRect(128, 0, 384, 54); g.fillStyle = '#fff'; g.font = `700 30px ${FONT_D}`; g.textAlign = 'center'; g.fillText(item.tipo === 'serie' ? 'SERIE COMPLETA' : 'BLU-RAY', 320, 38); }
  g.textAlign = 'center'; g.fillStyle = tinta;
  const titulo = item.titulo.toUpperCase();
  g.font = `700 44px ${FONT_D}`;
  const ls = lineas(g, titulo, 330).slice(0, 4);
  ls.forEach((l, i) => { textoAjustado(g, l, 330, 44, 700, FONT_D, 18); g.fillText(l, 320, (blu ? 120 : 92) + i * 50); });
  if (item.autor) { g.font = `400 24px ${FONT_B}`; g.globalAlpha = 0.85; g.fillText(item.autor, 320, 470, 340); g.globalAlpha = 1; }
  // lomo
  gr = g.createLinearGradient(0, 0, 128, 0); gr.addColorStop(0, luz(col, -0.35)); gr.addColorStop(0.5, luz(col, 0.05)); gr.addColorStop(1, luz(col, -0.35));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 512);
  if (blu) { g.fillStyle = '#1d4fb8'; g.fillRect(0, 0, 128, 70); }
  g.save(); g.translate(64, 256); g.rotate(Math.PI / 2); g.fillStyle = tinta; g.textAlign = 'center';
  const fs = textoAjustado(g, item.titulo, 400, 54, 700, FONT_B, 22); g.font = `700 ${fs}px ${FONT_B}`; g.fillText(item.titulo, 0, item.autor ? -2 : 16);
  if (item.autor) { g.globalAlpha = 0.75; const fa = textoAjustado(g, item.autor, 380, 28, 400, FONT_B, 14); g.font = `400 ${fa}px ${FONT_B}`; g.fillText(item.autor, 0, 38); }
  g.restore();
  g.fillStyle = rgba('#000000', 0.25); g.fillRect(0, 0, 128, 6); g.fillRect(0, 506, 128, 6);
  // cantos (páginas o plástico)
  g.fillStyle = blu ? '#1a3f8f' : '#efe5cf'; g.fillRect(0, 512, 512, 128);
  if (!blu) { g.strokeStyle = 'rgba(120,100,70,.25)'; for (let y = 514; y < 640; y += 3) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); } }
  contraportada(g, 256, 512, 256, 128, col, tinta, R);
  return c;
}
// Contraportada tumbada (el alto del libro va a lo largo): sinopsis en rayas y código de barras
function contraportada(g, x, y, w, h, col, tinta, R) {
  const gr = g.createLinearGradient(x, y, x + w, y); gr.addColorStop(0, luz(col, 0.05)); gr.addColorStop(1, luz(col, -0.3)); g.fillStyle = gr; g.fillRect(x, y, w, h);
  g.fillStyle = rgba(tinta, 0.5); for (let i = 0; i < 13; i++) { const l = i % 5 === 4 ? 0.35 : 0.62 + R() * 0.12; g.fillRect(x + w * 0.16 + i * w * 0.034, y + h * 0.13, w * 0.011, h * l); }
  g.fillStyle = '#fff'; g.fillRect(x + w * 0.8, y + h * 0.56, w * 0.13, h * 0.3); g.fillStyle = '#111'; for (let i = 0; i < 16; i++) if (R() < 0.62) g.fillRect(x + w * 0.815, y + h * (0.585 + i * 0.0155), w * 0.1, h * 0.009);
}
function atlasTomo(item, n, { esc: E = 1 } = {}) {
  const c = lienzoLeido(256 * E, 640 * E), g = c.getContext('2d'), col = item.color || '#592635'; g.scale(E, E);
  let gr = g.createLinearGradient(64, 0, 256, 512); gr.addColorStop(0, luz(col, 0.2)); gr.addColorStop(1, luz(col, -0.35));
  g.fillStyle = gr; g.fillRect(64, 0, 192, 512);
  g.fillStyle = '#f6efff'; g.textAlign = 'center'; g.font = `800 30px ${FONT_B}`;
  lineas(g, item.titulo.toUpperCase(), 170).slice(0, 3).forEach((l, i) => g.fillText(l, 160, 70 + i * 34));
  g.font = `800 120px ${FONT_D}`; g.globalAlpha = 0.22; g.fillText(String(n), 160, 330); g.globalAlpha = 1;
  if (TRAZOS[item.original]) trazo(g, item.original, 160, 470, 26, 180); else if (item.original) { g.font = `600 26px ${FONT_B}`; g.fillText(item.original, 160, 470, 180); }
  // lomo vertical: título, tomo y autor
  gr = g.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, luz(col, -0.3)); gr.addColorStop(0.5, luz(col, 0.12)); gr.addColorStop(1, luz(col, -0.3));
  g.fillStyle = gr; g.fillRect(0, 0, 64, 512);
  g.fillStyle = '#fff'; g.fillRect(0, 18, 64, 52); g.fillStyle = luz(col, -0.4); g.font = `800 36px ${FONT_B}`; g.fillText(String(n), 32, 58);
  g.save(); g.translate(32, 290); g.rotate(Math.PI / 2); g.fillStyle = '#fff';
  const fs = textoAjustado(g, item.titulo, 380, 34, 800, FONT_B, 14); g.font = `800 ${fs}px ${FONT_B}`; g.fillText(item.titulo, 0, 4);
  g.restore();
  g.fillStyle = '#eee5d2'; g.fillRect(0, 512, 256, 128);
  g.strokeStyle = 'rgba(120,100,70,.25)'; for (let y = 514; y < 640; y += 3) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); }
  contraportada(g, 128, 512, 128, 128, col, '#f6efff', rng(hashStr(item.id) + n));
  return c;
}
// Caja de juego tumbada (512×640): tapa [0,0,512,512] · cantos [0,512,512,640]
function atlasCaja(item, { esc: E = 1 } = {}) {
  const c = lienzoLeido(512 * E, 640 * E), g = c.getContext('2d'), R = rng(hashStr(item.id) + 7), col = item.color || '#3a5f8f';
  g.scale(E, E); let gr = g.createLinearGradient(0, 0, 512, 512); gr.addColorStop(0, luz(col, 0.25)); gr.addColorStop(1, luz(col, -0.35));
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  if (item.id === 'cryptid') {
    // rejilla de hexágonos
    g.strokeStyle = rgba('#d9fff0', 0.35); g.lineWidth = 2;
    const r = 26;
    for (let row = 0; row < 12; row++) for (let q = 0; q < 12; q++) {
      const x = q * r * 1.5 + 20, y = row * r * 1.732 + (q % 2) * r * 0.866 + 160; if (y > 500) continue;
      g.beginPath(); for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.stroke();
      if (R() < 0.07) { g.fillStyle = rgba('#ffe9a8', 0.5); g.fill(); }
    }
  } else {
    // olas y velas
    for (let i = 0; i < 8; i++) { g.strokeStyle = rgba('#e8f4ff', 0.18 + i * 0.03); g.lineWidth = 3; g.beginPath(); for (let x = 0; x <= 512; x += 8) { const y = 300 + i * 26 + Math.sin(x / 40 + i) * 8; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    for (const [x, y, s] of [[150, 250, 1], [330, 220, 0.75], [420, 300, 0.55]]) { g.fillStyle = rgba('#f6f0e2', 0.85); g.beginPath(); g.moveTo(x, y - 90 * s); g.lineTo(x + 60 * s, y); g.lineTo(x, y); g.closePath(); g.fill(); g.fillStyle = rgba('#2a1a10', 0.8); g.fillRect(x - 40 * s, y, 100 * s, 14 * s); }
  }
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 30, 512, 110);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `800 72px ${FONT_D}`; textoAjustado(g, item.titulo.toUpperCase(), 460, 72, 800, FONT_D, 24);
  g.fillText(item.titulo.toUpperCase(), 256, 110);
  // canto con el título
  g.fillStyle = luz(col, -0.25); g.fillRect(0, 512, 512, 128);
  g.fillStyle = '#fff'; g.font = `800 64px ${FONT_D}`; textoAjustado(g, item.titulo.toUpperCase(), 470, 64, 800, FONT_D, 20); g.fillText(item.titulo.toUpperCase(), 256, 598);
  return c;
}

// Sputnik, el gato de a bordo, con su traje: la foto enmarcada de la balda
function pintarSputnik(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height, R = rng(64), cx = w * 0.5, cy = h * 0.56, r = h * 0.3;
  const gr = g.createRadialGradient(cx, cy, r * 0.4, cx, cy, w * 0.75); gr.addColorStop(0, '#5a3f96'); gr.addColorStop(0.6, '#2c1c57'); gr.addColorStop(1, '#130c2b'); g.fillStyle = gr; g.fillRect(0, 0, w, h); estrellas(g, w, h, 70, R, h * 0.8);
  // traje
  g.fillStyle = '#7565b8'; g.beginPath(); g.ellipse(cx, h * 1.12, r * 1.45, r * 0.95, 0, 0, TAU); g.fill(); g.fillStyle = '#8d7ecb'; g.beginPath(); g.ellipse(cx, cy + r * 0.93, r * 0.98, r * 0.24, 0, 0, TAU); g.fill(); g.fillStyle = '#503f97'; g.beginPath(); g.ellipse(cx, cy + r * 0.9, r * 0.8, r * 0.14, 0, 0, TAU); g.fill();
  g.fillStyle = '#b85a8d'; g.beginPath(); g.arc(cx + r * 0.62, h * 0.95, r * 0.13, 0, TAU); g.fill();
  // orejas y cabeza
  for (const s of [-1, 1]) { g.fillStyle = '#a79a96'; g.beginPath(); g.moveTo(cx + s * r * 0.95, cy - r * 0.25); g.quadraticCurveTo(cx + s * r * 1.02, cy - r * 1.2, cx + s * r * 0.8, cy - r * 1.24); g.quadraticCurveTo(cx + s * r * 0.45, cy - r * 1.05, cx + s * r * 0.2, cy - r * 0.8); g.closePath(); g.fill(); g.fillStyle = '#a86a86'; g.beginPath(); g.moveTo(cx + s * r * 0.82, cy - r * 0.5); g.quadraticCurveTo(cx + s * r * 0.88, cy - r * 1.0, cx + s * r * 0.76, cy - r * 1.04); g.quadraticCurveTo(cx + s * r * 0.55, cy - r * 0.92, cx + s * r * 0.42, cy - r * 0.74); g.closePath(); g.fill(); }
  const gc = g.createRadialGradient(cx - r * 0.3, cy - r * 0.4, r * 0.1, cx, cy, r * 1.1); gc.addColorStop(0, '#c2b5ae'); gc.addColorStop(1, '#8d7f80'); g.fillStyle = gc; g.beginPath(); g.ellipse(cx, cy, r * 1.04, r * 0.88, 0, 0, TAU); g.fill();
  // cara
  for (const s of [-1, 1]) { g.fillStyle = '#1c1428'; g.beginPath(); g.ellipse(cx + s * r * 0.42, cy - r * 0.02, r * 0.15, r * 0.2, 0, 0, TAU); g.fill(); g.fillStyle = '#e8e0f0'; g.beginPath(); g.arc(cx + s * r * 0.42 - r * 0.05, cy - r * 0.1, r * 0.055, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,140,180,.35)'; g.beginPath(); g.ellipse(cx + s * r * 0.68, cy + r * 0.3, r * 0.16, r * 0.09, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(120,100,120,.6)'; g.lineWidth = Math.max(1, r * 0.018); for (const k of [-0.05, 0.08, 0.2]) { g.beginPath(); g.moveTo(cx + s * r * 0.5, cy + r * (0.3 + k * 0.4)); g.lineTo(cx + s * r * 1.22, cy + r * (0.22 + k)); g.stroke(); } }
  g.fillStyle = '#b85f7d'; g.beginPath(); g.moveTo(cx - r * 0.085, cy + r * 0.2); g.lineTo(cx + r * 0.085, cy + r * 0.2); g.lineTo(cx, cy + r * 0.3); g.closePath(); g.fill(); g.strokeStyle = '#6b4a5e'; g.lineWidth = Math.max(1.2, r * 0.03); for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * r * 0.11, cy + r * 0.32, r * 0.11, s > 0 ? 0.3 : 0.2, s > 0 ? Math.PI - 0.2 : Math.PI - 0.3); g.stroke(); }
  // brillo del casco
  g.strokeStyle = 'rgba(170,160,215,.4)'; g.lineWidth = r * 0.05; g.beginPath(); g.arc(cx, cy - r * 0.05, r * 1.42, 0, TAU); g.stroke(); g.strokeStyle = 'rgba(210,205,240,.4)'; g.lineWidth = r * 0.09; g.lineCap = 'round'; g.beginPath(); g.arc(cx, cy - r * 0.05, r * 1.28, -2.5, -1.95); g.stroke();
  g.fillStyle = 'rgba(255,190,120,.08)'; g.fillRect(0, 0, w, h);
}

/* ------------------------------------------------------------------------------------------------
   Ojo de buey: una ventana falsa con parallax real. Calcula el rayo desde la cámara hasta cada píxel del
   cristal y lo prolonga hacia fuera: estrellas lejanas por dirección, capas de estrellas cercanas que pasan
   (más rápido cuanto más cerca) y, de vez en cuando, un planeta que cruza despacio. No necesita un hueco
   en la pared ni casillas de ventana.
   Los bucles empiezan en uCero, que siempre vale 0: el compilador de Windows (Direct3D) copia el ruido en cada vuelta de los bucles
   que sabe contar, y así tardaba casi un segundo solo con este sombreador. Con esto y los ruidos pedidos en bucle, menos de un tercio.
   ------------------------------------------------------------------------------------------------ */
const OJO_VERT = /* glsl */`
varying vec3 vWorld;
varying vec2 vLocal;
void main() {
  vLocal = position.xy;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const OJO_FRAG = /* glsl */`
uniform int uCero;
uniform float uTime, uRadius, uBright, uSpeed;
uniform vec3 uCenter, uRight, uUp, uNormal, uFlow, uTint;
uniform vec3 uPlanetDir, uPlanetCol, uSun;
uniform float uPlanetR, uPlanetVis, uRing;
varying vec3 vWorld;
varying vec2 vLocal;

float h21(vec2 p) { p = fract(p * vec2(234.34, 435.345)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
vec2 h22(vec2 p) { float n = h21(p); return vec2(n, h21(p + n * 17.17)); }
float h31(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = uCero; i < 4; i++) { s += a * vnoise(p); p *= 2.03; a *= 0.5; } return s; }
vec3 starCol(float t) { return mix(vec3(1.0, 0.8, 0.66), vec3(0.74, 0.82, 1.0), t); }

float pix;      // radianes por píxel: ninguna estrella baja de un píxel, así no parpadean al moverse
float galaxia(vec3 d) { return dot(d, uUp) * 0.9 - dot(d, uRight) * 0.44 + 0.03; }

vec3 farStars(vec3 d) {
  vec3 a = abs(d); vec2 uv;
  if (a.x > a.y && a.x > a.z) uv = d.yz / a.x + vec2(sign(d.x) * 7.0, 0.0);
  else if (a.y > a.z) uv = d.xz / a.y + vec2(0.0, sign(d.y) * 7.0);
  else uv = d.xy / a.z + vec2(sign(d.z) * 13.0, 3.0);
  float via = galaxia(d), denso = exp(-via * via * 9.0);
  vec3 col = vec3(0.0);
  for (int k = uCero; k < 3; k++) {
    float dens = k == 0 ? 40.0 : (k == 1 ? 105.0 : 210.0), corte = k == 0 ? 0.88 : (k == 1 ? mix(0.94, 0.86, denso) : mix(0.985, 0.86, denso));
    vec2 g = uv * dens; vec2 id = floor(g); vec2 f = fract(g) - 0.5;
    float n = h21(id + float(k) * 31.7);
    if (n > corte) {
      float w = max(k == 0 ? 0.05 : 0.075, pix * dens * 0.8), r = length(f - (h22(id) - 0.5) * 0.86), m = fract(n * 113.7);
      float b = k == 0 ? 0.25 + 2.3 * m * m * m : (k == 1 ? 0.12 + 0.6 * m * m : 0.05 + 0.2 * m);
      col += starCol(fract(n * 57.3)) * b * (0.84 + 0.16 * sin(uTime * (0.8 + m * 2.0) + n * 40.0)) * (1.0 - smoothstep(0.0, w, r));
    }
  }
  return col;
}
// Vía Láctea con sus vetas de polvo, un velo magenta y otro verdeazulado; el resto, negro de verdad
vec3 nebula(vec3 d) {
  float via = galaxia(d); vec3 c = vec3(0.0020, 0.0013, 0.0068);
#ifdef NEBULOSA
  vec3 q = d * 2.2 + vec3(3.1, 7.7, uTime * 0.0012);
  float n = 0.0, m = 0.0, w = 0.0; for (int k = uCero; k < 3; k++) { float s = fbm(k == 0 ? q : k == 1 ? q * 2.1 + n * 1.6 + 5.0 : q * 1.9 + 21.0); if (k == 0) n = s; else if (k == 1) m = s; else w = s; }
  float banda = exp(-via * via * 11.0), polvo = smoothstep(0.42, 0.64, w) * exp(-via * via * 46.0);
  c += banda * (0.12 + 1.25 * m * m) * mix(vec3(0.085, 0.03, 0.14), vec3(0.036, 0.052, 0.15), n) * (1.0 - 0.82 * polvo);
  c += pow(smoothstep(0.47, 0.84, n), 1.6) * vec3(0.20, 0.018, 0.15) * (0.3 + banda);
  c += pow(smoothstep(0.50, 0.86, m), 1.4) * vec3(0.006, 0.075, 0.105) * (0.4 + 0.6 * banda);
#else
  c += exp(-via * via * 11.0) * vec3(0.026, 0.012, 0.05);
#endif
  return c;
}
// Estrellas cercanas: un punto que deja una estela fina hacia atrás. Van en capas y pasan más rápido cuanto más cerca
vec3 nearStars(vec3 ro, vec3 rd, float dn) {
  vec3 col = vec3(0.0);
  vec2 flow = vec2(dot(uFlow, uRight), dot(uFlow, uUp)), fl = normalize(flow + vec2(1e-5, 0.0)), fn = vec2(-fl.y, fl.x);
  for (int i = uCero; i < CAPAS; i++) {
    float fi = float(i), depth = 7.0 * pow(1.85, fi), t = depth / dn, cell = depth * 0.2;
    vec3 P = ro + rd * t - uCenter;
    vec2 uv = vec2(dot(P, uRight), dot(P, uUp)), g = vec2((dot(uv, fl) - uTime * uSpeed) / (cell * 1.6), dot(uv, fn) / cell + fi * 3.7), id = floor(g), q = fract(g) - 0.5;
    float n = h21(id + fi * 13.1);
    if (n > 0.7) {
      float m = fract(n * 91.7), ancho = max(0.0075, pix * t / cell * 0.8), cola = clamp(uSpeed * (0.25 + 0.3 * m) / cell, 0.02, 0.5);
      q -= (h22(id + 3.7) - 0.5) * vec2(0.26, 0.8); q.x *= 1.6;
      float largo = q.x > 0.0 ? 1.0 - smoothstep(0.0, ancho, q.x) : pow(clamp(1.0 + q.x / cola, 0.0, 1.0), 2.4) * 0.6;
      float halo = exp(-dot(q, q) / (ancho * ancho * 3.0));
      col += starCol(fract(n * 53.3)) * (0.35 + 1.5 * m * m) / (1.0 + fi * 0.3) * (largo * (1.0 - smoothstep(0.0, ancho, abs(q.y))) + halo * 0.8);
    }
  }
  return col;
}
vec3 planeta(vec3 d, inout float occl) {
  if (uPlanetVis <= 0.001) return vec3(0.0);
  float c = dot(d, uPlanetDir);
  if (c < cos(uPlanetR * 2.6)) return vec3(0.0);
  vec3 t1 = normalize(cross(uPlanetDir, vec3(0.0, 1.0, 0.0))), t2 = cross(t1, uPlanetDir);
  vec2 p = vec2(dot(d, t1), dot(d, t2)) / sin(uPlanetR);
  float l = length(p);
  vec3 col = vec3(0.0);
  vec3 L = normalize(vec3(dot(uSun, t1), dot(uSun, t2), -dot(uSun, uPlanetDir)));
  // anillo (detrás y delante del disco)
  float ringMask = 0.0; vec3 ringCol = vec3(0.0);
  if (uRing > 0.5) {
    vec2 pr = vec2(p.x * 0.96 + p.y * 0.28, (p.y * 0.96 - p.x * 0.28) * 4.2);
    float rl = length(pr);
    ringMask = smoothstep(1.35, 1.45, rl) * (1.0 - smoothstep(2.1, 2.25, rl)) * (0.55 + 0.45 * sin(rl * 22.0));
    ringCol = mix(uPlanetCol, vec3(1.0, 0.86, 0.72), 0.35) * ringMask * 0.26;
    bool delante = pr.y < 0.0;
    if (!delante || l > 1.0) col += ringCol;
  }
  if (l < 1.0) {
    vec3 n = vec3(p, sqrt(1.0 - l * l));
    float diff = clamp(dot(n, L), 0.0, 1.0);
    float ondas = 0.0, grano = 0.0; for (int k = uCero; k < 2; k++) { float s = fbm(k == 0 ? n * vec3(2.4, 7.0, 2.4) + 2.0 : n * 9.0); if (k == 0) ondas = s; else grano = s; }
    float bands = 0.5 + 0.5 * sin(n.y * 17.0 + ondas * 6.0);
    vec3 surf = mix(uPlanetCol * uPlanetCol * 0.42, uPlanetCol * 0.95, bands * 0.75 + 0.25 * grano);
    col = surf * (0.006 + diff * 0.62) + uPlanetCol * pow(1.0 - n.z, 3.0) * diff * 0.4;
    if (uRing > 0.5) { vec2 pr = vec2(p.x * 0.96 + p.y * 0.28, (p.y * 0.96 - p.x * 0.28) * 4.2); if (pr.y < 0.0) col += ringCol; }
    occl = 1.0 - smoothstep(0.96, 1.0, l);
  }
  col += uPlanetCol * 0.12 * (1.0 - smoothstep(1.0, 1.16, l)) * step(1.0, l) * (0.3 + 0.7 * clamp(dot(normalize(vec3(p, 0.2)), L), 0.0, 1.0));
  return col * uPlanetVis;
}
void main() {
  vec3 rd = normalize(vWorld - cameraPosition); pix = max(length(dFdx(rd)), length(dFdy(rd)));
  float dn = max(dot(rd, -uNormal), 0.06);
  float occl = 0.0;
  vec3 pl = planeta(rd, occl);
  vec3 col = (nebula(rd) + farStars(rd)) * (1.0 - occl * uPlanetVis) + pl;
  col += nearStars(vWorld, rd, dn);
  float rr = length(vLocal) / uRadius;
  col *= mix(0.4, 1.0, 1.0 - smoothstep(0.7, 1.0, rr)) * uBright;
  float fres = pow(1.0 - clamp(dot(-rd, uNormal), 0.0, 1.0), 4.0);
  col += uTint * (0.004 + 0.2 * fres);
  col += vec3(0.8, 0.74, 1.0) * (1.0 - smoothstep(0.0, 0.09, abs((vLocal.x * 0.7 + vLocal.y * 0.7) / uRadius - 0.52))) * 0.011;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/* ------------------------------------------------------------------------------------------------
   Manta con física ligera: rejilla de partículas (Verlet) con restricciones de distancia, colisión con
   el colchón, la almohada, las paredes y (mientras duermes) con tu cuerpo. Se duerme sola cuando para.
   ------------------------------------------------------------------------------------------------ */
class Manta {
  constructor(o) {
    const { nx, nz, x0, x1, z0, z1, y } = o;
    Object.assign(this, { nx, nz, iter: o.iter || 6, colchon: o.colchon, almohada: o.almohada, paredZ: o.paredZ, paredX: o.paredX, paredX1: o.paredX1 ?? 1e9 });
    const N = nx * nz; this.N = N;
    this.p = new Float32Array(N * 3); this.q = new Float32Array(N * 3);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = (j * nx + i) * 3; this.p[k] = lerp(x0, x1, i / (nx - 1)); this.p[k + 1] = y; this.p[k + 2] = lerp(z0, z1, j / (nz - 1));
    }
    this.q.set(this.p);
    const A = [], L = [], S = [], id = (i, j) => j * nx + i, p = this.p;
    const add = (a, b, s) => { A.push(a, b); L.push(Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2])); S.push(s); };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      if (i < nx - 1) add(id(i, j), id(i + 1, j), 1);
      if (j < nz - 1) add(id(i, j), id(i, j + 1), 1);
      if (i < nx - 1 && j < nz - 1) { add(id(i, j), id(i + 1, j + 1), 0.7); add(id(i + 1, j), id(i, j + 1), 0.7); }
      if (i < nx - 2) add(id(i, j), id(i + 2, j), 0.16);
      if (j < nz - 2) add(id(i, j), id(i, j + 2), 0.16);
    }
    // un poco más de tela que de cama: al posarse salen arrugas naturales
    if (o.holgura) { const h = o.holgura, q = o.R || Math.random; for (let c = 0; c < L.length; c++) L[c] *= h; for (let k = 0; k < N; k++) p[k * 3 + 1] += (q() - 0.35) * 0.07 + 0.035 * Math.sin(p[k * 3] * 7 + p[k * 3 + 2] * 4.3); this.q.set(p); }
    // Los hilos vecinos comparten nudo, y en fila cada cuenta tendría que esperar a la anterior: se ordenan por tandas que no se pisan
    const tanda = (c) => { const a = A[c * 2], b = A[c * 2 + 1], i = a % nx, j = (a - i) / nx, dx = (b % nx) - i, dz = Math.floor(b / nx) - j, par = !dx ? (dz === 2 ? j >> 1 : j) : dx === 2 ? i >> 1 : i; return (dz ? (dx ? (dx < 0 ? 6 : 4) : dz === 1 ? 2 : 10) : dx === 1 ? 0 : 8) + (par & 1); };
    const tandas = Array.from({ length: 12 }, () => []); for (let c = 0; c < L.length; c++) tandas[tanda(c)].push(c); const orden = tandas.flat(), M = orden.length;
    this.ca = new Int32Array(M * 2); this.cl = new Float32Array(M); this.cs = new Float32Array(M); for (let k = 0; k < M; k++) { const c = orden[k]; this.ca[k * 2] = A[c * 2] * 3; this.ca[k * 2 + 1] = A[c * 2 + 1] * 3; this.cl[k] = L[c]; this.cs[k] = S[c]; }
    const geo = new THREE.BufferGeometry();
    const pos = new THREE.BufferAttribute(this.p, 3); pos.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('position', pos);
    const uv = new Float32Array(N * 2); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { uv[(j * nx + i) * 2] = i / (nx - 1); uv[(j * nx + i) * 2 + 1] = j / (nz - 1); }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const idx = []; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = id(i, j), b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1); idx.push(a, c, b, b, c, d); }
    geo.setIndex(idx); this.idx = geo.index.array; geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.geo = geo; this.pinta();
    this.mesh = new THREE.Mesh(geo, o.material); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.receiveShadow = true;
    this.dormida = false; this.quieta = 0; this.cuerpo = null; this.reposo = null; this.tras = 0; this.impulsos = [];
  }
  // Coloca la tela ya caída a partir de la caída guardada (ver POSO). Devuelve false si no es la de esta manta.
  posar(txt) {
    if (!txt) return false; const [caja, b64] = txt.split('|'), [n, ...c] = caja.split(',').map(Number); if (n !== this.N) return false;
    const t = atob(b64); for (let i = 0; i < n * 3; i++) { const k = i % 3; this.p[i] = c[k] + (t.charCodeAt(i * 2) | (t.charCodeAt(i * 2 + 1) << 8)) * c[k + 3]; }
    this.pinta(); return true;
  }
  // El resultado de la caída, para guardarlo: número de vértices, esquina y paso de cada eje, y las posiciones en 16 bits
  poso() {
    const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; this.p.forEach((v, i) => { const k = i % 3; a[k] = Math.min(a[k], v); b[k] = Math.max(b[k], v); }); const s = a.map((v, k) => (b[k] - v) / 65535);
    let t = ''; this.p.forEach((v, i) => { const k = i % 3, q = Math.round((v - a[k]) / s[k]); t += String.fromCharCode(q & 255, q >> 8); }); return [this.N, ...a, ...s].join(',') + '|' + btoa(t);
  }
  // Guarda cómo ha quedado posada: tras una sacudida o una siesta vuelve sola a este sitio
  fijarReposo() { this.reposo = this.p.slice(); this.q.set(this.p); this.dormida = true; }
  despertar() { this.dormida = false; this.quieta = 0; this.tras = 0; }
  empujar(x, z, radio, vx, vy, vz, ruido = 0, R = Math.random) {
    this.impulsos.push([x, z, radio, vx, vy, vz, ruido, R]); this.despertar();
  }
  paso(dt) {
    if (this.dormida) return false;
    if (!this.cuerpo && this.reposo && this.tras > 190) return this.asentar();
    const { p, q, N } = this, g = -9.81 * dt * dt, damp = 0.982;
    for (let k = 0; k < N; k++) {
      const i = k * 3, vx = (p[i] - q[i]) * damp, vy = (p[i + 1] - q[i + 1]) * damp, vz = (p[i + 2] - q[i + 2]) * damp;
      q[i] = p[i]; q[i + 1] = p[i + 1]; q[i + 2] = p[i + 2];
      p[i] += vx; p[i + 1] += vy + g; p[i + 2] += vz;
    }
    for (const [x, z, r, vx, vy, vz, ruido, R] of this.impulsos) {
      for (let k = 0; k < N; k++) {
        const i = k * 3, d = Math.hypot(p[i] - x, p[i + 2] - z); if (d > r) continue;
        const f = (1 - d / r) * dt, n = ruido ? (R() - 0.5) * ruido : 0;
        q[i] -= (vx + n) * f; q[i + 1] -= (vy + Math.abs(n)) * f; q[i + 2] -= (vz + n * 0.7) * f;
      }
    }
    this.impulsos.length = 0;
    if (this.cuerpo) this.tras = 0;
    else if (this.reposo && ++this.tras > 50) { const t = smooth((this.tras - 50) / 90) * 0.06, o = this.reposo; for (let i = 0; i < N * 3; i++) { const d = (o[i] - p[i]) * t; p[i] += d; q[i] += d * 0.9; } }
    for (let it = 0; it < this.iter; it++) { this.restricciones(); if (it & 1 || it === this.iter - 1) this.colisiones(); }
    let mov = 0;
    for (let i = 0; i < N * 3; i += 3) { const d = (p[i] - q[i]) ** 2 + (p[i + 1] - q[i + 1]) ** 2 + (p[i + 2] - q[i + 2]) ** 2; if (d > mov) mov = d; }
    if (!this.reposo && mov < 4e-10) { if (++this.quieta > 45) this.dormida = true; } else this.quieta = 0;
    return true;
  }
  // Manda la tela a la tarjeta gráfica, con sus normales. Una vez por fotograma, aunque la física haya dado varios pasos
  pinta() {
    const { p, idx, geo } = this, n = geo.attributes.normal.array; n.fill(0);
    for (let c = 0, l = idx.length; c < l; c += 3) {
      const a = idx[c] * 3, b = idx[c + 1] * 3, d = idx[c + 2] * 3, x = p[b], y = p[b + 1], z = p[b + 2];
      const ux = p[d] - x, uy = p[d + 1] - y, uz = p[d + 2] - z, vx = p[a] - x, vy = p[a + 1] - y, vz = p[a + 2] - z;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      n[a] += nx; n[a + 1] += ny; n[a + 2] += nz; n[b] += nx; n[b + 1] += ny; n[b + 2] += nz; n[d] += nx; n[d + 1] += ny; n[d + 2] += nz;
    }
    for (let i = 0, l = n.length; i < l; i += 3) { const m = 1 / (Math.sqrt(n[i] * n[i] + n[i + 1] * n[i + 1] + n[i + 2] * n[i + 2]) || 1); n[i] *= m; n[i + 1] *= m; n[i + 2] *= m; }
    geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
  }
  // último tramo: se acomoda despacio en su sitio, sin física, y se duerme (así no gasta nada mientras nadie la toca)
  asentar() {
    const { p, q, N, reposo: o } = this; let lejos = 0;
    for (let i = 0; i < N * 3; i++) { const d = o[i] - p[i]; p[i] += d * 0.09; if (Math.abs(d) > lejos) lejos = Math.abs(d); }
    if (lejos < 0.0006) { p.set(o); this.dormida = true; }
    q.set(p); return true;
  }
  restricciones() {
    const { p, ca, cl, cs } = this;
    for (let c = 0, n = cl.length; c < n; c++) {
      const a = ca[c * 2], b = ca[c * 2 + 1];
      const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
      let k = (d - cl[c]) / d * 0.5 * cs[c];
      if (d < cl[c]) k *= 0.35;   // la tela se comprime fácil y estira poco
      p[a] += dx * k; p[a + 1] += dy * k; p[a + 2] += dz * k;
      p[b] -= dx * k; p[b + 1] -= dy * k; p[b + 2] -= dz * k;
    }
  }
  colisiones() {
    const { p, q, N, colchon: B, almohada: P, cuerpo: C } = this, th = 0.014;
    for (let k = 0; k < N; k++) {
      const i = k * 3; let x = p[i], y = p[i + 1], z = p[i + 2];
      if (y < 0.006) { y = 0.006; q[i] = lerp(q[i], x, 0.5); q[i + 2] = lerp(q[i + 2], z, 0.5); }
      if (z < this.paredZ + 0.012) z = this.paredZ + 0.012;
      if (x < this.paredX + 0.012) x = this.paredX + 0.012; else if (x > this.paredX1) x = this.paredX1;
      if (x > B.x0 - th && x < B.x1 + th && z > B.z0 - th && z < B.z1 + th && y < B.y1 + th) {
        const dTop = B.y1 + th - y, dX0 = x - (B.x0 - th), dX1 = B.x1 + th - x, dZ0 = z - (B.z0 - th), dZ1 = B.z1 + th - z;
        const m = Math.min(dTop, dX0, dX1, dZ0, dZ1);
        if (m === dTop) { y = B.y1 + th; const mx = x - q[i], mz = z - q[i + 2]; if (mx * mx + mz * mz < 2.6e-6) { x = q[i]; z = q[i + 2]; } else { q[i] = lerp(q[i], x, 0.55); q[i + 2] = lerp(q[i + 2], z, 0.55); } }   // roce estático: el peso que cuelga no se la lleva
        else if (m === dX0) x = B.x0 - th; else if (m === dX1) x = B.x1 + th; else if (m === dZ0) z = B.z0 - th; else z = B.z1 + th;
      }
      if (P) {
        const ux = (x - P.cx) / P.rx, uy = (y - P.cy) / P.ry, uz = (z - P.cz) / P.rz, l2 = ux * ux + uy * uy + uz * uz;
        if (l2 < 1.1) { const s = 1.05 / (Math.sqrt(l2) || 1); x = P.cx + ux * s * P.rx; y = P.cy + uy * s * P.ry; z = P.cz + uz * s * P.rz; }
      }
      if (C) {
        const abx = C.bx - C.ax, aby = C.by - C.ay, abz = C.bz - C.az;
        const t = clamp(((x - C.ax) * abx + (y - C.ay) * aby + (z - C.az) * abz) / (abx * abx + aby * aby + abz * abz));
        const cx = C.ax + abx * t, cy = C.ay + aby * t, cz = C.az + abz * t, dx = x - cx, dy = y - cy, dz = z - cz, d = Math.hypot(dx, dy, dz) || 1e-6, R = C.r + th;
        if (d < R) { const s = R / d; x = cx + dx * s; y = cy + dy * s; z = cz + dz * s; q[i] = lerp(q[i], x, 0.4); q[i + 2] = lerp(q[i + 2], z, 0.4); }
      }
      p[i] = x; p[i + 1] = y; p[i + 2] = z;
    }
  }
}

/* ------------------------------------------------------------------------------------------------
   Sueño: capa 2D a pantalla completa (fundido, dibujo según el tema y frases). La mueve update(dt).
   ------------------------------------------------------------------------------------------------ */
function dibujarSueno(g, w, h, tema, t, R) {
  const cx = w / 2, cy = h / 2, m = Math.min(w, h);
  const fondo = (a, b) => { const gr = g.createRadialGradient(cx, cy * 0.9, 0, cx, cy, Math.max(w, h) * 0.75); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(0, 0, w, h); };
  g.globalCompositeOperation = 'source-over';
  if (tema === 'mar') {
    fondo('#3a2560', '#06040f');
    g.globalCompositeOperation = 'lighter';
    const pr = m * 0.23, px = cx + m * 0.12, py = h * 0.36 + Math.sin(t * 0.2) * 6;
    const gp = g.createRadialGradient(px - pr * 0.4, py - pr * 0.4, 0, px, py, pr); gp.addColorStop(0, 'rgba(255,220,240,.9)'); gp.addColorStop(0.6, 'rgba(190,120,180,.55)'); gp.addColorStop(1, 'rgba(60,20,80,0)');
    g.fillStyle = gp; g.beginPath(); g.arc(px, py, pr, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,220,240,.35)'; g.lineWidth = m * 0.012; g.save(); g.translate(px, py); g.rotate(-0.3); g.scale(1, 0.22); g.beginPath(); g.arc(0, 0, pr * 1.8, 0, TAU); g.stroke(); g.restore();
    for (let i = 0; i < 26; i++) {
      const y = h * 0.6 + i * i * h * 0.0011, a = 0.08 + 0.3 * (1 - i / 26);
      g.strokeStyle = `rgba(220,180,255,${a})`; g.lineWidth = 1 + i * 0.12; g.beginPath();
      for (let x = 0; x <= w; x += 12) { const yy = y + Math.sin(x * 0.012 + t * (0.6 + i * 0.03) + i) * (3 + i * 0.6); x ? g.lineTo(x, yy) : g.moveTo(x, yy); }
      g.stroke();
    }
  } else if (tema === 'hex') {
    fondo('#123a36', '#020807');
    g.globalCompositeOperation = 'lighter';
    const r = m * 0.06, rot = t * 0.03, z = 1 + t * 0.012;
    g.save(); g.translate(cx, cy); g.rotate(rot); g.scale(z, z);
    // el panal se traza por anillos de la misma luz, de una tacada cada uno; las celdas que se encienden, una a una
    const filas = [], celda = (x, y) => { for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU, px = x + Math.cos(a) * r * 0.95, py = y + Math.sin(a) * r * 0.95; k ? g.lineTo(px, py) : g.moveTo(px, py); } g.closePath(); };
    for (let row = -9; row <= 9; row++) for (let q = -12; q <= 12; q++) {
      const x = q * r * 1.5, y = row * r * 1.732 + (q & 1) * r * 0.866, d = Math.hypot(x, y) / (m * 0.6); if (d > 1.42 || Math.hypot(x, y) * z > Math.hypot(w, h) / 2 + r * 2) continue;
      (filas[Math.floor(d * 8)] ||= []).push([x, y]);
      const seed = Math.sin(q * 12.9898 + row * 78.233) * 43758.5453 % 1, on = Math.max(0, Math.sin(t * 0.8 + seed * 20)) ** 8;
      if (on > 0.05) { g.fillStyle = `rgba(255,230,150,${on * 0.35})`; g.beginPath(); celda(x, y); g.fill(); }
    }
    g.lineWidth = 1.2; filas.forEach((l, i) => { g.strokeStyle = `rgba(150,255,220,${0.18 * (1 - (i + 0.5) / 8 * 0.7)})`; g.beginPath(); for (const [x, y] of l) celda(x, y); g.stroke(); });
    g.restore();
    const ojo = Math.max(0, Math.sin(t * 0.35 - 1.2)) ** 4;
    if (ojo > 0.01) for (const s of [-1, 1]) { const gg = g.createRadialGradient(cx + s * m * 0.05, cy - m * 0.1, 0, cx + s * m * 0.05, cy - m * 0.1, m * 0.03); gg.addColorStop(0, `rgba(255,240,170,${ojo})`); gg.addColorStop(1, 'rgba(255,240,170,0)'); g.fillStyle = gg; g.fillRect(0, 0, w, h); }
  } else if (tema === 'biblioteca') {
    fondo('#3a2412', '#070403');
    g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 14; k++) {
      const f = ((k / 14) + t * 0.045) % 1, s = Math.pow(f, 2.2) * m * 1.6, a = Math.min(1, f * 3) * (1 - f) * 0.9;
      g.strokeStyle = `rgba(255,200,120,${a * 0.5})`; g.lineWidth = 1 + f * 3;
      g.beginPath(); for (let i = 0; i < 6; i++) { const ang = (i / 6) * TAU + Math.PI / 6; g.lineTo(cx + Math.cos(ang) * s, cy + Math.sin(ang) * s); } g.closePath(); g.stroke();
      for (let b = 1; b < 10; b++) {
        g.fillStyle = `rgba(255,${150 + (b * 13) % 80},${90 + (b * 29) % 90},${a * 0.45})`; g.beginPath();
        for (let i = 0; i < 6; i++) { const a0 = (i / 6) * TAU + Math.PI / 6, a1 = a0 + TAU / 6, u = b / 10; g.rect(cx + lerp(Math.cos(a0), Math.cos(a1), u) * s, cy + lerp(Math.sin(a0), Math.sin(a1), u) * s - s * 0.03, Math.max(1, s * 0.008), s * 0.06); }
        g.fill();
      }
    }
  } else if (tema === 'abismo') {
    fondo('#140b26', '#000000');
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 220; i++) {
      const a = ((i * 0.7548776662) % 1) * TAU + t * (0.05 + (i % 7) * 0.01), rr = (0.25 + ((i * 0.618 + t * 0.03) % 1) * 0.75) * m * 0.8;
      g.fillStyle = `rgba(220,210,255,${0.25 + (i % 5) * 0.12})`; g.fillRect(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.6, 1.6, 1.6);
    }
    g.save(); g.translate(cx, cy); g.scale(1, 0.32); g.rotate(t * 0.05);
    for (let k = 0; k < 40; k++) { const rr = m * (0.17 + k * 0.006); g.strokeStyle = `rgba(255,${170 + k * 2},${110 + k * 3},${0.09})`; g.lineWidth = m * 0.008; g.beginPath(); g.arc(0, 0, rr, 0, TAU); g.stroke(); }
    g.restore();
    const gl = g.createRadialGradient(cx, cy, m * 0.1, cx, cy, m * 0.2); gl.addColorStop(0, 'rgba(255,200,150,.0)'); gl.addColorStop(0.55, 'rgba(255,190,140,.35)'); gl.addColorStop(1, 'rgba(255,190,140,0)');
    g.fillStyle = gl; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.beginPath(); g.arc(cx, cy, m * 0.105, 0, TAU); g.fill();
  } else if (tema === 'dados') {
    fondo('#2a0f2c', '#050206');
    g.globalCompositeOperation = 'lighter';
    const ico = [[0, 1, 1.618], [0, -1, 1.618], [0, 1, -1.618], [0, -1, -1.618], [1, 1.618, 0], [-1, 1.618, 0], [1, -1.618, 0], [-1, -1.618, 0], [1.618, 0, 1], [-1.618, 0, 1], [1.618, 0, -1], [-1.618, 0, -1]];
    const aristas = []; for (let a = 0; a < 12; a++) for (let b = a + 1; b < 12; b++) { const d = Math.hypot(ico[a][0] - ico[b][0], ico[a][1] - ico[b][1], ico[a][2] - ico[b][2]); if (Math.abs(d - 2) < 0.01) aristas.push([a, b]); }
    for (let k = 0; k < 7; k++) {
      const s = m * (0.03 + (k % 3) * 0.018), px = cx + Math.sin(t * 0.13 + k * 2.1) * w * 0.36, py = cy + Math.cos(t * 0.11 + k * 1.7) * h * 0.3;
      const ay = t * (0.3 + k * 0.05) + k, ax = t * (0.21 + k * 0.03);
      const P = ico.map(([x, y, z]) => { const x1 = x * Math.cos(ay) + z * Math.sin(ay), z1 = -x * Math.sin(ay) + z * Math.cos(ay); const y2 = y * Math.cos(ax) - z1 * Math.sin(ax); return [px + x1 * s, py + y2 * s]; });
      g.strokeStyle = k === 3 ? 'rgba(255,120,150,.85)' : 'rgba(210,150,255,.55)'; g.lineWidth = 1.3;
      g.beginPath(); for (const [a, b] of aristas) { g.moveTo(P[a][0], P[a][1]); g.lineTo(P[b][0], P[b][1]); } g.stroke();
    }
    g.strokeStyle = 'rgba(255,140,200,.15)'; g.lineWidth = 2; g.beginPath(); g.ellipse(cx, h * 0.78, w * 0.32, h * 0.06, 0, 0, TAU); g.stroke();
  } else {
    fondo('#1d1540', '#020108');
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 260; i++) {
      const sx = (Math.sin(i * 91.7) * 0.5 + 0.5) * 2 - 1, sy = (Math.sin(i * 47.3) * 0.5 + 0.5) * 2 - 1, z = 1 - ((i / 260 + t * 0.05) % 1);
      const x = cx + (sx / z) * w * 0.12, y = cy + (sy / z) * h * 0.12, s = (1 - z) * 2.6 + 0.4;
      if (x < 0 || x > w || y < 0 || y > h) continue;
      g.fillStyle = `rgba(${200 + (i % 3) * 20},${190 + (i % 5) * 10},255,${(1 - z) * 0.9})`; g.fillRect(x, y, s, s);
    }
  }
  // nebulosa suave que respira encima de todo
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    const x = cx + Math.sin(t * 0.07 + i * 2) * w * 0.3, y = cy + Math.cos(t * 0.05 + i) * h * 0.25, r = m * (0.3 + 0.1 * Math.sin(t * 0.2 + i));
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${i === 1 ? '120,200,255' : '190,140,255'},.06)`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }
  g.globalCompositeOperation = 'source-over';
}

/* ------------------------------------------------------------------------------------------------
   Sonidos sueltos (Web Audio, sin ficheros). En la nave usa el contexto y los buses compartidos.
   ------------------------------------------------------------------------------------------------ */
function crearSonidos(op) {
  if (!op) return null;
  const ctx = op.context || (op.createGain ? op : null);
  if (!ctx) return null;
  const destino = op.destino || op.bus || ctx.destination, musica = op.musica || destino;
  const salida = ctx.createGain(); salida.gain.value = op.volumen ?? 0.8; salida.connect(destino);
  const ruido = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const vivo = () => ctx.state === 'running';
  function rafaga({ dur = 0.3, f = 1200, q = 1, tipo = 'bandpass', vol = 0.2, at = 0.02, f2 = null, cuando = 0 }) {
    if (!vivo()) return;
    const t0 = ctx.currentTime + cuando, s = ctx.createBufferSource(); s.buffer = ruido; s.loop = true;
    const fl = ctx.createBiquadFilter(); fl.type = tipo; fl.frequency.setValueAtTime(f, t0); fl.Q.value = q; if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    const gn = ctx.createGain(); gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(vol, t0 + at); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(fl); fl.connect(gn); gn.connect(salida); s.start(t0, Math.random()); s.stop(t0 + dur + 0.05);
  }
  function tono({ f = 880, dur = 0.08, vol = 0.12, tipo = 'sine', f2 = null, cuando = 0 }) {
    if (!vivo()) return;
    const t0 = ctx.currentTime + cuando, o = ctx.createOscillator(), gn = ctx.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(vol, t0 + 0.005); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(gn); gn.connect(salida); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  let pad = null;
  return {
    ctx,
    roce() { for (let i = 0; i < 4; i++) rafaga({ dur: 0.22 + Math.random() * 0.25, f: 900 + Math.random() * 1600, q: 0.6, vol: 0.06, cuando: i * 0.12 + Math.random() * 0.05 }); },
    clic() { tono({ f: 1800, dur: 0.03, vol: 0.08, tipo: 'square' }); tono({ f: 900, dur: 0.05, vol: 0.05, cuando: 0.02 }); },
    sorbo() { rafaga({ dur: 0.35, f: 500, q: 2, tipo: 'lowpass', vol: 0.18, at: 0.08 }); },
    vertido(dur = 2.6) { rafaga({ dur, f: 700, f2: 1400, q: 3, vol: 0.1, at: 0.3 }); tono({ f: 520, dur: 0.12, vol: 0.05, cuando: dur }); },
    gotas() { for (let i = 0; i < 9; i++) tono({ f: 700 + Math.random() * 900, f2: 300, dur: 0.06, vol: 0.05, cuando: i * 0.09 + Math.random() * 0.05 }); },
    dado() { for (let i = 0; i < 6; i++) rafaga({ dur: 0.05, f: 2500 + Math.random() * 2000, q: 4, vol: 0.12 * (1 - i / 7), cuando: i * (0.07 + i * 0.02) }); },
    puerta() { rafaga({ dur: 0.7, f: 300, f2: 120, q: 0.8, tipo: 'lowpass', vol: 0.12, at: 0.1 }); },
    campana() { tono({ f: 1318, dur: 1.4, vol: 0.06 }); tono({ f: 1976, dur: 1.1, vol: 0.03, cuando: 0.01 }); },
    sueno(on) {
      if (on && !pad && vivo()) {
        const g = ctx.createGain(); g.gain.value = 0.0001; g.connect(musica);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(g);
        const os = [196, 246.9, 293.7, 392].map((f, i) => { const o = ctx.createOscillator(); o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.value = f * (1 + (i - 1.5) * 0.002); o.connect(lp); o.start(); return o; });
        g.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + 2.5);
        pad = { g, os };
      } else if (!on && pad) {
        const { g, os } = pad; pad = null;
        g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.6);
        os.forEach((o) => o.stop(ctx.currentTime + 1.7));
      }
    },
    dispose() { this.sueno(false); try { salida.disconnect(); } catch {} },
  };
}

/* ------------------------------------------------------------------------------------------------
   Interfaz HTML propia (ficha, avisos, pistas y la capa del sueño). Clases con prefijo cmr-.
   ------------------------------------------------------------------------------------------------ */
// Lo que lleva cristal (backdrop-filter) y no se ve tiene que ir con visibility:hidden. Con opacity:0 Chrome lo dibuja igual, en todos los fotogramas, y la
// primera vez compila programas suyos: en Windows, detrás de todos los sombreadores de la nave, dejaba quieta la pantalla de carga de seis a siete segundos
const CSS = `
.cmr-ui,.cmr-sueno,.cmr-parpados{--cp:var(--panel,rgba(18,12,36,.72));--cd:var(--panel-denso,rgba(18,12,36,.9));--cl:var(--line,rgba(170,140,255,.28));--ct:var(--text,#e9e2ff);--cm:var(--muted,#a99cd6);--ca:var(--accent,#b59bff);--cg:var(--glow,#7fd6ff);--cs:var(--accent-suave,rgba(181,155,255,.14));--fd:var(--f-display,"Orbitron","Exo 2",system-ui,sans-serif);--fb:var(--f-body,"Exo 2",system-ui,sans-serif);--fm:var(--f-mono,"JetBrains Mono",ui-monospace,monospace);font-family:var(--fb);color:var(--ct)}
.cmr-ui{position:fixed;inset:0;pointer-events:none;z-index:45}
.cmr-ui *{box-sizing:border-box}
.cmr-ficha{position:absolute;right:max(16px,3vw,env(safe-area-inset-right,0px));top:50%;transform:translate(16px,-50%);opacity:0;visibility:hidden;transition:opacity .35s,transform .35s,visibility 0s .35s;width:min(360px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto;overscroll-behavior:contain;pointer-events:auto;
  background:var(--cd);border:1px solid var(--cl);border-radius:14px;padding:18px 20px 16px;box-shadow:var(--sombra,0 18px 50px rgba(4,2,12,.55),0 0 36px rgba(127,90,255,.12));-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.cmr-ficha.cmr-on{opacity:1;visibility:visible;transform:translate(0,-50%);transition-delay:0s}
.cmr-eb{font:600 10px/1.3 var(--fm);letter-spacing:.22em;text-transform:uppercase;color:var(--cm)}
.cmr-ficha h3{margin:7px 0 4px;font:700 20px/1.2 var(--fd);letter-spacing:.03em;color:var(--ct);text-wrap:balance}
.cmr-sub{margin:0 0 10px;color:var(--cm);font-size:14.5px;line-height:1.4}
.cmr-datos{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}
.cmr-datos span{font:600 11px var(--fm);letter-spacing:.04em;padding:4px 9px;border-radius:999px;background:var(--cs);border:1px solid var(--cl);color:var(--ct)}
.cmr-txt{margin:8px 0 0;color:var(--ct);font-size:14.5px;line-height:1.5}
.cmr-mini{font:400 11px/1.6 var(--fm);color:var(--cm)}
.cmr-posits{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:12px}
.cmr-posit{padding:8px 9px 10px;border-radius:3px;color:#2a1c0c;font:600 15px/1.2 "${LETRA_H}","Exo 2",sans-serif;transform:rotate(var(--r));box-shadow:0 4px 10px rgba(0,0,0,.35)}
.cmr-posit b{display:block;font:600 11px var(--fb);letter-spacing:.03em;margin-bottom:2px;opacity:.75}
.cmr-btns{display:flex;gap:8px;margin-top:16px;flex-wrap:wrap}
.cmr-btns button,.cmr-pista button{pointer-events:auto;cursor:pointer;font:700 11px/1.2 var(--fd);letter-spacing:.12em;text-transform:uppercase;color:var(--ct);background:transparent;border:1px solid var(--cl);border-radius:999px;padding:11px 16px}
.cmr-btns button:hover,.cmr-btns button:focus-visible,.cmr-pista button:hover,.cmr-pista button:focus-visible{background:var(--cs);border-color:var(--ca);color:var(--cg)}
.cmr-btns button:first-child{background:var(--ca);border-color:var(--ca);color:var(--void,#07050f);box-shadow:0 0 20px rgba(181,155,255,.4)}
.cmr-btns button:first-child:hover,.cmr-btns button:first-child:focus-visible{background:var(--accent-claro,#c7b4ff);border-color:var(--accent-claro,#c7b4ff);color:var(--void,#07050f)}
.cmr-ui button:focus-visible{outline:2px solid var(--cg);outline-offset:3px}
.cmr-aviso,.cmr-pildora{background:var(--cp);border:1px solid var(--ca);border-radius:999px;font:600 13px var(--fm);letter-spacing:.04em;color:var(--ct);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);box-shadow:0 0 24px rgba(181,155,255,.25)}
.cmr-aviso{position:absolute;left:50%;bottom:calc(140px + env(safe-area-inset-bottom,0px));transform:translate(-50%,10px);opacity:0;visibility:hidden;transition:opacity .4s,transform .4s,visibility 0s .4s;width:max-content;max-width:calc(100vw - 32px);padding:10px 18px;text-align:center;line-height:1.4}
.cmr-aviso.cmr-on{opacity:1;visibility:visible;transform:translate(-50%,0);transition-delay:0s}
.cmr-pista{position:absolute;left:50%;top:calc(max(16px,3vh) + env(safe-area-inset-top,0px));transform:translateX(-50%);display:flex;align-items:center;gap:12px;background:var(--cp);border:1px solid var(--cl);border-radius:999px;padding:7px 9px 7px 18px;font:600 12.5px/1.35 var(--fm);letter-spacing:.03em;color:var(--ct);opacity:0;visibility:hidden;transition:opacity .3s,visibility 0s .3s;width:max-content;max-width:calc(100vw - 32px);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.cmr-pista.cmr-on{opacity:1;visibility:visible;transition-delay:0s}
.cmr-pista button{padding:9px 14px;white-space:nowrap}
.cmr-ui [inert]{pointer-events:none}
.cmr-pildora{position:absolute;left:max(16px,env(safe-area-inset-left,0px));top:calc(96px + env(safe-area-inset-top,0px));padding:7px 13px;font-size:12px;border-color:var(--cl);opacity:0;visibility:hidden;transition:opacity .5s,visibility 0s .5s}
.cmr-pildora.cmr-on{opacity:1;visibility:visible;transition-delay:0s}
.cmr-pil{display:inline-flex;align-items:center;gap:7px;background:var(--panel,rgba(18,12,36,.72));border:1px solid var(--line,rgba(170,140,255,.28));border-radius:999px;padding:7px 13px;font:600 12px var(--f-mono,"JetBrains Mono",monospace);letter-spacing:.04em;color:var(--text,#e9e2ff)}
.cmr-pil::before{content:"";width:7px;height:7px;border-radius:50%;background:#6affc8;box-shadow:0 0 8px #6affc8}
.cmr-parpados{position:fixed;inset:0;z-index:70;overflow:hidden;pointer-events:none;visibility:hidden}
.cmr-parpados.cmr-on{visibility:visible;-webkit-backdrop-filter:blur(0px);backdrop-filter:blur(0px);transition:-webkit-backdrop-filter 2.6s ease,backdrop-filter 2.6s ease}
.cmr-parpados.cmr-medio i:first-child{transform:translateY(-52%)}.cmr-parpados.cmr-medio i:last-child{transform:translateY(52%)}.cmr-parpados.cmr-medio i{transition-duration:.9s}
.cmr-parpados.cmr-cerrando{-webkit-backdrop-filter:blur(9px);backdrop-filter:blur(9px)}.cmr-parpados.cmr-cerrando i:first-child,.cmr-parpados.cmr-cerrando i:last-child{transform:none}
.cmr-parpados i{position:absolute;left:-5%;right:-5%;height:52%;background:#000;transition:transform 2.2s cubic-bezier(.6,0,.2,1)}
.cmr-parpados i:first-child{top:0;border-radius:0 0 50% 50%/0 0 30% 30%;transform:translateY(-102%)}
.cmr-parpados i:last-child{bottom:0;border-radius:50% 50% 0 0/30% 30% 0 0;transform:translateY(102%)}
.cmr-parpados.cmr-cerrado{-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);transition:none}
.cmr-parpados.cmr-cerrado i{transform:none!important;transition:none}
.cmr-parpados.cmr-tapado{visibility:hidden}.cmr-ligera .cmr-parpados,.cmr-parpados.cmr-ligera{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
.cmr-sueno{position:fixed;inset:0;z-index:71;cursor:pointer;pointer-events:none;opacity:0;visibility:hidden;transition:opacity 1.3s ease,visibility 0s 1.3s;background:#000;-webkit-user-select:none;user-select:none}
.cmr-sueno.cmr-on{opacity:1;visibility:visible;pointer-events:auto;transition-delay:0s}
.cmr-sueno canvas{position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity 1.6s ease}
.cmr-sueno.cmr-viendo canvas{opacity:1}
.cmr-sueno-txt{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(680px,calc(100vw - 48px));text-align:center}
.cmr-sueno-txt p{margin:.6em 0;font:300 italic clamp(18px,2.6vw,28px)/1.45 var(--fb);color:#f1e9ff;text-shadow:0 0 24px rgba(180,140,255,.6);opacity:0;transform:translateY(6px);transition:opacity 1.6s ease,transform 1.6s ease;text-wrap:balance}
.cmr-sueno-txt p.cmr-on{opacity:1;transform:none}
.cmr-sueno-saltar{position:absolute;left:50%;bottom:calc(28px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);font:500 12px var(--fm);color:rgba(230,220,255,.6);letter-spacing:.06em;white-space:nowrap}
.cmr-entrada{position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;font-size:16px}
@media (pointer:coarse){.cmr-btns button,.cmr-pista button{min-height:44px}}
@media (max-width:640px) and (min-height:481px){.cmr-ficha{top:auto;bottom:calc(12px + env(safe-area-inset-bottom,0px));right:50%;transform:translate(50%,16px);max-height:58vh}.cmr-ficha.cmr-on{transform:translate(50%,0)}.cmr-pista{flex-wrap:wrap;justify-content:center;border-radius:18px;padding:10px 12px;text-align:center}.cmr-aviso{border-radius:18px;bottom:calc(176px + env(safe-area-inset-bottom,0px))}.cmr-pildora{top:calc(84px + env(safe-area-inset-top,0px))}}
@media (prefers-reduced-motion:reduce){.cmr-ficha,.cmr-aviso,.cmr-sueno,.cmr-sueno canvas,.cmr-sueno-txt p,.cmr-parpados i{transition-duration:.01s!important}}
`;

/* ------------------------------------------------------------------------------------------------
   Luz horneada. Las luces de Three.js son globales: si cada sala metiera las suyas, se pagarían (y se
   colarían) en toda la nave. Aquí las tiras, lámparas y el ojo de buey se calculan una vez por vértice, con
   sombras y oclusión ambiental de verdad, y se guardan en dos atributos:
     aLuz  = irradiancia de cada grupo (x tiras, y luz cálida, z flexo del escritorio, w ojo de buey)
     aSomb = (oclusión ambiental, visibilidad de la luz de techo)
   Cada grupo tiene su color en un uniform, así que se encienden, se apagan y se atenúan sin recalcular nada.
   El mismo parche hace que las luces de otras salas no atraviesen las paredes del camarote, y pinta los reflejos:
   tiras, panel del techo y ojo de buey se buscan en el propio sombreador (cmrReflejo). No hay mapa de entorno que
   preparar: hacerlo durante la carga obligaba a esperar a que la tarjeta gráfica compilase toda la nave.
   ------------------------------------------------------------------------------------------------ */
const N_REFLEJOS = 10;
const G_TIRAS = 0, G_CALIDA = 1, G_FLEXO = 2, G_OJO = 3;
const codo = (v) => (v <= 0.9 ? v : 0.9 + 1.1 * (1 - Math.exp(-(v - 0.9) / 1.1)));      // junto a una lámpara la luz no pasa de 2: si no, se quema

function crearUniformes() {
  const v = (n) => Array.from({ length: n }, () => new THREE.Vector3()), v4 = (n) => Array.from({ length: n }, () => new THREE.Vector4());
  return {
    uLuzCol: { value: v(4) },                 // color × intensidad de cada grupo
    uEspPos: { value: v(4) },                 // focos para los brillos (espacio de vista)
    uEspCol: { value: v(4) },
    uVistaSala: { value: new THREE.Matrix4() },
    uSalaC: { value: new THREE.Vector3() }, uSalaH: { value: new THREE.Vector3() },
    uAmb: { value: 1 }, uTiempo: { value: 0 }, uAire: { value: 1 },
    uRefA: { value: v4(N_REFLEJOS) }, uRefB: { value: v4(N_REFLEJOS) }, uRefCol: { value: v(N_REFLEJOS) }, uRefAmb: { value: new THREE.Vector3() },   // A = extremo + radio, B = vector hasta el otro extremo + su largo al cuadrado
  };
}
// Dos defensas contra los píxeles rotos (en la nave, un solo NaN o negativo llega al resplandor y se ve como un cuadrado negro):
//  - con multimuestreo, un `varying` se calcula también fuera del triángulo y una luz de 0 a 2 sale negativa en el canto: `centroid` y tope
//  - cmrLimpio deja en negro lo que no sea un número. La comparación va así a propósito: con NaN es falsa en todas las tarjetas
const FRAG_CABECERA = /* glsl */`
centroid varying vec4 vLuz; centroid varying vec2 vSomb;
uniform vec3 uLuzCol[4]; uniform vec3 uEspPos[4]; uniform vec3 uEspCol[4];
uniform mat4 uVistaSala; uniform vec3 uSalaC; uniform vec3 uSalaH; uniform float uAmb;
bool cmrDentro(vec3 pv) { vec3 d = abs((uVistaSala * vec4(pv, 1.0)).xyz - uSalaC) - uSalaH; return max(d.x, max(d.y, d.z)) <= 0.0; }
vec3 cmrLimpio(vec3 c) { return mix(vec3(0.0), min(c, vec3(24.0)), greaterThan(c, vec3(0.0))); }
vec3 cmrNormal(vec3 n) { float l = dot(n, n); return l > 1e-12 ? n * inversesqrt(l) : vec3(0.0, 0.0, 1.0); }
#ifdef AMBIENTE
uniform float uRefl; uniform vec3 uRefAmb;
#endif
#ifdef REFLEJOS
uniform float uRefl; uniform vec4 uRefA[${N_REFLEJOS}]; uniform vec4 uRefB[${N_REFLEJOS}]; uniform vec3 uRefCol[${N_REFLEJOS}]; uniform vec3 uRefAmb;
// Luz de la sala vista por reflejo desde p hacia r: cada tira es un segmento grueso, más borroso cuanto más áspera es la superficie
vec3 cmrReflejo(vec3 p, vec3 r, float rug) {
  float s = min(1.2 * rug * rug, 0.55) + 0.012, s2 = s * s; vec3 c = vec3(0.0);
  for (int i = 0; i < REFLEJOS; i++) {
    vec3 a = uRefA[i].xyz - p, l = uRefB[i].xyz; float rl = dot(r, l);
    a += l * clamp((dot(a, r) * rl - dot(a, l)) / max(uRefB[i].w - rl * rl, 1e-3), 0.0, 1.0);
    float id = inversesqrt(max(dot(a, a), 1e-3)), ra = uRefA[i].w * id, w = s2 + ra * ra, m = w / (w + max(1.0 - dot(a, r) * id, 0.0)), f = ra * inversesqrt(w);
    c += uRefCol[i] * (m * m * f * (uRefB[i].w > 0.0 ? 1.0 : f));
  }
  return c;
}
#endif
`;
function parchear(U) {
  return function (shader, refl = 0) {
    Object.assign(shader.uniforms, U); shader.uniforms.uRefl = { value: refl };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aLuz; attribute vec2 aSomb; centroid varying vec4 vLuz; centroid varying vec2 vSomb;
#ifdef VAIVEN
attribute vec2 aVaiven; uniform float uTiempo; uniform float uAire;
#endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vLuz = aLuz; vSomb = aSomb;
#ifdef VAIVEN
{ float f = aVaiven.y, a = aVaiven.x * uAire;
  transformed += a * vec3(sin(uTiempo * 0.9 + f) * 0.6 + sin(uTiempo * 2.3 + f * 1.7) * 0.18, sin(uTiempo * 1.3 + f * 2.1) * 0.22, cos(uTiempo * 0.75 + f * 1.3) * 0.5); }
#endif`);
    let luces = THREE.ShaderChunk.lights_fragment_begin;
    for (const tipo of ['point', 'spot']) {
      const info = tipo === 'point' ? 'getPointLightInfo( pointLight, geometryPosition, directLight );' : 'getSpotLightInfo( spotLight, geometryPosition, directLight );';
      if (!luces.includes(info)) continue;
      const i0 = luces.indexOf(info), llamada = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );', i1 = luces.indexOf(llamada, i0);
      if (i1 < 0) continue;
      luces = luces.slice(0, i0) + `if ( cmrDentro( ${tipo}Light.position ) ) {\n` + luces.slice(i0, i1) + 'directLight.color *= sombH.y;\n' + llamada + '\n}' + luces.slice(i1 + llamada.length);
    }
    luces += /* glsl */`
irradiance *= sombH.x * uAmb;
irradiance += luzH.x * uLuzCol[0] + luzH.y * uLuzCol[1] + luzH.z * uLuzCol[2] + luzH.w * uLuzCol[3];
#ifdef BRILLOS
{
  vec4 vis = smoothstep(vec4(0.0), vec4(0.25, 0.25, 0.12, 0.12), luzH.yyzw);
  for (int i = 0; i < 4; i++) {
    vec3 cl = uEspPos[i] + vViewPosition; float d2 = max(dot(cl, cl), 1e-5); cl *= inversesqrt(d2);
    float nl = saturate(dot(normal, cl)), v = i == 0 ? vis.x : i == 1 ? vis.y : i == 2 ? vis.z : vis.w;
    if (nl * v > 0.0) reflectedLight.directSpecular += (nl * v / (d2 + 0.03)) * uEspCol[i] * BRDF_GGX(cl, geometryViewDir, normal, material);
  }
}
#endif`;
    const C = THREE.ShaderChunk;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_CABECERA)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = max(vec3(0.0), diffuseColor.rgb); vec4 luzH = clamp(vLuz, 0.0, 6.0); vec2 sombH = clamp(vSomb, 0.0, 1.0);')
      .replace('#include <normal_fragment_begin>', C.normal_fragment_begin.replace('normalize( vNormal )', 'cmrNormal( vNormal )'))
      .replace('#include <normal_fragment_maps>', C.normal_fragment_maps.replace('normalize( tbn * mapN )', 'cmrNormal( tbn * mapN )'))
      .replace('#include <lights_fragment_begin>', luces)
      .replace('#include <lights_fragment_maps>', /* glsl */`#include <lights_fragment_maps>
#ifdef AMBIENTE
{ vec2 h = clamp(vec2((uVistaSala * vec4(normal, 0.0)).y, (uVistaSala * vec4(reflect(-geometryViewDir, normal), 0.0)).y) * 0.5 + 0.5, 0.0, 1.0); h *= h;
  radiance += (0.45 * uRefl * h.y) * uRefAmb; iblIrradiance += (uRefl * h.x) * uRefAmb; }
#endif
#ifdef REFLEJOS
{ mat3 g = mat3(uVistaSala); vec3 n = g * normal, r = reflect(-geometryViewDir, normal); r = g * normalize(mix(r, normal, material.roughness * material.roughness)); float a = n.y * 0.5 + 0.5;
  radiance += uRefl * cmrReflejo((uVistaSala * vec4(-vViewPosition, 1.0)).xyz, r, material.roughness); iblIrradiance += (uRefl * a * a) * uRefAmb; }
#endif
iblIrradiance *= sombH.x; radiance *= mix(0.25, 1.0, sombH.x);`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = cmrLimpio(gl_FragColor.rgb);');
  };
}

/* ------------------------------------------------------------------------------------------------
   Taller: piezas estáticas agrupadas por material (una llamada de dibujo por material), con su horno de luz.
   ------------------------------------------------------------------------------------------------ */
const _m4 = new THREE.Matrix4(), _m4b = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _n3 = new THREE.Matrix3();
const matriz = ({ x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, orden = 'YXZ' } = {}) => new THREE.Matrix4().compose(
  new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, orden)), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s));

// Caja con cantos redondeados y caras subdivididas (para que la luz por vértice tenga detalle).
function geoCaja(w, h, d, { r = 0.006, paso = 0.22, seg = 1, esc = 1.1, veta = null, off = 0 } = {}) {
  r = Math.min(r, w / 2.02, h / 2.02, d / 2.02);
  const T = [w, h, d], ejes = T.map((t) => {
    const a = [], m = t / 2;
    for (let i = 0; i <= seg; i++) a.push(-m + r * (r > 0 ? i / seg : 0));
    const n = Math.max(1, Math.round((t - 2 * r) / paso));
    for (let i = 1; i < n; i++) a.push(-m + r + (t - 2 * r) * i / n);
    for (let i = seg; i >= 0; i--) a.push(m - r * (r > 0 ? i / seg : 0));
    return r > 0 ? a : a.filter((v, i) => !i || v !== a[i - 1]);
  });
  const g = veta ?? T.indexOf(Math.max(...T));         // eje de la veta: el lado más largo
  const pos = [], nor = [], uv = [], idx = [];
  for (let eje = 0; eje < 3; eje++) for (const s of [-1, 1]) {
    const b = (eje + 1) % 3, c = (eje + 2) % 3, B = ejes[b], C = ejes[c], base = pos.length / 3;
    for (let j = 0; j < C.length; j++) for (let i = 0; i < B.length; i++) {
      const p = [0, 0, 0]; p[eje] = s * T[eje] / 2; p[b] = B[i]; p[c] = C[j];
      const q = p.map((v, k) => clamp(v, -T[k] / 2 + r, T[k] / 2 - r)), dx = p[0] - q[0], dy = p[1] - q[1], dz = p[2] - q[2], l = Math.hypot(dx, dy, dz);
      let n; if (r > 0 && l > 1e-9) { n = [dx / l, dy / l, dz / l]; pos.push(q[0] + n[0] * r, q[1] + n[1] * r, q[2] + n[2] * r); } else { n = [0, 0, 0]; n[eje] = s; pos.push(...p); }
      nor.push(...n);
      const u = g === eje ? p[b] : p[g], v = g === eje ? p[c] : p[g === b ? c : b];
      uv.push(u / esc + off, v / esc + off * 1.7 + eje * 0.31 + (s > 0 ? 0.13 : 0));
    }
    const nb = B.length;
    for (let j = 0; j < C.length - 1; j++) for (let i = 0; i < nb - 1; i++) {
      const a = base + j * nb + i, e = a + 1, f = a + nb, k = f + 1;
      if (s > 0) idx.push(a, e, f, e, k, f); else idx.push(a, f, e, e, f, k);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  return geo;
}
// Superficie paramétrica: f(u, v) → [x, y, z] (y opcionalmente [s, t]); normales por diferencias finitas.
function geoParam(nu, nv, f, { uv = null, invertir = false } = {}) {
  const pos = [], tex = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv; pos.push(...f(u, v)); tex.push(...(uv ? uv(u, v) : [u, v])); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (invertir) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// Plano dado por coordenadas (rejilla irregular): u y v son listas, `a` y `b` los ejes y `n` la normal (±1 en el tercer eje).
function geoRejilla(U, V, fijo, ejeU, ejeV, signo, { esc = 1, off = [0, 0] } = {}) {
  const eje = 3 - ejeU - ejeV, pos = [], nor = [], uv = [], idx = [], nu = U.length;
  for (const v of V) for (const u of U) { const p = [0, 0, 0], n = [0, 0, 0]; p[ejeU] = u; p[ejeV] = v; p[eje] = fijo; n[eje] = signo; pos.push(...p); nor.push(...n); uv.push(u / esc + off[0], v / esc + off[1]); }
  const par = (ejeU + 1) % 3 === ejeV ? 1 : -1;
  for (let j = 0; j < V.length - 1; j++) for (let i = 0; i < nu - 1; i++) { const a = j * nu + i, b = a + 1, c = a + nu, d = c + 1; if (par * signo > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
const rango = (a, b, paso, extra = []) => { const n = Math.max(1, Math.round((b - a) / paso)), s = new Set([a, b]); for (let i = 1; i < n; i++) s.add(a + (b - a) * i / n); for (const e of extra) if (e > a + 1e-4 && e < b - 1e-4) s.add(e); return [...s].sort((x, y) => x - y).filter((v, i, l) => !i || v - l[i - 1] > 1e-4); };
function geoTubo(puntos, r, { seg = 24, lados = 8, cerrado = false } = {}) {
  const c = new THREE.CatmullRomCurve3(puntos.map((p) => new THREE.Vector3(...p)), cerrado, 'catmullrom', 0.5);
  return new THREE.TubeGeometry(c, seg, r, lados, cerrado);
}
const geoTorno = (perfil, seg = 28) => new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), seg);

// Rayo contra caja con giro en Y: parámetro de entrada (0–1) o −1 si no la toca.
function golpe(o, ax, ay, az, dx, dy, dz) {
  let px = ax - o.x, pz = az - o.z; const py = ay - o.y;
  if (o.s !== 0) { const c = o.c, s = o.s, qx = px * c - pz * s, ex = dx * c - dz * s; pz = px * s + pz * c; dz = dx * s + dz * c; px = qx; dx = ex; }
  let t0 = 0.004, t1 = 0.985, a, b, i;
  if (dx > -1e-9 && dx < 1e-9) { if (px > o.hx || px < -o.hx) return -1; } else { i = 1 / dx; a = (-o.hx - px) * i; b = (o.hx - px) * i; if (a > b) { i = a; a = b; b = i; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return -1; }
  if (dy > -1e-9 && dy < 1e-9) { if (py > o.hy || py < -o.hy) return -1; } else { i = 1 / dy; a = (-o.hy - py) * i; b = (o.hy - py) * i; if (a > b) { i = a; a = b; b = i; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return -1; }
  if (dz > -1e-9 && dz < 1e-9) { if (pz > o.hz || pz < -o.hz) return -1; } else { i = 1 / dz; a = (-o.hz - pz) * i; b = (o.hz - pz) * i; if (a > b) { i = a; a = b; b = i; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return -1; }
  return t0;
}

const agotar = (gen) => { let r; do r = gen.next(); while (!r.done); return r.value; };

class Taller {
  constructor(R) {
    this.R = R; this.lotes = new Map(); this.ocl = []; this.luces = []; this.sombras = []; this.pila = [new THREE.Matrix4()]; this.sueltas = [];
    this.techo = null; this.limites = null; this.tono = [1, 0.8, 0.25, 0.3];
  }
  get base() { return this.pila[this.pila.length - 1]; }
  en(t, fn) { this.pila.push(this.base.clone().multiply(t.isMatrix4 ? t : matriz(t))); try { fn(); } finally { this.pila.pop(); } }
  // Añade una geometría al lote de un material. `t` coloca la pieza; color multiplica la textura.
  pon(mat, geo, t = {}, { color = 0xffffff, uv = null } = {}) {
    const m = _m4.copy(this.base).multiply(t.isMatrix4 ? t : _m4b.copy(matriz(t)));
    geo.applyMatrix4(m);
    if (uv) { const a = geo.attributes.uv; for (let i = 0; i < a.count; i++) { const [u, v] = uv(a.getX(i), a.getY(i)); a.setXY(i, u, v); } }
    _c.set(color);
    const l = this.lotes.get(mat) || this.lotes.set(mat, []).get(mat); l.push({ geo, col: [_c.r, _c.g, _c.b] });
    return geo;
  }
  // Caja por extremos [x0,x1] [y0,y1] [z0,z1]. ocl: false si no debe dar sombra.
  caja(mat, X, Y, Z, o = {}) {
    const w = X[1] - X[0], h = Y[1] - Y[0], d = Z[1] - Z[0], cx = (X[0] + X[1]) / 2, cy = (Y[0] + Y[1]) / 2, cz = (Z[0] + Z[1]) / 2;
    const geo = geoCaja(w, h, d, { off: o.off ?? this.R() * 3, ...o });
    if (o.ocl !== false && Math.min(w, h, d) > 0.012) this.ocluye(cx, cy, cz, w / 2, h / 2, d / 2);
    return this.pon(mat, geo, { x: cx, y: cy, z: cz, ...(o.t || {}) }, o);
  }
  // Oclusor (caja con giro en Y heredado de la pila)
  ocluye(cx, cy, cz, hx, hy, hz) {
    const m = this.base, e = m.elements, k = Math.hypot(e[0], e[2]) || 1;
    _p.set(cx, cy, cz).applyMatrix4(m);
    const c = e[0] / k, s = -e[2] / k, R = Math.hypot(hx, hz);
    this.ocl.push({ x: _p.x, y: _p.y, z: _p.z, hx, hy, hz, c, s, ax: Math.abs(c) * hx + Math.abs(s) * hz, az: Math.abs(s) * hx + Math.abs(c) * hz, R });
  }
  pt(x, y, z) { return _p.set(x, y, z).applyMatrix4(this.base).toArray(); }
  dir(x, y, z) { _p.set(x, y, z).transformDirection(this.base); return _p.toArray(); }
  // Luces del horno
  tira(g, a, b, I, { n = null, alcance = 2.4 } = {}) { this.luces.push({ t: 'tira', g, a: this.pt(...a), b: this.pt(...b), I, n: n && this.dir(...n), alcance }); }
  punto(g, p, I, { r = 0.03, n = null, cono = null, alcance = 4, muestras = 5 } = {}) {
    const P = this.pt(...p), M = []; for (let i = 0; i < muestras; i++) { const a = i * 2.399963, q = r * Math.sqrt(i / Math.max(1, muestras - 1)); M.push([P[0] + Math.cos(a) * q, P[1] + (i % 2 ? 1 : -1) * r * 0.4 * (i ? 1 : 0), P[2] + Math.sin(a) * q]); }
    this.luces.push({ t: 'punto', g, p: P, M, I, n: n && this.dir(...n), cono, alcance });
  }
  disco(g, c, n, r, I, { alcance = 5, muestras = 9 } = {}) {
    const N = new THREE.Vector3(...this.dir(...n)), P = this.pt(...c), t1 = new THREE.Vector3().crossVectors(Math.abs(N.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : UP, N).normalize(), t2 = new THREE.Vector3().crossVectors(N, t1), M = [];
    for (let i = 0; i < muestras; i++) { const a = i * 2.399963, q = r * Math.sqrt((i + 0.5) / muestras); M.push([P[0] + (t1.x * Math.cos(a) + t2.x * Math.sin(a)) * q, P[1] + (t1.y * Math.cos(a) + t2.y * Math.sin(a)) * q, P[2] + (t1.z * Math.cos(a) + t2.z * Math.sin(a)) * q]); }
    this.luces.push({ t: 'punto', g, p: P, M, I, n: N.toArray(), area: true, alcance });
  }
  // Mancha de contacto bajo los objetos pequeños
  mancha(x, y, z, rx, rz, a = 0.6) { const p = this.pt(x, y, z); this.sombras.push([p[0], p[1], p[2], rx, rz, a]); }

  /* ---- horno ---- */
  libre(ax, ay, az, bx, by, bz, lista) {
    for (let k = 0; k < lista.length; k++) if (golpe(lista[k], ax, ay, az, bx - ax, by - ay, bz - az) >= 0) return false;
    return true;
  }
  preparar() {
    // oclusores al alcance de cada luz y direcciones para la oclusión ambiental
    for (const l of this.luces) {
      const x0 = Math.min(l.a?.[0] ?? l.p[0], l.b?.[0] ?? l.p[0]) - l.alcance, x1 = Math.max(l.a?.[0] ?? l.p[0], l.b?.[0] ?? l.p[0]) + l.alcance, z0 = Math.min(l.a?.[2] ?? l.p[2], l.b?.[2] ?? l.p[2]) - l.alcance, z1 = Math.max(l.a?.[2] ?? l.p[2], l.b?.[2] ?? l.p[2]) + l.alcance;
      l.ocl = this.ocl.filter((o) => o.x + o.ax > x0 && o.x - o.ax < x1 && o.z + o.az > z0 && o.z - o.az < z1);
    }
    const N = 18; this.hemi = [];
    for (let i = 0; i < N; i++) { const u = (i + 0.5) / N, a = i * 2.399963, r = Math.sqrt(u); this.hemi.push([r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)]); }
  }
  // Calcula aLuz y aSomb para una geometría en coordenadas de la sala.
  // Es un generador: cada `yield` deja respirar al navegador (la sala se hornea durante la carga).
  // Si la nave trae la luz ya calculada (window.MALKEVNIA_HORNO), se lee y no se calcula nada.
  *hornear(geo, { minimo = 0.1, relleno = 0.05, sesgo = 0.014, tanda = 500 } = {}) {
    const hecho = globalThis.MALKEVNIA_HORNO?.leer?.('camarote', geo); if (hecho) { geo.setAttribute('aLuz', new THREE.BufferAttribute(hecho.luz, 4)); geo.setAttribute('aSomb', new THREE.BufferAttribute(hecho.somb, 2)); geo.userData.hecha = true; return geo; }
    const P = geo.attributes.position, N = geo.attributes.normal, n = P.count, luz = new Float32Array(n * 4), somb = new Float32Array(n * 2), L = this.limites, AOD = 0.95, cerca = [], cache = new Map();
    for (let i = 0; i < n; i++) {
      if (i % tanda === tanda - 1) yield;
      const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), x0 = P.getX(i), y0 = P.getY(i), z0 = P.getZ(i);
      const clave = ((x0 * 500) | 0) + ',' + ((y0 * 500) | 0) + ',' + ((z0 * 500) | 0) + ',' + ((nx * 9) | 0) + ',' + ((ny * 9) | 0) + ',' + ((nz * 9) | 0), ya = cache.get(clave);
      if (ya !== undefined) { for (let k = 0; k < 4; k++) luz[i * 4 + k] = luz[ya * 4 + k]; somb[i * 2] = somb[ya * 2]; somb[i * 2 + 1] = somb[ya * 2 + 1]; continue; }
      cache.set(clave, i);
      const x = x0 + nx * sesgo, y = y0 + ny * sesgo, z = z0 + nz * sesgo;
      // oclusión ambiental
      cerca.length = 0;
      for (const o of this.ocl) if (Math.abs(o.x - x) < o.ax + AOD && Math.abs(o.z - z) < o.az + AOD && Math.abs(o.y - y) < o.hy + AOD) cerca.push(o);
      let tx, ty, tz; if (Math.abs(ny) > 0.9) { tx = 1; ty = 0; tz = 0; } else { const l = Math.hypot(nx, nz) || 1; tx = nz / l; ty = 0; tz = -nx / l; }
      { const d = tx * nx + ty * ny + tz * nz; tx -= d * nx; ty -= d * ny; tz -= d * nz; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; }
      const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
      let oc = 0;
      for (const [hx, hy, hz] of this.hemi) {
        const dx = tx * hx + bx * hy + nx * hz, dy = ty * hx + by * hy + ny * hz, dz = tz * hx + bz * hy + nz * hz;
        let t = 1; const e = AOD;
        if (L) {      // paredes, suelo y techo
          if (dx > 0) t = Math.min(t, (L.x1 - x) / (dx * e)); else if (dx < 0) t = Math.min(t, (L.x0 - x) / (dx * e));
          if (dy > 0) t = Math.min(t, (L.y1 - y) / (dy * e)); else if (dy < 0) t = Math.min(t, (L.y0 - y) / (dy * e));
          if (dz > 0) t = Math.min(t, (L.z1 - z) / (dz * e)); else if (dz < 0) t = Math.min(t, (L.z0 - z) / (dz * e));
          if (t < 0) t = 0;
        }
        for (let k = 0; k < cerca.length; k++) { const tt = golpe(cerca[k], x, y, z, dx * e, dy * e, dz * e); if (tt >= 0 && tt < t) t = tt; }
        oc += (1 - t);
      }
      const ao = Math.max(minimo, Math.pow(1 - oc / this.hemi.length, 1.35));
      // grupos de luz
      const E = [0, 0, 0, 0];
      for (const l of this.luces) {
        if (l.t === 'tira') {
          const ax = l.a[0], ay = l.a[1], az = l.a[2], ux = l.b[0] - ax, uy = l.b[1] - ay, uz = l.b[2] - az, len = Math.hypot(ux, uy, uz);
          const s = ((x - ax) * ux + (y - ay) * uy + (z - az) * uz) / (len * len), sc = clamp(s), px = ax + ux * sc, py = ay + uy * sc, pz = az + uz * sc;
          let lx = px - x, ly = py - y, lz = pz - z; const dc = Math.hypot(lx, ly, lz); if (dc > l.alcance) continue;
          lx /= dc; ly /= dc; lz /= dc;
          let nl = nx * lx + ny * ly + nz * lz; nl = nl * 0.85 + 0.15; if (nl <= 0) continue;
          let f = 1; if (l.n) { f = -(lx * l.n[0] + ly * l.n[1] + lz * l.n[2]); f = f * 0.75 + 0.25; if (f <= 0) continue; }
          const qx = ax + ux * s, qy = ay + uy * s, qz = az + uz * s, d = Math.max(0.05, Math.hypot(qx - x, qy - y, qz - z)), a0 = -s * len, a1 = (1 - s) * len;
          let e = l.I * nl * f * (Math.atan(a1 / d) - Math.atan(a0 / d)) / d * smooth((l.alcance - dc) / (l.alcance * 0.5));
          if (e < 0.002) continue;
          let vis = 0; const dl = Math.min(0.45, len / 2) / len;
          for (const k of [-1, 0, 1]) { const c = clamp(sc + k * dl, 0.02, 0.98); if (this.libre(x, y, z, ax + ux * c, ay + uy * c, az + uz * c, l.ocl)) vis++; }
          E[l.g] += e * vis / 3;
        } else {
          const M = l.M; let e = 0;
          for (const q of M) {
            let lx = q[0] - x, ly = q[1] - y, lz = q[2] - z; const d = Math.hypot(lx, ly, lz); if (d > l.alcance) continue; lx /= d; ly /= d; lz /= d;
            const nl = nx * lx + ny * ly + nz * lz; if (nl <= 0) continue;
            let f = 1; if (l.n) { const c = -(lx * l.n[0] + ly * l.n[1] + lz * l.n[2]); if (l.area) f = Math.max(0, c); else if (l.cono) f = smooth((c - l.cono[1]) / (l.cono[0] - l.cono[1])); if (f <= 0) continue; }
            const v = l.I * nl * f / (d * d + 0.012) * smooth((l.alcance - d) / (l.alcance * 0.45)); if (v < 0.001) continue;
            if (this.libre(x, y, z, q[0], q[1], q[2], l.ocl)) e += v;
          }
          E[l.g] += e / M.length;
        }
      }
      for (let k = 0; k < 4; k++) luz[i * 4 + k] = codo(E[k]) + relleno * this.tono[k] * ao;
      somb[i * 2] = ao;
      // luz de techo: panel de 1,2 × 1,2 m
      let v = 0; if (this.techo) { const T = this.techo; for (const q of T.M) if (this.libre(x, y, z, q[0], q[1], q[2], T.ocl)) v++; v /= T.M.length; } else v = ao;
      somb[i * 2 + 1] = L && ny < -0.9 && y0 > L.y1 - 0.01 ? 0.16 : v * (0.35 + 0.65 * ao);
    }
    geo.setAttribute('aLuz', new THREE.BufferAttribute(luz, 4)); geo.setAttribute('aSomb', new THREE.BufferAttribute(somb, 2));
    return geo;
  }
  // Un rebote: toma muestras de las superficies ya horneadas y las usa como emisores difusos cercanos.
  *rebote(geos, { muestras = 420, fuerza = 2.4, alcance = 4.2, tanda = 1000 } = {}) {
    const faltan = geos.filter((g) => !g.userData.hecha); if (!faltan.length) return;
    const E = [];
    let total = 0; for (const g of geos) total += g.attributes.position.count;
    const salto = Math.max(1, Math.floor(total / muestras)); let k = 0;
    for (const g of geos) { const p = g.attributes.position, n = g.attributes.normal, l = g.attributes.aLuz, c = g.attributes.color; for (let i = 0; i < p.count; i++, k++) { if (k % salto) continue; const s = l.getX(i) + l.getY(i) + l.getZ(i) + l.getW(i); if (s < 0.25) continue; const a = 0.35 + 0.3 * ((c.getX(i) + c.getY(i) + c.getZ(i)) / 3); E.push([p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), Math.min(6, l.getX(i)) * a, Math.min(6, l.getY(i)) * a, Math.min(6, l.getZ(i)) * a, Math.min(6, l.getW(i)) * a]); } }
    const area = fuerza * 0.32;
    for (const g of faltan) {
      const p = g.attributes.position, n = g.attributes.normal, l = g.attributes.aLuz, s = g.attributes.aSomb, cache = new Map();
      for (let i = 0; i < p.count; i++) {
        if (i % tanda === tanda - 1) yield;
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i), ao = s.getX(i);
        const clave = ((x * 60) | 0) + ',' + ((y * 60) | 0) + ',' + ((z * 60) | 0) + ',' + ((nx * 4) | 0) + ',' + ((ny * 4) | 0) + ',' + ((nz * 4) | 0); let r = cache.get(clave);
        if (!r) {
          r = [0, 0, 0, 0];
          for (const e of E) {
            const lx = e[0] - x, ly = e[1] - y, lz = e[2] - z, d2 = lx * lx + ly * ly + lz * lz; if (d2 > alcance * alcance || d2 < 0.0025) continue;
            const c1 = nx * lx + ny * ly + nz * lz; if (c1 <= 0) continue; const c2 = -(e[3] * lx + e[4] * ly + e[5] * lz); if (c2 <= 0) continue;
            const f = area * c1 * c2 / (d2 * (Math.PI * d2 + area)) * smooth((alcance - Math.sqrt(d2)) / alcance * 2);
            r[0] += e[6] * f; r[1] += e[7] * f; r[2] += e[8] * f; r[3] += e[9] * f;
          }
          cache.set(clave, r);
        }
        l.setXYZW(i, l.getX(i) + r[0] * ao, l.getY(i) + r[1] * ao, l.getZ(i) + r[2] * ao, l.getW(i) + r[3] * ao);
      }
    }
  }
  // Une las piezas de cada lote en una sola geometría con todos los atributos. La madera son veinticinco mil vértices: al montar, por partes.
  unir(piezas) { return agotar(this.unirPorPartes(piezas)); }
  *unirPorPartes(piezas) {
    let nv = 0, ni = 0, van = 0; for (const { geo } of piezas) { nv += geo.attributes.position.count; ni += geo.index ? geo.index.count : geo.attributes.position.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = new Float32Array(nv * 3), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    const vai = piezas.some((p) => p.geo.attributes.aVaiven) ? new Float32Array(nv * 2) : null;
    let v = 0, k = 0;
    for (const { geo, col: c } of piezas) {
      const n = geo.attributes.position.count; pos.set(geo.attributes.position.array.subarray(0, n * 3), v * 3); nor.set(geo.attributes.normal.array.subarray(0, n * 3), v * 3); if (geo.attributes.uv) uv.set(geo.attributes.uv.array.subarray(0, n * 2), v * 2);
      if (vai && geo.attributes.aVaiven) vai.set(geo.attributes.aVaiven.array, v * 2);
      const propio = geo.attributes.color; for (let i = 0; i < n; i++) { const m = (v + i) * 3; if (propio) { col[m] = propio.getX(i) * c[0]; col[m + 1] = propio.getY(i) * c[1]; col[m + 2] = propio.getZ(i) * c[2]; } else { col[m] = c[0]; col[m + 1] = c[1]; col[m + 2] = c[2]; } }
      if (geo.index) { const a = geo.index.array; for (let i = 0; i < a.length; i++) idx[k++] = a[i] + v; } else for (let i = 0; i < n; i++) idx[k++] = i + v;
      v += n; geo.dispose(); if ((van += n) > 4000) { van = 0; yield; }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    if (vai) g.setAttribute('aVaiven', new THREE.BufferAttribute(vai, 2));
    return g;
  }
}

/* ------------------------------------------------------------------------------------------------
   Más texturas (tarima, listones, tapizados) y materiales de la sala
   ------------------------------------------------------------------------------------------------ */
function pintarTarima(col, alt) {
  const g = col.getContext('2d'), a = alt.getContext('2d'), w = col.width, h = col.height, R = rng(77), filas = 12, fh = h / filas;
  const vetas = [0, 1, 2].map((i) => { const c = lienzoLeido(w, Math.ceil(h / 4)); pintarMadera(c, { base: ['#5e4531', '#664b36', '#57402e'][i], oscuro: '#2b1b11', claro: '#8f6d4e', seed: 40 + i, vetas: 90 }); return c; });
  a.fillStyle = '#b0b0b0'; a.fillRect(0, 0, w, h);
  for (let f = 0; f < filas; f++) {
    const y = f * fh, corte = R() * w * 0.6; let x = corte - w; const cortes = [];
    while (x < w * 1.4) { cortes.push(x); x += w * (0.45 + R() * 0.3); }
    // la fila se repite cada w: se usan dos tablas por fila para que la textura encaje consigo misma
    const c1 = corte % w, c2 = (corte + w * (0.42 + R() * 0.16)) % w, juntas = [Math.min(c1, c2), Math.max(c1, c2)];
    const tablas = [[juntas[0], juntas[1]], [juntas[1], juntas[0] + w]];
    for (const [x0, x1] of tablas) {
      const v = vetas[Math.floor(R() * 3)], sx = R() * w * 0.3, sy = R() * (v.height - fh), t = R();
      for (const dx of [0, -w]) {
        const X0 = Math.max(0, x0 + dx), X1 = Math.min(w, x1 + dx); if (X1 <= X0) continue;
        g.drawImage(v, (sx + X0 - dx - x0) % (w * 0.5), sy, Math.min(X1 - X0, w * 0.5), fh, X0, y, X1 - X0, fh);
        g.fillStyle = t < 0.5 ? `rgba(16,8,4,${0.04 + t * 0.3})` : `rgba(255,215,170,${(t - 0.5) * 0.1})`; g.fillRect(X0, y, X1 - X0, fh);
        const l = 150 + t * 40; a.fillStyle = `rgb(${l},${l},${l})`; a.fillRect(X0, y, X1 - X0, fh);
      }
    }
    for (const j of juntas) { g.fillStyle = 'rgba(12,5,3,.85)'; g.fillRect(j - 1.2, y, 2.4, fh); a.fillStyle = '#202020'; a.fillRect(j - 1.5, y, 3, fh); }
    g.fillStyle = 'rgba(12,5,3,.8)'; g.fillRect(0, y - 1.1, w, 2.2); if (!f) g.fillRect(0, h - 1.1, w, 1.1);
    a.fillStyle = '#202020'; a.fillRect(0, y - 1.4, w, 2.8); if (!f) a.fillRect(0, h - 1.4, w, 1.4);
  }
  a.globalAlpha = 0.12; a.drawImage(col, 0, 0); a.globalAlpha = 1;
}
function pintarListones(col, alt) {
  const g = col.getContext('2d'), a = alt.getContext('2d'), w = col.width, h = col.height, R = rng(12), n = 8, lw = w / n;
  const v = lienzoLeido(h, w); pintarMadera(v, { base: '#4a2f26', oscuro: '#20110b', claro: '#7a5240', seed: 8, vetas: 160 });
  g.save(); g.translate(w, 0); g.rotate(Math.PI / 2); g.drawImage(v, 0, 0); g.restore();
  a.fillStyle = '#000'; a.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    const x = i * lw, t = R();
    g.fillStyle = t < 0.5 ? `rgba(10,4,2,${0.08 + t * 0.3})` : `rgba(255,200,160,${(t - 0.5) * 0.14})`; g.fillRect(x, 0, lw, h);
    const s = g.createLinearGradient(x, 0, x + lw, 0); s.addColorStop(0, 'rgba(6,2,4,.95)'); s.addColorStop(0.1, 'rgba(6,2,4,.7)'); s.addColorStop(0.17, 'rgba(255,220,190,.10)'); s.addColorStop(0.5, 'rgba(0,0,0,0)'); s.addColorStop(0.83, 'rgba(0,0,0,.12)'); s.addColorStop(0.9, 'rgba(6,2,4,.7)'); s.addColorStop(1, 'rgba(6,2,4,.95)');
    g.fillStyle = s; g.fillRect(x, 0, lw, h);
    const p = a.createLinearGradient(x, 0, x + lw, 0); p.addColorStop(0, '#000'); p.addColorStop(0.1, '#000'); p.addColorStop(0.2, '#d8d8d8'); p.addColorStop(0.5, '#fff'); p.addColorStop(0.8, '#d8d8d8'); p.addColorStop(0.9, '#000'); p.addColorStop(1, '#000');
    a.fillStyle = p; a.fillRect(x, 0, lw, h);
  }
}
function pintarEstuco(c) {
  // pintura mate con un poco de textura; gris claro para teñirla por vértice
  const g = c.getContext('2d'), w = c.width, h = c.height, R = rng(33);
  g.fillStyle = '#d9d6e2'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    const x = R() * w, y = R() * h, r = 12 + R() * 60, v = R() < 0.5;
    for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { if (x + dx + r < 0 || x + dx - r > w || y + dy + r < 0 || y + dy - r > h) continue; const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); gr.addColorStop(0, v ? 'rgba(255,255,255,.016)' : 'rgba(30,20,60,.018)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2); }
  }
  for (let i = 0; i < w * h / 14; i++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,.045)' : 'rgba(255,255,255,.06)'; g.fillRect(R() * w, R() * h, 1.4, 1.4); }
}
// Opalia en miniatura: bandas de gigante gaseoso que encajan consigo mismas al dar la vuelta
function pintarOpalia(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height, im = g.createImageData(w, h), d = im.data, tonos = ['#f3d9ee', '#c79be8', '#8f63c9', '#e9b7d8', '#6f55b8', '#dcb6f2', '#a779d6'].map((x) => { const n = hexNum(x); return [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return Math.pow(v < 0.04045 ? v * 0.0773993808 : Math.pow(v * 0.9478672986 + 0.0521327014, 2.4), 1 / 2.2) * 255; }); });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = (x / w) * TAU, v = y / h, o = 0.02 * Math.sin(a * 3 + v * 22) + 0.012 * Math.sin(a * 7 - v * 41) + 0.007 * Math.sin(a * 13 + v * 70), q = ((v + o) * 11 + 40) % tonos.length, i = Math.floor(q), f = smooth((q - i) * 1.6 - 0.3), A = tonos[i], B = tonos[(i + 1) % tonos.length];
    const m = Math.exp(-Math.pow((((x / w + 0.5) % 1) - 0.62) / 0.045, 2) - Math.pow((v - 0.63) / 0.05, 2)), k = (y * w + x) * 4;
    for (let j = 0; j < 3; j++) d[k + j] = lerp(lerp(A[j], B[j], clamp(f)), [255, 150, 190][j], m * 0.75); d[k + 3] = 255;
  }
  g.putImageData(im, 0, 0);
}
function alturasPixel(n, f) {
  const d = new Uint8Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d[y * n + x] = clamp(f(x / n, y / n)) * 255 + 0.5;
  return { width: n, height: n, alturas: d };
}
const capitone = (u, v) => { const a = Math.abs(Math.sin(Math.PI * (u * 2 + v))), b = Math.abs(Math.sin(Math.PI * (u * 2 - v))), h = Math.pow(a * b, 0.42), bt = Math.hypot(((u * 2 + 0.5) % 1) - 0.5, (((v + (Math.floor(u * 2 + 0.5) % 2) * 0) % 1) - 0.5)); return h * (bt < 0.02 ? 0.6 : 1); };
const urdimbre = (u, v) => { const n = 16, x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), fx = x - i - 0.5, fy = y - j - 0.5, sobre = (i + j) % 2 === 0; return sobre ? 0.55 + 0.45 * Math.cos(fx * 2.6) * (0.7 + 0.3 * Math.cos(fy * 3)) : 0.35 + 0.45 * Math.cos(fy * 2.6) * (0.7 + 0.3 * Math.cos(fx * 3)); };

/* ------------------------------------------------------------------------------------------------
   Las texturas se pintan en otro hilo mientras la página levanta la sala: hacerlo aquí eran de 0,3 a 0,6 s seguidos con la carga parada.
   Cada obra devuelve los píxeles de sus texturas (el color y, si lleva relieve, el mapa de normales). Una obra solo puede usar lo que
   está en PINCELES, porque viaja al otro hilo como texto. Si el navegador no deja abrirlo, se pintan aquí con el mismo código, de una en una.
   ------------------------------------------------------------------------------------------------ */
const encoge = (c, e) => { if (e >= 1) return c; const q = lienzoLeido(Math.round(c.width * e), Math.round(c.height * e)), g = q.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, q.width, q.height); return q; };
const OBRAS = {      // `e` es la escala: en calidad baja se pintan igual que en las demás y se encogen a la mitad (el relieve, con ellas)
  madera: (e) => { const c = lienzoLeido(512, 512); pintarMadera(c, { base: '#74543b', oscuro: '#38230f', claro: '#a67f5a', seed: 3, vetas: 210 }); const q = encoge(c, e); return [pixeles(q), normalDesdeAltura(q, 0.55 * e)]; },
  suelo: (e) => { const c = lienzoLeido(1024, 1024), a = lienzoLeido(1024, 1024); pintarTarima(c, a); return [pixeles(encoge(c, e)), normalDesdeAltura(encoge(a, e), 1.1 * e)]; },
  liston: (e) => { const c = lienzoLeido(512, 512), a = lienzoLeido(512, 512); pintarListones(c, a); return [pixeles(encoge(c, e)), normalDesdeAltura(encoge(a, e), 1.4 * e)]; },
  pared: (e) => { const c = lienzoLeido(512, 512); pintarEstuco(c); const q = encoge(c, e); return [pixeles(q), normalDesdeAltura(q, 0.9 * e)]; },
  capitone: (e) => [normalDesdeAltura(alturasPixel(256 * e, capitone), 7 * e)],
  tejido: () => [normalDesdeAltura(alturasPixel(128, urdimbre), 1.6)],
  hojas: (e) => { const c = lienzoLeido(256, 256); pintarMonstera(c); return [pixeles(encoge(c, e))]; },
  potus: (e) => { const c = lienzoLeido(128, 128); pintarCorazon(c); return [pixeles(encoge(c, e))]; },
  alfombra: (e) => { const c = lienzoLeido(1024, 1024); pintarAlfombra(c); return [pixeles(encoge(c, e))]; },
  corcho: (e) => { const c = lienzoLeido(512, 256); pintarCorcho(c); return [pixeles(encoge(c, e))]; },
  sabana: (e) => { const c = lienzoLeido(256, 256); pintarSabana(c); return [pixeles(encoge(c, e))]; },
  manta: (e) => { const c = lienzoLeido(512, 512), a = lienzoLeido(512, 512); pintarPunto(c, a); return [pixeles(encoge(c, e)), normalDesdeAltura(encoge(a, e), 2.2 * e)]; },
  opalia: (e) => { const c = lienzoLeido(512, 256); pintarOpalia(c); return [pixeles(encoge(c, e))]; },
};
const PINCELES = { TAU, clamp, lerp, smooth, rng, hexNum, rgba, pixeles, encoge, normalDesdeAltura, alturasPixel, capitone, urdimbre, pintarMadera, pintarTarima, pintarListones, pintarEstuco, pintarMonstera, pintarCorazon, pintarAlfombra, pintarCorcho, pintarSabana, pintarPunto, pintarOpalia };
const cuerpoObras = () => `const usados = [], lienzoLeido = (w, h) => { const c = new OffscreenCanvas(w, h); c.getContext('2d', { willReadFrequently: true }); usados.push(c); return c; };
${Object.entries(PINCELES).map(([n, f]) => `const ${n} = ${f};`).join('\n')}
const OBRAS = { ${Object.entries(OBRAS).map(([n, f]) => `${n}: ${f}`).join(',\n')} };
onmessage = ({ data: esc }) => { for (const n in OBRAS) { const r = OBRAS[n](esc); postMessage([n, r], r.map((q) => q.data.buffer)); for (const c of usados.splice(0)) c.width = c.height = 0; } };`;

/* Cerrar un hilo que ha usado lienzos para la página hasta que la tarjeta gráfica contesta. En Windows, con los sombreadores de la nave en cola, eran de uno
   a siete segundos, en mitad de la carga. Así que al acabar se queda abierto, sin nada dentro, y se cierra cuando nadie está mirando la página. Eso se
   le pregunta al navegador: mientras la nave carga dormida detrás de la web, `document.hidden` dice que sí (unificada/siesta.js), y hay alguien leyendo. */
const parados = new Set(), nadieMira = () => { const d = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden'); return d?.get ? d.get.call(document) : document.hidden; };
const cerrarParados = () => { if (!nadieMira()) return; for (const h of parados) h.terminate(); parados.clear(); document.removeEventListener('visibilitychange', cerrarParados); };
function aparcar(hilo) { if (!hilo) return; hilo.onmessage = hilo.onerror = null; parados.add(hilo); document.addEventListener('visibilitychange', cerrarParados); cerrarParados(); }

/** Encarga todas las obras. `entrega(f)` llama a f(nombre, texturas) con cada una, también con las que ya hubieran llegado. `listas` se cumple con false
    si el otro hilo no ha podido (o si se cancela con `seRinde`): las que falten las pinta aquí `aqui()`. */
function encargarObras(esc) {
  const faltan = new Set(Object.keys(OBRAS)), hechas = []; let hilo = null, reloj = 0, callado = 0, llega = null, fin;
  const listas = new Promise((r) => { fin = r; }), cierra = (bien) => { clearInterval(reloj); aparcar(hilo); hilo = null; fin(bien); }, seRinde = () => cierra(false);
  const recibe = (n, r) => { callado = 0; if (!faltan.delete(n)) return; if (llega) llega(n, r); else hechas.push([n, r]); if (!faltan.size) cierra(true); };
  // El código viaja dentro de la propia dirección (data:). La de un Blob hay que pedírsela al navegador, y la página espera parada a que conteste: en
  // Windows, con la tarjeta compilando sombreadores, hasta cinco segundos. Si la página no deja abrir hilos así, se prueba con el Blob
  const codigo = cuerpoObras(), abre = (blob) => {
    try {
      const url = blob ? URL.createObjectURL(new Blob([codigo], { type: 'text/javascript' })) : 'data:text/javascript;charset=utf-8,' + encodeURIComponent(codigo); hilo = new Worker(url); if (blob) URL.revokeObjectURL(url);
      hilo.onmessage = (e) => recibe(...e.data); hilo.onerror = (e) => { e.preventDefault?.(); if (blob || e.message) return seRinde(); hilo?.terminate(); abre(true); }; hilo.postMessage(esc);
    } catch { if (blob) seRinde(); else abre(true); }
  };
  abre(false);
  // Se da por perdido si pasa ocho segundos sin entregar ninguna. Van contados de uno en uno: el rato que la página pase parada no es culpa suya
  if (hilo) reloj = setInterval(() => { if (++callado > 8) seRinde(); }, 1000);
  return { esc, listas, seRinde, entrega(f) { llega = f; for (const h of hechas.splice(0)) f(...h); }, *aqui() { for (const n of [...faltan]) { recibe(n, OBRAS[n](esc)); yield; } } };
}
/* ------------------------------------------------------------------------------------------------
   Lo que la sala tiene que esperar: las texturas del otro hilo, la luz ya calculada y las letras. Levantarla son unas décimas; lo que tarda es
   esto. En la nave le toca montarse cuando la tarjeta ya está compilando sombreadores, y en Windows entonces no contesta nadie: abrir un hilo o
   recibir un fichero, que son milisegundos, tardaba de siete a nueve segundos en un equipo de cuatro núcleos, y la carga entera esperaba al
   camarote. Pedido antes que el primer sombreador, llega enseguida. Por eso se puede encargar antes de que exista la sala; al montarla se recoge.
   ------------------------------------------------------------------------------------------------ */
const escalaObras = (calidad) => (calidad === 'baja' ? 0.5 : 1), espera = (ms) => new Promise((r) => setTimeout(r, ms));
let adelantadas = null, recogidas = false, luzHecha = null;
/** Encarga ya texturas, luz y letras. Llamarla cuanto antes, con la calidad con la que se vaya a montar: si luego es otra, las texturas se
    encargan de nuevo. Sin calidad no se pide la luz, que solo se puede pedir una vez. Son unos 25 MB: si en tres minutos nadie ha montado la sala, se sueltan. */
export function adelantar({ calidad } = {}) {
  if (calidad) traerLuz(calidad); traerLetras().catch(() => {});
  const esc = escalaObras(calidad); if (recogidas || adelantadas?.esc === esc) return; adelantadas?.seRinde(); const a = adelantadas = encargarObras(esc);
  setTimeout(() => { if (adelantadas === a) { a.seRinde(); adelantadas = null; } }, 180e3);
}
/** La luz de la sala ya calculada, si la nave la trae (unificada/horno.js); si no, se calcula al montarla. Se pide una vez, y se cumple cuando está. */
export function traerLuz(calidad) { if (!luzHecha && globalThis.MALKEVNIA_HORNO?.traer) luzHecha = globalThis.MALKEVNIA_HORNO.traer('camarote', calidad); return luzHecha; }
let letraH = null;
function ponerLetraAMano() { if (letraH) return; letraH = new FontFace(LETRA_H, Uint8Array.from(atob(LETRA_A_MANO), (c) => c.charCodeAt(0)), { weight: '600 700' }); document.fonts.add(letraH); }
function quitarLetraAMano() { if (letraH) document.fonts.delete(letraH); letraH = null; }
// Se cumple cuando están todas. `document.fonts.check` no vale para saberlo: le pregunta también al sistema, y en Windows la página esperaba hasta un segundo
async function traerLetras() {
  if (!document.fonts) return; ponerLetraAMano();
  await Promise.allSettled(['700 40px Orbitron', '800 40px Orbitron', '600 40px "Exo 2"', '700 40px "Exo 2"', '800 40px "Exo 2"', '500 20px "JetBrains Mono"', '26px VT323'].map((f) => document.fonts.load(f)));
}
function recogerObras(esc) { const a = adelantadas; adelantadas = null; recogidas = true; if (a?.esc === esc) return a; a?.seRinde(); return encargarObras(esc); }

// Los brillos y los reflejos van dentro del sombreador. En media los reflejos cuentan menos luces; en baja no hay ni unos ni otros, y la madera y los
// metales reflejan la luz media de la sala: sin nada que reflejar, un metal sale negro
function conCalidad(m, calidad) {
  const d = m.defines, { brillos, refl } = m.userData; delete d.BRILLOS; delete d.REFLEJOS; delete d.AMBIENTE; if (calidad === 'baja') { d.AMBIENTE = 1; return; }
  if (brillos) d.BRILLOS = 1; if (refl) d.REFLEJOS = calidad === 'alta' ? N_REFLEJOS : 6;
}

function crearMateriales(U, { calidad }) {
  const esc = escalaObras(calidad), parche = parchear(U), texturas = [], M = {}, alta = calidad !== 'baja';
  const T = (c, o) => { const t = textura(c, { aniso: alta ? 8 : 2, ...o }); texturas.push(t); return t; };
  // texturas vacías que llena el otro hilo: `obra(nombre)` es la del color y `obra(nombre, 1)`, la del relieve
  const huecos = {}, obra = (n, i = 0, o = {}) => {
    const t = new THREE.DataTexture(null, 1, 1); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
    texturas.push(vestirTextura(t, { aniso: alta ? 8 : 2, ...o })); (huecos[n] ||= [])[i] = t; return t;
  };
  const std = (nombre, o = {}, { brillos = false, refl = 0, vaiven = false } = {}) => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, ...o });
    if (vaiven) m.defines.VAIVEN = 1; Object.assign(m.userData, { brillos, refl }); conCalidad(m, calidad); m.onBeforeCompile = (sh) => parche(sh, refl); m.customProgramCacheKey = () => 'camarote:luz2'; m.name = 'camarote:' + nombre; m.userData.luzHorneada = true; m.userData.ilumIgnorar = true; M[nombre] = m; return m;
  };
  const rep = [1, 1], N = (v) => new THREE.Vector2(v, v), relieve = { srgb: false, rep };
  std('madera', { map: obra('madera', 0, { rep }), normalMap: obra('madera', 1, relieve), normalScale: N(0.6), roughness: 0.5 }, { brillos: true, refl: 0.32 });
  std('suelo', { map: obra('suelo', 0, { rep, aniso: 16 }), normalMap: obra('suelo', 1, relieve), normalScale: N(0.7), roughness: 0.44 }, { brillos: true, refl: 0.3 });
  std('liston', { map: obra('liston', 0, { rep }), normalMap: obra('liston', 1, relieve), normalScale: N(0.8), roughness: 0.62 }, { brillos: true, refl: 0.14 });
  std('pared', { map: obra('pared', 0, { rep }), normalMap: obra('pared', 1, relieve), normalScale: N(0.5), roughness: 0.93 });
  std('capitone', { normalMap: obra('capitone', 0, relieve), normalScale: N(1), roughness: 0.78 }, { brillos: true });
  const nt = obra('tejido', 0, relieve);
  std('tejido', { normalMap: nt, normalScale: N(0.55), roughness: 0.96, side: THREE.DoubleSide });
  std('mate', { roughness: 0.75 });
  std('satin', { roughness: 0.34 }, { brillos: true, refl: 0.5 });
  std('metal', { roughness: 0.33, metalness: 0.92 }, { brillos: true, refl: 1 });
  std('hojas', { map: obra('hojas'), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.5 }, { brillos: true, vaiven: true });
  std('potus', { map: obra('potus'), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.55 }, { brillos: true, vaiven: true });
  std('tallos', { roughness: 0.7 }, { vaiven: true });
  std('alfombra', { map: obra('alfombra'), roughness: 1 });
  std('corcho', { map: obra('corcho'), roughness: 1 });
  std('sabana', { map: obra('sabana', 0, { rep }), normalMap: nt, normalScale: N(0.18), roughness: 0.95, side: THREE.DoubleSide });
  std('manta', { map: obra('manta', 0, { rep }), normalMap: obra('manta', 1, relieve), normalScale: N(0.9), roughness: 1, side: THREE.DoubleSide });
  // luces a la vista: un material por grupo para poder atenuarlo
  const neon = (nombre) => { const m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); m.name = 'camarote:' + nombre; M[nombre] = m; };
  { const t = obra('opalia'); t.wrapS = THREE.RepeatWrapping; std('opalia', { map: t, roughness: 0.42 }, { brillos: true, refl: 0.25 }); }
  ['neonTiras', 'neonCalida', 'neonFlexo', 'neonFijo'].forEach(neon);
  const obras = recogerObras(esc); obras.entrega((n, r) => huecos[n].forEach((t, i) => { t.image = r[i]; t.needsUpdate = true; globalThis.MALKEVNIA_FIJA?.(t); }));
  return {
    M, texturas, std, T, obras,
    dispose() { obras.seRinde(); for (const k in M) M[k].dispose(); texturas.forEach((t) => t.dispose()); },
  };
}

/* ------------------------------------------------------------------------------------------------
   La sala: revestimiento, alcoba con la litera, escritorio, aparador con la balda, butaca, armario…
   Todo lo que no se mueve va al taller. Las cotas salen de la planta, así que se adapta a otros tamaños.
   ------------------------------------------------------------------------------------------------ */
const NOGAL = 0xffffff, NOGAL_OSC = 0x9a8a86, NOGAL_CLARO = 0xffe6cf, LATON = 0xd9a866, ACERO = 0x8f86ad, GRAFITO = 0x2a2438, CIRUELA = 0x80587f, OCRE = 0xc98a3c, VIOLETA_PARED = 0x77589a;

// generador: cede el paso entre mueble y mueble
function* construirSala({ T, M, R, W, D, H, calidad, medio }) {
  const xL = -W / 2, xR = W / 2, zB = -D / 2, zF = D / 2, yT = H - 0.034, A = 1.36, zA = zB + 1.62, zP = zB + 0.26;
  const col = [], P = {};                        // colisiones y puntos de interés
  const colisiona = (x0, z0, x1, z1) => col.push([x0, z0, x1, z1]);
  const amplia = W >= 8 && D >= 6.6;
  T.limites = { x0: xL + 0.02, x1: xR - 0.02, y0: 0, y1: yT, z0: zB + 0.02, z1: zF - 0.02 };

  /* ---- revestimiento ---- */
  const LV = [1.056, 1.09, 1.15, 1.25, 1.4], techoV = [yT - 0.06, yT - 0.16, yT - 0.32, yT - 0.55];
  // muro a lo largo de un eje: `u` es el eje horizontal (0 = x, 2 = z), `f` la cota fija y `s` hacia dónde mira
  const muro = (u, f, s, a, b, { alto = yT, desde = 0, led = true } = {}) => {
    const U = rango(a, b, calidad === 'baja' ? 0.24 : 0.15), o = u === 0 ? 2 : 0, cj = (h0, h1, grueso, mat, op) => { const X = [0, 0], F = s > 0 ? [f - 0.02, f - 0.02 + grueso] : [f + 0.02 - grueso, f + 0.02]; X[0] = a; X[1] = b; return u === 0 ? T.caja(mat, X, [h0, h1], F, { ocl: false, ...op }) : T.caja(mat, F, [h0, h1], X, { ocl: false, ...op }); };
    if (desde <= 0) {
      cj(0, 0.09, 0.045, M.madera, { color: NOGAL_OSC, r: 0.006, paso: 0.5 });
      T.pon(M.liston, geoRejilla(U, rango(0.09, 1.02, 0.16), f + s * 0.012, u, 1, s), {}, { uv: (x, y) => [x / 0.4, y] });
      cj(1.02, 1.05, 0.062, M.madera, { r: 0.008, paso: 0.4 });
      if (led) { const e = s > 0 ? [f, f + 0.014] : [f - 0.014, f]; u === 0 ? T.caja(M.neonTiras, [a + 0.02, b - 0.02], [1.05, 1.074], e, { ocl: false, r: 0, paso: 9 }) : T.caja(M.neonTiras, e, [1.05, 1.074], [a + 0.02, b - 0.02], { ocl: false, r: 0, paso: 9 }); const q = f + s * 0.05; T.tira(G_TIRAS, u === 0 ? [a, 1.07, q] : [q, 1.07, a], u === 0 ? [b, 1.07, q] : [q, 1.07, b], 0.085, { alcance: 1.5 }); }
    }
    T.pon(M.pared, geoRejilla(U, rango(Math.max(desde, 1.05), alto, calidad === 'baja' ? 0.2 : 0.13, [...LV, ...techoV]), f, u, 1, s, { esc: 1.7 }), {}, { color: VIOLETA_PARED });
  };
  muro(0, zB + 0.02, 1, xL, -A); muro(0, zB + 0.02, 1, A, xR);
  muro(2, xL + 0.02, 1, zB, zF); muro(2, xR - 0.02, -1, zB, zF);
  const hueco = Math.min(1.56, W / 2 - 1);
  muro(0, zF - 0.02, -1, xL, -hueco); muro(0, zF - 0.02, -1, hueco, xR);
  for (const s of [-1, 1]) T.caja(M.madera, s < 0 ? [-hueco - 0.05, -hueco] : [hueco, hueco + 0.05], [0, yT], [zF - 0.075, zF], { color: NOGAL_OSC, ocl: false, paso: 0.3 });
  for (const [x, z] of [[xL, zB], [xR, zB], [xL, zF], [xR, zF]]) T.caja(M.madera, [x < 0 ? x : x - 0.06, x < 0 ? x + 0.06 : x], [0, yT], [z < 0 ? z : z - 0.06, z < 0 ? z + 0.06 : z], { color: NOGAL_OSC, ocl: false, paso: 0.3 });
  yield;
  // tarima y techo
  T.pon(M.suelo, geoRejilla(rango(xL, xR, 0.15, [-A - 0.05, A + 0.05]), rango(zB, zF, 0.15, [zA + 0.03, zA + 0.08]), 0.012, 0, 2, 1), {}, { uv: (x, z) => [z / 2.1, x / 2.1] });
  const cornisa = 0.46, yC = 2.62;
  { const g = geoRejilla(rango(xL, xR, 0.28, [xL + cornisa, xL + cornisa + 0.1, xL + cornisa + 0.24, xR - cornisa, xR - cornisa - 0.1, xR - cornisa - 0.24, xL + cornisa - 0.12, xR - cornisa + 0.12]), rango(zB, zF, 0.28), yT, 0, 2, -1, { esc: 1.7 }); g.userData.techo = 0.3; T.pon(M.pared, g, {}, { color: 0x7a68ad }); }
  // cornisa lateral con la tira escondida encima: ilumina el techo, no los ojos
  for (const s of [-1, 1]) {
    const e = s < 0 ? xL : xR, i = e - s * cornisa, X = s < 0 ? [e, i] : [i, e];
    T.caja(M.madera, X, [yC, yC + 0.07], [zB, zF], { color: NOGAL_OSC, paso: 0.3, r: 0.01 });
    T.caja(M.neonTiras, s < 0 ? [i - 0.05, i - 0.035] : [i + 0.035, i + 0.05], [yC + 0.07, yC + 0.094], [zB + 0.1, zF - 0.1], { ocl: false, r: 0, paso: 9 });
    T.tira(G_TIRAS, [i - s * -0.06, yC + 0.11, zB + 0.1], [i - s * -0.06, yC + 0.11, zF - 0.1], 0.5, { alcance: 2.9 });
  }
  yield;
  // dos vigas que prolongan la alcoba hasta la puerta
  for (const s of [-1, 1]) T.caja(M.madera, s < 0 ? [-A, -A + 0.13] : [A - 0.13, A], [yT - 0.17, yT], [zB + 1.2, zF], { color: NOGAL_OSC, paso: 0.3, r: 0.012 });

  yield;
  /* ---- alcoba ---- */
  const ojo = { x: 0, y: 1.37, z: zB + 0.05, r: 0.56 };
  {
    const y0 = 0.3, y1 = 2.16, x0 = -1.22, x1 = 1.22;
    const g = geoParam(72, 9, (u, v) => {
      const a = u * TAU, c = Math.cos(a), s = Math.sin(a), t = Math.min(Math.abs(c) > 1e-6 ? ((c > 0 ? x1 : x0) - ojo.x) / c : 1e9, Math.abs(s) > 1e-6 ? ((s > 0 ? y1 : y0) - ojo.y) / s : 1e9), k = Math.pow(v, 1.35), r = lerp(ojo.r, t, k);
      return [ojo.x + c * r, ojo.y + s * r, zP];
    }, { invertir: true });
    const p = g.attributes.position, uv = g.attributes.uv, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { uv.setXY(i, p.getX(i) / 0.62, p.getY(i) / 0.31); n.setXYZ(i, 0, 0, 1); }
    T.pon(M.capitone, g, {}, { color: 0x6a4d9e });
    // aro, tubo hasta el cristal y tornillos
    T.pon(M.metal, geoTorno([[0.715, -0.005], [0.705, 0.03], [0.67, 0.05], [0.6, 0.044], [0.568, 0.02], [0.558, -0.004]], 72), { x: ojo.x, y: ojo.y, z: zP, rx: Math.PI / 2 }, { color: 0x8f84b0 });
    T.pon(M.mate, geoTorno([[0.558, -0.004], [0.556, -0.03], [0.556, -0.1], [0.556, -0.16], [0.556, -0.215]], 72), { x: ojo.x, y: ojo.y, z: zP, rx: Math.PI / 2 }, { color: 0x3a3056 });
    T.pon(M.metal, new THREE.TorusGeometry(0.578, 0.011, 10, 80), { x: ojo.x, y: ojo.y, z: zP + 0.036 }, { color: LATON });
    for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TAU; T.pon(M.metal, new THREE.CylinderGeometry(0.0125, 0.0145, 0.014, 6), { x: ojo.x + Math.cos(a) * 0.65, y: ojo.y + Math.sin(a) * 0.65, z: zP + 0.053, rx: Math.PI / 2, orden: 'XYZ' }, { color: LATON }); }
    T.disco(G_OJO, [ojo.x, ojo.y, zP + 0.02], [0, 0, 1], 0.5, 1.15, { alcance: 5 });
  }
  yield;
  for (const s of [-1, 1]) {
    T.caja(M.madera, s < 0 ? [-1.29, -1.22] : [1.22, 1.29], [0, 2.3], [zB, zA - 0.1], { paso: 0.16, veta: 1 });
    T.caja(M.madera, s < 0 ? [-A, -1.2] : [1.2, A], [0, 2.34], [zA - 0.12, zA], { paso: 0.16, veta: 1, r: 0.012 });
    // cantoneras curvas del arco
    const sh = new THREE.Shape(), q = 0.24; sh.moveTo(0, 0); sh.lineTo(q, 0); sh.absarc(q, -q, q, Math.PI / 2, Math.PI, false); sh.lineTo(0, 0);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: false, curveSegments: 14 });
    if (s > 0) { g.scale(-1, 1, 1); const ix = g.attributes.position; const a = ix.array, nn = g.attributes.normal.array, uu = g.attributes.uv.array; for (let i = 0; i < ix.count; i += 3) { for (let k = 0; k < 3; k++) { let t = a[(i + 1) * 3 + k]; a[(i + 1) * 3 + k] = a[(i + 2) * 3 + k]; a[(i + 2) * 3 + k] = t; t = nn[(i + 1) * 3 + k]; nn[(i + 1) * 3 + k] = nn[(i + 2) * 3 + k]; nn[(i + 2) * 3 + k] = t; } for (let k = 0; k < 2; k++) { const t = uu[(i + 1) * 2 + k]; uu[(i + 1) * 2 + k] = uu[(i + 2) * 2 + k]; uu[(i + 2) * 2 + k] = t; } } g.computeVertexNormals(); }
    T.pon(M.madera, g, { x: s * 1.2, y: 2.161, z: zA - 0.11 });
  }
  yield;
  T.pon(M.capitone, geoRejilla(rango(zP, zA - 0.12, 0.12), rango(0.34, 1.12, 0.12), -1.212, 2, 1, 1, {}), {}, { color: 0x6a4d9e, uv: (z, y) => [z / 0.62, y / 0.31] });
  T.caja(M.madera, [-1.222, -1.2], [1.12, 1.15], [zP, zA - 0.12], { ocl: false, color: NOGAL_CLARO });
  T.caja(M.madera, [-1.29, 1.29], [2.16, 2.24], [zB, zA - 0.1], { paso: 0.16 });
  T.caja(M.madera, [-A, 1.36], [2.16, 2.34], [zA - 0.12, zA], { paso: 0.18, r: 0.012 });
  T.caja(M.madera, [-A, A], [2.24, 2.34], [zB, zA - 0.12], { paso: 0.3, color: NOGAL_OSC });
  // altillo con dos puertas
  T.caja(M.madera, [-A, A], [2.34, yT], [zB, zB + 1.18], { paso: 0.24, color: NOGAL_OSC });
  for (const s of [-1, 1]) { T.caja(M.madera, s < 0 ? [-A + 0.03, -0.006] : [0.006, A - 0.03], [2.365, yT - 0.03], [zB + 1.18, zB + 1.198], { paso: 0.2, r: 0.005, veta: 0 }); T.caja(M.metal, s < 0 ? [-0.2, -0.05] : [0.05, 0.2], [2.41, 2.42], [zB + 1.2, zB + 1.222], { color: LATON, ocl: false, r: 0.004, paso: 1 }); }
  yield;
  // tiras: bajo el dosel y bajo la cama
  T.caja(M.neonTiras, [-0.96, 0.96], [2.145, 2.16], [zA - 0.16, zA - 0.125], { ocl: false, r: 0, paso: 9 });
  T.tira(G_TIRAS, [-1.15, 2.13, zA - 0.17], [1.15, 2.13, zA - 0.17], 0.34, { alcance: 2.2, n: [0, -0.8, -0.6] });
  T.caja(M.neonTiras, [-1.18, 1.18], [0.076, 0.086], [zA - 0.105, zA - 0.095], { ocl: false, r: 0, paso: 9 });
  T.tira(G_TIRAS, [-1.16, 0.07, zA - 0.06], [1.16, 0.07, zA - 0.06], 0.3, { alcance: 1.5, n: [0, -0.55, 0.83] });
  // somier con cajones, larguero y repisa del cabecero
  T.caja(M.mate, [-1.2, 1.2], [0, 0.09], [zP, zA - 0.11], { color: 0x15101f, paso: 0.4 });
  T.caja(M.madera, [-1.22, 1.22], [0.09, 0.34], [zP, zA - 0.012], { color: NOGAL_OSC, paso: 0.2 });
  for (let i = 0; i < 3; i++) { const x = -1.21 + i * 0.8075; T.caja(M.madera, [x + 0.006, x + 0.8], [0.104, 0.328], [zA - 0.012, zA + 0.008], { paso: 0.13, r: 0.005, ocl: false, veta: 0 }); T.caja(M.metal, [x + 0.3, x + 0.505], [0.27, 0.281], [zA + 0.008, zA + 0.03], { color: LATON, r: 0.004, ocl: false, paso: 1 }); }
  T.caja(M.madera, [-1.22, 1.22], [0.34, 0.39], [zA - 0.05, zA - 0.002], { paso: 0.2, r: 0.01 });
  T.caja(M.madera, [-1.22, -0.975], [0.34, 0.68], [zP, zA - 0.05], { paso: 0.12, r: 0.008 });
  const cama = { x0: -0.965, x1: 1.17, z0: zP + 0.02, z1: zA - 0.052, y1: 0.565 };
  T.pon(M.sabana, geoCaja(cama.x1 - cama.x0, 0.225, cama.z1 - cama.z0, { r: 0.05, seg: 3, paso: 0.09, esc: 0.5 }), { x: (cama.x0 + cama.x1) / 2, y: 0.4525, z: (cama.z0 + cama.z1) / 2 }, { color: 0xe6dcf4 });
  T.ocluye((cama.x0 + cama.x1) / 2, 0.44, (cama.z0 + cama.z1) / 2, 1.06, 0.115, (cama.z1 - cama.z0) / 2 - 0.02);
  yield;
  // almohadas: superelipsoides con el hueco de la cabeza
  const almohada = (cx, cy, cz, rx, ry, rz, hueco2, mat, color, t = {}) => {
    const g = geoParam(36, 22, (u, v) => {
      const th = u * TAU, ph = (v - 0.5) * Math.PI, pw = (q, e) => Math.sign(q) * Math.pow(Math.abs(q), e), cp = pw(Math.cos(ph), 0.42), sp = pw(Math.sin(ph), 0.85);
      let x = pw(Math.cos(th), 0.5) * cp, z = pw(Math.sin(th), 0.5) * cp, y = sp;
      const borde = 1 - Math.pow(Math.max(Math.abs(x), Math.abs(z)), 3) * 0.55; y *= borde;
      const arruga = Math.sin(x * 9 + z * 4) * 0.02 + Math.sin(z * 13 - x * 5) * 0.015;
      if (y > 0) y -= hueco2 * Math.exp(-(x * x) / 0.25 - (z * z) / 0.2);
      return [x * rx, y * ry + arruga * ry * 1.6, z * rz];
    }, { uv: (u, v) => [u * 4, v * 3], invertir: true });
    T.pon(mat, g, { x: cx, y: cy, z: cz, ...t }, { color });
    if (!hueco2) for (const s of [-1, 1]) { const b = new THREE.SphereGeometry(0.0125, 14, 8); b.scale(1, 0.5, 1); b.translate(0, s * ry * 0.985, 0); T.pon(M.tejido, b, { x: cx, y: cy, z: cz, ...t }, { color: new THREE.Color(color).multiplyScalar(0.62) }); }
  };
  const almo = { cx: -0.73, cy: 0.635, cz: zB + 0.92, rx: 0.215, ry: 0.085, rz: 0.36 };
  almohada(almo.cx, almo.cy, almo.cz, almo.rx, almo.ry, almo.rz, 0.45, M.sabana, 0xf1eafa, { rz: 0.1, ry: 0.04 });
  almohada(-0.72, 0.745, zP + 0.16, 0.2, 0.075, 0.2, 0, M.tejido, OCRE, { rx: 1.2, ry: 0.35, rz: 0.1 });
  almohada(0.74, 0.755, zP + 0.15, 0.18, 0.07, 0.18, 0, M.tejido, 0x3f8f8b, { rx: 1.22, ry: -0.3, rz: -0.12 });
  T.ocluye(-0.73, 0.63, zB + 0.92, 0.17, 0.05, 0.3);
  yield;
  // cortinas recogidas a los lados
  for (const s of [-1, 1]) {
    const g = geoParam(56, 16, (u, v) => {
      const y = lerp(0.6, 2.13, v), nudo = Math.exp(-Math.pow((y - 1.18) / 0.3, 2)), ancho = lerp(0.24, 0.1, nudo) * (y > 1.18 ? 1 : 0.92), x = s * (1.198 - ancho * u), on = Math.sin(u * TAU * 6 + s) * lerp(0.032, 0.014, nudo);
      return [x, y, zA - 0.215 + on + Math.sin(u * TAU * 2.5) * 0.012];
    }, { uv: (u, v) => [u * 6, v * 10], invertir: s > 0 });
    T.pon(M.tejido, g, {}, { color: CIRUELA });
    T.pon(M.metal, new THREE.TorusGeometry(0.055, 0.007, 8, 26), { x: s * 1.148, y: 1.18, z: zA - 0.215, rx: Math.PI / 2, s: [1, 0.72, 1] }, { color: LATON });
      }
  T.pon(M.metal, geoTubo([[-1.2, 2.13, zA - 0.215], [0, 2.13, zA - 0.215], [1.2, 2.13, zA - 0.215]], 0.008, { seg: 6, lados: 8 }), {}, { color: LATON });
  yield;
  // aplique de lectura
  P.aplique = [-1.1, 1.36, zB + 0.62];
  T.pon(M.metal, new THREE.CylinderGeometry(0.045, 0.05, 0.02, 24), { x: -1.205, y: 1.42, z: zB + 0.62, rz: Math.PI / 2, orden: 'XYZ' }, { color: LATON });
  T.pon(M.metal, geoTubo([[-1.2, 1.42, zB + 0.62], [-1.13, 1.46, zB + 0.62], [-1.1, 1.43, zB + 0.62]], 0.007), {}, { color: LATON });
  T.pon(M.metal, geoTorno([[0.075, -0.05], [0.062, 0.0], [0.03, 0.035], [0.001, 0.042]], 26), { x: -1.1, y: 1.4, z: zB + 0.62 }, { color: LATON });
  T.pon(M.neonCalida, new THREE.SphereGeometry(0.034, 16, 10), { x: -1.1, y: 1.372, z: zB + 0.62 }, { color: new THREE.Color(2.6, 1.75, 0.95) });
  T.punto(G_CALIDA, [-1.08, 1.33, zB + 0.62], 0.8, { alcance: 4.2, r: 0.04, n: [0.35, -1, 0.1], cono: [0.3, -0.45] });
  // sobre la repisa: libro de cabecera y gafas
  T.en({ x: -1.1, y: 0.68, z: zB + 0.62, ry: 0.22 }, () => { T.caja(M.mate, [-0.07, 0.07], [0.003, 0.021], [-0.1, 0.1], { color: 0xe9dcc4, r: 0.002, paso: 1, ocl: false }); T.caja(M.mate, [-0.075, 0.075], [0, 0.003], [-0.104, 0.104], { color: 0x7a2f45, r: 0.001, paso: 1, ocl: false }); T.caja(M.mate, [-0.075, 0.075], [0.021, 0.025], [-0.104, 0.104], { color: 0x7a2f45, r: 0.001, paso: 1, ocl: false }); T.caja(M.mate, [0.02, 0.028], [0.01, 0.012], [0.09, 0.15], { color: 0xf0c04a, r: 0, paso: 1, ocl: false }); });
  for (const s of [-1, 1]) T.pon(M.metal, new THREE.TorusGeometry(0.021, 0.0022, 6, 22), { x: -1.1, y: 0.7085, z: zB + 0.62 + s * 0.028, rx: Math.PI / 2 }, { color: LATON });
  // guirnalda de bombillas en el frente del dosel
  { const n = 27, tramos = 3, pts = []; for (let i = 0; i <= n; i++) { const u = i / n, k = (u * tramos) % 1, c = 0.13 * (1 - Math.pow(2 * k - 1, 2)); pts.push([lerp(-1.3, 1.3, u), 2.315 - c, zA + 0.016]); }
    T.pon(M.mate, geoTubo(pts, 0.0022, { seg: 90, lados: 4 }), {}, { color: 0x1a1426 });
    pts.forEach(([x, y, z], i) => { T.pon(M.neonCalida, new THREE.SphereGeometry(0.0125, 8, 6), { x, y: y - 0.016, z }, { color: new THREE.Color(2.2, 1.4, 0.7).multiplyScalar(0.8 + 0.4 * ((i * 0.618) % 1)) }); });
    T.tira(G_CALIDA, [-1.28, 2.23, zA + 0.05], [1.28, 2.23, zA + 0.05], 0.17, { alcance: 3.6 }); }
  colisiona(-A, zB, A, zA + 0.03);

  yield;
  /* ---- escritorio ---- */
  const dAncho = Math.min(1.9, W / 2 - A - 0.32), dx1 = -A - 0.2, dx0 = dx1 - dAncho, xm = dx0 + (dAncho - 0.42) / 2 + 0.02, yM = 0.77;
  T.caja(M.madera, [dx0, dx1], [0.735, yM], [zB + 0.025, zB + 0.73], { paso: 0.09, r: 0.01, color: NOGAL_CLARO });
  T.caja(M.madera, [dx0 + 0.03, dx0 + 0.07], [0, 0.735], [zB + 0.05, zB + 0.68], { color: NOGAL_OSC, veta: 1 });
  T.caja(M.madera, [dx1 - 0.44, dx1 - 0.03], [0.05, 0.735], [zB + 0.05, zB + 0.66], { color: NOGAL_OSC });
  for (let i = 0; i < 3; i++) { const y = 0.07 + i * 0.222; T.caja(M.madera, [dx1 - 0.434, dx1 - 0.036], [y, y + 0.214], [zB + 0.66, zB + 0.678], { ocl: false, paso: 0.12, r: 0.005, veta: 0 }); T.caja(M.metal, [dx1 - 0.3, dx1 - 0.17], [y + 0.155, y + 0.165], [zB + 0.678, zB + 0.7], { ocl: false, color: LATON, r: 0.004, paso: 1 }); }
  T.caja(M.madera, [dx0 + 0.07, dx1 - 0.44], [0.4, 0.735], [zB + 0.045, zB + 0.065], { color: NOGAL_OSC });
  colisiona(dx0, zB, dx1, zB + 0.72);
  // monitor de tubo: cuerpo, marco y pie. La pantalla viva la pone el módulo
  const pant = { x: xm, y: 1.12, z: zB + 0.432, w: 0.62, h: 0.3875 };
  T.caja(M.satin, [xm - 0.375, xm + 0.375], [0.86, 1.375], [zB + 0.2, zB + 0.41], { r: 0.035, seg: 4, color: 0x3a3352, paso: 0.2 });
  T.pon(M.satin, geoCaja(0.56, 0.4, 0.13, { r: 0.05, seg: 3 }), { x: xm, y: 1.12, z: zB + 0.15 }, { color: 0x2e2843 });
  T.caja(M.satin, [xm - 0.36, xm + 0.36], [pant.y + 0.2, pant.y + 0.24], [zB + 0.405, zB + 0.445], { r: 0.012, seg: 2, color: 0x4a4268, ocl: false }); T.caja(M.satin, [xm - 0.36, xm + 0.36], [pant.y - 0.25, pant.y - 0.2], [zB + 0.405, zB + 0.445], { r: 0.012, seg: 2, color: 0x4a4268, ocl: false });
  for (const s of [-1, 1]) T.caja(M.satin, s < 0 ? [xm - 0.36, xm - 0.314] : [xm + 0.314, xm + 0.36], [pant.y - 0.22, pant.y + 0.22], [zB + 0.405, zB + 0.445], { r: 0.012, seg: 2, color: 0x4a4268, ocl: false });
  T.pon(M.neonFijo, new THREE.SphereGeometry(0.005, 8, 6), { x: xm + 0.3, y: pant.y - 0.225, z: zB + 0.446 }, { color: new THREE.Color(0.5, 2.0, 1.1) });
  for (let i = 0; i < 2; i++) T.pon(M.satin, new THREE.CylinderGeometry(0.0095, 0.011, 0.012, 16), { x: xm + 0.22 + i * 0.035, y: pant.y - 0.225, z: zB + 0.448, rx: Math.PI / 2, orden: 'XYZ' }, { color: 0x1d182b });
  T.caja(M.satin, [xm - 0.13, xm + 0.13], [yM, yM + 0.022], [zB + 0.2, zB + 0.42], { r: 0.01, seg: 2, color: 0x2e2843 }); T.caja(M.satin, [xm - 0.06, xm + 0.06], [yM + 0.02, 0.88], [zB + 0.24, zB + 0.34], { color: 0x2e2843 });
  T.tira(G_TIRAS, [xm - 0.28, 1.1, zB + 0.5], [xm + 0.28, 1.1, zB + 0.5], 0.045, { alcance: 1.6 });
  yield;
  // teclado
  T.en({ x: xm, y: yM, z: zB + 0.585, rx: 0.05 }, () => {
    T.caja(M.satin, [-0.215, 0.215], [0, 0.017], [-0.07, 0.07], { r: 0.007, seg: 2, color: 0x2b2540, paso: 0.4 });
    for (let f = 0; f < 5; f++) { const n = f === 4 ? 7 : 13, w = f === 4 ? [0.03, 0.03, 0.03, 0.19, 0.03, 0.03, 0.03] : null; let x = -0.205; for (let i = 0; i < n; i++) { const kw = w ? w[i] : 0.0285; T.pon(M.satin, geoCaja(kw - 0.003, 0.009, 0.021, { r: 0.002, paso: 1 }), { x: x + kw / 2, y: 0.021, z: -0.052 + f * 0.0255 }, { color: (f === 0 && i === 0) ? 0xc96a8a : (i === 12 || f === 4 && i !== 3) ? 0x5d5288 : 0xa79dcf }); x += kw + (w ? 0.0035 : 0.0031); } }
  });
  // flexo articulado
  P.flexo = [dx0 + 0.27, 1.27, zB + 0.46];
  {
    const b = [dx0 + 0.15, yM, zB + 0.16], c = [dx0 + 0.09, 1.13, zB + 0.17], t = [dx0 + 0.23, 1.33, zB + 0.42];
    T.pon(M.metal, geoTorno([[0.001, 0.028], [0.03, 0.027], [0.078, 0.016], [0.082, 0.006], [0.08, 0]].reverse(), 30), { x: b[0], y: b[1], z: b[2] }, { color: LATON });
    for (const [p, q] of [[b, c], [c, t]]) for (const o of [-0.011, 0.011]) T.pon(M.metal, geoTubo([[p[0], p[1] + 0.02, p[2] + o], [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + 0.01, (p[2] + q[2]) / 2 + o], [q[0], q[1], q[2] + o]], 0.0048, { seg: 5, lados: 6 }), {}, { color: LATON });
    T.pon(M.metal, new THREE.CylinderGeometry(0.014, 0.014, 0.04, 14), { x: c[0], y: c[1], z: c[2], rx: Math.PI / 2 }, { color: ACERO });
    T.pon(M.satin, geoTorno([[0.09, -0.075], [0.066, -0.01], [0.034, 0.04], [0.02, 0.05], [0.001, 0.052]], 30), { x: t[0] + 0.03, y: t[1] - 0.02, z: t[2] + 0.03, rz: 0.2, rx: 0.12 }, { color: 0x8a3f63 });
    T.pon(M.neonFlexo, new THREE.SphereGeometry(0.03, 14, 10), { x: t[0] + 0.038, y: t[1] - 0.06, z: t[2] + 0.034 }, { color: new THREE.Color(3.2, 2.5, 1.7) });
    T.punto(G_FLEXO, [t[0] + 0.045, t[1] - 0.08, t[2] + 0.04], 0.34, { r: 0.03, n: [0.3, -1, 0.14], cono: [0.5, -0.55], alcance: 3.4, muestras: 4 });
    T.punto(G_FLEXO, [t[0] + 0.045, t[1] - 0.08, t[2] + 0.04], 0.3, { r: 0.03, n: [0.3, -1, 0.14], cono: [0.72, 0.3], alcance: 2.6 });
    T.mancha(b[0], yM + 0.001, b[2], 0.13, 0.13, 0.55);
  }
  yield;
  // cuaderno, boli y bandeja del dado
  T.en({ x: dx0 + 0.36, y: yM, z: zB + 0.56, ry: 0.24 }, () => { T.caja(M.mate, [-0.075, 0.075], [0, 0.012], [-0.105, 0.105], { r: 0.003, color: 0x2f2a55, paso: 1 }); T.caja(M.mate, [-0.071, 0.071], [0.012, 0.0145], [-0.1, 0.1], { r: 0.001, color: 0xefe7d6, paso: 1, ocl: false }); T.pon(M.metal, new THREE.CylinderGeometry(0.0038, 0.0038, 0.135, 10), { x: 0.02, y: 0.019, z: 0, rx: Math.PI / 2, rz: 0.5, orden: 'YXZ' }, { color: LATON }); });
  P.dado = [dx1 - 0.23, yM + 0.006, zB + 0.27];
  T.pon(M.tejido, geoTorno([[0.001, 0.005], [0.1, 0.005], [0.108, 0.008], [0.118, 0.03], [0.124, 0.03], [0.122, 0.004], [0.12, 0]].reverse(), 6), { x: P.dado[0], y: yM, z: P.dado[2], ry: 0.3 }, { color: 0x5a2b3a });
  P.taza = [dx1 - 0.36, yM, zB + 0.55];
  T.pon(M.mate, new THREE.CylinderGeometry(0.052, 0.052, 0.004, 28), { x: P.taza[0], y: yM + 0.002, z: P.taza[2] }, { color: 0x8c6a4a });
  // silla giratoria
  const silla = { x: xm + 0.03, z: zB + 1.12 };
  T.en({ x: silla.x, z: silla.z, ry: 0.32 }, () => {
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; T.pon(M.metal, geoCaja(0.27, 0.022, 0.034, { r: 0.008, paso: 1 }), { x: Math.cos(a) * 0.14, y: 0.075, z: -Math.sin(a) * 0.14, ry: a }, { color: 0x5b5380 }); T.pon(M.mate, new THREE.SphereGeometry(0.03, 12, 8), { x: Math.cos(a) * 0.27, y: 0.03, z: -Math.sin(a) * 0.27 }, { color: 0x17121f }); }
    T.pon(M.metal, new THREE.CylinderGeometry(0.022, 0.028, 0.34, 14), { y: 0.26 }, { color: ACERO });
    T.pon(M.tejido, geoCaja(0.48, 0.085, 0.46, { r: 0.04, seg: 3, paso: 0.12, esc: 0.12 }), { y: 0.475 }, { color: CIRUELA }); T.ocluye(0, 0.47, 0, 0.22, 0.035, 0.21);
    T.pon(M.tejido, geoCaja(0.44, 0.46, 0.075, { r: 0.036, seg: 3, paso: 0.12, esc: 0.12 }), { y: 0.83, z: 0.235, rx: 0.13 }, { color: CIRUELA }); T.ocluye(0, 0.83, 0.235, 0.2, 0.21, 0.03);
    T.pon(M.metal, geoTubo([[0, 0.43, 0.1], [0, 0.45, 0.27], [0, 0.75, 0.285]], 0.013, { seg: 10 }), {}, { color: ACERO });
  });
  yield;
  colisiona(silla.x - 0.24, silla.z - 0.24, silla.x + 0.24, silla.z + 0.27);
  // corcho con marco
  const corcho = { x: xm, y: 1.79, z: zB + 0.03, w: Math.min(1.3, dAncho - 0.3), h: 0.62 };
  T.pon(M.corcho, geoRejilla(rango(corcho.x - corcho.w / 2, corcho.x + corcho.w / 2, 0.13), rango(corcho.y - corcho.h / 2, corcho.y + corcho.h / 2, 0.12), corcho.z + 0.012, 0, 1, 1, {}), {}, { uv: (x, y) => [(x - corcho.x) / 1.32 + 0.5, (y - corcho.y) / 0.66 + 0.5] });
  const marco = (cx, cy, z, w, h, g = 0.028, prof = 0.03, mat = M.madera, color = NOGAL_CLARO) => { T.caja(mat, [cx - w / 2 - g, cx + w / 2 + g], [cy + h / 2, cy + h / 2 + g], [z, z + prof], { color, ocl: false, r: 0.005, paso: 0.3 }); T.caja(mat, [cx - w / 2 - g, cx + w / 2 + g], [cy - h / 2 - g, cy - h / 2], [z, z + prof], { color, ocl: false, r: 0.005, paso: 0.3 }); for (const s of [-1, 1]) T.caja(mat, s < 0 ? [cx - w / 2 - g, cx - w / 2] : [cx + w / 2, cx + w / 2 + g], [cy - h / 2, cy + h / 2], [z, z + prof], { color, ocl: false, r: 0.005, paso: 0.3, veta: 1 }); };
  marco(corcho.x, corcho.y, corcho.z - 0.01, corcho.w, corcho.h, 0.024);

  yield;
  /* ---- segundo ojo de buey, pequeño, sobre la planta ---- */
  const ojo2 = calidad === 'baja' || !amplia ? null : { x: xL + 0.52, y: 1.98, z: zB + 0.034, r: 0.24 };
  if (ojo2) {
    T.pon(M.metal, geoTorno([[0.325, -0.01], [0.32, 0.04], [0.298, 0.062], [0.262, 0.058], [0.244, 0.035], [0.24, 0.006]], 48), { x: ojo2.x, y: ojo2.y, z: zB + 0.022, rx: Math.PI / 2 }, { color: 0xa79bc6 });
    T.pon(M.metal, new THREE.TorusGeometry(0.25, 0.006, 8, 50), { x: ojo2.x, y: ojo2.y, z: zB + 0.076 }, { color: LATON });
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; T.pon(M.metal, new THREE.CylinderGeometry(0.0075, 0.009, 0.01, 6), { x: ojo2.x + Math.cos(a) * 0.285, y: ojo2.y + Math.sin(a) * 0.285, z: zB + 0.084, rx: Math.PI / 2, orden: 'XYZ' }, { color: LATON }); }
    T.disco(G_OJO, [ojo2.x, ojo2.y, zB + 0.09], [0, 0, 1], 0.2, 0.3, { alcance: 2.6, muestras: 4 });
  }

  yield;
  /* ---- aparador, balda y tesoros ---- */
  const aAncho = Math.min(1.75, W / 2 - A - 0.36), ax0 = A + 0.2, ax1 = ax0 + aAncho, yA = 0.745;
  for (const x of [ax0 + 0.06, ax1 - 0.06]) for (const z of [zB + 0.09, zB + 0.42]) T.pon(M.metal, new THREE.CylinderGeometry(0.013, 0.009, 0.11, 10), { x, y: 0.055, z }, { color: LATON });
  T.caja(M.madera, [ax0, ax1], [0.11, 0.72], [zB + 0.03, zB + 0.46], { color: NOGAL_OSC, paso: 0.16 });
  T.caja(M.madera, [ax0 - 0.015, ax1 + 0.015], [0.72, yA], [zB + 0.025, zB + 0.485], { paso: 0.1, r: 0.008, color: NOGAL_CLARO });
  for (let i = 0; i < 3; i++) { const w = aAncho / 3, x = ax0 + i * w; T.caja(M.madera, [x + 0.005, x + w - 0.005], [0.118, 0.712], [zB + 0.46, zB + 0.478], { ocl: false, paso: 0.14, r: 0.005, veta: 1 }); T.pon(M.metal, new THREE.SphereGeometry(0.011, 12, 8), { x: x + (i === 2 ? 0.06 : w - 0.06), y: 0.45, z: zB + 0.488 }, { color: LATON }); }
  colisiona(ax0, zB, ax1, zB + 0.48);
  const b1 = 1.24, b2 = 1.63, bz = [zB + 0.025, zB + 0.295];
  for (const [y, c] of [[b1, NOGAL_CLARO], [b2, NOGAL_CLARO]]) T.caja(M.madera, [ax0, ax1], [y - 0.026, y], bz, { paso: 0.12, color: c, r: 0.005 });
  for (const x of [ax0, ax1 - 0.024]) T.caja(M.madera, [x, x + 0.024], [b1, b2 - 0.026], bz, { paso: 0.12, color: NOGAL_CLARO, veta: 1 });
  T.pon(M.pared, geoRejilla(rango(ax0, ax1, 0.11), rango(b1, b2 - 0.026, 0.09), zB + 0.029, 0, 1, 1, { esc: 1.7 }), {}, { color: 0x3a2a5e });
  T.caja(M.madera, [ax0, ax1], [b2 - 0.052, b2 - 0.004], [zB + 0.295, zB + 0.307], { paso: 0.12, color: NOGAL_CLARO, r: 0.003, ocl: false });
  T.caja(M.neonCalida, [ax0 + 0.05, ax1 - 0.05], [b2 - 0.04, b2 - 0.026], [zB + 0.274, zB + 0.292], { ocl: false, r: 0, paso: 9, color: new THREE.Color(1.7, 1.15, 0.66) });
  T.tira(G_CALIDA, [ax0 + 0.05, b2 - 0.05, zB + 0.284], [ax1 - 0.05, b2 - 0.05, zB + 0.284], 0.21, { alcance: 1.7, n: [0, -0.88, -0.47] });
  T.caja(M.neonCalida, [ax0 + 0.05, ax1 - 0.05], [b1 - 0.04, b1 - 0.026], [zB + 0.25, zB + 0.274], { ocl: false, r: 0, paso: 9, color: new THREE.Color(1.5, 1.0, 0.56) });
  T.caja(M.madera, [ax0, ax1], [b1 - 0.052, b1 - 0.004], [zB + 0.295, zB + 0.307], { paso: 0.12, color: NOGAL_CLARO, r: 0.003, ocl: false });
  T.tira(G_CALIDA, [ax0 + 0.05, b1 - 0.05, zB + 0.25], [ax1 - 0.05, b1 - 0.05, zB + 0.25], 0.17, { alcance: 1.7, n: [0, -0.92, -0.3] });
  yield;
  // hervidor esmaltado y bote de café
  {
    const x = ax0 + 0.26, z = zB + 0.25;
    T.pon(M.satin, geoTorno([[0.001, 0], [0.085, 0], [0.098, 0.012], [0.102, 0.05], [0.09, 0.115], [0.062, 0.155], [0.045, 0.165], [0.043, 0.172], [0.001, 0.176]], 36), { x, y: yA, z }, { color: 0x7fb7ad });
    T.pon(M.metal, new THREE.SphereGeometry(0.011, 12, 8), { x, y: yA + 0.186, z }, { color: LATON });
    T.pon(M.satin, geoTubo([[x + 0.085, yA + 0.05, z], [x + 0.13, yA + 0.075, z], [x + 0.145, yA + 0.12, z], [x + 0.17, yA + 0.14, z]], 0.011, { seg: 14 }), {}, { color: 0x7fb7ad });
    T.pon(M.madera, geoTubo([[x - 0.078, yA + 0.13, z], [x - 0.06, yA + 0.215, z], [x, yA + 0.25, z], [x + 0.06, yA + 0.215, z], [x + 0.078, yA + 0.13, z]], 0.0085, { seg: 22 }), {}, { color: NOGAL_CLARO });
    T.mancha(x, yA + 0.001, z, 0.15, 0.15, 0.6); T.ocluye(x, yA + 0.08, z, 0.07, 0.07, 0.07);
    P.hervidor = [x + 0.17, yA + 0.14, z];
    T.pon(M.satin, geoTorno([[0.001, 0], [0.042, 0], [0.045, 0.006], [0.045, 0.1], [0.04, 0.106], [0.001, 0.106]], 28), { x: x + 0.27, y: yA, z: z + 0.02 }, { color: 0x9a5b77 });
    T.pon(M.madera, new THREE.CylinderGeometry(0.041, 0.041, 0.016, 28), { x: x + 0.27, y: yA + 0.113, z: z + 0.02 }, { color: NOGAL_CLARO }); T.mancha(x + 0.27, yA + 0.001, z + 0.02, 0.075, 0.075, 0.6);
  }
  // geoda de amatista: racimo de cristales
  {
    const x = ax0 + aAncho * 0.52, z = zB + 0.23, Q = rng(5);
    T.pon(M.mate, new THREE.DodecahedronGeometry(0.06, 0), { x, y: yA + 0.018, z, s: [1.35, 0.42, 1] }, { color: 0x4b4458 });
    for (let i = 0; i < 15; i++) { const a = Q() * TAU, r = Math.sqrt(Q()) * 0.05, h = lerp(0.115, 0.04, r / 0.05) * (0.75 + Q() * 0.5), g = new THREE.ConeGeometry(0.0085 + Q() * 0.006, h, 6).toNonIndexed(); g.computeVertexNormals(); T.pon(M.satin, g, { x: x + Math.cos(a) * r * 1.25, y: yA + 0.03 + h * 0.42, z: z + Math.sin(a) * r, rx: Math.sin(a) * r * 9, rz: -Math.cos(a) * r * 9 }, { color: i % 3 ? 0xa56bff : 0xd7b0ff }); }
    T.mancha(x, yA + 0.001, z, 0.12, 0.1, 0.55);
  }
  yield;
  // maqueta de La Malkevnia sobre su peana
  P.maqueta = [ax1 - 0.36, yA + 0.17, zB + 0.25];
  T.en({ x: P.maqueta[0], y: yA, z: P.maqueta[2], ry: 0.35 }, () => {
    T.pon(M.madera, new THREE.CylinderGeometry(0.075, 0.085, 0.02, 32), { y: 0.01 }, { color: NOGAL_OSC }); T.pon(M.metal, new THREE.CylinderGeometry(0.003, 0.003, 0.13, 8), { y: 0.085 }, { color: LATON });
    T.en({ y: 0.17, rz: 0.08 }, () => {
      const casco = geoTorno([[0.001, -0.17], [0.012, -0.165], [0.026, -0.14], [0.033, -0.08], [0.036, 0], [0.034, 0.06], [0.024, 0.115], [0.011, 0.15], [0.001, 0.16]], 24); T.pon(M.satin, casco, { rz: -Math.PI / 2, s: [0.72, 1, 1.35] }, { color: 0x8d83ab });
      T.pon(M.satin, geoCaja(0.15, 0.012, 0.17, { r: 0.005, paso: 1 }), { x: -0.05, y: -0.004 }, { color: 0x6b5aa5 }); T.pon(M.satin, geoCaja(0.07, 0.03, 0.045, { r: 0.012, seg: 2, paso: 1 }), { x: 0.035, y: 0.026 }, { color: 0x4a3f78 });
      for (const s of [-1, 1]) { T.pon(M.satin, geoTorno([[0.001, -0.075], [0.011, -0.07], [0.016, -0.03], [0.0155, 0.05], [0.012, 0.07], [0.001, 0.07]], 18), { x: -0.08, y: -0.004, z: s * 0.09, rz: -Math.PI / 2 }, { color: 0x74699a }); T.pon(M.neonFijo, new THREE.CylinderGeometry(0.0095, 0.0095, 0.003, 16), { x: -0.157, y: -0.004, z: s * 0.09, rz: Math.PI / 2, orden: 'XYZ' }, { color: new THREE.Color(0.8, 0.45, 2.2) }); }
      for (let i = 0; i < 7; i++) for (const s of [-1, 1]) T.pon(M.neonFijo, new THREE.SphereGeometry(0.0019, 6, 4), { x: -0.06 + i * 0.022, y: 0.004, z: s * 0.0475 }, { color: new THREE.Color(1.9, 1.5, 1.0) });
    });
    T.mancha(0, 0.001, 0, 0.13, 0.13, 0.6);
  });
  yield;

  // Opalia en miniatura (la superficie gira sola), una foto enmarcada, el cubilete y sus dados
  P.opalia = [ax0 + aAncho * 0.385, b1 + 0.142, zB + 0.158];
  if (aAncho > 1.5) {
    const [x, y, z] = P.opalia, eje = 0.38;
    T.pon(M.madera, geoTorno([[0.001, 0], [0.052, 0], [0.054, 0.006], [0.05, 0.016], [0.03, 0.02], [0.001, 0.021]], 32), { x, y: b1, z }, { color: NOGAL_OSC });
    T.pon(M.metal, geoTubo([[x, b1 + 0.02, z], [x + 0.004, b1 + 0.045, z], [x + 0.026, y - 0.062, z]], 0.0028, { seg: 8, lados: 6 }), {}, { color: LATON });
    T.pon(M.opalia, new THREE.SphereGeometry(0.066, 40, 26), { x, y, z, rz: eje }, { color: 0xffffff });
    for (const s of [1, -1]) T.pon(M.satin, geoParam(56, 3, (u, v) => { const r = lerp(0.086, 0.118, v); return [Math.cos(u * TAU) * r, s * 0.0008, Math.sin(u * TAU) * r]; }, { invertir: s < 0 }), { x, y, z, rz: eje }, { color: 0xc9a8cf });
    T.pon(M.satin, new THREE.TorusGeometry(0.103, 0.0022, 6, 60), { x, y, z, rz: eje, rx: Math.PI / 2, orden: 'ZYX' }, { color: 0x6d5488 });
    T.ocluye(x, y, z, 0.045, 0.045, 0.045); T.mancha(x, b1 + 0.0008, z, 0.075, 0.075, 0.6);
    P.foto = { x: ax0 + aAncho * 0.725, y: b1 + 0.088, z: zB + 0.13, w: 0.17, h: 0.128, rx: -0.16, ry: -0.2 };
    T.en({ x: P.foto.x, y: P.foto.y, z: P.foto.z, rx: P.foto.rx, ry: P.foto.ry }, () => {
      const { w, h } = P.foto, g = 0.013; for (const [X, Y] of [[[-w / 2 - g, w / 2 + g], [h / 2, h / 2 + g]], [[-w / 2 - g, w / 2 + g], [-h / 2 - g, -h / 2]], [[-w / 2 - g, -w / 2], [-h / 2, h / 2]], [[w / 2, w / 2 + g], [-h / 2, h / 2]]]) T.caja(M.metal, X, Y, [-0.006, 0.01], { color: LATON, r: 0.003, paso: 1, ocl: false });
      T.caja(M.mate, [-w / 2 - 0.004, w / 2 + 0.004], [-h / 2 - 0.004, h / 2 + 0.004], [-0.009, -0.001], { color: 0x241a33, r: 0.001, paso: 1 }); T.caja(M.mate, [-0.02, 0.02], [-h / 2 - 0.01, h * 0.2], [-0.05, -0.046], { color: 0x241a33, r: 0.001, paso: 1, ocl: false });
    });
    T.mancha(P.foto.x, b1 + 0.0008, P.foto.z, 0.13, 0.05, 0.5);
    const cx = ax0 + aAncho * 0.875, cz = zB + 0.15;
    T.pon(M.tejido, geoTorno([[0.001, 0.006], [0.031, 0.006], [0.036, 0.085], [0.04, 0.089], [0.0425, 0.086], [0.037, 0.0], [0.001, 0]].reverse(), 28), { x: cx, y: b1, z: cz }, { color: 0x7a3f33 });
    for (const y of [0.012, 0.076]) T.pon(M.metal, new THREE.TorusGeometry(0.0385 + y * 0.045, 0.0014, 6, 34), { x: cx, y: b1 + y, z: cz, rx: Math.PI / 2 }, { color: LATON });
    T.ocluye(cx, b1 + 0.045, cz, 0.026, 0.042, 0.026); T.mancha(cx, b1 + 0.0008, cz, 0.066, 0.066, 0.6);
    const pieza = (g, X, Y, Z, col, t = {}) => { g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); T.pon(M.satin, g, { x: X, y: b1 + Y, z: Z, ...t }, { color: col }); T.mancha(X, b1 + 0.0009, Z, 0.02, 0.02, 0.5); };
    pieza(new THREE.OctahedronGeometry(0.0145), cx - 0.068, 0.0086, cz + 0.055, 0xe0a24a, { rx: 0.955, ry: 0.5 }); pieza(new THREE.DodecahedronGeometry(0.0125), cx - 0.035, 0.0099, cz + 0.082, 0x49b59f, { rx: 0.55, ry: 0.9 }); pieza(new THREE.BoxGeometry(0.0165, 0.0165, 0.0165), cx + 0.012, 0.0083, cz + 0.088, 0xd05c86, { ry: 0.6 }); pieza(new THREE.TetrahedronGeometry(0.0135), cx + 0.052, 0.0046, cz + 0.066, 0x8d6be0, { rx: -0.615, rz: 0.785, orden: 'XZY' });
  }
  yield;
  {
    const x = ax0 + aAncho * 0.6, y = 2.17, z = zB + 0.055, r = 0.165, q = 0.128, dx = 0.078, xi = (r * r - q * q + dx * dx) / (2 * dx), yi = Math.sqrt(r * r - xi * xi), a = Math.atan2(yi, xi), b = Math.atan2(yi, xi - dx), pts = [], tilt = -0.42;
    for (let i = 0; i <= 40; i++) { const t = lerp(a, TAU - a, i / 40); pts.push([Math.cos(t) * r, Math.sin(t) * r]); } for (let i = 1; i < 30; i++) { const t = lerp(TAU - b, b, i / 30); pts.push([dx + Math.cos(t) * q, Math.sin(t) * q]); }
    const P3 = pts.map(([u, v]) => [x + u * Math.cos(tilt) - v * Math.sin(tilt), y + u * Math.sin(tilt) + v * Math.cos(tilt), z]);
    T.pon(M.neonFijo, geoTubo([...P3, P3[0]], 0.0068, { seg: 150, lados: 8 }), {}, { color: new THREE.Color(1.55, 1.05, 2.3) });
    for (const k of [4, 20, 36]) T.pon(M.metal, new THREE.CylinderGeometry(0.006, 0.006, 0.04, 8), { x: P3[k][0], y: P3[k][1], z: zB + 0.036, rx: Math.PI / 2, orden: 'XYZ' }, { color: ACERO });
    T.punto(G_OJO, [x - 0.07, y, z + 0.03], 0.085, { r: 0.13, alcance: 2.4, muestras: 7 }); P.luna = [x, y, z];
  }

  yield;
  /* ---- plantas ---- */
  const hojaG = (l, a, caida, seg = 7) => { const g = new THREE.PlaneGeometry(a, l, 4, seg); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getY(i) / l + 0.5, x = p.getX(i); p.setXYZ(i, x, (v) * l * (1 - caida * v * 0.25), -caida * l * v * v * 0.55 - Math.abs(x) * 0.28 + Math.sin(v * 9 + x * 20) * 0.004); } g.computeVertexNormals(); return g; };
  const vaiven = (g, f, base = 0) => { const p = g.attributes.position, a = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { a[i * 2] = base(i, p); a[i * 2 + 1] = f; } g.setAttribute('aVaiven', new THREE.BufferAttribute(a, 2)); return g; };
  if (W >= 7) {
    const mx = xL + 0.5, mz = zB + 0.52, Q = rng(29); P.monstera = [mx, 0.9, mz];
    T.pon(M.satin, geoTorno([[0.001, 0.012], [0.14, 0.012], [0.15, 0.02], [0.205, 0.3], [0.212, 0.335], [0.206, 0.352], [0.192, 0.35], [0.186, 0.31], [0.001, 0.305]], 40), { x: mx, z: mz }, { color: 0x6a4d86 });
    T.pon(M.mate, new THREE.CylinderGeometry(0.187, 0.187, 0.01, 28), { x: mx, y: 0.318, z: mz }, { color: 0x1d130e });
    T.pon(M.metal, new THREE.TorusGeometry(0.182, 0.005, 6, 40), { x: mx, y: 0.14, z: mz, rx: Math.PI / 2 }, { color: LATON });
    T.ocluye(mx, 0.17, mz, 0.15, 0.17, 0.15); T.mancha(mx, 0.0135, mz, 0.34, 0.34, 0.7);
    const n = medio ? 9 : 13;
    for (let i = 0; i < n; i++) {
      let a = i * 2.399 + 0.5; const alto = 0.55 + (i / n) * 0.62 + Q() * 0.12, al = 0.2 + Q() * 0.2; let tx = Math.cos(a) * al, tz = Math.sin(a) * al; tx = Math.max(tx, -0.24); tz = Math.max(tz, -0.26);
      const p0 = [mx + Math.cos(a) * 0.03, 0.31, mz + Math.sin(a) * 0.03], p2 = [mx + tx, 0.31 + alto * 0.8, mz + tz], p1 = [lerp(p0[0], p2[0], 0.25), lerp(p0[1], p2[1], 0.6), lerp(p0[2], p2[2], 0.25)];
      const tallo = geoTubo([p0, p1, p2], 0.0065, { seg: 9, lados: 5 }); T.pon(M.tallos, vaiven(tallo, i, (k, p) => Math.pow(clamp((p.getY(k) - 0.31) / 1.1), 1.6) * 0.022), {}, { color: 0x4f7f43 });
      a = Math.atan2(tz + 0.05, tx + 0.03); const L = 0.27 + Q() * 0.13, h = hojaG(L, L * 0.92, 0.9), w0 = Math.pow(clamp((p2[1] - 0.31) / 1.1), 1.6) * 0.022;
      const g = vaiven(h, i, (k, p) => w0 + Math.max(0, p.getY(k)) * 0.035);
      T.pon(M.hojas, g, { x: p2[0], y: p2[1], z: p2[2], ry: Math.PI / 2 - a, rx: 0.95 + Q() * 0.35, orden: 'YXZ' }, { color: [0xffffff, 0xe6ffe0, 0xd2efc8][i % 3] });
    }
    colisiona(xL, zB, xL + 0.76, zB + 0.8);
  }
  yield;
  // potus en la balda de arriba, con ramas que caen por el costado
  {
    const px = ax1 - 0.17, py = b2, pz = zB + 0.16, Q = rng(61); P.potus = [px, py + 0.1, pz];
    T.pon(M.satin, geoTorno([[0.001, 0], [0.058, 0], [0.064, 0.008], [0.082, 0.115], [0.079, 0.122], [0.072, 0.118], [0.001, 0.105]], 30), { x: px, y: py, z: pz }, { color: 0xe6dcc8 }); T.mancha(px, py + 0.001, pz, 0.12, 0.11, 0.6); T.ocluye(px, py + 0.05, pz, 0.055, 0.05, 0.055);
    const ramas = [[[0.05, 0.13, 0.02], [0.17, 0.12, 0.06], [0.215, -0.1, 0.07], [0.2, -0.42, 0.05], [0.225, -0.72, 0.06]], [[0.02, 0.13, 0.06], [0.05, 0.13, 0.17], [0.06, -0.08, 0.2], [0.03, -0.3, 0.19]], [[-0.04, 0.14, 0.05], [-0.13, 0.16, 0.12], [-0.17, 0.0, 0.185], [-0.15, -0.16, 0.18]], [[0.0, 0.14, 0.0], [0.03, 0.24, 0.03], [0.09, 0.27, 0.07]], [[-0.02, 0.14, 0.0], [-0.07, 0.22, 0.02], [-0.13, 0.23, 0.05]]];
    ramas.forEach((r, k) => {
      const pts = r.map(([x, y, z]) => [px + x, py + y, pz + z]), c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
      const peso = (y) => clamp((py + 0.14 - y) / 0.8) * 0.03 + 0.002;
      T.pon(M.tallos, vaiven(geoTubo(pts, 0.0026, { seg: 26, lados: 4 }), k * 2.1, (i, p) => peso(p.getY(i))), {}, { color: 0x6f9a52 });
      const n = Math.round(c.getLength() / 0.055); for (let i = 1; i <= n; i++) { const p = c.getPoint(i / n), t = c.getTangent(i / n), L = 0.05 + Q() * 0.03, g = hojaG(L, L * 0.86, 0.6, 3), w = peso(p.y); vaiven(g, k * 2.1 + i * 0.12, (j, q) => w + Math.max(0, q.getY(j)) * 0.05); T.pon(M.potus, g, { x: p.x, y: p.y, z: p.z + 0.004, ry: (i % 2 ? 1 : -1) * (0.6 + Q() * 0.6) + (k === 0 ? 0.5 : 0), rx: 1.9 + Q() * 0.7 - t.y * 0.2, rz: (Q() - 0.5) * 0.8 }, { color: [0xffffff, 0xf0ffd8, 0xd8f0c8][i % 3] }); }
    });
  }

  yield;
  /* ---- butaca de lectura con lámpara de pie ---- */
  if (amplia) {
    const bx = xR - 0.98, bzz = zB + 2.28, giro = -1.95; P.butaca = [bx, 0.6, bzz]; P.butacaGiro = giro;
    T.en({ x: bx, z: bzz, ry: giro }, () => {
      const t = (w, h, d, x, y, z, rx = 0, c = 0xb4764a, r = 0.055) => { T.pon(M.tejido, geoCaja(w, h, d, { r, seg: 3, paso: 0.11, esc: 0.12 }), { x, y, z, rx }, { color: c }); T.ocluye(x, y, z, w / 2 - 0.03, h / 2 - 0.02, d / 2 - 0.03); };
      t(0.62, 0.2, 0.66, 0, 0.23, 0, 0, 0x9a6440, 0.04); t(0.54, 0.15, 0.58, 0, 0.385, 0.05, -0.03);
      t(0.6, 0.62, 0.17, 0, 0.66, -0.29, -0.2); t(0.13, 0.36, 0.68, -0.355, 0.36, 0.02, 0, 0xa86d44, 0.05); t(0.13, 0.36, 0.68, 0.355, 0.36, 0.02, 0, 0xa86d44, 0.05);
      for (const x of [-0.3, 0.3]) for (const z of [-0.28, 0.3]) T.pon(M.madera, new THREE.CylinderGeometry(0.02, 0.013, 0.14, 12), { x, y: 0.07, z }, { color: NOGAL_OSC });
      T.mancha(0, 0.0135, 0, 0.62, 0.6, 0.75);
    });
    almohada(bx + 0.1, 0.62, bzz - 0.0, 0.19, 0.07, 0.19, 0, M.tejido, 0x3f8f8b, { ry: giro, rx: 1.15, orden: 'YXZ' });
    colisiona(bx - 0.44, bzz - 0.44, bx + 0.44, bzz + 0.44);
    const lx = xR - 0.34, lz = zB + 1.42; P.pie = [lx, 1.42, lz];
    T.pon(M.metal, geoTorno([[0.14, 0], [0.142, 0.008], [0.12, 0.02], [0.02, 0.03], [0.011, 0.05], [0.0105, 1.36], [0.001, 1.365]], 30), { x: lx, y: 0.012, z: lz }, { color: LATON });
    T.pon(M.neonCalida, geoTorno([[0.19, 1.3], [0.188, 1.31], [0.135, 1.58], [0.133, 1.58]], 36), { x: lx, z: lz }, { color: new THREE.Color(0.95, 0.62, 0.34) });
    T.pon(M.neonCalida, new THREE.CircleGeometry(0.133, 30), { x: lx, y: 1.578, z: lz, rx: -Math.PI / 2 }, { color: new THREE.Color(1.8, 1.25, 0.7) }); T.pon(M.neonCalida, new THREE.CircleGeometry(0.187, 30), { x: lx, y: 1.302, z: lz, rx: Math.PI / 2 }, { color: new THREE.Color(1.5, 1.0, 0.56) });
    T.punto(G_CALIDA, [lx, 1.27, lz], 1.7, { r: 0.13, alcance: 6.4, muestras: 7 }); T.punto(G_CALIDA, [lx, 1.62, lz], 0.8, { r: 0.08, alcance: 3.4, n: [0, 1, 0], cono: [0.5, -0.2] });
    colisiona(lx - 0.13, lz - 0.13, lx + 0.13, lz + 0.13);
    yield;
    // mesita con libro y vela eléctrica
    const tx = xR - 0.42, tz = zB + 3.18;
    T.pon(M.madera, geoTorno([[0.001, 0.47], [0.2, 0.47], [0.212, 0.478], [0.212, 0.49], [0.204, 0.496], [0.001, 0.496]], 36), { x: tx, z: tz }, { color: NOGAL_CLARO }); T.pon(M.metal, geoTorno([[0.12, 0], [0.122, 0.006], [0.02, 0.018], [0.011, 0.03], [0.011, 0.47]], 24), { x: tx, y: 0.012, z: tz }, { color: LATON }); T.ocluye(tx, 0.483, tz, 0.17, 0.012, 0.17);
    T.en({ x: tx - 0.03, y: 0.496, z: tz + 0.04, ry: 0.7 }, () => { T.caja(M.mate, [-0.07, 0.07], [0, 0.02], [-0.1, 0.1], { color: 0x2f5d6b, r: 0.003, paso: 1, ocl: false }); T.caja(M.mate, [-0.062, 0.066], [0.02, 0.038], [-0.092, 0.095], { color: 0x8a6a2f, r: 0.003, paso: 1, ocl: false }); });
    T.pon(M.satin, geoTorno([[0.001, 0], [0.025, 0], [0.028, 0.05], [0.026, 0.052], [0.001, 0.045]], 20), { x: tx + 0.08, y: 0.496, z: tz - 0.09 }, { color: 0xe9e0f4 }); T.pon(M.neonCalida, new THREE.SphereGeometry(0.009, 10, 8), { x: tx + 0.08, y: 0.556, z: tz - 0.09, s: [1, 1.8, 1] }, { color: new THREE.Color(3, 1.7, 0.6) });
    T.punto(G_CALIDA, [tx + 0.08, 0.59, tz - 0.09], 0.05, { alcance: 1.1, muestras: 1 });
    colisiona(tx - 0.2, tz - 0.2, tx + 0.2, tz + 0.2);
  }

  yield;
  /* ---- armario empotrado, baúl, percha ---- */
  if (amplia) {
    const z0 = zF - 3.35, z1 = zF - 0.62, xi = xL + 0.58;
    T.caja(M.madera, [xL, xi - 0.02], [0, 2.62], [z0, z1], { paso: 0.24, color: NOGAL_OSC, veta: 1 });
    const n = 3, w = (z1 - z0) / n; for (let i = 0; i < n; i++) {
      const a = z0 + i * w + 0.008, b = z0 + (i + 1) * w - 0.008; T.caja(M.madera, [xi - 0.02, xi], [0.08, 2.58], [a, b], { paso: 0.18, veta: 1, r: 0.006, ocl: false });
      T.pon(M.liston, geoRejilla(rango(a + 0.09, b - 0.09, 0.16), rango(0.2, 2.46, 0.2), xi + 0.002, 2, 1, 1), {}, { uv: (z, y) => [z / 0.4, y] });
      T.caja(M.metal, [xi, xi + 0.022], [1.08, 1.32], i === 1 ? [a + 0.03, a + 0.042] : [b - 0.042, b - 0.03], { color: LATON, r: 0.005, paso: 1, ocl: false });
    }
    T.caja(M.neonTiras, [xi - 0.03, xi - 0.022], [0.066, 0.074], [z0 + 0.03, z1 - 0.03], { ocl: false, r: 0, paso: 9 }); T.tira(G_TIRAS, [xi + 0.01, 0.06, z0 + 0.05], [xi + 0.01, 0.06, z1 - 0.05], 0.1, { alcance: 0.9, n: [0.85, -0.5, 0] });
    colisiona(xL, z0, xi + 0.02, z1);
    yield;
    // baúl de viaje con cantoneras y pegatinas
    const bx1 = xR - 0.05, bx0 = bx1 - 0.52, c0 = zB + 4.42, c1 = c0 + 1.02;
    T.caja(M.satin, [bx0, bx1], [0.03, 0.4], [c0, c1], { color: 0x6b4330, r: 0.02, seg: 2, paso: 0.16 }); T.caja(M.satin, [bx0 - 0.004, bx1], [0.405, 0.5], [c0 - 0.004, c1 + 0.004], { color: 0x764b36, r: 0.028, seg: 3, paso: 0.16 });
    for (const z of [c0 + 0.2, c1 - 0.2]) { T.caja(M.metal, [bx0 - 0.012, bx0 + 0.006], [0.03, 0.5], [z - 0.022, z + 0.022], { color: LATON, r: 0.003, ocl: false, paso: 1 }); T.caja(M.metal, [bx0 - 0.026, bx0 - 0.01], [0.37, 0.44], [z - 0.03, z + 0.03], { color: LATON, r: 0.005, ocl: false, paso: 1 }); }
    for (const z of [c0, c1]) for (const y of [0.05, 0.48]) T.pon(M.metal, geoCaja(0.05, 0.05, 0.05, { r: 0.012, seg: 2, paso: 1 }), { x: bx0 + 0.016, y, z: z + (z === c0 ? 0.016 : -0.016) }, { color: LATON });
    colisiona(bx0 - 0.02, c0, bx1, c1); P.baul = { x: (bx0 + bx1) / 2, y: 0.5, z: (c0 + c1) / 2, x0: bx0 };
    // luz de armario: baña las puertas de arriba abajo
    T.caja(M.metal, [xi, xi + 0.1], [2.586, 2.602], [z0 + 0.08, z1 - 0.08], { color: LATON, r: 0.004, ocl: false, paso: 0.4 }); T.caja(M.neonCalida, [xi + 0.078, xi + 0.092], [2.578, 2.587], [z0 + 0.12, z1 - 0.12], { ocl: false, r: 0, paso: 9, color: new THREE.Color(1.5, 1.02, 0.6) });
    T.tira(G_CALIDA, [xi + 0.12, 2.56, z0 + 0.12], [xi + 0.12, 2.56, z1 - 0.12], 0.24, { alcance: 3.2, n: [-0.3, -0.95, 0] });
    yield;
    // percha con repisa: la gorra de plato arriba y la bufanda en un gancho
    const px = -hueco - 0.6; T.caja(M.madera, [px - 0.27, px + 0.27], [1.6, 1.69], [zF - 0.045, zF - 0.02], { r: 0.01, ocl: false, color: NOGAL_CLARO }); T.caja(M.madera, [px - 0.27, px + 0.27], [1.735, 1.755], [zF - 0.27, zF - 0.02], { r: 0.006, color: NOGAL_CLARO, paso: 0.12 });
    for (const s of [-0.2, 0.2]) T.caja(M.madera, [px + s - 0.01, px + s + 0.01], [1.66, 1.736], [zF - 0.2, zF - 0.02], { r: 0.004, ocl: false, color: NOGAL_OSC, paso: 0.2 });
    for (const s of [-0.12, 0.12]) { T.pon(M.metal, geoTubo([[px + s, 1.645, zF - 0.045], [px + s, 1.62, zF - 0.1], [px + s, 1.655, zF - 0.118]], 0.0075, { seg: 10 }), {}, { color: LATON }); T.pon(M.metal, new THREE.SphereGeometry(0.012, 10, 8), { x: px + s, y: 1.66, z: zF - 0.119 }, { color: LATON }); }
    T.en({ x: px + 0.02, y: 1.756, z: zF - 0.145, ry: Math.PI - 0.32 }, () => {
      T.pon(M.satin, new THREE.CylinderGeometry(0.1, 0.099, 0.036, 40, 1, true), { y: 0.018 }, { color: 0x1c1638 });
      T.pon(M.tejido, geoTorno([[0.099, 0.034], [0.106, 0.05], [0.137, 0.082], [0.1395, 0.091], [0.128, 0.101], [0.08, 0.107], [0.001, 0.109]], 40), { rx: -0.09 }, { color: 0xd9cfe9 });
      T.pon(M.metal, new THREE.TorusGeometry(0.139, 0.0024, 6, 48), { y: 0.0895, z: -0.008, rx: Math.PI / 2 - 0.09 }, { color: LATON }); for (const y of [0.034, 0.029]) T.pon(M.metal, new THREE.TorusGeometry(0.1008, 0.0022, 6, 44), { y, rx: Math.PI / 2 }, { color: LATON });
      for (const s of [1, -1]) T.pon(M.satin, geoParam(24, 6, (u, v) => { const a = lerp(-1.02, 1.02, u), r = 0.0985 + v * 0.056 * Math.cos(a * 1.3); return [Math.sin(a) * r, 0.012 - v * 0.024 - (s < 0 ? 0.0022 : 0), Math.cos(a) * r]; }, { invertir: s < 0 }), {}, { color: 0x120d24 });
      T.pon(M.metal, new THREE.OctahedronGeometry(0.0165, 0), { y: 0.066, z: 0.128, s: [1, 1.25, 0.42] }, { color: 0xffc873 }); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) T.pon(M.metal, new THREE.SphereGeometry(0.005 - i * 0.0008, 8, 6), { x: s * (0.018 + i * 0.0105), y: 0.063 + i * 0.0035, z: 0.1265 - i * 0.0035, s: [1.7, 0.8, 0.6] }, { color: LATON });
      T.ocluye(0, 0.055, 0, 0.07, 0.045, 0.07);
    }); T.mancha(px + 0.02, 1.7565, zF - 0.145, 0.15, 0.13, 0.6);
    // bufanda: dos cabos de punto colgados del gancho
    for (const [k, largo, dz, dxb] of [[0, 0.62, 0.028, 0.02], [1, 0.47, 0.008, -0.035]]) T.pon(M.manta, geoParam(16, 26, (u, v) => { const a = lerp(0.028, 0.076, smooth(v * 2.6)), on = Math.sin(u * Math.PI * 5 + k) * lerp(0.011, 0.006, v); return [px - 0.12 + dxb * smooth(v * 2) + (u - 0.5) * 2 * a, 1.672 - v * largo - 0.012 * Math.pow(Math.abs(u - 0.5) * 2, 2) * (1 - v), zF - 0.108 + dz * -1 * smooth(v * 3 + 0.2) + on + 0.05 * smooth(v * 1.2)]; }, { uv: (u, v) => [u * 0.36, v * largo / 0.46], invertir: true }), {}, { color: k ? 0xd9a7a0 : 0xffc9b4 });
    yield;
    // telescopio de latón apuntando al ojo de buey
    if (W >= 8.6) {
      const tx = xR - 0.86, tz = zF - 0.92, ry = Math.atan2(-tx, zB - tz), yA2 = 1.18; P.catalejo = [tx, 1.36, tz];
      T.en({ x: tx, z: tz, ry }, () => {
        for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.52, pie = [Math.cos(a) * 0.36, 0.02, Math.sin(a) * 0.36], arr = [Math.cos(a) * 0.045, yA2, Math.sin(a) * 0.045], med = arr.map((v, j) => lerp(v, pie[j], 0.52)); T.pon(M.madera, geoTubo([arr, med], 0.0155, { seg: 3, lados: 8 }), {}, { color: NOGAL_CLARO }); T.pon(M.madera, geoTubo([med, pie], 0.0115, { seg: 3, lados: 8 }), {}, { color: NOGAL_CLARO }); T.pon(M.metal, new THREE.SphereGeometry(0.019, 12, 8), { x: med[0], y: med[1], z: med[2] }, { color: LATON }); T.pon(M.metal, new THREE.SphereGeometry(0.0155, 10, 8), { x: pie[0], y: 0.026, z: pie[2] }, { color: LATON }); T.pon(M.metal, geoTubo([med, [0, med[1] - 0.02, 0]], 0.0035, { seg: 2, lados: 5 }), {}, { color: LATON }); T.mancha(pie[0], 0.0135, pie[2], 0.05, 0.05, 0.6); }
        T.pon(M.metal, geoTorno([[0.001, -0.02], [0.05, -0.02], [0.056, 0], [0.05, 0.02], [0.024, 0.03], [0.02, 0.1], [0.001, 0.104]], 26), { y: yA2 }, { color: LATON }); for (const s of [-1, 1]) T.caja(M.metal, [s * 0.056 - 0.006, s * 0.056 + 0.006], [yA2 + 0.07, yA2 + 0.2], [-0.02, 0.02], { color: LATON, r: 0.004, ocl: false, paso: 1 }); T.caja(M.metal, [-0.06, 0.06], [yA2 + 0.066, yA2 + 0.08], [-0.02, 0.02], { color: LATON, r: 0.004, ocl: false, paso: 1 });
        T.en({ y: yA2 + 0.185, rx: 0.055 }, () => {
          const g = (perfil, mat, col) => T.pon(mat, geoTorno(perfil, 30), { rx: Math.PI / 2 }, { color: col });
          g([[0.046, -0.3], [0.046, -0.1], [0.046, 0.1], [0.046, 0.3]], M.satin, 0x4a2d5e); g([[0.0475, 0.3], [0.05, 0.302], [0.057, 0.33], [0.058, 0.47], [0.055, 0.474], [0.052, 0.47], [0.05, 0.35], [0.001, 0.35]], M.metal, LATON); for (const z of [-0.3, 0, 0.28]) g([[0.0462, z - 0.014], [0.0495, z - 0.012], [0.0495, z + 0.012], [0.0462, z + 0.014]], M.metal, LATON);
          g([[0.001, -0.47], [0.02, -0.47], [0.023, -0.464], [0.023, -0.43], [0.018, -0.425], [0.018, -0.34], [0.03, -0.335], [0.0465, -0.312]], M.metal, LATON); T.pon(M.metal, new THREE.CylinderGeometry(0.011, 0.011, 0.075, 14), { y: -0.03, z: -0.375, rz: Math.PI / 2, orden: 'XYZ' }, { color: ACERO }); T.pon(M.metal, new THREE.CylinderGeometry(0.0085, 0.0085, 0.2, 12), { y: 0.066, z: -0.16, rx: Math.PI / 2 }, { color: LATON }); for (const z of [-0.22, -0.1]) T.pon(M.metal, new THREE.CylinderGeometry(0.003, 0.003, 0.03, 8), { y: 0.052, z }, { color: LATON });
          T.ocluye(0, 0, 0.04, 0.035, 0.035, 0.38);
        });
      });
      colisiona(tx - 0.26, tz - 0.26, tx + 0.26, tz + 0.26);
    }
    P.gorra = [px + 0.02, 1.81, zF - 0.16]; P.bufanda = [px - 0.12, 1.36, zF - 0.1];
  }
  yield;
  // apliques de pared a los lados de la puerta: bañan la pared hacia arriba y hacia abajo
  P.paredes = [];
  for (const s of [-1, 1]) {
    const x = s * (hueco + 0.2), y = 2.14, z = zF - 0.1;
    T.caja(M.metal, [x - 0.018, x + 0.018], [y - 0.05, y + 0.05], [zF - 0.055, zF - 0.02], { color: LATON, r: 0.006, seg: 2, ocl: false, paso: 1 });
    T.pon(M.metal, geoTorno([[0.047, -0.11], [0.05, -0.108], [0.05, 0.108], [0.047, 0.11], [0.044, 0.108], [0.044, -0.108], [0.047, -0.11]], 28), { x, y, z }, { color: LATON });
    for (const k of [-1, 1]) T.pon(M.neonCalida, new THREE.CircleGeometry(0.044, 22), { x, y: y + k * 0.095, z, rx: k > 0 ? -Math.PI / 2 : Math.PI / 2 }, { color: new THREE.Color(2.2, 1.5, 0.85) });
    T.punto(G_CALIDA, [x, y + 0.14, z - 0.03], 0.42, { r: 0.05, n: [0, 1, -0.1], cono: [0.85, -0.35], alcance: 3 }); T.punto(G_CALIDA, [x, y - 0.14, z - 0.03], 1.25, { r: 0.05, n: [0, -1, -0.2], cono: [0.85, -0.45], alcance: 5.6 });
    P.paredes.push([x, y, z]);
  }
  // interruptor junto a la puerta
  P.interruptor = [hueco + 0.26, 1.22, zF - 0.03];
  T.caja(M.satin, [P.interruptor[0] - 0.045, P.interruptor[0] + 0.045], [1.16, 1.28], [zF - 0.034, zF - 0.02], { r: 0.008, seg: 2, color: 0x2e2843, ocl: false });
  T.pon(M.neonTiras, new THREE.CylinderGeometry(0.008, 0.008, 0.004, 16), { x: P.interruptor[0], y: 1.25, z: zF - 0.036, rx: Math.PI / 2, orden: 'XYZ' });
  T.caja(M.satin, [P.interruptor[0] - 0.022, P.interruptor[0] + 0.022], [1.175, 1.235], [zF - 0.041, zF - 0.032], { r: 0.004, color: 0x6f659a, ocl: false });

  yield;
  /* ---- alfombra y zapatillas ---- */
  const alf = { x: 0, z: zA + 1.28, r: 1.22 };
  T.pon(M.alfombra, geoParam(56, 10, (u, v) => [alf.x + Math.cos(u * TAU) * v * alf.r, 0.026, alf.z + Math.sin(u * TAU) * v * alf.r], { uv: (u, v) => [0.5 + Math.cos(u * TAU) * v * 0.5, 0.5 + Math.sin(u * TAU) * v * 0.5] }));
  T.pon(M.mate, new THREE.CylinderGeometry(alf.r, alf.r + 0.006, 0.014, 56, 1, true), { x: alf.x, y: 0.019, z: alf.z }, { color: 0x2a1d48 });
  T.mancha(alf.x, 0.0128, alf.z, alf.r * 1.12, alf.r * 1.12, 0.5);
  for (const s of [-1, 1]) T.en({ x: -0.62 + s * 0.075, y: 0.026, z: zA + 0.3, ry: s * -0.09 + (s > 0 ? 0.16 : 0) }, () => {
    T.pon(M.mate, geoCaja(0.09, 0.016, 0.25, { r: 0.0075, seg: 2, paso: 0.05 }), { y: 0.008 }, { color: 0x3a2c57 });
    T.pon(M.tejido, geoParam(18, 9, (u, v) => { const a = u * Math.PI, w = 0.047 * (1 - 0.18 * v * v), h = 0.058 * Math.sqrt(1 - Math.pow(v * 0.94, 3)); return [Math.cos(a) * w, 0.013 + Math.sin(a) * h, -0.012 + v * 0.132]; }, { uv: (u, v) => [u * 1.4, v * 1.2], invertir: true }), {}, { color: 0x8660c4 });
    T.mancha(0, 0.001, 0, 0.09, 0.17, 0.6);
  });

  yield;
  /* ---- cuadros: marco, paspartú y aplique ---- */
  const cuadros = [];
  const cuadro = (id, titulo, sub, texto, pared, u, y, w, h) => {
    const yaw = { z: 0, izq: Math.PI / 2, der: -Math.PI / 2, puerta: Math.PI }[pared], base = { z: [u, zB + 0.02], izq: [xL + 0.02, u], der: [xR - 0.02, u], puerta: [u, zF - 0.02] }[pared];
    T.en({ x: base[0], y, z: base[1], ry: yaw }, () => {
      marco(0, 0, 0, w, h, 0.034, 0.036, M.madera, id === 'gelida' ? NOGAL_OSC : NOGAL_CLARO);
      T.pon(M.metal, geoTubo([[0, h / 2 + 0.05, 0.0], [0, h / 2 + 0.12, 0.05], [0, h / 2 + 0.115, 0.13]], 0.005, { seg: 10, lados: 6 }), {}, { color: LATON });
      T.pon(M.metal, new THREE.CylinderGeometry(0.0125, 0.0125, Math.min(0.42, w * 0.4), 14), { y: h / 2 + 0.115, z: 0.135, rz: Math.PI / 2, orden: 'XYZ' }, { color: LATON });
      T.caja(M.neonCalida, [-Math.min(0.2, w * 0.19), Math.min(0.2, w * 0.19)], [h / 2 + 0.1, h / 2 + 0.104], [0.13, 0.14], { ocl: false, r: 0, paso: 9, color: new THREE.Color(1.9, 1.35, 0.8) });
      T.tira(G_CALIDA, [-Math.min(0.2, w * 0.19), h / 2 + 0.09, 0.15], [Math.min(0.2, w * 0.19), h / 2 + 0.1, 0.17], 0.36, { alcance: 2.8, n: [0, -0.92, -0.4] });
    });
    const m = T.base.clone().multiply(matriz({ x: base[0], y, z: base[1], ry: yaw }));
    cuadros.push({ id, titulo, sub, texto, w, h, m, centro: new THREE.Vector3(0, 0, 0.03).applyMatrix4(m), normal: new THREE.Vector3(0, 0, 1).transformDirection(m) });
  };
  cuadro('thalassa', 'Atardecer en Thalassa', 'Óleo digital · primera vuelta', 'El planeta océano visto desde la cubierta. El gigante de anillos no está allí: el pintor lo echaba de menos. Es lo último que se ve antes de cerrar los ojos.', 'izq', zB + 2.42, 1.74, 1.62, 1.01);
  yield;
  if (D >= 6) cuadro('ruta', 'Carta de navegación', 'La Hoja Conocida', 'Los siete destinos de la mesa del puente, de Thalassa a El Abismo. El rumbo se traza allí; esta copia es la de dormir tranquilo.', 'der', zB + 2.62, 1.76, 1.5, 1.0);
  if (amplia) cuadro('plano', 'Plano de la nave', 'Cubierta principal', 'Todas las salas en una hoja. La que está en rosa es esta.', 'der', zB + 4.95, 1.72, 1.5, 0.78);
  yield;
  if (W >= 8) { cuadro('gelida', 'Auroras de Gélida', 'Fotografía de la sonda Errante', 'Ciento ochenta y ocho grados bajo cero y ni una nube. La sonda solo tuvo que esperar a que el cielo se encendiera.', 'puerta', 3.12, 1.7, 1.26, 0.86); }
  if (W >= 8) cuadro('izaro', 'Mapa de Izaro', 'Proyecto Arca', 'El primer mapa del mundo de Proyecto Arca, todavía con las esquinas dobladas.', 'puerta', -hueco - 1.42, 1.66, 0.82, 0.66);

  // lo que brilla en los reflejos, de más a menos visto: [extremo a, extremo b, radio, grupo de luz (4 = panel del techo), color]
  const NEON = [2.46, 1.13, 7], refleja = [
    ...[-1, 1].map((s) => { const x = s * (W / 2 - cornisa + 0.043); return [[x, yC + 0.1, zB + 0.1], [x, yC + 0.1, zF - 0.1], 0.05, G_TIRAS, NEON]; }),
    [[-0.75, H - 0.035, 0], [0.75, H - 0.035, 0], 0.42, 4, [2.6, 2.15, 3]], [[ojo.x, ojo.y, zP], [ojo.x, ojo.y, zP], ojo.r, G_OJO, [0.26, 0.32, 1.1]],
    [[-0.96, 2.152, zA - 0.14], [0.96, 2.152, zA - 0.14], 0.02, G_TIRAS, NEON], [[-1.3, 2.24, zA + 0.016], [1.3, 2.24, zA + 0.016], 0.018, G_CALIDA, [3.2, 1.8, 0.8]],
    ...[-1, 1].map((s) => [[s * (W / 2 - 0.027), 1.062, zB + 0.05], [s * (W / 2 - 0.027), 1.062, zF - 0.05], 0.012, G_TIRAS, NEON]),
    [[-1.18, 0.081, zA - 0.1], [1.18, 0.081, zA - 0.1], 0.012, G_TIRAS, NEON], [[ax0 + 0.05, b2 - 0.05, zB + 0.284], [ax1 - 0.05, b2 - 0.05, zB + 0.284], 0.012, G_CALIDA, [3.4, 2, 0.9]],
  ];
  return { refleja, xL, xR, zB, zF, yT, A, zA, zP, ojo, ojo2, cama, almo, P, col, pant, corcho, silla, cuadros, xm, yM, yA, b1, b2, ax0, ax1, aAncho, dx0, dx1, alf, hueco, amplia, yC };
}
/* ------------------------------------------------------------------------------------------------
   Papeles: cuadros, pósits, fotos, pegatinas y números del dado van juntos en una sola textura.
   ------------------------------------------------------------------------------------------------ */
class Atlas {
  constructor(w, h, esc = 1) { this.w = w; this.h = h; this.esc = esc; this.c = lienzoLeido(Math.round(w * esc), Math.round(h * esc)); this.partes = []; this.x = 0; this.y = 0; this.fila = 0; this.t = null; }
  pon(w, h, pinta) {
    w = Math.round(w); h = Math.round(h);
    if (this.x + w + 4 > this.w) { this.x = 0; this.y += this.fila; this.fila = 0; }
    const r = [this.x + 2, this.y + 2, w, h]; this.x += w + 4; this.fila = Math.max(this.fila, h + 4);
    if (this.y + this.fila > this.h) console.warn('camarote: el atlas se queda corto');
    this.partes.push({ r, pinta }); return r;
  }
  // generador: cede el paso tras cada recorte
  *pintar() {
    const g = this.c.getContext('2d'), e = this.esc;
    for (const { r: [x, y, w, h], pinta } of this.partes) { const t = lienzoLeido(w, h); pinta(t); g.drawImage(t, (x - 2) * e, (y - 2) * e, (w + 4) * e, (h + 4) * e); g.drawImage(t, x * e, y * e, w * e, h * e); yield; }
    if (this.t) { this.t.needsUpdate = true; globalThis.MALKEVNIA_FIJA?.(this.t); }
  }
  // [u0, v0, u1, v1] de un recorte (o de una parte de él en fracciones)
  uv([x, y, w, h], [a, b, c, d] = [0, 0, 1, 1]) { return [(x + w * a) / this.w, 1 - (y + h * d) / this.h, (x + w * c) / this.w, 1 - (y + h * b) / this.h]; }
}
const conMarco = (margen, papel, pinta) => (c) => {
  const w = c.width, h = c.height, g = c.getContext('2d'), m = Math.round(Math.min(w, h) * margen), t = lienzoLeido(w - m * 2, h - m * 2); pinta(t);
  g.fillStyle = papel; g.fillRect(0, 0, w, h); const R = rng(w); for (let i = 0; i < 2600; i++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,.03)' : 'rgba(255,255,255,.05)'; g.fillRect(R() * w, R() * h, 2, 2); }
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(m - 3, m - 3, w - m * 2 + 6, h - m * 2 + 6); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(m - 1, m - 1, w - m * 2 + 4, h - m * 2 + 4); g.drawImage(t, m, m);
};
function pintarPosit(c, { juego, texto, color }, i) {
  const g = c.getContext('2d'), w = c.width, h = c.height;
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, luz(color, -0.1)); gr.addColorStop(0.16, color); gr.addColorStop(1, luz(color, 0.12)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = '#2b2036'; g.textAlign = 'center'; const t = textoAjustado(g, juego, w * 0.86, h * 0.17, 700, FONT_H, 12); g.font = `700 ${t}px ${FONT_H}`; g.fillText(juego, w / 2, h * 0.27);
  g.strokeStyle = 'rgba(43,32,54,.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(w * 0.16, h * 0.32); g.quadraticCurveTo(w * 0.5, h * (0.34 + (i % 2) * 0.012), w * 0.84, h * 0.315); g.stroke();
  let s = h * 0.145; let ls; do { g.font = `600 ${s}px ${FONT_H}`; ls = lineas(g, texto, w * 0.84); s -= 1; } while (ls.length > 4 && s > 10);
  ls.forEach((l, k) => g.fillText(l, w / 2 + (k % 2 ? 2 : -2), h * 0.48 + k * h * 0.145));
}
function pintarPolaroid(pie, pinta) {
  return (c) => {
    const g = c.getContext('2d'), w = c.width, h = c.height, m = w * 0.07, fh = h * 0.72; g.fillStyle = '#f2ece0'; g.fillRect(0, 0, w, h);
    const t = lienzoLeido(Math.round(w - m * 2), Math.round(fh)); pinta(t); g.drawImage(t, m, m); g.strokeStyle = 'rgba(0,0,0,.25)'; g.strokeRect(m, m, w - m * 2, fh);
    g.fillStyle = 'rgba(255,170,90,.12)'; g.fillRect(m, m, w - m * 2, fh); g.fillStyle = '#3a2d4c'; g.textAlign = 'center'; const s = textoAjustado(g, pie, w * 0.86, h * 0.1, 600, FONT_H, 10); g.font = `600 ${s}px ${FONT_H}`; g.fillText(pie, w / 2, h * 0.915);
  };
}
// La Malkevnia de lado sobre un planeta (foto de la botadura)
function pintarNaveFoto(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height, R = rng(51), gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0a0720'); gr.addColorStop(1, '#2c1748'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  estrellas(g, w, h, 90, R, h); const gp = g.createRadialGradient(w * 0.7, h * 1.25, h * 0.2, w * 0.7, h * 1.35, h * 0.95); gp.addColorStop(0, '#8fd0ff'); gp.addColorStop(0.8, '#2b5e9e'); gp.addColorStop(1, 'rgba(80,140,255,0)'); g.fillStyle = gp; g.fillRect(0, 0, w, h);
  g.save(); g.translate(w * 0.48, h * 0.42); g.rotate(-0.12); g.fillStyle = '#cfc6e6'; g.beginPath(); g.moveTo(-w * 0.3, -h * 0.05); g.lineTo(w * 0.16, -h * 0.07); g.quadraticCurveTo(w * 0.33, -h * 0.02, w * 0.34, h * 0.02); g.quadraticCurveTo(w * 0.2, h * 0.09, -w * 0.3, h * 0.07); g.closePath(); g.fill();
  g.fillStyle = '#5a4a88'; g.fillRect(-w * 0.32, -h * 0.13, w * 0.17, h * 0.05); g.fillRect(-w * 0.32, h * 0.09, w * 0.17, h * 0.05); g.fillStyle = '#ffdfa0'; for (let i = 0; i < 9; i++) g.fillRect(-w * 0.2 + i * w * 0.045, -h * 0.005, w * 0.014, h * 0.018);
  for (const y of [-0.105, 0.115]) { const e = g.createLinearGradient(-w * 0.32, 0, -w * 0.5, 0); e.addColorStop(0, 'rgba(200,150,255,.9)'); e.addColorStop(1, 'rgba(150,90,255,0)'); g.fillStyle = e; g.fillRect(-w * 0.5, h * y - h * 0.018, w * 0.18, h * 0.036); }
  g.restore();
}
function pintarNota(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height, R = rng(8); g.fillStyle = '#f3ead6'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(90,120,190,.28)'; g.lineWidth = 1; for (let y = h * 0.24; y < h; y += h * 0.108) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.strokeStyle = 'rgba(200,80,90,.4)'; g.beginPath(); g.moveTo(w * 0.15, 0); g.lineTo(w * 0.15, h); g.stroke(); g.fillStyle = '#2f2350'; g.textAlign = 'left'; g.font = `700 ${h * 0.115}px ${FONT_H}`; g.fillText('Antes de dormir', w * 0.19, h * 0.15);
  const cosas = ['Rumbo fijado', 'Motores en crucero', 'Regar la monstera', 'Taza a su sitio', 'No tocar la esclusa'], fs = Math.min(...cosas.map((t) => textoAjustado(g, t, w * 0.67, h * 0.1, 600, FONT_H, 12)));
  cosas.forEach((t, i) => { const y = h * (0.315 + i * 0.13); g.font = `600 ${fs}px ${FONT_H}`; g.fillStyle = '#2f2350'; g.fillText(t, w * 0.29, y); g.strokeStyle = '#2f2350'; g.lineWidth = 1.6; g.strokeRect(w * 0.19, y - h * 0.062, h * 0.062, h * 0.062); if (i !== 2) { g.strokeStyle = '#8a3f7a'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(w * 0.19, y - h * 0.035); g.lineTo(w * 0.205, y - h * 0.008); g.lineTo(w * 0.24 + R() * 4, y - h * 0.08); g.stroke(); } });
}
function pintarPegatina(nombre, col, i) {
  return (c) => {
    const g = c.getContext('2d'), w = c.width, h = c.height, r = w / 2; g.fillStyle = '#5a3728'; g.fillRect(0, 0, w, h); g.fillStyle = '#efe4cf'; g.beginPath(); g.arc(r, r, r * 0.97, 0, TAU); g.fill(); g.fillStyle = mixHex(col, '#1a1030', 0.62); g.beginPath(); g.arc(r, r, r * 0.86, 0, TAU); g.fill();
    const gr = g.createRadialGradient(r * 0.8, r * 0.7, r * 0.05, r, r * 0.95, r * 0.5); gr.addColorStop(0, luz(col, 0.5)); gr.addColorStop(1, luz(col, -0.35)); g.fillStyle = gr; g.beginPath(); g.arc(r, r * 0.88, r * 0.4, 0, TAU); g.fill();
    if (i % 2) { g.strokeStyle = luz(col, 0.6); g.lineWidth = r * 0.05; g.beginPath(); g.ellipse(r, r * 0.88, r * 0.66, r * 0.15, -0.25, 0, TAU); g.stroke(); }
    g.fillStyle = '#fff'; g.textAlign = 'center'; const s = textoAjustado(g, nombre.toUpperCase(), w * 0.62, r * 0.24, 700, FONT_D, 8); g.font = `700 ${s}px ${FONT_D}`; g.fillText(nombre.toUpperCase(), r, r * 1.52);
    const R = rng(i + 3); g.fillStyle = 'rgba(40,20,20,.16)'; for (let k = 0; k < 46; k++) g.fillRect(R() * w, R() * h, 1 + R() * 9, 1 + R() * 2);
  };
}
function pintarEtiquetaTaza(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height; g.fillStyle = '#efe6d6'; g.fillRect(0, 0, w, h); g.fillStyle = '#6a4a86'; g.fillRect(0, h * 0.86, w, h * 0.14); g.fillStyle = '#c9925a'; g.fillRect(0, h * 0.82, w, h * 0.025);
  g.save(); g.translate(w * 0.25, h * 0.42); g.fillStyle = '#6a4a86'; g.beginPath(); for (let i = 0; i < 16; i++) { const rr = (i % 2 ? 0.1 : 0.27) * h, a = (i / 16) * TAU; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.fill(); g.restore();
  g.fillStyle = '#4b3358'; g.textAlign = 'center'; g.font = `800 ${h * 0.17}px ${FONT_D}`; g.fillText('CAPITÁN', w * 0.72, h * 0.42); g.font = `600 ${h * 0.12}px ${FONT_B}`; g.fillText('café, no preguntes', w * 0.72, h * 0.6);
}

// Rejilla con uv de atlas, para que los cuadros reciban la luz del aplique con detalle
function geoLamina(w, h, [u0, v0, u1, v1], { seg = 6, segV = null, curva = 0, z = 0 } = {}) {
  return geoParam(seg, segV ?? Math.max(3, Math.round(seg * h / w)), (u, v) => [(u - 0.5) * w, (v - 0.5) * h, z + curva * Math.pow(1 - v, 2)], { uv: (u, v) => [lerp(u0, u1, u), lerp(v0, v1, v)] });
}
// Caja con un recorte de atlas por cara: { px, nx, py, ny, pz, nz } en píxeles [x0, y0, x1, y1] (y hacia abajo); `gira` gira el recorte 90°
function geoCajaAtlas(w, h, d, caras, AW, AH) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  ['px', 'nx', 'py', 'ny', 'pz', 'nz'].forEach((k, f) => {
    const c = caras[k] || caras.resto; for (let i = 0; i < 4; i++) { let a = i % 2, b = i < 2 ? 0 : 1; if (c.gira) [a, b] = [b, 1 - a]; if (c.espejo) a = 1 - a; const [x0, y0, x1, y1] = c.r || c; uv.setXY(f * 4 + i, lerp(x0, x1, a) / AW, 1 - lerp(y0, y1, b) / AH); }
  });
  return g;
}

/* ------------------------------------------------------------------------------------------------
   Favoritos de la balda: medidas reales aproximadas (m), colocación y geometría
   ------------------------------------------------------------------------------------------------ */
const FORMATO = {
  'clan-malkavian': { w: 0.013, h: 0.275, d: 0.205 }, invariantes: { w: 0.017, h: 0.232, d: 0.152 }, 'ultima-respuesta': { w: 0.024, h: 0.205, d: 0.135 }, 'ultima-humanidad': { w: 0.031, h: 0.216, d: 0.142 },
  monster: { w: 0.029, h: 0.182, d: 0.128 }, '20th-century-boys': { w: 0.029, h: 0.182, d: 0.128 }, 'dragon-ball': { w: 0.027, h: 0.21, d: 0.146 },
  windward: { w: 0.3, h: 0.072, d: 0.256 }, cryptid: { w: 0.252, h: 0.052, d: 0.176 },
};
const FORMATO_BLU = { w: 0.0165, h: 0.172, d: 0.136 };
const esCaja = (it) => it.tipo === 'juego', esBlu = (it) => it.tipo === 'pelicula' || it.tipo === 'serie', esTomo = (it) => it.tipo === 'manga';
function geoFavorito(it, f) {
  if (esCaja(it)) {
    const lid = [0, 0, 512, 512], lado = [0, 512, 512, 640], g1 = geoCajaAtlas(f.w, f.h * 0.72, f.d, { py: lid, ny: lado, resto: lado }, 512, 640), g2 = geoCajaAtlas(f.w - 0.004, f.h * 0.3, f.d - 0.004, { resto: [0, 520, 20, 530] }, 512, 640);
    g1.translate(0, f.h * 0.14, 0); g2.translate(0, -f.h * 0.35, 0); return [g1, g2];
  }
  const t = esTomo(it), A = t ? 256 : 512, lomo = t ? [0, 0, 64, 512] : [0, 0, 128, 512], tapa = t ? [64, 0, 256, 512] : [128, 0, 512, 512], canto = t ? [4, 516, 120, 636] : [4, 516, 250, 636], contra = { r: t ? [130, 514, 254, 638] : [258, 514, 510, 638], gira: true };
  const k = esBlu(it) ? 0.001 : 0.0032, g = 0.0016, s = t ? -1 : 1;                 // el manga se lee al revés: la portada queda al otro lado
  const plano = { px: s > 0 ? tapa : contra, nx: s > 0 ? contra : tapa, pz: lomo, nz: lomo, resto: [lomo[0] + 2, 200, lomo[0] + 6, 210] }, P = [];
  const c1 = geoCajaAtlas(g, f.h, f.d, plano, A, 640); c1.translate(f.w / 2 - g / 2, 0, 0); const c2 = geoCajaAtlas(g, f.h, f.d, plano, A, 640); c2.translate(-f.w / 2 + g / 2, 0, 0); P.push(c1, c2);
  // lomo ligeramente curvo
  const L = geoParam(6, 1, (u, v) => { const a = (u - 0.5) * 2; return [a * f.w / 2, (v - 0.5) * f.h, f.d / 2 + (esBlu(it) ? 0.0008 : 0.0035) * (1 - a * a)]; }, { uv: (u, v) => [lerp(lomo[0], lomo[2], u) / A, 1 - lerp(lomo[3], lomo[1], v) / 640] }); P.push(L);
  const b = geoCajaAtlas(f.w - g * 2, f.h - k * 2, f.d - k, { resto: canto }, A, 640); b.translate(0, 0, k / 2 - 0.0005); P.push(b);
  return P;
}
function lienzoFavorito(it, n, esc) { return esCaja(it) ? atlasCaja(it, { esc }) : esTomo(it) ? atlasTomo(it, n, { esc }) : atlasLibro(it, { blu: esBlu(it), esc }); }

// Coloca todo en las dos baldas. Devuelve [{ it, n, f, m (matriz), geo:[…] }]
function colocarFavoritos({ zB, b1, b2, ax0, ax1 }) {
  const out = [], frente = zB + 0.238, por = (id) => FAVORITOS.find((f) => f.id === id);
  const pon = (it, n, f, x, y, z, o = {}) => out.push({ it, n, f, m: matriz({ x, y, z, ...o }) });
  let x = ax0 + 0.024 + 0.055;                              // tras el sujetalibros
  const fila = [['clan-malkavian', 1], ['invariantes', 1], ['ultima-respuesta', 1], ['ultima-humanidad', 1], ['monster', 1], ['monster', 2], ['monster', 3], ['20th-century-boys', 1], ['20th-century-boys', 2], ['20th-century-boys', 3], ['dragon-ball', 1], ['dragon-ball', 2]];
  fila.forEach(([id, n], i) => { const f = FORMATO[id], incl = i === fila.length - 1 ? 0.13 : 0; pon(por(id), n, f, x + f.w / 2 + (incl ? 0.012 : 0), b1 + f.h / 2 + (incl ? 0.001 : 0), frente - f.d / 2 - (i % 3) * 0.003, { rz: incl }); x += f.w + 0.0012 + (incl ? 0.03 : 0); });
  const finLibros = x; x = ax0 + (ax1 - ax0) * 0.52;
  FAVORITOS.filter(esBlu).forEach((it, i) => { const f = FORMATO_BLU, incl = i === 4 ? 0.2 : 0; pon(it, 1, f, x + f.w / 2 + (incl ? 0.02 : 0), b1 + f.h / 2 + (incl ? 0.001 : 0), frente - f.d / 2, { rz: incl }); x += f.w + 0.001; });
  pon(por('windward'), 1, FORMATO.windward, ax0 + 0.21, b2 + FORMATO.windward.h / 2, zB + 0.155, { ry: 0.03 });
  pon(por('cryptid'), 1, FORMATO.cryptid, ax0 + 0.2, b2 + FORMATO.windward.h + FORMATO.cryptid.h / 2 + 0.0005, zB + 0.17, { ry: -0.09 });
  return { lista: out, finLibros, finBlu: x };
}

/* ------------------------------------------------------------------------------------------------
   Vapor, motas de polvo y sombras de contacto
   ------------------------------------------------------------------------------------------------ */
const VAPOR_FRAG = /* glsl */`
uniform float uTiempo, uFuerza; uniform vec3 uCol; varying vec2 vUv;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 uv = clamp(vUv, 0.0, 1.0); float t = uTiempo, y = uv.y; vec2 p = uv; p.x += (n(vec2(y * 2.2 - t * 0.28, 3.0)) - 0.5) * 0.75 * y;
  float a = 0.0; for (int i = 0; i < 2; i++) { float s = float(i); float cx = 0.5 + (s - 0.5) * 0.22 + (n(vec2(y * 3.1 - t * 0.42 + s * 9.0, s * 5.0)) - 0.5) * 0.34 * (0.25 + y); float q = (p.x - cx) / mix(0.05, 0.2, y); a += exp(-q * q) * (0.45 + 0.75 * n(vec2(p.x * 5.0, y * 3.4 - t * 0.75 + s * 7.0))); }
  a *= smoothstep(0.0, 0.16, y) * pow(1.0 - y, 1.5) * smoothstep(0.0, 0.12, uv.x) * (1.0 - smoothstep(0.88, 1.0, uv.x));
  gl_FragColor = vec4(uCol, a * uFuerza);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const UV_VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
function crearVapor(w, h, fuerza) {
  const m = new THREE.ShaderMaterial({ name: 'camarote:vapor', vertexShader: UV_VERT, fragmentShader: VAPOR_FRAG, uniforms: { uTiempo: { value: 0 }, uFuerza: { value: fuerza }, uCol: { value: new THREE.Color(0.86, 0.8, 0.95) } }, transparent: true, depthWrite: false });
  const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2, 0); const o = new THREE.Mesh(g, m); o.renderOrder = 5; return o;
}
function crearPolvo(n, caja, foco) {
  const R = rng(99), p = new Float32Array(n * 3), s = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { p[i * 3] = lerp(caja[0], caja[1], R()); p[i * 3 + 1] = lerp(caja[2], caja[3], R()); p[i * 3 + 2] = lerp(caja[4], caja[5], R()); s[i * 4] = R() * TAU; s[i * 4 + 1] = 0.3 + R(); s[i * 4 + 2] = 0.5 + R() * 0.8; s[i * 4 + 3] = R(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 4));
  const m = new THREE.ShaderMaterial({
    name: 'camarote:polvo',
    uniforms: { uTiempo: { value: 0 }, uAlto: { value: 720 }, uFuerza: { value: 1 }, uFoco: { value: foco } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 aS; uniform float uTiempo, uAlto; uniform vec3 uFoco; varying float vA;
      void main() { vec3 p = position + vec3(sin(uTiempo * 0.11 * aS.y + aS.x), sin(uTiempo * 0.07 * aS.y + aS.x * 2.0) * 0.6, cos(uTiempo * 0.09 * aS.y + aS.x * 1.3)) * 0.22;
        vec4 v = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; float d = max(0.2, -v.z), f = distance(p, uFoco) / 1.3; gl_PointSize = clamp(0.0042 * aS.z * uAlto / d, 1.0, 9.0);
        vA = (0.35 + 0.65 * exp(-f * f)) * (0.55 + 0.45 * sin(uTiempo * 0.6 * aS.y + aS.x * 5.0)) * smoothstep(0.25, 0.8, d) * (1.0 - smoothstep(2.5, 6.0, d)); }`,
    fragmentShader: `uniform float uFuerza; varying float vA; void main() { float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(0.86, 0.76, 1.0), (1.0 - smoothstep(0.05, 0.5, r)) * vA * 0.3 * uFuerza);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 6; return o;
}
function geoSombras(lista) {
  const n = lista.length, p = new Float32Array(n * 12), u = new Float32Array(n * 8), a = new Float32Array(n * 16), idx = new Uint16Array(n * 6);
  lista.forEach(([x, y, z, rx, rz, f], i) => { [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], k) => { p.set([x + sx * rx, y, z + sz * rz], (i * 4 + k) * 3); u.set([sx * 0.5 + 0.5, sz * 0.5 + 0.5], (i * 4 + k) * 2); a.set([1, 1, 1, f], (i * 4 + k) * 4); }); const b = i * 4; idx.set([b, b + 2, b + 1, b + 1, b + 2, b + 3], i * 6); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setAttribute('color', new THREE.BufferAttribute(a, 4)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}

/* ------------------------------------------------------------------------------------------------
   d20: cada cara lleva su número en el atlas; `caraArriba` da el giro para que quede una cara hacia arriba.
   ------------------------------------------------------------------------------------------------ */
function crearD20(r, atlas) {
  const ico = new THREE.IcosahedronGeometry(r, 0), P = ico.attributes.position, n = P.count / 3, uv = new Float32Array(n * 6), normales = [], giros = [];
  // reparto de números como en un d20 real: las caras opuestas suman 21
  const N = []; for (let f = 0; f < n; f++) { const a = new THREE.Vector3().fromBufferAttribute(P, f * 3), b = new THREE.Vector3().fromBufferAttribute(P, f * 3 + 1), c = new THREE.Vector3().fromBufferAttribute(P, f * 3 + 2); N.push(a.add(b).add(c).normalize()); }
  const num = new Array(n).fill(0); let k = 1; const orden = [0, 7, 13, 4, 18, 9, 2, 15, 6, 11, 1, 3, 5, 8, 10, 12, 14, 16, 17, 19];
  for (const f of orden) { if (num[f]) continue; const o = N.findIndex((v) => v.dot(N[f]) < -0.99), v = k % 2 ? k : 21 - k; num[f] = v; num[o] = 21 - v; k++; }
  const celdas = Array.from({ length: 20 }, (_, i) => atlas.pon(64, 64, (c) => {
    const g = c.getContext('2d'); g.fillStyle = '#5b2a8c'; g.fillRect(0, 0, 64, 64); const gr = g.createRadialGradient(32, 38, 2, 32, 38, 44); gr.addColorStop(0, 'rgba(190,120,255,.45)'); gr.addColorStop(1, 'rgba(30,5,60,.55)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#ffe9b8'; g.textAlign = 'center'; g.font = `700 ${i + 1 > 9 ? 22 : 25}px ${FONT_D}`; g.fillText(String(i + 1), 32, 47); if (i + 1 === 6 || i + 1 === 9) g.fillRect(24, 51, 16, 2.4);
  }));
  for (let f = 0; f < n; f++) {
    const [u0, v0, u1, v1] = atlas.uv(celdas[num[f] - 1]); [[0.5, 0.97], [0.03, 0.12], [0.97, 0.12]].forEach(([a, b], i) => uv.set([lerp(u0, u1, a), lerp(v0, v1, b)], (f * 3 + i) * 2));
    normales.push(N[f]); const q = new THREE.Quaternion().setFromUnitVectors(N[f], UP); giros[num[f]] = q;
  }
  ico.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return { geo: ico, giro: (v) => giros[v] };
}
/* ------------------------------------------------------------------------------------------------
   Puerta y luz de techo propias: solo cuando el camarote va suelto (la demo). En la nave ya existen.
   ------------------------------------------------------------------------------------------------ */
function construirConcha({ T, M, S }) {
  const { zF, yT, hueco } = S, y = 2.3;
  T.caja(M.madera, [-hueco, hueco], [y, yT], [zF - 0.05, zF], { color: NOGAL_OSC, paso: 0.22 });
  T.caja(M.satin, [-1.1, 1.1], [2.4, 2.66], [zF - 0.075, zF - 0.045], { color: 0x221a36, r: 0.02, seg: 2, paso: 0.4, ocl: false });
  for (const s of [-1, 1]) {
    T.caja(M.satin, s < 0 ? [-hueco, -0.006] : [0.006, hueco], [0.01, y], [zF - 0.04, zF - 0.005], { color: 0x4a3f6a, r: 0.012, seg: 2, paso: 0.2, ocl: false });
    for (const [y0, y1] of [[0.14, 0.86], [1.0, 2.16]]) T.caja(M.satin, s < 0 ? [-hueco + 0.14, -0.16] : [0.16, hueco - 0.14], [y0, y1], [zF - 0.05, zF - 0.03], { color: 0x5b4f80, r: 0.016, seg: 2, paso: 0.2, ocl: false });
    T.caja(M.neonTiras, s < 0 ? [-0.075, -0.05] : [0.05, 0.075], [0.5, 1.8], [zF - 0.048, zF - 0.038], { ocl: false, r: 0, paso: 9 });
  }
  T.tira(G_TIRAS, [0, 0.5, zF - 0.12], [0, 1.8, zF - 0.12], 0.09, { alcance: 1.8, n: [0, 0, -1] });
  T.ocluye(0, 1.15, zF + 0.05, hueco, 1.15, 0.05);
}
function pintarRotulo(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height; g.fillStyle = '#1b1430'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#e0a8ff'; g.textAlign = 'center'; const s = textoAjustado(g, 'CAMAROTE DEL CAPITÁN', w * 0.86, h * 0.46, 700, FONT_D, 12); g.font = `700 ${s}px ${FONT_D}`; g.shadowColor = '#b06bff'; g.shadowBlur = h * 0.16; g.fillText('CAMAROTE DEL CAPITÁN', w / 2, h * 0.65);
}

/* ------------------------------------------------------------------------------------------------
   Papeles clavados, cuadros y pegatinas: reserva los recortes del atlas y coloca las piezas en el taller
   ------------------------------------------------------------------------------------------------ */
function colocarPapeles({ T, M, S, atlas, layout, concha }) {
  const PX = 640, pintores = { thalassa: pintarThalassa, ruta: pintarRuta, plano: (c) => pintarPlano(c, layout), gelida: conMarco(0.075, '#e9e2d6', pintarGelida), izaro: conMarco(0.07, '#3b2a22', pintarIzaro) };
  for (const c of S.cuadros) { c.r = atlas.pon(c.w * PX, c.h * PX, pintores[c.id]); T.pon(M.papel, geoLamina(c.w, c.h, atlas.uv(c.r), { seg: 9, z: 0.012 }), c.m); }
  // corcho: pósits reales de la Kallax, fotos, la lista de antes de dormir y el hilo rojo
  const C = S.corcho, z0 = C.z + 0.0135, k = C.w / 1.3, chincheta = (x, y, col) => T.pon(M.satin, new THREE.SphereGeometry(0.0062, 10, 8), { x, y, z: z0 + 0.0105, s: [1, 1, 0.8] }, { color: col });
  const hoja = (r, w, h, x, y, giro, curva, col, alto = 0.42) => { const px = C.x + x * k, py = C.y + y; T.pon(M.papel, geoLamina(w, h, atlas.uv(r), { seg: 4, segV: 5, z: 0.0015, curva }), { x: px, y: py, z: z0, rz: giro }); const d = h * alto; chincheta(px - Math.sin(giro) * d, py + Math.cos(giro) * d, col); return [px - Math.sin(giro) * d, py + Math.cos(giro) * d, z0 + 0.013]; };
  const sitios = [[-0.535, 0.185, 0.06], [-0.395, 0.2, -0.05], [-0.25, 0.18, 0.03], [-0.475, 0.035, -0.07], [-0.33, 0.045, 0.05], [-0.19, 0.03, -0.03], [-0.4, -0.12, 0.08]];
  const cols = [0xd8405a, 0x3f8f8b, 0xf0c04a, 0x8a5fd0], cab = POSITS.map((p, i) => hoja(atlas.pon(196, 196, (c) => pintarPosit(c, p, i)), 0.112, 0.112, ...sitios[i], 0.012 + (i % 3) * 0.004, cols[i % 4]));
  const fotos = [['La botadura', pintarNaveFoto, 0.02, 0.13, -0.08], ['Thalassa, primera vuelta', pintarThalassa, 0.2, 0.165, 0.06], ['Gélida, por Errante', pintarGelida, 0.12, -0.06, 0.04]];
  const cf = fotos.map(([t, f, x, y, g], i) => hoja(atlas.pon(230, 270, pintarPolaroid(t, f)), 0.128, 0.15, x, y, g, 0.005, cols[(i + 2) % 4], 0.45));
  const cn = hoja(atlas.pon(230, 270, pintarNota), 0.2, 0.235, 0.46, 0.075, -0.035, 0.01, 0xd8405a, 0.46);
  const hilo = (a, b, caida) => T.pon(M.mate, geoTubo([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - caida, a[2] + 0.004], b], 0.0011, { seg: 10, lados: 4 }), {}, { color: 0xc0283f });
  hilo(cab[1], cab[2], 0.006); hilo(cab[2], cf[0], 0.012); hilo(cf[0], cf[1], 0.008); hilo(cf[1], cn, 0.018); hilo(cab[6], cf[2], 0.02); hilo(cf[2], cf[0], 0.004);
  // pegatinas del baúl
  if (S.P.baul) RUTA.slice(0, 6).forEach(([n, col], i) => {
    const r = atlas.pon(180, 180, pintarPegatina(n, col, i)), [u0, v0, u1, v1] = atlas.uv(r), rad = 0.055 + (i % 3) * 0.007, g = new THREE.CircleGeometry(rad, 26), arriba = i > 3;
    g.attributes.uv.array.forEach((v, j, a) => { a[j] = j % 2 ? lerp(v0, v1, v) : lerp(u0, u1, v); });
    const b = S.P.baul; T.pon(M.papel, g, arriba ? { x: b.x + (i === 4 ? -0.08 : 0.07), y: 0.5015, z: b.z + (i === 4 ? -0.1 : 0.12), rx: -Math.PI / 2, rz: 1.2 + i, orden: 'YXZ', ry: -Math.PI / 2 } : { x: b.x0 - 0.0015, y: [0.24, 0.17, 0.27, 0.16][i], z: b.z + [-0.17, 0.0, 0.13, -0.04][i] + (i === 3 ? 0.27 : 0), ry: -Math.PI / 2, rz: [0.2, -0.3, 0.1, 0.4][i], orden: 'YXZ' });
  });
  if (S.P.foto) { const f = S.P.foto, r = atlas.pon(230, 173, pintarSputnik); T.pon(M.papel, geoLamina(f.w, f.h, atlas.uv(r), { seg: 3, z: 0.0025 }), { x: f.x, y: f.y, z: f.z, rx: f.rx, ry: f.ry }); }
  if (concha) { const r = atlas.pon(640, 74, pintarRotulo); T.pon(M.papel, geoLamina(2.1, 0.225, atlas.uv(r), { seg: 12, segV: 2 }), { x: 0, y: 2.53, z: S.zF - 0.0765, ry: Math.PI }); }
}

// Atributos de luz fijos para piezas sueltas que no se hornean
function vestir(g, luzG = [0.3, 0.6, 0.1, 0.2], somb = [1, 0.8], color = null) {
  const n = g.attributes.position.count, c = new Float32Array(n * 3), l = new Float32Array(n * 4), s = new Float32Array(n * 2); _c.set(color ?? 0xffffff);
  for (let i = 0; i < n; i++) { c.set([_c.r, _c.g, _c.b], i * 3); l.set(luzG, i * 4); s.set(somb, i * 2); }
  if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aLuz', new THREE.BufferAttribute(l, 4)); g.setAttribute('aSomb', new THREE.BufferAttribute(s, 2)); return g;
}
const mediaLuz = (g) => { const l = g.attributes.aLuz, s = g.attributes.aSomb, m = [0, 0, 0, 0], q = [0, 0], n = l.count; for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) m[k] += l.array[i * 4 + k] / n; q[0] += s.array[i * 2] / n; q[1] += s.array[i * 2 + 1] / n; } return [m, q]; };

/* ------------------------------------------------------------------------------------------------
   Interfaz: fichas, avisos, pista, píldora, sueño y párpados. Texto y botones, sin dependencias.
   ------------------------------------------------------------------------------------------------ */
let _css = null, _cssN = 0;
class Interfaz {
  constructor({ raiz, aviso = null, pildora = null }) {
    if (!_cssN++) { _css = document.createElement('style'); _css.textContent = CSS; document.head.append(_css); }
    this.avisoFuera = aviso; this.pildoraFuera = pildora; this.raiz = raiz;
    this.ui = this.nodo('div', 'cmr-ui', raiz); this.ficha = this.nodo('section', 'cmr-ficha', this.ui); this.ficha.setAttribute('role', 'dialog'); this.ficha.setAttribute('aria-live', 'polite'); this.ficha.inert = true;
    this.avisoN = this.nodo('div', 'cmr-aviso', this.ui); this.avisoN.setAttribute('role', 'status'); this.pistaN = this.nodo('div', 'cmr-pista', this.ui); this.pildoraN = this.nodo('div', 'cmr-pildora', this.ui);
    this.parpados = this.nodo('div', 'cmr-parpados', raiz); this.parpados.innerHTML = '<i></i><i></i>'; this.parpados.setAttribute('aria-hidden', 'true');
    this.sueno = this.nodo('div', 'cmr-sueno', raiz); this.lienzo = this.nodo('canvas', '', this.sueno); this.frases = this.nodo('div', 'cmr-sueno-txt', this.sueno); this.frases.setAttribute('aria-live', 'polite'); this.saltarN = this.nodo('div', 'cmr-sueno-saltar', this.sueno);
    this.tAviso = 0;
  }
  nodo(t, c, p) { const n = document.createElement(t); if (c) n.className = c; p.append(n); return n; }
  aviso(texto, { icono = '', ms = 3600 } = {}) {
    if (this.avisoFuera) return this.avisoFuera(texto, { icono, ms });
    this.avisoN.textContent = (icono ? icono + '  ' : '') + texto; this.avisoN.classList.add('cmr-on'); clearTimeout(this.tAviso); this.tAviso = setTimeout(() => this.avisoN.classList.remove('cmr-on'), ms);
  }
  // pista fija arriba; `accion` es una función (un botón) o una lista de [texto, función]: en táctil no hay tecla E
  pista(texto, accion = null, boton = 'Volver') {
    if (!texto) { this.pistaN.classList.remove('cmr-on'); this.pistaN.inert = true; return; }
    this.pistaN.inert = false; this.pistaN.innerHTML = ''; const s = document.createElement('span'); s.textContent = texto; this.pistaN.append(s);
    for (const [t, f] of Array.isArray(accion) ? accion : accion ? [[boton, accion]] : []) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.addEventListener('click', (e) => { e.stopPropagation(); f(); }); this.pistaN.append(b); }
    this.pistaN.classList.add('cmr-on');
  }
  verFicha(html, acciones = []) {
    this.ficha.innerHTML = html; const f = document.createElement('div'); f.className = 'cmr-btns';
    for (const [t, fn] of acciones) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); f.append(b); }
    this.ficha.append(f); this.ficha.inert = false; this.ficha.scrollTop = 0; void this.ficha.offsetWidth; this.ficha.classList.add('cmr-on'); this.ui.classList.add('cmr-conficha');
  }
  cerrarFicha() { this.ficha.classList.remove('cmr-on'); this.ficha.inert = true; this.ui.classList.remove('cmr-conficha'); }
  pildora(texto, ms) {
    if (this.pildoraFuera) { const n = document.createElement('span'); n.className = 'cmr-pil'; n.textContent = texto; const quitar = this.pildoraFuera('descansado', n); this._q?.(); clearTimeout(this.tPil); this._q = typeof quitar === 'function' ? quitar : null; this.tPil = setTimeout(() => { this._q?.(); this._q = null; }, ms); return; }
    this.pildoraN.textContent = texto; this.pildoraN.classList.add('cmr-on'); clearTimeout(this.tPil); this.tPil = setTimeout(() => this.pildoraN.classList.remove('cmr-on'), ms);
  }
  // quita de golpe pista, ficha, párpados y sueño (si alguien se lleva al capitán a medias)
  despejar() { this.pista(null); this.cerrarFicha(); this.parpados.className = 'cmr-parpados'; this.sueno.className = 'cmr-sueno'; }
  dispose() { clearTimeout(this.tAviso); clearTimeout(this.tPil); this._q?.(); this.ui.remove(); this.parpados.remove(); this.sueno.remove(); if (!--_cssN) { _css.remove(); _css = null; quitarLetraAMano(); } }
}
/* ------------------------------------------------------------------------------------------------
   init(escena, sitio, opciones) → camarote
   ------------------------------------------------------------------------------------------------ */
const COLOR_LUZ = [[0.70, 0.40, 1.0], [1.0, 0.69, 0.4], [1.0, 0.82, 0.6], [0.55, 0.62, 1.0]];
// Tres ambientes de luz. `techo` es el factor de la luz de techo de la sala (la pone la nave).
export const LUCES = [
  { id: 'penumbra', nombre: 'Penumbra', niveles: [1.45, 2.45, 1.3, 1.9], techo: 0.12 },
  { id: 'lectura', nombre: 'Luz de lectura', niveles: [0.9, 3.9, 1.6, 1.7], techo: 0.75 },
  { id: 'estrellas', nombre: 'Solo las estrellas', niveles: [0.16, 0.05, 0, 2.6], techo: 0 },
];
const PLANETAS = [[[0.35, 0.62, 1.0], 0.2, 0], [[1.0, 0.55, 0.34], 0.13, 0], [[0.78, 0.56, 1.0], 0.26, 1], [[0.62, 0.9, 1.0], 0.16, 0], [[1.0, 0.78, 0.46], 0.22, 1], [[0.5, 0.95, 0.68], 0.12, 0]];

function normalizarSitio(s, o) {
  if (s && s.x0 !== undefined && s.x1 !== undefined) return { x: (s.x0 + s.x1) / 2, y: s.y ?? 0, z: (s.z0 + s.z1) / 2, W: s.x1 - s.x0, D: s.z1 - s.z0, H: s.height ?? 3, ry: s.rotationY ?? 0 };
  const p = s?.origin || s?.position || s || {};
  return { x: p.x ?? 0, y: p.y ?? 0, z: p.z ?? 0, W: s?.width ?? 9, D: s?.depth ?? 7.5, H: s?.height ?? 3, ry: s?.rotationY ?? 0 };
}

export function init(escena, sitio = {}, opciones = {}) {
  const o = {
    calidad: 'alta', shell: true, camera: null, renderer: null, layout: null, ordenador: null, audio: null, raiz: document.body,
    ojos: 1.65, radio: 12, alcance: 2.5, tactil: matchMedia?.('(pointer: coarse)').matches ?? false, quieto: matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
    fuentes: true, sincrono: false, semilla: 7,
    suspender: null, reanudar: null, alTecho: null, irASala: null, aviso: null, pildora: null, emitir: null, progreso: null, sentado: null, ...opciones,
  };
  const s = normalizarSitio(sitio, o), W = Math.max(5.4, s.W), D = Math.max(4.4, s.D), H = s.H;
  const grupo = new THREE.Group(); grupo.name = 'camarote'; grupo.position.set(s.x, s.y, s.z); grupo.rotation.y = s.ry; grupo.visible = false; grupo.userData.sala = 'camarote'; escena.add(grupo); grupo.updateMatrixWorld(true);
  const aMundo = grupo.matrixWorld.clone(), aLocal = aMundo.clone().invert(), giroQ = new THREE.Quaternion().setFromAxisAngle(UP, s.ry);
  const oyentes = new Map(), emitir = (ev, d) => { oyentes.get(ev)?.forEach((f) => { try { f(d); } catch (e) { console.error(e); } }); try { o.emitir?.(ev, d); } catch (e) { console.error(e); } };
  const ui = new Interfaz({ raiz: o.raiz, aviso: o.aviso, pildora: o.pildora });
  const U = crearUniformes(), objetivos = [], tirar = [];
  let mat, M, T, S, papel, atlasFav, favs = [], manta, ojos = [], taza, dado, vapor, polvo, pantalla, term = null, texTerm = null, mano = null, mallas = [], geoFav = null, posFav = null;
  let vivo = true, montado = false, t = 0, jugador = null, modo = 'libre', guion = null, saltar = false, actual = null, sonidos = null, ambiente = 0, amortigua = 1, amortiguaObj = 1, flexoOn = true, techoUlt = -1, calidad = o.calidad, cerca = false, tapado = false, ultimoSueno = null, descansos = 0;
  const nivel = [0, 0, 0, 0], colores = COLOR_LUZ.map((c) => new THREE.Vector3(...c)), planeta = { t: -9, dur: 0, sig: 5, cfg: null, vis: 0, col: new THREE.Vector3() }, aire = { v: 1 }, opalia = { v: 0.012 }, reflejo = { value: 1 };
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e1 = new THREE.Euler(0, 0, 0, 'YXZ'), m1 = new THREE.Matrix4();
  const colliders = [];

  /* ================================================================ montaje (por tandas) */
  function* montar() {
    mat = crearMateriales(U, { calidad }); M = mat.M; yield 0.12;
    const R = rng(o.semilla), esc = calidad === 'baja' ? 0.5 : 1; T = new Taller(R);
    papel = new Atlas(2048, 2176, esc); atlasFav = new Atlas(4096, 1288, calidad === 'alta' ? 0.625 : 0.4); atlasFav.t = mat.T(atlasFav.c, { aniso: 8 }); papel.t = mat.T(papel.c, { aniso: 8 }); yield;
    mat.std('papel', { map: papel.t, roughness: 0.82 }); mat.std('ceramica', { map: papel.t, roughness: 0.3 }, { brillos: true, refl: 0.5 }); mat.std('favoritos', { map: atlasFav.t, roughness: 0.55 }, { brillos: true, refl: 0.12 }); mat.std('enMano', { map: atlasFav.t, roughness: 0.52 }, { brillos: true, refl: 0.15 }); mat.std('cafe', { roughness: 0.07 }, { brillos: true, refl: 1.1 });
    S = yield* construirSala({ T, M, R, W, D, H, calidad, medio: calidad !== 'alta' }); yield 0.2;
    S.refleja.forEach(([a, b, r], i) => { v1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); U.uRefA.value[i].set(...a, r); U.uRefB.value[i].set(v1.x, v1.y, v1.z, v1.lengthSq()); });
    if (o.shell) construirConcha({ T, M, S });
    colocarPapeles({ T, M, S, atlas: papel, layout: o.layout, concha: o.shell }); yield;
    // favoritos en la balda: van fundidos en una malla y se «sacan» al cogerlos
    const col = colocarFavoritos(S); let vert = 0;
    for (const f of col.lista) {
      const w = esTomo(f.it) ? 256 : 512, r = atlasFav.pon(w, 640, (c) => { const g = c.getContext('2d'); g.drawImage(lienzoFavorito(f.it, f.n, c.width / w), 0, 0, c.width, c.height); }), geo = geoFavorito(f.it, f.f), R4 = atlasFav.uv(r);
      f.ini = vert; for (const g of geo) { T.pon(M.favoritos, g, f.m, { uv: (u, v) => [lerp(R4[0], R4[2], u), lerp(R4[1], R4[3], v)] }); vert += g.attributes.position.count; } f.fin = vert;
      const c = v1.setFromMatrixPosition(f.m); T.ocluye(c.x, c.y, c.z, f.f.w / 2, f.f.h / 2 - 0.004, f.f.d / 2); favs.push(f);
    }
    { const y = S.b1, z = S.zB + 0.17, xi = S.ax0 + 0.024 + 0.05, xd = col.finLibros + 0.006, xb = col.finBlu + 0.03; for (const [x, k] of [[xi, 1], [xd, -1], [xb, -1]]) { T.caja(M.metal, k > 0 ? [x - 0.003, x] : [x, x + 0.003], [y, y + 0.14], [z - 0.055, z + 0.055], { color: LATON, r: 0.001, paso: 1, ocl: false }); T.pon(M.metal, new THREE.TorusGeometry(0.036, 0.0045, 8, 26, Math.PI), { x: x - k * 0.002, y: y + 0.002, z, ry: Math.PI / 2 }, { color: LATON }); } }
    T.mancha(S.ax0 + 0.21, S.b2 + 0.0008, S.zB + 0.155, 0.2, 0.17, 0.6);
    // taza, dado
    const etq = papel.pon(480, 128, pintarEtiquetaTaza), dd = crearD20(0.024, papel); yield 0.24;
    // luz de techo de la sala: muestras del panel para la sombra
    T.techo = { M: [], ocl: T.ocl }; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) T.techo.M.push([i * 0.4, H - 0.1, j * 0.4]);
    T.preparar(); yield 0.36;
    const geos = [], lotes = [...T.lotes]; let tot = 0, hecho = 0; for (const [, p] of lotes) for (const q of p) tot += q.geo.attributes.position.count;
    for (const [m, piezas] of lotes) {
      const g = yield* T.unirPorPartes(piezas), n = g.attributes.position.count; if (!m.isMeshBasicMaterial) { const h = T.hornear(g); let i = 0; while (!h.next().done) yield 0.36 + 0.5 * (hecho + Math.min(n, ++i * 500)) / tot; geos.push(g); } hecho += n;
      const malla = new THREE.Mesh(g, m); malla.name = m.name; malla.matrixAutoUpdate = false; malla.onBeforeRender = alPintar; grupo.add(malla); mallas.push(malla); if (m === M.favoritos) { geoFav = g; posFav = g.attributes.position.array.slice(); }
      yield 0.36 + 0.5 * hecho / tot;
    }
    // el rebote tarda, y en calidad baja no se calcula al cargar. Al guardar la luz para la nave sí (humo/hornear.cjs): leerla cuesta lo mismo con él que sin él
    if (calidad !== 'baja' || globalThis.MALKEVNIA_HORNO_NOTA) { const r = T.rebote(geos); while (!r.next().done) yield 0.88; }
    // sombras de contacto
    { const c = lienzo(64, 64); pintarSombra(c); const m = new THREE.MeshBasicMaterial({ map: mat.T(c), transparent: true, depthWrite: false, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.name = 'camarote:sombras'; M.sombras = m; const malla = new THREE.Mesh(geoSombras(T.sombras), m); malla.renderOrder = 1; malla.matrixAutoUpdate = false; grupo.add(malla); }
    yield 0.9;
    /* ---- manta: se pone como quedó al dejarla caer; si la sala no mide lo de siempre, se deja caer ahora ---- */
    { const c = S.cama, frente = S.zA + 0.034, nx = calidad === 'baja' ? 24 : 34, nz = calidad === 'baja' ? 24 : 36;
      manta = new Manta({ nx, nz, x0: -0.3, x1: 1.185, z0: S.zP + 0.03, z1: S.zA + 0.36, y: c.y1 + 0.06, iter: calidad === 'alta' ? 7 : 5, colchon: { x0: c.x0, x1: c.x1 + 0.03, z0: c.z0 - 0.1, z1: frente, y1: c.y1 }, almohada: S.almo, paredZ: S.zP, paredX: c.x0, paredX1: 1.212, holgura: 1.07, material: M.manta, R }); yield;
      const uv = manta.geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.485 / 0.46, uv.getY(i) * 1.75 / 0.46);
      vestir(manta.geo); manta.mesh.onBeforeRender = alPintar; manta.mesh.name = 'camarote:manta';
      if (!manta.posar(POSO[`${W}x${D}x${H}:${nx}x${nz}`])) { for (let i = 0; i < 150; i++) { manta.paso(1 / 60); if (i % 6 === 5) yield 0.9 + 0.05 * i / 150; } manta.pinta(); } manta.fijarReposo(); yield;
      const h = T.hornear(manta.geo, { sesgo: 0.02 }); while (!h.next().done) yield 0.955; geos.push(manta.geo); grupo.add(manta.mesh); }
    /* ---- ojos de buey ---- */
    const N = v1.set(0, 0, 1).applyQuaternion(giroQ).clone(), D1 = new THREE.Vector3(1, 0, 0).applyQuaternion(giroQ), flujo = D1.clone().negate();
    const ojo = (q, capas, vel) => {
      const m = new THREE.ShaderMaterial({ vertexShader: OJO_VERT, fragmentShader: OJO_FRAG, defines: calidad === 'baja' ? { CAPAS: 2 } : { CAPAS: capas, NEBULOSA: 1 }, uniforms: { uCero: { value: 0 }, uTime: { value: 0 }, uRadius: { value: q.r }, uBright: { value: 1.25 }, uSpeed: { value: vel }, uCenter: { value: new THREE.Vector3(q.x, q.y, q.z).applyMatrix4(aMundo) }, uRight: { value: D1.clone() }, uUp: { value: UP.clone() }, uNormal: { value: N.clone() }, uFlow: { value: flujo }, uTint: { value: new THREE.Vector3(0.5, 0.36, 0.9) }, uPlanetDir: { value: N.clone().negate() }, uPlanetCol: { value: new THREE.Vector3(1, 1, 1) }, uSun: { value: N.clone() }, uPlanetR: { value: 0.2 }, uPlanetVis: { value: 0 }, uRing: { value: 0 } } });
      m.name = 'camarote:ojo'; const malla = new THREE.Mesh(new THREE.CircleGeometry(q.r, 64), m); malla.position.set(q.x, q.y, q.z); malla.name = 'camarote:ojo-de-buey'; grupo.add(malla); ojos.push(m); return m;
    };
    ojo(S.ojo, 4, 0.9); if (S.ojo2) { if (ojos.length) ojo(S.ojo2, 3, 0.9); } yield;
    /* ---- pantalla de la terminal ---- */
    { const p = S.pant, g = geoParam(16, 10, (u, v) => { const x = u * 2 - 1, y = v * 2 - 1; return [x * p.w / 2, y * p.h / 2, 0.012 * (1 - x * x) * (1 - y * y)]; }), reposo = lienzo(512, 320);
      const pintaReposo = () => { const c = reposo.getContext('2d'); c.fillStyle = '#0a0614'; c.fillRect(0, 0, 512, 320); c.fillStyle = '#d2c0ff'; c.font = `700 30px ${FONT_D}`; c.textAlign = 'center'; c.fillText('LA MALKEVNIA', 256, 140); c.fillStyle = '#ff9be6'; c.font = `500 17px ${FONT_M}`; c.fillText('camarote · todo en calma', 256, 180); };
      pintaReposo(); tirar.push(pintaReposo); texTerm = mat.T(reposo, { aniso: 4 });
      const m = new THREE.MeshBasicMaterial({ map: texTerm, toneMapped: false }); m.color.setScalar(0.92); m.name = 'camarote:pantalla'; M.pantalla = m;
      m.onBeforeCompile = (sh) => { sh.uniforms.uReflejo = reflejo; sh.fragmentShader = 'uniform float uReflejo;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{ vec2 q = vMapUv * 2.0 - 1.0; diffuseColor.rgb *= 1.0 - 0.42 * pow(max(abs(q.x), abs(q.y)), 6.0); diffuseColor.rgb += vec3(0.034, 0.026, 0.066) * uReflejo * (1.0 - smoothstep(0.0, 0.55, abs(q.x * 0.55 + q.y - 0.62))); }'); };
      pantalla = new THREE.Mesh(g, m); pantalla.position.set(p.x, p.y, p.z - 0.012); pantalla.name = 'camarote:pantalla'; grupo.add(pantalla); }
    yield 0.965;
    /* ---- taza, vapor, dado, polvo ---- */
    { const [u0, v0, u1, v1u] = papel.uv(etq), liso = [lerp(u0, u1, 0.47), lerp(v0, v1u, 0.6)], ext = geoParam(40, 5, (u, v) => { const a = -u * TAU, r = lerp(0.0385, 0.0415, smooth(v * 3)); return [Math.cos(a) * r, 0.006 + v * 0.088, Math.sin(a) * r]; }, { uv: (u, v) => [lerp(u0, u1, u), lerp(v0, v1u, v)] });
      const uvLiso = (g) => { const q = g.attributes.uv; for (let i = 0; i < q.count; i++) q.setXY(i, ...liso); return g; }, asa = new THREE.TorusGeometry(0.026, 0.0052, 9, 22, Math.PI * 1.06); asa.scale(0.92, 1.12, 1); asa.rotateZ(-Math.PI * 0.53); asa.translate(0.039, 0.05, 0);
      const cuerpo = T.unir([ext, uvLiso(geoTorno([[0.001, 0.0], [0.034, 0.0], [0.0385, 0.006]], 40)), uvLiso(geoTorno([[0.0415, 0.094], [0.0408, 0.0965], [0.039, 0.0965], [0.0382, 0.094], [0.0365, 0.02], [0.03, 0.008], [0.001, 0.007]], 40)), uvLiso(asa)].map((geo) => ({ geo, col: [1, 1, 1] })));
      const [px, py, pz] = S.P.taza; cuerpo.rotateY(-0.5); const enSala = cuerpo.clone().translate(px, py + 0.004, pz); agotar(T.hornear(enSala)); for (const k of ['aLuz', 'aSomb']) cuerpo.setAttribute(k, enSala.attributes[k]); geos.push(enSala);
      globalThis.MALKEVNIA_HORNO?.guardar?.('camarote', geos);
      const g = new THREE.Group(); g.position.set(px, py + 0.004, pz); const malla = new THREE.Mesh(cuerpo, M.ceramica); malla.onBeforeRender = alPintar; g.add(malla);
      const cafeG = vestir(new THREE.CircleGeometry(0.0378, 30).rotateX(-Math.PI / 2), [0.35, 0.6, 0.25, 0.2], [0.8, 0.5], 0x2a130a), cafe = new THREE.Mesh(cafeG, M.cafe); cafe.onBeforeRender = alPintar; g.add(cafe); grupo.add(g);
      vapor = crearVapor(0.085, 0.2, 0.34); vapor.position.y = 0.09; g.add(vapor); const vapor2 = crearVapor(0.09, 0.2, 0.0); vapor2.position.set(...S.P.hervidor); vapor2.position.x += 0.01; grupo.add(vapor2);
      taza = { g, malla, cafe, nivel: 0.9, calor: 1, base: g.position.clone(), vapor, vapor2, hervor: 0 }; }
    yield;
    { const g = vestir(dd.geo, [0.4, 0.4, 0.6, 0.2], [0.9, 0.5]), malla = new THREE.Mesh(g, M.ceramica); malla.onBeforeRender = alPintar; const y = S.P.dado[1] + 0.0191 + 0.001; malla.position.set(S.P.dado[0], y, S.P.dado[2]); malla.quaternion.copy(dd.giro(20)).premultiply(q1.setFromAxisAngle(UP, 0.7)); grupo.add(malla); dado = { malla, giro: dd.giro, y, t: -1, valor: 20 }; bañarDado(); }
    if (calidad !== 'baja') { polvo = crearPolvo(calidad === 'alta' ? 150 : 70, [S.xL + 0.3, S.xR - 0.3, 0.2, 2.6, S.zB + 0.4, S.zF - 0.3], new THREE.Vector3(0, 1.3, S.zB + 0.9)); grupo.add(polvo); }
    if (o.shell) {      // panel de techo propio, con la misma rejilla que los de la nave
      const c = lienzo(256, 128), g = c.getContext('2d'); g.fillStyle = '#0c0818'; g.fillRect(0, 0, 256, 128);
      for (let i = 0; i < 8; i++) { const x = (i % 4) * 64 + 5, y = (i >> 2) * 64 + 5, d = g.createRadialGradient(x + 27, y + 27, 6, x + 27, y + 27, 44); d.addColorStop(0, '#ffffff'); d.addColorStop(1, '#a99bd0'); g.fillStyle = d; g.fillRect(x, y, 54, 54); }
      M.panel = new THREE.MeshBasicMaterial({ map: textura(c), color: 0xcbb2ff, toneMapped: false }); const p = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.05).rotateX(Math.PI / 2), M.panel); p.position.y = H - 0.035; grupo.add(p);
      M.panelMarco = new THREE.MeshBasicMaterial({ color: 0x120c22 }); const marco = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.03, 1.15), M.panelMarco); marco.position.y = H - 0.017; grupo.add(marco);
    }
    for (const [x0, z0, x1, z1] of S.col) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) { v1.set(x, 0, z).applyMatrix4(aMundo); a = Math.min(a, v1.x); b = Math.min(b, v1.z); c = Math.max(c, v1.x); d = Math.max(d, v1.z); } colliders.push([a, b, c, d]); }
    U.uSalaC.value.set(0, H / 2, 0); U.uSalaH.value.set(W / 2 + 0.1, H / 2 + 0.2, D / 2 + 0.02);
    definirObjetivos(); iluminar(0, true); grupo.traverse((n) => { n.userData.sala = 'camarote'; }); T = Object.assign(T, { lotes: null });
    montado = true; yield 1;
  }

  /* ================================================================ luz */
  let camUlt = null, cuadroUlt = -1;
  // Uniformes que dependen de la cámara: se calculan una vez por cámara y fotograma (vale para WebXR y espejos)
  function alPintar(renderer, _e, camara) {
    const f = renderer.info.render.frame; if (camUlt === camara && cuadroUlt === f) return; camUlt = camara; cuadroUlt = f;
    U.uVistaSala.value.multiplyMatrices(aLocal, camara.matrixWorld);
    const P = S.P, ps = [P.aplique, P.pie || P.aplique, P.flexo, [0, 1.37, S.zP - 0.3]], I = [0.32, 0.75, 0.5, 0.34];
    for (let i = 0; i < 4; i++) { const g = i < 2 ? 1 : i; U.uEspPos.value[i].set(...ps[i]).applyMatrix4(aMundo).applyMatrix4(camara.matrixWorldInverse); U.uEspCol.value[i].copy(U.uLuzCol.value[g]).multiplyScalar(I[i]); }
  }
  function iluminar(cual, ya = false) {
    const i = typeof cual === 'number' ? cual : LUCES.findIndex((l) => l.id === cual); if (i < 0) return; ambiente = i % LUCES.length;
    if (ya) { LUCES[ambiente].niveles.forEach((n, k) => { nivel[k] = n; }); pasoLuz(0, true); }
    return LUCES[ambiente];
  }
  function pasoLuz(dt, ya = false) {
    const L = LUCES[ambiente], k = ya ? 1 : 1 - Math.exp(-dt * 2.6); amortigua += (amortiguaObj - amortigua) * (1 - Math.exp(-dt * 1.5));
    for (let g = 0; g < 4; g++) {
      const am = g === 3 ? lerp(1, amortigua, 0.25) : amortigua, meta = L.niveles[g] * am * (g === 2 && !flexoOn ? 0 : 1); nivel[g] += (meta - nivel[g]) * k;
      const c = U.uLuzCol.value[g].copy(colores[g]); if (g === 3 && planeta.vis > 0) c.lerp(planeta.col, 0.62 * planeta.vis).multiplyScalar(1 + 1.5 * planeta.vis); c.multiplyScalar(nivel[g]);
    }
    const a = nivel[0] / 1.45; M.neonTiras.color.setRGB(0.46, 0.13, 1).multiplyScalar(1.7 * a); M.neonCalida.color.setScalar(Math.min(1.35, nivel[1] / 2.45)); M.neonFlexo.color.setScalar(Math.min(1.2, nivel[2] / 1.3) + 0.02);
    U.uAmb.value = 0.95 * lerp(0.45, 1, amortigua) * (ambiente === 2 ? 0.55 : 1);
    const techo = L.techo * lerp(0.1, 1, amortigua), fin = L.techo * lerp(0.1, 1, amortiguaObj); if (Math.abs(techo - techoUlt) > 0.03 || (Math.abs(techo - fin) < 0.004 && Math.abs(techoUlt - fin) > 0.0041)) { techoUlt = techo; if (M.panel) M.panel.color.setRGB(0.6, 0.45, 1).multiplyScalar(techo * 1.4 + 0.01); o.alTecho?.(techo); }
    // los reflejos siguen a las luces: con todo apagado, el barniz solo devuelve el ojo de buey
    const am = lerp(0.25, 1, amortigua), pesos = [a, nivel[1] / 2.45, 0, 0, lerp(0.3, 1, techo) * am];
    S.refleja.forEach(([, , , g, c], i) => { if (g === G_OJO) U.uRefCol.value[i].copy(U.uLuzCol.value[g]).multiplyScalar(0.42); else U.uRefCol.value[i].set(...c).multiplyScalar(pesos[g]); });
    U.uRefAmb.value.set(1.5, 1.25, 1.8).multiplyScalar(lerp(0.85, 1, techo) * am).add(v3.set(0.09, 0.04, 0.25).multiplyScalar(a));
  }

  /* ================================================================ ojo de buey: planetas que pasan */
  function pasoCielo(dt) {
    for (const m of ojos) m.uniforms.uTime.value = t; opalia.v += (0.012 - opalia.v) * (1 - Math.exp(-dt * 0.55)); if (M.opalia.map) M.opalia.map.offset.x = (M.opalia.map.offset.x - opalia.v * dt + 1) % 1;
    if (planeta.t < 0) { planeta.sig -= dt; if (planeta.sig <= 0) { planeta.cfg = PLANETAS[Math.floor(Math.random() * PLANETAS.length)]; planeta.t = 0; planeta.dur = o.quieto ? 90 : 46; planeta.alto = -0.02 + Math.random() * 0.26; planeta.col.set(...planeta.cfg[0]); for (const m of ojos) { m.uniforms.uPlanetCol.value.copy(planeta.col); m.uniforms.uPlanetR.value = planeta.cfg[1]; m.uniforms.uRing.value = planeta.cfg[2]; } } return; }
    planeta.t += dt; const u = planeta.t / planeta.dur; if (u >= 1) { planeta.t = -1; planeta.sig = 50 + Math.random() * 60; planeta.vis = 0; for (const m of ojos) m.uniforms.uPlanetVis.value = 0; return; }
    const az = lerp(1.25, -1.25, u); planeta.vis = smooth(u / 0.16) * smooth((1 - u) / 0.16);
    v1.set(Math.sin(az) * Math.cos(planeta.alto), Math.sin(planeta.alto), -Math.cos(az) * Math.cos(planeta.alto)).applyQuaternion(giroQ); v2.copy(v1).multiplyScalar(-0.55).add(v3.set(0.62, 0.42, 0.1).applyQuaternion(giroQ)).normalize();
    for (const m of ojos) { m.uniforms.uPlanetDir.value.copy(v1); m.uniforms.uSun.value.copy(v2); m.uniforms.uPlanetVis.value = planeta.vis; }
  }

  /* ================================================================ cámara */
  // Postura en coordenadas de la sala mirando a un punto → { p (mundo), yaw, pitch }
  function postura(px, py, pz, tx, ty, tz) {
    const p = new THREE.Vector3(px, py, pz).applyMatrix4(aMundo), d = new THREE.Vector3(tx, ty, tz).applyMatrix4(aMundo).sub(p).normalize();
    return { p, yaw: Math.atan2(-d.x, -d.z), pitch: Math.asin(clamp(d.y, -1, 1)), roll: 0 };
  }
  const quat = (yaw, pitch, roll = 0, q = new THREE.Quaternion()) => q.setFromEuler(e1.set(pitch, yaw, roll));
  const mandoCamara = { p: new THREE.Vector3(), yaw: 0, pitch: 0, roll: 0, libre: null };
  function sentar(si) { if (jugador) jugador.seated = si; o.sentado?.(si); }
  let suspendido = false; const parar = () => { if (!suspendido) { suspendido = true; o.suspender?.(); } }, seguir = () => { if (suspendido) { suspendido = false; o.reanudar?.(); } };
  // El jugador acompaña a la cámara: así el anfitrión sabe siempre dónde está el capitán (plano, visibilidad por salas…)
  const puesto = { x: 0, z: 0, ok: false };
  function ponerCamara(p, q) { const c = o.camera; if (!c || o.renderer?.xr?.isPresenting) return; c.position.copy(p); c.quaternion.copy(q); c.updateMatrixWorld(); if (jugador && modo !== 'libre') { jugador.x = puesto.x = p.x; jugador.z = puesto.z = p.z; jugador.eye = p.y; puesto.ok = true; } }
  function* viaje(a, dur, { arco = 0, desde = null } = {}) {
    // se interpolan giro, cabeceo y ladeo por separado: así el horizonte no se tuerce a mitad de camino
    const c = o.camera, p0 = desde?.p.clone() ?? c?.position.clone() ?? a.p.clone(), p = new THREE.Vector3(), q = new THREE.Quaternion(); let u = 0;
    if (!desde && c) e1.setFromQuaternion(c.quaternion); const g0 = desde ? [desde.yaw, desde.pitch, desde.roll || 0] : c ? [e1.y, e1.x, e1.z] : [a.yaw, a.pitch, 0], dy = angDiff(g0[0], a.yaw); if (o.quieto) dur = Math.min(dur, 0.35);
    while (u < 1) { u = Math.min(1, u + (yield) / dur); const k = easeIO(u), y = g0[0] + dy * k, x = lerp(g0[1], a.pitch, k); p.lerpVectors(p0, a.p, k); p.y += Math.sin(k * Math.PI) * arco; ponerCamara(p, quat(y, x, lerp(g0[2], a.roll || 0, k), q)); if (jugador) { jugador.yaw = y; jugador.pitch = x; } }
    Object.assign(mandoCamara, { p: a.p, yaw: a.yaw, pitch: a.pitch, roll: a.roll || 0 });
  }
  function* esperar(seg) { let u = 0; while (u < seg && !saltar) { u += yield; sujetarCamara(); } }
  // Mantiene la cámara en su sitio dejando mirar alrededor (con tope) usando el yaw/pitch del jugador
  function sujetarCamara(vaiven = 0) {
    const m = mandoCamara; if (!m.p) return; let y = m.yaw, p = m.pitch;
    if (jugador && m.libre) { const dy = clamp(angDiff(m.yaw, jugador.yaw), -m.libre[0], m.libre[1]), dp = clamp(jugador.pitch - m.pitch, -m.libre[2], m.libre[3]); jugador.yaw = y = m.yaw + dy; jugador.pitch = p = m.pitch + dp; }
    v1.copy(m.p); if (vaiven && !o.quieto) { v1.y += Math.sin(t * 1.25) * 0.005 * vaiven; p += Math.sin(t * 1.25 + 0.6) * 0.004 * vaiven; } ponerCamara(v1, quat(y, p, m.roll, q1));
  }
  // Vuelta a la vista normal de pie
  function* volver(dur = 0.9, sitioLocal = null) {
    if (sitioLocal) v1.set(sitioLocal[0], 0, sitioLocal[1]).applyMatrix4(aMundo); else v1.set(antes?.x ?? o.camera?.position.x ?? 0, 0, antes?.z ?? o.camera?.position.z ?? 0);
    const x = v1.x, z = v1.z, yaw = sitioLocal ? s.ry + (sitioLocal[2] ?? 0) : antes?.yaw ?? mandoCamara.yaw, pitch = sitioLocal ? 0 : antes?.pitch ?? 0;
    yield* viaje({ p: new THREE.Vector3(x, s.y + (antes?.eye ?? o.ojos), z), yaw, pitch, roll: 0 }, dur, { arco: 0 }); if (jugador) { jugador.x = x; jugador.z = z; } soltarJugador();
  }
  function soltarJugador() { if (jugador) jugador.eye = antes?.eye; modo = 'libre'; mandoCamara.libre = null; antes = null; puesto.ok = false; sentar(false); }
  // Algo de fuera se ha llevado al capitán (el plano, un enlace, otro módulo): se suelta todo donde esté, sin mover la cámara
  function liberar() {
    if (modo === 'libre' && !guion) return; const era = modo, sueno = era === 'durmiendo'; try { guion?.return?.(); } catch {} guion = null; saltar = false; destino = null; conViaje = false;
    ui.despejar(); tapado = false; if (sueno) son()?.sueno(false); if (era === 'durmiendo' || era === 'tumbado' || era === 'levantandose') { arropar(false); amortiguaObj = 1; } if (era === 'terminal') { term?.blur?.(); entrada?.blur(); }
    if (mano) { rangoFav(mano.f, true); grupo.remove(mano.malla); mano.malla.geometry.dispose(); mano = null; }
    soltarJugador(); seguir(); if (sueno) emitir('sleep', { phase: 'wake', dream: ultimoSueno });
  }
  let antes = null;
  function ocupar(m) { modo = m; actual = null; antes = { x: jugador?.x, z: jugador?.z, eye: jugador?.eye, yaw: jugador?.yaw ?? 0, pitch: jugador?.pitch ?? 0 }; puesto.ok = false; sentar(true); }
  function correr(g) { saltar = false; guion = g; guion.next(0); }
  const campo = () => { const c = o.camera, f = Math.tan(((c?.fov ?? 72) * Math.PI) / 360); return { v: f, h: f * (c?.aspect ?? innerWidth / innerHeight) }; };
  const estrecho = () => innerWidth <= 640 && innerHeight > 480 || innerWidth / innerHeight < 0.9;

  /* ================================================================ sonido (perezoso: tras un gesto) */
  const son = () => { if (sonidos || !o.audio) return sonidos; try { const a = typeof o.audio === 'function' ? o.audio() : o.audio; sonidos = a ? crearSonidos(a) : null; } catch { sonidos = null; } return sonidos; };

  /* ================================================================ dormir */
  const POSE = {
    borde: () => postura(0.12, 1.12, S.zA + 0.12, 0.35, 1.05, S.zA + 3), tumbado: () => postura(S.almo.cx + 0.045, S.almo.cy + 0.17, S.almo.cz - 0.02, S.ojo.x + 0.1, S.ojo.y - 0.05, S.ojo.z), ojo: () => postura(0.02, 1.36, S.zP + 0.44, 0.02, 1.37, S.zB - 3),
  };
  function dormir(cual = null) {
    if (!montado || modo !== 'libre' || guion) return false;
    const lista = SUENOS.filter((x) => x.id !== ultimoSueno), sueno = SUENOS.find((x) => x.id === cual) || lista[Math.floor(Math.random() * lista.length)]; ultimoSueno = sueno.id;
    ocupar('durmiendo'); correr(guionDormir(sueno)); return true;
  }
  function* guionDormir(sueno) {
    emitir('sleep', { phase: 'start', dream: null }); son()?.roce(); ui.pista(null); const P = ui.parpados;
    yield* viaje(POSE.borde(), 1.25); son()?.roce(); arropar(true); amortiguaObj = 0.3;
    yield* viaje(POSE.tumbado(), 1.9, { arco: 0.05 }); mandoCamara.libre = [0.5, 0.7, 0.4, 0.4];
    yield* esperar(o.quieto ? 0.4 : 1.7);
    // pesan los párpados: medio cierre, se abren, y a dormir
    P.classList.toggle('cmr-ligera', calidad === 'baja'); P.classList.add('cmr-on'); if (!o.quieto) { P.classList.add('cmr-medio'); yield* esperar(1.05); P.classList.remove('cmr-medio'); yield* esperar(1.15); }
    P.classList.add('cmr-cerrando'); yield* esperar(o.quieto ? 0.4 : 2.3); P.classList.add('cmr-cerrado');
    // el sueño
    const s2 = ui.sueno, c = ui.lienzo, g = c.getContext('2d'), R = rng(hashStr(sueno.id)); ui.frases.innerHTML = ''; const ps = sueno.lineas.map((l) => { const p = document.createElement('p'); p.textContent = l; ui.frases.append(p); return p; });
    ui.saltarN.textContent = o.tactil ? 'Toca para despertar' : 'E o clic para despertar'; s2.classList.add('cmr-on'); emitir('sleep', { phase: 'dream', dream: sueno.id }); son()?.sueno(true); saltar = false;
    const pinta = (u) => { const e = Math.min(1, 1280 / Math.max(innerWidth, innerHeight)) * (calidad === 'baja' ? 0.6 : 1), w = Math.round(innerWidth * e), h = Math.round(innerHeight * e); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } dibujarSueno(g, w, h, sueno.tema, u, R); };
    let u = 0, hecho = false; const saltarSueno = (e) => { e?.preventDefault?.(); saltar = true; }; addEventListener('pointerdown', saltarSueno, true); pinta(2);
    try { while (u < 14.6 && !saltar) { u += yield; if (!hecho && u > 0.7) { s2.classList.add('cmr-viendo'); hecho = true; } if (u > 1.5 && !tapado) { tapado = true; P.classList.add('cmr-tapado'); } if (!o.quieto || u < 0.1) pinta(u + 2); ps.forEach((p, i) => { if (u > 1.5 + i * 3.6) p.classList.add('cmr-on'); }); } }
    finally { removeEventListener('pointerdown', saltarSueno, true); }
    // despertar: el sueño se apaga, café recién hecho y los ojos se abren despacio
    saltar = false; son()?.sueno(false); s2.classList.remove('cmr-viendo'); ps.forEach((p) => p.classList.remove('cmr-on')); taza.nivel = 0.95; taza.calor = 1; descansos++;
    let w = 0; while (w < (o.quieto ? 0.2 : 1.25)) { w += yield; sujetarCamara(); }
    tapado = false; P.classList.remove('cmr-tapado'); s2.classList.remove('cmr-on'); amortiguaObj = 0.85; emitir('sleep', { phase: 'wake', dream: sueno.id }); son()?.campana();
    P.classList.remove('cmr-cerrado'); void P.offsetWidth; P.classList.remove('cmr-cerrando'); w = 0; while (w < (o.quieto ? 0.2 : 2.2)) { w += yield; sujetarCamara(1); }
    P.classList.remove('cmr-on'); modo = 'tumbado'; mandoCamara.libre = [0.9, 1.9, 0.75, 0.8]; ui.pista(o.tactil ? 'Unas horas después, todo sigue en calma.' : 'Unas horas después, todo sigue en calma. E para levantarte', levantarse, 'Levantarse');
  }
  function arropar(si) { const c = S.cama, z = S.almo.cz - 0.03; manta.cuerpo = si ? { ax: -0.36, ay: c.y1 + 0.02, az: z, bx: 0.92, by: c.y1 - 0.005, bz: z + 0.03, r: 0.02, meta: 0.125 } : manta.cuerpo && { ...manta.cuerpo, meta: 0 }; manta.despertar(); if (si) manta.empujar(0.4, z, 0.9, -0.9, 1.1, 0.1, 0.8); }
  function levantarse() {
    if (modo !== 'tumbado' || guion) return false; modo = 'levantandose'; ui.pista(null); arropar(false); manta.empujar(0.1, S.zA - 0.5, 0.7, 1.1, 1.2, 0.35, 0.9); son()?.roce(); amortiguaObj = 1;
    correr((function* () { yield* viaje(POSE.borde(), 1.4); yield* volver(0.95, [0.1, S.zA + 0.66, Math.PI]); ui.aviso('Has dormido unas horas, de un tirón. El café está recién hecho.', { icono: '☕', ms: 5200 }); ui.pildora('Sueño al día', 90000); })()); return true;
  }
  function despertar() { if (modo === 'durmiendo') { saltar = true; return true; } return levantarse(); }

  /* ================================================================ asomarse, sentarse, terminal */
  function asomarse() { ocupar('ojo'); correr((function* () { yield* viaje(POSE.ojo(), 1.35, { arco: 0.04 }); mandoCamara.libre = [0.85, 0.85, 0.55, 0.55]; ui.pista(o.tactil ? 'Fuera, las estrellas pasan despacio.' : 'Fuera, las estrellas pasan despacio. E para volver', cerrar, 'Volver'); if (planeta.t < 0 && planeta.sig > 7) planeta.sig = 4; })()); }
  function sentarse() {
    const b = S.P.butaca, g = S.P.butacaGiro, dx = Math.sin(g), dz = Math.cos(g); ocupar('butaca'); son()?.roce();
    correr((function* () { yield* viaje(postura(b[0] - dx * 0.02, 1.13, b[2] - dz * 0.02, 0, 1.15, S.zB + 0.4), 1.2); mandoCamara.libre = [1.7, 1.7, 0.8, 0.8]; ui.pista(o.tactil ? 'Un rato de lectura.' : 'Un rato de lectura. E para levantarte', cerrar, 'Levantarse'); })());
  }
  let entrada = null;
  function abrirTerminal() {
    const O = o.ordenador, datos = O.datos || O.data || {}, planetas = undefined;   // sin lista propia: MALK-OS pone la suya
    const salir = (fn) => { if (cerrar() && fn) destino = fn; };
    term = O.init(null, {
      headless: true, width: 1024, height: 640, effects: false, room: 'camarote', data: { ...datos, rooms: datos.rooms || salasTerminal(O), planets: datos.planets || planetas }, ...(O.opciones || {}),
      onRender: () => { termSucia = true; }, seVe: () => modo === 'terminal' || performance.now() - mirada < 1000,   // de lejos o de viaje no se pinta: parpadea el cursor y nadie lo ve
      onNavigate: (id) => salir(() => { if (id === 'camarote') return; emitir('teleport', { id, via: 'ordenador' }); if (o.irASala) o.irASala(id); else ui.aviso('En la nave, esto te llevaría a otra sala.', { icono: '🚪' }); }),
      onCourse: (id, p) => { emitir('course', { id }); if (o.alRumbo && p?.universo !== null) salir(() => o.alRumbo(p?.universo || id)); }, onCommand: (name, args) => emitir('command', { name, args }),
      onOpenUrl: (url) => { const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.click(); },
      commands: {
        dormir: { group: 'camarote', usage: 'dormir', help: 'apaga las luces y a la litera', run: (_a, k) => { k.print('{d}Bajando las luces del camarote…{/}'); k.print('Buenas noches, capitán.'); setTimeout(() => { if (vivo && modo === 'terminal') salir(() => dormir()); }, 900); } },
        luz: { group: 'camarote', usage: 'luz [penumbra|lectura|estrellas]', help: 'cambia la luz del camarote', run: (a, k) => { const q = String(Array.isArray(a) ? a[0] ?? '' : a ?? '').trim().split(/\s+/)[0], i = q ? LUCES.findIndex((l) => l.id.startsWith(q.slice(0, 5))) : (ambiente + 1) % LUCES.length; if (i < 0) return k.print('{w}No conozco ese ambiente.{/} Prueba: penumbra, lectura o estrellas.'); iluminar(i); k.print(`Luz del camarote: {a}${LUCES[i].nombre.toLowerCase()}{/}.`); } },
        cafe: { group: 'camarote', usage: 'cafe', help: 'pone el hervidor en marcha', run: (_a, k) => { servirCafe(); k.print('Hervidor en marcha. {o}Taza llena en unos segundos.{/}'); } },
      },
    });
    const viejo = texTerm; texTerm = mat.T(term.canvas, { aniso: 8 }); M.pantalla.map = texTerm; M.pantalla.needsUpdate = true; viejo?.dispose(); term.blur?.();
  }
  let termSucia = false, termT = -9, mirada = -1e4;   // mirada: la última vez que alguien estaba cerca
  const salasTerminal = (O) => { const b = (O.ROOMS || O.salas || null); if (!b) return undefined; return b.some((r) => r.id === 'camarote') ? b : [...b, { id: 'camarote', name: 'Camarote del capitán', sub: 'Donde duerme el capitán', alias: ['cama', 'litera', 'dormitorio', 'habitacion'] }]; };
  function usarTerminal() {
    if (!term) { ui.aviso('La terminal está en reposo.', { icono: '💤' }); return; }
    const p = S.pant, f = campo(), d = Math.min(1.05, Math.max(p.h / 2 * 1.24 / f.v, p.w / 2 * 1.09 / f.h)); ocupar('terminal'); parar();
    if (!entrada) { entrada = document.createElement('textarea'); entrada.className = 'cmr-entrada'; entrada.setAttribute('aria-label', 'Escribe una orden para el ordenador de a bordo'); entrada.autocapitalize = 'off'; entrada.autocomplete = 'off'; entrada.spellcheck = false; entrada.addEventListener('input', () => { if (modo === 'terminal' && entrada.value) { term.type(entrada.value); entrada.value = ''; } }); ui.ui.append(entrada); }
    entrada.value = ''; try { entrada.focus({ preventScroll: true }); } catch {} term.focus?.(); son()?.clic();
    correr((function* () { yield* viaje(postura(p.x, p.y + 0.012, p.z + d, p.x, p.y, p.z), 1.0); ui.pista(o.tactil ? 'Escribe una orden' : 'Escribe una orden (prueba «ayuda», «luz» o «dormir») · Esc para salir', o.tactil ? [['Teclado', () => entrada.focus({ preventScroll: true })], ['Salir', cerrar]] : cerrar, 'Salir'); })());
  }
  // Cierra lo que haya abierto y devuelve la vista normal
  function cerrar() {
    if (guion || modo === 'libre') return false;
    if (modo === 'tumbado') return levantarse(); if (modo === 'durmiendo') { saltar = true; return true; }
    const era = modo; ui.pista(null); ui.cerrarFicha(); modo = 'volviendo';
    if (era === 'terminal') { term.blur?.(); entrada?.blur(); }
    correr((function* () { if (mano) yield* soltar(); yield* volver(era === 'ficha' && !conViaje ? 0.12 : era === 'ojo' ? 1.2 : 0.8); conViaje = false; seguir(); })()); return true;
  }
  let conViaje = false;

  /* ================================================================ coger favoritos, mirar cuadros */
  const datosDe = (it) => { const d = []; if (it.anio) d.push(it.anio); if (it.paginas) d.push(`${it.paginas} páginas`); if (it.capitulos) d.push(`${it.capitulos} capítulos`); if (it.estado) d.push(it.estado); if (it.nota) d.push(`${it.nota}/10`); if (it.pegatina) d.push(`Pegatina «${it.pegatina}»`); return d; };
  function fichaFavorito(it) {
    const k = TIPO[it.tipo], sub = [it.autor, it.serie, it.original !== it.titulo && it.tipo === 'manga' ? it.original : null].filter(Boolean).join(' · ');
    const texto = it.donde ? `Su sitio de siempre: ${it.donde}.${it.posit ? ' Lleva el pósit de la estrella.' : ''}` : it.nota === 10 ? 'Uno de los dieces del capitán.' : it.tipo === 'manga' ? 'Leído de principio a fin. Aquí solo caben los primeros tomos.' : 'De los que se quedan cerca de la cama.';
    return `<div class="cmr-eb">${esc(k.nombre)}</div><h3>${esc(it.titulo)}</h3>${sub ? `<p class="cmr-sub">${esc(sub)}</p>` : ''}<div class="cmr-datos">${datosDe(it).map((d) => `<span>${esc(d)}</span>`).join('')}</div><p class="cmr-txt">${esc(texto)}</p>`;
  }
  // La portada grande se prepara mientras se mira el libro: un fotograma para pintarla y otro para subirla a la tarjeta. Todo de golpe, al
  // cogerlo, daba un tirón. Se guardan unas pocas, por si se vuelve a por la misma.
  const portadas = new Map(), mirando = { f: null, t: 0 };
  function portada(f) {
    let p = portadas.get(f); if (p) { portadas.delete(f); portadas.set(f, p); return p; }
    p = { tex: textura(lienzoFavorito(f.it, f.n, 2), { aniso: 8 }), subida: false }; portadas.set(f, p);
    for (const [k, q] of portadas) { if (portadas.size <= (calidad === 'alta' ? 4 : 2)) break; if (k !== f && mano?.f !== k) { q.tex.dispose(); portadas.delete(k); } }
    return p;
  }
  function pasoPortadas(dt) {
    const f = actual?.fav ?? null; if (f !== mirando.f) { mirando.f = f; mirando.t = 0; return; } if (!f) return; mirando.t += dt;
    const p = portadas.get(f); if (!p) { if (mirando.t > 0.12) portada(f); } else if (!p.subida) { p.subida = true; o.renderer?.initTexture?.(p.tex); }
  }
  function rangoFav(f, ver) { const a = geoFav.attributes.position; for (let i = f.ini * 3; i < f.fin * 3; i++) a.array[i] = ver ? posFav[i] : -50; a.addUpdateRange ? a.addUpdateRange(f.ini * 3, (f.fin - f.ini) * 3) : (a.updateRange = { offset: f.ini * 3, count: (f.fin - f.ini) * 3 }); a.needsUpdate = true; }
  function coger(f) {
    ocupar('ficha'); parar(); son()?.roce();
    const n = f.fin - f.ini, g = T.unir(geoFavorito(f.it, f.f).map((geo) => ({ geo, col: [1, 1, 1] }))), l = geoFav.attributes.aLuz.array, q = geoFav.attributes.aSomb.array; vestir(g, [0.4, 0.5, 0.05, 0.1], [0.9, 0.4]);
    if (n === g.attributes.position.count) { g.attributes.aLuz.array.set(l.subarray(f.ini * 4, f.fin * 4)); g.attributes.aSomb.array.set(q.subarray(f.ini * 2, f.fin * 2)); }
    M.enMano.map = portada(f).tex;
    const malla = new THREE.Mesh(g, M.enMano); malla.onBeforeRender = alPintar; malla.matrixAutoUpdate = true; malla.frustumCulled = false; grupo.add(malla); rangoFav(f, false);
    const p0 = new THREE.Vector3(), r0 = new THREE.Quaternion(); f.m.decompose(p0, r0, v3); mano = { f, malla, p0, r0, u: 0, meta: 1, gy: 0, gp: 0, vy: 0, l0: g.attributes.aLuz.array.slice(), s0: g.attributes.aSomb.array.slice() }; pasoMano(0);
    const it = f.it, k = TIPO[it.tipo], acc = [['Dejar en la balda', cerrar]]; if (o.irASala && k.salaId !== 'camarote') acc.push([`Ir a la ${k.sala}`.replace('la Sala', 'la sala'), () => { const id = k.salaId; cerrar(); destino = id; }]);
    ui.verFicha(fichaFavorito(it) + `<p class="cmr-txt cmr-mini">${o.tactil ? 'Desliza' : 'Arrastra'} para darle la vuelta${o.tactil ? '' : ' · E o Esc para dejarlo'}</p>`, acc); if (k.evento) emitir('item', { kind: k.evento, id: it.id, title: it.titulo });
    mandoCamara.p = o.camera?.position.clone() ?? new THREE.Vector3(); mandoCamara.yaw = jugador?.yaw ?? 0; mandoCamara.pitch = jugador?.pitch ?? 0; mandoCamara.roll = 0; mandoCamara.libre = null;
  }
  let destino = null;      // adónde ir, o qué hacer, en cuanto la vista vuelva a su sitio
  function pasoMano(dt) {
    const m = mano, c = o.camera; if (!m || !c) return; m.u += (m.meta - m.u) * (dt ? 1 - Math.exp(-dt * (o.quieto ? 30 : 6.5)) : 0); if (Math.abs(m.meta - m.u) < 0.002) m.u = m.meta;
    const f = m.f.f, caja = esCaja(m.f.it), tomo = esTomo(m.f.it), alto = caja ? f.d : f.h, ancho = caja ? f.w : f.d, F = campo(), est = estrecho(), D0 = 0.36, vis = est ? 0.36 : 0.62, k = Math.min(D0 * F.v * 2 * vis / alto, D0 * F.h * 2 * (est ? 0.62 : 0.4) / ancho), e = smooth(m.u);
    m.gy += m.vy * dt; m.vy *= Math.exp(-dt * 3); const suelto = !m.arrastra && !o.quieto ? Math.sin(t * 0.7) * 0.09 : 0;
    // delante de la cámara, con la portada mirando y un poco de lomo a la vista
    v1.set(est ? 0 : -D0 * F.h * 0.33, est ? D0 * F.v * 0.4 : 0, -D0).applyQuaternion(c.quaternion).add(c.position).applyMatrix4(aLocal);
    q1.copy(c.quaternion).premultiply(q2.copy(giroQ).invert()).multiply(q2.setFromEuler(e1.set(m.gp + 0.05, m.gy + suelto + (caja ? -0.18 : 0), 0))); if (caja) q1.multiply(q2.setFromAxisAngle(v3.set(1, 0, 0), Math.PI / 2)); else q1.multiply(q2.setFromAxisAngle(UP, tomo ? Math.PI / 2 - 0.42 : -Math.PI / 2 + 0.42));
    // primero sale recto de la balda y luego viene a la mano
    v2.set(0, 0, 1).applyQuaternion(m.r0).multiplyScalar(0.2 * Math.sin(Math.min(1, m.u * 1.6) * Math.PI)); m.malla.position.lerpVectors(m.p0, v1, e).add(v2); m.malla.quaternion.slerpQuaternions(m.r0, q1, e); m.malla.scale.setScalar(lerp(1, k, e));
    if (dt === 0 || m.pint !== m.u) { const L = m.malla.geometry.attributes.aLuz, Q = m.malla.geometry.attributes.aSomb, z = [0.34, 0.62, 0.05, 0.12]; for (let i = 0; i < L.array.length; i++) L.array[i] = lerp(m.l0[i], z[i & 3], e); for (let i = 0; i < Q.array.length; i++) Q.array[i] = lerp(m.s0[i], i & 1 ? 0.5 : 0.95, e); L.needsUpdate = Q.needsUpdate = true; m.pint = m.u; }
  }
  function* soltar() { const m = mano; m.meta = 0; m.gy = angDiff(0, m.gy); son()?.roce(); let g = 0; while (m.u > 0.012 && g < 2) { const dt = yield; g += dt; m.gy *= Math.exp(-dt * 7); m.gp *= Math.exp(-dt * 7); m.vy = 0; sujetarCamara(); } rangoFav(m.f, true); grupo.remove(m.malla); m.malla.geometry.dispose(); mano = null; }
  // Acerca la cámara a algo plano de la pared, dejando sitio a la ficha
  function encuadrar(centro, normal, w, h) {
    const F = campo(), est = estrecho(), d = clamp(Math.max(h / 2 * (est ? 2.1 : 1.22) / F.v, w / 2 * (est ? 1.1 : 1.72) / F.h), 0.45, 2.5), der = new THREE.Vector3().crossVectors(UP, normal), c = centro.clone(); if (est) c.y -= d * F.v * 0.42; else c.addScaledVector(der, d * F.h * 0.34);
    const p = c.clone().addScaledVector(normal, d); p.x = clamp(p.x, S.xL + 0.2, S.xR - 0.2); p.z = clamp(p.z, S.zB + 0.3, S.zF - 0.2); return postura(p.x, p.y, p.z, p.x - normal.x, p.y, p.z - normal.z);
  }
  function mirarCuadro(c) {
    ocupar('ficha'); conViaje = true; parar(); const a = [['Volver', cerrar]]; if (o.irASala && c.id === 'plano') a.push(['Ir al puente', () => { cerrar(); destino = 'puente'; }]); if (o.irASala && c.id === 'izaro') a.push(['Ir a la bitácora', () => { cerrar(); destino = 'bitacora'; }]);
    correr((function* () { yield* viaje(encuadrar(c.centro, c.normal, c.w, c.h), 1.0); ui.verFicha(`<div class="cmr-eb">${esc(c.sub)}</div><h3>${esc(c.titulo)}</h3><p class="cmr-txt">${esc(c.texto)}</p>`, a); })());
  }
  function leerCorcho() {
    ocupar('ficha'); conViaje = true; parar(); const c = S.corcho;
    correr((function* () { yield* viaje(encuadrar(new THREE.Vector3(c.x, c.y, c.z + 0.02), new THREE.Vector3(0, 0, 1), c.w, c.h), 0.95); ui.verFicha(`<div class="cmr-eb">Corcho del escritorio</div><h3>Pendientes de la Kallax</h3><p class="cmr-sub">Los pósits que llevan las cajas, pasados a limpio</p><div class="cmr-posits">${POSITS.map((p, i) => `<div class="cmr-posit" style="background:${p.color};--r:${[-1.6, 1.2, 0.7, -0.9, 1.5, -0.6, 0.8][i]}deg"><b>${esc(p.juego)}</b>${esc(p.texto)}</div>`).join('')}</div>`, [['Volver', cerrar], ...(o.irASala ? [['Ir a la sala de juegos', () => { cerrar(); destino = 'juegos'; }]] : [])]); })());
  }

  /* ================================================================ cosas pequeñas */
  function servirCafe() { if (taza.sirviendo) return; taza.sirviendo = 3.4; taza.hervor = 1; son()?.vertido(2.6); }
  function sorbo() {
    if (taza.sirviendo || taza.sorbo) return; if (taza.nivel < 0.12) { servirCafe(); ui.aviso('Marchando otro café.', { icono: '☕' }); return; }
    taza.sorbo = { u: 0, bebido: false }; actual = null;
  }
  function tirarDado() { if (dado.t >= 0) return; dado.t = 0; dado.valor = 1 + Math.floor(Math.random() * 20); dado.q0 = dado.malla.quaternion.clone(); dado.eje = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); dado.q1 = q1.setFromAxisAngle(UP, Math.random() * TAU).multiply(dado.giro(dado.valor)).clone(); dado.p0 = dado.malla.position.clone(); const a = Math.random() * TAU; dado.p1 = [S.P.dado[0] + Math.cos(a) * 0.045, S.P.dado[2] + Math.sin(a) * 0.045]; son()?.dado(); }
  function bañarDado() { const g = dado.malla.geometry; for (let i = 0; i < g.attributes.position.count / 3; i++) { v1.fromBufferAttribute(g.attributes.normal, i * 3).applyQuaternion(dado.malla.quaternion); const a = 0.35 + 0.65 * smooth(v1.y * 0.6 + 0.55), w = [0.45 * a, 0.42 * a + 0.12 * Math.max(0, v1.z), 0.5 * a, 0.2 * Math.max(0, v1.x)]; for (let k = 0; k < 3; k++) g.attributes.aLuz.setXYZW(i * 3 + k, ...w); } g.attributes.aLuz.needsUpdate = true; }
  function pasoCosas(dt) {
    // taza: sorbo, servicio y vapor
    const z = taza; z.calor = Math.max(0.25, z.calor - dt / 240);
    if (z.sirviendo) { z.sirviendo -= dt; z.hervor = Math.max(z.hervor, 0.9); if (z.sirviendo < 2.4) z.nivel = Math.min(0.95, z.nivel + dt * 0.45); if (z.sirviendo <= 0) { z.sirviendo = 0; z.calor = 1; z.nivel = 0.95; } } z.hervor = Math.max(0, z.hervor - dt / 9);
    if (z.sorbo && o.camera) {
      const m = z.sorbo; m.u += dt / 2.3; const u = Math.min(1, m.u), k = smooth(u / 0.34) * smooth((1 - u) / 0.34), inc = smooth((u - 0.3) / 0.14) * smooth((0.72 - u) / 0.12), c = o.camera;
      v1.set(0.035, -0.115 + inc * 0.035, -0.2 + inc * 0.035).applyQuaternion(c.quaternion).add(c.position).applyMatrix4(aLocal); z.g.position.lerpVectors(z.base, v1, k); z.g.position.y += Math.sin(k * Math.PI) * 0.03; q1.copy(c.quaternion).premultiply(q2.copy(giroQ).invert()); e1.setFromQuaternion(q1); q1.setFromEuler(e1.set(inc * 0.95, e1.y - 0.55, 0)); q2.identity(); z.g.quaternion.slerpQuaternions(q2, q1, k);
      if (!m.bebido && u > 0.46) { m.bebido = true; z.nivel = Math.max(0, z.nivel - 0.29); son()?.sorbo(); } if (u >= 1) { z.sorbo = null; z.g.position.copy(z.base); z.g.quaternion.identity(); son()?.clic(); ui.aviso(z.nivel < 0.12 ? 'Se acabó. El hervidor está sobre el aparador.' : ['Todavía quema. Perfecto.', 'Mucho mejor.', 'Café y silencio.'][Math.floor(Math.random() * 3)], { icono: '☕', ms: 2600 }); }
    }
    z.cafe.visible = z.nivel > 0.03; z.cafe.position.y = 0.016 + 0.07 * z.nivel; z.cafe.scale.setScalar(lerp(0.88, 0.995, z.nivel));
    const cam = o.camera; for (const [v, f] of [[z.vapor, 0.42 * z.calor * (z.nivel > 0.05 ? 1 : 0) * (z.sorbo ? 0.35 : 1)], [z.vapor2, 0.5 * z.hervor]]) { v.visible = f > 0.01 && calidad !== 'baja'; if (!v.visible) continue; v.material.uniforms.uTiempo.value = t; v.material.uniforms.uFuerza.value = f; v.material.uniforms.uCol.value.setRGB(0.55, 0.48, 0.68).multiplyScalar(0.35 + 0.65 * Math.min(1, nivel[1] / 2.1)); if (cam) { v.getWorldPosition(v1); v.parent.getWorldQuaternion(q1).invert(); v.quaternion.setFromAxisAngle(UP, Math.atan2(cam.position.x - v1.x, cam.position.z - v1.z)).premultiply(q1); } }
    // dado: dos botes y se asienta
    if (dado.t >= 0) { dado.t += dt / 1.25; const u = Math.min(1, dado.t), b = u < 0.5 ? Math.sin(u / 0.5 * Math.PI) * 0.15 : u < 0.78 ? Math.sin((u - 0.5) / 0.28 * Math.PI) * 0.045 : u < 0.92 ? Math.sin((u - 0.78) / 0.14 * Math.PI) * 0.012 : 0, k = 1 - Math.pow(1 - u, 2.4); dado.malla.position.set(lerp(dado.p0.x, dado.p1[0], k), dado.y + b, lerp(dado.p0.z, dado.p1[1], k)); q1.slerpQuaternions(dado.q0, dado.q1, smooth(u * 1.05)); q2.setFromAxisAngle(dado.eje, (1 - k) * 17); dado.malla.quaternion.copy(q2).multiply(q1); bañarDado(); if (u >= 1) { dado.t = -1; dado.malla.quaternion.copy(dado.q1); bañarDado(); const v = dado.valor; ui.aviso(v === 20 ? '¡Un 20! Crítico. Hoy la nave se pilota sola.' : v === 1 ? 'Un 1. Mejor quedarse en la cama.' : `Ha salido un ${v}.`, { icono: '🎲', ms: 3200 }); } }
    aire.v += (1 - aire.v) * (1 - Math.exp(-dt * 0.9)); U.uAire.value = o.quieto ? 0.15 : aire.v; U.uTiempo.value = t;
    if (polvo) { polvo.material.uniforms.uTiempo.value = t; polvo.material.uniforms.uAlto.value = o.renderer ? o.renderer.getDrawingBufferSize(v2).y || innerHeight : innerHeight; polvo.material.uniforms.uFuerza.value = 0.25 + 0.75 * amortigua; }
    if (termSucia && texTerm && cerca && (modo === 'terminal' || t - termT > 2)) { termSucia = false; termT = t; texTerm.needsUpdate = true; }
    reflejo.value += ((modo === 'terminal' ? 0.15 : 1) - reflejo.value) * (1 - Math.exp(-dt * 3));   // el brillo del cristal casi se va al sentarse a leer: si no, apaga la hora y la fecha
  }
  let acum = 0; const antesJ = { x: 0, z: 0, ok: false };
  function pasoManta(dt, lx, lz) {
    const C = manta.cuerpo; if (C) { C.r += ((C.meta ?? C.r) - C.r) * (1 - Math.exp(-dt * 2.4)); if (C.meta === 0 && C.r < 0.02) manta.cuerpo = null; }
    // el capitán roza la manta al pasar pegado a la cama
    if (antesJ.ok && dt > 0 && modo === 'libre') { const vx = (lx - antesJ.x) / dt, vz = (lz - antesJ.z) / dt, v = Math.abs(vx) + Math.abs(vz); if (v > 0.4 && v < 9 && lx > -0.6 && lx < 1.4 && lz < S.zA + 0.62) manta.empujar(clamp(lx, -0.3, 1.18), S.zA + 0.06, 0.34, clamp(vx, -2, 2) * 0.5, 0, -0.35 - Math.abs(vx) * 0.1); }
    antesJ.x = lx; antesJ.z = lz; antesJ.ok = true; if (manta.dormida) { acum = 0; return; }
    // hasta tres pasos por fotograma, pero nunca más de 5 ms: en un equipo lento la tela cae más despacio en vez de frenar la nave
    acum = Math.min(acum + dt, 0.05); let n = 0; const t0 = performance.now();
    while (acum >= 1 / 60 && n < 3) { manta.paso(1 / 60); acum -= 1 / 60; n++; if (performance.now() - t0 > 5) acum = 0; } if (n) manta.pinta();
  }

  /* ================================================================ objetivos: lo que hay bajo la mira */
  function definirObjetivos() {
    const P = S.P, c = S.cama, add = (id, caja, etiqueta, usar, x = {}) => objetivos.push({ id, caja, etiqueta, usar, ...x }), cubo = ([x, y, z], rx, ry = rx, rz = rx) => [x - rx, x + rx, y - ry, y + ry, z - rz, z + rz];
    add('cama', [c.x0, 0.34, 0.4, 0.86, S.zP, S.zA + 0.03], 'Dormir', () => dormir()); add('manta', [0.34, c.x1, 0.3, 0.74, S.zP + 0.1, S.zA + 0.08], 'Sacudir la manta', () => { manta.empujar(0.7, S.zA - 0.35, 0.95, -0.4, 3.4, 0.5, 2.2); son()?.roce(); });
    add('ojo', [S.ojo.x - 0.55, S.ojo.x + 0.55, S.ojo.y - 0.5, S.ojo.y + 0.55, S.zB, S.zP + 0.06], 'Asomarse al ojo de buey', asomarse, { alcance: 3 });
    const p = S.pant; add('terminal', [p.x - 0.37, p.x + 0.37, 0.8, 1.38, S.zB + 0.15, S.zB + 0.66], () => (term ? 'Usar la terminal' : 'Terminal en reposo'), usarTerminal); add('corcho', [S.corcho.x - S.corcho.w / 2, S.corcho.x + S.corcho.w / 2, S.corcho.y - S.corcho.h / 2, S.corcho.y + S.corcho.h / 2, S.zB, S.zB + 0.07], 'Leer el corcho', leerCorcho);
    const mt = (q, caja) => add('taza', cubo([q[0], q[1] + 0.05, q[2]], 0.06, 0.065), () => (taza.nivel < 0.12 ? 'Servir más café' : 'Dar un sorbo de café'), sorbo, { fino: 1 }); mt(P.taza); add('hervidor', cubo([P.hervidor[0] - 0.17, S.yA + 0.11, P.hervidor[2]], 0.14, 0.13, 0.11), 'Servir más café', () => { if (taza.nivel > 0.85) return ui.aviso('La taza está llena. Está en el escritorio.', { icono: '☕' }); servirCafe(); ui.aviso('Marchando otro café. La taza está en el escritorio.', { icono: '☕' }); });
    add('flexo', [S.dx0 + 0.02, S.dx0 + 0.37, S.yM, 1.42, S.zB + 0.08, S.zB + 0.54], () => (flexoOn ? 'Apagar el flexo' : 'Encender el flexo'), () => { flexoOn = !flexoOn; son()?.clic(); }, { peso: 0.04 }); add('dado', cubo([P.dado[0], P.dado[1] + 0.03, P.dado[2]], 0.1, 0.045), 'Tirar el dado', tirarDado, { fino: 1 });
    add('interruptor', cubo(P.interruptor, 0.09, 0.1, 0.06), () => `Cambiar la luz · ${LUCES[(ambiente + 1) % LUCES.length].nombre}`, () => { const l = iluminar((ambiente + 1) % LUCES.length); son()?.clic(); ui.aviso(l.nombre, { icono: '💡', ms: 1800 }); }, { fino: 1 });
    const regar = (n) => () => { aire.v = 5; son()?.gotas(); ui.aviso(n === 'm' ? 'La monstera, regada. Ha sacado una hoja nueva.' : 'El potus, regado. Sigue empeñado en llegar al suelo.', { icono: '🌿' }); };
    if (P.monstera) add('monstera', [S.xL + 0.05, S.xL + 0.95, 0.05, 1.5, S.zB + 0.05, S.zB + 1.0], 'Regar la monstera', regar('m'), { peso: 0.1 }); add('potus', cubo([P.potus[0], P.potus[1] + 0.01, P.potus[2]], 0.12, 0.13), 'Regar el potus', regar('p'));
    if (P.butaca) add('butaca', cubo([P.butaca[0], 0.5, P.butaca[2]], 0.44, 0.45), 'Sentarse a leer', sentarse); if (P.gorra) add('gorra', cubo([P.gorra[0], P.gorra[1], P.gorra[2]], 0.17, 0.16, 0.14), 'La gorra del capitán', () => ui.aviso('La gorra se queda en la repisa: aquí dentro no hay que mandar nada.', { icono: '🧢' })); if (P.catalejo) add('telescopio', cubo(P.catalejo, 0.3, 0.2, 0.3), 'Mirar por el telescopio', () => ui.aviso('Apunta al ojo de buey. Con la nave en marcha, todo sale movido.', { icono: '🔭' }));
    add('maqueta', cubo(P.maqueta, 0.19, 0.17, 0.15), 'Mirar la maqueta', () => ui.aviso('La Malkevnia a escala 1:200. La de verdad mide 67,5 metros.', { icono: '🚀' })); if (P.foto) { add('opalia', cubo(P.opalia, 0.12, 0.09, 0.12), 'Girar Opalia', () => { opalia.v = Math.min(1.6, opalia.v + 0.55); son()?.roce(); }, { fino: 1 }); add('foto', cubo([P.foto.x, P.foto.y, P.foto.z], 0.1, 0.08, 0.04), 'Mirar la foto', () => ui.aviso('Sputnik en su primer viaje. Desde entonces media litera es suya.', { icono: '🐈' }), { fino: 1 }); } add('amatista', cubo([S.ax0 + S.aAncho * 0.52, S.yA + 0.08, S.zB + 0.23], 0.1, 0.1), 'Mirar la amatista', () => ui.aviso('Amatista de Opalia. Brilla sola cuando apagas la luz.', { icono: '💜' }));
    if (P.baul) add('baul', [P.baul.x0 - 0.02, S.xR, 0, 0.52, P.baul.z - 0.52, P.baul.z + 0.52], 'Baúl de viaje', () => ui.aviso('Una pegatina por cada planeta visitado. Aún queda sitio en la tapa.', { icono: '🧳' })); if (S.amplia) add('armario', [S.xL, S.xL + 0.6, 0.05, 2.6, S.zF - 3.35, S.zF - 0.62], 'Abrir el armario', () => { son()?.puerta(); ui.aviso('Doce uniformes iguales. Una decisión menos cada vez que te levantas.', { icono: '👔' }); });
    add('libro', cubo([-1.1, 0.7, S.zB + 0.62], 0.1, 0.05, 0.13), 'El libro de cabecera', () => ui.aviso('El marcapáginas lleva semanas en la misma página. Siempre te duermes antes.', { icono: '📖' }), { fino: 1 });
    for (const q of S.cuadros) { const m = Math.abs(q.normal.x) > 0.5; add('cuadro:' + q.id, [q.centro.x - (m ? 0.06 : q.w / 2), q.centro.x + (m ? 0.06 : q.w / 2), q.centro.y - q.h / 2, q.centro.y + q.h / 2, q.centro.z - (m ? q.w / 2 : 0.06), q.centro.z + (m ? q.w / 2 : 0.06)], `Mirar «${q.titulo}»`, () => mirarCuadro(q), { alcance: 3 }); }
    for (const f of favs) { v1.setFromMatrixPosition(f.m); const w = f.f.w / 2 + 0.001; add('fav:' + f.it.id, [v1.x - w, v1.x + w, v1.y - f.f.h / 2, v1.y + f.f.h / 2, v1.z - f.f.d / 2, v1.z + f.f.d / 2 + 0.01], `Coger «${f.it.titulo}»${esTomo(f.it) ? ` · tomo ${f.n}` : ''}`, () => coger(f), { alcance: 2.6, fav: f }); }
    if (o.shell) add('puerta', [-S.hueco, S.hueco, 0, 2.3, S.zF - 0.08, S.zF + 0.1], 'Puerta al pasillo', () => { son()?.puerta(); ui.aviso('En la nave, esta puerta da al pasillo central.', { icono: '🚪' }); });
  }
  const golpeCaja = (c, p, d, m) => { let a = 0, b = 1e9; for (let i = 0; i < 3; i++) { const q = i === 0 ? p.x : i === 1 ? p.y : p.z, w = i === 0 ? d.x : i === 1 ? d.y : d.z, l = c[i * 2] - m, h = c[i * 2 + 1] + m; if (Math.abs(w) < 1e-7) { if (q < l || q > h) return -1; continue; } let x = (l - q) / w, y = (h - q) / w; if (x > y) [x, y] = [y, x]; a = Math.max(a, x); b = Math.min(b, y); if (a > b) return -1; } return a; };
  function buscar() {
    const c = o.camera; if (!c) return null; v1.setFromMatrixPosition(c.matrixWorld).applyMatrix4(aLocal); v2.set(0, 0, -1).transformDirection(c.matrixWorld).transformDirection(aLocal);
    if (Math.abs(v1.x) > W / 2 + 0.3 || Math.abs(v1.z) > D / 2 + 0.6) return null; let mejor = null, bd = 1e9, bt = 0;
    for (const q of objetivos) { const u = golpeCaja(q.caja, v1, v2, q.fino ? 0.012 : 0); if (u < 0 || u > (q.alcance ?? o.alcance)) continue; const p = u + (q.peso ?? 0) - (q.fino ? 0.12 : 0); if (p < bd) { bd = p; bt = u; mejor = q; } }
    if (!mejor) return null; const L = 3.4; for (const q of T.ocl) { const h = golpe(q, v1.x, v1.y, v1.z, v2.x * L, v2.y * L, v2.z * L); if (h >= 0 && h * L < bt - 0.16) { const cx = Math.abs(q.x - (mejor.caja[0] + mejor.caja[1]) / 2) < q.hx + 0.05 && Math.abs(q.z - (mejor.caja[4] + mejor.caja[5]) / 2) < q.hz + 0.05; if (!cx) return null; } }
    mejor.dist = bt; return mejor;
  }

  /* ================================================================ API */
  function interact(cual) {
    if (!montado) return false; if (guion) { if (modo === 'durmiendo') { saltar = true; return true; } return false; }
    if (modo !== 'libre') return cerrar(); const q = cual == null ? actual : typeof cual === 'string' ? objetivos.find((x) => x.id === cual) : cual?.usar ? cual : objetivos.find((x) => x.id === cual?.id); if (!q) return false; q.usar(); return true;
  }
  // El anfitrión pasa aquí las teclas mientras `ocupado` sea verdadero. Devuelve true si se la queda.
  function tecla(e) {
    if (modo === 'libre' && !guion) return false; const k = e.code || e.key;
    if (modo === 'terminal' && !guion) { if (k === 'Escape') { e.preventDefault?.(); cerrar(); return true; } const esp = (e.key.length > 1 && e.key !== 'Dead') || e.ctrlKey || e.metaKey; if (esp) { if (term.key(e)) e.preventDefault?.(); } else if (document.activeElement !== entrada && e.key.length === 1) { term.key(e); e.preventDefault?.(); } return true; }
    if (['KeyE', 'Escape', 'Space', 'Enter'].includes(k)) { if (e.repeat) return true; if (document.activeElement?.closest?.('.cmr-btns') && (k === 'Enter' || k === 'Space')) return false; if (guion && modo !== 'durmiendo') return true; e.preventDefault?.(); if (modo === 'durmiendo') saltar = true; else if (!(modo === 'tumbado' && k !== 'KeyE' && k !== 'Escape')) cerrar(); return true; }
    if (mano && /^Arrow/.test(k)) { mano.gy += k === 'ArrowLeft' ? -0.25 : k === 'ArrowRight' ? 0.25 : 0; mano.gp = clamp(mano.gp + (k === 'ArrowUp' ? -0.18 : k === 'ArrowDown' ? 0.18 : 0), -1.2, 1.2); return true; }
    return modo === 'ficha' || modo === 'terminal';
  }
  const puntero = { id: null, x: 0, y: 0 };
  const pdown = (e) => { if (!mano || guion || e.target.closest?.('.cmr-ficha,.cmr-pista')) return; puntero.id = e.pointerId; puntero.x = e.clientX; puntero.y = e.clientY; mano.arrastra = true; }, pmove = (e) => { if (!mano || puntero.id !== e.pointerId) return; const dx = e.clientX - puntero.x, dy = e.clientY - puntero.y; puntero.x = e.clientX; puntero.y = e.clientY; mano.gy += dx * 0.011; mano.vy = dx * 0.32; mano.gp = clamp(mano.gp + dy * 0.008, -1.2, 1.2); }, pup = (e) => { if (puntero.id === e.pointerId) { puntero.id = null; if (mano) mano.arrastra = false; } };
  addEventListener('pointerdown', pdown); addEventListener('pointermove', pmove); addEventListener('pointerup', pup); addEventListener('pointercancel', pup);

  let etiqueta = '';
  function update(dt, player) {
    if (!vivo) return; dt = Math.min(Math.max(dt || 0, 0), 0.1); if (player) jugador = player; if (!montado) return; t += dt; if (puesto.ok && modo !== 'libre' && jugador && Math.hypot(jugador.x - puesto.x, jugador.z - puesto.z) > 0.3) liberar();
    const px = jugador?.x ?? o.camera?.position.x ?? s.x, pz = jugador?.z ?? o.camera?.position.z ?? s.z; v1.set(px, 0, pz).applyMatrix4(aLocal); const lx = v1.x, lz = v1.z;
    const dx = Math.max(0, Math.abs(lx) - W / 2), dz = Math.max(0, Math.abs(lz) - D / 2); cerca = Math.hypot(dx, dz) < o.radio && (o.shell || lz > -D / 2 - 1); if (grupo.visible !== cerca) grupo.visible = cerca;
    if (!cerca && !guion && modo === 'libre') { actual = null; return; }
    if (cerca) mirada = performance.now();
    if (guion) { const g = guion, r = g.next(dt); if (r.done && guion === g) { guion = null; if (destino && modo === 'libre') { const d = destino; destino = null; if (typeof d === 'function') d(); else { emitir('teleport', { id: d, via: 'enlace' }); o.irASala?.(d); } } } } else if (modo === 'tumbado' || modo === 'ojo' || modo === 'butaca') sujetarCamara(modo === 'tumbado' ? 1 : 0.5); else if (modo !== 'libre') sujetarCamara(0);
    if (mano) pasoMano(dt); pasoLuz(dt); pasoCielo(dt); pasoCosas(dt); if (!tapado) pasoManta(dt, lx, lz);
    actual = modo === 'libre' && !guion && !taza.sorbo ? buscar() : null; etiqueta = actual ? (typeof actual.etiqueta === 'function' ? actual.etiqueta() : actual.etiqueta) : ''; pasoPortadas(dt);
  }
  function setCalidad(c) { if (!['alta', 'media', 'baja'].includes(c) || c === calidad) return; calidad = c; if (!montado) return; manta.iter = c === 'alta' ? 7 : 5; if (polvo) { polvo.visible = c !== 'baja'; polvo.geometry.setDrawRange(0, c === 'alta' ? 150 : 70); } for (const m of ojos) { m.defines = c === 'baja' ? { CAPAS: 2 } : { CAPAS: m === ojos[0] ? 4 : 3, NEBULOSA: 1 }; m.needsUpdate = true; } for (const k in M) if (M[k].userData.brillos || M[k].userData.refl) { conCalidad(M[k], c); M[k].needsUpdate = true; } }
  function dispose() {
    if (!vivo) return; if (montado) liberar(); vivo = false; try { term?.dispose(); } catch {} sonidos?.dispose(); ui.dispose(); removeEventListener('pointerdown', pdown); removeEventListener('pointermove', pmove); removeEventListener('pointerup', pup); removeEventListener('pointercancel', pup);
    grupo.removeFromParent(); grupo.traverse((n) => { n.geometry?.dispose?.(); }); for (const m of ojos) m.dispose(); taza?.vapor.material.dispose(); taza?.vapor2.material.dispose(); polvo?.material.dispose(); for (const p of portadas.values()) p.tex.dispose(); portadas.clear(); M?.panel?.map.dispose(); mat?.dispose(); oyentes.clear();
  }

  /* ================================================================ fuentes y arranque */
  const respiro = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
  // Recorre un generador sin tener al navegador parado más de una décima de fotograma largo cada vez
  const andar = async (g) => { let t0 = performance.now(); for (;;) { const r = g.next(); if (r.done) return vivo; if (r.value != null) o.progreso?.(Math.min(0.99, r.value)); if (!o.sincrono && performance.now() - t0 > 8) { await respiro(); t0 = performance.now(); } if (!vivo) return false; } };
  // Los papeles y las portadas se pintan una sola vez, cuando ya han llegado las letras. Mientras el otro hilo siga con las texturas no hay prisa y se las espera;
  // después, tres segundos más. Si aun así no están, se pintan con lo que haya y se repasan cuando lleguen: con letras del sistema, así que mejor que no pase
  function* papeles() { encenderTerminal(); yield; yield* papel.pintar(); yield* atlasFav.pintar(); tirar.forEach((f) => f()); if (!term) texTerm.needsUpdate = true; }
  // La terminal mide el ancho de su letra al nacer: si aún no ha llegado, sale con las letras separadas y no le cabe la hora. Si llega tarde, vuelve a medir
  function encenderTerminal() { if (term) term.resize(); else if (o.ordenador?.init) try { abrirTerminal(); } catch (e) { console.warn('camarote: terminal', e); } }
  // Las texturas llegan del otro hilo; si no ha podido, o si no acaba, se pintan aquí
  const obrasListas = async () => { if (!await mat.obras.listas && vivo) await andar(mat.obras.aqui()); return vivo; };
  const listo = (async () => {
    let letras = false; const conFuentes = (o.fuentes ? traerLetras() : Promise.resolve()).then(() => { letras = true; }, () => { letras = true; });
    if (!await andar(montar())) return null; const obras = obrasListas(); await Promise.race([conFuentes, obras.then(() => espera(3000))]);
    const aTiempo = letras; if (!vivo || !await andar(papeles())) return null; if (!aTiempo) conFuentes.then(() => { if (vivo) andar(papeles()); }); if (!await obras) return null; o.progreso?.(1); emitir('listo', null); return api;
  })();
  const api = {
    version: VERSION, grupo, colliders, listo, update, interact, tecla, dormir, despertar, levantarse, liberar, iluminar, setCalidad, dispose, usar: interact,
    get objetivo() { return actual ? { id: actual.id, etiqueta, distancia: actual.dist } : null; }, get etiqueta() { return etiqueta; },
    get modo() { return modo; }, get ocupado() { return modo !== 'libre' || !!guion; }, get durmiendo() { return modo === 'durmiendo' || modo === 'tumbado'; }, get luz() { return LUCES[ambiente].id; }, get descansos() { return descansos; }, get montado() { return montado; },
    get objetivos() { return objetivos.map((q) => ({ id: q.id, caja: q.caja, etiqueta: typeof q.etiqueta === 'function' ? q.etiqueta() : q.etiqueta })); }, get terminal() { return term; },
    get medidas() { return S && { W, D, H, zA: S.zA, zB: S.zB, zF: S.zF }; },
    on(ev, f) { (oyentes.get(ev) || oyentes.set(ev, new Set()).get(ev)).add(f); return () => oyentes.get(ev)?.delete(f); },
    _interno: { U, get S() { return S; }, get T() { return T; }, get M() { return M; }, get manta() { return manta; }, planeta, get taza() { return taza; }, get papel() { return papel; }, get atlasFav() { return atlasFav; }, get dado() { return dado; }, get mano() { return mano; } },
  };
  return api;
}
export default { init, FAVORITOS, POSITS, SUENOS, LUCES, SALA, VERSION };
