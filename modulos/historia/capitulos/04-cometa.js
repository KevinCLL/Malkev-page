// 04-cometa.js · «Despacio». El núcleo de un cometa, cinco corros rayados en el hielo y alguien que llegaba a los sitios antes que la pregunta.
import * as THREE from 'three';
import { crearSonda } from '../personajes/sondas.js';
import { ponerGato } from '../personajes/gato.js';
import { crearRecuerdo } from '../historia/recuerdos.js';
import { torno, tubo } from '../motor/formas.js';
import { pon, Tr, LATON } from '../personajes/cuerpo.js';
import { crearCordel } from '../sitios/cometa/cordel.js';
import { crearAzul, DE_PIE } from '../sitios/cometa/azul.js';
import { ANILLA } from '../sitios/cometa/piernas.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, RAD = Math.PI / 180, MI = 1318.5, DO = 1046.5, LA = 880, MI_ = 659.25, RADIO = { medio: 'por la radio' };
const UNO = 'cero un dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiún veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve'.split(' '), DIEZ = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
/** Un número en letra, para quien cuenta en voz alta: «Treinta y un». */
export const enLetra = n => { n = Math.max(1, Math.round(n)); const t = n < 30 ? UNO[n] : n < 100 ? DIEZ[n / 10 | 0] + (n % 10 ? ' y ' + UNO[n % 10] : '') : 'ciento y pico'; return t[0].toUpperCase() + t.slice(1); };
/** Lo que a Tuerca le da tiempo a hacer mientras se está en el aire. La última la guarda para el final. */
const TUERCA = ['Hmpf. Me ha dado tiempo a barrer.', 'Café hecho.', 'He abierto un libro. Página doce.', 'Página cuarenta. Ya sospecho de todos.', 'Han interrogado al mecánico. Hmpf.', 'Se ha acabado el libro. Había sido el mecánico.'];

/** El cometa visto desde la Libélula: dos bultos de hielo negro y una lámina con la cabellera y las dos colas, que siempre huyen del sol. */
const SOL = V3(-0.75, -0.40, 0.42).normalize();
function cometita(T) {
  const g = new T.Group(), n = 40, m = 72, P = [], N = [], C = [], I = [], a = V3(), b = V3(), c = V3(), LOB = [[V3(0, 0, 0.425), 0.6], [V3(0, 0.05, -0.475), 0.5]];
  const onda = (d, f, k) => Math.sin(d.x * f + 1.7 * Math.sin(d.y * f * 0.8 + k)) * Math.sin(d.y * f * 1.1 + 1.3 * Math.sin(d.z * f * 0.9 + k)) * Math.sin(d.z * f + k * 2), rad = d => { const t = LOB.map(([c, r]) => { const q = d.dot(c); return q + Math.sqrt(q * q - c.lengthSq() + r * r); }), k = 12, l = Math.log(Math.exp(t[0] * k) + Math.exp(t[1] * k)) / k; return l * (1 + 0.055 * onda(d, 4.3, 0.4) + 0.035 * onda(d, 9.1, 2.1) + 0.018 * onda(d, 19, 4.4)); };
  for (let j = 0; j <= n; j++) for (let i = 0; i <= m; i++) { const u = i / m * TAU, v = j / n * Math.PI; a.set(Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)); const r = rad(a); b.set(-Math.sin(u), 0, Math.cos(u)); c.crossVectors(a, b); const h = 0.02, r1 = (rad(b.clone().multiplyScalar(h).add(a).normalize()) - rad(b.clone().multiplyScalar(-h).add(a).normalize())) / (2 * h * r), r2 = (rad(c.clone().multiplyScalar(h).add(a).normalize()) - rad(c.clone().multiplyScalar(-h).add(a).normalize())) / (2 * h * r); P.push(a.x * r, a.y * r, a.z * r); const no = a.clone().addScaledVector(b, -r1).addScaledVector(c, -r2).normalize(); N.push(no.x, no.y, no.z); const hielo = Math.max(0, onda(a, 11, 0.9)) ** 0.7 * 0.9, o = 0.05 + 0.07 * (0.5 + 0.5 * onda(a, 16, 3)); C.push(o + hielo * 0.02, o * 1.03 + hielo * 0.14, o * 1.25 + hielo * 0.62); }
  for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const q = j * (m + 1) + i; if (j) I.push(q, q + 1, q + m + 1); if (j < n - 1) I.push(q + 1, q + m + 2, q + m + 1); }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(C, 3)); geo.setIndex(I); const nucleo = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 })); nucleo.rotation.set(0.35, 1.05, 0.5); g.add(nucleo);
  // la lámina: el eje va hacia el lado contrario del sol. La azul, recta; la clara, curvada y más ancha
  const L = 320, TA = 12.6, X0 = -3.4, D = new Uint8Array(L * L * 4), srgb = v => v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055, fin = (r, a) => { const q = Math.max(0, 1 - (r / a) ** 2); return q * q; }; for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) { const X = (x + 0.5) / L * TA + X0, Y = ((y + 0.5) / L - 0.5) * TA, r = Math.hypot(X, Y), sale = X > 0 ? 1 - Math.exp(-X * 1.6) : 0, w1 = 0.16 + X * 0.075, gas = sale * Math.exp(-((Y / w1) ** 2)) * fin(X, 9) * (0.72 + 0.28 * Math.sin(Y / w1 * 5 + Math.sin(X * 1.3) * 0.6)), yc = -0.055 * X * X, w2 = 0.35 + X * 0.24, polvo = sale * Math.exp(-(((Y - yc + 0.1 * X) / w2) ** 2)) * fin(X, 8.4) * fin(Y, 6.1) * 0.62, coma = 0.85 * Math.exp(-r * 1.55) * fin(r, 3.3) + 0.22 * Math.exp(-r * 0.7) * fin(r, 3.3), q = (y * L + x) * 4, pon = (i, v) => { D[q + i] = Math.max(0, Math.min(255, Math.round(srgb(v) * 255 + (Math.random() - 0.5) * 0.9))); }; pon(0, gas * 0.16 + polvo * 0.62 + coma * 0.30); pon(1, gas * 0.36 + polvo * 0.55 + coma * 0.48); pon(2, gas * 0.95 + polvo * 0.46 + coma * 0.78); D[q + 3] = 255; }
  const tex = new T.DataTexture(D, L, L, T.RGBAFormat); tex.colorSpace = T.SRGBColorSpace; tex.magFilter = tex.minFilter = T.LinearFilter; tex.needsUpdate = true; const hoja = new T.Mesh(new T.PlaneGeometry(TA, TA).translate(X0 + TA / 2, 0, 0), new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, toneMapped: false })); hoja.frustumCulled = false; hoja.renderOrder = 2; g.add(hoja);
  const eje = V3(), de = V3(), alto = V3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(); let t0 = null; hoja.onBeforeRender = (r, e, cam) => { g.getWorldQuaternion(Q).invert(); eje.copy(SOL).negate().applyQuaternion(Q); de.setFromMatrixPosition(cam.matrixWorld).sub(alto.setFromMatrixPosition(g.matrixWorld)).applyQuaternion(Q); de.addScaledVector(eje, -de.dot(eje)).normalize(); alto.crossVectors(de, eje); M.makeBasis(eje, alto, de); hoja.quaternion.setFromRotationMatrix(M); hoja.updateMatrixWorld(true); const t = performance.now() / 1000; t0 ??= t; nucleo.rotation.y = 1.05 + (t - t0) * 0.03; }; return g;
}

