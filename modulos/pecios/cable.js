// Cable de bombillas: se tira de él, flota o cuelga, y se engancha donde haga falta. Todos los tramos van en un solo dibujo.
import * as THREE from 'three';
import * as K from './kit.js';
const { min, max, abs, exp, hypot, floor, round } = Math;
const VERT = 'attribute vec4 aC; varying vec3 vN, vC, vP; varying float vE; void main(){ vN = mat3(modelMatrix)*normal; vC = aC.rgb; vE = aC.a; vec4 p = modelMatrix*vec4(position, 1.); vP = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }';
// el vidrio encendido va del blanco del medio al naranja del canto: con un solo tono, de cerca era un disco de papel
const FRAG = glsl => `${glsl}
varying vec3 vN, vC, vP; varying float vE; uniform float uFuerza;
void main(){ vec3 n = normalize(vN); float h = n.y*.5 + .5; vec3 l = mix(uAmbSuelo, uAmbCielo, h)*.7 + luzViva(vP, n) + linterna(vP, n); float b = max(dot(n, normalize(cameraPosition - vP)), 0.); gl_FragColor = vec4(min(vC*l + vC*mix(vec3(.3, .2, .1), vec3(1.7, 2., 2.9), b*sqrt(b))*(vE*uFuerza), vec3(40.)), 1.); }`;
const lineal = c => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; };
const pasta = (S, fuerza) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG(S.glsl || ''), uniforms: { ...S.uniformes, uFuerza: { value: fuerza } }, toneMapped: false });
/** Una bombilla suelta, con el mismo vidrio que las del cable. */
export function vidrio(S, geo, { luz = '#ffc98a', fuerza = 3.4, zona = '' } = {}) { const n = geo.attributes.position.count, c = lineal(luz), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([...c, 1], i * 4); geo.setAttribute('aC', new THREE.BufferAttribute(a, 4)); return S.propio(new THREE.Mesh(geo, pasta(S, fuerza)), { zona }); }

/**
 * crearCable(S, { tramos, nudos, cada, radio, color, luz, limita(p, i), zona }) →
 *   empieza(p)                 clava la punta de atrás del tramo que se va a tender
 *   mano(p | null, eje)        por dónde va la punta de delante; `eje`, hacia dónde sale el cable de lo que se lleva en la mano (unitario), para que no arranque torcido
 *   cuelga(p, medios, holgura, eje) la deja ahí, pasando por los ganchos `medios`, y prepara el tramo siguiente
 *   enciende(i, v, seg)        bombillas del tramo i; suelta() recoge el tramo que se llevaba
 *   paso(dt, g)                cada fotograma. tira: de 0 a 1, lo cerca que está de no dar más de sí
 * Se simula por nudos y se dibuja con una curva que pasa por ellos (`finos` anillos por nudo). `ojos`: a cuántos metros de la cámara lo aparta la cabeza de quien juega.
 */
