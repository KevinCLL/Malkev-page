//# allFunctionsCalledOnLoad
// ═════════════════════════════════════════════════════════════════════════════
//  La Malkevnia · tripulación · hologramas
//  · Vega — la navegante (cian → lavanda): abrigo largo abierto, pelo corto, auricular con visor.
//  · Ada  — la archivera (ámbar → rosa): moño, gafas redondas, túnica larga con esclavina.
//  Cada figura es UN SkinnedMesh (geometría procedural compartida entre instancias) pintado con un
//  ShaderMaterial de holograma: borde fresnel, líneas de barrido que suben, grano y fundido hacia
//  los pies. Una pasada previa de solo profundidad hace que no se vea "por dentro" (silueta limpia).
//  Flota unos centímetros sobre su emisor de suelo (anillo + cono de luz). Solo importa three.
//  Contrato en ../CONTRATO.md: `root` en el suelo mirando a +Z; aquí solo se animan sus hijos.
// ═════════════════════════════════════════════════════════════════════════════
import * as THREE from 'three';

const TAU = Math.PI * 2;
const ESTADOS = ['reposo', 'andar', 'actividad', 'descanso'];
const DURACION = { saludo: 1.8, susto: 0.8, alegria: 1.5, duda: 2.2 };  // gestos (s)
const VARIANTES = {
  vega: { colorA: 0x7fd6ff, colorB: 0xb9a6ff, actividades: ['carta', 'señalar'] },
  ada: { colorA: 0xffc27a, colorB: 0xff9fd2, actividades: ['leer', 'archivar'] },
};
const FLOTA = 0.05;      // flotación sobre el emisor (m)
const ZANCADA = 1.05;    // m por ciclo de paso completo con amplitud 1 (≈ 1 m/s)

