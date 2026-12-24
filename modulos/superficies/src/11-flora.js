
/* ---------------------------------------------------------------------
   Flora, rocas y construcciones: catálogo de especies del planeta y
   reparto por casillas. Cada casilla se calcula una vez a partir de la
   semilla (siempre igual), y las instancias visibles se vuelcan a unas
   pocas mallas instanciadas con tres niveles de detalle.
   --------------------------------------------------------------------- */
const EPITETOS = { planta: ['luminosa', 'gigantea', 'pendula', 'aurea', 'noctis', 'velutina', 'errans', 'minor', 'spinosa', 'caerulea', 'umbrarum', 'solitaria', 'cantans', 'mirabilis', 'malkeviae', 'tenebrarum', 'fulgens', 'serpentina', 'vagabunda', 'astralis'] };

function coloresEspecies(P, rng) {
  const F = P.florCol, h = colorHSL(F.luz).h, em = P.pal.emisivo;
  const hc = P.arq === 'cristal' || P.estilo === 'diamante' ? colorHSL(P.pal.tierra[2]).h : rng.pick([h, h + 0.1, 0.52, 0.78, 0.9, 0.45]);
  const bl = P.estilo === 'diamante';
  return {
    tronco: F.tronco, hoja: F.hoja, flor: F.flor, luz: F.luz, luz2: F.luz2,
    cristal: bl ? [hsl(0.56, 0.35, 0.62), hsl(0.58, 0.5, 0.95)] : [hsl(hc, 0.75, 0.30), hsl(hc + rng.range(-0.08, 0.08), 0.85, 0.66)],
    coral: [hsl(rng.pick([0.96, 0.03, 0.86, 0.08, 0.5]), 0.75, 0.46), hsl(rng.pick([0.05, 0.12, 0.92, 0.55, 0.78]), 0.85, 0.66)],
    sombrero: [hsl(colorHSL(F.flor[0]).h, 0.72, 0.40), hsl(colorHSL(F.flor[0]).h + rng.range(-0.08, 0.08), 0.78, 0.56)], sombrero2: [hsl(colorHSL(F.luz2).h, 0.62, 0.34), hsl(colorHSL(F.luz2).h + 0.06, 0.7, 0.55)],
    talo: hsl(rng.range(0.06, 0.16), rng.range(0.1, 0.35), rng.range(0.62, 0.82)), lamina: F.luz, mota: hsl(rng(), 0.3, 0.92),
    muro: P.estilo === 'ciudad' ? hsl(rng.pick([0.62, 0.68, 0.58, 0.08, 0.75]), rng.range(0.08, 0.3), rng.range(0.16, 0.42)) : P.estilo === 'maquina' ? mixColor(P.pal.tierra[2], hsl(0.09, 0.5, 0.45), 0.5) : mixColor(P.pal.tierra[2], new THREE.Color(0.55, 0.55, 0.6), 0.55),
    em,
  };
}

