// Saltos dentro del camarote en la nave: qué se compila, qué se sube a la tarjeta y cuánto tarda mi código en cada fotograma.
//   node n6.mjs <preset> [raiz] [w] [dormir|terminal|balda|luz]…
import { abrirNave, S } from './nave.mjs';
const [,, preset = 'ultra', raiz = S + '/n18', w = '256', ...cual] = process.argv, toca = (k) => !cual.length || cual.includes(k);
const N = await abrirNave({ raiz, preset, w: +w, h: Math.round(+w * 9 / 16), pagina: 'index.html?intro=0', extra: () => {
  const G = WebGL2RenderingContext.prototype, F = window.__f = { log: [], fase: 'inicio', on: false }, cero = () => ({ prog: 0, tex: 0, texpx: 0, mips: 0, buf: 0, lee: 0, dib: 0, mio: 0, todos: 0, tgl: 0, que: [], quien: [] }); F.x = cero(); F.cero = cero;
  const env = (k, f) => { const o = G[k]; G[k] = function (...a) { const t = performance.now(); const r = o.apply(this, a); if (F.on) { f(F.x, a, this); F.x.tgl += performance.now() - t; } return r; }; };
  const px = (a) => { const u = a[a.length - 1]; if (u && u.width) return u.width * u.height; const n = a.filter((v) => typeof v === 'number'); return a.length >= 9 ? (a.length > 9 ? 0 : 0) || (a[4] | 0) * (a[5] | 0) : 0; };
  env('linkProgram', (x) => { x.prog++; }); env('texImage2D', (x, a) => { const u = a[a.length - 1], n = u?.width ? u.width * u.height : (a[3] | 0) * (a[4] | 0); if (u) { x.tex++; x.texpx += n; x.que.push('I' + (u.width ? u.width + 'x' + u.height : a[3] + 'x' + a[4])); } }); env('texSubImage2D', (x, a) => { const u = a[a.length - 1], W = u?.width ?? a[4], H = u?.height ?? a[5]; x.tex++; x.texpx += W * H; x.que.push(W + 'x' + H); });
  env('generateMipmap', (x) => { x.mips++; }); const by = (a) => a.find((v) => v?.byteLength)?.byteLength || 0; env('bufferData', (x, a) => { x.buf += by(a); }); env('bufferSubData', (x, a) => { x.buf += a.length > 4 ? a[4] * (a[2].BYTES_PER_ELEMENT || 1) : by(a); }); env('readPixels', (x) => { x.lee++; }); env('drawElements', (x) => { x.dib++; }); env('drawArrays', (x) => { x.dib++; });
  window.MALKEVNIA_MEDIR = true; const nombre = new WeakMap(), suyo = {};      // la nave (1.8) pone los suyos: se encadenan
  const firma = (f) => { suyo.MALKEVNIA_FIRMA?.(f); const e = new Error().stack.split('\n').slice(2, 9).map((l) => (l.match(/([\w-]+\/[\w.-]+\.js)(?:\?[^:]*)?:(\d+)/) || []).slice(1).join(':')).filter((l) => l && !/unificada\/diagnostico|three/.test(l)); nombre.set(f, e[0] || String(f).slice(0, 60)); };
  const crono = (f, ms) => { suyo.MALKEVNIA_CRONO?.(f, ms); if (!F.on) return; F.x.todos += ms; if (ms > 4) F.x.quien.push([nombre.get(f) || String(f).slice(0, 70).replace(/\s+/g, ' '), +ms.toFixed(1)]); if (/^camarote\//.test(nombre.get(f) || '')) F.x.mio += ms; };
  for (const [k, v] of [['MALKEVNIA_FIRMA', firma], ['MALKEVNIA_CRONO', crono]]) Object.defineProperty(window, k, { get: () => v, set: (f) => { suyo[k] = f; }, configurable: true });
} });
const { ev, pasos, ir } = N;
for (let i = 0; i < 600 && !(await ev(() => window.Malkevnia.diagnostico?.arranque?.some((a) => a.fase === 'lista'))); i++) { await pasos(1); await N.p.waitForTimeout(100); }
console.log(N.seg(), 'lista', JSON.stringify(await ev(() => window.Malkevnia.diagnostico.arranque.filter((a) => a.ms > 300 || !a.ms).map((a) => a.fase + ' ' + a.ms)))); await N.embarcar();
const C = 'window.Malkevnia.extensiones.camarote.camarote';
await ev(() => { const p0 = window.__pasos; window.__pasos1 = async (n, fase) => { const F = window.__f; for (let k = 0; k < n; k++) { F.x = F.cero(); F.on = true; const t = performance.now(); await p0(1); F.on = false; const x = F.x, M = window.Malkevnia, m = M.extensiones?.iluminacion?.pipeline?.motor; x.ms = performance.now() - t; x.fase = fase; x.k = k; x.modo = window.Malkevnia.extensiones.camarote?.camarote?.modo; x.luz = !!m?.sondas?.horneando; x.fotos = m?.reflejos?.pendientes || 0; F.log.push(x); } }; });
const anda = (n, fase) => ev(([n, f]) => window.__pasos1(n, f), [n, fase]);
const hasta = async (f, fase, max = 500) => { for (let i = 0; i < max; i += 5) { if (await ev(f)) return i; await anda(5, fase); } return -1; };
for (let i = 0; i < 80 && !(await ev(() => !!window.Malkevnia.extensiones.camarote?.camarote?.montado && !!window.Malkevnia.scene.getObjectByName('camarote:raiz')?.parent)); i++) await pasos(5, false);
console.log(N.seg(), 'camarote en su sitio');
if (toca('dormir') || toca('soñar')) {
await ir(48, 11.6, 0, 0, 2); await anda(6, 'pasillo'); await ir(48, 8.2, 0, -0.12, 0); await anda(12, 'entrar'); await ir(48.3, 4.9, 0.05, -0.42, 0); await anda(8, 'junto a la litera');
await ev(() => window.Malkevnia.extensiones.camarote.dormir('hexagonos')); await hasta(() => window.__ev.some((e) => e[0] === 'sleep' && e[1].phase === 'dream'), 'acostarse'); await anda(40, 'soñar');
await ev(() => window.Malkevnia.extensiones.camarote.camarote.despertar()); await hasta(() => window.Malkevnia.extensiones.camarote.camarote.modo === 'tumbado', 'despertar'); await ev(() => window.Malkevnia.extensiones.camarote.camarote.levantarse()); await hasta(() => window.Malkevnia.extensiones.camarote.camarote.modo === 'libre', 'levantarse');
}
if (toca('terminal')) {
await ir(45.5, 3.4, 0.05, -0.2, 0); await anda(5, 'junto a la mesa'); await ev(() => window.Malkevnia.extensiones.camarote.camarote.interact('terminal')); await anda(30, 'terminal: acercarse'); await ev(() => { for (const c of 'ayuda') document.dispatchEvent(new KeyboardEvent('keydown', { key: c, code: 'Key' + c.toUpperCase(), bubbles: true })); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true })); }); await anda(20, 'terminal: ayuda'); await ev(() => window.Malkevnia.extensiones.camarote.camarote.tecla({ code: 'Escape', key: 'Escape', preventDefault() {} })); await hasta(() => window.Malkevnia.extensiones.camarote.camarote.modo === 'libre', 'terminal: salir');
}
if (toca('balda')) {
await ir(50.35, 3.1, 0, -0.1, 0); await anda(8, 'junto a la balda');
for (const f of ['fav:invariantes', 'fav:monster', 'fav:cryptid']) { await ev((f) => window.Malkevnia.extensiones.camarote.camarote.interact(f), f); await anda(20, 'coger ' + f); await ev(() => window.Malkevnia.extensiones.camarote.camarote.interact()); await hasta(() => window.Malkevnia.extensiones.camarote.camarote.modo === 'libre', 'dejar ' + f); }
}
if (toca('luz')) {
await ir(48, 7.6, 0, 0, 0); await anda(5, 'en la sala'); await ev(() => window.Malkevnia.extensiones.camarote.camarote.interact('interruptor')); await anda(25, 'cambiar la luz'); await ev(() => window.Malkevnia.extensiones.camarote.camarote.interact('cuadro:ruta')); await anda(36, 'mirar un cuadro'); await ev(() => window.Malkevnia.extensiones.camarote.camarote.interact()); await hasta(() => window.Malkevnia.extensiones.camarote.camarote.modo === 'libre', 'volver del cuadro');
await ir(48, 12.5, Math.PI, 0, 0); await anda(6, 'salir');
}
const L = await ev(() => window.__f.log), fases = [...new Set(L.map((x) => x.fase))], r1 = (v) => v.toFixed(1);
console.log('fase'.padEnd(26), 'fot  mío med/máx   todos med/máx  gl med/máx   progr  tex(MPx) mips  búfer KB med/máx  dib  luz fotos');
for (const f of fases) { const l = L.filter((x) => x.fase === f), m = (k) => l.reduce((a, x) => a + x[k], 0) / l.length, M = (k) => Math.max(...l.map((x) => x[k])), s = (k) => l.reduce((a, x) => a + x[k], 0); console.log(f.padEnd(26), String(l.length).padStart(3), `${r1(m('mio'))}/${r1(M('mio'))}`.padStart(11), `${r1(m('todos'))}/${r1(M('todos'))}`.padStart(13), `${r1(m('tgl'))}/${r1(M('tgl'))}`.padStart(13), String(s('prog')).padStart(5), (s('texpx') / 1e6).toFixed(2).padStart(8), String(s('mips')).padStart(5), `${(m('buf') / 1024).toFixed(0)}/${(M('buf') / 1024).toFixed(0)}`.padStart(12), m('dib').toFixed(0).padStart(6), l.filter((x) => x.luz).length, M('fotos')); }
console.log('\nfotogramas señalados'); for (const x of L) if (x.mio > 6 || x.todos > 20 || x.prog || x.texpx > 3e5 || x.buf > 4e5) console.log(x.fase, '#' + x.k, x.modo, 'mío', r1(x.mio), 'todos', r1(x.todos), 'gl', r1(x.tgl), x.prog ? 'PROGRAMAS ' + x.prog : '', x.que.join(' ').slice(0, 120), x.quien.filter((q) => q[1] > 5).map((q) => q.join(' ')).join(' | '), 'búfer', (x.buf / 1024).toFixed(0) + ' KB');
await N.fin();
