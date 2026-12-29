// Cómo rueda Errante por las dunas: gira con las ruedas, cabecea con la cuesta, deja sus dos surcos y hace tic-tic. El motor sabe llevar a una sonda en línea recta por un suelo llano; aquí no hay ninguno.
//   const m = crearMarcha(S, { sonda, alto, rodada });      m.x, m.z, m.ry (0 = +Z), m.v
//   m.en({ x, z, ry })      la deja ahí, sin más        await m.ve([{ x, z }, …], { v })   por esos puntos, sin pararse en ninguno      await m.encara({ x, z })   se vuelve hacia algo, aunque se mueva
//   m.lleva = (dt, m) => [velocidad, giro]     la lleva quien sea, en m/s y rad/s     m.lleva = null   se para sola
import { cerca } from './noche.js';

const tope = (x, a, b) => Math.min(b, Math.max(a, x)), vuelta = (a) => Math.atan2(Math.sin(a), Math.cos(a)), sale = (k, dt) => 1 - Math.exp(-k * dt), VIA = 0.265, RUEDA = 0.23, COLA = 0.27, GIRO = 2.4;

export function crearMarcha(S, { sonda, alto, rodada }) {
  const r = sonda.raiz, cap = S.capitan, son = S.sonido, az = S.azar('cómo rueda'), ruedas = r.children.filter((o) => o.name === 'rueda'), cola = r.children.find((o) => o.name === 'ruedecilla'); let pit = 0, rol = 0, surco = 0, tic = 0, ant = 0;
  const m = { x: r.position.x, z: r.position.z, ry: r.rotation.y, v: 0, w: 0, lleva: null, ruta: null, /** Lo que suena: la brújula cuando da vueltas (0), o el tic de cuando apunta a algo (1). */ apunta: 0, callada: false, metros: 0,
    /** Cuánto le falta por girar para mirar a un punto. */
    rumbo: (x, z) => vuelta(Math.atan2(x - m.x, z - m.z) - m.ry), lejos: (p) => Math.hypot(p.x - m.x, p.z - m.z),
    /** Velocidad y giro para ir hacia un punto: si le pilla de lado, primero se vuelve. */
    hacia(x, z, v) { const e = m.rumbo(x, z); return [v * tope(1.45 - Math.abs(e) * 1.15, 0, 1), tope(e * 3.4, -GIRO, GIRO)]; },
    en(p) { m.para(); m.x = p.x ?? m.x; m.z = p.z ?? m.z; m.ry = p.ry ?? m.ry; m.v = m.w = 0; rodada.corta(); pit = rol = 0; m.pone(1); return m; },
    para() { m.lleva = null; m.ruta = null; },
    ve(l, { v = 1.3, llega = 0.22 } = {}) {
      m.para(); const L = m.ruta = (Array.isArray(l) ? l : [l]).map((p) => ({ x: cerca(p.x, m.x), z: cerca(p.z, m.z) })); let i = 0;
      return new Promise((ok) => { m.lleva = () => { while (i < L.length - 1 && m.lejos(L[i]) < 0.75) i++; let falta = m.lejos(L[i]); for (let k = i + 1; k < L.length; k++) falta += Math.hypot(L[k].x - L[k - 1].x, L[k].z - L[k - 1].z); if (i === L.length - 1 && (falta < llega || (falta < 0.7 && Math.abs(m.rumbo(L[i].x, L[i].z)) > 1.5))) { m.para(); ok(); return [0, 0]; } return m.hacia(L[i].x, L[i].z, Math.min(v, Math.sqrt(3.0 * falta) * 0.9 + 0.12)); }; });
    },
    encara(p, { margen = 0.06 } = {}) { m.para(); return new Promise((ok) => { m.lleva = () => { const e = m.rumbo(cerca(p.x, m.x), cerca(p.z, m.z)); if (Math.abs(e) < margen && Math.abs(m.w) < 0.6) { m.para(); ok(); return [0, 0]; } return [0, tope(e * 3.0, -1.9, 1.9) + Math.sign(e) * 0.10]; }; }); },
    /** La pone sobre la arena, con las tres ruedas en el suelo. */
    pone(k = 1) { const s = Math.sin(m.ry), c = Math.cos(m.ry), a = alto(m.x + c * VIA, m.z - s * VIA), b = alto(m.x - c * VIA, m.z + s * VIA), y = (a + b) / 2; pit += (-Math.atan2(y - alto(m.x - s * COLA, m.z - c * COLA), COLA) - pit) * k; rol += (Math.atan2(a - b, 2 * VIA) - rol) * k; r.position.set(m.x, y - 0.010, m.z); r.rotation.set(tope(pit, -0.7, 0.7), m.ry, tope(rol, -0.6, 0.6)); },
  };
  const paso = (dt) => {
    if (!sonda.visible) return; const nx = cerca(m.x, cap.pos.x) - m.x, nz = cerca(m.z, cap.pos.z) - m.z; if (nx || nz) { m.x += nx; m.z += nz; if (m.ruta) for (const p of m.ruta) { p.x += nx; p.z += nz; } rodada.corta(); }
    const [vq, wq] = m.lleva ? m.lleva(dt, m) : [0, 0]; m.v += tope(vq - m.v, -4.2 * dt, 2.6 * dt); if (Math.abs(m.v) < 0.004 && !vq) m.v = 0; m.w += (wq - m.w) * sale(10, dt); const d = m.v * dt; m.ry += m.w * dt; m.x += Math.sin(m.ry) * d; m.z += Math.cos(m.ry) * d; m.metros += Math.abs(d);
    for (const q of ruedas) q.rotation.x += (d - Math.sign(q.position.x) * m.w * VIA * dt) / RUEDA; if (cola) cola.rotation.x += d / 0.07;
    m.pone(sale(13, dt)); const ac = (m.v - ant) / Math.max(dt, 1e-3); ant = m.v; r.rotation.x -= tope(ac * 0.012, -0.05, 0.05); if (d) rodada.paso(m.x, m.z, 0.8);
    // lo que se oye: la arena, que cruje poco, y la aguja
    const lejos = m.lejos(cap.pos); surco += Math.abs(d); if (surco > 0.30) { surco = 0; if (lejos < 26) son.ruido({ hz: 700 + 500 * az(), q: 0.6, dura: 0.11, fuerza: 0.022 + 0.012 * Math.min(3, m.v), en: r.position, alcance: 26 }); }
    if ((tic -= dt) < 0) { tic = m.apunta ? 0.46 : 0.19 + 0.16 * az(); if (!m.callada && lejos < 30) son.golpe({ tipo: 'metal', en: r.position, fuerza: m.apunta ? 0.055 : 0.026, hz: m.apunta ? 3.1 : 3.4 + 0.7 * az() }); }
  };
  sonda.figura.sinSombra = true; S.cada(paso); S.alTrasladar(() => paso(0.0001)); return m;
}
