// 12-vigia.js · «Novedad». Seis cajas a medias, un invento al que le faltan tres piezas y alguien que lleva mil ochocientos veinticuatro ciclos sin girarse.
import { crearSonda } from '../personajes/sondas.js';
import { ponerGato } from '../personajes/gato.js';
import { crearRecuerdo } from '../historia/recuerdos.js';
import { trasterillo } from '../../pecios/trastero-lejos.js';
import { parteDeHoy } from '../../pecios/trastero-papeles.js';

const PI = Math.PI, lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), suave = (a, b, x) => { x = lim((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mezcla = (a, b, k) => a + (b - a) * k;
const LEJOS = { medio: 'desde el mirador' }, FUERA = { medio: 'al otro lado del cristal' }, TOSTADORA = { nombre: 'La Tostadora', color: '#ffb98a', medio: 'por la radio', voz: { hz: 290, baile: 0.6, forma: 'triangle', dura: 0.06, cada: 3 }, ritmo: 46 };
/** Las horas de la guardia: qué hay en cada una, qué se puede apuntar y qué contesta ella. */
const HORAS = [
  { id: 'paraguas', hora: 'A la una', pide: 'Ahora, la una.', rumbo: 'Mira a la una.', dice: ['Un paraguas abierto. Por lo que pueda pasar.', 'Un paraguas. No llueve.', 'Sin novedad. Un paraguas.'], oye: ['«Por lo que pueda pasar.» Eso no se me había ocurrido. Consta.', '«No llueve.» Exacto. Consta.', 'Así lo pongo yo. Consta.'] },
  { id: 'calcetin', hora: 'A las tres', pide: 'Las tres.', rumbo: 'Mira a las tres.', dice: ['El otro calcetín.', 'Un calcetín a rayas. Solo.', 'Un calcetín que no tiene prisa.'], oye: ['¿El otro? ¿Hay más? Consta con interrogación.', '«Solo.» Como todos aquí. Consta.', 'Aquí nadie la tiene. Consta.'] },
  { id: 'tostada', hora: 'A las diez', pide: 'Y las diez.', rumbo: 'Mira a las diez.', dice: ['Una tostada. Aún no se sabe de qué lado.', 'El desayuno de alguien.', 'Una tostada a media vuelta.'], oye: ['Llevo once ciclos con esa duda. Consta.', 'Alguien se fue sin desayunar. Consta.', 'Media vuelta en once ciclos. Consta.'] },
];
/** Lo que se ve de paso, si alguien se entretiene. */
const APARTE = { lista: ['A las seis', 'Una lista de la compra. Al final pone «prisa, ninguna».', 'La lista. La he leído entera. Faltan huevos.'], sombrero: ['A las nueve', 'Un sombrero. Va saludando.', 'El sombrero. Los días buenos, le devuelvo el saludo.'] };

export const capitulo = {
  id: 'vigia', n: 12, titulo: 'Novedad', sonda: 'vigia', recuerdo: 'vigia',
  senal: { texto: 'Sin novedad. Sigo mirando.', dial: 0.56 },
  mundo: { nombre: 'El Trastero', donde: 'La última órbita tranquila de El Abismo', modelo: trasterillo, aspecto: { a: '#1a0f2e', b: '#5d34a8', c: '#ff9a5a', aire: false, giro: 0 } },
  sitio: () => import('../../pecios/trastero.js'), luz: new URL('../../pecios/trastero.luz.json', import.meta.url).href,

  // ——— a bordo ———
  async pista(C) {
    await C.charla([
      ['ada', 'Vigía-3. Ciclo 202. La pusieron a mirar El Abismo, por si salía algo.'],
      ['vega', 'De ahí no sale nada. Es lo único que se sabe de él.', { gesto: 'duda' }],
      ['ada', 'Mil ochocientos veinticuatro ciclos. Todos con la misma frase.'],
      ['pulcro', '¡Bip! ¡He contestado a la señal! ¡Me ha mandado un formulario! ¡Con casillas!'],
      ['tuerca', 'Hmpf. Se han encontrado.'],
      ['sputnik', 'Mau. «Sin novedad es una novedad buenísima.»'],
      ['vega', 'Está en la última órbita tranquila. De ahí para dentro, ninguna lo es.', { gesto: 'saludo' }],
    ]);
  },
  viaje: { charla: [
    ['vega', 'Las seis cajas de arriba son una nave. El Trastero. Su capitán la dejó a medias.'],
    ['tuerca', '¿Cuál de las seis?'],
    ['vega', 'Las seis. Ahora lleva La Tostadora.'],
    ['ada', 'En el Atlas, El Abismo no está dibujado. Los Cartógrafos hicieron un agujero en la hoja.'],
    ['vega', 'Ahí al lado el tiempo va un poco más despacio. Merienda sin mirar el reloj.'],
  ] },

  // ——— lo que el capítulo pone en el sitio ———
  preparar(S, { puntos }) {
    const p = puntos.sonda, sonda = crearSonda(S, 'vigia', { en: { x: p.x, y: 0, z: p.z, ry: PI }, zona: 'mirador' }), gato = ponerGato(S, { en: { x: 0.9, y: 0, z: 6.4, ry: PI }, zona: '' });
    const linterna = crearSonda(S, 'linterna', { en: { x: -0.45, y: 0.72, z: -40, ry: 0 }, zona: 'mirador', choca: false }); linterna.visible = false; linterna.foco = 0; linterna.figura.sinSombra = true;
    const c = puntos.cuaderno, recuerdo = crearRecuerdo(S, 'vigia', { en: { x: c.x - 0.02, y: c.y, z: c.z, ry: -PI / 2 }, zona: 'mirador', oculto: true, texto: 'Coger el cuaderno', textoLlevar: 'Llevártelo a bordo', textoDejar: 'Dejarlo en la mesa' });
    // sus dos ojos se abren y se cierran a mano: ella no parpadea porque sí
    const L = []; sonda.raiz.traverse(o => { if (o.name === 'parpado') L.push(o); }); const ojos = { mando: true, k: [1, 1], a: [1, 1], v: 9 }; S.cada(dt => { if (!ojos.mando) return; for (const i of [0, 1]) { const d = ojos.a[i] - ojos.k[i]; ojos.k[i] += lim(d, -dt * ojos.v, dt * ojos.v); const k = ojos.k[i]; if (L[i * 2 + 1]) { L[i * 2].rotation.x = -(0.02 + 1.13 * k); L[i * 2 + 1].rotation.x = 0.02 + 0.98 * k; } } });
    // de lejos, una sonda con una lámpara es una estrella que se mueve
    const { THREE } = S, u = { uK: { value: 0 }, uC: { value: new THREE.Color('#fff0c4') } }, astro = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vU; void main(){ vU = position.xy; vec4 c = modelViewMatrix*vec4(0., 0., 0., 1.); gl_Position = projectionMatrix*(c + vec4(position.xy*(.16 - c.z*.03), 0., 0.)); }', fragmentShader: 'varying vec2 vU; uniform float uK; uniform vec3 uC; void main(){ float r = length(vU); if (r > 1.) discard; vec2 a = abs(vU); float b = 1. - r; gl_FragColor = vec4(uC*uK*(5.*exp(-r*r*160.) + .5*exp(-r*r*14.)*b + .7*b*b*(exp(-a.x*70.) + exp(-a.y*70.))*exp(-r*3.)), 1.); }' })); astro.visible = false; astro.frustumCulled = false; S.propio(astro, { zona: 'mirador' });
    return { sonda, linterna, gato, recuerdo, ojos, astro, brilla: u.uK };
  },

  // ——— en El Trastero ———
  async jugar(C) {
    const { S, M, sonda, gato, piezas, puntos, cosas, THREE, estado: E } = C, { puerta, invento: I, sabana, catalejo: cat, manos, foco } = piezas, { linterna, recuerdo, ojos, astro, brilla } = cosas, est = S.estado, son = S.sonido, cap = S.capitan, V = (x, y, z) => new THREE.Vector3(x, y, z), hecho = id => C.partida.hecho('vigia', id), P = puntos.sonda, tmp = V(), tmp2 = V();
    const dentro = () => cap.pos.z < -11.8, sala = V(-0.4, 1.1, -13), ventana = V(P.x, 0.95, -40), acabada = () => manos.lista.find(m => m.puesta) || null;
    cat.callado = true; cat.libre = hecho('relevo'); let guardia = !hecho('relevo'), llama = 0, luz = 0, persigue = false; E.parte ||= {};

    // una pregunta y lo que se contesta a cada respuesta, dentro de la misma charla: así nadie se cuela por la radio entre medias
    let dijo = 0; const elige = (t, l, o, q = 'sonda') => async () => { dijo = await C.elige(q, t, l, o); }, segun = (l, o, q = 'sonda') => () => C.decir(q, l[dijo], o), habla = (l, o) => C.charla(l, o), quieta = l => C.charla(l, { mira: false }), Q = { mira: false };
    const pestanea = async (veces = 1, cae = 0.12) => { for (let i = 0; i < veces; i++) { ojos.v = 1 / cae; ojos.a = [0, 0]; await C.espera(cae + 0.05); ojos.a = [1, 1]; await C.espera(cae + 0.12); } };
    // desde el 202 no ha dado un paso: anda a saltitos, con las tres patas a la vez
    { let d = 0, n = 0; sonda.anda = q => { d += q; const k = (d / 0.21) % 1; sonda.raiz.position.y = 0.045 * Math.sin(PI * k); sonda.raiz.rotation.z = 0.05 * Math.sin(PI * 2 * d / 0.42); if (Math.floor(d / 0.21) > n) { n = Math.floor(d / 0.21); son.golpe({ tipo: 'madera', hz: 2.4 + 0.3 * (n % 2), fuerza: 0.3, en: sonda.raiz.position }); } }; }
    const va = async (p, v = 0.55) => { await sonda.ve(p, v); sonda.raiz.position.y = 0; sonda.raiz.rotation.z = 0; };

    C.vigila((dt, t) => {
      // detrás de la sábana: su sombra, y la bolita de la antena, que se enciende cuando habla
      const h = S.quienHabla()?.nombre === 'Vigía-3'; luz += ((h ? 0.7 + 0.3 * Math.sin(t * 21) : 0.1) - luz) * (1 - Math.exp(-dt * 10)); if (!sabana.vista) { sabana.silueta(1, P.x, 0); sabana.gesto(h ? 0.004 * Math.sin(t * 5) : 0, h ? -0.007 * Math.abs(Math.sin(t * 8)) : 0, luz); }
      if (guardia) sonda.mirar(ventana); if (!guardia && ojos.suyos && (llama -= dt) <= 0) { llama = 4; ojos.v = 9; ojos.a = [0, 0]; C.espera(0.17).then(() => { if (ojos.suyos) ojos.a = [1, 1]; }); }
    });
    const tranquila = { raiz: 98, compas: 11, brillo: 380, fuerza: 0.2, densidad: 0.22, acordes: [[-12, 0, 7, 12], [-14, -2, 5, 10], [-17, -5, 2, 7], [-15, -3, 4, 12]] }, despierta = { raiz: 98, compas: 8, brillo: 860, fuerza: 0.34, densidad: 0.7, acordes: [[-12, 0, 7, 16], [-8, 4, 7, 11], [-15, -3, 4, 12], [-10, 2, 5, 9]] };
    C.musica(hecho('invento') ? despierta : tranquila); gato.sigue(true);

    // 1 · la puerta, cerrada con cinta
    await C.paso('puerta', async () => {
      C.rumbo('Entra en El Trastero.'); C.pistas([[45, 'tuerca', 'Despega la cinta y empuja. Las dos cosas, y por ese orden.'], [95, 'vega', 'La puerta está al final de la cubierta, debajo del letrero.']]);
      C.deCamino([
        { tras: 2.2, di: [['tuerca', 'Cinta de embalar en una puerta. Quien cierra así piensa volver.']] },
        { cerca: { x: 0, y: 1, z: 0 }, radio: 2.6, tras: 1.2, di: [['sputnik', 'Mrrau. «Una nave hecha de cajas. Por fin alguien con criterio.»']] },
      ]);
      await C.hasta(() => puerta.abierta && cap.pos.z < -0.7);
    }, { hecho: () => puerta.abre() });

    // 2 · alguien, detrás de la sábana
    await C.paso('quien', async () => {
      C.rumbo('Busca a Vigía-3.'); C.pistas([[40, 'vega', 'Todo recto. El taller, un cuarto a medias y, al fondo, el mirador.'], [85, 'ada', 'Al fondo hay una sábana con luz detrás. Y alguien delante de la luz.']]);
      let calla = false; const pasando = (x, z, radio, q, t) => ({ cerca: { x, y: 1, z }, radio, tras: 0.5, di: () => C.radio([() => calla ? null : C.decir(q, t, { espera: false })]) }); // quien llega corriendo no oye tres frases en cola delante de la sábana
      C.deCamino([
        pasando(0, -1.6, 1.7, 'tuerca', 'Fichas de dominó. En fila, por toda la pared. Que no estornude nadie.'),
        pasando(-0.4, -6.4, 2.4, 'ada', '«Cosas que acabar.» Es una lista muy larga. Tampoco está acabada.'),
        pasando(-1.2, -10, 1.3, 'vega', 'La habitación número cinco. De momento es una idea con plástico.'),
      ]);
      await C.hasta(() => dentro() && Math.hypot(cap.pos.x - P.x, cap.pos.z - P.z) < 3.9); C.rumbo(null); C.pistas(null); C.deCamino(null); calla = true; await C.espera(0.4); await C.radio([]);
      await quieta([['sonda', 'Alto. ¿Quién va?'], 0.5, elige('Casilla uno: procedencia.', ['La Malkevnia.', 'De muy lejos.', '¿Quién pregunta?'], Q), segun(['«La Malkevnia.» Consta.', '«Muy lejos.» Desde aquí, todo lo está. Consta.', 'Vigía-3. Y pregunto yo.']), elige('Casilla dos: motivo.', ['Te oí por la radio.', 'Vengo a verte.', 'El relevo.'], Q), segun(['Emito cada año nuevo. No sabía que se oyera. Consta.', '«Verme.» No hay casilla. Hago una.', '«Relevo.» No hay casilla. Nunca ha hecho falta.']), ['sonda', 'Casilla tres. ¿Trae novedades?'], ['sputnik', 'Mrrp. «Un gato.»'], ['sonda', '«Un gato.» Consta. ¿Es de los que caen o de los que miran?'], ['sputnik', 'Miau. «Según la hora.»']]);
      await C.espera(1.4);
      await quieta([['sonda', 'No me giro. Si me giro, no miro.'], ['sonda', 'Un capitán me abrió esta ventana. Luego colgó una tela. Dijo: «Es una sorpresa. Falta poco».'], 1, ['sonda', 'Eso consta hace once ciclos.'], ['tuerca', 'Hay un invento que la baja. Una ficha empuja a otra, y así hasta aquí. Le faltan tres piezas.'], ['sonda', 'No tengo prisa. No me la dieron.']]);
    }, { en: { x: 0, y: 0, z: -1.3, yaw: 0 } });

    // 3 · el invento: se empuja una ficha y lo demás va solo, si no falta nada
    await C.paso('invento', async () => {
      const F = I.P, NOM = { ficha: 'una ficha', via: 'un trozo de vía', canica: 'una canica' }, DONDE = { ficha: 'Pon la ficha en su hueco.', via: 'Pon el trozo de vía en su hueco.', canica: 'Pon la canica en su carril.' };
      const AYUDA = {
        empuja: [[35, 'tuerca', 'La primera ficha está en la entrada, en una repisa. Un dedo basta.'], [80, 'vega', 'Entrando en la nave, a la izquierda. De pie, la primera de la fila.']],
        ficha: [[50, 'ada', 'Falta una ficha. Mira debajo de algo que cojee. O que haya dejado de cojear.'], [110, 'tuerca', 'La mesa de la cocina. Está demasiado recta.']],
        via: [[50, 'vega', 'Un trozo de vía también sujeta cosas. Busca algo que se tenga muy tieso.'], [110, 'tuerca', 'Los libros del altillo. Se sube por el taller.']],
        canica: [[50, 'ada', 'Una canica de ese tamaño pasa por cualquier cosa. Por un pomo, por ejemplo.'], [110, 'tuerca', 'El mueble de los doce cajones, en el taller. Un pomo no es como los demás.']],
        pon: [[40, 'tuerca', 'El hueco se ve desde el taller. Tiene un cartel.'], [90, 'ada', 'Dos huecos están en el taller, y uno por encima de tu cabeza. El otro, en el cuarto de plástico.']],
        ve: [[25, 'tuerca', 'La canica está dando vueltas en un embudo. Espera a que haya alguien.'], [60, 'vega', 'En el mirador. Al fondo del todo.']],
      };
      let era = ''; const mano = () => ['ficha', 'via', 'canica'].find(q => F[q] === 1), faltan = () => ['ficha', 'via', 'canica'].filter(q => F[q] === 0);
      const estado = () => { const f = I.fase, m = mano(), n = faltan(); if (f === 'embudo') return dentro() ? 'mira' : 've'; if (I.corre) return 'corre'; if (m) return 'pon-' + m; if (!E.empezado && !I.paso) return 'empuja'; if (n.length) return 'busca-' + n.join('-'); return I.empezable ? 'empuja' : 'corre'; };
      const pinta = q => { const [a, b] = q.split('-'), n = faltan(); if (a === 'corre' || a === 'mira') { C.rumbo(a === 'corre' ? 'Síguelo. No se para solo.' : null); C.pistas(null); return; } if (a === 'empuja') C.rumbo('Empuja la primera ficha, en la entrada.'); else if (a === 've') C.rumbo('Ve al mirador. La canica te está esperando.'); else if (a === 'pon') C.rumbo(DONDE[b]); else C.rumbo(`Falta${n.length > 1 ? 'n' : ''} ${n.map(x => NOM[x]).join(', ').replace(/, ([^,]*)$/, ' y $1')}.`); C.pistas(AYUDA[a === 'busca' ? b : a]); };
      C.vigila(() => { if (C.enPaso !== 'invento') return; if (I.corre) E.empezado = 1; const q = estado(); if (q !== era) { era = q; pinta(q); } });
      // ella no se gira, pero lo oye todo, y lo da por horas: detrás son las seis
      const oye = (n, f, ...l) => C.aparte(async () => { await C.evento(n, f); C.radio(l); });
      oye('invento', null, 1.2, ['sonda', 'Ruido a las seis. Muchos, y muy seguidos. Consta.', LEJOS]); oye('hueco', d => d.id === 'ficha', 0.8, ['sonda', 'Se ha parado. Siempre se paraba ahí.', LEJOS], ['tuerca', 'Falta una ficha. Y luego, vía. Y una canica. Estarán por la nave, haciendo de otra cosa.']);
      oye('pieza', d => d.cogida, 0.6, ['tuerca', 'Una pieza que trabajaba de otra cosa. Mis respetos.']); oye('luces', d => d.grupo === 'una', 0.9, ['sonda', 'Un pitido a las siete. Y huele a bombilla. Consta.', LEJOS]); oye('luces', d => d.grupo === 'dos', 0.6, ['sonda', 'Algo ha volcado. No parece grave. Consta.', LEJOS]); oye('embudo', null, 0.7, ['sonda', 'Seis notas a las siete. Precioso. Y ahora, algo da vueltas.', LEJOS]);
      if (!I.corre && !piezas.encendida) C.radio([0.6, ['tuerca', 'Empuja la primera ficha y vemos dónde se atasca. Así se arregla todo.']]);
      await C.hasta(() => piezas.encendida); C.musica(despierta); await C.hasta(() => sabana.suelo || sabana.vista && !I.corre); C.rumbo(null); C.pistas(null); await C.espera(1.2);
      await C.radio([['vega', 'Cuatro millones de soles, en un círculo sin luz.'], 0.8, ['tuerca', 'Hmpf. Es grande.'], ['sonda', 'La tela ha caído. Lo he oído. No me giro.']]);
    }, { hecho: () => piezas.acaba(), en: { x: 0, y: 0, z: -7.6, yaw: 0 } });

    // 4 · el relevo: la orden la llevaba ella, en la espalda, desde el primer día
    await C.paso('relevo', async () => {
      C.rumbo('Acércate a Vigía-3.'); C.pistas([[30, 'vega', 'Está junto al cristal, a la izquierda. Es más baja que su sombra.']]); await C.cerca('sonda', 2.1); C.rumbo(null); C.pistas(null);
      await quieta([elige('Ha sonado a que ha quedado bien. ¿Ha quedado bien?', ['Muy bien.', 'Gírate y mira.', 'Tras la tela parecías más alta.'], Q), segun(['Consta. «Muy bien.»', 'No puedo. Estoy mirando.', 'La tela exagera. Consta.']), ['ada', 'No parpadea. Me lloran los ojos a mí.'], ['sonda', 'Parpadeé una vez. En el 640. Me perdí algo.'], 0.9, ['sonda', 'No se sabe qué.'], ['sonda', 'Escuecen. Consta.']]);
      await C.espera(0.5);
      await quieta([['sonda', 'Llevo un sobre en la espalda. Pone: «Abrir si te cansas».'], ['sputnik', 'Mrrp. «¿Y te has cansado?»'], ['sonda', 'No me lo han preguntado nunca.'], 1.2, ['sonda', 'Ábralo usted. Yo no llego.']]);
      C.rumbo('Abre la portezuela de su espalda.'); C.pistas([[25, 'tuerca', 'Detrás, a media altura. Tiene un tirador.']]); await C.toque({ id: 'tapa', en: V(P.x, 0.62, P.z + 0.2), texto: 'Abrir la portezuela', radio: 1.9, tol: 0.5 }); C.rumbo(null); C.pistas(null);
      son.golpe({ tipo: 'metal', hz: 3.4, fuerza: 0.22, en: sonda.raiz.position }); await C.anima(0.9, k => { sonda.tapa = suave(0, 1, k); }); await C.espera(0.35); await C.pliegue(); await C.anima(0.6, k => { sonda.tapa = 1 - suave(0, 1, k); });
      await quieta([elige('¿Qué pone?', ['«Deja la guardia un rato.»', '«Ya miramos nosotros.»'], Q), segun(['«Un rato.» ¿Tiene fecha?', '«Nosotros.» ¿Tiene fecha?']), ['ada', 'Ciclo 202. Es del día en que la dejaron aquí.', { gesto: 'duda' }], 1.6, ['sonda', 'Entonces es una orden.'], 1.2, ['sonda', 'Y llego tarde.']]);
      await C.espera(0.7);
      await quieta([elige('El relevo se hace diciendo quién mira. ¿Quién mira?', ['Yo.', 'Yo y un gato.', 'Todos los de la radio.'], Q), segun(['«Yo.» Con eso basta.', 'Cuatro ojos. Consta.', 'Cinco voces y un maullido. Consta.']), 0.8, ['sonda', 'Sin novedad. Guardia entregada.']]);
      // mil trescientos ochenta y seis ciclos después del último: el parpadeo
      M.enCharla = true; C.musica(null); await C.espera(1.6); son.ruido({ hz: 520, a: 190, dura: 1.1, q: 4, fuerza: 1.1, en: sonda.cara }); ojos.v = 0.85; ojos.a = [0, 0]; await C.espera(1.35); son.golpe({ tipo: 'metal', hz: 5, fuerza: 0.6, en: sonda.cara }); await C.espera(1.5); ojos.v = 1.3; ojos.a = [1, 1]; await C.espera(1.1); M.enCharla = false; C.musica(despierta);
      await quieta([['sonda', 'Ah.'], 0.9]); guardia = false; M.enCharla = true; son.ruido({ hz: 300, a: 420, dura: 1.6, q: 3.5, fuerza: 0.7, en: sonda.raiz.position }); sonda.mirar(sala); await C.vivo(sonda.encara(sala, 2.6)); await C.espera(0.4); sonda.mirar(V(2.2, 1.9, -13)); await C.espera(1.1); sonda.mirar(V(-3.2, 2, -12.6)); await C.espera(1.1); sonda.mirar(sala); await pestanea(2); M.enCharla = false;
      await quieta([['sonda', 'Hay una habitación.'], 1.5, ['sonda', '¿Desde cuándo?'], ['tuerca', 'Desde hace once ciclos. Acabada, desde hace un rato.'], 1.3, ['sonda', 'Precioso.'], 0.6]); ojos.suyos = true; sonda.mirar(null);
    }, { hecho: () => { sonda.en({ x: P.x, y: 0, z: P.z, ry: -0.35 }); guardia = false; ojos.suyos = true; }, en: { x: -0.9, y: 0, z: -14.9, yaw: 0.25 } });

    // 5 · el catalejo: dos ojos que se tienen que llevar bien
    await C.paso('oculares', async () => {
      cat.libre = true; C.rumbo('Enfoca el catalejo.'); C.pistas([[25, 'vega', 'Mueve cada ocular por su lado, hasta que los dos vean lo mismo.'], [65, 'tuerca', 'Cuando uno encaja, hace clic. Entonces, a por el otro.']]);
      C.radio([0.4, ['sonda', 'El catalejo tiene dos ojos. Como yo. Hay que ponerlos de acuerdo.'], ['sputnik', 'Mau. «Yo tengo tres con el del casco. Y no presumo.»']]); await C.hasta(() => cat.mirando && cat.enfocado); cat.reloj(1); await C.espera(1);
    }, { hecho: () => { est.enfocado = true; cat.libre = true; cat.reloj(1); }, en: { x: 0.62, y: 0, z: -15.2, yaw: 0 } });

    // 6 · la guardia: el centro no da trabajo
    await C.paso('guardia', async () => {
      const mirando = (a, b, r = 0.06, seg = 0.8) => { let n = 0; return C.hasta(dt => { n = cat.falta(a, b) < r ? n + dt : 0; return n > seg; }); }, copia = [['pulcro', '¡Bip! ¡Copiado! ¡Por duplicado!'], ['pulcro', '¡Bip! ¡Por triplicado! ¡Me he emocionado!'], ['pulcro', '¡Bip! ¡Me he quedado sin papel! ¡Sigo en el brazo!']];
      // si alguien se entretiene por el camino, también consta
      C.aparte(async () => { for (;;) { const e = await C.evento('vista', d => APARTE[d.id] && !E.parte[d.id]); if (C.enPaso !== 'guardia') return; const [hora, texto, dice] = APARTE[e.id]; E.parte[e.id] = { hora, texto, vista: e.id }; C.guarda(); C.radio([['sonda', dice]]); } });
      let pedida = false; if (!E.parte.doce) {
        if (!cat.mirando) { C.rumbo('Mira por el catalejo.'); C.pistas([[30, 'vega', 'El catalejo está junto al cristal, en su pie. Ya está enfocado.']]); await C.hasta(() => cat.mirando); C.rumbo(null); C.pistas(null); } await quieta([['sonda', 'En el centro nunca hay nada. No da trabajo.'], ['sonda', 'Se mira por el borde, como un reloj. Las horas las rayé yo, con un alfiler.'], ['sonda', 'Lo que está a punto de caer se queda ahí. Se empieza por las doce.']]);
        C.rumbo('Mira a las doce.'); C.pistas([[20, 'sonda', 'Las doce están arriba. Suba despacio.'], [50, 'vega', 'Busca el número en el borde. Arriba del todo.']]); await mirando(...cat.donde('luz'), 0.075); C.rumbo(null); C.pistas(null);
        await quieta([elige('¿Qué hay a las doce?', ['Nada.', 'Estrellas que van despacio.', 'Un hueco muy tranquilo.'], Q), segun(['Correcto.', 'Correcto. Esas no cuentan.', 'Correcto. Y bien dicho.']), ['sonda', 'A las doce nunca hay nada. Por eso se empieza ahí.'], ['sonda', HORAS[0].pide]]); pedida = true; E.parte.doce = { hora: 'A las doce', texto: 'Nada.' }; C.guarda();
      }
      for (const [i, h] of HORAS.entries()) {
        if (E.parte[h.id]) continue; if (!cat.mirando) { C.rumbo(`${h.rumbo.slice(0, -1)} por el catalejo.`); await C.hasta(() => cat.mirando); }
        if (!pedida) C.radio([() => cat.id === h.id ? null : C.decir('sonda', h.pide, { espera: false })]); pedida = false; C.rumbo(h.rumbo); C.pistas([[25, 'vega', 'Los números están en el borde del cristal, alrededor del agujero.'], [60, 'sonda', 'Es una cosa pequeña. Está quieta. Casi todas lo están.']]);
        await C.hasta(() => cat.id === h.id); C.rumbo(null); C.pistas(null); await C.espera(0.7); const sigue = HORAS.slice(i + 1).find(x => !E.parte[x.id]), cierra = q => () => { ojos.suyos = false; ojos.v = 1.2; ojos.a = q; };
        await quieta([elige(i ? '¿Qué apunto?' : '¿Qué hay? Con sus palabras. Va al parte.', h.dice, Q), segun(h.oye), () => { E.parte[h.id] = { hora: h.hora, texto: h.dice[dijo], vista: h.id }; C.guarda(); son.ruido({ hz: 2600, a: 1700, dura: 0.5, q: 1.3, fuerza: 0.2, en: puntos.cuaderno }); }, ...(i === 0 ? [['sonda', 'Voy a cerrar un ojo. Por turnos.'], cierra([0, 1])] : i === 1 ? [['sonda', 'Cierro el otro. Solo por probar.'], cierra([0, 0])] : []), ...(sigue ? [['sonda', sigue.pide]] : [])]); pedida = !!sigue; C.radio([copia[i], ...(i === 1 ? [['tuerca', 'A rayas. Hmpf. Ese es mío.']] : [])]);
      }
      await C.radio([]); await C.espera(1.6); await quieta([['sonda', 'He tenido los dos ojos cerrados un rato.'], 0.8, ['sonda', 'No se ha caído nada.']]); ojos.v = 1.4; ojos.a = [1, 1]; ojos.suyos = true; llama = 3; await C.espera(0.8); cat.sale();
    }, { hecho: () => { cat.libre = true; cat.reloj(1); }, en: { x: 0.62, y: 0, z: -15.2, yaw: 0 } });

    // 7 · qué hace la gente cuando no mira
    await C.paso('acabar', async () => {
      const ya = !!acabada(); C.rumbo(null); await C.espera(0.7);
      await habla([['sonda', 'Guardia hecha. Ahora me sobra tiempo. No sé dónde se pone.'], elige('¿Qué hace la gente cuando no mira?', ['Acabar cosas.', 'Empezar cosas.', 'Merendar.']), segun(['«Acabar.» Eso no lo he visto nunca.', 'Eso lo oí once ciclos. ¿Y acabarlas?', 'No tengo boca. ¿Y acabar cosas? ¿Se hace?']), ['vega', 'En El Abismo nada termina de caer. En esa nave, nada termina.'], ya ? ['sonda', 'Ahí hay una acabada. En la repisa. ¿Puedo ir a verla?', { mira: puntos.estante }] : ['sonda', 'Aquí hay tres cosas a medias. Las oía no acabarse. Acabe una y tráigala, que la vea.']]);
      // el siguiente turno es del gato
      const alto = V(0.62, 1.52, -16.24); gato.quieto(); const sube = C.vivo(gato.ve({ x: 0.62, y: 0, z: -15.4 }, { corre: true })).then(() => C.vivo(gato.salta(alto, { alto: 0.35 }))).then(() => { gato.encara({ x: 0.62, z: -30 }); gato.sienta(); gato.mira({ x: 0.5, y: 3, z: -40 }); }); C.aparte(() => sube); cat.libre = false;
      C.radio([1.2, ['sputnik', 'Mrrp. «De mirar me encargo yo. Mirar a la nada es lo mío.»'], ['sonda', 'Relevo aceptado. No parpadee mucho.', { mira: alto }]]);
      if (!ya) {
        let era = ''; const estado = () => manos.lleva ? 'lleva' : manos.lista.some(m => m.hecha) ? 'coge' : 'acaba'; const quita = C.vigila(() => { const q = estado(); if (q === era) return; era = q; C.rumbo({ lleva: 'Déjalo donde se vea, en el mirador.', coge: 'Llévalo al mirador, donde se vea.', acaba: 'Termina una de las tres cosas a medias.' }[q]); C.pistas(q === 'acaba' ? [[40, 'ada', 'Hay un barco en una botella, un jersey con una manga y una partida sin acabar.'], [90, 'tuerca', 'El barco, en el banco del taller. Se tira del hilo tres veces.'], [150, 'vega', 'La partida está en la mesa de la cocina. Le falta una bola.']] : [[35, 'vega', 'En el mirador, a la derecha, hay una repisa con luz. Pone «donde se vea».']]); }); await C.hasta(() => acabada()); quita();
      }
      C.rumbo(null); C.pistas(null); const m = acabada(); E.acabada = m.id; C.guarda(); await C.espera(0.7);
      const lado = cap.pos.z < -14.6 ? V(1.15, 0, -13.75) : V(1.05, 0, -15.0); sonda.mirar(puntos.estante); C.aparte(() => C.radio([0.9, ['sonda', 'Voy.']])); await C.vivo(va(V(-0.35, 0, -15.35), 0.6)); await C.vivo(va(lado, 0.6)); await C.vivo(sonda.encara(puntos.estante, 0.7)); sonda.mirar(puntos.estante); await C.cerca('estante', 3.4, 4);
      const DE = { barco: [['sonda', 'He andado nueve pasos. Consta.'], ['sonda', 'Un barco. Dentro de una botella. ¿Por dónde sale?'], ['tuerca', 'No sale. Ese es el truco.'], 1, ['sonda', 'Como lo mío. Pero en bonito.']], partida: [['sonda', 'He andado nueve pasos. Consta.'], ['sonda', 'Novecientos doce empates. ¿Quién gana?'], ['vega', 'Nadie. Por eso siguen quedando.'], 1, ['sonda', 'Sin novedad, novecientas doce veces. Pero a propósito.']], jersey: [['sonda', 'He andado nueve pasos. Consta.'], ['sonda', 'Una manga es más larga. ¿Es un fallo?'], ['ada', 'Es que la hizo otra persona. Se nota, y me gusta.'], 1, ['sonda', 'Se nota quién ha estado. Consta.']] }[m.id];
      await habla([...DE, elige('Está acabado. ¿Y ahora qué hace?', ['Nada. Ya está.', 'Se mira.', 'Hacer bonito.']), segun(['«Ya está.» Dos palabras. No las había usado nunca juntas.', 'Mirar. Eso sé hacerlo.', 'Se le da bien.']), 1, ['sonda', 'Precioso.', { mira: puntos.estante }]]); sonda.mirar(puntos.estante); await C.espera(1.4);
    }, { hecho: () => { manos.acaba(E.acabada || 'barco'); sonda.en({ x: 1.05, y: 0, z: -15.0, ry: 1.0 }); }, en: { x: -0.4, y: 0, z: -13.2, yaw: 0 } });

    // 8 · a las doce hay algo
    await C.paso('novedad', async () => {
      const [dx, dy] = cat.donde('luz'), alto = V(0.62, 1.52, -16.24); if (gato.modo === 'sigue') gato.en({ ...alto, ry: PI }).sienta(); cat.libre = true;
      await habla([['sputnik', 'Miau. «A las doce hay algo.»', { mira: alto }], ['sonda', 'A las doce nunca hay nada.', { mira: alto }], ['sputnik', 'Mrrau. «Pues se mueve.»'], 0.8, ['sonda', 'Mire usted. Yo estoy fuera de servicio.']]);
      gato.salta({ x: 1.35, y: 0, z: -15.6 }, { alto: 0.2 }); let e = 0.02, sube = 0; const crece = C.vigila((dt, t) => { sube += dt; e = Math.min(0.055, 0.02 + sube * 0.0012); cat.cosa('luz', { x: dx, y: dy, e: e * (1 + 0.08 * Math.sin(t * 5)) }); });
      C.rumbo('Mira a las doce por el catalejo.'); C.pistas([[30, 'vega', 'Arriba del todo. Donde no había nada.']]); let n = 0; await C.hasta(dt => { n = cat.falta(dx, dy) < 0.07 ? n + dt : 0; return n > 0.9; }); C.rumbo(null); C.pistas(null); crece();
      let k = 0; const viene = C.vigila((dt, t) => { k += dt; cat.cosa('luz', { x: dx + 0.004 * Math.sin(t * 0.9), y: dy + 0.0035 * k, e: Math.min(0.16, e + 0.0085 * k) * (1 + 0.05 * Math.sin(t * 7)) }); });
      await quieta([1.2, ['ada', 'De ahí no sale nada. Lo ponen todos los libros.'], ['vega', 'Eso se mueve. Hacia fuera. Hacia ti.'], 0.8, ['tuerca', 'Esa luz la conozco. Hmpf. Es mi pila de más.'], ['sonda', 'Quite el ojo. Ya se ve sin cristal.']]); viene(); cat.sale(); cat.libre = false; cat.cosa('luz', { e: 0 });
      await llega(false);
      await quieta([['linterna', '¡Guau!', FUERA], 1, ['sonda', 'Alto. ¿Quién va?'], () => { busca(); }, ['linterna', '¿Y ahí dentro qué hay?', FUERA], ['sonda', 'Una habitación. Es nueva. Procedencia.'], ['linterna', 'De ahí.', { ...FUERA, gesto: 'si' }], 1, ['sonda', 'De ahí no sale nada.'], 0.8, ['linterna', 'Ya. He salido yo.', FUERA]]);
      C.musica(null); await C.espera(2.2); await quieta([['sonda', 'No hay casilla.'], 1.4]);
      // la primera palabra nueva desde el 989
      sonda.mirar(null); await C.vivo(sonda.encara(cap.pos, 1.3)); M.enCharla = true; for (const [h, d] of [[2600, 0.34], [2300, 0.2], [2500, 0.42], [2200, 0.3]]) { son.ruido({ hz: h, a: h * 0.7, dura: d, q: 1.4, fuerza: 0.26, en: sonda.cara }); await C.espera(d + 0.16); } await C.espera(0.7); M.enCharla = false;
      await habla([['sonda', 'Novedad.'], 2.4, () => pestanea(1), 0.5, ['sonda', 'Es broma.'], 2.2, () => pestanea(2), 0.4, ['sonda', 'No.', { gesto: 'no' }], 1.3, ['sonda', 'Es verdad.', { gesto: 'salto' }]]); son.campana({ hz: 1174.66, fuerza: 0.14, dura: 3, en: sonda.cara }); ojos.suyos = true; C.musica(despierta); E.novedad = 1; C.guarda(); await C.espera(1.2);
    }, { hecho: () => { sonda.en({ x: P.x, y: 0, z: P.z, ry: 0.5 }); cat.libre = true; }, en: { x: 0.2, y: 0, z: -14.6, yaw: 0.1 } });

    // 9 · el parte de hoy
    await C.paso('parte', async () => {
      if (!linterna.visible) await llega(true); gato.sigue(true);
      await habla([['tuerca', 'Conté las pilas y puse una de más. Se la ha encontrado.'], ['linterna', 'Me ha dado para llegar al fondo. ¡Y para volver!', FUERA], ['ada', '¿Y qué hay en el fondo?'], ['linterna', 'Otra puerta.', FUERA], 1, ['sonda', '¿Se queda?'], ['linterna', 'No puedo. Aún hay cosas cerradas.', FUERA]]); foco.activo = false; persigue = false; await marcha();
      await habla([['pulcro', '¡Bip! ¡«Novedad» no tiene casilla! ¡He hecho una! ¡Con marco!'], ['sonda', 'El cuaderno se ha llenado. Hoy he gastado la última línea.'], ['sonda', 'Está en la mesa. Lléveselo. Empiezo otro.', { mira: puntos.cuaderno }]]);
      recuerdo.grupo.visible = true; piezas.cuaderno.visible = false; est.sinCuaderno = true; C.rumbo('Coge el cuaderno de guardia, en la mesa.'); C.pistas([[30, 'vega', 'La mesa de la lámpara verde, a la derecha según se entra al mirador.']]); await C.coge(recuerdo); C.recuerdo(); C.rumbo(null); C.pistas(null); await C.espera(0.4);
      const orden = ['paraguas', 'calcetin', 'lista', 'sombrero', 'tostada']; await C.lee({ dibujo: parteDeHoy({ entradas: orden.map(q => E.parte[q]).filter(Boolean), ultima: 'Novedad.' }), boton: 'Cerrar el cuaderno' });
      const id = E.acabada || 'barco', SUYA = {
        barco: ['¿Que has acabado el barco? ¿Con los tres palos?', ['Con los tres.', 'Me he limitado a tirar.', 'Y ya no sale.'], ['Los tres. Voy a tener que sentarme.', 'Tirar. Once ciclos, y no se me ocurrió tirar.', 'Pues ya somos dos. Yo tampoco salgo de la cocina.']],
        partida: ['¿Que has acabado la partida? ¿Quién ha ganado?', ['Tablas.', 'La mesa cojea.', 'Nadie. Como siempre.'], ['Novecientas doce. Qué alivio.', 'Claro, si le has quitado la ficha. Bien hecho.', 'Entonces habrá que jugar otra. Qué pena tan grande.']],
        jersey: ['¿Que has acabado el jersey? ¿Las dos mangas?', ['Las dos. Casi iguales.', 'Una llega más lejos.', 'Abriga.'], ['«Casi.» Así quedan las cosas acabadas. No lo sabía.', 'Perfecto. Siempre dejo las cosas un poco lejos.', 'Entonces guárdamelo. Iré a por él. Pronto.']],
      }[id];
      await C.radio([0.5, () => { for (const [hz, r] of [[880, 0], [740, 0.18]]) son.tono({ hz, dura: 0.3, forma: 'triangle', fuerza: 0.06, retraso: r }); }, 0.7]);
      await habla([[TOSTADORA, 'La Tostadora, buenas. Olemos a quemado, pero es aposta.'], elige(SUYA[0], SUYA[1], Q, TOSTADORA), segun(SUYA[2], {}, TOSTADORA), ['sonda', 'La sorpresa ha gustado. Consta.'], 1, [TOSTADORA, 'Once ciclos diciendo que faltaba poco. Ven a contármelo, anda. Y la tostada de las diez es mía.'], ['sonda', 'Sigue sin saberse de qué lado.']], Q);
      await C.vivo(va(V(P.x, 0, P.z), 0.6)); await C.vivo(sonda.encara(V(P.x, 0, -40), 0.9)); sonda.mirar(ventana);
      await quieta([['sonda', 'A esta hora llaman. Tres notas. No dejan motivo.'], elige('Yo contesto: «Sin novedad».', ['¿Y hoy qué vas a decir?', '¿Quién llama?', 'Llevan mucho llamando.'], Q), segun(['Hoy tendré que improvisar.', 'No consta. Pero no fallan ni un año.', 'Y yo contestando. Nos entendemos.']), 0.8, ['sonda', 'Vuelvo a mi puesto. Un rato. Luego descanso otro.'], ['sonda', 'Ahora parpadeo cada cuatro segundos. Qué despilfarro.']]);
      C.rumbo('Vuelve a la Libélula.');
    }, { hecho: () => { recuerdo.grupo.visible = false; piezas.cuaderno.visible = false; est.sinCuaderno = true; sonda.en({ x: P.x, y: 0, z: P.z, ry: PI }); guardia = false; ojos.suyos = true; sonda.mirar(ventana); cat.libre = true; }, en: { x: 0.2, y: 0, z: -14.2, yaw: 0.2 } });
    cat.libre = true;

    // ——— Linterna, que sale de donde no sale nada ———
    function pone(p, k, cabeceo = 0) { linterna.en({ x: p.x, y: p.y, z: p.z, ry: 0 }); linterna.raiz.rotation.x = cabeceo; linterna.raiz.updateMatrixWorld(true); astro.position.set(p.x, p.y + 0.62, p.z + 0.25); brilla.value = k; }
    /** Llega volando desde El Abismo hasta el cristal. `ya`: ya estaba. */
    async function llega(ya) {
      const a = V(5.4, 14.5, -58), b = V(-3.4, 5.2, -30), c = V(-0.45, 0.72, -17.75), q = V(), flota = () => { let f = 0; C.vigila(dt => { if (!linterna.visible || linterna.yendo) return; f += dt; pone(tmp.set(c.x + 0.05 * Math.sin(f * 0.7), c.y + 0.045 * Math.sin(f * 1.3), c.z), 0.35, 0.05 * Math.sin(f * 0.9)); }); }; astro.visible = linterna.visible = true; linterna.foco = 1; linterna.mirar(null);
      if (ya) { pone(c, 0.35); flota(); return; }
      M.enCharla = true; ojos.suyos = false; ojos.v = 12; ojos.a = [1.1, 1.1]; sonda.mirar(b); son.ruido({ hz: 240, a: 1300, dura: 4.4, q: 1.1, fuerza: 1, ataque: 2.4, en: V(0, 1.5, -17) }); for (const [i, hz] of [587.33, 739.99, 880, 1174.66].entries()) son.tono({ hz, dura: 2.6, ataque: 0.5, fuerza: 0.05, retraso: 0.9 * i, en: V(0, 2, -17) });
      C.mira(V(0.9, 5.2, -30), 1.1); C.aparte(async () => { await C.vivo(va(V(0.6, 0, -14.55), 1.7)); await C.vivo(va(V(-0.45, 0, -15.2), 1.7)); await C.vivo(va(V(P.x, 0, P.z), 1.5)); await C.vivo(sonda.encara(V(-0.6, 0, -30), 0.35)); sonda.mirar(linterna.raiz); });
      let girado = false; await C.anima(4.6, k => { const s = k * k * (3 - 2 * k), u = 1 - s; q.set(0, 0, 0).addScaledVector(a, u * u).addScaledVector(b, 2 * u * s).addScaledVector(c, s * s); q.y += 0.12 * Math.sin(k * 26) * (1 - k); pone(q, mezcla(1.5, 0.35, suave(0.55, 1, k)), 0.5 * (1 - s)); if (k > 0.5 && !girado) { girado = true; C.mira(V(-0.6, 1.35, -17.4), 1.6); } }, k => k);
      son.golpe({ tipo: 'vidrio', hz: 0.7, fuerza: 0.8, en: V(-0.45, 1.3, -16.9) }); await C.anima(0.7, k => { pone(tmp.set(c.x, c.y, c.z - 0.22 * Math.sin(PI * k) * (1 - k * 0.5)), 0.35); }, k => k); flota(); await C.espera(0.4); M.enCharla = false;
    }
    /** El foco recorre la habitación, y Sputnik detrás. */
    function busca() {
      const R = [[-1.7, -13.3], [-1.9, -12.3], [0.2, -12.3], [1.2, -13.5], [1.4, -14.9], [-1.6, -14.7]]; let i = 0, t = 0, corre = 0; const d = V(cap.pos.x, 0, cap.pos.z + 0.1); persigue = true; foco.activo = true; gato.quieto();
      C.vigila(dt => {
        if (!persigue) { if (foco.activo) foco.activo = false; return; } t += dt; const [x, z] = R[i % R.length]; d.x += (x - d.x) * (1 - Math.exp(-dt * 1.7)); d.z += (z - d.z) * (1 - Math.exp(-dt * 1.7)); if (Math.hypot(x - d.x, z - d.z) < 0.25 && t > 1.3) { i++; t = 0; }
        linterna.mirar(tmp2.set(d.x, 0, d.z)); const n = linterna.raiz.position, y = n.y + 0.55; tmp.set(n.x, y, n.z + 0.3); const f = lim((-16.55 - tmp.z) / (d.z - tmp.z)); foco.desde.lerpVectors(tmp, d, f); foco.mira(d);
        if ((corre -= dt) <= 0) { const g = gato.pos, l = Math.hypot(d.x - g.x, d.z - g.z); corre = 0.45; if (l > 0.35 && gato.modo !== 'salta') { if (l < 1 && t > 0.9) { corre = 1.2; gato.salta({ x: d.x, y: 0, z: d.z }, { alto: 0.3, espera: 0.12 }); } else gato.ve({ x: d.x, y: 0, z: d.z }, { corre: true }); } }
      });
    }
    /** Y se va a ver qué tiene dentro lo demás. */
    async function marcha() {
      linterna.yendo = true; linterna.mirar(null); const a = linterna.raiz.position.clone(), b = V(3.2, 2.4, -24), c = V(16, 11, -52), q = V(); son.ruido({ hz: 900, a: 260, dura: 2.6, q: 1, fuerza: 0.4, en: V(0.5, 1.5, -17) }); sonda.mirar(linterna.raiz); await C.anima(3.4, k => { const s = k * k, u = 1 - s; q.set(0, 0, 0).addScaledVector(a, u * u).addScaledVector(b, 2 * u * s).addScaledVector(c, s * s); pone(q, mezcla(0.35, 1.4, s) * (1 - suave(0.86, 1, k)), -0.4 * s); }, k => k); linterna.visible = astro.visible = false; linterna.foco = 0; brilla.value = 0; sonda.mirar(null);
    }
  },

  // ——— si se vuelve otro día ———
  visita(C) {
    const D = ['He parpadeado mil cien veces. No se ha caído nada.', 'A las doce vuelve a no haber nada. De momento.', 'He mirado la habitación. Sigue ahí. Consta.', 'La tostada ha girado un poco. O me hace ilusión.', 'El gato hizo dos turnos. En uno dormía. Consta en el otro.', 'He puesto «precioso» en el parte. No había casilla. Ahora hay.', 'Anoche descansé un cuarto de hora. No sé cómo lo hacen a diario.', 'Ha pasado una luz a lo lejos. Le he guiñado un ojo. Los dos, por turnos.'], E = C.estado;
    C.usa({ id: 'vigia', en: C.sonda, texto: 'Pedir novedades', radio: 2.2, tol: 0.5, hacer: () => { const n = E.charlas || 0; E.charlas = n + 1; C.guarda(); return C.charla([['sonda', D[n % D.length], { gesto: n % 2 ? 'duda' : 'si' }]]); } });
  },

  // ——— de vuelta ———
  async vuelta(C) {
    await C.charla([
      ['pulcro', '¡Bip! ¡He archivado la novedad por duplicado! ¡Ahora son dos novedades!'],
      ['ada', '«De El Abismo no sale nada.» He tenido que tacharlo en cuatro libros.', { gesto: 'duda' }],
      ['vega', 'A lápiz, espero.'],
      ['tuerca', 'Una pila. Lo que hace una pila de más.'],
      ['sputnik', 'Mrrp. «He atrapado la luz. Tres veces. No quiero hablar de ello.»'],
    ]);
  },
};
