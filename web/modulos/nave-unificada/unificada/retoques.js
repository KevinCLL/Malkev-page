//# allFunctionsCalledOnLoad
// Los muebles de la casa: donde la nave tiene cajas provisionales (mesa y taburetes de juegos, sillón y estantería vacía
// de la biblioteca, consola del ordenador, escritorio de la bitácora y sillón del capitán) se ponen muebles de verdad.
//
// - La nave y los módulos no se tocan: aquí solo se retiran las mallas provisionales y se colocan otras en el mismo sitio.
//   Los obstáculos (colliders) de la nave se quedan como están; los muebles nuevos añaden los suyos.
// - Cada sala acaba en una malla por material (mergeGeometries): la sala de juegos entera son unas quince llamadas de dibujo.
// - Usa los materiales de la nave (M.materiales), así que la iluminación los viste igual que al resto.
// - Va antes que las extensiones: la visibilidad por salas, las sondas de luz y la tripulación ya cuentan con ellos.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { porTandas } from './ritmo.js';

const { PI } = Math, TAU = PI * 2;
/** Azar con semilla: los muebles salen iguales en cada visita. */
const azar = n => () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* ---------- taller: piezas sueltas que se juntan por material ---------- */
function taller() {
  const lotes = new Map(), base = new THREE.Matrix4(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
  const t = {
    /** Lo que ponga fn va relativo a (x, y, z), girado ry. */
    en(x, y, z, ry, fn) { const antes = base.clone(); base.multiply(m.compose(p.set(x, y, z), q.setFromEuler(e.set(0, ry, 0)), s.set(1, 1, 1))); fn(t); base.copy(antes); return t; },
    pon(mat, geo, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, ex = 1, ey = 1, ez = 1, c = 0xffffff } = {}) {
      const g = geo.index ? geo.toNonIndexed() : geo;
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
      g.applyMatrix4(m.compose(p.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, 'YXZ')), s.set(ex, ey, ez)).premultiply(base));
      if (mat.vertexColors) { const n = g.attributes.position.count, a = new Float32Array(n * 3); col.set(c); for (let i = 0; i < n; i++) col.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
      g.morphAttributes = {}; if (!lotes.has(mat)) lotes.set(mat, []); lotes.get(mat).push(g); return t;
    },
    /** Caja de cantos redondeados (vivos por debajo de medio centímetro); y es la base. */
    caja(mat, w, h, d, x, y, z, { r = .02, ...o } = {}) { const k = Math.min(r, .49 * Math.min(w, h, d)); return t.pon(mat, k > .0045 ? new RoundedBoxGeometry(w, h, d, k > .03 ? 3 : 1, k) : new THREE.BoxGeometry(w, h, d), { x, y: y + h / 2, z, ...o }); },
    cil(mat, r1, r0, h, x, y, z, { n = 24, abierto = false, ...o } = {}) { return t.pon(mat, new THREE.CylinderGeometry(r1, r0, h, n, 1, abierto), { x, y: y + h / 2, z, ...o }); },
    torno(mat, perfil, x, y, z, { n = 36, ...o } = {}) { return t.pon(mat, new THREE.LatheGeometry(perfil.map(v => new THREE.Vector2(v[0], v[1])), n), { x, y, z, ...o }); },
    tubo(mat, puntos, r, { n = 24, k = 8, ...o } = {}) { return t.pon(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(puntos.map(v => new THREE.Vector3(...v))), n, r, k), o); },
    aro(mat, R, r, x, y, z, { n = 48, ...o } = {}) { return t.pon(mat, new THREE.TorusGeometry(R, r, 8, n), { x, y, z, rx: PI / 2, ...o }); },
    bola(mat, r, x, y, z, { n = 20, ...o } = {}) { return t.pon(mat, new THREE.SphereGeometry(r, n, Math.round(n * .7)), { x, y, z, ...o }); },
    /** Lámina plana con un recorte de la textura: uv = [u0, v0, u1, v1]. */
    lamina(mat, w, h, { uv, ...o } = {}) { const g = new THREE.PlaneGeometry(w, h); if (uv) { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, uv[0] + a.getX(i) * (uv[2] - uv[0]), uv[1] + a.getY(i) * (uv[3] - uv[1])); } return t.pon(mat, g, o); },
    entregar(grupo) {
      for (const [mat, gs] of lotes) {
        const g = gs.length > 1 ? mergeGeometries(gs) : gs[0]; if (gs.length > 1) for (const x of gs) x.dispose();
        const malla = new THREE.Mesh(g, mat); malla.castShadow = !mat.isMeshBasicMaterial; malla.receiveShadow = !mat.isMeshBasicMaterial; grupo.add(malla);
      }
      lotes.clear();
    },
  };
  return t;
}

/** Textura dibujada en un lienzo. Se repinta al llegar las fuentes, por si al dibujarla aún no estaban. */
function lienzo(w, h, pintar, { letras = false } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); pintar(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; globalThis.MALKEVNIA_FIJA?.(t);
  if (letras && document.fonts?.status !== 'loaded') document.fonts?.ready?.then(() => { g.clearRect(0, 0, w, h); pintar(g, w, h); t.needsUpdate = true; });
  return t;
}
const hexagono = (g, x, y, r, a0 = PI / 6) => { g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(x + r * Math.cos(a0 + i * PI / 3), y + r * Math.sin(a0 + i * PI / 3)); g.closePath(); };

/* ---------- muebles que se repiten ---------- */
/** Silla: mira hacia −z, con el respaldo en +z. */
function silla(t, K) {
  t.caja(K.tela, .47, .08, .45, 0, .42, 0, { r: .036 }).caja(K.oscuro, .43, .03, .41, 0, .4, 0, { r: .01 });
  t.caja(K.tela, .45, .44, .07, 0, .57, .235, { r: .034, rx: .16 });
  for (const s of [-1, 1]) {
    t.caja(K.metal, .026, .5, .026, s * .15, .36, .225, { r: .008, rx: .14 });
    t.cil(K.metal, .015, .01, .42, s * .185, 0, -.175, { n: 10, rx: .1, rz: s * .08 }).cil(K.metal, .015, .01, .42, s * .185, 0, .185, { n: 10, rx: -.12, rz: s * .08 });
  }
}
/** Hoja curva de dos caras, para las plantas. */
function hoja(largo, ancho, caida) {
  const una = cara => {
    const g = new THREE.PlaneGeometry(1, 1, 2, 6), a = g.attributes.position;
    for (let i = 0; i < a.count; i++) { const v = a.getY(i) + .5, u = a.getX(i); a.setXYZ(i, u * ancho * Math.pow(Math.sin(PI * Math.min(.98, v * .92 + .06)), .8), v * largo - caida * v * v * .55, caida * v * v * 1.1 - Math.abs(u) * ancho * .22); }
    if (cara < 0) { const n = g.index.array; for (let i = 0; i < n.length; i += 3) { const k = n[i]; n[i] = n[i + 2]; n[i + 2] = k; } }
    g.computeVertexNormals(); return g.toNonIndexed();
  };
  return mergeGeometries([una(1), una(-1)]);
}
function planta(t, K, { r = .13, alto = .24, hojas = 13, largo = .42, semilla = 3 } = {}) {
  const a = azar(semilla), tonos = ['#3c8f7c', '#2f7a72', '#4fa38a', '#57699f'];
  t.torno(K.oscuro, [[0, 0], [r * .72, 0], [r * .8, .01], [r, alto - .02], [r, alto], [r * .88, alto], [r * .84, alto - .04], [0, alto - .04]], 0, 0, 0).aro(K.laton, r * .99, .005, 0, alto - .02, 0);
  for (let i = 0; i < hojas; i++) { const l = largo * (.65 + .5 * a()); t.pon(K.piezas, hoja(l, l * .27, l * (.35 + .5 * a())), { y: alto - .05, ry: i * 2.4 + a() * .5, x: 0, rx: 0, c: tonos[i % tonos.length] }); }
}
function taza(t, K, x, y, z, c = '#e9e2ff') { t.torno(K.piezas, [[0, 0], [.03, 0], [.036, .012], [.037, .085], [.033, .085], [.031, .02], [0, .016]], x, y, z, { n: 20, c }); t.cil(K.piezas, .031, .031, .004, x, y + .066, z, { n: 20, c: '#2a1712' }); t.pon(K.piezas, new THREE.TorusGeometry(.024, .006, 6, 16, PI), { x: x + .036, y: y + .046, z, rz: -PI / 2, c }); }
function libroAbierto(t, K, x, y, z, ry = 0) {
  t.en(x, y, z, ry, () => { for (const s of [-1, 1]) { t.caja(K.piezas, .15, .008, .21, s * .077, 0, 0, { r: .002, c: '#6a4a8f' }); t.caja(K.piezas, .14, .014, .2, s * .072, .008, 0, { r: .006, rz: s * .07, c: '#efe6d6' }); for (let i = 0; i < 6; i++) t.caja(K.piezas, .1, .001, .003, s * .075, .0245 - Math.abs(s) * 0 + .0005, -.06 + i * .022, { r: 0, rz: s * .07, c: '#9b8fae' }); } });
}
/** Lámpara de pie en arco, con la pantalla sobre (dx, dz). */
function lamparaArco(t, K, dx, dz, alto = 1.95) {
  t.torno(K.oscuro, [[0, 0], [.17, 0], [.175, .015], [.165, .035], [.03, .05], [0, .05]], 0, 0, 0).aro(K.laton, .16, .005, 0, .036, 0);
  t.tubo(K.laton, [[0, .04, 0], [0, alto * .55, 0], [dx * .12, alto * .88, dz * .12], [dx * .55, alto * 1.03, dz * .55], [dx * .95, alto * .97, dz * .95], [dx, alto * .9, dz]], .011, { n: 48 });
  t.torno(K.oscuro, [[.012, .2], [.05, .195], [.11, .16], [.165, .08], [.19, 0], [.183, 0], [.158, .075], [.1, .15], [.012, .185]], dx, alto * .9 - .2, dz).aro(K.laton, .188, .005, dx, alto * .9 - .2, dz);
  t.pon(K.luzCalida, new THREE.CircleGeometry(.17, 32), { x: dx, y: alto * .9 - .17, z: dz, rx: PI / 2 });
}

