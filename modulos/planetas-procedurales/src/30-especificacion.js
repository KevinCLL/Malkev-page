/* ================================================================== */
/*  Anomalías y sistemas múltiples                                       */
/* ================================================================== */

const OPUESTOS = {
  volcanico: ['helado', 'oceanico'], helado: ['volcanico', 'magma'], magma: ['helado', 'oceanico'], desertico: ['oceanico', 'vergel'],
  oceanico: ['desertico', 'volcanico'], vergel: ['desertico', 'sal'], continental: ['rocoso', 'desertico'], tundra: ['pantanoso', 'desertico'],
  pantanoso: ['tundra', 'sal'], rocoso: ['continental', 'vergel'], archipielago: ['desertico', 'helado'], invernadero: ['helado'], metano: ['volcanico'],
  gaseoso: ['gigante_helado'], gigante_helado: ['gaseoso', 'jupiter_caliente'], jupiter_caliente: ['gigante_helado'], mini_neptuno: ['gaseoso'],
  hierro: ['oro', 'sal'], oro: ['hierro', 'obsidiana'], cobre: ['malaquita'], diamante: ['obsidiana'], obsidiana: ['diamante', 'sal'],
  sal: ['obsidiana', 'oceanico'], azufre: ['helado'], malaquita: ['cobre', 'marmol'], ambar: ['obsidiana'], amatista: ['oro', 'marmol'], opalo: ['obsidiana'],
  bismuto: ['mercurio'], marmol: ['obsidiana', 'malaquita'], mercurio: ['bismuto', 'oro'], ciudad: ['vergel', 'rocoso'],
};

const ANOMALIAS = {
  binario: ['Planeta doble',
    'Orbita junto a {comp}, un compañero de tamaño parecido, alrededor de un centro común. Los dos se muestran siempre la misma cara.',
    '{comp} está siempre en el mismo punto de su cielo, muy grande y muy quieto.',
    'No es un planeta con luna: {comp} y él giran uno alrededor del otro, como quien baila agarrado.',
    'Es la mitad de una pareja. La otra mitad es {comp}, y ninguno de los dos se ha adelantado nunca.'],
  triple: ['Sistema triple',
    'Forma un trío con {comp} y {comp2}, en unas órbitas que en teoría no deberían ser estables.',
    '{comp} y {comp2} giran con él. MALK-OS recalcula las tres órbitas cada mañana, y cada mañana se sorprende.',
    'En su cielo hay dos mundos más, {comp} y {comp2}, y siempre se queda uno de guardia.'],
  roseta: ['Roseta de Klemperer',
    'Tres mundos casi gemelos giran en formación de triángulo perfecto, como un tiovivo.',
    'Él, {comp} y {comp2} giran en triángulo y siempre a la misma distancia. Ninguno ha alcanzado nunca a otro.'],
  contacto: ['Planetas en contacto',
    'Está fundido con {comp}: dos mundos que se tocan y comparten un cinturón de niebla.',
    '{comp} y él se tocan por el ecuador. Se podría ir de uno a otro sin nave, con calma y buenos zapatos.'],
  puente: ['Puente de materia',
    'Un río de materia fluye de {comp} hacia él a través del vacío.',
    'Un hilo de gas va de {comp} hasta él. Lleva tanto tiempo que ya parece un camino.'],
  cola: ['Cola de evaporación',
    'Su estrella le va soplando la atmósfera y la estira en una cola larga, como la de un cometa.',
    'Va dejando detrás una cola de gas, como quien pasea con una bufanda larga.'],
  anilloPolar: ['Anillo polar',
    'Sus anillos giran de polo a polo, algo que ningún modelo sabe explicar.',
    'Los anillos le pasan por los polos, como el aro de un llavero.'],
  dobleAnillo: ['Anillos cruzados',
    'Tiene dos sistemas de anillos con inclinaciones distintas que se cruzan en el cielo.',
    'Dos juegos de anillos se cruzan en ángulo. De lejos parece un átomo de los de los dibujos.'],
  impacto: ['Gran cuenca de impacto',
    'Una cuenca de impacto enorme, rodeada de anillos de montañas, ocupa buena parte de un hemisferio.',
    'Algo grande cayó aquí hace mucho, y las montañas siguen puestas en corro alrededor.'],
  // El mismo impacto en un mundo líquido
  ondas: ['Ondas de un impacto',
    'Algo grande cayó aquí hace mucho, y las ondas todavía no se han parado.',
    'Una vez cayó una piedra del tamaño de una isla. El planeta sigue haciendo círculos.'],
  lago: ['Lago de impacto',
    'Algo grande cayó aquí hace mucho. El hueco se llenó de lava y quedó un lago redondo.',
    'Tiene un lago de lava tan redondo que parece hecho con compás. Lo hizo una piedra, de un solo intento.'],
  hexagono: ['Hexágono polar',
    'Sobre su polo norte gira una corriente en chorro con forma de hexágono perfecto.',
    'Tiene un hexágono de nubes en el polo. En la sala de juegos se ha comentado mucho.'],
  retrogrado: ['Rotación retrógrada',
    'Gira al revés que casi todos sus vecinos: allí el sol sale por el oeste.',
    'Da vueltas al revés que los demás. Vega dice que es zurdo.',
    'El sol sale por el oeste y se pone por el este. Con el primer café no se nota.'],
  ojo: ['Mundo ojo',
    'Mira siempre a su estrella: un ojo de mar y desierto rodeado de hielo, con toda la vida en el borde del párpado.',
    'Una cara está siempre al sol y la otra, siempre de noche. En la raya entre las dos atardece desde que hay registros.'],
  informe: ['Mundo sin redondear',
    'Es tan pequeño que su gravedad no ha podido redondearlo: más patata que planeta, con todo el cariño.',
    'No llegó a hacerse redondo. A cambio tiene más esquinas donde apoyarse que ningún otro.'],
};
function anom(seed, clave, vars = {}, texto = clave) {
  const [nombre, ...frases] = ANOMALIAS[texto];
  return { clave, nombre, descripcion: fill(makeRng(seed, `anomalia-${clave}`).pick(frases), vars) };
}

