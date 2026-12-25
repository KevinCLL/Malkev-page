//# allFunctionsCalledOnLoad
// El idioma en el que se apuntan los dibujos 2D (grabadora.js): una fila de números, con cada orden seguida de los suyos.
// Lo leen los dos lados: el hilo que pinta (pintor.js) y la página, cuando un dibujo hace falta ya y hay que repetirlo aquí.

/** Órdenes que se apuntan tal cual: el método y cuántos números lleva. */
const METODOS = [
  ['fillRect', 4], ['moveTo', 2], ['lineTo', 2], ['beginPath', 0], ['closePath', 0], ['fill', 0], ['stroke', 0], ['save', 0], ['restore', 0], ['arc', 6], ['rect', 4], ['strokeRect', 4], ['clearRect', 4],
  ['translate', 2], ['rotate', 1], ['scale', 2], ['setTransform', 6], ['transform', 6], ['resetTransform', 0], ['quadraticCurveTo', 4], ['bezierCurveTo', 6], ['ellipse', 8], ['arcTo', 5], ['clip', 0], ['reset', 0],
];
/** Propiedades que son un número, y las que son un texto (se apunta su sitio en la lista de textos). */
export const NUMEROS = ['lineWidth', 'globalAlpha', 'shadowBlur', 'shadowOffsetX', 'shadowOffsetY', 'miterLimit', 'lineDashOffset', 'imageSmoothingEnabled'];
export const TEXTOS = ['fillStyle', 'strokeStyle', 'font', 'textAlign', 'textBaseline', 'lineCap', 'lineJoin', 'shadowColor', 'globalCompositeOperation', 'letterSpacing', 'filter', 'imageSmoothingQuality', 'wordSpacing', 'direction', 'fontKerning', 'fontStretch', 'fontVariantCaps', 'textRendering'];
const N0 = 30, T0 = 50;   // desde qué número van las propiedades
export const O = {
  ...Object.fromEntries(METODOS.map(([m], k) => [m, k])), ...Object.fromEntries(NUMEROS.map((p, k) => [p, N0 + k])), ...Object.fromEntries(TEXTOS.map((p, k) => [p, T0 + k])),
  // con un lienzo a mano
  LIENZO: 100, PINTURA: 101, TEXTO: 102, IMAGEN: 103, RAYAS: 104, TRAZADO: 105, REGLA: 106, REDONDO: 107, PIXELES: 108, RECORTE: 109, SUELTA: 110,
  // sueltas: no son de ningún lienzo, y las hace solo el hilo
  TAMANO: 120, ENTREGA: 121, OLVIDA: 122, DEGRADADO: 123, PARADA: 124, PATRON: 125,
};
const TRAZAN = new Set(['moveTo', 'lineTo', 'closePath', 'arc', 'rect', 'quadraticCurveTo', 'bezierCurveTo', 'ellipse', 'arcTo'].map(m => O[m]));
const FIJAS = { [O.LIENZO]: 1, [O.PINTURA]: 2, [O.TEXTO]: 5, [O.TRAZADO]: 2, [O.REGLA]: 1, [O.PIXELES]: 8, [O.RECORTE]: 7, [O.SUELTA]: 0, [O.TAMANO]: 3, [O.ENTREGA]: 2, [O.OLVIDA]: 1, [O.PARADA]: 3, [O.PATRON]: 3 };
/** Cuántos números siguen a la orden que hay en `i`. */
const sigue = (n, i) => { const k = n[i]; return k < N0 ? METODOS[k][1] : k < 100 ? 1 : k in FIJAS ? FIJAS[k] : k === O.IMAGEN ? 4 + n[i + 4] : k === O.RAYAS ? 1 + n[i + 1] : k === O.REDONDO ? 5 + n[i + 5] : 3 + n[i + 3]; };
/** Repite en `g` solo el camino que se trazó en el lienzo `id` entre `i` y `fin`. */
export function trazar(g, n, i, fin, id) {
  for (let mio = true, c; i < fin; i += c) { c = 1 + sigue(n, i); if (n[i] === O.LIENZO) mio = n[i + 1] === id; else if (mio && (TRAZAN.has(n[i]) || n[i] === O.REDONDO)) ejecutar(g, n, i, i + c, null); }
}
export const DEGRADADOS = ['createLinearGradient', 'createRadialGradient', 'createConicGradient'];
export const largo = m => METODOS[O[m]][1];

/**
 * Hace en `g` las órdenes de `n` entre `i` y `fin`, y da el último contexto que ha usado. `m` sabe lo demás: `m.textos`, `m.lienzo(id)` (su contexto), `m.pintura(id)` (un degradado o un
 * patrón), `m.imagen(clase, id, cosa, g)` (de dónde se copia), `m.trazado(texto)`, `m.pixeles(id)`, `m.recorta(g, …)` y `m.acaba(g)`, que abren y
 * cierran un recorte de borde suave y dan dónde se sigue dibujando, y `m.suelta(orden, i, n)`, que hace las que no son de ningún lienzo y dice dónde
 * sigue la fila.
 */
