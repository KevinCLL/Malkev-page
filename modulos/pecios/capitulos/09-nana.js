// 09-nana.js · «Cada cuarenta y un segundos». Una nave dormida, un cuarteto que se quedó en solo y una canción de la que nadie sabe el final.
import { crearSonda } from '../personajes/sondas.js';
import { ponerGato } from '../personajes/gato.js';
import { crearRecuerdo } from '../historia/recuerdos.js';
import { quien as deQuien } from '../historia/voces.js';
import { FIGURAS, figura } from '../../pecios/mecedora-muebles.js';
import { mecedorita } from '../../pecios/mecedora-lejos.js';
import { crearVoz, VAIVEN, HZ } from '../../pecios/tarareo.js';
import { crearPolvoSonoro } from '../../pecios/polvo-sonoro.js';
import { crearParpados } from '../../pecios/parpados.js';

const PI = Math.PI, lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), suave = (a, b, x) => { x = lim((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mezcla = (a, b, k) => a + (b - a) * k;
/** El compás del reactor, y lo que dura la canción. */
const COMPAS = 7.3, CANCION = 41;
/** Cada nota, con su cosa y su color: la radio da el la; la nube, el do; la luna, el mi. */
const TINTE = { la: '#7fe3ff', do: '#b89cf0', mi: '#ffc27a', nana: '#ffb3c8', capitan: '#fff0d8' }, SUBE_Y_BAJA = VAIVEN.map(x => x[0]);
/** Cuándo se cierran los ojos durante la canción, y lo que cuesta abrirlos. */
const CABEZADAS = [[9.5, 0.3], [15.6, 0.42], [20.8, 0.55], [25.2, 0.7], [28.8, 0.85], [32, 0.9], [34.6, 0.95], [36.9, 0.9]];
/** Qué nota da cada figura del móvil. */
const FIGURA = { nave: 'la', nube: 'do', luna: 'mi', pez: 'mi', estrella: 'la' };
const CUADERNO = { nombre: 'El Cuaderno Azul', color: '#9db8f0', medio: 'por la radio de la balda', voz: { hz: 250, baile: 0.5, forma: 'triangle', dura: 0.07, cada: 3 }, ritmo: 44 }, PEQUE = { nombre: 'Alguien más pequeño', color: '#ffd3a0', medio: 'al fondo', voz: { hz: 560, baile: 0.9, forma: 'triangle', dura: 0.05, cada: 2 }, ritmo: 50 };
const CUNA = { medio: 'desde la cuna' };

export const capitulo = {
  id: 'nana', n: 9, titulo: 'Cada cuarenta y un segundos', sonda: 'nana', recuerdo: 'nana',
  senal: { texto: 'Mmm, mmm, mmm… (se repite)', dial: 0.35 },
  mundo: { nombre: 'La Mecedora', donde: 'Los Pliegues · hoja Flena · a la deriva', aspecto: { a: '#4a3470', b: '#8d6fc8', c: '#e3b6c8', aire: false }, modelo: mecedorita },
  sitio: () => import('../../pecios/mecedora.js'), luz: new URL('../../pecios/mecedora.luz.json', import.meta.url).href,

  // ——— a bordo ———
  async pista(C) {
    const so = C.S.sonido, canta = l => l.forEach(([q, en, dura]) => so.tono({ hz: HZ[q], dura: dura + 0.5, ataque: 0.14, fuerza: 0.09, vibra: 0.007, retraso: en }));
    await C.charla([
      ['ada', 'Nana. Ciclo 209. Es la que se cuela en el puente cada cuarenta y un segundos.'],
      ['tuerca', 'Hmpf. Esa. Meses ajustando un altavoz que no estaba roto.'],
      ['ada', 'Hoy la he escuchado entera. Espera. Ahora.', { gesto: 'duda' }], () => canta(VAIVEN.slice(0, 3)), 3.4,
      ['ada', '¿Ves? Se para. Hay otra estrofa y no llega.'],
      ['sputnik', 'Mrrau. «Yo la he oído entera mil veces.»'],
      ['ada', 'Dormido.'],
      ['vega', 'Canta desde una nave vacía. La Mecedora. Va a la deriva, y sin ninguna prisa.', { gesto: 'saludo' }],
    ]);
  },
  viaje: { charla: [
    ['vega', 'Era de una familia. Se mudaron a otra más grande y esta se quedó dormida.'],
    ['tuerca', 'Una nave no se duerme. Se para.'],
    ['vega', 'Lo pone en el parte de tráfico: «Dormida. No molestar».'],
    ['tuerca', 'Hmpf. Entonces no des portazos.'],
  ] },

  // ——— lo que el capítulo pone en el sitio ———
  preparar(S, { puntos, piezas }) {
    const p = puntos.sonda, sonda = crearSonda(S, 'nana', { en: { x: p.x, y: p.y, z: p.z, ry: -PI / 2 }, zona: 'cuna', choca: false }), cuna = puntos.cuna, gato = ponerGato(S, { en: { x: 2.5, y: 0.6, z: 12, ry: 2.8 }, zona: '' });
    const recuerdo = crearRecuerdo(S, 'nana', { en: { x: 4.86, y: 0.606, z: -4.28, ry: -1.35 }, zona: 'cuna', oculto: true, texto: 'Coger la cajita', textoLlevar: 'Llevártela a bordo', textoDejar: 'Dejarla en la cuna' }); recuerdo.usar.atraves = true; recuerdo.usar.tol = 0.5;   // los barrotes de la cuna no estorban a la mano
    // la nube del móvil, que se soltó y se fue con las estrellas del techo de la litera
    sonda.figura.sinSombra = true; sonda.cuna = cuna; { const b = sonda.raiz.getObjectByName('balancin'); if (b) b.position.y = -0.042; }   // en el aire, el pie de goma va recogido
    const f = FIGURAS[4], nube = S.objeto({ id: 'nube', partes: figura('nube', f.c, f.r, true), en: { x: -4.72, y: 1.98, z: -4.62 }, zona: 'litera', texto: 'Coger la nube', titulo: 'Una nube de tela', nota: 'Del móvil de la cuna. Aún lleva un trozo de hilo, roído por una punta.', llevar: true, textoLlevar: 'Llevártela', textoDejar: 'Dejarla flotar', radio: 1.8 });
    const polvo = crearPolvoSonoro(S, { semilla: 'mecedora', cajas: [[[-2.5, 0.15, -6.4], [2.5, 2.35, -2.5], 760], [[3, 0.15, -6], [5.6, 2.3, -3], 480], [[-5.6, 0.15, -6], [-3, 2.3, -3], 240], [[-2.4, 0.2, -10.4], [2.4, 2.3, -6.9], 560], [[-1, 0.2, -2], [1, 2.2, -0.3], 90], [[-8, -2.5, -24], [8, 6, -12], 420]] });
    const parpados = crearParpados(S), r = piezas.radio.en, l = piezas.luzNoche.objeto.position, luz = (x, y, z, color, alcance) => S.luzViva({ x, y, z, color, alcance, fuerza: 0 });
    const luces = { la: luz(r.x, r.y + 0.1, r.z - 0.25, TINTE.la, 3.4), do: luz(4.5, 1.35, -4.2, TINTE.do, 3.2), mi: luz(l.x - 0.15, l.y + 0.35, l.z + 0.2, TINTE.mi, 3.6), nana: luz(p.x - 0.55, p.y + 0.2, p.z, TINTE.nana, 3.6) };
    return { sonda, gato, recuerdo, nube, polvo, parpados, luces };
  },

  // ——— en La Mecedora ———
  async jugar(C) {
    const { S, M, sonda, gato, piezas, cosas, THREE } = C, { movil, radio, luzNoche, sillon, puerta } = piezas, { nube, polvo, parpados, luces } = cosas, cap = S.capitan, tactil = M.tactil, V = (x, y, z) => new THREE.Vector3(x, y, z), hecho = id => C.partida.hecho('nana', id);
    const NUBE = movil.figuras[4], donde = { la: radio.en, do: V(4.82, 1.24, -4.2), mi: V(luzNoche.objeto.position.x, luzNoche.objeto.position.y + 0.18, luzNoche.objeto.position.z) }, pulso = { la: 0, do: 0, mi: 0 }, guia = { q: null }, dist = p => Math.hypot(p.x - cap.pos.x, p.z - cap.pos.z);
    const voz = crearVoz(C, { en: sonda.raiz.position, quien: 'nana', alcance: 24 }), quieta = { la: 1, do: 1, mi: 1 };
    NUBE.visible = false; sillon.tope = 3; sonda.antena = 0.28; sonda.mirar(null);

    /** Una de las tres da su nota: se oye, se enciende y mueve el polvo. `f`: con cuántas ganas. `muda`: ya suena sola. */
    const suena = (q, f = 1, muda = false) => {
      const en = donde[q]; polvo.onda(en, TINTE[q], 0.75 * f); pulso[q] = Math.max(pulso[q], f); if (muda) return;
      if (q === 'la') { S.sonido.tono({ hz: HZ.la, forma: 'triangle', dura: 1.7, ataque: 0.05, fuerza: 0.075 * f, en, alcance: 15 }); S.sonido.tono({ hz: HZ.la * 2, dura: 1.1, ataque: 0.04, fuerza: 0.02 * f, en, alcance: 15 }); S.sonido.ruido({ hz: 1900, q: 1.4, dura: 0.14, fuerza: 0.02 * f, en }); }
      else if (q === 'do') movil.suena(4, f); else { S.sonido.tono({ hz: HZ.mi, dura: 2.2, ataque: 0.09, fuerza: 0.07 * f, en, vibra: 0.003, alcance: 15 }); S.sonido.tono({ hz: HZ.mi * 2, dura: 1.6, ataque: 0.07, fuerza: 0.035 * f, en, alcance: 15 }); }
    };
    // la vida de fondo: cuando nadie le habla, Nana da cuatro vueltas a la canción y descansa hasta que se cumplen los cuarenta y un segundos
    let libre = true, vuelta = 0, turno = 1.4, fuera = null, noche = null; const MEDIA = 0.3;
    // con la nave dormida se anda a media luz: así cada nota ilumina de verdad
    const penumbra = (si, seg = 1.8) => { noche = si; S.exposicion(si ? 0.5 : 0.62, si ? 1 : 2.1); S.luces.poner('base', si ? 0.34 : 1, seg); if (sillon.carga >= 3) S.luces.poner('noche', piezas.encendida ? 1 : MEDIA, seg); }; const frase = (o = {}) => voz.frase(VAIVEN, { ...o, al(i, q) { polvo.onda({ x: donde.nana.x, y: donde.nana.y, z: donde.nana.z }, TINTE.nana, 0.6); o.al?.(i, q); } }); donde.nana = V();
    // dormida la nave, Nana flota sobre la cuna; despierta, y con peso, se queda dentro, en la almohada
    const nanaEn = p => { sonda.en({ x: p.x, y: p.y, z: p.z, ry: -PI / 2 }); donde.nana.set(p.x - 0.25, p.y + 0.27, p.z); luces.nana.x = p.x - 0.5; luces.nana.y = p.y + 0.35; luces.nana.z = p.z; }; nanaEn(sonda.raiz.position); const aLaCuna = () => { nanaEn(sonda.cuna); sonda.antena = 1; };
    const callate = (seg = 2.4) => { voz.calla(0.2); turno = Math.max(turno, seg); }, habla = async (l, o) => { libre = false; callate(); try { await C.charla(l, o); } finally { libre = true; } };
    // una pregunta y lo que se contesta a cada respuesta, dentro de la misma charla: así nadie se cuela por la radio entre medias
    let dijo = 0; const elige = (t, l, o, q = 'sonda') => async () => { dijo = await C.elige(q, t, l, o); }, segun = (l, o, q = 'sonda') => () => C.decir(q, l[dijo], o);
    C.vigila((dt, t) => {
      const f = cap.pos.z > 0.1, n = !f && !piezas.encendida; if (f !== fuera) S.vacio(fuera = f); if (n !== noche) penumbra(n, noche === null ? 0 : 1.8); if (libre) { if (M.enCharla || S.quienHabla()?.nombre === 'Nana') { if (voz.canta) voz.calla(0.2); turno = Math.max(turno, 1.6); } else if ((turno -= dt) <= 0) { frase({ fuerza: 0.9 }); turno = ++vuelta % 4 ? COMPAS : CANCION - 3 * COMPAS; } }
      sonda.membrana = Math.max(0, voz.k); luces.nana.fuerza += (voz.k * 0.42 - luces.nana.fuerza) * (1 - Math.exp(-dt * 9)); for (const q of ['la', 'do', 'mi']) { pulso[q] *= Math.exp(-dt * 1.5); const g = guia.q === q ? 0.42 + 0.3 * Math.sin(t * 4) : 0; luces[q].fuerza += (Math.max(pulso[q], g) * (q === 'mi' ? 0.9 : 1.15) * quieta[q] - luces[q].fuerza) * (1 - Math.exp(-dt * 16)); }
      if (guia.q === 'do') NUBE.brillo = Math.max(NUBE.brillo || 0, 0.5 + 0.4 * Math.sin(t * 4)); if (nube.grupo.visible && !nube.enMano && !nube.llevado) { nube.grupo.position.set(-4.72 + 0.1 * Math.sin(t * 0.21), 1.98 + 0.045 * Math.sin(t * 0.47), -4.62 + 0.13 * Math.sin(t * 0.17)); nube.grupo.rotation.set(0.12 * Math.sin(t * 0.3), PI / 2 + 0.5 * Math.sin(t * 0.13), 0.16 * Math.sin(t * 0.23)); }
    });
    const dormida = { raiz: 110, compas: 2 * COMPAS, brillo: 420, fuerza: 0.2, densidad: 0.3, acordes: [[-12, 0, 7, 15], [-16, -4, 3, 12], [-9, 3, 7, 15], [-7, 5, 8, 12]] }, despierta = { raiz: 110, compas: COMPAS, brillo: 820, fuerza: 0.36, densidad: 0.8, acordes: [[-9, 3, 7, 10], [-16, -4, 3, 12], [-7, 5, 8, 12], [-9, 3, 7, 15]] };
    C.musica(hecho('cancion') ? despierta : dormida); gato.sigue(true);

    // Sputnik se duerme en el aire: da vueltas muy despacio y, si se le toca, se va flotando
    const siesta = { va: false, regazo: false, p: V(), v: V(), giro: 0.1, y: 0, f: 0 }, tmp = V();
    const seDuerme = () => { siesta.p.copy(gato.pos); siesta.y = gato.raiz.rotation.y; siesta.v.set(0, 0, 0); gato.quieto(); gato.tumba(); siesta.va = true; }; gato.alAcariciar = () => { if (siesta.va && !siesta.regazo) { siesta.v.addScaledVector(cap.mira, 0.35); siesta.giro = 0.6; } };
    C.vigila(dt => {
      if (!siesta.va) return; siesta.f += dt; const f = siesta.f, g = gato.raiz;
      if (siesta.regazo) { sillon.objeto.localToWorld(tmp.set(0.02, 0.5, -0.12)); gato.en({ x: tmp.x, y: tmp.y, z: tmp.z, ry: 0.9 }); g.rotation.x = g.rotation.z = 0; return; }
      const { p, v } = siesta; tmp.set(-0.95 + 0.35 * Math.sin(f * 0.13), 1.28 + 0.14 * Math.sin(f * 0.21), -4.35 + 0.4 * Math.cos(f * 0.11)).sub(p); v.addScaledVector(tmp, dt * 0.22); const c = cap.cabeza || cap.pos, d = tmp.copy(p).sub(c).length(); if (d < 0.75 && d > 0.01) { v.addScaledVector(tmp.divideScalar(d), (0.75 - d) * dt * 5); siesta.giro = Math.min(0.8, siesta.giro + dt); }
      v.multiplyScalar(Math.exp(-dt * 0.55)); if (v.length() > 0.8) v.setLength(0.8); p.addScaledVector(v, dt); siesta.giro += (0.1 - siesta.giro) * (1 - Math.exp(-dt * 0.3)); siesta.y += siesta.giro * dt; gato.en({ x: p.x, y: p.y, z: p.z, ry: siesta.y }); g.rotation.x = 0.45 * Math.sin(f * 0.23); g.rotation.z = 0.6 * Math.sin(f * 0.19 + 1); gato.esquiva?.(dt);
    });
    /** Una frase que siempre va al día: si llegan tres seguidas, solo se dice la última. */
    const alDia = () => { let prox = null, va = false; return l => { prox = l; if (va || !l) return; va = true; C.radio([() => { const q = prox; prox = null; va = false; return q && di(...q); }]); }; }, di = (q, t, o) => C.decir(q, t, { espera: false, ...o }), si = (f, ...l) => () => f() && di(...l);

    // 1 · la puerta va a manivela
    await C.paso('puerta', async () => {
      C.rumbo('Entra en La Mecedora.'); C.pistas([[55, 'tuerca', 'La puerta va a manivela. Tres vueltas. Como tiene que ser.'], [110, 'vega', 'La manivela está a la derecha de la puerta, a la altura de tu mano.']]);
      C.deCamino([
        { tras: 1.8, di: [['vega', tactil ? 'Aquí no hay gravedad. Empuja, y vas hacia donde mires.' : 'Aquí no hay gravedad. Con la W vas hacia donde mires.']] },
        { tras: 10, di: [['tuerca', 'Una butaca, una bañera y un caballito. Eso no es un naufragio. Es una mudanza.']] },
        { cerca: { x: 0, y: 1, z: 1.4 }, radio: 2.6, tras: 0.5, di: [['sputnik', 'Mrrp. «Ahí dentro ronronea alguien. Y yo estoy aquí fuera.»']] },
      ]);
      await C.hasta(() => cap.pos.z < -0.4 && puerta.k > 0.9);
    }, { hecho: () => puerta.abre(true) });

    // 2 · quién canta
    await C.paso('voz', async () => {
      C.rumbo('Busca quién canta.'); C.pistas([[30, 'ada', 'Suena por la derecha, detrás de la cocina.'], [70, 'vega', 'Cruza la cocina y gira a estribor. Hay un cuarto pequeño, con una cuna.']]);
      C.deCamino([{ cerca: { x: 0, y: 0.8, z: -3.8 }, radio: 1.6, tras: 0.4, di: [['ada', 'Tres tazas se fueron y una se quedó flotando. Será para las visitas.']] }]);
      await C.cerca('sonda', 2.2, 3.4); C.rumbo(null); C.pistas(null);
      await habla([() => { voz.nota('do', { dura: 0.8 }).nota('la', { en: 0.85, dura: 1.5 }); }, 2.5]);
      await habla([elige('Chis. Está dormida.', ['¿Quién?', '¿Hablo más bajito?', '¿La has dormido tú?'], { gesto: 'no' }), segun(['La nave. Se mudaron y se quedó. Le canto para que no extrañe.', 'Así está bien. Es la nave. Se mudaron y se quedó. Le canto para que no extrañe.', 'Yo, no. Se durmió sola, cuando se mudaron. Yo le canto para que no extrañe.']), ['sonda', 'Soy Nana. Mmm. Hablo entre canción y canción.', { gesto: 'saludo' }], 1.5]);
      // si se calla, las demás se quedan sin nota: la radio se tuerce, y Vega con ella
      const V0 = deQuien('vega', 'por la radio'), torcida = { ...V0, voz: { ...V0.voz, hz: V0.voz.hz * 0.8, baile: 1.6 } }, cruje = S.sonido.fondo({ tipo: 'radio', fuerza: 0.55 });
      await habla([() => { for (const [hz, a, t] of [[880, 806, 0], [1046.5, 1120, 0.35], [1318.5, 1190, 0.7]]) S.sonido.tono({ hz, a, dura: 1.6, fuerza: 0.035, ataque: 0.1, retraso: t, vibra: 0.02 }); }, 1.1, [torcida, '¿Quién ha parado la música? Se nos va la radio medio tono.']]);
      libre = false; voz.sigue('la', 0.9); cruje.fuerza(0, 0.8); polvo.onda(donde.nana, TINTE.nana, 0.8); await C.espera(1.8); cruje.para(); voz.calla(0.3);
      await habla([['sonda', 'Mmm. Ya. Las otras doce se afinan conmigo. Si me callo mucho, se van.'], ['ada', 'La lanzaron para eso. A la canción le cogió el gusto después.'], ['sonda', 'Antes éramos cuatro: la radio, el móvil, la luna y yo.'], ['sonda', '¿Me los enciendes? Solo a ellos, a media luz. Que no se despierte.', { gesto: 'si' }]]);
    }, { en: { x: 0.1, y: 0.1, z: -1.3, yaw: 0 } });

    // 3 · tres vaivenes: media noche de luz
    await C.paso('corriente', async () => {
      C.rumbo('Mece el sillón de la cabina. Solo tres veces.'); C.aparte(() => C.radio([0.8, ['tuerca', 'Sin corriente no hay nada que encender. En la cabina hay una dinamo. La mueve un sillón.'], ['tuerca', 'Hmpf. Con seis vaivenes se enciende entera. Dale tres.']]));
      C.pistas([[50, 'sonda', 'Por el caminito de estrellas. Mmm. Al fondo.', CUNA], [95, 'tuerca', 'Delante de los mandos. Le das un empujón y se mece él.']]);
      const cuenta = alDia(); let n = sillon.carga; const quita = C.vigila(() => { if (sillon.carga > n) { n = sillon.carga; cuenta(['sonda', ['Una.', 'Una. Mmm.', 'Dos.', 'Y tres. Así. A media luz.'][n] || 'Mmm.', CUNA]); } });
      await C.hasta(() => sillon.carga >= 3); S.luces.poner('noche', MEDIA, 0.8); C.rumbo(null); C.pistas(null); await C.espera(0.5); quita(); suena('mi'); C.aparte(() => C.radio([1.2, ['sonda', 'Mmm. Ha dicho mi. Esa es la luna.', CUNA]])); await C.espera(1.4);
    }, { hecho: () => sillon.pon(3), en: { x: 3.55, y: 0.1, z: -4.5, yaw: PI / 2 } });

    // 4 · la radio, de oído; y la nube, que se había soltado
    await C.paso('cuarteto', async () => {
      const di = () => { const r = hecho('radio'), n = hecho('nube'); C.rumbo(r && n ? null : r ? 'Cuelga la nube en el móvil de la cuna.' : n ? 'Afina la radio con Nana.' : 'Afina la radio y busca la nube del móvil.'); }; di(); sillon.tope = 3; if (gato.modo === 'sigue') seDuerme();
      C.aparte(() => C.radio([0.6, () => di('sonda', hecho('radio') ? 'Al móvil se le soltó la nube.' : hecho('nube') ? 'La radio se ha ido de tono.' : 'La radio se ha ido de tono. Y al móvil se le soltó la nube.', CUNA), si(() => !nube.llevado, 'sonda', 'Le gustaba el techo de la litera. Tiene estrellas.', CUNA), 1, ['vega', 'Sputnik se ha dormido en el aire. Es la cuarta siesta de hoy.']]));
      const cabezada = () => C.aparte(() => C.radio([1.2, S.estado.tuerca ? ['ada', 'Qué bien se lee con esto de fondo. Voy a cerrar los ojos un párrafo.'] : ['tuerca', 'No me duermo. Hmpf. Estoy mirando los párpados por dentro.'], () => { S.estado.tuerca = true; }]));
      C.pistas([[60, () => C.radio([hecho('radio') ? ['sonda', 'La litera está enfrente. Mira hacia arriba.', CUNA] : ['ada', 'La radio está en la balda, junto a la puerta del cuarto. Tiene dos diales.']])], [120, () => C.radio([hecho('radio') ? ['vega', 'La nube flota pegada al techo de la litera. Sube y cógela.'] : ['ada', 'Primero el dial grande, hasta oírla. Después, el pequeño, hasta que deje de temblar.']])], [200, () => C.radio([hecho('radio') ? ['sonda', 'En la litera, arriba. Y luego, al móvil. Mmm.', CUNA] : ['ada', 'La cuarta banda del grande. El tercer paso del pequeño.']])]]);
      await C.todo([
        C.parte('radio', async () => {
          const suya = crearVoz(C, { en: radio.en, quien: 'radio', alcance: 6 }), dice = alDia(); let fase = 0, frio = 0, lista = false; const falta = () => { const [b, a] = radio.punto.split('.').map(Number); return b === 3 ? (3 - a + 8) % 8 : -1; }; if (!falta() && !S.estado.oida) radio.pon(1, 6);
          // cerca de la radio Nana sostiene su la: dos notas casi iguales tiemblan juntas, y el temblor se va cuando de verdad son la misma
          const quita = C.vigila(dt => {
            const n = falta(), oye = dist(radio.en) < 1.9 && !M.enCharla && S.quienHabla()?.nombre !== 'Nana'; if (!oye || n < 0) { if (suya.k > 0.02 || suya.canta) suya.calla(); if (!libre && oye !== true) { libre = true; voz.calla(0.3); } quieta.la = 1; return; }
            const df = n ? 0.5 + n * 0.62 : 0; if (libre || !voz.canta) { libre = false; voz.sigue('la', 0.75); } if (!suya.canta) suya.sigue('la', 0.9); suya.afina(HZ.la + df); fase += dt * df; const e = n ? Math.abs(Math.cos(PI * fase)) : 1; pulso.la = Math.max(pulso.la, 0.2 + 0.55 * e); radio.aguja.position.x += Math.sin(fase * 40) * 0.0005 * n; if (!n) lista = true;
          });
          C.aparte(async () => { for (;;) { const e = await C.evento('radio'), n = falta(); if (lista) return; if (n > 0) dice(['sonda', n > 5 ? 'Tibio. Mmm. Esa ya soy yo, pero de lejos.' : n > 3 ? 'Templado.' : n > 1 ? 'Caliente. Tiembla menos.' : 'Te quemas.']); else if (n < 0 && !radio.emisoras[e.punto]) dice(['sonda', frio++ ? 'Frío.' : 'Frío. Ahí no llego. Prueba con el dial grande.']); } });
          await C.hasta(() => lista); radio.fija = true; S.estado.oida = true; await C.espera(1.5); quita(); suya.calla(0.6); voz.calla(0.5); libre = true; suena('la'); dice(null); await C.radio([0.8, ['sonda', 'Ahí. Ya no tiembla. Esa es la.']]); cabezada();
        }, { hecho: () => { radio.pon(3, 3); radio.fija = true; } }).then(di),
        C.parte('nube', async () => {
          await C.hasta(() => nube.llevado); C.rumbo(hecho('radio') ? 'Cuelga la nube en el móvil de la cuna.' : 'Cuelga la nube en el móvil y afina la radio.'); C.aparte(() => C.radio([0.5, ['sonda', 'Mmm. ¿La traes? Va con las otras cuatro.', CUNA]]));
          await C.toque({ id: 'colgar', en: movil.aro, texto: 'Colgar la nube', radio: 1.9, tol: 0.5, atraves: true, cuando: () => dist(movil.aro.position) < 2 }); NUBE.visible = true; S.sonido.golpe({ tipo: 'tela', en: donde.do, fuerza: 0.5 }); await C.espera(0.35); suena('do'); await C.radio([1.1, ['sonda', 'Do. Hola, nube. ¿Qué tal las estrellas?']]); cabezada();
        }, { hecho: () => { NUBE.visible = true; nube.llevado = true; nube.grupo.visible = false; } }).then(di),
      ]);
      await C.espera(1);
    }, { hecho: () => { NUBE.visible = true; nube.llevado = true; nube.grupo.visible = false; radio.pon(3, 3); radio.fija = true; if (!hecho('cancion')) seDuerme(); }, en: { x: 3.5, y: 0.1, z: -4.45, yaw: -PI / 2 } });

    // 5 · sube tres peldaños y baja por donde ha subido, como un sillón
    await C.paso('orden', async () => {
      radio.fija = luzNoche.fija = true; C.rumbo('Escucha a Nana y repite la canción.'); let n = 0, fallos = 0, calma = 0, fin = false, ensena = 0; const dice = alDia();
      const canta = () => { libre = false; ensena = 5.6; frase({ fuerza: 1, al: (i, q) => suena(q, 0.5) }); }, toca = q => {
        calma = 0; if (fin) return; if (ensena > 0.4) { voz.calla(0.15); ensena = 0; } if (q === SUBE_Y_BAJA[n]) { voz.nota(q, { en: 0.1, dura: 0.75, fuerza: 0.7 }); if (++n === 5) fin = true; else guia.q = fallos > 1 ? SUBE_Y_BAJA[n] : null; return; }
        const iba = n; n = q === 'la' ? 1 : 0; if (iba > 0) { fallos++; dice(['sonda', fallos === 1 ? 'Esa es de otra canción. También es bonita.' : fallos === 2 ? 'Casi. Mmm. Mira dónde se enciende.' : 'Casi.']); } guia.q = fallos > 1 ? SUBE_Y_BAJA[n] : null;
      };
      const quita = C.vigila(dt => { calma += dt; ensena -= dt; if (!fin && !M.enCharla && ensena <= 0 && S.quienHabla()?.nombre !== 'Nana' && calma > (n ? 7 : 4.5)) { calma = 0; n = 0; guia.q = fallos > 1 ? 'la' : null; canta(); } });
      const usos = [C.usa({ id: 'voz-radio', en: radio.en, texto: 'Tocar la radio', radio: 2.1, tol: 0.36, atraves: true, hacer() { suena('la'); toca('la'); } }), C.usa({ id: 'voz-luna', en: donde.mi, texto: 'Tocar la luna', radio: 2.1, tol: 0.36, atraves: true, hacer() { suena('mi'); toca('mi'); } })]; C.aparte(async () => { while (!fin) { const d = await C.evento('figura'), q = FIGURA[d.id]; if (q === 'do') suena('do', 1, true); else polvo.onda(donde.do, TINTE[q], 0.7); toca(q); } });
      await C.radio([['sonda', 'Ya estamos los cuatro. Primero escucha. Luego, tú.']]); calma = 9;
      C.pistas([[45, 'vega', 'Sube y baja, como un sillón. Acaba donde empieza.'], [95, 'vega', 'La radio, la nube, la luna. Y de vuelta por el mismo camino.']]);
      await C.hasta(() => fin); quita(); usos.forEach(u => { u.activo = false; }); guia.q = null; C.rumbo(null); C.pistas(null); libre = false; await C.espera(1.3); canta(); await C.espera(5.6); libre = true;
      await C.radio([['sonda', 'Esa. Esa es.', { gesto: 'salto' }], 0.7, ['vega', 'Cuarenta y una estrellas. Cuarenta y dos. Cuarenta y…', { gesto: 'si' }], 1.8]); await C.cerca('sonda', 2.8, 3.4);
      await habla([['sonda', '¿Vega? ¿Ada? Ya está. Se han dormido todos.'], 0.8, ['sonda', 'Siempre pasa. Hay otra estrofa, al final. No la ha oído nadie.'], elige('Se duermen antes. Es una canción muy bien hecha.', ['Yo me quedo hasta el final.', 'No tengo nada de sueño.', 'A ver quién puede más.']), segun(['Eso dicen todos. De pie no vale. Siéntate en el sillón.', 'Ya. De pie no vale. Siéntate en el sillón.', 'Yo. Pero siéntate en el sillón, que de pie no vale.'], { gesto: 'si' })]);
    }, { hecho: () => { luzNoche.fija = true; }, en: { x: 3.5, y: 0.1, z: -4.45, yaw: -PI / 2 } });

    // 6 · la canción entera, sentado. Ella canta, tú la acompañas, y a ver quién llega
    await C.paso('cancion', async () => {
      sillon.libre = false; sillon.tope = 3; sillon.compas = COMPAS / 2; C.rumbo('Siéntate en el sillón.'); C.pistas([[45, 'sonda', 'El sillón. En la cabina. Mmm. Es el que se mueve solo.', CUNA]]); await C.hasta(() => sillon.ocupado); C.rumbo(null); C.pistas(null); libre = false; voz.calla(0.4); await C.radio([0.5, ['sonda', 'Si te pesan los ojos, tararea conmigo.', CUNA]]);
      const tuya = crearVoz(C, { quien: 'capitan' }), delante = V(), tarareo = { k: 0, aire: 0 }, u = S.usar({ id: 'tararear', en: delante, radio: 1, texto: 'Tararear', mantener: 1, anillo: () => tarareo.k, cuando: () => sillon.ocupado }), calma = M.capitan.calma ? 0.35 : 1; let t = -1.2, i = 0, nota = 'la', dicho = false, ladeo = 0, ronca = 0;
      // la partitura: ella, y en la otra mitad del compás contesta la casa. En la última sube, y ahí se queda
      const P = []; for (let c = 0; c < 5; c++) { const a = c * COMPAS; for (const [q, s] of VAIVEN) P.push([a + s, q, 'ella', c], [a + COMPAS / 2 + s, q, 'casa', c]); } for (const [q, s] of VAIVEN.slice(0, 3)) P.push([5 * COMPAS + s * 1.25, q, 'ella', 5]); P.sort((a, b) => a[0] - b[0]);
      sillon.guia = () => { const a = suave(-1.2, 4, t) * 0.36 * calma * (1 - 0.4 * suave(30, 41, t)); return a * Math.sin(Math.max(0, t + 0.9) * 4 * PI / COMPAS); };
      await C.hasta(dt => {
        delante.copy(M.camara.position).addScaledVector(cap.mira, 0.25); const pulsa = M._bajado && M.mirando?.id === 'tararear'; tarareo.aire = pulsa ? 1.6 : tarareo.aire - dt; const si = tarareo.aire > 0 && sillon.ocupado; tarareo.k += ((si ? 1 : 0) - tarareo.k) * (1 - Math.exp(-dt * (si ? 5 : 2.2)));
        if (si) { if (!tuya.canta) tuya.sigue(nota, 0.9); tuya.afina(HZ[nota], 0.06); } else if (tuya.canta) tuya.calla(0.3);
        // quien se levanta no pierde nada: la canción espera donde estaba
        if (!sillon.ocupado) { parpados.k = Math.max(0, parpados.k - dt * 1.6); if (!dicho) { dicho = true; voz.sigue('la', 0.4); C.rumbo('Siéntate en el sillón. Nana te espera.'); } return false; } if (dicho) { dicho = false; voz.calla(0.3); C.rumbo(null); }
        t += dt; while (i < P.length && P[i][0] <= t) { const [, q, de, c] = P[i++]; nota = q; if (de === 'casa') suena(q, 0.75 - 0.08 * c); else { voz.nota(q, { dura: c === 5 && q === 'mi' ? 2.6 : VAIVEN[2][2], fuerza: 0.95 }); polvo.onda({ x: 1.4, y: 1.3, z: -6.4 }, TINTE.nana, 0.55); } if (tarareo.k > 0.5) polvo.onda({ x: delante.x, y: delante.y - 0.3, z: delante.z - 0.4 }, TINTE.capitan, 0.3); }
        // los párpados pesan cada vez más; tararear los levanta, y cada vez menos
        const peso = suave(6, 37, t), tu = tarareo.k; let cae = 0; for (const [a, b] of CABEZADAS) cae = Math.max(cae, Math.exp(-(((t - a) / b) ** 4))); cae *= 1 - 0.9 * tu * (1 - suave(24, 37, t)); parpados.k = mezcla(mezcla(0.42 + 0.38 * peso - tu * (0.24 * (1 - suave(26, 38, t)) + 0.03), 0.98, cae), 1, suave(38.4, 40.6, t));
        ladeo = -0.05 - 0.26 * peso * (1 - 0.8 * tarareo.k); M.capitan.pitch += (ladeo - M.capitan.pitch) * dt * 0.35 * peso; quieta.mi = 1 - 0.5 * peso; S.luces.poner('noche', MEDIA * (1 - 0.6 * suave(12, 40, t)), 0); if (t > 18 && (ronca -= dt) < 0) { ronca = 7.3; S.sonido.ronroneo({ dura: 2.4, fuerza: 0.1, en: gato.pos }); }
        if (t > 38.2 && i < 99) { i = 99; C.aparte(() => C.radio([['sonda', 'Y la última dice…', CUNA]])); } return t >= CANCION;
      });
      // ——— y ya no se oye nada ———
      S.quitar(u); tuya.calla(0.5); voz.calla(0.8); siesta.regazo = true; M.capitan.vuelta?.set(-0.95, 0, -7.65);
      await C.charla([async () => {
        await C.anima(0.7, k => { parpados.k = mezcla(parpados.k, 1, k); }); parpados.k = 1; C.musica(null); await C.espera(1.7); quieta.mi = 1;
        // dormido, sigues meciéndote: tres vaivenes más, y con seis la nave se despierta
        sillon.guia = null; sillon.tope = 6; sillon.avisa = false; for (let j = 0; j < 3; j++) { sillon.empuja(0.7); if (j < 2) await C.espera(1.35); } aLaCuna(); C.aparte(() => C.anima(4.5, k => { parpados.luz = k; })); await C.espera(5.4); gato.maulla('queja'); await C.espera(0.8); C.musica(despierta); M.capitan.pitch = -0.12;
        const abre = async (a, seg) => { const b = parpados.k; await C.anima(seg, k => { parpados.k = mezcla(b, a, k * k * (3 - 2 * k)); }); }; await abre(0.8, 0.8); await abre(1, 0.35); await C.espera(0.6); await abre(0.66, 0.7); await abre(0.98, 0.3); await abre(0, 1.5); parpados.luz = 0;
      }], { mira: false }); sillon.compas = 0; sillon.libre = true; luzNoche.fija = false; libre = true; turno = 9;
    }, { hecho: () => { sillon.enciende(true); aLaCuna(); sillon.tope = 6; luzNoche.fija = false; siesta.va = siesta.regazo = false; }, en: { x: 3.5, y: 0.1, z: -4.45, yaw: PI / 2 } });
    const baja = async () => { if (!siesta.va) return; await C.hasta(() => !cap.sentado); siesta.va = siesta.regazo = false; gato.raiz.rotation.x = gato.raiz.rotation.z = 0; await C.vivo(gato.salta({ x: -0.7, y: 0, z: -7.5 }, { alto: 0.15, espera: 0.25 })); gato.sigue(true); }; C.aparte(baja); polvo.reposo = 0.02; if (!siesta.va) gato.sigue(true); sillon.tope = 6;

    // 7 · nadie se ha dormido
    await C.paso('manana', async () => {
      C.rumbo('Vuelve con Nana.'); C.aparte(() => C.radio([0.6, ['vega', '…y tres. No me he dormido. Miraba el mapa muy de cerca.'], ['tuerca', 'Hmpf. ¿Quién ha dado la luz?'], ['ada', 'Perdona. Estaba en 2013. ¿Y quién ha recogido?']]));
      await C.hasta(() => !cap.sentado); await C.cerca('sonda', 2.2, 3.4); C.rumbo(null);
      await habla([elige('Mmm. Buenos días. Has llegado a la sexta vuelta. Nadie había pasado de la cuarta.', ['¿Y la última estrofa?', '¿He roncado?', '¿Cuánto he dormido?'], { gesto: 'saludo' }), segun(['No la he cantado. No quedaba nadie. Me la guardo.', 'En la. Muy afinado. Lo han aprovechado todas.', 'Una canción. Ni un segundo más.']), () => C.decir('sonda', dijo ? 'La última estrofa, otro día. Es para cuando no se duerma nadie.' : 'Es para cuando no se duerma nadie. Alguna vez tocará.'), ['sputnik', 'Mrrau. «Yo no dormía. Te hacía de manta.»'], ['sonda', 'Llevo un papel detrás del altavoz. Por eso vibro un poco. ¿Me lo miras?']]);
      C.rumbo('Mira detrás del altavoz de Nana.'); await C.toque({ id: 'papel', en: donde.nana, texto: 'Mirar detrás del altavoz', radio: 2.3, tol: 0.6, atraves: true }); C.rumbo(null); libre = false; callate(3); S.sonido.golpe({ tipo: 'tela', en: donde.nana, fuerza: 0.6 }); await C.espera(0.6); await C.pliegue();
      await habla([['sonda', '¿Qué bizcocho?'], 1.1, ['ada', 'En el archivo no consta ningún bizcocho.'], ['tuerca', 'Hmpf. Dieciséis años a bordo y me entero hoy de que había bizcocho.']]);
    }, { en: { x: -0.9, y: 0, z: -7.3, yaw: PI } });

    // 8 · una cajita, y una llamada
    await C.paso('cajita', async () => {
      C.cosas.recuerdo.grupo.visible = true; await C.cerca('sonda', 2.6, 3.4); await habla([['sonda', 'A mi lado hay una cosa para ti. Soy yo, pero en pequeño.', { gesto: 'si' }]]); C.rumbo('Coge la cajita de la cuna.'); C.pistas([[40, 'sonda', 'En la cuna. Encima de la manta. Mmm.']]); libre = false; voz.calla(0.3); await C.coge(C.cosas.recuerdo); C.recuerdo(); C.rumbo(null); C.pistas(null);
      VAIVEN.slice(0, 4).forEach(([q, s], j) => S.sonido.campana({ hz: HZ[q] * 4, dura: 1.3, fuerza: 0.045, retraso: 0.5 + s * 1.05 + (j === 3 ? 0.18 : 0) })); await C.espera(5.2);
      await habla([['sputnik', 'Mrrp. «Le falta un trozo.»'], ['sonda', 'Mmm. A mí también.'], 0.6, ['sonda', 'A esta hora me llaman.']]); const tono = () => { for (const a of [0, 0.22, 1.1, 1.32]) S.sonido.tono({ hz: a % 1 > 0.2 ? 659 : 880, dura: 0.2, fuerza: 0.07, forma: 'triangle', retraso: a, en: radio.en, alcance: 24 }); pulso.la = 1; }; tono(); await C.espera(2);
      await habla([elige('Aquí El Cuaderno Azul. ¿Ese sillón que suena es el nuestro?', ['El mismo.', 'Nana os manda recuerdos.', 'Me he dormido en él.'], { mira: false }, CUADERNO), segun(['No pasaba por la puerta. Lo intentamos de lado.', 'Dadle las buenas noches. A la hora que sea.', 'Todo el mundo. A mí me pilló con un libro en la cara.'], {}, CUADERNO), [CUADERNO, 'Ahí aprendí a contar cuentos. Nadie me llegaba despierto al final. Por eso ahora los leo cortitos.'], [PEQUE, '¿Es Nana? ¡Hoy me quedo hasta el final!']], { mira: false });
      libre = false; frase({ fuerza: 1, al: (i, q) => suena(q, 0.5) }); await C.espera(6.4); await habla([[CUADERNO, 'Ya se ha dormido.', { pausa: 0.2 }], 0.9, ['sonda', 'Precioso.'], ['sputnik', 'Mrrp. «¿Eran esos los que te llaman?»'], ['sonda', 'No. Los otros no dicen quiénes son. Yo contesto.', { gesto: 'si' }]], { mira: false }); turno = 2;
    }, { en: { x: 3.5, y: 0.1, z: -4.45, yaw: -PI / 2 } });
    libre = true; C.rumbo('Vuelve a la Libélula cuando quieras.');
  },
  /** Cuando se vuelve de visita. */
  visita(C) {
    const D = ['Hoy he cantado dos mil ciento siete veces. Mmm. Ocho.', 'La luna se funde a ratos. Canta igual.', 'Una vez soñé que me dormía yo. Qué cosa más rara.', 'Si te sientas en el sillón, no respondo.', 'Ha pasado un carguero. Se ha ido haciendo eses, tan a gusto.', 'He probado a cantar más deprisa. No duerme a nadie.', 'Aún queda un calcetín en el tendedero. Será para volver.', 'Se está bien aquí dentro. Es blandito. Nadie me lo había dicho.'], E = C.estado;
    C.usa({ id: 'nana', en: C.sonda, texto: 'Hablar con Nana', radio: 2.4, tol: 0.5, hacer: () => { const n = E.charlas || 0; E.charlas = n + 1; C.guarda(); return C.charla([['sonda', D[n % D.length], { gesto: n % 2 ? 'si' : 'saludo' }]]); } });
  },

  // ——— de vuelta ———
  async vuelta(C) {
    await C.charla([
      ['pulcro', '¡Bip! ¡He encontrado a todo el equipo dormido! ¡Los he tapado! ¡Con el mantel!'],
      ['ada', 'He apuntado a qué hora me dormí. No entiendo mi letra.', { gesto: 'duda' }],
      ['tuerca', 'El altavoz del puente ya no silba. No lo he tocado. Hmpf.'],
      ['sputnik', 'Mrrp. «Hoy llevo ocho siestas. Una era de trabajo.»'],
    ]);
  },
};