const G_COPA = (r) => ({ tronco: r.range(0.34, 0.5), ramas: r.int(3, 5), abre: r.range(0.6, 1.1), torsion: r.range(0.1, 0.9), copa: r.range(0.17, 0.25), achate: r.range(0.55, 1.05), hojas: r.int(420, 620), hojaTam: r.range(0.055, 0.085), hojaAncho: r.range(0.26, 0.5) });
/** Palabra del planeta → fichas de especies. dens = ejemplares por hectárea en su sitio ideal. */
const CATALOGO = {
  arboles(r, C, P) {
    const formas = r.weighted([['a', 1], ['b', 1]]) === 'a' ? ['copa', 'parasol', 'drago', 'lloron', 'burbuja', 'abanico', 'candelabro'] : ['parasol', 'copa', 'lloron', 'abanico', 'drago', 'burbuja'];
    const f1 = P.arq === 'desierto' ? r.pick(['candelabro', 'drago', 'parasol']) : r.weighted(formas.map((f) => [f, { copa: 2.2, parasol: 1.6, drago: 1.1, lloron: 1.4, burbuja: 1.0, abanico: 0.9, candelabro: 0.6 }[f]]));
    let f2 = r.pick(formas); if (f2 === f1) f2 = formas[(formas.indexOf(f1) + 2) % formas.length];
    const mega = /coloso|colosal|gigant|mega/.test(sinNorm((P.biomas || []).join(' ') + P.variante)) || P.tipoCrudo === 'megaflora';
    const base = (f, k) => { const g = { ...G_COPA(r), alto: r.range(7, 12.5) * (f === 'parasol' ? 1.25 : f === 'candelabro' ? 0.7 : f === 'drago' ? 0.85 : 1) / Math.pow(P.gravedad, 0.22), brillo: P.biolum * 0.9 }; return { nombre: 'Árbol ' + { copa: 'de copa', parasol: 'parasol', drago: 'dragón', lloron: 'llorón', burbuja: 'burbuja', abanico: 'abanico', candelabro: 'candelabro' }[f], clase: 'Árbol', hacer: (M, q, d) => FORMAS_ARBOL[f](M, q, C, d, g), var: 3, capa: 'g', dens: k ? 34 : 74, hum: k ? [0.42, 0.62] : [0.46, 0.60], pref: k ? 0.25 : 0.65, pend: 0.62, alt: [1.4, 1e4], esc: [0.65, 1.35], talla: g.alto, col: [{ t: 'cil', r: g.alto * 0.04 + 0.1, h: g.alto * 0.7 }], flex: g.alto * 0.075, luz: f === 'lloron' ? 0.7 : f === 'burbuja' ? 0.6 : 0 }; };
    const out = [base(f1, 0), base(f2, 1)];
    if (mega) { const g = { ...G_COPA(r), alto: r.range(95, 150), hojas: 1400, hojaTam: 0.026, copa: 0.2, brillo: P.biolum }; const fm = r.pick(['copa', 'parasol', 'lloron', 'drago']); out.push({ nombre: 'Árbol coloso', clase: 'Árbol', hacer: (M, q, d) => FORMAS_ARBOL[fm](M, q, C, d, g), var: 2, capa: 'x', dens: 0.9, hum: [0.35, 0.5], pend: 0.5, alt: [2, 1e4], esc: [0.7, 1.4], talla: g.alto, col: [{ t: 'cil', r: g.alto * 0.045, h: g.alto * 0.6 }], flex: g.alto * 0.012, hundir: 2.5 }); }
    return out;
  },
  bosque(r, C, P) { return CATALOGO.arboles(r, C, P).map((e) => ({ ...e, dens: e.dens * 1.35 })); },
  coniferas(r, C, P) { const mk = (k) => { const g = { alto: r.range(8, 15), capas: r.int(7, 12), copa: r.range(0.17, 0.27), caida: r.range(0.5, 1.6) }; return { nombre: 'Conífera ' + (k ? 'azul' : 'de escarcha'), clase: 'Árbol', hacer: (M, q, d) => conifera(M, q, C, d, g), var: 3, capa: 'g', dens: k ? 45 : 90, hum: [0.38, 0.56], pref: k ? 0.3 : 0.7, pend: 0.7, alt: [1.2, 1e4], esc: [0.5, 1.3], talla: g.alto, col: [{ t: 'cil', r: g.alto * 0.03 + 0.1, h: g.alto * 0.8 }], flex: g.alto * 0.05, nieve: 1 }; }; return [mk(0), mk(1)]; },
  palmeras(r, C, P) { const g = { alto: r.range(6, 11), fronda: r.range(0.32, 0.48), brillo: P.biolum }; return [{ nombre: 'Palmera de otro sol', clase: 'Árbol', hacer: (M, q, d) => palmera(M, q, C, d, g), var: 4, capa: 'g', dens: 46, hum: [0.2, 0.45], pend: 0.45, alt: [0.7, 16], esc: [0.6, 1.25], talla: g.alto, col: [{ t: 'cil', r: 0.28, h: g.alto * 0.5 }], flex: g.alto * 0.07 }]; },
  manglar(r, C, P) { const g = { ...G_COPA(r), alto: r.range(7, 12), brillo: Math.max(0.5, P.biolum) }; return [{ nombre: 'Manglar zancudo', clase: 'Árbol', hacer: (M, q, d) => manglar(M, q, C, d, g), var: 3, capa: 'g', dens: 62, hum: [0.2, 0.48], pend: 0.6, alt: [-1.1, 5], esc: [0.7, 1.35], talla: g.alto, col: [{ t: 'cil', r: g.alto * 0.16, h: g.alto * 0.4 }], flex: g.alto * 0.05, luz: 0.5 }]; },
  setas(r, C, P) {
    const f = ['cupula', 'plano', 'campana', 'copa', 'pico'], F1 = r.pick(f), F2 = r.pick(f.filter((x) => x !== F1)), gig = P.arq === 'hongos' || /gigant|torre|bosque/.test(sinNorm((P.biomas || []).join(' ')));
    const mk = (fo, alto, C2, capa, dens, var_, n) => { const g = { alto, R: alto * r.range(0.32, 0.6) * (fo === 'plano' ? 1.25 : 1), talloR: r.range(0.13, 0.22), forma: fo, altoS: r.range(0.7, 1.15), motas: r.chance(0.6), onda: r.chance(0.35) ? 0.07 : 0.02, brillo: 0.35 + P.biolum }; return { nombre: n, clase: 'Hongo', hacer: (M, q, d) => { seta(M, q, C2, d, g); if (capa !== 'x' && d < 2) for (let k = 0; k < 2; k++) { const a = q() * TAU; seta(M, q, C2, Math.min(2, d + 1), g, Math.cos(a) * g.R * 1.5, Math.sin(a) * g.R * 1.5, 0.35 + q() * 0.25); } }, var: var_, capa, dens, hum: [0.40, 0.56], pref: r(), pend: 0.6, alt: [0.6, 1e4], esc: [0.55, 1.4], talla: alto, col: alto > 1.5 ? [{ t: 'cil', r: g.R * g.talloR * 1.1, h: alto }, { t: 'disco', r: g.R * 0.92, y: alto + g.R * g.altoS * 0.42 * (fo === 'plano' ? 0.55 : 1), h: 0.5 }] : null, flex: alto * 0.03, luz: alto > 2 ? 0.8 : 0.25 }; };
    const C2 = { ...C, sombrero: C.sombrero2, lamina: C.luz2 };
    const out = [mk(F1, r.range(0.22, 0.4), C, 'c', 420, 3, 'Seta ' + F1)];
    if (gig) { out.push(mk(F1, r.range(6, 11), C, 'g', 44, 3, 'Seta gigante'), mk(F2, r.range(2.2, 4), C2, 'm', 90, 3, 'Seta de ' + F2), mk(F2, r.range(38, 60), C2, 'x', 1.4, 2, 'Seta coloso')); } else out.push(mk(F2, r.range(0.9, 1.7), C2, 'm', 60, 3, 'Seta de ' + F2));
    return out;
  },
  hongos(r, C, P) { return [{ ...CATALOGO.setas(makeRng(P.seed, 'hongos2'), { ...C, sombrero: C.sombrero2, lamina: C.luz2 }, P)[1], nombre: 'Hongo farol', dens: 34 }]; },
  cristales(r, C, P) { const mk = (alto, capa, dens, n) => { const g = { alto, n: r.int(6, 10), grosor: r.range(0.07, 0.12), lados: r.pick([4, 5, 6]), brillo: 0.35 + 0.5 * P.biolum }; return { nombre: n, clase: 'Mineral vivo', mat: 'cristal', hacer: (M, q, d) => cristalesPlanta(M, q, C, d, g), var: 3, capa, dens, hum: [0.25, 0.5], pref: 0.7, pend: 0.8, alt: [0.2, 1e4], esc: [0.5, 1.5], talla: alto, alinea: 0.6, col: alto > 1.2 ? [{ t: 'cil', r: alto * 0.2, h: alto * 0.7 }] : null, luz: 0.7 }; }; return [mk(r.range(0.5, 0.9), 'c', 150, 'Brote de cristal'), mk(r.range(1.8, 3.4), 'm', 46, 'Mata de cristal')]; },
  hierba(r, C, P) { const g = { alto: r.range(0.8, 1.4), n: 16 }; return [{ nombre: 'Penacho', clase: 'Planta', hacer: (M, q, d) => junco(M, q, { ...C, tronco: C.flor[2] }, d, { ...g, brillo: P.biolum * 0.6 }), var: 3, capa: 'c', dens: 160, hum: [0.38, 0.55], pref: 0.8, pend: 0.6, alt: [0.6, 1e4], esc: [0.6, 1.3], talla: g.alto, flex: g.alto * 0.2 }]; },
  pradera(r, C, P) { return [...CATALOGO.hierba(r, C, P), ...CATALOGO.flores(r, C, P)]; },
  cactus(r, C, P) { const g = { alto: r.range(2.4, 5), grosor: r.range(0.075, 0.12), brillo: P.biolum }; return [{ nombre: 'Cactus columnar', clase: 'Suculenta', hacer: (M, q, d) => cactus(M, q, C, d, g), var: 4, capa: 'g', dens: 24, hum: [0.0, 0.2], pend: 0.45, alt: [1, 1e4], esc: [0.55, 1.35], talla: g.alto, col: [{ t: 'cil', r: g.alto * 0.12, h: g.alto }], flex: 0.02 }]; },
  coral(r, C, P) { const g = { alto: r.range(1.1, 2.6), abre: r.range(0.5, 1.0), brillo: P.biolum }; return [{ nombre: 'Coral aéreo', clase: 'Colonia', hacer: (M, q, d) => coral(M, q, C, d, g), var: 4, capa: 'm', dens: 78, hum: [0.1, 0.4], pend: 0.7, alt: [-3.5, 9], esc: [0.5, 1.7], talla: g.alto, col: [{ t: 'cil', r: g.alto * 0.25, h: g.alto * 0.6 }], flex: 0.03 }]; },
  helechos(r, C, P) { const g = { alto: r.range(0.7, 1.6), n: r.int(8, 13), ancho: r.range(0.10, 0.18), brillo: P.biolum }; return [{ nombre: 'Helecho rizado', clase: 'Planta', hacer: (M, q, d) => helecho(M, q, C, d, g), var: 3, capa: g.alto > 1.1 ? 'm' : 'c', dens: 190, hum: [0.46, 0.60], pref: 0.35, pend: 0.7, alt: [0.7, 1e4], esc: [0.5, 1.35], talla: g.alto, flex: g.alto * 0.10 }]; },
  juncos(r, C, P) { const g = { alto: r.range(1.3, 2.4), n: 18, brillo: P.biolum }; return [{ nombre: 'Junco farolillo', clase: 'Planta', hacer: (M, q, d) => junco(M, q, C, d, g), var: 3, capa: 'm', dens: 210, hum: [0.15, 0.4], pend: 0.4, alt: [-0.5, 2.6], esc: [0.6, 1.3], talla: g.alto, flex: g.alto * 0.16 }]; },
  tubos(r, C, P) { const g = { alto: r.range(1.4, 3.2), n: r.int(5, 9), grosor: r.range(0.05, 0.085), brillo: 0.4 + P.biolum }; return [{ nombre: 'Órgano de tubos', clase: 'Colonia', hacer: (M, q, d) => tubos(M, q, C, d, g), var: 3, capa: 'm', dens: 52, hum: [0.3, 0.5], pref: 0.5, pend: 0.6, alt: [0, 1e4], esc: [0.6, 1.5], talla: g.alto, col: [{ t: 'cil', r: g.alto * 0.2, h: g.alto }], flex: 0.05, luz: 0.5 }]; },
  globos(r, C, P) { const g = { alto: r.range(1.6, 3.6), R: r.range(0.32, 0.6), brillo: 0.5 + P.biolum }; return [{ nombre: 'Planta globo', clase: 'Planta', hacer: (M, q, d) => globo(M, q, C, d, g), var: 3, capa: 'm', dens: 48, hum: [0.2, 0.42], pref: 0.2, pend: 0.5, alt: [0.4, 1e4], esc: [0.6, 1.4], talla: g.alto, flex: g.alto * 0.12, luz: 0.5 }]; },
  bulbos(r, C, P) { const g = { R: r.range(0.35, 0.8), brillo: 0.4 + P.biolum }; return [{ nombre: 'Bulbo latente', clase: 'Suculenta', hacer: (M, q, d) => bulbo(M, q, C, d, g), var: 3, capa: 'm', dens: 72, hum: [0.25, 0.48], pref: 0.6, pend: 0.6, alt: [0.4, 1e4], esc: [0.5, 1.8], talla: g.R * 2.5, col: [{ t: 'cil', r: g.R * 0.9, h: g.R * 1.7 }], flex: 0.05, luz: 0.4 }]; },
  arbustos(r, C, P) { const g = { alto: r.range(0.8, 1.7), hojas: 260, hojaTam: r.range(0.12, 0.2), hojaAncho: r.range(0.26, 0.5) }; return [{ nombre: 'Arbusto florido', clase: 'Planta', hacer: (M, q, d) => arbusto(M, q, C, d, g), var: 4, capa: 'm', dens: P.arq === 'desierto' ? 26 : 74, hum: P.arq === 'desierto' ? [0.1, 0.35] : [0.4, 0.55], pref: 0.45, pend: 0.65, alt: [0.7, 1e4], esc: [0.5, 1.5], talla: g.alto, flex: g.alto * 0.08 }]; },
  flores(r, C, P) { const mk = (k) => { const g = { alto: r.range(0.28, 0.75), n: r.int(4, 8), petalos: r.int(4, 8), petalo: r.range(0.16, 0.34), petAncho: r.range(0.16, 0.4), abierta: r.range(-0.1, 0.9), cae: r.range(-1.2, 0.2), brillo: P.biolum }; return { nombre: k ? 'Flor del alba' : 'Flor de luz', clase: 'Flor', hacer: (M, q, d) => flor(M, q, k ? { ...C, flor: [C.flor[2], C.flor[1], C.flor[0]] } : C, d, g), var: 3, capa: 'c', dens: 520, hum: [0.36, 0.5], pref: k ? 0.2 : 0.85, pend: 0.55, alt: [0.8, 1e4], esc: [0.6, 1.4], talla: g.alto, flex: g.alto * 0.12, luz: 0.15 }; }; return [mk(0), mk(1)]; },
  liquenes(r, C, P) { const g = { alto: r.range(0.18, 0.4), brillo: 0.3 + P.biolum }; return [{ nombre: 'Liquen', clase: 'Liquen', hacer: (M, q, d) => liquen(M, q, C, d, g), var: 3, capa: 'c', dens: 240, hum: [0.1, 0.5], pend: 1.1, alt: [0.3, 1e4], esc: [0.6, 2.2], talla: g.alto, alinea: 1, flex: 0 }]; },
  zarcillos(r, C, P) { const g = { alto: r.range(1.6, 4), n: r.int(4, 7), vueltas: r.range(1, 2.2), brillo: 0.5 + P.biolum }; return [{ nombre: 'Zarcillo curioso', clase: 'Planta', hacer: (M, q, d) => zarcillo(M, q, C, d, g), var: 3, capa: 'm', dens: 44, hum: [0.25, 0.5], pref: 0.5, pend: 0.6, alt: [0.3, 1e4], esc: [0.6, 1.5], talla: g.alto, flex: g.alto * 0.09, luz: 0.4 }]; },
  /* --- rocas --- */
  rocas(r, C, P) { const g1 = { R: r.range(1.1, 2.2), piezas: 3, planos: r.int(7, 14), corte: r.range(0.55, 0.78), ach: r.range(0.55, 0.95), rugo: r.range(0.02, 0.07) }, g2 = { ...g1, R: r.range(0.45, 0.8), piezas: 4 }, g3 = { ...g1, R: r.range(4.5, 8), piezas: 4 }; const mk = (g, capa, dens) => ({ nombre: 'Roca', clase: 'Roca', mat: 'roca', hacer: (M, q, d) => rocaSuelta(M, q, C, d, g), var: 4, capa, dens, pend: 0.95, alt: [-6, 1e4], esc: [0.5, 1.6], talla: g.R * 1.6, alinea: 0.7, col: [{ t: 'domo', r: g.R * 0.98, h: g.R * g.ach * 1.35 }], girar: true }); return [mk(g1, 'g', 13), mk(g2, 'm', 70), mk(g3, 'g', 1.6)]; },
  cantos(r, C, P) { const g = { n: 7, R: 0.8, tam: r.range(0.10, 0.2) }; return [{ nombre: 'Cantos', clase: 'Roca', mat: 'roca', hacer: (M, q, d) => cantosRodados(M, q, C, d, g), var: 4, capa: 'c', dens: 300, pend: 0.8, alt: [-3, 1e4], esc: [0.6, 1.7], talla: 0.4, alinea: 1 }]; },
  bloques(r, C, P) { const g = { R: r.range(1.4, 3.2), piezas: 3, planos: 6, corte: 0.5, ach: 0.9, rugo: 0.01 }; return [{ nombre: 'Bloque', clase: 'Roca', mat: 'roca', hacer: (M, q, d) => rocaSuelta(M, q, C, d, g), var: 4, capa: 'g', dens: 14, pend: 0.8, alt: [-4, 1e4], esc: [0.45, 1.8], talla: g.R * 1.6, alinea: 0.5, col: [{ t: 'domo', r: g.R, h: g.R * 1.3 }] }]; },
  monolitos(r, C, P) { const g = { alto: r.range(7, 15), ancho: r.range(0.12, 0.2), grupo: true }; return [{ nombre: 'Monolito', clase: 'Formación', mat: 'roca', hacer: (M, q, d) => monolito(M, q, C, d, g), var: 3, capa: 'x', dens: 0.9, pend: 0.5, alt: [0, 1e4], esc: [0.6, 1.8], talla: g.alto, col: [{ t: 'cil', r: g.alto * g.ancho * 0.8, h: g.alto * 0.95 }], hundir: 0.8 }]; },
  agujas(r, C, P) { const g = { alto: r.range(9, 24), ancho: r.range(0.08, 0.16), punta: r.range(0.7, 1.4), estratos: r.chance(0.4), grupo: 4 }; return [{ nombre: 'Aguja de roca', clase: 'Formación', mat: 'roca', hacer: (M, q, d) => aguja(M, q, C, d, g), var: 4, capa: 'x', dens: 1.5, pend: 0.8, alt: [-4, 1e4], esc: [0.4, 2.2], talla: g.alto, col: [{ t: 'cil', r: g.alto * g.ancho * 0.7, h: g.alto * 0.7 }], hundir: 1, grumo: true }]; },
  pinaculos(r, C, P) { const g = { alto: r.range(8, 20) }; return [{ nombre: 'Chimenea de hadas', clase: 'Formación', mat: 'roca', hacer: (M, q, d) => pinaculo(M, q, C, d, g), var: 4, capa: 'x', dens: 1.6, pend: 0.6, alt: [0, 1e4], esc: [0.5, 1.8], talla: g.alto, col: [{ t: 'cil', r: g.alto * 0.13, h: g.alto * 0.9 }], hundir: 0.8, grumo: true }]; },
  cristalesroca(r, C, P) { const mk = (alto, capa, dens, n, var_) => { const g = { alto, n: r.int(8, 14), grosor: r.range(0.07, 0.13), lados: r.pick([4, 5, 6, 6]), abre: r.range(0.7, 1.2), brillo: 0.22 + 0.4 * P.biolum }; return { nombre: n, clase: 'Mineral', mat: 'cristal', hacer: (M, q, d) => cristalRoca(M, q, C, d, g), var: var_, capa, dens, pend: 0.9, alt: [-3, 1e4], esc: [0.5, 1.8], talla: alto, alinea: 0.35, col: [{ t: 'cil', r: alto * 0.17, h: alto * 0.8 }], luz: 0.8, hundir: alto * 0.04, grumo: capa === 'x' }; }; return [mk(r.range(3, 6), 'g', 12, 'Drusa', 4), mk(r.range(18, 42), 'x', 1.0, 'Catedral de cristal', 3)]; },
  columnas(r, C, P) { const g = { alto: r.range(5, 13), a: r.range(0.45, 0.9), n: 4 }; return [{ nombre: 'Columnas de basalto', clase: 'Formación', mat: 'roca', hacer: (M, q, d) => columnas(M, q, C, d, g), var: 3, capa: 'g', dens: 3.4, pend: 0.6, alt: [-3, 1e4], esc: [0.6, 1.8], talla: g.alto, col: [{ t: 'cil', r: g.a * 5, h: g.alto * 0.45 }], hundir: 0.4, grumo: true }]; },
  arcos(r, C, P) { const g = { luz: r.range(9, 20), alto: r.range(9, 20), grosor: r.range(0.10, 0.17) }; return [{ nombre: 'Arco natural', clase: 'Formación', mat: 'roca', hacer: (M, q, d) => arco(M, q, C, d, g), var: 3, capa: 'x', dens: 0.5, pend: 0.42, alt: [-2, 1e4], esc: [0.6, 2.4], talla: g.alto, col: [-1, 1].map((k) => ({ t: 'cil', x: k * g.luz, y: -g.luz * 0.5, z: 0, r: g.alto * g.grosor * 1.6, h: g.alto * 0.6 + g.luz * 0.5 })), hundir: 1.2 }]; },
  ruinas(r, C, P) { const g = { alto: r.range(5, 9), R: r.range(7, 12), cols: r.int(7, 12) }; return [{ nombre: 'Templo en ruinas', clase: 'Ruina', mat: 'roca', hacer: (M, q, d) => ruina(M, q, C, d, g), var: 3, capa: 'x', dens: 0.28, pend: 0.24, alt: [0.6, 1e4], esc: [0.8, 1.5], talla: g.alto * 1.4, col: [{ t: 'disco', r: g.R * 1.28, y: 0.4, h: 2 }, ...Array.from({ length: g.cols }, (_, k) => ({ t: 'cil', x: Math.cos(k / g.cols * TAU) * g.R, z: Math.sin(k / g.cols * TAU) * g.R, r: g.alto * 0.09, h: g.alto * 0.6 })), { t: 'cil', r: g.R * 0.3, h: g.alto * 0.25 }], hundir: 0.3, luz: 0.9, hito: true }]; },
  obeliscos(r, C, P) { const g = { alto: r.range(10, 26) }; return [{ nombre: 'Obelisco', clase: 'Ruina', mat: 'roca', hacer: (M, q, d) => obelisco(M, q, C, d, g), var: 3, capa: 'x', dens: 0.35, pend: 0.35, alt: [0.6, 1e4], esc: [0.7, 1.5], talla: g.alto, col: [{ t: 'cil', r: g.alto * 0.11, h: g.alto }], hundir: 0.6, luz: 0.7, hito: true }]; },
  estatuas(r, C, P) { if (P.estilo === 'tablero') return ['peon', 'torre', 'alfil', 'reina', 'rey'].flatMap((pz, k) => [0, 1].map((neg) => { const alto = { peon: 13, torre: 16, alfil: 19, reina: 24, rey: 26 }[pz]; return { nombre: { peon: 'Peón', torre: 'Torre', alfil: 'Alfil', reina: 'Reina', rey: 'Rey' }[pz] + (neg ? ' negro' : ' blanco'), clase: 'Pieza', mat: 'marmol', tinte: neg ? new THREE.Color(0.05, 0.05, 0.07) : new THREE.Color(0.92, 0.89, 0.82), hacer: (M, q, d) => estatua(M, q, C, d, { alto, pose: 'ajedrez', pieza: pz }), var: 1, capa: 'x', dens: pz === 'peon' ? 1.4 : 0.42, pend: 2, alt: [-50, 1e4], esc: [1, 1], talla: alto, rejilla: 24, col: [{ t: 'cil', r: alto * 0.2, h: alto * 0.8 }], hito: pz === 'rey' }; })); const pose = r.pick(['ofrenda', 'cabeza', 'alzada']), g = { alto: r.range(9, 22), pose }; return [{ nombre: pose === 'cabeza' ? 'Cabeza vigilante' : 'Coloso con esfera', clase: 'Ruina', mat: 'roca', hacer: (M, q, d) => estatua(M, q, C, d, g), var: 2, capa: 'x', dens: 0.24, pend: 0.3, alt: [0.6, 1e4], esc: [0.7, 1.6], talla: g.alto, col: [{ t: 'cil', r: g.alto * 0.24, h: g.alto * 0.8 }], hundir: 0.5, luz: 0.8, hito: true }]; },
  fosiles(r, C, P) { const g = { largo: r.range(16, 34), cuernos: r.chance(0.6) }; return [{ nombre: 'Esqueleto de leviatán', clase: 'Fósil', mat: 'hueso', hacer: (M, q, d) => fosil(M, q, C, d, g), var: 2, capa: 'x', dens: 0.32, pend: 0.35, alt: [-1, 1e4], esc: [0.6, 1.8], talla: g.largo * 0.5, hundir: 0.6, alinea: 0.6, hito: true, col: [{ t: 'cil', x: -g.largo * 0.55, z: 0, r: g.largo * 0.07, h: g.largo * 0.2 }] }]; },
  islas(r, C, P) { const g = { R: r.range(12, 26), arb: r.pick(['copa', 'parasol', 'lloron', 'burbuja']) }, ro = mixColor(P.pal.tierra[2], P.pal.tierra[3], 0.4); return [{ nombre: 'Isla flotante', clase: 'Formación', mat: 'plano', hacer: (M, q, d) => isla(M, q, { ...C, roca: ro, hierba: P.pal.tierra[1] }, d, g), var: 4, capa: 'x', dens: 0.55, pend: 9, alt: [-1e4, 1e4], esc: [0.5, 2.6], talla: g.R * 2, vuelo: [45, 210] }]; },
  /* --- construcciones --- */
  torres(r, C, P) {
    const formas = ['escalonada', 'cilindro', 'torsion', 'gemelas', 'aguja', 'bloque'], ciudad = P.estilo === 'ciudad';
    if (!ciudad) { const g = { alto: r.range(26, 60), ancho: r.range(9, 15), forma: r.pick(formas), prop: r.range(0.7, 1), ventanas: 0.35, giro: r.range(0.8, 2.4) }; return [{ nombre: 'Torre', clase: 'Construcción', mat: 'obra', hacer: (M, q, d) => torre(M, q, C, d, g), var: 3, capa: 'x', dens: P.estilo === 'maquina' ? 0.9 : 0.35, pend: 0.35, alt: [0.5, 1e4], esc: [0.6, 1.6], talla: g.alto, col: [{ t: 'cil', r: g.ancho * 0.55, h: g.alto }], luz: 0.8, hito: true }]; }
    return formas.map((f, k) => { const g = { alto: r.range(46, 105) * (f === 'aguja' ? 1.5 : 1), ancho: r.range(26, 36), forma: f, prop: r.range(0.75, 1), ventanas: r.range(0.3, 0.7), giro: r.range(0.9, 2.6) }, C2 = { ...C, muro: shiftColor(C.muro, r.range(-0.06, 0.06), r.range(-0.1, 0.1), r.range(-0.08, 0.14)), luz: k % 2 ? C.luz2 : C.luz }; return { nombre: 'Rascacielos', clase: 'Construcción', mat: 'obra', hacer: (M, q, d) => torre(M, q, C2, d, g), var: 2, capa: 'x', dens: 1.05, pend: 9, alt: [-1e4, 1e4], esc: [0.55, 1.9], escY: true, talla: g.alto, rejilla: 64, col: [{ t: 'caja', hx: g.ancho * 0.5, hz: g.ancho * 0.5 * (f === 'cilindro' || f === 'torsion' || f === 'aguja' ? 1 : g.prop), h: g.alto }] }; });
  },
  cupulas(r, C, P) { const g = { R: r.range(6, 14), alt: r.range(0.7, 1.1) }; return [{ nombre: 'Cúpula', clase: 'Construcción', mat: 'obra', hacer: (M, q, d) => cupula(M, q, C, d, g), var: 2, capa: 'x', dens: P.estilo === 'ciudad' ? 0.35 : 0.45, pend: 0.35, alt: [0.5, 1e4], esc: [0.6, 1.5], talla: g.R * 2, rejilla: P.estilo === 'ciudad' ? 64 : 0, col: [{ t: 'domo', r: g.R * 1.08, h: g.R * g.alt + 1.2 }], luz: 0.9, hito: true }]; },
  antenas(r, C, P) { const g = { alto: r.range(18, 38) }; return [{ nombre: 'Antena', clase: 'Construcción', mat: 'obra', hacer: (M, q, d) => antena(M, q, C, d, g), var: 2, capa: 'x', dens: 0.5, pend: 0.5, alt: [0.5, 1e4], esc: [0.7, 1.5], talla: g.alto, col: [{ t: 'cil', r: g.alto * 0.07, h: g.alto }], hito: true }]; },
  engranajes(r, C, P) { return [0, 1].map((k) => { const g = { R: k ? r.range(3, 6) : r.range(12, 24), dientes: r.int(10, 18), asoma: r.range(0.1, 0.5), incl: r.range(0.0, 0.9) }; return { nombre: 'Engranaje', clase: 'Maquinaria', mat: 'metal', hacer: (M, q, d) => engranaje(M, q, C, d, g), var: 3, capa: k ? 'g' : 'x', dens: k ? 5 : 1.1, pend: 0.7, alt: [-10, 1e4], esc: [0.6, 1.7], talla: g.R * 1.5, col: [{ t: 'cil', r: g.R * 0.5, h: g.R * 0.7 }], luz: 0.5 }; }); },
  pixelarboles(r, C, P) { return [0, 1].map((k) => ({ nombre: 'Árbol de bloques', clase: 'Árbol', mat: 'plano', hacer: (M, q, d) => cubos(M, q, k ? { ...C, hoja: [C.flor[0], C.flor[1], C.hoja[2]] } : C, d, { que: 'arbol', u: 1 }), var: 3, capa: 'g', dens: k ? 20 : 60, hum: [0.4, 0.58], pend: 9, alt: [0.6, 1e4], esc: [1, 1], escalon: true, talla: 7, col: [{ t: 'cil', r: 0.7, h: 5 }] })); },
  pixelrocas(r, C, P) { return [0, 1].map((k) => ({ nombre: k ? 'Bloque de mineral' : 'Bloques', clase: 'Bloque', mat: 'plano', hacer: (M, q, d) => cubos(M, q, C, d, { que: 'roca', u: 1, brilla: k }), var: 4, capa: 'g', dens: k ? 9 : 16, pend: 9, alt: [-3, 1e4], esc: [1, 1], escalon: true, talla: 3, col: [{ t: 'cil', r: 1.3, h: 1 }], luz: k * 0.8 })); },
  papelarboles(r, C, P) { return [0, 1].map((k) => { const g = { que: 'arbol', alto: k ? r.range(3, 5) : r.range(8, 13) }; return { nombre: 'Abeto plegado', clase: 'Árbol', mat: 'plano', hacer: (M, q, d) => papel(M, q, C, d, g), var: 3, capa: 'g', dens: k ? 50 : 44, hum: [0.3, 0.5], pend: 0.7, alt: [0.6, 1e4], esc: [0.6, 1.5], talla: g.alto, col: [{ t: 'cil', r: g.alto * 0.05, h: g.alto * 0.6 }] }; }); },
  papelgrullas(r, C, P) { const g = { que: 'grulla', alto: r.range(1.2, 2.6) }; return [{ nombre: 'Grulla posada', clase: 'Figura', mat: 'plano', hacer: (M, q, d) => papel(M, q, C, d, g), var: 4, capa: 'm', dens: 26, pend: 0.5, alt: [0.3, 1e4], esc: [0.5, 2.6], talla: g.alto }]; },
};

