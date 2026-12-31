// taller.mjs · Construye un sitio en node, sin navegador, y dice de qué línea sale cada pieza. Lo usa piezas.mjs.
// Monta una carpeta de enlaces (/tmp/taller, o TALLER=…) con la historia de esta rama y, para lo que no esté en ella (ciudades, pecios, three), la carpeta común: así un sitio encuentra siempre el mismo motor.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const MIO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..'), COMUN = '/mnt/project-files', T = process.env.TALLER || '/tmp/taller', liga = (de, a) => { if (path.resolve(de) === path.resolve(a)) return; try { if (fs.readlinkSync(a) === de) return; fs.unlinkSync(a); } catch (e) { if (e.code === 'EINVAL') return; } fs.symlinkSync(de, a); };
fs.mkdirSync(T + '/modulos', { recursive: true }); liga(COMUN + '/malkevnia-unificada', T + '/malkevnia-unificada'); for (const n of ['historia', 'ciudades', 'pecios']) liga(fs.existsSync(`${MIO}/${n}`) ? `${MIO}/${n}` : `${COMUN}/modulos/${n}`, `${T}/modulos/${n}`);
process.env.MALKEVNIA_THREE ||= T + '/malkevnia-unificada/three'; await import(T + '/modulos/historia/horno/tres.mjs');
export const THREE = await import(T + '/malkevnia-unificada/three/build/three.module.js'), { crearS } = await import(T + '/modulos/historia/motor/sitio.js'), { matriz } = await import(T + '/modulos/historia/motor/obra.js');
/** Un fichero dicho como se quiera: sitios/telmo.js, ../ciudades/coro.js o su ruta entera. */
export const busca = f => { const n = f.replace(/^.*modulos\//, '').replace(/^(\.\.?\/)+/, ''), c = [`${T}/modulos/${n}`, `${T}/modulos/historia/${n}`, path.resolve(f)].find(x => fs.existsSync(x)); if (!c) throw new Error('no encuentro ' + f); return c; };
const deDonde = () => new Error().stack.split('\n').slice(3, 10).map(x => x.trim().replace(/.*modulos\//, '').replace(/\)$/, '')).filter(x => !/taller\.mjs|pruebas\/reves|motor\/sitio\.js|node:|<anonymous>/.test(x)).slice(0, 4);
/** El sitio construido y todas sus piezas, también las de los móviles: { geo, mt, M (dónde está), de (de qué líneas sale), id }. `doble`: la copia quieta de un móvil con `hornea`, que solo está para la luz; `r`: el hueso de un móvil. */
export async function construye(f) {
  const m = await import(pathToFileURL(busca(f)).href), { S, R } = crearS({ ficha: m.ficha }), sueltas = [], pilas = [], { pieza, movil } = S;
  S.movil = (g, mt, op = {}) => { const de = deDonde(), r = movil(g, mt, op), l = Array.isArray(g) ? g : [[g, mt]]; r.updateMatrixWorld?.(true); l.forEach(([geo, q, en], k) => sueltas.push({ geo, mt: q || {}, M: en ? r.matrixWorld.clone().multiply(matriz(en)) : r.matrixWorld, id: `móvil «${op.id || (Array.isArray(g) && mt?.id) || r.nombre || ''}» parte ${k}`, de, r })); return r; };
  S.pieza = (...a) => { const n = R.obra.piezas.length, de = deDonde(), r = pieza(...a); for (let i = n; i < R.obra.piezas.length; i++) pilas[i] = de; return r; };
  await m.construir(S); return { m, S, R, id: m.ficha.id, fijas: R.obra.piezas.length, piezas: [...R.obra.piezas.map((p, i) => ({ geo: p.geo, mt: p.mt, M: p.M, id: p.zona, de: pilas[i] || [], doble: !!p.movil })), ...sueltas] };
}
