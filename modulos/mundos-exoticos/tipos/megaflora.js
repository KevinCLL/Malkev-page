// Mundo de megaflora · equipo B ("vida")
// Árboles colosales (InstancedMesh de modelos fusionados: tronco + copa + lianas) cuyas copas atraviesan
// las nubes y a veces la atmósfera; bosques frondosos con sombras de copa, ríos, polen y semillas a la deriva.

const VARIANTES = [
  { id: 'gigantes', nombre: 'Gigantes esmeralda', peso: 22, hMax: 0.5, nubes: 0.45, mar: 0.34,
    fol: [0x163f1f, 0x2f6e2c, 0x77b54a], bark: 0x6e4a32, bosque: [0x10301a, 0x24502a, 0x5a7a3a], roca: 0x6f6a5e, mar0: 0x0c2c4a, mar1: 0x1f6a7a,
    atmo: 0x86b8ff, glow: 0xfff3a0, part: [0xfff0a0, 0xd8f080], cielo: [0x7fb4e8, 0xd8ecff, 0x081020] },
  { id: 'violeta', nombre: 'Bosque violeta', peso: 16, hMax: 0.44, nubes: 0.35, mar: 0.32,
    fol: [0x2c1450, 0x5a32a0, 0xa888ff], bark: 0x6a6280, bosque: [0x1a0c2e, 0x34205a, 0x6a4a9a], roca: 0x5a5470, mar0: 0x0e1240, mar1: 0x2a3a8a,
    atmo: 0xa08cff, glow: 0x5ff2ff, part: [0x7ff6ff, 0xd8b0ff], cielo: [0x8a78e0, 0xf0c8ff, 0x0a0618] },
  { id: 'otono', nombre: 'Otoño eterno', peso: 18, hMax: 0.42, nubes: 0.35, mar: 0.3,
    fol: [0x8a1e10, 0xd85a18, 0xf2b42c], bark: 0x4a3226, bosque: [0x3a1a0c, 0x7a3414, 0xb87a2a], roca: 0x7a6656, mar0: 0x10283e, mar1: 0x2a5a6a,
    atmo: 0xffc48a, glow: 0xffc060, part: [0xff8a2a, 0xffd04a], cielo: [0xe8b080, 0xffe0b0, 0x120a08] },
  { id: 'sauces', nombre: 'Sauces luminosos', peso: 14, hMax: 0.42, nubes: 0.3, mar: 0.38,
    fol: [0x1e4a3c, 0x3f8a6a, 0x9ad8b0], bark: 0x5a4a3c, bosque: [0x0e2a24, 0x1f4a3c, 0x4a7a5a], roca: 0x5a6a62, mar0: 0x0a2430, mar1: 0x1a5a62,
    atmo: 0x8af0d0, glow: 0x9fffe0, part: [0xa8ffe8, 0xfff2b0], cielo: [0x6ab8b0, 0xd0fff0, 0x04100e] },
  { id: 'bonsai', nombre: 'Bonsáis gigantes', peso: 14, hMax: 0.48, nubes: 0.5, mar: 0.3, monte: 0.32,
    fol: [0x1f3f1c, 0x3c6a2a, 0x86ac4a], bark: 0x6a5a4c, bosque: [0x1a2c18, 0x2e4426, 0x6a7a52], roca: 0x9a9284, mar0: 0x0e2c40, mar1: 0x2a6a78,
    atmo: 0xc8dcf0, glow: 0xffe6a0, part: [0xffffff, 0xf0f0d0], cielo: [0xa8c8e0, 0xf2f0e8, 0x0a0c14] },
  { id: 'cerezos', nombre: 'Bosque de cerezos', peso: 16, hMax: 0.42, nubes: 0.35, mar: 0.33,
    fol: [0xc8487e, 0xf090bc, 0xffd8ea], bark: 0x3e2a2c, bosque: [0x3a3a24, 0x5a7a40, 0xd88aae], roca: 0x7a6a6a, mar0: 0x14284a, mar1: 0x3a6a9a,
    atmo: 0xffb0d4, glow: 0xffd2e6, part: [0xffc0dc, 0xffffff], cielo: [0xf0b0d0, 0xfff0f6, 0x100810] },
];
const pickW = (rng, arr) => rng.weighted(arr.map(x => [x, x.peso]));

