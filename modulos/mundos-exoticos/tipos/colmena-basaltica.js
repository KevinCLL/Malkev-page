// Colmena basáltica · equipo A (mineral)
// Hexasfera de verdad (dual de una icosfera: hexágonos y 12 pentágonos) con cada celda extruida a su altura.
// Cada columna es una instancia que conoce sus seis esquinas y la altura de sus seis vecinas: con eso salen la
// oclusión del pie, la sombra que le echa la vecina del lado del sol y la luz del líquido que sube por los costados.
// Entre las columnas y en los valles hay lava, miel, oro, agua, plasma o leche de luz. Algunas columnas suben y
// bajan muy despacio, como los tubos de un órgano que respira.

const VARIANTES = {
  basalto: { nombre: 'Basalto y lava', peso: 2.5, mat: 0, liq: 0, suelo: 'basalto', temp: [90, 310], hab: [1, 9],
    a: 0x4a4a52, b: 0x6e6a6c, c: 0x8d7f74, d: 0xa8703c, liq0: 0x2a0a06, liq1: 0xff5a14, glow: 0xff6a1e, glowH: 0.05, atmo: 0xff8a5a, fuerza: 0.34, civ: 0x9fe8ff },
  calzada: { nombre: 'Calzada y mar', peso: 1.9, mat: 0, liq: 3, suelo: 'basalto y musgo', temp: [4, 24], hab: [38, 68],
    a: 0x54545e, b: 0x7a7674, c: 0x9a8f80, d: 0x5f8a45, liq0: 0x06263f, liq1: 0x1f8f9c, glow: 0x4fe6e0, glowH: 0.49, atmo: 0x8fc8ff, fuerza: 0.62, civ: 0xffc56a },
  panal: { nombre: 'Panal de miel', peso: 2.3, mat: 1, liq: 1, suelo: 'cera', temp: [18, 44], hab: [30, 58],
    a: 0xf0c878, b: 0xd99a3a, c: 0xffe7b4, d: 0x9a5a18, liq0: 0x6a2c04, liq1: 0xf09a18, glow: 0xffa21e, glowH: 0.09, atmo: 0xffcf80, fuerza: 0.42, civ: 0xfff2c8 },
  marmol: { nombre: 'Mármol y oro', peso: 1.7, mat: 2, liq: 2, suelo: 'mármol', temp: [-14, 26], hab: [18, 44],
    a: 0xe6e2de, b: 0xc9c6cc, c: 0xf6f2ec, d: 0x8d8a99, liq0: 0x6a3f0c, liq1: 0xf2b444, glow: 0xffc65a, glowH: 0.115, atmo: 0xcdd4ff, fuerza: 0.4, civ: 0xffd98a },
  jade: { nombre: 'Jade', peso: 1.4, mat: 3, liq: 5, suelo: 'jade', temp: [2, 30], hab: [26, 56],
    a: 0x2f8a62, b: 0x63b98a, c: 0xb6e6c4, d: 0x175a42, liq0: 0x0d4a44, liq1: 0x9ff2d4, glow: 0x8effd0, glowH: 0.43, atmo: 0x9fe8d0, fuerza: 0.48, civ: 0xffb86a },
  lavanda: { nombre: 'Jade lavanda', peso: 1.1, mat: 3, liq: 5, suelo: 'jade lavanda', temp: [-8, 24], hab: [22, 50],
    a: 0x7a5fae, b: 0xa58fd2, c: 0xe2d4f6, d: 0x4a3580, liq0: 0x33205e, liq1: 0xe6b8ff, glow: 0xd49cff, glowH: 0.77, atmo: 0xc4a8ff, fuerza: 0.5, civ: 0xffcf8a },
  obsidiana: { nombre: 'Obsidiana y plasma', peso: 2.0, mat: 4, liq: 4, suelo: 'obsidiana', temp: [40, 190], hab: [2, 14],
    a: 0x15121c, b: 0x241c34, c: 0x3a2f55, d: 0x5a3a8a, liq0: 0x2a0a5a, liq1: 0xb45cff, glow: 0xa850ff, glowH: 0.77, atmo: 0xa06cff, fuerza: 0.42, civ: 0x8ff6ff },
};

const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const paso = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const azar = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function hacerRuido(r) { // ruido de gradiente 3D (−1..1)
  const p = new Uint8Array(512), q = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = q[i]; q[i] = q[j]; q[j] = t; }
  for (let i = 0; i < 512; i++) p[i] = q[i & 255];
  const g = (h, x, y, z) => { h &= 15; const a = h < 8 ? x : y, b = h < 4 ? y : (h === 12 || h === 14) ? x : z; return ((h & 1) ? -a : a) + ((h & 2) ? -b : b); };
  const f = (t) => t * t * t * (t * (t * 6 - 15) + 10), L = (s, m, n) => m + s * (n - m);
  return (x, y, z) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z;
    const a = X & 255, b = Y & 255, c = Z & 255, u = f(x), v = f(y), w = f(z);
    const A = p[a] + b, B = p[a + 1] + b, AA = p[A] + c, AB = p[A + 1] + c, BA = p[B] + c, BB = p[B + 1] + c;
    return L(w, L(v, L(u, g(p[AA], x, y, z), g(p[BA], x - 1, y, z)), L(u, g(p[AB], x, y - 1, z), g(p[BB], x - 1, y - 1, z))),
      L(v, L(u, g(p[AA + 1], x, y, z - 1), g(p[BA + 1], x - 1, y, z - 1)), L(u, g(p[AB + 1], x, y - 1, z - 1), g(p[BB + 1], x - 1, y - 1, z - 1))));
  };
}

