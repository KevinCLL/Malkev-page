// vista.js · Cómo se ve la hoja: papel que deja pasar la luz, la sombra de lo que hay por la otra cara, el cielo de tinta y el de día.
// Todo se calcula en las medidas de la hoja y no en las del mundo: el sol está siempre del lado del derecho, y dar la vuelta a la hoja no cambia ninguna luz, solo quién la mira.
import * as THREE from 'three';
import { NP, PLIEGUES, TROZOS, SEN, COS, LARGO, ANCHO } from './hoja.js';
import { ANCHOS } from './suelo.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), f = x => { const s = (+x).toFixed(5); return s.includes('.') ? s : s + '.'; };
/** Hacia el sol, en las medidas de la hoja: por debajo del reverso y al fondo. */
export const SOL = V3(0.30, -0.77, -0.56).normalize();

export const PAPEL = /* glsl */`
uniform mat4 uPanel[${NP}]; uniform vec3 uSolR, uSolC, uTras, uNoche, uDia, uOrilla; uniform highp sampler2DShadow uSombra; uniform mat4 uSombraM; uniform float uSombraT; uniform sampler2D uPapel;
/** Cuánto sol llega a un punto de la hoja (0..1): cuatro miradas a la sombra. */
float sol(vec3 r){
  vec3 p = (uSombraM*vec4(r, 1.)).xyz; float s = 0., en = step(0., p.x)*step(p.x, 1.)*step(0., p.y)*step(p.y, 1.);
  for (int i = uCero; i < 4; i++) { vec2 o = vec2(float(i & 1), float(i >> 1)) - .5; s += textureLod(uSombra, vec3(p.xy + o*uSombraT*1.7, p.z), 0.); } return mix(1., s*.25, en);
}
/** Lo que alumbra el cielo a una cara: de noche por el reverso, de día por el derecho. */
vec3 cielo(vec3 n){ float k = clamp(n.y*.5 + .5, 0., 1.); return mix(uDia, uNoche, k*k*(3. - 2.*k)); }
/** El aire: lo lejano se va al color del horizonte. */
vec3 aire(vec3 c, float d, float lado){ return mix(uOrilla*mix(2.6, 1., lado), c, exp(-max(d - 30., 0.)*.0011)); }
`;

