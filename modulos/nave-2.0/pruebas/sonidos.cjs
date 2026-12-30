// sonidos.cjs · Que Safari no cierre la página él solo con los sonidos que tiemblan (cuidarParametros, en unificada/audio.js). Sin entrar en la historia: primero la música del arranque, cortada y vuelta a empezar sin parar, y luego tonos con temblor por el bus de la nave, llenando y vaciando la memoria. (La que mejor lo caza es la partida entera, entera.cjs.)
//   NAVEGADOR=webkit node -r $P/otro-navegador.cjs humo/visita.cjs URL --preset bajo --antes $P/antes.js --guion $P/sonidos.cjs      SEG=60, lo que dura cada parte
//   Con --antes $P/antes-sin-cuidado.js va sin ese cuidado, para ver si se cierra. Lo que lo caza seguro es la partida entera (entera.cjs) con ese mismo --antes.
const { execSync } = require('child_process');
/** Lo que ocupa el proceso de la página, en MB (en Safari no hay otra forma de saber su memoria). */
const ocupa = () => { try { return Math.round(execSync('ps -axo rss,args', { maxBuffer: 1e8 }).toString().split('\n').filter(l => /WPEWebProcess|WebKitWebProcess|WebKit\.WebContent/.test(l)).reduce((s, l) => s + parseInt(l, 10), 0) / 1024); } catch { return 0; } };
module.exports = async ({ page, seg }) => {
  const SEG = +process.env.SEG || 60, N = process.env.NAVEGADOR || 'chromium', fallos = [], bien = (ok, que, mas = '') => { console.log(ok ? '   ✓' : '   ✗ FALLA', que, mas); if (!ok) fallos.push(que); };
  let cerrada = 0; const t0 = Date.now(), ya = () => (Date.now() - t0) / 1000, D = ms => new Promise(r => setTimeout(r, ms)); page.on('crash', () => { cerrada ||= ya(); });
  const e = await page.evaluate(() => ({ cuida: !!AudioNode.prototype.connect.cuida, registro: !!window.FinalizationRegistry, ctx: window.Malkevnia.audio.context()?.state })); console.log(seg(), JSON.stringify(e));
  const sin = !e.registro; bien(e.cuida === (N === 'webkit' && !sin), sin ? 'sin el cuidado, a propósito' : N === 'webkit' ? 'en Safari, los parámetros se cuidan' : 'fuera de Safari no se toca nada');
  for (const que of ['musica', 'tonos']) {
    if (cerrada) break; const antes = ocupa(), t = ya(), mb = [];
    await page.evaluate(async que => {
      const M = window.Malkevnia, c = M.audio.context(), mudo = c.createGain(); mudo.gain.value = 0.02; mudo.connect(M.audio.bus('pruebas')); clearInterval(window.__suena); window.__van = 0; let k = 0;
      const basura = () => { window.__basura = Array.from({ length: 2e4 }, (_, i) => ({ i, l: [i] })); };
      if (que === 'musica') { const { crearPartitura } = await import(new URL('modulos/intro/partitura.js', document.baseURI).href), P = crearPartitura({ context: c, destino: mudo }); window.__suena = setInterval(() => { P.start(k++ % 30); window.__van++; basura(); }, 60); }
      else window.__suena = setInterval(() => { for (let i = 0; i < 10; i++) { const t = c.currentTime, o = c.createOscillator(), a = c.createGain(), l = c.createOscillator(), lg = c.createGain(); o.frequency.value = 300 + i * 40; l.frequency.value = 6; lg.gain.value = 5; l.connect(lg); lg.connect(o.frequency); a.gain.setValueAtTime(0.05, t); a.gain.linearRampToValueAtTime(0, t + 0.1); o.connect(a); a.connect(mudo); for (const x of [o, l]) { x.start(t); x.stop(t + 0.12); } window.__van++; } basura(); }, 8);
    }, que).catch(e => { cerrada ||= ya(); console.log('  ', e.message.slice(0, 120)); });
    // el fallo sale al limpiar la memoria: con la nave entera cargada, Safari tarda en hacerlo por su cuenta, así que se le pide a cada momento
    let van = 0, estado = ''; while (!cerrada && ya() - t < SEG) { for (let i = 0; i < 8 && !cerrada; i++) { await Promise.race([page.requestGC?.().catch(() => {}), D(3000)]); await D(60 + Math.random() * 60); } const r = await Promise.race([page.evaluate(() => [window.__van, window.Malkevnia.audio.context().state]).catch(() => null), D(15000)]); if (r) [van, estado] = r; else if (r === null) cerrada ||= ya(); mb.push(ocupa()); }
    console.log(seg(), que, JSON.stringify({ van, estado, segundos: +(ya() - t).toFixed(1), MB: [antes, ...mb.filter((_, i) => i % 10 === 9)] })); if (!sin) { bien(!cerrada, `${que}: la página sigue abierta`, `${van} en ${(ya() - t).toFixed(0)} s`); bien(van > 0 && estado === 'running', `${que}: ha sonado`, estado); }
    if (!cerrada) { await page.evaluate(() => clearInterval(window.__suena)).catch(() => {}); await D(3000); }
  }
  if (sin && N === 'webkit') console.log(cerrada ? `   sin el cuidado, LA PÁGINA SE CIERRA a los ${cerrada.toFixed(1)} s` : '   sin el cuidado, esta vez no se ha cerrado');
  console.log(fallos.length ? `FALLOS: ${fallos.join(' · ')}` : 'TODO BIEN'); if (cerrada) process.exit(fallos.length ? 1 : 0);
};
