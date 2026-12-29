// ultima.js · (Destripa el final: ver GUION-FINAL.md.) Lo que pasa a bordo con los trece papeles en la mesa: la hoja se da la vuelta, se dobla sola y una brújula dice hacia dónde. Y lo que queda después, para siempre.
// Lo carga historia/cuarto.js solo cuando hace falta. En qué punto va, en P.cap('cuarto').estado.casa: 0 nada · 1 doblada · 2 con rumbo · y `contado`, cuando ya se ha vuelto y se ha hablado de ello.
//   cosas.ultima = prepara(S, {…})  en `preparar`      await sigue(C, {…})  donde toque      await contestan(C, vez)  al tirar de la campana
import * as THREE from 'three';
import { crearCasita, dibujaHoja } from './casita.js';
import { crearRecuerdo } from './recuerdos.js';
import { SALIDA } from './partida.js';
import { manuscrito, MANOS } from '../motor/letra.js';
import { MESA } from '../sitios/cuarto.js';

const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), suave = x => { x = lim(x); return x * x * (3 - 2 * x); };
/** El centro de la mesa, a la altura del fieltro, y lo que se pone alrededor. La casita queda un poco de lado: de frente, el tejado y la fachada parecen un papel liso. */
const M0 = { x: MESA.x, y: MESA.y + 0.006, z: MESA.z }, GIRO = 0.52, SUELO_CASA = { ...M0, y: M0.y + 0.001, ry: GIRO }, BRUJULA = { x: -0.27, y: MESA.y + 0.001, z: 0.8, ry: 0.4 }, SITIO_GATO = { x: 0.33, y: MESA.y, z: 0.6 }, TARJETA = { x: -0.215, y: MESA.y + 0.004, z: 0.63, ry: 0.42 };
export const SIN_TITULO = 'a mí tampoco';

/** Lo de siempre, con una palabra cambiada. Cada día toca otra. */
const DE_SIEMPRE = {
  lirio: ['Aquí la sopa es buena. Me quedo.', 'Aquí la luz es verde. Me quedo.', 'Aquí la sombra es buena. Me quedo.', 'Aquí la luz es buena. Me asomo.'],
  paciencia: ['Piedra 1, medición de hoy: tibia.', 'Piedra 1, medición de hoy: distinta.', 'Piedra 1, medición de hoy: contenta.', 'Nube 1, medición 1: igual.'],
  farolillo: ['Ya enciendo yo hasta que vengas.', 'Ya enciendo yo hasta que amanezca.', 'Ya apago yo hasta que vuelvan.', 'Ya enciendo yo hasta que me canse.'],
  vigia: ['Con novedad. Sigo mirando.', 'Sin novedad. Sigo merendando.', 'Sin novedad. Sigo sentado.', 'Sin prisa. Sigo mirando.'],
  marea: ['No puedo hablar. Vamos por los aplausos.', 'No puedo hablar. Vamos por el descanso.', 'No puedo parar. Vamos por la segunda parte.', 'No puedo hablar. Vamos por la tercera parte.'],
  cometa: ['Por fin voy despacio. Qué bien se oye.', 'Por fin voy derecho. Qué raro se ve.', 'Por fin voy despacio. Qué bien se huele.', 'Por fin voy tarde. Qué bien se ve.'],
  grulla: ['Por este lado también hay merienda.', 'Por este lado también hay gato.', 'Por este lado también hay viento.', 'Por este lado también hay lado.'],
  errante: ['¿Esto ya lo había oído? Da igual. Precioso.', '¿A ti ya te había visto? Da igual. Precioso.', '¿Esto ya lo había visto? Da gusto. Precioso.', '¿Esto ya lo había comido? Da igual. Precioso.'],
  duermevela: ['Cinco siglos más.', 'Cuatro minutos más.', 'Cinco mantas más.', 'Cinco minutos menos. No, más.'],
  linterna: ['Salgo un momento. No apaguéis.', 'Entro un momento. No merendéis.', 'Entro un rato. No apaguéis.', 'Entro un momento. No crezcáis.'],
  nana: ['Mmm, mmm, hola…', 'Mmm, mmm, miel…', 'Mmm, mmm, luna…', 'Mmm, mmm, tarde…'],
  polilla: ['Luz. Luz. Miga.', 'Luz. Hola. Luz.', 'Luz. Luz. Sombra. Luz.', 'Luz. Luz. Tú.'],
  sextante: ['Revisado. Todo cuadra, y es bonito.', 'Revisado. Todo cuadra, menos el gato.', 'Revisado. Todo cuadra, menos el martes.', 'Revisado. Casi todo cuadra. Qué bonito.'],
};
/** De qué se habla a bordo cuando ya se ha vuelto. */
export const CHARLA_DESPUES = {
  vega: ['He puesto un punto en la carta. No lleva nombre. Se ve bien igual.', 'Esta noche hay trece luces y una ventana. He contado dos veces, por gusto.', 'La galaxia de al lado se ve mejor desde que miramos hacia allí.'],
  ada: ['Hoja 991. La he archivado en la letra C. De casa.', 'Ha llegado una ficha nueva. La primera en treinta y siete ciclos. Es de Vigía-3. Pone «Novedad».', 'Perdona, estaba en el ciclo 990. Alguien plegó la última hoja y apagó la luz del archivo. La de la ventana, no.'],
  tuerca: ['La silla de la cambusa cojea. Hmpf. Así se sabe que es de alguien.', 'He medido la casita. Un palmo. Por dentro, no quiero saberlo.', 'Hmpf. ¿Tienes hambre? Pregunto.'],
  pulcro: ['¡Bip! ¡He encontrado una miga! ¡De bizcocho! ¡La he puesto en una vitrina!', '¡Bip! ¡Los que recogen antes de irse son mis favoritos!', '¡Tres pares de zapatillas! ¡Y ni una pelusa! ¡Quiero conocerlos!'],
};