// ───────────── utilidades (ninguna asigna memoria) ─────────────
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const suave = (x) => ((x = clamp(x, 0, 1)), x * x * (3 - 2 * x));
const mix = (a, b, t) => a + (b - a) * t;
const amort = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const env = (t, dur, a = 0.25, b = 0.35) => suave(t / a) * (1 - suave((t - dur + b) / b));
function azar(s) { // pseudoaleatorio con semilla: cada instancia distinta y capturas reproducibles
  return () => { s = (s + 0x6d2b79f5) >>> 0; let r = Math.imul(s ^ (s >>> 15), 1 | s); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
}
let instancias = 0;

// ───────────── shaders ─────────────
const HOLO_VS = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
attribute float aTinte;
uniform float uSemilla;
uniform vec4 uGlitch;      // x intensidad · y altura de la franja · z semialto · w desplazamiento (m)
uniform vec2 uDispersion;  // x cantidad (susto) · y semilla que cambia a saltos
varying vec3 vNormal;
varying vec3 vVista;
varying float vAlto;
varying float vTinte;
float azar(float n) { return fract(sin(n * 12.9898 + uSemilla + uDispersion.y * 7.31) * 43758.5453); }
void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vAlto = transformed.y;
  vTinte = aTinte;
  vec4 mv = modelViewMatrix * vec4(transformed, 1.0);
  // glitch: una franja horizontal se desplaza en horizontal de pantalla
  float franja = 1.0 - smoothstep(uGlitch.z * 0.5, uGlitch.z, abs(transformed.y - uGlitch.y));
  mv.x += uGlitch.x * franja * uGlitch.w;
  // susto: la figura se parte en rodajas que se desplazan al azar
  mv.x += uDispersion.x * (azar(floor(transformed.y / 0.055)) - 0.5) * 0.32;
  vNormal = normalize(normalMatrix * objectNormal);
  vVista = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;

const HOLO_FS = /* glsl */`
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform float uTiempo;
uniform float uBrillo;
uniform float uOpacidad;
uniform float uSemilla;
uniform vec4 uGlitch;
uniform vec2 uDispersion;
varying vec3 vNormal;
varying vec3 vVista;
varying float vAlto;
varying float vTinte;
float ruido(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  if (uDispersion.x > 0.02 && fract(vAlto / 0.055) < uDispersion.x * 0.45) discard;   // huecos entre rodajas
  float ndv = abs(dot(normalize(vNormal), normalize(vVista)));
  float borde = pow(1.0 - ndv, 2.6);
  // líneas de barrido finas que suben (con antialias; de lejos se funden en un tono medio)
  float y = vAlto * 80.0 - uTiempo * 1.2;
  float fw = fwidth(y);
  float linea = 1.0 - smoothstep(0.08, 0.08 + 1.5 * fw, 0.5 - abs(fract(y) - 0.5));
  linea = mix(0.2, linea, 1.0 - smoothstep(0.3, 0.8, fw));
  // banda ancha que recorre la figura de abajo arriba cada pocos segundos
  float onda = mod(uTiempo * 0.3 + uSemilla, 3.4) - 0.6;
  float banda = exp(-pow((vAlto - onda) * 7.0, 2.0));
  float franja = 1.0 - smoothstep(uGlitch.z * 0.5, uGlitch.z, abs(vAlto - uGlitch.y));
  float a = (0.07 + 0.09 * linea) * uOpacidad + 0.85 * borde + 0.12 * banda + uGlitch.x * franja * 0.3;
  vec3 col = mix(uColorB, uColorA, smoothstep(0.3, 1.6, vAlto)) * (1.0 + 0.4 * borde);
  // acentos (ojos, gafas, visor, ribetes): más opacos y algo más blancos
  a = mix(a, 0.9, vTinte);
  col = mix(col, (uColorA * 0.75 + 0.3) * 1.2, vTinte);
  a *= 0.9 + 0.1 * ruido(floor(gl_FragCoord.xy * 0.5) + fract(uTiempo * 7.0) * 61.0);
  a *= mix(0.12, 1.0, smoothstep(0.0, 0.55, vAlto));   // se funde hacia los pies
  gl_FragColor = vec4(col * uBrillo, clamp(a, 0.0, 1.0));
  #include <colorspace_fragment>
}`;

const PLANO_VS = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const DISCO_FS = /* glsl */`
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform float uTiempo;
uniform float uBrillo;
varying vec2 vUv;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p), ang = atan(p.y, p.x);
  float anillo = exp(-pow((r - 0.64) / 0.03, 2.0));
  float halo = exp(-pow((r - 0.64) / 0.16, 2.0)) * 0.3 + (1.0 - smoothstep(0.0, 0.64, r)) * 0.12;
  float marcas = step(0.55, fract(ang / 6.2832 * 28.0 - uTiempo * 0.06)) * exp(-pow((r - 0.8) / 0.018, 2.0)) * 0.45;
  float interior = exp(-pow((r - 0.36) / 0.012, 2.0)) * 0.35 * (0.6 + 0.4 * sin(ang * 3.0 + uTiempo * 0.8));
  float a = (anillo + halo + marcas + interior) * (1.0 - smoothstep(0.88, 1.0, r));
  gl_FragColor = vec4(mix(uColorA, uColorB, smoothstep(0.2, 0.9, r)) * uBrillo * 1.3, a);
  #include <colorspace_fragment>
}`;
const CONO_VS = /* glsl */`
varying float vH;
varying float vAng;
varying vec3 vN;
varying vec3 vV;
void main() {
  vH = position.y; vAng = atan(position.x, position.z);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal); vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;
const CONO_FS = /* glsl */`
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform float uTiempo;
uniform float uBrillo;
varying float vH;
varying float vAng;
varying vec3 vN;
varying vec3 vV;
void main() {
  float h = clamp(vH / 0.95, 0.0, 1.0);
  float ndv = abs(dot(normalize(vN), normalize(vV)));
  float rayas = 0.55 + 0.45 * sin(vAng * 7.0 + uTiempo * 0.5) * sin(vAng * 3.0 - uTiempo * 0.3 + h * 2.0);
  float a = pow(1.0 - h, 1.8) * (0.05 + 0.16 * pow(1.0 - ndv, 1.5)) * rayas;
  gl_FragColor = vec4(mix(uColorB, uColorA, h) * uBrillo, a);
  #include <colorspace_fragment>
}`;
// partículas animadas en la GPU: 0 motas del emisor · 1 chispas de alegría · 2 órbitas del mapa · 3 letras del libro
const PART_VS = /* glsl */`
attribute vec4 aSemilla;
attribute float aTipo;
uniform float uTiempo;
uniform float uChispa;
uniform float uVisible;
uniform float uAltoPx;
varying float vA;
varying float vTipo;
void main() {
  vec4 s = aSemilla; vec3 p = vec3(0.0); float a = 0.0, tam = 0.01;
  if (aTipo < 0.5) {
    float f = fract(s.x + uTiempo * (0.05 + 0.05 * s.y)), ang = s.z * 6.2832 + uTiempo * (s.w - 0.5) * 0.4, r = 0.06 + 0.17 * s.w;
    p = vec3(cos(ang) * r, 0.03 + f * 0.95, sin(ang) * r);
    a = smoothstep(0.0, 0.12, f) * (1.0 - smoothstep(0.45, 1.0, f)) * 0.7;
  } else if (aTipo < 1.5) {
    float tc = uChispa - s.x * 0.3, vida = clamp(tc / 1.2, 0.0, 1.0), ang = s.z * 6.2832 + vida * 3.0, r = 0.22 + 0.4 * vida * (0.5 + s.w);
    p = vec3(cos(ang) * r, 0.45 + s.y * 1.25 + vida * 0.3, sin(ang) * r);
    a = (tc > 0.0 && tc < 1.2) ? sin(vida * 3.1416) * (0.6 + 0.4 * sin(uTiempo * 25.0 + s.y * 20.0)) : 0.0;
    tam = 0.024;
  } else if (aTipo < 2.5) {
    float ang = s.x * 6.2832 + uTiempo * (0.5 + s.y), r = 0.07 + 0.07 * s.z, inc = (s.w - 0.5) * 1.8;
    p = vec3(cos(ang) * r, sin(ang) * r * sin(inc), sin(ang) * r * cos(inc));
    a = uVisible * 0.9; tam = 0.009;
  } else {
    float f = fract(s.x + uTiempo * 0.22);
    p = vec3((s.y - 0.5) * 0.22, 0.01 + f * 0.2, (s.z - 0.5) * 0.15);
    a = uVisible * smoothstep(0.0, 0.2, f) * (1.0 - f) * 0.8; tam = 0.008;
  }
  vA = a; vTipo = aTipo;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = a > 0.001 ? tam * projectionMatrix[1][1] * uAltoPx * 0.5 / -mv.z : 0.0;
  gl_Position = projectionMatrix * mv;
}`;
const PART_FS = /* glsl */`
uniform vec3 uColorA;
uniform vec3 uColorB;
varying float vA;
varying float vTipo;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r = length(c), f = smoothstep(1.0, 0.0, r);
  if (vTipo > 0.5 && vTipo < 1.5) f = f * 0.4 + max(0.0, 1.0 - abs(c.x) * 7.0) * (1.0 - abs(c.y)) + max(0.0, 1.0 - abs(c.y) * 7.0) * (1.0 - abs(c.x));
  vec3 col = mix(vTipo < 0.5 ? uColorB : uColorA, vec3(1.0), 0.3 * f);
  gl_FragColor = vec4(col * 1.3, clamp(f, 0.0, 1.0) * vA);
  #include <colorspace_fragment>
}`;

// ───────────── esqueleto: [nombre, padre, x, y, z] en la pose de reposo (coordenadas del modelo) ─────────────
function tablaHuesos(v) {
  const t = [
    ['raiz', null, 0, 0, 0], ['pelvis', 'raiz', 0, 0.95, 0], ['torso', 'pelvis', 0, 1.06, 0], ['pecho', 'torso', 0, 1.22, 0],
    ['cuello', 'pecho', 0, 1.44, 0], ['cabeza', 'cuello', 0, 1.53, 0], ['ojos', 'cabeza', 0, 1.613, 0.085],
    ['boca', 'cabeza', 0, 1.572, 0.0885], ['labio', 'boca', 0, 1.572, 0.0885], ['cejaI', 'cabeza', 0.034, 1.644, 0.088], ['cejaD', 'cabeza', -0.034, 1.644, 0.088],
    ['faldaI', 'pelvis', 0.09, 0.96, 0], ['faldaD', 'pelvis', -0.09, 0.96, 0], ['faldaT', 'pelvis', 0, 0.98, -0.05],
  ];
  for (const [L, s] of [['I', 1], ['D', -1]]) t.push(
    ['hombro' + L, 'pecho', 0.172 * s, 1.4, 0], ['codo' + L, 'hombro' + L, 0.18 * s, 1.13, 0], ['mano' + L, 'codo' + L, 0.185 * s, 0.895, 0],
    ['dedos' + L, 'mano' + L, 0.186 * s, 0.8, 0], ['indice' + L, 'mano' + L, 0.186 * s, 0.8, 0.027],
    ['muslo' + L, 'pelvis', 0.088 * s, 0.91, 0], ['rodilla' + L, 'muslo' + L, 0.088 * s, 0.49, 0.005], ['pie' + L, 'rodilla' + L, 0.088 * s, 0.08, 0]);
  if (v === 'vega') t.push(['visor', 'cabeza', 0.095, 1.63, 0], ['carta', 'pecho', 0, 1.3, 0.42], ['anillo', 'carta', 0, 1.3, 0.42]);
  else {
    t.push(['libro', 'raiz', 0, 1.25, 0.39], ['tapaI', 'libro', 0, 1.25, 0.39], ['tapaD', 'libro', 0, 1.25, 0.39], ['pagina', 'libro', 0, 1.25, 0.39]);
    for (let i = 0; i < 6; i++) t.push(['ficha' + i, 'raiz', 0, 1.2, 0]);
  }
  return t;
}

// ───────────── geometría: piezas sencillas cosidas en una sola malla con pesos de piel ─────────────
const _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _e = new THREE.Euler(), _m = new THREE.Matrix4();
const ARRIBA = new THREE.Vector3(0, 1, 0);
function tubo(a, b, ra, rb, seg, abierto = false) { // cono truncado de a (radio ra) a b (radio rb)
  _a.fromArray(a); _b.fromArray(b).sub(_a);
  const g = new THREE.CylinderGeometry(rb, ra, _b.length(), seg, 1, abierto);
  g.applyQuaternion(_q.setFromUnitVectors(ARRIBA, _b.normalize()));
  return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}
const bola = (c, r, seg, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, seg, Math.max(4, Math.round(seg * 0.7))).scale(sx, sy, sz).translate(c[0], c[1], c[2]);
const girar = (g, rx, ry, rz) => g.applyMatrix4(_m.makeRotationFromEuler(_e.set(rx, ry, rz)));
const caja = (c, sx, sy, sz, rx = 0, ry = 0, rz = 0) => girar(new THREE.BoxGeometry(sx, sy, sz), rx, ry, rz).translate(c[0], c[1], c[2]);
const aro = (c, r, grosor, seg, rx = 0, ry = 0, rz = 0, arco = TAU) => girar(new THREE.TorusGeometry(r, grosor, 3, seg, arco), rx, ry, rz).translate(c[0], c[1], c[2]);
const torno = (perfil, seg, phi0 = 0, phiL = TAU) => new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), seg, phi0, phiL);
function deformar(g, f) {
  const P = g.attributes.position;
  for (let k = 0; k < P.count; k++) { _a.fromBufferAttribute(P, k); f(_a); P.setXYZ(k, _a.x, _a.y, _a.z); }
  g.computeVertexNormals(); return g;
}
// pesos: mezcla entre huesos según la altura (tramos ascendentes [[y, hueso], ...])
const porAltura = (tramos) => (x, y) => {
  if (y <= tramos[0][0]) return [[tramos[0][1], 1]];
  for (let k = 1; k < tramos.length; k++) if (y < tramos[k][0]) {
    const u = suave((y - tramos[k - 1][0]) / (tramos[k][0] - tramos[k - 1][0]));
    return [[tramos[k - 1][1], 1 - u], [tramos[k][1], u]];
  }
  return [[tramos[tramos.length - 1][1], 1]];
};
// faldón (abrigo o túnica): arriba va con la pelvis; abajo, cada lado con su pierna y la espalda con el faldón trasero
const porFalda = (yA, yB) => (x, y, z) => {
  const baja = suave((yA - y) / (yA - yB) / 0.6), ang = Math.atan2(x, z), c = Math.cos(ang), s = Math.sin(ang);
  const wT = suave((-c - 0.1) / 0.6), wI = (1 - wT) * suave((s + 0.35) / 0.7), wD = 1 - wT - wI;
  return [['pelvis', 1 - baja], ['faldaI', baja * wI], ['faldaD', baja * wD], ['faldaT', baja * wT]];
};

class Molde {
  constructor(tabla) { this.i = {}; tabla.forEach((h, k) => (this.i[h[0]] = k)); this.p = []; this.n = []; this.ix = []; this.si = []; this.sw = []; this.ti = []; }
  // g ya colocada en la pose de reposo; hueso = nombre o función (x, y, z) → [[hueso, peso], ...]; tinte 0 cuerpo … 1 acento
  pieza(g, hueso, tinte = 0) {
    const P = g.attributes.position, N = g.attributes.normal, base = this.p.length / 3;
    for (let k = 0; k < P.count; k++) {
      const x = P.getX(k), y = P.getY(k), z = P.getZ(k), w = typeof hueso === 'function' ? hueso(x, y, z) : [[hueso, 1]];
      this.p.push(x, y, z); this.n.push(N.getX(k), N.getY(k), N.getZ(k)); this.ti.push(tinte);
      for (let j = 0; j < 4; j++) { this.si.push(w[j] ? this.i[w[j][0]] : 0); this.sw.push(w[j] ? w[j][1] : 0); }
    }
    if (g.index) for (const a of g.index.array) this.ix.push(base + a); else for (let k = 0; k < P.count; k++) this.ix.push(base + k);
    g.dispose();
  }
  geometria() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    g.setAttribute('aTinte', new THREE.Float32BufferAttribute(this.ti, 1));
    g.setIndex(this.ix); g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
}

function geometriaCuerpo(v, calidad) {
  const M = new Molde(tablaHuesos(v)), vega = v === 'vega';
  const q = calidad === 'baja' ? 0 : calidad === 'media' ? 1 : 2, S = [5, 6, 8][q], R = [9, 12, 16][q];
  // encoge hacia el centro de la cabeza (lo que queda dentro no se ve gracias a la pasada de profundidad)
  const esconder = (p, k = 0.8) => { p.x *= k; p.y = 1.615 + (p.y - 1.615) * k; p.z = 0.004 + (p.z - 0.004) * k; };

  // ── cabeza (huevo con barbilla), nariz, cuello, ojos, cejas y boca
  M.pieza(deformar(bola([0, 1.615, 0.004], 0.094, R, 0.9, 1.12, 0.98), (p) => {
    const k = suave((1.6 - p.y) / 0.1); p.x *= 1 - 0.3 * k; p.z = p.z * (1 - 0.15 * k) + 0.012 * k;
  }), 'cabeza');
  M.pieza(tubo([0, 1.6, 0.086], [0, 1.586, 0.105], 0.012, 0.002, 3), 'cabeza');
  M.pieza(tubo([0, 1.43, -0.005], [0, 1.55, -0.01], 0.037, 0.032, S), 'cuello');
  for (const s of [1, -1]) {
    M.pieza(girar(new THREE.SphereGeometry(0.0105, S + 2, S).scale(1, 1.2, 0.5), 0, 0.36 * s, 0).translate(0.034 * s, 1.613, 0.0865), 'ojos', 1);
    const ceja = s > 0 ? 'cejaI' : 'cejaD';
    M.pieza(tubo([0.017 * s, 1.6425, 0.0925], [0.036 * s, 1.647, 0.0885], 0.0019, 0.0024, 3), ceja, 0.9);
    M.pieza(tubo([0.036 * s, 1.647, 0.0885], [0.053 * s, 1.641, 0.0765], 0.0024, 0.0012, 3), ceja, 0.9);
  }
  // sonrisa suave: el arco de arriba queda fijo y el de abajo se estira desde las comisuras
  const arco = (x, hondo) => [x, 1.572 - hondo * (1 - (x / 0.018) ** 2), 0.0895 - 0.003 * (x / 0.018) ** 2];
  for (let j = 0, n = q ? 6 : 4, a = 0.036 / n; j < n; j++) for (const [hueso, hondo] of [['boca', 0.003], ['labio', 0.0046]])
    M.pieza(tubo(arco(-0.018 + j * a, hondo), arco(-0.018 + (j + 1) * a, hondo), 0.0017, 0.0017, 3), hueso, 0.9);

  // ── tronco: chaqueta del abrigo / cuerpo de la túnica
  M.pieza(torno(vega ? [[0.118, 0.98], [0.124, 1.06], [0.134, 1.17], [0.152, 1.3], [0.162, 1.37], [0.142, 1.42], [0.085, 1.455], [0.045, 1.47]]
    : [[0.12, 0.98], [0.125, 1.06], [0.135, 1.17], [0.148, 1.3], [0.153, 1.37], [0.132, 1.42], [0.08, 1.455], [0.045, 1.47]], R).scale(1, 1, 0.68),
  porAltura([[1.0, 'pelvis'], [1.12, 'torso'], [1.27, 'pecho']]));

  // ── brazos, manos (manopla + índice + pulgar) y piernas
  for (const [L, s] of [['I', 1], ['D', -1]]) {
    const h = 'hombro' + L, c = 'codo' + L, m = 'mano' + L, x = 0.088 * s;
    M.pieza(bola([0.172 * s, vega ? 1.395 : 1.37, 0], vega ? 0.05 : 0.036, S), h);
    M.pieza(tubo([0.172 * s, vega ? 1.4 : 1.37, 0], [0.18 * s, 1.13, 0], vega ? 0.045 : 0.036, 0.038, S), h);
    M.pieza(bola([0.18 * s, 1.13, 0], 0.036, S), c);
    if (vega) {
      M.pieza(tubo([0.18 * s, 1.13, 0], [0.185 * s, 0.9, 0], 0.036, 0.03, S), c);
      M.pieza(tubo([0.184 * s, 0.95, 0], [0.185 * s, 0.9, 0], 0.04, 0.038, S), c, 0.35);                 // puño del abrigo
    } else {
      M.pieza(tubo([0.18 * s, 1.17, 0], [0.186 * s, 0.87, 0.005], 0.045, 0.085, S + 2, true), c);          // manga acampanada
      M.pieza(aro([0.186 * s, 0.87, 0.005], 0.085, 0.004, S + 4, Math.PI / 2), c, 0.5);
      M.pieza(tubo([0.184 * s, 1.0, 0], [0.185 * s, 0.9, 0], 0.031, 0.029, S), c);                          // muñeca
    }
    M.pieza(caja([0.186 * s, 0.847, 0.004], 0.026, 0.095, 0.066), m);
    M.pieza(caja([0.176 * s, 0.84, 0.04], 0.017, 0.05, 0.017, -0.4, 0, 0.25 * s), m);
    M.pieza(caja([0.186 * s, 0.772, -0.006], 0.021, 0.058, 0.05), 'dedos' + L);
    M.pieza(caja([0.186 * s, 0.765, 0.026], 0.017, 0.072, 0.016), 'indice' + L);
    M.pieza(tubo([x, 0.93, 0], [x, 0.49, 0.005], 0.064, 0.047, S), 'muslo' + L);
    M.pieza(bola([x, 0.49, 0.005], 0.046, S), 'rodilla' + L);
    M.pieza(tubo([x, 0.49, 0.005], [x, 0.085, -0.005], 0.045, 0.033, S), 'rodilla' + L);
    if (vega) { // botas
      M.pieza(tubo([x, 0.3, 0], [x, 0.08, -0.005], 0.051, 0.043, S), 'rodilla' + L);
      M.pieza(aro([x, 0.3, 0], 0.051, 0.006, S + 4, Math.PI / 2), 'rodilla' + L, 0.35);
    }
    M.pieza(deformar(caja([x, 0.04, 0.045], vega ? 0.07 : 0.062, 0.075, vega ? 0.2 : 0.18), (p) => {
      if (p.z > 0.06 && p.y > 0.05) p.y -= 0.035;    // puntera en cuña
    }), 'pie' + L);
  }

  if (vega) {
    // ── abrigo largo, abierto por delante (la abertura se cierra hacia la cintura)
    const perfil = [[0.27, 0.36], [0.245, 0.48], [0.2, 0.7], [0.16, 0.9], [0.13, 1.05]], gap = 0.65, pesos = porFalda(1.05, 0.36);
    const cierra = (p) => {
      const r = Math.hypot(p.x, p.z); let a = Math.atan2(p.x, p.z); if (a < 0) a += TAU;
      a = Math.PI + (a - Math.PI) * mix(1, (Math.PI - 0.03) / (Math.PI - gap / 2), suave((p.y - 0.5) / 0.5));
      p.x = Math.sin(a) * r; p.z = Math.cos(a) * r * mix(0.9, 0.7, suave((p.y - 0.6) / 0.45));
    };
    M.pieza(deformar(torno(perfil, R, gap / 2, TAU - gap), cierra), pesos);
    const ribete = perfil.map(([r, y]) => [r + 0.004, y]);
    M.pieza(deformar(torno(ribete, 1, gap / 2, 0.05), cierra), pesos, 0.5);
    M.pieza(deformar(torno(ribete, 1, TAU - gap / 2 - 0.05, 0.05), cierra), pesos, 0.5);
    M.pieza(tubo([0, 0.86, 0], [0, 1.02, 0], 0.128, 0.118, R).scale(1, 1, 0.72), 'pelvis');                 // cadera (pantalón)
    M.pieza(aro([0, 1.0, 0], 0.122, 0.009, R, Math.PI / 2).scale(1, 1, 0.72), 'pelvis', 0.4);               // cinturón
    M.pieza(torno([[0.072, 1.42], [0.08, 1.48], [0.094, 1.53]], R, 0.55, TAU - 1.1).scale(1, 1, 0.9), 'pecho'); // cuello alto
    for (const s of [1, -1]) M.pieza(caja([0.165 * s, 1.43, 0], 0.085, 0.02, 0.1, 0, 0, -0.3 * s), 'pecho', 0.3); // hombreras
    M.pieza(new THREE.OctahedronGeometry(0.014).translate(0.07, 1.33, 0.106), 'pecho', 1);                   // insignia
    // ── pelo corto con flequillo de lado
    M.pieza(deformar(bola([0, 1.632, -0.006], 0.1, R, 0.93, 1, 1.02), (p) => {
      if ((p.z > 0.03 && p.y < 1.675) || p.y < 1.555 || (Math.abs(p.x) > 0.06 && p.y < 1.6 && p.z > -0.03)) esconder(p);
    }), 'cabeza');
    for (const [a, b, r] of [[[0.03, 1.715, 0.065], [-0.045, 1.665, 0.095], 0.02], [[0.06, 1.7, 0.055], [0.0, 1.66, 0.1], 0.016], [[-0.02, 1.72, 0.06], [-0.075, 1.66, 0.07], 0.018]])
      M.pieza(tubo(a, b, r, 0.003, 4), 'cabeza');
    // ── auricular: diadema, cascos con LED, micro y visor abatible sobre el ojo izquierdo
    M.pieza(aro([0, 1.62, -0.008], 0.1, 0.006, R, 0, 0, 0, Math.PI).scale(1, 1.2, 1).translate(0, -0.324, 0), 'cabeza', 0.4);
    for (const s of [1, -1]) {
      M.pieza(tubo([0.09 * s, 1.6, -0.006], [0.112 * s, 1.6, -0.006], 0.03, 0.026, R), 'cabeza', 0.25);
      M.pieza(bola([0.114 * s, 1.6, -0.006], 0.008, 4), 'cabeza', 1);
    }
    M.pieza(tubo([-0.1, 1.585, 0.01], [-0.055, 1.548, 0.085], 0.004, 0.004, 4), 'cabeza', 0.5);
    M.pieza(bola([-0.052, 1.546, 0.088], 0.009, 4), 'cabeza', 1);
    M.pieza(tubo([0.1, 1.62, 0.015], [0.07, 1.625, 0.1], 0.0035, 0.0035, 4), 'visor', 0.5);
    M.pieza(girar(new THREE.TorusGeometry(0.031, 0.0017, 3, 6).scale(1, 0.66, 1), 0, 0.3, 0).translate(0.038, 1.614, 0.112), 'visor', 0.8);
    for (let j = 0; j < 3; j++) M.pieza(caja([0.0575, 1.622 - j * 0.0065, 0.107], 0.009 - (j % 2) * 0.004, 0.0016, 0.0016, 0, 0.3, 0), 'visor', 0.9);
    // ── mapa estelar: planeta, anillo con luna y una órbita fina
    M.pieza(new THREE.IcosahedronGeometry(0.056, 1).translate(0, 1.3, 0.42), 'carta', 0.25);
    M.pieza(aro([0, 1.3, 0.42], 0.095, 0.0036, 28, Math.PI / 2 + 0.45, 0, 0.2), 'anillo', 0.85);
    M.pieza(bola([0.093, 1.322, 0.42], 0.01, 5), 'anillo', 1);
    M.pieza(aro([0, 1.3, 0.42], 0.132, 0.0019, 32, Math.PI / 2 - 0.3, 0, -0.5), 'carta', 0.5);
  } else {
    // ── túnica larga hasta los pies, con panel delantero, fajín y esclavina
    const perfil = [[0.29, 0.1], [0.27, 0.2], [0.215, 0.55], [0.17, 0.82], [0.14, 0.98], [0.128, 1.07]], pesos = porFalda(1.07, 0.1);
    const ovalo = (p) => { p.z *= mix(0.9, 0.72, suave((p.y - 0.6) / 0.45)); };
    M.pieza(deformar(torno(perfil, R), ovalo), pesos);
    M.pieza(deformar(torno(perfil.map(([r, y]) => [r + 0.004, y]), 2, TAU - 0.14, 0.28), ovalo), pesos, 0.3);
    M.pieza(aro([0, 1.04, 0], 0.128, 0.01, R, Math.PI / 2).scale(1, 1, 0.74), 'pelvis', 0.45);
    M.pieza(caja([0.07, 0.86, 0.126], 0.028, 0.3, 0.005, -0.23, 0, 0.05), pesos, 0.45);
    M.pieza(torno([[0.268, 1.235], [0.262, 1.29], [0.246, 1.36], [0.216, 1.41], [0.145, 1.447], [0.075, 1.468]], R).scale(1, 1, 0.74), 'pecho');
    M.pieza(bola([0, 1.43, 0.072], 0.012, 5), 'pecho', 1);
    // ── pelo con raya en medio, mechones, moño con aguja
    M.pieza(deformar(bola([0, 1.632, -0.008], 0.1, R, 0.95, 1, 1.03), (p) => {
      if ((p.z > 0.035 && p.y < 1.68) || p.y < 1.545) esconder(p);
      if (Math.abs(p.x) < 0.012 && p.z > 0 && p.y > 1.68) p.y -= 0.006;
    }), 'cabeza');
    M.pieza(bola([0, 1.715, -0.075], 0.05, S + 2, 1, 0.9, 0.95), 'cabeza');
    M.pieza(aro([0, 1.7, -0.06], 0.042, 0.006, R, 0.9), 'cabeza', 0.4);
    M.pieza(tubo([0.065, 1.75, -0.06], [-0.07, 1.69, -0.1], 0.0035, 0.0035, 4), 'cabeza', 1);
    for (const s of [1, -1]) M.pieza(tubo([0.08 * s, 1.67, 0.045], [0.072 * s, 1.535, 0.055], 0.014, 0.004, 4), 'cabeza');
    // ── gafas redondas
    for (const s of [1, -1]) {
      M.pieza(aro([0.034 * s, 1.614, 0.097], 0.021, 0.0028, 12, 0, 0.28 * s, 0), 'cabeza', 1);
      M.pieza(caja([0.084 * s, 1.618, 0.048], 0.003, 0.003, 0.095, 0, -0.06 * s, 0), 'cabeza', 1);
    }
    M.pieza(caja([0, 1.617, 0.1], 0.026, 0.003, 0.003), 'cabeza', 1);
    // ── libro abierto (tapas, hojas con renglones y una página que pasa)
    for (const s of [1, -1]) {
      const L = s > 0 ? 'tapaI' : 'tapaD';
      M.pieza(caja([0.068 * s, 1.246, 0.39], 0.136, 0.005, 0.19), L, 0.2);
      M.pieza(caja([0.063 * s, 1.255, 0.39], 0.12, 0.012, 0.176), L, 0.45);
      for (let k = 0; k < 5; k++) M.pieza(caja([0.063 * s, 1.2615, 0.346 + k * 0.022], 0.085 - (k % 2) * 0.02, 0.001, 0.005), L, 0.95);
    }
    M.pieza(caja([-0.06, 1.262, 0.39], 0.116, 0.002, 0.17), 'pagina', 0.55);
    // ── fichas de archivo
    for (let i = 0; i < 6; i++) {
      M.pieza(caja([0, 1.2, 0], 0.085, 0.115, 0.003), 'ficha' + i, 0.35);
      for (let k = 0; k < 3; k++) M.pieza(caja([k === 2 ? -0.018 : -0.008, 1.235 - k * 0.025, 0.002], k === 2 ? 0.04 : 0.06, 0.005, 0.002), 'ficha' + i, 0.95);
    }
  }
  return M.geometria();
}

// partículas: posiciones las calcula el shader; aquí solo semillas y tipo
function geometriaParticulas(grupos) {
  const r = azar(1234), sem = [], tipo = [];
  for (const [t, n] of grupos) for (let i = 0; i < n; i++) { sem.push(r(), r(), r(), r()); tipo.push(t); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(tipo.length * 3), 3));
  g.setAttribute('aSemilla', new THREE.Float32BufferAttribute(sem, 4));
  g.setAttribute('aTipo', new THREE.Float32BufferAttribute(tipo, 1));
  return g;
}

// geometrías compartidas entre instancias (con recuento de usos)
const cacheGeo = new Map();
function compartida(clave, crear) {
  let e = cacheGeo.get(clave);
  if (!e) cacheGeo.set(clave, (e = { geo: crear(), usos: 0 }));
  e.usos++; return e.geo;
}
function soltar(clave) {
  const e = cacheGeo.get(clave);
  if (e && --e.usos <= 0) { e.geo.dispose(); cacheGeo.delete(clave); }
}

// ───────────── poses: canales con nombre; los estados escriben una pose y se mezclan ─────────────
const CAN = ('alto pelX pelY pelRx pelRy pelRz torRx torRy torRz pecRx pecRy pecRz cueRx cueRy cueRz cabRx cabRy cabRz ' +
  'hIx hIy hIz cIx cIy mIx mIy mIz dedI indI hDx hDy hDz cDx cDy mDx mDy mDz dedD indD ' +
  'mlIx mlIy mlIz rIx pIx mlDx mlDy mlDz rDx pDx fIx fIz fDx fDz fTx fTz ' +
  'bocaA bocaX cejaI cejaD ojoG parpado visor propA propB brillo opac libreI libreD mirarPeso').split(' ');
const poseNueva = () => { const p = {}; for (const c of CAN) p[c] = 0; return p; };
const NEUTRA = Object.assign(poseNueva(), {
  hIz: 0.07, hDz: -0.07, cIx: -0.15, cDx: -0.15, dedI: 0.35, dedD: 0.35, indI: 0.2, indD: 0.2, rIx: 0.04, rDx: 0.04,
  bocaX: 1, brillo: 1, opac: 1, libreI: 1, libreD: 1, mirarPeso: 1,
});
const copiar = (d, o) => { for (const c of CAN) d[c] = o[c]; return d; };
const LADO = { I: 1, D: -1 };
// nombres de canal por lado (precalculados: nada de concatenar cadenas cada frame)
const K = {};
for (const L of ['I', 'D']) K[L] = { hx: 'h' + L + 'x', hy: 'h' + L + 'y', hz: 'h' + L + 'z', cx: 'c' + L + 'x', cy: 'c' + L + 'y', mx: 'm' + L + 'x', my: 'm' + L + 'y', mz: 'm' + L + 'z', ded: 'ded' + L, ind: 'ind' + L, mlx: 'ml' + L + 'x', mly: 'ml' + L + 'y', mlz: 'ml' + L + 'z', rx: 'r' + L + 'x', px: 'p' + L + 'x', libre: 'libre' + L };
// brazo: flex (+ hacia delante), abd (+ se separa), giro (+ rotación interna), codo (+ flexiona), pron (+ prona el antebrazo); w mezcla
function brazo(p, L, flex, abd, giro, codo, pron = 0, w = 1) {
  const s = LADO[L], k = K[L];
  p[k.hx] = mix(p[k.hx], -flex, w); p[k.hz] = mix(p[k.hz], abd * s, w); p[k.hy] = mix(p[k.hy], -giro * s, w);
  p[k.cx] = mix(p[k.cx], -codo, w); p[k.cy] = mix(p[k.cy], -pron * s, w);
}
function mano(p, L, mx, my, mz, ded, ind, w = 1) {
  const s = LADO[L], k = K[L];
  p[k.mx] = mix(p[k.mx], mx, w); p[k.my] = mix(p[k.my], my * s, w); p[k.mz] = mix(p[k.mz], mz * s, w);
  p[k.ded] = mix(p[k.ded], ded, w); p[k.ind] = mix(p[k.ind], ind, w);
}
// pierna: flex (+ adelante), abd (+ afuera), giro (+ hacia fuera), rodilla (+ flexiona), pie
function pierna(p, L, flex, abd, giro, rod, pie = 0, w = 1) {
  const s = LADO[L], k = K[L];
  p[k.mlx] = mix(p[k.mlx], -flex, w); p[k.mlz] = mix(p[k.mlz], abd * s, w); p[k.mly] = mix(p[k.mly], giro * s, w);
  p[k.rx] = mix(p[k.rx], rod, w); p[k.px] = mix(p[k.px], pie, w);
}

// ── estados en bucle (k = contexto de la instancia, T = tiempo dentro del estado)
function poseReposo(p, k) {
  const t = k.t, r = Math.sin(t * 1.3), w = Math.sin(t * 0.42 + k.sem);
  copiar(p, NEUTRA);
  p.alto = 0.012 * Math.sin(t * 1.05);
  p.pecRx = -0.025 * r; p.cueRx = 0.012 * r; p.hIz += 0.012 * r; p.hDz -= 0.012 * r;
  p.pelX = 0.014 * w; p.pelRz = 0.035 * w; p.torRz = -0.022 * w; p.pecRz = -0.018 * w;
  p.mlIz = -0.035 * w; p.mlDz = -0.035 * w; p.rIx = 0.04 + 0.08 * Math.max(0, w); p.rDx = 0.04 + 0.08 * Math.max(0, -w);
  p.fIz = p.fDz = p.fTz = -0.02 * w + 0.01 * Math.sin(t * 0.9);
  p.hIx = 0.03 * Math.sin(t * 0.7); p.hDx = 0.03 * Math.sin(t * 0.7 + 1);
}
function poseAndar(p, k) {
  copiar(p, NEUTRA);
  const f = k.fase, s = Math.sin(f), c = Math.cos(f), a = k.amp, sigue = k.vega ? 0.72 : 0.6;
  pierna(p, 'I', 0.34 * a * s, 0, 0, 0.06 + 0.5 * a * Math.max(0, c) ** 1.5, 0.25 * a * Math.max(0, c));
  pierna(p, 'D', -0.34 * a * s, 0, 0, 0.06 + 0.5 * a * Math.max(0, -c) ** 1.5, 0.25 * a * Math.max(0, -c));
  p.hIx = 0.22 * a * s; p.hDx = -0.22 * a * s; p.cIx = -0.18 - 0.15 * a * Math.max(0, -s); p.cDx = -0.18 - 0.15 * a * Math.max(0, s);
  p.pelRy = -0.07 * a * s; p.pecRy = 0.09 * a * s; p.torRx = 0.05 * a; p.cabRx = -0.04 * a;
  p.alto = 0.012 * a * Math.cos(2 * f);
  p.fIx = sigue * p.mlIx + 0.12 * a; p.fDx = sigue * p.mlDx + 0.12 * a; p.fTx = 0.16 * a + 0.03 * a * Math.cos(2 * f);
  p.fIz = p.fDz = p.fTz = 0.035 * a * s;
}
function poseCarta(p, k, T) { // Vega sostiene un mapa estelar entre las manos
  copiar(p, NEUTRA); const t = k.t, o = Math.sin(t * 0.9);
  p.propA = suave(T / 0.7); p.alto = 0.01 * Math.sin(t * 1.1);
  brazo(p, 'I', 0.37 + 0.04 * o, 0.13, 0.24, 1.4 + 0.06 * Math.sin(t * 1.3), -1);
  brazo(p, 'D', 0.37 - 0.04 * o, 0.13, 0.24, 1.4 - 0.06 * Math.sin(t * 1.3 + 1), -1);
  mano(p, 'I', 0, 0, 0, 0.35, 0.15); mano(p, 'D', 0, 0, 0, 0.35, 0.15);
  p.cabRx = 0.32; p.cueRx = 0.12; p.pecRx = 0.04; p.libreI = p.libreD = 0.3;
}
function poseSenalar(p, k, T) { // señala a lo lejos con la otra mano en la cadera
  copiar(p, NEUTRA); const t = k.t, d = 0.22 * Math.sin(t * 0.33 + 1);
  brazo(p, 'D', 1.2 + 0.06 * Math.sin(t * 0.5), 0.3 + d, 0.15, 0.5, 0.9);
  mano(p, 'D', 0.12, 0, 0, 1.6, 0.05);
  brazo(p, 'I', -0.94, 0.82, 0.79, 1.38, 0.2);
  p.pecRy = -0.18 - d * 0.5; p.cabRy = -0.22 - d * 0.6; p.cabRx = -0.08; p.pelX = 0.015; p.pelRz = 0.03;
  p.alto = 0.01 * Math.sin(t * 1.1); p.libreD = 0; p.libreI = 0.2;
}
function poseLeer(p, k, T) { // Ada lee un libro flotante; de vez en cuando pasa la página
  copiar(p, NEUTRA); const t = k.t, v = k.pagina, g = Math.sin(v * Math.PI);
  p.propA = suave(T / 0.7); p.alto = 0.01 * Math.sin(t * 1.0);
  brazo(p, 'I', 0.27, 0.08, 0.26, 1.51, -1.4); brazo(p, 'D', 0.27, 0.08, 0.26, 1.51, -1.4);
  if (g > 0) { brazo(p, 'D', 0.6, 0.3 - 0.3 * v, 0.1 + 0.6 * v, 1.87, -0.2, g); mano(p, 'D', 0.1, 0, 0, 0.7, 0.15, g); }
  p.cabRx = 0.36; p.cueRx = 0.1; p.cabRy = 0.08 * Math.sin(t * 0.3); p.libreI = 0.2; p.libreD = 0.3;
}
function poseArchivar(p, k, T) { // ordena fichas que flotan a su alrededor
  copiar(p, NEUTRA); const t = k.t, c = (t * 0.25) % 1, g = Math.sin(c * TAU);
  p.propB = suave(T / 0.7); p.alto = 0.01 * Math.sin(t * 1.0);
  brazo(p, 'D', 0.9 + 0.3 * g, 0.5 + 0.3 * Math.cos(c * TAU), 0.2, 0.6, 0.6);
  brazo(p, 'I', 0.5 - 0.2 * g, 0.3, 0.4, 0.9, 0.6);
  mano(p, 'D', -0.2, 0, 0, 0.1, 0.05); mano(p, 'I', -0.2, 0, 0, 0.1, 0.05);
  p.cabRy = -0.35 * g; p.cabRx = -0.1; p.pecRy = -0.12 * g; p.libreI = p.libreD = 0.2;
}
function poseMeditar(p, k, T) { // Vega en espera: sentada con las piernas cruzadas, flotando
  copiar(p, NEUTRA); const t = k.t, e = suave(T / 1.2), r = Math.sin(t * 0.8);
  p.alto = 0.06 * e + 0.02 * Math.sin(t * 0.6); p.pelY = -0.42 * e;
  pierna(p, 'I', 2.46, 1.19, 1, 2.38, 0.5, e); pierna(p, 'D', 2.62, 1.32, 1.03, 2.2, 0.5, e);
  brazo(p, 'I', 0.21, 0.06, 1.05, 0.73, -1.6, e); brazo(p, 'D', 0.53, -0.19, 1.03, 0.38, -1.6, e);
  p.fIx = -0.6 * e; p.fDx = -0.6 * e; p.fIz = 0.35 * e; p.fDz = -0.35 * e; p.fTx = 0.1 * e;
  p.pecRx = 0.06 * e - 0.02 * r; p.cabRx = 0.3 * e; p.parpado = e; p.visor = e;
  p.brillo = 1 - 0.4 * e; p.opac = 1 - 0.55 * e; p.mirarPeso = 0.25; p.libreI = p.libreD = 0;
}
function poseEspera(p, k, T) { // Ada en espera: de pie, manos metidas en las mangas, cabeza baja
  copiar(p, NEUTRA); const t = k.t, e = suave(T / 1.0), r = Math.sin(t * 0.8);
  p.alto = 0.015 * Math.sin(t * 0.6);
  brazo(p, 'I', -0.05, 0.35, 0.95, 1.56, 0.2, e); brazo(p, 'D', 0.02, 0.31, 0.94, 1.49, 0.2, e);
  p.pecRx = 0.05 * e - 0.02 * r; p.cabRx = 0.35 * e; p.cueRx = 0.1 * e; p.parpado = e;
  p.fIz = p.fDz = p.fTz = 0.01 * Math.sin(t * 0.7);
  p.brillo = 1 - 0.4 * e; p.opac = 1 - 0.55 * e; p.mirarPeso = 0.25; p.libreI = p.libreD = 0;
}
const ACTIVIDAD = { carta: poseCarta, señalar: poseSenalar, leer: poseLeer, archivar: poseArchivar };

// ── gestos puntuales (se mezclan encima del estado con su envolvente)
const GESTO = {
  saludo(p, k, t, d) {
    // codo bajo y antebrazo en alto, con la palma al frente: la mano oscila desde el codo y la muñeca la sigue
    const w = env(t, d), vaiven = suave((t - 0.25) / 0.2) * (1 - suave((t - d + 0.55) / 0.2)), o = Math.sin(t * 11) * vaiven;
    brazo(p, 'D', 0.99, 0.87, -0.73, 2.12 + 0.24 * o, 0, w); mano(p, 'D', 0.22 * Math.sin(t * 11 - 0.8) * vaiven, 0, 0, 0.05, 0.02, w);
    p.cabRz = mix(p.cabRz, -0.12, w); p.cabRx = mix(p.cabRx, -0.05, w); p.pelRz += 0.03 * w;
    p.cejaI += 0.8 * w; p.cejaD += 0.8 * w; p.bocaX += 0.2 * w; p.bocaA = Math.max(p.bocaA, 0.4 * w);
  },
  susto(p, k, t, d) {
    const w = env(t, d, 0.06, 0.45);
    brazo(p, 'I', 0.59, 0.35, 0.45, 2.14, 1, w); brazo(p, 'D', 0.59, 0.35, 0.45, 2.14, 1, w); mano(p, 'I', 0, 0, 0, 0, 0, w); mano(p, 'D', 0, 0, 0, 0, 0, w);
    p.torRx = mix(p.torRx, -0.15, w); p.cabRx = mix(p.cabRx, -0.12, w); p.alto += 0.05 * w;
    p.cejaI += 1.3 * w; p.cejaD += 1.3 * w; p.ojoG += w; p.bocaX = mix(p.bocaX, 0.5, w); p.bocaA = Math.max(p.bocaA, 0.8 * w); p.parpado *= 1 - w;
  },
  alegria(p, k, t, d) {
    const w = env(t, d, 0.2, 0.3), g = suave((t - 0.1) / 1.0);
    k.giro = g * TAU; p.alto += 0.07 * Math.sin(g * Math.PI);
    brazo(p, 'I', 0.2, 0.8, 0, 0.3, 0, w); brazo(p, 'D', 0.2, 0.8, 0, 0.3, 0, w);
    p.cabRx = mix(p.cabRx, -0.15, w); p.fIz += 0.15 * w * Math.sin(g * Math.PI); p.fDz -= 0.15 * w * Math.sin(g * Math.PI);
    p.cejaI += 0.9 * w; p.cejaD += 0.9 * w; p.bocaX += 0.35 * w; p.bocaA = Math.max(p.bocaA, 0.6 * w);
  },
  duda(p, k, t, d) {
    const w = env(t, d, 0.35, 0.4);
    brazo(p, 'D', 1.06, -0.26, 0.55, 2.25, 0.4, w); mano(p, 'D', 0, 0, 0, 1.5, 0.15, w);   // mano en la barbilla…
    brazo(p, 'I', 0.25, 0.05, 1.09, 1.57, 0.2, w);                                          // …y la otra sujeta el codo
    p.cabRz = mix(p.cabRz, 0.16, w); p.cabRy = mix(p.cabRy, -0.12, w); p.cabRx = mix(p.cabRx, -0.04, w); p.mirarPeso *= 1 - w;
    p.cejaD += 1.2 * w; p.cejaI -= 0.25 * w; p.bocaX = mix(p.bocaX, 0.7, w);
  },
};

// ═════════════════════════════════════════════════════════════════════════════
export function crearHolograma(opciones = {}) {
  const v = opciones.variante === 'ada' ? 'ada' : 'vega', V = VARIANTES[v], vega = v === 'vega';
  const calidad = ['alta', 'media', 'baja'].includes(opciones.calidad) ? opciones.calidad : 'alta';
  const rnd = azar(0x2545f491 ^ (++instancias * 7919) ^ (vega ? 0 : 0x51)), acento = opciones.color ?? V.colorA;
  const actividades = V.actividades.slice(), claves = [], mats = [];
  const root = new THREE.Group(); root.name = v;

  // esqueleto propio de la instancia
  const tabla = tablaHuesos(v), H = {}, huesos = [], base = {};
  for (const [n, padre, x, y, z] of tabla) {
    const b = new THREE.Bone(), P = padre ? tabla.find((h) => h[0] === padre) : null;
    b.name = n; b.position.set(x - (P ? P[2] : 0), y - (P ? P[3] : 0), z - (P ? P[4] : 0)); base[n] = b.position.clone();
    (padre ? H[padre] : root).add(b); H[n] = b; huesos.push(b);
  }
  root.updateMatrixWorld(true);
  const esqueleto = new THREE.Skeleton(huesos);
  const usar = (clave, crear) => (claves.push(clave), compartida(clave, crear));
  const geo = usar('cuerpo:' + v + ':' + calidad, () => geometriaCuerpo(v, calidad));

  // materiales: pasada de profundidad + holograma aditivo (comparten uniforms)
  const u = {
    uColorA: { value: new THREE.Color(acento) }, uColorB: { value: new THREE.Color(V.colorB) }, uTiempo: { value: 0 },
    uBrillo: { value: 1 }, uOpacidad: { value: 1 }, uSemilla: { value: rnd() * 10 },
    uGlitch: { value: new THREE.Vector4(0, 1, 0.05, 0.02) }, uDispersion: { value: new THREE.Vector2() },
  };
  const mat = (o) => (mats.push(o = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, ...o })), o);
  const matCuerpo = mat({ uniforms: u, vertexShader: HOLO_VS, fragmentShader: HOLO_FS, side: THREE.DoubleSide, forceSinglePass: true });
  const matProf = mat({ uniforms: u, vertexShader: HOLO_VS, fragmentShader: HOLO_FS, side: THREE.DoubleSide, forceSinglePass: true,
    colorWrite: false, depthWrite: true, blending: THREE.NoBlending, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const esfera = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.3);
  const cuerpo = new THREE.SkinnedMesh(geo, matCuerpo), prof = new THREE.SkinnedMesh(geo, matProf);
  for (const m of [prof, cuerpo]) { root.add(m); m.bind(esqueleto); m.boundingSphere = esfera; }
  prof.renderOrder = 1; cuerpo.renderOrder = 2;

  // emisor de suelo: disco con anillo + cono de luz tenue
  const ue = { uColorA: u.uColorA, uColorB: u.uColorB, uTiempo: u.uTiempo, uBrillo: { value: 1 } };
  const disco = new THREE.Mesh(usar('disco', () => new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2).translate(0, 0.004, 0)),
    mat({ uniforms: ue, vertexShader: PLANO_VS, fragmentShader: DISCO_FS }));
  const cono = new THREE.Mesh(usar('cono:' + calidad, () => new THREE.CylinderGeometry(0.3, 0.22, 0.95, calidad === 'baja' ? 12 : 24, 1, true).translate(0, 0.475, 0)),
    mat({ uniforms: ue, vertexShader: CONO_VS, fragmentShader: CONO_FS, side: THREE.DoubleSide, forceSinglePass: true }));
  disco.renderOrder = 2; cono.renderOrder = 3; root.add(disco, cono);

  // partículas (no en calidad baja): motas y chispas en root; órbitas (Vega) o letras (Ada) en el accesorio
  const up = { uColorA: u.uColorA, uColorB: u.uColorB, uTiempo: u.uTiempo, uChispa: { value: -1 }, uVisible: { value: 1 }, uAltoPx: { value: 800 } };
  const upA = { ...up, uVisible: { value: 0 } }, _v4 = new THREE.Vector4();
  const alto = (r) => { r.getCurrentViewport(_v4); up.uAltoPx.value = upA.uAltoPx.value = _v4.w; };
  if (calidad !== 'baja') {
    const n = calidad === 'alta' ? 1 : 0.6;
    const motas = new THREE.Points(usar('motas:' + calidad, () => geometriaParticulas([[0, Math.round(14 * n)], [1, Math.round(20 * n)]])),
      mat({ uniforms: up, vertexShader: PART_VS, fragmentShader: PART_FS }));
    const extra = new THREE.Points(usar('extra:' + v + ':' + calidad, () => geometriaParticulas([[vega ? 2 : 3, Math.round(14 * n)]])),
      mat({ uniforms: upA, vertexShader: PART_VS, fragmentShader: PART_FS }));
    for (const pt of [motas, extra]) { pt.frustumCulled = false; pt.renderOrder = 4; pt.onBeforeRender = alto; }
    root.add(motas); (vega ? H.carta : H.libro).add(extra);
  }

  // ── estado de la animación
  const k = { t: 0, fase: 0, amp: 0.25, vega, sem: rnd() * 6, giro: 0, pagina: 0, tPag: 0, parpadeo: 0, tParp: 2, habla: 0,
    yaw: 0, pit: 0, wMira: 0, tMira: 1, miraYaw: 0, miraPit: 0, tGlitch: 2 + rnd() * 3, gT: -1, gDur: 0 };
  const pose = poseNueva(), poseBase = poseNueva(), poseEst = poseNueva(), poseDesde = poseNueva();
  let estado = 'reposo', variante = null, tEst = 0, mezcla = 1, gestoAct = null, tG = 0, hayMirar = false;
  const objetivo = new THREE.Vector3(), _v = new THREE.Vector3();

  function evaluar(p) {
    if (estado === 'actividad') ACTIVIDAD[variante](p, k, tEst);
    else if (estado === 'descanso') (vega ? poseMeditar : poseEspera)(p, k, tEst);
    else if (estado === 'andar') poseAndar(p, k);
    else poseReposo(p, k);
  }
  function setEstado(nombre, { variante: va } = {}) {
    if (nombre === 'correr') nombre = 'andar';                  // flota: "correr" es andar más deprisa
    if (!ESTADOS.includes(nombre)) nombre = 'reposo';
    va = nombre !== 'actividad' ? null : actividades.includes(va) ? va : estado === 'actividad' ? variante : actividades[0];
    if (nombre === estado && va === variante) return;
    copiar(poseDesde, poseBase); mezcla = 0;
    if (nombre === 'andar' && estado !== 'andar') k.amp = 0.25;
    estado = nombre; variante = va; tEst = 0;
  }
  function gesto(nombre) {
    const d = DURACION[nombre]; if (!d) return 0;
    gestoAct = nombre; tG = 0; return d;
  }
  function mirar(punto) { hayMirar = !!punto; if (punto) objetivo.copy(punto); }

  function aplicar(p) {
    H.raiz.position.y = FLOTA + p.alto; H.raiz.rotation.y = k.giro;
    H.pelvis.position.set(p.pelX, base.pelvis.y + p.pelY, 0); H.pelvis.rotation.set(p.pelRx, p.pelRy, p.pelRz);
    H.torso.rotation.set(p.torRx, p.torRy, p.torRz); H.pecho.rotation.set(p.pecRx, p.pecRy, p.pecRz);
    H.cuello.rotation.set(p.cueRx, p.cueRy, p.cueRz); H.cabeza.rotation.set(p.cabRx, p.cabRy, p.cabRz);
    for (const L of ['I', 'D']) {
      const c = K[L], s = LADO[L];
      H['hombro' + L].rotation.set(p[c.hx], p[c.hy], p[c.hz]); H['codo' + L].rotation.set(p[c.cx], p[c.cy], 0);
      H['mano' + L].rotation.set(p[c.mx], p[c.my], p[c.mz]); H['dedos' + L].rotation.z = -s * p[c.ded]; H['indice' + L].rotation.z = -s * p[c.ind];
      H['muslo' + L].rotation.set(p[c.mlx], p[c.mly], p[c.mlz]); H['rodilla' + L].rotation.x = p[c.rx]; H['pie' + L].rotation.x = p[c.px];
    }
    H.faldaI.rotation.set(p.fIx, 0, p.fIz); H.faldaD.rotation.set(p.fDx, 0, p.fDz); H.faldaT.rotation.set(p.fTx, 0, p.fTz);
    H.ojos.scale.y = Math.max(0.1, (1 + 0.25 * p.ojoG) * (1 - Math.max(p.parpado, k.parpadeo)));
    H.boca.scale.x = p.bocaX; H.labio.scale.y = 1 + 3.2 * p.bocaA;
    H.cejaI.position.y = base.cejaI.y + 0.009 * p.cejaI; H.cejaI.rotation.z = 0.12 * p.cejaI;
    H.cejaD.position.y = base.cejaD.y + 0.009 * p.cejaD; H.cejaD.rotation.z = -0.12 * p.cejaD;
  }

  function update(dt, { velocidad = 0, hablando = false } = {}) {
    dt = clamp(dt || 0, 0, 0.1); k.t += dt; tEst += dt; u.uTiempo.value = k.t + u.uSemilla.value;
    if (estado === 'andar') {   // el ciclo avanza con la rapidez real: no patina
      const vel = Math.max(0, velocidad || 0); k.amp = amort(k.amp, clamp(vel, 0.25, 1.3), 4, dt);
      k.fase = (k.fase + dt * vel / (ZANCADA * k.amp) * TAU) % TAU;
    }
    if (estado === 'actividad' && variante === 'leer') { k.tPag = (k.tPag + dt) % 4.6; k.pagina = suave((k.tPag - 3.4) / 1.0); } else k.pagina = 0;

    // estado (mezclado ~0,3 s con la pose de partida) + gesto encima
    evaluar(poseEst);
    if (mezcla < 1) { mezcla = Math.min(1, mezcla + dt / 0.3); const w = suave(mezcla); for (const c of CAN) poseBase[c] = mix(poseDesde[c], poseEst[c], w); }
    else copiar(poseBase, poseEst);
    copiar(pose, poseBase); k.giro = 0;
    if (gestoAct) { tG += dt; if (tG >= DURACION[gestoAct]) gestoAct = null; else GESTO[gestoAct](pose, k, tG, DURACION[gestoAct]); }

    // hablando: pulsos de brillo y gestos pequeños con las manos libres
    k.habla = amort(k.habla, hablando ? 1 : 0, 5, dt);
    const h = k.habla, a1 = Math.sin(k.t * 2.7), a2 = Math.sin(k.t * 1.9 + 1.3);
    if (h > 1e-3) {
      pose.cDx -= h * pose.libreD * (0.22 + 0.18 * a1); pose.hDx -= h * pose.libreD * (0.1 + 0.08 * a1); pose.mDy += h * pose.libreD * 0.35 * a2;
      pose.cIx -= h * pose.libreI * (0.1 + 0.1 * a2); pose.mIy -= h * pose.libreI * 0.25 * a1;
      pose.cabRx += h * 0.035 * Math.sin(k.t * 5.1); pose.cabRz += h * 0.025 * Math.sin(k.t * 1.6);
      pose.bocaA = Math.max(pose.bocaA, h * (0.12 + 0.75 * Math.abs(Math.sin(k.t * 9.1) * Math.sin(k.t * 5.3 + 0.6))));   // sílabas
      const ceja = h * 0.7 * Math.max(0, Math.sin(k.t * 1.7)); pose.cejaI += ceja; pose.cejaD += ceja;
    }

    // mirada: hacia el punto pedido (con límites y suave) o, en reposo, alrededor de vez en cuando
    let yaw = 0, pit = 0, wm = 0;
    if (hayMirar) {
      root.updateWorldMatrix(true, false); root.worldToLocal(_v.copy(objetivo));
      const dy = _v.y - (1.62 + FLOTA + pose.alto + pose.pelY);
      yaw = clamp(Math.atan2(_v.x, _v.z), -1.2, 1.2); pit = clamp(Math.atan2(-dy, Math.hypot(_v.x, _v.z)), -0.45, 0.5); wm = 1;
    } else if (estado === 'reposo') {
      if ((k.tMira -= dt) <= 0) { k.tMira = 2.5 + rnd() * 4; k.miraYaw = rnd() < 0.35 ? 0 : (rnd() - 0.5) * 1.3; k.miraPit = (rnd() - 0.5) * 0.25; }
      yaw = k.miraYaw; pit = k.miraPit; wm = 1;
    }
    k.yaw = amort(k.yaw, yaw, 4, dt); k.pit = amort(k.pit, pit, 4, dt); k.wMira = amort(k.wMira, wm, 3, dt);
    const wl = k.wMira * pose.mirarPeso;
    if (wl > 1e-3) {
      pose.cabRy = mix(pose.cabRy, k.yaw * 0.55, wl); pose.cueRy = mix(pose.cueRy, k.yaw * 0.3, wl); pose.pecRy += k.yaw * 0.15 * wl;
      pose.cabRx = mix(pose.cabRx, k.pit * 0.7, wl); pose.cueRx = mix(pose.cueRx, k.pit * 0.3, wl);
    }

    // parpadeo
    if ((k.tParp -= dt) <= 0) k.tParp = 2.2 + rnd() * 3.5;
    k.parpadeo = k.tParp < 0.13 ? Math.sin((k.tParp / 0.13) * Math.PI) : 0;
    aplicar(pose);

    // accesorios
    if (vega) {
      H.carta.scale.setScalar(Math.max(1e-4, pose.propA)); H.carta.rotation.set(0.15, k.t * 0.5, 0);
      H.carta.position.y = base.carta.y + 0.008 * Math.sin(k.t * 1.6); H.anillo.rotation.y = k.t * 1.3;
      H.visor.rotation.x = -1.2 * pose.visor;
    } else {
      H.libro.scale.setScalar(Math.max(1e-4, pose.propA)); H.libro.position.y = base.libro.y + FLOTA + 0.01 * Math.sin(k.t * 1.3);
      H.libro.rotation.set(-0.5 + 0.03 * Math.sin(k.t * 0.8), 0.05 * Math.sin(k.t * 0.5), 0);
      H.tapaI.rotation.z = 0.12; H.tapaD.rotation.z = -0.12; H.pagina.rotation.z = -0.12 - (Math.PI - 0.24) * k.pagina;
      for (let i = 0; i < 6; i++) {
        const f = H['ficha' + i], a = (i / 6) * TAU + k.t * 0.22, r = 0.5 + 0.06 * Math.sin(k.t * 0.5 + i);
        f.scale.setScalar(Math.max(1e-4, pose.propB * suave(pose.propB * 1.5 - i * 0.08)));
        f.position.set(Math.sin(a) * r, base['ficha' + i].y + 0.4 * ((i * 0.37) % 1) - 0.15 + 0.05 * Math.sin(k.t * 0.8 + i * 1.7), Math.cos(a) * r);
        f.rotation.set(0.2 * Math.sin(k.t * 0.9 + i), a + 0.5 * Math.sin(k.t * 0.6 + i), 0.15 * Math.sin(k.t * 0.7 + i * 2));
      }
    }
    upA.uVisible.value = pose.propA;
    up.uChispa.value = gestoAct === 'alegria' ? tG : -1;

    // glitch ocasional: una franja se desplaza y la luz titila un instante
    let luz = 1;
    if ((k.tGlitch -= dt) <= 0) {
      k.tGlitch = 3 + rnd() * 5; k.gT = 0; k.gDur = 0.1 + rnd() * 0.14;
      u.uGlitch.value.set(0, 0.35 + rnd() * 1.3, 0.025 + rnd() * 0.06, (rnd() < 0.5 ? -1 : 1) * (0.012 + rnd() * 0.03));
    }
    if (k.gT >= 0) {
      k.gT += dt; const x = k.gT / k.gDur;
      if (x >= 1) { k.gT = -1; u.uGlitch.value.x = 0; } else { const on = Math.sin(x * 19) > -0.3 ? 1 : 0.3; u.uGlitch.value.x = on; luz = 0.85 + 0.15 * on; }
    }
    // susto: la figura se parte en rodajas ~0,3 s y se recompone
    if (gestoAct === 'susto') { const x = tG, d = x < 0.04 ? x / 0.04 : 1 - suave((x - 0.16) / 0.16); u.uDispersion.value.set(Math.max(0, d), Math.floor(x / 0.05)); luz *= 1 + 0.4 * Math.max(0, d); }
    else u.uDispersion.value.x = 0;
    if (gestoAct === 'alegria') luz *= 1 + 0.15 * Math.sin(Math.min(1, tG / DURACION.alegria) * Math.PI);
    const habla = 1 + h * (0.08 + 0.07 * Math.sin(k.t * 8.3) * Math.sin(k.t * 3.1));
    u.uBrillo.value = pose.brillo * luz * habla; u.uOpacidad.value = pose.opac;
    ue.uBrillo.value = (0.75 + 0.25 * pose.brillo) * (0.95 + 0.05 * Math.sin(k.t * 2.1)) * luz;
  }

  function dispose() {
    for (const c of claves) soltar(c);
    for (const m of mats) m.dispose();
    esqueleto.dispose(); claves.length = mats.length = 0;
  }

  copiar(poseBase, NEUTRA); update(0, {});
  const altura = Math.round((geo.boundingBox.max.y + FLOTA + 0.01) * 100) / 100;
  return {
    tipo: v, root, altura, radio: 0.32, velocidades: { andar: 1.0 }, sombra: false,
    estados: ESTADOS.slice(), actividades, gestos: Object.keys(DURACION), colorAcento: acento,
    setEstado, gesto, mirar, update, dispose,
  };
}
