// El forro del agujero de gusano: el pasillo acolchado que hay detrás de cada puerta, el letrero de encima y la manera de cruzar de una sala a otra.
// Todos los forros son iguales, y siguen siéndolo si se les da la vuelta: con la puerta de atrás cerrada, da lo mismo en cuál se esté.
import * as THREE from 'three';
import * as K from './kit.js';
import * as C from './cosas.js';
import { mat, trozos } from './obra.js';
const { lugar, por, mezcla, topa } = K, { PI, abs, min, max, exp, hypot, sin } = Math, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export const LARGO = 2.3, ANCHO = 1.06, ALTO = 2.12, ABRE = 1.86, RASO = '#2c7c86', HILO = '#e8b45c';
const X = .6, Y = 2.24, Z0 = -.1, Z1 = -(LARGO - .1);
/** Media vuelta alrededor del centro del forro: lleva de una punta a la otra. */
export const MEDIA = por(lugar(0, 0, -LARGO / 2, 0, PI, 0), lugar(0, 0, LARGO / 2));
const llana = (o, a, b, n) => (u, v) => ({ p: [0, 1, 2].map(k => o[k] + a[k] * u + b[k] * v), n }), todo = { u0: 0, u1: 1, v0: 0, v1: 1 };

/** El revés de cualquier puerta, y también el fondo de cualquier forro: raso acolchado y una anilla en medio. Mira a −Z, de −.045 a −.09. */
export function reves() {
  return [[K.acolchado(llana([.507, .012, -.045], [-1.014, 0, 0], [0, 2.078, 0], [0, 0, -1]), { ...todo, pads: [2, 4], grosor: .045, hondo: .7 }), mat.tela(RASO, { rugosidad: .55 })],
    [K.une([K.rosquilla(.05, .0075, 18, 6), lugar(0, 1.0, -.104, PI / 2 - .16)], [K.cilindro(.024, .05, 10), lugar(0, 1.052, -.045, -PI / 2)]), mat.laton()]];
}
/** Todo lo que no se mueve de un forro. El umbral, en z = 0; la sala, hacia +Z. */
export function forro(T) {
  const raso = mat.tela(RASO, { rugosidad: .55 }), L = Z0 - Z1, q = { ...todo, grosor: .05, hondo: .72 }, p = [];
  for (const s of [-1, 1]) p.push([K.acolchado(llana([s * X, 0, Z0], [0, 0, -L], [0, Y, 0], [-s, 0, 0]), { ...q, pads: [4, 4] }), raso]);
  p.push([K.acolchado(llana([-X, Y, Z0], [2 * X, 0, 0], [0, 0, -L], [0, -1, 0]), { ...q, pads: [2, 4] }), raso]);
  const b = []; for (const s of [-1, 1]) for (let i = 1; i < 4; i++) for (let j = 1; j < 4; j++) if (i !== 2 || j !== 2) b.push(K.orienta([s * (X - .016), Y * j / 4, Z0 - L * i / 4], [-s, 0, 0])); p.push([K.repite(K.torno([[.02, 0], [.018, .008], [.009, .014], [0, .015]], 7), b), mat.laton(HILO)]);
  p.push([K.en(K.caja(2 * X + .04, .03, LARGO, .003), 0, -.015, -LARGO / 2), mat.tela('#5a3f8c')], [K.une(...[-1, 1].map(s => [K.caja(.035, .006, LARGO - .02, .002), lugar(s * .47, .001, -LARGO / 2)])), mat.tela(HILO)]);
  const marco = [[K.caja(.1, Y + .06, .086, .008), lugar(-(ANCHO / 2 + .05), Y / 2 + .02, -.055)], [K.caja(.1, Y + .06, .086, .008), lugar(ANCHO / 2 + .05, Y / 2 + .02, -.055)], [K.caja(ANCHO + .2, .13, .086, .008), lugar(0, ALTO + .067, -.055)]]; p.push([K.une(...marco, ...marco.map(([g, m]) => [g, por(MEDIA, m)])), mat.madera('#4a3b63')]);
  for (const M of [null, MEDIA]) p.push([K.une([K.caja(1.3, Y + .06, .04, .004), por(M || lugar(), lugar(0, Y / 2, -.02))]), mat.madera('#4a3b63')]);
  for (const s of [-1, 1]) p.push([K.en(new THREE.PlaneGeometry(.36, .25, 2, 2), K.contra([s * (X - .054), Y / 2 + .1, -LARGO / 2], [-s, 0, 0])), T.etiqueta]);
  p.push([K.en(K.rosquilla(.115, .012, 20, 6), 0, Y - .05, -LARGO / 2), mat.laton()], [K.en(K.cupula(.108, 18, 4), 0, Y - .05, -LARGO / 2, PI), mat.luz('#ffe3bd', 1.7)]); return p;
}
/** Por dónde no se puede pasar dentro de un forro. */
export function ponerTope(S, W) {
  const c = (w, h, d, x, y, z) => S.choque(K.caja(w, h, d, 0), { en: por(W, lugar(x, y, z)) });
  c(.2, 2.6, LARGO, -(X + .05), 1.2, -LARGO / 2); c(.2, 2.6, LARGO, X + .05, 1.2, -LARGO / 2); c(1.6, .2, LARGO + .1, 0, Y + .06, -LARGO / 2); c(1.6, .2, LARGO + .2, 0, -.1, -LARGO / 2); c(1.5, 2.6, .2, 0, 1.2, -LARGO);
}
/** Donde nace el forro, lejos de todo, y donde se le calcula la luz, cerrado por las dos puntas. */
const NIDO = lugar(-60, 0, 0);
/**
 * El forro. Solo hay uno: se pone detrás de la puerta que se abre. Al cruzar viaja con el capitán, y el fondo que se tenía delante pasa a ser el revés de la hoja que se abre: no hay nada que cambie.
 *   pon(p) lo lleva a la puerta p; pasa(d), lo mismo al cruzar; quita(); paso() mueve el revés de la hoja con ella
 */
