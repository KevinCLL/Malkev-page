const [,, a, b] = process.argv; const { DESTINOS } = await import('./modulos/sistemas-estelares/destinos.js');
const carga = async (d) => ({ G: await import(`${d}/generador.js`), P: await import(`${d}/../planetas-procedurales/planetas.js`) }); const A = await carga(a), B = await carga(b);
const saca = (M, s) => { const x = M.G.systemSpec(s); return [x.nombre, ...x.estrellas.map((e) => e.nombre), ...x.planetas.flatMap((p) => [p.nombre, p.tipoNombre, p.meta.descripcionTipo, p.lunas, ...(p.meta.lunas || []).map((l) => l.nombre)])]; };
let mal = 0; for (const s of [...DESTINOS.map((d) => d.semilla), 'kepler-22', 'solaris', 'vega', 'orion', 'arrakis', 'uno', 'dos', 'tres']) { const x = saca(A, s), y = saca(B, s); const dif = x.map((v, i) => v === y[i] ? null : `${v} -> ${y[i]}`).filter(Boolean); if (dif.length || x.length !== y.length) { mal++; console.log(s, x.length, y.length, dif.slice(0, 6).join(' | ')); } }
console.log('sistemas distintos:', mal);
