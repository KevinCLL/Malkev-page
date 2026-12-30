// guion.js · La `C` con la que se cuenta un capítulo: lo que se dice, lo que se espera que pase, por dónde se iba y qué pista toca si alguien se atasca.
// Un capítulo es una función `async` que se lee de arriba abajo. Si el capitán se va del sitio, todo lo que estaba esperando se queda sin despertar: nada sigue hablando en otra habitación.
import * as THREE from 'three';
import { quien as deQuien, maullidoDe } from './voces.js';
import { SONDAS } from '../personajes/sondas.js';

// `nunca()`: una promesa que no llega. Nueva cada vez: a una sola para todos se le quedarían apuntados los que esperan, y con ellos el sitio entero del que se ha salido
const nunca = () => new Promise(() => {}), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), OJO = 1.62;

/** M: motor · sitio: M.sitio · cap: el capítulo · partida · cosas: lo que devolvió `preparar` · medio: cómo llegan los de a bordo · presentes: quién de ellos está delante */
export function crearGuion({ M, sitio, cap, partida, cosas = {}, medio = 'por la radio', presentes = [], alMostrar = null, alCambiar = null, donde = null }) {
  let S = sitio.S, era = 0; const hud = M.hud, yo = partida.cap(cap.id), vigias = new Set(), suelta = [], delante = new Set(presentes);
  let vive = true, charlas = 0, saltado = false, mostrado = false, plan = null, tPaso = 0, frente = null, miraAhora = null, caminos = null, onda = Promise.resolve();
  // `vivo`: no despierta si el capitán se ha ido, ni si el capítulo ha cambiado de sitio mientras tanto. `firme`: lo segundo le da igual, porque es quien lo cambia.
  const vivo = p => { const e = era; return Promise.resolve(p).then(v => vive && e === era ? v : nunca()); }, firme = p => Promise.resolve(p).then(v => vive ? v : nunca()), actor = q => q === 'sonda' || q === cap.sonda ? cosas.sonda : q === 'sputnik' ? cosas.gato : cosas[q];
  const lugar = p => { if (typeof p === 'function') p = p(); if (typeof p === 'string') { const q = sitio.puntos[p] ?? cosas[p]; if (!q) throw new Error(`«${cap.id}»: no hay ningún punto «${p}»`); return q; } return p; };
  const pos = (p, v = V()) => { p = lugar(p); if (p.raiz) p = p.raiz; if (p.isObject3D) { p.updateWorldMatrix(true, false); return v.setFromMatrixPosition(p.matrixWorld); } return v.set(p.x, p.y ?? 0, p.z); };
  const vigila = f => { vigias.add(f); return () => vigias.delete(f); }, hasta = f => vivo(new Promise(ok => { const q = dt => { const v = f(dt); if (v) { vigias.delete(q); ok(v); } }; vigias.add(q); }));
  /** Lo que se toca encima de una sonda se alcanza aunque ella misma lo tape un poco. */
  const encima = o => { if (o.atraves !== undefined || !cosas.sonda?.raiz || !o.en) return o; const a = pos(o.en), b = cosas.sonda.raiz.position; return Math.hypot(a.x - b.x, a.z - b.z) < 0.8 ? { ...o, atraves: true } : o; };
  const ata = si => { charlas = Math.max(0, charlas + (si ? 1 : -1)); M.enCharla = charlas > 0; }, ocupado = () => hud.conversando || hud.abiertos.size > 0 || !!M.enMano || charlas > 0;
  const limpia = () => { vigias.clear(); for (const f of suelta.splice(0)) try { f(); } catch { /* ya no estaba */ } charlas = 0; M.enCharla = false; M.desvia = null; M.alDejar = null; plan = caminos = frente = miraAhora = null; onda = Promise.resolve(); hud.callar(); };

  // la linterna, como se dejó: quien vuelve a un sitio de noche no tiene por qué buscarla a tientas. No cuenta la que apaga el motor al cambiar de sitio
  const deLinterna = cap.n ? M.on('linterna', ({ si }) => { if (vive && mostrado && !!yo.linterna !== si) { yo.linterna = si; partida.guarda(); } }) : null;

  const C = {
    M, partida, hud, THREE, get cap() { return cap; }, estado: yo.estado, capitan: S.capitan, pos, vigila,
    get S() { return S; }, get sitio() { return sitio; }, get cosas() { return cosas; }, get puntos() { return sitio.puntos; }, get piezas() { return sitio.piezas; }, get sonda() { return cosas.sonda; }, get gato() { return cosas.gato; },
    get vive() { return vive; }, get saltado() { return saltado; }, guarda: () => partida.guarda(),

    // ——— hablar ———
    /** Una frase. quien: 'sonda' | 'sputnik' | 'vega' | 'ada' | 'tuerca' | 'pulcro' | otra sonda | { nombre, color, voz }. o: { gesto, mira, espera, pausa, medio }. */
    decir(q, texto, { gesto = null, mira = null, medio: por = null, ...o } = {}) {
      if (!vive) return nunca(); const a = actor(q), gato = q === 'gato' || q === 'sputnik', cerca = gato || a?.quien || delante.has(q) || typeof q !== 'string', p = a?.quien && !gato ? (por ? { ...a.quien, medio: por } : a.quien) : deQuien(q === 'sonda' ? cap.sonda : q, por ?? (cerca ? '' : q === 'sonda' || SONDAS.includes(q) ? 'por la radio' : medio));
      return vivo(hud.decir(p, texto, { ...o, alEmpezar() { if (!vive) return; if (gesto) a?.gesto?.(gesto); miraAhora = mira && a?.mirar ? { a, en: mira } : null; if (miraAhora && a !== frente) { const m = pos(mira); a.mirar(m.x, m.y, m.z); } if (gato && cosas.gato) cosas.gato.maulla(o.maullido || maullidoDe(texto)); C.alDecir?.(q, texto, p); } }));
    },
    /** Una conversación: el capitán se para y escucha. Cada línea es [quien, texto, o], un número (segundos de silencio) o una función. */
    async charla(lineas, { mira = true } = {}) { ata(true); const antes = frente; if (mira && cosas.sonda) frente = cosas.sonda; try { for (const l of lineas) { if (typeof l === 'number') await C.espera(l); else if (typeof l === 'function') await vivo(l(C)); else if (l) await C.decir(...l); } } finally { if (vive) { ata(false); frente = antes; if (!antes) cosas.sonda?.mirar?.(null); } } },
    /** Lo mismo, de fondo: el capitán sigue andando. Dos radios no se mezclan: la segunda espera a que acabe la primera, y las dos callan mientras alguien habla cara a cara. */
    radio(lineas, { siempre = true } = {}) {
      const de = C.enPaso, va = onda.then(async () => { for (const [i, l] of lineas.entries()) { if (charlas) await hasta(() => !charlas); if (!i && !siempre && C.enPaso !== de) return; if (typeof l === 'number') await C.espera(l); else if (typeof l === 'function') await vivo(l(C)); else if (l) await C.decir(l[0], l[1], { espera: false, ...l[2] }); } });
      onda = va.catch(() => {}); return vivo(va);
    },
    /** Una pregunta al capitán. Devuelve el número de la respuesta. Todas valen: cambian lo que se dice, no lo que pasa. */
    async elige(q, texto, opciones, o = {}) { ata(true); const antes = frente; if (cosas.sonda && o.mira !== false) frente = cosas.sonda; try { return await C.decir(q, texto, { ...o, opciones }); } finally { if (vive) { ata(false); frente = antes; if (!antes) cosas.sonda?.mirar?.(null); } } },
    rumbo(texto) { hud.rumbo(cap.titulo, texto || '', cosas.sonda?.quien?.color || cap.color || '#b59bff'); }, aviso: (t, titulo) => hud.aviso(t, titulo), lugar: (n, s, ms) => hud.lugar(n, s, ms),
    /** Ayudas por si alguien se atasca: [[segundos desde que empezó el paso, quien, texto] | [segundos, función], …]. Solo corre el tiempo en que el capitán está libre. Se borran solas al pasar de paso. */
    pistas(l) { plan = l ? l.map(x => [...x]).sort((a, b) => a[0] - b[0]) : null; tPaso = 0; },
    /** Lo que se dice de paso, mientras se hace otra cosa: [{ cerca, radio = 5, alto = 4, cuando, tras = 0, di: [[quien, texto, o], …] | función }, …]. Cada cosa salta una vez, cuando se lleva `tras` segundos cerca de ese sitio y con `cuando()` cierto. Quien corre y pasa de largo no se queda esperando nada, y lo que no haya salido se olvida al acabar el paso. */
    deCamino(l) { caminos = l ? l.map(x => ({ radio: 5, alto: 4, tras: 0, ...x, t: 0 })) : null; },

    // ——— ir por partes ———
    /** Un paso del capítulo. Si ya se dio en otra visita se salta: `hecho(C)` deja el sitio como quedó, de golpe. `en`: dónde aparece el capitán si es aquí donde retoma ({ x, y, z, yaw, pitch } o el nombre de un punto). */
    async paso(id, f, { hecho = null, en = null } = {}) {
      if (partida.hecho(cap.id, id)) { saltado = true; C.pistas(null); hecho?.(C); return false; }
      if (!mostrado) await C.muestra(saltado ? en : null); C.pistas(null); C.deCamino(null); C.enPaso = id; await firme(f(C)); C.pistas(null); C.deCamino(null); C.enPaso = null; partida.marca(cap.id, id); return true;
    },
    /** Dentro de un paso, algo que se puede hacer en cualquier orden con otras cosas y que también se recuerda: `await C.todo([C.parte('norte', …), C.parte('sur', …)])`. Si ya estaba, `hecho(C)` lo deja puesto. */
    async parte(id, f, { hecho = null } = {}) { if (partida.hecho(cap.id, id)) { hecho?.(C); return false; } await firme(f(C)); partida.marca(cap.id, id); return true; },
    /** Levanta el telón. Lo hace el primer paso que no esté dado; solo hace falta llamarla si no hay pasos. */
    async muestra(en = null) { if (mostrado) return; mostrado = true; if (en) C.coloca(en); if (saltado && yo.linterna && !partida.fin(cap.id)) M.linterna(true, true); await vivo(alMostrar?.(C)); },
    /** Pone al capitán en `p`: { x, y, z, yaw, pitch }, o con `mira` (una sonda, un punto, una función) en vez de los ángulos, para que lo que toca hacer quede delante. */
    coloca(p) { p = lugar(p); let { yaw = M.capitan.yaw, pitch = 0 } = p; if (p.mira) { const q = lugar(p.mira), a = q.cara || pos(q), x = a.x - p.x, z = a.z - p.z; yaw = Math.atan2(-x, -z); pitch = Math.atan2(a.y - (p.y ?? 0) - 1.65, Math.hypot(x, z)) * 0.8; } M.capitan.coloca(p.x, p.y ?? 0, p.z, yaw, pitch); M.capitan.enSuelo = true; if (cosas.gato && cosas.gato.modo === 'sigue') { const y = yaw, g = { x: p.x + Math.sin(y + 0.5) * 0.9, y: p.y ?? 0, z: p.z + Math.cos(y + 0.5) * 0.9 }, s = S.sueloEn(g.x, g.y + 0.6, g.z, 1.6); if (s?.d !== undefined) g.y = g.y + 0.6 - s.d; else Object.assign(g, { x: p.x, z: p.z }); cosas.gato.en(g).sigue(true); } },
    /** Cuenta un trozo con la sonda, el título y el color de otro capítulo: así cuenta el cuarto de escucha las pistas y las vueltas. */
    async con(otro, f) { const antes = cap; cap = otro; try { return await vivo(f(C)); } finally { cap = antes; } },
    /** Algo que va por su cuenta mientras el capítulo sigue. */
    aparte(f) { Promise.resolve().then(() => f(C)).catch(e => console.error(`[${cap.id}]`, e)); },

    // ——— capítulos con más de un sitio (`cap.sitios`) ———
    /** En cuál se está ahora. Se guarda: quien vuelve otro día aparece en el último. */
    get donde() { return donde; },
    /** Pasa a otro sitio del mismo capítulo: funde a `velo`, lo monta y lo enseña, con el capitán en `en` o en su entrada. Lo que siguiera esperando en el de antes se queda sin despertar. Después, `C.puntos`, `C.piezas`, `C.sonda` y lo demás ya son los del nuevo. */
    async cambia(id, { velo = '#07050f', en = null, seg = 0.9 } = {}) { if (!vive) return nunca(); era++; limpia(); yo.donde = donde = id; partida.guarda(); const r = await firme(alCambiar(id, { velo, seg })); if (!r) return nunca(); sitio = r.sitio; cosas = r.cosas; S = sitio.S; alMostrar = r.alMostrar; mostrado = saltado = false; M.guion = paso; await C.muestra(en); },
    /** Va trayendo otro de sus sitios mientras se juega en este, para que el cambio sea corto. */
    adelanta(id) { alCambiar(id, { solo: true }); },

    // ——— esperar ———
    vivo, espera: seg => vivo(M.espera(seg)), anima: (seg, f, curva) => vivo(S.anima(seg, k => vive && f(k), curva)), hasta, todo: l => vivo(Promise.all(l)), loQueSea: l => vivo(Promise.race(l)),
    /** Un aviso del sitio (`S.emitir`): devuelve sus datos. */
    evento: (n, f = null) => vivo(new Promise(ok => { const q = M.on('sitio', d => { if (d.evento === n && (!f || f(d))) { q(); ok(d); } }); suelta.push(q); })),
    /** Que el capitán use algo, una vez: { en, texto, radio, mantener, tol, cuando, id }. */
    toque: q => vivo(new Promise(ok => { const o = encima(q), en = typeof o.en === 'string' ? lugar(o.en) : o.en, u = S.usar({ id: 'toque', ...o, en: en?.raiz || en, hacer() { S.quitar(u); ok(u); } }); suelta.push(() => S.quitar(u)); })),
    /** Algo que se puede usar siempre que se quiera: `hacer(C, vez)`, y mientras dura no se repite. Devuelve el mando: `.activo = false` lo apaga. */
    usa(q) { let vez = 0, va = false; const o = encima(q), en = typeof o.en === 'string' ? lugar(o.en) : o.en, u = S.usar({ ...o, en: en?.raiz || en, cuando: () => vive && !va && (!o.cuando || o.cuando()), async hacer() { va = true; try { await vivo(o.hacer(C, vez++)); } finally { va = false; } } }); suelta.push(() => S.quitar(u)); return u; },
    cerca: (p, radio = 2.5, alto = 2.4) => { const a = V(); return hasta(() => { pos(p, a); const c = S.capitan.pos; return Math.hypot(a.x - c.x, a.z - c.z) < radio && Math.abs(a.y - c.y) < alto; }); }, lejos: (p, radio = 6) => { const a = V(); return hasta(() => pos(p, a).distanceTo(S.capitan.pos) > radio); },
    zona: id => hasta(() => M.zona?.id === id),
    /** Que mire hacia un punto, sin nada por medio, `seg` segundos seguidos. */
    mirada(p, { ang = 0.16, seg = 0.8, lejos = 60, atraves = false } = {}) { const a = V(); let t = 0; return hasta(dt => { const c = M.camara.position; pos(p, a).sub(c); const d = a.length(); a.divideScalar(d || 1); t = d < lejos && a.dot(S.capitan.mira) > Math.cos(ang + 0.2 / (d + 0.5)) && (atraves || sitio.choques.libre(c.x, c.y, c.z, a.x, a.y, a.z, d - 0.4)) && !ocupado() ? t + dt : 0; return t >= seg; }); },
    /** Que se quede quieto `seg` segundos. `va(k)` recibe cuánto lleva, de 0 a 1, y 0 si se mueve. */
    quieto(seg, { va = null, tambienMirar = false } = {}) { let t = 0, y = 0, q = 0; return hasta(dt => { const v = S.capitan.vel, g = Math.abs(M.capitan.yaw - y) + Math.abs(M.capitan.pitch - q); y = M.capitan.yaw; q = M.capitan.pitch; t = Math.hypot(v.x, v.z) < 0.12 && (!tambienMirar || g < 0.01) ? t + dt : 0; va?.(lim(t / seg)); return t >= seg; }); },
    mira: (p, seg = 0.9) => vivo(M.mirarPunto(pos(p), seg)), velo: (a, seg = 0.6) => vivo(M.velo(a, seg)),

    // ——— cosas en la mano ———
    /** Un papel que se lee: { titulo, texto, firma, boton, dibujo }. */
    lee: o => vivo(M.leer(o)),
    /** Que el capitán coja y guarde un `S.objeto` que ya está puesto. */
    coge: o => { o.grupo.visible = true; return vivo(new Promise(ok => { const q = M.on('sitio', d => { if (d.evento === 'llevar' && d.id === o.id) { q(); ok(o); } }); suelta.push(q); })); },
    /** El papel de esta sonda: se enseña y se guarda con los demás. */
    async pliegue(o = {}) { const { papelDe, FRASES } = await vivo(import('./pliegues.js')); S.sonido.golpe({ tipo: 'tela', fuerza: 0.5 }); ata(true); await C.lee({ dibujo: papelDe(cap.id, { ancho: 520 }), texto: `«${FRASES[cap.id]}»`, boton: 'Guardarlo', ...o }); if (vive) ata(false); partida.pliegue(cap.id); },
    recuerdo() { partida.recuerdo(cap.id); },

    // ——— el ambiente ———
    musica: o => S.sonido.musica(o),
    /** Deja de existir: se va el sitio. */
    muere() { if (!vive) return; vive = false; deLinterna?.(); limpia(); if (M.guion === paso) M.guion = null; hud.rumbo('', null); },
  };
  const ojos = V(), junto = V();
  function paso(dt, t) {
    if (frente?.mirar && vive) { if (miraAhora?.a === frente) pos(miraAhora.en, ojos); else ojos.copy(M.camara.position); frente.mirar(ojos.x, ojos.y, ojos.z); }
    if (plan?.length && !ocupado()) { tPaso += dt; while (plan?.length && tPaso >= plan[0][0]) { const [, a, b, o] = plan.shift(); if (typeof a === 'function') C.aparte(a); else C.decir(a, b, { espera: false, ...o }); } }
    if (caminos?.length) for (const x of [...caminos]) { let si = !x.cuando || x.cuando(); if (si && x.cerca) { const c = S.capitan.pos; pos(x.cerca, junto); si = Math.hypot(junto.x - c.x, junto.z - c.z) < x.radio && Math.abs(junto.y - c.y) < x.alto; } x.t = si ? x.t + dt : 0; if (si && x.t >= x.tras) { caminos?.splice(caminos.indexOf(x), 1); C.aparte(typeof x.di === 'function' ? x.di : () => C.radio(x.di, { siempre: false })); } }
    for (const f of [...vigias]) f(dt, t); C.alPaso?.(dt, t);
  }
  M.guion = paso; void OJO; return C;
}
/** Envuelve un sitio para que el capítulo ponga lo suyo (sondas, gato, cosas que se cogen) antes de que el motor lo dibuje. */
export function conCapitulo(modulo, cap, guarda, preparar = cap.preparar) {
  return { ficha: modulo.ficha, async construir(S) {
    const r = await modulo.construir(S) || {}, sitio = { S, puntos: r.puntos || {}, piezas: r.piezas || {} }, antes = {};
    // en `preparar` solo cabe lo que se mueve: una pieza más cambiaría los vértices y la luz horneada dejaría de casar
    for (const k of ['pieza', 'cristal', 'luz', 'sol', 'ambiente', 'rotulo', 'pantalla', 'libelula']) { antes[k] = S[k]; S[k] = () => { throw new Error(`«${cap.id}»: en preparar no se puede usar S.${k}; ponlo en el sitio y vuelve a hornear`); }; }
    try { guarda(await preparar?.call(cap, S, sitio) || {}); } finally { Object.assign(S, antes); } return r;
  } };
}
