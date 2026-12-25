//# allFunctionsCalledOnLoad
// pantallas.js · contenido de los hologramas de la sala de máquinas: pantalla principal, banda del reactor, estaciones,
// pantallas de la consola y balizas que señalan dónde está cada avería.
// El aspecto (shader, marcos, trazos) es de paneles.js; aquí solo se decide qué se dibuja y cuándo.
import * as THREE from 'three';
import { PALETA, clamp01, texturaCanvas } from './comun.js';

const COLOR_NIVEL = { estable: PALETA.turquesa, atencion: PALETA.ambar, critico: PALETA.critico, parada: PALETA.lavanda, arranque: PALETA.cian };
const TIPO_NIVEL = { estable: 'ok', atencion: 'aviso', critico: 'critico', parada: 'aviso', arranque: 'info' };
const mmss = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const pct = v => Math.round(v * 100) + ' %';

/* ---------- Qué conviene hacer ahora ---------- */
// Lista ordenada de { texto, tipo } con lo que pasa y cómo se arregla. La usan la pantalla principal y las estaciones.
export function consejos(e, sim, NOMBRES) {
  const out = [];
  if (e.arranque > 0) { out.push({ texto: `Cebando el plasma: ${pct(e.arranque)}`, tipo: 'info' }); return out; }
  if (e.enParada) {
    const p = sim.puedeArrancar();
    out.push(p.ok ? { texto: 'Núcleo frío: arráncalo desde esta consola', tipo: 'ok' } : { texto: p.motivo, tipo: 'aviso' });
  }
  for (const a of e.averias) {
    const tipo = a.gravedad > 0.75 ? 'critico' : 'aviso';
    if (a.tipo === 'sobrecalentamiento') out.push({ texto: `Bomba P-1 atascada: tira de su palanca (${Math.round(e.bomba.rearme * 3)}/3), a babor`, tipo });
    else if (a.tipo === 'fuga') out.push({ texto: `Fuga en la ${NOMBRES.juntas[a.lugar].split(' (')[0]}: séllala a mano (${Math.round(a.progreso * 4)}/4)`, tipo });
    else { const n = e.anillos.filter(r => r.desalineacion > 0).length; out.push({ texto: `${n === 1 ? 'Un anillo suelto' : n + ' anillos sueltos'}: calibra el campo, a estribor`, tipo }); }
  }
  if (!e.enParada) {
    if (e.temperatura > 0.66) out.push({ texto: 'El núcleo se calienta: más refrigerante o menos inyector', tipo: e.temperatura > 0.82 ? 'critico' : 'aviso' });
    if (e.presion > 0.8) out.push({ texto: 'Presión alta: abre la válvula de alivio', tipo: e.presion > 0.92 ? 'critico' : 'aviso' });
    if (e.refrigerante < 0.55) out.push({ texto: e.reserva > 0.05 ? 'Nivel bajo: abre la válvula de reserva' : 'Nivel bajo y reserva vacía: cierra el alivio', tipo: e.refrigerante < 0.35 ? 'critico' : 'aviso' });
    if (e.turno?.activo && Math.abs(e.potencia - e.demanda) > 0.06) out.push({ texto: `El puente pide ${pct(e.demanda)}: ${e.potencia < e.demanda ? 'abre' : 'cierra'} el inyector`, tipo: 'info' });
    if (!out.length) out.push({ texto: e.modo === 'auto' ? 'Todo en orden. El regulador lleva el reactor' : 'Todo en orden. Llevas tú el reactor', tipo: 'ok' });
  }
  return out;
}

