import { CATALOGO_API_URL } from 'astro:env/server';

/*
 * La API pública del catálogo (packages/catalogo), que es la base de datos que se lleva desde la consola del
 * capitán. Hay quien la usa si CATALOGO_API_URL está definida: la bitácora (lib/bitacora.ts) y la colección que
 * enseña la nave (lib/coleccion.ts).
 */
const API = (CATALOGO_API_URL ?? '').replace(/\/+$/, '');
/** Con el catálogo hay comentarios (su API se publica en /api/v1 del mismo dominio). */
export const hayCatalogo = API !== '';

/** Para /api/salud: ¿responde la API del catálogo? */
export async function catalogoVivo(): Promise<boolean> {
  if (!API) return false;
  try {
    return (await fetch(API, { signal: AbortSignal.timeout(2000) })).ok;
  } catch {
    return false;
  }
}

/** Lo justo para que una ráfaga de visitas no repita la misma petición, sin que lo recién publicado tarde en verse. */
const TTL_MS = 5_000;
const memoria = new Map<string, { hasta: number; valor: unknown }>();
/** Las que están en camino: quien pide lo mismo a la vez espera la misma respuesta. */
const enCamino = new Map<string, Promise<unknown>>();
/** Si la API falla, no se vuelve a intentar hasta pasado este momento (evita esperar en cada visita). */
let apiCaidaHasta = 0;

/** GET a la API con caché corta. Devuelve null en un 404 y lanza en cualquier otro fallo. */
export async function api<T>(ruta: string): Promise<T | null> {
  const guardado = memoria.get(ruta);
  if (guardado && guardado.hasta > Date.now()) return guardado.valor as T | null;
  if (apiCaidaHasta > Date.now()) throw new Error('caída hace menos de 30 s');
  let peticion = enCamino.get(ruta) as Promise<T | null> | undefined;
  if (!peticion) {
    peticion = pedir<T>(ruta).finally(() => enCamino.delete(ruta));
    enCamino.set(ruta, peticion);
  }
  return peticion;
}

async function pedir<T>(ruta: string): Promise<T | null> {
  let valor: T | null;
  try {
    const r = await fetch(`${API}${ruta}`, { signal: AbortSignal.timeout(4000), headers: { Accept: 'application/json' } });
    if (r.status !== 404 && !r.ok) throw new Error(`HTTP ${r.status} en ${ruta}`);
    valor = r.status === 404 ? null : ((await r.json()) as T);
  } catch (e) {
    apiCaidaHasta = Date.now() + 30_000;
    throw e;
  }
  if (memoria.size > 500) memoria.clear();
  memoria.set(ruta, { hasta: Date.now() + TTL_MS, valor });
  return valor;
}
