// 02-paciencia.js · «Piedra 1». Un cráter donde no ha dado nunca el sol, una piedra medida más de trescientas mil veces y cuatro bandejas de cocina.
import { crearSonda } from '../personajes/sondas.js';
import { ponerGato } from '../personajes/gato.js';
import { crearRecuerdo } from '../historia/recuerdos.js';

/** Una medida cada hora en punto desde el ciclo 990. La cuenta es de verdad: 324.132 el 24 de diciembre de 2026 a las 12:00 UTC. */
export const medidas = (t = Date.now()) => 324132 + Math.max(0, Math.floor((t - Date.UTC(2026, 11, 24, 12)) / 36e5));
const punto = n => String(n).replace(/\B(?=(\d{3})+$)/g, '.'), MI = 1318.5, DO = 1046.5, LA = 880;
const LINTERNA = tactil => tactil ? 'Aquí se acaba la luz. El botón de la luz enciende tu linterna.' : 'Aquí se acaba la luz. Con la F enciendes la linterna.';

export const capitulo = {
  id: 'paciencia', n: 2, titulo: 'Piedra 1', sonda: 'paciencia', recuerdo: 'paciencia',
  senal: { get texto() { return `Piedra 1, medición ${punto(medidas())}: igual.`; }, dial: 0.14 },
  mundo: { nombre: 'Ceniza', donde: 'Lirael · polo norte', aspecto: { a: '#2b2a30', b: '#75717a', c: '#b8b2ac', aire: false, relieve: 1, crateres: 14 } },
  sitio: () => import('../sitios/ceniza.js'), luz: new URL('../sitios/ceniza.luz.json', import.meta.url).href,

  // ——— a bordo ———
  async pista(C) {
    const toca = () => { C.S.sonido.tono({ hz: LA, dura: 0.4, fuerza: 0.035 }); };
    await C.charla([
      ['ada', `Paciencia. Ciclo 200. «Piedra 1, medición ${punto(medidas())}: igual.»`, { gesto: 'duda' }], toca, 0.8,
      ['ada', 'Cambia cada hora en punto. Bueno, cambia el número. La piedra, no.'],
      ['vega', 'Es Ceniza, el polo norte. Un cráter de sesenta metros. Al fondo no le ha dado nunca el sol.'],
      ['ada', 'He calculado cuántas medidas le faltan para fiarse. Una más. Siempre le falta una más.'],
      ['tuerca', 'Treinta y siete ciclos sin meterle prisa a nadie. Hmpf. Ya me cae bien.'],
      ['tuerca', 'Te dejo una mochila en la Libélula. No la abras hasta que haga falta.'],
    ]);
  },
  viaje: { charla: [
    ['vega', 'Ceniza no tiene aire. El cielo es negro a mediodía y las huellas se quedan puestas.'],
    ['ada', 'Un día de allí dura dos de sus años. Es el único sitio donde se llega siempre a la hora.'],
    ['pulcro', '¡Bip! ¡He metido la alfombra! ¡Allí el polvo cae recto y no vuelve!'],
    ['sputnik', 'Mrrau. «Viajo encima de una mochila redonda. Por dentro suena a cocina.»'],
  ] },

  // ——— lo que el capítulo pone en el sitio ———
  preparar(S, { puntos, piezas }) {
    const s = puntos.sonda, p = puntos.piedra, alto = piezas.alto, sonda = crearSonda(S, 'paciencia', { en: { x: s.x, y: s.y, z: s.z, ry: Math.atan2(s.z - p.z, p.x - s.x) } });
    const gato = ponerGato(S, { en: { x: 1.5, y: alto(1.5, 0.3), z: 0.3, ry: 2.4 } }), a = puntos.abierta, recuerdo = crearRecuerdo(S, 'paciencia', { en: { x: a.x + 0.04, y: piezas.mochila.apoyo(a.x, a.z).y + 0.004, z: a.z + 0.06, ry: 1.2 }, oculto: true, nota: 'Marca 11 grados. Aquí hay 170 bajo cero. No se lo discutas: lleva mil ciclos marcando 11.' });
    piezas.sombras.gato = gato.raiz; piezas.sombras.sonda = sonda.raiz; return { sonda, gato, recuerdo };
  },

  // ——— en Ceniza ———
  async jugar(C) {
    const { S, M, sonda, gato, puntos, piezas, estado: E } = C, { bandejas: B, mochila, tibia, alto } = piezas, tactil = M.tactil, n = punto, P1 = puntos.piedra, num = medidas(), en = (x, z, yaw, pitch = 0) => ({ x, y: alto(x, z) + 0.02, z, yaw, pitch }), piedra = (x, z) => ({ x, y: alto(x, z), z });
    const menor = { raiz: 110, compas: 14.6, brillo: 420, fuerza: 0.3, densidad: 0.45, acordes: [[-12, 0, 7, 12], [-12, 0, 7, 12], [-12, -2, 7, 12], [-12, 0, 7, 12]] }, mayor = { ...menor, brillo: 900, fuerza: 0.42, densidad: 1.1, acordes: [[-12, 0, 7, 16], [-7, 5, 9, 12], [-3, 4, 12, 16], [-5, 7, 11, 14]] };
    const cambio = C.partida.hecho('paciencia', 'distinta'); C.musica(cambio ? mayor : menor); sonda.mirar(null); gato.sigue(true);
    // de lado a la piedra, para que el termómetro le caiga encima
    const s0 = puntos.sonda, ry0 = Math.atan2(s0.z - P1.z, P1.x - s0.x), frente = { x: s0.x + Math.sin(ry0) * 3, z: s0.z + Math.cos(ry0) * 3 };
    /** Se estira, se inclina hacia la piedra, baja el termómetro, espera y vuelve. `a`: lo que sube la columna. */
    const mide = async (a = 0.45, lento = 1) => { await C.vivo(sonda.encara(frente, 0.8)); sonda.mirar(P1.x, P1.y + 0.4, P1.z); await C.anima(0.9 * lento, k => { sonda.pata = 0.3 * k; sonda.raiz.rotation.z = -0.21 * k; }); await C.anima(0.9 * lento, k => { sonda.termometro = 0.74 * k; }); S.sonido.tono({ hz: LA, dura: 0.5, fuerza: 0.06, en: sonda.cara, alcance: 30 }); const g = sonda.grados; await C.anima(1.3 * lento, k => { sonda.grados = g + (a - g) * k; }); await C.espera(0.4 * lento); await C.anima(0.8, k => { sonda.termometro = 0.74 * (1 - k); }); await C.anima(0.6, k => { sonda.pata = 0.3 * (1 - k); sonda.raiz.rotation.z = -0.21 * (1 - k); }); };
    // Pulcro oye cada palmada
    C.aparte(async () => { for (let i = E.palmadas || 0; i < 3; i++) { await C.evento('alfombra'); E.palmadas = i + 1; await C.radio([['pulcro', ['¡Más fuerte! ¡Eso son cosquillas!', '¡Bip! ¡Once gramos! ¡Otra!', '¡Impecable! ¡Y ni un grano ha vuelto! ¡Qué sitio!'][i]]]); } });

    // 1 · la mochila de Tuerca
    await C.paso('mochila', async () => {
      C.rumbo('Coge la mochila de Tuerca.'); C.pistas([[45, 'tuerca', 'Redonda, violeta y apoyada en una piedra. Lleva mi nombre, por si quedan dudas.']]);
      C.deCamino([{ tras: 1.2, di: [['vega', 'Aquí no hay aire. Solo oirás lo que pises y lo que toques.']] }, { cerca: piedra(5.85, 2.4), radio: 3.2, tras: 0.3, di: [['pulcro', '¡Bip! ¡La alfombra! ¡Con la mano abierta y sin miedo!']] }, { cerca: s0, radio: 5, alto: 3, di: [['sonda', 'Un momento. Estoy midiendo.'], ['tuerca', '¿Y la mochila? Se ha quedado arriba, contra una piedra.']] }]);
      await C.toque({ id: 'mochila', en: mochila.malla, texto: 'Coger la mochila', radio: 2.1, tol: 0.6 }); mochila.quita(); S.estado.mochila = 1; S.guardar(); S.sonido.golpe({ tipo: 'tela', fuerza: 0.7 });
      const r = await C.elige('tuerca', 'Esa es la mía. No la abras hasta que yo te diga.', ['¿Qué lleva dentro?', 'Pesa mucho.', 'Suena a cocina.'], { mira: false }); await C.charla([['tuerca', ['Peso.', 'Ya lo sé. Lo pone en la etiqueta.', 'Pues no la muevas tanto.'][r]]], { mira: false });
    }, { hecho: () => { if (mochila.dePie) mochila.quita(); S.estado.mochila = 1; } });

    // 2 · de la piedra 9 a la 1
    await C.paso('bajar', async () => {
      C.rumbo('Sigue las huellas redondas hasta la sonda.'); C.pistas([[75, 'ada', 'Las huellas redondas salen por la derecha de la Libélula y bajan al cráter.'], [170, 'vega', 'La grieta se abre al norte, junto a la piedra 5. Se baja andando.'], [260, 'tuerca', 'Piedras con número, de la 9 a la 1. Hasta yo sé contar hacia atrás.']]);
      C.deCamino([
        { cerca: piedra(6.4, -11.4), radio: 6.5, di: [['ada', 'Huellas redondas, de una en una. Es que solo tiene una pata.'], ['ada', 'Y esa piedra lleva un 9. Las numeró todas el primer día.']] },
        { cerca: piedra(9.4, -24.6), radio: 6, alto: 9, di: [['vega', 'Enfrente hay un borde al sol. Aquí abajo es de noche desde que hay cráter.']] },
        { cerca: piedra(13.2, -35.4), radio: 6, alto: 9, di: [['sputnik', 'Mrrp. «Mis huellas son más bonitas. Que alguien lo apunte.»']] },
        { cerca: piedra(12.4, -54), radio: 5.5, alto: 9, cuando: () => !M.conLinterna, di: [['vega', LINTERNA(tactil)]] },
        { cerca: piedra(1.6, -50.6), radio: 5, alto: 9, di: [['sonda', `Piedra 1, medición ${n(num - 1)}. Un momento.`, { medio: 'por la radio' }]] },
        { cerca: piedra(-1.2, -43), radio: 4, alto: 9, di: [['sonda', 'Igual.', { medio: 'por la radio' }]] },
      ]);
      await C.cerca('sonda', 4.7, 2.2);
    }, { hecho: null });

    // 3 · Paciencia
    const junto = en(-6.7, -33.8, 1.29, -0.12);   // a un lado: por el medio pasa el rayo de la última bandeja
    await C.paso('encuentro', async () => {
      C.rumbo(null); await C.charla([['sonda', 'No te muevas. Estoy midiendo.'], () => mide(0.45), 0.6, ['sonda', `Piedra 1, medición ${n(num)}: igual.`], 0.8, ['sonda', 'Otra vez, por si acaso.'], () => mide(0.45, 0.6), ['sonda', 'Igual.']], { mira: false }); await C.vivo(sonda.encara(S.capitan.pos, 1.4)); E.antes = num;
      const r = await C.elige('sonda', 'Paciencia. Es mi nombre, no un consejo. ¿Vienes a medir algo?', ['Vengo a verte.', '¿Siempre sale igual?', 'El gato quería salir.']);
      await C.charla([
        ['sonda', ['Apuntado: primera visita. Con una no se puede sacar ninguna conclusión.', `De momento. Llevo ${n(num)}. Es pronto para decirlo.`, 'Un gato. Treinta y ocho grados y medio. Eso sí que cambia.'][r], { gesto: 'saludo' }],
        ['ada', 'Soy Ada, la del archivo. ¿Nunca te has preguntado por qué sale siempre igual?'], ['sonda', 'Cada hora.'], 1,
        ['vega', 'A esa piedra no le ha dado nunca el sol. No tiene con qué cambiar.'], 1.8, ['sonda', 'Eso no lo he medido.', { gesto: 'duda' }], ['sonda', 'Habría que traerlo hasta aquí. Con cuidado y sin prisa.'], ['tuerca', 'Vale. Abre la mochila.'],
      ]);
    }, { en: junto });

    // 4 · son bandejas
    const tumba = () => { mochila.tumba(puntos.abierta.x, puntos.abierta.z, 2.0); };
    await C.paso('bandejas', async () => {
      tumba(); mochila.llena(true); S.sonido.golpe({ tipo: 'tela', en: puntos.abierta, fuerza: 0.8 }); C.rumbo('Abre la mochila de Tuerca.');
      await C.toque({ id: 'abrir', en: mochila.malla, texto: 'Abrir la mochila', radio: 2.4, tol: 0.6 }); S.sonido.golpe({ tipo: 'tela', en: puntos.abierta, fuerza: 0.6, hz: 1.4 }); await C.anima(0.9, k => mochila.abre(k)); await C.espera(0.5);
      await C.charla([
        ['tuerca', 'Son bandejas. No preguntes.'], ['sputnik', 'Mau. «En la de cobre me sirven el atún.»'], ['sonda', 'Cuatro. Bien. Una sola se puede equivocar.'],
        ['tuerca', 'Se plantan donde dé la luz y se giran. La luz va a donde tú mires. Y allí, la siguiente.'], ['ada', 'Cada metal se queda con un poco. Cuantas menos bandejas, más luz llega.'],
      ]);
      C.rumbo('Coge las bandejas.'); await C.toque({ id: 'coger', en: mochila.malla, texto: 'Coger las bandejas', radio: 2.4, tol: 0.6 }); mochila.llena(false); S.sonido.golpe({ tipo: 'metal', en: puntos.abierta, fuerza: 0.7 }); B.quedan = 4; B.activas = true;
    }, { hecho: () => { tumba(); mochila.abre(1); B.activas = true; if (S.estado.quedan === undefined) B.quedan = 4; }, en: junto });

    // 5 · llevar la luz
    const total = () => B.lista.filter(b => b.puesta).length, con = () => B.lista.filter(b => b.puesta && b.entra).length;
    await C.paso('luz', async () => {
      let antes = '', tiempo = 0; C.vigila(() => { if (C.enPaso !== 'luz') return; const q = B.quedan, t = !total() ? 'Planta una bandeja donde dé el sol.' : `Lleva el sol hasta la piedra 1. ${q > 1 ? `Quedan ${q} bandejas.` : q ? 'Queda una bandeja.' : 'No quedan bandejas.'}`; if (t !== antes) { antes = t; C.rumbo(t); } });
      if (!E.sabe) C.aparte(async () => { await C.hasta(() => B.sujeta); await C.espera(0.8); C.aviso(tactil ? 'La luz va a donde mires. Mueve el mando para soltar la bandeja.' : 'La luz va a donde mires. Echa a andar para soltar la bandeja.'); E.sabe = 1; });
      const DI = { acero: 'La de acero. Es la buena. Los domingos lleva mantel.', laton: 'Latón. La luz sale algo más amarilla. A la tarta también le pasa.', cobre: 'Ahí pone que no se saque de la cocina. Lo escribí yo. Hmpf.', violeta: 'La de las visitas. La pinté para que no se la llevara nadie. Ya ves.' }, dichas = E.dichas || (E.dichas = {});
      C.aparte(async () => { for (;;) { const d = await C.evento('bandeja'); if (C.enPaso === 'luz' && !dichas[d.id]) { dichas[d.id] = 1; C.aparte(() => C.radio([['tuerca', DI[d.id]]], { siempre: false })); } } }); C.aparte(async () => { await C.hasta(() => con() >= 2 || C.enPaso !== 'luz'); await C.espera(6); if (C.enPaso === 'luz') await C.radio([['tuerca', 'Dobla las esquinas. Así da gusto.']], { siempre: false }); });
      const ayuda = async () => { if (C.enPaso !== 'luz' || piezas.tibia.con) return; if (B.sujeta) await C.hasta(() => !B.sujeta); const k = Math.min(4, (E.ayuda || 0) + 1), r = await C.elige('tuerca', k > 1 ? '¿Muevo la siguiente?' : 'Llevan un motorcito. No preguntes. ¿Coloco yo la primera?', ['Sí, por favor.', 'Déjame probar otro rato.'], { mira: false }); if (!r) { E.ayuda = k; B.coloca(k); S.sonido.golpe({ tipo: 'metal', fuerza: 0.5 }); C.guarda(); } pistas(true); };
      const pistas = otra => C.pistas(otra ? [[75, ayuda]] : [[55, () => !con() && C.radio([['vega', 'El sol solo toca el borde. Mira al norte: hay un rellano que lo coge de lleno.']])], [130, () => con() < 2 && C.radio([['sonda', 'Desde ese rellano se ve la boca de la grieta. He subido a comprobarlo. Dos veces.']])], [215, () => C.radio([['tuerca', 'Una, en el rellano. Otra, en la boca de la grieta. Y una más en cada recodo.']])], [300, () => C.radio([['vega', 'Cada bandeja tiene que ver a la siguiente. Si dudas, ponte donde caiga la luz y mira atrás.']])], [390, ayuda]]); pistas(false);
      await C.hasta(dt => { tiempo = tibia.con ? tiempo + dt : 0; return tiempo > 1.1 || tibia.k >= 1; }); E.usadas = total();
    }, { en: junto, hecho: () => { if (!total()) B.coloca(4); } });

    // 6 · sin prisa
    await C.paso('espera', async () => {
      C.rumbo('Espera a que la piedra se entere.'); C.musica({ ...menor, brillo: 640, fuerza: 0.4 }); let fuera = 0, dicho = false; C.vigila(dt => { if (C.enPaso !== 'espera' || tibia.k >= 1) return; fuera = tibia.con ? 0 : fuera + dt; const f = fuera > 3; if (f !== dicho) { dicho = f; C.rumbo(f ? 'La luz se ha ido de la piedra. Vuelve a apuntar.' : 'Espera a que la piedra se entere.'); } });
      C.aparte(() => C.radio([1.6, ['sonda', 'Eso es nuevo.'], 1.5, ...(E.usadas && E.usadas < 4 ? [['tuerca', `Con ${['', 'una', 'dos', 'tres'][E.usadas]}. Yo había metido ${['', 'tres', 'dos', 'una'][E.usadas]} de más. Por si acaso.`], ['sonda', 'Por si acaso. Qué bien dicho.']] : []), ['sonda', 'No la mires tan fijo. Se lo está pensando.'], 2.4, ['tuerca', 'Dieciséis años haciendo que las cosas vayan más deprisa. Es la primera vez que me piden lo contrario.'], ['sonda', 'Yo lo habría pedido antes. No sabía a quién.'], 1.2, ['tuerca', 'Hmpf.'], 2, () => S.capitan.sentado && C.radio([['sonda', 'Sentarse ayuda. A la piedra le da igual. A mí me ayuda.']])], { siempre: false }));
      await C.hasta(() => tibia.k >= 1); C.rumbo(null); await C.espera(1.2);
    }, { hecho: () => { tibia.pon(1); if (!cambio) C.musica({ ...menor, brillo: 640, fuerza: 0.4 }); }, en: junto });

    // 7 · distinta
    const cima = puntos.tibia, gatoArriba = () => { gato.sigue(false); gato.en({ x: cima.x, y: cima.y, z: cima.z, ry: 1.9 }); gato.tumba(); };
    await C.paso('distinta', async () => {
      const junta = () => S.capitan.sentado ? Math.hypot(S.capitan.pos.x - P1.x, S.capitan.pos.z - P1.z) < 6 : Math.hypot(S.capitan.pos.x - P1.x, S.capitan.pos.z - P1.z) < 4.4; if (!junta()) C.rumbo('Acércate a Paciencia.'); await C.hasta(junta); C.rumbo(null); const ahora = Math.max((E.antes || num) + 1, medidas()); C.musica(null);
      await C.charla([['sonda', 'Es la hora. En punto.'], async () => { sonda.mirar(P1.x, P1.y + 0.4, P1.z); await mide(0.86, 1.9); }, 1.0, ['sonda', `Piedra 1, medición ${n(ahora)}:`], 2.6, () => { S.sonido.campana({ hz: DO, dura: 4, fuerza: 0.10 }); }, ['sonda', 'Distinta.', { gesto: 'susto' }], 3.0], { mira: false }); C.musica(mayor); await C.vivo(sonda.encara(S.capitan.pos, 1.4));
      await C.charla([['ada', 'Paciencia, la señal acaba de cambiar. ¿Va todo bien?'], ['sonda', 'Otra vez, por si acaso.'], async () => { await mide(0.86, 0.6); }, ['sonda', 'Distinta.'], async () => { await C.vivo(sonda.encara(S.capitan.pos, 0.9)); }, ['sonda', 'Ahora hay que empezar otra vez.', { gesto: 'salto' }], ['tuerca', '¿Desde el principio? Hmpf. Cuánto lo siento.'], ['sonda', '¿Por qué? Es lo mejor que me ha pasado en treinta y siete ciclos.', { gesto: 'salto' }]]); E.desde = Date.now(); C.guarda();
      const d = { x: cima.x - P1.x, z: cima.z - P1.z }, pie = piedra(P1.x + 0.86 + d.x, P1.z - 0.16 + d.z); await C.vivo(gato.ve(pie)); await gato.encara(cima, 0.3); await C.vivo(gato.salta({ x: cima.x, y: cima.y, z: cima.z }, { alto: 0.28, espera: 0.25 })); gato.tumba(); await C.espera(0.6);
      await C.charla([['sputnik', 'Prrr. «Esta, sí. Las otras ocho, para quien las quiera.»'], ['sonda', 'Medición 2: con gato. Más distinta todavía.']]);
    }, { hecho: () => { tibia.pon(1); sonda.grados = 0.86; gatoArriba(); }, en: junto });

    // 8 · lo que lleva dentro
    await C.paso('tapa', async () => {
      C.rumbo('Habla con Paciencia.'); await C.cerca(sonda, 3, 2.2); C.rumbo(null);
      await C.charla([['sonda', 'Llevo un papel en la espalda desde el ciclo 200. Lo he leído una vez. Una no es nada.'], ['sonda', '¿Lo lees tú? Así ya son dos.']]); const c = S.capitan.pos, p = sonda.raiz.position; await C.vivo(sonda.encara({ x: 2 * p.x - c.x, y: 0, z: 2 * p.z - c.z }, 1.3));
      await C.toque({ id: 'tapa', en: { x: p.x, y: p.y + 0.62, z: p.z }, texto: 'Abrir la tapa', radio: 2.4, tol: 0.7 }); S.sonido.golpe({ tipo: 'metal', en: p, fuerza: 0.3, hz: 1.6 }); await C.anima(0.8, k => { sonda.tapa = k; }); await C.espera(0.7); await C.pliegue(); await C.vivo(sonda.encara(S.capitan.pos, 1.2)); C.aparte(() => C.anima(0.6, k => { sonda.tapa = 1 - k; }));
      await C.charla([['sonda', 'Igual que la otra vez. Ya me fío un poco más.', { gesto: 'si' }], ['ada', 'No sé de qué agua habla. En Ceniza no hay.'], ['sonda', 'Será la de otro sitio. Alguien la habrá puesto a calentar.']]);
    }, { en: junto });

    // 9 · el termómetro
    await C.paso('termometro', async () => {
      await C.cerca(sonda, 3.6, 2.2); await C.charla([['sonda', 'Toma, para el camino. Marca once grados. Siempre.'], ['tuerca', 'Ahí abajo hay ciento setenta bajo cero. Está roto.'], ['sonda', 'No está roto. Está midiendo otro sitio.'], ['sonda', 'Te lo he dejado en la mochila.', { mira: puntos.abierta }]]);
      C.cosas.recuerdo.grupo.visible = true; S.sonido.campana({ hz: 2093, dura: 1, fuerza: 0.06, en: puntos.abierta }); C.rumbo('Coge el termómetro. Está en la mochila.'); C.pistas([[40, 'sputnik', 'Mrrp. «En la mochila abierta. Iría yo, pero acabo de calentar el sitio.»']]); await C.coge(C.cosas.recuerdo); C.recuerdo(); C.rumbo(null);
      for (const [i, hz] of [LA, LA, LA, DO].entries()) S.sonido.campana({ hz, dura: 3, fuerza: 0.05, retraso: i * 0.75, alcance: 900 }); await C.espera(3.2);
      await C.charla([['sonda', 'Cada hora, en punto, me llaman. Tres notas.'], ['sputnik', 'Mrrp. «¿Quién?»'], ['sonda', 'No lo sé. Yo les cuento cómo va la piedra.'], ['tuerca', 'Las bandejas se quedan ahí. Están trabajando.'], ['sonda', 'Vuelve cuando quieras. Con una sola visita no puedo sacar conclusiones.', { gesto: 'saludo' }]]);
    }, { en: junto });
    C.rumbo('Vuelve a la Libélula cuando quieras.'); if (gato.modo !== 'sigue') C.aparte(async () => { await C.lejos('sonda', 7); if (!C.cap.volviendo) gato.sigue(true); }); void MI;
    C.deCamino([{ cerca: piedra(12.2, -54.5), radio: 4.5, alto: 9, di: [['vega', 'En la carta, este cráter lleva un punto negro en medio. Voy a tener que borrarlo.']] }]);
  },
  /** Cuando se vuelve de visita: la cuenta nueva sigue corriendo. */
  visita(C) {
    const E = C.estado, v = E.visitas = (E.visitas || 1) + 1; C.guarda(); const nueva = () => punto(2 + Math.max(1, Math.floor((Date.now() - (E.desde || Date.now())) / 36e5)));
    const D = [v === 2 ? 'Segunda visita. Ya se puede trazar una línea.' : v === 3 ? 'Tercera visita. Con tres ya sale una curva.' : `Visita ${v}. Sales en el gráfico. Vas hacia arriba.`, () => `Piedra 1, medición ${nueva()}: tibia. De momento.`, 'El gato ha dejado pelo. Lo he pesado. Dos veces.', 'A en punto me llaman y contesto. Es de buena educación.', 'He pensado en medir la 2. Lo estoy pensando otra vez, por si acaso.'];
    C.usa({ id: 'paciencia', en: C.sonda, texto: 'Hablar con Paciencia', radio: 2.4, tol: 0.5, hacer: (_, n) => { const t = D[n % D.length]; return C.charla([['sonda', typeof t === 'function' ? t() : t, { gesto: n % 2 ? 'si' : 'saludo' }]]); } });
  },

  // ——— de vuelta ———
  async vuelta(C) {
    await C.charla([
      ['pulcro', '¡Bip! ¡Diecinueve gramos de Ceniza en las botas! ¡Y faltan cuatro bandejas!'],
      ['tuerca', 'Están trabajando. Hoy se cena en plato.'],
      ['ada', 'Otro papel con un trozo de línea y un consejo que nadie ha pedido. Me lo quedo.', { gesto: 'duda' }],
      ['sputnik', 'Prrr. «He dejado una piedra a medio calentar. Habrá que volver.»'],
    ]);
  },
};
