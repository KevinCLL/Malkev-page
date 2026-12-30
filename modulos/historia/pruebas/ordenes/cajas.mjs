// cajas.mjs sitio patrón…: caja de cada pieza cuya línea de origen lleva ese patrón
import { construye, THREE } from '/home/user/Malkev-page/modulos/historia/pruebas/reves/taller.mjs';
const [, , f, ...pat] = process.argv, { piezas } = await construye(f), v = new THREE.Vector3();
for (const p of piezas) { const de = p.de.map(x => x.replace(/^historia\//, '')).join(' < '); if (!pat.some(q => de.includes(q))) continue; const P = p.geo?.attributes?.position; if (!P) continue; const b = new THREE.Box3(); for (let i = 0; i < P.count; i++) b.expandByPoint(v.fromBufferAttribute(P, i).applyMatrix4(p.M)); console.log(`${b.min.toArray().map(x => x.toFixed(3)).join(' ')} → ${b.max.toArray().map(x => x.toFixed(3)).join(' ')} · ${p.mt?.color || ''} · ${P.count} v · ${de.split(' < ').filter((x, i, l) => l.indexOf(x) === i).slice(0, 3).join(' < ')}`); }
process.exit(0);
