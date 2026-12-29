// vista.js · Cómo se ve la hoja: papel que deja pasar la luz, la sombra de lo que hay por la otra cara, el cielo de tinta y el de día.
// Todo se calcula en las medidas de la hoja y no en las del mundo: el sol está siempre del lado del derecho, y dar la vuelta a la hoja no cambia ninguna luz, solo quién la mira.
import * as THREE from 'three';
import { NP, PLIEGUES, TROZOS, SEN, COS, LARGO, ANCHO, GRUESO } from './hoja.js';
import { RAYAS } from './trazos.js';
import { ANCHOS } from './suelo.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), f = x => { const s = (+x).toFixed(5); return s.includes('.') ? s : s + '.'; };
/** Hacia el sol, en las medidas de la hoja: por debajo del reverso y al fondo. */
export const SOL = V3(0.24, -0.70, -0.67).normalize();

export const PAPEL = /* glsl */`
uniform mat4 uPanel[${NP}]; uniform vec3 uSolR, uSolC, uTras, uNoche, uDia, uOrilla; uniform highp sampler2DShadow uSombra; uniform mat4 uSombraM; uniform float uSombraT; uniform int uMiras; uniform sampler2D uPapel;
/** Cuánto sol llega a un punto de la hoja (0..1): unas cuantas miradas a la sombra (uMiras por lado), que pesan menos cuanto más lejos. */
float sol(vec3 r){
  vec3 p = (uSombraM*vec4(r, 1.)).xyz; float s = 0., t = 0., m = float(uMiras - 1)*.5, en = step(0., p.x)*step(p.x, 1.)*step(0., p.y)*step(p.y, 1.);
  for (int i = uCero; i < uMiras*uMiras; i++) { vec2 o = vec2(float(i % uMiras), float(i / uMiras)) - m, w = m + 1. - abs(o); float k = w.x*w.y; s += k*textureLod(uSombra, vec3(p.xy + o*uSombraT*2., p.z), 0.); t += k; } return mix(1., s/t, en);
}
/** Lo que alumbra el cielo a una cara: de noche por el reverso, de día por el derecho. */
vec3 cielo(vec3 n){ float k = clamp(n.y*.5 + .5, 0., 1.); return mix(uDia, uNoche, k*k*(3. - 2.*k)); }
/** El aire: lo lejano se va al color del horizonte. */
vec3 aire(vec3 c, float d, float lado){ return mix(uOrilla*mix(2.2, 1., lado), c, exp(-max(d - 40., 0.)*.0009)); }
/** El sol visto a través del papel: se adivina dónde está, y el sitio anda con quien mira. */
float trasluz(vec3 d){ float k = max(dot(d, uSolR), 0.), k2 = k*k; return .50 + .30*k + k2*(.30 + 1.7*k2*k2*k2*k2); }
`;

