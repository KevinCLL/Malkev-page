// tapas.js · Que no se pinte dos veces el mismo punto. Lo quieto de un sitio va todo en el origen, así que three lo pinta por orden de creación, no de cerca a lejos:
// se pintan salas enteras, con el sombreador caro, que luego tapa una pared. Aquí hay dos remedios y ninguno cambia la imagen:
//   · tapas(): una pasada previa de solo profundidad con los triángulos grandes de cada zona (paredes, suelos, cascos). Son uno de cada tres o cuatro y tapan nueve de cada diez puntos.
//   · alFinal(raiz): el cielo, después de todo lo opaco, para pintar solo el trozo que se ve.
import * as THREE from 'three';

const GRANDE = 0.9, MIN = 24, MAX = 30;   // qué parte de la superficie se quiere tapar, y entre qué tamaños se corta: de 40 a 310 cm² por triángulo
const casilla = (p, a, b, c) => { const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]; const k = (uy * vz - uz * vy) ** 2 + (uz * vx - ux * vz) ** 2 + (ux * vy - uy * vx) ** 2; return k > 0 ? Math.max(0, Math.min(63, Math.floor(Math.log2(k) + 38))) : 0; };   // área = 2^((casilla − 40) / 2) m²

/** const T = tapas(); T.mete(geometria, zona) con cada malla opaca y quieta; await T.mallas(material, respiro) → una malla por zona, para colgar del sitio. */
export function tapas() {
  const zonas = new Map();
  return {
    mete(g, zona) { if (!zonas.has(zona)) zonas.set(zona, []); zonas.get(zona).push(g); },
    async mallas(material, respiro = async () => {}) {
      const salen = [];
      for (const [zona, gs] of zonas) {
        const area = new Float64Array(64), cs = []; let total = 0;
        for (const g of gs) { const p = g.attributes.position.array, x = g.index.array, c = new Uint8Array(x.length / 3); for (let i = 0; i < c.length; i++) { const q = c[i] = casilla(p, x[i * 3] * 3, x[i * 3 + 1] * 3, x[i * 3 + 2] * 3), s = 2 ** ((q - 39.5) / 2); area[q] += s; total += s; } cs.push(c); await respiro(); }
        let corte = 63, suma = 0; while (corte > 0 && (suma += area[corte]) < total * GRANDE) corte--; corte = Math.max(MIN, Math.min(MAX, corte));
        const pos = [], ind = [];
        for (const [k, g] of gs.entries()) { const p = g.attributes.position.array, x = g.index.array, c = cs[k], ya = new Int32Array(p.length / 3).fill(-1); for (let i = 0; i < c.length; i++) if (c[i] >= corte) for (let q = i * 3; q < i * 3 + 3; q++) { const v = x[q]; if (ya[v] < 0) { ya[v] = pos.length / 3; pos.push(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]); } ind.push(ya[v]); } await respiro(); }
        if (!ind.length) continue;
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(new THREE.BufferAttribute(new (pos.length > 196605 ? Uint32Array : Uint16Array)(ind), 1)); g.computeBoundingSphere();
        const m = new THREE.Mesh(g, material); m.matrixAutoUpdate = false; m.userData.zona = zona; m.userData.delMotor = true; m.renderOrder = -200; m.name = 'tapa'; salen.push(m); await respiro();
      }
      zonas.clear(); return salen;
    },
  };
}

/** El material de esa pasada. Va un pelo hacia atrás por si la tarjeta redondea distinto en cada programa: sin eso, la pasada buena podría dejar agujeros. */
export const materialTapa = () => new THREE.ShaderMaterial({ vertexShader: 'void main(){ gl_Position = projectionMatrix*viewMatrix*(modelMatrix*vec4(position, 1.)); }', fragmentShader: 'void main(){ gl_FragColor = vec4(0.); }', colorWrite: false, toneMapped: false, blending: THREE.NoBlending, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 });

/** El cielo, al final. Se deja como estaba si no va pegado al fondo, si no mira la profundidad o si hay algo opaco que no la escribe, porque quedaría debajo. */
export function alFinal(raiz) {
  const cielos = [], sueltas = []; raiz.traverse(o => { const m = o.material; if (!m || m.transparent) return; if (o.userData.cubre) cielos.push(o); else if (!m.depthWrite) sueltas.push(o); });
  if (!sueltas.length && cielos.every(o => o.material.depthTest && /xyww|\.w\s*\*\s*0?\.9999/.test(o.material.vertexShader || ''))) for (const o of cielos) o.renderOrder += 100;
}
