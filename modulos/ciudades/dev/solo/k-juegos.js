// Solo esta parte de la Corona, para hornearla y mirarla en unos segundos.
import { ciudad, ficha as f } from '../../corona.js';
export const ficha = { ...f, id: 'corona-juegos', entrada: { x: -16.6, y: 0, z: -58, yaw: Math.PI / 2 } };
export const construir = (S) => ciudad(S, ['juegos']);
