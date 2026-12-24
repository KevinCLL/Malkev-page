// detalle.js · niveles de detalle por distancia para las piezas metálicas de la sala.
// La maquinaria está modelada con chaflanes, tornillos y soldaduras que a unos metros ocupan menos de un píxel. Al montar la
// sala se calculan versiones reducidas de cada malla juntando los vértices que caen en la misma celda, y al dibujar se elige
// la que tenga celdas de un par de píxeles: se ve igual y cuesta la mitad. Todas viven en los mismos búferes, así que
// cambiar de nivel es cambiar el tramo del índice que se dibuja (ni una textura ni un búfer nuevos).
import * as THREE from 'three';
import { porCalidad } from './comun.js';

const CELDAS = [0.02, 0.045];                        // m: lado de la celda de cada nivel reducido
const MINIMO = 1500;                                 // índices: por debajo no compensa

/* ---------- tabla hash plana: (a, b, c, d) enteros → número correlativo ---------- */
function crearTabla(n) {
  let bits = 4; while ((1 << bits) < n * 2) bits++;
  const mas = (1 << bits) - 1, ref = new Int32Array(1 << bits).fill(-1), A = new Int32Array(n), B = new Int32Array(n), C = new Int32Array(n), D = new Int32Array(n);
  let total = 0;
  return {
    get total() { return total; },
    vaciar() { ref.fill(-1); total = 0; },
    meter(a, b, c, d) {
      let h = Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c, 83492791) ^ Math.imul(d, 1597334677); h = (h ^ (h >>> 15)) & mas;
      for (;;) {
        const k = ref[h];
        if (k < 0) { A[total] = a; B[total] = b; C[total] = c; D[total] = d; ref[h] = total; return total++; }
        if (A[k] === a && B[k] === b && C[k] === c && D[k] === d) return k;
        h = (h + 1) & mas;
      }
    },
  };
}

// Añade a la geometría los niveles reducidos. Deja en userData.tramos [{ celda, inicio, cuantos }] (el 0 es la original).
export function reducir(g, celdas = CELDAS) {
  if (g.userData.tramos) return g.userData.tramos;
  const ix = g.index.array, m = ix.length, P = g.attributes.position.array, N = g.attributes.normal.array, n = P.length / 3;
  const tabla = crearTabla(n), pos = new Int32Array(n);
  // 1. vértices que coinciden en el sitio (aristas vivas): cuentan como uno
  for (let i = 0, j = 0; i < n; i++, j += 3) pos[i] = tabla.meter(Math.round(P[j] * 5000), Math.round(P[j + 1] * 5000), Math.round(P[j + 2] * 5000), 0);
  const np = tabla.total;
  // 2. piezas sueltas: cada una se reduce por su cuenta, para que un tornillo no arrastre la chapa que tiene debajo
  const pa = new Int32Array(np); for (let i = 0; i < np; i++) pa[i] = i;
  const raiz = i => { while (pa[i] !== i) { pa[i] = pa[pa[i]]; i = pa[i]; } return i; };
  for (let i = 0; i < m; i += 3) { const a = raiz(pos[ix[i]]), b = raiz(pos[ix[i + 1]]), c = raiz(pos[ix[i + 2]]), t = Math.min(a, b, c); pa[a] = t; pa[b] = t; pa[c] = t; }
  const muestra = new Int32Array(np); for (let i = n - 1; i >= 0; i--) muestra[pos[i]] = i;      // un vértice de cada sitio
  // 3. un nivel por celda
  const tramos = [{ celda: 0, inicio: 0, cuantos: m }], indices = [], nuevos = [];               // nuevos: [vértice original, sitio]
  const celda = new Int32Array(np), sx = new Float32Array(np), sy = new Float32Array(np), sz = new Float32Array(np), cu = new Int32Array(np), rep = new Int32Array(np), mejor = new Float32Array(np);
  const cambio = new Int32Array(n); let total = m, nv = n;
  for (const h of celdas) {
    const inv = 1 / h; tabla.vaciar(); sx.fill(0); sy.fill(0); sz.fill(0); cu.fill(0); mejor.fill(1e9);
    for (let i = 0; i < np; i++) { const j = muestra[i] * 3, k = celda[i] = tabla.meter(Math.floor(P[j] * inv), Math.floor(P[j + 1] * inv), Math.floor(P[j + 2] * inv), raiz(i)); sx[k] += P[j]; sy[k] += P[j + 1]; sz[k] += P[j + 2]; cu[k]++; }
    for (let i = 0; i < np; i++) { const j = muestra[i] * 3, k = celda[i], q = 1 / cu[k], d = (P[j] - sx[k] * q) ** 2 + (P[j + 1] - sy[k] * q) ** 2 + (P[j + 2] - sz[k] * q) ** 2; if (d < mejor[k]) { mejor[k] = d; rep[k] = i; } }
    cambio.fill(-1); const l = [];
    const destino = v => { if (cambio[v] >= 0) return cambio[v]; const s = rep[celda[pos[v]]]; if (s === pos[v]) return cambio[v] = v; nuevos.push(v, muestra[s]); return cambio[v] = nv++; };
    for (let i = 0; i < m; i += 3) { const a = ix[i], b = ix[i + 1], c = ix[i + 2], p = celda[pos[a]], q = celda[pos[b]], r = celda[pos[c]]; if (p === q || q === r || p === r) continue; l.push(destino(a), destino(b), destino(c)); }
    tramos.push({ celda: h, inicio: total, cuantos: l.length }); indices.push(l); total += l.length;
  }
  // 4. búferes nuevos: lo original más los vértices desplazados
  const extra = nuevos.length / 2;
  for (const k in g.attributes) {
    const a = g.attributes[k], t = a.itemSize, o = a.array, d = new o.constructor((n + extra) * t); d.set(o);
    for (let i = 0; i < extra; i++) { const de = (k === 'position' ? nuevos[i * 2 + 1] : nuevos[i * 2]) * t; for (let q = 0; q < t; q++) d[(n + i) * t + q] = o[de + q]; }
    g.setAttribute(k, new THREE.BufferAttribute(d, t, a.normalized));
  }
  const todo = new ((n + extra) > 65535 ? Uint32Array : Uint16Array)(total); todo.set(ix); let en = m; for (const l of indices) { todo.set(l, en); en += l.length; }
  g.setIndex(new THREE.BufferAttribute(todo, 1)); g.setDrawRange(0, m);
  return g.userData.tramos = tramos;
}

