// Solo esta parte de la Corona, para hornearla y mirarla en unos segundos.
import { ciudad, ficha as f } from '../../corona.js';
export const ficha = { ...f, id: 'corona-mirador', entrada: { x: 18.4, y: 0, z: -82, yaw: -Math.PI / 2 } };
export const construir = (S) => ciudad(S, ['mirador']);
