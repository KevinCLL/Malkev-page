// curvatura.js · Agujeros negros y agujeros de gusano con la luz trazada de verdad
//
// Cada píxel lanza un rayo y lo integra por el espacio curvado (métrica de Schwarzschild para el
// agujero negro, de Ellis para el de gusano). De ahí salen solos la sombra, el anillo de fotones, el
// disco doblado por encima y por debajo, y las estrellas del fondo estiradas en arcos.
//
//   crearAgujeroNegro({ R, interior, exterior, temperatura, disco, sentido, calidad, semilla, tiempo, cielo, nebulosa, delante })
//   crearAgujeroDeGusano({ R, otroCielo, calidad, tiempo, cielo, delante })
//     -> { mesh, ocultador, radioSombra, dispose() }   (mesh y ocultador se cuelgan en el centro del objeto)
//
// `cielo` y `otroCielo` son uniforms { value: samplerCube } (los de createBackdrop().textura).
// Lo que ya está pintado en pantalla (estrellas, compañera, nebulosas) se captura justo antes de
// dibujar y se usa como fondo de los rayos; lo que cae fuera de pantalla sale del cubo del cielo.
// `delante` es la lista viva de planetas y lunas, [{ position (mundo), radio }]: los que están más cerca que el agujero
// también salen en esa captura, pero su luz no pasa por él. Se quitan del fondo, o se verían repetidos en la lente.

import * as THREE from 'three';
import { SEGURO_GLSL } from './seguro.js';

const ORDEN = 7;           // después de coronas y nebulosas (1-6), antes de chorros (8)
const DELANTE = 6;         // cuántos planetas y lunas de delante se quitan del fondo: los que más bulto hacen

const VERT = /* glsl */`
uniform vec4 uRect; uniform float uZ; uniform mat4 uInvP; uniform mat3 uCamR;
varying vec3 vDir;
void main(){
  vec2 n = mix(uRect.xy, uRect.zw, position.xy * 0.5 + 0.5);
  vec4 h = uInvP * vec4(n, -1.0, 1.0);
  vDir = uCamR * (h.xyz / h.w);
  gl_Position = vec4(n, uZ, 1.0);
}`;

const COMUN = /* glsl */`
precision highp float;
uniform vec3 uRo; uniform mat3 uW2L, uL2W; uniform mat4 uP;
uniform sampler2D uFondo; uniform samplerCube uCielo;
uniform float uCaptura, uHayCielo, uVela, uBmax, uPix, uT;
uniform vec4 uDelante[${DELANTE}]; uniform int uCuantos; uniform int uCero;     // lo que hay entre la cámara y el agujero: hacia dónde cae y el coseno de lo que abulta
varying vec3 vDir;${SEGURO_GLSL}float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// Luz que llega de una dirección del fondo (dL en ejes locales); a = 0 si no hay de dónde sacarla.
// Lecturas con el nivel a mano (no hay mipmaps): si usaran derivadas, el compilador de Windows (D3D) no podría
// saltarse las ramas y lanzaría los rayos extra del anillo en todos los píxeles.
vec4 fondo(vec3 dL){
  vec3 dW = uL2W * dL;
  vec4 cub = uHayCielo > 0.5 ? vec4(textureLod(uCielo, dW, 0.0).rgb, 1.0) : vec4(0.0);
  if (uCaptura < 0.5) return cub;
  float tapa = 0.0;
  for (int i = 0; i < uCuantos; i++) {
    vec4 q = uDelante[i]; float c = dot(dW, q.xyz); if (c <= q.w) continue;
    if (uVela < 0.5) { tapa = max(tapa, smoothstep(q.w, mix(q.w, 1.0, 0.12), c)); continue; }        // detrás está el cielo del cubo
    vec3 o = dW - q.xyz * c; float s = max(length(o), 1e-4), g = 2.0 * acos(q.w) - atan(s, c); dW = q.xyz * cos(g) + o / s * sin(g);   // en una nebulosa, la nube de alrededor, reflejada
  }
  vec3 dV = mat3(viewMatrix) * dW;
  if (uVela > 0.5) {      // dentro de una nebulosa, que en el cubo del cielo no está: lo que cae un poco fuera de la pantalla sale de ella, reflejada en los bordes
    vec4 ce = uP * vec4(dV.xy, min(dV.z, -0.25 * length(dV.xy) - 1e-4), 0.0); vec2 n = ce.xy / ce.w, sale = max(abs(n) - 1.0, 0.0) / vec2(uP[0][0], uP[1][1]);
    vec3 c = limpio(textureLod(uFondo, clamp(1.0 - abs(mod(n * 0.5 + 0.5, 2.0) - 1.0), 0.002, 0.998), 0.0).rgb); float l = length(sale);
    return vec4(mix(cub.rgb, min(c, vec3(l > 0.0 ? 2.0 : 24.0)), 1.0 - smoothstep(0.05, 0.9, l)), 1.0);
  }
  if (dV.z > -0.03) return uHayCielo > 0.5 ? cub : vec4(0.0, 0.0, 0.0, 1.0);
  vec4 cl = uP * vec4(dV, 0.0); vec2 uv = cl.xy / cl.w * 0.5 + 0.5;
  vec2 m = min(uv, 1.0 - uv); float e = smoothstep(0.0, 0.06, min(m.x, m.y));
  vec3 pan = mix(min(limpio(textureLod(uFondo, clamp(uv, 0.002, 0.998), 0.0).rgb), vec3(24.0)), cub.rgb, tapa);
  return vec4(mix(uHayCielo > 0.5 ? cub.rgb : pan * 0.6, pan, e), 1.0);
}
`;