function companionTipo(arng, tipo, gas) {
  const rel = arng.weighted([['gemelo', 3], ['opuesto', 4], ['libre', 4]]);
  if (rel === 'gemelo') return { tipo, rel };
  if (rel === 'opuesto' && OPUESTOS[tipo]) return { tipo: arng.pick(OPUESTOS[tipo]), rel };
  const pool = Object.entries(listPlanetTypes()).filter(([, t]) => !!t.gas === !!gas);
  return { tipo: arng.weighted(pool.map(([k, t]) => [k, t.peso ?? 1])), rel: 'libre' };
}

/** Alcance por defecto, en radios: nada de lo que acompaña al planeta (lunas, compañeros) se aleja más. */
const ALCANCE = 4.4;

function buildMultiple(modo, ctx) {
  const { seed, tipo, gas, radioKm, masaTierras, arng, opts, nombre, alcance } = ctx;
  const apretado = modo === 'triple' && alcance < 9;
  const nComp = modo === 'roseta' || modo === 'triple' ? 2 : 1;
  const comps = [];
  for (let i = 0; i < nComp; i++) {
    const { tipo: ct, rel } = companionTipo(arng, tipo, gas);
    const rr = modo === 'roseta' ? arng.range(0.82, 1.0) : modo === 'contacto' ? arng.range(0.5, 0.95) : i === 0 ? arng.range(0.4, apretado ? 0.58 : 1.0) : arng.range(0.25, apretado ? 0.34 : 0.7);
    const cseed = `${seed}-${String.fromCharCode(98 + i)}`;
    const copts = { tipo: ct, radioKm: Math.round(radioKm * rr), lunas: 0, _companero: true, acopladoMarea: true, contexto: opts.contexto ?? null };
    if (Number.isFinite(opts.temperatura)) copts.temperatura = opts.temperatura;
    const cs = planetSpec(cseed, copts);
    const realRatio = cs.meta?.radioKm ? cs.meta.radioKm / radioKm : rr;
    comps.push({ seed: cseed, tipo: ct, rel, opts: copts, spec: cs, escala: Math.min(1.2, Math.max(0.25, realRatio)), registrado: !!OWNER[ct] });
  }
  const c0 = comps[0];
  let geo;
  if (modo === 'contacto') {
    const d = (1 + c0.escala) * arng.range(0.84, 0.92);
    geo = [{ distancia: d, angulo: 0, orbita: 'interna' }];
  } else if (modo === 'roseta') {
    const d = (1 + Math.max(c0.escala, comps[1].escala)) * arng.range(1.9, 2.6);
    geo = [{ distancia: d, angulo: 0, orbita: 'interna' }, { distancia: d, angulo: Math.PI / 3, orbita: 'interna' }];
  } else if (modo === 'triple') {
    const d1 = (1 + c0.escala) * arng.range(1.7, 2.4);
    geo = [{ distancia: d1, angulo: 0, orbita: 'interna' }, { distancia: d1 * arng.range(1.9, 2.4) + comps[1].escala, angulo: arng.range(0, Math.PI * 2), orbita: 'externa' }];
  } else {
    geo = [{ distancia: (1 + c0.escala) * arng.range(1.7, 3.0), angulo: 0, orbita: 'interna' }];
  }
  // Que quepa en el hueco disponible sin que los mundos se toquen
  if (modo === 'triple') {
    const s1 = c0.escala, s2 = comps[1].escala;
    geo[1].distancia = Math.min(geo[1].distancia, Math.max(alcance - s2, (1 + s1) * 1.35 + s1 + s2 + 0.3));
    geo[0].distancia = Math.min(geo[0].distancia, Math.max((1 + s1) * 1.35, geo[1].distancia - s1 - s2 - 0.3));
  } else if (modo !== 'contacto') {
    const s = Math.max(...comps.map((c) => c.escala));
    for (const g of geo) g.distancia = Math.min(g.distancia, Math.max((1 + s) * 1.35, alcance - s));
  }
  comps.forEach((c, i) => Object.assign(c, geo[i]));

  const periodoInterno = modo === 'contacto' ? arng.range(110, 160) : modo === 'roseta' ? arng.range(70, 110) : arng.range(60, 110);
  const periodoExterno = arng.range(150, 240);
  const inclinacion = arng.range(-0.22, 0.22);
  const inclinacionExterna = arng.range(-0.4, 0.4);

  // Periodo físico del par interno (Kepler)
  const m1 = masaTierras * 5.972e24;
  const m2 = (c0.spec.meta?.masaTierras ?? masaTierras * c0.escala ** 3) * 5.972e24;
  const aKm = c0.distancia * radioKm;
  const periodoHoras = (2 * Math.PI * Math.sqrt(aKm ** 3 / (6.674e-20 * (m1 + m2)))) / 3600;

  // Los compañeros giran mirando al vecino: su día dura lo que una vuelta
  comps.forEach((c) => {
    if (!c.spec.meta || c.registrado) return;
    const h = c.orbita === 'externa' ? periodoHoras * (c.distancia / c0.distancia) ** 1.5 : periodoHoras;
    c.spec.meta.duracionDia = +h.toFixed(1); c.spec.meta.duracionDiaTexto = textoDia(c.spec.meta.duracionDia);
  });

  let puente = null;
  if ((modo === 'binario' && c0.distancia < (1 + c0.escala) * 2.5 && arng.chance(0.45)) || (modo === 'contacto' && arng.chance(0.3))) {
    const dv = c0.spec.visual;
    let color = 0x99ccff;
    if (dv) {
      if (dv.emissive) color = dv.emissive;
      else if (dv.type === 6) color = dv.gasPal?.[4] ?? dv.atmoColor;
      else if (dv.sea > 0) color = 0xa8dcff;
      else color = dv.atmoColor ?? color;
    }
    puente = { donante: 0, color, velocidad: arng.range(0.05, 0.10) };
  }

  const n0 = c0.spec.meta?.nombre ?? 'su gemelo';
  const n1 = comps[1]?.spec.meta?.nombre ?? '';
  const nombreSistema = modo === 'roseta' ? `Roseta de ${nombre}` : modo === 'triple' ? `Trío de ${nombre}` : modo === 'contacto' ? `${nombre.split(' ')[0]}-${n0.split(' ')[0]}` : `${nombre} y ${n0}`;
  return {
    meta: {
      modo, nombre: nombreSistema,
      separacionKm: Math.round(aKm), periodoHoras: +periodoHoras.toFixed(1),
      miembros: comps.map((c) => ({ ...c.spec.meta, relacion: c.rel, distanciaRadios: +c.distancia.toFixed(2) })),
      puenteDeMateria: !!puente,
    },
    visual: {
      modo, inclinacion, inclinacionExterna, periodoInterno, periodoExterno, puente,
      bloqueado: true,
      companeros: comps.map((c) => ({ seed: c.seed, tipo: c.tipo, opts: c.opts, visual: c.spec.visual ?? null, meta: c.spec.meta, registrado: c.registrado, escala: c.escala, distancia: c.distancia, angulo: c.angulo, orbita: c.orbita })),
    },
    vars: { comp: n0, comp2: n1 },
  };
}

