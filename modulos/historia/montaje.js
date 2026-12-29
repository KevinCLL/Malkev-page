// montaje.js · La entrada a la historia desde la nave: un panel de la pared del pasillo.
//
// Es lo único de la historia que viaja con la nave. Mientras no se vaya al panel no se pide ni un fichero más:
//   abordo.js     abre la historia encima de la nave y la cierra
//   cuaderno.js   lo que se queda a bordo: el diario, la misión y los logros
// Los dos entran con import(). La lista de lo que se puede ir trayendo al acercarse (ALADO) la escribe construir.py.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const MODO = 'historia', PARTIDA = 'malkevnia.historia.v1', MIO = 'malkevnia.historia.panel', PI = Math.PI;
// El hueco va en un tramo de la pared de babor sin puertas ni nada que usar cerca. Metros; proa a +X, y a esa pared se la mira hacia −Z.
const X = 21.75, Z = 10.5, LADO = 1.5, ALTO = 3, FONDO = 1.25, GRUESO = 0.026;
const BISAGRA = 0.47, CERRADO = 0.022, ENTORNADO = 0.3, ABIERTO = 0.56;   // radianes que gira la hoja: mal encajada, tras entrar la primera vez y mientras se entra
const LATE = 7.3;                                                       // segundos: el compás del reactor
// Los demás registros de esa cubierta: de proa a popa, pares a babor y nones a estribor. [número, x, pared: −1 babor, 1 estribor]
const REGISTROS = [[8, 42.75, -1], [10, 32.25, -1], [12, 23.25, -1], [11, 30.75, 1], [13, 23.25, 1]];
const ALADO = [/* construir.py */];

const leer = k => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const apunta = o => { mio = { ...mio, ...o }; try { localStorage.setItem(MIO, JSON.stringify(mio)); } catch { /* vale para esta visita */ } };
let mio = {};

