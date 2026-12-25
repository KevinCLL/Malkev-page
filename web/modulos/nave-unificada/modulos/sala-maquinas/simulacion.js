//# allFunctionsCalledOnLoad
// simulacion.js · el reactor de fusión de La Malkevnia como sistema dinámico sencillo y jugable.
// Sin Three.js ni DOM: se puede probar en Node. Todo normalizado a 0..1; las unidades «de verdad» solo se
// calculan para mostrarlas (ver UNIDADES).
//
//   const sim = crearSimulacion({ semilla: 7 });
//   sim.paso(dt, { presente: true });              // presente = el jugador está en la sala de máquinas
//   sim.accion('valvula', { id: 'refrigerante', delta: +0.05 });
//   sim.on('averia', a => …);
//   sim.estado.temperatura …
//
// Modelo (por segundo):
//   densidad   d → inyector (τ 2,5 s); con parada de emergencia cae a 0.
//   contención c → 1 − 0,9·media(desalineación)^1,2 (τ 1,2 s). Los anillos se desalinean en una avería.
//   potencia   P = d · (0,55 + 0,45·c)
//   calor      G = 0,62·d·(1 + 0,6·(1 − c))
//   caudal     F = válvula · eficiencia de la bomba · (0,3 + 0,7·nivel)
//   T' = kT · (G − 0,95·F·(0,25 + T) − 0,04·(T − 0,1))
//   presión    → 0,12 + 0,5·T + 0,28·válvula·eficiencia − 0,45·alivio − 0,3·fuga, escalada por (0,4 + 0,6·nivel)
//   nivel      − fuga − alivio + reserva (que se gasta y se recicla despacio)

const coma = (x, d) => x.toFixed(d).replace('.', ',');           // decimales a la española
export const UNIDADES = {
  temperatura: v => coma(1.5 + v * 11, 1) + ' MK',             // megakelvin del plasma
  presion: v => coma(v * 18, 1) + ' MPa',                       // circuito primario
  potencia: v => coma(v * 2.4, 2) + ' GW',
  caudal: v => Math.round(v * 340) + ' L/s',
  porcentaje: v => Math.round(v * 100) + ' %',
  // valores numéricos sin unidad, para manómetros y gráficas
  mk: v => 1.5 + v * 11, mpa: v => v * 18, gw: v => v * 2.4,
};

export const NOMBRES = {
  valvulas: { refrigerante: 'Válvula de refrigerante', inyector: 'Inyector de deuterio', alivio: 'Válvula de alivio', reserva: 'Válvula de reserva' },
  averias: { sobrecalentamiento: 'Sobrecalentamiento', fuga: 'Fuga de refrigerante', contencion: 'Contención desalineada' },
  juntas: { 'junta-1': 'junta R-1 (salida de la bomba)', 'junta-2': 'junta R-2 (intercambiador)', 'junta-3': 'junta R-3 (colector de los depósitos)' },
  niveles: { estable: 'Estable', atencion: 'Atención', critico: 'Crítico', parada: 'Parada de emergencia', arranque: 'Arrancando' },
};

const JUNTAS = ['junta-1', 'junta-2', 'junta-3'];
const TIPOS = ['sobrecalentamiento', 'fuga', 'contencion'];
const VENTANA_ANILLO = 0.62;          // anchura (rad) de la ventana del minijuego de alineación
const PASO = 1 / 30;                  // integración a 30 Hz fijos

// PRNG pequeño y reproducible
function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const clamp01 = x => (x < 0 ? 0 : x > 1 ? 1 : x);
const acercar = (a, b, dt, tau) => a + (b - a) * (1 - Math.exp(-dt / tau));
const haciaConVelocidad = (a, b, vel) => (Math.abs(b - a) <= vel ? b : a + Math.sign(b - a) * vel);
const banda = (x, lo, hi, suave) => (x < lo ? clamp01(1 - (lo - x) / suave) : x > hi ? clamp01(1 - (x - hi) / suave) : 1);
const envolverAngulo = a => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };

