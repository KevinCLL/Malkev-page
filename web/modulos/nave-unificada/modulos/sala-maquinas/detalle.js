//# allFunctionsCalledOnLoad
// detalle.js · niveles de detalle por distancia para las piezas metálicas de la sala.
// La maquinaria está modelada con chaflanes, tornillos y soldaduras que a unos metros ocupan menos de un píxel. Al montar la
// sala se calculan versiones reducidas de cada malla juntando los vértices que caen en la misma celda, y al dibujar se elige
// la que tenga celdas de un par de píxeles: se ve igual y cuesta la mitad. Todas viven en los mismos búferes, así que
// cambiar de nivel es cambiar el tramo del índice que se dibuja (ni una textura ni un búfer nuevos).
import * as THREE from 'three';
import { porCalidad } from './comun.js';
import { encargar } from './fuera.js';

const CELDAS = [0.02, 0.045];                        // m: lado de la celda de cada nivel reducido
const MINIMO = 1500;                                 // índices: por debajo no compensa

// Añade a la geometría los niveles reducidos. Deja en userData.tramos [{ celda, inicio, cuantos }] (el 0 es la original); los demás
// llegan cuando fuera.js los tiene.
export function reducir(g, celdas = CELDAS) {
  if (g.userData.tramos) return;
  const ix = g.index.array, m = ix.length, n = g.attributes.position.count;
  g.userData.tramos = [{ celda: 0, inicio: 0, cuantos: m }];
  encargar('reducir', { P: g.attributes.position.array, ix, celdas }, ({ tramos, indices, nuevos, total }) => {
    // búferes nuevos: lo original más los vértices desplazados
    const extra = nuevos.length / 2;
    for (const k in g.attributes) {
      const a = g.attributes[k], t = a.itemSize, o = a.array, d = new o.constructor((n + extra) * t), de = k === 'position' ? 1 : 0; d.set(o);
      for (let i = 0, q = n * t; i < extra; i++) for (let p = nuevos[i * 2 + de] * t, f = p + t; p < f;) d[q++] = o[p++];
      g.setAttribute(k, new THREE.BufferAttribute(d, t, a.normalized));
    }
    const todo = new ((n + extra) > 65535 ? Uint32Array : Uint16Array)(total); todo.set(ix); let en = m; for (const l of indices) { todo.set(l, en); en += l.length; }
    g.setIndex(new THREE.BufferAttribute(todo, 1)); g.setDrawRange(0, m);
    g.userData.tramos = tramos;
  });
}

// mallas a las que les compensa: metálicas y grandes
const compensa = o => { const g = o.geometry, m = o.material; return o.isMesh && !o.isInstancedMesh && g.index && g.index.count >= MINIMO && m.isMeshStandardMaterial && !m.transparent; };
// Encarga los niveles de una pieza recién hecha: el otro hilo los va calculando mientras se levanta el resto de la sala
export const encargarNiveles = raiz => raiz.traverse(o => { if (compensa(o)) reducir(o.geometry); });

// Prepara todas las mallas metálicas grandes de `raiz` y elige su nivel cada vez que se dibujan, según lo lejos que estén de
// la cámara que las mira y los píxeles que tenga el lienzo.
export function crearDetalle(raiz, { calidad = 'alta' } = {}) {
  const inversa = new THREE.Matrix4(), ojo = new THREE.Vector3(), lienzo = new THREE.Vector2(), mallas = [];
  const tolera = c => porCalidad(c, [4.5, 3, 2.2]);       // píxeles que puede medir una celda sin que se note
  let pixeles = tolera(calidad), activo = true;
  raiz.traverse(o => {
    if (!compensa(o)) return;
    const g = o.geometry; reducir(g); if (!g.boundingBox) g.computeBoundingBox();
    const caja = g.boundingBox; let nivel = 0;
    mallas.push(o);
    o.onBeforeRender = (renderer, escena, camara) => {
      const tramos = g.userData.tramos;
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
