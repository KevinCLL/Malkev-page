// suelos: ¿falta suelo en algún sitio al que se llega andando? Inunda todo el suelo alcanzable en una rejilla de 20 cm y apunta cada borde por el que
// se podría pasar y debajo no hay nada, o hay una caída de más de 1,3 m. Un hueco así en una puerta no lo ven los robots ni los paseos al azar: lo cruzan corriendo.
// Se usa como guion de pruebas/foto.cjs, con el sitio abierto en el banco. Tarda uno o dos segundos por sitio:
//   node pruebas/foto.cjs "http://localhost:8123/modulos/historia/banco.html?prueba=1&limpio=1&calidad=bajo&sitio=/modulos/ciudades/coro.js" "/tmp/suelos-%.png" 320 180 modulos/ciudades/dev/suelos.js
// Cada línea: la zona, el punto y qué pasa. TRAGA: el hueco es tan ancho que quien se para ahí se cae. rendija: no hay nada debajo, pero los bordes sujetan.
// Las escaleras y las terrazas salen como «cae», y son avisos buenos o malos según haya barandilla. Con ABRE = true delante, las puertas no estorban.
const m = window.motor || sitio.motor, R = m.sitio.R, ch = m.sitio.choques, V = m.THREE.Vector3, P = new V(), Q = new V(), t0 = performance.now(), paso = 0.2;
if (window.ABRE) for (const r of R.moviles || []) if (r.grupo && 'choca' in r.grupo) try { r.grupo.choca = false; } catch { /* no se deja */ }
const zonaDe = (x, y, z) => { let r = null; P.set(x, y + 1, z); for (const q of R.zonas) if (x >= q.a.x && x <= q.b.x && y + 1 >= q.a.y && y + 1 <= q.b.y && z >= q.a.z && z <= q.b.z && (!r || q.vol < r.vol) && (!q.dentro || q.dentro(P))) r = q; return r?.id || 'sin zona'; };
/** ¿Cabe el cuerpo aquí, de pie? */
const libre = (x, y, z) => [0.74, 1.05, 1.33].every((h) => { P.set(x, y + h, z); return !ch.saca(P, 0.335, Q); });
// `rayo` devuelve siempre el mismo objeto, así que la distancia se copia en el acto. Y un rayo que cae justo en la junta de dos triángulos no da en ninguno: se prueba con cuatro, un poco apartados
const baja = (x, y, z, h) => { let d = Infinity; for (const [a, b] of [[0.003, 0.002], [0.013, 0.007], [-0.011, 0.009], [0.006, -0.014]]) { const q = ch.rayo(x + a, y, z + b, 0, -1, 0, h); if (q && q.d >= 0 && q.d < d) d = q.d; if (d < 0.9) break; } return d === Infinity ? null : y - d; };
/** ¿Se cuela entero por aquí? Sí, si tampoco hay suelo a 30 cm en ninguna dirección contraria a otra que sí lo tiene. */
const traga = (x, y, z) => { const s = Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2, h = baja(x + Math.cos(a) * 0.3, y + 0.37, z + Math.sin(a) * 0.3, 1.2); return h !== null; }); return ![0, 1, 2, 3].some((i) => s[i] && s[i + 4]); };
const visto = new Set(), cola = [], malos = new Map(), mete = (x, y, z) => { const k = `${Math.round(x / paso)}|${Math.round(y * 2)}|${Math.round(z / paso)}`; if (visto.has(k)) return; visto.add(k); if (libre(x, y, z)) cola.push([x, y, z]); };
{ const c = m.capitan.pos; for (const p of [c, ...Object.values(m.sitio.puntos || {})]) if (p && Number.isFinite(p.x) && Number.isFinite(p.z)) { const s = baja(p.x, (p.y || 0) + 0.6, p.z, 2.6); if (s !== null) mete(p.x, s, p.z); } }
let i = 0; for (; i < cola.length && i < 400000 && performance.now() - t0 < 50000; i++) { const [x, y, z] = cola[i]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
  const X = x + a * paso, Z = z + b * paso, s = baja(X, y + 0.37, Z, 14); if (s !== null && s > y - 1.3) { mete(X, s, Z); continue; } if (!libre(X, y, Z)) continue;
  const d = s === null ? 99 : y - s, k = `${Math.round(X)}|${Math.round(y)}|${Math.round(Z)}`, t = traga(X, y, Z), e = malos.get(k); if (!e) malos.set(k, { n: 1, x: X, y, z: Z, d, t, zona: zonaDe(x, y, z) }); else { e.n++; e.d = Math.max(e.d, d); if (t && !e.t) Object.assign(e, { t, x: X, y, z: Z }); } } }
const l = [...malos.values()].sort((a, b) => b.t - a.t || b.d - a.d || b.n - a.n), salen = l.filter((e) => e.t);
return `\n${m.sitio.ficha?.id}: ${cola.length} casillas de suelo en ${Math.round(performance.now() - t0)} ms. ${salen.length} huecos en los que uno se cae, ${l.length - salen.length} rendijas\n` + l.slice(0, window.TOPE_SUELOS || 40).map((e) => `${e.zona} (${e.x.toFixed(1)}, ${e.y.toFixed(2)}, ${e.z.toFixed(1)}) ${e.t ? 'TRAGA' : 'rendija'}, ${e.d > 90 ? 'sin nada debajo' : `cae ${e.d.toFixed(1)} m`} ×${e.n}`).join('\n');