// ——— el suelo ———
const S_VERT = /* glsl */`
attribute vec4 aNor, aDat;
uniform mat4 uPanel[${NP}]; uniform vec4 uDobla[${NP}], uAncho[${NP}]; uniform vec4 uRaya[${PLIEGUES.length}]; uniform vec3 uReb[${NP * 2}];
varying vec3 vL, vR, vW, vN; varying vec2 vD; flat varying vec3 vNa, vNb, vRa, vRb, vTx, vTs; flat varying vec2 vDob, vAnc; flat varying float vLado, vTipo;
void main(){
  int i = int(aDat.x + .5), j = int(aDat.z + .5); float lado = aDat.y - 1.; mat4 M = uPanel[i]; vec3 n = aNor.xyz, N = mat3(M)*n, Y = mat3(M)[1], p = position;
  // en un pliegue, los dos papeles comparten arista: el grueso se reparte por la bisectriz
  vec3 e = N; if (j != i) { vec3 K = Y + mat3(uPanel[j])[1]; e = lado*K/max(dot(K, Y), .35); }
  vec3 r = (M*vec4(p, 1.)).xyz + e*(abs(lado)*${f(GRUESO)}); vR = r; vL = vec3(p.x, p.y, -p.z); vN = N; vec4 w = modelMatrix*vec4(r, 1.); vW = w.xyz; vTx = mat3(M)[0]; vTs = -mat3(M)[2];
  int a = max(i - 1, 0), b = min(i, ${PLIEGUES.length - 1}); vec4 A = uRaya[a], B = uRaya[b]; vD = vec2(i > 0 ? (vL.z - A.x - A.y*vL.x)*A.z : 1e3, i < ${NP - 1} ? (B.x + B.y*vL.x - vL.z)*B.z : 1e3);
  int c = max(i - 1, 0), d = min(i + 1, ${NP - 1}), q = lado < 0. ? 1 : 0; vNa = mat3(uPanel[c])[1]*lado; vNb = mat3(uPanel[d])[1]*lado; vRa = uReb[c*2 + q]; vRb = uReb[d*2 + q]; vDob = uDobla[i].xy*lado; vAnc = uAncho[i].xy; vLado = lado; vTipo = aDat.w;
  gl_Position = projectionMatrix*viewMatrix*w;
}`;
const S_FRAG = g => /* glsl */`
varying vec3 vL, vR, vW, vN; varying vec2 vD; flat varying vec3 vNa, vNb, vRa, vRb, vTx, vTs; flat varying vec2 vDob, vAnc; flat varying float vLado, vTipo;
uniform mat3 uAlMundo, uAHoja; uniform sampler2D uDibujo, uAguada;
${g}
${PAPEL}
${RAYAS}
/** Qué parte del cielo le tapa el trozo de al lado, doblado un ángulo a, de ancho l y a distancia d. */
float tapa(float a, float l, float d){ float g = atan(l*sin(max(a, 0.)), max(d, 0.) + l*cos(a)); return .5 - .5*cos(max(g, 0.)); }
void main(){
  vec3 N = normalize(vN), pap = vec3(.862, .791, .645); vec2 x = vL.xz; float dA = max(vD.x, 0.), dB = max(vD.y, 0.), plano = abs(vLado), dist = distance(vW, uCam), rev = vLado < 0. ? 0. : 1.; vec3 mira = uAHoja*((vW - uCam)/max(dist, .01));
  // el pliegue es romo: a un palmo, el papel ya ha empezado a girar
  float hA = step(.02, abs(vDob.x)), hB = step(.02, abs(vDob.y)), kA = plano*(1. - smoothstep(0., .16, dA)), kB = plano*(1. - smoothstep(0., .16, dB)); N = normalize(N + vNa*kA*.95 + vNb*kB*.95);
  // las marcas de haber estado doblada en cuarenta: cada panel quedó algo combado
  vec2 uv = vec2(dot(x, vec2(${f(SEN / LARGO)}, ${f(COS / LARGO)})), dot(x, vec2(${f(-COS / ANCHO)}, ${f(SEN / ANCHO)}))), q = uv*vec2(8., 5.), en = step(vec2(.04), min(uv, 1. - uv)*vec2(8., 5.)), ce = fract(q) - .5, r = (fract(q + .5) - .5)*vec2(${f(LARGO / 8)}, ${f(ANCHO / 5)}), alt = 1. - 2.*mod(floor(q + .5), 2.); vec2 m = exp(-r*r*46.)*en, m2 = exp(-abs(r)*1.5)*en;
  vec4 t = texture2D(uPapel, x*.31), t2 = texture2D(uPapel, x*.043 + .3), t3 = texture2D(uPapel, x*1.7); float cerca = exp(-dist*.06);
  vec2 gr = (t.gb - .5)*.12 + (t3.gb - .5)*.26*cerca + vec2(${f(SEN)}, ${f(COS)})*(alt.x*(ce.x*.05 + m2.x*sign(r.x)*.05) + m.x*r.x*2.2) + vec2(${f(-COS)}, ${f(SEN)})*(alt.y*(ce.y*.05 + m2.y*sign(r.y)*.05) + m.y*r.y*2.2);
  N = normalize(N + (vTx*gr.x + vTs*gr.y)*plano);
  vec2 ab = uv*vec2(${f(LARGO)}, ${f(ANCHO)}), da = fwidth(ab); float ver = (.5 - .5*cos(ab.y*${f(Math.PI * 2 / 0.062)}))*(1. - smoothstep(.012, .034, da.y)), co = abs(fract(ab.x/1.25) - .5)*1.25, cor = clamp(1. - co/max(.016, da.x), 0., 1.)*min(1., .016/max(da.x, .001))*(1. - smoothstep(.05, .5, da.x)), fib = smoothstep(.70, .95, t3.r)*cerca;
  float roce = max(max(m.x, m.y)*.8, max(kA*hA, kB*hB))*(.35 + 1.1*t3.a), fino = vTipo > 1.5 ? 1. : 0., pulpa = t.a*.56 + t3.a*.22 + t2.a*.14 + (ver - .5)*.055*(1. - fino) + cor*.24 - fib*.35;
  // el dibujo: rayas nítidas de cerca y su mancha de lejos
  vec3 ry = raya(uv, vLado); vec2 px = uv*vec2(2048., ${f(2048 * ANCHO / LARGO)}); float lejos = smoothstep(1.3, 3.4, max(length(dFdx(px)), length(dFdy(px)))); vec4 db = texture2D(uDibujo, uv), dl = texture2D(uDibujo, uv, 1.6);
  float ya = ry.z < 0. ? hecho(uv, vLado) : ry.z;
  float grano = smoothstep(.10, .62, t3.r*.75 + t.r*.35 + ry.x*.12), den = mix(ry.x*ry.y*mix(1., grano, .75*rev*(1. - lejos*.6)), clamp((vLado < 0. ? db.g : db.r)*1.15, 0., 1.)*ya, lejos)*plano*(1. - roce*.35);
  vec3 tinta = mix(vec3(.085, .040, .300), vec3(.135, .125, .165), rev), agua = texture2D(uAguada, uv).rgb, aguaT = texture2D(uAguada, uv, 2.2).rgb;
  vec3 alb = pap*(.90 + .16*t.r + .06*(t2.r - .5) + (ver - .5)*.035 - cor*.05); alb *= mix(agua, vec3(1.), rev); alb = mix(alb, pap*1.08, roce*.5); alb = mix(alb, tinta, den*.94);
  // el sol: de frente si da en esta cara; si da en la otra, lo que se cuela por el papel, con el dibujo de aquel lado al trasluz
  float c = dot(N, uSolR), s = sol(vR + uSolR*.5); vec3 pasa = uTras*mix(vec3(1.), aguaT, .92*rev)*(1. - (vLado < 0. ? dl.r : dl.g)*vec3(.42, .50, .22))*(1. - den*vec3(.80, .81, .77))*(.30 + 1.30*pulpa + roce*.55)*(1. - db.b*.30)*mix(vec3(1.), vec3(2.5, 2.9, 3.5), fino)*trasluz(mira);
  vec3 col = uSolC*(c > 0. ? alb*c*s : pasa*(-c)*mix(.24, 1., s));   // lo que hace sombra también es papel: algo deja pasar
  // el cielo, menos lo que tapa el papel de al lado; a cambio, llega la luz que ese papel tenga
  float oA = tapa(vDob.x, vAnc.x, dA)*plano, oB = tapa(vDob.y, vAnc.y, dB)*plano, abre = max(1. - oA - oB, .02); col += alb*(cielo(N)*abre + vRa*oA + vRb*oB);
  vec3 Nw = normalize(uAlMundo*N); col += alb*(luzViva(vW, Nw) + linterna(vW, Nw));
  if (vTipo > .5 && vTipo < 1.5) col = col*.7 + uTras*.18*rev;
  gl_FragColor = vec4(min(max(aire(col, dist, rev), 0.), 48.), 1.);
}`;
const SOMBRA_VERT = /* glsl */`attribute vec4 aDat; uniform mat4 uPanel[${NP}]; void main(){ gl_Position = projectionMatrix*viewMatrix*(uPanel[int(aDat.x + .5)]*vec4(position, 1.)); }`;
const SOMBRA_FRAG = 'void main(){ gl_FragColor = vec4(1.); }';

