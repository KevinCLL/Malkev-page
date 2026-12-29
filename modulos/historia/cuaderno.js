// cuaderno.js · Lo que la historia deja a bordo: una línea en el diario por capítulo, una misión, cuatro logros y un punto más en la mesa del puente.
// Lo pide montaje.js la primera vez que se entra en el cuarto y, después, con la nave ya en marcha: antes de eso el tablero no sabe que existe.
//   const c = await abrirCuaderno(M, { leer, apunta })     `leer()` y `apunta({…})`: lo poco que guarda el panel en este navegador
//   c.sigue(H)        dentro: se queda con la hora a la que se acaba cada capítulo
//   c.presenta(d)     le dice al tablero qué logros y qué misión hay, sin avisos: antes de embarcar
//   c.pon(d)          lo pone al día con la partida `d`, con sus avisos. Se puede llamar las veces que haga falta: nada se repite
import { ORDEN } from './historia/partida.js';

// [sitio, qué es, dónde, tono del orbe, lo que se trae, la línea del capitán]
const SITIOS = {
  farolillo: ['El faro de Telmo', 'Faro', 'pliegues', 258, 'Una bombilla vieja', 'Tres tiradores, a tres alturas. Al más bajo llega Sputnik. Al más alto, no sé quién llegaría.'],
  paciencia: ['El polo de Ceniza', 'Cráter', 'malkevnia', 28, 'Un termómetro de bolsillo', 'Cuatro bandejas para llevarle el sol a una piedra. Prisa, ninguna. La piedra tampoco tenía.'],
  marea: ['Primera Voz', 'Ciudad flotante', 'malkevnia', 188, 'Una caracola', 'Un concierto entero sin tocar nada. Las manos no sabían dónde ponerse.'],
  cometa: ['El cometa', 'Hielo de paso', 'malkevnia', 216, 'Una esquirla de cometa', 'Treinta metros por salto. Da tiempo a ver la vista, a perderla y a verla otra vez.'],
  polilla: ['El balcón de Lumen', 'Faro', 'malkevnia', 42, 'Un ojo de papel', 'He bajado las persianas de un faro para ver lo que había detrás de la luz. Había bastante.'],
  lirio: ['La Biblioteca de Hielo', 'Glaciar', 'malkevnia', 168, 'Un pétalo', 'Seis colores prestados y un libro devuelto. Ada dice que la cuenta está bien.'],
  errante: ['El campamento de la Caravana', 'Dunas', 'malkevnia', 286, 'Una brújula de repuesto', 'Me he perdido cuatro veces, dos a propósito. Las mejores han sido las otras dos.'],
  duermevela: ['La cara oculta de Umbra', 'Luna', 'malkevnia', 276, 'Un antifaz, talla gato', 'Una cama hecha en mitad de la ceniza. De frente no estaba. De reojo, sí.'],
  nana: ['La Mecedora', 'Pecio', 'pliegues', 334, 'Una cajita de música', 'Cuarenta y un segundos. La llevo tarareando desde la esclusa y Pulcro ha pedido otra.'],
  grulla: ['El reverso', 'Papel', 'atlas', 46, 'Una grulla de papel', 'He cruzado un barranco doblándolo. A Ada se lo he contado con cuidado, por las esquinas.'],
  linterna: ['El Rodeo', 'Pecio', 'pliegues', 24, 'Una caja cerrada', 'Una puerta daba al sitio del que venía. Colgué una bombilla y se lo pensó mejor.'],
  vigia: ['El Trastero', 'Pecio', 'malkevnia', 262, 'El cuaderno de guardia', 'Una guardia entera mirando un sitio donde nada termina de caer. El parte, por duplicado.'],
  sextante: ['La Corona de Vidrio', 'Ciudad', 'malkevnia', 152, 'Una X de latón', 'La votación se aplaza hasta después de merendar. Me parece un buen sistema de gobierno.'],
  // esta no cuenta en la misión, y no asoma en ninguna parte hasta que se ha estado
  casa: ['¡A merendar!', 'Casa', 'No sale en el Atlas', 32, 'Una casita de papel', 'Tres picaportes, a tres alturas. Al más alto sigo sin saber quién llega. Había silla para mí.'],
};