export function ejecutar(g, n, i, fin, m) {
  const s = m?.textos;
  while (i < fin) {
    const k = n[i++];
    if (k < N0) {
      switch (k) {
        case 0: g.fillRect(n[i], n[i + 1], n[i + 2], n[i + 3]); i += 4; break;
        case 1: g.moveTo(n[i], n[i + 1]); i += 2; break;
        case 2: g.lineTo(n[i], n[i + 1]); i += 2; break;
        case 3: g.beginPath(); break;
        case 4: g.closePath(); break;
        case 5: g.fill(); break;
        case 6: g.stroke(); break;
        case 7: g.save(); break;
        case 8: g.restore(); break;
        case 9: try { g.arc(n[i], n[i + 1], n[i + 2], n[i + 3], n[i + 4], !!n[i + 5]); } catch { /* radio negativo: en la página tampoco habría salido */ } i += 6; break;
        case 10: g.rect(n[i], n[i + 1], n[i + 2], n[i + 3]); i += 4; break;
        case 11: g.strokeRect(n[i], n[i + 1], n[i + 2], n[i + 3]); i += 4; break;
        case 12: g.clearRect(n[i], n[i + 1], n[i + 2], n[i + 3]); i += 4; break;
        case 13: g.translate(n[i], n[i + 1]); i += 2; break;
        case 14: g.rotate(n[i]); i += 1; break;
        case 15: g.scale(n[i], n[i + 1]); i += 2; break;
        case 16: g.setTransform(n[i], n[i + 1], n[i + 2], n[i + 3], n[i + 4], n[i + 5]); i += 6; break;
        case 17: g.transform(n[i], n[i + 1], n[i + 2], n[i + 3], n[i + 4], n[i + 5]); i += 6; break;
        case 18: g.resetTransform(); break;
        case 19: g.quadraticCurveTo(n[i], n[i + 1], n[i + 2], n[i + 3]); i += 4; break;
        case 20: g.bezierCurveTo(n[i], n[i + 1], n[i + 2], n[i + 3], n[i + 4], n[i + 5]); i += 6; break;
        case 21: try { g.ellipse(n[i], n[i + 1], n[i + 2], n[i + 3], n[i + 4], n[i + 5], n[i + 6], !!n[i + 7]); } catch { /* radio negativo */ } i += 8; break;
        case 22: try { g.arcTo(n[i], n[i + 1], n[i + 2], n[i + 3], n[i + 4]); } catch { /* radio negativo */ } i += 5; break;
        case 23: g.clip(); break;
        case 24: g.reset(); break;
      }
    } else if (k < T0) g[NUMEROS[k - N0]] = k === O.imageSmoothingEnabled ? !!n[i++] : n[i++];
    else if (k < 100) g[TEXTOS[k - T0]] = s[n[i++]];
    else switch (k) {
      case O.LIENZO: g = m.lienzo(n[i++]); break;
      case O.PINTURA: { const p = m.pintura(n[i + 1]); if (p) g[n[i] ? 'strokeStyle' : 'fillStyle'] = p; i += 2; break; }
      case O.TEXTO: { const q = n[i] ? 'strokeText' : 'fillText', a = n[i + 4]; if (Number.isNaN(a)) g[q](s[n[i + 1]], n[i + 2], n[i + 3]); else g[q](s[n[i + 1]], n[i + 2], n[i + 3], a); i += 5; break; }
      case O.IMAGEN: { const c = n[i + 3], o = m.imagen(n[i], n[i + 1], n[i + 2], g); i += 4; if (o && o.width && o.height) { if (c === 2) g.drawImage(o, n[i], n[i + 1]); else if (c === 4) g.drawImage(o, n[i], n[i + 1], n[i + 2], n[i + 3]); else if (c === 8) g.drawImage(o, n[i], n[i + 1], n[i + 2], n[i + 3], n[i + 4], n[i + 5], n[i + 6], n[i + 7]); } i += c; break; }
      case O.RAYAS: { const c = n[i++]; g.setLineDash(Array.from(n.subarray(i, i + c))); i += c; break; }
      case O.TRAZADO: { const p = m.trazado(s[n[i + 1]]); if (n[i]) g.stroke(p); else g.fill(p); i += 2; break; }
      case O.REGLA: g.fill(s[n[i++]]); break;
      case O.RECORTE: { const c = n[i], t = s[n[i + 1]]; g = m.recorta(g, c === 2 ? m.trazado(t) : null, c === 1 ? t : 'nonzero', n.subarray(i + 2, i + 7), n, i - 1); i += 7; break; }
      case O.SUELTA: g = m.acaba(g); break;
      case O.REDONDO: { const c = n[i + 4]; try { g.roundRect(n[i], n[i + 1], n[i + 2], n[i + 3], Array.from(n.subarray(i + 5, i + 5 + c))); } catch { /* radio negativo */ } i += 5 + c; break; }
      case O.PIXELES: { const d = m.pixeles(n[i]); if (n[i + 3]) g.putImageData(d, n[i + 1], n[i + 2], n[i + 4], n[i + 5], n[i + 6], n[i + 7]); else g.putImageData(d, n[i + 1], n[i + 2]); i += 8; break; }
      default: i = m.suelta(k, i, n);
    }
  }
  return g;
}
