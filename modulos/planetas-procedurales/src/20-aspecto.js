/* ================================================================== */
/*  Aspecto: cada tipo tiene varias variantes bien distintas            */
/* ================================================================== */

// Tono, saturación y luz en sRGB, que es como se eligen los colores a ojo (three.js usaría el espacio lineal)
const col = (h, s, l) => new THREE.Color().setHSL(((h % 1) + 1) % 1, Math.min(1, Math.max(0, s)), Math.min(1, Math.max(0, l)), THREE.SRGBColorSpace).getHex();
const hsl = (hex) => new THREE.Color(hex).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
/** Mueve un color: matiz, saturación (×) y luz (×). */
const tinte = (hex, dh = 0, ks = 1, kl = 1) => { const c = hsl(hex); return col(c.h + dh, c.s * ks, c.l * kl); };
const mezcla = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
const varia = (r, pal, dh = 0.012, ks = 0.15, kl = 0.08) => pal.map((c) => tinte(c, r.range(-dh, dh), 1 + r.range(-ks, ks), 1 + r.range(-kl, kl)));
const AURORAS = [
  { nombre: 'verdes', a: 0x3dffa0, b: 0x9a5bff }, { nombre: 'violetas', a: 0xa45bff, b: 0xff5bc8 }, { nombre: 'rosadas', a: 0xff5b9c, b: 0x7a5bff },
  { nombre: 'turquesas', a: 0x35f0e0, b: 0x4b7bff }, { nombre: 'doradas', a: 0xffc45b, b: 0xff5b5b },
];

function randomDir(rng, latMin = -1, latMax = 1) {
  const y = rng.range(latMin, latMax), lon = rng.range(0, Math.PI * 2), c = Math.sqrt(Math.max(0, 1 - y * y));
  return [c * Math.cos(lon), y, c * Math.sin(lon)];
}
/** n direcciones repartidas sin amontonarse. */
function reparte(r, n, sep, latMin = -0.85, latMax = 0.85) {
  const out = [];
  for (let k = 0; k < n * 14 && out.length < n; k++) {
    const d = randomDir(r, latMin, latMax);
    if (out.every((o) => (o[0] - d[0]) ** 2 + (o[1] - d[1]) ** 2 + (o[2] - d[2]) ** 2 > sep * sep)) out.push(d);
  }
  return out;
}

function base(tipo, r) {
  const f = r.range(1.2, 2.4), w = r.range(0.15, 0.6);
  return {
    type: SHADER_ID[tipo] ?? 0, variante: '', varianteNombre: '',
    seedOffset: [r.range(-100, 100), r.range(-100, 100), r.range(-100, 100)], freq: f, warp: w, octaves: 6, sea: -1,
    relieve: { base: [f, w, 9, 0.15] },
    suelo: {
      cuerpo: 'roca', pal: [0x3b3a3c, 0x67635f, 0x8d8780, 0xb9b2a8, 0x76685a, 0x585e68], tono: [r.range(0.8, 1.6), 0.55, 0.45, 0.22], tono2: [0, 40, 0.05, 0.45],
      agua: [0x06183a, 0x1f6f8f, 0x4fb08a], aguaP: [0, 0.4, 0, 0], bio: null, clima: null, hielo: [0, 1, 0.1, 0], hieloCol: 0xeef4ff, jovR: 0,
    },
    bump: r.range(0.045, 0.075), oceano: 0, brilloAgua: 1, expo: 1.3,
    nubes: null, atm: { color: 0x8fa8ff, fuerza: 0, H: 0.007, ocaso: 0xffa060, mie: 0.1, capas: [] },
    anillos: [], vol: null, rayos: null, auroras: null, penachos: null, trafico: null, metal: null, emisor: null, gasP: null,
    spin: r.range(0.025, 0.07), tilt: r.range(-0.45, 0.45), forma: 0, achatado: 0, colorMedio: 0x777777,
  };
}

/* ---------- Ingredientes ---------- */

const aire = (v, r, color, fuerza, { H = r.range(0.0055, 0.0085), ocaso = 0xff9448, mie = 0.10, mieColor, brillo = 0.35, g = 0.72, extF, opaca, ocasoF, ambiente } = {}) => {
  v.atm = { color, fuerza, H, ocaso, mie, mieColor: mieColor ?? mezcla(color, 0xffffff, 0.5), g, extF, opaca, ocasoF, ambiente, capas: v.atm.capas };
  // brillo nocturno: una línea finísima de luz propia en el borde de la noche
  if (r.chance(brillo)) { const c = r.pick([0x5dff9a, 0xff6a4a, 0xc070ff, 0x6ad8ff]); v.atm.capas.push({ h: H * r.range(3.2, 4.2), w: H * 0.55, i: r.range(0.10, 0.24), color: c, noche: true }); v.airglow = 1; }
};
/** Capas de bruma despegadas del suelo, como en Plutón o Titán. */
const brumas = (v, r, color, n, alto = 0.02) => {
  for (let i = 0; i < n && v.atm.capas.length < 4; i++) v.atm.capas.push({ h: alto * (0.6 + i * r.range(0.75, 1.1)), w: alto * r.range(0.10, 0.22), i: r.range(0.16, 0.36) / (1 + i * 0.5), color });
  v.brumaAlta = true;
};
const ciclones = (r, n, { rad = [0.10, 0.24], lat = [0.14, 0.55] } = {}) => reparte(r, n, 0.55, -1, 1).slice(0, n).map((d0) => {
  const s = r.chance(0.5) ? 1 : -1, y = r.range(lat[0], lat[1]) * s, l = Math.hypot(d0[0], d0[2]) || 1, c = Math.sqrt(1 - y * y);
  return [d0[0] / l * c, y, d0[2] / l * c, r.range(rad[0], rad[1]) * s];
});
const nubes = (v, r, { cob = 0.4, esc = r.range(1.6, 2.8), turb = r.range(0.7, 1.4), borde = r.range(0.20, 0.38), lat = 1, cel = 0, cir = r.range(0.2, 0.7), velo = 0, cic = 0, cicOpt, color = 0xffffff, color2, opac = 0.95, relieve = 1.5, alt = 0.0085, polvo = null, deriva, viento, sombra } = {}) => {
  v.nubes = { cob, esc, turb, borde, lat, cel, cir, velo, cic: cic ? ciclones(r, cic, cicOpt) : [], color, color2: color2 ?? tinte(color, 0, 1, 0.80), opac, relieve, alt, polvo, deriva, viento, sombra };
};
const polvo = (v, r, color, { global = false } = {}) => {
  if (!v.nubes) nubes(v, r, { cob: -0.6, cir: 0, color: 0xffffff });
  v.nubes.polvo = { dir: randomDir(r, -0.55, 0.55), r: r.range(0.55, 1.1), int: r.range(0.75, 1), global: global ? r.range(0.7, 1) : r.chance(0.3) ? 0.35 : 0, color };
};
const aurora = (v, r, int = 1, elige) => {
  const k = elige ?? r.pick(AURORAS), eje = randomDir(r, 0.93, 1);
  const gig = v.type === 6;
  const una = (s) => ({ eje: eje.map((x) => x * s), colat: r.range(0.26, 0.42) * (gig ? 0.75 : 1), onda: r.range(0.05, 0.12), alto: r.range(0.045, 0.09) * (gig ? 0.7 : 1), sem: r.range(0, 60), color: k.a, color2: k.b, int: int * r.range(0.7, 1.1), telones: r.int(2, 4) });
  v.auroras = [una(1), una(-1)]; v.auroraNombre = k.nombre;
};
const rayos = (v, r, { color, int = 1, n = r.int(4, 8), ritmo = r.range(0.5, 1.2), lat = 0.6, escala = 1 } = {}) => {
  v.rayos = { color: color ?? r.pick([0xbfd0ff, 0xcabdff, 0xdfe6ff, 0xb0c0ff]), int, ritmo, escala, celdas: reparte(r, n, 0.35, -lat, lat).map((d) => [...d, r.range(0.05, 0.16)]) };
};
/** Volcanes: [dirección, radio]. */
const volcanes = (v, r, n, rad, a, lat = 0.8) => { v.relieve.vol = { a, v: reparte(r, n, 0.35, -lat, lat).map((d) => [...d, r.range(rad[0], rad[1])]) }; };
const jovenes = (v, r, n, rad, rayo) => { v.relieve.jov = reparte(r, n, 0.5).map((d) => [...d, r.range(rad[0], rad[1])]); v.suelo.jovR = rayo; };
const granCanon = (v, r, largo = r.range(0.5, 1.0), ancho = r.range(0.035, 0.07)) => {
  const c = randomDir(r, -0.4, 0.4), h = Math.hypot(c[0], c[2]);
  // eje casi vertical, perpendicular al centro: el cañón corre de este a oeste
  const inc = r.range(-0.5, 0.5), n0 = [-c[0] * c[1] / h, h, -c[2] * c[1] / h], t = [-c[2] / h, 0, c[0] / h];
  const e = n0.map((x, i) => x * Math.cos(inc) + t[i] * Math.sin(inc));
  v.relieve.canG = { c: [...c, largo], e: [...e, ancho] };
};
const biomas = (r, veg, { arena = 0xc9a46a, sec = 0xb59a5c, roja = false, l = 1 } = {}) => {
  // 3×3: [frío, templado, cálido] × [seco, medio, húmedo]
  const V = hsl(veg), a = hsl(arena);
  return [
    col(0.09, 0.14, 0.40), col(V.h - 0.09, 0.22, 0.33 * l), col(V.h + 0.05, 0.32, 0.17 * l),
    col(a.h + 0.02, a.s * 0.7, a.l * 0.92), col(V.h - 0.05, V.s * 0.75, V.l * 1.25), col(V.h, V.s * 0.95, V.l * 0.78),
    roja ? col(0.045, 0.55, 0.42) : arena, col(V.h - 0.11, V.s * 0.75, V.l * 1.45), col(V.h + 0.02, V.s * 1.1, V.l * 0.62),
  ];
};
const VEGS = { verde: [0x4a6b2a, 0x3f6a34, 0x55702c], fantasia: [0x7a3f8f, 0x2f7f86, 0xa3493a, 0x8f7a2a, 0x9c3f6a, 0x3b5fa0] };
const MARES = { azul: [[0x04142e, 0x1c6a86], [0x061a3c, 0x2a7ea0], [0x03202e, 0x1f8f8a]], fantasia: [[0x1c0a3a, 0x6a3fa8], [0x062a22, 0x2f9f7a], [0x2a0a1c, 0xa83f6a], [0x0a0f2e, 0x4a5fd0], [0x2a1a04, 0xb0823a]] };
/** Mundo con mares, biomas por clima y vegetación. */
const vivo = (v, r, { mar, oceano, veg, clima, cont, plancton = r.range(0, 0.26), plataforma = r.range(0.2, 0.7), turbio = 0, rios = 1, fantasia = false, arena, roja, l } = {}) => {
  const s = v.suelo, m = mar ?? r.pick(fantasia ? MARES.fantasia : MARES.azul), g = veg ?? r.pick(fantasia ? VEGS.fantasia : VEGS.verde);
  s.cuerpo = 'clima'; v.oceano = oceano;
  s.agua = [tinte(m[0], r.range(-0.02, 0.02)), tinte(m[1], r.range(-0.03, 0.03), 1, r.range(0.85, 1.15)), fantasia ? tinte(m[1], 0.12, 1.1, 1.3) : r.pick([0x3f9f7a, 0x4fb0a0, 0x7fae5a])];
  s.aguaP = [plancton, plataforma, turbio, rios];
  s.bio = biomas(r, tinte(g, r.range(-0.025, 0.025), r.range(0.85, 1.15), r.range(0.85, 1.12)), { arena: arena ?? r.pick([0xc9a46a, 0xd8b98a, 0xb98a55, 0xcf9a5f]), roja: roja ?? r.chance(0.3), l });
  s.clima = clima; s.pal = [0x4b443c, 0x6b6156, 0x7c746a, 0xa39c92, 0x6a5a48, 0x4f5358]; s.tono2 = [0, 40, 0, 0.9];
  v.relieve.cont = cont === null ? undefined : (cont ?? [0, r.range(0.75, 1.15), (oceano - 0.5) * 0.55, r.range(0.25, 0.5)]);
  v.expo = 1.4; v.exotico = fantasia; v.biomas = true;
};

