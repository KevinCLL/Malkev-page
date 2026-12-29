// saca.cjs calidad sitio.js…: guarda en /tmp/sh/<sitio>/ el sombreador final de cada programa (huella.frag / huella.vert) y de quién es (indice.json)
const { chromium } = require('playwright'), fs = require('fs'), crypto = require('crypto');
(async () => {
  const cal = process.argv[2], b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const s of process.argv.slice(3)) { const n = s.replace(/.*\//, '').replace('.js', '') + (cal === 'alto' ? '' : '-' + cal), p = await b.newPage({ viewport: { width: 480, height: 270 } });
    try { await p.goto(`http://localhost:8123/modulos/historia/banco.html?prueba=1&limpio=1&calidad=${cal}&sitio=${s}`); await p.waitForFunction(() => window.listo || window.fallo, null, { timeout: 170000 });
      const l = await p.evaluate(() => { const M = window.motor || sitio.motor, r = M.renderer, gl = r.getContext(), usa = new Map(); for (let i = 0; i < 12; i++) M.avanzar(1 / 30, true);
        M.escena.traverse(x => { const l = Array.isArray(x.material) ? x.material : x.material ? [x.material] : []; for (const m of l) { const p = r.properties.get(m), c = p.programs ? [...p.programs.values()] : p.currentProgram ? [p.currentProgram] : []; for (const q of c) { if (!usa.has(q)) usa.set(q, new Map()); const n = `${m.name || ''}/${x.name || x.parent?.name || ''}${x.isInstancedMesh ? '[I]' : ''}${x.isPoints ? '[P]' : ''}`; usa.get(q).set(n, (usa.get(q).get(n) || 0) + 1); } } });
        return r.info.programs.map(p => ({ id: p.id, n: p.usedTimes, quien: usa.has(p) ? [...usa.get(p)].map(([a, b]) => `${a}×${b}`) : [], f: gl.getShaderSource(p.fragmentShader), v: gl.getShaderSource(p.vertexShader), clave: p.cacheKey })); });
      const d = `/tmp/sh/${n}`; fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); const h = t => crypto.createHash('md5').update(t).digest('hex').slice(0, 12);
      for (const q of l) { q.hf = 'f' + h(q.f); q.hv = 'v' + h(q.v); fs.writeFileSync(`${d}/${q.hf}.frag`, q.f); fs.writeFileSync(`${d}/${q.hv}.vert`, q.v); q.lf = q.f.length; delete q.f; delete q.v; } fs.writeFileSync(`${d}/indice.json`, JSON.stringify(l)); console.log(n, l.length, 'programas');
    } catch (e) { console.log(n, 'FALLO', e.message.slice(0, 200)); } await p.close(); }
  await b.close();
})();