// Generador: cada pantalla se dibuja aparte, porque medir y pintar sus textos lleva unos milisegundos.
export function* crearPantallas({ P, C, e, sim, NOMBRES, UNIDADES }) {
  const { ui, crearHolo } = P;
  const piezas = [];
  const raiz = C.raiz;
  const lista = [];                       // { holo, dibujar, cada, t, clave, vista } redibujado con turno rotatorio
  let ahora = 0;                          // s; `vista` guarda la última vez que cada pantalla se dibujó de verdad
  let ultimosConsejos = consejos(e, sim, NOMBRES);

  /* ---------- historial en orden (el búfer de la simulación es circular) ---------- */
  const N = e.historial.temperatura.length;
  const serie = { temperatura: new Float32Array(N), potencia: new Float32Array(N), demanda: new Float32Array(N), presion: new Float32Array(N), contencion: new Float32Array(N) };
  function ordenar() {
    const h = e.historial, i0 = h.indice + 1;
    for (const k in serie) { const s = serie[k], o = h[k]; for (let i = 0; i < N; i++) s[i] = o[(i0 + i) % N]; }
  }

  function anadir(op, dibujar, { cada = 0.25, clave = null, pos, rotY = 0, padre = raiz, quat = null } = {}) {
    const holo = crearHolo(op);
    holo.group.position.copy(pos);
    if (quat) holo.group.quaternion.copy(quat); else holo.group.rotation.y = rotY;
    padre.add(holo.group);
    piezas.push(holo);
    const item = { holo, dibujar, cada, t: Math.random() * cada, clave, valorClave: null, vista: 0 };
    holo.mesh.onBeforeRender = () => { item.vista = ahora; };
    lista.push(item);
    holo.redibujar(dibujar);
    return item;
  }

  /* ---------- pantalla principal (mamparo de popa) ---------- */
  const zonasT = [{ desde: 0.27, hasta: 0.62, color: PALETA.turquesa }, { desde: 0.62, hasta: 0.82, color: PALETA.ambar }, { desde: 0.82, hasta: 1, color: PALETA.critico }];
  const zonasP = [{ desde: 0.2, hasta: 0.78, color: PALETA.turquesa }, { desde: 0.78, hasta: 0.92, color: PALETA.ambar }, { desde: 0.92, hasta: 1, color: PALETA.critico }];
  const zonasL = [{ desde: 0, hasta: 0.35, color: PALETA.critico }, { desde: 0.35, hasta: 0.55, color: PALETA.ambar }, { desde: 0.55, hasta: 1, color: PALETA.turquesa }];
  const zonasC = [{ desde: 0, hasta: 0.4, color: PALETA.critico }, { desde: 0.4, hasta: 0.75, color: PALETA.ambar }, { desde: 0.75, hasta: 1, color: PALETA.turquesa }];
  const colorZona = (v, zonas) => { for (const z of zonas) if (v >= z.desde && v <= z.hasta) return z.color; return zonas[0].color === PALETA.critico ? PALETA.critico : PALETA.ambar; };
  const modoTexto = () => e.turno?.activo ? `Turno de guardia · ${mmss(e.turno.duracion - e.turno.tiempo)} · ${Math.round(e.turno.puntos)} puntos` : e.enParada || e.arranque > 0 ? 'Regulador en espera' : e.modo === 'auto' ? 'Regulador automático conectado' : 'Control manual';

  function principal(g, w, h) {
    ordenar();
    const cn = COLOR_NIVEL[e.nivel];
    ui.fondo(g, w, h, PALETA.cian);
    const m = 30;
    // columna izquierda: estado y estabilidad
    const cw = Math.round(w * 0.3);
    const alto = ui.cabecera(g, m, 24, cw, `${e.enParada ? '' : 'NÚCLEO · '}${NOMBRES.niveles[e.nivel].toUpperCase()}`, modoTexto(), cn) || 74;
    const r = 82, ax = m + r + 14, ay = Math.round((24 + alto + h) / 2) + 4;
    const est = e.enParada ? 1 - e.scram * 0.98 : e.estabilidad;
    ui.anillo(g, ax, ay, r, clamp01(est), { color: cn, grosor: 13 });
    ui.texto(g, e.enParada ? '—' : pct(est), ax, ay - 2, { tam: 38, peso: 700, fuente: 'display', alinear: 'center', base: 'middle', color: PALETA.texto });
    ui.texto(g, 'estabilidad', ax, ay + 32, { tam: 18, fuente: 'mono', alinear: 'center', base: 'middle', color: PALETA.tenue });
    const tx = ax + r + 34;
    const filas = [['Núcleo', UNIDADES.temperatura(e.temperatura), colorZona(e.temperatura, zonasT)], ['Potencia', UNIDADES.potencia(e.potencia), PALETA.magenta], ['Caudal', UNIDADES.caudal(e.caudal), PALETA.cian]];
    filas.forEach(([k, v, c], i) => {
      const y = ay - 58 + i * 60;
      ui.texto(g, k, tx, y - 6, { tam: 18, fuente: 'mono', color: PALETA.tenue });
      ui.texto(g, v, tx, y + 24, { tam: 29, peso: 600, fuente: 'mono', color: c });
    });
    // columna central: barras
    const bx = m + cw + 54, bw = Math.round(w * 0.29), paso = (h - 60) / 5;
    const barras = [
      ['Temperatura', e.temperatura, UNIDADES.temperatura(e.temperatura), zonasT, null],
      ['Presión', e.presion, UNIDADES.presion(e.presion), zonasP, null],
      ['Refrigerante', e.refrigerante, pct(e.refrigerante), zonasL, null],
      ['Contención', e.contencion, pct(e.contencion), zonasC, null],
      ['Potencia', e.potencia, `${pct(e.potencia)} de ${pct(e.demanda)}`, null, e.demanda],
    ];
    barras.forEach(([et, v, tv, zonas, objetivo], i) => {
      ui.barra(g, bx, Math.round(30 + paso * i + 36), bw, 16, clamp01(v), { color: zonas ? colorZona(v, zonas) : PALETA.magenta, zonas, etiqueta: et, valorTexto: tv, objetivo });
    });
    // columna derecha: gráfica de un minuto y qué hacer
    const gx = bx + bw + 54, gw = w - gx - m, gh = Math.round(h * 0.34);
    ui.grafica(g, gx, 30, gw, gh, [
      { datos: serie.demanda, color: PALETA.lavanda, discontinua: true },
      { datos: serie.potencia, color: PALETA.magenta },
      { datos: serie.temperatura, color: PALETA.cian, relleno: true },
    ], { rejilla: true, etiquetas: [{ texto: 'temperatura', color: PALETA.cian }, { texto: 'potencia', color: PALETA.magenta }, { texto: 'pedido', color: PALETA.lavanda }] });
    let y = 30 + gh + 18;
    for (const c of ultimosConsejos.slice(0, 3)) {
      if (y > h - 74) break;
      y += (ui.alerta(g, gx, y, gw, c.texto, c.tipo) || 46) + 10;
    }
  }
  const A = C.anclas;
  const pPrincipal = anadir({ ancho: A.principal.ancho, alto: A.principal.alto, color: PALETA.cian, marco: true, emisor: false }, principal, { cada: 0.4, clave: () => [e.nivel, e.historial.indice, modoTexto(), pct(e.enParada ? 1 - e.scram * 0.98 : e.estabilidad), UNIDADES.temperatura(e.temperatura), UNIDADES.potencia(e.potencia), UNIDADES.caudal(e.caudal), UNIDADES.presion(e.presion), pct(e.refrigerante), pct(e.contencion), pct(e.demanda), ...ultimosConsejos.slice(0, 3).map(c => c.texto)].join('|'), pos: A.principal.pos, rotY: A.principal.rotY }); yield;

  /* ---------- banda que gira alrededor del collarín superior ---------- */
  const textoBanda = () => {
    const n = NOMBRES.niveles[e.nivel].toUpperCase();
    if (e.enParada) return [`${n}`, e.arranque > 0 ? `ARRANQUE ${pct(e.arranque)}` : 'NÚCLEO APAGADO'];
    return [`NÚCLEO ${n}`, `${UNIDADES.temperatura(e.temperatura)}  ·  ${UNIDADES.potencia(e.potencia)}`];
  };
  function banda(g, w, h) {
    const c = COLOR_NIVEL[e.nivel], [a, b] = textoBanda();
    g.clearRect(0, 0, w, h);
    const n = 3, paso = w / n;
    for (let i = 0; i < n; i++) {
      const x0 = i * paso;
      ui.icono(g, e.nivel === 'estable' ? 'ok' : e.nivel === 'critico' ? 'critico' : e.nivel === 'atencion' ? 'aviso' : 'plasma', x0 + 60, h / 2, 46, c);
      const an = ui.texto(g, a, x0 + 104, h / 2 + 1, { tam: 44, peso: 700, fuente: 'display', base: 'middle', color: c, max: paso * 0.5 }) || 300;
      ui.texto(g, b, x0 + 104 + an + 36, h / 2 + 1, { tam: 34, peso: 500, fuente: 'mono', base: 'middle', color: PALETA.texto, max: paso - an - 190 });
    }
    g.fillStyle = 'rgba(181,155,255,.75)'; g.fillRect(0, 6, w, 2); g.fillRect(0, h - 8, w, 2);
  }
  const pBanda = anadir({ ancho: A.banda.radio * Math.PI * 2, alto: A.banda.alto, color: PALETA.lavanda, cilindro: { radio: A.banda.radio, arco: Math.PI * 2 }, marco: false, emisor: false }, banda,
    { cada: 1, clave: () => textoBanda().join(), pos: A.banda.pos }); yield;

  /* ---------- estaciones ---------- */
  function refrigerante(g, w, h) {
    ui.fondo(g, w, h, PALETA.cian);
    ui.cabecera(g, 22, 16, w - 44, 'CIRCUITO PRIMARIO', null, PALETA.cian);
    const col = (w - 44) / 3;
    const d = [['Caudal', UNIDADES.caudal(e.caudal), e.caudal < 0.25 ? PALETA.ambar : PALETA.cian], ['Presión', UNIDADES.presion(e.presion), colorZona(e.presion, zonasP)], ['Nivel', pct(e.refrigerante), colorZona(e.refrigerante, zonasL)]];
    d.forEach(([k, v, c], i) => {
      const x = 22 + col * i;
      ui.texto(g, k, x, h * 0.5, { tam: 18, fuente: 'mono', color: PALETA.tenue });
      ui.texto(g, v, x, h * 0.5 + 34, { tam: 30, peso: 600, fuente: 'mono', color: c, max: col - 14 });
    });
    const t = consejoEstacion('refrigerante');
    ui.texto(g, t.texto, 22, h - 20, { tam: 19, peso: 600, fuente: 'cuerpo', color: t.color, max: w - 44 });
  }
  function inyector(g, w, h) {
    ui.fondo(g, w, h, PALETA.magenta);
    ui.cabecera(g, 20, 16, w - 40, 'INYECTOR', null, PALETA.magenta);
    ui.texto(g, UNIDADES.potencia(e.potencia), 20, h * 0.55, { tam: 32, peso: 600, fuente: 'mono', color: PALETA.texto });
    ui.barra(g, 20, Math.round(h * 0.55 + 18), w - 40, 14, clamp01(e.potencia), { color: PALETA.magenta, objetivo: e.demanda });
    const t = consejoEstacion('inyector');
    ui.texto(g, t.texto, 20, h - 18, { tam: 18, peso: 600, fuente: 'cuerpo', color: t.color, max: w - 40 });
  }
  function contencion(g, w, h) {
    const sueltos = e.anillos.filter(a => a.desalineacion > 0).length, c = colorZona(e.contencion, zonasC);
    ui.fondo(g, w, h, c);
    ui.cabecera(g, 20, 16, w - 40, 'CAMPO DE CONTENCIÓN', null, c);
    const r = Math.min(46, (w - 60) / 7), cy = h * 0.56;
    for (let i = 0; i < 3; i++) {
      const a = e.anillos[i], x = w * (0.19 + 0.31 * i), suelto = a.desalineacion > 0;
      ui.dial(g, x, cy, r, a.fase, [-sim.VENTANA_ANILLO / 2, sim.VENTANA_ANILLO / 2], { color: suelto ? PALETA.ambar : PALETA.turquesa, aguja: suelto ? PALETA.ambar : PALETA.turquesa, grosor: 7 });
      ui.texto(g, String(i + 1), x, cy, { tam: 24, peso: 700, fuente: 'display', alinear: 'center', base: 'middle', color: suelto ? PALETA.ambar : PALETA.texto });
    }
    ui.texto(g, e.enParada ? 'Sin plasma que contener' : sueltos ? `Campo al ${pct(e.contencion)}: calibra` : `Campo al ${pct(e.contencion)}: alineado`, w / 2, h - 18, { tam: 19, peso: 600, fuente: 'cuerpo', alinear: 'center', color: sueltos ? PALETA.ambar : PALETA.tenue, max: w - 40 });
  }
  function consejoEstacion(cual) {
    if (cual === 'inyector') {
      if (e.enParada) return { texto: 'Bloqueado durante la parada', color: PALETA.ambar };
      const d = e.demanda - e.potencia;
      if (Math.abs(d) <= 0.06) return { texto: `Entregando lo que pide el puente`, color: PALETA.turquesa };
      return { texto: `El puente pide ${UNIDADES.potencia(e.demanda)}: ${d > 0 ? 'abre' : 'cierra'}`, color: PALETA.ambar };
    }
    const fuga = e.averias.some(a => a.tipo === 'fuga');
    if (e.bomba.atascada) return { texto: 'Sin caudal: la bomba P-1 está atascada', color: PALETA.ambar };
    if (e.refrigerante < 0.55) return e.reserva > 0.05 ? { texto: 'Nivel bajo: abre la reserva', color: PALETA.ambar } : { texto: 'Reserva vacía: espera al reciclado', color: PALETA.critico };
    if (e.presion > 0.8) return { texto: 'Presión alta: abre el alivio', color: PALETA.ambar };
    if (e.temperatura > 0.64 && e.valvulas.refrigerante < 0.98) return { texto: 'Núcleo caliente: abre el refrigerante', color: PALETA.ambar };
    if (e.temperatura < 0.28 && !e.enParada && e.valvulas.refrigerante > 0.25) return { texto: 'Núcleo frío: cierra un poco el refrigerante', color: PALETA.ambar };
    if (e.valvulas.alivio > 0.05) return { texto: 'Alivio abierto: gasta refrigerante', color: PALETA.lavanda };
    if (fuga) return { texto: 'Hay una fuga: el nivel bajará', color: PALETA.ambar };
    return { texto: 'Circuito en equilibrio', color: PALETA.turquesa };
  }
  if (A.refrigerante) yield anadir({ ancho: A.refrigerante.ancho, alto: A.refrigerante.alto, color: PALETA.cian }, refrigerante, { cada: 0.4, clave: () => [UNIDADES.caudal(e.caudal), UNIDADES.presion(e.presion), pct(e.refrigerante), consejoEstacion('refrigerante').texto].join('|'), pos: A.refrigerante.pos, rotY: A.refrigerante.rotY || 0, padre: A.refrigerante.padre || raiz });
  if (A.inyector) yield anadir({ ancho: A.inyector.ancho, alto: A.inyector.alto, color: PALETA.magenta }, inyector, { cada: 0.4, clave: () => [UNIDADES.potencia(e.potencia), pct(e.potencia), pct(e.demanda), consejoEstacion('inyector').texto].join('|'), pos: A.inyector.pos, rotY: A.inyector.rotY || 0, padre: A.inyector.padre || raiz });
  const pCampo = !A.contencion ? null : anadir({ ancho: A.contencion.ancho, alto: A.contencion.alto, color: PALETA.lavanda }, contencion, { cada: 0.12, clave: () => [pct(e.contencion), !!e.enParada, ...e.anillos.map(a => (a.desalineacion > 0 ? 's' : 'f') + Math.round(a.fase * 300))].join('|'), pos: A.contencion.pos, rotY: A.contencion.rotY || 0, padre: A.contencion.padre || raiz }); yield;

  /* ---------- pantallas embutidas en la consola ---------- */
  const ranura = {
    sistemas(g, w, h) {
      ui.fondo(g, w, h, PALETA.lavanda);
      const f = [
        ['Bomba P-1', e.bomba.atascada ? 'critico' : 'ok', pct(e.bomba.rpm)],
        ['Circuito primario', e.averias.some(a => a.tipo === 'fuga') ? 'aviso' : 'ok', pct(e.refrigerante)],
        ['Campo magnético', e.anillos.some(a => a.desalineacion > 0) ? 'aviso' : 'ok', pct(e.contencion)],
        ['Inyector', e.enParada ? 'aviso' : 'ok', pct(e.valvulas.inyector)],
      ];
      const p = (h - 20) / f.length;
      f.forEach(([n, s, v], i) => {
        const y = 10 + p * (i + 0.5), c = s === 'ok' ? PALETA.turquesa : s === 'aviso' ? PALETA.ambar : PALETA.critico;
        ui.icono(g, s, 26, y, 20, c);
        ui.texto(g, n, 46, y, { tam: Math.min(20, p * 0.55), fuente: 'cuerpo', peso: 600, base: 'middle', color: PALETA.texto, max: w - 130 });
        ui.texto(g, v, w - 14, y, { tam: Math.min(20, p * 0.55), fuente: 'mono', alinear: 'right', base: 'middle', color: c });
      });
    },
    grafica(g, w, h) {
      ordenar(); ui.fondo(g, w, h, PALETA.cian);
      ui.grafica(g, 12, 12, w - 24, h - 24, [{ datos: serie.presion, color: PALETA.lavanda }, { datos: serie.contencion, color: PALETA.turquesa }], { rejilla: true, etiquetas: [{ texto: 'presión', color: PALETA.lavanda }, { texto: 'contención', color: PALETA.turquesa }] });
    },
    turno(g, w, h) {
      ui.fondo(g, w, h, PALETA.turquesa);
      const a = e.turno?.activo;
      ui.texto(g, a ? 'TURNO EN MARCHA' : 'TURNO DE GUARDIA', w / 2, h * 0.24, { tam: Math.min(22, h * 0.16), peso: 700, fuente: 'display', alinear: 'center', base: 'middle', color: PALETA.turquesa, max: w - 24 });
      ui.texto(g, a ? mmss(e.turno.duracion - e.turno.tiempo) : e.mejorTurno ? `${e.mejorTurno} pts` : 'sin marca', w / 2, h * 0.54, { tam: Math.min(40, h * 0.3), peso: 600, fuente: 'mono', alinear: 'center', base: 'middle', color: PALETA.texto, max: w - 24 });
      ui.texto(g, a ? `${Math.round(e.turno.puntos)} puntos` : e.mejorTurno ? 'mejor turno a bordo' : 'tres minutos sin regulador', w / 2, h * 0.82, { tam: Math.min(18, h * 0.14), fuente: 'cuerpo', alinear: 'center', base: 'middle', color: PALETA.tenue, max: w - 24 });
    },
    mensajes(g, w, h) {
      ui.fondo(g, w, h, PALETA.lavanda);
      const n = Math.max(1, Math.floor((h - 16) / 30));
      if (!e.mensajes.length) ui.texto(g, 'Sin novedades a bordo', w / 2, h / 2, { tam: 18, fuente: 'cuerpo', alinear: 'center', base: 'middle', color: PALETA.tenue });
      e.mensajes.slice(0, n).forEach((mm, i) => {
        const c = mm.tipo === 'ok' ? PALETA.turquesa : mm.tipo === 'critico' ? PALETA.critico : mm.tipo === 'aviso' ? PALETA.ambar : PALETA.lavanda;
        ui.texto(g, mm.texto, 14, 26 + i * 30, { tam: 17, fuente: 'cuerpo', peso: i ? 400 : 600, base: 'middle', color: i ? PALETA.tenue : c, max: w - 28 });
      });
    },
  };
  const orden = [ranura.sistemas, ranura.turno, ranura.grafica, ranura.mensajes];
  const claves = [
    () => [e.bomba.atascada, pct(e.bomba.rpm), e.averias.some(a => a.tipo === 'fuga'), pct(e.refrigerante), e.anillos.some(a => a.desalineacion > 0), pct(e.contencion), !!e.enParada, pct(e.valvulas.inyector)].join('|'),
    () => (e.turno?.activo ? mmss(e.turno.duracion - e.turno.tiempo) + Math.round(e.turno.puntos) : 'm' + e.mejorTurno),
    () => String(e.historial.indice),
    () => e.mensajes.map(m => m.tipo + m.texto).join('|'),
  ];
  for (const [i, r] of (C.consola?.ranuras || []).slice(0, 4).entries()) {
    yield anadir({ ancho: r.ancho, alto: r.alto, pxPorMetro: 620, color: PALETA.lavanda, marco: false, emisor: false }, orden[i], { cada: 0.5, clave: claves[i], pos: r.pos, quat: r.quat, padre: C.consola.group });
  }

  /* ---------- balizas: señalan dónde está cada avería ---------- */
  const balizas = {};
  const matBaliza = [];
  function crearBaliza(id, icono, texto, color, pos) {
    const tex = texturaCanvas(512, 176, (g, w, h) => {
      ui.icono(g, icono, w / 2, 48, 64, color);
      ui.texto(g, texto, w / 2, 122, { tam: 34, peso: 700, fuente: 'display', alinear: 'center', base: 'middle', color, max: w - 24 });
      g.fillStyle = '#' + new THREE.Color(color).getHexString();
      g.beginPath(); g.moveTo(w / 2 - 12, 150); g.lineTo(w / 2 + 12, 150); g.lineTo(w / 2, 168); g.closePath(); g.fill();
    }, { letras: true });
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.93, 0.32), mat);
    m.position.copy(pos); m.renderOrder = 7; m.visible = false; m.userData.y = pos.y; m.userData.ilumIgnorar = true; raiz.add(m); matBaliza.push(mat);      // la luz de la nave no la tiene en cuenta
    balizas[id] = m;
  }
  crearBaliza('sobrecalentamiento', 'llave', 'BOMBA P-1', PALETA.ambar, C.bombaPos.clone().setY(1.95));
  crearBaliza('contencion', 'plasma', 'CALIBRAR CAMPO', PALETA.ambar, C.consolaContencionPos.clone().setY(2.25));
  yield;
  for (const k in C.juntas) crearBaliza(k, 'gota', 'FUGA ' + NOMBRES.juntas[k].match(/R-\d/)[0], PALETA.cian, C.juntas[k].pos.clone().setY(Math.min(2.45, C.juntas[k].pos.y + 0.55)));

  /* ---------- API ---------- */
  let cursor = 0;
  const v3 = new THREE.Vector3(), op = { alerta: 0, encendido: 1, desplazamiento: 0 };
  return {
    consejos: () => ultimosConsejos,
    // Se llama a ~8 Hz. Dibujar un lienzo y subirlo a la gráfica es caro: como mucho uno por llamada, y solo si ha cambiado algo de lo
    // que enseña. Las pantallas que no se están viendo van más despacio; al volver a mirarlas se ponen al día enseguida.
    redibujar(dt) {
      ultimosConsejos = consejos(e, sim, NOMBRES);
      for (const it of lista) it.t += dt;
      for (let k = 0; k < lista.length; k++) {
        const it = lista[(cursor + k) % lista.length];
        if (it.t < (ahora - it.vista > 0.4 ? 2.5 : it.cada)) continue;
        it.t = 0; const c = it.clave(); if (c === it.valorClave) continue; it.valorClave = c;
        it.holo.redibujar(it.dibujar); cursor = (cursor + k + 1) % lista.length; return;
      }
    },
    update(dt, t, vis, { presente = false, camera = null, modo = null } = {}) {
      ahora = t;
      const enc = e.enParada ? 0.75 : 1;
      for (const it of lista) {
        op.alerta = it === pPrincipal || it === pBanda ? vis.alerta : vis.alerta * 0.35;
        op.encendido = it === pCampo && modo === 'calibracion' ? 0 : enc;      // se aparta para ver los anillos mientras se calibran
        op.desplazamiento = it === pBanda ? t * 0.012 : 0;
        it.holo.update(dt, t, op);
      }
      const av = e.averias;
      for (const id in balizas) {
        const m = balizas[id];
        const on = presente && !modo && av.some(a => (a.tipo === 'fuga' ? a.lugar : a.tipo) === id);
        if (m.visible !== on) m.visible = on;
        if (!on) continue;
        m.position.y = m.userData.y + Math.sin(t * 2) * 0.03;
        m.material.opacity = 0.72 + 0.28 * Math.sin(t * 3.2);
        if (camera) {
          camera.getWorldPosition(v3); raiz.worldToLocal(v3);
          m.rotation.y = Math.atan2(v3.x - m.position.x, v3.z - m.position.z);
          m.scale.setScalar(Math.min(1.35, Math.max(0.42, v3.distanceTo(m.position) * 0.2)));      // casi el mismo tamaño en pantalla
        }
      }
    },
    dispose() { for (const p of piezas) p.dispose(); for (const m of matBaliza) { m.map.dispose(); m.dispose(); } for (const id in balizas) { balizas[id].geometry.dispose(); balizas[id].removeFromParent(); } },
  };
}
