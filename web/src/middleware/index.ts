import { sequence } from 'astro:middleware';
import { cabeceras } from './cabeceras';

// Cadena de middlewares: cada pieza en su fichero y aquí solo el orden.
export const onRequest = sequence(cabeceras);
