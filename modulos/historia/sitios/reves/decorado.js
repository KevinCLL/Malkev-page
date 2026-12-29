// decorado.js · Dónde va cada cosa de papel y cómo se mueve: el bosque que se levanta al pasar, los mundos en abanico, los paraguas que caen y los pájaros que dan la vuelta por el canto.
import * as THREE from 'three';
import { TROZOS, PANEL, GRUESO, dentro, alcance } from './hoja.js';
import { Cosas, planta, colina, vallas, tira, bola, solapa, puntaDe, TINTE } from './cosas.js';

const suave2 = t => t * t * (3 - 2 * t), TAU = Math.PI * 2, lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** Por donde se anda: ahí no se planta nada. [x0, s0, x1, s1, radio] */
const SENDAS = [[-14, 4, 2, 27, 7], [2, 27, 3, 52, 6], [3, 52, -5, 68, 5.4], [-5, 68, -4, 84, 4.6], [-4, 84, 7, 95, 6], [7, 95, 46, 104, 5], [46, 104, 48, 107, 5]];
/** El renglón que se escribe en la esquina de llegada: ahí tampoco se planta nada. */
const enRotulo = (x, s) => x > -39 && x < 9 && s > 13 && s < 27.5;
const enSenda = (x, s, m = 0) => enRotulo(x, s) || SENDAS.some(([a, b, c, d, r]) => { const ux = c - a, us = d - b, k = lim(((x - a) * ux + (s - b) * us) / (ux * ux + us * us)); return Math.hypot(x - a - ux * k, s - b - us * k) < r + m; });

/** Las colinas: [trozo, x, s, radio, alto, cara, cuánto se alarga, giro]. */
const COLINAS = [[PANEL.bosque, -66, 60, 11, 5.4, 1, 1.12, 0.3], [PANEL.bosque, -49.5, 55, 7.4, 3.3, 1, 1.1, -0.4], [PANEL.bosque, -80.5, 58, 6.2, 3.4, 1, 1, 0], [PANEL.bosque, -53, 68.6, 5.2, 2.3, 1, 1.15, 0.2], [PANEL.bosque, 17.6, 62.4, 5.6, 2.4, 1, 1.12, 1.2], [PANEL.mesa, -47, 90.2, 4.1, 1.9, 1, 1.05, 0], [PANEL.mesa, -61, 90.6, 3.2, 1.4, 1, 1, 0], [PANEL.pie, -56.6, 122.4, 3.5, 1.8, 1, 1.05, 0], [PANEL.pie, 50.6, 124.6, 3.4, 1.6, 1, 1.05, 0.2],
  [PANEL.mesa, 15, 90, 5.2, 2.7, -1, 1.1, 0.1], [PANEL.mesa, -28.5, 90, 4.3, 2.1, -1, 1.05, 0], [PANEL.bosque, -14, 60.4, 7.6, 4.2, -1, 1.1, 0.5], [PANEL.bosque, 20.5, 61, 4.6, 2.2, -1, 1.1, 1.2], [PANEL.pie, 47.5, 122.8, 4.4, 2.4, -1, 1.1, 0]];

