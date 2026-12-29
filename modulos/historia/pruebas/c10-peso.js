// c10-peso.js · En qué se va el tiempo de dibujar la hoja, en una máquina con tarjeta gráfica: la misma vista con todo, sin una cosa y sin otra. Va detrás de la llegada de c10-grulla.js, en navegadores.mjs.
// prepara
window.pesa = async () => {
  const M = H.M, gl = M.renderer.getContext(), px = new Uint8Array(4), uno = () => { sitio.pintar(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  const mide = async () => { uno(); uno(); const t = performance.now(); let n = 0; do { uno(); n++; } while (n < 40 && performance.now() - t < 500); const r = +((performance.now() - t) / n).toFixed(1); await new Promise(r => setTimeout(r, 0)); return r; };
  const mallas = []; let U = null; M.escena.traverse(o => { if (o.isMesh || o.isPoints || o.isLine) { mallas.push(o); if (o.material?.uniforms?.uRayas) U ||= o.material.uniforms; } }); const nada = new U.uRayas.value.constructor(new Uint8Array([0, 0, 0, 0]), 1, 1); nada.needsUpdate = true;
  const sal = { base: await mide() }, con = async (n, pon, quita) => { pon(); sal[n] = await mide(); quita(); };
  { const v = U.uRayas.value; await con('sin rayas', () => { U.uRayas.value = nada; }, () => { U.uRayas.value = v; }); } { const v = U.uMiras.value; await con('una mirada', () => { U.uMiras.value = 1; }, () => { U.uMiras.value = v; }); }
  { const r = M.revelado.rt; void r; } sal.base2 = await mide(); const ve = mallas.filter(o => { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true; }); await con('nada', () => ve.forEach(o => { o.visible = false; }), () => ve.forEach(o => { o.visible = true; }));
  for (const o of ve) { const g = o.geometry, k = (g.index || g.attributes.position).count * (g.instanceCount !== undefined && Number.isFinite(g.instanceCount) ? g.instanceCount : o.count || 1); await con(`sin ${o.name || o.parent?.name || o.type}·${Math.round(k / 3)}`, () => { o.visible = false; }, () => { o.visible = true; }); }
  sal.base3 = await mide(); for (const [k, v] of Object.entries(sal)) if (k.startsWith('sin ') && k !== 'sin rayas' && sal.base - v < 1.2) delete sal[k]; return { sal, mallas: ve.length };
}; return [...'ok'].length;
---
// peso-llegada
return pesa();
---
// peso-letras
{ const p = J.punto(0, 0.9, 15.4, 0); sitio.poner(p.x, p.y, p.z, H.M.capitan.yaw, H.M.capitan.pitch); mira(0, -1.2, 12.4); await R.corre(0.4); mira(0, -1.2, 12.4); } return pesa();
---
// barranco
await va([f(0, -5, 13), f(0, 0.8, 23.4)]); await tira('barranco'); return esta();
---
// peso-barranco
return pesa();
---
// bosque
await R.corre(1); await va([f(0, 2.4, 27), f(3, 3, 54), f(3, 3, 58), f(3, -3, 64)]); await va([f(3, -5.6, 64.6)], { corre: false }); return esta();
---
// peso-bosque
return pesa();
---
// ladera
await tira('ladera'); await va([f(3, -3, 69), f(5, -2, 84), f(5, 5.4, 89.6)]); return esta();
---
// peso-ladera
return pesa();
