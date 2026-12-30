// vistas.js · La hora del cometa y las cinco vistas. Quien se para, ve correr el cielo; y en los cinco sitios que ella marcó, el cielo corre hasta la hora buena y se queda allí.
import * as THREE from 'three';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), suave = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); }, TAU = Math.PI * 2, grados = g => g * Math.PI / 180;
/** Cuánto falta para una hora, siempre hacia delante. Pasarse un poco es haber llegado. */
export const falta = (de, a) => { const f = (((a - de) % TAU) + TAU) % TAU; return f > TAU - 0.4 ? 0 : f; };

/** Las cinco: [id, desde qué punto, metros de más, hacia dónde se señala, la hora buena (null, todas)]. */
export const SITIOS = [['halo', 'campo3', [-9, 5, 12], [-10, 40, -160], grados(24)], ['charca', 'charca', [0.5, 0, -8.0], [10, 0, 60], grados(127)], ['cresta', 'cresta', [0, 0, 0], [-20, 40, -330], grados(174)], ['cola', 'punta', [0, 0, 0], [6, -47, -313], grados(187.5)], ['alba', 'alba', [0, 0, 0], [100, -110, -56], null]];

/** De cada una: `on`, que se puede ver ahora; `pintada`, que el corro sigue rayado en el suelo aunque ya no toque; `hecha`, que ya se ha visto; `ritmo`, lo más deprisa que corre el cielo hasta su hora (radianes por segundo). */
export function crearVistas(S, { andares, giro, puntos, suelo, cielo, espejo, malkevnia, geiseres }) {
  const m = suelo.suelo.uniforms, U = cielo.uniformes, a = V3(), b = V3(), p0 = V3(), p1 = V3(), cerca = 2.3;
  const lista = SITIOS.map(([id, de, d, mira, fase]) => ({ id, en: puntos[de].clone().add(V3(...d)), mira: V3(...mira), fase })).map(v => { andares.posa(v.en); const up = andares.verticalEn(v.en); return { ...v, up, dir: v.mira.clone().sub(v.en).addScaledVector(up, -v.mira.clone().sub(v.en).dot(up)).normalize(), k: 0, visto: 0, hecha: false, on: false, pintada: false, brillo: 0 }; });
  const V = { lista, actual: null, libre: false, de: id => lista.find(v => v.id === id), pon(id, si = true) { const v = V.de(id); v.on = si; return v; }, apaga() { for (const v of lista) v.on = false; }, prisa: 1, pase: 0 };
  let t = 0, pase = -1, giros = 0; const seg = 46;
  /** La charca, ya sin escarcha: como se queda cuando se ha mirado. */
  V.aclara = () => { const p = V.de('charca').en; m.uClaro.value.set(p.x, p.y, p.z, 26); };
  /** La Malkevnia cruza por delante de la cresta, de izquierda a derecha: viene por dentro de la sombra, con las luces puestas, y sale al sol. */
  V.pasa = () => { pase = 0; const v = V.de('cresta'), lado = b.crossVectors(v.dir, v.up).normalize(), c = v.en.clone().addScaledVector(v.dir, 122).addScaledVector(v.up, 20); p0.copy(c).addScaledVector(lado, -165).addScaledVector(v.up, -9); p1.copy(c).addScaledVector(lado, 165).addScaledVector(v.up, 38); };
  V.paso = dt => {
    t += dt; const P = S.capitan.pos, quieto = andares.quieto; let v = null, dm = 1e9, cercana = null; for (const x of lista) { const d = x.en.distanceTo(P), ve = x.on ? 1 : x.pintada ? 0.6 : 0; if (ve && d < dm) { dm = d; cercana = x; } if (x.on && d < cerca && andares.libre) v = x; x.brillo += (ve - x.brillo) * (1 - Math.exp(-dt * 1.5)); }
    if (v && quieto <= 0.35) v = null; if (v !== V.actual) { V.actual = v; if (v) S.emitir('vista', { id: v.id, paso: 'empieza' }); }
    for (const x of lista) { if (x === v) { const f = x.fase == null ? 0 : falta(giro.fase, x.fase); x.k = Math.min(1, x.k + dt / 3.2); if (f < 0.02 && x.k >= 1) { x.visto += dt; if (!x.hecha) { x.hecha = true; S.emitir('vista', { id: x.id, paso: 'sale' }); } } } else { x.k = Math.max(0, x.k - dt / 2); if (x.k <= 0 && V.libre) { x.hecha = false; x.visto = 0; } } }
    // la hora: despacio andando, deprisa parado, y en una marca hasta donde toca
    let w = giro.vel; if (v) { if (v.fase == null) w = v.k < 1 ? giro.vel : grados(11); else { const f = falta(giro.fase, v.fase); w = Math.min(v.ritmo || 0.40, f * 0.95) * suave(0.1, 0.9, v.k) + (f > 0.004 ? 0.004 : 0); } } else { w += grados(5) * suave(2.5, 7, quieto) * V.prisa; if (giro.tope != null) w = Math.min(w, Math.max(0, giro.tope - giro.fase) * 0.7); }
    giro.v += (w - giro.v) * (1 - Math.exp(-dt * (w < giro.v ? 3.5 : 1.3))); giro.fase += giro.v * dt;
    // la marca más cercana, rayada en el suelo
    if (cercana || m.uMarca.value.w > 0) { if (cercana) { m.uMarca.value.set(cercana.en.x, cercana.en.y, cercana.en.z, cercana.brillo); m.uMarcaD.value.set(cercana.dir.x, cercana.dir.y, cercana.dir.z, cercana.k); m.uMarcaB.value = cercana.doble || 0; } else m.uMarca.value.w = Math.max(0, m.uMarca.value.w - dt); }
    // lo suyo de cada vista
    const ve = id => { const x = V.de(id); return x === v && x.hecha ? 1 : 0; }, va = (o, k, meta, vel) => { o[k] += (meta - o[k]) * (1 - Math.exp(-dt * vel)); };
    va(U.uHalo, 'value', ve('halo'), 0.8); va(U.uSombra, 'value', ve('cola') ? 0.97 : 0.35, 0.7); va(U.uCola, 'value', ve('cola') ? 1.7 : ve('charca') || ve('alba') ? 1.3 : 1, 0.6); geiseres.polvo.x += ((ve('halo') ? 1 : 0.4) - geiseres.polvo.x) * (1 - Math.exp(-dt));
    const c = m.uClaro.value, ch = V.de('charca'); if (v === ch) { if (c.w <= 0) { const d = -a.subVectors(P, ch.en).dot(ch.up); a.copy(P).addScaledVector(ch.up, d); c.set(a.x, a.y, a.z, 0.01); } c.w = Math.min(26, c.w + dt * (0.6 + c.w * 0.28)); } else if (c.w > 0 && c.w < 25) c.w = Math.max(0, c.w - dt * 1.5);
    if (ve('cresta') && pase < 0 && V.de('cresta').visto < 0.2) V.pasa(); if (pase >= 0) { pase += dt; const k = pase / seg; if (k >= 1) { pase = -1; malkevnia.visible = false; } else { malkevnia.visible = true; const q = k + 0.08 * Math.sin(k * Math.PI * 2) / Math.PI; a.lerpVectors(p0, p1, q); const up = V.de('cresta').up, h = 10 * Math.sin(q * Math.PI); a.addScaledVector(up, -h); b.subVectors(p1, p0).normalize().addScaledVector(up, -Math.cos(q * Math.PI) * 0.09).normalize(); malkevnia.pon(a, b, V.de('cresta').up); } } V.pase = pase < 0 ? 0 : pase / seg;
  };
  Object.defineProperty(V, 'pasando', { get: () => pase >= 0 }); return V;
}
