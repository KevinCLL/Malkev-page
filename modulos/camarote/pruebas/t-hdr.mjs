// Busca píxeles rotos (NaN, infinitos, negativos o disparados) en la imagen HDR con multimuestreo, y dice qué pieza los pinta.
//   node t-hdr.mjs [calidad] [w] [h] [windows|laxa|-] [raiz]
import { abrir, S } from './sesion.mjs'; import fs from 'fs';
const [,, cal = 'alta', w = '480', h = '270', modo = '', raiz = S + '/camarote'] = process.argv, laxa = modo === 'laxa';
const s = await abrir({ raiz, pagina: `completa.html?calidad=${cal}`, w: +w, h: +h, antes: laxa ? 'window.__laxa = 1;' : (modo === 'windows' ? 'window.__windows = 1;\n' : '') + fs.readFileSync(S + '/prueba/estricta.js', 'utf8') }); const { p } = s;
console.log(JSON.stringify(await p.evaluate(() => window.info)), 'sombreadores estrictos', await p.evaluate(() => JSON.stringify(window.__estricta)));
await p.evaluate(([w, h]) => {
  const gl = renderer.getContext(); window.rtH = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
  const buf = new Uint16Array(w * h * 4), v = (x) => { const s = x & 0x8000 ? -1 : 1, e = (x >> 10) & 31, m = x & 1023; return e === 31 ? (m ? NaN : s * Infinity) : e ? s * 2 ** (e - 15) * (1 + m / 1024) : s * 2 ** -14 * (m / 1024); };
  const T = new Float32Array(65536); for (let i = 0; i < 65536; i++) T[i] = v(i);
  window.TOPE = 24;
  window.lee = () => { renderer.setRenderTarget(rtH); renderer.render(scene, cam); renderer.readRenderTargetPixels(rtH, 0, 0, w, h, buf); renderer.setRenderTarget(null); const r = { nan: 0, inf: 0, neg: 0, alto: 0, max: 0, min: 0, px: [] };
    for (let i = 0; i < w * h; i++) { let malo = ''; for (let k = 0; k < 3; k++) { const x = T[buf[i * 4 + k]]; if (x !== x) malo = 'nan'; else if (Math.abs(x) === Infinity) malo = malo || 'inf'; else { if (x > r.max) r.max = x; if (x < r.min) r.min = x; if (x < -0.002) malo = malo || 'neg'; else if (x > TOPE) malo = malo || 'alto'; } } if (malo) { r[malo]++; if (r.px.length < 6) r.px.push([malo, i % w, h - 1 - Math.floor(i / w), +T[buf[i * 4]].toFixed(3), +T[buf[i * 4 + 1]].toFixed(3), +T[buf[i * 4 + 2]].toFixed(3)]); } }
    r.max = +r.max.toFixed(2); r.min = +r.min.toFixed(4); return r; };
  const malos = (r) => r.nan + r.inf + r.neg + r.alto;
  // de quién es: se vuelve a pintar cada pieza sola
  window.quien = () => { const L = []; scene.traverse((o) => { if (o.isMesh || o.isPoints) { let v = true; o.traverseAncestors((a) => { if (!a.visible) v = false; }); if (v && o.visible) L.push(o); } }); const capa = L.map((o) => o.layers.mask), out = []; for (const o of L) o.layers.mask = 0; for (const [i, o] of L.entries()) { o.layers.mask = capa[i]; const r = lee(); o.layers.mask = 0; if (malos(r)) out.push([o.material.name || o.name || o.type, { nan: r.nan, inf: r.inf, neg: r.neg, alto: r.alto, max: r.max, min: r.min }, r.px.slice(0, 2)]); } L.forEach((o, i) => { o.layers.mask = capa[i]; }); return out; };
  window.suma = {}; window.apunta = (nombre) => { const r = lee(); if (!malos(r)) return null; const q = quien(); for (const [n, c] of q) { const x = suma[n] ||= { vistas: 0, nan: 0, inf: 0, neg: 0, alto: 0, max: 0, min: 0, donde: [] }; x.vistas++; for (const k of ['nan', 'inf', 'neg', 'alto']) x[k] += c[k]; x.max = Math.max(x.max, c.max); x.min = Math.min(x.min, c.min); if (x.donde.length < 4) x.donde.push(nombre); } return [nombre, r, q.map((x) => x[0])]; };
}, [+w, +h]);
// normales nulas o atributos rotos en la geometría
console.log('geometría', JSON.stringify(await p.evaluate(() => { const out = {}; C.grupo.traverse((o) => { const g = o.geometry; if (!g) return; const r = {}; for (const [k, a] of Object.entries(g.attributes)) { let nulas = 0, rotos = 0, neg = 0; for (let i = 0; i < a.count; i++) { let l = 0; for (let c = 0; c < a.itemSize; c++) { const x = a.array[i * a.itemSize + c]; if (!Number.isFinite(x)) rotos++; l += x * x; if (x < 0 && /aLuz|aSomb|color/.test(k)) neg++; } if (k === 'normal' && l < 1e-6) nulas++; } if (nulas || rotos || neg) r[k] = { nulas, rotos, neg, de: a.count }; } if (Object.keys(r).length) out[o.material.name || o.name] = r; }); return out; })));
const V = { entrada: [0, 1.65, 3.3, 0, 1.2, -3], litera: [0.4, 1.6, -0.4, 0, 0.9, -3], izquierda: [1.6, 1.6, 1.2, -4.4, 1.2, -1.2], derecha: [-1.6, 1.6, 0.8, 4.4, 1.2, -1.0], puerta: [0, 1.6, -1.6, 0, 1.2, 3.7], armario: [-0.6, 1.6, -0.2, -4.0, 1.0, 3.2], butaca: [0.2, 1.6, 0.4, 3.9, 0.9, -1.4], balda: [2.35, 1.6, -1.9, 2.35, 1.4, -3.7], aparador: [2.35, 1.5, -2.5, 2.35, 0.95, -3.7], gorra: [2.6, 1.6, 1.9, 4.4, 1.5, 3.3], mesa: [-2.6, 1.55, -2.0, -2.6, 0.85, -3.5], esquina: [3.9, 1.6, 3.2, -1.2, 1.0, -2.6], ojo: [0, 1.4, -2.75, 0, 1.38, -3.7], tumbado: [-0.7, 0.8, -2.85, 0.3, 1.5, -3.6], techo: [0, 1.6, 2.4, 0.3, 2.9, -1.4], suelo: [0, 1.65, 1.4, 0, 0, -0.4], ruta: [2.2, 1.65, -1.1, 4.4, 1.75, -1.15], taza: [-1.9, 1.35, -2.75, -1.95, 0.85, -3.3], hervidor: [2.2, 1.35, -2.9, 2.0, 1.0, -3.6] };
const t0 = Date.now(); let n = 0;
await p.evaluate(() => paso(50, 1 / 30, false));
for (const luz of ['penumbra', 'lectura', 'estrellas']) { await p.evaluate((l) => { C.iluminar(l, true); paso(2, 1 / 30, false); }, luz); for (const [k, v] of Object.entries(V)) { const r = await p.evaluate(([v, k]) => { ver(...v, 0); paso(1, 1 / 30, false); return apunta(k); }, [v, luz + ':' + k]); n++; if (r) console.log(JSON.stringify(r)); } }
console.log('segundos', ((Date.now() - t0) / 1000).toFixed(0), 'vistas', n);
// paseo: posiciones al azar, con el planeta cruzando y todo en marcha
await p.evaluate(() => { C.iluminar('penumbra', true); C._interno.planeta.sig = 0; let s = 5; window.az = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; });
for (let i = 0; i < 60; i++) { const r = await p.evaluate((i) => { const x = (az() - 0.5) * 7.6, z = -2 + az() * 5, y = 1 + az() * 0.7; paso(6, 1 / 20, false); ver(x, y, z, (az() - 0.5) * 9, az() * 2.4, (az() - 0.5) * 7.5, 0); return apunta('azar' + i); }, i); n++; if (r && i < 25) console.log(JSON.stringify(r)); }
console.log('segundos', ((Date.now() - t0) / 1000).toFixed(0), 'vistas', n);
console.log('RESUMEN', JSON.stringify(await p.evaluate(() => suma), null, 1));
await s.cerrar();
