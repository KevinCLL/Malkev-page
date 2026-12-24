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
  zonasGravedad: ['invertida', 'ligera', 'oscilante'], // en el borde las cosas dudan entre caer aquí o allí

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
    const az = 0.15 + rng.range(-0.12, 0.12), el = 0.22 + rng.range(-0.1, 0.1);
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
      const p = senda({ Y: rumbo(incl), ua: -rng.range(1.2, 1.75) * (cosida ? 0.66 : 1), ub: rng.range(1.2, 1.75) * (cosida ? 0.66 : 1), W: cosida ? rng.range(0.125, 0.155) : rng.range(0.16, 0.225), A: rng.range(0.06, 0.16), k: rng.range(1.3, 2.4), fi: rng.range(-0.3, 0.3) + (rng.chance(0.5) ? Math.PI : 0), zig: cosida ? 0 : rng.range(0.025, 0.05), pw: rng.range(0.55, 0.8) });
      if (!cosida) for (let i = 0, n = rng.int(1, 2); i < n; i++) rama(p, (i ? -1 : 1) * rng.range(0.25, 0.6), rng.range(0.7, 1.15) * rng.sign(), rng.range(0.45, 0.8), rng.range(0.045, 0.07));
    } else if (forma === 'rayo') {
      const p = senda({ Y: rumbo(incl), ua: -rng.range(1.3, 1.9), ub: rng.range(1.3, 1.9), W: rng.range(0.145, 0.185), zig: rng.range(0.13, 0.18), fz: rng.range(1.5, 2.1), pw: rng.range(0.5, 0.7) });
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
      senda({ Y: rumbo(rng.range(-0.14, 0.14)), ua: -rng.range(0.88, 1.08), ub: rng.range(0.88, 1.08), W: rng.range(0.118, 0.146), A: rng.range(0.3, 0.38), k: rng.range(1.15, 1.45), fi: -Math.PI / 2, zig: 0, pw: 0.6 });
    } else {
      senda({ Y: rumbo(rng.range(0.35, 1.3) * rng.sign()), ua: -rng.range(0.95, 1.15), ub: rng.range(0.95, 1.15), W: rng.range(0.115, 0.142), A: rng.range(0.2, 0.29), k: rng.range(2.2, 2.9), fi: rng.chance(0.5) ? Math.PI : 0, zig: 0, pw: 0.6 });
    }
    const Wmax = Math.max(...sendas.map(s => s.W));

    /* ---------- lo que hay al otro lado ---------- */
    const tilt = rng.range(-0.3, 0.3);
    // el planeta de dentro se coloca detrás del centro de la grieta visto de frente (en ejes del mundo, sin el giro)
    const M0 = punto(sendas[0], sendas[0].off), Mw = [M0[0] * Math.cos(tilt) - M0[1] * Math.sin(tilt), M0[0] * Math.sin(tilt) + M0[1] * Math.cos(tilt), M0[2]];
    const mira = uni([Mw[0] - 0.68, Mw[1] - 1.13, Mw[2] - 4.5]), fondo = rng.range(0.95, 1.25);
    const dentro = [0, 1, 2].map(i => Mw[i] + mira[i] * fondo + rng.range(-0.035, 0.035));
    const conAnillo = rng.chance(0.55), nebN = { violeta: 'rosa', dorada: 'color miel', verde: 'verde menta', roja: 'escarlata', cosida: 'de algodón' }[vk];
    const civNivel = rng.weighted(this.civilizacion.map((w, i) => [i, w]));
    const radioKm = Math.round(rng.range(3500, 11000));
    const conMar = !cosida && rng.chance(0.38);
    const visual = {
      variante: vk, forma, cosida,
      sendas,
      grosor: cosida ? 0.05 : Math.min(0.15, 0.075 + Wmax * 0.22), estrecha: cosida ? 0.012 : Math.min(0.04, Wmax * 0.2),
      alza: cosida ? 0.022 : rng.range(0.035, 0.058),
      roca: pal.roca || pal.tela.slice(0, 3), tela: pal.tela || null, mar: pal.mar ?? 0, nivelMar: conMar ? rng.range(-0.18, 0.02) : -9,
      freq: cosida ? rng.range(1.9, 2.5) : rng.range(1.5, 2.5), mont: rng.range(0.45, 0.95), relieve: rng.range(0.75, 1.15),
      luz: pal.luz, neb: pal.neb, nebF: rng.range(5.5, 9.5),
      // planeta del otro lado: x, y, z (respecto al centro) y radio
      otro: [dentro[0], dentro[1], dentro[2], Math.max(0.1, Math.min(0.21, Wmax * (cosida ? 0.95 : 0.9))) * rng.range(0.92, 1.12)],
      otroCol: [pal.neb[3], pal.neb[2]], otroAnillo: conAnillo, otroEje: uni([rng.range(-0.6, 0.6), 1, rng.range(0.25, 0.75)]), otroLuz: uni([rng.range(0.5, 1) * rng.sign(), rng.range(0.1, 0.7), rng.range(0.15, 0.55)]),
      giroU: [rng.range(0, 6.283), rng.range(0, 6.283), rng.range(0, 6.283)],
      paso: cosida ? rng.range(0.15, 0.19) : 0, puntada: cosida ? rng.pick(['simple', 'cruz', 'zigzag']) : null,
      semilla: [rng.range(-40, 40), rng.range(-40, 40), rng.range(-40, 40)],
      atmo: { color: pal.atmo, strength: cosida ? 0.5 : rng.range(0.5, 0.75), shell: 1.1, nightGlow: 0.03 },
      rings: cosida ? 0.08 : 0.14, ringHue: rng.range(0.6, 0.95),
      extent: cosida ? 1.36 : 1.2, radioGravedad: 1.085, sombras: true, radioSombras: cosida ? 1.036 : 1.062,
      // la monda da la vuelta entera y puede girar; las demás se mecen (update) para no dar nunca la espalda
      spin: forma === 'monda' ? rng.range(0.018, 0.035) * rng.sign() : 0, vaiven: forma === 'monda' ? 0 : rng.range(0.38, 0.55), ritmo: rng.range(0.035, 0.05) * rng.sign(), tilt,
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

  *build(v, ctx) { // los yield reparten la construcción en trozos cortos (generatePlanetPorPasos)
    const { THREE } = ctx;
    const nivel = ctx.detail.nivel, alta = nivel === 'alta', baja = nivel === 'baja';
    const por = (a, m, b) => (alta ? a : baja ? b : m);
    const rng = ctx.rng, civ = v.civ | 0;
    const V3 = THREE.Vector3;
    const C = (hex) => new THREE.Color(hex);
    const tmpBlanco = new THREE.Color(1, 1, 1), tmpGris = new THREE.Color(0.36, 0.36, 0.4);
    const root = new THREE.Group();
    // el centro de la grieta empieza mirando al frente: los datos se giran para descontar el giro inicial aleatorio
    // del núcleo (así el suelo comparte ejes con las zonas gravitatorias, sin nodos intermedios)
    const giradora = ctx.tilt?.children?.[0], giro0 = giradora?.rotation.y ?? 0, giroD = v.acopladoMarea ? 2.79 : -giro0;
    const EJE_Y = new V3(0, 1, 0), deFrente = (n) => n.applyAxisAngle(EJE_Y, giroD), aFrente = (n) => n.clone().applyAxisAngle(EJE_Y, -giroD);

    /* ---------- la misma senda en JS ---------- */
    const S = v.sendas.map(p => { const X = deFrente(new V3(...p.X)), Y = deFrente(new V3(...p.Y)); return { ...p, X, Y, Z: X.clone().cross(Y) }; });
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

    const SENDA = ctx.CERO_GLSL + /* glsl */`
uniform vec4 uPA[NP];uniform vec4 uPB[NP];uniform vec4 uPC[NP];uniform vec4 uPD[NP];uniform vec4 uPE[NP];uniform float uPaso;
float h1(float x){x=fract(x*0.1031);x*=x+33.33;x*=x+x;return fract(x);}
float jag(float x){float i=floor(x);return mix(h1(i),h1(i+1.0),x-i)*2.0-1.0;}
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
  // borde dentado a tres escalas; si la grieta da la vuelta, periódico en el ángulo
  bool vu=E.x>1.5;float wj=w,q=vu?atan(e.y,e.x+(e.y==0.0&&e.x==0.0?1.0:0.0))/6.2831853+0.5:uc*6.0+sg*31.0+D.z;
  for(int k=uMxCero;k<3;k++){
    float N=k==0?(vu?7.0:1.0):k==1?(vu?26.0:2.9):(vu?71.0:7.7),O=k==0?0.0:k==1?57.0:83.0,x=q*N+(vu?0.0:O),i0=floor(x),i1=i0+1.0;
    float y=mix(h1(vu?mod(i0,N)+(D.z+O):i0),h1(vu?mod(i1,N)+(D.z+O):i1),x-i0)*2.0-1.0;
    wj+=y*E.w*(k==0?w*0.36:min(w,0.05)*(k==1?(vu?0.75:0.4):(vu?0.36:0.18)));
  }
  float ur=uc-D.w,l=length(e);
  pc=(A.xyz*cos(ur)+B.xyz*sin(ur))*cos(c)+Z*sin(c);
  return vec4(l-wj,l-w,uc,sg);
}
void grieta(vec3 n,out float dj,out float ds,out vec3 pc,out vec2 us){
  dj=9.0;ds=9.0;pc=n;us=vec2(0.0);
  for(int i=uMxCero;i<NP;i++){vec3 c;vec4 q=senda(n,i,c);dj=min(dj,q.x);if(q.y<ds){ds=q.y;pc=c;us=q.zw;}}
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
uniform vec3 uN0;uniform vec3 uN1;uniform vec3 uN2;uniform vec3 uN3;uniform float uNebF;uniform float uNebK;uniform mat3 uGiroU;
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
  vec3 w=vec3(0.0);float a=0.0,f1=0.0,f2=0.0;
  for(int j=uMxCero;j<6;j++){ // todos los ruidos desde un solo sitio
    float y=fbm(j==0?p*0.55:j==1?p*0.55+17.0:j==2?p*0.42+31.0:j==3?p+w*0.75:j==4?p*1.5+w*1.3+a*0.5:p*0.95+w*1.7-9.0,j==3?OCN:1);
    if(j==0)w.x=y;else if(j==1)w.y=y;else if(j==2)w.z=y;else if(j==3)a=y;else if(j==4)f1=1.0-abs(y);else f2=1.0-abs(y);
  }
  float d=smoothstep(-0.38,0.72,a);
  // parámetro de impacto respecto al planeta de dentro: la nebulosa es más viva a su alrededor desde cualquier ángulo
  vec3 oc=ro-uQ.xyz;float tb=-dot(oc,rd);float im=length(oc+rd*tb);
  float cor=exp(-im*im/0.16);
  vec3 gas=mix(uN1,uN3,smoothstep(0.05,0.65,w.z));
  vec3 c=uN0*(0.4+0.8*d);
  c+=gas*pow(max(d,0.0),1.7)*(uNebK*0.42+0.62*cor);
  c+=uN2*(pow(max(f1,0.0),7.0)*d*0.55+pow(max(d,0.0),6.0)*0.45)*(uNebK*0.42+0.8*cor);
  float polvo=smoothstep(0.35,0.95,f2)*smoothstep(0.95,0.25,a+0.35);
  c*=1.0-0.82*polvo;
  float vela=(1.0-0.55*polvo)*(1.0-0.3*d);
  #ifdef BAJA
  c+=mix(vec3(1.0),uN2,0.25)*estrellas(q,58.0,0.66)*vela*2.1;
  #else
  for(int j=uMxCero;j<2;j++)c+=mix(vec3(1.0),j==0?uN2:uN3,j==0?0.25:0.35)*estrellas(j==0?q:q.zxy,j==0?58.0:112.0,j==0?0.66:0.5)*vela*(j==0?2.1:1.0);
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
    float ban=0.0;for(int j=uMxCero;j<2;j++)ban=snoise(j==0?pn*3.0+uSeed:vec3(lat*5.0,lat*2.0,1.0)+ban*0.35+uSeed.zxy);ban=ban*0.5+0.5;
    float l=smoothstep(-0.12,0.9,dot(pn,uQl));
    vec3 cp=mix(uQA*0.7,uQB,ban)*(l*0.95+0.035);
    float f=pow(max(1.0-max(dot(pn,-rd),0.0),0.0),3.0);
    cp+=uQB*f*(0.25+0.9*l);
    if(uQanillo>0.5&&ta>tq){c=mix(c,an,aa);aa=0.0;}
    c=mix(c,cp,mask);
  }
  return mix(c,an,aa);
}
/* ----- paredes del corte ----- */
float hueco(vec3 p){
  float r=length(p);vec3 n=p/r,c;float s=clamp((1.0-r)/uGrosor,0.0,1.0),d=9.0;
  for(int i=uMxCero;i<NP;i++)d=min(d,senda(n,i,c).x);
  return d+uEstrecha*(s*0.8+0.2*floor(s*4.0)*0.25*1.0);
}
vec3 dentro(vec3 p0,vec3 rd,vec3 n,vec2 us,vec3 L,float pul){
  float R1=1.0-uGrosor,b=dot(p0,rd),h=b*b-dot(p0,p0)+R1*R1;
  float tf=(h>0.0&&b<0.0)?-b-sqrt(h):max(-2.0*b,0.02);
  float dt=tf/float(PASOS),t=0.0,ta=0.0,d=0.0;bool pared=false;
  int fin=PASOS; // avanza hasta tocar la pared y luego afina en cuatro mitades, con una sola llamada a hueco()
  for(int i=uMxCero;i<PASOS+4;i++){
    if(i>=fin)break;float m;if(pared)m=0.5*(ta+t);else{ta=t;t+=dt;m=t;}
    float y=hueco(p0+rd*m);if(pared){if(y>0.0)t=m;else ta=m;}else{d=y;if(y>0.0){pared=true;fin=i+5;}}
  }
  if(pared){
    vec3 p=p0+rd*t;float s=clamp((1.0-length(p))/uGrosor,0.0,1.0);
    vec3 np=normalize(p);
    float g=0.0,ven=0.0;for(int j=uMxCero;j<2;j++){float y=snoise(j==0?np*31.0+uSeed+s*2.0:np*24.0-uSeed+vec3(0.0,s*3.0-uTime*0.05,0.0));if(j==0)g=y;else ven=pow(max(1.0-abs(y),0.0),7.0);}
    float es=fract(s*5.0+g*0.35);float estr=0.55+0.45*smoothstep(0.0,0.25,es)*smoothstep(1.0,0.8,es);
    vec3 roca=mix(uR0,uR1,0.35+0.4*g)*estr;
    #ifdef TELA
    roca=mix(vec3(0.62,0.56,0.5),vec3(0.9,0.86,0.8),0.5+0.5*g)*(0.55+0.45*estr); // guata de algodón
    #endif
    vec3 c=roca*(max(dot(np,L),0.0)*uLightColor*0.55*(1.0-s)+0.02);
    float cal=exp(-(1.0-s)*2.2);
    #ifdef TELA
    return c+uG*roca*(0.16+0.75*s*s)*pul+mix(uG,vec3(1.0),0.4)*cal*cal*cal*0.55*pul;
    #endif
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
// retales: Voronoi que devuelve los vectores al centro propio y al del retal vecino
void retal(vec3 p,out vec3 r1,out vec3 r2){
  vec3 b=floor(p),f=p-b;float d1=8.0,d2=8.0;r1=vec3(1.0);r2=vec3(2.0);
  for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec3 g=vec3(float(i),float(j),float(k)),r=g+0.12+0.76*hash33(b+g)-f;float d=dot(r,r);
    if(d<d1){d2=d1;r2=r1;d1=d;r1=r;}else if(d<d2){d2=d;r2=r;}
  }
}
vec3 tono(float i){i=mod(i,5.0);return i<0.5?uT[0]:i<1.5?uT[1]:i<2.5?uT[2]:i<3.5?uT[3]:uT[4];}
#else
float altura(vec3 n){
  vec3 p=n*uF+uSeed;float b=0.0,r=0.0;for(int j=uMxCero;j<2;j++){float y=mxRuido(j==0?p:p*1.9+vec3(3.1,7.7,1.3),j==0?OCT:OCR,j==1);if(j==0)b=y;else r=y;}
  return b*0.62+(r-0.55)*uMont*smoothstep(-0.25,0.35,b);
}
#endif
vec3 terreno(vec3 n,vec3 L,vec3 V,float dj,float ds,vec3 pc,vec2 us,float pul){
  vec3 t1=normalize(cross(n,abs(n.y)<0.9?vec3(0.0,1.0,0.0):vec3(1.0,0.0,0.0))),t2=cross(n,t1);
  vec3 tc=normalize(pc-n*dot(n,pc)+1e-5);         // hacia la grieta
  float cerca=exp(-max(ds,0.0)/0.13);
  vec3 N=n,alb;float esp=0.0,mar=0.0;
  #ifdef TELA
  vec3 on=vec3(0.0);vec2 on2=vec2(0.0);for(int j=uMxCero;j<5;j++){float y=snoise(j==0?n*2.0+uSeed.zxy:j==1?n*2.0+5.0:j==2?n*2.0+uSeed.yzx:j==3?n*9.0+uSeed:n*9.0-uSeed);if(j==0)on.x=y;else if(j==1)on.y=y;else if(j==2)on.z=y;else if(j==3)on2.x=y;else on2.y=y;}
  vec3 p=n*uF+uSeed+0.16*on;
  vec3 r1,r2;retal(p,r1,r2);vec3 c1=p+r1,ve=normalize(r2-r1);
  float e=dot(0.5*(r1+r2),ve),id=floor(hash13(c1*3.7)*5.0),k2=hash13(c1*5.1+3.0); // e: distancia a la costura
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
  float lc=dot(r1+r2,normalize(cross(cn,ve)))*26.0,li=smoothstep(0.013+fp,0.007,abs(e-0.062))*smoothstep(-0.35-fp*20.0,-0.1+fp*20.0,sin(lc));
  alb=mix(alb,vec3(0.96,0.92,0.84),li*0.8*smoothstep(0.05,0.015,fp));
  alb*=0.45+0.55*smoothstep(0.0,0.035,e);
  alb*=0.93+0.14*hash13(floor(n*330.0))*smoothstep(0.02,0.005,gPx);
  vec3 rr=r-n*dot(r,n);
  vec3 bv=ve-n*dot(ve,n);N=normalize(n+bv*(1.0-smoothstep(0.0,0.2,e))*0.62+rr*0.16+(t1*on2.x+t2*on2.y)*0.045);
  // frunces hacia cada puntada
  vec3 lon=cross(n,tc);
  N=normalize(N+lon*cos(2.0*PI*us.x/max(uPaso,0.01)*1.0+PI)*exp(-max(ds,0.0)/0.06)*0.7-tc*exp(-max(ds,0.0)/0.045)*0.8);
  #else
  #ifdef BAJA
  float h=altura(n),hx=0.0,hy=0.0,ep=1.0;
  #else
  float h=0.0,hx=0.0,hy=0.0,ep=0.007;for(int j=uMxCero;j<3;j++){float y=altura(j==0?n:normalize(n+(j==1?t1:t2)*ep));if(j==0)h=y;else if(j==1)hx=y-h;else hy=y-h;}
  #endif
  mar=smoothstep(uMar+0.006,uMar-0.006,h);
  float z=clamp((h+0.45)/1.05,0.0,1.0);
  alb=mix(uR0,uR1,smoothstep(0.05,0.5,z));alb=mix(alb,uR2,smoothstep(0.5,0.92,z));
  float pend=length(vec2(hx,hy))/ep;
  alb*=1.0-0.45*smoothstep(0.8,3.2,pend);
  N=normalize(n-(t1*hx+t2*hy)*(0.17*uRel/ep));
  // corteza rota cerca de la grieta: losas inclinadas con juntas calientes
  float g7=0.0,g8=0.0,ca=0.0;for(int j=uMxCero;j<3;j++){float y=snoise(j==0?n*4.3+uSeed.zxy:j==1?n*4.3-uSeed:n*2.3+uSeed.yzx+vec3(g7,-g7,g7)*0.16);if(j==0)g7=y;else if(j==1)g8=y;else ca=abs(y);}
  vec3 vc=voronoi(n*8.5+uSeed+0.9*vec3(g7,g8,-g7));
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
  #ifdef TELA
  c+=mix(uG,vec3(1.0),0.4)*exp(-max(dj,0.0)/max(0.003,gPx*0.8))*0.7*pul;
  #else
  c+=mix(uG,vec3(1.0),0.4)*exp(-max(dj,0.0)/max(0.0045,gPx*0.8))*1.15*pul;
  float jn=smoothstep(0.03+gPx*8.0,0.0,vc.y-vc.x)*(1.0-mar)*smoothstep(0.35,0.75,cerca+g7*0.22+(vc.z-0.5)*0.35);
  c+=mix(uG,vec3(1.0),0.3*cerca)*jn*cerca*1.15*pul;
  // fisuras capilares que recorren el resto del planeta: la grieta tiene parientes
  float tr=smoothstep(0.0,0.5,h*0.8+g7*0.45+0.12)*(1.0-mar);
  c+=uG*(smoothstep(0.012+gPx*2.2,0.0,ca)*0.75+smoothstep(0.09,0.0,ca)*0.07)*tr*pul;
  #endif
  // civilización: farolas en el paseo del borde y ciudades que crecen hacia dentro
  if(uCiv>0.5){
    float noche=1.0-smoothstep(-0.14,0.1,nl);
    float orilla=smoothstep(0.34,0.05,ds)*smoothstep(0.004,0.02,dj);
    vec3 vs=voronoi(n*(uCiv<2.5?44.0:62.0)+uSeed.yzx);
    float reg=smoothstep(0.55-0.1*uCiv,0.95-0.1*uCiv,snoise(n*5.0+uSeed.zxy)*0.5+0.5+orilla*0.25);
    float vent=smoothstep(0.2,0.02,vs.x)*step(0.62-0.07*uCiv,vs.z)*reg*orilla;
    if(uCiv<1.5)vent*=0.25;
    vent+=civLights(n,uCiv,uSeed*0.3)*(uCiv>2.5?0.12+0.06*(uCiv-3.0)+0.8*smoothstep(0.5,0.08,ds):0.25)*(0.12+1.35*smoothstep(0.42,0.08,vs.x)*step(0.3,vs.z));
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
        uN0: { value: C(v.neb[0]) }, uN1: { value: C(v.neb[1]) }, uN2: { value: C(v.neb[2]) }, uN3: { value: C(v.neb[3]) }, uNebF: { value: v.nebF }, uNebK: { value: v.cosida ? 1.9 : 1 }, uGiroU: { value: giroU },
        uGrosor: { value: v.grosor }, uEstrecha: { value: v.estrecha },
        uQ: { value: new THREE.Vector4(...v.otro) }, uQA: { value: C(v.otroCol[0]) }, uQB: { value: C(v.otroCol[1]) }, uQe: { value: new V3(...v.otroEje) }, uQl: { value: new V3(...v.otroLuz) }, uQanillo: { value: v.otroAnillo ? 1 : 0 },
        uCiv: { value: civ }, uCivColor: { value: C(v.civColor) },
        ...(v.cosida ? { uT: { value: v.tela.map(C) } } : {}),
      },
    }));
    // esfera con el «ecuador» sobre la grieta y más anillos cerca de ella, para que el borde levantado tenga malla
    const malla = yield* (function* () {
      const nu = por(288, 168, 76), nv = por(120, 70, 34), p0 = S[0], pos = [], idx = [];
      const P = new V3();
      for (let j = 0; j <= nv; j++) {
        if (j % 16 === 15) yield 'malla';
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
    root.add(surf);

    /* ================= geometría que sobresale ================= */
    const UP = new V3(0, 1, 0), tA = new V3(), tB = new V3(), tC = new V3(), M4 = new THREE.Matrix4();
    const inst = (geo, mat, n, nombre) => { const m = ctx.track(new THREE.InstancedMesh(geo, mat, n)); m.name = nombre; m.frustumCulled = false; root.add(m); return m; };
    // punto al azar sobre la grieta (dentro si lat = 0..1 de la semianchura), con más probabilidad donde es ancha
    const pesos = S.map(p => (p.tap > 1.5 ? p.W * 2.4 : (p.ub - p.ua) * p.W * (Math.abs(p.off) > 1 ? 0.5 : 1)));
    const pesoT = pesos.reduce((a, b) => a + b, 0);
    const azar = (lat, out) => {
      let x = rng() * pesoT, i = 0;
      while (i < NP - 1 && (x -= pesos[i]) > 0) i++;
      const p = S[i];
      if (p.tap > 1.5) { const ang = rng.range(-Math.PI, Math.PI), l = lat * anchoJ(p, 0, 1, ang); enSenda(p, Math.cos(ang) * l, centro(p, 0) + Math.sin(ang) * l, out); return { p, u: 0, w: p.W }; }
      let u = 0; for (let k = 0; k < 8; k++) { u = rng.range(p.ua, p.ub); if (ancho(p, u) > p.W * rng()) break; }
      const sg = rng.sign(); enSenda(p, u, centro(p, u) + sg * lat * anchoJ(p, u, sg), out);
      return { p, u, w: ancho(p, u) };
    };
    // dirección tangente en n que se aleja de la grieta (gradiente de la distancia)
    const afuera = (n, out) => {
      const e = 0.012; tA.crossVectors(Math.abs(n.y) < 0.9 ? UP : tB.set(1, 0, 0), n).normalize(); tB.crossVectors(n, tA);
      const d0 = dist(n), dx = dist(tC.copy(n).addScaledVector(tA, e).normalize()) - d0, dy = dist(tC.copy(n).addScaledVector(tB, e).normalize()) - d0;
      return out.copy(tA).multiplyScalar(dx).addScaledVector(tB, dy).normalize();
    };
    const recorrido = function* (cb, paso) { // recorre los dos bordes de todas las sendas
      for (const p of S) {
        yield 'bordes';
        if (p.tap > 1.5) { const n = Math.max(6, Math.round(6.283 * p.W / paso)); for (let i = 0; i < n; i++) { const a = (i + rng.range(-0.3, 0.3)) / n * 6.283 - Math.PI, l = anchoJ(p, 0, 1, a); cb(p, Math.cos(a) * l, centro(p, 0) + Math.sin(a) * l, p.W); } continue; }
        for (let u = p.ua + paso * rng(); u < p.ub; u += paso * rng.range(0.7, 1.3)) { if (Math.abs(p.off) > 1 && Math.abs(u - p.off) > 3.2) continue; if (Math.abs(p.off) < 1 && Math.abs(u) > 3.2) continue; for (const sg of [-1, 1]) cb(p, u + rng.range(-0.3, 0.3) * paso, centro(p, u) + sg * anchoJ(p, u, sg), ancho(p, u)); }
      }
    };

    /* ---------- losas y fragmentos de corteza ---------- */
    if (!v.cosida) {
      // bloque irregular: tapa plana con terreno, costados y punta inferior
      const bloque = (n, alto, punta) => {
        const pos = [], tapa = [], ring = (f, y, j) => Array.from({ length: n }, (_, i) => { const a = (i + rng.range(-0.34, 0.34)) / n * 6.283, k = f * rng.range(0.58, 1.18); return [Math.cos(a) * k, y + rng.range(-j, j), Math.sin(a) * k]; });
        const A = ring(1, alto, 0.05), B = A.map(q => [q[0] * rng.range(0.72, 0.98), -alto * rng.range(0.2, 0.7), q[2] * rng.range(0.72, 0.98)]), c = [rng.range(-0.3, 0.3), alto * rng.range(1.25, 1.7), rng.range(-0.3, 0.3)], d = [rng.range(-0.25, 0.25), -punta, rng.range(-0.25, 0.25)];
        const tri = (a, b, e, t) => { pos.push(...a, ...b, ...e); tapa.push(t, t, t); };
        for (let i = 0; i < n; i++) { const k = (i + 1) % n; tri(c, A[k], A[i], 1); tri(A[i], A[k], B[k], 0); tri(A[i], B[k], B[i], 0); tri(d, B[i], B[k], 0); }
        const g = ctx.track(new THREE.BufferGeometry());
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('aTapa', new THREE.Float32BufferAttribute(tapa, 1));
        g.computeVertexNormals();
        return g;
      };
      const rocaMat = ctx.track(new THREE.ShaderMaterial({
        vertexShader: /* glsl */`
${OBJ}
uniform float uTime;
attribute vec4 aMov;attribute vec4 aLuz;attribute float aTapa;
varying vec3 vN;varying vec3 vP;varying vec3 vL;varying vec3 vC;varying float vTapa;varying vec4 vLu;varying float vTono;varying vec3 vLoc;
vec3 rot(vec3 v,vec3 k,float a){return v*cos(a)+cross(k,v)*sin(a)+k*dot(k,v)*(1.0-cos(a));}
void main(){
  vec3 c=instanceMatrix[3].xyz,up=normalize(c),eje=normalize(vec3(sin(aMov.x*7.0),0.35,cos(aMov.x*5.0)));
  float a=aMov.w>1.0?uTime*aMov.y+aMov.x:aMov.w*sin(uTime*aMov.y+aMov.x);
  vec3 lp=rot(position,eje,a),ln=rot(normal,eje,a);
  mat3 I=mat3(instanceMatrix);
  vP=c+I*lp+up*aMov.z*sin(uTime*0.33+aMov.x*3.0);
  vec3 s2=vec3(dot(I[0],I[0]),dot(I[1],I[1]),dot(I[2],I[2]));
  vN=normalize(I*(ln/s2));
  vL=normalize(aObj(uLightDir));vC=aObj(cameraPosition-modelMatrix[3].xyz);
  vTapa=aTapa;vLu=aLuz;vTono=fract(aMov.x*1.7);vLoc=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.0);
}`,
        fragmentShader: /* glsl */`
uniform vec3 uLightColor;uniform float uTime;uniform vec3 uSeed;uniform vec3 uG;uniform vec3 uR0;uniform vec3 uR1;uniform vec3 uR2;
varying vec3 vN;varying vec3 vP;varying vec3 vL;varying vec3 vC;varying float vTapa;varying vec4 vLu;varying float vTono;varying vec3 vLoc;
${ctx.NOISE_GLSL}
void main(){
  vec3 N=normalize(vN),L=normalize(vL),V=normalize(vC-vP),up=normalize(vP);
  float g=snoise(vP*26.0+vTono*20.0)*0.5+0.5;
  vec3 a=mix(mix(uR0,uR1,0.25+0.6*g),mix(uR1,uR2,0.1+0.75*g),vTapa*0.9);a*=0.62+0.45*vTono;
  float dia=smoothstep(-0.12,0.14,dot(up,L)),d=max(dot(N,L),0.0)*dia;
  vec3 c=a*(d*uLightColor*1.0+0.018);
  float r=max(dot(N,normalize(vLu.xyz)),0.0);
  c+=(a*0.9+0.08)*uG*(r*1.5+0.12)*vLu.w;
  c+=uG*(1.0-vTapa)*smoothstep(0.1,-0.9,vLoc.y)*0.35*vLu.w;
  c+=mix(uG,uLightColor,0.5)*pow(max(1.0-max(dot(N,V),0.0),0.0),3.0)*0.12*(dia+vLu.w*0.4);
  gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
}`,
        uniforms: { ...comunes, uR0: surfMat.uniforms.uR0, uR1: surfMat.uniforms.uR1, uR2: surfMat.uniforms.uR2 },
      }));
      const ex = new V3(), ey = new V3(), ez = new V3(), n = new V3(), out = new V3(), q = new THREE.Quaternion();
      const montar = (geo, lista, nombre) => {
        const m = inst(geo, rocaMat, Math.max(1, lista.length), nombre), mov = new Float32Array(lista.length * 4), lu = new Float32Array(lista.length * 4);
        lista.forEach((o, i) => { m.setMatrixAt(i, o.m); mov.set(o.mov, i * 4); lu.set(o.luz, i * 4); });
        m.count = lista.length;
        geo.setAttribute('aMov', new THREE.InstancedBufferAttribute(mov, 4));
        geo.setAttribute('aLuz', new THREE.InstancedBufferAttribute(lu, 4));
        m.instanceMatrix.needsUpdate = true;
      };
      const losas = [];
      yield* recorrido((p, u, vv, w) => {
        if (w < 0.02 || losas.length >= por(420, 220, 70)) return;
        enSenda(p, u, vv, n);
        const d = dist(n); if (d < -0.006 || d > 0.03) return;
        afuera(n, out);
        const t = rng(), s = (0.016 + 0.044 * t * t) * (0.55 + 0.45 * Math.min(1, w / 0.14)), th = rng.range(0.3, 0.95);
        n.addScaledVector(out, s * rng.range(0.1, 0.55)).normalize();
        ex.crossVectors(out, n).normalize();
        q.setFromAxisAngle(n, rng.range(-0.55, 0.55)); ex.applyQuaternion(q); out.applyQuaternion(q);
        ey.copy(n).multiplyScalar(Math.cos(th)).addScaledVector(out, Math.sin(th)); // la cara de la grieta queda en alto
        ez.crossVectors(ex, ey);
        M4.makeBasis(ex.multiplyScalar(s * rng.range(0.8, 1.5)), ey.multiplyScalar(s * rng.range(0.8, 1.2)), ez.multiplyScalar(s * rng.range(0.9, 1.4)));
        M4.setPosition(tC.copy(n).multiplyScalar(1 + v.alza * 0.72 + s * 0.22));
        afuera(n, out);
        losas.push({ m: M4.clone(), mov: [rng.range(0, 40), 0, 0, 0], luz: [-out.x - n.x * 0.25, -out.y - n.y * 0.25, -out.z - n.z * 0.25, rng.range(0.8, 1.15)] });
      }, por(0.036, 0.055, 0.13));
      yield 'losas'; montar(bloque(6, 0.34, 0.75), losas.filter((_, i) => i % 2), 'losas');
      montar(bloque(5, 0.42, 0.9), losas.filter((_, i) => !(i % 2)), 'losas');
      // islotes grandes (pocos, hacia los bordes para no tapar la ventana) y esquirlas pequeñas
      const islas = [], esq = [];
      const nI = por(26, 18, 8), nE = por(150, 80, 22);
      for (let i = 0; i < nI + nE; i++) {
        const isla = i < nI, t = rng();
        const { w } = azar(isla ? rng.range(0.72, 1.25) : Math.sqrt(rng()) * 1.1, n);
        if (w < 0.03) continue;
        const h = isla ? rng.range(0.05, 0.13) + 0.07 * t : 0.03 + 0.24 * Math.pow(rng(), 1.7);
        const s = isla ? (0.013 + 0.036 * t * t) * (0.6 + 0.4 * Math.min(1, w / 0.14)) : 0.0035 + 0.0085 * Math.pow(rng(), 2);
        ex.set(...rng.dir()).cross(n).normalize(); ey.copy(n).addScaledVector(ex, rng.range(-0.25, 0.25)).normalize(); ex.crossVectors(ey, tB.set(...rng.dir())).normalize(); ez.crossVectors(ex, ey);
        M4.makeBasis(ex.multiplyScalar(s * rng.range(0.8, 1.35)), ey.multiplyScalar(s * rng.range(0.8, 1.3)), ez.multiplyScalar(s * rng.range(0.8, 1.35)));
        M4.setPosition(tC.copy(n).multiplyScalar(1 + h));
        const f = Math.exp(-h / 0.16);
        (isla ? islas : esq).push({ m: M4.clone(), mov: [rng.range(0, 40), isla ? rng.range(0.12, 0.3) : rng.range(0.08, 0.35) * rng.sign(), rng.range(0.004, 0.012), isla ? rng.range(0.06, 0.18) : 2], luz: [-n.x, -n.y, -n.z, f * 0.95] });
      }
      yield 'islotes'; montar(bloque(8, 0.3, 1.3), islas.filter((_, i) => i % 2), 'islotes');
      montar(bloque(7, 0.24, 1.0), islas.filter((_, i) => !(i % 2)), 'islotes');
      montar(bloque(4, 0.5, 0.9), esq, 'esquirlas');
    }

    /* ---------- cortina de luz que se derrama hacia fuera ---------- */
    {
      const pos = [], dat = [], idx = [], n = new V3(), out = new V3(), alto = v.cosida ? 0.13 : 0.25;
      const tira = (f, m, cerrada) => { // f(i) -> { dir, w }
        let prev = -1;
        for (let i = 0; i <= m; i++) {
          const o = f(i / m); let k = Math.min(1, o.w / 0.09); if (dist(o.dir) < -0.02) k = 0;
          afuera(n.copy(o.dir), out);
          const b = pos.length / 3;
          for (const h of [0, 0.45, 1]) { tC.copy(o.dir).addScaledVector(out, h * h * 0.055).normalize().multiplyScalar(0.995 + h * alto * (0.55 + 0.45 * k)); pos.push(tC.x, tC.y, tC.z); dat.push(o.t, h, k); }
          if (prev >= 0) for (const j of [0, 1]) idx.push(prev + j, b + j, b + j + 1, prev + j, b + j + 1, prev + j + 1);
          prev = b;
        }
      };
      const paso = por(0.022, 0.04, 0.09);
      for (const p of S) {
        yield 'bordes';
        if (p.tap > 1.5) { tira((s) => { const a = s * 6.28318 - Math.PI, l = anchoJ(p, 0, 1, a); return { dir: enSenda(p, Math.cos(a) * l, centro(p, 0) + Math.sin(a) * l), w: p.W, t: s * 6.283 * p.W }; }, Math.ceil(6.283 * p.W / paso)); continue; }
        const ua = Math.max(p.ua, p.off - Math.PI), ub = Math.min(p.ub, p.off + Math.PI);
        if (ub - ua < 0.1) continue;
        for (const sg of [-1, 1]) tira((s) => { const u = ua + (ub - ua) * s; return { dir: enSenda(p, u, centro(p, u) + sg * anchoJ(p, u, sg)), w: ancho(p, u), t: u + sg * 20 }; }, Math.ceil((ub - ua) / paso));
      }
      const g = ctx.track(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('aDat', new THREE.Float32BufferAttribute(dat, 3));
      g.setIndex(idx);
      const m = ctx.track(new THREE.ShaderMaterial({
        vertexShader: /* glsl */`
attribute vec3 aDat;uniform float uTime;varying vec3 vD;varying vec3 vW;varying vec3 vCc;
void main(){vD=aDat;vec3 p=position*(1.0+aDat.y*0.02*sin(aDat.x*7.0+uTime*0.3));vec4 w=modelMatrix*vec4(p,1.0);vW=w.xyz;vCc=modelMatrix[3].xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
        fragmentShader: /* glsl */`
uniform vec3 uG;uniform float uTime;varying vec3 vD;varying vec3 vW;varying vec3 vCc;
${ctx.NOISE_GLSL}
void main(){
  float a=snoise(vec3(vD.x*7.0,vD.y*0.6-uTime*0.05,uTime*0.06))*0.5+0.5,b=snoise(vec3(vD.x*31.0,vD.y*0.8-uTime*0.09,3.0+uTime*0.04))*0.5+0.5;
  float h=clamp(vD.y,0.0,1.0),k=pow(max(1.0-h,0.0),2.3)*(0.12+1.1*a*a*(0.35+0.65*b))*clamp(vD.z,0.0,1.0);
  // de frente (mirando por la ventana) casi desaparece; de perfil, en el limbo, se enciende
  float per=1.0-abs(dot(normalize(vW-vCc),normalize(cameraPosition-vW)));
  gl_FragColor=vec4(mix(uG,vec3(1.0),0.3*pow(max(1.0-h,0.0),6.0))*k*(0.05+0.62*per*per),1.0);
  #include <colorspace_fragment>
}`,
        uniforms: { uG, uTime: ctx.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      }));
      const c = new THREE.Mesh(g, m); c.name = 'cortina'; c.renderOrder = 4; root.add(c);
    }

    /* ---------- motas que escapan o caen dentro, despacio ---------- */
    const uAlto = { value: 600 };
    const medir = (o) => { o.onBeforeRender = (rnd) => { const t = rnd.getRenderTarget(); uAlto.value = t ? t.height : rnd.domElement.height; }; return o; };
    {
      const N = por(620, 320, 90), pos = new Float32Array(N * 3), aux = new Float32Array(N * 3), d = new Float32Array(N * 4), n = new V3();
      for (let i = 0; i < N; i++) {
        if (i % 150 === 149) yield 'motas';
        const cae = rng.chance(0.35);
        azar(cae ? rng.range(1.1, 2.1) : Math.sqrt(rng()), n);
        pos.set([n.x, n.y, n.z], i * 3); afuera(n, tC.set(0, 0, 0)); const f = cae ? -0.16 : rng.range(-0.05, 0.05);
        aux.set([tC.x * f, tC.y * f, tC.z * f], i * 3);
        d.set([rng(), rng.range(0.018, 0.05), rng.range(0.5, 1.25) * (rng.chance(0.08) ? 2 : 1), cae ? 1 : 0], i * 4);
      }
      const g = ctx.track(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aDer', new THREE.BufferAttribute(aux, 3)); g.setAttribute('aDat', new THREE.BufferAttribute(d, 4));
      const m = ctx.track(new THREE.ShaderMaterial({
        vertexShader: /* glsl */`
attribute vec3 aDer;attribute vec4 aDat;uniform float uTime;uniform float uAlto;varying float vA;
void main(){
  float l=fract(uTime*aDat.y+aDat.x),s=l*l*(3.0-2.0*l);
  float r=aDat.w>0.5?mix(1.16,0.9,l*l):0.94+0.42*pow(max(l,0.0),0.85);
  vec3 b=normalize(position),t=normalize(cross(b,vec3(0.3,0.9,0.2)));
  vec3 p=normalize(b+aDer*s+t*0.012*sin(uTime*0.4+aDat.x*30.0))*r;
  vA=sin(3.14159*l)*(0.75+0.25*sin(uTime*1.3+aDat.x*50.0));
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  float e=length(modelMatrix[0].xyz);
  gl_PointSize=clamp(aDat.z*0.0125*e*projectionMatrix[1][1]*uAlto*0.5/-mv.z,1.5,24.0);
  gl_Position=projectionMatrix*mv;
}`,
        fragmentShader: /* glsl */`
uniform vec3 uG;uniform vec3 uN2;varying float vA;
void main(){float d=length(gl_PointCoord-0.5)*2.0;float a=exp(-d*d*5.0)*smoothstep(1.0,0.7,d);gl_FragColor=vec4(mix(uG,uN2,0.45)*a*vA*1.7,1.0);
#include <colorspace_fragment>
}`,
        uniforms: { uG, uN2: surfMat.uniforms.uN2, uTime: ctx.uTime, uAlto }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      }));
      const c = medir(new THREE.Points(g, m)); c.name = 'motas'; c.renderOrder = 5; c.frustumCulled = false; root.add(c);
    }

    /* ---------- utilidades para tubos y cintas (hilo, aguja, puentes) ---------- */
    const acum = () => ({ pos: [], nor: [], dat: [], idx: [] });
    const malla2 = (a, mat, nombre) => {
      const g = ctx.track(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.Float32BufferAttribute(a.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(a.nor, 3));
      g.setAttribute('aDat', new THREE.Float32BufferAttribute(a.dat, 4));
      g.setIndex(a.idx);
      const m = new THREE.Mesh(g, mat); m.name = nombre; root.add(m); return m;
    };
    // tubo de sección redonda (o aplanada si se da «arriba»): dat = [tipo, avance 0..1, longitud, al azar]
    const tubo = (a, pts, radio, lados, tipo, az = 0, arriba = null, alto = 1) => {
      const m = pts.length, T = new V3(), N = new V3(), B = new V3(), base = a.pos.length / 3;
      let L = 0;
      N.set(0.31, 0.87, 0.38);
      for (let i = 0; i < m; i++) {
        T.subVectors(pts[Math.min(m - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
        if (i) L += pts[i].distanceTo(pts[i - 1]);
        if (arriba) N.copy(pts[i]).normalize();
        N.addScaledVector(T, -N.dot(T)).normalize(); B.crossVectors(T, N);
        const r = typeof radio === 'function' ? radio(i / (m - 1)) : radio;
        for (let k = 0; k <= lados; k++) {
          const an = (k + (arriba ? 0.5 : 0)) / lados * 6.28318, c = Math.cos(an), sn = Math.sin(an);
          const nx = N.x * c * alto + B.x * sn, ny = N.y * c * alto + B.y * sn, nz = N.z * c * alto + B.z * sn;
          a.pos.push(pts[i].x + nx * r, pts[i].y + ny * r, pts[i].z + nz * r);
          a.nor.push(N.x * c + B.x * sn, N.y * c + B.y * sn, N.z * c + B.z * sn);
          a.dat.push(tipo, i / (m - 1), L, az);
        }
      }
      for (let i = 0; i < m - 1; i++) for (let k = 0; k < lados; k++) { const p0 = base + i * (lados + 1) + k, p1 = p0 + lados + 1; a.idx.push(p0, p1, p0 + 1, p0 + 1, p1, p1 + 1); }
    };
    // arco sobre la superficie entre dos direcciones: radio r0 en los extremos y r0 + alto en el centro
    const arco = (A, B, r0, alto, n, k = 0.8, s0 = 0, s1 = 1) => Array.from({ length: n + 1 }, (_, i) => { const s = s0 + (s1 - s0) * i / n; return new V3().copy(A).lerp(B, s).normalize().multiplyScalar(r0 + alto * Math.pow(Math.max(Math.sin(Math.PI * s), 0), k)); });

    const OBRA_VERT = /* glsl */`
${OBJ}
attribute vec4 aDat;varying vec4 vD;varying vec3 vN;varying vec3 vP;varying vec3 vL;varying vec3 vC;
void main(){vD=aDat;vN=normal;vP=position;vL=normalize(aObj(uLightDir));vC=aObj(cameraPosition-modelMatrix[3].xyz);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`;

    /* ---------- grieta cosida: puntadas de hilo de luz, aguja y botones ---------- */
    if (v.cosida) {
      const p = S[0], hilo = acum(), metal = acum(), lados = por(7, 6, 4), nArc = por(12, 9, 5);
      const k0 = Math.ceil((p.ua + 0.07) / v.paso), k1 = Math.floor((p.ub - 0.07) / v.paso), rH = 0.0115;
      const orilla = (u, sg) => centro(p, u) + sg * (p.W * Math.pow(Math.max(0, 4 * (u - p.ua) * (p.ub - u)) / Math.pow(p.ub - p.ua, 2), p.pw) * 0.62 + 0.05);
      const punta = (u, sg) => enSenda(p, lim(u, p.ua, p.ub), orilla(lim(u, p.ua, p.ub), sg));
      const puntada = (A, B) => tubo(hilo, arco(A, B, 0.99, 0.05 + 0.1 * A.distanceTo(B), nArc, 0.55), rH, lados, 0, rng());
      for (let k = k0; k <= k1; k++) {
        const u = k * v.paso;
        if (v.puntada === 'simple') { const d = v.paso * 0.16; puntada(punta(u - d, -1), punta(u + d, 1)); }
        else if (v.puntada === 'cruz') { const d = v.paso * 0.3; puntada(punta(u - d, -1), punta(u + d, 1)); puntada(punta(u + d, -1), punta(u - d, 1)); }
        else { puntada(punta(u, 1), punta(u + v.paso * 0.5, -1)); if (k < k1) puntada(punta(u + v.paso * 0.5, -1), punta(u + v.paso, 1)); }
      }
      // el extremo más a la vista lleva la aguja; el otro, el nudo
      const vista = (n) => { const f = aFrente(n); return f.y * 0.9 + f.x * 0.5 + f.z * 0.3; }, E0 = enSenda(p, p.ua, centro(p, p.ua)), E1 = enSenda(p, p.ub, centro(p, p.ub));
      const alFinal = vista(E1) > vista(E0), Ea = alFinal ? E1 : E0, En = alFinal ? E0 : E1, uFin = alFinal ? k1 * v.paso : k0 * v.paso;
      const sig = enSenda(p, uFin, centro(p, uFin)), av = new V3().subVectors(Ea, sig); av.addScaledVector(Ea, -av.dot(Ea)).normalize();
      const lado = new V3().crossVectors(Ea, av);
      const eje = new V3().copy(av).multiplyScalar(0.62).addScaledVector(Ea, 0.62).add(deFrente(new V3(0.1, 0.45, 0.12))).normalize();
      const ojo = new V3().copy(Ea).multiplyScalar(1.13).addScaledVector(av, 0.1).addScaledVector(lado, 0.03 * rng.sign());
      const largo = 0.5, pt = (t) => new V3().copy(ojo).addScaledVector(eje, t * largo), nT = por(23, 15, 7);
      tubo(metal, Array.from({ length: nT + 1 }, (_, i) => pt(0.1 + 0.9 * i / nT)), (t) => 0.0105 * Math.pow(1 - t, 0.55) + 0.0004, por(10, 8, 5), 1);
      { // el ojo de la aguja: un anillo alargado
        const w = new V3().crossVectors(eje, Ea).normalize(), nO = por(22, 16, 10);
        tubo(metal, Array.from({ length: nO + 1 }, (_, i) => { const an = i / nO * 6.28318; return pt(0.055).addScaledVector(eje, Math.cos(an) * 0.034).addScaledVector(w, Math.sin(an) * 0.0145); }), 0.0052, por(7, 6, 4), 1);
      }
      // hilo de la última puntada al ojo, con una vuelta perezosa, y cabo suelto
      const lz = (a, b, c) => new V3().copy(Ea).multiplyScalar(a).addScaledVector(av, b).addScaledVector(lado, c);
      const curva = new THREE.CatmullRomCurve3([sig.clone().multiplyScalar(1.02), lz(1.07, 0.02, 0.03), lz(1.13, 0.09, 0.1), lz(1.2, 0.03, 0.09), lz(1.17, -0.02, 0.0), pt(0.05), lz(1.24, 0.06, -0.1), lz(1.17, 0.02, -0.17), lz(1.2, -0.06, -0.2)]);
      tubo(hilo, curva.getPoints(por(90, 56, 26)), (t) => rH * 0.72 * (t > 0.97 ? (1 - t) / 0.03 + 0.15 : 1), lados, 0, 0.3);
      // nudo del principio
      for (let i = 0; i < 2; i++) { const c = En.clone().multiplyScalar(1.012), a1 = new V3().crossVectors(En, UP).normalize(), a2 = new V3().crossVectors(En, a1); tubo(hilo, Array.from({ length: 13 }, (_, j) => { const an = j / 12 * 6.28318; return c.clone().addScaledVector(a1, Math.cos(an) * 0.02 * (i ? 0.5 : 1)).addScaledVector(a2, Math.sin(an) * 0.02).addScaledVector(En, (i ? 0.012 : 0) + 0.006 * Math.sin(an * 2)); }), rH * 1.15, lados, 0, 0.7); }

      const hiloMat = ctx.track(new THREE.ShaderMaterial({
        vertexShader: OBRA_VERT, fragmentShader: /* glsl */`
uniform vec3 uG;uniform float uTime;varying vec4 vD;varying vec3 vN;varying vec3 vP;varying vec3 vL;varying vec3 vC;
void main(){
  vec3 N=normalize(vN),V=normalize(vC-vP);float nv=max(dot(N,V),0.0);
  // hebras retorcidas y un pulso tranquilo que recorre el hilo
  float he=0.5+0.5*sin(vD.z*420.0+atan(N.y,N.x)*2.0);he=mix(0.75,he,smoothstep(0.004,0.0015,length(fwidth(vP))));
  float pu=0.85+0.3*exp(-pow(abs((fract(vD.z*0.6+vD.w-uTime*0.05)-0.5)*6.0),2.0));
  vec3 c=mix(uG*(0.5+0.5*uG),mix(uG,vec3(1.0),0.78),smoothstep(0.2,0.9,nv)*(0.5+0.5*he))*(0.7+0.5*he)*(0.5+1.2*nv*nv)*pu*1.5;
  gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
}`, uniforms: { ...comunes } }));
      malla2(hilo, hiloMat, 'puntadas');
      const metalMat = ctx.track(new THREE.ShaderMaterial({
        vertexShader: OBRA_VERT, fragmentShader: /* glsl */`
uniform vec3 uG;uniform vec3 uLightColor;varying vec4 vD;varying vec3 vN;varying vec3 vP;varying vec3 vL;varying vec3 vC;
void main(){
  vec3 N=normalize(vN),V=normalize(vC-vP),L=normalize(vL),R=reflect(-V,N),up=normalize(vP);
  float d=max(dot(N,L),0.0),ho=dot(R,up);
  vec3 env=mix(vec3(0.05,0.05,0.09),vec3(0.42,0.44,0.56),smoothstep(-0.25,0.5,ho)*0.6+0.4*smoothstep(0.1,0.0,abs(ho-0.15)));
  vec3 c=env*0.6+vec3(0.72,0.74,0.82)*d*0.4*uLightColor+uLightColor*pow(max(dot(R,L),0.0),26.0)*1.5+uG*max(-dot(N,up),0.0)*0.4+uG*0.05;
  gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
}`, uniforms: { ...comunes } }));
      malla2(metal, metalMat, 'aguja');
      // botones cosidos en los retales
      const nB = por(15, 11, 6), bg = ctx.track(new THREE.CylinderGeometry(1, 1.04, 0.34, por(28, 20, 10), 1)), tono = new Float32Array(nB * 4);
      const bMat = ctx.track(new THREE.ShaderMaterial({
        vertexShader: /* glsl */`
${OBJ}
attribute vec4 aTono;varying vec4 vT;varying vec3 vLoc;varying vec3 vN;varying vec3 vP;varying vec3 vL;varying vec3 vC;
void main(){vT=aTono;vLoc=position;vN=normalize(mat3(instanceMatrix)*normal);vec4 p=instanceMatrix*vec4(position,1.0);vP=p.xyz;vL=normalize(aObj(uLightDir));vC=aObj(cameraPosition-modelMatrix[3].xyz);gl_Position=projectionMatrix*modelViewMatrix*p;}`,
        fragmentShader: /* glsl */`
uniform vec3 uG;uniform vec3 uLightColor;varying vec4 vT;varying vec3 vLoc;varying vec3 vN;varying vec3 vP;varying vec3 vL;varying vec3 vC;
void main(){
  vec3 N=normalize(vN),L=normalize(vL),V=normalize(vC-vP),up=normalize(vP);
  float r=length(vLoc.xz),px=length(fwidth(vLoc))*0.7,tapa=step(0.1,vLoc.y);
  // reborde redondeado, hoyuelo, agujeros e hilo que los cruza
  float bo=smoothstep(0.7,0.76,r)*smoothstep(1.0,0.94,r);
  vec2 q=vLoc.xz;float ag=1.0,hi=0.0;
  if(vT.w>0.5){vec2 a=abs(q)-0.25;ag=smoothstep(0.1-px,0.1+px,length(a));hi=smoothstep(0.055+px,0.055,min(abs(q.x-q.y),abs(q.x+q.y))*0.707)*step(max(abs(q.x),abs(q.y)),0.27);}
  else{vec2 a=vec2(abs(q.x)-0.26,q.y);ag=smoothstep(0.12-px,0.12+px,length(a));hi=smoothstep(0.06+px,0.06,abs(q.y))*step(abs(q.x),0.27);}
  vec3 a=vT.xyz*(0.85+0.3*bo-0.25*smoothstep(0.76,0.6,r)*smoothstep(0.45,0.6,r))*mix(0.16,1.0,mix(1.0,ag,tapa));
  a=mix(a,vec3(0.95,0.92,0.84),hi*tapa);
  float dia=smoothstep(-0.1,0.12,dot(up,L));
  vec3 c=a*(max(dot(N,L),0.0)*dia*uLightColor+0.03)+uLightColor*pow(max(dot(N,normalize(L+V)),0.0),50.0)*0.45*dia*mix(1.0,ag,tapa)+uG*a*0.05;
  gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
}`, uniforms: { ...comunes } }));
      const bi = inst(bg, bMat, nB, 'botones'), n = new V3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), puestos = [], cT = new THREE.Color();
      for (let i = 0, tr = 0; i < nB && tr < 900; tr++) {
        n.set(...rng.dir()); if (i < 5) { n.z = Math.abs(n.z) + 0.25; n.normalize(); deFrente(n); }
        const r = rng.range(0.045, 0.09);
        if (dist(n) < 0.13 + r || puestos.some(o => o.n.angleTo(n) < o.r + r + 0.12)) continue;
        puestos.push({ n: n.clone(), r });
        q1.setFromUnitVectors(UP, n); q2.setFromAxisAngle(UP, rng() * 6.283);
        M4.compose(tC.copy(n).multiplyScalar(1 + r * 0.1), q1.multiply(q2), tB.set(r, r, r)); bi.setMatrixAt(i, M4);
        cT.set(rng.pick(v.tela)).lerp(tmpBlanco, rng.range(0, 0.25)).multiplyScalar(rng.range(0.7, 1)); tono.set([cT.r, cT.g, cT.b, rng.chance(0.6) ? 1 : 0], i * 4);
        i++; bi.count = i;
      }
      bg.setAttribute('aTono', new THREE.InstancedBufferAttribute(tono, 4));
      bi.instanceMatrix.needsUpdate = true;
    }

    /* ---------- civilización del borde: puentes, casas, faros y puerto ---------- */
    if (civ >= 1) {
      const obra = acum(), n = new V3(), out = new V3(), base = 1 + v.alza * (v.cosida ? 0.45 : 0.62);
      // sitios para puentes: donde la grieta no es ni muy ancha ni muy estrecha, y repartidos
      const cand = [];
      for (const p of S) {
        if (p.tap > 1.5 || Math.abs(p.off) > 1) continue;
        for (let u = Math.max(p.ua, -2.6) + 0.06; u < Math.min(p.ub, 2.6) - 0.06; u += 0.045) {
          const A = enSenda(p, u, centro(p, u) - anchoJ(p, u, -1) - 0.012), B = enSenda(p, u, centro(p, u) + anchoJ(p, u, 1) + 0.012), L = A.distanceTo(B);
          if (L < 0.07 || L > 0.52 || dist(A) < 0 || dist(B) < 0) continue;
          cand.push({ A, B, L, u, x: rng() - Math.abs(u) * 0.22 + (p === S[0] ? 0.2 : 0) });
        }
      }
      cand.sort((a, b) => b.x - a.x);
      const nP = Math.max(1, Math.round([0, 3, 4, 7, 9, 14][civ] * por(1, 0.8, 0.5))), puentes = [];
      for (const c of cand) { if (puentes.length >= nP) break; if (puentes.every(q => q.A.distanceTo(c.A) > 0.17)) puentes.push(c); }
      const g = por(1, 1, 1.35);
      for (const b of puentes) {
        const r0 = base + 0.004, al = 0.012 + b.L * 0.1, nS = por(16, 12, 7), az = rng();
        if (civ === 1) { // ruinas: el tablero se quedó a medias por los dos lados
          tubo(obra, arco(b.A, b.B, r0, al, 5, 1, 0, rng.range(0.22, 0.4)), 0.0052 * g, 4, 0, az, true, 0.45);
          tubo(obra, arco(b.B, b.A, r0, al, 5, 1, 0, rng.range(0.18, 0.34)), 0.0052 * g, 4, 0, az, true, 0.45);
          continue;
        }
        tubo(obra, arco(b.A, b.B, r0, al, nS, 1), (civ === 2 ? 0.0034 : 0.0062) * g, 4, civ === 2 ? 1 : 2, az, true, 0.42);
        if (civ >= 3) { // torres y cables
          const tr = arco(b.A, b.B, r0, al, 10, 1), h = 0.028 + b.L * 0.17, T1 = tr[2], T2 = tr[8], c1 = T1.clone().multiplyScalar(1 + h), c2 = T2.clone().multiplyScalar(1 + h);
          for (const [a, c] of [[T1, c1], [T2, c2]]) tubo(obra, [a.clone().multiplyScalar(0.985), c], (t) => 0.0042 * g * (1 - 0.35 * t), 4, 3, az);
          const med = tr[5].clone().multiplyScalar(1 + h * 0.14), cab = (a, c, m, k) => tubo(obra, Array.from({ length: k + 1 }, (_, i) => { const t = i / k; return a.clone().lerp(c, t).addScaledVector(m, 4 * t * (1 - t)); }), 0.0017 * g, 3, 4, az);
          const flecha = med.clone().sub(c1.clone().lerp(c2, 0.5)), cero = new V3();
          if (!baja) { cab(c1, c2, flecha, 10); cab(b.A.clone().multiplyScalar(r0), c1, cero, 2); cab(c2, b.B.clone().multiplyScalar(r0), cero, 2); }
        }
      }
      // puerto: aros sobre el sitio más ancho, con muelles hacia la orilla; en el nivel 5, un marco a lo largo de la grieta
      const pp = S.find(p => p.tap > 1.5) || S[0], w0 = pp.tap > 1.5 ? pp.W : ancho(pp, 0), ancha = w0 > 0.24, lp = ancha ? w0 * 0.66 : 0;
      const ap = pp.tap > 1.5 ? -0.7 : Math.PI / 2, cen = enSenda(pp, Math.cos(ap) * lp, centro(pp, 0) + Math.sin(ap) * lp), wC = ancha ? 0.085 : w0;
      const aro = (c, r, alt, tipo, gr) => { const a1 = new V3().crossVectors(c, UP).normalize(), a2 = new V3().crossVectors(c, a1), m = por(56, 36, 18); tubo(obra, Array.from({ length: m + 1 }, (_, i) => { const an = i / m * 6.28318; return c.clone().multiplyScalar(alt).addScaledVector(a1, Math.cos(an) * r).addScaledVector(a2, Math.sin(an) * r); }), gr, por(6, 5, 4), tipo, rng()); return [a1, a2]; };
      let puerto = null;
      if (civ >= 4) {
        const r = ancha ? 0.105 : Math.min(0.2, Math.max(0.1, wC * 0.9)), alt = 1.095;
        const [a1, a2] = aro(cen, r, alt, 5, 0.0085 * g); aro(cen, r * 0.8, alt + 0.03, 5, 0.004 * g);
        for (let i = 0; i < 4; i++) { const an = i / 4 * 6.283 + 0.6, d = a1.clone().multiplyScalar(Math.cos(an)).addScaledVector(a2, Math.sin(an)), A = cen.clone().multiplyScalar(alt).addScaledVector(d, r), B = cen.clone().addScaledVector(d, r + wC * 0.55 + 0.06).normalize().multiplyScalar(base); tubo(obra, [B, B.clone().lerp(A, 0.5).multiplyScalar(1.012), A], 0.0032 * g, 4, 3, rng()); }
        puerto = { r, alt };
        if (civ === 5) for (const p of S) {
          if (p.tap > 1.5 || Math.abs(p.off) > 1) continue;
          for (let u = Math.max(p.ua, -2.4) + 0.2; u < Math.min(p.ub, 2.4) - 0.1; u += por(0.26, 0.3, 0.5)) {
            const w = ancho(p, u); if (w < 0.035 || Math.abs(u) < 0.32) continue;
            const A = enSenda(p, u, centro(p, u) - w * 1.35 - 0.02), B = enSenda(p, u, centro(p, u) + w * 1.35 + 0.02); if (dist(A) < 0 || dist(B) < 0) continue;
            tubo(obra, arco(A, B, 0.995, 0.05 + w * 0.95, por(14, 10, 6), 0.55), 0.0046 * g, por(5, 4, 4), 5, rng());
          }
        }
      }
      if (obra.idx.length) malla2(obra, ctx.track(new THREE.ShaderMaterial({
        vertexShader: OBRA_VERT, fragmentShader: /* glsl */`
uniform vec3 uG;uniform vec3 uLightColor;uniform vec3 uCivColor;uniform vec3 uPiedra;varying vec4 vD;varying vec3 vN;varying vec3 vP;varying vec3 vL;varying vec3 vC;
void main(){
  vec3 N=normalize(vN),L=normalize(vL),V=normalize(vC-vP),up=normalize(vP);
  float nl=dot(up,L),dia=smoothstep(-0.12,0.14,nl),noche=1.0-smoothstep(-0.12,0.12,nl),px=length(fwidth(vP));
  vec3 c=uPiedra*(max(dot(N,L),0.0)*dia*uLightColor+0.03)+uPiedra*uG*max(-dot(N,up),0.0)*0.9+uLightColor*pow(max(dot(N,normalize(L+V)),0.0),40.0)*0.3*dia;
  float t=vD.x,on=0.22+1.5*noche,luz=0.0;
  // farolas espaciadas; de lejos se funden en una línea tenue en vez de parpadear
  float paso=t<1.5?0.045:t<2.5?0.017:t<4.5?0.03:0.02,f=abs(fract(vD.z/paso)-0.5)*paso;
  float punto=mix(smoothstep(0.0042,0.0016,f),0.3,smoothstep(paso*0.25,paso*0.6,px));
  if(t>0.5&&t<1.5)luz=punto*0.7;else if(t<2.5&&t>1.5)luz=punto;else if(t>2.5&&t<3.5)luz=smoothstep(0.93,0.97,vD.y)*1.2;else if(t>4.5)luz=punto*0.9+0.12;
  c+=uCivColor*luz*on*1.1;
  gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
}`, uniforms: { ...comunes, uCivColor: surfMat.uniforms.uCivColor, uPiedra: { value: C(v.cosida ? 0xcfc4b4 : v.roca[2]).lerp(tmpGris, 0.45) } } })), 'puentes');

      // casas y torres en las cabezas de los puentes (cajas instanciadas con ventanas)
      const focos = puentes.flatMap(b => [b.A, b.B]);
      const nC = civ < 2 ? 0 : Math.round([0, 0, 50, 220, 320, 460][civ] * por(1, 0.55, 0.2));
      if (nC && focos.length) {
        const bg = ctx.track(new THREE.BoxGeometry(1, 1, 1)); bg.translate(0, 0.5, 0);
        const m = ctx.track(new THREE.ShaderMaterial({
          vertexShader: /* glsl */`
${OBJ}
attribute float aAz;varying float vZ;varying vec3 vLoc;varying vec3 vN;varying vec3 vP;varying vec3 vL;
void main(){vZ=aAz;vLoc=position;vN=normalize(mat3(instanceMatrix)*normal);vec4 p=instanceMatrix*vec4(position,1.0);vP=p.xyz;vL=normalize(aObj(uLightDir));gl_Position=projectionMatrix*modelViewMatrix*p;}`,
          fragmentShader: /* glsl */`
uniform vec3 uG;uniform vec3 uLightColor;uniform vec3 uCivColor;uniform vec3 uPiedra;varying float vZ;varying vec3 vLoc;varying vec3 vN;varying vec3 vP;varying vec3 vL;
float hh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
void main(){
  vec3 N=normalize(vN),L=normalize(vL),up=normalize(vP);float nl=dot(up,L),dia=smoothstep(-0.12,0.14,nl),noche=1.0-smoothstep(-0.12,0.12,nl);
  vec3 c=uPiedra*(0.7+0.5*vZ)*(max(dot(N,L),0.0)*dia*uLightColor+0.03)+uPiedra*uG*0.1;
  float lado=1.0-step(0.9,vLoc.y);vec2 g=vec2((vLoc.x+vLoc.z)*3.0,vLoc.y*(3.0+vZ*4.0));
  float ve=step(0.25,fract(g.x))*step(0.3,fract(g.y))*step(0.35,hh(floor(g)+vZ*37.0)),px=max(fwidth(g.x),fwidth(g.y));
  ve=mix(ve,0.42,smoothstep(0.4,1.1,px))*lado+(1.0-lado)*0.12;
  c+=uCivColor*ve*(0.1+1.45*noche);
  gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
}`, uniforms: { ...comunes, uCivColor: surfMat.uniforms.uCivColor, uPiedra: { value: C(v.cosida ? 0xd8cbbb : v.roca[2]).lerp(tmpGris, 0.4) } } }));
        const ci = inst(bg, m, nC, 'casas'), az = new Float32Array(nC), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
        let i = 0;
        for (let tr = 0; tr < nC * 6 && i < nC; tr++) {
          const f = focos[Math.floor(rng() * focos.length)], rr = 0.012 + 0.095 * Math.pow(rng(), 1.4);
          n.set(...rng.dir()).multiplyScalar(rr).add(f).normalize(); const d = dist(n); if (d < 0.012) continue;
          const torre = civ >= 3 && rng.chance(0.16), w = rng.range(0.0048, 0.0095), h = (torre ? rng.range(0.022, 0.05) : rng.range(0.005, 0.014)) * (civ === 5 ? 1.25 : 1);
          q1.setFromUnitVectors(UP, n); q2.setFromAxisAngle(UP, rng() * 6.283);
          M4.compose(tC.copy(n).multiplyScalar(0.999 + v.alza * 0.85 * Math.exp(-d / 0.075)), q1.multiply(q2), tB.set(w * g, h, w * g * rng.range(0.7, 1.4))); ci.setMatrixAt(i, M4); az[i] = rng(); i++;
        }
        ci.count = i; bg.setAttribute('aAz', new THREE.InstancedBufferAttribute(az, 1)); ci.instanceMatrix.needsUpdate = true;
      }
      // faros con dos haces que giran sin prisa
      const nF = [0, 0, 2, 5, 7, 9][civ], faros = [];
      yield* recorrido((p, u, vv, w) => { if (w > 0.05) { enSenda(p, u, vv, n); if (dist(n) > -0.004) { afuera(n, out); faros.push({ n: n.clone().addScaledVector(out, 0.03).normalize(), x: rng() - Math.max(0, -aFrente(n).z) }); } } }, 0.1);
      faros.sort((a, b) => b.x - a.x);
      const eleg = []; for (const f of faros) { if (eleg.length >= nF) break; if (eleg.every(o => o.n.distanceTo(f.n) > 0.3)) eleg.push(f); }
      if (eleg.length) {
        const fa = acum(), haz = { pos: [], dat: [], idx: [] };
        eleg.forEach((f, i) => {
          const h = rng.range(0.06, 0.095), top = f.n.clone().multiplyScalar(base + h);
          tubo(fa, [f.n.clone().multiplyScalar(0.99), top], (t) => 0.0085 * (1 - 0.45 * t) * g, por(8, 6, 4), 0, i * 0.37);
          tubo(fa, [top.clone(), top.clone().addScaledVector(f.n, 0.005), top.clone().addScaledVector(f.n, 0.01), top.clone().addScaledVector(f.n, 0.0145)], (t) => 0.0088 * Math.sqrt(Math.max(0.02, 1 - t * t)) * g, por(8, 6, 4), 6, i * 0.37);
          const c = top.clone().addScaledVector(f.n, 0.007);
          for (const d of [1, -1]) for (const pl of [0, 1]) { const b = haz.pos.length / 3; for (const [t, sd] of [[0, -1], [0, 1], [1, -1], [1, 1]]) { haz.pos.push(c.x, c.y, c.z); haz.dat.push(d, sd, pl, i * 1.7, f.n.x, f.n.y, f.n.z, t); } haz.idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
        });
        malla2(fa, ctx.track(new THREE.ShaderMaterial({ vertexShader: OBRA_VERT, fragmentShader: /* glsl */`
uniform vec3 uG;uniform vec3 uLightColor;uniform vec3 uCivColor;varying vec4 vD;varying vec3 vN;varying vec3 vP;varying vec3 vL;
void main(){
  vec3 N=normalize(vN),L=normalize(vL),up=normalize(vP);float nl=dot(up,L),dia=smoothstep(-0.12,0.14,nl),noche=1.0-smoothstep(-0.12,0.12,nl);
  vec3 a=mix(vec3(0.78,0.75,0.72),vec3(0.42,0.1,0.12),step(0.5,fract(vD.y*2.5)));
  vec3 c=vD.x>5.5?mix(uCivColor,vec3(1.0),0.4)*(0.9+1.3*noche):a*(max(dot(N,L),0.0)*dia*uLightColor+0.04)+a*uG*0.12;
  gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
}`, uniforms: { ...comunes, uCivColor: surfMat.uniforms.uCivColor } })), 'faros');
        const nv = haz.pos.length / 3, d1 = new Float32Array(nv * 4), d2 = new Float32Array(nv * 4), hg = ctx.track(new THREE.BufferGeometry());
        for (let i = 0; i < nv; i++) for (let k = 0; k < 4; k++) { d1[i * 4 + k] = haz.dat[i * 8 + k]; d2[i * 4 + k] = haz.dat[i * 8 + 4 + k]; }
        hg.setAttribute('position', new THREE.Float32BufferAttribute(haz.pos, 3)); hg.setAttribute('aDat', new THREE.BufferAttribute(d1, 4)); hg.setAttribute('aArr', new THREE.BufferAttribute(d2, 4)); hg.setIndex(haz.idx);
        const hm = new THREE.Mesh(hg, ctx.track(new THREE.ShaderMaterial({
          vertexShader: /* glsl */`
${OBJ}
attribute vec4 aDat;attribute vec4 aArr;uniform float uTime;varying vec2 vH;varying float vNo;
void main(){
  vec3 u=aArr.xyz,a1=normalize(cross(u,vec3(0.0,1.0,0.0))),a2=cross(u,a1);float an=uTime*0.22+aDat.w,t=aArr.w;
  vec3 h=(a1*cos(an)+a2*sin(an))*aDat.x,s=mix(cross(u,h),u,aDat.z);
  vH=vec2(t,aDat.y);vNo=1.0-smoothstep(-0.15,0.2,dot(u,normalize(aObj(uLightDir))));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position+(h+u*0.1)*t*0.3+s*aDat.y*(0.003+0.032*t),1.0);
}`,
          fragmentShader: /* glsl */`
uniform vec3 uCivColor;varying vec2 vH;varying float vNo;
void main(){float b=1.0-abs(vH.y);gl_FragColor=vec4(uCivColor*pow(max(1.0-vH.x,0.0),1.6)*b*b*(0.12+0.5*vNo),1.0);
#include <colorspace_fragment>
}`, uniforms: { ...comunes, uCivColor: surfMat.uniforms.uCivColor }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })));
        hm.name = 'haces'; hm.renderOrder = 5; hm.frustumCulled = false; root.add(hm);
      }
      // naves que entran y salen por el puerto
      if (puerto) {
        const N = por(civ === 5 ? 70 : 40, 26, 10), pos = new Float32Array(N * 3), dat = new Float32Array(N * 4);
        const a1 = new V3().crossVectors(cen, UP).normalize(), a2 = new V3().crossVectors(cen, a1);
        for (let i = 0; i < N; i++) { const an = rng() * 6.283, l = puerto.r * 0.62 * Math.sqrt(rng()); tC.copy(cen).addScaledVector(a1, Math.cos(an) * l).addScaledVector(a2, Math.sin(an) * l); pos.set([tC.x, tC.y, tC.z], i * 3); dat.set([rng(), rng.range(0.012, 0.035) * rng.sign(), an, rng.range(0.1, 0.45)], i * 4); }
        const ng = ctx.track(new THREE.BufferGeometry()); ng.setAttribute('position', new THREE.BufferAttribute(pos, 3)); ng.setAttribute('aDat', new THREE.BufferAttribute(dat, 4));
        const nm = medir(new THREE.Points(ng, ctx.track(new THREE.ShaderMaterial({
          vertexShader: /* glsl */`
attribute vec4 aDat;uniform float uTime;uniform float uAlto;uniform vec3 uCen;varying float vA;
void main(){
  float l=fract(uTime*aDat.y+aDat.x),f=max(l-0.35,0.0)/0.65;vec3 a1=normalize(cross(uCen,vec3(0.0,1.0,0.0))),a2=cross(uCen,a1);
  vec3 p=position*(0.86+0.24*min(l/0.35,1.0))+uCen*f*0.34+(a1*cos(aDat.z)+a2*sin(aDat.z))*f*f*aDat.w;
  vA=smoothstep(0.0,0.12,l)*smoothstep(1.0,0.8,l);vec4 mv=modelViewMatrix*vec4(p,1.0);
  gl_PointSize=clamp(0.013*length(modelMatrix[0].xyz)*projectionMatrix[1][1]*uAlto*0.5/-mv.z,1.8,14.0);gl_Position=projectionMatrix*mv;
}`,
          fragmentShader: /* glsl */`
uniform vec3 uCivColor;varying float vA;
void main(){float d=length(gl_PointCoord-0.5)*2.0;gl_FragColor=vec4(mix(uCivColor,vec3(1.0),0.4)*exp(-d*d*6.0)*smoothstep(1.0,0.7,d)*vA*2.0,1.0);
#include <colorspace_fragment>
}`, uniforms: { uCivColor: surfMat.uniforms.uCivColor, uTime: ctx.uTime, uAlto, uCen: { value: cen } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))));
        nm.name = 'naves'; nm.renderOrder = 5; nm.frustumCulled = false; root.add(nm);
      }
    }

    const fase = rng.range(-0.25, 0.25);
    return {
      root, mesh: surf,
      // vaivén: el planeta se mece alrededor de la vista de frente (se mueve el nodo del día para que rejilla y suelo vayan juntos)
      update(dt, t) { if (v.vaiven && giradora) giradora.rotation.y = v.acopladoMarea ? giradora.rotation.y + 0.12 * Math.sin(t * v.ritmo + fase) : giro0 + v.vaiven * Math.sin(t * v.ritmo + fase); },
    };
  },
};
