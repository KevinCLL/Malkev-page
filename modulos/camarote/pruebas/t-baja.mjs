// Cuánto cambia la sala entre calidad media y baja, material a material: brillo medio (lineal) de los píxeles de cada uno en las mismas vistas.
//   node t-baja.mjs [raiz] [variantes.json]      variantes: { nombre: [[texto, por], …] } sobre camarote.js, para probar números sin tocar la fuente
//   Si la lista empieza por "nota", la luz se calcula como cuando se guarda para la nave: con rebote también en baja
import { abrir, S } from './sesion.mjs'; import fs from 'fs'; import path from 'path';
const [,, raiz = S + '/camarote', fv = ''] = process.argv, variantes = { baja: [], nave: ['nota'], ...(fv ? JSON.parse(fs.readFileSync(fv, 'utf8')) : {}) };
const V = { entrada: [0, 1.65, 3.3, 0, 1.2, -3], suelo: [0, 1.65, 1.4, 0, 0, -0.4], catalejo: [2.6, 1.62, 1.9, 3.64, 1.2, 2.8], aparador: [2.35, 1.5, -2.5, 2.35, 0.95, -3.7], butaca: [0.2, 1.6, 0.4, 3.9, 0.9, -1.4], mesa: [-2.6, 1.55, -2.0, -2.6, 0.85, -3.5], litera: [0.4, 1.6, -0.4, 0, 0.9, -3], armario: [-0.6, 1.6, -0.2, -4.0, 1.0, 3.2], esquina: [3.9, 1.6, 3.2, -1.2, 1.0, -2.6] };
const W = 640, H = 360, mide = async (nombre, cal, cambios) => { const nota = cambios[0] === 'nota'; if (nota) cambios = cambios.slice(1);
  let r2 = raiz; if (cambios.length) { r2 = `${S}/ronda/baja-${nombre}`; fs.rmSync(r2, { recursive: true, force: true }); fs.cpSync(raiz, r2, { recursive: true }); const f = path.join(r2, 'modulos/camarote/camarote.js'); let t = fs.readFileSync(f, 'utf8'); for (const [a, b] of cambios) { if (t.split(a).length !== 2) throw new Error('no está una vez: ' + a.slice(0, 70)); t = t.replace(a, () => b); } fs.writeFileSync(f, t); }
  const s = await abrir({ raiz: r2, pagina: `completa.html?calidad=${cal}`, w: W, h: H, antes: nota ? 'window.MALKEVNIA_HORNO_NOTA = true;' : null }), { p } = s, out = {}; await p.evaluate(() => { paso(50, 1 / 30, false); C._interno.planeta && (C._interno.planeta.sig = 1e9); });
  await p.evaluate(([W, H]) => {
    window.rtB = new THREE.WebGLRenderTarget(W, H); window.rtB.texture.colorSpace = THREE.NoColorSpace; const M = C._interno.M, nombres = Object.keys(M); window.planos = new Map(nombres.map((k, i) => [M[k], new THREE.MeshBasicMaterial({ color: new THREE.Color((i + 1) / 255, 0, 0), toneMapped: false, side: M[k].side, fog: false })])); const negro = new THREE.MeshBasicMaterial({ color: 0, toneMapped: false, fog: false });
    window.porMaterial = () => {
      const quita = []; scene.traverse((o) => { if (!o.isMesh && !o.isPoints && !o.isSprite && !o.isLine) return; quita.push([o, o.material, o.visible]); if (o.isMesh && planos.has(o.material)) o.material = planos.get(o.material); else if (o.isMesh && !o.material.transparent) o.material = negro; else o.visible = false; });
      const fondo = scene.background, cs = THREE.ColorManagement.enabled; scene.background = null; const a = new Uint8Array(W * H * 4), b = new Uint8Array(W * H * 4); renderer.setRenderTarget(rtB); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(scene, cam); renderer.readRenderTargetPixels(rtB, 0, 0, W, H, a);
      for (const [o, m, v] of quita) { o.material = m; o.visible = v; } scene.background = fondo; renderer.setRenderTarget(null); renderer.render(scene, cam); const gl = renderer.getContext(); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b);
      const lin = (x) => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }, r = {}; for (let i = 0; i < W * H; i++) { const k = nombres[a[i * 4] - 1]; if (!k) continue; const q = r[k] ||= [0, 0, 0, 0]; q[0]++; q[1] += lin(b[i * 4]); q[2] += lin(b[i * 4 + 1]); q[3] += lin(b[i * 4 + 2]); }
      return r;
    };
  }, [W, H]);
  for (const [k, v] of Object.entries(V)) { out[k] = await p.evaluate((v) => { ver(...v, 0); return porMaterial(); }, v); await s.foto(`baja-${nombre}-${k}`); }
  const refl = await p.evaluate(() => Object.fromEntries(Object.entries(C._interno.M).map(([k, m]) => [k, [m.userData?.refl || 0, m.metalness ?? 0, m.roughness ?? 1]]))); await s.cerrar(); return { out, refl, avisos: s.errores };
};
const base = await mide('media', 'media', []), junta = (r) => { const t = {}; for (const v of Object.values(r.out)) for (const [k, q] of Object.entries(v)) { const x = t[k] ||= [0, 0, 0, 0]; q.forEach((n, i) => x[i] += n); } return t; }, res = {}; for (const [n, c] of Object.entries(variantes)) res[n] = await mide(n, 'baja', c);
const B = junta(base), lum = (q) => (0.2126 * q[1] + 0.7152 * q[2] + 0.0722 * q[3]) / q[0] * 1000, rgb = (q) => q.slice(1).map((x) => (x / q[0] * 1000).toFixed(0)).join('/');
const filas = Object.entries(B).filter(([, q]) => q[0] > 300).sort((a, b) => (base.refl[b[0]][0] - base.refl[a[0]][0]) || b[1][0] - a[1][0]).map(([k, q]) => { const f = { material: k, reflejo: base.refl[k][0], metal: base.refl[k][1], aspero: +base.refl[k][2].toFixed(2), pix: q[0], media: rgb(q) }; for (const [n, r] of Object.entries(res)) { const j = junta(r)[k]; f[n] = j ? `${rgb(j)} ×${(lum(j) / lum(q)).toFixed(2)}` : '-'; } return f; });
console.table(filas); console.log('avisos', JSON.stringify([base.avisos, ...Object.values(res).map((r) => r.avisos)]));
