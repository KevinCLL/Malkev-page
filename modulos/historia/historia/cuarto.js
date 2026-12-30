// cuarto.js · Lo que pasa en el cuarto de escucha: el prólogo, la radio que se sintoniza, las pistas, la vuelta de cada capítulo y las conversaciones de a bordo.
// El sitio está en sitios/cuarto.js y no sabe nada de esto. La historia lo abre con H.cuarto({ de: 'farolillo' }) al volver, o con H.cuarto() al entrar.
import * as THREE from 'three';
import { ponerGato } from '../personajes/gato.js';
import { crearHolograma } from '../personajes/hologramas.js';
import { quienSonda } from '../personajes/sondas.js';
import { crearRecuerdo } from './recuerdos.js';
import { papelDe, pintaHoja } from './pliegues.js';
import { SALIDA, CICLOS } from './partida.js';
import { CAPITULOS, de, textoDe } from '../capitulos/indice.js';
import { crearSintonia } from './sintonia.js';
import { crearNana } from './nana.js';
import { VOCES } from './voces.js';

const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), suave = x => { x = lim(x); return x * x * (3 - 2 * x); }, uno = l => l[Math.random() * l.length | 0];
const CUENTA = ['', 'Un trozo', 'Dos trozos', 'Tres trozos', 'Cuatro trozos', 'Cinco trozos', 'Seis trozos', 'Siete trozos', 'Ocho trozos', 'Nueve trozos', 'Diez trozos', 'Once trozos', 'Doce trozos', 'Los trece trozos'];

/** Lo que dice Vega de cada manera de dejarse encontrar. Solo si se le pregunta, o si alguien lleva un rato dándole vueltas al mando. */
const MANERAS = {
  parte: 'Hay una que suena clara. Ve despacio y párate cuando el ojo verde se cierre.', repite: 'Al final del dial hay una que no para de decirlo. No hace falta ni apuntar.', callada: 'Hacia el sesenta y tres no hay ruido. Ninguno. Eso también es alguien.',
  deriva: 'Una de ellas se mueve. No la persigas. Párate cerca y vendrá.', cerrada: 'Al principio del dial hay una que tarda en abrirse. No toques nada mientras.', garabato: 'Hay una a la que no se encuentra. Deja quieta la aguja, donde sea, y verás.',
  dormida: 'La del setenta y uno duerme. No la muevas. Espera.', entera: 'La del treinta y cinco es una canción. Hay que oírla entera, por educación.', reves: 'Cerca del veintiuno el mando va al revés. O vamos al revés nosotros.',
  lejos: 'La del setenta y nueve va y viene. Espera a que vuelva.', corrige: 'La última es muy fina. Afina tú también.',
};
const CHARLA = {
  vega: ['Desde aquí se oye el reactor. Cuarenta y tres hercios. Es como dormir dentro de un piano.', 'No hay prisa. Llevan ochocientos ciclos a su aire, y ninguna ha mirado el reloj.', 'La Libélula tiene dos asientos. El otro es para lo que te encuentres.', 'He contado las estrellas de esa ventana. Doce mil. Mañana lo repito, por si falta alguna.', 'Una señal tarda lo que tarda. Lo bonito es que llegue.'],
  ada: ['Perdona, estaba en el ciclo 304. Una ficha entera sobre una nube. Tres adjetivos. Los tres, «precioso».', 'El cajón de 212 a 400 son casi todo piedras. Paciencia las numeraba.', 'En los márgenes del Atlas hay cuarenta letras distintas y ninguna firma. Se ve que les daba apuro.', 'Las fichas se acaban en el 989. Ese día se plegó la última hoja. Y luego, un hueco.', 'Cada una contaba las cosas a su manera. No busques un informe. Busca a alguien.'],
  tuerca: ['Hmpf. ¿Se oye bien? El interfono es mío. La pared, no.', 'He medido ese cuarto por fuera. No está. Por dentro, cinco metros con veinte.', 'La Libélula está como siempre. Arranca a la segunda.', 'Si necesitas una llave del once, pídemela. No sé para qué. Pero pídemela.', '¿Has tocado algo? Hmpf. Pues suena mejor.'],
  pulcro: ['¡Bip! ¡Esa alfombra tiene veintiséis rombos! ¡Los he peinado todos en el mismo sentido!', '¡Bip! ¡He encontrado un pelo morado en el sillón! ¡Otro! ¡Ya van once!', '¡No pises la tarima! ¡O písala entera, pero por igual!', '¡Bip! ¡He quitado el polvo de doce luces! ¡La trece me ha mirado!'],
};
/** Una sonda en marcha entre las que se pueden oír hoy, y su manera de sonar. */
const manera = l => MANERAS[(uno(l) || {}).modo || 'parte'];

