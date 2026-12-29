// juego.js · Lo que se hace en la hoja: tirar de una esquina para doblarla, dar la vuelta por el borde, resbalar por el papel empinado y juntar las dos esquinas.
import * as THREE from 'three';
import { TROZOS, PLIEGUES, NP, GRUESO, PANEL, CERRADO, LLEGADA, alcance, panelDe, dentro } from './hoja.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mez = (a, b, t) => a + (b - a) * t, suave = t => t * t * (3 - 2 * t), GR = Math.PI / 180, ARRIBA = V(0, 1, 0), giro = a => Math.atan2(Math.sin(a), Math.cos(a));
const cosA = (g0, g1) => k => -Math.acos(lim(mez(Math.cos(g0 * GR), Math.cos(g1 * GR), k), 0, 1)) / GR, senA = (g0, g1) => k => Math.asin(mez(Math.sin(g0 * GR), Math.sin(g1 * GR), k)) / GR;
/** Las tres esquinas de las que se tira. `ra`: la ranura por la que asoma la tira; `hacia`: hacia dónde se tira (en llano); `largo`: cuántos metros corre; `k0`: cómo está al llegar. */
export const TIRADORES = {
  barranco: { trozo: PANEL.margen, ra: [1.2, 25.6], hacia: [0.12, -1], largo: 7, k0: 0, angulo: cosA(62, -CERRADO), topes: [0, 1] },
  ladera: { trozo: PANEL.bosque, ra: [-6, 66.6], hacia: [-0.05, -1], largo: 7, k0: 0, angulo: senA(60, 0), topes: [0, 1] },
  loma: { trozo: PANEL.mesa, ra: [6, 93.6], hacia: [0.06, -1], largo: 7, k0: 0.5, angulo: senA(-42, 42), topes: [0, 0.5, 1] },
};
const ASOMA = 1.25, MANO = 0.95, REVES = 1;
/** Un letrero que cambia solo: `S.usar` copia lo que se le da, así que el texto vivo se le pone después a lo que devuelve. */
export const letrero = (u, f) => Object.defineProperty(u, 'texto', { get: f, set() {}, configurable: true });

