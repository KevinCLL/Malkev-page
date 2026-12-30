// Cable de bombillas: se tira de él, flota o cuelga, y se engancha donde haga falta. Todos los tramos van en un solo dibujo.
import * as THREE from 'three';
import * as K from './kit.js';
const { min, max, abs, exp, hypot, floor, round, sin, cos, sqrt, PI } = Math;
const VERT = 'attribute vec4 aC; varying vec3 vN, vC, vP; varying float vE; void main(){ vN = mat3(modelMatrix)*normal; vC = aC.rgb; vE = aC.a; vec4 p = modelMatrix*vec4(position, 1.); vP = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }';
// vE dice qué es cada cosa: de 1 a 2, vidrio, de apagado a encendido; de 0 para abajo, lo que alumbra una bombilla a lo que tiene pegado, su casquillo y su trozo de cable (sin eso, a contraluz se la comían a bocados).
// El vidrio encendido va del blanco del medio al naranja del canto: con un solo tono, de cerca era un disco de papel. Apagado, oscuro por dentro y claro en el borde, con su brillo arriba: con luz de pared era un huevo.
const FRAG = glsl => `${glsl}
varying vec3 vN, vC, vP; varying float vE; uniform float uFuerza;
void main(){
  vec3 n = normalize(vN), v = normalize(cameraPosition - vP); float h = n.y*.5 + .5, b = max(dot(n, v), 0.); vec3 l = mix(uAmbSuelo, uAmbCielo, h)*.7 + luzViva(vP, n) + linterna(vP, n), c;
  if (vE > .5) { float r = 1. - b; c = l*vec3(.62, .58, .5)*(.3 + .7*r*sqrt(r)) + l*(1.6*pow(max(dot(n, normalize(v + vec3(0., 1.1, 0.))), 0.), 70.)); c += vC*mix(vec3(.3, .2, .1), vec3(1.7, 2., 2.9), b*sqrt(b))*((vE - 1.)*uFuerza); }
  else c = vC*(l + vec3(1., .76, .46)*(-vE*uFuerza*(.3 + 1.1*b*b)));
  gl_FragColor = vec4(min(c, vec3(40.)), 1.);
}`;
const lineal = c => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; };
const pasta = (S, fuerza) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG(S.glsl || ''), uniforms: { ...S.uniformes, uFuerza: { value: fuerza } }, toneMapped: false });
/** Una bombilla de radio `r`: el vidrio, su casquillo y cuánto le llega de ella a cada punto del casquillo. El cable pasa por el origen y cuelga hacia −Y; lo más gordo, a GORDO radios. */
const GORDO = 1.62, moldes = r => {
  const a = l => l.map(q => q.map(v => v * r)), molde = K.torno(a([[0, -2.72], [.42, -2.62], [.76, -2.36], [.96, -1.98], [1, -GORDO], [.92, -1.27], [.72, -.95], [.52, -.68], [.42, -.42]]), 18, { arista: 180 }), pie = K.torno(a([[.42, -.6], [.5, -.57], [.5, -.4], [.45, -.34], [.5, -.28], [.52, .02], [.4, .3], [0, .4]]), 12), y = pie.attributes.position;
  return { molde, pie, calor: Array.from({ length: y.count }, (_, v) => -.05 - .3 * K.topa(.3 - y.getY(v) / r)) };
};
/** Unas cuantas bombillas quietas, cada una en su matriz, en un solo dibujo con el `hilo` en el que van, alumbrado por ellas. Devuelve su malla; `malla.fuerza(v)` las aviva. */
export function ristra(S, sitios, { hilo = null, bombilla = .027, color = '#4a3f63', casquillo = '#c9a45c', luz = '#ffc98a', fuerza = 3.4, zona = '' } = {}) {
  const { molde, pie, calor } = moldes(bombilla), pos = [], nor = [], col = [], idx = [], p = new THREE.Vector3(), q = new THREE.Vector3(), focos = sitios.map(m => new THREE.Vector3(0, -GORDO * bombilla, 0).applyMatrix4(m));
  const mete = (g, m, c, alfa) => { const b = pos.length / 3, P = g.attributes.position, Q = g.attributes.normal, k = lineal(c); for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); q.fromBufferAttribute(Q, i); if (m) { p.applyMatrix4(m); q.transformDirection(m); } pos.push(p.x, p.y, p.z); nor.push(q.x, q.y, q.z); col.push(...k, alfa(i)); } for (const i of g.index.array) idx.push(b + i); };
  for (const m of sitios) { mete(molde, m, luz, () => 2); mete(pie, m, casquillo, i => calor[i]); }
  if (hilo) mete(hilo, null, color, () => { let s = 0; for (const f of focos) { const x = f.x - p.x, y = f.y - p.y, z = f.z - p.z, d = x * x + y * y + z * z; s += max(0, x * q.x + y * q.y + z * q.z) / sqrt(d) * bombilla * bombilla / d; } return -min(.6, s * .7); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); const malla = new THREE.Mesh(g, pasta(S, fuerza)); malla.fuerza = v => { malla.material.uniforms.uFuerza.value = fuerza * v; }; return S.propio(malla, { zona });
}
/** Una bombilla suelta, con el mismo vidrio que las del cable. */
export function vidrio(S, geo, { luz = '#ffc98a', fuerza = 3.4, zona = '' } = {}) { const n = geo.attributes.position.count, c = lineal(luz), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([...c, 2], i * 4); geo.setAttribute('aC', new THREE.BufferAttribute(a, 4)); return S.propio(new THREE.Mesh(geo, pasta(S, fuerza)), { zona }); }

