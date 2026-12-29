// Los faroles: quince caminantes con la casa a la espalda y un farol en la vara. Dan la vuelta por la cresta del anillo y, en cada vuelta, bajan por el lomo del norte a saludar al campamento.
// Van en fila de verdad: el primero abre huella y los demás pisan donde él pisó. Quien los guía puede ser la ruta de siempre o alguien de fuera (`guia`): en el capítulo de Errante, el que manda es el último de la fila.
//
//   const F = await faroles(S, K);   F[i]: { pos, yaw, luz, anda, figura }      F.guia = (dt, cabeza) => ({ yaw, v }) | null
//   F.pon({ x, z, yaw })  coloca la fila detrás de ese punto      F.sal()  vuelven a su ruta      F.marcha: 0 parados, 1 andando      F.ultimo: el de la cola
import * as THREE from 'three';
import { V, suave, tope } from '../comun/formas.js';
import { crearReptil } from './reptiles.js';
import { anillo, tapadaPor } from './dunas.js';
import { FAROLES } from './arena.js';
import { G, LADO } from './plano.js';

const HUECO = 3.1, PASEO = 0.62, PASO = 0.25, LARGO = 512;
const PINTAS = [['malva', 'dunas', ['#c98a3a', '#7a2f3f', '#f0e0bf']], ['uva', 'rombos', ['#8c2f4a', '#f0c27a', '#f6ead0']], ['azul', 'rayas', ['#2f3f86', '#d9a441', '#f0dcb0']], ['rosada', 'zigzag', ['#2b6f68', '#e9c98a', '#f4ead0']], ['ceniza', 'triangulos', ['#b5452f', '#e6b45a', '#f4e6c8']], ['vino', 'estrellas', ['#5a3a7c', '#e08a5a', '#f2e0c0']], ['arena', 'fila', ['#e9d7b0', '#5a2f6b', '#e08a3a']]];

