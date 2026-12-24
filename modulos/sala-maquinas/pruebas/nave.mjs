// Prueba la sala dentro de la nave unificada: actualiza el módulo en la copia local de la nave, la sirve y lanza visita.cjs.
// Uso: node pruebas/nave.mjs --guion pruebas/guion-nave.cjs --out pruebas/capturas/nave [--preset alto] [--movil] …
import { servir } from './servidor.mjs';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
const aqui = dirname(fileURLToPath(import.meta.url)), sm = resolve(aqui, '..'), nave = process.env.NAVE || resolve(sm, '../nave');
if (!process.env.SIN_COPIAR) execFileSync('sh', [resolve(sm, 'herramientas/empaquetar.sh'), resolve(nave, 'modulos/sala-maquinas')]);
const S = await servir(nave);
const h = spawn(process.execPath, [resolve(aqui, 'visita.cjs'), S.url + '/index.html' + (process.env.HASH || ''), ...process.argv.slice(2)], { stdio: 'inherit', cwd: sm });
h.on('exit', c => { S.cerrar(); process.exit(c ?? 1); });
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { h.kill('SIGTERM'); process.exit(1); });
setTimeout(() => { console.log('(se acabó el tiempo)'); h.kill('SIGTERM'); }, 1000 * (process.env.TOPE || 100)).unref();
