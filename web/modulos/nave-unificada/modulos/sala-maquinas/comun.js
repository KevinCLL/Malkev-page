// comun.js · utilidades compartidas por las piezas de la sala de máquinas de La Malkevnia.
// Sin estado global: solo constantes, helpers y trozos de GLSL. Three.js r160 por import map ('three').
import * as THREE from 'three';

/* ---------- Paleta (sci-fi tranquilo, tonos púrpura) ---------- */
export const PALETA = {
  vacio: 0x05030c,
  casco: 0x2a2244,        // paredes
  metal: 0x3b3260,        // metal violáceo de la nave
  metalClaro: 0x6a5f94,
  oscuro: 0x18122b,
  goma: 0x0f0b1a,
  violeta: 0x9b7bff,      // color de la sala de máquinas en la nave
  lavanda: 0xb59bff,
  magenta: 0xff6ad5,
  plasma: 0xffd6ff,       // núcleo blanco rosado
  cian: 0x7fd6ff,         // refrigerante frío
  turquesa: 0x6affc8,     // estado correcto
  ambar: 0xffc27a,        // aviso
  critico: 0xff5c8a,      // crítico: rosa rojizo, nunca rojo puro
  texto: 0xe9e2ff,
  tenue: 0xa99cd6,
};
export const css = hex => '#' + new THREE.Color(hex).getHexString();

/* ---------- Calidad ---------- */
// 'alta' | 'media' | 'baja' → 2 | 1 | 0. Cada pieza decide sus números con esto.
export const nivelCalidad = c => (c === 'baja' ? 0 : c === 'media' ? 1 : 2);
export const porCalidad = (c, [baja, media, alta]) => [baja, media, alta][nivelCalidad(c)];

/* ---------- Materiales sencillos ---------- */
// Emisivo para el bloom de la nave (umbral 0.82): intensidad > 1 brilla.
export const glow = (color, intensidad = 1, extra = {}) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensidad), toneMapped: false, ...extra });

/* ---------- Texturas de canvas ---------- */
export function texturaCanvas(w, h, dibujar, { repetir = null, srgb = true, letras = false } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.version = 0;      // en blanco no se sube a la tarjeta
  const pintar = () => { c.width = w; dibujar(g, w, h); t.needsUpdate = true; };      // de cero: puede ser la segunda vez
  if (letras) conLetras(pintar); else pintar();
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repetir) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repetir[0], repetir[1]); }
  t.anisotropy = 4;
  return t;
}

/* ---------- Píxeles sanos ---------- */
// Basta un píxel con un valor imposible (negativo, infinito o NaN) para que el resplandor de la nave lo reparta a su alrededor y
// salga un cuadrado negro o blanco. Hay dos defensas. Los `varying` se leen dentro de la parte cubierta del píxel (centroid):
// con multimuestreo, en el borde de una pieza más fina que un píxel, su valor se calcula fuera del triángulo y una coordenada
// que iba de −1 a 1 puede valer 9. Y el color se recorta justo antes de escribirlo.
const LIMPIAR = /* glsl */`
{
  ivec4 smqE = floatBitsToInt(gl_FragColor) & 0x7f800000;                              // exponente lleno: NaN o infinito
  if (any(equal(smqE, ivec4(0x7f800000)))) gl_FragColor = vec4(0.);
  gl_FragColor = vec4(clamp(gl_FragColor.rgb, 0., 48.), clamp(gl_FragColor.a, 0., 1.));
}
`;
const centrar = (s, lado) => {
  for (const p of ['uv_pars_', 'color_pars_', 'normal_pars_']) s = s.replace(`#include <${p}${lado}>`, () => THREE.ShaderChunk[p + lado]);
  return s.replace(/(centroid\s+)?\bvarying\b/g, 'centroid varying');
};
// Para el código de un material Standard de Three (acabados.js)
export function sanearSolido(sh) {
  sh.vertexShader = centrar(sh.vertexShader, 'vertex');
  sh.fragmentShader = centrar(sh.fragmentShader, 'fragment').replace('#include <opaque_fragment>', '#include <opaque_fragment>' + LIMPIAR);
}
const sanos = new WeakSet();
// Protege todos los ShaderMaterial que cuelguen de `obj`. Hay que llamarla antes de compilarlos.
export function sanear(obj) {
  obj.traverse(o => {
    for (const m of [].concat(o.material || [])) {
      if (!m || sanos.has(m)) continue;
      if (m.isShaderMaterial) {
        const f = centrar(m.fragmentShader, 'fragment'), i = f.indexOf('#include <tonemapping_fragment>'), k = i < 0 ? f.lastIndexOf('}') : i;
        m.vertexShader = centrar(m.vertexShader, 'vertex'); m.fragmentShader = f.slice(0, k) + LIMPIAR + f.slice(k);
        sanos.add(m);
      }
    }
  });
}

