// 08-duermevela.js · «Cinco minutos más». Umbra: siete cosas que no se sabe si están, alguien que no se levanta, una escalera que en sueños sigue y un mundo que solo se ve de lado.
// Se puede soñar en cualquier momento, por la cama o por la puerta: lo que pasa dormido va aparte de los pasos (`entra`, `escena`, `sale`), y también sirve cuando se vuelve de visita.
import * as THREE from 'three';
import { crearSonda } from '../personajes/sondas.js';
import { ponerGato } from '../personajes/gato.js';
import { tubo } from '../motor/formas.js';
import { crearRecuerdo, RECUERDOS } from '../historia/recuerdos.js';
import { zarpa } from '../sitios/umbra/zarpa.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), nunca = () => new Promise(() => {}), hacia = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
/** Las siete cosas, por el orden de sus fichas, y dónde buscar la que falte. */
const COSAS = ['farola', 'paraguas', 'puerta', 'vaso', 'escalera', 'telefono', 'cama'], DONDE = {
  farola: 'Con la Libélula a la espalda, la farola queda delante, a la derecha.', paraguas: 'Hay un paraguas abierto a la izquierda, pasada la primera duna.', puerta: 'A la derecha hay una puerta roja, de pie. Búscala de reojo.',
  vaso: 'Más allá del paraguas hay un taburete con un vaso encima.', escalera: 'A la izquierda del todo hay tres peldaños blancos.', telefono: 'Al fondo, a la derecha, suena un teléfono. Ve por el oído.', cama: 'Al fondo, en lo hondo, hay una cama. No tiene pérdida.',
};
const NOCHE = { raiz: 98, compas: 14.6, brillo: 420, fuerza: 0.22, densidad: 0.4, acordes: [[-12, 3, 7, 14], [-16, 0, 8, 15], [-17, -2, 7, 10], [-12, 2, 7, 12]] }, SUENO = { raiz: 164.81, compas: 14.6, brillo: 1500, fuerza: 0.32, densidad: 1.5, acordes: [[-12, 4, 11, 16], [-8, 3, 11, 18], [-15, 0, 9, 16], [-10, 2, 9, 14]] }, CORTINAS = { raiz: 146.83, compas: 14.6, brillo: 920, fuerza: 0.42, densidad: 1.1, acordes: [[-12, 4, 7, 14], [-17, 0, 9, 16], [-15, 4, 11, 16], [-10, 2, 7, 14]] };
/** Las tres notas a las que llaman siempre: mi, do y la. Y hacia dónde queda ella cuando duerme: por donde llega el rastro de su manta. */
const TRES = [1318.5, 1046.5, 880], RY = Math.atan2(1.62, 1.40), ARRIBA_ = V(0, 1, 0), GIRO = new THREE.Quaternion();

