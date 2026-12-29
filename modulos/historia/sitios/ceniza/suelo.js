// suelo.js · Cómo se ve Ceniza: polvo gris sin aire, con el sol a ras de suelo. Un programa para el terreno (el de cerca y el de lejos), otro para las rocas y otro para la escarcha.
// La sombra del sol no se calcula al pintar: relieve.js dice hasta qué altura llega en cada punto, y aquí basta con mirar si se está por encima. Vale igual para el suelo, una roca o un grano de polvo en el aire.
import * as THREE from 'three';
import { N, PASO, LADO, X0, Z0, K, PK, NL, LADO_L, PL, CX, CZ, SOL_ALTO, dado } from './relieve.js';
import { TESELA, HONDO } from './grano.js';

export const CELDA = 3, LH = 384, CUERPOS = 14;   // huellas: tres casillas por metro, en un cuadro de 128 m
const medio = (() => { const f = new Float32Array(1), u = new Uint32Array(f.buffer); return v => { f[0] = v; const x = u[0], s = (x >> 16) & 0x8000, e = ((x >> 23) & 255) - 112, m = x & 0x7fffff; return e <= 0 ? (e < -10 ? s : s | ((m | 0x800000) >> (14 - e))) : e > 30 ? s | 0x7bff : s | (e << 10) | (m >> 13); }; })();
function textura(datos, w, h, formato, mapas, aniso = 1) { const t = new THREE.DataTexture(datos, w, h, formato, THREE.HalfFloatType); t.magFilter = THREE.LinearFilter; t.minFilter = mapas ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = mapas; t.anisotropy = aniso; t.needsUpdate = true; return t; }

/** Pendientes y sombra en una textura; altura en otra. Todo en medios números: caben con holgura. */
export async function texturasCerca({ fino, sombra, luz, hielo }, respiro) {
  const M = N + 1, R = new Uint16Array(N * N * 4), A = new Uint16Array(N * N), C = new Uint8Array(N * N * 4), r = dado(3);
  for (let j = 0; j < N; j++) {
    const j0 = Math.max(0, j - 1), j1 = j + 1; for (let i = 0; i < N; i++) {
      const o = j * M + i, q = (j * N + i) * 4, i0 = Math.max(0, i - 1), i1 = i + 1, h = fino[o]; R[q] = medio((fino[j * M + i0] - fino[j * M + i1]) / ((i1 - i0) * PASO)); R[q + 1] = medio((fino[j0 * M + i] - fino[j1 * M + i]) / ((j1 - j0) * PASO));
      const a = Math.max(-40, sombra.baja[o] - h), b = Math.max(a + 0.02, Math.max(-40, sombra.alta[o] - h)); R[q + 2] = medio(a); R[q + 3] = medio(b); A[j * N + i] = medio(h);
      const u = i / 4, v = j / 4, x = u | 0, y = v | 0, fx = u - x, fy = v - y, p = y * (K + 1) + x, mez = T => (T[p] * (1 - fx) + T[p + 1] * fx) * (1 - fy) + (T[p + K + 1] * (1 - fx) + T[p + K + 2] * fx) * fy; C[q] = Math.min(255, mez(hielo) * 255 + r() * 0.99); C[q + 1] = Math.min(255, Math.sqrt(mez(luz) / 0.04) * 255 + r() * 0.99); C[q + 2] = 0; C[q + 3] = 255;
    } if (!(j & 31)) await respiro();
  }
  const mate = new THREE.DataTexture(C, N, N); mate.magFilter = THREE.LinearFilter; mate.minFilter = THREE.LinearMipmapLinearFilter; mate.generateMipmaps = true; mate.needsUpdate = true;
  return { relieve: textura(R, N, N, THREE.RGBAFormat, true, 16), alto: textura(A, N, N, THREE.RedFormat, false), mate };
}
export async function texturaLejos(H, sombra, n, respiro) {
  const p = LADO_L / n, R = new Uint16Array(n * n * 4); for (let j = 0; j < n; j++) { const j0 = Math.max(0, j - 1), j1 = Math.min(n - 1, j + 1); for (let i = 0; i < n; i++) { const o = j * n + i, q = o * 4, i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1), h = H[o]; R[q] = medio((H[j * n + i0] - H[j * n + i1]) / ((i1 - i0) * p)); R[q + 1] = medio((H[j0 * n + i] - H[j1 * n + i]) / ((j1 - j0) * p)); const a = Math.max(-900, sombra.baja[o] - h); R[q + 2] = medio(a - 0.5); R[q + 3] = medio(Math.max(a + 0.5, sombra.alta[o] - h)); } if (!(j & 63)) await respiro(); }
  return textura(R, n, n, THREE.RGBAFormat, true, 16);
}

