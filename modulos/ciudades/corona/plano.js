// Plano de la Corona de Vidrio: dónde está cada cosa, en metros. La calle va de z = 0 a z = −108; el sol entra por x < 0 y Verdanza queda en x > 0.
export const G = Math.PI / 180;
/** La bóveda: medio cilindro de radio R apoyado en dos muros de y0 metros, con una costilla cada `paso`. */
export const TUBO = { R: 13, y0: 4.2, z0: 0, z1: -108, paso: 4, gajo: 15 * G };
export const techo = (x, R = TUBO.R) => TUBO.y0 + Math.sqrt(Math.max(0, R * R - x * x));
/** Medidas de la calle, del centro a los lados: camino de vidrio, bordillo, arriate y acera de mantillo hasta el muro. */
export const CAMINO = 2.7, BORDE = 3.15, ARRIATE = 5.1, MURO = 12.9;
/** Puertas de los vecinos. Los más altos tienen que inclinarse para pasar, así que entran saludando. */
export const BOCA = { ancho: 5.2, alto: 7.2, marco: 0.36 };
/** `jamba`: a qué distancia del centro de la pieza acaba, por dentro, el marco de su puerta. */
export const JUEGOS = { id: 'juegos', x: -26.6, z: -58, R: 11.6, alto: 12.5, lado: -1, jamba: 11.0 };
export const VIVERO = { id: 'vivero', x: 24.6, z: -34, R: 9.6, alto: 10.8, lado: 1, jamba: 8.93 };
export const MIRADOR = { id: 'mirador', x: 26.2, z: -82, R: 9.4, alto: 14, lado: 1, jamba: 7.4 };
export const BOCAS = [JUEGOS, VIVERO, MIRADOR];
export const ASAMBLEA = { id: 'asamblea', x: 0, z: -127.2, R: 17.4, alto: 19.5, puerta: { ancho: 6.4, alto: 10.4 } };
export const MUELLE = { x: 0, z: 10.8, R: 10.4, y0: 2.6 };
export const PORTON = { ancho: 8, alto: 11.4 };
/** Por dónde se cruza del camino de vidrio a las aceras. */
export const PASOS = [-6, -20, -34, -46, -58, -70, -82, -94, -104], PASO = 3.4;
const uno = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l); };
export const SOL = uno([-0.72, 0.52, -0.46]), SOL2 = uno([-0.70, 0.555, -0.46]), GIGANTE = uno([0.80, 0.20, -0.56]), VENTANA = [-0.35, 0.42, -0.84], BRIZNA = uno([-0.5, 0.75, 0.42]);
/** ¿Cae esta z dentro de la boca de alguna pieza de ese lado? */
export const enBoca = (z, lado, sobra = 0) => BOCAS.find((b) => b.lado === lado && Math.abs(z - b.z) < BOCA.ancho / 2 + BOCA.marco + sobra);
export const enPaso = (z, sobra = 0) => PASOS.some((p) => Math.abs(z - p) < PASO / 2 + sobra);
