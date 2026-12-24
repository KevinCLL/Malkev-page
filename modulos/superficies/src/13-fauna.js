
/* ---------------------------------------------------------------------
   Fauna: especies del planeta (salen de la semilla) y su comportamiento.
   Manadas que pastan, vigilan y huyen; reptantes; voladores que planean en
   círculos; bandadas; globos y medusas de aire; gigantes a lo lejos y
   leviatanes que saltan del agua. La CPU decide dónde va cada animal y la
   GPU mueve patas, alas y tentáculos.
   --------------------------------------------------------------------- */
const EPITETOS_BICHO = ['gregarius', 'placidus', 'cursor', 'noctivagus', 'malkeviae', 'curiosus', 'velifer', 'longicollis', 'radians', 'altivolans', 'mansuetus', 'umbrae', 'errabundus', 'silens', 'lucifer', 'imperator', 'tardus', 'saltator', 'celestis', 'minimus'];
const difAng = (a, b) => { const d = a - b; return Math.atan2(Math.sin(d), Math.cos(d)); };

function pielDe(P, r, k) { // tonos de cada especie: ni como el suelo ni como las demás
  const E = P.estilo, F = P.florCol, ht = colorHSL(P.pal.tierra[1]).h, luz = k % 2 ? F.luz2 : F.luz, luz2 = k % 2 ? F.luz : F.luz2, gris = (v) => new THREE.Color(v, v, v * 1.06);
  if (E === 'tinta') return { base: gris(0.018), vientre: gris(0.11), dibujo: gris(0.42), pata: gris(0.012), cuerno: gris(0.3), ala: gris(0.05), ojo: gris(0.8), luz: F.luz.clone(), luz2: F.luz2.clone() };
  if (E === 'tablero') { const n = k % 2; return { base: gris(n ? 0.03 : 0.72), vientre: gris(n ? 0.08 : 0.84), dibujo: gris(n ? 0.6 : 0.05), pata: gris(n ? 0.02 : 0.6), cuerno: new THREE.Color(0.7, 0.5, 0.18), ala: gris(n ? 0.06 : 0.8), ojo: gris(0.02), luz: luz.clone(), luz2: luz2.clone() }; }
  if (E === 'metal' || E === 'maquina' || E === 'ciudad') { const m = E === 'maquina' ? hsl(0.09, 0.55, 0.32) : gris(0.42); return { base: m, vientre: m.clone().multiplyScalar(1.4), dibujo: gris(0.06), pata: m.clone().multiplyScalar(0.6), cuerno: gris(0.6), ala: m.clone().multiplyScalar(1.2), ojo: luz.clone(), luz: luz.clone(), luz2: luz2.clone(), metal: 1 }; }
  if (E === 'papel') { const q = [hsl(0.02, 0.7, 0.62), hsl(0.58, 0.55, 0.62), hsl(0.13, 0.75, 0.62), hsl(0.42, 0.4, 0.6)][k % 4]; return { base: q, vientre: gris(0.82), dibujo: q.clone().multiplyScalar(0.55), pata: gris(0.7), cuerno: gris(0.8), ala: q.clone().lerp(gris(0.9), 0.35), ojo: gris(0.03), luz: luz.clone(), luz2: luz2.clone() }; }
  const frio = P.temperatura < -25 || P.arq === 'hielo' || P.arq === 'tundra', cristal = P.arq === 'cristal' || E === 'diamante';
  const tonos = [ht + 0.5 + r.range(-0.07, 0.07), colorHSL(F.flor[k % 3]).h, r.range(0.05, 0.11), r.range(0.70, 0.80), ht + r.range(0.08, 0.16), 0.55 + r.range(-0.05, 0.05)]; const h = tonos[(k * 2 + r.int(0, 2)) % tonos.length];
  const s = cristal ? r.range(0.4, 0.8) : frio ? r.range(0.06, 0.3) : r.range(0.24, 0.62), l = cristal ? r.range(0.28, 0.5) : frio ? r.range(0.26, 0.62) : r.range(0.14, 0.36), claro = r.chance(0.5);
  return {
    base: hsl(h, s, l), vientre: hsl(h + r.range(-0.05, 0.05), s * 0.5, clamp(l * 1.8 + 0.10, 0.2, 0.78)), dibujo: claro ? hsl(h + r.pick([0.5, 0.12, -0.12, 0.33]), Math.min(1, s * 1.4), clamp(l * 1.9, 0.24, 0.62)) : hsl(h + r.range(-0.08, 0.08), s * 0.9, l * 0.26),
    pata: hsl(h, s * 0.7, l * 0.4), cuerno: r.chance(0.6) ? hsl(0.10, 0.28, r.range(0.3, 0.55)) : hsl(h, 0.2, 0.06), ala: hsl(h + r.range(-0.12, 0.12), Math.min(1, s * 1.2), clamp(l * 1.5, 0.14, 0.6)), ojo: new THREE.Color(0.012, 0.010, 0.02), luz: luz.clone(), luz2: luz2.clone(),
  };
}

