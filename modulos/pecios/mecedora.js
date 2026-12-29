// La Mecedora: la nave de alguien que cruzaba la galaxia solo y un día fueron tres.
// Llega apagada y sin gravedad. Se enciende meciéndose en el sillón del capitán, que lleva una dinamo.
import * as THREE from 'three';
import * as K from './kit.js';
import { mat, obra, retales } from './obra.js';
import * as C from './cosas.js';
import * as M from './mecedora-muebles.js';
import * as D from './dibujos.js';
import { casco, salas, REC, Z, PALETA, VENTANA, cocF, ladoF, absideF, proaF } from './mecedora-casa.js';
const { lugar, por, mezcla } = K, { PI, sin, cos, abs, max, min } = Math, TAU = PI * 2;

export const ficha = { id: 'mecedora', nombre: 'La Mecedora', clase: 'pecio', mundo: null, gravedad: 0, entorno: 'espacio', entrada: { x: 1.6, y: .3, z: 11.5, yaw: .12 } };

/* -------------------------------------------------------------- papeles */
function papeles(S) {
  const az = S.azar('ceras'), px = 420, L = (w, h, f) => S.lamina(Math.round(w * px), Math.round(h * px), f), t = (x, s, a, b, w, q, o) => D.aMano(x, s, a, b, w, q, o);
  return {
    familia: L(.3, .22, (x, w, h) => { D.hoja(x, w, h); D.sol(x, az, w * .14, h * .2, h * .08); D.persona(x, az, w * .42, h * .9, h * .62, '#8258c0', '#3f3a52'); D.persona(x, az, w * .64, h * .9, h * .56, '#4f9f7c', '#e08a3c'); D.persona(x, az, w * .53, h * .92, h * .24, '#d8566f', '#e2bf45'); D.nana(x, az, w * .84, h * .42, h * .11); }),
    casa: L(.3, .22, (x, w, h) => { D.hoja(x, w, h, '#efe9f6'); D.nave(x, az, w * .5, h * .52, h * .38); for (const [a, b, r] of [[.12, .2, .07], [.88, .16, .09], [.9, .8, .06], [.08, .78, .05]]) D.estrella(x, az, w * a, h * b, h * r); }),
    gato: L(.21, .21, (x, w, h) => { D.hoja(x, w, h, '#f6ecdc'); D.gato(x, az, w * .45, h * .6, h * .2); t(x, 'MIAO', w * .14, h * .22, w * .7, h * .17, { color: '#4a78c8' }); }),
    medio: L(.3, .22, (x, w, h) => { D.hoja(x, w, h, '#f4eee2'); D.persona(x, az, w * .3, h * .9, h * .6, '#8258c0', '#3f3a52'); D.cera(x, az, [[w * .55, h * .9], [w * .6, h * .5], [w * .72, h * .42]], '#4f9f7c', h * .03); }),
    lista: L(.17, .26, (x, w, h) => { D.hoja(x, w, h, '#fbf6ea'); x.strokeStyle = '#c9b8dc'; x.lineWidth = 1; for (let i = 2; i < 13; i++) { x.beginPath(); x.moveTo(0, h * i * .08); x.lineTo(w, h * i * .08); x.stroke(); } let y = h * .11; const q = h * .066; y = t(x, 'SE VIENE', w * .08, y, w * .9, q * 1.1, { color: '#8258c0' }); for (const s of ['las tazas, las tres', 'la manta buena', 'el cuaderno azul']) y = t(x, '· ' + s, w * .08, y, w * .88, q); y = t(x, 'SE QUEDA', w * .08, y + q * .3, w * .9, q * 1.1, { color: '#d8566f' }); for (const s of ['el sillón (no pasa', '  por la puerta)', 'las estrellas del techo', 'Nana, que estaba antes']) y = t(x, (s[0] === ' ' ? '' : '· ') + s, w * .08, y, w * .88, q); }),
    marcas: L(.1, .86, (x, w, h) => { x.fillStyle = '#d9c8ee'; x.fillRect(0, 0, w, h); const Y = c => h * (1 - (c - 36) / 86 * 1.0); for (const [c, s] of [[52, '52'], [61, '61'], [70, '70'], [77, '77*'], [82, '82'], [112, 'ay']]) { if (c > 100) continue; D.cera(x, az, [[w * .05, Y(c)], [w * .55, Y(c) + (az() - .5) * 4]], '#6b5399', 3); t(x, s, w * .6, Y(c) + 5, w * .4, 17, { color: '#4a3d66' }); } }),
    nota: L(.2, .27, (x, w, h) => { D.hoja(x, w, h, '#f7efdf'); let y = h * .17; for (const s of ['Me he cambiado de nave.', 'Ahora somos tres y aquí', 'cabíamos dos y medio.', 'Coged lo que queráis.', '', 'La que canta es Nana:', 'esa no es nuestra,', 'estaba antes.']) y = t(x, s, w * .09, y, w * .84, h * .083); D.persona(x, az, w * .82, h * .95, h * .1, '#d8566f', '#e2bf45'); }),
    dinamo: L(.3, .2, (x, w, h) => { D.hoja(x, w, h, '#efe9f6'); const c = '#4a3d66'; D.cera(x, az, [[w * .1, h * .66], [w * .2, h * .74], [w * .32, h * .66]], c, 4); D.cera(x, az, [[w * .16, h * .7], [w * .16, h * .5], [w * .27, h * .5], [w * .3, h * .24]], c, 4); for (const s of [-1, 1]) D.cera(x, az, [[w * .21 + s * w * .09, h * .86], [w * .21 + s * w * .15, h * .86], [w * .21 + s * w * .13, h * .81]], '#d8566f', 3); t(x, '=', w * .43, h * .62, w * .1, h * .3, { color: c }); D.sol(x, az, w * .74, h * .42, h * .13); t(x, 'seis vaivenes: una noche', w * .5, h * .92, w * .48, h * .13, { color: c }); }),
    no: L(.09, .035, (x, w, h) => { x.fillStyle = '#efe6d4'; x.fillRect(0, 0, w, h); t(x, 'NO', w * .5, h * .8, w * .9, h * .8, { alinea: 'center', color: '#b4485c' }); }),
    tampoco: L(.13, .035, (x, w, h) => { x.fillStyle = '#efe6d4'; x.fillRect(0, 0, w, h); t(x, 'ESTE TAMPOCO', w * .5, h * .76, w * .94, h * .7, { alinea: 'center', color: '#b4485c' }); }),
    vale: L(.13, .035, (x, w, h) => { x.fillStyle = '#efe6d4'; x.fillRect(0, 0, w, h); t(x, 'VALE, ESTE SÍ', w * .5, h * .76, w * .94, h * .7, { alinea: 'center', color: '#3c7f62' }); }),
    copiloto: L(.26, .09, (x, w, h) => { x.fillStyle = '#5f4a8e'; x.fillRect(0, 0, w, h); x.fillStyle = '#e3d5f5'; x.font = `700 ${h * .42}px ${D.TITULO}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('COPILOTO', w / 2, h * .54, w * .94); D.estrella(x, az, w * .88, h * .3, h * .26); }),
    coged: L(.34, .12, (x, w, h) => { x.fillStyle = '#f4eee2'; x.fillRect(0, 0, w, h); t(x, 'COGED LO QUE QUERÁIS', w * .5, h * .5, w * .9, h * .34, { alinea: 'center' }); t(x, 'pero de uno en uno', w * .5, h * .86, w * .8, h * .26, { alinea: 'center', color: '#8258c0' }); }),
    juguetes: L(.34, .12, (x, w, h) => { x.fillStyle = '#f4eee2'; x.fillRect(0, 0, w, h); t(x, 'JUGUETES', w * .5, h * .5, w * .9, h * .4, { alinea: 'center' }); t(x, 'caja 3 de 9', w * .5, h * .86, w * .8, h * .28, { alinea: 'center', color: '#8258c0' }); }),
    cables: L(.34, .12, (x, w, h) => { x.fillStyle = '#f4eee2'; x.fillRect(0, 0, w, h); t(x, 'CABLES', w * .5, h * .5, w * .9, h * .4, { alinea: 'center' }); t(x, 'por si acaso', w * .5, h * .86, w * .8, h * .28, { alinea: 'center', color: '#8258c0' }); }),
    cocina: L(.34, .12, (x, w, h) => { x.fillStyle = '#f4eee2'; x.fillRect(0, 0, w, h); t(x, 'COCINA', w * .5, h * .5, w * .9, h * .4, { alinea: 'center' }); t(x, 'frágil. bueno, ya no', w * .5, h * .86, w * .8, h * .28, { alinea: 'center', color: '#8258c0' }); }),
    buzon: L(.2, .07, (x, w, h) => { x.fillStyle = '#f3e9dc'; x.fillRect(0, 0, w, h); t(x, 'Publicidad no. Cuentos sí.', w * .5, h * .66, w * .92, h * .52, { alinea: 'center' }); }),
    nombre: L(1.5, .34, (x, w, h) => { x.fillStyle = '#efe4d6'; x.fillRect(0, 0, w, h); x.strokeStyle = '#8467c4'; x.lineWidth = 6; x.strokeRect(9, 9, w - 18, h - 18); t(x, 'La Mecedora', w * .5, h * .7, w * .8, h * .66, { alinea: 'center', peso: 700, color: '#5a4390' }); for (const s of [.085, .915]) D.estrella(x, az, w * s, h * .5, h * .16, '#d8864a'); }),
    letras: 'NANA'.split('').map((l, i) => L(.055, .055, (x, w, h) => { const c = ['#d8566f', '#4a78c8', '#4f9f7c', '#8258c0'][i]; x.fillStyle = '#f0dfc6'; x.fillRect(0, 0, w, h); x.strokeStyle = c; x.lineWidth = w * .08; x.strokeRect(w * .06, w * .06, w * .88, h * .88); x.fillStyle = c; x.font = `800 ${h * .72}px ${D.TEXTO}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(l, w / 2, h * .54); })),
    cinco: L(.12, .17, (x, w, h) => { D.hoja(x, w, h, '#abc8ec'); D.estrella(x, az, w * .5, h * .4, h * .2, '#f4eee2'); t(x, 'Buenas noches, nave', w * .5, h * .82, w * .86, h * .13, { alinea: 'center' }); }),
  };
}
const hoja = (w, h, m) => [[new THREE.PlaneGeometry(w, h), m]];

