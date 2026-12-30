// colina.js · Lo de fuera: la colina con su hierba, los dos caminos, el sitio donde posarse y el cielo, con una galaxia entera detrás.
import * as THREE from 'three';
import { terreno, piedra, junta, torno, valla, sobre, cajaRedonda, lomas, deListas, rectangulo, plancha } from '../../motor/formas.js';
import { PI, TAU, V, Tr, caja, cil, lim, esc, mez, COLINA, LLEGADA, LLEGADA_Y, PORCHE, CASA, LARGO, puntoCamino, rumboCamino, camino, corto, talla, borde, aCasa, altura, tinta, porTrozos } from './medidas.js';
import { crearHierba } from './hierba.js';

/** Por dónde sale la estrella pequeña: por la ventana de la cocina da justo encima de la mesa. */
export const SOL = [-0.555, 0.625, -0.555], VENTANA = [0.31, 0.055, -0.95];
const ancho = (x, z) => 0.42 * Math.pow(talla(x, z), 0.82);
/** Cuánta hierba hay: 0 en el camino, en la casa y en el borde. */
export const claro = (x, z) => { const s = camino(x, z), a = ancho(x, z), l = Math.hypot(x - LLEGADA.x, z - LLEGADA.z), n = lomas(x * 0.23, 1, z * 0.23, { octavas: 2, s: 40 }); return esc(a * 0.95, a * 1.55 + 0.25, s.d) * mez(0.34, 1, esc(0.2, 0.75, corto(x, z))) * esc(0.15, 0.9, aCasa(x, z)) * esc(LLEGADA.r - 0.9, LLEGADA.r + 0.5, l) * esc(1, 0.955, borde(x, z)) * (0.62 + 0.55 * n) * mez(0.25, 1, esc(LLEGADA.r - 0.9, LLEGADA.r + 1.6, l)); };

/** Una losa: un canto rodado partido por la mitad, con el borde comido. */
function losa(r, n = 9, m = 27) {   // un canto rodado: el contorno, suave, y el filo comido
  const R = Array.from({ length: n }, () => r.entre(0.84, 1.08)), B = new THREE.CatmullRomCurve3(R.map((q, i) => V(Math.sin(i / n * TAU) * q, 0, Math.cos(i / n * TAU) * q)), true, 'centripetal').getPoints(m).slice(0, m), P = [0, 0.004, 0], I = [], aros = [[0.45, 0.003], [0.8, -0.002], [0.93, -0.014], [1, -0.05], [1.03, -0.2]];
  for (const [k, y] of aros) B.forEach((b, i) => P.push(b.x * k, y + (k < 0.9 ? (R[(i * 4) % n] - 0.96) * 0.05 * k : 0), b.z * k));
  for (let i = 0; i < m; i++) { const j = (i + 1) % m; I.push(0, 1 + i, 1 + j); for (let k = 0; k < aros.length - 1; k++) { const o = 1 + k * m; I.push(o + i, o + m + i, o + j, o + j, o + m + i, o + m + j); } } return deListas(P, null, I);
}
/** La huella de una suela: la planta y el tacón, echados en lo que pisen. `mide(x, z)`: lo alto que queda ahí el suelo, o la losa. */
const SUELA = [[[-0.034, -0.05], [-0.05, -0.005], [-0.061, 0.05], [-0.056, 0.105], [-0.03, 0.152], [0.01, 0.162], [0.043, 0.135], [0.058, 0.085], [0.055, 0.03], [0.042, -0.015], [0.03, -0.05], [0, -0.06]], [[0, -0.084], [-0.034, -0.09], [-0.043, -0.125], [-0.032, -0.162], [0, -0.175], [0.032, -0.162], [0.043, -0.125], [0.034, -0.09]].reverse()].map(q => new THREE.CatmullRomCurve3(q.map(([u, v]) => V(u, 0, v)), true, 'centripetal'));
const pisa = (x, z, a, e, lado) => { const c = Math.cos(a) * e, q = Math.sin(a) * e; return b => [x + b.x * lado * c + b.z * q, z - b.x * lado * q + b.z * c]; };
function huella(mide, [x, z, a], e, lado) {
  const en = pisa(x, z, a, e, lado), P = [], I = [], aros = e > 2 ? [0.3, 0.6, 0.85, 1] : [0.55, 1], n = e > 2 ? 28 : e > 0.5 ? 18 : 12, pon = b => { const [X, Z] = en(b); P.push(X, mide(X, Z) + 0.004 + e * 0.0016, Z); };
  for (const c of SUELA) { const B = c.getPoints(n).slice(0, n), m = B.reduce((s, b) => s.add(b), V()).multiplyScalar(1 / n), o = P.length / 3; pon(m); for (const k of aros) for (const b of B) pon(b.clone().lerp(m, 1 - k)); for (let i = 0; i < n; i++) { const j = (i + 1) % n; I.push(o, o + 1 + i, o + 1 + j); for (let k = 0; k < aros.length - 1; k++) { const w = o + 1 + k * n; I.push(w + i, w + n + i, w + j, w + j, w + n + i, w + n + j); } } }
  const f = k => I[k] * 3, [A, B, C] = [f(0), f(1), f(2)]; if ((P[B + 2] - P[A + 2]) * (P[C] - P[A]) - (P[B] - P[A]) * (P[C + 2] - P[A + 2]) < 0) for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; return deListas(P, null, I);
}

