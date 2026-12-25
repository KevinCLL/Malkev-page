//# allFunctionsCalledOnLoad
// astronauta.js · El traje, pieza a pieza: lo visten el astronauta del paseo (traje.js) y los trajes colgados de la esclusa.
// Origen en el centro del pecho, mirando a −Z; cada tramo de brazo o pierna nace en su articulación y cuelga hacia −Y.
import * as THREE from 'three';
import { Taller, MAT, materialChapa } from './casco.js';
import { guante, tallarGuante } from './guante.js';
import { deUnaVez } from './ritmo.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Largos de brazo, antebrazo, muslo y pantorrilla. */
export const TRAMOS = { LB: 0.31, LA: 0.29, LM: 0.42, LP: 0.41 };

const FINURA = { alta: 0.0027, media: 0.0034, baja: 0.0042 }, COLGADO = 0.0062;   // metros
/** Deja modelados, por partes, los guantes de una postura: `guanteEn` los coge ya hechos. */
export const modelarGuante = (pose, calidad = 'alta', celda = FINURA[calidad] || FINURA.alta) => tallarGuante(pose, celda);

/** Funciones que modelan cada pieza en un `Taller`. `celda`: finura de los guantes (metros). */
export function piezasTraje(calidad = 'alta', { celda } = {}) {
  const baja = calidad === 'baja', S = baja ? 14 : 26, { LP } = TRAMOS;
  const eje = (sx = 1, sz = 1, x = 0, y = 0, z = 0) => new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeScale(sx, 1, sz)).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2));
  const torneado = (T, perfil, seg, sx, sz, x, y, z) => T.con(eje(sx, sz, x, y, z), () => T.torno(perfil, 0, 0, seg, { suave: 0.4 }));
  const tramo = (r0, r1, l, franja, dedos) => T => {
    T.usa(MAT.tela, l * 40); torneado(T, [[-l - 0.01, r1 * 0.9], [-l * 0.86, r1], [-l * 0.45, (r0 + r1) / 2 * 1.04], [-l * 0.12, r0], [0.02, r0 * 0.93], [r0 * 0.7, r0 * 0.55], [r0 * 0.93, 0.004]], S - 6, 1, 1, 0, 0, 0);
    T.usa(MAT.telaGris, 2); for (let k = 0; k < 3; k++) { const y = -l + 0.012 + k * 0.022; torneado(T, [[y - 0.011, r1 * 0.96], [y, r1 * 1.1], [y + 0.011, r1 * 0.96]], S - 8, 1, 1, 0, 0, 0); }
    if (franja) { T.usa(MAT.violeta, 3); const y = -l * 0.42, r = (r0 + r1) / 2 * 1.05; torneado(T, [[y - 0.02, r], [y - 0.02, r + 0.004], [y + 0.02, r + 0.004], [y + 0.02, r]], S - 6, 1, 1, 0, 0, 0); }
    if (dedos) { T.usa(MAT.telaGris, 3); T.bola(V(0, -l + 0.004, 0), r1 * 1.0, 18, 12); T.usa(MAT.metal, 4); torneado(T, [[-l - 0.012, r1 * 0.95], [-l - 0.012, r1 * 1.12], [-l + 0.012, r1 * 1.12], [-l + 0.012, r1 * 0.95]], S - 6, 1, 1, 0, 0, 0); }
  };
  return {
    torneado, tramo, S,
    torso(T) { // torso duro, cuello, cadera, caja del pecho y mangueras
      torneado(T, [[-0.36, 0.02], [-0.36, 0.17], [-0.3, 0.205], [-0.2, 0.205], [-0.13, 0.225], [0.02, 0.255], [0.13, 0.25], [0.2, 0.19], [0.225, 0.15]], S, 1.06, 0.8, 0, 0, 0);
      T.usa(MAT.metal, 3); torneado(T, [[0.205, 0.165], [0.205, 0.195], [0.235, 0.195], [0.235, 0.16]], S, 1, 0.95, 0, 0, 0); T.usa(MAT.violeta, 4); torneado(T, [[-0.225, 0.208], [-0.225, 0.217], [-0.19, 0.217], [-0.19, 0.208]], S, 1.06, 0.8, 0, 0, 0);
      T.usa(MAT.perlaLisa, 5); T.caja(0, -0.03, -0.215, 0.155, 0.105, 0.05, 0.022); T.usa(MAT.grafitoLiso, 6); T.caja(0, 0.015, -0.268, 0.11, 0.035, 0.008, 0.004); for (const x of [-0.09, -0.03, 0.03, 0.09]) T.cil(V(x, -0.075, -0.262), V(x, -0.075, -0.285), 0.017, 0.015, 10); T.usa(MAT.asidero, 6); T.cil(V(0.125, -0.02, -0.262), V(0.125, -0.02, -0.28), 0.014, 0.014, 10);
      T.usa(MAT.telaGris, 7); T.tubo([V(-0.12, -0.1, -0.24), V(-0.2, -0.17, -0.2), V(-0.25, -0.12, -0.05), V(-0.27, -0.02, 0.12)], 0.02, 8); T.tubo([V(0.12, -0.1, -0.24), V(0.2, -0.2, -0.2), V(0.25, -0.16, -0.05), V(0.27, -0.04, 0.12)], 0.02, 8);
      T.usa(MAT.metal, 8); T.con(new THREE.Matrix4().makeTranslation(0.17, -0.3, -0.1), () => { for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283, b = (k + 1) / 10 * 6.283; T.cil(V(Math.cos(a) * 0.035, Math.sin(a) * 0.035, 0), V(Math.cos(b) * 0.035, Math.sin(b) * 0.035, 0), 0.008, 0.008, 6, false); } });
    },
    casco(T) {
      T.usa(MAT.perlaLisa, 1); T.con(new THREE.Matrix4().makeTranslation(0, 0.36, 0).multiply(new THREE.Matrix4().makeScale(0.95, 1.02, 1.04)), () => T.bola(V(), 0.192, S + 6, 18)); T.usa(MAT.grafitoLiso, 2); for (const s of [-1, 1]) { T.cil(V(s * 0.17, 0.36, 0.01), V(s * 0.205, 0.36, 0.01), 0.075, 0.06, 18); T.caja(s * 0.165, 0.47, -0.085, 0.034, 0.028, 0.06, 0.012); }
      T.usa(MAT.violeta, 3); T.caja(0, 0.548, 0.03, 0.022, 0.012, 0.11, 0.008); T.usa(MAT.metal, 3); T.cil(V(0.12, 0.5, 0.08), V(0.14, 0.62, 0.1), 0.006, 0.003, 6);
    },
    mochila(T) { // mochila propulsora
      T.usa(MAT.perlaLisa, 9); T.caja(0, 0.02, 0.33, 0.29, 0.38, 0.13, 0.05); T.caja(0, 0.14, 0.47, 0.2, 0.2, 0.03, 0.02); T.usa(MAT.grafitoLiso, 10); T.caja(0, -0.22, 0.465, 0.21, 0.11, 0.02, 0.012); T.usa(MAT.violeta, 10); T.caja(0, 0.415, 0.33, 0.19, 0.012, 0.08, 0.008); T.usa(MAT.radiador, 11); T.caja(0, 0.14, 0.502, 0.16, 0.15, 0.006, 0.004);
      for (const s of [-1, 1]) { T.usa(MAT.perlaLisa, 12); T.caja(s * 0.35, 0.05, 0.33, 0.07, 0.3, 0.09, 0.03); T.usa(MAT.grafitoLiso, 12); T.caja(s * 0.36, -0.2, 0.08, 0.035, 0.03, 0.26, 0.015); T.cil(V(s * 0.36, -0.17, -0.15), V(s * 0.36, -0.1, -0.15), 0.014, 0.018, 8); T.usa(MAT.tobera, 13); for (const y of [0.33, -0.23]) for (const d of [V(s, 0, 0), V(0, 0, 1), V(0, 0, -1), V(0, y > 0 ? 1 : -1, 0)]) { const o = V(s * 0.35, 0.05 + (y > 0 ? 0.27 : -0.27), 0.33).add(V(d.x * 0.05, d.y * 0.03, d.z * 0.07)); T.cil(o, o.clone().addScaledVector(d, 0.055), 0.012, 0.026, 10, false); } T.usa(MAT.plata, 14); T.cil(V(s * 0.13, -0.42, 0.33), V(s * 0.13, -0.28, 0.33), 0.085, 0.09, 16); }
    },
    /** Mochila fina de soporte vital: la de los trajes colgados. */
    soporteVital(T) { T.usa(MAT.perlaLisa, 9); T.caja(0, 0.03, 0.262, 0.215, 0.315, 0.075, 0.04); T.usa(MAT.grafitoLiso, 10); T.caja(0, -0.2, 0.332, 0.15, 0.06, 0.01, 0.006); T.usa(MAT.violeta, 10); T.caja(0, 0.353, 0.262, 0.14, 0.008, 0.05, 0.006); },
    pierna(T) { tramo(0.092, 0.07, LP, false)(T); T.usa(MAT.grafitoLiso, 8); T.caja(0, -LP - 0.055, -0.045, 0.062, 0.05, 0.135, 0.025); T.usa(MAT.perlaLisa, 8); T.caja(0, -LP - 0.02, -0.03, 0.066, 0.04, 0.1, 0.025); },
    /** guante (ver guante.js: la barra pasa por el origen, a lo largo de X) con su anillo de muñeca */
    guanteEn: (pose, s) => T => {
      T.suma(guante(pose, s, { celda: celda || FINURA[calidad] || FINURA.alta }));
      T.usa(MAT.metal, 6); torneado(T, [[0.129, 0.045], [0.129, 0.0525], [0.143, 0.0525], [0.143, 0.045]], S, 1, 1, 0, 0, 0.0128); T.usa(MAT.violeta, 6); torneado(T, [[0.133, 0.0515], [0.133, 0.0538], [0.139, 0.0538], [0.139, 0.0515]], S, 1, 1, 0, 0, 0.0128);
    },
    visor() { const g = new THREE.SphereGeometry(0.199, 36, 24, Math.PI * 1.17, Math.PI * 0.66, Math.PI * 0.26, Math.PI * 0.42); g.scale(0.95, 1.02, 1.06); return g; },
  };
}

