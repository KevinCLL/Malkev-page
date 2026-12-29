// Solo esta parte de la Corona, para hornearla y mirarla en unos segundos.
import { ciudad, ficha as f } from '../../corona.js';
export const ficha = { ...f, id: 'corona-muelle', entrada: { x: 0, y: 0, z: 12, yaw: 0 } };
export const construir = (S) => ciudad(S, ['muelle']);
