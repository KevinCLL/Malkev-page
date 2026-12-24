// guion de humo/visita.cjs (con --nombre x): dónde sale «…, anotado en el diario» al llegar a un mundo, y si tapa la ficha
module.exports = async ({ page, foto, pasos, espera, seg, movil }) => {
  const q = (f, a) => page.evaluate(f, a), n = (process.argv[process.argv.indexOf('--nombre') + 1] || 'x');
  await q(() => { window.Malkevnia.openUniverse('verdalia'); }); for (let i = 0; i < 900; i++) { await pasos(1); await espera(30); if (await q(() => !!window.Malkevnia?.modos?.instancia?.isRunning?.())) break; }
  await q(() => { window.__u = window.Malkevnia.modos.instancia; }); for (let i = 0; i < 900 && (await q(() => __u._state().travel == null)); i++) { await pasos(1); await espera(30); }
  for (let i = 0; i < 200; i++) { await q(() => { for (let j = 0; j < 4; j++) __u._step(1 / 30); }); if (await q(() => __u._state().travel == null)) break; }
  await pasos(2); await espera(600); await pasos(1);
  const r = await q(() => { const c = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top), a: Math.round(r.width), h: Math.round(r.height) }; }; const t = [...document.querySelectorAll('.mk-toast')], f = document.querySelector('.uv-card'), go = [...f.querySelectorAll('button')].filter((b) => b.getClientRects().length);
    const pisa = (a, b) => a && b && a.x < b.x + b.a && b.x < a.x + a.a && a.y < b.y + b.h && b.y < a.y + a.h; const T = t.map(c), F = c(f), V = c(document.querySelector('.mk-volver')), B = c(document.querySelector('.uv-brand'));
    return { ventana: [innerWidth, innerHeight], avisos: t.map((e, i) => [e.textContent, T[i]]), ficha: F, clase: document.querySelector('.uv-root').className, pisaFicha: T.some((x) => pisa(x, F)), pisaBotones: T.some((x) => go.some((b) => pisa(x, c(b)))), pisaVolver: T.some((x) => pisa(x, V)), pisaMarca: T.some((x) => pisa(x, B)) }; });
  console.log(seg(), JSON.stringify(r)); await foto('aviso-' + n);
};