export function crearForro(S, T) {
  const parte = l => l.map(([g, m, en]) => [trozos(en ? g.clone().applyMatrix4(en) : g, null, .5), m]), op = { hornea: true, fino: 0 }, tubo = S.movil(parte(forro(T)), { ...op, en: NIDO, id: 'forro' }), dorsos = [NIDO, por(NIDO, MEDIA)].map(en => S.movil(parte(reves()), { ...op, en, id: 'dorso' })), n = V3(0, 1.98, -LARGO / 2).applyMatrix4(NIDO), todos = [tubo, ...dorsos];
  S.luz({ x: n.x, y: n.y, z: n.z, color: '#ffdcb0', fuerza: .5, alcance: 3.4, grupo: 'base', radio: .09 }); S.zona('forro', { nombre: 'Un pasillo', caja: [[-60.7, -.2, -LARGO - .05], [-59.3, 2.5, .1]], centro: [-60, 1.3, -LARGO / 2], eco: .2, se_ve: [], reflejo: false });
  // la del pasillo se asoma a la sala cuando se abre la puerta
  const umbral = S.luzViva({ color: '#ffdcb0', fuerza: 0, alcance: 2.7 }), q = V3(), pose = new THREE.Matrix4(), I = new THREE.Matrix4(), des = V3(), cubo = Array.from({ length: 6 }, () => V3()); let p = null, c = 1, s = 0, vuelta = false, [hoja, fondo] = dorsos;
  S.alumbra((w, amb, dir) => {
    if (!p) return false; q.copy(w).applyMatrix4(I); if (abs(q.x) > X || q.z > -.03 || q.z < -LARGO + .03 || q.y < -.3 || q.y > Y + .2) return false;
    S.luzEn(q.applyMatrix4(NIDO), cubo, dir); amb[2].copy(cubo[2]); amb[3].copy(cubo[3]); const mete = (k, x, z) => amb[k].copy(cubo[x >= 0 ? 0 : 1]).multiplyScalar(x * x).addScaledVector(cubo[z >= 0 ? 4 : 5], z * z); mete(0, c, s); mete(1, -c, -s); mete(4, -s, c); mete(5, s, -c); const { x, z } = dir; dir.x = x * c + z * s; dir.z = -x * s + z * c; return true;
  });
  const F = {
    tubo, umbral, get puerta() { return p; },
    pon(d) { p = d; pose.copy(d.W); if (vuelta) pose.multiply(MEDIA); pose.decompose(tubo.position, tubo.quaternion, des); I.copy(pose).invert(); c = pose.elements[0]; s = pose.elements[8]; pose.copy(d.W).multiply(MEDIA).decompose(fondo.position, fondo.quaternion, des); des.set(0, 1.75, .45).applyMatrix4(d.W); umbral.x = des.x; umbral.y = des.y; umbral.z = des.z; for (const o of todos) o.visible = true; F.paso(); },
    pasa(d) { vuelta = !vuelta; [hoja, fondo] = [fondo, hoja]; F.pon(d); },
    quita() { p = null; for (const o of todos) o.visible = false; umbral.fuerza = 0; },
    paso() { if (!p) return; const h = p.hoja, m = h.m; hoja.quaternion.copy(m.quaternion); hoja.position.copy(m.position).add(des.set(h.tipo === 'gira' ? -h.lado * .53 : 0, 0, h.tipo === 'corre' ? -.014 : 0).applyQuaternion(m.quaternion)); umbral.fuerza = .42 * h.k * h.k * (3 - 2 * h.k); },
  };
  if (!S.horno) F.quita(); return F;
}

