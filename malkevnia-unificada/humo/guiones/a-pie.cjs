// A pie por un planeta, con la interfaz de la nave encima: que ninguna caja pise a otra y que los botones táctiles se puedan tocar.
//   ID=helado--ventisquero node humo/visita.cjs URL --preset bajo --movil --ancho 390 --alto 844 --guion humo/guiones/a-pie.cjs
module.exports = async ({ page, foto, espera, movil }) => {
  const id = process.env.ID || 'helado--ventisquero'; let mal = 0; const di = (bien, que, extra = '') => { if (!bien) mal++; console.log(bien ? 'ok   ' : 'FALLO', que, extra); };
  const ev = (f, a) => page.evaluate(f, a);
  await ev(id => { window.__libre(true); const M = window.Malkevnia; M.bus.on('modeready', d => { window.__listo = d.mode; }); M.bus.emit('destino', { modo: 'superficie', id }); }, id);
  await page.waitForFunction(() => window.__listo === 'superficie', null, { timeout: 120000 });
  await ev(() => { for (const t of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(t, { code: 'Space', key: ' ', bubbles: true })); });   // se salta la bajada
  await page.waitForFunction(() => document.querySelector('.sp-hud') && !document.querySelector('.sp-hud').classList.contains('sp-encine'), null, { timeout: 120000 });
  const cajas = () => ev(() => {
    const ve = e => { for (let x = e; x && x !== document.documentElement; x = x.parentElement) { const s = getComputedStyle(x); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < .05) return false; } const b = e.getBoundingClientRect(); return b.width > 2 && b.height > 2; };
    const l = {}, mete = (n, e) => { if (e && ve(e)) { const b = e.getBoundingClientRect(); l[n] = [b.left, b.top, b.right, b.bottom].map(Math.round); } };
    mete('tarjeta', document.querySelector('.sp-cab')); mete('brújula', document.querySelector('.sp-bru')); mete('ficha', document.querySelector('.sp-ficha.sp-on')); mete('indicación', document.querySelector('.sp-prompt')); mete('volver', [...document.querySelectorAll('.mk-volver, .sp-salir')].find(ve));
    [...document.querySelectorAll('#mk-toasts > *')].forEach((e, i) => mete('aviso ' + (i + 1) + ' «' + e.textContent.trim().slice(0, 40) + '»', e));
    [...document.querySelectorAll('.lg-aviso')].forEach((e, i) => mete('logro ' + (i + 1), e));
    const tapados = [];
    [...document.querySelectorAll('.cm-root button, .cm-root .cm-btn')].forEach(e => { if (!ve(e)) return; mete('botón ' + e.textContent.trim(), e); const b = e.getBoundingClientRect(), x = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); if (!(x && (e === x || e.contains(x)))) tapados.push(e.textContent.trim() + ' ← ' + (x?.className || x?.id || x?.tagName)); });
    return { l, tapados, ancho: innerWidth, alto: innerHeight };
  });
  const pisa = (a, b) => a[0] < b[2] - 1 && b[0] < a[2] - 1 && a[1] < b[3] - 1 && b[1] < a[3] - 1, vistos = new Set(), choques = new Set(), seguidas = new Map(); let botones = 0, fuera = new Set(), tapados = new Set();
  const t0 = Date.now(); let fotos = 0;
  while (Date.now() - t0 < +(process.env.SEGUNDOS || 24) * 1000) {
    const r = await cajas(), n = Object.keys(r.l); n.forEach(k => vistos.add(k)); r.tapados.forEach(t => tapados.add(t)); botones = Math.max(botones, n.filter(k => k.startsWith('botón')).length);
    for (const k of n) { const b = r.l[k]; if (b[0] < -1 || b[1] < -1 || b[2] > r.ancho + 1 || b[3] > r.alto + 1) fuera.add(`${k} ${b}`); }
    // los avisos entran deslizándose, y al pasar cruzan lo que haya arriba: cuenta lo que se queda encima
    for (let i = 0; i < n.length; i++) for (let j = i + 1; j < n.length; j++) { const k = `${n[i]} con ${n[j]}`, v = pisa(r.l[n[i]], r.l[n[j]]) ? (seguidas.get(k) || 0) + 1 : 0; seguidas.set(k, v); if (v > 2) choques.add(k); }
    if (!fotos && n.some(k => k.startsWith('aviso'))) { fotos++; await foto('a-pie-aviso'); }
    await espera(300);
  }
  await foto('a-pie');
  console.log('     cajas vistas:', [...vistos].join(' · '));
  di(vistos.has('brújula') && vistos.has('tarjeta'), 'la brújula y la tarjeta del planeta se ven'); di(!choques.size, 'ninguna caja pisa a otra', [...choques].join(' | ')); di(!fuera.size, 'todo cabe en la pantalla', [...fuera].join(' | '));
  if (movil) { di(botones >= 3, 'los botones táctiles se ven', String(botones)); di(!tapados.size, 'y se pueden tocar', [...tapados].join(' | ')); }
  console.log(mal ? `RESULTADO: ${mal} fallos` : 'RESULTADO: todo bien');
};
