// Plano del campamento, en metros. La hoguera es el (0, 0); el norte es z < 0 y el este, x > 0. Los azimutes van como en una brújula: 0 al norte, 90 al este.
export const G = Math.PI / 180;
/** Las dunas se repiten cada LADO metros: quien sale por un lado entra por el otro, y siempre acaba en el mismo campamento. */
export const LADO = 288, MITAD = LADO / 2;
/** De dónde viene el viento y hacia dónde va, que es lo que peina la arena. */
export const VIENTO = (() => { const x = 0.90, z = 0.44, l = Math.hypot(x, z); return [x / l, z / l]; })();
const rumbo = (az, alza) => { const c = Math.cos(alza * G); return [Math.sin(az * G) * c, Math.sin(alza * G), -Math.cos(az * G) * c]; };
/** Violante, que se pone por el paso del noroeste. Crítico, grande y formal, al otro lado. Pifia va por libre. */
export const VIOLANTE = rumbo(-39, 10.4), CRITICO = rumbo(47, 31), VENTANA = rumbo(9, 24);
export const enRumbo = (az, r) => ({ x: Math.sin(az * G) * r, z: -Math.cos(az * G) * r });
/** Los pasos del anillo de dunas: por el del noroeste entra la última luz y por el del norte suben los faroles. */
export const PASOS = [{ az: -40, hondo: 10.4, ancho: 9.5 }, { az: 15, hondo: 8.6, ancho: 8 }, { az: 108, hondo: 6.2, ancho: 8 }, { az: 186, hondo: 9.6, ancho: 11 }];
export const HONDONADA = 33;
