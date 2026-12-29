// plataforma
const M = window.motor || window.sitio?.M || window.H?.M; window.M = M; const c = M.capitan; window.va = async (x, y, z, yaw, pitch, s = 0.5) => { c.coloca(x, y, z, yaw, pitch); for (let t = 0; t < s; t += 1 / 30) M.avanzar(1 / 30, false); }; window.mira = (x, y, z) => { const p = M.camara.position, [a, b] = M.rumbo(x - p.x, y - p.y, z - p.z); c.yaw = a; c.pitch = b; }; const L = M.sitio.piezas; window.L = L; await va(31.5, -3.4, 44.8, 0, 0); mira(0, 13, 0); M.avanzar(1 / 30, false); return [M.camara.position.toArray(), L.angulo(), M.sitio.materia.faro];
---
// haz
for (let i = 0; i < 300; i++) { M.avanzar(1 / 60, false); const a = Math.atan2(M.camara.position.x, M.camara.position.z), d = Math.abs(Math.atan2(Math.sin(2 * (a - L.angulo())), Math.cos(2 * (a - L.angulo())))) / 2; if (d < 0.09) break; } return L.angulo();
---
// camino
await va(21.8, -2.9, 30.5, 0, 0); mira(0, 11, 0); for (let i = 0; i < 40; i++) M.avanzar(1 / 30, false);
---
// alpie
await va(1.6, -0.4, 10.5, 0, 0); mira(0, 9, 0); for (let i = 0; i < 20; i++) M.avanzar(1 / 30, false);

---
// balcon
const M = window.motor; window.M = M; const c = M.capitan; window.va = async (x, y, z, s = 0.5) => { c.coloca(x, y, z, 0, 0); for (let t = 0; t < s; t += 1 / 30) M.avanzar(1 / 30, false); }; window.mira = (x, y, z) => { const p = M.camara.position, [a, b] = M.rumbo(x - p.x, y - p.y, z - p.z); c.yaw = a; c.pitch = b; M.avanzar(1 / 60, false); }; const L = M.sitio.piezas; window.L = L; window.P = M.sitio.puntos; window.hazA = (a, tope = 600) => { for (let i = 0; i < tope; i++) { M.avanzar(1 / 60, false); const d = Math.abs(Math.atan2(Math.sin(2 * (a - L.angulo())), Math.cos(2 * (a - L.angulo())))) / 2; if (d < 0.03) return i; } return -1; }; await va(P.sombra.x, P.sombra.y, P.sombra.z); { const a = L.centro(2); mira(Math.sin(a) * 60, 2, Math.cos(a) * 60); } return [P.sombra.toArray(), hazA(L.centro(2) + 0.35)];
---
// balcon2
hazA(L.centro(2) - 0.5); mira(Math.sin(L.centro(0)) * 40, 4, Math.cos(L.centro(0)) * 40);
---
// persianas1
await va(...Object.values({ x: Math.sin(L.centro(4)) * 2.5, y: P.sombra.y, z: Math.cos(L.centro(4)) * 2.5 })); L.persianas[0].pon(2); L.persianas[1].pon(1.5); L.persianas[2].pon(1); L.persianas[3].pon(0.5); { const a = L.centro(2) ; mira(Math.sin(a) * 2.0, P.sombra.y + 1.2, Math.cos(a) * 2.0); } hazA(L.centro(1));
---
// persianas2
hazA(L.centro(2) + 0.1);
---
// farol
for (const p of L.persianas) p.pon(2); L.farol.pon(1); await va(P.sombra.x, P.sombra.y, P.sombra.z, 1); mira(P.farol.x, P.farol.y + 0.1, P.farol.z); hazA(0.4);
---
// oscuro
L.farol.pon(0); L.luces.tope = 1; L.luces.salen = 1; for (let i = 0; i < 300; i++) M.avanzar(1 / 30, false); { const a = L.centro(2); mira(Math.sin(a) * 60, 6, Math.cos(a) * 60); } return L.luces.ojos;
---
// oscuro2
{ const a = L.centro(1); mira(Math.sin(a) * 25, 0, Math.cos(a) * 25); }
---
// sala
await va(P.pano.x * 0.55, P.sombra.y, P.pano.z * 0.55 , 0.4); mira(P.pano.x, P.pano.y, P.pano.z); return P.pano.toArray();

---
// puerta
const M = window.motor; window.M = M; const c = M.capitan; window.va = async (x, y, z, s = 0.5) => { c.coloca(x, y, z, 0, 0); for (let t = 0; t < s; t += 1 / 30) M.avanzar(1 / 30, false); }; window.mira = (x, y, z) => { const p = M.camara.position, [a, b] = M.rumbo(x - p.x, y - p.y, z - p.z); c.yaw = a; c.pitch = b; M.avanzar(1 / 60, false); }; window.L = M.sitio.piezas; window.P = M.sitio.puntos; await va(0.6, 0, 6.4, 1); mira(0, 2.2, 0); return M.camara.position.toArray();
---
// dentro
await va(1.2, 0, 1.3, 1); mira(-1.2, 1.6, -0.8);
---
// escalera
{ const p = L.faro.peldano(30); await va(p.x, p.y, p.z, 1); const q = L.faro.peldano(37); mira(q.x, q.y + 1.2, q.z); }
---
// arriba
{ const p = L.faro.peldano(71); await va(p.x, p.y, p.z, 1); mira(0.9, p.y + 1.4, 0.6); }
---
// salida
{ const a = L.faro.sale; await va(Math.sin(a) * 1.55, 13.6, Math.cos(a) * 1.55, 1); mira(Math.sin(a) * 9, 14.9, Math.cos(a) * 9); }
---
// pano
{ const p = P.pano, r = Math.hypot(p.x, p.z), a = Math.atan2(p.x, p.z) - 0.5; await va(Math.sin(a) * 1.5, 13.6, Math.cos(a) * 1.5, 0.5); mira(p.x, p.y, p.z); }