/** Fichas de especie: cuerpo, tamaño, velocidades y costumbres. */
const CRIA = {
  pastadores(r, P, k) {
    if (P.estilo === 'pixel') return { nombre: ['Bloquino', 'Cubeja'][k % 2], plan: 'tierra', hacer: (M, q, C, d) => bichoBloques(M, q, C, d, { u: 0.17, pata: k ? 2 : 3, lana: k % 2, cuernos: !(k % 2) }), alto: 1.3, largo: 1.6, radio: 0.6, grupos: 3, n: [3, 6], v: [1.1, 5.5], miedo: 8, paso: 1.0, bl: true };
    const forma = r.weighted([['vela', 1.1], ['cuello', 1.3], ['cornudo', 1.4], ['acorazado', 1], ['trompudo', 0.8], ['hexa', 1.1], ['musgoso', P.flora.densidad > 0.5 ? 0.9 : 0], ['cristalino', P.arq === 'cristal' ? 3 : 0.15]]);
    const chico = k % 2 === 1, e = chico ? r.range(0.5, 0.8) : r.range(1.15, 2.1), pares = forma === 'hexa' ? 3 : r.chance(0.12) ? 3 : 2;
    const g = { L: r.range(1.5, 2.1), R: r.range(0.36, 0.5), H: r.range(0.85, 1.25) * (forma === 'acorazado' ? 0.62 : 1), ancho: r.range(0.02, 0.22), joroba: r.chance(0.35) ? r.range(0.3, 0.7) : 0, cuesta: r.range(-0.12, 0.35), cuello: r.range(0.6, 1.0), angC: r.range(0.45, 0.95), curva: r.range(0.35, 0.75), cab: r.range(0.30, 0.42), hocico: r.range(0.9, 1.5), morro: r.pick(['recto', 'ancho', 'pico', 'recto']), ojos: r.weighted([[1, 3], [2, 1.2], [3, 0.4]]), ojoTam: r.range(0.8, 1.25), pares, gros: r.range(0.24, 0.36), rodilla: r.range(0.45, 0.58), zancada: 0.42, abre: r.range(0, 0.12), cola: r.range(0.5, 1.3), colaCae: r.range(0.2, 0.8), colaR: r.range(0.18, 0.42), colaFin: r.pick(['mechon', null, 'maza', 'farol']), pie: r.pick(['casco', 'casco', 'garra']), orejas: r.chance(0.6) ? r.range(0.6, 1.3) : 0, lunares: r.chance(0.2 + P.biolum * 0.6), perfil: [0.9, r.range(0.9, 1.1), r.range(0.95, 1.15), r.range(1.0, 1.15), 0.98] };
    if (forma === 'vela') { g.dorso = 'vela'; g.dorsoAlto = r.range(1.6, 2.8); } if (forma === 'cuello') { g.cuello = r.range(1.6, 2.6); g.angC = r.range(1.0, 1.3); g.curva = r.range(0.45, 0.7); g.cab *= 0.86; g.H *= 1.25; } if (forma === 'cornudo') g.cuernos = { n: r.chance(0.25) ? 2 : 1, largo: r.range(1.6, 3.4), vuelta: r.range(0.2, 2.4), abre: r.range(0.3, 0.9), atras: r.range(-0.4, 1), grosor: r.range(0.8, 1.4), ramas: r.chance(0.4), luz: r.chance(0.4) };
    if (forma === 'acorazado') { g.dorso = 'placas'; g.dorsoAlto = r.range(1.2, 2.0); g.ancho = r.range(0.25, 0.5); g.R *= 1.15; g.colaFin = 'maza'; g.gros *= 1.25; } if (forma === 'trompudo') { g.trompa = r.range(0.9, 1.6); g.morro = 'trompa'; g.orejas = r.range(1.2, 2.2); g.R *= 1.2; g.gros *= 1.35; } if (forma === 'hexa') { g.L *= 1.25; g.antenas = r.chance(0.6); g.dorso = r.pick([null, 'puas', 'vela']); g.dorsoAlto = r.range(0.7, 1.3); } if (forma === 'musgoso') g.dorso = 'musgo'; if (forma === 'cristalino') { g.dorso = 'cristales'; g.dorsoAlto = r.range(1.1, 1.9); }
    if (!g.cuernos && !g.dorso && r.chance(0.5)) g.cuernos = { n: 1, largo: r.range(0.7, 1.5), vuelta: r.range(0.1, 1.2), abre: r.range(0.1, 0.5), atras: r.range(-0.3, 0.8), grosor: 1.1 };
    const n = { vela: ['Velero de pradera', 'Dorsovela'], cuello: ['Cuellilargo', 'Oteador'], cornudo: ['Cornalunas', 'Astado errante'], acorazado: ['Lomoescudo', 'Placoide'], trompudo: ['Trompavaga', 'Sorbellanos'], hexa: ['Sexápodo', 'Seiscascos'], musgoso: ['Portamusgo', 'Loma andante'], cristalino: ['Lomocristal', 'Drusero'] }[forma][k % 2];
    return { nombre: n, plan: 'tierra', hacer: (M, q, C, d) => bestia(M, q, C, d, g), esc: e, alto: (g.H + g.R * 2 + (forma === 'cuello' ? g.cuello * 0.9 : 0.2)) * e, largo: g.L * e, radio: Math.max(g.R * 1.4, g.L * 0.42) * e, grupos: chico ? 3 : 2, n: chico ? [4, 7] : [2, 5], v: [r.range(0.7, 1.1) * Math.sqrt(e), r.range(5.5, 8.5) * (chico ? 1.1 : 1) * Math.sqrt(e)], miedo: chico ? 11 : 7, curioso: r.chance(0.45), paso: 4 * g.H * Math.sin(0.42) * e, pasta: true };
  },
  gigantes(r, P, k) {
    const g = { L: r.range(2.6, 3.4), R: r.range(0.62, 0.86), H: r.range(4.6, 6.6), ancho: 0.12, joroba: r.range(0, 0.7), cuesta: r.range(0, 0.35), cuello: r.range(2.4, 4.2), angC: r.range(0.75, 1.15), curva: r.range(0.45, 0.8), cab: r.range(0.42, 0.58), hocico: r.range(1.1, 1.7), morro: r.pick(['recto', 'trompa']), trompa: r.chance(0.5) ? r.range(1.5, 3) : 0, ojos: 2, ojoLuz: true, pares: r.pick([2, 3, 3]), gros: r.range(0.17, 0.24), rodilla: r.range(0.5, 0.62), zancada: 0.24, abre: r.range(0.3, 0.9), cola: r.range(1.6, 3), colaCae: 0.5, colaFin: 'farol', pie: 'casco', dorso: r.pick(['musgo', 'vela', 'puas', 'cristales']), dorsoAlto: r.range(0.8, 1.6), lunares: true, orejas: 0 };
    const e = r.range(3.4, 6.2); return { nombre: ['Zancudo colosal', 'Caminante de nubes'][k % 2], plan: 'tierra', gigante: true, hacer: (M, q, C, d) => bestia(M, q, C, d, g), esc: e, alto: (g.H + g.R * 2 + g.cuello * 0.8) * e, largo: g.L * e, radio: g.L * 0.5 * e, grupos: 1, n: [2, 3], v: [e * 0.62, e * 0.7], miedo: 0, paso: 4 * g.H * Math.sin(0.24) * e, pasta: true };
  },
  reptantes(r, P, k) {
    const forma = P.estilo === 'pixel' ? 'cangrejo' : r.weighted([['ciempies', 1.2], ['cangrejo', 1.3], ['babosa', P.temperatura > 60 || P.temperatura < -60 ? 0.2 : 1.2], ['aguijon', 0.9], ['corredor', 1.0]]), e = r.range(0.7, 1.25);
    if (forma === 'babosa') { const g = { R: r.range(0.26, 0.4), largo: r.range(1.2, 1.9), concha: r.chance(0.55) ? r.range(1.5, 2.3) : 0 }; return { nombre: g.concha ? 'Caracol farero' : 'Babosa de penachos', plan: 'tierra', reptil: true, hacer: (M, q, C, d) => babosa(M, q, C, d, g), esc: e, alto: g.R * (g.concha ? 3.2 : 2.2) * e, largo: g.largo * e, radio: g.R * 1.2 * e, grupos: 2, n: [2, 4], v: [0.16, 0.4], miedo: 0, paso: 0.9 * e, brilla: 0.5 }; }
    const g = forma === 'ciempies' ? { seg: r.int(8, 13), R: r.range(0.16, 0.24), largo: r.range(1.6, 2.6), alto: r.range(0.9, 1.3), ancho: 1.15, perfil: [0.8, 1.05, 1, 0.9, 0.5], serpea: r.range(0.12, 0.24), pata: r.range(1.5, 2.4), antenas: r.range(2, 3.4), placa: true, luces: r.chance(0.3 + P.biolum * 0.7), ojos: 2 }
      : forma === 'cangrejo' ? { seg: 2, R: r.range(0.32, 0.5), largo: r.range(0.5, 0.75), alto: r.range(1.0, 1.7), ancho: r.range(1.3, 1.9), perfil: [0.9, 1], pata: r.range(1.8, 2.8), rodilla: r.range(0.45, 0.8), pinzas: r.range(0.9, 1.6), pedunculo: r.range(0.4, 0.9), ojos: 1, ojoTam: 1.5, placa: true, abanico: 1.7, luces: r.chance(0.5) }
        : forma === 'aguijon' ? { seg: 7, R: r.range(0.22, 0.34), largo: r.range(1.4, 2), alto: 1.0, ancho: 1.25, perfil: [0.9, 1.1, 0.95, 0.6, 0.35], arco: 0.2, aguijon: r.range(1.6, 2.6), pata: r.range(1.7, 2.3), patasA: 0.62, pinzas: r.range(1, 1.7), ojos: 3, ojoLuz: true, placa: true, abanico: 1.2 }
          : { seg: 3, R: r.range(0.24, 0.36), largo: r.range(0.8, 1.1), alto: r.range(1.6, 2.4), ancho: 1, perfil: [0.75, 0.9, 1.15], pata: r.range(2.2, 3.4), rodilla: r.range(0.8, 1.2), ojos: 3, ojoTam: 1.2, ojoLuz: r.chance(0.5), antenas: r.range(1, 2), luces: true, abanico: 1.8, gros: 0.7 };
    if (forma === 'cangrejo' && r.chance(0.4)) g.seg = 3, g.perfil = [0.8, 1, 0.8]; const rapido = forma === 'corredor';
    return { nombre: { ciempies: 'Milpatas de cinta', cangrejo: 'Cangrejo de tierra', aguijon: 'Aguijonero', corredor: 'Corredor de zancos' }[forma], plan: 'tierra', reptil: true, hacer: (M, q, C, d) => artropodo(M, q, C, d, g), esc: e, alto: g.R * (g.alto + 1 + (g.aguijon || 0) * 0.6) * e, largo: g.largo * e, radio: (g.R * g.ancho + g.R * g.pata * 0.5) * e, grupos: 3, n: rapido ? [3, 6] : [1, 4], v: rapido ? [1.4, 7] : [0.7, 4.2], miedo: rapido ? 9 : 5, curioso: r.chance(0.3), paso: 4 * g.R * g.pata * Math.sin(0.42) * e, aRatos: true, brilla: g.luces ? 0.4 : 0 };
  },
  voladores(r, P, k) {
    if (P.estilo === 'pixel') return { nombre: 'Cubipájaro', plan: 'aire', hacer: (M, q, C, d) => aveBloques(M, q, C, d, { u: 0.16 }), alto: 0.8, largo: 1, radio: 0.7, grupos: 2, n: [3, 5], v: [6, 9], bate: 2.4, planea: 0.4, cota: [10, 26], vuelta: [16, 40], bl: true };
    if (P.estilo === 'papel') return { nombre: 'Grulla de papel', plan: 'aire', hacer: (M, q, C, d) => grulla(M, q, C, d, { u: 0.5 }), alto: 1, largo: 1.6, radio: 1.2, grupos: 2, n: [3, 6], v: [5, 8], bate: 1.5, planea: 0.6, cota: [8, 30], vuelta: [18, 46], bl: true };
    const tipo = r.weighted([['ave', 1.7], ['manta', 1.1], ['dragon', 1], ['insecto', P.temperatura > 0 ? 0.8 : 0.1]]), chico = k % 2 === 1, e = tipo === 'insecto' ? r.range(0.5, 0.9) : chico ? r.range(0.7, 1.1) : r.range(1.5, 3.0);
    const g = tipo === 'manta' ? { tipo, env: r.range(1.3, 1.9), cuerpo: r.range(1.2, 1.7), gordo: 0.16, cuerda: r.range(1.2, 1.7), bate: r.range(0.3, 0.45), cola: r.range(0.9, 1.7), colaTipo: 'latigo', membrana: 0.25, flecha: 0.25, alaLuz: true, ojos: 1, ojoLuz: true }
      : tipo === 'insecto' ? { tipo, env: r.range(1.0, 1.4), cuerpo: 1.3, gordo: 0.12, cuerda: r.range(0.26, 0.4), bate: 0.5, alas: 2, cola: 0, membrana: 1, ojos: 1, ojoTam: 2, alaLuz: r.chance(0.5) }
        : tipo === 'dragon' ? { tipo, env: r.range(1.5, 2.1), cuerpo: r.range(1.3, 1.7), gordo: 0.14, cuerda: r.range(0.6, 0.9), bate: r.range(0.55, 0.75), alas: r.pick([1, 2]), cola: r.range(1, 1.7), colaTipo: r.pick(['cintas', 'latigo']), membrana: 0.9, punta: 1.7, codo: 0.2, pico: r.range(0.8, 1.6), cresta: true, ojos: 2, ojoLuz: r.chance(0.5), alaLuz: r.chance(0.4) }
          : { tipo, env: r.range(1.2, 1.9), cuerpo: r.range(0.9, 1.2), gordo: 0.17, cuerda: r.range(0.42, 0.66), bate: r.range(0.6, 0.85), cola: r.range(0.5, 1.3), colaTipo: r.pick(['abanico', 'cintas', 'abanico']), membrana: 0.35, flecha: r.range(0.05, 0.3), codo: r.range(0.08, 0.2), pico: r.range(0.8, 2.2), cresta: r.chance(0.4), ojos: 1 };
    return { nombre: { ave: ['Planeador de cresta', 'Pico errante'], manta: ['Manta de cielo', 'Raya del viento'], dragon: ['Dragoncillo', 'Alacinta'], insecto: ['Libélula vidriera', 'Zumbador'] }[tipo][k % 2], plan: 'aire', hacer: (M, q, C, d) => volador(M, q, C, d, g), esc: e, alto: 0.7 * e, largo: g.cuerpo * e, radio: g.env * 0.7 * e, grupos: 2, n: chico || tipo === 'insecto' ? [3, 6] : [2, 4], v: tipo === 'insecto' ? [4, 7] : [6.5 * Math.sqrt(e), 9.5 * Math.sqrt(e)], bate: tipo === 'insecto' ? 11 : (tipo === 'manta' ? 0.6 : 1.9) / Math.sqrt(e), planea: tipo === 'insecto' ? 0 : tipo === 'manta' ? 0 : r.range(0.45, 0.8), cota: tipo === 'insecto' ? [2.2, 7] : [12, 46], vuelta: tipo === 'insecto' ? [5, 14] : [18, 60], brilla: g.alaLuz ? 0.35 : 0 };
  },
  bandadas(r, P) {
    const papel = P.estilo === 'papel', bl = P.estilo === 'pixel', g = { tipo: 'ave', env: r.range(0.42, 0.6), cuerpo: 0.42, gordo: 0.18, cuerda: r.range(0.16, 0.24), bate: 0.85, cola: 0.5, colaTipo: 'abanico', membrana: 0.4, pico: 1, ojos: 1, flecha: 0.2 };
    return { nombre: papel ? 'Mil grullas' : r.pick(['Nubecilla', 'Murmuradores', 'Vencejos de sombra']), plan: 'bandada', hacer: (M, q, C, d) => (papel ? grulla(M, q, C, d, { u: 0.24 }) : bl ? aveBloques(M, q, C, d, { u: 0.09 }) : volador(M, q, C, Math.max(1, d), g)), esc: 1, alto: 0.4, largo: 0.6, radio: 0.4, grupos: 1, n: [70, 90], v: [9, 15], bate: 5, planea: 0.3, cota: [14, 46], bl: papel || bl };
  },
  flotantes(r, P, k) {
    const g = { forma: r.pick(['globo', 'seta', 'globo', 'disco']), alto: r.range(0.9, 1.5), gajos: r.int(5, 9), onda: r.range(0.02, 0.07), fleco: 0, tent: r.int(5, 9), largo: r.range(1.6, 3.2), grosor: r.range(1, 1.8), brazos: r.chance(0.4) ? 3 : 0 }, e = k % 2 ? r.range(0.22, 0.4) : r.range(0.5, 1.0);
    return { nombre: { globo: 'Globo pastor', seta: 'Sombrerillo flotante', disco: 'Platillo dormido' }[g.forma], plan: 'flota', mat: 'gel', hacer: (M, q, C, d) => medusa(M, q, C, d, g), esc: e, alto: (g.alto + g.largo * 0.8) * e, largo: 2 * e, radio: 1.1 * e, grupos: 2, n: [3, 7], v: [0.5, 1.1], pulso: r.range(0.22, 0.4) / Math.sqrt(e), cota: [g.largo * e + 0.7, g.largo * e + 6], brilla: 0.9 };
  },
  medusas(r, P) {
    const g = { forma: r.pick(['campana', 'seta', 'campana']), alto: r.range(0.7, 1.2), gajos: r.int(6, 12), onda: 0.03, fleco: r.range(0.08, 0.2), tent: r.int(9, 16), largo: r.range(3, 5.5), grosor: r.range(0.8, 1.4), brazos: r.int(3, 5) }, e = r.range(1.7, 3.6);
    return { nombre: 'Medusa celeste', plan: 'flota', mat: 'gel', hacer: (M, q, C, d) => medusa(M, q, C, d, g), esc: e, alto: (g.alto + g.largo * 0.7) * e, largo: 2 * e, radio: 1.1 * e, grupos: 2, n: [3, 5], v: [0.8, 1.6], pulso: r.range(0.14, 0.24), cota: [g.largo * e * 0.9 + 4, g.largo * e * 0.9 + 34], brilla: 1.2 };
  },
  marinos(r, P) {
    const g = { largo: r.range(13, 24), gordo: r.range(0.10, 0.14), dorsales: r.int(1, 3), aleta: r.range(0.7, 1.5), cuerno: r.chance(0.4) }; return { nombre: r.pick(['Leviatán de bruma', 'Ballena de cristal', 'Lomo de tormenta']), plan: 'mar', hacer: (M, q, C, d) => leviatan(M, q, C, d, g), esc: 1, alto: g.largo * g.gordo * 2.4, largo: g.largo, radio: g.largo * 0.3, grupos: 1, n: [2, 3], v: [4.5, 6.5], paso: g.largo * 0.55, brilla: 0.3 };
  },
};

