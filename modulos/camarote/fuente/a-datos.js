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
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const VERSION = '1.0.0';
export const SALA = { id: 'camarote', nombre: 'Camarote del capitán', sub: 'Donde duerme el capitán', color: 0xe0a8ff };

const TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0);
const FONT_D = 'Orbitron, "Exo 2", system-ui, sans-serif';
const FONT_B = '"Exo 2", system-ui, sans-serif';
const FONT_M = '"JetBrains Mono", ui-monospace, monospace';
const FONT_H = 'Caveat, "Segoe Print", "Bradley Hand", "Comic Sans MS", cursive';

/* ------------------------------------------------------------------------------------------------
   Datos reales de la colección de Malkev (lo que se ha traído al camarote)
   - Libros y manga: modulos/libreria-3d/libreria-datos.js (Goodreads + AniList).
   - Juegos y rol: poc-malkevnia/kallax-inventario.md (los dos con pósit «★» y el libro del clan Malkavian).
   - Pelis y series: datos/importacion-ejemplo/fichas.json (sus notas de 10).
   ------------------------------------------------------------------------------------------------ */
export const FAVORITOS = [
  { id: 'invariantes', tipo: 'libro', titulo: 'Invariantes', autor: 'Dr. Kevin Caracuel Llabrés', nota: 10, estado: 'Leído', color: '#17121f', paginas: 219 },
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
const hexNum = (h) => typeof h === 'number' ? h : parseInt(String(h).replace('#', ''), 16);
const rgba = (h, a) => { const n = hexNum(h); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
const mixHex = (a, b, t) => {
  const x = hexNum(a), y = hexNum(b), ch = (s) => Math.round(lerp((x >> s) & 255, (y >> s) & 255, t));
  return '#' + ((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0');
};
const luz = (h, t) => t >= 0 ? mixHex(h, '#ffffff', t) : mixHex(h, '#000000', -t);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function textura(c, { srgb = true, rep = null, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  t.anisotropy = aniso;
  return t;
}
// Mapa de normales a partir de un lienzo de alturas (gris), con bordes cíclicos para que se pueda repetir.
function normalDesdeAltura(src, fuerza = 2.5) {
  const w = src.width, h = src.height, s = src.getContext('2d').getImageData(0, 0, w, h).data;
  const c = lienzo(w, h), g = c.getContext('2d'), out = g.createImageData(w, h), o = out.data;
  const H = (x, y) => s[((((y + h) % h) * w) + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * fuerza, dy = (H(x, y + 1) - H(x, y - 1)) * fuerza;
    const nz = 1 / Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    o[i] = (-dx * nz * 0.5 + 0.5) * 255; o[i + 1] = (dy * nz * 0.5 + 0.5) * 255; o[i + 2] = (nz * 0.5 + 0.5) * 255; o[i + 3] = 255;
  }
  g.putImageData(out, 0, 0);
  return c;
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
  let s = tam;
  do { g.font = `${peso} ${s}px ${familia}`; if (g.measureText(texto).width <= maxW) break; s -= 1; } while (s > min);
  return s;
}
function lineas(g, texto, maxW) {
  const out = []; let l = '';
  for (const p of String(texto).split(/\s+/)) { const t = l ? l + ' ' + p : p; if (g.measureText(t).width > maxW && l) { out.push(l); l = p; } else l = t; }
  if (l) out.push(l);
  return out;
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
      for (let x = 0; x <= w; x += 6) {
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
  g.fillStyle = '#a7774c'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { const v = R(); g.fillStyle = v < 0.5 ? `rgba(70,40,20,${0.15 + R() * 0.35})` : `rgba(230,190,140,${0.1 + R() * 0.3})`; const s = 1 + R() * 3; g.fillRect(R() * w, R() * h, s, s * (0.6 + R())); }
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
function pintarPanelPared(c, e) {
  // panel de pared al estilo de la nave (para la demo, sin la nave alrededor)
  const g = c.getContext('2d'), w = c.width, h = c.height;
  g.fillStyle = '#2a2244'; g.fillRect(0, 0, w, h);
  const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, 'rgba(255,255,255,.05)'); grd.addColorStop(1, 'rgba(0,0,0,.25)');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#151027'; g.lineWidth = 4;
  [[6, 6, w - 12, 150], [6, 166, w - 12, 210], [6, 386, w - 12, 120]].forEach((r) => g.strokeRect(...r));
  g.fillStyle = '#3a3060'; g.fillRect(16, 180, w - 32, 6);
  g.fillStyle = '#1b1530'; g.fillRect(0, 380, w, 4);
  if (e) { const ge = e.getContext('2d'); ge.fillStyle = '#000'; ge.fillRect(0, 0, w, h); ge.fillStyle = '#6b4fd8'; ge.fillRect(0, 376, w, 3); }
}
function pintarSuelo(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height, R = rng(4);
  g.fillStyle = '#1d1730'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#0d0a18'; g.lineWidth = 3; g.strokeRect(2, 2, w - 4, h - 4); g.beginPath(); g.moveTo(w / 2, 2); g.lineTo(w / 2, h); g.stroke();
  for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(255,255,255,${R() * 0.025})`; g.fillRect(R() * w, R() * h, 2, 2); }
  g.fillStyle = 'rgba(255,255,255,.025)'; g.fillRect(0, h / 2, w, h / 2);
}
// Sombra de contacto (mancha suave) para apoyar los muebles en el suelo sin mapas de sombras.
function pintarSombra(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height;
  const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(0,0,0,.85)'); gr.addColorStop(0.55, 'rgba(0,0,0,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
}
function pintarHumo(c) {
  const g = c.getContext('2d'), w = c.width, h = c.height, R = rng(13);
  for (let i = 0; i < 14; i++) {
    const x = w / 2 + (R() - 0.5) * w * 0.35, y = h / 2 + (R() - 0.5) * h * 0.35, r = w * (0.18 + R() * 0.2);
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }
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
