// distribucion.js · coloca las piezas de la sala de máquinas, traza las tuberías y define los controles.
// Coordenadas de sala: origen en el centro del suelo, +X hacia la puerta (proa), popa en −X, babor en −Z, estribor en +Z.
// La sala mide 9 × 21 × 3 m. El reactor está en el centro; cada estación se apoya en su barandilla y el operador se pone
// detrás, mirando al núcleo. A babor queda el circuito de refrigerante; a estribor, el combustible y los generadores de campo.
import * as THREE from 'three';
import { PALETA, clamp01, css, esperaLetras } from './comun.js';
import { NOMBRES, UNIDADES } from './simulacion.js';
import * as F from './fluidos.js';
import * as P from './paneles.js';
import * as Q from './maquinaria.js';
import { crearLuminarias } from './luces.js';
import { encargarNiveles } from './detalle.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TECHO = 2.6;                      // altura de las tuberías de techo
const enCirculo = (grados, r) => { const a = grados * Math.PI / 180; return [Math.cos(a) * r, Math.sin(a) * r]; };   // 0° = proa (+X), 90° = estribor (+Z)

export const SITIOS = {
  estRefrigerante: enCirculo(-51, 2.32),   // babor-proa
  estContencion: enCirculo(51, 2.4),       // estribor-proa
  estInyector: enCirculo(129, 2.3),        // estribor-popa
  consola: [-4.0, 0],
  toberas: [[-4.5, -7], [-4.5, 7]],
  bomba: [-3.55, -4.1],
  depPrimario: [-3.35, -9.65],
  depReserva: [-1.95, -9.75],
  intercambiador: [3.92, -7.5],
  esferas: [[-3.3, 9.55], [-1.85, 9.65]],
  condensadores: [[4.2, 4.75], [4.2, 6.55], [4.2, 8.35]],
};