const GLSL_BICHO = /* glsl */`
attribute vec4 aDat; attribute vec4 aA; attribute vec4 aB; attribute vec4 iA; attribute vec4 iB;
varying vec4 vSpDat; varying vec3 vSpLoc; varying vec3 vSpLN; varying vec4 vSpI;
uniform float uBrinco;
void spGira(inout vec2 p,float a){ float c=cos(a),s=sin(a); p=vec2(p.x*c-p.y*s,p.x*s+p.y*c); }
void spViva(inout vec3 p,inout vec3 n){
  float T2=6.2831853,ti=aB.x,am=iA.y,f0=iA.x*T2,fa=(iA.x+aB.y)*T2,se=iA.w*40.0;
  if(ti<0.5){ p.xy*=1.0+0.012*sin(uT*1.7+se); }
  else if(ti<1.5){
    float k=-aB.z*(0.06+1.15*max(0.0,cos(fa)))*min(am,1.2); vec2 q=p.yz-aA.zw; spGira(q,k); p.yz=q+aA.zw; q=n.yz; spGira(q,k); n.yz=q;
    float h=sin(fa)*aB.w*am; q=p.yz-aA.xy; spGira(q,h); p.yz=q+aA.xy; q=n.yz; spGira(q,h); n.yz=q;
  }else if(ti<2.5){
    float sd=sign(position.x),A=aB.w*(0.10+0.90*am),f=(sin(fa)*A+0.10*(1.0-am))*sd,g=(sin(fa-1.25)*A*0.8-0.10*(1.0-am))*sd*aB.z; vec2 b=vec2(aA.z*sd,aA.w),q=p.xy-b; spGira(q,g); p.xy=q+b; q=n.xy; spGira(q,g); n.xy=q;
    b=vec2(aA.x*sd,aA.y); q=p.xy-b; spGira(q,f); p.xy=q+b; q=n.xy; spGira(q,f); n.xy=q;
  }else if(ti<3.5){ p.x+=(sin(uT*aA.x+se-aB.y)*0.6+sin(f0*aA.y-aB.y)*am*0.8)*aB.z*aB.w; }
  else if(ti<4.5){ float w=aB.z*(0.35+0.65*aB.z)*aB.w; p.x+=sin(uT*0.9+se+aB.y+aB.z*4.2)*w; p.z+=cos(uT*0.75+se*0.7+aB.y*1.7+aB.z*3.6)*w; p.y+=sin(f0-1.0-aB.z*2.0)*0.07; p.xz*=1.0-0.12*(0.5+0.5*sin(f0-0.7)); }
  else if(ti<5.5){ float c=pow(0.5+0.5*sin(f0),1.7); p.xz*=1.0-aB.w*c*aB.z; p.y+=c*0.10*(1.0-aB.z*0.5); }
  else if(ti<6.5){
    float a=-(iA.z*aB.w+0.035*sin(uT*0.9+se)+0.05*sin(f0*2.0)*am)*aB.z; vec2 q=p.yz-aA.xy; spGira(q,a); p.yz=q+aA.xy; q=n.yz; spGira(q,a); n.yz=q;
    float y=-iB.z*aB.z; q=vec2(p.x,p.z-aA.y); spGira(q,y); p.x=q.x; p.z=q.y+aA.y; q=n.xz; spGira(q,y); n.xz=q;
  }else if(ti<7.5){ p.y+=sin(f0-aB.y)*aB.z*aB.w*(0.35+0.65*min(am,1.0)); }
  else if(ti<8.5){ float sd=sign(position.x),a=-sin(fa)*aB.w*am*sd; vec2 b=vec2(aA.x*sd,aA.y),q=p.xz-b; spGira(q,a); p.xz=q+b; p.y+=max(0.0,cos(fa))*aB.z*aA.z*min(am,1.0); }
  else{ float w=aB.z*aB.z; p.y+=(sin(fa-abs(p.x)*aA.x)*(0.25+0.75*am)+0.12)*w*aB.w; }
  if(ti<0.5||(ti>2.5&&ti<3.5)||(ti>5.5&&ti<6.5))p.y+=uBrinco*min(am,1.3)*(0.5-0.5*cos(f0*2.0));
}
`;
const BICHO_NORMAL = 'vec3 objectNormal=vec3(normal);vec3 spP=vec3(position);spViva(spP,objectNormal);\n#ifdef USE_TANGENT\nvec3 objectTangent=vec3(tangent.xyz);\n#endif\n';
const BICHO_INICIO = 'vec3 transformed=spP;vSpDat=aDat;vSpLoc=position;vSpLN=normal;vSpI=vec4(iA.w,iB.x,iB.y,0.0);';

