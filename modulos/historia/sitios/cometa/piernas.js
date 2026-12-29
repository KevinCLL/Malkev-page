// piernas.js · Lo que se ve al mirar hacia abajo: el cinturón con sus dos anillas, las piernas del traje y las botas.
// En el suelo andan al compás de los pasos; al cargar un salto se encogen; en el aire van colgando y se estiran cuando queda poco para caer.
import * as THREE from 'three';
import { torno, tubo, cajaRedonda, mueve } from '../../motor/formas.js';
import { hueso, pon, aro, Tr, LATON, GOMA } from '../../personajes/cuerpo.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), suave = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Lo que el cuerpo queda por detrás de los ojos, y dónde están las anillas del cinturón: a los lados, altura y hacia atrás. */
export const ATRAS = 0.13, ANILLA = [0.212, 0.985, ATRAS];
const PIERNA = 0.42, TOBILLO = 0.1, CADERA = 0.92;
const TELA = { tipo: 'tela', color: '#cbc6da', rugosidad: 0.92, grano: 4 }, MORADA = { tipo: 'tela', color: '#6a4fc4', rugosidad: 0.9, grano: 4 }, FUELLE = { tipo: 'liso', color: '#8f88a8', rugosidad: 0.8 }, DURO = { tipo: 'liso', color: '#d9d4e6', rugosidad: 0.45 };

