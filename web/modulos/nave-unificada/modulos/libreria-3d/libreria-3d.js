//# allFunctionsCalledOnLoad
// libreria-3d.js · La biblioteca de La Malkevnia (v2.1)
// Estanterías 3D con la biblioteca real de Malkev: lomos generados desde cada portada, a escala real,
// y un libro que se saca, se gira y enseña su ficha.
// Módulo ES autocontenido. Solo depende de 'three' (import map de la página; probado con three@0.160.0).
// API estable: crearLibreria(opciones) -> { group, dimensiones, libros, listo, init, update, dispose,
//   pick, usar, apuntar, abrir, cerrar, filtrar, coincidencias, siguiente, girarMano, abierto }
import * as THREE from 'three';

// ───────────────────────────── constantes ─────────────────────────────

const ESTADOS = {
  leyendo: { txt: 'Leyendo', c: '#7fd6ff', rotulo: 'LEYENDO AHORA' },
  leido: { txt: 'Leído', c: '#9be7c4', rotulo: 'LEÍDOS' },
  'en-estanteria': { txt: 'En la estantería', c: '#ffd59b', rotulo: 'EN LA ESTANTERÍA' },
  pendiente: { txt: 'Por leer', c: '#d9b8ff', rotulo: 'POR LEER' },
};
const ORDEN_ESTADO = { leyendo: 0, leido: 1, 'en-estanteria': 2, pendiente: 3 };

// Mueble tipo Billy (80 × 202 × 28 cm), en metros
const M = { ancho: 0.80, alto: 2.02, fondo: 0.28, tabla: 0.022, lateral: 0.03, baldas: 6, zocalo: 0.08, separacion: 0.05, margen: 0.012 };
const ANCHO_UTIL = M.ancho - 2 * M.lateral - 2 * M.margen;
const ALTO_HUECO = (M.alto - M.tabla - M.zocalo) / M.baldas;
const LUZ_BALDA = ALTO_HUECO - M.tabla;           // altura libre de cada balda
const Z_FRENTE = M.fondo / 2 - 0.004;             // canto delantero de las baldas
const DENSIDAD = 2000;                            // píxeles de lomo por metro (estanterías); opción densidadLomos
const DENSIDAD_MANO = 4000;                       // píxeles de lomo por metro (libro en la mano)
const PAGINA_LOMOS = { w: 2048, hMax: 4096, hueco: 6 };
const LUZ = 2.6;                                  // foco propio sobre las estanterías (opción luces)
const SALIDA_HOVER = 0.045, SALIDA_FILTRO = 0.026, SALIDA_PASO = 0.17;

const EJE_X = new THREE.Vector3(1, 0, 0), EJE_Y = new THREE.Vector3(0, 1, 0);
const RE_ES = /[ñáéíóúü¿¡]|\b(el|la|los|las|del|de|y|en|un|una|que|no|yo|mi|con|por|para|sobre|como|al)\b/i;

// ───────────────────────────── utilidades ─────────────────────────────

const clamp = THREE.MathUtils.clamp;
// Suelta la página un instante. Con setTimeout encadenado se esperan 4 ms cada vez; así se sigue enseguida.
const respiro = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 100003) / 100003; }
function apellido(autor) {
  const limpio = (autor || '').replace(/^(Dr\.|Dra\.|Sir)\s+/i, '').trim();
  const p = limpio.split(/\s+/); return p.length > 1 ? p[p.length - 1] : limpio;
}
const sinTildes = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
function claveSerie(l) {
  if (l.serie) return 'serie:' + l.serie.split('·')[0].replace(/#\s*[\d.]+/g, '').trim().toLowerCase();
  return 'libro:' + (l.titulo || '') + (l.autor || '');
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const damp = (vel, dt) => 1 - Math.exp(-vel * dt);
// Los mangas japoneses se encuadernan a la derecha (la portada queda en la otra cara); manhwa y manhua, como un libro occidental.
const japones = l => l.tipo === 'manga' && (l.origen || 'manga') === 'manga';

// Medidas reales aproximadas: papel de ~0,075 mm por página + tapas; misma serie, misma altura.
function medidas(l) {
  const hs = hashStr(claveSerie(l));
  if (l.tipo === 'manga') {
    const grande = l.origen === 'manhwa' || l.origen === 'manhua';
    const alto = grande ? 0.205 + hs * 0.012 : 0.176 + hs * 0.008;          // B6 japonés ≈ 17,6–18,2 cm
    return { grosor: 0.015 + hash(l._i * 3.1 + 1) * 0.006, alto, fondo: alto * 0.70 };
  }
  const alto = 0.178 + hs * 0.062;                                          // de bolsillo a tapa dura
  const tapa = alto > 0.226 ? 0.006 : 0.0025;
  const grosor = clamp((l.paginas || 320) * 0.000075 + tapa, 0.007, 0.07);
  return { grosor, alto, fondo: alto * (0.64 + hash(l._i + 7) * 0.04) };
}

// Color del lomo: el dominante de la portada, contenido en luminosidad y con un toque del púrpura de la nave.
function colorLomo(hex, tipo) {
  const c = new THREE.Color(hex || '#6b4fb3'); const hsl = {};
  c.getHSL(hsl, THREE.SRGBColorSpace);
  c.setHSL(hsl.h, clamp(hsl.s, 0.16, 0.66), clamp(hsl.l, 0.16, tipo === 'manga' ? 0.74 : 0.6), THREE.SRGBColorSpace);
  return c.lerp(new THREE.Color('#5a3d9e'), 0.18);
}
function luminanciaSRGB(c) { const o = {}; c.getRGB(o, THREE.SRGBColorSpace); return 0.2126 * o.r + 0.7152 * o.g + 0.0722 * o.b; }
const hexDe = (c, k = 1) => '#' + c.clone().multiplyScalar(k).getHexString();
const mezcla = (c, otro, t) => '#' + c.clone().lerp(new THREE.Color(otro), t).getHexString();

// ───────────────────────────── dibujo de lomos ─────────────────────────────

function estiloLomo(l, fuentes) {
  const color = colorLomo(l.color, l.tipo);
  const claro = luminanciaSRGB(color) < 0.5;
  const hs = hashStr(claveSerie(l) + '#estilo');
  const tapaDura = l.tipo !== 'manga' && l._m.alto > 0.226;
  return {
    color, tapaDura, esManga: l.tipo === 'manga',
    dir: l.tipo !== 'manga' && RE_ES.test(l.titulo || '') ? 'arriba' : 'abajo', // lomo español: de abajo arriba
    fuente: hs < 0.6 ? fuentes.titulo : fuentes.serif,
    mayus: hs > 0.35 && hs < 0.6,
    tinta: claro ? (tapaDura && hs > 0.5 ? '#ecd08e' : '#f6f0ff') : '#1b1230',
    filete: claro ? 'rgba(236,208,142,.85)' : 'rgba(30,16,60,.65)',
  };
}

// Encaja un texto en vertical dentro de [s0, s1] (coordenadas a lo largo del lomo, desde arriba).
function textoVertical(ctx, texto, r, s0, s1, e, opt) {
  const largo = s1 - s0; if (largo < 8 || !texto) return;
  const { w } = r;
  let t = e.mayus && !opt.sinMayus ? texto.toUpperCase() : texto;
  const peso = opt.peso || 600;
  const fam = opt.fuente || e.fuente;
  const maxUna = Math.min(opt.max, w * 0.6), min = opt.min;
  const anchos = new Map(), medir = (s, size) => { let a = anchos.get(s); if (a === undefined) { ctx.font = `${peso} 64px ${fam}`; anchos.set(s, a = ctx.measureText(s).width / 64); } return a * size; };
  let lineas = [t], size = maxUna;
  while (size > min && medir(t, size) > largo) size -= 0.5;
  if (medir(t, size) > largo && opt.dosLineas) {
    // dos líneas equilibradas
    const pal = t.split(' '); let mejor = null;
    for (let k = 1; k < pal.length; k++) {
      const a = pal.slice(0, k).join(' '), b = pal.slice(k).join(' ');
      const d = Math.max(a.length, b.length); if (!mejor || d < mejor.d) mejor = { a, b, d };
    }
    if (mejor) {
      let s2 = Math.min(opt.max, w * 0.36);
      while (s2 > min && Math.max(medir(mejor.a, s2), medir(mejor.b, s2)) > largo) s2 -= 0.5;
      if (Math.max(medir(mejor.a, s2), medir(mejor.b, s2)) <= largo) { lineas = [mejor.a, mejor.b]; size = s2; }
    }
  }
  if (lineas.length === 1 && medir(t, size) > largo) {
    const corte = t.search(/:|\. | - | — /);
    if (corte > 3) { t = t.slice(0, corte); lineas = [t]; size = maxUna; while (size > min && medir(t, size) > largo) size -= 0.5; }
    if (medir(t, size) > largo) {
      while (t.length > 2 && medir(t + '…', size) > largo) t = t.slice(0, -1);
      lineas = [t.trimEnd() + '…'];
    }
  }
  ctx.save();
  ctx.translate(r.x + w / 2 + (opt.dx || 0), r.y + s0 + largo / 2);
  ctx.rotate(e.dir === 'abajo' ? Math.PI / 2 : -Math.PI / 2);
  ctx.font = `${peso} ${size}px ${fam}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = opt.color || e.tinta; ctx.globalAlpha = opt.alfa ?? 1;
  if ('letterSpacing' in ctx) ctx.letterSpacing = opt.espaciado || '0px';
  const lh = size * 1.08;
  lineas.forEach((ln, i) => ctx.fillText(ln, 0, (i - (lineas.length - 1) / 2) * lh));
  ctx.restore();
}

function dibujarLomo(ctx, r, l, e, fuentes, sangrado = 0) {
  const { x, y, w, h } = r, c = e.color;
  // fondo con volumen (más marcado en tapa dura) y sangrado para que el mipmap no mezcle vecinos
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  const borde = e.tapaDura ? 0.42 : 0.6;
  g.addColorStop(0, hexDe(c, borde)); g.addColorStop(0.16, hexDe(c, 0.95));
  g.addColorStop(0.45, mezcla(c, '#ffffff', e.tapaDura ? 0.16 : 0.09)); g.addColorStop(0.8, hexDe(c, 0.92));
  g.addColorStop(1, hexDe(c, borde));
  ctx.fillStyle = g; ctx.fillRect(x - sangrado, y - sangrado, w + 2 * sangrado, h + 2 * sangrado);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  // grano sutil
  ctx.globalAlpha = 0.05; ctx.fillStyle = '#000';
  for (let i = 0; i < h; i += 3) if (hash(i * 0.37 + l._i) > 0.5) ctx.fillRect(x, y + i, w, 1);
  ctx.globalAlpha = 1;

  const dens = h / (l._m?.alto || 0.22);   // píxeles por metro de este lomo
  const f = dens / 2000;                  // escala de adornos (1 en las estanterías, 2 en la mano)
  if (!e.esManga && !e.tapaDura && l.estado !== 'pendiente' && w > 0.012 * dens) {
    // un bolsillo que se ha leído: el lomo guarda las marcas de haberlo abierto
    const marcas = 1 + Math.floor(hash(l._i * 2.3 + 4) * 2.6);
    for (let k = 0; k < marcas; k++) {
      const mx = x + w * (0.24 + 0.52 * hash(l._i * 5.1 + k * 3.7));
      for (const [dx, tono] of [[0, 'rgba(255,255,255,.17)'], [1.1 * f, 'rgba(0,0,0,.16)']]) {
        ctx.strokeStyle = tono; ctx.lineWidth = Math.max(0.8, 1.1 * f); ctx.beginPath();
        for (let j = 0; j <= 12; j++) ctx.lineTo(mx + dx + (hash(l._i + k * 7 + j) - 0.5) * 2.2 * f, y + (h * j) / 12);
        ctx.stroke();
      }
    }
  }
  // cantos algo rozados arriba y abajo
  ctx.fillStyle = 'rgba(255,255,255,.13)'; ctx.fillRect(x, y, w, Math.max(1, 1.6 * f)); ctx.fillRect(x, y + h - Math.max(1, 1.6 * f), w, Math.max(1, 1.6 * f));
  if (e.esManga) {
    // bloque superior de color, con la sigla en vertical como en los tomos japoneses
    const bloque = h * 0.17;
    ctx.fillStyle = luminanciaSRGB(c) < 0.5 ? 'rgba(255,255,255,.16)' : 'rgba(20,10,40,.18)';
    ctx.fillRect(x, y, w, bloque);
    ctx.fillStyle = e.filete; ctx.fillRect(x, y + bloque, w, Math.max(1, 2 * f));
    const sig = l.origen === 'manhwa' ? ['만', '화'] : l.origen === 'manhua' ? ['漫', '画'] : ['マ', 'ン', 'ガ'];
    const sz = Math.min(w * 0.5, bloque / (sig.length + 0.8));
    if (sz >= 6) {
      ctx.fillStyle = e.tinta; ctx.font = `700 ${sz}px ${fuentes.cjk}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      sig.forEach((ch, i) => ctx.fillText(ch, x + w / 2, y + bloque * 0.5 + (i - (sig.length - 1) / 2) * sz * 1.1));
    }
    textoVertical(ctx, l.titulo, r, h * 0.2, h * 0.78, e, { max: 0.0095 * dens, min: Math.max(5, 0.003 * dens), dosLineas: w >= 0.03 * dens });
    textoVertical(ctx, l.autor, r, h * 0.8, h * 0.95, e, { max: 0.0045 * dens, min: Math.max(4, 0.002 * dens), peso: 400, alfa: 0.8, sinMayus: true });
  } else {
    // filetes (cabezada) arriba y abajo
    ctx.fillStyle = e.filete;
    const b1 = h * 0.045, b2 = h * 0.06;
    ctx.fillRect(x, y + b1, w, Math.max(1, 2 * f)); ctx.fillRect(x, y + h - b1 - 2 * f, w, Math.max(1, 2 * f));
    if (e.tapaDura) { ctx.fillRect(x, y + b2, w, Math.max(1, f)); ctx.fillRect(x, y + h - b2 - f, w, Math.max(1, f)); }
    // autor arriba, título en medio, sello de editorial abajo
    const autor = w >= 0.02 * dens && (l.autor || '').length <= 22 ? l.autor : apellido(l.autor);
    textoVertical(ctx, autor, r, h * 0.08, h * 0.3, e, { max: 0.0065 * dens, min: Math.max(4, 0.0022 * dens), peso: 400, alfa: 0.85, espaciado: `${Math.max(0, Math.round(0.0004 * dens))}px` });
    textoVertical(ctx, l.titulo, r, h * 0.32, h * 0.86, e, { max: 0.0135 * dens, min: Math.max(5, 0.0032 * dens), dosLineas: w >= 0.03 * dens });
    const sr = Math.min(w * 0.22, h * 0.018);
    if (sr >= 2) {
      ctx.strokeStyle = e.tinta; ctx.globalAlpha = 0.7; ctx.lineWidth = Math.max(1, sr * 0.25);
      ctx.beginPath(); ctx.arc(x + w / 2, y + h * 0.915, sr, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + w / 2, y + h * 0.915, sr * 0.35, 0, Math.PI * 2); ctx.fillStyle = e.tinta; ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}

// Contraportada del libro en la mano: color del lomo, datos y ex libris de la nave.
function dibujarContra(ctx, W, H, l, e, fuentes) {
  const c = e.color, claro = luminanciaSRGB(c) < 0.5, tinta = claro ? '#f3edff' : '#1b1230';
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, mezcla(c, '#ffffff', 0.08)); g.addColorStop(1, hexDe(c, 0.7));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 0.04; ctx.fillStyle = '#000';
  for (let i = 0; i < H; i += 3) if (hash(i + l._i) > 0.5) ctx.fillRect(0, i, W, 1);
  ctx.globalAlpha = 0.3; ctx.strokeStyle = tinta; ctx.lineWidth = 2; ctx.strokeRect(26, 26, W - 52, H - 52); ctx.globalAlpha = 1;
  ctx.fillStyle = tinta; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  // título en hasta 3 líneas
  ctx.font = `600 34px ${e.fuente}`;
  const pal = (l.titulo || '').split(' '), lineas = []; let actual = '';
  for (const p of pal) { const t = actual ? actual + ' ' + p : p; if (ctx.measureText(t).width > W - 120 && actual) { lineas.push(actual); actual = p; } else actual = t; }
  if (actual) lineas.push(actual);
  if (lineas.length > 3) { lineas.length = 3; lineas[2] = lineas[2].replace(/\s*\S*$/, '') + '…'; }
  lineas.forEach((ln, i) => ctx.fillText(ln, W / 2, 104 + i * 40));
  let yy = 104 + lineas.length * 40 + 8;
  ctx.font = `400 22px ${fuentes.titulo}`; ctx.globalAlpha = 0.85; ctx.fillText(l.autor || '', W / 2, yy); ctx.globalAlpha = 1;
  yy += 30; ctx.fillRect(W / 2 - 40, yy, 80, 2); yy += 40;
  const datos = [];
  if (l.serie) datos.push(l.serie);
  if (l.anio) datos.push(String(l.anio));
  if (l.paginas) datos.push(`${l.paginas.toLocaleString('es')} páginas`);
  if (l.capitulosLeidos) datos.push(`${l.capitulosLeidos} capítulos leídos`);
  ctx.font = `400 19px ${fuentes.mono}`; ctx.globalAlpha = 0.8;
  datos.slice(0, 4).forEach((d, i) => {
    let t = d; while (t.length > 4 && ctx.measureText(t).width > W - 120) t = t.slice(0, -2);
    ctx.fillText(t === d ? d : t + '…', W / 2, yy + i * 30);
  });
  ctx.globalAlpha = 1;
  // ex libris
  const cx = W / 2, cy = H - 178, R = 76;
  ctx.strokeStyle = tinta; ctx.globalAlpha = 0.75;
  ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, R - 24, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = tinta; ctx.font = `600 14px ${fuentes.mono}`; ctx.textBaseline = 'middle';
  const lema = 'EX LIBRIS · LA MALKEVNIA · ', paso = (Math.PI * 2) / lema.length;
  for (let i = 0; i < lema.length; i++) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-Math.PI / 2 + i * paso); ctx.translate(R - 12, 0); ctx.rotate(Math.PI / 2);
    ctx.fillText(lema[i], 0, 0); ctx.restore();
  }
  // planeta con anillo en el centro del sello
  ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(cx, cy, 20, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(cx, cy, 36, 10, -0.35, 0.15 * Math.PI, 0.85 * Math.PI, true); ctx.stroke();
  ctx.globalAlpha = 0.6; ctx.font = `400 15px ${fuentes.mono}`; ctx.textBaseline = 'alphabetic';
  ctx.fillText('Biblioteca de a bordo · Cubierta 1', W / 2, H - 52);
  ctx.globalAlpha = 1;
}