// ——— el suelo ———
const S_VERT = /* glsl */`
attribute vec4 aNor, aDat;
uniform mat4 uPanel[${NP}]; uniform vec4 uDobla[${NP}], uAncho[${NP}]; uniform vec4 uRaya[${PLIEGUES.length}]; uniform vec3 uReb[${NP * 2}];
varying vec3 vL, vR, vW, vN; varying vec2 vD; flat varying vec3 vNa, vNb, vRa, vRb; flat varying vec4 vDob; flat varying vec2 vAnc; flat varying float vLado, vTipo;
void main(){
  int i = int(aDat.x + .5), j = int(aDat.z + .5); float lado = aDat.y - 1.; mat4 M = uPanel[i]; vec3 n = aNor.xyz, N = mat3(M)*n, Y = mat3(M)[1], p = position;
  // en un pliegue, los dos papeles comparten arista: el grueso se reparte por la bisectriz
  vec3 e = N; if (j != i) { vec3 K = Y + mat3(uPanel[j])[1]; e = lado*K/max(dot(K, Y), .35); }
  vec3 r = (M*vec4(p, 1.)).xyz + e*(abs(lado)*.03); vR = r; vL = vec3(p.x, p.y, -p.z); vN = N; vec4 w = modelMatrix*vec4(r, 1.); vW = w.xyz;
  int a = max(i - 1, 0), b = min(i, ${PLIEGUES.length - 1}); vec4 A = uRaya[a], B = uRaya[b]; vD = vec2(i > 0 ? (vL.z - A.x - A.y*vL.x)*A.z : 1e3, i < ${NP - 1} ? (B.x + B.y*vL.x - vL.z)*B.z : 1e3);
  int c = max(i - 1, 0), d = min(i + 1, ${NP - 1}), q = lado < 0. ? 1 : 0; vNa = mat3(uPanel[c])[1]*lado; vNb = mat3(uPanel[d])[1]*lado; vRa = uReb[c*2 + q]; vRb = uReb[d*2 + q]; vDob = uDobla[i]*lado; vAnc = uAncho[i].xy; vLado = lado; vTipo = aDat.w;
  gl_Position = projectionMatrix*viewMatrix*w;
}`;
const S_FRAG = g => /* glsl */`
varying vec3 vL, vR, vW, vN; varying vec2 vD; flat varying vec3 vNa, vNb, vRa, vRb; flat varying vec4 vDob; flat varying vec2 vAnc; flat varying float vLado, vTipo;
uniform mat3 uAlMundo; uniform sampler2D uDerecho, uReves;
${g}
${PAPEL}
/** Qué parte del cielo le tapa el trozo de al lado, doblado un ángulo a, de ancho l y a distancia d. */
float tapa(float a, float l, float d){ float g = atan(l*sin(max(a, 0.)), max(d, 0.) + l*cos(a)); return .5 - .5*cos(max(g, 0.)); }
void main(){
  vec3 N = normalize(vN); vec2 x = vL.xz; float dA = max(vD.x, 0.), dB = max(vD.y, 0.), plano = abs(vLado), dist = distance(vW, uCam);
  // el pliegue es romo: a un palmo, el papel ya ha empezado a girar
  float kA = plano*(1. - smoothstep(0., .22, dA)), kB = plano*(1. - smoothstep(0., .22, dB)); N = normalize(N + vNa*kA*.95 + vNb*kB*.95);
  // las marcas de haber estado doblada en cuarenta
  vec2 uv = vec2(dot(x, vec2(${f(SEN / LARGO)}, ${f(COS / LARGO)})), dot(x, vec2(${f(-COS / ANCHO)}, ${f(SEN / ANCHO)}))), q = uv*vec2(8., 5.), r = (fract(q + .5) - .5)*vec2(${f(LARGO / 8)}, ${f(ANCHO / 5)}); vec2 m = exp(-r*r*7.)*step(vec2(.04), min(uv, 1. - uv)*vec2(8., 5.));
  vec4 t = texture2D(uPapel, x*.31), t2 = texture2D(uPapel, x*.047 + .3), t3 = texture2D(uPapel, x*1.9);
  float cerca = exp(-dist*.05); vec3 grad = vec3((t.g - .5)*.10 + (t3.g - .5)*.22*cerca, 0., (t.b - .5)*.10 + (t3.b - .5)*.22*cerca); grad += vec3(${f(SEN)}, 0., ${f(-COS)})*(m.x*sin(r.x*4.)*.16) + vec3(${f(-COS)}, 0., ${f(-SEN)})*(m.y*sin(r.y*4.)*.16);
  N = normalize(N + mat3(vec3(1., 0., 0.), vec3(0., 1., 0.), vec3(0., 0., 1.))*(grad*plano));
  float gasto = max(max(m.x, m.y)*.55, max(kA*step(.02, abs(vDob.x)), kB*step(.02, abs(vDob.y)))*.7)*(.55 + .9*t.a), pulpa = t2.a*.62 + t.a*.38;
  vec3 pap = vec3(.862, .791, .645)*(.93 + .12*t.r + .05*(t2.r - .5)); vec3 der = texture2D(uDerecho, uv).rgb, rev = texture2D(uReves, vec2(uv.x, 1. - uv.y)).rgb;
  vec3 alb = pap*(vLado < 0. ? der : rev); alb = mix(alb, pap*1.05, gasto*.35);
  // el sol: de frente si da en esta cara; si da en la otra, lo que se cuela por el papel, con el dibujo de aquel lado al trasluz
  float c = dot(N, uSolR), s = sol(vR + uSolR*.5); vec3 pasa = uTras*mix(vec3(1.), vLado < 0. ? rev : der, .72)*mix(vec3(1.), vLado < 0. ? der : rev, .8)*(.50 + 1.05*pulpa*pulpa*1.6)*(1. + gasto*.55);
  vec3 col = uSolC*s*(c > 0. ? alb*c : pasa*(-c));
  // el cielo, menos lo que tapa el papel de al lado; a cambio, llega la luz que ese papel tenga
  float oA = tapa(vDob.x, vAnc.x, dA)*plano, oB = tapa(vDob.y, vAnc.y, dB)*plano, abre = max(1. - oA - oB, .02); col += alb*(cielo(N)*abre + vRa*oA + vRb*oB);
  vec3 Nw = normalize(uAlMundo*N); col += alb*(luzViva(vW, Nw) + linterna(vW, Nw));
  if (vTipo > .5) col *= .86;
  gl_FragColor = vec4(min(max(aire(col, dist, clamp(vLado*.5 + .5, 0., 1.)), 0.), 48.), 1.);
}`;
const SOMBRA_VERT = /* glsl */`attribute vec4 aDat; uniform mat4 uPanel[${NP}]; void main(){ gl_Position = projectionMatrix*viewMatrix*(uPanel[int(aDat.x + .5)]*vec4(position, 1.)); }`;
const SOMBRA_FRAG = 'void main(){ gl_FragColor = vec4(1.); }';

