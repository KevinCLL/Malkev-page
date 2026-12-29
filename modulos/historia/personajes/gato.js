// gato.js · Sputnik por un sitio: te sigue por donde has pasado, sube escaleras, se cuela por la puerta pequeña, salta, se sienta, se lava, se duerme y maúlla.
//   const gato = ponerGato(S, { en: { x, y, z, ry }, sigue: true })      dentro de `preparar(S, sitio)` de un capítulo
//   gato.sigue(true | false) · await gato.ve(punto | [puntos], { corre, v }) · await gato.salta(punto, { alto }) · gato.sienta() · gato.lava() · gato.tumba() · gato.mira(punto | null) · gato.gesto('saludo' | 'susto' | 'alegria' | 'duda')
//   gato.maulla('saludo' | 'pregunta' | 'queja' | 'aviso' | 'prr') · gato.interes = punto: cuando no hace otra cosa, mira hacia ahí (la pista que nadie más ve)
import * as THREE from 'three';
import { crearGato } from './modelo-gato.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), giroA = (a, b, k) => { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * k; }, sale = (k, dt) => 1 - Math.exp(-k * dt);
export const SPUTNIK = { id: 'gato', nombre: 'Sputnik', color: '#b9a6ff', voz: null, ritmo: 60 };
const MAUS = { saludo: { hz: 620, sube: 1.3, baja: 0.86, dura: 0.42 }, pregunta: { hz: 540, sube: 1.24, baja: 1.34, dura: 0.5 }, queja: { hz: 600, sube: 1.16, baja: 0.6, dura: 0.95 }, aviso: { hz: 700, sube: 1.2, baja: 0.8, dura: 0.3 }, prr: { hz: 330, sube: 1.4, baja: 1.5, dura: 0.4, trino: true } };