/* ---------------- Agujero negro ---------------- */

const FRAG_NEGRO = /* glsl */`
${COMUN}
uniform float uIn, uOut, uT0, uBrillo, uGiro, uSem, uHalo;
// Color de cuerpo negro, lineal y con el máximo a 1
vec3 negro(float K){
  float t = clamp(K, 1200.0, 32000.0) / 100.0; vec3 c;
  if (t <= 66.0) c = vec3(1.0, clamp(0.39008 * log(t) - 0.63184, 0.0, 1.0), t <= 19.0 ? 0.0 : clamp(0.54321 * log(t - 10.0) - 1.19625, 0.0, 1.0));
  else c = vec3(clamp(1.29294 * pow(t - 60.0, -0.1332), 0.0, 1.0), clamp(1.12989 * pow(t - 60.0, -0.0755), 0.0, 1.0), 1.0);
  return pow(c, vec3(2.4));
}
float rv(vec2 p, float per){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float a = mod(i.x, per), b = mod(i.x + 1.0, per);
  return mix(mix(h21(vec2(a, i.y)), h21(vec2(b, i.y)), f.x), mix(h21(vec2(a, i.y + 1.0)), h21(vec2(b, i.y + 1.0)), f.x), f.y);
}
// Hebras del disco: ruido estirado a lo largo del giro. lod = celdas por píxel (se apagan las que no caben)
float vetas(float vuelta, float lr, float lod){
  float s = 0.0, a = 0.5, per = 3.0, y = lr * 6.0 + uSem, fy = 6.0; vuelta = fract(vuelta);
  for (int i = uCero; i < OCT; i++) {
    s += a * mix(0.5, rv(vec2(vuelta * per, y), per), smoothstep(1.1, 0.3, lod * fy));
    per *= 2.0; y = y * 2.17 + 5.1; fy *= 2.17; a *= 0.60;
  }
  return s;
}
float perfil(float x){ return pow(x, -0.75) * pow(max(1.0 - 0.94 * sqrt(1.0 / x), 0.0), 0.25) * 1.95; }   // T/Tmax de un disco fino
float desplazamiento(vec3 p, float r, vec3 v){       // Doppler relativista + corrimiento gravitatorio
  float beta = sqrt(0.5 / max(r - 1.0, 0.55)); beta = min(beta, 0.86);
  vec3 dir = vec3(-p.z, 0.0, p.x) / r * sign(uGiro);
  return sqrt(max(1.0 - 1.5 / r, 0.03)) / (1.0 + beta * dot(dir, normalize(v)));
}
vec4 disco(vec3 p, vec3 v){
  float r = length(p.xz), x = r / uIn;
  float lr = log(x), vu = atan(p.z, p.x) / 6.2831853;
  float lod = uPix * length(uRo) / r;
  float om = uGiro * pow(x, -1.5) / 6.2831853;       // rotación kepleriana en dos fases, para que la cizalla no se acumule
  float P = 16.0, f1 = fract(uT / P), f2 = fract(uT / P + 0.5), m = 1.0 - abs(2.0 * f1 - 1.0);
  float esp = lr * 0.42 * sign(uGiro);
  float st = 0.0; for (int j = uCero; j < 2; j++) st += vetas(vu + esp - om * (j == 0 ? f2 : f1) * P, j == 0 ? lr + 3.7 : lr, lod) * (j == 0 ? 1.0 - m : m);
  float hebra = smoothstep(0.32, 0.98, st);
  float borde = smoothstep(1.0, 1.10, x) * (1.0 - smoothstep(0.42, 1.0, (r - uIn) / (uOut - uIn) + 0.22 * (st - 0.6)));
  float g = desplazamiento(p, r, v), Tn = perfil(x);
  vec3 c = negro(uT0 * Tn * g) * pow(max(Tn, 0.02), 2.1) * pow(g, 2.7) * (0.16 + 1.55 * hebra * hebra + 0.35 * st);
  float alfa = clamp(borde * (0.30 + 1.05 * hebra + 0.55 * exp(-lr * 2.2)), 0.0, 0.985);
  return vec4(c * uBrillo, alfa);
}
float E(float y){ return tanh(1.2 * y); }            // ~erf
vec4 traza(vec3 rd){
  vec3 ro = uRo;
  float tca = -dot(ro, rd), dist = length(ro);
  float b = length(ro + rd * tca), R0 = uBmax * 1.001;
  if (dist > R0 && (tca < 0.0 || b > uBmax)) return vec4(0.0, 0.0, 0.0, -1.0);
  vec3 x = dist > R0 ? ro + rd * (tca - sqrt(max(R0 * R0 - b * b, 0.0))) : ro;
  vec3 v = rd, hv = cross(x, v); float h2 = dot(hv, hv);
  vec3 luz = vec3(0.0); float T = 1.0, r = length(x), corte = 0.0; bool fuera = false;
  for (int i = 0; i < PASOS; i++) {
    float ds = clamp(r * PASO, 0.035, 3.0);
    vec3 vm = v - (0.75 * h2 * ds / (r * r * r * r * r)) * x;
    vec3 xn = x + vm * ds; float rn = length(xn);
    v = vm - (0.75 * h2 * ds / (rn * rn * rn * rn * rn)) * xn;
#ifdef DISCO
    vec3 md = 0.5 * (x + xn); float rho = length(md.xz);
    if (x.y * xn.y < 0.0) corte += 1.0;
  #if MUESTRAS == 1
    // con un rayo por píxel las imágenes que se amontonan junto al anillo de fotones saldrían a puntos: ahí no se pintan
    if (corte < 1.5 || (corte < 2.5 && abs(b - 2.6) > 2.2 * uPix * dist))
  #endif
    if (rho > uIn * 0.8 && rho < uOut * 1.05) {
      // atmósfera del disco: la columna de una capa gaussiana, integrada a mano en cada tramo
      float H = 0.022 * rho + 0.05, dy = xn.y - x.y;
      if (min(abs(x.y), abs(xn.y)) < 3.0 * H || x.y * xn.y < 0.0) {
        float q = abs(dy) < 0.02 * H ? exp(-md.y * md.y / (H * H)) : 0.886 * H * abs(E(xn.y / H) - E(x.y / H)) / abs(dy);
        float gx = desplazamiento(vec3(md.x, 0.0, md.z), rho, v), tx = perfil(max(rho / uIn, 1.06));
        float caida = smoothstep(0.8, 1.08, rho / uIn) * (1.0 - smoothstep(0.35, 1.0, (rho - uIn) / (uOut - uIn)));
        luz += T * negro(uT0 * tx * gx) * pow(tx, 2.4) * pow(gx, 2.7) * caida * q * ds * uHalo * uBrillo;
      }
      if (x.y * xn.y < 0.0) {
        vec3 p = mix(x, xn, x.y / (x.y - xn.y)); float rp = length(p.xz);
        if (rp > uIn && rp < uOut) { vec4 d = disco(p, v); luz += T * d.rgb * d.a; T *= 1.0 - d.a; }
      }
    }
#endif
    x = xn; r = rn;
    if (r < 1.0) break;
    if (r > R0 && dot(x, v) > 0.0) { fuera = true; break; }
    if (T < 0.012) { fuera = true; break; }
  }
  float a = 1.0;
  if (fuera) {
    float f = dist > R0 ? smoothstep(0.5, 1.0, b / uBmax) : 0.0;   // hacia el borde la curvatura se apaga y empalma con la escena
    vec4 F = fondo(normalize(mix(normalize(v), rd, f)));
    luz += T * F.rgb; a = mix(1.0 - T, 1.0, F.a);
  }
  return vec4(luz, a);
}
void main(){
  vec3 dx = dFdx(vDir), dy = dFdy(vDir);   // fuera de toda rama
  vec3 rd = normalize(uW2L * normalize(vDir)); int rayos = 1;
#if MUESTRAS > 1
  // El anillo de fotones es finísimo: ahí (y solo ahí) se lanzan más rayos por píxel. En un bucle desde uCero, que siempre vale 0:
  // el compilador de Windows copiaría el trazado cuatro veces y tardaría dos segundos (ver cielo.js)
  float dist = length(uRo), b = length(cross(uRo, rd)), px = uPix * dist;
  if (dot(uRo, rd) < 0.0 && abs(b - 2.62) < 0.06 + 1.6 * px && px < 0.9) rayos = MUESTRAS;
#endif
  vec4 c = vec4(0.0);
  for (int i = uCero; i < rayos; i++) {
    vec2 o = i == 0 ? vec2(0.0) : i == 1 ? vec2(0.25, 0.5) : i == 2 ? vec2(-0.5, 0.25) : vec2(0.5, -0.25);
    c += traza(i == 0 ? rd : normalize(uW2L * normalize(vDir + dx * o.x + dy * o.y)));
  }
  if (c.a < 0.0) discard;
  gl_FragColor = c / float(rayos);
}`;