export function prepara(S, { puntos, piezas, cosas, partida: P, vuelve }) {
  const d = P.d, e = P.cap('cuarto').estado, casita = crearCasita(S, { casilla: MESA.casilla, zona: 'cuarto' }), doblada = (e.casa || 0) >= 1 || d.final;
  const o = { casita, brujula: null, tarjeta: null, ocupada: false, fija: false, get puesta() { return casita.visible && !o.ocupada; } };
  if (doblada) { casita.vuelta(1).dobla(1).luz(1).en(SUELO_CASA); if (d.final ? !e.contado : P.hecho('casa', 'hoja')) casita.visible = false; } else casita.visible = false;
  // la brújula de Errante: en el estante o, si ya dijo por dónde, en la mesa hasta que se vuelva
  if (!cosas.recuerdos.errante) cosas.recuerdos.errante = crearRecuerdo(S, 'errante', { en: piezas.estante.hueco('errante'), llevar: false, zona: 'cuarto' }); o.brujula = cosas.recuerdos.errante; if (e.casa === 2 && !d.final) o.enMesa = true;
  if (o.enMesa) { o.brujula.grupo.position.set(BRUJULA.x, BRUJULA.y, BRUJULA.z); o.brujula.grupo.rotation.set(0, BRUJULA.ry, 0); }
  // la tarjeta del título, de pie delante de la casa
  if (d.final) { const w = 0.15, h = 0.062, t = d.titulo || SIN_TITULO, m = S.lamina(420, 174, (g, a, b) => { g.fillStyle = '#efe6d2'; g.fillRect(-2, -2, a + 4, b + 4); g.strokeStyle = 'rgba(91,63,160,.35)'; g.lineWidth = 2; g.strokeRect(9, 9, a - 18, b - 18); const l = parte(t, 20); manuscrito(g, l.join('\n'), a / 2, b * (l.length > 1 ? 0.45 : 0.6), b * (l.length > 1 ? 0.25 : 0.32), { mano: MANOS.limpia, ancho: a * 0.86, color: '#4a3580', alinea: 'center', ajusta: true }); }, { rugosidad: 0.94 }), papel = { tipo: 'papel', color: '#e6dcc4', rugosidad: 0.95 }, cara = g => g.translate(0, h / 2, 0).rotateX(-0.34);
    o.tarjeta = S.movil([[cara(new THREE.PlaneGeometry(w, h)), m, new THREE.Matrix4().makeTranslation(0, 0, 0.0208)], [cara(new THREE.PlaneGeometry(w, h)), papel, new THREE.Matrix4().makeRotationY(PI).setPosition(0, 0, -0.0208)], [new THREE.BoxGeometry(w, 0.0012, 0.0018), papel, new THREE.Matrix4().makeTranslation(0, h * Math.cos(0.34), 0)]], null, { en: TARJETA, choca: false, zona: 'cuarto', id: 'tarjeta' }); if (!e.contado) o.tarjeta.visible = false; }
  void puntos; void vuelve; return o;
}
/** Un texto en una línea o en dos, cortado por donde menos se note. */
function parte(t, tope) { if (t.length <= tope) return [t]; let m = -1; for (let i = 0; i < t.length; i++) if (t[i] === ' ' && (m < 0 || Math.abs(i - t.length / 2) < Math.abs(m - t.length / 2))) m = i; return m < 0 ? [t] : [t.slice(0, m), t.slice(m + 1)]; }