/* ================================================================== */
/*  Especificación pura (meta + visual)                                 */
/* ================================================================== */

const MOON_COUNT = {
  gaseoso: [[0, 1], [1, 1], [2, 2], [3, 2], [4, 3], [5, 3], [6, 2], [7, 2], [8, 2]],
  gigante_helado: [[0, 1], [1, 2], [2, 2], [3, 3], [4, 2], [5, 2], [6, 1]],
  jupiter_caliente: [[0, 6], [1, 1]],
  mini_neptuno: [[0, 3], [1, 3], [2, 2], [3, 1]],
};
/** «Mundo de ópalo» + «de ópalo lechoso» -> «Mundo de ópalo lechoso»; «Mundo de metano» + «de lagos…» -> «con lagos…». */
function describe(tipo, variante) {
  if (!variante) return tipo;
  const base = tipo.split(' '), v = variante.split(' ');
  if (v[0] !== 'de' || !base.includes('de')) return `${tipo} ${variante}`;
  if (v[1] === base[base.length - 1]) return [tipo, ...v.slice(2)].join(' ');
  const resto = v.slice(1).join(' ');
  return /mercurio|obsidiana|ámbar/.test(tipo) ? `${tipo}, ${resto}` : `${tipo} con ${resto}`;
}

const textoDia = (h) => (h >= 72 ? `${(h / 24).toLocaleString('es-ES', { maximumFractionDigits: 1 })} días` : `${h.toLocaleString('es-ES')} h`);

