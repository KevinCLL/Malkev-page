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

/** Las doce casas, en corro alrededor del fuego. az y r: dónde está; gira: cuánto se tuerce la puerta respecto a la hoguera. Entre el Paraguas y el Cubo queda libre el pasillo por donde entra el último sol. */
export const CASAS = {
  linterna: { az: 0, r: 16.2, gira: 0 }, cometa: { az: 35, r: 14.6, gira: 0.35 }, abanico: { az: 63, r: 15.6, gira: 0 }, flor: { az: 91, r: 14.4, gira: 0 }, yurta: { az: 119, r: 15.4, gira: 0 }, biombo: { az: 147, r: 14.2, gira: -0.12 },
  barco: { az: 212, r: 16.0, gira: 1.42 }, caracol: { az: 241, r: 14.8, gira: 0 }, fuelle: { az: 271, r: 15.4, gira: 0 }, paraguas: { az: 300, r: 14.0, gira: 0 }, cubo: { az: 341, r: 14.4, gira: 0.30 }, chica: { az: 262, r: 6.7, gira: 0.5 },
};
export const LLANOS = [{ x: 0, z: 0, r: 23, y: 0 }, { x: 5.5, z: 32, r: 4.2, y: 0.05 }];
