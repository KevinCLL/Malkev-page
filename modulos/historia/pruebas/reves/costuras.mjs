#!/usr/bin/env node
// costuras.mjs · Piezas grandes cuyas dos puntas se juntan en el mismo sitio con la luz distinta: una raya recta en una montaña, en un mar o en una pared curva. Sin abrir el navegador.
//   node pruebas/reves/costuras.mjs sitios/gelida.js …      [DESDE=40] qué miden, como poco, las piezas que mira, en metros   [ANGULO=4] cuántos grados han de separarse las dos normales   [LISTA=8]
// Una hoja que da la vuelta entera (un anillo de montañas) empieza y acaba en los mismos puntos, y cada punta calcula su normal con solo la mitad de lo que tiene al lado: ahí la luz da un salto. Lo arregla `cierra: true` de `sabana` (sitios/gelida/forma.js), que cambia la luz y pide horno.
// Una arista de verdad también tiene dos normales en el mismo punto. Por eso se deja fuera lo que pasa de 75° y lo que ocurre en más de la quinta parte de los puntos: es una pieza de caras planas.
// Los puntos se casan con Math.round y no con toFixed: la segunda punta de una vuelta entera cae en z = −0,000…, y toFixed escribe «-0.00» y «0.00», que no casan.
import { construye, THREE } from './taller.mjs';
const DESDE = +process.env.DESDE || 40, ANGULO = +process.env.ANGULO || 4, LISTA = +process.env.LISTA || 8, V = THREE.Vector3, n1 = new V(), n2 = new V(), t = new V();
for (const f of process.argv.slice(2)) {
  const { id, piezas } = await construye(f), sale = [];
  for (const p of piezas) {
    const P = p.geo?.attributes?.position, N = p.geo?.attributes?.normal; if (!P || !N || P.count < 12) continue;
    p.geo.computeBoundingBox(); p.geo.boundingBox.getSize(t); const mide = Math.max(t.x, t.z); if (mide < DESDE) continue;
    const casa = new Map(); for (let i = 0; i < P.count; i++) { const k = `${Math.round(P.getX(i) * 100)}|${Math.round(P.getY(i) * 100)}|${Math.round(P.getZ(i) * 100)}`; (casa.get(k) || casa.set(k, []).get(k)).push(i); }
    let n = 0, peor = 0, en = null; for (const l of casa.values()) for (const j of l.slice(1)) { const g = n1.fromBufferAttribute(N, l[0]).angleTo(n2.fromBufferAttribute(N, j)) * 180 / Math.PI; if (g <= ANGULO || g >= 75) continue; n++; if (g > peor) { peor = g; en = new V().fromBufferAttribute(P, j).applyMatrix4(p.M); } }
    if (n > 2 && n < casa.size * 0.2) sale.push({ n, de: casa.size, peor, en, mide, p });
  }
  console.log(`${id}: ${sale.length} con costura`);
  for (const s of sale.sort((a, b) => b.mide - a.mide).slice(0, LISTA)) console.log(`  ${s.n} de ${s.de} puntos, hasta ${s.peor.toFixed(0)}° en ${s.en.toArray().map(v => v.toFixed(1)).join(' ')} · mide ${s.mide.toFixed(0)} m · ${s.p.id || ''} [${(s.p.de || []).slice(0, 3).join(' < ')}]`);
}
process.exit(0);
