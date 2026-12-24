// particulas.js · sistemas de partículas en GPU que comparten los fenómenos
//   crearEstelas(ctx, o)  campo de motas que envuelve a la nave (se estiran con la velocidad y rodean el escudo)
//   crearChispas(ctx, o)  ráfagas: chispas, esquirlas, humo (la GPU mueve cada partícula; la CPU solo las lanza)
//   crearNubes(ctx, o)    jirones blandos en un volumen que envuelve a la nave (polvo, bruma), iluminados por la estrella
//   crearHalos(ctx, o)    brillos redondos en puntos del mundo (balizas, estrellas, destellos)
import * as THREE from 'three';
import { GLSL, texturaRuido2D } from './nucleo.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _m4 = new THREE.Matrix4();
const mod = (x, n) => ((x % n) + n) % n;

/** Quad instanciado: position.x ∈ {-1, 1}, position.y ∈ {-1, 1}. */
function quad() {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

/** GLSL: expande un segmento a→b (en espacio de vista) como una cápsula de cara a la cámara, con grosor mínimo de un píxel. */
const CAPSULA = /* glsl */`
  // devuelve la posición de vista; deja en q las coordenadas locales (x en radios, y en radios) y en medio la semilongitud en radios
  vec3 fx_capsula(vec3 a, vec3 b, float r, vec2 esq, out vec2 q, out float medio){
    vec3 c = 0.5 * (a + b), d = b - a; float len = length(d);
    vec3 vista = normalize(-c);
    vec3 lado = cross(d, vista); float ls = length(lado);
    lado = ls > 1e-4 * max(len, 1e-3) ? lado / ls : normalize(cross(vista, vec3(0.0, 1.0, 0.013)));
    vec3 alar = cross(vista, lado);                       // dirección del segmento proyectada en pantalla
    float h = 0.5 * len;
    medio = h / r;
    q = vec2(esq.x, esq.y * (medio + 1.0));
    return c + d * 0.5 * esq.y + alar * r * esq.y * (dot(alar, d) < 0.0 ? -1.0 : 1.0) + lado * r * esq.x;
  }
`;
/** GLSL: aparta los puntos que caerían dentro del escudo (flujo alrededor de un cuerpo elipsoidal). */
const DESVIO = /* glsl */`
  uniform mat3 uNaveRot; uniform mat3 uNaveInv; uniform vec3 uRadios; uniform float uDesvio;
  vec3 fx_desviar(vec3 p){
    if (uDesvio < 0.5) return p;
    vec3 l = (uNaveInv * p) / uRadios; float k2 = max(dot(l, l), 1e-3);
    l *= sqrt(1.0 + 1.0 / k2);
    return uNaveRot * (l * uRadios);
  }
`;

function uniformesNave(nave) {
  return { uNaveRot: { value: new THREE.Matrix3() }, uNaveInv: { value: new THREE.Matrix3() }, uRadios: { value: nave.radios }, uDesvio: { value: 1 } };
}
function ponerNave(u, nave) {
  _m4.makeRotationFromQuaternion(nave.cuaternion); u.uNaveRot.value.setFromMatrix4(_m4);
  _m4.makeRotationFromQuaternion(_q.copy(nave.cuaternion).invert()); u.uNaveInv.value.setFromMatrix4(_m4);
}

/**
 * Campo de motas en un cubo de semilado L que acompaña a la nave. Las motas están quietas en el mundo (más `flujo`), así que
 * la densidad es la misma a cualquier velocidad y la estela se alarga sola.
 * o: { n, L, tam:[a,b], colorA, colorB, exposicion, brillo, titila 0..1, cerca, desvio, estiraMax, renderOrder }
 * → { malla, flujo (Vector3 mundo u/s), planoA, planoB (Vector4: visible si p·n > w, relativo a la nave), densidad, brillo, update(dt), setCalidad(c) }
 */
export function crearEstelas(ctx, o = {}) {
  const { U, nave, rnd, uniformes, glsl } = ctx;
  const N = o.n ?? 1500, L = (o.L ?? 140) * U, [t0, t1] = o.tam ?? [0.05, 0.16];
  const base = new Float32Array(N * 3), az = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    base[i * 3] = rnd(); base[i * 3 + 1] = rnd(); base[i * 3 + 2] = rnd();
    const g = Math.pow(rnd(), 2.2);
    az[i * 4] = (t0 + (t1 - t0) * g) * U; az[i * 4 + 1] = 0.35 + 0.65 * rnd(); az[i * 4 + 2] = rnd() * 6.283; az[i * 4 + 3] = rnd();
  }
  const geo = quad();
  geo.setAttribute('aBase', new THREE.InstancedBufferAttribute(base, 3));
  geo.setAttribute('aAzar', new THREE.InstancedBufferAttribute(az, 4));
  const u = {
    uDesp: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector3() }, uL: { value: L }, uExp: { value: o.exposicion ?? 1 / 36 },
    uTiempo: uniformes.uTiempo, uRes: uniformes.uResolucion, uColA: { value: new THREE.Color(o.colorA ?? 0xffffff) }, uColB: { value: new THREE.Color(o.colorB ?? 0xb9a6ff) },
    uBrillo: { value: o.brillo ?? 1 }, uDens: { value: 1 }, uTitila: { value: o.titila ?? 0 }, uCerca: { value: (o.cerca ?? 1.5) * U }, uEstMax: { value: (o.estiraMax ?? 60) * U },
    uPlanoA: { value: new THREE.Vector4(0, 0, 0, -1) }, uPlanoB: { value: new THREE.Vector4(0, 0, 0, -1) }, uMargen: { value: (o.margen ?? 30) * U },
    ...uniformesNave(nave),
  };
  u.uDesvio.value = o.desvio === false ? 0 : 1;
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      ${glsl.logdepth.vertPars}
      attribute vec3 aBase; attribute vec4 aAzar;
      uniform vec3 uDesp, uVel, uColA, uColB; uniform float uL, uExp, uTiempo, uBrillo, uDens, uTitila, uCerca, uEstMax, uMargen; uniform vec2 uRes;
      uniform vec4 uPlanoA, uPlanoB;
      varying vec2 vQ; varying float vMedio; varying vec3 vCol;
      ${CAPSULA}
      ${DESVIO}
      void main(){
        vec3 p = mod(aBase * 2.0 * uL + uDesp, 2.0 * uL) - uL;
        float vis = step(fract(aAzar.z * 7.31 + aAzar.w * 3.17), uDens);
        vis *= smoothstep(-uMargen, uMargen, dot(p, uPlanoA.xyz) - uPlanoA.w) * smoothstep(-uMargen, uMargen, dot(p, uPlanoB.xyz) - uPlanoB.w);
        vis *= 1.0 - smoothstep(0.62, 0.98, length(p) / uL);
        vec3 estela = uVel * uExp; float le = length(estela); if (le > uEstMax) estela *= uEstMax / le;
        vec3 a = (modelViewMatrix * vec4(fx_desviar(p), 1.0)).xyz;
        vec3 b = (modelViewMatrix * vec4(fx_desviar(p - estela), 1.0)).xyz;
        float z = -0.5 * (a.z + b.z);
        vis *= smoothstep(uCerca, uCerca * 3.5, min(-a.z, -b.z));
        float px = max(z, 0.01) * 2.0 / (projectionMatrix[1][1] * uRes.y);     // un píxel en unidades del mundo
        float r = max(aAzar.x, px * 0.75);
        vis *= min(1.0, aAzar.x * aAzar.x / (r * r) * 2.2);
        vis *= r / (r + 0.10 * length(b - a)) * 0.75 + 0.25;                       // la luz se reparte a lo largo de la estela
        float tit = 1.0 - uTitila + uTitila * 2.6 * pow(0.5 + 0.5 * sin(uTiempo * (2.0 + 5.0 * aAzar.w) + aAzar.z), 12.0);
        vCol = mix(uColA, uColB, aAzar.w) * aAzar.y * uBrillo * vis * tit;
        if (vis < 0.004) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vQ = vec2(0.0); vMedio = 0.0; return; }
        vec3 v = fx_capsula(a, b, r, position.xy, vQ, vMedio);
        gl_Position = projectionMatrix * vec4(v, 1.0);
        ${glsl.logdepth.vert}
      }`,
    fragmentShader: /* glsl */`
      ${glsl.logdepth.fragPars}
      varying vec2 vQ; varying float vMedio; varying vec3 vCol;
      void main(){
        ${glsl.logdepth.frag}
        float d = length(vec2(vQ.x, max(abs(vQ.y) - vMedio, 0.0)));
        float a = 1.0 - smoothstep(0.15, 1.0, d);
        gl_FragColor = vec4(vCol * a * a, 1.0);
      }`,
  });
  const malla = new THREE.Mesh(geo, mat); malla.frustumCulled = false; malla.renderOrder = o.renderOrder ?? 6; malla.name = 'estelas';
  geo.instanceCount = Math.max(1, Math.round(N * ctx.calidad.particulas));
  const desp = new THREE.Vector3(), prev = nave.posicion.clone();
  const api = {
    malla, u, flujo: new THREE.Vector3(), planoA: u.uPlanoA.value, planoB: u.uPlanoB.value,
    get densidad() { return u.uDens.value; }, set densidad(v) { u.uDens.value = v; },
    get brillo() { return u.uBrillo.value; }, set brillo(v) { u.uBrillo.value = v; },
    update(dt) {
      _a.copy(nave.posicion).sub(prev); prev.copy(nave.posicion);
      if (!nave.salto) desp.sub(_a);
      desp.addScaledVector(api.flujo, dt);
      desp.set(mod(desp.x, 2 * L), mod(desp.y, 2 * L), mod(desp.z, 2 * L));
      u.uDesp.value.copy(desp); u.uVel.value.copy(api.flujo).sub(nave.velocidad);
      ponerNave(u, nave);
      malla.position.copy(nave.posicion);
      malla.visible = u.uDens.value > 0.003 && u.uBrillo.value > 0.003;
    },
    setCalidad(c) { geo.instanceCount = Math.max(1, Math.round(N * c.particulas)); },
  };
  return api;
}

/**
 * Ráfagas de partículas. `lanzar(n, {...})` toma n huecos del fondo común.
 * lanzar: { p (mundo), v (mundo, velocidad base), dir + cono (0..1) o esférico, rapidez:[a,b], vida:[a,b], tam:[a,b], color, dispersion (radio inicial),
 *           arrastre, estira (0 = redonda, 1 = chispa), crece (factor de tamaño final), humo (0|1), brillo }
 */
export function crearChispas(ctx, o = {}) {
  const { U, nave, rnd, uniformes, glsl } = ctx;
  const N = o.max ?? 500, ancla = (o.ancla ?? nave.posicion).clone();
  const aP = new Float32Array(N * 4).fill(-1e6), aV = new Float32Array(N * 4), aD = new Float32Array(N * 4), aC = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) aV[i * 4 + 3] = 0.001;
  const geo = quad();
  const mk = (arr) => { const at = new THREE.InstancedBufferAttribute(arr, 4); at.setUsage(THREE.DynamicDrawUsage); return at; };
  const atP = mk(aP), atV = mk(aV), atD = mk(aD), atC = mk(aC);
  geo.setAttribute('aP', atP); geo.setAttribute('aV', atV); geo.setAttribute('aD', atD); geo.setAttribute('aC', atC);
  geo.instanceCount = N;
  const u = { uTiempo: uniformes.uTiempo, uRes: uniformes.uResolucion, uVelNave: { value: nave.velocidad }, uExp: { value: o.exposicion ?? 1 / 40 }, tRuido: { value: texturaRuido2D(256) }, uSol: { value: new THREE.Vector3() }, uCerca: { value: 2.6 * U } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      ${glsl.logdepth.vertPars}
      attribute vec4 aP, aV, aD, aC;
      uniform float uTiempo, uExp, uCerca; uniform vec2 uRes; uniform vec3 uVelNave;
      varying vec2 vQ; varying float vMedio, vK, vHumo, vSem; varying vec3 vCol;
      ${CAPSULA}
      void main(){
        float edad = uTiempo - aP.w, k = edad / aV.w;
        vQ = vec2(0.0); vMedio = 0.0; vK = 1.0; vHumo = 0.0; vSem = 0.0; vCol = vec3(0.0);
        if (k < 0.0 || k >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        float c = max(aD.y, 1e-3), f = exp(-c * edad);
        vec3 p = aP.xyz + aV.xyz * (1.0 - f) / c, v = aV.xyz * f;
        float estira = fract(aD.z), humo = floor(aD.z + 0.001);                 // z = humo + estira·0,99
        float tam = aD.x * mix(1.0, aD.w, 1.0 - pow(1.0 - k, 2.0));
        vec3 cola = (v - uVelNave) * uExp * estira;
        vec3 a = (modelViewMatrix * vec4(p, 1.0)).xyz, b = (modelViewMatrix * vec4(p - cola, 1.0)).xyz;
        float z = max(-a.z, 0.01), px = z * 2.0 / (projectionMatrix[1][1] * uRes.y);
        float r = max(tam, px * 0.8), vis = min(1.0, tam * tam / (r * r) * 1.6);
        vis *= smoothstep(uCerca, uCerca * 3.0, min(-a.z, -b.z));
        if (humo > 0.5) vis *= smoothstep(0.35, 1.3, z / max(r, 1e-3));
        vK = k; vHumo = humo; vSem = fract(aC.w * 7.13 + aP.w); vCol = aC.rgb * vis * aC.w;
        vec3 w = fx_capsula(a, b, r, position.xy, vQ, vMedio);
        gl_Position = projectionMatrix * vec4(w, 1.0);
        ${glsl.logdepth.vert}
      }`,
    fragmentShader: /* glsl */`
      ${glsl.logdepth.fragPars}
      uniform sampler2D tRuido;
      varying vec2 vQ; varying float vMedio, vK, vHumo, vSem; varying vec3 vCol;
      void main(){
        ${glsl.logdepth.frag}
        float d = length(vec2(vQ.x, max(abs(vQ.y) - vMedio, 0.0)));
        if (d > 1.0) discard;
        vec3 col;
        if (vHumo > 0.5) {
          vec2 uv = vQ * 0.22 + vec2(vSem * 5.0, vSem * 11.0);
          vec4 n = texture2D(tRuido, uv + vK * 0.05);
          float den = smoothstep(0.25 + 0.4 * vK, 0.95, n.r * 0.65 + n.a * 0.5 + 0.35 * (1.0 - d)) * (1.0 - smoothstep(0.2, 1.0, d));
          col = vCol * den * smoothstep(0.0, 0.06, vK) * pow(max(1.0 - vK, 0.0), 1.6);
        } else {
          float a = 1.0 - smoothstep(0.1, 1.0, d);
          float cola = clamp(0.5 + 0.5 * vQ.y / (vMedio + 1.0), 0.0, 1.0);    // la cabeza (y = -1) brilla más que la cola
          vec3 caliente = mix(vCol * 2.2 + dot(vCol, vec3(0.33)) * 1.2, vCol * vec3(1.0, 0.55, 0.35), smoothstep(0.0, 0.75, vK));
          col = caliente * a * a * mix(1.0, 0.25, cola) * (1.0 - vK * vK);
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const malla = new THREE.Mesh(geo, mat); malla.frustumCulled = false; malla.renderOrder = o.renderOrder ?? 8; malla.position.copy(ancla); malla.name = 'chispas';
  let cab = 0; const col = new THREE.Color(), dir = new THREE.Vector3(), ejeX = new THREE.Vector3(), ejeY = new THREE.Vector3();
  const rango = (v, def) => (Array.isArray(v) ? v : v != null ? [v, v] : def);
  return {
    malla, u, ancla,
    lanzar(n, e) {
      const [r0, r1] = rango(e.rapidez, [10, 40]), [l0, l1] = rango(e.vida, [0.3, 0.9]), [s0, s1] = rango(e.tam, [0.05, 0.14]);
      col.set(e.color ?? 0xffc98a); const br = e.brillo ?? 1, cono = e.cono ?? 1, arr = e.arrastre ?? 0.8, est = Math.min(0.99, Math.max(0, e.estira ?? 0.99)), humo = e.humo ? 1 : 0, crece = e.crece ?? 1;
      const base = e.v, t = uniformes.uTiempo.value;
      if (e.dir) { _b.copy(e.dir).normalize(); ejeX.set(0, 1, 0); if (Math.abs(_b.y) > 0.9) ejeX.set(1, 0, 0); ejeX.cross(_b).normalize(); ejeY.crossVectors(_b, ejeX); }
      for (let i = 0; i < n; i++) {
        const k = cab; cab = (cab + 1) % N;
        if (e.dir) { const a = rnd() * 6.283, s = cono * Math.sqrt(rnd()); dir.copy(_b).multiplyScalar(1 - s * 0.7).addScaledVector(ejeX, Math.cos(a) * s).addScaledVector(ejeY, Math.sin(a) * s).normalize(); }
        else rnd.esfera(dir);
        const v = (r0 + (r1 - r0) * Math.pow(rnd(), 1.4)) * U, disp = (e.dispersion ?? 0) * U;
        aP[k * 4] = e.p.x - ancla.x + dir.x * disp * rnd(); aP[k * 4 + 1] = e.p.y - ancla.y + dir.y * disp * rnd(); aP[k * 4 + 2] = e.p.z - ancla.z + dir.z * disp * rnd(); aP[k * 4 + 3] = t - (e.escalona ? -rnd() * e.escalona : 0);
        aV[k * 4] = dir.x * v + (base ? base.x : 0); aV[k * 4 + 1] = dir.y * v + (base ? base.y : 0); aV[k * 4 + 2] = dir.z * v + (base ? base.z : 0); aV[k * 4 + 3] = l0 + (l1 - l0) * rnd();
        aD[k * 4] = (s0 + (s1 - s0) * rnd()) * U; aD[k * 4 + 1] = arr; aD[k * 4 + 2] = humo + est * 0.99; aD[k * 4 + 3] = crece;
        const f = br * (0.5 + 0.7 * rnd()); aC[k * 4] = col.r; aC[k * 4 + 1] = col.g; aC[k * 4 + 2] = col.b; aC[k * 4 + 3] = f;
      }
      atP.needsUpdate = atV.needsUpdate = atD.needsUpdate = atC.needsUpdate = true;
    },
  };
}

/**
 * Jirones blandos (polvo, bruma) en un cubo que acompaña a la nave, retroiluminados por la estrella.
 * o: { n, L, tam:[a,b], color, colorLuz, opacidad, aditivo (true), renderOrder }
 */
export function crearNubes(ctx, o = {}) {
  const { U, nave, rnd, uniformes, glsl, sol } = ctx;
  const N = o.n ?? 60, L = (o.L ?? 800) * U, [t0, t1] = o.tam ?? [120, 300];
  const base = new Float32Array(N * 3), az = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { base.set([rnd(), rnd(), rnd()], i * 3); az.set([(t0 + (t1 - t0) * rnd()) * U, rnd() * 6.283, rnd(), 0.5 + 0.5 * rnd()], i * 4); }
  const geo = quad();
  geo.setAttribute('aBase', new THREE.InstancedBufferAttribute(base, 3)); geo.setAttribute('aAzar', new THREE.InstancedBufferAttribute(az, 4));
  const u = {
    uDesp: { value: new THREE.Vector3() }, uL: { value: L }, uTiempo: uniformes.uTiempo, tRuido: { value: texturaRuido2D(256) }, uSol: { value: new THREE.Vector3(0, 1, 0) },
    uCol: { value: new THREE.Color(o.color ?? 0x5a4a70).multiplyScalar(o.brillo ?? 1) }, uColLuz: { value: new THREE.Color(o.colorLuz ?? 0xffd9b0) }, uOp: { value: o.opacidad ?? 0.12 }, uDens: { value: 1 },
    uPlanoA: { value: new THREE.Vector4(0, 0, 0, -1) }, uPlanoB: { value: new THREE.Vector4(0, 0, 0, -1) }, uMargen: { value: (o.margen ?? 160) * U }, uNaveR: { value: nave.radio },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: o.aditivo === false ? THREE.NormalBlending : THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      ${glsl.logdepth.vertPars}
      attribute vec3 aBase; attribute vec4 aAzar;
      uniform vec3 uDesp, uSol; uniform float uL, uTiempo, uMargen, uDens, uNaveR; uniform vec4 uPlanoA, uPlanoB;
      varying vec2 vUv2; varying float vA, vSem, vContra;
      void main(){
        vec3 p = mod(aBase * 2.0 * uL + uDesp, 2.0 * uL) - uL;
        float r = aAzar.x, dn = length(p);
        float vis = step(fract(aAzar.y * 3.7), uDens) * aAzar.w;
        vis *= smoothstep(-uMargen, uMargen, dot(p, uPlanoA.xyz) - uPlanoA.w) * smoothstep(-uMargen, uMargen, dot(p, uPlanoB.xyz) - uPlanoB.w);
        vis *= 1.0 - smoothstep(0.6, 1.0, dn / uL);
        vis *= smoothstep(r * 0.55, r * 1.3, dn - uNaveR);                    // no corta el casco
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vis *= smoothstep(r * 0.4, r * 1.6, -mv.z);
        float g = aAzar.y + uTiempo * 0.02 * (aAzar.z - 0.5); mat2 rot = mat2(cos(g), -sin(g), sin(g), cos(g));
        vUv2 = position.xy; vSem = aAzar.z; vA = vis;
        vec3 dirV = normalize((modelMatrix * vec4(p, 1.0)).xyz - cameraPosition);
        vContra = pow(max(dot(dirV, uSol), 0.0), 4.0);
        mv.xy += rot * position.xy * r;
        gl_Position = vis < 0.003 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
        ${glsl.logdepth.vert}
      }`,
    fragmentShader: /* glsl */`
      ${glsl.logdepth.fragPars}
      uniform sampler2D tRuido; uniform vec3 uCol, uColLuz; uniform float uOp;
      varying vec2 vUv2; varying float vA, vSem, vContra;
      void main(){
        ${glsl.logdepth.frag}
        float d = length(vUv2); if (d > 1.0) discard;
        vec4 n = texture2D(tRuido, vUv2 * 0.17 + vec2(vSem * 3.1, vSem * 7.7));
        vec4 n2 = texture2D(tRuido, vUv2 * 0.43 + vec2(vSem * 9.1, vSem * 2.3) + n.rg * 0.1);
        float den = smoothstep(0.35, 1.0, n.r * 0.6 + n2.a * 0.35 + 0.42 * (1.0 - d)) * (1.0 - smoothstep(0.35, 1.0, d));
        float a = den * vA * uOp;
        vec3 col = uCol * (0.6 + n2.g) + uColLuz * vContra * 1.6;
        ${o.aditivo === false ? 'gl_FragColor = vec4(col, a);' : 'gl_FragColor = vec4(col * a, 1.0);'}
      }`,
  });
  const malla = new THREE.Mesh(geo, mat); malla.frustumCulled = false; malla.renderOrder = o.renderOrder ?? 2; malla.name = 'nubes';
  const cuenta = (c) => { geo.instanceCount = Math.max(1, Math.round(N * (0.35 + 0.65 * c.particulas))); }; cuenta(ctx.calidad);
  const desp = new THREE.Vector3(), prev = nave.posicion.clone();
  const api = {
    malla, u, flujo: new THREE.Vector3(), planoA: u.uPlanoA.value, planoB: u.uPlanoB.value,
    get densidad() { return u.uDens.value; }, set densidad(v) { u.uDens.value = v; },
    get opacidad() { return u.uOp.value; }, set opacidad(v) { u.uOp.value = v; },
    update(dt) {
      _a.copy(nave.posicion).sub(prev); prev.copy(nave.posicion); if (!nave.salto) desp.sub(_a);
      desp.addScaledVector(api.flujo, dt); desp.set(mod(desp.x, 2 * L), mod(desp.y, 2 * L), mod(desp.z, 2 * L));
      u.uDesp.value.copy(desp); u.uSol.value.copy(sol.direccion); malla.position.copy(nave.posicion);
      malla.visible = u.uDens.value > 0.003 && u.uOp.value > 0.0005;
    },
    setCalidad: cuenta,
  };
  return api;
}

