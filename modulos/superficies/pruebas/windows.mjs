// windows.mjs "<query>"… : cuánto se para la cortina de carga al bajar a un planeta, alternando dos versiones de superficies.js en la misma máquina. Lo lanza windows.sh
// CASOS = ficheros de /cmp/ que se comparan (antes,ahora) · VECES · ANGLE = d3d11-warp en Windows · DEPS y PUERTO, como en las demás
// Cada carga estrena navegador y perfil, así que ningún sombreador viene guardado de la anterior. Se cuentan los fotogramas de la cortina (lo que se ve) y un reloj de 4 ms (lo que la página tarda en volver a tener el procesador)
import { lanzar } from './navegador.mjs'; const E = process.env, VECES = +(E.VECES || 4), CASOS = (E.CASOS || 'antes,ahora').split(',');
const med = (a) => { const b = [...a].sort((x, y) => x - y), n = b.length; return n % 2 ? b[n >> 1] : (b[n / 2 - 1] + b[n / 2]) / 2; }, todo = {};
for (let v = 0; v < VECES; v++) for (const query of process.argv.slice(2)) for (const caso of v % 2 ? [...CASOS].reverse() : CASOS) {
  const { browser, page } = await lanzar();
  try {
    await page.goto(`http://localhost:${E.PUERTO || 8790}/test/direct3d/juego.html?${query}&mod=/cmp/${caso}.js`); await page.waitForFunction(() => window.__pagina, null, { timeout: 60000 }); await page.mouse.click(80, 45); await page.waitForTimeout(500);
    const r = await page.evaluate(async () => { const fot = [], lat = [], F = []; let f = '', vivo = true; Object.defineProperty(window, '__fase', { configurable: true, get: () => f, set(v) { if (v !== f) F.push([performance.now(), v.replace('carga: ', '')]); f = v; } });
      const cada = () => { fot.push(performance.now()); if (vivo) requestAnimationFrame(cada); }; cada(); const iv = setInterval(() => lat.push(performance.now()), 4); const t0 = performance.now(); await window.ir(); const fin = performance.now(); vivo = false; clearInterval(iv); fot.push(fin);
      const huecos = (a) => { const h = []; for (let i = 1; i < a.length; i++) h.push([Math.round(a[i] - a[i - 1]), Math.round(a[i - 1] - t0), (F.findLast((x) => x[0] <= a[i - 1]) || [0, ''])[1]]); return h.filter((x) => x[0] >= 50).sort((x, y) => y[0] - x[0]); };
      return { total: Math.round(fin - t0), fot: huecos(fot), lat: huecos(lat), F: F.map(([t, n], i) => [n, Math.round((F[i + 1]?.[0] ?? fin) - t)]), hilos: navigator.hardwareConcurrency }; });
    const suma = (h) => h.reduce((s, x) => s + x[0], 0), q = { total: r.total, peor: r.fot[0]?.[0] || 0, parada: suma(r.fot), de100: r.fot.filter((x) => x[0] >= 100).length, peorReloj: r.lat[0]?.[0] || 0, sinTurno: suma(r.lat) }; ((todo[query] ||= {})[caso] ||= []).push(q);
    console.log(`${v + 1} ${query} ${caso.padEnd(6)} (${r.hilos} hilos) ${q.total} ms · cortina: peor ${q.peor}, parada ${q.parada} en ${r.fot.length} huecos de 50 o más, ${q.de100} de 100 o más · reloj: peor ${q.peorReloj}, ${q.sinTurno} en ${r.lat.length}`); console.log('     ' + r.F.map(([n, d]) => n + ' ' + d).join(' · ')); console.log('     los peores: ' + r.fot.slice(0, 8).map((x) => `${x[0]} (${x[2]}, a los ${x[1]})`).join(' · '));
  } catch (e) { console.log(v + 1, query, caso, 'NO HA ACABADO', e.message.slice(0, 200)); } await browser.close();
}
console.log('\n== medianas'); for (const [query, c] of Object.entries(todo)) for (const [caso, l] of Object.entries(c)) { const m = (k) => Math.round(med(l.map((x) => x[k]))); console.log(`${query} ${caso.padEnd(6)} ${l.length} veces · ${m('total')} ms · cortina: peor ${m('peor')}, parada ${m('parada')}, ${m('de100')} huecos de 100 o más · reloj: peor ${m('peorReloj')}, ${m('sinTurno')}`); }
