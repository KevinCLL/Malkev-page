
/* ------------------------------------------------------------------------------------------------
   Luz horneada. Las luces de Three.js son globales: si cada sala metiera las suyas, se pagarían (y se
   colarían) en toda la nave. Aquí las tiras, lámparas y el ojo de buey se calculan una vez por vértice, con
   sombras y oclusión ambiental de verdad, y se guardan en dos atributos:
     aLuz  = irradiancia de cada grupo (x tiras, y luz cálida, z flexo del escritorio, w ojo de buey)
     aSomb = (oclusión ambiental, visibilidad de la luz de techo)
   Cada grupo tiene su color en un uniform, así que se encienden, se apagan y se atenúan sin recalcular nada.
   El mismo parche hace que las luces de otras salas no atraviesen las paredes del camarote, y pinta los reflejos:
   tiras, panel del techo y ojo de buey se buscan en el propio sombreador (cmrReflejo). No hay mapa de entorno que
   preparar: hacerlo durante la carga obligaba a esperar a que la tarjeta gráfica compilase toda la nave.
   ------------------------------------------------------------------------------------------------ */
const N_REFLEJOS = 10;
const G_TIRAS = 0, G_CALIDA = 1, G_FLEXO = 2, G_OJO = 3;
const codo = (v) => (v <= 0.9 ? v : 0.9 + 1.1 * (1 - Math.exp(-(v - 0.9) / 1.1)));      // junto a una lámpara la luz no pasa de 2: si no, se quema