const PALETAS = {
  luna: [[0x3c3b3b, 0x66635f, 0x8b8782, 0xb8b3ab, 0x7d7063, 0x5a5f69], [0x35322f, 0x5f564c, 0x877a6b, 0xb7a994, 0x8b6f55, 0x4d4a4f], [0x3a3f49, 0x5f6673, 0x868e9b, 0xb5bcc7, 0x716a7c, 0x4b5b66], [0x40352f, 0x74594a, 0xa08069, 0xcab09a, 0x8e4f36, 0x5e5550]],
  marte: [[0x4e281a, 0x964f2c, 0xc07a48, 0xe3b486, 0x43342f, 0xd9a06a], [0x5a2a1c, 0xa8492a, 0xcf7440, 0xe8a878, 0x3a2f30, 0xe0b07c], [0x4a3220, 0x8a6238, 0xb78d56, 0xdcc090, 0x5a3a2c, 0xc9a26a]],
  estratos: [[0x6a2e1e, 0xb0603a, 0xd99a62, 0xf0d0a4, 0x8a3a2c, 0xe6c79a], [0x54343a, 0x9a5a52, 0xc98f78, 0xecc9ae, 0x6e4a5e, 0xd9b59c], [0x4a3a2a, 0x8f7048, 0xc4a068, 0xe9d3a2, 0x74543a, 0xb8a888], [0x3c2a4a, 0x7a5a8a, 0xb08ab4, 0xe0c4dc, 0x58406e, 0xc9a0b8]],
  arena: [[0x8a5a2a, 0xc08a48, 0xdcae6c, 0xf0d09a, 0x9a6a3a, 0xe8c080], [0x7a3a22, 0xb8683a, 0xd8905a, 0xecb888, 0x8a4a2e, 0xdca878], [0x7f7460, 0xb0a286, 0xd0c4a6, 0xece2ca, 0x958a70, 0xc4b694], [0x5a4a6a, 0x8f7aa0, 0xb8a0c4, 0xdccbe2, 0x6a527e, 0xa88ab8]],
  basalto: [[0x141214, 0x262226, 0x3c363a, 0x5a5254, 0x1c1a20, 0x4a3430], [0x15100e, 0x2a201c, 0x42342e, 0x62524a, 0x201a1c, 0x5a2c20], [0x10131a, 0x202632, 0x363e4c, 0x565f6e, 0x181a26, 0x3a3048]],
};