/* ---------- la forma ---------- */
// La silueta de la hoja, la misma que tiene por dentro. `m`: metros que crece hacia fuera; `y0`: donde empieza.
const silueta = (m = 0, y0 = 0.03) => [[-0.47 - m, y0 - m], [0.47 + m, y0 - m], [0.47 + m, 2.01 + m * 0.45], [0.39 + m * 0.45, 2.1 + m], [-0.39 - m * 0.45, 2.1 + m], [-0.47 - m, 2.01 + m * 0.45]].map(([x, y]) => new THREE.Vector2(x, y));
const suelta = g => { const s = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(s.attributes)) if (!['position', 'normal', 'uv'].includes(k)) s.deleteAttribute(k); s.clearGroups(); if (s !== g) g.dispose(); return s; };
const junta = l => { const s = l.map(suelta), g = mergeGeometries(s); s.forEach(x => x.dispose()); g.computeBoundingBox(); g.computeBoundingSphere(); return g; };
/** Las UV de la pared, por si la nave va sin su capa de iluminación (que la pinta por la posición en el mundo). */
function comoLaPared(g) { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - X) / LADO + 0.5, p.getY(i) / ALTO); return g; }
/** Una lámina de `w`×`h` con su trozo del papel: `t` = [x, y, ancho, alto] en puntos de un lienzo de `W`×`H`. */
function lamina(w, h, t, W, H) { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (t[0] + u.getX(i) * t[2]) / W, 1 - (t[1] + (1 - u.getY(i)) * t[3]) / H); return g; }
const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
const textura = (c, sRGB = true) => { const t = new THREE.CanvasTexture(c); if (sRGB) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
/** Números siempre iguales: las motas y los pelos caen cada día en el mismo sitio. */
const dados = s => () => { s = Math.imul(s ^ s >>> 15, 1 | s); s ^= s + Math.imul(s ^ s >>> 7, 61 | s); return ((s ^ s >>> 14) >>> 0) / 4294967296; };

/* ---------- los dibujos ---------- */
const PW = 1024, PH = 512, CELDA = i => [(i % 4) * 256, Math.floor(i / 4) * 104, 256, 104], RASPA = [0, 212, 200, 240], PELO = [212, 212, 640, 292], AGUJERO = [880, 220, 64, 64], ROCE = [860, 300, 160, 204];
/** Números, arañazos, pelos y el agujero del tornillo que falta: todo en un papel. */
function pintaCalcas(g) {
  const az = dados(14); g.clearRect(0, 0, PW, PH); g.textAlign = 'center'; g.textBaseline = 'middle';
  [14, ...REGISTROS.map(r => r[0])].forEach((n, i) => { const [x, y, w, h] = CELDA(i); g.fillStyle = 'rgba(222,212,252,.86)'; g.font = '600 23px "JetBrains Mono", ui-monospace, monospace'; g.fillText('PANEL', x + w / 2 + 1, y + 18); g.font = '700 58px Orbitron, "Exo 2", system-ui, sans-serif'; g.fillText(String(n), x + w / 2, y + 67); });
  g.lineCap = 'round'; g.lineJoin = 'round';
  // arañazos: cuatro uñas a la vez, siempre hacia el borde que se abre
  { const [x, y, w, h] = RASPA; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); for (let k = 0; k < 11; k++) { const a = x + 14 + az() * w * 0.5, b = y + 24 + az() * (h - 80), l = 26 + az() * 46, inc = 0.15 + az() * 0.5, f = 0.16 + az() * 0.3; for (let u = 0; u < 4; u++) { const c = a + u * 8.5 + az() * 2, d = b + u * 2.4 + az() * 5, m = l * (0.7 + az() * 0.4); g.strokeStyle = `rgba(236,228,255,${Math.min(1, f * (1 + az() * 0.7))})`; g.lineWidth = 1.2 + az() * 1.2; g.beginPath(); g.moveTo(c, d); g.quadraticCurveTo(c - m * inc * 0.3, d + m * 0.5, c - m * inc, d + m); g.stroke(); } } g.restore(); }
  // pelos: mechones sueltos, más cerca de la rendija
  { const [x, y, w, h] = PELO; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); for (let k = 0; k < 96; k++) { const cx = x + w * (0.5 + (az() + az() + az() - 1.5) * 0.56), cy = y + h * (0.1 + az() * az() * 0.8), l = 15 + az() * 24, a = az() * 2 * PI, cu = (az() - 0.5) * 24, claro = az() < 0.35; g.strokeStyle = claro ? `rgba(250,244,255,${0.6 + az() * 0.35})` : `rgba(206,178,255,${0.7 + az() * 0.3})`; g.lineWidth = 1.1 + az() * 1.1; const dx = Math.cos(a) * l / 2, dy = Math.sin(a) * l / 2; g.beginPath(); g.moveTo(cx - dx, cy - dy); g.quadraticCurveTo(cx - dy / l * cu, cy + dx / l * cu, cx + dx, cy + dy); g.stroke(); } g.restore(); }
  { const [x, y, w] = AGUJERO, c = x + w / 2, d = y + w / 2, r = g.createRadialGradient(c, d, 0, c, d, w * 0.46); r.addColorStop(0, 'rgba(3,2,8,1)'); r.addColorStop(0.62, 'rgba(5,3,12,.98)'); r.addColorStop(0.72, 'rgba(206,194,246,.5)'); r.addColorStop(0.8, 'rgba(120,104,176,.35)'); r.addColorStop(1, 'rgba(120,104,176,0)'); g.fillStyle = r; g.beginPath(); g.arc(c, d, w * 0.48, 0, 2 * PI); g.fill(); }
  // el roce de la hoja al abrirse, en el suelo: un arco gastado
  { const [x, y, w, h] = ROCE; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); for (let k = 0; k < 9; k++) { g.strokeStyle = `rgba(206,194,246,${0.05 + az() * 0.1})`; g.lineWidth = 0.8 + az() * 1.6; g.beginPath(); g.arc(x + w * 3.3, y - 6, w * 3 + k * 4 + az() * 6, PI * 0.86, PI * (0.97 + az() * 0.03)); g.stroke(); } g.restore(); }
}
const DW = 512, DH = 512, PARED = [0, 0, 256, 384], COSTADO = [256, 0, 128, 384], REVES = [384, 0, 128, 384], SUELO = [0, 384, 256, 128], TECHO = [256, 384, 256, 128];
/** Lo que se adivina por la rendija: madera, pared malva y una luz de lámpara. No le da la luz de la nave: brilla la suya. */
function pintaDentro(g) {
  const az = dados(7), rect = ([x, y, w, h], f) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(w, h); g.restore(); };
  const tablas = (w, y0, h, n, a, b) => { for (let i = 0; i < n; i++) { const x = i * w / n, q = 0.78 + az() * 0.3, gr = g.createLinearGradient(0, y0, 0, y0 + h); gr.addColorStop(0, `rgb(${a.map(c => c * q).join()})`); gr.addColorStop(1, `rgb(${b.map(c => c * q).join()})`); g.fillStyle = gr; g.fillRect(x, y0, w / n + 1, h); g.fillStyle = 'rgba(14,6,4,.7)'; g.fillRect(x, y0, 1.6, h); for (let k = 0; k < 5; k++) { g.fillStyle = `rgba(30,12,6,${0.1 + az() * 0.16})`; g.fillRect(x + 3 + az() * (w / n - 6), y0, 0.8, h); } } };
  const luz = (x, y, r, f, c = '255,190,110') => { const l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, `rgba(${c},${f})`); l.addColorStop(0.4, `rgba(${c},${f * 0.42})`); l.addColorStop(1, `rgba(${c},0)`); g.globalCompositeOperation = 'lighter'; g.fillStyle = l; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalCompositeOperation = 'source-over'; };
  const zoc = h => h * 0.6;   // el zócalo de madera, a 0,85 m del suelo
  rect(PARED, (w, h) => { const q = g.createLinearGradient(0, 0, 0, zoc(h)); q.addColorStop(0, '#24183a'); q.addColorStop(1, '#4a3050'); g.fillStyle = q; g.fillRect(0, 0, w, h); tablas(w, zoc(h), h - zoc(h), 8, [92, 48, 26], [34, 16, 11]); g.fillStyle = '#9a6434'; g.fillRect(0, zoc(h) - 5, w, 4); g.fillStyle = 'rgba(20,8,6,.8)'; g.fillRect(0, zoc(h) - 1, w, 2); luz(w * 0.3, h * 0.36, h * 0.55, 0.62); luz(w * 0.3, h * 0.33, h * 0.17, 0.7, '255,214,150'); });
  rect(COSTADO, (w, h) => { const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, '#5c3a4c'); q.addColorStop(1, '#2e1e36'); g.fillStyle = q; g.fillRect(0, 0, w, h); tablas(w, zoc(h), h - zoc(h), 5, [104, 54, 28], [42, 20, 12]); g.fillStyle = '#93602f'; g.fillRect(0, zoc(h) - 5, w, 4); luz(w * 0.1, h * 0.4, h * 0.5, 0.6); });
  // el revés de la hoja, con sus refuerzos
  rect(REVES, (w, h) => { const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, '#d08a4e'); q.addColorStop(1, '#6d4552'); g.fillStyle = q; g.fillRect(0, 0, w, h); for (const y of [0.17, 0.5, 0.83]) { g.fillStyle = 'rgba(44,22,34,.75)'; g.fillRect(w * 0.06, h * y - 7, w * 0.88, 14); g.fillStyle = 'rgba(255,206,140,.5)'; g.fillRect(w * 0.06, h * y - 8, w * 0.88, 1.5); } for (const x of [0.05, 0.9]) { g.fillStyle = 'rgba(44,22,34,.75)'; g.fillRect(w * x, h * 0.02, w * 0.05, h * 0.96); } luz(0, h * 0.42, h * 0.5, 0.5); });
  rect(SUELO, (w, h) => { g.save(); g.translate(w, 0); g.rotate(PI / 2); tablas(h, 0, w, 6, [116, 60, 30], [70, 34, 19]); g.restore(); luz(w * 0.4, h * 0.2, w * 0.6, 0.7); });
  rect(TECHO, (w, h) => { g.fillStyle = '#2c1a30'; g.fillRect(0, 0, w, h); luz(w * 0.35, h * 0.3, w * 0.5, 0.35); });
}
const LW = 128, LH = 128, CHARCO = [0, 0, 96, 128], TIRA = [98, 2, 28, 124];
/** La luz que se escapa: el charco del suelo, que sale de la rendija hacia popa, y la tira que deja en la pared. */
function pintaLuz(g) {
  const im = g.createImageData(LW, LH), d = im.data, sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) {
    let v = 0; const i = (y * LW + x) * 4;
    if (x < CHARCO[2]) { const u = (CHARCO[2] - 13 - x) / 83, w = (y + 0.5) / LH, r = Math.hypot(u, w), a = Math.atan2(w, u); v = sm(0.5, 0.74, a) * (1 - sm(1.35, 1.95, a)) * Math.exp(-r * 2.3) * (1 - sm(0.55, 0.98, r)) * 1.25; v = Math.min(1, v + 0.5 * Math.exp(-r * 13)); }
    else if (x >= TIRA[0] && x < TIRA[0] + TIRA[2] && y >= TIRA[1] && y < TIRA[1] + TIRA[3]) { const u = (x - TIRA[0]) / TIRA[2], w = (y - TIRA[1]) / TIRA[3]; v = Math.pow(u, 2.2) * sm(0, 0.06, w) * (1 - sm(0.93, 1, w)) * (0.5 + 0.5 * Math.exp(-Math.pow((w - 0.42) / 0.33, 2))); }
    d[i] = 255 * v; d[i + 1] = 255 * Math.pow(v, 1.12); d[i + 2] = 255 * Math.pow(v, 1.5); d[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
}

/* ---------- el panel ---------- */
function construye(M, grupo) {
  const { wall, metal, dark } = M.materiales, fin = [], mats = [], alDiaCon = o => { o.updateMatrix(); o.updateMatrixWorld(true); };   // la capa congela las matrices de lo que está quieto
  const std = o => { const m = new THREE.MeshStandardMaterial(o); mats.push(m); return m; };
  const pared = M.scene.children.find(o => o.isInstancedMesh && o.material === wall);

  // La losa de pared que hay detrás se queda, pero más atrás: lo que era su cara la hace una lámina igual con el hueco abierto.
  if (pared) {
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    for (let i = 0; i < pared.count; i++) { pared.getMatrixAt(i, m); m.decompose(p, q, s); if (Math.abs(p.x - X) > 0.01 || Math.abs(p.z - (Z - LADO / 2)) > 0.01 || s.y < 2) continue; const antes = m.clone(), queda = LADO - FONDO; p.z = Z - LADO + queda / 2; s.z = queda; pared.setMatrixAt(i, m.compose(p, q, s)); pared.instanceMatrix.needsUpdate = true; fin.push(() => { pared.setMatrixAt(i, antes); pared.instanceMatrix.needsUpdate = true; }); break; }
  }
  const malla = (g, m, padre = grupo) => { const o = new THREE.Mesh(g, m); o.receiveShadow = !!pared?.receiveShadow; padre.add(o); return o; };

  // lo que se repite se hace una vez y se copia: partirlo en triángulos es lo que más tarda, y esto pasa mientras la nave arranca
  const molde = f => { let g; return () => { g ??= suelta(f()); return new THREE.BufferGeometry().copy(g); }; };
  // hojas: una lámina con el canto matado. La de verdad va aparte, porque gira
  const hoja = molde(() => new THREE.ExtrudeGeometry(new THREE.Shape(silueta(-0.003)), { depth: GRUESO - 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1, curveSegments: 1 }));
  const enSuSitio = (g, x, lado) => (lado < 0 ? g.translate(x, 0, Z) : g.rotateY(PI).translate(x, 0, Z + LADO * 2));
  const cabeza = molde(() => new THREE.CylinderGeometry(0.0105, 0.0135, 0.005, 10).rotateX(PI / 2)), tornillo = (x, y, z) => cabeza().rotateZ(x * 9 + y * 5).translate(x, y, z + 0.0025), TX = 0.425, TY = [0.13, 0.7, 1.34, 1.95], FALTA = 2;
  const tornillos = (z, falta = false) => TY.flatMap((y, i) => [tornillo(TX, y, z), ...(falta && i === FALTA ? [] : [tornillo(-TX, y, z)])]);
  // el tirador: un marco fino con el fondo oscuro, para meter los dedos
  const pastilla = (w, h) => { const s = new THREE.Shape(), a = w / 2 - h / 2, r = h / 2; s.absarc(a, 0, r, -PI / 2, PI / 2, false); s.absarc(-a, 0, r, PI / 2, PI * 1.5, false); return s; };
  const aro = molde(() => { const s = pastilla(0.13, 0.044); s.holes.push(new THREE.Path(pastilla(0.114, 0.028).getPoints(8).reverse())); return new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: false, curveSegments: 8 }).rotateZ(PI / 2); }), marco = z => aro().translate(-0.27, 1.045, z);
  const cuenco = molde(() => new THREE.ShapeGeometry(pastilla(0.118, 0.032), 8).rotateZ(PI / 2)), hondo = z => cuenco().translate(-0.27, 1.045, z + 0.0012), sombra = molde(() => new THREE.ShapeGeometry(new THREE.Shape(silueta(0.007))).translate(0, 0, 0.0015));

  const M2 = LADO / 2 + 0.002, frente = new THREE.Shape([[-M2, 0], [M2, 0], [M2, ALTO], [-M2, ALTO]].map(([x, y]) => new THREE.Vector2(x, y))); frente.holes.push(new THREE.Path(silueta(0.006).reverse()));
  const RES = 0.008 - GRUESO;   // las cerradas asoman 8 mm; el resto queda dentro de la pared
  malla(junta([comoLaPared(new THREE.ShapeGeometry(frente).translate(X, 0, Z)), ...REGISTROS.map(([, x, l]) => comoLaPared(enSuSitio(hoja().translate(0, 0, RES), x, l)))]), wall).name = 'registros';
  malla(junta(REGISTROS.flatMap(([, x, l]) => [...tornillos(0.008), marco(0.008)].map(g => enSuSitio(g, x, l)))), metal);
  malla(junta(REGISTROS.flatMap(([, x, l]) => [sombra(), hondo(0.008)].map(g => enSuSitio(g, x, l)))), dark);

  // el hueco: cuatro paredes y un fondo que brillan con luz propia, porque dentro de la pared la de la nave no llega
  const [cD, gD] = lienzo(DW, DH); pintaDentro(gD); const tD = textura(cD), dentro = std({ color: 0x000000, emissive: 0xffffff, emissiveMap: tD, emissiveIntensity: 1, roughness: 1, metalness: 0 }); dentro.userData.ilumTipo = 'propio';
  const A = 0.72, H2 = 2.3, FI = FONDO - 0.012, zc = Z - 0.012 - FI / 2, L = (w, h, t) => lamina(w, h, t, DW, DH);   // sus paredes acaban un poco antes que la cara de la pared: justo en el mismo plano, el canto se veía como una raya de puntos
  const canto = (() => { const p = silueta(0.006), v = [], n = [], uv = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length], l = Math.hypot(b.x - a.x, b.y - a.y), nx = -(b.y - a.y) / l, ny = (b.x - a.x) / l, w = (y, k) => [(COSTADO[0] + 6 + k * 60) / DW, 1 - (COSTADO[1] + (1 - y / 2.2) * COSTADO[3]) / DH]; for (const [q, z, k] of [[a, 0, 1], [a, -0.06, 0], [b, -0.06, 0], [a, 0, 1], [b, -0.06, 0], [b, 0, 1]]) { v.push(X + q.x, q.y, Z + z); n.push(nx, ny, 0); uv.push(...w(q.y, k)); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g; })();
  malla(junta([L(A * 2, H2, PARED).translate(X, H2 / 2, Z - FONDO + 0.01), L(FI, H2, COSTADO).rotateY(PI / 2).translate(X - A, H2 / 2, zc), L(FI, H2, COSTADO).rotateY(-PI / 2).translate(X + A, H2 / 2, zc), L(A * 2, FI, SUELO).rotateX(-PI / 2).translate(X, 0.022, zc), L(A * 2, FI, TECHO).rotateX(PI / 2).translate(X, H2, zc), canto]), dentro);

  // la hoja 14: gira sobre su borde de proa
  const eje = new THREE.Group(), cara = 0.004; eje.position.set(X + BISAGRA, 0, Z + cara); grupo.add(eje); const enEje = l => l.map(g => g.translate(-BISAGRA, 0, -GRUESO));
  malla(comoLaPared(suelta(hoja().translate(X, 0, 0))).translate(-X - BISAGRA, 0, -GRUESO), wall, eje); malla(junta(enEje([...tornillos(GRUESO, true), marco(GRUESO)])), metal, eje); malla(junta(enEje([hondo(GRUESO)])), dark, eje);
  malla(junta(enEje([L(0.925, 2.05, REVES).rotateY(PI).translate(0, 1.062, -0.0015)])), dentro, eje);

  // calcas: números, arañazos, pelos, el agujero del tornillo y el roce del suelo
  const [cC, gC] = lienzo(PW, PH); pintaCalcas(gC); const tC = textura(cC), calcas = std({ map: tC, emissiveMap: tC, emissive: 0x9a90d8, emissiveIntensity: 0.5, transparent: true, depthWrite: false, roughness: 0.75, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); calcas.userData.ilumTipo = 'propio';
  const C = (w, h, t) => lamina(w, h, t, PW, PH), numero = i => C(0.25, 0.1016, CELDA(i)).translate(0.25, 1.86, 0);
  malla(junta([...REGISTROS.map(([, x, l], i) => enSuSitio(numero(i + 1).translate(0, 0, 0.0092), x, l)), C(0.86, 0.392, PELO).rotateX(-PI / 2).translate(X - 0.5, 0.0045, Z + 0.33), C(0.36, 0.46, ROCE).rotateX(-PI / 2).translate(X - 0.42, 0.0035, Z + 0.24)]), calcas).renderOrder = 1;
  malla(junta(enEje([numero(0).translate(0, 0, GRUESO + 0.0012), C(0.2, 0.24, RASPA).translate(-0.35, 0.22, GRUESO + 0.0012), C(0.034, 0.034, AGUJERO).translate(-TX, TY[FALTA], GRUESO + 0.0012)])), calcas, eje).renderOrder = 1;
  // casi siempre están ya sus letras; si no, se vuelve a pintar cuando lleguen
  const letras = ['700 58px Orbitron', '600 23px "JetBrains Mono"']; if (!letras.every(l => document.fonts?.check(l) ?? true)) Promise.all(letras.map(l => document.fonts.load(l))).then(() => { pintaCalcas(gC); tC.needsUpdate = true; }, () => {});

  // la luz que se escapa, sumada encima de lo que haya: suelo, pared y el costado de la cuaderna de al lado
  const [cL, gL] = lienzo(LW, LH); pintaLuz(gL); const tL = textura(cL), fuga = new THREE.MeshBasicMaterial({ map: tL, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }); mats.push(fuga);
  const F = (w, h, t) => lamina(w, h, t, LW, LH), XB = X - 0.476; const charco = malla(junta([F(2.02, 2.02, CHARCO).rotateX(-PI / 2).translate(XB - 1.01 + 0.274, 0.0065, Z + 1.012), F(0.18, 2.06, TIRA).translate(XB - 0.09, 1.06, Z + 0.0025), F(0.139, 2.06, TIRA).rotateY(PI / 2).translate(21.0915, 1.06, Z + 0.0695)]), fuga); charco.renderOrder = 2;
  fin.push(() => { for (const t of [tD, tC, tL]) t.dispose(); for (const m of mats) m.dispose(); grupo.traverse(o => o.geometry?.dispose()); });

  const AMBAR = new THREE.Color(1, 0.6, 0.24); let ang = -1;
  return {
    eje, get angulo() { return ang; }, gira(a) { if (a === ang) return; ang = a; eje.rotation.y = a; alDiaCon(eje); },
    /** `f`: cuánto brilla lo de dentro, 0..1. Cuanto más abierta está la hoja, más luz se escapa. */
    luz(f) { dentro.emissiveIntensity = 0.42 + f * 0.5; fuga.color.copy(AMBAR).multiplyScalar(f * (0.9 + Math.min(1, ang / ENTORNADO) * 0.6)); },
    suelta() { for (const f of fin) f(); },
  };
}