// ——— el cielo ———
const C_VERT = /* glsl */`varying vec3 vV; uniform mat3 uAHoja; uniform vec3 uCam; void main(){ vec4 w = vec4(position*3000. + uCam, 1.); vV = uAHoja*position; gl_Position = projectionMatrix*viewMatrix*w; gl_Position.z = gl_Position.w*.99999; }`;
const C_FRAG = /* glsl */`varying vec3 vV; uniform vec3 uSolR, uOrilla; uniform sampler2D uPapel; uniform float uTiempo;
float azar(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1)))*43758.5453); }
void main(){
  vec3 d = normalize(vV); float y = d.y, a = abs(y); vec2 p = d.xz/(a + .32);
  float n1 = texture2D(uPapel, p*.11 + vec2(uTiempo*.0004, 0.)).a, n2 = texture2D(uPapel, p*.27 + n1*.09 + .37).a, n3 = texture2D(uPapel, p*.9 + .11).a, gr = texture2D(uPapel, p*5.).r, w = n1*.55 + n2*.3 + n3*.15;
  // la noche: tinta aguada, con el cerco más oscuro que deja al secarse
  float ag = smoothstep(.40, .62, w), cer = exp(-pow(abs(w - .515)*26., 2.)); vec3 no = mix(vec3(.030, .020, .085), vec3(.010, .007, .034), ag); no *= 1. - cer*.42; no += vec3(.050, .026, .115)*(1. - ag)*exp(-a*2.2); no *= .82 + .36*gr;
  no += uOrilla*(exp(-a*13.) + .35*exp(-a*4.));
  vec2 c = p*26., ce = floor(c), fr = fract(c) - .5; float h = azar(ce), h2 = azar(ce + 7.1), est = step(.86, h)*smoothstep(.10 + .16*h2, 0., length(fr - vec2(h2 - .5, fract(h*57.) - .5)*.5)); no += vec3(1., .95, .86)*est*(.25 + 1.1*h2*h2)*smoothstep(.03, .2, a);
  // el día: acuarela sobre el mismo papel
  float s = clamp(dot(d, uSolR), 0., 1.), ve = smoothstep(.38, .66, w); vec3 di = mix(vec3(1.02, .93, .74), vec3(.60, .58, .86), clamp(a*1.05 + (w - .5)*.5, 0., 1.)); di = mix(di, vec3(1.05, .97, .82), ve*.45); di *= 1. - exp(-pow(abs(w - .52)*24., 2.))*.09; di *= .93 + .13*gr;
  di += vec3(1.1, .80, .42)*(pow(s, 9.)*.5 + pow(s, 60.)*.9); float dis = smoothstep(.99915, .9993, s); di = mix(di, vec3(26., 21., 13.), dis);
  float k = smoothstep(-.035, .03, y + (w - .5)*.13); gl_FragColor = vec4(min(max(mix(di, no, k), 0.), 48.), 1.);
}`;

