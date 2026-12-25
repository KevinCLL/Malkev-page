
/* ------------------------------------------------------------------------------------------------
   Ojo de buey: una ventana falsa con parallax real. Calcula el rayo desde la cámara hasta cada píxel del
   cristal y lo prolonga hacia fuera: estrellas lejanas por dirección, capas de estrellas cercanas que pasan
   (más rápido cuanto más cerca) y, de vez en cuando, un planeta que cruza despacio. No necesita un hueco
   en la pared ni casillas de ventana.
   Los bucles empiezan en uCero, que siempre vale 0: el compilador de Windows (Direct3D) copia el ruido en cada vuelta de los bucles
   que sabe contar, y así tardaba casi un segundo solo con este sombreador. Con esto y los ruidos pedidos en bucle, menos de un tercio.
   ------------------------------------------------------------------------------------------------ */
const OJO_VERT = /* glsl */`
varying vec3 vWorld;
varying vec2 vLocal;
void main() {
  vLocal = position.xy;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const OJO_FRAG = /* glsl */`
uniform int uCero;
uniform float uTime, uRadius, uBright, uSpeed;
uniform vec3 uCenter, uRight, uUp, uNormal, uFlow, uTint;
uniform vec3 uPlanetDir, uPlanetCol, uSun;
uniform float uPlanetR, uPlanetVis, uRing;
varying vec3 vWorld;
varying vec2 vLocal;

