// 05-polilla.js · «Luz. Luz. Luz.» Lumen, el faro que gira. El revés del capítulo 1: allí hacía falta encender; aquí, hacer sombra. Con la grande dada, las pequeñas no se ven.
import * as THREE from 'three';
import { crearSonda } from '../personajes/sondas.js';
import { ponerGato } from '../personajes/gato.js';
import { crearRecuerdo } from '../historia/recuerdos.js';
import { TORRE } from '../sitios/faro.js';
import { PLAT, BITACORA, puntoSendero } from '../sitios/lumen.js';

const TAU = Math.PI * 2, PASO = TAU / 14, H = TORRE.fuste, HZ = [1318.5, 1046.5, 880], lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), giro = a => Math.atan2(Math.sin(a), Math.cos(a)), NUM = [null, 'una', 'dos', 'tres', 'cuatro', 'cinco'];
/** Hacia el sendero. De las cuatro veces por vuelta que Polilla se cruza con la luz, una cae justo ahí: por eso su sombra pasa por encima del que llega. */
const RUMBO = Math.atan2(21.6, 30.2);
/** La última cuenta: «Noventa y ocho. Noventa y nueve. Cien.» Con otra cantidad, en cifras. */
const cuenta = n => n === 100 ? ['Noventa y ocho. Noventa y nueve. Cien.', 'Cien', 'cien'] : [`${n - 2}. ${n - 1}. ${n}.`, `${n}`, `${n}`];