function crearUniformes() {
  const v = (n) => Array.from({ length: n }, () => new THREE.Vector3()), v4 = (n) => Array.from({ length: n }, () => new THREE.Vector4());
  return {
    uLuzCol: { value: v(4) },                 // color × intensidad de cada grupo
    uEspPos: { value: v(4) },                 // focos para los brillos (espacio de vista)
    uEspCol: { value: v(4) },
    uVistaSala: { value: new THREE.Matrix4() },
    uSalaC: { value: new THREE.Vector3() }, uSalaH: { value: new THREE.Vector3() },
    uAmb: { value: 1 }, uTiempo: { value: 0 }, uAire: { value: 1 },
    uRefA: { value: v4(N_REFLEJOS) }, uRefB: { value: v4(N_REFLEJOS) }, uRefCol: { value: v(N_REFLEJOS) }, uRefAmb: { value: new THREE.Vector3() },   // A = extremo + radio, B = vector hasta el otro extremo + su largo al cuadrado
  };
}
// Dos defensas contra los píxeles rotos (en la nave, un solo NaN o negativo llega al resplandor y se ve como un cuadrado negro):
//  - con multimuestreo, un `varying` se calcula también fuera del triángulo y una luz de 0 a 2 sale negativa en el canto: `centroid` y tope
//  - cmrLimpio deja en negro lo que no sea un número. La comparación va así a propósito: con NaN es falsa en todas las tarjetas
const FRAG_CABECERA = /* glsl */`
centroid varying vec4 vLuz; centroid varying vec2 vSomb;
uniform vec3 uLuzCol[4]; uniform vec3 uEspPos[4]; uniform vec3 uEspCol[4];
uniform mat4 uVistaSala; uniform vec3 uSalaC; uniform vec3 uSalaH; uniform float uAmb;
bool cmrDentro(vec3 pv) { vec3 d = abs((uVistaSala * vec4(pv, 1.0)).xyz - uSalaC) - uSalaH; return max(d.x, max(d.y, d.z)) <= 0.0; }
vec3 cmrLimpio(vec3 c) { return mix(vec3(0.0), min(c, vec3(24.0)), greaterThan(c, vec3(0.0))); }
vec3 cmrNormal(vec3 n) { float l = dot(n, n); return l > 1e-12 ? n * inversesqrt(l) : vec3(0.0, 0.0, 1.0); }
#ifdef AMBIENTE
uniform float uRefl; uniform vec3 uRefAmb;
#endif
#ifdef REFLEJOS
uniform float uRefl; uniform vec4 uRefA[${N_REFLEJOS}]; uniform vec4 uRefB[${N_REFLEJOS}]; uniform vec3 uRefCol[${N_REFLEJOS}]; uniform vec3 uRefAmb;
// Luz de la sala vista por reflejo desde p hacia r: cada tira es un segmento grueso, más borroso cuanto más áspera es la superficie
vec3 cmrReflejo(vec3 p, vec3 r, float rug) {
  float s = min(1.2 * rug * rug, 0.55) + 0.012, s2 = s * s; vec3 c = vec3(0.0);
  for (int i = 0; i < REFLEJOS; i++) {
    vec3 a = uRefA[i].xyz - p, l = uRefB[i].xyz; float rl = dot(r, l);
    a += l * clamp((dot(a, r) * rl - dot(a, l)) / max(uRefB[i].w - rl * rl, 1e-3), 0.0, 1.0);
    float id = inversesqrt(max(dot(a, a), 1e-3)), ra = uRefA[i].w * id, w = s2 + ra * ra, m = w / (w + max(1.0 - dot(a, r) * id, 0.0)), f = ra * inversesqrt(w);
    c += uRefCol[i] * (m * m * f * (uRefB[i].w > 0.0 ? 1.0 : f));
  }
  return c;
}
#endif
`;
function parchear(U) {
  return function (shader, refl = 0) {
    Object.assign(shader.uniforms, U); shader.uniforms.uRefl = { value: refl };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aLuz; attribute vec2 aSomb; centroid varying vec4 vLuz; centroid varying vec2 vSomb;
#ifdef VAIVEN
attribute vec2 aVaiven; uniform float uTiempo; uniform float uAire;
#endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vLuz = aLuz; vSomb = aSomb;
#ifdef VAIVEN
{ float f = aVaiven.y, a = aVaiven.x * uAire;
  transformed += a * vec3(sin(uTiempo * 0.9 + f) * 0.6 + sin(uTiempo * 2.3 + f * 1.7) * 0.18, sin(uTiempo * 1.3 + f * 2.1) * 0.22, cos(uTiempo * 0.75 + f * 1.3) * 0.5); }
#endif`);
    let luces = THREE.ShaderChunk.lights_fragment_begin;
    for (const tipo of ['point', 'spot']) {
      const info = tipo === 'point' ? 'getPointLightInfo( pointLight, geometryPosition, directLight );' : 'getSpotLightInfo( spotLight, geometryPosition, directLight );';
      if (!luces.includes(info)) continue;
      const i0 = luces.indexOf(info), llamada = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );', i1 = luces.indexOf(llamada, i0);
      if (i1 < 0) continue;
      luces = luces.slice(0, i0) + `if ( cmrDentro( ${tipo}Light.position ) ) {\n` + luces.slice(i0, i1) + 'directLight.color *= sombH.y;\n' + llamada + '\n}' + luces.slice(i1 + llamada.length);
    }
    luces += /* glsl */`
irradiance *= sombH.x * uAmb;
irradiance += luzH.x * uLuzCol[0] + luzH.y * uLuzCol[1] + luzH.z * uLuzCol[2] + luzH.w * uLuzCol[3];
#ifdef BRILLOS
{
  vec4 vis = smoothstep(vec4(0.0), vec4(0.25, 0.25, 0.12, 0.12), luzH.yyzw);
  for (int i = 0; i < 4; i++) {
    vec3 cl = uEspPos[i] + vViewPosition; float d2 = max(dot(cl, cl), 1e-5); cl *= inversesqrt(d2);
    float nl = saturate(dot(normal, cl)), v = i == 0 ? vis.x : i == 1 ? vis.y : i == 2 ? vis.z : vis.w;
    if (nl * v > 0.0) reflectedLight.directSpecular += (nl * v / (d2 + 0.03)) * uEspCol[i] * BRDF_GGX(cl, geometryViewDir, normal, material);
  }
}
#endif`;
    const C = THREE.ShaderChunk;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_CABECERA)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = max(vec3(0.0), diffuseColor.rgb); vec4 luzH = clamp(vLuz, 0.0, 6.0); vec2 sombH = clamp(vSomb, 0.0, 1.0);')
      .replace('#include <normal_fragment_begin>', C.normal_fragment_begin.replace('normalize( vNormal )', 'cmrNormal( vNormal )'))
      .replace('#include <normal_fragment_maps>', C.normal_fragment_maps.replace('normalize( tbn * mapN )', 'cmrNormal( tbn * mapN )'))
      .replace('#include <lights_fragment_begin>', luces)
      .replace('#include <lights_fragment_maps>', /* glsl */`#include <lights_fragment_maps>
#ifdef AMBIENTE
{ vec2 h = clamp(vec2((uVistaSala * vec4(normal, 0.0)).y, (uVistaSala * vec4(reflect(-geometryViewDir, normal), 0.0)).y) * 0.5 + 0.5, 0.0, 1.0); h *= h;
  radiance += (0.45 * uRefl * h.y) * uRefAmb; iblIrradiance += (uRefl * h.x) * uRefAmb; }
#endif
#ifdef REFLEJOS
{ mat3 g = mat3(uVistaSala); vec3 n = g * normal, r = reflect(-geometryViewDir, normal); r = g * normalize(mix(r, normal, material.roughness * material.roughness)); float a = n.y * 0.5 + 0.5;
  radiance += uRefl * cmrReflejo((uVistaSala * vec4(-vViewPosition, 1.0)).xyz, r, material.roughness); iblIrradiance += (uRefl * a * a) * uRefAmb; }
#endif
iblIrradiance *= sombH.x; radiance *= mix(0.25, 1.0, sombH.x);`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = cmrLimpio(gl_FragColor.rgb);');
  };
}

