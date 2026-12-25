// Los sombreadores del camarote: cuántos son y cuándo se piden, comparado con cuándo acaba la sala.   node t-programas.mjs [nave] [preset]
import { abrirNave, S } from './nave.mjs';
const [,, raiz = S + '/n19h', preset = 'alto'] = process.argv;
const N = await abrirNave({ raiz, preset, w: 480, h: 270, pagina: 'index.html?intro=0', extra: () => {
  window.MALKEVNIA_MEDIR = false; window.__P = { pedidos: [], tandas: [] };
  const L = WebGL2RenderingContext.prototype.linkProgram; WebGL2RenderingContext.prototype.linkProgram = function (p) { __P.pedidos.push(Math.round(performance.now())); return L.call(this, p); };
} });
const r = await N.ev(() => ({ tandas: window.Malkevnia.adelanto?.res?.tandas, enlaces: __P.pedidos.length, programas: window.Malkevnia.renderer.info.programs.length, mios: window.Malkevnia.renderer.info.programs.filter((p) => /camarote|cmr/i.test(p.name + (p.cacheKey || ''))).map((p) => p.name + '×' + p.usedTimes) , visible: window.Malkevnia.extensiones.camarote?.camarote?.grupo?.parent?.visible, fases: (window.Malkevnia.diagnostico?.arranque || []).filter((x) => /camarote|módulos|sombreadores|lista/.test(x.fase)).map((x) => [x.fase.trim(), x.desde, x.ms]) }));
console.log(JSON.stringify(r.fases)); console.log('enlaces', r.enlaces, 'programas', r.programas, 'grupo a la vista', r.visible); for (const t of r.tandas || []) console.log('  ', t.id.padEnd(20), t.programas, 'programas', t.ms, 'ms'); console.log(JSON.stringify(r.mios).slice(0, 700)); console.log('AVISOS', JSON.stringify(N.errores || N.avisos || []).slice(0, 500));
await N.b.close(); N.srv.close();
