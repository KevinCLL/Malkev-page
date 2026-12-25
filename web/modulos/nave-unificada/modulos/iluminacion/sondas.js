// sondas.js · iluminación global en tiempo real con sondas de irradiancia.
//
// 1. Horneado (una vez, en trocitos de pocos milisegundos): la escena se convierte en vóxeles de 25 cm con su
//    albedo y su emisión, y desde cada sonda (el centro de cada casilla transitable, a tres alturas) se lanzan
//    128 rayos por la CPU. De cada rayo se guarda qué toca: posición, normal, albedo, emisión, si le da el sol
//    y si ha cruzado una puerta. Nada de esto depende de las luces.
// 2. Reiluminado (cada frame en ultra, a saltos en los demás): un pase diminuto calcula en la GPU la luz que
//    recibe cada uno de esos puntos (directa, sol y la rebotada del frame anterior, o sea infinitos rebotes) y
//    otro la integra en armónicos esféricos L1. Al bajar una lámpara, abrir una puerta o latir el reactor,
//    el rebote cambia con ellos.
// La interpolación entre sondas va ponderada por su validez: no se cuela luz de una sala a otra.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { COMUN, SANO } from './glsl.js';
import { MURO, SUELO, VENTANA, PUERTA } from './plano.js';
import { huellaPlano, guardarRayos, abrirRayos } from './guardado.js';

const ANCHO_RAYOS = 512;
const VERT = 'void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }';

/* ------------------------------------------------------------------ */
/* Color medio de texturas y materiales                                */
/* ------------------------------------------------------------------ */
const medias = new WeakMap();
let lienzoMedia = null;
const aLineal = c => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
/** Color medio lineal de una textura (con caché). [r, g, b, a] */
export function mediaTextura(t) {
  if (!t) return null;
  let m = medias.get(t); if (m) return m;
  m = [.5, .5, .5, 1];
  try {
    const im = t.image;
    if (t.isVideoTexture || !im) return m;
    let px;
    if (im.data && im.width) {
      const n = im.width * im.height, st = Math.max(1, (n / 256) | 0), c = im.data.length / n; px = [];
      const esc = im.data instanceof Float32Array ? 255 : 1;
      for (let i = 0; i < n; i += st) px.push(im.data[i * c] * esc, im.data[i * c + 1] * esc, im.data[i * c + 2] * esc, c > 3 ? im.data[i * c + 3] * esc : 255);
    } else {
      if (!lienzoMedia) { lienzoMedia = document.createElement('canvas'); lienzoMedia.width = lienzoMedia.height = 8; }
      const g = lienzoMedia.getContext('2d', { willReadFrequently: true });
      g.clearRect(0, 0, 8, 8); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, 8, 8);
      px = g.getImageData(0, 0, 8, 8).data;
    }
    const srgb = t.colorSpace === THREE.SRGBColorSpace; let r = 0, g = 0, b = 0, a = 0;
    for (let i = 0; i < px.length; i += 4) { const al = px[i + 3] / 255; a += al; const f = v => (srgb ? aLineal(v / 255) : v / 255) * al; r += f(px[i]); g += f(px[i + 1]); b += f(px[i + 2]); }
    const n = px.length / 4; m = a > 0 ? [r / a, g / a, b / a, a / n] : [0, 0, 0, 0];
  } catch { /* imagen de otro dominio: gris medio */ }
  medias.set(t, m); return m;
}
/** Albedo difuso y emisión aproximados de un material de Three: { r,g,b, er,eg,eb, opaco } o null si no cuenta. */
export function resumenMaterial(m) {
  if (!m || !m.visible || m.userData?.ilumIgnorar) return null;
  if (m.isShaderMaterial || m.isPointsMaterial || m.isSpriteMaterial || m.isLineBasicMaterial) return null;
  if (m.transparent && ((m.opacity ?? 1) < 0.55 || m.blending === THREE.AdditiveBlending || m.transmission > 0.3)) return null;
  const c = m.color || { r: .5, g: .5, b: .5 }, t = mediaTextura(m.map) || [1, 1, 1, 1];
  const alfa = m.transparent || m.alphaTest > 0 ? t[3] : 1;
  if (alfa < 0.3) return null;
  let r = c.r * t[0], g = c.g * t[1], b = c.b * t[2];
  const k = m.userData?.ilumMedia; if (k) { r *= k; g *= k; b *= k; }
  if (m.isMeshBasicMaterial) { const f = m.map ? 0.25 : 1; return { r: 0, g: 0, b: 0, er: r * f, eg: g * f, eb: b * f }; }
  const met = m.metalness ?? 0, f = 1 - 0.75 * met;            // un metal también devuelve luz, aunque sea reflejada
  // ilumEmision: brillo medio de un material que dibuja lo que emite (marcos de luz, pantallas)
  const e = m.emissive, i = m.userData?.ilumEmision ?? m.emissiveIntensity ?? 1, te = m.emissiveMap ? mediaTextura(m.emissiveMap) : [1, 1, 1];
  return { r: Math.min(.9, r * f), g: Math.min(.9, g * f), b: Math.min(.9, b * f), er: e ? e.r * i * te[0] : 0, eg: e ? e.g * i * te[1] : 0, eb: e ? e.b * i * te[2] : 0 };
}