/** Lo que falte por pasar. `ctx`: { luz, nana, hangar, lanza, pinta } del cuarto. Devuelve verdadero si la historia ya va camino del hangar. */
export async function sigue(C, ctx) {
  const { S, M, piezas, cosas, gato, partida: P } = C, { luz, nana, hangar, lanza, pinta } = ctx, { vega, ada } = cosas, d = P.d, e = P.cap('cuarto').estado, U = cosas.ultima, { casita, brujula } = U, mesa = V(M0.x, M0.y + 0.03, M0.z), papel = (f = 0.05, hz = 2200, dura = 0.16) => S.sonido.ruido({ hz, a: hz * 1.5, q: 0.7, dura, fuerza: f, en: mesa, ataque: 0.02 });
  U.ocupada = true;
  if (d.final) { if (!e.contado) await vuelta(); } else { if (!e.casa) await dobla(); if (e.casa === 1) await rumbo(); }
  U.ocupada = false; return;

  /** Los trece papeles, del revés, saben doblarse solos. */
  async function dobla() {
    const gira = C.alDecir; await C.espera(0.6); C.mira(mesa, 1); for (const h of [vega, ada]) h.mirar(mesa.x, mesa.y, mesa.z);
    await C.charla([['ada', 'Ya están los trece.'], ['vega', 'No casan con ninguna carta. Los he girado. Los he puesto a contraluz.'], ['tuerca', 'Ahí hay un fregadero. Hmpf. Lo llevo diciendo desde el quinto.'], ['ada', 'Queda una cosa por probar. La dice el papel de Grulla.'], ['ada', '«Por este lado no se llega. Por el otro, sí.»']]);
    C.rumbo('Dale la vuelta a la hoja.'); C.pistas([[24, 'sputnik', 'Mrrp. «Las cosas buenas siempre están debajo.»'], [60, 'vega', 'Es la mesa redonda. Los papeles, todos a la vez.']]);
    await C.toque({ id: 'vuelta', en: V(M0.x, M0.y, M0.z), texto: 'Darle la vuelta a la hoja', radio: 1.7, tol: 0.6 }); C.rumbo(null); C.pistas(null); C.alDecir = null; 
    await C.charla([async () => {
      // la hoja de la mesa pasa a ser esta, en el mismo sitio
      casita.vuelta(0).dobla(0).luz(0); casita.visible = true; const c = MESA.casilla, pon = (y, z) => casita.en({ x: M0.x, y: M0.y + y, z: M0.z + z }); pon(0, c); piezas.hoja.pon([]); C.mira(V(M0.x, M0.y + 0.1, M0.z), 0.7); S.campo(M.camara.aspect < 1 ? 66 : 48, 1.6); papel(0.09, 1500, 0.3); S.sonido.golpe({ tipo: 'tela', en: mesa, fuerza: 0.4 });
      await C.anima(1.7, k => { casita.vuelta(k); pon(0.34 * Math.sin(k * PI) + 0.001 * k, c * (1 - 2 * k)); }); papel(0.07, 900, 0.2); await C.espera(0.8);
    }, ['ada', 'Por aquí está en blanco.'], 1.1, async () => {
      luz('lampara', 0.34, 2.4); luz('estante', 0.3, 2.4); nana.fuerza(1.25, 2); await C.espera(0.9); gato.enPie(); gato.mira(mesa);
      casita.sonidos(id => { papel(0.1, 1300 + Math.random() * 1500, 0.12); S.sonido.golpe({ tipo: 'tela', en: mesa, fuerza: 0.32, hz: 1.4 }); S.sonido.campana({ hz: { suelo: 880, fachada: 440, atras: 523.25, izq: 659.25, der: 880, delante: 1046.5, detras: 1318.5, porche: 1760 }[id], dura: 2.2, fuerza: 0.045, en: mesa, retraso: 0.04 }); });
      // el primer doblez tiembla antes de decidirse
      await C.anima(1.1, k => casita.dobla(0.045 * Math.sin(k * PI) * (0.6 + 0.4 * Math.sin(k * 26))), x => x); papel(0.05); await C.espera(0.5);
      const pon = k => casita.en({ x: M0.x, y: SUELO_CASA.y, z: M0.z - MESA.casilla * (1 - suave(k)) }); await C.anima(7.6, k => { casita.dobla(k); pon(k); }, x => x); casita.sonidos(null); await C.espera(1);
      // y alguien da la luz
      S.sonido.golpe({ tipo: 'metal', en: mesa, fuerza: 0.12, hz: 3.4 }); await C.anima(0.12, k => casita.luz(0.7 * k)); await C.anima(0.1, k => casita.luz(0.7 - 0.5 * k)); await C.anima(0.9, k => casita.luz(0.2 + 0.8 * k)); e.casa = 1; P.guarda(); await C.espera(0.7);
      // se acomoda, un poco de lado, y así se le ve el tejado
      papel(0.05, 1500, 0.3); await C.anima(1.5, k => casita.en({ ...SUELO_CASA, ry: GIRO * suave(k) }), x => x); await C.espera(0.8);
    }, ['ada', 'Hoja 991.'], ['ada', 'No es un mapa. Es una casa.'], ['tuerca', 'Hmpf. El fregadero quedaba ahí. Lo dije.'], 0.6, ['vega', 'No tiene sitio en la carta.'], ['vega', 'Tiene ventana.'], 0.8]);
    C.alDecir = gira; S.campo(null, 1.4); for (const h of [vega, ada]) h.mirar(null); luz('lampara', 0.75, 2.5); luz('estante', 0.85, 2.5); nana.fuerza(0.8, 3);
  }

  /** Una brújula que solo acierta cuando no la mira nadie. */
  async function rumbo() {
    const h = piezas.estante.hueco('errante'), gira = C.alDecir; await C.espera(0.8);
    await C.charla([['vega', 'Falta el rumbo. Sin carta, solo se me ocurre una cosa. Y no es seria.'], ['ada', 'La brújula de Errante.'], ['vega', 'Esa.']]);
    C.rumbo('Coge la brújula de Errante del estante.'); C.pistas([[26, 'ada', 'En el estante de la pared. Es la redonda. La que no para.']]); brujula.usar.activo = false; await C.toque({ id: 'brujula', en: V(h.x, h.y + 0.03, h.z), texto: 'Coger la brújula', radio: 1.7, tol: 0.4, atraves: true }); S.sonido.golpe({ tipo: 'tela', fuerza: 0.6 }); brujula.grupo.visible = false;
    C.rumbo('Déjala en la mesa, junto a la casita.'); C.pistas(null); await C.toque({ id: 'dejar-brujula', en: V(M0.x, M0.y, M0.z), texto: 'Dejar la brújula', radio: 1.7, tol: 0.6 }); C.rumbo(null); brujula.grupo.scale.setScalar(1);
    await C.charla([async () => { await lanza(brujula.grupo, BRUJULA, 1.1, 1.2); S.sonido.golpe({ tipo: 'madera', en: BRUJULA, fuerza: 0.4, hz: 1.8 }); C.mira(BRUJULA, 0.8); gato.enPie(); gato.ve([{ x: 0.98, y: 0, z: 0.62 }], { v: 0.9 }); await C.espera(1.2); }, ['tuerca', 'Da vueltas. Pues como siempre.'], ['ada', 'Lo pone en su ficha: «Da vueltas. Cuando nadie la mira, no.»'], ['vega', 'Entonces, que nadie la mire.']]);
    // Vega y Ada predican con el ejemplo
    const de0 = [vega, ada].map(x => x.raiz.rotation.y); for (const x of [vega, ada]) x.mirar(null); C.aparte(() => C.anima(1.3, k => { [vega, ada].forEach((x, i) => { x.raiz.rotation.y = de0[i] + (i ? -1 : 1) * 2.3 * k; }); })); C.aparte(async () => { await C.vivo(gato.salta(SITIO_GATO, { alto: 0.5 })); gato.sienta(); gato.mira(BRUJULA); });
    C.rumbo('Date la vuelta y no mires la brújula.'); C.pistas([[14, 'tuerca', 'Yo no miro. Estoy tres pisos más abajo.'], [34, 'sputnik', 'Mau. «Así no. Tú también. Mira la puerta.»']]);
    let tic = 0; brujula.aguja.hacia = -2.2; brujula.aguja.alTic = () => S.sonido.golpe({ tipo: 'metal', en: BRUJULA, fuerza: 0.05 + 0.03 * (tic++ % 2), hz: 4.4 }); await C.hasta(() => brujula.aguja.quieta > 2.1); C.rumbo(null); C.pistas(null); C.alDecir = null; S.sonido.golpe({ tipo: 'metal', en: BRUJULA, fuerza: 0.16, hz: 3 });
    await C.charla([0.9, ['sputnik', 'Mrrau. «Ya. Se ha parado.»'], ['vega', '¿Hacia dónde?'], ['sputnik', 'Mau. «Hacia donde huele.»'], ['ada', '¿A qué?'], ['sputnik', 'Mrrp. «A bizcocho.»'], 0.7, ['vega', 'Eso no es un rumbo.'], 1.1, ['vega', 'Lo anoto.']]);
    e.casa = 2; d.actual = 'casa'; U.enMesa = true; brujula.usar.activo = true; P.guarda(); C.aparte(() => C.anima(1.1, k => { [vega, ada].forEach((x, i) => { x.raiz.rotation.y = de0[i] + (i ? -1 : 1) * 2.3 * (1 - k); }); })); C.alDecir = gira; luz('lampara', 1, 2); luz('estante', 1, 2); await C.espera(0.9);
    await C.charla([['tuerca', 'He puesto servilletas en la Libélula. Por si acaso.'], ['pulcro', '¡Bip! ¡Límpiate las botas antes de entrar! ¡Es una casa!'], ['vega', 'La radio no llega a donde no hay carta. Luego me lo cuentas.']]);
    if (await C.elige('vega', '¿Bajamos al hangar?', ['Vamos', 'Un momento']) === 0) await hangar('casa');
  }

  /** De vuelta. La hoja de verdad se ha quedado allí; esta la ha hecho Grulla. */
  async function vuelta() {
    const gira = C.alDecir, t = d.titulo; M.enCharla = true; await C.espera(0.5); C.mira(mesa, 0.8); await C.espera(0.4); casita.visible = true; const c = M.camara, a = c.position.clone().addScaledVector(M.capitan.mira, 0.55), q = V(), b = V(SUELO_CASA.x, SUELO_CASA.y, SUELO_CASA.z); a.y -= 0.24; S.sonido.golpe({ tipo: 'tela', en: mesa, fuerza: 0.4 });
    await C.anima(1.9, k => { const s = suave(k); q.lerpVectors(a, b, s); q.y += Math.sin(PI * s) * 0.12; casita.en({ x: q.x, y: q.y, z: q.z, ry: GIRO + (1 - s) * 1.4 }); }); papel(0.05, 1700); await C.espera(0.3); U.tarjeta.visible = true; const y0 = TARJETA.y; await C.anima(0.7, k => { U.tarjeta.position.set(TARJETA.x, y0 + 0.16 * (1 - k), TARJETA.z); }); S.sonido.campana({ hz: 1318.5, dura: 1.8, fuerza: 0.05, en: mesa }); await C.espera(0.9); M.enCharla = false;
    await C.charla([['vega', 'Se fue la radio nada más pasar la tercera estrella. ¿Estaban?']]); const r = await C.elige('vega', 'Los de la casa. ¿Estaban?', ['Habían salido un momento', 'Las zapatillas, sí']);
    await C.charla([['vega', r ? 'Las zapatillas cuentan.' : 'Un momento. Eso son ochocientos ciclos, o mil.'], ['vega', 'Habrán ido a ver si la galaxia de al lado tiene luz. Es lo que yo decía.'], ['ada', '¿Y la ventana, siempre encendida? Viven dentro de la luz. Es lo que decía yo.'], ['tuerca', 'Zapatillas tibias. No se han ido. Hmpf. Lo digo desde el primer día.'], ['pulcro', '¡Bip! ¿¡Y las migas!? ¿¡Quién ha recogido las migas!?'], 0.5, ['sputnik', 'Mrrau. «Yo no he visto nada. Estaba en la zapatilla.»']]);
    C.mira(TARJETA, 0.9); await C.espera(0.7); await C.charla(t ? [['ada', `«${t}».`, { gesto: 'duda' }], ['ada', 'Mil ciclos con el hueco en blanco. Ya era hora de que alguien lo escribiera.']] : [['ada', '«A mí tampoco».', { gesto: 'duda' }], ['ada', 'Mil ciclos buscándole título. Pues se queda ese. Me gusta.']]);
    C.alDecir = gira; await C.charla([['ada', 'Lo archivo en la letra C. De casa.'], ['vega', 'Las trece han vuelto a su aire. Pero ahora, si tocas la campana, contestan.'], 0.9, ['tuerca', 'He puesto una silla más en la cambusa.'], 0.7, ['tuerca', 'Por si acaso. Hmpf.']]); e.contado = 1; P.guarda(); pinta(); await C.espera(0.8);
    // lo último que se ve: la mesa a media luz, la casa encendida y su nombre
    C.mira(V(M0.x - 0.03, M0.y + (M.hud.raiz.clientHeight < 480 ? 0.55 : 0.1), M0.z), 1.5); luz('lampara', 0.4, 2.6); luz('estante', 0.45, 2.6); nana.fuerza(1.3, 2); C.aparte(async () => { await C.espera(12); luz('lampara', 1, 4); luz('estante', 1, 4); nana.fuerza(0.8, 4); }); await C.espera(1.4); C.lugar(t || 'A mí tampoco', 'Las trece sondas · fin', 9000); S.sonido.campana({ hz: 880, dura: 4, fuerza: 0.06, en: mesa, retraso: 1.8 }); S.sonido.campana({ hz: 1046.5, dura: 4, fuerza: 0.06, en: mesa, retraso: 0.9 }); S.sonido.campana({ hz: 1318.5, dura: 4, fuerza: 0.06, en: mesa }); await C.espera(5.5);
  }
}

