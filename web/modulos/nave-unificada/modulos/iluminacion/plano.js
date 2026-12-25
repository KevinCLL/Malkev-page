//# allFunctionsCalledOnLoad
// plano.js · la planta del escenario, leída una vez y usada por todo el motor de luz.
//
// La nave es una rejilla (casillas de 1,5 m: muro, suelo, ventana, puerta) y eso permite saber casi gratis
// a qué sala pertenece cada punto y si una luz lo ve o hay un muro por medio. De aquí salen:
//   - capa 0 de uVis: número de sala de cada texel (0 = exterior)
//   - capas 1, 4 y 5 de uVis: las dos sondas de reflejos más cercanas y su mezcla
//   - capas 2 y 3 de uVis: entre qué alturas da el sol que entra por las ventanas
//   - capa 6+i de uVis: visibilidad suave de la luz i en planta (muros por medio, penumbra incluida)
// En cualquier otra escena (sin rejilla) planoGenerico() crea una sola «sala» que lo ve todo.
import * as THREE from 'three';

export const MURO = 1, SUELO = 2, VENTANA = 3, PUERTA = 4;
export const TPC = 6;               // texeles por casilla
export const CAPA_SOL = 2, CAPA_SONDA2 = 4, CAPA_LUZ = 6;   // sol, segunda sonda y su mezcla, y primera capa de luces
export const MAX_VIS = 40;          // luces con mapa de visibilidad propio

/**
 * @param {object} o
 *  grid[z][x]  rejilla de casillas (1 muro, 2 suelo, 3 ventana, 4 puerta)
 *  S, H        lado de la casilla y altura de techo (m)
 *  salas       [{ id, x0, x1, z0, z1 }] en metros; `pasillo` es la que comunica a las demás
 *  altoPuerta  dintel (m); alfeizar / altoVentana: hueco de las ventanas
 */
