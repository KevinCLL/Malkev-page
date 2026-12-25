// paneles.js · Hologramas, manómetros, volantes, palancas, pilotos, rótulos y dibujo 2D de la sala de máquinas.
//
//   crearHolo({ ancho, alto, pxPorMetro = 420, color, cilindro = null | { radio, arco }, marco = true, emisor = true, entorno, calidad })
//     → { group, mesh, canvas, ctx, w, h, textura, redibujar(fn(ctx, w, h)), update(dt, t, { alerta, encendido, desplazamiento }), setCalidad, dispose }
//   crearManometro({ radio, titulo, unidad, min, max, zonas, decimales, entorno, vastago = 0, lectura = true }) → { group, set(valor, temblor), update(dt, t), dispose }
//   crearVolante({ radio, color, entorno })  → { group, setGiro(rad), setResaltado(0..1), dispose }
//   crearPalanca({ largo, color, entorno })  → { group, set(0..1, inmediato = false), setResaltado(0..1), dispose }
//   crearIndicador({ radio, entorno })       → { group, set(estado | hex, parpadeo), update(dt, t), dispose }
//   crearRotulo(texto, { ancho, alto, tipo, color, icono, entorno }) → Mesh (con .dispose())
//
//   Notas
//   · Holograma: `encendido` 0 lo pliega y deja group.visible = false; 0,75 = en espera (atenuado y estable). El propio panel limita la velocidad del
//     cambio, así que basta con pasar 0 o 1. `desplazamiento`: 1 = un ancho completo, el contenido va hacia la izquierda. mesh.uv = uv del lienzo.
//   · Manómetro: `zonas` en las unidades del manómetro (puede haber huecos); set() cada frame no cuesta nada (ni lienzos ni texturas nuevas).
//     `vastago` = metros de tubo de apoyo por debajo del borde; `lectura: false` quita la ventana digital.
//   · Volante y palanca: el resaltado late solo (se anima al pintarse, sin update()); la palanca sigue a set() con una pequeña inercia.
//   · Las piezas iguales comparten geometría y texturas; dispose() las suelta cuando se va la última.
//
// ─── ui · dibujo 2D de los hologramas ──────────────────────────────────────────────────────────────────────────
// Todos los colores valen como número (PALETA.cian) o como cadena CSS. Medidas en píxeles del lienzo (420 px/m por defecto).
// Tamaños recomendados: títulos 30–38, datos 22–30, texto 18–22; nunca menos de 16. A 3 m se lee bien a partir de 22.
//
//   fondo(ctx, w, h, color)                          vidrio ahumado, luz que sube del proyector y retícula de puntos.
//   cabecera(ctx, x, y, w, titulo, sub, color)       (x, y) = esquina superior izquierda. Título en mayúsculas (24–38 px según w), `sub` a la
//                                                    derecha si cabe o debajo si no, y línea. Devuelve el ALTO usado en px (línea incluida, ≈ 52).
//   texto(ctx, s, x, y, { tam = 20, color, peso, fuente = 'cuerpo' | 'display' | 'mono', alinear = 'left' | 'center' | 'right',
//         base = 'alphabetic' | 'middle' | 'top', max, espaciado = 0 })
//                                                    `max` = ancho máximo: encoge la letra hasta un 78 % y después recorta con «…». Devuelve el ancho dibujado.
//   barra(ctx, x, y, w, h, valor, { color, zonas, etiqueta, valorTexto, objetivo, tam })
//                                                    (x, y, w, h) = solo la barra. Etiqueta y valor van encima (de y − 26 a y); el triángulo del
//                                                    objetivo (0..1 o null), debajo (hasta y + h + 12). `zonas` = [{ desde, hasta, color }] en 0..1:
//                                                    la barra toma el color de la zona en la que está el valor (`color` en los huecos).
//   barraVertical(ctx, x, y, w, h, valor, { igual }) valor encima (y − 9) y etiqueta debajo (y + h + 24), centrados; objetivo a la derecha.
//   grafica(ctx, x, y, w, h, series, { rejilla = true, etiquetas, umbrales, ejeX, ejeY })
//                                                    series = [{ datos, color, relleno, discontinua }]; `datos` (array o Float32Array) 0..1, de más
//                                                    antiguo a más reciente. etiquetas = [{ texto, color }] → leyenda arriba a la izquierda.
//                                                    Opcionales: umbrales = [{ valor, color }] (líneas de referencia), ejeX / ejeY = ['−60 s', 'ahora'].
//   anillo(ctx, cx, cy, r, valor, { color, grosor, fondo, texto, sub })
//                                                    arco desde arriba en sentido horario; `texto` y `sub`, en el centro (opcionales).
//   dial(ctx, cx, cy, r, fase, [a0, a1], { color, aguja, grosor, fijado = false, etiqueta, sub })
//                                                    ángulos en radianes: 0 = ARRIBA y crecen en sentido HORARIO (fase y ventana). Pasa a turquesa
//                                                    con la aguja dentro de la ventana o con `fijado`. Devuelve si la aguja está dentro.
//                                                    Ocupa un radio de ≈ 1,2 r + 6 px (graduación exterior incluida).
//   alerta(ctx, x, y, w, texto, tipo)                fila con icono, una o dos líneas ('info' | 'aviso' | 'critico' | 'ok'). Devuelve su alto (42 o 66).
//   icono(ctx, nombre, x, y, tam, color)             (x, y) = CENTRO. rayo, gota, plasma, calor, flecha, ok, aviso, critico, info, reloj, llave, presion,
//                                                    contencion, bomba, fuga, potencia, combustible, sube, baja, igual, gato (lista en ui.iconos).
//   Extras: panel(ctx, x, y, w, h, { titulo, color }) recuadro interior → alto que ocupa su título
//           dato(ctx, x, y, etiqueta, valor, { unidad, color, tam = 40, alinear }) cifra grande con etiqueta; ocupa de y a y + 24 + tam → ancho
//           pastilla(ctx, x, y, texto, { color, lleno, tam = 18, icono }) → ancho (alto = tam + 14) · tendencia(ctx, x, y, tam, v, color) (x, y = centro)
//           medir(ctx, s, { tam, fuente, peso }) · numero(v, decimales) con coma · color(c) · alfa(c, a) · fuente(tam, tipo, peso) · tipos
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETA, liberar, texturaCanvas, clamp01, suavizar, deGolpe } from './comun.js';
import { opaco, transparente } from './acabados.js';

const TAU = Math.PI * 2;
const ETIQUETA = 0xcabff2;          // lavanda claro de las etiquetas (más legible que PALETA.tenue a distancia)

/* =====================================================================================
   Dibujo 2D
   ===================================================================================== */

/* ---------- color y tipografía ---------- */
const _color = new THREE.Color();
const fichas = new Map();
function ficha(c) {
  c ??= PALETA.texto;
  let f = fichas.get(c);
  if (!f) {
    const m = typeof c === 'string' && /^rgba?\(([^)]+)\)/.exec(c);
    let r, g, b;
    if (m) [r, g, b] = m[1].split(/[\s,/]+/).map(Number);
    else { const h = _color.set(c).getHex(); r = h >> 16; g = (h >> 8) & 255; b = h & 255; }
    f = { css: typeof c === 'string' ? c : '#' + _color.set(c).getHexString(), r, g, b, a: [] };
    if (fichas.size > 300) fichas.clear();
    fichas.set(c, f);
  }
  return f;
}
const color = c => ficha(c).css;
function alfa(c, a) {
  const f = ficha(c), k = Math.round(clamp01(a) * 100);
  return f.a[k] || (f.a[k] = `rgba(${f.r},${f.g},${f.b},${k / 100})`);
}

const FAMILIAS = {
  display: 'Orbitron, "Exo 2", system-ui, sans-serif',
  mono: '"JetBrains Mono", ui-monospace, monospace',
  cuerpo: '"Exo 2", system-ui, sans-serif',
};
const PESOS = { display: 700, mono: 500, cuerpo: 400 };
const letras = new Map();
function fuente(tam, tipo = 'cuerpo', peso = 0) {
  const p = peso || PESOS[tipo] || 400, k = p * 1e4 + tam * 3 + (tipo === 'display' ? 0 : tipo === 'mono' ? 1 : 2);
  let s = letras.get(k);
  if (!s) letras.set(k, s = `${p} ${tam}px ${FAMILIAS[tipo] || FAMILIAS.cuerpo}`);
  return s;
}
// Las texturas fijas (esferas, rótulos) se dibujan al momento y, si las fuentes aún no estaban, otra vez al llegar.
const FUENTES = ['700 32px Orbitron', '500 32px Orbitron', '400 32px "Exo 2"', '600 32px "Exo 2"', '500 32px "JetBrains Mono"', '600 32px "JetBrains Mono"'];
let fuentesOk = false, fuentesListas = null;
// Si faltan fuentes, llama a fn cuando lleguen y devuelve true.
function trasFuentes(fn) {
  const f = document.fonts;
  if (fuentesOk || !f?.load || (fuentesOk = FUENTES.every(x => f.check(x)))) return false;
  (fuentesListas ??= Promise.all(FUENTES.map(x => f.load(x).catch(() => null))).then(() => { fuentesOk = true; })).then(fn);
  return true;
}
const conFuentes = dibujar => { dibujar(); trasFuentes(dibujar); };

const ALINEAR = { izquierda: 'left', centro: 'center', derecha: 'right' };
const BASE = { arriba: 'top', medio: 'middle', abajo: 'bottom' };
const TIPOS = { info: PALETA.lavanda, aviso: PALETA.ambar, critico: PALETA.critico, ok: PALETA.turquesa };

const numero = (v, decimales = 0) => (Number.isFinite(v) ? v : 0).toFixed(decimales).replace('.', ',').replace(/^-(?=[0,]+$)/, '').replace('-', '−');

function rr(g, x, y, w, h, r) {
  w = Math.max(0, w); h = Math.max(0, h); r = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r);
  else { g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
}

function espaciar(ctx, px) { if ('letterSpacing' in ctx) ctx.letterSpacing = px ? `${px}px` : '0px'; }

function medir(ctx, s, { tam = 20, fuente: tipo = 'cuerpo', peso = 0, espaciado = 0 } = {}) {
  espaciar(ctx, espaciado); ctx.font = fuente(Math.round(tam), tipo, peso);
  return ctx.measureText(String(s)).width;
}

function texto(ctx, s, x, y, { tam = 20, color: c = PALETA.texto, peso = 0, fuente: tipo = 'cuerpo', alinear = 'left', base = 'alphabetic', max = 0, espaciado = 0 } = {}) {
  s = String(s ?? '');
  if (!s) return 0;
  let t = Math.round(tam);
  let w = medir(ctx, s, { tam: t, fuente: tipo, peso, espaciado });
  if (max > 0 && w > max) {
    t = Math.max(Math.round(tam * 0.78), Math.floor(t * max / w));
    w = medir(ctx, s, { tam: t, fuente: tipo, peso, espaciado });
    if (w > max) {
      let n = Math.max(1, Math.ceil(s.length * max / w));
      const corta = k => s.slice(0, k).trimEnd() + '…';
      while ((w = ctx.measureText(corta(n)).width) > max && n > 1) n--;
      s = corta(n);
    }
  }
  ctx.textAlign = ALINEAR[alinear] || alinear; ctx.textBaseline = BASE[base] || base;
  ctx.fillStyle = color(c);
  ctx.fillText(s, Math.round(x), Math.round(y));
  if (espaciado) espaciar(ctx, 0);
  return w;
}

// Parte un texto en líneas que quepan en `max` px con la fuente activa del contexto.
function partir(ctx, s, max, lineas = 2) {
  const palabras = String(s).split(/\s+/), out = [];
  let l = '';
  for (let i = 0; i < palabras.length; i++) {
    const n = l ? `${l} ${palabras[i]}` : palabras[i];
    if (!l || ctx.measureText(n).width <= max) { l = n; continue; }
    if (out.length === lineas - 1) { l = [l, ...palabras.slice(i)].join(' '); break; }
    out.push(l); l = palabras[i];
  }
  if (l) out.push(l);
  return out;
}

