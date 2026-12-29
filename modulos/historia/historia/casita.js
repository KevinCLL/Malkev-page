// casita.js · (Destripa el final: ver GUION-FINAL.md.) La hoja 991 en papel: trece casillas que, vueltas del revés, se doblan solas en una casa de un palmo con la luz dada.
//   const c = crearCasita(S, { en, casilla, zona, px })     en `preparar`; `en` es el centro del suelo de la casa
//   c.vuelta(k)  0 boca arriba · 1 boca abajo, lista para doblarse      c.dobla(k)  0 hoja lisa · 1 casa      c.luz(k)  la de dentro
//   c.en({ x, y, z, ry }) · c.visible · c.despliega / c.pliega(anima, seg)      c.sonidos(p) → suena cada doblez según pasa
import * as THREE from 'three';
import { pintaHoja, papelDe } from './pliegues.js';

const PI = Math.PI, lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), esc = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Un doblez no llega y se para: se pasa un pelo y vuelve. */
const doblez = (a, b, x) => { const t = lim((x - a) / (b - a)), s = t * t * (3 - 2 * t); return s + Math.sin(t * PI) * t * t * 0.09; };
/** Cada pared: sus casillas [x0, y0, x1, y1] en la hoja, dónde tiene el gozne, de quién cuelga, sobre qué eje gira, cuánto y cuándo. */
const PAREDES = {
  suelo: { c: [1, 3, 3, 4], g: [2, 3.5] }, fachada: { c: [1, 2, 3, 3], g: [2, 3], de: 'suelo', eje: 'x', a: -PI / 2, t: [0, 0.24] }, atras: { c: [1, 4, 3, 5], g: [2, 4], de: 'suelo', eje: 'x', a: PI / 2, t: [0.1, 0.34] },
  izq: { c: [0, 3, 1, 4], g: [1, 3.5], de: 'suelo', eje: 'z', a: -PI / 2, t: [0.24, 0.46] }, der: { c: [3, 3, 4, 4], g: [3, 3.5], de: 'suelo', eje: 'z', a: PI / 2, t: [0.32, 0.54] },
  delante: { c: [1, 1, 3, 2], g: [2, 2], de: 'fachada', eje: 'x', a: -PI / 6, t: [0.48, 0.7] }, detras: { c: [1, 0, 3, 1], g: [2, 1], de: 'delante', eje: 'x', a: -PI * 2 / 3, t: [0.58, 0.88] }, porche: { c: [3, 2, 4, 3], g: [3, 3], de: 'fachada', eje: 'z', a: 0.42, t: [0.8, 1] },
};