// Dorado, con barniz y un punto de irisado. `liso`, para los trajes colgados en la esclusa: dentro de la nave refleja lo mismo, y no pide un programa entero para él.
export const materialVisor = (liso = false) => (liso ? new THREE.MeshStandardMaterial({ color: 0xc58a4a, metalness: 1, roughness: 0.05, envMapIntensity: 1.5 })
  : new THREE.MeshPhysicalMaterial({ color: 0xc58a4a, metalness: 1, roughness: 0.07, envMapIntensity: 1.5, clearcoat: 1, clearcoatRoughness: 0.03, iridescence: 0.7, iridescenceIOR: 1.6 }));

/**
 * Traje vacío de pie, como cuelga en la taquilla: { geo, geoVisor, alto }. Suelas en y = 0, mira a +Z.
 * Una sola geometría para el cuerpo (material de chapa) y otra para el visor.
 */
export const trajeDePie = calidad => deUnaVez(vestirTraje(calidad));
export function* vestirTraje(calidad = 'media') {
  yield* tallarGuante('suelta', COLGADO);
  const P = piezasTraje(calidad, { celda: COLGADO }), T = new Taller(), { LB, LA, LM, LP } = TRAMOS;
  const alto = LM + LP + 0.105 + 0.36, base = new THREE.Matrix4().makeTranslation(0, alto, 0).multiply(new THREE.Matrix4().makeRotationY(Math.PI));
  const M = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
  const en = (m, f, sem = 0) => T.con(new THREE.Matrix4().multiplyMatrices(base, m), () => { T.usa(MAT.tela, sem); f(T); });
  en(M(0, 0, 0), P.torso, 1); en(M(0, 0, 0), P.casco, 2); en(M(0, 0, 0), P.soporteVital, 3);
  for (const s of [-1, 1]) {
    yield;
    const hombro = M(s * 0.255, 0.12, 0, 0.10, 0, s * 0.13), codo = hombro.clone().multiply(M(0, -LB, 0, 0.26, 0, -s * 0.05)), muneca = codo.clone().multiply(M(0, -LA, 0, 0.05, 0, 0));
    en(hombro, P.tramo(0.082, 0.068, LB, true), 4 + s); en(codo, P.tramo(0.068, 0.054, LA, false, true), 7 + s);
    en(muneca.multiply(M(0, -0.13, 0, 0, s * Math.PI / 2 + Math.PI, 0)), P.guanteEn('suelta', s), 9 + s);   // dorso hacia fuera, pulgar al frente
    const cadera = M(s * 0.115, -0.36, 0, 0.02, 0, s * 0.03); en(cadera, P.tramo(0.112, 0.09, LM, true), 12 + s); en(cadera.clone().multiply(M(0, -LM, 0, -0.05, 0, -s * 0.03)), P.pierna, 15 + s);
  }
  yield;
  const geoVisor = P.visor(); geoVisor.applyMatrix4(new THREE.Matrix4().multiplyMatrices(base, M(0, 0.36, 0)));
  return { geo: T.geometria(), geoVisor, alto: alto + 0.56 };
}

