// ayudas para probar el montaje VR dentro de la copia local de la nave
const L = require('../t/lib.cjs');
Object.assign(exports, L);
// IWER lanza un resize al terminar, antes de que Three se entere de que la sesión acabó: solo pasa con el emulador
exports.fin = (b, errs) => L.fin(b, errs.filter(e => !/change size while VR/.test(e)));
exports.foto = (p, n) => p.screenshot({ path: `${__dirname}/shots/${n}.png` });
const IWER = 'https://cdn.jsdelivr.net/npm/iwer@2.6.0/build/iwer.module.min.js';
exports.nave = async ({ ancho = 760, alto = 470, casco = false, ctx = null, antes = null, ayuda = false, todo = true } = {}) => {
  const r = await L.abrir({ ctx: ctx || { viewport: { width: ancho, height: alto } } });
  if (casco) await r.p.addInitScript(u => { window.__iwer = import(u).then(I => { const d = new I.XRDevice(I.metaQuest3, { stereoEnabled: false }); d.installRuntime({ forceInstall: true }); window.__dev = d; }); }, IWER);
  if (!ayuda) await r.p.addInitScript(() => { try { localStorage.setItem('malkevnia.vr.ayuda', '1'); } catch {} });
  if (antes) await antes(r.p);
  await r.p.goto('http://127.0.0.1:8766/index.html', { waitUntil: 'load' });
  await r.p.waitForFunction(() => window.Malkevnia?.extensiones && window.Malkevnia?.loaded && window.Malkevnia?.vr, null, { timeout: 60000 });
  if (todo) await r.p.waitForFunction(() => Malkevnia.preparada, null, { timeout: 60000 });   // todas las extensiones montadas (iluminación, recreativas…)
  return r;
};
// embarca y entra en VR con el emulador; deja window.__demo como en la sala de pruebas
exports.dentro = async p => {
  await p.click('#go'); await p.waitForTimeout(400);
  await p.evaluate(async () => { const M = Malkevnia; await M.vr.emular(); const X = M.extensiones?.vr; window.__demo = { vr: M.vr.nucleo, emu: (X?.emulador || X?.instancia?.emulador || X?.api?.emulador), player: M.player }; });
  await p.waitForFunction(() => __demo.vr.active === 'xr' && __demo.vr.head.y > 0.5, null, { timeout: 40000 });
  await p.waitForTimeout(900);
};
exports.sala = async (p, id) => { await p.evaluate(id => { const r = Malkevnia.layout.rooms.find(r => r.id === id); __demo.emu.estado.pitch = 0; __demo.vr.teleport(r.spawn.x, r.spawn.z, r.spawn.yaw); }, id); await p.waitForTimeout(1100); };
exports.ir = async (p, x, z, yaw) => { await p.evaluate(([x, z, yaw]) => __demo.vr.teleport(x, z, yaw), [x, z, yaw]); await p.waitForTimeout(900); };
exports.panel = p => p.evaluate(() => { const q = __demo.vr._interno.panelAbierto; return q ? { eb: q.datos.eb, titulo: q.datos.titulo, texto: q.datos.texto, botones: q.botones.map(b => b.label), cierre: q.cierre, paginas: q.paginas.length, lienzo: q.lienzo === __demo.vr._interno.lector ? 'lector' : 'panel' } : null; });
exports.pulsarEnPanel = async (p, id) => { const cual = (await exports.panel(p))?.lienzo; return cual ? L.boton(p, cual, id) : false; };
exports.apunta = p => p.evaluate(() => { const c = __demo.vr.controllers.find(k => k.mano === 'right'); return c?.hover ? { tipo: c.hover.tipo, label: c.hover.item?.label ?? c.hover.boton?.label ?? null, dist: +c.hover.dist.toFixed(2), lejos: !!c.hover.lejos, externo: !!c.hover.externo } : null; });
exports.estado = p => p.evaluate(() => { const M = Malkevnia, h = M.vr.cabeza; return { vr: M.vr.active, modo: M.modo?.mode, sala: __nave?.sala, x: +h.x.toFixed(2), y: +h.y.toFixed(2), z: +h.z.toFixed(2), yaw: +h.yaw.toFixed(2), sentado: !!M.player.seated, clase: document.documentElement.className }; });