function crearEspecies(P, rng) {
  const C = coloresEspecies(P, rng), out = [], usados = new Set();
  const meter = (palabra, k = 1) => {
    if (!palabra || usados.has(palabra) || !CATALOGO[palabra]) return; usados.add(palabra);
    for (const e of CATALOGO[palabra](makeRng(P.seed, 'esp-' + palabra), C, P)) {
      if (P.estilo === 'metal' && e.mat === 'roca') { e.mat = 'metal'; e.tinte = P.metal ? P.metal.clone() : mixColor(P.pal.tierra[2], new THREE.Color(0.7, 0.72, 0.78), 0.4); } else if (P.estilo === 'diamante' && e.mat === 'roca') e.mat = 'cristal', e.tinte = new THREE.Color(0.6, 0.78, 0.95); const r = makeRng(P.seed, 'nom-' + palabra + out.length); out.push({ ...e, palabra, dens: e.dens * k, rng: r, latin: ['Árbol', 'Planta', 'Flor', 'Hongo', 'Suculenta', 'Colonia', 'Liquen', 'Mineral vivo'].includes(e.clase) ? makeWord(r, 2, 3) + ' ' + r.pick(EPITETOS.planta) : e.nombre }); }
  };
  const fd = clamp(P.flora.densidad, 0, 1.25), rd = clamp(P.rocas.densidad, 0, 1.3), E = P.estilo;
  for (const t of P.flora.tipos) meter(E === 'pixel' && /arbol|bosque|conif|palm|setas|hongos/.test(t) ? 'pixelarboles' : E === 'papel' && /arbol|bosque|conif|palm/.test(t) ? 'papelarboles' : t, fd);
  for (const t of P.rocas.tipos) meter(E === 'pixel' && /roc|bloq|canto|agu|mono/.test(t) ? 'pixelrocas' : t === 'cristales' ? 'cristalesroca' : t, /torres|cupulas|antenas|ruinas|estatuas|obeliscos|fosiles|engranajes/.test(t) ? 1 : rd);
  if (E === 'papel') { meter('papelarboles', Math.max(0.6, fd)); meter('papelgrullas', 1); }
  if (E === 'pixel') { meter('pixelarboles', Math.max(0.5, fd)); meter('pixelrocas', 1); }
  // un toque de historia: alguna reliquia rara en mundos con pasado
  if (/ruina/i.test(P.civilizacion?.nombre || '') || (P.civilizacion && P.civilizacion.nivel === 1)) { meter('ruinas', 1.3); meter('obeliscos', 1); }
  else if (!E && !P.esLuna && P.arq !== 'nubes') { const r = makeRng(P.seed, 'reliquias'); if (r() < 0.55) meter(r.pick(['fosiles', 'obeliscos', 'estatuas', 'ruinas', 'arcos']), 0.8); }
  return { lista: out, C };
}