/** Vega o Ada, de cuerpo entero y de luz. */
function holograma(S, M, id, p) {
  const h = crearHolograma({ variante: id, calidad: M.calidad === 'bajo' ? 'baja' : M.calidad === 'medio' ? 'media' : 'alta' }), r = h.root; r.position.set(p.x, p.y, p.z); r.rotation.y = p.ry; r.traverse(o => { o.userData.queda = true; }); S.propio(r, { zona: 'cuarto' }); r.visible = false; let mira = null;
  const ojo = new THREE.Vector3(), a = { raiz: r, h, quien: { ...VOCES[id], voz: { ...VOCES[id].voz, en: { x: p.x, y: 1.5, z: p.z } } }, gesto(n) { if (h.gestos.includes(n)) h.gesto(n); }, mirar(x, y, z) { mira = x === null || x === undefined ? null : ojo.set(x, y, z).clone(); }, estado: (n, v) => h.setEstado(n, v ? { variante: v } : {}), pon(si) { r.visible = si; }, async aparece() { if (r.visible) return; r.visible = true; h.gesto('susto'); S.sonido.tono({ hz: id === 'vega' ? 990 : 660, a: id === 'vega' ? 1320 : 880, dura: 0.5, fuerza: 0.05, en: p, eco: 1.4 }); await S.espera(0.55); } };
  S.cada(dt => { if (!r.visible) return; const q = M.hud.habla, yo = q?.quien?.id === id, c = M.camara.position, cerca = Math.hypot(c.x - p.x, c.z - p.z) < 1.9; h.mirar(mira || (yo || cerca || M.enCharla ? ojo.copy(c) : null)); h.update(dt, { hablando: yo && !q.fin }); });
  S.alAcabar(() => h.dispose()); return a;
}

