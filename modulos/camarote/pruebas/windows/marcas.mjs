// Un camarote que apunta en window.__sonda.cam qué hace en cada momento de la carga (lo guarda medir.mjs con lo demás).
//   node marcas.mjs <capa con modulos/camarote> <capa de salida> [tarjeta|tarde]      línea a línea: [ms desde que se abrió la página, qué, cuánto]
// Para comparar: «tarjeta» pinta los papeles en lienzos corrientes, que en Windows pinta la tarjeta; «tarde» pide los sombreadores al acabar, como todos
import fs from 'node:fs'; import path from 'node:path'; const [,, de, a, sin = ''] = process.argv, R = 'modulos/camarote';
const cambia = (t, pares) => { for (const [x, y] of pares) { if (t.split(x).length !== 2) throw new Error(`no está una sola vez: ${x.slice(0, 80)}`); t = t.replace(x, () => y); } return t; };
const APUNTA = `const __m = (n, d = 0, t = performance.now()) => { ((window.__sonda ||= {}).cam ||= []).push([Math.round(t), n, Math.round(d)]); };\n`;
const PAPELES = ['this.c = lienzoLeido(', 'const t = lienzoLeido(w, h); pinta(t); g.drawImage(t, (x - 2)', 't = lienzoLeido(w - m * 2, h - m * 2)', 'const t = lienzoLeido(Math.round(w - m * 2), Math.round(fh))', ...['512 * E, 640 * E), g = c.getContext(\'2d\'), R = rng(hashStr(item.id)), col', '256 * E, 640 * E), g', '512 * E, 640 * E), g = c.getContext(\'2d\'), R = rng(hashStr(item.id) + 7)'].map((x) => 'const c = lienzoLeido(' + x)];
const cam = cambia(fs.readFileSync(path.join(de, R, 'camarote.js'), 'utf8'), [
  ...(sin === 'tarjeta' ? PAPELES.map((x) => [x, x.replace('lienzoLeido(', 'lienzo(')]) : []),
  ["const escalaObras = (calidad)", APUNTA + "const escalaObras = (calidad)"],
  // el otro hilo dice a qué hora empieza y acaba cada textura, con su reloj puesto en el de la página
  ["for (const n in OBRAS) { const r = OBRAS[n](esc); postMessage([n, r],", "const ya = () => performance.timeOrigin + performance.now(); for (const n in OBRAS) { const t0 = ya(), r = OBRAS[n](esc); postMessage([n, r, t0, ya()],"],
  ["hilo.onmessage = (e) => recibe(...e.data);", "__m('hilo pedido'); hilo.onmessage = (e) => { const [n, , t0, t1] = e.data; __m('pinta ' + n, t1 - t0, t0 - performance.timeOrigin); __m('llega ' + n); recibe(...e.data); };"],
  ["const andar = async (g) => { let t0 = performance.now(); for (;;) { const r = g.next(); if (r.done) return vivo;", "const andar = async (g, nombre = 'montar') => { let t0 = performance.now(), hace = 0, espera = 0, veces = 0, peor = 0; const T0 = t0; for (;;) { const r = g.next(); if (r.done) { __m(nombre, performance.now() - T0, T0); __m(nombre + ': trabajando', hace + performance.now() - t0, T0); __m(nombre + ': soltando la página ' + veces + ' veces, la peor ' + Math.round(peor), espera, T0); return vivo; }"],
  ["{ await respiro(); t0 = performance.now(); }", "{ const q = performance.now(); hace += q - t0; await respiro(); t0 = performance.now(); espera += t0 - q; veces++; peor = Math.max(peor, t0 - q); }"],
  ["const conFuentes = (o.fuentes ? traerLetras() : Promise.resolve()).then(() => { letras = true; }", "const conFuentes = (o.fuentes ? traerLetras() : Promise.resolve()).then(() => { letras = true; __m('letras'); }"],
  ["luzHecha = globalThis.MALKEVNIA_HORNO.traer('camarote', calidad); return luzHecha;", "{ __m('luz pedida'); luzHecha = globalThis.MALKEVNIA_HORNO.traer('camarote', calidad); luzHecha.then(() => __m('luz recibida')); } return luzHecha;"],
  ["const aTiempo = letras; if (!vivo || !await andar(papeles()))", "const aTiempo = letras; __m('a por los papeles, letras ' + letras); if (!vivo || !await andar(papeles(), 'papeles'))"],
  ["if (!await obras) return null; o.progreso?.(1);", "__m('papeles hechos'); if (!await obras) return null; __m('listo'); o.progreso?.(1);"],
]);
const montaje = cambia(fs.readFileSync(path.join(de, R, 'montaje.js'), 'utf8'), [
  ["const SALA = 'camarote'", APUNTA + "__m('montaje.js leído');\nconst SALA = 'camarote'"],
  ["  const [ordenador] = await Promise.all([", "  __m('le toca montarse');\n  const [ordenador] = await Promise.all(["],
  ["  /* ---------- lámpara de techo de la sala ---------- */", "  __m('terminal y luz guardada leídas');\n  /* ---------- lámpara de techo de la sala ---------- */"],
  ["    M.visibilidad?.actualizar?.();\n  };", "    M.visibilidad?.actualizar?.(); __m('en la nave');\n  };"],
  ["M.scene.add(raiz); M.adelanto.alMontar(SALA); });", sin === 'tarde' ? '});' : "M.scene.add(raiz); { const q = performance.now(); M.adelanto.alMontar(SALA); __m('sombreadores pedidos', performance.now() - q, q); } });"],
]);
for (const [f, t] of [['camarote.js', cam], ['montaje.js', montaje]]) { const q = path.join(a, R, f); fs.mkdirSync(path.dirname(q), { recursive: true }); fs.writeFileSync(q, t); console.log(q, t.length); }