/**
 * crearCable(S, { tramos, nudos, entre, primera, alReves, radio, color, luz, limita(p), zona }) →
 *   empieza(p)                 clava la punta de atrás del tramo que se va a tender
 *   mano(p | null, eje)        por dónde va la punta de delante; `eje`, hacia dónde sale el cable de lo que se lleva en la mano (unitario), para que no arranque torcido
 *   cuelga(p, medios, holgura, eje) la deja ahí, pasando por los ganchos `medios`, y prepara el tramo siguiente
 *   enciende(i, v, seg)        bombillas del tramo i; suelta() recoge el tramo que se llevaba
 *   paso(dt, g)                cada fotograma. tira: de 0 a 1, lo cerca que está de no dar más de sí
 * Se simula por nudos y se dibuja con una curva que pasa por ellos (`finos` anillos por nudo). `ojos`: a cuántos metros de la cámara lo aparta la cabeza de quien juega.
 * Las bombillas van a su distancia en el cable, una cada `entre` metros, y salen de una en una según se tira: del carrete que se lleva en la mano o, con `alReves`, del principio del tramo. `primera`: a cuánto está la primera de la otra punta.
 * `limita(p)` mete en su sitio un punto que se ha salido de la sala; vale para el cable y para las bombillas, que en el suelo se tumban.
 */
