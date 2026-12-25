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