function crearFauna(P, U, campo, Q, flora) {
  if (!P.fauna.tipos.length || P.fauna.vida < 0.03 || Q.fauna <= 0) return null;
  const grupo = new THREE.Group(); grupo.name = 'sp-fauna'; const rng = makeRng(P.seed, 'fauna'), vida = clamp(P.fauna.vida, 0.2, 1.15), nubes = P.arq === 'nubes', especies = [], grupos = [], basura = [], agua = campo.liquido && (campo.liquido.tipo === 'agua' || campo.liquido.tipo === 'exotico');
  const plano = P.estilo === 'pixel' || P.estilo === 'papel' || P.estilo === 'diamante'; let kEsp = 0;
  const texSuelo = (x, z) => campo.altura(x, z);

  /* --- especies del planeta --- */
  const cuantas = { pastadores: vida > 0.5 ? 2 : 1, reptantes: vida > 0.55 ? 2 : 1, voladores: vida > 0.6 ? 2 : 1, bandadas: 1, flotantes: vida > 0.7 ? 2 : 1, medusas: 1, gigantes: 1, marinos: 1 };
  for (const t of P.fauna.tipos) {
    if (!CRIA[t] || (nubes && (t === 'pastadores' || t === 'reptantes' || t === 'gigantes' || t === 'marinos')) || (t === 'marinos' && !agua)) continue;
    for (let k = 0; k < cuantas[t]; k++) {
      const r = makeRng(P.seed, 'bicho-' + t + k), f = CRIA[t](r, P, k), C = pielDe(P, r, kEsp++); f.tipo = t; f.C = C; f.esc = f.esc || 1; f.i = especies.length;
      f.latin = makeWord(makeRng(P.seed, 'latin-' + t + k), 2, 3) + ' ' + rng.pick(EPITETOS_BICHO); f.clase = { tierra: f.gigante ? 'Coloso' : f.reptil ? 'Reptante' : 'Herbívoro', aire: 'Volador', bandada: 'Bandada', flota: 'Flotante', mar: 'Leviatán' }[f.plan];
      if (especies.some((o) => o.nombre === f.nombre)) f.nombre += ' ' + ['menor', 'pálido', 'del crepúsculo', 'errante'][especies.length % 4];
      especies.push(f);
    }
  }
  if (!especies.length) return null;

  /* --- materiales: el mismo programa, con los colores de cada especie --- */
  const suelo = P.pal.tierra[1].clone().multiplyScalar(0.35);
  function material(e, r) {
    const gel = e.mat === 'gel', C = e.C, pl = plano || e.bl; const u = { uBrinco: { value: e.plan === 'tierra' && !e.reptil ? 0.035 : 0 }, uPat: { value: new THREE.Vector4(r.int(0, 3), r.range(0.35, 0.9) / Math.sqrt(e.esc) * (e.gigante || e.plan === 'mar' ? 0.5 : 1), pl ? 0 : r.range(0.6, 1), r.chance(0.3 + P.biolum * 0.5) ? r.range(0.5, 1) : 0) }, uColB: { value: C.dibujo }, uColL: { value: C.luz }, uSueloRef: { value: suelo } };
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: C.metal ? 0.36 : gel ? 0.3 : 0.74, metalness: C.metal ? 0.7 : 0, side: THREE.DoubleSide, flatShading: !!pl, transparent: gel, depthWrite: !gel });
    parchear(m, U, 'bicho' + (gel ? 'g' : '') + (pl ? 'p' : ''), { uniforms: u, vertPars: GLSL_BICHO, vertNormal: BICHO_NORMAL, vertBegin: BICHO_INICIO, fragPars: 'varying vec4 vSpDat;varying vec3 vSpLoc;varying vec3 vSpLN;varying vec4 vSpI;uniform vec4 uPat;uniform vec3 uColB;uniform vec3 uColL;uniform vec3 uSunCol;float spDib;\n' + GLSL_ESPEJO,
      color: /* glsl */`
        { float lom=smoothstep(-0.35,0.45,vSpLN.y); vec2 pu=(abs(vSpLN.x)>0.6?vSpLoc.zy:vSpLoc.zx)*uPat.y*0.5+vSpI.x*7.3; vec4 pt=texture2D(uTexN,pu); float m=0.0;
          if(uPat.x<0.5)m=smoothstep(0.50,0.58,pt.g); else if(uPat.x<1.5)m=smoothstep(0.1,0.45,sin(vSpLoc.z*uPat.y*26.0+pt.r*8.0)); else if(uPat.x<2.5)m=smoothstep(0.15,0.6,pt.b); else m=smoothstep(0.46,0.58,pt.r);
          spDib=m*vSpDat.x*lom*uPat.z; diffuseColor.rgb=mix(diffuseColor.rgb,uColB,spDib); diffuseColor.rgb*=(0.80+0.40*pt.a)*(0.82+0.36*vSpI.y); }`,
      rough: 'roughnessFactor=mix(roughnessFactor,0.07,step(0.9,vSpDat.w));',
      emis: 'totalEmissiveRadiance+=vColor*vSpDat.y*(0.22+1.5*uNight+vSpI.z)*(0.8+0.2*sin(uT*1.4+vSpI.x*30.0+vSpLoc.z))+uColL*spDib*uPat.w*(uNight*0.55+vSpI.z*0.4)*(0.55+0.45*sin(uT*1.1+vSpLoc.z*2.5+vSpI.x*20.0));',
      luz: /* glsl */`
        #if NUM_DIR_LIGHTS > 0
        { float spTr=max(dot(-normal,directLight.direction),0.0)*0.6+pow(max(dot(-geometryViewDir,directLight.direction),0.0),4.0)*0.7; reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*spTr*vSpDat.z*RECIPROCAL_PI*1.2*spSombraNube(vSpWorld); }
        #endif`,
      final: gel ? /* glsl */`
        { vec3 gN=inverseTransformDirection(normal,viewMatrix),gV=normalize(vSpWorld-cameraPosition); float ri=pow(clamp(1.0-abs(dot(gN,gV)),0.0,1.0),1.5);
          outgoingLight+=vColor*(0.10+ri*0.9)*(0.16+0.9*uNight+vSpI.z*0.6)+spEspejo(gV,gN,0.2)*ri*0.35; diffuseColor.a=clamp(0.30+0.62*ri+vSpDat.y*0.45,0.0,1.0); }`
        : 'if(vSpDat.w>0.9){ vec3 gN=inverseTransformDirection(normal,viewMatrix),gV=normalize(vSpWorld-cameraPosition); outgoingLight+=spEspejo(gV,gN,0.05)*0.35; }' + (C.metal ? '\n{ vec3 gN=inverseTransformDirection(normal,viewMatrix),gV=normalize(vSpWorld-cameraPosition); outgoingLight+=spEspejo(gV,gN,0.3)*diffuseColor.rgb*0.7; }' : '') });
    m.customProgramCacheKey = () => 'sp-bicho' + (gel ? 'g' : '') + (pl ? 'p' : '') + (C.metal ? 'm' : ''); basura.push(m);
    let prof = null; if (!gel) { prof = profundidad(U, 'bicho', { uniforms: { uBrinco: u.uBrinco }, vertPars: GLSL_BICHO, vertBegin: 'vec3 objectNormal=vec3(normal);vec3 spP=vec3(position);spViva(spP,objectNormal);vec3 transformed=spP;vSpDat=aDat;vSpLoc=position;vSpLN=normal;vSpI=vec4(0.0);' }); prof.side = THREE.DoubleSide; basura.push(prof); }
    return { m, prof };
  }

  /* --- población --- */
  const K = vida * Q.fauna; const sello = (x) => fract(Math.sin(x * 127.1) * 43758.5453);
  for (const e of especies) {
    const r = makeRng(P.seed, 'pob-' + e.i); const nG = Math.max(1, Math.round(e.grupos * lerp(0.6, 1, K))); e.gs = []; let total = 0;
    for (let g = 0; g < nG; g++) { const n = Math.max(e.plan === 'bandada' ? 18 : 1, Math.round(r.int(e.n[0], e.n[1]) * (e.gigante || e.plan === 'mar' ? 1 : lerp(0.55, 1, K)))); const G = { e, m: [], x: 0, z: 0, y: 0, tx: 0, tz: 0, modo: 'dormido', reloj: r() * 2, voz: 4 + r() * 20, ang: r() * TAU, sal: r() };
      for (let i = 0; i < n; i++) G.m.push({ g: G, e, x: 0, y: -1e4, z: 0, yaw: r() * TAU, v: 0, vy: 0, esc: e.esc * (i === 0 || e.gigante ? 1 : r.range(0.72, 1.08)) * (e.plan === 'tierra' && !e.reptil && n > 3 && i === n - 1 ? 0.55 : 1), fase: r(), amp: 0, cab: 0, cabO: 0, gir: 0, girO: 0, cabeceo: 0, alabeo: 0, sem: r(), tono: r(), luz: 0, modo: 'pastar', reloj: r() * 6, tx: 0, tz: 0, sonda: r() * 0.3, desvio: 0, tDesvio: 0, a: r() * TAU, rad: r(), cota: r(), sent: r.chance(0.5) ? 1 : -1, bate: 1, vx: 0, vz: 0 }); total += n; e.gs.push(G); grupos.push(G); }
    e.total = total; const mt = material(e, r); e.mat3 = mt.m; const nd = e.plan === 'bandada' ? 1 : 2; e.lod = [];
    for (let d = 0; d < nd; d++) {
      const M = new Criatura(); e.hacer(M, makeRng(P.seed, 'cuerpo-' + e.i), e.C, d ? (e.gigante || e.plan === 'mar' ? 1 : 2) : 0); const geo = M.geo(); const iA = new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4), iB = new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4); iA.setUsage(THREE.DynamicDrawUsage); iB.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('iA', iA); geo.setAttribute('iB', iB);
      const mesh = new THREE.InstancedMesh(geo, mt.m, total); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; mesh.matrixAutoUpdate = false; mesh.castShadow = Q.sombras > 0 && !!mt.prof && d === 0; mesh.receiveShadow = !e.mat; if (mt.prof) mesh.customDepthMaterial = mt.prof; if (e.mat === 'gel') mesh.renderOrder = 4;
      grupo.add(mesh); basura.push(geo); e.lod.push({ mesh, iA, iB, geo, n: 0 });
    }
  }

  /* --- sitio para cada grupo --- */
  const jug = { x: 0, y: 0, z: 0, dx: 0, dz: -1, corre: false, vuela: false };
  function pisable(e, x, z) { // ¿puede estar aquí un animal de tierra?
    if (Math.hypot(x, z) < campo.pad.r + 5 + e.radio) return false; const h = campo.altura(x, z); if (campo.liquido && h < (campo.liquido.tipo === 'hielo' ? -1e9 : campo.liquido.tipo === 'lava' ? 2.2 : e.gigante ? -e.alto * 0.12 : 0.35)) return false; const q = e.gigante ? 8 : 2.2; return Math.hypot(campo.altura(x + q, z) - h, campo.altura(x, z + q) - h) / q < (e.gigante ? 0.55 : e.reptil ? 0.85 : 0.5) || !!P.estilo;
  }
  function colocar(G, lejos) { // busca un sitio alrededor del jugador, mejor delante y sin que se vea aparecer
    const e = G.e, r0 = e.gigante ? 190 : e.plan === 'mar' ? 70 : e.plan === 'bandada' ? 60 : lejos ? 85 : 26, r1 = e.gigante ? 460 : e.plan === 'mar' ? 330 : e.plan === 'tierra' ? (lejos ? 150 : e.reptil ? 60 : 95) : 120;
    for (let k = 0; k < 14; k++) {
      const a = Math.atan2(jug.dx, jug.dz) + (lejos ? (Math.random() - 0.5) * 4.6 : (Math.random() - 0.5) * TAU), d = lerp(r0, r1, Math.random()), x = jug.x + Math.sin(a) * d, z = jug.z + Math.cos(a) * d;
      if (e.plan === 'tierra') { if (!pisable(e, x, z)) continue; } else if (e.plan === 'mar') { if (campo.altura(x, z) > -7 || campo.altura(x + 22, z) > -5 || campo.altura(x, z + 22) > -5 || campo.altura(x - 22, z) > -5 || campo.altura(x, z - 22) > -5) continue; }
      G.x = G.tx = x; G.z = G.tz = z; G.modo = 'pacer'; G.reloj = 8 + Math.random() * 20; const h = nubes ? -30 : Math.max(campo.altura(x, z), agua ? 0 : -1e9); G.y = h; G.ang = Math.random() * TAU;
      for (const i of G.m) {
        const ab = e.plan === 'tierra' ? (e.radio * 2.4 + 1) * Math.sqrt(G.m.length) : e.plan === 'flota' ? 5 + e.radio * 4 : e.plan === 'mar' ? 26 : 8, b = Math.random() * TAU, q = Math.sqrt(Math.random()) * ab; i.x = x + Math.cos(b) * q; i.z = z + Math.sin(b) * q; i.tx = i.x; i.tz = i.z; i.v = 0; i.nuevo = true; i.reloj = Math.random() * 5; i.modo = 'pastar';
        if (e.plan === 'tierra') { if (!pisable(e, i.x, i.z)) { i.x = x + (Math.random() - 0.5) * 2; i.z = z + (Math.random() - 0.5) * 2; } i.y = texSuelo(i.x, i.z); } else if (e.plan === 'mar') i.y = -3 - Math.random() * 3; else if (e.plan === 'flota') i.y = h + lerp(e.cota[0], e.cota[1], i.cota); else if (e.plan === 'aire') i.rad = lerp(e.vuelta[0], e.vuelta[1], Math.random()); else { i.y = h + 25 + Math.random() * 8; i.vx = Math.cos(G.ang) * 10 + (Math.random() - 0.5) * 4; i.vz = Math.sin(G.ang) * 10 + (Math.random() - 0.5) * 4; i.vy = 0; }
      }
      return true;
    }
    G.modo = 'dormido'; G.reloj = 1.5 + Math.random() * 2; return false;
  }

  /* --- animales de tierra --- */
  function andarHacia(i, tx, tz, vmax, dt, cerca) {
    const e = i.e; let dx = tx - i.x, dz = tz - i.z; const d = Math.hypot(dx, dz);
    for (const o of i.g.m) if (o !== i) { const ax = i.x - o.x, az = i.z - o.z, R = e.radio * 1.5 * (i.esc + o.esc) / e.esc * 0.5 + 0.2, q = ax * ax + az * az; if (q < R * R && q > 1e-5) { const l = Math.sqrt(q); dx += ax / l * (R - l) * 5; dz += az / l * (R - l) * 5; } }
    if (i.g.modo === 'huir') { const jx = i.x - jug.x, jz = i.z - jug.z, l = Math.hypot(jx, jz) || 1, q = 7 + e.radio * 2; if (l < q) { dx += jx / l * (q - l) * 9; dz += jz / l * (q - l) * 9; } } // nunca por encima del jugador
    if (i.tDesvio > 0) { i.tDesvio -= dt; const c = Math.cos(i.desvio), s = Math.sin(i.desvio), x = dx * c - dz * s; dz = dx * s + dz * c; dx = x; }
    const giro = difAng(Math.atan2(-dx, -dz), i.yaw), gm = (e.gigante ? 0.22 : e.reptil ? 3.2 : 2.0) * (vmax > e.v[0] * 2 ? 1.7 : 1) * dt; const obj = d < (e.gigante ? 6 : 0.5) ? 0 : Math.min(vmax, d * 1.3) * (Math.abs(giro) > 1.1 ? 0.3 : 1); if (obj > 0 || i.v > 0.2) i.yaw += clamp(giro, -gm, gm);
    i.v = lerp(i.v, obj, damp(e.gigante ? 0.6 : vmax > e.v[0] * 2 ? 4 : 2.2, dt)); if (obj === 0 && i.v < 0.02) i.v = 0;
    if (i.v > 0) {
      i.sonda -= dt; if (i.sonda <= 0) { i.sonda = 0.22 + Math.random() * 0.15; const m = e.radio + 0.8 + i.v * 0.45, px = i.x - Math.sin(i.yaw) * m, pz = i.z - Math.cos(i.yaw) * m; let mal = !pisable(e, px, pz) || (P.estilo === 'pixel' && Math.abs(campo.altura(px, pz) - i.y) > 1.6); if (!mal && cerca && flora && !e.gigante) { flora.colisiones(px, pz, e.radio, obst); for (const c of obst) if (c.h > 0.5 && c.t !== 'disco' && Math.hypot(c.x - px, c.z - pz) < c.r + e.radio) { mal = true; break; } } if (mal) { if (i.tDesvio <= 0) i.desvio = (Math.random() < 0.5 ? -1 : 1) * (1.0 + Math.random() * 0.9); i.tDesvio = 0.9 + Math.random() * 0.8; if (++i.mal > 6) { i.tx = i.g.x; i.tz = i.g.z; i.mal = 0; i.desvio = (Math.random() < 0.5 ? -1 : 1) * 2.4; i.tDesvio = 2.4; } } else i.mal = 0; }
      const nx = i.x - Math.sin(i.yaw) * i.v * dt, nz = i.z - Math.cos(i.yaw) * i.v * dt; if (pisable(e, nx, nz) || !pisable(e, i.x, i.z)) { i.x = nx; i.z = nz; } else i.v *= 0.5;
    }
    i.fase += i.v * dt / (e.paso * i.esc / e.esc) * 1; i.amp = lerp(i.amp, i.v > 0.02 ? clamp(0.45 + 0.75 * i.v / Math.max(0.3, e.v[1] * 0.6), 0, 1.25) : 0, damp(7, dt));
  }
  function posar(i, dt, cerca) { // a ras de suelo e inclinado con la cuesta
    const e = i.e, s = Math.sin(i.yaw), c = Math.cos(i.yaw), l = e.largo * 0.4 * i.esc / e.esc; let h, p = 0, a = 0; const col = e.gigante ? texSuelo : campo.suelo;
    if (cerca || e.gigante) { const f = col(i.x - s * l, i.z - c * l), b = col(i.x + s * l, i.z + c * l); h = e.gigante ? texSuelo(i.x, i.z) : (f + b) / 2; p = Math.atan2(f - b, 2 * l); if (!e.gigante && cerca) { const w = e.radio * 0.6, r = col(i.x + c * w, i.z - s * w), q = col(i.x - c * w, i.z + s * w); a = Math.atan2(r - q, 2 * w); } } else h = texSuelo(i.x, i.z);
    if (e.gigante) { p *= 0.4; h -= 0.02 * e.alto; } if (campo.liquido?.tipo === 'hielo') h = Math.max(h, 0); const k = i.nuevo ? 1 : damp(9, dt); i.y = lerp(i.y, h, i.nuevo ? 1 : damp(16, dt)); i.cabeceo = lerp(i.cabeceo, clamp(p, -0.7, 0.7), k); i.alabeo = lerp(i.alabeo, clamp(a, -0.5, 0.5), k); i.nuevo = false;
  }
  const obst = [];
  function tierra(G, dt) {
    const e = G.e, dj = Math.hypot(jug.x - G.x, jug.z - G.z); G.reloj -= dt; const lejos = e.gigante ? 900 : 230; if (dj > lejos) { if (G.reloj < 0) colocar(G, true); if (dj > lejos * 1.6) return; }
    const susto = e.miedo * (jug.corre ? 1.7 : 1) * (jug.vuela ? 1.5 : 1); let cercaJ = 1e9; for (const i of G.m) cercaJ = Math.min(cercaJ, Math.hypot(i.x - jug.x, i.z - jug.z));
    if (e.miedo && cercaJ < susto && G.modo !== 'huir' && !(e.curioso && !jug.corre && G.modo === 'mirar' && cercaJ > 3.2)) {
      if (e.curioso && !jug.corre && !jug.vuela && G.modo !== 'mirar' && cercaJ > susto * 0.45) { G.modo = 'mirar'; G.reloj = 6 + Math.random() * 7; }
      else { let a = Math.atan2(G.x - jug.x, G.z - jug.z), ok = false; for (let k = 0; k < 7 && !ok; k++) { const b = a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.5, d = 45 + Math.random() * 25; const x = G.x + Math.sin(b) * d, z = G.z + Math.cos(b) * d; if (pisable(e, x, z)) { G.tx = x; G.tz = z; ok = true; } } if (!ok) { G.tx = G.x + Math.sin(a) * 30; G.tz = G.z + Math.cos(a) * 30; } G.modo = 'huir'; G.reloj = 5 + Math.random() * 3; for (const i of G.m) i.reloj = Math.random() * 0.35; voz(G, 'susto'); }
    }
    if (G.reloj < 0) {
      if (G.modo === 'huir') { G.modo = 'pacer'; G.reloj = 9 + Math.random() * 12; } else if (G.modo === 'mirar') { G.modo = 'pacer'; G.reloj = 12 + Math.random() * 12; }
      else { G.modo = 'pacer'; G.reloj = e.gigante ? 30 + Math.random() * 30 : 14 + Math.random() * 22; for (let k = 0; k < 8; k++) { const a = e.gigante ? G.ang + (Math.random() - 0.5) * 1.6 : Math.random() * TAU, d = e.gigante ? 90 + Math.random() * 120 : 14 + Math.random() * 38, x = G.x + Math.sin(a) * d, z = G.z + Math.cos(a) * d; if (pisable(e, x, z) && Math.hypot(x - jug.x, z - jug.z) < (e.gigante ? 640 : 190)) { G.tx = x; G.tz = z; G.ang = a; break; } } }
    }
    let mx = 0, mz = 0; const ab = (e.radio * 2.2 + 1.2) * Math.sqrt(G.m.length);
    for (const i of G.m) {
      const d2 = Math.hypot(i.x - jug.x, i.z - jug.z), cerca = d2 < 70; i.reloj -= dt;
      if (G.modo === 'huir') { if (i.reloj < 0) { if (i.modo !== 'huir') { i.modo = 'huir'; const a = Math.random() * TAU, q = Math.random() * ab; i.tx = G.tx + Math.cos(a) * q; i.tz = G.tz + Math.sin(a) * q; } i.cabO = -0.12; i.girO = 0; andarHacia(i, i.tx, i.tz, e.v[1], dt, cerca); } else { i.cabO = -0.15; andarHacia(i, i.x, i.z, 0, dt, cerca); } }
      else if (G.modo === 'mirar') { // curiosos: levantan la cabeza y se acercan un poco
        i.cabO = -0.1; i.girO = clamp(difAng(Math.atan2(-(jug.x - i.x), -(jug.z - i.z)), i.yaw), -1.1, 1.1); const quiere = d2 > 6.5 && i === G.m[0]; andarHacia(i, quiere ? jug.x : i.x, quiere ? jug.z : i.z, e.v[0] * 0.8, dt, cerca); if (!quiere && Math.abs(i.girO) > 0.9) i.yaw += Math.sign(i.girO) * dt * 0.9;
      } else {
        if (i.reloj < 0) { if (i.modo === 'pastar' || i.modo === 'huir') { i.modo = 'andar'; const a = Math.random() * TAU, q = Math.sqrt(Math.random()) * ab; i.tx = G.tx + Math.cos(a) * q; i.tz = G.tz + Math.sin(a) * q; i.reloj = 6 + Math.random() * 9; } else { i.modo = 'pastar'; i.reloj = (e.aRatos ? 1 : 4) + Math.random() * (e.aRatos ? 4 : 11); i.come = Math.random() < 0.72; } }
        if (i.modo === 'andar') { i.cabO = 0.05; i.girO = 0; andarHacia(i, i.tx, i.tz, e.v[0] * (e.aRatos ? 1.8 : 1), dt, cerca); if (Math.hypot(i.tx - i.x, i.tz - i.z) < (e.gigante ? 8 : 0.8)) i.reloj = Math.min(i.reloj, 0); }
        else { i.cabO = e.pasta && i.come ? 1 : 0; i.girO = i.come ? 0.22 * Math.sin(U.uT.value * 0.7 + i.sem * 30) : 0.7 * Math.sin(U.uT.value * 0.35 + i.sem * 50); andarHacia(i, i.x, i.z, 0, dt, cerca); }
      }
      i.cab = lerp(i.cab, i.cabO, damp(e.gigante ? 0.7 : i.cabO < i.cab ? 4 : 1.8, dt)); i.gir = lerp(i.gir, i.girO, damp(3, dt)); posar(i, dt, cerca); mx += i.x; mz += i.z;
    }
    G.x = mx / G.m.length; G.z = mz / G.m.length;
  }

  /* --- aves y mantas: círculos en las térmicas --- */
  function aire(G, dt) {
    const e = G.e; G.reloj -= dt; if (Math.hypot(jug.x - G.x, jug.z - G.z) > 260 || G.modo === 'dormido') { colocar(G, true); }
    if (G.reloj < 0) { G.reloj = 16 + Math.random() * 24; const a = Math.random() * TAU, d = Math.random() * (e.vuelta[0] < 10 ? 34 : 80); G.tx = jug.x + Math.cos(a) * d; G.tz = jug.z + Math.sin(a) * d; }
    G.x = lerp(G.x, G.tx, damp(0.06, dt)); G.z = lerp(G.z, G.tz, damp(0.06, dt)); const base = nubes ? 0 : Math.max(texSuelo(G.x, G.z), agua ? 0 : -1e9); G.y = lerp(G.y, base, damp(0.5, dt));
    for (const i of G.m) {
      const R = i.rad * (1 + 0.22 * Math.sin(U.uT.value * 0.13 + i.sem * 40)), v = lerp(e.v[0], e.v[1], i.cota); i.a += i.sent * v / Math.max(4, R) * dt; const y = G.y + lerp(e.cota[0], e.cota[1], i.cota) + Math.sin(U.uT.value * 0.21 + i.sem * 60) * (e.cota[1] - e.cota[0]) * 0.14, x = G.x + Math.cos(i.a) * R, z = G.z + Math.sin(i.a) * R * 0.8; const dx = x - i.x, dz = z - i.z, dy = y - i.y;
      if (i.y < -5e3) { i.x = x; i.y = y; i.z = z; continue; } if (dt > 0) { const yaw = Math.atan2(-dx, -dz), g = difAng(yaw, i.yaw); i.yaw += g * damp(6, dt); i.alabeo = lerp(i.alabeo, clamp(-g / dt * 0.55, -0.85, 0.85) || 0, damp(2.5, dt)); i.cabeceo = lerp(i.cabeceo, clamp(Math.atan2(dy, Math.hypot(dx, dz) || 1), -0.5, 0.6), damp(3, dt)); }
      i.x = x; i.z = z; i.y = y; i.reloj -= dt; if (i.reloj < 0) { i.bate = e.planea && Math.random() < e.planea ? 0.06 : 1; i.reloj = (i.bate < 0.5 ? 2.2 : 1.1) + Math.random() * 2.6; } i.amp = lerp(i.amp, i.bate, damp(4, dt)); i.fase += dt * e.bate * (0.35 + 0.65 * i.amp) * (0.9 + 0.2 * i.tono);
    }
  }

  /* --- bandadas: reglas de Reynolds alrededor de un punto que se pasea --- */
  function bandada(G, dt) {
    const e = G.e, m = G.m, n = m.length; if (Math.hypot(jug.x - G.x, jug.z - G.z) > 320 || G.modo === 'dormido') colocar(G, true); G.ang += dt * 0.11; const t = U.uT.value; G.tx = jug.x + Math.cos(G.ang + G.sal * 9) * (70 + 40 * Math.sin(t * 0.05)); G.tz = jug.z + Math.sin(G.ang * 1.3) * (80 + 35 * Math.sin(t * 0.041 + 2)); const sue = nubes ? 0 : Math.max(texSuelo(G.x, G.z), agua ? 0 : -1e9); G.y = lerp(G.y, sue, damp(0.6, dt)); const ty = G.y + lerp(e.cota[0], e.cota[1], 0.5 + 0.5 * Math.sin(t * 0.17 + G.sal * 7));
    let mx = 0, mz = 0; const paso = G.par = (G.par || 0) ^ 1;
    for (let a = 0; a < n; a++) {
      const i = m[a]; let ax = 0, ay = 0, az = 0;
      if ((a & 1) === paso) { let c = 0, sx = 0, sy = 0, sz = 0, vx = 0, vy = 0, vz = 0; for (let b = 0; b < n; b++) { if (a === b) continue; const o = m[b], dx = o.x - i.x, dy = o.y - i.y, dz = o.z - i.z, q = dx * dx + dy * dy + dz * dz; if (q > 64) continue; c++; sx += dx; sy += dy; sz += dz; vx += o.vx; vy += o.vy; vz += o.vz; if (q < 2.6) { const f = 5 / (q + 0.15); ax -= dx * f; ay -= dy * f; az -= dz * f; } } if (c) { ax += sx / c * 0.55 + (vx / c - i.vx) * 0.9; ay += sy / c * 0.55 + (vy / c - i.vy) * 0.9; az += sz / c * 0.55 + (vz / c - i.vz) * 0.9; } i.fx = ax; i.fy = ay; i.fz = az; } else { ax = i.fx || 0; ay = i.fy || 0; az = i.fz || 0; }
      const gx = G.tx - i.x, gy = ty - i.y, gz = G.tz - i.z, l = Math.hypot(gx, gy, gz) || 1; ax += gx / l * 3.4 + Math.sin(t * 0.9 + i.sem * 20) * 0.9; ay += gy / l * 3.0; az += gz / l * 3.4 + Math.cos(t * 0.8 + i.sem * 27) * 0.9; const hj = Math.hypot(i.x - jug.x, i.y - jug.y, i.z - jug.z); if (hj < 12) { ax += (i.x - jug.x) / hj * 14; ay += 9; az += (i.z - jug.z) / hj * 14; } if (i.y < G.y + 7) ay += (G.y + 7 - i.y) * 3;
      i.vx += ax * dt; i.vy += ay * dt; i.vz += az * dt; const v = Math.hypot(i.vx, i.vy, i.vz) || 1, vv = clamp(v, e.v[0], e.v[1]); i.vx *= vv / v; i.vy *= vv / v * 0.995; i.vz *= vv / v; i.x += i.vx * dt; i.y += i.vy * dt; i.z += i.vz * dt; const yaw = Math.atan2(-i.vx, -i.vz), g = difAng(yaw, i.yaw); i.yaw = yaw; i.alabeo = lerp(i.alabeo, clamp(-g / Math.max(dt, 0.004) * 0.35, -1, 1), damp(5, dt)); i.cabeceo = Math.asin(clamp(i.vy / vv, -0.8, 0.8)) * 0.8; i.amp = lerp(i.amp, i.vy > -0.8 ? 1 : 0.15, damp(5, dt)); i.fase += dt * e.bate * (0.85 + 0.3 * i.tono); mx += i.x; mz += i.z;
    }
    G.x = mx / n; G.z = mz / n;
  }

  /* --- globos y medusas: a la deriva, con pulsos --- */
  function flota(G, dt) {
    const e = G.e; G.reloj -= dt; const dj = Math.hypot(jug.x - G.x, jug.z - G.z); if (dj > 210 || G.modo === 'dormido') { if (G.modo !== 'dormido' || G.reloj < 0) colocar(G, true); if (G.modo === 'dormido') return; } if (G.reloj < 0) { G.reloj = 18 + Math.random() * 26; const a = Math.random() * TAU, d = 18 + Math.random() * 40; G.tx = G.x + Math.cos(a) * d + campo.viento.x * 8; G.tz = G.z + Math.sin(a) * d + campo.viento.z * 8; if (Math.hypot(G.tx, G.tz) < campo.pad.r + 10) { G.tx *= 2; G.tz *= 2; } }
    let mx = 0, mz = 0; const ab = 5 + e.radio * 4.5;
    for (const i of G.m) {
      const ox = Math.cos(i.a) * ab * (0.3 + i.cota), oz = Math.sin(i.a) * ab * (0.3 + i.sem); i.a += dt * 0.02 * i.sent; let dx = G.tx + ox - i.x, dz = G.tz + oz - i.z; const d = Math.hypot(dx, dz) || 1, empuje = Math.max(0, Math.sin(i.fase * TAU - 0.6)); let ax = dx / d * e.v[0] * Math.min(1, d / 6), az = dz / d * e.v[0] * Math.min(1, d / 6), ay; for (const o of G.m) if (o !== i) { const qx = i.x - o.x, qy = i.y - o.y, qz = i.z - o.z, q = Math.hypot(qx, qy, qz) || 1, R = e.radio * 3; if (q < R) { ax += qx / q * (R - q); az += qz / q * (R - q); } }
      const jx = i.x - jug.x, jz = i.z - jug.z, jd = Math.hypot(jx, jz) || 1, cj = smooth(9 + e.radio * 2, 3 + e.radio, Math.hypot(jd, (i.y - jug.y) * 0.6)); ax += jx / jd * cj * 1.6; az += jz / jd * cj * 1.6; i.luz = lerp(i.luz, cj, damp(1.5, dt)); if ((i.sonda -= dt) < 0) { i.sonda = 0.4 + Math.random() * 0.3; i.hs = nubes ? -14 : Math.max(texSuelo(i.x, i.z), agua ? 0 : -1e9); if (P.arq !== 'nubes' && P.flora.densidad > 0.3 && e.plan === 'flota') i.hs += 0; }
      const y = (i.hs ?? G.y) + lerp(e.cota[0], e.cota[1], i.cota) + Math.sin(U.uT.value * 0.23 + i.sem * 50) * 1.2 + cj * 2.5; ay = clamp((y - i.y) * 0.35, -1, 1.4) + empuje * 0.5 - 0.16; i.vx = lerp(i.vx, ax * (0.5 + empuje), damp(0.9, dt)); i.vz = lerp(i.vz, az * (0.5 + empuje), damp(0.9, dt)); i.vy = lerp(i.vy, ay, damp(1.4, dt)); i.x += i.vx * dt; i.y += i.vy * dt; i.z += i.vz * dt; i.fase += dt * e.pulso * (0.8 + 0.4 * i.tono + cj * 0.8); i.yaw += dt * 0.08 * i.sent; const c = Math.cos(i.yaw), s = Math.sin(i.yaw); i.cabeceo = lerp(i.cabeceo, clamp((i.vx * s + i.vz * c) * 0.22, -0.35, 0.35), damp(1.2, dt)); i.alabeo = lerp(i.alabeo, clamp(-(i.vx * c - i.vz * s) * 0.22, -0.35, 0.35), damp(1.2, dt)); mx += i.x; mz += i.z;
    }
    G.x = mx / G.m.length; G.z = mz / G.m.length;
  }

  /* --- leviatanes: nadan en aguas hondas, asoman el lomo y saltan --- */
  const salpica = agua && especies.some((e) => e.plan === 'mar') ? crearSalpicaduras(U, P) : null; if (salpica) grupo.add(salpica.grupo);
  function mar(G, dt) {
    const e = G.e; G.reloj -= dt; const dj = Math.hypot(jug.x - G.x, jug.z - G.z); if (dj > 480 || G.modo === 'dormido') { if (G.reloj < 0 || G.modo !== 'dormido') colocar(G, true); if (G.modo === 'dormido') { for (const i of G.m) i.y = -1e4; return; } }
    if (G.reloj < 0) { G.reloj = 9 + Math.random() * 14; const s = G.m[Math.floor(Math.random() * G.m.length)]; if (!s.salto && s.y > -9) { s.salto = { t: 0, vy: Math.sqrt(2 * 9.81 * P.gravedad * e.largo * lerp(0.30, 0.5, Math.random())), fase: 0 }; } }
    G.sonda = (G.sonda || 0) - dt; if (G.sonda < 0) { G.sonda = 0.5; const m = 46, px = G.x - Math.sin(G.ang) * m, pz = G.z - Math.cos(G.ang) * m; if (campo.altura(px, pz) > -6) { let mejor = null, hm = 1e9; for (let k = 0; k < 9; k++) { const a = G.ang + (k - 4) * 0.55, h = campo.altura(G.x - Math.sin(a) * m, G.z - Math.cos(a) * m) + Math.abs(k - 4) * 0.8; if (h < hm) { hm = h; mejor = a; } } G.rumbo = mejor; } else if (Math.random() < 0.06) G.rumbo = G.ang + (Math.random() - 0.5) * 1.4; } if (G.rumbo != null) G.ang += clamp(difAng(G.rumbo, G.ang), -0.22 * dt, 0.22 * dt); const v = e.v[0]; G.x -= Math.sin(G.ang) * v * dt; G.z -= Math.cos(G.ang) * v * dt; const g = 9.81 * P.gravedad;
    G.m.forEach((i, k) => {
      const lat = (k - (G.m.length - 1) / 2) * e.largo * 0.75, atr = Math.abs(k - (G.m.length - 1) / 2) * e.largo * 0.5, tx = G.x + Math.cos(G.ang) * lat + Math.sin(G.ang) * atr, tz = G.z - Math.sin(G.ang) * lat + Math.cos(G.ang) * atr;
      if (i.salto) { const s = i.salto; if (s.fase === 0) { s.t += dt; i.y -= dt * 3; i.cabeceo = lerp(i.cabeceo, 0.5, damp(1.5, dt)); if (s.t > 1.1) { s.fase = 1; s.v = s.vy; salpica?.soltar(i.x, i.z, e.largo * 0.55, U.uT.value); voz(G, 'salto', i); i.y = -e.largo * 0.16; } } else { s.v -= g * dt; i.y += s.v * dt; i.cabeceo = lerp(i.cabeceo, clamp(Math.atan2(s.v, v * 1.7), -1.1, 1.15), damp(5, dt)); i.alabeo += dt * 0.9 * i.sent; if (s.v < 0 && i.y < -e.largo * 0.10) { salpica?.soltar(i.x, i.z, e.largo * 0.95, U.uT.value); voz(G, 'caida', i); i.salto = null; } } const vv = v * (i.salto ? 1.7 : 1); i.x -= Math.sin(i.yaw) * vv * dt; i.z -= Math.cos(i.yaw) * vv * dt; i.fase += dt * 0.9; i.amp = 1; return; }
      const asoma = Math.sin(U.uT.value * 0.26 + i.sem * 30), y = lerp(-e.alto * 1.25, -e.alto * 0.12, smooth(-0.1, 0.85, asoma)); const yv = (y - i.y) * damp(0.8, dt); i.y += yv; i.cabeceo = lerp(i.cabeceo, clamp(yv / Math.max(dt, 0.004) * 0.10, -0.3, 0.3), damp(1.2, dt)); i.alabeo = lerp(i.alabeo, 0, damp(0.8, dt)); i.x = lerp(i.x, tx, damp(0.5, dt)); i.z = lerp(i.z, tz, damp(0.5, dt)); i.yaw += difAng(G.ang, i.yaw) * damp(0.9, dt); i.fase += dt * 0.32; i.amp = 0.7; if (asoma > 0.86 && !(i.soplo > U.uT.value)) { i.soplo = U.uT.value + 14; if (Math.random() < 0.7) { salpica?.soltar(i.x - Math.sin(i.yaw) * e.largo * 0.36, i.z - Math.cos(i.yaw) * e.largo * 0.36, 3.2, U.uT.value, true); voz(G, 'soplo', i); } }
    });
  }

  /* --- sonido, mirada y luces --- */
  let oir = null; const _o = { x: 0, y: 0, z: 0 };
  function voz(G, que, i = G.m[0]) { if (!oir || !i || i.y < -5e3) return; const d = Math.hypot(i.x - jug.x, i.y - jug.y, i.z - jug.z); if (d > (G.e.gigante || G.e.plan === 'mar' ? 700 : 130)) return; _o.x = i.x; _o.y = i.y + G.e.alto * 0.7; _o.z = i.z; oir(que, G.e, _o, d, G.sal); }
  const _m = new THREE.Matrix4(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _q = new THREE.Quaternion(), _p = V3(), _s = V3();
  const MOV = { tierra, aire, bandada, flota, mar }; let primera = true, seg = 0;
  function update(cam, dt, jugador, ec) {
    const pie = jugador?.modo === 'a-pie' && jugador.pos ? jugador.pos : cam, st = jugador?.st; jug.x = pie.x; jug.y = pie.y; jug.z = pie.z; if (st) { jug.dx = -Math.sin(st.yaw); jug.dz = -Math.cos(st.yaw); } jug.corre = !!st?.corriendo && jugador.modo === 'a-pie'; jug.vuela = (st?.propulsor || 0) > 0.3 || (jugador && jugador.modo !== 'a-pie'); if (jugador && jugador.modo !== 'a-pie' && jugador.modo !== 'desembarco') { jug.x = 0; jug.z = 0; jug.y = campo.pad.y; }
    if (primera) { primera = false; for (const G of grupos) colocar(G, false); }
    if (dt > 0) for (const G of grupos) { if (G.modo === 'dormido' && G.e.plan === 'tierra') { G.reloj -= dt; if (G.reloj < 0) colocar(G, true); continue; } MOV[G.e.plan](G, dt); if ((G.voz -= dt) < 0) { G.voz = (G.e.gigante ? 18 : 9) + Math.random() * 24; voz(G, 'llama', G.m[Math.floor(Math.random() * G.m.length)]); } }
    if (dt > 0) salpica?.update(cam);
    for (const e of especies) {
      for (const L of e.lod) L.n = 0; const lim = clamp(e.alto * 24, 24, 420) * lerp(0.6, 1, Q.fauna);
      for (const G of e.gs) { if (G.modo === 'dormido') continue; for (const i of G.m) {
        const d = Math.hypot(i.x - cam.x, i.y - cam.y, i.z - cam.z); if (i.y < -5e3) continue; const L = e.lod[e.lod.length > 1 && d > lim ? 1 : 0], n = L.n++; const c = i.nace == null ? (i.nace = 0) : (i.nace = Math.min(1, i.nace + dt * 0.8)), s = i.esc * (0.3 + 0.7 * easeOut(c));
        _e.set(i.cabeceo, i.yaw, i.alabeo); _m.compose(_p.set(i.x, i.y, i.z), _q.setFromEuler(_e), _s.set(s, s, s)); _m.toArray(L.mesh.instanceMatrix.array, n * 16); const a = L.iA.array, b = L.iB.array, k = n * 4; a[k] = i.fase % 1000; a[k + 1] = i.amp; a[k + 2] = i.cab; a[k + 3] = i.sem; b[k] = i.tono; b[k + 1] = i.luz; b[k + 2] = i.gir; b[k + 3] = 0;
      } }
      for (const L of e.lod) { L.mesh.count = L.n; L.mesh.visible = L.n > 0; if (L.n) { L.mesh.instanceMatrix.needsUpdate = true; L.iA.needsUpdate = true; L.iB.needsUpdate = true; } }
    }
  }
  const NOTAS = { pacer: 'Pasta tranquilo con los suyos', huir: 'Huye en manada', mirar: 'Te observa con curiosidad' };
  function mirar(ori, dir, alcance) {
    let mejor = null, nota = 1e9; for (const G of grupos) { if (G.modo === 'dormido') continue; const e = G.e, al = e.gigante || e.plan === 'mar' ? alcance * 7 : alcance; for (const i of G.m) { const k = i.esc / e.esc, hc = e.plan === 'tierra' ? e.alto * k * 0.5 : 0, dx = i.x - ori.x, dy = i.y + hc - ori.y, dz = i.z - ori.z, l = Math.hypot(dx, dy, dz) || 1; if (l > al) continue; const an = Math.acos(clamp((dx * dir.x + dy * dir.y + dz * dir.z) / l, -1, 1)), tam = Math.atan2(Math.max(e.alto, e.largo, 0.7) * k * 0.6, l) + (e.plan === 'aire' || e.plan === 'bandada' ? 0.03 : 0.012); if (an > tam) continue; const n = l * (0.5 + an / tam); if (n < nota) { nota = n; mejor = { e, x: i.x, y: i.y + hc, z: i.z, alto: Math.max(e.alto, e.largo * 0.6) * k, dist: l, nota: e.gigante ? 'Coloso apacible: no te ha visto' : e.plan === 'tierra' ? (e.reptil && G.modo === 'pacer' ? 'Rebusca entre las piedras' : NOTAS[G.modo] || NOTAS.pacer) : e.plan === 'flota' ? 'Se deja llevar por el viento' : e.plan === 'mar' ? 'Canta bajo el agua' : e.plan === 'bandada' ? `Bandada de ${G.m.length}` : 'Planea en las corrientes de aire' }; } } } return mejor;
  }
  function luces(cam, out) { for (const G of grupos) { const e = G.e; if (!e.brilla || e.plan === 'mar') continue; if (Math.hypot(G.x - cam.x, G.z - cam.z) > 60) continue; for (const i of G.m) { const h = e.plan === 'tierra' ? e.alto * 0.6 : 0, d = Math.hypot(i.x - cam.x, i.y - cam.y, i.z - cam.z); if (d > 30) continue; const k = e.brilla * (1 + i.luz); out.push({ f: k * Math.min(1.8, 0.4 + e.alto * 0.2) / (1 + d * d * 0.012), x: i.x, y: i.y + h, z: i.z, r: clamp(4 + e.alto * 1.2, 4, 18), k: k * 0.8, c: e.C.luz }); } } }
  return { grupo, especies, grupos, update, mirar, luces, set oir(f) { oir = f; }, get individuos() { return grupos.reduce((s, G) => s + (G.modo === 'dormido' ? 0 : G.m.length), 0); }, recolocar() { primera = true; }, material: basura, dispose() { for (const e of especies) for (const L of e.lod) L.mesh.dispose(); for (const b of basura) b.dispose(); salpica?.dispose(); } };
}

