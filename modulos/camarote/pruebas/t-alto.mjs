import { abrir } from './sesion.mjs';
const s = await abrir({ pagina: 'completa.html?calidad=media', w: 640, h: 360 }); const { p } = s;
console.log(await p.evaluate(() => { paso(50, 1 / 30, false); const m = C._interno.manta, P = m.p, r = []; for (const [x, z] of [[1.1, -2.9], [0.95, -2.9], [0.85, -2.8], [1.0, -3.1]]) { let best = 9, y = 0; for (let i = 0; i < P.length; i += 3) { const d = Math.hypot(P[i] - x, P[i + 2] - z); if (d < best) { best = d; y = P[i + 1]; } } r.push([x, z, +y.toFixed(3), +best.toFixed(3)]); } return JSON.stringify(r); }));
await s.cerrar();