/* ---------------- Agujero de gusano (Ellis) ---------------- */

const FRAG_GUSANO = /* glsl */`
${COMUN}
uniform samplerCube uOtro; uniform float uHayOtro; uniform mat3 uGiroOtro;
void main(){
  vec3 rd = normalize(uW2L * normalize(vDir)), ro = uRo;      // unidades: radio de la garganta = 1
  float dist = length(ro), tca = -dot(ro, rd), b0 = length(ro + rd * tca);
  if (dist > uBmax && (tca < 0.0 || b0 > uBmax)) discard;
  vec3 er = ro / dist; float cr = dot(rd, er); vec3 et = rd - er * cr; float st = length(et); et = st > 1e-5 ? et / st : vec3(0.0);
  float b = max(dist, 1.0001) * st;                           // parámetro de impacto
  float l = sqrt(max(dist * dist - 1.0, 1e-4)), vl = cr, phi = 0.0, L1 = max(uBmax * 1.3, l + 2.0);
  float minr = dist;
  for (int i = 0; i < PASOS; i++) {
    float r2 = l * l + 1.0, ds = PASO * (0.35 + sqrt(r2));
    vl += 0.5 * ds * b * b * l / (r2 * r2);
    l += vl * ds; phi += ds * b / r2;
    r2 = l * l + 1.0; vl += 0.5 * ds * b * b * l / (r2 * r2);
    minr = min(minr, sqrt(r2));
    if (abs(l) > L1) break;
  }
  float r = sqrt(l * l + 1.0), sg = l > 0.0 ? 1.0 : -1.0, sn = min(b / r, 1.0);
  vec3 e = cos(phi) * er + sin(phi) * et, ep = -sin(phi) * er + cos(phi) * et;
  vec3 d = normalize(e * abs(vl) + ep * sn);
  vec3 luz; float a = 1.0;
  if (l > 0.0) {
    float f = dist > uBmax ? smoothstep(0.45, 1.0, b0 / uBmax) : 0.0;
    vec4 F = fondo(normalize(mix(d, rd, f))); luz = F.rgb; a = F.a;
  } else {
    luz = uHayOtro > 0.5 ? textureLod(uOtro, uGiroOtro * d, 0.0).rgb * 3.6 : vec3(0.02, 0.02, 0.05);
  }
  // En la garganta la luz da vueltas antes de decidirse: un cerco finísimo
  float cerco = 0.7 * exp(-cuad((b - 1.0) / 0.014)) + 0.06 * exp(-cuad((b - 1.0) / 0.12));
  float on = 0.75 + 0.25 * sin(atan(dot(rd, vec3(0.3, 0.9, 0.1)), dot(rd, vec3(0.9, -0.2, 0.4))) * 9.0 + uT * 0.6);
  luz += mix(vec3(0.42, 0.62, 1.0), vec3(0.80, 0.55, 1.0), 0.5 + 0.5 * sin(uT * 0.23)) * cerco * on * 0.55;
  gl_FragColor = vec4(luz, max(a, clamp(cerco, 0.0, 1.0)));
}`;

