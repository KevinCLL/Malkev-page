//# allFunctionsCalledOnLoad
// cuerpos.js · Del metadato del sistema a la lista de cuerpos físicos y sus órbitas (JS puro)
//
// Entiende el spec de sistemas-estelares (systemSpec) y metadatos propios más sencillos:
//   { nombre, estrellas: [{ id, nombre, masaSol, radioSol, luminosidadSol, temperaturaK, color, clase }],
//     jerarquia?, planetas: [{ id, nombre, masaTierra, radioKm, tipo, orbita: { alrededorDe, aUA, e,
//     inclinacion, nodo, argPeri, fase, periodoDias? }, lunas?: [{ nombre, radioKm, aKm, ... }] }], cometas? }

import { CONST, TAU, clamp, desdeConvencionEscena, makeRng, modTau } from './kepler.js';

const { G, UA_KM, C_UA_DIA, MASA_TIERRA, RADIO_SOL_UA } = CONST;
const G_POR_MSOL = 1.98847e33;

export const COLOR_TIPO = {
  gaseoso: 0xd9b38c, jupiter_caliente: 0xff9a6a, gigante_helado: 0x7fd6ff, mini_neptuno: 0x8fc8ff,
  oceanico: 0x4aa3ff, vergel: 0x6affc8, pantanoso: 0x7fbf8a, archipielago: 0x5fd0d0, desertico: 0xe0b070,
  helado: 0xcfe8ff, tundra: 0xb8d8e0, volcanico: 0xff7a4a, rocoso: 0xb8a89a, lava: 0xff6a3a, cristalino: 0xd8c8ff,
  toxico: 0xc8e070, ferroso: 0xc08060, carbono: 0x8a8090,
};
const DENSIDAD_LUNA = { rocoso: 3.3, helado: 1.9, volcanico: 3.5, desertico: 3.0, tundra: 2.6, oceanico: 2.2 };
const J2_TIPO = { gaseoso: 0.0147, jupiter_caliente: 0.01, gigante_helado: 0.0035, mini_neptuno: 0.003 };

export const esGaseosoTipo = (t) => t === 'gaseoso' || t === 'jupiter_caliente' || t === 'gigante_helado' || t === 'mini_neptuno';
/** Densidad media (g/cm³). */
export const densidadDe = (masa, radioKm) => (masa * G_POR_MSOL) / ((4 / 3) * Math.PI * (radioKm * 1e5) ** 3);

/** Órbita en el marco F a partir de la convención de sistemas-estelares. El periodo manda sobre a. */
function orbitaDe(o, mu, aDefecto) {
  const ori = desdeConvencionEscena(o), e = clamp(o.e ?? 0, 0, 0.995);
  const P = o.periodoDias > 0 ? o.periodoDias : TAU * Math.sqrt((o.aUA ?? aDefecto) ** 3 / mu);
  const n = TAU / P;
  return { a: Math.cbrt(mu / (n * n)), e, i: ori.i, O: ori.O, w: ori.w, M0: o.fase ?? 0, epoca: 0, n, mu, dO: 0, dw: 0, local: false, troyano: null, efem: null };
}

/**
 * Coloca las lunas donde puedan durar: fuera del límite de Roche, bien dentro de la esfera de Hill
 * (0,36 radios si hay una sola, 0,34 si hay varias; calibrado con 640 planetas y 5000 vueltas) y con hueco entre vecinas para su atracción
 * mutua, su excentricidad y el vaivén que les mete la estrella. Las que no caben se quedan fuera,
 * marcadas como `inestable`: se irán o chocarán, y no pesan sobre las demás.
 */
