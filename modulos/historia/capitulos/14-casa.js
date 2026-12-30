// 14-casa.js · (Destripa el final: ver GUION-FINAL.md.) «¡A merendar!». Una casa con la luz dada, una hoja que faltaba, tres notas y un silencio. Y quien contesta.
import * as THREE from 'three';
import { quienSonda } from '../personajes/sondas.js';
import { dibujaHoja } from '../historia/casita.js';
import { crearNana } from '../historia/nana.js';
import { FRASES } from '../historia/pliegues.js';
import { SALIDA } from '../historia/partida.js';
import { SIN_TITULO } from '../historia/ultima.js';
import { crearVoz } from '../../pecios/tarareo.js';
import { MESA } from '../sitios/casa/cocina.js';
import { mundito } from '../sitios/casa/mundito.js';
import { ponReparto, enManos, ENTRAN } from '../sitios/casa/reparto.js';
import { V, Tr, lim, esc, mez, puntoCamino, altura, LLEGADA, LLEGADA_Y, PORCHE } from '../sitios/casa/medidas.js';

const PI = Math.PI, COLOR = '#ffc27a', ANTES = 'La hoja 991', TITULO = '¡A merendar!', CARTEL = V(-0.2, LLEGADA_Y + 1.62, 38.9), BANCO = { x: -4.1, y: 0.47, z: 1.42 }, SILLA = { x: 8.02, y: 0.47, z: MESA.z };
/** Donde se mete Sputnik: la zapatilla grande de la izquierda, mirando a la puerta. */
const ZAPATILLA = { x: 2.46, y: 0.13, z: -0.98, ry: -1.19 }, ALFOMBRA = { x: 2.2, y: 0.03, z: -1.1, ry: -1.1 };
/** La última estrofa. No ha sonado nunca. */
const ULTIMA = [['la', 0, 0.86], ['do', 0.73, 0.86], ['mi', 1.46, 0.95], [880, 2.3, 1.5], ['mi', 3.7, 0.86], ['do', 4.43, 0.95], ['la', 5.3, 2.4]];
const MUSICA = {
  fuera: { raiz: 110, compas: 14.6, brillo: 420, fuerza: 0.2, densidad: 0.35, acordes: [[-12, 0, 7, 15], [-16, -4, 3, 12]] },
  dentro: { raiz: 110, compas: 14.6, brillo: 760, fuerza: 0.34, densidad: 0.9, acordes: [[-9, 3, 7, 12], [-16, -4, 3, 12], [-12, 0, 7, 15], [-16, -4, 3, 8]] },
  tarde: { raiz: 110, compas: 14.6, brillo: 1100, fuerza: 0.46, densidad: 1.1, acordes: [[-9, 3, 7, 12], [-4, 3, 8, 12], [-14, 5, 10, 14], [-9, 3, 10, 15]] },
};
/** Lo que pone al pie de la hoja, cuando ya está entera. */
/** Cuánto se aclara el papel: en las manos, con su luz dada, y bajo la lámpara del atril, para que case con la página. */
const CLARA = [[0.84, 0.82, 0.86], [1.4, 1.48, 1.5]];
const AL_PIE = 'Cuando esté la mesa puesta, se toca la campana. Tres notas. Y luego se calla, para oír quién contesta.';
/** Lo que se lee en cada abertura del libro. */
const HOJAS = ['Una portada sin título. A lápiz, al lado: «ya se nos ocurrirá».', 'La Hoja Conocida. «Cuando llegamos, estaba encendido.»', '«Aquí hay dragones.» «¿Los has visto?» «No, pero sería una pena.»', '«Volver con calma.» Y al lado: «Esto no debería existir. Comprobado.»', '«Aquí caen deseos.» Más abajo, otra letra: «Y algún paraguas.»', 'Las trece. «Salió»: todas. «Vino a merendar»: en blanco.', 'Hoja 990. «Y por aquí, a casa.»'];

/** Lo que decía cada papel, y dónde está. [punto, radio, letrero, lo que se ve] */
const COSAS = {
  cometa: [CARTEL, 2.8, 'Leer el cartel', '«ESE» va recto. «EL OTRO» da un rodeo.'],
  farolillo: [V(PORCHE.farol.x, 3.4, PORCHE.farol.z), 4.6, 'Mirar el farol', 'Está apagado. De momento.', 'Encendido. Se ha movido alguien.'],
  lirio: [V(-0.9, 5.4, -9.9), 8.4, 'Mirar por la ventana', 'A esta hora entra otra cosa: una galaxia entera.', 'Entra la luz de media tarde. Era verdad.'],
  paciencia: [null, 2.3, 'Mirar la tetera', 'Está a punto. Le falta un minuto. Lleva siglos faltándole.', 'Todavía quema un poco.'],
  marea: [V(-0.86, 0.62, MESA.z), 2.3, 'Mirar el barreño', 'Tiene un nombre escrito. Y el agua, a la altura justa.'],
  duermevela: [null, 2.4, 'Abrir el arcón', 'Mantas. De tres tallas, dobladas en cuatro.'],
  linterna: [null, 2.6, 'Abrir la alacena', 'No estaba cerrada con llave. No hay llave.'],
  nana: [null, 2.5, 'Mirar el horno', 'Huele a lo que dice Sputnik desde el principio.', 'Vacío. Y todavía huele.'],
  polilla: [V(MESA.x, 3.4, MESA.z), 4.8, 'Mirar la lámpara', 'Está dada. No parece un descuido.'],
};