/* ---------- Liberar memoria de GPU ---------- */
// Recorre el objeto y libera geometrías, materiales y texturas. Marca con userData.compartido = true
// lo que no se deba liberar (por ejemplo el mapa de entorno, que es de la sala).
export function liberar(obj) {
  if (!obj) return;
  const vistos = new Set();
  const tex = m => { for (const k in m) { const v = m[k]; if (v && v.isTexture && !v.userData?.compartido && !vistos.has(v)) { vistos.add(v); v.dispose(); } } };
  obj.traverse(n => {
    if (n.geometry && !n.geometry.userData?.compartido && !vistos.has(n.geometry)) { vistos.add(n.geometry); n.geometry.dispose(); }
    for (const m of [].concat(n.material || [])) {
      if (!m || m.userData?.compartido || vistos.has(m)) continue;
      vistos.add(m); tex(m); for (const u of Object.values(m.uniforms || m.userData?.u || {})) if (u.value?.isTexture && !u.value.userData?.compartido && !vistos.has(u.value)) { vistos.add(u.value); u.value.dispose(); }
      m.dispose();
    }
  });
  obj.removeFromParent();
}

/* ---------- Mapa de entorno procedural (reflejos de los metales) ---------- */
// Una sala púrpura con tiras de luz, pasada por PMREM. Se usa como material.envMap (nunca scene.environment:
// eso cambiaría toda la nave). Una por renderer.
const entornos = new WeakMap();
export function crearEntorno(renderer) {
  if (!renderer) return null;
  if (entornos.has(renderer)) return entornos.get(renderer);
  const s = new THREE.Scene();
  const caja = new THREE.Mesh(new THREE.BoxGeometry(12, 4, 12), new THREE.MeshBasicMaterial({ color: 0x120c22, side: THREE.BackSide }));
  caja.position.y = 1.5; s.add(caja);
  const tira = (w, h, d, x, y, z, c, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); s.add(m); };
  tira(10, .06, .3, 0, 3.4, -2, 0xb9a8ff, 3); tira(10, .06, .3, 0, 3.4, 2, 0xb9a8ff, 3);           // luces de techo
  tira(.1, .05, 11, -5.9, .2, 0, 0x6b4fd8, 4); tira(.1, .05, 11, 5.9, .2, 0, 0x6b4fd8, 4);            // franjas bajas
  tira(.8, 2.6, .8, 0, 1.4, 0, 0xc59bff, 2.2);                                                        // el núcleo
  tira(3, 1.2, .1, -3, 1.8, -5.9, 0x7fd6ff, 1.2); tira(3, 1.2, .1, 3, 1.8, 5.9, 0xff6ad5, .9);       // pantallas
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(s, 0.035);
  pm.dispose();
  s.traverse(n => { n.geometry?.dispose(); n.material?.dispose?.(); });
  const t = rt.texture; t.userData.compartido = true; t.userData.rt = rt;
  entornos.set(renderer, t);
  return t;
}