// ——— el cielo ———
const C_VERT = /* glsl */`varying vec3 vV; uniform mat3 uAHoja; uniform vec3 uCam; void main(){ vec4 w = vec4(position*3000. + uCam, 1.); vV = uAHoja*position; gl_Position = projectionMatrix*viewMatrix*w; gl_Position.z = gl_Position.w*.99999; }`;
const C_FRAG = /* glsl */`varying vec3 vV; uniform vec3 uSolR, uOrilla, uFija; uniform sampler2D uPapel; uniform float uTiempo;
vec2 azar(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz)*q.zy); }
/** Una capa de estrellas pinchadas con alfiler: redondas y del tamaño justo para que no tiemblen. */
float pinchos(vec2 p, float cuantas){ vec2 c = floor(p), f = fract(p) - .5, h = azar(c), h2 = azar(c + 31.7); float px = max(length(dFdx(p)), length(dFdy(p))), r = .010 + .034*pow(h2.x, 7.), R = max(r, px*.62); return step(cuantas, h.x)*smoothstep(R + px*.6, max(R - px*.6, 0.), length(f - (vec2(h.y, h2.y) - .5)*.72))*min(1., (r*r)/(R*R)*2.6)*(.5 + 2.*h2.x); }
void main(){
  vec3 d = normalize(vV); float y = d.y, a = abs(y); vec2 p = d.xz/(a + .32);
  float n1 = texture2D(uPapel, p*.11 + vec2(uTiempo*.0004, 0.)).a, n2 = texture2D(uPapel, p*.27 + n1*.09 + .37).a, n3 = texture2D(uPapel, p*.9 + .11).a, gr = texture2D(uPapel, p*5.).r, w = n1*.55 + n2*.3 + n3*.15;
  // la noche: tinta aguada, con el cerco más oscuro que deja al secarse
  float ag = smoothstep(.40, .62, w), cer = exp(-pow(abs(w - .515)*26., 2.)); vec3 no = mix(vec3(.026, .018, .078), vec3(.009, .006, .030), ag); no *= 1. - cer*.42; no += vec3(.046, .023, .105)*(1. - ag)*exp(-a*2.2); no *= .82 + .36*gr;
  no += uOrilla*(exp(-a*13.) + .35*exp(-a*4.)); no += vec3(1., .94, .84)*(pinchos(p*17., .86) + .6*pinchos(p.yx*31. + 7., .90))*smoothstep(.02, .22, a)*1.5;
  float fi = clamp(dot(d, uFija), 0., 1.), an = max(length(dFdx(d)), length(dFdy(d))); no += vec3(1.9, 1.25, .62)*(smoothstep(.0030 + an, .0016, sqrt(max(2. - 2.*fi, 0.)))*2.4 + pow(fi, 6000.)*.16);
  // el día: acuarela sobre el mismo papel
  float s = clamp(dot(d, uSolR), 0., 1.), ve = smoothstep(.505, .575, w)*(.55 + .45*n3), al = clamp(a*1.35 + (w - .5)*.5, 0., 1.); vec3 di = mix(mix(vec3(.80, .50, .27), vec3(.52, .36, .50), smoothstep(0., .42, al)), vec3(.150, .180, .470), smoothstep(.30, 1., al)); di = mix(di, vec3(.80, .73, .62), ve*.62*(1. - .4*al)); di *= 1. - exp(-pow(abs(w - .505)*38., 2.))*.20; di *= .88 + .24*gr;
  di += vec3(.80, .55, .27)*(pow(s, 9.)*.34 + pow(s, 60.)*.8); float dis = smoothstep(.99915, .9993, s); di = mix(di, vec3(24., 19., 12.), dis);
  float k = smoothstep(-.035, .03, y + (w - .5)*.13); gl_FragColor = vec4(min(max(mix(di, no, k), 0.), 48.), 1.);
}`;

