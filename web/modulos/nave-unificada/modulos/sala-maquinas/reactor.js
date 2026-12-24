// reactor.js · Núcleo del reactor de fusión de La Malkevnia.
// Plasma volumétrico en GPU, vasija de contención, tres anillos magnéticos, arcos, pozo con paralaje, collarines y boquillas.
// Origen: suelo, en el eje del reactor. Ocupa de y = 0 a y = 3 y un círculo de 1,92 m de radio.
//
//   const reactor = crearReactor({ calidad: 'alta', entorno });
//   scene.add(reactor.group);
//   // cada frame (todo 0..1 salvo fase, en radianes; fijado: booleano o 0..1 decreciente)
//   reactor.update(dt, t, { densidad, temperatura, contencion, inestabilidad, scram, alerta, flujoRefrigerante,
//                           anillos: [{ fase, desalineacion, fijado }, …×3] });
//   luz.color.copy(reactor.luz.color); luz.intensity = reactor.luz.intensidad;   // PointLight del anfitrión en (0, 1,5, 0)
//
// La fase 0 de los anillos apunta a +X y crece hacia +Z: un láser vertical de referencia marca allí la posición alineada.
import * as THREE from 'three';
import { PALETA, GLSL_RAMPA_PLASMA, clamp01, lerp, liberar, porCalidad, nivelCalidad, suavizar } from './comun.js';

/* ---------- Medidas ---------- */
const TAU = Math.PI * 2;
const grados = g => g * Math.PI / 180;
const Y_ANILLO = [0.95, 1.5, 2.05], R_ANILLO = 0.92;
const Y_BAJA = 0.5, Y_ALTA = 2.5, R_VASIJA = 0.6, R_INTERIOR = 0.585;
const R_BOQUILLA = 1.12;               // cara exterior de las bridas
const R_BARANDILLA = 1.85;
const R_LASER = 1.055;
// ángulos en planta: a → (cos a, sin a) = (x, z)
const BOQUILLAS = { refrigerante: [grados(-115), grados(-65)], combustible: grados(90), conductos: [grados(-135), grados(135)] };

/* ---------- Ruido 3D teselable (64³ RGBA) ---------- */
// R y G: dos campos suaves independientes (su cruce por cero dibuja filamentos). B: jirones. A: detalle fino.
function crearRuido3D(N = 64) {
  let semilla = 90210;
  const azar = () => (semilla = (Math.imul(semilla, 1664525) + 1013904223) >>> 0) / 2147483648 - 1;
  const datos = new Uint8Array(N * N * N * 4);
  // una octava: retícula P³ al azar ampliada a N³ con B-splines cúbicas periódicas (tres pasadas separables)
  const octava = (P, peso, suma) => {
    const w = new Float32Array(N * 4), id = new Uint8Array(N * 4);
    for (let i = 0; i < N; i++) {
      const x = i * P / N, b = Math.floor(x), f = x - b, f2 = f * f, f3 = f2 * f;
      w[i * 4] = (1 - f) ** 3 / 6; w[i * 4 + 1] = (3 * f3 - 6 * f2 + 4) / 6; w[i * 4 + 2] = (-3 * f3 + 3 * f2 + 3 * f + 1) / 6; w[i * 4 + 3] = f3 / 6;
      for (let k = 0; k < 4; k++) id[i * 4 + k] = (b - 1 + k + P) % P;
    }
    const a = new Float32Array(P * P * P), b = new Float32Array(N * P * P), c = new Float32Array(N * N * P);
    for (let i = 0; i < a.length; i++) a[i] = azar();
    for (let z = 0; z < P; z++) for (let y = 0; y < P; y++) for (let i = 0; i < N; i++) {
      const o = (z * P + y) * P, j = i * 4;
      b[(z * P + y) * N + i] = a[o + id[j]] * w[j] + a[o + id[j + 1]] * w[j + 1] + a[o + id[j + 2]] * w[j + 2] + a[o + id[j + 3]] * w[j + 3];
    }
    for (let z = 0; z < P; z++) for (let i = 0; i < N; i++) {
      const j = i * 4, o = z * P * N, o0 = o + id[j] * N, o1 = o + id[j + 1] * N, o2 = o + id[j + 2] * N, o3 = o + id[j + 3] * N, d = (z * N + i) * N;
      for (let x = 0; x < N; x++) c[d + x] = b[o0 + x] * w[j] + b[o1 + x] * w[j + 1] + b[o2 + x] * w[j + 2] + b[o3 + x] * w[j + 3];
    }
    const N2 = N * N;
    for (let i = 0; i < N; i++) {
      const j = i * 4, o0 = id[j] * N2, o1 = id[j + 1] * N2, o2 = id[j + 2] * N2, o3 = id[j + 3] * N2, d = i * N2;
      for (let x = 0; x < N2; x++) suma[d + x] += peso * (c[o0 + x] * w[j] + c[o1 + x] * w[j + 1] + c[o2 + x] * w[j + 2] + c[o3 + x] * w[j + 3]);
    }
  };
  const canales = [[[4, 1], [8, 0.5]], [[4, 1], [8, 0.5]], [[4, 1], [8, 0.6], [16, 0.35]], [[8, 1], [16, 0.7], [32, 0.4]]];
  canales.forEach((octavas, canal) => {
    const s = new Float32Array(N * N * N);
    for (const [P, peso] of octavas) octava(P, peso, s);
    let m = 0, d = 0;
    for (let i = 0; i < s.length; i++) m += s[i];
    m /= s.length;
    for (let i = 0; i < s.length; i++) d += (s[i] - m) ** 2;
    d = 1 / (3 * Math.sqrt(d / s.length));      // desviación típica → 1/3 del rango
    for (let i = 0; i < s.length; i++) datos[i * 4 + canal] = Math.max(0, Math.min(255, Math.round(127.5 + 127.5 * (s[i] - m) * d)));
  });
  const t = new THREE.Data3DTexture(datos, N, N, N);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}

/* ---------- Forja: acumula piezas en una sola malla con color y acabado por vértice ---------- */
// acabado = [r, g, b, rugosidad, metalicidad]
const acabado = (hex, rugosidad, metal) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b, rugosidad, metal]; };
const M = {
  metal: acabado(0x574b86, 0.40, 0.88),
  claro: acabado(0x9a8fc4, 0.30, 0.95),
  bisel: acabado(0xcfc6f0, 0.24, 1.0),
  oscuro: acabado(0x2a2147, 0.52, 0.8),
  negro: acabado(0x0f0b1c, 0.75, 0.35),
  goma: acabado(0x141020, 0.85, 0.05),
  cobre: acabado(0xd89a92, 0.36, 1.0),
  ambar: acabado(0xb98a4e, 0.58, 0.15),
  marca: acabado(0x1a1428, 0.6, 0.3),
};
const _v = new THREE.Vector3(), _u = new THREE.Vector3();
class Forja {
  constructor() { this.p = []; this.n = []; this.c = []; this.a = []; this.i = []; this.m = null; }
  v(x, y, z, nx, ny, nz, m, bobina = 0) {
    if (this.m) {
      _v.set(x, y, z).applyMatrix4(this.m); _u.set(nx, ny, nz).transformDirection(this.m);
      this.p.push(_v.x, _v.y, _v.z); this.n.push(_u.x, _u.y, _u.z);
    } else { this.p.push(x, y, z); this.n.push(nx, ny, nz); }
    this.c.push(m[0], m[1], m[2]); this.a.push(m[3], m[4], bobina);
    return this.p.length / 3 - 1;
  }
  // polígono convexo plano; el sentido de giro se corrige con la normal
  cara(vs, n, m) {
    const [a, b, c] = vs;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    const inv = (uy * wz - uz * wy) * n[0] + (uz * wx - ux * wz) * n[1] + (ux * wy - uy * wx) * n[2] < 0;
    const l = Math.hypot(...n), k = vs.map(q => this.v(q[0], q[1], q[2], n[0] / l, n[1] / l, n[2] / l, m));
    for (let j = 1; j < k.length - 1; j++) inv ? this.i.push(k[0], k[j + 1], k[j]) : this.i.push(k[0], k[j], k[j + 1]);
  }
  // perfil [[r, y, acabado del tramo que termina aquí], …] girado alrededor de Y (de fuera-abajo a dentro-arriba)
  torno(perfil, { segs = 96, a0 = 0, a1 = TAU } = {}) {
    segs = vueltas(segs);
    for (let i = 1; i < perfil.length; i++) {
      const [r0, y0] = perfil[i - 1], [r1, y1, m] = perfil[i];
      if (!m) continue;
      const l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = (r0 - r1) / l, base = this.p.length / 3;
      for (let j = 0; j <= segs; j++) {
        const a = a0 + (a1 - a0) * j / segs, c = Math.cos(a), s = Math.sin(a);
        this.v(r0 * c, y0, r0 * s, nr * c, ny, nr * s, m); this.v(r1 * c, y1, r1 * s, nr * c, ny, nr * s, m);
      }
      for (let j = 0; j < segs; j++) { const k = base + j * 2; this.i.push(k, k + 1, k + 3, k, k + 3, k + 2); }
    }
  }
  // bloque con cantos achaflanados, centrado en el origen de la matriz
  bloque(w, h, d, b, matriz, m, mb = M.bisel) {
    const H = [w / 2, h / 2, d / 2], ant = this.m; this.m = matriz;
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3, k = (i + 2) % 3;
      for (const s of [-1, 1]) {
        const q = (sj, sk) => { const r = []; r[i] = s * H[i]; r[j] = sj * (H[j] - b); r[k] = sk * (H[k] - b); return r; };
        const n = [0, 0, 0]; n[i] = s;
        this.cara([q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)], n, m);
        if (!b) continue;
        for (const sj of [-1, 1]) {
          const e = (en, sk) => { const r = []; r[i] = s * (H[i] - (en ? 0 : b)); r[j] = sj * (H[j] - (en ? b : 0)); r[k] = sk * (H[k] - b); return r; };
          const ne = [0, 0, 0]; ne[i] = s; ne[j] = sj;
          this.cara([e(true, -1), e(false, -1), e(false, 1), e(true, 1)], ne, mb);
        }
      }
    }
    if (b) for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1])
      this.cara([[sx * H[0], sy * (H[1] - b), sz * (H[2] - b)], [sx * (H[0] - b), sy * H[1], sz * (H[2] - b)], [sx * (H[0] - b), sy * (H[1] - b), sz * H[2]]], [sx, sy, sz], mb);
    this.m = ant;
  }
  // placa curva pegada a un tambor (r0 → r1), con canto achaflanado
  placa(r0, r1, y0, y1, ac, semi, b, m, mb = M.bisel, segs = 6) {
    const P = (r, y, a) => [r * Math.cos(a), y, r * Math.sin(a)];
    const filas = [[r0, y0, 0], [r1 - b, y0, 0], [r1, y0 + b, 1], [r1, y1 - b, 1], [r1 - b, y1, 0], [r0, y1, 0]];
    const lado = (f, k) => { const s = semi - f[2] * b / r1; return ac - s + 2 * s * k / segs; };
    for (let i = 1; i < filas.length; i++) {
      const f0 = filas[i - 1], f1 = filas[i], dr = f1[0] - f0[0], dy = f1[1] - f0[1];
      for (let k = 0; k < segs; k++) {
        const am = (lado(f0, k) + lado(f0, k + 1)) / 2;
        this.cara([P(f0[0], f0[1], lado(f0, k)), P(f1[0], f1[1], lado(f1, k)), P(f1[0], f1[1], lado(f1, k + 1)), P(f0[0], f0[1], lado(f0, k + 1))],
          [dy * Math.cos(am), -dr, dy * Math.sin(am)], i === 3 ? m : i === 2 || i === 4 ? mb : m);
      }
    }
    for (const [k, s] of [[0, -1], [segs, 1]]) {
      const a = lado(filas[0], k), t = [-Math.sin(a) * s, 0, Math.cos(a) * s], n = [t[0] + Math.cos(a), 0, t[2] + Math.sin(a)];
      this.cara([P(r0, y0, a), P(r1 - b, y0, a), P(r1 - b, y1, a), P(r0, y1, a)], t, m);
      this.cara([P(r1 - b, y0, a), P(r1, y0 + b, lado(filas[2], k)), P(r1, y1 - b, lado(filas[2], k)), P(r1 - b, y1, a)], n, mb);
    }
  }
  // geometría de three transformada
  geo(g, matriz, m, bobina = 0) {
    const ant = this.m; this.m = matriz;
    const p = g.attributes.position, n = g.attributes.normal, base = this.p.length / 3;
    for (let i = 0; i < p.count; i++) this.v(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), m, bobina);
    if (g.index) for (let i = 0; i < g.index.count; i++) this.i.push(base + g.index.getX(i)); else for (let i = 0; i < p.count; i++) this.i.push(base + i);
    this.m = ant;
  }
  // copia otra forja, opcionalmente reflejada en vertical (y → espejo − y)
  fusionar(o, espejo = null) {
    const base = this.p.length / 3;
    for (let i = 0; i < o.p.length; i += 3) {
      this.p.push(o.p[i], espejo === null ? o.p[i + 1] : espejo - o.p[i + 1], o.p[i + 2]);
      this.n.push(o.n[i], espejo === null ? o.n[i + 1] : -o.n[i + 1], o.n[i + 2]);
    }
    for (const x of o.c) this.c.push(x);
    for (const x of o.a) this.a.push(x);
    for (let i = 0; i < o.i.length; i += 3) espejo === null ? this.i.push(base + o.i[i], base + o.i[i + 1], base + o.i[i + 2]) : this.i.push(base + o.i[i], base + o.i[i + 2], base + o.i[i + 1]);
  }
  acabar() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aAcabado', new THREE.Float32BufferAttribute(this.a, 3));
    g.setIndex(this.i);
    return g;
  }
}