/* ---------- iconos (caja de 24 × 24) ---------- */
const circulo = (g, x, y, r) => { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); };
const poligono = (g, p) => { g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); };
const gotita = (g, x, y, s) => { g.moveTo(x, y - s); g.bezierCurveTo(x - s * 0.2, y - s * 0.6, x - s * 0.72, y - s * 0.1, x - s * 0.72, y + s * 0.34); g.bezierCurveTo(x - s * 0.72, y + s * 0.76, x - s * 0.4, y + s, x, y + s); g.bezierCurveTo(x + s * 0.4, y + s, x + s * 0.72, y + s * 0.76, x + s * 0.72, y + s * 0.34); g.bezierCurveTo(x + s * 0.72, y - s * 0.1, x + s * 0.2, y - s * 0.6, x, y - s); g.closePath(); };
const exclamacion = (g, y0, y1, y2) => { g.beginPath(); g.moveTo(12, y0); g.lineTo(12, y1); g.lineWidth = 2.4; g.stroke(); g.beginPath(); circulo(g, 12, y2, 1.45); g.fill(); };
const relleno = (g, a = 0.26) => { const p = g.globalAlpha; g.globalAlpha = p * a; g.fill(); g.globalAlpha = p; };
const ICONOS = {
  rayo(g) { poligono(g, [13.6, 1.8, 5, 13.4, 10.8, 13.4, 9.4, 22.2, 19, 9.8, 12.9, 9.8]); g.lineWidth = 1; g.fill(); g.stroke(); },
  gota(g) { gotita(g, 12, 12.2, 9.6); relleno(g); g.stroke(); g.beginPath(); g.arc(12, 14.6, 4.1, 0.55, 1.75); g.lineWidth = 1.7; g.stroke(); },
  plasma(g) { g.lineWidth = 1.6; for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(12, 12, 10.2, 3.9, i * Math.PI / 3 + Math.PI / 6, 0, TAU); g.stroke(); } g.beginPath(); circulo(g, 12, 12, 2.7); g.fill(); },
  calor(g) { for (const x of [5.4, 12, 18.6]) { g.beginPath(); g.moveTo(x, 21); g.bezierCurveTo(x - 4.6, 16.4, x + 4.6, 13, x, 8.4); g.bezierCurveTo(x - 2, 6.4, x - 1.2, 4.4, x + 0.4, 3); g.stroke(); } },
  flecha(g) { g.moveTo(3, 12); g.lineTo(20, 12); g.moveTo(13.6, 5.4); g.lineTo(20.4, 12); g.lineTo(13.6, 18.6); g.lineWidth = 2.8; g.stroke(); },
  aviso(g) { poligono(g, [12, 3, 21.8, 20.2, 2.2, 20.2]); relleno(g, 0.2); g.stroke(); exclamacion(g, 9.2, 13.6, 17); },
  critico(g) { poligono(g, [8, 2.4, 16, 2.4, 21.6, 8, 21.6, 16, 16, 21.6, 8, 21.6, 2.4, 16, 2.4, 8]); relleno(g, 0.3); g.stroke(); exclamacion(g, 7, 12.8, 16.8); },
  ok(g) { circulo(g, 12, 12, 9.6); relleno(g, 0.2); g.stroke(); g.beginPath(); g.moveTo(7.4, 12.4); g.lineTo(10.7, 15.7); g.lineTo(16.8, 8.9); g.lineWidth = 2.5; g.stroke(); },
  info(g) { circulo(g, 12, 12, 9.6); relleno(g, 0.2); g.stroke(); g.beginPath(); circulo(g, 12, 7.6, 1.45); g.fill(); g.beginPath(); g.moveTo(12, 11.4); g.lineTo(12, 16.9); g.lineWidth = 2.4; g.stroke(); },
  reloj(g) { circulo(g, 12, 12, 9.6); g.moveTo(12, 6.2); g.lineTo(12, 12.4); g.lineTo(16, 14.8); g.stroke(); },
  llave(g) { g.moveTo(4.1, 19.9); g.lineTo(13, 11); g.lineWidth = 4.6; g.stroke(); g.beginPath(); g.arc(16.1, 7.9, 4.7, -0.15, Math.PI * 1.5 + 0.15); g.lineWidth = 3.2; g.lineCap = 'butt'; g.stroke(); },
  presion(g) { g.arc(12, 13.4, 9.4, Math.PI * 0.8, Math.PI * 2.2); g.stroke(); g.beginPath(); g.moveTo(12, 13.4); g.lineTo(16.8, 7.8); g.lineWidth = 2.5; g.stroke(); g.beginPath(); circulo(g, 12, 13.4, 2.2); g.fill(); },
  contencion(g) { for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(12, 12, 9.2, i * TAU / 3 - 1.35, i * TAU / 3 + 0.1); g.lineWidth = 3.2; g.stroke(); } g.beginPath(); circulo(g, 12, 12, 3.4); g.fill(); },
  bomba(g) { circulo(g, 12, 12, 9.6); g.stroke(); for (let i = 0; i < 4; i++) { const a = i * TAU / 4; g.beginPath(); g.moveTo(12, 12); g.quadraticCurveTo(12 + Math.cos(a + 0.9) * 5, 12 + Math.sin(a + 0.9) * 5, 12 + Math.cos(a) * 7, 12 + Math.sin(a) * 7); g.stroke(); } g.beginPath(); circulo(g, 12, 12, 2); g.fill(); },
  fuga(g) { g.moveTo(1.8, 4); g.lineTo(22.2, 4); g.moveTo(1.8, 10.4); g.lineTo(9, 10.4); g.lineTo(11, 7.8); g.lineTo(13, 10.4); g.lineTo(22.2, 10.4); g.stroke(); g.beginPath(); gotita(g, 12, 17.6, 4.2); g.fill(); g.beginPath(); gotita(g, 18.4, 15.6, 2.2); g.fill(); g.beginPath(); gotita(g, 5.8, 16.4, 2.2); g.fill(); },
  potencia(g) { g.arc(12, 13, 8.6, -Math.PI / 2 + 0.7, -Math.PI / 2 - 0.7 + TAU); g.moveTo(12, 2.6); g.lineTo(12, 11.6); g.lineWidth = 2.5; g.stroke(); },
  combustible(g) { circulo(g, 12, 12, 10); g.stroke(); g.beginPath(); circulo(g, 9, 13.4, 3.5); g.fill(); g.beginPath(); circulo(g, 15.4, 10.4, 3.5); g.stroke(); },
  sube(g) { poligono(g, [12, 5, 20, 18, 4, 18]); g.lineWidth = 1.6; g.fill(); g.stroke(); },
  baja(g) { poligono(g, [12, 19, 20, 6, 4, 6]); g.lineWidth = 1.6; g.fill(); g.stroke(); },
  igual(g) { g.moveTo(5, 9); g.lineTo(19, 9); g.moveTo(5, 15); g.lineTo(19, 15); g.lineWidth = 2.8; g.stroke(); },
  gato(g) { g.moveTo(3.6, 11); g.lineTo(4.4, 3.2); g.lineTo(9.2, 6.6); g.quadraticCurveTo(12, 6, 14.8, 6.6); g.lineTo(19.6, 3.2); g.lineTo(20.4, 11); g.bezierCurveTo(21.4, 17.8, 17, 21, 12, 21); g.bezierCurveTo(7, 21, 2.6, 17.8, 3.6, 11); g.closePath(); relleno(g, 0.22); g.stroke(); g.beginPath(); g.arc(8.2, 12.4, 1.8, 0.2, Math.PI - 0.2); g.stroke(); g.beginPath(); g.arc(15.8, 12.4, 1.8, 0.2, Math.PI - 0.2); g.stroke(); g.beginPath(); circulo(g, 12, 16.2, 1.1); g.fill(); },
};
function icono(ctx, nombre, x, y, tam = 24, c = PALETA.texto) {
  const f = ICONOS[nombre];
  if (!f) return;
  ctx.save();
  ctx.translate(x, y); ctx.scale(tam / 24, tam / 24); ctx.translate(-12, -12);
  ctx.fillStyle = ctx.strokeStyle = color(c); ctx.lineWidth = 2; ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath(); f(ctx);
  ctx.restore();
}

/* ---------- bloques ---------- */
const patrones = new Map();
function patronPuntos(ctx, c) {
  let p = patrones.get(c);
  if (!p) {
    const k = document.createElement('canvas'); k.width = k.height = 28;
    const g = k.getContext('2d'); g.fillStyle = alfa(c, 0.3); g.fillRect(13, 13, 2, 2);
    p = ctx.createPattern(k, 'repeat');
    if (patrones.size > 24) patrones.clear();
    patrones.set(c, p);
  }
  return p;
}

function fondo(ctx, w, h, c = PALETA.lavanda) {
  let g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(15,9,32,.7)'); g.addColorStop(0.5, 'rgba(9,5,22,.6)'); g.addColorStop(1, 'rgba(15,9,32,.72)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  g = ctx.createLinearGradient(0, h, 0, h * 0.3);
  g.addColorStop(0, alfa(c, 0.15)); g.addColorStop(1, alfa(c, 0));
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = patronPuntos(ctx, c); ctx.fillRect(0, 0, w, h);
}

function cabecera(ctx, x, y, w, titulo, sub = '', c = PALETA.lavanda) {
  x = Math.round(x); y = Math.round(y);
  const tam = Math.round(Math.min(38, Math.max(24, w * 0.05)));
  const pie = y + tam - Math.round(tam * 0.1);
  ctx.fillStyle = color(c); rr(ctx, x, y, 7, tam, 3.5); ctx.fill();
  const at = texto(ctx, String(titulo).toLocaleUpperCase('es'), x + 22, pie, { tam, fuente: 'display', peso: 700, max: w - 22, espaciado: 1 });
  let yl = y + tam + 12;
  if (sub) {
    const ts = Math.max(17, Math.round(tam * 0.54)), op = { tam: ts, fuente: 'mono', peso: 500, color: c };
    if (at + 22 + 36 + medir(ctx, sub, op) <= w) texto(ctx, sub, x + w, pie, { ...op, alinear: 'right' });
    else { texto(ctx, sub, x + 22, y + tam + ts + 6, { ...op, max: w - 22 }); yl += ts + 8; }
  }
  ctx.fillStyle = alfa(c, 0.34); ctx.fillRect(x, yl, w, 2);
  ctx.fillStyle = color(c); ctx.fillRect(x, yl - 1, Math.min(w, 96), 4);
  return yl + 3 - y;
}

// Zona que contiene v (null en los huecos: ahí manda el `color` que se pase)
const zonaDe = (zonas, v) => { if (zonas) for (const z of zonas) if (v >= z.desde && v <= z.hasta) return z; return null; };

function barra(ctx, x, y, w, h, valor, { color: c = PALETA.cian, zonas = null, etiqueta = '', valorTexto = '', objetivo = null, tam = 0 } = {}) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  const v = clamp01(valor || 0), te = tam || Math.max(19, Math.min(24, Math.round(h * 1.2)));
  c = zonaDe(zonas, v)?.color ?? c;
  let av = 0;
  if (valorTexto !== '' && valorTexto != null) av = texto(ctx, valorTexto, x + w, y - 8, { tam: te + 2, fuente: 'mono', peso: 600, alinear: 'right' }) + 14;
  if (etiqueta) texto(ctx, etiqueta, x, y - 8, { tam: te, peso: 600, color: ETIQUETA, max: w - av });
  const r = Math.min(6, h / 2), xv = Math.round(w * v);
  rr(ctx, x, y, w, h, r); ctx.fillStyle = alfa(PALETA.lavanda, 0.13); ctx.fill();
  ctx.save(); ctx.clip();
  if (xv > 0) {
    const g = ctx.createLinearGradient(x, 0, x + xv, 0);
    g.addColorStop(0, alfa(c, 0.38)); g.addColorStop(1, color(c));
    ctx.fillStyle = g; ctx.fillRect(x, y, xv, h);
  }
  if (zonas) for (const z of zonas) { ctx.fillStyle = alfa(z.color, 0.95); ctx.fillRect(x + w * z.desde + 1, y + h - 3, w * (z.hasta - z.desde) - 2, 3); }
  ctx.fillStyle = 'rgba(9,5,22,.5)';
  for (let i = 1; i < 10; i++) ctx.fillRect(x + Math.round(w * i / 10) - 1, y, 2, h);
  if (xv > 2) { ctx.fillStyle = 'rgba(255,250,255,.95)'; ctx.fillRect(x + xv - 3, y, 3, h); }
  ctx.restore();
  rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r); ctx.strokeStyle = alfa(PALETA.lavanda, 0.42); ctx.lineWidth = 1; ctx.stroke();
  if (objetivo != null) {
    const xo = x + Math.round(w * clamp01(objetivo));
    ctx.fillStyle = 'rgba(9,5,22,.75)'; ctx.fillRect(xo - 3, y - 2, 6, h + 5);
    ctx.fillStyle = color(PALETA.texto); ctx.fillRect(xo - 1, y - 3, 2, h + 7);
    ctx.beginPath(); poligono(ctx, [xo, y + h + 2, xo + 7, y + h + 12, xo - 7, y + h + 12]); ctx.fill();
  }
}

function barraVertical(ctx, x, y, w, h, valor, { color: c = PALETA.cian, zonas = null, etiqueta = '', valorTexto = '', objetivo = null, tam = 0 } = {}) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  const v = clamp01(valor || 0), te = tam || Math.max(18, Math.min(24, Math.round(w * 0.7))), cx = x + w / 2;
  c = zonaDe(zonas, v)?.color ?? c;
  if (valorTexto !== '' && valorTexto != null) texto(ctx, valorTexto, cx, y - 9, { tam: te + 2, fuente: 'mono', peso: 600, alinear: 'center' });
  if (etiqueta) texto(ctx, etiqueta, cx, y + h + 24, { tam: te, peso: 600, color: ETIQUETA, alinear: 'center' });
  const r = Math.min(6, w / 2), hv = Math.round(h * v), yb = y + h;
  rr(ctx, x, y, w, h, r); ctx.fillStyle = alfa(PALETA.lavanda, 0.13); ctx.fill();
  ctx.save(); ctx.clip();
  if (hv > 0) {
    const g = ctx.createLinearGradient(0, yb, 0, yb - hv);
    g.addColorStop(0, alfa(c, 0.38)); g.addColorStop(1, color(c));
    ctx.fillStyle = g; ctx.fillRect(x, yb - hv, w, hv);
  }
  if (zonas) for (const z of zonas) { ctx.fillStyle = alfa(z.color, 0.95); ctx.fillRect(x, yb - h * z.hasta + 1, 3, h * (z.hasta - z.desde) - 2); }
  ctx.fillStyle = 'rgba(9,5,22,.5)';
  for (let i = 1; i < 10; i++) ctx.fillRect(x, y + Math.round(h * i / 10) - 1, w, 2);
  if (hv > 2) { ctx.fillStyle = 'rgba(255,250,255,.95)'; ctx.fillRect(x, yb - hv, w, 3); }
  ctx.restore();
  rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r); ctx.strokeStyle = alfa(PALETA.lavanda, 0.42); ctx.lineWidth = 1; ctx.stroke();
  if (objetivo != null) {
    const yo = yb - Math.round(h * clamp01(objetivo));
    ctx.fillStyle = 'rgba(9,5,22,.75)'; ctx.fillRect(x - 2, yo - 3, w + 5, 6);
    ctx.fillStyle = color(PALETA.texto); ctx.fillRect(x - 3, yo - 1, w + 7, 2);
    ctx.beginPath(); poligono(ctx, [x + w + 2, yo, x + w + 12, yo + 7, x + w + 12, yo - 7]); ctx.fill();
  }
}

