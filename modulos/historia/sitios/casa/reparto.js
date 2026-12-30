// reparto.js · (Destripa el final: ver GUION-FINAL.md.) Las trece en escena: sus luces por el cielo, cómo entra cada una, dónde se sienta y a quién mira. Y lo que pasa de mano en mano en esa mesa.
//   const cosas = ponReparto(S, { puntos, piezas })      en `preparar`: crea lo que se mueve, escondido
//   const R = cosas.reparto.con(C)                       en `jugar`: R.llegaLuz(id) · R.nace(id) · R.entra(id) · R.sienta(id) · R.atiende(id, seg) · R.parteBizcocho() · R.sirveTe() · R.seVan()
import * as THREE from 'three';
import { crearSonda, quienSonda } from '../../personajes/sondas.js';
import { ponerGato } from '../../personajes/gato.js';
import { crearCasita } from '../../historia/casita.js';
import { SALIDA } from '../../historia/partida.js';
import { MOTIVOS, PULSO } from '../../historia/nana.js';
import { junta, torno, deListas } from '../../motor/formas.js';
import { SITIOS, MESA } from './cocina.js';
import { CORONA } from './muebles.js';
import { PI, TAU, V, Tr, cil, lim, esc, mez, altura, LLEGADA, LLEGADA_Y } from './medidas.js';

/** Dónde se sienta cada cual: { x, y, z, ry }. */
export const SITIO = Object.fromEntries(SITIOS.map(s => [s.id, s]));
/** En qué orden entran por la puerta. Errante va por la de atrás, Farolillo se entretiene en el porche y Cometa Azul llega la última. */
export const ENTRAN = ['lirio', 'paciencia', 'vigia', 'grulla', 'marea', 'linterna', 'polilla', 'nana', 'sextante', 'duermevela'];
/** A qué paso va cada una, en metros por segundo. */
const PASO = { lirio: 1.25, paciencia: 1.35, farolillo: 1.6, vigia: 1.4, marea: 1.5, cometa: 0.85, grulla: 1.7, errante: 1.9, duermevela: 0.9, linterna: 1.75, nana: 1.2, polilla: 3, sextante: 1.45 };
const FILA_A = -3.3, FILA_B = -7.86, clara = c => `#${new THREE.Color(c).lerp(new THREE.Color('#fff1c8'), 0.42).getHexString()}`;

/** Un trozo de bizcocho: una de catorce partes, con su corteza y sus dos cortes. Se apoya en y = 0, con la punta hacia −Z. */
function trozo() {
  const perfil = CORONA, a = PI / 14 * 0.94, n = 5, m = perfil.length, P = [], I = [];
  for (let i = 0; i <= n; i++) { const t = -a + 2 * a * i / n; for (const [r, y] of perfil) P.push(Math.sin(t) * r, y, Math.cos(t) * r - 0.13); }
  for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const q = i * m + j; I.push(q, q + m, q + 1, q + 1, q + m, q + m + 1); }
  const corte = s => { const Q = [Math.sin(s * a) * 0.132, 0.07, Math.cos(s * a) * 0.132 - 0.13], J = []; for (const [r, y] of perfil) Q.push(Math.sin(s * a) * r, y, Math.cos(s * a) * r - 0.13); for (let j = 1; j <= m; j++) { const k = j < m ? j + 1 : 1; s > 0 ? J.push(0, k, j) : J.push(0, j, k); } return deListas(Q, null, J); };
  return { corteza: deListas(P, null, I), miga: junta([[corte(1), null], [corte(-1), null]]) };
}