export function crearPlano({ grid, S = 1.5, H = 3, salas = [], pasillo = 'pasillo', altoPuerta = 2.3, alfeizar = 0.8, altoVentana = 2.65, origen = [0, 0, 0], generico = false } = {}) {
  const ROWS = grid.length, COLS = grid[0].length;
  const W = COLS * TPC, D = ROWS * TPC, paso = S / TPC;
  const lista = [null, ...salas.map((r, i) => ({ ...r, i: i + 1, abierta: 1, puerta: null }))];
  const porId = Object.fromEntries(lista.filter(Boolean).map(r => [r.id, r]));
  const iPasillo = porId[pasillo]?.i ?? 0;
  const celda = (x, z) => (z >= 0 && z < ROWS && x >= 0 && x < COLS ? grid[z][x] : 0);
  // la misma rejilla con un borde de exterior: los rayos de seVen la recorren sin comprobar los límites en cada paso
  const A = COLS + 2, tipos = new Uint8Array(A * (ROWS + 2)); for (let z = 0; z < ROWS; z++) for (let x = 0; x < COLS; x++) tipos[(z + 1) * A + x + 1] = grid[z][x];
  // sala a la que pertenece cada casilla transitable
  const salaCasilla = new Uint8Array(COLS * ROWS);
  for (let z = 0; z < ROWS; z++) for (let x = 0; x < COLS; x++) {
    if (grid[z][x] !== SUELO) continue;
    const cx = (x + .5) * S, cz = (z + .5) * S;
    for (const r of lista) if (r && cx > r.x0 && cx < r.x1 && cz > r.z0 && cz < r.z1) { salaCasilla[z * COLS + x] = r.i; break; }
  }
  const salaDe = (x, z) => (x >= 0 && z >= 0 && x < COLS && z < ROWS ? salaCasilla[z * COLS + x] : 0);

  // puertas: grupos de casillas contiguas; `eje` es la dirección en la que se atraviesan ('x' o 'z')
  const puertas = [], vistas = new Set();
  for (let z = 0; z < ROWS; z++) for (let x = 0; x < COLS; x++) {
    if (grid[z][x] !== PUERTA || vistas.has(z * COLS + x)) continue;
    const casillas = [], pila = [[x, z]];
    while (pila.length) {
      const [a, b] = pila.pop(), k = b * COLS + a;
      if (celda(a, b) !== PUERTA || vistas.has(k)) continue;
      vistas.add(k); casillas.push([a, b]);
      pila.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]);
    }
    const [a, b] = casillas[0];
    const enX = celda(a - 1, b) === SUELO || celda(a + 1, b) === SUELO;
    const eje = enX ? 'x' : 'z';
    const s1 = enX ? salaDe(a - 1, b) : salaDe(a, b - 1), s2 = enX ? salaDe(a + 1, b) : salaDe(a, b + 1);
    const xs = casillas.map(c => (c[0] + .5) * S), zs = casillas.map(c => (c[1] + .5) * S), med = v => v.reduce((p, q) => p + q) / v.length;
    const p = { i: puertas.length, casillas, eje, s1, s2, cx: med(xs), cz: med(zs), plano: eje === 'x' ? med(xs) : med(zs), abierta: 1, hojas: [] };
    puertas.push(p);
    for (const s of [s1, s2]) if (s && s !== iPasillo && lista[s] && !lista[s].puerta) lista[s].puerta = p;
  }
  const puertaDeCasilla = new Int16Array(COLS * ROWS).fill(-1);
  for (const p of puertas) for (const [x, z] of p.casillas) puertaDeCasilla[z * COLS + x] = p.i;

  /* --- mapa de salas por texel --- */
  const mapa = new Uint8Array(W * D);
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
    const x = (i / TPC) | 0, z = (j / TPC) | 0, t = grid[z][x];
    let s = 0;
    if (t === SUELO) s = salaCasilla[z * COLS + x];
    else if (t === PUERTA) {
      const p = puertas[puertaDeCasilla[z * COLS + x]];
      const c = p.eje === 'x' ? (i + .5) * paso : (j + .5) * paso;
      s = c < p.plano ? p.s1 : p.s2;
    } else if (t === VENTANA) s = salaDe(x - 1, z) || salaDe(x + 1, z) || salaDe(x, z - 1) || salaDe(x, z + 1);
    mapa[j * W + i] = s;
  }
  // dos texeles de margen hacia dentro de los muros, para que el filtrado no traiga «exterior» a las paredes
  for (let v = 0; v < 2; v++) {
    const c = mapa.slice();
    for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
      if (c[j * W + i]) continue;
      const t = grid[(j / TPC) | 0][(i / TPC) | 0]; if (t !== MURO) continue;
      const s = (i > 0 && c[j * W + i - 1]) || (i < W - 1 && c[j * W + i + 1]) || (j > 0 && c[(j - 1) * W + i]) || (j < D - 1 && c[(j + 1) * W + i])
        || (i > 0 && j > 0 && c[(j - 1) * W + i - 1]) || (i < W - 1 && j > 0 && c[(j - 1) * W + i + 1]) || (i > 0 && j < D - 1 && c[(j + 1) * W + i - 1]) || (i < W - 1 && j < D - 1 && c[(j + 1) * W + i + 1]) || 0;
      mapa[j * W + i] = s;
    }
  }

  /* --- textura por capas --- */
  const capas = CAPA_LUZ + MAX_VIS, area = W * D;
  const datos = new Uint8Array(area * capas);
  datos.set(mapa, 0);
  const tex = new THREE.DataArrayTexture(datos, W, D, capas);
  tex.format = THREE.RedFormat; tex.type = THREE.UnsignedByteType;
  tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false; tex.unpackAlignment = 1; tex.needsUpdate = true;
  tex.userData = { rendimiento: { ignorar: true } };

  const salaEn = (x, z) => {
    const i = Math.floor(x / paso), j = Math.floor(z / paso);
    return i >= 0 && j >= 0 && i < W && j < D ? mapa[j * W + i] : 0;
  };

  /** ¿Se ven en planta (ax, az) y (bx, bz)? Recorre casillas; sólo paran los muros. */
  function seVen(ax, az, bx, bz) {
    const x = Math.floor(ax / S), z = Math.floor(az / S), x1 = Math.floor(bx / S), z1 = Math.floor(bz / S);
    if (x < 0 || z < 0 || x >= COLS || z >= ROWS || x1 < 0 || z1 < 0 || x1 >= COLS || z1 >= ROWS) return false;
    const dx = bx - ax, dz = bz - az, px = dx > 0 ? 1 : -1, pz = dz > 0 ? 1 : -1;
    const tx = dx ? Math.abs(S / dx) : Infinity, tz = dz ? Math.abs(S / dz) : Infinity;
    let nx = dx ? ((dx > 0 ? (x + 1) * S - ax : ax - x * S) / Math.abs(dx)) : Infinity;
    let nz = dz ? ((dz > 0 ? (z + 1) * S - az : az - z * S) / Math.abs(dz)) : Infinity;
    const fin = (z1 + 1) * A + x1 + 1, pA = pz * A; let q = (z + 1) * A + x + 1, dentro = tipos[q] === MURO;     // la luz puede estar empotrada en un muro
    for (let k = 0; k < 96; k++) {
      if (q === fin) return true;
      if (nx < nz) { q += px; nx += tx; } else { q += pA; nz += tz; }
      const t = tipos[q];
      if (t === MURO) { if (!dentro && q !== fin) return false; } else if (t === 0) return false; else dentro = false;
    }
    return false;
  }

  /**
   * Por dónde sale la luz de cada sala: los rectángulos de casillas que se pisan, tocan las suyas y no son suyas (puertas y huecos). Las seguidas van
   * juntas. Quien mira una lámpara desde otra sala la ve a través de alguno.
   */
  const salidas = [];
  function salidasDe(s) {
    if (salidas[s]) return salidas[s];
    const es = (x, z) => { const t = celda(x, z); return t && t !== MURO && salaDe(x, z) !== s && (salaDe(x - 1, z) === s || salaDe(x + 1, z) === s || salaDe(x, z - 1) === s || salaDe(x, z + 1) === s); };
    const l = []; for (let z = 0; z < ROWS; z++) for (let x = 0; x < COLS; x++) if (es(x, z)) {
      const u = l.find(q => (q[1] === z && q[3] === z + 1 && q[2] === x) || (q[0] === x && q[2] === x + 1 && q[3] === z)); if (u) { u[2] = x + 1; u[3] = z + 1; } else l.push([x, z, x + 1, z + 1]);
    }
    return salidas[s] = l.map(q => q.map(v => v * S));
  }
  /** Casillas de fuera de su sala desde las que quizá se vea algo de una lámpara de radio r: las que la miran a través de una salida. Las demás no hace falta ni probarlas. */
  const quiza = new Uint8Array(COLS * ROWS);
  function mirar(x, z, r, s0, i0, i1, j0, j1) {
    quiza.fill(0); const l = salidasDe(s0); r += 1e-4;
    for (let b = (j0 / TPC) | 0; b <= ((j1 / TPC) | 0); b++) for (let a = (i0 / TPC) | 0; a <= ((i1 / TPC) | 0); a++) {
      const t = grid[b][a]; if (t === MURO || !t || salaCasilla[b * COLS + a] === s0) continue;
      // el triángulo que forman la lámpara y la casilla, y si toca la salida: por sus cuatro lados y por las dos rectas que la rozan
      const x0 = a * S, x1 = x0 + S, z0 = b * S, z1 = z0 + S, izq = x < x0, der = x > x1, arr = z < z0, aba = z > z1;
      let ax, az, bx, bz;
      if (izq) { ax = arr ? x1 : x0; az = z0; bx = aba ? x1 : x0; bz = z1; } else if (der) { ax = arr ? x0 : x1; az = z0; bx = aba ? x0 : x1; bz = z1; } else { ax = x0; bx = x1; az = bz = arr ? z0 : z1; }
      ax -= x; bx -= x; az -= z; bz -= z; const lado = ax * bz - az * bx;
      for (const e of l) {
        const p0 = e[0] - r - x, q0 = e[1] - r - z, p1 = e[2] + r - x, q1 = e[3] + r - z;
        if (Math.max(x1 - x, 0) < p0 || Math.min(x0 - x, 0) > p1 || Math.max(z1 - z, 0) < q0 || Math.min(z0 - z, 0) > q1) continue;
        // de las esquinas de la salida, la que más se mete por el lado de la casilla
        const m = lado > 0 ? Math.max(ax * q0, ax * q1) - Math.min(az * p0, az * p1) : Math.min(ax * q0, ax * q1) - Math.max(az * p0, az * p1);
        const n = lado > 0 ? Math.min(bx * q0, bx * q1) - Math.max(bz * p0, bz * p1) : Math.max(bx * q0, bx * q1) - Math.min(bz * p0, bz * p1);
        if (lado > 0 ? m >= 0 && n <= 0 : lado < 0 ? m <= 0 && n >= 0 : true) { quiza[b * COLS + a] = 1; break; }
      }
    }
  }

  /**
   * Visibilidad en planta de una luz (0..255 por texel) con penumbra de los marcos.
   * Dentro de su propia sala (rectangular) es siempre 1. Devuelve también hasta qué salas llega.
   */
  function visibilidad(luz, capa) {
    const { x, z, radio = 0.15, alcance = 18 } = luz;
    const s0 = salaEn(x, z), off = (CAPA_LUZ + capa) * area, llega = new Float32Array(lista.length);
    datos.fill(0, off, off + area);
    if (generico) { datos.fill(255, off, off + area); llega.fill(1); return { sala: 1, llega }; }
    if (!s0) return { sala: 0, llega };
    llega[s0] = 1;
    const ms = [];
    const n = radio > 0.3 ? 4 : 3, r = Math.max(radio, .05);
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) ms.push([x + ((a + .5) / n * 2 - 1) * r, z + ((b + .5) / n * 2 - 1) * r]);
    const i0 = Math.max(0, Math.floor((x - alcance) / paso)), i1 = Math.min(W - 1, Math.ceil((x + alcance) / paso));
    const j0 = Math.max(0, Math.floor((z - alcance) / paso)), j1 = Math.min(D - 1, Math.ceil((z + alcance) / paso));
    const a2 = alcance * alcance;
    // una lámpara metida en un muro o en el hueco de una puerta puede verse de otras maneras: entonces se prueba todo
    if (ms.every(([a, b]) => salaDe(Math.floor(a / S), Math.floor(b / S)) === s0) && salaDe(Math.floor(x / S), Math.floor(z / S)) === s0) mirar(x, z, r, s0, i0, i1, j0, j1); else quiza.fill(1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const s = mapa[j * W + i]; if (!s) continue;
      const k = off + j * W + i;
      if (s === s0) { datos[k] = 255; continue; }
      if (!quiza[((j / TPC) | 0) * COLS + ((i / TPC) | 0)]) continue;
      const px = (i + .5) * paso, pz = (j + .5) * paso;
      if ((px - x) * (px - x) + (pz - z) * (pz - z) > a2) continue;
      const t = grid[(j / TPC) | 0][(i / TPC) | 0]; if (t === MURO) continue;
      let v = 0; for (const m of ms) if (seVen(m[0], m[1], px, pz)) v++;
      if (v) { v /= ms.length; datos[k] = v * 255; if (v > llega[s]) llega[s] = v; }
    }
    // margen dentro de los muros: copia del vecino más claro
    for (let v = 0; v < 2; v++) for (let j = Math.max(1, j0); j <= Math.min(D - 2, j1); j++) for (let i = Math.max(1, i0); i <= Math.min(W - 2, i1); i++) {
      const k = off + j * W + i;
      if (datos[k] || grid[(j / TPC) | 0][(i / TPC) | 0] !== MURO || !mapa[j * W + i]) continue;
      datos[k] = Math.max(datos[k - 1], datos[k + 1], datos[k - W], datos[k + W]);
    }
    tex.needsUpdate = true;
    return { sala: s0, llega };
  }

  return {
    generico, grid, S, H, COLS, ROWS, W, D, paso, origen, ancho: COLS * S, fondo: ROWS * S, altoPuerta, alfeizar, altoVentana,
    salas: lista, porId, iPasillo, puertas, puertaDeCasilla, mapa, tex, datos, celda, salaEn, seVen, visibilidad,
    /** Sondas de reflejos de cada texel. fn(x, z, sala) → [primera, segunda, peso de la primera] (índices 0..254 o -1). */
    asignarSondas(fn) {
      for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
        const k = j * W + i, s = mapa[k], v = s ? fn((i + .5) * paso, (j + .5) * paso, s) : [-1, -1, 1];
        datos[area + k] = v[0] < 0 ? 255 : v[0]; datos[area * CAPA_SONDA2 + k] = v[1] < 0 ? 255 : v[1]; datos[area * (CAPA_SONDA2 + 1) + k] = v[2] * 255;
      }
      tex.needsUpdate = true;
    },
    /**
     * Sol por las ventanas: para cada texel, el tramo de alturas al que llega (el alféizar y el dintel recortan
     * el haz). Es exacto para huecos rectangulares y no cuesta un mapa de sombras. Marca qué salas tienen sol.
     */
    asignarSol(dir, claraboya = null) {
      const l = Math.hypot(dir.x, dir.z) || 1, ux = dir.x / l, uz = dir.z / l, pend = dir.y / l;
      const cod = v => Math.max(0, Math.min(255, Math.round((v + .2) / 3.4 * 255)));
      for (const s of lista) if (s) s.sol = generico || !!(claraboya && claraboya.x0 < s.x1 && claraboya.x1 > s.x0 && claraboya.z0 < s.z1 && claraboya.z1 > s.z0);
      for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
        const s = mapa[j * W + i], k = j * W + i; let bajo = 3.2, alto = -.2;
        if (generico) { bajo = -.2; alto = 3.2; }
        else if (s) {
          let x = (i + .5) * paso, z = (j + .5) * paso, t = 0, t1 = -1;
          for (let n = 0; n < 2400; n++) {
            const c = celda(Math.floor(x / S), Math.floor(z / S));
            if (c === MURO && !(n < 3)) { t1 = -1; break; }
            if (c === VENTANA) { if (t1 < 0) t1 = t; } else if (t1 >= 0 || c === 0) { if (c === MURO) t1 = -1; break; }
            x += ux * .05; z += uz * .05; t += .05;
          }
          if (t1 >= 0) { bajo = alfeizar - t1 * pend; alto = altoVentana - t * pend; if (alto > 0 && alto > bajo) lista[s].sol = true; else { bajo = 3.2; alto = -.2; } }
        }
        datos[area * CAPA_SOL + k] = cod(bajo); datos[area * (CAPA_SOL + 1) + k] = cod(alto);
      }
      tex.needsUpdate = true;
    },
    dispose() { tex.dispose(); },
  };
}