/** Cuánto a un lado va lo que se lleva en la mano: `x` metros, o menos si la pantalla es estrecha y se saldría. */
export const aUnLado = (cam, lejos, x) => min(x, lejos * Math.tan(cam.fov * Math.PI / 360) * cam.aspect * .74);
export function crearCable(S, { tramos = 5, nudos = 37, cada = 3, finos = 4, radio = .0085, lados = 7, ojos = .42, color = '#4a3f63', casquillo = '#6e5236', luz = '#ffc98a', bombilla = .027, largoMax = 9, fuerza = 3.4, limita = null, zona = '' } = {}) {
  const N = nudos, NF = (N - 1) * finos + 1, nb = floor((N - 2) / cada), aB = l => l.map(q => q.map(v => v * bombilla)), molde = K.torno(aB([[0, -2.72], [.42, -2.62], [.76, -2.36], [.96, -1.98], [1, -1.62], [.92, -1.27], [.72, -.95], [.52, -.68], [.42, -.42]]), 18, { arista: 180 }), pie = K.torno(aB([[.36, -.8], [.54, -.76], [.58, .22], [.44, .42], [0, .46]]), 9), mV = molde.attributes.position.count, pV = pie.attributes.position.count, VB = mV + pV, VT = NF * lados + nb * VB;
  // pesos de la curva (y de su derivada) entre dos nudos. Pasa rozándolos: con tramos rectos, o clavada en cada uno, de cerca el cable hacía codos
  const PESOS = Array.from({ length: finos + 1 }, (_, k) => { const t = k / finos, u = t * t, w = u * t; return [(1 - t) ** 3 / 6, (3 * w - 6 * u + 4) / 6, (-3 * w + 3 * u + 3 * t + 1) / 6, w / 6, -((1 - t) ** 2) / 2, (3 * u - 4 * t) / 2, (-3 * u + 2 * t + 1) / 2, u / 2]; }), guia = new Float32Array(N * 3);
  const total = tramos * VT, pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 4), idx = [], cCable = lineal(color), cLuz = lineal(luz), cPie = lineal(casquillo);
  for (let t = 0; t < tramos; t++) {
    const b = t * VT; for (let i = 0; i < NF; i++) for (let k = 0; k < lados; k++) { col.set([...cCable, 0], (b + i * lados + k) * 4); if (i < NF - 1) { const a = b + i * lados + k, c = b + i * lados + (k + 1) % lados; idx.push(a, c, a + lados, c, c + lados, a + lados); } }
    for (let j = 0; j < nb; j++) { const q = b + NF * lados + j * VB; for (let v = 0; v < mV; v++) col.set([...cLuz, 0], (q + v) * 4); for (let v = 0; v < pV; v++) col.set([...cPie, 0], (q + mV + v) * 4); for (const i of molde.index.array) idx.push(q + i); for (const i of pie.index.array) idx.push(q + mV + i); }
  }
  const geo = new THREE.BufferGeometry(), aP = new THREE.BufferAttribute(pos, 3), aN = new THREE.BufferAttribute(nor, 3), aC = new THREE.BufferAttribute(col, 4); for (const a of [aP, aN, aC]) a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('position', aP); geo.setAttribute('normal', aN); geo.setAttribute('aC', aC); geo.setIndex(idx); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
  const malla = new THREE.Mesh(geo, pasta(S, fuerza)); malla.frustumCulled = false; S.propio(malla, { zona });
  const L = Array.from({ length: tramos }, () => ({ p: new Float32Array(N * 3), q: new Float32Array(N * 3), fijos: [], largo: .3, vivo: false, puesto: false, quieto: 0, v: 0, a: 0, s: .5, pinta: 2 })), m1 = molde.attributes, m2 = pie.attributes;
  const A = new THREE.Vector3(), B = new THREE.Vector3(), T = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4(), EJE = new THREE.Vector3(); let n = 0, mano = null, recto = false, tira = 0;
  const pone = (t, i, p) => { t.p[i * 3] = t.q[i * 3] = p.x; t.p[i * 3 + 1] = t.q[i * 3 + 1] = p.y; t.p[i * 3 + 2] = t.q[i * 3 + 2] = p.z; };
  /** Los nudos de junto a una punta, en fila con el eje por el que sale: unos nueve centímetros, o el primero. */
  function endereza(p, d, o, e, f) { for (let m = 1; m < N - 2 && (m === 1 || m * d < .09); m++) { const k = (N - 1 - m) * 3, l = m === 1 ? min(d, .16) : m * d; p[k] += (o.x + e.x * l - p[k]) * f; p[k + 1] += (o.y + e.y * l - p[k + 1]) * f; p[k + 2] += (o.z + e.z * l - p[k + 2]) * f; } }
  const cerca = (t, r) => { const o = S.camara.position, p = t.p; for (let k = 3; k < N * 3 - 6; k += 3) if (hypot(p[k] - o.x, p[k + 1] - o.y, p[k + 2] - o.z) < r) return true; return false; };
  /** La cabeza de quien juega empuja el cable, sin darle velocidad: una bombilla a un palmo de los ojos lo tapaba todo. */
  function aparta({ p, q }, dt) { const o = S.camara.position, f = 1 - exp(-dt * 22); for (let k = 3; k < N * 3 - 6; k += 3) { const x = p[k] - o.x, y = p[k + 1] - o.y, z = p[k + 2] - o.z, l = hypot(x, y, z); if (l >= ojos || l < 1e-4) continue; const s = (ojos - l) / l * f; p[k] += x * s; p[k + 1] += y * s; p[k + 2] += z * s; q[k] += x * s; q[k + 1] += y * s; q[k + 2] += z * s; } }
  function simula(t, dt, g) {
    const { p, q } = t, d = t.largo / (N - 1), am = exp(-dt * (g > .02 ? 1.6 : 1.1)), gy = -g * 9.81 * dt * dt; let mueve = 0;
    for (let i = 0; i < N; i++) { const k = i * 3; for (let c = 0; c < 3; c++) { const x = p[k + c], v = (x - q[k + c]) * am; q[k + c] = x; p[k + c] = x + v + (c === 1 ? gy : 0); mueve = max(mueve, abs(v)); } }
    for (let it = 0; it < 14; it++) {
      for (const f of t.fijos) { const k = f.i * 3; f.k = min(1, f.k + dt / 14 * f.r); const e = f.k * f.k * (3 - 2 * f.k); for (let c = 0; c < 3; c++) p[k + c] += (f.p.getComponent(c) - p[k + c]) * e; if (f.eje && f.i === N - 1) endereza(p, d, f.p, f.eje, .5 * e); }
      if (t === L[n] && mano) { const k = (N - 1) * 3; p[k] = mano.x; p[k + 1] = mano.y; p[k + 2] = mano.z; if (recto) endereza(p, d, mano, EJE, .5); }
      for (let i = 0; i < N - 1; i++) { const a = i * 3, b = a + 3, x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], l = hypot(x, y, z) || 1e-6; if (l <= d && g < .02) continue; const s = (l - d) / l * .5; p[a] += x * s; p[a + 1] += y * s; p[a + 2] += z * s; p[b] -= x * s; p[b + 1] -= y * s; p[b + 2] -= z * s; }
    }
    // algo de tiesura junto a la mano: sin ella, todo el doblez caía en un nudo y el cable hacía un pico
    if (t === L[n] && mano && recto) for (let v = 0; v < 2; v++) for (let i = N - 3; i > N - 12 && i > 0; i--) { const k = i * 3, w = .3 * (i - N + 12) / 9; for (let c = 0; c < 3; c++) p[k + c] += ((p[k - 3 + c] + p[k + 3 + c]) / 2 - p[k + c]) * w; }
    if (ojos && S.camara) aparta(t, dt);
    if (limita) for (let i = 1; i < N - 1; i++) { A.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); limita(A, i); p[i * 3] = A.x; p[i * 3 + 1] = A.y; p[i * 3 + 2] = A.z; }
    t.quieto = mueve < 2e-4 ? t.quieto + dt : 0;
  }
  /** Solo se sube el tramo que se mueve. */
  const sube = i => { for (const a of [aP, aN]) { if (!a.updateRanges.some(r => r.start === i * VT * 3)) a.addUpdateRange(i * VT * 3, VT * 3); a.needsUpdate = true; } };
  function teje(t, base, g) {
    const p = guia; p.set(t.p); X.set(1, 0, 0);
    // por los ganchos sí pasa: se tira de su punto lo justo
    for (const f of t.fijos) if (f.i && f.i < N - 1) for (let k = f.i * 3, e = k + 3; k < e; k++) p[k] += (2 * t.p[k] - t.p[k - 3] - t.p[k + 3]) / 4 * f.k;
    for (let r = 0; r < NF; r++) {
      const i = min(N - 2, floor(r / finos)), w = PESOS[r - i * finos], b = i * 3, c0 = b + 3; let cx = 0, cy = 0, cz = 0, tx = 0, ty = 0, tz = 0;
      for (let c = 0; c < 3; c++) { const v1 = p[b + c], v2 = p[c0 + c], v0 = i ? p[b - 3 + c] : 2 * v1 - v2, v3 = i < N - 2 ? p[c0 + 3 + c] : 2 * v2 - v1, v = w[0] * v0 + w[1] * v1 + w[2] * v2 + w[3] * v3, dv = w[4] * v0 + w[5] * v1 + w[6] * v2 + w[7] * v3; if (c === 0) { cx = v; tx = dv; } else if (c === 1) { cy = v; ty = dv; } else { cz = v; tz = dv; } }
      T.set(tx, ty, tz); if (T.lengthSq() < 1e-10) T.set(0, 0, 1); T.normalize(); X.addScaledVector(T, -X.dot(T)); if (X.lengthSq() < 1e-6) X.set(T.y, T.z, T.x).addScaledVector(T, -(T.y * T.x + T.z * T.y + T.x * T.z)); X.normalize(); Y.crossVectors(T, X);
      for (let k = 0; k < lados; k++) { const u = Math.PI * 2 * k / lados, c = Math.cos(u), s = Math.sin(u), o = (base + r * lados + k) * 3, nx = X.x * c + Y.x * s, ny = X.y * c + Y.y * s, nz = X.z * c + Y.z * s; nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz; pos[o] = cx + nx * radio; pos[o + 1] = cy + ny * radio; pos[o + 2] = cz + nz * radio; }
      if (r % finos) continue; const nudo = r / finos, j = round((nudo - 1) / cada); if (nudo % cada !== 1 || j < 0 || j >= nb) continue;
      // la bombilla cuelga del cable: con gravedad, hacia abajo; sin ella, hacia donde le pille
      if (g > .02) B.set(0, 1, 0); else B.copy(X).multiplyScalar(j % 2 ? 1 : -1).addScaledVector(Y, (j * 7 % 5) / 2.5 - 1); B.addScaledVector(T, -B.dot(T)); if (B.lengthSq() < 1e-4) B.copy(X); B.normalize(); Z.crossVectors(T, B); M.makeBasis(T, B, Z); const e = M.elements, x = cx, y = cy, z = cz;
      let o = (base + NF * lados + j * VB) * 3; for (const m of [m1, m2]) { const P = m.position.array, Q = m.normal.array; for (let v = 0; v < P.length; v += 3, o += 3) { pos[o] = x + e[0] * P[v] + e[4] * P[v + 1] + e[8] * P[v + 2]; pos[o + 1] = y + e[1] * P[v] + e[5] * P[v + 1] + e[9] * P[v + 2]; pos[o + 2] = z + e[2] * P[v] + e[6] * P[v + 1] + e[10] * P[v + 2]; nor[o] = e[0] * Q[v] + e[4] * Q[v + 1] + e[8] * Q[v + 2]; nor[o + 1] = e[1] * Q[v] + e[5] * Q[v + 1] + e[9] * Q[v + 2]; nor[o + 2] = e[2] * Q[v] + e[6] * Q[v + 1] + e[10] * Q[v + 2]; } }
    }
  }
  const cable = {
    malla, tramos: L, largoMax, get n() { return n; }, get tira() { return tira; }, get lleva() { return !!mano; }, get lleno() { return n >= tramos; },
    empieza(p) { const t = L[n]; if (!t) return; for (let i = 0; i < N; i++) pone(t, i, p); t.fijos = [{ i: 0, p: p.clone(), k: 1, r: 1 }]; t.largo = .3; t.vivo = true; t.quieto = 0; },
    mano(p, eje = null) { if (p && L[n]) { if (!mano) { mano = new THREE.Vector3(); } mano.copy(p); recto = !!eje; if (eje) EJE.copy(eje); } else mano = null; },
    cuelga(p, medios = [], holgura = 1.08, eje = null) {
      const t = L[n]; if (!t) return -1; const pts = [t.fijos[0].p, ...medios, p]; let l = 0; const d = [0]; for (let i = 1; i < pts.length; i++) { l += pts[i].distanceTo(pts[i - 1]); d.push(l); } t.fijos = pts.map((q, i) => ({ i: round(d[i] / l * (N - 1)), p: q.clone(), k: i ? 0 : 1, r: i === pts.length - 1 ? 6 : 1.5, eje: i === pts.length - 1 ? eje : null })); t.meta = l * holgura; t.puesto = true; mano = null; n++; if (L[n]) cable.empieza(p); return n - 1;
    },
    /** Lo deja puesto de golpe, al volver a entrar. */
    pon(p, medios, holgura, eje) { const i = cable.cuelga(p, medios, holgura, eje), t = L[i]; if (!t) return -1; const f = t.fijos; for (let k = 0; k < f.length; k++) { f[k].k = 1; if (k) for (let j = f[k - 1].i; j <= f[k].i; j++) pone(t, j, A.lerpVectors(f[k - 1].p, f[k].p, (j - f[k - 1].i) / max(1, f[k].i - f[k - 1].i))); } t.largo = t.meta; return i; },
    suelta() { mano = null; const t = L[n]; if (t) { t.meta = .3; } },
    /** Recoge del tramo k en adelante: desaparecen, y el siguiente que se tienda será el k. */
    corta(k = 0) { mano = null; for (let i = k; i < tramos; i++) { const t = L[i]; t.vivo = t.puesto = false; t.fijos = []; t.meta = null; t.v = t.a = 0; t.quieto = 0; pos.fill(0, i * VT * 3, (i + 1) * VT * 3); sube(i); } n = min(n, k); },
    /** Cómo está ahora el tramo i, y volver a dejarlo así como el siguiente: para cambiar de sala sin que el cable caiga otra vez. */
    copia(i) { const t = L[i]; return { p: t.p.slice(), q: t.q.slice(), fijos: t.fijos, largo: t.largo, meta: t.meta }; },
    /** Sigue tirando de un tramo copiado, movido por la matriz T: el que se lleva en la mano, al cruzar de una sala a otra. */
    sigue(o, T, v = .55) { const t = L[n]; if (!t || !o.fijos.length) return; for (const k of ['p', 'q']) for (let i = 0; i < N * 3; i += 3) { A.set(o[k][i], o[k][i + 1], o[k][i + 2]).applyMatrix4(T); t[k][i] = A.x; t[k][i + 1] = A.y; t[k][i + 2] = A.z; } t.fijos = [{ i: 0, p: o.fijos[0].p.clone().applyMatrix4(T), k: 1, r: 1 }]; t.largo = o.largo; t.meta = o.meta; t.vivo = true; t.puesto = false; t.quieto = 0; t.v = t.a = v; t.pinta = 2; },
    pega(o, v = 1) { const t = L[n]; if (!t) return -1; t.p.set(o.p); t.q.set(o.p); t.fijos = o.fijos.map(f => ({ ...f, k: 1 })); t.largo = o.largo; t.meta = o.meta; t.vivo = t.puesto = true; t.quieto = 0; t.v = t.a = v; t.pinta = 2; mano = null; n++; return n - 1; },
    enciende(i, v, s = .5) { const t = L[i]; if (t) { t.a = v; t.s = s; if (s <= 0) t.v = v, t.pinta = 2; } },
    /** Dónde está ahora la bombilla j del tramo i. */
    donde(i, j, sal) { const t = L[i], k = min(N - 1, 1 + j * cada) * 3; return sal.set(t.p[k], t.p[k + 1], t.p[k + 2]); }, bombillas: nb,
    paso(dt, g) {
      if (dt <= 0) return; dt = min(dt, 1 / 24); let tinte = false; tira = 0;
      L.forEach((t, i) => {
        if (!t.vivo) return; if (i === n && mano) { const d = A.copy(t.fijos[0].p).distanceTo(mano); tira = d / largoMax; t.meta = min(largoMax * 1.02, d * 1.1 + .35); t.quieto = 0; } if (t.meta != null) { const v = (t.meta - t.largo) * (1 - exp(-dt * 5)); t.largo += v; if (abs(v) > 1e-4) t.quieto = 0; } if (abs((t.g ?? 0) - g) > .01) { t.g = g; t.quieto = 0; }
        if (t.quieto >= 2.5 && ojos && S.camara && cerca(t, ojos - .02)) t.quieto = 0; if (t.quieto < 2.5) { simula(t, dt, g); teje(t, i * VT, g); sube(i); }
        if (t.v !== t.a || t.pinta > 0) { t.v = t.s <= 0 ? t.a : t.a > t.v ? min(t.a, t.v + dt / t.s) : max(t.a, t.v - dt / t.s); t.pinta--; const b = i * VT + NF * lados; for (let j = 0; j < nb; j++) { const v = K.topa(t.v * (1 + nb * .12) - j * .12); for (let q = 0; q < mV; q++) col[(b + j * VB + q) * 4 + 3] = v; } tinte = true; }
      });
      if (tinte) aC.needsUpdate = true;
    },
  };
  return cable;
}
