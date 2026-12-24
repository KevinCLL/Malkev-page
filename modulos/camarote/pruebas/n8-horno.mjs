// Comprueba la luz guardada de la nave con el camarote de ahora: cuántas piezas encajan antes, la calcula de nuevo y cuántas encajan después.
//   node n8-horno.mjs <preset> [raiz]      (escribe en <raiz>/unificada/horno/, que es la nave de prueba)
import { abrirNave, S } from './nave.mjs'; import fs from 'fs'; import zlib from 'zlib';
const [,, preset = 'alto', raiz = S + '/n18'] = process.argv, cal = { bajo: 'baja', medio: 'media', alto: 'alta' }[preset], abre = (extra) => abrirNave({ raiz, preset, w: 480, h: 270, pagina: 'index.html?intro=0', solo: ['camarote'], extra });
const mira = async (t) => { const N = await abre(() => { window.MALKEVNIA_MEDIR = false; }); for (let i = 0; i < 200 && !(await N.ev(() => window.Malkevnia.extensiones?.camarote?.camarote?.montado)); i++) { await N.pasos(1); await N.p.waitForTimeout(100); } console.log(preset, t, JSON.stringify(await N.ev(() => window.MALKEVNIA_HORNO.piezas))); await N.b.close(); N.srv.close(); };
await mira('antes');
{ const N = await abre(() => { window.MALKEVNIA_HORNO_NOTA = true; }); for (let i = 0; i < 1200 && !(await N.ev(() => !!window.MALKEVNIA_HORNO?.nota('camarote'))); i++) { await N.pasos(1); await N.p.waitForTimeout(100); }
  const r = await N.ev(() => ({ calidad: window.Malkevnia.calidad(), nota: window.MALKEVNIA_HORNO.nota('camarote') })); await N.b.close(); N.srv.close(); if (r.calidad !== cal) throw new Error(cal + ' ' + r.calidad);
  const t = `// Luz del camarote en calidad ${cal}. Lo genera humo/hornear.cjs: no se edita a mano.\nexport default ${JSON.stringify(r.nota)};\n`; fs.writeFileSync(`${raiz}/unificada/horno/camarote-${cal}.js`, t); console.log(preset, 'calculada:', r.nota.piezas.length, 'piezas', r.nota.piezas.reduce((a, q) => a + q[0], 0), 'vértices', (t.length / 1024).toFixed(0), 'KB,', (zlib.gzipSync(t).length / 1024).toFixed(0), 'KB comprimido'); }
await mira('después');
