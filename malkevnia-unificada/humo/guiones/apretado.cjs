// Textos que se pisan, se salen o se cortan en una pantalla dada: el HUD, los paneles de a bordo, todo lo que se usa en cada sala y los viajes. Con foto de cada cosa.
//   QUE=abordo,salas,viajes   PANELES=vitrina,plano…   SALAS=camarote,cine…   VIAJES=atlas,…   (con --ancho y --alto, y --movil si es con el dedo)
module.exports = async ({ page, foto, pasos, espera, seg }) => {
  // textos que se pisan entre sí o con un icono, que se salen de su botón o de la pantalla, o que quedan cortados sin puntos suspensivos
  const mira = donde => page.evaluate(donde => {
    const L = {}, di = (q, a, b) => { const k = `${donde} · ${q} · ${a}${b ? ' ⟷ ' + b : ''}`; L[k] = (L[k] || 0) + 1; };
    const ve = e => e.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true });
    const deQuien = e => { const p = e.closest('[id]'); return (p?.id ? '#' + p.id + ' ' : '') + (e.tagName.toLowerCase() + (e.classList.length ? '.' + [...e.classList].slice(0, 2).join('.') : '')); };
    const piezas = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const recorte = e => { let r = { l: 0, t: 0, r: innerWidth, b: innerHeight }; for (let p = e; p && p !== document.documentElement; p = p.parentElement) { const s = getComputedStyle(p); if (/hidden|clip|auto|scroll/.test(s.overflowX + s.overflowY)) { const q = p.getBoundingClientRect(); r = { l: Math.max(r.l, q.left), t: Math.max(r.t, q.top), r: Math.min(r.r, q.right), b: Math.min(r.b, q.bottom) }; } if (s.position === 'fixed') break; } return r; };
    const arriba = (e, x, y) => { const f = document.elementsFromPoint(x, y); return f.some(q => q === e || e.contains(q) || q.contains(e)) ; };
    while (w.nextNode()) { const n = w.currentNode, e = n.parentElement; if (!n.data.trim() || !e || /^(SCRIPT|STYLE|NOSCRIPT|TITLE)$/.test(e.tagName) || e.closest('[aria-hidden=true]:not(.mkc)') && !e.closest('button') || !ve(e)) continue;
      const s = getComputedStyle(e); if (parseFloat(s.fontSize) < 2 || s.color === 'rgba(0, 0, 0, 0)' && s.backgroundImage === 'none') continue;
      const g = document.createRange(); g.selectNodeContents(n); const c = recorte(e);
      for (const q of g.getClientRects()) { if (q.width < 3 || q.height < 3) continue; const v = { l: Math.max(q.left, c.l), t: Math.max(q.top, c.t), r: Math.min(q.right, c.r), b: Math.min(q.bottom, c.b) };
        const fuera = q.left < -2 || q.right > innerWidth + 2; if (v.r - v.l < 3 || v.b - v.t < 3) continue;
        if (fuera && !e.closest('[class*=cinta],[class*=marquee]')) di('se sale de la pantalla', deQuien(e) + ' «' + n.data.trim().slice(0, 34) + '»');
        else if (q.right - v.r > 3 && !/ellipsis/.test(s.textOverflow + getComputedStyle(e.parentElement).textOverflow) && !/auto|scroll/.test([...(function* () { for (let p = e; p; p = p.parentElement) yield getComputedStyle(p).overflowX; })()].join(' '))) di('cortado', deQuien(e) + ' «' + n.data.trim().slice(0, 34) + '»');
        const b = e.closest('button,a,[role=button],input'); if (b) { const r = b.getBoundingClientRect(); if (r.width > 8 && (q.left < r.left - 1 || q.right > r.right + 1 || q.top < r.top - 2 || q.bottom > r.bottom + 2) && (getComputedStyle(b).borderTopWidth !== '0px' || getComputedStyle(b).backgroundColor !== 'rgba(0, 0, 0, 0)')) di('se sale del botón', deQuien(b) + ' «' + n.data.trim().slice(0, 34) + '»'); }
        // solo la altura de las letras, no la del renglón
        const h = parseFloat(s.fontSize) * .72, m = (q.top + q.bottom) / 2; piezas.push({ e, txt: n.data.trim().slice(0, 34), l: v.l, r: v.r, t: Math.max(v.t, m - h / 2), b: Math.min(v.b, m + h / 2) }); } }
    for (const g of document.querySelectorAll('svg')) { if (!ve(g)) continue; const q = g.getBoundingClientRect(); if (q.width < 6 || q.width > 60 || q.height > 60 || q.right < 0 || q.bottom < 0 || q.left > innerWidth || q.top > innerHeight) continue; const d = q.width * .2; piezas.push({ e: g, txt: '(icono)', l: q.left + d, r: q.right - d, t: q.top + d, b: q.bottom - d }); }
    for (let i = 0; i < piezas.length; i++) for (let j = i + 1; j < piezas.length; j++) { const a = piezas[i], b = piezas[j]; if (a.e === b.e || a.txt === '(icono)' && b.txt === '(icono)') continue; const x = Math.min(a.r, b.r) - Math.max(a.l, b.l), y = Math.min(a.b, b.b) - Math.max(a.t, b.t); if (x < 2.5 || y < 2.5) continue;
      const cx = (Math.max(a.l, b.l) + Math.min(a.r, b.r)) / 2, cy = (Math.max(a.t, b.t) + Math.min(a.b, b.b)) / 2, f = document.elementsFromPoint(cx, cy);
      // si una de las dos va en un panel opaco que tapa a la otra, no se pisan: la de debajo no se ve
      const tapa = (alto, bajo) => { for (let p = alto; p && !p.contains(bajo); p = p.parentElement) { const s = getComputedStyle(p), al = c => { const v = c.split(/[, /]+/).filter(Boolean).map(Number); return v.length < 4 ? 1 : v[3]; }, m = /rgba?\(([^)]+)\)/.exec(s.backgroundColor); if (m && al(m[1]) > .9) return true; const g = [...s.backgroundImage.matchAll(/rgba?\(([^)]+)\)/g)].map(x => al(x[1])); if (/gradient/.test(s.backgroundImage) && g.length && Math.min(...g) > .9) return true; } return false; };
      const ia = f.findIndex(q => q === a.e || a.e.contains(q)), ib = f.findIndex(q => q === b.e || b.e.contains(q)); const [alto, bajo] = (ia < 0 ? 1e9 : ia) <= (ib < 0 ? 1e9 : ib) ? [a, b] : [b, a]; if (tapa(alto.e, bajo.e)) continue;
      di('se pisan', deQuien(a.e) + ' «' + a.txt + '»', deQuien(b.e) + ' «' + b.txt + '»'); }
    return Object.entries(L).map(([k, n]) => k + (n > 1 ? ' ×' + n : ''));
  }, donde);
  const seguro = async d => { try { return await mira(d); } catch (e) { return ['ERROR ' + String(e).slice(0, 160)]; } };
  const di = async d => { const l = await seguro(d); console.log(seg(), d + ':', l.length ? '' : 'limpio'); for (const x of l) console.log('   ' + x); };
  const ev = (f, a) => page.evaluate(f, a), asienta = async n => { for (let i = 0; i < n; i++) { await pasos(2); await espera(90); } };
  // solo se dibuja para la foto: entre medias la nave se mueve sin pintarse, y esto va diez veces más deprisa
  const pintar = si => ev(si => { const r = window.Malkevnia.renderer; r.__pinta ||= r.render; r.render = si ? r.__pinta : (s, c) => { s.updateMatrixWorld(); if (!c.parent) c.updateMatrixWorld(); }; }, si);
  const retrato = async n => { await pintar(true); await pasos(2); await foto(n); await pintar(false); };
  const abierto = () => ev(() => { const M = window.Malkevnia; return { modal: M.modal || null, modo: M.modos.actual, pausa: !document.getElementById('pause').hidden, panel: !document.getElementById('panel').hidden, cama: M.extensiones?.camarote?.camarote?.ocupado || false, reloj: !!M.extensiones?.['cuerpo-fps']?.cuerpo?.watchOpen }; });
  const cerrar = async () => { for (let k = 0; k < 9; k++) { const e = await abierto(); if (!e.modal && !e.pausa && !e.panel && !e.cama && e.modo === 'nave') return true; if (e.pausa) await ev(() => document.getElementById('resume').click()); else await page.keyboard.press('Escape'); await asienta(e.cama ? 24 : 6); } console.log('   no se cierra', JSON.stringify(await abierto())); return false; };
  const QUE = process.env.QUE || 'abordo,salas,viajes', limpio = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').slice(0, 40);
  await ev(() => window.Malkevnia.preparada); await asienta(6); await pintar(false); await di('a bordo'); await retrato('00-a-bordo');
  if (QUE.includes('abordo')) for (const n of (process.env.PANELES || 'vitrina,misiones,diario,hangar,registro,plano,pausa,reloj,mensaje').split(',')) {
    if (['vitrina', 'misiones', 'diario', 'hangar', 'registro'].includes(n)) await ev(q => window.Malkevnia.extensiones.logros.abrir(q), n === 'vitrina' ? 'logros' : n);
    else if (n === 'plano') await ev(() => { const b = [...document.querySelectorAll('#mk-barra button')].find(b => /plano/i.test(b.ariaLabel || b.title || '')); b ? b.click() : dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyM', key: 'm', bubbles: true })); }); else if (n === 'reloj') await page.keyboard.press('KeyH'); else if (n === 'pausa') await ev(() => window.Malkevnia.pausa.abrir());
    else if (n === 'mensaje') { await ev(() => { window.Malkevnia.hud.toast('Lineda, anotado en el diario'); window.Malkevnia.logros?.toast?.({ titulo: 'Toma de guardia', texto: 'Embarca en La Malkevnia.' }); }); await espera(400); }
    await asienta(n === 'mensaje' ? 4 : 12); await di(n); await retrato('ab-' + n);
    if (n === 'pausa') { await ev(() => { const p = document.getElementById('pause'); (p.querySelector('.mk-p-cuerpo') || p).scrollTop = 1e6; p.scrollTop = 1e6; }); await asienta(3); await di('pausa, por abajo'); await retrato('ab-pausa-abajo'); }
    if (n === 'reloj') { await page.keyboard.press('KeyH'); await asienta(8); }
    await cerrar();
  }
  if (QUE.includes('salas')) {
    const VIAJE = /universo|vuelo|atlas|cartograf|planetario|paseo|compuerta|a pie|rumbo|exterior|salir|^dormir/i, salas = process.env.SALAS ? process.env.SALAS.split(',') : await ev(() => window.Malkevnia.layout.rooms.map(r => r.id));
    for (const s of salas) {
      const ir = () => ev(s => { const M = window.Malkevnia, p = M.layout.rooms.find(r => r.id === s).spawn; M.teleport(p.x, p.z, p.yaw); M.player.pitch = 0; }, s); await ir(); await asienta(4);
      const cosas = await ev(s => { const r = window.Malkevnia.rooms[s]; return window.__nave.interact.map((i, n) => ({ n, x: i.x, z: i.z, que: String(typeof i.label === 'function' ? i.label() : i.label) })).filter(i => i.x >= r.x0 && i.x <= r.x1 && i.z >= r.z0 && i.z <= r.z1)
        .concat(s === 'camarote' ? window.Malkevnia.extensiones.camarote.camarote.objetivos.map(o => ({ id: o.id, que: String(o.etiqueta) })) : []); }, s);
      for (const c of cosas) { if (VIAJE.test(c.que)) continue; const nombre = `sa-${s}-${limpio((c.id ? c.id + ' ' : '') + c.que)}`;
        const mal = await ev(({ n, id }) => { try { if (id) { window.Malkevnia.extensiones.camarote.camarote.interact(id); return null; } const i = window.__nave.interact[n]; const M = window.Malkevnia; M.teleport(i.x, i.z, M.player.yaw); M.player.pitch = 0; i.run(); return null; } catch (e) { return String(e.stack || e).slice(0, 200); } }, c);
        await asienta(c.id ? 24 : 14); await di(`${s} · ${c.que}`); if (mal) console.log('   ERROR', mal); await retrato(nombre); await cerrar(); await ir(); await asienta(2); }
      await di(`${s}, de pie`); await retrato(`sa-${s}`);
    }
  }
  await pintar(true);
  if (QUE.includes('viajes')) for (const v of (process.env.VIAJES || 'atlas,sistema,orbitas,superficie,universo,museo,vuelo,paseo').split(',')) {
    await page.evaluate(() => { window.__ev.length = 0; });
    await page.evaluate(n => { const M = window.Malkevnia; if (n === 'atlas') void M.exoticos.abrir(); else if (n === 'universo') void M.openUniverse(); else if (n === 'museo') void M.ir('museo-gelida'); else if (n === 'vuelo') void M.ir('vuelo'); else if (n === 'paseo') void M.extensiones['paseo-espacial'].entrar(); else void M.bus.emit('destino', { modo: n, id: null }); }, v);
    for (let i = 0; i < 500; i++) { await pasos(1); await espera(80); if (await page.evaluate(() => window.__ev.some(e => e[0] === 'modeready') && !document.querySelector('.mk-ensayo'))) break; }
    await asienta(14); await di(v); await foto('vi-' + v);
    await page.evaluate(() => { void window.Malkevnia.ir('sala=puente'); });
    for (let i = 0; i < 160 && await page.evaluate(() => !!document.querySelector('#uniWrap,.mk-modo,#surf')); i++) { await pasos(3); await espera(80); } await espera(700); await pasos(4);
  }
};