export const capitulo = {
  id: 'duermevela', n: 8, titulo: 'Cinco minutos más', sonda: 'duermevela', recuerdo: 'duermevela',
  senal: { texto: 'Cinco minutos más.', dial: 0.71 },
  mundo: { nombre: 'Umbra', donde: 'Luna de Izaro · cara oculta', aspecto: { a: '#07050d', b: '#171024', c: '#352a4e', bandas: 0, nubes: 0, mar: 0, hielo: 0, luces: 0, relieve: 0.8, crateres: 14, aire: false } },
  sitio: () => import('../sitios/umbra.js'), luz: new URL('../sitios/umbra.luz.json', import.meta.url).href,

  // ——— a bordo ———
  async pista(C) {
    await C.charla([
      ['ada', 'Duermevela. Ciclo 207. Dormía nueve horas de cada diez y lo apuntaba todo.', { gesto: 'saludo' }],
      ['ada', 'Lo visto y lo soñado. Sin avisar de cuál era cuál.'],
      ['vega', 'Por eso hay dos mundos en el Atlas que nadie ha vuelto a encontrar. Dosel y Mendoria.'],
      ['ada', 'Quiero borrarlos. Pero antes hay que preguntarle.', { gesto: 'duda' }],
      ['vega', 'Duerme en la cara oculta de Umbra. Desde ahí no se ve Izaro, y la radio llega a ratos. Habrá que ir a despertarla.'],
      ['ada', 'Lleva lápiz. Boli no: con boli no se puede dudar.'],
      ['tuerca', 'Hmpf. El gato ya está en la Libélula. Con manta.'],
    ]);
  },
  viaje: { charla: [
    ['vega', 'Umbra refleja tan poca luz que se la reconoce por lo que tapa. Mira dónde faltan estrellas.'],
    ['ada', 'Dicen que era blanca hasta que a alguien se le volcó el tintero. En el archivo no pone a quién.'],
    ['tuerca', 'Un tintero para una luna entera. Hmpf.'],
    ['sputnik', 'Mau. «A mí no me mires.»'],
  ] },

  // ——— lo que el capítulo pone en el sitio ———
  preparar(S, { puntos, piezas }) {
    const p = puntos.sonda, sonda = crearSonda(S, 'duermevela', { en: { x: p.x, y: p.y, z: p.z, ry: RY } }), gato = ponerGato(S, { en: { x: -0.5, y: piezas.alto(-0.5, 8), z: 8, ry: Math.PI } }), recuerdo = crearRecuerdo(S, 'duermevela', { en: { x: p.x, y: p.y, z: p.z, e: 2 }, oculto: true, tam: 0.14, radio: 1.9 });
    sonda.raiz.userData.centro = V(0, 0.45, 0); sonda.antifaz = 0; sonda.tumba = 1; sonda.abierto = 0.12; piezas.brillo.k = 0.12; piezas.sombras.quienes.gato = gato.raiz; piezas.sombras.quienes.sonda = sonda.raiz; piezas.sueno.uVaso.activo = false; let burbuja = null; gato.modelo.root.traverse(o => { if (!burbuja && o.renderOrder === 2) burbuja = o; }); 
    // la manta va en su propio hueso, para que pueda darse la vuelta dentro de ella
    const manta = new THREE.Object3D(), cu = sonda.figura.huesos?.find(h => h.o.name === 'cuerpo'), tela = cu?.partes.filter(q => q[1]?.tipo === 'tela') || []; if (tela.length) { cu.partes = cu.partes.filter(q => !tela.includes(q)); cu.o.add(manta); sonda.figura.huesos.push({ o: manta, partes: tela }); }
    // el antifaz, puesto en el casco: el mismo que luego se coge, con la goma dada de sí
    const q = RECUERDOS.duermevela.partes(S), dentro = new THREE.Matrix4().copy(q[0][2]).invert(), mascara = S.movil(q.filter(x => x[1].color !== '#5a4390').map(([g, m, en]) => [g, m, en ? dentro.clone().multiply(en) : dentro.clone()])), cinta = S.movil([[tubo(Array.from({ length: 44 }, (_, i) => { const a = 0.50 + 5.283 * i / 43; return [Math.sin(a) * 0.1535, 0, Math.cos(a) * 0.1535 - 0.160]; }), 0.0042, { lados: 7, trozos: 90 }), { tipo: 'tela', color: '#5a4390' }]]); mascara.visible = cinta.visible = false; gato.raiz.updateWorldMatrix(true, true);
    const cuello = burbuja?.parent.parent, testa = cuello?.children.find(o => o !== burbuja.parent && !o.isMesh && o.children.length > 5);
    return { sonda, gato, recuerdo, manta, mascara, cinta, dentro, casco: burbuja?.parent, testa, garra: zarpa(gato, 0), relleno: S.luzViva({ x: p.x, y: p.y + 1.1, z: p.z, color: '#fff0dc', fuerza: 0, alcance: 4.5 }) };
  },

  // ——— en Umbra ———
  async jugar(C) {
    const { S, M, hud, sonda, gato, puntos, piezas, cosas } = C, { garra, relleno } = cosas, uGato = M.sitio.R.usables.find(u => u.id === 'gato'), { sueno, sonadas, brillo, dosel, cama, telefono, fichas, alto } = piezas, est = C.estado, dichas = est.dichas ||= {}, capi = S.capitan, ya = p => C.partida.hecho('duermevela', p), NIDO = puntos.sonda, CAMA = puntos.cama;
    const sonando = () => sueno.dentro || sueno.tinta.activa, fuera = () => !sonando() && !sueno.ocupado, listo = () => S.estado.tintero && fuera(), vistas = () => S.estado.vistas.filter(Boolean).length, ve = id => sonadas.de[id].ve > 0.6, junto = (r, h = 2.2) => C.hasta(() => fuera() && !cama.tumbado && Math.hypot(capi.pos.x - sonda.raiz.position.x, capi.pos.z - sonda.raiz.position.z) < r && Math.abs(capi.pos.y - sonda.raiz.position.y) < h);
    /** Lo que llega de la nave no entra en los sueños. Con `si`, cada frase se calla cuando ya no viene a cuento. */
    const radio = (l, siempre = false, si = () => true) => C.radio(l.map(x => Array.isArray(x) ? () => sonando() || !si() ? null : C.decir(x[0], x[1], { espera: false, ...x[2] }) : x), { siempre });
    /** De paso y una sola vez. */
    const suelta = (k, ...l) => { if (dichas[k] || sonando()) return false; dichas[k] = 1; C.guarda(); C.aparte(() => radio(l)); return true; };
    C.musica(NOCHE); gato.sigue(true); dosel.k = est.dosel ? 1 : 0;

    // ——— dormida o despierta ———
    /** En su hondonada, como toque: roncando, a punto de despertar o con el antifaz en la frente. */
    const nido = () => { const d = est.vela && est.alzado; sonda.en({ x: NIDO.x, y: NIDO.y, z: NIDO.z, ry: RY }); sonda.antifaz = d ? 1 : 0; sonda.tumba = d ? 0 : 1; sonda.abierto = d ? 0.62 : 0.12; sonda.mirar(null); brillo.k = est.vela ? 1 : ya('antifaz') ? 0.25 : 0.12; }, ARRIBA = sueno.arriba(-0.60, 0, -0.28), CIMA = sueno.arriba(0, 0, 0.35), VASO = puntos.vasoAlto, MESA = sueno.arriba(0.21, 0.75, -0.47), AFUERA = sueno.arriba(-0.9, 1.4, -4);
    const Q = sonda.quien, lenta = { ritmo: Q.ritmo, voz: { ...Q.voz } }, habla = si => { Q.ritmo = si ? 44 : lenta.ritmo; Object.assign(Q.voz, lenta.voz, si ? { hz: 340, dura: 0.09, cada: 3, baile: 0.7 } : {}); }, lejos = () => ({ ...Q, medio: 'desde arriba', voz: { ...Q.voz, en: null } });
    /** Dormido se le entiende todo. */
    const GATO = { id: 'sputnik-sueno', nombre: 'Sputnik', color: '#b9a6ff', medio: 'en sueños', ritmo: 40, voz: { hz: 300, baile: 0.42, forma: 'triangle', dura: 0.085, fuerza: 0.9, cada: 3, en: gato.raiz.position } }; { const m = gato.modelo, mueve = m.update; m.update = (dt, o = {}) => mueve.call(m, dt, { ...o, hablando: o.hablando || S.quienHabla?.() === GATO }); }
    const PIES = { x: CAMA.x + 0.05, y: CAMA.y + 0.585, z: CAMA.z - 0.60 }, ALMOHADA = { x: CAMA.x, y: 0, z: CAMA.z + 0.9 }, SITIO = (() => { const x = NIDO.x + 0.60, z = NIDO.z - 0.72; return { x, y: alto(x, z), z }; })();

    nido();

    // ——— el gato y la cama ———
    let conElla = false;   // ya se ha llegado a su hondonada: lo que se iba a contar de camino, sobra
    let enCama = false, orden = 0, casa = est.gatoEnNido ? 'nido' : 'capitan';
    const sube = async () => { enCama = true; const o = ++orden, p = gato.pos, d = Math.hypot(p.x - PIES.x, p.z - PIES.z); if (d > 2.2) { const k = 1.7 / d, x = PIES.x + (p.x - PIES.x) * k, z = PIES.z + (p.z - PIES.z) * k; await C.vivo(gato.ve({ x, y: alto(x, z), z }, { v: 3.2 })); } if (o !== orden) return; await C.vivo(gato.salta(PIES, { alto: 0.42, espera: 0.3 })); if (o !== orden) return; await C.vivo(gato.encara(ALMOHADA, 0.4)); if (o === orden) gato.tumba(); };
    const baja = async () => { enCama = false; const o = ++orden, l = capi.pos.x > CAMA.x ? 1 : -1, x = CAMA.x + l * 1.05, z = CAMA.z - 0.45; gato.enPie(); await C.espera(0.4); if (o !== orden) return; await C.vivo(gato.salta({ x, y: alto(x, z), z }, { alto: 0.16, espera: 0.25 })); if (o === orden) gato.sigue(true); };
    const gatoEn = (p, mira, como) => { orden++; gato.sigue(false); gato.en({ x: p.x, y: p.y, z: p.z, ry: hacia(p, mira) }); gato[como](); };

    // ——— soñar ———
    let vez = 0, dormido = false, fase = '', movida = false;
    const TINTA = [[1.2, GATO, 'Estaba en el borde.'], [3.4, 'sonda', 'La tinta de todo el año.'], [7.4, 'sonda', 'No. Espera. Deja que siga.'], [15.6, 'sonda', 'Anda. Si eran blancas.'], [19.2, GATO, 'De nada.'], [23, 'sonda', 'Así se duerme mucho mejor.']], OTRA = [[1.2, GATO, 'Estaba en el borde. Otra vez.'], [5, 'sonda', 'Déjalo. Ya sé cómo acaba.'], [16, 'sonda', 'Blancas. Siguen siendo lo mejor.'], [20, GATO, 'De nada.']];
    const entra = por => { dormido = true; vez++; est.noches = (est.noches || 0) + 1; C.guarda(); if (por === 'puerta') est.puerta = 1; hud.callar(); C.musica(SUENO); fase = 'sube'; if (!est.vela) { movida = true; sonda.en({ x: ARRIBA.x, y: ARRIBA.y, z: ARRIBA.z, ry: hacia(ARRIBA, AFUERA) }); sonda.antifaz = 1; sonda.tumba = 0; sonda.abierto = 1.05; sonda.mirar(AFUERA.x, AFUERA.y, AFUERA.z); habla(true); } if (por === 'cama') { gatoEn(PIES, ALMOHADA, 'sienta'); enCama = true; } const n = vez; C.aparte(() => escena(n, por)); };
    const sale = por => {
      dormido = false; fase = ''; hud.callar(); habla(false); C.musica(NOCHE); const tinta = por === 'tinta' || por === 'ahogo'; if (tinta && !est.vela && !ya('sueno')) { est.vela = 1; C.guarda(); } if (movida) nido(); movida = false;
      if (casa === 'nido') { enCama = false; gatoEn(SITIO, NIDO, 'tumba'); } else if (tinta || por === 'cama') { gatoEn(PIES, ALMOHADA, 'tumba'); enCama = true; } else if (gato.modo !== 'sigue' || gato.pos.distanceTo(capi.pos) > 4) { const m = capi.mira, l = Math.hypot(m.x, m.z) || 1, x = capi.pos.x - m.x / l * 1.1, z = capi.pos.z - m.z / l * 1.1; enCama = false; orden++; gato.en({ x, y: alto(x, z), z, ry: Math.atan2(m.x, m.z) }).sigue(true); }
    };
    async function escena(n, por) {
      const va = () => n === vez && sonando(), hasta = f => C.hasta(() => !va() || f()).then(() => va() ? 0 : nunca()), di = async (...l) => { for (let x of l) { if (!va()) return NUNCA; if (typeof x === 'function' && !(x = x())) continue; if (typeof x === 'number') await C.espera(x); else await C.decir(x[0], x[1], { espera: false, ...x[2] }); } return va() ? 0 : NUNCA; }, primera = !S.estado.tintero;
      await C.espera(por === 'cama' ? 3.1 : 0.7); if (primera && est.noches < 2 && cama.tumbado) C.mira({ x: PIES.x, y: PIES.y + 0.34, z: PIES.z }, 1.7); if (est.vela) { fase = 'sola'; return di([GATO, 'Arriba no hay nadie. Está despierta. Qué poca seriedad.']); }
      const y0 = puntos.escalera.y, a = k => capi.pos.y > y0 + (CIMA.y - y0) * k; C.aparte(() => primera && est.noches < 2 ? di([GATO, 'Buenas noches, capitán. Aquí no hace falta traductor.'], 0.4, () => a(0.8) ? null : [lejos(), '¡Sube! La escalera está entera. La acabo de terminar.'], 0.3, () => a(0.25) ? null : [GATO, por === 'cama' ? 'Te sigo. O te espero arriba.' : 'Por la puerta. Eso también vale.']) : di([GATO, 'Buenas noches otra vez.'], 0.3, () => a(0.8) ? null : [lejos(), '¡Sube! Le he puesto un peldaño más.'])); await hasta(() => a(0.4)); if (primera) C.aparte(() => di(() => a(0.85) ? null : [lejos(), 'Pisa flojo, que está a lápiz.'])); await hasta(() => a(0.82) || a(0.45) && V().subVectors(gato.pos, S.camara.position).normalize().dot(capi.mira) < 0.25); gatoEn(MESA, VASO, 'sienta'); enCama = false; gato.mira(VASO);
      await hasta(() => a(0.985) && Math.hypot(capi.pos.x - CIMA.x, capi.pos.z - CIMA.z) < 1.05); fase = 'arriba'; C.aparte(() => C.vivo(sonda.encara(capi.pos, 0.9))); gato.mira(null);
      if (primera) await C.charla([[GATO, 'Llevo aquí un rato.'], ['sonda', 'Ya estás aquí. Perdona el lío, estoy trabajando.', { gesto: 'saludo' }], ['sonda', 'Dormida es cuando más me cunde. Hoy llevo dos lunas y media.', { gesto: 'si' }], [GATO, 'Yo superviso.'], ['sonda', 'Me falta ese trozo de cielo. ¿Me acercas la tinta? El vaso. El del mar.', { mira: AFUERA }]]); else await C.charla([['sonda', 'Otra vez tú. Bien. Sujeta al gato.', { gesto: 'saludo' }], [GATO, 'Al gato no hay que sujetarlo.']]);
      fase = 'tinta'; await hasta(() => sueno.tinta.activa); for (const [t, q, x] of primera ? TINTA : OTRA) { await hasta(() => sueno.tinta.t >= t); await di([q, x]); }
    }
    // el vaso: se alarga la mano, y hay quien llega antes
    C.usa({ id: 'tinta', en: V(VASO.x, VASO.y + 0.08, VASO.z), texto: 'Coger la tinta', radio: 2.0, tol: 0.42, atraves: true, cuando: () => fase === 'tinta' && !sueno.tinta.activa && !sueno.ocupado, async hacer() {
      const n = vez, va = () => n === vez && sueno.dentro, o = sueno.fuera, toca = V(VASO.x, VASO.y + 0.085, VASO.z).addScaledVector(o, -0.092), pata = (d, y = 0) => { garra.en.copy(toca).addScaledVector(o, d).y += y; }; fase = 'cae'; gato.mira(VASO); pata(-0.05, 0.05); await C.anima(0.34, k => { garra.k = k; }); await C.anima(0.15, k => { pata(-0.05 + 0.062 * k, 0.05 * (1 - k)); sueno.empuja(0.012 * k * k); }); S.sonido.golpe({ tipo: 'vidrio', en: VASO, fuerza: 0.2 });
      await C.espera(0.22); gato.mira(S.camara); await C.espera(1.0); if (va()) { sueno.derrama(); await C.anima(0.75, k => { pata(0.012 + 0.09 * k, 0.03 * k); }); sonda.mirar(VASO); } await C.anima(0.4, k => { garra.k = 1 - k; }); await C.espera(0.9); gato.mira(null);
    } });
    // el teléfono: se puede coger siempre que se sueñe
    const LLAMA = { id: 'telefono', nombre: 'El teléfono', color: '#8fb4ff', ritmo: 40, voz: null }; C.aparte(async () => { for (;;) { await C.evento('telefono', d => d.paso === 'descuelga'); const n = est.llamadas = (est.llamadas || 0) + 1; C.guarda(); TRES.forEach((hz, i) => S.sonido.campana({ hz, dura: 1.5, fuerza: 0.05, retraso: 0.5 + i * 0.62, eco: 0.5 })); await C.charla([2.9], { mira: false });
      const r = await C.elige(LLAMA, n === 1 ? '(Tres notas. Después, nada. Parece que esperan.)' : '(Las mismas tres notas. Y el mismo rato callado.)', ['¿Diga?', 'Cinco minutos más.', 'Ahora voy.'], { mira: false }); await C.charla([[LLAMA, ['(Tres notas otra vez. Más despacio.)', '(Se ríen bajito. Cuelgan.)', '(Alguien deja el teléfono descolgado. Por si acaso.)'][r]], ...(n === 1 ? [[GATO, 'Llaman todos los días. Nunca preguntan por mí.']] : [])], { mira: false }); telefono.descolgado = false; } });

    // ——— por dónde se va: lo de ahora, en sueños o fuera ———
    let mio = { r: null, p: null }, clave = null; const plan = (r, p = null) => { mio = { r, p }; clave = null; };
    const falta = () => COSAS.filter((_, i) => !S.estado.vistas[i + 1]).map(id => [id, Math.hypot(puntos[id].x - capi.pos.x, puntos[id].z - capi.pos.z)]).sort((a, b) => a[1] - b[1])[0]?.[0];
    const guia = () => {
      const p = C.enPaso, n = vistas(), k = [p, dormido ? fase + vez : '', p === 'repaso' && !dormido ? `${n}${ya('dormida')}` : ''].join(); if (k === clave) return; clave = k;
      if (dormido) { const [r, l] = { sube: ['Sube la escalera.', [[30, GATO, 'La de los tres peldaños. Ahora tiene más.'], [75, GATO, 'Se ve desde todas partes. No es por presumir, pero yo ya he subido.']]], tinta: ['Acércale la tinta a Duermevela.', [[25, GATO, 'Es el vaso del mar. El que está en el borde. Muy en el borde.']]], sola: ['Despierta. Por la puerta o por la cama.', null] }[fase] || [null, null]; C.rumbo(r); return C.pistas(l); }
      if (p !== 'repaso') { C.rumbo(mio.r); return C.pistas(mio.p); }
      if (n < 7) { C.rumbo(n ? `Marca las siete cosas. Van ${n} de 7.` : 'Busca las siete cosas y marca sus fichas.'); const h = () => { const f = falta(); if (f) radio([['vega', DONDE[f]]]); }; return C.pistas([[50, h], [130, h]]); }
      C.rumbo('Sigue el rastro de manta que sale de la cama.'); C.pistas([[45, 'vega', 'El rastro sale de los pies de la cama y va hacia la última duna.'], [100, 'ada', 'Al fondo a la izquierda hay algo que brilla un poco. Muy poco. Está dormida.']]);
    };
    let reloj = 0; C.vigila(dt => {
      const s = sonando(); if (s !== dormido) (s ? entra : sale)(sueno.por); const t = cama.tumbado; if (t && !enCama && !dormido && casa !== 'nido' && gato.modo === 'sigue') sube(); else if (!t && enCama && !sueno.ocupado) baja();
      { const p = sonda.raiz.position, dx = capi.pos.x - p.x, dz = capi.pos.z - p.z, d = Math.hypot(dx, dz) || 1; relleno.fuerza = s ? 0 : Math.max(0.3, (brillo.k - 0.2) * 1.5) * Math.min(1, Math.max(0, (6 - d) / 2)); relleno.x = p.x + dx / d; relleno.z = p.z + dz / d; relleno.y = p.y + 1.15; if (uGato) uGato.activo = fase !== 'cae' && !sueno.tinta.activa; }
      guia(); if ((reloj -= dt) > 0) return; reloj = 0.5; const f = !dormido && C.enPaso === 'repaso' ? falta() : null; gato.interes = f ? { x: puntos[f].x, y: puntos[f].y + 0.8, z: puntos[f].z } : null;
    });
    C.usa({ id: 'aviso', en: fichas[0].en, texto: 'Leer el aviso', radio: 1.8, tol: 0.34, cuando: () => fuera() && ya('aviso'), hacer: () => C.lee({ dibujo: piezas.hojaDe(0), boton: 'Dejar la ficha' }) });
    C.usa({ id: 'despertar', en: sonda, texto: 'Despertar a Duermevela', radio: 2.2, tol: 0.5, cuando: () => fuera() && !S.estado.tintero && ya('dormida'), hacer: (_, n) => C.charla([['sonda', ['Cinco… minutos más.', 'Mmm. Dosel. Cierra la… cortina.'][n % 2]]], { mira: false }) });

    // 1 · la ficha de la entrada
    await C.paso('aviso', async () => {
      plan('Lee el aviso de Duermevela.', [[45, 'vega', 'Hay una ficha en una estaca, delante de la Libélula. Tiene un lápiz.']]); C.deCamino([{ tras: 4.6, cuando: fuera, di: () => radio([['vega', 'Dunas. Y aquí no hay viento que las haga.'], ['ada', 'En su ficha pone: «Estaban así cuando me acosté.»']]) }]);
      await C.loQueSea([C.hasta(listo), (async () => { await C.toque({ id: 'aviso', en: fichas[0].en, texto: 'Leer el aviso', radio: 1.8, tol: 0.34, cuando: fuera }); await C.lee({ dibujo: piezas.hojaDe(0), boton: 'Dejar la ficha' }); })()]);
    });

    // 2 · siete cosas: lo que está hace sombra, y lo que no, se va si se le mira
    await C.paso('repaso', async () => {
      if (!listo()) suelta('lapiz', ['ada', 'Siete. Y no apuntó cuáles.'], ['ada', 'Saca el lápiz. Cada cosa tiene su ficha, con dos casillas.']);
      const cerca = (id, r, k, l, o = {}) => ({ cerca: id, radio: r, alto: 6, tras: 0.7, ...o, cuando: () => fuera() && !dichas[k] && !hud.habla && (!o.cuando || o.cuando()), di: () => { suelta(k, ...l); } }), DE = Object.fromEntries(fichas.filter(f => f.n).map(f => [f.id, f.en]));
      C.deCamino([
        cerca('farola', 9, 'farola', [['tuerca', '¿Una farola? ¿Enchufada a qué?']], { cuando: () => ve('farola') }),
        cerca(DE.paraguas, 3.2, 'paraguas', [['ada', '¿La Biblioteca de Hielo presta paraguas?'], ['vega', 'En Gélida no llueve.'], ['ada', 'Por eso los devuelven secos.']], { tras: 1.2 }),
        cerca('puerta', 5.5, 'puerta', [['tuerca', 'Las bisagras están bien puestas. Hmpf. Lo demás, no sé.']], { cuando: () => ve('puerta') }),
        cerca('vaso', 2.4, 'vaso', [['vega', 'Sin aire y a menos ochenta y cuatro, el agua hierve y se hiela a la vez. Esta no hace ni caso.'], ['pulcro', '¡Bip! ¡Un mar entero en un vaso! ¡Y sin posavasos!']], { tras: 1 }),
        cerca('escalera', 4, 'escalera', [['tuerca', 'Tres peldaños de pino. Falta el resto. O sobra esto.']]),
        cerca('telefono', 13, 'telefono', [['vega', 'Ahí fuera no hay aire. No puede sonar.'], 1.4, ['vega', 'Suena.']], { cuando: () => ve('telefono') }),
        cerca('cama', 4.2, 'cama', [['pulcro', '¡Bip! ¡Cama hecha! ¡Con esquinas! ¡Por fin alguien!'], ['sputnik', 'Prrr. «Esto sí que es serio.»']]),
        cerca('sonda', 9, 'nido', [['vega', 'Está ahí, detrás de la duna. Envuelta en la manta. Con antifaz.'], ['ada', 'Ochocientos ciclos y sigue tapada hasta arriba.']], { cuando: () => !ya('dormida') }),
        { tras: 1.2, cuando: () => fuera() && M.conLinterna && sonadas.lista.some(o => o.p.distanceTo(capi.pos) < 9), di: () => { suelta('linterna', ['tuerca', 'Apaga la linterna. Lo que no está, con luz se nota.']); } },
        { tras: 26, cuando: () => fuera() && vistas() > 0 && !hud.habla, di: () => { suelta('sombra', ['vega', 'El sol está muy bajo. Aquí todo lo que existe hace una sombra larga.']); } },
      ]);
      C.aparte(async () => { if (!dichas.cae) { const d = await C.evento('sonada', d => d.paso === 'cae' && fuera()); suelta('cae', ['vega', 'Se ha deshecho. Aparta la vista y espera un poco.']); await C.evento('sonada', e => e.paso === 'vuelve' && e.id === d.id); suelta('vuelve', ['vega', 'Ha vuelto. A lo débil hay que mirarlo de lado. Con las estrellas pasa igual.']); await C.espera(9); } await C.evento('sonada', d => d.paso === 'vuelve' && fuera()); suelta('reojo', ['sputnik', 'Mrrp. «Yo nunca miro de frente. Por eso lo veo todo.»']); });
      C.aparte(async () => { for (;;) { const d = await C.evento('ficha'); if (d.marca) suelta('marca', ['ada', 'A lápiz, que se pueda borrar.']); else suelta('blanco', ['ada', 'En blanco también vale. Es la casilla que más cuesta.']); } });
      await C.loQueSea([C.hasta(listo), C.todo([
        C.parte('fichas', async () => { await C.hasta(() => vistas() >= 7 && fuera()); if (!ya('dormida')) suelta('siete', ['vega', 'Las siete. Falta quien las apuntó. De la cama sale un rastro, como de arrastrar una manta.']); }),
        C.parte('dormida', async () => { await C.toque({ id: 'despertar', en: sonda, texto: 'Despertar a Duermevela', radio: 2.2, tol: 0.5, cuando: () => fuera() && !S.estado.tintero }); await C.charla([['sonda', 'Cinco minutos.'], 0.4, ['ada', 'Cinco minutos desde el ciclo 207. Van ochocientos diecinueve ciclos.'], ['sputnik', 'Mrrau. «Qué nivel.»'], ['vega', 'Si ella no sale, habrá que entrar. Hay una cama hecha.']], { mira: false }); }),
      ])]);
    }, { hecho: () => { if (!S.estado.tintero && vistas() < 5) for (const f of fichas) if (f.n) piezas.ponFicha(f, S.estado.marcas[f.n] || 0, true); }, en: { x: 0.35, y: alto(0.35, 3.6), z: 3.6, yaw: 0 } });

    // 3 · dormirse, o cruzar la puerta. Lo que pasa allí va arriba, en `escena`
    await C.paso('sueno', async () => {
      if (!S.estado.tintero) plan('Túmbate en la cama. Solo cinco minutos.', [[45, 'vega', 'La cama está en lo hondo, al fondo. Quédate quieto un momento cuando te tumbes.'], [110, 'sputnik', 'Mrrau. «Hay que cerrar los ojos. Lo demás viene solo.»']]); await C.hasta(listo); plan(null); await C.espera(0.6);
      C.aparte(() => radio([['vega', 'Ya. Cinco minutos justos. No has dicho nada en todo el rato.'], ['vega', 'El vaso está volcado. Antes no.'], ['sputnik', 'Mau. «Ya estaba así.»'], ['vega', 'Y detrás de la última duna hay una luz. Dorada. Antes tampoco.']], true, () => !conElla));
    }, { hecho: () => { S.estado.tintero = true; sueno.vaso.volcado(true); if (!ya('antifaz')) est.vela = 1; nido(); }, en: { x: CAMA.x - 2.1, y: alto(CAMA.x - 2.1, CAMA.z + 2.2), z: CAMA.z + 2.2, yaw: -0.76 } });

    // 4 · despierta, más o menos
    const DELANTE = { x: NIDO.x + 1.62, y: alto(NIDO.x + 1.62, NIDO.z + 1.40), z: NIDO.z + 1.40, yaw: Math.atan2(1.62, 1.40) }, alSitio = async () => { casa = 'nido'; est.gatoEnNido = 1; enCama = false; const o = ++orden; await C.vivo(gato.ve(SITIO, { v: 1.6 })); if (o !== orden) return; await C.vivo(gato.encara(capi.pos, 0.5)); if (o === orden) gato.sienta(); };
    await C.paso('encuentro', async () => {
      plan('Sigue el rastro de la manta.', [[50, 'vega', 'Sale de los pies de la cama y acaba detrás de la última duna.'], [110, 'vega', 'La luz dorada, al fondo a la izquierda. Es ahí.']]); await junto(2.5); conElla = true; hud.callar(); plan(null); C.aparte(alSitio); S.sonido.golpe({ tipo: 'tela', en: sonda.raiz.position, fuerza: 0.4 }); C.aparte(() => C.vivo(sonda.encara(capi.pos, 1.6)));
      await C.charla([async () => { await C.anima(1.8, k => { sonda.antifaz = k; sonda.tumba = 1 - k; sonda.abierto = 0.12 + 0.5 * k * k; }); est.alzado = 1; C.guarda(); }, 0.6, ['sonda', 'Cinco minutos. Ya está. Ya me he… buenas.', { gesto: 'saludo' }]]);
      const r = await C.elige('sonda', 'Te he visto. ¿O te he soñado?', ['Me has visto.', 'Me has soñado.', 'Un poco de cada.']); est.quien = r; await C.charla([['sonda', ['Visto, entonces. Lo apunto en la hoja de… las cosas.', 'Pues me has salido muy bien. Hasta con… botas.', 'De esas es de las que más tengo.'][r]], ['sonda', 'Había un gato. Hablaba la mar de bien.', { mira: gato }], ['sputnik', 'Mau. «Sería otro.»'], ['sonda', 'Eras tú el del vaso.', { mira: gato }], ['sputnik', 'Mrrau. «Estaba en el borde.»'], ['sonda', 'Antes aquí era todo blanco. No había quien… cerrara la lente. Así está mejor.', { gesto: 'si' }]]);
      plan('Enséñale el repaso a Duermevela.'); await C.toque({ id: 'hoja', en: sonda, texto: 'Enseñarle el repaso', radio: 3.6, tol: 0.6, cuando: fuera }); plan(null); const m = S.estado.marcas, n = m.slice(1).filter(Boolean).length; await C.lee({ dibujo: piezas.hojaRepaso(m), boton: 'Enseñárselo' });
      const d = [m[3] === 1 && (est.puerta ? 'La puerta, vista. Claro. Has pasado por… sí. Eso cuenta.' : 'La puerta, vista. Pues yo llamé, y no… estaba yo.'), m[6] === 1 && (est.llamadas ? 'El teléfono, visto. Entonces lo cogiste tú.' : 'El teléfono, visto. Pues era para… no sé quién.'), m[1] === 1 && 'La farola, vista. Alumbraba muy bien para… no estar.', m[2] === 2 && 'El paraguas, soñado. Díselo a la… Biblioteca.', m[5] === 2 && 'La escalera, soñada. Del cuarto peldaño para arriba, sí.', m[7] === 2 && 'La cama, soñada. Con razón me pasé al… suelo.', m[1] === 2 && m[2] === 1 && 'Farola, soñada. Paraguas, visto. Qué raro. Coincidimos.'].filter(Boolean).slice(0, 2);
      await C.charla([['sonda', n >= 7 ? 'Las siete. Yo nunca he pasado de… cuatro.' : n ? `${n === 6 ? 'Queda una' : `Quedan ${['', '', 'dos', 'tres', 'cuatro', 'cinco', 'seis'][7 - n]}`} en blanco. A mí me quedaban… más.` : 'En blanco. Entera. Así tenía yo la… mía.', { gesto: 'susto' }], ...d.map(x => ['sonda', x]), ...(n ? [['sonda', ['Y el vaso, en blanco. Eso. Justo eso.', 'El vaso, visto. Qué seguridad. Da gusto.', 'El vaso, soñado. Y eso que manchó.'][m[4] || 0]]] : []), ['sonda', 'A lápiz, ¿no? Bien. El boli no sabe… dudar.', { gesto: 'si' }], ['ada', 'Eso digo yo siempre.']]);
    }, { hecho: () => { est.alzado = est.vela ? 1 : 0; nido(); if (!ya('antifaz') && casa === 'nido') gatoEn(SITIO, DELANTE, 'sienta'); }, en: { x: CAMA.x - 2.1, y: alto(CAMA.x - 2.1, CAMA.z + 1.4), z: CAMA.z + 1.4, yaw: -0.76 } });

    // 5 · un mundo que se ve de lado
    const CIELO = V().copy(dosel.dir).multiplyScalar(40).add(NIDO), alCielo = () => { C.aparte(() => C.vivo(sonda.encara(CIELO, 1.5))); };
    await C.paso('dosel', async () => {
      await junto(3.6); await C.charla([['pulcro', '¡Bip! ¡Han pasado cuatro minutos y doce segundos!'], ['sonda', 'Me sobran… cinco.'], ['ada', 'Falta lo mío. Dosel y Mendoria. Nadie ha vuelto a encontrarlos. ¿Los viste?'], ['sonda', 'Uno lo soñé. Del otro no me… ¿cuál era el otro?', { gesto: 'duda' }], ['ada', 'Entonces los borro hoy.'], () => { alCielo(); dosel.visto = 0; dosel.k = 1; }, 0.5, ['sonda', 'Ven. Dosel se ve desde aquí. Mira ahí… No. Un poco al lado.', { mira: CIELO }]]);
      sonda.mirar(CIELO); plan('Mira al cielo, un poco al lado.', [[16, 'vega', 'Elige una estrella cerca de donde mira ella. Lo débil sale por el rabillo del ojo.'], [45, 'sonda', 'Ahí. Encima de la duna. Pero sin… mirar.'], [80, 'vega', 'Mira al horizonte, a la derecha de Duermevela, y espera. Está justo encima.']]); let ya2 = false; C.aparte(async () => { await C.evento('dosel', d => d.paso === 'cae' && fuera()); if (!ya2) C.decir('sonda', 'De frente no. Se le corre la… cortina.', { espera: false }); });
      await C.hasta(() => fuera() && dosel.visto > 3.4 && dosel.ve > 0.7); ya2 = true; est.dosel = 1; C.guarda(); plan(null); C.musica(CORTINAS); TRES.forEach((hz, i) => S.sonido.campana({ hz: hz / 2, dura: 3.4, fuerza: 0.05, retraso: i * 0.5, eco: 1 })); await C.espera(1.6);
      const r = await C.elige('ada', '¿Y bien? ¿Qué se ve?', ['Cortinas. De lluvia.', 'Una cama para un planeta.', 'Si lo miro, se va.'], { mira: false }); est.dosel = r + 1; C.aparte(() => C.vivo(sonda.encara(capi.pos, 1.2)));
      await C.charla([['ada', ['Cortinas de lluvia. Eso no estaba en la ficha.', 'Eso no sé cómo se pone en una ficha.', 'Pues no lo mires. Cuéntamelo.'][r]], ['sonda', 'No los borréis. El soñado me quedó… mejor.'], 0.5, ['ada', 'No los borro. Les pongo una nota. A lápiz: «Vistos con los ojos cerrados.»'], ['sonda', 'Precioso. Eso lo quiero en mi… almohada.', { gesto: 'salto' }]]);
    }, { hecho: () => { dosel.k = 1; C.musica(CORTINAS); }, en: DELANTE });

    // 6 · lo que lleva detrás
    await C.paso('tapa', async () => {
      await junto(3.2); await C.charla([['sonda', 'Detrás llevo una tapa. Da golpecitos cuando me doy la… vuelta.']]); const c = capi.pos, p = sonda.raiz.position; plan('Abre la tapa de Duermevela.'); const y0 = sonda.raiz.rotation.y, manta = cosas.manta; let quieta = true; C.vigila(() => { if (quieta) manta.rotation.y = y0 - sonda.raiz.rotation.y; }); await C.vivo(sonda.encara({ x: 2 * p.x - c.x, y: 0, z: 2 * p.z - c.z }, 1.4));
      await C.toque({ id: 'tapa', en: { x: p.x, y: p.y + 0.28, z: p.z }, texto: 'Abrir la tapa', radio: 2.4, tol: 0.7, cuando: fuera }); plan(null); S.sonido.golpe({ tipo: 'metal', en: p, fuerza: 0.3, hz: 1.9 }); await C.anima(0.8, k => { sonda.tapa = k; }); await C.espera(0.7); await C.pliegue(); await C.vivo(sonda.encara(capi.pos, 1.2)); quieta = false; { const g = Math.atan2(Math.sin(manta.rotation.y), Math.cos(manta.rotation.y)); C.aparte(() => C.anima(0.6, k => { sonda.tapa = 1 - k; manta.rotation.y = g * (1 - k); })); }
      await C.charla([['sonda', 'Quien escribió eso sabe lo que… importa.', { gesto: 'si' }], ['sonda', 'Y en la tapa pone que avise si se mueve un faro. Avisé. Creo que… despierta.'], ['vega', 'Avisaste. Por eso hemos venido.']]);
    }, { en: DELANTE });

    // 7 · talla gato
    /** Dónde va el antifaz: sobre el cristal del casco, delante de los ojos. */
    const { mascara, cinta, casco, testa, recuerdo } = cosas, g = recuerdo.grupo, ZX = V(), YX = V(), XX = V(), CX = V(), eg = V(), pg = V(), qg = new THREE.Quaternion(), mg = new THREE.Matrix4(), TAM = 1.6, puesto = () => { casco.updateWorldMatrix(true, false); testa.updateWorldMatrix(true, false); CX.setFromMatrixPosition(casco.matrixWorld); testa.localToWorld(ZX.set(0, 0.004, 0.07)).sub(CX).normalize(); YX.set(0, 1, 0).transformDirection(testa.matrixWorld); ZX.addScaledVector(YX, 0.34).normalize(); XX.crossVectors(YX, ZX).normalize(); YX.crossVectors(ZX, XX); qg.setFromRotationMatrix(mg.makeBasis(XX, YX, ZX)); pg.copy(CX).addScaledVector(ZX, 0.160); };
    const lleva = (p, q, k = 1) => { mascara.position.copy(p); mascara.quaternion.copy(q); mascara.scale.setScalar(1 + (TAM - 1) * k); cinta.position.copy(p); cinta.quaternion.copy(q); cinta.scale.set(0.62 + 0.38 * k, 1, 0.5 + 0.5 * k); };
    await C.paso('antifaz', async () => {
      await junto(3.2); if (casa !== 'nido') C.aparte(alSitio); let sigue = true; gato.mira(S.camara);
      await C.charla([['sonda', 'Toma. Me hice otro, de repuesto. Me salió… pequeño.', { mira: gato }], async () => {
        const a = V(0, 0.42, 0.34).applyMatrix4(sonda.raiz.matrixWorld), q0 = sonda.raiz.quaternion.clone(), p = V(), q = new THREE.Quaternion(); recuerdo.usar.activo = false; mascara.visible = cinta.visible = true; await C.anima(1.5, k => { puesto(); p.lerpVectors(a, pg, k); p.y += Math.sin(Math.PI * k) * 0.5; q.slerpQuaternions(q0, qg, k).multiply(GIRO.setFromAxisAngle(ARRIBA_, (1 - k) * 6.283)); lleva(p, q, k); });
        S.sonido.golpe({ tipo: 'tela', en: pg, fuerza: 0.5 }); recuerdo.usar.cuando = () => !recuerdo.enMano && !recuerdo.llevado; C.vigila(() => { if (!sigue) return; const libre = !recuerdo.enMano && !recuerdo.llevado; mascara.visible = cinta.visible = libre; if (recuerdo.llevado) return; g.visible = !libre; if (!libre) return; puesto(); lleva(pg, qg); mg.compose(pg, qg, eg.setScalar(TAM)).multiply(cosas.dentro).decompose(g.position, g.quaternion, g.scale); }); }, 0.6, ['sputnik', 'Mrrp. «Es mi talla.»']]);
      await C.charla([['sonda', '¿Cuánto duermes?', { mira: gato }], ['sputnik', 'Mrrp. «Ocho.»'], ['sonda', '¿Horas?', { mira: gato }], ['sputnik', 'Mau. «De cada nueve.»'], ['sonda', 'Casi me… alcanzas.', { mira: gato, gesto: 'si' }]]);
      plan('Coge el antifaz.', [[25, 'ada', 'Lo tiene puesto el gato. Con tacto.']]); recuerdo.usar.activo = true; await C.coge(recuerdo); sigue = false; mascara.visible = cinta.visible = false; C.recuerdo(); plan(null); C.aparte(() => radio([['sputnik', 'Mau. «Lo estaba usando.»']], true)); await C.espera(1.4);
      await C.charla([['sonda', 'A esta hora llaman. Contesto y me dejan otro… rato.', { mira: CIELO }], () => { TRES.forEach((hz, i) => S.sonido.campana({ hz, dura: 2.2, fuerza: 0.06, retraso: i * 0.62, en: sonda.cara, eco: 0.4 })); }, 3.4, ['sonda', 'Cinco minutos más.', { gesto: 'si' }], async () => { S.sonido.golpe({ tipo: 'tela', en: sonda.cara, fuerza: 0.35 }); C.aparte(() => C.vivo(sonda.encara({ x: NIDO.x + Math.sin(RY), z: NIDO.z + Math.cos(RY) }, 2.6))); await C.anima(2.6, k => { sonda.antifaz = 1 - k; sonda.tumba = k; sonda.abierto = 0.62 - 0.5 * k; brillo.k = 1 - 0.75 * k; }); est.vela = est.alzado = 0; C.guarda(); }, 0.5, () => { gato.mira(null); gato.tumba(); }, 0.6, ['sputnik', 'Prrr. «Yo también.»']], { mira: false });
    }, { hecho: () => { est.vela = est.alzado = 0; nido(); casa = 'capitan'; est.gatoEnNido = 0; gato.sigue(true); }, en: DELANTE });
    plan('Vuelve a la Libélula cuando quieras.'); if (!C.partida.fin('duermevela')) capitulo.visita(C);
    if (casa === 'nido') C.aparte(async () => { await C.hasta(() => fuera() && Math.hypot(capi.pos.x - NIDO.x, capi.pos.z - NIDO.z) > 10); await radio([['vega', 'El gato no viene.'], ['sputnik', 'Mau. «Cinco minutos.»']], true); const L = puntos.libelula, x = L.x + 2.4, z = L.z - 1.2; await C.hasta(() => fuera() && Math.hypot(capi.pos.x - L.x, capi.pos.z - L.z) < 15); casa = 'capitan'; est.gatoEnNido = 0; C.guarda(); gatoEn({ x, y: alto(x, z), z }, { x: 0, z: -10 }, 'lava'); await C.cerca(gato, 5); await radio([['sputnik', 'Mrrp. «Has tardado.»']], true); gato.sigue(true); });
  },
  /** Cuando se vuelve de visita, o al rato de haberse dormido otra vez. Despertarla, no se despierta. */
  visita(C) {
    const D = ['Cinco minutos.', 'Dosel hoy tenía visita. Erais vosotros. Creo.', 'He soñado que me despertaba. Qué… susto.', 'La farola se ha fundido. Bueno, me he despertado… yo.', 'Dile al gato que le guardo el… sitio.'], { sueno } = C.piezas;
    C.usa({ id: 'duermevela', en: C.sonda, texto: 'Hablar con Duermevela', radio: 2.4, tol: 0.5, cuando: () => !sueno.dentro && !sueno.tinta.activa && !sueno.ocupado, hacer: (_, n) => C.charla([['sonda', D[n % D.length]]], { mira: false }) });
  },

  // ——— de vuelta ———
  async vuelta(C) {
    await C.charla([
      ['ada', 'Dosel y Mendoria se quedan. A lápiz. He puesto: «Vistos con los ojos cerrados.»', { gesto: 'si' }],
      ['pulcro', '¡Bip! ¡Huellas negras por todo el pasillo! ¡De cuatro patas! ¡Es tinta!'],
      ['sputnik', 'Mau. «Ya estaban.»'],
      ['vega', 'Desde aquí Umbra solo se nota en que faltan estrellas. Hoy he contado cuántas tapa.'],
    ]);
  },
};
