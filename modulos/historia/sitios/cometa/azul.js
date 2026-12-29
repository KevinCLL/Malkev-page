// azul.js · Cometa Azul por el cometa: va de un corro a otro de una carrera que empieza deprisa y acaba despacio. De lejos es una chispa azul; de cerca, una sonda con el gancho flojo.
//   const z = crearAzul(S, { sonda, percha, andares, R, geiseres })      dentro de `preparar`
//   z.pon(punto, { alto })      la deja encima de un punto del suelo · await z.va(punto, { alto, seg, arco }) · z.lado(punto, dir, metros) un sitio a la izquierda de quien mira hacia `dir`
//   z.chispa = 0..1             lo que se ve de lejos · z.mira = V3 | null · z.suya = false: la percha la mueve otro (el cordel)
import * as THREE from 'three';
import { CENTRO, radio } from './forma.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), suave = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const DE_PIE = 0.55;   // de los patines al centro del cuerpo

export function crearAzul(S, { sonda, percha, andares: A, R, geiseres }) {
  const C0 = V3(...CENTRO), P = percha.position, up = V3(0, 1, 0), f = V3(0, 0, 1), d = V3(), e = V3(), g = V3(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), cap = S.capitan, rastro = [], luz = geiseres.luz([0.9, 1.7, 5.2], 0), cola = [0.06, 0.13, 0.22].map((s, i) => ({ s, l: geiseres.luz([0.5 - i * 0.14, 1.0 - i * 0.26, 3.4 - i * 0.8], 0) })), viva = S.luzViva({ color: '#4a7bff', fuerza: 0, alcance: 7 });
  const Z = { percha, sonda, chispa: 1, mira: null, suya: true, alto: DE_PIE, corre: 0, base: V3() }; let vuelo = null, t = 3, tam = 0, orden = 0; const antes = V3();
  const alza = v => { d.subVectors(v, C0); const l = d.length(); return l - radio(R, d.x, d.y, d.z); };
  /** La posa encima de un punto del suelo. `alto`: del suelo al centro del cuerpo. */
  Z.pon = (p, { alto = DE_PIE, mira = Z.mira } = {}) => { orden++; vuelo = null; Z.base.copy(p); A.posa(Z.base); Z.alto = alto; Z.mira = mira; P.copy(Z.base).addScaledVector(A.verticalEn(Z.base, up), alto); rastro.length = 0; antes.copy(P); gira(1); return Z; };
  /** Va a otro punto por encima del hielo. Se cumple al llegar. */
  Z.va = (p, { alto = DE_PIE, seg = 3.4, arco = 9, mira = Z.mira, pausa = 3.4 } = {}) => {
    const n = ++orden, a = P.clone(), G = A.posa(p.clone()), b = G.clone().addScaledVector(A.verticalEn(G, up), alto), da = a.clone().sub(C0).normalize(), db = b.clone().sub(C0).normalize(), w = Math.acos(lim(da.dot(db), -1, 1)), N = 26, L = [], r = [], ha = alza(a), hb = alza(b), largo = a.distanceTo(b), h = Math.min(arco, largo * 0.35);
    for (let i = 0; i <= N; i++) { const k = i / N, s = Math.sin(w); if (w < 1e-3) d.lerpVectors(da, db, k); else d.copy(da).multiplyScalar(Math.sin((1 - k) * w) / s).addScaledVector(db, Math.sin(k * w) / s); d.normalize(); L.push(d.clone()); r.push(radio(R, d.x, d.y, d.z) + ha + (hb - ha) * k + h * Math.sin(Math.PI * k)); }
    for (let v = 0; v < 9; v++) for (let i = 1; i < N; i++) r[i] = Math.max(r[i], (r[i - 1] + r[i + 1]) / 2); const via = new THREE.CatmullRomCurve3(L.map((u, i) => u.clone().multiplyScalar(r[i]).add(C0)));
    Z.base.copy(G); Z.alto = alto; return new Promise(ok => { vuelo = { via, t: 0, seg, pausa, ok: () => { if (n === orden) { Z.mira = mira; ok(); } } }; });
  };
  /** Un tirón del gancho que se suelta: se va un palmo hacia `dir`. */
  Z.resbala = (dir, m = 0.3) => { Z.base.addScaledVector(dir, m); A.posa(Z.base); };
  /** Un sitio en el suelo, `iz` metros a la izquierda de `p` según se mira hacia `dir`, y `ade` hacia delante. */
  Z.lado = (p, dir, iz = 1.25, ade = 0.3) => { const u = A.verticalEn(p), l = V3().crossVectors(u, dir).normalize(); return A.posa(p.clone().addScaledVector(l, iz).addScaledVector(dir, ade)); };
  Object.defineProperty(Z, 'va_', { get: () => !!vuelo });
  /** De pie sobre la vertical de donde está, mirando hacia donde toca. `k`: cuánto se gira esta vez. */
  function gira(k, inclina = 0) { A.verticalEn(P, up); if (vuelo && e.lengthSq() > 1e-6) g.copy(e); else if (Z.mira) g.copy(Z.mira.isObject3D ? Z.mira.position : Z.mira).sub(P); else g.copy(cap.cabeza || cap.pos).sub(P); g.addScaledVector(up, -g.dot(up)); if (g.lengthSq() < 1e-6) return; g.normalize(); d.crossVectors(up, g); m.makeBasis(d, up, g); q.setFromRotationMatrix(m); if (inclina) q.multiply(giro.setFromAxisAngle(X, inclina)); percha.quaternion.slerp(q, k); }
  const giro = new THREE.Quaternion(), X = V3(1, 0, 0);
  const paso = dt => {
    if (!sonda.visible) { luz.tam = viva.fuerza = 0; for (const c of cola) c.l.tam = 0; return; } t += dt;
    if (Z.suya) {
      if (vuelo) { const v = vuelo; v.t = Math.min(1, v.t + dt / v.seg); const k = 1 - Math.pow(1 - v.t, v.pausa), s = k * (1 - 0.12 * Math.exp(-v.t * 26)); e.copy(P); v.via.getPoint(lim(s), P); e.subVectors(P, e); if (v.t >= 1) { vuelo = null; e.set(0, 0, 0); v.ok(); } }
      else { const b = suave(0.7, 2.5, Z.alto); P.copy(Z.base).addScaledVector(A.verticalEn(Z.base, up), Z.alto + b * Math.sin(t * 0.9) * 0.22); if (b > 0) P.addScaledVector(e.set(Math.sin(t * 0.47), 0, Math.cos(t * 0.39)), b * 0.3); e.set(0, 0, 0); }
    }
    const v = dt > 0 ? antes.distanceTo(P) / dt : 0; antes.copy(P); Z.corre += (lim(v / 14) - Z.corre) * (1 - Math.exp(-dt * (v > 6 ? 14 : 3))); if (Z.suya) gira(1 - Math.exp(-dt * (vuelo ? 9 : 2.6)), Z.corre * 0.55); sonda.tobera = 0.25 + 0.75 * Z.corre;
    // la chispa: grande de lejos, y de cerca solo lo que alumbra su tobera
    const D = P.distanceTo(S.camara.position), lejos = suave(5, 34, D); tam += (Z.chispa - tam) * (1 - Math.exp(-dt * 2.5)); luz.p.copy(P); luz.tam = tam * (0.25 + 3.4 * lejos) * (0.9 + 0.1 * Math.sin(t * 5.1)) * (0.35 + 0.65 * Math.max(lejos, Z.corre)); viva.x = P.x + up.x * 0.35; viva.y = P.y + up.y * 0.35; viva.z = P.z + up.z * 0.35; viva.fuerza = 0.30 + 0.9 * Z.corre + 0.35 * tam;
    rastro.unshift([t, P.x, P.y, P.z]); while (rastro.length > 2 && t - rastro[rastro.length - 1][0] > 0.4) rastro.pop(); for (const c of cola) { let r = rastro[0]; for (const x of rastro) { r = x; if (t - x[0] >= c.s) break; } c.l.p.set(r[1], r[2], r[3]); c.l.tam = luz.tam * Z.corre * (1.1 - c.s * 2.2); }
  };
  Z.quita = S.cada(paso); return Z;
}