/** Cómo vuela: en ronda alrededor de la linterna, detrás de la luz del capitán, alrededor del farol o posada en la barandilla. */
function crearVuelo(S, sonda, piezas) {
  const L = piezas.faro.lampara, w = piezas.w, psi = 2 * RUMBO - piezas.angulo(0), p = sonda.raiz.position, R = sonda.raiz.rotation, T = new THREE.Vector3(), a = new THREE.Vector3(), { persianas, farol, tapa, centro, a0 } = piezas, az = S.azar('vuelo'); R.order = 'YXZ';
  /** manda: a la fuerza ('ronda', 'posada', 'quinta', 'alterna'); con null decide ella, según la luz que tenga más cerca. */
  const v = { manda: null, modo: 'ronda', agit: 0, llega: 0, sombra: -99, rebota: 0, quinta: 4, mira: 'mar', callada: false }; let th = psi - w * S.tiempo(), r = 9, y = L.y - 0.35, om = -w, dir = -1, fi = 0, q0 = 0, tAla = 0, susto = 0, parada = 0, anda = 0, lado = 0;
  v.susto = () => { susto = 2.8; sonda.gesto('susto'); };
  v.enSombra = () => { const c = S.capitan.pos, d = Math.hypot(c.x, c.z); if (c.y < H - 0.5 || d < 1.9) return false; const i = ((Math.atan2(c.x, c.z) - a0) % TAU + TAU) % TAU / PASO; return i < 5 && persianas[i | 0].k > 1.2; };
  v.coloca = m => { v.manda = v.modo = m; const b = m === 'posada' ? centro(2) + 0.2 : centro(v.quinta) + 0.12; if (m === 'posada' || m === 'quinta') { th = b; r = TORRE.galeria - 0.08; y = H + 1.055; p.set(Math.sin(th) * r, y, Math.cos(th) * r); } };
  const oscuro = () => { let i = 9, j = -1; for (const x of persianas) if (x.k > 1) { i = Math.min(i, x.i); j = Math.max(j, x.i); } return j - i < 2 ? null : [a0 + i * PASO, a0 + (j + 1) * PASO]; };
  const cruza = t => {
    if (piezas.deja(th) < 0.5) return; const i = ((Math.round((th - RUMBO) / (TAU / 4)) % 4) + 4) % 4, c = S.capitan.pos, dc = Math.hypot(c.x, c.z);
    if (i !== 2 && !v.callada) S.sonido.tono({ hz: 930, a: 790, dura: 0.17, forma: 'triangle', fuerza: 0.1, en: p.clone(), alcance: 130, eco: 0.4 });
    if (dc > 24 && c.y < 4 && Math.abs(giro(th - Math.atan2(c.x, c.z))) < 0.24) { v.sombra = t; S.sonido.ruido({ hz: 190, q: 0.6, dura: 0.8, ataque: 0.2, fuerza: 0.22 }); }
  };
  S.cada(dt => {
    const t = S.tiempo(), cam = S.camara?.position || a.set(0, 0, 0); let modo = v.manda || (S.linterna() && v.enSombra() ? 'linterna' : farol.luz > 0.01 && persianas[2].k > 1 ? 'farol' : 'ronda'); if (modo !== v.modo) { v.modo = modo; v.llega = 0; } susto = Math.max(0, susto - dt);
    if (modo === 'alterna') { if (parada > 0) { parada -= dt; anda = 0; modo = 'quinta'; } else { anda += Math.abs(om) * dt; if (anda > TAU - 0.5 && Math.abs(giro(th - centro(v.quinta))) < 0.35) parada = 9; } }
    const x0 = p.x, y0 = p.y, z0 = p.z; let quieta = false;
    if (modo === 'ronda' || modo === 'alterna') {
      const s = modo === 'ronda' ? oscuro() : null; let quiere = -w;
      if (s) { const m = (s[0] + s[1]) / 2, u = giro(th - m), k = (s[1] - s[0]) / 2 + 0.12; if (Math.abs(u) < k + 0.3 && dir !== Math.sign(u)) { dir = Math.sign(u) || 1; v.rebota++; } quiere = dir * w * (Math.abs(u) < k ? 1.7 : 1); } else { dir = -1; if (modo === 'ronda') quiere += lim(giro(psi - w * t - th) * 1.2, -0.7, 0.7); }
      om += (quiere - om) * (1 - Math.exp(-dt * 3.2)); th += om * dt; r += lim((9 - r) * (1 - Math.exp(-dt * 1.6)), -5 * dt, 5 * dt); y += (L.y - 0.35 + 0.3 * Math.sin(t * 1.9) - y) * (1 - Math.exp(-dt * 2));
    } else {
      let K = 2.6; const b = centro(2);
      if (modo === 'linterna') { T.copy(cam).addScaledVector(S.capitan.mira, 2.3); T.y -= 0.42; const d = Math.hypot(T.x, T.z), k = Math.max(1, 3.3 / Math.max(d, 0.1)); T.set(T.x * k + Math.sin(t * 2.3) * 0.13, lim(T.y, H - 0.2, H + 3.4) + Math.sin(t * 3.1) * 0.09, T.z * k + Math.cos(t * 1.9) * 0.13); K = v.llega > 0.3 ? 3.6 : 2.2; }
      else if (modo === 'farol') { fi += dt * (2 + 2.8 * v.agit); const ro = 0.42 + 1.45 * farol.luz, e = 2.98 + ro * (0.52 + 0.5 * Math.sin(fi)) + (susto > 0 ? 2.6 * Math.min(1, susto) : 0), l = Math.cos(fi) * ro * 1.15; T.set(Math.sin(b) * e + Math.cos(b) * l, farol.foco.y - 0.34 + 0.26 * ro * Math.sin(fi * 2 + 0.6), Math.cos(b) * e - Math.sin(b) * l); K = v.llega > 0.3 ? 9 : 2.6; }
      else { const c = modo === 'quinta' ? centro(v.quinta) + 0.12 : b + 0.2; T.set(Math.sin(c) * (TORRE.galeria - 0.08), H + 1.055, Math.cos(c) * (TORRE.galeria - 0.08)); quieta = true; K = 2.4; }
      const k = 1 - Math.exp(-dt * K), rT = Math.hypot(T.x, T.z), d = giro(Math.atan2(T.x, T.z) - th); th += lim(d * k, -8.5 * dt / Math.max(r, 2.6), 8.5 * dt / Math.max(r, 2.6)); r += lim((rT - r) * k, -6 * dt, 6 * dt); y += lim((T.y - y) * k, -4 * dt, 4 * dt); om = -w;
      const lejos = Math.hypot(Math.sin(th) * r - T.x, y - T.y, Math.cos(th) * r - T.z); v.llega = lejos < 0.75 ? v.llega + dt : Math.max(0, v.llega - dt * 2); quieta &&= lejos < 0.12;
    }
    p.set(Math.sin(th) * r, y, Math.cos(th) * r); const vx = (p.x - x0) / Math.max(dt, 1e-3), vz = (p.z - z0) / Math.max(dt, 1e-3), vel = Math.min(12, Math.hypot(vx, vz)); void y0;
    let yaw = vel > 1.1 ? Math.atan2(vx, vz) : modo === 'linterna' || (quieta && v.mira === 'capitan') ? Math.atan2(cam.x - p.x, cam.z - p.z) : modo === 'farol' ? Math.atan2(farol.foco.x - p.x, farol.foco.z - p.z) : th; const gira = giro(yaw - R.y); R.y += gira * (1 - Math.exp(-dt * (quieta ? 3 : 7)));
    R.x += (lim(vel / 9) * 0.55 - R.x) * (1 - Math.exp(-dt * 5)); lado += (lim(gira, -0.6, 0.6) * (quieta ? 0 : -0.6) - lado) * (1 - Math.exp(-dt * 4)); R.z = lado;
    sonda.vuela = quieta ? 0 : 1; sonda.alas = quieta ? 0.22 + 0.1 * Math.sin(t * 0.8) : 0.72; tapa.x = p.x; tapa.y = p.y + 0.38; tapa.z = p.z; tapa.ala = quieta ? 0.3 : 0.5 + 0.5 * Math.abs(Math.sin(t * 13)); tapa.k = r > 3.4 ? 1 : 0;
    const q = giro(2 * (th - piezas.angulo(t))) / 2; if (q0 && Math.sign(q) !== Math.sign(q0) && Math.abs(q) < 0.7 && r > 6) cruza(t); q0 = q;
    tAla += dt; if (!quieta && tAla > 0.12 && cam.distanceToSquared(p) < 60) { tAla = 0; S.sonido.ruido({ hz: 380 + az() * 160, q: 0.8, dura: 0.08, fuerza: 0.055, en: p.clone(), alcance: 9 }); }
  });
  return v;
}