/* ------------------------------------------------------------------ */
/* Vóxeles                                                             */
/* ------------------------------------------------------------------ */
const VX = 0.25;
function* voxelizar(scene, plano, { ignorar, ignorarEmision }) {
  const nx = Math.ceil(plano.ancho / VX), nz = Math.ceil(plano.fondo / VX), ny = Math.max(1, Math.ceil(plano.H / VX)), n = nx * ny * nz;
  const area = new Float32Array(n), col = new Float32Array(n * 3), emi = new Float32Array(n * 3), aemi = new Float32Array(n);
  const [ox, oy, oz] = plano.origen;
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), E1 = new THREE.Vector3(), E2 = new THREE.Vector3(), cr = new THREE.Vector3();
  const mat = new THREE.Matrix4(), esf = new THREE.Sphere(), lista = [];
  scene.updateMatrixWorld();
  const recorrer = o => {
    if (!o.visible || o.userData.ilumIgnorar || o.userData.movil || o.isCamera) return;          // ni quien anda por la nave ni tus manos
    if (o.isMesh && !o.isSkinnedMesh && !ignorar(o)) lista.push(o);
    for (const h of o.children) recorrer(h);
  };
  recorrer(scene);
  let trabajo = 0;
  for (const o of lista) {
    const g = o.geometry, pos = g?.attributes?.position; if (!pos) continue;
    if (!g.boundingSphere) g.computeBoundingSphere();
    esf.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);
    if (!o.isInstancedMesh) {
      const cx = esf.center.x - ox, cz = esf.center.z - oz, cy = esf.center.y - oy, r = esf.radius;
      if (r > 60 || cx + r < 0 || cz + r < 0 || cx - r > plano.ancho || cz - r > plano.fondo || cy + r < 0 || cy - r > plano.H + .5) continue;
    }
    const mats = [].concat(o.material).map(resumenMaterial);
    if (!mats.some(Boolean)) continue;
    const sinEmi = ignorarEmision(o);
    const idx = g.index, total = (idx ? idx.count : pos.count) / 3, nInst = o.isInstancedMesh ? Math.min(o.count, 4096) : 1;
    // en mallas muy densas se mira un triángulo de cada tantos y se le da el área de sus vecinos
    const salto = Math.max(1, Math.ceil(total * nInst / 60000));
    const grupos = Array.isArray(o.material) && g.groups.length ? g.groups : null;
    for (let q = 0; q < nInst; q++) {
      if (o.isInstancedMesh) { o.getMatrixAt(q, mat); mat.premultiply(o.matrixWorld); } else mat.copy(o.matrixWorld);
      for (let t = 0; t < total; t += salto) {
        let m = mats[0];
        if (grupos) { const gr = grupos.find(x => t * 3 >= x.start && t * 3 < x.start + x.count); m = mats[gr ? gr.materialIndex : 0]; }
        if (!m) continue;
        const a = idx ? idx.getX(t * 3) : t * 3, b = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, c = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
        A.fromBufferAttribute(pos, a).applyMatrix4(mat); B.fromBufferAttribute(pos, b).applyMatrix4(mat); C.fromBufferAttribute(pos, c).applyMatrix4(mat);
        E1.subVectors(B, A); E2.subVectors(C, A);
        const S = cr.crossVectors(E1, E2).length() * .5; if (!(S > 1e-7)) continue;
        const k = Math.min(400, Math.max(1, Math.ceil(S / 0.012))), pa = S * salto / k;
        for (let i = 0; i < k; i++) {
          // muestreo de baja discrepancia dentro del triángulo
          let u = ((i + .5) * 0.7548776662) % 1, v = ((i + .5) * 0.5698402910) % 1; if (u + v > 1) { u = 1 - u; v = 1 - v; }
          const x = A.x + E1.x * u + E2.x * v - ox, y = A.y + E1.y * u + E2.y * v - oy, z = A.z + E1.z * u + E2.z * v - oz;
          const ix = Math.floor(x / VX), iy = Math.floor(y / VX), iz = Math.floor(z / VX);
          if (ix < 0 || iz < 0 || iy < 0 || ix >= nx || iz >= nz || iy >= ny) continue;
          const w = (iz * nx + ix) * ny + iy;
          area[w] += pa; col[w * 3] += m.r * pa; col[w * 3 + 1] += m.g * pa; col[w * 3 + 2] += m.b * pa;
          if (!sinEmi && (m.er || m.eg || m.eb)) { aemi[w] += pa; emi[w * 3] += m.er * pa; emi[w * 3 + 1] += m.eg * pa; emi[w * 3 + 2] += m.eb * pa; }
        }
        trabajo += k + 2;
        if (trabajo > 6000) { trabajo = 0; yield; }
      }
    }
  }
  return { nx, ny, nz, area, col, emi };
}