export function crearPiernas(S, { andares: A }) {
  const raiz = new THREE.Object3D(), cad = hueso(raiz, 0, CADERA, 0), X = V3(), Y = V3(), Z = V3(), H = V3(), T = V3(), K = V3(), u = V3(), b = V3(), v = V3(), M = new THREE.Matrix4(), DELANTE = V3(0, 0, -1), chata = g => g.scale(1, 1, 0.8);
  // el cinturón y lo de encima, hasta donde alcanza la vista
  pon(cad, chata(torno([[0, -0.15], [0.07, -0.145], [0.135, -0.1], [0.168, -0.03], [0.172, 0.04], [0.168, 0.09], [0.176, 0.13], [0.165, 0.18], [0.12, 0.215], [0.06, 0.23], [0, 0.233]], 36, { filo: 70 })), TELA);
  pon(cad, chata(torno([[0.17, 0.035], [0.186, 0.038], [0.19, 0.046], [0.19, 0.084], [0.186, 0.092], [0.17, 0.095]], 40, { filo: 40 })), { tipo: 'liso', color: '#2c2542', rugosidad: 0.7 }); pon(cad, cajaRedonda(0.07, 0.05, 0.016, 0.008), LATON, Tr(0, 0.065, -0.152)); pon(cad, cajaRedonda(0.03, 0.016, 0.02, 0.005), GOMA, Tr(0, 0.065, -0.156));
  pon(cad, cajaRedonda(0.085, 0.095, 0.045, 0.016), MORADA, Tr(0.105, 0.015, -0.135, 0, -0.5)); pon(cad, cajaRedonda(0.088, 0.03, 0.05, 0.012), MORADA, Tr(0.105, 0.052, -0.136, 0, -0.5)); for (const s of [-1, 1]) { pon(cad, new THREE.TorusGeometry(0.018, 0.0038, 8, 22), LATON, Tr(s * 0.2, 0.052, 0, 0, Math.PI / 2 - s * 0.25)); pon(cad, cajaRedonda(0.014, 0.046, 0.03, 0.005), LATON, Tr(s * 0.187, 0.066, 0)); }
  // en la barriga, la caja del aire con sus tres pilotos, y la manguera que sube
  pon(cad, cajaRedonda(0.135, 0.078, 0.042, 0.012), DURO, Tr(0, 0.152, -0.128, 0.42)); pon(cad, cajaRedonda(0.105, 0.03, 0.01, 0.004), { tipo: 'liso', color: '#2c2542', rugosidad: 0.5 }, Tr(0, 0.176, -0.139, 0.42)); for (const [i, k] of [['#7dffb0', 2.2], ['#ffcf6b', 1.4], ['#b59bff', 2.2]].entries()) pon(cad, new THREE.SphereGeometry(0.0058, 10, 8), { tipo: 'liso', color: k[0], brillo: k[1] }, Tr(-0.03 + i * 0.03, 0.18, -0.146)); pon(cad, tubo([[0.05, 0.19, -0.11], [0.085, 0.225, -0.075], [0.125, 0.205, 0.0], [0.13, 0.12, 0.1]], 0.0125, { lados: 10, trozos: 34 }), GOMA); pon(cad, torno([[0.017, 0], [0.019, 0.004], [0.019, 0.016], [0.015, 0.02]], 18), LATON, Tr(0.05, 0.176, -0.118, 0.5)); pon(cad, chata(torno([[0.1745, 0.118], [0.179, 0.122], [0.179, 0.138], [0.1745, 0.142]], 36)), MORADA);
  // cada pierna: muslo, espinilla y bota
  const muslo = torno([[0.0, 0.02], [0.07, 0.01], [0.092, -0.03], [0.099, -0.1], [0.094, -0.2], [0.084, -0.31], [0.08, -0.355], [0.08, -0.36]], 26, { filo: 70 }), fuelle = torno([[0.074, 0.075], [0.084, 0.066], [0.076, 0.054], [0.086, 0.04], [0.078, 0.027], [0.0875, 0.013], [0.079, 0], [0.0875, -0.013], [0.078, -0.027], [0.086, -0.04], [0.075, -0.054], [0.082, -0.066], [0.07, -0.075]], 26, { filo: 80 }), canilla = torno([[0.078, -0.05], [0.083, -0.09], [0.084, -0.15], [0.076, -0.24], [0.068, -0.31], [0.069, -0.34]], 26, { filo: 70 });
  const empeine = mueve(new THREE.SphereGeometry(1, 26, 16), p => { const d = p.z < 0 ? 1 : 0; p.set(p.x * (0.056 + 0.006 * d * Math.abs(p.z)), Math.max(p.y, -0.55) * (p.z < 0 ? 0.075 - 0.028 * -p.z : 0.08), p.z * (p.z < 0 ? 0.185 : 0.085)); }); empeine.computeVertexNormals(); const suela = mueve(cajaRedonda(0.122, 0.034, 0.294, 0.014, 3), p => { const k = p.z < 0 ? 1 - 0.32 * (p.z / 0.147) ** 4 : 1 - 0.22 * (p.z / 0.147) ** 4; p.x *= k * (p.z < 0 ? 1 : 0.88); });
  const P = [-1, 1].map(s => { const m = hueso(raiz), e = hueso(raiz), t = hueso(raiz); pon(m, muslo, TELA); pon(m, aro(0.092, -0.2, 0.006, 30), MORADA); pon(e, fuelle, FUELLE); pon(e, cajaRedonda(0.105, 0.115, 0.03, 0.013), DURO, Tr(0, -0.004, -0.083, 0.06)); pon(e, canilla, TELA); pon(e, cajaRedonda(0.012, 0.2, 0.02, 0.005), MORADA, Tr(s * 0.078, -0.18, 0)); pon(t, torno([[0.062, 0.1], [0.079, 0.098], [0.083, 0.088], [0.081, 0.055], [0.074, 0.02], [0.07, -0.02], [0.068, -0.05]], 26, { filo: 60 }), DURO); pon(t, empeine, DURO, Tr(0, -0.036, -0.012)); pon(t, suela, GOMA, Tr(0, -0.083, -0.048)); pon(t, cajaRedonda(0.112, 0.02, 0.05, 0.008), MORADA, Tr(0, -0.014, -0.082, 0.42)); return { s, m, e, t, pie: V3(s * 0.105, 0, 0) }; });
  const figura = S.figura(raiz, { radio: 1.1, ojo: 0.6 }), B = { figura, raiz, visible: true }; let t = Math.random() * 9, aire = 0, anda = 0;
  /** Un hueso que empieza en `de` y va hacia `a`, con la rodilla hacia delante. */
  const tiende = (h, de, a) => { Y.subVectors(de, a).normalize(); X.set(1, 0, 0).addScaledVector(Y, -Y.x).normalize(); Z.crossVectors(X, Y); h.position.copy(de); h.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); };
  B.paso = dt => {
    const c = S.capitan; figura.visible = B.visible && !c.sentado; if (!figura.visible) return; t += dt; const k = q => dt > 0 ? 1 - Math.exp(-dt * q) : 1, w = c.vel.length();
    aire += ((c.enSuelo ? 0 : 1) - aire) * k(c.enSuelo ? 14 : 4); anda += ((c.enSuelo ? lim(w / 2.2) : 0) - anda) * k(8); X.copy(A.derecha); Y.copy(A.up); Z.copy(A.frente).negate(); M.makeBasis(X, Y, Z); raiz.quaternion.setFromRotationMatrix(M); raiz.position.copy(c.pos).addScaledVector(Z, ATRAS); v.set(c.vel.dot(X), c.vel.dot(Y), c.vel.dot(Z));
    const baja = A.baja, cae = c.enSuelo ? 0 : A.prev > 0 ? suave(1.7, 0.35, A.prev) : 0, suelta = aire * (1 - cae); cad.position.set(0, CADERA - baja, 0.015 * baja / 0.4); cad.rotation.set(-0.35 * baja - 0.05 * suelta, 0.05 * Math.sin(A.fase) * anda, 0);
    for (const q of P) {
      const th = A.fase + (q.s > 0 ? Math.PI : 0); T.set(q.s * 0.105, 0.105 * Math.max(0, Math.cos(th)) * anda, 0.03 - 0.34 * Math.sin(th) * anda);
      if (suelta > 0.001) { const f = q.s > 0 ? 0 : 1.9; b.set(q.s * 0.125 + 0.015 * Math.sin(t * 0.6 + f) - lim(v.x * 0.035, -0.16, 0.16), 0.13 + 0.05 * Math.sin(t * 0.43 + f) + (q.s > 0 ? 0.06 : 0) + lim(-v.y * 0.05, -0.05, 0.16), 0.13 + 0.05 * Math.sin(t * 0.5 + f) + (q.s > 0 ? -0.10 : 0.04) - lim(v.z * 0.05, -0.2, 0.3)); T.lerp(b, suelta); }
      q.pie.lerp(T, anda > 0.05 && aire < 0.2 ? 1 : k(7)); H.set(q.s * 0.098, CADERA - baja - 0.02, 0); T.copy(q.pie); T.y += TOBILLO; u.subVectors(T, H); let d = u.length(); const L = PIERNA * 2 - 0.006; if (d > L) { T.copy(H).addScaledVector(u, L / d); d = L; } u.subVectors(T, H).divideScalar(d); b.copy(DELANTE).addScaledVector(X.set(q.s, 0, 0), 0.10).addScaledVector(u, -b.dot(u)).normalize(); K.copy(H).addScaledVector(u, d / 2).addScaledVector(b, Math.sqrt(Math.max(0, PIERNA * PIERNA - d * d / 4)));
      tiende(q.m, H, K); tiende(q.e, K, T); q.t.position.copy(T); q.t.rotation.set(-0.45 * suelta - 0.5 * Math.max(0, Math.cos(th)) * anda * (1 - aire) - 0.12 * baja, q.s * -0.09, 0);
    }
  }; return B;
}