/** Tres notas, un silencio, y contestan unas cuantas: las mismas todo el día, y mañana otra cosa. */
export async function contestan(C, vez, { suena = null } = {}) {
  const dia = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5), r = C.S.azar(`campana${dia}`), l = SALIDA.map(id => [r(), id]).sort((a, b) => a[0] - b[0]).map(x => x[1]), n = 4, de = (vez * n) % l.length, hoy = Array.from({ length: n }, (_, i) => l[(de + i) % l.length]);
  await C.radio(hoy.flatMap(id => [() => { suena?.(id); }, [id, DE_SIEMPRE[id][(dia + SALIDA.indexOf(id)) % DE_SIEMPRE[id].length]]]));
}

/** Mirar la casita de cerca: la hoja, el título si lo hay y, si ya se ha estado, volver. */
export async function mira(C, { hangar }) {
  const d = C.partida.d, t = d.titulo; await C.lee({ titulo: d.final ? t || 'A mí tampoco' : 'Hoja 991', dibujo: dibujaHoja({ ancho: 420 }), texto: d.final ? 'La ha hecho Grulla. Por este lado se ve cómo se dobla. Por el otro, vive alguien.' : 'Por un lado es esto. Por el otro, una casa con la luz dada.', boton: 'Dejarla' });
  if (!d.final) return; if (await C.elige('sputnik', 'Mrrau. «¿Vamos? Me he dejado una zapatilla a medias.»', ['Vamos', 'Hoy no']) === 0) await hangar('casa');
}