/* ---------- lo que se oye ---------- */
let ruido = null;
/** Unas uñas contra la chapa, por dentro. Sale por el sonido de la nave: si está quitado, no suena. */
function rasca(M, fuerza) {
  const ctx = M.audio?.context?.(), bus = M.audio?.bus?.('efectos'); if (!ctx || !bus || !M.audio.on || ctx.state !== 'running' || fuerza < 0.02) return;
  if (!ruido || ruido.sampleRate !== ctx.sampleRate) { ruido = ctx.createBuffer(1, ctx.sampleRate * 0.5 | 0, ctx.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (0.55 + 0.45 * Math.sin(i / ctx.sampleRate * 2 * PI * 71)); }
  const sale = ctx.createGain(), tapa = ctx.createBiquadFilter(); tapa.type = 'lowpass'; tapa.frequency.value = 1500 + 2600 * fuerza; sale.gain.value = 0.16 * fuerza; tapa.connect(sale); sale.connect(bus); let t = ctx.currentTime + 0.03, n = 3 + Math.floor(Math.random() * 2);
  for (let i = 0; i < n; i++) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), l = 0.09 + Math.random() * 0.05; s.buffer = ruido; f.type = 'bandpass'; f.Q.value = 1.6; f.frequency.setValueAtTime(1500 + Math.random() * 500, t); f.frequency.exponentialRampToValueAtTime(2700 + Math.random() * 700, t + l); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.7 + Math.random() * 0.3, t + 0.012); g.gain.exponentialRampToValueAtTime(0.001, t + l); s.connect(f); f.connect(g); g.connect(tapa); s.start(t, Math.random() * 0.3); s.stop(t + l + 0.02); if (i === n - 1) s.onended = () => { sale.disconnect(); tapa.disconnect(); }; t += l + 0.05 + Math.random() * 0.05; }
}