const VARIANTES = {
  rocoso: {
    lunar: [4, 'lunar, con mares de basalto', (v, r) => {
      v.suelo.pal = varia(r, r.pick(PALETAS.luna)); v.relieve.base = [r.range(1, 1.8), 0.3, 9, 0.1];
      v.relieve.crat = [r.range(3.6, 5.5), r.range(0.20, 0.30), 6, r.range(0.6, 0.85)]; v.relieve.mares = [r.range(0.05, 0.28), r.range(0.9, 1.6), r.range(-0.32, -0.18), 0];
      jovenes(v, r, r.int(2, 4), [0.035, 0.075], r.range(0.5, 0.85)); v.bump = r.range(0.05, 0.07); v.suelo.tono = [1.1, 0.35, 0.35, 0.2];
    }],
    mercurio: [3, 'acribillado de cráteres', (v, r) => {
      v.suelo.pal = varia(r, r.pick([PALETAS.luna[1], PALETAS.luna[3], PALETAS.luna[2]])); v.relieve.base = [r.range(1.4, 2.4), 0.2, 9, 0];
      v.relieve.crat = [r.range(3.2, 4.4), r.range(0.26, 0.36), 6, 0.92]; v.relieve.lin = [r.int(4, 8), 0.012, 0.10, 0.10];
      jovenes(v, r, r.int(4, 6), [0.025, 0.07], r.range(0.7, 1)); v.bump = r.range(0.05, 0.065); v.suelo.aguaP = [0, 0.4, 0, 0]; v.suelo.tono = [1.6, 0.5, 0.35, 0.22];
    }],
    placas: [2, 'partido en placas', (v, r) => {
      v.suelo.pal = varia(r, r.pick([PALETAS.luna[2], PALETAS.luna[3], PALETAS.basalto[1]])); v.relieve.plac = [r.range(2.2, 3.6), r.range(0.3, 0.5), r.range(0.8, 1.2), r.range(0.3, 0.5)];
      v.relieve.mont = [r.range(0.35, 0.6), r.range(2, 3), 2.2, 0.35]; v.relieve.eros = [0.05, 22, 5, 1.1]; v.relieve.crat = [6, 0.10, 4, 0.35]; v.bump = r.range(0.05, 0.075); v.suelo.tono2 = [0, 40, 0.06, 0.7];
    }],
    bicolor: [2, 'de dos caras', (v, r) => {
      const osc = r.pick([0x24160f, 0x1c1a20, 0x3a1a14]), cla = r.pick([0xd6cdbf, 0xcdd2da, 0xe0cbb0]);
      v.suelo.pal = varia(r, [mezcla(osc, cla, 0.35), mezcla(osc, cla, 0.65), cla, tinte(cla, 0, 1, 1.08), osc, tinte(osc, 0.02, 1, 1.5)]);
      v.suelo.tono = [r.range(0.42, 0.62), 1, 0.55, 0.16]; v.relieve.base = [r.range(1, 1.7), 0.3, 9, 0.1]; v.relieve.crat = [r.range(3.4, 5), 0.24, 6, 0.7]; v.bump = 0.055;
    }],
    montanoso: [3, 'de cordilleras', (v, r) => {
      v.suelo.pal = varia(r, r.pick([PALETAS.luna[0], PALETAS.luna[2], PALETAS.luna[1]])); v.relieve.base = [r.range(1.1, 1.9), r.range(0.4, 0.8), 9, 0.5];
      v.relieve.mont = [r.range(0.7, 1.05), r.range(1.3, 2.2), r.range(1.6, 2.6), r.range(0.65, 1)]; v.relieve.eros = [r.range(0.05, 0.08), r.range(16, 24), 5, 1.2];
      v.suelo.hielo = r.chance(0.6) ? [r.range(0.12, 0.3), 1, r.range(0.4, 0.8), 0] : [0, 1, 0, 0]; v.bump = r.range(0.06, 0.085); v.suelo.tono2 = [0, 40, -0.12, 0.9];
    }],
    erosionado: [2, 'de valles secos', (v, r) => {
      v.suelo.pal = varia(r, r.pick([PALETAS.luna[1], PALETAS.luna[3], PALETAS.estratos[2]])); v.relieve.can = [r.range(0.28, 0.45), r.range(0.9, 1.5), r.range(0.08, 0.14), 0];
      v.relieve.terr = [r.range(7, 11), 0.22, 0.6, 0.4]; v.relieve.eros = [r.range(0.06, 0.09), r.range(15, 22), 5, 0.9]; v.relieve.crat = [6, 0.10, 3, 0.3]; v.suelo.tono2 = [0.25, r.range(28, 48), -0.08, 0.8]; v.bump = 0.06;
    }],
  },
  desertico: {
    marciano: [4, 'de óxido, con volcanes y un gran cañón', (v, r) => {
      v.suelo.pal = varia(r, r.pick(PALETAS.marte)); v.suelo.tono = [r.range(0.7, 1.1), 0.85, 0.7, 0.16]; volcanes(v, r, r.int(2, 4), [0.16, 0.34], r.range(0.7, 1)); granCanon(v, r); v.relieve.can = [r.range(0.22, 0.34), r.range(0.8, 1.3), 0.05, 0];
      v.relieve.crat = [r.range(4.5, 6.5), 0.14, 5, r.range(0.35, 0.6)]; v.relieve.base = [r.range(1, 1.7), 0.4, 9, 0.2]; v.suelo.hielo = [r.range(0.06, 0.16), 1, 0.05, r.range(0.5, 1)]; v.bump = 0.05;
      aire(v, r, 0xd9a877, r.range(0.22, 0.42), { ocaso: 0x86b4ff, mie: 0.12, H: 0.0075 }); if (r.chance(0.55)) nubes(v, r, { cob: r.range(-0.05, 0.12), cir: r.range(0.3, 0.7), color: 0xf4e6d8, opac: 0.7 });
      if (r.chance(0.5)) polvo(v, r, 0xcf9562);
    }],
    dunas: [3, 'de dunas infinitas', (v, r) => {
      v.suelo.pal = varia(r, r.pick(PALETAS.arena)); v.relieve.dun = [r.range(0.10, 0.17), r.range(24, 40), r.range(0.75, 1), 0]; v.relieve.viento = randomDir(r, -0.4, 0.4); v.relieve.base = [r.range(0.9, 1.6), 0.5, 8, 0.4];
      v.relieve.mont = [r.range(0.2, 0.45), 2, 2.4, r.range(0.15, 0.35)]; v.suelo.tono = [0.9, 0.7, 0.6, 0.10]; v.suelo.tono2 = [0, 40, 0.10, 1.1]; v.bump = r.range(0.045, 0.06); v.expo = 1.2;
      aire(v, r, 0xe8c08a, r.range(0.35, 0.65), { ocaso: r.chance(0.5) ? 0xff7a3a : 0x9ac0ff, mie: 0.16 }); if (r.chance(0.65)) polvo(v, r, v.suelo.pal[2]);
    }],
    mesas: [3, 'de mesetas y estratos', (v, r) => {
      v.suelo.pal = varia(r, r.pick(PALETAS.estratos)); v.relieve.terr = [r.range(6, 11), r.range(0.08, 0.16), 0.92, r.range(0.25, 0.45)]; v.relieve.can = [r.range(0.25, 0.4), r.range(1, 1.7), r.range(0.06, 0.11), 0]; granCanon(v, r);
      v.relieve.eros = [0.035, 26, 4, 0.9]; v.suelo.tono2 = [r.range(0.35, 0.6), r.range(34, 60), 0.02, 0.7]; v.suelo.tono = [0.8, 0.5, 0.4, 0.12]; v.bump = r.range(0.055, 0.075);
      aire(v, r, 0xd8a888, r.range(0.25, 0.5), { ocaso: 0xff8a50 }); if (r.chance(0.4)) nubes(v, r, { cob: r.range(0, 0.18), color: 0xfff2e6 });
    }],
    palido: [2, 'pálido, casi blanco', (v, r) => {
      v.suelo.pal = varia(r, [0x8a7f70, 0xc4b8a2, 0xe0d8c6, 0xf4efe2, 0x4c4038, 0xd8c4a0]); v.suelo.tono = [0.9, 0.9, 0.5, 0.10]; v.relieve.mont = [0.5, r.range(1.6, 2.6), 2.4, 0.4]; v.relieve.eros = [0.05, 22, 5, 1]; v.relieve.dun = [0.06, 36, 0.6, 0];
      v.relieve.viento = randomDir(r, -0.4, 0.4); v.expo = 1.0; v.bump = 0.055; aire(v, r, 0xcfd8ff, r.range(0.25, 0.5)); if (r.chance(0.5)) nubes(v, r, { cob: 0.1, cir: 0.6 });
    }],
    negro: [2, 'de arena volcánica negra', (v, r) => {
      v.suelo.pal = varia(r, [0x171416, 0x2c2628, 0x4a3d3a, 0x7a5f50, 0xa8502a, 0x241c22]); v.suelo.tono = [0.8, 0.8, 0.8, 0.2]; v.relieve.dun = [0.12, r.range(26, 38), 0.7, 0]; v.relieve.viento = randomDir(r, -0.4, 0.4); volcanes(v, r, r.int(3, 6), [0.1, 0.24], 0.8);
      v.relieve.can = [0.25, 1.3, 0.05, 0]; v.expo = 1.75; v.bump = 0.06; aire(v, r, 0xb0a0c0, r.range(0.2, 0.4)); if (r.chance(0.4)) polvo(v, r, 0x5a4a48);
    }],
    oasis: [3, 'con oasis y mares pequeños', (v, r) => {
      vivo(v, r, { oceano: r.range(0.06, 0.16), clima: [r.range(0.78, 0.95), r.range(0.4, 0.65), 0.4, r.range(-0.32, -0.18)], plataforma: 0.8, cont: null, rios: 0.8 }); v.relieve.base = [r.range(1.3, 2), 0.5, 9, 0.4];
      v.relieve.mont = [0.55, 1.8, 2.2, 0.5]; v.relieve.eros = [0.06, 20, 5, 1]; v.relieve.dun = [0.07, 34, 0.6, 0]; v.relieve.viento = randomDir(r, -0.4, 0.4); v.bump = 0.055;
      aire(v, r, 0x9ab8f0, r.range(0.5, 0.8)); nubes(v, r, { cob: r.range(0.02, 0.2), cir: 0.5 });
    }],
  },
  oceanico: {
    global: [3, 'sin continentes', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.975, 0.993), clima: X.clima(r.range(0.55, 0.8), 0.7, 0.4, 0.1), plancton: r.range(0.3, 0.8), fantasia: X.fan, plataforma: 0.5 }); v.relieve.cont = undefined; volcanes(v, r, 8, [0.04, 0.1], 1.6); v.bump = 0.05;
      aire(v, r, 0x5f95ff, r.range(0.9, 1.15)); nubes(v, r, { cob: r.range(0.30, 0.48), cic: r.int(1, 3), cel: r.range(0.3, 0.8) });
    }],
    plancton: [3, 'teñido de plancton', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.9, 0.96), clima: X.clima(r.range(0.5, 0.75), 0.7, 0.4, 0.1), plancton: 1, plataforma: 0.9, mar: r.pick([[0x03222e, 0x1f9f9a], [0x052a3c, 0x36b0a8], [0x1a0c3a, 0x8a4fc0]]), fantasia: X.fan }); v.bump = 0.05;
      aire(v, r, 0x6aa8ff, r.range(0.8, 1.1)); nubes(v, r, { cob: r.range(0.16, 0.34), cic: r.int(0, 2), cir: 0.4 });
    }],
    tormentoso: [2, 'de huracanes permanentes', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.93, 0.98), clima: X.clima(0.75, 0.6, 0.4, 0.2), fantasia: X.fan }); aire(v, r, 0x6a8ff0, 1.1);
      nubes(v, r, { cob: r.range(0.40, 0.55), cic: 6, cicOpt: { rad: [0.14, 0.34], lat: [0.08, 0.6] }, color2: 0xa8b2c8, cir: 0.8 }); rayos(v, r, { n: 8, ritmo: 0.7 });
    }],
    banquisa: [2, 'medio helado', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.88, 0.95), clima: X.clima(r.range(0.28, 0.4), r.range(0.55, 0.8), 0.4, 0.1), fantasia: X.fan }); aire(v, r, 0x86b0ff, 0.9); nubes(v, r, { cob: r.range(0.25, 0.42), cic: r.int(0, 2), color: 0xf6f9ff });
    }],
  },
  archipielago: {
    volcanico: [3, 'de islas volcánicas', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.86, 0.93), clima: X.clima(r.range(0.65, 0.85), 0.55, 0.45, 0.2), plataforma: 0.75, plancton: r.range(0.2, 0.6), fantasia: X.fan, cont: null }); v.relieve.base = [r.range(2.2, 3.2), 0.4, 9, 0.2]; volcanes(v, r, 8, [0.07, 0.2], 1.3); v.relieve.mont = [0.5, 1.8, 2, 0.5];
      v.relieve.eros = [0.04, 26, 4, 1]; aire(v, r, 0x62a4ff, 1); nubes(v, r, { cob: r.range(0.18, 0.36), cic: r.int(0, 2) }); v.bump = 0.05;
    }],
    atolones: [3, 'de atolones y lagunas', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.9, 0.95), clima: X.clima(r.range(0.75, 0.9), 0.4, 0.3, 0.1), plataforma: 1, plancton: 0.3, mar: [0x052a4a, 0x3fd0c0], fantasia: X.fan, cont: null }); v.suelo.agua[1] = X.fan ? 0xb070e0 : tinte(0x46cfc4, r.range(-0.03, 0.03));
      v.relieve.base = [r.range(3, 4.4), 0.45, 8, 0]; v.relieve.terr = [r.range(5, 7), 0.2, 0.7, 0.3]; v.bump = 0.035; aire(v, r, 0x74b4ff, 0.9); nubes(v, r, { cob: r.range(0.12, 0.28), cir: 0.3 });
    }],
    laberinto: [2, 'de canales y estrechos', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.55, 0.68), clima: X.clima(r.range(0.6, 0.85), 0.6, 0.4, 0.15), plataforma: 0.6, fantasia: X.fan, cont: null }); v.relieve.base = [r.range(2.4, 3.2), 0.5, 9, 0.2]; v.relieve.can = [0.5, r.range(1.1, 1.6), 0.16, 0]; v.bump = 0.05;
      aire(v, r, 0x6aa0ff, 0.95); nubes(v, r, { cob: r.range(0.2, 0.38), cic: r.int(0, 1) });
    }],
  },
  continental: {
    templado: [4, 'con selvas, desiertos y hielos', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.55, 0.72), clima: X.clima(r.range(0.66, 0.78), r.range(0.72, 0.95), 0.6, r.range(-0.05, 0.1)), fantasia: X.fan }); v.relieve.mont = [r.range(0.5, 0.75), r.range(1.5, 2.2), 2, r.range(0.4, 0.6)]; v.relieve.eros = [0.05, 22, 5, 1];
      aire(v, r, 0x5f92ff, r.range(0.95, 1.15)); nubes(v, r, { cob: r.range(0.26, 0.42), cic: r.int(1, 4), cel: r.range(0, 0.6) });
    }],
    pangea: [2, 'con un supercontinente', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.55, 0.66), clima: X.clima(r.range(0.7, 0.82), 0.7, 0.6, -0.12), fantasia: X.fan, roja: true }); v.relieve.base = [r.range(0.62, 0.8), r.range(0.3, 0.5), 10, 0.3]; v.relieve.mont = [0.8, r.range(2.6, 3.6), 2, 0.55]; v.relieve.eros = [0.05, 22, 5, 1];
      aire(v, r, 0x6a96ff, 1); nubes(v, r, { cob: r.range(0.2, 0.36), cic: r.int(1, 3) });
    }],
    tectonico: [2, 'de cordilleras en los bordes', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.48, 0.62), clima: X.clima(r.range(0.6, 0.75), 0.8, 0.7, 0), fantasia: X.fan }); v.relieve.plac = [r.range(1.8, 2.6), 0.25, r.range(0.8, 1.2), 0.15]; v.relieve.mont = [0.7, r.range(2, 3), 2, 0.3]; v.relieve.eros = [0.05, 20, 5, 1.1];
      aire(v, r, 0x5f8cff, 1); nubes(v, r, { cob: r.range(0.24, 0.4), cic: r.int(0, 3) }); v.bump = 0.065;
    }],
    sabana: [2, 'de sabanas doradas', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.45, 0.6), clima: X.clima(r.range(0.75, 0.88), 0.6, 0.5, -0.1), veg: r.pick([0x8a7a2a, 0x9a6a2a, 0xa08038]), arena: 0xd8a860, fantasia: X.fan, roja: true }); v.relieve.mont = [0.5, 1.8, 2, 0.45]; v.relieve.eros = [0.045, 22, 4, 1];
      aire(v, r, 0x7aa0ff, 0.9, { ocaso: 0xff7a3a }); nubes(v, r, { cob: r.range(0.14, 0.3), cic: r.int(0, 2) });
    }],
  },
  vergel: {
    selva: [3, 'de selva casi total', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.35, 0.52), clima: X.clima(r.range(0.72, 0.86), 0.5, 0.4, r.range(0.22, 0.36)), fantasia: X.fan }); v.relieve.mont = [0.5, 1.9, 2, 0.4]; v.relieve.eros = [0.05, 20, 5, 1]; aire(v, r, 0x6aa8f0, 1.05); nubes(v, r, { cob: r.range(0.34, 0.5), cel: 0.5, cic: r.int(0, 2) });
    }],
    lagos: [3, 'de mil lagos', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.3, 0.42), clima: X.clima(r.range(0.58, 0.72), 0.6, 0.5, r.range(0.1, 0.25)), plataforma: 0.8, fantasia: X.fan, cont: null }); v.relieve.base = [r.range(2.6, 3.8), r.range(0.22, 0.36), 10, 0.1]; v.relieve.mont = [0.3, 1.4, 2, 0.3]; v.bump = 0.045;
      aire(v, r, 0x74a4ff, 1); nubes(v, r, { cob: r.range(0.24, 0.4), cic: r.int(0, 1) });
    }],
    floral: [2, 'cubierto de flores', (v, r) => {
      vivo(v, r, { oceano: r.range(0.4, 0.58), clima: [r.range(0.6, 0.75), 0.6, 0.45, 0.18], fantasia: true, veg: r.pick([0xb0487a, 0x8a4fb0, 0xc0683a, 0xa84a9a]) }); v.relieve.mont = [0.45, 1.8, 2, 0.4]; v.relieve.eros = [0.045, 22, 4, 1]; aire(v, r, r.pick([0xb08aff, 0x8ab0ff, 0xff9ac8]), 1); nubes(v, r, { cob: r.range(0.2, 0.38), cic: r.int(0, 2) });
    }],
  },
  tundra: {
    lagos: [3, 'de lagos helados', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.28, 0.42), clima: X.clima(r.range(0.30, 0.40), r.range(0.3, 0.5), 0.35, 0.05), fantasia: X.fan, cont: null }); v.relieve.base = [r.range(2.2, 3.2), r.range(0.2, 0.36), 10, 0.1]; v.relieve.mont = [0.35, 1.6, 2, 0.35]; aire(v, r, 0x8ab0ff, 0.8); nubes(v, r, { cob: r.range(0.2, 0.36), color: 0xf4f7ff });
    }],
    glaciar: [3, 'de glaciares en marcha', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.42, 0.58), clima: X.clima(r.range(0.24, 0.32), r.range(0.35, 0.5), 0.5, 0), fantasia: X.fan }); v.relieve.mont = [0.8, 1.7, 2, 0.65]; v.relieve.eros = [0.07, 18, 5, 1.1]; v.bump = 0.07; aire(v, r, 0x90b8ff, 0.8); nubes(v, r, { cob: r.range(0.22, 0.4), color: 0xf4f7ff, cic: r.int(0, 2) });
    }],
    estepa: [2, 'de estepas frías', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.2, 0.35), clima: X.clima(r.range(0.38, 0.48), r.range(0.35, 0.5), 0.4, -0.12), veg: r.pick([0x7a7038, 0x6a7048, 0x8a6a40]), fantasia: X.fan }); v.relieve.mont = [0.5, 1.8, 2, 0.45]; v.relieve.eros = [0.05, 20, 5, 1]; aire(v, r, 0x8aaeff, 0.8); nubes(v, r, { cob: r.range(0.15, 0.32), color: 0xf4f7ff });
    }],
  },
  pantanoso: {
    cienaga: [3, 'de ciénagas', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.42, 0.55), clima: X.clima(r.range(0.62, 0.8), 0.35, 0.3, 0.32), mar: X.fan ? null : r.pick([[0x10180c, 0x3a4a24], [0x161408, 0x4a4420]]), plancton: 0.7, turbio: 1, plataforma: 0.9, rios: 1, fantasia: X.fan, cont: null }); v.relieve.base = [r.range(2.8, 4), 0.38, 9, 0]; v.bump = 0.03; v.brilloAgua = 0.6;
      aire(v, r, 0xa8c89a, 1, { mie: 0.16 }); nubes(v, r, { cob: r.range(0.36, 0.5), color: 0xe8ecdc, cel: 0.7 }); if (r.chance(0.8)) rayos(v, r, {});
    }],
    manglar: [2, 'de manglares y ríos lentos', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.3, 0.42), clima: X.clima(r.range(0.72, 0.86), 0.3, 0.3, 0.34), plancton: 0.6, turbio: 0.8, rios: 1, fantasia: X.fan, cont: null }); v.relieve.base = [r.range(2, 3), 0.34, 9, 0.1]; v.relieve.can = [0.3, r.range(1.4, 2), 0.10, 0]; v.bump = 0.035;
      aire(v, r, 0x9ac8a8, 1, { mie: 0.15 }); nubes(v, r, { cob: r.range(0.3, 0.46), color: 0xeef0e4 }); if (r.chance(0.7)) rayos(v, r, {});
    }],
    niebla: [2, 'bajo niebla perpetua', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.4, 0.55), clima: X.clima(0.6, 0.3, 0.3, 0.35), turbio: 1, fantasia: X.fan, cont: null }); v.relieve.base = [r.range(2.4, 3.4), 0.36, 9, 0]; v.bump = 0.035; aire(v, r, 0xc0d0c0, 1.25, { mie: 0.2, H: 0.010 }); nubes(v, r, { cob: 0.42, velo: r.range(0.35, 0.55), color: 0xdfe6da, relieve: 1 }); if (r.chance(0.6)) rayos(v, r, { int: 0.9 });
    }],
  },
  volcanico: {
    calderas: [3, 'de calderas y volcanes escudo', (v, r, X) => {
      v.suelo.pal = varia(r, r.pick(PALETAS.basalto)); volcanes(v, r, r.int(5, 8), [0.12, 0.32], r.range(0.8, 1.1)); v.suelo.lava = [r.range(0.08, 0.16), r.range(0.45, 0.8), r.range(8, 13), 0]; X.lava(v, r); v.relieve.mont = [0.3, 2.2, 2, 0.4]; v.bump = 0.06; v.expo = 1.35;
      aire(v, r, X.fan ? 0xb06aff : 0xff9a6a, r.range(0.25, 0.5), { ocaso: 0xff5a2a, mie: 0.14 }); if (r.chance(0.6)) nubes(v, r, { cob: r.range(-0.02, 0.16), color: 0x6a5c58, color2: 0x3a322f, cir: 0.3 });
    }],
    coladas: [3, 'surcado de ríos de lava', (v, r, X) => {
      v.suelo.pal = varia(r, r.pick(PALETAS.basalto)); v.suelo.lava = [r.range(0.14, 0.26), 1, r.range(7, 11), 0]; X.lava(v, r); v.relieve.mont = [0.55, 1.7, 2, 0.55]; v.relieve.eros = [0.05, 20, 5, 1]; volcanes(v, r, r.int(2, 4), [0.08, 0.2], 0.9); v.bump = 0.065; v.expo = 1.35;
      aire(v, r, X.fan ? 0x9a6aff : 0xff8a5a, r.range(0.3, 0.6), { ocaso: 0xff5a2a, mie: 0.14 }); if (r.chance(0.4)) nubes(v, r, { cob: r.range(0, 0.18), color: 0x5a4e4a, color2: 0x2e2826 }); if (v.nubes && r.chance(0.5)) rayos(v, r, { color: 0xffc8a0 });
    }],
    grietas: [2, 'abierto por grietas ardientes', (v, r, X) => {
      v.suelo.pal = varia(r, r.pick(PALETAS.basalto)); v.relieve.plac = [r.range(2.4, 4), 0.35, 0.5, 0.9]; v.suelo.lava = [r.range(0.16, 0.24), 0.5, r.range(9, 14), 0]; X.lava(v, r); v.bump = 0.06; v.expo = 1.35; aire(v, r, X.fan ? 0xc06aff : 0xff7a4a, r.range(0.25, 0.5), { ocaso: 0xff5a2a, mie: 0.13 });
    }],
    ceniza: [2, 'cubierto de ceniza', (v, r, X) => {
      v.suelo.pal = varia(r, [0x2c2a2c, 0x4c484a, 0x716c6c, 0x9c9694, 0x3a3436, 0x5c4a44]); volcanes(v, r, r.int(4, 7), [0.1, 0.26], 1); v.suelo.lava = [r.range(0.05, 0.10), 0.35, 10, 0]; X.lava(v, r); v.relieve.eros = [0.05, 22, 4, 1]; v.bump = 0.06; v.expo = 1.5;
      aire(v, r, 0xb8a8a0, 0.7, { ocaso: 0xff6a3a, mie: 0.18 }); nubes(v, r, { cob: r.range(0.18, 0.34), color: 0x8a807c, color2: 0x4a4442, turb: 1.8 }); if (r.chance(0.7)) rayos(v, r, { color: 0xffd0b0 });
    }],
  },
  magma: {
    oceano: [3, 'casi todo fundido', (v, r, X) => { v.suelo.pal = varia(r, r.pick(PALETAS.basalto)); v.suelo.lava = [r.range(0.68, 0.85), 0.6, r.range(5, 9), 0]; X.lava(v, r, 1.25); v.relieve.base = [r.range(1.2, 2), 0.5, 7, 0]; v.bump = 0.03; v.expo = 1.25; aire(v, r, X.fan ? 0xc070ff : 0xff8a4a, r.range(0.7, 1), { ocaso: 0xff4a1a, mie: 0.16, brillo: 0 }); }],
    placas: [2, 'de placas flotantes', (v, r, X) => { v.suelo.pal = varia(r, r.pick(PALETAS.basalto)); v.relieve.plac = [r.range(3.5, 5.5), 0.5, 0.2, 0.7]; v.suelo.lava = [r.range(0.48, 0.62), 0.5, r.range(8, 12), 0]; X.lava(v, r, 1.2); v.bump = 0.045; v.expo = 1.25; aire(v, r, X.fan ? 0xa070ff : 0xff7a3a, r.range(0.5, 0.9), { ocaso: 0xff4a1a, mie: 0.15, brillo: 0 }); }],
    hemisferio: [2, 'con un hemisferio fundido', (v, r, X) => { v.suelo.pal = varia(r, r.pick(PALETAS.basalto)); v.relieve.base = [r.range(0.55, 0.7), 0.35, 9, 0]; v.suelo.lava = [r.range(0.5, 0.6), 0.7, r.range(6, 10), 0]; X.lava(v, r, 1.25); v.relieve.crat = [5, 0.1, 4, 0.3]; v.bump = 0.045; v.expo = 1.25; aire(v, r, X.fan ? 0xb070ff : 0xff8a4a, r.range(0.4, 0.8), { ocaso: 0xff4a1a, mie: 0.15, brillo: 0 }); }],
  },
  invernadero: {
    acido: [3, 'de nubes de ácido', (v, r, X) => { X.velo(v, r, r.pick([0xf0dcae, 0xead0a0, 0xf4e4c4]), 0xc99a5a); }],
    coral: [2, 'de nubes coral', (v, r, X) => { X.velo(v, r, 0xf4c0a4, 0xc06a58); }],
    verdoso: [2, 'de nubes de cloro', (v, r, X) => { X.velo(v, r, 0xdce8a8, 0x8a9a48); }],
    violeta: [1.5, 'de nubes violetas', (v, r, X) => { X.velo(v, r, 0xdcc4f0, 0x7a58a8); }],
  },
  metano: {
    bruma: [3, 'escondido en bruma naranja', (v, r) => {
      v.suelo.pal = varia(r, [0x3a2412, 0x6a4420, 0x96682f, 0xc89a58, 0x2a1a10, 0xb08040]); v.relieve.dun = [0.08, 30, 0.6, 0]; v.relieve.viento = [0, 1, 0]; v.bump = 0.03; v.expo = 1.35;
      aire(v, r, 0xf0a048, r.range(1.5, 1.9), { H: 0.017, ocaso: 0xff7a2a, mie: 0.12, extF: 0.09, opaca: 1.4, brillo: 0.2 }); nubes(v, r, { cob: 0.3, velo: r.range(0.8, 0.95), color: 0xe0983f, color2: 0xb06a26, relieve: 0.5, cir: 0, sombra: 0.3 }); brumas(v, r, 0x9a7aff, 1, 0.085);
    }],
    lagos: [3, 'de lagos de metano', (v, r) => {
      v.suelo.pal = varia(r, [0x4a3018, 0x7a5228, 0xa87a40, 0xd8b070, 0x33241a, 0xc09058]); v.suelo.agua = [0x050303, 0x1a100a, 0x3a2412]; v.oceano = r.range(0.12, 0.28); v.brilloAgua = 1.3; v.relieve.can = [0.2, 1.5, 0.07, 0]; v.relieve.eros = [0.05, 24, 5, 0.9]; v.relieve.mont = [0.35, 2, 2, 0.35]; v.bump = 0.05;
      aire(v, r, 0xf0a850, r.range(0.8, 1.1), { H: 0.014, ocaso: 0xff8030, mie: 0.10 }); nubes(v, r, { cob: r.range(0.08, 0.24), color: 0xf0c080, cir: 0.3 }); brumas(v, r, 0xa08aff, 2, 0.05); if (r.chance(0.3)) rayos(v, r, { int: 0.7, ritmo: 3 });
    }],
    dunas: [2, 'de dunas de hollín', (v, r) => {
      v.suelo.pal = varia(r, [0x2a1a12, 0x54361e, 0x8a5c30, 0xc48e54, 0x1c1210, 0x9a6a3a]); v.relieve.dun = [0.14, r.range(26, 36), 0.85, 0]; v.relieve.viento = [r.range(-0.3, 0.3), 1, 0]; v.suelo.tono = [0.7, 0.85, 0.5, 0.14]; v.bump = 0.05; v.expo = 1.5; aire(v, r, 0xf0984a, r.range(0.8, 1.2), { H: 0.014, ocaso: 0xff7a2a }); nubes(v, r, { cob: 0.05, color: 0xf0b870 }); brumas(v, r, 0x9a7aff, 2, 0.05);
    }],
  },
  helado: {
    europa: [3, 'de hielo agrietado', (v, r) => {
      const g = r.pick([0x9a5a34, 0x8a4a3a, 0x5a6a9a, 0x7a3a5a]); v.suelo.pal = varia(r, [0xb0b8c4, 0xd0d4da, 0xe6e8ea, 0xf6f8fa, mezcla(g, 0xe8e4e0, 0.45), g]); v.suelo.tono = [r.range(0.8, 1.3), 0.7, 0.10, 0.08]; v.suelo.aguaP = [0, 0, r.range(0.75, 1), 0];
      v.relieve.base = [r.range(1, 1.6), 0.3, 7, 0]; v.relieve.lin = [28, r.range(0.007, 0.012), r.range(0.13, 0.2), r.range(0.10, 0.22)]; v.relieve.can = [0.05, 2.6, 0.035, 0]; v.bump = 0.05; v.expo = 0.95; aire(v, r, 0xa8c8ff, r.range(0.02, 0.12), { brillo: 0.1 });
    }],
    encelado: [3, 'con géiseres en el polo sur', (v, r) => {
      v.suelo.pal = varia(r, [0xc0d4e4, 0xdce8f0, 0xf0f5f8, 0xfafcfd, 0xa8d0e0, 0x5aa8c8]); v.suelo.tono = [1.1, 0.5, 0.05, 0.05]; v.suelo.aguaP = [0, 0, 0.8, 0]; v.relieve.lin = [16, r.range(0.012, 0.02), 0.16, 0.12]; v.relieve.crat = [6, 0.12, 5, 0.4]; v.bump = 0.05; v.expo = 0.85;
      v.penachos = Array.from({ length: r.int(6, 10) }, () => ({ dir: randomDir(r, -1, -0.93), alto: r.range(0.28, 0.6), ancho: r.range(0.10, 0.2), tipo: 0, sem: r() })); v.penachoCol = 0xdfeeff; aire(v, r, 0xbfdcff, r.range(0.05, 0.14), { brillo: 0 }); v.geiseres = true;
    }],
    pluton: [3, 'con una llanura clara y brumas azules', (v, r) => {
      v.suelo.pal = varia(r, [0x6a4030, 0xa07a5c, 0xd0b898, 0xf0e4d0, 0x3a1c18, 0xf2e8d8]); v.suelo.tono = [r.range(0.55, 0.8), 1, 0.95, 0.12]; v.relieve.pol = [r.range(16, 26), 0.10, 0.07, r.range(0.4, 0.6)]; v.relieve.mont = [0.5, 2.4, 2.2, 0.35]; v.relieve.crat = [5, 0.13, 5, 0.4]; v.bump = 0.055; v.expo = 1.05;
      aire(v, r, 0x7aa8ff, 0.16, { ocaso: 0xffb080, brillo: 0 }); brumas(v, r, 0x6a9aff, 3, 0.024);
    }],
    triton: [2, 'de casquete rosado', (v, r) => {
      v.suelo.pal = varia(r, [0x8a8a92, 0xb0a8a8, 0xccc0bc, 0xe4d8d2, 0x9aa8b0, 0xd8a8a0]); v.suelo.tono = [1, 0.6, 0.6, 0.12]; v.relieve.can = [0.14, r.range(2.6, 3.4), 0.14, 0]; v.relieve.pol = [r.range(12, 18), 0.08, 0.12, 0.8]; v.suelo.hielo = [r.range(0.5, 0.75), 1.4, 0.1, 0]; v.suelo.hieloCol = 0xf0d4cc; v.bump = 0.05; v.expo = 1;
      v.penachos = Array.from({ length: r.int(2, 4) }, () => ({ dir: randomDir(r, -0.9, -0.5), alto: r.range(0.08, 0.14), ancho: r.range(0.04, 0.07), tipo: 0, sem: r() })); v.penachoCol = 0xb0a8b0; aire(v, r, 0xa8c0ff, 0.12, { brillo: 0 }); brumas(v, r, 0x8ab0ff, 1, 0.02);
    }],
    ganimedes: [2, 'de terreno surcado y cráteres claros', (v, r) => {
      v.suelo.pal = varia(r, [0x5a5048, 0x8a8078, 0xb4aca2, 0xe0dcd4, 0x463c36, 0xc4c8cc]); v.suelo.tono = [r.range(1, 1.5), 1, 0.9, 0.14]; v.relieve.lin = [22, 0.018, 0.10, 0.06]; v.relieve.crat = [r.range(4, 5.5), 0.18, 6, 0.6]; jovenes(v, r, r.int(3, 6), [0.025, 0.05], 1); v.bump = 0.05; aire(v, r, 0xa8c8ff, 0.03, { brillo: 0 });
    }],
    glaciar: [3, 'de glaciares azules', (v, r) => {
      const h = r.pick([0.55, 0.52, 0.60, 0.72]); v.suelo.pal = varia(r, [col(h, 0.6, 0.26), col(h, 0.5, 0.52), col(h, 0.35, 0.78), col(h, 0.25, 0.93), col(h + 0.02, 0.5, 0.42), col(h, 0.7, 0.34)]); v.suelo.tono = [1.1, 0.5, 0.35, 0.08]; v.relieve.mont = [0.5, 1.7, 1.8, 0.6]; v.relieve.can = [0.24, r.range(1.6, 2.4), 0.06, 0]; v.relieve.eros = [0.05, 20, 5, 1];
      v.suelo.aguaP = [0, 0, 0, 0]; v.suelo.tono2 = [0, 40, -0.12, 1.1]; v.bump = 0.06; v.expo = 1; aire(v, r, 0x9ac4ff, r.range(0.25, 0.6)); if (r.chance(0.6)) nubes(v, r, { cob: r.range(0.02, 0.2), color: 0xf4f8ff });
    }],
  },
  ciudad: {
    dorada: [3, 'de luces doradas', (v, r, X) => { X.urbe(v, r, { luzA: 0xffc27a, luzB: 0xffe9c8, casco: [0x4a463f, 0x6e675c, 0x8a5a3a] }); }],
    neon: [2, 'de neón', (v, r, X) => { X.urbe(v, r, { luzA: r.pick([0xff5ac8, 0xff6a5a]), luzB: 0x4fd8ff, casco: [0x26283a, 0x3e4058, 0x5a3a7a] }); }],
    jardin: [2, 'entre reservas naturales', (v, r, X) => { X.urbe(v, r, { luzA: 0xffd8a0, luzB: 0xdff0ff, casco: [0x54565a, 0x7c7f82, 0x9a8a6a], ext: r.range(0.35, 0.5), verde: true }); }],
    industrial: [2, 'industrial, bajo la bruma', (v, r, X) => { X.urbe(v, r, { luzA: 0xff9a4a, luzB: 0xffd090, casco: [0x3a3230, 0x5a4c46, 0x7a3a24], bruma: true }); }],
  },
};

