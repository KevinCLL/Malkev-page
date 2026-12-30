// 10-grulla.js · «La otra cara». El reverso de una hoja del Atlas: tres esquinas de las que tirar, una cuesta por debajo del suelo y un dibujo al que le falta una.
import { crearSonda } from '../personajes/sondas.js';
import { ponerGato } from '../personajes/gato.js';
import { crearRecuerdo } from '../historia/recuerdos.js';
import { Hoja, PANEL, GRUESO, LLEGADA, TROZOS, panelDe, aUV } from '../sitios/reves/hoja.js';
import { crearCompania, partesDelLapiz } from '../sitios/reves/compania.js';
import { HUECO } from '../sitios/reves/dibujos.js';

const HZ = [1318.5, 1046.5, 880], { margen, bosque, mesa, pie, oreja, pico } = PANEL, V = (THREE, ...a) => new THREE.Vector3(...a);
const NOCHE = { raiz: 110, compas: 14.6, brillo: 560, fuerza: 0.34, densidad: 0.75, acordes: [[-12, 0, 7, 15], [-16, -4, 3, 12], [-9, 3, 7, 10], [-14, -2, 5, 10]] }, DIA = { ...NOCHE, brillo: 900, fuerza: 0.42, densidad: 1.25, acordes: [[-12, 0, 7, 16], [-7, 5, 9, 12], [-3, 4, 12, 16], [-5, 7, 11, 14]] }, TARDE = { ...DIA, brillo: 700, densidad: 0.8 }, PLIEGA = { ...DIA, densidad: 1.5, fuerza: 0.5 };