/* ------------------------------------------------------------------------------------------------
   Taller: piezas estáticas agrupadas por material (una llamada de dibujo por material), con su horno de luz.
   ------------------------------------------------------------------------------------------------ */
const _m4 = new THREE.Matrix4(), _m4b = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _n3 = new THREE.Matrix3();
const matriz = ({ x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, orden = 'YXZ' } = {}) => new THREE.Matrix4().compose(
  new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, orden)), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s));

// Caja con cantos redondeados y caras subdivididas (para que la luz por vértice tenga detalle).
function geoCaja(w, h, d, { r = 0.006, paso = 0.22, seg = 1, esc = 1.1, veta = null, off = 0 } = {}) {
  r = Math.min(r, w / 2.02, h / 2.02, d / 2.02);
  const T = [w, h, d], ejes = T.map((t) => {
    const a = [], m = t / 2;
    for (let i = 0; i <= seg; i++) a.push(-m + r * (r > 0 ? i / seg : 0));
    const n = Math.max(1, Math.round((t - 2 * r) / paso));
    for (let i = 1; i < n; i++) a.push(-m + r + (t - 2 * r) * i / n);
    for (let i = seg; i >= 0; i--) a.push(m - r * (r > 0 ? i / seg : 0));
    return r > 0 ? a : a.filter((v, i) => !i || v !== a[i - 1]);
  });
  const g = veta ?? T.indexOf(Math.max(...T));         // eje de la veta: el lado más largo
  const pos = [], nor = [], uv = [], idx = [];
  for (let eje = 0; eje < 3; eje++) for (const s of [-1, 1]) {
    const b = (eje + 1) % 3, c = (eje + 2) % 3, B = ejes[b], C = ejes[c], base = pos.length / 3;
    for (let j = 0; j < C.length; j++) for (let i = 0; i < B.length; i++) {
      const p = [0, 0, 0]; p[eje] = s * T[eje] / 2; p[b] = B[i]; p[c] = C[j];
      const q = p.map((v, k) => clamp(v, -T[k] / 2 + r, T[k] / 2 - r)), dx = p[0] - q[0], dy = p[1] - q[1], dz = p[2] - q[2], l = Math.hypot(dx, dy, dz);
      let n; if (r > 0 && l > 1e-9) { n = [dx / l, dy / l, dz / l]; pos.push(q[0] + n[0] * r, q[1] + n[1] * r, q[2] + n[2] * r); } else { n = [0, 0, 0]; n[eje] = s; pos.push(...p); }
      nor.push(...n);
      const u = g === eje ? p[b] : p[g], v = g === eje ? p[c] : p[g === b ? c : b];
      uv.push(u / esc + off, v / esc + off * 1.7 + eje * 0.31 + (s > 0 ? 0.13 : 0));
    }
    const nb = B.length;
    for (let j = 0; j < C.length - 1; j++) for (let i = 0; i < nb - 1; i++) {
      const a = base + j * nb + i, e = a + 1, f = a + nb, k = f + 1;
      if (s > 0) idx.push(a, e, f, e, k, f); else idx.push(a, f, e, e, f, k);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  return geo;
}
// Superficie paramétrica: f(u, v) → [x, y, z] (y opcionalmente [s, t]); normales por diferencias finitas.
function geoParam(nu, nv, f, { uv = null, invertir = false } = {}) {
  const pos = [], tex = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv; pos.push(...f(u, v)); tex.push(...(uv ? uv(u, v) : [u, v])); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (invertir) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// Plano dado por coordenadas (rejilla irregular): u y v son listas, `a` y `b` los ejes y `n` la normal (±1 en el tercer eje).
function geoRejilla(U, V, fijo, ejeU, ejeV, signo, { esc = 1, off = [0, 0] } = {}) {
  const eje = 3 - ejeU - ejeV, pos = [], nor = [], uv = [], idx = [], nu = U.length;
  for (const v of V) for (const u of U) { const p = [0, 0, 0], n = [0, 0, 0]; p[ejeU] = u; p[ejeV] = v; p[eje] = fijo; n[eje] = signo; pos.push(...p); nor.push(...n); uv.push(u / esc + off[0], v / esc + off[1]); }
  const par = (ejeU + 1) % 3 === ejeV ? 1 : -1;
  for (let j = 0; j < V.length - 1; j++) for (let i = 0; i < nu - 1; i++) { const a = j * nu + i, b = a + 1, c = a + nu, d = c + 1; if (par * signo > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
const rango = (a, b, paso, extra = []) => { const n = Math.max(1, Math.round((b - a) / paso)), s = new Set([a, b]); for (let i = 1; i < n; i++) s.add(a + (b - a) * i / n); for (const e of extra) if (e > a + 1e-4 && e < b - 1e-4) s.add(e); return [...s].sort((x, y) => x - y).filter((v, i, l) => !i || v - l[i - 1] > 1e-4); };
function geoTubo(puntos, r, { seg = 24, lados = 8, cerrado = false } = {}) {
  const c = new THREE.CatmullRomCurve3(puntos.map((p) => new THREE.Vector3(...p)), cerrado, 'catmullrom', 0.5);
  return new THREE.TubeGeometry(c, seg, r, lados, cerrado);
}
const geoTorno = (perfil, seg = 28) => new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), seg);

// Rayo contra caja con giro en Y: parámetro de entrada (0–1) o −1 si no la toca.
function golpe(o, ax, ay, az, dx, dy, dz) {
  let px = ax - o.x, pz = az - o.z; const py = ay - o.y;
  if (o.s !== 0) { const c = o.c, s = o.s, qx = px * c - pz * s, ex = dx * c - dz * s; pz = px * s + pz * c; dz = dx * s + dz * c; px = qx; dx = ex; }
  let t0 = 0.004, t1 = 0.985, a, b, i;
  if (dx > -1e-9 && dx < 1e-9) { if (px > o.hx || px < -o.hx) return -1; } else { i = 1 / dx; a = (-o.hx - px) * i; b = (o.hx - px) * i; if (a > b) { i = a; a = b; b = i; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return -1; }
  if (dy > -1e-9 && dy < 1e-9) { if (py > o.hy || py < -o.hy) return -1; } else { i = 1 / dy; a = (-o.hy - py) * i; b = (o.hy - py) * i; if (a > b) { i = a; a = b; b = i; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return -1; }
  if (dz > -1e-9 && dz < 1e-9) { if (pz > o.hz || pz < -o.hz) return -1; } else { i = 1 / dz; a = (-o.hz - pz) * i; b = (o.hz - pz) * i; if (a > b) { i = a; a = b; b = i; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) return -1; }
  return t0;
}

const agotar = (gen) => { let r; do r = gen.next(); while (!r.done); return r.value; };

class Taller {
  constructor(R) {
    this.R = R; this.lotes = new Map(); this.ocl = []; this.luces = []; this.sombras = []; this.pila = [new THREE.Matrix4()]; this.sueltas = [];
    this.techo = null; this.limites = null; this.tono = [1, 0.8, 0.25, 0.3];
  }
  get base() { return this.pila[this.pila.length - 1]; }
  en(t, fn) { this.pila.push(this.base.clone().multiply(t.isMatrix4 ? t : matriz(t))); try { fn(); } finally { this.pila.pop(); } }
  // Añade una geometría al lote de un material. `t` coloca la pieza; color multiplica la textura.
  pon(mat, geo, t = {}, { color = 0xffffff, uv = null } = {}) {
    const m = _m4.copy(this.base).multiply(t.isMatrix4 ? t : _m4b.copy(matriz(t)));
    geo.applyMatrix4(m);
    if (uv) { const a = geo.attributes.uv; for (let i = 0; i < a.count; i++) { const [u, v] = uv(a.getX(i), a.getY(i)); a.setXY(i, u, v); } }
    _c.set(color);
    const l = this.lotes.get(mat) || this.lotes.set(mat, []).get(mat); l.push({ geo, col: [_c.r, _c.g, _c.b] });
    return geo;
  }
  // Caja por extremos [x0,x1] [y0,y1] [z0,z1]. ocl: false si no debe dar sombra.
  caja(mat, X, Y, Z, o = {}) {
    const w = X[1] - X[0], h = Y[1] - Y[0], d = Z[1] - Z[0], cx = (X[0] + X[1]) / 2, cy = (Y[0] + Y[1]) / 2, cz = (Z[0] + Z[1]) / 2;
    const geo = geoCaja(w, h, d, { off: o.off ?? this.R() * 3, ...o });
    if (o.ocl !== false && Math.min(w, h, d) > 0.012) this.ocluye(cx, cy, cz, w / 2, h / 2, d / 2);
    return this.pon(mat, geo, { x: cx, y: cy, z: cz, ...(o.t || {}) }, o);
  }
  // Oclusor (caja con giro en Y heredado de la pila)
  ocluye(cx, cy, cz, hx, hy, hz) {
    const m = this.base, e = m.elements, k = Math.hypot(e[0], e[2]) || 1;
    _p.set(cx, cy, cz).applyMatrix4(m);
    const c = e[0] / k, s = -e[2] / k, R = Math.hypot(hx, hz);
    this.ocl.push({ x: _p.x, y: _p.y, z: _p.z, hx, hy, hz, c, s, ax: Math.abs(c) * hx + Math.abs(s) * hz, az: Math.abs(s) * hx + Math.abs(c) * hz, R });
  }
  pt(x, y, z) { return _p.set(x, y, z).applyMatrix4(this.base).toArray(); }
  dir(x, y, z) { _p.set(x, y, z).transformDirection(this.base); return _p.toArray(); }
  // Luces del horno
  tira(g, a, b, I, { n = null, alcance = 2.4 } = {}) { this.luces.push({ t: 'tira', g, a: this.pt(...a), b: this.pt(...b), I, n: n && this.dir(...n), alcance }); }
  punto(g, p, I, { r = 0.03, n = null, cono = null, alcance = 4, muestras = 5 } = {}) {
    const P = this.pt(...p), M = []; for (let i = 0; i < muestras; i++) { const a = i * 2.399963, q = r * Math.sqrt(i / Math.max(1, muestras - 1)); M.push([P[0] + Math.cos(a) * q, P[1] + (i % 2 ? 1 : -1) * r * 0.4 * (i ? 1 : 0), P[2] + Math.sin(a) * q]); }
    this.luces.push({ t: 'punto', g, p: P, M, I, n: n && this.dir(...n), cono, alcance });
  }
  disco(g, c, n, r, I, { alcance = 5, muestras = 9 } = {}) {
    const N = new THREE.Vector3(...this.dir(...n)), P = this.pt(...c), t1 = new THREE.Vector3().crossVectors(Math.abs(N.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : UP, N).normalize(), t2 = new THREE.Vector3().crossVectors(N, t1), M = [];
    for (let i = 0; i < muestras; i++) { const a = i * 2.399963, q = r * Math.sqrt((i + 0.5) / muestras); M.push([P[0] + (t1.x * Math.cos(a) + t2.x * Math.sin(a)) * q, P[1] + (t1.y * Math.cos(a) + t2.y * Math.sin(a)) * q, P[2] + (t1.z * Math.cos(a) + t2.z * Math.sin(a)) * q]); }
    this.luces.push({ t: 'punto', g, p: P, M, I, n: N.toArray(), area: true, alcance });
  }
  // Mancha de contacto bajo los objetos pequeños
  mancha(x, y, z, rx, rz, a = 0.6) { const p = this.pt(x, y, z); this.sombras.push([p[0], p[1], p[2], rx, rz, a]); }

  /* ---- horno ---- */
  libre(ax, ay, az, bx, by, bz, lista) {
    for (let k = 0; k < lista.length; k++) if (golpe(lista[k], ax, ay, az, bx - ax, by - ay, bz - az) >= 0) return false;
    return true;
  }
  preparar() {
    // oclusores al alcance de cada luz y direcciones para la oclusión ambiental
    for (const l of this.luces) {
      const x0 = Math.min(l.a?.[0] ?? l.p[0], l.b?.[0] ?? l.p[0]) - l.alcance, x1 = Math.max(l.a?.[0] ?? l.p[0], l.b?.[0] ?? l.p[0]) + l.alcance, z0 = Math.min(l.a?.[2] ?? l.p[2], l.b?.[2] ?? l.p[2]) - l.alcance, z1 = Math.max(l.a?.[2] ?? l.p[2], l.b?.[2] ?? l.p[2]) + l.alcance;
      l.ocl = this.ocl.filter((o) => o.x + o.ax > x0 && o.x - o.ax < x1 && o.z + o.az > z0 && o.z - o.az < z1);
    }
    const N = 18; this.hemi = [];
    for (let i = 0; i < N; i++) { const u = (i + 0.5) / N, a = i * 2.399963, r = Math.sqrt(u); this.hemi.push([r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)]); }
  }
  // Calcula aLuz y aSomb para una geometría en coordenadas de la sala.
  // Es un generador: cada `yield` deja respirar al navegador (la sala se hornea durante la carga).
  // Si la nave trae la luz ya calculada (window.MALKEVNIA_HORNO), se lee y no se calcula nada.
  *hornear(geo, { minimo = 0.1, relleno = 0.05, sesgo = 0.014, tanda = 500 } = {}) {
    const hecho = globalThis.MALKEVNIA_HORNO?.leer?.('camarote', geo); if (hecho) { geo.setAttribute('aLuz', new THREE.BufferAttribute(hecho.luz, 4)); geo.setAttribute('aSomb', new THREE.BufferAttribute(hecho.somb, 2)); geo.userData.hecha = true; return geo; }
    const P = geo.attributes.position, N = geo.attributes.normal, n = P.count, luz = new Float32Array(n * 4), somb = new Float32Array(n * 2), L = this.limites, AOD = 0.95, cerca = [], cache = new Map();
    for (let i = 0; i < n; i++) {
      if (i % tanda === tanda - 1) yield;
      const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), x0 = P.getX(i), y0 = P.getY(i), z0 = P.getZ(i);
      const clave = ((x0 * 500) | 0) + ',' + ((y0 * 500) | 0) + ',' + ((z0 * 500) | 0) + ',' + ((nx * 9) | 0) + ',' + ((ny * 9) | 0) + ',' + ((nz * 9) | 0), ya = cache.get(clave);
      if (ya !== undefined) { for (let k = 0; k < 4; k++) luz[i * 4 + k] = luz[ya * 4 + k]; somb[i * 2] = somb[ya * 2]; somb[i * 2 + 1] = somb[ya * 2 + 1]; continue; }
      cache.set(clave, i);
      const x = x0 + nx * sesgo, y = y0 + ny * sesgo, z = z0 + nz * sesgo;
      // oclusión ambiental
      cerca.length = 0;
      for (const o of this.ocl) if (Math.abs(o.x - x) < o.ax + AOD && Math.abs(o.z - z) < o.az + AOD && Math.abs(o.y - y) < o.hy + AOD) cerca.push(o);
      let tx, ty, tz; if (Math.abs(ny) > 0.9) { tx = 1; ty = 0; tz = 0; } else { const l = Math.hypot(nx, nz) || 1; tx = nz / l; ty = 0; tz = -nx / l; }
      { const d = tx * nx + ty * ny + tz * nz; tx -= d * nx; ty -= d * ny; tz -= d * nz; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; }
      const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
      let oc = 0;
      for (const [hx, hy, hz] of this.hemi) {
        const dx = tx * hx + bx * hy + nx * hz, dy = ty * hx + by * hy + ny * hz, dz = tz * hx + bz * hy + nz * hz;
        let t = 1; const e = AOD;
        if (L) {      // paredes, suelo y techo
          if (dx > 0) t = Math.min(t, (L.x1 - x) / (dx * e)); else if (dx < 0) t = Math.min(t, (L.x0 - x) / (dx * e));
          if (dy > 0) t = Math.min(t, (L.y1 - y) / (dy * e)); else if (dy < 0) t = Math.min(t, (L.y0 - y) / (dy * e));
          if (dz > 0) t = Math.min(t, (L.z1 - z) / (dz * e)); else if (dz < 0) t = Math.min(t, (L.z0 - z) / (dz * e));
          if (t < 0) t = 0;
        }
        for (let k = 0; k < cerca.length; k++) { const tt = golpe(cerca[k], x, y, z, dx * e, dy * e, dz * e); if (tt >= 0 && tt < t) t = tt; }
        oc += (1 - t);
      }
      const ao = Math.max(minimo, Math.pow(1 - oc / this.hemi.length, 1.35));
      // grupos de luz
      const E = [0, 0, 0, 0];
      for (const l of this.luces) {
        if (l.t === 'tira') {
          const ax = l.a[0], ay = l.a[1], az = l.a[2], ux = l.b[0] - ax, uy = l.b[1] - ay, uz = l.b[2] - az, len = Math.hypot(ux, uy, uz);
          const s = ((x - ax) * ux + (y - ay) * uy + (z - az) * uz) / (len * len), sc = clamp(s), px = ax + ux * sc, py = ay + uy * sc, pz = az + uz * sc;
          let lx = px - x, ly = py - y, lz = pz - z; const dc = Math.hypot(lx, ly, lz); if (dc > l.alcance) continue;
          lx /= dc; ly /= dc; lz /= dc;
          let nl = nx * lx + ny * ly + nz * lz; nl = nl * 0.85 + 0.15; if (nl <= 0) continue;
          let f = 1; if (l.n) { f = -(lx * l.n[0] + ly * l.n[1] + lz * l.n[2]); f = f * 0.75 + 0.25; if (f <= 0) continue; }
          const qx = ax + ux * s, qy = ay + uy * s, qz = az + uz * s, d = Math.max(0.05, Math.hypot(qx - x, qy - y, qz - z)), a0 = -s * len, a1 = (1 - s) * len;
          let e = l.I * nl * f * (Math.atan(a1 / d) - Math.atan(a0 / d)) / d * smooth((l.alcance - dc) / (l.alcance * 0.5));
          if (e < 0.002) continue;
          let vis = 0; const dl = Math.min(0.45, len / 2) / len;
          for (const k of [-1, 0, 1]) { const c = clamp(sc + k * dl, 0.02, 0.98); if (this.libre(x, y, z, ax + ux * c, ay + uy * c, az + uz * c, l.ocl)) vis++; }
          E[l.g] += e * vis / 3;
        } else {
          const M = l.M; let e = 0;
          for (const q of M) {
            let lx = q[0] - x, ly = q[1] - y, lz = q[2] - z; const d = Math.hypot(lx, ly, lz); if (d > l.alcance) continue; lx /= d; ly /= d; lz /= d;
            const nl = nx * lx + ny * ly + nz * lz; if (nl <= 0) continue;
            let f = 1; if (l.n) { const c = -(lx * l.n[0] + ly * l.n[1] + lz * l.n[2]); if (l.area) f = Math.max(0, c); else if (l.cono) f = smooth((c - l.cono[1]) / (l.cono[0] - l.cono[1])); if (f <= 0) continue; }
            const v = l.I * nl * f / (d * d + 0.012) * smooth((l.alcance - d) / (l.alcance * 0.45)); if (v < 0.001) continue;
            if (this.libre(x, y, z, q[0], q[1], q[2], l.ocl)) e += v;
          }
          E[l.g] += e / M.length;
        }
      }
      for (let k = 0; k < 4; k++) luz[i * 4 + k] = codo(E[k]) + relleno * this.tono[k] * ao;
      somb[i * 2] = ao;
      // luz de techo: panel de 1,2 × 1,2 m
      let v = 0; if (this.techo) { const T = this.techo; for (const q of T.M) if (this.libre(x, y, z, q[0], q[1], q[2], T.ocl)) v++; v /= T.M.length; } else v = ao;
      somb[i * 2 + 1] = L && ny < -0.9 && y0 > L.y1 - 0.01 ? 0.16 : v * (0.35 + 0.65 * ao);
    }
    geo.setAttribute('aLuz', new THREE.BufferAttribute(luz, 4)); geo.setAttribute('aSomb', new THREE.BufferAttribute(somb, 2));
    return geo;
  }
  // Un rebote: toma muestras de las superficies ya horneadas y las usa como emisores difusos cercanos.
  *rebote(geos, { muestras = 420, fuerza = 2.4, alcance = 4.2, tanda = 1000 } = {}) {
    const faltan = geos.filter((g) => !g.userData.hecha); if (!faltan.length) return;
    const E = [];
    let total = 0; for (const g of geos) total += g.attributes.position.count;
    const salto = Math.max(1, Math.floor(total / muestras)); let k = 0;
    for (const g of geos) { const p = g.attributes.position, n = g.attributes.normal, l = g.attributes.aLuz, c = g.attributes.color; for (let i = 0; i < p.count; i++, k++) { if (k % salto) continue; const s = l.getX(i) + l.getY(i) + l.getZ(i) + l.getW(i); if (s < 0.25) continue; const a = 0.35 + 0.3 * ((c.getX(i) + c.getY(i) + c.getZ(i)) / 3); E.push([p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), Math.min(6, l.getX(i)) * a, Math.min(6, l.getY(i)) * a, Math.min(6, l.getZ(i)) * a, Math.min(6, l.getW(i)) * a]); } }
    const area = fuerza * 0.32;
    for (const g of faltan) {
      const p = g.attributes.position, n = g.attributes.normal, l = g.attributes.aLuz, s = g.attributes.aSomb, cache = new Map();
      for (let i = 0; i < p.count; i++) {
        if (i % tanda === tanda - 1) yield;
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i), ao = s.getX(i);
        const clave = ((x * 60) | 0) + ',' + ((y * 60) | 0) + ',' + ((z * 60) | 0) + ',' + ((nx * 4) | 0) + ',' + ((ny * 4) | 0) + ',' + ((nz * 4) | 0); let r = cache.get(clave);
        if (!r) {
          r = [0, 0, 0, 0];
          for (const e of E) {
            const lx = e[0] - x, ly = e[1] - y, lz = e[2] - z, d2 = lx * lx + ly * ly + lz * lz; if (d2 > alcance * alcance || d2 < 0.0025) continue;
            const c1 = nx * lx + ny * ly + nz * lz; if (c1 <= 0) continue; const c2 = -(e[3] * lx + e[4] * ly + e[5] * lz); if (c2 <= 0) continue;
            const f = area * c1 * c2 / (d2 * (Math.PI * d2 + area)) * smooth((alcance - Math.sqrt(d2)) / alcance * 2);
            r[0] += e[6] * f; r[1] += e[7] * f; r[2] += e[8] * f; r[3] += e[9] * f;
          }
          cache.set(clave, r);
        }
        l.setXYZW(i, l.getX(i) + r[0] * ao, l.getY(i) + r[1] * ao, l.getZ(i) + r[2] * ao, l.getW(i) + r[3] * ao);
      }
    }
  }
  // Une las piezas de cada lote en una sola geometría con todos los atributos. La madera son veinticinco mil vértices: al montar, por partes.
  unir(piezas) { return agotar(this.unirPorPartes(piezas)); }
  *unirPorPartes(piezas) {
    let nv = 0, ni = 0, van = 0; for (const { geo } of piezas) { nv += geo.attributes.position.count; ni += geo.index ? geo.index.count : geo.attributes.position.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = new Float32Array(nv * 3), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    const vai = piezas.some((p) => p.geo.attributes.aVaiven) ? new Float32Array(nv * 2) : null;
    let v = 0, k = 0;
    for (const { geo, col: c } of piezas) {
      const n = geo.attributes.position.count; pos.set(geo.attributes.position.array.subarray(0, n * 3), v * 3); nor.set(geo.attributes.normal.array.subarray(0, n * 3), v * 3); if (geo.attributes.uv) uv.set(geo.attributes.uv.array.subarray(0, n * 2), v * 2);
      if (vai && geo.attributes.aVaiven) vai.set(geo.attributes.aVaiven.array, v * 2);
      const propio = geo.attributes.color; for (let i = 0; i < n; i++) { const m = (v + i) * 3; if (propio) { col[m] = propio.getX(i) * c[0]; col[m + 1] = propio.getY(i) * c[1]; col[m + 2] = propio.getZ(i) * c[2]; } else { col[m] = c[0]; col[m + 1] = c[1]; col[m + 2] = c[2]; } }
      if (geo.index) { const a = geo.index.array; for (let i = 0; i < a.length; i++) idx[k++] = a[i] + v; } else for (let i = 0; i < n; i++) idx[k++] = i + v;
      v += n; geo.dispose(); if ((van += n) > 4000) { van = 0; yield; }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    if (vai) g.setAttribute('aVaiven', new THREE.BufferAttribute(vai, 2));
    return g;
  }
}