/* ---------- Mundos de un solo material (colores en RGB lineal) ---------- */
const MINERALES = {
  hierro: (v, r) => {
    v.suelo.mat = [[0.56, 0.57, 0.61], [0.26, 0.075, 0.022], [0.44, 0.19, 0.065]]; v.suelo.matP = [r.range(20, 34), r.range(-0.18, 0.16), 0, 0]; v.suelo.patron = 0; v.metal = { a: [1, r.range(0.40, 0.52), 0, 0], b: [0, 0, 1.6, 0.85] };
    r.pick([() => { v.relieve.crat = [r.range(3.6, 5), 0.24, 6, 0.75]; v.varianteNombre = 'acribillado'; }, () => { v.relieve.plac = [r.range(2.4, 3.6), 0.45, 0.9, 0.5]; v.relieve.mont = [0.4, 2.2, 2, 0.4]; v.varianteNombre = 'de placas de metal'; }, () => { v.relieve.terr = [r.range(6, 9), 0.1, 0.9, 0.3]; v.relieve.crat = [6, 0.10, 4, 0.3]; v.varianteNombre = 'de terrazas de metal'; }])();
    v.bump = 0.06; v.expo = 1.5;
  },
  oro: (v, r) => {
    v.suelo.mat = [r.pick([[1, 0.70, 0.27], [1, 0.62, 0.22], [1, 0.78, 0.42]]), [0.78, 0.74, 0.68], [0.2, 0.1, 0.02]]; v.suelo.patron = 1; v.metal = { a: [1, r.range(0.30, 0.42), 0, 0], b: [0, 0, 1.6, 1.0] };
    r.pick([() => { v.relieve.base = [r.range(1, 1.5), 1.1, 5, 0]; v.relieve.mont = [0.6, 1.4, 1, 0.9]; v.varianteNombre = 'de pliegues suaves'; }, () => { v.relieve.crat = [4, 0.22, 5, 0.6]; v.varianteNombre = 'con cráteres'; }, () => { v.relieve.mont = [0.9, 2, 2.2, 0.8]; v.relieve.eros = [0.06, 20, 5, 1]; v.varianteNombre = 'en pepita'; }])(); v.bump = 0.07; v.expo = 1.3;
  },
  cobre: (v, r) => {
    v.suelo.mat = [[0.93, 0.52, 0.38], r.pick([[0.10, 0.42, 0.33], [0.08, 0.36, 0.42], [0.16, 0.46, 0.28]]), [0.30, 0.11, 0.055]]; v.suelo.matP = [0, r.range(-0.08, 0.2), 0, 0]; v.suelo.patron = 2; v.metal = { a: [1, r.range(0.36, 0.5), 0, 0], b: [0, 0, 1.5, 0.95] };
    r.pick([() => { v.relieve.can = [0.35, 1.2, 0.10, 0]; v.varianteNombre = 'de cauces verdes'; }, () => { v.relieve.mont = [0.7, 1.8, 2, 0.7]; v.relieve.eros = [0.05, 20, 5, 1]; v.varianteNombre = 'de crestas rojas'; }, () => { v.relieve.crat = [4, 0.22, 6, 0.7]; v.varianteNombre = 'de cráteres con pátina'; }])(); v.bump = 0.06; v.expo = 1.35;
  },
  diamante: (v, r) => {
    const t = r.pick([[[0.36, 0.44, 0.56], [0.80, 0.88, 0.96], [0.20, 0.28, 0.50], 'incoloro'], [[0.56, 0.26, 0.40], [0.98, 0.70, 0.82], [0.40, 0.14, 0.30], 'rosa'], [[0.56, 0.44, 0.12], [1, 0.88, 0.48], [0.45, 0.28, 0.05], 'ámbar'], [[0.16, 0.24, 0.62], [0.55, 0.70, 1], [0.08, 0.12, 0.45], 'azul']]);
    v.suelo.mat = t.slice(0, 3); v.varianteNombre = `de diamante ${t[3]}`; v.suelo.matP = [0, r.range(-0.28, -0.08), 0, 0]; v.suelo.patron = 3; const b = 0.75; v.relieve.fac = [r.range(5, 9), 1 / b, r.range(0.15, 0.35), 0]; v.relieve.base = [2, 0.4, 7, 0]; v.bump = b;
    v.metal = { a: [0.86, 0.16, 1, 0], b: [0.06, 0.08, 1.1, 0.22] }; v.expo = 1.35;
  },
  obsidiana: (v, r) => {
    v.suelo.mat = [[0.010, 0.009, 0.014], r.pick([[0.05, 0.022, 0.075], [0.06, 0.018, 0.012], [0.012, 0.045, 0.05]]), [0.10, 0.09, 0.10]]; v.suelo.matP = [r.range(8, 16), 0, 0, 0]; v.suelo.patron = 4; v.relieve.fac = [r.range(3.6, 6), 0.5, 0, 2]; v.bump = 0.16; v.metal = { a: [0, r.range(0.16, 0.26), 0, 0.2], b: [0, 0, 0.9, 0.55] }; v.expo = 1.5; v.varianteNombre = 'de vidrio negro';
  },
  sal: (v, r) => {
    v.suelo.mat = [[0.86, 0.80, 0.78], r.pick([[0.82, 0.60, 0.55], [0.70, 0.76, 0.86], [0.86, 0.74, 0.52]]), [0.5, 0.5, 0.5]]; v.suelo.patron = 5; v.relieve.pol = [r.range(13, 22), 0.12, 0.10, 1.15]; v.relieve.base = [r.range(1.2, 2), 0.4, 7, 0]; v.oceano = r.range(0.10, 0.26);
    v.suelo.agua = r.pick([[0xd0507a, 0x2fb0a8, 0xd8a030], [0xe07a9a, 0x7a50c0, 0x40b8c8], [0xc83a4a, 0x3a90b0, 0xe8a04a]]); v.bump = 0.05; v.metal = { a: [0, 0.55, 0, 0], b: [0.10, 0, 0.4, 0.2] }; v.expo = 0.82; aire(v, r, 0xb8c8ff, r.range(0.25, 0.5)); if (r.chance(0.3)) polvo(v, r, 0xf0e8e0); v.varianteNombre = 'de salares y lagunas de colores';
  },
  azufre: (v, r) => {
    v.suelo.mat = [[0.78, 0.60, 0.10], [0.70, 0.36, 0.06], [0.82, 0.80, 0.62]]; v.suelo.patron = 6; v.suelo.pal = [0x5a4a20, 0xb09030, 0xe0c050, 0xf0e8c0, r.pick([0xb03a1a, 0xc05a2a]), 0x8a6a2a]; v.suelo.hieloCol = 0xf4f0e0; v.relieve.base = [r.range(1.4, 2.2), 0.6, 8, 0]; volcanes(v, r, 8, [0.045, 0.10], 0.2, 0.8); v.relieve.mont = [0.35, 2.6, 2.4, 0.25]; v.bump = 0.05;
    v.emisor = { color: 0xff6a1a, int: 1.4, blanco: 1.2 }; v.penachos = v.relieve.vol.v.slice(0, r.int(3, 5)).map((k) => ({ dir: k.slice(0, 3), alto: r.range(0.10, 0.2), ancho: r.range(0.12, 0.22), tipo: 1, sem: r() })); v.penachoCol = 0x9ab8ff; v.expo = 1.15; aire(v, r, 0xb8c8ff, r.range(0.05, 0.16), { brillo: 0.5 }); v.varianteNombre = 'de volcanes de azufre';
  },
  malaquita: (v, r) => { v.suelo.mat = [[0.008, 0.075, 0.035], [0.05, 0.40, 0.20], [0.42, 0.72, 0.52]]; v.suelo.matP = [r.range(1.8, 3.2), 0, 0, 0]; v.suelo.patron = 7; v.relieve.base = [r.range(1, 1.6), 0.8, 5, 0]; v.bump = 0.035; v.metal = { a: [0, r.range(0.22, 0.34), 0, 0], b: [0, 0, 1.2, 0.5] }; v.expo = 1.35; v.varianteNombre = 'de bandas concéntricas'; },
  ambar: (v, r) => { v.suelo.mat = r.pick([[[0.55, 0.16, 0.012], [0.95, 0.46, 0.06], [0.22, 0.045, 0.006]], [[0.62, 0.10, 0.02], [0.95, 0.30, 0.05], [0.25, 0.02, 0.01]], [[0.40, 0.30, 0.03], [0.85, 0.70, 0.16], [0.15, 0.10, 0.01]]]); v.suelo.patron = 8; v.relieve.base = [r.range(0.9, 1.4), 0.5, 3, 0]; v.bump = 0.03; v.metal = { a: [0, 0.14, 0, 0], b: [0.9, 0, 1.4, 0.5] }; v.expo = 1.05; v.varianteNombre = 'de resina fósil'; },
  amatista: (v, r) => { v.suelo.mat = [[0.16, 0.035, 0.36], [0.60, 0.40, 0.92], [0.92, 0.55, 0.16]]; v.suelo.patron = 9; const b = 0.62; v.relieve.fac = [r.range(8, 13), 1 / b, r.range(0.35, 0.6), 0]; v.relieve.base = [2, 0.5, 6, 0]; v.bump = b; v.metal = { a: [0.45, 0.18, 0.9, 0], b: [0.45, 0, 1.8, 0.3] }; v.expo = 1.25; v.varianteNombre = 'de geodas abiertas'; },
  opalo: (v, r) => { const n = r.chance(0.5); v.suelo.mat = n ? [[0.03, 0.035, 0.06], [0.07, 0.06, 0.12], [0.02, 0.02, 0.03]] : [[0.62, 0.66, 0.72], [0.80, 0.74, 0.76], [0.60, 0.42, 0.34]]; v.suelo.patron = 10; v.relieve.base = [r.range(1, 1.6), 0.6, 4, 0]; v.bump = 0.03; v.metal = { a: [0, 0.2, 0, 0.12], b: [n ? 0.2 : 0.35, n ? 1.5 : 0.8, 1.2, 0.4] }; v.expo = n ? 1.6 : 0.84; v.varianteNombre = n ? 'de ópalo negro' : 'de ópalo lechoso'; },
  bismuto: (v, r) => { v.suelo.mat = [[0.62, 0.55, 0.60], [0.5, 0.5, 0.5], [0.5, 0.5, 0.5]]; v.suelo.patron = 11; v.relieve.fac = [r.range(3.6, 5.5), 0.42, r.range(7, 11), 1]; v.relieve.base = [2, 0.4, 5, 0]; v.bump = 0.22; v.metal = { a: [1, 0.30, 0, 0.35], b: [0, 0.12, 1.6, 1.0] }; v.expo = 1.35; v.varianteNombre = 'de cristales en escalera'; },
  marmol: (v, r) => { v.suelo.mat = r.pick([[[0.80, 0.78, 0.76], [0.16, 0.17, 0.20], [0.75, 0.55, 0.20]], [[0.03, 0.03, 0.035], [0.72, 0.70, 0.68], [0.80, 0.58, 0.20]], [[0.62, 0.40, 0.35], [0.20, 0.08, 0.07], [0.90, 0.84, 0.80]], [[0.16, 0.30, 0.24], [0.74, 0.82, 0.76], [0.80, 0.62, 0.24]]]); v.suelo.patron = 12; v.relieve.base = [r.range(1, 1.5), 0.5, 5, 0]; v.relieve.terr = r.chance(0.5) ? [r.range(4, 6), 0.06, 0.8, 0.2] : undefined; v.bump = 0.035; v.metal = { a: [0, 0.2, 0, 0], b: [0.12, 0, 1.1, 0.5] }; v.expo = 1.0; v.varianteNombre = 'veteado'; },
  mercurio: (v, r) => { v.suelo.mat = [r.pick([[0.76, 0.77, 0.80], [0.70, 0.74, 0.86], [0.82, 0.74, 0.78]]), [0.5, 0.5, 0.5], [0.5, 0.5, 0.5]]; v.suelo.patron = 13; v.relieve.base = [r.range(1.0, 1.7), 0.9, 3, 0]; v.bump = r.range(0.05, 0.08); v.metal = { a: [1, 0.13, 0, 0], b: [0, 0, 2.6, 0.9] }; v.expo = 1.25; v.varianteNombre = 'de metal líquido'; },
};

