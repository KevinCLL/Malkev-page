// Píxeles rotos en el fotograma HDR de la nave (el que lee el resplandor): cuántos hay desde cada sitio y qué pieza los pinta.
// ESTRICTO=1 SALAS=maquinas VISTAS=16 node pruebas/nave.mjs --guion pruebas/guion-pixeles.cjs --preset alto --ancho 480 --alto 270 --out …
module.exports = async ({ page, pasos, foto, seg }) => {
  // sin las fotos de reflejo: por software cada una tarda medio minuto y se hace una por fotograma
  await page.evaluate(() => { window.Malkevnia.extensiones.iluminacion.pipeline.set({ sondasReflejo: false }); }); await pasos(2); console.log(seg(), 'a bordo');
  await page.evaluate(async () => {
    const M = window.Malkevnia, r = M.renderer, T = M.THREE || await import('three'); window.T3 = T;
    const med = new Float32Array(65536); for (let i = 0; i < 65536; i++) med[i] = T.DataUtils.fromHalfFloat(i);
    let px = null, espiar = null; window.__hdr = { ultimo: null, escena: null, camara: null, rt: null };
    const pinta = r.render.bind(r);
    const contar = (rt, tope) => { const W = rt.width, H = rt.height; if (!px || px.length !== W * H * 4) px = new Uint16Array(W * H * 4); r.readRenderTargetPixels(rt, 0, 0, W, H, px); const o = { nan: 0, inf: 0, neg: 0, alto: 0, max: 0, min: 0, sitio: null }; for (let i = 0; i < px.length; i += 4) { let mal = null; for (let c = 0; c < 3; c++) { const h = px[i + c], v = med[h]; if ((h & 0x7c00) === 0x7c00) { mal = (h & 0x3ff) ? 'nan' : 'inf'; break; } if (v > o.max) o.max = v; if (v < o.min) o.min = v; if (v >= 32000) mal = 'nan'; else if (v < -1e-3) mal = 'neg'; else if (v > tope && !mal) mal = 'alto'; } if (mal) { o[mal]++; o.sitio ||= [mal, i / 4 % W, i / 4 / W | 0]; } } return o; };
    r.render = function (s, c) { pinta(s, c); const rt = r.getRenderTarget(); if (rt?.texture?.name === 'ilum.hdr' && !espiar) { __hdr.escena = s; __hdr.camara = c; __hdr.rt = rt; __hdr.ultimo = contar(rt, 200); } };
    const camino = o => { const l = []; for (let q = o; q && q !== M.scene && l.length < 6; q = q.parent) l.push(q.name || q.type); return l.join('<'); };
    // se apagan todas las mallas y se enciende la mitad cada vez hasta dar con la que pinta el píxel roto
    window.__culpables = tipo => { espiar = true; const { escena, camara, rt } = __hdr, L = []; escena.traverseVisible(o => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.layers.mask) L.push(o); }); const antes = L.map(o => o.layers.mask), res = []; for (const o of L) o.layers.mask = 0; const prev = r.getRenderTarget(); r.setRenderTarget(rt);
      const prueba = (a, b) => { if (res.length > 4) return; for (let i = a; i < b; i++) L[i].layers.mask = antes[i]; pinta(escena, camara); const o = contar(rt, 200); for (let i = a; i < b; i++) L[i].layers.mask = 0; if (!o[tipo]) return; if (b - a === 1) { const m = [].concat(L[a].material)[0]; res.push([camino(L[a]), m.type, m.name || m.userData?.clave || '', o[tipo], +o.max.toFixed(1), +o.min.toFixed(3)]); return; } const m = (a + b) >> 1; prueba(a, m); prueba(m, b); };
      prueba(0, L.length); L.forEach((o, i) => { o.layers.mask = antes[i]; }); r.setRenderTarget(prev); espiar = false; return res; };
  });
  const N = +(process.env.VISTAS || 12), quien = new Map(), salas = (process.env.SALAS || 'maquinas').split(','); let mirados = {};
  for (const id of salas) {
    const lista = await page.evaluate(([id, N]) => { const M = window.Malkevnia, q0 = M.layout.rooms.find(r => r.id === id), R = { x0: q0.x, z0: q0.z, x1: q0.x + q0.width, z1: q0.z + q0.depth }; let s = 7; const az = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; const L = []; for (let k = 0; k < 4000 && L.length < N; k++) { const x = R.x0 + .5 + az() * (R.x1 - R.x0 - 1), z = R.z0 + .5 + az() * (R.z1 - R.z0 - 1); if ((M.colliders || []).some(c => { const q = Array.isArray(c) ? c : [c.x0, c.z0, c.x1, c.z1]; return x > q[0] - .3 && x < q[2] + .3 && z > q[1] - .3 && z < q[3] + .3; })) continue; const cx = (R.x0 + R.x1) / 2, cz = (R.z0 + R.z1) / 2; L.push([x, z, az() < .5 ? Math.atan2(x - cx, z - cz) + (az() - .5) : az() * 6.2832, (az() + az() - 1) * .6]); } return L; }, [id, N]);
    const tot = { nan: 0, inf: 0, neg: 0, alto: 0, max: 0, min: 0, vistas: 0, conFallo: 0 };
    for (const [i, v] of lista.entries()) {
      if (process.env.AVERIA && i === 0) await page.evaluate(t => { for (const a of t.split(',')) window.Malkevnia.reactor?.forzarAveria(a); }, process.env.AVERIA);
      await page.evaluate(([x, z, yaw, pitch]) => { const M = window.Malkevnia; M.teleport(x, z, yaw); M.player.pitch = pitch; }, v); await pasos(i ? 2 : 4);
      const u = await page.evaluate(() => { const u = __hdr.ultimo; __hdr.ultimo = null; return u; }); if (!u) { console.log('sin HDR', await page.evaluate(() => window.Malkevnia.calidad())); return; }
      if (process.env.HABLA) console.log(seg(), id, i, v.map(n => n.toFixed(2)).join(' '), JSON.stringify(u));
      tot.vistas++; for (const k of ['nan', 'inf', 'neg', 'alto']) tot[k] += u[k]; tot.max = Math.max(tot.max, u.max); tot.min = Math.min(tot.min, u.min);
      const malos = ['nan', 'inf', 'neg', 'alto'].filter(k => u[k]); if (malos.length) { tot.conFallo++; if ((mirados[id] = (mirados[id] || 0) + 1) <= (+process.env.FOTOS || 4)) { await foto(`${id}-${i}`); if (!process.env.SOLO_CUENTA) for (const k of malos) for (const q of await page.evaluate(k => __culpables(k), k)) { const c = `${id} · ${k} · ${q[0]} · ${q[1]} ${q[2]}`, a = quien.get(c) || { veces: 0, px: 0, max: 0, min: 0, v: v.map(n => +n.toFixed(3)) }; a.veces++; a.px += q[3]; a.max = Math.max(a.max, q[4]); a.min = Math.min(a.min, q[5]); quien.set(c, a); } } }
      else if (process.env.FOTO_TODAS) await foto(`${id}-${i}`);
    }
    console.log(seg(), 'PIXELES', id, JSON.stringify(tot));
  }
  for (const [k, a] of quien) console.log('   ', k, JSON.stringify(a));
};