/* ---------------- Malla común: rectángulo en pantalla + captura del fondo ---------------- */

const _c = new THREE.Vector3(), _cam = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _u = new THREE.Vector3(), _w = new THREE.Vector3(), _n = new THREE.Vector3(), _p = new THREE.Vector3();
const _m4 = new THREE.Matrix4(), _tam = new THREE.Vector2(), _cero = new THREE.Vector2();

function mallaCurva({ frag, defines, uniforms, R, alcance, frente, cielo, delante }) {
  const u = {
    uRect: { value: new THREE.Vector4(-1, -1, 1, 1) }, uZ: { value: 0 }, uInvP: { value: new THREE.Matrix4() }, uCamR: { value: new THREE.Matrix3() },
    uRo: { value: new THREE.Vector3() }, uW2L: { value: new THREE.Matrix3() }, uL2W: { value: new THREE.Matrix3() }, uP: { value: new THREE.Matrix4() },
    uFondo: { value: null }, uCaptura: { value: 0 }, uHayCielo: { value: 0 }, uVela: { value: 0 }, uCielo: cielo || { value: null },
    uDelante: { value: Array.from({ length: DELANTE }, () => new THREE.Vector4(0, 0, -1, 2)) }, uCuantos: { value: 0 },
    uBmax: { value: alcance }, uPix: { value: 0.001 }, ...uniforms,
  };
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: frag, defines, uniforms: u, transparent: true, depthWrite: false, depthTest: true,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const geo = new THREE.PlaneGeometry(2, 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = ORDEN;
  let tex = null, texTipo = null;

  function rect(camera, dist, Rw) {
    // Silueta de la esfera de alcance proyectada; si la cámara está dentro (o casi), pantalla entera
    const B = alcance * Rw, r = u.uRect.value; r.set(-1, -1, 1, 1);
    if (dist < B * 1.08) return true;
    _n.copy(_cam).sub(_c).divideScalar(dist);
    const k = B * B / dist, rr = B * Math.sqrt(1 - (B / dist) ** 2);
    _u.set(0, 1, 0); if (Math.abs(_n.y) > 0.9) _u.set(1, 0, 0);
    _w.crossVectors(_n, _u).normalize(); _u.crossVectors(_w, _n);
    let x0 = 9, y0 = 9, x1 = -9, y1 = -9;
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      _p.copy(_c).addScaledVector(_n, k).addScaledVector(_u, Math.cos(a) * rr * 1.02).addScaledVector(_w, Math.sin(a) * rr * 1.02).applyMatrix4(camera.matrixWorldInverse);
      if (_p.z > -camera.near) return true;
      _p.applyMatrix4(camera.projectionMatrix);
      x0 = Math.min(x0, _p.x); x1 = Math.max(x1, _p.x); y0 = Math.min(y0, _p.y); y1 = Math.max(y1, _p.y);
    }
    if (x0 > 1 || x1 < -1 || y0 > 1 || y1 < -1) return false;
    r.set(Math.max(-1, x0), Math.max(-1, y0), Math.min(1, x1), Math.min(1, y1));
    return true;
  }

  // Los de delante, de mayor a menor. Cerca del plano del agujero se van encogiendo, para que al cruzarlo no cambie nada de golpe
  function apartaDelante(dist) {
    const lista = u.uDelante.value; let n = 0;
    if (delante && dist > 1e-6) {
      _n.copy(_c).sub(_cam).divideScalar(dist);
      for (const b of delante) {
        _p.copy(b.position).sub(_cam); const d = _p.length();
        const seno = Math.min(b.radio / d, 0.98) * (1 - THREE.MathUtils.smoothstep(_p.dot(_n), dist * 0.94, dist));
        if (!(seno > 0.002) || (n === DELANTE && seno <= lista[n - 1].seno)) continue;
        let i = n < DELANTE ? n++ : n - 1; const v = lista[i];
        for (; i > 0 && lista[i - 1].seno < seno; i--) lista[i] = lista[i - 1];
        lista[i] = v; v.seno = seno; v.set(_p.x / d, _p.y / d, _p.z / d, Math.sqrt(1 - seno * seno));
      }
    }
    u.uCuantos.value = n;
  }

  mesh.onBeforeRender = (renderer, scene, camera) => {
    mesh.matrixWorld.decompose(_c, _q, _s);
    camera.getWorldPosition(_cam);
    const Rw = R * _s.x, dist = _cam.distanceTo(_c);
    _m4.makeRotationFromQuaternion(_q); u.uL2W.value.setFromMatrix4(_m4); u.uW2L.value.copy(u.uL2W.value).transpose();
    u.uRo.value.copy(_cam).sub(_c).divideScalar(Rw).applyMatrix3(u.uW2L.value);
    u.uP.value.copy(camera.projectionMatrix); u.uInvP.value.copy(camera.projectionMatrixInverse); u.uCamR.value.setFromMatrix4(camera.matrixWorld);
    if (!rect(camera, dist, Rw)) { u.uRect.value.set(2, 2, 2, 2); return; }
    apartaDelante(dist);
    // Profundidad: un poco por delante del centro, para que lo que pase por delante siga tapando
    const av = frente * Rw;
    if (dist > av * 1.3) { _p.copy(_cam).sub(_c).setLength(av).add(_c).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix); u.uZ.value = THREE.MathUtils.clamp(_p.z, -0.9999, 0.9999); } else u.uZ.value = -0.9999;
    const rt = renderer.getRenderTarget();
    if (rt) _tam.set(rt.width, rt.height); else renderer.getDrawingBufferSize(_tam);
    u.uPix.value = 2 / (camera.projectionMatrix.elements[5] * _tam.y);
    u.uHayCielo.value = u.uCielo.value ? 1 : 0;
    if (rt && rt.samples > 0) {
      // Con antialias: se resuelve lo pintado hasta ahora en la textura del propio destino y se lee de ahí
      // (mientras se pinta, lo que está enganchado son los búferes multimuestra, no esa textura)
      const p = renderer.properties.get(rt), gl = renderer.getContext(), st = renderer.state;
      if (!p.__webglMultisampledFramebuffer) { u.uCaptura.value = 0; return; }
      st.bindFramebuffer(gl.READ_FRAMEBUFFER, p.__webglMultisampledFramebuffer); st.bindFramebuffer(gl.DRAW_FRAMEBUFFER, p.__webglFramebuffer);
      gl.blitFramebuffer(0, 0, rt.width, rt.height, 0, 0, rt.width, rt.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      st.bindFramebuffer(gl.READ_FRAMEBUFFER, null); st.bindFramebuffer(gl.FRAMEBUFFER, p.__webglMultisampledFramebuffer);
      u.uFondo.value = rt.texture; u.uCaptura.value = 1; return;
    }
    const tipo = rt ? rt.texture.type : THREE.UnsignedByteType;
    if (!tex || tex.image.width !== _tam.x || tex.image.height !== _tam.y || texTipo !== tipo) {
      tex?.dispose();
      tex = new THREE.FramebufferTexture(_tam.x, _tam.y); tex.type = tipo; texTipo = tipo; tex.minFilter = tex.magFilter = THREE.LinearFilter;
    }
    renderer.copyFramebufferToTexture(_cero, tex);
    u.uFondo.value = tex; u.uCaptura.value = 1;
  };
  return { mesh, uniforms: u, dispose() { tex?.dispose(); tex = null; geo.dispose(); mat.dispose(); } };
}

