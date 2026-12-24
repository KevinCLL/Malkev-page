// node monta.mjs <prefijo> <cuántos>: pide la ficha de cada planeta igual que al montar el sistema, con los mundos exóticos registrados.
// Dice qué tipos fallan y con qué semillas; con la protección de generador.js no debería salir ninguno.
import * as P from './modulos/planetas-procedurales/planetas.js';
import { REGISTRO_EXOTICOS } from './modulos/mundos-exoticos/mundos-exoticos.js';
import { systemSpec } from './modulos/sistemas-estelares/generador.js';
P.registerPlanetTypes(REGISTRO_EXOTICOS);
const [pre = 's', N = 1500] = process.argv.slice(2), malos = {}, sistemas = new Set(); let planetas = 0, exoticos = 0;
for (let i = 0; i < N; i++) for (const p of systemSpec(pre + i).planetas) {
  planetas++; const t = p.planetOpts?.tipo; if (t && !P.PLANET_TYPES[t]) exoticos++;
  try { P.planetSpec(p.planetSeed, p.planetOpts || {}); } catch (e) { sistemas.add(pre + i); (malos[`${t} · ${e.message}`] ??= []).push(pre + i); }
}
console.log(N, 'sistemas,', planetas, 'planetas,', exoticos, 'exóticos; sistemas con algún fallo:', sistemas.size);
for (const k in malos) console.log(malos[k].length, k, malos[k].slice(0, 10).join(' '));