/* ---------- Gigantes ---------- */
const GASES = {
  joviano: [5, 'de bandas y gran mancha', (v, r) => { const h = r.range(-0.012, 0.012); v.gasP.pal = [0xe8dcc8, 0xc49a70, 0x9a6240, 0xb87a50, 0xf2ead8, 0xa8a49a].map((c) => tinte(c, h, r.range(0.85, 1.2))); v.gasP.ban = [r.range(13, 19), r.range(0.18, 0.34), r.range(0.6, 1), 0]; v.gasP.tur = [r.range(0.7, 1.1), r.range(3, 4.5), 0.9, 34]; v.gasP.ga2 = [1, 0.3, 0, 0]; return { roja: 0.85, n: [4, 7] }; }],
  saturnal: [3, 'pálido y sereno', (v, r) => { v.gasP.pal = varia(r, [0xe8d4a4, 0xdcc290, 0xceb07c, 0xe4cf9c, 0xf0e2bc, 0x9ab0b8]); v.gasP.ban = [r.range(16, 26), r.range(0.05, 0.14), 0.7, 0]; v.gasP.tur = [r.range(0.15, 0.35), 3, 0.35, 22]; v.gasP.ga2 = [0.7, 0.5, 0, 0.12]; if (r.chance(0.5)) v.gasP.hexa = [r.range(0.24, 0.34), 1, r.range(0, 6), 0]; return { n: [0, 2], achatado: 0.09, anillo: 'saturno' }; }],
  tormenta: [2, 'de tormentas oscuras', (v, r) => { const h = r.range(0.58, 0.76); v.gasP.pal = [col(h, 0.22, 0.44), col(h + 0.03, 0.28, 0.30), col(h - 0.04, 0.24, 0.22), col(h + 0.06, 0.20, 0.36), col(h, 0.18, 0.62), col(h + 0.1, 0.3, 0.5)]; v.gasP.ban = [r.range(8, 13), r.range(0.4, 0.7), 0.7, 0]; v.gasP.tur = [r.range(1.3, 1.9), r.range(2.4, 3.6), 1.1, 38]; v.gasP.ga2 = [1, 0.45, 0.25, 0]; return { n: [6, 8], rayos: 1 }; }],
  pastel: [2, 'en tonos pastel', (v, r) => { v.gasP.pal = varia(r, r.pick([[0xf4c8d4, 0xc8e4dc, 0xd8c8f0, 0xf4dcc0, 0xf8f0f0, 0xb0b8e0], [0xf0d0b8, 0xf4b8b0, 0xd8b0d0, 0xf8e4c8, 0xfff4ec, 0xc0a0d0], [0xc0e0e8, 0xd0c8f0, 0xe8d0e8, 0xb8d8d0, 0xf4f4fc, 0xa8b8e0]])); v.gasP.ban = [r.range(8, 14), r.range(0.3, 0.6), 0.8, 0]; v.gasP.tur = [r.range(0.7, 1.2), r.range(2.2, 3.4), 0.6, 34]; v.gasP.ga2 = [0.95, 0.5, 0.1, 0.05]; v.expo = 0.92; return { n: [1, 4] }; }],
  purpura: [2.5, 'púrpura', (v, r) => { const h = r.range(0.70, 0.80); v.gasP.pal = [col(h, 0.40, 0.62), col(h + 0.05, 0.45, 0.40), col(h - 0.05, 0.50, 0.30), col(h + 0.09, 0.45, 0.52), col(h, 0.35, 0.82), col(h - 0.1, 0.4, 0.6)]; v.gasP.ban = [r.range(10, 17), r.range(0.2, 0.5), 0.8, 0]; v.gasP.tur = [r.range(0.8, 1.3), 3.4, 0.9, 34]; v.gasP.ga2 = [1, 0.35, 0.15, 0]; return { n: [2, 6], roja: 0.3 }; }],
  esmeralda: [1.5, 'verde y dorado', (v, r) => { v.gasP.pal = varia(r, [0xb8c88a, 0x6a8a5a, 0x3a5a48, 0xc8a860, 0xe8ecc8, 0x8ab0a0]); v.gasP.ban = [r.range(10, 16), 0.3, 0.8, 0]; v.gasP.tur = [r.range(0.7, 1.2), 3.4, 0.9, 32]; v.gasP.ga2 = [1, 0.35, 0, 0]; return { n: [2, 5] }; }],
  carbon: [1.5, 'casi negro, con vetas de brasa', (v, r) => { v.gasP.pal = varia(r, [0x2c2422, 0x1a1618, 0x4a2c20, 0x120f12, 0x6a4430, 0x3a3436]); v.gasP.ban = [r.range(8, 14), 0.4, 0.8, 0]; v.gasP.tur = [1.2, 3, 1, 34]; v.gasP.ga2 = [1, 0.4, 0, 0]; v.expo = 2.1; v.gasP.termico = { color: 0xc03008, int: 0.14, blanco: 0 }; return { n: [2, 5], rayos: 0.6 }; }],
};
const HIELOS = {
  neptuniano: [4, 'azul profundo, con cirros blancos', (v, r) => { const h = r.range(0.585, 0.635); v.gasP.pal = [col(h, 0.72, 0.38), col(h - 0.015, 0.68, 0.42), col(h + 0.015, 0.76, 0.29), col(h - 0.02, 0.62, 0.47), col(h - 0.02, 0.55, 0.55), 0xe8f2ff]; v.gasP.ban = [r.range(6, 10), 0.2, 0.7, 0]; v.gasP.tur = [r.range(0.4, 0.8), 2.6, 0.5, 30]; v.gasP.ga2 = [0.8, 0.5, r.range(0.5, 0.95), 0.06]; return { oscura: 0.8, n: [1, 3] }; }],
  uraniano: [3, 'turquesa liso, tumbado', (v, r) => { const h = r.range(0.485, 0.53); v.gasP.pal = [col(h, 0.42, 0.66), col(h + 0.008, 0.40, 0.62), col(h - 0.008, 0.45, 0.69), col(h, 0.36, 0.64), col(h, 0.30, 0.78), 0xeaffff]; v.gasP.ban = [r.range(4, 7), 0.1, 0.4, 0]; v.gasP.tur = [0.15, 2.4, 0.2, 20]; v.gasP.ga2 = [0.55, 0.5, r.range(0, 0.25), 0.3]; v.gasP.polo = { color: col(h, 0.25, 0.82), int: r.range(0.5, 0.8) }; v.tumbado = true; v.expo = 1; return { n: [0, 1] }; }],
  lavanda: [2, 'lavanda', (v, r) => { const h = r.range(0.68, 0.76); v.gasP.pal = [col(h, 0.40, 0.62), col(h + 0.02, 0.38, 0.54), col(h - 0.03, 0.42, 0.46), col(h + 0.05, 0.34, 0.68), col(h, 0.28, 0.82), 0xf6f0ff]; v.gasP.ban = [r.range(6, 11), 0.25, 0.7, 0]; v.gasP.tur = [0.6, 2.6, 0.5, 30]; v.gasP.ga2 = [0.8, 0.5, 0.6, 0.1]; return { n: [1, 3], oscura: 0.5 }; }],
  marino: [2, 'verde mar, con remolinos', (v, r) => { const h = r.range(0.43, 0.48); v.gasP.pal = [col(h, 0.45, 0.42), col(h + 0.03, 0.5, 0.34), col(h - 0.02, 0.42, 0.52), col(h + 0.06, 0.5, 0.28), col(h, 0.3, 0.72), 0xf0fff8]; v.gasP.ban = [r.range(6, 10), 0.4, 0.8, 0]; v.gasP.tur = [1.1, 2.6, 0.8, 34]; v.gasP.ga2 = [0.9, 0.45, 0.4, 0.05]; return { n: [2, 5] }; }],
};
const CALIENTES = {
  brasa: [4, 'incandescente en su cara oculta', (v, r) => { v.gasP.pal = varia(r, [0x5a2a1a, 0x3a1812, 0x8a4422, 0x20100e, 0xc07a48, 0x6a3a28]); v.gasP.termico = { color: r.pick([0xff4a0c, 0xff6a14, 0xe83010]), int: r.range(0.6, 1), blanco: r.range(0.3, 0.7) }; v.expo = 1.7; return { n: [0, 3] }; }],
  zafiro: [2, 'azul, con lluvia de vidrio', (v, r) => { v.gasP.pal = varia(r, [0x24408a, 0x3a5cb8, 0x16244a, 0x5a7ad0, 0xb0c4f0, 0x8aa0e0]); v.gasP.termico = { color: r.pick([0xc03a7a, 0xff5a3a, 0x8a3aff]), int: r.range(0.4, 0.7), blanco: 0.15 }; return { n: [0, 2] }; }],
  hinchado: [2, 'hinchado y poco denso', (v, r) => { v.gasP.pal = varia(r, [0xd8b8a8, 0xc09a98, 0xe8d0b8, 0xb08a90, 0xf4e8dc, 0xd0b0b0]); v.gasP.termico = { color: 0xff5a28, int: r.range(0.35, 0.6), blanco: 0.1 }; return { n: [0, 2], hinchado: true }; }],
};
const BRUMOSOS = {
  crema: [2, 'de bruma crema', (v, r) => [0xd8cbb0, 0xcabb9e, 0xe4d9c2, 0xc2b294, 0xf0e8d6, 0xd0c8c0]],
  celeste: [3, 'de bruma celeste', (v, r) => { const h = r.range(0.54, 0.62); return [col(h, 0.30, 0.62), col(h + 0.02, 0.28, 0.55), col(h - 0.02, 0.32, 0.68), col(h, 0.26, 0.50), col(h, 0.22, 0.82), col(h, 0.2, 0.7)]; }],
  malva: [2, 'de bruma malva', (v, r) => { const h = r.range(0.74, 0.86); return [col(h, 0.24, 0.62), col(h + 0.03, 0.24, 0.52), col(h - 0.03, 0.26, 0.68), col(h, 0.22, 0.46), col(h, 0.2, 0.82), col(h, 0.2, 0.7)]; }],
  agua: [2, 'oceánico bajo vapor', (v, r) => { v.vapor = true; return [0x5a8aa8, 0x3a6a90, 0x8ab4c4, 0x2a5478, 0xe0eef2, 0xa0c8d0]; }],
};

