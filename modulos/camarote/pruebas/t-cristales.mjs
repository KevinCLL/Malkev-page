// Capas HTML de la nave que llevan cristal (backdrop-filter) y no se ven porque su opacity es 0: Chrome las dibuja igual en cada fotograma, y la primera
// vez compila programas suyos. Con visibility:hidden no pasa.      NAVE=<nave construida> node t-cristales.mjs [movil]
import { abrirNave, S } from './nave.mjs'; const movil = process.argv.includes('movil');
const N = await abrirNave({ raiz: process.env.NAVE || S + '/n191f', pagina: 'index.html?intro=0', preset: 'bajo', w: 640, h: 360, movil }), { ev, pasos } = N;
const mira = () => ev(() => { const l = []; for (const e of document.querySelectorAll('*')) { const c = getComputedStyle(e), f = c.backdropFilter || c.webkitBackdropFilter; if (!f || f === 'none' || c.visibility !== 'visible' || !e.getClientRects().length) continue; let o = 1; for (let q = e; q && q.nodeType === 1; q = q.parentElement) o *= +getComputedStyle(q).opacity; const r = e.getBoundingClientRect(); l.push([o, (e.id ? '#' + e.id : '') + [...e.classList].map((x) => '.' + x).join(''), f, `${Math.round(r.width)}x${Math.round(r.height)}`]); } return l; });
const di = (n, l) => { const no = l.filter((x) => !x[0]); console.log(`— ${n}: ${l.length} con cristal, ${no.length} de ellas invisibles`); for (const x of no) console.log('   ', x.slice(1).join('  ')); return no; };
await pasos(5, false); const a = di('al acabar de montarse', await mira()); await N.embarcar(); await pasos(40, false); await N.p.waitForTimeout(1500); const b = di('ya a bordo', await mira());
await N.fin(); process.exitCode = [...a, ...b].some((x) => /cmr-/.test(x[1])) ? 1 : 0;