/* ---------- montaje ---------- */
export default async function montar(M) {
  mio = leer(MIO); let d = leer(PARTIDA), panel = null, activo = false, meta = 0, vel = 0, cuaderno = null, fuera = false;
  const visto = () => !!(mio.dentro || d.empezada), aMedias = () => !!(d.actual && !d.caps?.[d.actual]?.fin) || !!(d.empezada && !(d.prologo > 0)), reposo = () => (visto() ? ENTORNADO : CERRADO);
  const rotulo = () => (!visto() ? 'Mirar detrás del panel' : aMedias() ? 'Seguir con la historia' : 'Entrar al cuarto de escucha');
  const lejos = () => Math.hypot(M.player.x - X, M.player.z - (Z + 0.6)), enElPasillo = () => M.lastRoom?.id === 'pasillo';
  const punto = { x: X - 0.12, z: Z + 0.3, r: 1.3, label: rotulo(), run: () => entrar() };
  /** Delante del panel, de espaldas a él y con el pasillo por delante. */
  const alSalir = () => { M.teleport(X - 0.1, Z + 1.05, -PI * 0.72); M.player.pitch = 0; M.player.moving = false; };

  const puesto = await M.registerModule('pasillo', {
    mount(ctx) { panel = construye(M, ctx.group); meta = reposo(); panel.gira(meta); panel.luz(0.6); ctx.addInteract(punto); },
    update(t, dt) { anda(t, dt); },
    unmount() { panel?.suelta(); panel = null; },
  }, { replace: false });

  /** Se vuelve a leer por dónde va: al entrar, al salir y cuando otra pestaña guarda. */
  function alDia() { d = leer(PARTIDA); punto.label = rotulo(); meta = reposo(); }

  // ——— en cada fotograma, solo lo que se ve; lo demás, una vez por segundo ———
  let cuenta = 0, cerca = 0, libre = mio.oido ? -1 : mio.s || 0, toca = 6;
  function anda(t, dt) {
    if ((cuenta += dt) >= 1) { cadaSegundo(cuenta); cuenta = 0; }
    if (!panel || M.visibilidad?.ve?.('pasillo') === false) return;
    if (Math.abs(meta - panel.angulo) > 0.0005 || Math.abs(vel) > 0.001) { vel += ((meta - panel.angulo) * 90 - vel * 17) * dt; panel.gira(Math.max(CERRADO * 0.6, panel.angulo + vel * dt)); }
    // sube en medio segundo y se va despacio, como quien respira hondo
    const x = t % LATE, late = x < 0.55 ? x / 0.55 : 1 - (x - 0.55) / (LATE - 0.55), f = x < 0.55 ? late * late * (3 - 2 * late) : late ** 2.4; panel.luz(0.46 + 0.54 * f);
  }
  function cadaSegundo(s) {
    if (activo || document.hidden || !document.getElementById('start')?.hidden) return; const l = lejos();
    if (enElPasillo() && l < 2.4 && !M.player.moving) { if ((cerca += s) >= 1.8) adelanta(); } else cerca = 0;
    if (visto()) return;
    // algo rasca de vez en cuando, y se oye mejor cuanto más cerca
    if (enElPasillo() && l < 9 && (toca -= s) <= 0) { toca = 24 + Math.random() * 28; rasca(M, (1 - l / 9.5) ** 1.4); }
    // y si en un rato nadie ha dado con él, se dice, una sola vez y con el capitán libre
    if (libre < 0 || M.modal || M.modos?.actual !== 'nave') return; libre += s; if (Math.floor(libre / 30) > Math.floor((libre - s) / 30)) apunta({ s: Math.floor(libre) });
    if (libre > 170 && !(enElPasillo() && l < 4)) { libre = -1; apunta({ oido: 1 }); M.hud?.toast?.('Se oye rascar en el pasillo.', { ms: 5200 }); rasca(M, enElPasillo() ? 0.8 : 0.4); toca = 14; }
  }

  // ——— parado cerca del panel, se van trayendo los ficheros, de uno en uno y sin ejecutar nada ———
  // `modulepreload` solo en Chrome: si uno se pierde, Safari lo da por fallado para siempre, también al recargar la página.
  let traidos = false; const CHROME = /Chrome\//.test(navigator.userAgent);
  async function adelanta() {
    if (traidos || navigator.connection?.saveData) return; traidos = true; const rato = () => new Promise(r => (globalThis.requestIdleCallback ? requestIdleCallback(r, { timeout: 1200 }) : setTimeout(r, 120)));
    for (const f of ALADO) {
      await rato(); if (fuera) return; const u = new URL(f, import.meta.url).href;
      if (!CHROME || !/\.m?js$/.test(f)) { await fetch(u, { priority: 'low' }).then(r => r.blob()).catch(() => {}); continue; }
      const l = document.createElement('link'); l.rel = 'modulepreload'; l.href = u; l.fetchPriority = 'low'; await new Promise(r => { l.onload = l.onerror = r; document.head.append(l); });
    }
  }

  // ——— entrar y volver ———
  /** La de los viajes de la nave, con lo que lleva hecho de verdad. Si la última vez se abrió enseguida, espera más antes de salir (modulos/intro/montaje.js lo apunta). */
  async function pantallaDeCarga() {
    const m = await import('../intro/carga.js').catch(() => null), ms = leer('malkevnia.tardan')[MODO]; if (!m) return null;
    const c = m.loadingScreen(document.body, { antetitulo: 'Pasillo central', titulo: 'Panel 14', texto: 'Apartando el panel…', frases: ['Contando tornillos. Falta uno…', 'Soplando el polvo…', 'Buscando el interruptor…', 'Sacudiendo pelos de la manga…'], pasos: false, indeterminada: true, quieta: M.calidad?.() === 'baja', retardo: !ms ? 1400 : ms < 1700 ? 2000 : 500 }); c.el.dataset.viaje = MODO; return c;
  }
  /** Dentro de la historia no sale ningún aviso de la nave: el que está a la vista se retira y los demás esperan a la vuelta. */
  function callaAvisos() {
    const L = M.logros, suya = L?.hold; if (!suya) return () => {}; suya(true); L.hold = () => {};   // el propio módulo los soltaría con cada cambio de viaje
    for (const e of document.querySelectorAll('.lg-avisos .lg-t')) e.dispatchEvent(new Event('animationend')); return () => { L.hold = suya; suya(false); };
  }
  let fallidas = 0;
  async function entrar() {
    if (activo || !M.modos?.entrar) return; activo = true; meta = ABIERTO; const pronto = import('./abordo.js'), suelta = callaAvisos(); pronto.catch(() => {});
    window.AudioNave?.setWalking?.(false); M.player.moving = false;   // si no, los pasos de la nave siguen sonando dentro
    let carga = null;
    try {
      if (M.modos.actual !== 'nave') await M.modos.cerrado;
      carga = await pantallaDeCarga();
      await M.modos.entrar(MODO, { lienzo: true, salirConEsc: false, botonSalir: false, ambiente: 'historia', enlace: '#historia', async crear(op) { const h = await (await pronto).abordar({ M, ...op, carga, alSalir }); fallidas = 0; apunta({ dentro: 1, oido: 1 }); libre = -1; elCuaderno().then(c => c?.sigue(h.historia)); return h; } });
    } catch (e) {
      // la nave ya ha dicho que no se ha podido abrir. Firefox no vuelve a pedir un módulo que no llegó: a la segunda, se dice qué hacer
      console.error('[historia]', e); if (++fallidas > 1) M.hud?.toast?.('Si sigue sin abrirse, recarga la página. Lo que llevas hecho está guardado.', { ms: 9000 });
    } finally { carga?.hide({ duracion: 0 }); activo = false; suelta(); alDia(); panel?.gira(meta); vel = 0; if (visto()) setTimeout(alTablero, 900); }
  }
  // al volver, la hoja ya está entornada cuando se aclara la imagen
  const alModo = e => { if (e.detail?.mode === 'nave' && activo) { alDia(); panel?.gira(meta); vel = 0; } }; addEventListener('malkevnia:mode', alModo);
  const alGuardar = e => { if (e.key === PARTIDA && !activo) { alDia(); if (visto()) alTablero(); } }; addEventListener('storage', alGuardar);

  // ——— el diario, la misión y los logros: solo si ya se ha estado dentro, y con la nave entera puesta en marcha ———
  const elCuaderno = () => cuaderno ||= import('./cuaderno.js').then(m => m.abrirCuaderno(M, { leer: () => mio, apunta })).catch(e => { cuaderno = null; console.warn('[historia] cuaderno', e); });
  const alTablero = () => { if (!fuera && !activo) elCuaderno().then(c => c?.pon(leer(PARTIDA))); };
  // Al arrancar, el tablero se entera antes de embarcar, para que la misión fijada ya esté; los avisos, con la nave a la vista.
  const aBordo = () => !!document.getElementById('start')?.hidden, alEmbarcar = () => setTimeout(alTablero, 3400);
  const presenta = async () => { await M.preparada; if (fuera || activo) return; const c = await elCuaderno(); if (fuera || !c) return; c.presenta(leer(PARTIDA)); if (aBordo()) alEmbarcar(); else addEventListener('malkevnia:start', alEmbarcar, { once: true }); };
  const alCargar = () => setTimeout(presenta, 0);   // `M.preparada` se pone justo después de este aviso
  if (visto()) { if (M.preparada) presenta(); else addEventListener('malkevnia:loaded', alCargar, { once: true }); }

  // ——— enlace directo (#historia): la capa avisa al embarcar; si se embarcó antes de que esto llegara, el aviso ya pasó ———
  const llevar = () => { M.teleport(X - 0.1, Z + 1.2, 0); M.player.pitch = 0; entrar(); };
  const alDestino = e => { if (e.detail?.modo === MODO) llevar(); }; addEventListener('malkevnia:destino', alDestino);
  if ((globalThis.MALKEVNIA_DESTINO?.modo === MODO || /^#?historia$/i.test(location.hash) || /[#?&]modo=historia\b/.test(location.hash + location.search)) && document.getElementById('start')?.hidden) llevar();

  return { entrar, punto, get panel() { return panel; }, cuaderno: elCuaderno, dispose() { fuera = true; removeEventListener('malkevnia:mode', alModo); removeEventListener('malkevnia:destino', alDestino); removeEventListener('storage', alGuardar); removeEventListener('malkevnia:loaded', alCargar); removeEventListener('malkevnia:start', alEmbarcar); puesto?.unmount?.(); } };
}
