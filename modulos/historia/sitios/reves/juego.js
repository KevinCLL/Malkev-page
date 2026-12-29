// juego.js · Lo que se hace en la hoja: tirar de una esquina para doblarla, dar la vuelta por el borde, resbalar por el papel empinado y juntar las dos esquinas.
import * as THREE from 'three';
import { TROZOS, PLIEGUES, NP, GRUESO, PANEL, CERRADO } from './hoja.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mez = (a, b, t) => a + (b - a) * t, suave = t => t * t * (3 - 2 * t), GR = Math.PI / 180, ARRIBA = V(0, 1, 0);
const cosA = (g0, g1) => k => -Math.acos(lim(mez(Math.cos(g0 * GR), Math.cos(g1 * GR), k), 0, 1)) / GR, senA = (g0, g1) => k => Math.asin(mez(Math.sin(g0 * GR), Math.sin(g1 * GR), k)) / GR;
/** Las tres esquinas de las que se tira. `ra`: la ranura por la que asoma la tira; `hacia`: hacia dónde se tira (en llano); `largo`: cuántos metros corre; `k0`: cómo está al llegar. */
export const TIRADORES = {
  barranco: { trozo: PANEL.margen, ra: [1.2, 25.6], hacia: [0.12, -1], largo: 7, k0: 0, angulo: cosA(62, -CERRADO), topes: [0, 1], caras: [1] },
  ladera: { trozo: PANEL.bosque, ra: [-6, 66.6], hacia: [-0.05, -1], largo: 7, k0: 0, angulo: senA(60, 0), topes: [0, 1], caras: [1] },
  loma: { trozo: PANEL.mesa, ra: [6, 93.6], hacia: [0.06, -1], largo: 7, k0: 0.5, angulo: senA(-42, 42), topes: [0, 0.5, 1], caras: [1, -1] },
};
const ASOMA = 1.25, MANO = 0.95;