/** Lo que comparten el suelo, las rocas y la escarcha. */
const COMUN = glsl => /* glsl */`
${glsl}
#define SOL_C (uSolColor*1.8333)
uniform sampler2D tRelieve, tMate, tGrano, tAlto, tBandeja; uniform vec4 uMapa, uEje[6]; uniform vec4 uCuerA[${CUERPOS}], uCuerB[${CUERPOS}]; uniform vec4 uCuerCaja, uNave; uniform sampler2D tNave; uniform float uTan;
vec2 enMapa(vec3 p){ return (p.xz - uMapa.xy)*uMapa.z; }
/** Cuánto queda libre de un rayo que va de p hacia L, hasta «lejos» metros: lo tapan las cápsulas del capitán (0 a 5), del gato (6 y 7), de la sonda (8 y 9) y de las bandejas (10 a 13), con una penumbra que crece con la distancia. */
float capsulas(vec3 p, vec3 L, float lejos, int n){
  float libre = 1.; for (int i = uCero; i < ${CUERPOS}; i++) {
    if (i >= n) break; vec4 A = uCuerA[i], Q = uCuerB[i]; if (A.w <= 0.) continue; vec3 ab = Q.xyz - A.xyz, w = p - A.xyz; float b = dot(L, ab), c = dot(ab, ab), q = dot(L, w), e = dot(ab, w), s = clamp((e - b*q)/max(c - b*b, 1e-4), 0., 1.), t = b*s - q;
    if (t > 0. && t < lejos) { float r = mix(A.w, Q.w, s), k = t*.0113 + .003; libre *= 1. - (1. - smoothstep(r - k, r + k, length(w + L*t - ab*s)))*min(1., r*1.2/k); }
  } return libre;
}
/** La Libélula vista desde el sol: rojo, lo que tapa; verde, a qué distancia. */
float nave(vec3 p){
  vec3 q = p - uNave.xyz; if (uNave.w <= 0. || q.z > 4. || abs(q.x) > 5.) return 1.; float s = dot(q, uSolDir); vec2 t = vec2(q.x/9., dot(q, vec3(0., uSolDir.z, -uSolDir.y))/3. - .02) + .5; if (t.y < 0. || t.y > 1.) return 1.;
  vec4 h = textureLod(tNave, t, clamp(log2(max(.8 - s, .01)*.0227*28.4), 0., 5.)); return 1. - h.r*(s < -5. ? 1. : step(s, h.g*10. - 5.06));
}
float cuerpos(vec3 p){ float n = nave(p); vec2 d = p.xz - uCuerCaja.xy; if (abs(d.x) > uCuerCaja.z || d.y > uCuerCaja.w) return n; return n*capsulas(p, uSolDir, 1e3, ${CUERPOS}); }
/** Un rayo de una bandeja tapado por el relieve: diez miradas hacia ella, cada vez más separadas. */
float monte(vec3 p, vec3 l, float t){
  float v = 1., s = .10, q = min(t - .5, 16.); for (int i = uCero; i < 11; i++) { if (s > q) break; vec3 x = p + l*s; float h = textureLod(tAlto, enMapa(x), 0.).r; v = min(v, .5 + (x.y - h + .02)/(.02 + s*.035)); s = s*1.48 + .07; } return clamp(v, 0., 1.);
}
/** El polvo sin aire devuelve la luz hacia donde vino: no se apaga por los bordes y brilla más con el sol a la espalda. */
float polvo(vec3 N, vec3 V, vec3 L){ float a = max(dot(N, L), 0.), b = max(dot(N, V), .06), c = dot(V, L); return a*mix(1., 1.9/(a + b), .55)*(.42 + .58*smoothstep(-.9, .95, c) + .85*exp((c - 1.)*115.)); }
/** Destellos de la escarcha: cada casilla tiene su cara, y salta cuando la refleja justa. */
float brillos(vec3 p, vec3 N, vec3 V, vec3 L, float d){ float e = exp2(floor(log2(max(d, 1.)*.42 + 1.))); ivec2 c = ivec2(floor((p.xz + p.y*.7)*150./e)) & 511; vec3 r = texelFetch(tGrano, c, 0).xyw - .5, n = normalize(N + r*vec3(2.2, 2.2, 3.) + vec3(0., .1, 0.)); return pow(max(dot(n, normalize(V + L)), 0.), 420.)*22.; }
/** Los rayos que bajan de las bandejas, con su dibujo, su sombra y sus destellos. x: luz ya multiplicada por cómo la devuelve el polvo. */
void haces(vec3 p, vec3 N, vec3 V, float d, float hielo, out vec3 luz, out vec3 chispa){
  luz = vec3(0.); chispa = vec3(0.);
  for (int i = uCero; i < 4; i++) {
    vec4 A = uRayoA[i], B = uRayoB[i], C = uRayoC[i]; vec3 v = p - A.xyz; float t = dot(v, B.xyz); if (t <= 0. || t >= B.w + uRayoD[i]) continue;
    float k = enRayo(A, B, C.w, uRayoD[i], v, t); if (k < .002) continue; vec3 l = -B.xyz, q = v - B.xyz*t, ex = uEje[i].xyz; float r = A.w + t*C.w; vec2 u = vec2(dot(q, ex), dot(q, cross(B.xyz, ex)))/r;
    vec4 dib = textureLod(tBandeja, u*.5 + .5, clamp(log2(1. + t*C.w/A.w*90.), 0., 7.)); float m = dot(dib, vec4(equal(ivec4(0, 1, 2, 3), ivec4(int(uEje[i].w + .5))))); k *= .45 + m*.9; k *= monte(p, l, t); if (k > .002) k *= capsulas(p, l, t, 10);
    luz += C.rgb*(k*polvo(N, V, l)); if (hielo > .02) chispa += C.rgb*(k*brillos(p, N, V, l, d)*hielo);
  }
}
`;
const VERT = 'varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }';
const FRAG = glsl => /* glsl */`
varying vec3 vW; uniform vec4 uEsc, uFuerza, uAncho; uniform sampler2D tPisa, tHuella; uniform vec3 uGrisA, uGrisB, uHieloC;
${COMUN(glsl)}
void main(){
  vec2 uv = enMapa(vW); vec4 R = texture2D(tRelieve, uv), M = texture2D(tMate, uv); vec3 V = uCam - vW; float d = max(length(V), 1e-3); V /= d; if (uMapa.w < .5) M = vec4(0., .548, 0., 1.);
  vec4 a = texture2D(tGrano, vW.xz*uEsc.x), b = texture2D(tGrano, vec2(-vW.x, vW.z)*uEsc.y + .37), c = texture2D(tGrano, vW.xz*uEsc.z + .61), px = texture2D(tGrano, vW.zy*.21 + .13), pz = texture2D(tGrano, vec2(vW.x, vW.y)*.21 + .57);
  vec2 sa = (a.xy - .5)*(3.*uFuerza.x), sb = (b.xy - .5)*vec2(-3., 3.)*uFuerza.y, sc = (c.xy - .5)*(3.*uFuerza.z); float ny = inversesqrt(1. + dot(R.xy, R.xy)), pared = (1. - smoothstep(.50, .74, ny))*uMapa.w;
  // pisadas: cada casilla guarda una, y las cuatro de alrededor bastan
  float hondo = 0., dentro = 0., tapa = 1.;
  if (uMapa.w > .5 && d < 30.) {
    vec2 q = (vW.xz - uMapa.xy)*${CELDA}. - .5, o = floor(q);
    for (int i = uCero; i < 4; i++) {
      ivec2 k = ivec2(o) + ivec2(i & 1, i >> 1); vec4 P = texelFetch(tPisa, clamp(k, 0, ${LH - 1}), 0); int tipo = int(P.w*255. + .5); if (tipo == 0) continue;
      vec2 e = (q + .5 - vec2(k) - P.xy)/${CELDA}.; float an = P.z*6.2831853, s = sin(an), co = cos(an); vec2 l = vec2(e.x*co - e.y*s, e.x*s + e.y*co); if (max(abs(l.x), abs(l.y)) > .198) continue;
      float esp = tipo == 2 ? -1. : 1.; vec2 w = vec2(l.x*esp, l.y)/.4 + .5; float fig = tipo > 2 ? float(tipo - 2) : 0.; vec2 at = vec2((w.x + fig)/3., w.y); float lod = clamp(log2(d*.45), 0., 5.); vec4 H = textureLod(tHuella, at, lod);
      vec2 g = (H.zw - .5)*vec2(5.*esp, 5.); g = vec2(g.x*co + g.y*s, -g.x*s + g.y*co); float h = (H.x - .5)*${HONDO.toFixed(3)};
      vec2 ls = vec2(-s, co); vec4 H1 = textureLod(tHuella, vec2((clamp((l.x + ls.x*.028)*esp/.4 + .5, .01, .99) + fig)/3., clamp((l.y + ls.y*.028)/.4 + .5, .01, .99)), lod), H2 = textureLod(tHuella, vec2((clamp((l.x + ls.x*.085)*esp/.4 + .5, .01, .99) + fig)/3., clamp((l.y + ls.y*.085)/.4 + .5, .01, .99)), lod);
      float ho = max(((H1.x - .5)*${HONDO.toFixed(3)} - h)/.028, ((H2.x - .5)*${HONDO.toFixed(3)} - h)/.085), f = max(H.y, clamp(abs(h)*90., 0., 1.)); sa *= 1. - H.y*.8; sa += g; dentro = max(dentro, H.y); tapa *= 1. - f*smoothstep(-.03, .05, ho - (uTan + R.y)); }
  }
  vec3 N = normalize(vec3(R.x - sa.x - sb.x - sc.x, 1., R.y - sa.y - sb.y - sc.y));
  if (pared > .01) { vec3 w = N*N; w /= w.x + w.y + w.z; vec2 g = (px.xy - .5)*2.6, h = (pz.xy - .5)*2.6; vec3 G = normalize(vec3(R.x, 1., R.y)); G = normalize(G - (vec3(0., g.y, g.x)*w.x + vec3(h.x, h.y, 0.)*w.z)); N = normalize(mix(N, G, pared)); }
  // el sol, a ras: lo que tapa el relieve, lo que tapa cada grano al de detrás y lo que tapa quien pasa
  vec3 L = uSolDir; vec2 fx = dFdx(vW.xz), fy = dFdy(vW.xz); float pix = min(length(fx) + length(fy), 30.), t0 = uTan + R.y, wa = .03 + min(pix*uAncho.x, .5), wb = .03 + min(pix*uAncho.y, .5), wc = .03 + min(pix*uAncho.z, .5), sol = smoothstep(R.z, R.w, .012);
  float mic = smoothstep(-wa, wa*.6, t0 - sb.y - sc.y - a.z*a.z*1.5*uFuerza.x)*smoothstep(-wb, wb*.6, t0 - sc.y - b.z*b.z*1.5*uFuerza.y)*smoothstep(-wc, wc*.6, t0 - c.z*c.z*1.5*uFuerza.z); mic = mix(mic, 1., pared)*tapa;
  float tono = (a.w - .5)*uFuerza.x + (b.w - .5)*.9 + (c.w - .5)*.8, k = clamp(.42 + tono, 0., 1.); vec3 alb = mix(uGrisA, uGrisB, k*k*(3. - 2.*k)); alb *= 1. - dentro*.16;
  float hielo = smoothstep(.28, .62, M.r + tono*.45 - dentro*.5)*uMapa.w; alb = mix(alb, uHieloC, hielo*.8);
  vec3 col = vec3(0.); if (sol*mic > .001) col += SOL_C*(sol*mic*polvo(N, V, L)*(uMapa.w > .5 ? cuerpos(vW + vec3(0., .01, 0.)) : 1.));
  // lo que devuelve la pared iluminada de enfrente, y las montañas
  float re = M.g*M.g*.04; vec3 F = normalize(vec3(0., 1.5, ${(CZ - 29).toFixed(1)}) - vW); if (uMapa.w < .5 || length(vW.xz - vec2(${CX.toFixed(1)}, ${CZ.toFixed(1)})) > 33.) F = vec3(0., .19, -.98); col += SOL_C*(re*(.35 + .65*max(dot(N, F), 0.)*1.6)) + uAmbMin*(.6 + .4*N.y);
  vec3 lz, ch; haces(vW + vec3(0., .01, 0.), N, V, d, hielo, lz, ch); col += lz; vec3 li = linterna(vW, N)*.6; col += luzViva(vW, N) + li;
  col *= alb; col += ch; if (hielo > .02 && d < 14.) col += uLinternaColor*(brillos(vW, N, V, normalize(uLinternaPos - vW), d)*hielo*.05*step(.0001, li.r)/(.5 + d*d*.12));
  gl_FragColor = vec4(min(max(col, 0.), 48.), 1.);
}`;
const ROCA_V = 'attribute vec2 aRoca; attribute vec3 aPinta; varying vec3 vW, vN, vPi; varying vec2 vR; void main(){ vPi = aPinta; vW = position; vN = normal; vR = aRoca; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }';
const ROCA_F = glsl => /* glsl */`
varying vec3 vW, vN, vPi; varying vec2 vR; uniform vec3 uGrisA, uGrisB, uHieloC, uLuzDe; uniform sampler2D tNumeros; uniform float uDeshielo;
${COMUN(glsl)}
void main(){
  vec3 N0 = normalize(vN), V = uCam - vW; float d = max(length(V), 1e-3); V /= d; vec2 uv = enMapa(vW); vec4 R = texture2D(tRelieve, uv), M = texture2D(tMate, uv); float sobre = vW.y - texture2D(tAlto, uv).r;
  vec3 w = N0*N0; w *= w; w /= w.x + w.y + w.z; vec3 p = vW*.62 + vR.y*7.3; vec4 x = texture2D(tGrano, p.zy), y = texture2D(tGrano, p.xz), z = texture2D(tGrano, p.xy), x2 = texture2D(tGrano, p.zy*.21), y2 = texture2D(tGrano, p.xz*.21), z2 = texture2D(tGrano, p.xy*.21), x3 = texture2D(tGrano, p.zy*3.7 + .4), y3 = texture2D(tGrano, p.xz*3.7 + .4), z3 = texture2D(tGrano, p.xy*3.7 + .4); float cerca = 1. - smoothstep(2., 11., d);
  vec3 rel = vec3(0., x.y - .5, x.x - .5)*w.x + vec3(y.x - .5, 0., y.y - .5)*w.y + vec3(z.x - .5, z.y - .5, 0.)*w.z + (vec3(0., x2.y - .5, x2.x - .5)*w.x + vec3(y2.x - .5, 0., y2.y - .5)*w.y + vec3(z2.x - .5, z2.y - .5, 0.)*w.z)*.8, N = normalize(N0 - rel*2.0 - (vec3(0., x3.y - .5, x3.x - .5)*w.x + vec3(y3.x - .5, 0., y3.y - .5)*w.y + vec3(z3.x - .5, z3.y - .5, 0.)*w.z)*1.7*cerca);
  float tono = (x.w*w.x + y.w*w.y + z.w*w.z - .5)*.8 + (x2.w*w.x + y2.w*w.y + z2.w*w.z - .5)*1.1 + (x3.w*w.x + y3.w*w.y + z3.w*w.z - .5)*.6*cerca, arr = smoothstep(.45, .9, N0.y + tono*.3), k = clamp(.50 + tono + (vR.y - .5)*.35, 0., 1.); vec3 alb = mix(uGrisA*1.15, uGrisB*1.12, k); alb = mix(alb, mix(uGrisA, uGrisB, .45), arr*.6);
  float hielo = smoothstep(.34, .7, M.r + tono*.5 + N0.y*.12), filo = 0.; if (vR.y > 1.5) { float m = dot(N0, uLuzDe)*.5 + .5 + tono*.22, f = smoothstep(-.07, .07, m - 1.22 + uDeshielo*1.12); hielo = (1. - f)*(.86 + tono*.3); filo = f*(1. - f)*4.*step(.01, uDeshielo)*step(uDeshielo, .995); alb *= 1. - f*.12; }
  if (vPi.z > .01) { float pi = texture2D(tNumeros, vPi.xy).r*smoothstep(.25, .55, vPi.z); alb = mix(alb, vec3(.60, .115, .045)*(.80 + tono*.6), clamp(pi*(1.15 + tono*1.6), 0., 1.)*.92); hielo *= 1. - pi*.75; } alb = mix(alb, uHieloC, hielo*.75); float s = smoothstep(R.z, R.w, sobre + min(vR.x*.45, .16)), ao = .45 + .55*smoothstep(-.05, max(vR.x*.5, .08), sobre);
  vec3 col = vec3(0.); if (s > .001) col += SOL_C*(.46*s*polvo(N, V, uSolDir)*smoothstep(-.02, .12, dot(N0, uSolDir))*cuerpos(vW));
  float re = M.g*M.g*.04; vec3 F = length(vW.xz - vec2(${CX.toFixed(1)}, ${CZ.toFixed(1)})) > 33. ? vec3(0., .19, -.98) : normalize(vec3(0., 1.5, ${(CZ - 29).toFixed(1)}) - vW); col += (SOL_C*(re*(.35 + max(dot(N, F), 0.))) + uAmbMin*(.6 + .4*N.y))*ao;
  vec3 lz, ch; haces(vW + N0*.02, N, V, d, hielo, lz, ch); col += lz*smoothstep(-.05, .1, sobre + .05) + (luzViva(vW, N) + linterna(vW, N)*.6)*ao; col *= alb*(1. + filo*.9); gl_FragColor = vec4(min(max(col + ch*(1. + filo*3.), 0.), 48.), 1.);
}`;

