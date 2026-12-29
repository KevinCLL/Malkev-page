// textos.js · Lo que llevan escrito las hojas de hielo, y el lienzo donde se pintan todas: veinte hojas en una textura de un solo canal.
import * as THREE from 'three';

export const COLS = 5, FILAS = 4, CELDA = [408, 510];
/** Las cuatro primeras son las hojas grandes de la sala: letra gorda, porque se leen en la pared. Las cuatro siguientes, el libro grande. El resto cuelga de la galería. */
export const TEXTOS = [
  { t: '', l: ['Dos colores', 'hacen otro.', 'Tres hacen', 'una tarde.', 'Seis,', 'ya se verá.'], g: 1 },
  { t: 'Blancos, I', l: ['De nieve.', 'De leche.', 'De folio.', 'De hueso.', 'Apuntados.'], g: 1 },
  { t: 'Blancos, II', l: ['De tiza.', 'De sal.', 'De susto.', 'De nube,', 'por debajo.', 'Apuntados.'], g: 1 },
  { t: 'Blancos, III', l: ['El de antes', 'de amanecer.', 'Ese no llega', 'a blanco.', 'Apuntado', 'también.'], g: 1 },
  { t: 'Tomo grande', l: ['Página 1.', 'Aquí empieza', 'todo lo que', 'hemos copiado.', 'Va para largo.'], g: 1 },
  { t: 'Página 2', l: ['Todo lo', 'que hemos', 'copiado,', 'por orden', 'de llegada:', 'lo primero.'], g: 1 },
  { t: 'Página 3', l: ['Fe de erratas:', 'en la página 1,', 'donde dice', '«todo», léase', '«casi todo».'], g: 1 },
  { t: 'Página 5', l: ['La página 4', 'la hemos', 'dejado', 'en blanco', 'por si acaso.'], g: 1 },
  { t: 'Catálogo de nieves', l: ['La que cae.', 'La que se queda.', 'La que sube, por error.', 'La de ayer.', 'La que solo suena.', 'La número seis', 'está en préstamo.'] },
  { t: 'Lo que dijo el eco', l: ['Hola.', 'Hola.', 'Hola.', 'Ola.', 'Ola.', '(Continúa en', 'el tomo dos.)'] },
  { t: 'Capítulo primero', l: ['En un lugar de la Mancha,', 'de cuyo nombre no quiero', 'acordarme…', '', 'Nota: lo hemos buscado', 'en todos los mapas.', 'Nosotros tampoco.'] },
  { t: 'Prospecto', l: ['Tómese un libro', 'cada ocho horas.', 'No se conocen', 'efectos secundarios,', 'salvo querer otro.', '', 'Si persiste, tómese otro.'] },
  { t: 'Saludar a una aurora', l: ['Uno. Mire hacia arriba.', 'Dos. No señale.', 'Tres. Si el borde se pone', 'del color de su jersey,', 'le están saludando.', 'Cuatro. Salude usted,', 'que es gratis.'] },
  { t: 'Rima', l: ['¿Qué es poesía?, dices', 'mientras clavas', 'en mi pupila', 'tu pupila azul.', '', 'Comprobado: era azul', 'por el hielo.'] },
  { t: 'El tiempo', l: ['Hoy, hielo.', 'Mañana, hielo', 'con algún claro.', 'Pasado mañana,', 'consulte mañana.', '', 'Vientos: ninguno. Gracias.'] },
  { t: 'Lista del ciclo 733', l: ['Tinta.', 'Tinta de la otra.', 'Un paraguas (¿para qué?).', 'Lo de siempre.', 'Más tinta.', 'Devolver el paraguas.'] },
  { t: 'Proverbio', l: ['Caminante, no hay camino,', 'se hace camino al andar.', '', 'Nota del copista:', 'sobre hielo, despacio', 'y con los pies planos.'] },
  { t: 'Índice de índices', l: ['Índice . . . . . . . . . 1', 'Índice del índice . . 2', 'Erratas del índice . 3', 'Índice de erratas . . 4', 'Donde dice 3,', 'léase 2.'] },
  { t: 'Concurso de silencio', l: ['Se presentaron doce.', 'El jurado no dijo nada.', 'El público, tampoco.', '', 'Queda declarado', 'precioso.'] },
  { t: 'A Margarita', l: ['Margarita, está linda la mar,', 'y el viento', 'lleva esencia sutil', 'de azahar…', '', 'La mar de aquí, también.', 'Pero no se mueve.'] },
];
/** Pinta las veinte y devuelve la textura. Espera a que lleguen las letras, con un tope. */
export async function papelDeHielo() {
  const [w, h] = CELDA, W = 2048, H = 2048, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true });
  try { await Promise.race([Promise.all(['700 40px "Exo 2"', 'italic 500 40px "Exo 2"', '600 40px "Exo 2"'].map(f => document.fonts.load(f, 'áñ¿'))), new Promise(s => setTimeout(s, 2500))]); } catch { /* con la letra del sistema también se lee */ }
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'; TEXTOS.forEach((p, i) => {
    const x = (i % COLS) * w + 4, y = Math.floor(i / COLS) * h + 4, a = w - 8, b = h - 8; g.save(); g.beginPath(); g.rect(x, y, a, b); g.clip(); const cabe = (t, q, l, f) => { g.font = f.replace('{}', q); const m = g.measureText(t).width; if (m > l) g.font = f.replace('{}', (q * l / m).toFixed(1)); };
    if (p.g) { g.textAlign = 'center'; let yy = y + (p.t ? 96 : 84); if (p.t) { cabe(p.t, 34, a * 0.8, '600 {}px "Exo 2", sans-serif'); g.globalAlpha = 0.75; g.fillText(p.t, x + a / 2, y + 60); g.fillRect(x + a * 0.36, y + 76, a * 0.28, 2.5); g.globalAlpha = 1; yy += 34; } const paso = Math.min(74, (b - (yy - y) - 20) / Math.max(1, p.l.length - 0.4)); for (const l of p.l) { cabe(l, 54, a * 0.88, 'italic 500 {}px "Exo 2", serif'); g.fillText(l, x + a / 2, yy); yy += paso; } }
    else { g.textAlign = 'center'; cabe(p.t, 38, a * 0.86, '700 {}px "Exo 2", sans-serif'); g.fillText(p.t, x + a / 2, y + 70); g.globalAlpha = 0.7; g.fillRect(x + a * 0.40, y + 90, a * 0.2, 2.5); g.globalAlpha = 1; let yy = y + 152; for (const l of p.l) { if (l) { cabe(l, 31, a * 0.88, 'italic 500 {}px "Exo 2", serif'); g.fillText(l, x + a / 2, yy); } yy += 47; } } g.restore();
  });
  const d = g.getImageData(0, 0, W, H).data, r = new Uint8Array(W * H); for (let i = 0; i < r.length; i++) r[i] = d[i * 4]; const t = new THREE.DataTexture(r, W, H, THREE.RedFormat, THREE.UnsignedByteType); t.unpackAlignment = 1; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; c.width = c.height = 1; return t;   // sin voltear: v = 0 arriba
}
/** GLSL: qué tinta hay en el punto uv (0,0 abajo a la izquierda) de la hoja n. */
export const TINTA = /* glsl */`uniform sampler2D uPapel; float tinta(vec2 uv, float n){ vec2 q = clamp(uv, .01, .99); q.y = 1. - q.y; float c = mod(n + .5, ${COLS}.) - .5, f = floor((n + .5)/${COLS}.); return texture2D(uPapel, (vec2(floor(c + .5), f) + q)*vec2(${CELDA[0]}., ${CELDA[1]}.)/2048.).r; }`;
