const { chromium } = require('playwright');
const t0 = Date.now();
exports.abrir = async (opts = {}) => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext(opts.ctx || { viewport: { width: 1000, height: 640 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !/ReadPixels|GPU stall/.test(m.text())) errs.push(m.type() + ': ' + m.text()); if (opts.log) console.log('console:', m.text()); });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n')[1]));
  return { b, p, errs };
};
let malos = 0;
exports.ok = (c, txt, extra = '') => { if (!c) malos++; console.log(`${c ? 'OK  ' : 'MAL '} [${((Date.now() - t0) / 1000).toFixed(0)}s] ${txt}`, extra === '' ? '' : JSON.stringify(extra)); return c; };
exports.fin = async (b, errs) => { exports.ok(!errs.length, 'sin errores de página', errs.slice(0, 6)); console.log(malos ? `== ${malos} fallos` : '== todo bien'); await b.close(); };
exports.esperar = (p, ms) => p.waitForTimeout(ms);
// espera a una condición evaluada en la página (hasta ms)
exports.hasta = async (p, fn, ms = 8000, arg) => { try { await p.waitForFunction(fn, arg, { timeout: ms, polling: 60 }); return true; } catch { return false; } };
exports.entrar = async (p, url = 'http://127.0.0.1:8765/index.html') => {
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForFunction(() => window.__demo, null, { timeout: 40000 });
  await p.click('#bEmu');
  await p.waitForFunction(() => __demo.vr.active === 'xr' && __demo.vr.head.y > 0.5, null, { timeout: 40000 });
  await p.waitForTimeout(700);
};
// mira con la cabeza emulada hacia un punto del mundo (x,y,z)
exports.mirarA = async (p, x, y, z, ms = 450) => { await p.evaluate(([x, y, z]) => {
  const { vr, emu } = window.__demo; const h = vr.head; const st = emu.estado;
  const dx = x - h.x, dy = y - h.y, dz = z - h.z;
  st.yaw = Math.atan2(-dx, -dz) - vr.rig.rotation.y; st.pitch = Math.atan2(dy, Math.hypot(dx, dz));
}, [x, y, z]); await p.waitForTimeout(ms); };
exports.irA = async (p, x, z, yaw = 0) => { await p.evaluate(([x, z, yaw]) => { const { vr, player } = __demo; vr.teleport(x, z, yaw); }, [x, z, yaw]); await p.waitForTimeout(700); };
exports.centroBoton = (p, cual, id) => p.evaluate(([cual, id]) => {
  const l = window.__demo.vr._interno[cual]; const b = l.botones.find(b => b.id === id); if (!b) return null;
  const W = l.canvas.width, H = l.canvas.height, g = l.mesh.geometry.parameters;
  const v3 = new l.mesh.position.constructor(((b.x + b.w / 2) / W - .5) * g.width, (.5 - (b.y + b.h / 2) / H) * g.height, 0);
  l.mesh.updateMatrixWorld(true); l.mesh.localToWorld(v3); return [v3.x, v3.y, v3.z];
}, [cual, id]);
exports.boton = async (p, cual, id) => { const c = await exports.centroBoton(p, cual, id); if (!c) return false; await exports.mirarA(p, ...c, 500); await exports.gatillo(p); return true; };
exports.gatillo = async (p, ms = 260) => { await p.evaluate(() => { __demo.emu.estado.gatillo = true; }); await p.waitForTimeout(ms); await p.evaluate(() => { __demo.emu.estado.gatillo = false; }); await p.waitForTimeout(350); };
exports.tecla = async (p, k, ms = 200) => { await p.keyboard.down(k); await p.waitForTimeout(ms); await p.keyboard.up(k); await p.waitForTimeout(250); };
exports.foto = (p, n) => p.screenshot({ path: `${process.env.OUT || __dirname + '/shots'}/${n}.png` });
exports.cabeza = p => p.evaluate(() => { const h = __demo.vr.head; return { x: +h.x.toFixed(2), y: +h.y.toFixed(2), z: +h.z.toFixed(2), yaw: +h.yaw.toFixed(2) }; });
exports.cerca = (a, b, e = 0.08) => Math.abs(a - b) <= e;