export default {
  id: 'megaflora',
  nombre: 'Mundo de megaflora',
  familia: 'vida',
  zonas: ['habitable'],
  peso: 10,
  descripcionCorta: 'Árboles tan altos que sus copas se asoman por encima de la atmósfera.',
  epitetos: ['de las Copas', 'Frondoso', 'Arbóreo', 'del Bosque Alto', 'Verdeante', 'de Savia', 'Umbrío'],
  radioKm: [3500, 10500],
  lunas: [0, 4],
  lunaPesos: { rocosa: 5, helada: 2, oceano: 2, exotica: 1 },
  civilizacion: [26, 18, 20, 18, 11, 7],

  spec(rng, base) {
    let V = pickW(rng, VARIANTES);
    if (base.temperatura != null && base.temperatura < -10 && rng.chance(0.5)) V = VARIANTES.find(x => x.id === 'bonsai');
    if (base.temperatura != null && base.temperatura > 40 && rng.chance(0.5)) V = VARIANTES.find(x => x.id === 'otono');
    const hueJ = rng.range(-0.035, 0.035);
    const alturaKm = Math.round(rng.range(40, 90) * (V.hMax / 0.45));
    const temperatura = Math.round(base.temperatura ?? rng.range(10, 28));
    const desc = [
      'En {nombre} los árboles no crecen hacia el cielo: crecen a través de él. Algunas copas asoman por encima de la atmósfera y se broncean con la luz de las estrellas.',
      'Las raíces de {lugar} son tan grandes que tienen sus propios valles, sus propios ríos y su propio club de lectura.',
      'Un bosque que cubre continentes enteros y respira tan hondo que las nubes se mecen al compás.',
      'Desde órbita, {nombre} parece un planeta con pelusa: millones de copas apretadas y, aquí y allá, gigantes que pinchan las nubes.',
      'Dicen que un árbol de {lugar} es tan viejo que recuerda cuando el sol era más joven. No lo cuenta mucho; es de pocas palabras y muchos anillos.',
      'Las semillas de {nombre} viajan en paracaídas del tamaño de una tienda de campaña. Algunas llegan a la órbita y Pulcro las devuelve con cariño.',
      'El viento entre las copas suena como una biblioteca pasando páginas a la vez.',
    ];
    if (V.id === 'violeta') desc.push('El follaje de {nombre} es violeta y, de noche, sus frutos se encienden como farolillos azules colgados por alguien con mucha paciencia.');
    if (V.id === 'otono') desc.push('En {nombre} siempre es otoño: las hojas caen despacio, pero nunca se acaban, como una canción con estribillo infinito.');
    if (V.id === 'sauces') desc.push('Los sauces de {lugar} dejan colgar cortinas de lianas luminosas; de noche, el planeta parece peinado con hilos de luz.');
    if (V.id === 'bonsai') desc.push('Alguien, hace eones, podó estos árboles con paciencia infinita. Los bonsáis de {nombre} miden kilómetros y siguen esperando el siguiente corte.');
    if (V.id === 'cerezos') desc.push('{nombre} está en flor permanente: llueven pétalos rosas sobre {lugar}, y las nubes, por pura cortesía, se tiñen a juego.');
    const lugares = ['el Tronco del Abuelo', 'la Copa de las Nubes', 'el Valle de las Raíces', 'el Claro de la Siesta', 'la Ciénaga de las Semillas', 'el Mirador del Último Anillo', 'el Bosque que Susurra'];
    const leyendas = [
      'Dicen que en lo alto del árbol más viejo de {lugar} hay una biblioteca donde cada libro es una hoja, y que en otoño la colección se renueva sola.',
      'Los exploradores juran que una copa de {lugar} sobresale tanto que allí arriba ya no hay aire, solo silencio y una vista que no cabe en ninguna foto.',
      'Una antigua historia cuenta que un árbol perdió una partida de ajedrez contra el viento, y desde entonces crece un poco torcido, por si acaso.',
      'En {lugar} hay un columpio colgado de una rama a dos kilómetros de altura. Nadie sabe quién lo colgó. Nadie se ha atrevido a probarlo. Todos quieren.',
      'El piloto automático de La Malkevnia evita rozar las copas: una vez una nave se quedó enganchada tres días y volvió con nidos en los alerones.',
    ];
    const civFrases = [
      'Sus ciudades cuelgan de las copas como farolillos, unidas por puentes de lianas que se mecen con el viento.',
      'Viven en casas talladas dentro de los troncos vivos; para mudarse, esperan a que el árbol crezca una habitación nueva.',
      'Sus ascensores son semillas que suben y bajan colgadas de hilos de savia; los viajes de bajada son los favoritos de los niños.',
      'Cada generación planta un árbol y lo llama con el nombre de una saga de libros; ya van por el tomo cuatro mil.',
      'Celebran el solsticio subiendo a la copa más alta para ver amanecer dos veces: una sobre las nubes y otra debajo.',
    ];
    const extras = {
      'Variante': V.nombre,
      'Árbol más alto': `${alturaKm} km`,
      'Copas sobre la atmósfera': V.hMax > 0.43 ? 'Muchas' : 'Varias',
      'Edad del bosque': `${rng.int(3, 90)} millones de años`,
    };
    const superficie = {
      caminable: true, plataforma: null,
      suelo: V.id === 'bonsai' ? 'roca y musgo' : 'hojarasca y raíces',
      paleta: [V.bosque[0], V.bosque[1], V.fol[1], V.bosque[2], V.fol[2]],
      rugosidad: +(0.55 + rng.range(-0.1, 0.1)).toFixed(2),
      relieve: +(V.id === 'bonsai' ? 0.7 : 0.45 + rng.range(-0.1, 0.1)).toFixed(2),
      biomas: V.id === 'bonsai' ? ['picos de roca con bonsáis', 'mar de nubes', 'terrazas de musgo']
        : V.id === 'sauces' ? ['cortinas de lianas luminosas', 'lagos quietos', 'bosque de sauces']
        : V.id === 'cerezos' ? ['bosque de cerezos en flor', 'praderas de pétalos', 'arroyos rosados']
        : V.id === 'otono' ? ['bosque de hojas rojas', 'alfombras de hojarasca', 'ríos dorados']
        : V.id === 'violeta' ? ['bosque violeta', 'claros de frutos luminosos', 'ríos de niebla']
        : ['bosque de árboles colosales', 'valles de raíces', 'helechos gigantes'],
      liquido: { tipo: 'agua', color: V.mar1, nivel: +V.mar.toFixed(2) },
      cielo: { dia: V.cielo[0], horizonte: V.cielo[1], noche: V.cielo[2], estrellasDeDia: false },
      niebla: { color: V.atmo, densidad: +(0.25 + V.nubes * 0.4).toFixed(2) },
      luzAmbiente: V.bosque[1],
      emisivo: V.id === 'violeta' || V.id === 'sauces' ? { color: V.glow, intensidad: 0.7 } : null,
      flora: V.id === 'bonsai' ? ['arboles bonsái colosales', 'liquenes', 'helechos']
        : V.id === 'sauces' ? ['arboles sauce con zarcillos luminosos', 'juncos', 'helechos']
        : V.id === 'cerezos' ? ['arboles cerezo en flor', 'hierba', 'flores']
        : ['arboles colosales', 'bosque frondoso', 'helechos gigantes', 'arbustos'],
      rocas: V.id === 'bonsai' ? ['pinaculos de roca', 'agujas cubiertas de musgo'] : ['rocas cubiertas de musgo', 'raíces como arcos'],
      rocasCiv: ['casas-farol en las copas', 'puentes de lianas', 'torres talladas en troncos'],
      particulas: V.id === 'cerezos' ? ['hojas de pétalo rosa', 'polen'] : V.id === 'otono' ? ['hojas', 'polen'] : V.id === 'bonsai' ? ['polen de vilano', 'niebla'] : ['polen', 'luciernagas'],
      clima: V.id === 'bonsai' ? ['niebla', 'viento suave'] : ['lluvia templada', 'niebla matinal'],
      sonido: ['crujir de ramas', 'viento entre hojas', 'pájaros lejanos'],
      fauna: ['bandadas de pájaros-semilla', 'pastadores gigantes de copas', 'voladores planeadores'],
      vida: +(0.6 + rng.range(0, 0.25)).toFixed(2),
    };
    return {
      meta: {
        temperatura, gravedad: +rng.range(0.45, 0.95).toFixed(2), duracionDia: +rng.range(16, 48).toFixed(1),
        habitabilidad: Math.round(rng.range(55, 88)),
        atmosfera: rng.pick(['rica en oxígeno, perfumada de resina', 'húmeda y fresca, con olor a lluvia sobre hojas', 'densa de polen y de canto de pájaros']),
        descripcion: desc, lugares, leyendas, civFrases, extras, superficie,
      },
      visual: {
        V, hueJ,
        seed3: [rng.range(-40, 40), rng.range(-40, 40), rng.range(-40, 40)],
        atmo: { color: V.atmo, strength: 0.5, shell: 1.1, nightGlow: V.id === 'sauces' || V.id === 'violeta' ? 0.06 : 0 },
        extent: 1 + V.hMax * 0.3,
        rings: 0.06,
        spin: rng.range(0.02, 0.05),
        civColor: rng.pick([0xffcf7a, 0xffe2a0, 0xffb060]),
      },
    };
  },

  *build(v, ctx) { // los yield reparten la construcción en trozos cortos (generatePlanetPorPasos)
    const { THREE, track, rng, detail } = ctx;
    const V = v.V;
    const baja = detail.nivel === 'baja', media = detail.nivel === 'media';
    const C = (hex) => { const c = new THREE.Color(hex); if (v.hueJ) c.offsetHSL(v.hueJ, 0, 0); return c; };
    const root = new THREE.Group();
    const seed3 = new THREE.Vector3(...v.seed3);
    const NOISE = ctx.NOISE_GLSL, LIGHT = ctx.LIGHT_GLSL, CITY = ctx.CITY_GLSL;

    // ---------- ruido de valor en JS (determinista) para deformar copas ----------
    const ns = rng.int(1, 1e6);
    const h3 = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683) ^ Math.imul(ns, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    const vnoise = (x, y, z) => {
      const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
      const u = xf * xf * (3 - 2 * xf), w = yf * yf * (3 - 2 * yf), q = zf * zf * (3 - 2 * zf);
      let r = 0;
      for (let dz = 0; dz < 2; dz++) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++)
        r += (dx ? u : 1 - u) * (dy ? w : 1 - w) * (dz ? q : 1 - q) * h3(xi + dx, yi + dy, zi + dz);
      return r * 2 - 1;
    };

    // ---------- constructores de geometría ----------
    const icoCache = {};
    function icosphere(level) {
      if (icoCache[level]) return icoCache[level];
      const t = (1 + Math.sqrt(5)) / 2;
      let verts = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]
        .map(p => { const l = Math.hypot(...p); return p.map(c => c / l); });
      let faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
      for (let l = 0; l < level; l++) {
        const cache = new Map(), nf = [];
        const mid = (a, b) => {
          const k = a < b ? a + '_' + b : b + '_' + a;
          if (cache.has(k)) return cache.get(k);
          const p = verts[a].map((c, i) => (c + verts[b][i]) / 2), len = Math.hypot(...p);
          verts.push(p.map(c => c / len)); cache.set(k, verts.length - 1); return verts.length - 1;
        };
        for (const [a, b, c] of faces) { const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); nf.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
        faces = nf;
      }
      return (icoCache[level] = { verts, faces });
    }
    function normalsOf(pos, idx) {
      const nor = new Float32Array(pos.length);
      for (let i = 0; i < idx.length; i += 3) {
        const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
        const e1x = pos[b] - pos[a], e1y = pos[b + 1] - pos[a + 1], e1z = pos[b + 2] - pos[a + 2];
        const e2x = pos[c] - pos[a], e2y = pos[c + 1] - pos[a + 1], e2z = pos[c + 2] - pos[a + 2];
        const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
        for (const k of [a, b, c]) { nor[k] += nx; nor[k + 1] += ny; nor[k + 2] += nz; }
      }
      for (let i = 0; i < nor.length; i += 3) { const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l; }
      return nor;
    }
    // copa: icosfera deformada con ruido (radios rx, ry, rz)
    function blob(cx, cy, cz, rx, ry, rz, amp, freq, kind, level) {
      const { verts, faces } = icosphere(level);
      const off = rng.range(0, 100);
      const pos = [];
      for (const [x, y, z] of verts) {
        const d = 1 + amp * vnoise(x * freq + off, y * freq, z * freq - off) + amp * 0.5 * vnoise(x * freq * 2.3, y * freq * 2.3 + off, z * freq * 2.3);
        const flat = y < 0 ? 0.55 : 1; // base más plana
        pos.push(cx + x * rx * d, cy + y * ry * d * flat, cz + z * rz * d);
      }
      const idx = faces.flat();
      return { pos, idx, nor: Array.from(normalsOf(pos, idx)), kind };
    }
    // tubo a lo largo de una polilínea [[x,y,z]...] con radios
    function tube(pts, radii, rs, kind) {
      const pos = [], nor = [], idx = [];
      const n = pts.length;
      let prevN = null;
      for (let j = 0; j < n; j++) {
        const a = pts[Math.max(0, j - 1)], b = pts[Math.min(n - 1, j + 1)];
        let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
        let nx, ny, nz;
        if (!prevN) { const ref = Math.abs(ty) < 0.9 ? [0, 1, 0] : [1, 0, 0]; nx = ty * ref[2] - tz * ref[1]; ny = tz * ref[0] - tx * ref[2]; nz = tx * ref[1] - ty * ref[0]; }
        else { const d = prevN[0] * tx + prevN[1] * ty + prevN[2] * tz; nx = prevN[0] - d * tx; ny = prevN[1] - d * ty; nz = prevN[2] - d * tz; }
        const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl; prevN = [nx, ny, nz];
        const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
        for (let i = 0; i <= rs; i++) {
          const an = (i / rs) * Math.PI * 2, c = Math.cos(an), s = Math.sin(an);
          const ox = nx * c + bx * s, oy = ny * c + by * s, oz = nz * c + bz * s;
          pos.push(pts[j][0] + ox * radii[j], pts[j][1] + oy * radii[j], pts[j][2] + oz * radii[j]);
          nor.push(ox, oy, oz);
        }
      }
      for (let j = 0; j < n - 1; j++) for (let i = 0; i < rs; i++) {
        const a = j * (rs + 1) + i, b = a + rs + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
      return { pos, idx, nor, kind };
    }
    function merge(parts) {
      let nv = 0; const pos = [], nor = [], kind = [], idx = [];
      for (const p of parts) {
        for (const i of p.idx) idx.push(i + nv);
        for (let i = 0; i < p.pos.length; i++) { pos.push(p.pos[i]); nor.push(p.nor[i]); }
        for (let i = 0; i < p.pos.length / 3; i++) kind.push(p.kind);
        nv += p.pos.length / 3;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1));
      g.setIndex(idx);
      return track(g);
    }
    let RS = baja ? 5 : media ? 7 : 9, LV = baja ? 1 : 2;
    // tronco con raíces abiertas y curva suave; devuelve el punto superior
    function trunkPts(h, bendX, bendZ, segs, wob = 0) {
      const pts = [];
      for (let j = 0; j <= segs; j++) {
        const t = j / segs;
        pts.push([bendX * t * t + wob * Math.sin(t * 7.0) * t, t * h, bendZ * t * t + wob * Math.cos(t * 5.0) * t]);
      }
      return pts;
    }
    function trunkRadii(n, r0, r1, flare) { const r = []; for (let j = 0; j < n; j++) { const t = j / (n - 1); r.push((r0 + (r1 - r0) * Math.pow(t, 0.7)) * (1 + flare * Math.exp(-t * 12))); } return r; }

    // modelos de árbol (altura total ~1, base en el origen, +Y arriba)
    function model(kindOf, alt) {
      const parts = [];
      const lean = () => rng.range(-0.08, 0.08);
      if (kindOf === 'gigantes' && !alt) {
        // árbol del mundo: tronco enorme, ramas abiertas y copa de cúmulos
        const pts = trunkPts(0.62, lean(), lean(), 8, 0.012);
        parts.push(tube(pts, trunkRadii(pts.length, 0.05, 0.022, 1.7), RS, 0));
        const top = pts[pts.length - 1];
        const nb = rng.int(4, 6);
        for (let i = 0; i < nb; i++) {
          const a = (i / nb) * Math.PI * 2 + rng.range(-0.3, 0.3), L = rng.range(0.14, 0.22);
          const s0 = pts[rng.int(5, 7)];
          const end = [top[0] + Math.cos(a) * L, top[1] + rng.range(0.04, 0.14), top[2] + Math.sin(a) * L];
          parts.push(tube([s0, [(s0[0] + end[0]) / 2, (s0[1] + end[1]) / 2 + 0.04, (s0[2] + end[2]) / 2], end], [0.022, 0.016, 0.01], Math.max(4, RS - 3), 0));
        }
        const nbl = baja ? 5 : 8;
        for (let i = 0; i < nbl; i++) {
          const a = rng() * Math.PI * 2, rr = i === 0 ? 0 : rng.range(0.1, 0.24), r = i === 0 ? 0.2 : rng.range(0.11, 0.17);
          parts.push(blob(top[0] + Math.cos(a) * rr, top[1] + 0.14 + rng.range(-0.04, 0.12) - rr * 0.35, top[2] + Math.sin(a) * rr, r, r * 0.8, r, 0.3, 2.3, 1, LV));
        }
      } else if (kindOf === 'gigantes') {
        const pts = trunkPts(0.86, lean(), lean(), 8);
        parts.push(tube(pts, trunkRadii(pts.length, 0.034, 0.012, 1.6), RS, 0));
        const top = pts[pts.length - 1];
        const layers = rng.int(4, 6);
        for (let i = 0; i < layers; i++) {
          const t = i / (layers - 1);
          const r = 0.13 * (1 - t * 0.72) + 0.02;
          parts.push(blob(top[0] * (0.6 + 0.4 * t), 0.46 + t * 0.5, top[2] * (0.6 + 0.4 * t), r, r * 0.62, r, 0.28, 2.2, 1, LV));
        }
      } else if (kindOf === 'violeta') {
        // árbol drago: tronco que se abre en ramas y copa en paraguas
        const pts = trunkPts(0.55, lean(), lean(), 6);
        parts.push(tube(pts, trunkRadii(pts.length, 0.04, 0.025, 1.0), RS, 0));
        const top = pts[pts.length - 1];
        const nb = rng.int(5, 7);
        for (let i = 0; i < nb; i++) {
          const a = (i / nb) * Math.PI * 2 + rng.range(-0.3, 0.3), L = rng.range(0.18, 0.26);
          const end = [top[0] + Math.cos(a) * L, top[1] + rng.range(0.16, 0.24), top[2] + Math.sin(a) * L];
          const mid = [top[0] + Math.cos(a) * L * 0.4, top[1] + 0.13, top[2] + Math.sin(a) * L * 0.4];
          parts.push(tube([top, mid, end], [0.02, 0.014, 0.009], Math.max(4, RS - 3), 0));
        }
        parts.push(blob(top[0], top[1] + 0.27, top[2], 0.34, 0.11, 0.34, 0.22, 2.6, 1, LV));
      } else if (kindOf === 'otono' || kindOf === 'cerezos') {
        const pts = trunkPts(0.5, lean(), lean(), 6, 0.02);
        parts.push(tube(pts, trunkRadii(pts.length, 0.04, 0.02, 1.2), RS, 0));
        const top = pts[pts.length - 1];
        const nb = rng.int(3, 4);
        const crowns = [[top[0], top[1] + 0.2, top[2], 0.26]];
        for (let i = 0; i < nb; i++) {
          const a = (i / nb) * Math.PI * 2 + rng.range(-0.4, 0.4), L = rng.range(0.14, 0.22);
          const end = [top[0] + Math.cos(a) * L, top[1] + rng.range(0.1, 0.22), top[2] + Math.sin(a) * L];
          parts.push(tube([[top[0], top[1] - 0.1, top[2]], [(top[0] + end[0]) / 2, top[1] + 0.02, (top[2] + end[2]) / 2], end], [0.022, 0.015, 0.01], Math.max(4, RS - 3), 0));
          crowns.push([end[0], end[1] + 0.04, end[2], rng.range(0.15, 0.2)]);
        }
        for (const [x, y, z, r] of crowns) parts.push(blob(x, y, z, r, r * 0.8, r, 0.3, 2.4, 1, LV));
      } else if (kindOf === 'sauces') {
        const pts = trunkPts(0.56, lean(), lean(), 6, 0.015);
        parts.push(tube(pts, trunkRadii(pts.length, 0.045, 0.025, 1.3), RS, 0));
        const top = pts[pts.length - 1];
        const cy = top[1] + 0.16, R = 0.3;
        parts.push(blob(top[0], cy, top[2], R, R * 0.5, R, 0.2, 2.0, 1, LV));
        const ns2 = baja ? 14 : media ? 26 : 40;
        for (let i = 0; i < ns2; i++) {
          const a = rng() * Math.PI * 2, rr = R * rng.range(0.55, 0.98);
          const x0 = top[0] + Math.cos(a) * rr, z0 = top[2] + Math.sin(a) * rr, y0 = cy - R * 0.1;
          const len = rng.range(0.3, 0.55), out = rng.range(0.02, 0.06);
          const sp = [];
          for (let j = 0; j <= 5; j++) { const t = j / 5; sp.push([x0 + Math.cos(a) * out * Math.sin(t * 1.6), y0 - len * t, z0 + Math.sin(a) * out * Math.sin(t * 1.6)]); }
          parts.push(tube(sp, [0.006, 0.0055, 0.005, 0.0045, 0.004, 0.003], 3, 2));
        }
      } else { // bonsai
        const pts = [];
        const segs = 9, sw = rng.range(0.1, 0.16), ph = rng.range(0, 6.28);
        for (let j = 0; j <= segs; j++) { const t = j / segs; pts.push([Math.sin(t * 3.4 + ph) * sw * t, t * 0.62, Math.cos(t * 2.6 + ph) * sw * 0.7 * t]); }
        parts.push(tube(pts, trunkRadii(pts.length, 0.06, 0.026, 1.4), RS, 0));
        const nb = rng.int(3, 4);
        for (let i = 0; i < nb; i++) {
          const j = 4 + Math.floor((i / nb) * 5) + (i === nb - 1 ? 0 : 0);
          const s = pts[Math.min(segs, j)];
          const a = (i / nb) * Math.PI * 2 + rng.range(-0.5, 0.5), L = rng.range(0.16, 0.3);
          const end = [s[0] + Math.cos(a) * L, s[1] + rng.range(0.02, 0.1), s[2] + Math.sin(a) * L];
          parts.push(tube([s, [(s[0] + end[0]) / 2, s[1] + 0.06, (s[2] + end[2]) / 2], end], [0.022, 0.015, 0.01], Math.max(4, RS - 3), 0));
          parts.push(blob(end[0], end[1] + 0.035, end[2], 0.15, 0.055, 0.15, 0.25, 2.4, 1, LV));
        }
        const top = pts[segs];
        parts.push(blob(top[0], top[1] + 0.04, top[2], 0.17, 0.07, 0.17, 0.25, 2.4, 1, LV));
      }
      return merge(parts);
    }

    // ---------- colocación de los árboles ----------
    const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), tw = new THREE.Quaternion(), m4 = new THREE.Matrix4(), sc = new THREE.Vector3();
    // terreno en JS aproximado: evitamos poner árboles en el mar usando el mismo criterio que el shader no es posible,
    // así que repartimos en "bosques" (grupos) y el shader oscurece/funde el mar bajo ellos.
    const nCol = baja ? 10 : media ? 18 : 26;
    const nMed = baja ? 30 : media ? 110 : 220;
    const groves = [];
    for (let i = 0; i < 7; i++) groves.push(new THREE.Vector3(...rng.dir()));
    const tA = new THREE.Vector3(), tB = new THREE.Vector3();
    function near(c, ang) {
      tA.set(1, 0, 0); if (Math.abs(c.x) > 0.9) tA.set(0, 1, 0);
      tA.cross(c).normalize(); tB.crossVectors(c, tA);
      const a = rng() * Math.PI * 2;
      return new THREE.Vector3().copy(c).multiplyScalar(Math.cos(ang)).addScaledVector(tA, Math.sin(ang) * Math.cos(a)).addScaledVector(tB, Math.sin(ang) * Math.sin(a)).normalize();
    }
    const trees = [];
    for (let i = 0; i < nCol; i++) {
      const d = new THREE.Vector3(...rng.dir());
      const H = V.hMax * (0.42 + 0.58 * Math.pow(rng(), 0.8));
      trees.push({ d, H, colossal: true });
    }
    for (let i = 0; i < nMed; i++) {
      const g = rng.pick(groves);
      const d = rng.chance(0.9) ? near(g, 0.5 * Math.sqrt(rng())) : new THREE.Vector3(...rng.dir());
      trees.push({ d, H: rng.range(0.035, 0.1), colossal: false });
    }
    const models = []; for (const caido of [false, false, true]) { yield 'árboles'; models.push(model(V.id, caido)); }
    RS = 4; LV = 1; // los pequeños, con un modelo ligero
    for (const caido of [false, true]) { yield 'árboles'; models.push(model(V.id, caido)); }
    yield 'árboles';
    const treeVert = /* glsl */`
      attribute float aKind; attribute vec4 aVar;
      uniform float uTime; uniform vec3 uLightDir;
      varying vec3 vN; varying vec3 vWP; varying vec3 vLoc; varying float vKind; varying vec4 vVar; varying vec3 vUp; varying float vSun; varying float vElev;
      float sunVis(vec3 wp){
        vec3 c = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float R = length(modelMatrix[0].xyz);
        vec3 P = (wp - c) / R; vec3 L = normalize(uLightDir);
        float t = dot(P, L); float d = length(P - t * L);
        return t > 0.0 ? 1.0 : smoothstep(0.99, 1.04, d);
      }
      void main(){
        vec3 p = position;
        float k = max(p.y, 0.0);
        float sway = 0.012 * k * k;
        p.x += sin(uTime * 0.33 + aVar.y * 6.283) * sway;
        p.z += cos(uTime * 0.27 + aVar.y * 4.1) * sway * 0.7;
        if (aKind > 1.5) { float s = (0.55 - p.y); p.x += sin(uTime * 0.7 + aVar.y * 9.0 + p.y * 9.0) * 0.012 * s; p.z += cos(uTime * 0.6 + p.y * 7.0) * 0.01 * s; }
        vLoc = position; vKind = aKind; vVar = aVar;
        mat3 im = mat3(instanceMatrix);
        vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0);
        vWP = wp.xyz;
        vSun = sunVis(wp.xyz);
        vElev = dot(normalize(wp.xyz - (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz), normalize(uLightDir));
        vN = normalize(mat3(modelMatrix) * im * normal);
        vUp = normalize(mat3(modelMatrix) * im * vec3(0.0, 1.0, 0.0));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`;
    const treeFrag = /* glsl */`
      uniform vec3 uLightDir; uniform vec3 uLightColor; uniform float uTime;
      uniform vec3 uFol0; uniform vec3 uFol1; uniform vec3 uFol2; uniform vec3 uBark; uniform vec3 uGlow; uniform float uFruit; uniform float uStrand;
      varying vec3 vN; varying vec3 vWP; varying vec3 vLoc; varying float vKind; varying vec4 vVar; varying vec3 vUp; varying float vSun; varying float vElev;
      ${NOISE}
      ${LIGHT}
      void main(){
        vec3 N = normalize(vN); vec3 L = normalize(uLightDir); vec3 V = normalize(cameraPosition - vWP);
        float ndl = dot(N, L);
        vec3 sunC = uLightColor * clamp(vSun, 0.0, 1.0) * mix(vec3(1.0, 0.5, 0.32), vec3(1.0), smoothstep(-0.25, 0.3, vElev));
        float night = nightTerm(vUp, L);
        vec3 col; vec3 emis = vec3(0.0);
        // st: corteza; n1 y n2: follaje
        bool hojas = vKind >= 0.5 && vKind < 1.5;
        ${ctx.ruidosGLSL([['st', 'vLoc*vec3(60.0,6.0,60.0)+vVar.x*10.0', 1, '', 'vKind<0.5'], ['n1', 'vLoc*9.0+vVar.x*13.0', 1, '', 'hojas'], ['n2', 'vLoc*31.0-vVar.y*7.0', 1, '', 'hojas']])}
        if (vKind < 0.5) {
          vec3 alb = uBark * (0.75 + 0.2 * st) * (0.6 + 0.5 * smoothstep(0.0, 0.5, vLoc.y));
          col = alb * (max(ndl, 0.0) * 1.1 * sunC + vec3(0.02, 0.02, 0.03));
        } else if (vKind < 1.5) {
          vec3 alb = mix(uFol0, uFol1, smoothstep(-0.6, 0.6, n1 + (vVar.x - 0.5) * 0.9));
          alb = mix(alb, uFol2, smoothstep(0.35, 0.95, n2 * 0.5 + n1 * 0.3 + dot(N, vUp) * 0.45) * 0.55);
          float ao = 0.55 + 0.45 * smoothstep(-0.6, 0.5, dot(N, vUp));
          float wrap = max((ndl + 0.4) / 1.4, 0.0);
          float trans = pow(max(dot(-V, L), 0.0), 3.0) * (1.0 - max(ndl, 0.0)) * 0.6;
          col = alb * ao * (wrap * 1.15 * sunC + vec3(0.02, 0.025, 0.035)) + alb * trans * sunC * vec3(1.0, 1.05, 0.7);
          col += alb * fresnelTerm(N, V, 3.0) * 0.25 * wrap * sunC;
          vec3 vs = voronoi(vLoc * 22.0 + vVar.y * 31.0);
          float fruit = smoothstep(0.16, 0.05, vs.x) * step(0.72, vs.z) * uFruit;
          emis += uGlow * fruit * (0.15 + 1.4 * night) * (0.7 + 0.3 * sin(uTime * 1.3 + vs.z * 30.0));
        } else {
          float flow = 0.6 + 0.4 * sin(vLoc.y * 40.0 - uTime * 1.2 + vVar.y * 20.0);
          vec3 alb = mix(uFol1, uGlow, 0.5);
          col = alb * (max(ndl, 0.0) * 0.8 * sunC + 0.04);
          emis += uGlow * uStrand * flow * (0.12 + 1.3 * night) * smoothstep(-0.1, 0.4, vLoc.y + 0.1);
        }
        gl_FragColor = vec4(col + emis, 1.0);
        #include <colorspace_fragment>
      }`;
    const treeMat = track(new THREE.ShaderMaterial({
      vertexShader: treeVert, fragmentShader: treeFrag,
      uniforms: {
        uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime,
        uFol0: { value: C(V.fol[0]) }, uFol1: { value: C(V.fol[1]) }, uFol2: { value: C(V.fol[2]) }, uBark: { value: C(V.bark) },
        uGlow: { value: new THREE.Color(V.glow) }, uFruit: { value: V.id === 'violeta' ? 1 : V.id === 'cerezos' ? 0.25 : 0 }, uStrand: { value: 1 },
      },
    }));
    const byModel = [[], [], [], [], []];
    trees.forEach((t, i) => byModel[t.colossal ? i % 3 : 3 + i % 2].push(t));
    const crowns = []; // copas colosales: sombras y faroles
    byModel.forEach((list, mi) => {
      if (!list.length) return;
      const im = track(new THREE.InstancedMesh(models[mi], treeMat, list.length));
      const va = new Float32Array(list.length * 4);
      list.forEach((t, i) => {
        q.setFromUnitVectors(up, t.d); tw.setFromAxisAngle(up, rng() * Math.PI * 2); q.multiply(tw);
        const wfac = t.colossal ? rng.range(0.85, 1.25) : rng.range(0.9, 1.5);
        sc.set(t.H * wfac, t.H, t.H * wfac);
        m4.compose(t.d.clone().multiplyScalar(0.995), q, sc);
        im.setMatrixAt(i, m4);
        va.set([rng(), rng(), 0, 0], i * 4);
        if (t.colossal) {
          const ch = V.id === 'gigantes' ? (mi === 2 ? 0.72 : 0.8) : V.id === 'violeta' ? 0.82 : V.id === 'bonsai' ? 0.62 : V.id === 'sauces' ? 0.72 : 0.72;
          const cr = V.id === 'gigantes' ? (mi === 2 ? 0.12 : 0.33) : V.id === 'violeta' ? 0.32 : V.id === 'bonsai' ? 0.3 : V.id === 'sauces' ? 0.32 : 0.36;
          crowns.push({ d: t.d, h: t.H * ch, r: t.H * cr * wfac });
        }
      });
      models[mi].setAttribute('aVar', new THREE.InstancedBufferAttribute(va, 4));
      im.instanceMatrix.needsUpdate = true;
      im.frustumCulled = false;
      im.name = 'arboles';
      root.add(im);
    });

    // ---------- superficie ----------
    const NT = 24;
    const treeU = [];
    for (let i = 0; i < NT; i++) {
      const c = crowns[i];
      if (c) treeU.push(new THREE.Vector4(c.d.x * (1 + c.h), c.d.y * (1 + c.h), c.d.z * (1 + c.h), c.r));
      else treeU.push(new THREE.Vector4(0, 0, 0, 0));
    }
    const surfVert = /* glsl */`
      uniform vec3 uLightDir;
      varying vec3 vObj; varying vec3 vNormalV; varying vec3 vViewPos; varying vec3 vWorldPos; varying vec3 vWorldN; varying vec3 vLobj;
      void main(){
        vObj = position;
        vNormalV = normalize(normalMatrix * normal);
        mat3 m = mat3(modelMatrix);
        vWorldN = normalize(m * normal);
        vLobj = normalize(vec3(dot(m[0], uLightDir), dot(m[1], uLightDir), dot(m[2], uLightDir)));
        vec4 w = modelMatrix * vec4(position, 1.0); vWorldPos = w.xyz;
        vec4 mv = viewMatrix * w; vViewPos = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`;
    const surfFrag = /* glsl */`
      uniform vec3 uLightDir; uniform vec3 uLightColor; uniform float uTime;
      uniform vec3 uSeed; uniform float uSea;
      uniform vec3 uB0; uniform vec3 uB1; uniform vec3 uB2; uniform vec3 uF1; uniform vec3 uF2; uniform vec3 uRock; uniform vec3 uM0; uniform vec3 uM1;
      uniform vec3 uGlow; uniform float uFire; uniform float uSnow; uniform float uMonte;
      uniform vec4 uTrees[${NT}]; uniform vec4 uGroves[7];
      uniform float uCiv; uniform vec3 uCivColor;
      varying vec3 vObj; varying vec3 vNormalV; varying vec3 vViewPos; varying vec3 vWorldPos; varying vec3 vWorldN; varying vec3 vLobj;
      ${NOISE}
      ${LIGHT}
      ${CITY}
      vec3 bumpN(vec3 pos, vec3 N, float h){
        vec3 dpx = dFdx(pos), dpy = dFdy(pos);
        float dhx = dFdx(h), dhy = dFdy(h);
        vec3 r1 = cross(dpy, N), r2 = cross(N, dpx);
        float det = dot(dpx, r1);
        vec3 g = sign(det) * (dhx * r1 + dhy * r2);
        return normalize(abs(det) * N - g);
      }
      void main(){
        vec3 n = normalize(vObj);
        vec3 p = n * 1.5 + uSeed;
        vec3 w = vec3(0.0);
        // h: relieve; pra: praderas; mon: borde de los montes; rio: ríos; roc: tono de la roca; ciu: dónde hay ciudades
        ${ctx.ruidosGLSL([['w.x', 'p*1.1'], ['w.y', 'p*1.1+vec3(4.1,2.2,7.3)'], ['w.z', 'p*1.1+vec3(8.5,6.6,1.9)'], ['h', 'p*1.4+w*0.4', 'OCT'], ['pra', 'p*2.3-w'], ['mon', 'n*9.0+w', 1, '', 'uMonte<=0.5'],
          ['rio', 'n*3.2+w*1.2+uSeed*0.3'], ['roc', 'n*18.0+w'], ['ciu', 'n*2.6+uSeed*0.2', 1, '', 'uCiv>0.5']])}
        h = h * 0.5 + 0.5;
        // los bosques (y los gigantes) siempre tienen tierra debajo
        for (int i = 0; i < 7; i++) { float d = acos(clamp(dot(n, uGroves[i].xyz), -1.0, 1.0)); h += 0.14 * smoothstep(uGroves[i].w, uGroves[i].w * 0.25, d); }
        for (int i = 0; i < ${NT}; i++) { if (uTrees[i].w <= 0.0) continue; float d = length(n - normalize(uTrees[i].xyz)); h = max(h, mix(h, uSea + 0.06, smoothstep(uTrees[i].w * 1.6, uTrees[i].w * 0.6, d))); }
        float land = smoothstep(uSea - 0.005, uSea + 0.012, h);
        float hl = clamp((h - uSea) / (1.0 - uSea), 0.0, 1.0);
        // copas apretadas: celdas de voronoi como árboles vistos desde arriba
        ${ctx.celdasGLSL([['vc', 'n*46.0+w*0.6'], ['vc2', 'n*13.0+w*0.8+5.0']])}
        float crown = 1.0 - smoothstep(0.0, 0.9, vc.x);
        float clump = 1.0 - smoothstep(0.1, 0.95, vc2.x);
        float meadow = smoothstep(0.55, 0.75, pra * 0.5 + 0.5);
        float mount = smoothstep(uMonte, uMonte + 0.2, hl + 0.12 * mon);
        float river = smoothstep(0.965, 0.995, 1.0 - abs(rio)) * land * (1.0 - mount) * smoothstep(0.02, 0.12, hl);

        vec3 forest = mix(uB0, uB1, crown * 0.7 + clump * 0.3);
        forest = mix(forest, uF1, smoothstep(0.55, 1.0, crown) * 0.35 * (0.5 + vc.z));
        forest = mix(forest, uF2, smoothstep(0.8, 1.0, crown) * step(0.78, vc.z) * 0.45);
        forest = mix(forest, uB2, meadow * 0.55);
        vec3 alb = mix(forest, uRock * (0.85 + 0.25 * roc), mount * 0.8);
        alb = mix(alb, vec3(0.93, 0.95, 1.0), smoothstep(0.85, 0.95, hl) * uSnow);
        float beach = smoothstep(0.035, 0.0, h - uSea) * land;
        alb = mix(alb, mix(uB2, vec3(0.85, 0.8, 0.65), 0.5), beach * 0.6);
        alb = mix(alb, uM1 * 0.8, river * 0.85);
        float depth = smoothstep(uSea, uSea - 0.18, h);
        vec3 sea = mix(uM1, uM0, depth);
        alb = mix(sea, alb, land);

        // sombras de las copas colosales (en espacio objeto)
        vec3 Lo = normalize(vLobj);
        float sh = 0.0;
        for (int i = 0; i < ${NT}; i++) {
          vec4 T = uTrees[i];
          if (T.w <= 0.0) continue;
          vec3 d = T.xyz - n;
          float t = dot(d, Lo);
          if (t <= 0.0) continue;
          float perp = length(d - t * Lo);
          sh = max(sh, smoothstep(T.w * 1.05, T.w * 0.55, perp) * smoothstep(0.0, 0.05, t));
        }

        vec3 Nw = normalize(vWorldN);
        float bh = (clump * 0.003 + mount * smoothstep(0.62, 1.0, hl) * 0.012 + crown * 0.0008) * land;
        vec3 N = bumpN(vWorldPos, Nw, bh);
        vec3 L = normalize(uLightDir);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndl = dot(N, L);
        float diff = max(ndl, 0.0) * (1.0 - 0.7 * sh);
        float night = nightTerm(Nw, L);
        vec3 col = alb * (diff * uLightColor * 1.15 + vec3(0.012, 0.014, 0.022));
        // agua: brillo especular y fresnel
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(Nw, H), 0.0), 110.0) * 0.6 + pow(max(dot(Nw, H), 0.0), 14.0) * 0.045;
        col += (1.0 - land) * spec * uLightColor * step(0.0, dot(Nw, L)) * (1.0 - sh);
        col += (1.0 - land) * fresnelTerm(Nw, V, 5.0) * 0.08 * uM1 * max(dot(Nw, L) + 0.3, 0.0);
        // noche: luciérnagas y bioluminiscencia del bosque
        float ff = smoothstep(0.05, 0.0, vc.x) * step(0.93, vc.z) * land * (1.0 - mount);
        col += uGlow * ff * night * uFire * (0.6 + 0.4 * sin(uTime * 2.0 + vc.z * 50.0));
        col += uGlow * 0.012 * land * (1.0 - mount) * night * uFire;
        if (uCiv > 0.5) {
          float cl = smoothstep(0.5, 0.72, ciu * 0.5 + 0.5), c = 0.0;
          for (int j = uMxCero; j < 2; j++) { if (j == 1 && uCiv < 2.5) break; c += civLights(n, j == 0 ? min(uCiv, 2.0) : uCiv, uSeed * 0.07) * (j == 0 ? 0.25 + 0.75 * cl : 0.25 * cl); }
          c *= land;
          float canopy = smoothstep(0.08, 0.0, vc2.x) * step(0.6, vc2.z) * step(1.5, uCiv) * land;
          col += uCivColor * (c * 0.5 + canopy * 0.22) * night * 1.2;
        }
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`;
    const surfMat = track(new THREE.ShaderMaterial({
      vertexShader: surfVert, fragmentShader: surfFrag,
      defines: { OCT: detail.oct },
      uniforms: {
        uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime,
        uSeed: { value: seed3 }, uSea: { value: 0.5 - (0.36 - V.mar) * 0.9 - 0.02 },
        uB0: { value: C(V.bosque[0]) }, uB1: { value: C(V.bosque[1]) }, uB2: { value: C(V.bosque[2]) },
        uF1: { value: C(V.fol[1]) }, uF2: { value: C(V.fol[2]) }, uRock: { value: C(V.roca) },
        uM0: { value: C(V.mar0) }, uM1: { value: C(V.mar1) }, uGlow: { value: new THREE.Color(V.glow) },
        uFire: { value: V.id === 'violeta' || V.id === 'sauces' ? 1.3 : 0.7 }, uSnow: { value: V.id === 'otono' || V.id === 'cerezos' ? 0.2 : 0.8 }, uMonte: { value: V.monte ?? 0.62 },
        uTrees: { value: treeU }, uGroves: { value: groves.map(g => new THREE.Vector4(g.x, g.y, g.z, 0.62)) }, uCiv: { value: v.civ }, uCivColor: { value: new THREE.Color(v.civColor) },
      },
    }));
    const surfGeo = track(new THREE.SphereGeometry(1, detail.seg, Math.max(16, detail.seg / 2)));
    const mesh = new THREE.Mesh(surfGeo, surfMat);
    mesh.name = 'superficie';
    root.add(mesh);

    // ---------- nubes (las copas colosales las atraviesan) ----------
    let clouds = null;
    if (!baja || V.nubes > 0.5) {
      const cloudFrag = /* glsl */`
        uniform vec3 uLightDir; uniform vec3 uLightColor; uniform float uTime; uniform vec3 uSeed; uniform float uCover; uniform vec3 uTint;
        varying vec3 vObj; varying vec3 vNormalV; varying vec3 vViewPos; varying vec3 vWorldPos; varying vec3 vWorldN;
        ${NOISE}
        ${LIGHT}
        void main(){
          vec3 n = normalize(vObj);
          vec3 p = n * 2.2 + uSeed * 0.5 + vec3(uTime * 0.004, 0.0, 0.0);
          ${ctx.ruidosGLSL([['wx', 'p*0.7'], ['wy', 'p*0.7+3.0'], ['ba', 'vec3(n.y*6.0,0.0,uSeed.x)'], ['c', 'p+0.5*vec3(wx,wy,0.0)', 'COCT']])}
          c = c * 0.5 + 0.5;
          float band = 0.8 + 0.2 * ba;
          float th = 0.62 - uCover * 0.4;
          float a = smoothstep(th, th + 0.16, c * band);
          vec3 N = normalize(vWorldN); vec3 L = normalize(uLightDir);
          float ndl = dot(N, L);
          float lit = smoothstep(-0.15, 0.6, ndl);
          vec3 col = mix(uTint * 0.35, vec3(1.0), 0.55 + 0.45 * smoothstep(0.4, 0.9, c)) * (lit * uLightColor + 0.015);
          col += uLightColor * vec3(1.0, 0.75, 0.6) * 0.12 * smoothstep(0.25, 0.0, abs(ndl)) ;
          gl_FragColor = vec4(col, a * 0.88);
          #include <colorspace_fragment>
        }`;
      const cMat = track(new THREE.ShaderMaterial({
        vertexShader: ctx.SPHERE_VERT, fragmentShader: cloudFrag, transparent: true, depthWrite: false,
        defines: { COCT: Math.min(5, detail.oct) },
        uniforms: { uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime, uSeed: { value: seed3 }, uCover: { value: V.nubes }, uTint: { value: new THREE.Color(V.atmo) } },
      }));
      const cGeo = track(new THREE.SphereGeometry(1.028, Math.max(24, detail.seg * 0.75), Math.max(12, detail.seg * 0.375)));
      clouds = new THREE.Mesh(cGeo, cMat);
      clouds.name = 'nubes';
      clouds.renderOrder = 2;
      root.add(clouds);
    }

    // ---------- partículas: polen, pétalos, hojas, semillas, motas ----------
    const uPx = { value: 300 };
    const v2 = new THREE.Vector2();
    let hooked = false;
    const ptsVert = /* glsl */`
      attribute vec3 aAxis; attribute vec4 aPar;
      uniform float uTime; uniform vec3 uLightDir; uniform float uPx; uniform float uDrift; uniform float uDay;
      varying float vA; varying float vMix; varying float vRot;
      vec3 rotA(vec3 v, vec3 k, float a){ return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - cos(a)); }
      void main(){
        vec3 p = rotA(position, normalize(aAxis), uTime * aPar.x * uDrift);
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vec3 c = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float l = dot(normalize(wp.xyz - c), normalize(uLightDir));
        float day = smoothstep(-0.2, 0.25, l);
        vA = mix(1.0, uDay, day) * (0.7 + 0.3 * sin(uTime * 1.1 + aPar.y * 30.0));
        vMix = aPar.w; vRot = aPar.y * 6.283 + uTime * aPar.x * 20.0;
        vec4 mv = viewMatrix * wp;
        float sz = aPar.z * projectionMatrix[1][1] * uPx / -mv.z;
        vA *= clamp(sz / 1.5, 0.0, 1.0) * clamp(sz / 0.75, 0.0, 1.0);
        gl_PointSize = max(sz, 1.5);
        gl_Position = projectionMatrix * mv;
      }`;
    const ptsFrag = /* glsl */`
      uniform vec3 uColA; uniform vec3 uColB; uniform float uShape; uniform vec3 uLightColor;
      varying float vA; varying float vMix; varying float vRot;
      void main(){
        vec2 d = gl_PointCoord - 0.5;
        float a;
        if (uShape > 0.5) { // pétalo/hoja: elipse girada
          float cs = cos(vRot), sn = sin(vRot);
          vec2 r = vec2(cs * d.x - sn * d.y, sn * d.x + cs * d.y);
          a = smoothstep(0.5, 0.3, length(r * vec2(1.0, 2.2)));
        } else a = pow(max(1.0 - length(d) * 2.0, 0.0), 1.8);
        vec3 c = mix(uColA, uColB, vMix);
        gl_FragColor = vec4(c * mix(uLightColor, vec3(1.0), 0.5), a * vA);
        #include <colorspace_fragment>
      }`;
    function points(list, o) {
      const n = list.length; if (!n) return;
      const pos = new Float32Array(n * 3), ax = new Float32Array(n * 3), par = new Float32Array(n * 4);
      list.forEach((it, i) => { pos.set(it.p, i * 3); ax.set(it.ax, i * 3); par.set(it.par, i * 4); });
      const g = track(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('aAxis', new THREE.BufferAttribute(ax, 3));
      g.setAttribute('aPar', new THREE.BufferAttribute(par, 4));
      const m = track(new THREE.ShaderMaterial({
        vertexShader: ptsVert, fragmentShader: ptsFrag, transparent: true, depthWrite: false,
        blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending,
        uniforms: { uTime: ctx.uTime, uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uPx, uDrift: { value: o.drift }, uDay: { value: o.day },
          uColA: { value: new THREE.Color(o.a) }, uColB: { value: new THREE.Color(o.b) }, uShape: { value: o.shape || 0 } },
      }));
      const pts = new THREE.Points(g, m);
      pts.frustumCulled = false; pts.renderOrder = o.order || 4;
      if (!hooked) { hooked = true; pts.onBeforeRender = (r) => { r.getDrawingBufferSize(v2); uPx.value = v2.y * 0.5; }; }
      root.add(pts);
    }
    const shapeLeaf = V.id === 'cerezos' || V.id === 'otono';
    const glowy = V.id === 'violeta' || V.id === 'sauces';
    const nP = baja ? 180 : media ? 500 : 900;
    const pl = [];
    for (let i = 0; i < nP; i++) {
      const d = rng.dir(), r = 1.02 + Math.pow(rng(), 1.6) * (V.hMax * 0.9);
      pl.push({ p: [d[0] * r, d[1] * r, d[2] * r], ax: rng.dir(), par: [rng.range(0.004, 0.016) * rng.sign(), rng(), shapeLeaf ? rng.range(0.008, 0.016) : rng.range(0.004, 0.009), rng()] });
    }
    points(pl, { drift: 1, day: glowy ? 0.35 : 1.0, a: V.part[0], b: V.part[1], shape: shapeLeaf ? 1 : 0, add: glowy, order: 5 });

    // luciérnagas alrededor de las copas colosales (solo se ven de noche)
    {
      const ff = [];
      const per = baja ? 6 : media ? 12 : 20;
      for (const c of crowns) for (let j = 0; j < per; j++) {
        const dd = near(c.d, c.r * rng.range(0.0, 1.5));
        const r = 1 + c.h * rng.range(0.2, 1.15);
        ff.push({ p: [dd.x * r, dd.y * r, dd.z * r], ax: [dd.x, dd.y, dd.z], par: [rng.range(0.05, 0.2) * rng.sign(), rng(), rng.range(0.009, 0.016), rng()] });
      }
      points(ff, { drift: 0.15, day: 0.0, a: V.glow, b: 0xffffff, add: true, order: 6 });
    }
    // faroles en las copas colosales (civilización)
    if (v.civ >= 2) {
      const lan = [];
      const per = v.civ >= 4 ? 14 : v.civ >= 3 ? 9 : 5;
      for (const c of crowns) for (let j = 0; j < per; j++) {
        const dd = near(c.d, (c.r * rng.range(0.1, 1.0)));
        const r = 1 + c.h * rng.range(0.7, 1.08);
        lan.push({ p: [dd.x * r, dd.y * r, dd.z * r], ax: [0, 1, 0], par: [0, rng(), rng.range(0.006, 0.011), rng() * 0.5] });
      }
      points(lan, { drift: 0, day: 0.15, a: v.civColor, b: 0xffffff, add: true, order: 6 });
    }

    return {
      root, mesh,
      update(dt) { if (clouds) clouds.rotation.y += dt * 0.006; },
    };
  },
};