function texturaCantos() {
  // rayas verticales finas: el canto de las hojas (se repite según el grosor del libro)
  const c = document.createElement('canvas'); c.width = 64; c.height = 4;
  const x = c.getContext('2d');
  x.fillStyle = '#c8bca8'; x.fillRect(0, 0, 64, 4);
  for (let i = 0; i < 64; i += 2) { x.fillStyle = `rgba(110,88,64,${0.06 + hash(i) * 0.12})`; x.fillRect(i, 0, 1, 4); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t;
}

// Fondo de una balda: el baño de luz de la tira LED de arriba, que se apaga hacia abajo y hacia los lados.
function texturaFondo() {
  const W = 128, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), img = x.createImageData(W, H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const v = j / (H - 1), u = Math.abs(i / (W - 1) - 0.5) * 2;
    const luz = (0.10 + 0.90 * Math.exp(-v * 3.1)) * (1 - 0.42 * u ** 3) * (1 - 0.5 * Math.exp(-v * 26)) * (1 - 0.35 * Math.exp((v - 1) * 9));
    const trama = 1 + (hash(i * 3.3 + j * 91.7) - 0.5) * 0.05, k = (j * W + i) * 4;
    img.data[k] = 150 * luz * trama; img.data[k + 1] = 118 * luz * trama; img.data[k + 2] = 226 * luz * trama; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ───────────────────────────── materiales instanciados ─────────────────────────────

// Cada libro es una instancia de una caja 1×1×1; el shader elige su trozo de atlas con atributos por instancia.
// Los tres lados comparten programa (en Windows cada uno tarda medio segundo en compilarse): cuál es lo dice uCara. Y los libros macizos, en la nave, van
// en el programa común de la iluminación, que sabe hacer esto mismo si se le dice con uLibro (iluminacion/comun.js).
const CARAS = { portada: 0, lomo: 1, cantos: 2 };
function parchear(mat, modo, uTiempo, holo) {
  const uCara = { value: CARAS[modo] };
  if (!holo) mat.userData.ilumComun = { u: { uLibro: { value: CARAS[modo] + 1 } } };
  mat.onBeforeCompile = sh => {
    sh.uniforms.uCara = uCara;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aLomo;
attribute vec4 aBanda;
attribute vec4 aPortada;
uniform float uCara;${holo ? '\nvarying float vHoloY;\nvarying vec2 vCara;\nvarying vec2 vMedida;' : ''}`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>
#if defined( USE_INSTANCING ) && defined( USE_MAP )
  if (uCara < 0.5) vMapUv = mix(aPortada.xy, aPortada.zw, uv);
  else if (uCara < 1.5) { vec4 rr = normal.z > 0.5 ? aLomo : aBanda; vMapUv = mix(rr.xy, rr.zw, uv); }
  else vMapUv = vec2(uv.x * length(instanceMatrix[0].xyz) / 0.05, uv.y);
#endif`);
    if (!holo) return;
    sh.uniforms.uTiempo = uTiempo;
    sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
  mat4 mundo = modelMatrix;
#ifdef USE_INSTANCING
  mundo = modelMatrix * instanceMatrix;
#endif
  vHoloY = (mundo * vec4(transformed, 1.0)).y;
  vec3 lados = vec3(length(mundo[0].xyz), length(mundo[1].xyz), length(mundo[2].xyz));
  vCara = uv;                                                       // 0–1 en cada cara de la caja
  vMedida = abs(normal.x) > 0.5 ? lados.zy : abs(normal.z) > 0.5 ? lados.xy : lados.xz;  // metros de esa cara`);
    // Luz proyectada: el color de la portada teñido de frío, líneas de barrido y las aristas del libro encendidas.
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTiempo;\nvarying float vHoloY;\nvarying vec2 vCara;\nvarying vec2 vMedida;')
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
  {
    float nivel = min(vColor.r, 1.25);                              // brillo del filtro
    float lum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
    vec3 tinte = mix(vec3(0.22, 0.38, 1.0), vec3(0.80, 0.64, 1.0), smoothstep(0.05, 0.6, lum));
    vec3 luz = mix(tinte * (0.10 * nivel + lum * 0.60), gl_FragColor.rgb * vec3(0.78, 0.86, 1.22), 0.42);
    vec2 px = max(fwidth(vCara) * vMedida, vec2(1e-6));             // metros por píxel en cada eje
    vec2 falta = min(vCara, 1.0 - vCara) * vMedida;                 // metros hasta la arista
    vec2 arista = (1.0 - smoothstep(vec2(0.0), max(vec2(0.0011), px * 1.3), falta)) * clamp(0.0011 / px, 0.12, 1.0);
    luz += vec3(0.42, 0.58, 1.0) * max(arista.x, arista.y) * 0.55 * nivel;
    float barras = 0.70 + 0.30 * smoothstep(0.2, 0.8, 0.5 + 0.5 * sin(gl_FragCoord.y * 1.55 - uTiempo * 5.0));
    float barrido = 0.88 + 0.34 * smoothstep(0.96, 1.0, sin(vHoloY * 3.0 - uTiempo * 1.3));
    float parpadeo = 0.95 + 0.05 * sin(uTiempo * 9.0 + vHoloY * 5.0);
    gl_FragColor.rgb = luz * barras * barrido * parpadeo;
  }`);
  };
  mat.customProgramCacheKey = () => `lib3d22-${holo ? 'holo' : 'solido'}`;
  return mat;
}

function geometriaBase(coverFace) {
  // coverFace 0 (+x, encuadernación occidental) o 1 (−x, manga: el lomo queda a la derecha de la portada)
  const g = new THREE.BoxGeometry(1, 1, 1);
  const idx = g.index.array, cara = f => Array.from(idx.slice(f * 6, f * 6 + 6));
  const contra = coverFace === 0 ? 1 : 0;
  const nuevo = [...cara(coverFace), ...cara(contra), ...cara(4), ...cara(2), ...cara(3), ...cara(5)];
  g.setIndex(nuevo); g.clearGroups();
  g.addGroup(0, 6, 0); g.addGroup(6, 12, 1); g.addGroup(18, 18, 2);
  // luz de la tira LED de arriba: lomo algo más claro arriba que abajo
  const pos = g.attributes.position, nor = g.attributes.normal, col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    let k = 1;
    if (nor.getZ(i) > 0.5) k = pos.getY(i) > 0 ? 1.14 : 0.78;
    else if (nor.getY(i) > 0.5) k = 0.96;
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// ───────────────────────────── CSS de la ficha ─────────────────────────────

const CSS = `
.lib3d-ficha{position:absolute;right:max(16px,env(safe-area-inset-right,0px));top:50%;transform:translateY(-50%);width:min(350px,calc(100% - 32px));
 max-height:calc(100% - 32px);overflow:auto;overscroll-behavior:contain;background:rgba(16,10,32,.88);border:1px solid rgba(170,140,255,.32);border-radius:14px;
 backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);color:#ece4ff;font-family:'Exo 2',system-ui,sans-serif;
 box-shadow:0 20px 60px rgba(0,0,0,.5),0 0 40px rgba(127,90,255,.15);padding:18px;display:grid;gap:12px;z-index:45;
 animation:lib3dIn .35s ease-out;box-sizing:border-box}
.lib3d-ficha[hidden]{display:none!important}
.lib3d-ficha:focus{outline:none}
@keyframes lib3dIn{from{opacity:0;transform:translate(16px,-50%)}to{opacity:1;transform:translate(0,-50%)}}
.lib3d-ficha .cab{display:grid;grid-template-columns:96px minmax(0,1fr);gap:14px;align-items:start;padding-right:28px}
.lib3d-ficha .por{display:block;width:96px;height:auto;aspect-ratio:2/3;border-radius:4px;box-shadow:0 6px 18px rgba(0,0,0,.5);background-color:#2a1d4a}
.lib3d-ficha .eti{font:600 10px/1 'JetBrains Mono',ui-monospace,monospace;letter-spacing:.16em;text-transform:uppercase;color:#a99cd6}
.lib3d-ficha h3{margin:6px 0 4px;font:600 19px/1.2 'Exo 2',system-ui,sans-serif;text-wrap:balance;overflow-wrap:anywhere}
.lib3d-ficha .ori{font-size:13px;color:#a99cd6;margin:0 0 4px;overflow-wrap:anywhere}
.lib3d-ficha .aut{font-size:14px;color:#d8ccff;margin:0 0 9px}
.lib3d-ficha .pill{display:inline-flex;align-items:center;gap:6px;font:600 11px/1 'JetBrains Mono',ui-monospace,monospace;padding:5px 9px;border-radius:99px;border:1px solid currentColor;letter-spacing:.06em}
.lib3d-ficha .pill::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor}
.lib3d-ficha dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:6px 14px;margin:0;font-size:13px}
.lib3d-ficha dt{color:#a99cd6}.lib3d-ficha dd{margin:0;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.lib3d-ficha .nav{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px 8px;align-items:center}
.lib3d-ficha .nav a{grid-column:1/-1;order:-1;justify-self:start}
.lib3d-ficha .nav [data-accion="siguiente"]{grid-column:3}
.lib3d-ficha .pista{margin:9px 0 0;font-size:12px;line-height:1.35;color:#a99cd6;text-wrap:balance}
.lib3d-ficha a,.lib3d-ficha button{box-sizing:border-box;font:600 12px/1 'Exo 2',system-ui,sans-serif;color:#ece4ff;background:rgba(181,155,255,.12);border:1px solid rgba(181,155,255,.35);
 border-radius:8px;padding:9px 12px;cursor:pointer;text-decoration:none;white-space:nowrap;justify-content:center;text-align:center}
.lib3d-ficha a:hover,.lib3d-ficha button:hover{background:rgba(181,155,255,.24)}
.lib3d-ficha button:disabled{opacity:.38;pointer-events:none;box-shadow:none}
.lib3d-ficha :focus-visible{outline:2px solid #7fd6ff;outline-offset:2px}
.lib3d-ficha .tecla{display:none}
@media (hover:hover){.lib3d-ficha .tecla{display:inline}}
.lib3d-ficha .x{position:absolute;top:10px;right:10px;padding:6px 9px}
@media (max-width:640px) and (min-height:481px){.lib3d-ficha{top:auto;bottom:max(12px,env(safe-area-inset-bottom,0px));transform:none;left:max(12px,env(safe-area-inset-left,0px));right:max(12px,env(safe-area-inset-right,0px));width:auto;max-height:50%;padding:14px;gap:10px;animation:none}
 .lib3d-ficha .cab{grid-template-columns:72px minmax(0,1fr)}.lib3d-ficha .por{width:72px}.lib3d-ficha .largo{display:none}
 .lib3d-ficha .nav a{grid-column:2;order:0;justify-self:stretch}.lib3d-ficha .nav button{min-width:44px}.lib3d-ficha a,.lib3d-ficha button{padding:12px 10px}.lib3d-ficha .x{width:44px;height:44px;padding:0;top:4px;right:4px}}
@media (prefers-reduced-motion:reduce){.lib3d-ficha{animation:none}}
`;

// ───────────────────────────── módulo ─────────────────────────────

/**
 * @param {object} op
 * @param {Array}  op.libros        libros y mangas (ver libreria-datos.js)
 * @param {object} [op.atlas]       ATLAS de libreria-datos.js
 * @param {string} [op.atlasUrl]    URL de portadas.jpg (las páginas siguientes y portadas-hd/ se buscan a su lado)
 * @param {boolean} [op.portadasHD=true]  láminas de portadas grandes (ATLAS.hd) para el libro en la mano y la ficha
 * @param {HTMLElement} [op.contenedor]   donde montar la ficha HTML; sin él, usa onSelect para tu propio panel
 * @param {(libro|null)=>void} [op.onSelect]
 * @param {(libro|null)=>void} [op.onHover]
 * @param {boolean} [op.luces=true]        una luz puntual suave propia
 * @param {boolean} [op.hologramas=true]   los libros por leer se ven como hologramas
 * @param {boolean} [op.deCara=true]       algunos libros enseñan la portada al final de su balda
 * @param {Array}  [op.destacados]         ids de libros que se exponen de frente al principio de su sección; por defecto, los que traen destacado: true
 * @param {string} [op.rotuloDestacados='DEL CAPITÁN']
 * @param {number} [op.densidadLomos=2000] píxeles por metro del lienzo de lomos (1000 gasta la cuarta parte de memoria)
 * @param {boolean} [op.movimientoReducido] por defecto, el ajuste del sistema
 */
export function crearLibreria(op = {}) {
  const libros = (op.libros || []).slice();
  const atlas = op.atlas || null;
  const hologramas = op.hologramas !== false;
  const reducido = op.movimientoReducido ?? (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const group = new THREE.Group(); group.name = 'libreria-3d';
  const fuentes = {
    titulo: "'Exo 2', 'Segoe UI', system-ui, sans-serif",
    serif: "Georgia, 'Times New Roman', 'Noto Serif', serif",
    mono: "'JetBrains Mono', ui-monospace, monospace",
    cjk: "'Noto Sans JP', 'Hiragino Sans', 'Yu Gothic', 'Meiryo', 'Malgun Gothic', 'Noto Sans CJK JP', sans-serif",
  };
  const desechables = new Set();
  const D = o => (desechables.add(o), o);
  const uTiempo = { value: 0 };
  const densidad = clamp(op.densidadLomos || DENSIDAD, 600, 3000);
  let vivo = true;

  // registros internos (no tocamos los objetos del llamador)
  const R = libros.map((l, i) => ({ libro: l, _i: i }));
  for (const r of R) {
    const l = r.libro;
    r.vista = { ...l, _i: r._i };
    r.m = medidas(r.vista); r.vista._m = r.m;
    r.estilo = estiloLomo(r.vista, fuentes);
    r.holo = hologramas && l.estado === 'pendiente';
  }

  // ───────── atlas de portadas ─────────
  const baseAtlas = op.atlasUrl ? new URL(op.atlasUrl, document.baseURI) : null;
  const pagsAtlas = atlas ? (atlas.paginas || [{ archivo: null, rows: atlas.rows }]) : [];
  const pad = atlas?.pad || 0, pitchW = atlas ? atlas.cellW + 2 * pad : 0, pitchH = atlas ? atlas.cellH + 2 * pad : 0;
  const porPagina = atlas ? (atlas.porPagina || atlas.cols * atlas.rows) : 0;
  const urlPagAtlas = p => (p === 0 && op.atlasUrl) ? baseAtlas.href : new URL(pagsAtlas[p].archivo, baseAtlas || document.baseURI).href;
  const cargas = [];
  const texAtlas = pagsAtlas.map((_, p) => {
    const t = D(new THREE.Texture()); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    cargas.push(pedirPagina(urlPagAtlas(p)).then(img => { t.image = img; t.flipY = img instanceof HTMLImageElement; t.needsUpdate = true; globalThis.MALKEVNIA_FIJA?.(t, true); },
      () => console.warn('[libreria-3d] no se pudo cargar', urlPagAtlas(p))));
    return t;
  });
  // La lámina entera ocupa 24 MB sin comprimir. Un <img> se descodifica al subirlo a la tarjeta, con la página parada (0,2 a 0,7 s en
  // Windows); createImageBitmap lo hace en otro hilo. A cambio, WebGL no da la vuelta a un ImageBitmap: se pide ya cabeza abajo.
  async function pedirPagina(url) {
    if (window.createImageBitmap) try {
      const r = await fetch(url); if (!r.ok) throw new Error(r.status);
      return await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    } catch { /* abierta como fichero, o un navegador sin esas opciones: como siempre */ }
    return new THREE.ImageLoader().loadAsync(url);
  }
  function rectPortada(l) {
    if (!atlas || l.portada == null) return null;
    const p = Math.floor(l.portada / porPagina), k = l.portada % porPagina;
    if (!pagsAtlas[p]) return null;
    const W = atlas.cols * pitchW, H = pagsAtlas[p].rows * pitchH;
    const x = (k % atlas.cols) * pitchW + pad, y = Math.floor(k / atlas.cols) * pitchH + pad;
    return { p, x, y, w: atlas.cellW, h: atlas.cellH, W, H };
  }
  // Portadas grandes: láminas con 12 cada una, ordenadas como la estantería. Se descarga la del libro que se saca.
  const hd = op.portadasHD === false ? null : atlas?.hd || null;
  const laminas = new Map(); // k -> { uso, promesa }
  function pedirLamina(k) {
    let e = laminas.get(k);
    if (!e) {
      const img = new Image(); img.crossOrigin = 'anonymous'; img.decoding = 'async';
      e = { promesa: new Promise(res => {
        img.onload = () => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => res(img));
        img.onerror = () => { laminas.delete(k); console.warn('[libreria-3d] no se pudo cargar', img.src); res(null); };
      }) };
      img.src = new URL(hd.laminas[k], baseAtlas || document.baseURI).href; laminas.set(k, e);
      if (laminas.size > 3) laminas.delete([...laminas.entries()].filter(([c]) => c !== k).sort((a, b) => a[1].uso - b[1].uso)[0][0]);
    }
    e.uso = performance.now(); return e.promesa;
  }
  function rectHD(l) {
    if (!hd || l.hd == null) return null;
    const i = l.hd % hd.porLamina;
    return { k: Math.floor(l.hd / hd.porLamina), x: (i % hd.cols) * hd.w, y: Math.floor(i / hd.cols) * hd.h, w: hd.w, h: hd.h };
  }

  // ───────── reparto en estanterías ─────────
  // Cada sección (libros, manga) ocupa sus propios módulos. Los libros se reparten parejos entre todas
  // las baldas de la sección, con grupos a izquierda o derecha, pilas tumbadas, algún libro inclinado
  // y adornos en el hueco que queda: una estantería vivida, no un almacén.
  const ord = (a, b) => (ORDEN_ESTADO[a.libro.estado] ?? 9) - (ORDEN_ESTADO[b.libro.estado] ?? 9)
    || apellido(a.libro.autor).localeCompare(apellido(b.libro.autor), 'es')
    || (a.libro.serie || a.libro.titulo || '').localeCompare(b.libro.serie || b.libro.titulo || '', 'es', { numeric: true });
  const idsDestacados = new Set(op.destacados || libros.filter(l => l.destacado).map(l => l.id));
  const secciones = [
    { nombre: 'LIBROS', items: R.filter(r => r.libro.tipo !== 'manga') },
    { nombre: 'MANGA', items: R.filter(r => r.libro.tipo === 'manga') },
  ].filter(s => s.items.length);
  for (const s of secciones) {
    s.destacados = s.items.filter(r => idsDestacados.has(r.libro.id));
    s.items = s.items.filter(r => !idsDestacados.has(r.libro.id)).sort(ord);
  }
  const yBalda = b => M.zocalo + b * ALTO_HUECO + M.tabla;
  const EJE_Z = new THREE.Vector3(0, 0, 1);

  const viveza = r => { const o = r.estilo.color.getHSL({}, THREE.SRGBColorSpace); return o.s * (1 - Math.abs(2 * o.l - 1)); };
  function maquetarSeccion(sec, moInicio, nMod) {
    const filasS = [], items = sec.items.slice();
    const total = items.reduce((s, r) => s + r.m.grosor, 0);
    const nBaldas = nMod * M.baldas;
    const cuota = total / nBaldas;
    let i = 0, ultimoEstado = null;
    const quedan = () => i < items.length;
    for (let k = 0; k < nBaldas; k++) {
      const mo = moInicio + Math.floor(k / M.baldas), b = M.baldas - 1 - (k % M.baldas);
      const fila = { modulo: mo, balda: b, usado: 0, desplazamiento: 0, piezas: [], rotulos: [] };
      filasS.push(fila);
      const sem = hashStr(`${sec.nombre}-${k}`);
      const ultima = k === nBaldas - 1;
      const meta = ultima ? Infinity : cuota * (0.85 + hash(sem * 91) * 0.3);
      const base = yBalda(b);
      let x = 0, consumido = 0;
      const rotulo = (texto, color) => {
        const prev = fila.rotulos.at(-1); let rx = x;
        if (prev && rx - prev.x < 0.104) rx = prev.x + 0.104;
        if (rx <= ANCHO_UTIL - 0.1) fila.rotulos.push({ x: rx, texto, color });
      };
      const poner = (r, tipo, pos, quat) => { const p = { r, tipo, pos, quat, fila }; fila.piezas.push(p); return p; };
      const ponerDeCara = (r, x0) => { // con la portada a la vista, un poco recostado hacia atrás
        const m = r.m, inclin = 0.12;
        const q = new THREE.Quaternion().setFromAxisAngle(EJE_X, -inclin)
          .multiply(new THREE.Quaternion().setFromAxisAngle(EJE_Y, japones(r.libro) ? Math.PI / 2 : -Math.PI / 2));
        poner(r, 'frente', new THREE.Vector3(x0 + m.fondo / 2, base + (m.alto / 2) * Math.cos(inclin) + (m.grosor / 2) * Math.sin(inclin), Z_FRENTE - 0.075), q);
      };
      // destacados de frente, al principio de la sección
      if (k === 0 && sec.destacados.length) {
        rotulo(op.rotuloDestacados || 'DEL CAPITÁN', '#ffd59b');
        for (const r of sec.destacados) { ponerDeCara(r, x + 0.01); x += r.m.fondo + 0.035; }
      }
      const restantes = items.length - i;
      const conPila = !ultima && restantes > 6 && hash(sem * 13) < 0.34 && meta > 0.2;
      const kPila = conPila ? 2 + Math.floor(hash(sem * 7) * 3) : 0;
      const reservaPila = conPila ? 0.27 : 0;
      // libros de pie
      while (quedan()) {
        const r = items[i], g = r.m.grosor;
        if (fila.piezas.length && consumido + g / 2 > meta - kPila * 0.022) break;
        if (x + g > ANCHO_UTIL - reservaPila) break;
        const est = r.libro.estado;
        if (est !== ultimoEstado) { rotulo(ESTADOS[est]?.rotulo || String(est).toUpperCase(), ESTADOS[est]?.c || '#ccc'); ultimoEstado = est; }
        poner(r, 'erguido', new THREE.Vector3(x + g / 2, base + r.m.alto / 2, Z_FRENTE - 0.01 - hash(r._i + 5) * 0.006 - r.m.fondo / 2), new THREE.Quaternion());
        x += g + 0.0008 + (hash(r._i + 11) < 0.04 ? 0.01 : hash(r._i + 13) * 0.0014);
        consumido += g; i++;
      }
      if (conPila && quedan()) {
        // pila tumbada al final: no mezcla estados y cabe en altura
        const cand = []; let altura = 0;
        while (quedan() && cand.length < kPila) {
          const r = items[i];
          if (r.libro.estado !== ultimoEstado || altura + r.m.grosor > LUZ_BALDA - 0.03) break;
          cand.push(r); altura += r.m.grosor; i++;
        }
        if (cand.length) {
          cand.sort((a, c) => c.m.alto - a.m.alto);
          const ancho = cand[0].m.alto, x0 = Math.min(x + 0.025, ANCHO_UTIL - ancho - 0.004);
          let y = base;
          for (const r of cand) {
            const m = r.m;
            const giro = r.estilo.dir === 'abajo' ? Math.PI / 2 : -Math.PI / 2; // portada arriba (inglés) o abajo (español): el lomo se lee
            const q = new THREE.Quaternion().setFromAxisAngle(EJE_Y, (hash(r._i + 17) - 0.5) * 0.07).multiply(new THREE.Quaternion().setFromAxisAngle(EJE_Z, giro));
            poner(r, 'tumbado', new THREE.Vector3(x0 + ancho / 2 + (hash(r._i + 19) - 0.5) * 0.01, y + m.grosor / 2 + 0.0004, Z_FRENTE - 0.012 - m.fondo / 2), q);
            y += m.grosor + 0.0006; consumido += m.grosor;
          }
          x = x0 + ancho;
        }
      } else if (quedan() && fila.piezas.length > 3 && hash(sem * 29) < 0.42) {
        // un libro inclinado, apoyado en el último que está de pie
        const r = items[i], m = r.m, prev = fila.piezas.at(-1);
        if (prev.tipo === 'erguido' && r.libro.estado === ultimoEstado) {
          const th = 0.13 + hash(r._i + 23) * 0.12;
          const xPrev = prev.pos.x + prev.r.m.grosor / 2;
          const px = xPrev + Math.min(m.alto * Math.sin(th), prev.r.m.alto * Math.tan(th)) + 0.0015;
          if (px + m.grosor * Math.cos(th) < ANCHO_UTIL - 0.01) {
            poner(r, 'inclinado', new THREE.Vector3(px + (m.grosor / 2) * Math.cos(th) - (m.alto / 2) * Math.sin(th),
              base + (m.grosor / 2) * Math.sin(th) + (m.alto / 2) * Math.cos(th), Z_FRENTE - 0.012 - m.fondo / 2),
              new THREE.Quaternion().setFromAxisAngle(EJE_Z, th));
            x = px + m.grosor * Math.cos(th); consumido += m.grosor; i++;
          }
        }
      }
      // y en muchas baldas uno de cara, como en una librería: entre los siguientes, el de portada más viva
      if (op.deCara !== false && quedan() && fila.piezas.length > 2 && !(k === 0 && sec.destacados.length) && hash(sem * 53) < 0.8) {
        const r = items.slice(i, i + 4).filter(c => c.libro.estado === ultimoEstado && atlas && c.libro.portada != null
          && x + 0.024 + c.m.fondo < ANCHO_UTIL - 0.006).sort((a, c) => viveza(c) - viveza(a))[0];
        if (r) { items.splice(items.indexOf(r), 1); ponerDeCara(r, x + 0.024); x += 0.024 + r.m.fondo; consumido += r.m.grosor; }
      }
      fila.usado = x;
      // algunas baldas agrupan los libros a la derecha (nunca la de los destacados)
      if (fila.piezas.length && !(k === 0 && sec.destacados.length) && hash(sem * 41) < 0.4) {
        const d = ANCHO_UTIL - x; fila.desplazamiento = d;
        for (const p of fila.piezas) p.pos.x += d;
        for (const r of fila.rotulos) r.x += d;
      }
    }
    return quedan() ? null : filasS;
  }

  const filas = [];
  const etiquetas = [];
  let modulo = 0;
  for (const sec of secciones) {
    const total = sec.items.reduce((s, r) => s + r.m.grosor, 0) + sec.destacados.reduce((s, r) => s + r.m.fondo + 0.035, 0);
    let nMod = Math.max(1, Math.ceil(total / (ANCHO_UTIL * M.baldas * 0.6)));
    let res;
    while (!(res = maquetarSeccion(sec, modulo, nMod))) nMod++;
    filas.push(...res);
    etiquetas.push({ nombre: sec.nombre, desde: modulo, hasta: modulo + nMod - 1, total: sec.items.length + sec.destacados.length });
    modulo += nMod;
  }
  const nModulos = Math.max(1, modulo);
  const anchoTotal = nModulos * M.ancho + (nModulos - 1) * M.separacion;
  const xModulo = i => -anchoTotal / 2 + M.ancho / 2 + i * (M.ancho + M.separacion);
  const xInterior = i => xModulo(i) - M.ancho / 2 + M.lateral + M.margen;
  const piezas = [];
  for (const f of filas) for (const p of f.piezas) { p.pos.x += xInterior(f.modulo); piezas.push(p); }

  // ───────── mueble (cajas instanciadas por material: pocas llamadas de dibujo) ─────────
  const ocluyentes = [];
  const geoCaja = D(new THREE.BoxGeometry(1, 1, 1));
  const texFondo = D(texturaFondo());
  const matMadera = D(new THREE.MeshStandardMaterial({ color: '#35295c', roughness: 0.68, metalness: 0.08 }));
  const matFondo = D(new THREE.MeshStandardMaterial({ color: '#4a3a7d', map: texFondo, emissive: '#7a5cd6', emissiveMap: texFondo, emissiveIntensity: 0.42, roughness: 0.85, metalness: 0 }));
  const matBorde = D(new THREE.MeshStandardMaterial({ color: '#43356f', roughness: 0.34, metalness: 0.42 }));
  const matLed = D(new THREE.MeshStandardMaterial({ color: '#cbb6ff', emissive: '#a98bff', emissiveIntensity: 1.5 }));
  const matLedCian = D(new THREE.MeshStandardMaterial({ color: '#bff0ff', emissive: '#7fd6ff', emissiveIntensity: 0.9 }));
  const matProyector = D(new THREE.MeshStandardMaterial({ color: '#bff0ff', emissive: '#6fd0ff', emissiveIntensity: 2.2 }));
  const lotesCaja = new Map();
  const cajaI = (w, h, d, mat, x, y, z, ocluye = false) => {
    const k = mat.uuid + (ocluye ? '+' : '');
    if (!lotesCaja.has(k)) lotesCaja.set(k, { mat, ocluye, m: [] });
    lotesCaja.get(k).m.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(w, h, d)));
  };
  const caja = (w, h, d, mat, x, y, z, padre) => { // cajas sueltas (adornos con giro propio)
    const o = new THREE.Mesh(geoCaja, mat); o.scale.set(w, h, d); o.position.set(x, y, z); padre.add(o); return o;
  };
  for (let i = 0; i < nModulos; i++) {
    const cx = xModulo(i), interior = M.ancho - 2 * M.lateral;
    for (const s of [-1, 1]) {
      cajaI(M.lateral, M.alto, M.fondo, matBorde, cx + s * (M.ancho - M.lateral) / 2, M.alto / 2, 0, true);
      cajaI(0.008, M.alto - M.zocalo - 0.12, 0.008, matLedCian, cx + s * (M.ancho / 2 - M.lateral - 0.004), (M.alto + M.zocalo) / 2, Z_FRENTE - 0.004);
    }
    cajaI(M.ancho, M.tabla, M.fondo, matBorde, cx, M.alto - M.tabla / 2, 0, true);
    cajaI(M.ancho, M.zocalo, M.fondo, matBorde, cx, M.zocalo / 2, 0, true);
    cajaI(M.ancho - 0.06, 0.004, 0.004, matLedCian, cx, M.zocalo - 0.012, M.fondo / 2 + 0.002);
    const atras = -M.fondo / 2 + 0.012;
    for (let b = 0; b < M.baldas; b++) {
      const y = M.zocalo + b * ALTO_HUECO;
      cajaI(interior, ALTO_HUECO, 0.012, matFondo, cx, y + M.tabla + ALTO_HUECO / 2, -M.fondo / 2 + 0.006, true);
      cajaI(interior, M.tabla, Z_FRENTE - atras, matMadera, cx, y + M.tabla / 2, (Z_FRENTE + atras) / 2, true);
      // canto metálico de la balda y tira LED bajo la balda de encima
      cajaI(interior, M.tabla * 0.8, 0.004, matBorde, cx, y + M.tabla / 2, Z_FRENTE + 0.002);
      cajaI(interior - 0.03, 0.008, 0.01, matLed, cx, y + ALTO_HUECO - 0.006, Z_FRENTE - 0.02);
    }
  }
  // proyectores bajo los hologramas
  for (const f of filas) {
    let a = Infinity, z = -Infinity;
    for (const p of f.piezas) if (p.r.holo) {
      const medio = p.tipo === 'frente' ? p.r.m.fondo / 2 : p.tipo === 'tumbado' ? p.r.m.alto / 2 : p.r.m.grosor / 2;
      a = Math.min(a, p.pos.x - medio); z = Math.max(z, p.pos.x + medio);
    }
    if (z > a) cajaI(z - a, 0.003, 0.006, matProyector, (a + z) / 2, yBalda(f.balda) + 0.0015, Z_FRENTE - 0.004);
  }
  const mallasMueble = [];
  for (const { mat, ocluye, m } of lotesCaja.values()) {
    const im = new THREE.InstancedMesh(geoCaja, mat, m.length); im.name = 'mueble';
    m.forEach((mx, i) => im.setMatrixAt(i, mx));
    im.computeBoundingSphere(); group.add(im); mallasMueble.push(im);
    if (ocluye) ocluyentes.push(im);
  }

  // ───────── rótulos (placas de sección y etiquetas de balda) ─────────
  const lienzosTexto = [];
  function placaTexto(texto, anchoM, altoM, color, opciones = {}) {
    const W = opciones.W || 512, H = Math.round(W * altoM / anchoM);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const t = D(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const mat = D(new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }));
    const geo = D(new THREE.PlaneGeometry(anchoM, altoM));
    const mesh = new THREE.Mesh(geo, mat);
    const pintar = () => {
      const x = c.getContext('2d'); x.clearRect(0, 0, W, H);
      x.fillStyle = opciones.fondo || 'rgba(20,12,40,.82)'; x.strokeStyle = color; x.lineWidth = Math.max(2, H * 0.05);
      x.beginPath();
      if (x.roundRect) x.roundRect(x.lineWidth, x.lineWidth, W - 2 * x.lineWidth, H - 2 * x.lineWidth, H * 0.2); else x.rect(x.lineWidth, x.lineWidth, W - 2 * x.lineWidth, H - 2 * x.lineWidth);
      x.fill(); x.stroke();
      x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle';
      if ('letterSpacing' in x) x.letterSpacing = opciones.espaciado || '0px';
      let size = H * 0.5; const fam = opciones.fuente || fuentes.mono;
      x.font = `600 ${size}px ${fam}`; while (x.measureText(texto).width > W * 0.86 && size > 6) { size -= 1; x.font = `600 ${size}px ${fam}`; }
      x.fillText(texto, W / 2, H * 0.54); t.needsUpdate = true;
    };
    lienzosTexto.push({ c, pintar }); t.version = 0;
    return mesh;
  }
  for (const e of etiquetas) {
    const ancho = Math.min(0.62, (e.hasta - e.desde + 1) * M.ancho * 0.7);
    const p = placaTexto(`${e.nombre} · ${e.total}`, ancho, ancho / 7.5, '#e9e2ff', { fuente: `'Orbitron', ${fuentes.titulo}`, W: 768, espaciado: '3px' });
    p.position.set((xModulo(e.desde) + xModulo(e.hasta)) / 2, M.alto + 0.07, M.fondo / 2 - 0.03); group.add(p);
  }
  // etiquetas de balda: todas en un mismo lienzo y una sola malla (una llamada de dibujo)
  {
    const lista = filas.flatMap(f => f.rotulos.map(r => ({ ...r, f })));
    if (lista.length) {
      const EW = 384, EH = 64, AW = 0.1, AH = 0.0165;
      const c = document.createElement('canvas'); c.width = EW; c.height = EH * lista.length;
      const t = D(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const pos = [], uv = [], ind = [];
      lista.forEach((r, k) => {
        const x = xInterior(r.f.modulo) + r.x + 0.052, y = M.zocalo + r.f.balda * ALTO_HUECO + M.tabla / 2, z = Z_FRENTE + 0.0045;
        pos.push(x - AW / 2, y - AH / 2, z, x + AW / 2, y - AH / 2, z, x + AW / 2, y + AH / 2, z, x - AW / 2, y + AH / 2, z);
        const v0 = 1 - (k + 1) / lista.length, v1 = 1 - k / lista.length;
        uv.push(0, v0, 1, v0, 1, v1, 0, v1);
        ind.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3);
      });
      const g = D(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ind);
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, D(new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false })));
      mesh.name = 'etiquetas-balda'; group.add(mesh);
      const pintar = () => {
        const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height);
        lista.forEach((r, k) => {
          const oy = k * EH, lw = 3;
          x.fillStyle = 'rgba(14,9,28,.92)'; x.strokeStyle = r.color; x.lineWidth = lw;
          x.beginPath();
          if (x.roundRect) x.roundRect(lw, oy + lw, EW - 2 * lw, EH - 2 * lw, EH * 0.2); else x.rect(lw, oy + lw, EW - 2 * lw, EH - 2 * lw);
          x.fill(); x.stroke();
          x.fillStyle = r.color; x.textAlign = 'center'; x.textBaseline = 'middle';
          if ('letterSpacing' in x) x.letterSpacing = '1px';
          let size = 30; x.font = `600 ${size}px ${fuentes.mono}`;
          while (x.measureText(r.texto).width > EW * 0.86 && size > 8) { size -= 1; x.font = `600 ${size}px ${fuentes.mono}`; }
          x.fillText(r.texto, EW / 2, oy + EH * 0.54);
        });
        t.needsUpdate = true;
      };
      lienzosTexto.push({ c, pintar }); t.version = 0;
    }
  }

  // ───────── adornos en los huecos libres ─────────
  const giratorios = [];
  const geoEsfera = D(new THREE.SphereGeometry(1, 32, 16)), geoAnillo = D(new THREE.RingGeometry(1.35, 1.9, 48));
  const geoCil = D(new THREE.CylinderGeometry(1, 1, 1, 24)), geoCono = D(new THREE.ConeGeometry(1, 1, 16));
  const geoCristal = D(new THREE.OctahedronGeometry(1, 0));
  const coloresPlaneta = ['#8a6cff', '#5fc9c4', '#e0a35f', '#c86bd8'];
  const matsPlaneta = coloresPlaneta.map(c => D(new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.18, roughness: 0.45 })));
  const matAnillo = D(new THREE.MeshStandardMaterial({ color: '#d7c8ff', metalness: 0.8, roughness: 0.25, side: THREE.DoubleSide }));
  const matMaceta = D(new THREE.MeshStandardMaterial({ color: '#3a2d63', roughness: 0.35, metalness: 0.5 }));
  const matHoja = D(new THREE.MeshStandardMaterial({ color: '#57c49a', emissive: '#1b5a45', emissiveIntensity: 0.3, roughness: 0.6 }));
  const matCohete = D(new THREE.MeshStandardMaterial({ color: '#e8e2f6', roughness: 0.35, metalness: 0.4 }));
  const matVentana = D(new THREE.MeshStandardMaterial({ color: '#7fd6ff', emissive: '#7fd6ff', emissiveIntensity: 1.2 }));
  const matCristal = D(new THREE.MeshStandardMaterial({ color: '#b9a2ff', emissive: '#7a4dff', emissiveIntensity: 0.5, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.88 }));
  // anchura que ocupa cada adorno (para no chocar con libros ni laterales)
  const ANCHO_ADORNO = { planeta: 0.2, planta: 0.11, cohete: 0.08, cristal: 0.08, sujetalibros: 0.06 };
  const adornos = [];
  function adorno(tipo, x, y, z, s) {
    const g = new THREE.Group(); g.position.set(x, y, z); group.add(g); adornos.push(g);
    if (tipo === 'planeta') {
      caja(0.06, 0.012, 0.06, matBorde, 0, 0.006, 0, g);
      caja(0.008, 0.02, 0.008, matBorde, 0, 0.022, 0, g);
      const p = new THREE.Group(); p.position.y = 0.085; g.add(p);
      const esf = new THREE.Mesh(geoEsfera, matsPlaneta[Math.floor(s * 4) % 4]); esf.scale.setScalar(0.05); p.add(esf);
      const an = new THREE.Mesh(geoAnillo, matAnillo); an.scale.setScalar(0.05); an.rotation.x = Math.PI / 2.4; an.rotation.y = (s - 0.5) * 0.6; p.add(an);
      giratorios.push(p);
    } else if (tipo === 'planta') {
      const m = new THREE.Mesh(geoCil, matMaceta); m.scale.set(0.045, 0.07, 0.045); m.position.y = 0.035; g.add(m);
      for (let k = 0; k < 7; k++) {
        const h = new THREE.Mesh(geoCono, matHoja); const a = (k / 7) * Math.PI * 2 + s;
        h.scale.set(0.012, 0.09 + hash(k + s * 10) * 0.06, 0.012);
        h.position.set(Math.cos(a) * 0.02, 0.1 + h.scale.y / 2 - 0.02, Math.sin(a) * 0.02);
        h.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); g.add(h);
      }
    } else if (tipo === 'cohete') {
      caja(0.05, 0.01, 0.05, matBorde, 0, 0.005, 0, g);
      const cu = new THREE.Mesh(geoCil, matCohete); cu.scale.set(0.018, 0.12, 0.018); cu.position.y = 0.075; g.add(cu);
      const pu = new THREE.Mesh(geoCono, matCohete); pu.scale.set(0.018, 0.045, 0.018); pu.position.y = 0.157; g.add(pu);
      const ve = new THREE.Mesh(geoEsfera, matVentana); ve.scale.setScalar(0.007); ve.position.set(0, 0.1, 0.016); g.add(ve);
      for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2; const al = caja(0.004, 0.035, 0.022, matsPlaneta[0], Math.cos(a) * 0.022, 0.03, Math.sin(a) * 0.022, g); al.rotation.y = -a; }
      g.rotation.y = s * 2;
    } else if (tipo === 'cristal') {
      const pie = new THREE.Mesh(geoCil, matBorde); pie.scale.set(0.03, 0.016, 0.03); pie.position.y = 0.008; g.add(pie);
      const c = new THREE.Mesh(geoCristal, matCristal); c.scale.set(0.028, 0.055, 0.028); c.position.y = 0.075; g.add(c);
      giratorios.push(c);
    } else if (tipo === 'sujetalibros') {
      const lado = s; // -1: el hueco está a la izquierda de los libros; 1: a la derecha
      caja(0.012, 0.13, 0.11, matBorde, 0, 0.065, 0, g);
      caja(0.05, 0.004, 0.11, matBorde, -lado * 0.025, 0.002, 0, g);
    }
    return g;
  }
  const GRANDES = ['planeta', 'planta', 'cohete', 'cristal'], PEQUENOS = ['planta', 'cohete', 'cristal'];
  for (const f of filas) {
    const base = yBalda(f.balda), x0 = xInterior(f.modulo), s = hashStr(`${f.modulo}-${f.balda}`);
    const libre = ANCHO_UTIL - f.usado;
    if (!f.piezas.length) {
      if (s < 0.25) continue;
      adorno(GRANDES[Math.floor(s * 4) % 4], x0 + ANCHO_UTIL * (0.3 + s * 0.15), base, -0.01, s);
      if (s > 0.6) adorno(PEQUENOS[Math.floor(s * 7) % 3], x0 + ANCHO_UTIL * 0.78, base, 0, 1 - s);
      continue;
    }
    // el hueco libre está a la derecha de los libros, o a la izquierda si la balda va alineada a la derecha
    const derecha = f.desplazamiento > 0;
    const ini = derecha ? 0 : f.usado, fin = derecha ? f.desplazamiento : ANCHO_UTIL;
    const borde = derecha ? f.piezas[0] : f.piezas.at(-1);
    let cursor = 0.012;
    if (libre > 0.035 && borde.tipo === 'erguido') {
      adorno('sujetalibros', x0 + (derecha ? fin - 0.008 : ini + 0.008), base, Z_FRENTE - 0.075, derecha ? -1 : 1);
      cursor += 0.03;
    }
    const tipo = libre > 0.26 ? GRANDES[Math.floor(s * 4) % 4] : PEQUENOS[Math.floor(s * 3) % 3];
    const ancho = ANCHO_ADORNO[tipo];
    if (libre - cursor > ancho + 0.03) {
      const hueco = libre - cursor;
      const centro = derecha ? fin - cursor - Math.min(hueco * 0.5, 0.2) : ini + cursor + Math.min(hueco * 0.5, 0.2);
      adorno(tipo, x0 + centro, base, -0.005, s);
      if (hueco > ancho + 0.3 && s > 0.45) {
        const t2 = PEQUENOS[Math.floor(s * 11) % 3];
        adorno(t2, x0 + (derecha ? ini + 0.07 : fin - 0.07), base, -0.01, 1 - s);
      }
    }
  }

  // Los adornos quietos se convierten en mallas instanciadas por (geometría, material); los que giran se quedan sueltos.
  {
    group.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
    const moviles = new Set(); for (const g of giratorios) g.traverse(o => moviles.add(o));
    const cubos = new Map(), quitar = [];
    for (const g of adornos) g.traverse(o => {
      if (!o.isMesh || moviles.has(o)) return;
      const k = o.geometry.uuid + '|' + o.material.uuid;
      if (!cubos.has(k)) cubos.set(k, { geo: o.geometry, mat: o.material, m: [] });
      cubos.get(k).m.push(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); quitar.push(o);
    });
    for (const o of quitar) o.parent.remove(o);
    for (const { geo, mat, m } of cubos.values()) {
      const im = new THREE.InstancedMesh(geo, mat, m.length); im.name = 'adornos';
      m.forEach((mx, i) => im.setMatrixAt(i, mx)); im.computeBoundingSphere(); group.add(im); mallasMueble.push(im);
    }
  }

  // ───────── luz propia ─────────
  const luces = [];
  if (op.luces !== false) {
    const l = new THREE.PointLight('#c3b0ff', LUZ, Math.max(4.5, anchoTotal * 1.8), 1.3);
    l.position.set(0, M.alto + 0.4, 0.85); // por encima de la cabeza: no quema el libro que tienes en la mano
    group.add(l); luces.push(l);
  }

  // ───────── atlas de lomos (páginas de canvas) ─────────
  const ordenSlots = piezas.map((p, k) => k);
  const paginasLomo = [];
  {
    let pag = null, x = 0, y = 0, filaH = 0;
    const nueva = () => { pag = { slots: [], h: 0 }; paginasLomo.push(pag); x = 0; y = 0; filaH = 0; };
    nueva();
    const gap = PAGINA_LOMOS.hueco;
    for (const k of ordenSlots) {
      const r = piezas[k].r;
      const w = Math.max(6, Math.round(r.m.grosor * densidad)), h = Math.round(r.m.alto * densidad);
      if (x + w + gap > PAGINA_LOMOS.w) { x = 0; y += filaH + gap; filaH = 0; }
      if (y + h + gap > PAGINA_LOMOS.hMax) { nueva(); }
      r.slot = { pag: paginasLomo.length - 1, x: x + gap / 2, y: y + gap / 2, w, h };
      x += w + gap; filaH = Math.max(filaH, h); pag.h = Math.max(pag.h, y + h + gap);
    }
    for (const p of paginasLomo) {
      p.canvas = document.createElement('canvas'); p.canvas.width = PAGINA_LOMOS.w; p.canvas.height = Math.ceil(p.h / 4) * 4;
      p.tex = D(new THREE.CanvasTexture(p.canvas)); p.tex.colorSpace = THREE.SRGBColorSpace; p.tex.anisotropy = 4;
      p.tex.version = 0;   // sin pintar: que nadie la suba en blanco
    }
  }
  // Son 227 lomos: de un tirón paran la página 0,15 s en plena carga, así que se suelta cada pocos milisegundos.
  // La textura no se sube hasta que están todos, y si hay que repintar a medias (llegó otra letra), se empieza de nuevo.
  let tanda = 0;
  async function pintarLomos() {
    const esta = ++tanda;
    for (const p of paginasLomo) { const ctx = p.canvas.getContext('2d'); ctx.fillStyle = '#2a1d4a'; ctx.fillRect(0, 0, p.canvas.width, p.canvas.height); }
    let t = performance.now();
    for (const f of [
      ...piezas.map(({ r }) => () => dibujarLomo(paginasLomo[r.slot.pag].canvas.getContext('2d'), r.slot, r.vista, r.estilo, fuentes, PAGINA_LOMOS.hueco / 2)),
      ...lienzosTexto.map(l => l.pintar),
    ]) {
      if (performance.now() - t > 8) { await respiro(); t = performance.now(); }
      if (!vivo || esta !== tanda) return;
      f();
    }
    for (const p of paginasLomo) { p.tex.needsUpdate = true; globalThis.MALKEVNIA_FIJA?.(p.tex); }
  }

  // ───────── libros instanciados ─────────
  const texCantos = D(texturaCantos());
  const geoOcc = D(geometriaBase(0)), geoManga = D(geometriaBase(1));
  const matsCache = new Map();
  function materiales(pagLomo, pagPortada, holo) {
    const k = `${pagLomo}|${pagPortada}|${holo}`;
    if (matsCache.has(k)) return matsCache.get(k);
    const mapLomo = paginasLomo[pagLomo].tex, mapPortada = pagPortada === 'L' ? mapLomo : texAtlas[pagPortada];
    const comun = holo
      ? { transparent: true, opacity: 0.62, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true, toneMapped: false, fog: false }
      : { vertexColors: true };
    const Mat = holo ? THREE.MeshBasicMaterial : THREE.MeshStandardMaterial;
    const extra = holo ? {} : { roughness: 0.55, metalness: 0.03 };
    const mats = [
      parchear(D(new Mat({ map: mapPortada, ...comun, ...extra })), 'portada', uTiempo, holo),
      parchear(D(new Mat({ map: mapLomo, ...comun, ...(holo ? {} : { roughness: 0.62, metalness: 0.05 }) })), 'lomo', uTiempo, holo),
      parchear(D(new Mat({ map: texCantos, ...comun, ...(holo ? { opacity: 0.3 } : { roughness: 0.9 }) })), 'cantos', uTiempo, holo),
    ];
    matsCache.set(k, mats); return mats;
  }
  // Los hologramas se pintan en dos pasadas: primero solo profundidad y luego la luz, para que se vea la cara
  // de delante de cada libro y no se transparenten unos sobre otros.
  const matProfundidad = D(new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
  const lotes = new Map();
  for (const [n, pz] of piezas.entries()) {
    const r = pz.r, l = r.libro;
    const rp = rectPortada(l);
    r.rectPortada = rp;
    const k = `${japones(l) ? 'm' : 'o'}|${r.holo ? 1 : 0}|${r.slot.pag}|${rp ? rp.p : 'L'}`;
    if (!lotes.has(k)) lotes.set(k, { k, manga: japones(l), holo: r.holo, pagLomo: r.slot.pag, pagPortada: rp ? rp.p : 'L', piezas: [] });
    const lote = lotes.get(k); pz.lote = lote; pz.inst = lote.piezas.length; pz.n = n; lote.piezas.push(pz);
  }
  const mallas = [];
  const tmpM = new THREE.Matrix4(), tmpS = new THREE.Vector3(), tmpC = new THREE.Color();
  for (const lote of lotes.values()) {
    const n = lote.piezas.length;
    const im = new THREE.InstancedMesh(lote.manga ? geoManga : geoOcc, materiales(lote.pagLomo, lote.pagPortada, lote.holo), n);
    im.name = 'libros'; im.userData.lote = lote;
    const aL = new Float32Array(n * 4), aB = new Float32Array(n * 4), aP = new Float32Array(n * 4);
    lote.piezas.forEach((pz, i) => {
      const r = pz.r, s = r.slot, pg = paginasLomo[s.pag], W = pg.canvas.width, H = pg.canvas.height;
      const U = v => v / W, V = v => 1 - v / H, e = 0.5;
      aL.set([U(s.x + e), V(s.y + s.h - e), U(s.x + s.w - e), V(s.y + e)], i * 4);
      aB.set([U(s.x + s.w * 0.35), V(s.y + s.h * 0.03), U(s.x + s.w * 0.65), V(s.y + 2)], i * 4);
      const rp = r.rectPortada;
      if (rp) {
        const Ua = v => v / rp.W, Va = v => 1 - v / rp.H;
        aP.set([Ua(rp.x + e), Va(rp.y + rp.h - e), Ua(rp.x + rp.w - e), Va(rp.y + e)], i * 4);
      } else aP.set(aB.subarray(i * 4, i * 4 + 4), i * 4);
      pz.matriz = new THREE.Matrix4().compose(pz.pos, pz.quat, tmpS.set(r.m.grosor, r.m.alto, r.m.fondo));
      im.setMatrixAt(i, pz.matriz); im.setColorAt(i, tmpC.setRGB(1, 1, 1));
    });
    // atributos por instancia: se añaden a una geometría propia (clon ligero que comparte buffers de la base)
    const g = new THREE.BufferGeometry();
    const base = lote.manga ? geoManga : geoOcc;
    for (const nombre of Object.keys(base.attributes)) g.setAttribute(nombre, base.attributes[nombre]);
    g.setIndex(base.index); for (const gr of base.groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
    g.setAttribute('aLomo', new THREE.InstancedBufferAttribute(aL, 4));
    g.setAttribute('aBanda', new THREE.InstancedBufferAttribute(aB, 4));
    g.setAttribute('aPortada', new THREE.InstancedBufferAttribute(aP, 4));
    im.geometry = D(g);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    im.computeBoundingSphere(); im.boundingSphere.radius += 0.25;
    group.add(im); mallas.push(im); lote.malla = im;
    if (lote.holo) {
      const pre = new THREE.InstancedMesh(im.geometry, matProfundidad, n); pre.name = 'libros-profundidad';
      pre.instanceMatrix = im.instanceMatrix; pre.boundingSphere = im.boundingSphere;
      pre.renderOrder = 1; im.renderOrder = 2; group.add(pre); mallasMueble.push(pre);
    }
  }
  // marcapáginas azules: asoman por arriba de lo que se está leyendo (más o menos por donde va la lectura)
  const matMarca = D(new THREE.MeshStandardMaterial({ color: '#8fdcff', emissive: '#4fb8ff', emissiveIntensity: 0.55, roughness: 0.6 }));
  const marcados = piezas.filter(p => p.r.libro.estado === 'leyendo' && p.tipo !== 'tumbado');
  const mallaMarcas = marcados.length ? new THREE.InstancedMesh(geoCaja, matMarca, marcados.length) : null;
  const MARCA = { grosor: 0.0009, alto: 0.05, ancho: 0.013, asoma: 0.014 };
  function matrizMarca(m, pz, pos, quat, k) { // en el sistema del libro: x grosor, y altura, z fondo (el lomo en +z)
    const l = pz.r.libro, c = pz.r.m, avance = l.capitulos ? clamp((l.capitulosLeidos || 0) / l.capitulos, 0.1, 0.9) : 0.3 + hash(pz.r._i * 1.7 + 2) * 0.4;
    tmpP.set((avance - 0.5) * c.grosor * 0.8 * (japones(l) ? 1 : -1), c.alto / 2 + MARCA.asoma - MARCA.alto / 2, c.fondo * 0.16).multiplyScalar(k).applyQuaternion(quat).add(pos);
    return m.compose(tmpP, quat, tmpS.set(MARCA.grosor, MARCA.alto, MARCA.ancho).multiplyScalar(k));
  }
  const tmpP = new THREE.Vector3(), tmpP2 = new THREE.Vector3();
  if (mallaMarcas) {
    marcados.forEach((pz, i) => { pz.marca = i; mallaMarcas.setMatrixAt(i, matrizMarca(tmpM, pz, pz.pos, pz.quat, 1)); });
    mallaMarcas.name = 'marcapaginas'; mallaMarcas.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mallaMarcas.computeBoundingSphere(); mallaMarcas.boundingSphere.radius += 0.25; group.add(mallaMarcas); mallasMueble.push(mallaMarcas);
  }
  const N = piezas.length;
  const salida = new Float32Array(N), salidaObj = new Float32Array(N), brillo = new Float32Array(N).fill(1), brilloObj = new Float32Array(N).fill(1);
  const enMano = new Uint8Array(N);
  const activos = new Set();
  const porId = new Map(piezas.map((p, n) => [p.r.libro.id, n]));
  const ordenVisual = piezas.map((p, n) => n).sort((a, b) => {
    const A = piezas[a], B = piezas[b];
    return A.fila.modulo - B.fila.modulo || B.fila.balda - A.fila.balda || A.pos.x - B.pos.x;
  });
  const tmpFrente = new THREE.Vector3();
  function aplicarInstancia(n) {
    const pz = piezas[n], im = pz.lote.malla;
    if (enMano[n]) tmpM.makeScale(0, 0, 0);
    else { tmpM.copy(pz.matriz); tmpM.elements[14] += salida[n]; }
    im.setMatrixAt(pz.inst, tmpM);
    const b = brillo[n]; im.setColorAt(pz.inst, tmpC.setRGB(b, b, b));
    im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
    if (pz.marca >= 0) {
      if (enMano[n]) tmpM.makeScale(0, 0, 0); else { tmpP2.copy(pz.pos).z += salida[n]; matrizMarca(tmpM, pz, tmpP2, pz.quat, 1); }
      mallaMarcas.setMatrixAt(pz.marca, tmpM); mallaMarcas.instanceMatrix.needsUpdate = true;
    }
  }

  // ───────── libro en la mano ─────────
  const manos = [];
  const matsManoBase = () => ({
    portada: D(new THREE.MeshStandardMaterial({ color: '#8c8c8c', roughness: 0.5, metalness: 0, emissive: '#ffffff', emissiveIntensity: 0.7 })),
    contra: D(new THREE.MeshStandardMaterial({ color: '#9a9a9a', roughness: 0.6, emissive: '#ffffff', emissiveIntensity: 0.52 })),
    lomo: D(new THREE.MeshStandardMaterial({ color: '#9a9a9a', roughness: 0.6, emissive: '#ffffff', emissiveIntensity: 0.5 })),
    cantos: D(new THREE.MeshStandardMaterial({ color: '#a8a8a8', roughness: 0.9, emissive: '#ffffff', emissiveIntensity: 0.28 })),
  });
  function crearMano() {
    const mats = matsManoBase();
    const mesh = new THREE.Mesh(geoCaja, [mats.portada, mats.contra, mats.cantos, mats.cantos, mats.lomo, mats.cantos]);
    mesh.visible = false; mesh.name = 'libro-en-mano'; group.add(mesh);
    const marca = new THREE.Mesh(geoCaja, matMarca); marca.visible = marca.matrixAutoUpdate = false; group.add(marca);
    const lienzos = { portada: document.createElement('canvas'), contra: document.createElement('canvas'), lomo: document.createElement('canvas') };
    lienzos.portada.width = 400; lienzos.portada.height = 600; lienzos.contra.width = 512; lienzos.contra.height = 768;
    const tex = {};
    for (const k of ['portada', 'contra', 'lomo']) { tex[k] = D(new THREE.CanvasTexture(lienzos[k])); tex[k].colorSpace = THREE.SRGBColorSpace; tex[k].anisotropy = 8; }
    tex.cantos = D(texCantos.clone()); tex.cantos.wrapS = THREE.RepeatWrapping;
    mats.portada.map = mats.portada.emissiveMap = tex.portada; mats.contra.map = mats.contra.emissiveMap = tex.contra; mats.lomo.map = mats.lomo.emissiveMap = tex.lomo;
    mats.cantos.map = mats.cantos.emissiveMap = tex.cantos;
    const m = { mesh, marca, mats, lienzos, tex, n: -1, fase: null, giro: 0, giroObj: 0, k: 1 };
    manos.push(m); return m;
  }
  function prepararMano(m, n) {
    const pz = piezas[n], r = pz.r, l = r.libro, e = r.estilo;
    m.n = n; m.giro = m.giroObj = 0; m.k = 1;
    const manga = japones(l);
    m.mesh.material = manga ? [m.mats.contra, m.mats.portada, m.mats.cantos, m.mats.cantos, m.mats.lomo, m.mats.cantos]
      : [m.mats.portada, m.mats.contra, m.mats.cantos, m.mats.cantos, m.mats.lomo, m.mats.cantos];
    m.mesh.scale.set(r.m.grosor, r.m.alto, r.m.fondo);
    // lomo a doble densidad
    const lc = m.lienzos.lomo; lc.width = Math.max(16, Math.round(r.m.grosor * DENSIDAD_MANO)); lc.height = Math.round(r.m.alto * DENSIDAD_MANO);
    dibujarLomo(lc.getContext('2d'), { x: 0, y: 0, w: lc.width, h: lc.height }, r.vista, e, fuentes, 0);
    m.tex.lomo.dispose(); m.tex.lomo.needsUpdate = true;
    // contraportada con ex libris
    dibujarContra(m.lienzos.contra.getContext('2d'), 512, 768, r.vista, e, fuentes); m.tex.contra.needsUpdate = true;
    // cantos con su grosor
    m.tex.cantos.repeat.set(r.m.grosor / 0.05, 1);
    // portada: primero la del atlas y, cuando llega su lámina, la grande
    const pc = m.lienzos.portada, ctx = pc.getContext('2d'), rp = r.rectPortada;
    const img = rp && texAtlas[rp.p]?.image;
    if (img && img.width) {
      if (texAtlas[rp.p].flipY) ctx.drawImage(img, rp.x, rp.y, rp.w, rp.h, 0, 0, pc.width, pc.height);
      else { ctx.save(); ctx.translate(0, pc.height); ctx.scale(1, -1); ctx.drawImage(img, rp.x, img.height - rp.y - rp.h, rp.w, rp.h, 0, 0, pc.width, pc.height); ctx.restore(); }
    }
    else { ctx.save(); ctx.scale(pc.width / 512, pc.height / 768); dibujarContra(ctx, 512, 768, r.vista, e, fuentes); ctx.restore(); }
    m.tex.portada.needsUpdate = true;
    const rh = rectHD(l);
    if (rh) pedirLamina(rh.k).then(lam => {
      if (!lam || !vivo || m.n !== n) return;
      ctx.drawImage(lam, rh.x, rh.y, rh.w, rh.h, 0, 0, pc.width, pc.height); m.tex.portada.needsUpdate = true;
      if (abiertoN === n) pintarPortadaFicha(pc);
    });
    // empieza exactamente donde está el libro en la estantería
    m.mesh.position.copy(pz.pos); m.mesh.position.z += salida[n]; m.mesh.quaternion.copy(pz.quat);
    m.mesh.visible = true; m.marca.visible = pz.marca >= 0; if (m.marca.visible) colocarMarca(m);
  }
  function colocarMarca(m) { matrizMarca(m.marca.matrix, piezas[m.n], m.mesh.position, m.mesh.quaternion, m.k); m.marca.matrixWorldNeedsUpdate = true; }
  const manoActiva = () => manos.find(m => m.fase === 'saliendo' || m.fase === 'mano') || null;

  // ───────── ficha HTML ─────────
  let ficha = null, estilo = null;
  const idTitulo = 'lib3d-titulo-' + Math.random().toString(36).slice(2, 8);
  function montarFicha(cont) {
    if (!document.getElementById('lib3d-css')) {
      estilo = document.createElement('style'); estilo.id = 'lib3d-css'; estilo.textContent = CSS; document.head.appendChild(estilo);
    }
    ficha = document.createElement('aside'); ficha.className = 'lib3d-ficha'; ficha.hidden = true;
    ficha.setAttribute('role', 'dialog'); ficha.setAttribute('aria-modal', 'true');
    ficha.setAttribute('aria-live', 'polite'); ficha.setAttribute('aria-labelledby', idTitulo); ficha.tabIndex = -1;
    if (cont !== document.body && getComputedStyle(cont).position === 'static') cont.style.position = 'relative';
    cont.appendChild(ficha);
    // En el móvil, el mismo toque que saca un libro acaba en un clic sobre la ficha recién abierta bajo el dedo:
    // solo cuentan los clics que empezaron dentro de la ficha (y los de teclado, con detail 0).
    ficha.addEventListener('pointerdown', () => { fichaPulsada = true; }, true);
    ficha.addEventListener('click', e => {
      if (e.detail && !fichaPulsada) { e.preventDefault(); e.stopPropagation(); return; }
      fichaPulsada = false;
      const a = e.target.closest('[data-accion]')?.dataset.accion;
      if (a === 'cerrar') cerrar(); else if (a === 'anterior') siguiente(-1); else if (a === 'siguiente') siguiente(1);
    });
    for (const ev of ['pointerdown', 'pointerup', 'wheel']) ficha.addEventListener(ev, e => e.stopPropagation());
  }
  const pintarPortadaFicha = lienzo => ficha?.querySelector('canvas.por')?.getContext('2d').drawImage(lienzo, 0, 0);
  let focoPrevio = null, fichaPulsada = false;
  function pintarFicha(n) {
    if (!ficha) return;
    const r = piezas[n].r, l = r.libro;
    const est = ESTADOS[l.estado] || { txt: String(l.estado), c: '#ccc' };
    const foco = document.activeElement, botonFoco = ficha.contains(foco) ? foco.closest('[data-accion]')?.dataset.accion : null;
    const filas = [];
    if (l.serie) filas.push(['Serie', esc(l.serie)]);
    if (l.anio) filas.push(['Año', esc(l.anio)]);
    if (l.paginas) filas.push(['Páginas', Number(l.paginas).toLocaleString('es')]);
    if (l.capitulosLeidos) filas.push(['Capítulos leídos', esc(l.capitulosLeidos) + (l.capitulos ? ` de ${esc(l.capitulos)}` : '')]);
    if (l.nota) filas.push(['Mi nota', `${esc(l.nota)} / 10`]);
    const enlaces = [];
    if (l.goodreads) enlaces.push(`<a href="https://www.goodreads.com/book/show/${encodeURIComponent(l.goodreads)}" target="_blank" rel="noopener">Ver en Goodreads</a>`);
    if (l.anilist) enlaces.push(`<a href="https://anilist.co/manga/${encodeURIComponent(l.anilist)}" target="_blank" rel="noopener">Ver en AniList</a>`);
    const lang = l.origen === 'manhwa' ? 'ko' : l.origen === 'manhua' ? 'zh' : 'ja';
    ficha.innerHTML = `
      <button class="x" data-accion="cerrar" aria-label="Devolver el libro a la estantería">✕</button>
      <div class="cab"><canvas class="por" width="400" height="600" role="img" aria-label="Portada de ${esc(l.titulo)}"></canvas>
        <div><div class="eti">${l.tipo === 'manga' ? esc(l.origen || 'manga') : 'Libro'}</div><h3 id="${idTitulo}">${esc(l.titulo)}</h3>
        ${l.tituloOriginal && sinTildes(l.tituloOriginal) !== sinTildes(l.titulo) ? `<p class="ori" lang="${lang}">${esc(l.tituloOriginal)}</p>` : ''}
        <p class="aut">${esc(l.autor)}</p>
        <span class="pill" style="color:${est.c}">${esc(est.txt)}</span>
        <p class="pista">Toca el libro para girarlo<span class="tecla"> (F)</span></p></div></div>
      ${filas.length ? `<dl>${filas.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>` : ''}
      <div class="nav"><button data-accion="anterior" aria-label="Libro anterior">‹<span class="largo"> Anterior</span></button>
        ${enlaces.join('')}
        <button data-accion="siguiente" aria-label="Libro siguiente"><span class="largo">Siguiente </span>›</button></div>`;
    const m = manos.find(x => x.fase && x.n === n); if (m) pintarPortadaFicha(m.lienzos.portada);
    ajustarNav();
    // el foco entra en la ficha (o sigue en el mismo botón al pasar de libro) y vuelve a donde estaba al cerrarla
    if (ficha.hidden) { focoPrevio = foco && foco !== document.body ? foco : null; fichaPulsada = false; }
    ficha.hidden = false;
    (botonFoco ? ficha.querySelector(`[data-accion="${botonFoco}"]`) : ficha).focus({ preventScroll: true });
  }

  // con un solo libro en el filtro no hay anterior ni siguiente
  function ajustarNav() {
    const lista = vecinos(), solo = !lista.length || (lista.length === 1 && lista[0] === abiertoN);
    for (const b of ficha.querySelectorAll('.nav button')) b.disabled = solo;
  }

  // ───────── abrir / cerrar ─────────
  let abiertoN = -1;
  function abrirN(n, origen) {
    if (n < 0 || n >= N) return false;
    if (abiertoN === n) return true;
    const actual = manoActiva(); if (actual) actual.fase = 'volviendo';
    const deCamino = manos.find(x => x.fase && x.n === n);
    if (deCamino) { // aún no había llegado a su sitio: da media vuelta y regresa a la mano
      deCamino.fase = deCamino.fase === 'entrando' ? 'saliendo' : 'mano'; deCamino.giro = deCamino.giroObj = 0;
    } else {
      let m = manos.find(x => x.fase === null) || (manos.length < 3 ? crearMano() : null);
      if (!m) { m = manos.find(x => x.fase === 'entrando') || manos.find(x => x.fase === 'volviendo'); terminarVuelta(m); } // todas ocupadas: termina de golpe una que vuelve
      enMano[n] = 1; activos.add(n); brilloObj[n] = brillo[n] = Math.max(brillo[n], 1);
      prepararMano(m, n); m.fase = 'saliendo';
    }
    abiertoN = n;
    filtrar();
    pintarFicha(n);
    op.onSelect?.(piezas[n].r.libro, origen);
    return true;
  }
  function terminarVuelta(m) {
    if (m.n >= 0) { enMano[m.n] = 0; activos.add(m.n); aplicarInstancia(m.n); }
    m.mesh.visible = m.marca.visible = false; m.fase = null; m.n = -1;
  }
  function cerrar() {
    const m = manoActiva(); if (m) m.fase = 'volviendo';
    const habia = abiertoN >= 0; abiertoN = -1;
    if (soloMano) { punteroDentro = false; ponerHover(-1); if (dom) dom.style.cursor = ''; }
    if (ficha && !ficha.hidden) {
      ficha.hidden = true;
      // (en una pantalla táctil no se devuelve a un campo de texto, que volvería a sacar el teclado)
      if (focoPrevio?.isConnected && !(ES_CAMPO.test(focoPrevio.tagName) && matchMedia('(hover: none)').matches)) focoPrevio.focus({ preventScroll: true });
      focoPrevio = null;
    }
    if (habia) op.onSelect?.(null);
    filtrar(); // restaura brillos según el filtro activo
  }
  function abrir(id) { const n = porId.get(id); return n === undefined ? false : abrirN(n, 'api'); }

  // ───────── filtros ─────────
  let filtro = { tipo: 'todos', estado: 'todos', texto: '' };
  const filtroActivo = () => filtro.tipo !== 'todos' || filtro.estado !== 'todos' || !!filtro.texto;
  function coincide(l) {
    if (filtro.tipo !== 'todos' && (filtro.tipo === 'manga') !== (l.tipo === 'manga')) return false;
    if (filtro.estado !== 'todos' && l.estado !== filtro.estado) return false;
    if (filtro.texto) {
      const q = sinTildes(filtro.texto);
      if (!sinTildes(`${l.titulo} ${l.autor} ${l.serie || ''} ${l.tituloOriginal || ''}`).includes(q)) return false;
    }
    return true;
  }
  function filtrar(f = {}) {
    filtro = { ...filtro, ...f };
    const activo = filtroActivo(); let n = 0;
    for (let k = 0; k < N; k++) {
      const ok = coincide(piezas[k].r.libro); if (ok) n++;
      brilloObj[k] = !activo ? 1 : ok ? 1.22 : 0.14;
      if (k === abiertoN) brilloObj[k] = 1;
      salidaObj[k] = (k === hoverN ? SALIDA_HOVER : 0) + (ok && activo && piezas[k].tipo !== 'tumbado' ? SALIDA_FILTRO : 0);
      activos.add(k);
    }
    if (ficha && !ficha.hidden) ajustarNav();
    return n;
  }
  const vecinos = () => filtroActivo() ? ordenVisual.filter(k => coincide(piezas[k].r.libro)) : ordenVisual; // por donde pasan ← y →
  const coincidencias = () => ordenVisual.filter(k => coincide(piezas[k].r.libro)).map(k => piezas[k].r.libro);
  function siguiente(delta = 1) {
    const lista = vecinos();
    if (!lista.length) return null;
    let pos = lista.indexOf(abiertoN);
    if (pos < 0) pos = delta > 0 ? -1 : 0;
    const n = lista[(pos + delta + lista.length) % lista.length];
    abrirN(n, 'teclado'); return piezas[n].r.libro;
  }
  function girarMano(rad) { const m = manoActiva(); if (m) m.giroObj += rad; }

  // ───────── interacción ─────────
  let camara = null, dom = null, eventosOn = false, soloMano = false; // soloMano: eventos 'mano' (pointer lock)
  const raycaster = new THREE.Raycaster();
  const puntero = new THREE.Vector2(); let punteroDentro = false, punteroMovido = false;
  const ES_CAMPO = /^(INPUT|TEXTAREA|SELECT)$/;
  let hoverN = -1;
  const ultimaCam = new Float32Array(16);
  const punteros = new Map();
  let gesto = null; // { x, y, t, multi, mano, dx }

  const fijos = [...mallas, ...ocluyentes], blancos = [], impactos = [];
  function golpe(rc) {
    blancos.length = impactos.length = 0; blancos.push(...fijos);
    for (const m of manos) if (m.mesh.visible) blancos.push(m.mesh);
    rc.intersectObjects(blancos, false, impactos);
    for (const h of impactos) {
      const lote = h.object.userData.lote;
      if (lote) {
        const pz = lote.piezas[h.instanceId];
        if (pz && !enMano[pz.n]) return { n: pz.n, mano: null, d: h.distance };
        continue; // instancia escondida (está en la mano)
      }
      const m = manos.find(x => x.mesh === h.object);
      if (m) { if (m.fase === 'volviendo' || m.fase === 'entrando') continue; return { n: m.n, mano: m, d: h.distance }; }
      return null; // lo primero que toca es mueble
    }
    return null;
  }
  function rayoDesde(clientX, clientY) {
    const r = dom.getBoundingClientRect();
    puntero.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(puntero, camara); return raycaster;
  }
  function ponerHover(n) {
    if (n === hoverN) return;
    const viejo = hoverN; hoverN = n;
    if (viejo >= 0) { salidaObj[viejo] -= SALIDA_HOVER; activos.add(viejo); }
    if (n >= 0) { salidaObj[n] += SALIDA_HOVER; activos.add(n); }
    op.onHover?.(n >= 0 ? piezas[n].r.libro : null);
  }
  const onMove = e => {
    if (punteros.has(e.pointerId)) punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (gesto?.mano && e.pointerId === gesto.id) {
      const dx = e.clientX - gesto.ux; gesto.ux = e.clientX; gesto.dx += Math.abs(dx);
      girarMano(dx * 0.012); return;
    }
    if (e.pointerType === 'touch' || (soloMano && abiertoN < 0)) return;
    puntero.cx = e.clientX; puntero.cy = e.clientY; punteroDentro = true; punteroMovido = true;
  };
  const onLeave = () => { punteroDentro = false; if (soloMano && abiertoN < 0) return; ponerHover(-1); if (dom) dom.style.cursor = ''; };
  const onDown = e => {
    if (soloMano && abiertoN < 0) return; // sin libro en la mano, el clic es de quien nos monta
    punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (punteros.size > 1) { if (gesto) gesto.multi = true; return; }
    if (e.pointerType === 'mouse' && e.button !== 0) { gesto = null; return; }
    if (!camara) return;
    const h = golpe(rayoDesde(e.clientX, e.clientY));
    gesto = { id: e.pointerId, x: e.clientX, y: e.clientY, ux: e.clientX, t: performance.now(), multi: false, mano: h?.mano || null, dx: 0 };
    if (gesto.mano) { try { dom.setPointerCapture(e.pointerId); } catch {} e.stopImmediatePropagation?.(); }
  };
  const onUp = e => {
    punteros.delete(e.pointerId);
    const g = gesto; if (!g || g.id !== e.pointerId) return; gesto = null;
    if (g.mano) { try { dom.releasePointerCapture(e.pointerId); } catch {} if (g.dx < 6) girarMano(Math.PI); return; }
    if (g.multi || !camara) return;
    if (Math.hypot(e.clientX - g.x, e.clientY - g.y) > 6 || performance.now() - g.t > 650) return; // era un arrastre de cámara
    const h = golpe(rayoDesde(e.clientX, e.clientY));
    if (h) abrirN(h.n, 'puntero'); else if (abiertoN >= 0) cerrar();
  };
  const onCancel = e => { punteros.delete(e.pointerId); if (gesto?.id === e.pointerId) gesto = null; };
  const onKey = e => {
    if (abiertoN < 0 || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target; if (t && (t.isContentEditable || ES_CAMPO.test(t.tagName)) && e.key !== 'Escape') return;
    if (e.key === 'Escape') { cerrar(); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { siguiente(1); e.preventDefault(); }
    else if (e.key === 'ArrowLeft') { siguiente(-1); e.preventDefault(); }
    else if (e.key === 'f' || e.key === 'F') girarMano(Math.PI);
  };

  // ───────── fuentes y carga ─────────
  const familias = ['Exo 2', 'JetBrains Mono', 'Orbitron'];
  const firmaFuentes = () => {
    if (!document.fonts) return '';
    const ok = new Set(); document.fonts.forEach(f => { if (f.status === 'loaded') ok.add(f.family.replace(/["']/g, '')); });
    return familias.filter(f => ok.has(f)).join('|');
  };
  let firma = null, pintados = null, repintoPendiente = 0;
  const alDia = () => { const f = firmaFuentes(); if (f !== firma) { firma = f; pintados = pintarLomos(); } return pintados; };
  const onFuentes = () => { clearTimeout(repintoPendiente); repintoPendiente = setTimeout(alDia, 120); };
  document.fonts?.addEventListener?.('loadingdone', onFuentes);
  const espera = ms => new Promise(r => setTimeout(r, ms));
  const fuentesListas = document.fonts?.load
    ? Promise.race([
      Promise.all([document.fonts.load(`600 26px 'Exo 2'`), document.fonts.load(`400 13px 'JetBrains Mono'`), document.fonts.load(`600 28px 'Orbitron'`)]).catch(() => {}),
      espera(3000),
    ])
    : Promise.resolve();
  // A las letras se las espera un momento, para no pintar los lomos dos veces. Si tardan más, salen con las del sistema y se repintan al llegar.
  const lomosListos = (async () => {
    const aTiempo = await Promise.race([fuentesListas.then(() => true), espera(500)]), hechos = alDia();
    if (aTiempo) return hechos;
    await fuentesListas; if (firmaFuentes()) firma = null; return alDia();
  })();
  const listo = Promise.all([...cargas, lomosListos]).then(() => api);

  // ───────── ciclo ─────────
  /**
   * eventos: true    clic, arrastre, hover y teclado en el canvas (visor con ratón libre, como la demo);
   *          'mano'  solo mientras hay un libro en la mano: girarlo, darle la vuelta, devolverlo, Esc y ← →
   *                  (para la nave con pointer lock: el punto de mira usa apuntar() y usar());
   *          false   ninguno: todo por la API.
   */
  function init({ scene, camera, renderer, domElement, contenedor, eventos = true } = {}) {
    if (scene && group.parent !== scene) scene.add(group);
    if (camera) camara = camera;
    if (eventosOn) quitarEventos();
    dom = domElement || renderer?.domElement || dom;
    soloMano = eventos === 'mano';
    if (dom && eventos) {
      dom.addEventListener('pointermove', onMove); dom.addEventListener('pointerdown', onDown, true);
      dom.addEventListener('pointerup', onUp); dom.addEventListener('pointercancel', onCancel);
      dom.addEventListener('pointerleave', onLeave); addEventListener('keydown', onKey);
      eventosOn = true;
    }
    const cont = contenedor || op.contenedor;
    if (cont && !ficha) montarFicha(cont);
    if (renderer) {
      const a = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      for (const p of paginasLomo) p.tex.anisotropy = a; for (const t of texAtlas) t.anisotropy = a;
    }
    return api;
  }
  function quitarEventos() {
    if (!dom || !eventosOn) return;
    dom.removeEventListener('pointermove', onMove); dom.removeEventListener('pointerdown', onDown, true);
    dom.removeEventListener('pointerup', onUp); dom.removeEventListener('pointercancel', onCancel);
    dom.removeEventListener('pointerleave', onLeave); removeEventListener('keydown', onKey);
    eventosOn = false;
  }

  const t = { v: new THREE.Vector3(), v2: new THREE.Vector3(), loc: new THREE.Vector3(), dir: new THREE.Vector3(), lat: new THREE.Vector3(), arr: new THREE.Vector3(),
    q: new THREE.Quaternion(), q2: new THREE.Quaternion(), qg: new THREE.Quaternion(), e: new THREE.Euler(), o: new THREE.Object3D() };
  function poseMano(m, out, outQ) {
    // posición y giro delante de la cámara, en coordenadas del grupo
    const r = piezas[m.n].r, cam = camara;
    cam.getWorldPosition(t.v); cam.getWorldDirection(t.dir);
    cam.getWorldQuaternion(t.q2);
    t.arr.set(0, 1, 0).applyQuaternion(t.q2);
    t.lat.crossVectors(t.dir, t.arr).normalize();
    const vfov = THREE.MathUtils.degToRad(cam.fov || 50), asp = cam.aspect || 1, tv = Math.tan(vfov / 2);
    const retrato = asp < 0.85, conFicha = !!ficha && !ficha.hidden;
    let d = r.m.alto / ((retrato ? 0.31 : 0.5) * 2 * tv);
    d = Math.max(d, r.m.fondo / ((retrato ? 0.62 : 0.36) * 2 * tv * asp), (cam.near || 0.05) + 0.2);
    const anchoVis = 2 * d * tv * asp, altoVis = 2 * d * tv;
    t.v2.copy(t.dir).multiplyScalar(d) // de la cámara al libro
      .addScaledVector(t.lat, conFicha && !retrato ? -0.16 * anchoVis : 0)
      .addScaledVector(t.arr, conFicha && retrato ? 0.215 * altoVis : 0);
    group.updateWorldMatrix(true, false);
    // Si la estantería está más cerca que el libro, este se acerca a la cámara y encoge en la misma proporción:
    // se ve igual de grande y no atraviesa el mueble.
    const zCam = group.worldToLocal(t.loc.copy(t.v)).z, zLibro = group.worldToLocal(t.loc.copy(t.v).add(t.v2)).z;
    const hueco = zCam - (Z_FRENTE + 0.075), radio = Math.hypot(r.m.fondo, r.m.grosor) / 2 + 0.012, falta = radio + zCam - zLibro;
    const k = hueco > 0 && falta > hueco ? clamp(hueco / falta, Math.min(1, 1.25 * (cam.near || 0.05) / Math.max(0.01, d - radio)), 1) : 1;
    out.copy(t.v).addScaledVector(t.v2, k);
    t.o.position.copy(out); t.o.up.copy(t.arr); t.o.lookAt(t.v);
    const cara = japones(r.libro) ? Math.PI / 2 : -Math.PI / 2;
    const sway = reducido ? 0 : 1;
    t.e.set(Math.sin(uTiempo.value * 0.8) * 0.035 * sway, Math.sin(uTiempo.value * 0.55) * 0.08 * sway, 0);
    outQ.copy(t.o.quaternion).multiply(t.q.setFromEuler(t.e)).multiply(t.q2.setFromAxisAngle(EJE_Y, m.giro + cara));
    // a coordenadas locales del grupo
    group.worldToLocal(out);
    group.getWorldQuaternion(t.qg); outQ.premultiply(t.qg.invert());
    return k;
  }
  const destP = new THREE.Vector3(), destQ = new THREE.Quaternion();
  function update(dt = 1 / 60) {
    if (!vivo) return;
    dt = Math.min(dt, 0.1);
    uTiempo.value += dt;
    const kf = damp(reducido ? 30 : 12, dt), kb = damp(8, dt), km = damp(reducido ? 25 : 7.5, dt);
    // hover (solo si se movió el puntero o la cámara)
    if (eventosOn && camara && punteroDentro && !gesto?.mano && (!soloMano || abiertoN >= 0)) {
      const cm = camara.matrixWorld.elements; let movida = false;
      for (let i = 0; i < 16; i++) if (cm[i] !== ultimaCam[i]) { movida = true; ultimaCam[i] = cm[i]; }
      if (punteroMovido || movida) {
        punteroMovido = false;
        const h = golpe(rayoDesde(puntero.cx, puntero.cy));
        ponerHover(h && !h.mano ? h.n : -1);
        dom.style.cursor = h ? (h.mano ? 'grab' : 'pointer') : '';
      }
    }
    // instancias que se mueven o cambian de brillo
    for (const n of activos) {
      const ds = salidaObj[n] - salida[n], db = brilloObj[n] - brillo[n];
      salida[n] += ds * kf; brillo[n] += db * kb;
      if (Math.abs(ds) < 1e-4 && Math.abs(db) < 2e-3) { salida[n] = salidaObj[n]; brillo[n] = brilloObj[n]; activos.delete(n); }
      aplicarInstancia(n);
    }
    // libros en la mano
    for (const m of manos) {
      if (!m.fase) continue;
      const pz = piezas[m.n];
      m.giro += (m.giroObj - m.giro) * km;
      let escala = 1;
      if (m.fase === 'mano' && camara) {
        escala = poseMano(m, destP, destQ);
        m.mesh.position.lerp(destP, km); m.mesh.quaternion.slerp(destQ, km);
      } else if (m.fase === 'saliendo') {
        destP.copy(pz.pos); destP.z += SALIDA_PASO;
        m.mesh.position.lerp(destP, damp(reducido ? 30 : 14, dt)); m.mesh.quaternion.slerp(pz.quat, kf);
        if (m.mesh.position.distanceTo(destP) < 0.02) m.fase = camara ? 'mano' : 'saliendo';
      } else if (m.fase === 'volviendo') {
        destP.copy(pz.pos); destP.z += SALIDA_PASO;
        m.mesh.position.lerp(destP, km); m.mesh.quaternion.slerp(pz.quat, km);
        if (m.mesh.position.distanceTo(destP) < 0.015 && 1 - Math.abs(m.mesh.quaternion.dot(pz.quat)) < 1e-4) m.fase = 'entrando';
      } else if (m.fase === 'entrando') {
        destP.copy(pz.pos); destP.z += salida[m.n];
        m.mesh.position.lerp(destP, damp(reducido ? 30 : 14, dt)); m.mesh.quaternion.copy(pz.quat);
        if (m.mesh.position.distanceTo(destP) < 0.0015) { terminarVuelta(m); continue; }
      }
      m.k += (escala - m.k) * km; m.mesh.scale.set(pz.r.m.grosor, pz.r.m.alto, pz.r.m.fondo).multiplyScalar(m.k);
      if (m.marca.visible) colocarMarca(m);
    }
    for (const g of giratorios) g.rotation.y += dt * 0.35;
    for (const [i, l] of luces.entries()) l.intensity += (LUZ * (abiertoN >= 0 ? 0.55 : 1) + Math.sin(uTiempo.value * 0.6 + i) * 0.08 - l.intensity) * damp(4, dt);
  }

  function dispose() {
    if (!vivo) return; vivo = false;
    quitarEventos(); if (dom) dom.style.cursor = '';
    document.fonts?.removeEventListener?.('loadingdone', onFuentes); clearTimeout(repintoPendiente);
    ficha?.remove(); ficha = null;
    if (estilo && !document.querySelector('.lib3d-ficha')) { estilo.remove(); estilo = null; }
    group.parent?.remove(group);
    for (const im of [...mallas, ...mallasMueble]) im.dispose?.();
    desechables.forEach(d => d.dispose?.()); desechables.clear();
    for (const p of paginasLomo) { p.canvas.width = p.canvas.height = 0; }
    for (const m of manos) for (const c of Object.values(m.lienzos)) c.width = c.height = 0;
    for (const l of lienzosTexto) l.c.width = l.c.height = 0;
    laminas.clear(); activos.clear();
  }

  const api = {
    group,
    /** medidas del mueble en metros: centrado en x, apoyado en y = 0, frente hacia +z */
    dimensiones: { ancho: anchoTotal, alto: M.alto + 0.12, fondo: M.fondo, modulos: nModulos },
    libros,
    listo,
    init, update, dispose,
    /** Raycast externo (p. ej. punto de mira con pointer lock). Devuelve el libro o null (los muebles tapan). */
    pick: rc => { const h = golpe(rc); return h ? piezas[h.n].r.libro : null; },
    /** Como pick, pero además lo saca (o, si es el que tienes en la mano, le da la vuelta). */
    usar: rc => {
      const h = golpe(rc); if (!h) return null;
      if (h.mano) girarMano(Math.PI); else abrirN(h.n, 'usar');
      return piezas[h.n].r.libro;
    },
    /**
     * Punto de mira: saca un poco el libro bajo el rayo (y avisa a onHover). apuntar(null) lo devuelve.
     * Para llamarlo en cada frame: si el rayo sale a más de `alcance` metros del mueble no calcula nada.
     * Con un libro en la mano no hace nada: ahí manda el puntero.
     */
    apuntar: (rc, alcance = 4) => {
      if (!vivo || abiertoN >= 0) return null;
      let h = null;
      if (rc) {
        const m = group.matrixWorld.elements, o = rc.ray.origin;
        if (Math.hypot(o.x - m[12], o.z - m[14]) < alcance + anchoTotal / 2) { h = golpe(rc); if (h && h.d > alcance) h = null; }
      }
      ponerHover(h && !h.mano ? h.n : -1);
      return h ? piezas[h.n].r.libro : null;
    },
    abrir, cerrar, filtrar, coincidencias, siguiente, girarMano,
    get abierto() { return abiertoN >= 0 ? piezas[abiertoN].r.libro : null; },
  };
  return api;
}
