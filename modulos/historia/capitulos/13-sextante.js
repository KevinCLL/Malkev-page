// 13-sextante.js · «Todo cuadra, menos lo bonito». Sextante: una mesa larga, una pregunta que viene de 826, tres montones de hojas, un voto, tres visores y un taburete.
import * as THREE from 'three';
import { crearSonda } from '../personajes/sondas.js';
import { ponerGato } from '../personajes/gato.js';
import { crearRecuerdo } from '../historia/recuerdos.js';
import { crearHojas } from '../../ciudades/corona/hojas.js';
import { guante, pieza, sombrero, barquito, taburete, crearLapiz, ASIENTO } from '../../ciudades/corona/atrezo.js';
import { MIRADOR, VENTANA } from '../../ciudades/corona/plano.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), PI = Math.PI, GR = PI / 180, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/** Quien habla desde una copa lo hace grave y sin prisa. Cuanto más bajo el árbol, más aguda la voz. */
const copa = (nombre, color, hz, ritmo = 28) => ({ id: 'arbol-' + nombre, nombre, color, ritmo, voz: { hz, baile: 0.3, forma: 'triangle', dura: 0.17, cada: 4, fuerza: 0.6, ruido: 0.4 } });
const QUIEN = { nogal: copa('Nogal', '#a8d88a', 104), enebro: copa('Enebro', '#9ad88a', 132), haya: copa('Haya', '#b4dc8c', 150), avellano: copa('Avellano', '#f0a0c0', 420, 40), secuoya: copa('Secuoya', '#9ad88a', 82, 25), nispero: copa('Níspero', '#ffc07a', 216, 36), higuera: copa('Higuera', '#c4a2f6', 140), almez: copa('Almez', '#e88abb', 124), chopo: copa('Chopo', '#9ad88a', 110), fresno: copa('Fresno', '#e88abb', 128) };

/** Dónde está Sextante en cada rato. */
const MESA = { x: -23.25, y: 2.3, z: -58.1, ry: PI / 2 }, SALA = { x: 0, y: 0, z: -130.9, ry: 0 };
/** Los tres montones de Enebro, y lo que hay en uso en el vivero. */
const MONTON = [[-7.0, -78.7], [-9.3, -80.3], [-7.2, -82.4]], CAMA = { x: 28.35, z: -29.35 }, BARCO = [{ x: 26.55, z: -34.05 }, { x: 25.75, z: -34.02 }];
/** El taburete: al lado de la mesa de las cartas, y donde hace falta. */
const TAB0 = { x: 23.5, z: -78.35, ry: 0.4 }, TAB1 = { x: 28.45, z: -81.62, ry: 0.2 };
/** Las tres luces conocidas. El rumbo no se elige: es el que pasa por el hueco de la carta y por el pie de cada visor, así que las rayas son de verdad. */
const LUCES = [
  { id: 'telmo', visor: 'verdanza', alza: 0.27, color: '#ffc68a', tam: 11, de: [0.13, -0.04], k: t => 0.34 + 1.5 * Math.exp(-((((t % 7.3) - 3.6) / 0.42) ** 2)), dice: 'La de Telmo. Cada 7,3 segundos. Al borde de Verdanza.' },
  { id: 'lumen', visor: 'anillo', alza: 0.265, color: '#ffe2a4', tam: 10, de: [-0.13, -0.07], k: t => { const q = t % 5.2, g = c => Math.exp(-(((q - c) / 0.11) ** 4)); return 1 - 0.95 * Math.max(g(2), g(2.42)); }, dice: 'La de Lumen. Guiña. No es por ti.' },
  { id: 'gelida', visor: 'luna', alza: -0.862, color: '#e6f2ff', tam: 11, de: [-0.16, -0.06], k: t => 1 + 0.06 * Math.sin(t * 0.9), dice: 'La de Gélida. Blanca. Justo encima de los bosques.' },
];
const rumboDe = (v, H) => Math.atan2(H.x - v.pivote.x, H.z - v.pivote.z), direccion = (yaw, alza) => V(-Math.sin(yaw) * Math.cos(alza), Math.sin(alza), -Math.cos(yaw) * Math.cos(alza)), VEN = V(...VENTANA).normalize(), VENY = Math.atan2(-VEN.x, -VEN.z), VENP = Math.asin(VEN.y);
const NOCHE = { raiz: 110, compas: 14.6, brillo: 560, fuerza: 0.32, densidad: 0.7, acordes: [[-12, 0, 3, 7], [-16, -4, 3, 8], [-9, 3, 7, 12], [-14, -2, 5, 10]] }, CLARA = { ...NOCHE, brillo: 820, fuerza: 0.4, densidad: 1.1, acordes: [[-12, 0, 7, 16], [-7, 5, 9, 12], [-3, 4, 12, 16], [-5, 7, 11, 14]] };
const LA = 880, DO = 1046.5, MI = 1318.5;