/** Sortea una fila de la tabla; `pedida` la fuerza sin alterar el azar que viene después. */
function elige(r, tabla, pedida) {
  let k = r.weighted(Object.entries(tabla).map(([c, e]) => [c, e[0]]));
  if (tabla[pedida]) k = pedida;
  return [k, tabla[k]];
}

function anillo(r, clase) {
  const R = { inner: r.range(1.28, 1.55), outer: 0, opacity: 1, colorA: 0xd8c4a0, colorB: 0x6a5a48, freq: r.range(36, 90), tilt: r.range(-0.10, 0.10), yaw: 0, g: [r(), r(), r(), r(), r(), r()], estilo: 'mixto', huecos: [] };
  R.outer = R.inner + r.range(0.45, 1.1);
  for (let i = r.int(0, 3); i > 0; i--) R.huecos.push([r.range(0.15, 0.9), r.range(0.004, 0.02)]);
  if (clase === 'saturno') Object.assign(R, { estilo: 'saturno', inner: r.range(1.22, 1.32), outer: r.range(2.2, 2.45), opacity: r.range(1.1, 1.5), colorA: tinte(0xe0cba4, r.range(-0.02, 0.02)), colorB: 0x8a7458 });
  else if (clase === 'hielo') Object.assign(R, { colorA: 0xe4eef6, colorB: 0x7a90a8, opacity: r.range(0.9, 1.4), estilo: r.chance(0.5) ? 'saturno' : 'mixto' });
  else if (clase === 'oscuro') Object.assign(R, { estilo: 'hilos', colorA: 0x8a8486, colorB: 0x4a4648, opacity: r.range(0.9, 1.4), hilos: Array.from({ length: r.int(5, 11) }, () => [r.range(0.08, 0.95), r.range(0.003, 0.012), r.range(0.3, 1)]) });
  else if (clase === 'arcos') Object.assign(R, { estilo: 'hilos', colorA: 0xa09aa8, colorB: 0x5a5460, opacity: 1.2, hilos: [[0.25, 0.006, 0.5], [0.6, 0.006, 0.6], [0.92, 0.012, 1]], arcos: [r.range(0, 6), r.range(0, 6), r.range(0, 6)] });
  else if (clase === 'gema') Object.assign(R, { colorA: r.pick([0xb890ff, 0x7ad8e8, 0xff9ac0, 0xf0d070]), colorB: r.pick([0x5a3a9a, 0x2a6a8a, 0x9a3a5a, 0x8a5a2a]), opacity: r.range(0.8, 1.2) });
  else if (clase === 'polvo') Object.assign(R, { estilo: 'polvo', colorA: 0xc8a07a, colorB: 0x7a5a44, opacity: r.range(0.35, 0.6) });
  else Object.assign(R, { colorA: tinte(0xc8b090, r.range(-0.04, 0.04), r.range(0.5, 1.2)), colorB: 0x6a5c50, opacity: r.range(0.6, 1.1) });
  return R;
}