// Prepara todas las mallas metálicas grandes de `raiz` y elige su nivel cada vez que se dibujan, según lo lejos que estén de
// la cámara que las mira y los píxeles que tenga el lienzo.
export function crearDetalle(raiz, { calidad = 'alta' } = {}) {
  const inversa = new THREE.Matrix4(), ojo = new THREE.Vector3(), lienzo = new THREE.Vector2(), mallas = [];
  const tolera = c => porCalidad(c, [4.5, 3, 2.2]);       // píxeles que puede medir una celda sin que se note
  let pixeles = tolera(calidad), activo = true;
  raiz.traverse(o => {
    const g = o.geometry, m = o.material;
    if (!o.isMesh || o.isInstancedMesh || !g.index || g.index.count < MINIMO || !m.isMeshStandardMaterial || m.transparent) return;
    const tramos = reducir(g); if (!g.boundingBox) g.computeBoundingBox();
    const caja = g.boundingBox; let nivel = 0;
    mallas.push(o);
    o.onBeforeRender = (renderer, escena, camara) => {
      if (camara.isPerspectiveCamera) {
        renderer.getDrawingBufferSize(lienzo);
        ojo.setFromMatrixPosition(camara.matrixWorld).applyMatrix4(inversa.copy(o.matrixWorld).invert());
        const cabe = activo ? caja.distanceToPoint(ojo) * 2 / (camara.projectionMatrix.elements[5] * Math.max(240, lienzo.y)) * pixeles : 0;
        let k = 0; while (k + 1 < tramos.length && tramos[k + 1].celda <= cabe * (k + 1 > nivel ? 0.94 : 1.06)) k++;
        nivel = k;
      }
      g.setDrawRange(tramos[nivel].inicio, tramos[nivel].cuantos);       // la geometría puede ser de varias mallas: se fija en cada una
    };
  });
  return {
    mallas,
    setCalidad(c) { pixeles = tolera(c); },
    get activo() { return activo; }, set activo(v) { activo = !!v; },    // para comparar en las pruebas
    dispose() { for (const o of mallas) o.onBeforeRender = () => {}; mallas.length = 0; },
  };
}
