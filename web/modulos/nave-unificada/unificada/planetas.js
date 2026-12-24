// Catálogo único de planetas de La Malkevnia.
// Hay tres sistemas que nacieron por separado y se pisan de nombre:
//   - universo-3d (viaje desde la mesa holográfica): thalassa, verdalia, brasa, gelida, opalia, izaro, abismo
//   - vuelo-libre (mandos del puente): izaro, thalassa, gelida, brasa, aurea, duna
//   - planetas-hobby (museos de superficie): verdanza, carmesi, thalassa, gelida, izaro, nix-aurea, lumen
// Este catálogo da un id canónico a cada mundo y enlaza los tres, para que pasar de uno a otro
// (llegar a un planeta en el universo → descender a su museo) lleve siempre al sitio correcto.

export const PLANETAS = [
  { id: 'thalassa', nombre: 'Thalassa', hobby: 'Cine', museo: 'thalassa', universo: 'thalassa', vuelo: 'thalassa', sala: 'proyeccion' },
  { id: 'verdanza', nombre: 'Verdanza', hobby: 'Juegos de mesa', museo: 'verdanza', universo: 'verdalia', vuelo: 'izaro', sala: 'juegos' },
  { id: 'carmesi', nombre: 'Carmesí', hobby: 'Videojuegos', museo: 'carmesi', universo: 'brasa', vuelo: null, sala: 'recreativa' },
  { id: 'gelida', nombre: 'Gélida', hobby: 'Libros y manga', museo: 'gelida', universo: 'gelida', vuelo: 'gelida', sala: 'biblioteca' },
  { id: 'izaro', nombre: 'Izaro', hobby: 'Rol · Proyecto Arca', museo: 'izaro', universo: 'izaro', vuelo: 'duna', sala: 'juegos' },
  { id: 'nix-aurea', nombre: 'Nix Áurea', hobby: 'Música', museo: 'nix-aurea', universo: 'opalia', vuelo: null, sala: 'recreativa' },
  { id: 'lumen', nombre: 'Lumen', hobby: 'Bitácora', museo: 'lumen', universo: 'abismo', vuelo: 'aurea', sala: 'bitacora' },
];

// Notas de los enlaces que no son evidentes:
// - verdalia (universo, mundo verde) → Verdanza, el prado de las Kallax.
// - brasa (universo, mundo de lava rojiza) → Carmesí, el salón de neón de los videojuegos.
// - opalia (universo, irisado) → Nix Áurea, el escenario dorado de la música.
// - abismo (universo, el borde oscuro) → Lumen, el faro de la bitácora que guía en la oscuridad.
// - En el vuelo libre, Izaro es el mundo de los juegos de mesa y Duna Violeta el del rol; Aurea guarda la bitácora.
//   Brasa Menor (manga y cómic) no tiene museo propio: se enlaza con Gélida (libros y manga).
const VUELO_EXTRA = { brasa: 'gelida' };

const porIdMap = new Map(PLANETAS.map(p => [p.id, p]));
const deUniversoMap = new Map(PLANETAS.map(p => [p.universo, p]));
const deVueloMap = new Map(PLANETAS.filter(p => p.vuelo).map(p => [p.vuelo, p]));
for (const [v, id] of Object.entries(VUELO_EXTRA)) deVueloMap.set(v, porIdMap.get(id));

export const catalogo = {
  lista: PLANETAS,
  porId: id => porIdMap.get(id) || null,
  /** id del universo-3d → planeta canónico */
  deUniverso: id => deUniversoMap.get(id) || null,
  /** id del vuelo libre → planeta canónico */
  deVuelo: id => deVueloMap.get(id) || null,
  /** id canónico, de universo o de vuelo → id del museo de planetas-hobby */
  museo: id => (porIdMap.get(id) || deUniversoMap.get(id) || deVueloMap.get(id))?.museo || null,
  /** ruta del universo en orden (ROUTE_IDS de universo-3d) */
  rutaUniverso: ['thalassa', 'verdalia', 'brasa', 'gelida', 'opalia', 'izaro', 'abismo'],
};

export default catalogo;
