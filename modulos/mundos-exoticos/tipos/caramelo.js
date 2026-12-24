// Mundo caramelo · equipo D (rarezas cósmicas)
// Caramelo duro con remolinos de colores (espiral de piruleta o jaspeado), muy brillante y translúcido en el
// terminador, casquetes de glaseado con goterones en relieve, virutas de colores en 3D (InstancedMesh, algunas
// fosforescentes de noche), nubes de algodón de azúcar o pompas de chicle según la variante.
// Subvariantes: Piruleta, Caramelo jaspeado, Algodón de azúcar, Regaliz y Chicle.
export default {
  id: 'caramelo',
  nombre: 'Mundo caramelo',
  familia: 'cosmico',
  zonas: ['habitable'],
  peso: 6,
  descripcionCorta: 'Caramelo duro con remolinos de colores, virutas y casquetes de glaseado que gotean.',
  epitetos: ['Dulce', 'de Azúcar', 'Glaseado', 'de Menta', 'Acaramelado', 'de Fresa', 'Confitado', 'Pegajoso'],
  radioKm: [2500, 8000],
  lunas: [0, 4],
  lunaPesos: { helada: 4, cristal: 3, exotica: 2, rocosa: 1 },
  civilizacion: [34, 14, 18, 18, 10, 6],

  spec(rng, base) {
    const col = base.col;
    const variante = rng.weighted([['piruleta', 3], ['jaspeado', 3], ['algodon', 2.5], ['regaliz', 1.5], ['chicle', 2]]);
    const NOMBRE = { piruleta: 'Piruleta', jaspeado: 'Caramelo jaspeado', algodon: 'Algodón de azúcar', regaliz: 'Regaliz', chicle: 'Chicle' };
    const civW = [34, 14, 18, 18, 10, 6];
    const civNivel = rng.weighted(civW.map((w, i) => [i, w]));

    // ---------- Paletas (de 2 a 6 bandas) ----------
    const W = col(0.1, 0.35, 0.93);
    const PAL = {
      fresa: { n: 'fresa y nata', c: [col(0.97, 0.75, 0.62), W, col(0.0, 0.8, 0.5), W] },
      menta: { n: 'menta fresca', c: [col(0.42, 0.55, 0.62), W, col(0.47, 0.6, 0.45), col(0.4, 0.4, 0.82)] },
      citrico: { n: 'limón y naranja', c: [col(0.14, 0.85, 0.6), col(0.07, 0.9, 0.58), W, col(0.11, 0.9, 0.7)] },
      lavanda: { n: 'lavanda y uva', c: [col(0.76, 0.5, 0.7), col(0.8, 0.55, 0.5), col(0.9, 0.55, 0.78), W] },
      arcoiris: { n: 'arcoíris', c: [col(0.98, 0.75, 0.62), col(0.08, 0.85, 0.62), col(0.15, 0.85, 0.65), col(0.38, 0.55, 0.6), col(0.56, 0.6, 0.62), col(0.77, 0.5, 0.66)] },
      cereza: { n: 'cereza y cielo', c: [col(0.99, 0.8, 0.5), W, col(0.55, 0.65, 0.68), W] },
      uva: { n: 'uva y mora', c: [col(0.8, 0.6, 0.45), col(0.86, 0.55, 0.65), col(0.74, 0.45, 0.78)] },
      melocoton: { n: 'melocotón', c: [col(0.06, 0.75, 0.72), col(0.02, 0.6, 0.8), W, col(0.09, 0.8, 0.62)] },
    };
    let pal;
    if (variante === 'algodon') {
      pal = rng.pick([
        { n: 'algodón rosa', c: [col(0.94, 0.8, 0.6), col(0.55, 0.75, 0.58), col(0.86, 0.7, 0.66)] },
        { n: 'algodón celeste', c: [col(0.56, 0.8, 0.58), col(0.95, 0.75, 0.64), col(0.5, 0.6, 0.72)] },
        { n: 'algodón lila', c: [col(0.78, 0.65, 0.6), col(0.9, 0.75, 0.64), col(0.62, 0.6, 0.64)] },
        { n: 'algodón de mango', c: [col(0.09, 0.9, 0.6), col(0.95, 0.75, 0.64), col(0.14, 0.85, 0.66)] },
      ]);
    } else if (variante === 'regaliz') {
      const NEG = col(0.95, 0.15, 0.05);
      pal = rng.pick([
        { n: 'regaliz rojo y negro', c: [NEG, col(0.99, 0.85, 0.42)] },
        { n: 'regaliz de fresa', c: [col(0.98, 0.85, 0.42), col(0.97, 0.8, 0.3)] },
        { n: 'regaliz y coco', c: [NEG, col(0.1, 0.2, 0.9), NEG, col(0.95, 0.75, 0.65)] },
        { n: 'regaliz de mora', c: [NEG, col(0.82, 0.6, 0.4)] },
      ]);
    } else if (variante === 'chicle') {
      pal = rng.pick([
        { n: 'chicle de fresa', c: [col(0.94, 0.7, 0.72), col(0.96, 0.75, 0.65), col(0.92, 0.6, 0.8)] },
        { n: 'chicle de tutti frutti', c: [col(0.94, 0.7, 0.72), col(0.55, 0.6, 0.75), col(0.96, 0.75, 0.66)] },
        { n: 'chicle de uva', c: [col(0.8, 0.5, 0.7), col(0.85, 0.55, 0.62), col(0.76, 0.45, 0.78)] },
        { n: 'chicle de menta', c: [col(0.45, 0.5, 0.72), col(0.5, 0.55, 0.65), col(0.42, 0.45, 0.8)] },
      ]);
    } else {
      const k = rng.weighted([['fresa', 3], ['menta', 2], ['citrico', 2], ['lavanda', 3], ['arcoiris', 2], ['cereza', 2], ['uva', 1.5], ['melocoton', 1.5]]);
      pal = PAL[k];
    }
    const cols = pal.c.slice();
    while (cols.length < 6) cols.push(cols[cols.length % pal.c.length]);

    const icingProb = { piruleta: 0.75, jaspeado: 0.8, algodon: 0.35, regaliz: 0.45, chicle: 0.3 }[variante];
    const icing = rng.chance(icingProb);
    const ICE = [
      { n: 'nata', c: col(0.1, 0.3, 0.93) }, { n: 'fresa', c: col(0.95, 0.65, 0.82) }, { n: 'chocolate', c: col(0.06, 0.45, 0.22) },
      { n: 'limón', c: col(0.15, 0.75, 0.82) }, { n: 'violeta', c: col(0.78, 0.5, 0.82) }, { n: 'menta', c: col(0.42, 0.45, 0.82) },
    ];
    const ice = variante === 'regaliz' ? rng.pick([ICE[0], ICE[1]]) : rng.weighted(ICE.map((x, i) => [x, [5, 3, 2, 2, 2.5, 2][i]]));

    const ax = rng.chance(0.5) ? [0, 1, 0] : (() => { const a = rng.range(0, Math.PI * 2), e = rng.range(-0.35, 0.35); return [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)]; })();
    const sprinkleCols = variante === 'regaliz'
      ? [col(0.95, 0.7, 0.8), col(0.14, 0.85, 0.65), col(0.55, 0.6, 0.72), col(0.1, 0.2, 0.92)]
      : [col(0.97, 0.8, 0.6), col(0.14, 0.9, 0.6), col(0.56, 0.75, 0.58), col(0.38, 0.65, 0.5), col(0.78, 0.6, 0.62), col(0.07, 0.9, 0.6), col(0.1, 0.2, 0.95)];

    // remolinos (centros de espiral): en piruleta muchos y fuertes, para que siempre se vea alguno
    const nSw = variante === 'piruleta' ? rng.int(3, 5) : variante === 'jaspeado' ? rng.int(2, 4) : variante === 'regaliz' ? 0 : rng.int(1, 3);
    const swirls = [];
    const lon0 = rng.range(0, Math.PI * 2);
    for (let i = 0; i < 5; i++) {
      if (i >= nSw) { swirls.push([0, 1, 0, 0, 0.3]); continue; }
      const lon = lon0 + (i / nSw) * Math.PI * 2 + rng.range(-0.4, 0.4);
      const lat = rng.range(-0.55, 0.55);
      const st = variante === 'piruleta' ? rng.range(7, 11) * rng.sign() : rng.range(2.5, 5) * rng.sign();
      swirls.push([Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon), st, variante === 'piruleta' ? rng.range(0.16, 0.26) : rng.range(0.2, 0.4)]);
    }
    const visual = {
      variante,
      cols, ncols: pal.c.length,
      swirls,
      axis: ax,
      arms: variante === 'regaliz' ? rng.int(3, 6) : rng.int(2, 4),
      twist: variante === 'regaliz' ? rng.range(5, 9) * rng.sign() : rng.range(3, 7),
      freq: variante === 'piruleta' ? rng.range(2.6, 3.8) : variante === 'chicle' || variante === 'algodon' ? rng.range(1.0, 1.8) : rng.range(1.4, 2.4),
      warp: variante === 'jaspeado' ? rng.range(0.45, 0.75) : variante === 'piruleta' ? 0.06 : rng.range(0.4, 0.7),
      soft: variante === 'algodon' ? 0.55 : variante === 'chicle' ? 0.4 : 0.03,
      lines: variante === 'piruleta' ? rng.range(0.4, 1) : 0,
      icing, iceCol: ice.c,
      capN: rng.range(0.6, 0.78), capS: rng.range(0.66, 0.84),
      dripN: rng.int(9, 15), dripL: rng.range(0.18, 0.36), iceSeed: rng.range(0, 50),
      shin: variante === 'chicle' ? rng.range(25, 45) : variante === 'algodon' ? 30 : rng.range(90, 160),
      specI: variante === 'chicle' ? 0.45 : variante === 'algodon' ? 0.35 : rng.range(0.9, 1.3),
      sss: variante === 'regaliz' ? 0.15 : variante === 'chicle' ? 0.35 : rng.range(0.4, 0.6),
      glitter: variante === 'chicle' || variante === 'algodon' ? 0.6 : 0.25,
      ridges: variante === 'regaliz' ? 1 : 0,
      sprinkles: variante !== 'algodon' && variante !== 'chicle',
      sprinkleCols,
      glowFrac: rng.range(0.15, 0.35),
      clouds: variante === 'algodon' ? { cover: 1, scale: rng.range(4.0, 6.0) } : null,
      bubbles: variante === 'chicle' ? rng.int(16, 26) : 0,
      patches: [0, 1, 2, 3, 4, 5].map(() => rng.dir()),
      seedOff: [rng.range(-30, 30), rng.range(-30, 30), rng.range(-30, 30)],
      atmo: { color: variante === 'regaliz' ? col(0.98, 0.5, 0.6) : col(rng.pick([0.93, 0.55, 0.85, 0.08]), 0.6, 0.78), strength: 0.5, shell: 1.1 },
      rings: 0.3,
      ringHue: rng.pick([0.93, 0.55, 0.13, 0.8]),
      spin: rng.range(0.04, 0.09),
      civColor: col(rng.pick([0.1, 0.13, 0.95, 0.05]), 0.9, 0.66),
    };

    // ---------- Textos ----------
    const meta = {
      temperatura: Math.round(rng.range(12, 34)),
      gravedad: +rng.range(0.55, 1.05).toFixed(2),
      duracionDia: +rng.range(14, 40).toFixed(1),
      habitabilidad: rng.int(35, 70),
      radioKm: Math.round(rng.range(2500, 8000)),
      atmosfera: rng.pick(['de azúcar glas en suspensión y vapor de vainilla', 'dulzona, con trazas de canela', 'de aire templado que huele a feria', 'de nitrógeno y aroma de algodón de azúcar']),
      civilizacion: civNivel,
      descripcion: [
        'Visto desde órbita, {nombre} brilla como un caramelo recién desenvuelto: remolinos de colores que nadie ha conseguido contar sin marearse.',
        'Sus casquetes polares son de glaseado y gotean despacio hacia el ecuador; un goterón tarda unos tres siglos en llegar abajo.',
        'Las colinas de {lugar} están cubiertas de virutas de colores del tamaño de autobuses. Los geólogos de la nave se niegan a llamarlas «virutas» en los informes, pero todos lo hacen.',
        'La superficie es tan lisa y brillante que el sol se refleja en ella como en el escaparate de una confitería.',
        'Huele a vainilla hasta en órbita. El ordenador de a bordo insiste en que eso es imposible y, aun así, pidió una pausa para merendar.',
        'Llueve azúcar glas en primavera y caramelo líquido en verano; los inviernos son de menta.',
        'Hay quien dice que es el planeta que imaginó una niña muy decidida, y que el universo, por no discutir, lo hizo de verdad.',
      ],
      lugares: ['la Espiral de Fresa', 'el Glaciar de Nata', 'las Colinas de Regaliz', 'el Mar de Almíbar', 'la Llanura de Virutas', 'el Goterón Mayor', 'la Bahía de Menta'],
      leyendas: [
        'En {lugar} hay un caramelo del tamaño de una montaña que nadie se ha atrevido a desenvolver.',
        'Cuentan que el primer explorador se quedó pegado a la superficie y decidió que, total, tampoco tenía prisa.',
        'Cada mil años el planeta completa una vuelta de su espiral, y se celebra el Gran Remolino con una partida de cartas que dura una semana.',
        'Una nave de reparto aterrizó por error en {lugar} con un cargamento de cepillos de dientes. Hoy son el souvenir más vendido del planeta.',
        'Se dice que en {lugar} hay una fuente de chocolate caliente custodiada por un dragón de mazapán muy amable.',
      ],
      civFrases: [
        'Sus ciudades son de pan de jengibre y sus farolas, de caramelo de limón; de noche, el planeta entero parece un escaparate en fiestas.',
        'Construyen con bloques de turrón y discuten amistosamente el reparto de las virutas, como en un juego de mesa con demasiadas reglas.',
        'En {lugar} hay una confitería tan grande que tiene su propio código postal y su propio clima.',
        'La moneda local son los caramelos de menta, lo que provoca una inflación deliciosa cada vez que alguien tiene antojo.',
        'Los niños de {nombre} aprenden a leer con letras de galleta; los más aplicados se comen las vocales al final de la clase.',
      ],
      civDescripcion: [
        'Nadie vive aquí. Solo hormigas, y son muy discretas.',
        'Restos de casitas de jengibre medio derretidas.',
        'Aldeas de turrón con chimeneas que huelen a canela.',
        'Ciudades de pan de jengibre con farolas de caramelo de limón.',
        'Satélites con forma de caramelo envuelto y una estación-confitería.',
        'Han convertido una luna entera en un bombón. Nadie se atreve a preguntar.',
      ],
      extras: {
        Variante: NOMBRE[variante],
        'Sabor dominante': pal.n,
        ...(icing ? { 'Glaseado polar': `${ice.n}, ${rng.int(2, 9)} km de grosor` } : {}),
        Brillo: `albedo ${rng.range(0.62, 0.9).toFixed(2)}`,
      },
    };

    // ---------- Superficie ----------
    const SUELO = { piruleta: 'caramelo duro', jaspeado: 'caramelo jaspeado', algodon: 'algodón de azúcar', regaliz: 'regaliz', chicle: 'chicle' };
    const BIOMAS = {
      piruleta: ['llanura en espiral', 'campo de virutas', 'glaciar de glaseado'],
      jaspeado: ['llanura de caramelo pulido', 'vetas de colores', 'glaciar de glaseado'],
      algodon: ['colinas de algodón', 'nubes al alcance de la mano', 'valle pastel'],
      regaliz: ['cordilleras trenzadas', 'cañones de regaliz', 'salinas de azúcar'],
      chicle: ['pantano de chicle', 'campo de pompas', 'colinas elásticas'],
    };
    const estructuras = ['torres de pan de jengibre', 'cúpulas de turrón', 'arcos de caramelo de limón'];
    const paleta = cols.slice(0, Math.max(3, pal.c.length)).slice(0, 5);
    if (icing) paleta.push(ice.c);
    meta.superficie = {
      caminable: true,
      plataforma: null,
      suelo: SUELO[variante],
      paleta: paleta.slice(0, 6),
      rugosidad: variante === 'regaliz' ? 0.55 : variante === 'algodon' ? 0.35 : 0.2,
      relieve: variante === 'regaliz' ? 0.5 : variante === 'chicle' ? 0.35 : 0.3,
      biomas: BIOMAS[variante],
      liquido: rng.chance(0.6) ? { tipo: rng.pick(['almíbar', 'caramelo líquido', 'sirope de fresa']), color: rng.pick([col(0.08, 0.85, 0.45), col(0.97, 0.75, 0.45)]), nivel: 0.25 } : null,
      cielo: { dia: col(rng.pick([0.55, 0.93, 0.8]), 0.55, 0.78), horizonte: col(0.95, 0.6, 0.85), noche: col(0.78, 0.4, 0.08), estrellasDeDia: false },
      niebla: { color: col(0.93, 0.5, 0.88), densidad: variante === 'algodon' ? 0.45 : 0.2 },
      luzAmbiente: col(0.9, 0.4, 0.55),
      emisivo: variante === 'algodon' ? null : { color: sprinkleCols[1], intensidad: 0.3 },
      flora: variante === 'regaliz' ? ['juncos de regaliz', 'arbustos de gominola'] : ['árboles de algodón de azúcar', 'flores de piruleta gigantes', 'juncos de bastón de caramelo'],
      rocas: (variante === 'chicle' ? ['cúpulas de chicle', 'bloques de azúcar'] : ['bloques de azúcar', 'agujas de viruta gigante', 'cantos de caramelo']).concat(civNivel >= 2 ? estructuras.slice(0, 2) : []),
      particulas: variante === 'chicle' ? ['pompas de chicle', 'nieve de azúcar glas'] : ['nieve de azúcar glas', 'destellos de azúcar'],
      clima: variante === 'algodon' ? ['niebla de algodón', 'brisa con olor a vainilla'] : ['brisa con olor a vainilla'],
      sonido: ['crujido de azúcar', 'campanillas de feria'],
      fauna: variante === 'chicle' ? ['pastadores de gominola', 'mariposas de azúcar'] : ['mariposas de azúcar', 'pastadores de gominola', 'gusanos de goma'],
      vida: +rng.range(0.35, 0.6).toFixed(2),
      civEstructuras: estructuras,
    };
    return { meta, visual };
  },

  *build(v, ctx) { // los yield reparten la construcción en trozos cortos (generatePlanetPorPasos)
    const { THREE } = ctx;
    const nivel = ctx.detail.nivel;
    const seg = ctx.detail.seg;
    const rng = ctx.rng;
    const root = new THREE.Group();
    const C = (hex) => new THREE.Color(hex);
    const uSeed = { value: new THREE.Vector3(...v.seedOff) };
    const VAR = { piruleta: 0, jaspeado: 1, algodon: 2, regaliz: 3, chicle: 4 }[v.variante];
    const axis = new THREE.Vector3(...v.axis).normalize();
    const b1 = new THREE.Vector3(0, 1, 0).cross(axis);
    if (b1.lengthSq() < 1e-4) b1.set(1, 0, 0); else b1.normalize();
    const b2 = axis.clone().cross(b1).normalize();

    // ---- Glaseado: misma función en JS (para colocar virutas) y en GLSL ----
    const fr = (x) => x - Math.floor(x);
    const hash13 = (x, y, z) => {
      let px = fr(x * 0.1031), py = fr(y * 0.1031), pz = fr(z * 0.1031);
      const d = px * (pz + 31.32) + py * (py + 31.32) + pz * (px + 31.32);
      px += d; py += d; pz += d;
      return fr((px + py) * pz);
    };
    const capD = (nx, ny, nz, yy, capY, hemi) => {
      const th = Math.atan2(nz, nx);
      const rr = Math.sqrt(Math.max(1 - yy * yy, 1e-4));
      const wob = 0.025 * Math.sin(th * 3 + v.iceSeed) + 0.015 * Math.sin(th * 7 + v.iceSeed * 2.3);
      const cap = (capY + wob - yy) / rr;
      const u = (th + Math.PI) / (2 * Math.PI) * v.dripN;
      const ci = ((Math.floor(u) % v.dripN) + v.dripN) % v.dripN;
      const fu = fr(u) - 0.5;
      const hL = hash13(ci, hemi, v.iceSeed), hW = hash13(ci + 17, hemi * 3, v.iceSeed), hX = hash13(ci + 31, hemi * 5, v.iceSeed);
      const cellW = 2 * Math.PI * rr / v.dripN;
      const w = cellW * (0.1 + 0.12 * hW);
      const dx = (fu - (hX - 0.5) * 0.3) * cellW;
      const L = v.dripL * (0.15 + 0.85 * hL * hL);
      const Y = (yy - (capY + wob - L)) / rr, Lt = L / rr;
      const d1 = Math.hypot(dx, Y - Math.min(Math.max(Y, 0), Lt)) - w;
      const d2 = Math.hypot(dx, Y - w * 0.8) - w * 1.35;
      const drip = Math.min(d1, d2);
      const k = 0.03, h = Math.max(k - Math.abs(cap - drip), 0) / k;
      return Math.min(cap, drip) - h * h * k * 0.25;
    };
    const icingD = (x, y, z) => Math.min(capD(x, y, z, y, v.capN, 0), capD(x, y, z, -y, v.capS, 1));

    const VERT = /* glsl */`
      varying vec3 vObj;varying vec3 vLobj;varying vec3 vCobj;varying vec3 vWorldN;
      uniform vec3 uLightDir;
      void main(){
        vObj=position;
        vWorldN=normalize(mat3(modelMatrix)*normal);
        mat3 R=mat3(modelMatrix);
        vLobj=normalize(vec3(dot(R[0],uLightDir),dot(R[1],uLightDir),dot(R[2],uLightDir)));
        vec3 d=cameraPosition-modelMatrix[3].xyz;
        vCobj=vec3(dot(R[0],d),dot(R[1],d),dot(R[2],d))/dot(R[0],R[0]);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }`;

    const ICING_GLSL = /* glsl */`
      float sminK(float a,float b,float k){float h=max(k-abs(a-b),0.0)/k;return min(a,b)-h*h*k*0.25;}
      float capD(vec3 n,float yy,float capY,float hemi){
        float th=atan(n.z,n.x+1e-7);
        float rr=sqrt(max(1.0-yy*yy,1e-4));
        float wob=0.025*sin(th*3.0+uIceSeed)+0.015*sin(th*7.0+uIceSeed*2.3);
        float cap=(capY+wob-yy)/rr;
        float u=(th+PI)/(2.0*PI)*uDripN;
        float ci=mod(floor(u),uDripN);
        float fu=fract(u)-0.5;
        float hL=hash13(vec3(ci,hemi,uIceSeed));
        float hW=hash13(vec3(ci+17.0,hemi*3.0,uIceSeed));
        float hX=hash13(vec3(ci+31.0,hemi*5.0,uIceSeed));
        float cellW=2.0*PI*rr/uDripN;
        float w=cellW*(0.1+0.12*hW);
        float dx=(fu-(hX-0.5)*0.3)*cellW;
        float L=uDripL*(0.15+0.85*hL*hL);
        float Y=(yy-(capY+wob-L))/rr;float Lt=L/rr;
        float d1=length(vec2(dx,Y-clamp(Y,0.0,Lt)))-w;
        float d2=length(vec2(dx,Y-w*0.8))-w*1.35;
        return sminK(cap,min(d1,d2),0.03);
      }
      float icingD(vec3 n){float d=1e9;for(int j=uMxCero;j<2;j++)d=min(d,capD(n,j==0?n.y:-n.y,j==0?uCapN:uCapS,float(j)));return d;}
    `;

    const FRAG = /* glsl */`
      #define PI 3.14159265
      uniform vec3 uLightColor;uniform float uTime;uniform vec3 uSeed;
      uniform vec3 uC0;uniform vec3 uC1;uniform vec3 uC2;uniform vec3 uC3;uniform vec3 uC4;uniform vec3 uC5;uniform float uNC;
      uniform float uVar;uniform vec3 uAxis;uniform vec3 uAxB1;uniform vec3 uAxB2;
      uniform float uArms;uniform float uTwist;uniform float uFreq;uniform float uWarp;uniform float uSoft;uniform float uLines;
      uniform float uIcing;uniform vec3 uIceCol;uniform float uCapN;uniform float uCapS;uniform float uDripN;uniform float uDripL;uniform float uIceSeed;
      uniform float uShin;uniform float uSpecI;uniform float uSSS;uniform float uGlitter;uniform float uRidges;
      uniform float uCiv;uniform vec3 uCivColor;uniform vec4 uSw[5];uniform float uSwR[5];
      varying vec3 vObj;varying vec3 vLobj;varying vec3 vCobj;varying vec3 vWorldN;
      ${ctx.NOISE_GLSL}
      ${ctx.CITY_GLSL}
      ${ICING_GLSL}
      vec3 rotAx(vec3 v,vec3 k,float a){float c=cos(a),s=sin(a);return v*c+cross(k,v)*s+k*dot(k,v)*(1.0-c);}
      vec3 swirl(vec3 n){
        for(int i=0;i<5;i++){
          vec4 sw=uSw[i];
          if(abs(sw.w)>0.0){float k=1.0-dot(n,sw.xyz);n=rotAx(n,sw.xyz,sw.w*exp(-k/uSwR[i]));}
        }
        return n;
      }
      vec3 pal(float i){i=mod(i,uNC);return i<0.5?uC0:i<1.5?uC1:i<2.5?uC2:i<3.5?uC3:i<4.5?uC4:uC5;}
      float stripeS(vec3 n){
        bool rayas=uVar<0.5,trenza=uVar>2.5&&uVar<3.5,vetas=!rayas&&!trenza;
        vec3 m=trenza?n:swirl(n),q=m*1.1+uSeed,w=vec3(0.0);
        ${ctx.ruidosGLSL([['s1', 'm*2.0+uSeed', 1, '', '!vetas'], ['w.x', 'q', 1, '', 'vetas'], ['w.y', 'q+vec3(5.2,1.3,2.8)', 1, '', 'vetas'], ['w.z', 'q+vec3(1.7,9.2,4.1)', 1, '', 'vetas'], ['s2', '(m+w*uWarp)*1.6+uSeed.zxy', 2, '', 'vetas']])}
        if(rayas)return dot(m,uAxis)*uFreq+s1*0.06;
        if(trenza)return atan(n.z,n.x+1e-7)/(2.0*PI)*uArms+n.y*uTwist+s1*0.08;
        return dot(m+w*uWarp,uAxis)*uFreq+s2*uWarp*1.6;
      }
      void main(){
        vec3 n=normalize(vObj);
        vec3 L=normalize(vLobj);
        vec3 V=normalize(vCobj-vObj);
        vec3 N=n;
        // remolinos
        float s=stripeS(n);
        float idx=floor(s);float f=fract(s);
        float aa=min(fwidth(s)*1.5+uSoft,0.95);
        vec3 base=mix(pal(idx),pal(idx+1.0),smoothstep(1.0-aa,1.0,f));
        if(uVar>1.5&&uVar<2.5){base=mix(vec3(dot(base,vec3(0.333))),base,1.6)*0.72;}
        if(uLines>0.0){float ln=smoothstep(0.035+fwidth(s),0.0,f)+smoothstep(0.965-fwidth(s),1.0,f);base=mix(base,vec3(1.0,0.97,0.95),ln*0.8*uLines);}
        // regaliz: trenzado en relieve
        if(uRidges>0.5){
          float g=-sin(2.0*PI*s*2.0);
          vec3 gth=vec3(-n.z,0.0,n.x)/max(n.x*n.x+n.z*n.z,1e-3);
          vec3 gy=vec3(0.0,1.0,0.0)-n*n.y;
          vec3 gs=gth*uArms/(2.0*PI)+gy*uTwist;
          N=normalize(n+gs*g*0.035);
          base*=0.75+0.25*(0.5+0.5*cos(2.0*PI*s*2.0));
        }
        // glaseado con goterones
        float ice=0.0;
        if(uIcing>0.5){
          float e=0.004;
          vec3 t1=normalize(cross(n,abs(n.y)<0.99?vec3(0.0,1.0,0.0):vec3(1.0,0.0,0.0)));
          vec3 t2=cross(n,t1);
          vec3 q=vec3(0.0); // altura del glaseado aquí y a un paso hacia cada lado
          for(int j=uMxCero;j<3;j++){float a=icingD(j==0?n:normalize(n+(j==1?t1:t2)*e));if(j==0)q.x=a;else if(j==1)q.y=a;else q.z=a;}
          float d=q.x,gx=(q.y-d)/e,gz=(q.z-d)/e;
          float px=fwidth(d)+0.002;
          ice=smoothstep(px,-px,d);
          float bev=smoothstep(-0.035,0.0,d)*ice;
          N=normalize(mix(N,n,ice)+(t1*gx+t2*gz)*bev*0.9);
          float shadowOut=(1.0-ice)*exp(-max(d,0.0)/0.012)*0.35;
          base=mix(base*(1.0-shadowOut),uIceCol,ice);
        }
        float NL=dot(N,L);
        float diff=max(NL,0.0);
        float wrap=max((NL+uSSS)/(1.0+uSSS),0.0);
        vec3 H=normalize(L+V);
        float NH=max(dot(N,H),0.0);
        float shin=mix(uShin,24.0,ice);
        float spec=pow(max(NH,0.0),shin)*mix(uSpecI,0.35,ice)*step(0.0,NL);
        float sheen=pow(max(NH,0.0),max(shin*0.08,3.0))*0.12*diff;
        float fres=pow(max(1.0-max(dot(N,V),0.0),0.0),5.0);
        vec3 lit=base*mix(diff,wrap,0.55)*uLightColor;
        // caramelo translúcido: el terminador se tiñe de color saturado
        vec3 sat=base*base*1.6;
        lit+=sat*uSSS*smoothstep(-0.35,0.05,NL)*smoothstep(0.4,0.0,NL)*uLightColor*0.55*(1.0-ice);
        // azúcar que centellea
        float gl=step(0.985,hash13(floor(n*420.0+uSeed)))*pow(max(NH,0.0),8.0)*diff;
        lit+=uLightColor*(spec+sheen)+uLightColor*gl*(uGlitter+ice*0.8)*1.4;
        lit+=fres*vec3(0.32,0.28,0.42)*0.35*(0.25+0.75*diff);
        lit+=base*0.03;
        // pueblos de jengibre
        if(uCiv>0.5){
          float night=1.0-smoothstep(-0.12,0.12,dot(n,L));
          lit+=uCivColor*civLights(n,uCiv,uSeed)*night*1.25;
        }
        gl_FragColor=vec4(lit,1.0);
        #include <colorspace_fragment>
      }`;

    const cs = v.cols.map(C);
    const surfMat = ctx.track(new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      uniforms: {
        uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime, uSeed,
        uC0: { value: cs[0] }, uC1: { value: cs[1] }, uC2: { value: cs[2] }, uC3: { value: cs[3] }, uC4: { value: cs[4] }, uC5: { value: cs[5] }, uNC: { value: v.ncols },
        uVar: { value: VAR }, uAxis: { value: axis }, uAxB1: { value: b1 }, uAxB2: { value: b2 },
        uArms: { value: v.arms }, uTwist: { value: v.twist }, uFreq: { value: v.freq }, uWarp: { value: v.warp }, uSoft: { value: v.soft }, uLines: { value: v.lines },
        uIcing: { value: v.icing ? 1 : 0 }, uIceCol: { value: C(v.iceCol) }, uCapN: { value: v.capN }, uCapS: { value: v.capS },
        uDripN: { value: v.dripN }, uDripL: { value: v.dripL }, uIceSeed: { value: v.iceSeed },
        uShin: { value: v.shin }, uSpecI: { value: v.specI }, uSSS: { value: v.sss }, uGlitter: { value: v.glitter }, uRidges: { value: v.ridges },
        uCiv: { value: v.civ || 0 }, uCivColor: { value: C(v.civColor) },
        uSw: { value: v.swirls.map(w => new THREE.Vector4(w[0], w[1], w[2], w[3])) }, uSwR: { value: v.swirls.map(w => w[4]) },
      },
      extensions: { derivatives: true },
    }));
    const surf = new THREE.Mesh(ctx.track(new THREE.SphereGeometry(1, seg, Math.max(16, seg / 2))), surfMat);
    surf.name = 'caramelo';
    root.add(surf);

    // ---- Virutas 3D (InstancedMesh). Sobre todo encima del glaseado, como en un buen dónut ----
    if (v.sprinkles) {
      const N = nivel === 'alta' ? 1500 : nivel === 'media' ? 800 : 220;
      const capG = ctx.track(new THREE.CapsuleGeometry(0.0085, 0.034, 2, nivel === 'baja' ? 4 : 6));
      const glow = new Float32Array(N);
      const SPR_VERT = /* glsl */`
        attribute float aGlow;
        varying vec3 vN;varying vec3 vW;varying vec3 vCol;varying float vGlow;
        void main(){
          vec4 w=modelMatrix*instanceMatrix*vec4(position,1.0);
          vW=w.xyz;
          vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
          vCol=instanceColor;vGlow=aGlow;
          gl_Position=projectionMatrix*viewMatrix*w;
        }`;
      const SPR_FRAG = /* glsl */`
        uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;
        varying vec3 vN;varying vec3 vW;varying vec3 vCol;varying float vGlow;
        void main(){
          vec3 N=normalize(vN);vec3 L=normalize(uLightDir);vec3 V=normalize(cameraPosition-vW);
          float d=max(dot(N,L),0.0);
          vec3 H=normalize(L+V);
          vec3 c=vCol*(d*0.9+0.05)*uLightColor+uLightColor*pow(max(dot(N,H),0.0),60.0)*0.8*step(0.0,dot(N,L));
          // ¿de noche? las fosforescentes brillan (la normal del planeta ~ dirección radial de la viruta)
          vec3 up=normalize(vW-(modelMatrix0()));
          c+=vCol*vGlow*1.4*(0.75+0.25*sin(uTime*1.3+vW.x*40.0));
          gl_FragColor=vec4(c,1.0);
          #include <colorspace_fragment>
        }`;
      // (la función modelMatrix0 no existe en fragment; se sustituye abajo por un uniform del centro)
      const sprFrag = SPR_FRAG
        .replace('vec3 up=normalize(vW-(modelMatrix0()));\n', '')
        .replace('c+=vCol*vGlow*1.4', 'float night=1.0-smoothstep(-0.15,0.1,dot(normalize(vW-uCenter),L));c+=vCol*vGlow*1.4*night')
        .replace('uniform vec3 uLightDir;', 'uniform vec3 uLightDir;uniform vec3 uCenter;');
      const uCenter = { value: new THREE.Vector3() };
      const sprMat = ctx.track(new THREE.ShaderMaterial({
        vertexShader: SPR_VERT, fragmentShader: sprFrag,
        uniforms: { uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime, uCenter },
      }));
      const inst = ctx.track(new THREE.InstancedMesh(capG, sprMat, N));
      const m4 = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), P = new THREE.Vector3();
      const tmpC = new THREE.Color();
      let placed = 0, tries = 0;
      while (placed < N && tries < N * 30) {
        if (++tries % 400 === 0) yield 'fideos';
        const d = rng.dir();
        const onIce = v.icing && icingD(d[0], d[1], d[2]) < -0.004;
        let near = 0;
        for (const pc of v.patches) near = Math.max(near, d[0] * pc[0] + d[1] * pc[1] + d[2] * pc[2]);
        const inPatch = near > 0.93 - 0.05 * rng();
        if (!(onIce ? rng() < 0.9 : inPatch ? rng() < (v.icing ? 0.25 : 0.9) : rng() < 0.012)) continue;
        Z.set(d[0], d[1], d[2]);
        const a = rng.range(0, Math.PI * 2);
        const t1 = new THREE.Vector3(0, 1, 0).cross(Z);
        if (t1.lengthSq() < 1e-6) t1.set(1, 0, 0); else t1.normalize();
        const t2 = Z.clone().cross(t1);
        Y.copy(t1).multiplyScalar(Math.cos(a)).addScaledVector(t2, Math.sin(a));
        X.copy(Y).cross(Z);
        const sc = rng.range(0.8, 1.25);
        m4.makeBasis(X.multiplyScalar(sc), Y.multiplyScalar(sc), Z.clone().multiplyScalar(sc));
        P.copy(Z).multiplyScalar(onIce ? 1.004 : 1.001);
        m4.setPosition(P);
        inst.setMatrixAt(placed, m4);
        inst.setColorAt(placed, tmpC.set(rng.pick(v.sprinkleCols)));
        glow[placed] = rng() < v.glowFrac ? 1 : 0;
        placed++;
      }
      inst.count = placed;
      capG.setAttribute('aGlow', new THREE.InstancedBufferAttribute(glow, 1));
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.name = 'virutas';
      inst.onBeforeRender = () => { inst.getWorldPosition(uCenter.value); };
      root.add(inst);
    }

    // ---- Nubes de algodón de azúcar (cáscara desplazada en vértice: silueta esponjosa) ----
    if (v.clouds) {
      const CL_COMMON = /* glsl */`
        uniform float uTime;uniform vec3 uSeed;uniform float uCover;uniform float uScale;
        ${ctx.NOISE_GLSL}
        // bolas de algodón: celdas de Voronoi redondeadas en dos escalas (relieve convexo, como coliflor)
        float puff(vec3 p,int oct){
          vec3 q=p*uScale+uSeed+vec3(uTime*0.004,0.0,-uTime*0.002);
          vec3 w=vec3(0.0);
          ${ctx.ruidosGLSL([['w.x', 'p*1.7+uSeed'], ['w.y', 'p*1.7+uSeed.yzx+4.0'], ['w.z', 'p*1.7+uSeed.zxy+8.0']])}
          q+=w*0.55;
          ${ctx.celdasGLSL([['v1', 'q'], ['v2', 'q*2.3+7.3', 'oct>1']])}
          float h=1.0-pow(abs(min(v1.x*1.15,1.0)),2.0);
          if(oct>1){h=h*0.6+(1.0-pow(abs(min(v2.x*1.15,1.0)),2.0))*0.4;}
          return h;
        }`;
      const CL_VERT = /* glsl */`
        uniform vec3 uLightDir;
        ${CL_COMMON}
        varying vec3 vObj;varying vec3 vLobj;varying vec3 vCobj;
        void main(){
          vec3 n=normalize(position);
          float d=puff(n,1);
          vec3 p=position*(1.0+d*0.045);
          vObj=p;
          mat3 R=mat3(modelMatrix);
          vLobj=normalize(vec3(dot(R[0],uLightDir),dot(R[1],uLightDir),dot(R[2],uLightDir)));
          vec3 dc=cameraPosition-modelMatrix[3].xyz;
          vCobj=vec3(dot(R[0],dc),dot(R[1],dc),dot(R[2],dc))/dot(R[0],R[0]);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);
        }`;
      const CL_FRAG = /* glsl */`
        uniform vec3 uLightColor;uniform vec3 uC0;uniform vec3 uC1;uniform vec3 uC2;uniform float uCiv;uniform vec3 uCivColor;
        ${CL_COMMON}
        ${ctx.CITY_GLSL}
        varying vec3 vObj;varying vec3 vLobj;varying vec3 vCobj;
        void main(){
          vec3 n=normalize(vObj);
          vec3 L=normalize(vLobj);
          vec3 V=normalize(vCobj-vObj);
          vec3 t1=normalize(cross(n,abs(n.y)<0.99?vec3(0.0,1.0,0.0):vec3(1.0,0.0,0.0)));
          vec3 t2=cross(n,t1);
          float e=0.006,d=0.0,dx=0.0,dz=0.0;
          for(int j=uMxCero;j<3;j++){float h=puff(j==0?n:normalize(n+(j==1?t1:t2)*e),OCT);if(j==0)d=h;else if(j==1)dx=h-d;else dz=h-d;}
          vec3 N=normalize(n-(t1*dx+t2*dz)*(0.9/e)*0.045);
          float NL=dot(N,L);
          float nl0=dot(n,L);
          float wrap=max((NL+0.45)/1.45,0.0)*smoothstep(-0.3,0.15,nl0);
          float ao=0.62+0.38*d;
          ${ctx.ruidosGLSL([['k1', 'n*1.7+uSeed.zxy'], ['k2', 'n*4.0+uSeed']])}
          float k=k1*0.5+0.5+k2*0.12;
          vec3 c=mix(mix(uC0,uC1,smoothstep(0.38,0.48,k)),uC2,smoothstep(0.64,0.74,k));
          vec3 col=c*wrap*ao*uLightColor;
          // translucidez del azúcar hilado: bordes encendidos y contraluz
          float rim=pow(max(1.0-max(dot(n,V),0.0),0.0),2.2);
          col+=mix(c,vec3(1.0),0.4)*uLightColor*rim*smoothstep(-0.2,0.5,nl0)*0.5;
          col+=c*uLightColor*pow(max(dot(-V,L),0.0),4.0)*rim*1.2;
          col+=uLightColor*step(0.992,hash13(floor(n*380.0)))*pow(max(dot(N,normalize(L+V)),0.0),12.0)*smoothstep(0.0,0.3,nl0)*1.2;
          col+=c*0.012;
          float night=1.0-smoothstep(-0.12,0.12,nl0);
          if(uCiv>0.5){col+=uCivColor*civLights(n*0.75,uCiv,uSeed)*night*(0.6-0.3*d);}
          gl_FragColor=vec4(col,1.0);
          #include <colorspace_fragment>
        }`;
      const cloudMat = ctx.track(new THREE.ShaderMaterial({
        vertexShader: CL_VERT, fragmentShader: CL_FRAG,
        defines: { OCT: ctx.detail.nivel === 'baja' ? 1 : 2 },
        uniforms: {
          uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime, uSeed,
          uCover: { value: v.clouds.cover }, uScale: { value: v.clouds.scale },
          uC0: { value: cs[0] }, uC1: { value: cs[1] }, uC2: { value: cs[2] },
          uCiv: { value: v.civ || 0 }, uCivColor: { value: C(v.civColor) },
        },
        transparent: true, depthWrite: false,
      }));
      const cl = new THREE.Mesh(ctx.track(new THREE.SphereGeometry(1.02, seg, Math.max(16, seg / 2))), cloudMat);
      cl.renderOrder = 1;
      cl.name = 'algodon';
      root.add(cl);
    }

    // ---- Pompas de chicle (cúpulas translúcidas) ----
    if (v.bubbles > 0) {
      const NB = nivel === 'baja' ? Math.ceil(v.bubbles / 2) : v.bubbles;
      const bs = nivel === 'baja' ? 12 : 24;
      const bGeo = ctx.track(new THREE.SphereGeometry(1, bs, bs / 2));
      const B_VERT = /* glsl */`
        varying vec3 vN;varying vec3 vW;varying vec3 vC;
        void main(){
          vec4 w=modelMatrix*instanceMatrix*vec4(position,1.0);
          vW=w.xyz;
          vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
          vC=(modelMatrix*instanceMatrix*vec4(0.0,0.0,0.0,1.0)).xyz;
          gl_Position=projectionMatrix*viewMatrix*w;
        }`;
      const B_FRAG = /* glsl */`
        uniform vec3 uLightDir;uniform vec3 uLightColor;uniform vec3 uCol;uniform float uTime;
        varying vec3 vN;varying vec3 vW;varying vec3 vC;
        void main(){
          vec3 N=normalize(vN);vec3 L=normalize(uLightDir);vec3 V=normalize(cameraPosition-vW);
          float ndv=max(dot(N,V),0.0);
          float d=max(dot(N,L),0.0);
          vec3 H=normalize(L+V);
          float spec=pow(max(dot(N,H),0.0),90.0)*step(0.0,dot(N,L));
          float fres=pow(max(1.0-ndv,0.0),2.5);
          float back=pow(max(dot(-V,L),0.0),2.0);
          vec3 c=uCol*(0.35+0.65*d)*uLightColor*0.8+uLightColor*spec*1.2;
          c+=uCol*uLightColor*back*0.5;
          c+=mix(uCol,vec3(1.0),0.5)*fres*0.5*(0.3+0.7*d);
          float a=clamp(0.38+fres*0.55+spec,0.0,1.0);
          gl_FragColor=vec4(c,a);
          #include <colorspace_fragment>
        }`;
      const bMat = ctx.track(new THREE.ShaderMaterial({
        vertexShader: B_VERT, fragmentShader: B_FRAG,
        uniforms: { uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime, uCol: { value: cs[1].clone().lerp(new THREE.Color(1, 0.8, 0.9), 0.25) } },
        transparent: true, depthWrite: false,
      }));
      const bi = ctx.track(new THREE.InstancedMesh(bGeo, bMat, NB));
      const m4 = new THREE.Matrix4();
      for (let i = 0; i < NB; i++) {
        const d = rng.dir();
        const r = Math.pow(rng(), 2.0) * 0.17 + 0.045;
        m4.makeScale(r, r, r);
        m4.setPosition(d[0] * (1 + r * 0.3), d[1] * (1 + r * 0.3), d[2] * (1 + r * 0.3));
        bi.setMatrixAt(i, m4);
      }
      bi.instanceMatrix.needsUpdate = true;
      bi.renderOrder = 2;
      bi.name = 'pompas';
      root.add(bi);
    }

    return { root, mesh: surf };
  },
};