const CAL = {
  alta: { PASOS: 150, PASO: '0.105', OCT: 6, MUESTRAS: 4 }, media: { PASOS: 104, PASO: '0.145', OCT: 5, MUESTRAS: 4 }, baja: { PASOS: 64, PASO: '0.21', OCT: 4, MUESTRAS: 1 },
};

export function crearAgujeroNegro({ R = 1, interior = 3, exterior = 9, temperatura = 7200, disco = true, sentido = 1, calidad = 'media', semilla = 0, tiempo = { value: 0 }, cielo = null, nebulosa = false, delante = null, brillo = 1.25 } = {}) {
  const ext = disco ? exterior / R : 0, ent = Math.max(interior / R, 2.35);
  const alcance = Math.max(disco ? ext * 1.35 : 0, 13);
  const m = mallaCurva({
    frag: FRAG_NEGRO, defines: { ...(CAL[calidad] || CAL.media), ...(disco ? { DISCO: 1 } : {}) }, R, alcance, frente: 2.7, cielo, delante,
    uniforms: { uT: tiempo, uIn: { value: ent }, uOut: { value: ext }, uT0: { value: temperatura }, uBrillo: { value: brillo }, uGiro: { value: 1.15 * sentido }, uSem: { value: semilla }, uHalo: { value: 0.10 } },
  });
  m.mesh.name = 'agujero-negro'; m.uniforms.uVela.value = nebulosa ? 1 : 0;
  // Esfera invisible que solo escribe profundidad: tapa lo que se dibuje después por detrás de la sombra
  const ocultador = new THREE.Mesh(new THREE.SphereGeometry(R * 2.3, 32, 20), new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, depthWrite: true }));
  ocultador.renderOrder = ORDEN + 0.1; ocultador.name = 'sombra-profundidad';
  return { mesh: m.mesh, ocultador, uniforms: m.uniforms, radioSombra: R * 2.598, alcance: alcance * R, dispose() { m.dispose(); ocultador.geometry.dispose(); ocultador.material.dispose(); } };
}

