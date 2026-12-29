// Aprovecha mejor el papel del sitio: coloca cada lámina en el hueco más bajo donde cabe, en vez de por renglones. Un sitio con muchos carteles
// Las más grandes se pintan a escala 0,86: no se nota, y deja sitio para lo que trae cada capítulo (la tapa y el nombre de una sonda, un recuerdo).
// de tamaños distintos deja de necesitar una textura de 4096. Los rótulos iguales comparten su trozo de papel. Se llama una vez, al empezar a construir, y desde ahí S.lamina, S.rotulo y compañía van por aquí.
//   pliego(S);
export function pliego(S, M = 3) {
  const L = S.ficha.papel ?? 2048, lado = L - 8, base = S.lamina; let g = null; const todo = base(lado, lado, (c) => { g = c; }), X0 = todo.lamina.x, Y0 = todo.lamina.y; let perfil = [{ x: 0, y: 0, w: lado }], usado = 0;
  const cabe = (i, w, h) => { const x = perfil[i].x; if (x + w > lado) return -1; let y = 0, falta = w; for (let k = i; falta > 0; k++) { y = Math.max(y, perfil[k].y); if (y + h > lado) return -1; falta -= perfil[k].w; } return y; };
  const sitio = (w, h) => { let en = -1, my = 1e9, mw = 1e9; for (let i = 0; i < perfil.length; i++) { const y = cabe(i, w, h); if (y >= 0 && (y + h < my || (y + h === my && perfil[i].w < mw))) { en = i; my = y + h; mw = perfil[i].w; } } if (en < 0) throw new Error(`no caben más láminas (${w}×${h})`);
    const x = perfil[en].x, y = my - h, n = { x, y: my, w }; perfil.splice(en, 0, n); for (let k = en + 1; k < perfil.length;) { const p = perfil[k], come = x + w - p.x; if (come <= 0) break; if (p.w <= come) perfil.splice(k, 1); else { p.x += come; p.w -= come; break; } } for (let k = 0; k < perfil.length - 1;) { if (perfil[k].y === perfil[k + 1].y) { perfil[k].w += perfil[k + 1].w; perfil.splice(k + 1, 1); } else k++; } usado += w * h; return [x, y]; };
  const hechas = new Map(), rotulo = S.rotulo; let clave = null; S.rotulo = ({ en, zona, ...r }) => { clave = JSON.stringify(r); try { return rotulo({ en, zona, ...r }); } finally { clave = null; } };
  S.lamina = (w0, h0, pintar, extra = {}) => {
    const ya = clave && hechas.get(clave); if (ya) return { ...ya };
    const k = w0 * h0 > 90000 ? 0.86 : 1, w = Math.round(w0 * k), h = Math.round(h0 * k), [a, b] = sitio(w + M * 2, h + M * 2), x = X0 + a + M, y = Y0 + b + M; if (g) { g.save(); g.beginPath(); g.rect(x - 2, y - 2, w + 4, h + 4); g.clip(); g.translate(x, y); if (extra.color) { g.fillStyle = extra.color; g.fillRect(-2, -2, w + 4, h + 4); } g.scale(w / w0, h / h0); pintar(g, w0, h0); g.restore(); }
    const mt = { rugosidad: 0.9, ...extra, color: extra.tinte ?? '#ffffff', lamina: { sitio: [(x + 0.5) / L, (y + h - 0.5) / L, (w - 1) / L, -(h - 1) / L], x, y, w, h } }; if (clave) hechas.set(clave, mt); return mt;
  };
  return { get usado() { return usado / lado / lado; }, get alto() { return Math.max(...perfil.map((p) => p.y)) / lado; } };
}
