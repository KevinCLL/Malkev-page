// 11-linterna.js · «Entro un momento». Una nave que solo se enciende dando la vuelta entera, un agujero lleno de puertas y alguien que lleva doscientos ciclos sin poder apartar la vista de una caja.
import { crearSonda } from '../personajes/sondas.js';
import { ponerGato } from '../personajes/gato.js';
import { crearRecuerdo } from '../historia/recuerdos.js';
import { rodeito } from '../../pecios/rodeo-lejos.js';
import { paquete as hazPaquete, ALTO as ALTO_P } from '../../pecios/paquete.js';
import { A, G, RM, CZ } from '../../pecios/rodeo-casa.js';

const PI = Math.PI, lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), suave = (a, b, x) => { x = lim((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mezcla = (a, b, k) => a + (b - a) * k;
/** Las tres notas a las que contestan todas. */
const TRES = [1318.5, 1046.5, 880];
/** La música, que casa con las campanas de cada bombilla y con esas tres notas. El Rodeo, a oscuras, va en mi menor y casi parado; con corriente, en mi mayor. Dentro del agujero empieza siempre en fa y nunca se queda ahí: es una pregunta. Delante de la caja baja la voz. */
const MUSICA = {
  aOscuras: { raiz: 82.41, compas: 13, brillo: 400, fuerza: 0.24, densidad: 0.28, acordes: [[0, 7, 10, 15], [-4, 3, 7, 12], [-7, 3, 8, 12], [-5, 3, 10, 15]] },
  conLuz: { raiz: 82.41, compas: 9, brillo: 760, fuerza: 0.29, densidad: 0.7, acordes: [[0, 7, 9, 16], [-3, 4, 7, 12], [-7, 4, 9, 12], [-10, 5, 9, 12]] },
  curiosa: { raiz: 87.31, compas: 8, brillo: 640, fuerza: 0.3, densidad: 0.95, acordes: [[0, 7, 11, 16], [2, 9, 14, 18], [-1, 6, 9, 14], [-8, 4, 7, 11]] },
  callada: { raiz: 87.31, compas: 12, brillo: 380, fuerza: 0.22, densidad: 0.26, acordes: [[-8, -1, 7, 11], [-1, 6, 9, 14], [0, 7, 11, 16], [-1, 6, 9, 11]] },
  clara: { raiz: 87.31, compas: 8, brillo: 900, fuerza: 0.34, densidad: 0.9, acordes: [[-5, 2, 11, 18], [0, 7, 11, 16], [-8, 4, 11, 19], [-10, 2, 9, 18]] },
  suave: { raiz: 87.31, compas: 11, brillo: 520, fuerza: 0.27, densidad: 0.45, acordes: [[0, 7, 11, 16], [-5, 2, 11, 18], [-3, 4, 9, 12], [-8, 4, 7, 11]] },
};
const ANTES = { medio: 'antes de tiempo' }, HONDO = { medio: 'desde muy dentro' }, Q = { mira: false };
const PINO = { nombre: 'El Quinto Pino', color: '#9fd8b4', medio: 'desde lejos', voz: { hz: 205, baile: 0.35, forma: 'triangle', dura: 0.09, cada: 3 }, ritmo: 36 };
/** El camino hasta la caja, sala por sala. */
const CAMINO = ['armario', 'hotel', 'carton', 'fichero', 'nevera'];
/** Lo que dice la tripulación dentro del agujero. Se oye al entrar en una sala y habla de la siguiente; a la vuelta hay que decirlo todo, a su hora. */
const ANTICIPO = {
  rellano: ['tuerca', 'Coge el carrete de la mesa. De nada.'],
  armario: ['ada', 'Cuenta las puertas, hazme el favor. A mí siempre me sale una más.'],
  hotel: ['tuerca', 'Buena cinta, la de ese cartón.'],
  carton: ['ada', '¡Fichas! Perdona. No toques nada. Bueno. Toca una.'],
  fichero: ['pulcro', '¡Bip! ¡Cuidado con la aceituna!'],
  nevera: ['vega', 'Dile que la luz sigue encendida. No la ha apagado nadie.'],
};
/** Lo que dijo ella en cada sala la cuarta vez que entró. Cuando la sala se queda quieta, se oye. */
const ECOS = {
  armario: 'Un armario. Dentro, abrigos. Dentro, bolsillos. Miro uno y vuelvo.',
  hotel: '¡Puertas! Abro una y vuelvo. Y la de al lado, que si no se ofende.',
  carton: 'Estoy dentro de una caja. DENTRO. ¿Y fuera qué hay? Miro y vuelvo.',
  fichero: 'Cuántos cajones. Abro los de abajo y vuelvo. Los de arriba, también.',
  nevera: 'Queda media pila. Da para mirar una cosa más. Una. Y vuelvo.',
};
/** Qué decir si alguien se queda parado en una sala a oscuras. */
const AYUDA = {
  armario: [[20, 'vega', 'Donde no hay luz, nada se está quieto. Cuelga una bombilla y se lo piensa.'], [55, 'tuerca', 'Una percha libre es un gancho. Arriba, en la barra.']],
  hotel: [[40, 'ada', 'En los pasillos de hotel hay un aplique en la pared. Le falta la bombilla.']],
  carton: [[35, 'tuerca', 'El gancho cuelga del techo. Súbete a algo.'], [80, 'vega', 'Una solapa caída es una cuesta. Por el centro.']],
  fichero: [[35, 'ada', 'La lámpara está en la galería. En los archivos siempre hay una escalera.'], [80, 'tuerca', 'Si la escalera se va sola, empújala. Se cansa antes.']],
  nevera: [[35, 'pulcro', '¡Bip! ¡En las neveras, la bombilla va en la pared! ¡Lo pone en el manual de la nevera!']],
};
/** Lo que deja escrito cuando vuelve a pasar por delante de la caja. */
const NOTAS = ['He vuelto a pasar. Por el otro lado también es caja.', 'Hoy me ha preguntado una puerta qué tengo dentro. No lo sé. Qué bien.', 'Llevo abiertas cuarenta y una. Queda una menos. O una más.', 'He encontrado un sitio sin nada dentro. He mirado tres veces, por si acaso.', 'Si lees esto, abre la que tengas más cerca. Y luego me cuentas.'];

export const capitulo = {
  id: 'linterna', n: 11, titulo: 'Entro un momento', sonda: 'linterna', recuerdo: 'linterna',
  senal: { texto: 'Entro un momento. No apaguéis.', dial: 0.79 },
  mundo: { nombre: 'El Rodeo', donde: 'Amarrado a la boca de un agujero', modelo: rodeito, aspecto: { a: '#07202e', b: '#2c6e7a', c: '#ffc27a', aire: false, giro: 0 } },

  // ——— a bordo ———
  async pista(C) {
    await C.charla([
      ['ada', 'Linterna. Ciclo 208. La mandaron a mirar dentro de las cosas: cuevas, pozos, cajas.'],
      ['ada', 'Entró en un agujero de gusano. Salió tres veces a por pilas. De la cuarta no hay apunte.'],
      ['pulcro', '¡Bip! ¡«Un momento»! ¡Van ochocientos dieciocho ciclos de momento!'],
      ['tuerca', 'Hmpf. Pilas. Voy a hacer un paquete.'],
      ['vega', 'A la puerta del agujero hay una nave amarrada. No hay nadie y hay una luz encendida.'],
      ['sputnik', 'Mau. «Una luz encendida es que hay alguien, o que lo va a haber.»'],
      ['vega', 'Por dentro de un agujero se llega antes a los sitios. No sé para qué.', { gesto: 'duda' }],
    ]);
  },
  viaje: { charla: [
    ['vega', 'La bola es el agujero. Lo que lleva atado al lado se llama El Rodeo.'],
    ['ada', 'Era la nave de quien hoy lleva El Quinto Pino. Se cambió para vivir más lejos.'],
    ['tuerca', 'En el asiento va un paquete. Tres pilas. Las he contado.'],
    ['pulcro', '¡Bip! ¡Yo también quería contarlas! ¡No me ha dejado!'],
    ['tuerca', 'Están contadas.'],
    ['vega', 'De la puerta a la proa hay dos metros. Quien vivía ahí no los usó nunca.'],
  ] },

  // ——— dos sitios: la nave amarrada y lo que hay dentro del agujero ———
  sitios: {
    rodeo: {
      nombre: 'El Rodeo', sitio: () => import('../../pecios/rodeo.js'), luz: new URL('../../pecios/rodeo.luz.json', import.meta.url).href,
      preparar(S) {
        const [x, y, z] = A(G(12), RM, 1.3), gato = ponerGato(S, { en: { x, y, z, ry: 0 }, zona: '' }), P = hazPaquete(S), vuela = { f: null }; gato.sigue(true); S.cada(dt => vuela.f?.(dt));
        const paquete = S.objeto({ id: 'paquete', partes: P.cerrado, en: { x: 1.72, y: 0.86, z: 9.75, rx: 0.5, ry: 0.7 }, zona: '', texto: 'Coger el paquete', titulo: 'El paquete de Tuerca', nota: 'Pone «3 pilas». Pesa como cuatro.', inclina: 1.1, llevar: true, textoLlevar: 'Llevártelo', radio: 2.4 }); paquete.grupo.visible = false;
        return { gato, paquete, vuela };
      },
    },
    gusano: {
      nombre: '', donde: 'Más grande que por fuera', sitio: () => import('../../pecios/gusano.js'), luz: new URL('../../pecios/gusano.luz.json', import.meta.url).href,
      preparar(S, { puntos }) {
        const p = puntos.sonda, sonda = crearSonda(S, 'linterna', { en: { x: p.x, y: 0, z: p.z, ry: PI }, zona: 'caja' }), g = puntos.gatos.rellano, gato = ponerGato(S, { en: { x: g.x, y: 0, z: g.z, ry: PI }, zona: '' }), P = hazPaquete(S), Z = { zona: 'caja' };
        const recuerdo = crearRecuerdo(S, 'linterna', { en: { x: p.x - 1.2, y: 0.161, z: p.z - 0.24, ry: 0.5 }, ...Z, texto: 'Coger la caja pequeña', textoLlevar: 'Llevártela a bordo', textoDejar: 'Dejarla ahí' });
        const cerrado = S.movil(P.cerrado, { ...Z, id: 'paquete' }), abierto = S.movil(P.abierto, { ...Z, id: 'papel' }), viejas = [0, 1, 2].map(i => S.movil(P.pila(true), { ...Z, id: 'gastada-' + i })), nuevas = [0, 1, 2, 3].map(i => S.movil(P.pila(false), { ...Z, id: 'pila-' + i })); for (const m of [cerrado, abierto, ...viejas, ...nuevas]) m.visible = false;
        const nota = S.movil([[new S.THREE.PlaneGeometry(0.15, 0.2), { tipo: 'papel', color: '#f7efdc', rugosidad: 0.95, dosCaras: true }]], { en: { x: puntos.caja.x - 0.2, y: 0.115, z: puntos.caja.z + 0.31, rx: -0.42 }, ...Z, id: 'nota-suya' }); nota.visible = false;
        // lo que lleva puesto va con ella: cada pila, a la espalda, en su sitio
        const puestas = [null, null, null], lleva = { puestas, huesos: sonda.pilas || [-1, 0, 1].map(i => { const h = new S.THREE.Object3D(); h.position.set(i * 0.088, 0.0425, -0.236); sonda.raiz.children[0].add(h); return h; }) }; S.cada(() => { sonda.raiz.updateWorldMatrix(true, true); for (let i = 0; i < 3; i++) { const m = puestas[i], h = lleva.huesos[i]; if (h) h.visible = false; if (m && h) { h.updateWorldMatrix(true, false); h.matrixWorld.decompose(m.position, m.quaternion, m.scale); m.visible = sonda.visible; } } });
        return { sonda, gato, recuerdo, cerrado, abierto, viejas, nuevas, nota, lleva, hueco: P.sitios };
      },
    },
  },

  /** Entre los dos sitios se va y se viene cuando se quiera: cada vez que se cruza, se sigue por donde se iba. */
  jugar(C) {
    return new Promise((acaba, falla) => {
      const sigue = () => (C.donde === 'gusano' ? dentro(C, pasa) : fuera(C, pasa)).then(r => r && acaba(), falla), pasa = (a, o) => C.cambia(a, { velo: '#0b2a30', ...o }).then(sigue, falla); sigue();
    });
  },

  async vuelta(C) {
    await C.charla([
      ['pulcro', '¡Bip! ¡Inventario! ¡El paquete decía tres pilas y faltan cuatro!'],
      ['tuerca', 'Contaría mal.'],
      ['pulcro', '¡Bip! ¡Tuerca no cuenta mal!'],
      ['tuerca', 'Hmpf. Hoy sí.'],
      ['ada', 'La caja va a la estantería. Cerrada. No la voy a abrir. Ni la voy a mirar tanto.', { gesto: 'duda' }],
      ['sputnik', 'Mau. «Dentro hay algo. Lo he olido. No lo pienso decir.»'],
    ]);
  },
};

/** Al salir del agujero se aparece en el fuelle, de cara a la proa. */
const BOCA = (() => { const [x, , z] = A(G(-44), 7.3, 0); return { x, y: 1.28, z, yaw: G(44) }; })();
/** Una pregunta y lo que se contesta a cada respuesta, dentro de la misma charla: así nadie se cuela por la radio entre medias. */
function hablador(C) { let dijo = 0; return { elige: (t, l, o, q = 'sonda') => async () => { dijo = await C.elige(q, t, l, o); }, segun: (l, o, q = 'sonda') => () => C.decir(q, l[dijo], o), habla: (l, o) => C.charla(l, o), get dijo() { return dijo; } }; }
/** Cada vez que el sitio avise de algo. */
const cadaVez = (C, evento, f) => C.aparte(async () => { for (;;) f(await C.evento(evento)); });

// ——— El Rodeo: primero se enciende para poder entrar; al final se vuelve a dejar una pila en su hueco ———
async function fuera(C, pasa) {
  const { S, piezas, gato, cosas, THREE, estado: E } = C, { carrete, cajon, proa } = piezas, { paquete, vuela } = cosas, son = S.sonido, cap = S.capitan, hecho = id => C.partida.hecho('linterna', id), { elige, segun, habla } = hablador(C);
  const V = (x, y, z) => new THREE.Vector3(x, y, z), en = (gr, r, y) => V(...A(G(gr), r, y)), grados = p => { const g = Math.atan2(-p.x, p.z - CZ) * 180 / PI; return g < -22.5 ? g + 360 : g; }, lejos = p => Math.hypot(p.x, p.z - CZ), dentroDe = p => lejos(p) < 6.2 && lejos(p) > 2;
  /** De cara a la proa, en el camino largo, a tantos grados de la puerta. */
  const enVuelta = (gr, y, r = RM) => { const f = G(gr), [x, , z] = A(f, r, 0); return { x, y, z, yaw: Math.atan2(Math.cos(f), Math.sin(f)) }; }, SUELOS = [[252, 1.28], [186, 0.96], [122, 0.64], [40, 0.32], [-99, 0]], suelo = gr => SUELOS.find(([g]) => gr >= g)[1], TALLER = [186, 252], quinque = en(297.6, 5.86, 2.26);
  const cruza = () => { proa.cruza = () => { pasa('gusano'); return true; }; };
  C.musica(piezas.encendida ? MUSICA.conLuz : MUSICA.aOscuras); if (!piezas.encendida) C.aparte(async () => { await C.hasta(() => piezas.encendida); C.musica(MUSICA.conLuz); });

  if (!hecho('adios')) {
    // Sputnik flota dormido por delante: siempre un trozo más allá, y nunca más lejos de lo que llega la luz
    if (!piezas.encendida) { const g = { gr: 12, a: 12, v: 0, y: 0, t: 0 }, TOPE = [33, 113, 177, 243, 304]; { const k = Math.min(4, carrete.tramo); if (k) g.gr = g.a = [12, 58, 136, 200, 268][k]; g.y = suelo(g.gr); } vuela.f = dt => {
      if (piezas.encendida) { vuela.f = null; const p = gato.pos; C.vivo(gato.salta({ x: p.x, y: suelo(g.gr), z: p.z }, { alto: 0.02, espera: 0 })).then(() => gato.sigue(true)); return; }
      const c = cap.pos, k = grados(c); g.t += dt; if (dentroDe(c) && k > g.a - 15) g.a = Math.max(g.a, Math.min(TOPE[Math.min(4, carrete.tramo)], k + 17)); g.v += (lim((g.a - g.gr) * 0.9, -17, 17) - g.v) * (1 - Math.exp(-dt * 1.7)); g.gr += g.v * dt; g.y += (suelo(g.gr + 3) - g.y) * (1 - Math.exp(-dt * 2)); gato.pos.set(...A(G(g.gr), RM + 0.4 * Math.sin(g.t * 0.27), g.y + 1.2 + 0.13 * Math.sin(g.t * 0.5))); gato.esquiva?.(dt);
    }; } else gato.sigue(true);
    if (!hecho('escotilla')) C.adelanta('gusano'); let leida = false; cadaVez(C, 'nota', d => { if (d.id === 'nota' && !leida) { leida = true; C.radio([0.3, ['ada', '«La sonda del foco.» Es ella.']]); } });

    await C.paso('paquete', async () => {
      const g = paquete.grupo; g.visible = true; C.vigila((dt, t) => { if (!g.visible || paquete.enMano || paquete.llevado) return; g.rotation.set(0.5 + 0.3 * Math.sin(t * 0.37), t * 0.24, 0.3 * Math.sin(t * 0.29)); g.position.y = 0.86 + 0.06 * Math.sin(t * 0.6); });
      C.rumbo('Coge el paquete de Tuerca.'); C.radio([1, ['tuerca', 'Se te ha escapado el paquete. Es eso que da vueltas.']]); C.pistas([[35, 'tuerca', 'Cuadrado. Con cordel. Delante de la puerta.']]);
      await C.loQueSea([C.coge(paquete), C.hasta(() => dentroDe(cap.pos))]); if (!paquete.llevado) { paquete.llevado = true; g.visible = false; C.aviso('El paquete se ha enganchado a la bota. Se viene.'); }
      C.radio([0.4, ['tuerca', 'Que no se moje. Que no se agite. Que no se cuente.']]);
    }, { hecho: () => { paquete.grupo.visible = false; } });

    await C.paso('puerta', async () => {
      C.rumbo('Entra en El Rodeo.'); C.deCamino([{ cerca: V(-0.93, 1.42, 0.6), radio: 3.2, tras: 1.6, cuando: () => !leida, di: () => { leida = true; return C.radio([['ada', 'Hay una nota. «Si vuelve la sonda del foco, las pilas están en el segundo cajón.»']]); } }]); C.pistas([[45, 'vega', 'Arrímate a la puerta. Hay algo a lo que agarrarse.']]);
      cadaVez(C, 'puerta', d => { const l = [null, ['tuerca', 'Pues tira.'], ['tuerca', 'Hmpf.'], ['tuerca', 'De lado. Hasta la puerta da un rodeo.']][d.intento]; if (l && C.enPaso === 'puerta') C.radio([0.4, l]); }); await C.hasta(() => dentroDe(cap.pos));
    });

    await C.paso('vuelta', async () => {
      const taller = () => { const g = grados(cap.pos); return dentroDe(cap.pos) && g > TALLER[0] && g < TALLER[1]; };
      // qué falta, y la ayuda que toca: los segundos cuentan desde que cambia lo que falta, no desde que se entró
      const QUE = {
        punta: ['Coge la punta del cable.', [[40, () => C.radio([['tuerca', carrete.tramo ? 'Cuelga del último arco. Es un enchufe rojo con ganas.' : 'A la izquierda, entrando. Es un enchufe rojo con ganas.']])]]],
        arco: ['Cuelga el cable en el siguiente arco.', [[50, 'tuerca', 'Cada arco tiene su gancho, arriba.'], [110, 'vega', 'La vuelta es siempre hacia el mismo lado. Sigue a Sputnik.']]],
        proa: ['Enchufa el cable en la proa.', [[45, 'tuerca', 'El enchufe de la proa está en la pared, pasada la escotilla.']]],
        mira: ['Mira en el segundo cajón.', [[30, 'ada', 'El segundo empezando por arriba. O por el medio. Son tres.']]],
        falta: ['Falta mirar en el segundo cajón del taller.', [[40, 'vega', 'El taller es la sala de antes de la proa.']]],
      };
      let era = ''; const fueraYa = C.vigila(() => { const aqui = taller(), q = !hecho('cajon') && (piezas.encendida || aqui && carrete.tramo >= 3) ? aqui ? 'mira' : 'falta' : piezas.encendida ? 'ya' : !carrete.lleva ? 'punta' : carrete.tramo < 4 ? 'arco' : 'proa', k = q + carrete.tramo; if (k === era) return; era = k; C.rumbo(QUE[q]?.[0] || null); C.pistas(QUE[q]?.[1] || null); });
      const POR = { 1: ['vega', 'En los mapas ha tachado siempre lo más corto. Me cae bien.'], 2: ['ada', 'Las postales no llevan sello. Las entregaba en mano, por el camino largo.'], 3: ['tuerca', 'Un taller. Segundo cajón, decía la nota.'], 4: ['vega', 'Ahí delante está la luz. Es un quinqué. Nadie de aquí lo ha encendido.'] }; cadaVez(C, 'cable', d => { if (POR[d.colgado]) C.radio([1.1, POR[d.colgado]]); });
      if (!piezas.encendida && !carrete.tramo) C.radio([0.8, ['vega', 'Sin corriente y sin peso. Y aun así, hay una luz en alguna parte.'], ['tuerca', 'Busca una punta de cable. Siempre hay una punta de cable.']]);
      await C.todo([
        C.parte('luz', async () => { await C.hasta(() => piezas.encendida); await C.espera(2.8); C.radio([['tuerca', 'Corriente. Y peso. Las cosas vuelven a saber dónde iban.'], ['sputnik', 'Miau. «He caído de pie. Que conste.»']]); }, { hecho: () => { if (!piezas.encendida) piezas.enciende(); } }),
        C.parte('cajon', async () => { await C.hasta(() => cajon.abierto); await C.espera(1.8); C.radio([['ada', 'Una por cada vez que salió. El hueco es para la cuarta.'], ['tuerca', 'Limpias y en fila. Así se guarda lo que se ha usado bien.'], ['tuerca', 'El paquete no va ahí. El paquete es para ella.']]); }),
      ]); fueraYa(); C.rumbo(null); C.pistas(null);
    }, { hecho: () => { if (!piezas.encendida) piezas.enciende(); }, en: () => { const k = carrete.tramo; if (piezas.encendida) return enVuelta(200, 0.96); return k ? enVuelta([0, 34, 116, 180, 246][Math.min(4, k)], suelo([0, 34, 116, 180, 246][Math.min(4, k)]) + 0.25) : { x: 0.2, y: 0.25, z: -1.5, yaw: 0.6 }; } });

    await C.paso('escotilla', async () => {
      C.rumbo('Abre la escotilla de la proa.'); C.deCamino([{ cerca: quinque, radio: 2.3, tras: 0.7, di: [['ada', 'Ella pidió que no apagaran. Y aquí nadie ha apagado.']] }]); C.pistas([[45, 'vega', 'Es la puerta redonda. La abre un volante que hay al lado.']]);
      await C.hasta(() => proa.abierta && proa.k > 0.9); C.rumbo(null); C.pistas(null); await C.radio([]); await C.espera(0.6);
      await habla([['linterna', '¿Y eso qué tiene dentro?', HONDO], ['ada', 'Es ella. Lejísimos.'], ['vega', 'Un aviso. Ahí dentro la radio llega a su aire. A veces, antes de que hablemos.'], 0.5, ['pulcro', '¡Bip! ¡Cuidado con la aceituna!', { medio: 'desde dentro del agujero' }], 0.7, ['pulcro', '¡Bip! ¡Yo no he dicho eso!'], ['vega', 'Todavía no.', { pausa: 0.3 }]], Q);
    }, { hecho: () => { proa.abre(); }, en: enVuelta(296, 1.28) });

    // ya se puede cruzar. Sputnik no espera a nadie
    cruza(); C.rumbo('Asómate al agujero.'); C.pistas([[40, 'vega', 'Pasada la escotilla hay un fuelle. Al final, el agujero.']]); await C.muestra(enVuelta(300, 1.28));
    if (!E.salto) { E.salto = 1; C.aparte(async () => { await C.espera(0.4); await C.vivo(gato.ve([en(316, 5.1, 1.28), en(316, 7.6, 1.28)], { v: 1.9 })); C.radio([['sputnik', 'Mau. «Huele a armario.»']]); await C.espera(0.5); await C.vivo(gato.salta(en(316, 10.6, 2.2), { alto: 0.5, espera: 0.5 })); gato.visible = false; son.campana({ hz: 1760, dura: 2.5, fuerza: 0.05, en: en(316, 9.4, 2.3) }); C.guarda(); }); } else gato.visible = false;
    await C.hasta(() => false);
  }

  // ——— a la vuelta ———
  vuela.f = null; paquete.grupo.visible = false; cruza(); gato.visible = true; gato.sigue(true); if (!piezas.encendida) piezas.enciende(); if (!C.partida.fin('linterna')) await C.muestra(BOCA);
  await C.paso('tarde', async () => {
    C.rumbo(null); await C.espera(0.8); await habla([['vega', 'Ya se te oye bien. Ahora nos toca a nosotros. Si no lo decimos, no te habrá llegado.'], ['tuerca', 'Coge el carrete de la mesa.'], ['ada', 'Cuenta las puertas, hazme el favor.'], ['tuerca', 'Buena cinta, la de ese cartón.'], ['ada', '¡Fichas! Perdona.'], ['pulcro', '¡Bip! ¡Cuidado con la aceituna! ¡Ya! ¡Ya está dicho! ¡Qué descanso!'], ['vega', 'Y dile que la luz sigue encendida.'], 0.7,
      elige('¿Se lo has dicho?', ['Se lo he dicho.', 'Se ha puesto contenta.', 'Dice que así puede ir más lejos.'], Q, 'vega'), segun(['Entonces ha llegado a tiempo.', 'Las luces hacen eso.', 'Más lejos. Para eso se deja una luz.'], {}, 'vega'), ['tuerca', 'De nada.']], Q);
  });
  await C.paso('hueco', async () => {
    C.rumbo('Deja la pila gastada en el segundo cajón.'); C.pistas([[40, 'tuerca', 'En el taller. La sala de antes de la proa.']]); C.vigila(() => { cajon.espera = cajon.abierto && !cajon.llena; });
    await C.toque({ id: 'hueco', en: cajon.hueco, texto: 'Dejar la pila en su sitio', radio: 2.1, tol: 0.6, atraves: true, cuando: () => cajon.abierto }); cajon.pon(); C.rumbo(null); C.pistas(null); C.aviso('La cuarta. En su sitio.'); await C.espera(1.9);
    await C.radio([() => { for (const [hz, r] of [[587.3, 0], [440, 0.2], [440, 0.9], [587.3, 1.1]]) son.tono({ hz, dura: 0.28, forma: 'triangle', fuerza: 0.05, retraso: r }); }, 1.6]);
    await habla([[PINO, 'El Quinto Pino al habla. Estamos donde siempre: lejos.'], [PINO, 'Desde aquí El Rodeo es un punto. Hoy es un punto con más luz.'], elige('¿Ha vuelto la del foco?', ['Sigue dentro. Con pilas nuevas.', 'Se ha ido por el fondo.', 'Ha llenado el cuarto hueco.'], Q, PINO), segun(['Bien. Que no le falten.', 'Por el fondo. Claro. Lo del otro lado ya lo sabía.', 'La cuarta. Le guardé el sitio, por si acaso.'], {}, PINO), [PINO, 'Me pidió que no apagara. Así que me cambié de nave y dejé esta.'], ['tuerca', 'Hmpf. Una nave entera para una luz.'], [PINO, 'Las hay con menos motivo.'], 1, ['vega', 'La pongo en la carta. Las luces que no se apagan van en la carta.']], Q);
    C.rumbo('Vuelve a la Libélula. La luz se queda.');
  }, { hecho: () => { if (!cajon.llena) cajon.pon(); } });
  cajon.espera = false; C.pistas(null); if (C.partida.fin('linterna')) C.deCamino([{ cerca: quinque, radio: 2.6, tras: 1.2, di: [[PINO, 'El Quinto Pino. El punto sigue encendido. Buenas noches.']] }]);
  await C.muestra(); return true;
}

// ——— dentro del agujero: cinco salas que no se están quietas y, al fondo, ella ———
async function dentro(C, pasa) {
  const { S, piezas, puntos, sonda, gato, cosas, THREE, estado: E } = C, { bombillas, caja, fondo, carrete, puertas, cruces } = piezas, { recuerdo, cerrado, abierto, viejas, nuevas, nota, lleva, hueco } = cosas, son = S.sonido, cap = S.capitan, hecho = id => C.partida.hecho('linterna', id), { elige, segun, habla } = hablador(C);
  const V = (x, y, z) => new THREE.Vector3(x, y, z), SU = V(puntos.sonda.x, 0, puntos.sonda.z), B = V(puntos.caja.x, 0.34, puntos.caja.z), X0 = B.x, sala = () => piezas.sala, enCaja = () => sala() === 'caja' && !cruces.dentro; E.oido ||= {};
  piezas.salida.hacer = () => { pasa('rodeo', { en: BOCA }); }; caja.libre = fondo.libre = hecho('adios'); bombillas.veda = hecho('quien') ? null : 'caja'; recuerdo.usar.activo = false;
  C.musica(hecho('caja') ? MUSICA.suave : hecho('nuevas') ? null : hecho('quien') ? MUSICA.callada : MUSICA.curiosa);

  C.aparte(async () => { await C.espera(0.15); C.lugar('Dentro del agujero', 'Más grande que por fuera', 4200); });
  // Sputnik ya ha llegado a todas partes: siempre está sentado junto a la puerta buena
  const enLaCaja = () => { gato.visible = true; gato.en({ x: X0, y: E.abre ? 0.4 : 0.5, z: B.z, ry: 0 }); if (E.abre) gato.sienta(); else gato.tumba(); };
  const sienta = s => { if (s === 'caja' && hecho('caja') && !hecho('adios')) return enLaCaja(); const g = s === 'rellano' && hecho('adios') ? V(0.8, 0, -1.3) : puntos.gatos[s]; gato.visible = !!g; if (g) gato.en({ x: g.x, y: 0, z: g.z, ry: 0.12 }).sienta(); };
  // la radio llega a su aire: cada sala trae una frase que aún no se ha dicho
  const antes = s => { const a = ANTICIPO[s]; if (!a || E.oido[s] || hecho('adios')) return; E.oido[s] = 1; C.guarda(); C.radio([1.3, [...a, ANTES]]); };
  let estaba = null; C.vigila(() => { const s = sala(); if (s === estaba) return; estaba = s; sienta(s); if (C.enPaso) antes(s); });
  // y cada bombilla, una que se dijo hace mucho: la luz de la sala tiembla con la voz
  let suena = null; C.vigila((dt, t) => { if (!suena) return; if (sala() !== suena || cruces.dentro) { suena = null; return; } S.luces.poner('luz', 0.86 + 0.14 * Math.sin(t * 9.1) * Math.sin(t * 5.3), 0); });
  cadaVez(C, 'bombilla', d => { const s = d.sala; if (ECOS[s]) C.radio([1.7, () => { if (sala() === s) suena = s; }, () => C.decir('linterna', ECOS[s], { espera: false, medio: sala() === s ? 'hace mucho, aquí' : 'hace mucho, ahí atrás' }), () => { if (suena) { suena = null; S.luces.poner('luz', 1, 0.4); } }, ...(s === 'hotel' ? [['sputnik', 'Mau. «Por aquí ya pasé mañana.»']] : [])]); });

  // ella: a dónde mira, cuánta luz le queda y cómo anda, que es a saltitos
  let fija = null, foco = { v: hecho('nuevas') ? 1 : hecho('quien') ? 0 : 0.17, tiembla: !hecho('quien') }; const mira = p => () => { fija = p; if (!p) sonda.mirar(null); }, tronco = sonda.raiz.children[0];
  C.vigila((dt, t) => { if (fija) sonda.mirar(fija); sonda.foco = foco.v * (foco.tiembla ? 0.8 + 0.2 * Math.sin(t * 13) * Math.sin(t * 3.1) - (Math.sin(t * 1.7) > 0.96 ? 0.5 : 0) : 1); });
  { let d = 0, n = 0; sonda.anda = q => { d += q; const k = (d / 0.24) % 1; sonda.raiz.position.y = 0.055 * Math.sin(PI * k); if (Math.floor(d / 0.24) > n) { n = Math.floor(d / 0.24); son.golpe({ tipo: 'tela', hz: 2.1 + 0.4 * (n % 2), fuerza: 0.42, en: sonda.raiz.position }); } }; }
  const va = async (l, v = 0.8) => { await C.vivo(sonda.recorre(l.map(([x, z]) => V(X0 + x, 0, z)), { v })); sonda.raiz.position.y = 0; }, encara = (p, seg = 0.8) => C.vivo(sonda.encara(p, seg)), alCapitan = async () => { const p = sonda.raiz.position, a = Math.atan2(cap.pos.x - p.x, cap.pos.z - p.z) - sonda.raiz.rotation.y; fija = null; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > 0.7) await encara(cap.pos); };

  // las pilas: las gastadas, las nuevas y la que sobra
  const SUELO = V(X0 + 0.42, 0, SU.z + 0.62), espalda = new THREE.Object3D(); espalda.position.set(0, 0.43, -0.27); sonda.raiz.add(espalda); const enPapel = i => V(SUELO.x + hueco[i].x, hueco[i].y, SUELO.z + hueco[i].z), HUECOS = [V(X0 - 1.45, 0, -4.83), V(X0 - 1.55, 0, -4.83)], recta = new THREE.Quaternion();
  const lleva3 = l => { for (let i = 0; i < 3; i++) lleva.puestas[i] = l?.[i] || null; }, correa = si => { if (sonda.correa) sonda.correa.visible = si; }, enSuMochila = i => { const h = lleva.huesos[i]; h.updateWorldMatrix(true, false); return V().setFromMatrixPosition(h.matrixWorld); };
  const vuela = (m, b, seg, alto = 0.2) => { const a = m.position.clone(), q = m.quaternion.clone(); m.visible = true; return C.anima(seg, k => { const e = suave(0, 1, k); m.position.lerpVectors(a, typeof b === 'function' ? b() : b, e); m.position.y += alto * Math.sin(PI * e); m.quaternion.slerpQuaternions(q, recta, e); }); }, bolsillo = () => V().copy(C.M.camara.position).addScaledVector(cap.mira, 0.3).add(V(0, -0.42, 0));
  const gastadas = () => { for (const i of [0, 1]) { viejas[i].visible = true; viejas[i].position.copy(HUECOS[i]); viejas[i].quaternion.copy(recta); } viejas[2].visible = false; }, papel = n => { cerrado.visible = false; abierto.visible = true; abierto.position.copy(SUELO); nuevas.forEach((m, i) => { m.visible = i < n; if (i < n) { m.position.copy(enPapel(i)); m.quaternion.copy(recta); } }); };
  lleva3(hecho('nuevas') ? nuevas : hecho('pilas') ? null : viejas); if (hecho('quien') && !hecho('pilas')) sonda.en({ x: SU.x, z: SU.z, ry: PI }); if (hecho('pilas') && !hecho('nuevas')) correa(false);

  // una pila no se cambia con una mano: mientras se está con ella, el carrete espera en el suelo, junto a la lámpara
  C.vigila(() => { const si = enCaja() && hecho('bombilla') && !hecho('adios') && cap.pos.z < -1.5 && (cruces.modo === 'fuera' || fondo.puerta.hoja.fija); if (si && !carrete.posado) { carrete.posa({ x: X0 + 1.35, z: -4.3 }); son.golpe({ tipo: 'madera', hz: 0.9, fuerza: 0.7, en: V(X0 + 1.35, 0.1, -4.3) }); } });

  const entra = s => { const e = puertas[s + ':0'].W.elements, a = e[8], b = e[10]; return { x: e[12] + a * 1.3, y: 0, z: e[14] + b * 1.3, yaw: Math.atan2(-a, -b) }; }, ante = { x: X0 + 0.25, y: 0, z: -2.9, yaw: 0.05 };

  // ——— el camino ———
  await C.paso('carrete', async () => {
    C.rumbo('Coge el carrete.'); C.pistas([[35, 'vega', 'Hay una mesa a la derecha, bajo la bombilla. Encima, el carrete.']]); await C.hasta(() => carrete.lleva);
  }, { hecho: () => carrete.coge() });
  for (const [i, s] of CAMINO.entries()) await C.paso(s, async () => {
    let era = ''; const quita = C.vigila(() => { const q = bombillas.con(s) ? 'ya' : cruces.dentro ? era : sala() === s ? 'cuelga' : !bombillas.con(sala()) ? 'otra' : sala() === 'rellano' && !i ? 'abre' : 'sigue'; if (q === era) return; era = q; C.rumbo({ ya: null, cuelga: 'Cuelga una bombilla.', otra: 'Cuelga una bombilla, o vuelve por donde venías.', abre: 'Abre el armario.', sigue: 'Sigue a Sputnik.' }[q]); C.pistas(q === 'cuelga' ? AYUDA[s] : q === 'sigue' ? [[35, 'sputnik', 'Mau. «Es la puerta donde estoy sentado. Siempre es esa.»']] : q === 'abre' ? [[35, 'vega', 'Enfrente, donde está el gato. Pone «Armario», y con luz los letreros no mienten.']] : null); });
    await C.hasta(() => bombillas.con(s)); quita();
  }, { hecho: () => bombillas.cuelga(s), en: () => i ? entra(CAMINO[i - 1]) : { x: 0, y: 0, z: -1.15, yaw: 0 } });

  // ——— quién hay ———
  await C.paso('quien', async () => {
    C.rumbo('Sigue a Sputnik.'); C.pistas([[45, 'sputnik', 'Mau. «El cajón de la verdura. Dentro no hay verdura.»']]); fija = caja.punto; await C.hasta(() => enCaja() && cap.pos.z < -0.9); C.rumbo(null); C.pistas(null); await C.loQueSea([C.cerca('sonda', 2.5), C.espera(4.5)]); await C.radio([]);
    await habla([['sonda', 'Un momento. Estoy mirando una caja.'], 1.8], Q); C.M.enCharla = true; await alCapitan(); C.M.enCharla = false;
    await habla([['sonda', '¡Guau! Alguien.', { gesto: 'salto' }], () => { fija = carrete.objeto.position; }, elige('¿Y eso qué tiene dentro?', ['¿El carrete? Cable.', 'Luz, pero enrollada.', 'No se acaba nunca.'], Q), segun(['¿Y dentro del cable?', 'Enrollada. Precioso.', 'Entonces dentro hay otro carrete.']), ['sonda', '¿Y la bombilla? ¿Y el casco? ¿Y t…'],
      // se queda sin luz a media pregunta. Y la caja aprovecha
      () => { C.musica(null); foco.v = 0; foco.tiembla = false; fija = null; S.luces.poner('sala', 0.3, 0.12); son.golpe({ tipo: 'vidrio', hz: 0.7, fuerza: 0.7, en: sonda.cara }); son.tono({ hz: 310, a: 70, dura: 0.5, fuerza: 0.05, en: sonda.cara }); }, 1.1, () => { caja.mueve(-1.2, 0.1, 0.8); son.golpe({ tipo: 'tela', hz: 1.4, fuerza: 1, en: caja.punto }); }, 1.2, () => S.luces.poner('sala', 1, 1.4),
      ['sonda', 'Ah. Era la última pila.']], Q);
    C.musica(MUSICA.callada); C.M.enCharla = true; await encara(B, 0.9); fija = B; await C.espera(0.7); fija = V(X0 + 1.4, 0.3, -5.6); await C.espera(0.8); fija = caja.punto; await encara(caja.punto, 0.6); C.M.enCharla = false;
    await habla([['sonda', '¿Ves? Si dejo de mirarla, se va a otra parte. Aquí todo hace eso.'], 0.5, ['sonda', 'No te preocupes. No veo nada, pero la caja no lo sabe.']], Q);
  }, { en: entra('nevera') });

  await C.paso('bombilla', async () => {
    fija = caja.punto; bombillas.veda = null; C.aparte(async () => { await C.evento('bombilla', d => d.sala === 'caja'); caja.mueve(); }); C.rumbo('Cuelga una bombilla antes de que se entere.'); C.pistas([[18, 'sonda', 'Ahí al lado hay una lámpara de pie. Le falta lo de dentro.'], [50, 'vega', 'A la derecha de la alfombra. La lámpara violeta.']]);
    await C.hasta(() => bombillas.con('caja')); C.rumbo(null); C.pistas(null); await C.espera(1.5); C.M.enCharla = true; await encara(B, 0.7); C.M.enCharla = false;
    await habla([['sonda', '¿Se queda quieta?'], mira(V(X0 - 5, 1.1, -3.6)), 1, mira(B), 0.5, ['sonda', 'Sigue ahí.'], mira(V(X0 + 4, 2.4, -2.5)), 1.4, mira(B), 0.35, ['sonda', 'Guau. Sigue ahí.', { gesto: 'salto' }], 0.5, ['sonda', 'Doscientos ciclos sin mirar otra cosa.'], mira(V(X0 + 0.3, 0, -4.9)), 0.8, ['sonda', '¡Hay una alfombra!', { gesto: 'susto' }]], Q);
    C.M.enCharla = true; fija = B; await va([[-0.85, -4.75], [-1.0, -5.7], [-0.7, -6.55], [-0.1, -6.8]]); await encara(B, 0.4); C.M.enCharla = false; await habla([0.4, ['sonda', 'Y por detrás también es caja.'], 0.7, ['sonda', 'Precioso.']], Q);
    C.M.enCharla = true; await va([[-0.75, -6.5], [-1.0, -5.7], [-0.8, -4.7], [SU.x - X0, SU.z]]); C.M.enCharla = false; await alCapitan();
  }, { hecho: () => { bombillas.cuelga('caja'); }, en: ante });
  bombillas.veda = null; if (!hecho('adios')) C.usa({ id: 'pequena', en: recuerdo.grupo, texto: 'Mirar la caja pequeña', radio: 1.7, tol: 0.4, cuando: () => !recuerdo.usar.activo && recuerdo.grupo.visible, hacer: (_, n) => C.decir('sonda', ['Esa luego. Es de otra persona. Aún no sé de quién.', 'La cerré yo. Dentro está igual que el primer día. Creo.', 'Se nota que hay algo porque no suena.'][n % 3], { espera: false }) });

  // ——— el paquete de Tuerca ———
  await C.paso('pilas', async () => {
    C.rumbo(null); lleva3(viejas); correa(true); await C.espera(0.6);
    await habla([['sonda', 'Traes un paquete.', { gesto: 'salto' }], elige('¿Y eso qué tiene dentro?', ['Pilas. De parte de Tuerca.', 'Ábrelo y lo sabes.', 'Adivina.']), segun(['¿Para mí? ¿Y Tuerca qué tiene dentro?', '¿Así? ¿Sin pensarlo doscientos ciclos?', 'Un huevo. Una trompeta. Otro paquete. ¡Pilas!']), ['tuerca', 'Tornillos. Contados.']]);
    cerrado.visible = true; cerrado.position.copy(bolsillo()); cerrado.quaternion.set(0, 0.3, 0, 0.95).normalize(); son.golpe({ tipo: 'tela', fuerza: 0.9 }); await vuela(cerrado, SUELO, 0.9, 0.12); son.golpe({ tipo: 'tela', hz: 0.8, fuerza: 1, en: SUELO }); fija = V(SUELO.x, 0.1, SUELO.z);
    C.rumbo('Abre el paquete.'); C.pistas([[25, 'tuerca', 'Está en el suelo. Se tira del cordel. El cordel se guarda.']]); await C.toque({ id: 'abrir', en: V(SUELO.x, 0.14, SUELO.z), texto: 'Abrir el paquete', radio: 2.1, tol: 0.5, atraves: true }); C.rumbo(null); C.pistas(null);
    son.ruido({ hz: 2400, a: 1500, dura: 0.7, q: 0.9, fuerza: 0.26, en: SUELO }); papel(4); C.aparte(async () => { for (let i = 0; i < 4; i++) { await C.espera(0.09); son.golpe({ tipo: 'metal', hz: 2.6 + i * 0.2, fuerza: 0.5, en: SUELO }); } }); C.aviso('En la etiqueta pone tres. Hay cuatro.'); await C.espera(1.5);
    await habla([['sonda', '¡Por dentro el papel también es papel!'], elige('Pone tres y hay cuatro. ¿Para qué es la otra?', ['Por si acaso.', 'Para luego.', 'No lo sé.']), segun(['«Por si acaso.» Eso por dentro tiene que estar llenísimo.', '¿Cuándo es luego? ¿Está lejos?', '¿No lo sabes? ¡Guau!']), 0.4, ['sonda', 'Las mías van detrás. Yo ahí no llego. Ni me he visto nunca.']]);
    C.M.enCharla = true; await encara(B, 0.9); fija = B; C.M.enCharla = false; C.rumbo('Cámbiale las pilas. Las lleva en la espalda.'); C.pistas([[25, 'tuerca', 'Detrás. Tres cilindros y una correa. Salen tirando hacia arriba.']]);
    const DICE = [['sonda', 'Hace cosquillas.'], ['sonda', 'Esa se gastó en el fichero. En los cajones de arriba.'], ['sonda', 'Y esa, aquí. Entera.']];
    for (const i of [0, 1, 2]) {
      await C.toque({ id: 'vieja', en: espalda, texto: 'Sacar una pila gastada', radio: 2, tol: 0.5 }); const m = viejas[i]; if (!i) { correa(false); son.golpe({ tipo: 'tela', hz: 2.2, fuerza: 0.9, en: espalda.getWorldPosition(V()) }); }
      lleva.puestas[i] = null; son.golpe({ tipo: 'metal', hz: 1.7 + i * 0.2, fuerza: 0.9, en: m.position }); const p = m.position.clone().add(V(0, 0.2, 0)); await vuela(m, p, 0.35, 0); C.radio([DICE[i]]); if (i < 2) { await vuela(m, HUECOS[i], 0.8, 0.3); son.golpe({ tipo: 'metal', hz: 2.1, fuerza: 0.8, en: m.position }); } else { await vuela(m, bolsillo, 0.6, 0.02); m.visible = false; }
    }
    C.rumbo(null); C.pistas(null); C.aviso('Dos se quedan con las demás. La tercera te la guardas: hay un hueco esperándola.'); await C.radio([]); await C.espera(1.3);
    await habla([['sonda', 'Sin pilas no me apago. Las pilas son para el foco.'], ['sonda', 'Yo voy a curiosidad.'], () => C.aviso('Detrás de las pilas hay una puertecita.'), 2.2, mira(V(SU.x + 2, 0.7, SU.z + 1.1)), elige('¿Por qué te callas?', ['Aquí detrás tienes una puerta.', 'Hay algo cerrado.', 'No te lo vas a creer.'], Q), mira(V(SU.x - 2, 0.5, SU.z + 1.2)), 0.5, ['sonda', '¿Yo?'], 1.2, mira(B), ['sonda', '¿Y eso… qué tiene dentro?']], Q);
  }, { hecho: () => { gastadas(); if (!hecho('nuevas')) papel(hecho('dentro') ? 3 : 4); }, en: ante });

  // ——— lo único que no había abierto ———
  await C.paso('dentro', async () => {
    sonda.en({ x: SU.x, z: SU.z, ry: PI }); fija = B; C.rumbo('Abre su portezuela.'); C.pistas([[25, 'sonda', 'Ahí detrás. Donde yo no llego.']]); await C.toque({ id: 'tapa', en: espalda, texto: 'Abrir la portezuela', radio: 2, tol: 0.5 }); C.rumbo(null); C.pistas(null);
    son.golpe({ tipo: 'metal', hz: 3.2, fuerza: 0.8, en: sonda.raiz.position }); await C.anima(1, k => { sonda.tapa = suave(0, 1, k); }); await C.espera(0.4); await C.pliegue(); await C.espera(0.5);
    await habla([['sonda', '¿Eso lo llevaba yo?'], ['sputnik', 'Mau. «Detrás. Todo el rato.»'], 0.8, ['sonda', 'Ochocientos ciclos mirando dentro de todo.'], 1.3, ['sonda', 'Y me faltaba yo.']], Q);
    C.aviso('Donde estaba el papel cabe una pila. Justo.'); await C.espera(0.9); C.rumbo('Guarda ahí la pila que sobra.'); C.pistas([[25, 'sputnik', 'Mau. «La cuarta. La que no está en la etiqueta.»']]); await C.toque({ id: 'guardar', en: espalda, texto: 'Guardar la pila que sobra', radio: 2, tol: 0.5, mantener: 0.9 }); C.rumbo(null); C.pistas(null);
    const m = nuevas[3], hondo = V().copy(espalda.position).setZ(-0.08).setY(0.36); await vuela(m, sonda.raiz.localToWorld(V(0, 0.36, -0.36)), 0.8, 0.12); await vuela(m, sonda.raiz.localToWorld(hondo), 0.45, 0); m.visible = false; son.golpe({ tipo: 'metal', hz: 1.5, fuerza: 0.8, en: sonda.raiz.position }); await C.anima(0.5, k => { sonda.tapa = 1 - suave(0, 1, k); }); son.golpe({ tipo: 'metal', hz: 4.2, fuerza: 1.1, en: sonda.raiz.position }); await C.espera(0.6);
    await habla([mira(V(SU.x + 2, 0.7, SU.z + 1.1)), ['sonda', 'He oído un clic.'], elige('¿Qué has puesto?', ['Algo para luego.', 'No te lo digo.', 'Una cosa. Está mejor dentro.'], Q), segun(['¿Cuándo es luego? No. No me lo digas.', 'No. No me lo digas. Yo tampoco me lo voy a preguntar.', 'Mejor dentro. Nunca lo había pensado.']), mira(B), 1.1, ['sonda', 'Tengo algo dentro y no sé qué es.'], 1, ['sonda', 'Precioso. Ahora la caja soy yo.']], Q);
  }, { hecho: () => { nuevas[3].visible = false; }, en: ante });

  await C.paso('nuevas', async () => {
    sonda.en({ x: SU.x, z: SU.z, ry: PI }); fija = B; lleva3(null); correa(false); C.rumbo('Ponle las tres pilas nuevas.'); C.pistas([[25, 'tuerca', 'En la espalda, donde estaban las otras. Entran solas.']]);
    const DICE = ['Ay. Qué claro.', 'Se ve el suelo entero.', '¡Guau!'];
    for (const i of [0, 1, 2]) {
      await C.toque({ id: 'nueva', en: espalda, texto: 'Poner una pila nueva', radio: 2, tol: 0.5 }); const m = nuevas[i]; await vuela(m, () => enSuMochila(i).add(V(0, 0.16, 0)), 0.75, 0.22); await vuela(m, () => enSuMochila(i), 0.25, 0); lleva.puestas[i] = m; son.golpe({ tipo: 'metal', hz: 1.6 + i * 0.25, fuerza: 1, en: m.position }); son.campana({ hz: [523.3, 659.3, 784][i], dura: 2.2, fuerza: 0.07, en: m.position });
      const de = foco.v, a = [0.14, 0.26, 0.42][i]; C.radio([0.25, ['sonda', DICE[i]]]); await C.anima(0.5, k => { foco.v = mezcla(de, a, k) * (k < 0.4 ? 0.6 + 0.4 * Math.sin(k * 60) : 1); });
    }
    correa(true); C.rumbo(null); C.pistas(null); await C.radio([]); fija = null; C.M.enCharla = true; C.musica(MUSICA.clara);
    // con el foco entero barre todo lo que había alrededor, que no es poco
    C.aparte(() => C.anima(1.2, k => { foco.v = mezcla(0.42, 1, k); })); const barre = [[-6, 3, -9], [-2, 5, -14], [4, 6, -14], [8, 3, -9], [7, 4, 0]]; for (const [x, y, z] of barre) { fija = V(X0 + x, y, z); C.vivo(sonda.encara(fija, 0.8)); await C.espera(0.75); } C.M.enCharla = false; await habla([['sonda', 'Cuántas puertas.'], 1.2], Q); await alCapitan();
    await habla([['sonda', 'He contado tres clics. Y uno de antes.'], 0.9, ['sonda', 'No voy a echar cuentas.', { gesto: 'no' }]]);
  }, { hecho: () => { lleva3(nuevas); correa(true); abierto.visible = false; }, en: ante });
  abierto.visible = false;

  // ——— abrirla o no ———
  await C.paso('caja', async () => {
    let abre = 0; C.rumbo(null); C.musica(null); C.aparte(() => C.anima(1.4, k => { foco.v = mezcla(1, 0.12, k); })); await C.espera(0.5); C.M.enCharla = true; await va([[-0.62, -4.62]]); await encara(B, 0.5); fija = B; C.M.enCharla = false; if (Math.hypot(cap.pos.x - B.x, cap.pos.z - B.z) > 3.1) { C.rumbo('Acércate a la caja.'); C.pistas([[25, 'sonda', 'Ven. Desde ahí también es una caja, pero menos.']]); await C.cerca(B, 3.1); C.rumbo(null); C.pistas(null); }
    await habla([['sonda', 'Doscientos ciclos sin abrirla. ¿Sabes por qué?'], 0.8, ['sonda', 'Porque si la abro, se acaba la curiosidad.'], 1, ['sonda', 'Aunque ahora me quedaría la mía.'], 0.6], Q);
    await habla([async () => { abre = await C.elige('sonda', '¿La abrimos? Entre los dos. O no. Las dos me gustan.', ['Abrirla entre los dos.', 'Dejarla cerrada.']); }], Q); E.abre = abre ? 0 : 1; C.guarda();
    if (!abre) {
      await habla([['sonda', 'Tú, esa solapa. Yo, esta. A la de tres.']], Q); C.rumbo('Levanta una solapa.'); C.pistas([[20, 'sonda', 'La de tu lado. Con cuidado, que lleva mucho tiempo cerrada.']]); await C.toque({ id: 'solapa', en: B, texto: 'Levantar la solapa', radio: 1.9, tol: 0.5, mantener: 1 }); C.rumbo(null); C.pistas(null);
      C.radio([['sonda', '¡Una!']]); caja.abre(); await C.espera(2.6); await habla([['sonda', 'Hay otra caja.'], 1.5, () => { C.musica(MUSICA.clara); }, ['sonda', '¡Hay OTRA CAJA!', { gesto: 'salto' }], 0.7, ['sonda', 'Doscientos ciclos. Y había el doble.']], Q);
      gato.visible = true; C.radio([['sputnik', 'Miau.']]); await C.vivo(gato.ve({ x: X0 + 0.55, y: 0, z: -4.85 }, { corre: true })); await C.vivo(gato.salta({ x: X0, y: 0.4, z: B.z }, { alto: 0.4 })); gato.sienta(); C.vivo(gato.encara({ x: X0 - 0.4, z: -3 }, 0.4)); son.golpe({ tipo: 'tela', fuerza: 1.1, en: B }); await C.espera(0.6);
      await habla([['sonda', '¡Y el gato de alguien! Lo tenía dibujado.', { gesto: 'salto' }], ['sputnik', 'Mau. «Ocupado.»'], 0.8, ['sonda', '¿Y esa qué tendrá dentro?'], 1.4, ['sonda', 'No. Esa, para la vuelta.']], Q);
    } else {
      C.musica(MUSICA.suave); await habla([['sonda', 'Sí. Así sigue siendo las seis cosas.'], 0.5, ['sonda', 'Una tetera. Un planeta pequeño. Otra yo.']], Q);
      gato.visible = true; await C.vivo(gato.ve({ x: X0 + 0.55, y: 0, z: -4.85 }, { corre: true })); await C.vivo(gato.salta({ x: X0, y: 0.5, z: B.z }, { alto: 0.35 })); gato.tumba(); son.golpe({ tipo: 'tela', fuerza: 1.1, en: B }); await C.espera(0.7);
      await habla([['sonda', '¡Y el gato de alguien! Esa la he acertado por fuera.', { gesto: 'salto' }], ['sputnik', 'Mau. «Ocupado.»']], Q);
    }
    await C.espera(0.8); await alCapitan();
    await habla([['sonda', 'Cuando entré pedí que no apagaran. Hace un momento.'], elige('¿Se acordaría alguien?', ['La luz sigue encendida.', 'No la ha apagado nadie.', 'Me han pedido que te lo diga: sigue encendida.']), () => { fija = V(X0 + 1.23, 1.9, -5); S.luces.poner('luz', 0.25, 0.5); }, 1.1, () => S.luces.poner('luz', 1, 1.2), 1.3, () => { fija = null; }, ['sonda', '¿Todavía?'], 1.3, ['sonda', 'Entonces puedo ir más lejos.']]);
  }, { hecho: () => { if (E.abre) caja.abre(); }, en: ante });

  // ——— un momento ———
  /** Ya no está. Su foco solo se entera mientras se la ve: se apaga donde nadie mira y después se quita. */
  const seFue = () => { carrete.posa(null); fija = null; sonda.foco = foco.v = 0; sonda.en({ x: X0, y: -40, z: 0 }); C.aparte(async () => { await C.espera(0.2); sonda.visible = false; }); lleva3(null); for (const m of nuevas) m.visible = false; recuerdo.grupo.visible = false; caja.libre = fondo.libre = true; gastadas(); abierto.visible = cerrado.visible = false; };
  await C.paso('adios', async () => {
    foco.v = 0.3; C.rumbo(null); C.musica(MUSICA.suave); C.M.enCharla = true; fija = recuerdo.grupo.position; await va([[-0.72, -4.2]]); await encara(recuerdo.grupo.position, 0.6); C.M.enCharla = false; await C.espera(0.4); await alCapitan();
    await habla([['sonda', 'Toma. Es para ti.'], ['sonda', 'La cerré el primer día, para quien viniera.', { mira: recuerdo.grupo }]]); recuerdo.usar.activo = true; C.rumbo('Coge la caja pequeña.'); C.pistas([[25, 'sonda', 'La del lazo. Encima de las pilas.']]); fija = recuerdo.grupo.position; await C.coge(recuerdo); C.recuerdo(); C.rumbo(null); C.pistas(null); recuerdo.usar.activo = false; await alCapitan();
    await habla([elige('Pregunta, pregunta.', ['¿Y esto qué tiene dentro?', '¿Se puede abrir?', 'La cuidaré cerrada.']), segun(['¡Eso lo digo yo!', 'Se puede abrir todo. Lo pone en mi papel.', 'Así te dura más.'], { gesto: 'salto' }), 0.7, ['sonda', 'Tú llevas algo mío cerrado. Yo llevo algo tuyo.'], ['sonda', 'Estamos en paz.', { gesto: 'si' }]]); await C.espera(0.6);
    // se va por donde no ha mirado
    C.M.enCharla = true; const P = fondo.puerta.centro; fija = V(P.x, 1.1, P.z); C.aparte(() => C.anima(2, k => { foco.v = mezcla(0.3, 1, k); })); fondo.abre(); C.vivo(C.mira(fondo.puerta.centro, 1.3)); await va([[-1.0, -5.5], [-0.6, -6.7], [0.9, -7.2], [2.1, -8.1], [2.75, -9.0]], 1.1); await alCapitan(); C.M.enCharla = false;
    await habla([['sputnik', 'Mau. «La salida es por el otro lado.»'], ['sonda', 'Por ahí ya sé lo que hay.', { gesto: 'no' }], 0.7, () => { TRES.forEach((hz, i) => son.campana({ hz, dura: 2.3, fuerza: 0.055, retraso: i * 0.75, en: sonda.cara })); fija = V(X0 + 2, 6, -4); }, 2.7, () => { fija = null; }, ['sonda', 'A esta hora me llaman.'], ['sputnik', 'Mrrp. «¿Quién?»'], ['sonda', 'No sé. Yo siempre les digo lo mismo.'], 0.9, ['sonda', 'Entro un momento.']]);
    C.M.enCharla = true; const e = fondo.puerta.W.elements, hacia = d => [e[12] + e[8] * d - X0, e[14] + e[10] * d]; fija = null; await va([hacia(0.5), hacia(-0.5), hacia(-1.5)], 1.1); C.M.enCharla = false; await habla([0.5, ['sonda', 'No apaguéis.', { medio: 'desde dentro' }]], Q); C.M.enCharla = true; C.musica(null); fondo.cierra(0.9); await C.espera(1.05); son.golpe({ tipo: 'madera', hz: 0.7, fuerza: 2.2, en: fondo.puerta.centro }); await C.espera(0.45); seFue(); C.M.enCharla = false; await C.espera(1.2); C.musica(MUSICA.suave); C.radio([['sputnik', 'Mau. «Sus momentos son largos. ¿Cenamos?»']]);
  }, { hecho: seFue, en: ante });

  // ——— para volver, y para quien vuelva otro día ———
  if (hecho('hueco')) { const n = E.visitas = (E.visitas || 0) + 1; C.guarda(); C.rumbo(null); nota.visible = true; C.usa({ id: 'nota-suya', en: nota, texto: 'Leer la nota', radio: 1.8, tol: 0.5, atraves: true, hacer: () => C.lee({ titulo: 'Un papel apoyado en la caja', texto: NOTAS[(n - 1) % NOTAS.length], firma: 'Linterna', boton: 'Dejarlo donde estaba' }) }); }
  else { if (enCaja()) { gato.visible = true; const g = V(X0 - 4.3, 0, -3.5); C.aparte(async () => { await C.espera(3); if (enCaja()) { await C.vivo(gato.ve([{ x: X0 - 1.4, y: 0, z: -3.9 }, g], { v: 1.6 })); gato.sienta(); } }); } C.rumbo('Vuelve a El Rodeo.'); C.pistas([[30, 'vega', 'La puerta de la izquierda. Da al principio. Aquí el camino corto es el de vuelta.']]); }
  await C.muestra(ante); await C.hasta(() => false);
}
