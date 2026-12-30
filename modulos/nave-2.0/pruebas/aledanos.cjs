// aledanos.cjs · Lo de alrededor de la historia. Para humo/visita.cjs:  PARTE=adelanto|tropiezo|sonido|vuelve|pestana|aviso|callados|esc|arranque|roto|tarjeta|capitulo … --guion pruebas/aledanos.cjs
const { trozos, pon } = require('./robots.cjs');
module.exports = async ({ page, foto, pasos, espera, seg, movil }) => {
  let mal = 0; const bien = (si, que, mas = '') => { if (!si) mal++; console.log(seg(), si ? '✓' : '✗ FALLA', que, mas); }, PRE = process.env.PRE || '';
  const ver = (x, z, y = 0.05, p = -0.1) => page.evaluate(([x, z, y, p]) => { const M = window.Malkevnia; M.teleport(x, z, y); M.player.pitch = p; }, [x, z, y, p]);
  const anda = async ms => { const t = Date.now(); while (Date.now() - t < ms) { await pasos(1); await espera(30); } };
  const hasta = async (f, tope = 90, arg) => { const t = Date.now(); while (!await page.evaluate(f, arg)) { if (Date.now() - t > tope * 1000 * (+process.env.LENTO || 1)) { await foto(PRE + 'atasco'); throw new Error('no llega: ' + String(f).slice(0, 160)); } await pasos(1); await espera(40); } return (Date.now() - t) / 1000; };
  const tecla = async c => { await page.keyboard.down(c); await espera(60); await page.keyboard.up(c); };
  const pide = () => page.evaluate(() => performance.getEntriesByType('resource').filter(r => /modulos\/(historia|pecios|ciudades)\//.test(r.name)).map(r => [r.name.replace(/.*modulos\//, ''), r.initiatorType, Math.round(r.transferSize / 1024)]));
  const abre = async () => { await ver(21.6, 11.4); await pasos(4); await tecla('KeyE'); await hasta(() => !!window.Malkevnia.modos.instancia?.historia, 120); await hasta(() => !!document.querySelector('.mk-modo') && +getComputedStyle(document.getElementById('fade')).opacity < 0.02, 60); await espera(1800); await pasos(3); await page.evaluate(() => { window.H = Malkevnia.modos.instancia.historia; }); };
  const sale = async () => { await page.evaluate(() => { H.sal(); }); await hasta(() => window.Malkevnia.modos.actual === 'nave' && !document.querySelector('.mk-modo'), 60); await espera(900); await pasos(4); await page.evaluate(() => { window.H = window.R = null; }); };
  /** Se recarga la página y se vuelve a embarcar, como hace el robot al empezar. */
  const recarga = async () => {
    await page.reload({ waitUntil: 'load', timeout: 90000 }); const listo = () => Promise.race([Promise.resolve(window.Malkevnia?.preparada || new Promise(() => {})).then(() => true), new Promise(r => setTimeout(() => r(false), 60))]);
    const t = Date.now(); while (!await page.evaluate(listo)) { if (Date.now() - t > 180000 * (+process.env.LENTO || 1)) throw new Error('no arranca tras recargar'); await pasos(1); await espera(200); }
    await pasos(3); await page.click('#go'); await pasos(2); await espera(300); await page.evaluate(() => { const f = document.getElementById('fade'); if (f) f.style.transition = 'none'; });
  };
  /** La pausa de la historia. Soltar el ratón ya la abre, pero no siempre a la primera: un Esc de más la cerraría. */
  const pausa = async () => { const si = () => page.evaluate(() => H.M.enPausa), mira = async n => { for (let i = 0; i < n && !await si(); i++) { await espera(100); await pasos(1); } return si(); }; await page.evaluate(() => document.exitPointerLock?.()); if (!await mira(12)) { await tecla('Escape'); if (!await mira(30)) throw new Error('no se abre la pausa'); } await espera(300); };
  const avisos = () => page.evaluate(() => [...document.querySelectorAll('.lg-aviso, .toast, [class*=toast]')].filter(e => e.getClientRects().length && e.textContent.trim()).map(e => e.textContent.trim().replace(/\s+/g, ' ').slice(0, 110)));
  const parte = {
    /** Parado cerca del panel se traen los ficheros, sin ejecutar nada ni preparar un programa. */
    async adelanto() {
      await ver(30, 12); await anda(3000); const a = await pide(), i0 = await page.evaluate(() => { window.__lt = []; new PerformanceObserver(l => l.getEntries().forEach(e => window.__lt.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: 'longtask' }); const i = Malkevnia.renderer.info; return [i.programs.length, i.memory.geometries, i.memory.textures, document.querySelectorAll('*').length]; });
      bien(a.length === 1, 'lejos del panel, solo montaje.js', JSON.stringify(a)); await ver(21.6, 12.2); await pasos(3); const l0 = await page.evaluate(() => performance.now()); await anda(500); const pronto = (await pide()).length; await anda(16000);
      const b = await pide(), i1 = await page.evaluate(() => { const i = Malkevnia.renderer.info; return [i.programs.length, i.memory.geometries, i.memory.textures, document.querySelectorAll('*').length]; }), lt = await page.evaluate(t => window.__lt.filter(x => x[0] > t), l0);
      bien(pronto === 1, 'de paso no se trae nada'); bien(b.length > 3 && b.reduce((s, x) => s + x[2], 0) > 100, 'parado cerca, se trae lo que hace falta', `${b.length} ficheros, ${b.reduce((s, x) => s + x[2], 0)} KB`); console.log('   ', JSON.stringify(b.map(x => x[0] + ' ' + x[2])));
      bien(i1[0] === i0[0], 'sin preparar programas', JSON.stringify([i0, i1])); console.log('    tareas largas mientras se trae:', JSON.stringify(lt.slice(0, 20)), 'suma', lt.reduce((s, x) => s + x[1], 0));
      await ver(21.6, 11.4); await pasos(4); const t = Date.now(); await tecla('KeyE'); await hasta(() => !!window.Malkevnia.modos.instancia?.historia, 120); const c = await pide(); console.log('    abre en', ((Date.now() - t) / 1000).toFixed(1), 's; pedidos ahora', c.length - b.length); console.log('   ', JSON.stringify(c.slice(b.length).map(x => x[0] + ' ' + x[2])));
    },
    /** Si se corta la red mientras se van trayendo los ficheros, al volver la red se entra igual. */
    async tropiezo() {
      let cortes = 0; const corta = r => { cortes++; r.abort(); }; await page.route(/modulos\/historia\/(abordo|historia\/|motor\/|sitios\/)/, corta); await ver(21.6, 12.2); for (const t = Date.now(); cortes < 3 && Date.now() - t < 40000;) await anda(500); bien(cortes > 2, 'se ha intentado sin red', cortes + ' cortes'); await page.unroute(/modulos\/historia\/(abordo|historia\/|motor\/|sitios\/)/);
      await abre(); bien(await page.evaluate(() => H.donde === 'cuarto' && !H.fallo), 'y con la red de vuelta, se entra'); await sale();
    },
    /** Un solo interruptor para las dos: lo que se cambia dentro vale fuera, y al revés. */
    /** Que el sonido de la nave vuelva después de una llamada o de irse a otra pestaña: se hace pasar el navegador por un iPhone, que lo deja «interrupted» o en marcha sin avanzar. */
    async vuelve() {
      await page.evaluate(() => {
        const de = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'state').get, D = s => new Promise(r => setTimeout(r, s * 1000)), P = BaseAudioContext.prototype, N = Object.getPrototypeOf(AudioContext.prototype); window.__D = D; void P;
        window.__corta = async (c, { terco = false, finge = false } = {}) => { let roto = true, parado = false; await N.suspend.call(c); Object.defineProperty(c, 'state', { configurable: true, get: () => roto ? finge ? 'running' : 'interrupted' : de.call(c) }); c.suspend = () => { parado = true; return N.suspend.call(c); }; c.resume = () => { if (terco && !parado) return Promise.resolve(); roto = false; return N.resume.call(c); }; };
        window.__avanza = async c => { const t = c.currentTime; await D(0.4); return de.call(c) === 'running' && c.currentTime > t + 0.1; }; window.__limpia = c => { for (const k of ['state', 'suspend', 'resume']) delete c[k]; };
        let oculta = false; const suyo = Object.getOwnPropertyDescriptor(document, 'hidden'); window.__devuelve = () => Object.defineProperty(document, 'hidden', suyo); Object.defineProperty(document, 'hidden', { configurable: true, get: () => oculta }); window.__esconde = si => { oculta = si; document.dispatchEvent(new Event('visibilitychange', { bubbles: true })); };
      });
      const caso = async (que, f) => bien(await page.evaluate(`(async () => { const c = Malkevnia.audio.context(), D = __D; try { ${f} } finally { __limpia(c); await c.resume(); await D(0.3); } })()`), que);
      await caso('la nave suena', 'return await __avanza(c);');
      await caso('calla al esconderse y suena al volver', '__esconde(true); await D(0.6); const calla = !(await __avanza(c)); __esconde(false); await D(0.8); return calla && await __avanza(c);');
      await caso('cortada mientras no se veía: vuelve al verse', 'await __corta(c); __esconde(true); await D(0.3); __esconde(false); await D(0.4); return await __avanza(c);');
      await caso('cortada y terca: vuelve al verse', 'await __corta(c, { terco: true }); __esconde(true); await D(0.3); __esconde(false); await D(1.6); return await __avanza(c);');
      if (await page.evaluate(() => !/Chrom(e|ium)\//.test(navigator.userAgent) && /AppleWebKit/.test(navigator.userAgent))) await caso('dice que suena y no avanza: vuelve al verse', 'await __corta(c, { terco: true, finge: true }); __esconde(false); await D(1.6); return await __avanza(c);');
      await caso('cortada sin irse de la página: vuelve con un toque', "await __corta(c, { terco: true }); document.body.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); await D(1.6); return await __avanza(c);");
      await caso('lo parado a propósito sigue parado', 'await c.suspend(); __esconde(true); await D(0.3); __esconde(false); await D(1.4); return !(await __avanza(c));');
      await page.evaluate(() => __devuelve());
    },
    /** Que nada suene de fondo en otra pestaña, ni en la nave ni en un viaje, aunque algo pida sonido entonces (la campanita de un logro), y que al volver suene lo de antes. VIAJES=vuelo,atlas… */
    async pestana() {
      await page.evaluate(() => {
        let oculta = false; const suyo = Object.getOwnPropertyDescriptor(document, 'hidden'); window.__devuelve = () => Object.defineProperty(document, 'hidden', suyo); Object.defineProperty(document, 'hidden', { configurable: true, get: () => oculta }); window.__D = s => new Promise(r => setTimeout(r, s * 1000)); window.__esconde = si => { oculta = si; document.dispatchEvent(new Event('visibilitychange', { bubbles: true })); };
        window.__suenan = async () => { const l = [...Malkevnia.audio.contextos].map(c => [c, c.currentTime]); await __D(0.4); return l.filter(([c, t]) => c.state === 'running' && c.currentTime > t + 0.1).map(([c]) => c === Malkevnia.audio.context() ? 'nave' : 'propio'); };
      });
      for (const v of (process.env.VIAJES || 'nave,universo-izaro,vuelo,museo-thalassa,superficie,paseo,sistema-duna,orbitas,atlas').split(',')) {
        if (v !== 'nave') { await page.evaluate(v => { if (v === 'superficie') Malkevnia.bus.emit('destino', { modo: v, id: null }); else Malkevnia.ir(v); }, v); await hasta(() => Malkevnia.modos.actual !== 'nave', 120); await anda(6000); }
        const r = await page.evaluate(async () => { const antes = await __suenan(); __esconde(true); await __D(0.8); const dentro = await __suenan(); Malkevnia.audio.context().resume(); await __D(0.8); const campana = await __suenan(); __esconde(false); await __D(1.4); return { modo: Malkevnia.modos.actual, antes, dentro, campana, luego: await __suenan() }; });
        bien(r.antes.length > 0 && !r.dentro.length && !r.campana.length && r.luego.join() === r.antes.join(), `${v}: calla en otra pestaña y vuelve`, JSON.stringify(r));
        if (v !== 'nave') { await page.evaluate(() => { Malkevnia.ir('puente'); }); await hasta(() => Malkevnia.modos.actual === 'nave', 60); await anda(1500); }
      }
      // y la nave dormida (la web la deja cargada mientras se lee otra página), que además se vuelve a dormir con la pestaña escondida
      const d = await page.evaluate(async () => { const M = Malkevnia, r = {}; __devuelve(); M.dormir(true); await __D(0.8); M.audio.context().resume(); await __D(0.6); r.dormida = await __suenan(); M.dormir(false); await __D(1.2); r.despierta = await __suenan(); return r; });
      bien(!d.dormida.length && d.despierta.join() === 'nave', 'dormida no suena, y al despertar sí', JSON.stringify(d));
    },
    async sonido() {
      const como = () => page.evaluate(() => ({ boton: document.getElementById('sound').textContent.trim(), nave: Malkevnia.audio.on, sala: window.AudioNave?.getState?.().room, historia: window.H ? { ajuste: H.M.ajustes?.sonido, calla: H.M.sonido?.callado ?? H.M.sonido?.mudo ?? null, vol: H.M.sonido?.maestro?.gain?.value ?? H.M.sonido?.salida?.gain?.value ?? null } : null }));
      await abre(); let s = await como(); bien(s.nave && s.historia.calla === false && s.sala === 'historia', 'con sonido en la nave, con sonido dentro, y el pasillo se calla', JSON.stringify(s));
      await page.evaluate(() => H.M.ponAjustes({ sonido: false })); await espera(600); await pasos(2); s = await como(); console.log('    ponAjustes no avisa', JSON.stringify(s)); await page.evaluate(() => H.M.ponAjustes({ sonido: true })); await espera(300);
      // como lo hace una persona: por la pausa
      await pausa(); const hay = await page.evaluate(() => [...document.querySelectorAll('.mk-modo button, .mk-modo label, .mk-modo input')].filter(e => e.getClientRects().length).map(e => (e.textContent || e.type || '').trim().slice(0, 40))); console.log('    en la pausa', JSON.stringify(hay));
      const boton = page.locator('.mk-modo button', { hasText: /Sonido/ }).first(); if (await boton.count()) { await boton.click(); await espera(500); s = await como(); bien(!s.nave && /no/i.test(s.boton), 'quitado desde dentro, la nave también', JSON.stringify(s)); }
      await foto(PRE + 'sonido-pausa'); await sale(); s = await como(); bien(!s.nave && /no/i.test(s.boton), 'al volver sigue quitado', JSON.stringify(s));
      await abre(); s = await como(); bien(!s.nave && s.historia.calla === true, 'quitado fuera, quitado dentro', JSON.stringify(s)); await pausa(); const b2 = page.locator('.mk-modo button', { hasText: /Sonido/ }).first(); if (await b2.count()) { await b2.click(); await espera(3200); s = await como(); bien(s.nave && s.sala === 'historia', 'puesto desde dentro: suena la historia y el pasillo sigue callado', JSON.stringify(s)); }
      await sale(); s = await como(); bien(s.nave && /sí/i.test(s.boton) && s.sala !== 'historia', 'y al volver suena la nave', JSON.stringify(s));
    },
    /** Al rato de no dar con el panel, un aviso: una vez y ninguna más. (--antes pruebas/antes-aviso.js) */
    async aviso() {
      await ver(57, 14, 0.4); let v = null; const t = Date.now(); while (!v && Date.now() - t < 40000) { await anda(400); v = (await avisos()).find(x => /rascar/.test(x)); } bien(!!v, 'sale el aviso', v || JSON.stringify(await avisos())); await foto(PRE + 'aviso-rasca');
      const g = await page.evaluate(() => localStorage.getItem('malkevnia.historia.panel')); bien(/"oido":1/.test(g), 'y queda apuntado', g); await anda(6500); let otra = 0; for (let i = 0; i < 20; i++) { await anda(500); otra += (await avisos()).some(x => /rascar/.test(x)) ? 1 : 0; } bien(!otra, 'no se repite');
    },
    /** Un aviso de la nave a la vista al ir al panel se retira, y dentro no sale ninguno: esperan a la vuelta. */
    async callados() {
      const vivos = () => page.evaluate(() => [...document.querySelectorAll('.lg-aviso:not(.is-sale)')].map(e => e.querySelector('b').textContent)), di = t => page.evaluate(t => Malkevnia.logros.toast({ titulo: t }), t);
      await hasta(() => !!document.querySelector('.lg-aviso'), 20); await ver(21.6, 11.4); await pasos(4); await di('Aviso de prueba 1'); await di('Aviso de prueba 2'); await di('Aviso de prueba 3'); await espera(200); const a = await vivos(); bien(a.length > 0, 'hay avisos a la vista antes de entrar', JSON.stringify(a));
      await tecla('KeyE'); await espera(700); bien(!(await vivos()).length, 'al ir al panel se retiran', JSON.stringify(await vivos())); const vistos = new Set(); await hasta(() => !!window.Malkevnia.modos.instancia?.historia, 120); await page.evaluate(() => { window.H = Malkevnia.modos.instancia.historia; });
      for (let i = 0; i < 24; i++) { if (i === 6) await di('Aviso desde dentro'); await anda(350); (await vivos()).forEach(x => vistos.add(x)); } bien(!vistos.size, 'dentro no sale ninguno', JSON.stringify([...vistos])); await foto(PRE + 'callados');
      await sale(); const fuera = new Set(), todos = () => ['Aviso desde dentro', 'Aviso de prueba 3'].every(x => fuera.has(x)); for (let i = 0; i < 60 && !todos(); i++) { await anda(300); (await vivos()).forEach(x => fuera.add(x)); } bien(todos(), 'y a la vuelta salen los que esperaban', JSON.stringify([...fuera]));
    },
    /** Esc nada más abrir: ni en negro, ni en la pausa de la nave, ni a medias. */
    async esc() {
      for (const ms of (process.env.MS || '80,400,1200,3000').split(',').map(Number)) {
        await ver(21.6, 11.4); await pasos(4); await tecla('KeyE'); await espera(ms); await tecla('Escape'); await espera(120); await pasos(2); const t = Date.now(); let s;
        for (;;) { s = await page.evaluate(() => ({ modo: Malkevnia.modos.actual, lista: !!Malkevnia.modos.instancia?.historia, pausaNave: !document.getElementById('pause').hidden, wraps: document.querySelectorAll('.mk-modo').length, carga: document.querySelectorAll('.mkc').length, negro: +getComputedStyle(document.getElementById('fade')).opacity, pausa: Malkevnia.modos.instancia?.historia?.M.enPausa })); if (Date.now() - t > 16000 || (s.lista && s.negro < 0.02 && !s.carga && Date.now() - t > 6000) || (s.modo === 'nave' && !s.wraps && !s.carga && s.negro < 0.02 && Date.now() - t > 6000)) break; await pasos(1); await espera(50); }
        await foto(`${PRE}esc-${ms}`); bien(s.negro < 0.05 && !s.carga && !(s.lista && s.pausaNave), `Esc a los ${ms} ms`, JSON.stringify(s));
        if (s.lista) { await page.evaluate(() => { window.H = Malkevnia.modos.instancia.historia; }); await sale(); } else if (s.pausaNave) { await page.evaluate(() => document.querySelector('#pause button')?.click()); await espera(300); await pasos(3); }
        const f = await page.evaluate(() => ({ modo: Malkevnia.modos.actual, pausa: !document.getElementById('pause').hidden, wraps: document.querySelectorAll('.mk-modo').length, x: Malkevnia.player.x, corre: Malkevnia.running })); bien(f.modo === 'nave' && !f.wraps && !f.pausa, 'y se queda en la nave, sin pausa', JSON.stringify(f));
      }
    },
    /** Quien vuelve otro día con la historia empezada: el tablero ya lo sabe al embarcar, y los avisos salen a bordo. (--antes pruebas/antes-partida.js) */
    async arranque() {   // «las-tantas» sale solo si la prueba corre de madrugada
      const e = () => page.evaluate(() => { const L = Malkevnia.logros, s = L.state; return { actual: L.currentMission()?.id, pin: s.pin, diario: s.diario.filter(x => /^historia:/.test(x.k)).map(x => x.nombre), hist: L.list({ categoria: 'secretos' }).filter(l => l.hecho && l.id !== 'las-tantas').map(l => l.id), pildora: document.querySelector('.lg-rastreo')?.textContent.trim().replace(/\s+/g, ' ') }; });
      const a = await e(); bien(a.actual === 'las-trece', 'al embarcar, la misión ya está puesta', JSON.stringify(a)); const v = []; for (let i = 0; i < 40; i++) { await anda(400); for (const x of await avisos()) if (!v.includes(x)) v.push(x); } const b = await e(); bien(b.diario.length === 2 && b.hist.length === 2, 'y a bordo se pone al día', JSON.stringify(b)); console.log('    avisos', JSON.stringify(v, null, 1)); const l = await pide(); bien(l.length <= 3, 'de la historia solo se piden el panel y el cuaderno', JSON.stringify(l));
    },
    /** Que no lleguen los ficheros: lo dice, se queda en la nave y, a la segunda, manda recargar. Al volver la red se entra (Firefox, solo tras recargar: no vuelve a pedir un módulo que falló). */
    async roto() {
      const panel = () => { const p = document.getElementById('panel'); return p && !p.hidden; }, cierra = async () => {
        await tecla('Escape'); await espera(500); await pasos(3); if (await page.evaluate(panel)) { await page.evaluate(() => document.querySelector('#panel button')?.click()); await espera(400); await pasos(2); }
        if (await page.evaluate(() => !document.getElementById('pause').hidden)) { await page.evaluate(() => [...document.querySelectorAll('#pause button')].find(b => /Seguir/.test(b.textContent))?.click()); await espera(400); await pasos(2); }
      };
      await page.route(/historia\/(abordo|historia\/cuarto)\.js/, r => r.abort());
      for (const vez of [1, 2]) {
        await ver(21.6, 11.4); await pasos(4); await tecla('KeyE'); await hasta(panel, 60); await espera(500); await pasos(2);
        const s = await page.evaluate(() => ({ dice: document.getElementById('panel').textContent.trim().replace(/\s+/g, ' ').slice(0, 160), modo: Malkevnia.modos.actual, wraps: document.querySelectorAll('.mk-modo').length, carga: document.querySelectorAll('.mkc').length, negro: +getComputedStyle(document.getElementById('fade')).opacity, lienzos: document.querySelectorAll('canvas').length })), v = await avisos();
        await foto(PRE + 'roto-' + vez); bien(s.modo === 'nave' && !s.wraps && !s.carga && s.negro < 0.05, 'sin sus ficheros, lo dice y se queda en la nave', JSON.stringify(s)); bien(v.some(x => /recarga la página/.test(x)) === (vez > 1), vez > 1 ? 'a la segunda, dice que se recargue' : 'a la primera, no manda recargar', JSON.stringify(v)); await cierra();
      }
      await page.unroute(/historia\/(abordo|historia\/cuarto)\.js/); if (process.env.NAVEGADOR !== 'firefox') { await abre(); bien(true, 'en cuanto vuelven, entra'); await sale(); }
      await recarga(); await abre(); bien(true, 'y recargando la página, también'); await sale();
    },
    /** Que la tarjeta gráfica se reinicie dentro: a la nave, y se puede volver a entrar. */
    async tarjeta() {
      await abre(); await page.evaluate(() => { const c = document.querySelector('.mk-modo canvas'), g = c.getContext('webgl2'); g.getExtension('WEBGL_lose_context').loseContext(); });
      await hasta(() => window.Malkevnia.modos.actual === 'nave' && !document.querySelector('.mk-modo'), 60); await espera(700); await pasos(4); const s = await page.evaluate(() => ({ modo: Malkevnia.modos.actual, pausa: !document.getElementById('pause').hidden, negro: +getComputedStyle(document.getElementById('fade')).opacity, perdido: Malkevnia.renderer.getContext().isContextLost() })), v = await avisos();
      await foto(PRE + 'tarjeta'); bien(s.modo === 'nave' && !s.pausa && !s.perdido && v.some(x => /tarjeta gráfica/.test(x)), 'si la tarjeta se reinicia dentro, vuelve a la nave y lo dice', JSON.stringify([s, v])); await abre(); bien(true, 'y se puede volver a entrar'); await sale();
    },
    /** Un capítulo entero a bordo, con el robot de la historia, y lo que deja en la nave. */
    async capitulo() {
      const robot = async (que, fn, arg) => { const t = Date.now(), r = await page.evaluate(fn, arg); console.log(seg(), que, ((Date.now() - t) / 1000).toFixed(1) + ' s', r === undefined ? '' : JSON.stringify(r).slice(0, 500)); return r; };
      await abre(); await pon(page); const dentro = []; const mira = async () => { dentro.push(...await page.evaluate(() => [...document.querySelectorAll('.lg-aviso')].map(e => e.textContent.trim().slice(0, 60)))); };
      await robot('prólogo', async () => { await R.hasta(() => H.M.usables().some(u => u.id === 'lampara'), 60); await R.usa('lampara', 30); await R.hasta(() => H.M.usables().some(u => u.id === 'radio'), 120); await R.anda([[0.1, 1.5], [0.62, 1.2], [0.75, 0.2], [0.35, -0.75]], { cerca: 0.25 }); await R.usa('radio'); await R.corre(1.5); const c = H.capitulos.find(c => c.id === 'farolillo'); await R.sintoniza(c.dial); await R.hasta(() => H.donde === 'sitio' && H.C?.enPaso, 320, 1 / 20); await R.corre(2); return R.paso(); }); await mira();
      for (const [q, t] of trozos('c1-farolillo')) { await robot(q, `(async () => { ${t}\n })()`); await mira(); }
      await robot('de vuelta al cuarto', async () => { H.sal(); await R.hasta(() => H.donde === 'cuarto' && H.C?.cap?.id === 'cuarto', 200, 1 / 20); await R.corre(12); return [R.dicho.slice(-6), H.P.d.caps.farolillo.fin, H.P.d.actual]; }); await mira(); await pasos(2); await foto(PRE + 'capitulo-cuarto');
      bien(!dentro.length, 'dentro no ha saltado ningún aviso de la nave', JSON.stringify([...new Set(dentro)])); await sale(); const v = new Set(); for (let i = 0; i < 34; i++) { await anda(400); for (const a of await avisos()) v.add(a); if (i === 3 || i === 12) await foto(`${PRE}capitulo-fuera-${i}`); }
      console.log('    avisos al volver:', JSON.stringify([...v], null, 1)); const e = await page.evaluate(() => { const L = Malkevnia.logros, s = L.state; return { diario: s.diario.filter(x => /^historia:/.test(x.k)), mision: L.get('las-trece')?.pasos.map(p => `${p.id} ${p.progreso}/${p.objetivo}`), pin: s.pin, hist: L.list({ categoria: 'secretos' }).filter(l => l.hecho).map(l => l.id), panel: localStorage.getItem('malkevnia.historia.panel') }; });
      bien(e.diario.length === 1 && /tiradores/.test(e.diario[0].nota), 'el diario tiene su línea', JSON.stringify(e.diario)); bien(e.mision?.join() === 'senal 1/1,primera 1/1,todas 1/13', 'la misión, por donde va', JSON.stringify(e.mision)); bien(e.hist.includes('una-de-trece') && e.hist.includes('detras-del-panel'), 'los logros', JSON.stringify(e.hist)); console.log('   ', e.panel);
      await ver(21.6, 11.4); await pasos(4); const l = await page.evaluate(() => document.getElementById('prompt').textContent.trim()); bien(/Entrar al cuarto de escucha/.test(l), 'el letrero vuelve a decir «Entrar al cuarto de escucha»', l);
    },
  };
  for (const p of (process.env.PARTE || 'adelanto').split(',')) { console.log('———', p); await parte[p](); }
  console.log(mal ? 'FALLOS: ' + mal : 'TODO BIEN');
};