/* ------------------------------------------------------- cosas que flotan */
/** Lo que no está sujeto flota hasta que vuelve la gravedad; entonces cada cosa cae a su sitio, y no al suelo. */
function sueltos(S) {
  const L = [], q = new THREE.Quaternion(), v = new THREE.Vector3(), eje = new THREE.Vector3(); let posadas = false;
  return {
    pon(id, partes, casa, aire, op = {}) {
      const g = S.movil(C.compacta(partes), { en: { x: aire[0], y: aire[1], z: aire[2] }, zona: op.zona });
      const a = S.azar(id), o = { id, g, op, p: new THREE.Vector3(...aire), aire: new THREE.Vector3(...aire), vel: new THREE.Vector3(), casa: casa && lugar(...casa), cp: new THREE.Vector3(), cq: new THREE.Quaternion(), giro: new THREE.Vector3(a() - .5, a() - .5, a() - .5).normalize(), w: .05 + a() * .12, f: a() * TAU, k: 0, espera: .2 + a() * 1.6, r: op.r || .16 };
      if (o.casa) o.casa.decompose(o.cp, o.cq, v); o.aq = new THREE.Quaternion().setFromEuler(new THREE.Euler(a() * 6, a() * 6, a() * 6)); g.quaternion.copy(o.aq); L.push(o); return g;
    },
    /** yaEstaba: al volver a entrar con la nave encendida, todo está ya en su sitio. */
    posar(yaEstaba) { posadas = true; if (yaEstaba) for (const o of L) if (o.casa) { o.k = 1; o.g.position.copy(o.cp); o.g.quaternion.copy(o.cq); } },
    tocar(id, fuerza = .5) { const o = L.find(x => x.id === id); if (o) o.vel.addScaledVector(S.capitan.mira, fuerza), o.w = min(1.6, o.w + .5); },
    actualizar(dt, t) {
      for (const o of L) {
        if (posadas && o.casa) { if (o.k >= 1) continue; if ((o.espera -= dt) > 0) { mueve(o, dt, t); continue; } if (!o.de) { o.de = o.g.position.clone(); o.dq = o.g.quaternion.clone(); } o.k = min(1, o.k + dt / (1.5 + (o.op.lento || 0))); const k = K.suave(0, .82, o.k), bote = o.k > .82 ? .018 * sin((o.k - .82) / .18 * PI) : 0; o.g.position.lerpVectors(o.de, o.cp, k); o.g.position.y += bote + .12 * sin(k * PI) * (o.de.y < o.cp.y ? 1 : .2); o.g.quaternion.slerpQuaternions(o.dq, o.cq, K.suave(0, .9, o.k)); if (o.k >= 1) { o.g.position.copy(o.cp); o.g.quaternion.copy(o.cq); S.sonido.golpe({ tipo: o.op.suena || 'madera', en: o.g.position }); } continue; }
        mueve(o, dt, t);
      }
    },
  };
  function mueve(o, dt, t) {
    v.copy(S.capitan.pos); v.y = S.capitan.pos.y; const d = o.p.distanceTo(v), R = o.r + .42; if (d < R && d > 1e-3) o.vel.addScaledVector(v.sub(o.p).negate().normalize(), (R - d) * 5 * dt), o.w = min(1.2, o.w + dt);
    o.vel.addScaledVector(v.copy(o.aire).sub(o.p), dt * .12); o.vel.multiplyScalar(Math.exp(-dt * .5)); if (o.vel.lengthSq() > 1.4) o.vel.setLength(1.18); o.p.addScaledVector(o.vel, dt); if (o.op.caja) o.p.clamp(o.op.caja[0], o.op.caja[1]); o.w = max(.04, o.w - dt * .05);
    o.g.position.copy(o.p); o.g.position.y += .025 * sin(t * .5 + o.f); eje.copy(o.giro); q.setFromAxisAngle(eje, o.w * dt); o.g.quaternion.premultiply(q);
  }
}
const cajaDe = (a, b) => [new THREE.Vector3(...a), new THREE.Vector3(...b)];