export function crearJuego({ S, hoja, mundo, trozos, pon, estado, avisa = () => {} }) {
  const cap = S.capitan, W = mundo.matrix, IW = new THREE.Matrix4(), J = { cara: REVES, aqui: null, agarre: null, ocupado: false, desliza: null, tiras: {}, pasos: {}, cierre: 0, cerrada: false, capitan: null, get calma() { return !!J.capitan?.calma; }, puede: { cierra: true, abre: true, baja: true, vuelta: true } }; mundo.matrixAutoUpdate = false; mundo.updateMatrix();
  const p0 = V(), p1 = V(), p2 = V(), t1 = V(), t2 = V(), nn = V(), m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4(); let C = null;
  /** Del papel en llano al mundo. */
  J.punto = (i, x, s, y = 0, r = V()) => hoja.punto(i, x, s, y, r).applyMatrix4(W);
  J.rumbo = (i, dx, ds, r = V()) => r.set(dx, 0, -ds).transformDirection(m0.multiplyMatrices(W, hoja.M[i]));
  const alMundo = () => { mundo.matrixWorldNeedsUpdate = true; mundo.updateMatrixWorld(true); IW.copy(W).invert(); };
  /** Mientras `f` manda, el capitán va donde ella diga. `f(dt, o, c)` devuelve true para seguir. */
  // si por el camino ha empezado a mandar otra, esa se queda
  const lleva = f => { const g = (dt, o, c) => { C = J.capitan = c; c.apoyo = null; c.enSuelo = true; c.rapidez = 0; if (f(dt, o, c) === false && J._lleva === g) { S.andares(null); c.altura = c.pos.y; J._lleva = null; } }; J._lleva = g; S.andares(g); };
  const mirar = (c, yaw, pitch, dt, f = 3) => { const k = 1 - Math.exp(-dt * f); if (yaw !== null) c.yaw += giro(yaw - c.yaw) * k; if (pitch !== null) c.pitch += (pitch - c.pitch) * k; };

  // ——— tirar de una esquina ———
  for (const [id, T] of Object.entries(TIRADORES)) {
    const h = Math.hypot(...T.hacia), t = J.tiras[id] = { id, ...T, dir: [T.hacia[0] / h, T.hacia[1] / h], k: estado.dobleces?.[id] ?? T.k0, v: 0, obj: null, mano: 0, cabo: new THREE.Group() }; t.obj = t.k; t.cabo.matrixAutoUpdate = false; mundo.add(t.cabo);
    letrero(S.usar({ id: `tira-${id}`, en: t.cabo, radio: 1.9, tol: 0.6, atraves: true, texto: 'Tirar de la esquina', cuando: () => !J.ocupado && !J.cerrada && J.cara === REVES && (!J.agarre || J.agarre.t === t), hacer() { J.agarre ? J.suelta() : J.coge(t); } }), () => J.agarre?.t === t ? 'Soltar la esquina' : 'Tirar de la esquina');
  }
  const punta = t => { const l = ASOMA + t.k * t.largo; return [t.ra[0] + t.dir[0] * l, t.ra[1] + t.dir[1] * l]; }, llano = r => { p0.copy(cap.pos).applyMatrix4(IW).applyMatrix4(hoja.I[r]); return [p0.x, -p0.z, p0.y]; };
  J.coge = t => { const [x, s] = llano(t.trozo), a = (x - t.ra[0]) * t.dir[0] + (s - t.ra[1]) * t.dir[1]; J.agarre = { t, d: a - ASOMA - t.k * t.largo }; S.sonido.golpe({ tipo: 'tela', fuerza: 0.7, hz: 1.6 }); avisa('coge', { id: t.id }); };
  J.suelta = (roza = false) => { const a = J.agarre; if (!a) return; J.agarre = null; const t = a.t, m = t.topes.find(q => Math.abs(q - t.k) < 0.14); t.obj = m !== undefined ? m : t.k; S.sonido.golpe({ tipo: 'tela', fuerza: roza ? 0.9 : 0.5, hz: 1.2 }); (estado.dobleces ||= {})[t.id] = +t.obj.toFixed(3); S.guardar(); avisa('suelta', { id: t.id, k: t.obj }); };
  function pasoTiras(dt) {
    let mueve = false; const A = J.agarre;
    if (A) {
      const t = A.t, [x, s, y] = llano(t.trozo), dx = x - t.ra[0], ds = s - t.ra[1], q = (dx * t.dir[0] + ds * t.dir[1] - ASOMA - A.d) / t.largo, l = dx * t.dir[1] - ds * t.dir[0]; t.obj = lim(q);
      if (Math.abs(l) > 3.4 || q > 1.16 || q < -0.16 || Math.abs(y) > 2.4) J.suelta(true);
      else if ([0, 1].some(e => { const l = Math.abs(t.k - e); if (l > 0.04) A[e] = true; return A[e] && t.obj === e && l < 0.012; })) J.suelta();   // al llegar al final se queda sola
      else {   // pesa: con ella en la mano se anda a la mitad. Y corre por su ranura: quien tira de lado acaba yendo recto
        const f = Math.exp(-dt * 9), a = J.rumbo(t.trozo, t.dir[1], -t.dir[0], p1), de = cap.vel.x * a.x + cap.vel.z * a.z, k = (-l * 0.9 - de) * (1 - Math.exp(-dt * 26)); cap.vel.x = cap.vel.x * f + a.x * k; cap.vel.z = cap.vel.z * f + a.z * k;
      }
    }
    for (const t of Object.values(J.tiras)) {
      if (Math.abs(t.obj - t.k) > 1e-5 || Math.abs(t.v) > 1e-4) { const w = J.agarre?.t === t ? 9 : 5.5, n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n, k0 = t.k; for (let i = 0; i < n; i++) { t.v += ((t.obj - t.k) * w * w - 2 * w * t.v) * h; t.k += t.v * h; } t.k = lim(t.k); if (Math.abs(t.obj - t.k) < 2e-5 && Math.abs(t.v) < 2e-4) { t.k = t.obj; t.v = 0; } for (const q of t.topes) if ((k0 < q - 0.004 && t.k >= q - 0.004) || (k0 > q + 0.004 && t.k <= q + 0.004)) avisa('tope', { id: t.id, k: q }); mueve = true; }
      t.mano += ((J.agarre?.t === t ? 1 : 0) - t.mano) * (1 - Math.exp(-dt * 9)); const [px, ps] = punta(t); t.cabo.matrix.copy(hoja.M[t.trozo]).multiply(m0.makeTranslation(px, GRUESO + 0.12 + MANO * t.mano, -ps));
    }
    return mueve;
  }
  /** Los ángulos de todos los pliegues, con lo que lleve cerrado la hoja. */
  J.dobla = () => { const p = suave(lim(J.cierre / 0.16)), q = lim((J.cierre - 0.12) / 0.88); for (const t of Object.values(J.tiras)) hoja.e[t.id] = t.angulo(t.k) * (1 - p); hoja.e.oreja = mez(LLEGADA.oreja, 179.82, q); };

  // ——— pasar página: para lo que no se puede andar ———
  /** Una hoja cruza la vista; `medio` se llama cuando lo tapa todo. */
  J.pagina = async medio => { const P = J.hojaPagina, f = 0.42; S.sonido.ruido({ hz: 900, a: 2600, q: 0.7, dura: 0.7, fuerza: 0.14, ataque: 0.2 }); await S.anima(f, k => P?.(k)); P?.(1); medio(); await S.espera(0.06); await S.anima(f, k => P?.(1 + k)); P?.(0); };

  // ——— dar la vuelta por el borde ———
  /** El mundo entero gira media vuelta alrededor del borde, como si se anduviera por el canto. `E`: punto del borde (mundo); `o`: hacia fuera. */
  J.voltea = async (E, o, seg = 3) => {
    if (J.ocupado) return; J.ocupado = true; J.suelta(); avisa('vuelta', { de: J.cara }); const eje = V().crossVectors(o, ARRIBA).normalize(), W0 = W.clone(), y = E.y + GRUESO, a = V(cap.pos.x, y, cap.pos.z), b = E.clone().addScaledVector(o, -0.12).setY(y), z = E.clone().addScaledVector(o, 1.1).setY(y), yaw = Math.atan2(-o.x, -o.z);
    const gira = g => { W.makeTranslation(E.x, E.y, E.z).multiply(m1.makeRotationAxis(eje, g * Math.PI)).multiply(m1.makeTranslation(-E.x, -E.y, -E.z)).multiply(W0); alMundo(); }, acaba = () => { gira(1); J.cara = -J.cara; J.ocupado = false; estado.vueltas = (estado.vueltas || 0) + 1; S.guardar(); avisa('cara', { cara: J.cara }); };
    if (J.calma) { let fin = false; lleva((dt, i, c) => { if (fin) { c.pos.copy(z); c.yaw = yaw; c.pitch = -0.1; return false; } return true; }); await J.pagina(() => { acaba(); fin = true; }); return; }
    let t = 0, paso = 0; const dura = 0.7 + seg; J.suenaVuelta?.(seg);
    await new Promise(ok => lleva((dt, i, c) => {
      t += dt; const k = lim(t / 0.7), g = lim((t - 0.6) / seg), u = suave(g); if (k < 1) c.pos.lerpVectors(a, b, suave(k)); else c.pos.lerpVectors(b, z, suave(lim(g * 1.25 - 0.12))); mirar(c, yaw, g < 0.38 ? -0.62 : mez(-0.62, -0.10, lim((g - 0.38) / 0.5)), dt, g < 0.38 ? 3.2 : 4.2); if (g > 0) gira(u); c.rapidez = 1.2; if ((paso += dt) > 0.62) { paso = 0; c.pisa(c.suelo, 0.35); }
      if (t < dura) return true; acaba(); c.pos.copy(z); c.vel.set(0, 0, 0); ok(); return false;
    }));
  };
  /** Un sitio del borde por el que se pasa a la otra cara. `en`: punto del canto en llano; `hacia`: para qué lado cae el vacío. */
  J.paso = ({ id, trozo, en, hacia, cuando = () => true, texto = () => 'Dar la vuelta', radio = 2.3, antes = null }) => {
    const g = new THREE.Group(); g.matrixAutoUpdate = false; mundo.add(g); const P = J.pasos[id] = { id, trozo, en, hacia, g }; P.pon = () => { const [x, s] = en(); g.matrix.copy(hoja.M[trozo]).multiply(m0.makeTranslation(x - hacia[0] * 0.5, J.cara * 0.9, -(s - hacia[1] * 0.5))); }; P.pon();
    letrero(S.usar({ id: `paso-${id}`, en: g, radio, tol: 0.7, atraves: true, texto: texto(P), cuando: () => J.puede.vuelta && !J.ocupado && !J.agarre && !J.desliza && !J.cerrada && cuando(P), async hacer() { const [x, s] = en(), E = J.punto(trozo, x, s), o = J.rumbo(trozo, hacia[0], hacia[1]); o.y = 0; o.normalize(); (estado.pasos ||= {})[id] = 1; antes?.(); await J.voltea(E, o); } }), () => texto(P)); return P;
  };

  // ——— resbalar: en llano es una canica que rueda por la hoja, y la hoja dice dónde queda eso ———
  const ejes = i => { m1.multiplyMatrices(W, hoja.M[i]); t1.setFromMatrixColumn(m1, 0); t2.setFromMatrixColumn(m1, 2).negate(); nn.setFromMatrixColumn(m1, 1).multiplyScalar(J.cara); };
  J.empieza = (x, s, vx = 0, vs = 0) => {
    const D = J.desliza = { x, s, vx, vs, t: 0, v: 0, i: panelDe(x, s), ojo: 0, hito: { x, s, t: 0 } }; J.suelta(); avisa('resbala', { trozo: D.i, cara: J.cara });
    lleva((dt, o, c) => {
      if (J.desliza !== D) return false; D.t += dt; const n = Math.max(1, Math.ceil(dt / 0.01)), h = dt / n, sn = Math.sin(c.yaw), cs = Math.cos(c.yaw); let cuesta = 0;
      for (let k = 0; k < n; k++) {
        const i0 = D.i; D.i = panelDe(D.x, D.s); if (J.cara === REVES && D.i !== i0 && D.i + i0 === PANEL.bajada + PANEL.subida) { D.vs *= 0.58; D.vx *= 0.8; if (Math.abs(D.vs) > 1.2) S.sonido.golpe({ tipo: 'tela', fuerza: Math.min(0.8, Math.abs(D.vs) * 0.1), hz: 0.8 }); } ejes(D.i); cuesta = Math.hypot(t1.y, t2.y); const g = 8.8; let ax = -g * t1.y, as = -g * t2.y; const wx = (o.x * cs - o.y * sn) * 5, wz = (-o.x * sn - o.y * cs) * 5; ax += wx * t1.x + wz * t1.z; as += wx * t2.x + wz * t2.z;
        D.vx += ax * h; D.vs += as * h; const v = Math.hypot(D.vx, D.vs), roce = (cuesta > 0.5 ? 1.1 : 7.4) + v * v * (cuesta > 0.5 ? 0.044 : 0.02), q = Math.max(0, v - roce * h) / (v || 1); D.vx *= q; D.vs *= q; D.x += D.vx * h; D.s += D.vs * h; const [a, b] = alcance(D.s, 0.75); if (D.x < a) { D.x = a; D.vx = Math.max(0, D.vx) * 0.3; } if (D.x > b) { D.x = b; D.vx = Math.min(0, D.vx) * 0.3; } D.s = lim(D.s, 1.4, 258.4);
      }
      D.v = Math.hypot(D.vx, D.vs); D.cuesta = cuesta; J.punto(D.i, D.x, D.s, J.cara * GRUESO, c.pos); c.vel.copy(t1).multiplyScalar(D.vx).addScaledVector(t2, D.vs); D.ojo += ((cuesta > 0.5 ? 1 : 0) - D.ojo) * (1 - Math.exp(-dt * 4)); c.ojo = 1.65 - 0.62 * D.ojo; c.altura = c.pos.y; if (cuesta > 0.5 && D.v > 3 && !J.calma) mirar(c, D.t < 2.2 ? Math.atan2(-c.vel.x, -c.vel.z) : null, D.t < 3.2 ? -0.94 : null, dt, 1.7);
      if (cuesta < 0.62 && D.v < 1.9 && D.t > 0.3) { c.ojo = 1.65; c.vel.y = 0; J.desliza = null; avisa('para', { trozo: D.i, cara: J.cara }); return false; }
      // en el fondo de un barranco no se llega a ningún lado: si en un rato no se ha avanzado, vuelta arriba
      const q = D.hito; if ((q.t += dt) > 1.5) { const l = Math.hypot(D.x - q.x, D.s - q.s); Object.assign(q, { x: D.x, s: D.s, t: 0 }); if (cuesta >= 0.62 && l < 1.3) { c.ojo = 1.65; J.desliza = null; J.rescata(); return false; } } return true;
    });
  };
  /** Un salto corto hasta un punto de la hoja, y desde ahí, resbalando. */
  J.brinca = (x, s, vs = -4) => { if (J.ocupado || J.desliza) return; J.ocupado = true; const de = cap.pos.clone(), a = V(); let t = 0; S.sonido.golpe({ tipo: 'tela', fuerza: 0.8, hz: 1.3 }); lleva((dt, o, c) => { t = Math.min(1, t + dt / 0.55); J.punto(panelDe(x, s), x, s, J.cara * GRUESO, a); c.pos.lerpVectors(de, a, t); c.pos.y += Math.sin(t * Math.PI) * 0.45; c.enSuelo = false; if (t < 1) return true; J.ocupado = false; J._lleva = null; J.empieza(x, s, 0, vs); return true; }); };
  /** Lo acerca despacio a un punto de la hoja, sin quitarle la vista. Promesa. */
  J.acerca = (i, x, s, seg = 0.9) => new Promise(ok => { if (J.ocupado || J.desliza || J._lleva) return ok(false); const a = V(cap.pos.x, cap.pos.y, cap.pos.z), b = V(); let t = 0; lleva((dt, o, c) => { t = Math.min(1, t + dt / Math.max(seg, 0.05)); J.punto(i, x, s, J.cara * GRUESO, b); c.pos.lerpVectors(a, b, suave(t)); c.vel.set(0, 0, 0); if (t < 1) return true; ok(true); return false; }); });
  function pasoResbala() {
    const a = J.aqui; if (!a || J.ocupado || J.desliza || J.cerrada || J.agarre || J._lleva) return; const y = a.y * J.cara; if (y < -0.35 || y > 0.55) return; ejes(a.i); if (nn.y > 0.62 || nn.y < 0.02) return; m1.multiplyMatrices(W, hoja.M[a.i]); t1.setFromMatrixColumn(m1, 0); t2.setFromMatrixColumn(m1, 2).negate();
    let s = a.s; if (panelDe(a.x, s) !== a.i) for (const e of [0.12, -0.12, 0.25, -0.25, 0.45, -0.45]) if (panelDe(a.x, a.s + e) === a.i) { s = a.s + e; break; }   // justo en la arista, que cuente la cuesta y no el llano
    J.empieza(a.x, s, cap.vel.dot(t1), cap.vel.dot(t2));
  }

  // ——— si se cae por un pliegue o se queda en el fondo de uno ———
  const seguro = J.seguro = { i: 0, x: 0, s: 14, cara: REVES }; let tSeg = 0, rescatando = false;
  function pasoCaida(dt) {
    const a = J.aqui; if (a && !J.ocupado && !J.agarre && !J.desliza && !J._lleva && J.cara * a.y > -0.2 && J.cara * a.y < 0.4 && a.i !== PANEL.bajada && a.i !== PANEL.subida) { ejes(a.i); if (nn.y > 0.72 && (tSeg += dt) > 0.4) { const [x0, x1] = alcance(a.s, 1.2), q = PLIEGUES.some((l, k) => (k === 0 || k === 2) && Math.abs(a.s - l.s - l.t * a.x) < 1.6); if (!q) { tSeg = 0; Object.assign(seguro, { i: a.i, x: lim(a.x, x0, x1), s: a.s, cara: J.cara }); } } }
    let bajo = 1e9; for (let i = 0; i < NP; i++) for (const q of TROZOS[i]) bajo = Math.min(bajo, J.punto(i, q[0], q[1], 0, p1).y); if (cap.pos.y < bajo - 14 && !rescatando && !J.ocupado) J.rescata();
  }
  /** De vuelta al último sitio donde se pisaba firme. */
  J.rescata = async () => { if (rescatando) return; rescatando = true; J.ocupado = true; let ya = false; lleva((dt, o, c) => { if (!ya) return true; J.punto(seguro.i, seguro.x, seguro.s, J.cara * GRUESO, c.pos); c.vel.set(0, 0, 0); c.ojo = 1.65; return false; }); await J.pagina(() => { ya = true; }); J.ocupado = false; rescatando = false; avisa('caida', {}); };

  // ——— juntar las dos esquinas ———
  /** El capitán, de pie en el pico, tira de la esquina: la hoja se alisa, se levanta entera y baja hasta la otra punta. Acaba con él en tierra. */
  J.cierra = (dura = 17) => new Promise(ok => {
    if (J.cerrada || J.ocupado) return ok(false); J.ocupado = true; J.suelta(); const a = J.aqui && J.aqui.i === PANEL.pico ? J.aqui : { x: 3, s: 253 }, R = { x: a.x, s: a.s, k: 0, t: 0, guia: J.calma ? null : { anda: true, mira: true, yaw: null, pitch: 0, vy: 0, vp: 0, suma: 0, pasos: 0 } }; J.viaje = R; avisa('cierra', {});
    lleva((dt, o, c) => {
      // andar por el balcón mientras va, sin salirse
      const sn = Math.sin(c.yaw), cs = Math.cos(c.yaw), r = 2.4, wx = (o.x * cs - o.y * sn) * r, wz = (-o.x * sn - o.y * cs) * r, x0 = R.x, s0 = R.s; ejes(PANEL.pico); const vx = wx * t1.x + wz * t1.z, vs = wx * t2.x + wz * t2.z, x = R.x + vx * dt, s = R.s + vs * dt; if (dentro(TROZOS[PANEL.pico], x, s, 0.42)) { R.x = x; R.s = s; }
      guiaPies(R, dt, o); c.rapidez = Math.hypot(R.x - x0, R.s - s0) / Math.max(dt, 1e-4); c.avance += c.rapidez * dt; if (c.avance > 0.86) { c.avance = 0; c.pisa(c.suelo, 0.5); }
      R.t += dt; const u = lim(R.t / dura), v = suave(u); J.cierre = v; J.punto(PANEL.pico, R.x, R.s, GRUESO, c.pos); c.altura = c.pos.y; c.vel.set(0, 0, 0); guiaVista(R, dt, c);
      if (u < 1) return true; J.cierre = 1; J.cerrada = true; J.ocupado = false; J.viaje = null; estado.cerrada = 1; S.guardar(); avisa('cerrada', {}); ok(true); return false;
    });
  });
  // Quien no toque nada va solo hasta la esquina izquierda del balcón, desde donde se ve pasar la hoja entera: primero mira el dibujo, luego la cara que se da la vuelta y al final a quien espera abajo. En cuanto anda o mira por su cuenta, se le deja.
  const MIRADOR = [-4.05, 248.85], ESPERA = [-2.2, 5.6];
  function guiaPies(R, dt, o) {
    const g = R.guia; if (!g?.anda) return; if (o.x || o.y) { if ((g.pasos += dt) > 0.45) g.anda = false; return; }
    const dx = MIRADOR[0] - R.x, ds = MIRADOR[1] - R.s, l = Math.hypot(dx, ds); if (l < 0.02) return; const k = Math.min(1, Math.min(2.5, l * 1.5 + 0.08) * suave(lim(R.t / 1.2)) * dt / l); R.x += dx * k; R.s += ds * k;
  }
  function guiaVista(R, dt, c) {
    const g = R.guia; if (!g?.mira) return; if (g.yaw !== null && R.t > 1.2 && (g.suma += Math.hypot(giro(c.yaw - g.yaw), c.pitch - g.pitch)) > 0.2) { g.mira = false; return; }
    const v = J.cierre, hacia = p => { p.sub(c.pos); p.y -= 1.65; return [Math.atan2(-p.x, -p.z), Math.atan2(p.y, Math.hypot(p.x, p.z))]; }, [ya, pa] = hacia(J.punto(PANEL.margen, -4, 8, 0, p1)), [yc, pc] = hacia(J.punto(PANEL.margen, ESPERA[0], ESPERA[1], 1.1, p1)), b = J.rumbo(PANEL.pico, -1, 0.1, p2), w = suave(lim((v - 0.3) / 0.2)), z = suave(lim((v - 0.9) / 0.095));
    let y = ya + giro(Math.atan2(-b.x, -b.z) - ya) * w, p = pa + (-0.85 - pa) * w; y += giro(yc - y) * z; p += (pc - p) * z;
    const e = 1 - Math.exp(-dt * 3.4); g.vy += (lim(giro(y - c.yaw) * 1.6, -1, 1) - g.vy) * e; g.vp += (lim((p - c.pitch) * 1.6, -0.6, 0.6) - g.vp) * e; c.yaw += g.vy * dt; c.pitch += g.vp * dt; g.yaw = c.yaw; g.pitch = c.pitch;
  }
  /** Se vuelve a abrir, con el capitán en tierra. */
  J.abre = async (dura = 9) => { if (!J.cerrada || J.ocupado) return; J.ocupado = true; J.cerrada = false; avisa('abre', {}); const n = J.aqui && J.aqui.i >= PANEL.oreja; if (n) { const P = J.punto(PANEL.margen, -9.5, 11, GRUESO); let ya = false; lleva((dt, o, c) => { if (!ya) return true; c.pos.copy(P); return false; }); await J.pagina(() => { ya = true; }); } await S.anima(dura, k => { J.cierre = 1 - k; }); J.cierre = 0; J.ocupado = false; estado.cerrada = 0; S.guardar(); avisa('abierta', {}); };

  /** Los dobleces, de golpe y sin ruido: { barranco, ladera, loma } de 0 a 1 y `cerrada`. Lo que no se diga se queda como esté. */
  J.deja = ({ cerrada = null, ...k } = {}) => { for (const id in k) { const t = J.tiras[id]; t.k = t.obj = k[id]; t.v = 0; (estado.dobleces ||= {})[id] = k[id]; } if (cerrada !== null) { J.cerrada = !!cerrada; J.cierre = cerrada ? 1 : 0; estado.cerrada = cerrada ? 1 : 0; } J.dobla(); pon(); pasoTiras(0); S.guardar(); J.alDejar?.(); };

  // ——— cada fotograma ———
  let antes = -1; J.alMundo = alMundo; S.andares((dt, o, c) => { J.capitan = c; if (!J._lleva) S.andares(null); });
  J.paso_ = dt => {
    if (pasoTiras(dt) || J.cierre !== antes || J.obliga) { J.obliga = false; antes = J.cierre; J.dobla(); pon(); } for (const k in J.pasos) J.pasos[k].pon(); p0.copy(cap.pos).applyMatrix4(IW); J.aqui = hoja.donde(p0, 7, J.cara) || null; pasoResbala(); pasoCaida(dt);
  };
  if (estado.cerrada) { J.cerrada = true; J.cierre = 1; } J.dobla(); pon(); alMundo(); pasoTiras(0); return J;
}
