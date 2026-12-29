// partida.js · Por dónde va la historia: qué pasos se han dado, qué papeles y recuerdos hay, y qué capítulos se pueden abrir. Vive en este navegador.
//   const P = abrirPartida({ almacen, clave })
//   P.cap(id) → { hechos: {}, estado: {}, sitio: {}, fin }     lo de un capítulo; `estado` es suyo y `sitio`, del sitio
//   P.hecho(id, paso) · P.marca(id, paso) · P.termina(id) · P.abierto(id) · P.guarda()
export const ORDEN = ['farolillo', 'paciencia', 'marea', 'cometa', 'polilla', 'lirio', 'errante', 'duermevela', 'nana', 'grulla', 'linterna', 'vigia', 'sextante'];
/** El orden en que salieron, que es también el de sus luces en la radio y el de las frases del papel. */
export const CICLOS = { lirio: 199, paciencia: 200, farolillo: 201, vigia: 202, marea: 203, cometa: 204, grulla: 205, errante: 206, duermevela: 207, linterna: 208, nana: 209, polilla: 210, sextante: 211 };
/** Capítulos que no salen en la radio, pero se guardan igual. */
const FUERA = ['casa'], VALE = id => ORDEN.includes(id) || FUERA.includes(id);
export const SALIDA = Object.keys(CICLOS).sort((a, b) => CICLOS[a] - CICLOS[b]);
const II = ORDEN.slice(1, 6), III = ORDEN.slice(6, 10), NUEVA = () => ({ v: 1, empezada: false, prologo: 0, caps: {}, pliegues: [], recuerdos: [], cuarto: {}, vistos: {}, actual: null, titulo: null, final: false, t: 0 });
const obj = x => x && typeof x === 'object' && !Array.isArray(x);

export function abrirPartida({ almacen = null, clave = 'malkevnia.historia.v1', alGuardar = null } = {}) {
  if (!almacen) try { almacen = window.localStorage; } catch { almacen = null; }
  let d = NUEVA(), pide = 0, ultimo = ''; const viaje = {};
  /** Lo guardado puede venir de otra versión o estar roto: se coge lo que se entienda y lo demás vuelve a su sitio. */
  function lee(t) { const n = NUEVA(); let g = null; try { g = t ? JSON.parse(t) : null; } catch { /* roto: se empieza de cero */ } if (!obj(g)) return n; for (const k of Object.keys(n)) if (g[k] !== undefined && (n[k] === null || typeof g[k] === typeof n[k]) && Array.isArray(g[k]) === Array.isArray(n[k])) n[k] = g[k]; for (const k of Object.keys(n.caps)) if (!VALE(k) || !obj(n.caps[k])) delete n.caps[k]; n.pliegues = [...new Set(n.pliegues)].filter(x => ORDEN.includes(x)); n.recuerdos = [...new Set(n.recuerdos)].filter(x => ORDEN.includes(x)); if (n.actual && !VALE(n.actual)) n.actual = null; if (typeof n.titulo !== 'string') n.titulo = null; return n; }
  try { d = lee(ultimo = almacen?.getItem(clave)); } catch { /* sin sitio donde guardar: vale para esta visita */ }
  const P = {
    get d() { return d; }, clave,
    cap(id) { const c = id === 'cuarto' ? d.cuarto : id === 'viaje' ? viaje : d.caps[id] ||= {}; if (!obj(c.hechos)) c.hechos = {}; if (!obj(c.estado)) c.estado = {}; if (!obj(c.sitio)) c.sitio = {}; c.fin = !!c.fin; return c; },
    hecho: (id, p) => !!P.cap(id).hechos[p], marca(id, p) { P.cap(id).hechos[p] = 1; P.guarda(); }, desmarca(id, p) { delete P.cap(id).hechos[p]; P.guarda(); },
    empezado: id => !!d.caps[id] && !P.cap(id).fin && Object.keys(P.cap(id).hechos).length > 0, fin: id => !!d.caps[id]?.fin,
    termina(id) { const c = P.cap(id); if (!c.fin) { c.fin = true; c.vuelta = 0; } if (d.actual === id) d.actual = null; P.guarda(); },
    pliegue(id) { if (!d.pliegues.includes(id)) d.pliegues.push(id); P.guarda(); }, recuerdo(id) { if (!d.recuerdos.includes(id)) d.recuerdos.push(id); P.guarda(); },
    cuantos: l => l.filter(P.fin).length, get hechos() { return ORDEN.filter(P.fin); }, get acto() { return d.final ? 6 : ORDEN.every(P.fin) ? 5 : P.abierto('linterna') ? 4 : P.abierto('errante') ? 3 : P.fin('farolillo') ? 2 : 1; },
    /** ¿Se oye ya esa señal? */
    abierto(id) { if (P.fin(id)) return true; if (id === 'farolillo') return true; if (!P.fin('farolillo')) return false; if (II.includes(id)) return true; if (III.includes(id)) return P.cuantos(II) >= 3; const pre = P.cuantos(III) >= 2 && P.cuantos(II) === II.length; return id === 'linterna' ? pre : id === 'vigia' ? pre && P.fin('linterna') : pre && P.fin('vigia'); },
    get casa() { return d.pliegues.length === 13; },
    guarda(ya = false) { clearTimeout(pide); if (!ya) { pide = setTimeout(() => P.guarda(true), 160); return; } d.t = Date.now(); try { const t = JSON.stringify(d); almacen?.setItem(clave, t); ultimo = t; } catch { /* lleno o prohibido */ } alGuardar?.(d); },
    borra() { clearTimeout(pide); d = NUEVA(); try { almacen?.removeItem(clave); } catch { /* da igual */ } alGuardar?.(d); },
    pon(t) { d = lee(typeof t === 'string' ? t : JSON.stringify(t)); P.guarda(true); },
  };
  const yaMismo = () => { if (document.visibilityState === 'hidden') P.guarda(true); };
  if (typeof document !== 'undefined') { document.addEventListener('visibilitychange', yaMismo); addEventListener('pagehide', yaMismo); P.cierra = () => { P.guarda(true); document.removeEventListener('visibilitychange', yaMismo); removeEventListener('pagehide', yaMismo); }; } else P.cierra = () => {};
  return P;
}