/* ------------------------------------------------- letreros de cortinilla */
const VERT = 'attribute vec3 aF, aL; varying vec2 vU; varying vec3 vF, vL; void main(){ vU = uv; vF = aF; vL = aL; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }';
const FRAG = `varying vec2 vU; varying vec3 vF, vL; uniform sampler2D uTira; uniform float uN;
vec3 lee(float d){ return texture2D(uTira, vec2(vU.x, 1. - (vF.x + d + 1. - vU.y)/uN)).rgb; }
void main(){ vec3 c = (lee(-2.*vF.y) + lee(-vF.y) + lee(0.) + lee(vF.y) + lee(2.*vF.y))*.2; float b = abs(vU.y*2. - 1.), s = 1. - .62*b*b*b*b; gl_FragColor = vec4(min(c*s*(vL + vF.z), vec3(20.)), 1.); }`;
/** Una cortinilla por puerta, como las de los autobuses: la tira da vueltas y se para en un destino. Todas, en un solo dibujo. */
export function crearLetreros(S, { filas, pintar, puestos, ancho = .52, alto = .15, px = [416, 120] }) {
  const n = puestos.length, N = filas.length, pos = new Float32Array(n * 12), uv = new Float32Array(n * 8), aF = new THREE.BufferAttribute(new Float32Array(n * 12), 3), aL = new THREE.BufferAttribute(new Float32Array(n * 12), 3), idx = [], v = V3(), amb = Array.from({ length: 6 }, () => V3()), d4 = new THREE.Vector4();
  puestos.forEach((M, i) => { [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([a, b], k) => { v.set((a - .5) * ancho, (b - .5) * alto, 0).applyMatrix4(M).toArray(pos, (i * 4 + k) * 3); uv.set([a, b], (i * 4 + k) * 2); }); const o = i * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aF', aF); g.setAttribute('aL', aL); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(V3(), 1e4); aF.setUsage(THREE.DynamicDrawUsage); aL.setUsage(THREE.DynamicDrawUsage);
  let tex = null; if (!S.horno) { const c = document.createElement('canvas'); c.width = px[0]; c.height = px[1] * N; const x = c.getContext('2d', { willReadFrequently: true }); filas.forEach((f, i) => { x.save(); x.translate(0, px[1] * i); x.beginPath(); x.rect(0, 0, ...px); x.clip(); pintar(x, ...px, f, i); x.restore(); }); tex = new THREE.CanvasTexture(c); tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; }
  const malla = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uTira: { value: tex }, uN: { value: N } }, toneMapped: false })); malla.frustumCulled = false; S.propio(malla, { zona: '' });
  const L = puestos.map((M, i) => ({ f: 0, de: 0, a: 0, k: 1, s: 1, b: .5, meta: .5, p: V3(0, 0, .12).applyMatrix4(M), n: V3(0, 0, 1).transformDirection(M), v: 0, i }));
  const escribe = l => { for (let k = 0; k < 4; k++) aF.setXYZ(l.i * 4 + k, l.f, l.v, l.b); aF.needsUpdate = true; }; L.forEach(escribe);
  return {
    malla, L, filas, de: id => filas.findIndex(f => f.id === id),
    /** Se queda en la fila `f`. `seg` 0: de golpe; `vueltas`: las que da antes. */
    pon(i, f, seg = 0, vueltas = 0) { const l = L[i]; l.v = 0; if (seg <= 0) { l.f = l.a = f; l.k = 1; } else { l.de = ((l.f % N) + N) % N; l.a = f + (f < l.de - .01 ? N : 0) + vueltas * N; l.k = 0; l.s = seg; } escribe(l); },
    brilla(i, v) { L[i].meta = v; }, girando: i => L[i].k < 1, fila: i => ((Math.round(L[i].f) % N) + N) % N,
    paso(dt, cuales) {
      for (const i of cuales) {
        const l = L[i]; if (l.k < 1) { l.k = min(1, l.k + dt / l.s); const e = 1 - (1 - l.k) ** 3, r = l.k > .82 ? .06 * sin((l.k - .82) / .18 * PI * 2) * (1 - l.k) * 5 : 0, f = mezcla(l.de, l.a, e) + r; l.v = l.k >= 1 ? 0 : topa((f - l.f) / max(dt, .004) * .0045, -.3, .3); l.f = l.k >= 1 ? l.a : f; }
        l.b += (l.meta - l.b) * (1 - exp(-dt * 5)); escribe(l); S.luzEn(l.p, amb, d4); let r = 0, g = 0, b = 0; for (const [k, c] of [[0, l.n.x], [2, l.n.y], [4, l.n.z]]) { const a = amb[c >= 0 ? k : k + 1], w = c * c; r += a.x * w; g += a.y * w; b += a.z * w; } for (let k = 0; k < 4; k++) aL.setXYZ(i * 4 + k, r * .8, g * .8, b * .8);
      }
      aL.needsUpdate = true;
    },
  };
}
/** La caja del letrero, con su ventanilla. Centrada; mira a +Z. */
export const cajetin = (c = '#4a3b63', w = .52, h = .15) => [[K.chapa(K.rect(w + .1, h + .09, .035, 2), .05, { b: .007, huecos: [K.rect(w, h, .006, 1)], atras: false }), mat.chapa(c)], [K.en(new THREE.PlaneGeometry(w + .06, h + .06), 0, 0, .008), mat.mate('#17131f')], [K.une(...[-1, 1].map(s => [K.cilindro(.012, .012, 6), lugar(s * (w / 2 + .027), 0, .046, PI / 2)])), mat.laton()]];