function claseTamano(radioKm, gas) {
  if (gas) return radioKm > 90000 ? 'Supergigante' : radioKm > 40000 ? 'Gigante' : radioKm > 23000 ? 'Gigante menor' : 'Subneptuno';
  return radioKm < 620 ? 'Asteroide mayor' : radioKm < 1700 ? 'Mundo enano' : radioKm < 4200 ? 'Mundo menor' : radioKm < 8000 ? 'Tamaño terrestre' : 'Supertierra';
}

function moonSpec(rng, planetName, i, giant) {
  const tipo = rng.weighted([['rocoso', 6], ['helado', giant ? 7 : 2.5], ['volcanico', giant ? 1 : 0.5], ['desertico', 1], ['tundra', giant ? 0.5 : 0.3],
    ['oceanico', 0.3], ['azufre', giant ? 2 : 0.3], ['metano', giant ? 1 : 0.1], ['hierro', 0.4], ['sal', 0.3], ['diamante', 0.2], ['amatista', 0.2], ['ciudad', 0.15]]);
  const r = giant ? rng.range(0.04, 0.16) : rng.range(0.08, 0.27);
  const nombre = nombraLuna(rng, planetName, i);
  return { nombre, tipo, radio: r, distancia: 0, periodo: 0, inclinacion: rng.range(-0.3, 0.3) + (rng.chance(0.08) ? rng.range(0.5, 1.2) : 0), fase: rng.range(0, Math.PI * 2), seed: Math.floor(rng() * 1e9).toString(36) };
}