/* ------------------------------------------------------------------ */
/* Rayos                                                               */
/* ------------------------------------------------------------------ */
const NORMALES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const ESCAPA = 7;

/** Trazador por vóxeles y casillas. Reutiliza `h` como resultado para no crear basura. */
function crearTrazador(plano, vox, claraboya) {
  const { grid, S, H, COLS, ROWS, altoPuerta, alfeizar, altoVentana, generico } = plano;
  const { nx, ny, nz, area, col, emi } = vox, k4 = 1 / (4 * VX * VX);
  const h = { x: 0, y: 0, z: 0, n: 0, tipo: 0, r: 0, g: 0, b: 0, er: 0, eg: 0, eb: 0, puerta: -1, t: 0 };
  const casilla = (x, z) => { const i = Math.floor(x / S), j = Math.floor(z / S); return i >= 0 && j >= 0 && i < COLS && j < ROWS ? grid[j][i] : 0; };
  return { h, trazar(ox, oy, oz, dx, dy, dz, tmax = 80, conEmision = true) {
    let ix = Math.floor(ox / VX), iy = Math.floor(oy / VX), iz = Math.floor(oz / VX);
    const px = dx > 0 ? 1 : -1, py = dy > 0 ? 1 : -1, pz = dz > 0 ? 1 : -1;
    const tx = dx ? VX / Math.abs(dx) : 1e9, ty = dy ? VX / Math.abs(dy) : 1e9, tz = dz ? VX / Math.abs(dz) : 1e9;
    let nX = dx ? (dx > 0 ? (ix + 1) * VX - ox : ox - ix * VX) / Math.abs(dx) : 1e9;
    let nY = dy ? (dy > 0 ? (iy + 1) * VX - oy : oy - iy * VX) / Math.abs(dy) : 1e9;
    let nZ = dz ? (dz > 0 ? (iz + 1) * VX - oz : oz - iz * VX) / Math.abs(dz) : 1e9;
    h.er = h.eg = h.eb = 0; h.puerta = -1; h.tipo = 0;
    let t = 0, n = 0, primero = true, dejaPasar = 1;
    for (let paso = 0; paso < 600; paso++) {
      if (!primero || true) {
        // vóxel actual (menos el de salida): mobiliario
        if (!primero && ix >= 0 && iz >= 0 && iy >= 0 && ix < nx && iz < nz && iy < ny) {
          const w = (iz * nx + ix) * ny + iy, a = area[w];
          if (a > 0) {
            const cob = a * k4;
            if (cob > 0.3) {
              h.x = ox + dx * t; h.y = oy + dy * t; h.z = oz + dz * t; h.n = n; h.t = t; h.tipo = 4;
              h.r = col[w * 3] / a; h.g = col[w * 3 + 1] / a; h.b = col[w * 3 + 2] / a;
              if (conEmision) { h.er += dejaPasar * emi[w * 3] / a; h.eg += dejaPasar * emi[w * 3 + 1] / a; h.eb += dejaPasar * emi[w * 3 + 2] / a; }
              return h;
            }
            if (conEmision) { h.er += dejaPasar * emi[w * 3] * k4; h.eg += dejaPasar * emi[w * 3 + 1] * k4; h.eb += dejaPasar * emi[w * 3 + 2] * k4; }
            dejaPasar *= 1 - cob;
          }
        }
      }
      primero = false;
      // siguiente frontera
      let eje; const tAnt = t;
      if (nX < nY && nX < nZ) { eje = 0; t = nX; nX += tx; } else if (nY < nZ) { eje = 1; t = nY; nY += ty; } else { eje = 2; t = nZ; nZ += tz; }
      if (t > tmax) { h.n = ESCAPA; h.t = t; h.x = ox + dx * t; h.y = oy + dy * t; h.z = oz + dz * t; return h; }
      const x = ox + dx * t, y = oy + dy * t, z = oz + dz * t;
      if (eje === 1) {
        iy += py; n = dy > 0 ? 3 : 2;
        if (iy < 0) return poner(x, 0, z, 2, 1, t);                               // suelo
        if (y >= H - 1e-4 && dy > 0) {
          if (generico || (claraboya && x > claraboya.x0 && x < claraboya.x1 && z > claraboya.z0 && z < claraboya.z1)) return escapa(x, y, z, t);
          return poner(x, H, z, 3, 2, t);                                           // techo
        }
        continue;
      }
      const cx0 = Math.floor((ox + dx * (t - 1e-4)) / S), cz0 = Math.floor((oz + dz * (t - 1e-4)) / S);
      if (eje === 0) { ix += px; n = dx > 0 ? 1 : 0; } else { iz += pz; n = dz > 0 ? 5 : 4; }
      if (generico) { if (ix < 0 || iz < 0 || ix >= nx || iz >= nz) return escapa(x, y, z, t); continue; }
      // ¿cambia de casilla?
      const mx = (ix + .5) * VX, mz = (iz + .5) * VX, ci = Math.floor(mx / S), cj = Math.floor(mz / S);
      if (ci !== cx0 || cj !== cz0) {
        const c = ci >= 0 && cj >= 0 && ci < COLS && cj < ROWS ? grid[cj][ci] : 0;
        if (c === 0) return escapa(x, y, z, t);                                   // ha salido por una ventana
        if (c === MURO) return poner(x, y, z, n, 3, t);
        if (c === VENTANA && (y < alfeizar || y > altoVentana)) return poner(x, y, z, n, 3, t);
        if (c === PUERTA) {
          if (y > altoPuerta) return poner(x, y, z, n, 3, t);
        }
      } else if (casilla(mx, mz) === PUERTA && h.puerta < 0) {
        // dentro del hueco: ¿acaba de cruzar el plano de la hoja?
        const p = plano.puertas[plano.puertaDeCasilla[cj * COLS + ci]];
        const a = p.eje === 'x' ? ox + dx * tAnt : oz + dz * tAnt, b = p.eje === 'x' ? x : z;
        if ((a - p.plano) * (b - p.plano) <= 0 && a !== b) h.puerta = p.i;
      }
    }
    return escapa(ox + dx * t, oy + dy * t, oz + dz * t, t);
  } };
  function poner(x, y, z, n, tipo, t) { h.x = x; h.y = y; h.z = z; h.n = n; h.tipo = tipo; h.t = t; return h; }
  function escapa(x, y, z, t) { h.x = x; h.y = y; h.z = z; h.n = ESCAPA; h.tipo = 0; h.t = t; return h; }
}