/* ------------------------------------------------------------ puertas */
/** Una hoja: `cara` son las piezas que se ven desde la sala (z ≥ 0, x de −.52 a .52, y de 0 a 2.1). lado: dónde está el gozne (−1 o 1). tipo: 'gira' o 'corre'. */
export function ponerHoja(S, { id, zona, W, cara, lado = -1, tipo = 'gira', canto = mat.madera('#4a3b63') }) {
  const g = lado * .53, h = tipo === 'corre' ? -.014 : 0, partes = C.compacta(C.mueve([...cara, [K.en(K.caja(1.04, 2.1, .045, .005), 0, 1.06, -.0225), canto]], lugar(tipo === 'gira' ? -g : 0, 0, h))), M = por(W, lugar(tipo === 'gira' ? g : 0, 0, 0)), m = S.movil(partes, { en: M, zona, choca: true, id });
  return { id, m, lado, tipo, q0: m.quaternion.clone(), p0: m.position.clone(), dx: V3(1, 0, 0).transformDirection(W), k: 0, abre: false, vel: 1.8, t: 0 };
}
const EJE = V3(0, 1, 0), giro = new THREE.Quaternion();
export function mueveHoja(h, dt) {
  const a = h.abre ? 1 : 0; if (h.k === a && h.puesta === a) return false; h.k = a > h.k ? min(1, h.k + dt * h.vel) : max(0, h.k - dt * h.vel); h.puesta = h.k; const e = h.k * h.k * (3 - 2 * h.k);
  if (h.tipo === 'gira') h.m.quaternion.copy(h.q0).multiply(giro.setFromAxisAngle(EJE, h.lado * ABRE * e)); else h.m.position.copy(h.p0).addScaledVector(h.dx, -h.lado * 1.03 * e); return true;
}

/**
 * Cruzar: se entra por una puerta, se cierra detrás y se abre otra delante. Entre medias, con las dos cerradas, el capitán cambia de forro.
 *   puertas: [{ id, sala, W, hoja, clavo }]; destino(p) → la puerta por la que se sale; luces(sala, seg) las pone como estén allí (null: a oscuras);
 *   cruza(p, d, T): justo en el cambio, con la matriz T que lleva de un forro al otro.
 */