export function crearJuego({ S, hoja, mundo, trozos, pon, estado, avisa = () => {} }) {
  const cap = S.capitan, W = mundo.matrix, IW = new THREE.Matrix4(), J = { cara: 1, aqui: null, agarre: null, ocupado: false, resbala: 0, tiras: {}, pasos: {} }; mundo.matrixAutoUpdate = false; mundo.updateMatrix();
  const p0 = V(), p1 = V(), p2 = V(), q0 = new THREE.Quaternion(), m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4();
  /** Del papel en llano al mundo. */
  J.punto = (i, x, s, y = 0, r = V()) => hoja.punto(i, x, s, y, r).applyMatrix4(W);
  const alMundo = () => { mundo.matrixWorldNeedsUpdate = true; mundo.updateMatrixWorld(true); IW.copy(W).invert(); };
  /** Un suelo de quita y pon, con barandilla que no se ve, para cuando el de papel no está quieto. */
  const tabla = S.movil([[new THREE.BoxGeometry(1.5, 0.1, 1.5).translate(0, -0.05, 0), 'papel'], ...[[0.75, 0], [-0.75, 0], [0, 0.75], [0, -0.75]].map(([x, z]) => [new THREE.BoxGeometry(x ? 0.06 : 1.5, 2.6, z ? 0.06 : 1.5).translate(x, 1.3, z), 'papel'])], null, { en: { y: -400 }, choca: true, id: 'tabla', fino: 0 }); tabla.choca = false; J.tabla = tabla;

  // ——— tirar de una esquina ———
  for (const [id, T] of Object.entries(TIRADORES)) {
    const h = Math.hypot(...T.hacia), t = J.tiras[id] = { id, ...T, dir: [T.hacia[0] / h, T.hacia[1] / h], k: estado.dobleces?.[id] ?? T.k0, v: 0, obj: null, cabo: {}, mano: 0 }; t.obj = t.k; hoja.e[id] = T.angulo(t.k);
    for (const c of T.caras) { const g = t.cabo[c] = new THREE.Group(); g.userData.centro = V(0, 0, 0); mundo.add(g); S.usar({ id: `tira-${id}${c < 0 ? '-derecho' : ''}`, en: g, radio: 1.9, tol: 0.6, atraves: true, get texto() { return J.agarre?.t === t ? 'Soltar la esquina' : 'Tirar de la esquina'; }, set texto(_) {}, cuando: () => !J.ocupado && J.cara === c && (!J.agarre || J.agarre.t === t), hacer() { J.agarre ? J.suelta() : J.coge(t, c); } }); }
  }
  const fuera = (t, c) => c > 0 ? t.k * t.largo : (1 - t.k) * t.largo;
  /** Dónde está la punta de una tira en el papel (x, s) y, si alguien la lleva, a qué altura. */
  const punta = (t, c) => { const l = ASOMA + fuera(t, c); return [t.ra[0] + t.dir[0] * l, t.ra[1] + t.dir[1] * l]; };
  const llano = r => { p0.copy(cap.pos).applyMatrix4(IW).applyMatrix4(hoja.I[r]); return [p0.x, -p0.z, p0.y]; };
  J.coge = (t, c) => { const [x, s] = llano(t.trozo), a = (x - t.ra[0]) * t.dir[0] + (s - t.ra[1]) * t.dir[1]; J.agarre = { t, c, d: a - ASOMA - fuera(t, c), t0: 0 }; S.sonido.golpe({ tipo: 'tela', fuerza: 0.7, hz: 1.6 }); avisa('coge', { id: t.id }); };
  J.suelta = (roza = false) => { const a = J.agarre; if (!a) return; J.agarre = null; const t = a.t, m = t.topes.find(q => Math.abs(q - t.k) < 0.14); if (m !== undefined) t.obj = m; else t.obj = t.k; S.sonido.golpe({ tipo: 'tela', fuerza: roza ? 0.9 : 0.5, hz: 1.2 }); (estado.dobleces ||= {})[t.id] = +t.obj.toFixed(3); S.guardar(); avisa('suelta', { id: t.id, k: t.obj }); };
  function pasoTiras(dt) {
    let mueve = false; const A = J.agarre;
    if (A) {
      const t = A.t, [x, s, y] = llano(t.trozo), dx = x - t.ra[0], ds = s - t.ra[1], a = dx * t.dir[0] + ds * t.dir[1], l = Math.abs(dx * t.dir[1] - ds * t.dir[0]), d = a - ASOMA - A.d, k = d / t.largo, q = A.c > 0 ? k : 1 - k; t.obj = lim(q);
      if (l > 2.6 || q > 1.16 || q < -0.16 || Math.abs(y) > 2.4) J.suelta(true); else { const f = Math.exp(-dt * 9); cap.vel.x *= f; cap.vel.z *= f; }   // pesa: con ella en la mano se anda a la mitad
    }
    for (const t of Object.values(J.tiras)) {
      const x = t.obj - t.k; if (Math.abs(x) > 1e-5 || Math.abs(t.v) > 1e-4) { const w = J.agarre?.t === t ? 9 : 5.5, n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) { t.v += ((t.obj - t.k) * w * w - 2 * w * t.v) * h; t.k += t.v * h; } t.k = lim(t.k); if (Math.abs(t.obj - t.k) < 2e-5 && Math.abs(t.v) < 2e-4) { t.k = t.obj; t.v = 0; } hoja.e[t.id] = t.angulo(t.k); mueve = true; }
      t.mano += ((J.agarre?.t === t ? 1 : 0) - t.mano) * (1 - Math.exp(-dt * 9)); for (const c of t.caras) { const g = t.cabo[c], [px, ps] = punta(t, c); g.matrixAutoUpdate = false; g.matrix.copy(hoja.M[t.trozo]).multiply(m0.makeTranslation(px, c * (GRUESO + 0.12 + MANO * t.mano), -ps)); }
    }
    return mueve;
  }

  // ——— dar la vuelta por el borde ———
  /** El mundo entero gira media vuelta alrededor del borde, como si se anduviera por el canto. `E`: punto del borde (mundo); `o`: hacia fuera. */
  J.voltea = async (E, o, seg = 3.1) => {
    if (J.ocupado) return; J.ocupado = true; J.suelta(); avisa('vuelta', { de: J.cara }); const eje = V().crossVectors(o, ARRIBA).normalize(), W0 = W.clone(), pies = V(cap.pos.x, E.y + GRUESO, cap.pos.z), a = pies.clone(), b = E.clone().addScaledVector(o, -0.22).setY(E.y + GRUESO), z = E.clone().addScaledVector(o, 0.85).setY(E.y + GRUESO);
    const y0 = Math.atan2(-cap.mira.x, -cap.mira.z); let dy = Math.atan2(-o.x, -o.z) - y0; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); tabla.position.copy(a); tabla.rotation.set(0, 0, 0); tabla.choca = true; for (const g of trozos) g.choca = false; cap.pos.y = a.y;
    await S.anima(0.55, k => { tabla.position.lerpVectors(a, b, k); tabla.rotation.y = dy * k; });
    S.sonido.ruido({ hz: 500, a: 1600, q: 0.7, dura: seg * 0.8, fuerza: 0.1, ataque: seg * 0.3 }); await S.anima(seg, (k, u) => { const t = lim(u * 1.02), g = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; W.makeTranslation(E.x, E.y, E.z).multiply(m1.makeRotationAxis(eje, g * Math.PI)).multiply(m1.makeTranslation(-E.x, -E.y, -E.z)).multiply(W0); alMundo(); tabla.position.lerpVectors(b, z, suave(lim(u * 1.5 - 0.25))); }, x => x);
    J.cara = -J.cara; for (const g of trozos) g.choca = true; await S.espera(0.05); tabla.choca = false; tabla.position.y = -400; J.ocupado = false; avisa('cara', { cara: J.cara });
  };
  /** Un sitio del borde por el que se pasa a la otra cara. `ex`: esquina o punto del canto en llano; `fuera`: hacia dónde da. */
  J.paso = ({ id, trozo, en, hacia, cuando = () => true, texto = () => 'Dar la vuelta', radio = 2.3 }) => {
    const g = new THREE.Group(); g.matrixAutoUpdate = false; mundo.add(g); const P = J.pasos[id] = { id, trozo, en, hacia, g, cuando };
    P.pon = () => { const [x, s] = en(); g.matrix.copy(hoja.M[trozo]).multiply(m0.makeTranslation(x - hacia[0] * 0.5, J.cara * 0.9, -(s - hacia[1] * 0.5))); }; P.pon();
    S.usar({ id: `paso-${id}`, en: g, radio, tol: 0.7, atraves: true, get texto() { return texto(P); }, set texto(_) {}, cuando: () => !J.ocupado && !J.agarre && cuando(P), async hacer() { const [x, s] = en(), E = J.punto(trozo, x, s), o = V(hacia[0], 0, -hacia[1]).transformDirection(m0.multiplyMatrices(W, hoja.M[trozo])); o.y = 0; o.normalize(); await J.voltea(E, o); (estado.pasos ||= {})[id] = 1; S.guardar(); } }); return P;
  };

  // ——— resbalar ———
  function pasoResbala(dt) {
    const a = J.aqui; J.resbala = Math.max(0, J.resbala - dt * 3); if (!a || J.ocupado || Math.abs(a.y) > 1.5) return; const n = p1.setFromMatrixColumn(hoja.M[a.i], 1).transformDirection(W); if (n.y < 0) n.negate(); if (n.y > 0.61 || n.y < 0.05) return;
    // cuesta abajo, a buen paso pero sin caer: el papel frena
    const baja = p2.set(n.x * n.y, n.y * n.y - 1, n.z * n.y).normalize(), v = cap.vel, hoy = v.dot(baja), tope = J.tope ?? 12, r = Math.min(tope, Math.max(hoy, 0) + dt * 9), l = Math.exp(-dt * 0.4), lx = -baja.z, lz = baja.x, lh = Math.hypot(lx, lz) || 1, lat = (v.x * lx + v.z * lz) / lh * l; v.set(baja.x * r + lx / lh * lat, baja.y * r, baja.z * r + lz / lh * lat); J.resbala = 1; J.rapidez = r;
  }

  // ——— si se cae por un pliegue ———
  const seguro = { i: 0, x: 0, s: 0, y: 0, cara: 1 }; let tSeg = 0; J.seguro = seguro;
  function pasoCaida(dt) {
    const a = J.aqui; if (a && J.cara * a.y > -0.2 && J.cara * a.y < 0.4 && !J.ocupado && !J.agarre) { const n = p1.setFromMatrixColumn(hoja.M[a.i], 1).transformDirection(W); if (Math.abs(n.y) > 0.72 && (tSeg += dt) > 0.4 && a.i !== PANEL.bajada && a.i !== PANEL.subida) { tSeg = 0; Object.assign(seguro, { i: a.i, x: a.x, s: a.s, cara: J.cara }); } }
  }
  J.rescata = () => { const p = J.punto(seguro.i, seguro.x, seguro.s, J.cara * GRUESO, p1); cap.pos.copy(p); cap.pos.y += 0.02; cap.vel.set(0, 0, 0); };

  // ——— cada fotograma ———
  J.alMundo = alMundo; J.mueve = f => { f(); pon(); };
  J.paso_ = dt => {
    if (pasoTiras(dt) || J.obliga) { J.obliga = false; pon(); } for (const k in J.pasos) J.pasos[k].pon(); p0.copy(cap.pos).applyMatrix4(IW); J.aqui = hoja.donde(p0, 3) || null; pasoResbala(dt); pasoCaida(dt);
  };
  for (const t of Object.values(J.tiras)) hoja.e[t.id] = t.angulo(t.k); pon(); alMundo(); pasoTiras(0); void q0; void NP; void PLIEGUES; void TROZOS; return J;
}