/** Aspecto completo de un planeta (datos puros). ctx: { temperatura, acoplado, radioKm, variante } */
function aspectoDe(tipo, r, esLuna = false, ctx = {}) {
  const v = base(tipo, r);
  const T = ctx.temperatura, fan = r.chance(esLuna ? 0.1 : 0.26);
  v.exotico = fan;
  const X = {
    fan,
    // clima base según la temperatura real si se conoce
    clima: (b, lat, alt, hum) => [Number.isFinite(T) ? Math.min(0.95, Math.max(0.08, (T + 34) / 76)) : b, lat, alt, hum],
    lava: (w, q, k = 1) => { const c = fan ? q.pick([0x8a2aff, 0x2a8aff, 0xff2a9a, 0x2affa0]) : q.pick([0xff4a0c, 0xff5a14, 0xff3a08, 0xff7a1a]); w.emisor = { color: c, int: q.range(1.0, 1.4) * k, blanco: q.range(1.1, 1.7) * k }; w.lavaFantasia = fan; },
    velo: (w, q, a, b) => {
      w.suelo.pal = varia(q, [0x5a3a22, 0x8a5c36, 0xa87a4a, 0xc8a070, 0x6a4a30, 0xb08a5a]); volcanes(w, q, 4, [0.1, 0.25], 0.7); w.expo = 1.05;
      aire(w, q, mezcla(a, 0xffffff, 0.2), q.range(1.2, 1.6), { H: 0.011, ocaso: mezcla(b, 0xff8a4a, 0.4), mie: 0.14, brillo: 0.6 });
      nubes(w, q, { cob: 0.6, velo: q.range(0.97, 1), esc: q.range(1.1, 1.8), turb: q.range(1.5, 2.6), color: a, color2: b, relieve: 0.9, cir: 0.2, cic: q.chance(0.4) ? 1 : 0, deriva: -0.02, viento: 0.03, alt: 0.012 }); if (q.chance(0.5)) rayos(w, q, { int: 0.8 });
    },
    urbe: (w, q, { luzA, luzB, casco, ext = q.range(0.72, 1), verde = false, bruma = false }) => {
      const s = w.suelo; s.cuerpo = 'ciudad'; s.urb = [q.range(2.1, 3.2), q.range(4, 6), q.range(0.10, 0.18), ext]; s.mat = casco; s.pal = [0x3a3a3c, 0x5a5a5e, 0x7a7a80, 0x9a9aa0, verde ? 0x4a6a34 : 0x4a5a3c, verde ? 0x34583a : 0x5a5a44]; s.agua = [0x0a2238, 0x1f5a74, 0x3a8a80]; s.tono2 = [0, 40, 0, 0.6];
      w.relieve.base = [1.6, 0.3, 5, 0]; w.bump = q.range(0.05, 0.075); w.ciudadA = luzA; w.ciudadB = luzB; w.expo = 1.35; w.trafico = { n: q.int(500, 900), rutas: q.int(10, 18), color: luzB, color2: luzA };
      aire(w, q, bruma ? 0xd0a078 : 0x7a9cf0, bruma ? 1.25 : q.range(0.7, 1), { ocaso: 0xff8a50, mie: bruma ? 0.2 : 0.11 }); nubes(w, q, { cob: bruma ? 0.3 : q.range(0.02, 0.24), color: bruma ? 0xd8b898 : 0xffffff, cir: 0.5 });
    },
  };

  if (VARIANTES[tipo]) {
    const [k, e] = elige(r, VARIANTES[tipo], ctx.variante);
    v.variante = k; v.varianteNombre = e[1];
    e[2](v, r, X);
    if (tipo === 'rocoso' && v.atm.fuerza === 0 && r.chance(0.55)) aire(v, r, r.pick([0xa8b8ff, 0xffd0a8, 0xd0c8ff]), r.range(0.06, 0.3), { brillo: 0.2, ocaso: r.pick([0xffa060, 0x9ac0ff]) });
  } else if (MINERALES[tipo]) {
    v.suelo.cuerpo = 'mineral'; v.variante = tipo;
    MINERALES[tipo](v, r);
    if (v.atm.fuerza === 0 && r.chance(0.6)) aire(v, r, r.pick([0xc8b8ff, 0xb0d0ff, 0xffd8b8]), r.range(0.05, 0.22), { brillo: 0.3 });
  } else {
    // Gigantes y mini-Neptunos
    v.type = 6;
    const G = (v.gasP = { ban: [12, 0.2, 0.7, 0], hexa: [0.3, 0, 0, 0], pal: [], tur: [0.8, 3, 0.8, 30], ga2: [1, 0.35, 0, 0], vort: [], polo: { color: 0x8a94a8, int: 0 }, termico: null, viento: r.range(0.03, 0.06), relieve: { gaseoso: 0.9, jupiter_caliente: 0.75, gigante_helado: 0.45, mini_neptuno: 0.35 }[tipo] ?? 0.7 });
    let extra = {};
    if (tipo === 'mini_neptuno') {
      const [k, e] = elige(r, BRUMOSOS, ctx.variante); v.variante = k; v.varianteNombre = e[1]; G.pal = varia(r, e[2](v, r));
      G.ban = [r.range(5, 9), 0.25, 0.6, 0]; G.tur = [r.range(0.3, 0.7), 2.4, 0.5, 26]; G.ga2 = [r.range(0.5, 0.8), 0.5, v.vapor ? 0.8 : r.range(0, 0.3), r.range(0.15, 0.4)]; v.expo = 1.05; extra = { n: [0, 2] };
    } else {
      const [k, e] = elige(r, tipo === 'gigante_helado' ? HIELOS : tipo === 'jupiter_caliente' ? CALIENTES : GASES, ctx.variante); v.variante = k; v.varianteNombre = e[1]; extra = e[2](v, r);
      if (tipo === 'jupiter_caliente') { G.ban = [r.range(5, 9), 0.35, 1, 0]; G.tur = [r.range(0.8, 1.3), 2.4, 0.9, 34]; G.ga2 = [1, 0.45, 0, 0]; }
    }
    G.ban[3] = r.range(0, 100);
    if (!G.polo.int && r.chance(0.5)) G.polo = { color: mezcla(G.pal[2], 0x7a8aa8, 0.5), int: r.range(0.25, 0.7) };
    // Vórtices: una gran mancha (roja u oscura) y óvalos menores
    const nV = r.int(...(extra.n ?? [0, 3])), lugares = reparte(r, 8, 0.42, -0.66, 0.66);
    if (extra.roja && r.chance(extra.roja)) { const y = r.range(-0.42, -0.28) * (r.chance(0.7) ? 1 : -1), a = r.range(0, 6.28), c = Math.sqrt(1 - y * y); G.vort.push({ dir: [c * Math.cos(a), y, c * Math.sin(a)], r: r.range(0.13, 0.2) * (y > 0 ? 1 : -1), color: tinte(tipo === 'gaseoso' && v.variante === 'joviano' ? 0xb4552e : G.pal[1], 0, 1.15), giro: 1 }); }
    if (extra.oscura && r.chance(extra.oscura)) { const y = r.range(-0.5, -0.2), a = r.range(0, 6.28), c = Math.sqrt(1 - y * y); G.vort.push({ dir: [c * Math.cos(a), y, c * Math.sin(a)], r: r.range(0.12, 0.18) * -1, color: tinte(G.pal[2], 0.01, 1.1, 0.5), giro: 1 }); }
    for (const d of lugares) { if (G.vort.length >= nV + (extra.roja || extra.oscura ? 1 : 0) || G.vort.length >= 8) break; if (G.vort.every((k) => Math.hypot(k.dir[0] - d[0], k.dir[1] - d[1], k.dir[2] - d[2]) > 0.42)) G.vort.push({ dir: d, r: r.range(0.045, 0.09) * (d[1] > 0 ? 1 : -1), color: r.chance(0.7) ? tinte(G.pal[4], 0, 0.8, 1.04) : tinte(G.pal[2], 0, 1.1, 0.8), giro: 1 }); }
    const m = mezcla(mezcla(G.pal[0], G.pal[1], 0.5), G.pal[4], 0.3);
    v.colorMedio = m; v.gasPal = G.pal.slice(0, 5); v.bands = G.ban[0];
    aire(v, r, tipo === 'jupiter_caliente' ? mezcla(m, 0x6a8aff, 0.35) : mezcla(m, 0xa8c0ff, 0.45), tipo === 'mini_neptuno' ? r.range(0.8, 1.1) : extra.hinchado ? 1 : r.range(0.4, 0.7), { H: extra.hinchado ? 0.016 : tipo === 'mini_neptuno' ? 0.010 : 0.0055, ocaso: mezcla(m, 0xff9a5a, 0.5), mie: 0.09, brillo: 0.15 });
    v.achatado = extra.achatado ?? (tipo === 'gaseoso' ? r.range(0.03, 0.065) : 0.018); v.spin = r.range(0.05, 0.11); v.claseAnillo = extra.anillo; v.probRayos = extra.rayos;
    v.bump = 0;
    if (v.tumbado) v.tilt = r.range(1.25, 1.65) * (r.chance(0.5) ? 1 : -1);
  }

  if (!v.gasP) {
    const c = v.suelo.mat ? C3(v.suelo.mat[0]).getHex() : v.suelo.cuerpo === 'clima' ? mezcla(v.suelo.agua[1], v.suelo.bio[4], 1 - v.oceano) : mezcla(v.suelo.pal[1], v.suelo.pal[2], 0.5);
    v.colorMedio = c;
    // Mundos enanos: demasiado pequeños para ser redondos
    if (ctx.radioKm && ctx.radioKm < 620 && tipo !== 'mercurio') v.forma = r.range(0.7, 1.15) * Math.min(1, 1.45 - ctx.radioKm / 620) * 0.42;
    if (v.forma) {
      v.relieve.irreg = [r.range(0.35, 0.8) * (r.chance(0.8) ? 1 : -0.6), r.range(0.8, 1.3), Math.min(0.5, v.bump / v.forma * 0.9), r.range(0, 1)];
      v.bump = v.forma; v.atm.fuerza = 0; v.atm.capas = []; v.nubes = null; v.penachos = null; v.brumaAlta = false;
    }
  }

  if (!esLuna) {
    const pA = { gaseoso: 0.6, gigante_helado: 0.5, jupiter_caliente: 0.2, mini_neptuno: 0.35, continental: 0.5, vergel: 0.45, oceanico: 0.5, archipielago: 0.35, tundra: 0.65, pantanoso: 0.3, helado: 0.2, desertico: 0.15, rocoso: 0.1, volcanico: 0.15, metano: 0.2, hierro: 0.5, ciudad: 0.3 }[tipo] ?? 0.06;
    if (r.chance(pA) && v.atm.fuerza > 0.05) aurora(v, r);
    const pR = v.probRayos ?? { gaseoso: 0.45, jupiter_caliente: 0.4, gigante_helado: 0.3, mini_neptuno: 0.25, oceanico: 0.45, continental: 0.5, vergel: 0.35, archipielago: 0.35, ciudad: 0.15 }[tipo] ?? 0;
    if (!v.rayos && (v.nubes || v.gasP) && r.chance(pR)) rayos(v, r, v.gasP ? { escala: 1.25, n: r.int(5, 9), color: r.pick([0xcfc0ff, 0xbfd8ff, 0xffe0c0]) } : {});
    const pAn = { gaseoso: 0.42, gigante_helado: 0.5, mini_neptuno: 0.14, helado: 0.14, diamante: 0.2, hierro: 0.12, amatista: 0.2, opalo: 0.15 }[tipo] ?? 0.07;
    if (v.claseAnillo === 'saturno' ? r.chance(0.92) : r.chance(pAn)) {
      v.anillos.push(anillo(r, v.claseAnillo ?? (tipo === 'gigante_helado' ? r.weighted([['oscuro', 5], ['arcos', 2], ['hielo', 2]]) : tipo === 'helado' ? 'hielo' : fan ? 'gema' : r.weighted([['roca', 5], ['hielo', 3], ['polvo', 2], ['gema', 1]]))));
    }
  }
  return v;
}