/* ---------- sala de juegos ---------- */
function mesaDeJuego(t, K) {
  t.caja(K.oscuro, 1.76, .04, 1.06, 0, .672, 0, { r: .01 });
  for (const s of [-1, 1]) {
    t.caja(K.nogal, 1.96, .085, .14, 0, .69, s * .55, { r: .032 }).caja(K.nogal, .14, .085, .98, s * .91, .69, 0, { r: .032 });
    t.caja(K.luz, 1.8, .009, .014, 0, .68, s * .605, { r: 0 }).caja(K.luz, .014, .009, 1.1, s * .965, .68, 0, { r: 0 });
    t.caja(K.oscuro, .11, .63, .72, s * .6, .045, 0, { r: .035 }).caja(K.metal, .18, .05, .96, s * .6, 0, 0, { r: .022 }).caja(K.laton, .115, .014, .724, s * .6, .56, 0, { r: .004 });
  }
  t.caja(K.metal, 1.12, .07, .07, 0, .2, 0, { r: .02 });
  // la partida: isla de losetas en el centro, un tablero por jugador, mazos, dados y dos tazas
  const y = .7185, a = azar(11), terreno = ['#3f8574', '#8d63d6', '#dca45c', '#5b74c4', '#c96c8e', '#6f6788'], R = .07; let k = 0;
  for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) if (Math.abs(q + r) <= 2) {
    const x = R * Math.sqrt(3) * (q + r / 2), z = R * 1.5 * r; t.cil(K.piezas, R * .95, R * .97, .013, x, y, z, { n: 6, c: terreno[(k * 5 + (k >> 2)) % 6] });
    if (k++ !== 9) t.cil(K.piezas, .019, .019, .003, x, y + .013, z, { n: 14, c: '#efe6d6' }); else t.cil(K.piezas, .008, .014, .045, x, y + .013, z, { n: 12, c: '#241a38' });
  }
  const equipo = ['#ffb36b', '#7fd6ff', '#ff6ad5', '#f1ecff'];
  for (let i = 0; i < 16; i++) { const g = (i * 2.399) % TAU, d = R * (1 + (i % 3)) * 1.02, c = equipo[i % 4]; if (i % 3) t.caja(K.piezas, .05, .008, .01, Math.cos(g) * d, y + .013, Math.sin(g) * d, { r: .002, ry: -g + PI / 2, c }); else { t.caja(K.piezas, .017, .014, .02, Math.cos(g) * d, y + .013, Math.sin(g) * d, { r: .002, ry: g, c }); t.cil(K.piezas, .001, .0155, .011, Math.cos(g) * d, y + .027, Math.sin(g) * d, { n: 4, ry: g + PI / 4, c }); } }
  for (const [i, x, z, ry] of [[0, -.45, -.39, PI], [1, .45, -.39, PI], [2, -.45, .39, 0], [3, .45, .39, 0]]) t.en(x, y, z, ry, () => {
    t.caja(K.piezas, .27, .006, .13, 0, 0, .02, { r: .003, c: '#2b2147' }).caja(K.piezas, .25, .002, .012, 0, .006, -.03, { r: 0, c: equipo[i] });
    for (let n = 0; n < 5; n++) t.caja(K.piezas, .042, .0014, .062, -.08 + n * .034, .007 + n * .0012, .035 + Math.abs(n - 2) * .004, { r: 0, ry: (2 - n) * .11, c: n % 2 ? '#7a5cc0' : '#d8cdf2' });
    for (let n = 0; n < 4; n++) t.cil(K.piezas, .011, .011, .006, .105, .008 + n * .0065, .02, { n: 14, c: equipo[i] });
  });
  for (let i = 0; i < 3; i++) t.caja(K.piezas, .05, .014 + .01 * i, .07, -.66, y, -.12 + i * .1, { r: .003, ry: (a() - .5) * .2, c: ['#6a4bb8', '#c0587f', '#2f7a72'][i] });
  t.caja(K.piezas, .024, .024, .024, .6, y, .05, { r: .004, ry: .5, c: '#f4efe4' }).caja(K.piezas, .024, .024, .024, .645, y, .0, { r: .004, ry: 1.1, c: '#f4efe4' });
  taza(t, K, .8, y - .001, -.36, '#8d63d6'); taza(t, K, -.8, y - .001, .3, '#e9e2ff');
}
function aparador(t, K) {   // la espalda hacia −z
  t.caja(K.madera, 2.2, .46, .42, 0, .2, 0, { r: .02 }).caja(K.nogal, 2.28, .035, .47, 0, .66, .005, { r: .012 }).caja(K.luz, 2.1, .008, .012, 0, .648, .222, { r: 0 });
  for (let i = -1; i <= 1; i++) { t.caja(K.nogal, .7, .4, .018, i * .72, .23, .213, { r: .008 }); t.caja(K.laton, .012, .13, .016, i * .72 + (i < 0 ? .3 : i ? -.3 : .3), .37, .226, { r: .005 }); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) t.cil(K.laton, .017, .01, .21, x * .98, 0, z * .14, { n: 12, rz: x * .1 });
}
function banco(t, K) {
  t.caja(K.madera, 2.5, .28, .5, 0, .1, 0, { r: .03 }).caja(K.oscuro, 2.4, .1, .42, 0, 0, 0, { r: .01 }).caja(K.luz, 2.36, .008, .012, 0, .088, .238, { r: 0 });
  for (let i = -1; i <= 1; i++) t.caja(K.tela, .8, .12, .5, i * .815, .37, .005, { r: .05 }).caja(K.tela, .78, .36, .13, i * .815, .5, -.185, { r: .055, rx: -.14 });
  t.caja(K.cuero, .38, .34, .12, -1.0, .52, -.04, { r: .05, rx: -.3, ry: .3 });
}
/** Seis láminas para las paredes de juegos, sin texto: hexágonos, dado, peón, torre, cartas y castillo de bloques. */
function laminasJuegos(px) {
  return lienzo(px, px, (g, W) => {
    const w = W / 3, h = W / 2, F = [['#1a1038', '#4a2f8f'], ['#0f1f3a', '#2c5f93'], ['#2a1030', '#8f3f78'], ['#1b1233', '#7a4a6a'], ['#0d2230', '#2f7a72'], ['#241238', '#6a4bb8']];
    const cada = [
      () => { for (let r = 5; r > 0; r--) { hexagono(g, w / 2, h * .5, w * .075 * r + w * .02, 0); g.fillStyle = ['#ffc27a', '#ff8fb8', '#b59bff', '#6a5bd0', '#3a2c80'][r - 1]; g.globalAlpha = .9; g.fill(); } g.globalAlpha = 1; for (let i = 0; i < 6; i++) { const a = i * PI / 3; hexagono(g, w / 2 + Math.cos(a) * w * .33, h * .5 + Math.sin(a) * w * .33, w * .045, 0); g.strokeStyle = '#e9e2ff'; g.lineWidth = w * .008; g.stroke(); } },
      () => { const c = [w / 2, h * .48], R = w * .36, v = Array.from({ length: 6 }, (_, i) => [c[0] + R * Math.cos(i * PI / 3 - PI / 2), c[1] + R * Math.sin(i * PI / 3 - PI / 2)]), n = Array.from({ length: 3 }, (_, i) => [c[0] + R * .56 * Math.cos(i * TAU / 3 - PI / 2), c[1] + R * .56 * Math.sin(i * TAU / 3 - PI / 2)]);
        const tri = (a, b, d, f) => { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...d); g.closePath(); g.fillStyle = f; g.fill(); g.strokeStyle = 'rgba(233,246,255,.85)'; g.lineWidth = w * .007; g.stroke(); };
        tri(n[0], n[1], n[2], '#7fd6ff'); const o = ['#4f9fd8', '#3a7fc0', '#5bb0e4']; for (let i = 0; i < 3; i++) { const a = n[i], b = n[(i + 1) % 3], m = v[(i * 2 + 1) % 6], x = v[i * 2], y = v[(i * 2 + 2) % 6]; tri(a, b, m, o[i]); tri(a, x, m, '#2f6aa8'); tri(b, y, m, '#285a92'); } },
      () => { g.fillStyle = '#ffb3d6'; const x = w / 2, y = h * .5, s = w * .3; g.beginPath(); g.arc(x, y - s * .78, s * .36, 0, TAU); g.fill(); g.beginPath(); g.moveTo(x - s * .2, y - s * .5); g.bezierCurveTo(x - s * .4, y - s * .35, x - s * 1.15, y - s * .3, x - s * 1.12, y - s * .02); g.bezierCurveTo(x - s * 1.1, y + s * .2, x - s * .6, y + s * .12, x - s * .52, y + s * .14); g.lineTo(x - s * .92, y + s * .98); g.lineTo(x - s * .22, y + s * .98); g.quadraticCurveTo(x, y + s * .5, x + s * .22, y + s * .98); g.lineTo(x + s * .92, y + s * .98); g.lineTo(x + s * .52, y + s * .14); g.bezierCurveTo(x + s * .6, y + s * .12, x + s * 1.1, y + s * .2, x + s * 1.12, y - s * .02); g.bezierCurveTo(x + s * 1.15, y - s * .3, x + s * .4, y - s * .35, x + s * .2, y - s * .5); g.closePath(); g.fill(); g.strokeStyle = 'rgba(255,226,240,.55)'; g.lineWidth = w * .006; for (let i = 1; i < 4; i++) { g.beginPath(); g.ellipse(x, y + s * 1.12, s * (1 + i * .28), s * (.12 + i * .05), 0, 0, TAU); g.stroke(); } },
      () => { const x = w / 2, y = h * .52, s = w * .26, f = '#f0c9a0'; g.fillStyle = '#ffcf8f'; g.beginPath(); g.arc(x, y - s * .7, s * 1.02, 0, TAU); g.globalAlpha = .25; g.fill(); g.globalAlpha = 1; g.fillStyle = f; g.beginPath(); g.moveTo(x - s * .5, y + s); g.lineTo(x - s * .36, y - s * .5); g.lineTo(x - s * .62, y - s * .72); g.lineTo(x - s * .62, y - s * 1.2); g.lineTo(x - s * .34, y - s * 1.2); g.lineTo(x - s * .34, y - s * 1.02); g.lineTo(x - s * .14, y - s * 1.02); g.lineTo(x - s * .14, y - s * 1.2); g.lineTo(x + s * .14, y - s * 1.2); g.lineTo(x + s * .14, y - s * 1.02); g.lineTo(x + s * .34, y - s * 1.02); g.lineTo(x + s * .34, y - s * 1.2); g.lineTo(x + s * .62, y - s * 1.2); g.lineTo(x + s * .62, y - s * .72); g.lineTo(x + s * .36, y - s * .5); g.lineTo(x + s * .5, y + s); g.closePath(); g.fill(); g.fillStyle = '#e0a878'; g.fillRect(x - s * .72, y + s, s * 1.44, s * .22); g.fillRect(x - s * .56, y - s * .66, s * 1.12, s * .1); },
      () => { const pal = ['#7fe0c8', '#4fb8a4', '#e9fff8', '#2f8f82', '#b8f0e0']; for (let i = 0; i < 5; i++) { g.save(); g.translate(w / 2, h * .74); g.rotate((i - 2) * .27); g.fillStyle = pal[i]; const cw = w * .26, ch = w * .4, r = w * .025; g.beginPath(); g.roundRect ? g.roundRect(-cw / 2, -ch - w * .12, cw, ch, r) : g.rect(-cw / 2, -ch - w * .12, cw, ch); g.fill(); g.strokeStyle = '#0d2230'; g.lineWidth = w * .008; g.stroke(); g.fillStyle = '#0d2230'; hexagono(g, 0, -ch / 2 - w * .12, w * .05); g.fill(); g.restore(); } },
      () => { const u = w * .085, ox = w / 2, oy = h * .66, iso = (x, y, z) => [ox + (x - z) * u * .87, oy + (x + z) * u * .5 - y * u], cubo = (x, y, z, c) => { const f = (p, k) => { g.beginPath(); p.forEach(q => g.lineTo(...iso(...q))); g.closePath(); g.fillStyle = k; g.fill(); }; f([[x, y + 1, z], [x + 1, y + 1, z], [x + 1, y + 1, z + 1], [x, y + 1, z + 1]], c[0]); f([[x, y, z + 1], [x + 1, y, z + 1], [x + 1, y + 1, z + 1], [x, y + 1, z + 1]], c[1]); f([[x + 1, y, z], [x + 1, y, z + 1], [x + 1, y + 1, z + 1], [x + 1, y + 1, z]], c[2]); };
        const A = ['#f1ecff', '#b9a6ff', '#8d73e0'], B = ['#7fd6ff', '#4fa8dc', '#3a86bc'], al = [[3, 2, 1], [2, 4, 1], [1, 1, 2]]; for (let x = 0; x < 3; x++) for (let z = 0; z < 3; z++) for (let y = 0; y < al[z][x]; y++) cubo(x - 1.5, y, z - 1.5, y === al[z][x] - 1 && y > 1 ? B : A); },
    ];
    cada.forEach((f, i) => { const x = (i % 3) * w, y = (i / 3 | 0) * h; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); const q = g.createLinearGradient(0, 0, w * .4, h); q.addColorStop(0, F[i][0]); q.addColorStop(1, F[i][1]); g.fillStyle = q; g.fillRect(0, 0, w, h); const a = azar(i + 5); g.fillStyle = 'rgba(255,255,255,.5)'; for (let n = 0; n < 40; n++) { const s = w * .004 * (1 + a() * 1.5); g.fillRect(a() * w, a() * h, s, s); } f(); g.strokeStyle = 'rgba(233,226,255,.35)'; g.lineWidth = w * .008; g.strokeRect(w * .05, w * .05, w - w * .1, h - w * .1); g.restore(); });
  });
}
function* juegos(t, K, r, H, px) {
  t.en(r.cx, 0, r.cz - .4, 0, () => {
    mesaDeJuego(t, K);
    for (const [x, z, ry] of [[-.46, -.98, PI + .1], [.46, -.98, PI - .14], [-.46, .98, .07], [.46, .98, -.12]]) t.en(x, 0, z, ry, () => silla(t, K));
    // lámpara colgada sobre la partida
    t.torno(K.oscuro, [[.025, .24], [.07, .235], [.17, .19], [.28, .1], [.36, 0], [.35, 0], [.27, .09], [.16, .175], [.025, .215]], 0, 1.98, 0, { n: 48 }).aro(K.laton, .357, .007, 0, 1.98, 0, { n: 64 });
    t.pon(K.luzCalida, new THREE.CircleGeometry(.31, 40), { y: 2.035, rx: PI / 2 }).cil(K.oscuro, .006, .006, H - 2.21, 0, 2.21, 0, { n: 6 }).cil(K.metal, .06, .06, .025, 0, H - .06, 0);
  });
  yield;
  const tapete = lienzo(1024, 624, (g, w, h) => {
    g.fillStyle = '#33205f'; g.fillRect(0, 0, w, h); const a = azar(2); for (let i = 0; i < 9000; i++) { g.fillStyle = a() < .5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.09)'; g.fillRect(a() * w, a() * h, 2, 2); }
    g.strokeStyle = 'rgba(181,155,255,.16)'; g.lineWidth = 2; const s = 46; for (let j = -1; j < 10; j++) for (let i = -1; i < 14; i++) { hexagono(g, i * s * 1.732 + (j & 1) * s * .866, j * s * 1.5, s - 3); g.stroke(); }
    g.strokeStyle = 'rgba(240,206,150,.55)'; g.lineWidth = 3; g.strokeRect(26, 26, w - 52, h - 52);
  });
  t.lamina(new THREE.MeshStandardMaterial({ map: tapete, roughness: 1 }), 1.7, 1.0, { x: r.cx, y: .7175, z: r.cz - .4, rx: -PI / 2 });
  yield;
  // alfombra
  const alfombra = lienzo(1024, 768, (g, w, h) => {
    g.fillStyle = '#241845'; g.fillRect(0, 0, w, h); g.fillStyle = '#2d1f56'; g.fillRect(34, 34, w - 68, h - 68); g.lineWidth = 8; g.strokeStyle = '#7a5cc0'; g.strokeRect(58, 58, w - 116, h - 116); g.lineWidth = 3; g.strokeStyle = '#d9a86c'; g.strokeRect(76, 76, w - 152, h - 152);
    g.save(); g.beginPath(); g.rect(84, 84, w - 168, h - 168); g.clip(); const s = 58; for (let j = 0; j < 11; j++) for (let i = 0; i < 12; i++) { hexagono(g, i * s * 1.732 + (j & 1) * s * .866, j * s * 1.5, s * .86); g.fillStyle = ['#33246a', '#3d2a78', '#2a1c52'][(i * 2 + j * 5) % 3]; g.fill(); } g.restore();
    const a = azar(8); for (let i = 0; i < 12000; i++) { g.fillStyle = a() < .5 ? 'rgba(255,240,255,.03)' : 'rgba(0,0,0,.08)'; g.fillRect(a() * w, a() * h, 2, 3); }
  });
  t.lamina(new THREE.MeshStandardMaterial({ map: alfombra, roughness: 1 }), 4.3, 3.225, { x: r.cx, y: .009, z: r.cz - .4, rx: -PI / 2 });
  yield;
  // aparador a babor, banco a estribor y tres láminas en cada pared
  t.en(r.x0 + .27, 0, r.cz - .1, PI / 2, () => {
    aparador(t, K); const y = .697;
    [['#6a4bb8', .3, .075, 0], ['#c0587f', .29, .06, .12], ['#2f7a72', .27, .07, -.09], ['#d9a35b', .2, .05, .3]].reduce((h, [c, s, a, ry]) => { t.caja(K.piezas, s, a, s, -.72, h, 0, { r: .006, ry, c }); t.caja(K.piezas, s * .7, .002, s * .7, -.72, h + a, 0, { r: 0, ry, c: '#efe6ff' }); return h + a + .002; }, y);
    t.caja(K.nogal, .1, .24, .1, .1, y, 0, { r: .008 }).caja(K.nogal, .13, .02, .16, .1, y, .11, { r: .006 }).caja(K.oscuro, .07, .05, .012, .1, y + .02, .05, { r: .004 });
    t.pon(K.piezas, new THREE.IcosahedronGeometry(.075), { x: .38, y: y + .062, z: .02, rx: .4, ry: .5, c: '#8d63d6' });
    t.en(.86, y, 0, 0, () => planta(t, K, { r: .1, alto: .17, hojas: 15, largo: .36, semilla: 4 }));
  });
  t.en(r.x1 - .3, 0, r.cz - .1, -PI / 2, () => banco(t, K));
  yield;
  const mapa = laminasJuegos(px), arte = new THREE.MeshStandardMaterial({ map: mapa, emissiveMap: mapa, emissive: 0xffffff, emissiveIntensity: .22, roughness: .7 });
  for (const [x, ry, n] of [[r.x0 + .016, PI / 2, 0], [r.x1 - .016, -PI / 2, 3]]) for (let i = 0; i < 3; i++) t.en(x, 1.68, r.cz - .1 + (i - 1) * 1.02, ry, () => {
    t.caja(K.oscuro, .74, 1.07, .03, 0, -.535, 0, { r: .008 }); const k = (n + (ry > 0 ? 2 - i : i)) % 6, u = (k % 3) / 3, v = k < 3 ? .5 : 0;
    t.lamina(arte, .67, 1.0, { z: .0175, uv: [u + .001, v + .001, u + .332, v + .499] });
  });
  yield;
  // letrero de neón sobre las Kallax
  const neon = lienzo(1024, 200, (g, w, h) => {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 118px Orbitron, "Exo 2", sans-serif'; g.lineJoin = 'round';
    for (const [b, c, l] of [[44, '#ff5fc8', 7], [20, '#ff8fd8', 6], [0, '#fff0fb', 3]]) { g.shadowColor = '#ff5fc8'; g.shadowBlur = b; g.strokeStyle = c; g.lineWidth = l; g.strokeText('TE TOCA', w / 2, h / 2 + 4); }
  }, { letras: true });
  t.lamina(new THREE.MeshBasicMaterial({ map: neon, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 1.9, .371, { x: r.cx, y: 2.36, z: r.z1 - .03, ry: PI });
  return { obstaculos: [[r.cx - .75, r.cz - 1.62, r.cx + .75, r.cz - 1.14], [r.cx - .75, r.cz + .34, r.cx + .75, r.cz + .82], [r.x0, r.cz - 1.25, r.x0 + .53, r.cz + 1.05], [r.x1 - .57, r.cz - 1.36, r.x1, r.cz + 1.16]], luz: { x: r.cx, y: 1.86, z: r.cz - .4, color: 0xffcf9a, fuerza: 6 } };
}

/* ---------- biblioteca ---------- */
function sillon(t, K) {   // de frente a −z
  t.torno(K.laton, [[0, 0], [.27, 0], [.275, .012], [.25, .024], [.035, .035], [.032, .2], [0, .2]], 0, 0, 0);
  t.caja(K.nogal, .8, .1, .76, 0, .19, .02, { r: .045 });
  t.caja(K.tela, .6, .17, .66, 0, .29, -.03, { r: .07 });
  for (const s of [-1, 1]) t.caja(K.tela, .14, .36, .74, s * .37, .24, .0, { r: .065, rz: -s * .05 });
  t.caja(K.tela, .78, .74, .17, 0, .32, .35, { r: .08, rx: .2 }).caja(K.cuero, .46, .2, .1, 0, .86, .36, { r: .045, rx: .2 });
}
function estanteria(t, K, L) {   // la espalda hacia −z; L de ancho
  const h = 2.5, f = .38, n = 4, w = L / n, a = azar(21), tonos = ['#5b3f8f', '#7a5cc0', '#3b3570', '#8a4a6a', '#b0708a', '#c9955c', '#2f6a72', '#4a5fa0', '#d8cdf2', '#6b4a5e'];
  t.caja(K.nogal, L, .05, f, 0, h - .05, 0, { r: .012 }).caja(K.nogal, L, .08, f - .03, 0, 0, -.01, { r: .01 }).caja(K.madera, L - .02, h - .06, .02, 0, .03, -f / 2 + .012, { r: 0 });
  for (let i = 0; i <= n; i++) t.caja(K.nogal, .045, h - .02, f, -L / 2 + .0225 + i * (L - .045) / n, 0, 0, { r: .012 });
  const baldas = [.62, 1.06, 1.5, 1.94];
  for (const y of baldas) { t.caja(K.nogal, L - .06, .03, f - .02, 0, y, .004, { r: .006 }); t.caja(K.luzTenue, L - .12, .009, .012, 0, y - .01, f / 2 - .02, { r: 0 }); }
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const x = -L / 2 + (i + .5) * w + s * (w / 4 - .008); t.caja(K.nogal, w / 2 - .045, .5, .02, x, .09, f / 2 - .012, { r: .01 }).cil(K.laton, .011, .011, .02, x - s * (w / 4 - .07), .33, f / 2 + .002, { n: 12, rx: PI / 2 }); }
  // cuadernos de a bordo y archivadores, sin título: los libros de verdad están enfrente
  const cuadernos = (x0, x1, y) => { let x = x0; const alto = .27 + a() * .05; while (x < x1 - .03) { const g = .018 + a() * .032, hh = alto * (.78 + a() * .24), d = .19 + a() * .06, tumba = a() < .06; if (tumba && x + .12 < x1) { const lote = 2 + (a() * 3 | 0); let yy = y; for (let k = 0; k < lote; k++) { const e = .02 + a() * .02; t.caja(K.piezas, .2, e, .15, x + .11, yy, .02, { r: .003, ry: (a() - .5) * .3, c: tonos[a() * tonos.length | 0] }); yy += e; } x += .24; continue; } const c = tonos[a() * tonos.length | 0]; t.caja(K.piezas, g, hh, d, x + g / 2, y, .1 - d / 2, { r: .003, c }); if (a() < .5) t.caja(K.piezas, g + .001, .008, .002, x + g / 2, y + hh * .8, .1005, { r: 0, c: '#e9c98f' }); x += g + .0015 + (a() < .05 ? .03 : 0); } };
  const bal = k => baldas[k] + .03, izq = i => -L / 2 + i * w + .04, der = i => izq(i) + w - .08;
  const sueltas = new Set(['1-1', '1-2', '2-0', '2-3', '0-1', '3-2']);
  for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) {
    const x0 = izq(i), x1 = der(i);
    if (!sueltas.has(k + '-' + i)) cuadernos(x0, x0 + (x1 - x0) * (.72 + a() * .28), bal(k));
    else if (k === 0) { cuadernos(x0, x0 + .5, bal(k)); taza(t, K, x0 + .68, bal(k), .06, '#c9955c'); t.caja(K.piezas, .26, .16, .2, x1 - .2, bal(k), .02, { r: .01, c: '#3b3570' }).caja(K.laton, .06, .03, .006, x1 - .2, bal(k) + .07, .124, { r: .003 }); }
    else if (k === 3) { cuadernos(x0, x0 + .45, bal(k)); t.en(x1 - .22, bal(k), .04, 0, () => planta(t, K, { r: .08, alto: .13, hojas: 14, largo: .3, semilla: 12 })); }
    else if (k === 2) { cuadernos(i ? x0 + .55 : x0, i ? x1 : x1 - .55, bal(k)); t.en(i ? x0 + .25 : x1 - .25, bal(k), .04, i ? .5 : -.5, () => maquetaNave(t, K)); }
  }
  return { globos: [0, 1, 2, 3, 4, 5, 6].map(i => ({ x: izq(1) + .16 + i * ((der(2) - izq(1) - .32) / 6), y: bal(1), z: .05 })) };
}
/** La Malkevnia en miniatura, en su peana. */
function maquetaNave(t, K) {
  t.cil(K.nogal, .07, .08, .02, 0, 0, 0).cil(K.laton, .004, .004, .12, 0, .02, 0, { n: 8 });
  t.pon(K.metal, new THREE.CapsuleGeometry(.028, .2, 6, 16), { y: .17, rz: PI / 2 }).pon(K.oscuro, new THREE.ConeGeometry(.026, .08, 16), { x: .165, y: .17, rz: -PI / 2 });
  t.pon(K.laton, new THREE.TorusGeometry(.075, .006, 8, 40), { x: -.02, y: .17, ry: PI / 2 });
  for (const s of [-1, 1]) t.caja(K.metal, .1, .008, .05, -.07, .166, s * .045, { r: .003 }).cil(K.luz, .009, .011, .012, -.135, .164, s * .05, { n: 10, rz: PI / 2 });
}
/** Las siete paradas de la ruta, como globos de estantería: una franja de la textura por mundo. */
function globos(t, K, sitios) {
  const M7 = [['#16406b', '#3fa0d8', '#e6f4ff', '#2f7a72'], ['#1f5a3a', '#4fae6a', '#cfe8b0', '#2c6fa0'], ['#5a1a14', '#d0522c', '#ffb36b', '#2a0d10'], ['#6fa8d0', '#d8f0ff', '#ffffff', '#4a7fb0'], ['#5a2f7a', '#e79bd8', '#ffe0a8', '#8d63d6'], ['#7a5a2f', '#e0b878', '#fff0d0', '#a87f48'], ['#0c0f2a', '#2a2f7a', '#7fe0ff', '#141a4a']];
  const mapa = lienzo(256, 512, (g, W, H) => { const h = H / 7, a = azar(31); M7.forEach((c, i) => { const y0 = i * h; g.fillStyle = c[0]; g.fillRect(0, y0, W, h); for (let n = 0; n < 60; n++) { g.fillStyle = c[1 + (a() * 3 | 0)]; g.globalAlpha = .25 + a() * .5; const y = y0 + a() * h, l = 14 + a() * 80, x = a() * W, e = i === 4 || i === 5 ? 2 + a() * 5 : 3 + a() * 9; for (const o of [0, -W]) { g.beginPath(); g.ellipse(x + o, Math.min(y0 + h - e, Math.max(y0 + e, y)), l * (i === 4 || i === 5 ? 1.6 : .45), e, 0, 0, TAU); g.fill(); } } g.globalAlpha = 1; }); });
  const mat = new THREE.MeshStandardMaterial({ map: mapa, roughness: .55, metalness: 0 });
  sitios.forEach((p, i) => {
    const r = [.085, .08, .07, .078, .098, .088, .074][i], g = new THREE.SphereGeometry(r, 28, 18), uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (i + 1) / 7 + .008 + uv.getY(k) * (1 / 7 - .016));
    t.torno(K.laton, [[0, 0], [.045, 0], [.047, .008], [.012, .016], [.006, .03], [.006, .05], [0, .05]], p.x, p.y, p.z, { n: 24 });
    t.pon(mat, g, { x: p.x, y: p.y + .05 + r, z: p.z, ry: i, rz: .3 }).pon(K.laton, new THREE.TorusGeometry(r + .009, .0028, 6, 36, PI * 1.15), { x: p.x, y: p.y + .05 + r, z: p.z, rz: -PI / 2 + .1 });
    if (i === 5) t.pon(K.piezas, new THREE.RingGeometry(r * 1.25, r * 1.6, 40), { x: p.x, y: p.y + .05 + r, z: p.z, rx: -PI / 2 + .35, ry: .2, c: '#ffe6b8' });
  });
}
/** Globo celeste de pie, con las constelaciones por fuera. */
function globoCeleste(t, K) {
  const mapa = lienzo(1024, 512, (g, w, h) => {
    const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#1a1246'); q.addColorStop(.5, '#2a1c66'); q.addColorStop(1, '#141038'); g.fillStyle = q; g.fillRect(0, 0, w, h); const a = azar(17);
    g.strokeStyle = 'rgba(217,168,108,.35)'; g.lineWidth = 1.5; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(i * w / 12, 0); g.lineTo(i * w / 12, h); g.stroke(); } for (let j = 1; j < 6; j++) { g.beginPath(); g.moveTo(0, j * h / 6); g.lineTo(w, j * h / 6); g.stroke(); }
    for (let i = 0; i < 500; i++) { g.fillStyle = a() < .2 ? '#ffd9a0' : '#e9e2ff'; g.globalAlpha = .3 + a() * .7; const s = a() < .08 ? 3 : 1.5; g.fillRect(a() * w, a() * h, s, s); } g.globalAlpha = 1;
    for (let c = 0; c < 15; c++) { let x = 60 + (c % 5) * 195 + a() * 60, y = 90 + (c / 5 | 0) * 125 + a() * 50; g.strokeStyle = 'rgba(255,217,160,.75)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); const pts = [[x, y]]; for (let n = 0; n < 4 + a() * 3; n++) { x += (a() - .35) * 70; y += (a() - .5) * 70; pts.push([x, y]); g.lineTo(x, y); } g.stroke(); g.fillStyle = '#fff4dc'; for (const p of pts) { g.beginPath(); g.arc(p[0], p[1], 3.4, 0, TAU); g.fill(); } }
  });
  t.pon(new THREE.MeshStandardMaterial({ map: mapa, emissiveMap: mapa, emissive: 0xffffff, emissiveIntensity: .3, roughness: .5 }), new THREE.SphereGeometry(.33, 48, 32), { y: .98, rz: .41 });
  t.pon(K.laton, new THREE.TorusGeometry(.36, .009, 10, 72), { y: .98 }).aro(K.laton, .375, .012, 0, .98, 0, { n: 72 }).aro(K.nogal, .4, .022, 0, .975, 0, { n: 64 });
  for (let i = 0; i < 4; i++) { const g = i * PI / 2 + PI / 4; t.tubo(K.nogal, [[Math.cos(g) * .4, .965, Math.sin(g) * .4], [Math.cos(g) * .36, .7, Math.sin(g) * .36], [Math.cos(g) * .2, .38, Math.sin(g) * .2], [Math.cos(g) * .34, 0, Math.sin(g) * .34]], .019, { n: 20 }); }
  t.cil(K.nogal, .2, .2, .025, 0, .36, 0, { n: 32 }).aro(K.laton, .2, .005, 0, .387, 0);
}
function* biblioteca(t, K, r) {
  let g7 = null; const L = 5.2;
  t.en(r.x1 - .2, 0, r.cz - .3, -PI / 2, () => {
    g7 = estanteria(t, K, L); globos(t, K, g7.globos);
    // escalera de mano, con su barra
    t.cil(K.laton, .011, .011, L - .1, 0, 2.3, .235, { n: 10, rz: PI / 2 }).en(-1.55, 0, 0, 0, () => { for (const s of [-1, 1]) t.caja(K.nogal, .03, 2.42, .05, s * .2, -.01, .42, { r: .008, rx: -.155 }); for (let i = 0; i < 7; i++) t.caja(K.nogal, .4, .025, .07, 0, .27 + i * .3, .565 - i * .0465, { r: .008 }); });
  });
  yield;
  // rincón de lectura junto al mirador
  const sx = r.cx + .8, sz = r.z1 - 1.4;
  const alfombra = lienzo(768, 768, (g, w) => {
    const c = w / 2; g.clearRect(0, 0, w, w); const disco = (k, f) => { g.beginPath(); g.arc(c, c, k * c, 0, TAU); g.fillStyle = f; g.fill(); }, aro = (k, f, l) => { g.beginPath(); g.arc(c, c, k * c, 0, TAU); g.strokeStyle = f; g.lineWidth = l; g.stroke(); };
    disco(.995, '#2a1a3a'); disco(.93, '#4a2a4a'); aro(.86, '#d9a86c', 5); aro(.82, '#8a4a6a', 10); disco(.76, '#372250');
    for (let i = 0; i < 16; i++) { const a = i * TAU / 16, k = i % 4 === 0 ? .7 : i % 2 ? .4 : .56; g.beginPath(); g.moveTo(c + Math.cos(a) * k * c, c + Math.sin(a) * k * c); g.lineTo(c + Math.cos(a + .2) * .16 * c, c + Math.sin(a + .2) * .16 * c); g.lineTo(c + Math.cos(a - .2) * .16 * c, c + Math.sin(a - .2) * .16 * c); g.closePath(); g.fillStyle = i % 4 === 0 ? '#e0b47c' : i % 2 ? '#6a4a9a' : '#b0708a'; g.fill(); }
    disco(.13, '#4a2a4a'); aro(.13, '#e0b47c', 4); const a = azar(5); for (let i = 0; i < 9000; i++) { g.fillStyle = a() < .5 ? 'rgba(255,240,230,.035)' : 'rgba(0,0,0,.08)'; g.fillRect(a() * w, a() * w, 2, 3); }
  });
  t.pon(new THREE.MeshStandardMaterial({ map: alfombra, roughness: 1 }), new THREE.CircleGeometry(1.45, 64), { x: sx - .35, y: .009, z: sz - .15, rx: -PI / 2 });
  yield;
  t.en(sx, 0, sz, PI + .42, () => sillon(t, K));
  t.torno(K.tela, [[0, .4], [.2, .4], [.245, .375], [.26, .32], [.26, .2], [.24, .16], [0, .16]], sx - .62, 0, sz + .62, { n: 32 }).cil(K.nogal, .2, .17, .16, sx - .62, 0, sz + .62, { n: 24 });
  t.en(sx - .86, 0, sz - .28, 0, () => { t.torno(K.nogal, [[0, .52], [.23, .52], [.24, .53], [.24, .545], [.23, .555], [0, .555]], 0, 0, 0).cil(K.laton, .014, .014, .5, 0, .02, 0, { n: 12 }).torno(K.laton, [[0, 0], [.15, 0], [.15, .012], [.02, .025], [0, .025]], 0, 0, 0); libroAbierto(t, K, -.03, .556, .04, .5); taza(t, K, .13, .556, -.09, '#d9a35b'); });
  t.en(sx + .78, 0, sz + .5, 0, () => lamparaArco(t, K, -.62, -.42, 1.95));
  yield;
  t.en(r.cx - 1.75, 0, r.z1 - 1.75, .4, () => globoCeleste(t, K));
  t.en(r.x1 - .55, 0, r.z1 - .5, 0, () => planta(t, K, { r: .2, alto: .4, hojas: 19, largo: .95, semilla: 9 }));
  return {
    obstaculos: [[sx - 1.1, sz - .52, sx - .62, sz - .04], [r.cx - 2.15, r.z1 - 2.15, r.cx - 1.35, r.z1 - 1.35], [r.x1 - .8, r.z1 - .75, r.x1 - .3, r.z1 - .25]],
    luz: { x: sx + .16, y: 1.5, z: sz + .08, color: 0xffc490, fuerza: 5 },
  };
}