/**
 * Especificación de un planeta sin crear nada en GPU.
 * opts: { tipo, variante, zona, temperatura, radioKm, lunas, acopladoMarea, contexto, civilizacion, multiple, anomalias, alcance=4.4 }
 */
export function planetSpec(seedIn, opts = {}) {
  const seed = normalizeSeed(seedIn);
  const tipo = resolveTipo(seed, opts);
  if (OWNER[tipo]) return OWNER[tipo].planetSpec(seed, { ...opts, tipo });

  const T = PLANET_TYPES[tipo];
  const P = PHYS[tipo];
  const rng = makeRng(seed, 'meta');
  const nombre = nombraPlaneta(rng);
  const designacion = `MKV-${rng.int(1000, 9999)}${rng.pick(['b', 'c', 'd', 'e', 'f'])}`;
  const sector = `${makeWord(rng, 2, 2)}-${rng.int(1, 40)}`;
  const gas = T.gas;

  let radioKm = Math.round(rng.logRange(P.r[0], P.r[1]));
  if (Number.isFinite(opts.radioKm) && opts.radioKm > 0) radioKm = Math.round(opts.radioKm);
  const densidad = +rng.range(...P.d).toFixed(2);
  const rRel = radioKm / 6371;
  const masaRaw = (densidad / 5.514) * rRel ** 3;
  const masaTierras = +masaRaw.toFixed(masaRaw > 50 ? 0 : masaRaw < 0.01 ? 5 : 2);
  const gravedad = +((densidad / 5.514) * rRel).toFixed(2);
  const velocidadEscape = +(11.19 * Math.sqrt(masaRaw / rRel)).toFixed(1);
  const tRand = Math.round(rng.range(...P.t));
  const temperatura = Number.isFinite(opts.temperatura) ? Math.round(opts.temperatura) : tRand;
  let acopladoMarea = !!opts.acopladoMarea;
  const diaRand = +rng.range(...P.dia).toFixed(1);
  let nLunas = rng.weighted(MOON_COUNT[tipo] ?? [[0, 5], [1, 4], [2, 2], [3, 1]]);
  if (radioKm < 620) nLunas = Math.min(nLunas, 1);
  if (Number.isFinite(opts.lunas)) nLunas = Math.max(0, Math.min(8, Math.round(opts.lunas)));

  const habBase = P.hab + rng.range(-8, 8);
  const tempFactor = gas ? 1 : Math.exp(-(((temperatura - 15) / 38) ** 2));
  const gravFactor = gas ? 1 : Math.exp(-(((Math.log2(Math.max(gravedad, 0.05))) / 1.6) ** 2));
  const habitabilidad = gas ? rng.int(0, 2) : Math.max(0, Math.min(99, Math.round(habBase * tempFactor * gravFactor)));
  const estado = tipo === 'ciudad' ? rng.pick(['Habitado', 'Habitado', 'Habitado, con visita pendiente']) : rng.pick(['Sin explorar', 'Sin explorar', 'Observado desde órbita', 'Sondeado', 'Visitado una vez']);
  const atmosfera = rng.pick(ATMOS[tipo]);
  const giant = gas && tipo !== 'mini_neptuno';

  // Aspecto (flujo aleatorio propio)
  const vrng = makeRng(seed, 'visual');
  const visual = aspectoDe(tipo, vrng, false, { temperatura: Number.isFinite(opts.temperatura) ? temperatura : undefined, radioKm, variante: opts.variante });
  visual.rot0 = makeRng(seed, 'rot')() * Math.PI * 2;

  // Anomalías (flujo aleatorio propio)
  const alcance = opts.alcance > 1.5 ? +opts.alcance : ALCANCE;
  const anomalias = [];
  let multiple = null;
  let loreVars = {};
  const vivos = visual.suelo.cuerpo === 'clima' && !gas;
  if (!opts._companero && opts.anomalias !== false) {
    const arng = makeRng(seed, 'anomalia');
    const roll = arng();
    if (opts.multiple !== false && (radioKm >= 620 || opts.multiple)) {
      const forzado = ['contacto', 'roseta', 'triple', 'binario'].includes(opts.multiple) ? opts.multiple : null;
      const modo = forzado ?? (opts.multiple === true ? arng.weighted([['binario', 5], ['triple', 3], ['roseta', 2], ['contacto', 2]]) : roll < 0.02 ? 'contacto' : roll < 0.04 ? 'roseta' : roll < 0.07 ? 'triple' : roll < 0.18 ? 'binario' : null);
      if (modo) {
        multiple = buildMultiple(modo, { seed, tipo, gas, radioKm, masaTierras: masaRaw, arng, opts, nombre, alcance });
        loreVars = multiple.vars;
        anomalias.push(anom(seed, modo, loreVars));
        if (multiple.visual.puente) anomalias.push(anom(seed, 'puente', loreVars));
        acopladoMarea = true;
        visual.spin = 0;
      }
    }
    const tailChance = tipo === 'jupiter_caliente' ? 0.6 : tipo === 'magma' ? 0.35 : tipo === 'volcanico' ? 0.12 : temperatura > 450 ? 0.2 : 0;
    if (arng.chance(tailChance)) {
      const tc = arng.pick([0xffb347, 0xff7fbf, 0x9fd8ff, visual.atm.color]);
      visual.cola = { color: tc, longitud: Math.min(arng.range(4, 9), Math.max(3.5, alcance)), cantidad: arng.int(1000, 1700) };
      anomalias.push(anom(seed, 'cola'));
    }
    if (visual.anillos.length && arng.chance(0.06)) {
      visual.anillos[0].tilt = Math.PI / 2 + arng.range(-0.15, 0.15);
      anomalias.push(anom(seed, 'anilloPolar'));
    } else if (!visual.anillos.length && arng.chance(0.02)) {
      const R = anillo(arng, arng.pick(['gema', 'hielo', 'roca']));
      R.tilt = Math.PI / 2 + arng.range(-0.15, 0.15);
      visual.anillos.push(R);
      anomalias.push(anom(seed, 'anilloPolar'));
    }
    if (visual.anillos.length === 1 && arng.chance(0.08)) {
      const R0 = visual.anillos[0], R = anillo(arng, arng.pick(['gema', 'hielo', 'polvo', 'roca']));
      R.inner = R0.outer + arng.range(0.1, 0.4); R.outer = R.inner + arng.range(0.3, 0.8);
      R.tilt = R0.tilt + arng.range(0.5, 1.1) * (arng.chance(0.5) ? 1 : -1); R.yaw = arng.range(0, Math.PI);
      visual.anillos.push(R);
      anomalias.push(anom(seed, 'dobleAnillo'));
    }
    if (!gas && !vivos && visual.suelo.cuerpo !== 'ciudad' && !visual.relieve.fac && !visual.forma && arng.chance(0.09)) {
      visual.relieve.cuenca = [...randomDir(arng, -0.6, 0.6), arng.range(0.28, 0.5)];
      anomalias.push(anom(seed, 'impacto', {}, { mercurio: 'ondas', magma: 'lago' }[tipo]));
    }
    if (visual.gasP?.hexa[1]) anomalias.push(anom(seed, 'hexagono'));
    if (vivos && !multiple && !acopladoMarea && arng.chance(0.08)) acopladoMarea = true;
    if (!acopladoMarea && arng.chance(0.06)) {
      visual.spin = -Math.abs(visual.spin);
      anomalias.push(anom(seed, 'retrogrado'));
    }
  }
  // Mundos acoplados con clima: el punto que mira a la estrella es el más cálido
  if (acopladoMarea && vivos && !multiple && !opts._companero) {
    visual.suelo.ojo = [1, 0, 0, 1];
    visual.suelo.clima = [Math.max(0.5, visual.suelo.clima[0]), 0, visual.suelo.clima[2], visual.suelo.clima[3]];
    anomalias.push(anom(seed, 'ojo'));
  }
  if (visual.forma) anomalias.push(anom(seed, 'informe'));
  if (acopladoMarea) visual.spin = 0;
  if (multiple) nLunas = Math.min(nLunas, 2);
  // Sitio para las lunas: por fuera de los anillos y de los compañeros, y dentro del alcance
  let dist = visual.anillos.length ? Math.max(...visual.anillos.map((r) => r.outer)) + 0.35 : 1.75;
  if (multiple) dist = Math.max(dist, ...multiple.visual.companeros.map((c) => c.distancia + c.escala)) + 0.9;
  const hueco = alcance - dist;
  nLunas = hueco < 0.12 ? 0 : Math.min(nLunas, Math.max(1, Math.floor(hueco / 0.30)));
  compat(visual);

  const lunas = [];
  for (let i = 0; i < nLunas; i++) {
    const l = moonSpec(rng, nombre, i, giant);
    for (let k = 0; l.nombre === nombre || lunas.some((o) => o.nombre === l.nombre); k++) l.nombre = NOMBRES.nombreLuna(makeRng(`${seed} ${i} ${k}`, 'luna'));
    lunas.push(l);
  }

  const periodoOrbital = opts.contexto?.periodoDias;
  const duracionDia = multiple ? +multiple.meta.periodoHoras.toFixed(1)
    : acopladoMarea ? +((periodoOrbital ?? rng.range(3, 40)) * 24).toFixed(1) : diaRand;

  // Textos
  const rasgos = [];
  if (visual.auroras) rasgos.push('aurora');
  if (visual.rayos) rasgos.push('rayos');
  if (visual.anillos.length) rasgos.push('anillos');
  if (nLunas >= 4) rasgos.push('lunas');
  if (visual.nubes?.cic.length) rasgos.push('huracan');
  if (visual.nubes?.polvo) rasgos.push('polvo');
  if (visual.penachos) rasgos.push(visual.penachos[0].tipo ? 'penacho' : 'geiser');
  if (visual.brumaAlta) rasgos.push('bruma');
  const caraFija = acopladoMarea && !multiple && !opts._companero;
  let contexto = null;
  if (opts.contexto?.estrella) {
    const c = opts.contexto;
    const lejos = Number.isFinite(c.aUA) ? ` a ${num(c.aUA, 2)}\u00a0UA` : '';
    contexto = acopladoMarea && !multiple ? `Orbita ${c.estrella}${lejos} mostrándole siempre la misma cara.` : `Orbita ${c.estrella}${lejos}${c.periodoDias ? `, con un año de ${num(Math.round(c.periodoDias))} días` : ''}.`;
  } else if (caraFija && !visual.suelo.ojo) contexto = makeRng(seed, 'caras').pick(RASGOS.caras);
  const lore = redacta(seed, {
    tipo, variante: visual.variante, gas, g: gravedad, escape: velocidadEscape, radioKm, densidad, t: temperatura, dia: duracionDia, fijo: acopladoMarea, aire: atmosfera,
    lunas, anillos: visual.anillos.length > 0, anchoAnillos: visual.anillos.length ? Math.round((visual.anillos[0].outer - visual.anillos[0].inner) * radioKm / 100) * 100 : 0,
    acompanado: !!multiple || !!opts._companero, aurora: visual.auroraNombre, rasgos, anomalia: anomalias[0]?.descripcion, contexto,
  });

  const etiquetas = [];
  const clase = claseTamano(radioKm, gas);
  if (clase !== 'Tamaño terrestre' && clase !== 'Gigante') etiquetas.push(clase);
  if (acopladoMarea && !multiple && !opts._companero) etiquetas.push('Acoplado por marea');
  if (visual.anillos.length) etiquetas.push('Con anillos');
  if (visual.auroras) etiquetas.push(`Auroras ${visual.auroraNombre}`);
  if (visual.rayos) etiquetas.push('Tormentas eléctricas');
  if (visual.nubes?.cic.length) etiquetas.push('Huracanes');
  if (visual.nubes?.polvo) etiquetas.push('Tormentas de polvo');
  if (visual.penachos) etiquetas.push(visual.penachos[0].tipo ? 'Penachos volcánicos' : 'Géiseres');
  if (visual.brumaAlta) etiquetas.push('Capas de bruma');
  if (vivos) etiquetas.push('Varios biomas');

  const meta = {
    seed, nombre, designacion, sector, tipo, tipoNombre: T.nombre, familia: T.familia, origen: 'nucleo',
    variante: visual.variante, varianteNombre: visual.varianteNombre, descripcionTipo: visual.forma ? T.nombre.replace(/^Mundo/, 'Asteroide') : describe(T.nombre, visual.varianteNombre),
    composicion: P.comp, relieve: gas ? null : visual.varianteNombre,
    radioKm, radioTierras: +rRel.toFixed(rRel < 1 ? 3 : 2), escalaVisual: +Math.min(3.4, Math.max(0.28, rRel ** 0.42)).toFixed(3), claseTamano: clase,
    densidad, masaTierras, gravedad, gravedadDesc: gravityLabel(gravedad), velocidadEscape,
    temperatura, duracionDia, duracionDiaTexto: textoDia(duracionDia),
    acopladoMarea, rotacionRetrograda: visual.spin < 0, atmosfera, habitabilidad, estado,
    lunas: [], anillos: visual.anillos.length > 0, auroras: !!visual.auroras, tormentasElectricas: !!visual.rayos,
    anomalias, sistemaMultiple: multiple ? multiple.meta : null,
    etiquetas, lore: lore.join(' '), loreFrases: lore,
    contexto: opts.contexto ?? null,
    // Un mundo ciudad ya trae sus luces: el módulo de civilizaciones pone lo demás (órbita, nombre, historia)
    civilizacion: opts.civilizacion ?? (tipo === 'ciudad' ? { nivel: 4, nombre: null, superficiePropia: true } : null),
    superficie: pistasSuperficie(tipo, visual),
  };
  if (multiple) visual.multiple = multiple.visual;

  // Lunas: órbitas en radios del planeta (planeta = 1); con compañeros, por fuera de ellos
  const base = dist, saltos = lunas.map((m) => (dist += vrng.range(0.45, 0.85) + m.radio * 2));
  const prieto = saltos.length ? Math.min(1, (hueco - lunas[lunas.length - 1].radio) / (dist - base)) : 1;
  visual.moons = lunas.map((m, i) => {
    dist = base + (saltos[i] - base) * Math.max(0.1, prieto);
    m.distancia = +dist.toFixed(2);
    m.periodo = +(Math.pow(dist, 1.5) * vrng.range(9, 14)).toFixed(1); // segundos de animación por vuelta
    const mr = Math.round(radioKm * m.radio);
    const mv = aspectoDe(m.tipo, makeRng(m.seed, 'visual'), true, { radioKm: mr < 420 ? mr : 0 });
    mv.nubes = null; mv.rayos = null; mv.auroras = null; mv.trafico = null; mv.anillos = []; mv.atm.fuerza *= 0.35; mv.spin = 0.02; mv.tilt = 0;
    compat(mv);
    meta.lunas.push({ nombre: m.nombre, tipo: m.tipo, tipoNombre: PLANET_TYPES[m.tipo].nombre, descripcionTipo: describe(PLANET_TYPES[m.tipo].nombre, mv.varianteNombre), radioKm: mr, periodoDias: +(m.periodo * 0.9).toFixed(1), distanciaRadios: m.distancia });
    return { ...m, visual: mv };
  });
  return { meta, visual };
}