/* --- materiales --- */
const MUNDO_PLANTA = /* glsl */`
#ifdef USE_INSTANCING
 vec3 spO=(modelMatrix*vec4(instanceMatrix[3].xyz,1.0)).xyz;
 float spEs=length(instanceMatrix[1].xyz);
#else
 vec3 spO=modelMatrix[3].xyz; float spEs=1.0;
#endif
vSpH0=fract(sin(dot(floor(spO.xz*2.0),vec2(12.9898,78.233)))*43758.5453);
vSpAlt=spW.y-spO.y;
float spDI=distance(spO.xz,cameraPosition.xz);
spW.xyz=spO+(spW.xyz-spO)*smoothstep(uRad.x,uRad.x*0.86,spDI);
if(uFlex>0.0){
  float spRa=sin(uT*0.9+dot(spO.xz,uWind)*0.055+vSpH0*1.3)*0.5+0.5;
  float spOs=sin(uT*(1.7+vSpH0*1.2)+vSpH0*20.0+aDat.w*6.0+spW.y*0.5);
  float spA=aDat.x*uFlex*spEs*(0.25+uWindK*1.5);
  spW.xz+=uWind*spA*(0.30+0.75*spRa*uWindK+0.32*spOs)+vec2(-uWind.y,uWind.x)*spA*0.22*sin(uT*1.3+vSpH0*31.0+spW.y);
  spW.xyz+=vec3(sin(uT*6.0+aDat.w*41.0+spO.x),cos(uT*5.0+aDat.w*57.0),sin(uT*5.5+aDat.w*23.0+spO.z))*aDat.z*min(aDat.x,0.6)*uFlex*spEs*0.09*(0.3+uWindK);
  if(uRad.y>0.5){ vec2 spV=spO.xz-uPie.xz; float spL=length(spV); float spP=smoothstep(1.5,0.2,spL)*smoothstep(2.0,0.4,abs(spO.y-uPie.y)); spW.xz+=normalize(spV+1e-3)*spP*vSpAlt*0.75; spW.y-=spP*vSpAlt*0.45; }
}
`;
const PARS_OBJ_V = 'attribute vec4 aDat;\nvarying vec4 vSpDat;\nvarying vec3 vSpLoc;\nvarying vec3 vSpLN;\nvarying float vSpH0;\nvarying float vSpAlt;\nuniform vec2 uRad;\nuniform float uFlex;\nuniform vec2 uWind;\nuniform float uWindK;\nuniform vec3 uPie;\n';
const PARS_OBJ_F = 'varying vec4 vSpDat;\nvarying vec3 vSpLoc;\nvarying vec3 vSpLN;\nvarying float vSpH0;\nvarying float vSpAlt;\nuniform vec3 uTinte;\n';
const VERT_OBJ = 'vec3 transformed=vec3(position);\nvSpDat=aDat;vSpLoc=position;vSpLN=normal;';