export function estabilizarLunas(lista, { Rp, masaP, rhoP, hillKm }) {
  lista.sort((x, y) => x.aKm - y.aKm);
  for (const l of lista) { l.roche = 2.44 * Rp * Math.cbrt(rhoP / l.rho); l.suelo = Math.max(1.25 * l.roche + l.radioKm, 1.6 * Rp); l.inestable = false; }
  const vaiven = (a) => 0.5 * (a / hillKm) ** 3; // la «variación», con margen
  const siguiente = (l, m, K) => {
    // Menor semieje de m con el que su periastro queda a K radios de Hill mutuos del apoastro de l
    const h = 0.5 * K * Math.cbrt((l.masa + m.masa) / (3 * masaP));
    let q = 1.15;
    for (let k = 0; k < 6; k++) q = Math.max(1.15, (1 + l.e + vaiven(l.a) + h) / Math.max(1 - m.e - vaiven(q * l.a) - h, 0.05));
    return Math.max(q * l.a, m.suelo);
  };
  /** Las coloca de dentro afuera, cada una donde pide (o lo más cerca que puede); dice hasta dónde llega. */
  const colocar = (n, K, pedir, aire = 1) => {
    for (let k = 0; k < n; k++) lista[k].a = Math.max(pedir ? lista[k].aKm : 0, k ? siguiente(lista[k - 1], lista[k], K) * aire : lista[0].suelo * Math.sqrt(aire));
    return lista[n - 1].a;
  };
  for (let n = lista.length; n > 0; n--) {
    const hi = (n > 1 ? 0.34 : 0.36) * hillKm;
    for (const K of [10, 8, 6.5, 5.5]) {
      if (colocar(n, K, true) <= hi) return condenar(n);
      if (colocar(n, K, false) > hi) continue;
      let x = 1, y = 3; // no caben donde piden: se reparten lo más holgadas posible
      for (let k = 0; k < 30; k++) { const m = (x + y) / 2; if (colocar(n, K, false, m) <= hi) x = m; else y = m; }
      colocar(n, K, false, x);
      return condenar(n);
    }
  }
  return condenar(0);

  function condenar(n) {
    const desde = Math.max(0.4 * hillKm, n ? 1.2 * lista[n - 1].a : 0, 1.1 * Rp), hasta = Math.max(0.65 * hillKm, 1.2 * desde);
    for (let k = n; k < lista.length; k++) { const l = lista[k]; l.inestable = true; l.a = desde + ((hasta - desde) * (k - n)) / Math.max(1, lista.length - n); l.masa = 0; }
    return lista;
  }
}