/* --- salpicaduras de los saltos: gotas balísticas en la GPU ---------- */
function crearSalpicaduras(U, P) {
  const grupo = new THREE.Group(), N = 220, geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); const s = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) s[i] = Math.random(); geo.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); geo.instanceCount = N;
  const lista = Array.from({ length: 4 }, () => {
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uO: { value: new THREE.Vector4(0, -1e5, 0, 1) }, uT0: { value: -100 }, uG: { value: 9.81 * P.gravedad }, uFino: { value: 0 } },
      vertexShader: /* glsl */`attribute vec4 aS;uniform float uT,uT0,uG,uCurv,uFino;uniform vec4 uO;varying float vA;varying vec2 vQ;varying vec3 vSpWorld;
        void main(){ float t=uT-uT0,an=aS.x*6.2831853,ab=mix(0.55,0.10,uFino); float v=sqrt(uG*uO.w)*(0.45+0.75*aS.y); vec3 d=vec3(cos(an)*ab*(0.3+aS.z),1.0,sin(an)*ab*(0.3+aS.z)); vec3 p=uO.xyz+vec3(cos(an),0.0,sin(an))*uO.w*0.22*aS.z*(1.0-uFino)+d*v*t; p.y-=0.5*uG*t*t; float vida=2.2*v/uG; vA=step(0.0,t)*smoothstep(vida*1.05,vida*0.6,t)*smoothstep(-0.6,0.1,p.y);
          float ta=uO.w*(0.035+0.06*aS.w)*(0.5+t*0.9); vec4 mv=viewMatrix*vec4(p-vec3(0.0,dot(p.xz-cameraPosition.xz,p.xz-cameraPosition.xz)*uCurv,0.0),1.0); mv.xy+=position.xy*ta*step(0.001,vA); vQ=position.xy; vSpWorld=p; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: 'uniform float uT;uniform vec3 uSunCol;uniform float uDia;varying float vA;varying vec2 vQ;varying vec3 vSpWorld;\n' + GLSL_ATMO + 'void main(){ float r=length(vQ); float a=smoothstep(1.0,0.2,r)*vA*0.55; if(a<0.01)discard; vec3 c=uHorizon*0.9+uSunCol*0.22*uDia; gl_FragColor=vec4(spAtmo(c,vSpWorld),a); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 6; grupo.add(mesh); return { m, mesh };
  }); let k = 0;
  return { grupo, soltar(x, z, tam, t, fino) { const q = lista[k++ % lista.length]; q.m.uniforms.uO.value.set(x, 0, z, tam); q.m.uniforms.uT0.value = t; q.m.uniforms.uFino.value = fino ? 1 : 0; q.mesh.visible = true; }, update() { for (const q of lista) if (q.mesh.visible && U.uT.value - q.m.uniforms.uT0.value > 7) q.mesh.visible = false; }, dispose() { geo.dispose(); for (const q of lista) q.m.dispose(); } };
}