export function ponReparto(S, { piezas }) {
  const gato = ponerGato(S, { en: { x: LLEGADA.x + 1.5, y: LLEGADA_Y, z: LLEGADA.z - 2.9, ry: 2.6 }, zona: '' }), sondas = {};
  for (const id of SALIDA) { const o = sondas[id] = crearSonda(S, id, { en: { x: 0, y: -60, z: 0 }, zona: '', choca: false }); o.visible = false; if (o.figura) o.figura.visible = false; }
  const casita = crearCasita(S, { casilla: piezas.atlas.casilla, zona: 'cocina', px: 92, tinte: '#efe9f2' }); casita.visible = false;
  // la bola de agua en la que viaja Marea Lenta
  const bola = S.movil([[new THREE.SphereGeometry(0.6, 40, 26), { tipo: 'vidrio', color: '#5fa0bd', rugosidad: 0.04, opacidad: 0.26 }], [new THREE.SphereGeometry(0.565, 30, 18, 0, TAU, PI * 0.5, PI * 0.5).scale(1, 1, 1), { tipo: 'vidrio', color: '#3f7f9c', rugosidad: 0.05, opacidad: 0.34 }]], null, { en: { x: 0, y: -60, z: 0 }, choca: false, zona: '', fino: 0 }); bola.visible = false;
  // el bizcocho en catorce partes: tres tandas que salen de la bandeja y crecen por el camino
  const T = piezas.bandeja, M = MESA, PLATO = M.y + 0.013, plato = s => s.id === 'marea' ? V(M.x - M.l / 2 + 0.3, M.y, M.z) : s.id === 'capitan' ? V(M.x + M.l / 2 - 0.3, M.y, M.z) : V(s.x, M.y, M.z + Math.sign(s.z - M.z) * (M.a / 2 - 0.24)), { corteza, miga } = trozo(), az = S.azar('trozos');
  const COR = { tipo: 'tierra', color: '#a06c39', rugosidad: 0.8, grano: 2.6 }, MIG = { tipo: 'tierra', color: '#dcb06a', rugosidad: 0.95, grano: 3.4 };
  const tanda = l => { const c = [], m = []; for (const s of l) { const p = plato(s), g0 = az.entre(-0.4, 0.4), t = Tr(p.x - T.x, 0, p.z - T.z, 0, s.id === 'capitan' ? 0.42 : s.ry + g0); c.push([corteza, t]); m.push([miga, t]); } const g = S.movil([[junta(c), COR], [junta(m), MIG]], null, { en: { x: T.x, y: PLATO, z: T.z }, choca: false, zona: 'cocina', fino: 0 }); g.visible = false; return g; };
  const trozos = [SITIOS.filter(s => s.ry === 0), SITIOS.filter(s => s.ry === PI), SITIOS.filter(s => s.id === 'marea' || s.id === 'capitan')].map(tanda);
  const quince = S.movil([[corteza, COR], [miga, MIG]], null, { en: { x: T.x, y: T.y, z: T.z }, choca: false, zona: 'cocina', fino: 0 }); quince.visible = false;
  const sueltas = (x, z, n, r) => Array.from({ length: n }, () => { const a = az() * TAU, d = Math.sqrt(az()) * r, e = az.entre(0.003, 0.0075); return [new THREE.IcosahedronGeometry(e, 0), Tr(x + Math.cos(a) * d, e * 0.7, z + Math.sin(a) * d, az() * 3, az() * 3)]; });
  const vacia = S.movil([[torno([[0.05, 0.004], [0.24, 0.004], [0.255, 0.016], [0.25, 0.018]], 30), { base: 'cobre', rugosidad: 0.4, dosCaras: true }], [torno([[0.235, 0], [0.24, 0.004], [0, 0.004]], 30), { base: 'cobre', rugosidad: 0.4 }], [junta(sueltas(0, 0, 16, 0.19).map(([g, m]) => [g, Tr(0, 0.0045, 0).multiply(m)])), MIG]], null, { en: { x: T.x, y: T.y, z: T.z }, choca: false, zona: 'cocina', fino: 0 }); vacia.visible = false;
  const migas = S.movil([[junta(SITIOS.flatMap(s => { const p = plato(s); return sueltas(p.x - T.x, p.z - T.z, 5, 0.06).map(([g, m]) => [g, Tr(0, p.y + 0.014 - T.y, 0).multiply(m)]); })), MIG]], null, { en: { x: T.x, y: T.y, z: T.z }, choca: false, zona: 'cocina', fino: 0 }); migas.visible = false;
  const chorro = S.movil([[cil(0.0032, 0.0042, 0.075, 7), { tipo: 'vidrio', color: '#9a5a2c', rugosidad: 0.05, opacidad: 0.8 }]], null, { en: { x: T.x, y: T.y, z: T.z }, choca: false, zona: 'cocina', fino: 0 }); chorro.visible = false;
  // trece luces, cada una con su estela de tres
  const puntos = S.destellos(SALIDA.length * 4, '#fff1c8', { zona: '' }), luces = {}, vivas = [0, 1].map(() => S.luzViva({ fuerza: 0, alcance: 7, color: '#ffe6b8' }));
  SALIDA.forEach((id, i) => { const c = clara(quienSonda(id).color); luces[id] = { id, i, p: V(0, -60, 0), k: 0, tam: 1, fase: i * 1.7, cola: [V(), V(), V()], color: c, pintada: true }; for (let j = 0; j < 4; j++) puntos.pon(i * 4 + j, { x: 0, y: -60, z: 0, tam: 0.1, color: c, k: 0 }); });
  return { gato, ...sondas, sondas, casita, bola, trozos, quince, vacia, migas, chorro, luces, reparto: { con: C => dirige(C, { gato, sondas, bola, trozos, quince, vacia, migas, chorro, luces, puntos, vivas }) } };
}