// ——— la hoja que cruza la vista al pasar página ———
const G_VERT = 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 0., 1.); }';
const G_FRAG = /* glsl */`varying vec2 vP; uniform float uPagina; uniform sampler2D uPapel; uniform vec3 uTras; uniform vec2 uLienzo;
void main(){
  float a = uLienzo.x/uLienzo.y; vec2 p = vec2(vP.x*a, vP.y); float o = .10*sin(p.y*1.7 + 1.) + p.y*.16, e1 = mix(a + .5, -a - .5, clamp(uPagina, 0., 1.)) + o, e2 = mix(a + .5, -a - .5, clamp(uPagina - 1., 0., 1.)) + o + (uPagina > 1. ? 0. : 9.);
  float d1 = p.x - e1, d2 = e2 - p.x, d = min(d1, d2), px = fwidth(p.x)*1.2, tapa = smoothstep(-px, px, d); vec4 t = texture2D(uPapel, p*.42), t2 = texture2D(uPapel, p*2.1); float comba = exp(-max(d, 0.)*3.2); vec3 c = uTras*(.62 + .5*t.a + .18*t2.a)*(.66 + .55*comba)*vec3(1., .97, .93); c *= 1. - .3*smoothstep(.10, 0., abs(d - .05));
  gl_FragColor = vec4(mix(vec3(.004, .003, .010), c, tapa), max(tapa, .55*exp(min(d, 0.)*5.)));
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
  constructor(S, hoja, mundo, { lado = 2048, miras = 2 } = {}) {
    this.S = S; this.hoja = hoja; this.mundo = mundo; const u = value => ({ value }), n = PLIEGUES.length; this.sucia = true; this.echada = false; this.turno = 0; this.cada = 1; this.v = -1; this.lado = lado; this.puntas = TROZOS;
    this.u = { ...S.uniformes, uPanel: u(hoja.M), uSolR: u(SOL.clone()), uSolC: u(V3(0.98, 0.83, 0.62)), uTras: u(V3(1.02, 0.60, 0.225)), uNoche: u(V3(0.080, 0.058, 0.178)), uDia: u(V3(0.155, 0.16, 0.215)), uOrilla: u(V3(0.17, 0.088, 0.062)), uFija: u(V3(-0.8, 0.1, 0.62).normalize()), uPapel: u(texturaPapel(S)), uDibujo: u(unPixel(0, 0, 0)), uAguada: u(unPixel(255, 255, 255)), uRayas: u(unPixel(0, 0, 0)), uPuntos: u(unPixel(0, 0, 0)), uCeldas: u(unPixel(0, 0, 0)), uAvance: u(unPixel(0, 0, 0)), uRayasT: u(V3(1, 1, 1)), uSombra: u(null), uSombraM: u(new THREE.Matrix4()), uSombraT: u(1 / lado), uMiras: u(miras), uAlMundo: u(new THREE.Matrix3()), uAHoja: u(new THREE.Matrix3()),
      uDobla: u(Array.from({ length: NP }, () => new THREE.Vector4())), uAncho: u(Array.from({ length: NP }, (_, i) => new THREE.Vector4(ANCHOS[Math.max(0, i - 1)], ANCHOS[Math.min(NP - 1, i + 1)], 0, 0))), uRaya: u(PLIEGUES.map(l => new THREE.Vector4(l.s, l.t, 1 / Math.hypot(1, l.t), 0))), uReb: u(Array.from({ length: NP * 2 }, () => V3())) }; void n;
    const dt = new THREE.DepthTexture(lado, lado, THREE.UnsignedIntType); dt.compareFunction = THREE.LessEqualCompare; dt.magFilter = dt.minFilter = THREE.LinearFilter; this.rt = new THREE.WebGLRenderTarget(lado, lado, { depthTexture: dt, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.u.uSombra.value = dt;
    this.camSol = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.escSol = new THREE.Scene(); this.escSol.matrixWorldAutoUpdate = true; this.luz = null;
  }
  material(vert, frag, extra = {}, uniforms = {}) { return new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: { ...this.u, ...uniforms }, toneMapped: false, blending: THREE.NoBlending, ...extra }); }
  suelo(geo) { const m = new THREE.Mesh(geo, this.material(S_VERT, S_FRAG(this.S.glsl))); m.frustumCulled = false; this.sombrea(geo); return m; }
  /** Apunta una geometría para la sombra. `vert` ha de poner cada vértice en las medidas de la hoja doblada. */
  sombrea(geo, vert = SOMBRA_VERT, uniforms = {}) { const m = new THREE.Mesh(geo, this.material(vert, SOMBRA_FRAG, { colorWrite: false, side: THREE.DoubleSide }, uniforms)); m.frustumCulled = false; this.escSol.add(m); return m; }
  cielo() { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), this.material(C_VERT, C_FRAG, { side: THREE.BackSide, depthWrite: false, depthTest: false })); m.onBeforeRender = r => this.antes(r); return m; }
  /** La hoja que cruza la vista. `pon(k)`: 0 fuera, 1 lo tapa todo, 2 fuera por el otro lado. */
  pagina() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const u = { uPagina: { value: 0 }, uLienzo: { value: new THREE.Vector2(16, 9) } }, m = new THREE.Mesh(g, this.material(G_VERT, G_FRAG, { transparent: true, depthTest: false, depthWrite: false, blending: THREE.NormalBlending }, u)); m.frustumCulled = false; m.renderOrder = 900; m.onBeforeRender = r => r.getDrawingBufferSize(u.uLienzo.value); m.visible = false; return { m, pon: k => { u.uPagina.value = k; m.visible = k > 0 && k < 2; } }; }
  /** Justo antes de pintar: si algo se ha movido, se vuelve a echar la sombra. */
  antes(r) { this.alPintar?.(r); if (!this.sucia || (this.echada && ++this.turno % this.cada)) return; this.sucia = false; this.echada = true; this.turno = 0; const de = r.getRenderTarget(), ac = r.autoClear; r.setRenderTarget(this.rt); r.autoClear = true; r.render(this.escSol, this.camSol); r.autoClear = ac; r.setRenderTarget(de); }
  /** Al día con los dobleces y con la vuelta que tenga el mundo. */
  actualiza() {
    const { u, hoja, mundo } = this; mundo.updateWorldMatrix(true, false); u.uAlMundo.value.setFromMatrix4(mundo.matrixWorld); u.uAHoja.value.copy(u.uAlMundo.value).transpose(); if (this.v === hoja.v) return; this.v = hoja.v; this.sucia = true;
    const S = SOL, n = V3(), so = u.uSolC.value, tr = u.uTras.value, A = [0.862, 0.791, 0.645]; for (let i = 0; i < NP; i++) { n.setFromMatrixColumn(hoja.M[i], 1); const c = n.dot(S); for (const l of [1, -1]) { const k = c * l, q = u.uReb.value[i * 2 + (l < 0 ? 1 : 0)], ny = n.y * l, am = Math.min(1, Math.max(0, ny * 0.5 + 0.5)); ['x', 'y', 'z'].forEach((e, j) => { q[e] = so[e] * (k > 0 ? A[j] * k : tr[e] * -k) + A[j] * (u.uDia.value[e] * (1 - am) + u.uNoche.value[e] * am) * 0.7; }); } u.uDobla.value[i].set(i ? hoja.ang[i - 1] : 0, i < NP - 1 ? hoja.ang[i] : 0, 0, 0); }
    // la caja que lo encierra todo, vista desde el sol
    const c = this.camSol; c.position.set(0, 0, 0); c.up.set(0, 1, 0); c.lookAt(-S.x, -S.y, -S.z); c.updateMatrixWorld(); const I = c.matrixWorldInverse.copy(c.matrixWorld).invert(), b = new THREE.Box3(), p = V3(); for (let i = 0; i < NP; i++) for (const q of this.puntas[i]) for (const y of [-14, 14]) b.expandByPoint(hoja.punto(i, q[0], q[1], y, p).applyMatrix4(I)); c.left = b.min.x; c.right = b.max.x; c.bottom = b.min.y; c.top = b.max.y; c.near = -b.max.z - 1; c.far = -b.min.z + 1; c.updateProjectionMatrix();
    u.uSombraM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(I);
  }
  dispose() { this.rt.dispose(); this.u.uSombra.value.dispose(); this.escSol.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); }
}
