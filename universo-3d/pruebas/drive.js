// node drive.js scenario.js [w h dpr mobile] — runs a scenario module (async ({pg, shot, log, st, steps}) => {}) against local.html
const { chromium } = require('/opt/node22/lib/node_modules/playwright'); const path = require('path');
(async () => {
  const [sc, w = 1280, h = 720, dpr = 1, mob = 0, page = 'local.html'] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...(process.env.PAR ? ['--enable-angle-features=enableParallelCompileAndLink'] : [])] });   // PAR=1: programs compile in other threads and say when they are ready, as on Windows
  const cx = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr, hasTouch: !!+mob, isMobile: !!+mob });
  const pg = await cx.newPage(); const errs = [];
  if (!process.env.FONTS) await pg.route(/fonts\.g(oogleapis|static)\.com/, (r) => r.abort());
  pg.on('console', (m) => { const t = m.text(); if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|software WebGL|ERR_FAILED|GPU stalls|CONTEXT_LOST/i.test(t)) errs.push(m.type() + ': ' + t.slice(0, 1800)); });
  pg.on('pageerror', (e) => errs.push('pageerror: ' + e.message + '\n' + (e.stack || '').slice(0, 600)));
  const shot = (n) => pg.screenshot({ path: path.join(__dirname, 'shots', n + '.png') });
  const steps = (n, dt = 1 / 30, draw = false) => pg.evaluate(([n, dt, draw]) => { for (let i = 0; i < n; i++) window.__u._step(dt, draw && i === n - 1); }, [n, dt, draw]);
  const st = () => pg.evaluate(() => { const s = window.__u._state(); delete s.ship; return s; });
  const open = async (q = '') => { await pg.goto('http://localhost:8765/' + page + q, { waitUntil: 'load' }); };
  try { await require(path.resolve(sc))({ pg, cx, shot, steps, st, open, log: console.log, args: process.argv.slice(2) }); } catch (e) { console.log('SCENARIO ERROR', e.message.slice(0, 1500)); }
  console.log(errs.length ? 'CONSOLE:\n' + [...new Set(errs)].join('\n') : 'console clean');
  await b.close();
})();