export const capitulo = {
  id: 'sextante', n: 13, titulo: 'Todo cuadra, menos lo bonito', sonda: 'sextante', recuerdo: 'sextante',
  senal: { texto: 'Revisado. Todo cuadra, menos lo bonito.', dial: 0.97 },
  mundo: { nombre: 'Verdalia', donde: 'Verdanza · luna jardín · la Corona de Vidrio', aspecto: { a: '#1f5f4a', b: '#a63086', c: '#279599', bandas: 0, nubes: 0.35, mar: 0.45, luces: 0.6, relieve: 0.4, anillo: '#ffe5b8', aire: '#c9a8ff' } },
  sitio: () => import('../../ciudades/corona.js'), luz: new URL('../../ciudades/corona.luz.json', import.meta.url).href,

  // ——— a bordo ———
  async pista(C) {
    await C.charla([
      ['ada', 'Le he mandado una llamada. Me la ha devuelto con dos comas cambiadas.', { gesto: 'duda' }],
      ['ada', 'Y otra, detrás, pidiendo perdón por las comas.'],
      ['vega', 'Sextante. La última en salir, ciclo 211. Le tocaba comprobar las medidas de las otras doce.'],
      ['vega', 'Las trece miran al mismo sitio y no sabemos cuál es. Si alguien puede medirlo, es ella.', { gesto: 'saludo' }],
      ['ada', 'Está en la Corona de Vidrio, sobre Verdalia. Hace de árbitra en una partida que empezó en 826.'],
      ['tuerca', 'Una árbitra. Que no mire cómo aparco. Hmpf.'],
    ]);
  },
  viaje: { charla: [
    ['vega', 'La Corona le da la vuelta entera a Verdalia. Viven arriba para no pisar el jardín.'],
    ['ada', 'Discuten desde 826 si las hojas se cuentan antes o después de recogerlas. Nadie ha levantado la voz.'],
    ['ada', 'Tampoco ha cambiado nadie de idea.'],
    ['tuerca', 'Dos soles y ni una persiana. Hmpf.'],
    ['sputnik', 'Miau. «Rascadores. De once metros. Y andan.»'],
  ] },

  // ——— lo que el capítulo pone en el sitio ———
  preparar(S, { puntos, piezas }) {
    const H = puntos.hueco, E = piezas.asamblea, W = piezas.vivero, alto = (x, z) => W.charco.alto(z - W.charco.z, -(x - W.charco.x)), bajo = S.calidad === 'bajo', sonda = crearSonda(S, 'sextante', { en: MESA }), gato = ponerGato(S, { en: { x: 1.4, y: 0, z: 7.2, ry: PI } }), recuerdo = crearRecuerdo(S, 'sextante', { en: { x: H.x, y: 0.006, z: H.z, ry: -PI / 2, e: 1.7 }, oculto: true, tam: 0.17, radio: 2.2 });
    const VERDE = ['#4f8a45', '#6b9a48', '#8f9a45', '#3f7a55', '#a37d3a', '#7a6438'], ROSA = ['#c9527f', '#d977a0', '#a83f6d', '#c98a5c'], n = bajo ? 70 : 125, hojas = crearHojas(S, { n: n * 3 + 74 }), votos = crearHojas(S, { n: bajo ? 220 : 460, zona: 'asamblea' });
    const montones = MONTON.map(([x, z], i) => hojas.monton({ x, y: 0.012, z, n, tam: bajo ? 0.32 : 0.25, colores: VERDE, semilla: 'montón ' + i })), yc = alto(CAMA.x, CAMA.z), cama = hojas.monton({ x: CAMA.x, y: yc + 0.01, z: CAMA.z, r: 0.40, alto: 0.13, n: bajo ? 40 : 70, colores: ROSA, semilla: 'cama' });
    const verde = hojas.suelta({ color: '#6fae58', tam: 0.27, en: { x: -8.5, y: 0, z: -78 } }), rosa = hojas.suelta({ color: '#e07aa4', tam: 0.24, en: { x: 28, y: 0, z: -31 } }), lluvia = votos.lluvia({ n: bajo ? 220 : 460, tam: bajo ? 0.36 : 0.29, desde: E.gente.map(a => { const c = new THREE.Color(a.colorHoja), t = k => '#' + c.clone().offsetHSL(0, 0, k).getHexString(); return { p: a.copa, colores: [t(0), t(0.07), t(-0.06)] }; }), suelo: E.suelo, donde: az => { const a = az() * PI * 2, r = 15.6 * Math.sqrt(az()); return [Math.sin(a) * r, SALA.z + 3.7 + Math.cos(a) * r]; } });
    const m = (partes, en, o = {}) => S.movil(partes, null, { en, choca: false, sombra: false, ...o }), c = W.avellano.copa, g = m(guante(), { x: MONTON[0][0], y: 0.012, z: MONTON[0][1], ry: 2.2 }, { fino: 9 }), p = m(pieza(), { x: MONTON[1][0], y: 0.012, z: MONTON[1][1], ry: 0.7 }, { fino: 9 }); g.visible = p.visible = false;
    const destellos = S.destellos(4, '#ffd9a0', {}), t0 = m(taburete(), { x: TAB0.x, y: 0.004, z: TAB0.z, ry: TAB0.ry }, { fino: 9 }), lapiz = crearLapiz(S, { en: { x: H.x, y: 0.009, z: H.z, ry: -PI / 2 }, zona: 'mirador' }), luces = LUCES.map(l => { const v = piezas.visores[l.visor], yaw = rumboDe(v, H); return { ...l, v, yaw, en: direccion(yaw, l.alza).multiplyScalar(800).add(v.pivote) }; }), ventana = VEN.clone().multiplyScalar(900).add(piezas.visores.verdanza.pivote);
    let t = 0; S.cada(dt => { t += dt; const q = piezas.enPausa || 0; luces.forEach((l, i) => destellos.pon(i, { x: l.en.x, y: l.en.y, z: l.en.z, tam: l.tam, color: l.color, k: q * q * l.k(t) * 0.85 })); destellos.pon(3, { x: ventana.x, y: ventana.y, z: ventana.z, tam: 7.6, k: q * 0.75 * (piezas.visores.usa ? 1 : 0) }); });
    return { sonda, gato, recuerdo, hojas, votos, montones, cama, verde, rosa, lluvia, guante: g, pieza: p, sombrero: m(sombrero(), { x: c.x + 0.05, y: c.y + 0.27, z: c.z + 0.17, ry: 0.24, rx: 0.5 }), barco: m(barquito(), { ...BARCO[0], y: -0.085, ry: 2.3 }), taburete: t0, lapiz, luces };
  },

  // ——— en la Corona ———
  async jugar(C) {
    const { S, M, sonda, gato, puntos, piezas, cosas } = C, est = C.estado, ya = p => C.partida.hecho('sextante', p), E = piezas.asamblea, N = piezas.vecinos, W = piezas.vivero, O = piezas.visores, T = piezas.trazos, H = puntos.hueco, tab = cosas.taburete, lapiz = cosas.lapiz, G = n => E.gente.find(a => a.nombre === n), cap = S.capitan;
    const CUERPO = { nogal: piezas.bandos[2], enebro: N.enebro, haya: W.haya, avellano: W.avellano, secuoya: G('Secuoya'), nispero: G('Níspero'), higuera: G('Higuera'), almez: G('Almez'), chopo: G('Chopo'), fresno: G('Fresno') };
    /** Un árbol dice algo: se le mueve la boca, mira a quien escucha y cruje. */
    const dice = (id, texto, o = {}) => [() => { const a = CUERPO[id], q = QUIEN[id]; a.habla(0.7 + texto.length / q.ritmo); a.mira(M.camara.position); q.voz.en = a.cara; S.sonido.golpe({ tipo: 'madera', en: a.cara, fuerza: 0.08, hz: q.voz.hz / 330 }); }, [q_(id), texto, o]], q_ = id => QUIEN[id];
    const callan = (...l) => l.forEach(id => { CUERPO[id].mira(null); CUERPO[id].inclina(0); });
    /** Los que pasean, quietos y donde no estorben: a oscuras nadie anda, meriendan. */
    const SITIO = [[N.tilo, 7.3, -62.4, -2.2], [N.sabina, -6.9, -89, 1.5], [N.majuelo, 6.2, -98.6, -2.0]], aquieta = si => SITIO.forEach(([a, x, z, ry]) => { a.callado = a.quedo = si; if (si) a.en({ x, y: 0, z, ry }); });
    const mano = () => V(0.12, -0.30, -0.6).applyMatrix4(M.camara.matrixWorld), nota = (hz, en = sonda.cara, fuerza = 0.07) => S.sonido.campana({ hz, dura: 2.4, fuerza, en });
    piezas.sinPausa = true; E.abierta = false; gato.sigue(true); sonda.mirar(null); S.alAcabar(() => { M.hud.mira.style.visibility = ''; });
    C.vigila(() => { const v = O.usa ? 'hidden' : ''; if (M.hud.mira.style.visibility !== v) M.hud.mira.style.visibility = v; gato.visible = !(O.usa && M.camara.fov < 40); });   // con el ojo en el visor, ni mirilla ni gato: la E es para apartarse

    /** Sextante no anda: da saltos de sesenta centímetros justos. Espera a quien se queda atrás y cede el paso a quien es más alto. */
    let saltos = 0; const POR = [N.tilo, N.sabina, N.majuelo], salta = (pts, { paso = 0.6, seg = 0.38, espera = 9.5, alto = 0.1 } = {}) => C.vivo(new Promise(ok => {
      const L = pts.map(p => V(p.x, p.y ?? 0, p.z)), a = sonda.raiz.position.clone(), b = V(), d = V(); let i = 0, t = 0, va = false, ry = 0, r0 = 0, arco = alto, s = seg; const q = S.cada(dt => {
        if (!va) {
          while (i < L.length && Math.hypot(L[i].x - a.x, L[i].z - a.z) < 0.05 && Math.abs(L[i].y - a.y) < 0.05) i++; if (i >= L.length) { q(); return ok(); }
          d.subVectors(L[i], a); const h = Math.hypot(d.x, d.z), cae = Math.abs(d.y) > 0.3, k = cae ? 1 : Math.min(1, paso / h); b.copy(a).addScaledVector(d, k); if (espera && Math.hypot(cap.pos.x - a.x, cap.pos.z - a.z) > espera && Math.hypot(cap.pos.x - b.x, cap.pos.z - b.z) > Math.hypot(cap.pos.x - a.x, cap.pos.z - a.z)) return void sonda.mirar(M.camara.position); if (POR.some(x => Math.hypot(x.pos.x - b.x, x.pos.z - b.z) < 1.5 && Math.hypot(x.pos.x - a.x, x.pos.z - a.z) > Math.hypot(x.pos.x - b.x, x.pos.z - b.z))) return;
          sonda.mirar(null); va = true; t = 0; r0 = sonda.raiz.rotation.y; ry = wrap(Math.atan2(d.x, d.z) - r0); arco = cae ? 0.5 : alto; s = cae ? 0.75 : seg; saltos++;
        }
        t += dt / s; const k = Math.min(1, t), p = sonda.raiz.position; p.lerpVectors(a, b, k); p.y += arco * 4 * k * (1 - k); sonda.raiz.rotation.y = r0 + ry * Math.min(1, k * 1.6); if (t >= 1) { p.copy(b); a.copy(b); va = false; S.sonido.golpe({ tipo: 'metal', en: p, fuerza: 0.05, hz: 2.6 }); }
      });
    }));

    // 1 · por la calle, hasta la partida
    await C.paso('busca', async () => {
      C.rumbo('Encuentra a la árbitra de la Corona.'); C.pistas([[80, 'vega', 'La partida está en la sala de juegos. A la izquierda de la calle, pasado el quiosco.'], [170, 'ada', 'Sigue la calle de vidrio. La puerta de la izquierda que huele a merienda.']]);
      C.deCamino([
        { tras: 3.4, di: [['vega', 'Veintitrés grados y algo de brisa. No hay viento. Son ellos, que respiran.']] },
        { cerca: { x: 3, z: -13 }, radio: 7, di: [['ada', 'Saludan inclinándose ocho grados. Tardan seis segundos. No hace falta que los cuentes.']] },
        { cerca: { x: 0, z: -29 }, radio: 6, di: [['tuerca', 'Suelo de vidrio. Aguanta un roble con prisa. O eso dicen: no han visto ninguno.'], ['sputnik', 'Mrrp. «Yo no miro abajo. Por si acaso es verdad.»']] },
        { cerca: { x: 4, z: -46 }, radio: 7, di: [['pulcro', '¡Bip! ¡Hojas en el suelo! ¡Doscientas doce! ¿Se cuentan antes o después de recogerlas?'], ['ada', 'No lo preguntes muy alto.']] },
        { cerca: { x: -13.4, z: -58 }, radio: 4, di: [['sonda', 'Casi.', { medio: 'desde el fondo' }]] },
      ]);
      await C.cerca({ x: -20, y: 0, z: -58 }, 4.4);
    });

    // 2 · la mesa larga
    const mia = () => cap.sentado && Math.hypot(M.camara.position.x - puntos.silla.x, M.camara.position.z - puntos.silla.z) < 1.6;
    await C.paso('mesa', async () => {
      await C.charla([...dice('nogal', 'Ya está aquí quien tenía que mover.'), ['sonda', 'Casi. Está abajo.'], 0.5, ['sonda', 'Perdona que corrija. En esta mesa se habla con la mesa delante. Tu silla es la de los peldaños.']]); callan('nogal');
      C.rumbo('Siéntate en tu silla.'); C.pistas([[25, 'ada', 'La alta, la que tiene una escalerita al lado. Es de tu talla. Las demás, no.']]); await C.hasta(mia); C.rumbo(null); C.pistas(null); await C.espera(1.1);
      await C.charla([['sonda', 'Sextante. Árbitra de mesa. Corrijo.', { gesto: 'saludo' }], ['sonda', 'Perdona que corrija.']]);
      const r = await C.elige('sonda', '¿Motivo de la visita?', ['Medir un sitio.', 'Saludar.', 'Me tocaba mover.']);
      await C.charla([
        ['sonda', ['Medir. Siéntate mejor. Aquí casi nadie viene a trabajar.', 'Ocho grados, seis segundos. Tú has hecho cinco. Vale igual.', 'Te toca, sí. No corre prisa. Lo he comprobado.'][r], { gesto: 'si' }],
        ['vega', 'Sextante, soy Vega. Las trece miráis al mismo sitio. ¿A cuál?'], 0.9, ['sonda', 'No me consta.', { gesto: 'duda' }], ['sputnik', 'Mrrp. «Le consta.»'], 0.5,
        ['sonda', 'Se puede medir. Con los visores del mirador. Pero no puedo salir de aquí con un punto abierto.'],
        ['sonda', 'Las hojas que caen en el tablero. ¿Se cuentan antes o después de recogerlas?'],
      ]);
      const q = est.opina = await C.elige('sonda', 'Está abierto desde 826. ¿Tú qué dirías?', ['Antes.', 'Después.', '¿Qué hojas?']);
      piezas.bandos.forEach((a, i) => a.sacude(q === 2 || (i < 2) === (q === 1) ? 0.6 : 0.2)); await C.espera(0.8);
      await C.charla([
        ['sonda', ['Casi. Media sala dice que después.', 'Casi. Media sala dice que antes.', 'Eso dijo Ceiba en 827. Estuvimos un ciclo entero sin discutir. Fue horrible.'][q]],
        ['sonda', 'Se puede cerrar. Tiene que votar alguien de fuera, después de oír a las dos partes.'],
        ['sonda', 'Enebro habla por «después». Está en la calle, con bufanda. Haya, por «antes». Está en el vivero.'],
        ['sonda', 'Te espero en la asamblea. Voy saliendo, que tardo.'],
      ]);
    }, { en: { x: -17.2, y: 0, z: -58, yaw: PI / 2 } });

    // Mientras, ella va para allá. De verdad: quien quiera puede seguirla
    let llega = Promise.resolve(); if (ya('votar')) { /* ya pasó */ } else if (C.saltado) sonda.en(SALA); else llega = salta([{ x: -21.9, y: 0, z: -56.6 }, { x: -18, z: -57.6 }, { x: -12, z: -58 }, { x: -1.2, z: -59 }, { x: -1.2, z: -104 }, { x: 0, z: -110.5 }, { x: 0, z: -130.6 }], { espera: 0 }).then(() => C.vivo(sonda.encara({ x: 0, z: -110 }, 0.8)));

    // 3 · las dos partes
    const a1 = est.abiertos ||= [], u1 = est.usos ||= [], NADA = [['guante', ...dice('enebro', 'Un guante izquierdo. Pues no era broma.')], ['pieza', ...dice('enebro', 'La pieza que faltaba. Desde 902 jugaban con un botón.')], [null, 1.4, ...dice('enebro', 'Nada.'), 0.9, ...dice('enebro', 'Pues ahora se sabe. Antes solo lo parecía.')]];
    a1.forEach((i, n) => { cosas.montones[i].abierto(true); const g = cosas[NADA[n][0]]; if (g) { g.position.set(MONTON[i][0], 0.012, MONTON[i][1]); g.visible = true; } });
    let hablado = null; const duerme = () => { const y = W.charco.alto(CAMA.z - W.charco.z, W.charco.x - CAMA.x) + 0.1; gato.sigue(false); gato.en({ x: CAMA.x, y, z: CAMA.z, ry: -2.4 }); gato.tumba(); };
    const aLaMano = async (h, a, texto) => { await C.vivo(h.vuela(a.vota(), mano, 3.4, { alto: 0.3 })); h.visible = false; S.sonido.golpe({ tipo: 'tela', fuerza: 0.3 }); C.aviso(texto); };
    await C.paso('partes', async () => {
      const plan = () => { const d = ya('despues'), a = ya('antes'), z = M.zona?.id; return !d && hablado?.d && z !== 'vivero' && cap.pos.z < -64 ? `Aparta los montones de Enebro. Van ${a1.length} de 3.` : !a && hablado?.a && z === 'vivero' ? `Recoge tres hojas del vivero. Van ${u1.length} de 3.` : d ? 'Escucha a Haya, en el vivero.' : a ? 'Escucha a Enebro, en la calle.' : 'Escucha a Enebro y a Haya.'; }; let dicho = ''; hablado = {}; const quita = C.vigila(() => { if (M.enCharla) return; const p = plan(); if (p !== dicho) C.rumbo(dicho = p); });
      C.pistas([[70, () => { if (!ya('despues') && !hablado.d) C.radio([['vega', 'Enebro está en la acera de la izquierda, pasada la sala de juegos. Verde y con bufanda.']]); }], [120, () => { if (!ya('antes') && !hablado.a) C.radio([['vega', 'El vivero está cerca del muelle, a la derecha según se viene. Tiene un charco.']]); }]]);
      await C.todo([
        C.parte('despues', async () => {
          const a = N.enebro; a.callado = true; await C.cerca({ x: -7.6, y: 0, z: -77.4 }, 4.2, 3); a.encara(cap.pos); a.inclina(1); a.mira(M.camara.position); await C.espera(0.9);
          if (!a1.length) await C.charla([...dice('enebro', 'Vienes de fuera. Se nota: has llegado andando y no se te ha caído ni una hoja.'), ...dice('enebro', 'Primero se recoge. No es por limpieza. Es por lo que hay debajo.'), ...dice('enebro', 'Tengo tres montones sin abrir. Apártalos, y me dices.')], { mira: false });
          hablado.d = true; await C.todo([0, 1, 2].filter(i => !a1.includes(i)).map(async i => {
            const [x, z] = MONTON[i], m = cosas.montones[i]; await C.toque({ id: 'monton-' + i, en: { x, y: 0.22, z }, texto: 'Apartar las hojas', radio: 2.1, tol: 0.5, mantener: 0.6 }); const n = a1.length; a1.push(i); C.guarda(); const [q, ...l] = NADA[n]; if (q) { cosas[q].position.set(x, 0.012, z); cosas[q].visible = true; }
            for (const [f, hz] of [[0.5, 1500], [0.32, 2400]]) S.sonido.ruido({ hz, q: 0.7, dura: 0.7, fuerza: 0.14 * f * 2, en: { x, y: 0.2, z } }); await C.vivo(m.aparta(1.05)); if (q) S.sonido.campana({ hz: n ? LA : DO, dura: 1.6, fuerza: 0.05, en: { x, y: 0.2, z } }); await C.radio(l);
          })); await C.espera(0.6); a.inclina(1); a.mira(M.camara.position);
          await C.cerca({ x: -7.9, y: 0, z: -79 }, 5.5, 3); await C.charla([...dice('enebro', 'Eso es todo lo que opino. Toma una hoja mía. Se vota con una.')], { mira: false }); await aLaMano(cosas.verde, a, 'Llevas una hoja de Enebro.'); callan('enebro'); a.gira(1.2); a.callado = false;
        }),
        C.parte('antes', async () => {
          const a = W.haya, v = W.avellano, sm = cosas.sombrero, ba = cosas.barco, y0 = sm.position.y; a.callado = true; await C.zona('vivero');
          C.aparte(async () => { if (u1.includes(2)) return duerme(); await C.vivo(gato.ve([[19.6, -33], [20.9, -30.4], [24.6, -28.6], [27.4, -28.9]].map(([x, z]) => ({ x, y: W.charco.alto(z - W.charco.z, W.charco.x - x), z })), { v: 3.4 })); duerme(); });
          await C.cerca({ x: 28.2, y: 0, z: -32.2 }, 4.3, 3); a.encara(cap.pos); a.inclina(1); a.mira(M.camara.position); await C.espera(0.9);
          if (!u1.length) await C.charla([...dice('haya', 'Baja la voz. Moral está contando pasos y se pierde.'), ...dice('haya', 'Aquí decimos «antes». Una hoja en el suelo casi nunca está tirada.'), ...dice('haya', 'Prueba. Recoge tres.')], { mira: false });
          hablado.a = true; const brotes = [W.moral, W.madrono, W.cerezo]; brotes.forEach(b => { b.callado = true; }); const hecha = i => { u1.push(i); C.guarda(); }, TX = 'Recoger esta hoja';
          await C.todo([
            async () => { await C.toque({ id: 'hoja-sombrero', en: { x: sm.position.x, y: y0 + 0.05, z: sm.position.z }, texto: TX, radio: 2.4, tol: 0.32, atraves: true }); hecha(0); v.sacude(1.1); S.sonido.golpe({ tipo: 'tela', en: sm.position, fuerza: 0.25 }); C.aparte(() => C.anima(1.5, k => { const q = Math.sin(PI * k); sm.position.y = y0 + 0.34 * q; sm.rotation.z = 0.5 * Math.sin(k * 11) * q; sm.rotation.x = 0.5 - 0.5 * q; }, k => k)); await C.radio([...dice('avellano', '¡Es mi sombrero!'), 0.3, ...dice('haya', 'En uso.')]); },
            async () => { await C.toque({ id: 'hoja-barco', en: ba, texto: TX, radio: 2.5, tol: 0.4, atraves: true }); hecha(1); S.sonido.golpe({ tipo: 'agua', en: ba.position, fuerza: 0.3, hz: 1.4 }); const p = ba.position.clone(), r = ba.rotation.y; C.aparte(() => C.anima(3.6, k => { ba.position.set(p.x + (BARCO[1].x - p.x) * k, p.y, p.z + (BARCO[1].z - p.z) * k); ba.rotation.y = r + 1.5 * k; })); await C.radio([0.6, ...dice('haya', 'Esa lleva pasaje.')]); },
            async () => { await C.hasta(() => gato.modo !== 'sigue' && Math.hypot(gato.raiz.position.x - CAMA.x, gato.raiz.position.z - CAMA.z) < 0.4); await C.toque({ id: 'hoja-cama', en: { x: CAMA.x, y: W.charco.alto(CAMA.z - W.charco.z, W.charco.x - CAMA.x) + 0.2, z: CAMA.z }, texto: TX, radio: 2.2, tol: 0.4, atraves: true }); hecha(2); S.sonido.ruido({ hz: 1900, q: 0.7, dura: 0.3, fuerza: 0.1, en: gato.raiz.position }); await C.radio([['sputnik', 'Mau. «Ocupado.»'], 0.3, ...dice('haya', 'Esa también.')]); },
          ].filter((_, i) => !u1.includes(i)).map(f => f()));
          await C.espera(0.6); a.mira(M.camara.position); await C.charla([...dice('haya', 'Van tres. No has recogido ninguna.'), ...dice('haya', 'Por eso se cuenta antes: donde están, que es donde hacen falta.'), ...dice('haya', 'Toma. Esta se le ha caído a Avellano. Ya no la usaba.')], { mira: false }); await aLaMano(cosas.rosa, v, 'Llevas una hoja de Avellano.'); callan('haya', 'avellano'); a.callado = false; brotes.forEach(b => { b.callado = false; }); gato.enPie(); gato.sigue(true);
        }),
      ]); quita();
    }, { en: { x: -18.2, y: 0, z: -58, yaw: -PI / 2 } });

    // 4 · se vota
    const acta = () => { E.votos[0] = E.votos[1] = 8345; E.pie = 'Se decide después de merendar'; E.cuadro.repinta = true; };
    await C.paso('votar', async () => {
      if (C.saltado) sonda.en(SALA); C.rumbo('Vota en la asamblea, al fondo de la calle.'); C.pistas([[70, 'vega', 'La asamblea es la cúpula de hojas de vidrio, al final de la calle. Las puertas se abren solas.']]); C.aparte(() => C.radio([['sonda', 'He llegado a la asamblea. Casi. Ahora sí.', { medio: 'por la radio' }]]));
      await C.hasta(() => M.zona?.id === 'asamblea' && cap.pos.z < -116.5); C.rumbo(null); C.pistas(null); await llega; sonda.mirar(M.camara.position);
      await C.charla([...dice('secuoya', 'Se abre la sesión. Bueno, sigue abierta.'), ['sonda', 'Dos hojas. Se vota con una. La otra se guarda en un libro gordo.'], ['sonda', 'A la izquierda, «antes». A la derecha, «después». Suelta la que quieras donde quieras.']]);
      C.rumbo('Suelta tu hoja en una de las dos columnas.'); C.pistas([[30, 'sonda', 'En el embudo de latón. Está a tu altura. Lo pedí yo.']]); E.abierta = true; const i = est.voto = await C.vivo(new Promise(ok => { E.responde = async x => { E.abierta = false; ok(x); }; })), j = 1 - i; C.guarda(); C.rumbo(null); C.pistas(null); E.gente.forEach(a => { a.callado = true; a.mira(null); });
      const cruje = (k = 0.5) => { E.gente.forEach((a, n) => { a.sacude(k); if (n % 3 === 0) S.sonido.golpe({ tipo: 'madera', en: a.cara, fuerza: 0.09, hz: 0.3 + 0.05 * n }); }); };
      await C.charla([
        1.5, ...dice('secuoya', i ? '8344 a 8345. Ganan los de después.' : '8345 a 8344. Ganan los de antes.'), 1.5, ...dice('nispero', '¿Ya está?'), 0.5, ...dice('secuoya', 'Ya está.'), () => cruje(0.4), 1.7, ...dice('nispero', '¿Y ahora de qué hablamos?'), 0.9, ...dice('fresno', 'Del tiempo.'), 0.4, ...dice('chopo', 'Vivimos en una bóveda. No hace.'), 1.3,
        ...(i ? dice('nispero', 'Soy el más joven de la sala. Me puedo haber equivocado.') : dice('higuera', 'Yo he cambiado de bando once veces. Siempre por educación.')), async () => { C.aparte(() => C.vivo(E.cae(j, CUERPO[i ? 'nispero' : 'higuera'].vota()))); await C.espera(5.6); }, ...(i ? dice('nispero', 'Equivocadísimo.') : dice('higuera', 'Doce.')), 0.5, ...dice('secuoya', 'Empate.'), () => { cruje(0.9); nota(LA, { x: 0, y: 9, z: -127 }, 0.05); }, 1.5,
      ], { mira: false });
      callan('nispero', 'higuera', 'fresno', 'chopo'); C.aparte(() => C.anima(0.5, k => { sonda.regla = 0.5 + 0.4 * k; }));
      await C.charla([['sonda', 'Casi.'], 0.6, ['sonda', 'Ha votado alguien de fuera. En ese caso, el empate lo resuelve la mesa. O sea, yo.'], ['sonda', 'Un momento, que lo calculo.'], async () => { for (const [x, s] of [[0.15, 0.7], [0.8, 0.6], [0.45, 0.5]]) { const a = sonda.regla; S.sonido.golpe({ tipo: 'metal', en: sonda.cara, fuerza: 0.06, hz: 3 }); await C.anima(s, k => { sonda.regla = a + (x - a) * k; }); } }, 0.6, ['sonda', 'Me sale en blanco.'], 0.6, ['sonda', 'Otra vez.', { gesto: 'duda' }], ['ada', '¿Cómo que otra vez?'], 0.5, ['sonda', 'No me consta.']]);
      const r = await C.elige('sonda', 'El acta no puede quedarse así. ¿Qué pongo?', ['Que se decide después de merendar.', 'Que falta una silla.', 'Déjala en blanco.']);
      await C.charla([...(r === 0 ? [['sonda', 'Eso no es una respuesta. Es una hora.', { gesto: 'si' }]] : r === 1 ? [['sonda', '¿Para quién?', { gesto: 'duda' }], ...dice('secuoya', 'Para quien venga a merendar. Y ya luego se decide.')] : [['sonda', 'En blanco, no. Ya tengo una.', { gesto: 'no' }], ...dice('secuoya', 'Que se decida después de merendar. Con lo demás ha funcionado.')]), ['sonda', 'Se vota. ¿Se decide después de merendar?']], { mira: false });
      E.gente.forEach((a, n) => C.aparte(async () => { for (let k = 0; k < 4; k++) { await C.espera(0.2 + 0.23 * ((n * 5 + k * 3) % 7)); a.sacude(1); S.sonido.ruido({ hz: 1500 + 190 * n, q: 0.6, dura: 0.9, fuerza: 0.05, en: a.copa }); } })); C.musica(CLARA); acta(); await C.vivo(cosas.lluvia.cae(9));
      await C.charla([...dice('secuoya', '16.690 a favor. En contra, nadie.'), 0.7, ['sonda', 'Unanimidad.', { gesto: 'susto' }], ['sonda', 'No la había escrito nunca. ¿Lleva hache?'], ['ada', 'No.'], ['sonda', 'Casi se la pongo.'], 0.8, ...dice('chopo', 'Hay hojas por todo el suelo.'), 2.2, ['sonda', 'No pregunto.', { gesto: 'no' }]]);
      S.sonido.campana({ hz: 293.7, dura: 7, fuerza: 0.3 }); S.sonido.campana({ hz: 440, dura: 6, fuerza: 0.17, retraso: 0.5 }); aquieta(true); C.musica(NOCHE); C.aparte(() => C.vivo(piezas.pausa(1, 10))); await C.espera(1.2); await C.radio([...dice('secuoya', 'La pausa. A merendar.')]); await C.espera(3.4); E.gente.forEach(a => a.mira(null));
    }, { hecho: () => { acta(); cosas.lluvia.posa(); aquieta(true); piezas.pausa(1, 0); C.musica(NOCHE); sonda.en(SALA); E.gente.forEach(a => { a.callado = true; }); }, en: { x: 0, y: 0, z: -102, yaw: 0 } });
    E.abierta = false;

    // 5 · hasta el mirador, a oscuras
    const enHueco = () => sonda.en({ x: H.x, y: 0, z: H.z, ry: -PI / 2 });
    await C.paso('paseo', async () => {
      await C.cerca(sonda, 6.5, 3); await C.charla([['sonda', 'Punto uno, cerrado hasta el postre. Ya puedo salir.'], ['sonda', 'El mirador está a ciento veinte saltos. De los míos.']]); C.rumbo('Acompaña a Sextante al mirador.'); saltos = 0;
      C.aparte(() => C.radio([1.5, ['sonda', 'Fui la última en irme. Ciclo 211. Alguien tenía que comprobar a las demás.'], 2.4, ['sonda', 'Ellas apuntaban y yo iba detrás. Casi todas las equis del Atlas son avisos míos.'], ['ada', 'Hay cuatrocientas once. Las he contado.'], ['sonda', 'Casi.'], 1, ['ada', 'Las he contado dos veces.'], 5, ['vega', 'Mira al suelo. Cuando se van los soles, el bosque de abajo enciende la luz y merienda.'], ['sputnik', 'Miau. «¿Qué merienda?»'], ['sonda', 'Luz.'], ['sputnik', 'Mrr. «Pues no.»']]));
      await salta([{ x: 0.4, z: -124 }, { x: 0, z: -110.5 }, { x: 0, z: -106 }, { x: 1.7, z: -98 }, { x: 1.7, z: -83.6 }, { x: 3.2, z: -82 }, { x: 13.5, z: -82 }, { x: 18, z: -81.9 }, { x: 23.5, z: -81.3 }, { x: H.x, z: H.z }]); await C.vivo(sonda.encara({ x: 18, z: -82 }, 0.7)); await C.cerca(sonda, 6, 3); await C.charla([['sonda', `Han sido ${saltos}. Casi.`]]);
    }, { hecho: enHueco, en: { x: 0, y: 0, z: -125.5, yaw: 0 } });

    // 6 · tres luces, tres rayas
    const RAYA = O.map(v => { const a = V(v.pivote.x, 0, v.pivote.z), d = V(H.x - a.x, 0, H.z - a.z).normalize(), q = a.clone().sub(V(MIRADOR.x, 0, MIRADOR.z)), b = q.dot(d), t = -b + Math.sqrt(Math.max(0, b * b - q.lengthSq() + 5.44 ** 2)); return [a.clone().addScaledVector(d, 0.5), a.clone().addScaledVector(d, t)]; }), raya = (n, k = 1, luz = 1) => T.pon(n, RAYA[n][0], RAYA[n][0].clone().lerp(RAYA[n][1], Math.max(0.01, k)), k > 0 ? luz : 0), iV = l => O.indexOf(l.v);
    /** Quien mira por un visor, ¿cuánto se desvía de ese rumbo? En radianes: x hacia la izquierda, y hacia arriba. */
    const desvio = (v, yaw, alza) => ({ x: wrap(yaw - v.yaw) * Math.cos(alza), y: alza - v.pitch }), PELO = 1.05 * GR;
    /** Espera a que la luz esté en el centro de la cruz un momento. Mientras, `ayuda` corrige, que es lo suyo. */
    const centrada = (v, yaw, alza, { seg = 1.1, margen = PELO, quien = 'sonda' } = {}) => { let t = 0, calla = 2.6, casi = 0, perdido = 0; return C.hasta(dt => {
      if (O.usa !== v || v.cerrando) { t = 0; return false; } const e = desvio(v, yaw, alza), l = Math.hypot(e.x, e.y); calla -= dt; perdido += dt; if (l < margen) { t += dt; return t > seg; } t = Math.max(0, t - dt * 2); if (calla > 0 || M.hud.conversando) return false;
      const h = Math.abs(e.x) > Math.abs(e.y) ? (e.x > 0 ? 'a la izquierda' : 'a la derecha') : e.y > 0 ? 'hacia arriba' : 'hacia abajo'; if (l < 3.6 * GR) { calla = 4.2; C.radio([[quien, casi++ ? `Un pelo ${h}.` : 'Casi.']], { siempre: false }); } else if (perdido > 7) { calla = 5; C.radio([[quien, `Más ${h}.`]], { siempre: false }); } return false; }); };
    const fija = async (l, v) => { v.libre = false; await C.vivo(v.apunta(l.yaw, l.alza, 0.35)); }, reposa = si => LUCES.forEach((x, i) => { const l = cosas.luces[i], v = l.v; if (si) v.pon(l.yaw, l.alza); else if (!ya(l.id)) v.pon(l.yaw + l.de[0], l.alza + l.de[1]); v.libre = !si; });
    await C.paso('medir', async () => {
      reposa(false); const van = () => cosas.luces.filter(l => ya(l.id)).length, rumbo = () => C.rumbo(van() ? `Mide las tres luces con los visores. Van ${van()} de 3.` : 'Mide las tres luces con los visores.');
      await C.cerca(sonda, 6.5, 3); if (!van()) await C.charla([['sonda', 'Yo me pongo aquí. Aquí no hay nada.'], ['sonda', 'Tres luces conocidas y tres ángulos. Donde se cruzan las rayas está lo que falta.'], ['vega', 'Telmo, Lumen y Gélida. Os paso los rumbos. Las tres las conoces.'], ['sonda', 'Cada visor tiene la suya. Ponla en el centro de la cruz y no respires.'], 0.4, ['sonda', 'Bueno. Respira.']]);
      rumbo(); C.pistas([[45, 'sonda', 'Los visores son esos tres tubos de latón. Se mira por el lado estrecho.'], [100, 'vega', 'Telmo está junto a Verdanza. Lumen, encima del vivero. Gélida, en el borde de Verdalia.']]);
      const COMENTA = [[['sonda', 'Una. Una raya no es un sitio. Es una dirección.']], [['vega', 'Dos. Y se cruzan.'], ['sonda', 'Eso es una equis. Una equis quiere decir «mirad otra vez». Falta la tercera.']], []];
      for (const l of cosas.luces) C.aparte(async () => { while (!ya(l.id)) { await C.evento('visor', d => d.id === l.visor && d.abre); if (!ya(l.id)) await C.radio([['sonda', l.dice]], { siempre: false }); } });
      let antes = Promise.resolve(); await C.todo(cosas.luces.map((l, i) => C.parte(l.id, async () => {
        const v = l.v; await centrada(v, l.yaw, l.alza); await fija(l, v); [LA, DO, MI].slice(0, i + 1).forEach((hz, k) => S.sonido.campana({ hz, dura: 2.6, fuerza: 0.08, retraso: k * 0.22 })); C.aparte(() => C.anima(0.5, k => { sonda.regla = 0.2 + 0.3 * i + 0.1 * k; })); C.radio([['sonda', 'Ahí.', { gesto: 'si' }]], { siempre: false }); await C.espera(1.5); await C.vivo(O.suelta());
        antes = antes.then(() => C.anima(1.5, k => raya(iV(l), k))); S.sonido.tono({ hz: 220, a: 440, dura: 1.6, forma: 'sine', fuerza: 0.035, ataque: 0.2, eco: 1, en: H }); await antes; nota([LA, DO, MI][i], H, 0.09);
      }, { hecho: () => { raya(iV(l), 1); l.v.pon(l.yaw, l.alza); l.v.libre = false; } }).then(async () => { rumbo(); const n = van(); if (n < 3) await C.radio(COMENTA[n - 1]); })));
      C.rumbo(null); C.pistas(null); await C.charla([0.5, ['sonda', 'Tres.'], 1.1, ['vega', 'Las tres se cruzan en el mismo punto.'], 1, ['vega', 'Debajo de Sextante.', { mira: H }], 1.4, ['sonda', 'Casi.']]);
    }, { hecho: () => { reposa(true); O.forEach((_, i) => raya(i, 1)); }, en: { x: 22.4, y: 0, z: -81.8, yaw: -PI / 2 } });
    O.forEach(v => { v.libre = false; });

    // 7 · quien está de pie desde el 989
    const sube = () => { tab.position.set(TAB1.x, 0.004, TAB1.z); tab.rotation.set(0, TAB1.ry, 0); tab.visible = true; }, sentada = { x: TAB1.x, y: ASIENTO - 0.275, z: TAB1.z };
    await C.paso('silla', async () => {
      await C.cerca(sonda, 7, 3); await C.charla([['vega', 'No es casi, Sextante. Es ahí mismo.'], ['sonda', 'De eso quería hablar. Dentro de un rato. O de un ciclo.', { gesto: 'duda' }], 0.6, ['sonda', 'No me puedo quitar. Estoy tapando una cosa.'], ['sputnik', 'Mrrau. «Lleva de pie desde el 989. A mí me duelen las patas de verla.»']]);
      C.rumbo('Busca un asiento para Sextante.'); C.pistas([[22, 'sputnik', 'Miau. «Hay un taburete junto a la mesa de las cartas. Lo he probado.»'], [60, 'ada', 'El cojín morado. A la izquierda de la puerta, según se entra.']]);
      await C.toque({ id: 'taburete', en: { x: TAB0.x, y: ASIENTO, z: TAB0.z }, texto: 'Coger el taburete', radio: 2.1, tol: 0.45, atraves: true }); S.sonido.golpe({ tipo: 'madera', fuerza: 0.3, hz: 1.3 }); let k0 = 0; const de = tab.position.clone(), r0 = tab.rotation.y, a = V(), quita = C.vigila(dt => { k0 = Math.min(1, k0 + dt / 0.45); const c = M.camara.position, y = M.capitan.yaw, e = k0 * k0 * (3 - 2 * k0), z = Math.sin(performance.now() / 160) * 0.008 * Math.min(1, Math.hypot(cap.vel.x, cap.vel.z)); a.set(c.x - Math.sin(y) * 0.8, c.y - 0.87 + z, c.z - Math.cos(y) * 0.8); tab.position.lerpVectors(de, a, e); tab.rotation.y = r0 + wrap(y - r0) * e; });
      C.rumbo('Ponlo al lado de Sextante.'); C.pistas(null); await C.toque({ id: 'pon-taburete', en: { x: TAB1.x, y: 0.12, z: TAB1.z }, texto: 'Poner el taburete', radio: 2.2, tol: 0.6, atraves: true }); quita(); C.rumbo(null); { const p = tab.position.clone(), r = tab.rotation.y; await C.anima(0.55, k => { tab.position.set(p.x + (TAB1.x - p.x) * k, p.y + (0.004 - p.y) * k + 0.1 * Math.sin(PI * k), p.z + (TAB1.z - p.z) * k); tab.rotation.y = r + wrap(TAB1.ry - r) * k; }); } sube(); S.sonido.golpe({ tipo: 'madera', en: tab.position, fuerza: 0.45, hz: 1.1 });
      await C.charla([0.5, ['sonda', '¿Para quién es?', { mira: tab }], ['sonda', 'No constan visitas.'], 1.2, ['sonda', 'Ah.', { gesto: 'susto' }]]);
      lapiz.pon({ error: 1, mio: 1 }); C.aparte(() => C.anima(1.6, k => O.forEach((_, i) => T.luz(i, 1 - 0.95 * k)))); { const p = sonda.raiz.position.clone(), r = sonda.raiz.rotation.y, d = wrap(Math.atan2(cap.pos.x - sentada.x, cap.pos.z - sentada.z) - r); await C.anima(0.62, k => { sonda.raiz.position.set(p.x + (sentada.x - p.x) * k, p.y + (sentada.y - p.y) * k + 0.42 * 4 * k * (1 - k), p.z + (sentada.z - p.z) * k); sonda.raiz.rotation.y = r + d * k; }, k => k); sonda.en(sentada); S.sonido.golpe({ tipo: 'tela', en: sentada, fuerza: 0.5 }); S.sonido.golpe({ tipo: 'madera', en: sentada, fuerza: 0.2, hz: 1.5 }); } await C.espera(0.9);
      const r = await C.elige('sonda', 'Es la primera vez que me siento. ¿Así?', ['Casi.', 'Así.', 'Más o menos.']); await C.charla([['sonda', ['Eso lo digo yo.', 'Así. Lo apunto: «así».', 'Esa medida no la tenía. Me la quedo.'][r], { gesto: 'si' }]]);
      C.rumbo('Mira lo que había debajo.'); C.pistas([[20, 'ada', 'En el suelo, donde estaba ella. Hay algo escrito a lápiz.']]); await C.toque({ id: 'leer-hueco', en: { x: H.x, y: 0.02, z: H.z }, texto: 'Leer lo que pone', radio: 2.4, tol: 0.55, atraves: true }); C.rumbo(null); C.pistas(null);
      await C.charla([['ada', '«Error mío. 989.» Es su letra.'], 0.6, ['sonda', 'Revisé a las otras doce. Las doce, bien. Luego apunté hacia dónde miraban. Nadie me lo había pedido.', { mira: H }], ['sonda', 'Todas al mismo sitio. Y en ese sitio, nada. Así que el error tenía que ser mío.', { mira: H }], ['tuerca', 'Hmpf. ¿Y te pusiste encima?'], ['sonda', 'Para que no tropezara nadie.']]); await C.espera(0.7);
      await C.charla([['vega', 'En el Atlas no hay nada.'], ['sonda', 'Casi. Donde no hay nada, el Atlas pone «nada». Aquí no pone nada.'], ['vega', 'Es lo mismo.'], ['sonda', 'Es lo mismo que decir que lo hay.', { gesto: 'si' }], 0.9, ['sonda', 'Entonces le falta la equis. ¿La pones tú?', { mira: H }]]);
      C.rumbo('Marca la equis.'); await C.toque({ id: 'equis', en: { x: H.x, y: 0.02, z: H.z }, texto: 'Marcar la equis', radio: 2.4, tol: 0.55, atraves: true }); C.rumbo(null); for (const n of [0, 1]) { for (let q = 0; q < 5; q++) S.sonido.ruido({ hz: 2400 + 300 * q, q: 2.4, dura: 0.1, fuerza: 0.06, en: H, retraso: q * 0.09 }); await C.anima(0.55, k => lapiz.pon({ equis: n + k })); await C.espera(0.25); }
      await C.charla([0.5, ['ada', 'Cuatrocientas doce.'], ['sonda', 'Ahora sí.', { gesto: 'si' }]]);
    }, { hecho: () => { O.forEach((_, i) => T.luz(i, 0.05)); sube(); sonda.en({ ...sentada, ry: -PI / 2 }); lapiz.pon({ error: 1, mio: 1, equis: 2 }); }, en: { x: 25.2, y: 0, z: -80.3, mira: sonda } });

    // 8 · mirar, sin medir
    const mirando = () => { sonda.raiz.rotation.y = Math.atan2(VEN.x, VEN.z); sonda.visor = 1; sonda.mirar(null); }, ve = O.verdanza;
    await C.paso('mirar', async () => {
      await C.cerca(sonda, 6, 3); await C.charla([['sonda', 'Hacia allí miramos las trece. Yo nunca he mirado. Solo lo he medido.'], ['sonda', 'El visor de Verdanza llega. Yo miro con el mío.']]); C.aparte(() => C.vivo(sonda.encara({ x: sentada.x + VEN.x * 9, z: sentada.z + VEN.z * 9 }, 1.2))); C.aparte(() => C.anima(1.4, k => { sonda.visor = k; })); C.aparte(() => C.vivo(ve.apunta(VENY - 0.13, VENP - 0.09, 2.2))); O.forEach(v => { v.libre = v === ve; });
      C.rumbo('Mira por el visor hacia donde miran las trece.'); C.pistas([[30, 'vega', 'Es el visor que apunta a Verdanza. Lo he girado un poco.']]); await centrada(ve, VENY, VENP, { seg: 1.4, margen: 1.5 * GR, quien: 'vega' }); ve.libre = false; C.rumbo(null); C.pistas(null); await C.vivo(ve.apunta(VENY - 0.012, VENP - 0.008, 0.7)); await C.espera(1.4);
      const r = await C.elige('sonda', '¿Qué ves?', ['Una luz pequeña.', 'Nada.', 'Casi nada.'], { mira: false });
      await C.charla([['sonda', ['Yo también. Coincidimos.', 'Eso puse yo. Espera un poco más.', 'Casi nada no es nada. De eso entiendo.'][r]], 1.6, ['vega', 'No parpadea. Las estrellas parpadean.'], ['ada', '¿Sale en algún catálogo?'], ['vega', 'En ninguno.'], 1.6, ['sonda', 'Guau.'], 0.6, ['sonda', '¿Lleva hache?'], ['ada', 'Tampoco.']], { mira: false }); C.musica(CLARA); await C.espera(1.2); await C.vivo(O.suelta());
      C.aparte(() => C.anima(1, k => { sonda.visor = 1 - k; })); await C.cerca(sonda, 7, 3); await C.vivo(sonda.encara(cap.pos, 1)); await C.charla([['sonda', 'Lo de «error» lo retiro.', { mira: H }], async () => { for (let q = 0; q < 6; q++) S.sonido.ruido({ hz: 900 + 120 * (q % 2), q: 1.2, dura: 0.12, fuerza: 0.06, en: H, retraso: q * 0.16 }); await C.anima(1.1, k => lapiz.pon({ borra: k })); }, 0.4, ['sonda', 'Lo de «mío» lo dejo.', { mira: H }]]);
    }, { hecho: () => { lapiz.pon({ error: 1, mio: 1, equis: 2, borra: 1 }); C.musica(CLARA); }, en: { x: 26.0, y: 0, z: -79.8, mira: sonda } });

    // 9 · lo que lleva dentro
    await C.paso('tapa', async () => {
      await C.cerca(sonda, 2.8, 1.8); await C.charla([['sonda', 'Me falta revisar una cosa: mi espalda. Llevo una tapa y no me llega el arco.']]); const c = cap.pos, p = sonda.raiz.position; C.rumbo('Abre la tapa de Sextante.'); await C.vivo(sonda.encara({ x: 2 * p.x - c.x, y: 0, z: 2 * p.z - c.z }, 1.3));
      await C.toque({ id: 'tapa', en: { x: p.x, y: p.y + 0.55, z: p.z }, texto: 'Abrir la tapa', radio: 2.2, tol: 0.7, atraves: true }); C.rumbo(null); S.sonido.golpe({ tipo: 'metal', en: p, fuerza: 0.3, hz: 1.9 }); await C.anima(0.8, k => { sonda.tapa = k; }); await C.espera(0.7); await C.pliegue(); await C.vivo(sonda.encara(cap.pos, 1.1)); C.aparte(() => C.anima(0.6, k => { sonda.tapa = 1 - k; }));
      await C.charla([['sonda', '«Se saca otra.» Entonces lo del taburete estaba en regla.', { gesto: 'si' }], ['sonda', 'Treinta y siete ciclos de pie, y lo ponía en mi espalda.'], ['tuerca', 'Hmpf. Las instrucciones siempre van detrás.']]);
    }, { en: { x: 26.9, y: 0, z: -80.2, mira: sonda } });

    // 10 · un pisapapeles
    await C.paso('recuerdo', async () => {
      const o = cosas.recuerdo, g = o.grupo; await C.cerca(sonda, 4.5, 3); C.aparte(async () => { S.sonido.campana({ hz: 440, dura: 6, fuerza: 0.24 }); await C.vivo(piezas.pausa(0, 9)); aquieta(false); }); 
      await C.charla([['ada', 'Vuelve la luz. Nadie ha terminado de merendar.'], ['sonda', 'Se amplía la merienda.', { gesto: 'saludo' }], 0.4, ['sonda', 'Toma. Es un pisapapeles. Para las dudas, que se vuelan.'], async () => { g.visible = true; const y = g.position.y; await C.anima(0.5, k => { g.position.y = y + 0.5 * (1 - k) * (1 - k); g.rotation.y = -PI / 2 + 3 * (1 - k); }); S.sonido.golpe({ tipo: 'metal', en: H, fuerza: 0.35, hz: 1.4 }); }]);
      C.rumbo('Coge la equis de latón.'); C.pistas([[30, 'sputnik', 'Mrrp. «En el suelo. Encima de la otra equis.»']]); await C.coge(o); C.recuerdo(); C.rumbo(null); C.pistas(null);
      await C.charla([['sonda', 'Los dos brazos miden lo mismo. Lo he comprobado dos veces.'], ['tuerca', 'Hmpf. Mide dos veces. Esa puede mirar cómo aparco.'], ['sonda', 'Yo me quedo un rato aquí sentada. Mirando. Sin medir.'], 0.6, ['sonda', 'Casi sin medir.', { gesto: 'saludo' }]]);
      C.aparte(async () => { await C.vivo(sonda.encara({ x: sentada.x + VEN.x * 9, z: sentada.z + VEN.z * 9 }, 1.4)); await C.anima(1.2, k => { sonda.visor = k; }); }); piezas.calla(0);
    }, { hecho: () => { piezas.pausa(0, 0); aquieta(false); mirando(); piezas.calla(0); }, en: { x: 26.2, y: 0, z: -80.0, mira: sonda } });
    O.forEach(v => { v.libre = true; }); piezas.sinPausa = false; E.abierta = true; E.responde = null; E.gente.forEach(a => { a.callado = false; }); C.rumbo('Vuelve a la Libélula cuando quieras.');
  },
  /** Cuando se vuelve de visita: ha vuelto a la mesa, con el taburete. */
  visita(C) {
    const { sonda, S } = C, tab = C.cosas.taburete, D = ['Siguen merendando. No me quejo. Casi.', 'Se ha abierto un punto dos: si una silla cuenta como silla antes o después de sentarse.', 'He ido a ver la equis. Sigue donde la dejaste. Lo he comprobado.', 'Te toca mover. No es una queja. Es un dato.', 'Hoy no he corregido a nadie. Casi.'];
    tab.position.set(MESA.x, MESA.y + 0.002, MESA.z); sonda.en({ ...MESA, y: MESA.y + ASIENTO - 0.275 }); sonda.visor = 0;
    C.usa({ id: 'sextante', en: sonda, texto: 'Hablar con Sextante', radio: 3.6, tol: 0.5, atraves: true, hacer: (_, n) => C.charla([['sonda', D[n % D.length], { gesto: n % 2 ? 'duda' : 'saludo' }]]) }); void S;
  },

  // ——— de vuelta ———
  async vuelta(C) {
    await C.charla([
      ['pulcro', '¡Bip! ¡Hojas en las botas! ¡Tres! ¿Las cuento antes o después de recogerlas?'], 1.2,
      ['ada', 'Después de merendar.'],
      ['vega', 'Trece miradas y un cruce. Ya tengo el sitio. Lo que no tengo es qué poner en él.', { gesto: 'duda' }],
      ['ada', 'He repasado mi llamada. En las dos comas llevaba razón ella. No hace falta que se entere.'],
      ['tuerca', 'Los brazos de esta equis miden lo mismo. Hmpf. Tres veces lo he comprobado.'],
    ]);
  },
};