// segmentos de una vuelta completa según la calidad (la fija crearReactor)
let densidad = 1;
function vueltas(n) { return Math.max(24, Math.round(n * densidad / 6) * 6); }

/* ---------- Neón: tiras y pilotos emisivos en una sola malla, con un canal de color por grupo ---------- */
class Neon {
  constructor() { this.p = []; this.d = []; this.i = []; }
  tira(fn, segs, canal, cerrada = true) {       // fn(k 0..1, lado 0|1) → [x, y, z]
    const base = this.p.length / 3;
    for (let j = 0; j <= segs; j++) for (const l of [0, 1]) { this.p.push(...fn(j / segs, l)); this.d.push(canal, j / segs, l * 2 - 1); }
    for (let j = 0; j < segs; j++) { const k = base + j * 2; this.i.push(k, k + 1, k + 3, k, k + 3, k + 2); }
  }
  cinta(r, y0, y1, canal, segs = 96, a0 = 0, a1 = TAU) { this.tira((k, l) => { const a = a0 + (a1 - a0) * k; return [r * Math.cos(a), l ? y1 : y0, r * Math.sin(a)]; }, segs, canal); }
  corona(r0, r1, y, canal, segs = 96) { this.tira((k, l) => { const a = TAU * k, r = l ? r1 : r0; return [r * Math.cos(a), y, r * Math.sin(a)]; }, segs, canal); }
  // rectángulo: centro c, semiejes u (a lo largo) y w (a lo ancho)
  marca(c, u, w, canal) { this.tira((k, l) => [0, 1, 2].map(i => c[i] + u[i] * (k * 2 - 1) + w[i] * (l * 2 - 1)), 1, canal); }
  acabar() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('aDatos', new THREE.Float32BufferAttribute(this.d, 3));
    g.setIndex(this.i);
    return g;
  }
}

/* ---------- Matrices de colocación en círculo ---------- */
const radial = a => new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
// +Y local hacia fuera (cilindros que salen del tambor)
const haciaFuera = (a, r, y) => { const e = radial(a); return new THREE.Matrix4().makeBasis(new THREE.Vector3(-e.z, 0, e.x), e, new THREE.Vector3(0, 1, 0)).setPosition(e.x * r, y, e.z * r); };
// +Y local hacia arriba y +Z local hacia fuera (bloques y tornillos verticales)
const enCirculo = (a, r, y) => { const e = radial(a); return new THREE.Matrix4().makeBasis(new THREE.Vector3(e.z, 0, -e.x), new THREE.Vector3(0, 1, 0), e).setPosition(e.x * r, y, e.z * r); };
const escala = (m, x, y, z) => m.multiply(new THREE.Matrix4().makeScale(x, y, z));

/* =====================================================================================
   GLSL
   ===================================================================================== */