/**
 * Brillos de cara a la cámara en posiciones que pone la CPU (`poner(i, pos, tam, color, brillo)`), con rayos de difracción opcionales.
 * Posiciones relativas a `malla.position`.
 */
export function crearHalos(ctx, o = {}) {
  const { uniformes, glsl } = ctx; const N = o.n ?? 8;
  const aP = new Float32Array(N * 4), aC = new Float32Array(N * 4);
  const geo = quad(); const atP = new THREE.InstancedBufferAttribute(aP, 4), atC = new THREE.InstancedBufferAttribute(aC, 4); atP.setUsage(THREE.DynamicDrawUsage); atC.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aP', atP); geo.setAttribute('aC', atC); geo.instanceCount = N;
  const u = { uRes: uniformes.uResolucion, uRayos: { value: o.rayos ?? 0 }, uTiempo: uniformes.uTiempo, uMinPx: { value: o.minPx ?? 1.5 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      ${glsl.logdepth.vertPars}
      attribute vec4 aP, aC; uniform vec2 uRes; uniform float uMinPx; varying vec2 vUv2; varying vec3 vCol;
      void main(){
        vec4 mv = modelViewMatrix * vec4(aP.xyz, 1.0);
        float px = max(-mv.z, 0.01) * 2.0 / (projectionMatrix[1][1] * uRes.y), r = max(aP.w, px * uMinPx);
        vUv2 = position.xy; vCol = aC.rgb * aC.a;
        mv.xy += position.xy * r;
        gl_Position = aC.a < 0.001 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
        ${glsl.logdepth.vert}
      }`,
    fragmentShader: /* glsl */`
      ${glsl.logdepth.fragPars}
      uniform float uRayos; varying vec2 vUv2; varying vec3 vCol;
      void main(){
        ${glsl.logdepth.frag}
        float d = length(vUv2); if (d > 1.0) discard;
        float borde = 1.0 - smoothstep(0.55, 1.0, d);
        float g = 0.010 / (d * d + 0.0035) + 0.10 * exp(-d * 5.0);
        if (uRayos > 0.0) {
          vec2 q = abs(vUv2), k = abs(vec2(vUv2.x + vUv2.y, vUv2.x - vUv2.y)) * 0.7071;
          g += uRayos * (0.0028 / (q.y + 0.0035) * exp(-q.x * 4.5) + 0.0028 / (q.x + 0.0035) * exp(-q.y * 4.5));
          g += uRayos * 0.35 * (0.002 / (k.y + 0.004) * exp(-k.x * 9.0) + 0.002 / (k.x + 0.004) * exp(-k.y * 9.0));
        }
        gl_FragColor = vec4(vCol * g * borde, 1.0);
      }`,
  });
  const malla = new THREE.Mesh(geo, mat); malla.frustumCulled = false; malla.renderOrder = o.renderOrder ?? 7; malla.name = 'halos';
  const c = new THREE.Color();
  return {
    malla, u,
    poner(i, p, tam, color, brillo = 1) { aP[i * 4] = p.x; aP[i * 4 + 1] = p.y; aP[i * 4 + 2] = p.z; aP[i * 4 + 3] = tam; c.set(color); aC[i * 4] = c.r; aC[i * 4 + 1] = c.g; aC[i * 4 + 2] = c.b; aC[i * 4 + 3] = brillo; atP.needsUpdate = atC.needsUpdate = true; },
    brillo(i, b) { aC[i * 4 + 3] = b; atC.needsUpdate = true; },
  };
}

export { quad, CAPSULA, DESVIO, uniformesNave, ponerNave };