/** Cuánto se le nota a cada pared la luz de dentro: el tejado, menos, para que se vea dónde dobla. */
const LUCE = { delante: 0.3, detras: 0.3, izq: 0.8, der: 0.8, porche: 0.6 };
export function crearCasita(S, { en = {}, casilla = 0.125, zona = '', px = 116, cuales = undefined, tinte = '#a698ae' } = {}) {
  const c = casilla, raiz = new THREE.Group(), cuerpo = new THREE.Group(), N = {}, W = Math.round(px * 4), H = Math.round(px * 5); raiz.add(cuerpo); raiz.rotation.order = cuerpo.rotation.order = 'YXZ';
  const hoja = S.lamina(W, H, (g, w) => { g.fillStyle = '#efe6d2'; g.fillRect(-2, -2, W + 4, H + 4); pintaHoja(g, { lado: w / 4, cuales }); }, { rugosidad: 0.94, brillo: 1, tinte });
  // el revés: papel en blanco, con las juntas de los trece y lo dibujado, que se adivina a contraluz
  const reves = S.lamina(168, 210, (g, w, h) => { g.fillStyle = '#efe6d2'; g.fillRect(-2, -2, w + 4, h + 4); g.save(); g.globalAlpha = 0.13; pintaHoja(g, { lado: w / 4, cuales }); g.restore(); g.strokeStyle = 'rgba(120,96,140,.34)'; g.lineWidth = 1; for (const p of Object.values(PAREDES)) { const [a, b, x, y] = p.c, q = w / 4; for (let i = a; i < x; i++) for (let j = b; j < y; j++) g.strokeRect(i * q + 0.5, j * q + 0.5, q - 1, q - 1); } }, { rugosidad: 0.96, brillo: 5.5, tinte });
  // en plano, con lo dibujado hacia abajo: x de la hoja a la derecha, el pie de la hoja al fondo
  const X = u => (u - 2) * c, Z = v => (3.5 - v) * c;
  for (const [id, p] of Object.entries(PAREDES)) {
    const n = N[id] = new THREE.Group(), [x0, y0, x1, y1] = p.c, [gx, gy] = p.g, P = [], U = [], I = [], q = 3; const nx = (x1 - x0) * q, ny = (y1 - y0) * q;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = x0 + i / q, v = y0 + j / q; P.push(X(u) - X(gx), 0, Z(v) - Z(gy)); U.push(u / 4, 1 - v / 5); if (i < nx && j < ny) { const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1, e = d + 1; I.push(a, d, b, b, d, e); } }
    const cara = i => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(i); g.computeVertexNormals(); return g; }, J = []; for (let i = 0; i < I.length; i += 3) J.push(I[i], I[i + 2], I[i + 1]); n.userData.partes = [[cara(I), hoja, null], [cara(J), reves, null]]; n.userData.brillo = 0; const de = p.de && PAREDES[p.de]; if (de) { n.position.set(X(gx) - X(de.g[0]), 0, Z(gy) - Z(de.g[1])); N[p.de].add(n); } else cuerpo.add(n);
  }
  // la ventana, la redonda y la rendija de la puerta: por ahí sale la luz
  const claro = S.lamina(72, 60, (g, w, h) => { const d = g.createRadialGradient(w / 2, h * 0.62, 2, w / 2, h / 2, w * 0.66); d.addColorStop(0, '#fff0c8'); d.addColorStop(1, '#ffb45a'); g.fillStyle = d; g.fillRect(-2, -2, w + 4, h + 4); g.strokeStyle = '#8a4e2c'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke(); g.lineWidth = 3; g.strokeRect(1, 1, w - 2, h - 2); }, { brillo: 2.6, rugosidad: 0.9 });
  const luces = [], abre = (u0, v0, u1, v1, m, redonda = 0) => { const o = new THREE.Group(), g = redonda ? new THREE.CircleGeometry(redonda * c, 20).rotateX(PI / 2) : new THREE.PlaneGeometry((u1 - u0) * c, (v1 - v0) * c).rotateX(PI / 2); if (!redonda) { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / ((u1 - u0) * c) + 0.5, p.getZ(i) / ((v1 - v0) * c) + 0.5); } o.position.set(X((u0 + u1) / 2) - X(2), -0.0007, Z((v0 + v1) / 2) - Z(3)); o.userData.partes = [[g, m, null]]; o.userData.brillo = 0; o.visible = false; N.fachada.add(o); luces.push(o); return o; }, miel = { tipo: 'liso', color: '#ffc27a', brillo: 2.4, rugosidad: 0.9 };
  const ventana = abre(2.225, 2.205, 2.575, 2.495, claro); abre(1.13, 2.37, 1.27, 2.51, miel, 0.075); abre(1.775, 2.22, 1.797, 2.985, miel);
  const fig = S.figura(raiz, { zona, radio: c * 2.6, ojo: 0.8 }); const halo = S.destellos(1, '#ffc27a', { zona }), viva = S.luzViva({ fuerza: 0, alcance: 0.9, color: '#ffb866' }), p = new THREE.Vector3(), q = new THREE.Vector3(); let kl = 0, kv = 0, kd = 0, pasos = null;
  const o = {
    raiz, get k() { return kd; }, get abierta() { return kd < 0.02; }, get visible() { return raiz.visible; }, set visible(v) { raiz.visible = v; if (!v) { viva.fuerza = 0; halo.pon(0, { k: 0, x: 0, y: -50, z: 0, tam: 0.01 }); } else o.luz(kl); },
    en(d) { const s = d.isMatrix4 ? null : d; if (!s) d.decompose(raiz.position, raiz.quaternion, raiz.scale); else { raiz.position.set(s.x ?? raiz.position.x, s.y ?? raiz.position.y, s.z ?? raiz.position.z); if (s.ry !== undefined || s.rx !== undefined) raiz.rotation.set(s.rx || 0, s.ry || 0, s.rz || 0); if (s.e) raiz.scale.setScalar(s.e); } o.luz(kl); return o; },
    /** Media vuelta por el borde de abajo, como se le da a un papel. */
    vuelta(k) { kv = k; cuerpo.rotation.x = PI * (1 - k); return o; },
    dobla(k) { kd = k; for (const [id, w] of Object.entries(PAREDES)) if (w.eje) { const antes = N[id].rotation[w.eje] / w.a, v = doblez(...w.t, k); N[id].rotation[w.eje] = w.a * v; if (pasos && antes < 0.5 && v >= 0.5) pasos(id); } o.luz(kl); return o; }, sonidos(f) { pasos = f; return o; },
    luz(k) { kl = k; for (const [id, n] of Object.entries(N)) n.userData.brillo = k * 0.07 * (LUCE[id] || 1); for (const l of luces) { l.visible = k > 0.01 && raiz.visible; l.userData.brillo = k; } if (!raiz.visible) return o; raiz.updateWorldMatrix(true, true); ventana.getWorldPosition(p); q.set(0, -1, 0).transformDirection(ventana.matrixWorld); viva.x = p.x + q.x * 0.09; viva.y = p.y + q.y * 0.09; viva.z = p.z + q.z * 0.09; viva.fuerza = 0.16 * k * (c / 0.125); halo.pon(0, { x: p.x + q.x * 0.012, y: p.y + q.y * 0.012, z: p.z + q.z * 0.012, tam: c * 2.6, k: k * 0.4 }); return o; },
    get ventana() { return ventana.getWorldPosition(new THREE.Vector3()); },
    /** [r, g, b]: cuánta más luz le da la lámpara que tenga al lado. */
    set tinte(t) { fig.tinte = t; },
  };
  o.vuelta(1); o.dobla(0); o.luz(0); o.en(en); return o;
}

/** La hoja entera para mirarla de cerca, con el título si ya lo tiene. */
export function dibujaHoja({ ancho = 440, cuales, titulo = '' } = {}) {
  const k = document.createElement('canvas'), e = Math.min(2, window.devicePixelRatio || 1); k.width = ancho * e; k.height = ancho * 1.25 * e; k.style.width = ancho + 'px'; const g = k.getContext('2d'); pintaHoja(g, { lado: ancho / 4 * e, cuales }); void papelDe; void titulo; k.setAttribute('aria-label', 'La hoja 991: una casa abierta, con su cocina, su mesa y catorce sillas.'); return k;
}
