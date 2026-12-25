// Con el móvil tumbado (--movil --ancho 640 --alto 360): el aviso breve, al lado de cada ficha; los logros, con el tablero abierto; la pausa, el reloj y un volante. Con foto de cada cosa.
module.exports = async ({ page, foto, pasos, espera, seg }) => {
  const asienta = async n => { for (let i = 0; i < n; i++) { await pasos(2); await espera(80); } }, ev = (f, a) => page.evaluate(f, a);
  const LARGO = 'Toca «Reloj» para mirar tu muñeca. En el pasillo hay un espejo para cambiarte de traje.';
  const cajas = q => ev(q => Object.fromEntries(Object.entries(q).map(([k, s]) => [k, [...document.querySelectorAll(s)].filter(e => e.checkVisibility?.({ checkVisibilityCSS: true, checkOpacity: true }) && e.getBoundingClientRect().width).map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); })])), q);
  const dice = async (n, q) => { const c = await cajas(q); console.log(seg(), n, JSON.stringify(c)); return c; };
  const pisa = (a, b) => a && b && a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  let mal = 0; const juzga = (q, si) => { if (!si) mal++; console.log(si ? '  ok ' : '  MAL', q); };
  const cierra = async () => { for (let k = 0; k < 6; k++) { const e = await ev(() => ({ m: window.Malkevnia.modal || null, p: !document.getElementById('pause').hidden, q: !document.getElementById('panel').hidden })); if (!e.m && !e.p && !e.q) return; if (e.p) await ev(() => document.getElementById('resume').click()); else await page.keyboard.press('Escape'); await asienta(6); } };
  await ev(() => window.Malkevnia.preparada); await asienta(6);
  // la primera vez sale la pista del reloj: al tocarlo, se va
  await ev(() => { const M = window.Malkevnia; M.teleport(0, M.rooms.pasillo ? M.rooms.pasillo.cz : 0, 0); });
  for (let k = 0; k < 60 && !(await ev(() => /muñeca|reloj/.test(document.getElementById('mk-toasts').textContent))); k++) await asienta(3);
  await dice('pista del reloj', { aviso: '.mk-toast.on', reloj: '.cf-reloj' }); juzga('la pista sale', await ev(() => /muñeca|reloj/.test(document.getElementById('mk-toasts').textContent)));
  if (await ev(() => !!document.querySelector('.cf-reloj'))) await ev(() => document.querySelector('.cf-reloj').click()); else await page.keyboard.press('KeyH');
  await asienta(8); juzga('y al mirar el reloj se va', await ev(() => !/muñeca|reloj/.test(document.getElementById('mk-toasts').textContent))); await foto('av-reloj'); await page.keyboard.press('KeyH'); await asienta(6);
  // la pausa se lleva el que hubiera
  await ev(t => window.Malkevnia.hud.toast(t, { ms: 9000 }), LARGO); await asienta(2); await page.keyboard.press('Escape'); await asienta(5);
  juzga('la pausa se abre sin avisos encima', await ev(() => !document.getElementById('pause').hidden && !document.getElementById('mk-toasts').children.length)); await foto('av-pausa'); await cierra();
  // el tablero de logros
  await ev(() => { window.Malkevnia.logros?.toast?.({ titulo: 'Toma de guardia', texto: 'Embarca en La Malkevnia.' }); }); await asienta(3); await ev(() => window.Malkevnia.extensiones.logros.abrir('logros')); await asienta(8);
  const v = await dice('tablero', { tablero: '.lg-tablero .lg-holo', logro: '.lg-aviso' }); console.log('   ventana', await ev(() => innerWidth + '×' + innerHeight)); juzga('con el tablero abierto el logro no tapa ningún texto', !v.logro.length || !(await cajas({ t: '.lg-tablero :is(h2,h3,p,button,span)' })).t.some(a => pisa(a, v.logro[0]))); await foto('av-tablero'); await cierra();
  // las fichas
  const FICHA = '.cmr-ficha.cmr-on,.lib3d-ficha:not([hidden]),.kx-card.on';
  for (const [n, abre] of [
    ['camarote', () => { const M = window.Malkevnia, p = M.layout.rooms.find(r => r.id === 'camarote').spawn; M.teleport(p.x, p.z, p.yaw); const c = M.extensiones.camarote.camarote, o = c.objetivos.find(o => /corcho|recorte|foto/i.test(o.id + ' ' + o.etiqueta)); c.interact(o.id); return o.id; }],
    ['juegos', () => { const M = window.Malkevnia, r = M.rooms.juegos; M.teleport(r.cx - .55, r.z1 - 1.5, Math.PI); const k = window.__kallax; k.select(k.items[40].id); return k.items[40].name; }],
    ['biblioteca', () => { const M = window.Malkevnia, r = M.rooms.biblioteca; M.teleport(r.x0 + 1.5, r.cz - .3, Math.PI / 2); M.player.pitch = -.05; return 'espera'; }],
  ]) {
    await ev(t => window.Malkevnia.hud.toast(t, { ms: 30000 }), LARGO); await asienta(2);
    let que = await ev(abre); if (n === 'biblioteca') { await asienta(8); que = await ev(() => { const i = window.__nave.interact.find(i => /Sacar «/.test(i.label)); i?.run(); return i?.label || 'nada'; }); }
    await asienta(20); await espera(600); await asienta(2);
    const c = await dice(`${n} (${que})`, { ficha: FICHA, aviso: '.mk-toast.on' }); juzga('la ficha y el aviso no se pisan', c.ficha.length && c.aviso.length && !c.aviso.some(a => pisa(a, c.ficha[0])));
    await ev(() => { window.Malkevnia.logros?.toast?.({ titulo: 'Mira en la sala de máquinas, que es donde duerme', texto: '' }); }); for (let k = 0; k < 60 && !(await cajas({ l: '.lg-aviso' })).l.length; k++) await asienta(2); await espera(1300); await asienta(2);
    const l = await dice('   y con un logro', { logro: '.lg-aviso', aviso: '.mk-toast.on', pildoras: '#mk-pildoras' }); juzga('el logro no pisa la ficha ni el aviso', l.logro.length && ![...c.ficha, ...l.aviso].some(a => l.logro.some(b => pisa(a, b)))); juzga('sin píldoras a medias', !l.pildoras.some(a => pisa(a, c.ficha[0]))); await foto('av-' + n);
    await ev(() => document.getElementById('mk-toasts').replaceChildren()); await page.keyboard.press('Escape'); await asienta(10); await cierra(); await asienta(3);
  }
  // un volante
  await ev(() => { const M = window.Malkevnia, i = M && window.__nave.interact.find(i => /válvula de refrigerante/i.test(typeof i.label === 'function' ? i.label() : i.label)); M.teleport(i.x, i.z, M.player.yaw); i.run(); }); await asienta(12);
  const s = await dice('volante', { panel: '.smq:not(.smq-ensayo)>.smq-modo', barra: '#mk-barra', reloj: '.smq-pildora' }); juzga('el volante no llega a los botones de arriba', s.panel.length && !pisa(s.panel[0], s.barra[0])); juzga('y cabe en la pantalla', s.panel[0]?.[3] <= await ev(() => innerHeight - 4)); await foto('av-volante');
  console.log(mal ? `${mal} MAL` : 'todo bien');
};