/** Prepara los uniform que comparten todos. `U`: S.uniformes. */
export function crearSuelo(S, { cerca, lejos, grano, huella, bandeja, pisa, numeros }) {
  const u = value => ({ value }), gl = S.glsl, U = S.uniformes, c = h => new THREE.Vector3(...S.lineal(h)), v4 = n => u(Array.from({ length: n }, () => new THREE.Vector4()));
  const mapa = new THREE.Vector4(X0 - PASO / 2, Z0 - PASO / 2, 1 / LADO, 1), mapaL = new THREE.Vector4(CX - LADO_L / 2, CZ - LADO_L / 2, 1 / LADO_L, 0);
  const comun = { ...U, tGrano: u(grano), tMate: u(cerca.mate), tAlto: u(cerca.alto), tBandeja: u(bandeja), uEje: v4(6), uCuerA: v4(CUERPOS), uCuerB: v4(CUERPOS), uCuerCaja: u(new THREE.Vector4(0, 0, -1, 0)), uNave: u(new THREE.Vector4(0, 0, 0, 0)), tNave: u(null), uTan: u(Math.tan(SOL_ALTO)), uGrisA: u(c('#4a4a50')), uGrisB: u(c('#a3a3aa')), uHieloC: u(c('#d7e6f7')) };
  for (const x of comun.uCuerA.value) x.w = 0; const mat = (vs, fs, mas) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { ...comun, tRelieve: u(cerca.relieve), uMapa: u(mapa), ...mas }, toneMapped: false, blending: THREE.NoBlending });
  const f = FRAG(gl), e = 1 / TESELA; const suelo = mat(VERT, f, { tPisa: u(pisa), tHuella: u(huella), uEsc: u(new THREE.Vector4(e, e * 0.31, e * 0.083, 0)), uFuerza: u(new THREE.Vector4(0.85, 0.42, 0.30, 0)), uAncho: u(new THREE.Vector4(1.1, 0.36, 0.055, 0)) }), fuera = mat(VERT, f, { tRelieve: u(lejos), uMapa: u(mapaL), tPisa: u(pisa), tHuella: u(huella), uEsc: u(new THREE.Vector4(e * 0.31, e * 0.052, e * 0.0061, 0)), uFuerza: u(new THREE.Vector4(0.42, 0.45, 0.42, 0)), uAncho: u(new THREE.Vector4(0.36, 0.055, 0.009, 0)) }), roca = mat(ROCA_V, ROCA_F(gl), { tNumeros: u(numeros), uDeshielo: u(0), uLuzDe: u(new THREE.Vector3(0.94, 0.12, -0.32)) });
  return { suelo, fuera, roca, comun, mat, COMUN: COMUN(gl) };
}

/** Rocas de caras planas y cantos gastados. Devuelve sus puntos ya en el mundo y las sombras que dan. */
export function piedra(r, detalle = 2) {
  const g = new THREE.IcosahedronGeometry(1, detalle), p = g.attributes.position, caras = Array.from({ length: 9 + (r() * 6 | 0) }, () => { const z = r() * 2 - 1, a = r() * 6.2832, q = Math.sqrt(1 - z * z); return [q * Math.cos(a), z, q * Math.sin(a), 0.62 + 0.38 * r()]; }), P = [], I = [], idx = new Map();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = `${x.toFixed(4)},${y.toFixed(4)},${z.toFixed(4)}`; let j = idx.get(k); if (j === undefined) { let d = 1.05; for (const [a, b, c, e] of caras) { const q = x * a + y * b + z * c; if (q > 0.01) d = Math.min(d, e / q); } idx.set(k, j = P.length / 3); P.push(x * d, y * d, z * d); } I.push(j); } return { P, I };
}
