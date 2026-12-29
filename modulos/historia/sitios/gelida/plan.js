// plan.js · Dónde está cada cosa de la idea de juego: las seis lentes, las hojas grandes, el libro, el espejo y el ojo de la puerta.
import { CZ } from './glaciar.js';

export const ATRIL = [0, 1.66, CZ], OJO = [12.25, 2.98, CZ];
/** `en`: el centro de la lente. `pozo`: de qué altura le cae la luz. `mira`: hacia dónde nace apuntando. */
export const LENTES = [
  { id: 'violeta', en: [-8.4, 1.5, -38.7], suelo: 0, pozo: 17, mira: [-3.0, 0.4, -44.5], tinta: '#c481ff', nota: 440 },
  { id: 'turquesa', en: [7.95, 1.5, -39.5], suelo: 0, pozo: 17, mira: [9.6, 2.2, -45.5], tinta: '#3fedff', nota: 523.25 },
  { id: 'verde', en: [-14.7, 5.95, -50], suelo: 4.5, pozo: 19, mira: [-6, 7.6, -47], tinta: '#59ffa6', nota: 659.25 },
  { id: 'rosa', en: [-8.5, 1.5, -61.1], suelo: 0, pozo: 17, mira: [-10.6, 1.9, -55.6], tinta: '#ff89d3', nota: 783.99 },
  { id: 'ambar', en: [16.3, 1.5, -50], suelo: 0, pozo: 17, mira: [15.6, 2.2, -52.4], tinta: '#ffb347', nota: 329.63 },
  { id: 'brasa', en: [1.3, 1.45, -70.2], suelo: 0, pozo: 160, mira: [-3.6, 1.0, -71.5], tinta: '#ff5a3a', nota: 261.63 },
];
/** Hojas grandes de la sala, en su bastidor. `escrita`: deja pasar la luz y proyecta lo que lleva. Sin ella, la devuelve. `gira`: se puede poner de canto. */
export const HOJAS = [
  { id: 'verso', en: [4.62, 1.56, -43.8], ancho: 1.0, alto: 1.3, hacia: [0, 1.6, CZ], escrita: 0, gira: true, pie: 0 },
  { id: 'biombo1', en: [-4.95, 1.5, -56.15], ancho: 0.98, alto: 1.7, hacia: [-8.5, 1.5, -61.1], escrita: 1, pie: 0, tuerce: 0.32 },
  { id: 'biombo2', en: [-4.14, 1.5, -55.62], ancho: 0.98, alto: 1.7, hacia: [-8.5, 1.5, -61.1], escrita: 2, pie: 0, tuerce: -0.32 },
  { id: 'biombo3', en: [-3.28, 1.5, -55.2], ancho: 0.98, alto: 1.7, hacia: [-8.5, 1.5, -61.1], escrita: 3, pie: 0, tuerce: 0.32 },
  { id: 'blanca', en: [-2.0, 6.2, -56.5], ancho: 1.7, alto: 1.15, espejo: ['verde', ATRIL], pie: null },
];
/** El libro grande: se le pasan las hojas hasta dar con la que está en blanco. */
export const LIBRO = { en: [-7.2, 1.52, -50.0], ancho: 0.86, alto: 1.12, espejo: ['rosa', ATRIL] };
