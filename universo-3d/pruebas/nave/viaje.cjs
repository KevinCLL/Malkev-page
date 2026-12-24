// guion: el viaje completo dentro de la nave: entrar, los siete mundos uno tras otro, volver, entrar otra vez directo a Izaro y salir en pleno salto
module.exports = async ({ page, foto, pasos, espera, seg, movil }) => {
  const q = (f, a) => page.evaluate(f, a), ok = (n, c, x = '') => console.log(seg(), (c ? 'ok    ' : 'FALLO ') + n + (x !== '' ? ' · ' + x : ''));
  const pre = movil ? 'm' : 'v';
  await q(() => { // qué se enlaza y qué se estrena, y paradas de la página
    const P = WebGL2RenderingContext.prototype, L = window.__gl = { links: 0, uses: new WeakSet(), nuevos: 0 };
    const link = P.linkProgram, use = P.useProgram; P.linkProgram = function (p) { L.links++; return link.call(this, p); }; P.useProgram = function (p) { if (p && !L.uses.has(p)) { L.uses.add(p); L.nuevos++; } return use.call(this, p); };
  });
  const abrir = async (p) => { const t = Date.now(); await q((p) => { window.Malkevnia.openUniverse(p); }, p); let listo = 0; for (let i = 0; i < 900; i++) { await pasos(1); await espera(30); if (await q(() => !!window.Malkevnia?.modos?.instancia?.isRunning?.())) { listo = Date.now() - t; break; } } await q(() => { window.__u = window.Malkevnia.modos.instancia; }); return listo; };
  const st = () => q(() => { const s = __u._state(), v = (e) => !!e && getComputedStyle(e).visibility !== 'hidden' && +getComputedStyle(e).opacity > 0.05; return { cur: s.current, viaja: s.travel && s.travel.i, espera: s.waiting, listos: s.done.length, luces: (() => { let n = 0; __u.scene.traverseVisible((o) => { if (o.isPointLight) n++; }); return n; })(), pases: __u.composer.passes.map((p) => p.name || p.constructor.name).join(','), ficha: v(document.querySelector('.uv-card')), nombre: document.querySelector('.uv-card h1')?.textContent, rumbo: document.querySelector('[data-k=warpTo]')?.textContent }; });
  const ms = await abrir(); ok('se abre el universo', ms > 0, ms + ' ms (dibujando por software)'); await pasos(2); await foto(pre + '-0-abre'); let s = await st(); ok('el primer salto sale nada más abrir', s.viaja === 0 || s.espera === 0, JSON.stringify(s));
  // los siete, uno tras otro: el primero sale solo y los demás con «Siguiente»
  const nombres = ['Thalassa', 'Verdalia', 'Brasa Menor', 'Gélida', 'Opalia', 'Izaro', 'El Abismo'];
  for (let k = 0; k < 7; k++) {
    const antes = await q(() => ({ e: __gl.links, n: __gl.nuevos }));
    if (k) { if (movil) await page.tap('.uv-root [data-k="next"]'); else await page.keyboard.press('ArrowRight'); await pasos(1); }
    for (let i = 0; i < 600; i++) { s = await st(); if (s.viaja != null) break; await pasos(1); await espera(60); }
    ok('sale hacia ' + nombres[k], s.viaja === k, s.rumbo);
    for (let i = 0; i < 90; i++) { await q(() => { for (let j = 0; j < 6; j++) __u._step(1 / 30); }); if (i % 6 === 0) await pasos(1); s = await st(); if (s.viaja == null) break; if (i === 26 && k === 1) await foto(pre + '-salto'); }
    await q(() => { for (let j = 0; j < 120; j++) __u._step(1 / 30); }); await pasos(2); await espera(700); await foto(pre + '-' + (k + 1) + '-' + ['thalassa', 'verdalia', 'brasa', 'gelida', 'opalia', 'izaro', 'abismo'][k]);
    s = await st(); const d = await q(() => ({ e: __gl.links, n: __gl.nuevos })); ok('llega a ' + nombres[k], s.cur === k && s.ficha, `ficha «${s.nombre}» · ${s.listos} mundos listos · ${s.luces} luces puntuales · enlaces +${d.e - antes.e}, estrenos +${d.n - antes.n}`);
  }
  for (let i = 0; i < 1200 && !(await q(() => __u._state().done.length === 7)); i++) { await pasos(1); await espera(40); }
  ok('los siete preparados', (await st()).listos === 7, (await st()).pases);
  // otra vuelta entera con todo listo: no debe aparecer ningún programa nuevo (salvo los de un fenómeno)
  const a = await q(() => ({ e: __gl.links, n: __gl.nuevos, f: !!window.Malkevnia.fenomenos?.actual })); await q(() => { try { window.Malkevnia.fenomenos.actual.clima(false); window.Malkevnia.fenomenos.actual.terminarTodos(true); } catch (e) { /* sin fenómenos */ } });
  for (let k = 0; k < 7; k++) { await q((k) => __u.goToPlanet(k), k); for (let i = 0; i < 70; i++) { await q(() => { for (let j = 0; j < 6; j++) __u._step(1 / 30); }); if (i % 8 === 0) await pasos(1); if ((await st()).viaja == null) break; } }
  const b = await q(() => ({ e: __gl.links, n: __gl.nuevos })); ok('segunda vuelta sin compilar nada', b.e === a.e && b.n === a.n, `+${b.e - a.e} enlaces, +${b.n - a.n} estrenos`);
  // volver a la nave
  const salir = async () => { if (movil) await page.tap('#uniWrap .mk-volver'); else await page.keyboard.press('Escape'); for (let i = 0; i < 200; i++) { await pasos(1); await espera(40); if (await q(() => !document.getElementById('uniWrap') && window.Malkevnia.modos.actual === 'nave')) return true; } return false; };
  ok('vuelve a la nave', await salir()); await espera(700); await pasos(6); await espera(500); await foto(pre + '-8-vuelta');
  const n = await q(() => ({ modo: window.Malkevnia.modos.actual, raiz: document.querySelectorAll('.uv-root').length, lienzos: document.querySelectorAll('canvas').length, telon: getComputedStyle(document.getElementById('fade')).opacity })); ok('sin restos del universo', n.raiz === 0, JSON.stringify(n));
  // directo a Izaro, y salir en pleno salto
  const ms2 = await abrir('izaro'); for (let i = 0; i < 900; i++) { s = await st(); if (s.viaja === 5) break; await pasos(1); await espera(30); } ok('directo a Izaro', s.viaja === 5, ms2 + ' ms · ' + s.rumbo);
  await q(() => { for (let j = 0; j < 120; j++) __u._step(1 / 30); }); await pasos(1); await foto(pre + '-9-izaro-salto'); ok('sale en pleno salto', await salir());
  // y salir mientras todavía carga
  await q(() => { window.Malkevnia.openUniverse('gelida'); }); for (let i = 0; i < 40; i++) { await pasos(1); await espera(30); if (await q(() => !!document.querySelector('#uniWrap .uv-root'))) break; }
  for (let i = 0; i < 900; i++) { await pasos(1); await espera(30); if (await q(() => !!window.Malkevnia?.modos?.instancia?.isRunning?.())) break; } ok('sale recién abierto', await salir()); await espera(600); await pasos(4); await foto(pre + '-10-vuelta');
};