const GLSL_BASE = /* glsl */`
precision highp sampler3D;
const float TAU = 6.2831853;
vec2 gira(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(c*v.x - s*v.y, s*v.x + c*v.y); }
float cuad(float x){ return x*x; }
// ruido de gradiente entrelazado: tramado barato para repartir las muestras
float trama(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`;
const GLSL_SALIDA = /* glsl */`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;
// posición y cámara en espacio de objeto
const VERT_OBJETO = /* glsl */`
varying vec3 vP; varying vec3 vCam;
void main(){
  vP = position;
  vCam = (inverse(modelMatrix)*vec4(cameraPosition, 1.)).xyz;
  gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.);
}`;

// Campo del plasma, común a la columna y a las manchas del vidrio
const GLSL_CAMPO = /* glsl */`
uniform sampler3D smqRuido;
uniform float smqGiro, smqSube, smqTurb, smqRadio;
uniform vec2 smqDesvio[3]; uniform vec3 smqCintura;
const vec3 YA = vec3(.95, 1.5, 2.05);
vec3 cuad3(vec3 v){ return v*v; }
// eje de la columna: los anillos sueltos tiran de ella y, sin contención, serpentea
vec2 eje(float y){
  vec3 g = exp(-cuad3((y - YA)*3.));
  vec2 c = smqDesvio[0]*g.x + smqDesvio[1]*g.y + smqDesvio[2]*g.z;
  c += smqTurb*.055*vec2(sin(y*5.2 + smqGiro*1.3), cos(y*4.1 - smqGiro*1.7));
  return c*smoothstep(.55, .85, y)*smoothstep(2.45, 2.15, y);
}
// radio relativo: cada anillo alineado ciñe el plasma a su altura; en los extremos se afila hacia los electrodos
float talle(float y){
  vec3 g = exp(-cuad3((y - YA)*6.));
  float e = smoothstep(.55, .95, y)*smoothstep(2.45, 2.05, y);
  return (1. - dot(g, smqCintura))*(.36 + .64*e);
}
// ruido en el sistema que gira y se retuerce con la altura: hebras helicoidales que suben
vec4 campo(vec2 q, float r, float y){
  vec2 w = gira(q, smqGiro + y*2.7 - r*2.6);
  return textureLod(smqRuido, vec3(w.x*1.4 + .5, y*.40 - smqSube, w.y*1.4 + .5), 0.)*2. - 1.;
}
`;

/* ---------- Plasma ---------- */
const VERT_PLASMA = /* glsl */`
${GLSL_RAMPA_PLASMA}
uniform float smqTemp;
varying vec3 vP; varying vec3 vCam; varying vec3 vC0; varying vec3 vC1; varying vec3 vC2;
void main(){
  vP = position;
  vCam = (inverse(modelMatrix)*vec4(cameraPosition, 1.)).xyz;
  vC0 = rampaPlasma(.02 + .34*smqTemp);     // jirones
  vC1 = rampaPlasma(.22 + .27*smqTemp);     // filamentos
  vC2 = rampaPlasma(.44 + .30*smqTemp);     // núcleo
  gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.);
}`;
const FRAG_PLASMA = /* glsl */`
${GLSL_BASE}
${GLSL_CAMPO}
varying vec3 vP; varying vec3 vCam; varying vec3 vC0; varying vec3 vC1; varying vec3 vC2;
uniform int smqPasos; uniform float smqFino, smqCuadro, smqBrillo, smqVida, smqNucleo, smqTecho, smqTope;
uniform vec3 smqFijado;
const float K = 78., RK = 8.83;           // finura de los filamentos y su raíz
void main(){
  vec3 rd = normalize(vP - vCam);
  float R = min(smqRadio*1.42, .585);
  float a = max(dot(rd.xz, rd.xz), 1e-5), b = dot(vCam.xz, rd.xz), c = dot(vCam.xz, vCam.xz) - R*R;
  float dis = b*b - a*c;
  if (dis <= 0. || smqVida <= 0.) discard;
  float L = sqrt(dis)/a, tm = -b/a;
  float ry = abs(rd.y) < 1e-4 ? 1e-4 : rd.y;
  float ta = (.5 - vCam.y)/ry, tb = (2.5 - vCam.y)/ry;
  float tIn = max(min(ta, tb), 0.), tOut = max(ta, tb);

  // núcleo: integral analítica de una gaussiana, nítida con cualquier número de pasos
  vec3 nucleo;
  {
    vec2 e = eje(clamp(vCam.y + rd.y*tm, .5, 2.5));
    float tn = -dot(vCam.xz - e, rd.xz)/a, y = clamp(vCam.y + rd.y*tn, .5, 2.5);
    e = eje(y);
    vec4 n = textureLod(smqRuido, vec3(.31, y*.8 - smqSube*2.4, .77), 0.)*2. - 1.;
    vec4 n2 = textureLod(smqRuido, vec3(.64, y*2.1 - smqSube*4., .22), 0.)*2. - 1.;
    vec2 dq = vCam.xz + rd.xz*tn - e - (n.xy*.030 + n2.xy*.010)*(1. + 2.*smqTurb);
    float d = length(dq - rd.xz*dot(dq, rd.xz)/a);
    float rc = smqNucleo*(.62 + .38*talle(y))*(1. + .32*n.z + .18*n2.w);
    float puntas = exp(-(y - .6)*7.) + exp(-(2.4 - y)*7.);
    float vis = smoothstep(smqTecho + .05, smqTecho - .12, y);
    float dentro = smoothstep(.52, .62, y)*smoothstep(2.48, 2.38, y);
    float g = exp(-cuad(d/rc)), g2 = exp(-d/(rc*2.1));
    nucleo = (vC2*(2.5*g + .4*g2) + vC1*1.0*g2)*(.85 + .35*n.w + .9*puntas)*vis*dentro*(rc/.06)
           + vC1*dot(smqFijado, exp(-cuad3((y - YA)*7.)))*g2*3.;
  }

  float du = 2./float(smqPasos), u = -1. + du*fract(trama(gl_FragCoord.xy) + smqCuadro);
  vec3 col = vec3(0.); float tr = 1.; bool puesto = false;
  vec2 f0 = vec2(9.);
  for (int i = 0; i < 64; i++) {
    if (i >= smqPasos || tr < .03) break;
    float t = tm + L*u*(.5 + .5*u*u), dl = L*(.5 + 1.5*u*u)*du;    // más muestras cerca del eje
    if (!puesto && u >= 0.) { col += tr*nucleo; puesto = true; }
    u += du;
    if (t < tIn || t > tOut) continue;
    vec3 p = vCam + rd*t;
    vec2 q = p.xz - eje(p.y);
    float r = length(q), ta = talle(p.y), x = r/(smqRadio*ta);
    if (x > 1.45 || p.y > smqTecho + .1) { f0 = vec2(9.); continue; }
    vec4 n = campo(q, r, p.y), m = vec4(0.);
    if (smqFino > .5) {
      vec2 w = gira(q, -smqGiro*.7 + p.y*1.4 + r*3.);
      m = textureLod(smqRuido, vec3(w.x*2.5, p.y*1.05 - smqSube*1.6, w.y*2.5) + n.xyz*(.05 + .10*smqTurb), 0.)*2. - 1.;
    }
    float vis = smoothstep(smqTecho + .1, smqTecho - .15, p.y);
    float borde = exp(-x*x*1.9)*smoothstep(1.45, .9, x);
    // jirones: niebla con huecos, más rota cuanto más turbulento
    float tejido = n.z*.8 + m.w*.55;
    float jir = borde*smoothstep(-.12 - .25*(1. - x), .62, tejido + .12)*(1. + .8*smqTurb);
    // filamentos: línea donde se anulan dos ruidos a la vez, integrada entre muestras para que no se corte
    vec2 f1 = n.xy + m.xy*.24, df = f1 - f0;
    vec2 fm = f0 + df*clamp(-dot(f0, df)/max(dot(df, df), 1e-5), 0., 1.);
    float fil = exp(-K*dot(fm, fm))*min(1., 1.77/(RK*length(df) + .01));
    f0 = f1;
    fil *= smoothstep(.10, .38, x)*smoothstep(1.42, .85 , x)*smoothstep(-.45, .5, n.w)*(1. + 1.1*smqTurb);
    // trenza de tres hebras alrededor del núcleo
    vec2 z = gira(q, smqGiro*1.4 + p.y*5.6)/max(r, 1e-3);
    float c3 = z.x*(4.*z.x*z.x - 3.);
    float rh = smqNucleo*(1.55 + 1.1*smqTurb)*ta + .016*m.x;
    float tre = exp(-cuad((r - rh)/(.020 + .022*smqTurb)))*cuad(.5 + .5*c3)*(.7 + .6*n.w);

    float calor = exp(-x*x*3.2);
    vec3 e = mix(vC0, vC1, clamp(calor*.75 + .25*n.w, 0., 1.))*jir*3.6
           + mix(vC1, vC2, .35)*fil*30.
           + mix(vC1, vC2, .7)*tre*20.;
    e *= vis;
    e *= 1. + 1.6*dot(smqFijado, exp(-cuad3((p.y - YA)*6.)));
    col += tr*e*dl;
    tr *= exp(-(jir*1.5 + fil*5. + tre*4.)*vis*dl);
  }
  if (!puesto) col += tr*nucleo;
  col *= smqBrillo;
  col *= smqTope/(smqTope + max(col.r, max(col.g, col.b)));     // techo de brillo que conserva el tono: sin él, el resplandor lo deja todo blanco
  col = max(mix(vec3(dot(col, vec3(.30, .52, .18))), col, 1.75), 0.);
  col += (trama(gl_FragCoord.yx + 7.) - .5)*.003;
  gl_FragColor = vec4(max(col, 0.), (1. - tr)*.55*smqVida);
  ${GLSL_SALIDA}
}`;

/* ---------- Vidrio de la vasija ---------- */
const FRAG_VIDRIO = /* glsl */`
${GLSL_BASE}
${GLSL_CAMPO}
varying vec3 vP; varying vec3 vCam;
uniform float smqVida, smqQuema, smqBrillo; uniform vec3 smqFijado;
uniform vec3 smqBorde, smqPlasmaC, smqColorAnillo[3];
void main(){
  vec3 N = normalize(vec3(vP.x, 0., vP.z)), V = normalize(vCam - vP), R = reflect(-V, N);
  float nv = clamp(dot(N, V), 0., 1.), fr = pow(1. - nv, 3.2);
  float alto = smoothstep(.5, .62, vP.y)*smoothstep(2.5, 2.38, vP.y);
  vec3 col = smqBorde*(fr*.55 + .012);
  // el plasma ilumina el canto del vidrio desde dentro
  col += smqPlasmaC*fr*.55*smqBrillo;
  // reflejos de la sala: dos bandas verticales y las tiras del techo
  vec2 az = normalize(R.xz + 1e-5);
  float b1 = pow(max(dot(az, vec2(.94, .34)), 0.), 260.), b2 = pow(max(dot(az, vec2(-.55, .835)), 0.), 420.), b3 = pow(max(dot(az, vec2(.1, -.995)), 0.), 160.);
  float vert = .55 + .45*smoothstep(.6, 2.2, vP.y);
  col += vec3(.62, .56, 1.)*(b1*.30 + b2*.20 + b3*.12)*vert*alto;
  if (R.y > .02) {
    vec2 h = vP.xz + R.xz*(3. - vP.y)/R.y;
    col += vec3(.75, .68, 1.)*smoothstep(.16, .05, abs(abs(h.y) - 2.2))*smoothstep(5., 4., abs(h.x))*(.14 + fr*.5);
  }
  // los anillos se reflejan en el vidrio a su altura
  vec3 ga = exp(-cuad3((vP.y - YA)/.030)), gb = exp(-cuad3((vP.y - YA)/.11));
  for (int i = 0; i < 3; i++) col += smqColorAnillo[i]*(ga[i]*.16 + gb[i]*(.035 + .12*fr) + smqFijado[i]*gb[i]*.5);
  // manchas calientes donde los filamentos tocan la pared
  if (smqQuema > .01) {
    vec2 q = vP.xz*.97 - eje(vP.y);
    vec4 n = campo(q, length(q), vP.y);
    vec2 w = gira(vP.xz, -smqGiro*.7 + vP.y*1.4 + 1.7);
    vec4 m = textureLod(smqRuido, vec3(w.x*2.5, vP.y*1.05 - smqSube*1.6, w.y*2.5) + n.xyz*(.05 + .10*smqTurb), 0.)*2. - 1.;
    vec2 f = n.xy + m.xy*.24;
    float d2 = dot(f, f), foco = exp(-d2*70.), aura = exp(-d2*9.);
    float puls = .75 + .25*sin(smqGiro*9. + vP.y*4. + n.w*6.);
    vec3 hot = mix(vec3(1., .22, .42), vec3(1., .66, .52), foco);
    col += (hot*(aura*(.35 + .5*m.w*m.w)*.8 + foco*1.9) + vec3(1., .85, .85)*exp(-d2*260.)*2.2)*smqQuema*puls*alto;
    col += vec3(1., .35, .55)*smoothstep(.2, .8, n.z + m.w*.5)*smqQuema*.10*alto;      // vaho térmico
  }
  gl_FragColor = vec4(col, 1.);
  ${GLSL_SALIDA}
}`;

/* ---------- Pozo: intersección analítica del rayo con paredes, cornisas, columna y fondo ---------- */
const FRAG_POZO = /* glsl */`
${GLSL_BASE}
varying vec3 vP; varying vec3 vCam;
uniform sampler3D smqRuido;
uniform float smqT, smqR, smqH, smqSube, smqGiro, smqPlasmaI, smqFlujo;
uniform float smqNivel[6];                    // brillo de cada nivel de luces (0 = brocal)
uniform vec3 smqTira, smqC0, smqC1, smqC2;          // tiras de luz y colores del plasma (jirones, filamentos, núcleo)
const float RC = .50, RB = .75, RL = 1.40;  // columna, bobinas de la columna, borde de las cornisas
const float Z0 = .52, EL = .05, EB = .19;   // primera cornisa, canto de cornisa y alto de bobina
float azar(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
float raya(float x, float w, float f){ f = f*.75 + 1e-5; return (1. - smoothstep(w - f, w + f, abs(x)))*min(1., 2.*w/f + .15); }
void main(){
  vec3 rd = normalize(vP - vCam); rd.y = min(rd.y, -.02);
  vec2 o = vP.xz, d = rd.xz;
  float DZ = (smqH - Z0)/4.62;
  float a = max(dot(d, d), 1e-5), b = dot(o, d), oo = dot(o, o);
  // 0 pared · 1 fondo · 2 columna · 3 cornisa · 4 canto de cornisa · 5 bobina (tapa) · 6 bobina (canto) · 7 travesaño · 8 canto de travesaño
  float tH = (-b + sqrt(max(b*b - a*(oo - smqR*smqR), 0.)))/a; int id = 0;
  float t = (-smqH - vP.y)/rd.y; if (t < tH) { tH = t; id = 1; }
  float s = b*b - a*(oo - RC*RC);
  if (s > 0. && b < 0.) { t = (-b - sqrt(s))/a; if (t < tH) { tH = t; id = 2; } }
  s = b*b - a*(oo - RB*RB);
  if (s > 0. && b < 0.) {
    t = (-b - sqrt(s))/a; float z = -(vP.y + rd.y*t), k = (z - Z0 - .12)/DZ;
    if (t < tH && k > 0. && fract(k)*DZ < EB) { tH = t; id = 6; }
  }
  s = b*b - a*(oo - RL*RL);
  if (s > 0.) {
    t = (-b + sqrt(s))/a; float z = -(vP.y + rd.y*t), k = (z - Z0)/DZ;
    if (t > 0. && t < tH && k > 0. && fract(k)*DZ < EL) { tH = t; id = 4; }
  }
  for (int k = 0; k < 5; k++) {
    float zk = Z0 + float(k)*DZ;
    t = (-zk - vP.y)/rd.y; if (t > tH) break;
    vec2 q = o + d*t; float r = length(q);
    if (r > RL) { tH = t; id = 3; break; }
    vec2 g = abs(gira(q, float(k)*.55 + .35));
    if (min(g.x, g.y) < .045) { tH = t; id = 7; break; }
    float t2 = (-zk - .12 - vP.y)/rd.y;
    if (t2 < tH) {
      q = o + d*t2; r = length(q);
      if (r < RB) { tH = t2; id = 5; break; }
    }
    t2 = (-zk - .045 - vP.y)/rd.y;
    if (t2 < tH) { g = abs(gira(o + d*t2, float(k)*.55 + .35)); if (min(g.x, g.y) < .045) { tH = t2; id = 8; break; } }
  }

  vec3 h = vP + rd*tH;
  float z = -h.y, r = length(h.xz), th = atan(h.z, h.x);
  vec2 rad = h.xz/max(r, 1e-3), tg = vec2(-rad.y, rad.x);
  float fa = (abs(dot(dFdx(h.xz), tg)) + abs(dot(dFdy(h.xz), tg)))/max(r, .1), fy = fwidth(h.y);
  float fr = abs(dot(dFdx(h.xz), rad)) + abs(dot(dFdy(h.xz), rad));

  float ks = (z - Z0)/DZ, kn = floor(ks), u = z < Z0 ? z : (ks - kn)*DZ;    // nivel y distancia bajo su cornisa
  int nivel = int(clamp(kn + 1., 0., 5.));
  float nv = smqNivel[nivel];
  float bano = exp(-u*4.2)*nv;                                    // luz de la tira que cae por la pared
  float ub = fract((z - Z0 - .12)/DZ)*DZ;
  float ventana = z < Z0 + .12 ? 1. : smoothstep(EB, EB + .16, ub);          // tramos de columna a la vista
  float dColumna = max(r - RC, 0.);
  vec3 luzCol = (smqC0*1.1 + smqC1*.5)*smqPlasmaI*ventana;
  vec3 luzFondo = (smqC1*.9 + smqC2*.25)*smqPlasmaI*exp(-(smqH - z)*1.7);
  vec3 amb = vec3(.020, .015, .042)*exp(-z*1.1) + vec3(.0045, .003, .011);
  vec3 col = vec3(0.);

  // columna: la misma vasija sigue hacia abajo, con el núcleo visible en su eje
  float tc = -b/a; vec2 qc = o + d*tc; float dm = length(qc), yc = vP.y + rd.y*tc;

  if (id == 0) {
    float pa = th/TAU*30., ca = floor(pa), fp = pa - ca - .5, faP = fa*30./TAU;
    float az = azar(vec2(ca, kn + 9.)), az2 = azar(vec2(ca + 41., kn));
    float filas = az > .55 ? 3. : 2., pf = u/DZ*filas, cf = floor(pf), ff = pf - cf - .5;
    float az3 = azar(vec2(ca*3. + cf, kn*5. + 2.));
    vec3 alb = mix(vec3(.13, .10, .23), vec3(.24, .20, .38), az3);
    float junta = max(raya(abs(fp) - .5, .025, faP), raya(abs(ff) - .5, .025, fy/DZ*filas));
    float luzN = 1. - .28*fp;                                          // leve relieve del panel
    // tuberías verticales en algunos paneles
    if (az2 > .78) {
      float n = fract(fp*3. + .5)*2. - 1.;
      alb = vec3(.30, .24, .42)*(.25 + .75*sqrt(max(1. - n*n, 0.))); luzN = 1. + .5*n; junta = raya(fract(u*3.3) - .5, .03, fy*3.3)*.6;
    }
    alb *= 1. - .82*junta;
    vec3 L = smqTira*bano*2.1 + luzCol*.42*exp(-dColumna*.4) + luzFondo*1.5 + amb*5.;
    col = alb*L*luzN;
    // canto del forjado, justo bajo el brocal
    if (z < .10) col = mix(vec3(.10, .08, .17), vec3(.16, .13, .26), step(.5, fract(th/TAU*90.)))*(smqTira*nv*.9*exp(-z*9.) + amb*4.);
    // pilotos dispersos
    float pil = step(.90, az3)*raya(length(vec2(fp*TAU/30.*smqR, ff*DZ/filas)) , .011, max(fy, fa*smqR));
    col += pil*mix(vec3(.35, .75, 1.), vec3(1., .72, .40), step(.965, az3))*(.6 + .4*sin(smqT*1.3 + az*40.))*.9*(.25 + .75*nv);
  } else if (id == 1) {
    // fondo: remolino de plasma bajo una rejilla
    vec2 w = gira(h.xz, smqGiro*.5 - r*2.1);
    vec4 n = textureLod(smqRuido, vec3(w*.42, smqSube*.6), 0.)*2. - 1.;
    float br = exp(-r*1.25)*(1.2 + .9*n.z) + .30*smoothstep(.05, .7, n.z + n.w*.5);
    float aro = raya(fract(r*4.) - .5, .07, fr*4.), rayo = raya(fract(th/TAU*24.) - .5, .05, fa*24./TAU);
    col = (mix(smqC0, smqC1, clamp(br, 0., 1.))*br*1.6 + smqC2*exp(-r*r*5.)*2.2)*smqPlasmaI*(1. - .72*max(aro, rayo*step(.6, r)));
    col += smqC0*.03;
  } else if (id == 2) {
    float nvC = abs(dot(rad, normalize(-d))), franja = abs(fract(th/TAU*8.) - .5);
    float poste = 1. - smoothstep(.055 - fa*1.3, .055 + fa*1.3, franja);
    vec4 n = textureLod(smqRuido, vec3(.31, yc*.8 - smqSube*2.4, .77), 0.)*2. - 1.;
    vec4 nh = textureLod(smqRuido, vec3(gira(h.xz, smqGiro + h.y*2.)*1.1, h.y*.5 - smqSube).xzy, 0.)*2. - 1.;
    float rc = .060*(1. + .3*n.z), dn = abs(dm + n.x*.02);
    vec3 dentro = smqC2*exp(-cuad(dn/rc))*3.6 + smqC1*exp(-dn/(rc*3.))*1.1 + smqC0*(.30 + .55*smoothstep(-.3, .7, nh.z))*(.25 + .75*nvC);
    col = dentro*smqPlasmaI*(1. - .93*poste);
    col += smqTira*nv*.10*pow(1. - nvC, 2.) + vec3(.10, .085, .17)*poste*(smqTira*bano*1.6 + amb*6.);
  } else if (id == 3) {
    float cuerpo = raya(fract(th/TAU*120.) - .5, .16, fa*120./TAU);
    vec3 alb = mix(vec3(.20, .165, .32), vec3(.07, .055, .12), cuerpo*step(RL + .035, r)*step(r, smqR - .03));
    float luzU = smqNivel[int(clamp(kn, 0., 5.))];
    col = alb*(luzCol*.55*exp(-dColumna*.5) + smqTira*luzU*.30 + luzFondo*.6 + amb*7.);
    col += smqTira*nv*raya(r - RL - .010, .010, fr)*.9;
  } else if (id == 4) {
    float franja = smoothstep(EL*.12, EL*.3, u)*smoothstep(EL*.88, EL*.66, u);
    float seg = .86 + .14*sin(th*24. - smqFlujo*2. + kn);
    col = smqTira*nv*mix(.10, 2.3, franja)*seg;
  } else if (id == 5) {
    float gajo = raya(fract(th/TAU*18.) - .5, .06, fa*18./TAU);
    vec3 alb = mix(vec3(.17, .14, .27), vec3(.05, .04, .09), gajo);
    col = alb*(luzCol*1.5*exp(-dColumna*3.5) + smqTira*nv*.35 + amb*7.);
    col += smqTira*nv*raya(r - RB + .035, .008, fr)*1.2 + smqC0*smqPlasmaI*exp(-dColumna*16.)*.7;
  } else if (id == 6) {
    float dev = raya(fract(th/TAU*72.) - .5, .20, fa*72./TAU);
    float gajo = step(.80, abs(fract(th/TAU*18. + .5) - .5)*2.);
    vec3 alb = mix(mix(vec3(.30, .17, .22), vec3(.52, .33, .36), dev), vec3(.15, .12, .24), gajo);
    float cil = .35 + .65*max(dot(rad, -normalize(d)), 0.);
    col = alb*cil*(smqTira*(bano*1.5 + nv*.28) + luzFondo + amb*6.);
    col += smqTira*nv*raya(ub - EB*.5, .010, fy)*1.7;
  } else {
    vec3 alb = id == 7 ? vec3(.25, .21, .40) : vec3(.09, .07, .15);
    col = alb*(luzCol*.75*exp(-dColumna*.8) + smqTira*nv*.32 + luzFondo*.7 + amb*8.);
  }

  // aire: halo de la columna, bruma que se enciende hacia el fondo y oscurecimiento con la distancia
  float paso = tc > 0. && tc < tH ? dm : min(length(o), r);
  float niebla = exp(-tH*.17 - z*.10);
  vec3 bruma = (smqC0*.5 + smqC1*.12)*smqPlasmaI*(.018 + .42*pow(clamp(z/smqH, 0., 1.), 2.2)) + smqTira*nv*.012;
  col = col*niebla + bruma*(1. - niebla);
  col += smqC0*smqPlasmaI*exp(-max(paso - RC, 0.)*4.5)*.12*(1. - exp(-z*1.6));
  col += (trama(gl_FragCoord.xy) - .5)*.0025;
  gl_FragColor = vec4(max(col, 0.), 1.);
  ${GLSL_SALIDA}
}`;

/* ---------- Tiras luminosas fijas ---------- */
const CANAL = { collarin: 0, foso: 1, barandilla: 2, brocal: 3, baliza: 4, piloto: 5, electrodo: 6 };
const VERT_NEON = /* glsl */`
attribute vec3 aDatos; uniform vec3 smqCanal[7]; varying vec3 vC; varying vec3 vD;
void main(){ vC = smqCanal[int(aDatos.x + .5)]; vD = aDatos; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }`;
const FRAG_NEON = /* glsl */`
varying vec3 vC; varying vec3 vD; uniform float smqT;
void main(){
  float p = 1. - .6*vD.z*vD.z, w = 1.;
  if (vD.x < 1.5) w = .80 + .20*sin(vD.y*18.8496 - smqT*.9);                                   // la luz recorre despacio los collarines
  else if (vD.x > 4.5 && vD.x < 5.5) w = .55 + .45*sin(smqT*1.1 + vD.y*3.);
  gl_FragColor = vec4(vC*p*w, 1.);
  ${GLSL_SALIDA}
}`;

/* ---------- Tiras y muesca de los anillos ---------- */
const VERT_ANILLO = /* glsl */`
attribute vec3 aDatos; varying vec3 vD;
void main(){ vD = aDatos; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }`;
const FRAG_ANILLO = /* glsl */`
varying vec3 vD; uniform vec3 smqColor; uniform float smqEncendido, smqDes, smqDestello, smqCorre;
void main(){
  float p = 1. - .7*vD.z*vD.z; vec3 col;
  if (vD.x < 1.5) {
    // corriente que circula: segmentos suaves; al soltarse, estela detrás de la muesca y tramos que fallan
    float seg = fract(vD.y*36. - smqCorre);
    float pul = .62 + .38*smoothstep(0., .5, seg)*smoothstep(1., .72, seg);
    float cola = exp(-fract(1. - vD.y)*7.);
    float corte = 1. - smqDes*.75*step(.55, fract(sin(floor(vD.y*18.)*12.9898 + floor(smqCorre*1.7)*7.13)*43758.5));
    col = smqColor*(vD.x < .5 ? 1. : .55)*(pul*corte + cola*smqDes*2.2);
    col += vec3(.75, .95, 1.)*smqDestello*(1.6 + 1.2*pul);
  } else {
    col = mix(smqColor, vec3(1.), .38 + .3*p)*(1.9 + .7*smqDes) + vec3(.8, 1., .95)*smqDestello*4.;
  }
  gl_FragColor = vec4(col*p*smqEncendido, 1.);
  ${GLSL_SALIDA}
}`;

/* ---------- Arcos, láser de referencia y onda de realineado (cintas orientadas a la cámara) ---------- */
const VERT_ARCO = /* glsl */`
attribute vec3 aArco;     // x: 0..1 a lo largo · y: lado · z: índice
uniform mat4 smqAnillo[3]; uniform float smqT, smqActividad;
varying vec3 vA; varying float vF;
float h1(float n){ return fract(sin(n*12.9898 + 4.1414)*43758.5453); }
vec3 h3(float n){ return vec3(h1(n), h1(n + 17.3), h1(n + 41.7)) - .5; }
vec3 A, B; float amp, sem;
vec3 punto(float s){
  float k = s*18.;
  vec3 lento = mix(h3(floor(s*4.) + sem), h3(floor(s*4.) + 1. + sem), smoothstep(0., 1., fract(s*4.)));
  return mix(A, B, s) + (lento*1.5 + h3(floor(k + .5)*3.7 + sem*1.3)*.55)*amp*sqrt(max(sin(s*3.14159), 0.));
}
void main(){
  float id = aArco.z, turno = floor(smqT*(1.5 + .9*h1(id)) + id*.37), cuadro = floor(smqT*20.);
  float viva = step(h1(id*3.1 + turno*7.7), smqActividad*.85);
  sem = mod(cuadro, 997.)*1.37 + id*31.;
  float an = h1(turno*1.7 + id*5.3)*6.2831853 + (fract(smqT*1.5) - .5)*.25;
  int i = int(mod(id + turno, 3.));
  A = (smqAnillo[i]*vec4(cos(an)*.845, 0., sin(an)*.845, 1.)).xyz;
  if (mod(id, 4.) < 2.5) {        // del anillo al vidrio
    float a2 = atan(A.z, A.x) + (h1(turno + id*2.3) - .5)*.9;
    B = vec3(cos(a2)*.604, clamp(A.y + (h1(turno*2.1 + id) - .5)*.55, .6, 2.4), sin(a2)*.604); amp = .085;
  } else {                        // de un anillo al vecino
    int j = i == 2 ? 1 : i + 1; float a2 = an + (h1(turno + id*2.9) - .5)*.7;
    B = (smqAnillo[j]*vec4(cos(a2)*.86, 0., sin(a2)*.86, 1.)).xyz; amp = .15;
  }
  vec3 p = punto(aArco.x), q = punto(min(aArco.x + .0555, 1.001)), q0 = punto(max(aArco.x - .0555, 0.));
  vec4 v = modelViewMatrix*vec4(p, 1.), v1 = modelViewMatrix*vec4(q, 1.), v0 = modelViewMatrix*vec4(q0, 1.);
  vec2 tan2 = v1.xy/v1.z - v0.xy/v0.z; tan2 = normalize(tan2 + vec2(1e-6, 0.));
  v.xy += vec2(-tan2.y, tan2.x)*aArco.y*.026;
  vA = aArco; vF = viva*(.35 + .65*h1(cuadro*.73 + id*9.1));
  gl_Position = viva > .5 ? projectionMatrix*v : vec4(2., 2., 2., 1.);
}`;
const FRAG_ARCO = /* glsl */`
varying vec3 vA; varying float vF; uniform vec3 smqColor;
void main(){
  float v = abs(vA.y), n = exp(-v*v*70.), g = exp(-v*4.5)*(1. - v);
  float pie = 1. + 1.6*exp(-(1. - vA.x)*14.) + .8*exp(-vA.x*14.);
  gl_FragColor = vec4((vec3(1., .94, 1.)*n*3.4 + smqColor*g*1.15)*vF*pie, 1.);
  ${GLSL_SALIDA}
}`;
const VERT_LASER = /* glsl */`
attribute vec2 aLado; varying vec2 vL; varying float vY;
void main(){
  vec4 v = modelViewMatrix*vec4(position, 1.);
  vL = aLado; vY = position.y; v.x += aLado.x*.014;
  gl_Position = projectionMatrix*v;
}`;
const FRAG_LASER = /* glsl */`
varying vec2 vL; varying float vY; uniform vec3 smqColorAnillo[3]; uniform float smqT, smqEncendido; uniform vec3 smqAlineado;
void main(){
  int i = vY < 1.225 ? 0 : vY < 1.775 ? 1 : 2;
  float v = abs(vL.x), n = exp(-v*v*26.)*.55 + exp(-v*3.)*(1. - v)*.12;
  float extremos = smoothstep(0., .04, vL.y)*smoothstep(1., .96, vL.y);
  float cerca = exp(-abs(vY - (i == 0 ? .95 : i == 1 ? 1.5 : 2.05))*9.);
  float pulso = .8 + .2*sin(vY*42. - smqT*3.);
  gl_FragColor = vec4(smqColorAnillo[i]*n*pulso*extremos*(.38 + .8*cerca*smqAlineado[i])*smqEncendido, 1.);
  ${GLSL_SALIDA}
}`;
const VERT_ONDA = /* glsl */`
attribute vec3 aOnda; uniform mat4 smqAnillo[3]; uniform vec3 smqFijado; varying vec2 vQ; varying float vF;
void main(){
  int i = int(aOnda.z + .5); float f = smqFijado[i];
  vF = f; vQ = aOnda.xy;
  vec4 p = smqAnillo[i]*vec4(aOnda.x*1.75, 0., aOnda.y*1.75, 1.);
  gl_Position = f > .01 ? projectionMatrix*modelViewMatrix*vec4(p.xyz, 1.) : vec4(2., 2., 2., 1.);
}`;
const FRAG_ONDA = /* glsl */`
varying vec2 vQ; varying float vF;
void main(){
  float r = length(vQ)*1.75, frente = .98 + (1. - vF)*.72;
  float o = exp(-pow((r - frente)*18., 2.)) + .35*smoothstep(frente - .4, frente, r)*step(r, frente);
  o *= smoothstep(1.75, 1.5, r)*smoothstep(.90, .99, r);
  gl_FragColor = vec4(vec3(.55, .95, .95)*o*vF*vF*1.5, 1.);
  ${GLSL_SALIDA}
}`;

/* ---------- Partículas ---------- */
const VERT_CHISPAS = /* glsl */`
attribute vec4 aAzar; uniform float smqT, smqActividad, smqEscala; varying float vI; varying float vM;
float h1(float n){ return fract(sin(n*12.9898 + 4.1414)*43758.5453); }
void main(){
  float per = .55 + .75*aAzar.x, c = smqT/per + aAzar.y, k = floor(c), f = fract(c), s = k*3.17 + aAzar.z*97.;
  float viva = step(h1(s), smqActividad*.8), an = h1(s + 1.3)*6.2831853, ya = .95 + .55*floor(h1(s + 2.9)*3.);
  float ti = f*per; vec3 dir = vec3(cos(an), 0., sin(an));
  float r0 = h1(s + 4.7) > .5 ? .625 : .85;
  vec3 v = dir*(.25 + .9*h1(s + 5.1)) + vec3(h1(s + 6.3) - .5, .4 + 1.1*h1(s + 7.7), h1(s + 8.9) - .5)*vec3(.9, 1., .9);
  vec3 p = dir*r0 + vec3(0., ya + (h1(s + 9.7) - .5)*.2, 0.) + v*ti + vec3(0., -2.2, 0.)*ti*ti;
  vec4 m = modelViewMatrix*vec4(p, 1.);
  vI = viva*(1. - f)*(1. - f); vM = f;
  gl_Position = viva > .5 && p.y > 0. ? projectionMatrix*m : vec4(2., 2., 2., 1.);
  gl_PointSize = clamp(smqEscala*.018*(1. - .5*f)/max(-m.z, .1), 1., 14.);
}`;
const FRAG_CHISPAS = /* glsl */`
varying float vI; varying float vM;
void main(){
  float d = length(gl_PointCoord - .5)*2., g = exp(-d*d*5.)*smoothstep(1., .6, d);
  gl_FragColor = vec4(mix(vec3(1., .93, .92), vec3(1., .48, .62), vM)*g*vI*3.2, 1.);
  ${GLSL_SALIDA}
}`;
const VERT_MOTAS = /* glsl */`
attribute vec4 aAzar; uniform float smqSubeM, smqEscala, smqGiro; varying float vI;
void main(){
  float f = fract(aAzar.y + smqSubeM*(.6 + .8*aAzar.z)), an = aAzar.x*6.2831853 + sin(f*5. + aAzar.w*6.)*.12 + f*.5;
  float r = mix(1.05, 1.52, aAzar.w) + .06*sin(f*7. + aAzar.x*20.);
  vec4 m = modelViewMatrix*vec4(cos(an)*r, f*1.9, sin(an)*r, 1.);
  vI = smoothstep(0., .08, f)*pow(1. - f, 1.6)*(.4 + .6*aAzar.z);
  gl_Position = projectionMatrix*m;
  gl_PointSize = clamp(smqEscala*(.006 + .010*aAzar.z)/max(-m.z, .2), 1., 12.);
}`;
const FRAG_MOTAS = /* glsl */`
varying float vI; uniform vec3 smqColor;
void main(){
  float d = length(gl_PointCoord - .5)*2.;
  gl_FragColor = vec4(smqColor*exp(-d*d*4.)*smoothstep(1., .7, d)*vI, 1.);
  ${GLSL_SALIDA}
}`;

/* ---------- Metal: acabado por vértice, bobinado en el shader y luz lineal de la columna de plasma ---------- */
function materialMetal(u, entorno) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMap: entorno || null, envMapIntensity: 0.95 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { smqRuido: u.smqRuido, smqOrigen: u.smqOrigen, smqLineal: u.smqLineal, smqDetalle: u.smqDetalle });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aAcabado; varying vec3 vAcabado; varying vec3 vObj; varying vec3 vTang;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAcabado = aAcabado; vObj = position; vTang = normalMatrix*vec3(-position.z, 0., position.x);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', /* glsl */`#include <common>
        precision highp sampler3D;
        varying vec3 vAcabado; varying vec3 vObj; varying vec3 vTang;
        uniform sampler3D smqRuido; uniform vec3 smqOrigen, smqLineal; uniform float smqDetalle;`)
      .replace('#include <roughnessmap_fragment>', /* glsl */`
        float rObj = length(vObj.xz);
        vec4 suc = textureLod(smqRuido, vObj*vec3(1.7, 2.3, 1.7), 0.)*2. - 1.;                      // manchas suaves
        float torneado = textureLod(smqRuido, vec3(rObj*9., vObj.y*9., .4), 0.).a*2. - 1.;           // surcos de torno
        float roughnessFactor = clamp(vAcabado.x*(1. + .22*suc.z + .16*suc.w + .22*torneado), .08, 1.);
        diffuseColor.rgb *= 1. + .10*suc.w + .07*torneado;`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vAcabado.y;')
      .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
        if (vAcabado.z > .5) {
          float hilo = atan(vObj.z, vObj.x)*216. + atan(vObj.y, rObj - ${R_ANILLO.toFixed(2)});
          float px = length(fwidth(vObj))*216./${R_ANILLO.toFixed(2)};
          float ve = 1. - smoothstep(1.2, 3.6, px), s = sin(hilo)*.85*ve;
          normal = normalize(normal*sqrt(1. - s*s) + normalize(vTang)*s);
          diffuseColor.rgb *= mix(.72, .42 + .58*(.5 + .5*cos(hilo)), ve);
        }`)
      .replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
        {
          vec3 P = -vViewPosition, Vv = normalize(vViewPosition);
          vec3 e0 = (viewMatrix*vec4(smqOrigen + vec3(0., .62, 0.), 1.)).xyz - P, ed = (viewMatrix*vec4(0., 1.76, 0., 0.)).xyz;
          float l2 = dot(ed, ed);
          vec3 ld = e0 + ed*clamp(-dot(e0, ed)/l2, 0., 1.); float dd = length(ld);
          float nl = clamp((dot(normal, ld)/dd + .18)/1.18, 0., 1.);
          vec3 luzL = diffuseColor.rgb*nl*nl*(1. - .55*metalnessFactor)*.55/(dd + .35);
          if (smqDetalle > .5) {
            vec3 Rr = reflect(-Vv, normal); float re = dot(Rr, ed);
            vec3 ls = e0 + ed*clamp((dot(Rr, e0)*re - dot(e0, ed))/max(l2 - re*re, 1e-3), 0., 1.);
            float ds = length(ls); ls /= ds;
            float al = max(roughnessFactor*roughnessFactor, .02), al2 = min(al + .05/ds, 1.);
            vec3 Hh = normalize(ls + Vv); float nh = clamp(dot(normal, Hh), 0., 1.), dg = nh*nh*(al*al - 1.) + 1.;
            vec3 F0 = mix(vec3(.04), diffuseColor.rgb, metalnessFactor);
            F0 += (1. - F0)*pow(1. - clamp(dot(Hh, Vv), 0., 1.), 5.);
            luzL += F0*(al/al2)*al*al/(3.1416*dg*dg)*clamp(dot(normal, ls), 0., 1.)*.16/(ds + .2);
          }
          totalEmissiveRadiance += min(luzL, vec3(3.))*smqLineal;
        }`);
  };
  m.customProgramCacheKey = () => 'reactor-metal';
  m.userData.ilumTipo = 'propio';                      // acabado propio (módulo de iluminación)
  return m;
}

/* =====================================================================================
   Geometría
   ===================================================================================== */
const hexagono = () => new THREE.CylinderGeometry(1, 1, 1, 6);

// Collarín inferior; el superior es el mismo reflejado contra el techo
function forjarCollarin() {
  const f = new Forja();
  f.torno([
    [0.88, 0.0],
    [1.0, 0.0, M.oscuro], [1.0, 0.050, M.metal], [0.988, 0.064, M.bisel], [0.936, 0.064, M.metal],      // zócalo
    [0.922, 0.078, M.oscuro], [0.922, 0.128, M.negro], [0.936, 0.140, M.oscuro],                         // ranura luminosa
    [0.956, 0.140, M.oscuro], [0.966, 0.150, M.bisel], [0.966, 0.350, M.oscuro], [0.950, 0.366, M.bisel],  // tambor
    [0.902, 0.366, M.metal], [0.892, 0.376, M.oscuro], [0.892, 0.398, M.oscuro], [0.880, 0.410, M.bisel],  // cubierta
    [0.812, 0.410, M.metal], [0.804, 0.402, M.bisel], [0.804, 0.380, M.negro], [0.752, 0.380, M.negro],    // foso luminoso
    [0.752, 0.452, M.oscuro], [0.740, 0.466, M.bisel], [0.692, 0.466, M.metal], [0.676, 0.490, M.bisel],
    [0.676, 0.512, M.metal], [0.668, 0.520, M.bisel], [0.618, 0.520, M.oscuro], [0.604, 0.534, M.goma],    // junta del vidrio
    [0.588, 0.534, M.goma], [0.588, 0.500, M.goma],
    [0.500, 0.500, M.oscuro], [0.486, 0.514, M.bisel], [0.380, 0.514, M.metal], [0.366, 0.500, M.bisel],   // electrodo
    [0.330, 0.500, M.negro], [0.318, 0.540, M.oscuro], [0.306, 0.550, M.bisel], [0.230, 0.556, M.metal],
    [0.150, 0.604, M.claro], [0.138, 0.612, M.bisel], [0.112, 0.612, M.claro], [0.090, 0.590, M.negro], [0.0, 0.570, M.negro],
  ]);
  const hex = hexagono();
  const tornillos = (n, r, y, t, desfase = 0) => { for (let i = 0; i < n; i++) { const a = desfase + i / n * TAU; f.geo(hex, escala(enCirculo(a, r, y + t * 0.35), t, t * 0.9, t), M.claro); } };
  tornillos(36, 0.962, 0.064, 0.0095); tornillos(24, 0.926, 0.366, 0.0125, 0.06); tornillos(18, 0.846, 0.410, 0.0150); tornillos(24, 0.716, 0.466, 0.0095);
  // aletas entre la cubierta y el foso
  for (let i = 0; i < 18; i++) f.bloque(0.018, 0.026, 0.060, 0.005, enCirculo((i + 0.5) / 18 * TAU, 0.846, 0.420), M.oscuro);
  // zapatas de los montantes
  for (let i = 0; i < 6; i++) f.bloque(0.078, 0.062, 0.060, 0.012, enCirculo(grados(30 + i * 60), 0.662, 0.535), M.metal);
  hex.dispose();
  return f;
}

function forjarBoquilla(f, a, y, rTubo, rBrida) {
  const cil = (r0, r1, d0, d1, m, segs = 28) => { const g = new THREE.CylinderGeometry(r1, r0, d1 - d0, segs); f.geo(g, haciaFuera(a, (d0 + d1) / 2, y), m); g.dispose(); };
  cil(rBrida * 1.12, rBrida * 1.12, 0.95, 0.988, M.metal); cil(rBrida * 1.12, rBrida * 0.98, 0.988, 1.0, M.bisel);
  cil(rTubo * 1.18, rTubo, 0.99, 1.035, M.claro); cil(rTubo, rTubo, 1.03, 1.095, M.cobre);
  cil(rBrida * 0.96, rBrida, 1.088, 1.094, M.bisel); cil(rBrida, rBrida, 1.094, 1.112, M.claro); cil(rBrida, rBrida * 0.95, 1.112, R_BOQUILLA, M.bisel);
  cil(rTubo * 0.8, rTubo * 0.8, R_BOQUILLA - 0.004, R_BOQUILLA + 0.0008, M.negro);
  const hex = hexagono();
  for (let i = 0; i < 8; i++) {
    const b = (i + 0.5) / 8 * TAU, m = haciaFuera(a, 1.082, y).multiply(new THREE.Matrix4().makeTranslation(Math.cos(b) * rBrida * 0.8, 0, Math.sin(b) * rBrida * 0.8));
    f.geo(hex, escala(m, 0.0095, 0.014, 0.0095), M.bisel);
  }
  hex.dispose();
}

// Paneles atornillados sobre el tambor, dejando sitio a las boquillas
function forjarPaneles(f, neon, y0, y1, placas, arriba) {
  const hex = hexagono();
  placas.forEach(({ a, semi, boquilla }, i) => {
    f.placa(0.960, 0.982, y0, y1, a, semi, 0.007, boquilla ? M.oscuro : M.metal, M.bisel);
    for (const sa of [-1, 1]) for (const y of [y0 + 0.018, y1 - 0.018]) f.geo(hex, escala(haciaFuera(a + sa * (semi - 0.022), 0.984, y), 0.0062, 0.006, 0.0062), M.claro);
    if (boquilla) return;
    const e = radial(a), t = [-e.z, 0, e.x];
    const pone = (da, y, w, h, canal) => { const b = radial(a + da), tb = [-b.z * w, 0, b.x * w]; neon.marca([b.x * 0.9832, y, b.z * 0.9832], tb, [0, h, 0], canal); };
    if (i % 3 === 0) for (let k = -3; k <= 3; k++) f.placa(0.978, 0.9835, y0 + 0.045, y1 - 0.045, a + k * 0.034, 0.010, 0.001, M.negro, M.negro, 1);   // rejilla de ventilación
    else { f.placa(0.978, 0.988, (y0 + y1) / 2 - 0.030, (y0 + y1) / 2 + 0.030, a, semi * 0.52, 0.004, M.oscuro, M.metal, 4); for (let k = -1; k <= 1; k++) { const b = radial(a + k * 0.032); neon.marca([b.x * 0.9886, (y0 + y1) / 2, b.z * 0.9886], [t[0] * 0.007, 0, t[2] * 0.007], [0, 0.004, 0], CANAL.piloto); } }
    pone(semi - 0.055, arriba ? y0 + 0.018 : y1 - 0.018, 0.016, 0.0035, CANAL.piloto);
  });
  hex.dispose();
}

function construirEstatico(R) {
  const f = new Forja(), neon = new Neon(), collarin = forjarCollarin();
  f.fusionar(collarin); f.fusionar(collarin, 3);
  // tambores: paneles y boquillas
  const p = (g, semi = 11, boquilla = false) => ({ a: grados(g), semi: grados(semi), boquilla });
  forjarPaneles(f, neon, 0.168, 0.334, [p(0), p(30), p(60), p(120), p(150), p(180), p(210), p(270), p(330), p(-115, 11, true), p(-65, 11, true), p(90, 11, true)], false);
  forjarPaneles(f, neon, 2.666, 2.832, [p(0), p(30), p(60), p(90), p(180), p(270), p(300), p(330), p(135, 14, true), p(-135, 14, true)], true);
  for (const a of BOQUILLAS.refrigerante) forjarBoquilla(f, a, 0.25, 0.066, 0.108);
  forjarBoquilla(f, BOQUILLAS.combustible, 0.25, 0.060, 0.100);
  for (const a of BOQUILLAS.conductos) forjarBoquilla(f, a, 2.75, 0.092, 0.125);
  // pletina contra el techo
  f.torno([[1.16, 3.0], [1.0, 2.976, M.metal]].reverse().map((q, i) => i ? [q[0], q[1], M.oscuro] : q), { segs: 96 });
  // vasija: montantes y aros de refuerzo
  for (let i = 0; i < 6; i++) {
    const a = grados(30 + i * 60);
    f.bloque(0.034, 1.96, 0.040, 0.008, enCirculo(a, 0.652, 1.5), M.oscuro, M.claro);
    f.bloque(0.012, 1.90, 0.014, 0.004, enCirculo(a, 0.676, 1.5), M.claro);
  }
  const plano = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  const toro = (r, t, y, m, sr = 8, st = 128) => { const g = new THREE.TorusGeometry(r, t, sr, vueltas(st)); f.geo(g, new THREE.Matrix4().makeTranslation(0, y, 0).multiply(plano), m); g.dispose(); };
  for (const y of [1.225, 1.775]) toro(0.622, 0.0065, y, M.claro, 6, 96);
  // brocal con franjas de aviso y pasarela perimetral
  f.torno([[1.735, 0.0], [1.735, 0.016, M.metal], [1.712, 0.036, M.bisel], [1.700, 0.036, M.oscuro]], { segs: 120 });
  f.torno([[R + 0.012, 0.036], [R, 0.026, M.bisel], [R, 0.0, M.oscuro]], { segs: 120 });
  for (let i = 0, n = 104; i < n; i++) {
    const q = (k, l) => { const a = (k + l * 1.1) / n * TAU, r = l ? 1.700 : R + 0.012; return [Math.cos(a) * r, 0.036, Math.sin(a) * r]; };
    f.cara([q(i, 0), q(i + 1, 0), q(i + 1, 1), q(i, 1)], [0, 1, 0], i % 2 ? M.ambar : M.marca);
  }
  f.torno([[1.915, 0.0], [1.915, 0.007, M.metal], [1.905, 0.012, M.bisel], [1.795, 0.012, M.oscuro], [1.785, 0.007, M.bisel], [1.785, 0.0, M.metal]], { segs: 120 });
  // cuatro brazos que sostienen el núcleo sobre el pozo
  const hex = hexagono();
  for (let i = 0; i < 4; i++) {
    const a = grados(45 + i * 90);
    f.bloque(0.150, 0.050, 0.690, 0.010, enCirculo(a, 1.325, 0.034), M.oscuro);
    for (const s of [-1, 1]) f.bloque(0.020, 0.030, 0.660, 0.006, enCirculo(a, 1.325, 0.070).multiply(new THREE.Matrix4().makeTranslation(s * 0.056, 0, 0)), M.metal);
    for (const s of [-1, 1]) for (const r of [1.030, 1.640]) f.geo(hex, escala(enCirculo(a, r, 0.064).multiply(new THREE.Matrix4().makeTranslation(s * 0.022, 0, 0)), 0.011, 0.012, 0.011), M.claro);
  }
  // barandilla
  const poste = new THREE.CylinderGeometry(0.0155, 0.0155, 1.03, 12), base = new THREE.CylinderGeometry(0.036, 0.042, 0.014, 18), nudo = new THREE.CylinderGeometry(0.0225, 0.0225, 0.05, 12);
  for (let i = 0; i < 12; i++) {
    const a = grados(7 + i * 30);
    f.geo(poste, enCirculo(a, R_BARANDILLA, 0.527), M.metal); f.geo(base, enCirculo(a, R_BARANDILLA, 0.018), M.oscuro);
    f.geo(nudo, enCirculo(a, R_BARANDILLA, 0.55), M.claro); f.geo(nudo, enCirculo(a, R_BARANDILLA, 1.018), M.claro);
  }
  toro(R_BARANDILLA, 0.0125, 0.55, M.metal, 8, 120); toro(R_BARANDILLA, 0.0215, 1.05, M.claro, 12, 144);
  // emisores del láser de referencia
  for (const y of [0.392, 2.608]) { f.bloque(0.060, 0.050, 0.115, 0.008, enCirculo(0, 1.010, y), M.oscuro); }
  [poste, base, nudo, hex].forEach(g => g.dispose());

  // luces fijas
  for (const s of [y => y, y => 3 - y]) {
    neon.cinta(0.9232, s(0.088), s(0.118), CANAL.collarin);
    neon.corona(0.760, 0.796, s(0.3815), CANAL.foso);
    neon.corona(0.092, 0.111, s(0.6125), CANAL.electrodo, 40);
    neon.corona(0.334, 0.362, s(0.5012), CANAL.electrodo, 64);
    for (let i = 0; i < 6; i++) { const a = grados(i * 60), e = radial(a); neon.marca([e.x * 0.9672, s(0.342), e.z * 0.9672], [-e.z * 0.045, 0, e.x * 0.045], [0, 0.0045, 0], CANAL.baliza); }
  }
  neon.cinta(R - 0.0006, 0.008, 0.021, CANAL.brocal, 120);
  neon.cinta(R_BARANDILLA - 0.0200, 1.037, 1.047, CANAL.barandilla, 144);
  return { metal: f.acabar(), neon: neon.acabar() };
}

// Un anillo magnético en sus ejes locales: bobinado, abrazaderas, canal luminoso y muesca en +X
function construirAnillo() {
  const f = new Forja(), neon = new Neon();
  const bob = new THREE.TorusGeometry(R_ANILLO, 0.052, 12, vueltas(144));
  f.geo(bob, new THREE.Matrix4().makeRotationX(Math.PI / 2), M.cobre, 1); bob.dispose();
  const hex = hexagono();
  for (let i = 1; i < 12; i++) {
    const a = i / 12 * TAU;
    f.bloque(0.086, 0.128, 0.128, 0.018, enCirculo(a, R_ANILLO, 0), M.oscuro, M.metal);
    f.bloque(0.040, 0.142, 0.112, 0.012, enCirculo(a, R_ANILLO, 0), M.metal);
    for (const s of [-1, 1]) for (const t of [-1, 1]) f.geo(hex, escala(enCirculo(a, R_ANILLO + t * 0.034, s * 0.066).multiply(new THREE.Matrix4().makeTranslation(0.031, 0, 0)), 0.0065, 0.008, 0.0065), M.claro);
  }
  // canales de las tiras luminosas: exterior e interior, más dos aros de cierre
  f.torno([[0.958, -0.034], [0.982, -0.034, M.oscuro], [0.990, -0.026, M.bisel], [0.990, -0.013, M.claro], [0.981, -0.013, M.oscuro], [0.981, 0.013, M.negro], [0.990, 0.013, M.oscuro], [0.990, 0.026, M.claro], [0.982, 0.034, M.bisel], [0.958, 0.034, M.oscuro]], { segs: 120 });
  f.torno([[0.884, 0.022], [0.858, 0.022, M.oscuro], [0.852, 0.016, M.bisel], [0.852, -0.016, M.negro], [0.858, -0.022, M.bisel], [0.884, -0.022, M.oscuro]], { segs: 96 });
  for (const y of [-0.060, 0.060]) { const g = new THREE.TorusGeometry(R_ANILLO, 0.0075, 6, vueltas(120)); f.geo(g, new THREE.Matrix4().makeTranslation(0, y, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)), M.metal); g.dispose(); }
  // carro de la muesca
  f.bloque(0.150, 0.182, 0.176, 0.026, enCirculo(0, 0.927, 0), M.metal, M.bisel);
  for (const s of [-1, 1]) f.bloque(0.030, 0.200, 0.192, 0.014, enCirculo(0, 0.927, 0).multiply(new THREE.Matrix4().makeTranslation(s * 0.048, 0, 0)), M.oscuro, M.claro);
  hex.dispose();
  neon.cinta(0.9822, -0.0115, 0.0115, 0, 144);
  neon.cinta(0.8514, -0.0085, 0.0085, 1, 120);
  // muesca: cinturón de luz que abraza el carro por sus cuatro caras, visible desde cualquier ángulo
  const x0 = 0.927 - 0.0888, x1 = 0.927 + 0.0888, yy = 0.0918, w = 0.0115;
  neon.marca([x1, 0, 0], [0, 0.064, 0], [0, 0, w], 2); neon.marca([x0, 0, 0], [0, 0.064, 0], [0, 0, w], 2);
  for (const s of [-1, 1]) {
    neon.marca([0.927, s * yy, 0], [0.062, 0, 0], [0, 0, w], 2);
    neon.marca([(x1 + 0.927 + 0.062) / 2, s * (yy + 0.064) / 2, 0], [(x1 - 0.989) / 2, -s * (yy - 0.064) / 2, 0], [0, 0, w], 2);
    neon.marca([(x0 + 0.927 - 0.062) / 2, s * (yy + 0.064) / 2, 0], [(x0 - 0.865) / 2, -s * (yy - 0.064) / 2, 0], [0, 0, w], 2);
  }
  return { metal: f.acabar(), neon: neon.acabar() };
}

/* ---------- Color del plasma en JS (misma rampa que GLSL_RAMPA_PLASMA, lineal) ---------- */
const RAMPA = [[0.32, 0.16, 0.85], [0.86, 0.30, 0.95], [1.0, 0.80, 1.0], [0.85, 0.93, 1.0]];
function rampa(t, c) {
  t = clamp01(t);
  const [i, k] = t < 0.4 ? [0, t / 0.4] : t < 0.75 ? [1, (t - 0.4) / 0.35] : [2, (t - 0.75) / 0.25];
  c.r = lerp(RAMPA[i][0], RAMPA[i + 1][0], k); c.g = lerp(RAMPA[i][1], RAMPA[i + 1][1], k); c.b = lerp(RAMPA[i][2], RAMPA[i + 1][2], k);
  return c;
}
const escalon = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/* =====================================================================================
   Fábrica
   ===================================================================================== */
export function crearReactor({ calidad = 'alta', entorno = null, radioPozo = 1.6, profundidadPozo = 4.5 } = {}) {
  const group = new THREE.Group(); group.name = 'reactor';
  densidad = porCalidad(calidad, [.5, .65, .75]);
  const u = {     // uniformes compartidos por varios materiales
    smqRuido: { value: crearRuido3D(porCalidad(calidad, [48, 64, 64])) },
    smqT: { value: 0 }, smqGiro: { value: 0 }, smqSube: { value: 0 }, smqTurb: { value: 0 }, smqRadio: { value: 0.4 },
    smqDesvio: { value: [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()] }, smqCintura: { value: new THREE.Vector3() },
    smqFijado: { value: new THREE.Vector3() }, smqVida: { value: 1 }, smqBrillo: { value: 1 }, smqTemp: { value: 0.5 },
    smqColorAnillo: { value: [new THREE.Color(), new THREE.Color(), new THREE.Color()] },
    smqAnillo: { value: [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()] },
    smqOrigen: { value: new THREE.Vector3() }, smqLineal: { value: new THREE.Color() }, smqDetalle: { value: 1 },
    smqActividad: { value: 0 }, smqEscala: { value: 900 },
  };
  const aditivo = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false };
  const malla = (geo, mat, orden = 0, padre = group) => { const m = new THREE.Mesh(geo, mat); m.renderOrder = orden; padre.add(m); return m; };

  /* ---- metal y luces fijas ---- */
  const fijo = construirEstatico(radioPozo);
  const metal = materialMetal(u, entorno);
  malla(fijo.metal, metal);
  const canales = Array.from({ length: 7 }, () => new THREE.Color(0));
  malla(fijo.neon, new THREE.ShaderMaterial({ vertexShader: VERT_NEON, fragmentShader: FRAG_NEON, uniforms: { smqCanal: { value: canales }, smqT: u.smqT }, side: THREE.DoubleSide, toneMapped: false }));

  /* ---- pozo ---- */
  const niveles = [1, 1, 1, 1, 1, 1];
  const c0 = new THREE.Color(), c1 = new THREE.Color(), c2 = new THREE.Color(), cTira = new THREE.Color();
  const smqPozo = {
    smqRuido: u.smqRuido, smqT: u.smqT, smqSube: u.smqSube, smqGiro: u.smqGiro, smqR: { value: radioPozo }, smqH: { value: profundidadPozo },
    smqPlasmaI: { value: 1 }, smqFlujo: { value: 0 }, smqNivel: { value: niveles }, smqTira: { value: cTira }, smqC0: { value: c0 }, smqC1: { value: c1 }, smqC2: { value: c2 },
  };
  const gPozo = new THREE.RingGeometry(0.9, radioPozo + 0.004, 96, 1); gPozo.rotateX(-Math.PI / 2); gPozo.translate(0, 0.003, 0);
  malla(gPozo, new THREE.ShaderMaterial({ vertexShader: VERT_OBJETO, fragmentShader: FRAG_POZO, uniforms: smqPozo, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));

  /* ---- plasma y vidrio ---- */
  const smqPlasma = {
    smqRuido: u.smqRuido, smqGiro: u.smqGiro, smqSube: u.smqSube, smqTurb: u.smqTurb, smqRadio: u.smqRadio, smqDesvio: u.smqDesvio, smqCintura: u.smqCintura, smqFijado: u.smqFijado,
    smqVida: u.smqVida, smqBrillo: u.smqBrillo, smqTemp: u.smqTemp,
    smqPasos: { value: 48 }, smqFino: { value: 1 }, smqCuadro: { value: 0 }, smqNucleo: { value: 0.06 }, smqTecho: { value: 2.6 }, smqTope: { value: 3 },
  };
  const plasma = malla(new THREE.CylinderGeometry(R_INTERIOR, R_INTERIOR, Y_ALTA - Y_BAJA, 64, 1, true).translate(0, 1.5, 0), new THREE.ShaderMaterial({
    vertexShader: VERT_PLASMA, fragmentShader: FRAG_PLASMA, uniforms: smqPlasma, transparent: true, depthWrite: false, toneMapped: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  }), 2);
  const cBorde = new THREE.Color(PALETA.lavanda), cPlasma = new THREE.Color(), smqQuema = { value: 0 };
  const vasija = malla(new THREE.CylinderGeometry(R_VASIJA, R_VASIJA, Y_ALTA - Y_BAJA + 0.04, 72, 1, true).translate(0, 1.5, 0), new THREE.ShaderMaterial({
    vertexShader: VERT_OBJETO, fragmentShader: FRAG_VIDRIO, ...aditivo,
    uniforms: { smqRuido: u.smqRuido, smqGiro: u.smqGiro, smqSube: u.smqSube, smqTurb: u.smqTurb, smqRadio: u.smqRadio, smqDesvio: u.smqDesvio, smqCintura: u.smqCintura, smqFijado: u.smqFijado,
      smqVida: u.smqVida, smqBrillo: u.smqBrillo, smqQuema, smqBorde: { value: cBorde }, smqPlasmaC: { value: cPlasma }, smqColorAnillo: u.smqColorAnillo },
  }), 3);
  vasija.name = 'vasija';

  /* ---- anillos ---- */
  const piezaAnillo = construirAnillo();
  const gGolpe = new THREE.TorusGeometry(R_ANILLO, 0.1, 6, 28).rotateX(Math.PI / 2), mGolpe = new THREE.MeshBasicMaterial({ visible: false });
  const anillos = Y_ANILLO.map((y, i) => {
    const g = new THREE.Group(); g.name = `anillo-${i + 1}`; g.position.y = y; group.add(g);
    malla(piezaAnillo.metal, metal, 0, g);
    const smqA = { smqColor: { value: u.smqColorAnillo.value[i] }, smqEncendido: { value: 1 }, smqDes: { value: 0 }, smqDestello: { value: 0 }, smqCorre: { value: i * 0.33 } };
    malla(piezaAnillo.neon, new THREE.ShaderMaterial({ vertexShader: VERT_ANILLO, fragmentShader: FRAG_ANILLO, uniforms: smqA, side: THREE.DoubleSide, toneMapped: false }), 0, g);
    const golpe = malla(gGolpe, mGolpe, 0, g); golpe.name = g.name; golpe.userData.anillo = i;
    g.userData = { u: smqA, des: 0, vel: 0, prec: i * 2.1, fijadoAntes: 0, destello: 0, golpe };
    return g;
  });

  /* ---- arcos, láser, onda y partículas ---- */
  const nArcos = porCalidad(calidad, [6, 9, 12]), pArco = 18;
  const gArcos = new THREE.BufferGeometry();
  {
    const d = [], idx = [];
    for (let a = 0; a < nArcos; a++) for (let j = 0; j <= pArco; j++) { const k = d.length / 3; d.push(j / pArco, -1, a, j / pArco, 1, a); if (j < pArco) idx.push(k, k + 1, k + 3, k, k + 3, k + 2); }
    gArcos.setAttribute('position', new THREE.BufferAttribute(new Float32Array(d.length), 3));
    gArcos.setAttribute('aArco', new THREE.Float32BufferAttribute(d, 3)); gArcos.setIndex(idx);
    gArcos.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, 0), 1.6);
  }
  const cArco = new THREE.Color();
  const arcos = malla(gArcos, new THREE.ShaderMaterial({ vertexShader: VERT_ARCO, fragmentShader: FRAG_ARCO, uniforms: { smqAnillo: u.smqAnillo, smqT: u.smqT, smqActividad: u.smqActividad, smqColor: { value: cArco } }, side: THREE.DoubleSide, ...aditivo }), 2);

  const gLaser = new THREE.BufferGeometry();
  gLaser.setAttribute('position', new THREE.Float32BufferAttribute([R_LASER, 0.415, 0, R_LASER, 0.415, 0, R_LASER, 2.585, 0, R_LASER, 2.585, 0], 3));
  gLaser.setAttribute('aLado', new THREE.Float32BufferAttribute([-1, 0, 1, 0, -1, 1, 1, 1], 2)); gLaser.setIndex([0, 1, 3, 0, 3, 2]);
  const smqLaser = { smqColorAnillo: u.smqColorAnillo, smqT: u.smqT, smqEncendido: { value: 1 }, smqAlineado: { value: new THREE.Vector3(1, 1, 1) } };
  const laser = malla(gLaser, new THREE.ShaderMaterial({ vertexShader: VERT_LASER, fragmentShader: FRAG_LASER, uniforms: smqLaser, side: THREE.DoubleSide, ...aditivo }), 3);

  const gOnda = new THREE.BufferGeometry();
  {
    const d = [], idx = [];
    for (let i = 0; i < 3; i++) { const k = i * 4; d.push(-1, -1, i, 1, -1, i, 1, 1, i, -1, 1, i); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    gOnda.setAttribute('position', new THREE.BufferAttribute(new Float32Array(36), 3)); gOnda.setAttribute('aOnda', new THREE.Float32BufferAttribute(d, 3)); gOnda.setIndex(idx);
    gOnda.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, 0), 2.4);
  }
  const onda = malla(gOnda, new THREE.ShaderMaterial({ vertexShader: VERT_ONDA, fragmentShader: FRAG_ONDA, uniforms: { smqAnillo: u.smqAnillo, smqFijado: u.smqFijado }, side: THREE.DoubleSide, ...aditivo }), 3);

  const puntos = (n, vertexShader, fragmentShader, uniforms, esfera) => {
    const g = new THREE.BufferGeometry(), z = new Float32Array(n * 4);
    for (let i = 0; i < z.length; i++) z[i] = (i * 0.61803398875 * (1 + (i % 4) * 0.37) + Math.sin(i * 12.9898) * 43758.5453) % 1, z[i] = Math.abs(z[i]);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aAzar', new THREE.BufferAttribute(z, 4)); g.boundingSphere = esfera;
    const p = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, ...aditivo }));
    p.renderOrder = 5; p.userData.rendimiento = { particulas: true }; group.add(p);
    return p;
  };
  const chispas = puntos(porCalidad(calidad, [24, 48, 72]), VERT_CHISPAS, FRAG_CHISPAS, { smqT: u.smqT, smqActividad: u.smqActividad, smqEscala: u.smqEscala }, new THREE.Sphere(new THREE.Vector3(0, 1.3, 0), 2.2));
  const cMotas = new THREE.Color(), smqSubeM = { value: 0 };
  puntos(porCalidad(calidad, [30, 70, 120]), VERT_MOTAS, FRAG_MOTAS, { smqSubeM, smqGiro: u.smqGiro, smqEscala: u.smqEscala, smqColor: { value: cMotas } }, new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.9));

  /* ---- escala de los puntos según el alto del lienzo ---- */
  const tam = new THREE.Vector2();
  vasija.onBeforeRender = (r, _s, cam) => { r.getDrawingBufferSize(tam); u.smqEscala.value = tam.y * 0.5 * (cam.projectionMatrix?.elements[5] || 1.4); };

  /* ---------- Estado suavizado y salida ---------- */
  const s = { dens: 0, temp: 0.4, cont: 1, inest: 0, scram: 0, alerta: 0, flujo: 0.5, listo: false };
  const luz = { color: new THREE.Color(0x9b7bff), intensidad: 14 };
  const CIAN = new THREE.Color(PALETA.cian), AMBAR = new THREE.Color(PALETA.ambar), CRITICO = new THREE.Color(PALETA.critico), TURQUESA = new THREE.Color(PALETA.turquesa);
  const VIOLETA = new THREE.Color(0x7a55ff), LAVANDA = new THREE.Color(PALETA.lavanda), EMERGENCIA = new THREE.Color(0xff9a6a);
  const cAviso = new THREE.Color(), qGiro = new THREE.Quaternion(), qIncl = new THREE.Quaternion(), ejeY = new THREE.Vector3(0, 1, 0), normal = new THREE.Vector3();
  let cuadro = 0;

  function update(dt, t, v = {}) {
    dt = Math.min(Math.max(dt || 0, 0), 0.1);
    const k = s.listo ? 0.14 : 0; s.listo = true;      // el primer frame toma los valores tal cual
    const suave = (a, b, tau = k) => (tau ? suavizar(a, b, dt, tau) : b);
    s.dens = suave(s.dens, clamp01(v.densidad ?? 0.55)); s.temp = suave(s.temp, clamp01(v.temperatura ?? 0.48));
    s.cont = suave(s.cont, clamp01(v.contencion ?? 1), k && 0.3); s.inest = suave(s.inest, clamp01(v.inestabilidad ?? 0));
    s.scram = suave(s.scram, clamp01(v.scram ?? 0), k && 0.08); s.alerta = suave(s.alerta, clamp01(v.alerta ?? 0)); s.flujo = suave(s.flujo, clamp01(v.flujoRefrigerante ?? 0.5));
    const vida = 1 - s.scram, suelto = 1 - s.cont, fuerza = escalon(0.02, 0.9, vida);

    /* ---- fases acumuladas (periódicas: los shaders usan múltiplos de 0,1) ---- */
    u.smqT.value = t % 3600;
    u.smqGiro.value = (u.smqGiro.value + dt * (0.42 + 0.35 * s.temp + 1.5 * suelto + 0.9 * s.inest) * (0.3 + 0.7 * vida)) % (TAU * 10);
    u.smqSube.value = (u.smqSube.value + dt * (0.045 + 0.07 * s.dens + 0.13 * suelto + 0.05 * s.inest)) % 10;
    smqSubeM.value = (smqSubeM.value + dt * (0.035 + 0.03 * s.dens * vida)) % 1000;
    smqPozo.smqFlujo.value = (smqPozo.smqFlujo.value + dt * (0.2 + 1.2 * s.flujo)) % (TAU * 10);

    /* ---- anillos ---- */
    let hayDestello = false;
    for (let i = 0; i < 3; i++) {
      const g = anillos[i], d = g.userData, a = v.anillos?.[i];
      const des = clamp01(a?.desalineacion ?? 0), fase = a?.fase ?? 0, fijado = +(a?.fijado || 0);
      // muelle poco amortiguado: al fijarse, el anillo encaja con un pequeño rebote
      const n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n;
      for (let j = 0; j < n; j++) { d.vel += (170 * (des - d.des) - 11 * d.vel) * h; d.des += d.vel * h; }
      d.des = Math.max(-0.12, Math.min(1.1, d.des));
      if (fijado > d.fijadoAntes + 0.2) d.destello = 1;
      d.fijadoAntes = fijado; d.destello = Math.max(0, d.destello - dt * 1.35); hayDestello ||= d.destello > 0;
      // la inclinación tiene su propia precesión, más lenta que la marca
      d.prec = (d.prec + dt * (0.8 + i * 0.27) * vida) % TAU;
      const incl = d.des * (0.135 + 0.02 * Math.sin(t * 5.3 + i * 2)) * (0.25 + 0.75 * vida), pr = d.prec;
      normal.set(Math.sin(incl) * Math.cos(pr), Math.cos(incl), Math.sin(incl) * Math.sin(pr));
      g.quaternion.multiplyQuaternions(qIncl.setFromUnitVectors(ejeY, normal), qGiro.setFromAxisAngle(ejeY, -fase));
      const lat = 0.014 * d.des;
      g.position.set(Math.cos(pr * 2 + i) * lat, Y_ANILLO[i] + Math.sin(t * 2.1 + i * 1.7) * 0.012 * Math.max(0, d.des) - 0.02 * escalon(0.6, 1, s.scram), Math.sin(pr * 2 + i) * lat);
      g.updateMatrix(); u.smqAnillo.value[i].copy(g.matrix);
      // color: cian alineado → ámbar → rosa crítico; con la parada se apagan de arriba abajo
      const grav = Math.max(des, d.des), on = escalon(0.10 + (2 - i) * 0.17, 0.34 + (2 - i) * 0.17, 1 - s.scram * 1.0);
      const col = u.smqColorAnillo.value[i].copy(CIAN).lerp(AMBAR, escalon(0.02, 0.22, grav)).lerp(CRITICO, escalon(0.38, 0.8, grav));
      const latido = 1 + 0.22 * grav * Math.sin(t * (4 + 3 * grav) + i);
      col.multiplyScalar((0.95 + 0.35 * grav) * latido * (0.02 + 0.98 * on));
      d.u.smqEncendido.value = 0.02 + 0.98 * on; d.u.smqDes.value = clamp01(grav); d.u.smqDestello.value = d.destello * d.destello;
      d.u.smqCorre.value = (d.u.smqCorre.value + dt * (1.1 + 1.6 * s.dens) * vida * (1 + grav)) % 1000;
      smqLaser.smqAlineado.value.setComponent(i, 1 - escalon(0.01, 0.1, grav));
      u.smqFijado.value.setComponent(i, d.destello);
      // el plasma se escora hacia la muesca del anillo suelto, y el anillo alineado lo ciñe
      u.smqDesvio.value[i].set(Math.cos(fase), Math.sin(fase)).multiplyScalar(0.17 * Math.max(0, d.des));
      u.smqCintura.value.setComponent(i, (0.30 * (1 - escalon(0, 0.5, grav)) * (0.35 + 0.65 * s.cont)) + 0.12 * d.destello);
    }
    onda.visible = hayDestello;

    /* ---- plasma ---- */
    const turb = clamp01(suelto * 0.95 + s.inest * 0.45), ignicion = escalon(0, 0.42, vida);
    const chispeo = 1 + (0.025 + 0.16 * s.inest + 0.35 * s.scram) * (Math.sin(t * 13.7) * 0.5 + Math.sin(t * 23.3 + 1.7) * 0.3 + Math.sin(t * 41.1) * 0.2);
    u.smqTurb.value = turb; u.smqVida.value = vida;
    u.smqRadio.value = lerp(0.355, 0.50, escalon(0, 0.85, suelto)) * lerp(0.34, 1, escalon(0.15, 0.95, vida)) * (0.86 + 0.24 * s.dens);
    u.smqTemp.value = s.temp * lerp(0.35, 1, vida);
    const brillo = (0.34 + 0.98 * s.dens) * lerp(0.0, 1, escalon(0, 0.5, vida)) * chispeo;      // la luz que recibe lo de alrededor
    u.smqBrillo.value = brillo * lerp(0.60, 0.40, escalon(0.55, 1, s.dens)) * lerp(1, 0.62, turb);                       // el plasma en sí, sin quemar la imagen
    smqPlasma.smqNucleo.value = 0.054 * (0.7 + 0.5 * s.dens) * lerp(0.35, 1, vida) * (1 + 0.35 * suelto);
    smqPlasma.smqTecho.value = lerp(0.45, 2.75, ignicion); smqPlasma.smqTope.value = lerp(2.6, 1.05, turb);
    cuadro = (cuadro + 1) % 8; smqPlasma.smqCuadro.value = cuadro * 0.61803398875 % 1;
    plasma.visible = vida > 0.004;
    smqQuema.value = escalon(0.32, 0.95, suelto + s.inest * 0.25) * escalon(0.2, 0.8, vida) * (0.5 + 0.6 * s.dens);
    rampa(0.02 + 0.34 * u.smqTemp.value, c0); rampa(0.22 + 0.27 * u.smqTemp.value, c1); rampa(0.44 + 0.30 * u.smqTemp.value, c2);
    cPlasma.copy(c0).lerp(c1, 0.45);

    /* ---- aviso: violeta en calma, ámbar y rosa latiendo con la alerta ---- */
    const lat = 0.5 + 0.5 * Math.sin(t * (2.2 + 2.4 * s.alerta));
    cAviso.copy(AMBAR).lerp(CRITICO, escalon(0.45, 0.95, s.alerta));
    const mezcla = escalon(0.05, 0.45, s.alerta), emergencia = escalon(0.55, 1, s.scram), pulsoE = Math.pow(0.5 + 0.5 * Math.sin(t * 1.9), 2);
    const en = i => canales[i];
    en(CANAL.collarin).copy(VIOLETA).multiplyScalar(1.35).lerp(cAviso, mezcla * (0.45 + 0.55 * lat)).multiplyScalar((0.95 + 0.45 * s.alerta * lat) * lerp(1, 0.05, emergencia));
    en(CANAL.foso).copy(c0).lerp(c1, 0.35).multiplyScalar((0.35 + 0.75 * s.dens) * fuerza * chispeo + 0.01);
    en(CANAL.barandilla).copy(LAVANDA).lerp(cAviso, mezcla * 0.7 * lat).multiplyScalar(lerp(0.52, 0.14, emergencia));
    en(CANAL.brocal).copy(VIOLETA).lerp(cAviso, mezcla * (0.4 + 0.6 * lat)).multiplyScalar(lerp(1.0, 0.10, emergencia));
    en(CANAL.baliza).copy(EMERGENCIA).multiplyScalar(0.05 + emergencia * (0.25 + 1.25 * pulsoE) + 0.35 * s.alerta * lat);
    en(CANAL.piloto).copy(TURQUESA).lerp(cAviso, mezcla).multiplyScalar(lerp(0.75, 0.12, emergencia));
    en(CANAL.electrodo).copy(c2).lerp(c1, 0.3).multiplyScalar((0.7 + 1.5 * s.dens) * fuerza * chispeo + 0.02);

    /* ---- pozo: los niveles se apagan de arriba abajo con la parada ---- */
    cTira.copy(VIOLETA).lerp(cPlasma, 0.25).lerp(cAviso, mezcla * (0.35 + 0.5 * lat)).multiplyScalar(1.0);
    cTira.lerp(EMERGENCIA, emergencia * 0.55);
    for (let i = 0; i < 6; i++) {
      const on = escalon(0.04 + (5 - i) * 0.10, 0.16 + (5 - i) * 0.12, vida);
      const ola = 1 + 0.4 * s.alerta * Math.sin(t * 3.2 + i * 0.9);
      niveles[i] = on * ola + (i % 2 ? 0.05 + 0.09 * pulsoE : 0.02) * emergencia;
    }
    smqPozo.smqPlasmaI.value = brillo * (0.75 + 0.25 * chispeo) + 0.02;

    /* ---- arcos y chispas ---- */
    const act = escalon(0.28, 1, s.inest) * escalon(0.15, 0.6, vida);
    u.smqActividad.value = act; arcos.visible = chispas.visible = act > 0.002;
    cArco.copy(c1).lerp(LAVANDA, 0.35);
    smqLaser.smqEncendido.value = fuerza; laser.visible = fuerza > 0.01;
    cMotas.copy(c0).lerp(LAVANDA, 0.5).multiplyScalar(0.10 + 0.55 * fuerza * (0.4 + 0.6 * s.dens));

    /* ---- luz de la columna: metales y PointLight del anfitrión ---- */
    group.updateWorldMatrix(true, false); u.smqOrigen.value.setFromMatrixPosition(group.matrixWorld);
    u.smqLineal.value.copy(cPlasma).lerp(c2, 0.25).multiplyScalar(brillo * lerp(2.3, 1.3, turb));
    luz.color.copy(cPlasma).lerp(c2, 0.22).lerp(cAviso, mezcla * 0.22 * lat).lerp(VIOLETA, emergencia * 0.8);
    luz.intensidad = (3.5 + 15 * s.dens) * lerp(1, 0.68, turb) * escalon(0, 0.6, vida) * chispeo + emergencia * (0.9 + 0.5 * pulsoE);
  }

  function setCalidad(c) {
    smqPlasma.smqPasos.value = porCalidad(c, [14, 28, 48]); smqPlasma.smqFino.value = nivelCalidad(c) > 0 ? 1 : 0;
    u.smqDetalle.value = nivelCalidad(c) > 0 ? 1 : 0;
  }
  setCalidad(calidad);
  update(0, 0, {}); s.listo = false;

  // Conexiones locales (posición en la cara de la brida y dirección hacia fuera)
  const conexion = (a, y) => { const dir = radial(a); return { pos: new THREE.Vector3(dir.x * R_BOQUILLA, y, dir.z * R_BOQUILLA), dir }; };
  const conexiones = {
    refrigerante: BOQUILLAS.refrigerante.map(a => conexion(a, 0.25)),
    combustible: conexion(BOQUILLAS.combustible, 0.25),
    conductos: BOQUILLAS.conductos.map(a => conexion(a, 2.75)),
  };

  return {
    group, update, setCalidad, luz, conexiones, anillos,
    pickables: [vasija, ...anillos.map(g => g.userData.golpe)],
    dispose() { liberar(group); },
  };
}