/* ---------- GLSL compartido ---------- */
// Ruido simplex 3D de Ian McEwan y Stefan Gustavson (Ashima Arts, licencia MIT), más fbm y hash.
export const GLSL_RUIDO = /* glsl */`
vec3 mod289(vec3 x){ return x - floor(x * (1.0/289.0)) * 289.0; }
vec4 mod289(vec4 x){ return x - floor(x * (1.0/289.0)) * 289.0; }
vec4 permute(vec4 x){ return mod289(((x*34.0)+10.0)*x); }
vec4 taylorInvSqrt(vec4 r){ return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v){
  const vec2 C = vec2(1.0/6.0, 1.0/3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.5 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 105.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}
// fbm con número de octavas en tiempo de ejecución (máx. 6)
float fbm(vec3 p, int oct){
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 6; i++) { if (i >= oct) break; s += a * snoise(p); p = p * 2.03 + vec3(17.1, 9.2, 3.7); a *= 0.5; }
  return s;
}
float hash11(float p){ p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash13(vec3 p3){ p3 = fract(p3 * 0.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
vec3 hash33(vec3 p3){ p3 = fract(p3 * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yxz + 33.33); return fract((p3.xxy + p3.yxx) * p3.zyx); }
`;

// Rampa de color del plasma: t en 0..1 (frío violeta → magenta → blanco rosado → blanco azulado muy caliente)
export const GLSL_RAMPA_PLASMA = /* glsl */`
vec3 rampaPlasma(float t){
  t = clamp(t, 0.0, 1.0);
  vec3 a = vec3(0.32, 0.16, 0.85);   // violeta
  vec3 b = vec3(0.86, 0.30, 0.95);   // magenta
  vec3 c = vec3(1.00, 0.80, 1.00);   // blanco rosado
  vec3 d = vec3(0.85, 0.93, 1.00);   // blanco azulado
  if (t < 0.4) return mix(a, b, t / 0.4);
  if (t < 0.75) return mix(b, c, (t - 0.4) / 0.35);
  return mix(c, d, (t - 0.75) / 0.25);
}
`;

/* ---------- Pequeños helpers ---------- */
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp01 = x => (x < 0 ? 0 : x > 1 ? 1 : x);
export const suavizar = (actual, objetivo, dt, tau) => actual + (objetivo - actual) * (1 - Math.exp(-dt / Math.max(1e-4, tau)));

/* ---------- Mallas grandes ---------- */
// Lista de números sobre un typed array que crece. Rellenar una malla así cuesta menos que con push y no deja nada que recoger.
export class Lista {
  constructor(Tipo, n) { this.d = new Tipo(n); this.n = 0; }
  // hace hueco para k números más y devuelve dónde empiezan
  sitio(k) {
    const n = this.n, hasta = this.n = n + k;
    if (hasta > this.d.length) { const d = new this.d.constructor(Math.max(hasta, this.d.length * 2)); d.set(this.d); this.d = d; }
    return n;
  }
  // lo que lleva, en un array del tamaño justo
  justa(Tipo = this.d.constructor) { return Tipo === this.d.constructor ? this.d.slice(0, this.n) : new Tipo(this.d.subarray(0, this.n)); }
}
// Los acumuladores de una malla pesan más que la malla: en vez de crear unos por pieza se prestan siempre los mismos. Quien termina de
// construir la sala llama a tirarMoldes().
const moldes = new Map();
export const pedirMolde = (Clase) => { const l = moldes.get(Clase); return l?.length ? l.pop().vaciar() : new Clase(); };
export const devolverMolde = o => { const l = moldes.get(o.constructor); if (!l) moldes.set(o.constructor, [o]); else if (!l.includes(o)) l.push(o); };
export const tirarMoldes = () => moldes.clear();
// índice de una geometría de nv vértices
export const indice = (l, nv) => new THREE.BufferAttribute(l.justa(nv > 65535 ? Uint32Array : Uint16Array), 1);

