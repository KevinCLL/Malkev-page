// trece.cjs · (Destripa el final.) Con las trece hechas, lo que queda, jugado entero desde la nave. La nave tiene que llevar los trece capítulos en `listo: true`.
//   node fuente/humo/visita.cjs URL --preset bajo --ancho 960 --alto 540 --antes pruebas/antes-trece.js --guion pruebas/trece.cjs --out fotos/trece      (en un móvil tumbado: --movil --ancho 844 --alto 390)
//   Mira que del cuarto se vaya sin pasar por el pasillo, que se vuelva al cuarto y luego a la nave, qué se apunta a bordo y cuándo, que nada de la nave lo cuente antes, y volver otro día.
//   DESDE=vuelta: se cerró la página allí, nada más acabar, y se vuelve a la nave otro día
//   PRE=prefijo de las fotos · FOTOS=0 sin una foto de cada paso · MEDIAS=0 sin dejarlo a medias · DIA=0 sin volver otro día
const fs = require('fs'), path = require('path'), HIST = ['../../historia/pruebas', '../comun/pruebas'].map(d => path.join(__dirname, d)).find(d => fs.existsSync(d + '/robot.js')), ROBOT = fs.readFileSync(HIST + '/robot.js', 'utf8');
/** Los pasos de un robot de la historia: [nombre, lo que hace]. */
const trozos = f => fs.readFileSync(`${HIST}/${f}.js`, 'utf8').split(/^---$/m).map(t => [(t.match(/^\s*\/\/ (\S+)$/m) || [])[1], t.replace("await import('/modulos/historia/pruebas/robot.js')", 'window.__robot').replace(/import\('\/(modulos\/[^']+)'\)/g, "import(new URL('$1', document.baseURI).href)")]);
module.exports = async ({ page, foto, pasos, espera, seg, movil }) => {
  const PRE = process.env.PRE || '', si = k => process.env[k] !== '0', fallos = []; let n = 0;
  const di = (...a) => console.log(seg(), ...a), bien = (ok, que, mas = '') => { console.log(ok ? '   ✓' : '   ✗ FALLA', que, mas); if (!ok) fallos.push(que); };
  const saca = async k => { await pasos(2); if (si('FOTOS')) await foto(`${PRE}${String(++n).padStart(2, '0')}-${k}`); };
  const hasta = async (f, tope, que) => { const t = Date.now(); while (!await page.evaluate(f)) { if (Date.now() - t > tope * 1000 * (+process.env.LENTO || 1)) { await foto(PRE + 'atasco'); throw new Error('no llega: ' + que); } await pasos(1); await espera(40); } };
  const tecla = async c => { await page.keyboard.down(c); await espera(60); await page.keyboard.up(c); }, anda = async ms => { const t = Date.now(); while (Date.now() - t < ms) { await pasos(1); await espera(30); } };
  const ver = (x, z, y, p = 0) => page.evaluate(([x, z, y, p]) => { const M = window.Malkevnia; M.teleport(x, z, y); M.player.pitch = p; }, [x, z, y, p]);
  const letrero = () => page.evaluate(() => { const p = document.getElementById('prompt'); return p.hidden ? null : p.textContent.trim(); });
  const robot = async (que, fn, arg) => { const t = Date.now(); let r; try { r = await page.evaluate(fn, arg); } catch (e) { await foto(PRE + 'atasco'); throw new Error(`${que}: ${e.message.slice(0, 1200)}`); } di(que, ((Date.now() - t) / 1000).toFixed(1) + ' s', r === undefined ? '' : JSON.stringify(r).slice(0, 420)); return r; };
  /** Los pasos `de`…`a` de un robot de la historia, con su foto. */
  const corre = async (f, de, a, sin = []) => { const l = trozos(f), i = l.findIndex(x => x[0] === de), j = l.findIndex(x => x[0] === a); if (i < 0 || j < i) throw new Error(`${f} ya no tiene los pasos ${de}…${a}`); for (const [k, t] of l.slice(i, j + 1)) { if (sin.includes(k)) continue; await robot(`${f} · ${k}`, `(async () => { ${t}\n })()`); await saca(k); } };
  const ruta = async () => (await page.evaluate(() => window.__ruta.splice(0))).filter(x => !x.startsWith('…')), asoma = () => page.evaluate(() => window.__asoma.splice(0));
  /** Por dónde se va pasando, y dónde y cuándo se escribe el nombre que no se dice antes, también en los lienzos. */
  const vigila = () => page.evaluate(() => {
    window.__ruta = []; window.__asoma = []; let a = ''; const M = window.Malkevnia, NO = /¡a merendar!/i, donde = () => { const h = M.modos.instancia?.historia; return M.modos.actual !== 'historia' ? M.modos.actual : `${h?.donde ?? '…'}${h?.cap && h.donde !== 'cuarto' ? ':' + h.cap.id : ''}`; };
    setInterval(() => { const k = donde(); if (k !== a) window.__ruta.push(a = k); }, 20); const ve = (t, que) => { if (NO.test(t || '')) window.__asoma.push([donde(), M.modos.instancia?.historia?.C?.enPaso || '', que, String(t).trim().slice(0, 70)]); };
    new MutationObserver(l => { for (const m of l) ve(m.type === 'characterData' ? m.target.data : m.type === 'attributes' ? m.target.getAttribute(m.attributeName) : [...m.addedNodes].map(x => x.textContent).join(' '), m.type === 'attributes' ? m.attributeName : 'texto'); }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-label', 'title', 'alt'] });
    for (const P of [CanvasRenderingContext2D, window.OffscreenCanvasRenderingContext2D].filter(Boolean)) { const f = P.prototype.fillText; P.prototype.fillText = function (t, ...r) { ve(t, 'lienzo'); return f.call(this, t, ...r); }; }
  });
  const tablero = () => page.evaluate(() => { const M = window.Malkevnia, L = M.logros, s = L.state, x = L.get('las-trece'), d = JSON.parse(localStorage.getItem('malkevnia.historia.v1')); return { diario: s.diario.filter(e => /^historia:/.test(e.k)).map(e => ({ k: e.k.slice(9), nombre: e.nombre, tipo: e.tipo, donde: e.sistema, trae: e.hitos.join(), nota: e.nota, t: e.primera })), mision: x && `${x.hecho} ${x.pasos.map(p => `${p.progreso}/${p.objetivo}`).join(' ')}`, logros: L.list({ categoria: 'secretos' }).filter(l => l.hecho && /panel|trece|estante|punto-mas/.test(l.id)).map(l => l.id).join(), punto: !!M.scene.getObjectByName('un punto más'), apuntados: (JSON.parse(localStorage.getItem('malkevnia.historia.panel')).diario || []).length, partida: { actual: d.actual, final: d.final, titulo: d.titulo, casa: d.caps.casa ? { fin: !!d.caps.casa.fin, hechos: Object.keys(d.caps.casa.hechos || {}).length } : null, cuarto: d.cuarto.estado } }; });
  const avisos = async ms => { const v = new Set(), t = Date.now(); let k = 0; while (Date.now() - t < ms) { await anda(300); const l = await page.evaluate(() => [...document.querySelectorAll('.lg-aviso, .toast, #toast, [class*=toast]')].filter(e => e.getClientRects().length && e.textContent.trim()).map(e => e.textContent.trim().replace(/\s+/g, ' ').slice(0, 130))); for (const x of l) if (!v.has(x)) { v.add(x); if (++k < 5) await saca('aviso-' + k); } } return [...v]; };
  /** Hasta que la nave lleve un rato sin avisar de nada. */
  const calma = async () => { for (let q = 0, i = 0; q < 8 && i < 160; i++) { await anda(500); q = await page.evaluate(() => [...document.querySelectorAll('.lg-aviso, .toast, #toast, [class*=toast]')].some(e => e.getClientRects().length && e.textContent.trim())) ? 0 : q + 1; } };
  const SUYO = /diario|panel|trece|estante|punto|merendar|991/i;
  const alPanel = async () => { await ver(21.6, 11.4, 0.05, -0.1); await pasos(4); return await letrero() || ''; };
  const entra = async letra => {
    const l = await alPanel(); bien(letra.test(l), 'el letrero del panel', l); if (movil) await page.locator('.cm-root .cm-btn[data-id=act]').first().tap(); else await tecla('KeyE');
    await hasta(() => !!window.Malkevnia.modos.instancia?.historia, 150, 'se abre'); await hasta(() => !!document.querySelector('.mk-modo') && +getComputedStyle(document.getElementById('fade')).opacity < 0.02, 60, 'se aclara'); await espera(1800); await pasos(3);
    await page.evaluate(async src => { window.H = window.Malkevnia.modos.instancia.historia; window.__robot = window.__robot || await import(URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))); window.R = window.__robot.crearRobot(window.H); }, ROBOT);
  };
  const pausa = async () => { await page.evaluate(() => { document.exitPointerLock?.(); }); await espera(150); for (let i = 0; i < 3 && !await page.evaluate(() => window.H.M.enPausa); i++) { await tecla('Escape'); await espera(260); await pasos(1); } return page.evaluate(() => (window.H.M.enPausa ? document.querySelector('.mk-modo').innerText.replace(/\s+/g, ' ').slice(0, 260) : null)); };
  const boton = async t => { const b = page.locator('.mk-modo button', { hasText: t }).first(); if (movil) await b.tap(); else await b.click(); await espera(120); };
  const EN_CUARTO = () => window.H.donde === 'cuarto' && window.H.C?.cap?.id === 'cuarto' && window.H.M.sitio?.ficha.id === 'cuarto';
  const aLaNave = async () => { await pausa(); await boton('Salir al pasillo'); await hasta(() => window.Malkevnia.modos.actual === 'nave' && !document.querySelector('.mk-modo'), 60, 'de vuelta en la nave'); await espera(900); await pasos(4); };
  const embarca = async () => { const t = Date.now(), listo = () => Promise.race([Promise.resolve(window.Malkevnia?.preparada || new Promise(() => {})).then(() => true), new Promise(r => setTimeout(() => r(false), 60))]); while (!await page.evaluate(listo)) { if (Date.now() - t > 180000) throw new Error('no arranca tras recargar'); await pasos(1); await espera(200); } await pasos(3); await page.click('#go'); await pasos(2); await espera(300); await page.evaluate(() => { const f = document.getElementById('fade'); if (f) f.style.transition = 'none'; }); };
  const enElTablero = async (t, k) => { await page.evaluate(t => { window.Malkevnia.extensiones.logros.abrir(t); }, t); await anda(900); await saca(k); await page.evaluate(() => window.Malkevnia.extensiones.logros.tablero.close?.()); await anda(500); };

  /** Lo que tiene que quedar a bordo, y los avisos con que se cuenta. */
  const queda = (t, v) => {
    const casa = t.diario.find(e => e.k === 'casa'); di('después', JSON.stringify({ ...t, diario: t.diario.length })); di('avisos', JSON.stringify(v)); console.log('   ', JSON.stringify(casa));
    bien(t.diario.length === 14 && casa?.nombre === '¡A merendar!' && !/991/.test(JSON.stringify(casa)), 'el diario lo apunta con su nombre de después'); bien(v.filter(x => /^¡A merendar!, anotado en el diario/.test(x)).length === 1, 'y lo dice una vez'); bien(t.logros.includes('un-punto-mas') && v.some(x => /Un punto más/.test(x)), 'el logro'); bien(t.mision === 'true 1/1 1/1 13/13', 'la misión sigue en trece', t.mision); bien(t.punto && t.partida.final && t.partida.casa.fin && !t.partida.actual, 'hay un punto más en el puente');
  };
  const alPuente = async k => { await ver(56.4, 14.6, 0.35, -0.12); await anda(1200); await saca(k + '-lejos'); await ver(57.4, 13.6, 0, -0.05); await anda(900); await saca(k); };
  const fin = () => console.log(fallos.length ? `FALLOS: ${fallos.join(' · ')}` : 'TODO BIEN');

  // ——— a bordo, con las trece en el diario y nada más ———
  await vigila(); await ver(21.75, 12.6, 0.9); await pasos(4); await hasta(() => window.Malkevnia.logros?.state.diario.filter(e => /^historia:/.test(e.k)).length > 12, 40, 'las trece, en el diario'); await calma();
  let t = await tablero(); di('antes', JSON.stringify({ ...t, diario: t.diario.length })); bien(t.diario.length === 13 && !t.diario.some(e => e.k === 'casa'), 'el diario lleva trece'); bien(!t.punto && !t.logros.includes('punto-mas'), 'ni punto ni logro de más'); bien(t.mision === 'true 1/1 1/1 13/13', 'la misión, hecha', t.mision);
  for (const p of ['diario', 'logros']) await enElTablero(p, 'antes-' + p); let a = await asoma(); bien(!a.length, 'la nave no lo nombra', JSON.stringify(a)); await ruta();

  // ——— si se cierra la página allí, nada más acabar ———
  if (process.env.DESDE === 'vuelta') {
    await page.evaluate(() => { const k = 'malkevnia.historia.v1', d = JSON.parse(localStorage.getItem(k)); d.caps.casa = { fin: true, vuelta: 0, hechos: { campana: 1 }, estado: { titulo: 1 }, sitio: {} }; d.final = true; d.titulo = 'Atlas de las cosas encendidas'; d.cuarto.estado.casa = 2; localStorage.setItem(k, JSON.stringify(d)); });
    await page.reload({ waitUntil: 'load', timeout: 90000 }); await embarca(); await vigila(); await ver(21.75, 12.6, 0.9); let v = await avisos(16000); t = await tablero(); queda(t, v); await alPuente('puente'); await ruta();
    await entra(/Entrar al cuarto de escucha/); await robot('dentro', async () => { R.dicho.length = 0; await R.hasta(() => !!H.C.cosas?.ultima, 30); }); await corre('cuarto-vuelta', 'vuela', 'mesa'); await aLaNave(); const r = await ruta(); bien(r.join() === 'cuarto,nave', 'lo de la vuelta se oye ese día', r.join(' → ')); v = await avisos(7000); bien(!v.some(x => SUYO.test(x)), 'sin avisos repetidos', JSON.stringify(v)); bien(JSON.stringify((await tablero()).diario) === JSON.stringify(t.diario), 'el diario, como estaba'); return fin();
  }

  // ——— del cuarto, directo ———
  await entra(/^E?\s*Entrar al cuarto de escucha/); await corre('cuarto-dobla', 'entra', 'luz'); await corre('cuarto-brujula', 'entra', 'parada');
  await robot('¿bajamos?', async () => { R.elige = () => 0; await R.hasta(() => H.donde === 'viaje', 60); return R.dicho.slice(-3); }); await robot('vuela', async () => { await R.hasta(() => H.C?.cosas?.mundo, 90); await R.corre(5); return R.paso().donde; }); await saca('viaje');
  let p = await pausa(); bien(/hoja 991/i.test(p || '') && !/merendar/i.test(p), 'la pausa, en vuelo', p); await saca('viaje-pausa'); await boton('Seguir');
  await robot('llega', async () => { await R.hasta(() => H.donde === 'sitio' && H.C?.enPaso, 400, 1 / 20); return R.paso(); }); let r = await ruta(); bien(r.join() === 'cuarto,viaje:casa,sitio:casa', 'de la hoja se va allí, sin pasar por el pasillo', r.join(' → '));
  await corre('c14-casa', 'llegada', 'banco');

  // ——— a medias: a la nave, y otra vez ———
  if (si('MEDIAS')) {
    a = await asoma(); bien(!a.length, 'hasta aquí no se ha escrito su nombre', JSON.stringify(a)); p = await pausa(); bien(/hoja 991/i.test(p || '') && !/merendar/i.test(p), 'la pausa, en el sitio', p); await saca('medias-pausa'); await boton('Volver a la nave');
    await robot('al cuarto, a medias', async ok => { await R.hasta(new Function(`return (${ok})()`), 90); await R.corre(5); return [R.dicho.slice(-2), R.paso().rumbo, H.P.d.actual]; }, String(EN_CUARTO)); await saca('medias-cuarto'); await aLaNave(); const v = await avisos(5000); t = await tablero(); r = await ruta();
    di('a medias', JSON.stringify({ ...t, diario: t.diario.length }), JSON.stringify(v)); bien(r.join() === 'cuarto,nave', 'se vuelve al cuarto y luego a la nave', r.join(' → ')); bien(t.diario.length === 13 && !t.punto && !t.logros.includes('punto-mas') && !v.some(x => SUYO.test(x)), 'a medias no se apunta nada ni se dice', JSON.stringify(v)); a = await asoma(); bien(!a.length, 'y sigue sin nombrarse', JSON.stringify(a));
    await entra(/Seguir con la historia/); await robot('sigue', async () => { await R.corre(4); await R.usa('hangar').catch(async () => { await R.anda([[0.3, 1.6], [0.2, 2.2]], { cerca: 0.4, tope: 8 }).catch(() => {}); await R.usa('hangar'); }); await R.hasta(() => H.donde === 'sitio' && H.C?.enPaso, 400, 1 / 20); await R.corre(2); return R.paso(); }); await saca('sigue');
    await robot('hasta la puerta', async () => { const p = H.M.capitan.pos; let k = 0, m = 1e9; bueno.forEach(([x, z], i) => { const d = Math.hypot(x - p.x, z - p.z); if (d < m) { m = d; k = i; } }); if (Math.hypot(p.x, p.z) > 8) await R.anda(bueno.slice(k, 21), { corre: true }); return [R.paso(), Object.keys(H.P.cap('casa').hechos)]; }); await ruta();
  }
  await corre('c14-casa', 'puerta', 'silencio'); a = await asoma(); bien(!a.length, 'hasta la campana no se ha escrito su nombre', JSON.stringify(a)); await corre('c14-casa', 'titulo', 'libelula'); a = await asoma(); bien(a.length && a.every(x => x[0] === 'sitio:casa'), 'el nombre sale allí', JSON.stringify(a[0]));
  p = await pausa(); bien(/A merendar/.test(p || ''), 'y desde entonces, en la pausa', p); await saca('acabado-pausa'); await boton('Seguir');

  // ——— de vuelta: al cuarto, y luego a la nave ———
  await robot('sube a la Libélula', async ok => { await R.anda([[-2.9, 42.2]], { cerca: 0.3 }).catch(() => {}); await R.usa('salida'); R.dicho.length = 0; await R.hasta(new Function(`return (${ok})() && !!H.C.cosas?.ultima`), 120); return R.paso(); }, String(EN_CUARTO)); await corre('cuarto-vuelta', 'vuela', 'mesa'); await aLaNave(); r = await ruta(); bien(r.join() === 'cuarto,nave', 'se vuelve al cuarto y luego a la nave', r.join(' → '));
  let v = await avisos(14000); t = await tablero(); queda(t, v);
  let l = await alPanel(); bien(/Entrar al cuarto de escucha/.test(l), 'el letrero del panel', l); await enElTablero('diario', 'despues-diario'); await page.evaluate(() => { window.Malkevnia.extensiones.logros.abrir('logros'); }); await anda(500); await page.evaluate(() => [...document.querySelectorAll('.lg-tablero button')].find(e => /^Secretos/.test(e.textContent.trim()))?.click()); await anda(500); await saca('despues-secretos'); await page.evaluate(() => window.Malkevnia.extensiones.logros.tablero.close?.()); await anda(400);
  await alPuente('puente');

  // ——— otro día ———
  if (si('DIA')) {
    await page.reload({ waitUntil: 'load', timeout: 90000 }); await embarca(); await vigila(); await ver(21.75, 12.6, 0.9); v = await avisos(9000); const t2 = await tablero(); bien(JSON.stringify(t2.diario) === JSON.stringify(t.diario) && t2.punto && t2.logros === t.logros, 'otro día, a bordo todo sigue igual'); bien(!v.some(x => SUYO.test(x)), 'y no se repite ningún aviso', JSON.stringify(v)); await alPuente('otro-dia-puente'); await ruta();
    await entra(/Entrar al cuarto de escucha/); await corre('cuarto-otra-vez', 'entra', 'vamos'); await robot('vuela', async () => { R.dicho.length = 0; await R.hasta(() => H.C?.cosas?.mundo, 90); await R.corre(6); return R.dicho; }); await saca('otro-dia-viaje'); await robot('llega', async () => { await R.hasta(() => H.donde === 'sitio' && H.C && H.M.sitio?.piezas?.atlas, 400, 1 / 20); return R.dicho; }); r = await ruta(); bien(r.join() === 'cuarto,viaje:casa,sitio:casa', 'otro día se va igual, desde la casita', r.join(' → '));
    await corre('c14-otro', 'llegada', 'vuelve'); bien(await page.evaluate(() => H.P.fin('casa') && H.P.d.final && H.P.d.titulo === 'Las que volvieron' && !H.P.d.actual), 'es la visita: nada se deshace, y el título se puede cambiar');
    await robot('sube a la Libélula', async ok => { await R.anda(bueno.slice(0, 4).reverse()); await R.anda([[-2.4, 41.6], [-2.9, 42.2]], { cerca: 0.3 }).catch(() => {}); await R.usa('salida'); R.dicho.length = 0; await R.hasta(new Function(`return (${ok})() && !!H.C.cosas?.ultima`), 120); await R.corre(6); return [R.paso().usables.map(u => u.id), R.dicho]; }, String(EN_CUARTO)); await robot('mira la mesa', async () => { H.M.capitan.coloca(-0.1, 0, 1.4, 0, 0); R.mira(-0.05, 0.86, 0.5); H.M.sitio.S.campo(38, 0); await R.corre(0.4); }); await saca('otro-dia-mesa'); await aLaNave(); r = await ruta(); v = await avisos(8000); const t3 = await tablero();
    bien(r.join() === 'cuarto,nave', 'y se vuelve igual', r.join(' → ')); bien(JSON.stringify(t3.diario) === JSON.stringify(t.diario) && t3.logros === t.logros && t3.punto, 'el diario y los logros, como estaban'); bien(!v.some(x => SUYO.test(x)), 'sin avisos repetidos', JSON.stringify(v)); l = await alPanel(); bien(/Entrar al cuarto de escucha/.test(l), 'el letrero del panel', l);
  }
  fin();
};