/* ------------------------------------------------------------------ */
/* Sistema de sondas                                                   */
/* ------------------------------------------------------------------ */
export function crearSondas(renderer, scene, plano, uniformes, { NY = 3, NR = 128, estructura = {}, claraboya = null, solDir = null, ignorar = () => false, ignorarEmision = () => false } = {}) {
  const { COLS, ROWS, S, H } = plano;
  const quad = new FullScreenQuad(null);
  // direcciones: esfera de Fibonacci
  const dirs = new Float32Array(NR * 4);
  for (let k = 0; k < NR; k++) { const y = 1 - (2 * k + 1) / NR, r = Math.sqrt(1 - y * y), a = k * 2.399963229728653; dirs.set([Math.cos(a) * r, y, Math.sin(a) * r, 0], k * 4); }
  const texDirs = flotante(dirs, NR, 1);
  const est = { muro: [.2, .17, .3], suelo: [.12, .1, .18], techo: [.2, .18, .3], franja: null, ...estructura };

  let tPos = null, tAlb = null, tEmi = null, tInd = null, rtRad = null, nSondas = 0, infoSondas = [], tramosSala = new Map();
  const gi = [0, 1].map(() => {
    // sin búfer de profundidad: con uno, Direct3D no pinta en una textura 3D, y en Windows la nave se quedaba sin luz rebotada ni reflejos en el suelo
    const t = new THREE.WebGL3DRenderTarget(COLS, ROWS, NY * 6, { depthBuffer: false });
    t.texture.type = THREE.HalfFloatType; t.texture.format = THREE.RGBAFormat;
    t.texture.minFilter = t.texture.magFilter = THREE.LinearFilter; t.texture.generateMipmaps = false;
    t.texture.wrapS = t.texture.wrapT = t.texture.wrapR = THREE.ClampToEdgeWrapping;
    t.texture.userData = { rendimiento: { ignorar: true } };
    return t;
  });
  let act = 0, listo = false, tarea = null, alTerminar = [], pases = 0, porCebar = 0, datos = null, esperando = false;
  const huella = huellaPlano(plano, { NR, NY, claraboya, solDir });

  function flotante(datos, w, h) { const t = new THREE.DataTexture(datos, w, h, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; }

  /* --- horneado por trozos --- */
  function* tareaHornear() {
    const vox = yield* voxelizar(scene, plano, { ignorar, ignorarEmision });
    yield;
    const tz = crearTrazador(plano, vox, claraboya), h = tz.h;
    const solido = (x, y, z) => { const w = (Math.floor(z / VX) * vox.nx + Math.floor(x / VX)) * vox.ny + Math.min(vox.ny - 1, Math.floor(y / VX)); return vox.area[w] / (4 * VX * VX) > 0.3; };
    // colocación: centro de casilla; si cae dentro de un mueble se aparta hasta 55 cm, y si no hay sitio queda inválida
    const sondas = [], celda = new Int32Array(COLS * ROWS * NY).fill(-1), puertaDe = new Int16Array(COLS * ROWS * NY).fill(-1);
    for (let z = 0; z < ROWS; z++) for (let x = 0; x < COLS; x++) {
      const t = plano.grid[z][x]; if (t !== SUELO && t !== PUERTA) continue;
      for (let y = 0; y < NY; y++) {
        const cy = (y + .5) / NY * H; if (t === PUERTA && cy > plano.altoPuerta) continue;
        let ok = null;
        for (const [a, b] of [[0, 0], [.3, 0], [-.3, 0], [0, .3], [0, -.3], [.5, .5], [-.5, .5], [.5, -.5], [-.5, -.5]]) {
          const px = (x + .5) * S + a, pz = (z + .5) * S + b;
          if (!solido(px, cy, pz)) { ok = [px, cy, pz]; break; }
        }
        if (!ok) continue;
        const c = (y * ROWS + z) * COLS + x;
        celda[c] = sondas.length; if (t === PUERTA) puertaDe[c] = plano.puertaDeCasilla[z * COLS + x];
        sondas.push([...ok, plano.salaEn(ok[0], ok[2])]);
      }
    }
    // celdas sin sonda propia (dentro de un mueble, ventanas): la válida más cercana de la misma columna o de al lado
    const relleno = celda.slice();
    for (let z = 0; z < ROWS; z++) for (let x = 0; x < COLS; x++) {
      const t = plano.grid[z][x]; if (t === MURO || t === PUERTA) continue;
      for (let y = 0; y < NY; y++) {
        const c = (y * ROWS + z) * COLS + x; if (celda[c] >= 0) continue;
        let mejor = -1, md = 1e9;
        for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) for (let yy = 0; yy < NY; yy++) {
          const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= COLS || Z >= ROWS || plano.grid[Z][X] !== SUELO) continue;
          const i = celda[(yy * ROWS + Z) * COLS + X]; if (i < 0) continue;
          if (!plano.seVen((x + .5) * S, (z + .5) * S, (X + .5) * S, (Z + .5) * S)) continue;
          const dd = dx * dx + dz * dz + (yy - y) * (yy - y) * .6; if (dd < md) { md = dd; mejor = i; }
        }
        relleno[c] = mejor;
      }
    }
    // ordenadas por sala: así el reiluminado puede tocar sólo las filas de las salas que cambian
    const orden = sondas.map((_, i) => i).sort((a, b) => sondas[a][3] - sondas[b][3] || a - b), nuevo = new Int32Array(sondas.length);
    orden.forEach((viejo, i) => { nuevo[viejo] = i; });
    const viejas = sondas.slice(); orden.forEach((viejo, i) => { sondas[i] = viejas[viejo]; });
    for (let c = 0; c < relleno.length; c++) { if (relleno[c] >= 0) relleno[c] = nuevo[relleno[c]]; if (celda[c] >= 0) celda[c] = nuevo[celda[c]]; }
    const N = sondas.length, filas = Math.ceil(N * NR / ANCHO_RAYOS);
    const pos = new Float32Array(ANCHO_RAYOS * filas * 4), alb = new Uint8Array(ANCHO_RAYOS * filas * 4), emi = new Float32Array(ANCHO_RAYOS * filas * 4);
    let cuenta = 0;
    for (let i = 0; i < N; i++) {
      const [ox, oy, oz] = sondas[i];
      for (let k = 0; k < NR; k++) {
        const dx = dirs[k * 4], dy = dirs[k * 4 + 1], dz = dirs[k * 4 + 2], w = (i * NR + k) * 4;
        tz.trazar(ox, oy, oz, dx, dy, dz);
        const n = h.n, puerta = h.puerta, x = h.x, y = h.y, z = h.z;
        let r = h.r, g = h.g, b = h.b, er = h.er, eg = h.eg, eb = h.eb;
        if (n !== ESCAPA && h.tipo < 4) {
          const c = h.tipo === 1 ? est.suelo : h.tipo === 2 ? est.techo : est.muro; r = c[0]; g = c[1]; b = c[2];
          if (h.tipo === 3 && est.franja && y > est.franja.y0 && y < est.franja.y1) { er += est.franja.color[0]; eg += est.franja.color[1]; eb += est.franja.color[2]; }
        }
        let sol = 0;
        if (solDir && n !== ESCAPA) {
          const N0 = NORMALES[n], c = N0[0] * solDir.x + N0[1] * solDir.y + N0[2] * solDir.z;
          if (c > 0.01) { tz.trazar(x + N0[0] * .06, y + N0[1] * .06, z + N0[2] * .06, solDir.x, solDir.y, solDir.z, 80, false); if (h.n === ESCAPA && h.t < 79) sol = 1; }
        }
        pos[w] = x; pos[w + 1] = y; pos[w + 2] = z; pos[w + 3] = n + 8 * (puerta + 1);
        alb[w] = Math.min(255, r * 255 + .5); alb[w + 1] = Math.min(255, g * 255 + .5); alb[w + 2] = Math.min(255, b * 255 + .5); alb[w + 3] = sol * 255;
        emi[w] = er; emi[w + 1] = eg; emi[w + 2] = eb; emi[w + 3] = 0;
      }
      if ((cuenta += NR) > 2600) { cuenta = 0; yield; }
    }
    const ind = new Float32Array(COLS * ROWS * NY * 4);
    for (let c = 0; c < relleno.length; c++) ind.set([relleno[c], puertaDe[c] + 1, celda[c] >= 0 ? 1 : 0.35, 0], c * 4);
    poner({ pos, alb, emi, ind, sondas, filas });
    alTerminar.splice(0).forEach(f => f({ sondas: N, rayos: N * NR }));
  }
  /** Cambia las texturas de una vez. Los primeros rebotes se hacen al pintar: aquí obligarían a esperar a su sombreador. */
  function poner(q) {
    const { pos, alb, emi, ind, sondas, filas } = datos = q, N = sondas.length, tramos = new Map();
    sondas.forEach((s, i) => { const f0 = Math.floor(i * NR / ANCHO_RAYOS), f1 = Math.floor(((i + 1) * NR - 1) / ANCHO_RAYOS) + 1, t = tramos.get(s[3]); if (t) { t[0] = Math.min(t[0], f0); t[1] = Math.max(t[1], f1); } else tramos.set(s[3], [f0, f1]); });
    for (const t of [tPos, tAlb, tEmi, tInd]) t?.dispose();
    tPos = flotante(pos, ANCHO_RAYOS, filas); tEmi = flotante(emi, ANCHO_RAYOS, filas); tInd = flotante(ind, COLS, ROWS * NY);
    tAlb = new THREE.DataTexture(alb, ANCHO_RAYOS, filas, THREE.RGBAFormat, THREE.UnsignedByteType); tAlb.minFilter = tAlb.magFilter = THREE.NearestFilter; tAlb.needsUpdate = true;
    if (!rtRad || rtRad.height !== filas) { rtRad?.dispose(); rtRad = new THREE.WebGLRenderTarget(ANCHO_RAYOS, filas, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }); }
    nSondas = N; infoSondas = sondas; tramosSala = tramos;
    mRad.uniforms.tPos.value = tPos; mRad.uniforms.tAlb.value = tAlb; mRad.uniforms.tEmi.value = tEmi;
    mInt.uniforms.tInd.value = tInd; mInt.uniforms.tRad.value = rtRad.texture;
    porCebar = listo ? 4 : 10; listo = true;
  }
  // si no se ha pintado nada (al cargar, la nave cambia renderer.render por otro que sólo compila), siguen pendientes
  function cebar() { const n = porCebar, f = renderer.info.render.frame; porCebar = 0; for (let i = 0; i < n; i++) pasar(n > 4 && i < 2 ? 1 : 0.75); if (renderer.info.render.frame === f) porCebar = n; }

  /* --- pases de GPU --- */
  const base = { uLuz: uniformes.uLuz, uVis: uniformes.uVis, uGI: { value: null }, uPlano: uniformes.uPlano, uRejilla: uniformes.uRejilla, uTamVis: uniformes.uTamVis, uOrigen: uniformes.uOrigen, uSol: uniformes.uSol, uSolDir: uniformes.uSolDir };
  const mRad = new THREE.ShaderMaterial({
    vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { ...base, tPos: { value: null }, tAlb: { value: null }, tEmi: { value: null }, tDirs: { value: texDirs }, uCielo: { value: new THREE.Color(0.030, 0.020, 0.060) }, uNR: { value: NR }, uEmision: uniformes.uEmisionGI, uPrimera: { value: 0 } },
    fragmentShader: COMUN + /* glsl */`
uniform sampler2D tPos; uniform sampler2D tAlb; uniform sampler2D tEmi; uniform sampler2D tDirs;
uniform vec3 uCielo; uniform int uNR; uniform float uEmision;
vec3 normalDe( const in int n ) {
	if ( n < 2 ) return vec3( n == 0 ? 1.0 : -1.0, 0.0, 0.0 );
	if ( n < 4 ) return vec3( 0.0, n == 2 ? 1.0 : -1.0, 0.0 );
	return vec3( 0.0, 0.0, n == 4 ? 1.0 : -1.0 );
}
void main() {
	ivec2 t = ivec2( gl_FragCoord.xy );
	vec4 a = texelFetch( tPos, t, 0 ), b = texelFetch( tAlb, t, 0 );
	vec3 sale = texelFetch( tEmi, t, 0 ).rgb * uEmision;
	int cod = int( a.w + 0.5 ), n = cod & 7, puerta = cod >> 3;
	vec4 R, G, B;
	if ( n == 7 ) sale += uCielo;
	else {
		vec3 N = normalDe( n ), Q = a.xyz + N * 0.2, P = a.xyz + uOrigen, E = vec3( 0.0 );
		int sala = ilumSala( Q );
		vec4 cab = texelFetch( uLuz, ivec2( 0, int( uTamVis.z ) + sala ), 0 );
		int nl = int( cab.x );
		for ( int k = 0; k < 10; k ++ ) {
			if ( k >= nl ) break;
			int i = int( texelFetch( uLuz, ivec2( 2 + k / 4, int( uTamVis.z ) + sala ), 0 )[ k % 4 ] );
			vec3 L, c; float dist; vec4 ex;
			if ( ilumLuz( i, sala, P, Q, L, dist, c, ex ) ) E += c * max( dot( N, L ), 0.0 );
		}
		E += uSol.rgb * uSol.w * b.a * max( dot( N, uSolDir ), 0.0 );
		vec3 previa = vec3( 0.0 );
		if ( ilumGISH( Q, R, G, B ) > 0.0 ) previa = ilumIrr( R, G, B, N );
		sale += b.rgb * ( E * 0.318309886 + previa );
	}
	if ( puerta > 0 ) {
		// la hoja de la puerta, cuando está cerrada, devuelve la luz de este lado
		int ps = int( uTamVis.z ) + int( texelFetch( uLuz, ivec2( 6, int( uTamVis.z ) + puerta - 1 ), 0 ).x );
		vec4 d = texelFetch( uLuz, ivec2( 1, ps ), 0 );
		int idx = t.y * ${ANCHO_RAYOS} + t.x;
		vec3 dir = texelFetch( tDirs, ivec2( idx % uNR, 0 ), 0 ).xyz;
		float e = d.y < 0.5 ? dir.x : dir.z, s = ( ( d.y < 0.5 ? a.x : a.z ) - d.z ) / ( abs( e ) < 0.001 ? 0.001 : e );
		vec3 X = a.xyz - dir * ( s + 0.5 ), cerrada = vec3( 0.0 );
		if ( ilumGISH( X, R, G, B ) > 0.0 ) cerrada = 0.22 * ilumIrr( R, G, B, - dir );
		sale = mix( cerrada, sale, d.x );
	}
	gl_FragColor = vec4( min( sale, vec3( 200.0 ) ), 1.0 );
}` });
  const mInt = new THREE.ShaderMaterial({
    vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { ...base, tRad: { value: null }, tInd: { value: null }, tDirs: { value: texDirs }, uCorte: { value: 0 }, uMezcla: { value: 1 }, uNR: { value: NR } },
    fragmentShader: COMUN + SANO + /* glsl */`
uniform highp sampler2D tRad; uniform highp sampler2D tInd; uniform highp sampler2D tDirs; uniform int uCorte; uniform float uMezcla; uniform int uNR;
void main() {
	ivec2 c = ivec2( gl_FragCoord.xy );
	int ny = int( uRejilla.z ), y = uCorte % ny, canal = uCorte / ny;
	vec4 ind = texelFetch( tInd, ivec2( c.x, y * int( uRejilla.y ) + c.y ), 0 );
	vec4 previo = texelFetch( uGI, ivec3( c, uCorte ), 0 ), sh = vec4( 0.0 );
	int s = int( ind.x );
	if ( s >= 0 ) {
		float v = ind.z;
		if ( ind.y > 0.5 ) {
			int ps = int( uTamVis.z ) + int( texelFetch( uLuz, ivec2( 6, int( uTamVis.z ) + int( ind.y ) - 1 ), 0 ).x );
			v *= texelFetch( uLuz, ivec2( 1, ps ), 0 ).x;
		}
		if ( canal == 3 ) sh = vec4( v, 0.0, 0.0, 0.0 );
		else {
			int idx = s * uNR;
			for ( int k = 0; k < 256; k ++ ) {
				if ( k >= uNR ) break;
				int i = idx + k;
				vec3 l = texelFetch( tRad, ivec2( i % ${ANCHO_RAYOS}, i / ${ANCHO_RAYOS} ), 0 ).rgb;
				if ( canal == 5 ) sh += vec4( l, 1.0 );
				else sh += ( canal == 4 ? dot( l, vec3( 0.2126, 0.7152, 0.0722 ) ) : l[ canal ] ) * vec4( 1.0, texelFetch( tDirs, ivec2( k, 0 ), 0 ).xyz );
			}
			sh *= v / float( uNR );
		}
	}
	// el rebote se alimenta de sí mismo: un valor roto se quedaría en la sala para siempre
	vec4 v4 = mix( previo, sh, uMezcla );
	gl_FragColor = ilumRoto( v4.xyz ) || ilumRoto( v4.www ) ? ( ilumRoto( sh.xyz ) || ilumRoto( sh.www ) ? vec4( 0.0 ) : sh ) : v4;
}` });

  /** Un rebote más. `salas` (iterable de números de sala) limita el cálculo a esas; sin él, toda la nave. */
  function pasar(mezcla = 1, salas = null) {
    if (!listo) return;
    if (porCebar) return cebar();
    const rt = renderer.getRenderTarget(), auto = renderer.autoClear;
    renderer.autoClear = false;
    mRad.uniforms.uGI.value = gi[act].texture; quad.material = mRad;
    if (!salas) { rtRad.scissorTest = false; renderer.setRenderTarget(rtRad); quad.render(renderer); }
    else {
      const t = [...salas].map(s => tramosSala.get(s)).filter(Boolean).sort((a, b) => a[0] - b[0]);
      rtRad.scissorTest = true;
      for (let i = 0; i < t.length; i++) {                    // tramos contiguos, en una sola pasada
        const f0 = t[i][0]; let f1 = t[i][1]; while (i + 1 < t.length && t[i + 1][0] <= f1 + 2) f1 = Math.max(f1, t[++i][1]);
        rtRad.scissor.set(0, f0, ANCHO_RAYOS, f1 - f0); renderer.setRenderTarget(rtRad); quad.render(renderer);
      }
      rtRad.scissorTest = false;
    }
    const otra = 1 - act;
    mInt.uniforms.uGI.value = gi[act].texture; mInt.uniforms.uMezcla.value = mezcla;
    quad.material = mInt;
    for (let c = 0; c < NY * 6; c++) { mInt.uniforms.uCorte.value = c; renderer.setRenderTarget(gi[otra], c); quad.render(renderer); }
    act = otra; pases++;
    uniformes.uGI.value = gi[act].texture;
    renderer.setRenderTarget(rt); renderer.autoClear = auto;
  }

  return {
    /** Empieza (o repite) el horneado. Con inmediato = true lo termina en el acto. */
    hornear({ inmediato = false } = {}) {
      tarea = tareaHornear();
      const pr = new Promise(r => alTerminar.push(r));
      if (inmediato) { while (!tarea.next().done); tarea = null; }
      return pr;
    },
    /** Avanza el horneado pendiente unos milisegundos. */
    avanzar(ms = 3) {
      if (!tarea) return esperando;
      const t0 = performance.now();
      do { if (tarea.next().done) { tarea = null; break; } } while (performance.now() - t0 < ms);
      return !!tarea;
    },
    estructura: est, pasar,
    /** Los primeros rebotes, si faltan por hacer. */
    cebar() { if (porCebar) cebar(); },
    /** Lo que se guarda para no volver a lanzar los rayos: { huella, rayos }. */
    exportar() { return listo ? { huella, rayos: guardarRayos(datos, dirs, NR) } : null; },
    /** Pone lo guardado en su sitio. false si es de otro plano (o está mal) y hay que hornear. */
    importar(h) {
      if (h?.huella !== huella) return false;
      try { poner(abrirRayos(h.rayos, dirs, NR, ANCHO_RAYOS)); } catch (e) { console.warn('[iluminación] horno', e); return false; }
      tarea = null; alTerminar.splice(0).forEach(f => f({ sondas: nSondas, rayos: nSondas * NR, guardado: true })); return true;
    },
    get internos() { return [mRad, mInt]; },
    get listo() { return listo; }, get horneando() { return esperando || !!tarea; },
    /** true mientras se lee la luz guardada. */
    set esperando(v) { esperando = v; }, get total() { return nSondas; }, get sondas() { return infoSondas; }, get pases() { return pases; }, get textura() { return gi[act].texture; },
    set cielo(c) { mRad.uniforms.uCielo.value.set(c); },
    NR, NY,
    dispose() {
      for (const t of [tPos, tAlb, tEmi, tInd, texDirs]) t?.dispose(); rtRad?.dispose(); gi.forEach(g => g.dispose()); mRad.dispose(); mInt.dispose(); quad.dispose(); tarea = null;
    },
  };
}
