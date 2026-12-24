import type { APIRoute } from 'astro';
import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { postsDeLaNave } from '../../lib/bitacora';
import { coleccionDeLaNave } from '../../lib/coleccion';
import { DIR_MODULOS } from '../../lib/modulos';
import { NAVE_UNIFICADA } from '../../lib/salas';

const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
  '.bin': 'application/octet-stream',
  '.wasm': 'application/wasm',
  '.ktx2': 'image/ktx2',
  '.hdr': 'application/octet-stream',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.txt': 'text/plain; charset=utf-8',
};

/** Ruta absoluta y etiqueta (tamaño + fecha) de un fichero de modulos/, o null si no está. */
async function localizar(rel: string): Promise<{ fichero: string; etag: string } | null> {
  const fichero = join(DIR_MODULOS, rel);
  if (rel.startsWith('..') || !fichero.startsWith(DIR_MODULOS + sep)) return null;
  try {
    const st = await stat(fichero);
    return st.isFile() ? { fichero, etag: `W/"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"` } : null;
  } catch {
    return null;
  }
}

/**
 * Lo que la nave lee de la base de datos en vez de su fichero: las entradas de la bitácora, y la colección del cine,
 * la biblioteca, las Kallax y el ordenador. Null si vale el fichero.
 */
async function deAhora(rel: string): Promise<string | null> {
  if (!rel.startsWith(`${NAVE_UNIFICADA}/`)) return null;
  const enLaNave = rel.slice(NAVE_UNIFICADA.length + 1);
  if (enLaNave !== 'modulos/bitacora/posts.json') return coleccionDeLaNave(enLaNave);
  const posts = await postsDeLaNave();
  return posts && JSON.stringify(posts);
}

// Sirve los ficheros de `modulos/` (la nave unificada y los módulos sueltos) sin salirse de esa
// carpeta. El navegador los guarda, pero pregunta cada vez (no-cache) y, si no han cambiado, recibe
// un 304 sin cuerpo: las láminas de portadas pesan cientos de KB cada una. Con un plazo fijo, al
// poner una versión nueva de la nave se mezclarían sus ficheros con los de la anterior.
export const GET: APIRoute = async ({ params, request }) => {
  const rel = normalize(params.ruta ?? '').replace(/\\/g, '/').replace(/^\/+/, '');
  const tipo = TIPOS[extname(rel).toLowerCase()];
  if (!tipo || rel.startsWith('..')) return new Response('No encontrado', { status: 404 });
  const cuerpo = await deAhora(rel);
  if (cuerpo !== null) {
    const etag = `W/"${createHash('sha256').update(cuerpo).digest('base64url').slice(0, 22)}"`;
    const cabeceras = { 'Content-Type': tipo, 'Cache-Control': 'no-cache', ETag: etag };
    const igual = request.headers.get('if-none-match') === etag;
    return new Response(igual ? null : cuerpo, { status: igual ? 304 : 200, headers: cabeceras });
  }
  const f = await localizar(rel);
  if (!f) return new Response('No encontrado', { status: 404 });
  const cabeceras = { 'Content-Type': tipo, 'Cache-Control': 'no-cache', ETag: f.etag };
  if (request.headers.get('if-none-match') === f.etag) return new Response(null, { status: 304, headers: cabeceras });
  return new Response(new Uint8Array(await readFile(f.fichero)), { headers: cabeceras });
};