/** Una textura de papel que se repite: grano (r), relieve de las fibras (g, b) y nube de la pulpa (a). */
export function texturaPapel(S, L = 512) {
  const r = S.azar('papel'), h = new Float32Array(L * L), nube = new Float32Array(L * L), mk = n => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = r(); return a; }, su = t => t * t * (3 - 2 * t);
  const oct = (o, n, k) => { const a = mk(n), e = n / L; for (let y = 0; y < L; y++) { const v = y * e, j = v | 0, fy = su(v - j), j0 = (j % n) * n, j1 = ((j + 1) % n) * n; for (let x = 0; x < L; x++) { const u = x * e, i = u | 0, fx = su(u - i), i1 = (i + 1) % n; o[y * L + x] += k * ((a[j0 + i] * (1 - fx) + a[j0 + i1] * fx) * (1 - fy) + (a[j1 + i] * (1 - fx) + a[j1 + i1] * fx) * fy); } } };
  for (const [n, k] of [[5, 0.34], [11, 0.27], [23, 0.2], [51, 0.12], [111, 0.07]]) oct(nube, n, k); for (const [n, k] of [[64, 0.18], [128, 0.22], [256, 0.26]]) oct(h, n, k);
  for (let i = 0; i < 2600; i++) { let x = r() * L, y = r() * L, a = r() * 6.283; const n = 10 + r() * 34, g = (r() - 0.5) * 0.14, k = 0.08 + r() * 0.16; for (let j = 0; j < n; j++) { h[((y | 0) & (L - 1)) * L + ((x | 0) & (L - 1))] += k * Math.sin(Math.PI * j / n); x += Math.cos(a); y += Math.sin(a); a += g; } }
  const d = new Uint8Array(L * L * 4), b = x => Math.max(0, Math.min(255, Math.round(x * 255))); for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) { const i = y * L + x, q = h[i], dx = h[y * L + ((x + 1) & (L - 1))] - q, dy = h[((y + 1) & (L - 1)) * L + x] - q; d[i * 4] = b(q); d[i * 4 + 1] = b(0.5 - dx * 1.3); d[i * 4 + 2] = b(0.5 + dy * 1.3); d[i * 4 + 3] = b((nube[i] - 0.5) * 1.5 + 0.5); }
  const t = new THREE.DataTexture(d, L, L); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
const unPixel = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };

