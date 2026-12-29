// sitio-rayos.js · Un cuarto a oscuras para probar S.rayo, S.andares, S.alumbra, S.alPisar y `vacio`.
import * as THREE from 'three';
export const ficha = { id: 'prueba-rayos', nombre: 'Cuarto de los rayos', clase: 'sitio', mundo: null, gravedad: 0.38, entorno: 'nada', rayos: 3, vacio: true, polvo: 0, entrada: { x: 0, y: 0, z: 3.5, yaw: 0 } };
export async function construir(S) {
  const caja = (a, b, c) => new THREE.BoxGeometry(a, b, c); S.zona('sala', { nombre: 'La sala', caja: [[-6, 0, -9], [6, 4, 5]], eco: 0.3 });
  S.pieza(caja(12, 0.2, 14), 'tierra', { en: { y: -0.1, z: -2 } }); S.pieza(caja(12, 0.2, 14), 'casco', { en: { y: 4.1, z: -2 } }); S.pieza(caja(0.2, 4, 14), 'mamparo', { en: { x: -6.1, y: 2, z: -2 } }); S.pieza(caja(0.2, 4, 14), 'mamparo', { en: { x: 6.1, y: 2, z: -2 } }); S.pieza(caja(12, 4, 0.2), 'piedra-farera', { en: { y: 2, z: -9.1 } }); S.pieza(caja(12, 4, 0.2), 'piedra-farera', { en: { y: 2, z: 5.1 } });
  S.pieza(new THREE.SphereGeometry(0.7, 40, 28), 'roca', { en: { x: 0.5, y: 0.6, z: -4 } }); S.pieza(caja(0.5, 2.4, 0.5), 'metal-farero', { en: { x: -2.5, y: 1.2, z: -5 } }); S.ambiente({ cielo: '#8f9bff', suelo: '#2a2140', fuerza: 0.03 });
  const a = S.rayo({ desde: { x: 5.5, y: 3.2, z: 3 }, hacia: { x: 0.5, y: 0.8, z: -4 }, radio: 0.3, fuerza: 5, rebote: 1 }), b = S.rayo({ desde: { x: -5.5, y: 1.4, z: 2 }, dir: { x: 0.8, y: -0.1, z: -1 }, radio: 0.22, abre: 0.03, color: '#ffb070', fuerza: 4, rebote: 1 }), c = S.rayo({ desde: { x: 0, y: 3.9, z: -1 }, dir: { x: 0, y: -1, z: 0.001 }, radio: 0.4, color: '#7fd0ff', fuerza: 3 });
  const plato = S.movil(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 40), 'latón', { en: { x: 0, y: 1.5, z: -1 }, choca: true }); const pasos = []; S.alPisar(o => pasos.push(o.pie)); globalThis.pasos = pasos;
  globalThis.mundo = si => S.andares(si ? andaBola : null); const N = new THREE.Vector3(), q = new THREE.Quaternion(), f = new THREE.Vector3();
  function andaBola(dt, o, c) {   // una bola de 6 m de radio con centro en (0, −6, 0)
    N.copy(c.pos).setY(c.pos.y + 6).normalize(); c.base.premultiply(q.setFromUnitVectors(f.set(0, 1, 0).applyQuaternion(c.base), N)); f.set(o.x, 0, -o.y).applyAxisAngle(new THREE.Vector3(0, 1, 0), c.yaw).applyQuaternion(c.base); c.pos.addScaledVector(f, dt * 2).add(new THREE.Vector3(0, 6, 0)).setLength(6).sub(new THREE.Vector3(0, 6, 0)); c.enSuelo = true; c.rapidez = f.length() * 2;
  }
  return { actualizar(dt, t) { plato.position.x = Math.sin(t * 0.7) * 0.9; b.dir.set(0.8, -0.12 + Math.sin(t * 0.5) * 0.05, -1).normalize(); }, puntos: {}, piezas: { a, b, c, plato } };
}