/** Lo que contesta cada una desde donde esté. */
const CONTESTA = {
  farolillo: ['Ya enciendo yo.'], lirio: ['Aquí la luz es buena. Pero voy.'], paciencia: ['Distancia a casa: distinta. Distinta. Distinta.'], vigia: ['Novedad.'], marea: ['Ha terminado la pieza. Aplauden. Voy.'], cometa: ['Voy despacio. Guardadme.'], grulla: ['Ya doy la vuelta.'],
  errante: ['Esto sí que lo había visto.'], duermevela: ['Ya, ya. Ya estoy.'], linterna: ['¿Qué hay dentro?'], nana: ['Mmm. Mmm, mmm. Voy.'], polilla: ['Casa. Casa. Casa.'], sextante: ['Revisado. Todo cuadra.', 1.5, 'Todo.'],
};
/** Y lo que dice al llegar. */
const LLEGA = {
  lirio: 'Fui la primera. Hoy, también.', paciencia: 'Distancia a casa: cero. Otra vez, por si acaso: cero.', vigia: 'Pies: limpios. Los que tengo. Consta.', grulla: 'Por este lado hay gente. Por el otro, también.', marea: '(…)', linterna: '¿Y eso qué tiene dentro?', polilla: 'Luz. Luz. Luz.', nana: 'Mmm. Hola.',
  sextante: 'Doce. Falta una. Perdón: falta Cometa Azul.', duermevela: '¿Ya es… hoy?', errante: 'Hola. He entrado por detrás. Hola.', farolillo: '¿Tú también las has oído? Las tres.', cometa: 'Voy, voy. No. Espera. Ya.',
};
/** Ya en la mesa, de una en una y sin prisa. */
const HABLA = {
  lirio: ['Luz: de media tarde. Hora: la de siempre. Ficha completa.', 'He visto muchas luces buenas. Esta es la que yo decía.'],
  paciencia: ['Medición 14: con visita. Otra vez, por si acaso: con visita.', 'Siempre marcaba once grados. No estaba roto. Es la alacena.'],
  farolillo: ['¿Tú también las has oído? Las tres. Y luego, el silencio. Me gusta el silencio.', 'El del porche lo he encendido yo. ¿Se ve desde lejos?'],
  vigia: ['Parte de hoy. Sillas: catorce. Ocupadas: todas. Consta.', 'He dejado la guardia un rato. No ha pasado nada. Bueno. Ha pasado esto.'],
  marea: ['(…)', 'Aquí se puede hablar. Pero mira qué bien se oye.'],
  cometa: ['Vine por el bueno. Se tarda más. Qué bien.', 'Luego me voy. No. Espera. Luego. Ahora estoy.'],
  grulla: ['La 991 la doblé yo. No me dejaron mirar. Ahora ya he mirado.', 'Por el otro lado, esta mesa es un barco.'],
  errante: ['Hola. Me he perdido todos los días. Y mira. Hola.', '¿Esto ya lo había visto? Esto, sí. Precioso.'],
  duermevela: ['Estoy despierta. Casi… toda.', 'Esta vez, cuando han llamado, he dicho que… sí.'],
  linterna: ['He mirado dentro de la casa. Estábamos nosotras.', '¿Y eso qué tiene dentro? Miga. ¿Y dentro de la miga?'],
  nana: ['Mmm. Era para esto. La canción.', 'A mi cajita le faltaba un trozo. Era este.'],
  polilla: ['Luz. Luz. Amigas.', 'También hay esto. Ah.'],
  sextante: ['He contado las sillas. Y las he vuelto a contar. Perdón. Es que me gusta.', 'Este sitio no estaba en ninguna hoja. Casi. Ahora está en una.'],
};
/** Otro día, otra nota: [lo que pone en la puerta, lo que se lee]. */
const NOTAS = [
  [['Hemos salido', 'un momento.', null, 'Hoy hay', 'bizcocho', 'de limón.'], 'Hemos salido un momento. Hoy hay bizcocho de limón.'],
  [['Volvemos', 'enseguida.', null, 'Hay mantas.', 'Hay luz.', 'Hay gato.'], 'Volvemos enseguida. Hay mantas. Hay luz. Hay gato.'],
  [['Hemos ido', 'a por leche.', null, 'La campana', 'funciona.', 'Prueba.'], 'Hemos ido a por leche. La campana funciona. Prueba.'],
  [['Hemos salido', 'un momento.', null, 'Si oyes', 'pasos, somos', 'nosotros.'], 'Hemos salido un momento. Si oyes pasos, somos nosotros.'],
  [['Hemos ido', 'a mirar la', 'galaxia de', 'al lado.', null, 'Pasa, pasa.'], 'Hemos ido a mirar la galaxia de al lado. Pasa, pasa.'],
  [['Volvemos', 'para cenar.', null, 'O para', 'desayunar.', 'Uno de dos.'], 'Volvemos para cenar. O para desayunar. Uno de dos.'],
  [['Hemos salido', 'un momento.', null, 'No recojas.', 'Que luego', 'no nos vemos.'], 'Hemos salido un momento. No recojas, que luego no encontramos nada.'],
];

const papel = id => ({ ...quienSonda(id), medio: 'en su papel' }), lejos = id => ({ ...quienSonda(id), medio: 'desde muy lejos' }), Z = { medio: 'desde la zapatilla' };