/** Lo que se decide antes de tejer el suelo. Sin página: vale para el horno. */
export function planear(S) {
  const r = S.azar('bosque'), rc = S.azar('colinas'), C = new Cosas(S, null), agujeros = [], ventanas = [], troncos = [], arboles = [], relieve = [], sube = C.cosa(), tipos = ['pino', 'copa', 'chopo', 'pisos', 'mata'];
  for (const [panel, x, s, R, h, cara, ex, giro] of COLINAS) (relieve[panel] ||= []).push(...colina(C, { cosa: sube, panel, x, s, R, h, cara, ex, giro, r: rc })); const enColina = (x, s, m) => COLINAS.some(([, a, b, R, , c, ex]) => c > 0 && Math.hypot(x - a, s - b) < R * ex + m);
  const mete = (panel, n, h0, h1, pesos, zona) => { let puestos = 0; for (let i = 0; i < n * 40 && puestos < n; i++) { const [x0, s0, x1, s1] = zona, x = x0 + r() * (x1 - x0), s = s0 + r() * (s1 - s0), q = r(); let k = 0, a = pesos[0]; while (q > a && k < 4) a += pesos[++k]; const tipo = tipos[k], h = tipo === 'mata' ? 1 + r() * 0.8 : h0 + r() * (h1 - h0), rumbo = Math.round((r() < 0.5 ? 0 : 180) + (r() - 0.5) * 90); if (enSenda(x, s, tipo === 'mata' ? 1 : 0) || enColina(x, s, 0.6)) continue;
    const a2 = rumbo * TAU / 360, cx = x + Math.sin(a2) * h * 0.5, cs = s + Math.cos(a2) * h * 0.5, R = h * 0.56; if (arboles.some(t => Math.hypot(t.cx - cx, t.cs - cs) < R + t.R + 0.5 || Math.hypot(t.x - x, t.s - s) < 2.2)) continue; if (enSenda(cx, cs, -1.5) || enColina(cx, cs, h * 0.42)) continue;
    const t = planta(C, agujeros, ventanas, { panel, x, s, tipo, h, rumbo, r }); if (!t) continue; Object.assign(t, { cx, cs, R, tope: (84 + r() * 17) * TAU / 360, fase: r() * 9, cerca: 10 + r() * 5, comba: (r() - 0.4) * 0.03 }); arboles.push(t); (troncos[panel] ||= []).push({ x, s, a: tipo === 'mata' ? h * 0.9 : 0.3, h: tipo === 'mata' ? h : 2.4, rumbo }); puestos++; } };
  mete(PANEL.bosque, 58, 4.2, 8.2, [0.3, 0.28, 0.16, 0.16, 0.1], [-86, 53, 27, 71]); mete(PANEL.margen, 13, 3.4, 6, [0.2, 0.3, 0.2, 0.1, 0.2], [-70, 8, 8, 31]); mete(PANEL.mesa, 20, 3.6, 6.6, [0.25, 0.25, 0.2, 0.2, 0.1], [-80, 80, 42, 97]);
  return { C, agujeros, ventanas, troncos, arboles, relieve, sube };
}

