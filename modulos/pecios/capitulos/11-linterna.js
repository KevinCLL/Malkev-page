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
const ANTES = { medio: 'antes de tiempo' }, ECO = { medio: 'hace mucho, aquí' }, HONDO = { medio: 'desde muy dentro' }, Q = { mira: false };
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
      ['pulcro', '¡Bip! ¡«Un momento»! ¡Van mil ochocientos dieciocho ciclos de momento!'],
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
        const paquete = S.objeto({ id: 'paquete', partes: P.cerrado, en: { x: 1.72, y: 0.86, z: 9.75, rx: 0.5, ry: 0.7 }, zona: '', texto: 'Coger el paquete', titulo: 'El paquete de Tuerca', nota: 'Pone «3 pilas». Pesa como cuatro.', llevar: true, textoLlevar: 'Llevártelo', radio: 2.4 }); paquete.grupo.visible = false;
        return { gato, paquete, vuela };
      },
    },
    gusano: {
      nombre: '', sitio: () => import('../../pecios/gusano.js'), luz: new URL('../../pecios/gusano.luz.json', import.meta.url).href,
      preparar(S, { puntos }) {
        const p = puntos.sonda, sonda = crearSonda(S, 'linterna', { en: { x: p.x, y: 0, z: p.z, ry: PI }, zona: 'caja' }), g = puntos.gatos.rellano, gato = ponerGato(S, { en: { x: g.x, y: 0, z: g.z, ry: PI }, zona: '' }), P = hazPaquete(S), Z = { zona: 'caja' };
        const recuerdo = crearRecuerdo(S, 'linterna', { en: { x: p.x - 1.2, y: 0.161, z: p.z - 0.24, ry: 0.5 }, ...Z, texto: 'Coger la caja pequeña', textoLlevar: 'Llevártela a bordo', textoDejar: 'Dejarla ahí' });
        const cerrado = S.movil(P.cerrado, { ...Z, id: 'paquete' }), abierto = S.movil(P.abierto, { ...Z, id: 'papel' }), viejas = [0, 1, 2].map(i => S.movil(P.pila(true), { ...Z, id: 'gastada-' + i })), nuevas = [0, 1, 2, 3].map(i => S.movil(P.pila(false), { ...Z, id: 'pila-' + i })); for (const m of [cerrado, abierto, ...viejas, ...nuevas]) m.visible = false;
        const nota = S.movil([[new S.THREE.PlaneGeometry(0.15, 0.2), { tipo: 'papel', color: '#f7efdc', rugosidad: 0.95, dosCaras: true }]], { en: { x: puntos.caja.x - 0.2, y: 0.115, z: puntos.caja.z + 0.31, rx: -0.42 }, ...Z, id: 'nota-suya' }); nota.visible = false;
        // lo que lleva puesto va con ella: cada pila, a la espalda, en su sitio
        const puestas = [null, null, null], lleva = { puestas, huesos: sonda.pilas || [] }; S.cada(() => { sonda.raiz.updateWorldMatrix(true, true); for (let i = 0; i < 3; i++) { const m = puestas[i], h = lleva.huesos[i]; if (h) h.visible = false; if (m && h) { h.updateWorldMatrix(true, false); h.matrixWorld.decompose(m.position, m.quaternion, m.scale); m.visible = sonda.visible; } } });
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

/** Una pregunta y lo que se contesta a cada respuesta, dentro de la misma charla: así nadie se cuela por la radio entre medias. */
function hablador(C) { let dijo = 0; return { elige: (t, l, o, q = 'sonda') => async () => { dijo = await C.elige(q, t, l, o); }, segun: (l, o, q = 'sonda') => () => C.decir(q, l[dijo], o), habla: (l, o) => C.charla(l, o), get dijo() { return dijo; } }; }
/** El rumbo sale de cómo está el sitio, no de lo último que pasó: quien hace las cosas en otro orden sigue sabiendo qué falta. */
const guia = (C, f) => { let puesto; return C.vigila(() => { const r = f() || null; if (r !== puesto) C.rumbo(puesto = r); }); };
/** Cada vez que el sitio avise de algo. */
const cadaVez = (C, evento, f) => C.aparte(async () => { for (;;) f(await C.evento(evento)); });

// ——— El Rodeo: primero se enciende para poder entrar; al final se vuelve a dejar una pila en su hueco ———
async function fuera(C, pasa) {
  const { S, piezas, gato, cosas, THREE, estado: E } = C, { carrete, cajon, proa } = piezas, { paquete, vuela } = cosas, son = S.sonido, cap = S.capitan, hecho = id => C.partida.hecho('linterna', id), { elige, segun, habla } = hablador(C);
  const V = (x, y, z) => new THREE.Vector3(x, y, z), en = (gr, r, y) => V(...A(G(gr), r, y)), grados = p => { const g = Math.atan2(-p.x, p.z - CZ) * 180 / PI; return g < -22.5 ? g + 360 : g; }, lejos = p => Math.hypot(p.x, p.z - CZ), dentroDe = p => lejos(p) < 6.2 && lejos(p) > 2;
  /** De cara a la proa, en el camino largo, a tantos grados de la puerta. */
  const enVuelta = (gr, y, r = RM) => { const f = G(gr), [x, , z] = A(f, r, 0); return { x, y, z, yaw: Math.atan2(Math.cos(f), Math.sin(f)) }; }, SUELOS = [[252, 1.28], [186, 0.96], [122, 0.64], [40, 0.32], [-99, 0]], suelo = gr => SUELOS.find(([g]) => gr >= g)[1], TALLER = [186, 252], quinque = en(297.6, 5.86, 2.26), BOCA = { x: A(G(-44), 7.3, 0)[0], y: 1.28, z: A(G(-44), 7.3, 0)[2], yaw: G(44) };
  const cruza = () => { proa.cruza = () => { pasa('gusano'); return true; }; };

  if (!hecho('adios')) {
    // Sputnik flota dormido por delante: siempre un trozo más allá, y nunca más lejos de lo que llega la luz
    if (!piezas.encendida) { const g = { gr: 12, a: 12, v: 0, y: 0, t: 0 }, TOPE = [33, 113, 177, 243, 304]; { const k = Math.min(4, carrete.tramo); if (k) g.gr = g.a = [12, 58, 136, 200, 268][k]; g.y = suelo(g.gr); } vuela.f = dt => {
      if (piezas.encendida) { vuela.f = null; const p = gato.pos; C.vivo(gato.salta({ x: p.x, y: suelo(g.gr), z: p.z }, { alto: 0.02, espera: 0 })).then(() => gato.sigue(true)); return; }
      const c = cap.pos, k = grados(c); g.t += dt; if (dentroDe(c) && k > g.a - 15) g.a = Math.max(g.a, Math.min(TOPE[Math.min(4, carrete.tramo)], k + 17)); g.v += (lim((g.a - g.gr) * 0.9, -17, 17) - g.v) * (1 - Math.exp(-dt * 1.7)); g.gr += g.v * dt; g.y += (suelo(g.gr + 3) - g.y) * (1 - Math.exp(-dt * 2)); gato.pos.set(...A(G(g.gr), RM + 0.4 * Math.sin(g.t * 0.27), g.y + 1.2 + 0.13 * Math.sin(g.t * 0.5)));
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
      const taller = () => { const g = grados(cap.pos); return dentroDe(cap.pos) && g > TALLER[0] && g < TALLER[1]; }, fueraYa = guia(C, () => !hecho('cajon') && (piezas.encendida || (taller() && carrete.tramo >= 3)) ? (taller() ? 'Mira en el segundo cajón.' : 'Falta mirar en el segundo cajón del taller.') : piezas.encendida ? null : !carrete.lleva ? 'Coge la punta del cable.' : carrete.tramo < 4 ? 'Cuelga el cable en el siguiente arco.' : 'Enchufa el cable en la proa.');
      const POR = { 1: ['vega', 'En los mapas ha tachado siempre lo más corto. Me cae bien.'], 2: ['ada', 'Las postales no llevan sello. Las entregaba en mano, por el camino largo.'], 3: ['tuerca', 'Un taller. Segundo cajón, decía la nota.'], 4: ['vega', 'Ahí delante está la luz. Es un quinqué. Nadie de aquí lo ha encendido.'] }; cadaVez(C, 'cable', d => { if (POR[d.colgado]) C.radio([1.1, POR[d.colgado]]); });
      if (!piezas.encendida && !carrete.tramo) C.radio([0.8, ['vega', 'Sin corriente y sin peso. Y aun así, hay una luz en alguna parte.'], ['tuerca', 'Busca una punta de cable. Siempre hay una punta de cable.']]);
      C.pistas([[60, 'tuerca', 'El cable, de arco en arco. Cada arco tiene su gancho, arriba.'], [150, 'vega', 'La vuelta es siempre hacia el mismo lado. Sigue a Sputnik.']]);
      await C.todo([
        C.parte('luz', async () => { await C.hasta(() => piezas.encendida); await C.espera(2.8); C.radio([['tuerca', 'Corriente. Y peso. Las cosas vuelven a saber dónde iban.'], ['sputnik', 'Miau. «He caído de pie. Que conste.»']]); }, { hecho: () => { if (!piezas.encendida) piezas.enciende(); } }),
        C.parte('cajon', async () => { await C.hasta(() => cajon.abierto); await C.espera(1.8); C.radio([['ada', 'Una por cada vez que salió. El hueco es para la cuarta.'], ['tuerca', 'Limpias y en fila. Así se guarda lo que se ha usado bien.'], ['tuerca', 'El paquete no va ahí. El paquete es para ella.']]); }),
      ]); fueraYa(); C.rumbo(null);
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
  vuela.f = null; paquete.grupo.visible = false; cruza(); gato.visible = true; gato.sigue(true); if (!piezas.encendida) piezas.enciende();
  await C.paso('tarde', async () => {
    C.rumbo(null); await C.espera(0.8); await habla([['vega', 'Ya se te oye bien. Ahora nos toca a nosotros. Si no lo decimos, no te habrá llegado.'], ['tuerca', 'Coge el carrete de la mesa.'], ['ada', 'Cuenta las puertas, hazme el favor.'], ['tuerca', 'Buena cinta, la de ese cartón.'], ['ada', '¡Fichas! Perdona.'], ['pulcro', '¡Bip! ¡Cuidado con la aceituna! ¡Ya! ¡Ya está dicho! ¡Qué descanso!'], ['vega', 'Y dile que la luz sigue encendida.'], 0.7,
      elige('¿Se lo has dicho?', ['Se lo he dicho.', 'Se ha puesto contenta.', 'Dice que así puede ir más lejos.'], Q, 'vega'), segun(['Entonces ha llegado a tiempo.', 'Las luces hacen eso.', 'Más lejos. Para eso se deja una luz.'], {}, 'vega'), ['tuerca', 'De nada.']], Q);
  }, { en: BOCA });
  await C.paso('hueco', async () => {
    C.rumbo('Deja la pila gastada en el segundo cajón.'); C.pistas([[40, 'tuerca', 'En el taller. La sala de antes de la proa.']]); C.vigila(() => { cajon.espera = cajon.abierto && !cajon.llena; });
    await C.toque({ id: 'hueco', en: cajon.hueco, texto: 'Dejar la pila en su sitio', radio: 2.1, tol: 0.6, atraves: true, cuando: () => cajon.abierto }); cajon.pon(); C.rumbo(null); C.pistas(null); C.aviso('La cuarta. En su sitio.'); await C.espera(1.9);
    await C.radio([() => { for (const [hz, r] of [[587.3, 0], [440, 0.2], [440, 0.9], [587.3, 1.1]]) son.tono({ hz, dura: 0.28, forma: 'triangle', fuerza: 0.05, retraso: r }); }, 1.6]);
    await habla([[PINO, 'El Quinto Pino al habla. Estamos donde siempre: lejos.'], [PINO, 'Desde aquí El Rodeo es un punto. Hoy es un punto con más luz.'], elige('¿Ha vuelto la del foco?', ['Sigue dentro. Con pilas nuevas.', 'Se ha ido por el fondo.', 'Ha llenado el cuarto hueco.'], Q, PINO), segun(['Bien. Que no le falten.', 'Por el fondo. Claro. Lo del otro lado ya lo sabía.', 'La cuarta. Le guardé el sitio, por si acaso.'], {}, PINO), [PINO, 'Me pidió que no apagara. Así que me cambié de nave y dejé esta.'], ['tuerca', 'Hmpf. Una nave entera para una luz.'], [PINO, 'Las hay con menos motivo.'], 1, ['vega', 'La pongo en la carta. Las luces que no se apagan van en la carta.']], Q);
    C.rumbo('Vuelve a la Libélula. La luz se queda.');
  }, { hecho: () => { if (!cajon.llena) cajon.pon(); }, en: BOCA });
  cajon.espera = false; C.pistas(null); if (C.partida.fin('linterna')) C.deCamino([{ cerca: quinque, radio: 2.6, tras: 1.2, di: [[PINO, 'El Quinto Pino. El punto sigue encendido. Buenas noches.']] }]);
  await C.muestra(); return true;
}