/** Si la hoja, ya quieta, tiene al capitán encima: una puerta que se abre no empuja a nadie, y solo estorba cuando se ha apartado. */
const roz = V3(), rq = new THREE.Quaternion(), roza = (h, p) => { roz.copy(p).sub(h.m.position).applyQuaternion(rq.copy(h.m.quaternion).invert()); return abs(roz.x + (h.tipo === 'gira' ? h.lado * .53 : 0)) < .9 && abs(roz.z) < .42; };
export function crearCruces(S, { puertas, F, destino, luces, cruza, suena }) {
  const q = V3(), T = new THREE.Matrix4(), v = V3(); let activa = null, espera = null; for (const p of puertas) p.I = p.W.clone().invert();
  const R = { modo: 'fuera', p: null, d: null, sala: puertas[0].sala, fondo: V3(0, -99, 0), t: 0 }, loc = (p, x) => q.copy(x).applyMatrix4(p.I), cierra = (p, vel = 1.8) => { const h = p.hoja; if (!h.abre) { if (h.k > 0) h.vel = max(h.vel, vel); return; } h.abre = false; h.vel = vel; suena('cierra', p); };
  // forro no hay más que uno: si queda otra puerta abierta, se cierra antes
  const abre = (p, vel = 1.7) => { if (activa && activa !== p && activa.hoja.k > 0) { espera = p; cierra(activa, 5); return; } espera = null; activa = p; F.pon(p); p.hoja.abre = true; p.hoja.vel = vel; p.hoja.t = 0; suena('abre', p); };
  const empieza = (p, d) => { R.modo = 'cerrando'; R.p = p; R.d = d; espera = null; cierra(p, 4.2); };
  const salta = () => { const { p, d } = R; T.copy(d.W).multiply(MEDIA).multiply(p.I); S.traslada({ de: p.W, a: por(d.W, MEDIA) }); F.pasa(d); R.sala = d.sala; R.modo = 'saliendo'; R.t = 0; R.fondo.set(0, 1.05, -LARGO + .1).applyMatrix4(d.W); luces(d.sala, 0); cruza(p, d, T); abre(d, 1.9); };
  Object.defineProperties(R, Object.getOwnPropertyDescriptors({
    abre, cierra, vuelve() { if (R.modo !== 'saliendo') return; empieza(R.d, R.p); }, get dentro() { return R.modo !== 'fuera'; }, get activa() { return activa; },
    /** Todo cerrado y el capitán fuera, sin más ceremonia. */
    limpia(sala) { for (const p of puertas) { const h = p.hoja; h.abre = false; h.k = 0; h.puesta = null; mueveHoja(h, 0); h.m.choca = true; } activa = espera = R.p = R.d = null; R.modo = 'fuera'; R.sala = sala; R.fondo.y = -99; F.quita(); },
    paso(dt) {
      const c = S.capitan; for (const p of puertas) { const h = p.hoja; if (p.sala === R.sala || h.k > 0) { mueveHoja(h, dt); if (h.k < 1) h.duro = false; h.m.choca = p === R.p && R.modo === 'cerrando' ? false : h.k <= 0 ? !h.abre : h.k >= 1 && (h.duro ||= !roza(h, c.pos)); } }
      if (R.modo === 'fuera') for (const p of puertas) {
        const h = p.hoja; if (p.sala !== R.sala || !h.abre || h.fija) continue; loc(p, c.pos); const hondo = abs(q.x) < .62 && q.z < 0 && q.z > -LARGO - .2 && abs(q.y) < 1.6; if (hondo && q.z < -.5 && h.k > .5) { empieza(p, destino(p)); break; }
        h.t += dt; const lejos = hypot(q.x, q.z); if (!hondo && (lejos > 3.6 || (h.t > 7 && lejos > 1.75) || (h.salida && lejos > 1.62 && h.t > .7))) { h.salida = false; cierra(p, 1.5); }
      } else if (R.modo === 'cerrando') { loc(R.p, c.pos); if (q.z > -.38 && R.p.hoja.k > .25) { R.modo = 'fuera'; abre(R.p, 3); } else if (R.p.hoja.k <= 0) salta(); else if (q.z > -.42 && c.vel) { v.set(0, 0, -1).transformDirection(R.p.W); c.vel.addScaledVector(v, dt * 14); } }
      else if (R.modo === 'saliendo') { R.t += dt; loc(R.d, c.pos); if (q.z > .5 || abs(q.x) > .9) { R.modo = 'fuera'; R.d.hoja.salida = true; R.d.hoja.t = 0; R.fondo.y = -99; } }
      if (R.modo !== 'fuera') { const r = hypot(c.vel.x, c.vel.y, c.vel.z); if (r > 3.1) c.vel.multiplyScalar(mezcla(1, 3.1 / r, min(1, dt * 18))); }
      if (activa) { if (R.modo === 'fuera' && activa.hoja.k <= 0 && !activa.hoja.abre) { activa = null; F.quita(); if (espera) abre(espera); } else F.paso(); }
    },
  })); return R;
}
