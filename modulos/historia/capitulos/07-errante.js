// 07-errante.js · «¿Esto ya lo había visto?». Errante: un fuego que enciende quien llega el último, un cuento al que le falta la segunda frase, unas rodadas que no van a ninguna parte, quince faroles en fila y una brújula que da vueltas.
import * as THREE from 'three';
import { crearSonda } from '../personajes/sondas.js';
import { ponerGato } from '../personajes/gato.js';
import { crearRecuerdo } from '../historia/recuerdos.js';
import { crearMaravillas } from '../../ciudades/caravana/maravillas.js';
import { crearTeatro } from '../../ciudades/caravana/teatro.js';
import { crearFarol, crearRodada, caminoDe, GARABATO, HUELLA } from '../../ciudades/caravana/atrezo.js';
import { crearMarcha } from '../../ciudades/caravana/rueda.js';
import { cerca as copia } from '../../ciudades/caravana/noche.js';
import { LADO, VENTANA, enRumbo } from '../../ciudades/caravana/plano.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI = Math.PI, TAU = PI * 2, lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), suave = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); }, vuelta = a => Math.atan2(Math.sin(a), Math.cos(a)), hip = (x, z) => Math.hypot(x, z);
/** Hacia dónde mira el capitán si mira de `a` a `b`, y hacia dónde mira quien tiene la cara en +Z. */
const mirada = (a, b) => Math.atan2(a.x - b.x, a.z - b.z), cara = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
/** Un número como lo dice Vega: con letras. */
const enLetras = n => { const U = 'cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiún veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve'.split(' '), D = ' . . treinta cuarenta cincuenta sesenta setenta ochenta noventa'.split(' '), c = n % 100, u = c % 10; return `${n < 100 ? '' : n === 100 ? 'cien' : n < 200 ? 'ciento ' : 'doscientos '}${!c ? '' : c === 1 ? 'un' : c < 30 ? U[c] : D[c / 10 | 0] + (u ? ' y ' + (u === 1 ? 'un' : U[u]) : '')}`.trim(); };

/** Quien cuenta algo aquí lo hace con la papada, con las manos y sin prisa. */
const voz = (id, nombre, color, hz, ritmo = 36) => ({ id: 'caravana-' + id, nombre, color, ritmo, voz: { hz, baile: 0.9, forma: 'triangle', dura: 0.10, cada: 3, fuerza: 0.7, eco: 0.1 } });
const QUIEN = { haceMucho: voz('haceMucho', 'Hace Mucho', '#e6a23c', 138, 30), erase: voz('erase', 'Érase', '#f0a03c', 168), resulta: voz('resulta', 'Resulta', '#e8c23c', 190, 40), mientras: voz('mientras', 'Mientras', '#6fb0d8', 176, 34), yEntonces: voz('yEntonces', 'Y Entonces', '#f0d040', 330, 44), colorin: voz('colorin', 'Colorín', '#ffb45c', 182), colorado: voz('colorado', 'Colorado', '#ff8a5c', 150, 30) };
const CORRO = ['haceMucho', 'erase', 'resulta', 'mientras', 'yEntonces'];

/** Lo que puede salir a que le dé el aire. `corro`: a qué distancia se paran los faroles alrededor. */
const CUENTOS = [
  { id: 'ballena', corro: 24, frase: '…la adelantó una ballena.', pide: 'Una ballena. ¿Por dónde?', dice: 'Por debajo. Las ballenas adelantan siempre por debajo.', gato: 'Mau. «Es más grande que yo. Por poco.»' },
  { id: 'naranjo', corro: 9.6, frase: '…se paró a oler un naranjo.', pide: 'Un naranjo. ¿Dónde?', dice: 'Donde menos falta hacía. Por eso olía tanto.', gato: 'Mau. «Huele a siesta.»' },
  { id: 'desayuno', corro: 12, frase: '…todavía estaba desayunando.', pide: '¿Todavía?', dice: 'Las tostadas buenas no tienen hora.', gato: 'Mau. «Alguien se ha dejado la leche.»' },
];
/** Sitios llanos entre dunas, lejos del campamento. */
const LLANOS = [[99, 117], [-117, 87], [69, -132], [-81, -99], [12, -144], [-117, 60], [-51, -135], [120, -75], [-12, 117], [-81, 129], [-126, -78], [-141, 36], [135, 84]];
const ORIENTE = V(VENTANA[0], 0, VENTANA[2]).normalize();

const NOCHE = { raiz: 73.42, acordes: [[0, 7, 10, 15], [3, 10, 14, 19], [-2, 5, 10, 14], [5, 8, 12, 17]], compas: 10.5, densidad: 0.32, brillo: 560, fuerza: 0.42 };
const ASOMBRO = { raiz: 87.31, acordes: [[0, 7, 12, 16], [5, 9, 12, 19], [-3, 4, 9, 16], [-5, 7, 11, 14]], compas: 12.5, densidad: 0.55, brillo: 640, fuerza: 0.46 };
const PRECIOSO = { raiz: 98, acordes: [[0, 4, 9, 14], [5, 9, 14, 16], [-2, 5, 9, 14], [2, 9, 14, 17]], compas: 8.4, densidad: 0.8, brillo: 760, fuerza: 0.42 };

