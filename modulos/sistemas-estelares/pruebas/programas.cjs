// node programas.cjs <carpeta> <semilla>…: guarda la fuente de cada sombreador que se compila en esos sistemas, cuándo y para qué pieza (para medirlos con el compilador de Windows)
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [dir, ...sem] = process.argv.slice(2); fs.mkdirSync(dir, { recursive: true });
  const { DESTINOS } = await import(require('url').pathToFileURL(require('path').join(__dirname, 'modulos/sistemas-estelares/destinos.js')).href); const semillas = sem.length ? sem : DESTINOS.map((d) => d.semilla);
  const browser = await chromium.launch(require('./navegador.cjs'));
  const F = dir + '/programas.json', reg = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F)) : {};
  for (const s of semillas) {
    const page = await browser.newPage({ viewport: { width: 200, height: 130 } }); const logs = []; page.on('pageerror', (e) => logs.push('pageerror ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 300)); });
    await page.addInitScript(() => { const G = WebGL2RenderingContext.prototype, src = new WeakMap(), sh = new WeakMap(); window.__prog = []; window.__fase = 'preparar'; window.__de = new WeakMap(); const o = {}; for (const k of ['shaderSource', 'attachShader', 'linkProgram']) o[k] = G[k];
      const huella = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
      G.shaderSource = function (s, t) { src.set(s, t); return o.shaderSource.call(this, s, t); }; G.attachShader = function (p, s) { const l = sh.get(p) || []; l.push(s); sh.set(p, l); return o.attachShader.call(this, p, s); };
      G.linkProgram = function (p) { const [v, f] = sh.get(p).map((s) => src.get(s)); const q = { v, f, hv: huella(v), hf: huella(f), fase: window.__fase, pila: new Error().stack.split('\n').slice(2, 12).map((l) => (/at (\S+)/.exec(l) || [])[1]).filter((x) => x && !/WebGL|getProgram|setProgram|renderBuffer|acquire/.test(x)).slice(0, 4).join('<') }; __de.set(p, q); __prog.push(q); return o.linkProgram.call(this, p); }; });
    await page.goto('http://localhost:' + (process.env.PUERTO || 8931) + '/test.html?c=' + (process.env.C || 'alta') + (process.env.EXO ? '&exo=1' : '') + '#' + s); await page.waitForFunction(() => window.listo, null, { timeout: 60000, polling: 100 });
    const L = await page.evaluate(async () => {
      const T0 = performance.now(); while (performance.now() - T0 < 15000 && visor.root.classList.contains('saltando')) await new Promise((r) => setTimeout(r, 50));
      const R = visor.renderer, nombra = () => visor.scene.traverse((o) => { for (const m of [o.material].flat()) { if (!m) continue; R.properties.get(m).programs?.forEach((p) => { const q = __de.get(p.program); if (q && !q.quien) { const l = []; for (let x = o; x && l.length < 4; x = x.parent) l.push(x.name || x.userData?.capa || x.type); q.quien = l.join('<'); } }); } }); nombra();
      window.__fase = 'al ver'; await new Promise((r) => setTimeout(r, 2500)); nombra(); window.__fase = 'al acercarse'; const ps = visor.sistema.bodies.filter((b) => b.tipo === 'planeta'); for (const b of ps.slice(0, 3)) { visor.enfocar(b.id, { dur: 0.01 }); await new Promise((r) => setTimeout(r, 1500)); nombra(); }
      return __prog; });
    let nuevos = 0; const tarde = [];
    for (const q of L) { const k = q.hv + '-' + q.hf; if (!reg[k]) { nuevos++; reg[k] = { quien: q.quien || '', pila: q.pila, fase: q.fase, semilla: s, car: q.f.length }; fs.writeFileSync(`${dir}/${q.hf}.frag`, q.f); fs.writeFileSync(`${dir}/${q.hv}.vert`, q.v); } if (q.fase !== 'preparar') tarde.push((q.quien || q.pila) + ' [' + q.fase + ']'); }
    console.log(s.padEnd(12), L.length, 'programas,', nuevos, 'nuevos', tarde.length ? '· tarde: ' + [...new Set(tarde)].join(' | ').slice(0, 500) : '', logs.length ? JSON.stringify(logs.slice(0, 2)) : ''); fs.writeFileSync(F, JSON.stringify(reg, null, 1)); await page.close();
  }
  console.log('distintos', Object.keys(reg).length); await browser.close();
})();