export const capitulo = {
  id: 'polilla', n: 5, titulo: 'Luz. Luz. Luz.', sonda: 'polilla', recuerdo: 'polilla',
  senal: { texto: 'Luz. Luz. Luz.', dial: 0.9 },
  mundo: { nombre: 'Lumen', donde: 'Lirael · El Faro de la Bitácora', aspecto: { a: '#5a5470', b: '#a89fc4', c: '#fbf7ff', hielo: 0.9, nubes: 0.12, anillo: '#fbf7ff', aire: '#d9ccf2', relieve: 0.35 } },
  sitio: () => import('../sitios/lumen.js'), luz: new URL('../sitios/lumen.luz.json', import.meta.url).href,

  // ——— a bordo ———
  async pista(C) {
    const luz = i => () => { C.S.sonido.tono({ hz: 930, a: 790, dura: 0.17, forma: 'triangle', fuerza: i ? 0.05 : 0 }); };
    await C.charla([
      ['ada', 'Polilla. Ciclo 210. Su última señal dice lo mismo que la primera.'], luz(1), 0.45, luz(1), 0.45, luz(1), 0.9,
      ['vega', 'Esta no hace falta buscarla. Está en Lumen, a nueve metros de la linterna del faro. Pasamos por delante en cada ruta.', { gesto: 'saludo' }],
      ['tuerca', '¿Y nunca le habéis dicho nada?'], ['vega', 'Siempre parecía ocupada.'],
      ['pulcro', '¡Bip! ¡Lumen! ¡El del cristal limpio! ¡Tome mi paño! ¡El de los domingos! ¡Pregunte quién lo limpia!'],
    ]);
  },
  viaje: { charla: [
    ['vega', 'Lumen es tan pálida que parece una luna. Suele ser la última escala antes de volver.'],
    ['pulcro', '¡He contado los destellos! ¡Uno cada 3,65 segundos! ¡Qué puntualidad!'],
    ['sputnik', 'Mrrau. «Un punto de luz que se mueve. Contad conmigo.»'],
    ['tuerca', 'Dos haces, una vuelta cada 7,3. Hmpf. Y ni un chirrido en mil años. Quiero conocer al del aceite.'],
  ] },

  // ——— lo que el capítulo pone en el sitio ———
  preparar(S, { puntos, piezas }) {
    const s = puntos.sonda, sonda = crearSonda(S, 'polilla', { en: { x: s.x, y: s.y, z: s.z }, zona: '', choca: false }), vuelo = crearVuelo(S, sonda, piezas), P = PLAT;
    const gato = ponerGato(S, { en: { x: P.x - 3.2, y: P.y, z: P.z - 1.4, ry: -2.4 }, zona: '' }), c = piezas.faro.en(piezas.centro(4), 2.5, H + 0.02), recuerdo = crearRecuerdo(S, 'polilla', { en: { x: c.x, y: c.y, z: c.z }, zona: '', oculto: true });
    return { sonda, gato, recuerdo, vuelo };
  },

  // ——— en Lumen ———
  async jugar(C) {
    const { S, M, sonda, gato, puntos, piezas } = C, { vuelo } = C.cosas, F = piezas.faro, L = F.lampara, { persianas, farol, luces, centro } = piezas, tactil = M.tactil, B = BITACORA.cuantas, [ultimas, Cien, cien] = cuenta(B), alto = { medio: 'desde lo alto' }, cerca = { medio: 'aquí mismo' };
    const viento = S.sonido.fondo({ tipo: 'viento', fuerza: 0.3 }), zumba = S.sonido.fondo({ tipo: 'faro', fuerza: 0.34, en: { x: 0, y: L.y, z: 0 }, alcance: 26 }), rueda = S.sonido.fondo({ tipo: 'maquina', fuerza: 0.12, en: { x: 0, y: H + 0.4, z: 0 }, alcance: 9 }); S.sonido.fondo({ tipo: 'hielo', fuerza: 0.16 });
    const dia = { raiz: 110, compas: 7.3, brillo: 980, fuerza: 0.34, densidad: 1.1, acordes: [[-12, 0, 7, 16], [-5, 4, 11, 14], [-3, 4, 9, 16], [-7, 5, 9, 12]] }, noche = { raiz: 110, compas: 14.6, brillo: 620, fuerza: 0.4, densidad: 1.5, acordes: [[-12, 0, 7, 11], [-7, 0, 5, 9], [-3, 4, 7, 12], [-5, 2, 7, 14]] };
    const cinta = i => persianas[i].punto, bajas = () => persianas.filter(p => p.meta).length; C.musica(C.partida.hecho('polilla', 'cien') ? noche : dia); sonda.mirar(null); gato.sigue(true);
    /** Una persiana que baja de golpe, lama a lama, o que sube a tirones de cinta. */
    const baja = async (i, seg = 1.15) => { const p = persianas[i], en = p.centro; p.meta = 2; let n = 0; S.sonido.golpe({ tipo: 'madera', en, fuerza: 0.35, hz: 1.6 }); await C.anima(seg, k => { const q = k < 0.72 ? Math.pow(k / 0.72, 1.7) : 1 + (k - 0.72) / 0.28; p.pon(q); const m = q * 15 | 0; if (m > n) { n = m; S.sonido.golpe({ tipo: 'madera', en, fuerza: 0.13 + 0.05 * Math.min(1, q), hz: 2.1 + (m % 3) * 0.17 }); } }, k => k); S.sonido.golpe({ tipo: 'metal', en, fuerza: 0.3, hz: 0.8 }); };
    const sube = async (i, seg = 1.5) => { const p = persianas[i], en = p.centro; p.meta = 0; let n = 0; await C.anima(seg, k => { const e = k * 4, t = (Math.floor(e) + Math.min(1, (e % 1) * 1.6)) / 4; p.pon(2 * (1 - (k >= 1 ? 1 : t))); const m = k * 13 | 0; if (m > n) { n = m; S.sonido.golpe({ tipo: 'madera', en, fuerza: 0.14, hz: 1.8 + (m % 2) * 0.2 }); } }, k => k); S.sonido.golpe({ tipo: 'metal', en, fuerza: 0.25, hz: 1.4 }); };
    const dejo = i => { persianas[i].meta = 2; persianas[i].pon(2); }, /** En el balcón, mirando hacia fuera o a lo que se diga. */ balcon = (a, r = 2.45, mira = null) => () => { const p = F.en(a, r, H + 0.05); return { x: p.x, y: p.y, z: p.z, yaw: a + Math.PI, pitch: -0.05, mira }; }, /** Ante la primera cinta de la que aún hay que tirar. */ anteCinta = queda => { const p = persianas.find(queda) || persianas[4]; return balcon(centro(p.i) + 0.5, 2.5, p.punto)(); };
    C.usa({ id: 'vaso', en: puntos.vaso, texto: 'Mirar el vasito', radio: 2.4, tol: 0.6, async hacer(_, n) { if (luces.tope < 1) return C.aviso(n ? 'Sigue encendida. Tiene toda la paciencia del mundo.' : 'Un vasito con una luz dentro. Con tanta luz alrededor, apenas se nota.'); await C.radio(n ? [['vega', 'Dieciséis años encendida. Y los que le quedan.']] : [() => C.aviso('Lleva una etiqueta: 2010.059.'), 1.2, ['ada', 'Veintiocho de febrero de 2010. Es la primera anotación. Sigue encendida.']]); } });

    /** Lo que se puede tocar por el camino, y que sigue ahí para quien vuelve otro día. */
    const dedos = () => {
      const D = [['Ni una mota.', ['pulcro', '¡Bip! ¿Ni una? ¡Imposible! ¡Pruebe más arriba!']], ['Ni una mota. Otra vez.', ['pulcro', '¡Dos sitios! ¡Cero motas! ¡Eso no lo hace el viento!']], ['El dedo sale más limpio de lo que entró.', ['pulcro', '…¡Bip! ¡Quiero conocer a quien sea!']]], van = C.estado.dedos ||= [];
      puntos.dedo.forEach((p, i) => { if (van.includes(i)) return; const u = C.usa({ id: 'dedo' + i, en: p, texto: 'Pasar el dedo', radio: 1.7, tol: 0.34, hacer() { u.activo = false; const [a, b] = D[van.length]; van.push(i); C.guarda(); S.sonido.ruido({ hz: 2600, a: 3800, q: 5, dura: 0.22, fuerza: 0.06, en: p }); C.aviso(a); C.aparte(() => C.radio([0.5, b])); } }); });
    }, enLaSala = () => {
      C.cosas.humedo = C.usa({ id: 'pano', en: puntos.pano, texto: 'Mirar el paño', radio: 1.7, tol: 0.4, cuando: () => !C.estado.pano, hacer(_, n) { C.aviso(n ? 'Sigue húmedo.' : 'Un paño doblado en cuatro. Está húmedo.'); if (!n) C.aparte(() => C.radio([1, ['pulcro', '¡Bip! ¿De qué marca es ese paño?']])); } });
      C.usa({ id: 'apagar', en: { x: 0, y: H + 0.62, z: 0 }, texto: 'Buscar cómo apagarlo', radio: 1.95, tol: 0.42, atraves: true, cuando: () => Math.hypot(S.capitan.pos.x, S.capitan.pos.z) < 1.98, async hacer(_, n) { S.sonido.golpe({ tipo: 'metal', fuerza: 0.4, en: { x: 0, y: H + 0.6, z: 0 } }); await C.radio([n ? ['vega', 'No tiene interruptor. Nunca le ha hecho falta.'] : ['tuerca', 'Ni se te ocurra. Hay gente por ahí que todavía no sabe que se ha perdido.']]); } });
    };

    // 1 · el sendero, con dos haces dando vueltas por encima
    await C.paso('sendero', async () => {
      C.rumbo('Sube por el hielo barrido hasta el faro.'); C.pistas([[80, 'vega', 'El camino está barrido. Empieza al borde de la plataforma, mirando al faro.'], [170, 'ada', 'Mil ciclos, y alguien sigue barriendo este camino. Aprovéchalo.']]);
      C.deCamino([
        { tras: 4.5, di: [['sonda', 'Luz.', alto], ['sonda', 'Luz.', alto], ['sonda', 'Luz.', alto], 1.7, ['ada', 'Se cruza con la luz cuatro veces por vuelta. Dice tres. La cuarta se la calla.'], ['vega', 'Tres notas y un silencio. Lo lleva aprendido de la luz.']] },
        { cuando: () => S.tiempo() - vuelo.sombra < 1.5 && Math.hypot(S.capitan.pos.x - PLAT.x, S.capitan.pos.z - PLAT.z) > 11, di: [['tuerca', 'Eso que te acaba de pasar por encima no era un pájaro.']] },
        { cerca: puntoSendero(0.52), radio: 6, alto: 9, di: [['vega', 'Dicen que quien se pierde acaba viendo este faro. Por eso no se apaga nunca.']] },
        { cerca: puntoSendero(0.8), radio: 5, alto: 9, di: [['ada', 'Qué raro. Al pie del faro no llega la luz del faro.']] },
      ]);
      await C.cerca('puerta', 2.6);
    });

    // 2 · la escalera, encendida y limpia
    await C.paso('subida', async () => {
      C.rumbo('Sube hasta la lámpara.'); dedos();
      C.deCamino([{ cerca: { x: 0, y: 0.5, z: 0 }, radio: 2.2, alto: 2, tras: 0.8, di: [['pulcro', '¡Bip! ¡Está dentro! ¡Pase el dedo por algo! ¡Por donde sea! ¡Y dígame!']] }, { cuando: () => S.capitan.pos.y > 7.4, di: [['ada', 'En este faro no falta ni una bombilla. En el otro no quedaba más que una.']] }]);
      await C.zona('sala');
    }, { hecho: dedos, en: { x: 0.2, y: 0, z: 1.5, yaw: 0 } });

    // 3 · a nueve metros, y no oye
    await C.paso('llamar', async () => {
      C.rumbo('Sal al balcón y llama a Polilla.'); C.deCamino([{ tras: 1, di: [['ada', 'Ahí va. A nueve metros, una vuelta por compás. Y al revés que la luz.']] }]); C.pistas([[35, 'vega', 'Falta un cristal. Por ahí se sale al balcón.']]);
      enLaSala(); const s = F.en(F.sale, TORRE.galeria - 0.08, H + 1.25); await C.toque({ id: 'llamar', en: s, texto: 'Llamar a Polilla', radio: 1.9, tol: 0.85, atraves: true, cuando: () => Math.hypot(S.capitan.pos.x, S.capitan.pos.z) > 1.75 }); C.rumbo(null);
      await C.radio([['sonda', 'Luz.', alto], 0.8, ['tuerca', 'Con esa bombilla al lado, a ti ni te oye.'], ['vega', 'La grande no se apaga. Pero puede haber un sitio adonde no llegue.']]);
    }, { hecho: enLaSala, en: () => { const p = F.en(F.sale - 0.35, 1.2, H + 0.05); return { x: p.x, y: p.y, z: p.z, mira: F.en(F.sale, 3.4, H + 1.3) }; } });

    // 4 · cinco persianas de cinta
    await C.paso('persianas', async () => {
      const faltan = () => persianas.filter(p => !C.partida.hecho('polilla', 'cinta' + p.i)).length, di = () => C.rumbo(faltan() === 5 ? 'Haz sombra en el balcón.' : faltan() > 1 ? `Baja las persianas. Quedan ${NUM[faltan()]}.` : faltan() ? 'Baja la persiana que queda.' : null); di();
      C.pistas([[24, 'tuerca', 'Al lado de cada cristal cuelga una cinta. Tira.'], [70, 'ada', 'Están por fuera, a la izquierda de la salida. Cinco cintas, una por ventana.']]);
      let charla = 0; await C.todo(persianas.map(p => C.parte('cinta' + p.i, async () => {
        await C.toque({ id: 'cinta' + p.i, en: cinta(p.i), texto: 'Soltar la cinta', radio: 1.7, tol: 0.42, atraves: true, cuando: () => Math.hypot(S.capitan.pos.x, S.capitan.pos.z) > 1.98 }); const n = ++charla;
        if (n === 1) { C.pistas([[60, 'vega', 'Una detrás de otra. La sombra tiene que ser ancha.']]); C.aparte(() => C.radio([1.3, ['tuerca', 'Persianas. De cinta. Quien hizo este faro sabía vivir.'], ['vega', '¿Y para qué quiere persianas un faro?'], ['tuerca', 'Para lo que todo el mundo. Hmpf. La siesta.']])); }
        if (n === 4) C.aparte(async () => { const v = vuelo.rebota; await C.hasta(() => vuelo.rebota > v); await C.radio([['sonda', '¿Luz?', alto], ['ada', 'Se da la vuelta al llegar a lo oscuro. Ochocientos ciclos y no sabía que hubiera.']], { siempre: false }); }); await baja(p.i);
      }, { hecho: () => dejo(p.i) }).then(di)));
      const g = F.en(centro(3), 2.52, H + 0.02); C.aparte(async () => { await gato.ve({ x: g.x, y: g.y, z: g.z }); gato.tumba(); await C.radio([['sputnik', 'Prrr. «Por fin alguien apaga el día.»']]); }); await C.espera(1.2);
    }, { hecho: () => { persianas.forEach(p => dejo(p.i)); const g = F.en(centro(3), 2.52, H + 0.02); gato.en({ x: g.x, y: g.y, z: g.z, ry: centro(3) + 1.2 }); gato.sigue(false); gato.tumba(); }, en: () => anteCinta(p => !C.partida.hecho('polilla', 'cinta' + p.i)) });

    // 5 · en la sombra, la única luz es la que se lleve
    await C.paso('linterna', async () => {
      C.rumbo('Llama a Polilla con tu linterna.'); C.deCamino([{ tras: 1.4, di: [['ada', 'Aquí ya no llega el faro. La única luz es la que lleves tú.']] }]);
      C.pistas([[14, 'vega', tactil ? 'Enciende la linterna con el botón de la luz y apunta hacia fuera.' : 'Enciende la linterna con la F y apunta hacia fuera.'], [55, 'tuerca', 'Detrás de las persianas. Donde te dé el faro, no te ve.'], [110, 'vega', 'Ponte en medio de lo oscuro y alumbra el cielo. Ella hará el resto.']]);
      await C.hasta(() => farol.luz > 0 || (vuelo.modo === 'linterna' && vuelo.llega > 0.9));
      if (farol.luz <= 0) {
        C.aparte(() => C.radio([['sonda', '¿Luz?', cerca], ['sonda', 'Pequeña. Se mueve. Luz.', cerca]])); C.pistas([[22, 'ada', 'Hay un farol en la barandilla. Hace siglos que nadie lo enciende.'], [60, 'tuerca', 'El farol. A mitad del balcón. De latón.']]); C.rumbo('Enciende el farol de la barandilla.');
        await C.toque({ id: 'farol', en: farol.punto, texto: 'Encender el farol', radio: 1.9, tol: 0.5, atraves: true }); S.sonido.ruido({ hz: 2800, q: 1.4, dura: 0.12, fuerza: 0.12, en: farol.foco }); await C.anima(0.9, k => farol.pon(k));
      }
      if (vuelo.modo !== 'farol') { C.rumbo('Apaga la linterna.'); C.pistas([[7, 'vega', tactil ? 'Te sigue a ti, no al farol. Apaga la linterna.' : 'Te sigue a ti, no al farol. Apaga la linterna con la F.']]); }
      await C.hasta(() => vuelo.modo === 'farol' && vuelo.llega > 1.1); C.rumbo(null); await C.radio([['sonda', 'Luz. Luz. Luz.', cerca]]);
    }, { hecho: () => farol.pon(1), en: balcon(centro(3)) });

    // 6 · bajar la mecha, a pulsos
    await C.paso('mecha', async () => {
      M.linterna(false, true); C.rumbo('Baja la mecha del farol, poco a poco.'); C.deCamino([{ tras: 0.8, di: [['vega', 'Ahora, menos. Que se vaya acostumbrando.']] }]); C.pistas([[25, 'tuerca', 'La ruedecita del farol. Mantén, suelta, y espera a que se calme.'], [80, 'ada', 'Si la bajas de golpe, se asusta. Si la bajas a ratos, ni se entera.']]);
      let agit = 0, sustos = 0, para = 0, dicho = 0; const u = C.usa({ id: 'mecha', en: farol.punto, texto: 'Bajar la mecha', radio: 1.9, tol: 0.5, atraves: true, mantener: 1, anillo: () => agit, cuando: () => para <= 0 && vuelo.modo === 'farol', hacer() {} });
      const quita = C.vigila(dt => {
        para = Math.max(0, para - dt); const va = M._bajado && M.mirando?.id === 'mecha' && para <= 0; if (va) { agit += dt * 0.56; farol.pon(Math.max(0.1, farol.luz - dt * 0.31)); } else agit = Math.max(0, agit - dt * 0.36); vuelo.agit = agit;
        if (agit >= 1) { M._bajado = false; agit = 0.55; para = 2.6; vuelo.susto(); const n = sustos++; C.aparte(() => C.radio([['sonda', '¿Luz?', cerca], n ? ['tuerca', 'Como quien cierra una puerta con alguien durmiendo.'] : ['vega', 'A pulsos. Baja un poco, suelta y espera.']])); }
        const m = farol.luz < 0.36 ? 2 : farol.luz < 0.7 ? 1 : 0; if (m > dicho && !va) { dicho = m; C.aparte(() => C.radio([['sonda', ['', 'Luz. Menos. Luz.', 'Poca. Poca. Luz.'][m], cerca]])); }
      });
      await C.hasta(() => farol.luz <= 0.101); u.activo = false; quita(); M._bajado = false; vuelo.agit = 0; await C.radio([['sonda', 'Casi. Nada. Luz.', cerca]]); C.rumbo('Apaga la mecha.');
      await C.toque({ id: 'mecha', en: farol.punto, texto: 'Apagar la mecha', radio: 1.9, tol: 0.5, atraves: true }); vuelo.manda = 'posada'; S.sonido.ruido({ hz: 700, a: 260, q: 0.7, dura: 0.5, fuerza: 0.1, en: farol.foco }); await C.anima(0.8, k => farol.pon(0.1 * (1 - k)));
    }, { hecho: () => { farol.pon(0); vuelo.coloca('posada'); }, en: balcon(centro(2) + 0.55, 2.45, farol.punto) });

    // 7 · lo que la grande no dejaba ver
    await C.paso('cien', async () => {
      M.linterna(false, true); vuelo.manda = 'posada'; vuelo.mira = 'mar'; C.rumbo(null); C.pistas(null); viento.fuerza(0.12, 3); zumba.fuerza(0.12, 3); rueda.fuerza(0.04, 3); C.musica({ ...noche, fuerza: 0.12 }); luces.salen = 1 / B; luces.tope = 0.1; const quita = C.vigila(() => { if (M.conLinterna) luces.ojos = Math.min(luces.ojos, 0.35); });
      await C.espera(1.1); { const c = S.capitan.pos, p = sonda.raiz.position, b = Math.atan2(p.x - c.x, p.z - c.z), f = Math.hypot(p.x - c.x, p.z - c.z) < 1.6 ? b + lim(giro(centro(2) - b), -0.52, 0.52) : centro(2); C.aparte(() => C.mira({ x: c.x + Math.sin(f) * 90, y: H - 6, z: c.z + Math.cos(f) * 90 }, 2.8)); } C.aparte(() => C.anima(4, k => { luces.tope = 0.1 + 0.9 * k; })); let n = 0; const E = [523.3, 587.3, 698.5, 784, 880, 1046.5, 1174.7, 1318.5, 1568];
      C.aparte(() => C.radio([4.6, ['sonda', 'Ah.', cerca]])); await C.anima(13, k => { luces.salen = Math.max(1 / B, k); const m = k * B | 0; if (m > n) { if (m % 3 === 0) { const p = luces.lista[luces.orden[Math.min(B, m) - 1]], d = Math.hypot(p.x, p.z), q = 6 / Math.max(d, 6); S.sonido.campana({ hz: E[(m * 5) % 9], dura: 2.2, fuerza: 0.02 + 0.05 * q, en: { x: p.x * Math.min(1, 14 / d), y: 9, z: p.z * Math.min(1, 14 / d) }, alcance: 60 }); } n = m; } }, k => 0.5 * k * k + 0.5 * k);
      quita(); C.musica(noche); await C.radio([0.6, ['sonda', 'También hay esto.', cerca], 1.2, ['ada', ultimas], ['vega', `${Cien} luces pequeñas. Con la grande dada no se ven.`], 0.8, ['ada', `La bitácora tiene ${cien} anotaciones, capitán.`], 1.7, ['tuerca', 'Hmpf. Alguien te lee.'], 2.2]);
    }, { hecho: () => { luces.tope = 1; luces.salen = 1; viento.fuerza(0.12, 0.1); zumba.fuerza(0.12, 0.1); rueda.fuerza(0.04, 0.1); }, en: balcon(centro(2) + 0.55) });

    // 8 · lo que lleva dentro
    await C.paso('tapa', async () => {
      vuelo.manda = 'posada'; C.rumbo('Habla con Polilla.'); vuelo.mira = 'capitan'; await C.toque({ id: 'polilla', en: sonda, texto: 'Hablar con Polilla', radio: 2.3, tol: 0.6, atraves: true }); C.rumbo(null);
      await C.charla([['sonda', 'Treinta y siete ciclos. Dando vueltas. Contenta.', { gesto: 'saludo' }], ['sonda', 'La grande. Muy grande. Tapa.'], ['ada', 'La vimos en la última ficha que mandó. Ciclo 989. Decía «luz».'], ['sonda', 'El gato. Ahí tumbado.', { mira: gato.raiz }]]);
      const r = await C.elige('sonda', '¿Qué está haciendo?', ['Dormir.', 'Nada.', 'Practicar.']);
      await C.charla([['sonda', ['¿Dormir? ¿Gratis? ¿Cualquiera?', 'Nada. Nada. Nada.', '¿Y se aprende? ¿Así? Ah.'][r], { gesto: r === 1 ? 'si' : 'duda' }], ['sputnik', ['Mrrp. «Se me da bien. Pregunta por ahí.»', 'Mrrp. «Lleva su tiempo hacerlo así de bien.»', 'Mrrp. «Mil horas al año. Y no doy clases.»'][r]], ['sonda', 'Quiero. Un poco. De eso.'], ['sonda', 'Espalda. Tapa. Mira.', { gesto: 'si' }]]);
      vuelo.mira = 'mar'; await C.espera(1.1); const p = sonda.raiz.position; await C.toque({ id: 'tapa', en: { x: p.x * 0.96, y: p.y + 0.34, z: p.z * 0.96 }, texto: 'Abrir la tapa', radio: 2.2, tol: 0.7, atraves: true }); S.sonido.golpe({ tipo: 'metal', en: p, fuerza: 0.3, hz: 2 }); await C.anima(0.8, k => { sonda.tapa = k; }); await C.espera(0.7); await C.pliegue(); C.aparte(() => C.anima(0.6, k => { sonda.tapa = 1 - k; })); vuelo.mira = 'capitan';
      await C.charla([['tuerca', 'Mil años apagando la del pasillo y resulta que no era un descuido.'], 0.8, ['sonda', 'Dada. A propósito. Para alguien.'], ['vega', 'Para el que venga. No hace falta saber quién.'], ['sonda', 'Pues entonces. Que vuelva. La grande.', { gesto: 'si' }]]);
    }, { en: balcon(centro(2) + 0.85, 2.45, sonda) });

    // 9 · cuatro para los demás y una para ella
    await C.paso('subir', async () => {
      const e = C.estado, sub = e.subidas ||= []; for (const i of sub) { persianas[i].meta = 0; persianas[i].pon(0); } vuelo.manda = 'posada'; const di = () => C.rumbo(sub.length ? `Sube las persianas. Quedan ${NUM[5 - sub.length]}.` : 'Sube las persianas.'); di(); C.pistas([[30, 'tuerca', 'De la cinta, y para abajo. Tira con ganas.'], [90, 'vega', 'Fuera hay quien se ha perdido y aún no lo sabe. Conviene que vuelva la luz.']]);
      persianas.forEach(p => { if (!sub.includes(p.i)) { const u = C.usa({ id: 'cinta' + p.i, en: cinta(p.i), texto: 'Subir la persiana', radio: 1.7, tol: 0.42, atraves: true, mantener: 0.9, cuando: () => sub.length < 4 && p.meta === 2, async hacer() { u.activo = false; sub.push(p.i); C.guarda(); di(); if (sub.length === 1) C.aparte(() => C.radio([1.6, ['ada', 'Las pequeñas siguen ahí. Solo hay que saber que están.']])); await sube(p.i); } }); } });
      await C.hasta(() => sub.length >= 4 && persianas.filter(p => p.k < 0.01).length >= 4); C.rumbo(null); vuelo.quinta = e.quinta = [0, 1, 2, 3, 4].find(i => !sub.includes(i)); vuelo.manda = 'quinta'; C.guarda(); await C.hasta(() => vuelo.llega > 0.6); vuelo.mira = 'capitan';
      await C.radio([['sonda', 'Esa. Déjala. Esa.', cerca], 0.5, ['vega', 'Un trozo de noche, a la medida.'], ['vega', 'Desde hoy el faro de Lumen guiña. Lo pondré en la carta.']]);
    }, { hecho: () => { const q = C.estado.quinta ?? 4; persianas.forEach(p => { p.meta = p.i === q ? 2 : 0; p.pon(p.meta); }); vuelo.quinta = q; vuelo.coloca('quinta'); }, en: () => anteCinta(p => !C.estado.subidas?.includes(p.i)) });

    // 10 · un ojo de papel
    await C.paso('ojo', async () => {
      vuelo.manda = 'quinta'; vuelo.mira = 'capitan'; const a = centro(vuelo.quinta) + 0.12, s = F.en(a, 2.72, 0), d = F.en(a - 0.17, 2.87, H + 1.058), o = C.cosas.recuerdo; await C.cerca(sonda, 2.4, 2.4); await C.charla([['sonda', 'Ojo. De papel. Toma.', { gesto: 'si' }]]); o.grupo.position.set(s.x, H + 1.62, s.z); o.grupo.visible = true; S.sonido.golpe({ tipo: 'tela', en: s, fuerza: 0.25, hz: 2.2 });
      await C.anima(2.2, k => { const e = k * k * (3 - 2 * k), v = 1 - k; o.grupo.position.set(s.x + (d.x - s.x) * e + Math.sin(k * 11) * 0.07 * v, H + 1.62 + (d.y - H - 1.62) * e, s.z + (d.z - s.z) * e + Math.cos(k * 8) * 0.07 * v); o.grupo.rotation.z = Math.sin(k * 11) * 0.5 * v; }, k => k); C.rumbo('Coge el ojo de papel.'); C.pistas([[30, 'sputnik', 'Mrrp. «En la barandilla. Te está mirando. A mí también, y no me importa.»']]); await C.coge(o); C.recuerdo(); C.rumbo(null);
      await C.charla([['sonda', 'Tengo más. Pinto rápido.'], ['ada', 'Le quedan tres. Dice que ve de sobra.'], ['sonda', 'Luz. Luz. Nada.', { gesto: 'saludo' }]]); vuelo.mira = 'mar'; vuelo.manda = 'alterna'; gato.enPie(); gato.sigue(true);
    }, { hecho: () => { vuelo.quinta = C.estado.quinta ?? 4; vuelo.manda = 'alterna'; gato.enPie(); gato.sigue(true); }, en: () => balcon(centro(C.estado.quinta ?? 4) - 0.55, 2.45, sonda)() });
    if (C.cosas.humedo) C.cosas.humedo.activo = false; if (C.estado.pano) piezas.suyo.visible = true; else C.usa({ id: 'dejar', en: puntos.pano, texto: 'Dejar el paño de Pulcro', radio: 1.8, tol: 0.42, cuando: () => !C.estado.pano, hacer() { C.estado.pano = true; C.guarda(); piezas.suyo.visible = true; S.sonido.golpe({ tipo: 'tela', en: puntos.pano, fuerza: 0.4 }); C.aviso('Encima del otro. Doblado en cuatro.'); C.aparte(() => C.radio([1, ['pulcro', '¡Bip! ¿En cuatro exactos?']])); } });
    C.rumbo('Vuelve a la Libélula cuando quieras.');
  },
  /** Cuando se vuelve de visita. */
  visita(C) {
    const { S, piezas, puntos, sonda } = C, D = ['Doy una. Paro una. Bien.', 'Las pequeñas. Todas. Las veo.', 'Nada. Nada. Nada. Se aprende.', 'La grande. De lejos. También.', 'Hoy hay. Una más. O no.'], hay = C.estado.pano; if (hay) { piezas.pano.visible = false; piezas.suyo.position.y -= 0.0285; piezas.suyo.rotation.y -= 0.7; }
    C.usa({ id: 'polilla', en: sonda, texto: 'Hablar con Polilla', radio: 2.4, tol: 0.6, atraves: true, cuando: () => C.cosas.vuelo.llega > 0.4, hacer: (_, n) => C.charla([['sonda', D[n % D.length], { gesto: n % 2 ? 'si' : 'saludo' }]]) });
    if (hay) C.usa({ id: 'pano', en: puntos.pano, texto: 'Mirar el paño de Pulcro', radio: 1.7, tol: 0.4, hacer: (_, n) => { C.aviso(n ? 'Sigue sin estar el otro.' : 'Está húmedo. Y doblado de otra manera. El otro paño ya no está.'); if (!n) C.aparte(() => C.radio([1.4, ['pulcro', '…¡Bip!']])); } });
    piezas.nuevo.visible = true; C.usa({ id: 'nuevo', en: puntos.nuevo, texto: 'Mirar el vasito nuevo', radio: 2, tol: 0.5, hacer: (_, n) => { C.aviso('Un vasito vacío, con la mecha por estrenar. La etiqueta está en blanco.'); if (!n) C.aparte(() => C.radio([1.4, ['vega', 'Ese es el siguiente. Cuando tú quieras.']])); } }); void S;
  },

  // ——— de vuelta ———
  async vuelta(C) {
    const ojo = C.partida.cap('polilla').estado.pano;
    await C.charla([
      ojo ? ['pulcro', '¡Bip! ¡Mi paño vive en un faro! ¡En un faro! ¡Lo voy a contar en todas las cubiertas!'] : ['pulcro', '¡Bip! ¿No ha dejado el paño? ¡Pues tendrá que volver! ¡Yo le espero!'],
      ['vega', 'He corregido la carta. «Lumen: faro, dos haces. Guiña.»', { gesto: 'saludo' }],
      ['ada', 'He mirado la lista por si acaso. Todas las anotaciones siguen encendidas.'],
      ['sputnik', 'Prrr. «El ojo de papel me mira. Se lo consiento.»'],
    ]);
  },
};
void HZ;