float h21(vec2 p) { p = fract(p * vec2(234.34, 435.345)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
vec2 h22(vec2 p) { float n = h21(p); return vec2(n, h21(p + n * 17.17)); }
float h31(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = uCero; i < 4; i++) { s += a * vnoise(p); p *= 2.03; a *= 0.5; } return s; }
vec3 starCol(float t) { return mix(vec3(1.0, 0.8, 0.66), vec3(0.74, 0.82, 1.0), t); }

float pix;      // radianes por píxel: ninguna estrella baja de un píxel, así no parpadean al moverse
float galaxia(vec3 d) { return dot(d, uUp) * 0.9 - dot(d, uRight) * 0.44 + 0.03; }

vec3 farStars(vec3 d) {
  vec3 a = abs(d); vec2 uv;
  if (a.x > a.y && a.x > a.z) uv = d.yz / a.x + vec2(sign(d.x) * 7.0, 0.0);
  else if (a.y > a.z) uv = d.xz / a.y + vec2(0.0, sign(d.y) * 7.0);
  else uv = d.xy / a.z + vec2(sign(d.z) * 13.0, 3.0);
  float via = galaxia(d), denso = exp(-via * via * 9.0);
  vec3 col = vec3(0.0);
  for (int k = uCero; k < 3; k++) {
    float dens = k == 0 ? 40.0 : (k == 1 ? 105.0 : 210.0), corte = k == 0 ? 0.88 : (k == 1 ? mix(0.94, 0.86, denso) : mix(0.985, 0.86, denso));
    vec2 g = uv * dens; vec2 id = floor(g); vec2 f = fract(g) - 0.5;
    float n = h21(id + float(k) * 31.7);
    if (n > corte) {
      float w = max(k == 0 ? 0.05 : 0.075, pix * dens * 0.8), r = length(f - (h22(id) - 0.5) * 0.86), m = fract(n * 113.7);
      float b = k == 0 ? 0.25 + 2.3 * m * m * m : (k == 1 ? 0.12 + 0.6 * m * m : 0.05 + 0.2 * m);
      col += starCol(fract(n * 57.3)) * b * (0.84 + 0.16 * sin(uTime * (0.8 + m * 2.0) + n * 40.0)) * (1.0 - smoothstep(0.0, w, r));
    }
  }
  return col;
}
// Vía Láctea con sus vetas de polvo, un velo magenta y otro verdeazulado; el resto, negro de verdad
vec3 nebula(vec3 d) {
  float via = galaxia(d); vec3 c = vec3(0.0020, 0.0013, 0.0068);
#ifdef NEBULOSA
  vec3 q = d * 2.2 + vec3(3.1, 7.7, uTime * 0.0012);
  float n = 0.0, m = 0.0, w = 0.0; for (int k = uCero; k < 3; k++) { float s = fbm(k == 0 ? q : k == 1 ? q * 2.1 + n * 1.6 + 5.0 : q * 1.9 + 21.0); if (k == 0) n = s; else if (k == 1) m = s; else w = s; }
  float banda = exp(-via * via * 11.0), polvo = smoothstep(0.42, 0.64, w) * exp(-via * via * 46.0);
  c += banda * (0.12 + 1.25 * m * m) * mix(vec3(0.085, 0.03, 0.14), vec3(0.036, 0.052, 0.15), n) * (1.0 - 0.82 * polvo);
  c += pow(smoothstep(0.47, 0.84, n), 1.6) * vec3(0.20, 0.018, 0.15) * (0.3 + banda);
  c += pow(smoothstep(0.50, 0.86, m), 1.4) * vec3(0.006, 0.075, 0.105) * (0.4 + 0.6 * banda);
#else
  c += exp(-via * via * 11.0) * vec3(0.026, 0.012, 0.05);
#endif
  return c;
}
// Estrellas cercanas: un punto que deja una estela fina hacia atrás. Van en capas y pasan más rápido cuanto más cerca
vec3 nearStars(vec3 ro, vec3 rd, float dn) {
  vec3 col = vec3(0.0);
  vec2 flow = vec2(dot(uFlow, uRight), dot(uFlow, uUp)), fl = normalize(flow + vec2(1e-5, 0.0)), fn = vec2(-fl.y, fl.x);
  for (int i = uCero; i < CAPAS; i++) {
    float fi = float(i), depth = 7.0 * pow(1.85, fi), t = depth / dn, cell = depth * 0.2;
    vec3 P = ro + rd * t - uCenter;
    vec2 uv = vec2(dot(P, uRight), dot(P, uUp)), g = vec2((dot(uv, fl) - uTime * uSpeed) / (cell * 1.6), dot(uv, fn) / cell + fi * 3.7), id = floor(g), q = fract(g) - 0.5;
    float n = h21(id + fi * 13.1);
    if (n > 0.7) {
      float m = fract(n * 91.7), ancho = max(0.0075, pix * t / cell * 0.8), cola = clamp(uSpeed * (0.25 + 0.3 * m) / cell, 0.02, 0.5);
      q -= (h22(id + 3.7) - 0.5) * vec2(0.26, 0.8); q.x *= 1.6;
      float largo = q.x > 0.0 ? 1.0 - smoothstep(0.0, ancho, q.x) : pow(clamp(1.0 + q.x / cola, 0.0, 1.0), 2.4) * 0.6;
      float halo = exp(-dot(q, q) / (ancho * ancho * 3.0));
      col += starCol(fract(n * 53.3)) * (0.35 + 1.5 * m * m) / (1.0 + fi * 0.3) * (largo * (1.0 - smoothstep(0.0, ancho, abs(q.y))) + halo * 0.8);
    }
  }
  return col;
}
vec3 planeta(vec3 d, inout float occl) {
  if (uPlanetVis <= 0.001) return vec3(0.0);
  float c = dot(d, uPlanetDir);
  if (c < cos(uPlanetR * 2.6)) return vec3(0.0);
  vec3 t1 = normalize(cross(uPlanetDir, vec3(0.0, 1.0, 0.0))), t2 = cross(t1, uPlanetDir);
  vec2 p = vec2(dot(d, t1), dot(d, t2)) / sin(uPlanetR);
  float l = length(p);
  vec3 col = vec3(0.0);
  vec3 L = normalize(vec3(dot(uSun, t1), dot(uSun, t2), -dot(uSun, uPlanetDir)));
  // anillo (detrás y delante del disco)
  float ringMask = 0.0; vec3 ringCol = vec3(0.0);
  if (uRing > 0.5) {
    vec2 pr = vec2(p.x * 0.96 + p.y * 0.28, (p.y * 0.96 - p.x * 0.28) * 4.2);
    float rl = length(pr);
    ringMask = smoothstep(1.35, 1.45, rl) * (1.0 - smoothstep(2.1, 2.25, rl)) * (0.55 + 0.45 * sin(rl * 22.0));
    ringCol = mix(uPlanetCol, vec3(1.0, 0.86, 0.72), 0.35) * ringMask * 0.26;
    bool delante = pr.y < 0.0;
    if (!delante || l > 1.0) col += ringCol;
  }
  if (l < 1.0) {
    vec3 n = vec3(p, sqrt(1.0 - l * l));
    float diff = clamp(dot(n, L), 0.0, 1.0);
    float ondas = 0.0, grano = 0.0; for (int k = uCero; k < 2; k++) { float s = fbm(k == 0 ? n * vec3(2.4, 7.0, 2.4) + 2.0 : n * 9.0); if (k == 0) ondas = s; else grano = s; }
    float bands = 0.5 + 0.5 * sin(n.y * 17.0 + ondas * 6.0);
    vec3 surf = mix(uPlanetCol * uPlanetCol * 0.42, uPlanetCol * 0.95, bands * 0.75 + 0.25 * grano);
    col = surf * (0.006 + diff * 0.62) + uPlanetCol * pow(1.0 - n.z, 3.0) * diff * 0.4;
    if (uRing > 0.5) { vec2 pr = vec2(p.x * 0.96 + p.y * 0.28, (p.y * 0.96 - p.x * 0.28) * 4.2); if (pr.y < 0.0) col += ringCol; }
    occl = 1.0 - smoothstep(0.96, 1.0, l);
  }
  col += uPlanetCol * 0.12 * (1.0 - smoothstep(1.0, 1.16, l)) * step(1.0, l) * (0.3 + 0.7 * clamp(dot(normalize(vec3(p, 0.2)), L), 0.0, 1.0));
  return col * uPlanetVis;
}
void main() {
  vec3 rd = normalize(vWorld - cameraPosition); pix = max(length(dFdx(rd)), length(dFdy(rd)));
  float dn = max(dot(rd, -uNormal), 0.06);
  float occl = 0.0;
  vec3 pl = planeta(rd, occl);
  vec3 col = (nebula(rd) + farStars(rd)) * (1.0 - occl * uPlanetVis) + pl;
  col += nearStars(vWorld, rd, dn);
  float rr = length(vLocal) / uRadius;
  col *= mix(0.4, 1.0, 1.0 - smoothstep(0.7, 1.0, rr)) * uBright;
  float fres = pow(1.0 - clamp(dot(-rd, uNormal), 0.0, 1.0), 4.0);
  col += uTint * (0.004 + 0.2 * fres);
  col += vec3(0.8, 0.74, 1.0) * (1.0 - smoothstep(0.0, 0.09, abs((vLocal.x * 0.7 + vLocal.y * 0.7) / uRadius - 0.52))) * 0.011;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/* ------------------------------------------------------------------------------------------------
   Manta con física ligera: rejilla de partículas (Verlet) con restricciones de distancia, colisión con
   el colchón, la almohada, las paredes y (mientras duermes) con tu cuerpo. Se duerme sola cuando para.
   ------------------------------------------------------------------------------------------------ */
class Manta {
  constructor(o) {
    const { nx, nz, x0, x1, z0, z1, y } = o;
    Object.assign(this, { nx, nz, iter: o.iter || 6, colchon: o.colchon, almohada: o.almohada, paredZ: o.paredZ, paredX: o.paredX, paredX1: o.paredX1 ?? 1e9 });
    const N = nx * nz; this.N = N;
    this.p = new Float32Array(N * 3); this.q = new Float32Array(N * 3);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = (j * nx + i) * 3; this.p[k] = lerp(x0, x1, i / (nx - 1)); this.p[k + 1] = y; this.p[k + 2] = lerp(z0, z1, j / (nz - 1));
    }
    this.q.set(this.p);
    const A = [], L = [], S = [], id = (i, j) => j * nx + i, p = this.p;
    const add = (a, b, s) => { A.push(a, b); L.push(Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2])); S.push(s); };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      if (i < nx - 1) add(id(i, j), id(i + 1, j), 1);
      if (j < nz - 1) add(id(i, j), id(i, j + 1), 1);
      if (i < nx - 1 && j < nz - 1) { add(id(i, j), id(i + 1, j + 1), 0.7); add(id(i + 1, j), id(i, j + 1), 0.7); }
      if (i < nx - 2) add(id(i, j), id(i + 2, j), 0.16);
      if (j < nz - 2) add(id(i, j), id(i, j + 2), 0.16);
    }
    // un poco más de tela que de cama: al posarse salen arrugas naturales
    if (o.holgura) { const h = o.holgura, q = o.R || Math.random; for (let c = 0; c < L.length; c++) L[c] *= h; for (let k = 0; k < N; k++) p[k * 3 + 1] += (q() - 0.35) * 0.07 + 0.035 * Math.sin(p[k * 3] * 7 + p[k * 3 + 2] * 4.3); this.q.set(p); }
    // Los hilos vecinos comparten nudo, y en fila cada cuenta tendría que esperar a la anterior: se ordenan por tandas que no se pisan
    const tanda = (c) => { const a = A[c * 2], b = A[c * 2 + 1], i = a % nx, j = (a - i) / nx, dx = (b % nx) - i, dz = Math.floor(b / nx) - j, par = !dx ? (dz === 2 ? j >> 1 : j) : dx === 2 ? i >> 1 : i; return (dz ? (dx ? (dx < 0 ? 6 : 4) : dz === 1 ? 2 : 10) : dx === 1 ? 0 : 8) + (par & 1); };
    const tandas = Array.from({ length: 12 }, () => []); for (let c = 0; c < L.length; c++) tandas[tanda(c)].push(c); const orden = tandas.flat(), M = orden.length;
    this.ca = new Int32Array(M * 2); this.cl = new Float32Array(M); this.cs = new Float32Array(M); for (let k = 0; k < M; k++) { const c = orden[k]; this.ca[k * 2] = A[c * 2] * 3; this.ca[k * 2 + 1] = A[c * 2 + 1] * 3; this.cl[k] = L[c]; this.cs[k] = S[c]; }
    const geo = new THREE.BufferGeometry();
    const pos = new THREE.BufferAttribute(this.p, 3); pos.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('position', pos);
    const uv = new Float32Array(N * 2); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { uv[(j * nx + i) * 2] = i / (nx - 1); uv[(j * nx + i) * 2 + 1] = j / (nz - 1); }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const idx = []; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = id(i, j), b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1); idx.push(a, c, b, b, c, d); }
    geo.setIndex(idx); this.idx = geo.index.array; geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.geo = geo; this.pinta();
    this.mesh = new THREE.Mesh(geo, o.material); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.receiveShadow = true;
    this.dormida = false; this.quieta = 0; this.cuerpo = null; this.reposo = null; this.tras = 0; this.impulsos = [];
  }
  // Coloca la tela ya caída a partir de la caída guardada (ver POSO). Devuelve false si no es la de esta manta.
  posar(txt) {
    if (!txt) return false; const [caja, b64] = txt.split('|'), [n, ...c] = caja.split(',').map(Number); if (n !== this.N) return false;
    const t = atob(b64); for (let i = 0; i < n * 3; i++) { const k = i % 3; this.p[i] = c[k] + (t.charCodeAt(i * 2) | (t.charCodeAt(i * 2 + 1) << 8)) * c[k + 3]; }
    this.pinta(); return true;
  }
  // El resultado de la caída, para guardarlo: número de vértices, esquina y paso de cada eje, y las posiciones en 16 bits
  poso() {
    const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; this.p.forEach((v, i) => { const k = i % 3; a[k] = Math.min(a[k], v); b[k] = Math.max(b[k], v); }); const s = a.map((v, k) => (b[k] - v) / 65535);
    let t = ''; this.p.forEach((v, i) => { const k = i % 3, q = Math.round((v - a[k]) / s[k]); t += String.fromCharCode(q & 255, q >> 8); }); return [this.N, ...a, ...s].join(',') + '|' + btoa(t);
  }
  // Guarda cómo ha quedado posada: tras una sacudida o una siesta vuelve sola a este sitio
  fijarReposo() { this.reposo = this.p.slice(); this.q.set(this.p); this.dormida = true; }
  despertar() { this.dormida = false; this.quieta = 0; this.tras = 0; }
  empujar(x, z, radio, vx, vy, vz, ruido = 0, R = Math.random) {
    this.impulsos.push([x, z, radio, vx, vy, vz, ruido, R]); this.despertar();
  }
  paso(dt) {
    if (this.dormida) return false;
    if (!this.cuerpo && this.reposo && this.tras > 190) return this.asentar();
    const { p, q, N } = this, g = -9.81 * dt * dt, damp = 0.982;
    for (let k = 0; k < N; k++) {
      const i = k * 3, vx = (p[i] - q[i]) * damp, vy = (p[i + 1] - q[i + 1]) * damp, vz = (p[i + 2] - q[i + 2]) * damp;
      q[i] = p[i]; q[i + 1] = p[i + 1]; q[i + 2] = p[i + 2];
      p[i] += vx; p[i + 1] += vy + g; p[i + 2] += vz;
    }
    for (const [x, z, r, vx, vy, vz, ruido, R] of this.impulsos) {
      for (let k = 0; k < N; k++) {
        const i = k * 3, d = Math.hypot(p[i] - x, p[i + 2] - z); if (d > r) continue;
        const f = (1 - d / r) * dt, n = ruido ? (R() - 0.5) * ruido : 0;
        q[i] -= (vx + n) * f; q[i + 1] -= (vy + Math.abs(n)) * f; q[i + 2] -= (vz + n * 0.7) * f;
      }
    }
    this.impulsos.length = 0;
    if (this.cuerpo) this.tras = 0;
    else if (this.reposo && ++this.tras > 50) { const t = smooth((this.tras - 50) / 90) * 0.06, o = this.reposo; for (let i = 0; i < N * 3; i++) { const d = (o[i] - p[i]) * t; p[i] += d; q[i] += d * 0.9; } }
    for (let it = 0; it < this.iter; it++) { this.restricciones(); if (it & 1 || it === this.iter - 1) this.colisiones(); }
    let mov = 0;
    for (let i = 0; i < N * 3; i += 3) { const d = (p[i] - q[i]) ** 2 + (p[i + 1] - q[i + 1]) ** 2 + (p[i + 2] - q[i + 2]) ** 2; if (d > mov) mov = d; }
    if (!this.reposo && mov < 4e-10) { if (++this.quieta > 45) this.dormida = true; } else this.quieta = 0;
    return true;
  }
  // Manda la tela a la tarjeta gráfica, con sus normales. Una vez por fotograma, aunque la física haya dado varios pasos
  pinta() {
    const { p, idx, geo } = this, n = geo.attributes.normal.array; n.fill(0);
    for (let c = 0, l = idx.length; c < l; c += 3) {
      const a = idx[c] * 3, b = idx[c + 1] * 3, d = idx[c + 2] * 3, x = p[b], y = p[b + 1], z = p[b + 2];
      const ux = p[d] - x, uy = p[d + 1] - y, uz = p[d + 2] - z, vx = p[a] - x, vy = p[a + 1] - y, vz = p[a + 2] - z;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      n[a] += nx; n[a + 1] += ny; n[a + 2] += nz; n[b] += nx; n[b + 1] += ny; n[b + 2] += nz; n[d] += nx; n[d + 1] += ny; n[d + 2] += nz;
    }
    for (let i = 0, l = n.length; i < l; i += 3) { const m = 1 / (Math.sqrt(n[i] * n[i] + n[i + 1] * n[i + 1] + n[i + 2] * n[i + 2]) || 1); n[i] *= m; n[i + 1] *= m; n[i + 2] *= m; }
    geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
  }
  // último tramo: se acomoda despacio en su sitio, sin física, y se duerme (así no gasta nada mientras nadie la toca)
  asentar() {
    const { p, q, N, reposo: o } = this; let lejos = 0;
    for (let i = 0; i < N * 3; i++) { const d = o[i] - p[i]; p[i] += d * 0.09; if (Math.abs(d) > lejos) lejos = Math.abs(d); }
    if (lejos < 0.0006) { p.set(o); this.dormida = true; }
    q.set(p); return true;
  }
  restricciones() {
    const { p, ca, cl, cs } = this;
    for (let c = 0, n = cl.length; c < n; c++) {
      const a = ca[c * 2], b = ca[c * 2 + 1];
      const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2];
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
      let k = (d - cl[c]) / d * 0.5 * cs[c];
      if (d < cl[c]) k *= 0.35;   // la tela se comprime fácil y estira poco
      p[a] += dx * k; p[a + 1] += dy * k; p[a + 2] += dz * k;
      p[b] -= dx * k; p[b + 1] -= dy * k; p[b + 2] -= dz * k;
    }
  }
  colisiones() {
    const { p, q, N, colchon: B, almohada: P, cuerpo: C } = this, th = 0.014;
    for (let k = 0; k < N; k++) {
      const i = k * 3; let x = p[i], y = p[i + 1], z = p[i + 2];
      if (y < 0.006) { y = 0.006; q[i] = lerp(q[i], x, 0.5); q[i + 2] = lerp(q[i + 2], z, 0.5); }
      if (z < this.paredZ + 0.012) z = this.paredZ + 0.012;
      if (x < this.paredX + 0.012) x = this.paredX + 0.012; else if (x > this.paredX1) x = this.paredX1;
      if (x > B.x0 - th && x < B.x1 + th && z > B.z0 - th && z < B.z1 + th && y < B.y1 + th) {
        const dTop = B.y1 + th - y, dX0 = x - (B.x0 - th), dX1 = B.x1 + th - x, dZ0 = z - (B.z0 - th), dZ1 = B.z1 + th - z;
        const m = Math.min(dTop, dX0, dX1, dZ0, dZ1);
        if (m === dTop) { y = B.y1 + th; const mx = x - q[i], mz = z - q[i + 2]; if (mx * mx + mz * mz < 2.6e-6) { x = q[i]; z = q[i + 2]; } else { q[i] = lerp(q[i], x, 0.55); q[i + 2] = lerp(q[i + 2], z, 0.55); } }   // roce estático: el peso que cuelga no se la lleva
        else if (m === dX0) x = B.x0 - th; else if (m === dX1) x = B.x1 + th; else if (m === dZ0) z = B.z0 - th; else z = B.z1 + th;
      }
      if (P) {
        const ux = (x - P.cx) / P.rx, uy = (y - P.cy) / P.ry, uz = (z - P.cz) / P.rz, l2 = ux * ux + uy * uy + uz * uz;
        if (l2 < 1.1) { const s = 1.05 / (Math.sqrt(l2) || 1); x = P.cx + ux * s * P.rx; y = P.cy + uy * s * P.ry; z = P.cz + uz * s * P.rz; }
      }
      if (C) {
        const abx = C.bx - C.ax, aby = C.by - C.ay, abz = C.bz - C.az;
        const t = clamp(((x - C.ax) * abx + (y - C.ay) * aby + (z - C.az) * abz) / (abx * abx + aby * aby + abz * abz));
        const cx = C.ax + abx * t, cy = C.ay + aby * t, cz = C.az + abz * t, dx = x - cx, dy = y - cy, dz = z - cz, d = Math.hypot(dx, dy, dz) || 1e-6, R = C.r + th;
        if (d < R) { const s = R / d; x = cx + dx * s; y = cy + dy * s; z = cz + dz * s; q[i] = lerp(q[i], x, 0.4); q[i + 2] = lerp(q[i + 2], z, 0.4); }
      }
      p[i] = x; p[i + 1] = y; p[i + 2] = z;
    }
  }
}