export const capitulo = {
  id: 'casa', n: 14, titulo: TITULO, rotulo: ANTES, dado: 20, color: COLOR,
  mundo: { nombre: ANTES, donde: 'No sale en el Atlas', aspecto: { aire: false, luz: '#5a4c9c', sol: [-0.5, 0.6, 0.35], giro: -0.02 }, modelo: mundito },
  sitio: () => import('../sitios/casa.js'), luz: new URL('../sitios/casa.luz.json', import.meta.url).href,
  viaje: { aLaPrimera: true, visita: [['sputnik', 'Mrrau. «El camino ya me lo sé. No está en ningún sitio.»'], ['sputnik', 'Prrr. «Hoy huele a té.»']], charla: [['sputnik', 'Mrrp. «Ha arrancado a la primera. No se lo cuentes a Tuerca.»'], ['sputnik', 'Mrrau. «No habla nadie. Así se oye el motor.»'], ['sputnik', 'Mau. «Esa estrella no parpadea. La he visto trece veces.»'], ['sputnik', 'Prrr. «Huele cada vez más.»']] },

  preparar(S, { puntos, piezas }) {
    COSAS.paciencia[0] = puntos.tetera; COSAS.duermevela[0] = piezas.arcon.punto; COSAS.linterna[0] = puntos.alacena; COSAS.nana[0] = puntos.horno;
    return ponReparto(S, { puntos, piezas });
  },

  async jugar(C) {
    const { S, M, hud, gato, puntos, piezas, cosas, partida: P } = C, e = C.estado, cap = S.capitan, son = S.sonido, { atlas, puerta, farol, hora, campanas, cuerda, reloj, alacena, arcon, horno, bizcocho, olor, zapatillas, pasillo } = piezas, R = cosas.reparto.con(C), hecho = p => P.hecho('casa', p), fin = P.fin('casa'), vistas = new Set(e.vistas || []), tactil = M.tactil;
    const dentro = () => cap.pos.z < -0.35 && cap.pos.z > -10.4 && cap.pos.x > -5.8 && cap.pos.x < 13, dCasa = () => Math.hypot(cap.pos.x, cap.pos.z), F = C.f = { libre: true, abierta: false, sentado: null, cuerda: false, atril: false, mesa: false };
    // el nombre de verdad no se sabe hasta que alguien contesta
    if (hecho('campana')) e.titulo = 1; const titulo = () => { M.subtitulo = e.titulo ? TITULO : ANTES; }; titulo(); C.rumbo = t => hud.rumbo(e.titulo ? TITULO : ANTES, t || '', COLOR);

    // ——— cómo suena ———
    const viento = son.fondo({ tipo: 'viento', fuerza: 0.18 }), lumbre = son.fondo({ tipo: 'fuego', fuerza: 0.3, en: puntos.horno, alcance: 11 }), nana = crearNana(S, { voces: [], fuerza: 0, llamada: 0 }); let suena = null, calla = false, soplo = -1;
    const musica = k => { if (suena !== k) { suena = k; C.musica(k ? MUSICA[k] : null); } };
    C.vigila(() => { const v = calla ? 0 : dentro() ? 0.05 : 0.18; if (v !== soplo) { soplo = v; viento.fuerza(v, 1.2); lumbre.fuerza(calla ? 0.05 : 0.3, 1.2); } });
    // las campanas se balancean un rato
    const cuerda0 = cuerda.position.y; let tira = 0; C.vigila(dt => { for (const b of campanas) { b.v += (-b.k * 30 - b.v * 0.9) * dt; b.k += b.v * dt; b.g.rotation.x = b.k * 0.3; } tira = Math.max(0, tira - dt * 1.5); cuerda.position.y = cuerda0 - 0.26 * Math.sin(PI * lim(tira)); });
    const nota = i => { const b = campanas[i]; b.v += 4.6; tira = 1; son.campana({ hz: b.hz, dura: 5, fuerza: 0.17, en: b.punto, alcance: 60 }); son.golpe({ tipo: 'tela', en: puntos.cuerda, fuerza: 0.3, hz: 0.8 }); };

    // ——— cada una mira a quien habla, y el capitán también, si está de charla ———
    C.alDecir = (q, texto) => { if (typeof q !== 'string') return; R.atiende(q, 1.7 + texto.length * 0.052); const o = cosas.sondas[q]; if (!o?.visible || !M.enCharla) return; const a = o.cara, d = a.clone().sub(M.camara.position).normalize(); if (d.dot(M.capitan.mira) < 0.86) C.mira(a.setY(a.y - 0.12), 0.9); };

    // ——— lo que decían los papeles, y dónde está ———
    const ve = (id, en, aviso) => {
      if (vistas.has(id)) { if (aviso) C.aviso(aviso); return; } vistas.add(id); e.vistas = [...vistas]; P.guarda();
      return C.radio([() => { R.motivo(id, en, 1.1); }, [papel(id), FRASES[id]], () => { if (aviso) C.aviso(aviso); }, ...(id === 'nana' && F.gato ? [['sputnik', 'Mrrau. «Le falta poco. Yo espero aquí.»', Z]] : []), ...(vistas.size === 13 ? [0.6, ['sputnik', 'Mau. «Todo lo que decían los papeles. Palabra por palabra.»', F.gato ? Z : {}]] : [])]);
    };
    for (const [id, [en, radio, texto, a, b]] of Object.entries(COSAS)) C.usa({ id, en, radio, tol: 0.42, atraves: id === 'nana' || id === 'paciencia' || id === 'marea' || id === 'polilla' || id === 'farolillo' || id === 'cometa', texto, cuando: () => F.libre && (id !== 'linterna' || alacena.k < 0.5) && (id !== 'duermevela' || arcon.k < 0.5) && (id !== 'nana' || !F.horno) && (id !== 'paciencia' || !F.tetera), async hacer() {
      if (id === 'linterna') await C.vivo(alacena.abre()); if (id === 'duermevela') { son.golpe({ tipo: 'madera', en, fuerza: 0.5, hz: 0.8 }); await C.anima(1.3, k => arcon.pon(k)); } ve(id, en, b && (id === 'lirio' ? hora.k < 0.5 : id === 'farolillo' ? farol.k > 0.5 : id === 'nana' ? hecho('bizcocho') : hecho('te')) ? b : a);
    } });
    if (vistas.has('linterna')) alacena.pon(1); if (vistas.has('duermevela')) arcon.pon(1);
    // el pasillo no se mira: se cruza
    C.vigila(() => { if (!F.libre) return; const p = cap.pos; if (!vistas.has('grulla') && Math.abs(p.x - 8.45) < 1.7 && p.z < -9.9 && p.z > -12.4) ve('grulla', V(8.45, 2, -11.4), 'Por este lado, un pasillo. Por el otro, el mismo pasillo.'); else if (!vistas.has('errante') && p.z < -13.2 && p.x < 5.4) ve('errante', V(p.x, 1.8, -14.4), 'Hay dibujos en las paredes. Trece, y uno a medias.'); });
    // dos sitios donde sentarse
    S.asiento({ id: 'banco', en: BANCO, mira: V(-3.4, 0.6, 20), texto: 'Sentarse en el banco', radio: 1.9, alSentarse: () => { F.sentado = 'banco'; ve('vigia', V(BANCO.x, 1, BANCO.z), 'Desde aquí se ve todo el camino.'); }, alLevantarse: () => { F.sentado = null; } });
    S.asiento({ id: 'silla', en: SILLA, mira: V(MESA.x, 0.98, MESA.z), texto: 'Sentarse', radio: 1.9, alSentarse: () => { F.sentado = 'silla'; if (F.libre) ve('sextante', V(SILLA.x, 1, SILLA.z), hecho('hoja') ? null : 'Las otras tienen nombre. Esta, no. Es de tu altura.'); }, alLevantarse: () => { F.sentado = null; } });
    // las zapatillas
    const tibias = C.usa({ id: 'zapatillas', en: { x: 3.4, y: 0.3, z: -1.2 }, radio: 2, tol: 0.4, texto: 'Tocar las zapatillas', cuando: () => zapatillas[0].visible && F.libre, hacer: async (_, n) => { son.golpe({ tipo: 'tela', en: { x: 3.4, y: 0.2, z: -1.2 }, fuerza: 0.3 }); C.aviso(n ? 'Siguen tibias.' : 'Tibias.'); if (n === 0 && F.gato) C.radio([0.8, ['sputnik', 'Mau. «Las otras. Esta está ocupada.»', Z]], { siempre: false }); } });

    // ——— el libro ———
    const junto = () => Math.hypot(cap.pos.x - puntos.atril.x, cap.pos.z - puntos.atril.z - 1) < 1.3 && cap.pos.y < 1 && cap.mira.y < -0.12 && cap.mira.z < -0.3; let cerca = false;
    C.vigila(() => { const si = junto() && !M.capitan.sentado && !F.campo; if (si !== cerca) { cerca = si; S.campo(si ? 47 : null, 0.7); } });
    atlas.pon({ titulo: P.d.titulo || '', dejado: hecho('titulo') && !P.d.titulo, puesta: hecho('hoja'), vinieron: hecho('llegan') }); atlas.alPasar = n => { if (F.callado) return; const t = n === 5 && atlas.estado.vinieron ? 'Las trece. «Vino a merendar»: trece marcas nuevas.' : n === 0 && P.d.titulo ? `En la portada: «${P.d.titulo}».` : n === 0 && atlas.estado.dejado ? 'En la portada, con tu letra: «a mí tampoco».' : n === 6 && atlas.estado.puesta ? 'Hoja 991. Encaja.' : HOJAS[n]; C.aviso(t); };
    C.usa({ id: 'hoja-atras', en: atlas.izq, texto: 'Volver una hoja', radio: 1.9, tol: 0.3, cuando: () => F.libre && !atlas.primera && !atlas.ocupada, hacer: () => atlas.pasa(-1) }); C.usa({ id: 'hoja-alante', en: atlas.der, texto: 'Pasar la hoja', radio: 1.9, tol: 0.3, cuando: () => F.libre && !atlas.ultima && !atlas.ocupada, hacer: () => atlas.pasa(1) });
    C.usa({ id: 'pie', en: atlas.der, texto: 'Leer la hoja 991', radio: 1.9, tol: 0.3, cuando: () => F.libre && atlas.ultima && atlas.estado.puesta && !F.atril && !atlas.ocupada, hacer: () => leePie() }); const leePie = () => C.lee({ titulo: ANTES, dibujo: dibujaHoja({ ancho: 420 }), texto: `Al pie, con lunas en las íes: «${AL_PIE}»`, boton: 'Dejarla' });

    // ——— la nota y la puerta ———
    const dia = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5), hoy = fin ? NOTAS[dia % NOTAS.length] : null; let leida = 0; if (hoy) puerta.dice(hoy[0]);
    C.usa({ id: 'nota', en: puerta.lee, texto: 'Leer la nota', radio: 2.4, tol: 0.5, cuando: () => F.libre && !F.sale, hacer: async () => { await C.lee({ titulo: 'Una nota en la puerta', texto: hoy ? hoy[1] : `Hemos salido un momento. Pasa, pasa, no te quedes en la puerta.${F.gracias ? ' Gracias por recoger.' : ''}`, boton: 'Dejarla' }); if (F.gracias && !F.leida) { F.leida = true; C.aviso('La última línea es nueva. Lleva lunas en las íes.'); } else if (!leida++ && !fin) C.aviso('La misma nota, tres veces: para un gato, para ti y para un campanario.'); } });
    const abre = async (seg = 3) => { if (F.abierta) return; F.abierta = true; await puerta.abre(1.75, seg); }; C.usa({ id: 'puerta', en: puerta.pomo, texto: 'Empujar la puerta', radio: 3, tol: 0.5, margen: 0.45, cuando: () => !F.abierta, hacer: () => abre() });

    // ——— Sputnik y la zapatilla ———
    const mete = async (ya = false) => { if (F.gato) return; F.gato = true; gato.sigue(false); if (ya) { gato.en(ZAPATILLA); gato.tumba(); return; } const p = gato.raiz.position; if (p.z > -0.6) await C.vivo(gato.ve([{ x: 0.7, y: 0, z: 0.2 }, { x: 0.9, y: 0, z: -1.6 }], { corre: true })); await C.vivo(gato.ve([{ x: 1.62, y: 0, z: -1.02 }], { v: 1.2 })); await C.vivo(gato.salta(ZAPATILLA, { alto: 0.42 })); gato.raiz.rotation.y = ZAPATILLA.ry; son.golpe({ tipo: 'tela', en: ZAPATILLA, fuerza: 0.5, hz: 0.7 }); gato.tumba(); };

    // ——— la mesa, según por dónde se vaya ———
    const T = piezas.bandeja, dondeMesa = V(MESA.x, MESA.y + 0.1, MESA.z); C.vigila(() => { const c = cap.pos; dondeMesa.set(lim(c.x, MESA.x - 3.2, MESA.x + 3.2), MESA.y + 0.1, lim(c.z, MESA.z - 0.6, MESA.z + 0.6)); });
    const enMesa = () => { bizcocho.position.set(T.x, T.y, T.z); bizcocho.rotation.set(0, 0, 0); F.horno = true; olor.fuerza = 0.2; }, sol = () => { hora.pon(0); S.exposicion(0.62, 2.2); };
    const enciende = (seg = 1.4) => { S.luces.poner('farol', 1, seg); if (!seg) return farol.pon(1); son.golpe({ tipo: 'metal', en: PORCHE.farol, fuerza: 0.3, hz: 2.4 }); return C.anima(seg, k => farol.pon(k)); };
    const habla = () => { if (F.hablan) return; F.hablan = true; for (const id of SALIDA) { const o = cosas.sondas[id], l = HABLA[id], en = V(0, -60, 0); C.usa({ id: `habla-${id}`, en, texto: `Hablar con ${o.quien.nombre}`, radio: 2.7, tol: 0.36, atraves: true, cuando: () => F.libre && o.visible && R.sentadas.has(id) && !!en.copy(o.cara), hacer: async (_, n) => { o.gesto(['si', 'saludo', 'duda'][n % 3]); await C.charla([[id, l[n % l.length]]]); } }); } };

    // ——— el título ———
    const titula = async () => {
      F.atril = true; const antes = P.d.titulo || ''; if (!atlas.primera) { F.callado = true; await C.vivo(atlas.va(0)); F.callado = false; } await C.espera(0.4);
      const t = (await C.vivo(M.escribe({ titulo: 'El Atlas de los Cartógrafos', texto: 'Falta el título. Cabe lo que quieras.', valor: antes, max: 40, pista: 'Ya se nos ocurrirá', nombre: 'Título del Atlas', boton: 'Escribirlo', otro: antes ? 'Dejarlo como está' : 'Dejarlo para otro día' })))?.trim() || ''; F.atril = false;
      if (!t && antes) return null; if (t) { P.d.titulo = t; for (let i = 0; i < 5; i++) son.ruido({ hz: 3200 + (i % 2) * 900, q: 1.4, dura: 0.13, fuerza: 0.05, en: atlas.punto, retraso: i * 0.17 }); } atlas.pon({ titulo: t, dejado: !t }); P.guarda(); await C.espera(1.1); return t;
    };

    // ——— otro día ———
    if (fin) { this.otroDia(C, { F, R, nana, musica, nota, mete, habla, titula, enciende, enMesa, sol, tibias, dentro, abre, calla: v => { calla = v; }, ultima: ULTIMA }); return; }
    void tactil;

    // 1 · el camino corto es ese; el bueno es el otro
    if (!hecho('puerta')) musica('fuera'); gato.sigue(true);
    await C.paso('llegar', async () => {
      C.rumbo('Sube hasta la casa.'); C.pistas([[4, 'sputnik', 'Mrrau. «Era esto. Lo que olía.»'], [90, 'sputnik', 'Mrrp. «La casa es lo que tiene luz.»']]);
      const recto = () => cap.pos.z < 34 && Math.abs(cap.pos.x + 1) < 3.4;
      C.deCamino([
        { cerca: CARTEL, radio: 4.6, tras: 0.3, async di() { await C.radio([['sputnik', 'Mau. «El corto es ese. Vamos por el otro.»']]); const a = puntoCamino(0.075), b = puntoCamino(0.14); if (cap.pos.z < 34) return; gato.sigue(false); await C.vivo(gato.ve([a, b].map(p => ({ x: p.x, y: altura(p.x, p.z), z: p.z })), { corre: true })); gato.sienta(); gato.mira(M.camara); await C.hasta(() => cap.pos.distanceTo(gato.raiz.position) < 3.4 || recto() || cap.pos.z < 26); gato.mira(null); gato.sigue(true); } },
        { cuando: () => recto() && cap.pos.z < 30, tras: 0.6, di: [['sputnik', 'Mrrp. «Por el otro hay margaritas. Luego volvemos por ahí.»']] },
        { cerca: V(14.6, 0, 13), radio: 7, di: [['sputnik', 'Prrr. «Aquí las margaritas dan sombra.»']] },
        { cuando: () => dCasa() < 26, tras: 0.4, di: [['sputnik', 'Mrrp. «Está ahí mismo.»']] }, { cuando: () => dCasa() < 14.5, tras: 0.4, di: [['sputnik', 'Mrrau. «No está lejos. Es grande.»']] },
        { cerca: V(0, 0, 5.4), radio: 3, di: [['sputnik', 'Mau. «Huellas. Tres tallas, y todas se van.»']] },
      ]); await C.cerca('puerta', 3.6, 5);
    });

    // 2 · una nota para quien venga
    const vale = () => { F.abierta = true; puerta.pon(1.75); };
    await C.paso('puerta', async () => {
      C.rumbo('La puerta está entornada.'); C.pistas([[20, 'sputnik', 'Mrrp. «Hay tres notas. Dicen lo mismo.»'], [50, 'sputnik', 'Mau. «Dice que pases. Que no te quedes en la puerta.»']]); C.deCamino([{ cerca: V(0, 0, 0.9), radio: 1.5, di: [['sputnik', 'Mau. «Límpiate las patas. Lo pone ahí.»']] }]);
      await C.hasta(() => F.abierta || dentro()); C.rumbo('Pasa, pasa.'); if (!F.abierta) abre(2.4); await C.hasta(dentro);
    }, { hecho: vale, en: { x: 0.7, y: 0, z: 2.4, yaw: 0, pitch: 0.1 } });

    // 3 · una casa donde caben tres tallas
    musica('dentro'); if (hecho('dentro')) mete(true); nana.fuerza(0, 0);
    await C.paso('dentro', async () => { C.rumbo(null); await C.espera(2.2); const va = mete(); await C.loQueSea([va, C.espera(9)]); C.radio([0.5, ['sputnik', 'Prrr. «Esta es la mía.»', Z]]); await C.espera(3.4); }, { en: { x: 0.6, y: 0, z: -1.8, yaw: -0.5 } });

    // 4 · la hoja que faltaba
    const puesta = () => atlas.pon({ puesta: true });
    await C.paso('hoja', async () => {
      C.rumbo('Mira la casa. La hoja va en el libro del atril.'); C.pistas([[75, 'sputnik', 'Mrrau. «El libro gordo. Al fondo, con una lamparita.»', Z], [170, 'sputnik', 'Mau. «Hay sitio en la última página. Con tu forma. Bueno, con la de la hoja.»', Z]]);
      const b = V().setFromMatrixPosition(atlas.hueco); await C.toque({ id: 'dejar-hoja', en: b, texto: 'Dejar la hoja 991', radio: 2, tol: 0.45, cuando: () => atlas.ultima && !atlas.ocupada }); C.rumbo(null); C.pistas(null); F.atril = true; await posa(); puesta(); await C.espera(0.25); cosas.casita.visible = false; await C.espera(1.1); await leePie(); F.atril = false;
    }, { hecho: puesta, en: { x: 1.4, y: 0, z: -2.6, yaw: -0.5 } });
    /** De las manos al libro: se apaga, se desdobla, se da la vuelta y encaja. */
    async function posa() {
      const c = cosas.casita, q = atlas.casilla, cam = M.camara, m = new THREE.Matrix4(), p0 = V(), q0 = new THREE.Quaternion(), e0 = V(), p1 = V(), q1 = new THREE.Quaternion(), e1 = V(), p = V(), g = new THREE.Quaternion(), s = V(), son2 = (hz, f = 0.07) => son.ruido({ hz, a: hz * 1.4, q: 0.7, dura: 0.15, fuerza: f, en: atlas.punto, ataque: 0.02 }), en = (y, z) => m.copy(atlas.hueco).multiply(Tr(0, y, z));
      M.enCharla = true; c.vuelta(1).dobla(1).luz(1); const yaw = M.capitan.yaw; p0.copy(cam.position).add(V(-Math.sin(yaw) * 0.5, -0.32, -Math.cos(yaw) * 0.5)); q0.setFromEuler(new THREE.Euler(0, yaw, 0)); e0.setScalar(1.5); c.visible = true; son.golpe({ tipo: 'tela', en: p0, fuerza: 0.4 }); C.mira(V().setFromMatrixPosition(atlas.hueco), 1.4); F.campo = true; S.campo(44, 1.8);
      const va = k => { en(0.09, 0).decompose(p1, q1, e1); p.lerpVectors(p0, p1, k); p.y += Math.sin(PI * k) * 0.1; g.slerpQuaternions(q0, q1, k); s.lerpVectors(e0, e1, k); c.en(m.compose(p, g, s)); c.luz(mez(1, 0.4, k)); }; c.tinte = CLARA[0]; va(0); await C.espera(0.5); await C.anima(1.9, va); await C.espera(0.3);
      son.golpe({ tipo: 'metal', en: atlas.punto, fuerza: 0.1, hz: 3.4 }); await C.anima(0.6, k => { c.luz(0.4 * (1 - k)); c.tinte = CLARA[0].map((a, i) => mez(a, CLARA[1][i], k)); }); const hz = [1318.5, 1046.5, 880, 659.25, 523.25, 440]; let i = 0; c.sonidos(() => { son2(1300 + (i % 3) * 500, 0.09); son.campana({ hz: hz[i++ % hz.length], dura: 1.8, fuerza: 0.04, en: atlas.punto }); });
      await C.anima(4.4, k => { c.dobla(1 - k); c.en(en(0.09, -q * k)); }, k => k); c.sonidos(null); await C.espera(0.35); await C.anima(1.5, k => { c.vuelta(1 - k); c.en(en(0.09 + 0.2 * Math.sin(PI * k), -q + 2 * q * k)); }); son2(900); await C.espera(0.3); await C.anima(0.8, k => c.en(en(0.09 * (1 - k) + 0.0012, q))); son.golpe({ tipo: 'tela', en: atlas.punto, fuerza: 0.6, hz: 1.2 }); son.campana({ hz: 880, dura: 3.2, fuerza: 0.06, en: atlas.punto }); F.campo = false; S.campo(null, 1.2); M.enCharla = false;
    }

    // 5 · tres notas, y luego se calla
    if (hecho('campana')) reloj.pon(1);
    await C.paso('campana', async () => {
      C.rumbo('Toca la campana. Está junto a la ventana.'); C.pistas([[40, 'sputnik', 'Mrrp. «Cuelga una cuerda. Entre la ventana y el reloj.»', Z]]); const Q = puntos.cuerda;
      for (let i = 0; i < 3; i++) { await C.toque({ id: 'cuerda', en: Q, texto: ['Tirar de la cuerda', 'Tirar otra vez', 'Y otra'][i], radio: 2.2, tol: 0.55 }); if (!i) { F.libre = false; C.rumbo('Tres notas.'); C.pistas(null); musica(null); } nota(i); await C.espera(0.95); }
      C.rumbo(null); calla = true; let t = 0, otra = false; const u = C.usa({ id: 'cuerda', en: Q, texto: 'Tirar otra vez', radio: 2.2, tol: 0.4, async hacer() { nota(2); otra = true; await C.espera(1); } });
      await C.hasta(dt => { if (otra) { otra = false; t = -2.2; C.decir('sputnik', 'Mau. «Calla, que no dejas contestar.»', { espera: false, ...Z }); } t += dt; return t > 4.7; }); u.activo = false;
      C.aparte(() => C.anima(2.6, k => reloj.pon(k))); son.golpe({ tipo: 'madera', en: { x: 4.75, y: 5.9, z: -10 }, fuerza: 0.3, hz: 2 }); await C.radio([[lejos('farolillo'), 'Ya enciendo yo hasta que…', { pausa: 2.4 }], 1.7, [lejos('farolillo'), 'Ah.', { pausa: 1.4 }], [lejos('farolillo'), 'Que voy.', { pausa: 1.6 }]]);
      e.titulo = 1; P.guarda(); titulo(); calla = false; musica('dentro'); nana.voces(['farolillo']); nana.fuerza(0.8, 2); C.lugar(TITULO, 'Las trece sondas', 5400); [1318.5, 1046.5, 880].forEach((hz, i) => son.campana({ hz, dura: 4.5, fuerza: 0.07, retraso: i * 0.9 })); await C.espera(3.4);
    }, { en: { x: 2.9, y: 0, z: -7.6, yaw: 0 } });

    // 6 · trece luces desde trece sitios
    const oyen = l => { nana.voces(l); nana.fuerza(0.9, 1.5); }; F.libre = false; if (hecho('contestan')) { oyen(SALIDA); enciende(0); }
    await C.paso('contestan', async () => {
      C.rumbo('Sal a la puerta.'); C.pistas([[16, 'sputnik', 'Mrrp. «Desde la puerta se ve mejor.»', Z]]); await C.loQueSea([C.hasta(() => cap.pos.z > -2.2 && Math.abs(cap.pos.x) < 9), C.espera(26)]); C.rumbo('Mira arriba.'); C.pistas(null); const van = [], oidas = ['farolillo'];
      van.push(R.llegaLuz('farolillo', { a: V(PORCHE.farol.x, PORCHE.farol.y, PORCHE.farol.z), seg: 7.5 }).then(async () => { const l = cosas.luces.farolillo; l.quieta?.(); l.quieta = null; enciende(); await S.anima(0.5, k => { l.k = 1 - k; }); l.k = 0; })); await C.radio([1.2, [lejos('farolillo'), CONTESTA.farolillo[0]]]);
      for (const id of SALIDA) { if (id === 'farolillo') continue; van.push(R.llegaLuz(id)); oyen([...oidas, id]); oidas.push(id); const [a, seg, b] = CONTESTA[id]; await C.radio([[lejos(id), a], ...(b ? [seg, [lejos(id), b]] : []), 0.35]); }
      await C.todo(van); await C.espera(1.2);
    }, { hecho: () => { for (const id of SALIDA) if (id !== 'farolillo') R.espera(id); }, en: { x: 0.9, y: 0, z: 1.6, yaw: PI } });

    // 7 · y entran, cada una a su manera
    const sentadas = () => { R.sientaTodas(); atlas.pon({ vinieron: true }); };
    await C.paso('llegan', async () => {
      C.rumbo('Ya vienen.'); const idas = [], dice = (id, ...mas) => C.radio([[id, LLEGA[id]], ...mas]), sale = [[0.1, 5.0], [-1.7, 6.0], [1.9, 5.8]]; let n = 0;
      for (const id of ENTRAN) {
        const [x, z] = sale[n++ % 3], va = (async () => { await R.nace(id, { x, z }); await R.entra(id, id === 'vigia' ? { felpudo: async o => { for (let i = 0; i < 4; i++) { o.gesto('no'); son.golpe({ tipo: 'tela', en: o.raiz.position, fuerza: 0.2, hz: 2 + (i % 2) * 0.4 }); await S.espera(0.24); } } } : {}); })(); idas.push(va);
        await C.espera(1.5); if (id === 'linterna') await dice(id, ['sputnik', 'Mau. «Un gato. Ocupado.»', Z]); else await dice(id); await C.espera(id === 'vigia' ? 2.2 : 1.5); if (id === 'duermevela') idas.push(R.entra('errante', { dentro: () => { dice('errante'); } }));
      }
      idas.push((async () => { const o = cosas.farolillo; o.en({ x: 14.6, y: PORCHE.y, z: 0.6, ry: -PI / 2 }); o.visible = true; o.bombilla = 1; o.gesto('salto'); await S.espera(0.5); await o.recorre([{ x: 12.2, y: altura(12.2, 2.6), z: 2.6 }, { x: 2.2, y: altura(2.2, 2.9), z: 2.9 }, { x: 0.8, y: 0.03, z: 1.2 }], { v: 2.1 }); await R.entra('farolillo'); })()); await C.espera(3.4); await dice('farolillo');
      await C.espera(1.2); const cometa = (async () => { await R.nace('cometa', { x: 0.1, z: 5.6 }); await R.entra('cometa'); })(); idas.push(cometa); await C.espera(1.6); await dice('cometa'); await C.todo(idas); atlas.pon({ vinieron: true }); await C.espera(0.7); await C.radio([['sextante', 'Trece. Y tú, catorce. Cuadra.']]);
    }, { hecho: sentadas, en: { x: 1.9, y: 0, z: 1.7, yaw: PI } });

    // 8 · la última estrofa
    nana.voces(SALIDA); nana.fuerza(0.8, 1); const voz = crearVoz(C, { en: cosas.nana.raiz.position, quien: 'nana', alcance: 26 });
    await C.paso('cancion', async () => {
      C.rumbo('Entra. Están todas.'); C.pistas([[25, 'sputnik', 'Mrrau. «Pasa, que hay corriente.»', Z]]); await C.hasta(() => dentro() && cap.pos.x < 13); C.rumbo(null); C.pistas(null); await C.espera(1.4);
      await C.charla([['nana', 'Están todas. Y no se duerme nadie.'], ['duermevela', 'Casi… nadie.'], 0.9, async () => { nana.fuerza(0.12, 0.8); await C.espera(0.7); const va = C.vivo(voz.frase(ULTIMA, { fuerza: 1.15 })); R.atiende('nana', 8); await C.loQueSea([va, C.espera(8.4)]); await C.espera(1.3); nana.fuerza(0.8, 2); }, ['nana', 'Ya está.'], ['linterna', '¿El qué?'], ['nana', 'El bizcocho.'], ['sputnik', 'Mrrau. «Dieciséis años diciéndolo.»', Z]]);
    }, { en: { x: 0.8, y: 0, z: -2.2, yaw: -0.6 } });

    // 9 · la mesa
    if (!hecho('sobremesa')) F.libre = false;
    await C.paso('bizcocho', async () => {
      C.rumbo('Saca el bizcocho del horno.'); C.pistas([[40, 'sputnik', 'Mrrp. «El horno es lo que está caliente. A la izquierda.»', Z]]); await C.toque({ id: 'horno', en: puntos.horno, texto: 'Abrir el horno', radio: 2.6, tol: 0.5, atraves: true }); son.golpe({ tipo: 'metal', en: puntos.horno, fuerza: 0.4, hz: 0.8 }); await C.anima(1, k => horno.pon(k)); F.horno = true; olor.fuerza = 0.1;
      await C.toque({ id: 'sacar', en: bizcocho, texto: 'Sacar el bizcocho', radio: 2.8, tol: 0.6, atraves: true }); const m = enManos(C, bizcocho, { baja: 0.42, lejos: 0.62 }); son.golpe({ tipo: 'metal', en: puntos.horno, fuerza: 0.2, hz: 2 }); await m.coge(1); C.aparte(async () => { await C.anima(1, k => horno.pon(1 - k)); son.golpe({ tipo: 'metal', en: puntos.horno, fuerza: 0.35, hz: 0.7 }); });
      C.radio([['paciencia', 'Temperatura: quema. Otra vez, por si acaso: quema.']]); C.rumbo('Llévalo a la mesa.'); C.pistas([[30, 'nana', 'En el medio. Que llegue a todas.']]); await C.toque({ id: 'mesa', en: dondeMesa, texto: 'Dejar el bizcocho', radio: 2.6, tol: 1.1, atraves: true }); await m.deja({ x: T.x, y: T.y, z: T.z }, { seg: 1.2, arco: 0.22 }); son.golpe({ tipo: 'madera', en: T, fuerza: 0.5, hz: 0.8 }); enMesa(); C.rumbo(null); await C.radio([0.5, ['vigia', 'Novedad. Hay bizcocho.']]);
    }, { hecho: enMesa, en: { x: 0.8, y: 0, z: -2.6, yaw: 0.9 } });
    await C.paso('te', async () => {
      await C.radio([['paciencia', 'El agua está. Ha tardado lo que ha tardado.']]); C.rumbo('Acerca la tetera.'); C.pistas([[35, 'paciencia', 'La morada. Al lado del horno.']]); await C.toque({ id: 'tetera', en: puntos.tetera, texto: 'Coger la tetera', radio: 2.6, tol: 0.5, atraves: true }); F.tetera = true; C.rumbo(null); const va = R.sirveTe(); await C.espera(1.1); await C.radio([['paciencia', 'Déjala. Se sabe el camino.']]); await C.vivo(va); F.tetera = false;
    }, { hecho: () => R.teServido(), en: { x: -0.4, y: 0, z: -3.3, yaw: 0.9 } });
    await C.paso('tarde', async () => {
      C.radio([['sextante', 'Queda una silla. No lleva nombre.']]); C.rumbo('Siéntate. Esa silla es la tuya.'); C.pistas([[30, 'sextante', 'La de la cabecera. Me la he medido. Casi: te la he medido.'], [80, 'sputnik', 'Mau. «La vacía.»', Z]]); await C.hasta(() => F.sentado === 'silla'); C.rumbo(null); C.pistas(null); vistas.add('sextante'); e.vistas = [...vistas];
      await C.espera(0.8); await C.radio([['sextante', 'Ahora sí es una silla.'], 0.5, ['sextante', 'En catorce. Iguales. Casi.'], () => { C.aparte(() => R.parteBizcocho()); }, 2.2, ['sputnik', 'Mrrau. «Quince.»', Z], 0.4, ['sextante', 'Quince. Perdón.'], () => { C.aparte(() => R.parteQuince({ x: ZAPATILLA.x - 0.25, y: 0.2, z: ZAPATILLA.z + 0.12 })); }, 1.8]);
      await C.radio([['lirio', 'Esperad.'], 1.6, ['lirio', 'Ahora.']]); musica('tarde'); nana.fuerza(1.3, 3); C.mira(V(-1, 5.2, -10), 2.2); await C.anima(25, k => hora.pon(1 - k), k => k * k * (3 - 2 * k)); await C.espera(1.2); await C.radio([['lirio', 'Así era.'], ['lirio', 'Por la ventana de la cocina.'], 0.8, ['polilla', 'Ah.'], 0.8]); nana.fuerza(0.8, 3);
    }, { hecho: () => { sol(); R.sirveBizcocho(); }, en: { x: 8.9, y: 0, z: -4.4, yaw: 0.9 } });
    if (hecho('tarde')) musica('tarde');
    await C.paso('sobremesa', async () => {
      const come = R.comen(); await C.radio([1.2, ['errante', '¿Dónde estamos?'], ['sextante', 'En ningún sitio. Lo he revisado.'], ['errante', 'Precioso.'], 1.6, ['linterna', '¿Y dentro qué hay?'], ['nana', 'Más bizcocho.'], 1.4, ['paciencia', 'Bizcocho 1, medición 1: bueno.'], ['paciencia', 'Otra vez, por si acaso.'], ['polilla', 'Miga. Miga. Miga.'], ['marea', '(…)'], 1.2, ['marea', 'Qué rico.'], 2]); C.vivo(come);
      await C.radio([['farolillo', '¿Y ellos?'], ['lirio', 'Han salido un momento.'], ['farolillo', '¿Tardan mucho?'], ['paciencia', 'Ochocientos ciclos. Un momento.'], 1.6]);
      const r = await C.elige('farolillo', '¿Y llegó el aviso? El del faro que se mueve.', ['Llegó', 'Tarde, pero llegó', 'Aquí estoy']); await C.charla(r === 0 ? [['farolillo', 'Entonces venía alguien.'], 0.8, ['farolillo', 'Eras tú.']] : r === 1 ? [['farolillo', 'No era tarde. Estaba encendido.']] : [['farolillo', 'Ah.'], 0.8, ['farolillo', 'Eras tú.']]);
      await C.radio([1.8, ['vigia', 'Llaman a esta hora. Motivo: bizcocho. Consta.'], ['sextante', 'Y luego, cada una a su aire. Es lo suyo.'], ['nana', 'Pero ahora sabemos a qué hora es.'], 1.4]);
    }, { hecho: () => R.comeBizcocho(), en: { x: 8.9, y: 0, z: -4.4, yaw: 0.9 } });

    // 10 · un hueco en la portada
    F.libre = true; habla();
    await C.paso('titulo', async () => {
      C.rumbo('Quédate lo que quieras. Hay sitio.'); await C.loQueSea([C.espera(14), C.hasta(() => !M.capitan.sentado && cap.pos.distanceTo(V(SILLA.x, 0, SILLA.z)) > 2.6)]); await C.radio([['sextante', 'Perdón. Falta una cosa.'], ['sextante', 'En la portada del Atlas. Un hueco. Lo he medido: cabe un título.']]); C.rumbo('Ponle título al Atlas. O déjalo para otro día.'); C.pistas([[60, 'grulla', 'Se pasan las hojas hacia atrás. Por el otro lado.']]);
      await C.toque({ id: 'titulo', en: V().setFromMatrixPosition(atlas.hueco).add(V(-0.22, 0, 0)), texto: 'Ponerle título', radio: 2.1, tol: 0.6 }); C.rumbo(null); const t = await titula(); await recoge(); await C.radio(t ? [['sextante', 'Bien escrito.'], ['grulla', 'Te he hecho otra hoja. Por este lado pone el título.']] : [['sextante', `«${SIN_TITULO[0].toUpperCase()}${SIN_TITULO.slice(1)}.»`], ['sextante', 'También cuadra.'], ['grulla', 'Te he hecho otra hoja. Por si se te ocurre.']]);
    }, { hecho: () => { recoge(true); }, en: { x: 8.9, y: 0, z: -4.4, yaw: 0.9 } });
    /** Mientras nadie miraba. */
    async function recoge(ya = false) { for (const z of zapatillas) z.visible = false; zapatillas.bulto.choca = false; tibias.activo = false; if (F.gato) { gato.en(ALFOMBRA); gato.enPie(); gato.sienta(); } F.gato = false; F.gracias = true; puerta.gracias(true); if (ya) return; C.aparte(() => C.radio([2.6, ['sputnik', 'Mrrau. «Estaba en la zapatilla. Ahora estoy en el suelo.»'], ['sputnik', 'Mau. «Con mucho cuidado, eso sí.»']])); }

    // y a la vuelta, sin prisa
    P.d.final = true; P.guarda(); C.usa({ id: 'retitulo', en: V().setFromMatrixPosition(atlas.hueco), texto: P.d.titulo ? 'Cambiar el título' : 'Ponerle título', radio: 1.9, tol: 0.3, cuando: () => F.libre && atlas.primera && !atlas.ocupada, hacer: async () => { const t = await titula(); if (t) await C.radio([['sextante', 'Bien escrito.']]); } }); C.aparte(() => despedida());
    async function despedida() {
      C.rumbo('Vuelve a la Libélula cuando quieras.'); C.deCamino([{ cerca: V(1.4, 0, -1.2), radio: 2.6, tras: 0.3, di: [['sputnik', 'Mau. «La nota. Dice una cosa más.»']] }, { cuando: () => cap.pos.z > 8, tras: 0.5, di: [['sputnik', 'Prrr. «Ahora sí, por el de las margaritas.»']] }]); await C.hasta(() => Math.hypot(cap.pos.x - gato.raiz.position.x, cap.pos.z - gato.raiz.position.z) < 3.2 || !dentro()); gato.sigue(true);
      // se va haciendo de noche según se aleja uno; al volver, sigue siendo media tarde
      let k = hora.k; const q = C.vigila(dt => { const h = esc(13, 33, dCasa()); if (Math.abs(h - k) > 0.002) { k += (h - k) * (1 - Math.exp(-dt * 1.6)); hora.pon(k); } }); await C.hasta(() => dCasa() > 34); q(); C.vivo(C.anima(2, x => hora.pon(k + (1 - k) * x))); musica('fuera'); C.rumbo('Mira atrás.'); await C.loQueSea([R.seVan(), C.espera(24)]); await C.espera(1); nana.fuerza(0.35, 5); C.rumbo('La Libélula está donde la dejaste.');
    }
  },

  /** Otro día: otra nota, las zapatillas en su sitio y la campana, que funciona. */
  otroDia(C, { F, R, nana, musica, nota, mete, habla, titula, enciende, enMesa, sol, dentro, abre, calla, ultima }) {
    const { S, M, gato, puntos, piezas, cosas, partida: P } = C, { atlas, puerta, farol, hora, reloj, bizcocho } = piezas, son = S.sonido, cap = S.capitan; void farol; void hora; void bizcocho; void sol;
    puerta.gracias(false); enciende(0); reloj.pon(1); atlas.pon({ puesta: true, vinieron: true, titulo: P.d.titulo || '', dejado: !P.d.titulo }); musica('fuera'); gato.sigue(true); habla();
    C.usa({ id: 'retitulo', en: V().setFromMatrixPosition(atlas.hueco), texto: P.d.titulo ? 'Cambiar el título' : 'Ponerle título', radio: 1.9, tol: 0.3, cuando: () => F.libre && atlas.primera && !atlas.ocupada, hacer: async () => { const t = await titula(); if (t && R.sentadas.size) await C.radio([['sextante', 'Bien escrito.']]); } });
    C.aparte(async () => {
      C.rumbo('La puerta sigue entornada.'); await C.hasta(() => dentro()); abre(2.4); musica('dentro'); C.rumbo(null); await C.espera(1.6); await mete(); C.radio([0.4, ['sputnik', 'Prrr. «Han vuelto. Las zapatillas, digo.»', Z], 1, () => { if (!R.sentadas.size) C.rumbo('Si tocas la campana, vienen.'); }]);
      for (let i = 0; i < 3; i++) { await C.toque({ id: 'cuerda', en: puntos.cuerda, texto: ['Tirar de la cuerda', 'Tirar otra vez', 'Y otra'][i], radio: 2.2, tol: 0.55 }); if (!i) { F.libre = false; musica(null); C.rumbo(null); } nota(i); await C.espera(0.95); }
      calla(true); await C.espera(4.2); await C.radio([[lejos('farolillo'), 'Que voy.', { pausa: 1.5 }]]); calla(false); musica('dentro'); nana.voces(SALIDA); nana.fuerza(0.9, 2); C.rumbo('Ya vienen.'); const l = [...SALIDA].sort((a, b) => Math.sin(a.length * 7 + a.charCodeAt(1)) - Math.sin(b.length * 7 + b.charCodeAt(1)));
      await C.todo(l.map(async (id, i) => { await S.espera(i * 0.75); await R.llegaLuz(id, { seg: 6 }); await R.acude(id); })); C.rumbo(null); await C.radio([0.6, ['sextante', 'Trece. Y tú, catorce. Sigue cuadrando.'], ['nana', 'Mmm. Hoy toca otra vez.']]); enMesa(); piezas.horno.pon(0); await C.vivo(R.parteBizcocho()); await C.vivo(R.sirveTe()); F.libre = true; C.rumbo('Quédate lo que quieras. Hay sitio.'); musica('tarde'); await C.anima(18, k => piezas.hora.pon(1 - k), k => k * k * (3 - 2 * k)); C.vivo(R.comen()); C.rumbo(null);
      await C.hasta(() => Math.hypot(cap.pos.x, cap.pos.z) > 34); musica('fuera'); C.aparte(() => C.anima(6, k => piezas.hora.pon(k))); await C.vivo(R.seVan());
    }); void M; void cosas; void ultima; void son;
  },
  async visita() { /* lo de otro día ya está en marcha: ver `otroDia` */ },
};