export function ponerGato(S, { en = { x: 0, y: 0, z: 0 }, zona = '', sigue = false, mimos = true } = {}) {
  const m = crearGato({ calidad: 'fina' }), raiz = new THREE.Object3D(), cuna = new THREE.Object3D(); raiz.rotation.order = 'YXZ'; raiz.add(cuna); cuna.add(m.root); raiz.position.set(en.x, en.y ?? 0, en.z); raiz.rotation.y = en.ry ?? 0;
  const f = S.figura(raiz, { zona, radio: 0.55, sombra: 0.24, fuerzaSombra: 0.55, ojo: 0.25 }), P = raiz.position, cap = S.capitan, rastro = [], az = S.azar('sputnik'), ojo = V(), a = V(), b = V();
  let modo = sigue ? 'sigue' : 'quieto', v = 0, anda = false, quietoT = 0, idea = 0, plan = null, cabeceo = 0, pie = 0, fase = 0, mirada = null, vuelo = null, corto = 0, alturaS = P.y, ocio = 'reposo', deQue = 0, ronca = 0, orden = 0, lado = null, lejos = false, atasco = 0; const aire = V(), roce = V();
  const g = {
    raiz, modelo: m, figura: f, pos: P, quien: SPUTNIK, visible: true, interes: null,
    get anda() { return anda; }, get modo() { return modo; }, get cara() { return a.set(0, 0.36, 0.1).applyMatrix4(raiz.matrixWorld).clone(); },
    /** Lo deja en un sitio, sin más. */
    en(p) { para(); P.set(p.x ?? P.x, p.y ?? P.y, p.z ?? P.z); if (p.ry !== undefined) raiz.rotation.y = p.ry; alturaS = P.y; rastro.length = 0; f.sonda = 0; return g; },
    sigue(si = true) { para(); modo = si ? 'sigue' : 'quieto'; rastro.length = 0; return g; }, quieto() { return g.sigue(false); },
    /** Va a un punto (o por varios), y se cumple al llegar. Con `corre`, al galope. */
    ve(p, { corre = false, v: vel = null } = {}) { para(); const l = (Array.isArray(p) ? p : [p]).map(q => V(q.x, q.y ?? P.y, q.z)); modo = 've'; return new Promise(ok => { plan = { l, vel: vel ?? (corre ? 3.4 : 1.25), ok, n: ++orden }; }); },
    /** Para quien lo lleva a mano sin gravedad: después de poner `gato.pos`, lo aparta de la cara del capitán y de las paredes. */
    esquiva(dt) { aire.copy(P); P.add(roce); fuera(dt); roce.subVectors(P, aire).multiplyScalar(1 - sale(0.7, dt)); aire.set(0, 0, 0); alturaS = P.y; return g; },
    /** Un salto a un punto: se agacha, vuela y aterriza. */
    async salta(p, { alto = 0.28, espera = 0.42 } = {}) { para(); modo = 'salta'; const n = ++orden, d = V(p.x, p.y, p.z), y = Math.atan2(d.x - P.x, d.z - P.z), y0 = raiz.rotation.y, h = Math.hypot(d.x - P.x, d.z - P.z); m.setEstado('agazapado'); mirada = d.clone(); await S.anima(espera, k => { if (h > 0.05) raiz.rotation.y = giroA(y0, y, k); }); if (n !== orden) return; m.setEstado('aire'); await new Promise(ok => { vuelo = { a: P.clone(), b: d, t: 0, s: lim(0.3 + h * 0.16 + Math.abs(d.y - P.y) * 0.12, 0.34, 1.1), alto: Math.max(alto, d.y - P.y > 0 ? alto * 0.7 : alto), ok }; }); if (n !== orden) return; S.sonido.golpe({ tipo: 'tela', en: P, fuerza: 0.35 }); mirada = null; m.setEstado('sentado'); modo = 'quieto'; },
    sienta() { para(); modo = 'quieto'; ocio = 'sentado'; m.setEstado('sentado'); return g; }, tumba() { para(); modo = 'quieto'; ocio = 'descanso'; m.setEstado('descanso'); return g; }, lava() { para(); modo = 'quieto'; ocio = 'lava'; m.setEstado('actividad', { variante: 'lavarse' }); return g; }, enPie() { para(); modo = 'quieto'; ocio = 'reposo'; m.setEstado('reposo'); return g; },
    mira(p) { mirada = p ? (p.isObject3D ? p : V(p.x, p.y, p.z)) : null; return g; }, gesto(n) { return m.gesto(n); }, encara(p, seg = 0.5) { const y0 = raiz.rotation.y, y = Math.atan2(p.x - P.x, p.z - P.z); return S.anima(seg, k => { raiz.rotation.y = giroA(y0, y, k); }); },
    maulla(t = 'saludo') { const q = MAUS[t] || MAUS.saludo; corto = q.dura + 0.05; S.sonido.maullido?.({ ...q, en: g.cara }); return q.dura; }, ronronea(seg = 3) { ronca = seg; S.sonido.ronroneo?.({ dura: seg, en: P }); m.gesto('alegria'); },
    alAcariciar: null, quita() { suelta(); g.visible = false; f.visible = false; },
  };
  function para() { orden++; plan = null; vuelo = null; v = 0; anda = false; quietoT = 0; idea = 0; }
  const suelo = (x, y, z, sube = 0.55, baja = 1.5) => { const q = S.sueloEn(x, y + sube, z, sube + baja); return q && q.d !== undefined ? y + sube - q.d : null; };
  /** Un paso hacia un punto. Devuelve lo que falta. */
  function hacia(q, vel, dt) {
    const dx = q.x - P.x, dz = q.z - P.z, d = Math.hypot(dx, dz); if (d < 1e-3) return 0; v += (vel - v) * sale(7, dt); const s = Math.min(d, v * dt), y = Math.atan2(dx, dz); raiz.rotation.y = giroA(raiz.rotation.y, y, sale(v > 1.6 ? 13 : 9, dt)); P.x += dx / d * s; P.z += dz / d * s;
    const n = suelo(P.x, Math.max(P.y, Math.min(q.y, P.y + 0.3)), P.z); if (n === null) { if (Math.abs(q.y - P.y) < 3) { vuelo = { a: P.clone(), b: V(q.x, q.y, q.z), t: 0, s: 0.5, alto: 0.3, ok() {} }; m.setEstado('aire'); } } else alturaS = n; return d - s;
  }
  function pasea(dt, corre) { m.setEstado(corre ? 'correr' : 'andar'); fase += dt * v * (corre ? 1.9 : 3.4); if (fase > 1) { fase %= 1; pie = pie === 1 ? -1 : 1; S.pisa?.({ quien: 'gato', en: P, yaw: raiz.rotation.y + Math.PI, pie, fuerza: corre ? 0.7 : 0.45 }); S.sonido.ruido({ hz: 1300 + az() * 500, q: 1, dura: 0.035, fuerza: corre ? 0.012 : 0.006, en: P, eco: 0.3 }); } }
  function largo() { let t = 0, p = P; for (const q of rastro) { t += p.distanceTo(q); p = q; } return t + p.distanceTo(a.copy(cap.pos)); }
  /** Lo quita de la cara: a menos de un metro de los ojos, o en medio de lo que miras mientras avanzas, se hace a un lado; y no se mete en las paredes. */
  function fuera(dt, pasa = false) {
    const C = cap.cabeza || cap.pos, M = cap.mira, va = cap.vel.length(); b.set(P.x - C.x, P.y + 0.3 - C.y, P.z - C.z); const d = b.length() || 1e-3, de = b.dot(M) / d; let s = Math.max(0, 0.95 - d) * 7; if (de > 0.8 && va > 0.4 && d < 2.4) s = Math.max(s, (de - 0.8) * 5 * Math.min(1.5, va));
    if (s > 0) { if (de > 0) b.addScaledVector(M, -b.dot(M) * 0.85); if (b.lengthSq() < 1e-4) b.set(M.z, -0.3, -M.x); P.addScaledVector(b.normalize(), Math.min(s, 4) * dt); }
    b.set(P.x, P.y + 0.28, P.z); if (!pasa && S.saca?.(b, 0.2)) P.set(b.x, b.y - 0.28, b.z);
    b.set(P.x - C.x, P.y + 0.3 - C.y, P.z - C.z); if (b.length() < 0.46) { b.setLength(0.46); P.set(C.x + b.x, C.y + b.y - 0.3, C.z + b.z); }
  }
  /** Sin gravedad: viene por donde has pasado y luego nada a tu alrededor, a su aire. Nunca se te mete en la cara: si avanzas, se aparta de en medio; si te paras a mirarlo, te espera. */
  function nada(dt) {
    const c = cap.pos, M = cap.mira; ojo.copy(cap.cabeza || c); const y = Math.atan2(M.x, M.z), va = cap.vel.length(), u = rastro[rastro.length - 1]; if (!u || u.distanceToSquared(c) > 0.13) { rastro.push(c.clone()); if (rastro.length > 260) rastro.shift(); }
    fase += dt; lado = lado === null ? y : giroA(lado, y, sale(Math.min(1.6, va * 1.4), dt)); const L = largo(); if (!lejos && L > 3) { lejos = true; let i = 0, m = 1e9; rastro.forEach((r, k) => { const d = Math.hypot(r.x - P.x, r.y + 0.95 - P.y, r.z - P.z); if (d < m) { m = d; i = k; } }); rastro.splice(0, i); } else if (lejos && L < 1.8) lejos = false;
    if (lejos) { a.copy(rastro[0]); a.y += 0.95; if (a.distanceToSquared(P) < 0.12 && rastro.length > 1) { rastro.shift(); a.copy(rastro[0]); a.y += 0.95; } }
    else { while (rastro.length > 2 && L > 2.6 + P.distanceTo(rastro[0])) rastro.shift(); while (rastro.length > 9) rastro.shift(); const w = lado + Math.PI + Math.sin(fase * 0.23) * 2.2; a.set(c.x + Math.sin(w) * 1.2, c.y + 0.95 + Math.sin(fase * 0.6) * 0.16, c.z + Math.cos(w) * 1.2); }
    a.sub(P).multiplyScalar(lejos ? 3 : 0.9); const tope = lejos ? va + 1.6 : 1.5; if (a.length() > tope) a.setLength(tope); aire.lerp(a, sale(2.6, dt)); const x0 = P.x, y0 = P.y, z0 = P.z; P.addScaledVector(aire, dt); fuera(dt, atasco > 0.8);
    if (lejos) { atasco = atasco > 0.8 ? (atasco > 2.4 ? 0 : atasco + dt) : Math.hypot(P.x - x0, P.y - y0, P.z - z0) < 0.3 * dt ? atasco + dt : 0; } else atasco = 0;
    alturaS = P.y; m.setEstado('flotar'); f.sinSombra = true; const h = lejos && aire.length() > 0.8 ? Math.atan2(aire.x, aire.z) : Math.atan2(c.x - P.x, c.z - P.z); raiz.rotation.y = giroA(raiz.rotation.y, h, sale(lejos ? 3 : 1.4, dt)); cuna.rotation.set(Math.sin(fase * 0.4) * 0.3, 0, Math.sin(fase * 0.31) * 0.35); m.mirar(ojo);
  }
  function paso(dt) {
    f.visible = g.visible; if (!g.visible) return; let animado = false; const flota = cap.modo === 'flotar' && modo === 'sigue';
    if (vuelo) { const u = vuelo; u.t = Math.min(1, u.t + dt / u.s); P.lerpVectors(u.a, u.b, u.t); P.y += Math.sin(Math.PI * u.t) * u.alto; alturaS = P.y; raiz.rotation.y = giroA(raiz.rotation.y, Math.hypot(u.b.x - u.a.x, u.b.z - u.a.z) > 0.05 ? Math.atan2(u.b.x - u.a.x, u.b.z - u.a.z) : raiz.rotation.y, sale(12, dt)); cuna.rotation.x = lim(-(1 - 2 * u.t) * 0.5, -0.5, 0.5); f.suelo = suelo(P.x, P.y, P.z, 0.1, 3) ?? P.y; if (u.t >= 1) { vuelo = null; f.suelo = undefined; P.copy(u.b); alturaS = P.y; u.ok(); } m.update(dt, { velocidad: 0 }); return; }
    f.suelo = undefined;
    if (flota) { nada(dt); m.update(dt, { velocidad: 0, hablando: corto > 0 }); corto -= dt; return; }
    aire.set(0, 0, 0); lado = null; lejos = false;
    f.sinSombra = false; if (cuna.rotation.z) cuna.rotation.z *= 1 - sale(6, dt);
    if (modo === 've' && plan) {
      const q = plan.l[0], falta = hacia(q, plan.vel, dt); anda = true; if (!vuelo) pasea(dt, v > 1.6); animado = true; if (falta < 0.06) { plan.l.shift(); if (!plan.l.length) { const o = plan.ok; modo = 'quieto'; anda = false; plan = null; quietoT = 0; ocio = 'reposo'; m.setEstado('reposo'); v = 0; o(); } }
    } else if (modo === 'sigue') {
      const c = cap.pos, u = rastro[rastro.length - 1] || P; if (cap.enSuelo !== false && !cap.sentado && u.distanceToSquared(c) > 0.13) { rastro.push(c.clone()); if (rastro.length > 260) rastro.shift(); } const L = largo(), dir = Math.hypot(P.x - c.x, P.z - c.z) + Math.abs(P.y - c.y);
      if (anda ? L < 1.25 || (dir < 1.05 && L < 3) : L > 2.05 && dir > 1.3) { anda = !anda; if (!anda) { rastro.length = 0; quietoT = 0; idea = 0; ocio = 'reposo'; m.setEstado('reposo'); v = 0; } }
      if (anda) {
        while (rastro.length && Math.hypot(rastro[0].x - P.x, rastro[0].z - P.z) < 0.16) rastro.shift(); const q = rastro[0] || c, rap = Math.hypot(cap.vel.x, cap.vel.z), vel = lim((L - 0.75) * 1.7, 0.7, Math.max(3.2, rap * 1.12 + 0.7));
        if (L > 13 || dir > 13) { b.subVectors(P, S.camara.position); const lejos = b.length(); b.divideScalar(lejos || 1); if (b.dot(cap.mira) < 0.35 || lejos > 32) { let k = rastro.length - 1, t = 0; while (k > 0 && t < 2.8) { t += rastro[k].distanceTo(rastro[k - 1]); k--; } const d = rastro[Math.max(0, k)]; if (d) { P.copy(d); alturaS = suelo(d.x, d.y, d.z) ?? d.y; rastro.splice(0, k); } } }
        hacia(q, vel, dt); if (!vuelo) pasea(dt, v > 1.6 || (ocio === 'corre' && v > 1.2)); ocio = v > 1.6 ? 'corre' : 'anda'; animado = true;
      }
    }
    // la altura y la inclinación salen del suelo que hay bajo las patas
    P.y += (alturaS - P.y) * sale(Math.abs(alturaS - P.y) > 0.4 ? 30 : 15, dt); if ((deQue -= dt) <= 0 && modo !== 'salta') { deQue = anda ? 0.05 : 0.6; const s = Math.sin(raiz.rotation.y), k = Math.cos(raiz.rotation.y), d = suelo(P.x + s * 0.16, P.y, P.z + k * 0.16, 0.4, 0.6), t = suelo(P.x - s * 0.16, P.y, P.z - k * 0.16, 0.4, 0.6); g.cuesta = d !== null && t !== null ? lim(Math.atan2(t - d, 0.32), -0.62, 0.62) : 0; } cabeceo += ((g.cuesta || 0) - cabeceo) * sale(9, dt); cuna.rotation.x = cabeceo;
    if (!animado && modo !== 'salta') {
      // si el capitán se le echa encima, se aparta
      const dx = P.x - cap.pos.x, dz = P.z - cap.pos.z, d = Math.hypot(dx, dz); if (d < 0.5 && d > 0.01 && Math.abs(P.y - cap.pos.y) < 0.7 && modo === 'sigue') { const s = (0.52 - d) * sale(7, dt), nx = P.x + dx / d * s, nz = P.z + dz / d * s, n = suelo(nx, P.y, nz, 0.4, 0.5); if (n !== null && Math.abs(n - P.y) < 0.22) { P.x = nx; P.z = nz; alturaS = n; } }
      quietoT += dt; if (modo === 'sigue') { // se sienta, se lava, y si la cosa va para largo se hace un ovillo
        if (ocio === 'reposo' && quietoT > 2.4) { ocio = 'sentado'; m.setEstado('sentado'); idea = 7 + az() * 8; } else if (ocio === 'sentado' && (idea -= dt) <= 0) { if (quietoT > 34) { ocio = 'descanso'; m.setEstado('descanso'); } else { ocio = 'lava'; idea = 4.6 * (1 + (az() * 2 | 0)); m.setEstado('actividad', { variante: 'lavarse' }); } } else if (ocio === 'lava' && (idea -= dt) <= 0) { ocio = 'sentado'; m.setEstado('sentado'); idea = 8 + az() * 9; }
      }
    }
    // a dónde mira: a lo que le han dicho; si no, a lo que nadie ve, o a ti
    let o = null; if (mirada) o = mirada.isObject3D ? mirada.getWorldPosition(ojo) : ojo.copy(mirada); else if (!anda && ocio !== 'lava') { const t = (S.tiempo?.() ?? quietoT) % 9; if (g.interes && t < 6.2) o = ojo.set(g.interes.x, g.interes.y, g.interes.z); else if (t > 4.2) o = ojo.copy(S.camara.position); } m.mirar(o); corto -= dt; ronca -= dt; m.update(dt, { velocidad: v, hablando: corto > 0 });
  }
  if (mimos) S.usar({ id: 'gato', en: raiz, radio: 1.45, tol: 0.3, texto: 'Acariciar a Sputnik', cuando: () => g.visible && !anda && !vuelo && modo !== 'salta' && modo !== 've' && ronca <= 0, hacer() { if (ocio === 'lava') { ocio = 'sentado'; m.setEstado('sentado'); idea = 9; } g.ronronea(3); g.alAcariciar?.(); S.emitir('acariciar', {}); } });
  const tq = new THREE.Quaternion(); S.alTrasladar?.((T, antes) => {   // si iba cerca cambia de sitio con el capitán; si se había quedado atrás, aparece a su lado
    if (modo !== 'sigue') return; const giro = Math.atan2(T.elements[8], T.elements[10]); if (P.distanceTo(antes) < 5) { P.applyMatrix4(T); for (const r of rastro) r.applyMatrix4(T); raiz.rotation.y += giro; if (vuelo) { vuelo.a.applyMatrix4(T); vuelo.b.applyMatrix4(T); } alturaS = P.y; }
    else { rastro.length = 0; const c = cap.pos, y = Math.atan2(cap.mira.x, cap.mira.z) + Math.PI; P.set(c.x + Math.sin(y + 0.4) * 0.8, c.y, c.z + Math.cos(y + 0.4) * 0.8); alturaS = P.y; raiz.rotation.y = y + Math.PI; vuelo = null; } f.sonda = 0; void tq;
  });
  raiz.userData.centro = V(0, 0.28, 0); const suelta = S.cada(paso); return g;
}