/** Algo que se lleva con las dos manos: delante de la barriga y sin retrasarse ni un fotograma. */
export function enManos(C, o, { baja = 0.4, lejos = 0.62, ry = 0 } = {}) {
  const { S, M } = C, c = M.camara, p0 = o.position.clone(), q0 = o.quaternion.clone(), p1 = V(), q1 = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), mundo = o.updateWorldMatrix; let k = 0;
  const donde = () => { e.setFromQuaternion(c.quaternion, 'YXZ'); const y = e.y; p1.set(c.position.x - Math.sin(y) * lejos, c.position.y - baja, c.position.z - Math.cos(y) * lejos); q1.setFromEuler(e.set(0, y + ry, 0)); };
  o.updateWorldMatrix = function (a, b) { donde(); o.position.lerpVectors(p0, p1, k); o.position.y += Math.sin(PI * k) * 0.06; o.quaternion.slerpQuaternions(q0, q1, k); return mundo.call(this, a, b); };
  return {
    coge: (seg = 0.9) => C.anima(seg, x => { k = x; }),
    async deja({ x, y, z, ry: giro = 0 }, { seg = 0.9, arco = 0.1 } = {}) { donde(); delete o.updateWorldMatrix; const a = o.position.clone(), qa = o.quaternion.clone(), b = V(x, y, z), qb = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, giro, 0)); await C.anima(seg, t => { o.position.lerpVectors(a, b, t); o.position.y += Math.sin(PI * t) * arco; o.quaternion.slerpQuaternions(qa, qb, t); }); void S; },
  };
}