/* ------------------------------------------------------------------------------------------------
   Sueño: capa 2D a pantalla completa (fundido, dibujo según el tema y frases). La mueve update(dt).
   ------------------------------------------------------------------------------------------------ */
function dibujarSueno(g, w, h, tema, t, R) {
  const cx = w / 2, cy = h / 2, m = Math.min(w, h);
  const fondo = (a, b) => { const gr = g.createRadialGradient(cx, cy * 0.9, 0, cx, cy, Math.max(w, h) * 0.75); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(0, 0, w, h); };
  g.globalCompositeOperation = 'source-over';
  if (tema === 'mar') {
    fondo('#3a2560', '#06040f');
    g.globalCompositeOperation = 'lighter';
    const pr = m * 0.23, px = cx + m * 0.12, py = h * 0.36 + Math.sin(t * 0.2) * 6;
    const gp = g.createRadialGradient(px - pr * 0.4, py - pr * 0.4, 0, px, py, pr); gp.addColorStop(0, 'rgba(255,220,240,.9)'); gp.addColorStop(0.6, 'rgba(190,120,180,.55)'); gp.addColorStop(1, 'rgba(60,20,80,0)');
    g.fillStyle = gp; g.beginPath(); g.arc(px, py, pr, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,220,240,.35)'; g.lineWidth = m * 0.012; g.save(); g.translate(px, py); g.rotate(-0.3); g.scale(1, 0.22); g.beginPath(); g.arc(0, 0, pr * 1.8, 0, TAU); g.stroke(); g.restore();
    for (let i = 0; i < 26; i++) {
      const y = h * 0.6 + i * i * h * 0.0011, a = 0.08 + 0.3 * (1 - i / 26);
      g.strokeStyle = `rgba(220,180,255,${a})`; g.lineWidth = 1 + i * 0.12; g.beginPath();
      for (let x = 0; x <= w; x += 12) { const yy = y + Math.sin(x * 0.012 + t * (0.6 + i * 0.03) + i) * (3 + i * 0.6); x ? g.lineTo(x, yy) : g.moveTo(x, yy); }
      g.stroke();
    }
  } else if (tema === 'hex') {
    fondo('#123a36', '#020807');
    g.globalCompositeOperation = 'lighter';
    const r = m * 0.06, rot = t * 0.03, z = 1 + t * 0.012;
    g.save(); g.translate(cx, cy); g.rotate(rot); g.scale(z, z);
    // el panal se traza por anillos de la misma luz, de una tacada cada uno; las celdas que se encienden, una a una
    const filas = [], celda = (x, y) => { for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU, px = x + Math.cos(a) * r * 0.95, py = y + Math.sin(a) * r * 0.95; k ? g.lineTo(px, py) : g.moveTo(px, py); } g.closePath(); };
    for (let row = -9; row <= 9; row++) for (let q = -12; q <= 12; q++) {
      const x = q * r * 1.5, y = row * r * 1.732 + (q & 1) * r * 0.866, d = Math.hypot(x, y) / (m * 0.6); if (d > 1.42 || Math.hypot(x, y) * z > Math.hypot(w, h) / 2 + r * 2) continue;
      (filas[Math.floor(d * 8)] ||= []).push([x, y]);
      const seed = Math.sin(q * 12.9898 + row * 78.233) * 43758.5453 % 1, on = Math.max(0, Math.sin(t * 0.8 + seed * 20)) ** 8;
      if (on > 0.05) { g.fillStyle = `rgba(255,230,150,${on * 0.35})`; g.beginPath(); celda(x, y); g.fill(); }
    }
    g.lineWidth = 1.2; filas.forEach((l, i) => { g.strokeStyle = `rgba(150,255,220,${0.18 * (1 - (i + 0.5) / 8 * 0.7)})`; g.beginPath(); for (const [x, y] of l) celda(x, y); g.stroke(); });
    g.restore();
    const ojo = Math.max(0, Math.sin(t * 0.35 - 1.2)) ** 4;
    if (ojo > 0.01) for (const s of [-1, 1]) { const gg = g.createRadialGradient(cx + s * m * 0.05, cy - m * 0.1, 0, cx + s * m * 0.05, cy - m * 0.1, m * 0.03); gg.addColorStop(0, `rgba(255,240,170,${ojo})`); gg.addColorStop(1, 'rgba(255,240,170,0)'); g.fillStyle = gg; g.fillRect(0, 0, w, h); }
  } else if (tema === 'biblioteca') {
    fondo('#3a2412', '#070403');
    g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 14; k++) {
      const f = ((k / 14) + t * 0.045) % 1, s = Math.pow(f, 2.2) * m * 1.6, a = Math.min(1, f * 3) * (1 - f) * 0.9;
      g.strokeStyle = `rgba(255,200,120,${a * 0.5})`; g.lineWidth = 1 + f * 3;
      g.beginPath(); for (let i = 0; i < 6; i++) { const ang = (i / 6) * TAU + Math.PI / 6; g.lineTo(cx + Math.cos(ang) * s, cy + Math.sin(ang) * s); } g.closePath(); g.stroke();
      for (let b = 1; b < 10; b++) {
        g.fillStyle = `rgba(255,${150 + (b * 13) % 80},${90 + (b * 29) % 90},${a * 0.45})`; g.beginPath();
        for (let i = 0; i < 6; i++) { const a0 = (i / 6) * TAU + Math.PI / 6, a1 = a0 + TAU / 6, u = b / 10; g.rect(cx + lerp(Math.cos(a0), Math.cos(a1), u) * s, cy + lerp(Math.sin(a0), Math.sin(a1), u) * s - s * 0.03, Math.max(1, s * 0.008), s * 0.06); }
        g.fill();
      }
    }
  } else if (tema === 'abismo') {
    fondo('#140b26', '#000000');
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 220; i++) {
      const a = ((i * 0.7548776662) % 1) * TAU + t * (0.05 + (i % 7) * 0.01), rr = (0.25 + ((i * 0.618 + t * 0.03) % 1) * 0.75) * m * 0.8;
      g.fillStyle = `rgba(220,210,255,${0.25 + (i % 5) * 0.12})`; g.fillRect(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.6, 1.6, 1.6);
    }
    g.save(); g.translate(cx, cy); g.scale(1, 0.32); g.rotate(t * 0.05);
    for (let k = 0; k < 40; k++) { const rr = m * (0.17 + k * 0.006); g.strokeStyle = `rgba(255,${170 + k * 2},${110 + k * 3},${0.09})`; g.lineWidth = m * 0.008; g.beginPath(); g.arc(0, 0, rr, 0, TAU); g.stroke(); }
    g.restore();
    const gl = g.createRadialGradient(cx, cy, m * 0.1, cx, cy, m * 0.2); gl.addColorStop(0, 'rgba(255,200,150,.0)'); gl.addColorStop(0.55, 'rgba(255,190,140,.35)'); gl.addColorStop(1, 'rgba(255,190,140,0)');
    g.fillStyle = gl; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.beginPath(); g.arc(cx, cy, m * 0.105, 0, TAU); g.fill();
  } else if (tema === 'dados') {
    fondo('#2a0f2c', '#050206');
    g.globalCompositeOperation = 'lighter';
    const ico = [[0, 1, 1.618], [0, -1, 1.618], [0, 1, -1.618], [0, -1, -1.618], [1, 1.618, 0], [-1, 1.618, 0], [1, -1.618, 0], [-1, -1.618, 0], [1.618, 0, 1], [-1.618, 0, 1], [1.618, 0, -1], [-1.618, 0, -1]];
    const aristas = []; for (let a = 0; a < 12; a++) for (let b = a + 1; b < 12; b++) { const d = Math.hypot(ico[a][0] - ico[b][0], ico[a][1] - ico[b][1], ico[a][2] - ico[b][2]); if (Math.abs(d - 2) < 0.01) aristas.push([a, b]); }
    for (let k = 0; k < 7; k++) {
      const s = m * (0.03 + (k % 3) * 0.018), px = cx + Math.sin(t * 0.13 + k * 2.1) * w * 0.36, py = cy + Math.cos(t * 0.11 + k * 1.7) * h * 0.3;
      const ay = t * (0.3 + k * 0.05) + k, ax = t * (0.21 + k * 0.03);
      const P = ico.map(([x, y, z]) => { const x1 = x * Math.cos(ay) + z * Math.sin(ay), z1 = -x * Math.sin(ay) + z * Math.cos(ay); const y2 = y * Math.cos(ax) - z1 * Math.sin(ax); return [px + x1 * s, py + y2 * s]; });
      g.strokeStyle = k === 3 ? 'rgba(255,120,150,.85)' : 'rgba(210,150,255,.55)'; g.lineWidth = 1.3;
      g.beginPath(); for (const [a, b] of aristas) { g.moveTo(P[a][0], P[a][1]); g.lineTo(P[b][0], P[b][1]); } g.stroke();
    }
    g.strokeStyle = 'rgba(255,140,200,.15)'; g.lineWidth = 2; g.beginPath(); g.ellipse(cx, h * 0.78, w * 0.32, h * 0.06, 0, 0, TAU); g.stroke();
  } else {
    fondo('#1d1540', '#020108');
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 260; i++) {
      const sx = (Math.sin(i * 91.7) * 0.5 + 0.5) * 2 - 1, sy = (Math.sin(i * 47.3) * 0.5 + 0.5) * 2 - 1, z = 1 - ((i / 260 + t * 0.05) % 1);
      const x = cx + (sx / z) * w * 0.12, y = cy + (sy / z) * h * 0.12, s = (1 - z) * 2.6 + 0.4;
      if (x < 0 || x > w || y < 0 || y > h) continue;
      g.fillStyle = `rgba(${200 + (i % 3) * 20},${190 + (i % 5) * 10},255,${(1 - z) * 0.9})`; g.fillRect(x, y, s, s);
    }
  }
  // nebulosa suave que respira encima de todo
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    const x = cx + Math.sin(t * 0.07 + i * 2) * w * 0.3, y = cy + Math.cos(t * 0.05 + i) * h * 0.25, r = m * (0.3 + 0.1 * Math.sin(t * 0.2 + i));
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${i === 1 ? '120,200,255' : '190,140,255'},.06)`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }
  g.globalCompositeOperation = 'source-over';
}

/* ------------------------------------------------------------------------------------------------
   Sonidos sueltos (Web Audio, sin ficheros). En la nave usa el contexto y los buses compartidos.
   ------------------------------------------------------------------------------------------------ */
function crearSonidos(op) {
  if (!op) return null;
  const ctx = op.context || (op.createGain ? op : null);
  if (!ctx) return null;
  const destino = op.destino || op.bus || ctx.destination, musica = op.musica || destino;
  const salida = ctx.createGain(); salida.gain.value = op.volumen ?? 0.8; salida.connect(destino);
  const ruido = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const vivo = () => ctx.state === 'running';
  function rafaga({ dur = 0.3, f = 1200, q = 1, tipo = 'bandpass', vol = 0.2, at = 0.02, f2 = null, cuando = 0 }) {
    if (!vivo()) return;
    const t0 = ctx.currentTime + cuando, s = ctx.createBufferSource(); s.buffer = ruido; s.loop = true;
    const fl = ctx.createBiquadFilter(); fl.type = tipo; fl.frequency.setValueAtTime(f, t0); fl.Q.value = q; if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    const gn = ctx.createGain(); gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(vol, t0 + at); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(fl); fl.connect(gn); gn.connect(salida); s.start(t0, Math.random()); s.stop(t0 + dur + 0.05);
  }
  function tono({ f = 880, dur = 0.08, vol = 0.12, tipo = 'sine', f2 = null, cuando = 0 }) {
    if (!vivo()) return;
    const t0 = ctx.currentTime + cuando, o = ctx.createOscillator(), gn = ctx.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    gn.gain.setValueAtTime(0.0001, t0); gn.gain.exponentialRampToValueAtTime(vol, t0 + 0.005); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(gn); gn.connect(salida); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  let pad = null;
  return {
    ctx,
    roce() { for (let i = 0; i < 4; i++) rafaga({ dur: 0.22 + Math.random() * 0.25, f: 900 + Math.random() * 1600, q: 0.6, vol: 0.06, cuando: i * 0.12 + Math.random() * 0.05 }); },
    clic() { tono({ f: 1800, dur: 0.03, vol: 0.08, tipo: 'square' }); tono({ f: 900, dur: 0.05, vol: 0.05, cuando: 0.02 }); },
    sorbo() { rafaga({ dur: 0.35, f: 500, q: 2, tipo: 'lowpass', vol: 0.18, at: 0.08 }); },
    vertido(dur = 2.6) { rafaga({ dur, f: 700, f2: 1400, q: 3, vol: 0.1, at: 0.3 }); tono({ f: 520, dur: 0.12, vol: 0.05, cuando: dur }); },
    gotas() { for (let i = 0; i < 9; i++) tono({ f: 700 + Math.random() * 900, f2: 300, dur: 0.06, vol: 0.05, cuando: i * 0.09 + Math.random() * 0.05 }); },
    dado() { for (let i = 0; i < 6; i++) rafaga({ dur: 0.05, f: 2500 + Math.random() * 2000, q: 4, vol: 0.12 * (1 - i / 7), cuando: i * (0.07 + i * 0.02) }); },
    puerta() { rafaga({ dur: 0.7, f: 300, f2: 120, q: 0.8, tipo: 'lowpass', vol: 0.12, at: 0.1 }); },
    campana() { tono({ f: 1318, dur: 1.4, vol: 0.06 }); tono({ f: 1976, dur: 1.1, vol: 0.03, cuando: 0.01 }); },
    sueno(on) {
      if (on && !pad && vivo()) {
        const g = ctx.createGain(); g.gain.value = 0.0001; g.connect(musica);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(g);
        const os = [196, 246.9, 293.7, 392].map((f, i) => { const o = ctx.createOscillator(); o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.value = f * (1 + (i - 1.5) * 0.002); o.connect(lp); o.start(); return o; });
        g.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + 2.5);
        pad = { g, os };
      } else if (!on && pad) {
        const { g, os } = pad; pad = null;
        g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.6);
        os.forEach((o) => o.stop(ctx.currentTime + 1.7));
      }
    },
    dispose() { this.sueno(false); try { salida.disconnect(); } catch {} },
  };
}

/* ------------------------------------------------------------------------------------------------
   Interfaz HTML propia (ficha, avisos, pistas y la capa del sueño). Clases con prefijo cmr-.
   ------------------------------------------------------------------------------------------------ */
// Lo que lleva cristal (backdrop-filter) y no se ve tiene que ir con visibility:hidden. Con opacity:0 Chrome lo dibuja igual, en todos los fotogramas, y la
// primera vez compila programas suyos: en Windows, detrás de todos los sombreadores de la nave, dejaba quieta la pantalla de carga de seis a siete segundos
const CSS = `
.cmr-ui,.cmr-sueno,.cmr-parpados{--cp:var(--panel,rgba(18,12,36,.72));--cd:var(--panel-denso,rgba(18,12,36,.9));--cl:var(--line,rgba(170,140,255,.28));--ct:var(--text,#e9e2ff);--cm:var(--muted,#a99cd6);--ca:var(--accent,#b59bff);--cg:var(--glow,#7fd6ff);--cs:var(--accent-suave,rgba(181,155,255,.14));--fd:var(--f-display,"Orbitron","Exo 2",system-ui,sans-serif);--fb:var(--f-body,"Exo 2",system-ui,sans-serif);--fm:var(--f-mono,"JetBrains Mono",ui-monospace,monospace);font-family:var(--fb);color:var(--ct)}
.cmr-ui{position:fixed;inset:0;pointer-events:none;z-index:45}
.cmr-ui *{box-sizing:border-box}
.cmr-ficha{position:absolute;right:max(16px,3vw,env(safe-area-inset-right,0px));top:50%;transform:translate(16px,-50%);opacity:0;visibility:hidden;transition:opacity .35s,transform .35s,visibility 0s .35s;width:min(360px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto;overscroll-behavior:contain;pointer-events:auto;
  background:var(--cd);border:1px solid var(--cl);border-radius:14px;padding:18px 20px 16px;box-shadow:var(--sombra,0 18px 50px rgba(4,2,12,.55),0 0 36px rgba(127,90,255,.12));-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.cmr-ficha.cmr-on{opacity:1;visibility:visible;transform:translate(0,-50%);transition-delay:0s}
.cmr-eb{font:600 10px/1.3 var(--fm);letter-spacing:.22em;text-transform:uppercase;color:var(--cm)}
.cmr-ficha h3{margin:7px 0 4px;font:700 20px/1.2 var(--fd);letter-spacing:.03em;color:var(--ct);text-wrap:balance}
.cmr-sub{margin:0 0 10px;color:var(--cm);font-size:14.5px;line-height:1.4}
.cmr-datos{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}
.cmr-datos span{font:600 11px var(--fm);letter-spacing:.04em;padding:4px 9px;border-radius:999px;background:var(--cs);border:1px solid var(--cl);color:var(--ct)}
.cmr-txt{margin:8px 0 0;color:var(--ct);font-size:14.5px;line-height:1.5}
.cmr-mini{font:400 11px/1.6 var(--fm);color:var(--cm)}
.cmr-posits{display:grid;grid-template-columns:1fr 1fr;gap:9px;margin-top:12px}
.cmr-posit{padding:8px 9px 10px;border-radius:3px;color:#2a1c0c;font:600 15px/1.2 "${LETRA_H}","Exo 2",sans-serif;transform:rotate(var(--r));box-shadow:0 4px 10px rgba(0,0,0,.35)}
.cmr-posit b{display:block;font:600 11px var(--fb);letter-spacing:.03em;margin-bottom:2px;opacity:.75}
.cmr-btns{display:flex;gap:8px;margin-top:16px;flex-wrap:wrap}
.cmr-btns button,.cmr-pista button{pointer-events:auto;cursor:pointer;font:700 11px/1.2 var(--fd);letter-spacing:.12em;text-transform:uppercase;color:var(--ct);background:transparent;border:1px solid var(--cl);border-radius:999px;padding:11px 16px}
.cmr-btns button:hover,.cmr-btns button:focus-visible,.cmr-pista button:hover,.cmr-pista button:focus-visible{background:var(--cs);border-color:var(--ca);color:var(--cg)}
.cmr-btns button:first-child{background:var(--ca);border-color:var(--ca);color:var(--void,#07050f);box-shadow:0 0 20px rgba(181,155,255,.4)}
.cmr-btns button:first-child:hover,.cmr-btns button:first-child:focus-visible{background:var(--accent-claro,#c7b4ff);border-color:var(--accent-claro,#c7b4ff);color:var(--void,#07050f)}
.cmr-ui button:focus-visible{outline:2px solid var(--cg);outline-offset:3px}
.cmr-aviso,.cmr-pildora{background:var(--cp);border:1px solid var(--ca);border-radius:999px;font:600 13px var(--fm);letter-spacing:.04em;color:var(--ct);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);box-shadow:0 0 24px rgba(181,155,255,.25)}
.cmr-aviso{position:absolute;left:50%;bottom:calc(140px + env(safe-area-inset-bottom,0px));transform:translate(-50%,10px);opacity:0;visibility:hidden;transition:opacity .4s,transform .4s,visibility 0s .4s;width:max-content;max-width:calc(100vw - 32px);padding:10px 18px;text-align:center;line-height:1.4}
.cmr-aviso.cmr-on{opacity:1;visibility:visible;transform:translate(-50%,0);transition-delay:0s}
.cmr-pista{position:absolute;left:50%;top:calc(max(16px,3vh) + env(safe-area-inset-top,0px));transform:translateX(-50%);display:flex;align-items:center;gap:12px;background:var(--cp);border:1px solid var(--cl);border-radius:999px;padding:7px 9px 7px 18px;font:600 12.5px/1.35 var(--fm);letter-spacing:.03em;color:var(--ct);opacity:0;visibility:hidden;transition:opacity .3s,visibility 0s .3s;width:max-content;max-width:calc(100vw - 32px);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.cmr-pista.cmr-on{opacity:1;visibility:visible;transition-delay:0s}
.cmr-pista button{padding:9px 14px;white-space:nowrap}
.cmr-ui [inert]{pointer-events:none}
.cmr-pildora{position:absolute;left:max(16px,env(safe-area-inset-left,0px));top:calc(96px + env(safe-area-inset-top,0px));padding:7px 13px;font-size:12px;border-color:var(--cl);opacity:0;visibility:hidden;transition:opacity .5s,visibility 0s .5s}
.cmr-pildora.cmr-on{opacity:1;visibility:visible;transition-delay:0s}
.cmr-pil{display:inline-flex;align-items:center;gap:7px;background:var(--panel,rgba(18,12,36,.72));border:1px solid var(--line,rgba(170,140,255,.28));border-radius:999px;padding:7px 13px;font:600 12px var(--f-mono,"JetBrains Mono",monospace);letter-spacing:.04em;color:var(--text,#e9e2ff)}
.cmr-pil::before{content:"";width:7px;height:7px;border-radius:50%;background:#6affc8;box-shadow:0 0 8px #6affc8}
.cmr-parpados{position:fixed;inset:0;z-index:70;overflow:hidden;pointer-events:none;visibility:hidden}
.cmr-parpados.cmr-on{visibility:visible;-webkit-backdrop-filter:blur(0px);backdrop-filter:blur(0px);transition:-webkit-backdrop-filter 2.6s ease,backdrop-filter 2.6s ease}
.cmr-parpados.cmr-medio i:first-child{transform:translateY(-52%)}.cmr-parpados.cmr-medio i:last-child{transform:translateY(52%)}.cmr-parpados.cmr-medio i{transition-duration:.9s}
.cmr-parpados.cmr-cerrando{-webkit-backdrop-filter:blur(9px);backdrop-filter:blur(9px)}.cmr-parpados.cmr-cerrando i:first-child,.cmr-parpados.cmr-cerrando i:last-child{transform:none}
.cmr-parpados i{position:absolute;left:-5%;right:-5%;height:52%;background:#000;transition:transform 2.2s cubic-bezier(.6,0,.2,1)}
.cmr-parpados i:first-child{top:0;border-radius:0 0 50% 50%/0 0 30% 30%;transform:translateY(-102%)}
.cmr-parpados i:last-child{bottom:0;border-radius:50% 50% 0 0/30% 30% 0 0;transform:translateY(102%)}
.cmr-parpados.cmr-cerrado{-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);transition:none}
.cmr-parpados.cmr-cerrado i{transform:none!important;transition:none}
.cmr-parpados.cmr-tapado{visibility:hidden}.cmr-ligera .cmr-parpados,.cmr-parpados.cmr-ligera{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
.cmr-sueno{position:fixed;inset:0;z-index:71;cursor:pointer;pointer-events:none;opacity:0;visibility:hidden;transition:opacity 1.3s ease,visibility 0s 1.3s;background:#000;-webkit-user-select:none;user-select:none}
.cmr-sueno.cmr-on{opacity:1;visibility:visible;pointer-events:auto;transition-delay:0s}
.cmr-sueno canvas{position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity 1.6s ease}
.cmr-sueno.cmr-viendo canvas{opacity:1}
.cmr-sueno-txt{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(680px,calc(100vw - 48px));text-align:center}
.cmr-sueno-txt p{margin:.6em 0;font:300 italic clamp(18px,2.6vw,28px)/1.45 var(--fb);color:#f1e9ff;text-shadow:0 0 24px rgba(180,140,255,.6);opacity:0;transform:translateY(6px);transition:opacity 1.6s ease,transform 1.6s ease;text-wrap:balance}
.cmr-sueno-txt p.cmr-on{opacity:1;transform:none}
.cmr-sueno-saltar{position:absolute;left:50%;bottom:calc(28px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);font:500 12px var(--fm);color:rgba(230,220,255,.6);letter-spacing:.06em;white-space:nowrap}
.cmr-entrada{position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;font-size:16px}
@media (pointer:coarse){.cmr-btns button,.cmr-pista button{min-height:44px}}
@media (max-width:640px){.cmr-ficha{top:auto;bottom:calc(12px + env(safe-area-inset-bottom,0px));right:50%;transform:translate(50%,16px);max-height:58vh}.cmr-ficha.cmr-on{transform:translate(50%,0)}.cmr-pista{flex-wrap:wrap;justify-content:center;border-radius:18px;padding:10px 12px;text-align:center}.cmr-aviso{border-radius:18px;bottom:calc(176px + env(safe-area-inset-bottom,0px))}.cmr-pildora{top:calc(84px + env(safe-area-inset-top,0px))}}
@media (prefers-reduced-motion:reduce){.cmr-ficha,.cmr-aviso,.cmr-sueno,.cmr-sueno canvas,.cmr-sueno-txt p,.cmr-parpados i{transition-duration:.01s!important}}
`;