export const capitulo = {
  id: 'grulla', n: 10, titulo: 'La otra cara', sonda: 'grulla', recuerdo: 'grulla',
  senal: { texto: 'Por este lado también hay dibujo.', dial: 0.21 },
  mundo: { nombre: 'El reverso', donde: 'Hoja Revel · por detrás', aspecto: { a: '#3a2f78', b: '#b59bff', c: '#f3e6c8', aire: '#cdbcff' }, modelo: hojita },
  sitio: () => import('../sitios/reves.js'), luz: new URL('../sitios/reves.luz.json', import.meta.url).href,

  // ——— a bordo ———
  async pista(C) {
    const so = C.S.sonido, alReves = () => HZ.slice().reverse().forEach((hz, i) => so.tono({ hz, dura: 0.86, ataque: 0.82, fuerza: 0.075, retraso: i * 0.9 })), bien = () => HZ.forEach((hz, i) => so.campana({ hz, dura: 2.6, fuerza: 0.09, retraso: i * 0.6 }));
    await C.charla([
      alReves, 2.4, ['ada', 'Grulla, ciclo 205. No entiendo ni una palabra. Y leo cuarenta caligrafías.', { gesto: 'duda' }],
      ['ada', 'Ah. Llega del revés. Espera, que le doy la vuelta.'], bien, 1.6,
      ['ada', '«Por este lado también hay dibujo.» Mejor así.', { gesto: 'saludo' }],
      ['vega', 'Ahora el que está del revés es el mapa. Hoja Revel. La señal sale por detrás.'],
      ['ada', 'Las 990 hojas me las sé de memoria. Por delante.'],
      ['tuerca', '¿Posar mi nave en un papel? Hmpf. Doblado aguanta. Liso, ni hablar.'],
    ]);
  },
  viaje: { charla: [
    ['vega', 'Vamos a entrar por el canto. Es la parte más estrecha del mapa.'],
    ['ada', 'Un ruego. Ninguna esquina doblada. Para eso se inventaron los marcapáginas.'],
    ['tuerca', 'Es un mapa. Los mapas se doblan. Hmpf.'],
    ['sputnik', 'Mau. «Las esquinas son mías.»'],
  ] },

  // ——— lo que el capítulo pone en el sitio ———
  preparar(S, { piezas }) {
    const J = piezas.juego, en = (i, x, s) => { const p = J.punto(i, x, s, GRUESO); return { x: p.x, y: p.y, z: p.z }; }, o = J.rumbo(pico, 0, -1);
    const sonda = crearSonda(S, 'grulla', { en: { ...en(pico, 1.4, 249.7), ry: Math.atan2(o.x, o.z) } }), gato = ponerGato(S, { en: { ...en(margen, -7.2, 9.2), ry: 2.6 } });
    const recuerdo = crearRecuerdo(S, 'grulla', { en: en(margen, -3.5, 6.4), oculto: true, texto: 'Coger la grulla' }), lapicero = S.movil(partesDelLapiz(), null, { id: 'lapicero' });
    return { sonda, gato, recuerdo, lapicero };
  },

  // ——— en el reverso ———
  async jugar(C) {
    const { S, M, sonda, gato, THREE, piezas, estado } = C, { juego: J, hoja: H, D, lapiz } = piezas, co = crearCompania(C), ya = C.partida.fin('grulla'), lejos = { ...sonda.quien, voz: { ...sonda.quien.voz, en: null }, medio: 'desde muy lejos' };
    /** Un punto de la hoja, que se mueve con ella. */
    const en = (i, x, s, y = GRUESO) => { const r = V(THREE); return () => J.punto(i, x, s, y, r); }, suena = (l, f = 0.06, cada = 0.6) => l.forEach((hz, i) => S.sonido.campana({ hz, dura: 3.2, fuerza: f, retraso: i * cada, eco: 1.5 }));
    /** Dónde aparece quien retoma: en la hoja, mirando hacia (dx, ds). */
    const llega = (i, x, s, dx, ds, pitch = 0) => () => { const p = J.punto(i, x, s, GRUESO), o = J.rumbo(i, dx, ds); return { x: p.x, y: p.y, z: p.z, yaw: Math.atan2(-o.x, -o.z), pitch }; };
    /** Una pista que solo se dice si, cuando le llega el turno de hablar, todavía viene a cuento. */
    const pista = (vale, ...l) => () => vale() && C.radio([async () => { for (const [q, t, o] of l) { if (!vale()) return; await C.decir(q, t, { espera: false, ...o }); } }]);
    /** Como se dejó. Con el capítulo acabado manda lo que guardó el sitio. */
    const deja = o => { if (!ya) J.deja(o); }, corre = () => Math.hypot(S.capitan.vel.x, S.capitan.vel.z) > 4.4, medio = m => ({ medio: m }), arriba = () => J.cara > 0 && J.aqui?.i === pico;
    if (!ya) Object.assign(J.puede, { cierra: false, abre: false }); C.musica(NOCHE); let cara = J.cara; C.vigila(() => { if (J.cara !== cara) C.musica((cara = J.cara) > 0 ? NOCHE : DIA); }); sonda.mirar(null); gato.sigue(true); if (ya) co.lapiz.en = null;

    // 1 · un barranco que es un pliegue
    let manos = 0, caidas = 0; J.oyen.push((q, d) => { if (!C.vive) return; if (q === 'caida' && !caidas++ && !ya) C.aparte(() => C.radio([0.5, ['ada', 'Nadie se había caído nunca en el Atlas. Lo anoto.']])); if (q === 'coge' && !manos++) C.aviso('Sin soltarla, anda hacia atrás.'); else if (q === 'suelta' && d.id !== 'loma' && d.k > 0.04 && d.k < 0.97) C.aviso('Se queda como la dejas. Tira un poco más.'); });
    await C.paso('barranco', async () => {
      C.rumbo('Cruza el barranco.');
      C.deCamino([
        { tras: 2, di: [['vega', 'Estás en el reverso. El mapa lo tienes debajo de los pies.'], ['ada', 'Papel hueso. Mil ciclos y ni una arruga. Te ruego que andes despacio.']] },
        { cuando: corre, tras: 0.6, di: [['ada', '¿Eso son botas corriendo? Encima de un mapa, no.']] },
        { cuando: () => D.notas.prisa.k >= 1, tras: 0.6, di: [['ada', 'Eso se está escribiendo solo. A lápiz. En el Atlas no hay nada a lápiz.']] },
        { cerca: J.tiras.barranco.cabo, radio: 8, alto: 6, tras: 0.4, di: [['tuerca', 'Diez metros de ancho y otros tantos de hondo. Salto, no. Puente, tampoco.'], ['ada', 'Y en el borde hay una esquina levantada. No la mires.']] },
      ]);
      C.pistas([[45, 'tuerca', 'Esa esquina levantada. Tira de ella. Ya se lo explico yo a Ada.'], [90, 'vega', 'Coge la esquina y aléjate del barranco sin soltarla.']]);
      await C.hasta(() => J.tiras.barranco.k > 0.97); C.aparte(() => C.radio([1.4, [lejos, 'Valle, monte, valle. Bien doblado.'], [lejos, 'Estoy arriba. O abajo. Depende de por dónde vengas.'], ['ada', 'Dime que eso no ha sido una esquina.'], ['tuerca', 'Ha sido una esquina. Y hay un barranco menos.']]));
    }, { hecho: () => deja({ barranco: 1 }) });

    // 2 · un bosque desplegable y una ladera que se tumba
    await C.paso('ladera', async () => {
      C.rumbo('Cruza el bosque. La voz viene de arriba.');
      C.deCamino([
        { cerca: en(bosque, 3, 57), radio: 7, alto: 5, di: [['ada', 'Un bosque desplegable. De esos libros tengo tres. Nadie me los devuelve enteros.']] },
        { cerca: en(bosque, 0, 64.5), radio: 5.5, alto: 5, di: [['vega', 'Hay rayas de veinte metros en el suelo. Desde aquí no se sabe qué son.'], [lejos, 'Eso es una antena. Luego se entiende.']] },
        { cerca: J.tiras.ladera.cabo, radio: 5, alto: 5, tras: 0.5, di: [['tuerca', 'Una cuesta de sesenta grados. Con mis botas, no.']] },
      ]);
      C.pistas([[70, 'tuerca', 'Otra esquina levantada, al pie de la cuesta. Ya sabes cómo va.'], [120, 'vega', 'Si tiras de la esquina, la ladera se tumba.']]);
      await C.hasta(() => J.tiras.ladera.k > 0.97); C.aparte(() => C.radio([1, ['ada', 'Otra esquina.'], ['tuerca', 'Van dos.'], ['ada', 'No estoy contando.']]));
    }, { hecho: () => deja({ ladera: 1 }), en: llega(bosque, 3, 55.4, -0.3, 1) });

    // 3 · monte o valle: lo que se quiera
    const doblada = () => Math.abs(J.tiras.loma.k - 0.5) > 0.42, pared = en(pie, 8, 127);
    await C.paso('loma', async () => {
      C.rumbo('Llega hasta la pared del fondo.'); let visto = false;
      C.deCamino([
        { cerca: J.tiras.loma.cabo, radio: 5.5, alto: 4, tras: 0.4, di: [['ada', '«Aquí, lo que quieras.» Es la primera carta que me pregunta algo.']] },
        { cerca: pared, radio: 13, alto: 9, async di() { visto = true; await C.radio([[lejos, 'Por ahí no se sube.'], ['vega', 'Sesenta y dos grados y ciento cuatro metros. Tiene razón.'], [lejos, 'Por el otro lado.']]); if (C.enPaso === 'loma') C.rumbo('Busca cómo pasar al otro lado.'); } },
      ]);
      C.pistas([[60, () => C.radio([[lejos, 'Dobla donde pone «lo que quieras». Luego se pasa por el canto.']])], [110, 'vega', 'La última esquina está en la meseta, antes de la pared. Tira o empuja.']]); void visto;
      await C.hasta(() => doblada() || J.cara < 0); const monte = J.tiras.loma.k > 0.5; C.aparte(() => C.radio([0.9, [lejos, monte ? 'Monte. Se ve más.' : 'Valle. Se está más a gusto.'], ['ada', '¿Y la otra opción se queda sin hacer?'], [lejos, 'Se queda para la vuelta.']]));
    }, { hecho: () => deja({ loma: doblada() ? J.tiras.loma.k > 0.5 ? 1 : 0 : 1 }), en: llega(mesa, -2, 84.6, 0.35, 1) });

    // 4 · por debajo del suelo
    await C.paso('dorso', async () => {
      let volteado = J.cara < 0, bajado = false, salta = 0; const pasos = [J.pasos.loma, J.pasos['loma-izquierda']], c = S.capitan.pos, v = V(THREE), d = Q => v.setFromMatrixPosition(Q.g.matrixWorld).distanceTo(c), cercano = () => d(pasos[0]) < d(pasos[1]) ? pasos[0] : pasos[1];
      C.vigila(() => { if (C.enPaso !== 'dorso') return; if (J.desliza?.i === oreja && J.desliza.v > 4) salta = 1; const i = J.aqui?.i ?? 0; C.rumbo(J.ocupado || J.desliza ? null : J.cara > 0 ? i === pico ? null : doblada() ? 'Sigue el doblez hasta el borde de la hoja.' : 'Vuelve a doblar la meseta.' : i < pico ? 'Baja por la cuesta hasta la otra punta.' : 'Da la vuelta por el borde.'); });
      // Sputnik pasa primero, andando por el canto
      C.aparte(async () => { await C.hasta(() => J.cara > 0 && !J.ocupado && doblada() && gato.visible && gato.modo === 'sigue' && d(cercano()) < 9); if (C.enPaso !== 'dorso') return; await co.porElCanto(cercano()); if (!volteado) await C.radio([['sputnik', 'Mrrau. «Aquí debajo también hay suelo.»']]); });
      co.delante = q => q === 'para' ? 3.2 : q === 'cara' ? 1.7 : 0; const oye = q => { if (!C.vive || C.enPaso !== 'dorso') return; if (q === 'cara' && J.cara < 0) volteado = true; if (q === 'para' && J.cara < 0 && J.aqui?.i === pico && salta) bajado = true; }; J.oyen.push(oye);
      C.deCamino([
        { cuando: () => J.cara < 0 && !J.ocupado, tras: 0.9, di: [['vega', 'Estás de pie en el mapa. El cielo de antes lo tienes debajo.'], ['ada', 'Hoja Revel, por delante. Hola. A esta sí la conozco.']] },
        { cerca: en(6, -3, 107.6, 0), radio: 12, alto: 9, cuando: () => J.cara < 0, tras: 0.8, di: [['ada', '«Aquí hay dragones.» Nadie lo ha confirmado. Tampoco lo ha negado nadie.']] },
        { cerca: en(pie, -14, 126, 0), radio: 11, alto: 7, cuando: () => J.cara < 0, tras: 0.8, di: [['vega', '«Aquí caen deseos y algún paraguas.» El mapa no exagera.']] },
        { cuando: () => J.desliza?.i === oreja && J.desliza.v > 9, tras: 0.6, di: () => C.radio([['vega', `Ciento dieciocho metros de papel. Vas a ${Math.round(J.desliza?.v * 3.6 || 44)} km/h.`], ['tuerca', 'Eso no lleva frenos. Hmpf.']]) },
        { cuando: () => bajado && gato.visible, tras: 0.8, di: [['sputnik', 'Miau. «Has tardado.»']] },
      ]);
      const lado = p => { const a = Math.atan2(-(p.x - c.x), -(p.z - c.z)) - M.capitan.yaw, g = Math.atan2(Math.sin(a), Math.cos(a)); return Math.abs(g) < 0.7 ? 'delante' : Math.abs(g) > 2.4 ? 'detrás' : g > 0 ? 'a la izquierda' : 'a la derecha'; }, borde = V(THREE);
      C.pistas([
        [30, pista(() => J.cara > 0 && !J.ocupado, ['ada', '«Sigue al dorso.» Está escrito en la pared, con una flecha. Más claro no lo pone.'])],
        [70, () => J.cara > 0 ? C.radio([['vega', 'Donde acaba el doblez hay un hueco en la valla. Por ahí se pasa.']]) : J.aqui?.i < pico && C.radio([['vega', `La pared de antes, por esta cara, es una cuesta abajo. La tienes ${lado(J.punto(oreja, 0, 134, 0, borde))}.`]])],
        [130, pista(() => J.cara < 0 && J.aqui?.i === pico && !J.ocupado, ['ada', 'Hay otro «Sigue al dorso», en letra pequeña. Junto al borde.'])],
        [190, () => C.radio([[lejos, 'Por un lado no se llega. Por el otro, resbalando.']])],
      ]);
      await C.hasta(() => arriba() && !J.ocupado); C.rumbo(null); co.delante = null;
    }, { en: llega(mesa, 9, 95.4, 1, 0.2) });

    // 5 · lo que eran las rayas
    const G = co.G, cap = S.capitan, ojo = V(THREE), centro = V(THREE), dir = V(THREE), hueco = r => J.punto(panelDe(HUECO.x, 117), HUECO.x, 117, 0, r), rotulo = r => J.punto(margen, -20, 26, 0, r), asoma = () => arriba() && J.aqui.s < 249.9;
    const mira = (p, cos) => dir.copy(p).sub(M.camara.position).normalize().dot(cap.mira) > cos, cumple = pose => { for (const d of [D.grulla[pose] || D.grulla.suya, D.firma, ...D.trece]) lapiz.pon(d); };
    await C.paso('retrato', async () => {
      Object.assign(J.puede, { cierra: false, baja: false, vuelta: false }); await C.espera(0.4); deja({ loma: 0.5 }); for (const d of [...D.amano].reverse()) { D.trazos.borra(d); lapiz.hechos.delete(d.id); }
      C.rumbo('Habla con Grulla.'); let raya = 0; const dibuja = C.vigila(dt => { if ((raya -= dt) < 0) { raya = 0.09 + Math.random() * 0.1; S.sonido.ruido({ hz: 1500 + Math.random() * 1200, q: 0.8, dura: 0.1, ataque: 0.015, fuerza: 0.05, en: sonda.raiz.position, alcance: 14 }); } }); sonda.mirar(centro); hueco(centro); const mueve = C.vigila(() => { hueco(centro); centro.x += Math.sin(S.tiempo() * 2.3) * 14; centro.y += Math.sin(S.tiempo() * 3.1) * 9; });
      C.deCamino([{ tras: 0.8, di: [['sonda', 'Un momento. Me falta una antena.', medio('con un lápiz en el pico')]] }]); await C.cerca(sonda, 3.1, 1.6); dibuja(); mueve(); C.rumbo(null); const p = sonda.raiz.position; sonda.mirar(null);
      await C.charla([
        () => C.vivo(sonda.encara(cap.pos, 0.9)), ['sonda', 'Has venido por el otro lado. Es el bueno.', { gesto: 'si' }],
        async () => { S.sonido.golpe({ tipo: 'tela', en: p, fuerza: 0.7, hz: 1.4 }); await C.anima(0.45, k => { sonda.pliega = k; }); await C.espera(0.25); S.sonido.golpe({ tipo: 'tela', en: p, fuerza: 0.7, hz: 1.8 }); await C.anima(0.55, k => { sonda.pliega = 1 - k; }); },
        ['sonda', 'Soy Grulla. Valle, monte, valle. Mucho gusto.', { gesto: 'saludo' }],
        ['sonda', 'Repartía las hojas nuevas entre las demás. Un día doblé una conmigo dentro.'], ['ada', '¿Y cómo saliste?'], ['sonda', 'Por el otro lado.', { gesto: 'si' }], ['sonda', 'Por un lado, fue un despiste. Por el otro, menudas vistas.'],
      ]);
      const r = await C.elige('sonda', '¿Y tú? ¿Por qué lado has venido?', ['Por los dos.', 'Resbalando.', 'Detrás del gato.']);
      await C.charla([['sonda', ['Los dos. Entonces ya eres medio papel.', 'Es la forma correcta. La otra es caerse.', 'El gato ha venido por el canto. Los gatos saben mucho de cantos.'][r]], ['sonda', 'Asómate. Desde abajo no se entendía.', { gesto: 'duda' }]]);
      sonda.raiz.userData.choca = false; C.rumbo('Asómate al borde y mira hacia abajo.'); C.pistas([[14, 'sonda', 'Hacia abajo. Por donde has venido.']]); let t = 0, haz = false; const borde = en(pico, 1, 247.4, 0);
      await C.hasta(dt => { hueco(centro); if (asoma()) { t += dt; if (t > 26) { t = 0; haz = true; } } return haz || (asoma() && mira(centro, 0.74)); }); C.rumbo(null); C.pistas(null); if (haz) await C.mira(hueco(centro), 1.4); void borde;
      C.musica(TARDE); const todos = lapiz.acaba(6.5); sonda.mirar(hueco(centro)); await C.vivo(todos); await C.espera(1.3);
      await C.charla([
        ['vega', 'Veinte metros cada una. Por eso desde abajo eran rayas.'], ['sonda', 'De memoria. A Errante la he borrado seis veces. No se está quieta.'], 0.5, ['ada', 'Cuento doce.'], 1.3, ['sonda', 'Alguien tenía que sujetar el lápiz.'],
        ['sonda', 'Se dibuja desde aquí. Guiñas un ojo y la hoja entera cabe en la punta.', { gesto: 'si' }],
      ]);

      C.rumbo('Coge el lápiz de Grulla.'); C.pistas([[12, 'ada', 'Queda un hueco delante, en medio. Del tamaño de una grulla.'], [36, 'tuerca', 'Que le quites el lápiz. Con cuidado, que es papel.']]); const mando = new THREE.Object3D(); const sigue = C.vigila(() => { co.cara(mando.position); mando.updateMatrixWorld(); });
      await C.toque({ id: 'lapiz', en: mando, texto: 'Coger el lápiz', radio: 2.4, tol: 0.6, atraves: true }); sigue(); S.sonido.golpe({ tipo: 'madera', en: co.cara(), fuerza: 0.3, hz: 2.2 }); co.lapiz.en = 'mano'; C.rumbo(null); C.pistas(null);
      await C.charla([0.4, ['sonda', '¿El lápiz? ¿Para qué?', { gesto: 'duda' }], 1.4, ['sonda', 'Ah.', { gesto: 'susto' }]]); const pose = ['abierta', 'plegada', 'suya'][await C.elige('sonda', '¿Y cómo me pongo?', ['Con las alas abiertas.', 'Bien plegada.', 'Así, como estás.'])];
      await C.charla([['sonda', { abierta: 'Abiertas. Por los dos lados. ¿Caben?', plegada: 'Plegada. Es mi lado bueno.', suya: 'Así. Así no me he puesto nunca.' }[pose], { gesto: 'si' }]]); estado.pose = pose; C.guarda();

      // posa en el aire, justo al lado de donde va su dibujo: ella a ocho metros y él a ciento veinte, del mismo tamaño
      const sitio = z => { J.punto(pico, 3, 249, 1.65, ojo); hueco(centro).sub(ojo).normalize(); const g = Math.atan2(centro.x, centro.z) + 0.27, h = Math.hypot(centro.x, centro.z); return z.set(Math.sin(g) * h, centro.y + 0.07, Math.cos(g) * h).normalize().multiplyScalar(7.4).add(ojo).setY(z.y - 0.6); };
      C.rumbo('Asómate y dibuja a Grulla en el hueco.'); const dibujo = D.grulla[pose], T = 7.5; let k = 0, volando = true, dicho = 0, cede = 0; const blanco = new THREE.Object3D(), punta = V(THREE); co.lapiz.punta = z => { const q = D.trazos.punta(dibujo) || [punta.x || HUECO.x, punta.z || 118]; punta.set(q[0], 0, q[1]); return J.punto(panelDe(q[0], q[1]), q[0], q[1], 0, z); };
      C.aparte(async () => { await co.vuela(sitio, { v: 5, alto: 0.7, mira: z => z.copy(cap.pos) }); volando = false; });
      const quieta = C.vigila(dt => { if (volando) return; const r = sonda.raiz, z = 1 - Math.exp(-dt * 2.4), t = S.tiempo(); sitio(r.position); r.position.y += Math.sin(t * 0.9) * 0.05; J.punto(pico, 3, 249, 1.65, ojo); const y = Math.atan2(ojo.x - r.position.x, ojo.z - r.position.z); r.rotation.y += Math.atan2(Math.sin(y - r.rotation.y), Math.cos(y - r.rotation.y)) * z; r.rotation.x += (-0.62 - r.rotation.x) * z; r.rotation.z += ((pose === 'plegada' ? Math.sin(t * 0.7) * 0.09 : 0) - r.rotation.z) * z; sonda.vuela += (0 - sonda.vuela) * z; sonda.pliega += ((pose === 'plegada' ? 0.96 : 0) - sonda.pliega) * z; });
      const u = C.usa({ id: 'dibujar', en: blanco, texto: 'Dibujar', mantener: T, radio: 3, tol: 0.42, atraves: true, cuando: () => arriba() && J.aqui.s < 251.4 && !volando, hacer() { k = 1; } }); C.pistas([[16, 'vega', 'El hueco está en la fila de abajo, en medio. Entre Linterna y Nana.'], [45, 'tuerca', M.tactil ? 'Mantén el pulso. Y el dedo.' : 'Mantén el pulso. Y la tecla.']]);
      await C.hasta(dt => {
        const va = M._bajado && M.mirando?.id === 'dibujar'; blanco.position.copy(hueco(centro)).sub(M.camara.position).normalize().multiplyScalar(1.5).add(M.camara.position); blanco.updateMatrixWorld(); co.lupa = va ? 1 : 0;
        if (va) { if (!cede) { cede = 1; J.acerca(pico, Math.min(6, Math.max(0.6, J.aqui.x)), 248.7, 0.9); C.pistas(null); } k = Math.min(1, k + dt / T); lapiz.lleva(dibujo, k, dt); const [a, b] = M.rumbo(...co.lapiz.punta(dir).sub(M.camara.position).toArray()), z = 1 - Math.exp(-dt * 1.8), c = M.capitan; c.yaw += Math.atan2(Math.sin(a - c.yaw), Math.cos(a - c.yaw)) * z; c.pitch += (b - c.pitch) * z; } else if (cede) { cede = 0; u.mantener = Math.max(0.4, T * (1 - k)); }
        if (k > 0.25 && dicho < 1) { dicho = 1; C.aparte(() => C.radio([['sonda', '¿Se me nota que no me muevo?']])); } if (k > 0.62 && dicho < 2) { dicho = 2; C.aparte(() => C.radio([['ada', 'Un poco más a la izquierda. Nada, nada. Sigue.']])); } return k >= 1;
      });
      u.activo = false; lapiz.pon(dibujo); C.rumbo(null); C.pistas(null); C.guarda(); await C.espera(0.7); co.lupa = 0.55; co.lapiz.punta = z => { const q = D.trazos.punta(D.firma) || [HUECO.x + 4, HUECO.s]; return J.punto(pie, q[0], q[1], 0, z); }; await co.escribe(D.firma, 2.6); co.lapiz.punta = null; suena([880, 1046.5, 1318.5], 0.07, 0.42); await C.espera(0.9); quieta(); co.lupa = 0;
      // vuelve al borde y se mira
      const alLado = z => J.punto(pico, Math.min(6.5, (J.aqui?.x ?? 3) + 1.7), 249.05, GRUESO, z); C.aparte(() => C.anima(0.7, k => { sonda.pliega = Math.min(sonda.pliega, 1 - k); sonda.raiz.rotation.z *= 1 - k; })); await co.vuela(alLado, { v: 6, alto: 0.8, mira: z => hueco(z) }); { const a = J.aqui; co.descansa(); co.posa(pico, Math.min(6.5, (a?.x ?? 3) + 1.7), 249.05); sonda.raiz.userData.choca = false; } sonda.mirar(hueco(centro));
      await C.charla([1.8, ['sonda', 'Estoy ahí.', { mira: hueco(V(THREE)) }], 1.5, ['sonda', 'Por un lado, era un hueco.', { mira: hueco(V(THREE)) }], ['sonda', 'Por el otro, era mi sitio.'], 1, ['ada', 'Trece.'], ['sonda', 'Entonces sobra una palabra. ¿Me dejas el lápiz?', { gesto: 'si' }]], { mira: false });
      co.lapiz.en = 'pico'; sonda.mirar(rotulo(centro)); await C.espera(0.9); if (!mira(rotulo(centro), 0.96)) await C.mira(rotulo(centro), 1.6); co.lupa = 0.7; await C.espera(0.8); await co.escribe(D.trece[0], 1.7); await C.espera(0.5); await co.escribe(D.trece[1], 2.4); suena(HZ, 0.07, 0.42); await C.espera(1.5); co.lupa = 0; await C.espera(0.6);
      await C.charla([['ada', 'Esta sí la archivo. Por los dos lados.'], ['sputnik', 'Mau. «Catorce.»']]); sonda.raiz.userData.choca = undefined;
    }, { hecho: () => { deja({ loma: 0.5 }); lapiz.hecho(); cumple(estado.pose); co.posa(pico, 4.7, 249.4); C.musica(TARDE); }, en: llega(pico, 5.2, 256, -0.42, -0.9) });

    // 6 · entre dos, como las sábanas
    const cede = () => Object.assign(J.puede, { cierra: false, baja: false, vuelta: false });
    await C.paso('esquina', async () => {
      cede(); C.rumbo('Habla con Grulla.'); await C.cerca(sonda, 5, 2); C.rumbo(null);
      await C.charla([['sonda', 'Y ahora, abajo. Una hoja tan grande se dobla entre dos. Como las sábanas.'], ['ada', 'Por el doblez, supongo.'], ['sonda', 'Por el doblez. Pero hay que tirar de una esquina.', { gesto: 'si' }], ['ada', 'No miro. Avisadme cuando acabe.'], ['sonda', 'Tú, esa de ahí detrás. Yo bajo a por la de tu nave.']]);
      C.rumbo('Ve a la esquina de arriba. Grulla coge la de abajo.'); const P = { x: -2.2, s: 5.6 }; await co.vuela(z => J.punto(margen, P.x, P.s, GRUESO, z), { v: 25, alto: 9 }); co.descansa(); co.posa(margen, P.x, P.s);
      C.aparte(() => C.radio([['sonda', 'Ya la tengo. A la de tres. O a la de una.', medio('desde la otra punta')]])); J.puede.cierra = true; C.rumbo('Tira de la esquina.'); C.pistas([[25, 'tuerca', 'La punta de la hoja, detrás de ti. Se levanta sola.'], [60, 'vega', 'La esquina está en lo más alto de la hoja. Tira de ella.']]);
      await C.hasta(() => J.cierre > 0.004 || J.cerrada); C.rumbo(null); C.pistas(null); C.musica(PLIEGA); if (J.calma) C.aviso('Puedes andar por aquí arriba mientras baja.');
      C.aparte(() => C.radio([1.6, ['tuerca', 'Un momento. ¿Eso baja encima de mi nave?'], ['sonda', 'Al lado. Lo he doblado muchas veces.', medio('desde la otra punta')], 0.8, ['vega', 'Saltar es doblar el mapa. Nunca lo había visto desde dentro.'], ['vega', 'Lo difícil es volver a plegarlo como estaba.']])); await C.hasta(() => J.cerrada); await C.espera(0.8);
    }, { hecho: () => { deja({ cerrada: true }); co.posa(margen, -2.2, 5.6); C.musica(PLIEGA); }, en: llega(pico, 4.2, 253, -0.1, -1) });

    // 7 · lo que lleva doblado
    Object.assign(J.puede, { cierra: ya, abre: ya, baja: true, vuelta: true }); const p = sonda.raiz.position, junto = llega(margen, -4.4, 7.4, 0.78, -0.62);
    await C.paso('tapa', async () => {
      C.rumbo('Habla con Grulla.'); C.pistas([[30, 'vega', 'Está en la otra esquina, al lado de la Libélula.']]); await C.cerca(sonda, 2.7, 1.4); C.rumbo(null); await C.vivo(sonda.encara(cap.pos, 0.8));
      await C.charla([['ada', '¿Ya?'], ['sonda', 'Ya.'], ['ada', 'No he oído ni una arruga.'], ['sonda', 'Por un lado, lejísimos. Por el otro, al lado.', { gesto: 'si' }], 0.7, ['sonda', 'Llevo una hoja pequeña en la espalda. Es lo único que no he desdoblado. Por educación.'], ['sonda', '¿Miras tú?', { gesto: 'duda' }]]);
      await C.vivo(sonda.encara({ x: 2 * p.x - cap.pos.x, y: 0, z: 2 * p.z - cap.pos.z }, 1.1)); await C.toque({ id: 'tapa', en: { x: p.x, y: p.y + 0.5, z: p.z }, texto: 'Abrir la tapa', radio: 2.2, tol: 0.7, atraves: true }); S.sonido.golpe({ tipo: 'metal', en: p, fuerza: 0.3, hz: 1.8 });
      await C.anima(0.8, k => { sonda.tapa = k; }); await C.espera(0.7); await C.pliegue(); await C.vivo(sonda.encara(cap.pos, 1)); C.aparte(() => C.anima(0.6, k => { sonda.tapa = 1 - k; }));
      await C.charla([['sonda', 'Esa la doblé yo. Entera. Era la 991.'], ['ada', 'En el archivo no hay ninguna 991.'], ['sonda', 'Claro. Está doblada.'], ['sonda', 'No me dejaron mirar. Pero algo se nota al doblar.'], ['sputnik', 'Mrrp. «¿Qué se nota?»'], 0.8, ['sonda', 'Olía a bizcocho.']]);
    }, { en: junto });

    // 8 · la grulla de papel
    await C.paso('recuerdo', async () => {
      await C.cerca(sonda, 3, 1.6); await C.charla([['sonda', 'Toma. La he doblado con lo que sobró.']]);
      // cruza de su pico al capitán y se queda en el aire, a la altura de la mano, hasta que alguien la coja
      const o = C.cosas.recuerdo, g = o.grupo, a = co.cara(), z = V(THREE), l = V(THREE); let k = 0, t = 0; g.visible = true; g.scale.setScalar(1.7); S.sonido.golpe({ tipo: 'tela', en: a, fuerza: 0.4, hz: 2 });
      const revolotea = C.vigila(dt => { if (o.enMano || o.llevado) return; t += dt; if (k < 1) { k = Math.min(1, k + dt / 1.5); if (k < 0.5) { l.copy(p).sub(cap.pos).setY(0).normalize(); z.copy(cap.pos).addScaledVector(l, 0.95); z.y += 1.12; } const e = k * k * (3 - 2 * k); g.position.lerpVectors(a, z, e); g.position.y += Math.sin(Math.PI * k) * 0.3; } else g.position.set(z.x + Math.sin(t * 0.9) * 0.05, z.y + Math.sin(t * 1.7) * 0.035, z.z + Math.cos(t * 0.7) * 0.05); g.rotation.set(Math.sin(t * 1.7 + 1) * 0.1, Math.atan2(l.x, l.z) + 2.4 + Math.sin(t * 0.6) * 0.5 + (1 - k) * 5, Math.sin(t * 2.3) * 0.22); });
      await C.espera(1.7); await C.charla([['sonda', 'Hoy es una grulla. Mañana, no sé. No le digas qué tiene que ser.']]); C.rumbo('Coge la grulla de papel.'); C.pistas([[40, 'sputnik', 'Mrrp. «Delante de ti. La que no soy yo.»']]); await C.coge(o); revolotea(); C.recuerdo(); C.rumbo(null);
      HZ.slice().reverse().forEach((hz, i) => S.sonido.tono({ hz, dura: 0.86, ataque: 0.82, fuerza: 0.03, retraso: i * 0.9, eco: 2 })); await C.espera(3);
      await C.charla([['sonda', 'A esta hora suenan tres notas. Por este lado llegan del revés.'], ['sputnik', 'Mrrp. «¿Quién llama?»'], ['sonda', 'No sé. Yo contesto por detrás.', { gesto: 'saludo' }], ['sonda', 'Por este lado también hay dibujo.']]);
    }, { en: junto });
    Object.assign(J.puede, { cierra: true, abre: true, baja: true, vuelta: true }); C.rumbo('Vuelve a la Libélula cuando quieras.'); if (!ya) C.aviso('La hoja se vuelve a abrir desde la misma esquina.');
  },
  /** Cuando se vuelve de visita. */
  visita(C) {
    const { D, lapiz } = C.piezas; if (!lapiz.hechos.has(D.gato.id)) lapiz.pon(D.gato);
    const L = [['Ha salido un gato en la foto. Yo no he sido.', ['sputnik', 'Prrr. «Qué misterio.»']], ['Hoy he doblado la hoja en cuatro. Se estaba a gusto. Un poco justa.'], ['He vuelto a repasar a Errante. Sigue sin estarse quieta.'], ['Tres notas. Las he contestado por detrás.'], ['Una hoja doblada ocupa lo mismo, pero más cerca.'], ['¿Qué es hoy la grulla? No me lo digas. ¿Una tetera?'], ['Si oyes crujir el suelo, soy yo. O es el suelo.']];
    C.usa({ id: 'grulla', en: C.sonda, texto: 'Hablar con Grulla', radio: 2.4, tol: 0.5, hacer: (_, n) => { const [t, ...otras] = L[n % L.length]; return C.charla([['sonda', t, { gesto: n % 2 ? 'si' : 'saludo' }], ...otras]); } });
  },

  // ——— de vuelta ———
  async vuelta(C) {
    await C.charla([
      ['pulcro', '¡Bip! ¡Virutas de lápiz en las botas! ¡Trece! ¡Y una miga! ¡La miga la guardo!'],
      ['vega', 'Llevo un ciclo trazando rumbos en un mapa al que le falta una hoja.'],
      ['ada', 'He doblado la esquina de un informe. Pequeña. Así sé por dónde iba.', { gesto: 'duda' }],
      ['sputnik', 'Prrr. «Esa esquina ya tiene dueño.»'],
    ]);
  },
};

