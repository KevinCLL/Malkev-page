// Para un sitio con muchos carteles en su papel (S.lamina, S.rotulo y compañía): los rótulos iguales comparten el mismo trozo y las láminas más grandes se pintan a escala 0,86, que no se nota.
// Así queda sitio para lo que trae cada capítulo (la tapa y el nombre de una sonda, un recuerdo). Se llama una vez, al empezar a construir.
//   pliego(S);
export function pliego(S) {
  const base = S.lamina, rotulo = S.rotulo, hechas = new Map(); let clave = null, area = 0;
  S.rotulo = ({ en, zona, ...r }) => { clave = JSON.stringify(r); try { return rotulo({ en, zona, ...r }); } finally { clave = null; } };
  S.lamina = (w0, h0, pintar, extra = {}) => {
    const ya = clave && hechas.get(clave); if (ya) return { ...ya };
    const k = w0 * h0 > 90000 ? 0.86 : 1, w = Math.round(w0 * k), h = Math.round(h0 * k), mt = base(w, h, (g) => { g.scale(w / w0, h / h0); pintar(g, w0, h0); }, extra); area += w * h; if (clave) hechas.set(clave, mt); return mt;
  };
  return { /** Píxeles pintados hasta ahora. */ get area() { return area; } };
}