function crearMateriales(P, U, uPerfil, mapa) {
  const suelo = P.pal.tierra[1].clone().multiplyScalar(0.35);
  const comunes = (e, rad, corto) => ({ uRad: { value: new THREE.Vector2(rad, corto ? 1 : 0) }, uFlex: { value: e.flex || 0 }, uTinte: { value: e.tinte || new THREE.Color(1, 1, 1) }, uSueloRef: { value: suelo }, uSnow: uPerfil.uSnow, uNieve: uPerfil.uNieve });
  const todos = [];
  const guardar = (m) => { todos.push(m); return m; };
  function planta(e, rad, corto) {
    const u = comunes(e, rad, corto); const nieve = e.nieve ? 1 : P.temperatura < -12 ? 0.6 : 0;
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0, side: THREE.DoubleSide });
    const o = { uniforms: { ...u, uNieveK: { value: nieve } }, vertPars: PARS_OBJ_V, vertBegin: VERT_OBJ, mundo: MUNDO_PLANTA, fragPars: PARS_OBJ_F + 'uniform float uNieveK;uniform vec3 uNieve;\nuniform vec3 uSunCol;\n',
      color: /* glsl */`
        float spG=texture2D(uTexN,vec2(vSpLoc.x+vSpLoc.z*0.7,vSpLoc.y*0.30)*0.55+vSpH0).a;
        float spG2=texture2D(uTexN,vSpLoc.xy*1.7+vSpLoc.zx*0.6).a;
        float hoja=step(0.5,vSpDat.z);
        diffuseColor.rgb*=uTinte*mix(0.62+0.76*spG,0.82+0.36*spG2,hoja);
        diffuseColor.rgb*=0.84+0.32*vSpH0;
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.16,1.02,0.78),(fract(vSpH0*7.3)-0.5)*0.9);
        diffuseColor.rgb*=mix(0.55,1.0,smoothstep(0.0,0.45,vSpAlt));
        float spNv=uNieveK*smoothstep(0.15,0.75,inverseTransformDirection(normalize(vNormal),viewMatrix).y+(spG2-0.5)*0.5);
        diffuseColor.rgb=mix(diffuseColor.rgb,uNieve,spNv);`,
      normal: 'if(vSpDat.z>0.97)normal=normalize(vNormal);',
      emis: 'totalEmissiveRadiance+=vColor*uTinte*vSpDat.y*(0.10+1.55*uNight)*(0.75+0.25*sin(uT*1.1+vSpH0*25.0+vSpLoc.y*1.5));',
      luz: /* glsl */`
        #if NUM_DIR_LIGHTS > 0
        { float spTr=max(dot(-normal,directLight.direction),0.0)*0.55+pow(max(dot(-geometryViewDir,directLight.direction),0.0),4.0)*0.6; reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*vec3(1.05,1.0,0.7)*spTr*vSpDat.z*RECIPROCAL_PI*1.25*spSo; }
        #endif` };
    parchear(m, U, 'planta', o); m.userData.prof = guardar(profundidad(U, 'planta', { uniforms: u, vertPars: PARS_OBJ_V, vertBegin: VERT_OBJ, mundo: MUNDO_PLANTA })); m.userData.prof.side = THREE.DoubleSide;
    return guardar(m);
  }
  const ROCA_COLOR = /* glsl */`
    vec3 spWN=inverseTransformDirection(normalize(vNormal),viewMatrix);
    vec3 bw=pow(abs(spWN),vec3(5.0)); bw/=bw.x+bw.y+bw.z;
    vec3 rp=vSpWorld*uEscR;
    vec4 tx=texture2D(uTexR,rp.zy),ty=texture2D(uTexR,rp.xz),tz=texture2D(uTexR,rp.xy);
    vec4 tr=tx*bw.x+ty*bw.y+tz*bw.z;
    vec3 rp2=vSpWorld*uEscR*0.19+0.37;
    vec4 tr2=texture2D(uTexR,rp2.zy)*bw.x+texture2D(uTexR,rp2.xz)*bw.y+texture2D(uTexR,rp2.xy)*bw.z;
    vec2 dx=tx.rg*2.0-1.0,dy=ty.rg*2.0-1.0,dz=tz.rg*2.0-1.0;
    spNR=normalize(spWN+(vec3(0.0,dx.y,dx.x)*bw.x+vec3(dy.x,0.0,dy.y)*bw.y+vec3(dz.x,dz.y,0.0)*bw.z)*0.85);
    float ton=1.0+(tr.a-0.45)*1.25+(tr2.a-0.45)*1.3;
    vec3 rc=diffuseColor.rgb*uRoca*uTinte*max(ton,0.35)*(0.80+0.40*vSpH0)*mix(0.6,1.1,smoothstep(0.05,0.55,tr.b));
    float arriba=smoothstep(0.62,0.90,spWN.y+(tr.b-0.4)*0.25+(tr2.b-0.5)*0.2);
    vec3 capa=mix(uC0,uC1,0.6)*(0.7+0.6*tr.a);
    rc=mix(rc,capa,arriba*uTapa);
    float sn=smoothstep(uSnow-6.0,uSnow+10.0,vSpWorld.y+(tr2.b-0.4)*12.0)*smoothstep(0.45,0.75,spWN.y+(tr.b-0.4)*0.3);
    rc=mix(rc,uNieve*(0.85+0.2*tr.a),sn);
    rc=mix(mix(uC0,uC1,0.5)*(0.55+0.5*tr.a),rc,smoothstep(-0.05,0.55,vSpAlt+(tr.b-0.4)*0.35));
    diffuseColor.rgb=rc;`;
  function roca(e, rad) {
    const hueso = e.mat === 'hueso'; const u = { ...comunes(e, rad, false), uTexR: uPerfil.uTexR, uEscR: { value: uPerfil.uEsc.value.y }, uRoca: hueso ? { value: new THREE.Color(1, 1, 1) } : uPerfil.uRoca, uC0: uPerfil.uC0, uC1: uPerfil.uC1, uTapa: { value: hueso ? 0.25 : ({ vergel: 0.85, hongos: 0.85, pantano: 0.9, tundra: 0.6, oceano: 0.7, archipielago: 0.7, desierto: 0.55 })[P.arq] ?? 0.3 } };
    if (!hueso) { const c = uPerfil.uRoca.value.clone(), l = lumi(c); u.uRoca = { value: c.multiplyScalar(Math.max(1.35, 0.17 / Math.max(l, 0.01))) }; }
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
    if (mapa) Object.assign(u, mapa.uniforms); // cerca, la tierra de la base sigue el suelo de verdad y no la altura del centro de la pieza
    parchear(m, U, mapa ? 'rocaM' : 'roca', { uniforms: u, vertPars: (mapa ? GLSL_MAPA : '') + PARS_OBJ_V, vertBegin: VERT_OBJ, mundo: MUNDO_PLANTA + (mapa ? '{ float spB=spMapaBorde(spW.xz); if(spB>0.0){ float spS=spMapa(spW.xz).x; if(spS>-9e3)vSpAlt=mix(vSpAlt,spW.y-spS,spB); } }\n' : ''), fragPars: PARS_OBJ_F + 'uniform sampler2D uTexR;uniform float uEscR;uniform vec3 uRoca;uniform vec3 uC0;uniform vec3 uC1;uniform float uTapa;uniform float uSnow;uniform vec3 uNieve;\nvec3 spNR;\n', color: ROCA_COLOR, normal: 'normal=normalize((viewMatrix*vec4(spNR,0.0)).xyz);', emis: 'totalEmissiveRadiance+=vColor*vSpDat.y*(0.35+0.9*uNight);' });
    m.userData.prof = guardar(profundidad(U, 'roca', { uniforms: u, vertPars: PARS_OBJ_V, vertBegin: VERT_OBJ, mundo: MUNDO_PLANTA }));
    return guardar(m);
  }
  function cristal(e, rad) {
    const u = { ...comunes(e, rad, false), uVeta: { value: Math.min(1, 4.5 / Math.max(1, e.talla || 1)) } }; const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, metalness: 0.0, side: THREE.DoubleSide }); // uVeta: vetas proporcionadas al tamaño, que en los cristales grandes se veían como grano
    parchear(m, U, 'cristal', { uniforms: u, vertPars: PARS_OBJ_V, vertBegin: VERT_OBJ, mundo: MUNDO_PLANTA, fragPars: PARS_OBJ_F + GLSL_ESPEJO + 'uniform float uVeta;\n',
      color: 'float cg=texture2D(uTexN,vec2(vSpLoc.x+vSpLoc.z,vSpLoc.y*0.6)*0.35*uVeta+vSpH0).a;float cv=mix(0.3,texture2D(uTexN,(vSpLoc.xy*0.6+vSpLoc.zz*0.31)*uVeta).b,mix(0.5,1.0,uVeta));\ndiffuseColor.rgb*=uTinte*(0.55+0.7*cg)*(0.85+0.3*vSpH0);',
      rough: 'roughnessFactor=0.08+0.25*cg;',
      final: /* glsl */`
        vec3 cN=inverseTransformDirection(normal,viewMatrix); vec3 cV=normalize(vSpWorld-cameraPosition);
        float cF=pow(clamp(1.0-abs(dot(cN,cV)),0.0,1.0),4.0);
        vec3 dentro=vColor*uTinte*(0.30+0.9*pow(clamp(dot(refract(cV,cN,0.72),uSunDir),0.0,1.0),3.0)*uDia+0.55*cv);
        outgoingLight+=dentro*(spSky(normalize(vec3(cV.x,abs(cV.y)+0.2,cV.z)))*0.55+uHorizon*0.25);
        outgoingLight+=spEspejo(cV,cN,0.05)*(0.10+0.90*cF);
        outgoingLight+=vColor*uTinte*vSpDat.y*(0.12+1.5*uNight)*(0.45+1.1*cv);` });
    m.userData.prof = guardar(profundidad(U, 'cristal', { uniforms: u, vertPars: PARS_OBJ_V, vertBegin: VERT_OBJ, mundo: MUNDO_PLANTA }));
    return guardar(m);
  }
  function obra(e, rad) {
    const metal = e.mat === 'metal', marmol = e.mat === 'marmol', plano = e.mat === 'plano'; const u = { ...comunes(e, rad, false), uObra: { value: new THREE.Vector4(metal ? 1 : 0, marmol ? 1 : 0, plano ? 1 : 0, 0) }, uLuzA: { value: P.florCol.luz.clone() }, uLuzB: { value: new THREE.Color(1.0, 0.78, 0.48) } };
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: metal ? 0.34 : marmol ? 0.2 : plano ? 0.85 : 0.55, metalness: metal ? 0.75 : 0.0, side: plano ? THREE.DoubleSide : THREE.FrontSide, flatShading: plano });
    parchear(m, U, 'obra' + (plano ? 'p' : ''), { uniforms: u, vertPars: PARS_OBJ_V, vertBegin: VERT_OBJ, mundo: MUNDO_PLANTA, fragPars: PARS_OBJ_F + GLSL_ESPEJO + 'uniform vec4 uObra;uniform vec3 uLuzA;uniform vec3 uLuzB;\nvec3 spVen;float spVid;\nfloat spH3(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}\n',
      color: /* glsl */`
        spVen=vec3(0.0); spVid=0.0;
        float og=texture2D(uTexN,vec2(vSpLoc.x+vSpLoc.z,vSpLoc.y)*0.06+vSpH0).g,oh=texture2D(uTexN,vec2(vSpLoc.x-vSpLoc.z,vSpLoc.y*0.25)*0.21).a;
        diffuseColor.rgb*=uTinte*mix((0.72+0.40*og+0.22*oh)*(0.86+0.28*vSpH0),0.94+0.12*vSpH0,uObra.z);
        if(uObra.y>0.5){ float vt=texture2D(uTexN,vSpLoc.xy*0.05+vSpLoc.zz*0.031+og*0.12).b; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*0.45+0.12,smoothstep(0.35,0.95,vt)*0.55); }
        if(vSpDat.w>1.9&&abs(vSpLN.y)<0.5){
          // fachada: plantas de 3,4 m y ventanas de 2,2 m
          float lado=abs(vSpLN.x)>0.707?vSpLoc.z:vSpLoc.x; if(abs(abs(vSpLN.x)-0.5)<0.45&&abs(vSpLN.z)>0.1&&abs(vSpLN.x)>0.1)lado=atan(vSpLoc.z,vSpLoc.x+1e-7)*length(vSpLoc.xz);
          vec2 cu=vec2(lado/2.2,vSpAlt/3.4); vec2 ci=floor(cu),cf=fract(cu); vec2 aw=fwidth(cu);
          float ma=smoothstep(0.10-aw.x,0.10+aw.x,cf.x)*smoothstep(0.90+aw.x,0.90-aw.x,cf.x)*smoothstep(0.22-aw.y,0.22+aw.y,cf.y)*smoothstep(0.86+aw.y,0.86-aw.y,cf.y);
          float lejos=smoothstep(0.35,1.1,max(aw.x,aw.y)); ma=mix(ma,0.5,lejos);
          float al=spH3(vec3(ci,floor(vSpH0*97.0)+floor(vSpLN.x*2.0+2.5)*7.0)); float alZ=spH3(vec3(floor(ci.x/5.0),floor(ci.y/2.0),vSpH0*31.0));
          float dens=vSpDat.w-2.0; float on=step(1.0-dens*(0.35+0.9*alZ),al); on=mix(on,dens*0.55,lejos);
          vec3 tono=mix(uLuzB,uLuzA,step(0.72,fract(al*13.7)))*(0.55+0.9*fract(al*7.1));
          spVen=tono*on*ma*(0.10+1.05*uNight);
          spVid=ma; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.035,0.045,0.07),ma*0.85);
          diffuseColor.rgb*=1.0-0.35*smoothstep(0.06+aw.y,0.0,cf.y)*(1.0-lejos);
        }
        diffuseColor.rgb*=mix(0.55,1.0,smoothstep(0.0,3.0,vSpAlt)+uObra.z);`,
      rough: 'roughnessFactor=mix(roughnessFactor*(0.8+0.4*oh),0.08,spVid);',
      emis: 'float parp=vSpDat.w>1.2&&vSpDat.w<1.9?step(0.5,fract(uT*0.7+vSpH0*3.0)):1.0;\ntotalEmissiveRadiance+=spVen+vColor*uTinte*vSpDat.y*(0.30+0.95*uNight)*parp;',
      final: 'vec3 oN=inverseTransformDirection(normal,viewMatrix);vec3 oV=normalize(vSpWorld-cameraPosition);float oF=pow(clamp(1.0-abs(dot(oN,oV)),0.0,1.0),5.0);\noutgoingLight+=spEspejo(oV,oN,mix(0.35,0.03,max(spVid,uObra.y)))*mix(mix(vec3(0.0),diffuseColor.rgb*0.95+0.05*oF,uObra.x),vec3(0.05+0.75*oF),max(spVid,uObra.y))*(1.0-uObra.z);' });
    m.userData.prof = guardar(profundidad(U, 'obra', { uniforms: u, vertPars: PARS_OBJ_V, vertBegin: VERT_OBJ, mundo: MUNDO_PLANTA }));
    return guardar(m);
  }
  return {
    para(e, rad, corto) { const t = e.mat || 'planta'; return t === 'planta' ? planta(e, rad, corto) : t === 'roca' || t === 'hueso' ? roca(e, rad) : t === 'cristal' ? cristal(e, rad) : obra(e, rad); },
    dispose() { for (const m of todos) m.dispose(); },
  };
}