const TRAZOS = [11, 9], SIN_TRAZOS = [];
function grafica(ctx, x, y, w, h, series = [], { rejilla = true, etiquetas = null, umbrales = null, ejeX = null, ejeY = null } = {}) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  rr(ctx, x, y, w, h, 9); ctx.fillStyle = 'rgba(9,5,22,.35)'; ctx.fill();
  const x0 = x + 10, x1 = x + w - 16, y0 = y + (etiquetas?.length && h >= 120 ? 38 : 12), y1 = y + h - (ejeX ? 30 : 12), ah = y1 - y0;
  if (rejilla) {
    ctx.fillStyle = alfa(PALETA.lavanda, 0.16);
    for (let i = 0; i <= 4; i++) ctx.fillRect(x0, Math.round(y0 + ah * i / 4), x1 - x0, 1);
    for (let i = 0; i <= 6; i++) ctx.fillRect(Math.round(x0 + (x1 - x0) * i / 6), y0, 1, ah);
  }
  if (umbrales) for (const u of umbrales) {
    const yu = Math.round(y1 - ah * clamp01(u.valor));
    ctx.fillStyle = alfa(u.color ?? PALETA.ambar, 0.75);
    for (let k = x0; k < x1; k += 14) ctx.fillRect(k, yu, Math.min(8, x1 - k), 2);
  }
  ctx.lineJoin = ctx.lineCap = 'round';
  for (const s of series) {
    const d = s.datos, n = d?.length || 0;
    if (n < 2) continue;
    const c = s.color ?? PALETA.cian, paso = Math.max(1, Math.floor(n / Math.max(2, (x1 - x0) / 3)));
    const X = i => x0 + (x1 - x0) * i / (n - 1), Y = i => y1 - ah * clamp01(d[i] || 0);
    ctx.beginPath(); ctx.moveTo(X(0), Y(0));
    for (let i = paso; i < n - 1; i += paso) ctx.lineTo(X(i), Y(i));
    ctx.lineTo(X(n - 1), Y(n - 1));
    ctx.strokeStyle = s.discontinua ? alfa(c, 0.85) : color(c); ctx.lineWidth = s.discontinua ? 2.5 : 3;
    if (s.discontinua) ctx.setLineDash(TRAZOS);
    ctx.stroke();
    if (s.discontinua) ctx.setLineDash(SIN_TRAZOS);
    if (s.relleno) {
      ctx.lineTo(x1, y1); ctx.lineTo(x0, y1); ctx.closePath();
      const g = ctx.createLinearGradient(0, y0, 0, y1), f = typeof s.relleno === 'boolean' ? c : s.relleno;
      g.addColorStop(0, alfa(f, 0.36)); g.addColorStop(1, alfa(f, 0.02));
      ctx.fillStyle = g; ctx.fill();
    }
    if (s.discontinua) continue;
    const xe = X(n - 1), ye = Y(n - 1);
    ctx.fillStyle = alfa(c, 0.32); ctx.beginPath(); ctx.arc(xe, ye, 9, 0, TAU); ctx.fill();
    ctx.fillStyle = color(PALETA.texto); ctx.beginPath(); ctx.arc(xe, ye, 4, 0, TAU); ctx.fill();
  }
  rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 9); ctx.strokeStyle = alfa(PALETA.lavanda, 0.36); ctx.lineWidth = 1; ctx.stroke();
  if (etiquetas) {
    let xl = x + 14;
    for (let i = 0; i < etiquetas.length; i++) {
      const e = etiquetas[i], nom = e?.texto ?? e, s = e?.color != null ? series.find(q => q.color === e.color) : series[i], hueco = x + w - 14 - xl - 26;
      if (!nom || hueco < 30) continue;
      ctx.fillStyle = color(e.color ?? s?.color ?? PALETA.cian);
      if (s?.discontinua) { ctx.fillRect(xl, y + 20, 7, 4); ctx.fillRect(xl + 11, y + 20, 7, 4); } else { rr(ctx, xl, y + 19, 18, 5, 2.5); ctx.fill(); }
      xl += 26 + texto(ctx, nom, xl + 26, y + 28, { tam: 18, peso: 600, color: ETIQUETA, max: hueco }) + 22;
    }
  }
  if (ejeX) ejeX.forEach((s, i) => { const k = ejeX.length > 1 ? i / (ejeX.length - 1) : 1; texto(ctx, s, x0 + (x1 - x0) * k, y + h - 9, { tam: 16, fuente: 'mono', color: PALETA.tenue, alinear: k === 0 ? 'left' : k === 1 ? 'right' : 'center' }); });
  if (ejeY) ejeY.forEach((s, i) => { const k = ejeY.length > 1 ? i / (ejeY.length - 1) : 0; texto(ctx, s, x0 + 4, y1 - ah * k + (k > 0.5 ? 17 : -5), { tam: 16, fuente: 'mono', color: PALETA.tenue }); });
}

function anillo(ctx, cx, cy, r, valor, { color: c = PALETA.cian, grosor = 0, fondo: f = null, texto: s = '', sub = '' } = {}) {
  const v = clamp01(valor || 0), g = grosor || Math.max(8, Math.round(r * 0.16)), a0 = -Math.PI / 2, a1 = a0 + TAU * v;
  ctx.lineCap = 'butt';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.strokeStyle = f != null ? color(f) : alfa(c, 0.17); ctx.lineWidth = g; ctx.stroke();
  if (v > 0.001) {
    ctx.beginPath(); ctx.arc(cx, cy, r, a0, a1); ctx.strokeStyle = color(c); ctx.lineWidth = g; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r, a1 - 5 / r, a1); ctx.strokeStyle = 'rgba(255,250,255,.95)'; ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(9,5,22,.45)'; ctx.lineWidth = 2; ctx.beginPath();
  for (let i = 0; i < 20; i++) { const a = i * TAU / 20, k = Math.cos(a), q = Math.sin(a); ctx.moveTo(cx + k * (r - g / 2), cy + q * (r - g / 2)); ctx.lineTo(cx + k * (r + g / 2), cy + q * (r + g / 2)); }
  ctx.stroke();
  const hueco = (r - g / 2) * 1.7;
  if (s) texto(ctx, s, cx, cy + (sub ? -r * 0.1 : 0), { tam: Math.max(20, r * 0.46), fuente: 'mono', peso: 600, alinear: 'center', base: 'middle', max: hueco });
  if (sub) texto(ctx, sub, cx, cy + r * (s ? 0.33 : 0), { tam: Math.max(16, r * 0.22), color: ETIQUETA, peso: 600, alinear: 'center', base: 'middle', max: hueco * 0.86 });
}

const envolver = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
const VENTANA = [-0.31, 0.31];
function dial(ctx, cx, cy, r, fase, ventana = VENTANA, { color: c = PALETA.cian, aguja = PALETA.ambar, grosor = 0, fijado = false, etiqueta = '', sub = '' } = {}) {
  const [w0, w1] = ventana, medio = (w0 + w1) / 2, dentro = Math.abs(envolver(fase - medio)) <= Math.abs(w1 - w0) / 2;
  const bien = fijado || dentro, cv = bien ? PALETA.turquesa : c, ca = bien ? PALETA.turquesa : aguja;
  const cero = -Math.PI / 2, g = grosor || Math.max(10, Math.round(r * 0.13)), ang = cero + fase;
  ctx.save(); ctx.lineCap = 'butt';
  // graduación exterior
  ctx.strokeStyle = alfa(PALETA.lavanda, 0.6); ctx.lineWidth = 2; ctx.beginPath();
  for (let i = 0; i < 72; i++) {
    const a = cero + i * TAU / 72, may = i % 6 === 0, ri = r + g / 2 + 6, re = ri + (may ? r * 0.08 : r * 0.035);
    ctx.moveTo(cx + Math.cos(a) * ri, cy + Math.sin(a) * ri); ctx.lineTo(cx + Math.cos(a) * re, cy + Math.sin(a) * re);
  }
  ctx.stroke();
  // pista
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.strokeStyle = alfa(PALETA.lavanda, 0.15); ctx.lineWidth = g; ctx.stroke();
  ctx.strokeStyle = alfa(PALETA.lavanda, 0.45); ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(cx, cy, r - g / 2, 0, TAU); ctx.moveTo(cx + r + g / 2, cy); ctx.arc(cx, cy, r + g / 2, 0, TAU); ctx.stroke();
  // ventana objetivo: sector suave hacia el centro, arco macizo y topes
  const s = ctx.createRadialGradient(cx, cy, r * 0.3, cx, cy, r);
  s.addColorStop(0, alfa(cv, 0)); s.addColorStop(1, alfa(cv, bien ? 0.4 : 0.24));
  ctx.fillStyle = s; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, cero + w0, cero + w1); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, r, cero + w0, cero + w1); ctx.strokeStyle = color(cv); ctx.lineWidth = g + 4;
  ctx.shadowColor = color(cv); ctx.shadowBlur = bien ? 22 : 12; ctx.stroke(); ctx.shadowBlur = 0;
  ctx.strokeStyle = color(PALETA.texto); ctx.lineWidth = 3; ctx.beginPath();
  for (let i = 0; i < 2; i++) { const a = cero + (i ? w1 : w0), k = Math.cos(a), q = Math.sin(a); ctx.moveTo(cx + k * (r - g * 0.9), cy + q * (r - g * 0.9)); ctx.lineTo(cx + k * (r + g * 0.9), cy + q * (r + g * 0.9)); }
  ctx.stroke();
  // estela de la aguja
  if (!fijado) for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(cx, cy, r, ang - 0.075 * (i + 1), ang - 0.075 * i + 0.004); ctx.strokeStyle = alfa(ca, 0.5 * (1 - i / 9) ** 1.6); ctx.lineWidth = g * 0.62; ctx.stroke(); }
  // aguja con marcador en la pista
  ctx.translate(cx, cy); ctx.rotate(ang);
  ctx.fillStyle = color(ca);
  ctx.beginPath(); poligono(ctx, [r * 0.44, -2, r - g * 0.7, -4, r - g * 0.7, 4, r * 0.44, 2]); ctx.fill();
  ctx.shadowColor = color(ca); ctx.shadowBlur = 14;
  ctx.beginPath(); poligono(ctx, [r - g * 1.05, 0, r, -g * 0.82, r + g * 1.05, 0, r, g * 0.82]); ctx.fill(); ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,250,255,.95)'; ctx.beginPath(); ctx.arc(r, 0, g * 0.26, 0, TAU); ctx.fill();
  ctx.restore();
  // centro
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.42, 0, TAU); ctx.fillStyle = 'rgba(9,5,22,.6)'; ctx.fill();
  ctx.strokeStyle = alfa(cv, 0.6); ctx.lineWidth = 2; ctx.stroke();
  if (etiqueta) texto(ctx, etiqueta, cx, cy - (sub ? r * 0.06 : 0), { tam: Math.max(20, r * 0.26), fuente: 'display', alinear: 'center', base: 'middle', max: r * 0.72, color: bien ? PALETA.turquesa : PALETA.texto });
  if (sub) texto(ctx, sub, cx, cy + r * (etiqueta ? 0.17 : 0), { tam: Math.max(16, r * 0.13), fuente: 'mono', alinear: 'center', base: 'middle', max: r * 0.7, color: ETIQUETA });
  return dentro;
}

function alerta(ctx, x, y, w, s, tipo = 'info') {
  const c = TIPOS[tipo] ?? TIPOS.info, tam = 20, ic = 26, xt = x + 54;
  espaciar(ctx, 0); ctx.font = fuente(tam, 'cuerpo', 600);
  const lineas = partir(ctx, s, x + w - 14 - xt, 2), h = lineas.length > 1 ? 66 : 42;
  rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 9); ctx.fillStyle = alfa(c, tipo === 'critico' ? 0.24 : 0.14); ctx.fill();
  ctx.strokeStyle = alfa(c, 0.6); ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = color(c); rr(ctx, x, y + 7, 5, h - 14, 2.5); ctx.fill();
  icono(ctx, tipo in TIPOS ? tipo : 'info', x + 30, y + h / 2, ic, c);
  lineas.forEach((l, i) => texto(ctx, l, xt, y + (lineas.length > 1 ? 21 + i * 25 : h / 2 + 1), { tam, peso: 600, base: 'middle', max: x + w - 14 - xt }));
  return h;
}

function panel(ctx, x, y, w, h, { titulo = '', color: c = PALETA.lavanda } = {}) {
  rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 11); ctx.fillStyle = alfa(c, 0.06); ctx.fill();
  ctx.strokeStyle = alfa(c, 0.36); ctx.lineWidth = 1; ctx.stroke();
  if (!titulo) return 14;
  texto(ctx, String(titulo).toLocaleUpperCase('es'), x + 16, y + 28, { tam: 17, fuente: 'mono', peso: 600, color: c, espaciado: 2, max: w - 32 });
  return 44;
}

function dato(ctx, x, y, etiqueta, valor, { unidad = '', color: c = PALETA.texto, tam = 40, alinear = 'left' } = {}) {
  const al = ALINEAR[alinear] || alinear;
  texto(ctx, String(etiqueta).toLocaleUpperCase('es'), x, y + 16, { tam: Math.max(16, Math.round(tam * 0.42)), fuente: 'mono', peso: 500, color: ETIQUETA, espaciado: 1, alinear: al });
  const yv = y + 20 + tam, op = { tam, fuente: 'mono', peso: 600, color: c }, tu = Math.max(17, Math.round(tam * 0.52));
  const av = medir(ctx, valor, op), au = unidad ? medir(ctx, unidad, { tam: tu, fuente: 'mono' }) + 10 : 0;
  const x0 = al === 'right' ? x - av - au : al === 'center' ? x - (av + au) / 2 : x;
  texto(ctx, valor, x0, yv, op);
  if (unidad) texto(ctx, unidad, x0 + av + 10, yv, { tam: tu, fuente: 'mono', color: ETIQUETA });
  return av + au;
}