/* ------------------------------------------------------------- amueblar */
function amueblar(S, P, F) {
  const az = S.azar('mecedora-muebles'), O = obra(S, { choca: false }), color = retales(PALETA, az, { luz: .04 }), choque = (w, h, d, x, y, z, ry = 0) => S.choque(K.caja(w, h, d, 0, { apoyada: true }), { en: { x, y, z, ry } }), en = z => ({ zona: z });
  const pega = (partes, p, n, z, gira = 0) => O.pon(partes, K.contra(p, n, gira), en(z)), cosas = {};

  /* recibidor */
  { const z = 'recibidor', x = -REC.W + .2; O.pon([[K.une([K.caja(.34, .03, 1.0, .008), lugar(0, .43, 0)], [K.caja(.32, .03, .98, .006), lugar(0, .06, 0)], ...[-.49, 0, .49].map(q => [K.caja(.33, .42, .026, .006, { apoyada: true }), lugar(0, 0, q)])), mat.madera(M.MIEL)], [K.une([K.bloque(.33, .055, .98, .024, 3), lugar(0, .468, 0)]), mat.tela('#a78be0')]], [x, 0, -1.05], en(z)); choque(.36, .5, 1.02, x, 0, -1.05);
    O.pon(C.bota('#e3bd77', .72), [x + .02, .078, -1.3, 0, PI / 2 - .1], en(z)); O.pon(C.bota('#e3bd77', .72), [x + .03, .078, -1.21, 0, PI / 2 + .25], en(z));
    // tres perchas altas y una a la altura de quien mide setenta
    O.pon([[K.caja(.03, .1, .92, .01), mat.madera(M.NOGAL)]], [-REC.W + .075, 1.62, -1.08], en(z)); for (const q of [-.34, 0, .34]) O.pon([[K.une(K.tubo(K.curva([[0, 0, 0], [.055, -.01, 0], [.075, .03, 0]], 8), .008), [K.esfera(.013, 10), lugar(.076, .034, 0)]), mat.laton()]], [-REC.W + .09, 1.61, -1.08 + q], en(z));
    O.pon([[K.caja(.026, .075, .24, .01), mat.madera('#ecaabb')], [K.une(K.tubo(K.curva([[.01, 0, 0], [.045, -.008, 0], [.06, .022, 0]], 8), .0065), [K.esfera(.011, 10), lugar(.061, .025, 0)]), mat.laton()]], [-REC.W + .06, .98, -.42], en(z));
    // un chubasquero que se ha quedado pequeño
    const cs = (u, v) => { const a = TAU * u, r = mezcla(.045, .125, K.suave(0, 1, v)) * (1 + .05 * sin(a * 5 + v * 3) * v); return [.02 + max(-.02, cos(a) * r * .55), -.01 - v * .36, sin(a) * r]; }; O.pon([[K.superficie(cs, 26, 10, { gira: true }), mat.liso('#e3bd77', { doble: true, rugosidad: .35 })], ...[-1, 1].map(s => [K.tubo(K.curva([[.03, -.05, s * .05], [.045, -.13, s * .11], [.04, -.23, s * .135]], 8), t => .034 - .006 * t, { lados: 10 }), mat.liso('#e3bd77', { rugosidad: .35 })]), [K.une(...[.1, .18, .26].map(y => [K.esfera(.008, 8), lugar(.075 + y * .06, -y, 0)])), mat.liso('#8467c4')]], [-REC.W + .11, .985, -.42], en(z));
    // las marcas de crecer, en el marco
    pega(hoja(.1, .86, P.marcas), [.665, .36 + .43, Z.recB + .0205], [0, 0, 1], z); O.pon(C.cajaCarton(.44, .32, .36, { abierta: false, lam: { m: P.cables, prop: .35 } }), [.84, 0, -1.62, 0, -PI / 2 + .12], en(z)); choque(.38, .33, .46, .84, 0, -1.62);
    O.pon(C.trenzada(.36, ['#8467c4', '#c9b3f2', '#6b5399', '#e3d5f5'], .06), [0, .002, -1.0, 0, 0, 0, [1, 1, 1.5]], en(z)); }

  /* cocina */
  { const z = 'cocina', e = [-2.68, 0, -3.13]; O.pon(M.encimera(az), [...e, 0, PI / 2], en(z)); choque(.58, .92, 1.26, -2.4, 0, e[2]);
    const h = .8975 + .0175; O.pon(C.tetera('#d49674', 1.05), [-2.43, h + .028, -3.44, 0, 2.4], en(z)); O.pon(C.maceta(az, { r: .06, h: .1, alto: .22, hojas: 16, c: '#8467c4' }), [-2.52, h, -2.62], en(z)); O.pon(C.botella('#86b9aa'), [-2.56, h, -3.66], en(z)); O.pon(C.botella('#e3bd77', .19, .031), [-2.49, h, -3.7], en(z));
    // balda con tarros y ganchos de tazas: dos altos, uno bajo, y ninguno ocupado
    O.pon([[K.une([K.caja(.19, .026, 1.12, .007), lugar(0, 0, 0)], ...[-.42, .42].map(q => [K.caja(.15, .12, .022, .006), lugar(-.012, -.07, q)])), mat.madera(M.NOGAL)]], [-2.58, 1.42, e[2]], en(z)); [['#d9a54a', '#8467c4'], ['#c4724f', '#a78be0'], ['#86b9aa', '#6b5399'], ['#e79ab8', '#8467c4'], ['#f3e9dc', '#a78be0']].forEach(([a, b], i) => O.pon(C.tarro(a, b, .037 + .006 * az(), .1 + .035 * az()), [-2.575, 1.433, e[2] - .44 + i * .125, 0, az() * 3], en(z)));
    for (const [q, y] of [[.12, 0], [.28, 0], [.42, -.17]]) { if (y) O.pon([[K.palo([0, 0, 0], [0, y, 0], .0035, 6), mat.tela('#ecaabb')]], [-2.56, 1.41, e[2] + q], en(z)); O.pon([[K.tubo(K.curva([[0, 0, 0], [0, -.03, 0], [.018, -.045, 0], [.03, -.028, 0]], 10), .0042, { lados: 6 }), mat.laton()]], [-2.56, 1.41 + y, e[2] + q], en(z)); }
    // nevera con el museo encima
    const n = [-2.3, .03, -6.2]; O.pon(M.nevera(), [...n, 0, PI / 2], en(z)); choque(.58, 1.56, .64, n[0], 0, n[2]); const fx = n[0] + .2815; pega(hoja(.3, .22, P.familia), [fx, 1.32, n[2] + .06], [1, 0, 0], z, -.05); pega(hoja(.17, .26, P.lista), [fx, .86, n[2] - .16], [1, 0, 0], z, .03); pega(hoja(.21, .21, P.gato), [fx, .82, n[2] + .1], [1, 0, 0], z, .09); for (const [y, q, c] of [[1.42, .06, '#e07a8a'], [.98, -.16, '#7a9be0'], [.915, .1, '#e8cf6a']]) O.pon([[K.chapa(K.silueta('estrella', .017), .007), mat.liso(c)]], K.contra([fx + .001, y, n[2] + q], [1, 0, 0]), en(z));
    O.pon(C.cajaCarton(.3, .2, .24, { abierta: true }), [n[0] - .04, 1.53, n[2] + .04, 0, PI / 2 + .1], en(z)); O.pon(C.tarro('#abc8ec', '#e3bd77', .05, .16), [n[0] + .1, 1.53, n[2] - .2], en(z));
    // la mesa, las sillas y la trona
    const m = [1.72, 0, -3.22]; O.pon(C.mesaRedonda(.47, .72), m, en(z)); S.choque(K.cilindro(.47, .72, 12), { en: { x: m[0], y: 0, z: m[2] } }); O.pon(C.taburete(.45, .165, '#ecaabb'), [1.05, 0, -3.42, 0, .4], en(z)); O.pon(C.taburete(.45, .165, '#b3dccd'), [2.33, 0, -2.86, 0, 1.1], en(z)); for (const [x, q] of [[1.05, -3.42], [2.33, -2.86]]) choque(.3, .46, .3, x, 0, q); O.pon(M.trona(), [1.72, 0, -2.6, 0, PI], en(z)); choque(.42, .9, .42, 1.72, 0, -2.6);
    O.pon(C.colgante('#f2c4a8', .66, .21), [m[0], 1.6, m[2]], { zona: z, luzPropia: 'casa' }); O.pon(C.plato('#e3d5f5', .1), [1.55, .72, -3.12], en(z));
    // lo que se puede llevar cualquiera
    O.pon(C.cajaCarton(.56, .4, .44, { abierta: false, lam: { m: P.cocina, prop: .35 } }), [2.28, 0, -6.2, 0, -PI / 2 - .06], en(z)); O.pon(C.cajaCarton(.5, .34, .4, { abierta: true, lam: { m: P.coged, prop: .35 } }), [2.26, .405, -6.16, 0, -PI / 2 + .08], en(z)); O.pon(C.hilera(az, .3, { paleta: PALETA, alto: [.2, .3] }), [2.22, .43, -6.3, -.1, -PI / 2], en(z)); choque(.5, .78, .62, 2.26, 0, -6.18);
    O.pon(C.trenzada(.86, ['#c9b3f2', '#f2c4a8', '#8467c4', '#f3e9dc', '#ecaabb', '#86b9aa', '#6b5399', '#e3bd77'], .062), [0, .003, -4.5], en(z));
    O.pon(C.banderines([-2.2, 2.12, -5.14], [2.2, 2.12, -5.14], 13, ['#ecaabb', '#8467c4', '#e3bd77', '#86b9aa', '#abc8ec', '#f2c4a8'], .2), null, en(z)); }

  /* la litera */
  { const z = 'litera'; O.pon(M.litera(retales(PALETA, az)), [-4.82, 0, -4.5], en(z)); choque(1.28, .56, 2.0, -4.82, 0, -4.5);
    // balda de cuentos con un hueco del tamaño de un cuaderno
    O.pon([[K.une([K.caja(1.0, .028, .19, .007), lugar(0, 0, 0)], [K.caja(1.0, .028, .19, .007), lugar(0, .3, 0)], ...[-.49, .49].map(q => [K.caja(.024, .33, .19, .006), lugar(q, .15, 0)])), mat.madera(M.MIEL)]], [-3.72, 1.02, -2.94, 0, PI], en(z)); O.pon(C.hilera(az, .92, { paleta: PALETA.filter(c => c !== '#abc8ec' && c !== '#86a2d8'), alto: [.16, .25], fondo: .14, hueco: [.42, .5] }), [-3.26, 1.035, -2.95, 0, PI], en(z)); cosas.hueco = [-3.72, 1.16, -3.05];
    // el cajón donde durmió el primer mes
    O.pon([[K.une([K.caja(.72, .02, .44, .004), lugar(0, .06, 0)], ...[-1, 1].flatMap(s => [[K.caja(.72, .2, .02, .005), lugar(0, .15, s * .22)], [K.caja(.02, .2, .44, .005), lugar(s * .36, .15, 0)]])), mat.madera(M.NOGAL)], [K.une([K.bloque(.67, .08, .39, .035, 3), lugar(0, .12, 0)]), mat.tela('#f3e9dc')], [K.superficie((u, v) => { const x = mezcla(-.3, .33, u), q = mezcla(-.2, .2, v); return [x, .175 + .012 * sin(x * 16) * cos(q * 9) - .03 * abs(q / .2) ** 5, q]; }, 12, 10, { gira: true }), mat.tela('#b3dccd', { doble: true })]], [-3.7, 0, -5.86, 0, .12], en(z)); choque(.74, .26, .46, -3.7, 0, -5.86); O.pon([[K.cojin(.2, .06, .15), mat.tela('#ecaabb')]], [-3.95, .2, -5.88, 0, PI / 2 + .1], en(z));
    // aplique y estrellas pegadas en el techo
    aplique(O, [-3.35, 1.62, -6.16], [0, 0, 1], z, 'casa'); const est = []; for (let i = 0; i < 26; i++) { const dentro = i < 9, f = dentro ? ladoF(-1) : absideF(-1), q = dentro ? f(mezcla(3.1, 3.95, az()), mezcla(.36, .64, az())) : f(mezcla(.25, PI - .25, (i - 9 + az() * .8) / 17), mezcla(.74, .955, az())); est.push([K.chapa(K.silueta('estrella', mezcla(.02, .043, az() ** 2)), .003, { b: .0008, atras: false }), K.contra(q.p.map((x, k) => x + q.n[k] * .024), q.n, az() * 2)]); } { const q = absideF(-1)(PI / 2, .85); est.push([K.chapa(K.silueta('luna', .1, 40), .004, { b: .001, atras: false }), K.contra(q.p.map((x, k) => x + q.n[k] * .024), q.n, .4)]); } O.pon(K.une(...est), mat.luz('#d6f5dc', .75), null, en(z));
    O.pon(C.trenzada(.3, ['#e3bd77', '#f3e9dc', '#d49674'], .06), [-3.62, .003, -4.5, 0, 0, 0, [1, 1, 1.7]], en(z)); }

  /* el cuarto de la cuna */
  { const z = 'cuna'; O.pon(M.pieCuna(), [4.86, 0, -4.5], en(z)); choque(.72, .98, 1.3, 4.86, 0, -4.5);
    O.pon([[K.une([K.caja(1.02, .03, .24, .008), lugar(0, 0, 0)], ...[-.4, .4].map(q => [K.caja(.024, .14, .18, .006), lugar(q, -.08, .02)])), mat.madera(M.ROBLE)]], [3.6, .96, -2.98], en(z)); O.pon(M.radio(), [3.62, .975, -2.97, 0, PI], en(z)); O.pon(C.hilera(az, .2, { paleta: ['#ecaabb', '#e3bd77', '#b3dccd', '#c9b3f2', '#f2c4a8'], alto: [.13, .2], fondo: .16 }), [3.32, .975, -2.95, 0, PI], en(z)); cosas.radio = [3.62, .975, -2.97];
    // arcón de juguetes
    O.pon([[K.une([K.caja(.7, .02, .4, .004), lugar(0, .05, 0)], ...[-1, 1].flatMap(s => [[K.caja(.7, .3, .022, .008), lugar(0, .19, s * .19)], [K.caja(.022, .3, .38, .008), lugar(s * .34, .19, 0)]])), mat.madera('#c9b3f2')], [K.une(...[-1, 1].map(s => [K.chapa(K.silueta('estrella', .055), .012), lugar(s * .2, .19, .198)])), mat.madera('#e3bd77')]], [3.62, 0, -5.92, 0, -.08], en(z)); choque(.72, .36, .42, 3.62, 0, -5.92); O.pon(C.aros(), [3.5, .07, -5.9, .2, 0, .3], en(z)); O.pon([[K.esfera(.1, 20), mat.liso('#e07a8a')], [K.torno([[.1005, -.02], [.1025, 0], [.1005, .02]], 28), mat.liso('#f3e9dc')]], [3.78, .24, -5.95, .4, 0, .5], en(z));
    // taburete con la luna, que es la luz de noche
    O.pon(C.taburete(.42, .15, '#c9b3f2'), [4.52, 0, -5.66, 0, .3], en(z)); choque(.28, .5, .28, 4.52, 0, -5.66); cosas.luna = [4.52, .43, -5.66];
    // alfombra con forma de nube y la estrella de sol que deja pasar la contraventana
    O.pon([[K.une([K.chapa(K.silueta('nube', .8, 60), .016, { b: .007 }), lugar(3.92, .003, -4.42, -PI / 2, 0, .2)]), mat.tela('#f3e9dc')]], null, en(z)); O.pon(M.dinamo().slice(0, 0), null, en(z)); garabatos(S, O, az, z);
    O.pon(C.trenzada(.01, ['#fff'], .01).slice(0, 0), null, en(z)); }

  /* la cabina */
  { const z = 'cabina', con = M.consola(2.6, 2.5, Z.cabB); O.pon(con.partes, null, en(z)); cosas.con = con; mandos(S, O, con, P, az, z); O.pon(M.dinamo(), [.42, 0, -7.42], en(z)); choque(.42, .5, .5, .6, 0, -7.42);
    // el hueco del copiloto: cuatro tornillos y un cojín
    O.pon([[K.losa(-.3, .3, -.3, .3, .006, .003, 0), mat.metal('#8d84a4')], [K.une(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [K.torno([[.03, .006], [.03, .011], [.014, .011], [.014, .004], [0, .004]], 14), lugar(a * .23, 0, b * .23)])), mat.metal('#5b5270')]], [1.12, 0, -8.35], en(z)); O.pon([[K.cojin(.46, .12, .46, { apoyado: true, seg: 10 }), mat.tela('#e59ab4')]], [.98, .0, -9.42, 0, .4], en(z));
    const f = con.frente(PI * .62, .44); O.pon(M.volanteJuguete(), f.clone().multiply(lugar(0, 0, .1, .15)), en(z)); cosas.volante = new THREE.Vector3().setFromMatrixPosition(f);
    // cartel de la dinamo y cuadro con la aguja
    pega(hoja(.3, .2, P.dinamo), [1.62, 1.42, Z.cabA - .0205], [0, 0, -1], z, .03); O.pon([[K.une([K.bloque(.3, .3, .05, .03, 3), lugar()]), mat.chapa('#6b5399')], [K.une([K.torno([[.115, 0], [.125, .004], [.125, .02], [.112, .024], [.108, .014]], 34), lugar(0, 0, .02, PI / 2)]), mat.laton()], [K.une([K.disco(.11, 30), lugar(0, 0, .031, PI / 2)]), mat.papel('#f7efdf')]], [-1.62, 1.42, Z.cabA - .045, 0, PI], en(z)); { const x = []; for (let i = 0; i <= 6; i++) { const a = mezcla(2.2, -2.2, i / 6); x.push([K.caja(.006, .02, .003, .0005), lugar(.092 * sin(a), .092 * cos(a), .033, 0, 0, -a)]); } O.pon([[K.une(...x), mat.liso('#5a4390')]], [-1.62, 1.42, Z.cabA - .045, 0, PI], en(z)); } O.pon([[K.tubo(K.curva([[-1.62, 1.27, -6.9], [-1.62, .9, -6.93], [-1.4, .45, -6.93], [-.95, .14, -7.0], [.2, .035, -7.12], [.62, .05, -7.3]], 34), .011, { lados: 6 }), mat.goma('#4a3d66')]], null, en(z));
    for (const s of [-1, 1]) aplique(O, [s * 2.42, 1.66, -7.6], [-s, 0, 0], z, 'proa'); }
  O.cierra(); return cosas;
}
function aplique(O, p, n, zona, grupo) { const m = K.contra(p, n); O.pon([[K.une([K.torno([[0, 0], [.055, 0], [.058, .006], [.05, .018], [0, .022]], 24), lugar(0, 0, 0, PI / 2)], K.tubo(K.curva([[0, 0, .015], [0, -.02, .07], [0, .03, .1]], 10), .008)), mat.laton()]], m, { zona }); O.pon([[K.une([K.torno([[.03, .03], [.052, .05], [.06, .1], [.05, .145], [.026, .165], [0, .168]], 22, { arista: 180 }), lugar(0, 0, .1)]), mat.luz('#ffd9a6', 1.5)]], m, { zona, luzPropia: grupo }); }
/** Ceras en la pared, hasta donde llega el brazo de quien mide setenta centímetros. */
function garabatos(S, O, az, zona) {
  const pinta = (F, u0, v0, ku, kv, pts, c, w) => { const p = pts.map(([a, b]) => F(u0 + a * ku, v0 + b * kv)), q = []; for (let i = 0; i < p.length; i++) q.push(K.V3(...p[i].p.map((x, k) => x + p[i].n[k] * .0245))); if (q.length > 1) O.pon(K.barrido(q, [[-w / 2, 0], [w / 2, 0], [w / 2, .0016], [-w / 2, .0016]], { arriba: F(u0, v0).n, tapas: false }), mat.mate(c), null, { zona }); };
  const D2 = absideF(1), vm = 1 / 2.93, um = 1 / 1.7, L = ladoF(1), vl = .5 / 2.93, sube = y => y * vm;
  const aro = (cx, cy, r, n = 16) => Array.from({ length: n + 2 }, (_, i) => [cx + r * cos(TAU * i / n) * (1 + .06 * sin(i * 2.1)), cy + r * sin(TAU * i / n) * (1 + .05 * cos(i * 1.7))]);
  const dib = (F, u, v, ku, kv) => ({ g: (pts, c, w = .011) => pinta(F, u, v, ku, kv, pts, c, w) });
  // un sol, la familia y una espiral
  let q = dib(D2, .38, sube(.42), um, vm); q.g(aro(0, .06, .07), '#e0a83c'); for (let i = 0; i < 8; i++) { const a = TAU * i / 8; q.g([[.09 * cos(a), .06 + .09 * sin(a)], [.135 * cos(a), .06 + .135 * sin(a)]], '#e08a3c'); }
  q = dib(D2, .92, sube(.2), um, vm); for (const [x, h, c] of [[-.12, .34, '#8258c0'], [.07, .3, '#4f9f7c'], [-.025, .15, '#d8566f']]) { q.g(aro(x, h, h * .15, 12), c, .009); q.g([[x, h * .84], [x, h * .36]], c, .013); q.g([[x - h * .16, 0], [x, h * .36], [x + h * .16, 0]], c, .009); q.g([[x - h * .2, h * .62], [x, h * .74], [x + h * .2, h * .6]], c, .009); }
  q = dib(D2, 2.1, sube(.36), um, vm); q.g(Array.from({ length: 34 }, (_, i) => { const r = .012 + i * .0042, a = i * .52; return [r * cos(a), r * sin(a)]; }), '#4a78c8');
  q = dib(D2, 2.66, sube(.3), um, vm); q.g(aro(0, .1, .075), '#8258c0'); q.g(aro(0, .1, .035, 10), '#4a78c8', .008); q.g([[.03, .17], [.07, .27]], '#3f3a52', .008); for (const x of [-.16, -.12, .14]) q.g([[x, .08], [x + .012, .19], [x + .045, .17]], '#e08a3c', .008);
  // y una nave con patines junto a la puerta
  q = dib(L, 3.5, 1 - sube(.3), -1, -vm); q.g(aro(0, .06, .11).map(([a, b]) => [a * 1.2, .06 + (b - .06) * .55]), '#8258c0'); q.g([[-.14, -.03], [-.06, -.06], [.06, -.06], [.14, -.03]], '#6b4a3a'); void vl; void az; void S;
  // caminito de estrellas, a la altura de la rodilla, desde la cuna hasta la cabina
  const paso = (F, u, v, c) => { const f = F(u, v); O.pon(K.chapa(K.silueta('estrella', .026), .0022, { b: .0006, atras: false }), mat.mate(c), K.contra(f.p.map((x, k) => x + f.n[k] * .0235), f.n, u * 3), { zona: 'cocina' }); }; for (let i = 0; i < 4; i++) paso(cocF, -5.3 - i * .3, 1 - (.4 + .03 * sin(i * 2)) / 6.9, ['#d8566f', '#e2bf45', '#4f9f7c', '#4a78c8'][i]);
}
/** Los mandos de la consola, y los de quien pilotaba desde el suelo. */
function mandos(S, O, con, P, az, z) {
  const e = { zona: z }, c = ['#e59ab4', '#86b9aa', '#e3bd77', '#abc8ec', '#c9b3f2', '#d49674'], pon = (partes, a, q, ...m) => O.pon(partes, m.length ? con.sitio(a, q).multiply(lugar(...m)) : con.sitio(a, q), e);
  for (const [a0, n] of [[.62, 6], [2.12, 6]]) for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) pon(M.boton(c[(i + j * 2) % 6], .0105), a0 + i * .025, .2 + j * .13); for (let i = 0; i < 5; i++) pon(M.palanca(c[i], mezcla(-.6, .6, az())), 1.02 + i * .032, .3); for (let i = 0; i < 4; i++) pon(M.dial(), 1.98 + i * .034, .72);
  pon([[K.torno([[.05, 0], [.052, .003], [.045, .004], [.043, .001]], 30), mat.mate('#4a3a60')]], 1.36, .3); // la marca de una taza
  const pant = (a, w, h, pinta, cada) => { const m = con.sitio(a, .82).multiply(lugar(0, .1, .0, -.95)); O.pon([[K.une([K.bloque(w + .04, .022, h + .04, .01, 2), lugar(0, -.013, 0)]), mat.chapa('#4a3d66')]], m, e); S.pantalla({ ancho: w, alto: h, en: m.clone().multiply(lugar(0, .0, 0, -PI / 2)), pintar: pinta, cadaMs: cada, zona: z, grupo: 'proa', luzPropia: 'proa' }); };
  pant(PI / 2, .46, .26, (x, w, h) => { x.fillStyle = '#120e22'; x.fillRect(0, 0, w, h); x.strokeStyle = '#7f6cc0'; x.lineWidth = 2; for (let i = 1; i < 5; i++) { x.beginPath(); x.arc(w / 2, h * 1.05, h * .24 * i, PI, TAU); x.stroke(); } x.fillStyle = '#ffd27a'; x.font = `600 ${h * .13}px ${D.FIJA}`; x.textAlign = 'center'; x.fillText('rumbo: ninguno', w / 2, h * .2); x.fillStyle = '#b89cf0'; x.font = `500 ${h * .095}px ${D.FIJA}`; x.fillText('y qué a gusto', w / 2, h * .34); }, 0);
  // fila de abajo, con cinta en los botones que no
  const fr = (a, y, partes, ...m) => O.pon(partes, con.frente(a, y).multiply(lugar(...(m.length ? m : [0, 0, .001, PI / 2]))), e);
  for (const [a, b, l, w, col] of [[1.72, .56, P.no, .09, '#e07a8a'], [1.79, .56, P.tampoco, .13, '#e8a35c'], [1.87, .56, P.vale, .13, '#7fc0a0']]) { fr(a, b, M.boton(col, .017)); fr(a, b - .045, hoja(w, .035, l), 0, 0, .002, 0, 0, (a - 1.8) * .3); if (l !== P.vale) for (const s of [-1, 1]) fr(a, b, [[K.caja(.07, .012, .001, 0), mat.papel('#efe6d4')]], 0, 0, .015, 0, 0, s * .6); }
}