// Poliedro de Goldberg (clase I) de frecuencia n: 10·n²+2 celdas. Devuelve centros, esquinas y vecinas ordenadas.
function* goldberg(n) {
  const t = (1 + Math.sqrt(5)) / 2, V = [], T = [], mapa = new Map();
  const B = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
  const F = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
  for (let c = 0; c < 60; c += 3) {
    if (c % 15 === 12) yield 'panal';
    const a = F[c], b = F[c + 1], d = F[c + 2], fila = [];
    for (let i = 0; i <= n; i++) {
      fila.push([]);
      for (let j = 0; j <= n - i; j++) {
        const k = n - i - j, key = [[a, k], [b, i], [d, j]].filter(q => q[1] > 0).sort((p, q) => p[0] - q[0]).join(';');
        let id = mapa.get(key);
        if (id === undefined) {
          const x = B[a][0] * k + B[b][0] * i + B[d][0] * j, y = B[a][1] * k + B[b][1] * i + B[d][1] * j, z = B[a][2] * k + B[b][2] * i + B[d][2] * j, l = Math.hypot(x, y, z);
          id = V.length; V.push([x / l, y / l, z / l]); mapa.set(key, id);
        }
        fila[i].push(id);
      }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) {
      T.push([fila[i][j], fila[i + 1][j], fila[i][j + 1]]);
      if (j < n - i - 1) T.push([fila[i + 1][j], fila[i + 1][j + 1], fila[i][j + 1]]);
    }
  }
  yield 'panal'; const sig = V.map(() => new Map());
  for (const [a, b, c] of T) { sig[a].set(b, c); sig[b].set(c, a); sig[c].set(a, b); }
  const centro = (a, b, c) => { const x = V[a][0] + V[b][0] + V[c][0], y = V[a][1] + V[b][1] + V[c][1], z = V[a][2] + V[b][2] + V[c][2], l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
  yield 'panal'; const celdas = [];
  for (const [i, c] of V.entries()) {
    if (i % 500 === 499) yield 'panal';
    const m = sig[i], ve = []; let v = m.keys().next().value;
    for (let k = 0; k < m.size; k++) { ve.push(v); v = m.get(v); }
    // la esquina j cae entre las vecinas j y j+1; el lado entre las esquinas j y j+1 da a la vecina j+1
    const esq = ve.map((w, j) => centro(i, w, ve[(j + 1) % ve.length]));
    celdas.push({ c, esq, vec: ve.map((_, j) => ve[(j + 1) % ve.length]) });
  }
  return celdas;
}

export default {
  id: 'colmena-basaltica',
  nombre: 'Colmena basáltica',
  familia: 'mineral',
  zonas: ['interior', 'habitable'],
  peso: 8,
  descripcionCorta: 'Millares de columnas hexagonales que suben y bajan como un órgano que respira.',
  epitetos: ['Hexagonal', 'el Órgano', 'de las Columnas', 'Panal', 'de Seis Lados', 'el Teselado', 'Calzada', 'que Respira'],
  radioKm: [2600, 8800],
  lunas: [0, 4],
  lunaPesos: { rocosa: 6, volcanica: 3, metalica: 1, cristal: 1 },
  civilizacion: [30, 18, 18, 18, 10, 6],

  spec(rng, base) {
    const hsl = base.hsl;
    const t0 = base.temperatura;
    let pesos = Object.entries(VARIANTES).map(([k, v]) => [k, v.peso]);
    if (Number.isFinite(t0)) pesos = pesos.map(([k, w]) => [k, w * (t0 > 80 ? (k === 'basalto' || k === 'obsidiana' ? 2 : 0.35) : t0 < 40 ? (k === 'basalto' ? 0.4 : 1) : 1)]);
    const vid = rng.weighted(pesos), V = VARIANTES[vid];
    // desplaza un color un poco en HSL sin salirse de la familia
    const mueve = (c, dh, ds, dl) => {
      const r = ((c >> 16) & 255) / 255, g = ((c >> 8) & 255) / 255, b = (c & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
      let h = 0, s = 0; if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = (mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) / 6; }
      return hsl(h + dh, s * (1 + ds), l * (1 + dl));
    };
    const dh = rng.range(-0.018, 0.018), dl = rng.range(-0.1, 0.1), dhG = vid === 'obsidiana' ? rng.pick([0, 0, 0.09, -0.16]) : vid === 'basalto' ? rng.range(-0.02, 0.025) : rng.range(-0.012, 0.012);
    const pal = {
      a: mueve(V.a, dh, 0, dl), b: mueve(V.b, dh, 0, dl), c: mueve(V.c, dh, 0, dl * 0.5), d: mueve(V.d, vid === 'basalto' ? rng.range(-0.03, 0.12) : dh, 0, 0),
      liq0: mueve(V.liq0, dhG, 0, 0), liq1: mueve(V.liq1, dhG, 0, 0), glow: mueve(V.glow, dhG, 0, 0),
    };
    const frec = rng.weighted([[rng.int(8, 11), 4], [rng.int(12, 15), 5], [rng.int(16, 20), 4]]);
    const escalones = vid === 'marmol' || rng.chance(0.4) ? rng.range(0.55, 1.1) : 0; // alturas en peldaños o libres
    const torres = rng.weighted([[0, 2], [rng.int(1, 3), 4], [rng.int(4, 7), 3]]);
    const mar = vid === 'calzada' ? rng.range(0.38, 0.6) : vid === 'panal' ? rng.range(0.04, 0.2) : rng.range(0.1, 0.36); // fracción de celdas inundadas
    const radioKm = Math.round(rng.range(2600, 8800) / 10) * 10;
    const celdas = 10 * frec * frec + 2;
    const teclas = rng.range(0.08, 0.24);
    const civ = rng.weighted([[0, 30], [1, 18], [2, 18], [3, 18], [4, 10], [5, 6]]);
    const nota = rng.pick(['do', 're', 'mi bemol', 'fa', 'sol', 'la']);
    const LIQ = { basalto: 'lava', calzada: 'agua', panal: 'miel', marmol: 'oro fundido', jade: 'leche de luz', lavanda: 'leche de luz', obsidiana: 'plasma' }[vid];
    const ladoKm = Math.round(radioKm * 1.1 / frec);

    const vive = V.hab[1] > 30;
    const rocas = ['columnas hexagonales', vid === 'panal' ? 'bloques de cera' : 'bloques de seis lados', rng.pick(['escalones gigantes', 'arcos entre columnas', 'agujas de ' + V.suelo.split(' ')[0]])];
    if (civ >= 2) rocas.push(civ >= 4 ? 'torres coronadas de luz' : 'torres con ventanas en los costados');
    if (civ === 1) rocas.push('ruinas de escaleras de seis tramos');

    return {
      meta: {
        temperatura: Math.round(rng.range(...V.temp)), gravedad: +rng.range(0.5, 1.35).toFixed(2), duracionDia: +rng.range(12, 64).toFixed(1),
        habitabilidad: Math.round(rng.range(...V.hab)), radioKm, civilizacion: civ,
        atmosfera: {
          basalto: 'espesa y cálida, con olor a cerilla recién apagada', calzada: 'limpia y salada, con nubes bajas de espuma', panal: 'dorada y dulzona; engorda respirar hondo',
          marmol: 'fresca y en silencio, como la de una biblioteca', jade: 'húmeda y verde, con un fondo de té', lavanda: 'suave, con un fondo de lavanda y piedra mojada', obsidiana: 'enrarecida y cargada de electricidad estática',
        }[vid],
        descripcion: [
          'Entero de columnas hexagonales, como si alguien hubiera embaldosado {nombre} con infinita paciencia y luego se hubiera puesto a jugar con las alturas.',
          'Las columnas suben y bajan muy despacio, unas detrás de otras, y el planeta entero respira en ' + nota + '. En la nave se ha puesto de moda acompasar la siesta.',
          { basalto: 'La lava corre por las juntas y enciende los costados de las columnas: de noche, {nombre} es un brasero visto desde arriba.', calzada: 'El mar rompe contra escalones perfectos de seis lados, y en cada charca hay una estrella de mar que también tiene opiniones sobre la simetría.',
            panal: 'La miel llena las celdas abiertas y brilla por dentro como una lámpara antigua. Las selladas guardan inviernos que aún no han llegado.', marmol: 'Vetas de oro fundido recorren las juntas del mármol, igual que se arregla una taza querida: presumiendo de la grieta.',
            jade: 'La luz entra en el jade y tarda en salir; al anochecer, las columnas devuelven un verde tranquilo, de lámpara de lectura.', lavanda: 'El jade lavanda guarda la tarde dentro y la suelta poco a poco cuando se va el sol.',
            obsidiana: 'Entre las columnas de vidrio negro corre un plasma manso que ronronea. No quema: hace cosquillas en los empastes.' }[vid],
          'Desde {lugar} se puede cruzar medio mundo a saltos, siempre que se tenga buena rodilla y ninguna prisa.',
          'Doce de sus celdas son pentágonos. Nadie sabe por qué, pero los topógrafos les llevan flores.',
          'Quien haya pasado una tarde colocando losetas reconocerá la sensación: dan ganas de buscar la ficha que falta y ponerla.',
          'El radar devuelve un acorde en lugar de un eco. El ordenador de a bordo lo ha guardado como tono de llamada.',
        ],
        lugares: ['la Escalinata Mayor', 'el Órgano del Norte', 'la Plaza de los Doce Pentágonos', 'la Calzada Larga', 'el Valle de las Juntas', 'los Tubos Altos', 'la Celda Vacía'],
        leyendas: [
          'Cuentan que en {lugar} hay una columna que baja si te sientas en ella con el ánimo pesado y sube cuando se te pasa.',
          'Alguien dejó una partida a medias en {lugar}, con losetas del tamaño de provincias. Le toca a las negras desde hace nueve mil años.',
          'Dicen que las columnas de {lugar} tocan, muy lento, la banda sonora de una película que todavía no se ha rodado.',
          'Un viejo cartógrafo coloreó el mapa entero con solo tres lápices y se jubiló feliz al llegar a {lugar}.',
          'Si pones la oreja en {lugar} se oye el mar, aunque no haya mar; si lo hay, se oye a alguien poniendo la oreja.',
        ],
        civFrases: [
          'Viven dentro de las columnas, una familia por planta, y el ascensor es la propia casa cuando le toca subir.',
          'Sus calles siguen las juntas y todas las esquinas son de ciento veinte grados: nadie se ha chocado nunca con nadie.',
          'Reparten las tierras por losetas y las disputas de lindes se resuelven con una tirada de dados y un café.',
          'En las noches claras encienden los bordes de las tapas, y desde la órbita se ve un tablero esperando jugadores.',
          'Sus músicos afinan columnas enteras. El concierto de {lugar} empezó hace dos siglos y va por el segundo movimiento.',
        ],
        extras: {
          'Variante': V.nombre,
          'Columnas': `${fmt(celdas)} grandes (12 de cinco lados)`,
          'Lado medio': `${fmt(ladoKm)} km`,
          'En las juntas': LIQ,
        },
        superficie: {
          caminable: true, plataforma: null, suelo: V.suelo,
          paleta: [pal.liq0, pal.d, pal.a, pal.b, pal.c],
          rugosidad: +rng.range(0.3, 0.6).toFixed(2), relieve: +rng.range(0.55, 0.9).toFixed(2),
          biomas: ['calzada de hexágonos', 'escalinata de columnas', vid === 'panal' ? 'celdas de miel' : 'valle de las juntas', torres ? 'órgano de torres' : 'meseta teselada'],
          liquido: { tipo: LIQ, color: pal.liq1, nivel: +lim(mar * 0.8, 0.08, 0.5).toFixed(2) },
          cielo: { dia: hsl(V.glowH, 0.32, vid === 'calzada' ? 0.62 : 0.46), horizonte: mueve(V.atmo, 0, 0, 0.1), noche: hsl(V.glowH, 0.4, 0.05), estrellasDeDia: false },
          niebla: { color: V.atmo, densidad: +rng.range(0.12, 0.34).toFixed(2) },
          luzAmbiente: hsl(V.glowH, 0.35, 0.3),
          emisivo: vid === 'calzada' ? null : { color: pal.glow, intensidad: vid === 'basalto' || vid === 'obsidiana' ? 0.95 : 0.6 },
          flora: vid === 'panal' ? ['flores de cera', 'hierba dorada'] : vive ? ['liquenes y musgo en las tapas', rng.pick(['helechos en las juntas', 'arbustos redondos', 'juncos altos'])] : [],
          rocas, particulas: { basalto: ['brasas', 'ceniza'], calzada: ['lluvia fina'], panal: ['polen'], marmol: ['polvo de oro'], jade: ['luciernagas'], lavanda: ['luciernagas'], obsidiana: ['chispas'] }[vid],
          clima: { basalto: ['calima'], calzada: ['viento salado', 'niebla'], panal: ['calima dorada'], marmol: ['viento suave'], jade: ['niebla'], lavanda: ['niebla violeta'], obsidiana: ['rayos mansos'] }[vid],
          sonido: ['órgano lejano', { basalto: 'crepitar de lava', calzada: 'oleaje', panal: 'zumbido de abejas', marmol: 'goteo metálico', jade: 'campanas de piedra', lavanda: 'campanas de piedra', obsidiana: 'zumbido eléctrico' }[vid]],
          fauna: vid === 'panal' ? ['bandadas de abejas de luz', 'pastadores peludos'] : vive ? [rng.pick(['aves marinas voladoras', 'pastadores de musgo']), 'reptantes de seis patas'] : ['ninguna'],
          vida: vive ? +rng.range(0.25, 0.55).toFixed(2) : 0,
        },
      },
      visual: {
        variante: vid, mat: V.mat, liq: V.liq, pal, frec, escalones, torres, mar, teclas,
        amp: rng.range(0.05, 0.085) * (vid === 'panal' ? 0.6 : 1), jitter: rng.range(0.35, 1.0) * (vid === 'panal' ? 0.5 : 1),
        torreH: rng.range(0.09, 0.2),
        hueco: { basalto: 0.07, calzada: 0.055, panal: 0.02, marmol: 0.06, jade: 0.08, lavanda: 0.08, obsidiana: 0.075 }[vid] * rng.range(0.8, 1.3),
        giro: rng.chance(0.4) ? rng.range(0.12, 0.42) : rng.range(0, 0.05), inclina: vid === 'panal' ? 0.03 : rng.range(0.05, 0.26),
        talla: rng.chance(0.5) ? 1 : 0, sellada: rng.range(0.22, 0.55),
        semilla: rng.int(1, 2000000000), seedOff: [rng.range(-30, 30), rng.range(-30, 30), rng.range(-30, 30)],
        civColor: V.civ,
        atmo: { color: V.atmo, strength: V.fuerza, shell: 1.11, nightGlow: vid === 'basalto' || vid === 'obsidiana' ? 0.05 : 0 },
        rings: 0.14, ringHue: V.glowH, extent: 1.06, spin: rng.range(0.03, 0.065), radioSombras: 1.03, radioGravedad: 1.09,
      },
    };
  },

  *build(v, ctx) { // los yield reparten la construcción en trozos cortos (generatePlanetPorPasos)
    const { THREE, track } = ctx;
    const nivel = ctx.detail.nivel, alta = nivel === 'alta', baja = nivel === 'baja';
    const C = (h) => new THREE.Color(h);
    const civ = v.civ | 0, P = v.pal, panal = v.mat === 1;

    /* ================= celdas y alturas (CPU) ================= */
    const n = Math.min(v.frec, alta ? (panal ? 18 : 20) : baja ? 11 : 15);
    const G = yield* goldberg(n), N = G.length, cel = 1.107 / n; // cel = distancia entre centros
    const n3 = hacerRuido(azar(v.semilla)), rT = azar(v.semilla + 3), rC = azar(v.semilla + 11);
    const torres = Array.from({ length: v.torres }, (_, i) => { const u = rT() * 1.7 - 0.85, a = rT() * 6.28318, s = Math.sqrt(1 - u * u); return { c: [s * Math.cos(a), u, s * Math.sin(a)], r: 0.16 + 0.22 * rT(), h: v.torreH * (0.55 + 0.45 * rT()) }; });
    const H = new Float64Array(N), az = G.map(() => [rC(), rC(), rC(), rC(), rC(), rC()]);
    yield 'alturas';
    for (let i = 0; i < N; i++) {
      if (i % 300 === 299) yield 'alturas';
      const [x, y, z] = G[i].c;
      let h = n3(x * 1.6, y * 1.6, z * 1.6) * 0.75 + n3(x * 3.4 + 7, y * 3.4, z * 3.4) * 0.4 + n3(x * 7.5, y * 7.5 + 7, z * 7.5) * 0.18;
      h = Math.sign(h) * Math.pow(Math.abs(h), 0.85) * v.amp * 1.7 + (az[i][0] - 0.5) * v.amp * 0.55 * v.jitter;
      for (const t of torres) { const d = Math.acos(lim(x * t.c[0] + y * t.c[1] + z * t.c[2], -1, 1)) / t.r; if (d < 1) h = Math.max(h, 0) + t.h * Math.pow(1 - d, 1.25) * (0.72 + 0.56 * az[i][1]); }
      if (v.escalones) { const e = cel * v.escalones * 0.42; h = Math.round(h / e) * e + (az[i][0] - 0.5) * e * 0.18; }
      H[i] = h;
    }
    const orden = Float64Array.from(H).sort(), corte = orden[Math.floor(N * v.mar)];
    // el nivel del líquido queda en uMar; las celdas por debajo están inundadas
    const uMar = 0.955, desnivel = 0.012 + 0.1 * cel;
    const seca = new Uint8Array(N), top = new Float64Array(N);
    for (let i = 0; i < N; i++) { const h = H[i] - corte; seca[i] = h > 0 ? 1 : 0; top[i] = h > 0 ? uMar + desnivel + h : uMar; }

    /* ---- plantillas: cada vértice sabe esquina, anillo, lado, extremo y zona ---- */
    // anillos: 0 pie · 1 canto · 2 borde · 3 borde interior · 4 fondo del rebaje · 5 centro
    const plantilla = (tiras, abanico) => {
      const p = [], u = [], ix = [];
      for (let l = 0; l < 6; l++) {
        for (const [a, b, zona] of tiras) { const o = p.length / 3; p.push(l, a, l, l + 1, a, l, l + 1, b, l, l, b, l); u.push(0, zona, 1, zona, 1, zona, 0, zona); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }
        const o = p.length / 3; p.push(l, abanico, l, l + 1, abanico, l, l, 5, l); u.push(0, 4, 1, 4, 0.5, 4); ix.push(o, o + 1, o + 2);
      }
      return { p: new Float32Array(p), u: new Float32Array(u), ix };
    };
    const instancias = (pl, idx) => {
      const g = track(new THREE.InstancedBufferGeometry());
      g.setAttribute('position', new THREE.BufferAttribute(pl.p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(pl.u, 2)); g.setIndex(pl.ix);
      const m = idx.length, K = Array.from({ length: 6 }, () => new Float32Array(m * 3)), ce = new Float32Array(m * 4), ow = new Float32Array(m * 4), na = new Float32Array(m * 3), nb = new Float32Array(m * 3), ex = new Float32Array(m * 4);
      idx.forEach((i, q) => {
        const g1 = G[i], k = g1.esq.length, a = az[i];
        for (let j = 0; j < 6; j++) { const e = g1.esq[j % k]; K[j][q * 3] = e[0]; K[j][q * 3 + 1] = e[1]; K[j][q * 3 + 2] = e[2]; }
        for (let j = 0; j < 6; j++) { const h = top[g1.vec[Math.min(j, k - 1)]]; if (j < 3) na[q * 3 + j] = h; else nb[q * 3 + j - 3] = h; }
        ce.set([...g1.c, (Math.floor(a[2] * 2048) + 0.5) / 2048], q * 4);
        const tecla = a[3] < v.teclas && seca[i];
        ow.set([top[i], seca[i] ? (tecla ? Math.min(0.03, (top[i] - uMar) * 0.55) * (0.5 + 0.5 * a[4]) : 0.0028) : 0, 0.22 + 0.2 * a[4], tecla ? a[5] * 6.283 : (g1.c[0] * 2.1 + g1.c[1] * 1.3 - g1.c[2] * 1.7) * 2.2], q * 4);
        ex.set([(a[4] - 0.5) * 2 * v.giro, (a[5] - 0.5) * 2 * v.inclina, (a[1] - 0.5) * 2 * v.inclina, a[0] < v.sellada ? 1 : 0], q * 4);
      });
      K.forEach((k, j) => g.setAttribute('aK' + j, new THREE.InstancedBufferAttribute(k, 3)));
      g.setAttribute('aCen', new THREE.InstancedBufferAttribute(ce, 4)); g.setAttribute('aOwn', new THREE.InstancedBufferAttribute(ow, 4));
      g.setAttribute('aNa', new THREE.InstancedBufferAttribute(na, 3)); g.setAttribute('aNb', new THREE.InstancedBufferAttribute(nb, 3)); g.setAttribute('aExt', new THREE.InstancedBufferAttribute(ex, 4));
      g.instanceCount = m; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.4);
      return g;
    };
    const iCol = [], iLiq = [];
    for (let i = 0; i < N; i++) (seca[i] ? iCol : iLiq).push(i);

    /* ================= uniforms y GLSL común ================= */
    // perfil de la tapa: (retranqueo, altura en tamaños de celda) por anillo; A = normal, B = la otra (sellada, sin tallar…)
    const h0 = v.hueco, V2 = (a, b) => new THREE.Vector2(a, b);
    const PER = {
      0: [[V2(h0, 0), V2(h0, -0.05), V2(h0 + 0.08, 0), V2(h0 + 0.3, 0.004), V2(h0 + 0.34, v.talla ? -0.03 : 0.008), V2(1, v.talla ? -0.03 : 0.012)], [V2(h0, 0), V2(h0, -0.035), V2(h0 + 0.05, 0), V2(h0 + 0.4, 0.012), V2(h0 + 0.5, 0.014), V2(1, 0.02)]],
      1: [[V2(h0, 0), V2(h0, -0.03), V2(h0 + 0.03, 0), V2(h0 + 0.13, 0), V2(h0 + 0.16, -0.2), V2(1, -0.21)], [V2(h0, 0), V2(h0, -0.03), V2(h0 + 0.03, 0), V2(h0 + 0.13, 0), V2(h0 + 0.3, 0.035), V2(1, 0.085)]],
      2: [[V2(h0, 0), V2(h0, -0.07), V2(h0 + 0.09, 0), V2(h0 + 0.2, 0), V2(h0 + 0.23, v.talla ? -0.05 : 0.05), V2(1, v.talla ? -0.05 : 0.05)], [V2(h0, 0), V2(h0, -0.05), V2(h0 + 0.07, 0), V2(h0 + 0.4, 0), V2(h0 + 0.5, 0), V2(1, 0)]],
      3: [[V2(h0, 0), V2(h0, -0.14), V2(h0 + 0.1, -0.03), V2(h0 + 0.24, 0.02), V2(h0 + 0.5, 0.05), V2(1, 0.06)], [V2(h0, 0), V2(h0, -0.14), V2(h0 + 0.1, -0.03), V2(h0 + 0.24, 0.02), V2(h0 + 0.3, v.talla ? -0.04 : 0.04), V2(1, v.talla ? -0.04 : 0.05)]],
      4: [[V2(h0, 0), V2(h0, -0.09), V2(h0 + 0.13, 0), V2(h0 + 0.3, 0.012), V2(h0 + 0.6, 0.03), V2(1, 0.05)], [V2(h0, 0), V2(h0, -0.2), V2(h0 + 0.3, 0.02), V2(h0 + 0.5, 0.1), V2(h0 + 0.7, 0.16), V2(1, 0.22)]],
    }[v.mat];
    const U = {
      uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime, uSeed: { value: new THREE.Vector3(...v.seedOff) },
      uA: { value: C(P.a) }, uB: { value: C(P.b) }, uC: { value: C(P.c) }, uD: { value: C(P.d) }, uL0: { value: C(P.liq0) }, uL1: { value: C(P.liq1) }, uGlow: { value: C(P.glow) },
      uPerA: { value: PER[0] }, uPerB: { value: PER[1] }, uMar: { value: uMar }, uCel: { value: cel }, uCiv: { value: civ }, uCivColor: { value: C(v.civColor) },
    };
    const defines = { MAT: v.mat, LIQ: v.liq, ...(alta ? { ALTA: 1 } : {}), ...(baja ? { BAJA: 1 } : {}) };
    const VERT = /* glsl */`
uniform vec3 uLightDir;uniform float uTime;uniform vec2 uPerA[6];uniform vec2 uPerB[6];uniform float uMar;uniform float uCel;
attribute vec3 aK0;attribute vec3 aK1;attribute vec3 aK2;attribute vec3 aK3;attribute vec3 aK4;attribute vec3 aK5;
attribute vec4 aCen;attribute vec4 aOwn;attribute vec3 aNa;attribute vec3 aNb;attribute vec4 aExt;
varying vec3 vObj;varying vec3 vRel;varying vec3 vLo;varying vec3 vCo;
varying vec4 vQ; // altura propia, altura de la vecina, zona, radio en la tapa (1 borde · 0 centro)
varying vec4 vW; // extremo del lado, azar, altura de la vecina del lado del sol, distancia a ese borde
varying vec4 vC; // centro de la celda, perfil
vec3 esq(float i){i=mod(i+0.5,6.0);return i<1.0?aK0:i<2.0?aK1:i<3.0?aK2:i<4.0?aK3:i<5.0?aK4:aK5;}
float alt(float i){i=mod(i+0.5,6.0);return i<1.0?aNa.x:i<2.0?aNa.y:i<3.0?aNa.z:i<4.0?aNb.x:i<5.0?aNb.y:aNb.z;}
void main(){
  float ci=position.x,an=position.y,la=position.z,zona=uv.y;vec3 c=aCen.xyz;int ia=int(an+0.5);
  float H=aOwn.x+aOwn.y*sin(uTime*aOwn.z+aOwn.w);
  vec2 pf=mix(uPerA[ia],uPerB[ia],aExt.w);
  #ifdef LIQUIDO
  pf=vec2(an>4.5?1.0:0.0,0.0);
  #endif
  vec3 of=(esq(ci)-c)*(1.0-pf.x);
  float gi=aExt.x*smoothstep(0.5,2.0,an);of=of*cos(gi)+cross(c,of)*sin(gi);
  float r=H+pf.y*uCel;
  vec3 e1=normalize(cross(c,abs(c.y)<0.9?vec3(0.0,1.0,0.0):vec3(1.0,0.0,0.0)));vec3 e2=cross(c,e1);
  r+=(dot(of,e1)*aExt.y+dot(of,e2)*aExt.z)*step(0.5,an);
  #ifndef LIQUIDO
  if(an<0.5)r=uMar-0.03;
  #else
  r=uMar;
  #endif
  vObj=(c+of)*r;vRel=vObj-c*uMar;
  vec3 a=modelMatrix[0].xyz,b=modelMatrix[1].xyz,d=modelMatrix[2].xyz;float s2=dot(a,a);vec3 q=cameraPosition-modelMatrix[3].xyz;
  vLo=vec3(dot(a,uLightDir),dot(b,uLightDir),dot(d,uLightDir));vCo=vec3(dot(a,q),dot(b,q),dot(d,q))/s2;
  // vecina del lado del sol: qué altura tiene y a qué distancia queda su borde
  vec3 L=normalize(vLo);vec3 lt=normalize(L-c*dot(c,L)+1e-4);float sw=1e-3,sh=0.0,ap=length((aK0+aK1)*0.5-c);
  for(int j=0;j<6;j++){float fj=float(j);vec3 m=normalize((esq(fj)+esq(fj+1.0))*0.5-c);float w=max(dot(m,lt),0.0);w*=w;w*=w;sw+=w;sh+=w*alt(fj);}
  float hv=zona>2.5?max(alt(ci),alt(ci-1.0)):alt(la);
  if(an>4.5)hv=min(hv,H);
  vQ=vec4(H,hv,zona,an>4.5?0.0:1.0-pf.x);vW=vec4(uv.x,aCen.w,sh/sw,ap-dot(of,lt));vC=vec4(c,aExt.w);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(vObj,1.0);
}`;
    const COMUN = /* glsl */`
uniform vec3 uLightColor;uniform float uTime;uniform vec3 uSeed;uniform float uMar;uniform float uCel;
uniform vec3 uA;uniform vec3 uB;uniform vec3 uC;uniform vec3 uD;uniform vec3 uL0;uniform vec3 uL1;uniform vec3 uGlow;uniform float uCiv;uniform vec3 uCivColor;
varying vec3 vObj;varying vec3 vRel;varying vec3 vLo;varying vec3 vCo;varying vec4 vQ;varying vec4 vW;varying vec4 vC;
${ctx.NOISE_GLSL}
${ctx.UTIL_GLSL}
float h1(float x){return fract(sin(x*127.1)*43758.5453);}
// el líquido: color ya iluminado y con su luz propia. orilla: 0 lejos … 1 pegado a una columna
vec3 liquido(vec3 p,vec3 L,vec3 V,float orilla){
  vec3 N=normalize(p);float nl=dot(N,L),ndl=max(nl,0.0),noche=1.0-smoothstep(-0.15,0.2,nl);vec3 q=N*uMar;
  #if LIQ==0
  // lava: costra que se cuartea y ríos claros
  vec3 w=q*5.5+uSeed+vec3(0.0,uTime*0.012,0.0);float a=snoise(w+0.6*snoise(w*0.6));float b=snoise(w*2.7-uTime*0.02);
  float calor=clamp(0.62+0.5*a+0.24*b+0.5*orilla,0.0,1.4);
  vec3 c=mix(uL0*0.4,uL1,smoothstep(0.35,0.85,calor));c+=vec3(1.0,0.72,0.28)*uL1*smoothstep(0.85,1.35,calor)*1.5;
  return c*(1.05+0.35*noche)+uL0*ndl*uLightColor*0.25;
  #elif LIQ==1
  // miel: ámbar espeso que se enciende por dentro
  vec3 w=q*4.0+uSeed+vec3(uTime*0.01,0.0,0.0);float a=snoise(w+0.8*snoise(w*0.7))*0.5+0.5;
  vec3 c=mix(uL0,uL1,smoothstep(0.1,0.95,a+0.35*orilla));vec3 R=reflect(-V,N);
  return c*(0.35+0.55*ndl)*uLightColor+uGlow*(0.16+0.5*a*a)*(0.45+0.75*noche)+uLightColor*pow(max(dot(R,L),0.0),90.0)*0.7;
  #elif LIQ==2
  // oro fundido: espejo cálido con ondas lentas
  vec3 w=q*7.0+uSeed;float a=snoise(w+vec3(uTime*0.02,0.0,0.0)),b=snoise(w*2.3-vec3(0.0,uTime*0.025,0.0));vec3 Nr=normalize(N+0.16*vec3(a,b,a*b));vec3 R=reflect(-V,Nr);
  float ci=smoothstep(-0.6,0.9,snoise(R*2.2+uSeed));vec3 c=mix(uL0,uL1,0.25+0.75*ci);
  return c*(0.10+0.75*max(dot(Nr,L),0.0))*uLightColor+uL1*uLightColor*pow(max(dot(R,L),0.0),26.0)*1.5+uGlow*(0.10+0.32*noche)*(0.4+0.8*ci+0.6*orilla);
  #elif LIQ==3
  // mar: hondo lejos de las columnas, turquesa y espuma al pie
  vec3 w=q*16.0+uSeed;float o=snoise(w+vec3(uTime*0.05,0.0,uTime*0.03));float o2=snoise(w*2.6-uTime*0.07);
  vec3 Nr=normalize(N+0.05*vec3(o,o2,-o));float pr=clamp(orilla*1.1+0.16*o,0.0,1.0);vec3 c=mix(uL0,uL1,smoothstep(0.02,0.8,pr));
  float ola=sin((orilla*9.0-uTime*0.45)+o*1.7)*0.5+0.5;float esp=smoothstep(0.80,0.97,orilla+0.07*o2)+smoothstep(0.5,0.9,orilla)*smoothstep(0.8,1.0,ola)*0.55;
  vec3 R=reflect(-V,Nr);float F=0.03+0.97*pow(max(1.0-max(dot(N,V),0.0),0.0),5.0);
  vec3 r=c*(0.02+0.85*max(dot(Nr,L),0.0))*uLightColor+vec3(0.8,0.86,0.86)*esp*(0.02+0.62*ndl)*uLightColor;
  r+=uLightColor*(pow(max(dot(R,L),0.0),160.0)*1.3+pow(max(dot(R,L),0.0),18.0)*0.12)*smoothstep(0.0,0.1,nl)+mix(uL1,vec3(1.0),0.4)*F*0.35*smoothstep(-0.2,0.3,nl)*uLightColor;
  return r+uGlow*noche*(esp*0.5+smoothstep(0.35,1.0,orilla)*0.10)*(0.6+0.4*o2);
  #elif LIQ==4
  // plasma manso: filamentos que se peinan solos
  vec3 w=q*6.0+uSeed+vec3(uTime*0.03,uTime*0.02,0.0);float k=snoise(w*0.7);float a=1.0-abs(snoise(w+0.7*k));float b=1.0-abs(snoise(w*2.3+k-uTime*0.05));
  float f=pow(max(a,0.0),5.0)+0.55*pow(max(b,0.0),7.0);vec3 c=mix(uL0,uL1,0.25+0.6*a*a);
  return c*(0.4+0.5*orilla)+mix(uL1,vec3(1.0,0.86,1.0),0.3+0.4*pow(max(b,0.0),9.0))*f*(1.15+0.4*noche);
  #else
  // leche de luz
  vec3 w=q*4.5+uSeed+vec3(0.0,uTime*0.012,0.0);float a=snoise(w+0.9*snoise(w*0.8))*0.5+0.5;vec3 c=mix(uL0,uL1,0.3+0.6*a+0.2*orilla);
  return c*(0.05+0.6*ndl)*uLightColor+uGlow*(0.14+0.34*a*a+0.2*orilla)*(0.42+0.75*noche)+uLightColor*pow(max(dot(reflect(-V,N),L),0.0),60.0)*0.4;
  #endif
}
`;

    /* ================= columnas ================= */
    const mCol = track(new THREE.ShaderMaterial({ uniforms: U, defines, vertexShader: VERT, fragmentShader: /* glsl */`
${COMUN}
void main(){
  vec3 L=normalize(vLo),V=normalize(vCo-vObj),c=vC.xyz;
  vec3 N=normalize(cross(dFdx(vRel)*64.0,dFdy(vRel)*64.0));if(dot(N,V)<0.0)N=-N;
  float r=length(vObj),H=vQ.x,Hn=vQ.y,zona=vQ.z,ra=clamp(vQ.w,0.0,1.0),s=(floor(vW.y*2048.0)+0.5)/2048.0,otro=vC.w;
  float costado=1.0-step(0.5,zona),plana=step(2.5,zona);           // costado de la columna · tapa (de borde para dentro)
  float s2=h1(s*13.7),s3=h1(s*29.3);
  float nl=dot(c,L),noche=1.0-smoothstep(-0.14,0.16,nl);
  // sol: el planeta tapa, y la vecina más alta del lado del sol echa sombra sobre la tapa
  float planeta=smoothstep(-0.10,0.05,nl+(H-uMar)*0.6);
  float tanE=max(nl,0.0)/max(length(L-c*nl),0.05);
  float sombra=mix(1.0,smoothstep(-0.25,0.35,(vW.w*tanE-(vW.z-H))/uCel),step(0.5,zona));
  float ndl=max(dot(N,L),0.0)*planeta*sombra;
  // oclusión: al pie de los costados y junto a vecinas más altas en la tapa
  float pie=max(Hn,uMar);
  float ao=costado>0.5?mix(0.22,1.0,smoothstep(0.0,uCel*0.85,r-pie)):1.0-0.72*clamp((Hn-H)/(uCel*1.1),0.0,1.0)*ra*ra;
  // luz del líquido: sube por los costados que dan a un valle y se cuela por las juntas
  float valle=1.0-smoothstep(uMar+0.002,uMar+0.03,Hn);              // la vecina está inundada
  float abre=smoothstep(0.0,1.3*uCel,H-Hn);
  float sube=max(r-uMar,0.0);
  float luzL=costado*(exp(-sube/(0.014+0.03*valle+0.008*abre))*(0.75+0.5*valle)+0.32*valle*exp(-sube/0.075));
  luzL+=(1.0-costado)*(0.16*exp(-max(H-uMar,0.0)/0.035)*pow(max(ra,0.0),5.0)*(0.5+valle));
  vec3 u=vObj;
  vec3 col;float esp=0.1,bri=14.0,trans=0.0;vec3 emis=vec3(0.0);
  float n1=snoise(u*9.0+uSeed+s*3.0);
  #ifndef BAJA
  float n2=snoise(u*31.0+s*7.0);
  #else
  float n2=0.0;
  #endif
  #if MAT==0
  // basalto: gris con tapa gastada, líquenes o musgo por zonas y marcas de cincel en los costados
  col=mix(uA,uB,s2*0.75+0.25*n1);col=mix(col,uC,(1.0-costado)*(0.25+0.35*s3+0.2*n1));
  col*=1.0+0.16*n2+costado*0.12*sin(r*520.0+n1*3.0+s*40.0);
  float mus=smoothstep(0.05,0.5,snoise(c*2.6+uSeed.zxy)+0.35*n1+0.3*(s3-0.5))*(1.0-costado*0.8);
  #if LIQ==3
  mus*=smoothstep(uMar+0.012,uMar+0.05,H);col=mix(col,uD*(0.8+0.4*s2),mus*0.85);
  #else
  col=mix(col,uD,mus*0.4);
  #endif
  esp=0.10;bri=12.0;
  #elif MAT==1
  // panal: paredes de cera, miel dentro de las celdas abiertas, tapas de cera arrugada en las selladas
  float miel=step(3.5,zona)*(1.0-otro);
  col=mix(uA,uB,0.55*s2+0.25*n1);col=mix(col,uC,step(1.5,zona)*step(zona,2.5)*0.5);
  float arr=snoise(u*22.0+s*11.0);
  if(otro>0.5&&plana>0.5){col=mix(uC,uA,0.35+0.35*s2+0.25*arr);col*=0.82+0.25*smoothstep(0.0,0.9,1.0-ra)+0.12*n2;}
  trans=0.35;esp=0.12;bri=18.0;
  if(miel>0.5){
    float rem=snoise(u*7.0+uSeed+uTime*0.02);float men=smoothstep(0.62,0.98,ra/0.86);
    col=mix(uL1,uL0,men*0.75)*(0.8+0.25*rem);esp=1.0;bri=140.0;trans=0.0;
    float br=(0.55+0.45*s3)*(0.75+0.25*sin(uTime*0.3+s*50.0));
    emis+=uGlow*(1.0-0.75*men)*(0.55+0.35*rem)*br*(0.28+1.05*noche);
  }else emis+=uGlow*mix(uA,uC,0.5)*(0.05+0.16*noche)*(otro>0.5?0.4+0.8*(1.0-ra)*s3:0.7);  // la cera deja pasar un poco
  #elif MAT==2
  // mármol: vetas grises y otras de oro que cruzan de columna en columna
  vec3 w=u*2.6+uSeed;float t=snoise(w*1.7);float ve=abs(snoise(w+0.55*t));float vo=abs(snoise(w*1.5+4.0-0.6*t));
  col=mix(uA,uC,0.4+0.4*n1);col=mix(col,uB,s2*0.35);col=mix(col,uD,(smoothstep(0.16,0.0,ve)*0.55+smoothstep(0.03,0.0,ve)*0.35));
  float oro=smoothstep(0.030,0.012,vo);
  float marco=step(1.5,zona)*step(zona,2.5)*step(0.62,s3)*(1.0-otro)+step(2.5,zona)*step(zona,3.5)*step(0.62,s3)*(1.0-otro);
  oro=max(oro,marco);
  vec3 Ro=reflect(-V,N);float bo=pow(max(dot(Ro,L),0.0),14.0)*planeta;float co=smoothstep(-0.5,0.8,snoise(Ro*2.0+uSeed));
  col=mix(col,uL1*(0.35+0.5*co),oro);emis+=oro*(uL1*uLightColor*bo*0.9+uGlow*(0.04+0.22*noche)*(0.5+0.7*co));
  esp=0.35;bri=70.0;trans=0.08;
  #elif MAT==3
  // jade: nubes por dentro, luz que entra y tarda en salir
  float nub=snoise(u*5.0+uSeed+0.7*n1)*0.5+0.5;col=mix(uA,uB,nub);col=mix(col,uC,smoothstep(0.55,1.0,nub*0.7+0.4*s2)*0.75);col=mix(col,uD,smoothstep(0.35,0.0,nub+0.2*s3)*0.7);
  trans=0.75;esp=0.5;bri=90.0;
  emis+=mix(uGlow,col,0.55)*(0.03+0.20*noche)*(0.25+0.9*s2*s2)*(0.6+0.5*nub);
  #else
  // obsidiana: vidrio negro con ondas de fractura y reflejo del cielo
  vec3 fr=vec3(sin(dot(u,vec3(61.0,23.0,47.0))+n1*4.0+s*30.0),sin(dot(u,vec3(-31.0,57.0,19.0))+n1*5.0),n1)*0.07;N=normalize(N+fr*(0.4+0.6*costado));
  col=mix(uA,uB,s2*0.7);esp=1.1;bri=190.0;
  vec3 Rb=reflect(-V,N);float Fb=0.07+0.93*pow(max(1.0-max(dot(N,V),0.0),0.0),5.0);float cb=snoise(Rb*1.9+uSeed)*0.5+0.5;float cb2=snoise(Rb*4.3-uSeed)*0.5+0.5;
  emis+=mix(uC,uL1,cb2*0.5)*pow(max(cb,0.0),2.5)*(Fb*1.3+0.12)*(0.35+0.65*(1.0-noche))*uLightColor*ao;
  ndl=max(dot(N,L),0.0)*planeta*sombra;
  #endif
  // costados y tapas iluminados
  float env=max(dot(N,L)*0.5+0.5,0.0)*planeta;
  vec3 lit=col*(ndl*0.95+trans*0.30*env*env+0.05*planeta)*uLightColor*mix(0.55,1.0,ao)*ao;
  lit+=col*0.022*ao;
  vec3 Hh=normalize(L+V);float F=0.35+0.65*pow(max(1.0-max(dot(V,Hh),0.0),0.0),4.0);
  lit+=uLightColor*esp*F*pow(max(dot(N,Hh),0.0),bri)*planeta*sombra*ao*(MAT==4?2.0:1.0);
  // rebote del líquido
  #if LIQ==3
  lit+=(col*uL1*1.6*max(nl,0.0)*uLightColor+uGlow*col*0.5*noche)*luzL*0.5;
  col*=1.0;
  #else
  float fuerza=(LIQ==0?3.4:LIQ==4?3.0:LIQ==2?1.5:1.6)*(0.62+0.5*noche);
  lit+=uGlow*(col+0.035)*luzL*fuerza;
  #if MAT==4
  lit+=uGlow*luzL*0.30*(0.6+0.5*noche);
  #endif
  #endif
  // filo de luz: el canto de las tapas recoge el sol (o el resplandor) y dibuja el hexágono
  float canto=step(0.5,zona)*step(zona,1.5);
  lit+=col*canto*0.22*planeta*uLightColor*ao;
  #if MAT==4
  emis+=uGlow*canto*(0.06+0.45*noche)*smoothstep(0.35,0.9,s3)*exp(-max(H-uMar,0.0)/0.09);
  #endif
  // civilización: ventanas en los costados, faroles en las esquinas, calles de centro a centro y coronas de luz
  if(uCiv>0.5){
    float reg=snoise(c*1.9+uSeed*0.53)*0.5+0.5;float viv=smoothstep(0.78-0.085*uCiv,0.92-0.085*uCiv,reg+0.12*(s2-0.5));float enc=0.10+0.95*noche;
    float hab=step(1.0-viv*(uCiv<1.5?0.25:0.92),s3);
    float px=length(fwidth(vRel));
    if(costado>0.5){
      float fi=(r-uMar)/0.0105,co=vW.x*(uCel*62.0);vec2 f=vec2(fract(co),fract(fi));
      float ve=step(0.24,f.x)*step(f.x,0.76)*step(0.28,f.y)*step(f.y,0.78)*step(0.42,hash13(vec3(floor(co),floor(fi),s*400.0)));
      ve=mix(ve,0.13,smoothstep(0.004,0.011,px))*step(pie+0.004,r);
      emis+=uCivColor*ve*hab*enc*(uCiv<1.5?0.35:1.25);
    }else{
      float me=min(vW.x,1.0-vW.x)*uCel*0.58;float bo=(1.0-ra)*uCel*0.5;
      float far=1.0-smoothstep(0.0035,0.0035+max(px*1.2,0.0025),length(vec2(me,abs(ra-0.84)*uCel*0.5)));
      emis+=uCivColor*far*plana*hab*enc*(uCiv<1.5?0.4:1.6);
      if(uCiv>1.5&&plana>0.5){
        // calle hacia cada lado: decide el punto medio de la arista, igual visto desde las dos celdas
        float calle=1.0-smoothstep(0.0028,0.0028+max(px,0.0018),abs(vW.x-0.5)*ra*uCel*0.58);
        float viva=hab*step(abs(H-Hn),uCel*0.55);
        emis+=uCivColor*calle*viva*enc*0.55*step(0.35,fract(ra*uCel*70.0));
        float pl=1.0-smoothstep(0.10,0.13,abs(ra-0.34));emis+=uCivColor*pl*hab*enc*0.4*step(2.5,uCiv)*step(0.45,s2);
      }
    }
    float corona=step(1.0-0.16*max(uCiv-2.0,0.0)*viv,s2)*step(2.5,uCiv);
    emis+=uCivColor*corona*canto*enc*1.7;
  }
  gl_FragColor=vec4(lit+emis,1.0);
  #include <colorspace_fragment>
}` }));
    yield 'columnas'; const gCol = instancias(baja ? plantilla([[0, 1, 0], [1, 2, 1]], 2) : alta ? plantilla([[0, 1, 0], [1, 2, 1], [2, 3, 2], [3, 4, 3]], 4) : plantilla([[0, 1, 0], [1, 2, 1], ...(panal ? [[3, 4, 3]] : [])], panal ? 4 : 2), iCol);
    const columnas = new THREE.Mesh(gCol, mCol);
    columnas.name = 'columnas'; columnas.frustumCulled = false;

    /* ================= líquido: celdas inundadas (saben dónde está la orilla) y esfera bajo las juntas ================= */
    const mLiq = track(new THREE.ShaderMaterial({ uniforms: U, defines: { ...defines, LIQUIDO: 1 }, vertexShader: VERT, fragmentShader: /* glsl */`
${COMUN}
void main(){
  float o=smoothstep(uMar+0.004,uMar+0.02,vQ.y)*vQ.w;
  gl_FragColor=vec4(liquido(vObj,normalize(vLo),normalize(vCo-vObj),o),1.0);
  #include <colorspace_fragment>
}` }));
    const root = new THREE.Group();
    root.name = 'colmena-basaltica';
    root.add(columnas);
    if (iLiq.length) { const charcas = new THREE.Mesh(instancias(plantilla([], 1), iLiq), mLiq); charcas.name = 'charcas'; charcas.frustumCulled = false; root.add(charcas); }
    yield 'fondo'; const fondo = new THREE.Mesh(track(yield* ctx.icoesfera(uMar - 0.0025, alta ? 24 : baja ? 8 : 14)), track(new THREE.ShaderMaterial({ uniforms: U, defines,
      vertexShader: /* glsl */`
uniform vec3 uLightDir;varying vec3 vObj;varying vec3 vRel;varying vec3 vLo;varying vec3 vCo;varying vec4 vQ;varying vec4 vW;varying vec4 vC;
void main(){vObj=position;vRel=position;vQ=vec4(0.0);vW=vec4(0.0);vC=vec4(0.0);
  vec3 a=modelMatrix[0].xyz,b=modelMatrix[1].xyz,d=modelMatrix[2].xyz;vec3 q=cameraPosition-modelMatrix[3].xyz;
  vLo=vec3(dot(a,uLightDir),dot(b,uLightDir),dot(d,uLightDir));vCo=vec3(dot(a,q),dot(b,q),dot(d,q))/dot(a,a);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
      fragmentShader: /* glsl */`
${COMUN}
void main(){
  gl_FragColor=vec4(liquido(vObj,normalize(vLo),normalize(vCo-vObj),0.75),1.0);
  #include <colorspace_fragment>
}` })));
    fondo.name = 'liquido';
    root.add(fondo);

    /* ================= motas: brasas, abejas de luz, polvo de oro, luciérnagas… ================= */
    if (v.liq !== 3) {
      const rM = azar(v.semilla + 71), nM = alta ? 420 : baja ? 70 : 200, a = new Float32Array(nM * 3), b = new Float32Array(nM * 4);
      for (let i = 0; i < nM; i++) { const q = G[(iLiq.length && rM() < 0.75) ? iLiq[Math.floor(rM() * iLiq.length)] : Math.floor(rM() * N)].c, j = cel * 0.9; a.set([q[0] + (rM() - 0.5) * j, q[1] + (rM() - 0.5) * j, q[2] + (rM() - 0.5) * j], i * 3); b.set([rM(), rM(), rM(), rM()], i * 4); }
      const g = track(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('aB', new THREE.BufferAttribute(b, 4));
      const motas = new THREE.Points(g, track(new THREE.ShaderMaterial({
        uniforms: U, defines, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: /* glsl */`
uniform float uTime;uniform float uMar;attribute vec4 aB;varying float vK;
void main(){
  vec3 u=normalize(position);float f=fract(uTime*(0.02+0.025*aB.y)+aB.x);
  #if LIQ==1
  // abejas: vuelan en círculos bajitos
  vec3 e=normalize(cross(u,vec3(0.3,0.9,0.2)));vec3 e2=cross(u,e);float t=uTime*(0.25+0.3*aB.y)+aB.x*40.0;
  vec3 p=normalize(u+(e*cos(t)+e2*sin(t*1.3))*0.07*(0.4+aB.z))*(uMar+0.09+0.05*aB.w+0.012*sin(t*2.1));vK=0.85;
  #else
  vec3 p=normalize(u+0.03*vec3(sin(uTime*0.3+aB.x*50.0),sin(uTime*0.23+aB.y*50.0),cos(uTime*0.27+aB.z*50.0)))*(uMar+0.01+f*(0.10+0.12*aB.w));vK=sin(f*3.14159);
  #endif
  vec4 m=modelViewMatrix*vec4(p,1.0);gl_PointSize=clamp((0.5+aB.w)*length(modelMatrix[0].xyz)*11.0/-m.z,1.0,6.0);gl_Position=projectionMatrix*m;
}`,
        fragmentShader: /* glsl */`
uniform vec3 uGlow;uniform vec3 uL1;varying float vK;
void main(){float d=length(gl_PointCoord-0.5)*2.0;gl_FragColor=vec4(mix(uGlow,uL1,0.4)*exp(-d*d*4.0)*vK*(LIQ==2?0.55:0.9),1.0);
  #include <colorspace_fragment>
}` })));
      motas.name = 'motas'; motas.renderOrder = 4; motas.frustumCulled = false; root.add(motas);
    }
    return { root, mesh: fondo };
  },
};