function pastilla(ctx, x, y, s, { color: c = PALETA.lavanda, lleno = false, tam = 18, icono: ic = null } = {}) {
  const op = { tam, fuente: 'mono', peso: 600 }, h = tam + 14, wi = ic ? tam + 8 : 0, w = Math.ceil(medir(ctx, s, op)) + 28 + wi;
  rr(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, h / 2);
  ctx.fillStyle = lleno ? color(c) : alfa(c, 0.14); ctx.fill();
  if (!lleno) { ctx.strokeStyle = alfa(c, 0.7); ctx.lineWidth = 1.5; ctx.stroke(); }
  const t = lleno ? '#120a26' : c;
  if (ic) icono(ctx, ic, x + 13 + tam / 2, y + h / 2, tam, t);
  texto(ctx, s, x + 14 + wi, y + h / 2 + 1, { ...op, color: t, base: 'middle' });
  return w;
}

// Flecha de tendencia: v > 0 sube, v < 0 baja, ≈ 0 estable
function tendencia(ctx, x, y, tam, v, c = ETIQUETA) { icono(ctx, v > 0.02 ? 'sube' : v < -0.02 ? 'baja' : 'igual', x, y, tam, c); }

export const ui = {
  fondo, cabecera, texto, barra, barraVertical, grafica, anillo, dial, alerta, icono,
  panel, dato, pastilla, tendencia, medir, numero, color, alfa, fuente, tipos: TIPOS, iconos: Object.keys(ICONOS),
};

/* =====================================================================================
   Recursos comunes de las piezas 3D
   ===================================================================================== */

// Geometrías y texturas compartidas entre instancias iguales, con cuenta de usos.
const almacen = new Map();
function tomar(clave, crear) {
  let r = almacen.get(clave);
  if (!r) { r = { valor: crear(), usos: 0 }; (r.valor.userData ??= {}).compartido = true; almacen.set(clave, r); }
  r.usos++;
  return r.valor;
}
function soltar(clave) {
  const r = almacen.get(clave);
  if (r && --r.usos <= 0) { r.valor.dispose(); almacen.delete(clave); }
}
// dispose() que solo actúa una vez: libera el grupo y devuelve los recursos compartidos.
function soltador(group, claves) {
  let hecho = false;
  return () => { if (hecho) return; hecho = true; liberar(group); claves.forEach(soltar); };
}

// Sube la saturación de un color para emitir luz: el tono ACES y el bloom lo aclaran, y sin esto los acentos acaban blancos.
function vivo(c, destino = new THREE.Color(), k = 1.55) {
  destino.set(c);
  const l = destino.r * 0.2126 + destino.g * 0.7152 + destino.b * 0.0722;
  return destino.setRGB(Math.max(0, l + (destino.r - l) * k), Math.max(0, l + (destino.g - l) * k), Math.max(0, l + (destino.b - l) * k));
}

// Material único para las piezas: el color, el metal, la rugosidad y la emisión van por vértice, así cada objeto es una sola llamada.
// aMat = (metal, rugosidad, emisión, resalte). Emisión ≥ 0: color propio × valor. Emisión < 0: color de acento × |valor| × smqNivel;
// por debajo de −10, acento × (|valor| − 10) × (1 − smqNivel) (la luz contraria de una pareja).
function materialPieza(entorno, acento = PALETA.cian) {
  return opaco('pieza', { entorno, u: { smqAcento: { value: vivo(acento) }, smqResalte: { value: 0 }, smqNivel: { value: 1 } } });
}

