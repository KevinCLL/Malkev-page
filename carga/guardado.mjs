// Cuántos sombreadores compilados tiene guardados el navegador en un perfil, y cuánto ocupan. Chrome guarda como mucho 6 MB (en base64: 4,5 de
// verdad) para todas las páginas de un sitio, y cuando no caben tira los que hace más que no se usan.
//   import { guardado } from './guardado.mjs'; guardado(perfil) → { programas, MB }, o { carpetas } si no los guarda donde siempre
import fs from 'node:fs';
import path from 'node:path';

const peso = (d) => fs.readdirSync(d, { withFileTypes: true, recursive: true }).reduce((n, f) => { try { return n + (f.isFile() ? fs.statSync(path.join(f.parentPath ?? f.path, f.name)).size : 0); } catch { return n; } }, 0);
const MB = (b) => +(b / 1048576).toFixed(2);

export function guardado(perfil) {
  const casa = path.join(perfil, 'Default');
  try {
    const b = fs.readFileSync(path.join(casa, 'GPUCache', 'index'));
    if (b.readUInt32LE(0) === 0xc103cac3) return { programas: b.readInt32LE(8), MB: MB(Number(b.readBigInt64LE(48))) };   // el formato de siempre de la caché de Chrome («blockfile»)
  } catch { /* no está: se mira qué hay */ }
  try { return { carpetas: [perfil, casa].flatMap((d) => fs.readdirSync(d).filter((x) => /cache/i.test(x)).map((x) => `${x} ${MB(peso(path.join(d, x)))} MB`)) }; } catch { return null; }
}