/** Cuánto a un lado va lo que se lleva en la mano: `x` metros, o menos si la pantalla es estrecha y se saldría. */
export const aUnLado = (cam, lejos, x) => min(x, lejos * Math.tan(cam.fov * Math.PI / 360) * cam.aspect * .74);
export function crearCable(S, { tramos = 5, nudos = 37, entre = .42, primera = .4, alReves = false, finos = 4, radio = .0085, lados = 7, ojos = .42, color = '#4a3f63', casquillo = '#c9a45c', luz = '#ffc98a', bombilla = .027, largoMax = 9, fuerza = 3.4, limita = null, zona = '' } = {}) {
  const N = nudos, NF = (N - 1) * finos + 1, nb = floor(largoMax * 1.02 / entre), { molde, pie, calor: CALOR } = moldes(bombilla), mV = molde.attributes.position.count, pV = pie.attributes.position.count, VB = mV + pV, VT = NF * lados + nb * VB;
  // pesos de la curva (y de su derivada) entre dos nudos. Pasa rozándolos: con tramos rectos, o clavada en cada uno, de cerca el cable hacía codos
  const pesos = (t, s = []) => { const u = t * t, w = u * t; s[0] = (1 - t) ** 3 / 6; s[1] = (3 * w - 6 * u + 4) / 6; s[2] = (-3 * w + 3 * u + 3 * t + 1) / 6; s[3] = w / 6; s[4] = -((1 - t) ** 2) / 2; s[5] = (3 * u - 4 * t) / 2; s[6] = (-3 * u + 2 * t + 1) / 2; s[7] = u / 2; return s; }, PESOS = Array.from({ length: finos + 1 }, (_, k) => pesos(k / finos)), suyos = [], guia = new Float32Array(N * 3);
  const total = tramos * VT, pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 4), idx = [], cCable = lineal(color), cLuz = lineal(luz), cPie = lineal(casquillo);
  const ALTO = GORDO * bombilla;
  // cuántas han salido ya, y dónde va cada una: su distancia al principio del tramo
  const cuantas = l => max(0, min(nb, floor((l - .1 - primera) / entre) + 1)), sitio = (l, j) => alReves ? l - primera - j * entre : primera + j * entre;
  for (let t = 0; t < tramos; t++) {
    const b = t * VT; for (let i = 0; i < NF; i++) for (let k = 0; k < lados; k++) { col.set([...cCable, 0], (b + i * lados + k) * 4); if (i < NF - 1) { const a = b + i * lados + k, c = b + i * lados + (k + 1) % lados; idx.push(a, c, a + lados, c, c + lados, a + lados); } }
    for (let j = 0; j < nb; j++) { const q = b + NF * lados + j * VB; for (let v = 0; v < mV; v++) col.set([...cLuz, 1], (q + v) * 4); for (let v = 0; v < pV; v++) col.set([...cPie, 0], (q + mV + v) * 4); for (const i of molde.index.array) idx.push(q + i); for (const i of pie.index.array) idx.push(q + mV + i); }
  }
  const geo = new THREE.BufferGeometry(), aP = new THREE.BufferAttribute(pos, 3), aN = new THREE.BufferAttribute(nor, 3), aC = new THREE.BufferAttribute(col, 4); for (const a of [aP, aN, aC]) a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('position', aP); geo.setAttribute('normal', aN); geo.setAttribute('aC', aC); geo.setIndex(idx); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
  const malla = new THREE.Mesh(geo, pasta(S, fuerza)); malla.frustumCulled = false; S.propio(malla, { zona });
  const L = Array.from({ length: tramos }, () => ({ p: new Float32Array(N * 3), q: new Float32Array(N * 3), fijos: [], largo: .3, vivo: false, puesto: false, quieto: 0, v: 0, a: 0, s: .5, pinta: 2, tinta: 0, vistas: nb })), m1 = molde.attributes, m2 = pie.attributes;
  const A = new THREE.Vector3(), B = new THREE.Vector3(), T = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4(), EJE = new THREE.Vector3(), D = new THREE.Vector3(), Q = new THREE.Vector3(); let n = 0, mano = null, recto = false, tira = 0;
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
  /** Solo se sube el tramo que se mueve, y de él, hasta la última bombilla que ha salido. */
  const sube = (i, ...l) => { const t = L[i], m = cuantas(t.largo), n = t.vivo ? NF * lados + max(m, t.vistas) * VB : VT; for (const a of l) { const q = a.itemSize, r = a.updateRanges.find(r => r.start === i * VT * q); if (r) r.count = max(r.count, n * q); else a.addUpdateRange(i * VT * q, n * q); a.needsUpdate = true; } };
  let cx, cy, cz;
  /** El punto de la curva y hacia dónde va (T), entre el nudo i y el siguiente. */
  function curva(i, w) {
    const p = guia, b = i * 3, c0 = b + 3; let tx = 0, ty = 0, tz = 0;
    for (let c = 0; c < 3; c++) { const v1 = p[b + c], v2 = p[c0 + c], v0 = i ? p[b - 3 + c] : 2 * v1 - v2, v3 = i < N - 2 ? p[c0 + 3 + c] : 2 * v2 - v1, v = w[0] * v0 + w[1] * v1 + w[2] * v2 + w[3] * v3, dv = w[4] * v0 + w[5] * v1 + w[6] * v2 + w[7] * v3; if (c === 0) { cx = v; tx = dv; } else if (c === 1) { cy = v; ty = dv; } else { cz = v; tz = dv; } }
    T.set(tx, ty, tz); if (T.lengthSq() < 1e-10) T.set(0, 0, 1); T.normalize();
  }
  function teje(t, base, g) {
    const p = guia, l = t.largo, d = l / (N - 1), m = cuantas(l); p.set(t.p); X.set(1, 0, 0); let k = 0;
    // por los ganchos sí pasa: se tira de su punto lo justo
    for (const f of t.fijos) if (f.i && f.i < N - 1) for (let k = f.i * 3, e = k + 3; k < e; k++) p[k] += (2 * t.p[k] - t.p[k - 3] - t.p[k + 3]) / 4 * f.k;
    for (let r = 0; r < NF; r++) {
      const i = min(N - 2, floor(r / finos)); curva(i, PESOS[r - i * finos]);
      X.addScaledVector(T, -X.dot(T)); if (X.lengthSq() < 1e-6) X.set(T.y, T.z, T.x).addScaledVector(T, -(T.y * T.x + T.z * T.y + T.x * T.z)); X.normalize(); Y.crossVectors(T, X);
      for (let k = 0; k < lados; k++) { const u = PI * 2 * k / lados, c = cos(u), s = sin(u), o = (base + r * lados + k) * 3, nx = X.x * c + Y.x * s, ny = X.y * c + Y.y * s, nz = X.z * c + Y.z * s; nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz; pos[o] = cx + nx * radio; pos[o + 1] = cy + ny * radio; pos[o + 2] = cz + nz * radio; }
      // las bombillas de este trozo, en el orden en que vienen
      for (; k < m; k++) { const j = alReves ? m - 1 - k : k, u = sitio(l, j) / d; if (u * finos > r + .5) break; cuelgaUna(j, max(0, min(N - 1.001, u)), base, g); }
    }
    // y las que se han vuelto a meter, encogidas en la punta
    for (let o = (base + NF * lados + m * VB) * 3, e = (base + NF * lados + max(m, t.vistas) * VB) * 3; o < e; o += 3) { pos[o] = cx; pos[o + 1] = cy; pos[o + 2] = cz; }
  }
  function cuelgaUna(j, u, base, g) {
    const i = floor(u), an = j * (PI + .5); curva(i, pesos(u - i, suyos)); const x = cx, y = cy, z = cz, v = abs(T.y), k = min(1, g / .4);
    // hacia dónde va: sin peso, a un lado y al otro del cable, y girando un poco; con peso cuelga a plomo, y donde el cable también cae a plomo se abre hacia su lado, para no quedar todas detrás de su casquillo
    Q.copy(X).multiplyScalar(cos(an)).addScaledVector(Y, sin(an)); Q.addScaledVector(T, -Q.dot(T)).normalize(); D.copy(Q);
    if (k > 0) { const q = min(v, .5); B.set(0, -1, 0).addScaledVector(T, T.y).addScaledVector(Q, .4 * v ** 4).normalize().multiplyScalar(sqrt(1 - q * q)).addScaledVector(T, T.y > 0 ? -q : q); D.lerp(B, k).normalize(); }
    // y si por ahí hay suelo o pared, se tumba
    if (limita) { A.set(x, y, z).addScaledVector(D, ALTO); B.copy(A); limita(A); if (A.distanceToSquared(B) > 1e-7) { A.x -= x; A.y -= y; A.z -= z; const falta = ALTO * ALTO - A.lengthSq(); if (falta > 0) { B.set(-T.z, 0, T.x); if (B.lengthSq() < .01) B.copy(Q); A.addScaledVector(B.normalize(), (j % 2 ? 1 : -1) * sqrt(falta)); } if (A.lengthSq() > 1e-6) D.copy(A).normalize(); } }
    B.copy(D).negate(); Z.crossVectors(T, B); if (Z.lengthSq() < 1e-4) Z.copy(X); Z.addScaledVector(B, -Z.dot(B)).normalize(); D.crossVectors(B, Z); M.makeBasis(D, B, Z); const e = M.elements;
    let o = (base + NF * lados + j * VB) * 3; for (const m of [m1, m2]) { const P = m.position.array, Q = m.normal.array; for (let v = 0; v < P.length; v += 3, o += 3) { pos[o] = x + e[0] * P[v] + e[4] * P[v + 1] + e[8] * P[v + 2]; pos[o + 1] = y + e[1] * P[v] + e[5] * P[v + 1] + e[9] * P[v + 2]; pos[o + 2] = z + e[2] * P[v] + e[6] * P[v + 1] + e[10] * P[v + 2]; nor[o] = e[0] * Q[v] + e[4] * Q[v + 1] + e[8] * Q[v + 2]; nor[o + 1] = e[1] * Q[v] + e[5] * Q[v + 1] + e[9] * Q[v + 2]; nor[o + 2] = e[2] * Q[v] + e[6] * Q[v + 1] + e[10] * Q[v + 2]; } }
  }
  /** Cuánto alumbra cada una: la corriente viene del principio del tramo, y a medias no llega entera a la punta. Con la suya, cada una alumbra su casquillo y el cable de al lado. */
  function tinta(t, i) {
    const l = t.largo, m = cuantas(l), b = i * VT, d = l / (NF - 1), va = j => K.topa(t.v * 2.44 - sitio(l, j) / l * 1.44);
    for (let j = 0; j < m; j++) { const v = va(j), o = (b + NF * lados + j * VB) * 4 + 3; for (let q = 0; q < mV; q++) col[o + q * 4] = 1 + v; for (let q = 0; q < pV; q++) col[o + (mV + q) * 4] = v * CALOR[q]; }
    for (let r = 0; r < NF; r++) { const s = r * d, q = m ? max(0, min(m - 1, round((alReves ? l - s - primera : s - primera) / entre))) : 0, e = m ? (s - sitio(l, q)) / .03 : 0, v = m ? -.5 * va(q) / (1 + e * e) : 0; for (let k = 0; k < lados; k++) col[(b + r * lados + k) * 4 + 3] = v; }
    t.tinta = l;
  }
  const cable = {
    malla, tramos: L, largoMax, get n() { return n; }, get tira() { return tira; }, get lleva() { return !!mano; }, get lleno() { return n >= tramos; },
    empieza(p) { const t = L[n]; if (!t) return; for (let i = 0; i < N; i++) pone(t, i, p); t.fijos = [{ i: 0, p: p.clone(), k: 1, r: 1 }]; t.largo = .3; t.vivo = true; t.quieto = 0; },
    mano(p, eje = null) { if (p && L[n]) { if (!mano) { mano = new THREE.Vector3(); } mano.copy(p); recto = !!eje; if (eje) EJE.copy(eje); } else mano = null; },
    cuelga(p, medios = [], holgura = 1.08, eje = null) {
      const t = L[n]; if (!t) return -1; const pts = [t.fijos[0].p, ...medios, p]; let l = 0; const d = [0]; for (let i = 1; i < pts.length; i++) { l += pts[i].distanceTo(pts[i - 1]); d.push(l); } t.fijos = pts.map((q, i) => ({ i: round((l ? d[i] / l : min(i, 1)) * (N - 1)), p: q.clone(), k: i ? 0 : 1, r: i === pts.length - 1 ? 6 : 1.5, eje: i === pts.length - 1 ? eje : null })); t.meta = l * holgura; t.puesto = true; mano = null; n++; if (L[n]) cable.empieza(p); return n - 1;
    },
    /** Lo deja puesto de golpe, al volver a entrar. */
    pon(p, medios, holgura, eje) { const i = cable.cuelga(p, medios, holgura, eje), t = L[i]; if (!t) return -1; const f = t.fijos; for (let k = 0; k < f.length; k++) { f[k].k = 1; if (k) for (let j = f[k - 1].i; j <= f[k].i; j++) pone(t, j, A.lerpVectors(f[k - 1].p, f[k].p, (j - f[k - 1].i) / max(1, f[k].i - f[k - 1].i))); } t.largo = t.meta; return i; },
    suelta() { mano = null; const t = L[n]; if (t) { t.meta = .3; } },
    /** Recoge del tramo k en adelante: desaparecen, y el siguiente que se tienda será el k. */
    corta(k = 0) { mano = null; for (let i = k; i < tramos; i++) { const t = L[i]; t.vivo = t.puesto = false; t.fijos = []; t.meta = null; t.v = t.a = 0; t.quieto = 0; pos.fill(0, i * VT * 3, (i + 1) * VT * 3); sube(i, aP, aN); } n = min(n, k); },
    /** Cómo está ahora el tramo i, y volver a dejarlo así como el siguiente: para cambiar de sala sin que el cable caiga otra vez. */
    copia(i) { const t = L[i]; return { p: t.p.slice(), q: t.q.slice(), fijos: t.fijos, largo: t.largo, meta: t.meta }; },
    /** Sigue tirando de un tramo copiado, movido por la matriz T: el que se lleva en la mano, al cruzar de una sala a otra. */
    sigue(o, T, v = .55) { const t = L[n]; if (!t || !o.fijos.length) return; for (const k of ['p', 'q']) for (let i = 0; i < N * 3; i += 3) { A.set(o[k][i], o[k][i + 1], o[k][i + 2]).applyMatrix4(T); t[k][i] = A.x; t[k][i + 1] = A.y; t[k][i + 2] = A.z; } t.fijos = [{ i: 0, p: o.fijos[0].p.clone().applyMatrix4(T), k: 1, r: 1 }]; t.largo = o.largo; t.meta = o.meta; t.vivo = true; t.puesto = false; t.quieto = 0; t.v = t.a = v; t.pinta = 2; },
    pega(o, v = 1) { const t = L[n]; if (!t) return -1; t.p.set(o.p); t.q.set(o.p); t.fijos = o.fijos.map(f => ({ ...f, k: 1 })); t.largo = o.largo; t.meta = o.meta; t.vivo = t.puesto = true; t.quieto = 0; t.v = t.a = v; t.pinta = 2; mano = null; n++; return n - 1; },
    enciende(i, v, s = .5) { const t = L[i]; if (t) { t.a = v; t.s = s; if (s <= 0) t.v = v, t.pinta = 2; } },
    /** Por dónde va el tramo i, a esa parte de su largo (de 0 a 1). */
    donde(i, f, sal) { const t = L[i], k = round(f * (N - 1)) * 3; return sal.set(t.p[k], t.p[k + 1], t.p[k + 2]); },
    paso(dt, g) {
      if (dt <= 0) return; dt = min(dt, 1 / 24); tira = 0;
      L.forEach((t, i) => {
        if (!t.vivo) return; if (i === n && mano) { const d = A.copy(t.fijos[0].p).distanceTo(mano); tira = d / largoMax; t.meta = min(largoMax * 1.02, d * 1.1 + .35); t.quieto = 0; } if (t.meta != null) { const v = (t.meta - t.largo) * (1 - exp(-dt * 5)); t.largo += v; if (abs(v) > 1e-4) t.quieto = 0; } if (abs((t.g ?? 0) - g) > .01) { t.g = g; t.quieto = 0; }
        if (t.quieto >= 2.5 && ojos && S.camara && cerca(t, ojos - .02)) t.quieto = 0; if (t.quieto < 2.5) { simula(t, dt, g); teje(t, i * VT, g); sube(i, aP, aN); t.vistas = cuantas(t.largo); }
        if (t.v !== t.a || t.pinta > 0 || abs(t.largo - t.tinta) > .003) { t.v = t.s <= 0 ? t.a : t.a > t.v ? min(t.a, t.v + dt / t.s) : max(t.a, t.v - dt / t.s); t.pinta--; tinta(t, i); sube(i, aC); }
      });
    },
  };
  return cable;
}
