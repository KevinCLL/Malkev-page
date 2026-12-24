// Generado por construir.py: filmoteca real de Malkev (la del módulo sala-cine).
import { FILMOTECA, cargarFilmoteca } from '../modulos/sala-cine/filmoteca.js';
export { FILMOTECA };
export const CINE = cargarFilmoteca(new URL('../modulos/sala-cine/filmoteca/', import.meta.url).href);