export async function faroles(S, K) {
  const F = [], alto = K.alto, cap = S.capitan, P = [], C1 = '#ffa24a', C2 = '#ffd27a';
  // ——— la ruta: la cresta entera y, al llegar al norte, un lomo de ida y otro de vuelta ———
  const cresta = (a) => { const r = anillo(a * G) - 0.7; return [Math.sin(a * G) * r, -Math.cos(a * G) * r]; };
  for (let a = 22; a <= 370; a += 2) P.push(cresta(a)); const lomo = [[15.0, -62], [12.4, -56], [12.9, -50.5], [16.2, -44.5], [17.4, -39], [15.6, -33.5], [12.4, -29], [9.9, -26.4]]; P.push(...lomo, [9.5, -24.2], [11.0, -22.6], [13.2, -23.6], [14.6, -26.8], ...lomo.slice(0, 6).reverse().map(([x, z]) => [x + 2.3, z + 0.6]), [19.2, -66.5]);
  const cur = new THREE.CatmullRomCurve3(P.map(([x, z]) => V(x, 0, z)), true, 'centripetal'), LR = cur.getLength(), n = Math.ceil(LR / 0.5), RX = new Float32Array(n + 1), RZ = new Float32Array(n + 1); { const q = V(); cur.arcLengthDivisions = 1600; cur.updateArcLengths(); for (let i = 0; i <= n; i++) { cur.getPointAt((i % n) / n, q); RX[i] = q.x; RZ[i] = q.z; } }
  const enRuta = (s, o) => { const u = ((s / LR) % 1 + 1) % 1 * n, i = Math.floor(u), f = u - i; o.x = RX[i] + (RX[i + 1] - RX[i]) * f; o.z = RZ[i] + (RZ[i + 1] - RZ[i]) * f; return o; };
  // ——— la huella: por dónde ha pasado el primero, cada cuarto de metro ———
  const HX = new Float64Array(LARGO), HZ = new Float64Array(LARGO); let S0 = 0, sr = 0, enSuRuta = true, marcha = 1, ult = 0; const cab = { x: 0, z: 0, yaw: 0 }, q = { x: 0, z: 0 };
  const apunta = () => { while ((ult + 1) * PASO <= S0) { ult++; HX[ult & (LARGO - 1)] = cab.x; HZ[ult & (LARGO - 1)] = cab.z; } }, en = (s, o) => { const u = Math.max(s / PASO, ult - LARGO + 2), i = Math.floor(u), f = u - i; if (i >= ult) { o.x = cab.x; o.z = cab.z; return o; } const a = i & (LARGO - 1), b = (i + 1) & (LARGO - 1); o.x = HX[a] + (HX[b] - HX[a]) * f; o.z = HZ[a] + (HZ[b] - HZ[a]) * f; return o; };
  const siembra = (s) => { S0 = LARGO * PASO; ult = LARGO; sr = s; for (let i = 0; i < LARGO; i++) { const e = enRuta(s - (ult - ((ult - LARGO + 1) + i)) * PASO, q), k = (ult - LARGO + 1 + i) & (LARGO - 1); HX[k] = e.x; HZ[k] = e.z; } enRuta(s, cab); };
  { let m = 1e9, s0 = 0; const [x, z] = cresta(-14); for (let i = 0; i <= n; i++) { const d = Math.hypot(RX[i] - x, RZ[i] - z); if (d < m && i < n * 0.86) { m = d; s0 = i / n * LR; } } siembra(s0); }   // al llegar, la fila cruza por delante de Violante

  for (let i = 0; i < FAROLES; i++) {
    const [piel, dibujo, colores] = PINTAS[(i * 3) % PINTAS.length], c2 = i % 2 === 1, g = crearReptil(S, K, { nombre: `farol ${i}`, molde: `farol-${i % 3}`, alto: 1.42 + 0.045 * ((i * 5) % 4), piel, dibujo, colores, rep: 0.55, cresta: ['puntas', 'flecos', 'perlas'][i % 3], ropa: 'poncho', vara: c2 ? 2 : 1, fardo: [0.9, 1.0, 0.82][i % 3], tocado: [null, 'panuelo', 'sombrero'][i % 3], colorFardo: [['#b5452f', '#2f3f86', '#e6b45a', '#5a2f6b'], ['#2b6f68', '#c98a3a', '#8c2f4a', '#7a5a3a'], ['#5a2f6b', '#b5452f', '#e9d7b0', '#2f3f86']][i % 3] });
    g.objetos.forEach((o) => S.propio(o, { zona: '' })); g.manta = S.sombra?.(0.5, 0.45); if (g.manta) S.propio(g.manta, { zona: '' }); g.grupo.visible = true; g.reposo = null; g.guia({ x: 0, z: 0, ry: 0 }); F.push({ i, figura: g, pos: g.st, get yaw() { return g.st.ry; }, luz: 1, anda: true, farol: g.farol, d: 0, resta: i % 3, dt: 0, k: 0, m: null }); if (i % 3 === 2) await S.respiro();
  }
  const bri = S.destellos(FAROLES * 2, C1, { zona: '' }), uF = K.arena.uniformes.uFarol.value, a = { x: 0, z: 0 }, b = { x: 0, z: 0 }; let t = 0;
  const cerca = (x, c) => x - LADO * Math.round((x - c) / LADO), tapado = tapadaPor(S, alto); let vez = 0;
  const coloca = (dt, ya = false) => {
    const cx = cap.pos.x, cz = cap.pos.z, noche = suave(0.25, 0.9, K.ocaso?.hora ?? 0);
    vez++; for (const f of F) {
      const s = S0 - f.i * HUECO - 0.25 * Math.sin(f.i * 2.7), g = f.figura; en(s, a); en(s - 0.5, b); const ry = Math.atan2(a.x - b.x, a.z - b.z), lado = 0.16 * Math.sin(f.i * 4.1), X = a.x + Math.cos(ry) * lado, Z = a.z - Math.sin(ry) * lado; const x = cerca(X, cx), z = cerca(Z, cz), d = f.d = Math.hypot(x - cx, z - cz); g.st.guia.x = x; g.st.guia.z = z; if (Math.hypot(a.x - b.x, a.z - b.z) > 0.01) { let r2 = ry; const m = F.encara; f.k += ((m ? 1 : 0) - f.k) * (ya ? 1 : Math.min(1, dt * 1.8)); if (m) f.m = m; if (f.k > 0.004 && f.m) { const q = Math.atan2(cerca(f.m.x, x) - x, cerca(f.m.z, z) - z) - ry; r2 += Math.atan2(Math.sin(q), Math.cos(q)) * f.k; } g.st.guia.ry = r2; } f.dt += dt; f.anda = marcha > 0.05;
      if (ya) f.tapado = false; else if (f.i === vez % FAROLES) f.tapado = tapado(x, g.st.y + 3.2, z);
      const cada = d < 22 ? 1 : d < 55 ? 2 : 4; if (ya || ++f.resta % cada === 0) { const lejos = d > 150 || f.tapado; if (!lejos && !g.grupo.visible) { g.st.x = x; g.st.z = z; g.st.y = alto(x, z); g.st.ry = g.st.guia.ry; g.planta(); } g.grupo.visible = !lejos; if (!lejos || ya) g.actualizar(Math.max(0.001, Math.min(0.1, f.dt))); else { g.st.x = x; g.st.z = z; g.st.y = alto(x, z); g.farol.set(x + Math.sin(ry) * 0.6, g.st.y + 1.45, z + Math.cos(ry) * 0.6); } f.dt = 0; }
      const L = g.farol, k = f.luz * (0.94 + 0.06 * Math.sin(t * 7.3 + f.i * 2.1)); g.uniformes.uFarolK.value = 1.7 * k; uF[f.i].set(L.x, L.y - 0.08, L.z, k * (0.35 + 1.25 * noche)); const m = 0.55 + 0.012 * d; bri.pon(f.i, { x: L.x, y: L.y - 0.07, z: L.z, tam: m * (0.75 + 0.35 * noche), color: f.i % 2 ? C2 : C1, k: k * (0.22 + 0.42 * noche) * suave(1.0, 5, d) });
      bri.pon(FAROLES + f.i, { x: L.x, y: L.y - 0.07, z: L.z, tam: 0.10 + 0.0045 * d, color: '#ffe2ad', k: k * 1.3 * suave(24, 60, d) });
    }
  };
  /** `F.encara = { x, z }`: se vuelven todos hacia ese punto, sin moverse del sitio. null: otra vez hacia delante. */
  F.guia = F.encara = null; F.cabeza = cab; F.ultimo = F[FAROLES - 1]; F.largo = (FAROLES - 1) * HUECO; Object.defineProperty(F, 'marcha', { get: () => marcha, set: (v) => { marcha = tope(v, 0, 3); } });
  /** Coloca la fila con el último en (x, z) y los demás delante, mirando a `yaw` (el del capitán: 0 es el norte). */
  F.pon = ({ x, z, yaw = 0 }) => { F.encara = null; for (const f of F) f.k = 0; const dx = -Math.sin(yaw), dz = -Math.cos(yaw), L = F.largo; S0 = LARGO * PASO; ult = LARGO; cab.x = x + dx * L; cab.z = z + dz * L; cab.yaw = yaw; for (let i = 0; i < LARGO; i++) { const k = ult - LARGO + 1 + i, d = L - (ult - k) * PASO; HX[k & (LARGO - 1)] = x + dx * d; HZ[k & (LARGO - 1)] = z + dz * d; } enSuRuta = false; coloca(0.001, true); };
  /** Vuelven a su vuelta de siempre. Hazlo cuando nadie mire. */
  F.sal = () => { F.guia = F.encara = null; enSuRuta = true; marcha = 1; siembra(sr); coloca(0.001, true); };
  K.cada.push((dt) => {
    t += dt; const ve = F.guia ? F.guia(dt, cab, F) : null; let v = PASEO * marcha;
    if (ve) { v = ve.v ?? v; let g = ve.yaw - cab.yaw; g = Math.atan2(Math.sin(g), Math.cos(g)); const m = (ve.giro ?? 0.30) * dt; cab.yaw += tope(g, -m, m); cab.x -= Math.sin(cab.yaw) * v * dt; cab.z -= Math.cos(cab.yaw) * v * dt; S0 += v * dt; apunta(); }
    else if (enSuRuta && v > 0) { sr += v * dt; S0 += v * dt; enRuta(sr, cab); apunta(); }
    coloca(dt);
  });
  S.alTrasladar(() => coloca(0.001, true)); coloca(0.001, true); return F;
}