export async function ponColina(S) {
  const r = S.azar('colina'), Z = { zona: 'fuera' }, P = (g, m, en, o = {}) => S.pieza(g, m, { en, ...Z, ...o }), F = { choca: false };
  // ——— el terreno ———
  const color = (x, y, z, nx, ny) => { const s = camino(x, z), a = ancho(x, z), n = lomas(x * 0.5, y * 0.4, z * 0.5, { octavas: 3, s: 3 }), k = Math.max(1 - esc(a * 0.8, a * 1.35, s.d + (n - 0.5) * 0.8), (1 - esc(0.3, 1.2, aCasa(x, z) + (n - 0.5))) * 0.8, (1 - esc(0.1, 0.5, corto(x, z))) * 0.35), q = mez(0.76, 1.2, n), roca = esc(0.985, 1.03, borde(x, z)); return [0, 1, 2].map(i => mez(mez([0.2, 0.29, 0.24][i], [0.47, 0.38, 0.4][i], k), [0.36, 0.31, 0.45][i], roca) * q); };
  const suelo = terreno(altura, { radio: 53, paso0: 0.9, paso1: 1.7, x: COLINA.x, z: COLINA.z }); P(suelo, { tipo: 'tierra', color, rugosidad: 0.96, grano: 1.9 }, {}, { fino: 1.75 }); const en = sobre(suelo); await S.respiro();
  S.choque(valla((x, z) => borde(x, z) - 0.955, [[COLINA.x - 50, COLINA.z - 50], [COLINA.x + 50, COLINA.z + 50]], { paso: 1, y0: -9, y1: 9 }));

  // ——— el camino bueno: losas que crecen, echadas en la cuesta ———
  const cae = (x, z, e) => new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V((en(x - e, z).y - en(x + e, z).y) / (2 * e), 1, (en(x, z - e).y - en(x, z + e).y) / (2 * e)).normalize()));
  const L1 = [], moldes = Array.from({ length: 9 }, () => losa(r)); let s = 0.7; while (s < LARGO - 2.6) { const p = puntoCamino(s / LARGO), t = talla(p.x, p.z), e = 0.25 * t * r.entre(0.88, 1.1), d = rumboCamino(s / LARGO), la = r.entre(-0.16, 0.16) * t * 0.5, x = p.x - d.z * la, z = p.z + d.x * la, y = en(x, z).y; L1.push([r.uno(moldes), cae(x, z, e).setPosition(x, y + 0.02 + e * 0.02, z).multiply(Tr(0, 0, 0, r.entre(-0.02, 0.02), r() * TAU, r.entre(-0.02, 0.02), [e, 1, e * r.entre(0.8, 1)]))]); s += e * 2.05 + 0.1 * t; }
  { const k = 24; for (let i = 0; i < L1.length; i += k) P(junta(L1.slice(i, i + k)), { base: 'piedra-farera', color: porTrozos('#8d84a0', (x, y, z) => Math.floor(camino(x, z).t * LARGO / 1.1), 0.14), rugosidad: 0.82 }, {}, { fino: 0 }); }
  // las huellas de quien ha salido un momento: tres tallas, y las tres hacia fuera. Cada una cae entera en una losa o entera en la tierra: si en su sitio queda a medias, da el paso un poco más allá
  const losas = sobre(junta(L1)), azarH = S.azar('huellas'), H = [], mide = (x, z) => Math.max(en(x, z).y, losas(x, z).y), RONDA = SUELA.flatMap(c => c.getPoints(9).slice(0, 9)); for (let i = 0; i < 125; i++) r();   // los que gastaban antes: así lo que viene detrás no se mueve de su sitio
  for (const [e, paso, lado0, sep, hasta] of [[4.1, 2.55, 0.05, 0.4, 0.8], [1.05, 0.8, -0.9, 0.13, 0.84], [0.3, 0.25, 0.92, 0.045, 0.9]]) { let q = LARGO - e * 0.2 - azarH.entre(0.1, 0.35), k = 0; while (q > LARGO * hasta) {
    const m = k++ % 2 ? 1 : -1, sitio = (dq, dl) => { const t = (q + dq * paso) / LARGO, p = puntoCamino(t), d = rumboCamino(t), la = lado0 + m * sep + dl; return [p.x - d.z * la, p.z + d.x * la, Math.atan2(-d.x, -d.z) + m * 0.09]; }, bien = w => { const f = pisa(...w, e, m), v = RONDA.map(b => { const [x, z] = f(b); return losas(x, z).y - en(x, z).y; }); return v.every(y => y > 0.018) || v.every(y => y < 0); };
    let w = null; for (const dl of [0, -0.12, 0.12, -0.24, 0.24, -0.4, 0.4]) { for (const dq of [0, 0.14, -0.14, 0.28, -0.28]) { const y = sitio(dq, dl); if (bien(y)) { w = y; break; } } if (w) break; }
    if (w) H.push([huella(mide, w, e, m), null]); q -= paso * azarH.entre(0.94, 1.06); } } P(junta(H), { tipo: 'tierra', color: (x, y, z) => losas(x, z).y > en(x, z).y ? [0.41, 0.34, 0.45] : [0.27, 0.215, 0.3], rugosidad: 0.85 }, {}, { ...F, fino: 0, sombra: false });

  // ——— donde se posa la Libélula ———
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.2, x = LLEGADA.x + Math.sin(a) * (LLEGADA.r + 0.1), z = LLEGADA.z + Math.cos(a) * (LLEGADA.r + 0.1); if (Math.hypot(x + 1.6, z - 39.4) < 1.3) continue; P(piedra(r, { radio: r.entre(0.16, 0.26), detalle: 2, chata: 0.7 }), { tipo: 'roca', color: tinta('#8b7fa3', r, 0.1) }, { x, y: en(x, z).y + 0.05, z }, { fino: 0 }); }
  // el poste: dos brazos y dos palabras
  { const x = -0.2, z = 38.9, y = en(x, z).y; P(cajaRedonda(0.1, 1.75, 0.1, 0.02, 1), { base: 'madera', color: '#6d5147' }, { x, y: y + 0.86, z, ry: 0.2 }, { fino: 0.4 }); P(new THREE.ConeGeometry(0.095, 0.1, 4).rotateY(PI / 4), { base: 'madera', color: '#5a4038' }, { x, y: y + 1.78, z, ry: 0.2 }, F);
    const brazo = (texto, alto, hx, hz) => { const w = 0.74, h = 0.17, f = new THREE.Shape(); f.moveTo(0, -h / 2); f.lineTo(w - 0.1, -h / 2); f.lineTo(w, 0); f.lineTo(w - 0.1, h / 2); f.lineTo(0, h / 2); f.closePath(); const ry = Math.atan2(-hz, hx), b = plancha(f, { grueso: 0.03, fino: 0.3 }); P(b, { base: 'madera-clara', color: '#a98768' }, { x, y: y + alto, z, ry }, F); for (const c of [0, 1]) { const m = Tr(x, y + alto, z, 0, ry).multiply(c ? Tr(w * 0.46, 0, -0.0315, 0, PI) : Tr(w * 0.46, 0, 0.0015)); S.rotulo({ texto, ancho: 0.5, alto: 0.12, en: m, color: '#4a2f8a', fondo: null, tinta: 1, letra: '700 {}px "Exo 2", system-ui, sans-serif', px: 260, tam: 0.8, zona: 'fuera', mate: { tinte: '#b3916f' } }); } }; brazo('ESE', 1.5, 0.05, -1); brazo('EL OTRO', 1.22, 0.93, -0.32); }

  // ——— piedras del borde ———
  const pm = Array.from({ length: 6 }, (_, i) => piedra(r, { radio: 1, detalle: i < 3 ? 2 : 1, bulto: 0.4, chata: 0.66 })), PB = new Map(); for (let i = 0, k = 0; i < 700 && k < 74; i++) { const a = r() * TAU, d = COLINA.r * r.entre(0.9, 1.04), x = COLINA.x + Math.sin(a) * d, z = COLINA.z + Math.cos(a) * d, b = borde(x, z); if (b < 0.93 || b > 1.03) continue; const t = r() < 0.3 ? r.entre(0.6, 1.5) : r.entre(0.18, 0.5), c = `${Math.sign(x - COLINA.x)}${Math.sign(z - COLINA.z)}`; if (!PB.has(c)) PB.set(c, []); PB.get(c).push([t > 0.55 ? pm[r.entero(0, 2)] : pm[r.entero(3, 5)], Tr(x, en(x, z).y + t * 0.15, z, r.entre(-0.3, 0.3), r() * TAU, r.entre(-0.3, 0.3), [t, t * r.entre(0.7, 1), t])]); k++; }
  for (const l of PB.values()) P(junta(l), { tipo: 'roca', color: '#6a6082', rugosidad: 0.9 }, {}, { ...F, fino: 0 }); await S.respiro();

  // ——— hierba y margaritas ———
  const flores = []; for (let i = 0; i < 4000 && flores.length < (S.calidad === 'bajo' ? 170 : 460); i++) { const a = r() * TAU, d = Math.sqrt(r()) * COLINA.r * 0.95, x = COLINA.x + Math.sin(a) * d, z = COLINA.z + Math.cos(a) * d; if (claro(x, z) < 0.62 || corto(x, z) < 0.7 || lomas(x * 0.16, 9, z * 0.16, { octavas: 2, s: 77 }) < 0.47) continue; for (let k = 0, n = r.entero(1, 4); k < n; k++) { const t = talla(x, z), X = x + r.entre(-0.4, 0.4) * t * 0.5, Q = z + r.entre(-0.4, 0.4) * t * 0.5; if (claro(X, Q) > 0.6) flores.push({ x: X, z: Q, a: r(), e: r.entre(0.2, 0.33) * t }); } }
  const hierba = crearHierba(S, { suelo, lado: 100, x: COLINA.x, z: COLINA.z, claro, talla, flores });

  // ——— el cielo ———
  const cielo = S.cielo({ arriba: '#05030f', horizonte: '#120a2c', abajo: '#06030f', caida: 2.6, estrellas: 3600, brillo: 0.85, titilan: true, semilla: 29, nebulosa: { fuerza: 0.07, a: '#3f3396', b: '#8c4fb8', eje: [0.2, 0.75, 0.62] }, sol: { dir: SOL, color: '#000000' } }), galaxia = crearGalaxia(S);
  return { suelo: en, hierba, cielo, galaxia };
}