/* ---------- ordenador de a bordo ---------- */
function sillaMando(t, K, alta = false) {   // mira hacia −z
  t.torno(K.metal, [[0, 0], [.3, 0], [.31, .012], [.29, .03], [.06, .055], [.045, .08], [.045, .34], [0, .34]], 0, 0, 0).aro(K.luz, .285, .006, 0, .034, 0, { n: 56 });
  t.caja(K.oscuro, .62, .08, .6, 0, .33, .0, { r: .035 }).caja(K.tela, .56, .12, .56, 0, .39, -.01, { r: .055 });
  const h = alta ? .82 : .62;
  t.caja(K.oscuro, .6, h + .04, .07, 0, .42, .33, { r: .034, rx: .16 }).caja(K.tela, .52, h - .06, .1, 0, .47, .285, { r: .048, rx: .16 });
  if (alta) t.caja(K.cuero, .34, .17, .11, 0, .42 + h - .1, .36, { r: .05, rx: .1 }).caja(K.laton, .604, .012, .074, 0, .62, .3, { r: .004, rx: .16 });
  for (const s of [-1, 1]) {
    t.caja(K.metal, .04, .26, .08, s * .335, .4, .08, { r: .015 }).caja(K.oscuro, .11, .05, .46, s * .345, .64, .0, { r: .022 });
    if (alta) t.caja(K.luzFria, .06, .004, .13, s * .345, .689, -.12, { r: 0 }).caja(K.luz, .06, .004, .04, s * .345, .689, .02, { r: 0 });
  }
}
function esquemaNave(M, px) {
  const S = M.tile || 1.5, salas = Object.values(M.rooms || {}), G = M.grid || [];
  return lienzo(px, px / 2, (g, w, h) => {
    g.fillStyle = '#04140f'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(106,255,200,.07)'; g.lineWidth = 1; for (let x = 0; x < w; x += w / 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += w / 48) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    const k = w * .8 / (45 * S), ox = w * .1, oy = h * .53 - 8 * S * k, X = v => ox + v * k, Y = v => oy + v * k, c = '#6affc8';
    g.shadowColor = c; g.shadowBlur = w * .006; g.strokeStyle = c; g.lineWidth = w * .003;
    g.beginPath(); g.moveTo(X(-1.5), Y(1)); g.lineTo(X(63), Y(-1.2)); g.quadraticCurveTo(X(76), Y(12), X(63), Y(25.2)); g.lineTo(X(-1.5), Y(23)); g.closePath(); g.stroke();
    for (const z of [5, 12, 19]) { g.beginPath(); g.moveTo(X(-1.5), Y(z - 2)); g.lineTo(X(-5.5), Y(z - 2.6)); g.lineTo(X(-5.5), Y(z + 2.6)); g.lineTo(X(-1.5), Y(z + 2)); g.stroke(); }
    g.lineWidth = w * .0018; for (const r of salas) { g.fillStyle = 'rgba(106,255,200,.06)'; g.fillRect(X(r.x0), Y(r.z0), (r.x1 - r.x0) * k, (r.z1 - r.z0) * k); g.strokeRect(X(r.x0), Y(r.z0), (r.x1 - r.x0) * k, (r.z1 - r.z0) * k); }
    g.fillStyle = '#ffc27a'; g.shadowColor = '#ffc27a'; for (let z = 0; z < G.length; z++) for (let x = 0; x < G[z].length; x++) if (G[z][x] === 4) g.fillRect(X(x * S), Y(z * S), S * k, S * k * .9);
    g.shadowColor = c; g.fillStyle = '#d8fff0'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const corto = { pasillo: 'PASILLO', maquinas: 'MÁQUINAS', recreativa: 'RECREATIVA', proyeccion: 'CINE', bitacora: 'BITÁCORA', juegos: 'JUEGOS', biblioteca: 'BIBLIOTECA', ordenador: 'ORDENADOR', camarote: 'CAMAROTE', esclusa: 'ESCLUSA', puente: 'PUENTE' };
    for (const r of salas) { g.font = `600 ${w * .0125}px "JetBrains Mono", monospace`; g.fillText(corto[r.id] || r.name || r.id, X((r.x0 + r.x1) / 2), Y((r.z0 + r.z1) / 2)); }
    g.textAlign = 'left'; g.fillStyle = c; g.font = `700 ${w * .03}px Orbitron, sans-serif`; g.fillText('LA MALKEVNIA', w * .05, h * .1); g.textAlign = 'right'; g.font = `500 ${w * .014}px "JetBrains Mono", monospace`; g.fillText(`CUBIERTA 1 · ${(45 * S).toLocaleString('es-ES')} × ${(16 * S).toLocaleString('es-ES')} M`, w * .95, h * .1);
    g.textAlign = 'left'; g.fillText('POPA', w * .05, h * .93); g.textAlign = 'right'; g.fillText('PROA', w * .95, h * .93);
  }, { letras: true });
}
function rutaMundos(px) {
  return lienzo(px, px / 2, (g, w, h) => {
    g.fillStyle = '#05101a'; g.fillRect(0, 0, w, h); const a = azar(77); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(200,230,255,${.15 + a() * .5})`; const s = w * (a() < .1 ? .003 : .0014); g.fillRect(a() * w, a() * h, s, s); }
    const P = [['Thalassa', .1, .62, '#3fa0d8'], ['Verdalia', .235, .4, '#4fae6a'], ['Brasa Menor', .37, .66, '#e06a3c'], ['Gélida', .505, .38, '#d8f0ff'], ['Opalia', .64, .64, '#e79bd8'], ['Izaro', .77, .4, '#e0b878'], ['El Abismo', .9, .62, '#5a63d8']];
    g.strokeStyle = 'rgba(127,214,255,.7)'; g.lineWidth = w * .0025; g.setLineDash([w * .008, w * .008]); g.beginPath(); P.forEach((p, i) => { if (!i) g.moveTo(p[1] * w, p[2] * h); else { const q = P[i - 1], m = (p[1] + q[1]) / 2 * w; g.bezierCurveTo(m, q[2] * h, m, p[2] * h, p[1] * w, p[2] * h); } }); g.stroke(); g.setLineDash([]);
    P.forEach(([n, x, y, c], i) => { const X = x * w, Y = y * h, r = w * .024; const q = g.createRadialGradient(X - r * .35, Y - r * .35, r * .1, X, Y, r); q.addColorStop(0, '#fff'); q.addColorStop(.25, c); q.addColorStop(1, '#0a0f24'); g.shadowColor = c; g.shadowBlur = w * .02; g.fillStyle = q; g.beginPath(); g.arc(X, Y, r, 0, TAU); g.fill(); g.shadowBlur = 0; if (i === 5) { g.strokeStyle = '#ffe6b8'; g.lineWidth = w * .003; g.beginPath(); g.ellipse(X, Y, r * 1.75, r * .45, -.3, 0, TAU); g.stroke(); } g.fillStyle = '#d8f0ff'; g.textAlign = 'center'; g.font = `600 ${w * .0145}px "JetBrains Mono", monospace`; g.fillText(n, X, Y + (i % 2 ? -1 : 1) * r * 2 + (i % 2 ? 0 : w * .008)); });
    g.textAlign = 'left'; g.fillStyle = '#7fd6ff'; g.font = `700 ${w * .028}px Orbitron, sans-serif`; g.fillText('LA HOJA CONOCIDA', w * .05, h * .15); g.textAlign = 'right'; g.font = `500 ${w * .014}px "JetBrains Mono", monospace`; g.fillText('SIETE DESTINOS DEL ATLAS', w * .95, h * .145);
  }, { letras: true });
}
function ordenador(t, K, r, M, px) {
  t.en(r.cx, 0, r.cz + .3, 0, () => {   // el capitán se sienta en −z y la pantalla está en +z
    t.caja(K.nogal, 2.44, .05, .84, 0, .74, 0, { r: .02 }).caja(K.luz, 2.36, .008, .012, 0, .732, -.412, { r: 0 }).caja(K.oscuro, 2.2, .5, .04, 0, .22, .3, { r: .012 });
    for (const s of [-1, 1]) t.caja(K.metal, .07, .74, .74, s * 1.13, 0, .02, { r: .02 }).caja(K.laton, .074, .012, .744, s * 1.13, .6, .02, { r: .004 });
    for (let i = -4; i <= 4; i++) t.caja(K.luzTenue, .05, .008, .006, i * .2, .46, .278, { r: 0 });
    t.caja(K.oscuro, .5, .05, .26, 0, .79, .3, { r: .015 }).caja(K.metal, .16, .12, .07, 0, .8, .34, { r: .012 });         // pie de la pantalla
    t.caja(K.oscuro, .74, .022, .25, 0, .792, -.2, { r: .008, rx: .07 }); const a = azar(3);
    for (let f = 0; f < 5; f++) for (let i = 0; i < 15; i++) { if (f === 4 && i > 3 && i < 11) { if (i === 4) t.caja(K.piezas, .3, .008, .036, 0, .814 - f * .0032 + .006, -.29, { r: .002, c: '#8d7fc0' }); continue; } t.caja(K.piezas, .039, .008, .036, (i - 7) * .046, .814 + (4 - f) * .0032 - .004, -.115 - f * .044 + .004, { r: .0015, c: a() < .06 ? '#6affc8' : f === 0 || i === 0 || i === 14 ? '#4b4180' : '#6d62a4' }); }
    taza(t, K, .62, .79, -.16, '#6affc8'); t.caja(K.piezas, .2, .022, .28, .92, .79, -.12, { r: .004, ry: .12, c: '#5b3f8f' }).caja(K.piezas, .19, .018, .27, .92, .812, -.12, { r: .004, ry: -.04, c: '#c9955c' }).cil(K.laton, .004, .004, .15, .92, .834, -.12, { n: 8, rx: PI / 2, ry: .4 });
    t.en(-.93, .79, -.08, 0, () => planta(t, K, { r: .07, alto: .11, hojas: 12, largo: .22, semilla: 15 }));
  });
  t.en(r.cx, 0, r.cz - .78, PI, () => sillaMando(t, K));
  // dos paneles grandes: el esquema de la nave y la ruta de los siete mundos
  for (const [x, ry, tex] of [[r.x0 + .02, PI / 2, rutaMundos(px)], [r.x1 - .02, -PI / 2, esquemaNave(M, px)]]) t.en(x, 1.62, r.cz - .2, ry, () => {
    t.caja(K.oscuro, 3.3, 1.7, .04, 0, -.85, 0, { r: .015 }).caja(K.metal, 3.36, .03, .06, 0, .85, 0, { r: .01 }).caja(K.metal, 3.36, .03, .06, 0, -.88, 0, { r: .01 });
    t.lamina(new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: 0xd0d0d0 }), 3.2, 1.6, { z: .0225 });
  });
  return { obstaculos: [] };
}

/* ---------- bitácora y puente ---------- */
function bitacora(t, K, r) {
  t.en(r.cx, 0, r.z0 + 1, 0, () => {   // el escritorio, de espaldas a la pared −z
    t.caja(K.nogal, 2.6, .055, .9, 0, .74, 0, { r: .02 });
    for (const s of [-1, 1]) { t.caja(K.madera, .5, .62, .78, s * 1.0, .1, 0, { r: .015 }); for (let i = 0; i < 3; i++) t.caja(K.nogal, .44, .175, .016, s * 1.0, .125 + i * .197, .393, { r: .008 }).cil(K.laton, .01, .01, .02, s * 1.0, .205 + i * .197, .408, { n: 10, rx: PI / 2 }); for (const z of [-1, 1]) for (const x of [-1, 1]) t.cil(K.laton, .014, .01, .1, s * 1.0 + x * .2, 0, z * .32, { n: 10 }); }
    t.caja(K.madera, 1.52, .3, .02, 0, .44, -.36, { r: .006 });
    libroAbierto(t, K, -.1, .796, .16, -.06); t.cil(K.laton, .005, .003, .16, .16, .803, .2, { n: 8, rz: PI / 2, ry: .5 }); taza(t, K, .5, .795, .05, '#ffc27a');
    for (let i = 0; i < 4; i++) t.caja(K.piezas, .2 - i * .012, .03, .27 - i * .014, -.78, .795 + i * .031, -.05, { r: .004, ry: (i * 1.7 % 1 - .5) * .3, c: ['#5b3f8f', '#8a4a6a', '#c9955c', '#3b3570'][i] });
    // flexo
    t.cil(K.laton, .09, .095, .018, .95, .795, -.12, { n: 28 }).tubo(K.laton, [[.95, .81, -.12], [.95, 1.08, -.17], [.86, 1.24, -.1], [.74, 1.2, .0]], .008, { n: 24 }).torno(K.oscuro, [[.01, .1], [.04, .09], [.085, .03], [.095, 0], [.09, 0], [.035, .08], [.01, .09]], .72, 1.1, .02, { n: 28 }).pon(K.luzCalida, new THREE.CircleGeometry(.085, 24), { x: .72, y: 1.115, z: .02, rx: PI / 2 });
  });
  t.en(r.cx, 0, r.z0 + 1.95, .18, () => silla(t, K));
  return { obstaculos: [], luz: { x: r.cx + .72, y: 1.02, z: r.z0 + 1.05, color: 0xffc27a, fuerza: 2.2 } };
}
function puente(t, K, r) { t.en(r.cx + 1.2, 0, r.cz, -PI / 2, () => sillaMando(t, K, true)); return { obstaculos: [] }; }

/* ---------- montaje ---------- */
/** Pone los muebles, por tandas; cada sala se estrena entera. */
export const amueblar = opciones => porTandas(muebles(opciones));
function* muebles({ M, baja = false }) {
  const { scene } = M, mt = M.materiales, H = 3; if (!scene || !mt?.wood) return null;
  const brillo = (c, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });
  const K = {
    madera: mt.wood, tela: mt.fabric, metal: mt.metal, oscuro: mt.dark,
    nogal: new THREE.MeshStandardMaterial({ color: 0x5f4656, roughness: .55, metalness: .05 }),            // madera más cálida que la de la nave, para que el mueble se despegue de la pared
    cuero: new THREE.MeshStandardMaterial({ color: 0x2f2050, roughness: .5 }),
    laton: new THREE.MeshStandardMaterial({ color: 0xc9a069, roughness: .34, metalness: .9 }),
    piezas: new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .72 }),
    luz: brillo(0xb59bff, 1.05), luzFria: brillo(0x7fd6ff, 1), luzCalida: brillo(0xffd9a8, 1.25), luzTenue: brillo(0xffb878, .85),
  };
  const px = baja ? 1024 : 1536;
  const dentro = (o, r) => o.position.x > r.x0 && o.position.x < r.x1 && o.position.z > r.z0 && o.position.z < r.z1;
  const esCaja = (o, ...m) => o.isMesh && o.geometry?.type === 'BoxGeometry' && m.includes(o.material);
  // qué hay de provisional en cada sala (las mallas que coloca index.html; si cambian, se quedan y no pasa nada)
  const VIEJO = {
    juegos: o => esCaja(o, mt.wood, mt.fabric) || o.geometry?.type === 'ConeGeometry' || (o.geometry?.type === 'PlaneGeometry' && o.geometry.parameters.width === 1.6),
    biblioteca: o => (o.isGroup && o.children.length > 8 && o.children.every(h => h.material === mt.wood)) || esCaja(o, mt.fabric) || (esCaja(o, mt.metal) && o.geometry.parameters.height === 1.5) || (o.geometry?.type === 'SphereGeometry' && o.geometry.parameters.radius === .12),
    ordenador: o => esCaja(o, mt.metal) && o.geometry.parameters.width === 2.4,
    puente: o => esCaja(o, mt.fabric),
  };
  const HACER = { juegos: r => (t) => juegos(t, K, r, H, px), biblioteca: r => t => biblioteca(t, K, r), ordenador: r => t => ordenador(t, K, r, M, px), bitacora: r => t => bitacora(t, K, r), puente: r => t => puente(t, K, r) };
  const hechas = {};
  for (const [id, hacer] of Object.entries(HACER)) {
    const r = M.rooms?.[id]; if (!r) continue;
    try {
      const t = taller(), g = new THREE.Group(); g.name = 'muebles-' + id; g.userData.module = true; g.userData.sala = id;
      const obra = hacer(r)(t), { obstaculos = [], luz } = obra.next ? yield* obra : obra; yield; t.entregar(g);
      // el escritorio de la bitácora lo pone su módulo dentro de su propio grupo
      if (id === 'bitacora') scene.traverse(o => { const p = o.isMesh && o.geometry?.type === 'BoxGeometry' && o.geometry.parameters; if (p && p.width === 2.6 && p.height === .78) o.visible = false; });
      for (const o of [...scene.children]) if (VIEJO[id] && !o.userData.structural && !o.userData.module && dentro(o, r) && VIEJO[id](o)) { scene.remove(o); o.traverse(h => h.geometry?.dispose?.()); }
      if (luz) { const l = new THREE.PointLight(luz.color, luz.fuerza, 0, 1.8); l.position.set(luz.x, luz.y, luz.z); l.userData.sala = id; g.add(l); M.luces?.push({ luz: l, sala: id, tipo: 'lampara', panel: null }); }
      scene.add(g); for (const o of obstaculos) M.addCollider?.(...o); hechas[id] = g;
    } catch (e) { console.warn('muebles de', id, e); }
    yield;
  }
  return hechas;
}

/**
 * La estructura de la nave son un par de cientos de cajitas y cristales sueltos (cuadernas, montantes, marcos de puerta) que
 * comparten material: se juntan en una malla por material y así todas las ventanas de la nave son un solo dibujo.
 * Se quedan fuera las hojas de las puertas (se mueven), los carteles y los paneles de luz (cada uno con lo suyo).
 */
export function fundirEstructura({ M }) {
  const { scene } = M, paneles = new Set((M.luces || []).map(l => l.panel).filter(Boolean)), lotes = new Map();
  for (const o of scene.children) {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.userData.structural || o.userData.module || o.userData.s || o.children.length || !o.visible) continue;
    if (paneles.has(o) || Array.isArray(o.material) || !o.geometry?.index || o.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) continue;
    const g = o.geometry.attributes; if (Object.keys(g).sort().join() !== 'normal,position,uv') continue;
    const k = [o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder, o.layers.mask].join('|');
    if (!lotes.has(k)) lotes.set(k, []); lotes.get(k).push(o);
  }
  let antes = 0, ahora = 0;
  for (const l of lotes.values()) {
    if (l.length < 2) continue;
    const gs = l.map(o => { o.updateMatrix(); return o.geometry.clone().applyMatrix4(o.matrix); }), g = mergeGeometries(gs); gs.forEach(x => x.dispose()); if (!g) continue;
    const u = new THREE.Mesh(g, l[0].material); u.name = 'estructura'; u.castShadow = l[0].castShadow; u.receiveShadow = l[0].receiveShadow; u.renderOrder = l[0].renderOrder; u.layers.mask = l[0].layers.mask;
    u.userData = { ...l[0].userData }; u.matrixAutoUpdate = false; g.computeBoundingSphere(); g.computeBoundingBox();
    for (const o of l) scene.remove(o); scene.add(u); antes += l.length; ahora++;
  }
  return { antes, ahora };
}