/** El rumbo que trazó Vega, en su papel cuadriculado. */
function garabato() {
  const c = document.createElement('canvas'), W = c.width = 760, A = c.height = 520, g = c.getContext('2d'), az = (() => { let s = 7; return () => (s = s * 16807 % 2147483647) / 2147483647; })(); g.fillStyle = '#efe9f6'; g.fillRect(0, 0, W, A);
  g.lineWidth = 1; for (let i = 0; i <= W / 20; i++) { g.strokeStyle = i % 5 ? '#d3c8ea' : '#b9a9dd'; g.beginPath(); g.moveTo(i * 20 + 0.5, 0); g.lineTo(i * 20 + 0.5, A); g.stroke(); } for (let i = 0; i <= A / 20; i++) { g.strokeStyle = i % 5 ? '#d3c8ea' : '#b9a9dd'; g.beginPath(); g.moveTo(0, i * 20 + 0.5); g.lineTo(W, i * 20 + 0.5); g.stroke(); }
  const p = GARABATO.map(([x, y]) => [W / 2 + x * W * 0.37, A / 2 - y * A * 0.34]), raya = (dx, dy, color, ancho, tr) => { g.strokeStyle = color; g.lineWidth = ancho; g.lineCap = g.lineJoin = 'round'; g.setLineDash(tr); g.beginPath(); p.forEach(([x, y], i) => { const a = x + dx + 0.7 * Math.sin(i * 0.9), b = y + dy + 0.7 * Math.cos(i * 1.3); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.stroke(); g.setLineDash([]); };
  raya(9, -7, 'rgba(120,96,170,0.20)', 1.6, []); raya(-6, 8, 'rgba(120,96,170,0.14)', 1.6, []); raya(0, 0, '#4a2f86', 3.2, []);
  g.fillStyle = '#b0305e'; for (const [i, t, x, y] of [[0, 'sale', -44, 26], [p.length - 1, 'llega (?)', 8, -14]]) { g.beginPath(); g.arc(p[i][0], p[i][1], 6.5, 0, 7); g.fill(); g.font = 'italic 600 19px "Exo 2", system-ui, sans-serif'; g.fillText(t, p[i][0] + x, p[i][1] + y); }
  g.save(); g.translate(W - 62, 66); g.strokeStyle = '#4a2f86'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 27, 0, 7); g.stroke(); g.fillStyle = '#4a2f86'; g.beginPath(); g.moveTo(0, -34); g.lineTo(7, 0); g.lineTo(0, 9); g.lineTo(-7, 0); g.fill(); g.font = '600 15px "Exo 2", system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('N', 0, -41); g.restore();
  // las notas de Vega, cada una en el hueco más cercano que no pise la línea
  const topes = [...p, ...[0, 14, 28, 42].map(d => [p[0][0] - 44 + d, p[0][1] + 20]), ...[0, 20, 40, 60, 80].map(d => [p.at(-1)[0] + 8 + d, p.at(-1)[1] - 20])], libre = (x, y, w) => Math.min(...topes.map(([q, r]) => Math.hypot(Math.max(x - q, 0, q - x - w), Math.max(y - 13 - r, 0, r - y))));
  g.fillStyle = 'rgba(74,47,134,0.8)'; g.font = 'italic 500 18px "Exo 2", system-ui, sans-serif'; g.textAlign = 'left'; [['59°', 0.2], ['212°', 0.42], ['¿212°?', 0.52], ['8°', 0.7], ['no', 0.86]].forEach(([t, k]) => {
    const [px, py] = p[Math.floor(k * p.length)], w = g.measureText(t).width; let q = [px + 12, py - 9], mejor = 0; for (const R of [26, 36, 48, 62]) { for (let i = 0; i < 24; i++) { const x = px + Math.cos(i * TAU / 24) * R - w / 2, y = py + Math.sin(i * TAU / 24) * R + 6, l = Math.min(14, libre(x, y, w)); if (l > mejor + 0.5) { mejor = l; q = [x, y]; } } if (mejor > 9) break; }
    topes.push(q, [q[0] + w / 2, q[1] - 6], [q[0] + w, q[1]]); g.save(); g.translate(q[0], q[1]); g.rotate((az() - 0.5) * 0.2); g.fillText(t, 0, 0); g.restore(); }); return c;
}

export const capitulo = {
  id: 'errante', n: 7, titulo: '¿Esto ya lo había visto?', sonda: 'errante', recuerdo: 'errante',
  senal: { texto: '¿Esto ya lo había visto? Da igual. Precioso.', dial: 0.5 },
  mundo: { nombre: 'El campamento de la Caravana', donde: 'Dunas · Duna Violeta', aspecto: { a: '#2c1846', b: '#7d4a9c', c: '#e2b3cf', bandas: 0.25, nubes: 0.12, mar: 0, luces: 0, relieve: 0.35, aire: '#d6a8ff' } },
  sitio: () => import('../../ciudades/caravana.js'), luz: new URL('../../ciudades/caravana.luz.json', import.meta.url).href,

  // ——— a bordo ———
  async pista(C) {
    await C.charla([
      ['ada', 'Errante. Ciclo 206. Ha descubierto más mundos que ninguna.', { gesto: 'saludo' }],
      ['ada', 'Ni uno a propósito.'],
      ['vega', 'He trazado su rumbo tres veces.'],
      ['vega', 'No suelo enseñar esto.', { gesto: 'duda' }],
      () => { C.S.sonido.golpe({ tipo: 'tela', fuerza: 0.4 }); },
    ]);
    await C.lee({ titulo: 'Rumbo a Errante', texto: 'Tercer intento. Los otros dos eran peores.', firma: 'Vega', boton: 'Devolvérselo', dibujo: garabato() });
    await C.charla([
      ['tuerca', 'Hmpf. Eso lo hace mi soldador cuando se cae.'],
      ['ada', 'La Caravana de Duna Violeta dice que pasa mucho por allí. Siempre por casualidad.'],
      ['vega', 'Sé dónde está el campamento. Hoy.'],
    ]);
  },
  viaje: {
    charla: [
      ['vega', 'Duna Violeta. Las dunas cambian de sitio cada noche. El mapa lleva tres versiones hoy.'],
      ['ada', 'Esto era un mar. Se cansó de subir y bajar, y un día se quedó a medias.'],
      ['tuerca', 'Arena. En los filtros, en las juntas y en el café. Por el norte hay un atajo.'],
      ['vega', 'Tuerca. Esa palabra.'],
      ['sputnik', 'Mau. «Un arenero. Por fin uno de mi talla.»'],
    ],
    visita: [['vega', 'Rumbo al campamento. No sé dónde está hoy.'], ['tuerca', 'Hmpf. ¿Por el norte?'], ['vega', 'Por el norte.']],
  },

  // ——— lo que el capítulo pone en el sitio ———
  preparar(S, { piezas }) {
    const { alto, arena } = piezas, cap = S.capitan, sonda = crearSonda(S, 'errante', { en: { x: 40, y: alto(40, 60), z: 60, ry: 0 } }), gato = ponerGato(S, { en: { x: 2.4, y: 0, z: 26.4, ry: PI } }), recuerdo = crearRecuerdo(S, 'errante', { en: { x: 0, y: -40, z: 0, e: 1.7 }, oculto: true, tam: 0.10, radio: 2.3, texto: 'Coger la brújula', textoLlevar: 'Llevártela a bordo', textoDejar: 'Dejarla en la arena' });
    const W = crearMaravillas(S, { arena, alto, cuerpos: piezas.cuerpos }), T = crearTeatro(S, piezas.teatro), farol = crearFarol(S), rodada = crearRodada(arena), marcha = crearMarcha(S, { sonda, alto, rodada }), camino = caminoDe(); sonda.visible = false; T.libre = true;   // hasta que empiece el cuento, la sábana es de la rueda de papel
    // su rumbo de hoy, ya hecho: las dos rodadas de cerca y el dibujo entero de lejos
    { const r = crearRodada(arena); for (const [x, z] of camino.todo) r.paso(x, z, 0.75); arena.rastro([camino.todo.map(([x, z]) => [x, z, 0.75, 0.9])]); arena.sube(); }
    // su sombra y la del gato
    piezas.cuerpos.push(() => sonda.visible ? { x: marcha.x, y: sonda.raiz.position.y + 0.24, z: marcha.z, r: 0.21, x2: marcha.x, y2: sonda.raiz.position.y + 0.80, z2: marcha.z, r2: 0.12 } : null, () => { if (!gato.visible) return null; const p = gato.pos, y = gato.raiz.rotation.y, s = Math.sin(y) * 0.15, c = Math.cos(y) * 0.15; return { x: p.x - s, y: p.y + 0.14, z: p.z - c, r: 0.08, x2: p.x + s, y2: p.y + 0.17, z2: p.z + c, r2: 0.085 }; });
    // las sombras del teatro: cada una con su varilla y su pulso
    const papel = Object.fromEntries(T.figuras.map(f => [f.n, { x: 0, y: 1, giro: 0, tam: 1, k: 0, borroso: 0.2, vuelta: 1 }])); let t = 0;
    // lo que se queda clavado en la arena se mira siempre en su copia más cercana
    const clavado = { p: null, x: 0, z: 0, pon(p, ry = 0) { clavado.p = { ...p, ry }; clavado.x = 1e9; } };
    S.cada(dt => {
      t += dt; W.actualizar(dt); if (!T.libre) T.figuras.forEach((f, i) => { const e = papel[f.n], q = f.vara ? 1 : 0.15; f.x = e.x + 0.013 * q * Math.sin(t * 1.7 + i * 2); f.y = e.y + 0.016 * q * Math.sin(t * 2.1 + i); f.giro = e.giro + 0.022 * q * Math.sin(t * 1.3 + i * 1.7); f.tam = e.tam; f.k = e.k; f.borroso = e.borroso; f.vuelta = e.vuelta; }); if (!T.libre) T.actualizar();
      if (clavado.p) { const x = copia(clavado.p.x, cap.pos.x), z = copia(clavado.p.z, cap.pos.z); if (x !== clavado.x || z !== clavado.z) { clavado.x = x; clavado.z = z; farol.clava(x, alto(x, z), z, clavado.p.ry); } } farol.actualizar(dt);
    });
    piezas.guion(true); return { sonda, gato, recuerdo, W, T, papel, farol, clavado, rodada, marcha, camino };
  },

  // ——— entre las dunas ———
  async jugar(C) {
    const { S, M, sonda, gato, piezas, cosas } = C, est = C.estado, ya = p => C.partida.hecho('errante', p), { alto, gente, faroles: F, hoguera, ocaso } = piezas, { W, papel, farol, clavado, marcha, recuerdo } = cosas, cap = S.capitan, son = S.sonido;
    const cuerpo = id => id === 'colorado' ? F.ultimo.figura : gente[id], ojos = V(), q0 = new THREE.Quaternion(), casa = () => hip(cap.pos.x, cap.pos.z);
    /** Alguien de aquí dice algo: mira a quien escucha, mueve la boca y las manos. */
    const dice = (id, texto, { g = null, ...o } = {}) => [() => { const a = cuerpo(id), q = QUIEN[id]; a.mira(true); a.habla(0.6 + texto.length / q.ritmo); if (g) a.gesto(g); q.voz.en = a.punto; }, [QUIEN[id], texto, o]];
    const pregunta = (id, texto, op, { g = null, ...o } = {}) => { const a = cuerpo(id), q = QUIEN[id]; a.mira(true); a.habla(0.6 + texto.length / q.ritmo); if (g) a.gesto(g); q.voz.en = a.punto; return C.elige(q, texto, op, { mira: false, ...o }); };
    const callan = (...l) => (l.length ? l : [...CORRO, 'colorin', 'colorado']).forEach(id => { const a = cuerpo(id); a.mira(null); a.gesto(a.reposo ?? null); });
    const habla = l => C.charla(l, { mira: false }), punto = (x, z, h = 0) => ({ x, y: alto(x, z) + h, z });
    /** Si un punto cae dentro de lo que se ve. Sin mirar qué hay en medio. */
    const seVe = (p, h = 0.5, m = 0.08) => { const c = M.camara; ojos.set(p.x, (p.y ?? alto(p.x, p.z)) + h, p.z).sub(c.position).applyQuaternion(q0.copy(c.quaternion).invert()); if (ojos.z > -0.1) return false; const a = Math.tan(c.fov * PI / 360), x = ojos.x / -ojos.z / (a * c.aspect), y = ojos.y / -ojos.z / a; return Math.abs(x) < 1 + m && Math.abs(y) < 1 + m; };
    /** Si se puede rodar por ahí: que lo que haya bajo ese punto sea arena. */
    const llano = (x, z) => { const y = alto(x, z), s = S.sueloEn(x, y + 1.3, z, 2.2); return !s || s.d === undefined || y + 1.3 - s.d < y + 0.16; };
    [...CORRO, 'colorin'].forEach(id => { gente[id].callado = true; }); gato.sigue(true); const ANDA = [M.capitan.andar, M.capitan.correr], paso = (a, c) => { M.capitan.andar = a; M.capitan.correr = c; }; S.alAcabar(() => paso(...ANDA));

    // lo que salió del cuento, y lo que se puede hacer a su lado
    const cuento = () => CUENTOS[est.cuento ?? 1], w = () => W[cuento().id], palo = () => clavado.p ? [{ x: clavado.p.x, z: clavado.p.z, r: 0.62, alto: true }] : [], fijos = () => [...w().estorbos(), ...palo()]; marcha.evita = () => [...fijos(), { x: cap.pos.x, z: cap.pos.z, r: 0.95 }, gato.visible && { x: gato.pos.x, z: gato.pos.z, r: 0.58 }];
    /** Lo cerca que pasa de algo quien va de un punto a otro. */
    const roce = (a, b, o) => { const ox = copia(o.x, a.x), oz = copia(o.z, a.z), bx = copia(b.x, a.x), bz = copia(b.z, a.z), dx = bx - a.x, dz = bz - a.z, t = lim(((ox - a.x) * dx + (oz - a.z) * dz) / (dx * dx + dz * dz || 1)); return hip(a.x + dx * t - ox, a.z + dz * t - oz); };
    /** Si se puede ir rodando de uno a otro sin rodear nada, y si desde uno se ve el otro sin nada grande en medio. */
    const limpio = (a, b) => fijos().every(o => roce(a, b, o) > o.r + 0.05), seVen = (a, b) => fijos().every(o => o.r < 1 && !o.alto || roce(a, b, o) > (o.alto ? 0.5 : o.r - 0.2)), cabe = (q, m = 0.15) => fijos().every(o => hip(copia(o.x, q.x) - q.x, copia(o.z, q.z) - q.z) > o.r + m);
    let tocado = 0, listo = false;
    const alLado = () => {
      if (listo) return; listo = true; const a = new THREE.Object3D(), m = new THREE.Object3D(), c = new THREE.Object3D(), pone = () => { const s = w().sitio(); a.position.set(s.en.x, s.en.y, s.en.z); m.position.set(s.mira.x, s.mira.y, s.mira.z); c.position.set(s.toca.x, s.toca.y, s.toca.z); for (const o of [a, m, c]) o.updateMatrixWorld(true); }; pone(); let x = w().puesto.x, z = w().puesto.z;
      S.cada(() => { const p = w().puesto; if (p.x !== x || p.z !== z) { x = p.x; z = p.z; pone(); } }); S.asiento({ id: 'errante-sitio', en: a, mira: m, texto: 'Sentarse un rato', radio: 2.2 }); S.usar({ id: 'errante-toca', en: c, texto: w().sitio().texto, radio: 2.6, tol: 0.5, atraves: true, cuando: () => !cap.sentado || cuento().id !== 'ballena', hacer() { w().toca(); tocado++; } });
    };
    /** Dónde se habla con ella: delante de lo que haya salido, con sitio para los dos. */
    const delante = () => { const p = est.puesto, s = Math.sin(p.ry), c = Math.cos(p.ry), d = w().radio * (est.cuento === 0 ? 0.62 : est.cuento === 2 ? 0.92 : 1.0) + 1.2; let x = p.x + s * d, z = p.z + c * d; const f = est.farol; if (f) { const q = hip(copia(f.x, x) - x, copia(f.z, z) - z); if (q < 1.6) { const l = (copia(f.x, x) - x) * c - (copia(f.z, z) - z) * s > 0 ? -1 : 1; x += c * l * 2; z -= s * l * 2; } } return { x, z, s, c }; };
    const yo = () => { const d = delante(), x = d.x + d.s * 2.7, z = d.z + d.c * 2.7, k = copia(x, 0) - x, j = copia(z, 0) - z; return { ...punto(x + k, z + j, 0.02), yaw: Math.atan2(d.s, d.c) }; }, ella = () => { const d = delante(); sonda.visible = true; marcha.en({ x: copia(d.x, cap.pos.x), z: copia(d.z, cap.pos.z), ry: Math.atan2(d.s, d.c) }); };

    // 1 · en el corro falta alguien
    await C.paso('corro', async () => {
      C.rumbo('Acércate al corro.'); C.pistas([[60, 'vega', 'Todo recto desde la Libélula. Están sentados alrededor de una hoguera apagada.']]);
      C.deCamino([{ tras: 3.2, di: [['vega', 'Aquí pesas un catorce por ciento menos. Sputnik también, aunque no quiera oírlo.']] }, { cerca: { x: 0.5, z: 15 }, radio: 5.5, di: [['ada', 'Doce casas. Mañana estarán en otro sitio. Ellos también.']] }]);
      await C.cerca({ x: 0, y: 0, z: 0 }, 6.6, 3); C.rumbo(null); ['haceMucho', 'erase', 'resulta', 'mientras'].forEach((id, i) => { gente[id].mira(true); C.aparte(async () => { await C.espera(0.15 + 0.2 * i); gente[id].saluda(); }); }); await C.espera(0.7);
      await habla([...dice('haceMucho', 'Ya está. Ha llegado quien faltaba.', { g: 'abre' }), ['vega', 'Aquí se saluda con un cuento. Ponen la primera frase y tú, la segunda.']]);
      const r = await pregunta('haceMucho', 'Érase un sitio vacío junto al fuego.', ['Y alguien que venía con hambre.', 'Y un gato que ya estaba sentado.', 'Y no estaba vacío: estaba guardado.'], { g: 'grande' });
      gente.haceMucho.papada(1, 2); await habla([...dice('haceMucho', ['Con hambre. Buen principio. Hay sopa.', 'El gato. Siempre hay uno.', 'Guardado. Ese me lo quedo.'][r], { g: 'pecho' }), r === 1 && ['sputnik', 'Mau. «Era yo.»']]); callan('haceMucho');
      await habla([
        ['vega', 'Buscamos a una sonda. Se llama Errante.'], ...dice('resulta', '¿La que da vueltas? Pasa mucho. Siempre por casualidad.', { g: 'arco' }), ...dice('mientras', 'Hoy ha pasado dos veces. La segunda nos preguntó si era la primera.', { g: 'abre' }),
        ['vega', '¿Y hacia dónde iba?'], ...dice('haceMucho', 'Eso se cuenta con fuego. Y el fuego lo enciende quien llega el último.', { g: 'senala' }), ...dice('yEntonces', 'Te toca. A mí no me ha tocado nunca.', { g: 'chico' }),
      ]); callan();
    });

    // 2 · la hoguera, y con ella la noche
    let ocaso1 = null;
    await C.paso('hoguera', async () => {
      C.rumbo('Enciende la hoguera.'); C.pistas([[25, 'tuerca', 'Mantén la mano ahí, en la leña. Hmpf. Que no muerde.']]);
      await C.toque({ id: 'hoguera', en: { x: 0, y: 0.62, z: 0 }, texto: 'Encender la hoguera', radio: 2.6, tol: 0.5, mantener: 1.1, atraves: true }); C.rumbo(null); C.pistas(null);
      C.aparte(() => piezas.enciende({ seg: 26 })); await C.espera(3.4); ocaso1 = C.radio([...dice('erase', 'Violante se va a dormir. Ya se puede contar.', { g: 'arco' }), 1.2, ['vega', 'Se está poniendo en veintiséis segundos.'], ['ada', 'Estaba esperando al fuego. Es de buena educación.'], () => callan()]);
    }, { hecho: () => { hoguera.enciende(0); ocaso.pon(1); }, en: { x: 0.6, y: 0, z: 5.6, yaw: 0.1 } });

    // 3 · un cuento al que le falta la segunda frase
    /** Una sombra del teatro va a otra postura. */
    const va = (n, a, seg = 1.3) => { const e = papel[n], de = {}; for (const k in a) de[k] = e[k]; return C.anima(seg, t => { for (const k in a) e[k] = de[k] + (a[k] - de[k]) * t; }); }, pon = (n, a) => Object.assign(papel[n], a), ap = (...l) => () => { for (const [n, a, seg, esp = 0] of l) C.aparte(async () => { if (esp) await C.espera(esp); await va(n, a, seg); }); }, seVan = (seg = 1.4) => { for (const n in papel) if (papel[n].k > 0.01) C.aparte(() => va(n, { k: 0, borroso: 1 }, seg)); };
    const ESCENA = [
      () => { pon('ballena', { x: -1.75, y: 0.50, tam: 1.15, k: 0, vuelta: 1, giro: 0.25 }); ap(['nave', { x: 0.15, y: 1.62, giro: 0.02 }, 1.6], ['ballena', { k: 1 }, 0.5], ['ballena', { x: -0.45, y: 0.92, giro: 0.12 }, 2.4, 0.1], ['ballena', { x: 0.75, y: 0.86, giro: -0.10 }, 2.6, 2.6], ['estrella', { k: 0 }, 0.8])(); },
      () => { pon('naranjo', { x: 0.62, y: -0.15, tam: 0.9, k: 0, giro: 0.06 }); ap(['naranjo', { k: 1 }, 0.4], ['naranjo', { y: 0.86, giro: 0, tam: 1.15 }, 2.4], ['nave', { x: -0.42, y: 1.22, giro: -0.10 }, 2.2, 0.9], ['nave', { x: -0.28, giro: 0.03 }, 1.6, 3.4], ['estrella', { k: 0 }, 0.8])(); },
      () => { pon('tostada', { x: 0.72, y: 0.35, tam: 0.62, k: 0, giro: 0.5 }); pon('taza', { x: 0.02, y: 0.62, tam: 0.72, k: 0 }); ap(['nave', { x: -0.62, y: 1.52, tam: 0.72 }, 1.4], ['taza', { k: 1, y: 0.70 }, 0.9, 0.3], ['tostada', { k: 1 }, 0.2, 1.3], ['tostada', { y: 1.55, giro: -0.25 }, 0.45, 1.4], ['tostada', { y: 1.02, giro: 0.08 }, 0.6, 1.9], ['estrella', { k: 0 }, 0.8])(); },
    ];
    const sentado = () => cap.sentado && hip(M.camara.position.x, M.camara.position.z) < 4;
    await C.paso('cuento', async () => {
      if (!sentado()) { C.rumbo('Siéntate en un cojín libre.'); C.pistas([[24, () => C.radio([...dice('erase', 'Hay tres cojines sin nadie. Son los de quien llega.', { g: 'senala' }), () => callan('erase')])]]); await C.hasta(sentado); } C.rumbo(null); C.pistas(null); if (ocaso1) await C.vivo(ocaso1); cosas.T.libre = false; await C.espera(1.4);
      pon('dunas', { x: 0, y: 0.45, tam: 3.7, borroso: 0.35 }); pon('nave', { x: -1.5, y: 1.42, tam: 0.82, giro: 0.05, k: 0, borroso: 0.2 }); pon('capitan', { x: 0.72, y: 0.45, tam: 0.62, k: 0 }); pon('estrella', { x: 0.95, y: 1.82, tam: 0.34, k: 0 });
      await habla([
        ...dice('erase', 'Érase una nave que no tenía prisa.', { g: 'grande' }), ap(['dunas', { k: 0.85 }, 1.6], ['nave', { k: 1 }, 0.7, 0.4], ['nave', { x: -0.42 }, 3.6, 0.4]), 1.3, ...dice('haceMucho', 'Era lila. O lo parecía desde aquí.', { g: 'pecho' }), ap(['estrella', { k: 0.8 }, 1.4]),
        ap(['capitan', { k: 1, y: 0.80 }, 1.2, 0.2]), ...dice('resulta', 'Resulta que dentro iba una persona. Y un gato que mandaba más.', { g: 'chico' }), 0.5, ap(['capitan', { k: 0, y: 0.45 }, 1.0], ['nave', { x: 0.12, y: 1.5 }, 3]), ...dice('mientras', 'Y mientras iba, no llegaba. Que es lo bonito de ir.', { g: 'arco' }),
      ]); callan('haceMucho', 'resulta', 'mientras');
      est.cuento = await pregunta('erase', 'Y una noche…', CUENTOS.map(c => c.frase), { g: 'abre' }); C.guarda(); const c = cuento(); CORRO.forEach(id => gente[id].papada(1, 2.2)); hoguera.atiza(1.2); ESCENA[est.cuento](); son.campana({ hz: 523.3, dura: 3, fuerza: 0.08, en: C.puntos.teatro }); son.campana({ hz: 784, dura: 3, fuerza: 0.06, en: C.puntos.teatro, retraso: 0.3 }); await C.espera(2.6);
      await habla([...dice('mientras', c.pide, { g: 'arco' }), ...dice('erase', c.dice, { g: 'calla' }), 0.5, ...dice('yEntonces', '¿Y entonces?', { g: 'abre' }), ...dice('erase', 'Entonces, ya está contado. Lo contado sale a que le dé el aire. Si te lo cruzas, saluda.', { g: 'grande' })]); seVan(2.2); callan(); C.aparte(async () => { await C.espera(3.4); cosas.T.libre = true; }); await C.espera(1.3);
      gato.ve([{ x: 1.9, y: 0, z: 3.6 }, { x: 4.4, y: 0, z: 4.5 }], { v: 1.3 }).then(() => { gato.encara({ x: 6.4, z: 3.0 }, 0.6); gato.sienta(); gato.mira({ x: 6.2, y: 0, z: 3.1 }); });
      await habla([['vega', 'Muy bonito. ¿Y Errante? ¿Hacia dónde se fue?'], () => { CORRO.forEach((id, i) => { const a = gente[id]; a.mira(null); C.aparte(async () => { await C.espera(0.1 + 0.17 * i); a.gesto('senala'); }); }); }, 1.7, ['vega', 'Eso son cinco rumbos.'], ...dice('mientras', 'Es que ha pasado por los cinco.', { g: 'abre' }), 0.4, ['sputnik', 'Mau. «Huellas. Dos. Redondas. No son mías.»']]); callan();
    }, { hecho: () => { est.cuento ??= 1; }, en: { x: 0.9, y: 0, z: 5.2, yaw: 0.17 } });

    // 4 · quien busca, vuelve
    const alSalir = { x: 12, z: -27, yaw: -0.07 }; let enFila = false; const forma = () => { if (!enFila) { enFila = true; F.pon(alSalir); F.marcha = 0; } }, filaALaVista = () => F.some(f => f.d < 130 && seVe(f.pos, 1, 0.1));
    await C.paso('huellas', async () => {
      C.rumbo('Sigue las rodadas.');
      C.aparte(async () => { await C.hasta(() => { const d = hip(gato.pos.x - cap.pos.x, gato.pos.z - cap.pos.z); return !cap.sentado && (d < 3.2 || d > 11); }); if (gato.modo !== 'sigue') gato.sigue(true); });
      const T = cosas.camino.todo.filter((_, i) => i % 12 === 0), lejosDe = () => { let m = 1e9; for (const [x, z] of T) m = Math.min(m, hip(copia(x, cap.pos.x) - cap.pos.x, copia(z, cap.pos.z) - cap.pos.z)); return m; }, fin = cosas.camino.vuelve[24], D = 60, si = (f, q, t) => () => { if (f()) C.radio([[q, t]]); };
      C.pistas([[40, si(() => casa() < 14, 'sputnik', 'Mrrp. «Aquí. Donde estoy mirando.»')], [95, si(() => casa() < 34, 'ada', 'Salen del campamento por el este. Dos surcos en paralelo. Casi siempre.')], [280, si(() => lejosDe() > 12, 'vega', 'Si las habéis perdido, da lo mismo. Seguid recto.')]]);
      C.deCamino([
        { cerca: { x: 25, z: 9.5 }, radio: 8, alto: D, di: [['tuerca', 'Dos ruedas y una ruedecilla. A la de atrás le falta aceite. Se ve en el surco. Hmpf.']] },
        { cerca: { x: 70, z: 21.5 }, radio: 11, alto: D, di: [['vega', 'Un momento.'], 1.1, ['ada', 'Es tu rumbo. El tercer intento.'], 1.3, ['vega', 'Entonces estaba bien.'], ['tuerca', 'Estaba mal. Y es ese. Las dos cosas.']] },
        { cerca: { x: HUELLA.centro[0], z: HUELLA.centro[1] }, radio: 17, alto: D, tras: 3, di: [['ada', 'Aquí ha dado once vueltas. Luego ha seguido como si nada.'], ['tuerca', 'Yo doy más para aparcar.']] },
        { cerca: { x: copia(fin[0], 0), z: copia(fin[1], 0) }, radio: 15, alto: D, di: async () => { piezas.pifia.pasa(60); await C.espera(2.5); await C.radio([['ada', 'Esa de ahí arriba es Pifia. No pasa nunca cuando debe.']], { siempre: false }); } },
        { cerca: { x: -92, z: 26 }, radio: 24, alto: D, di: [['sputnik', 'Mrrau. «Ese humo lo conozco. Lleva sopa.»']] },
        { cuando: () => casa() > 62 && lejosDe() > 24, tras: 4, di: [['vega', 'Por aquí no hay rodadas. Por aquí no hay nada.'], ['tuerca', 'Hmpf. Pues es bonito.']] },
      ]);
      // cuánto se ha andado de verdad, sin contar los saltos de un borde a otro
      let ax = cap.pos.x, az = cap.pos.z, dx = 0, dz = 0, lejos = 0; await C.hasta(() => { const x = cap.pos.x, z = cap.pos.z; dx += x - ax - LADO * Math.round((x - ax) / LADO); dz += z - az - LADO * Math.round((z - az) / LADO); ax = x; az = z; const r = casa(); lejos = Math.max(lejos, r); if (lejos > 85 && !enFila && r > 60 && !filaALaVista()) forma(); return lejos > 85 && r < 24; });
      C.rumbo(null); C.pistas(null); C.deCamino(null); const nx = Math.round(dx / LADO), nz = Math.round(dz / LADO), n = Math.abs(nx) + Math.abs(nz), hacia = nx > 0 ? 'este' : nx < 0 ? 'oeste' : nz > 0 ? 'sur' : 'norte'; await C.espera(0.6);
      await habla(n === 1 ? [['vega', `Habéis ido al ${hacia}. Todo el rato al ${hacia}. Doscientos ochenta y ocho metros.`], 0.9, ['vega', 'Y estáis en la hoguera.'], 0.5, ['tuerca', 'Un planeta de 288 metros. Hmpf. Me cabe en el hangar.'], ['ada', 'El Atlas le da 5600 kilómetros.'], ['vega', 'De noche, no.']]
        : [['vega', n ? 'Habéis salido por un lado y habéis entrado por el otro. Varias veces.' : 'Habéis vuelto por donde habíais ido.'], ['ada', 'He mirado si había otra manera. Son 288 metros por cualquier lado. Todos acaban en la hoguera.'], ['tuerca', 'Un planeta de 288 metros. Hmpf. Me cabe en el hangar.'], ['vega', 'De noche, por lo visto, sí.']]);
      C.rumbo('Acércate al corro.'); await C.cerca({ x: 0, y: 0, z: 0 }, 7.2, 3); C.rumbo(null);
      await habla([...dice('haceMucho', 'De noche, quien busca vuelve aquí. Colorín sabe otra manera. Está al norte.', { g: 'senala' })]); callan('haceMucho'); if (!enFila) { let t = 0; await C.hasta(dt => (t += dt) > 6 || !filaALaVista()); forma(); }
    }, { en: { x: 4.6, y: 0, z: 4.9, yaw: -PI / 2 } });

    // 5 · sigue los faroles sin adelantarlos
    const SUYO = { x: 7.0, z: -20.1 }, camina = { v: 0, metros: 0, fase: 'sale', giro: 0.2, c: null, R: 12, s: 1 }, hueco = () => { const u = F.ultimo.pos; return hip(u.x - cap.pos.x, u.z - cap.pos.z); };
    /** Un recado va de farol en farol: del primero al último (1) o al revés (−1). */
    const recado = async s => { await C.anima(2.1, k => { for (const f of F) { const u = s > 0 ? f.i / 14 : 1 - f.i / 14; f.luz = camina.luz * (1 + 1.5 * Math.exp(-(((k * 1.16 - 0.08 - u) / 0.075) ** 2))); } }, k => k); for (const f of F) f.luz = camina.luz; }; camina.luz = 1;
    const guia = (dt, cab) => {
      const L = camina, d = hueco(); let vq = M.enCharla || L.fase === 'para' ? 0 : lim((9.4 - d) * 0.55, 0, 2.5); L.v += (vq - L.v) * Math.min(1, dt * 2.2); if (L.v < 0.02 && !vq) L.v = 0; L.metros += L.v * dt; let yaw = M.capitan.yaw, giro = L.giro; const hx = copia(cab.x, 0), hz = copia(cab.z, 0), r = hip(hx, hz);
      if (L.c) { const x = cab.x - copia(L.c.x, cab.x), z = cab.z - copia(L.c.z, cab.z), e = hip(x, z) || 1, a = Math.atan(0.28 * (e - L.R)), k = Math.cos(a), q = Math.sin(a), ux = x / e, uz = z / e; if (!L.dentro && e < L.R + 6) L.dentro = true; yaw = Math.atan2(-(uz * L.s * k - ux * q), -(-ux * L.s * k - uz * q)); giro = 0.75; }
      else { const f = Math.atan2(-hx, -hz), k = suave(108, 80, r); yaw = M.capitan.yaw; if (k > 0) yaw = cab.yaw + vuelta(yaw - cab.yaw) * (1 - k) + vuelta(f - cab.yaw) * k; }
      return { yaw, v: L.v, giro };
    };
    const plantado = () => { const p = est.farol; clavado.pon(p, p.ry); }, quedo = () => { const m = w(); m.pon(est.puesto); m.ya(); alLado(); };
    if (!ya('fila')) { clavado.pon(SUYO, 0.5); if (ya('huellas')) forma(); }
    await C.paso('fila', async () => {
      const co = gente.colorin; C.rumbo('Habla con Colorín, al norte del corro.'); C.pistas([[35, 'vega', 'Al norte, donde acaban las casas. Hay alguien con un farol.']]); await C.cerca(co.punto, 4.2, 4); C.rumbo(null); C.pistas(null); co.saluda();
      await habla(dice('colorin', 'Has salido a buscarla y has vuelto aquí. Buscando, siempre se vuelve.', { g: 'abre' })); const r = await pregunta('colorin', '¿Quieres probar lo otro?', ['¿Qué es lo otro?', '¿Duele?', 'Llevo toda la vida haciéndolo.'], { g: 'calla' });
      await habla([
        ...dice('colorin', ['Perderse.', 'Solo a quien lleva mapa.', 'Entonces tú lo haces y yo lo cuento.'][r], { g: ['grande', 'chico', 'pecho'][r] }), ['vega', 'Perderse no es un método.'], ...dice('colorin', 'No. Es una costumbre.', { g: 'arco' }), ['vega', '¿Puedo al menos apuntar por dónde vais?'], ...dice('colorin', 'Si lo apuntas, ya no se pierden.', { g: 'calla' }), 0.9, ['vega', 'Guardo el lápiz.'],
        ...dice('colorin', 'Coge ese farol. Síguelos sin adelantarlos. El último de la fila es quien conoce el camino.', { g: 'senala' }),
      ]); C.rumbo('Coge el farol de Colorín.');
      await C.toque({ id: 'farol', en: { ...punto(SUYO.x, SUYO.z), y: alto(SUYO.x, SUYO.z) + 0.85 }, texto: 'Coger el farol', radio: 2.4, tol: 0.5, atraves: true }); clavado.p = null; farol.saca(); son.golpe({ tipo: 'madera', fuerza: 0.3, hz: 1.4 }); callan('colorin'); C.musica({ ...NOCHE, densidad: 0.22 });
      paso(2.0, 2.6); C.rumbo('Sigue los faroles sin adelantarlos.'); F.guia = guia; F.marcha = 1; const L = camina, anda = m => { const a = L.metros + m; return C.hasta(() => L.metros > a); };
      // si se queda muy atrás, la fila da la vuelta y lo encuentra
      let sola = 0, dichas = 0; const vigila = C.vigila(dt => { if (L.c || M.enCharla) return; sola = hueco() > 55 && casa() > 40 ? sola + dt : 0; if (sola > 5 && !filaALaVista()) { sola = 0; const y = M.capitan.yaw; F.pon({ x: cap.pos.x + Math.sin(y) * 9, z: cap.pos.z + Math.cos(y) * 9, yaw: y + PI }); F.marcha = 1; F.guia = guia; if (!dichas++) C.radio(dice('colorado', 'Te habías ido delante. Hemos dado la vuelta para seguir detrás de ti.')); } });
      await anda(20); await recado(1); await C.radio([...dice('colorado', 'Dice el primero que cuidado con la luna.'), 1.4, ...dice('colorado', 'O con la duna. Viene de lejos.')]);
      const q = await pregunta('colorado', '¿Le digo algo de tu parte?', ['Que si falta mucho.', 'Que vamos bien.', 'Que quién conoce el camino.']); C.aparte(() => recado(-1)); await C.radio(dice('colorado', 'Ahí va.')); callan('colorado'); await anda(11);
      await recado(1); await C.radio(dice('colorado', ['Han contado. Dicen que no falta nadie.', 'Dicen que ellos también.', 'Dicen que tú.'][q])); callan('colorado'); await anda(17);
      await recado(1); await C.radio([...dice('colorado', 'Ahora preguntan que por dónde.'), ['vega', '¿No lo sabía el último de la fila?'], 0.5, ...dice('colorado', 'Sí.'), 1, ...dice('colorado', 'El último eres tú.'), 1.8, ...dice('colorado', 'Vamos hacia donde miras. Llevamos así un buen rato.'), ['vega', 'Entonces nadie sabe adónde vamos.'], ...dice('colorado', 'Eso. A eso se le llama perderse.')]); callan('colorado');
      C.rumbo('Mira hacia cualquier sitio. Ellos van.'); L.giro = 0.34; await anda(16);
      // el llano que más a mano les pilla, y el corro de faroles alrededor
      const u = F.cabeza, c = cuento(), fx = -Math.sin(u.yaw), fz = -Math.cos(u.yaw); let mejor = null, nota = 1e9; for (const [x0, z0] of LLANOS) { const x = copia(x0, u.x), z = copia(z0, u.z), a = x - u.x, b = z - u.z, d = hip(a, b), e = d + 38 * (1 - (a * fx + b * fz) / (d || 1)) + (d < c.corro + 4 ? 60 : 0); if (e < nota) { nota = e; mejor = { x, z }; } }
      L.R = c.corro; { const x = u.x - mejor.x, z = u.z - mejor.z; L.s = c.id === 'ballena' ? 1 : x * fz - z * fx > 0 ? -1 : 1; } L.c = mejor; const T = F.ultimo.pos; let t = 0, r0 = 0; await C.hasta(dt => { const d = hip(copia(mejor.x, T.x) - T.x, copia(mejor.z, T.z) - T.z); r0 = d < L.R + 1.9 ? r0 + dt : 0; t += dt; return r0 > 1.2 || (L.dentro && t > 150); });
      L.fase = 'para'; vigila(); C.rumbo(null); await C.hasta(() => hueco() < 8.5); const X = copia(mejor.x, cap.pos.x), Z = copia(mejor.z, cap.pos.z); F.encara = { x: X, z: Z }; C.radio([1, ...dice('colorado', 'Aquí.'), 0.8, ['vega', '¿Aquí qué?'], ...dice('colorado', 'No sé. Se han parado todos.')]).then(() => callan('colorado')); await C.espera(6.5);
      piezas.calla(true); C.aparte(() => C.anima(2.6, k => { camina.luz = 1 - 0.72 * k; for (const f of F) f.luz = camina.luz; farol.brio = 1 - 0.6 * k; })); await C.espera(3.4);
      const m = w(); m.pon({ x: X, z: Z, ry: cara({ x: X, z: Z }, cap.pos) }); C.aparte(async () => { await C.espera(1.6); C.musica(ASOMBRO); }); C.aparte(() => C.mira(punto(X, Z, 2.4), 1.6)); await C.vivo(m.llega()); est.puesto = { ...m.puesto }; C.guarda(); alLado(); await C.espera(1.6); piezas.calla(false); C.musica(ASOMBRO);
      await habla([['vega', 'No consta.'], ['ada', 'Ni en el Atlas.'], 0.7, ...dice('colorado', 'Es lo del cuento. Habrá salido a que le dé el aire.', { g: 'abre' }), ['sputnik', c.gato], 0.5, ...dice('colorado', 'Nosotros seguimos.')]);
      const s = await pregunta('colorado', '¿Sabes volver?', ['Sí.', 'No.', 'Ni falta que hace.']); await habla([...dice('colorado', ['Qué pena. A la próxima.', 'Perfecto. Ya estás.', 'Así se habla.'][s], { g: 'pecho' }), ...dice('colorado', 'Clava el farol donde quieras. Quien no busca nada acaba yendo hacia una luz.', { g: 'senala' })]); callan('colorado');
      F.encara = null; L.c = null; L.fase = 'va'; F.guia = (dt, cab) => { L.v += (1.5 - L.v) * Math.min(1, dt); const x = cab.x - copia(X, cab.x), z = cab.z - copia(Z, cab.z); return { yaw: Math.atan2(-x, -z), v: L.v, giro: 0.5 }; }; C.aparte(() => C.anima(3, k => { camina.luz = 0.28 + 0.72 * k; for (const f of F) f.luz = camina.luz; }));
      C.aparte(async () => { let t = 0; await C.hasta(dt => (t += dt) > 14 && F.every(f => f.d > 45 || !seVe(f.pos, 1, 0.1)) && F.every(f => f.d > 26)); F.sal(); for (const f of F) f.luz = 1; });
      // el farol, donde quiera: siempre dos pasos por delante
      C.rumbo('Clava el farol en la arena.'); paso(...ANDA); const pie = new THREE.Object3D(), ahi = () => { const y = M.capitan.yaw, x = cap.pos.x - Math.sin(y) * 1.7, z = cap.pos.z - Math.cos(y) * 1.7; pie.position.set(x, alto(x, z) + 0.1, z); pie.updateMatrixWorld(true); }; ahi(); const deja = C.vigila(ahi);
      await C.toque({ id: 'clavar', en: pie, texto: 'Clavar el farol', radio: 2.6, tol: 0.9, atraves: true, cuando: () => llano(pie.position.x, pie.position.z) && !cap.sentado }); deja(); est.farol = { x: pie.position.x, z: pie.position.z, ry: M.capitan.yaw + 0.4 }; farol.brio = 1; plantado(); son.golpe({ tipo: 'tela', en: pie.position, fuerza: 0.6 }); son.golpe({ tipo: 'madera', en: pie.position, fuerza: 0.25, hz: 0.8 }); C.rumbo(null);
    }, { hecho: () => { est.puesto ||= { x: LLANOS[0][0], z: LLANOS[0][1], ry: 2.4 }; est.farol ||= { x: est.puesto.x + 6, z: est.puesto.z - 4, ry: 0.4 }; quedo(); plantado(); C.musica(ASOMBRO); }, en: { x: 6.2, y: 0, z: -17.2, yaw: -0.46 } });

    // 6 · no buscar nada
    await C.paso('quieto', async () => {
      C.rumbo('No busques nada. Quédate un rato.'); C.pistas([[30, 'sputnik', 'Prrr. «Se hace así. Te sientas. Ya está.»']]); let k = 0, t = 0, n = tocado, dicho = false;
      await C.hasta(dt => { const v = hip(cap.vel.x, cap.vel.z); t += dt; k = Math.max(0, k + (cap.sentado ? 1.35 * dt : v < 0.15 ? dt : -0.4 * dt)); if (tocado !== n) { n = tocado; k += 2.5; } if (!dicho && k > 2.6) { dicho = true; C.radio([['vega', '¿Qué pongo en el parte?'], ['tuerca', '«Bien.» Hmpf.']]); } return dicho && (k > 9.5 || t > 48) && v < 0.6 && !M.enCharla; }); C.rumbo(null); C.pistas(null);
    }, { en: yo });

    // 7 · llega cuando se deja de buscarla
    /** Por dónde entra: de fuera hacia dentro, sin que se la vea al principio y sin tener que rodear nada; pasa por delante y se va un poco de largo. `P` es donde se habla. */
    const entrada = () => {
      const c = { x: M.camara.position.x, z: M.camara.position.z }, a0 = M.capitan.yaw + PI, h = alto(cap.pos.x, cap.pos.z), pt = (a, d) => ({ x: c.x + Math.sin(a) * d, z: c.z + Math.cos(a) * d }); let mejor = null, nota = 1e9;   // ángulos con la cara en +Z: `a0` es hacia donde se mira
      const salen = [1.7, 2.1, 2.5, 2.9, -1.7, -2.1, -2.5, -2.9].map(e => { const s = pt(a0 + e, 17); return { ...s, e, v: seVe(punto(s.x, s.z)) }; });
      for (const [i, e] of [0.12, -0.12, 0.42, -0.42, 0.75, -0.75, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2].entries()) for (const [j, d] of [2.7, 3.3, 2.2, 4.2].entries()) {
        const P = { ...pt(a0 + e, d), a: a0 + e, d }, n0 = (i >> 1) * 5 + j * 1.5; if (n0 >= nota || !cabe(P) || !seVen(c, P) || Math.abs(alto(P.x, P.z) - h) > 1.4) continue;
        for (const l of [-1, 1]) for (const [k, ea] of [1.25, 0.9, 1.7, 2.2].entries()) for (const [g, da] of [3.4, 4.6, 6.4].entries()) {
          const A = { ...pt(P.a + l * ea, da), l }, n1 = n0 + k + g; if (n1 >= nota || !cabe(A) || !limpio(A, P)) continue; for (const s of salen) { const n = n1 + (s.v ? 30 : 0) + (limpio(s, A) ? 0 : 12) + (Math.sign(s.e) === l ? 0 : 3); if (n < nota) { nota = n; mejor = { S0: s, A, P }; } }
        }
      }
      if (!mejor) { const P = { ...pt(a0, 3), a: a0, d: 3 }; mejor = { S0: salen[2], A: { ...pt(a0 + 1.25, 4), l: 1 }, P }; }
      const { A, P } = mejor; mejor.B = P; for (const d of [3.6, 2.6, 1.6]) { const q = pt(P.a - A.l * 0.95, P.d + d); if (cabe(q) && limpio(P, q)) { mejor.B = q; break; } } return mejor;
    };
    await C.paso('encuentro', async () => {
      const e = entrada(); sonda.aguja = 0.9; sonda.visible = true; marcha.en({ ...e.S0, ry: cara(e.S0, e.A) }); C.musica(PRECIOSO); sonda.mirar(null); let vista = false; C.aparte(async () => { await C.hasta(() => seVe(marcha) && marcha.lejos(cap.pos) < 14); vista = true; });
      C.aparte(async () => { await C.espera(2); gato.mira(sonda.raiz); if (!vista) await C.radio([['sputnik', 'Mrrp.']]); }); await C.vivo(marcha.ve([e.A, e.P, e.B], { v: 1.55 })); await C.espera(0.7); sonda.mirar(M.camara.position); await C.vivo(marcha.encara(cap.pos)); await C.espera(0.5); C.aparte(() => C.vivo(marcha.ve({ x: e.P.x, z: e.P.z }, { v: 0.9 })).then(() => C.vivo(marcha.encara(cap.pos)))); await C.hasta(() => seVe(marcha) || marcha.v === 0);
      const m = w().centro(); await C.charla([['sonda', 'Hola.', { gesto: 'saludo' }], 1.1, ['sonda', 'Hola.', { gesto: 'saludo' }], 0.5, ['sonda', '¿Esto ya lo había visto?', { mira: m }], 1.2, ['sonda', 'Da igual. Precioso.']]); gato.mira(null);
      const r = await C.elige('sonda', '¿Dónde estamos?', ['En Duna Violeta.', 'En la cocina.', '¿Tú dónde crees?']);
      await C.charla([
        ['sonda', ['¡Duna Violeta! Me suena. Precioso.', '¡En la cocina! Qué grande. Precioso.', 'Aquí. Estoy casi segura. Precioso.'][r], { gesto: 'salto' }], ['sonda', 'Yo iba a otro sitio. Siempre voy a otro sitio. Me salen estos.', { mira: m }],
        ['vega', 'Errante, soy Vega. He trazado tu rumbo tres veces.'], ['sonda', '¿Sí? ¿Y adónde iba?', { gesto: 'duda' }], 1.8, ['vega', 'No lo sé.'], 1, ['ada', 'Repite eso.'], ['vega', 'No lo sé, Ada.'], 0.3, ['sonda', '¡Yo tampoco! Qué casualidad.', { gesto: 'salto' }],
      ]);
    }, { hecho: () => { ella(); C.musica(PRECIOSO); }, en: yo });

    // 8 · no la mires
    const norte = Math.atan2(ORIENTE.x, ORIENTE.z);
    await C.paso('brujula', async () => {
      if (marcha.lejos(cap.pos) > 6) await C.cerca(sonda, 5, 30);
      await C.charla([['sonda', 'Mi brújula no funciona. Da vueltas.', { gesto: 'no' }], ['vega', '¿Desde cuándo?'], ['sonda', 'Desde que la miro.'], ['tuerca', 'Hmpf. Las piezas hacen eso. Las miras y fallan. Te das la vuelta y van.'], ['sonda', '¿Probamos?', { gesto: 'si' }]]);
      // si por delante tiene algo grande, antes se aparta a donde haya sitio para rodar
      { const m = w().puesto, a = m.x - marcha.x, b = m.z - marcha.z, l = a * ORIENTE.x + b * ORIENTE.z, t = a * ORIENTE.z - b * ORIENTE.x, R = w().radio + 1.6; if (l > -R && Math.abs(t) < R) { const k = (t >= 0 ? t - R : t + R), p = { x: marcha.x + ORIENTE.z * k, z: marcha.z - ORIENTE.x * k }; C.rumbo('Ve con Errante.'); await C.vivo(marcha.ve([p], { v: 1.7 })); await C.cerca(sonda, 6.5, 30); } }
      C.rumbo('No la mires.'); C.pistas([[13, 'tuerca', 'No la mires. Las piezas lo notan.'], [32, 'ada', 'Mira las dunas. O al gato. Y luego, a ver.'], [60, 'vega', 'Date la vuelta y cuenta hasta tres.']]);
      let n = 0, fuera = 0, largo = 0, visto = true; const ANTES = [[['ada', 'Antes estaba más cerca.']], [['sonda', '¿Nos hemos movido?', { gesto: 'duda' }]]];
      marcha.lleva = dt => {
        const v = seVe(marcha, 0.45, 0.10) || seVe(marcha, 0, 0.10); fuera = v ? 0 : fuera + dt; const sola = !v && fuera > 0.18;
        if (sola && visto) { visto = false; largo = 0; } if (v && !visto) { visto = true; if (largo > 1.7) { n++; if (ANTES[n - 1]) C.radio(ANTES[n - 1], { siempre: false }); } }
        sonda.mirar(null); marcha.apunta = sola ? 1 : 0; if (sola) { sonda.apunta(norte); const e = vuelta(norte - marcha.ry); if (Math.abs(e) < 0.3) largo += marcha.v * dt; return [marcha.lejos(cap.pos) > 13 ? 0 : Math.abs(e) < 0.35 ? 1.6 : 0.3, lim(e * 3.4, -2.4, 2.4)]; } sonda.aguja = 1.7; return [0.72, 1.45];
      };
      await C.hasta(() => n >= 3); C.rumbo(null); C.pistas(null); marcha.para(); marcha.apunta = 0; await C.espera(0.4); if (marcha.lejos(cap.pos) > 5.5) { C.aparte(() => C.vivo(marcha.ve({ x: cap.pos.x - Math.sin(M.capitan.yaw) * 3, z: cap.pos.z - Math.cos(M.capitan.yaw) * 3 }, { v: 1.6 })).then(() => C.vivo(marcha.encara(cap.pos)))); await C.cerca(sonda, 4.6, 30); } else C.aparte(() => C.vivo(marcha.encara(cap.pos)));
      await C.charla([['vega', 'Cuando la miras, da vueltas. Cuando no, va recta.'], ['ada', 'Tres veces. Siempre hacia el mismo lado.']]); const r = await C.elige('sonda', 'Ah, eso. Siempre quiere ir para allá. Yo no le hago caso.', ['¿Por qué?', '¿Y qué hay allí?', 'Haces bien.']);
      await C.charla([['sonda', ['Porque entonces llegaría.', 'Si lo supiera, habría llegado. ¿Y entonces, qué?', 'Eso digo yo. Si le hiciera caso, llegaría.'][r], { gesto: 'si' }], 0.6, ['vega', 'Saco el lápiz. Solo para esto.']]); sonda.aguja = 0.55;
    }, { hecho: ella, en: yo });

    // 9 · lo que lleva detrás
    await C.paso('tapa', async () => {
      if (marcha.lejos(cap.pos) > 3) { C.rumbo('Acércate a Errante.'); await C.cerca(sonda, 2.8, 30); C.rumbo(null); }
      await C.charla([['sonda', 'Llevo una tapa detrás. Por más vueltas que doy, no me la veo.'], async () => { await C.vivo(marcha.encara({ x: 2 * marcha.x - cap.pos.x, z: 2 * marcha.z - cap.pos.z })); }]); const p = sonda.raiz.position; C.rumbo('Abre la tapa de Errante.');
      await C.toque({ id: 'tapa', en: { x: p.x, y: p.y + 0.48, z: p.z }, texto: 'Abrir la tapa', radio: 2.3, tol: 0.7, atraves: true }); C.rumbo(null); son.golpe({ tipo: 'metal', en: p, fuerza: 0.3, hz: 1.9 }); await C.anima(0.8, k => { sonda.tapa = k; }); await C.espera(0.7); await C.pliegue(); await C.vivo(marcha.encara(cap.pos)); C.aparte(() => C.anima(0.6, k => { sonda.tapa = 1 - k; }));
      await C.charla([['sonda', '¿Eso lo llevaba yo? Pues qué suerte.', { gesto: 'salto' }], ['vega', 'Lo llevabas detrás.'], ['sonda', 'Claro. Por eso voy delante.', { gesto: 'si' }]]);
    }, { hecho: ella, en: yo });

    // 10 · una brújula de repuesto
    // una brújula se mira desde arriba: en la mano se inclina hacia quien la coge, y la aguja va con ella
    { const g = recuerdo.grupo, mundo = g.updateWorldMatrix, da = new THREE.Quaternion(), eje = new THREE.Vector3(1, 0, 0), puesto = new THREE.Quaternion(0, 0, 0, 0); let k = 0; S.cada(dt => { k = lim(k + dt * (recuerdo.enMano && M.capitan.quieto ? 2.6 : -3.4), 0, 1); });
      g.updateWorldMatrix = function (x, y) { if (k > 0 && recuerdo.enMano && !g.quaternion.equals(puesto)) puesto.copy(g.quaternion.multiply(da.setFromAxisAngle(eje, 0.82 * suave(0, 1, k)))); return mundo.call(this, x, y); }; }
    await C.paso('recuerdo', async () => {
      const o = recuerdo, g = o.grupo; await C.cerca(sonda, 4.5, 30); await C.charla([['sonda', '¿Te doy una brújula? Tengo dos. Fallan igual.'], () => { const y = marcha.ry, a = Math.atan2(cap.pos.x - marcha.x, cap.pos.z - marcha.z); let q = null; for (const e of [0.5, -0.5, 0.9, -0.9, 1.5]) { const x = marcha.x + Math.sin(a + e) * 0.85, z = marcha.z + Math.cos(a + e) * 0.85; if (llano(x, z)) { q = punto(x, z); break; } } q ||= punto(marcha.x + Math.sin(y) * 0.8, marcha.z + Math.cos(y) * 0.8); g.position.set(q.x, q.y + 0.03, q.z); g.rotation.set(0, 0, 0); g.updateMatrixWorld(true); g.visible = true; if (o.aguja) o.aguja.hacia = Math.atan2(-ORIENTE.x, -ORIENTE.z); son.golpe({ tipo: 'metal', en: g.position, fuerza: 0.22, hz: 1.8 }); C.aparte(() => C.anima(0.5, k => { g.position.y = q.y + 0.03 + 0.45 * (1 - k) * (1 - k); })); }]);
      C.rumbo('Coge la brújula de repuesto.'); C.pistas([[25, 'sputnik', 'Mrrp. «En la arena. Es lo que da vueltas y no es ella.»']]); await C.coge(o); C.recuerdo(); C.rumbo(null); C.pistas(null);
      await C.charla([['tuerca', 'No está rota. Hmpf. Está pensando.'], ['sonda', 'A veces me llaman. Tres notas. Voy hacia allí y me sale otro mundo.'], ['sputnik', 'Mrrp. «¿Quién?»'], ['sonda', 'No sé. Yo contesto por el camino.', { gesto: 'saludo' }]]);
    }, { hecho: ella, en: yo });

    // 11 · elige tú
    /** Va con el capitán, un poco por delante y siempre hacia donde está el campamento. Cerca de las casas, por donde él pisa. */
    const juntos = () => {
      const L = []; let dentro = false, sigue = false; marcha.lleva = () => {
        const c = cap.pos, r = casa(), vc = hip(cap.vel.x, cap.vel.z), d = marcha.lejos(c), mira = () => [0, vc < 0.4 && d > 0.6 ? lim(marcha.rumbo(c.x, c.z) * 2, -1.6, 1.6) : 0];
        if (r < 30 && !dentro) { dentro = true; sigue = false; L.length = 0; } else if (r > 38) dentro = false;
        if (dentro) {
          const u = L[L.length - 1]; if (!u || hip(u.x - c.x, u.z - c.z) > 0.4) { L.push({ x: c.x, z: c.z }); if (L.length > 90) L.shift(); }
          if (!sigue) { if (d > 4.5 || r < hip(marcha.x, marcha.z) - 0.8) sigue = true; else return mira(); }
          while (L.length > 1 && marcha.lejos(L[0]) < 0.6) L.shift(); if (d < 1.9) return mira(); if (d > 30) { L.length = 0; return marcha.hacia(c.x, c.z, 5.6); } return marcha.hacia(L[0].x, L[0].z, Math.min(5.8, vc * 1.06 + (d - 1.7) * 1.2));
        }
        const ux = -c.x / r, uz = -c.z / r, x = c.x + ux * 3.3 - uz * 1.2, z = c.z + uz * 3.3 + ux * 1.2, f = marcha.lejos({ x, z }); if (f < 0.8 && vc < 0.3) return [0, lim(marcha.rumbo(c.x + ux * 9, c.z + uz * 9) * 2, -1.6, 1.6)]; return marcha.hacia(x, z, Math.min(5.9, vc * 1.04 + (f - 0.5) * 1.5));
      };
    };
    const andado = await C.paso('volver', async () => {
      await C.cerca(sonda, 6, 30); await C.charla([['vega', 'Hay que volver al campamento. Y no sé por dónde.'], 0.8, ['vega', 'Elige tú.'], ['sonda', 'Yo iba para allí. Creo.', { gesto: 'duda' }]]); sonda.mirar(null); juntos(); C.rumbo('Vuelve al campamento con Errante.');
      const r0 = casa(); let mal = 0, avisos = 0, a = casa(), m0 = marcha.metros; C.deCamino([
        { cuando: () => marcha.metros - m0 > 14, di: [['sonda', 'Una vez busqué un sitio de verdad.'], ['ada', '¿Lo encontraste?'], ['sonda', 'Encontré otros once.', { gesto: 'salto' }]] }, { cuando: () => marcha.metros - m0 > 70 && casa() > 40, di: [['vega', '¿Y no te importa no saber adónde vas?'], ['sonda', 'Sé de dónde vengo. De ahí atrás.']] },
      ]); C.pistas([[50, 'ada', 'Encima de la duna hay luces. Son los faroles.'], [110, 'vega', 'Va a sonar raro. Id hacia las luces.']]);
      await C.hasta(dt => { const r = casa(), v = (r - a) / Math.max(dt, 1e-3); a = r; mal = v > 1.2 && v < 9 ? mal + dt : Math.max(0, mal - dt * 2); if (mal > 4.5 && avisos < 2) { mal = 0; C.radio([['sonda', avisos++ ? 'Por aquí también es precioso. El humo se ve por el otro lado.' : '¿Por aquí? Precioso. Yo iba para el otro lado.']], { siempre: false }); } return r < 27; }); void r0;
      C.rumbo(null); C.pistas(null); C.deCamino(null); const n = Math.round(hip(copia(est.puesto.x, 0), copia(est.puesto.z, 0)));
      await habla([['vega', `En línea recta, ${enLetras(n)} metros. La primera vuelta fue de doscientos ochenta y ocho.`], ['tuerca', 'Eso tiene un nombre.'], 1.4, ['vega', 'Un atajo.'], 0.4, ['pulcro', '¡Bip! ¡Lo ha dicho! ¡Lo ha dicho!'], ['ada', 'Apuntado. Con hora.']]);
    }, { hecho: ella, en: yo });

    // 12 · lo que sigue no se dice
    const JUNTO = (() => { const p = enRumbo(26, 3.0); return { x: p.x, z: p.z }; })(), alCorro = () => { const a = Math.atan2(marcha.x, -marcha.z), b = Math.atan2(JUNTO.x, -JUNTO.z), d = vuelta(b - a), n = Math.max(1, Math.ceil(Math.abs(d) / 0.35)), l = []; for (let i = 1; i < n; i++) { const q = a + d * i / n; l.push({ x: Math.sin(q) * 4.7, z: -Math.cos(q) * 4.7 }); } return [...l, JUNTO]; };
    if (!andado && !ya('despedida')) { sonda.visible = true; marcha.en({ x: 2.2, z: 7.6, ry: PI }); }
    await C.paso('despedida', async () => {
      if (!marcha.lleva) juntos(); C.rumbo('Vuelve al corro.'); await C.cerca({ x: 0, y: 0, z: 0 }, 6.6, 3); C.rumbo(null); C.musica(NOCHE); CORRO.forEach(id => gente[id].mira(sonda.raiz.position)); { let t = 0; await C.hasta(dt => (t += dt) > 16 || hip(marcha.x, marcha.z) < 8.4); } C.aparte(() => C.vivo(marcha.ve(alCorro(), { v: 1.5 })).then(() => C.vivo(marcha.encara({ x: 0, z: 0.8 })))); await C.espera(1.2);
      const dila = (id, t, o) => { const l = dice(id, t, o); return [() => { l[0](); cuerpo(id).mira(sonda.raiz.position); }, l[1]]; };
      await habla([...dila('resulta', 'Ha venido.', { g: 'abre' }), ...dila('mientras', 'Es la tercera vez hoy.', { g: 'chico' }), ['sonda', '¿Sí? Hola.', { gesto: 'saludo' }], 0.8, ['sonda', 'Hola.', { gesto: 'saludo' }], ...dila('erase', 'Íbamos por una nave que no tenía prisa.', { g: 'grande' }), 0.5, ['sonda', '¿Y entonces?', { mira: { x: gente.erase.pos.x, y: 1.1, z: gente.erase.pos.z } }], ...dila('yEntonces', '¡Eso lo digo yo!', { g: 'pecho' })]); await C.hasta(() => !marcha.lleva || marcha.lejos({ x: 0, z: 0 }) < 5);
      const r = await C.elige('sonda', 'Yo hoy me he perdido tres veces. ¿Y tú?', ['Cuatro. Dos a propósito.', 'Ninguna.', 'He perdido la cuenta.']); await C.charla([['sonda', ['A propósito vale doble. Vas ganando.', 'Qué pena. Mañana, más.', '¡También! Entonces cuatro.'][r], { gesto: 'salto' }], () => { gente.haceMucho.rie(1); }, ...dice('haceMucho', 'Ese final es bueno. Me lo quedo.', { g: 'pecho' })], { mira: false }); callan(); await C.espera(1);
      await habla([...dice('erase', 'Y Colorín…', { g: 'abre' }), ...dice('colorin', '¡Aquí!', { medio: 'desde el paso del norte' }), ...dice('erase', '…Colorado…', { g: 'abre' }), ...dice('colorado', 'Aquí.', { medio: 'desde mucho más lejos' }), 1.5, ...dice('yEntonces', '¿Y entonces?', { g: 'abre' }), ...dice('haceMucho', 'Lo que sigue no se dice.', { g: 'calla' }), ['vega', '¿Por qué?'], ...dice('haceMucho', 'Porque se acabaría.', { g: 'pecho' })]); gente.haceMucho.rie(0); callan();
    }, { hecho: () => { sonda.visible = true; marcha.en({ x: JUNTO.x, z: JUNTO.z, ry: cara(JUNTO, { x: 0, z: 0.8 }) }); C.musica(NOCHE); }, en: { x: 1.2, y: 0, z: 9.4, yaw: 0.1 } });
    [...CORRO, 'colorin'].forEach(id => { gente[id].callado = false; }); piezas.guion(false); cosas.T.libre = true; paso(...ANDA); C.rumbo('Vuelve a la Libélula cuando quieras.');
    if (!C.partida.fin('errante')) capitulo.visita(C);
  },

  /** Cuando se vuelve de visita, o al rato de haberse sentado con los demás: da vueltas al corro, y saluda dos veces. */
  visita(C) {
    const { S, sonda, piezas } = C, { marcha } = C.cosas, cap = S.capitan, D = ['¿Esto ya lo había visto? Da igual. Precioso.', 'He dado la vuelta al mundo. Son 288 metros.', 'Ayer me perdí. O mañana. Fue muy bien.', 'He salido a por agua. He encontrado un planeta. Agua no tenía.', 'En la fila dicen que soy la última. O la primera. Depende de por dónde se mire.', 'Iba a verte. Me ha salido a la primera. Qué raro.'];
    if (!sonda.visible) { sonda.visible = true; marcha.en({ x: 3.4, z: 3.3, ry: 0.8 }); } sonda.mirar(null); let hablando = false, t = 4, saludos = C.partida.fin('errante') ? 0 : 2, i = 0; const R = 4.75;
    // da vueltas al corro, despacio, y de vez en cuando se para a mirar algo que ya había visto
    C.vigila(dt => {
      const c = cap.pos, cerca = marcha.lejos(c) < 3.6; if (saludos < 2 && !hablando && marcha.lejos(c) < 7 && (t -= dt) < 0) { t = 1.6; saludos++; C.radio([['sonda', 'Hola.', { gesto: 'saludo' }]]); }
      if (hablando || cerca) { if (!marcha.lleva || !marcha.lleva.quieta) { const f = () => { const e = marcha.rumbo(c.x, c.z); return [0, Math.abs(e) < 0.12 ? 0 : lim(e * 2.4, -1.6, 1.6)]; }; f.quieta = true; marcha.lleva = f; sonda.mirar(S.camara); } return; }
      if (!marcha.lleva || marcha.lleva.quieta) { sonda.mirar(null); let para = 5 + 4 * ((i++ * 7) % 3); marcha.lleva = dt => { para -= dt; if (para < 0) { if (para < -3.4) para = 7 + 5 * ((i++ * 5) % 3); return [0, 0.5 * Math.sin(para * 2.2)]; } const a = Math.atan2(marcha.x, -marcha.z) + 0.30; return marcha.hacia(Math.sin(a) * R, -Math.cos(a) * R, 0.75); }; }
    });
    C.usa({ id: 'errante', en: sonda, texto: 'Hablar con Errante', radio: 3.6, tol: 0.5, atraves: true, hacer: async (_, n) => { hablando = true; await C.charla([['sonda', D[n % D.length], { gesto: n % 2 ? 'salto' : 'saludo' }]]); hablando = false; } });
  },

  // ——— de vuelta ———
  async vuelta(C) {
    await C.charla([
      ['pulcro', '¡Bip! ¡Hay un cuadro torcido en el puente!'], ['vega', 'No está torcido. Es el rumbo.', { gesto: 'no' }], ['tuerca', 'Hmpf. ¿Rumbo adónde?'], 1.1, ['vega', 'No lo sé.'], 1.4, ['vega', 'Precioso.'],
    ]);
  },
};
