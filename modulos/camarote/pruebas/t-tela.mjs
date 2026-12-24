// Cómo queda la manta posada en cada calidad.   node t-tela.mjs <prefijo> [raiz]
import { abrir, S } from './sesion.mjs';
const [,, pre = 'q', raiz = S + '/camarote'] = process.argv;
for (const c of ['alta', 'baja']) {
  const s = await abrir({ raiz, pagina: `completa.html?calidad=${c}`, w: 900, h: 560 }); const { p, foto } = s;
  await p.evaluate('ver(0.35,1.62,0.05,0.42,0.42,-3.1)'); await p.evaluate('paso(2,1/60,true)'); await foto(`${pre}-tela-${c}`);
  console.log(c, await p.evaluate(() => { const m = C._interno.manta, y1 = C._interno.S?.cama?.y1; let mx = 0, n = 0, L = []; for (let i = 0; i < m.N; i++) { const y = m.p[i * 3 + 1], z = m.p[i * 3 + 2]; if (z < -2.05) L.push(y); } L.sort((a, b) => a - b); const med = L[L.length >> 1]; for (const y of L) if (y > med + 0.012) n++; return JSON.stringify({ nx: m.nx, nz: m.nz, med: +med.toFixed(4), max: +L[L.length - 1].toFixed(4), altos: n, de: L.length }); })); await s.cerrar();
}