/** El gancho de Cometa Azul cuando ya está en el hielo: las tres uñas dentro, el vástago fuera y una anilla para la cuerda. Su origen es el suelo. */
function ponGancho(S) {
  const raiz = new THREE.Object3D(), M = (...l) => l.reduce((a, b) => a.multiply(b), new THREE.Matrix4()); pon(raiz, torno([[0, -0.012], [0.022, -0.01], [0.023, 0.012], [0.014, 0.022], [0.0135, 0.082], [0, 0.084]], 20), 'acero', Tr(0, 0.074, 0)); pon(raiz, new THREE.TorusGeometry(0.017, 0.0042, 8, 22), LATON, Tr(0, 0.172, 0)); for (let i = 0; i < 3; i++) pon(raiz, tubo([[0, 0, 0], [0, 0.05, 0.03], [0, 0.055, 0.075], [0, 0.012, 0.115]], 0.0075, { lados: 7 }), LATON, M(Tr(0, 0.074, 0, Math.PI / 2), Tr(0, 0, 0, 0, 0, i * TAU / 3), Tr(0, 0.016, 0, -0.1)));
  const figura = S.figura(raiz, { radio: 0.3, ojo: 0 }); figura.visible = false; return { raiz, figura };
}

export const capitulo = {
  id: 'cometa', n: 4, titulo: 'Despacio', sonda: 'cometa', recuerdo: 'cometa',
  senal: { texto: 'Por fin voy despacio. Qué bien se ve.', dial: 0.28 },
  mundo: { nombre: 'El cometa', donde: 'De paso · cerca del sol', modelo: cometita, aspecto: { giro: 0, sol: SOL.toArray(), luz: '#fff4e4' } },
  sitio: () => import('../sitios/cometa.js'),   // sin luz horneada: el sol da la vuelta entera, y todo se alumbra en marcha

  // ——— a bordo ———
  async pista(C) {
    const salto = (hz, a) => () => { C.S.sonido.tono({ hz, a, dura: 0.5, fuerza: 0.03, forma: 'triangle', ataque: 0.02 }); };
    await C.charla([
      ['ada', 'Cometa Azul. Ciclo 204. «Por fin voy despacio. Qué bien se ve.»', { gesto: 'duda' }],
      ['vega', 'Tengo la posición. No. Se ha movido.'], salto(660, 990), 0.6, ['vega', 'Ya la tengo. Tampoco.'], salto(990, 740), 0.6,
      ['ada', 'Va en un cometa de verdad. Se enganchó en el 1004, para descansar un rato. Sigue descansando.'],
      ['vega', 'Entonces no hay que alcanzarlo. Hay que ponerse a su lado y llevar el mismo paso.'],
      ['tuerca', 'Allí no pesa nada ni nadie. Te dejo una cuerda. Veinte metros, y los he contado.'],
      ['sputnik', 'Mrrau. «Una cuerda. Ya era hora de que alguien pensara en mí.»'],
    ]);
  },
  viaje: { charla: [
    ['vega', 'Dos colas. La azul es gas y sale recta. La clara es polvo y se va curvando.'],
    ['ada', 'Las dos huyen del sol. Cuando el cometa se aleja, van por delante.'],
    ['pulcro', '¡Bip! ¡Un cometa es una bola de nieve sucia! ¡Sucia!'],
    ['sputnik', 'Miau. «La cuerda era para atarme a mí. Dicen que es por mi bien.»'],
  ] },

  // ——— lo que el capítulo pone en el sitio ———
  preparar(S, { puntos, piezas }) {
    const { andares: A, geiseres: G, vistas: W } = piezas, sonda = crearSonda(S, 'cometa', { choca: false }), gato = ponerGato(S, { mimos: false });
    // los dos cuelgan de su percha, que es quien sabe hacia dónde cae «arriba» en cada sitio
    const cg = crearCordel(S, { andares: A, largo: 2.4, alto: 0.24, cintura: ANILLA, lado: -0.9, atado: false }), cs = crearCordel(S, { andares: A, largo: 4, alto: DE_PIE, nudo: [0, -0.26, 0.42], nodos: 16, grueso: 0.0055, atado: false, bote: 0.22, gira: 1.1, lado: 1.3, detras: -0.3 });
    gato.en({ x: 0, y: -0.22, z: 0, ry: 0 }); cg.percha.add(gato.raiz); sonda.en({ x: 0, y: -DE_PIE, z: 0, ry: 0 }); cs.percha.add(sonda.raiz); gato.figura.sombra.visible = sonda.figura.sombra.visible = false; gato.figura.sombra = sonda.figura.sombra = null; piezas.sombras.gato = gato.raiz; piezas.sombras.sonda = sonda.raiz;
    const azul = crearAzul(S, { sonda, percha: cs.percha, andares: A, R: piezas.R, geiseres: G }), alba = W.de('alba'), sitio = azul.lado(alba.en, alba.dir, 1.35, 0.9), recuerdo = crearRecuerdo(S, 'cometa', { en: { x: sitio.x, y: sitio.y, z: sitio.z }, oculto: true, texto: 'Coger la esquirla' }), brillo = G.luz([0.3, 0.7, 2.4], 0); let late = 0, tt = 0; brillo.late = (p, k) => { if (p) brillo.p.copy(p); late = k; }; S.cada(dt => { tt += dt; brillo.tam += (late * (0.75 + 0.25 * Math.sin(tt * 2.6)) - brillo.tam) * (1 - Math.exp(-dt * 5)); });
    const clavado = ponGancho(S), clava = p => { const u = A.verticalEn(p); clavado.raiz.position.copy(p); clavado.raiz.quaternion.setFromUnitVectors(V3(0, 1, 0), u); clavado.figura.visible = true; sonda.raiz.traverse(o => { if (o.name === 'gancho') for (const g of o.children) g.visible = false; }); cs.ancla = p.clone().addScaledVector(u, 0.172); cs.pegado = true; cs.atado = true; }; recuerdo.grupo.quaternion.setFromUnitVectors(V3(0, 1, 0), A.verticalEn(sitio)); azul.pon(W.de('halo').en, { alto: 7 });
    G.apagados = true;   // aún es de noche: los enciende el capítulo
    // Sputnik: suelto, va detrás de ti nadando en nada; atado, tira de él el cordel. Con las patas en el hielo, se sienta
    const vaga = { on: true }, d = V3(), up = V3(), q = new THREE.Quaternion(), qg = new THREE.Quaternion(), eu = new THREE.Euler(), cap = S.capitan, p = cg.percha.position; let t = 1, est = ''; p.copy(puntos.entrada).add(V3(0.75, 1.62, -2.7)); const vel = V3();
    S.cada(dt => {
      t += dt; const e = !vaga.on && cg.posado > 0.6 ? 'sentado' : 'flotar'; if (e !== est) gato.modelo.setEstado(est = e); if (!vaga.on || dt <= 0) return;
      d.subVectors(cap.pos, p); A.verticalEn(p, up); d.addScaledVector(up, 1.55); const L = d.length(), k = Math.max(0, L - 2.9); vel.lerp(d.multiplyScalar(Math.min(2.6, k * 0.8) / Math.max(L, 1e-3)), 1 - Math.exp(-dt * 1.2)); p.addScaledVector(vel, dt).addScaledVector(up, Math.sin(t * 0.8) * 0.05 * dt); const h = A.altura(p); if (h < 0.7) p.addScaledVector(up, (0.7 - h) * dt * 3);
      q.setFromUnitVectors(V3(0, 1, 0), up).multiply(qg.setFromEuler(eu.set(2.5 + Math.sin(t * 0.31) * 0.5, t * 0.34, Math.sin(t * 0.23) * 0.7))); cg.percha.quaternion.slerp(q, 1 - Math.exp(-dt * 2));
    }); cg.percha.quaternion.setFromEuler(eu.set(2.5, 0.4, 0.3));
    S.usar({ id: 'gato', en: gato.raiz, radio: 1.7, tol: 0.35, atraves: true, texto: 'Acariciar a Sputnik', cuando: () => !vaga.on && gato.visible && cg.v.lengthSq() < 0.4 && !gato.mimo, hacer() { gato.mimo = true; gato.ronronea(3); S.anima(3, () => {}).then(() => { gato.mimo = false; }); S.emitir('acariciar', {}); } });
    return { sonda, gato, recuerdo, cg, cs, azul, vaga, brillo, clava, clavado };
  },

  // ——— en el cometa ———
  async jugar(C) {
    const { S, M, sonda, gato, puntos, piezas, estado: E, cosas } = C, { andares: A, vistas: W, giro, geiseres: G } = piezas, { azul, cg, cs, vaga, brillo, clava, clavado } = cosas, [halo, charca, cresta, cola, alba] = W.lista, tactil = M.tactil, so = S.sonido, pos = S.capitan.pos, cap = M.capitan;
    const contra = () => V3(0, -Math.sin(giro.fase), Math.cos(giro.fase)), aqui = (p, r) => p.distanceTo(pos) < r, hora = g => { giro.fase = g * RAD; giro.v = 0; }, tope = g => { giro.tope = g === null ? null : g * RAD; }, mirando = v => v.en.clone().addScaledVector(v.up, 1.65).addScaledVector(v.dir, 14), enCorro = v => () => A.pon(cap, v.en, mirando(v)), /** En el corro de `v`, y con Cometa Azul delante. */ conElla = v => () => A.pon(cap, v.en, sonda.cara), vuela = () => !cap.enSuelo && A.vuelo === 'chorro';
    /** Por la radio. `vale` se mira cuando a cada frase le toca: lo que ya no viene a cuento no se dice, y lo siguiente no espera. */
    const radio = (l, vale = null) => C.radio(l.map(x => !vale || typeof x === 'function' ? x : () => !vale() ? null : typeof x === 'number' ? C.espera(x) : C.decir(x[0], x[1], { espera: false, ...x[2] })));
    const M0 = { raiz: 110, compas: 14.6, brillo: 560, fuerza: 0.38, densidad: 0.5, acordes: [[-12, 0, 7, 15], [-16, 0, 8, 15], [-9, 7, 10, 15], [-14, 2, 5, 10]] }, M1 = { ...M0, brillo: 1050, fuerza: 0.5, densidad: 1.1 };
    const nota = (hz, f = 1) => { so.tono({ hz, forma: 'triangle', dura: 3.4, fuerza: 0.05 * f, ataque: 0.02, eco: 1.8 }); so.campana({ hz, dura: 4.5, fuerza: 0.035 * f, eco: 2 }); }, fiu = () => { so.tono({ hz: 520, a: 1700, dura: 0.55, fuerza: 0.046, ataque: 0.03, eco: 0.8 }); so.ruido({ hz: 1800, a: 5200, q: 1.4, dura: 0.7, fuerza: 0.034, ataque: 0.05, eco: 0.5 }); };
    /** Dos nudos: la cuerda corre, y al final aprieta. */
    const nudo = () => { for (const [k, r] of [[1, 0], [1.3, 0.34]]) { so.ruido({ hz: 700 * k, a: 1500 * k, q: 1.1, dura: 0.22, fuerza: 0.15, retraso: r, ataque: 0.03, eco: 0.15 }); so.ruido({ hz: 2600 * k, a: 1200, q: 2, dura: 0.09, fuerza: 0.11, retraso: r + 0.18, eco: 0.15 }); } so.golpe({ tipo: 'tela', fuerza: 0.7 }); };
    /** Por dónde cae algo, dicho como se dice por la radio. */
    const donde = p => { const a = p.clone().sub(pos), m = Math.max(10, Math.round(a.length() / 10) * 10), g = M.rumbo(a.x, a.y, a.z)[0] - cap.yaw, k = Math.atan2(Math.sin(g), Math.cos(g)); return `${Math.abs(k) < 0.6 ? 'Delante de ti' : Math.abs(k) > 2.5 ? 'A tu espalda' : k > 0 ? 'A tu izquierda' : 'A tu derecha'}, a unos ${m} metros`; };
    const busca = (que, p, vale = () => true, l = [55, 120, 200]) => C.pistas(l.map((s, i) => [s, () => vale() && !vuela() && !W.actual && radio([[i % 2 ? 'ada' : 'vega', `${que()}. ${donde(p())}.`]], () => !W.actual)]));
    const ata = () => { cg.pegado = vaga.on; vaga.on = false; cg.atado = true; }, cierra = v => { v.on = false; v.pintada = true; }, remolca = () => { azul.suya = false; azul.chispa = 0; cs.atado = true; };
    /** Lo que pone arriba mientras se busca un corro: de lejos, `lejos`; cerca, que se pare; y dentro, nada: que mire. */
    const guia = (v, lejos, cerca = 'Ponte en el corro y no te muevas.') => { let antes = 0; const q = C.vigila(() => { if (v.hecha) { C.rumbo(null); return q(); } const r = W.actual === v ? null : aqui(v.en, 9) && cap.enSuelo ? cerca : typeof lejos === 'function' ? lejos() : lejos; if (r !== antes) { antes = r; C.rumbo(r); } }); };
    /** La chispa espera encima de un corro. Cuando alguien llega, ya se ha ido al siguiente. */
    let meta = null; const seVa = (a, { alto = 6, seg = 3.8, cerca = 27, di = [], vale = null } = {}) => { if (meta === a) return; meta = a; C.aparte(async () => { await C.hasta(() => azul.percha.position.distanceTo(pos) < cerca); fiu(); C.aparte(() => radio([['sonda', 'Voy, voy.', RADIO], ...di], vale)); await C.vivo(azul.va(a, { alto, seg })); }); };
    const de = (cuando, tras, l, vale = null) => ({ cuando, tras, di: () => radio(l, vale) }), llega = (v, r) => () => cap.enSuelo && aqui(v.en, r);
    // Tuerca cuenta los saltos largos, uno sí y otro no
    let ultimo = -99, reloj = 0; C.vigila(dt => { reloj += dt; }); C.aparte(async () => { for (;;) { const d = await C.evento('caida', d => d.segundos >= 14), i = E.libro || 0, p = C.enPaso; if (!p || p === 'saltar' || p === 'alba' || i >= 5 || reloj - ultimo < 45) continue; ultimo = reloj; E.libro = i + 1; C.aparte(() => radio([['tuerca', `${enLetra(d.segundos)} segundos. ${TUERCA[i]}`]], () => C.enPaso === p && !W.actual?.hecha)); } });
    C.musica(M0); sonda.mirar(null);

    // 1 · treinta metros
    await C.paso('saltar', async () => {
      hora(-30); tope(-8); C.rumbo('Ata a Sputnik.');
      C.deCamino([de(null, 1, [['sputnik', 'Mrrau. «No me he soltado yo. Se ha soltado el suelo.»'], ['tuerca', 'Átalo. Dos nudos. La cuerda es mía, y quiero que vuelva.']], () => vaga.on)]); C.pistas([[45, 'ada', 'El gato flota cerca de ti, a la altura de los ojos.']]);
      await C.toque({ id: 'atar', en: gato.raiz, texto: 'Atar a Sputnik', radio: 3, tol: 0.7, atraves: true }); nudo(); ata(); halo.on = true;
      C.aparte(() => radio([['sputnik', 'Mrrp. «Con un nudo bastaba. Soy de confianza.»'], ['vega', 'Tú pesas ahí kilo y medio. Un salto largo son treinta metros.'], ['ada', 'Y Sputnik, setenta y seis gramos. Lo apunto en su ficha.']], () => !halo.hecha)); seVa(charca.en, { alto: 5, di: [0.8, ['ada', 'En su ficha pone que llegaba a los sitios antes que la pregunta.']], vale: () => !halo.hecha });
      C.rumbo('Salta hacia la luz azul.'); await C.espera(0.6); C.aviso(tactil ? 'Deja pulsado el botón de saltar y suéltalo. El aro dice dónde caes.' : 'Deja pulsado Espacio y suéltalo. El aro dice dónde caes.'); C.pistas([[25, () => cap.enSuelo && radio([['tuerca', tactil ? 'El botón de saltar. Sin soltarlo. Sin soltarlo. Ahora.' : 'Espacio. Sin soltarlo. Sin soltarlo. Ahora.']], () => cap.enSuelo)], [70, () => cap.enSuelo && radio([['vega', 'Mira hacia donde quieras ir. Cuanto más cargas, más lejos.']], () => cap.enSuelo)]]);
      C.aparte(async () => { await C.hasta(() => !cap.enSuelo && A.vuelo === 'salto' && A.aire > 1.8); C.aviso(tactil ? 'En el aire, la palanca da soplidos y corrige el rumbo.' : 'En el aire, las teclas de andar dan soplidos. Con C bajas antes.'); await radio([['tuerca', 'Voy contando. Uno. Dos. Tres. Tú sigue. Yo cojo la escoba.']], () => !cap.enSuelo); await radio([['ada', 'La señal sale de esa luz azul. No. De más a la izquierda. No. De la luz otra vez.']], () => azul.percha.position.distanceTo(halo.en) < 12); });
      for (;;) { const d = await C.loQueSea([C.evento('caida'), C.hasta(() => aqui(halo.en, 14) && cap.enSuelo && { cerca: true })]); if (d.cerca) break; if (d.segundos >= 10) { E.libro = 1; ultimo = reloj; C.aparte(() => radio([['tuerca', `${enLetra(d.segundos)} segundos. ${TUERCA[0]}`]], () => !halo.hecha)); break; } C.aparte(() => radio([['tuerca', `${enLetra(d.segundos)} segundos. Ni para mojar la fregona.`]], () => C.enPaso === 'saltar')); }
    }, { hecho: () => { ata(); hora(-28); } });

    // 2 · el aro
    const pozos = G.lista.filter(g => /^campo/.test(g.id)).sort((a, b) => a.base.distanceTo(halo.en) - b.base.distanceTo(halo.en));
    await C.paso('halo', async () => {
      const no = () => !halo.hecha, fuera = () => no() && W.actual !== halo; tope(12); G.apagados = true; halo.on = true; halo.ritmo = 0.13; guia(halo, 'Sigue la luz azul.'); busca(() => 'El corro', () => halo.en, no); seVa(charca.en, { alto: 5, di: [0.8, ['ada', 'En su ficha pone que llegaba a los sitios antes que la pregunta.']], vale: fuera });
      C.deCamino([de(llega(halo, 9), 0.4, [['vega', 'Un corro rayado en el hielo, con una flecha. Cabe alguien de pie.']], fuera), de(() => W.actual === halo, 0.8, [['vega', 'Así. Cuando no te mueves, el cielo corre.']], () => W.actual === halo && no())]);
      C.aparte(async () => { await C.hasta(() => W.actual === halo && giro.fase > -3 * RAD || halo.hecha); for (const g of pozos) { G.pon[g.id] = 1; await C.espera(0.6); } G.apagados = false; G.pon = {}; });   // sale el sol y los pozos se van encendiendo, uno detrás de otro
      await C.hasta(() => halo.hecha); nota(MI); await radio([1.8, ['sonda', '¿Lo ves? Corre, que se va. No. Espera. No se va.', RADIO], 2, ['ada', 'Hielo en el aire y el sol detrás. Veintidós grados, ni uno más.'], 1.2]);
    }, { hecho: () => { hora(24); G.apagados = false; meta = charca.en; azul.pon(charca.en, { alto: 5 }); }, en: () => A.pon(cap, halo.en.clone().addScaledVector(halo.dir, -11), halo.en.clone().addScaledVector(halo.up, 5)) }); cierra(halo);

    // 3 · la charca
    await C.paso('charca', async () => {
      const no = () => !charca.hecha, lejos = () => !aqui(charca.en, 36), pozo = () => pozos.filter(g => g.on > 0.4 && g.id !== 'campo4' && g.id !== 'campo6').sort((a, b) => a.base.distanceTo(pos) - b.base.distanceTo(pos))[0] || pozos[0]; let aviso = false;
      tope(104); G.apagados = false; G.pon = {}; charca.on = true; guia(charca, () => vuela() ? null : lejos() ? 'Móntate en un géiser.' : 'Sigue la luz azul.'); busca(() => lejos() ? 'El géiser más cercano' : 'El corro está en el hielo liso', () => lejos() ? pozo().base : charca.en, no); seVa(cresta.en, { alto: 6, seg: 4.4, cerca: 24, vale: no });
      C.deCamino([de(null, 0.5, [['vega', 'El sol calienta los pozos y el hielo sale a chorro. Con lo que pesas, te lleva.'], () => { if (!vuela() && lejos()) { aviso = true; return C.decir('tuerca', 'No te subas a eso.', { espera: false }); } }], () => !vuela() && lejos()), { cuando: vuela, tras: 1.6, di: () => radio([['tuerca', aviso ? 'Hmpf. Ya veo que te subes.' : 'Hmpf. Eso no lo he firmado yo.'], 5, ['sputnik', '¡Mrrau! «Aquí detrás se va muy bien. Que nadie frene.»']], () => !cap.enSuelo && no()) }, de(llega(charca, 9), 0.8, [['ada', 'Ese hielo es más viejo que cualquier planeta. Y sirve de espejo.']], no)]);
      await C.hasta(() => charca.hecha); nota(DO); await radio([1.6, ['sputnik', 'Mau. «Ahí abajo hay un gato. Guapísimo.»'], 1.8, ['sonda', 'Arriba y abajo, lo mismo. Corre, mira. No. Mira sin correr.', RADIO], 1.2]);
    }, { en: enCorro(halo), hecho: () => { hora(127); W.aclara(); meta = cresta.en; azul.pon(cresta.en, { alto: 6 }); } }); cierra(charca);

    // 4 · una luz que pasa
    await C.paso('cresta', async () => {
      const no = () => !cresta.hecha, cuello = G.de('cuello'), lejos = () => !aqui(cresta.en, 34); tope(163); cresta.on = true; guia(cresta, () => vuela() ? null : lejos() ? 'Ve al géiser del cuello.' : 'Sigue la luz azul.'); busca(() => lejos() ? 'El géiser del cuello' : 'El corro', () => lejos() ? cuello.base : cresta.en, no);
      seVa(cola.en, { alto: 5, seg: 4.6, cerca: 24, vale: no }); C.deCamino([{ tras: 0.5, di: () => radio([['vega', `Se ha ido al otro bulto. En el cuello hay un géiser que lleva allí. ${donde(cuello.base)}.`]], () => !vuela() && lejos()) }, de(vuela, 5, [['ada', 'Se enganchó a este cometa para descansar un rato. De eso hace veintidós ciclos.'], 0.8, ['tuerca', 'Yo también dije que me sentaba un rato. Hace dieciséis años.']], () => !cap.enSuelo), de(llega(cresta, 7), 0.6, [['ada', 'Otro corro. La flecha no señala a nada.'], 0.6, ['vega', 'Todavía.']], no)]);
      await C.hasta(() => cresta.hecha); nota(LA); await radio([2.2, ['vega', 'Ahora. Ahí delante. Somos nosotros.'], 2.6, ['pulcro', '¡Bip! ¡Saluda! ¡He limpiado los cristales por fuera!'], ['tuerca', 'Los he limpiado yo. Hmpf.'], 3, ['sonda', 'Esa luz es nueva. Va despacio. Me cae bien.', RADIO], 1.2]); await C.hasta(() => !W.pasando || !aqui(cresta.en, 5));
    }, { en: enCorro(charca), hecho: () => { hora(175); meta = cola.en; azul.pon(cola.en, { alto: 5 }); } }); cierra(cresta);

    // 5 · la punta, de noche
    const cima = G.de('cima'), junto = () => azul.lado(cola.en, cola.dir, 1.3, 0.45);
    await C.paso('punta', async () => {
      const no = () => !cola.hecha, lejos = () => !aqui(cola.en, 62), lado = V3().crossVectors(cola.up, cola.dir), corros = [0, 125, 245].map(g => A.posa(cola.en.clone().addScaledVector(cola.dir, Math.cos(g * RAD) * 25).addScaledVector(lado, Math.sin(g * RAD) * 25))); let huidas = 0, viene = false;
      hora(Math.max(giro.fase / RAD, 172)); tope(185.5); cola.on = true; G.pon.cima = 2; guia(cola, () => vuela() ? null : lejos() ? 'Ve al géiser de la cima.' : huidas > 1 ? 'Párate en el corro.' : 'Sigue la luz azul.'); busca(() => lejos() ? 'El géiser de la cima' : 'El corro', () => lejos() ? cima.base : cola.en, no);
      C.deCamino([{ tras: 0.5, di: () => radio([['vega', 'La luz azul se ha parado en la punta. Allí ya es de noche.'], () => !vuela() && lejos() && C.decir('vega', `El géiser de la cima aún guarda calor del día. ${donde(cima.base)}.`, { espera: false })], () => !vuela() && lejos()) }, de(vuela, 6, [['sputnik', 'Miau. «No se ve nada. Yo sí, claro. Pero no digo qué.»']], () => !cap.enSuelo), de(() => cap.enSuelo && aqui(cola.en, 40) && !aqui(cola.en, 3) && A.quieto > 6, 0, [['sonda', 'Ahí no. Un poco más allá. Donde el corro.', RADIO]], () => no() && W.actual !== cola), de(() => W.actual === cola && cap.pitch < 0.7, 1.4, [['sonda', 'Arriba. No. Más arriba.', RADIO]], () => cap.pitch < 0.7)]);
      // si la persiguen, llega antes; si se paran a mirar, viene
      C.aparte(async () => { for (;;) { await C.hasta(() => cola.hecha || !viene && azul.percha.position.distanceTo(pos) < 13); if (cola.hecha) return; if (W.actual === cola) { viene = true; azul.chispa = 0.12; await C.vivo(azul.va(azul.lado(cola.en, cola.dir, 3, -10), { seg: 5, arco: 4 })); await C.hasta(() => cola.hecha || W.actual !== cola && !aqui(cola.en, 4)); if (cola.hecha) return; viene = false; azul.chispa = 1; continue; }
        const s = corros.filter(p => p.distanceTo(azul.percha.position) > 12).sort((a, b) => b.distanceTo(pos) - a.distanceTo(pos))[0]; fiu(); const n = huidas++; C.aparte(() => radio([['sonda', 'Voy, voy.', RADIO], ...(n === 1 ? [0.6, ['vega', 'No la persigas. Párate cerca y vendrá.']] : n === 3 ? [['tuerca', 'Es como el gato. Haz como que no miras.']] : [])], no)); await C.vivo(azul.va(s, { alto: 3.4, seg: 2.4, arco: 3 })); } });
      await C.hasta(() => cola.hecha); nota(MI_, 1.2); C.rumbo(null); azul.chispa = 0; await C.espera(2.6); await C.vivo(azul.va(azul.lado(pos, cola.dir, 1.3, 0.5), { seg: 4.6, arco: 1, pausa: 2.6 })); C.musica(M1);
      const sombra = S.capitan.cabeza.clone().addScaledVector(contra(), 30).addScaledVector(cola.dir, 6);   // donde se juntan todos los rayos, que es la sombra del cometa en su cola
      await C.charla([1, ['sonda', 'Voy, voy. No. Espera.'], 0.8, () => { C.mira(sombra, 2.6); }, 1.8, ['sonda', 'Ahí. La manchita del centro. Somos tú y yo.', { mira: sombra }], 3.2, () => C.mira(sonda.cara, 1.6)]);
      const r = await C.elige('sonda', 'Te he visto parar en todos. ¿Con cuál te quedas?', ['El aro del sol.', 'La charca.', 'Cuando pasamos nosotros.']);
      await C.charla([['sonda', ['Ese sale casi todos los días. No me he perdido ninguno.', 'Al principio creía que había otra sonda debajo. Nos saludábamos.', 'Yo también. Era la primera vez que pasaba alguien.'][r], { gesto: 'si' }], ['sonda', 'Antes llegaba corriendo, decía «precioso» y ya estaba en otro sitio. No vi nada.'], ['sonda', 'Me enganché para descansar un rato. Un rato. Veintidós ciclos.'], ['sputnik', 'Prrr. «A eso yo lo llamo siesta.»']]);
    }, { en: enCorro(cresta), hecho: () => { hora(187.5); azul.chispa = 0; azul.pon(junto()); C.musica(M1); } }); cierra(cola);

    // 6 · la cuerda
    const proa = G.de('proa'), orilla = G.de('orilla');
    await C.paso('cuerda', async () => {
      hora(Math.max(187.5, giro.fase / RAD)); tope(204); G.pon.cima = 1; C.rumbo(null); sonda.gancho = 0;
      await C.charla([() => { so.ruido({ hz: 2600, a: 900, q: 1.4, dura: 0.5, fuerza: 0.07, eco: 0.2 }); so.golpe({ tipo: 'metal', fuerza: 0.35, hz: 1.5 }); azul.resbala(cola.dir, 0.3); }, 0.7, ['sonda', 'Ay. Otra vez. Se me suelta el gancho.', { gesto: 'susto' }], ['vega', 'El cometa adelgaza cada vez que pasa junto al sol. Por ese lado, un metro por vuelta.'], ['sonda', 'En la otra punta el hielo es de los buenos. Y el sol no se pone: da la vuelta entera.'], ['sonda', 'Pero si me suelto, corro. Y si corro, ya no veo nada.'], 1.2, ['sputnik', 'Miau. «Te dejo mi cuerda. Soy así.»'], ['tuerca', 'Es mía. Hmpf. Hay veinte metros. Dan para dos.']]);
      C.rumbo('Ata la cuerda al gancho.'); C.pistas([[40, 'tuerca', 'El gancho lo lleva delante, a la altura de tus rodillas.']]); await C.toque({ id: 'atar2', en: azul.percha, texto: 'Atar la cuerda al gancho', radio: 2.8, tol: 0.7, atraves: true }); nudo(); so.golpe({ tipo: 'metal', fuerza: 0.2 }); cs.pegado = true; remolca();
      tope(287); W.prisa = 1.6; C.rumbo('Espera a que amanezca.'); C.aparte(() => radio([['sonda', 'Aprieta. No. Espera. Así.'], ['sonda', 'El géiser de ahí abajo se enciende al amanecer. Hay que esperar un rato.'], 1.6, () => { [MI, DO, LA].forEach((hz, i) => so.campana({ hz, dura: 2.4, fuerza: 0.022, retraso: i * 0.9, eco: 2 })); }, 3, ['sonda', 'A esta hora me llaman.'], ['ada', '¿Quién?'], ['sonda', 'No sé. Antes salía corriendo a ver. Ahora digo «voy, voy» y me quedo otro poco.'], 0.8, ['sputnik', 'Mrrp. «Yo tampoco voy cuando me llaman.»']]));
      await C.hasta(() => giro.fase > 271 * RAD); W.prisa = 1;
    }, { en: conElla(cola), hecho: () => { hora(284); G.pon.cima = 1; cs.pegado = true; remolca(); } });

    // 7 · con ella detrás
    const suyo = azul.lado(alba.en, alba.dir, 2.7, 0);
    await C.paso('remolque', async () => {
      const cerca = () => aqui(alba.en, 60), medio = () => aqui(orilla.base, 62); if (giro.fase < 271 * RAD) hora(284); tope(303); alba.pintada = true; alba.doble = 2.7; G.pon.orilla = 0; let antes = 0; const lleva = g => vuela() && A.chorro === g; C.aparte(async () => { await C.hasta(() => cap.enSuelo && medio()); await C.espera(1.2); G.pon.orilla = 1; });   // el de la orilla revienta cuando ya se está allí
      C.vigila(() => { if (C.enPaso !== 'remolque') return; const r = vuela() ? null : cerca() ? 'Lleva a Cometa Azul hasta los corros.' : medio() ? 'Ahora, el géiser de la orilla.' : 'Lleva a Cometa Azul al géiser.'; if (r !== antes) { antes = r; C.rumbo(r); } }); busca(() => cerca() ? 'Los corros' : 'El géiser', () => cerca() ? alba.en : medio() ? orilla.base : proa.base, () => true, [35, 80, 140, 210]);
      C.deCamino([{ tras: 0.8, di: () => radio([['vega', `Ya le da el sol al géiser. ${donde(proa.base)}.`], ['tuerca', 'Con calma. Lo que llevas atado frena más tarde que tú.']], () => !vuela() && !medio()) }, de(() => lleva(proa), 1.6, [['sonda', 'Mira abajo, de espaldas al sol. Tres sombras. La pequeña es el gato.']], () => lleva(proa) && piezas.solEn(pos) > 0.5), de(() => lleva(proa) && !aqui(proa.base, 36), 0, [['sonda', 'Qué despacio. Este trozo antes lo hacía en nada.']], () => !cap.enSuelo), de(() => lleva(orilla), 5, [['sonda', 'Todo eso de ahí abajo es azul por dentro. No lo sabía nadie. Ahora lo sabemos dos.'], 1.2, ['sputnik', 'Prrr. «Tres. Que os lo tenga que decir un gato.»']])]);
      await C.hasta(() => cap.enSuelo && aqui(alba.en, 9));
    }, { en: conElla(cola), hecho: () => { hora(300); cs.pegado = false; alba.pintada = true; alba.doble = 2.7; } });

    // 8 · una vuelta entera
    const clavo = azul.lado(alba.en, alba.dir, 2.7 + 1.5, -0.6), clavada = () => { cs.quieta = true; azul.suya = true; azul.chispa = 0; azul.pon(suyo, { mira: null }); clava(clavo); sonda.gancho = 1; };
    await C.paso('alba', async () => {
      tope(303); C.rumbo(null); cs.quieta = true; azul.suya = true; await C.vivo(azul.va(suyo, { seg: 3.2, arco: 1.2, pausa: 2.4 }));
      await C.charla([['sonda', 'Aquí. Este corro es el mío.'], ['sonda', 'El otro lo rayé hace once ciclos. Por si venía alguien.', { mira: alba.en }], 1.4, ['sonda', 'El gancho, rápido. No. Espera. Donde el hielo sea azul.', { mira: clavo }]]);
      brillo.late(clavo.clone().addScaledVector(alba.up, 0.02), 0.42); C.rumbo('Clava el gancho en el hielo.'); C.pistas([[35, 'vega', 'Junto a Cometa Azul, donde el hielo azul asoma.']]); await C.toque({ id: 'clavar', en: clavo.clone().addScaledVector(alba.up, 0.15), texto: 'Clavar el gancho', mantener: 1.6, radio: 3, tol: 0.7, atraves: true }); C.rumbo(null); C.pistas([[60, 'vega', 'Tu corro es el que está vacío.']]);
      clava(clavo); await C.anima(0.24, k => { clavado.raiz.position.copy(clavo).addScaledVector(alba.up, 0.5 * (1 - k * k)); }); brillo.tam = 1.5; brillo.late(null, 0); so.golpe({ tipo: 'metal', fuerza: 0.8 }); so.ruido({ hz: 700, a: 260, q: 0.9, dura: 0.7, fuerza: 0.12, eco: 0.3 }); so.tono({ hz: 64, a: 40, dura: 0.5, fuerza: 0.12 }); sonda.gancho = 1;
      await C.charla([0.8, ['tuerca', '¿Y mi cuerda?'], ['sonda', 'Me viene bien. Así sé hasta dónde puedo correr.', { gesto: 'si' }], ['tuerca', 'Hmpf. Quédatela.']]); alba.on = true; guia(alba, 'Ponte en tu corro y no te muevas.', 'Ponte en tu corro y no te muevas.');
      await C.hasta(() => alba.hecha); C.rumbo(null); const f0 = giro.fase; tope(null); let k = 0; C.vigila(() => { const v = (giro.fase - f0) / TAU; if (k < 4 && v > 0.08 + k * 0.22) nota([MI, DO, LA, MI_][k++], k === 4 ? 1.2 : 1); });
      await C.hasta(() => { const h = (giro.fase / RAD) % 360; return giro.fase - f0 > TAU * 0.97 && h > 60 && h < 86 || alba.visto > 12 && !aqui(alba.en, 4); }); alba.on = false; giro.tope = Math.max(giro.fase + 0.03, (Math.ceil((giro.fase / RAD - 84) / 360) * 360 + 72) * RAD);   // a esa hora el sol queda detrás del géiser de volver
      await C.espera(1.4); await C.charla([['sonda', 'Una vuelta entera. Y no ha pasado nada.'], 1.4, ['sonda', 'Precioso.', { gesto: 'si' }], 1]);
    }, { en: () => A.pon(cap, azul.lado(alba.en, alba.dir, -1.5, -4), mirando(alba)), hecho: () => { const h = (giro.fase / RAD) % 360; hora(h > 55 && h < 90 ? h : 72); alba.pintada = true; alba.doble = 2.7; clavada(); } }); alba.on = false;

    // 9 · el papel de la espalda
    const suP = azul.percha.position; await C.paso('tapa', async () => {
      tope(giro.fase / RAD + 2); C.rumbo('Habla con Cometa Azul.'); await C.hasta(() => cap.enSuelo && suP.distanceTo(pos) < 4.5); C.rumbo(null);
      await C.charla([['sonda', 'Llevo un papel en la espalda. Lo leí a la carrera y no me enteré.'], ['sonda', 'Léelo tú. Despacio.']]); azul.mira = suP.clone().addScaledVector(V3().subVectors(suP, pos), 4); C.rumbo('Abre la tapa.'); await C.espera(1.6);
      await C.toque({ id: 'tapa', en: suP.clone().addScaledVector(alba.up, 0.1), texto: 'Abrir la tapa', radio: 2.6, tol: 0.7, atraves: true }); C.rumbo(null); so.golpe({ tipo: 'metal', fuerza: 0.3, hz: 1.6 }); await C.anima(0.8, k => { sonda.tapa = k; }); await C.espera(0.7); await C.pliegue(); azul.mira = null; await C.espera(1.2); C.aparte(() => C.anima(0.6, k => { sonda.tapa = 1 - k; }));
      await C.charla([['sonda', '«El corto es ese.» Fui por ese. No. Espera. Fui por los dos.', { gesto: 'duda' }], ['ada', 'Un consejo de camino. Y sin decir de qué camino.']]);
    }, { en: conElla(alba) });

    // 10 · la esquirla
    const r = cosas.recuerdo; await C.paso('esquirla', async () => {
      tope(giro.fase / RAD + 2); await C.hasta(() => suP.distanceTo(pos) < 6); await C.charla([['sonda', 'Toma. Es de lo azul de dentro. Lleva su colita y todo.', { mira: r.grupo }], ['pulcro', '¡Bip! ¡Hielo sucio! ¡En un tarro! ¡Y con la tapa puesta!']]); r.grupo.visible = true; brillo.late(r.grupo.position.clone().addScaledVector(alba.up, 0.06), 0.2); so.campana({ hz: 2093, dura: 1.2, fuerza: 0.05 }); C.rumbo('Coge la esquirla.'); C.pistas([[40, 'sputnik', 'Mrrp. «Está en el suelo, entre los dos corros. Brilla.»']]); await C.coge(r); brillo.late(null, 0); C.recuerdo(); C.rumbo(null);
      for (const [i, hz] of [MI, DO, LA, MI_].entries()) so.campana({ hz, dura: 3.4, fuerza: 0.05, retraso: i * 0.85, eco: 2 }); await C.espera(3.4); await C.charla([['sonda', 'Vuelve cuando quieras. No hace falta que corras.', { gesto: 'saludo' }]]);
    }, { en: conElla(alba) });
    if (!(E.libro >= 5)) E.libro = 5; W.libre = true; for (const v of W.lista) v.on = v !== alba; tope(giro.fase / RAD + 3); C.aparte(async () => { await C.hasta(() => !aqui(alba.en, 26) || vuela()); tope(null); alba.on = true; });
    // hasta que se va, el sol se queda detrás del géiser: así se ve
    G.pon.regreso = 2; C.musica(M1); { let antes = 0; C.vigila(() => { const r = vuela() ? null : aqui(puntos.entrada, 45) || E.vuelto ? 'Vuelve a la Libélula cuando quieras.' : 'Vuelve a la Libélula. Un géiser va hacia allí.'; if (r !== antes) { antes = r; C.rumbo(r); } }); } if (aqui(alba.en, 30)) C.aparte(() => radio([1.2, ['vega', `Hay un géiser que lleva hasta la Libélula. ${donde(G.de('regreso').base)}.`]], () => cap.enSuelo));
    if (!E.vuelto) C.aparte(async () => { const d = await C.evento('caida', d => d.motivo === 'chorro' && d.segundos > 30); E.vuelto = 1; C.guarda(); await C.radio([['tuerca', `${enLetra(d.segundos)} segundos. ${TUERCA[5]}`]]); });
  },
  /** Cuando se vuelve de visita: está en otro corro, y no tiene prisa. */
  visita(C) {
    const E = C.estado, v = E.visitas = (E.visitas || 1) + 1, { andares: A, vistas: W } = C.piezas, { azul, cs } = C.cosas, w = W.lista[(v + 2) % 5], sitio = azul.lado(w.en, w.dir, w.id === 'alba' ? 2.7 : 1.5, 0.3); C.guarda();
    azul.pon(sitio, { mira: null }); C.cosas.clava(A.posa(sitio.clone().addScaledVector(w.dir, -1.6))); cs.estira();
    const D = [v === 2 ? 'Has vuelto. ¿Corriendo? No. Espera. No me lo digas.' : 'Otra vez aquí. Yo también.', 'Hoy toca este corro. Mañana, el siguiente. Tengo la agenda llena.', 'He contado los pasos de un corro a otro. Luego se me ha olvidado, y los he vuelto a contar.', 'La cuerda va bien. Solo he llegado al final una vez.', 'Me han vuelto a llamar. He dicho «voy, voy».', 'Si te pones ahí, se ve. Si no te pones, también. Pero menos.'];
    C.usa({ id: 'cometa', en: azul.percha, texto: 'Hablar con Cometa Azul', radio: 2.8, tol: 0.5, atraves: true, hacer: (_, n) => C.charla([['sonda', D[n % D.length], { gesto: n % 2 ? 'si' : 'saludo' }]]) });
    C.aparte(() => C.radio([1.5, ['vega', `La luz azul está en el corro ${{ halo: 'del aro', charca: 'de la charca', cresta: 'de la cresta', cola: 'de la punta', alba: 'del sol que no se pone' }[w.id]}.`]]));
  },

  // ——— de vuelta ———
  async vuelta(C) {
    await C.charla([
      ['pulcro', '¡Bip! ¡Nieve sucia en la entrada! ¡Y se está evaporando sola! ¡Ejemplar!'],
      ['tuerca', 'Vuelves sin mi cuerda. Hmpf. Está bien donde está.'],
      ['ada', '«El camino corto es ese.» Me gustaría saber de dónde a dónde.', { gesto: 'duda' }],
      ['sputnik', 'Prrr. «He pesado setenta y seis gramos. No lo borréis de la ficha.»'],
    ]);
  },
};