/** La hoja vista desde la Libélula: los mismos trozos que se pisan, doblados como están al llegar. Por detrás, papel con rayas de lápiz; por delante, mapa. */
function hojita(THREE) {
  const h = new Hoja({ ...LLEGADA }), P = [], N = [], U = [], L = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), caja = new THREE.Box3(), pon = (i, q, v) => v.set(q[0], 0, -q[1]).applyMatrix4(h.M[i]); h.calcula();
  TROZOS.forEach((t, i) => { for (let j = 1; j + 1 < t.length; j++) { const T = [t[0], t[j], t[j + 1]], V3 = [a, b, c]; T.forEach((q, k) => pon(i, q, V3[k])); n.crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize(); V3.forEach((v, k) => { P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); U.push(...aUV(...T[k])); caja.expandByPoint(v); }); } t.forEach((q, j) => { pon(i, q, a); pon(i, t[(j + 1) % t.length], b); L.push(a.x, a.y, a.z, b.x, b.y, b.z); }); });
  const g = new THREE.BufferGeometry(), l = new THREE.BufferGeometry(), F = (x, k = 3) => new THREE.Float32BufferAttribute(x, k); g.setAttribute('position', F(P)); g.setAttribute('normal', F(N)); g.setAttribute('uv', F(U, 2)); l.setAttribute('position', F(L)); const e = 2 / caja.getSize(a).length(), o = caja.getCenter(b).multiplyScalar(-e), raiz = new THREE.Group(), cuerpo = new THREE.Group(); raiz.add(cuerpo); cuerpo.scale.setScalar(e); cuerpo.position.copy(o);
  // las dos caras, pintadas pequeñas: desde aquí solo se ven manchas y rayas
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, W = 1024, H = 452, pinta = f => { const z = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = z.getContext('2d', { willReadFrequently: true }); f(x); const m = new THREE.CanvasTexture(z); m.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 4; return m; };
  const mancha = (x, c, k) => { x.fillStyle = c; x.globalAlpha = k; x.beginPath(); x.ellipse(r() * W, r() * H, 24 + r() * 70, 18 + r() * 46, r() * 3, 0, 7); x.fill(); }, raya = (x, c, w, k) => { x.strokeStyle = c; x.lineWidth = w; x.globalAlpha = k; x.beginPath(); let p = r() * W, q = r() * H, d = r() * 6.3; x.moveTo(p, q); for (let i = 0; i < 9; i++) { d += (r() - 0.5) * 1.3; p += Math.cos(d) * 22; q += Math.sin(d) * 22; x.lineTo(p, q); } x.stroke(); };
  const detras = pinta(x => { x.fillStyle = '#c9a878'; x.fillRect(0, 0, W, H); for (let i = 0; i < 26; i++) mancha(x, i % 2 ? '#a87f58' : '#e2c79a', 0.22); for (let i = 0; i < 9; i++) mancha(x, ['#8f6ad0', '#c4605a', '#4f8f96'][i % 3], 0.2); for (let i = 0; i < 30; i++) raya(x, '#3a2a44', 3, 0.55); }), delante = pinta(x => { x.fillStyle = '#e8dcc0'; x.fillRect(0, 0, W, H); for (let i = 0; i < 22; i++) mancha(x, ['#9f86dd', '#7fb4b6', '#e0b45c', '#d98a78', '#8f9be0'][i % 5], 0.5); for (let i = 0; i < 26; i++) raya(x, '#4a35a0', 2.4, 0.7); x.globalAlpha = 0.6; x.strokeStyle = '#4a35a0'; x.lineWidth = 2; for (let i = 0; i < 16; i++) { x.beginPath(); x.arc(r() * W, r() * H, 8 + r() * 18, 0, 7); x.stroke(); } });
  const papel = (map, side, k, emissive) => new THREE.MeshStandardMaterial({ map, side, color: new THREE.Color(k, k, k), roughness: 0.95, metalness: 0, emissive, emissiveMap: map, emissiveIntensity: 0.2 }); cuerpo.add(new THREE.Mesh(g, papel(detras, THREE.FrontSide, 0.5, '#ffd9b0')), new THREE.Mesh(g, papel(delante, THREE.BackSide, 0.36, '#b9a4ff')), new THREE.LineSegments(l, new THREE.LineBasicMaterial({ color: '#8d7ad0', transparent: true, opacity: 0.6 }))); return raiz;
}