const SIN_SILUETA = /^(arcos|ruinas|fosiles|islas|manglar|torres|antenas)$/; // lo que tiene huecos por los que se pasa, o paredes con su propio choque
/* --- reparto por casillas --- */
function* crearFlora(P, U, campo, Q, cuevas, uPerfil, mapa) {
  const grupo = new THREE.Group(); grupo.name = 'sp-flora';
  const rng = makeRng(P.seed, 'flora');
  const { lista: especies, C } = crearEspecies(P, rng);
  const mats = crearMateriales(P, U, uPerfil, Q.nivelCueva === 'baja' ? null : mapa);
  const K = Q.flora;
  const CAPAS = {
    x: { lado: 128, radio: Math.min(P.estilo === 'ciudad' ? 2600 : 2200, Q.vista * 0.42), k: 1 },
    g: { lado: 48, radio: Q.radioFlora, k: lerp(0.5, 1, K) },
    m: { lado: 24, radio: Q.radioFlora * 0.36, k: lerp(0.4, 1, K) },
    c: { lado: 12, radio: Q.radioFlora * 0.155, k: K },
  };
  const lotes = []; // uno por especie·variante·nivel
  for (const [id, c] of Object.entries(CAPAS)) { c.id = id; c.sal = { x: 11, g: 22, m: 33, c: 44 }[id]; c.esp = []; c.casillas = new Map(); c.cola = []; c.listas = 0; }
  const libre = P.estilo === 'tablero' ? 1 : 0;
  for (const [i, e] of especies.entries()) {
    e.i = i; const c = CAPAS[e.capa]; const corto = e.capa === 'c' || e.capa === 'm'; const mat = mats.para(e, c.radio, corto && !['roca', 'cristal', 'obra', 'hueso', 'plano', 'metal', 'marmol'].includes(e.mat));
    const D0 = clamp(e.talla * 5.2, 11, 150) * lerp(0.6, 1, K); e.d0 = D0; e.d1 = D0 * 3.4; e.niveles = c.radio > e.d1 * 1.02 ? 3 : c.radio > D0 * 1.02 ? 2 : 1;
    e.lotes = [];
    for (let v = 0; v < e.var; v++) {
      const lod = [];
      for (let d = 0; d < e.niveles; d++) {
        const M = new Malla(); e.hacer(M, makeRng(P.seed, 'geo' + i + '-' + v), d); const geo = M.geo();
        const L = { e, v, d, geo, mat, mesh: null, n: 0, cap: 0, sombra: d === 0 || (d === 1 && e.talla > 6) }; crecer(L, 32); lod.push(L); lotes.push(L);
      }
      e.lotes.push(lod);
    }
    c.esp.push(e); yield;
  }
  function crecer(L, cap) {
    const viejo = L.mesh; const m = new THREE.InstancedMesh(L.geo, L.mat, cap); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (viejo) { m.instanceMatrix.array.set(viejo.instanceMatrix.array.subarray(0, L.n * 16)); grupo.remove(viejo); viejo.dispose(); }
    m.frustumCulled = false; m.castShadow = L.sombra && Q.sombras > 0; m.receiveShadow = true; m.count = 0; m.visible = false; m.matrixAutoUpdate = false;
    if (L.mat.userData.prof) m.customDepthMaterial = L.mat.userData.prof;
    L.mesh = m; L.cap = cap; grupo.add(m);
  }

  const b = [0, 0, 0, 0], _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _p = V3(), _s = V3(), _n = V3(), _up = V3(0, 1, 0);
  function vetado(x, z, R) {
    if (Math.hypot(x, z) < (R < 0.9 ? campo.pad.cubierta + 5 : campo.pad.r + 5) + R) return true; // lo grande, más lejos: que no tape las vistas
    for (const c of campo.cuevas) { const k = c.corredor; if (Math.hypot(x - c.cx, z - c.cz) < (c.boca || 8) + R) return true; if (k) { const rx = x - k.x0, rz = z - k.z0, u = rx * k.dx + rz * k.dz, v = -rx * k.dz + rz * k.dx; if (u > -k.largo - 5 - R && u < 3 + R && Math.abs(v) < k.ancho + 1.5 + R) return true; } }
    return false;
  }
  const prefVar = (e, y) => (e.pref === undefined ? 1 : clamp(1.45 - Math.abs(y - e.pref) * 2.1, 0.06, 1));
  function construir(c, ix, iz) {
    const L = c.lado, x0 = ix * L, z0 = iz * L, cas = { ix, iz, x: x0 + L / 2, z: z0 + L / 2, y: 0, h: 0, it: [], n: 0 };
    let yMin = 1e9, yMax = -1e9; const ocup = [];
    campo.bio(cas.x, cas.z, b); const bh = b[0], bv = b[1];
    for (const e of c.esp) {
      const esperado = e.dens * c.k * L * L / 10000; let n;
      const lado = e.rejilla || 0; const nR = lado ? Math.max(1, Math.round(L / lado)) : 0;
      if (lado) n = nR * nR; else { n = Math.floor(esperado + hash2(ix, iz, c.sal * 100 + e.i)); if (!n) continue; }
      const grumo = e.grumo ? hash2(Math.floor(ix / 2), Math.floor(iz / 2), 900 + e.i) : 1; if (e.grumo) { if (grumo < 0.55) continue; n = Math.floor(n * 2.2 + hash2(ix, iz, 77)); }
      for (let k = 0; k < n; k++) {
        const s0 = (c.sal * 1009 + e.i * 131 + k * 17) | 0; let x, z, giro = hash2(ix, iz, s0 + 3) * TAU;
        if (lado) { const gx = k % nR, gz = (k / nR) | 0; x = x0 + (gx + 0.5) * lado; z = z0 + (gz + 0.5) * lado; const reparto = hash2(Math.round(x / lado * 2), Math.round(z / lado * 2), 5151) * especiesRejilla(c, lado).total; if (especiesRejilla(c, lado).elige(reparto) !== e) continue; giro = Math.round(giro / (Math.PI / 2)) * Math.PI / 2; }
        else { x = x0 + hash2(ix, iz, s0) * L; z = z0 + hash2(ix, iz, s0 + 1) * L; }
        let hum = bh, vr = bv; if (L > 30 && !lado) { campo.bio(x, z, b); hum = b[0]; vr = b[1]; }
        let p = 1; if (e.hum) p *= smooth(e.hum[0], e.hum[1], hum); p *= prefVar(e, vr); if (hash2(ix, iz, s0 + 2) > p) continue;
        const esc = lerp(e.esc[0], e.esc[1], Math.pow(hash2(ix, iz, s0 + 4), 1.6)); const huella = Math.max(0.2, (e.col ? Math.max(...e.col.map((q) => (q.r || Math.max(q.hx || 0, q.hz || 0)) + Math.hypot(q.x || 0, q.z || 0))) : e.talla * 0.12) * esc);
        if (vetado(x, z, huella)) continue;
        let y = campo.altura(x, z); if (y < e.alt[0] || y > e.alt[1]) { if (y < e.alt[0]) continue; if (y > e.alt[1]) continue; }
        if (campo.liquido && campo.liquido.tipo === 'lava' && y < 1.2) continue;
        const ep = clamp(huella * 0.6, 0.8, 12); const gx = (campo.altura(x + ep, z) - y) / ep, gz = (campo.altura(x, z + ep) - y) / ep, pend = Math.hypot(gx, gz); if (pend > e.pend) continue;
        // no amontonar lo grande
        if (e.col && c.id !== 'c') { let choca = false; for (const o of ocup) if (Math.hypot(o[0] - x, o[1] - z) < (o[2] + huella) * 0.85) { choca = true; break; } if (choca) continue; ocup.push([x, z, huella]); }
        if (e.escalon) { x = Math.floor(x) + 0.5; z = Math.floor(z) + 0.5; y = campo.altura(x, z); giro = 0; }
        if (lado && !e.escalon) { const R = huella * 0.8; y = Math.min(y, campo.altura(x + R, z), campo.altura(x - R, z), campo.altura(x, z + R), campo.altura(x, z - R)); }
        _q.setFromAxisAngle(_up, giro); if (e.alinea) { _n.set(-gx, 1, -gz).normalize(); _n.lerp(_up, 1 - e.alinea).normalize(); _q2.setFromUnitVectors(_up, _n); _q.premultiply(_q2); }
        const eY = e.escY ? lerp(0.5, 1.9, Math.pow(hash2(ix, iz, s0 + 5), 1.7)) * (1 + 0.9 * smooth(0.55, 0.9, bh)) : esc, eX = e.escY ? 1 : esc;
        if (e.vuelo) y = Math.max(y, 0) + lerp(e.vuelo[0], e.vuelo[1], hash2(ix, iz, s0 + 7));
        const hd = e.vuelo ? 0 : (e.hundir || 0) * eX + pend * huella * 0.35; _p.set(x, y - hd, z); _s.set(eX, eY, eX); _m.compose(_p, _q, _s);
        const v = Math.floor(hash2(ix, iz, s0 + 6) * e.var) % e.var; const key = e.i * 8 + v; let it = null; for (const q of cas.it) if (q.key === key) { it = q; break; } if (!it) { it = { key, e, v, m: [], p: [] }; cas.it.push(it); }
        for (let q = 0; q < 16; q++) it.m.push(_m.elements[q]); it.p.push(x, y - hd, z, eX, giro, eY); cas.n++;
        yMin = Math.min(yMin, y); yMax = Math.max(yMax, y + e.talla * eY * 1.4);
      }
    }
    for (const it of cas.it) { it.m = new Float32Array(it.m); it.p = new Float32Array(it.p); }
    if (cas.n) { cas.y = (yMin + yMax) / 2; cas.h = (yMax - yMin) / 2; }
    return cas;
  }
  const _rej = {}; function especiesRejilla(c, lado) { const k = c.id + lado; if (_rej[k]) return _rej[k]; const l = c.esp.filter((e) => e.rejilla === lado); const total = Math.max(P.estilo === 'ciudad' ? l.reduce((s, e) => s + e.dens, 0) * 1.12 : 10000 / (lado * lado) , l.reduce((s, e) => s + e.dens, 0)); return (_rej[k] = { total: 1, elige(u) { let x = u * total; for (const e of l) { if ((x -= e.dens) <= 0) return e; } return null; } }); }

  const clave = (ix, iz) => ix * 73856093 + iz * 19349663; const kk = (ix, iz) => ix + ':' + iz;
  const _fr = new THREE.Frustum(), _pm = new THREE.Matrix4(), _sph = new THREE.Sphere();
  const ult = { x: 1e9, y: 0, z: 1e9, dx: 0, dy: 0, dz: 0, gen: -1 }; const _dir = V3(); let gen = 0, camara = null;
  function pedir(c, cam) {
    const L = c.lado, R = c.radio + L; const ci = Math.floor(cam.x / L), cj = Math.floor(cam.z / L); if (c.ci === ci && c.cj === cj) return; c.ci = ci; c.cj = cj;
    const nR = Math.ceil(R / L); c.cola.length = 0;
    for (let j = -nR; j <= nR; j++) for (let i = -nR; i <= nR; i++) { const d = Math.hypot((ci + i + 0.5) * L - cam.x, (cj + j + 0.5) * L - cam.z); if (d > R) continue; if (!c.casillas.has(kk(ci + i, cj + j))) c.cola.push([d, ci + i, cj + j]); }
    c.cola.sort((a, z) => a[0] - z[0]);
    for (const [k, q] of c.casillas) if (Math.hypot(q.x - cam.x, q.z - cam.z) > R + L * 3) c.casillas.delete(k);
  }
  function volcar(cam) {
    for (const L of lotes) L.n = 0;
    _pm.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse); _fr.setFromProjectionMatrix(_pm);
    const Rsol = Q.sombras > 0 ? Q.sombraExt * 0.9 : 20;
    for (const c of Object.values(CAPAS)) {
      if (!c.esp.length) continue; const r2 = c.radio + c.lado * 0.71, dg = c.lado * 0.71;
      for (const q of c.casillas.values()) {
        if (!q.n) continue; const dx = q.x - cam.x, dz = q.z - cam.z, d = Math.hypot(dx, dz); if (d > r2) continue;
        if (d > Rsol + dg) { _sph.center.set(q.x, q.y - d * d * U.uCurv.value, q.z); _sph.radius = Math.hypot(dg, q.h) + 4; if (!_fr.intersectsSphere(_sph)) continue; }
        for (const it of q.it) {
          const e = it.e, n = it.p.length / 6; const lej = d - dg, cer = d + dg; const nivel = (x) => (x < e.d0 || e.niveles === 1 ? 0 : x < e.d1 || e.niveles === 2 ? 1 : 2);
          if (nivel(Math.max(0, lej)) === nivel(cer)) { const L = e.lotes[it.v][nivel(cer)]; if (L.n + n > L.cap) crecer(L, Math.max(L.cap * 2, L.n + n + 16)); L.mesh.instanceMatrix.array.set(it.m, L.n * 16); L.n += n; }
          else for (let k = 0; k < n; k++) { const dd = Math.hypot(it.p[k * 6] - cam.x, it.p[k * 6 + 2] - cam.z, (it.p[k * 6 + 1] - cam.y) * 0.5) / Math.max(0.6, it.p[k * 6 + 3]); const L = e.lotes[it.v][nivel(dd)]; if (L.n + 1 > L.cap) crecer(L, L.cap * 2); const o = L.n * 16, a = L.mesh.instanceMatrix.array; for (let w = 0; w < 16; w++) a[o + w] = it.m[k * 16 + w]; L.n++; }
        }
      }
    }
    for (const L of lotes) { const m = L.mesh; m.count = L.n; m.visible = L.n > 0; if (L.n) { if (m.instanceMatrix.addUpdateRange) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, L.n * 16); } m.instanceMatrix.needsUpdate = true; } }
  }
  function update(cam, dt, pausado, ms = 2.5, foco = null) {
    let pend = 0; const t0 = now();
    for (const c of [CAPAS.x, CAPAS.g, CAPAS.m, CAPAS.c]) { if (!c.esp.length) continue; pedir(c, foco || cam); }
    // primero lo cercano de todas las capas
    while (now() - t0 < ms) { let mejor = null; for (const c of Object.values(CAPAS)) if (c.cola.length && (!mejor || c.cola[0][0] / c.radio < mejor.cola[0][0] / mejor.radio)) mejor = c; if (!mejor) break; const [, ix, iz] = mejor.cola.shift(); const q = construir(mejor, ix, iz); mejor.casillas.set(kk(ix, iz), q); if (q.n) gen++; }
    for (const c of Object.values(CAPAS)) pend += c.cola.length;
    if (camara) {
      camara.getWorldDirection(_dir); const mov = Math.hypot(cam.x - ult.x, cam.y - ult.y, cam.z - ult.z), gi = _dir.x * ult.dx + _dir.y * ult.dy + _dir.z * ult.dz;
      if (mov > 1.6 || gi < 0.996 || (gen !== ult.gen && (pend === 0 || now() - (ult.t || 0) > 250))) { volcar(cam); ult.x = cam.x; ult.y = cam.y; ult.z = cam.z; ult.dx = _dir.x; ult.dy = _dir.y; ult.dz = _dir.z; ult.gen = gen; ult.t = now(); }
    }
    return pend;
  }

  /* --- consultas: colisiones y escáner --- */
  function cercanas(x, z, R, fn) { for (const c of Object.values(CAPAS)) { if (!c.esp.length) continue; const L = c.lado, a = Math.floor((x - R) / L), b2 = Math.floor((x + R) / L), d = Math.floor((z - R) / L), f = Math.floor((z + R) / L); for (let j = d; j <= f; j++) for (let i = a; i <= b2; i++) { const q = c.casillas.get(kk(i, j)); if (q) for (const it of q.it) fn(it, q, c); } } }
  /** Hasta dónde llega una planta o una roca en cada dirección, medido en cortes de su malla a varias alturas: con eso la cámara no se mete dentro. Lo que se mece mucho (hojas, lianas) no cuenta. */
  function silueta(e, v) {
    const g = e.lotes[v][0].geo, p = g.attributes.position.array, sw = g.attributes.aDat.array, ix = g.index.array, bb = g.boundingBox, blando = e.palabra === 'globos' ? 9 : 0.34;
    const n = clamp(Math.round(TAU * 2 * Math.hypot(Math.max(-bb.min.x, bb.max.x), Math.max(-bb.min.z, bb.max.z))), 24, 128), S = new Float32Array(25 * n), kl = 8 / Math.log(Math.max(4.4, bb.max.y) / 4); let rMax = 0;
    const nivel = (y) => (y < 4 ? y * 4 : 16 + Math.log(y / 4) * kl), altura = (i) => (i <= 16 ? i / 4 : 4 * Math.exp((i - 16) / kl)); // cada 25 cm hasta los 4 m, y luego cada vez más separados
    const marca = (i, x, z) => { const d = Math.hypot(x, z), s0 = Math.floor((Math.atan2(z, x) / TAU + 1) * n) % n, a = i * n + s0, b2 = i * n + (s0 + 1) % n; if (d > S[a]) S[a] = d; if (d > S[b2]) S[b2] = d; if (d > rMax) rMax = d; };
    for (let k = 0; k < ix.length; k += 3) {
      const t = [ix[k], ix[k + 1], ix[k + 2]]; if ((sw[t[0] * 4] + sw[t[1] * 4] + sw[t[2] * 4]) / 3 > blando) continue; const Y = t.map((q) => p[q * 3 + 1]);
      for (let q = 0; q < 3; q++) if (Y[q] > -0.1) marca(Math.min(24, Math.round(nivel(Math.max(0, Y[q])))), p[t[q] * 3], p[t[q] * 3 + 2]);
      for (let i = Math.ceil(nivel(Math.max(0, Math.min(...Y)))), fi = Math.min(24, nivel(Math.max(0, ...Y))); i <= fi; i++) {
        const y = altura(i); let x0 = 0, z0 = 0, m = 0; for (let q = 0; q < 3; q++) { const w = (q + 1) % 3; if ((Y[q] - y) * (Y[w] - y) > 0 || Y[q] === Y[w]) continue; const u = (y - Y[q]) / (Y[w] - Y[q]), a = t[q] * 3, c = t[w] * 3, x = p[a] + (p[c] - p[a]) * u, z = p[a + 2] + (p[c + 2] - p[a + 2]) * u; if (m++) for (let l = Math.ceil(Math.hypot(x - x0, z - z0) / 0.3), o = 0; o <= l; o++) marca(i, x0 + (x - x0) * o / (l || 1), z0 + (z - z0) * o / (l || 1)); x0 = x; z0 = z; }
      }
    }
    return { r: rMax, radio(x, y, z) { const f = nivel(y); if (y < 0 || f >= 24) return 0; const q = (Math.atan2(z, x) / TAU + 1) * n, a = Math.floor(f) * n, i = Math.floor(q) % n, j = (i + 1) % n; return lerp(Math.max(S[a + i], S[a + n + i]), Math.max(S[a + j], S[a + n + j]), q - Math.floor(q)); } };
  }
  function colisiones(x, z, R, out) { // cuerpos sólidos cerca: cilindros, domos, cajas y siluetas
    let nuevas = 0; out.length = 0; cercanas(x, z, R + 40, (it) => {
      if (!SIN_SILUETA.test(it.e.palabra)) { const e = it.e, bs = e.lotes[it.v][0].geo.boundingSphere, rb = Math.hypot(bs.center.x, bs.center.z) + bs.radius; let S = (e.sil ||= [])[it.v]; for (let k = 0; k < it.p.length; k += 6) { const s = it.p[k + 3], dd = Math.hypot(it.p[k] - x, it.p[k + 2] - z); if (dd > R + (S ? S.r : rb) * s) continue; if (!S) { if (nuevas++) break; S = e.sil[it.v] = silueta(e, it.v); } out.push({ t: 'silueta', x: it.p[k], y: it.p[k + 1], z: it.p[k + 2], S, s, sy: it.p[k + 5], cg: Math.cos(it.p[k + 4]), sg: Math.sin(it.p[k + 4]), e }); } }
      const cs = it.e.col; if (!cs) return; for (let k = 0; k < it.p.length; k += 6) { const px = it.p[k], py = it.p[k + 1], pz = it.p[k + 2], s = it.p[k + 3], g = it.p[k + 4], sy = it.p[k + 5]; const dd = Math.hypot(px - x, pz - z); if (dd > R + it.e.talla * s * 1.5 + 30) continue; const cg = Math.cos(g), sg = Math.sin(g); for (const c of cs) { const lx = (c.x || 0) * s, lz = (c.z || 0) * s, cx = px + lx * cg + lz * sg, cz = pz - lx * sg + lz * cg, r = (c.r || Math.hypot(c.hx, c.hz)) * s; if (Math.hypot(cx - x, cz - z) > R + r) continue; out.push({ t: c.t, x: cx, z: cz, y: py + (c.y || 0) * sy, r, h: c.h * sy, hx: (c.hx || 0) * s, hz: (c.hz || 0) * s, cg, sg, e: it.e }); } } }); return out;
  }
  function mirar(ori, dir, alcance) { // lo que hay en el punto de mira
    let mejor = null, nota = 1e9; cercanas(ori.x, ori.z, alcance, (it) => { const e = it.e; if (e.palabra === 'cantos') return; for (let k = 0; k < it.p.length; k += 6) { const s = it.p[k + 3], h = e.talla * it.p[k + 5]; const vx = it.p[k] - ori.x, vz = it.p[k + 2] - ori.z, vy0 = it.p[k + 1] - ori.y; const dh = Math.hypot(vx, vz); if (dh > alcance + h) continue; const yy = clamp(ori.y + dir.y / Math.max(0.05, Math.hypot(dir.x, dir.z)) * dh, it.p[k + 1] + h * 0.1, it.p[k + 1] + h * 0.95) - ori.y; const l = Math.hypot(vx, yy, vz) || 1, ca = (vx * dir.x + yy * dir.y + vz * dir.z) / l; const an = Math.acos(clamp(ca, -1, 1)), tam = Math.atan2(Math.max(0.35, h * 0.3), l); if (an > tam + 0.03) continue; const n = l * (0.6 + an / tam); if (n < nota) { nota = n; mejor = { e, x: it.p[k], y: it.p[k + 1] + h * 0.55, z: it.p[k + 2], alto: h, dist: l }; } } }); return mejor;
  }
  function luces(cam, n, out) { // plantas y cristales que más alumbran cerca de la cámara
    out.length = 0; cercanas(cam.x, cam.z, 26, (it) => { const e = it.e; if (!e.luz) return; for (let k = 0; k < it.p.length; k += 6) { const h = e.talla * it.p[k + 5], dx = it.p[k] - cam.x, dy = it.p[k + 1] + h * 0.6 - cam.y, dz = it.p[k + 2] - cam.z, d = Math.hypot(dx, dy, dz); if (d > 34) continue; const f = e.luz * Math.min(2.2, 0.5 + h * 0.16) / (1 + d * d * 0.012); out.push({ f, x: it.p[k], y: it.p[k + 1] + h * 0.6, z: it.p[k + 2], r: clamp(5 + h * 1.6, 5, 22), k: e.luz, c: (e.mat === 'cristal' ? C.cristal[1] : e.i % 2 ? C.luz2 : C.luz) }); } }); out.sort((a, b2) => b2.f - a.f); if (out.length > n) out.length = n; return out;
  }
  function dispose() { for (const L of lotes) { L.mesh.dispose(); L.geo.dispose(); } mats.dispose(); for (const c of Object.values(CAPAS)) c.casillas.clear(); }
  return { grupo, update, dispose, especies, colores: C, colisiones, mirar, luces, usarCamara(c) { camara = c; }, get pendientes() { return Object.values(CAPAS).reduce((s, c) => s + c.cola.length, 0); }, lotes, CAPAS, construir, materiales: mats, escala(k) { for (const c of Object.values(CAPAS)) { c.radio0 ??= c.radio; c.radio = c.radio0 * (c.id === 'x' ? Math.max(0.7, k) : k); c.ci = null; } ult.gen = -1; }, refrescar() { ult.gen = -1; ult.x = 1e9; } };
}