/** La galaxia, entera y de lado: un remolino pintado a mano con sesenta mil puntos. */
function crearGalaxia(S) {
  if (S.horno) return { pon() {} }; const L = S.calidad === 'bajo' ? 768 : 1280, c = document.createElement('canvas'); c.width = c.height = L; const g = c.getContext('2d', { willReadFrequently: true }), r = S.azar('galaxia'), H = L / 2; g.fillStyle = '#000'; g.fillRect(0, 0, L, L); g.globalCompositeOperation = 'lighter';
  const nube = (x, y, q, col, a) => { const d = g.createRadialGradient(x, y, 0, x, y, q); d.addColorStop(0, `rgba(${col},${a})`); d.addColorStop(0.45, `rgba(${col},${a * 0.35})`); d.addColorStop(1, `rgba(${col},0)`); g.fillStyle = d; g.fillRect(x - q, y - q, q * 2, q * 2); }, gauss = () => (r() + r() + r() + r() - 2) / 1.15, brazo = (t, k, an) => { const q = 0.075 * Math.exp(t * 0.31), a = t + k * PI + 0.35 * Math.sin(t * 1.3), d = gauss() * an * (0.05 + q * 0.17); return [H + Math.cos(a) * (q + d) * H + gauss() * H * 0.012, H + Math.sin(a) * (q + d) * H + gauss() * H * 0.012, q]; };
  nube(H, H, H * 0.9, '66,48,150', 0.2); nube(H, H, H * 0.42, '150,110,190', 0.32); nube(H, H, H * 0.2, '255,214,170', 0.75); nube(H, H, H * 0.08, '255,244,220', 0.95);
  for (let i = 0; i < 900; i++) { const [x, y, q] = brazo(r.entre(1.2, 8.1), i % 2, 0.9); if (q < 0.97) nube(x, y, H * r.entre(0.02, 0.07), r() < 0.55 ? '92,88,214' : r() < 0.6 ? '148,92,206' : '214,120,170', 0.075 * (1.15 - q)); }
  for (let i = 0; i < 62000; i++) { const a = r() < 0.2, [x, y, q] = a ? (() => { const t = r() * TAU, q = Math.pow(r(), 1.6) * 0.8; return [H + Math.cos(t) * q * H, H + Math.sin(t) * q * H, q]; })() : brazo(r.entre(0.2, 8.2), i % 2, 1); if (q > 0.99) continue; const b = Math.pow(r(), 7), e = b > 0.55 ? 1.7 : 1, w = lim(1.2 - q), cl = q < 0.22 ? '255,226,190' : r() < 0.62 ? '190,196,255' : r() < 0.6 ? '255,240,226' : '236,180,236'; g.fillStyle = `rgba(${cl},${(0.1 + b * 0.8) * w})`; g.fillRect(x, y, e, e); }
  g.globalCompositeOperation = 'multiply'; for (let i = 0; i < 420; i++) { const t = r.entre(1.4, 7.6), q = 0.066 * Math.exp(t * 0.31), a = t + (i % 2) * PI + 0.35 * Math.sin(t * 1.3), x = H + Math.cos(a) * q * H * 0.93, y = H + Math.sin(a) * q * H * 0.93, w = H * r.entre(0.008, 0.026), d = g.createRadialGradient(x, y, 0, x, y, w); d.addColorStop(0, 'rgba(60,34,66,.42)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(x - w, y - w, w * 2, w * 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vU; void main(){ vU = uv; vec4 p = projectionMatrix*mat4(mat3(viewMatrix))*vec4(mat3(modelMatrix)*position + modelMatrix[3].xyz, 1.); gl_Position = p.xyww; }', fragmentShader: 'varying vec2 vU; uniform sampler2D uT; uniform float uK; void main(){ vec2 d = vU*2. - 1.; float b = clamp(1.25 - dot(d, d)*1.3, 0., 1.); gl_FragColor = vec4(texture2D(uT, vU).rgb*(uK*b), 1.); }', uniforms: { uT: { value: t }, uK: { value: 0.9 } }, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }), o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), dir = V(0.1, 0.63, -0.78).normalize();
  o.position.copy(dir).multiplyScalar(10); o.scale.setScalar(9.4); o.quaternion.setFromAxisAngle(dir, 0.42).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.4, -0.12, 0.5, 'YXZ'))); S.propio(o, { cubre: true }); o.renderOrder = -98; S.alAcabar(() => t.dispose()); return { malla: o, pon(k) { m.uniforms.uK.value = k; } };
}