export function crearSimulacion(opts = {}) {
  const rnd = mulberry32(opts.semilla ?? (Date.now() & 0xffffffff));
  const entre = (a, b) => a + (b - a) * rnd();
  const DURACION_TURNO = opts.duracionTurno ?? 180;
  const oyentes = new Map();
  const emitir = (ev, datos) => { for (const fn of oyentes.get(ev) || []) { try { fn(datos); } catch (e) { console.error(e); } } };

  const HIST = 120;                    // 60 s a 2 Hz
  const nuevaSerie = () => new Float32Array(HIST);

  const e = {
    t: 0,
    modo: 'auto',                      // 'auto' (regulador automático) | 'manual' | 'turno'
    nivel: 'estable',
    estabilidad: 1,
    temperatura: 0.48, presion: 0.5, refrigerante: 0.92, reserva: 0.85, contencion: 1,
    densidad: 0.55, potencia: 0.54, demanda: 0.54, caudal: 0.5, temperaturaRefrigerante: 0.3,
    tendencia: { temperatura: 0, presion: 0, refrigerante: 0 },   // derivadas suavizadas (por segundo)
    valvulas: { refrigerante: 0.5, inyector: 0.55, alivio: 0, reserva: 0 },     // posición real
    objetivo: { refrigerante: 0.5, inyector: 0.55, alivio: 0, reserva: 0 },     // posición pedida
    bomba: { eficiencia: 1, atascada: false, rearme: 0, rpm: 0.5 },
    anillos: [0, 1, 2].map(i => ({ fase: 0, desalineacion: 0, fijado: 0, velocidad: 2.0 + i * 0.45 })),
    averias: [],
    alivioAuto: 0,                     // segundos que queda abierta la válvula de seguridad
    scram: 0,                          // 0..1 apagado
    arranque: 0,                       // 0..1 secuencia de arranque en curso
    enParada: false,
    turno: null,                       // { activo, tiempo, duracion, puntos, estableSeg, resueltas, demandasCumplidas, scram }
    mejorTurno: opts.mejorTurno ?? 0,
    historial: { temperatura: nuevaSerie(), potencia: nuevaSerie(), presion: nuevaSerie(), refrigerante: nuevaSerie(), contencion: nuevaSerie(), demanda: nuevaSerie(), indice: 0 },
    mensajes: [],
    calibrando: false,                 // el jugador está en la consola de contención
  };
  for (const k of ['temperatura', 'potencia', 'presion', 'refrigerante', 'contencion', 'demanda']) e.historial[k].fill(e[k]);

  let proximaAveria = entre(25, 40);
  let proximaDemanda = 30;
  let tiempoCritico = { temperatura: 0, contencion: 0 };
  let acumuladorHist = 0, acumulador = 0;
  let presenteAntes = false, ausenteSeg = 0;
  let idAveria = 1;
  let demandaPendiente = null;          // { valor, desde }
  const prevNivel = { v: e.nivel };

  function mensaje(texto, tipo = 'info') {
    e.mensajes.unshift({ t: e.t, texto, tipo });
    if (e.mensajes.length > 6) e.mensajes.length = 6;
    emitir('mensaje', { texto, tipo });
  }

  /* ---------- Averías ---------- */
  function crearAveria(tipo, lugar) {
    if (e.enParada || e.arranque > 0) return null;
    if (e.averias.some(a => a.tipo === tipo)) return null;
    const a = { id: idAveria++, tipo, desde: e.t, gravedad: 0.35, progreso: 0, lugar: null };
    if (tipo === 'fuga') a.lugar = lugar || JUNTAS[Math.floor(rnd() * JUNTAS.length)];
    if (tipo === 'sobrecalentamiento') { e.bomba.atascada = true; e.bomba.rearme = 0; }
    if (tipo === 'contencion') {
      // 2 o 3 anillos se sueltan; sus marcas empiezan a girar
      const n = e.turno?.activo ? (rnd() < 0.5 ? 3 : 2) : 2;
      const orden = [0, 1, 2].sort(() => rnd() - 0.5).slice(0, n);
      a.anillos = orden;
      for (const i of orden) { e.anillos[i].desalineacion = Math.max(e.anillos[i].desalineacion, 0.18); e.anillos[i].fase = entre(-Math.PI, Math.PI); }
    }
    e.averias.push(a);
    const texto = tipo === 'fuga' ? `Fuga de refrigerante en la ${NOMBRES.juntas[a.lugar]}`
      : tipo === 'sobrecalentamiento' ? 'Sobrecalentamiento: la bomba de refrigerante se ha atascado'
      : 'Contención desalineada: los anillos magnéticos se han soltado';
    mensaje(texto, 'aviso');
    emitir('averia', { ...a });
    return a;
  }
  function resolverAveria(a, motivo = 'jugador') {
    const i = e.averias.indexOf(a); if (i < 0) return;
    e.averias.splice(i, 1);
    if (a.tipo === 'sobrecalentamiento') { e.bomba.atascada = false; e.bomba.rearme = 0; }
    if (a.tipo === 'contencion') for (const k of a.anillos || []) e.anillos[k].desalineacion = 0;
    const seg = e.t - a.desde;
    if (e.turno?.activo && motivo === 'jugador') { e.turno.resueltas++; e.turno.puntos += 25 + Math.max(0, Math.round(30 - seg)); }
    mensaje(motivo === 'parada' ? 'Sin campo magnético, los anillos han vuelto solos a su sitio' : motivo === 'drones' ? `Tuerca ha reparado: ${NOMBRES.averias[a.tipo].toLowerCase()}` : `Reparado: ${NOMBRES.averias[a.tipo].toLowerCase()}`, 'ok');
    emitir('reparada', { ...a, segundos: seg, motivo });
  }

  /* ---------- Parada de emergencia y arranque ---------- */
  function scram(motivo) {
    if (e.enParada) return;
    e.enParada = true; e.arranque = 0;
    e.objetivo.inyector = 0;
    mensaje(`Parada de emergencia: ${motivo}. El núcleo se apaga con seguridad.`, 'critico');
    emitir('scram', { motivo });
    if (e.turno?.activo) { e.turno.scram = true; e.turno.puntos = Math.max(0, e.turno.puntos - 50); terminarTurno('scram'); }
  }
  function puedeArrancar() {
    if (!e.enParada) return { ok: false, motivo: 'El reactor ya está en marcha' };
    if (e.scram < 0.95) return { ok: false, motivo: 'Espera a que el núcleo termine de apagarse' };
    if (e.averias.length) return { ok: false, motivo: `Repara antes la avería pendiente: ${NOMBRES.averias[e.averias[0].tipo].toLowerCase()}` };
    if (e.temperatura > 0.42) return { ok: false, motivo: e.objetivo.refrigerante < 0.4 ? 'El núcleo aún está demasiado caliente: abre la válvula de refrigerante' : 'El núcleo aún está demasiado caliente: espera a que se enfríe' };
    if (e.refrigerante < 0.4) return { ok: false, motivo: 'Falta refrigerante: abre la válvula de la reserva' };
    return { ok: true };
  }
  function arrancar() {
    const p = puedeArrancar(); if (!p.ok) { mensaje(p.motivo, 'aviso'); return p; }
    e.arranque = 0.0001; mensaje('Secuencia de arranque: cebando el plasma…', 'info'); emitir('arranque', {});
    return { ok: true };
  }

  /* ---------- Turno de guardia ---------- */
  function iniciarTurno() {
    if (e.turno?.activo) return { ok: false, motivo: 'Ya estás de guardia' };
    if (e.enParada || e.arranque > 0) return { ok: false, motivo: 'Arranca antes el reactor' };
    e.turno = { activo: true, tiempo: 0, duracion: DURACION_TURNO, puntos: 0, estableSeg: 0, resueltas: 0, demandasCumplidas: 0, demandas: 0, scram: false, resultado: null };
    e.modo = 'turno';
    proximaAveria = entre(7, 11);
    proximaDemanda = entre(14, 20);
    mensaje('Turno de guardia: el regulador automático queda desconectado. Mantén el reactor estable.', 'info');
    emitir('turno', { fase: 'inicio', duracion: DURACION_TURNO });
    return { ok: true };
  }
  function terminarTurno(razon = 'fin') {
    const tu = e.turno; if (!tu?.activo) return null;
    tu.activo = false;
    const pct = tu.tiempo > 0 ? tu.estableSeg / tu.tiempo : 0;
    const rango = tu.scram ? 'Turno interrumpido' : razon === 'abandono' ? 'Turno abandonado'
      : pct >= 0.85 ? 'Guardia impecable' : pct >= 0.65 ? 'Guardia sólida' : pct >= 0.4 ? 'Guardia irregular' : 'Guardia accidentada';
    tu.resultado = { puntos: Math.round(tu.puntos), estable: pct, resueltas: tu.resueltas, demandas: `${tu.demandasCumplidas}/${tu.demandas}`, rango, razon, record: false };
    if (!tu.scram && razon !== 'abandono' && tu.puntos > e.mejorTurno) { e.mejorTurno = Math.round(tu.puntos); tu.resultado.record = true; }
    e.modo = 'auto';                   // el regulador vuelve a tomar el mando
    demandaPendiente = null; ausenteSeg = 0;
    mensaje(`Fin del turno · ${rango} · ${Math.round(tu.puntos)} puntos`, tu.scram ? 'critico' : 'ok');
    emitir('turno', { fase: 'fin', resultado: { ...tu.resultado } });
    proximaAveria = entre(60, 110);
    return tu.resultado;
  }

  /* ---------- Regulador automático (fuera de turno) ---------- */
  function regular(dt) {
    const o = e.objetivo;
    // inyector: lo que pide el puente, recortado con suavidad si el núcleo se calienta
    const base = Math.min(0.9, Math.max(0.2, e.demanda / (0.55 + 0.45 * Math.max(0.3, e.contencion))));
    const termico = clamp01((0.72 - e.temperatura) / 0.14);
    o.inyector = haciaConVelocidad(o.inyector, 0.2 + (base - 0.2) * termico, 0.08 * dt);
    // refrigerante: PD sobre la temperatura
    o.refrigerante = Math.min(1, Math.max(0.2, o.refrigerante + ((e.temperatura - 0.48) * 0.9 + e.tendencia.temperatura * 0.6) * dt));
    o.alivio = e.presion > 0.8 ? Math.min(1, o.alivio + 0.8 * dt) : Math.max(0, o.alivio - 0.6 * dt);
    const hayFuga = e.averias.some(a => a.tipo === 'fuga');
    o.reserva = e.refrigerante < (hayFuga ? 0.85 : 0.8) && e.reserva > 0.05 ? Math.min(1, o.reserva + 0.6 * dt) : Math.max(0, o.reserva - 0.6 * dt);
  }

  /* ---------- Integración ---------- */
  function integrar(dt, presente) {
    e.t += dt;
    const v = e.valvulas, o = e.objetivo;
    if (e.modo === 'auto' && !e.enParada && e.arranque === 0) regular(dt);
    if (e.enParada) { o.inyector = 0; }
    // las válvulas recorren su carrera a velocidad limitada (2 s de cerrada a abierta)
    for (const k in v) v[k] = haciaConVelocidad(v[k], o[k], 0.5 * dt);

    // anillos: los desalineados giran; los alineados vuelven a la referencia
    const fuerte = e.turno?.activo ? 1 : 0.75;    // fuera de turno la deriva se queda a medias
    const avCont = e.averias.find(a => a.tipo === 'contencion');
    for (const [i, a] of e.anillos.entries()) {
      if (a.desalineacion > 0) {
        if (avCont && (avCont.anillos || []).includes(i)) a.desalineacion = Math.min(fuerte, a.desalineacion + 0.016 * dt * (0.6 + 0.4 * avCont.gravedad));
        a.fase = envolverAngulo(a.fase + a.velocidad * (e.turno?.activo ? 1.15 : 1) * dt);
      } else {
        a.fase = acercar(a.fase, 0, dt, 0.35);
      }
      a.fijado = Math.max(0, a.fijado - dt * 1.5);
    }
    const mediaDes = (e.anillos[0].desalineacion + e.anillos[1].desalineacion + e.anillos[2].desalineacion) / 3;
    const cObj = e.enParada ? 0 : 1 - 0.9 * Math.pow(mediaDes, 1.2);
    e.contencion = acercar(e.contencion, e.enParada ? Math.max(0.0, cObj) : cObj, dt, 1.2);

    // parada y arranque
    if (e.enParada && !e.arranque) e.scram = Math.min(1, e.scram + dt / 3);
    // sin plasma no hay campo que calibrar: al apagarse, los anillos sueltos vuelven a su posición de reposo
    if (avCont && e.enParada && e.scram >= 0.95) resolverAveria(avCont, 'parada');
    if (e.arranque > 0) {
      e.arranque = Math.min(1, e.arranque + dt / 7);
      e.scram = 1 - e.arranque;
      o.inyector = 0.35 * e.arranque;
      if (e.arranque >= 1) {
        e.arranque = 0; e.scram = 0; e.enParada = false; e.modo = e.turno?.activo ? 'turno' : 'auto';
        o.inyector = 0.45; tiempoCritico = { temperatura: 0, contencion: 0 };
        mensaje('Reactor en línea. Regulador automático conectado.', 'ok'); emitir('reactivado', {});
      }
    }

    // plasma, potencia y calor
    const encendido = 1 - e.scram;
    e.densidad = acercar(e.densidad, v.inyector * encendido, dt, e.enParada ? 0.6 : 2.5);
    e.potencia = e.densidad * (0.55 + 0.45 * e.contencion);
    const G = 0.62 * e.densidad * (1 + 0.6 * (1 - e.contencion));

    // bomba
    const b = e.bomba;
    const efObj = b.atascada ? 0.25 : 1;
    b.eficiencia = acercar(b.eficiencia, efObj, dt, b.atascada ? 2.5 : 1.8);
    b.rpm = acercar(b.rpm, b.atascada ? 0.08 : v.refrigerante * (0.4 + 0.6 * Math.min(1, e.refrigerante * 1.4)), dt, 0.8);

    // refrigerante
    const fuga = e.averias.find(a => a.tipo === 'fuga');
    const perdidaFuga = fuga ? 0.02 * fuga.gravedad * (e.turno?.activo ? 1 : 0.6) : 0;
    const alivio = Math.max(v.alivio, e.alivioAuto > 0 ? 1 : 0);
    e.refrigerante = clamp01(e.refrigerante - (perdidaFuga + 0.012 * alivio) * dt);
    if (v.reserva > 0 && e.reserva > 0 && e.refrigerante < 0.995) {
      const q = Math.min(0.06 * v.reserva * dt, e.reserva / 0.8, 1 - e.refrigerante);
      e.refrigerante += q; e.reserva = Math.max(0, e.reserva - q * 0.8);
    }
    e.reserva = Math.min(1, e.reserva + (e.enParada ? 0.012 : 0.002) * dt);      // parado, el reciclador rellena deprisa
    e.caudal = v.refrigerante * b.eficiencia * (0.3 + 0.7 * e.refrigerante);

    // temperatura del núcleo
    const T0 = e.temperatura;
    const C = 0.95 * e.caudal * (0.25 + e.temperatura);
    e.temperatura = Math.max(0.05, e.temperatura + 0.09 * (G - C - 0.04 * (e.temperatura - 0.1)) * dt);
    e.temperaturaRefrigerante = acercar(e.temperaturaRefrigerante, clamp01(0.15 + e.temperatura * 0.55 - e.caudal * 0.25), dt, 2);

    // presión del circuito primario
    const P0 = e.presion;
    const pObj = (0.12 + 0.5 * e.temperatura + 0.28 * v.refrigerante * b.eficiencia - 0.45 * alivio - (fuga ? 0.3 * fuga.gravedad : 0)) * (0.4 + 0.6 * e.refrigerante);
    e.presion = clamp01(acercar(e.presion, pObj, dt, 2.2));
    if (e.presion > 0.96 && e.alivioAuto <= 0) { e.alivioAuto = 3; mensaje('Sobrepresión: la válvula de seguridad se ha disparado', 'aviso'); emitir('alivio-auto', {}); }
    e.alivioAuto = Math.max(0, e.alivioAuto - dt);

    // tendencias suavizadas (para las flechas de los paneles)
    e.tendencia.temperatura = acercar(e.tendencia.temperatura, (e.temperatura - T0) / dt, dt, 1);
    e.tendencia.presion = acercar(e.tendencia.presion, (e.presion - P0) / dt, dt, 1);

    // gravedad de las averías y drones
    for (const a of e.averias) a.gravedad = Math.min(1, a.gravedad + dt / (e.turno?.activo ? 22 : 40));
    if (!presente && e.turno?.activo) {
      ausenteSeg += dt;
      if (ausenteSeg >= 12 && ausenteSeg - dt < 12) mensaje('El turno sigue en marcha: vuelve a la sala de máquinas', 'aviso');
      if (ausenteSeg > 45) terminarTurno('abandono');
    } else if (!presente) {
      ausenteSeg += dt;
      if (ausenteSeg > 8 && e.modo === 'manual' && !e.enParada) e.modo = 'auto';
      if (ausenteSeg > 20 && e.averias.length) { for (const a of [...e.averias]) resolverAveria(a, 'drones'); }
      if (ausenteSeg > 25 && e.enParada && e.scram >= 1 && e.temperatura < 0.42) arrancar();   // los drones también rearrancan
    } else ausenteSeg = 0;
    if (e.refrigerante < 0.25 && !fuga && !e.enParada && !e.turno?.activo && !presente) e.objetivo.reserva = 1;

    // demanda de potencia
    if (e.turno?.activo) {
      proximaDemanda -= dt;
      if (proximaDemanda <= 0 && !e.enParada) {
        let nueva = e.potencia;
        for (let k = 0; k < 12 && Math.abs(nueva - e.potencia) < 0.15; k++) nueva = Math.round(entre(0.3, 0.85) * 20) / 20;
        e.demanda = nueva; demandaPendiente = { valor: nueva, desde: e.t }; e.turno.demandas++;
        mensaje(`El puente pide ${Math.round(nueva * 100)} % de potencia`, 'info'); emitir('demanda', { valor: nueva });
        proximaDemanda = entre(26, 38);
      }
      if (demandaPendiente) demandaPendiente.sostenido = Math.abs(e.potencia - e.demanda) < 0.06 ? (demandaPendiente.sostenido || 0) + dt : 0;
      if (demandaPendiente && demandaPendiente.sostenido >= 2) {
        const seg = e.t - demandaPendiente.desde;
        e.turno.demandasCumplidas++; e.turno.puntos += 10 + Math.max(0, Math.round(15 - seg));
        mensaje('Potencia entregada al puente', 'ok'); demandaPendiente = null;
      }
    } else {
      // crucero: la demanda pasea despacio entre 0,48 y 0,6
      e.demanda = 0.54 + Math.sin(e.t * 0.021) * 0.04 + Math.sin(e.t * 0.0073 + 1.3) * 0.02;
    }

    // averías nuevas
    const maxAverias = e.turno?.activo ? 2 + (e.turno.tiempo > 100 ? 1 : 0) : 1;
    if ((presente || e.turno?.activo) && opts.averias !== 'nunca' && !e.enParada && e.arranque === 0) {
      proximaAveria -= dt;
      if (proximaAveria <= 0) {
        if (e.averias.length < maxAverias) {
          const libres = TIPOS.filter(t => !e.averias.some(a => a.tipo === t));
          crearAveria(libres[Math.floor(rnd() * libres.length)]);
        }
        proximaAveria = e.turno?.activo ? entre(16, 30) * (e.turno.tiempo > 90 ? 0.8 : 1) : entre(60, 110);
      }
    }

    // estabilidad y nivel
    const fT = banda(e.temperatura, 0.3, 0.62, 0.22);
    const fP = banda(e.presion, 0.22, 0.78, 0.2);
    const fL = clamp01((e.refrigerante - 0.3) / 0.3);
    const fC = clamp01((e.contencion - 0.35) / 0.5);
    const fD = e.turno?.activo ? 1 - Math.min(1, Math.abs(e.potencia - e.demanda) / 0.4) * 0.35 : 1;
    let S = fT * Math.pow(fP, 0.7) * Math.pow(fL, 0.6) * fC * fD;
    // una avería sin reparar nunca deja el reactor en «estable»
    if (e.averias.length) S = Math.min(S, 0.66 - 0.22 * Math.max(...e.averias.map(a => a.gravedad)));
    e.estabilidad = e.enParada ? 0 : S;
    // histéresis para que el nivel no parpadee en la frontera
    const ant = prevNivel.v, sube = ant === 'critico' ? 0.44 : 0.4, est = ant === 'estable' ? 0.66 : 0.72;
    let nivel = e.enParada ? 'parada' : e.arranque > 0 ? 'arranque' : S >= est ? 'estable' : S >= (ant === 'critico' ? sube : 0.38) ? 'atencion' : 'critico';
    if (nivel !== prevNivel.v) {
      const ant = prevNivel.v; prevNivel.v = nivel; e.nivel = nivel;
      if (nivel === 'critico') mensaje('Estado crítico: estabiliza el núcleo', 'critico');
      emitir('nivel', { nivel, anterior: ant });
    }

    // disparos de la parada de emergencia
    if (!e.enParada && e.arranque === 0) {
      tiempoCritico.temperatura = e.temperatura >= 0.95 ? tiempoCritico.temperatura + dt : 0;
      tiempoCritico.contencion = e.contencion <= 0.22 ? tiempoCritico.contencion + dt : 0;
      if (tiempoCritico.temperatura > 3) scram('temperatura del núcleo fuera de límites');
      else if (tiempoCritico.contencion > 3) scram('campo de contención perdido');
    }

    // puntuación del turno
    if (e.turno?.activo) {
      const tu = e.turno; tu.tiempo += dt;
      if (e.nivel === 'estable') { tu.estableSeg += dt; tu.puntos += dt; } else if (e.nivel === 'atencion') tu.puntos += dt * 0.4;
      if (tu.tiempo >= tu.duracion) terminarTurno('fin');
    }

    // historial a 2 Hz
    acumuladorHist += dt;
    if (acumuladorHist >= 0.5) {
      acumuladorHist -= 0.5; const h = e.historial; h.indice = (h.indice + 1) % HIST;
      for (const k of ['temperatura', 'potencia', 'presion', 'refrigerante', 'contencion', 'demanda']) h[k][h.indice] = e[k];
    }
  }

  /* ---------- API ---------- */
  const sim = {
    estado: e,
    VENTANA_ANILLO,
    minutosTurno: Math.max(1, Math.round(DURACION_TURNO / 60)),
    on(ev, fn) { if (!oyentes.has(ev)) oyentes.set(ev, new Set()); oyentes.get(ev).add(fn); return () => oyentes.get(ev)?.delete(fn); },
    paso(dt, { presente = true } = {}) {
      acumulador += Math.min(dt, 0.25);
      while (acumulador >= PASO) { integrar(PASO, presente); acumulador -= PASO; }
      if (presente !== presenteAntes) presenteAntes = presente;
    },
    // nombre: 'valvula' { id, delta | valor } · 'sellar' { lugar } · 'rearmarBomba' · 'fijarAnillo' · 'turno' ('iniciar'|'terminar') ·
    //         'arrancar' · 'regulador' (bool) · 'calibrando' (bool)
    accion(nombre, datos = {}) {
      switch (nombre) {
        case 'valvula': {
          const id = datos.id; if (!(id in e.objetivo)) return { ok: false };
          if (id === 'inyector' && e.enParada) { mensaje('El inyector está bloqueado durante la parada', 'aviso'); return { ok: false }; }
          if (e.modo === 'auto') { e.modo = 'manual'; mensaje('Regulador automático desconectado: control manual', 'info'); }
          const nuevo = clamp01(datos.valor ?? e.objetivo[id] + (datos.delta || 0));
          e.objetivo[id] = nuevo;
          if (datos.directo) e.valvulas[id] = nuevo;     // al girar el volante a mano, la válvula sigue a la mano
          return { ok: true, valor: nuevo };
        }
        case 'sellar': {
          const a = e.averias.find(x => x.tipo === 'fuga' && (!datos.lugar || x.lugar === datos.lugar));
          if (!a) return { ok: false };
          a.progreso = Math.min(1, a.progreso + 0.25);
          if (a.progreso >= 1) { resolverAveria(a); return { ok: true, hecho: true }; }
          return { ok: true, hecho: false, progreso: a.progreso };
        }
        case 'rearmarBomba': {
          const a = e.averias.find(x => x.tipo === 'sobrecalentamiento');
          if (!a) return { ok: false };
          e.bomba.rearme = Math.min(1, e.bomba.rearme + 1 / 3); a.progreso = e.bomba.rearme;
          if (e.bomba.rearme >= 0.999) { resolverAveria(a); return { ok: true, hecho: true }; }
          return { ok: true, hecho: false, progreso: e.bomba.rearme };
        }
        case 'fijarAnillo': {
          const i = e.anillos.findIndex(a => a.desalineacion > 0);
          if (i < 0) return { ok: false, motivo: 'alineados' };
          const a = e.anillos[i];
          const acierto = Math.abs(envolverAngulo(a.fase)) <= VENTANA_ANILLO / 2;
          if (acierto) {
            a.desalineacion = 0; a.fijado = 1; a.fase = envolverAngulo(a.fase);
            emitir('anillo', { indice: i, ok: true });
            const av = e.averias.find(x => x.tipo === 'contencion');
            if (av && e.anillos.every(r => r.desalineacion === 0)) resolverAveria(av);
            else if (av) av.progreso = av.anillos.filter(k => e.anillos[k].desalineacion === 0).length / av.anillos.length;
          } else {
            a.desalineacion = Math.min(1, a.desalineacion + 0.06);
            emitir('anillo', { indice: i, ok: false });
          }
          return { ok: true, acierto, indice: i };
        }
        case 'turno': return datos === 'terminar' ? (terminarTurno('abandono'), { ok: true }) : iniciarTurno();
        case 'arrancar': return arrancar();
        case 'regulador': {
          if (e.turno?.activo || e.enParada) return { ok: false };
          e.modo = datos ? 'auto' : 'manual';
          mensaje(datos ? 'Regulador automático conectado' : 'Control manual', 'info');
          return { ok: true };
        }
        case 'calibrando': e.calibrando = !!datos; return { ok: true };
      }
      return { ok: false };
    },
    forzarAveria: (tipo, lugar) => crearAveria(tipo, lugar),
    puedeArrancar,
    // instantánea serializable (sin Float32Array)
    serializar() {
      const h = e.historial;
      return JSON.parse(JSON.stringify({ ...e, historial: undefined, ultimo: { temperatura: h.temperatura[h.indice], potencia: h.potencia[h.indice] } }));
    },
  };
  return sim;
}