// Generador: entre pieza y pieza suelta la mano, para que quien construye pueda repartir el trabajo (ver porPartes, en comun.js)
export function* construir({ raiz, reactor, e, sim, vis, entorno, calidad, registrar, actualizar, colision, colisionCirculo }) {
  const controles = [], juntas = {};
  const C = { controles, juntas, raiz, reactorPos: V(0, 1.2, 0), anclas: { nucleo: V(0, 1.5, 0), anillos: [0.95, 1.5, 2.05].map(y => V(0.92, y, 0)) } };
  const comun = { entorno, calidad };
  // punto o dirección local de una pieza ya colocada → coordenadas de sala
  const aSala = (obj, v) => raiz.worldToLocal(obj.localToWorld(v.clone()));
  const poner = (obj, x, y, z, rotY = 0, huella = null) => {
    obj.position.set(x, y, z); obj.rotation.y = rotY; raiz.add(obj);
    if (huella) colision(huella, x, z, rotY);
    return obj;
  };
  const hacer = (pieza, fn, padre = null) => { registrar(pieza, fn); if (padre) padre.add(pieza.group); encargarNiveles(pieza.group); return pieza; };
  const control = c => { controles.push(c); return c; };
  const hacia = ([x, z]) => Math.atan2(x, z);         // rotY con +Z local apuntando desde el reactor hacia fuera (hacia el operador)
  const averia = tipo => e.averias.find(a => a.tipo === tipo);
  const rotulo = (texto, op, padre, x, y, z, rotY = 0) => { const m = P.crearRotulo(texto, { entorno, ...op }); m.position.set(x, y, z); m.rotation.y = rotY; padre.add(m); return m; };

  colisionCirculo(0, 0, 1.93);
  yield esperaLetras(); yield* Q.prepararRotulos(calidad); yield* P.prepararPiezas();

  /* ---------- consola principal, contra el mamparo de popa ---------- */
  {
    const [x, z] = SITIOS.consola;
    const consola = hacer(yield* Q.consolaPorPartes({ ancho: 4.4, fondo: 1.0, ...comun }), (dt, t) => consola.update(dt, t, { alerta: vis.alerta, actividad: e.enParada ? 0.25 : 0.5 + 0.5 * e.densidad }));
    poner(consola.group, x, 0, z, Math.PI / 2, consola.colision);
    C.consola = consola;
    C.camaGato = aSala(consola.group, consola.camaGato);
    C.anclas.consola = V(x + 1.2, 0, z);
    C.accesoGato = V(x + 1.2, 0, C.camaGato.z);
    const boton = consola.puntoTurno || V(-1.25, 0.95, 0.3), palanca = consola.puntoRegulador || V(1.75, 0.95, 0.28);
    control({
      id: 'consola', tipo: 'consola', pos: aSala(consola.group, boton), r: 1.15, radioGolpe: 0.5, activo: () => true,
      etiqueta: () => {
        if (e.arranque > 0) return `Arrancando el reactor · ${Math.round(e.arranque * 100)} %`;
        if (e.enParada) { const p = sim.puedeArrancar(); return p.ok ? 'Arrancar el reactor' : `Reactor en parada · ${p.motivo.charAt(0).toLowerCase()}${p.motivo.slice(1)}`; }
        return e.turno?.activo ? 'Terminar el turno de guardia' : `Empezar un turno de guardia (${sim.minutosTurno} min)`;
      },
    });
    const pal = hacer(P.crearPalanca({ largo: 0.26, color: PALETA.turquesa, entorno }), () => pal.set(e.modo === 'auto' && !e.enParada ? 0 : 1), consola.group);
    pal.group.position.copy(palanca);
    control({
      id: 'regulador', tipo: 'regulador', pos: aSala(consola.group, palanca), palanca: pal, r: 0.95, radioGolpe: 0.28, activo: () => true,
      etiqueta: () => e.turno?.activo ? 'Regulador automático · desconectado durante el turno' : e.modo === 'auto' ? 'Desconectar el regulador automático' : 'Conectar el regulador automático',
    });
    C.anclas.principal = { pos: V(-4.2, 1.84, 0), rotY: Math.PI / 2, ancho: 3.4, alto: 1.0 };
    C.anclas.banda = { pos: V(0, 2.75, 0), radio: 1.18, alto: 0.3 };
  }
  yield;

  /* ---------- toberas de popa ---------- */
  const toberas = [];
  for (const [x, z] of SITIOS.toberas) {
    const t = hacer(yield* Q.toberaPorPartes({ radio: 1.0, ...comun }), (dt, tt) => t.update(dt, tt, { potencia: e.potencia, scram: e.scram }));
    poner(t.group, x, 0, z, Math.PI / 2, t.colision);
    toberas.push(t); yield;
  }

  /* ---------- partículas compartidas ---------- */
  C.chispas = hacer(F.crearChispas({ calidad }), (dt, t) => C.chispas.update(dt, t), raiz); yield;

  /* ---------- estación de refrigerante: reserva, refrigerante y alivio ---------- */
  const Y = 1.0;                       // altura del colector
  {
    const [x, z] = SITIOS.estRefrigerante, rot = hacia(SITIOS.estRefrigerante);
    const est = new THREE.Group(); poner(est, x, 0, z, rot, [-1.08, -0.24, 1.08, 0.2]);
    C.estRefrigerante = est;
    hacer(F.crearTuberia([V(-1.0, Y, 0), V(1.0, Y, 0)], { radio: 0.075, bridas: true, ...comun }), null, est); yield;
    // peanas que sostienen el colector
    for (const dx of [-0.31, 0.31]) { hacer(F.crearTuberia([V(dx, 0, 0), V(dx, Y - 0.05, 0)], { radio: 0.035, material: 'oscuro', bridas: false, ...comun }), null, est); }
    const defs = [
      { id: 'v-reserva', valvula: 'reserva', dx: -0.62, radio: 0.15, color: PALETA.ambar, nombre: NOMBRES.valvulas.reserva, sub: 'Del depósito de reserva al circuito primario',
        efecto: () => `Rellena el circuito · nivel ${UNIDADES.porcentaje(e.refrigerante)} · reserva ${UNIDADES.porcentaje(e.reserva)}`,
        recomendado: () => (e.refrigerante < 0.82 && e.reserva > 0.05 ? 1 : 0),
        man: { titulo: 'Reserva', unidad: '%', min: 0, max: 100, zonas: [{ desde: 0, hasta: 15, color: PALETA.critico }, { desde: 15, hasta: 35, color: PALETA.ambar }, { desde: 35, hasta: 100, color: PALETA.turquesa }] },
        lee: m => m.set(e.reserva * 100, 0), piloto: () => (e.valvulas.reserva > 0.05 ? 'ok' : 'apagado') },
      { id: 'v-refrigerante', valvula: 'refrigerante', dx: 0, radio: 0.21, color: PALETA.cian, nombre: NOMBRES.valvulas.refrigerante, sub: 'Circuito primario · caudal hacia el núcleo',
        efecto: () => `Enfría el núcleo y sube la presión · ${UNIDADES.temperatura(e.temperatura)} · ${UNIDADES.presion(e.presion)}`,
        recomendado: () => clamp01(0.5 + (e.temperatura - 0.48) * 2.2),
        man: { titulo: 'Presión', unidad: 'MPa', min: 0, max: 18, zonas: [{ desde: 3.6, hasta: 14, color: PALETA.cian }, { desde: 14, hasta: 16.5, color: PALETA.ambar }, { desde: 16.5, hasta: 18, color: PALETA.critico }] },
        lee: m => m.set(UNIDADES.mpa(e.presion), Math.max(0, e.presion - 0.78) * 4 + vis.inestabilidad * 0.25), piloto: () => (e.enParada ? 'apagado' : e.caudal < 0.25 ? 'critico' : 'ok') },
      { id: 'v-alivio', valvula: 'alivio', dx: 0.62, radio: 0.15, color: PALETA.lavanda, nombre: NOMBRES.valvulas.alivio, sub: 'Purga de vapor del circuito primario',
        efecto: () => `Baja la presión, pero gasta refrigerante · ${UNIDADES.presion(e.presion)} · nivel ${UNIDADES.porcentaje(e.refrigerante)}`,
        recomendado: () => (e.presion > 0.78 ? 1 : 0),
        man: { titulo: 'Nivel', unidad: '%', min: 0, max: 100, zonas: [{ desde: 0, hasta: 35, color: PALETA.critico }, { desde: 35, hasta: 55, color: PALETA.ambar }, { desde: 55, hasta: 100, color: PALETA.cian }] },
        lee: m => m.set(e.refrigerante * 100, averia('fuga') ? 0.25 : 0), piloto: () => (e.valvulas.alivio > 0.05 || e.alivioAuto > 0 ? 'aviso' : 'apagado'), parpadeo: () => (e.alivioAuto > 0 ? 1 : 0) },
    ];
    for (const d of defs) {
      const cuerpo = hacer(Q.crearSoporteValvula({ radio: 0.085, ...comun }), null, est); cuerpo.group.position.set(d.dx, Y, 0); yield;
      const vol = hacer(P.crearVolante({ radio: d.radio, color: d.color, entorno }), null, cuerpo.ejeVolante); yield;
      const man = hacer(P.crearManometro({ radio: d.dx ? 0.085 : 0.105, decimales: 0, entorno, ...d.man }), (dt, t) => { d.lee(man); man.update(dt, t); }, est);
      man.group.position.set(d.dx, Y + 0.44, 0.06); yield;
      hacer(F.crearTuberia([V(d.dx, Y, 0), V(d.dx, Y + 0.44, 0)], { radio: 0.02, bridas: false, ...comun }), null, est);
      const ind = hacer(P.crearIndicador({ radio: 0.02 }), (dt, t) => { ind.set(d.piloto(), d.parpadeo?.() || 0); ind.update(dt, t); }, est);
      ind.group.position.set(d.dx + 0.17, Y + 0.2, 0.05);
      control({
        id: d.id, tipo: 'valvula', valvula: d.valvula, nombre: d.nombre, sub: d.sub, efecto: d.efecto, recomendado: d.recomendado, colorCss: css(d.color),
        volante: vol, pos: aSala(vol.group, V(0, 0, 0)), r: 1.05, radioGolpe: d.radio + 0.1, activo: () => true,
        etiqueta: () => `${d.nombre} · ${Math.round(e.valvulas[d.valvula] * 100)} % · girar`,
      });
      yield;
    }
    // chimenea de alivio
    hacer(F.crearTuberia([V(0.62, Y, -0.02), V(0.62, Y, -0.2), V(0.62, 2.5, -0.2)], { radio: 0.055, radioCurva: 0.12, bridas: true, ...comun }), null, est);
    C.ventPos = aSala(est, V(0.62, 2.52, -0.2));
    const vapor = hacer(F.crearChorroVapor({ calidad }), (dt, t) => vapor.update(dt, t, { intensidad: Math.max(e.valvulas.alivio, e.alivioAuto > 0 ? 1 : 0) }), raiz);
    vapor.setOrigen(C.ventPos.clone(), V(0, 1, 0)); yield;
    rotulo('Circuito primario', { ancho: 0.62, alto: 0.11, tipo: 'placa', color: PALETA.cian, icono: 'gota' }, est, 0, 0.66, 0.085);
    // el proyector del holograma va en un travesaño entre la bajante de reserva y la chimenea
    hacer(F.crearTuberia([V(-0.62, 1.612, -0.2), V(0.62, 1.612, -0.2)], { radio: 0.014, bridas: false, ...comun }), null, est);
    C.anclas.refrigerante = { padre: est, pos: V(0, 1.94, -0.2), ancho: 1.0, alto: 0.42 };
  }
  yield;

  /* ---------- estación del inyector: la línea de deuterio baja del techo y entra en el reactor ---------- */
  {
    const [x, z] = SITIOS.estInyector, rot = hacia(SITIOS.estInyector);
    const est = new THREE.Group(); poner(est, x, 0, z, rot, [-0.46, -0.2, 0.46, 0.2]);
    C.estInyector = est;
    const cuerpo = hacer(Q.crearSoporteValvula({ radio: 0.08, ...comun }), null, est); cuerpo.group.position.set(0, 1.02, 0); cuerpo.group.rotation.z = Math.PI / 2; yield;
    const vol = hacer(P.crearVolante({ radio: 0.21, color: PALETA.magenta, entorno }), null, cuerpo.ejeVolante); yield;
    // travesaño con los dos manómetros
    hacer(F.crearTuberia([V(-0.3, 1.46, 0), V(0.3, 1.46, 0)], { radio: 0.022, bridas: false, ...comun }), null, est);
    const m1 = hacer(P.crearManometro({ radio: 0.1, titulo: 'Potencia', unidad: 'GW', min: 0, max: 2.4, decimales: 1, zonas: [{ desde: 0.7, hasta: 2.05, color: PALETA.magenta }], entorno }), (dt, t) => { m1.set(UNIDADES.gw(e.potencia), vis.inestabilidad * 0.4); m1.update(dt, t); }, est);
    m1.group.position.set(-0.3, 1.46, 0.06); yield;
    const m2 = hacer(P.crearManometro({ radio: 0.1, titulo: 'Núcleo', unidad: 'MK', min: 0, max: 13, decimales: 0, zonas: [{ desde: 4.8, hasta: 8.3, color: PALETA.lavanda }, { desde: 8.3, hasta: 10.5, color: PALETA.ambar }, { desde: 10.5, hasta: 13, color: PALETA.critico }], entorno }), (dt, t) => { m2.set(UNIDADES.mk(e.temperatura), Math.max(0, e.temperatura - 0.75) * 3); m2.update(dt, t); }, est);
    m2.group.position.set(0.3, 1.46, 0.06); yield;
    control({
      id: 'v-inyector', tipo: 'valvula', valvula: 'inyector', nombre: NOMBRES.valvulas.inyector, sub: 'Combustible del núcleo · densidad del plasma', colorCss: css(PALETA.magenta),
      efecto: () => `Más combustible, más potencia y más calor · ${UNIDADES.potencia(e.potencia)} de ${UNIDADES.potencia(e.demanda)} pedidos`,
      recomendado: () => clamp01(e.demanda / (0.55 + 0.45 * Math.max(0.3, e.contencion))),
      volante: vol, pos: aSala(vol.group, V(0, 0, 0)), r: 1.15, radioGolpe: 0.32, activo: () => true,
      etiqueta: () => `${NOMBRES.valvulas.inyector} · ${Math.round(e.valvulas.inyector * 100)} % · girar`,
    });
    rotulo('Deuterio · ²H', { ancho: 0.44, alto: 0.1, tipo: 'placa', color: PALETA.magenta, icono: 'plasma' }, est, 0, 0.62, 0.085);
    hacer(F.crearTuberia([V(0, 1.6, 0), V(0.62, 1.6, 0)], { radio: 0.014, bridas: false, ...comun }), null, est);
    C.anclas.inyector = { padre: est, pos: V(0.5, 1.91, 0), rotY: -0.3, ancho: 0.76, alto: 0.38 };
  }
  yield;

  /* ---------- consola de calibración del campo ---------- */
  {
    const [x, z] = SITIOS.estContencion, rot = hacia(SITIOS.estContencion);
    const cc = hacer(yield* Q.consolaPorPartes({ ancho: 1.2, fondo: 0.7, plana: false, ...comun }), (dt, t) => cc.update(dt, t, { alerta: averia('contencion') ? 0.8 : 0, actividad: 0.6 }));
    poner(cc.group, x, 0, z, rot, cc.colision);
    C.consolaContencionPos = V(x, 0, z);
    control({
      id: 'contencion', tipo: 'calibracion', pos: aSala(cc.group, V(0, 1.0, 0.1)), r: 1.25, radioGolpe: 0.5, activo: () => true,
      etiqueta: () => {
        const n = e.anillos.filter(a => a.desalineacion > 0).length;
        return n ? `Calibrar el campo de contención · ${n} ${n === 1 ? 'anillo suelto' : 'anillos sueltos'}` : 'Campo de contención alineado';
      },
    });
    C.anclas.contencion = { padre: cc.group, pos: V(0, 1.56, -0.12), ancho: 1.05, alto: 0.62 };
  }
  yield;

  /* ---------- ala de babor: bomba, depósitos e intercambiador ---------- */
  {
    const [x, z] = SITIOS.bomba;
    const b = hacer(Q.crearBomba(comun), (dt, t) => b.update(dt, t, { rpm: e.bomba.rpm, atascada: e.bomba.atascada, alerta: e.bomba.atascada ? 1 : 0 }));
    poner(b.group, x, 0, z, Math.PI / 2, b.colision);
    C.bomba = b; C.bombaPos = V(x, 0.6, z); yield;
    const pal = P.crearPalanca({ largo: 0.28, color: PALETA.ambar, entorno });
    let tiron = 0;
    pal.tirar = () => { tiron = 1; };
    hacer(pal, dt => { tiron = Math.max(0, tiron - dt * 2.4); pal.set(Math.sin(tiron * Math.PI)); }, b.group);
    pal.group.position.copy(b.puntoRearme);
    C.palancaBomba = pal;
    control({
      id: 'bomba', tipo: 'bomba', pos: aSala(b.group, b.puntoRearme), palanca: pal, r: 1.2, radioGolpe: 0.34, activo: () => true,
      etiqueta: () => (e.bomba.atascada ? `Rearmar la bomba de refrigerante (${Math.round(e.bomba.rearme * 3)}/3)` : 'Bomba de refrigerante P-1 · en marcha'),
    });
    const dp = hacer(F.crearDeposito({ radio: 0.5, altura: 2.3, ...comun }), (dt, t) => dp.update(dt, t, { nivel: e.refrigerante, caudal: e.caudal, temperatura: e.temperaturaRefrigerante, agitacion: averia('fuga') ? 0.6 : 0.15 }));
    poner(dp.group, SITIOS.depPrimario[0], 0, SITIOS.depPrimario[1]); colisionCirculo(...SITIOS.depPrimario, 0.6, 3); yield;
    const dr = hacer(F.crearDeposito({ radio: 0.45, altura: 2.1, ...comun }), (dt, t) => dr.update(dt, t, { nivel: e.reserva, caudal: e.valvulas.reserva * 0.6, temperatura: 0.1, agitacion: e.valvulas.reserva > 0.05 ? 0.4 : 0.05 }));
    poner(dr.group, SITIOS.depReserva[0], 0, SITIOS.depReserva[1]); colisionCirculo(...SITIOS.depReserva, 0.55, 3); yield;
    rotulo('Primario', { ancho: 0.44, alto: 0.1, tipo: 'placa', color: PALETA.cian, icono: 'gota' }, raiz, SITIOS.depPrimario[0], 0.16, SITIOS.depPrimario[1] + 0.62);
    rotulo('Reserva', { ancho: 0.42, alto: 0.1, tipo: 'placa', color: PALETA.ambar, icono: 'gota' }, raiz, SITIOS.depReserva[0], 0.16, SITIOS.depReserva[1] + 0.57); yield;
    const ic = hacer(Q.crearIntercambiador({ largo: 3.2, radio: 0.42, ...comun }), (dt, t) => ic.update(dt, t, { temperatura: clamp01(e.temperaturaRefrigerante * 1.4), caudal: e.caudal }));
    poner(ic.group, SITIOS.intercambiador[0], 0, SITIOS.intercambiador[1], -Math.PI / 2, ic.colision);
    Object.assign(C, { depPrimario: dp, depReserva: dr, intercambiador: ic });
  }
  yield;

  /* ---------- ala de estribor: deuterio y generadores de campo ---------- */
  const esferas = [];
  for (const [x, z] of SITIOS.esferas) {
    const s = hacer(Q.crearEsferaCombustible({ radio: 0.55, ...comun }), (dt, t) => s.update(dt, t, { nivel: 0.72, presion: 0.3 + 0.7 * e.valvulas.inyector }));
    poner(s.group, x, 0, z, Math.PI, s.colision);
    esferas.push(s); yield;
  }
  for (const [x, z] of SITIOS.condensadores) {
    const c = hacer(yield* Q.condensadoresPorPartes({ ancho: 1.6, alto: 2.2, fondo: 0.6, ...comun }), (dt, t) => c.update(dt, t, { carga: e.contencion * (1 - e.scram), inestabilidad: vis.inestabilidad }));
    poner(c.group, x, 0, z, -Math.PI / 2, c.colision); yield;
  }

  /* ---------- tuberías ---------- */
  const flujo = (puntos, datos, op = {}) => { const t = hacer(F.crearTuberiaFlujo(puntos, { radio: 0.065, radioCurva: 0.2, ...comun, ...op }), (dt, tt) => t.update(dt, tt, datos()), raiz); return t; };
  const opaca = (puntos, op = {}) => hacer(F.crearTuberia(puntos, { radio: 0.07, radioCurva: 0.2, ...comun, ...op }), null, raiz);
  const dFrio = { caudal: 0, nivel: 1, temperatura: 0, turbulencia: 0 }, dCal = { ...dFrio };
  const frio = () => { dFrio.caudal = e.caudal; dFrio.nivel = e.refrigerante; dFrio.temperatura = e.temperaturaRefrigerante * 0.6; dFrio.turbulencia = 1 - e.bomba.eficiencia; return dFrio; };
  const caliente = () => { dCal.caudal = e.caudal; dCal.nivel = e.refrigerante; dCal.temperatura = clamp01(e.temperaturaRefrigerante * 1.5); dCal.turbulencia = (1 - e.bomba.eficiencia) * 0.6; return dCal; };
  const k = reactor.conexiones;
  const con = (obj, c) => ({ p: aSala(obj, c.pos), d: aSala(obj, c.pos.clone().add(c.dir)).sub(aSala(obj, c.pos)).normalize() });
  const fuera = ({ p, d }, l) => p.clone().addScaledVector(d, l);
  const { bomba, depPrimario: dp, depReserva: dr, intercambiador: ic, estRefrigerante: eR, estInyector: eI } = C;
  {
    const salBomba = con(bomba.group, bomba.conexiones.salida), entBomba = con(bomba.group, bomba.conexiones.entrada);
    const [n1, n2] = k.refrigerante.map(c => ({ p: c.pos.clone(), d: c.dir.clone() })).sort((a, b) => b.p.x - a.p.x);   // n1 hacia proa (entrada), n2 hacia popa (salida)
    const finA = aSala(eR, V(1.0, Y, 0)), finB = aSala(eR, V(-1.0, Y, 0));       // extremos del colector: por el techo entra, por el otro baja al núcleo
    // bomba → techo → colector
    flujo([salBomba.p, V(salBomba.p.x, TECHO, salBomba.p.z), V(finA.x, TECHO, salBomba.p.z), V(finA.x, TECHO, finA.z), finA], frio); yield;
    // colector → núcleo, a ras del brocal
    const y0 = n1.p.y;
    flujo([finB, V(finB.x, y0, finB.z), fuera(n1, 0.55), n1.p], frio); yield;
    // núcleo → montante de vidrio → techo → intercambiador
    const ent = con(ic.group, ic.conexiones.entrada), sal = con(ic.group, ic.conexiones.salida);
    const [cerca, lejos] = ent.p.z > sal.p.z ? [ent, sal] : [sal, ent];
    const m = fuera(n2, 1.28), yh = TECHO - 0.2;
    flujo([n2.p, m, V(m.x, yh, m.z), V(m.x, yh, -5.0), V(cerca.p.x, yh, -5.0), V(cerca.p.x, yh, cerca.p.z), cerca.p], caliente);
    colision([m.x - 0.1, m.z - 0.1, m.x + 0.1, m.z + 0.1]); yield;
    // intercambiador → depósito primario, por el mamparo de babor
    const sup = con(dp.group, dp.conexiones.superior), inf = con(dp.group, dp.conexiones.inferior);
    opaca([lejos.p, V(lejos.p.x, TECHO + 0.05, lejos.p.z), V(sup.p.x, TECHO + 0.05, lejos.p.z), V(sup.p.x, TECHO + 0.05, sup.p.z), sup.p]); yield;
    // depósito primario → bomba, bajo la tobera
    const xp = -4.2, yb = 0.24;
    flujo([inf.p, fuera(inf, 0.25), V(fuera(inf, 0.25).x, yb, fuera(inf, 0.25).z), V(xp, yb, fuera(inf, 0.25).z), V(xp, yb, fuera(entBomba, 0.3).z), V(fuera(entBomba, 0.3).x, yb, fuera(entBomba, 0.3).z), fuera(entBomba, 0.3), entBomba.p], frio); yield;
    // reserva → válvula de reserva, por el techo
    const supR = con(dr.group, dr.conexiones.superior), pR = aSala(eR, V(-0.62, Y, -0.2)), pR0 = aSala(eR, V(-0.62, Y, -0.02));
    opaca([supR.p, V(supR.p.x, 2.74, supR.p.z), V(supR.p.x, 2.74, -3.1), V(pR.x, 2.74, -3.1), V(pR.x, 2.74, pR.z), pR, pR0], { radio: 0.045, material: 'oscuro', radioCurva: 0.12 }); yield;
    // juntas donde puede aparecer una fuga: posición y dirección del chorro
    const def = {
      'junta-1': [V(salBomba.p.x, 1.62, salBomba.p.z), V(1, -0.25, -0.35)],
      'junta-2': [V(cerca.p.x, (cerca.p.y + yh) / 2, cerca.p.z), V(-1, -0.35, 0.3)],
      'junta-3': [fuera(inf, 0.25).setY(Math.max(yb + 0.05, inf.p.y)), V(0.75, 0.35, 0.6)],
    };
    for (const id in def) {
      const [p, d] = def[id];
      juntas[id] = { pos: p, dir: d.normalize() };
      control({
        id: 'fuga-' + id.slice(-1), tipo: 'fuga', lugar: id, pos: p, r: 1.5, radioGolpe: 0.4,
        activo: () => e.averias.some(a => a.tipo === 'fuga' && a.lugar === id),
        etiqueta: () => `Sellar la fuga · ${NOMBRES.juntas[id].split(' (')[0]} (${Math.round((averia('fuga')?.progreso || 0) * 4)}/4)`,
      });
    }
    let lugar = null;
    C.fuga = hacer(F.crearFuga({ calidad }), (dt, t) => {
      const a = averia('fuga');
      if (a && a.lugar !== lugar) { lugar = a.lugar; C.fuga.setOrigen(juntas[lugar].pos.clone(), juntas[lugar].dir.clone()); }
      C.fuga.update(dt, t, { intensidad: a ? Math.max(0.2, a.gravedad) * (1 - a.progreso * 0.85) : 0 });
    }, raiz);
  }
  yield;
  // conductos de energía: collarín superior → toberas, por el techo
  for (const c of k.conductos) {
    const lado = Math.sign(c.dir.z) || 1, t = toberas[lado < 0 ? 0 : 1], z = t.group.position.z;
    const a = c.pos.clone(), y = 2.8, b = V(a.x + c.dir.x * 0.6, y, a.z + c.dir.z * 0.6), fin = t.conexiones?.entrada ? aSala(t.group, t.conexiones.entrada.pos) : V(-4.25, 2.5, z);
    const ce = hacer(F.crearConductoEnergia([a, b, V(b.x, y, z), V(fin.x, y, z), fin], { radio: 0.09, radioCurva: 0.28, ...comun }), (dt, tt) => ce.update(dt, tt, { potencia: e.potencia, temperatura: e.temperatura, scram: e.scram, inestabilidad: vis.inestabilidad }), raiz);
    yield;
  }
  // deuterio: esferas → techo → estación del inyector → boquilla del reactor
  {
    const s = esferas.map(o => con(o.group, o.conexiones.salida)), top = 2.55;
    const cab = aSala(eI, V(0, 0, 0)), boq = { p: k.combustible.pos.clone(), d: k.combustible.dir.clone() };
    opaca([s[1].p, fuera(s[1], 0.2), V(fuera(s[1], 0.2).x, top, fuera(s[1], 0.2).z), V(-2.35, top, fuera(s[1], 0.2).z), V(-2.35, top, cab.z), V(cab.x, top, cab.z), V(cab.x, boq.p.y, cab.z), fuera(boq, 0.45), boq.p], { radio: 0.055 }); yield;
    opaca([s[0].p, fuera(s[0], 0.2), V(fuera(s[0], 0.2).x, top, fuera(s[0], 0.2).z), V(-2.35, top, fuera(s[0], 0.2).z)], { radio: 0.055 });
  }
  yield;

  /* ---------- vestir la sala ---------- */
  {
    for (const [tipo, x, z, rot] of [['herramientas', 0.35, -10.24, 0], ['repuestos', 1.2, -10.24, 0], ['electrico', 0.2, 10.24, Math.PI], ['electrico', 1.05, 10.24, Math.PI], ['electrico', 1.9, 10.24, Math.PI]]) {
      const a = hacer(Q.crearArmario({ ancho: 0.8, alto: 2.0, fondo: 0.5, tipo, ...comun }));
      if (a.update) actualizar.push((dt, t) => a.update(dt, t, { actividad: 1 - e.scram }));
      poner(a.group, x, 0, z, rot, a.colision); yield;
    }
    for (const z of [-6.6, 6.6]) { const r = hacer(Q.crearRejilla({ ancho: 1.5, largo: 5.4, ...comun }), null); poner(r.group, 0.6, 0, z); yield; }
    // bandejas de cables: de los generadores de campo al collarín superior
    const b = hacer(yield* Q.bandejaPorPartes([V(4.2, 2.72, 9.1), V(4.2, 2.72, 2.6), V(0.95, 2.72, 2.6), V(0.95, 2.72, 1.05)], { ancho: 0.28, ...comun }), null, raiz);
    if (b.update) actualizar.push((dt, t) => b.update(dt, t, { actividad: 1 - e.scram }));
    yield;
    const arriba = V(0, 1, 0), aProa = V(1, 0, 0), aPopa = V(-1, 0, 0), aEstribor = V(0, 0, 1), aBabor = V(0, 0, -1);
    const regletas = [[-2.1, -7.2], [2.3, -7.2], [-2.1, 6.6], [1.9, 6.6]].map(([x, z]) => ({ x, z, largo: 3.0 }));
    const suelo = (x, z, ancho, alto, color, fuerza, grupo) => ({ pos: V(x, 0.006, z), normal: arriba, ancho, alto, color, fuerza, grupo });
    const luminarias = hacer(crearLuminarias({
      regletas,
      charcos: [
        ...regletas.map(r => suelo(r.x, r.z, 4.8, 6.8, PALETA.lavanda, 5)),
        suelo(-2.7, 0, 3.6, 5.8, PALETA.cian, 5, 'pantalla'),
        { pos: V(-4.485, 1.85, 0), normal: aProa, ancho: 6.4, alto: 3.4, color: PALETA.cian, fuerza: 4.2, grupo: 'pantalla' },
        ...SITIOS.toberas.map(([, z]) => ({ pos: V(-4.485, 1.5, z), normal: aProa, ancho: 4.6, alto: 4.2, color: 0x8f86ff, fuerza: 6.5, grupo: 'motor' })),
        ...SITIOS.toberas.map(([, z]) => suelo(-3.3, z, 3.6, 3.8, 0x8f86ff, 6, 'motor')),
        suelo(3.0, 6.6, 2.8, 6.8, PALETA.violeta, 5.5, 'motor'),
        { pos: V(4.485, 1.5, 6.6), normal: aPopa, ancho: 7.4, alto: 4.2, color: PALETA.violeta, fuerza: 4.8, grupo: 'motor' },
        { pos: V(4.485, 1.5, -7.5), normal: aPopa, ancho: 6, alto: 4, color: PALETA.lavanda, fuerza: 4.2 },
        { pos: V(-1.2, 1.6, -10.485), normal: aEstribor, ancho: 8, alto: 4.2, color: PALETA.cian, fuerza: 5.5, grupo: 'fluido' },
        { pos: V(-0.6, 1.6, 10.485), normal: aBabor, ancho: 8.4, alto: 4.2, color: PALETA.lavanda, fuerza: 5 },
      ],
    }), (dt, t) => luminarias.update(dt, t, { nivel: e.nivel, energia: e.potencia * (1 - e.scram), caudal: e.caudal, factor: vis.luzSala }), raiz); yield;
    rotulo('Generadores de campo', { ancho: 1.1, alto: 0.16, tipo: 'plantilla', color: PALETA.lavanda, icono: 'rayo' }, raiz, 4.47, 2.5, 6.55, -Math.PI / 2);
    rotulo('Circuito de refrigerante', { ancho: 1.2, alto: 0.16, tipo: 'plantilla', color: PALETA.cian, icono: 'gota' }, raiz, 4.47, 2.1, -7.5, -Math.PI / 2);
  }
  return C;
}
