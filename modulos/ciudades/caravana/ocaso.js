// La hora del campamento. Se llega con Violante a un dedo de las dunas y ahí se queda, sin prisa, hasta que alguien enciende la hoguera: entonces se pone, las sombras se estiran hasta juntarse y sale la noche de Crítico.
// Lo lleva todo a la vez: el cielo, la arena (con la sombra de verdad, que crece), los grupos de luz horneada y lo que toma su luz de `uAmbCielo` y `uSolColor`.
import * as THREE from 'three';
import { G, VIOLANTE } from './plano.js';

const AZ = Math.atan2(VIOLANTE[0], -VIOLANTE[2]), ALZA = Math.asin(VIOLANTE[1]) / G, sv = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Tabla de momentos: [hora, sol, cielo, suelo, luna]. Colores en lineal. */
const T = [
  [0.00, [3.50, 2.65, 2.45], [0.340, 0.255, 0.560], [0.220, 0.130, 0.240], [0, 0, 0]],
  [0.30, [3.40, 2.05, 1.55], [0.330, 0.215, 0.480], [0.210, 0.115, 0.205], [0, 0, 0]],
  [0.52, [2.30, 0.95, 0.52], [0.270, 0.165, 0.390], [0.170, 0.086, 0.165], [0.02, 0.02, 0.03]],
  [0.60, [0.00, 0.00, 0.00], [0.220, 0.135, 0.335], [0.140, 0.070, 0.140], [0.06, 0.06, 0.09]],
  [0.80, [0.00, 0.00, 0.00], [0.105, 0.076, 0.215], [0.066, 0.040, 0.090], [0.17, 0.165, 0.25]],
  [1.00, [0.00, 0.00, 0.00], [0.046, 0.041, 0.118], [0.030, 0.023, 0.056], [0.27, 0.265, 0.40]],
];
export const HORNO_SOL = { sol: { color: [3.4, 2.4, 2.0], fuerza: 1 }, cielo: { cielo: '#8f6cc4', suelo: '#7a4a86', fuerza: 0.60 } };

export function crearOcaso(S, { cielo, arena }) {
  const U = S.uniformes, u = arena.uniformes, d = new THREE.Vector3(), o = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], r = { h: 0, de: 0, a: 0, t: 1, dura: 1, fin: null }; let ultimo = -1;
  const pinta = (h) => {
    if (h === ultimo) return; ultimo = h; let i = 0; while (i < T.length - 2 && h > T[i + 1][0]) i++; const a = T[i], b = T[i + 1], k = Math.max(0, Math.min(1, (h - a[0]) / (b[0] - a[0]))); for (let e = 0; e < 4; e++) o[e].set(a[e + 1][0], a[e + 1][1], a[e + 1][2]).lerp(d.set(...b[e + 1]), k);
    // Violante baja derecha; al 0,6 toca el horizonte y sigue
    const al = (ALZA - (ALZA + 1.0) * sv(0, 0.62, h) - 7 * sv(0.55, 1, h)) * G; d.set(Math.sin(AZ) * Math.cos(al), Math.sin(al), -Math.cos(AZ) * Math.cos(al)); cielo.uniformes.uS1Dir.value.copy(d); u.uSolN.value.copy(d); u.uSolTan.value = Math.tan(al); U.uSolDir.value.copy(d);
    u.uSolC.value.copy(o[0]); u.uCieloA.value.copy(o[1]); u.uSueloA.value.copy(o[2]); u.uLunaC.value.copy(o[3]); U.uSolColor.value.copy(o[0]); U.uAmbCielo.value.copy(o[1]).addScaledVector(o[3], 0.35); U.uAmbSuelo.value.copy(o[2]);
    cielo.noche(sv(0.30, 1, h)); S.luces.poner('sol', 1 - sv(0.08, 0.72, h) * 0.985, 0); S.luces.poner('luna', sv(0.50, 1, h), 0);
  };
  const api = {
    get hora() { return r.h; },
    /** 0: la última luz; 1: noche cerrada. Devuelve una promesa que se cumple al llegar. */
    pon(h, seg = 0) { r.fin?.(); r.fin = null; if (seg <= 0) { r.h = h; r.t = 1; pinta(h); return Promise.resolve(); } Object.assign(r, { de: r.h, a: h, t: 0, dura: seg }); return new Promise((ok) => { r.fin = ok; }); },
    actualizar(dt) { if (r.t < 1) { r.t = Math.min(1, r.t + dt / r.dura); r.h = r.de + (r.a - r.de) * r.t; pinta(r.h); if (r.t >= 1) { const f = r.fin; r.fin = null; f?.(); } } },
  }; pinta(0); return api;
}
