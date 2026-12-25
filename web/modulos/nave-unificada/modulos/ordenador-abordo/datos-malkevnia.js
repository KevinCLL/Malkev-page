// Generado por construir.py: los juegos, de la lista del módulo; las entradas, de la bitácora (posts.json), para que lo último
// que se publique en la web también salga en la consola. Si no se puede leer, vale la lista que trae el módulo.
import { games, posts as fijas } from './datos-base.js';
let posts = fijas;
try {
  const r = await fetch(new URL('../bitacora/posts.json', import.meta.url));
  if (r.ok) {
    const j = await r.json(), extracto = new Map(fijas.map(p => [p.u, p.r]));
    const ruta = u => { const x = new URL(u, 'https://malkevnia.com'); return x.pathname + x.search + x.hash; };   // la consola le pone delante su dominio
    const l = (j.posts || j).filter(p => p?.title && p?.date && p?.url).map(p => { const u = ruta(p.url); return { f: String(p.date).slice(0, 10), t: p.title, u, r: extracto.get(u) || p.description || '', g: p.tags || [] }; });
    if (l.length) posts = l;
  }
} catch (e) { console.warn('ordenador: se queda con las entradas de reserva', e); }
export { games, posts };
export default { games, posts };