// Pone color y aMat a una geometría y la deja lista para fusionar (indexada y sin uv).
function vestir(g, c, metal = 0.85, rug = 0.4, emision = 0, resalte = 0) {
  const n = g.attributes.position.count;
  if (!g.index) { const i = new Uint16Array(n); for (let k = 0; k < n; k++) i[k] = k; g.setIndex(new THREE.BufferAttribute(i, 1)); }
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  _color.set(c);
  const col = new Float32Array(n * 3), mat = new Float32Array(n * 4);
  for (let k = 0; k < n; k++) { col[k * 3] = _color.r; col[k * 3 + 1] = _color.g; col[k * 3 + 2] = _color.b; mat[k * 4] = metal; mat[k * 4 + 1] = rug; mat[k * 4 + 2] = emision; mat[k * 4 + 3] = resalte; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aMat', new THREE.BufferAttribute(mat, 4));
  g.clearGroups();
  return g;
}
const fundir = lista => { const g = mergeGeometries(lista); lista.forEach(x => x.dispose()); return g; };

// Torno: perfil [[r, z], …] alrededor del eje Z (de fuera hacia dentro por el frente). Un punto repetido deja la arista viva.
function torno(perfil, seg = 48) {
  const g = new THREE.LatheGeometry(perfil.map(([r, z]) => new THREE.Vector2(r, z)), seg);
  return g.rotateX(Math.PI / 2);
}
// Toro (o arco) alrededor de Z con radio de tubo variable: tubo(u) con u = 0..1 a lo largo del arco.
function toro(R, a0, a1, nu, nv, tubo, z = 0) {
  const lazo = Math.abs(a1 - a0 - TAU) < 1e-4, filas = lazo ? nu : nu + 1, pos = [], idx = [];
  for (let i = 0; i < filas; i++) {
    const u = i / nu, a = a0 + (a1 - a0) * u, ca = Math.cos(a), sa = Math.sin(a), rt = typeof tubo === 'function' ? tubo(u) : tubo;
    for (let j = 0; j < nv; j++) { const b = j / nv * TAU, r = R + Math.cos(b) * rt; pos.push(ca * r, sa * r, z + Math.sin(b) * rt); }
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const i1 = (i + 1) % filas, j1 = (j + 1) % nv;
    idx.push(i * nv + j, i1 * nv + j, i * nv + j1, i1 * nv + j, i1 * nv + j1, i * nv + j1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// Barra de sección casi rectangular a lo largo de un camino: centro(u) → [x, y, z], seccion(u) → [semiancho, semigrueso], lateral fijo.
function barrido(n, centro, lateral, seccion, nv = 12, exp = 0.5) {
  const pos = [], idx = [], L = new THREE.Vector3(...lateral), T = new THREE.Vector3(), N = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  const pot = x => Math.sign(x) * Math.abs(x) ** exp;
  for (let i = 0; i <= n; i++) {
    const u = i / n, c = centro(u), [sa, sb] = seccion(u);
    a.set(...centro(Math.max(0, u - 0.01))); b.set(...centro(Math.min(1, u + 0.01)));
    T.subVectors(b, a).normalize(); N.crossVectors(T, L).normalize();
    for (let j = 0; j < nv; j++) { const f = j / nv * TAU, p = pot(Math.cos(f)) * sa, q = pot(Math.sin(f)) * sb; pos.push(c[0] + L.x * p + N.x * q, c[1] + L.y * p + N.y * q, c[2] + L.z * p + N.z * q); }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < nv; j++) { const j1 = (j + 1) % nv, A = i * nv + j, B = i * nv + j1, C = B + nv, D = A + nv; idx.push(A, B, D, B, C, D); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// Caja de cantos redondos: la misma que RoundedBoxGeometry, pero sin las uv, que vestir() tira y eran casi todo lo que costaba.
const cubos = new Map();
function caja(w, h, d, r = 0.01, x = 0, y = 0, z = 0, seg = 1) {
  const n = seg * 2 + 1, m = 0.5 / n; let Q = cubos.get(n);
  if (!Q) cubos.set(n, Q = new THREE.BoxGeometry(1, 1, 1, n, n, n).toNonIndexed().attributes.position.array);
  r = Math.min(w / 2, h / 2, d / 2, r);
  const p = new Float32Array(Q.length), q = new Float32Array(Q.length), X = w / 2 - r, Y = h / 2 - r, Z = d / 2 - r;
  for (let i = 0; i < Q.length; i += 3) {
    const sx = Math.sign(Q[i]), sy = Math.sign(Q[i + 1]), sz = Math.sign(Q[i + 2]);
    let a = Q[i] - sx * m, b = Q[i + 1] - sy * m, c = Q[i + 2] - sz * m, k = 1 / (Math.sqrt(a * a + b * b + c * c) || 1); a *= k; b *= k; c *= k;
    p[i] = X * sx + a * r; p[i + 1] = Y * sy + b * r; p[i + 2] = Z * sz + c * r; p[i] += x; p[i + 1] += y; p[i + 2] += z;
    q[i] = a; q[i + 1] = b; q[i + 2] = c; a = q[i]; b = q[i + 1]; c = q[i + 2]; k = 1 / Math.sqrt(a * a + b * b + c * c); q[i] = a * k; q[i + 1] = b * k; q[i + 2] = c * k;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3));
  return g;
}
// Cilindro con el eje en Z (6 lados = tuerca, con sombreado plano)
function pivote(r, alto, lados, x = 0, y = 0, z = 0, giro = 0) {
  let g = new THREE.CylinderGeometry(r * 0.9, r, alto, lados).rotateX(Math.PI / 2).rotateZ(giro);
  if (lados <= 8) { g = g.toNonIndexed(); g.computeVertexNormals(); }
  return g.translate(x, y, z);
}

const METAL = PALETA.metal, METAL_CLARO = 0x8d80bd, NEGRO = 0x0d0918, ACERO = 0xb3a8da;
const ahora = () => performance.now() * 0.001;

/* ---------- halo de «puedes usar esto» (volante y palanca) ---------- */
const VERT_PLANO = /* glsl */`varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const FRAG_HALO = /* glsl */`
uniform vec3 smqColor; uniform float smqK, smqTiempo, smqForma; uniform vec2 smqSemi;
varying vec2 vP;
float punta(vec2 q) { return 1. - smoothstep(-.012, .012, max(-q.x, abs(q.y) - .085 * (1. - q.x / .15))); }
void main() {
  float luz;
  if (smqForma < .5) {                                   // volante: aro de luz y dos flechas de giro de doble punta
    float r = length(vP), a = mod(atan(vP.y, vP.x) - smqTiempo * .35, 3.14159265) - 1.5707963, sem = .95;
    float g1 = (r - .93) / .13, g2 = (r - 1.21) / .07; luz = exp(-g1 * g1) * .30;
    float R = 1.21, arco = (1. - smoothstep(.014, .026, abs(r - R))) * (1. - smoothstep(sem - .02, sem, abs(a)));
    vec2 q = vec2((abs(a) - sem) * R, r - R);
    luz += max(arco, punta(q)) * .95 + exp(-g2 * g2) * .16 * (1. - smoothstep(sem, sem + .2, abs(a)));
  } else {                                             // palanca: contorno suave de la placa y flecha hacia abajo
    vec2 q = abs(vP) - smqSemi + .05; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .05;
    luz = (1. - smoothstep(.006, .016, abs(d - .045))) * .8 + exp(-max(d, 0.) / .05) * step(0., d) * .35;
  }
  gl_FragColor = vec4(smqColor * luz * smqK, 0.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
function crearHalo(geo, col, forma, semi = [0, 0]) {
  const m = new THREE.ShaderMaterial({
    vertexShader: VERT_PLANO, fragmentShader: FRAG_HALO, transparent: true, depthWrite: false, premultipliedAlpha: true, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true,
    uniforms: { smqColor: { value: vivo(col, undefined, 1.25) }, smqK: { value: 0 }, smqTiempo: { value: 0 }, smqForma: { value: forma }, smqSemi: { value: new THREE.Vector2(...semi) } },
  });
  const h = new THREE.Mesh(geo, m); h.visible = false; h.renderOrder = 6;
  return h;
}
// Resaltado con latido propio: se anima al pintar, sin necesidad de update().
function resaltador(mallas, halo) {
  let objetivo = 0, k = 0, antes = 0;
  const cada = () => {
    const t = ahora(), dt = Math.min(0.1, t - antes); antes = t;
    k = suavizar(k, objetivo, dt, 0.09);
    const lat = 0.72 + 0.28 * Math.sin(t * 4.6);
    for (const m of mallas) m.material.userData.u.smqResalte.value = k * lat;
    halo.material.uniforms.smqK.value = k * lat; halo.material.uniforms.smqTiempo.value = t % 1000;
    halo.visible = objetivo > 0 || k > 0.01;
  };
  mallas[0].onBeforeRender = cada;
  return v => { objetivo = clamp01(v || 0); if (objetivo > 0) halo.visible = true; };
}

/* =====================================================================================
   Holograma
   ===================================================================================== */
const VERT_HOLO = /* glsl */`
uniform vec2 smqMetros;
varying vec2 vUvP; varying vec2 vM; varying vec3 vV;
void main() {
  vUvP = uv; vM = (uv - .5) * smqMetros;
  // dirección hacia la cámara en los ejes del panel (derecha, arriba, normal): sirve igual para plano y cilindro
  vec3 ojo = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz - position;
  vV = vec3(dot(ojo, cross(vec3(0., 1., 0.), normal)), ojo.y, dot(ojo, normal));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`;
const FRAG_HOLO = /* glsl */`
uniform sampler2D smqMapa;
uniform vec2 smqMetros, smqTam;
uniform vec3 smqColor, smqTinte;
uniform float smqTiempo, smqAlerta, smqEnc, smqFalla, smqDespl, smqMarco, smqBanda, smqReves, smqFino, smqSemilla;
varying vec2 vUvP; varying vec2 vM; varying vec3 vV;
float azar(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float azar2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float trazo(float d, float g, float aa) { float k = max(g, aa); return clamp((k * .5 - abs(d)) / aa + .5, 0., 1.) * min(1., g / k + .35); }
void main() {
  vec2 px = vUvP * smqTam;
  float huella = max(length(dFdx(px)), length(dFdy(px)));          // píxeles de lienzo por píxel de pantalla
  float aa = max(huella * smqMetros.y / smqTam.y, 1e-5);               // metros por píxel de pantalla
  vec3 v = normalize(vV);
  vec2 par = v.xy / ((v.z < 0. ? -1. : 1.) * max(abs(v.z), .4));   // paralaje por metro de profundidad

  // encendido: una línea que se ensancha (0–0,2), se abre en vertical (0,15–0,6) y gana brillo (0,55–1), con fallos mientras cambia
  float abre = smoothstep(.15, .6, smqEnc), linea = smoothstep(0., .2, smqEnc), falla = smqFalla;
  vec2 semi = smqMetros * .5; semi.y *= max(abre, .002);
  vec2 uv = vec2(vUvP.x, .5 + (vUvP.y - .5) / max(abre, .02));
  float paso = floor(smqTiempo * 14.);
  float corte = max(falla, .45 * smqAlerta * step(.975, azar(floor(smqTiempo * 4.) + smqSemilla)));
  if (corte > .001) { float z = azar2(vec2(floor(uv.y * 24.), paso + smqSemilla)); uv.x += corte * step(.72, z) * (z - .86) * .2; }

  // distancia al borde (negativa dentro)
  float d;
  if (smqBanda > .5) d = abs(vM.y) - semi.y;
  else { float ra = min(.03, semi.y); vec2 q = abs(vM) - semi + ra; d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - ra; }
  float dentro = clamp(.5 - d / aa, 0., 1.);

  // contenido nítido + resplandor propio (niveles altos del mipmap) + eco con paralaje, solo donde no hay trazo
  vec2 ut = vec2(uv.x + smqDespl, uv.y);
  vec4 c = texture2D(smqMapa, ut, -.6);
  vec3 luz = c.rgb;
  if (smqFino > .5) {
    vec3 halo = texture2D(smqMapa, ut, 2.6).rgb * .5 + texture2D(smqMapa, ut, 4.2).rgb * .6;
    vec3 eco = texture2D(smqMapa, ut - par * .024 / smqMetros, 1.2).rgb;
    luz += (halo * 1.05 + eco * .14) * min(1. - c.a, .36);
  }

  // líneas de barrido, ola lenta que sube y grano; se apagan con la distancia para no hacer aguas
  float fl = 1. - smoothstep(.2, .45, aa / .0115);
  float ola = pow(fract(vM.y / (smqMetros.y * 1.7) + .5 - smqTiempo * .11), 9.);
  float grano = (azar2(floor(px * .5) + paso * 3.7) - .5) * (1. - smoothstep(1.2, 2.4, huella));
  luz *= (1. - .22 * fl * (.5 + .5 * cos(6.2832 * (vM.y / .0115 - smqTiempo * .5)))) * (1. + .14 * ola + .14 * grano);
  luz += smqColor * (.010 + .022 * ola + .012 * grano);

  float lat = .5 + .5 * sin(smqTiempo * 4.2);
  vec3 col = luz * mix(.55, 1., smoothstep(0., .035, -d));
  col = mix(col, smqTinte * dot(col, vec3(.3, .59, .11)) * 1.8, smqAlerta * .18);
  col += smqTinte * smqAlerta * (.018 + .05 * lat * exp(min(d, 0.) / .09));
  col *= dentro;
  float a = c.a * dentro * (1. - .4 * falla);

  // marco: línea fina, escuadras en las esquinas y aura
  vec3 cm = mix(mix(smqColor, vec3(.46, .33, 1.), .35), smqTinte, smqAlerta * .85) * (1. + .7 * smqAlerta * lat);
  float m = trazo(d, .0018, aa) * .7;
  if (smqBanda < .5) { vec2 b = abs(vM) - semi + min(vec2(.12), smqMetros * vec2(.16, .22)); m = max(m, trazo(d + .001, .0065, aa) * step(0., b.x) * step(0., b.y)); }
  float aura = (d > 0. ? exp(-d / .015) : exp(d / .03)) * .13;
  col += cm * (m + aura) * smqMarco * smoothstep(.05, .035, d);

  // destello de la línea al encender y al apagar
  col += (smqColor * .7 + .4) * exp(-abs(vM.y) / .005) * (1. - abre) * step(abs(vM.x), smqMetros.x * .5 * linea) * 1.6 * step(.001, smqEnc);

  float parpadeo = 1. - (.03 + .10 * smqAlerta) * azar(floor(smqTiempo * 20.) + smqSemilla);
  parpadeo *= mix(1., .5 + .5 * step(.35, azar(paso * 1.7 + smqSemilla)), falla);
  float k = parpadeo * mix(.5, 1., smoothstep(.55, 1., smqEnc)) * (gl_FrontFacing ? 1. : smqReves);
  gl_FragColor = vec4(col * k, a * (gl_FrontFacing ? 1. : smqReves));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Haz del proyector: del foco al borde inferior del panel. smqX = semianchos (abajo, arriba); en el cilindro, sin bordes laterales.
const FRAG_HAZ = /* glsl */`
uniform vec3 smqColor, smqTinte; uniform vec2 smqY, smqX; uniform float smqTiempo, smqAlerta, smqEnc, smqBanda;
varying vec3 vP;
void main() {
  float k = clamp((vP.y - smqY.x) / (smqY.y - smqY.x), 0., 1.), s, lado = 1.;
  if (smqBanda > .5) s = atan(vP.x, vP.z) * 5.;
  else { s = vP.x / mix(smqX.x, smqX.y, k); lado = 1. - smoothstep(.72, 1., abs(s)); }
  float rayos = .72 + .28 * sin(s * 17. + 2.2 * sin(s * 5.3 + smqTiempo * .35)) * sin(s * 41. - smqTiempo * .6);
  float i = (pow(1. - k, 2.2) * .85 + .15 * (1. - k)) * lado * rayos;
  gl_FragColor = vec4(mix(smqColor, smqTinte, smqAlerta * .8) * i * .55 * smqEnc, 0.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const VERT_HAZ = /* glsl */`varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

const AMBAR = new THREE.Color(PALETA.ambar), CRITICO = new THREE.Color(PALETA.critico);
const HOLGURA = 0.05;                 // aura alrededor del panel (m)
let semillas = 0;

export function crearHolo({ ancho = 1, alto = 0.6, pxPorMetro = 420, color: c = PALETA.cian, cilindro = null, marco = true, emisor = true, entorno = null, calidad = 'alta' } = {}) {
  const group = new THREE.Group(); group.name = 'holo';
  const radio = cilindro?.radio, arco = cilindro ? Math.min(TAU, cilindro.arco ?? TAU) : 0, banda = cilindro && arco > TAU - 0.01;
  if (cilindro) ancho = radio * arco;
  const esc = Math.min(pxPorMetro, 4096 / ancho, 4096 / alto);        // ningún lado pasa de 4096 px
  const w = Math.round(ancho * esc), h = Math.round(alto * esc);

  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  const textura = new THREE.CanvasTexture(canvas);
  textura.colorSpace = THREE.SRGBColorSpace; textura.premultiplyAlpha = true;
  textura.minFilter = THREE.LinearMipmapLinearFilter; textura.generateMipmaps = true; textura.anisotropy = 8;
  if (cilindro) textura.wrapS = THREE.RepeatWrapping;

  // La malla sobresale HOLGURA para el aura; las uv 0..1 siguen siendo las del lienzo.
  let geo;
  if (cilindro) {
    const extra = banda ? 0 : HOLGURA / radio, seg = Math.max(12, Math.ceil(arco * 15));
    geo = new THREE.CylinderGeometry(radio, radio, alto + HOLGURA * 2, seg, 1, true, -arco / 2 - extra, arco + extra * 2);
    const uv = geo.attributes.uv, ku = (arco + extra * 2) / arco;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - 0.5) * ku + 0.5, (uv.getY(i) - 0.5) * (1 + HOLGURA * 2 / alto) + 0.5);
  } else {
    geo = new THREE.PlaneGeometry(ancho + HOLGURA * 2, alto + HOLGURA * 2);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) - 0.5) * (1 + HOLGURA * 2 / ancho) + 0.5, (uv.getY(i) - 0.5) * (1 + HOLGURA * 2 / alto) + 0.5);
  }
  const tinte = new THREE.Color(PALETA.ambar), base = new THREE.Color(c), acento = vivo(c);
  const u = {
    smqMapa: { value: textura }, smqMetros: { value: new THREE.Vector2(ancho, alto) }, smqTam: { value: new THREE.Vector2(w, h) },
    smqColor: { value: base }, smqTinte: { value: tinte }, smqTiempo: { value: 0 }, smqAlerta: { value: 0 }, smqEnc: { value: 0 }, smqFalla: { value: 0 }, smqDespl: { value: 0 },
    smqMarco: { value: marco ? 1 : 0 }, smqBanda: { value: banda ? 1 : 0 }, smqReves: { value: cilindro ? 0.16 : 0.4 }, smqFino: { value: calidad === 'baja' ? 0 : 1 }, smqSemilla: { value: (semillas += 7.3) % 97 },
  };
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    vertexShader: VERT_HOLO, fragmentShader: FRAG_HOLO, uniforms: u,
    transparent: true, depthWrite: false, premultipliedAlpha: true, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true,
  }));
  mesh.renderOrder = 6; group.add(mesh);

  // proyector: base de metal con foco luminoso y haz tenue
  let haz = null, pie = null;
  if (emisor) {
    const sep = Math.min(0.14, Math.max(0.07, alto * 0.16)), y0 = -alto / 2 - sep, y1 = -alto / 2;
    const m = materialPieza(entorno, c);
    let gb, gh, x0 = 0;
    if (cilindro) {
      const aro = (p, ...r) => { const g = new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), Math.max(16, Math.ceil(arco * 15)), -arco / 2, arco); return vestir(g, ...r); };
      const a = radio - 0.014, b = radio + 0.014;
      gb = fundir([
        aro([[a, y0 - 0.026], [b, y0 - 0.026], [b, y0 - 0.026], [b, y0 - 0.004], [b - 0.004, y0], [b - 0.004, y0], [a + 0.004, y0], [a, y0 - 0.004], [a, y0 - 0.026]], METAL, 0.85, 0.35),
        aro([[radio + 0.005, y0 + 0.0015], [radio - 0.005, y0 + 0.0015]], 0xffffff, 0, 1, -1.5),
      ]);
      gh = new THREE.CylinderGeometry(radio, radio, sep, Math.max(12, Math.ceil(arco * 15)), 1, true, -arco / 2, arco).translate(0, (y0 + y1) / 2, 0);
    } else {
      const wb = Math.min(1.1, Math.max(0.13, ancho * 0.36)); x0 = wb / 2;
      gb = fundir([
        vestir(caja(wb + 0.05, 0.03, 0.06, 0.011, 0, y0 - 0.017, 0, 2), METAL, 0.85, 0.36),
        vestir(caja(0.026, 0.038, 0.07, 0.009, -wb / 2 - 0.022, y0 - 0.017, 0), METAL_CLARO, 0.95, 0.28),
        vestir(caja(0.026, 0.038, 0.07, 0.009, wb / 2 + 0.022, y0 - 0.017, 0), METAL_CLARO, 0.95, 0.28),
        vestir(caja(wb, 0.008, 0.026, 0.003, 0, y0 - 0.001, 0), NEGRO, 0.4, 0.4),
        vestir(caja(wb - 0.008, 0.004, 0.012, 0.0015, 0, y0 + 0.0025, 0), 0xffffff, 0, 1, -1.5),
      ]);
      gh = new THREE.BufferGeometry();
      gh.setAttribute('position', new THREE.Float32BufferAttribute([-x0, y0, 0, x0, y0, 0, ancho / 2, y1, 0, -ancho / 2, y1, 0], 3)); gh.setIndex([0, 1, 2, 0, 2, 3]);
    }
    pie = new THREE.Mesh(gb, m); group.add(pie);
    haz = new THREE.Mesh(gh, new THREE.ShaderMaterial({
      vertexShader: VERT_HAZ, fragmentShader: FRAG_HAZ, transparent: true, depthWrite: false, premultipliedAlpha: true, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true,
      uniforms: { smqColor: u.smqColor, smqTinte: u.smqTinte, smqTiempo: u.smqTiempo, smqAlerta: u.smqAlerta, smqEnc: { value: 0 }, smqBanda: { value: cilindro ? 1 : 0 }, smqY: { value: new THREE.Vector2(y0, y1) }, smqX: { value: new THREE.Vector2(x0, ancho / 2) } },
    }));
    haz.renderOrder = 6; group.add(haz);
  }

  let enc = 0, falla = 0, ultimo = null, esperando = false;
  function pintar() {
    if (!ultimo) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.shadowBlur = 0;
    ctx.clearRect(0, 0, w, h);
    ctx.save(); ultimo(ctx, w, h); ctx.restore();
    textura.needsUpdate = true;
  }
  const soltarTodo = soltador(group, []);
  return {
    group, mesh, canvas, ctx, w, h, textura,
    // Limpia el lienzo, dibuja con fn(ctx, w, h) y sube la textura. Es lo único que gasta: llámalo a 3–6 Hz.
    // Si las fuentes aún no habían llegado, el último dibujo se repite solo cuando llegan.
    redibujar(fn) {
      ultimo = fn; pintar();
      if (!esperando) esperando = trasFuentes(() => { esperando = false; pintar(); });
    },
    // encendido: 0 lo pliega y deja group.visible = false; 0,75 = en espera (atenuado). Se sigue con velocidad limitada: pasar de 0 a 1 de golpe ya da la animación.
    // desplazamiento: 1 = un ancho completo, hacia la izquierda.
    update(dt, t, { alerta: al = 0, encendido = 1, desplazamiento = 0 } = {}) {
      const falta = clamp01(encendido) - enc;
      enc += Math.max(-dt / 0.5, Math.min(dt / 0.8, falta));
      falla = suavizar(falla, Math.abs(falta) > 0.02 ? 1 : 0, dt, 0.12);
      group.visible = enc > 0.002;
      if (!group.visible) return;
      al = clamp01(al);
      u.smqTiempo.value = t % 1000; u.smqAlerta.value = al; u.smqEnc.value = enc; u.smqFalla.value = falla; u.smqDespl.value = desplazamiento % 1;
      tinte.lerpColors(AMBAR, CRITICO, clamp01((al - 0.45) * 2.4));
      if (haz) {
        haz.material.uniforms.smqEnc.value = enc * (0.9 + 0.1 * Math.sin(t * 7.3));
        const p = pie.material.userData.u; p.smqNivel.value = 0.12 + 0.88 * enc; p.smqAcento.value.copy(acento).lerp(tinte, al * 0.8);
      }
    },
    setCalidad(q) { u.smqFino.value = q === 'baja' ? 0 : 1; },
    dispose() { ultimo = null; soltarTodo(); canvas.width = canvas.height = 1; },
  };
}

/* =====================================================================================
   Manómetro
   ===================================================================================== */
const ESFERA = 0.835;                       // radio de la esfera respecto al del manómetro
const BARRIDO = Math.PI * 1.5;              // recorrido de la aguja (270°)
const angDe = f => (f - 0.5) * BARRIDO;     // 0..1 → ángulo desde arriba, sentido horario

// Paso «bonito» entre marcas numeradas: como mucho 6 intervalos exactos o, si no hay divisor, 7 aproximados.
function escalaDe(rango, dec) {
  const e0 = Math.floor(Math.log10(rango)) - 1, k = 10 ** dec;
  for (const exacto of [true, false]) for (let e = e0; e <= e0 + 2; e++) for (const m of [1, 2, 2.5, 3, 4, 5]) {
    const p = m * 10 ** e, n = rango / p;
    if (Math.abs(p * k - Math.round(p * k)) > 1e-6 || n > (exacto ? 6.01 : 7.01)) continue;
    if (!exacto || Math.abs(n - Math.round(n)) < 1e-6) return { paso: p, sub: m === 3 ? 3 : m === 1 || m === 2.5 || m === 5 ? 5 : 4 };
  }
  return { paso: rango / 5, sub: 5 };
}

function pintarEsfera(g, S, { titulo, unidad, min, max, zonas, decimales, lectura }) {
  const R = S / 2;
  g.save(); g.clearRect(0, 0, S, S); g.translate(R, R);
  let f = g.createRadialGradient(0, -R * 0.2, R * 0.05, 0, 0, R);
  f.addColorStop(0, '#2d2354'); f.addColorStop(0.6, '#1b1438'); f.addColorStop(1, '#120c26');
  g.fillStyle = f; g.fillRect(-R, -R, S, S);
  // retroiluminación que entra por el borde
  f = g.createRadialGradient(0, 0, R * 0.74, 0, 0, R);
  f.addColorStop(0, alfa(PALETA.lavanda, 0)); f.addColorStop(1, alfa(PALETA.violeta, 0.34));
  g.fillStyle = f; g.fillRect(-R, -R, S, S);
  const arco = (f0, f1, r, ancho, estilo) => { g.beginPath(); g.arc(0, 0, r * R, angDe(f0) - Math.PI / 2, angDe(f1) - Math.PI / 2); g.lineWidth = ancho * R; g.strokeStyle = estilo; g.stroke(); };
  const frac = v => clamp01((v - min) / (max - min));
  arco(0, 1, 0.915, 0.085, alfa(PALETA.lavanda, 0.2));
  for (const z of zonas) arco(frac(z.desde) + 0.003, frac(z.hasta) - 0.003, 0.915, 0.085, alfa(z.color, 0.62));
  // graduación
  const { paso, sub } = escalaDe(max - min, decimales), n = Math.floor((max - min) / paso + 1e-6);
  const marca = (fr, r0, r1, ancho, estilo) => { const a = angDe(fr), s = Math.sin(a), c = -Math.cos(a); g.beginPath(); g.moveTo(s * r0 * R, c * r0 * R); g.lineTo(s * r1 * R, c * r1 * R); g.lineWidth = ancho * R; g.strokeStyle = estilo; g.stroke(); };
  g.lineCap = 'butt';
  for (let i = 0; i <= n * sub + sub; i++) { const fr = i * paso / sub / (max - min); if (fr > 1.0001) break; if (i % sub) marca(fr, 0.785, 0.862, 0.013, alfa(ETIQUETA, 0.72)); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const largo = Math.max(numero(min, decimales).length, numero(min + n * paso, decimales).length), tn = Math.round(R * (largo > 2 ? 0.175 : 0.2));
  for (let i = 0; i <= n; i++) {
    const v = min + i * paso, fr = frac(v), a = angDe(fr);
    marca(fr, 0.725, 0.862, 0.026, color(PALETA.texto));
    const t = numero(v, decimales), punta = lectura && Math.abs(Math.cos(a) + Math.SQRT1_2) < 0.02;   // los dos de abajo van por fuera de la lectura y del título
    g.font = fuente(punta ? Math.min(tn, R * 0.165) : tn, 'mono', 600); g.fillStyle = color(PALETA.texto);
    if (punta) g.fillText(t, Math.sign(Math.sin(a)) * (R * 0.37 + Math.max(g.measureText(t).width, R * 0.2) / 2), R * 0.362);
    else g.fillText(t, Math.sin(a) * R * (t.length > 2 ? 0.53 : 0.565), -Math.cos(a) * R * 0.565 + R * 0.012);   // con tres cifras, un poco más adentro: «0,4» tocaba su raya y parecía «−0,4»
  }
  // título bajo el eje y, en el hueco de la escala, la lectura con su unidad: la aguja nunca los tapa
  texto(g, unidad, 0, R * (lectura ? 0.855 : 0.62), { tam: R * (lectura ? 0.15 : 0.19), fuente: 'mono', peso: 600, color: ETIQUETA, alinear: 'center', base: 'middle', max: R * 0.6 });
  texto(g, titulo, 0, R * 0.29, { tam: R * 0.17, fuente: 'cuerpo', peso: 600, color: PALETA.texto, alinear: 'center', base: 'middle', max: R * 0.86 });
  if (lectura) {
    rr(g, -R * 0.36, R * 0.44, R * 0.72, R * 0.31, R * 0.05); g.fillStyle = '#090516'; g.fill();
    g.strokeStyle = alfa(PALETA.lavanda, 0.5); g.lineWidth = R * 0.012; g.stroke();
  }
  g.restore();
}

// Cifras de la ventana de lectura: un atlas para todos los manómetros, sin redibujar lienzos.
const CIFRAS = '0123456789,−', CIFRA_W = 36, CIFRA_H = 56;
function pintarCifras(g, w, h) {
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff'; g.font = fuente(54, 'mono', 600); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  for (let i = 0; i < CIFRAS.length; i++) g.fillText(CIFRAS[i], (i + 0.5) * CIFRA_W, 47);
}

const VERT_ESFERA = /* glsl */`
varying vec2 vP; varying vec3 vV;
void main() {
  vP = position.xy / ${ESFERA};
  vV = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz - position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`;
const FRAG_ESFERA = /* glsl */`
uniform sampler2D smqEsfera, smqCifras;
uniform float smqAng, smqNum, smqDig[5];
uniform vec2 smqRango;            // ángulos de la zona en la que está la aguja
uniform vec3 smqZona;
varying vec2 vP; varying vec3 vV;
float aguja(vec2 p, vec2 dir, float aa) {      // distancia a la aguja (negativa dentro)
  float l = dot(p, dir), t = abs(dot(p, vec2(dir.y, -dir.x)));
  float w = l > 0. ? mix(.040, .011, clamp(l / .82, 0., 1.)) : .040;
  return max(t - max(w, aa * .75), max(l - .83, -l - .16));
}
void main() {
  vec2 p = vP; float r = length(p);
  vec2 gx = dFdx(p), gy = dFdy(p); float aa = max(length(gx), length(gy));
  vec3 v = normalize(vV); vec2 par = v.xy / max(v.z, .35);
  vec3 col = texture2D(smqEsfera, p * .5 + .5, -.5).rgb;
  float a = atan(p.x, p.y);
  // el arco de la zona activa se enciende, más cerca de la aguja
  float da = a - smqAng, aro = smoothstep(.868, .880, r) * (1. - smoothstep(.950, .962, r));
  float zona = smoothstep(smqRango.x - .01, smqRango.x + .01, a) * (1. - smoothstep(smqRango.y - .01, smqRango.y + .01, a));
  col += smqZona * aro * (zona * .5 + exp(-da * da * 34.) * .75);
  // lectura digital
  vec2 q = (p - vec2(0., -.595)) / vec2(.165, .257); q.x += smqNum * .5;
  vec2 ce = 1. / vec2(.165 * ${CIFRAS.length}., .257);
  if (q.x > 0. && q.x < smqNum && abs(q.y) < .5) {
    int i = int(q.x);
    float m = textureGrad(smqCifras, vec2((smqDig[i] + fract(q.x)) / ${CIFRAS.length}., q.y + .5), gx * ce, gy * ce).r;
    col = mix(col, mix(smqZona, vec3(1.), .22), m);
  }
  // aguja en relieve: flota sobre la esfera (paralaje) y proyecta sombra
  vec2 dir = vec2(sin(smqAng), cos(smqAng)), pn = p + par * .045, ps = p + vec2(-.018, .035);
  col *= 1. - .6 * (1. - smoothstep(-.012, .035, aguja(ps, dir, aa)));
  float dn = aguja(pn, dir, aa), l = dot(pn, dir), lado = dot(pn, vec2(dir.y, -dir.x));
  vec3 ca = mix(vec3(.84, .78, 1.), mix(smqZona, vec3(1.), .25), smoothstep(.38, .55, l)) * (lado > 0. ? 1. : .74);
  col = mix(col, ca, clamp(.5 - dn / aa, 0., 1.));
  vec2 pc = p + par * .07; float rc = length(pc);
  vec3 cubo = mix(vec3(.30, .25, .52), vec3(.07, .05, .14), smoothstep(.0, .11, rc)) + vec3(.30, .26, .5) * smoothstep(.045, .0, length(pc - vec2(-.035, .045)));
  cubo += smqZona * smoothstep(.016, .0, abs(rc - .088)) * .5;
  col = mix(col, cubo, clamp(.5 - (rc - .115) / aa, 0., 1.));
  // sombra del bisel y reflejo del cristal, que se desplaza al moverse
  col *= mix(.42, 1., smoothstep(1.02, .86, length(p + vec2(0., .05) + par * .06)));
  float s = dot(p + par * .45, vec2(.45, .89));
  float brillo = smoothstep(.34, .40, s) * (1. - smoothstep(.62, .72, s)) + .6 * smoothstep(.78, .81, s) * (1. - smoothstep(.88, .92, s));
  col += vec3(.60, .54, .85) * brillo * .045 * smoothstep(1., .8, r);
  gl_FragColor = vec4(col, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function* geoCaja() {
  const l = [
    // caja trasera, bisel pulido y labio interior con luz
    vestir(torno([[0, -0.44], [0.8, -0.44], [0.8, -0.44], [0.9, -0.36], [0.9, -0.36], [0.9, -0.1], [0.9, -0.1], [0.985, -0.1], [0.985, -0.1], [1, -0.075]], 40), METAL, 0.8, 0.45),
    vestir(torno([[1, -0.075], [1, 0.05], [0.985, 0.095], [0.945, 0.125], [0.895, 0.125], [0.86, 0.1], [0.845, 0.06]], 56), METAL_CLARO, 1, 0.27),
    vestir(torno([[0.845, 0.06], [0.845, 0.06], [ESFERA, -0.004]], 56), PALETA.lavanda, 0.2, 0.6, 0.42),
    // racor inferior
    vestir(pivote(0.19, 0.17, 6).rotateX(Math.PI / 2).translate(0, -0.99, -0.22), METAL_CLARO, 0.95, 0.32),
    vestir(new THREE.CylinderGeometry(0.115, 0.115, 0.16, 16).translate(0, -1.12, -0.22), METAL, 0.9, 0.4),
  ];
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + TAU / 12; l.push(vestir(pivote(0.03, 0.03, 6, Math.cos(a) * 0.92, Math.sin(a) * 0.92, 0.132, a), METAL, 0.9, 0.35)); }
  yield; return fundir(l);
}

export function crearManometro({ radio = 0.1, titulo = '', unidad = '', min = 0, max = 100, zonas = [], decimales = 0, entorno = null, vastago = 0, lectura = true } = {}) {
  const group = new THREE.Group(); group.name = 'manometro';
  const cfg = { titulo, unidad, min, max, zonas, decimales, lectura };
  const claves = ['man-caja', 'man-esfera-geo', 'man-cristal', 'man-cifras', 'man-esfera:' + JSON.stringify(cfg)];
  const escala = new THREE.Group(); escala.scale.setScalar(radio); group.add(escala);

  let geo = molde(claves[0]);
  if (vastago > 0) {                        // tubo de apoyo opcional, en metros por debajo del borde
    const l = vastago / radio, extra = fundir([geo.clone(), vestir(new THREE.CylinderGeometry(0.115, 0.115, l, 16).translate(0, -1 - l / 2, -0.22), METAL, 0.9, 0.4), vestir(new THREE.CylinderGeometry(0.2, 0.2, 0.09, 20).translate(0, -1 - l + 0.045, -0.22), METAL_CLARO, 0.95, 0.32)]);
    geo = extra;
  }
  const caja3 = new THREE.Mesh(geo, materialPieza(entorno, PALETA.lavanda));
  const tex = tomar(claves[4], () => { const t = texturaCanvas(512, 512); conFuentes(() => { pintarEsfera(t.image.getContext('2d'), 512, cfg); t.needsUpdate = true; }); t.anisotropy = 8; return t; });
  const cifras = tomar(claves[3], () => { const t = texturaCanvas(CIFRA_W * CIFRAS.length, CIFRA_H, null, { srgb: false }); conFuentes(() => { pintarCifras(t.image.getContext('2d'), CIFRA_W * CIFRAS.length, CIFRA_H); t.needsUpdate = true; }); return t; });
  const lavanda = new THREE.Color(ETIQUETA), meta = new THREE.Color(ETIQUETA);
  const u = {
    smqEsfera: { value: tex }, smqCifras: { value: cifras }, smqAng: { value: angDe(0) }, smqNum: { value: 0 }, smqDig: { value: [0, 0, 0, 0, 0] },
    smqRango: { value: new THREE.Vector2(9, 9) }, smqZona: { value: new THREE.Color(ETIQUETA) },
  };
  const esfera = new THREE.Mesh(tomar(claves[1], () => new THREE.CircleGeometry(ESFERA, 56)), new THREE.ShaderMaterial({ vertexShader: VERT_ESFERA, fragmentShader: FRAG_ESFERA, uniforms: u, toneMapped: false }));
  // cristal abombado: solo suma reflejos
  const cristal = new THREE.Mesh(
    tomar(claves[2], () => torno(Array.from({ length: 9 }, (_, i) => { const r = 0.85 * (1 - i / 8); return [r, 0.055 + 0.06 * (1 - (r / 0.85) ** 2)]; }), 40)),
    transparente('vidrio', { entorno, reflejo: 1.6, color: 0x000000, roughness: 0.2, blending: THREE.AdditiveBlending }));
  cristal.renderOrder = 3;
  escala.add(caja3, esfera, cristal);

  const rangos = zonas.map(z => ({ a: angDe(clamp01((z.desde - min) / (max - min))), b: angDe(clamp01((z.hasta - min) / (max - min))), color: new THREE.Color(z.color), desde: z.desde, hasta: z.hasta }));
  const decLect = Math.max(decimales, max - min <= 30 ? 1 : 0), semilla = (semillas += 3.7);
  let valor = min, tiembla = 0, x = 0, vel = 0, tLect = 9;
  function escribir(v) {
    const d = u.smqDig.value; let n = Math.round(Math.abs(v) * 10 ** decLect), k = 4, c = 0;
    const menos = v < 0 && n > 0;
    do { d[k--] = n % 10; n = Math.floor(n / 10); if (++c === decLect && k >= 0) d[k--] = 10; } while ((n > 0 || c <= decLect) && k >= 0);
    if (menos && k >= 0) d[k--] = 11;
    const num = 4 - k;
    if (k >= 0) for (let i = 0; i < num; i++) d[i] = d[i + k + 1];
    u.smqNum.value = lectura ? num : 0;
  }
  const soltarTodo = soltador(group, claves);
  return {
    group,
    set(v, temblor = 0) { if (Number.isFinite(v)) valor = v; tiembla = clamp01(temblor || 0); },
    update(dt, t) {
      dt = Math.min(dt, 0.05);
      const obj = Math.min(1.02, Math.max(-0.01, (valor - min) / (max - min))), n = Math.max(1, Math.ceil(dt / 0.01)), h = dt / n;
      for (let i = 0; i < n; i++) {        // muelle amortiguado con topes
        vel += ((obj - x) * 190 - vel * 13) * h; x += vel * h;
        if (x < -0.015) { x = -0.015; vel *= -0.3; } else if (x > 1.03) { x = 1.03; vel *= -0.3; }
      }
      const s = t + semilla, tem = tiembla * 0.022 * (Math.sin(s * 47) * 0.5 + Math.sin(s * 71.3) * 0.3 + Math.sin(s * 113.7) * 0.2);
      u.smqAng.value = angDe(Math.min(1.035, Math.max(-0.02, x + tem)));
      let z = null;
      for (const r of rangos) if (valor >= r.desde && valor <= r.hasta) { z = r; break; }
      if (z) u.smqRango.value.set(z.a, z.b); else u.smqRango.value.set(9, 9);
      meta.copy(z ? z.color : lavanda); u.smqZona.value.lerp(meta, 1 - Math.exp(-dt / 0.15));
      if ((tLect += dt) > 0.14) { tLect = 0; escribir(valor + tem * (max - min) * 0.4); }
    },
    dispose() { soltarTodo(); },
  };
}

/* =====================================================================================
   Volante de válvula
   ===================================================================================== */
function* geoVolante() {
  const zAro = 0.14, l = [];
  l.push(vestir(toro(0.92, 0, TAU, 60, 8, 0.05, zAro), METAL_CLARO, 0.95, 0.3, 0, 1));
  for (let i = 0; i < 5; i++) {
    const a = Math.PI / 2 + i * TAU / 5, c = Math.cos(a), s = Math.sin(a), g0 = a + 0.2, g1 = a + TAU / 5 - 0.2;
    // empuñadura estriada entre radios, con un anillo de color en cada extremo
    l.push(vestir(toro(0.92, g0, g1, 46, 10, u => { const e = Math.min(1, Math.min(u, 1 - u) / 0.03); return 0.052 + e * (0.014 + 0.010 * Math.min(1, Math.max(0, Math.cos(u * TAU * 11) + 0.55))); }, zAro), 0x241a40, 0.15, 0.62, 0, 1));
    for (const q of [g0, g1]) l.push(vestir(toro(0.92, q - 0.026, q + 0.026, 4, 12, u => (u < 0.1 || u > 0.9 ? 0.05 : 0.079), zAro), 0xffffff, 0.3, 0.4, -0.7, 1));
    l.push(vestir(toro(0.92, a - 0.09, a + 0.09, 6, 12, u => (u < 0.1 || u > 0.9 ? 0.049 : 0.063), zAro), ACERO, 1, 0.26, 0, 1));
    // radio acodado: sale del cubo y sube hasta el aro
    l.push(vestir(barrido(12, u => { const r = 0.14 + 0.76 * u, k = u * u * (3 - 2 * u); return [c * r, s * r, zAro * k]; }, [-s, c, 0], u => [0.062 - 0.022 * u, 0.036 - 0.008 * u], 12), METAL_CLARO, 0.92, 0.34, 0, 0.45));
    if (i === 2) yield;
  }
  yield;
  // cubo, tapa de color con tornillo central y muesca que delata el giro
  l.push(vestir(torno([[0, -0.12], [0.17, -0.12], [0.17, -0.12], [0.205, -0.085], [0.205, 0.045], [0.18, 0.075], [0.18, 0.075], [0.165, 0.075]], 32), METAL, 0.9, 0.35, 0, 0.3));
  l.push(vestir(torno([[0.168, 0.07], [0.168, 0.09], [0.168, 0.09], [0.15, 0.09]], 32), 0xffffff, 0, 1, -1.15, 0));
  l.push(vestir(torno([[0.15, 0.08], [0.15, 0.1], [0.135, 0.114], [0.135, 0.114], [0.062, 0.114], [0.062, 0.114], [0.055, 0.106], [0, 0.106]], 32), 0xffffff, 0.35, 0.36, -0.2, 0));
  l.push(vestir(pivote(0.05, 0.05, 6, 0, 0, 0.125), ACERO, 1, 0.25));
  l.push(vestir(caja(0.024, 0.055, 0.012, 0.005, 0, 0.099, 0.116), 0xffffff, 0, 0.6, 0.85));
  l.push(vestir(caja(0.05, 0.085, 0.03, 0.012, 0, 0.92, zAro + 0.062), 0xffffff, 0, 1, -1.35, 0));
  yield; return fundir(l);
}

export function crearVolante({ radio = 0.2, color: c = PALETA.cian, entorno = null } = {}) {
  const group = new THREE.Group(); group.name = 'volante';
  const claves = ['volante', 'volante-halo'];
  const rueda = new THREE.Mesh(molde(claves[0]), materialPieza(entorno, c));
  rueda.scale.setScalar(radio);
  const halo = crearHalo(tomar(claves[1], () => new THREE.RingGeometry(0.6, 1.4, 64)), c, 0);
  halo.scale.setScalar(radio); halo.position.z = radio * 0.14;
  group.add(rueda, halo);
  const resaltar = resaltador([rueda], halo), soltarTodo = soltador(group, claves);
  return {
    group,
    setGiro(rad) { rueda.rotation.z = rad; },
    setResaltado: resaltar,
    dispose() { soltarTodo(); },
  };
}

/* =====================================================================================
   Palanca
   ===================================================================================== */
const PIVOTE_Z = 0.15, GIRO_PALANCA = 0.92;          // rad a cada lado de la horizontal
function* geoPlaca() {
  const l = [
    vestir(caja(0.44, 0.92, 0.05, 0.022, 0, 0, 0.025, 3), METAL, 0.82, 0.42),
    vestir(caja(0.38, 0.86, 0.012, 0.006, 0, 0, 0.052), 0x34295c, 0.7, 0.5),
    vestir(caja(0.13, 0.6, 0.012, 0.006, 0, 0, 0.056), NEGRO, 0.3, 0.6),
    vestir(caja(0.018, 0.62, 0.03, 0.007, -0.074, 0, 0.062), METAL_CLARO, 0.95, 0.3),
    vestir(caja(0.018, 0.62, 0.03, 0.007, 0.074, 0, 0.062), METAL_CLARO, 0.95, 0.3),
  ];
  yield; l.push(
    // horquilla y eje
    vestir(caja(0.036, 0.2, 0.19, 0.016, -0.105, 0, 0.14, 2), METAL_CLARO, 0.92, 0.32),
    vestir(caja(0.036, 0.2, 0.19, 0.016, 0.105, 0, 0.14, 2), METAL_CLARO, 0.92, 0.32),
    vestir(new THREE.CylinderGeometry(0.034, 0.034, 0.27, 18).rotateZ(Math.PI / 2).translate(0, 0, PIVOTE_Z), ACERO, 1, 0.25),
    vestir(pivote(0.056, 0.024, 6).rotateY(Math.PI / 2).translate(-0.134, 0, PIVOTE_Z), METAL, 0.9, 0.35),
    vestir(pivote(0.056, 0.024, 6).rotateY(Math.PI / 2).translate(0.134, 0, PIVOTE_Z), METAL, 0.9, 0.35),
    // testigos: arriba se enciende en reposo, abajo con la palanca bajada
    vestir(caja(0.2, 0.034, 0.014, 0.006, 0, 0.375, 0.06), 0xffffff, 0, 1, -11.5),
    vestir(caja(0.2, 0.034, 0.014, 0.006, 0, -0.375, 0.06), 0xffffff, 0, 1, -1.5),
  );
  yield;
  for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) l.push(vestir(caja(i % 3 ? 0.03 : 0.05, 0.009, 0.004, 0.0015, s * (i % 3 ? 0.125 : 0.135), i * 0.09, 0.059), ETIQUETA, 0, 1, 0.55));
  for (const x of [-0.175, 0.175]) for (const y of [-0.415, 0.415]) l.push(vestir(pivote(0.021, 0.02, 6, x, y, 0.062, 0.3), ACERO, 1, 0.3));
  yield; return fundir(l);
}
function* geoBrazo() {
  const l = [
    vestir(pivote(0.075, 0.13, 24).rotateY(Math.PI / 2), METAL_CLARO, 0.95, 0.3, 0, 0.6),
    vestir(barrido(8, u => [0, 0, 0.04 + 0.5 * u], [1, 0, 0], u => [0.040 - 0.012 * u, 0.030 - 0.006 * u], 12), ACERO, 1, 0.27, 0, 0.6),
    vestir(torno([[0, 0.5], [0.052, 0.5], [0.052, 0.5], [0.052, 0.525], [0.052, 0.525], [0.03, 0.525]], 24), 0xffffff, 0, 1, -1.05, 1),
  ];
  // empuñadura estriada y pomo de color
  const p = [[0.03, 0.525], [0.046, 0.532]];
  for (let i = 0; i < 7; i++) { const z = 0.545 + i * 0.034; p.push([0.05, z], [0.053, z + 0.009], [0.053, z + 0.018], [0.045, z + 0.026]); }
  p.push([0.045, 0.79]);
  l.push(vestir(torno(p, 24), 0x241a40, 0.15, 0.6, 0, 1));
  l.push(vestir(torno(Array.from({ length: 11 }, (_, i) => { const a = -1.05 + (Math.PI / 2 + 1.05) * i / 10; return [Math.max(0, Math.cos(a) * 0.074), 0.845 + Math.sin(a) * 0.066]; }), 28), 0xffffff, 0.35, 0.28, -0.34, 1));
  yield; return fundir(l);
}
// Las mallas que comparten todas las palancas, volantes y manómetros: quien construye por partes las pide antes que la primera pieza,
// y las demás se las encuentran hechas
const DE_TODOS = { 'palanca-placa': geoPlaca, 'palanca-brazo': geoBrazo, volante: geoVolante, 'man-caja': geoCaja };
const molde = clave => tomar(clave, () => deGolpe(DE_TODOS[clave]()));
export function* prepararPiezas() {
  for (const clave in DE_TODOS) { if (almacen.has(clave)) continue; const valor = yield* DE_TODOS[clave](); if (!almacen.has(clave)) { valor.userData.compartido = true; almacen.set(clave, { valor, usos: 0 }); } yield; }
}

export function crearPalanca({ largo = 0.35, color: c = PALETA.ambar, entorno = null } = {}) {
  const group = new THREE.Group(); group.name = 'palanca';
  const claves = ['palanca-placa', 'palanca-brazo', 'palanca-halo'];
  const escala = new THREE.Group(); escala.scale.setScalar(largo); group.add(escala);
  const placa = new THREE.Mesh(molde(claves[0]), materialPieza(entorno, c));
  const brazo = new THREE.Mesh(molde(claves[1]), materialPieza(entorno, c));
  brazo.position.z = PIVOTE_Z; brazo.rotation.x = -GIRO_PALANCA;
  const halo = crearHalo(tomar(claves[2], () => new THREE.PlaneGeometry(0.84, 1.32)), c, 1, [0.22, 0.46]);
  halo.position.z = 0.03;
  escala.add(placa, brazo, halo);
  placa.material.userData.u.smqNivel.value = 0;
  const resaltar = resaltador([placa, brazo], halo), latido = placa.onBeforeRender;
  let objetivo = 0, k = 0, antes = 0;
  // el brazo sigue a su objetivo con inercia al pintarse: no necesita update()
  const mover = () => { brazo.rotation.x = -GIRO_PALANCA + 2 * GIRO_PALANCA * k; placa.material.userData.u.smqNivel.value = clamp01((k - 0.5) * 6 + 0.5); };
  placa.onBeforeRender = () => {
    latido();
    const t = ahora(), dt = Math.min(0.1, t - antes); antes = t;
    if (k !== objetivo) { k = Math.abs(objetivo - k) < 0.002 ? objetivo : suavizar(k, objetivo, dt, 0.06); mover(); }
  };
  const soltarTodo = soltador(group, claves);
  return {
    group,
    set(v, inmediato = false) { objetivo = clamp01(v || 0); if (inmediato) { k = objetivo; mover(); } },
    setResaltado: resaltar,
    dispose() { soltarTodo(); },
  };
}

/* =====================================================================================
   Piloto luminoso
   ===================================================================================== */
const geoPiloto = () => {
  const lente = Array.from({ length: 9 }, (_, i) => { const a = i / 8 * Math.PI / 2; return [Math.cos(a) * 0.72, 0.34 + Math.sin(a) * 0.46]; });
  const arco = giro => toro(0.84, 0, Math.PI, 18, 8, 0.055).rotateX(Math.PI / 2).scale(1, 1, 0.76).rotateZ(giro).translate(0, 0, 0.32);
  return fundir([
    vestir(torno([[0, 0], [1.02, 0], [1.02, 0], [1.08, 0.06], [1.08, 0.2], [1, 0.33], [0.88, 0.38], [0.8, 0.36], [0.74, 0.28]], 32), METAL_CLARO, 0.95, 0.3),
    vestir(torno(lente, 28), 0x1a1230, 0.1, 0.18, -1, 0),
    vestir(arco(Math.PI / 4), ACERO, 1, 0.3), vestir(arco(-Math.PI / 4), ACERO, 1, 0.3),
    vestir(toro(0.55, 0, TAU, 28, 8, 0.045, 0.32 + 0.76 * 0.635), ACERO, 1, 0.3),
  ]);
};
const ESTADOS = { ok: PALETA.turquesa, aviso: PALETA.ambar, critico: PALETA.critico, apagado: null };

export function crearIndicador({ radio = 0.025, entorno = null } = {}) {
  const group = new THREE.Group(); group.name = 'piloto';
  const mat = materialPieza(entorno, PALETA.turquesa), u = mat.userData.u, malla = new THREE.Mesh(tomar('piloto', geoPiloto), mat);
  malla.scale.setScalar(radio); group.add(malla);
  if (!entorno) { mat.metalness = 0.55; }               // sin mapa de entorno, el metal necesita algo de color propio
  const meta = vivo(PALETA.turquesa);
  let encendido = 0, parp = 0, antes = null;
  u.smqNivel.value = 0;
  const soltarTodo = soltador(group, ['piloto']);
  return {
    group,
    set(estado = 'apagado', parpadeo = 0) {
      parp = Math.max(0, +parpadeo || 0);
      if (estado === antes) return;
      antes = estado;
      const c = typeof estado === 'number' ? estado : estado in ESTADOS ? ESTADOS[estado] : estado;
      encendido = c == null ? 0 : 1;
      if (c != null) vivo(c, meta);
    },
    // parpadeo 0 = fijo; 1 = latido de ~1,6 Hz (más rápido cuanto mayor)
    update(dt, t) {
      const lat = parp > 0 ? 0.18 + 0.82 * (0.5 + 0.5 * Math.cos(t * TAU * (0.7 + 0.9 * parp))) ** 1.5 : 1;
      u.smqNivel.value = suavizar(u.smqNivel.value, encendido * 1.45 * lat, dt, 0.05);
      u.smqAcento.value.lerp(meta, 1 - Math.exp(-dt / 0.06));
    },
    dispose() { soltarTodo(); },
  };
}

/* =====================================================================================
   Rótulos
   ===================================================================================== */
function geoRotulo(w, h) {
  const r = Math.min(0.014, h * 0.16), b = Math.min(0.0016, h * 0.02), s = new THREE.Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 5 });
  g.translate(0, 0, b);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  g.clearGroups();
  return g;
}

// Ajusta el texto a una o dos líneas y al ancho disponible. Devuelve { lineas, tam }.
function encajar(g, s, w, h, tipo, peso, tam) {
  g.font = fuente(Math.round(tam), tipo, peso);
  const an = g.measureText(s).width;
  if (an <= w) return { lineas: [s], tam: Math.round(tam) };
  const una = Math.floor(tam * w / an);
  if (h >= tam * 1.7 && s.includes(' ')) {
    const t2 = Math.floor(Math.min(tam, h / 2.3)); g.font = fuente(t2, tipo, peso);
    const pal = s.split(' ');
    let m = Infinity, l = [s];
    for (let i = 1; i < pal.length; i++) {          // el corte que deja las dos líneas más parejas
      const a = pal.slice(0, i).join(' '), b = pal.slice(i).join(' '), q = Math.max(g.measureText(a).width, g.measureText(b).width);
      if (q < m) { m = q; l = [a, b]; }
    }
    const t = m > w ? Math.floor(t2 * w / m) : t2;
    if (t > una) return { lineas: l, tam: t };
  }
  return { lineas: [s], tam: una };
}

const RUIDO_PINTURA = 700;
function pintarRotulo(g, W, H, s, tipo, c, ic) {
  g.save(); g.clearRect(0, 0, W, H);
  const m = Math.round(H * 0.16);
  g.textBaseline = 'middle'; g.textAlign = 'left';
  if (tipo === 'plantilla') {
    // estarcido: icono y texto con puentes, pintura algo gastada
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H); c = 0xffffff;
    const ti = Math.round(H * 0.74), x0 = ic ? ti + H * 0.42 : H * 0.12, t = encajar(g, s.toLocaleUpperCase('es'), W - x0 - H * 0.12, H, 'display', 700, H * 0.6);
    if (ic) icono(g, ic, H * 0.12 + ti / 2, H / 2, ti, c);
    g.fillStyle = color(c); g.font = fuente(t.tam, 'display', 700);
    t.lineas.forEach((l, i) => g.fillText(l, x0, H / 2 + (i - (t.lineas.length - 1) / 2) * t.tam * 1.12 + t.tam * 0.03));
    g.fillStyle = '#000';
    for (let x = x0 + t.tam * 0.46; x < W; x += t.tam * 0.93) g.fillRect(x, 0, Math.max(2, t.tam * 0.05), H);
    let k = 7; const az = () => (k = (k * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < RUIDO_PINTURA; i++) { g.globalAlpha = 0.15 + az() * 0.5; const q = 0.6 + az() * 2.2; g.fillRect(az() * W, az() * H, q, q); }
    g.restore();
    return;
  }
  if (tipo === 'flecha') {
    // banda de sentido de flujo: galones que se encienden hacia la punta
    rr(g, 0, 0, W, H, H * 0.16); g.fillStyle = '#120b26'; g.fill(); g.clip();
    g.fillStyle = alfa(c, 0.2); g.fillRect(0, 0, W, H);
    const n = 4, aw = H * 0.42, xf = W - n * aw - H * 0.5;
    for (let i = 0; i < n; i++) { const x = xf + i * aw; g.fillStyle = alfa(c, 0.32 + 0.68 * (i + 1) / n); g.beginPath(); poligono(g, [x, H * 0.18, x + aw * 0.5, H * 0.18, x + aw * 1.1, H / 2, x + aw * 0.5, H * 0.82, x, H * 0.82, x + aw * 0.6, H / 2]); g.fill(); }
    const x0 = ic && ic !== 'flecha' ? H * 1.02 : H * 0.34;
    if (ic && ic !== 'flecha') icono(g, ic, H * 0.58, H / 2, H * 0.6, c);
    const t = encajar(g, s, xf - x0 - H * 0.2, H, 'cuerpo', 600, H * 0.46);
    g.fillStyle = color(PALETA.texto); g.font = fuente(t.tam, 'cuerpo', 600);
    t.lineas.forEach((l, i) => g.fillText(l, x0, H / 2 + (i - (t.lineas.length - 1) / 2) * t.tam * 1.15 + 1));
    g.restore();
    rr(g, 2, 2, W - 4, H - 4, H * 0.15); g.strokeStyle = alfa(c, 0.85); g.lineWidth = Math.max(2, H * 0.025); g.stroke();
    return;
  }
  const aviso = tipo === 'aviso', bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#2c2350'); bg.addColorStop(0.5, '#1f1839'); bg.addColorStop(1, '#170f2c');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // cepillado fino del metal
  let k = 11; const az = () => (k = (k * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < H; y += 2) { g.fillStyle = `rgba(200,185,255,${(az() * 0.035).toFixed(3)})`; g.fillRect(0, y, W, 1); }
  let x0 = m * 1.9;
  if (aviso) {
    // franjas suaves a la izquierda con el icono encima
    const wa = H * 1.02;
    g.save(); g.beginPath(); g.rect(0, 0, wa, H); g.clip(); g.fillStyle = alfa(c, 0.92); g.fillRect(0, 0, wa, H);
    icono(g, ic || 'aviso', wa / 2, H / 2, H * 0.66, '#1a1030'); g.restore();
    g.fillStyle = alfa(c, 0.9); for (let x = wa + H * 0.14; x < W; x += H * 0.2) { g.beginPath(); poligono(g, [x, H, x + H * 0.1, H, x + H * 0.16, H * 0.92, x + H * 0.06, H * 0.92]); g.fill(); }
    x0 = wa + H * 0.26;
  } else {
    g.fillStyle = color(c); rr(g, m * 0.95, H * 0.24, Math.max(4, H * 0.055), H * 0.52, H * 0.03); g.fill();
    if (ic) { icono(g, ic, m * 1.9 + H * 0.3, H / 2, H * 0.56, c); x0 = m * 1.9 + H * 0.78; }
  }
  const borde = aviso ? H * 0.2 : m * 1.5, may = s.toLocaleUpperCase('es');
  const t = encajar(g, aviso ? s : may, W - x0 - borde, H * (aviso ? 0.84 : 0.8), aviso ? 'cuerpo' : 'display', aviso ? 600 : 700, H * (aviso ? 0.36 : 0.4));
  g.font = fuente(t.tam, aviso ? 'cuerpo' : 'display', aviso ? 600 : 700);
  t.lineas.forEach((l, i) => {
    const y = H / 2 + (i - (t.lineas.length - 1) / 2) * t.tam * 1.16 + t.tam * 0.04 - (aviso ? H * 0.03 : 0);
    g.fillStyle = 'rgba(4,2,12,.9)'; g.fillText(l, x0, y - Math.max(1, H * 0.016));     // canto en sombra del grabado
    g.fillStyle = color(PALETA.texto); g.fillText(l, x0, y);
  });
  rr(g, H * 0.035, H * 0.035, W - H * 0.07, H - H * 0.07, H * 0.13); g.strokeStyle = alfa(c, aviso ? 0.9 : 0.62); g.lineWidth = Math.max(2, H * 0.02); g.stroke();
  if (!aviso) for (const x of [m * 0.62, W - m * 0.62]) for (const y of [m * 0.62, H - m * 0.62]) {
    g.beginPath(); g.arc(x, y, H * 0.042, 0, TAU); g.fillStyle = '#8d80bd'; g.fill();
    g.beginPath(); g.moveTo(x - H * 0.028, y + H * 0.014); g.lineTo(x + H * 0.028, y - H * 0.014); g.lineWidth = Math.max(1, H * 0.013); g.strokeStyle = '#1a1230'; g.stroke();
  }
  g.restore();
}

const MEDIO_PLACA = new THREE.Color(0.049, 0.038, 0.095);      // color medio del dibujo de una placa
export function crearRotulo(s = '', { ancho = 0.6, alto = 0.15, tipo = 'placa', color: c = null, icono: ic = null, entorno = null } = {}) {
  s = String(s); c ??= tipo === 'aviso' ? PALETA.ambar : PALETA.lavanda;
  const esc = Math.min(1100, 1280 / ancho), W = Math.round(ancho * esc), H = Math.round(alto * esc), plano = tipo === 'plantilla';
  const tex = texturaCanvas(W, H, null, { srgb: !plano });
  tex.anisotropy = 8;
  conFuentes(() => { pintarRotulo(tex.image.getContext('2d'), W, H, s, tipo, c, ic); tex.needsUpdate = true; });
  // Placa: metal que refleja la sala y texto retroiluminado (la misma textura hace de color y de emisión). Plantilla: pintura sobre la pared.
  const brillo = tipo === 'placa' ? 0.72 : 0.66;
  const mat = plano
    ? transparente('pintura', { mapa: tex, color: c, emissive: c, emissiveIntensity: 0.4, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    : opaco('rotulo', { entorno, reflejo: 0.5, textura: tex, roughness: 0.5, metalness: 0.35, u: { smqEmi: { value: new THREE.Color().setScalar(brillo) } },
      color: MEDIO_PLACA, emissive: MEDIO_PLACA, emissiveIntensity: brillo });     // en pantalla manda el dibujo; esto lo lee la iluminación de la nave para calcular el rebote
  const m = new THREE.Mesh(plano ? new THREE.PlaneGeometry(ancho, alto) : geoRotulo(ancho, alto), mat);
  m.name = 'rotulo';
  m.dispose = () => liberar(m);
  return m;
}
