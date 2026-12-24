// Sustitutos de caja para probar la integración antes de que esté la maquinaria de verdad.
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z), mat = new THREE.MeshStandardMaterial({ color: 0x3b3260, roughness: .45, metalness: .7 });
const caja = (w, h, d, y = h / 2, z = 0) => { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(0, y, z); g.add(m); return g; };
const base = (group, colision, extra) => ({ group, colision, update() {}, dispose() {}, ...extra });
export const crearBomba = () => base(caja(1.1, .9, .8), [-.55, -.4, .55, .4], { puntoRearme: V(-.3, .9, .42), conexiones: { salida: { pos: V(-.2, .95, 0), dir: V(0, 1, 0) }, entrada: { pos: V(.6, .4, 0), dir: V(1, 0, 0) } } });
export const crearIntercambiador = ({ largo, radio }) => base(caja(largo, radio * 2, radio * 2, .8), [-largo / 2, -radio, largo / 2, radio], { conexiones: { entrada: { pos: V(largo / 2 - .3, 1.3, 0), dir: V(0, 1, 0) }, salida: { pos: V(-largo / 2 + .3, 1.3, 0), dir: V(0, 1, 0) } } });
export const crearEsferaCombustible = ({ radio }) => base(caja(radio * 1.6, 1.3, radio * 1.6), [-radio, -radio, radio, radio], { conexiones: { salida: { pos: V(0, 1.4, 0), dir: V(0, 1, 0) } } });
export const crearBancoCondensadores = ({ ancho, alto, fondo }) => base(caja(ancho, alto, fondo), [-ancho / 2, -fondo / 2, ancho / 2, fondo / 2]);
export const crearTobera = () => base(caja(2.2, 2.2, .3, 1.5, .15), [-1.1, 0, 1.1, .35], { conexiones: { entrada: { pos: V(0, 2.6, .2), dir: V(0, 1, 0) } } });
export const crearConsola = ({ ancho, fondo, plana = true }) => { const g = caja(ancho, .9, fondo); const q = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -1.1); return base(g, [-ancho / 2, -fondo / 2, ancho / 2, fondo / 2], { camaGato: V(0, 1.05, -.22), puntoTurno: V(-1.3, 1.0, .25), puntoRegulador: V(1.8, .95, .3), ranuras: plana ? [-.75, -.05, .6, 1.2].map(x => ({ pos: V(x, 1.0, .28), quat: q, ancho: .55, alto: .28 })) : [] }); };
export const crearSoporteValvula = () => { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(.2, .2, .2), mat), e = new THREE.Object3D(); e.position.z = .24; g.add(m, e); return base(g, null, { ejeVolante: e }); };
export const crearBandejaCables = () => base(new THREE.Group());
export const crearArmario = ({ ancho, alto, fondo }) => base(caja(ancho, alto, fondo), [-ancho / 2, -fondo / 2, ancho / 2, fondo / 2]);
export const crearRejilla = () => base(new THREE.Group());
