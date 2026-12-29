// lapiz.js · El lápiz del reverso: cada dibujo espera a que alguien se acerque, se hace solo y raspa mientras se hace. Lo que ya está hecho se queda hecho.
import { GRUESO, panelDe } from './hoja.js';

const CERCA = 12, PARED = 84, azar = (a, b) => a + Math.random() * (b - a);

export function crearLapiz({ S, J, D, estado }) {
  const T = D.trazos, hechos = new Set(estado.trazos || []), amano = new Set(D.amano), mios = T.dibujos.filter(d => d.lado > 0 && !amano.has(d)), antes = new Map(), pared = new Set(D.pasos), L = { vivos: [], hechos, get quedan() { return mios.filter(d => d.k < 1).length; } }; let guarda = 0, coro = 0, tCoro = 0;
  // a cada retrato le sigue su nombre; en la pared, un paso detrás de otro
  for (let i = 0; i + 1 < D.foto.length; i += 2) antes.set(D.foto[i + 1], D.foto[i]); for (let i = 1; i < D.pasos.length; i++) antes.set(D.pasos[i], D.pasos[i - 1]); antes.set(D.notas.flecha, D.notas.dorso);
  for (const d of [...mios, ...D.amano]) if (hechos.has(d.id)) T.avanza(d, 1);
  const lejos = (d, x, s) => Math.hypot(Math.max(d.c[0] - x, 0, x - d.c[2]), Math.max(d.c[1] - s, 0, s - d.c[3])), toca = (d, a) => { if (d === D.notas.demas) return false; const p = antes.get(d); if (p && p.k < 1) return false; return pared.has(d) ? a.s > PARED : lejos(d, a.x, a.s) < CERCA; };
  L.empieza = (d, espera = 0, prisa = 1) => { if (d.va || d.k >= 1) { if (d.va) d.prisa = Math.max(d.prisa, prisa); return; } d.va = true; d.espera = espera; d.prisa = prisa; d.tac = 0; L.vivos.push(d); };
  /** Todo lo que falte, de una vez, en unos `seg` segundos: primero lo que está más cerca de donde se mira y al final `ultimo`. Promesa. */
  L.acaba = (seg = 6, ultimo = D.notas.demas) => new Promise(ok => {
    const l = mios.filter(d => d.k < 1 && d !== ultimo).sort((a, b) => b.cs - a.cs), n = l.length || 1; l.forEach((d, i) => { const e = d.va ? 0 : i / n * seg * 0.55, q = d.largo * (1 - d.k) / Math.max(0.6, seg * 0.42); L.empieza(d, e, q / d.rapidez); if (d.prisa < q / d.rapidez) d.prisa = q / d.rapidez; }); L.alFinal = { ultimo, ok }; if (l.length) coro = 1;
  });
  /** Hecho, de golpe y sin ruido. */
  L.hecho = (f = () => true) => { for (const d of mios) if (f(d)) { d.va = false; T.avanza(d, 1); hechos.add(d.id); } L.vivos = L.vivos.filter(d => d.k < 1); };
  /** Un dibujo que no se hace solo: lo lleva quien sujeta el lápiz. Suena mientras avanza. */
  L.lleva = (d, k, dt) => { if (k > d.k) { d.tac ??= 0; raspa(d, dt); } T.avanza(d, Math.min(1, Math.max(d.k, k))); if (d.k >= 1 && !hechos.has(d.id)) { hechos.add(d.id); guarda = 0.8; } };
  L.pon = d => { T.avanza(d, 1); hechos.add(d.id); };
  /** Raspa donde va la punta. */
  function raspa(d, dt) { d.tac -= dt; if (d.tac > 0) return; d.tac = azar(0.06, 0.12); const p = T.punta(d); if (!p) return; const k = Math.min(1, d.ancho / 0.3), en = J.punto(panelDe(p[0], p[1]), p[0], p[1], GRUESO); S.sonido.ruido({ hz: azar(1500, 2300) + 900 * Math.sin(p[2] || 0) + (1 - k) * 900, q: 0.8, dura: azar(0.06, 0.13), ataque: 0.015, fuerza: 0.055 + 0.05 * k, eco: 0.25, en, alcance: amano.has(d) ? 260 : 22 }); }
  L.paso = dt => {
    const a = J.aqui; if (a && J.cara > 0 && !J.ocupado && !J.cierre) for (const d of mios) if (!d.va && d.k < 1 && toca(d, a)) L.empieza(d, pared.has(d) ? 0.3 : 0.1);
    let voces = 0, algo = false; for (const d of L.vivos) { if ((d.espera -= dt) > 0) continue; T.avanza(d, Math.min(1, d.k + d.rapidez * d.prisa * dt / d.largo)); if (voces < 2 && a && (amano.has(d) || lejos(d, a.x, a.s) < 22)) { voces++; raspa(d, dt); } if (d.k >= 1) { d.va = false; hechos.add(d.id); algo = true; } }
    if (algo) { L.vivos = L.vivos.filter(d => d.va); guarda = 0.8; } if (guarda > 0 && (guarda -= dt) <= 0) { estado.trazos = [...hechos]; S.guardar(); }
    // cuando se acaba todo a la vez, desde arriba se oye un rumor de lápices
    if (coro > 0) { if (!L.vivos.length) coro = Math.max(0, coro - dt * 2); if ((tCoro -= dt) < 0) { tCoro = azar(0.03, 0.08); S.sonido.ruido({ hz: azar(1100, 3400), q: 0.9, dura: azar(0.08, 0.2), ataque: 0.03, fuerza: 0.022 * coro, eco: 0.6 }); } }
    const F = L.alFinal; if (F && !L.vivos.length) { if (F.ultimo && F.ultimo.k < 1) { L.empieza(F.ultimo, 0.35, 1); F.ultimo = null; } else { L.alFinal = null; F.ok(); } }
  };
  return L;
}
