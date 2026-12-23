// Mundo de la grieta · equipo D (rarezas cósmicas)
// Un planeta entreabierto: una grieta dentada deja ver otro universo dentro (estrellas, nebulosa y un planeta
// pequeño que se calculan con la dirección de la mirada, así que hay paralaje de verdad, como en una ventana).
// Las paredes del corte se trazan con un raymarching corto dentro de la corteza; alrededor hay losas levantadas,
// fragmentos que flotan, una cortina de luz y motas que suben o caen despacio.
// Subvariantes: violeta, dorada, verde del vacío, roja y «cosida» (planeta de retales con puntadas de luz y aguja).
// Formas: tajo, relámpago, estrella, ojo entreabierto, monda de naranja, sonrisa y ese.
// La forma del borde es una función analítica compartida entre GLSL (senda) y JS (evalSenda).
export default {
  id: 'grieta',
  nombre: 'Mundo de la grieta',
  familia: 'cosmico',
  zonas: ['interior', 'habitable', 'exterior'],
  peso: 6,
  descripcionCorta: 'Un planeta entreabierto por el que se asoma, con toda tranquilidad, otro universo.',
  epitetos: ['Entreabierto', 'del Otro Lado', 'de la Rendija', 'Descosido', 'de la Costura', 'Asomado', 'de Dos Cielos', 'del Borde'],
  radioKm: [3500, 11000],
  lunas: [0, 4],
  lunaPesos: { rocosa: 4, exotica: 4, cristal: 2, helada: 2 },
  civilizacion: [34, 16, 16, 16, 11, 7],

  spec(rng, base) {
    const hsl = base.hsl;
    const VARS = {
      violeta: {
        nombre: 'Grieta violeta', atmos: ['fina, con un resplandor lila que no viene del sol', 'de argón y luz prestada', 'templada, con olor a tormenta y a libro viejo'],
        temp: [-60, 20], pals: [
          { n: 'basalto y lavanda', roca: [0x17122a, 0x4a3f68, 0xa99ccb], mar: 0x1b1548, luz: 0xa04dff, neb: [0x0a0530, 0x6420d8, 0xff78dc, 0x36c4ff], atmo: 0x9a78ff, civ: 0xffcb82 },
          { n: 'marfil y ciruela', roca: [0x3d2b3c, 0xa08698, 0xeee2e2], mar: 0x3a1a4a, luz: 0xc646ff, neb: [0x16042e, 0xa026c0, 0xffb0c4, 0x5a78ff], atmo: 0xc79aff, civ: 0xffe0a0 },
          { n: 'índigo helado', roca: [0x101632, 0x33427a, 0x9db0e6], mar: 0x0c1c5a, luz: 0x7a62ff, neb: [0x040828, 0x3a38e0, 0xa8d8ff, 0xff66c8], atmo: 0x7f8cff, civ: 0xffc070 },
        ],
      },
      dorada: {
        nombre: 'Grieta dorada', atmos: ['seca y dorada, con polvo que brilla al contraluz', 'cálida, con olor a cera y a madera', 'de polvo de ámbar en suspensión'],
        temp: [5, 60], pals: [
          { n: 'arena y miel', roca: [0x3a2415, 0x9a6a3c, 0xe8c994], mar: 0x1d5a5c, luz: 0xffa024, neb: [0x240a04, 0xd2640e, 0xfff0a8, 0x2fc0b0], atmo: 0xffcf8a, civ: 0x9ff0ff },
          { n: 'pizarra y oro', roca: [0x14161c, 0x3c4450, 0x9aa2ac], mar: 0x10243c, luz: 0xffb63a, neb: [0x1c0a02, 0xc8780c, 0xffe9b8, 0x6a70ff], atmo: 0xc8b48c, civ: 0xffdf9a },
          { n: 'salvia y ámbar', roca: [0x262b1c, 0x6c7850, 0xc9cfa0], mar: 0x1c4a44, luz: 0xff9a2e, neb: [0x200806, 0xb8500e, 0xffdf90, 0xff6a9a], atmo: 0xe0d090, civ: 0xffe6b0 },
        ],
      },
      verde: {
        nombre: 'Verde del vacío', atmos: ['quieta y mentolada', 'de helio verde, muy educada', 'fría, con un zumbido apenas audible'],
        temp: [-120, -10], pals: [
          { n: 'pizarra y jade', roca: [0x0e1a1a, 0x31504c, 0x8fb8a8], mar: 0x0a3038, luz: 0x2fffa0, neb: [0x01100e, 0x0a8a62, 0xd0ffc8, 0x8a58ff], atmo: 0x66e8b8, civ: 0xffd68a },
          { n: 'ceniza y lima', roca: [0x1c1c1a, 0x55564e, 0xbdbfb0], mar: 0x1c3428, luz: 0x9cff3a, neb: [0x061004, 0x3f9a18, 0xf4ffb0, 0x28c8ff], atmo: 0xa8d890, civ: 0xffe0a0 },
          { n: 'turquesa hondo', roca: [0x0a1822, 0x24506a, 0x86c4d4], mar: 0x063848, luz: 0x22f0d8, neb: [0x000c18, 0x0878a0, 0xb8fff0, 0xff70c0], atmo: 0x58d0e0, civ: 0xffc68a },
        ],
      },
      roja: {
        nombre: 'Grieta roja', atmos: ['tibia, con olor a chimenea apagada', 'de dióxido de carbono y buen humor', 'espesa y rojiza, muy fotogénica'],
        temp: [-20, 90], pals: [
          { n: 'carbón y brasa', roca: [0x171213, 0x4a3632, 0xa08478], mar: 0x2c0c10, luz: 0xff3a20, neb: [0x180208, 0xb00e2c, 0xffb870, 0x4470ff], atmo: 0xff8a6a, civ: 0xffe2a8 },
          { n: 'nieve y grana', roca: [0x5c6c80, 0xb4c2d2, 0xf2f6fc], mar: 0x24486c, luz: 0xff2a48, neb: [0x1a0210, 0xc8104c, 0xffc0a0, 0x7a50ff], atmo: 0xb8d0f0, civ: 0xffd08a },
          { n: 'teja y noche', roca: [0x26121a, 0x7c3c34, 0xd09a7c], mar: 0x1c1838, luz: 0xff4a3a, neb: [0x0c0414, 0x8c1450, 0xff9a70, 0x40d0e0], atmo: 0xf09a80, civ: 0xaef0ff },
        ],
      },
      cosida: {
        nombre: 'Grieta cosida', atmos: ['suave, con olor a ropa recién planchada', 'mullida, de nitrógeno y pelusa en suspensión', 'templada, como debajo de una manta'],
        temp: [8, 28], pals: [
          { n: 'merienda', tela: [0xe8a0a8, 0xf4e2c8, 0x9cc4d8, 0xf0c078, 0xb8a4dc], luz: 0xffc64a, neb: [0x0a0c34, 0x5a3cc0, 0xffa8d0, 0x60d8ff], atmo: 0xffd9e4, civ: 0xffd890 },
          { n: 'noche de cuentos', tela: [0x5a5aa8, 0x8a78c8, 0x2e3a78, 0xd8b0d8, 0x4a86b0], luz: 0xffdf80, neb: [0x08042c, 0x7a28c0, 0xffb090, 0x58b0ff], atmo: 0xb0a0ff, civ: 0xffe0a0 },
          { n: 'huerto', tela: [0x8cb070, 0xe6d49a, 0xd88860, 0x5c8c7c, 0xf0e8d0], luz: 0x9cf6ff, neb: [0x04102c, 0x1a68b0, 0xd0ffd8, 0xff88c8], atmo: 0xd8f0c8, civ: 0xffc878 },
          { n: 'lana lavanda', tela: [0xb090d8, 0xe4d4f4, 0x7c60b4, 0xf0a8c8, 0x98b8e8], luz: 0xff8ae0, neb: [0x0c0530, 0x4a34c8, 0xffc8f0, 0x50e0e0], atmo: 0xe0c8ff, civ: 0xfff0b0 },
        ],
      },
    };
    const vk = rng.weighted([['violeta', 30], ['dorada', 20], ['verde', 17], ['roja', 17], ['cosida', 22]]);
    const V = VARS[vk], pal = rng.pick(V.pals), cosida = vk === 'cosida';
    const forma = rng.weighted({
      violeta: [['tajo', 2.6], ['rayo', 2.6], ['ojo', 2.4], ['boquete', 2.4], ['estrella', 2], ['monda', 1.6]],
      dorada: [['tajo', 2], ['rayo', 1.6], ['ojo', 2.2], ['boquete', 2.2], ['estrella', 2.6], ['monda', 2.4]],
      verde: [['tajo', 2], ['rayo', 2.4], ['ojo', 2.2], ['boquete', 2.2], ['estrella', 1.4], ['monda', 2.6]],
      roja: [['tajo', 2.4], ['rayo', 2.8], ['ojo', 1.8], ['boquete', 2], ['estrella', 2.8], ['monda', 1.2]],
      cosida: [['tajo', 2.6], ['sonrisa', 3], ['ese', 2.4]],
    }[vk]);

    /* ---------- trazado de la grieta: arcos con marco propio (X = punto central, Y = avance) ---------- */
    const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const uni = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
    const az = rng.range(-0.2, 0.2), el = rng.range(0.04, 0.3);
    const X = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)]; // hacia +Z: la vista de frente
    const E = uni(cruz([0, 1, 0], X)), Nn = cruz(X, E);
    const rumbo = (a) => uni(E.map((e, i) => e * Math.cos(a) + Nn[i] * Math.sin(a)));
    const sendas = [];
    const senda = (o) => { sendas.push({ X, Y: rumbo(0), ua: -1, ub: 1, W: 0.1, pend: 0, A: 0, k: 1, fi: 0, zig: 0.03, fz: 2.6, sem: rng.int(200, 900), off: 0, tap: 0, pw: 0.7, jag: 1, ...o }); return sendas[sendas.length - 1]; };
    // punto y rumbo de una senda en u (para colgarle ramas)
    const punto = (p, u) => {
      const Z = cruz(p.X, p.Y), c = p.pend * u + p.A * Math.sin(p.k * u + p.fi), a = u - p.off;
      return uni([0, 1, 2].map(i => (p.X[i] * Math.cos(a) + p.Y[i] * Math.sin(a)) * Math.cos(c) + Z[i] * Math.sin(c)));
    };
    const rama = (p, u, ang, L, W) => {
      const P = punto(p, u), Q = punto(p, u + 0.02), t = uni(Q.map((q, i) => q - P[i])), b = cruz(P, t);
      const Y = uni(t.map((x, i) => x * Math.cos(ang) + b[i] * Math.sin(ang)));
      return senda({ X: P, Y: uni(cruz(cruz(P, Y), P)), ua: 0, ub: L, W, zig: 0.05, fz: rng.range(3, 4.2), tap: 1, pw: rng.range(0.7, 1), jag: 1.1 });
    };
    const incl = rng.range(0.4, 2.74); // de diagonal a vertical
    const nombreForma = { tajo: 'tajo largo', rayo: 'zigzag de relámpago', estrella: 'estrella de cristal roto', ojo: 'ojo entreabierto', boquete: 'boquete redondo', monda: 'monda de naranja', sonrisa: 'sonrisa', ese: 'ese perezosa' }[forma];
    if (forma === 'tajo') {
      const p = senda({ Y: rumbo(incl), ua: -rng.range(1.2, 1.75) * (cosida ? 0.66 : 1), ub: rng.range(1.2, 1.75) * (cosida ? 0.66 : 1), W: cosida ? rng.range(0.088, 0.112) : rng.range(0.16, 0.225), A: rng.range(0.06, 0.16), k: rng.range(1.3, 2.4), fi: rng.range(-0.5, 0.5) + (rng.chance(0.5) ? Math.PI : 0), zig: cosida ? 0 : rng.range(0.025, 0.05), pw: rng.range(0.55, 0.8) });
      if (!cosida) for (let i = 0, n = rng.int(1, 2); i < n; i++) rama(p, (i ? -1 : 1) * rng.range(0.25, 0.6), rng.range(0.7, 1.15) * rng.sign(), rng.range(0.45, 0.8), rng.range(0.045, 0.07));
    } else if (forma === 'rayo') {
      const p = senda({ Y: rumbo(incl), ua: -rng.range(1.3, 1.9), ub: rng.range(1.3, 1.9), W: rng.range(0.115, 0.15), zig: rng.range(0.13, 0.18), fz: rng.range(1.5, 2.1), pw: rng.range(0.5, 0.7) });
      for (let i = 0, n = rng.int(3, 4); i < n; i++) rama(p, -0.85 + (i + rng.range(0.2, 0.8)) * 1.7 / n, rng.range(0.6, 1.1) * (i % 2 ? 1 : -1), rng.range(0.4, 0.85), rng.range(0.04, 0.06));
    } else if (forma === 'estrella') {
      const n = rng.int(5, 7), a0 = rng.range(0, 6.283);
      for (let i = 0; i < n; i++) senda({ Y: rumbo(a0 + (i + rng.range(-0.22, 0.22)) * 6.283 / n), ua: 0, ub: rng.range(0.65, 1.55), W: rng.range(0.11, 0.155), A: rng.range(0.02, 0.06), k: 2.4, fi: 0, zig: 0.03, fz: 3, tap: 1, pw: rng.range(0.85, 1.25) });
      senda({ Y: rumbo(a0), ua: 0, ub: 0, W: rng.range(0.2, 0.27), zig: 0, tap: 2, pw: 1, jag: 0.8 });
    } else if (forma === 'ojo') {
      const vertical = rng.chance(0.4), L = rng.range(0.8, 0.98);
      const p = senda({ Y: rumbo((vertical ? Math.PI / 2 : 0) + rng.range(-0.35, 0.35)), ua: -L, ub: L, W: rng.range(0.3, 0.37), A: rng.range(0, 0.05), k: 1.5, zig: 0.012, fz: 3, pw: rng.range(0.7, 0.9), jag: 0.75 });
      for (const s of [-1, 1]) for (let i = 0, n = rng.int(1, 2); i < n; i++) rama(p, s * L * 0.93, (s < 0 ? Math.PI : 0) + rng.range(-0.55, 0.55) + (i ? 0.9 * rng.sign() : 0), rng.range(0.35, 0.8), rng.range(0.035, 0.05));
    } else if (forma === 'boquete') {
      const a0 = rng.range(0, 6.283), n = rng.int(3, 5);
      senda({ Y: rumbo(a0), ua: 0, ub: 0, W: rng.range(0.44, 0.62), zig: 0, tap: 2, pw: 1, jag: 0.62 });
      for (let i = 0; i < n; i++) senda({ Y: rumbo(a0 + (i + rng.range(-0.25, 0.25)) * 6.283 / n), ua: 0, ub: rng.range(1.05, 1.75), W: rng.range(0.13, 0.19), A: rng.range(0.02, 0.07), k: 2.2, fi: 0, zig: 0.035, fz: 3, tap: 1, pw: rng.range(1, 1.4) });
    } else if (forma === 'monda') {
      const g = { Y: rumbo(rng.range(-0.35, 0.35) + (rng.chance(0.3) ? Math.PI / 2 : 0)), ua: -rng.range(4.6, 6.4), ub: rng.range(4.6, 6.4), W: rng.range(0.1, 0.13), pend: rng.range(0.15, 0.19) * rng.sign(), zig: 0.03, fz: 2.4, sem: rng.int(200, 900), pw: 0.4 };
      for (const o of [0, -2 * Math.PI, 2 * Math.PI]) senda({ ...g, off: o });
    } else if (forma === 'sonrisa') {
      senda({ Y: rumbo(rng.range(-0.14, 0.14)), ua: -rng.range(0.88, 1.08), ub: rng.range(0.88, 1.08), W: rng.range(0.084, 0.106), A: rng.range(0.3, 0.38), k: rng.range(1.15, 1.45), fi: -Math.PI / 2, zig: 0, pw: 0.6 });
    } else {
      senda({ Y: rumbo(rng.range(0.35, 1.3) * rng.sign()), ua: -rng.range(0.95, 1.15), ub: rng.range(0.95, 1.15), W: rng.range(0.082, 0.104), A: rng.range(0.2, 0.29), k: rng.range(2.2, 2.9), fi: rng.chance(0.5) ? Math.PI : 0, zig: 0, pw: 0.6 });
    }
    const Wmax = Math.max(...sendas.map(s => s.W));

    /* ---------- lo que hay al otro lado ---------- */
    const conAnillo = rng.chance(0.55), nebN = { violeta: 'rosa', dorada: 'color miel', verde: 'verde menta', roja: 'escarlata', cosida: 'de algodón' }[vk];
    const civNivel = rng.weighted(this.civilizacion.map((w, i) => [i, w]));
    const radioKm = Math.round(rng.range(3500, 11000));
    const conMar = !cosida && rng.chance(0.38);
    const visual = {
      variante: vk, forma, cosida,
      sendas,
      grosor: Math.min(0.17, 0.09 + Wmax * 0.28), estrecha: Math.min(0.04, Wmax * 0.2),
      alza: cosida ? 0.022 : rng.range(0.035, 0.058),
      roca: pal.roca || pal.tela.slice(0, 3), tela: pal.tela || null, mar: pal.mar ?? 0, nivelMar: conMar ? rng.range(-0.18, 0.02) : -9,
      freq: cosida ? rng.range(1.9, 2.5) : rng.range(1.5, 2.5), mont: rng.range(0.45, 0.95), relieve: rng.range(0.75, 1.15),
      luz: pal.luz, neb: pal.neb, nebF: rng.range(5.5, 9.5),
      // planeta del otro lado: x, y, z (respecto al centro) y radio
      otro: [rng.range(-0.05, 0.05), rng.range(-0.05, 0.05), rng.range(-0.3, -0.05), Math.max(0.1, Math.min(0.21, Wmax * (cosida ? 1.2 : 0.9))) * rng.range(0.92, 1.12)],
      otroCol: [pal.neb[3], pal.neb[2]], otroAnillo: conAnillo, otroEje: uni([rng.range(-0.6, 0.6), 1, rng.range(0.25, 0.75)]), otroLuz: uni([rng.range(0.5, 1) * rng.sign(), rng.range(0.1, 0.7), rng.range(0.15, 0.55)]),
      giroU: [rng.range(0, 6.283), rng.range(0, 6.283), rng.range(0, 6.283)],
      paso: cosida ? rng.range(0.125, 0.16) : 0, puntada: cosida ? rng.pick(['simple', 'cruz', 'zigzag']) : null,
      semilla: [rng.range(-40, 40), rng.range(-40, 40), rng.range(-40, 40)],
      atmo: { color: pal.atmo, strength: cosida ? 0.5 : rng.range(0.5, 0.75), shell: 1.1, nightGlow: 0.03 },
      rings: cosida ? 0.08 : 0.14, ringHue: rng.range(0.6, 0.95),
      extent: cosida ? 1.36 : 1.2,
      spin: rng.range(0.018, 0.035) * rng.sign(), tilt: rng.range(-0.3, 0.3),
      civColor: pal.civ,
    };

    /* ---------- textos ---------- */
    const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const descripcion = [
      'Algo partió {nombre} hace mucho, y lo que asoma por la herida no es magma: son estrellas de otro cielo, ordenadas de otra manera.',
      'Por la grieta entra una corriente suave que huele a biblioteca antigua. Los sensores dicen que viene de otro universo; el ordenador de a bordo dice que habría que cerrar la ventana.',
      'Las rocas de {lugar} flotan sobre el borde como piezas que alguien levantó del tablero y aún no sabe dónde colocar.',
      'Si te asomas desde {lugar} ves un planeta pequeño al fondo. Si saludas, tarda un rato, pero alguien devuelve el saludo.',
      'La luz que sale de la grieta no quema: se posa. Las noches de {nombre} tienen el color de una lámpara de lectura.',
      'Los cartógrafos de la nave llevan semanas discutiendo si {nombre} es un planeta o una puerta con muchísimo marco.',
      'Cae polvo hacia dentro y sube polvo hacia fuera, siempre la misma cantidad: {nombre} y el otro lado llevan las cuentas al día.',
    ];
    const lugares = ['el Borde Encendido', 'el Mirador del Otro Lado', 'la Cornisa de las Losas', 'el Archipiélago Suelto', 'la Rendija Menor', 'el Faro del Marco', 'la Playa de las Dos Noches'];
    if (cosida) {
      descripcion.push(
        'Alguien, con mucha paciencia y una aguja del tamaño de una cordillera, cosió la grieta de {nombre} con hilo de luz. Casi no se nota. (Se nota muchísimo.)',
        '{nombre} es un planeta de retales: cada país tiene su propio estampado, y las fronteras se discuten con dedal.',
        'La aguja sigue ahí, flotando con el hilo enhebrado, como si quien cosía hubiera ido un momento a preparar té.',
        'Por entre las puntadas se cuela la luz del otro lado, como la del pasillo por debajo de la puerta cuando eres pequeño.',
      );
      lugares.splice(0, 5, 'la Última Puntada', 'el Nudo Mayor', 'el Retal de los Lunares', 'el Campo de Botones', 'el Dobladillo Norte');
    }
    const estructuras = cosida ? ['torres de carretes', 'cúpulas de dedal', 'arcos de hilo de luz'] : ['torres faro en el borde', 'arcos de los puentes de la grieta', 'antenas que escuchan el otro lado'];
    const R = visual.roca;
    const meta = {
      temperatura: Math.round(rng.range(V.temp[0], V.temp[1])),
      gravedad: +rng.range(0.45, 1.15).toFixed(2),
      duracionDia: +rng.range(16, 70).toFixed(1),
      habitabilidad: Math.round(cosida ? rng.range(45, 78) : rng.range(8, 42)),
      radioKm,
      atmosfera: rng.pick(V.atmos),
      civilizacion: civNivel,
      descripcion, lugares,
      leyendas: [
        'Dicen que quien lanza una moneda desde {lugar} la recibe de vuelta a la semana siguiente, con la cara de otra reina.',
        'En {lugar} hay un cine al aire libre orientado hacia la grieta. La película es siempre la misma y nadie se ha quedado hasta el final.',
        'Cuentan que al otro lado hay una nave idéntica a la nuestra, y que su tripulación también se turna para asomarse.',
        'Una vez salió un gato de la grieta. Se sentó, miró alrededor y volvió a entrar. Desde entonces hay un cuenco con agua en {lugar}.',
        'Quienes juegan en {nombre} dejan siempre una silla vacía en la mesa, por si alguien del otro lado se anima a la siguiente ronda.',
        ...(cosida ? ['Nadie sabe quién dio las puntadas, pero en {lugar} hay un dedal del tamaño de un estadio con una nota dentro: «vuelvo enseguida».'] : []),
      ],
      civFrases: [
        'Han tendido puentes sobre la grieta y los cruzan sin mirar abajo, salvo los enamorados y los astrónomos, que no hacen otra cosa.',
        'En el borde viven los fareros: hacen señales al otro lado y apuntan en un cuaderno las que vuelven.',
        'Su puerto más importante no da al mar, sino a otro universo; en la aduana preguntan si llevas fruta, semillas o paradojas.',
        'Las casas con vistas a la grieta son las más buscadas: no gastan en lámparas y el vecino de enfrente es una nebulosa.',
        'En {lugar} se celebra la Feria del Intercambio: ellos mandan libros y del otro lado llegan mapas de sitios que todavía no existen.',
        ...(cosida ? ['El Gremio de Sastres gobierna {nombre} con mano firme y alfileres; las leyes se aprueban cuando están bien hilvanadas.'] : []),
      ],
      civDescripcion: [
        'Nadie a este lado. Del otro, no consta.',
        'Puentes rotos sobre la grieta y faros que ya no se encienden.',
        'Hogueras en el borde y los primeros puentes de cuerda.',
        'Ciudades asomadas a la grieta, puentes iluminados y faros que hablan con el otro lado.',
        'Un puerto en el centro de la grieta, con naves que entran y salen de otro universo.',
        'Han enmarcado la grieta como quien enmarca un cuadro, y viven en los dos lados a la vez.',
      ],
      extras: {
        Variante: V.nombre,
        'Forma de la grieta': nombreForma,
        'Anchura máxima': `${fmt(Wmax * 2 * radioKm / 10) * 1 ? fmt(Math.round(Wmax * 2 * radioKm / 10) * 10) : fmt(Wmax * 2 * radioKm)} km`,
        ...(cosida ? { Puntadas: `${rng.int(18, 60)} de hilo de luz (${{ simple: 'punto simple', cruz: 'punto de cruz', zigzag: 'punto de corsé' }[visual.puntada]})` } : { 'Al otro lado': `${conAnillo ? 'un planeta con anillos' : 'un planeta pequeño'} y una nebulosa ${nebN}` }),
      },
      superficie: {
        caminable: true, plataforma: null,
        suelo: cosida ? 'fieltro y lana' : { violeta: 'basalto', dorada: 'arenisca', verde: 'pizarra', roja: 'roca volcánica' }[vk],
        paleta: cosida ? pal.tela.slice(0, 5) : [R[0], R[1], R[2], pal.luz],
        rugosidad: cosida ? 0.2 : +rng.range(0.55, 0.8).toFixed(2),
        relieve: cosida ? 0.3 : +rng.range(0.5, 0.85).toFixed(2),
        biomas: cosida ? ['colinas acolchadas', 'llanura de lunares', 'costura de luz', 'campo de botones'] : ['borde de la grieta', 'losas levantadas', 'islotes que flotan', conMar ? 'mar que se asoma al otro lado' : 'llanura agrietada'],
        liquido: conMar ? { tipo: 'agua', color: pal.mar, nivel: 0.3 } : null,
        cielo: { dia: hsl(cosida ? 0.92 : { violeta: 0.73, dorada: 0.1, verde: 0.44, roja: 0.02 }[vk], 0.4, cosida ? 0.78 : 0.45), horizonte: pal.atmo, noche: pal.neb[0], estrellasDeDia: !cosida },
        niebla: { color: pal.atmo, densidad: +rng.range(0.12, 0.3).toFixed(2) },
        luzAmbiente: pal.neb[1],
        emisivo: { color: pal.luz, intensidad: 0.85 },
        flora: cosida ? ['flores de ganchillo', 'árboles de pompón', 'hierba de lana'] : { violeta: ['líquenes violeta', 'cristales de borde'], dorada: ['arbustos dorados', 'hierba seca'], verde: ['musgo luminoso', 'helechos pálidos'], roja: ['líquenes rojos'] }[vk],
        rocas: (cosida ? ['cúpulas de botón', 'agujas clavadas', 'cantos de ovillo'] : ['losas levantadas', 'fragmentos flotantes', 'arcos partidos', 'agujas del borde']).concat(civNivel >= 2 ? estructuras.slice(0, civNivel >= 3 ? 3 : 1) : civNivel === 1 ? ['ruinas de un puente'] : []),
        particulas: cosida ? ['polen de pelusa', 'chispas de hilo'] : ['chispas del otro lado', 'polvo que sube'],
        clima: cosida ? ['brisa con olor a plancha'] : ['auroras sobre la grieta', 'viento que entra y sale'],
        sonido: cosida ? ['máquina de coser lejana', 'viento entre telas'] : ['zumbido grave de la grieta', 'piedras que se rozan en el aire'],
        fauna: cosida ? ['pastadores de lana', 'polillas voladoras amables'] : vk === 'verde' ? ['flotantes de cristal', 'reptantes curiosos'] : ['voladores que cruzan de lado', 'reptantes de roca'],
        vida: +(cosida ? rng.range(0.4, 0.65) : rng.range(0.1, 0.32)).toFixed(2),
      },
    };
    return { meta, visual };
  },

  build(v, ctx) {
    const { THREE } = ctx;
    const nivel = ctx.detail.nivel, alta = nivel === 'alta', baja = nivel === 'baja';
    const por = (a, m, b) => (alta ? a : baja ? b : m);
    const rng = ctx.rng, civ = v.civ | 0;
    const V3 = THREE.Vector3;
    const C = (hex) => new THREE.Color(hex);
    const root = new THREE.Group();
    const cuerpo = new THREE.Group();
    // el centro de la grieta empieza mirando al frente: se descuenta el giro inicial aleatorio del núcleo
    const giro0 = ctx.tilt?.children?.[0]?.rotation.y ?? 0;
    cuerpo.rotation.y = v.acopladoMarea ? 2.79 : -giro0;
    root.add(cuerpo);

    /* ---------- la misma senda en JS ---------- */
    const S = v.sendas.map(p => { const X = new V3(...p.X), Y = new V3(...p.Y); return { ...p, X, Y, Z: X.clone().cross(Y) }; });
    const NP = S.length;
    const fr = (x) => x - Math.floor(x);
    const h1 = (x) => { x = fr(x * 0.1031); x *= x + 33.33; x *= x + x; return fr(x); };
    const jag = (x) => { const i = Math.floor(x), a = h1(i); return (a + (h1(i + 1) - a) * (x - i)) * 2 - 1; };
    const jagP = (x, n, o) => { const i = Math.floor(x), a = h1(((i % n) + n) % n + o); return (a + (h1((((i + 1) % n) + n) % n + o) - a) * (x - i)) * 2 - 1; };
    const zig = (x) => { const i = Math.floor(x), s = ((i % 2) + 2) % 2 < 0.5 ? 1 : -1; const a = (0.45 + 0.55 * h1(i)) * s, b = -(0.45 + 0.55 * h1(i + 1)) * s; return a + (b - a) * (x - i); };
    const lim = (x, a, b) => Math.min(b, Math.max(a, x));
    const centro = (p, u) => p.pend * u + p.A * Math.sin(p.k * u + p.fi) + p.zig * zig(u * p.fz + p.sem);
    const ancho = (p, u) => {
      const s = lim((u - p.ua) / Math.max(p.ub - p.ua, 1e-3), 0, 1);
      const T = p.tap < 0.5 ? Math.pow(Math.max(4 * s * (1 - s), 0), p.pw) : p.tap < 1.5 ? Math.pow(1 - s, p.pw) : 1;
      return p.W * T * (v.paso > 0 ? 0.5 + 0.5 * Math.abs(Math.sin(Math.PI * u / v.paso)) : 1);
    };
    const anchoJ = (p, u, sg, ang = 0) => {
      const w = ancho(p, u), m = Math.min(w, 0.05);
      if (p.tap > 1.5) { const a = ang / (2 * Math.PI) + 0.5; return w * (1 + 0.36 * p.jag * jagP(a * 7, 7, p.sem)) + m * p.jag * (0.75 * jagP(a * 26, 26, p.sem + 57) + 0.36 * jagP(a * 71, 71, p.sem + 83)); }
      const q = u * 6 + sg * 31 + p.sem;
      return w * (1 + 0.36 * p.jag * jag(q)) + m * p.jag * (0.4 * jag(q * 2.9 + 57) + 0.18 * jag(q * 7.7 + 83));
    };
    const enSenda = (p, u, vv, out = new V3()) => {
      const a = u - p.off, c = Math.cos(vv);
      return out.copy(p.X).multiplyScalar(Math.cos(a) * c).addScaledVector(p.Y, Math.sin(a) * c).addScaledVector(p.Z, Math.sin(vv));
    };
    const dist = (n) => { // distancia al borde dentado (negativa dentro)
      let d = 9;
      for (const p of S) {
        const u = Math.atan2(n.dot(p.Y), n.dot(p.X)) + p.off, vv = Math.asin(lim(n.dot(p.Z), -1, 1)), uc = lim(u, p.ua, p.ub);
        const ex = (u - uc) * Math.cos(vv), ey = vv - centro(p, uc);
        d = Math.min(d, Math.hypot(ex, ey) - anchoJ(p, uc, ey < 0 ? -1 : 1, Math.atan2(ey, ex)));
      }
      return d;
    };

    /* ---------- uniforms y GLSL comunes ---------- */
    const US = {
      uPA: { value: S.map(p => new THREE.Vector4(p.X.x, p.X.y, p.X.z, p.ua)) },
      uPB: { value: S.map(p => new THREE.Vector4(p.Y.x, p.Y.y, p.Y.z, p.ub)) },
      uPC: { value: S.map(p => new THREE.Vector4(p.W, p.pend, p.A, p.k)) },
      uPD: { value: S.map(p => new THREE.Vector4(p.fi, p.zig, p.sem, p.off)) },
      uPE: { value: S.map(p => new THREE.Vector4(p.tap, p.pw, p.fz, p.jag)) },
      uPaso: { value: v.paso }, uAlza: { value: v.alza },
    };
    const uSeed = { value: new V3(...v.semilla) };
    const luz = C(v.luz);
    { const m = Math.max(luz.r, luz.g, luz.b); luz.multiplyScalar(1 / m); }
    const uG = { value: luz };
    const comunes = { uTime: ctx.uTime, uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uSeed, uG };

    const SENDA = /* glsl */`
uniform vec4 uPA[NP];uniform vec4 uPB[NP];uniform vec4 uPC[NP];uniform vec4 uPD[NP];uniform vec4 uPE[NP];uniform float uPaso;
float h1(float x){x=fract(x*0.1031);x*=x+33.33;x*=x+x;return fract(x);}
float jag(float x){float i=floor(x);return mix(h1(i),h1(i+1.0),x-i)*2.0-1.0;}
float jagP(float x,float n,float o){float i=floor(x);return mix(h1(mod(i,n)+o),h1(mod(i+1.0,n)+o),x-i)*2.0-1.0;}
float zig(float x){float i=floor(x);float s=mod(i,2.0)<0.5?1.0:-1.0;return mix((0.45+0.55*h1(i))*s,-(0.45+0.55*h1(i+1.0))*s,x-i);}
// x = distancia al borde dentado, y = distancia suave, z = u más cercano, w = lado; pc = punto de la línea central
vec4 senda(vec3 n,int i,out vec3 pc){
  vec4 A=uPA[i],B=uPB[i],K=uPC[i],D=uPD[i],E=uPE[i];
  vec3 Z=cross(A.xyz,B.xyz);
  float u=atan(dot(n,B.xyz),dot(n,A.xyz))+D.w;
  float v=asin(clamp(dot(n,Z),-1.0,1.0));
  float uc=clamp(u,A.w,B.w);
  float c=K.y*uc+K.z*sin(K.w*uc+D.x)+D.y*zig(uc*E.z+D.z);
  float s=clamp((uc-A.w)/max(B.w-A.w,1e-3),0.0,1.0);
  float T=E.x<0.5?pow(max(4.0*s*(1.0-s),0.0),E.y):E.x<1.5?pow(max(1.0-s,0.0),E.y):1.0;
  vec2 e=vec2((u-uc)*cos(v),v-c);
  float sg=e.y<0.0?-1.0:1.0;
  float w=K.x*T;
  if(uPaso>0.0)w*=0.5+0.5*abs(sin(3.14159265*uc/uPaso));
  float wj;
  if(E.x>1.5){float a=atan(e.y,e.x)/6.2831853+0.5;wj=w*(1.0+0.36*E.w*jagP(a*7.0,7.0,D.z))+min(w,0.05)*E.w*(0.75*jagP(a*26.0,26.0,D.z+57.0)+0.36*jagP(a*71.0,71.0,D.z+83.0));}
  else{float q=uc*6.0+sg*31.0+D.z;wj=w*(1.0+0.36*E.w*jag(q))+min(w,0.05)*E.w*(0.4*jag(q*2.9+57.0)+0.18*jag(q*7.7+83.0));}
  float ur=uc-D.w,l=length(e);
  pc=(A.xyz*cos(ur)+B.xyz*sin(ur))*cos(c)+Z*sin(c);
  return vec4(l-wj,l-w,uc,sg);
}
void grieta(vec3 n,out float dj,out float ds,out vec3 pc,out vec2 us){
  dj=9.0;ds=9.0;pc=n;us=vec2(0.0);
  for(int i=0;i<NP;i++){vec3 c;vec4 q=senda(n,i,c);dj=min(dj,q.x);if(q.y<ds){ds=q.y;pc=c;us=q.zw;}}
}`;
    const OBJ = /* glsl */`
uniform vec3 uLightDir;
vec3 aObj(vec3 w){mat3 R=mat3(modelMatrix);return vec3(dot(R[0],w),dot(R[1],w),dot(R[2],w))/dot(R[0],R[0]);}`;

    /* ---------- superficie ---------- */
    const VERT = /* glsl */`
${OBJ}
uniform float uAlza;
varying vec3 vObj;varying vec3 vL;varying vec3 vC;varying vec3 vRo;varying vec3 vRd;
${SENDA}
void main(){
  vec3 n=normalize(position);float dj,ds;vec3 pc;vec2 us;grieta(n,dj,ds,pc,us);
  float k=0.55+0.45*jag(us.x*9.0+us.y*13.0+400.0);
  float a=uAlza*exp(-max(ds,0.0)/0.075)*(0.62+0.38*k);
  a*=1.0-0.8*smoothstep(0.0,-0.02,dj);
  vObj=n*(1.0+a);
  vL=normalize(aObj(uLightDir));vC=aObj(cameraPosition-modelMatrix[3].xyz);
  vec4 w=modelMatrix*vec4(vObj,1.0);
  vRo=(w.xyz-modelMatrix[3].xyz)/length(modelMatrix[0].xyz);vRd=w.xyz-cameraPosition;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
    const FRAG = /* glsl */`
#define PI 3.14159265
uniform vec3 uLightColor;uniform float uTime;uniform vec3 uSeed;uniform vec3 uG;
uniform vec3 uR0;uniform vec3 uR1;uniform vec3 uR2;uniform vec3 uMarCol;uniform float uMar;uniform float uF;uniform float uMont;uniform float uRel;uniform float uAlza;
uniform vec3 uN0;uniform vec3 uN1;uniform vec3 uN2;uniform vec3 uN3;uniform float uNebF;uniform mat3 uGiroU;
uniform float uGrosor;uniform float uEstrecha;
uniform vec4 uQ;uniform vec3 uQA;uniform vec3 uQB;uniform vec3 uQe;uniform vec3 uQl;uniform float uQanillo;
uniform float uCiv;uniform vec3 uCivColor;
#ifdef TELA
uniform vec3 uT[5];
#endif
varying vec3 vObj;varying vec3 vL;varying vec3 vC;varying vec3 vRo;varying vec3 vRd;
${ctx.NOISE_GLSL}
${ctx.CITY_GLSL}
${SENDA}
float gPx,gPxR; // tamaño de un píxel en la superficie y en ángulo de mirada
/* ----- el otro universo: solo depende del rayo ----- */
float estrellas(vec3 q,float K,float umbral){
  vec3 s=q*K,id=floor(s),h=hash33(id);
  if(h.x<umbral)return 0.0;
  float d=length(s-id-0.5-(h.yzx-0.5)*0.55),px=gPxR*K;
  float r=0.05+0.1*fract(h.y*7.3),a=max(r,px*0.7);
  return exp(-d*d/(a*a))*min(1.0,r/a*1.4)*(0.45+1.6*h.z*h.z)*(0.8+0.2*sin(uTime*(0.4+h.y)+h.z*40.0));
}
vec3 universo(vec3 ro,vec3 rd){
  vec3 q=uGiroU*rd,p=q*uNebF+uSeed*0.37;
  // gas con dominio deformado, filamentos brillantes y vetas de polvo que lo tapan
  vec3 w=vec3(snoise(p*0.55),snoise(p*0.55+17.0),snoise(p*0.42+31.0));
  float a=fbm(p+w*0.75,OCN);
  float f1=1.0-abs(snoise(p*1.5+w*1.3+a*0.5));
  float d=smoothstep(-0.38,0.72,a);
  // parámetro de impacto respecto al planeta de dentro: la nebulosa es más viva a su alrededor desde cualquier ángulo
  vec3 oc=ro-uQ.xyz;float tb=-dot(oc,rd);float im=length(oc+rd*tb);
  float cor=exp(-im*im/0.16);
  vec3 gas=mix(uN1,uN3,smoothstep(0.05,0.65,w.z));
  vec3 c=uN0*(0.4+0.8*d);
  c+=gas*pow(d,1.7)*(0.28+0.62*cor);
  c+=uN2*(pow(f1,7.0)*d*0.55+pow(d,6.0)*0.45)*(0.3+0.8*cor);
  float polvo=smoothstep(0.35,0.95,1.0-abs(snoise(p*0.95+w*1.7-9.0)))*smoothstep(0.95,0.25,a+0.35);
  c*=1.0-0.82*polvo;
  float vela=(1.0-0.55*polvo)*(1.0-0.3*d);
  c+=mix(vec3(1.0),uN2,0.25)*estrellas(q,58.0,0.66)*vela*2.1;
  #ifndef BAJA
  c+=mix(vec3(1.0),uN3,0.35)*estrellas(q.zxy,112.0,0.5)*vela*1.0;
  #endif
  // halo a contraluz y planeta pequeño
  float R=uQ.w,px=gPxR*max(tb,1.0)*0.8;
  c+=mix(uN2,vec3(1.0),0.25)*exp(-max(im-R,0.0)/(R*0.55))*0.3;
  float mask=smoothstep(R+px,R-px,im)*step(0.0,tb);
  vec3 an=vec3(0.0);float aa=0.0,ta=1e3;
  if(uQanillo>0.5){
    float den=dot(rd,uQe);ta=-dot(oc,uQe)/(abs(den)<1e-3?1e-3:den);
    vec3 pa=oc+rd*ta;float rr=length(pa)/R;
    float fr=smoothstep(1.32,1.4,rr)*smoothstep(2.25,2.05,rr);
    aa=fr*(0.45+0.4*sin(rr*34.0)*smoothstep(0.03,0.008,px/R*0.1)+0.15*sin(rr*11.0))*step(0.0,ta);
    float som=smoothstep(R*0.85,R*1.05,length(pa-uQl*dot(pa,uQl)))+step(0.0,dot(pa,uQl));
    an=mix(uQB,uQA,smoothstep(1.4,2.1,rr))*(0.18+0.75*min(som,1.0));
  }
  if(mask>0.001){
    float tq=tb-sqrt(max(R*R-im*im,0.0));
    vec3 pn=normalize(oc+rd*tq);
    float lat=dot(pn,uQe);
    float ban=snoise(vec3(lat*5.0,lat*2.0,1.0)+snoise(pn*3.0+uSeed)*0.35+uSeed.zxy)*0.5+0.5;
    float l=smoothstep(-0.12,0.9,dot(pn,uQl));
    vec3 cp=mix(uQA*0.7,uQB,ban)*(l*0.95+0.035);
    float f=pow(1.0-max(dot(pn,-rd),0.0),3.0);
    cp+=uQB*f*(0.25+0.9*l);
    if(uQanillo>0.5&&ta>tq){c=mix(c,an,aa);aa=0.0;}
    c=mix(c,cp,mask);
  }
  return mix(c,an,aa);
}
/* ----- paredes del corte ----- */
float hueco(vec3 p){
  float r=length(p);vec3 n=p/r,c;float s=clamp((1.0-r)/uGrosor,0.0,1.0),d=9.0;
  for(int i=0;i<NP;i++)d=min(d,senda(n,i,c).x);
  return d+uEstrecha*(s*0.8+0.2*floor(s*4.0)*0.25*1.0);
}
vec3 dentro(vec3 p0,vec3 rd,vec3 n,vec2 us,vec3 L,float pul){
  float R1=1.0-uGrosor,b=dot(p0,rd),h=b*b-dot(p0,p0)+R1*R1;
  float tf=(h>0.0&&b<0.0)?-b-sqrt(h):max(-2.0*b,0.02);
  float dt=tf/float(PASOS),t=0.0,ta=0.0,d=0.0;bool pared=false;
  for(int i=0;i<PASOS;i++){ta=t;t+=dt;d=hueco(p0+rd*t);if(d>0.0){pared=true;break;}}
  if(pared){
    for(int i=0;i<4;i++){float m=0.5*(ta+t);if(hueco(p0+rd*m)>0.0)t=m;else ta=m;}
    vec3 p=p0+rd*t;float s=clamp((1.0-length(p))/uGrosor,0.0,1.0);
    vec3 np=normalize(p);
    float g=snoise(np*31.0+uSeed+s*2.0);
    float es=fract(s*5.0+g*0.35);float estr=0.55+0.45*smoothstep(0.0,0.25,es)*smoothstep(1.0,0.8,es);
    vec3 roca=mix(uR0,uR1,0.35+0.4*g)*estr;
    vec3 c=roca*(max(dot(np,L),0.0)*uLightColor*0.55*(1.0-s)+0.02);
    float cal=exp(-(1.0-s)*2.2);
    float ven=pow(1.0-abs(snoise(np*24.0-uSeed+vec3(0.0,s*3.0-uTime*0.05,0.0))),7.0);
    c+=uG*roca*(0.25+1.6*s)*pul;
    c+=mix(uG,vec3(1.0),0.6*cal*cal)*(cal*cal*1.5*estr+ven*(0.08+s*s)*0.6)*pul;
    return c;
  }
  vec3 c=universo(vRo,normalize(vRd));
  float bor=exp(d/0.006);
  return c+mix(uG,vec3(1.0),0.4*bor)*bor*1.0*pul+uG*exp(d/0.03)*0.08;
}
/* ----- terreno ----- */
#ifdef TELA
// retales: Voronoi que además devuelve el centro de la celda
void retal(vec3 p,out float d1,out float d2,out vec3 c1){
  vec3 b=floor(p),f=p-b;d1=8.0;d2=8.0;c1=p;
  for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec3 g=vec3(float(i),float(j),float(k)),r=g+0.12+0.76*hash33(b+g)-f;float d=dot(r,r);
    if(d<d1){d2=d1;d1=d;c1=b+f+r;}else if(d<d2)d2=d;
  }
  d1=sqrt(d1);d2=sqrt(d2);
}
vec3 tono(float i){i=mod(i,5.0);return i<0.5?uT[0]:i<1.5?uT[1]:i<2.5?uT[2]:i<3.5?uT[3]:uT[4];}
#else
float altura(vec3 n){
  vec3 p=n*uF+uSeed;float b=fbm(p,OCT);
  return b*0.62+(ridged(p*1.9+vec3(3.1,7.7,1.3),OCR)-0.55)*uMont*smoothstep(-0.25,0.35,b);
}
#endif
vec3 terreno(vec3 n,vec3 L,vec3 V,float dj,float ds,vec3 pc,vec2 us,float pul){
  vec3 t1=normalize(cross(n,abs(n.y)<0.9?vec3(0.0,1.0,0.0):vec3(1.0,0.0,0.0))),t2=cross(n,t1);
  vec3 tc=normalize(pc-n*dot(n,pc)+1e-5);         // hacia la grieta
  float cerca=exp(-max(ds,0.0)/0.13);
  vec3 N=n,alb;float esp=0.0,mar=0.0;
  #ifdef TELA
  vec3 p=n*uF+uSeed+0.16*vec3(snoise(n*2.0+uSeed.zxy),snoise(n*2.0+5.0),snoise(n*2.0+uSeed.yzx));
  float d1,d2;vec3 c1;retal(p,d1,d2,c1);
  float e=d2-d1,id=floor(hash13(c1*3.7)*5.0),k2=hash13(c1*5.1+3.0);
  vec3 cn=normalize(c1-uSeed),a1=normalize(cross(cn,vec3(0.31,0.9,0.27))),a2=cross(cn,a1),r=p-c1;
  float an=k2*6.283;vec2 q=vec2(dot(r,a1),dot(r,a2));q=vec2(q.x*cos(an)-q.y*sin(an),q.x*sin(an)+q.y*cos(an));
  float fp=gPx*uF;
  alb=tono(id);vec3 alb2=mix(tono(id+2.0),vec3(0.95,0.9,0.85),0.35);
  float tipo=floor(hash13(c1*2.3+9.0)*4.0),pat=0.0;
  if(tipo<0.5){vec2 g=q*7.5;g.x+=0.5*mod(floor(g.y),2.0);pat=smoothstep(0.27+fp*7.5,0.27-fp*7.5,length(fract(g)-0.5));}
  else if(tipo<1.5){pat=smoothstep(-fp*8.0,fp*8.0,abs(fract(q.x*5.0)-0.5)-0.27)*0.8;}
  else if(tipo<2.5){vec2 g=smoothstep(vec2(-fp*9.0),vec2(fp*9.0),abs(fract(q*4.2)-0.5)-0.25);pat=(g.x+g.y)*0.38;}
  pat*=smoothstep(0.09,0.02,fp);
  alb=mix(alb,alb2,pat);
  // pespunte alrededor de cada retal y pliegue de la costura
  float ang=atan(q.y,q.x),li=smoothstep(0.018+fp,0.008,abs(e-0.105))*smoothstep(-0.1,0.1,sin(ang*26.0));
  alb=mix(alb,vec3(0.96,0.92,0.84),li*0.85*smoothstep(0.05,0.015,fp));
  alb*=0.5+0.5*smoothstep(0.0,0.07,e);
  alb*=0.93+0.14*hash13(floor(n*330.0))*smoothstep(0.02,0.005,gPx);
  vec3 rr=r-n*dot(r,n);
  N=normalize(n+normalize(rr+1e-4)*(1.0-smoothstep(0.0,0.42,e))*0.5+(t1*snoise(n*9.0+uSeed)+t2*snoise(n*9.0-uSeed))*0.1);
  // frunces hacia cada puntada
  vec3 lon=cross(n,tc);
  N=normalize(N+lon*cos(2.0*PI*us.x/max(uPaso,0.01)*1.0+PI)*exp(-max(ds,0.0)/0.06)*0.7-tc*exp(-max(ds,0.0)/0.045)*0.8);
  #else
  float h=altura(n);
  #ifdef BAJA
  float hx=0.0,hy=0.0,ep=1.0;
  #else
  float ep=0.007,hx=altura(normalize(n+t1*ep))-h,hy=altura(normalize(n+t2*ep))-h;
  #endif
  mar=smoothstep(uMar+0.006,uMar-0.006,h);
  float z=clamp((h+0.45)/1.05,0.0,1.0);
  alb=mix(uR0,uR1,smoothstep(0.05,0.5,z));alb=mix(alb,uR2,smoothstep(0.5,0.92,z));
  float pend=length(vec2(hx,hy))/ep;
  alb*=1.0-0.45*smoothstep(0.8,3.2,pend);
  N=normalize(n-(t1*hx+t2*hy)*(0.17*uRel/ep));
  // corteza rota cerca de la grieta: losas inclinadas con juntas calientes
  float g7=snoise(n*4.3+uSeed.zxy);
  vec3 vc=voronoi(n*8.5+uSeed+0.9*vec3(g7,snoise(n*4.3-uSeed),-g7));
  vec3 ti=hash33(vec3(vc.z*91.7,vc.z*17.3,3.0))-0.5;
  float rota=smoothstep(0.2,0.7,cerca+g7*0.12);
  N=normalize(N+(ti-n*dot(ti,n))*rota*1.15);
  alb*=mix(1.0,0.72+0.5*vc.z,rota);
  N=normalize(N-tc*uAlza*11.0*exp(-max(ds,0.0)/0.075));
  alb=mix(alb,uMarCol,mar);N=normalize(mix(N,n,mar*0.92));esp=mar;
  #endif
  float nl=dot(n,L),dia=smoothstep(-0.09,0.12,nl),d=max(dot(N,L),0.0)*dia;
  vec3 c=alb*(d*uLightColor*0.98+0.014);
  c+=uLightColor*pow(max(dot(N,normalize(L+V)),0.0),70.0)*esp*0.55*dia;
  // la luz del otro lado se derrama sobre el terreno
  vec3 Lr=normalize(tc+n*0.5);float g=0.3+0.7*max(dot(N,Lr),0.0);
  float der=1.0*exp(-max(dj,0.0)/0.02)+0.42*exp(-max(ds,0.0)/0.07)+0.1*exp(-max(ds,0.0)/0.24);
  c+=(alb*0.95+0.05)*uG*der*g*pul*1.25;
  c+=mix(uG,vec3(1.0),0.4)*exp(-max(dj,0.0)/max(0.0045,gPx*0.8))*1.15*pul;
  #ifndef TELA
  float jn=smoothstep(0.03+gPx*8.0,0.0,vc.y-vc.x)*(1.0-mar)*smoothstep(0.35,0.75,cerca+g7*0.22+(vc.z-0.5)*0.35);
  c+=mix(uG,vec3(1.0),0.3*cerca)*jn*cerca*1.15*pul;
  #endif
  // civilización: farolas en el paseo del borde y ciudades que crecen hacia dentro
  if(uCiv>0.5){
    float noche=1.0-smoothstep(-0.14,0.1,nl);
    float orilla=smoothstep(0.34,0.05,ds)*smoothstep(0.004,0.02,dj);
    vec3 vs=voronoi(n*(uCiv<2.5?44.0:62.0)+uSeed.yzx);
    float reg=smoothstep(0.55-0.1*uCiv,0.95-0.1*uCiv,snoise(n*5.0+uSeed.zxy)*0.5+0.5+orilla*0.25);
    float vent=smoothstep(0.2,0.02,vs.x)*step(0.62-0.07*uCiv,vs.z)*reg*orilla;
    if(uCiv<1.5)vent*=0.25;
    vent+=civLights(n,uCiv,uSeed*0.3)*(uCiv>2.5?0.35+0.65*smoothstep(0.7,0.1,ds):0.3);
    if(uCiv>2.5){float fa=smoothstep(0.42,0.12,length(vec2(fract(us.x*62.0)-0.5,(ds-0.028)*62.0)));vent+=fa*1.1*smoothstep(0.012,0.004,gPx)*step(0.0,ds)*step(0.004,dj);}
    c+=uCivColor*vent*(1.0-mar)*(0.06+1.35*noche);
  }
  return c;
}
void main(){
  vec3 n=normalize(vObj),L=normalize(vL),V=normalize(vC-vObj);
  gPx=length(fwidth(vObj))*0.6;gPxR=length(fwidth(normalize(vRd)))*0.6;
  float dj,ds;vec3 pc;vec2 us;grieta(n,dj,ds,pc,us);
  float px=clamp(fwidth(dj),1e-4,0.02),den=smoothstep(px*0.7,-px*0.7,dj);
  float pul=0.92+0.08*sin(uTime*0.45+us.x*3.0);
  vec3 col=vec3(0.0);
  if(den<0.999)col=terreno(n,L,V,dj,ds,pc,us,pul);
  if(den>0.001)col=mix(col,dentro(vObj,-V,n,us,L,pul),den);
  gl_FragColor=vec4(col,1.0);
  #include <colorspace_fragment>
}`;
    const giroU = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...v.giroU)));
    const defines = { NP, PASOS: por(12, 8, 5), OCT: por(5, 4, 3), OCR: por(3, 2, 2), OCN: por(4, 3, 2) };
    if (baja) defines.BAJA = 1;
    if (v.cosida) defines.TELA = 1;
    const surfMat = ctx.track(new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, defines,
      uniforms: {
        ...comunes, ...US,
        uR0: { value: C(v.roca[0]) }, uR1: { value: C(v.roca[1]) }, uR2: { value: C(v.roca[2]) }, uMarCol: { value: C(v.mar) }, uMar: { value: v.nivelMar },
        uF: { value: v.freq }, uMont: { value: v.mont }, uRel: { value: v.relieve },
        uN0: { value: C(v.neb[0]) }, uN1: { value: C(v.neb[1]) }, uN2: { value: C(v.neb[2]) }, uN3: { value: C(v.neb[3]) }, uNebF: { value: v.nebF }, uGiroU: { value: giroU },
        uGrosor: { value: v.grosor }, uEstrecha: { value: v.estrecha },
        uQ: { value: new THREE.Vector4(...v.otro) }, uQA: { value: C(v.otroCol[0]) }, uQB: { value: C(v.otroCol[1]) }, uQe: { value: new V3(...v.otroEje) }, uQl: { value: new V3(...v.otroLuz) }, uQanillo: { value: v.otroAnillo ? 1 : 0 },
        uCiv: { value: civ }, uCivColor: { value: C(v.civColor) },
        ...(v.cosida ? { uT: { value: v.tela.map(C) } } : {}),
      },
    }));
    // esfera con el «ecuador» sobre la grieta y más anillos cerca de ella, para que el borde levantado tenga malla
    const malla = (() => {
      const nu = por(288, 168, 76), nv = por(120, 70, 34), p0 = S[0], pos = [], idx = [];
      const P = new V3();
      for (let j = 0; j <= nv; j++) {
        const s = j / nv * 2 - 1, vv = (Math.PI / 2) * (0.42 * s + 0.58 * s * s * s);
        for (let i = 0; i <= nu; i++) { const u = (i / nu * 2 - 1) * Math.PI; enSenda({ ...p0, off: 0 }, u, vv, P); pos.push(P.x, P.y, P.z); }
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; if (j > 0) idx.push(a, a + 1, b + 1); if (j < nv - 1) idx.push(a, b + 1, b); }
      const g = ctx.track(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      return g;
    })();
    const surf = new THREE.Mesh(malla, surfMat);
    surf.name = 'grieta';
    cuerpo.add(surf);

    return { root, mesh: surf };
  },
};