function dirige(C, X) {
  const { S, M, piezas } = C, { gato, sondas, bola, trozos, quince, vacia, migas, chorro, luces, puntos, vivas } = X, sentadas = new Set(), reloj = {}, az = S.azar('sobremesa'), son = S.sonido; let foco = null, tFoco = 0, t = 0;
  const cara = id => sondas[id].cara, anima = (seg, f, c) => S.anima(seg, f, c), T0 = piezas.bandeja;

  // ——— luces ———
  const pinta = l => { const k = l.k * (0.9 + 0.1 * Math.sin(t * 5 + l.fase)); puntos.pon(l.i * 4, { x: l.p.x, y: l.p.y, z: l.p.z, tam: l.tam, k }); l.cola.forEach((q, j) => { const d = q.distanceTo(j ? l.cola[j - 1] : l.p); puntos.pon(l.i * 4 + j + 1, { x: q.x, y: q.y, z: q.z, tam: l.tam * (0.62 - j * 0.15), k: k * (0.42 - j * 0.12) * lim(d * 2.4) }); }); };
  C.vigila(dt => {
    t += dt; tFoco -= dt; let cerca = []; for (const l of Object.values(luces)) { if (l.k <= 0.001) { if (l.pintada) { l.k = 0; l.p.y = -60; pinta(l); l.pintada = false; } continue; } if (!l.pintada) for (const q of l.cola) q.copy(l.p); l.pintada = true; let a = l.p; for (const [j, q] of l.cola.entries()) { q.lerp(a, 1 - Math.exp(-dt * (13 - j * 2))); a = q; } pinta(l); const c = M.camara.position; cerca.push([l.p.distanceTo(c) - l.k * 2, l]); }
    cerca.sort((a, b) => a[0] - b[0]); vivas.forEach((v, i) => { const l = cerca[i]?.[1]; if (!l) { v.fuerza = 0; return; } v.x = l.p.x; v.y = l.p.y; v.z = l.p.z; v.fuerza = 0.55 * l.k * Math.min(1.6, l.tam); });
    if (bola.visible) { const m = sondas.marea.raiz; bola.position.set(m.position.x, m.position.y + 0.1, m.position.z); bola.rotation.y = t * 0.4; bola.scale.set(1 + Math.sin(t * 2.1) * 0.012, 1 + Math.sin(t * 2.1 + 2) * 0.016, 1 + Math.sin(t * 1.7) * 0.012).multiplyScalar(R.agua); }
    // a quién mira cada una: a quien habla; si no, a lo que le parece
    for (const id of sentadas) { const o = sondas[id], r = reloj[id] ||= { t: az() * 3, a: null }; if (foco && tFoco > 0) { const q = id === foco ? 'capitan' : foco; if (r.a !== q) { if ((r.espera ??= az() * 0.45) > 0) { r.espera -= dt; continue; } r.a = q; r.espera = null; r.t = 1 + az() * 2; q === 'capitan' ? o.mirar(M.camara) : q === 'gato' ? o.mirar(3.1, 0.3, -1.2) : o.mirar(...cara(q).toArray()); } continue; }
      if ((r.t -= dt) > 0) continue; r.t = 2.4 + az() * 5.2; r.a = null; r.espera = null; const k = az(); if (k < 0.24) o.mirar(M.camara); else if (k < 0.5) o.mirar(MESA.x, MESA.y + 0.1, MESA.z); else if (k < 0.62 || id === 'polilla') o.mirar(MESA.x, 3.4, MESA.z); else if (k < 0.72) o.mirar(-1, 5.4, -10); else { const l = [...sentadas].filter(x => x !== id), q = l[az() * l.length | 0]; if (q) o.mirar(...cara(q).toArray()); } }
  });
  /** Trece notas sueltas: el motivo de una sonda, una vez, desde donde se diga. */
  const motivo = (id, en = null, v = 1, alcance = 20) => { const m = MOTIVOS[id], t0 = m.notas[0][0]; for (const [p, hz, seg, f = 1] of m.notas) son.tono({ hz, dura: m.corta ? seg : seg + 0.5, forma: m.forma, fuerza: 0.062 * (m.fuerza || 1) * f * v, ataque: m.ataque, eco: 1.3, en, alcance, retraso: (p - t0) * PULSO, vibra: m.vibra || 0 }); };
  /** De un punto a otro en curva; `alto` es lo que se levanta a mitad de camino. */
  const vuela = (l, b, seg, { alto = 0, lado = 0, curva } = {}) => { const a = l.p.clone(), m = a.clone().lerp(b, 0.5), d = b.clone().sub(a).normalize(), n = V(-d.z, 0, d.x); m.addScaledVector(n, lado); m.y += alto; return anima(seg, k => { const u = 1 - k; l.p.set(a.x * u * u + 2 * m.x * u * k + b.x * k * k, a.y * u * u + 2 * m.y * u * k + b.y * k * k, a.z * u * u + 2 * m.z * u * k + b.z * k * k); }, curva); };
  /** Dónde esperan, en corro sobre la hierba, mirando a la puerta. */
  const corro = id => { const l = SALIDA.filter(x => x !== 'farolillo' && x !== 'errante'), j = Math.max(0, l.indexOf(id)), b = mez(-1.12, 1.12, j / (l.length - 1)), r = 7.6 + (j % 3) * 1.8, x = 0.3 + Math.sin(b) * r, z = 1.8 + Math.cos(b) * r * 0.9; return V(x, altura(x, z) + 2.2 + (j * 7 % 5) * 0.22, z); };

  /** Por dónde se entra: por el medio, o por un lado si el capitán está en la puerta. */
  const carril = () => { const c = S.capitan.pos; return c.z > -2 && c.z < 5.5 && Math.abs(c.x - 0.12) < 0.85 ? (c.x > 0.12 ? c.x - 1.05 : c.x + 1.05) : 0.12; };

  const R = {
    ...X, SITIO, sentadas, corro, motivo, agua: 1,
    /** Todas miran a quien habla. */
    atiende(id, seg = 3) { foco = sondas[id] ? id : id === 'sputnik' ? 'gato' : null; tFoco = seg; for (const r of Object.values(reloj)) r.espera = null; },
    /** Una luz cruza el cielo desde lejísimos y se queda en el corro (o donde se diga). */
    async llegaLuz(id, { a = null, seg = 9 } = {}) {
      const l = luces[id], i = SALIDA.indexOf(id), h = Math.sin(i * 78.2 + 3) * 0.5 + 0.5, detras = i % 4 === 3, az0 = detras ? PI + (h - 0.5) * 1.6 : mez(-1.25, 1.25, (i * 5 % 13) / 12), el = detras ? 0.75 + h * 0.3 : 0.3 + h * 0.42, R0 = 170; a ||= corro(id); l.p.set(Math.sin(az0) * Math.cos(el) * R0, Math.sin(el) * R0, 6 + Math.cos(az0) * Math.cos(el) * R0); l.tam = 3.4; l.k = 0; l.pintada = false;
      anima(1.4, k => { l.k = k; }); anima(seg, k => { l.tam = mez(3.4, 0.62, esc(0.2, 1, k)); }, x => x); await vuela(l, a, seg, { alto: 16, lado: (h - 0.5) * 60, curva: x => 1 - Math.pow(1 - x, 2.6) }); motivo(id, l.p.clone(), 0.55); R.flota(id, a);
    },
    flota(id, a) { const l = luces[id]; l.quieta?.(); l.quieta = C.vigila(() => { l.p.set(a.x + Math.sin(t * 0.7 + l.fase) * 0.16, a.y + Math.sin(t * 1.1 + l.fase * 2) * 0.2, a.z + Math.cos(t * 0.6 + l.fase) * 0.16); }); },
    /** La luz baja al camino, se abre y ahí está. */
    async nace(id, { x, z, ry = PI, y = null, seg = 1.15 }) {
      const l = luces[id], o = sondas[id], suelo = y ?? altura(x, z); l.quieta?.(); l.quieta = null; const flota = id === 'marea' ? 1.05 : id === 'polilla' ? 1.5 : 0; await vuela(l, V(x, suelo + flota + 0.75, z), seg, { alto: 0.7 }); o.en({ x, y: suelo + flota, z, ry }); viste(id, false); o.visible = true; if (id === 'marea') { bola.visible = true; R.agua = 0.1; anima(0.5, k => { R.agua = k; }); } o.gesto('salto'); const hz = MOTIVOS[id].notas[0][1]; son.campana({ hz: hz < 300 ? hz * 2 : hz, dura: 1.8, fuerza: 0.05, en: l.p.clone(), alcance: 24 }); const t0 = l.tam; await anima(0.5, k => { l.tam = t0 * (1 + 2.6 * k); l.k = 1 - k; }); l.k = 0; l.tam = t0;
    },
    /** Un brinco hasta un sitio: a la silla, al suelo o al escalón. */
    async brinca(id, { x, y, z, ry }, { alto = 0.5, seg = 0.62 } = {}) { const o = sondas[id], p = o.raiz.position, a = p.clone(), r0 = o.raiz.rotation.y, d = ry === undefined ? 0 : Math.atan2(Math.sin(ry - r0), Math.cos(ry - r0)); son.golpe({ tipo: 'tela', en: a, fuerza: 0.22, hz: 1.4 }); await anima(seg, k => { p.set(mez(a.x, x, k), mez(a.y, y, k) + Math.sin(PI * k) * alto, mez(a.z, z, k)); o.raiz.rotation.y = r0 + d * k; }, k => k); son.golpe({ tipo: 'madera', en: p, fuerza: 0.3, hz: 1.3 }); },
    /** El camino entero: puerta, cocina y silla. `en`: { felpudo, dentro } → lo que hace al pasar por ahí. */
    async entra(id, en = {}) {
      const o = sondas[id], s = SITIO[id], v = PASO[id]; if (id === 'marea') return aguaVa(o, s, en); if (id === 'polilla') return lampara(o, s, en); if (id === 'errante') return porDetras(o, s, en);
      const y0 = o.raiz.position, cx = carril(), cam = [{ x: cx, y: altura(cx, 2.6), z: 2.6 }, { x: cx, y: 0.03, z: 0.95 }]; o.mirar(M.camara); if (id === 'grulla') o.vuela = 0.35; if (y0.z > 0.5) await o.recorre(cam, { v }); await en.felpudo?.(o); const [antes, luego] = s.ry === 0 ? [[{ x: cx, y: 0, z: -1.3 }, { x: -1.7, y: 0, z: -3.0 }], [{ x: -2.05, y: 0, z: -4.4 }, { x: -2.05, y: 0, z: -7.2 }, { x: -1.3, y: 0, z: FILA_B }, { x: s.x, y: 0, z: FILA_B }]] : [[{ x: cx, y: 0, z: -1.3 }, { x: 0.75, y: 0, z: FILA_A }], [{ x: s.x, y: 0, z: FILA_A }]];
      await o.recorre(antes, { v }); await en.dentro?.(o); await o.recorre(luego, { v }); await R.brinca(id, s, { alto: 1.12 - s.y / 2 }); if (id === 'grulla') o.vuela = 0; R.sienta(id, false);
    },
    /** Ya sentada. Con `ya`, de golpe: para quien vuelve otro día. */
    sienta(id, ya = true) { const o = sondas[id], s = SITIO[id]; if (ya) { o.en({ x: s.x, y: s.y, z: s.z, ry: s.ry }); luces[id].quieta?.(); luces[id].quieta = null; luces[id].k = 0; } viste(id, true); o.visible = true; if (id === 'marea') { bola.visible = false; } sentadas.add(id); },
    sientaTodas() { for (const id of SALIDA) R.sienta(id); },
    /** Lo mismo, sin paseo: la luz entra por la puerta y se sienta. */
    async acude(id) { const l = luces[id], s = SITIO[id]; l.quieta?.(); l.quieta = null; l.pintada = false; const d = V(0.1, 2.4 + Math.sin(l.fase) * 0.8, -0.6); await vuela(l, d, 1.5, { alto: 0.6 }); await vuela(l, V(s.x, s.y + 0.9, s.z), 1.7, { alto: 1.6, lado: Math.sin(l.fase) * 1.4 }); R.sienta(id, false); const o = sondas[id]; o.en({ x: s.x, y: s.y, z: s.z, ry: s.ry }); o.gesto('salto'); motivo(id, l.p.clone(), 0.5); const t0 = l.tam; await anima(0.5, k => { l.tam = t0 * (1 + 2.6 * k); l.k = 1 - k; }); l.k = 0; l.tam = t0; },
    /** Ya en el corro: para quien lo dejó a medias. */
    espera(id) { const l = luces[id], a = corro(id); l.p.copy(a); l.k = 1; l.tam = 0.62; l.pintada = false; R.flota(id, a); },
    /** Una silla vacía, un instante antes de que se note. */
    levanta(id) { sentadas.delete(id); sondas[id].visible = false; },
    async parteBizcocho() {
      const b = piezas.bizcocho; vacia.visible = true; vacia.position.copy(b.position); const p = b.position.clone(), Y = MESA.y + 0.013;
      for (const [i, g] of trozos.entries()) { g.visible = true; g.scale.setScalar(0.02); son.golpe({ tipo: 'tela', en: p, fuerza: 0.35, hz: 1.7 + i * 0.2 }); const va = anima(0.85, k => { g.scale.setScalar(Math.max(0.02, k)); g.position.y = mez(p.y, Y, k) + Math.sin(PI * k) * 0.2; }); anima(0.4, k => { const e = 1 - (i + k) / 3; b.scale.setScalar(Math.max(0.02, e)); }); await S.espera(0.42); if (i === 2) { b.visible = false; await va; } } for (let i = 0; i < 5; i++) son.golpe({ tipo: 'metal', en: p, fuerza: 0.05, hz: 5 + i * 0.3 });
    },
    /** El que no estaba contado: de la bandeja a la zapatilla. */
    async parteQuince({ x, y, z }) { const a = V(T0.x, T0.y + 0.06, T0.z), b = V(x, y, z); quince.visible = true; son.golpe({ tipo: 'tela', en: a, fuerza: 0.35, hz: 2.2 }); await anima(1.5, k => { quince.position.lerpVectors(a, b, k); quince.position.y += Math.sin(PI * k) * 1.1; quince.rotation.y = k * 5; quince.scale.setScalar(Math.min(1, 0.05 + k * 3)); }); son.golpe({ tipo: 'tela', en: b, fuerza: 0.4, hz: 1.2 }); await S.espera(1.6); for (let i = 0; i < 3; i++) { await anima(0.16, k => { quince.scale.setScalar(1 - (i + k) / 3 * 0.98); }); son.golpe({ tipo: 'tela', en: b, fuerza: 0.16, hz: 2.6 }); await S.espera(0.34); } quince.visible = false; },
    /** Todas a la vez, sin que se note cuándo: ya no queda. */
    async comen() { migas.visible = true; await Promise.all(trozos.map(async (g, i) => { await S.espera(i * 0.7); for (let n = 0; n < 4; n++) { await anima(0.18, k => { const e = 1 - (n + k) / 4; g.scale.y = Math.max(0.02, e); }); await S.espera(0.9 + i * 0.2); } g.visible = false; g.scale.setScalar(1); })); },
    sirveBizcocho() { piezas.bizcocho.visible = false; vacia.visible = true; for (const g of trozos) { g.visible = true; g.scale.setScalar(1); } },
    comeBizcocho() { piezas.bizcocho.visible = false; vacia.visible = true; for (const g of trozos) g.visible = false; migas.visible = true; },
    /** La tetera da la vuelta a la mesa: una taza cada una, y la del capitán, la primera. */
    async sirveTe() {
      const q = piezas.tetera, inf = piezas.infusion, a = q.position.clone(), qa = q.quaternion.clone(), e = new THREE.Euler(0, 0, 0, 'YXZ'), orden = ['marea', 'vigia', 'lirio', 'paciencia', 'sextante', 'errante', 'farolillo', 'capitan', 'cometa', 'duermevela', 'nana', 'polilla', 'linterna', 'grulla']; inf.visible = true; inf.position.y = -0.052; const va = piezas.vaho; if (va) anima(0.5, k => { va.fuerza = 1 - k; }); anima(9.6, k => { inf.position.y = -0.052 * (1 - k); }, k => k); let gx = 0;
      for (const [i, id] of orden.entries()) { const c = piezas.tazas[id], de = q.position.clone(), b = V(c.x - 0.281, c.y + 0.068, c.z), g0 = gx; await anima(i ? 0.34 : 1.7, k => { q.position.lerpVectors(de, b, k); q.position.y += Math.sin(PI * k) * (i ? 0.13 : 0.5); e.set(0, i ? 0 : 0.5 * (1 - k), g0 * (1 - k)); q.quaternion.setFromEuler(e); }); chorro.visible = true; chorro.position.set(c.x, c.y + 0.098, c.z); son.ruido({ hz: 1500, a: 2300, q: 3.4, dura: 0.26, fuerza: 0.05, en: c, ataque: 0.03 }); await anima(0.26, k => { gx = -0.5 * Math.sin(PI * Math.min(1, k * 1.25) * 0.5); e.set(0, 0, gx); q.quaternion.setFromEuler(e); }); chorro.visible = false; }
      const de = q.position.clone(), g0 = gx; await anima(1.7, k => { q.position.lerpVectors(de, a, k); q.position.y += Math.sin(PI * k) * 0.5; q.quaternion.setFromEuler(e.set(0, 0.5 * k, g0 * (1 - k))); }); q.quaternion.copy(qa); q.position.copy(a); inf.position.y = 0; if (va) anima(2.4, k => { va.fuerza = k; });
    },
    teServido() { piezas.infusion.visible = true; piezas.infusion.position.y = 0; },
    /** Suben por el tejado, una detrás de otra, y se van cada una a su aire. */
    async seVan({ cada = 0.9 } = {}) { const l = [...SALIDA]; await Promise.all(l.map(async (id, i) => { await S.espera(i * cada); const q = luces[id], a = V(MESA.x - 3 + i * 0.6, 13.6, -4.6 + Math.sin(i * 2) * 1.4); R.levanta(id); q.p.copy(a); q.tam = 0.7; q.pintada = false; motivo(id, a, 0.5, 60); anima(0.7, k => { q.k = k; }); const g = i * 2.399, el = 0.35 + (i % 4) * 0.17, b = V(Math.sin(g) * Math.cos(el) * 190, Math.sin(el) * 190, Math.cos(g) * Math.cos(el) * 190); anima(9, k => { q.tam = 0.7 + 3 * k; }, k => k); await vuela(q, b, 9, { alto: 26, lado: (i % 2 ? 1 : -1) * 18, curva: k => k * k * (1.6 - 0.6 * k) }); await anima(1.6, k => { q.k = 1 - k; }); q.k = 0; })); },
  };
  /** Cómo va cada una por dentro: de camino o ya sentada. */
  function viste(id, sentada) { const o = sondas[id]; if (id === 'duermevela') o.antifaz = sentada ? 0.45 : 1; else if (id === 'polilla') { o.vuela = sentada ? 0 : 1; o.alas = sentada ? 0.35 : 1; } else if (id === 'cometa') { o.tobera = sentada ? 0.05 : 0.35; o.gancho = sentada ? 0.7 : 0; } else if (id === 'lirio') o.petalos = 1; else if (id === 'marea') { o.helice = sentada ? 0.04 : 0.5; o.burbujas = sentada ? 0.35 : 0.8; } else if (id === 'linterna') o.foco = sentada ? 0.35 : 1; else if (id === 'nana') o.mece = sentada ? 0.6 : 0.2; }
  async function aguaVa(o, s, en) { o.mirar(M.camara); const cx = carril(), L = [{ x: cx, y: 1.15, z: 2.4 }, { x: cx, y: 1.05, z: 0.4 }, { x: 0, y: 1.0, z: -1.6 }]; await o.recorre(L, { v: PASO.marea }); await en.dentro?.(o); await o.recorre([{ x: -0.7, y: 1.3, z: -4.2 }, { x: s.x, y: 1.55, z: s.z }], { v: 1.2 }); const y0 = o.raiz.position.y, r0 = o.raiz.rotation.y, d = Math.atan2(Math.sin(s.ry - r0), Math.cos(s.ry - r0)); await anima(1.5, k => { o.raiz.position.y = mez(y0, s.y, k); o.raiz.rotation.y = r0 + d * k; R.agua = 1 - 0.999 * esc(0.35, 1, k); }); son.ruido({ hz: 420, a: 1300, q: 0.8, dura: 0.7, fuerza: 0.16, en: s }); son.ruido({ hz: 2200, a: 900, q: 1.4, dura: 0.5, fuerza: 0.07, en: s, ataque: 0.08 }); R.sienta('marea', false); }
  async function lampara(o, s, en) { const c = V(MESA.x, 3.15, MESA.z), v = PASO.polilla; await o.recorre([{ x: carril(), y: 2.0, z: 1.6 }, { x: 0.1, y: 2.3, z: -1.2 }, { x: 1.4, y: 2.9, z: -3.6 }], { v }); await en.dentro?.(o); const p = o.raiz.position, de = p.clone(), a0 = Math.atan2(p.x - c.x, p.z - c.z), n = 2.6 * TAU; o.mirar(c.x, c.y + 0.4, c.z); await anima(8.4, k => { const a = a0 + n * k, r = 2.1 * (1 - 0.15 * Math.sin(k * 9)), q = esc(0, 0.12, k); p.set(mez(de.x, c.x + Math.sin(a) * r, q), mez(de.y, c.y + Math.sin(k * 14) * 0.18, q), mez(de.z, c.z + Math.cos(a) * r, q)); o.raiz.rotation.y = a + PI / 2; }, k => k); await o.recorre([{ x: s.x + 0.5, y: 2.0, z: s.z + 0.9 }], { v: 1.8 }); await R.brinca('polilla', s, { alto: 0.3, seg: 0.9 }); R.sienta('polilla', false); }
  async function porDetras(o, s, en) { const l = luces.errante; l.quieta?.(); l.quieta = null; await vuela(l, V(7.2, 2.2, -14.1), 2.8, { alto: 34 }); l.k = 0; o.en({ x: 7.2, y: 0, z: -14.1, ry: 0.6 }); viste('errante', false); o.visible = true; o.mirar(M.camara); await o.recorre([{ x: 8.35, y: 0, z: -12.6 }, { x: 8.35, y: 0, z: -9.7 }], { v: 1.9 }); await en.dentro?.(o); await o.recorre([{ x: 7.6, y: 0, z: FILA_B }, { x: s.x, y: 0, z: FILA_B }], { v: 1.7 }); await R.brinca('errante', s, { alto: 1.12 - s.y / 2 }); R.sienta('errante', false); }
  void gato; return R;
}