/** Los uniform que comparten todos los dibujos de la hoja. */
export class Vista {
  constructor(S, hoja, mundo, { lado = 2048 } = {}) {
    this.S = S; this.hoja = hoja; this.mundo = mundo; const u = value => ({ value }), n = PLIEGUES.length; this.sucia = true; this.v = -1; this.lado = lado; this.puntas = TROZOS;
    this.u = { ...S.uniformes, uPanel: u(hoja.M), uSolR: u(SOL.clone()), uSolC: u(V3(1.75, 1.52, 1.18)), uTras: u(V3(0.40, 0.255, 0.135)), uNoche: u(V3(0.075, 0.058, 0.165)), uDia: u(V3(0.46, 0.45, 0.52)), uOrilla: u(V3(0.20, 0.105, 0.075)), uPapel: u(texturaPapel(S)), uDerecho: u(unPixel(255, 255, 255)), uReves: u(unPixel(255, 255, 255)), uSombra: u(null), uSombraM: u(new THREE.Matrix4()), uSombraT: u(1 / lado), uAlMundo: u(new THREE.Matrix3()), uAHoja: u(new THREE.Matrix3()),
      uDobla: u(Array.from({ length: NP }, () => new THREE.Vector4())), uAncho: u(Array.from({ length: NP }, (_, i) => new THREE.Vector4(ANCHOS[Math.max(0, i - 1)], ANCHOS[Math.min(NP - 1, i + 1)], 0, 0))), uRaya: u(PLIEGUES.map(l => new THREE.Vector4(l.s, l.t, 1 / Math.hypot(1, l.t), 0))), uReb: u(Array.from({ length: NP * 2 }, () => V3())) }; void n;
    const dt = new THREE.DepthTexture(lado, lado, THREE.UnsignedIntType); dt.compareFunction = THREE.LessEqualCompare; dt.magFilter = dt.minFilter = THREE.LinearFilter; this.rt = new THREE.WebGLRenderTarget(lado, lado, { depthTexture: dt, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.u.uSombra.value = dt;
    this.camSol = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.escSol = new THREE.Scene(); this.escSol.matrixWorldAutoUpdate = true; this.luz = null;
  }
  material(vert, frag, extra = {}, uniforms = {}) { return new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: { ...this.u, ...uniforms }, toneMapped: false, blending: THREE.NoBlending, ...extra }); }
  suelo(geo) { const m = new THREE.Mesh(geo, this.material(S_VERT, S_FRAG(this.S.glsl))); m.frustumCulled = false; this.sombrea(geo); return m; }
  /** Apunta una geometría para la sombra. `vert` ha de poner cada vértice en las medidas de la hoja doblada. */
  sombrea(geo, vert = SOMBRA_VERT, uniforms = {}) { const m = new THREE.Mesh(geo, this.material(vert, SOMBRA_FRAG, { colorWrite: false, side: THREE.DoubleSide }, uniforms)); m.frustumCulled = false; this.escSol.add(m); return m; }
  cielo() { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), this.material(C_VERT, C_FRAG, { side: THREE.BackSide, depthWrite: false, depthTest: false })); m.onBeforeRender = r => this.antes(r); return m; }
  /** Justo antes de pintar: si algo se ha movido, se vuelve a echar la sombra. */
  antes(r) { if (!this.sucia) return; this.sucia = false; const de = r.getRenderTarget(), ac = r.autoClear; r.setRenderTarget(this.rt); r.autoClear = true; r.render(this.escSol, this.camSol); r.autoClear = ac; r.setRenderTarget(de); }
  /** Al día con los dobleces y con la vuelta que tenga el mundo. */
  actualiza() {
    const { u, hoja, mundo } = this; mundo.updateWorldMatrix(true, false); u.uAlMundo.value.setFromMatrix4(mundo.matrixWorld); u.uAHoja.value.copy(u.uAlMundo.value).transpose(); if (this.v === hoja.v) return; this.v = hoja.v; this.sucia = true;
    const S = SOL, n = V3(), so = u.uSolC.value, tr = u.uTras.value, A = [0.862, 0.791, 0.645]; for (let i = 0; i < NP; i++) { n.setFromMatrixColumn(hoja.M[i], 1); const c = n.dot(S); for (const l of [1, -1]) { const k = c * l, q = u.uReb.value[i * 2 + (l < 0 ? 1 : 0)], ny = n.y * l, am = Math.min(1, Math.max(0, ny * 0.5 + 0.5)); ['x', 'y', 'z'].forEach((e, j) => { q[e] = so[e] * (k > 0 ? A[j] * k : tr[e] * -k) + A[j] * (u.uDia.value[e] * (1 - am) + u.uNoche.value[e] * am) * 0.7; }); } u.uDobla.value[i].set(i ? hoja.ang[i - 1] : 0, i < NP - 1 ? hoja.ang[i] : 0, 0, 0); }
    // la caja que lo encierra todo, vista desde el sol
    const c = this.camSol; c.position.set(0, 0, 0); c.up.set(0, 1, 0); c.lookAt(-S.x, -S.y, -S.z); c.updateMatrixWorld(); const I = c.matrixWorldInverse.copy(c.matrixWorld).invert(), b = new THREE.Box3(), p = V3(); for (let i = 0; i < NP; i++) for (const q of this.puntas[i]) for (const y of [-14, 14]) b.expandByPoint(hoja.punto(i, q[0], q[1], y, p).applyMatrix4(I)); c.left = b.min.x; c.right = b.max.x; c.bottom = b.min.y; c.top = b.max.y; c.near = -b.max.z - 1; c.far = -b.min.z + 1; c.updateProjectionMatrix();
    u.uSombraM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(I);
  }
  dispose() { this.rt.dispose(); this.u.uSombra.value.dispose(); this.escSol.traverse(o => o.material?.dispose()); }
}
