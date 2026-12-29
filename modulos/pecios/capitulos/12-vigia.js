// 12-vigia.js · «Novedad». En construcción.
import { crearSonda } from '../personajes/sondas.js';
import { ponerGato } from '../personajes/gato.js';
import { crearRecuerdo } from '../historia/recuerdos.js';
import { trasterillo } from '../../pecios/trastero-lejos.js';
export const capitulo = {
  id: 'vigia', n: 12, titulo: 'Novedad', sonda: 'vigia', recuerdo: 'vigia', senal: { texto: 'Sin novedad. Sigo mirando.', dial: 0.56 },
  mundo: { nombre: 'El Trastero', donde: 'La última órbita tranquila de El Abismo', modelo: trasterillo, aspecto: { giro: 0 } },
  sitio: () => import('../../pecios/trastero.js'), luz: new URL('../../pecios/trastero.luz.json', import.meta.url).href,
  async pista() {}, viaje: { charla: [] },
  preparar(S, { puntos }) { const p = puntos.sonda; return { sonda: crearSonda(S, 'vigia', { en: { x: p.x, y: 0, z: p.z, ry: Math.PI }, zona: 'mirador' }), linterna: crearSonda(S, 'linterna', { en: { x: -0.4, y: 0.4, z: -18.4, ry: 0 }, zona: 'mirador', choca: false }), gato: ponerGato(S, { en: { x: 0.4, y: 0, z: -13 }, zona: 'mirador' }) }; },
  async jugar(C) { await C.paso('uno', async () => { await C.espera(1e6); }); },
};