const CUANTAS = ['cero', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce'];
export async function abreCuarto(H, { monta, cargaCapitulo, viene = null }) {
  const { M, P } = H, { hud } = M, d = P.d, yo = P.cap('cuarto'), tactil = M.tactil; if (d.actual && P.fin(d.actual)) d.actual = null;
  const primera = d.prologo < 1, vuelve = viene && P.fin(viene) && !P.cap(viene).vuelta ? viene : null, puede = id => P.abierto(id) && !!de(id).listo, quedan = () => CAPITULOS.filter(c => puede(c.id) && !P.fin(c.id));
  // con las trece encontradas pasa algo más, y va aparte para que nadie lo cargue antes de tiempo
  const U = P.casa && P.hechos.length === CAPITULOS.length ? await import('./ultima.js') : null; let hay = null;

  const CUARTO = { id: 'cuarto', titulo: 'La radio', color: '#b59bff', preparar(S, { puntos, piezas }) {
    const gato = ponerGato(S, { en: puntos.caja, zona: 'cuarto' }); gato.tumba(); const cosas = { gato, vega: holograma(S, M, 'vega', puntos.vega), ada: holograma(S, M, 'ada', puntos.ada), recuerdos: {} };
    const foco = () => S.linterna() ? S.camara.position : hay?.casita.visible && S.luces.vale('lampara') < 0.5 ? puntos.mesa : S.luces.vale('lampara') > 0.3 ? puntos.lampara : puntos.radio; for (const id of d.recuerdos) cosas.recuerdos[id] = crearRecuerdo(S, id, { en: piezas.estante.hueco(id), llevar: false, zona: 'cuarto', oculto: id === vuelve, mira: foco });
    if (vuelve && d.pliegues.includes(vuelve)) { const p = papelDe(vuelve, { ancho: 260 }); cosas.papel = S.movil(new THREE.PlaneGeometry(0.125, 0.125).rotateX(-Math.PI / 2), { ...S.lamina(250, 250, (g, w, h) => g.drawImage(p, 0, 0, w, h), { rugosidad: 0.95, tinte: '#a99bb4' }), dosCaras: true }, { en: { x: 0, y: 1.2, z: 1.7 }, choca: false, zona: 'cuarto' }); cosas.papel.visible = false; }
    if (U) hay = cosas.ultima = U.prepara(S, { puntos, piezas, cosas, partida: P, vuelve }); return cosas;
  } };
  const C = await monta({ cap: CUARTO, modulo: () => import('../sitios/cuarto.js'), luz: new URL('../sitios/cuarto.luz.json', import.meta.url).href, nombre: primera ? '' : 'El cuarto de escucha', carga: 'El cuarto de escucha', medio: 'por el interfono', rapido: true }); if (!C) return;
  const { S, puntos, piezas, cosas, gato } = C, { vega, ada } = cosas, { radio, hoja, carta, campana } = piezas, luz = (g, v, s = 0.8) => S.luces.poner(g, v, s);
  const dichos = q => d.final && U ? U.CHARLA_DESPUES[q] : CHARLA[q], hechos = () => P.hechos.length, pinta = () => { hoja.pon((yo.estado.casa || 0) >= 1 ? [] : d.pliegues.filter(x => x !== vuelve || P.cap(x).vuelta)); carta.pon({ vistas: P.hechos, lineas: hechos() >= 9, casa: d.final && !!yo.estado.contado }); };

  // ——— el cuarto, como toque ———
  luz('lampara', primera ? 0 : 1, 0); luz('estante', primera ? 0 : 1, 0); luz('radio', primera ? 0.12 : 0.55, 0); pinta(); radio.viva(false); radio.aguja(yo.estado.d ?? 0.5); if (!primera) { vega.pon(true); ada.pon(true); ada.estado('actividad', 'leer'); }
  const nana = crearNana(S, { en: puntos.radio, voces: P.hechos, fuerza: primera ? 0.5 : 0.8, llamada: 1, acabadas: P.fin }), estatica = S.sonido.fondo({ tipo: 'radio', fuerza: 0, en: puntos.radio, alcance: 9 });
  S.sonido.fondo({ tipo: 'maquina', fuerza: 0.2 }); C.musica(primera ? null : { raiz: 110, compas: 14.6, brillo: 460, fuerza: 0.3, densidad: 0.25, acordes: [[-12, 0, 7, 15], [-9, 3, 7, 12], [-16, -4, 3, 12], [-14, -2, 5, 10]] });

  // ——— las trece luces ———
  let X = null, luces = {}, juntas = primera ? 1 : 0, llama = null; for (const c of CAPITULOS) luces[c.id] = 0;
  S.cada(dt => { const late = nana.late, e = 1 - Math.exp(-dt * 9); for (const c of CAPITULOS) { let k = P.fin(c.id) ? 0.62 + 0.2 * late : puede(c.id) ? 0.1 + 0.75 * late : 0.02 + 0.12 * late; k = Math.max(k, juntas * late * 3.2, llama === c.id ? 1 : 0); if (X) k = X.senal?.id === c.id ? Math.max(X.k * (0.6 + 0.4 * late), X.fija ? 1 : 0) * (X.senal.abierta ? 1 : 0.3) : k * 0.35; luces[c.id] += (k - luces[c.id]) * e; radio.luz(c.id, luces[c.id]); } });

  // ——— la radio ———
  const signos = '·:-=+*·:', cara = { senal: null };
  /** Lo que se lee en la pantalla ámbar: letras que se van aclarando según se afina. */
  radio.texto((g, w, h, t) => {
    if (!X) return; const s = X.senal, texto = s ? s.texto : '', claro = X.claro, col = a => `rgba(255,196,108,${a})`; g.textBaseline = 'middle'; g.font = `600 ${h * 0.17}px "JetBrains Mono", monospace`; g.textAlign = 'left'; g.fillStyle = col(0.75); g.fillText((X.d * 100).toFixed(1), w * 0.022, h * 0.86); g.textAlign = 'right'; if (s && claro > 0.55) g.fillText(`CICLO ${CICLOS[s.id]}`, w * 0.978, h * 0.86);
    const f = Math.floor(t * 11), az = i => { const x = Math.sin(i * 127.1 + f * 31.7) * 43758.5; return x - Math.floor(x); }; if (!s) { g.fillStyle = col(0.3); g.textAlign = 'center'; g.font = `600 ${h * 0.26}px "JetBrains Mono", monospace`; g.fillText(Array.from({ length: 34 }, (_, i) => az(i) < 0.22 ? signos[Math.floor(az(i + 50) * 8)] : ' ').join(''), w / 2, h * 0.42); return; }
    let l = [texto]; if (texto.length > 27) { const m = texto.lastIndexOf(' ', Math.ceil(texto.length / 2) + 3); l = [texto.slice(0, m), texto.slice(m + 1)]; } const tam = Math.min(h * (l.length > 1 ? 0.27 : 0.34), w * 0.94 / (Math.max(...l.map(x => x.length)) * 0.601)); g.font = `600 ${tam}px "JetBrains Mono", monospace`; g.textAlign = 'center'; g.fillStyle = col(0.35 + 0.65 * Math.max(claro, X.k * 0.5)); if (s.modo === 'reves' && !X.fija) { g.translate(w, 0); g.scale(-1, 1); }
    let n = 0; const trozo = (s.modo === 'entera' || s.modo === 'dormida') && !X.fija; l.forEach((x, j) => { let r = ''; for (const c of x) { n++; const q = trozo ? n / texto.length : (Math.sin(n * 78.233) * 43758.5453 % 1 + 1) % 1; r += c === ' ' ? ' ' : q < claro * 1.02 ? c : az(n) < 0.6 ? signos[Math.floor(az(n + 9) * 8)] : ' '; } g.fillText(r, w / 2, h * (l.length > 1 ? 0.25 + j * 0.32 : 0.4)); }); if (s.modo === 'reves' && !X.fija) g.setTransform(1, 0, 0, 1, 0, 0);
    g.font = `600 ${h * 0.17}px "JetBrains Mono", monospace`; g.fillStyle = col(0.8); g.textAlign = 'center'; const nota = !s.abierta ? 'AÚN NO SE ENTIENDE' : X.fija ? '' : s.modo === 'corrige' && X.k > 0.02 && X.k < 0.9 ? (X.k > 0.45 ? 'CASI' : s.x > X.d ? 'UN PELO A LA DERECHA' : 'UN PELO A LA IZQUIERDA') : s.modo === 'dormida' && X.k > 0.6 ? 'zzz'.slice(0, 1 + Math.floor(t * 1.4) % 3) : s.modo === 'callada' && X.k > 0.4 ? '( SILENCIO )' : ''; if (nota && X.k > 0.25) g.fillText(nota, w / 2, h * 0.86);
    if (s.modo === 'cerrada' && !X.fija && X.k > 0.3) for (let i = 0; i < 6; i++) { const si = X.cogida * 6 > i + 0.4; g.beginPath(); g.ellipse(w / 2 + (i - 2.5) * h * 0.2, h * 0.86, h * (si ? 0.075 : 0.025), h * 0.075, 0, 0, 7); g.fillStyle = col(si ? 0.95 : 0.4); g.fill(); }
  });
  const asiento = S.asiento({ id: 'radio', en: { ...puntos.taburete, z: puntos.taburete.z - 0.04 }, mira: { x: 0, y: puntos.radio.y - 0.1, z: puntos.radio.z }, alto: 0.72, radio: 1.5, texto: 'Sentarse a la radio', alSentarse: () => C.aparte(busca), alLevantarse: () => apaga() }), listaRadio = { ya: !primera };
  const puedeSentarse = () => listaRadio.ya && !M.capitan.sentado; asiento.cuando = puedeSentarse; S.usar({ id: 'radio-2', en: puntos.radio, texto: 'Sentarse a la radio', radio: 2, tol: 0.5, cuando: puedeSentarse, hacer: () => asiento.hacer() });
  let giro = 0, tecla = 0, turno = 0;
  /** Deja la radio como estaba antes de sentarse. */
  function apaga() { turno++; if (X) yo.estado.d = X.d; X = H.sintonia = null; M.desvia = M.alGirar = M.alDejar = null; M.atado = false; hud.quitaFicha(); radio.viva(false); luz('radio', 0.55); estatica.fuerza(0, 0.5); nana.solo(null); nana.fuerza(0.8, 2); }
  async function busca() {
    const mio = ++turno, l = CAPITULOS.map(c => ({ id: c.id, dial: c.dial, modo: c.modo, texto: textoDe(c), abierta: puede(c.id), vista: P.fin(c.id) })); X = H.sintonia = crearSintonia(l, { d: yo.estado.d ?? 0.5 }); giro = tecla = 0; M.atado = true; radio.viva(true); luz('radio', 1, 0.5); nana.fuerza(0.22, 0.6); S.sonido.golpe({ tipo: 'madera', en: puntos.radio, fuerza: 0.35, hz: 2.4 }); C.rumbo(null);
    M.desvia = a => { giro -= a * 0.15; }; M.alGirar = n => { giro += n * 0.0024; }; M.alDejar = () => M.capitan.levanta();
    hud.ficha({ titulo: 'La radio', texto: tactil ? 'Desliza el dedo hasta que se cierre el ojo verde.' : 'Mueve el ratón, o usa A y D, hasta que se cierre el ojo verde.', botones: [['Dejarlo', 'Q', () => M.capitan.levanta()]] });
    let ayuda = 0, dicho = 0, clic = X.d, antes = null;
    await C.hasta(dt => {
      if (mio !== turno) return true; const o = M.mandos.orden?.x || 0; tecla = o ? Math.min(1, tecla + dt / 1.3) : 0; giro += o * dt * (0.012 + 0.2 * tecla * tecla); X.paso(dt, lim(giro, -0.05, 0.05)); giro = 0; radio.aguja(X.d); radio.ojo(1 - 0.97 * X.k * (X.senal?.abierta ? 1 : 0.4) - 0.03 * Math.random()); if (Math.abs(X.d - clic) > 0.01) { clic = X.d; S.sonido.ruido({ hz: 3800, q: 3, dura: 0.012, fuerza: 0.014, en: puntos.radio }); }
      const s = X.senal; estatica.fuerza(0.5 * X.ruido, 0.15); if (s && s.modo !== 'callada') nana.solo(s.id, X.k * (s.abierta ? 1 : 0.22)); else nana.solo(null); if (s?.abierta && s !== antes) nana.desde(3); antes = s?.abierta ? s : null;
      ayuda += dt; if (ayuda > 38 && !hud.habla && dicho < 3) { ayuda = 0; dicho++; const q = quedan(); if (q.length) C.radio([['vega', manera(q)]]); else if (hechos() < 13 && dicho === 1) C.radio([['ada', 'Hoy solo se entienden las que ya encontraste. Siguen ahí, por si quieres ir de visita.']]); } return !!X.fija;
    });
    if (mio === turno && X?.fija) await capta(X.fija, mio);
  }
  /** Ya está cogida: lo que dice, lo que cuentan de ella y a dónde hay que ir. */
  async function capta(id, mio) {
    M.desvia = M.alGirar = M.alDejar = null; hud.quitaFicha(); radio.ojo(0.02); estatica.fuerza(0.03, 0.3); yo.estado.d = X.d; S.sonido.golpe({ tipo: 'metal', en: puntos.radio, fuerza: 0.2, hz: 3 }); const c = de(id), pide = cargaCapitulo(id); H.adelanta(id); await C.espera(0.9); if (mio !== turno) return;
    await C.decir(id, textoDe(c)); const cap = await C.vivo(pide); if (mio !== turno) return; if (!cap) { await C.charla([['ada', 'Se ha cortado. Vuelve a intentarlo dentro de un rato.', { gesto: 'duda' }]]); X.suelta(); return busca(); }
    let r = 0;
    if (P.fin(id)) r = await C.elige('vega', `${quienSonda(id).nombre} sigue donde siempre. ¿Le hacemos una visita?`, ['Vamos', 'Hoy no']);
    else { if (!P.empezado(id)) await C.con(cap, () => cap.pista?.(C)); else await C.charla([['vega', 'Allí se quedó todo como estaba. La Libélula, también.']]); d.actual = id; P.guarda(); if (d.prologo < 2) { d.prologo = 2; P.guarda(); } r = await C.elige('vega', '¿Bajamos al hangar?', ['Vamos', 'Un momento']); }
    if (r === 0) return hangar(id); if (mio === turno) M.capitan.levanta(); if (d.actual) rumbo();
  }
  const rumbo = () => { if (d.actual) { H.adelanta(d.actual); C.rumbo(d.actual === 'casa' ? 'Hacia donde huele. Sal por la puerta.' : 'La Libélula espera. Sal por la puerta.'); } else if (quedan().length && !hechos()) C.rumbo('Siéntate a la radio.'); else C.rumbo(null); };
  /** A la Libélula. Sputnik ya está dentro. */
  async function hangar(id) { M.enCharla = true; S.sonido.golpe({ tipo: 'metal', en: puntos.puerta, fuerza: 0.5 }); gato.gesto('saludo'); await H.va(id); if (H.C === C) M.enCharla = false; /* no se ha salido: su capítulo no ha llegado */ }

  // ——— lo demás del cuarto ———
  S.usar({ id: 'hangar', en: puntos.puerta, texto: 'Bajar al hangar', radio: 1.8, cuando: () => !!d.actual, hacer: () => hangar(d.actual) }); S.usar({ id: 'salida', en: puntos.puerta, texto: 'Salir al pasillo', radio: 1.8, cuando: () => !d.actual, hacer: () => H.sal() });
  C.usa({ id: 'hoja', en: puntos.mesa, texto: 'Mirar los papeles', radio: 1.5, tol: 0.4, cuando: () => d.pliegues.length > 0 && !yo.estado.casa, hacer: () => { const k = document.createElement('canvas'), e = Math.min(2, window.devicePixelRatio || 1); k.width = 440 * e; k.height = 550 * e; k.style.width = '440px'; pintaHoja(k.getContext('2d'), { lado: 110 * e, cuales: d.pliegues }); k.setAttribute('aria-label', 'Los papeles que se tienen, cada uno en su sitio de la hoja.'); return C.lee({ dibujo: k, texto: d.pliegues.length < 13 ? `${CUENTA[d.pliegues.length]} de trece. Las líneas siguen más allá del borde.` : 'Los trece trozos.', boton: 'Dejarlos' }); } }); if (U) C.usa({ id: 'casita', en: { x: puntos.mesa.x, y: puntos.mesa.y + 0.1, z: puntos.mesa.z }, texto: 'Mirar la casita', radio: 1.5, tol: 0.4, cuando: () => hay.puesta && listaRadio.ya, hacer: () => U.mira(C, { hangar }) });
  C.usa({ id: 'carta', en: puntos.carta, texto: 'Mirar la carta', radio: 1.9, tol: 0.5, hacer: () => C.lee({ dibujo: carta.dibujo(520), texto: hechos() ? 'Las que ya se han encontrado llevan su chincheta.' : 'Trece círculos vacíos. Nadie sabe quién los dibujó.', boton: 'Dejarla' }) });
  C.usa({ id: 'interfono', en: puntos.interfono, texto: 'Llamar por el interfono', radio: 1.6, cuando: () => d.prologo > 0, hacer: (_, n) => { const q = n % 2 ? 'pulcro' : 'tuerca', l = dichos(q); return C.charla([[q, l[(n >> 1) % l.length]]]); } });
  C.usa({ id: 'campana', en: campana.punto, texto: 'Tirar de la campana', radio: 1.9, hacer: async (_, n) => { campana.mueve(1); for (let i = 0; i < 3; i++) S.sonido.campana({ hz: [1318.5, 1046.5, 880][i], dura: 3, fuerza: 0.1, retraso: 0.06 + i * 0.9, en: campana.punto }); await C.espera(3.6); if (d.final && U) { nana.fuerza(0.25, 1); await U.contestan(C, n, { suena: id => { llama = id; } }); llama = null; nana.fuerza(0.8, 3); } else if (!n && ada.raiz.visible) await C.charla([['ada', 'No contesta nadie. De momento.']]); } });
  for (const [id, a, p] of [['vega', vega, puntos.vega], ['ada', ada, puntos.ada]]) C.usa({ id, en: { x: p.x, y: 1.35, z: p.z }, texto: `Hablar con ${a.quien.nombre}`, radio: 1.8, tol: 0.4, cuando: () => a.raiz.visible && !X && d.prologo > 0, hacer: async (_, n) => { const q = quedan(); if (id === 'vega' && !n) await C.charla([[id, d.actual ? 'La Libélula ya tiene el rumbo. Es la puerta, y luego todo seguido.' : q.length ? manera(q) : 'Las demás llegan rotas. Dales tiempo. A mí me gusta cómo suenan.']]); else { const l = dichos(id); await C.charla([[id, l[(n + (d.final ? 0 : (id === 'vega' ? 0 : 1) + hechos())) % l.length]]]); } } });
  S.alAcabar(M.on('sitio', e => { if (e.id !== 'sillon') return; if (e.evento === 'sentarse') { nana.fuerza(1.7, 2); S.luces.poner('lampara', 0.45, 2); } else if (e.evento === 'levantarse') { nana.fuerza(0.8, 2); S.luces.poner('lampara', 1, 1.2); } }));   // quien escucha al motor tiene que dejar de hacerlo al irse: si no, el cuarto entero se queda en memoria

  // quien habla se lleva la mirada, si no está ya delante
  const cara3 = new THREE.Vector3(); C.alDecir = q => { const a = cosas[q]?.h ? cosas[q].raiz.position : q === 'tuerca' || q === 'pulcro' ? puntos.radio : q === 'sputnik' || q === 'gato' ? null : puntos.radio; if (!a || !M.enCharla || M.enMano) return; cara3.set(a.x, cosas[q]?.h ? 1.42 : a.y, a.z).sub(M.camara.position).normalize(); if (cara3.dot(M.capitan.mira) < (M.capitan.sentado ? 0.95 : 0.8)) M.mirarPunto(new THREE.Vector3(a.x, cosas[q]?.h ? 1.42 : a.y, a.z), 0.8); };
  /** Algo que sale de las manos del capitán y se posa en `a`. */
  function lanza(o, a, seg, vueltas = 0) { const c = M.camara, de0 = c.position.clone().addScaledVector(M.capitan.mira, 0.5), q = new THREE.Vector3(); de0.y -= 0.22; o.visible = true; return C.anima(seg, k => { const s = suave(k); q.lerpVectors(de0, a, s); q.y += Math.sin(Math.PI * s) * 0.16; o.position.copy(q); o.rotation.set((1 - s) * 0.7, (a.ry || 0) + (1 - s) * vueltas, 0); }); }
  await C.muestra(vuelve ? { x: 0.05, y: 0, z: 1.62, yaw: 0, pitch: -0.25 } : null);
  if (primera) await prologo(); else if (vuelve) await regreso(vuelve); else if (viene && !P.fin(viene)) C.radio([['vega', viene === 'casa' ? 'Ya se te oye otra vez. ¿Has vuelto a por algo?' : 'Allí se queda todo como está. Cuando quieras.']]);
  if (U) await U.sigue(C, { luz, nana, hangar, lanza, pinta }); rumbo(); listaRadio.ya = true;

  /** La primera vez: un cuarto a oscuras que nadie recordaba, y trece luces que laten a la vez. */
  async function prologo() {
    d.empezada = true; P.guarda(); nana.desde(0); await C.espera(2.4); gato.mira(puntos.radio);
    await C.charla([['sputnik', 'Mrrau. «Este era mi sitio secreto.»'], 0.9, ['sputnik', 'Mau. «Ahora es tu sitio secreto. Yo duermo aquí igual.»']]);
    C.rumbo('Enciende la lámpara de la mesa.'); C.pistas([[25, 'sputnik', 'Mrrp. «Encima de la mesa. Los que no veis de noche, ahí.»']]);
    await C.toque({ id: 'lampara', en: puntos.lampara, texto: 'Encender la lámpara', radio: 2.4, tol: 0.75 }); C.rumbo(null); S.sonido.golpe({ tipo: 'metal', en: puntos.lampara, fuerza: 0.25, hz: 2.6 }); luz('lampara', 0.5, 0.05); await C.espera(0.12); luz('lampara', 0.1, 0.05); await C.espera(0.16); luz('lampara', 1, 0.7); await C.espera(0.9); luz('estante', 1, 1.6); luz('radio', 0.55, 1.2); d.prologo = 1; P.guarda(); juntas = 0.6;
    await C.charla([['tuerca', '¿Dónde estás? Según el plano, ahí hay pared.'], ['tuerca', 'Hmpf. Ese panel lo puse yo. El cuarto de detrás, no.'], ['pulcro', '¡Bip! ¡Polvo de mil ciclos! ¡Que nadie sople!']]);
    await C.vivo(vega.aparece()); C.mira({ x: puntos.vega.x, y: 1.4, z: puntos.vega.z }, 1.1); await C.charla([['vega', 'Trece luces. Laten a la vez, cada 7,3 segundos.'], ['vega', 'Es el compás de nuestro reactor. No creo que sea casualidad, pero me gusta que lo parezca.']]);
    await C.vivo(ada.aparece()); C.mira({ x: puntos.ada.x, y: 1.4, z: puntos.ada.z }, 1.1); await C.charla([['ada', 'Perdona, estaba en 2011.', { gesto: 'saludo' }], ['ada', 'Son las sondas de los Cartógrafos. Trece. Salieron hace ochocientos ciclos, y luego cada una se fue a su aire.'], ['ada', 'Estas son sus últimas señales. Y esta noche han llegado todas juntas.'], ['vega', 'Podríamos ir a verlas. De una en una. No tenemos otra cosa que hacer.'], ['ada', 'De momento solo se entiende una. Siéntate a la radio y búscala.']]); ada.estado('actividad', 'leer'); ada.mirar(null); juntas = 0;
    C.musica({ raiz: 110, compas: 14.6, brillo: 460, fuerza: 0.3, densidad: 0.25, acordes: [[-12, 0, 7, 15], [-9, 3, 7, 12], [-16, -4, 3, 12], [-14, -2, 5, 10]] });
  }
  /** De vuelta con lo de un capítulo: el papel a la mesa, el recuerdo al estante, y lo que se diga. */
  async function regreso(id) {
    const cap = await C.vivo(cargaCapitulo(id)), p = cosas.papel, r = cosas.recuerdos[id]; if (id === 'casa') { P.cap(id).vuelta = 1; P.guarda(); return; } M.enCharla = true;
    await C.espera(0.5); if (p) { C.mira(puntos.mesa, 0.8); await C.espera(0.5); S.sonido.golpe({ tipo: 'tela', en: puntos.mesa, fuerza: 0.4 }); await lanza(p, hoja.casilla(id), 1.7, 1.6); S.sonido.ruido({ hz: 2400, q: 0.7, dura: 0.12, fuerza: 0.05, en: puntos.mesa }); P.cap(id).vuelta = 1; pinta(); await C.espera(0.25); p.visible = false; } else { P.cap(id).vuelta = 1; pinta(); }
    if (r) { const h = piezas.estante.hueco(id), a = Object.assign(new THREE.Vector3(h.x, h.y, h.z), { ry: h.ry || 0 }); C.mira(a, 0.9); await C.espera(0.5); await lanza(r.grupo, a, 1.6, 2.2); S.sonido.campana({ hz: 1760, dura: 1.6, fuerza: 0.05, en: a }); }
    P.guarda(); nana.voces(P.hechos); await C.espera(0.7); M.enCharla = false; C.mira({ x: 0, y: 1.4, z: -1.6 }, 1);
    if (cap?.vuelta) await C.con(cap, () => cap.vuelta(C)); await hito(hechos());
  }
  /** Lo que se va sabiendo con unas cuantas encontradas. */
  async function hito(n) {
    const listas = quedan().length;
    if (n === 1 && listas) await C.charla([['ada', listas > 4 ? 'Con esa en su sitio, las demás se oyen mejor. Cinco, por lo menos.' : `Con esa en su sitio, ${listas > 1 ? `${CUANTAS[listas]} se oyen` : 'otra se oye'} mejor. Las demás aún llegan rotas.`], listas > 1 ? ['vega', 'Cada una en un rincón del dial. Elige tú. Van todas a la misma prisa.'] : ['vega', 'Está en su rincón del dial. Cuando quieras.']]);
    else if (n === 3) await C.charla([['ada', 'He puesto las trece frases en fila. No me parecen despedidas.', { gesto: 'duda' }], ['vega', '¿Y qué son?'], ['ada', 'Contestan. Pero no sé a quién.'], ['tuerca', 'Hmpf. Pues que llame más fuerte.']]);
    else if (n === 5) await C.charla([['ada', 'Los trozos de línea no casan con ninguna carta. He probado las novecientas noventa.'], ['tuerca', '¿Lo has mirado del revés?'], 0.8, ['tuerca', 'Eso es un fregadero. Hmpf. Dieciséis años poniendo fregaderos.'], ['vega', 'Una carta con fregadero. Me gusta más así.']]);
    else if (n === 9) await C.charla([['vega', 'He marcado en la carta hacia dónde miran.'], ['vega', 'Es raro. Para ir cada una a su aire, miran todas al mismo lado.'], ['ada', '¿Y qué hay ahí?'], ['vega', 'Nada. Lo he comprobado dos veces.'], ['sputnik', 'Mau. «A mí no me miréis. Yo miro a la puerta.»']]);
    else if (n === 12) await C.charla([['ada', 'Falta un trozo. Y falta saber dónde está.'], ['vega', 'Sextante midió todas las hojas del Atlas. Si alguien puede encontrar una que no sale, es ella.'], ['ada', 'Sin decírselo. Es la única que no pudo revisar, y le va a doler.']]);
    const III = CAPITULOS.filter(c => c.n >= 7 && c.n <= 10 && puede(c.id)).length; if (III && !yo.estado.tres) { yo.estado.tres = 1; await C.charla([['ada', 'Se entienden cuatro más. Esas no salen en ninguna carta, ni con X.'], ['vega', 'Entonces iremos sin mirar la carta.']]); } if (puede('linterna') && !yo.estado.cuatro) { yo.estado.cuatro = 1; await C.charla([['vega', 'Linterna ha vuelto a la frecuencia. Va y viene.'], ['tuerca', 'Pilas. Os lo digo yo. Son las pilas.']]); }
    if (!listas && n < 13) await C.charla([['ada', `${n === 12 ? 'La que falta aún llega rota' : `Las ${CUANTAS[13 - n]} que faltan aún llegan rotas`}. Yo sigo escuchando. Vuelve otro día.`]]); P.guarda();
  }
  void SALIDA;
}
