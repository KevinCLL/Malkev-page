// polvo.js · Lo que deja quien pasa por la ceniza: sus huellas, que aquí no borra nadie, el polvo que levanta, que cae en arco y sin prisa, y su sombra larga.
import * as THREE from 'three';
import { VELADA, CELDA, LH } from './suelo.js';
import { CX, CZ, lim } from './relieve.js';
import { G } from './dibujo.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const PV = `attribute vec4 aVel; attribute vec2 aVida; uniform float uReloj, uPx; varying vec4 vC; varying vec3 vW; void main(){ float t = uReloj - aVida.x, d = aVida.y; vec3 p = position + aVel.xyz*t; p.y -= .5*${G.toFixed(3)}*t*t; vW = p; vC = vec4(vec3(.105, .095, .13)*aVel.w, step(0., t)*step(t, d)*(1. - smoothstep(d*.82, d, t))); vec4 c = projectionMatrix*viewMatrix*vec4(p, 1.); gl_Position = vC.a > .01 ? c : vec4(2., 2., 2., 1.); gl_PointSize = clamp(uPx*.0085/max(c.w, .1), 1., 7.); }`;
const PF = `varying vec4 vC; varying vec3 vW;
//COMUN
void main(){ vec2 q = gl_PointCoord - .5; if (dot(q, q) > .25) discard; float s = mundo(vW); vec3 c = vec3(.30, .28, .36); if (s < .5) { vec4 R = texture2D(tRelieve, enMapa(vW)); float so = smoothstep(R.z, R.w, vW.y - texture2D(tAlto, enMapa(vW)).r + .01); if (so > .01) so *= cuerpos(vW, .01); c = vC.rgb*(uSolColor*so*.75 + .02) + vC.rgb*luzViva(vW, vec3(0., 1., 0.))*2.; } gl_FragColor = vec4(c, vC.a*(s > .5 ? .7 : 1.)); }`;
/** Polvo: cada mota va por su parábola y no la frena nada. */
export function crearPolvo(S, suelo, alto, n = 900) {
  const g = new THREE.BufferGeometry(), P = new THREE.BufferAttribute(new Float32Array(n * 3), 3), Q = new THREE.BufferAttribute(new Float32Array(n * 4), 4), T = new THREE.BufferAttribute(new Float32Array(n * 2).fill(-99), 2), uReloj = { value: 0 }, uPx = { value: 540 }; let i = 0, sucio = false; g.setAttribute('position', P); g.setAttribute('aVel', Q); g.setAttribute('aVida', T); g.boundingSphere = new THREE.Sphere(V(CX, 0, CZ), 90);
  const m = new THREE.Points(g, suelo.mat(PV, PF, { uReloj, uPx }, { ...VELADA })); m.renderOrder = 7; m.userData.alto = h => { uPx.value = h; }; S.propio(m);
  const uno = (x, y, z, vx, vy, vz, dura) => { P.setXYZ(i, x, y, z); Q.setXYZW(i, vx, vy, vz, 0.6 + 0.8 * Math.random()); T.setXY(i, uReloj.value, dura); i = (i + 1) % n; sucio = true; };
  return { uno, /** Lo que salta al pisar: k motas, con la fuerza y hacia donde se va. */ salta(x, z, vx, vz, k, f) { const y = alto(x, z) + 0.01; for (let j = 0; j < k; j++) { const a = Math.random() * 6.2832, r = Math.random(), u = f * (0.10 + 0.42 * r), w = f * (0.25 + 0.75 * Math.random()); uno(x + Math.cos(a) * 0.06, y, z + Math.sin(a) * 0.10, Math.cos(a) * u + vx, w, Math.sin(a) * u + vz, 2 * w / G + 0.05); } }, paso(dt) { uReloj.value += dt; if (sucio) { P.needsUpdate = Q.needsUpdate = T.needsUpdate = true; sucio = false; } }, malla: m };
}
/** Las huellas. Las de despierto se guardan de una visita a otra; las del sueño, no. */
export function crearHuellas(S, casillas, pisa, { max = 1000 } = {}) {
  const X0 = CX - LH / CELDA / 2, Z0 = CZ - LH / CELDA / 2, cola = [], tapadas = new Map(); const pon = (o, a, b, c, d) => { casillas[o * 4] = a; casillas[o * 4 + 1] = b; casillas[o * 4 + 2] = c; casillas[o * 4 + 3] = d; pisa.needsUpdate = true; };
  /** tipo: 1, bota izquierda; 2, derecha; 3, gato. */
  function marca(x, z, ang, tipo, sueño = false) { const u = (x - X0) * CELDA, v = (z - Z0) * CELDA, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= LH || j >= LH) return; const o = j * LH + i, d = [(u - i) * 255 | 0, (v - j) * 255 | 0, ((ang / 6.2831853 % 1 + 1) % 1) * 255 | 0, tipo]; if (sueño) { if (!tapadas.has(o)) tapadas.set(o, casillas.slice(o * 4, o * 4 + 4)); pon(o, d[0], d[1], d[2], tipo + 4); return; } pon(o, ...d); cola.push(o & 255, o >> 8 & 255, o >> 16 & 255, ...d); if (cola.length > max * 7) cola.splice(0, cola.length - max * 7); }
  /** Al despertar, lo que se pisó en sueños no lo ha pisado nadie. */
  function olvida() { for (const [o, d] of tapadas) pon(o, ...d); tapadas.clear(); }
  if (typeof S.estado.huellas === 'string') { try { const b = atob(S.estado.huellas); for (let i = 0; i + 6 < b.length; i += 7) { const o = b.charCodeAt(i) | b.charCodeAt(i + 1) << 8 | b.charCodeAt(i + 2) << 16; if (o < LH * LH) { pon(o, b.charCodeAt(i + 3), b.charCodeAt(i + 4), b.charCodeAt(i + 5), b.charCodeAt(i + 6)); for (let k = 0; k < 7; k++) cola.push(b.charCodeAt(i + k)); } } } catch { /* unas huellas menos */ } }
  S.alAcabar(() => { let t = ''; for (let i = 0; i < cola.length; i += 4096) t += String.fromCharCode(...cola.slice(i, i + 4096)); S.estado.huellas = btoa(t); S.guardar(); }); return { marca, olvida };
}
/** El capitán, el gato y la sonda, hechos con cápsulas para que el sol los alargue por el suelo. `quienes`: { gato, sonda } → Object3D. */
export function crearSombras(S, C, alto) {
  const A = C.uCuerA.value, B = C.uCuerB.value, caja = C.uCuerCaja.value, a = V(), b = V(), quienes = { gato: null, sonda: null }; let fase = 0, paso = 0;
  const FORMA = { gato: [[0, 0.17, -0.13, 0.085, 0, 0.19, 0.12, 0.08], [0, 0.27, 0.2, 0.062, 0, 0.29, 0.22, 0.058]], sonda: [[0, 0.20, 0, 0.22, 0, 0.40, 0, 0.22], [0, 0.62, 0, 0.15, 0, 0.70, 0, 0.15]] }, cap = (i, p, q, r0, r1 = r0) => { A[i].set(p[0], p[1], p[2], r0); B[i].set(q[0], q[1], q[2], r1); };
  return { quienes, paso(dt, visible = true) {
    const c = S.capitan, v = Math.hypot(c.vel.x, c.vel.z); fase += v * dt * 3.6; paso += ((c.sentado ? 0 : Math.min(1, v / 3)) - paso) * (1 - Math.exp(-dt * 8)); const yaw = Math.atan2(-c.mira.x, -c.mira.z), s = Math.sin(yaw), k = Math.cos(yaw), P = c.pos, en = (x, y, z) => [P.x + x * k + z * s, P.y + y, P.z - x * s + z * k], m = Math.sin(fase) * 0.34 * paso, h = Math.abs(Math.cos(fase)) * 0.03 * paso; let R = 6;
    if (visible && !c.sentado) { cap(0, en(0, 1.62 + h, 0), en(0, 1.67 + h, -0.02), 0.172); cap(1, en(0, 1.33 + h, 0.08), en(0, 0.98 + h, 0.07), 0.262, 0.205); cap(2, en(0.11, 0.9, 0), en(0.12, 0.06 + Math.max(0, m) * 0.2, -m), 0.10, 0.075); cap(3, en(-0.11, 0.9, 0), en(-0.12, 0.06 + Math.max(0, -m) * 0.2, m), 0.10, 0.075); cap(4, en(0.3, 1.36 + h, 0), en(0.37, 0.86, m * 0.8), 0.092, 0.076); cap(5, en(-0.3, 1.36 + h, 0), en(-0.37, 0.86, -m * 0.8), 0.092, 0.076); } else for (let i = 0; i < 6; i++) A[i].w = 0;
    let i = 6; for (const q of ['gato', 'sonda']) { const o = quienes[q]; for (const f of FORMA[q]) { if (o?.visible && o.parent) { o.updateWorldMatrix(true, false); a.fromArray(f).applyMatrix4(o.matrixWorld); b.fromArray(f, 4).applyMatrix4(o.matrixWorld); A[i].set(a.x, a.y, a.z, f[3]); B[i].set(b.x, b.y, b.z, f[7]); R = Math.max(R, Math.hypot(a.x - P.x, a.z - P.z) + 3); } else A[i].w = 0; i++; } } caja.set(P.x, P.z, Math.max(R, 10 + Math.max(0, P.y - alto(P.x, P.z)) * 5), 0);
  } };
}
export { lim };