const L = (puntos, id, icono, nombre, descripcion, pista, frase) => ({ id, puntos, icono, nombre, descripcion, pista, frase, categoria: 'secretos', oculto: true, bonus: true, evento: 'historia', donde: () => false });
const LOGROS = [
  L(15, 'detras-del-panel', 'gato', 'Detrás del panel', 'Mira detrás del panel 14 del pasillo.', 'Está en el pasillo.', 'Según el plano, ahí hay pared. Según el gato, no.'),
  L(20, 'una-de-trece', 'cohete', 'Una de trece', 'Vuelve al cuarto de escucha con la primera.', 'La radio del cuarto de escucha tiene trece luces.', 'Un hueco menos en el estante. Los otros doce no tienen prisa.'),
  L(40, 'medio-estante', 'caja', 'Medio estante', 'Llena siete huecos del estante.', 'Al estante del cuarto de escucha le sobra sitio.', 'Siete de trece. Pulcro ya le quita el polvo por turnos.'),
  L(60, 'un-punto-mas', 'estrella', 'Un punto más', 'Llega al sitio que no sale en el Atlas.', 'Al final del todo. Sin prisa.', 'En la mesa del puente hay un punto más. No le hemos puesto nombre.'),
];
const paso = (id, texto, pista, o = {}) => ({ id, texto, pista, evento: 'historia', donde: () => false, ...o });
const MISION = {
  id: 'las-trece', nombre: 'Escuchar a las trece', icono: 'radar', color: '#ffc46c', puntos: 60, lugar: 'Panel 14 del pasillo', duracion: 'Varias tardes',
  descripcion: 'Trece luces que laten a la vez, cada una desde un sitio.', cierre: 'Trece de trece. La radio se queda encendida, por si acaso.',
  pasos: [
    paso('senal', 'Busca en la radio la primera señal', 'Gira el mando despacio y párate cuando se cierre el ojo verde.'),
    paso('primera', 'Ve a verla y vuelve', 'La Libélula espera al otro lado de la puerta.'),
    paso('todas', 'Escucha a las trece', 'Cada una se deja encontrar a su manera. Vega se sabe unos cuantos trucos.', { contar: 'distintos', clave: 'id', objetivo: 13, donde: { que: 'capitulo' } }),
  ],
};

