// node pixeles.cjs <segundos> <semilla>…: recorre los cuerpos de cada sistema desde muchos sitios y busca en la imagen sin comprimir (HDR) píxeles
// imposibles: NaN, infinitos, negativos o disparados. Uno solo se convierte en un cuadrado negro o en una mancha al pasar por el resplandor. Dice de qué pieza salen.
// Por software las cuentas mal hechas dan un número normal y no se ve nada, así que se mete antes un guion que las hace fallar:
//   CUENTAS=tarjeta   (de serie) como la tarjeta más quisquillosa · modulos/superficies/pruebas/rotos/tarjeta.js
//   CUENTAS=estricto  como Chrome en Windows · herramientas/estricto/estricto.js      CUENTAS=blandas  sin nada
// EXO=1: con los mundos exóticos. MOD=…: otra copia del módulo. TOPE: a partir de cuánto brillo se considera disparado. W, H: tamaño, mejor impar (el centro cae en un píxel).
const { chromium } = require('playwright');
(async () => {
  const [seg, ...sem] = process.argv.slice(2); const { DESTINOS } = await import(require('url').pathToFileURL(require('path').join(__dirname, 'modulos/sistemas-estelares/destinos.js')).href);
  const semillas = sem.length ? sem : DESTINOS.map((d) => d.semilla), W = +(process.env.W || 421), H = +(process.env.H || 271), CUENTAS = process.env.CUENTAS || 'tarjeta', TOPE = +(process.env.TOPE || 200);
  const browser = await chromium.launch(require('./navegador.cjs'));
  const todos = {};
  for (const s of semillas) {
    const page = await browser.newPage({ viewport: { width: W, height: H } }); const logs = [];
    page.on('pageerror', (e) => logs.push('pageerror ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 300)); });
    if (CUENTAS !== 'blandas') await page.addInitScript({ path: require('path').join(__dirname, CUENTAS + '.js') });
    await page.addInitScript(() => { let t = 1000; const cola = []; performance.now = () => t; window.requestAnimationFrame = (f) => cola.push(f); window.cancelAnimationFrame = () => {}; window.__paso = (ms) => { t += ms; for (const f of cola.splice(0)) f(t); }; window.__reloj = Date.now.bind(Date); });
    try {
      await page.goto('http://localhost:' + (process.env.PUERTO || 8931) + '/test.html?c=' + (process.env.C || 'alta') + (process.env.EXO ? '&exo=1' : '') + (process.env.MOD ? '&mod=' + process.env.MOD : '') + '#' + s); await page.waitForFunction(() => window.listo, null, { timeout: 60000, polling: 100 });
      const r = await page.evaluate(async ({ seg, TOPE }) => {
        const THREE = await import('three'); const { RenderPass } = await import('three/addons/postprocessing/RenderPass.js');
        const T0 = __reloj(), espera = () => new Promise((r) => setTimeout(r)); const R = visor.renderer, cam = visor.camera, malos = {}; let fotogramas = 0, vistas = 0, buf = null, donde = '', mirando = null;
        const f16 = (h) => { const e = (h >> 10) & 31, m = h & 1023, s = h & 32768 ? -1 : 1; return e === 31 ? (m ? NaN : s * Infinity) : s * (e ? 2 ** (e - 15) * (1 + m / 1024) : 2 ** -14 * (m / 1024)); };
        const revisa = (rt, x0 = 0, y0 = 0, w = rt.width, h = rt.height) => {          // [clase, x, y, valores] del peor píxel, o null
          if (!buf || buf.length < w * h * 4) buf = new Uint16Array(w * h * 4); R.readRenderTargetPixels(rt, x0, y0, w, h, buf); let peor = null, n = 0;
          for (let i = 0; i < w * h * 4; i++) { if ((i & 3) === 3) continue; const v = buf[i]; let c = null; if ((v & 0x7c00) === 0x7c00) c = v & 1023 ? 'NaN' : 'infinito'; else if (v & 0x8000 && v !== 0x8000 && f16(v) < -0.002) c = 'negativo'; else if (v < 0x7c00 && v > 0x4000 && f16(v) > TOPE) c = 'disparado';
            if (!c) continue; n++; const g = { NaN: 4, infinito: 3, negativo: 2, disparado: 1 }[c]; if (!peor || g > peor.g) { const k = i >> 2; peor = { g, c, x: x0 + k % w, y: y0 + (k / w | 0), v: [0, 1, 2, 3].map((q) => +f16(buf[k * 4 + q]).toFixed(2)) }; } }
          if (peor) peor.n = n; return peor; };
        const nombre = (o) => { const l = []; for (let q = o; q && l.length < 5; q = q.parent) l.push(q.name || q.userData?.capa || q.type); return l.join('<') + ' ' + (o.material?.name || o.material?.type || '') + ' ' + (o.material?.fragmentShader ? o.material.fragmentShader.length : ''); };
        const orig = RenderPass.prototype.render;
        RenderPass.prototype.render = function (renderer, wb, rb, dt, mask) {
          orig.call(this, renderer, wb, rb, dt, mask); if (!mirando) return; fotogramas++;
          const p = revisa(rb); if (!p) return;
          // ¿Qué pieza es? Se pinta cada una sola, y se mira ese píxel y los de al lado
          const vis = []; this.scene.traverseVisible((o) => { if (o.isMesh || o.isPoints || o.isLine || o.isSprite) vis.push(o); }); const culpables = []; const capas = vis.map((o) => o.layers.mask); vis.forEach((o) => { o.layers.mask = 0; });
          for (const [i, o] of vis.entries()) { o.layers.mask = capas[i]; orig.call(this, renderer, wb, rb, dt, mask); const q = revisa(rb, Math.max(0, p.x - 2), Math.max(0, p.y - 2), Math.min(5, rb.width - Math.max(0, p.x - 2)), Math.min(5, rb.height - Math.max(0, p.y - 2))); if (q) culpables.push(nombre(o) + ' → ' + q.c + ' ' + q.v.join(',')); o.layers.mask = 0; }
          vis.forEach((o, i) => { o.layers.mask = capas[i]; });
          const k = p.c + ' | ' + (culpables.join(' + ') || 'solo en conjunto: ' + p.v.join(',')).replace(/-?\d+\.\d+/g, (x) => (+x).toPrecision(2)); const kk = p.c + ' | ' + (culpables[0] || 'conjunto').split(' → ')[0]; (malos[kk] ||= { n: 0, px: 0, ej: donde + ' · ' + k.slice(0, 260) }).n++; malos[kk].px = Math.max(malos[kk].px, p.n);
        };
        const pasos = async (n, ms) => { for (let i = 0; i < n; i++) { __paso(ms); await espera(); } };
        for (let i = 0; i < 400 && !(visor.sistema && !visor.root.classList.contains('saltando')); i++) await pasos(1, 40);
        const sys = visor.sistema, cuerpos = sys.bodies.filter((b) => ['estrella', 'planeta', 'anomalia', 'cometa', 'cinturon'].includes(b.tipo)); let az = 1; const rnd = () => { az = (az * 16807) % 2147483647; return az / 2147483647; };
        const orden = cuerpos.map((b) => [b.tipo === 'estrella' || b.tipo === 'anomalia' ? 0 : b.tipo === 'cometa' ? 1 : 2, rnd(), b]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
        mirando = true; const vistos = new Set();
        for (let vuelta = 0; vuelta < 60 && __reloj() - T0 < seg * 1000; vuelta++) for (const b of orden) {
          if (__reloj() - T0 > seg * 1000) break;
          const rad = b.cerca || b.radioVista || b.radio || 0.3; if (vuelta === 0 || rnd() < 0.5) { visor.enfocar(b.id, { dur: 0 }); mirando = false; await pasos(2, 30); mirando = true; }
          const u = rnd() * Math.PI * 2, h = (rnd() * 2 - 1) * (rnd() < 0.4 ? 0.15 : 1), s = Math.sqrt(1 - h * h), d = rad * [1.25, 1.6, 2.4, 4, 8, 20, 60][Math.floor(rnd() * 7)];
          const P = b.position.clone().applyMatrix4(sys.group.matrixWorld); cam.position.set(P.x + Math.cos(u) * s * d, P.y + h * d, P.z + Math.sin(u) * s * d); donde = `${b.id} (${b.tipo} ${b.datos?.clase || b.datos?.tipo || ''}) a ${(d / rad).toFixed(1)} radios`; vistos.add(b.id); vistas++;
          await pasos(1, rnd() < 0.2 ? 400 : 16);
        }
        return { fotogramas, cuerpos: vistos.size + '/' + cuerpos.length, malos };
      }, { seg: +seg, TOPE });
      const n = Object.keys(r.malos).length; console.log(s.padEnd(12), r.fotogramas, 'fotogramas', r.cuerpos, 'cuerpos', n ? `· ${n} clases de píxel malo` : '· limpio', logs.length ? JSON.stringify(logs.slice(0, 3)) : '');
      for (const [k, m] of Object.entries(r.malos)) { console.log('   ', m.n + '×', 'hasta', m.px, 'valores ·', m.ej); (todos[k] ||= []).push(s); }
    } catch (e) { console.log(s, 'FALLO', e.message.slice(0, 300), logs.slice(0, 3)); }
    await page.close();
  }
  console.log('\nRESUMEN'); for (const [k, l] of Object.entries(todos)) console.log(' ', l.length, 'sistemas ·', k, '·', l.slice(0, 6).join(' ')); if (!Object.keys(todos).length) console.log('  ningún píxel malo'); await browser.close();
})();
