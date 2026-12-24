// loading cost: time spent on the main thread to build each world, its triangles and textures, and to compile it (software: relative only)
module.exports = async ({ pg, open, log }) => {
  await open();
  const r = await pg.evaluate(async () => {
    const THREE = await import('three'); const out = [];
    const rd = new THREE.WebGLRenderer({ canvas: document.getElementById('c') }); const cam = new THREE.PerspectiveCamera(55, 16 / 9, 0.5, 80000);
    const t0 = performance.now(); const ship = (await import('./ship.js')).default(THREE); out.push(['ship', 'crear ' + Math.round(performance.now() - t0) + ' ms']);
    for (const id of ['thalassa', 'verdalia', 'brasa', 'gelida', 'opalia', 'izaro', 'abismo']) {
      const make = (await import('./planets/' + id + '.js')).default; const a = performance.now();
      const p = make(THREE, { sunDir: new THREE.Vector3(1, 0.2, 0.3).normalize(), renderer: rd }); const b = performance.now();
      let tri = 0, tex = 0, mats = new Set(); p.object.traverse((o) => { if (o.geometry) { const g = o.geometry; tri += ((g.index ? g.index.count : g.attributes.position?.count || 0) / 3) * (o.isInstancedMesh ? o.count : g.instanceCount && isFinite(g.instanceCount) ? g.instanceCount : 1); } for (const m of [].concat(o.material || [])) { mats.add(m); if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u.value?.isTexture) tex++; } });
      const s = new THREE.Scene(); s.add(p.object); cam.position.set(0, 0, p.viewDistance); const c = performance.now(); rd.compile(s, cam); const d = performance.now(); rd.render(s, cam); rd.getContext().finish(); const e = performance.now();
      out.push([id, `crear ${Math.round(b - a)} ms · materiales ${mats.size} · texturas ${tex} · triángulos ${Math.round(tri / 1000)} k · compilar ${Math.round(d - c)} · primer dibujo ${Math.round(e - d)}`]);
    }
    return out; });
  for (const [k, v] of r) log(k.padEnd(9), v);
};