export async function abrirCuaderno(M, { leer = () => ({}), apunta = () => {} } = {}) {
  let D = null, conLogros = false, conMision = false, contadas = null, punto = null;

  /** Una línea en el diario de navegación, la primera vez y ninguna más: si se borra o se cambia a mano, se queda como la dejen. */
  function alDiario(id) {
    const [nombre, tipo, sistema, tono, cosa, nota] = SITIOS[id], k = 'historia:' + id, t = leer().fin?.[id] || Date.now();
    if (!D.diario.get(k)) D.importJSON({ diario: [{ k, id: null, clase: '', nombre, tipo, sistema, tono, primera: t, ultima: t, aterrizajes: tipo === 'Pecio' ? 0 : 1, hitos: [cosa], historial: [], nota }] }, { modo: 'fusionar' });
    return nombre;
  }
  /** Lo que el tablero tiene que conocer: los logros y, desde que se enciende la luz del cuarto, la misión. No da ningún aviso. */
  function presenta(d) {
    D = M.logros; if (!D || !d.empezada) return false;
    if (!conLogros) { conLogros = true; D.define({ logros: LOGROS }); }
    if (d.prologo > 0 && !conMision) { conMision = true; const libre = !D.state.pin && !leer().fijada; D.define({ misiones: [MISION] }); contadas = new Set(D.state.c['las-trece/todas']?.k); if (libre && !D.get(MISION.id).hecho) D.pin(MISION.id); apunta({ fijada: 1 }); }   // se fija una vez, y solo si no había otra
    return true;
  }
  function pon(d) {
    if (d.final) puntoDeMas(); if (!presenta(d)) return; const hechos = ORDEN.filter(id => d.caps?.[id]?.fin);
    D.unlock('detras-del-panel');
    if (conMision) {
      if (hechos.length) { if (!D.state.c['las-trece/senal']?.d) D.importJSON({ c: { 'las-trece/senal': { p: 1, d: Date.now() } } }); D.unlock('las-trece/primera'); } else if (d.prologo > 1) D.unlock('las-trece/senal');   // las dos a la vez, un solo aviso
      for (const id of hechos) if (!contadas.has(id)) { contadas.add(id); D.track('historia', { que: 'capitulo', id }); }
    }
    if (hechos.length) D.unlock('una-de-trece'); if (hechos.length > 6) D.unlock('medio-estante'); if (d.final) D.unlock('un-punto-mas');
    const ya = new Set(leer().diario), nuevos = Object.keys(SITIOS).filter(id => d.caps?.[id]?.fin && !ya.has(id)); if (!nuevos.length) return; const n = nuevos.map(alDiario); apunta({ diario: [...ya, ...nuevos] });
    M.hud?.toast?.(n.length > 1 ? `${n.length} sitios más, anotados en el diario` : `${n[0]}, anotado en el diario`, { ms: 3600 });
  }

  /** Acabado todo, en la mesa holográfica del puente queda un punto más. No gira con los demás: no es de esa carta. */
  function puntoDeMas() {
    if (punto) return; punto = 1; const T = M.THREE, N = 64, d = new Uint8Array(N * N * 4), tono = new T.Color();
    for (let i = 0; i < N * N; i++) { const r = Math.hypot(i % N - N / 2 + 0.5, (i / N | 0) - N / 2 + 0.5) / (N / 2), v = Math.min(1, Math.exp(-((r / 0.075) ** 2)) * 1.3 + 0.55 * Math.exp(-r * 5.4) * Math.max(0, 1 - r) ** 1.5); d[i * 4] = 255 * v; d[i * 4 + 1] = 255 * v ** 1.35; d[i * 4 + 2] = 255 * v ** 2.1; d[i * 4 + 3] = 255; }
    M.registerModule('puente', {
      mount(ctx) { const m = new T.DataTexture(d, N, N); m.magFilter = m.minFilter = T.LinearFilter; m.colorSpace = T.SRGBColorSpace; m.needsUpdate = true; punto = new T.Mesh(new T.PlaneGeometry(0.44, 0.44), new T.MeshBasicMaterial({ map: m, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false })); punto.name = 'un punto más'; punto.position.set(57.9, 1.88, 11.56); punto.renderOrder = 5; ctx.group.add(punto); },
      // late con el compás del reactor, muy despacio, y mira siempre a quien lo mira
      update(t) { if (M.visibilidad?.ve?.('puente') === false) return; const x = t % 7.3 / 7.3, f = x < 0.08 ? x / 0.08 : (1 - (x - 0.08) / 0.92) ** 2; punto.material.color.copy(tono.setRGB(1, 0.78, 0.48)).multiplyScalar(1.5 + 0.9 * f); punto.quaternion.copy(M.camera.quaternion); punto.updateMatrix(); punto.updateMatrixWorld(true); },
      unmount() { punto.geometry.dispose(); punto.material.map.dispose(); punto.material.dispose(); punto = null; },
    }, { replace: false });
  }

  return {
    sigue(H) { H.M.on('historia', e => { if (e.evento === 'capitulo') apunta({ fin: { ...leer().fin, [e.id]: Date.now() } }); }); },
    presenta, pon,
  };
}
