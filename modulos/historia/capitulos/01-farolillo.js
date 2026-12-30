// 01-farolillo.js · «La luz de la escalera». Telmo, un faro apagado, tres tiradores a tres alturas, tres campanas y un silencio.
import { crearSonda } from '../personajes/sondas.js';
import { ponerGato } from '../personajes/gato.js';
import { crearRecuerdo } from '../historia/recuerdos.js';
import { TORRE, RE } from '../sitios/faro.js';
import { PLAT, puntoSendero, VENTANA } from '../sitios/telmo.js';

const LINTERNA = tactil => tactil ? 'Es noche cerrada. El botón de la luz enciende tu linterna.' : 'Es noche cerrada. Con la F enciendes la linterna.';
const HZ = [1318.5, 1046.5, 880];

export const capitulo = {
  id: 'farolillo', n: 1, titulo: 'La luz de la escalera', sonda: 'farolillo', recuerdo: 'farolillo',
  senal: { texto: 'Ya enciendo yo hasta que vuelvan.', dial: 0.42 },
  mundo: { nombre: 'Telmo', donde: 'Los Pliegues · hoja Lavun · panel 5', aspecto: { a: '#241b46', b: '#5d4bab', c: '#a48bff', nubes: 0.8, bandas: 0.35, aire: '#b9a6ff', relieve: 0.2 } },
  sitio: () => import('../sitios/telmo.js'), luz: new URL('../sitios/telmo.luz.json', import.meta.url).href,

  // ——— a bordo ———
  async pista(C) {
    const chispa = () => { C.S.sonido.ruido({ hz: 3400, q: 2.2, dura: 0.05, fuerza: 0.1 }); C.S.sonido.tono({ hz: 1318.5, dura: 0.5, fuerza: 0.03 }); };
    await C.charla([
      ['ada', 'Farolillo. Ciclo 201. Es su última señal, según el archivo. Y debajo hay algo más.', { gesto: 'duda' }], chispa, 0.8,
      ['ada', '¿Lo oyes? Una chispa. Cada 7,3 segundos.'],
      ['vega', 'Es un faro apagado. La chispa es que alguien lo sigue intentando.'],
      ['vega', 'Se oye mucha niebla. Es Telmo: los Pliegues, hoja Lavun, panel cinco.', { gesto: 'saludo' }],
      ['tuerca', 'La Libélula está abajo. Arranca a la segunda. No es una avería.'],
    ]);
  },
  viaje: { charla: [
    ['vega', 'Telmo no tiene mar. Tiene niebla, que es un mar con menos prisa.'],
    ['vega', 'Allí es de noche. Le quedan once años. Lleva linterna.'],
    ['tuerca', 'Vas con 3,8 kilos de más. ¿Qué has metido en mi nave?'],
    ['sputnik', 'Mrrau. «Equipaje.»'],
  ] },

  // ——— lo que el capítulo pone en el sitio ———
  preparar(S, { puntos, piezas }) {
    const F = piezas.faro, s = puntos.sonda, sonda = crearSonda(S, 'farolillo', { en: { x: s.x, y: s.y, z: s.z, ry: F.sale + 0.5 } }), P = PLAT;
    const gato = ponerGato(S, { en: { x: P.x - 3.4, y: P.y, z: P.z - 0.4, ry: 2.6 }, zona: '' });
    const p = F.peldano(1), recuerdo = crearRecuerdo(S, 'farolillo', { en: { x: p.x, y: p.y + 0.004, z: p.z }, zona: 'torre', oculto: true });
    let c = 0; S.cada(dt => { c += dt; if (c > 7.3) { c -= 7.3; if (piezas.lampara.k < 0.02) S.sonido.ruido({ hz: 3400, q: 2.2, dura: 0.05, fuerza: 0.12, en: { x: 0, y: F.lampara.y, z: 0 }, alcance: 34 }); } });
    return { sonda, gato, recuerdo };
  },

  // ——— en Telmo ———
  async jugar(C) {
    const { S, M, sonda, gato, puntos, piezas } = C, F = piezas.faro, T = TORRE, H = T.fuste, tactil = M.tactil, tir = Object.fromEntries(piezas.tiradores.map(t => [t.id, t]));
    const viento = S.sonido.fondo({ tipo: 'viento', fuerza: 0.25 }), eter = S.sonido.fondo({ tipo: 'faro', fuerza: 0, en: { x: 0, y: 4, z: 0 }, alcance: 24 });
    const tubo = (i, k) => { F.tubo[i].visible = k > 0; F.tubo[i].brillo = k; }, tercio = { bajo: 0, medio: 1, alto: 2 };
    /** Un tirador ya bajado: su tercio del tubo, encendido. */
    const dado = id => { tir[id].pon(1); tubo(tercio[id], 1); C.estado.eter = Math.max(C.estado.eter || 0, tercio[id] + 1); const van = ['bajo', 'medio', 'alto'].filter(t => C.partida.hecho('farolillo', t)).length; S.luces.poner('eter', van / 3, 0); eter.fuerza(0.14 * van, 0.1); };
    /** Desde que se tocan bien las campanas, la sala de la lámpara zumba. */
    const zumba = () => S.sonido.fondo({ tipo: 'faro', fuerza: 0.5, en: { x: 0, y: F.lampara.y, z: 0 }, alcance: 16 });
    const escalon = (i, ya) => { const e = piezas.escalones[i]; e.g.brillo = 1; if (!ya) S.sonido.campana({ hz: HZ[(11 - i) % 3] / 2, dura: 1.1, fuerza: 0.05, en: e.p }); };
    const menor = { raiz: 110, compas: 14.6, brillo: 520, fuerza: 0.34, densidad: 0.7, acordes: [[-12, 0, 7, 15], [-16, -4, 3, 12], [-9, 3, 7, 10], [-14, -2, 5, 10]] }, mayor = { ...menor, brillo: 860, fuerza: 0.42, densidad: 1.2, acordes: [[-12, 0, 7, 16], [-7, 5, 9, 12], [-3, 4, 12, 16], [-5, 7, 11, 14]] };
    C.musica(C.partida.hecho('farolillo', 'luz') ? mayor : menor); sonda.mirar(null); gato.sigue(true);

    // 1 · la plataforma y el sendero
    await C.paso('sendero', async () => {
      C.rumbo('Sube por el sendero hasta el faro.'); C.pistas([[70, 'vega', 'El sendero sale de la plataforma. Donde el musgo es más espeso, por ahí.'], [150, 'ada', 'Los Fareros no ponían vallas. Ponían musgo. Síguelo.']]);
      C.deCamino([
        { cuando: () => !M.conLinterna, tras: 3.2, di: [['vega', LINTERNA(tactil)]] },
        { cuando: () => M.conLinterna, tras: 5, di: [['ada', 'Eso es musgo de Telmo. Si lo alumbras, te devuelve la luz un rato.'], ['ada', 'No se la queda. Es muy mirado para sus cosas.']] },
        { cerca: puntoSendero(0.42), radio: 7, alto: 9, di: [['sonda', '¿Quién anda ahí?', { medio: 'desde lo alto', gesto: 'susto' }], ['sonda', 'Si eres lo oscuro, buenas noches.', { medio: 'desde lo alto' }]] },
        { cerca: puntoSendero(0.74), radio: 6, alto: 9, di: [['tuerca', 'Dieciocho metros, y arriba una bombilla de linterna de bolsillo. Hmpf. Tiene mérito.']] },
      ]);
      await C.cerca('puerta', 2.6);
    });

    // 2 · la puerta mediana se abre desde dentro
    await C.paso('puerta', async () => {
      C.rumbo('Entra en el faro.'); const g = puntos.puertaGato, dentro = puntos.dentroGato;
      const u = C.usa({ id: 'puerta', en: piezas.puerta.punto, texto: 'Abrir la puerta', tol: 0.6, radio: 2, async hacer(_, n) { S.sonido.golpe({ tipo: 'metal', en: piezas.puerta.punto, fuerza: 0.5 }); C.aviso(['No tiene pomo. Tiene un cristal redondo, a la altura de un gato.', 'Sigue sin pomo.', 'El cristal redondo te mira. Tú a él, también.'][Math.min(n, 2)]); C.estado.pomo = true; } });
      C.aparte(async () => { await C.loQueSea([C.hasta(() => C.estado.pomo), C.espera(14)]); await gato.ve({ x: g.x * 1.06, y: 0, z: g.z * 1.06 }); gato.sienta(); gato.mira({ x: 0, y: 0.3, z: 0 }); await C.radio([['sputnik', 'Mrrp. «Aquí hay una puerta de mi talla. Por fin un arquitecto con criterio.»']]); });
      C.pistas([[26, 'ada', 'Los Fareros hacían tres puertas: sesenta centímetros, dos metros treinta y nueve. Por si venía alguien.'], [60, 'tuerca', 'Que entre el gato. Para algo se come mis croquetas.']]);
      await C.toque({ id: 'gatera', en: { x: g.x, y: 0.4, z: g.z }, texto: 'Pedirle a Sputnik que entre', radio: 2.6, tol: 0.55, cuando: () => !gato.anda });
      u.activo = false; gato.mira(null); await gato.ve([{ x: g.x * 0.9, y: 0, z: g.z * 0.9 }, dentro, { x: 0.35, y: 0, z: 1.35 }]); await gato.encara({ x: 0, y: 0, z: 3 }, 0.4); gato.gesto('saludo'); await C.espera(0.5);
      S.sonido.golpe({ tipo: 'metal', en: piezas.puerta.punto, fuerza: 0.7, hz: 0.7 }); await C.vivo(piezas.puerta.abre(2.6)); gato.sienta(); await C.radio([['sputnik', 'Miau. «Estaba abierto. Para mí.»']]);
    }, { hecho: () => piezas.puerta.pon(1), en: { x: 0.4, y: 0, z: 4.6, yaw: 0 } });

    // 3 · tres tiradores: 60 cm, 2,3 m y 9 m
    const tira = async (id, seg = 0.5) => { S.sonido.golpe({ tipo: 'metal', en: tir[id].punto, fuerza: 0.6 }); await C.anima(seg, k => tir[id].pon(k)); };
    const enciende = async id => { const n = tercio[id], hz = [880, 1046.5, 1318.5][n]; F.tubo[n].visible = true; S.sonido.campana({ hz, dura: 3.4, fuerza: 0.16, en: { x: 0, y: 2 + n * 4.5, z: 0 } }); const van = ['bajo', 'medio', 'alto'].filter(t => t === id || C.partida.hecho('farolillo', t)).length; S.luces.poner('eter', van / 3, 1.8); eter.fuerza(0.14 * van, 2); await C.anima(1.7, k => { F.tubo[n].brillo = k; }); };
    await C.paso('tiradores', async () => {
      await C.zona('torre'); gato.sigue(true); const faltan = () => ['medio', 'bajo', 'alto'].filter(t => !C.partida.hecho('farolillo', t)), di = () => C.rumbo([null, 'Falta un tirador.', 'Faltan dos tiradores.', 'Despierta el faro: baja los tres tiradores.'][faltan().length]); di();
      C.deCamino([{ tras: 0.6, di: [['ada', 'Está dormido, no roto. Hay tres tiradores, uno por altura.'], ['tuerca', 'El de en medio es el tuyo. No le des vueltas.']] }]);
      C.pistas([[50, () => !C.partida.hecho('farolillo', 'medio') && C.radio([['tuerca', 'En la pared, a la altura del hombro. De latón.']])], [80, () => !C.partida.hecho('farolillo', 'bajo') && C.radio([['ada', 'El pequeño está a sesenta centímetros del suelo. No es para ti.']])], [130, () => !C.partida.hecho('farolillo', 'alto') && C.radio([['vega', 'El grande está a nueve metros. Cuarenta y ocho escalones. Queda a tu izquierda, en el muro.']])], [220, () => C.radio([['ada', `Queda${faltan().length > 1 ? 'n' : ''}: ${faltan().map(t => ({ bajo: 'el pequeño, a sesenta centímetros', medio: 'el tuyo, a la altura del hombro', alto: 'el grande, a nueve metros' })[t]).join('; ')}.`]])]]);
      await C.todo([
        C.parte('medio', async () => { await C.toque({ id: 'medio', en: tir.medio.punto, texto: 'Tirar del tirador', radio: 1.9, tol: 0.42 }); await tira('medio'); await enciende('medio'); }, { hecho: () => dado('medio') }).then(di),
        C.parte('bajo', async () => {
          gato.interes = tir.bajo.punto; await C.toque({ id: 'bajo', en: tir.bajo.punto, texto: 'Pedírselo a Sputnik', radio: 2.2, tol: 0.5, cuando: () => !gato.anda && gato.raiz.position.y < 1 }); gato.interes = null;
          const t = tir.bajo.punto, k = Math.hypot(t.x, t.z), pie = { x: t.x * (k - 0.34) / k, y: 0, z: t.z * (k - 0.34) / k }; await gato.ve(pie); await gato.encara(t, 0.3); await C.vivo(gato.salta({ x: pie.x + t.x * 0.05, y: 0.02, z: pie.z + t.z * 0.05 }, { alto: 0.34, espera: 0.3 })); await tira('bajo', 0.35); gato.sigue(true); C.aparte(() => C.radio([['sputnik', 'Mrrau. «He sido yo. Que conste.»']])); await enciende('bajo');
        }, { hecho: () => dado('bajo') }).then(di),
        C.parte('alto', async () => {
          const t = tir.alto, u = { id: 'alto', en: t.punto, texto: 'Tirar con todo tu peso', radio: 1.8, tol: 0.5, mantener: 0.9, cuando: () => !gato.anda || gato.raiz.position.y > 6 }; let cede = 0;
          const quita = C.vigila(dt => { const va = M._bajado && M.mirando?.id === 'alto'; cede += ((va ? 0.72 : 0) - cede) * (1 - Math.exp(-dt * (va ? 3 : 7))); if (!t.fijo) t.pon(cede); });
          await C.toque(u); S.sonido.golpe({ tipo: 'metal', en: t.punto, fuerza: 0.7, hz: 0.6 });
          C.aparte(() => C.radio([['tuerca', 'Se vuelve a subir. Le falta peso. Poco. Yo diría que 3,8 kilos.'], ['sputnik', 'Mau. «Eso es un dato personal.»']]));
          await C.toque(u); quita(); t.fijo = true; const p = F.peldano(t.peldano), b = { x: p.x, y: p.y, z: p.z }, y0 = t.punto.y - 0.34; if (gato.raiz.position.y < 6) gato.en(F.peldano(t.peldano - 4)); await C.vivo(gato.salta({ x: t.punto.x * 0.93, y: y0, z: t.punto.z * 0.93 }, { alto: 0.3, espera: 0.25 })); S.sonido.golpe({ tipo: 'metal', en: t.punto, fuerza: 0.8, hz: 0.6 });
          await C.anima(0.5, k => { t.pon(0.72 + 0.28 * k); gato.raiz.position.y = y0 - 0.05 * k; }); await C.vivo(gato.salta(b, { alto: 0.1, espera: 0.1 })); gato.sigue(true); await enciende('alto');
        }, { hecho: () => { tir.alto.fijo = true; dado('alto'); } }).then(di),
      ]);
      C.rumbo(null); S.sonido.tono({ hz: 43.65, dura: 6, fuerza: 0.16, ataque: 2 }); C.aparte(() => C.radio([['vega', 'Ha vuelto a zumbar. Es un fa, muy grave. El mismo que se oye en nuestro reactor.']]));
    }, { hecho: () => { tir.alto.fijo = true; for (const t of ['bajo', 'medio', 'alto']) dado(t); }, en: { x: 0.2, y: 0, z: 1.5, yaw: 0 } });

    // 4 · arriba, de espaldas y con la bombilla puesta
    await C.paso('encuentro', async () => {
      eter.fuerza(0.4, 1); C.rumbo('Sube hasta la lámpara.'); C.deCamino([{ cuando: () => S.capitan.pos.y > 10.6, di: [['sonda', '¿Eso son pasos? ¿O es la escalera, que se estira?', { medio: 'desde arriba' }]] }]);
      await C.zona('sala'); await C.cerca('sonda', 2.7, 1.4);
      await C.charla([['sonda', 'No me lo digas. Detrás de mí está oscuro.']], { mira: false });
      const r = await C.elige('sonda', '¿Mucho?', ['Un poco.', 'Menos que antes.', 'Hay un gato.'], { mira: false });
      await C.charla([['sonda', ['Un poco se puede. Un poco lo he hecho más veces.', 'Entonces voy a mirar. Cuando cuente tres. O siete.', 'Un gato no está mal. Traen los ojos ya encendidos.'][r]]], { mira: false }); await C.vivo(sonda.encara(S.capitan.pos, 1.6));
      await C.charla([
        ['sonda', 'Ah. Traes luz propia. Buenas noches. Soy Farolillo.', { gesto: 'saludo' }], ['sonda', 'Vi el faro apagado y me subí. Alguien tenía que hacerlo. De eso hace ya veinticinco ciclos.'],
        ['sonda', 'Ya enciendo yo hasta que vuelvan. Pero la grande no me sale. Son tres notas, y siempre me falla el final.', { gesto: 'no' }],
        () => { S.sonido.campana({ hz: HZ[0], dura: 2, fuerza: 0.1, en: piezas.campanas[0].punto }); }, 0.9, () => { S.sonido.campana({ hz: HZ[1], dura: 2, fuerza: 0.1, en: piezas.campanas[1].punto }); }, 0.9, () => { S.sonido.campana({ hz: HZ[2], dura: 2.4, fuerza: 0.1, en: piezas.campanas[2].punto }); }, 1.2,
        ['ada', 'Es la llamada de los faros: de la campana pequeña a la grande.'], ['sonda', 'Están ahí dentro. Toca tú. Yo te alumbro.', { gesto: 'si' }],
      ]);
    }, { hecho: () => eter.fuerza(0.4, 0.1), en: () => { const p = F.en(F.fin + 0.5, 1.2, H + 0.05); return { x: p.x, y: p.y, z: p.z, mira: sonda }; } });

    // 5 · tres notas y un silencio
    await C.paso('luz', async () => {
      C.rumbo('Toca las tres campanas.'); C.pistas([[40, 'ada', 'Pequeña, mediana y grande. En ese orden.'], [80, 'vega', 'El compás dura 7,3 segundos. Las notas, menos de tres. Lo demás es silencio.'], [130, 'vega', 'El silencio también se toca. Basta con no tocar nada.']]);
      let serie = [], callado = -1, fallos = 0, dijo = false; const L = F.lampara, usos = piezas.campanas.map((q, i) => C.usa({ id: 'campana' + i, en: q.punto, texto: ['Tocar la campana pequeña', 'Tocar la campana mediana', 'Tocar la campana grande'][i], radio: 1.9, tol: 0.26, async hacer() {
        q.k = 1; S.sonido.campana({ hz: q.hz, dura: 3.2, fuerza: 0.17, en: q.punto }); const t = S.tiempo(); if (callado >= 0) { callado = -1; serie = []; fallos++; if (!dijo) { dijo = true; C.aparte(() => C.radio([['sonda', 'Ahí. Ahí es donde siempre me falla. Me da por tocar otra vez, por si no me han oído.']])); } }
        serie = serie.filter(([, a]) => t - a < 9); serie.push([i, t]); const u = serie.slice(-3).map(x => x[0]); if (u.join() === '0,1,2') { callado = 0; serie = []; } else if (serie.length >= 5) { serie = []; fallos++; if (fallos === 2) C.aparte(() => C.radio([['sonda', 'Así suena un cajón de cucharas. También me gusta.']])); }
      } }));
      // en el silencio, la chispa va creciendo; si se toca algo, vuelve a empezar
      const crece = S.luzViva({ x: 0, y: L.y, z: 0, color: '#ffe2b0', fuerza: 0, alcance: 9 }); let zum = null;
      await C.hasta(dt => { if (callado >= 0) { callado += dt; zum ||= zumba(); } else if (zum) { zum.para(); zum = null; } const k = Math.max(0, callado) / 4.6; crece.fuerza += (k * k * 1.7 - crece.fuerza) * (1 - Math.exp(-dt * 5)); return callado >= 4.6; });
      usos.forEach(u => { u.activo = false; }); C.rumbo(null); C.pistas(null); const lejos = piezas.LEJOS;
      // la lámpara grande
      S.sonido.tono({ hz: 87.3, dura: 9, fuerza: 0.2, ataque: 1.4 }); for (let i = 0; i < 3; i++) S.sonido.campana({ hz: HZ[i], dura: 5, fuerza: 0.15, en: { x: 0, y: L.y, z: 0 }, retraso: i * 0.9 }); S.luces.poner('lampara', 1, 4.5); C.aparte(() => C.anima(4.5, k => { piezas.lampara.pon(k); crece.fuerza = 1.7 * (1 - k); })); C.musica(mayor); sonda.gesto('susto'); await C.espera(2.4);
      // y contestan de lejos
      C.aparte(async () => { for (let i = 0; i < lejos.length; i++) { S.sonido.campana({ hz: HZ[i % 3], dura: 4, fuerza: 0.05, alcance: 900 }); C.aparte(async () => { await C.anima(0.7, k => piezas.lejanas.pon(i, { k: 2.1 * k })); await C.anima(1.8, k => piezas.lejanas.pon(i, { k: 2.1 - 1.1 * k })); }); await C.espera(0.55 + (i % 3) * 0.3); } });
      await C.mira({ x: lejos[1].x, y: 26, z: lejos[1].z }, 2.6); await C.espera(2.6);
      await C.radio([['vega', 'Nueve faros. Contestan todos.']]);
    }, { hecho: () => { S.luces.poner('lampara', 1, 0); piezas.lampara.pon(1); piezas.LEJOS.forEach((_, i) => piezas.lejanas.pon(i, { k: 1 })); zumba(); }, en: () => { const p = F.en(F.fin + 1.0, 1.35, H + 0.05); return { x: p.x, y: p.y, z: p.z, mira: piezas.campanas[1].punto }; } });

    // 6 · una luz grande es para quien está lejos
    await C.paso('escalera', async () => {
      const cerca = C.cerca('sonda', 2.9, 1.6); C.rumbo('Habla con Farolillo.'); await cerca; C.rumbo(null);
      await C.charla([['sonda', '…Ah. Ya está encendido.'], 1.4, ['sonda', 'Pues entonces ya estaría. Ya no hago falta.']]);
      const r = await C.elige('sonda', '¿Y ahora qué alumbro yo?', ['Esa luz es para quien está lejos.', 'En la escalera no se ve nada.', 'Casi me mato subiendo.']);
      await C.charla([['sonda', ['¿Y para quien está cerca?', '¿No se ve? Pero si está justo debajo.', '¿Subiendo? ¿A oscuras? ¿Por mí?'][r]], ['sonda', 'Yo. De escalera.', { gesto: 'duda' }], ['sonda', 'Está oscuro ahí dentro.'], ['sputnik', 'Mrrau. «Un momento, no más.»'], ['sonda', 'Ve delante si quieres. Yo voy contando.', { gesto: 'si' }]]);
      C.rumbo('Baja con Farolillo.'); sonda.raiz.userData.choca = false; sonda.mirar(null); const ruta = [F.en(F.sale, 2.3, H + 0.02), F.en(F.sale, 1.6, H + 0.02), F.en(F.sale - 0.5, 1.12, H + 0.02), F.en(F.fin + 0.3, 0.95, H + 0.02)], n0 = ruta.length; for (let j = 71; j >= 0; j--) ruta.push(F.peldano(j)); ruta.push(F.en(F.ang[0] - 0.34, 1.35, 0), F.en(0.62, 1.3, 0)); let van = 0;
      const dice = { 71: 'Voy. Uno.', 57: 'Por dentro es redondo. Nadie me lo había dicho.', 39: 'Si te acercas, lo oscuro se aparta solo. Qué educado.', 21: 'Este escalón cruje. No. Soy yo.', 3: 'Setenta. Setenta y uno.' };
      await C.vivo(sonda.recorre(ruta, { v: 0.82, alPasar(i) { const j = 71 - (i - n0); if (i < n0 || j < 0) return; if (dice[j]) C.aparte(() => C.radio([['sonda', dice[j]]])); const e = piezas.escalones.findIndex(x => x.peldano === j); if (e >= 0) { escalon(e); S.luces.poner('escalera', ++van / 12, 0.7); } } }));
      sonda.raiz.userData.choca = true; await C.radio([['sonda', 'Y setenta y dos. Los conocía de oídas.', { gesto: 'salto' }]]);
    }, { hecho: () => { piezas.escalones.forEach((_, i) => escalon(i, true)); S.luces.poner('escalera', 1, 0); const p = F.en(0.62, 1.3, 0); sonda.en({ x: p.x, y: 0, z: p.z, ry: 0.4 }); }, en: () => { const p = F.en(F.fin + 0.8, 1.3, H + 0.05); return { x: p.x, y: p.y, z: p.z, mira: sonda }; } });

    // 7 · lo que lleva dentro
    await C.paso('tapa', async () => {
      C.rumbo('Baja y habla con Farolillo.'); await C.cerca(sonda, 2.3, 1.2); C.rumbo(null);
      await C.charla([['sonda', 'Mira cuántos escalones. Y todos con su sombra, tan recogida.'], ['sonda', 'Llevo un papel en la espalda desde que salí. No lo he leído. Ahí detrás está oscuro.'], ['sonda', '¿Me lo miras?']]); const c = S.capitan.pos, p = sonda.raiz.position; await C.vivo(sonda.encara({ x: 2 * p.x - c.x, y: 0, z: 2 * p.z - c.z }, 1.2));
      await C.toque({ id: 'tapa', en: { x: p.x, y: 0.42, z: p.z }, texto: 'Abrir la tapa', radio: 2, tol: 0.7 }); S.sonido.golpe({ tipo: 'metal', en: p, fuerza: 0.3, hz: 1.8 }); await C.anima(0.8, k => { sonda.tapa = k; }); await C.espera(0.7); await C.pliegue(); await C.vivo(sonda.encara(S.capitan.pos, 1)); C.aparte(() => C.anima(0.6, k => { sonda.tapa = 1 - k; }));
      await C.charla([['sonda', '¿Y se ha movido alguno?'], 0.6, ['vega', 'En el reactor llevamos una lámpara de faro. Y zarpamos el uno de enero.'], 1.2, ['sonda', '¿Eres tú el faro?', { gesto: 'susto' }], ['tuerca', 'Hmpf. A mí no me mires. Yo solo aprieto los tornillos.'], ['sonda', 'Pues avisé. Avisamos todas. Se ve que el aviso iba despacio.']]);
    }, { en: { x: -0.3, y: 0, z: 1.55, mira: sonda } });

    // 8 · la bombilla
    await C.paso('bombilla', async () => {
      await C.cerca(sonda, 2.6, 1.4); await C.charla([['sonda', 'Toma. Es la vieja. En la escalera hay doce, y ninguna se queja.']]); await C.anima(0.5, k => { sonda.bombilla = 1 - k; }); C.cosas.recuerdo.grupo.visible = true; S.sonido.campana({ hz: 2093, dura: 1, fuerza: 0.06, en: sonda.cara }); sonda.nueva = 1; await C.anima(0.7, k => { sonda.bombilla = k; });
      C.rumbo('Coge la bombilla. Está en el primer escalón.'); C.pistas([[40, 'sputnik', 'Mrrp. «En el escalón. La que brilla. Hay que decírtelo todo.»']]); await C.coge(C.cosas.recuerdo); C.recuerdo(); C.rumbo(null);
      for (let i = 0; i < 3; i++) S.sonido.campana({ hz: HZ[i], dura: 3, fuerza: 0.05, retraso: i * 0.9, alcance: 900 }); await C.espera(2.9);
      await C.charla([['sonda', 'A esta hora me llaman.'], ['sputnik', 'Mrrp. «¿Quién?»'], ['sonda', 'No sé. Yo contesto.', { gesto: 'saludo' }], ['sonda', 'Ya enciendo yo hasta que vuelvan.'], ['sonda', 'Y tú, cuidado con el segundo escalón. Es muy suyo.']]);
    }, { hecho: () => { sonda.nueva = 1; }, en: { x: -0.3, y: 0, z: 1.55, mira: sonda } });
    C.rumbo('Vuelve a la Libélula cuando quieras.'); void viento; void RE; void VENTANA;
  },
  /** Cuando se vuelve de visita. */
  visita(C) {
    const D = ['Hoy han subido cuatro sombras. Las he acompañado a todas.', 'De noche se está bien aquí. Y siempre es de noche.', 'La grande alumbra lejos. Yo, a los pies. Nos repartimos.', '¿Tú también lo has oído? Tres notas. A esta hora.', 'He contado los escalones hacia arriba. También son setenta y dos.'];
    C.usa({ id: 'farolillo', en: C.sonda, texto: 'Hablar con Farolillo', radio: 2.2, tol: 0.5, hacer: (_, n) => C.charla([['sonda', D[n % D.length], { gesto: n % 2 ? 'si' : 'saludo' }]]) });
  },

  // ——— de vuelta ———
  async vuelta(C) {
    await C.charla([
      ['pulcro', '¡Bip! ¡Musgo en las botas! ¡Nueve gramos! ¡Y brilla! ¡Lo he barrido dos veces para verlo!'],
      ['ada', 'El papel lleva un trozo de línea. No casa con ninguna carta del archivo.', { gesto: 'duda' }],
      ['vega', 'Las señales van al compás de nuestro reactor. Las trece. No creo que sea casualidad.'],
      ['sputnik', 'Prrr. «Esa bombilla queda bien ahí. La he puesto yo con la mirada.»'],
    ]);
  },
};