/** Plano para una escena cualquiera: una sola sala del tamaño de su caja envolvente, sin muros. */
export function planoGenerico(scene, { margen = 0.4, S = 1.5 } = {}) {
  const caja = new THREE.Box3(), b = new THREE.Box3();
  scene.updateMatrixWorld();
  scene.traverse(o => {
    if (!o.isMesh || o.userData.ilumIgnorar) return;
    b.setFromObject(o, false);
    if (b.isEmpty() || b.max.x - b.min.x > 200 || b.max.z - b.min.z > 200) return;     // cielos y planetas no cuentan
    caja.union(b);
  });
  if (caja.isEmpty()) caja.set(new THREE.Vector3(-5, 0, -5), new THREE.Vector3(5, 3, 5));
  caja.expandByScalar(margen);
  const t = caja.getSize(new THREE.Vector3());
  S = Math.max(S, Math.max(t.x, t.z) / 48);
  const COLS = Math.max(2, Math.ceil(t.x / S)), ROWS = Math.max(2, Math.ceil(t.z / S));
  return crearPlano({
    grid: Array.from({ length: ROWS }, () => new Array(COLS).fill(SUELO)), S, H: Math.max(1, t.y), generico: true, pasillo: 'escena',
    salas: [{ id: 'escena', x0: 0, x1: COLS * S, z0: 0, z1: ROWS * S }], origen: caja.min.toArray(),
  });
}