export function decorar(S, { hoja, mundo, vista, J, D, plan, pasos }) {
  const { C, arboles } = plan, r = S.azar('decorado'), cap = S.capitan, U = { nivel: 1 }; C.vista = vista; const [vR, vD] = vallas(C, pasos, [[PANEL.pico, [alcance(248.3)[0], 248.3], [alcance(248.3)[1], 248.3], [1]]], [PANEL.pico]), solapas = Object.values(J.pasos).filter(P => P.solapa).map(P => { const [x, s] = P.en(); return { P, cosa: solapa(C, { panel: P.trozo, x: x - P.hacia[0] * 0.12, s: s - P.hacia[1] * 0.12, hacia: P.hacia, ancho: 4.4 }) }; }), tiras = {}, punta = puntaDe(C, { panel: PANEL.pico }); let kP = 0; for (const id in J.tiras) tiras[id] = tira(C, J.tiras[id]);
  // ——— el derecho: mundos de papel sobre sus dibujos ———
  const T = TINTE, tint = { '#d9a441': [T.ocre, T.hueso], '#7a5fd0': [T.malva, T.tinta], '#5f9ea0': [T.mar, T.hueso], '#c46a5a': [T.teja, T.ocre], '#8f7ad6': [T.malva, T.hueso], '#d98c4a': [T.ocre, T.teja], '#6fa8b8': [T.mar, T.malva] }, bolas = [];
  for (const [n, k] of [['Brolio', 0.5], ['Sotol', 0.42], ['Miori', 0.5], ['Dambe', 0.6], ['Lanulo', 0.5]]) { const m = D.mundos.find(q => q.n === n), [a, b] = tint[m.c] || [T.malva, T.hueso]; bolas.push(bola(C, { panel: m.s > 116 ? PANEL.pie : m.s < 97.9 ? PANEL.mesa : PANEL.espalda, x: m.x, s: m.s, y: m.R * k + 0.25, R: m.R * k, tinte: a, tinte2: b })); }
  // no se puede andar por dentro de ellos: { trozo: triángulos }
  U.topes = {}; for (const b of bolas) { const P = new THREE.IcosahedronGeometry(b.R * 1.02, 1).translate(b.x, -(b.R + 0.25), -b.s).attributes.position.array; (U.topes[b.panel] ||= []).push(...P); }
  // ——— paraguas ———
  const sombrillas = []; for (let i = 0; i < 11; i++) { const cosa = C.cosa(), R = 1.25 + r() * 0.7, ts = [[T.teja, T.hueso], [T.malva, T.hueso], [T.mar, T.hueso], [T.ambar, T.hueso], [T.rosa, T.hueso]][i % 5], h = R * 0.55, N = 10; for (let j = 0; j < N; j++) { const a = j / N * TAU, b = (j + 1) / N * TAU, m = (a + b) / 2, P = (q, k, y) => [Math.cos(q) * R * k, y, Math.sin(q) * R * k], ej = [-Math.sin(m), 0, Math.cos(m)]; C.tri([[0, -h, 0], P(a, 0.55, -h * 0.72), P(b, 0.55, -h * 0.72), P(a, 0.55, -h * 0.72), P(a, 1, -h * 0.1), P(m, 0.97, -h * 0.02), P(a, 0.55, -h * 0.72), P(m, 0.97, -h * 0.02), P(b, 0.55, -h * 0.72), P(b, 0.55, -h * 0.72), P(m, 0.97, -h * 0.02), P(b, 1, -h * 0.1)], { cosa, tinte: ts[j % 2], bis: [0, -h, 0], eje: ej, fr: 1 }); }
    for (let j = 0; j < 4; j++) { const a = j / 4 * TAU, b = (j + 1) / 4 * TAU, w = 0.035, L = R * 1.35; C.tri([[Math.cos(a) * w, -h * 1.1, Math.sin(a) * w], [Math.cos(b) * w, -h * 1.1, Math.sin(b) * w], [Math.cos(b) * w, L - h, Math.sin(b) * w], [Math.cos(a) * w, -h * 1.1, Math.sin(a) * w], [Math.cos(b) * w, L - h, Math.sin(b) * w], [Math.cos(a) * w, L - h, Math.sin(a) * w]], { cosa, tinte: T.arena, fr: 0 }); }
    sombrillas.push({ cosa, x: (r() - 0.5) * 100, s: 100 + r() * 90, y: 4 + r() * 60, v: 0.55 + r() * 0.5, f: r() * 9, k: 0, pie: R * 1.35 - h }); }
  // ——— pájaros de papel ———
  const pajaros = []; for (let i = 0; i < 26; i++) { const cosa = C.cosa(), e = 0.7 + r() * 0.5, t = i % 5 ? T.hueso : [T.malva, T.ambar, T.mar][i % 3], q = p => p.map(v => v * e); C.tri([[0, 0.12, -1.15], [0.17, 0, 0.1], [-0.17, 0, 0.1], [0, 0.12, -1.15], [0, -0.16, 0.05], [0.17, 0, 0.1], [0, 0.12, -1.15], [-0.17, 0, 0.1], [0, -0.16, 0.05], [0.17, 0, 0.1], [0, -0.16, 0.05], [0, 0.34, 1.05], [-0.17, 0, 0.1], [0, 0.34, 1.05], [0, -0.16, 0.05]].map(q), { cosa, tinte: t, fr: 0 }); for (const l of [1, -1]) { const b = q([0.1 * l, 0.02, 0]), o = { cosa, tinte: t, bis: b, eje: [0, 0, 1], fr: l }; C.tri([[0.1 * l, 0.02, -0.42], [0.1 * l, 0.02, 0.42], [0.85 * l, 0.1, 0.12]].map(q), o); C.tri([[0.1 * l, 0.02, -0.42], [0.85 * l, 0.1, 0.12], [1.5 * l, 0.02, -0.1]].map(q), { ...o, fr: l * 1.25 }); } pajaros.push({ cosa, d: (i >> 1) * 1.7 * (i % 2 ? 1 : -1), a: Math.floor(i / 2) * 1.5 + r() * 1.2, h: r() * 3, f: r() * 9, g: i < 15 ? 0 : 1 }); }
  const malla = C.malla(); mundo.add(malla);

  // ——— andar por aquí ———
  const p = new THREE.Vector3(), yo = new THREE.Vector3(), q = new THREE.Vector3(), IW = new THREE.Matrix4(); let t = 0, suena = 0; U.tumbados = false; U.arboles = arboles;
  U.tumba = (si = true) => { U.tumbados = si; };
  // el vuelo de la bandada: un lazo que va por la noche, dobla por el canto y vuelve por el día
  const lazo = [new THREE.CatmullRomCurve3([[60, 14, -52], [22, 20, -62], [-30, 24, -78], [-78, 17, -84], [-104, 2, -80], [-84, -15, -86], [-30, -22, -104], [28, -20, -112], [70, -12, -92], [84, 1, -64]].map(a => new THREE.Vector3(...a)), true, 'catmullrom', 0.6), new THREE.CatmullRomCurve3([[20, 60, -96], [-34, 48, -92], [-60, 70, -140], [-20, 128, -176], [40, 132, -190], [66, 92, -168], [60, 60, -128]].map(a => new THREE.Vector3(...a)), true, 'catmullrom', 0.6)]; for (const c of lazo) c.arcLengthDivisions = 400; const largo = lazo.map(c => c.getLength()), dir = new THREE.Vector3();
  U.actualiza = dt => {
    t += dt; IW.copy(mundo.matrix).invert(); p.copy(cap.pos).applyMatrix4(IW); yo.copy(p); const aqui = J.aqui, viento = 0.6 + 0.4 * Math.sin(t * 0.21);
    for (const a of arboles) {
      const M = hoja.M[a.panel], d = q.set(a.x, 0, -a.s).applyMatrix4(M).distanceTo(p), quiere = !U.tumbados && (a.arriba || d < a.cerca) ? 1 : 0; if (quiere && !a.arriba) { a.arriba = true; if (t - suena > 0.09) { suena = t; S.sonido.golpe({ tipo: 'tela', fuerza: 0.55, hz: 0.7 + 4 / a.h, en: q.applyMatrix4(mundo.matrix).clone() }); } }
      const w = quiere ? 7.5 - a.h * 0.42 : 4.2, z = quiere ? 0.42 : 1, n = Math.max(1, Math.ceil(dt / 0.014)), h = dt / n; if (Math.abs(quiere - a.k) > 1e-4 || Math.abs(a.v) > 1e-4) for (let i = 0; i < n; i++) { a.v += ((quiere - a.k) * w * w - 2 * z * w * a.v) * h; a.k += a.v * h; if (a.k < 0) { a.k = 0; a.v *= -0.2; } }
      if (a.k > 0 || a.ult !== 0) { a.ult = a.k; const k = Math.max(0, a.k); C.pon(a.cosa, { a: k * a.tope + k * viento * 0.022 * Math.sin(t * 1.15 + a.fase + a.x * 0.05), comba: k * (a.comba + a.v * -0.02) }); }
    }
    for (const id in tiras) tiras[id].pon(J.tiras[id].k); const plano = lim((J.cierre - 0.02) / 0.10), alza = lim((J.cierre - 0.5) / 0.3); U.tumba(J.cierre > 0 || (J.cara > 0 && aqui?.i === PANEL.pico)); C.pon(vR, { e: 1 - plano * 0.985 }); C.pon(plan.sube, { e: 1 - plano * 0.99 }); void alza; void vD; for (const o of solapas) { const k = lim((Math.abs(hoja.e.loma) - 6) / 22); C.pon(o.cosa, { a: (1.62 - 1.72 * suave2(k)), e: 1 - plano * 0.985 }); }
    { const q0 = q.set(0.6, 0, -258.6).applyMatrix4(hoja.M[PANEL.pico]).distanceTo(p) < 5 && !J.ocupado ? 1 : 0; kP += (q0 - kP) * (1 - Math.exp(-dt * 5)); C.pon(punta, { a: (J.cara < 0 ? 0.06 : 0.30 + 0.42 * kP + 0.03 * Math.sin(t * 1.3)) }); }
    const dia = J.cara < 0; for (const b of bolas) { const d = q.set(b.x, -b.R, -b.s).applyMatrix4(hoja.M[b.panel]).distanceTo(p); if (!b.arriba && dia && d < 34) b.arriba = true; const quiere = b.arriba && !U.tumbados ? 1 : 0.035; b.k += (quiere - b.k) * (1 - Math.exp(-dt * 1.6)); C.pon(b.cosa, { a: TAU * b.k }); }
    for (const o of sombrillas) { o.k += dt; const suelo = p.set(o.x, 0, -o.s); const pan = o.s < 107 ? PANEL.falda : o.s < 116 ? PANEL.espalda : o.s < 130 ? PANEL.pie : PANEL.oreja; suelo.applyMatrix4(hoja.M[pan]); const abajo = -(o.y) + suelo.y; if (o.y > o.pie + 0.06) o.y -= o.v * dt * (1 + 0.3 * Math.sin(t * 0.9 + o.f)); else { o.posa = (o.posa || 0) + dt; } const pl = lim((o.posa || 0) / 1.6 - 1.2, 0, 1), e = 1 - lim((o.posa || 0) - 4.5, 0, 1); if (o.posa > 6) { o.posa = 0; o.y = 58 + (o.f * 7 % 14); } const n = lim((72 - o.y) / 8), x = suelo.x + Math.sin(t * 0.35 + o.f) * 1.6 * lim(o.y / 8), z = suelo.z + Math.cos(t * 0.28 + o.f) * 1.3 * lim(o.y / 8);
      // se aparta de quien pasa por debajo
      const dx = x - yo.x, dz = z - yo.z, r2 = dx * dx + dz * dz, w = dia ? lim(2 - Math.abs(abajo - yo.y + 1.2) / 2.2) : 0, f = Math.sqrt((r2 + w * w * 8) / Math.max(r2, 0.01)); C.pon(o.cosa, { a: -1.05 * pl, e: e * n, x: yo.x + dx * f, y: abajo, z: yo.z + dz * f, yaw: t * 0.22 + o.f }); }
    for (const b of pajaros) { const g = b.g, u = (((t * (g ? 6.4 : 7.6) - b.a) / largo[g]) % 1 + 1) % 1; lazo[g].getPointAt(u, q); lazo[g].getTangentAt(u, dir); const l = Math.hypot(dir.x, dir.z) || 1, planea = 0.5 + 0.5 * Math.sin(t * 0.7 + b.f * 0.3); C.pon(b.cosa, { x: q.x + dir.z / l * b.d, y: q.y + b.h + Math.abs(b.d) * -0.05 + Math.sin(t * 0.8 + b.f) * 0.4, z: q.z - dir.x / l * b.d, yaw: Math.atan2(-dir.x, -dir.z), a: 0.12 + (0.25 + 0.5 * planea) * Math.sin(t * (5.4 + (b.f % 1)) + b.f) }); }
    C.sube(); vista.sucia = true;
  };
  return U;
}
void TROZOS; void GRUESO; void dentro;