/* ------------------------------------------------------- lo que hay fuera */
function fuera(S, P, F) {
  const O = obra(S, { zona: 'fuera', choca: false }), az = S.azar('mecedora-fuera');
  // porche: rejilla, barandilla, felpudo, buzón y farol
  { const l = []; for (let i = 0; i < 13; i++) l.push([K.caja(1.7, .022, .05, .006), lugar(0, -.012, .28 + i * .083)]); O.pon([[K.une(...l), mat.metal('#a99fc0')], [K.une([K.caja(.05, .07, 1.12, .01), lugar(-.84, -.03, .76)], [K.caja(.05, .07, 1.12, .01), lugar(.84, -.03, .76)], [K.caja(1.72, .07, .05, .01), lugar(0, -.03, 1.32)]), mat.chapa('#6f54b4')], [K.une(...[-1, 1].flatMap(s => [K.tubo(K.curva([[s * .84, 0, 1.28], [s * .85, .8, 1.28], [s * .85, .95, 1.16], [s * .85, .97, .7], [s * .86, .95, .26]], 24), .018), K.palo([s * .85, 0, .74], [s * .85, .96, .74], .013)])), mat.metal('#d9cfe6')], [K.une([K.caja(.72, .014, .42, .006), lugar(0, .006, .52)]), mat.tela('#d49674')]]); S.choque(K.caja(1.7, .1, 1.1, 0), { en: { x: 0, y: -.055, z: .78 } });
    O.pon([[K.chapa([[-.12, 0], [.12, 0], [.12, .14], [0, .2], [-.12, .14]], .16, { b: .012 }), mat.chapa('#dc94ac')], [K.une([K.caja(.15, .014, .01, .003), lugar(0, .125, .162)]), mat.goma()]], [1.0, 1.12, .14], {}); O.pon(hoja(.19, .066, P.buzon), [1.0, 1.19, .3025]);
    O.pon([[K.une(K.tubo(K.curva([[-.86, 2.04, .15], [-.86, 2.12, .32], [-.86, 2.04, .4]], 10), .011), [K.torno([[.012, .1], [.075, .06], [.08, .05], [.07, .05]], 20), lugar(-.86, 1.93, .4)]), mat.metal('#d9cfe6')]]); O.pon([[K.une([K.esfera(.05, 14), lugar(-.86, 1.95, .4)]), mat.luz('#ffd9a0', 2)]], null, { luzPropia: 'proa' });
    const n = [0, 2.42, .165]; O.pon([[K.une([K.caja(1.56, .4, .03, .012), lugar(0, 0, -.017)]), mat.madera(M.NOGAL)], ...hoja(1.5, .34, P.nombre)], [...n, -.06], {}); }
  // luces de navegación: roja a babor y verde a estribor
  for (const [s, c] of [[-1, '#ff5a62'], [1, '#5affa0']]) { const p = [s * 5.9, 2.25, -5.4]; O.pon([[K.cilindro(.07, .05, 16), mat.metal('#8d84a4')]], [p[0], p[1] - .02, p[2], 0, 0, -s * .5]); O.pon([[K.une([K.cupula(.055, 16, 5), lugar(p[0] + s * .012, p[1] + .025, p[2], 0, 0, -s * .5)]), mat.luz(c, 3)]], null, { luzPropia: 'proa' }); }
  // antena, chimenea y un tendedero con un solo calcetín
  O.pon([[K.une(K.palo([.9, 2.8, -6.6], [.9, 4.5, -6.6], .022, 10), K.palo([.62, 4.1, -6.6], [1.18, 4.1, -6.6], .009, 6), K.palo([.7, 4.32, -6.6], [1.1, 4.32, -6.6], .008, 6), [K.esfera(.04, 12), lugar(.9, 4.53, -6.6)]), mat.metal('#d9cfe6')], [K.une([K.torno([[.13, 0], [.13, .5], [.17, .51], [.17, .56], [.1, .56], [.1, .4]], 22), lugar(-1.35, 2.58, -3.2)], [K.torno([[.2, .0], [.2, .015], [.03, .1], [0, .1]], 22), lugar(-1.35, 3.2, -3.2)], ...[0, 1, 2].map(i => K.palo([-1.35 + .13 * sin(i * 2.1), 3.1, -3.2 + .13 * cos(i * 2.1)], [-1.35 + .15 * sin(i * 2.1), 3.22, -3.2 + .15 * cos(i * 2.1)], .008, 6))), mat.metal('#8d84a4')], [K.une(K.palo([-1.0, 2.75, -8.6], [-1.0, 3.75, -8.6], .02, 8), K.tubo(K.panza([-1.0, 3.7, -8.6], [.9, 3.72, -6.6], .1, 14), .005, { lados: 5 })), mat.metal('#cfc4de')]]); O.pon(C.calcetin('#e07a8a', .15), [-.32, 3.6, -7.9, PI / 2, .2, 0]); O.pon([[K.une(...[-.36, -.25, .3, .42].map((x, i) => [K.caja(.012, .07, .02, .003), lugar(x, 3.62 + .05 * i * .3, -7.9 + (x + .3) * 1.05)])), mat.madera('#d0aa84')]]); O.cierra();

  // lo que no cupo en la mudanza
  const caja = cajaDe([-6.5, -2.6, 1.9], [7.5, 4.2, 12]), f = (id, partes, p, r, k = 1) => F.pon(id, k === 1 ? partes : C.mueve(partes, 0, 0, 0, 0, 0, 0, k), null, p, { zona: 'fuera', r, caja });
  f('butaca', butaca(), [-3.1, .3, 4.6], .7); f('caballito', caballito(), [2.9, 1.5, 5.2], .5); f('triciclo', triciclo(), [-1.7, 2.5, 6.6], .4); f('lampara', lamparaPie(), [4.4, -.5, 3.4], .7);
  f('caja-juguetes', centra(C.cajaCarton(.6, .42, .46, { abierta: true, lam: { m: P.juguetes, prop: .35 } }), .2), [-4.6, 1.9, 7.2], .45); f('caja-cocina', centra(C.cajaCarton(.52, .4, .42, { abierta: false, lam: { m: P.cocina, prop: .35 } }), .2), [3.7, 2.8, 7.4], .4); f('banera', banera(), [-2.4, -1.2, 7.8], .5); f('pelota', [[K.esfera(.16, 22), mat.liso('#e3bd77')], [K.torno([[.161, -.035], [.164, 0], [.161, .035]], 30), mat.liso('#8467c4')]], [1.9, -.7, 7.4], .2); f('cactus', cactus(), [5.2, 1.1, 6.0], .3); void az;
}
const centra = (p, y) => C.mueve(p, 0, -y, 0);
function butaca() { const t = mat.tela('#8d6fd6'), u = mat.tela('#a78be0'); return centra([[K.une([K.bloque(.78, .3, .72, .1, 4), lugar(0, .3, 0)], [K.bloque(.76, .72, .24, .11, 4), lugar(0, .72, -.3, -.12)], ...[-1, 1].flatMap(s => [[K.bloque(.2, .34, .74, .095, 4), lugar(s * .37, .5, .0)], [K.bloque(.15, .4, .22, .07, 4), lugar(s * .36, .86, -.2, -.12, s * .3)]])), t], [K.une([K.bloque(.52, .16, .56, .07, 4), lugar(0, .5, .06)]), u], ...C.mueve([[K.cojin(.36, .13, .36), mat.tela('#f2c4a8')]], .08, .72, -.08, 1.2, .2, .3), [K.une(...[[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => [K.torno([[0, 0], [.018, 0], [.03, .16], [0, .16]], 12), lugar(a * .3, 0, b * .27)])), mat.madera(M.NOGAL)]], .5); }
function caballito() {
  const c = [[-.36, .3], [-.3, .5], [-.12, .56], [.1, .53], [.22, .6], [.28, .78], [.36, .86], [.38, .94], [.45, .84], [.56, .74], [.55, .67], [.44, .68], [.4, .56], [.34, .4], [.36, .1], [.27, .1], [.2, .33], [-.12, .33], [-.24, .1], [-.33, .1]].reverse(), s = new THREE.CatmullRomCurve3(c.map(([x, y]) => K.V3(x, y, 0)), true, 'catmullrom', .35).getSpacedPoints(64).slice(0, -1).map(p => [p.x, p.y]);
  const R = 1.05, pat = q => { const p = []; for (let i = 0; i <= 16; i++) { const a = mezcla(-.56, .56, i / 16); p.push([R * sin(a) + .02, .03 + R * (1 - cos(a)), q]); } return K.barrido(p, K.rect(.03, .05, .01), { arriba: [0, 1, 0] }); };
  return centra([[K.une([K.chapa(s, .07, { b: .016 }), lugar(0, 0, -.035)]), mat.madera('#efe4d6')], [K.une(pat(-.15), pat(.15), K.palo([-.28, .1, -.16], [-.28, .1, .16], .016), K.palo([.31, .1, -.16], [.31, .1, .16], .016), K.palo([.33, .72, -.15], [.33, .72, .15], .014)), mat.madera('#8467c4')], [K.une([K.bloque(.26, .05, .17, .024, 3), lugar(-.03, .57, 0, 0, 0, .05)]), mat.tela('#dc94ac')], [K.une(...Array.from({ length: 7 }, (_, i) => [K.elipsoide(.035, .05, .05, 10), lugar(.25 + i * .022, .62 + i * .052, 0, 0, 0, .5)])), mat.tela('#d0a050')], [K.une(...[-1, 1].map(q => [K.esfera(.012, 8), lugar(.44, .79, q * .035)])), mat.liso('#2e2c38')]], .45);
}
function triciclo() { const m = mat.metal('#dc94ac', { metal: .4 }), rueda = (r, x, y, z) => [[K.une([K.rosquilla(r, r * .16, 26, 8), por(lugar(x, y, z), lugar(0, 0, 0, 0, 0, PI / 2))]), mat.goma('#3a3048')], [K.une(...Array.from({ length: 4 }, (_, i) => { const a = PI * i / 4; return K.palo([x, y + r * cos(a), z + r * sin(a)], [x, y - r * cos(a), z - r * sin(a)], .004, 5); })), mat.metal('#d9cfe6')]]; return centra(C.compacta([...rueda(.15, 0, .15, -.27), ...rueda(.095, -.16, .095, .24), ...rueda(.095, .16, .095, .24), [K.une(K.tubo(K.curva([[0, .5, -.2], [0, .34, -.2], [0, .27, 0], [0, .12, .22]], 14), .016), K.palo([-.16, .095, .24], [.16, .095, .24], .011), K.tubo(K.curva([[-.02, .32, -.2], [-.04, .2, -.27], [-.04, .15, -.27]], 8), .01), K.tubo(K.curva([[.02, .32, -.2], [.04, .2, -.27], [.04, .15, -.27]], 8), .01)), m], [K.une(K.tubo(K.curva([[-.17, .5, -.13], [-.12, .53, -.19], [0, .52, -.21], [.12, .53, -.19], [.17, .5, -.13]], 16), .0095)), mat.metal('#d9cfe6')], [K.une([K.bloque(.19, .05, .2, .024, 3), lugar(0, .32, .08)]), mat.liso('#8467c4')], [K.une(...[-1, 1].map(s => [K.cilindro(.014, .07, 10), por(lugar(s * .175, .495, -.12), lugar(0, 0, 0, PI / 2 - .5))])), mat.goma('#e3bd77')]]), .28); }
const lamparaPie = () => centra([[K.une([K.torno([[0, 0], [.15, 0], [.155, .01], [.06, .03], [.014, .05]], 26), lugar()], K.palo([0, .04, 0], [0, 1.42, 0], .012, 10)), mat.laton()], [K.torno([[.21, 1.28], [.215, 1.285], [.125, 1.6], [.12, 1.595], [.205, 1.29]], 32), mat.tela('#f2c4a8', { translucido: .5 })]], .8);
const banera = () => centra([[K.superficie((u, v) => { const a = TAU * u, q = v * PI / 2, k = max(.05, cos(q) ** .4), p = .8; return [.3 * k * Math.sign(cos(a)) * abs(cos(a)) ** p, .26 - .24 * sin(q), .44 * k * Math.sign(sin(a)) * abs(sin(a)) ** p]; }, 34, 10, { gira: true }), mat.liso('#9ccbbd', { doble: true, rugosidad: .3 })], [K.tubo(Array.from({ length: 36 }, (_, i) => { const a = TAU * i / 36, p = .8; return K.V3(.31 * Math.sign(cos(a)) * abs(cos(a)) ** p, .262, .45 * Math.sign(sin(a)) * abs(sin(a)) ** p); }), .014, { cerrado: true, lados: 8 }), mat.liso('#679f92')]], .13);
const cactus = () => centra([[K.torno([[0, 0], [.07, 0], [.09, .12], [.1, .125], [.1, .15], [.085, .15], [.082, .13]], 24), mat.liso('#d49674')], [K.une([K.disco(.083, 18), lugar(0, .132, 0)]), mat.mate('#4a3a3a')], [K.une([K.elipsoide(.055, .15, .055, 14), lugar(0, .26, 0)], K.tubo(K.curva([[.04, .24, 0], [.1, .25, 0], [.115, .3, 0], [.115, .35, 0]], 10), t => .026 - .004 * t, { lados: 10 }), [K.esfera(.022, 10), lugar(.115, .352, 0)], K.tubo(K.curva([[-.04, .29, 0], [-.085, .3, 0], [-.095, .34, 0], [-.095, .37, 0]], 10), .021, { lados: 10 }), [K.esfera(.021, 10), lugar(-.095, .372, 0)]), mat.planta('#679f92')], [K.une([K.esfera(.022, 10), lugar(0, .415, 0)]), mat.tela('#dc94ac')]], .22);

/* ----------------------------------------------------------------- vida */
export async function construir(S) {
  const F = sueltos(S), est = S.estado; est.carga ??= 0;
  S.progreso?.(.05, 'Buscando la llave debajo del felpudo'); casco(S, S.azar('mecedora')); await S.respiro();
  S.progreso?.(.3, 'Ahuecando las paredes'); salas(S, S.azar('mecedora-salas')); await S.respiro();
  S.progreso?.(.55, 'Contando las tazas'); const P = papeles(S); await S.respiro(); const cosas = amueblar(S, P, F); await S.respiro();
  S.progreso?.(.8, 'Dejando flotar lo que sobra'); fuera(S, P, F); await S.respiro();

  // cosas sueltas de dentro
  const coc = cajaDe([-2, .5, -6.2], [2, 2.05, -2.8]), cu = cajaDe([3.2, .4, -5.8], [4.3, 1.9, -3.3]), li = cajaDe([-4.6, .8, -5.6], [-3.2, 1.9, -3.4]), mesa = .722;
  F.pon('taza', C.taza('#ecaabb'), [1.58, mesa, -3.38, 0, 2], [.5, 1.35, -3.5], { zona: 'cocina', caja: coc, suena: 'piedra', r: .06 }); F.pon('cuchara', C.cuchara(), [1.72, mesa, -3.45, 0, .8], [-.7, 1.7, -3.9], { zona: 'cocina', caja: coc, suena: 'metal', r: .06 });
  ['#d8566f', '#4a78c8', '#4f9f7c'].forEach((c, i) => F.pon('cera' + i, C.mueve(C.cera(c), 0, .006, 0, PI / 2), [1.92 + i * .035, mesa, -3.3 + i * .05, 0, .4 + i * .7], [.9 - i * .5, 1.5 + .25 * i, -4.4 - i * .4], { zona: 'cocina', caja: coc, r: .05 }));
  F.pon('medio', C.papel(.3, .22, P.medio), [1.88, mesa + .006, -3.12, -PI / 2, 0, -.5], [-1.0, 1.35, -5.2], { zona: 'cocina', caja: coc, suena: 'tela', r: .14 });
  F.pon('globo', globo(), [1.0, 2.05, -5.5], [.7, 2.0, -5.6], { zona: 'cocina', caja: coc, suena: 'tela', r: .2, lento: 1.5 });
  F.pon('oso', C.oso('#b9916c', 1.25), [3.36, .01, -5.62, 0, .5], [3.7, 1.25, -5.1], { zona: 'cuna', caja: cu, suena: 'tela', r: .18 }); F.pon('loco', C.locomotora(), [3.9, .02, -4.75, 0, 2.6], [3.5, .8, -4.2], { zona: 'cuna', caja: cu, r: .1 });
  P.letras.forEach((l, i) => F.pon('cubo' + i, C.cubo(.062, '#d9bd96', l), [4.0 - .068 * (3 - i) + .0, .976, -2.99, 0, PI + (i - 1.5) * .06], [3.45 + i * .22, 1.3 + .22 * sin(i * 2), -3.7 - .3 * cos(i * 3)], { zona: 'cuna', caja: cu, r: .07 }));
  F.pon('calcetin', C.calcetin('#ecaabb'), [-3.55, .012, -4.05, 0, 1], [-3.7, 1.5, -4.3], { zona: 'litera', caja: li, suena: 'tela', r: .09 }); F.pon('cojin', [[K.cojin(.3, .11, .3), mat.tela('#e3bd77')]], [-3.7, .06, -5.2, .0, .5], [-3.9, 1.2, -5.2], { zona: 'litera', caja: li, suena: 'tela', r: .17 });

  // lo que se mueve porque alguien lo mueve
  const V = lugar, sillon = S.movil(M.sillon(), { en: { x: -.12, y: 0, z: -8.42 }, zona: 'cabina' }), rueda = S.movil(M.volante(), { en: { x: .42, y: .3, z: -7.42 }, zona: 'cabina' }), biela = S.movil([[K.une(K.palo([0, 0, 0], [0, 0, 1], .011, 8), [K.esfera(.022, 10), V()], [K.esfera(.022, 10), V(0, 0, 1)]), mat.laton()]], { en: { x: .3, y: .2, z: -7.8 }, zona: 'cabina' });
  const cesta = S.movil(M.cesta(), { en: { x: 4.86, y: 1.04, z: -4.5 }, zona: 'cuna' }); cesta.add?.(...[]); S.pieza(new THREE.PlaneGeometry(.26, .09), P.copiloto, { en: { x: 4.86, y: 1.0, z: -5.05, rx: -.18 }, zona: 'cuna', choca: false });
  const cae = [.2, .27, .17, .25, .21], aro = S.movil(M.aroMovil(cae), { en: { x: 4.82, y: 1.5, z: -4.5 }, zona: 'cuna' }), figuras = M.FIGURAS.map((f, i) => Object.assign(S.movil(M.figura(f.id, f.c, f.r), { zona: 'cuna' }), { nota: i, cae: cae[i], golpe: 0, fase: 0, id2: f.id }));
  const R = cosas.radio, diales = [-1, 1].map((s, i) => S.movil(M.dial(), { en: { x: R[0] - .1 + s * -.045, y: R[1] + .075, z: R[2] - .0955, rx: -PI / 2 }, zona: 'cuna' })); void diales; const aguja = S.movil([[K.caja(.003, .06, .002, .0005), mat.liso('#d8566f')]], { en: { x: R[0] - .1, y: R[1] + .175, z: R[2] - .0995 }, zona: 'cuna' });
  const luna = S.movil(M.luzLuna(1.6), { en: { x: cosas.luna[0], y: cosas.luna[1], z: cosas.luna[2], ry: -.9 }, zona: 'cuna' }), pin = S.movil([[K.une([K.caja(.0045, .085, .003, .001), V(0, .032, 0)], [K.cilindro(.009, .006, 14), V(0, 0, -.001, PI / 2)]), mat.liso('#d8566f')]], { en: { x: -1.62, y: 1.42, z: Z.cabA - .082, ry: PI }, zona: 'cabina' });
  S.pieza(K.chapa(K.silueta('circulo', .3), .012, { huecos: [K.silueta('estrella', .15)], b: .002 }), mat.madera('#8467c4'), { en: K.contra(...(q => [q.p.map((x, k) => x + q.n[k] * .035), q.n])(absideF(1)(PI / 2, .5 * 2 * vDe144()))), zona: 'cuna', choca: false });

  luces(S); F.posar; let mece = 0, vel = 0, giro = 0, encendida = !!est.encendida, t0 = 0;
  const grupos = () => { const c = est.carga; S.luces.poner('noche', c >= 1 ? 1 : 0, 1.2); S.luces.poner('casa', c >= 3 ? 1 : 0, 1.6); S.luces.poner('proa', c >= 5 ? 1 : 0, 1.6); };
  const enciende = ya => { encendida = est.encendida = true; est.carga = 6; grupos(); S.gravedad(.8, ya ? 0 : 5); F.posar(ya); if (!ya) { S.guardar?.(); S.emitir('encendido', {}); S.aviso('La nave se despierta. Las cosas, a su sitio.'); } };
  S.zona('fuera', { nombre: 'Junto a La Mecedora', caja: [[-14, -8, .1], [14, 9, 18]], eco: 0, exterior: true }); S.zona('recibidor', { nombre: 'El recibidor', caja: [[-1.3, -.2, -2.28], [1.3, 2.6, .1]], eco: .1 }); S.zona('cocina', { nombre: 'La cocina', caja: [[-2.95, -.2, -6.73], [2.95, 2.8, -2.28]], eco: .16 }); S.zona('cabina', { nombre: 'La cabina', caja: [[-2.8, -.2, -11.3], [2.8, 2.8, -6.73]], eco: .14 }); S.zona('litera', { nombre: 'La litera', caja: [[-6, -.2, -6.4], [-2.95, 2.6, -2.6]], eco: .06 }); S.zona('cuna', { nombre: 'El cuarto de la cuna', caja: [[2.95, -.2, -6.4], [6, 2.6, -2.6]], eco: .06 });
  S.limite?.({ centro: { x: 0, y: .8, z: 0 }, radio: 17 }); S.libelula?.({ en: { x: 3.4, y: -1.2, z: 13.5, ry: .5 } }); S.salida({ en: new THREE.Vector3(3.0, .3, 12.4), radio: 2.6, texto: 'Volver a la Libélula' });
  S.nota({ id: 'nota-puerta', en: new THREE.Vector3(-.72, 1.5, .2), titulo: 'La nota de la puerta', texto: 'Me he cambiado de nave. Ahora somos tres y aquí cabíamos dos y medio. Coged lo que queráis. La que canta es Nana: esa no es nuestra, estaba antes.' }); S.pieza(new THREE.PlaneGeometry(.2, .27), P.nota, { en: { x: -.74, y: 1.5, z: .172, rz: .04 }, zona: 'fuera', choca: false }); S.pieza(K.caja(.06, .022, .002, 0), mat.papel('#e3d5f5'), { en: { x: -.74, y: 1.635, z: .174, rz: -.1 }, zona: 'fuera', choca: false });
  const empuja = (f = 1) => { vel += (mece >= 0 && vel >= 0 ? 1 : -1) * .85 * f; if (abs(vel) < .3) vel = .85 * f; S.sonido.golpe({ tipo: 'madera', en: sillon.position }); if (!encendida) { est.carga = min(6, est.carga + 1); grupos(); S.guardar?.(); S.emitir('mecer', { carga: est.carga }); if (est.carga >= 6) enciende(false); } };
  S.usar({ id: 'mecer', en: new THREE.Vector3(-.12, .8, -8.3), radio: 1.9, texto: 'Mecer el sillón', hacer: () => empuja() }); S.asiento({ id: 'sillon', en: sillon, caderas: new THREE.Vector3(0, .5, 0), mira: new THREE.Vector3(0, 0, -1), texto: 'Sentarse en el sillón' });
  if (encendida) enciende(true); else grupos();

  const q = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), eje = new THREE.Vector3(0, 0, 1);
  return {
    actualizar(dt, t) {
      t0 = t; F.actualizar(dt, t);
      // el sillón es un péndulo con muelle; la rueda y la cuna van con él
      vel += (-mece * 5.2 - vel * (encendida ? .16 : .3)) * dt; mece += vel * dt; const ang = K.topa(mece, -.6, .6) * .34; sillon.rotation.x = ang; sillon.position.z = -8.42 - ang * 1.25; giro += abs(vel) * dt * 5.5 + (encendida ? dt * .5 : 0); rueda.rotation.x = giro; cesta.rotation.z = ang * .55;
      a.set(.21, .14 + .06 * sin(ang), -8.42 - ang * 1.25 + .5); b.set(.385, .3 + .11 * cos(giro), -7.42 + .11 * sin(giro)); biela.position.copy(a); q.copy(b).sub(a); biela.scale.set(1, 1, q.length()); biela.quaternion.setFromUnitVectors(eje, q.normalize());
      const r = mezcla(2.2, -2.2, K.topa((est.carga + .06 * sin(t * 7) * min(1, est.carga)) / 6)); pin.rotation.z += (r - pin.rotation.z) * min(1, dt * 3);
      // el móvil gira apenas; cada figura cuelga de su hilo
      const g = t * .12; aro.rotation.y = g; figuras.forEach((f, i) => { const an = g + TAU * i / 5; f.golpe *= Math.exp(-dt * 1.3); f.fase += dt * 7; f.position.set(4.82 + .2 * sin(an), 1.5 - f.cae - .045, -4.5 + .2 * cos(an)); f.rotation.set(0, an + .5 * sin(t * .7 + i * 1.3) + f.golpe * sin(f.fase) * .8, f.golpe * .5 * sin(f.fase * 1.1)); });
      aguja.position.x = R[0] - .1 - .06 * (est.dial ?? -.4);
    },
    puntos: { sonda: new THREE.Vector3(4.82, 1.98, -4.5), sillon: new THREE.Vector3(-.12, 1.1, -8.42), hueco: new THREE.Vector3(...cosas.hueco) },
    piezas: { movil: { aro, figuras, toca(i) { figuras[i].golpe = 1; figuras[i].fase = 0; } }, radio: { diales, aguja, en: new THREE.Vector3(...R) }, luzNoche: luna, sillon: { empuja, enciende }, cesta, sueltos: F },
  };
}
const vDe144 = () => .5;
function globo() { const o = K.chapa(K.silueta('estrella', .21), .1, { b: .046 }); return [[K.une([o, lugar(0, 0, -.05)]), mat.metal('#e3bd77', { rugosidad: .22 })], [K.tubo(K.curva([[0, -.1, 0], [.02, -.3, .01], [-.015, -.45, 0], [.01, -.62, .01]], 16), .0018, { lados: 4 }), mat.tela('#ecaabb')]]; }
function luces(S) {
  S.ambiente({ cielo: '#5a4f92', suelo: '#2c2444', fuerza: .34 }); S.sol({ dir: [.62, .46, -.52], color: '#e2d8ff', fuerza: 2.1 });
  const L = (g, x, y, z, color, fuerza, alcance) => S.luz({ grupo: g, x, y, z, color, fuerza, alcance });
  L('noche', 4.45, .62, -5.5, '#ffd08a', 1.1, 4.2); L('noche', 0, .35, -5.9, '#ffc88a', .35, 2.2); L('noche', 0, .35, -3, '#ffc88a', .3, 2.2);
  L('casa', 1.72, 1.58, -3.22, '#ffd6a2', 2.6, 6); L('casa', -2.2, 1.7, -3.13, '#ffe0b8', 1.1, 3.6); L('casa', 0, 2.1, -1.05, '#ffd6a2', 1.2, 3.6); L('casa', -3.4, 1.72, -5.95, '#ffcf98', 1.5, 4.4); L('casa', 0, 2.3, -5.6, '#ffdcb0', .9, 4);
  L('proa', -2.25, 1.8, -7.6, '#ffd2a0', 1.1, 4.4); L('proa', 2.25, 1.8, -7.6, '#ffd2a0', 1.1, 4.4); L('proa', 0, 1.1, -10.1, '#b9a4ff', .7, 3); L('proa', -.86, 1.9, .5, '#ffd09a', 1.4, 5); L('proa', -6.1, 2.4, -5.4, '#ff5a62', .9, 3); L('proa', 6.1, 2.4, -5.4, '#5affa0', .9, 3);
}
void VENTANA; void proaF; void cos; void por;