/** Un par de guantes vacíos sobre una mesa: palmas abajo en y = 0, dedos hacia +X, separados 0,17 m en Z. Una geometría. */
export function guantesSueltos(calidad = 'media') {
  const P = piezasTraje(calidad, { celda: COLGADO }), T = new Taller();
  for (const s of [-1, 1]) T.con(new THREE.Matrix4().makeRotationY(s * 0.16).setPosition(0, 0.032, -s * 0.085).multiply(new THREE.Matrix4().makeBasis(V(0, 0, -1), V(-1, 0, 0), V(0, 1, 0))), () => { T.usa(MAT.tela, 20 + s); P.guanteEn('suelta', s)(T); });
  return T.geometria();
}

/** El casco suelto con su cuello, apoyado en y = 0 y mirando a +Z: { geo, geoVisor }. */
export function cascoSuelto(calidad = 'media') {
  const P = piezasTraje(calidad), T = new Taller(), base = new THREE.Matrix4().makeTranslation(0, -0.166, 0).multiply(new THREE.Matrix4().makeRotationY(Math.PI));
  T.con(base, () => { P.casco(T); T.usa(MAT.metal, 3); P.torneado(T, [[0.166, 0.13], [0.166, 0.165], [0.205, 0.165], [0.235, 0.16]], P.S, 1, 0.95, 0, 0, 0); });
  const geoVisor = P.visor(); geoVisor.applyMatrix4(base.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.36, 0)));
  return { geo: T.geometria(), geoVisor };
}
