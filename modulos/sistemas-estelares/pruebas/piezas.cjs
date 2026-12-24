// node piezas.cjs <módulo: carpeta dentro de modulos/> <salida> [filtro]: monta suelta cada pieza de la cartografía y guarda la fuente de sus sombreadores tal como
// los pide three, para medirlos con el compilador de Windows (direct3d/uno.sh). No hace falta abrir ningún sistema.
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [mod, dir, filtro = ''] = process.argv.slice(2); fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch(require('./navegador.cjs'));
  const page = await browser.newPage({ viewport: { width: 200, height: 130 } }); page.on('pageerror', (e) => console.log('pageerror', e.message)); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(m.text().slice(0, 1500)); });
  await page.addInitScript(() => { const G = WebGL2RenderingContext.prototype, src = new WeakMap(), sh = new WeakMap(); window.__prog = []; const o = {}; for (const k of ['shaderSource', 'attachShader', 'linkProgram']) o[k] = G[k];
    G.shaderSource = function (s, t) { src.set(s, t); return o.shaderSource.call(this, s, t); }; G.attachShader = function (p, s) { const l = sh.get(p) || []; l.push(s); sh.set(p, l); return o.attachShader.call(this, p, s); };
    G.linkProgram = function (p) { const [v, f] = sh.get(p).map((s) => src.get(s)); __prog.push({ de: window.__de, v, f }); return o.linkProgram.call(this, p); }; });
  await page.goto(`http://localhost:${process.env.PUERTO || 8931}/` + (process.env.PAG || 'test.html') + '?nada=1#crisol');
  const L = await page.evaluate(async ({ mod, filtro }) => {
    const THREE = await import('three'), de = (f) => import('/modulos/' + mod + '/' + f);
    const [G, C, K, N, E, M, R] = await Promise.all(['generador.js', 'cielo.js', 'curvatura.js', 'nebulosa.js', 'estrellas.js', 'cometas.js', 'rocas.js'].map(de));
    const rd = new THREE.WebGLRenderer(); const rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: 4 }), cam = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
    const pinta = (nombre, hace) => { if (filtro && !new RegExp(filtro).test(nombre)) return; window.__de = nombre; const listas = hace(); rd.setRenderTarget(rt); for (const [e, c] of listas) rd.compile(e, c || cam); };
    const suelta = (o) => { const s = new THREE.Scene(); s.add(o); return [[s, cam]]; };
    const spec = G.generateSystem ? G.generateSystem('crisol') : G.systemSpec('crisol');
    for (const s of ['crisol', 'itaca', 'eclipse', 'sueno', 'faro']) pinta('cielo-' + s, () => { const b = C.createBackdrop((G.generateSystem || G.systemSpec)(s), { stars: 50, resolucion: 16 }); return [...b.sombreadores(), ...suelta(b.group)]; });
    for (const c of ['alta', 'media', 'baja']) { pinta('negro-' + c, () => suelta(K.crearAgujeroNegro({ calidad: c }).mesh)); pinta('gusano-' + c, () => suelta(K.crearAgujeroDeGusano({ calidad: c }).mesh)); }
    for (const t of ['planetaria', 'wolf-rayet', 'remanente']) for (const c of ['media', 'baja']) pinta('nebulosa-' + t + '-' + c, () => { const n = N.crearNebulosa({ tipo: t, calidad: c }); return [...n.mesh.userData.sombreadores(rd), ...suelta(n.mesh)]; });
    for (const c of ['alta', 'media', 'baja']) for (const k of E.STAR_CLASSES) if (k !== 'agujero-negro') pinta('estrella-' + k + '-' + c, () => { const h = E.createStar({ clase: k, seed: 'x', id: 'A', flags: {}, color: 0xffffff }, { detail: c }); return suelta(h.group || h.object3D || h.mesh); });
    for (const t of ['iones', 'polvo', 'roca']) pinta('cola-' + t, () => suelta(M.crearCola({ tipo: t }).mesh)); pinta('cometa', () => suelta(M.crearCometa({ semilla: 3 }).group));
    pinta('rocas', () => { const N = 40, f = (a, b) => Float32Array.from({ length: N }, (_, i) => a + (b - a) * i / N); return suelta(R.crearRocas({ datos: { aR: f(3, 5), aPh: f(0, 6), aW: f(0.1, 0.2), aY: f(-0.1, 0.1), aS: f(0.1, 0.3), aT: f(0, 1) }, tipo: 'asteroides', semilla: 'x', max: 20, detalle: 2, alcance: 22 }).group); });
    return __prog;
  }, { mod, filtro });
  const vistos = new Map(); for (const q of L) for (const [e, s] of [['frag', q.f], ['vert', q.v]]) { const k = e + s; if (vistos.has(k)) { vistos.get(k).push(q.de); continue; } vistos.set(k, [q.de]); }
  const cuenta = {}; const idx = {}; for (const [k, l] of vistos) { const e = k.slice(0, 4), s = k.slice(4), b = l[0]; const n = cuenta[b + e] = (cuenta[b + e] || 0) + 1; const f = `${b}_${n}.${e}`; fs.writeFileSync(`${dir}/${f}`, s); idx[f] = [...new Set(l)]; }
  fs.writeFileSync(dir + '/indice.json', JSON.stringify(idx, null, 1)); console.log(Object.keys(idx).length, 'sombreadores distintos'); await browser.close();
})();