/** Lee el spec y devuelve { cuerpos, porId, raiz, padre[], comp[], orb[] } (arrays por índice). */
export function construirCuerpos(spec, opts) {
  const cuerpos = [], porId = new Map(), padre = [], comp = [], orb = [];
  const semilla = spec.seed ?? spec.nombre ?? 'sistema';
  const nuevo = (c, idPadre = null, orbita = null) => {
    const indice = cuerpos.length;
    const cuerpo = {
      id: c.id, nombre: c.nombre ?? c.id, tipo: c.tipo, subtipo: c.subtipo ?? null, padre: idPadre, hijos: [], indice,
      masa: c.masa ?? 0, mu: G * (c.masa ?? 0), radio: c.radio ?? 0, radioKm: (c.radio ?? 0) * UA_KM,
      color: c.color ?? 0xb59bff, luminosidad: c.luminosidad ?? 0, temperaturaK: c.temperaturaK ?? null,
      periodoRotacion: c.periodoRotacion ?? null, rotacion: c.rotacion ?? null, acoplado: !!c.acoplado, soi: Infinity, hill: Infinity,
      J2: c.J2 ?? 0, virtual: !!c.virtual, destruido: false, datos: c.datos ?? null,
    };
    cuerpos.push(cuerpo); porId.set(cuerpo.id, cuerpo);
    padre.push(-1); comp.push(null); orb.push(orbita);
    return cuerpo;
  };

  /* ---- Estrellas y jerarquía de pares ---- */
  const estrellas = spec.estrellas || [];
  if (!estrellas.length) throw new Error('orbitas: el sistema no tiene estrellas');
  for (const s of estrellas) {
    const masa = s.masaSol ?? 1;
    const radio = s.clase === 'agujero-negro' ? (2 * G * masa) / (C_UA_DIA * C_UA_DIA) : (s.radioSol ?? 1) * RADIO_SOL_UA;
    nuevo({
      id: s.id, nombre: s.nombre, tipo: 'estrella', subtipo: s.clase ?? null, masa, radio, color: s.color ?? 0xfff1d0,
      luminosidad: s.luminosidadSol ?? 1, temperaturaK: s.temperaturaK ?? 5800, periodoRotacion: s.rotacionPeriodo ?? null, rotacion: s.rotacion, datos: s,
    });
  }
  const recorrer = (n) => {
    if (n.tipo === 'estrella') return porId.get(n.id);
    const c = nuevo({ id: n.id, nombre: `Baricentro ${n.id}`, tipo: 'baricentro', virtual: true, datos: n });
    const a = recorrer(n.a), b = recorrer(n.b);
    a.padre = b.padre = c.id;
    comp[c.indice] = [a.indice, b.indice];
    return c;
  };
  const raiz = recorrer(spec.jerarquia || { tipo: 'estrella', id: estrellas[0].id });
  const masaDe = (c) => (comp[c.indice] ? comp[c.indice].reduce((s, k) => s + masaDe(cuerpos[k]), 0) : c.masa);
  for (const c of cuerpos.slice()) if (c.virtual) orb[c.indice] = orbitaDe(c.datos.orbita || {}, G * masaDe(c), 0.05);

  /* ---- Planetas ---- */
  for (const p of spec.planetas || []) {
    const o = p.orbita || {}, nucleo = porId.get(o.alrededorDe) || raiz;
    const tipo = p.tipo || p.meta?.tipo || 'rocoso';
    const masa = (p.masaTierra ?? p.meta?.masaTierras ?? 1) * MASA_TIERRA, radioKm = p.radioKm ?? p.meta?.radioKm ?? 6371;
    const dia = p.meta?.duracionDia;
    const orbita = orbitaDe(o, G * (masaDe(nucleo) + masa), 1);
    const c = nuevo({
      id: p.id, nombre: p.nombre ?? p.meta?.nombre, tipo: 'planeta', subtipo: tipo, masa, radio: radioKm / UA_KM,
      color: p.color ?? COLOR_TIPO[tipo], acoplado: !!(p.acopladoMarea ?? p.meta?.acopladoMarea),
      periodoRotacion: p.rotacion?.periodoDias ?? (dia ? dia / 24 : null), rotacion: p.rotacion, J2: p.J2 ?? J2_TIPO[tipo] ?? 0.001, datos: p,
    }, nucleo.id, orbita);
    if (c.acoplado) c.periodoRotacion = TAU / orbita.n;
  }

  /* ---- Cometas ---- */
  if (opts.cometas !== false) for (const k of spec.cometas || []) {
    const nucleo = porId.get(k.alrededorDe) || raiz;
    nuevo({ id: k.id, nombre: k.nombre, tipo: 'cometa', radio: (k.radioKm ?? 5) / UA_KM, color: 0xcfe8ff, datos: k }, nucleo.id, orbitaDe(k.orbita || {}, G * masaDe(nucleo), 5));
  }

  /* ---- Lunas ---- */
  if (opts.lunas !== false) for (const p of cuerpos.filter((c) => c.tipo === 'planeta')) crearLunas(p);

  function crearLunas(p) {
    const d = p.datos || {}, Rp = p.radioKm, op = orb[p.indice];
    const rng = makeRng(`${semilla}|${p.id}|lunas`);
    const propias = Array.isArray(d.lunas) ? d.lunas : null; // metadato con lunas ya físicas
    const lista = propias
      ? propias.map((l, k) => ({ ...l, nombre: l.nombre ?? `${p.nombre} ${k + 1}`, tipo: l.tipo ?? 'rocoso', radioKm: l.radioKm ?? 500 }))
      : (d.meta?.lunas || []).map((l) => {
        const x = l.distanciaRadios ?? 3; // la escena comprime las distancias: se deshace
        return { nombre: l.nombre, tipo: l.tipo ?? 'rocoso', radioKm: l.radioKm ?? Math.round(Rp * 0.1), aKm: (1.25 * (x * x - 1) + 1) * Rp };
      });
    if (!lista.length) return;
    for (const l of lista) {
      l.rho = l.densidad ?? DENSIDAD_LUNA[l.tipo] ?? 2.5;
      l.masa = l.masaTierra != null ? l.masaTierra * MASA_TIERRA : ((4 / 3) * Math.PI * (l.radioKm * 1e5) ** 3 * l.rho) / G_POR_MSOL;
      l.masaTierra ??= l.masa / MASA_TIERRA;
      l.e ??= rng.chance(0.2) ? rng.range(0.01, 0.045) : rng.range(0, 0.01);
    }
    const rhoP = densidadDe(p.masa, Rp);
    if (propias) for (const l of lista) { l.roche = 2.44 * Rp * Math.cbrt(rhoP / l.rho); l.a = l.aKm ?? 10 * Rp; l.inestable = l.a < l.roche; }
    else estabilizarLunas(lista, { Rp, masaP: p.masa, rhoP, hillKm: op.a * (1 - op.e) * Math.cbrt(p.masa / (3 * masaDe(porId.get(p.padre)))) * UA_KM });
    lista.forEach((l, k) => {
      const mu = G * (p.masa + l.masa);
      const o = orbitaDe({
        aUA: l.a / UA_KM, periodoDias: l.periodoDias, e: l.e,
        inclinacion: l.inclinacion ?? (rng.chance(0.12) ? rng.range(0.1, 0.4) : rng.range(0, 0.06)) * (rng.chance(0.5) ? 1 : -1),
        nodo: l.nodo ?? rng.range(0, TAU), argPeri: l.argPeri ?? rng.range(0, TAU), fase: l.fase ?? rng.range(0, TAU),
      }, mu, 0.002);
      o.local = l.marco !== 'sistema'; // elementos respecto al plano orbital del planeta
      o.efem = l.efemeride ?? null;    // efeméride propia (la Luna de verdad)
      nuevo({
        id: `${p.id}-${k + 1}`, nombre: l.nombre, tipo: 'luna', subtipo: l.tipo, masa: l.masa, radio: l.radioKm / UA_KM, color: l.color ?? COLOR_TIPO[l.tipo] ?? 0xcfd6e6,
        acoplado: l.acoplado ?? true, periodoRotacion: TAU / o.n, rotacion: l.rotacion, J2: 0,
        datos: { ...l, aKm: l.a, rocheKm: l.roche, densidad: densidadDe(l.masaTierra * MASA_TIERRA, l.radioKm) },
      }, p.id, o);
    });
  }

  /* ---- Troyanos en L4 y L5 del gigante de cada núcleo ---- */
  if (opts.troyanos !== false) {
    const porNucleo = new Map();
    for (const c of cuerpos) if (c.tipo === 'planeta') { const g = porNucleo.get(c.padre); if (!g || c.masa > g.masa) porNucleo.set(c.padre, c); }
    for (const [idNucleo, p] of porNucleo) {
      const o = orb[p.indice], M = masaDe(porId.get(idNucleo));
      const banda = o.a * (o.e + 4 * Math.cbrt(p.masa / (3 * M))), vecino = (c) => c !== p && c.tipo === 'planeta' && c.padre === idNucleo && Math.abs(orb[c.indice].a - o.a) < banda + orb[c.indice].a * orb[c.indice].e;
      if (p.masa < 10 * MASA_TIERRA || p.masa / M > 0.03 || o.e > 0.2 || cuerpos.some(vecino)) continue;
      const rng = makeRng(`${semilla}|${p.id}|troyanos`), n = opts.nTroyanos ?? 10;
      for (const lado of [1, -1]) for (let k = 0; k < n; k++) {
        // El triángulo equilátero exacto es la elipse del planeta girada ±60°
        const nodo = modTau(o.O + rng.range(-0.02, 0.02));
        nuevo({ id: `${p.id}-L${lado > 0 ? 4 : 5}-${k}`, nombre: `Troyano ${lado > 0 ? 'L4' : 'L5'}·${k + 1} de ${p.nombre}`, tipo: 'troyano', radio: 20 / UA_KM, color: 0xc9b8ff, datos: { planeta: p.id, punto: lado > 0 ? 'L4' : 'L5' } }, idNucleo, {
          a: o.a, e: clamp(o.e + rng.range(-0.01, 0.03), 0, 0.5), i: Math.abs(o.i + rng.range(-0.05, 0.05)), O: nodo, w: modTau(o.O + o.w - nodo + (lado * Math.PI) / 3 + rng.range(-0.1, 0.1)),
          M0: 0, epoca: 0, n: o.n, mu: G * M, dO: 0, dw: 0, local: false, efem: null,
          troyano: { planeta: p.indice, lado, amp: rng.range(0.03, 0.35), fase: rng.range(0, TAU), w: o.n * Math.sqrt((27 / 4) * (p.masa / (M + p.masa))) },
        });
      }
    }
  }

  for (const c of cuerpos) {
    if (c.padre == null) continue;
    padre[c.indice] = porId.get(c.padre).indice;
    porId.get(c.padre).hijos.push(c.id);
  }
  return { cuerpos, porId, raiz, padre, comp, orb };
}