/** Campos de la v2 que siguen leyendo otros módulos. */
function compat(v) {
  const s = v.suelo;
  v.rings = v.anillos[0] ?? null;
  v.colors = v.gasP ? v.gasP.pal : s.cuerpo === 'clima' ? [s.agua[0], s.agua[1], s.bio[6], s.bio[4], s.bio[5], s.pal[3]] : [s.agua[0], s.agua[1], ...s.pal.slice(0, 4)];
  v.sea = v.oceano > 0 ? Math.min(0.72, Math.max(0.2, 0.28 + v.oceano * 0.45)) : -1;
  v.atmoColor = v.atm.color; v.atmoStrength = Math.min(1.6, v.atm.fuerza); v.clouds = v.nubes ? Math.max(0, Math.min(1, v.nubes.velo || v.nubes.cob + 0.1)) : 0; v.cloudColor = v.nubes?.color ?? 0xffffff;
  v.aurora = v.auroras ? 1 : 0; v.auroraColor = v.auroras?.[0].color ?? 0x66ffaa; v.lightning = v.rayos ? 1 : 0; v.lava = s.lava ? 1 : 0; v.ice = s.hielo[0]; v.emissive = v.emisor?.color ?? 0; v.dust = v.nubes?.polvo ? 1 : 0;
  v.gasPal ??= [0xccbbaa, 0xaa8866, 0x886644, 0xddccbb, 0xffeedd];
  return v;
}