/* ---------- Letras ---------- */
// Las de la nave, con los pesos que usa la sala. Se piden nada más abrir el módulo, y se sabe que están porque se cumple la promesa.
// document.fonts.check no vale para eso: primero le pregunta al sistema si tiene una letra que se llame igual, y en Windows la página espera
// parada a que conteste (2,6 s una vez, con los sombreadores compilándose).
const LETRAS = ['500 20px Orbitron', '700 20px Orbitron', '400 20px "Exo 2"', '600 20px "Exo 2"', '500 20px "JetBrains Mono"', '600 20px "JetBrains Mono"'];
const F = globalThis.document?.fonts; let hayLetras = !F?.load;
const llegan = hayLetras ? null : Promise.all(LETRAS.map(l => F.load(l).catch(() => null))).then(() => { hayLetras = true; });
// Los textos se dibujan cuando están las letras, ni antes ni a medias: con otras habría que pedírselas al sistema, que también para la página, y
// dibujarlo todo dos veces. Nadie las espera: la sala se sigue construyendo y, cuando llegan, lo que quedó pendiente se dibuja a trozos cortos.
// Si a los diez segundos no han venido, se dibuja con las del sistema y se repite cuando vengan.
const pendientes = new Set(), provisionales = new Set(); let tanda = null;
const yaToca = hayLetras ? null : Promise.race([llegan, new Promise(ok => setTimeout(ok, 10000))]);
function* dibujarPendientes() {
  for (const d of pendientes) {                       // lo que se apunte mientras tanto también entra
    pendientes.delete(d); if (!hayLetras) provisionales.add(d);
    try { const r = d(); if (r?.next) yield* r; } catch (e) { console.warn('sala-maquinas: un texto no se ha dibujado', e); }
    yield;
  }
}
const vaciar = () => { tanda ??= yaToca.then(() => porPartes(dibujarPendientes())).then(() => { tanda = null; if (pendientes.size) vaciar(); }); };
llegan?.then(() => { for (const d of provisionales) pendientes.add(d); provisionales.clear(); if (pendientes.size) vaciar(); });
/** Llama a `dibujar` en cuanto se puedan dibujar textos: ahora mismo, y devuelve true, o más tarde. Puede ser un generador. */
export function conLetras(dibujar) {
  if (hayLetras && !tanda) { const r = dibujar(); if (r?.next) deGolpe(r); return true; }
  pendientes.add(dibujar); vaciar(); return false;
}
/** Lo mismo dentro de una construcción por partes, para un dibujo largo escrito como generador. */
export function* conLetrasPorPartes(dibujar) { if (hayLetras && !tanda) yield* dibujar(); else conLetras(dibujar); }
/** Se cumple cuando no queda ningún texto por dibujar. */
export const textosListos = async () => { while (tanda) await tanda; };

/* ---------- Construir por partes ---------- */
// Lo que tarda en construirse se escribe como generador, con un `yield` entre faena y faena. Quien lo llama elige: de golpe…
export const deGolpe = g => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
// …o soltando la página cada `rato` milisegundos, para que la pantalla de carga no se pare. Con un canal de mensajes se sigue enseguida;
// un setTimeout encadenado espera 4 ms cada vez. Los trozos hacen cola como los de los demás módulos: pidiéndolos con prioridad
// (scheduler.postTask) la sala acaba antes, pero la nave entera tarda más.
export async function porPartes(g, rato = 10) {
  const canal = new MessageChannel(); let seguir = null; canal.port1.onmessage = () => seguir();
  try {
    for (;;) {
      const fin = performance.now() + rato; let r;
      do { r = g.next(); if (r.done) return r.value; } while (performance.now() < fin);
      await new Promise(ok => { seguir = ok; canal.port2.postMessage(0); });
    }
  } finally { canal.port1.close(); }
}