export function crearAgujeroDeGusano({ R = 3, otroCielo = null, calidad = 'media', tiempo = { value: 0 }, cielo = null, delante = null } = {}) {
  const P = { alta: { PASOS: 110, PASO: '0.09' }, media: { PASOS: 80, PASO: '0.125' }, baja: { PASOS: 52, PASO: '0.19' } }[calidad] || { PASOS: 80, PASO: '0.125' };
  const m = mallaCurva({
    frag: FRAG_GUSANO, defines: P, R, alcance: 6.5, frente: 1.05, cielo, delante,
    uniforms: { uT: tiempo, uOtro: otroCielo || { value: null }, uHayOtro: { value: 0 }, uGiroOtro: { value: new THREE.Matrix3() } },
  });
  m.mesh.name = 'agujero-de-gusano';
  const antes = m.mesh.onBeforeRender;
  m.mesh.onBeforeRender = (...a) => { m.uniforms.uHayOtro.value = m.uniforms.uOtro.value ? 1 : 0; antes(...a); };
  const ocultador = new THREE.Mesh(new THREE.SphereGeometry(R, 48, 28), new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, depthWrite: true }));
  ocultador.renderOrder = ORDEN + 0.1; ocultador.name = 'garganta-profundidad';
  return { mesh: m.mesh, ocultador, uniforms: m.uniforms, alcance: 6.5 * R, dispose() { m.dispose(); ocultador.geometry.dispose(); ocultador.material.dispose(); } };
}
