// suelo.js · La ceniza de Umbra. El mismo suelo se ve de dos maneras: despierto, negro violeta con el sol a ras; dormido, papel blanco con las curvas de nivel a lápiz.
// `uSueno` dice en cuál se está, y la puerta que está de pie enseña siempre la otra. Un programa para el suelo de cerca y el de lejos.
import * as THREE from 'three';
import { N, PASO, LADO, CX, CZ, EA, EB, VIENTO, LADO_L, SOL } from './relieve.js';
import { TESELA, HONDO, TAN_SOL } from './texturas.js';
import { glslSombra } from './sombra.js';

export const LH = 360, CELDA = 3, CUERPOS = 10;   // huellas: tres casillas por metro, en un cuadro de 120 m
const v2 = a => `vec2(${a.map(x => x.toFixed(6)).join(', ')})`;

/** Lo que comparten el suelo, la tinta, el cielo del sueño, el polvo y lo soñado. */
const COMUN = (glsl, k) => /* glsl */`
${glsl}
uniform float uSueno, uTinta, uTecho, uCharco; uniform vec4 uPuertaA, uPuertaB; uniform sampler2D tRelieve, tAlto, tMate, tGrano; uniform vec4 uMapa; uniform vec4 uCuerA[${CUERPOS}], uCuerB[${CUERPOS}]; uniform vec4 uCuerCaja, uMancha;
const vec3 PAPEL = vec3(.90, .875, .86), TINTA = vec3(.0105, .0072, .020);
vec2 enMapa(vec3 p){ vec2 q = p.xz - vec2(${CX.toFixed(2)}, ${CZ.toFixed(2)}); return vec2(dot(q, ${v2(EA)}), dot(q, ${v2(EB)}))*uMapa.z + .5; }
float azar(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
/** 1 si para ver ese punto hay que mirar por el hueco de la puerta. */
float cruza(vec3 p){
  if (uPuertaA.w < .004) return 0.; vec3 o = uCam - uPuertaA.xyz, d = p - uCam; vec2 n = vec2(-uPuertaB.y, uPuertaB.x); float a = dot(d.xz, n), t = -dot(o.xz, n)/(abs(a) < 1e-5 ? 1e-5 : a); if (t <= 0. || t >= 1.) return 0.;
  vec3 h = o + d*t; float u = dot(h.xz, uPuertaB.xy); if (abs(u) > uPuertaB.z || h.y < 0. || h.y > uPuertaB.w) return 0.; return step(azar(floor(vec2(u, h.y)*46.)), uPuertaA.w*1.02);
}
/** Cuánto hay de sueño en un punto: 0, despierto; 1, dormido. */
float mundo(vec3 p){ return mix(uSueno, 1. - uSueno, cruza(p)); }
/** Hasta qué altura llega la tinta en un punto: sube pareja alrededor de donde cayó y, a lo lejos, trepa por el papel. */
float nivel(vec3 p){ float d = length(p.xz - uMancha.xy); return uTinta - max(d - uMancha.z, 0.)*.24 + uMancha.w*max(d - 46., 0.); }
/** Tinta mojada: negra, y de refilón devuelve el cielo que tenga encima. */
vec3 tintada(vec3 N, vec3 V){ float f = pow(clamp(1. - max(dot(N, V), 0.), 0., 1.), 5.), y = max(reflect(-V, N).y, 0.); return TINTA + mix(vec3(.80, .79, .88), vec3(.010, .008, .018), smoothstep(-.08, .10, uTecho - y))*(.025 + .75*f); }
${glslSombra(k)}
/** Lo que tapan el capitán (0 a 5), el gato (6 y 7) y la sonda (8 y 9), con una penumbra que crece con la distancia. */
float capsulas(vec3 p, vec3 L){
  float libre = 1.; for (int i = uCero; i < ${CUERPOS}; i++) {
    vec4 A = uCuerA[i], Q = uCuerB[i]; vec3 ab = Q.xyz - A.xyz, w = p - A.xyz; float b = dot(L, ab), c = dot(ab, ab), q = dot(L, w), e = dot(ab, w), s = clamp((e - b*q)/max(c - b*b, 1e-4), 0., 1.), t = b*s - q, r = mix(A.w, Q.w, s), k = max(t, 0.)*.0105 + .003;
    libre *= 1. - (1. - smoothstep(r - k, r + k, length(w + L*t - ab*s)))*min(1., r*1.2/k)*step(0., t)*step(.001, A.w);
  } return libre;
}
float cuerpos(vec3 p, float pix){ float n = sombraCosas(p, pix); vec2 d = p.xz - uCuerCaja.xy; if (n < .01 || length(d) > uCuerCaja.z) return n; return n*capsulas(p, uSolDir); }
/** La ceniza devuelve la luz hacia donde vino: no se apaga por los bordes y brilla más con el sol a la espalda. */
float ceniza(vec3 N, vec3 V, vec3 L){ float a = max(dot(N, L), 0.), b = max(dot(N, V), .06), c = dot(V, L); return a*mix(1., 1.5/(a + b), .24)*(.55 + .45*smoothstep(-.9, .95, c) + .8*exp((c - 1.)*95.)); }
/** La luz del sueño: viene de todas partes, un poco más tibia por un lado. ve: cuánto cielo ve el punto. */
vec3 luzSueno(vec3 N, float ve){ float a = N.y*.5 + .5, b = max(dot(N, normalize(vec3(-.6, .62, .5))), 0.); return (mix(vec3(.30, .29, .44), vec3(.56, .58, .68), a) + vec3(.62, .52, .38)*b*b)*(.30 + .70*ve); }
vec3 bruma(vec3 c, float d){ return mix(vec3(.93, .905, .93), c, exp(-max(d - 14., 0.)/150.)); }
`;
const VERT = 'varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }';
const FRAG = (glsl, k) => /* glsl */`
varying vec3 vW; uniform vec4 uEsc, uFuerza, uAncho, uNido; uniform sampler2D tPisa, tHuella; uniform vec3 uNegra, uClara;
${COMUN(glsl, k)}
const vec2 SOL0 = ${v2([EB[0] * VIENTO[0] + EB[1] * VIENTO[1], EB[1] * VIENTO[0] - EB[0] * VIENTO[1]])};
/** Una raya de lápiz donde f pasa por un entero: w, lo que cambia f en un píxel. */
float raya(float f, float w, float g){ float d = abs(fract(f + .5) - .5); return (1. - smoothstep(w*(g - .5), w*(g + .7), d))*(1. - smoothstep(.16, .42, w)); }
void main(){
  vec2 uv = enMapa(vW); vec4 R = texture2D(tRelieve, uv); vec4 M = uMapa.w > .5 ? texture2D(tMate, uv) : vec4(.92, .5, 0., 1.); vec3 V = uCam - vW; float d = max(length(V), 1e-3); V /= d; float sue = mundo(vW);
  vec2 q0 = vec2(dot(vW.xz, ${v2(VIENTO)}), dot(vW.xz, ${v2([-VIENTO[1], VIENTO[0]])})), q1 = vec2(q0.x*.966 - q0.y*.259, q0.x*.259 + q0.y*.966), q2 = vec2(q0.x*.94 + q0.y*.342, -q0.x*.342 + q0.y*.94);
  vec4 a = texture2D(tGrano, q0*uEsc.x), b = texture2D(tGrano, q1*uEsc.y + .37), c = texture2D(tGrano, q2*uEsc.z + .61); float ny = inversesqrt(1. + dot(R.xy, R.xy)), cae = 1. - smoothstep(.875, .955, ny);
  vec2 sa = (a.xy - .5)*(2.4*uFuerza.x*(1. - cae*.8)), sb = (b.xy - .5)*(2.4*uFuerza.y), sc = (c.xy - .5)*(2.4*uFuerza.z), b0 = vec2(sb.x*.966 + sb.y*.259, sb.y*.966 - sb.x*.259), c0 = vec2(sc.x*.94 - sc.y*.342, sc.x*.342 + sc.y*.94), s = sa + b0 + c0;
  // pisadas: cada casilla guarda una, y las cuatro de alrededor bastan
  float dentro = 0., tapa = 1.; vec2 hu = vec2(0.);
  if (uMapa.w > .5 && d < 30.) {
    vec2 q = (vW.xz - ${v2([CX - LH / CELDA / 2, CZ - LH / CELDA / 2])})*${CELDA.toFixed(1)} - .5, o = floor(q);
    for (int i = uCero; i < 4; i++) {
      ivec2 k = ivec2(o) + ivec2(i & 1, i >> 1); vec4 P = texelFetch(tPisa, clamp(k, 0, ${LH - 1}), 0); int tipo = int(P.w*255. + .5); if (tipo == 0 || (tipo > 4) != (sue > .5)) continue; if (tipo > 4) tipo -= 4;
      vec2 e = (q + .5 - vec2(k) - P.xy)/${CELDA.toFixed(1)}; float an = P.z*6.2831853, sn = sin(an), co = cos(an); vec2 l = vec2(e.x*co - e.y*sn, e.x*sn + e.y*co); if (max(abs(l.x), abs(l.y)) > .198) continue;
      float esp = tipo == 2 ? -1. : 1.; vec2 w = vec2(l.x*esp, l.y)/.4 + .5; float fig = tipo > 2 ? 1. : 0., lod = clamp(log2(d*.45), 0., 5.); vec4 H = textureLod(tHuella, vec2((w.x + fig)*.5, w.y), lod);
      vec2 g = (H.zw - .5)*vec2(5.*esp, 5.); g = vec2(g.x*co + g.y*sn, -g.x*sn + g.y*co); float h = (H.x - .5)*${HONDO.toFixed(3)}; vec2 ls = vec2(${EB[0].toFixed(5)}*co - ${EB[1].toFixed(5)}*sn, ${EB[0].toFixed(5)}*sn + ${EB[1].toFixed(5)}*co);
      vec4 H1 = textureLod(tHuella, vec2((clamp((l.x + ls.x*.028)*esp/.4 + .5, .01, .99) + fig)*.5, clamp((l.y + ls.y*.028)/.4 + .5, .01, .99)), lod), H2 = textureLod(tHuella, vec2((clamp((l.x + ls.x*.075)*esp/.4 + .5, .01, .99) + fig)*.5, clamp((l.y + ls.y*.075)/.4 + .5, .01, .99)), lod);
      float ho = max(((H1.x - .5)*${HONDO.toFixed(3)} - h)/.028, ((H2.x - .5)*${HONDO.toFixed(3)} - h)/.075), f = max(H.y, clamp(abs(h)*90., 0., 1.)); s *= 1. - H.y*.85; hu += g; dentro = max(dentro, H.y); tapa *= 1. - f*smoothstep(-.04, .06, ho - ${TAN_SOL.toFixed(4)} + dot(R.xy, ${v2(EB)})); }
  }
  s = s.x*${v2(VIENTO)} + s.y*${v2([-VIENTO[1], VIENTO[0]])}; vec3 N = normalize(vec3(-R.x - s.x - hu.x, 1., -R.y - s.y - hu.y)), col = vec3(0.); float pix = min(length(dFdx(vW.xz)) + length(dFdy(vW.xz)), 30.);
  if (sue < .999) {
    // despierto: lo que tapa el relieve, lo que tapa cada onda a la de detrás y lo que tapan las cosas y quien pasa
    float t0 = ${TAN_SOL.toFixed(4)} - dot(R.xy, ${v2(EB)}), wa = .03 + min(pix*uAncho.x, .5), wb = .03 + min(pix*uAncho.y, .5), wc = .03 + min(pix*uAncho.z, .5), sol = smoothstep(R.z, R.w, .012), pb = dot(b0, SOL0), pc = dot(c0, SOL0);
    float mic = smoothstep(-wa, wa*.6, t0 - pb - pc - a.z*a.z*uFuerza.x*(1. - cae))*smoothstep(-wb, wb*.6, t0 - pc - b.z*b.z*uFuerza.y)*smoothstep(-wc, wc*.6, t0 - c.z*c.z*uFuerza.z)*tapa;
    float tono = (a.w - .5)*.75*uFuerza.x + (b.w - .5)*.42 + (c.w - .5)*.28 + (M.g - .5)*1.3, k = clamp(.40 + tono - cae*.12 - dentro*.14, 0., 1.); vec3 alb = mix(uNegra, uClara, k*k*(3. - 2.*k));
    vec3 E = vec3(0.); if (sol*mic > .001) { float cu = uMapa.w > .5 ? cuerpos(vW + vec3(0., .008, 0.), pix) : 1.; E += uSolColor*(sol*mic*cu*ceniza(N, V, uSolDir)); 
      if (d < 34.) {   // granos de vidrio: uno de cada muchos hace de espejo, y solo un momento
        float e = exp2(floor(log2(max(d, 1.)*.8 + .5))); vec2 ce = floor(q0*(150./e)); float g = azar(ce*.0173 + 3.1); if (g > .90) { vec3 r = vec3(azar(ce*.031), azar(ce*.047 + 9.), azar(ce*.029 + 5.)) - .5, n = normalize(vec3(0., 1., 0.) + r*vec3(1.5, .4, 1.5)); vec2 en = fract(q0*(150./e)) - .5; col += uSolColor*vec3(1., .93, 1.05)*(smoothstep(.985, .9995, dot(n, normalize(V + uSolDir)))*exp(-dot(en, en)*14.)*2.6*sol*tapa*cu*(1. - smoothstep(20., 34., d))); } } }
    float ve = M.r*M.r; vec3 cielo = mix(uAmbSuelo, uAmbCielo, N.y*.5 + .5), brilla = col; E += cielo*(.25 + .75*ve)*(1. - M.b*.7) + uSolColor*(.0105*(1. - ve*.4)); E += luzViva(vW, N) + linterna(vW, N); if (uNido.w > .001) { vec3 l = uNido.xyz - vW; float q = dot(l, l); E += vec3(1., .62, .17)*(uNido.w*max(dot(N, l), 0.)/(sqrt(q)*(q + .06))); } col = alb*E + brilla;
  }
  if (sue > .001) {
    // dormido: papel, curvas de nivel cada cuarto de metro y rayado en los hoyos
    float h = texture2D(tAlto, uv).r, gr = (a.w - .5)*.5 + (b.w - .5)*.5, grano = clamp(.62 + gr*1.9, 0., 1.), ve = M.r*M.r; vec3 Nd = normalize(vec3(-R.x - s.x*.55 - hu.x*.8, 1., -R.y - s.y*.55 - hu.y*.8)), E = luzSueno(Nd, ve)*(1. - M.b*.62);
    float cu = length(vW.xz - uCuerCaja.xy); E *= 1. - .34*exp(-cu*cu*7.); float f = h*4. + (c.w - .5)*.22, w = fwidth(f), li = raya(f, w, .9)*.62, f5 = f*.2, l5 = raya(f5, w*.2, 1.5)*.9; float lapiz = max(li, l5)*mix(1., grano, .75);
    float ho = (1. - smoothstep(.50, .80, ve))*(uMapa.w > .5 ? 1. : 0.), hx = dot(vW.xz, vec2(.83, .55))*9. + (c.w - .5)*2.4, hw = fwidth(hx); lapiz = max(lapiz, (1. - smoothstep(.10, .30, abs(fract(hx) - .5)))*ho*.36*grano*(1. - smoothstep(.25, .8, hw))); lapiz *= exp(-d*.010);
    vec3 pap = PAPEL*(1. + gr*.05 - dentro*.05); col = mix(col, bruma(pap*E*mix(vec3(1.), vec3(.22, .20, .28), lapiz) + pap*luzViva(vW, Nd)*.8, d), sue);
  }
  if (uCharco > .01 && uMapa.w > .5) { float q = length(vW.xz - uMancha.xy)*(1. + (c.w - .5)*.55) + (b.w - .5)*.5 + (a.w - .5)*.22, w = 1. - smoothstep(uCharco - .10 - .04*uCharco, uCharco + .03, q); col = mix(col, tintada(normalize(vec3(0., 1., 0.) + (N - vec3(0., 1., 0.))*.35), V), w); }
  if (uTinta > -50.) { float lj = smoothstep(40., 160., d), m = vW.y - nivel(vW) - .015 - (b.w - .5)*(.05 + 5.*lj) - (c.w - .5)*(.05 + 9.*lj); col = mix(tintada(normalize(vec3(0., 1., 0.) + (N - vec3(0., 1., 0.))*.12), V), col, smoothstep(.0, .05 + lj*2., m)); }
  gl_FragColor = vec4(min(max(col, 0.), 48.), 1.);
}`;

/** Prepara los uniform que comparten todos y los materiales del suelo. */
export function crearSuelo(S, { cerca, lejos, grano, huella, pisa, sombra, kSombra = 1 }) {
  const u = value => ({ value }), U = S.uniformes, c = h => new THREE.Vector3(...S.lineal(h)), cuer = () => u(Array.from({ length: CUERPOS }, () => new THREE.Vector4(0, -90, 0, 0)));
  const comun = { ...U, tMate: u(cerca.mate), tGrano: u(grano), tSombra: u(sombra), uSueno: u(0), uTinta: u(-99), uTecho: u(-9), uPuertaA: u(new THREE.Vector4()), uPuertaB: u(new THREE.Vector4(1, 0, 0.5, 2.1)), uCuerA: cuer(), uCuerB: cuer(), uCuerCaja: u(new THREE.Vector4(0, 0, -1, 0)), uMancha: u(new THREE.Vector4(0, 0, 0, 0)), uCharco: u(0), uNido: u(new THREE.Vector4(0, 0, 0, 0)) };
  const deCerca = { tRelieve: u(cerca.relieve), tAlto: u(cerca.alto), uMapa: u(new THREE.Vector4(CX, CZ, 1 / LADO, 1)) }, deLejos = { tRelieve: u(lejos.relieve), tAlto: u(lejos.alto), uMapa: u(new THREE.Vector4(CX, CZ, 1 / LADO_L, 0)) };
  const GL = COMUN(S.glsl, kSombra), mat = (vs, fs, mas = {}, op = {}) => { const m = new THREE.ShaderMaterial({ vertexShader: vs.replace('//COMUN', GL), fragmentShader: fs.replace('//COMUN', GL), uniforms: { ...comun, ...deCerca, ...mas }, toneMapped: false, ...op }); return m; };
  const f = FRAG(S.glsl, kSombra), e = 1 / TESELA, colores = { uNegra: u(c('#1b1626')), uClara: u(c('#7d7394')), tPisa: u(pisa), tHuella: u(huella) }, op = { blending: THREE.NoBlending };
  const suelo = mat(VERT, f, { ...colores, uEsc: u(new THREE.Vector4(e, e * 0.23, e * 0.057, 0)), uFuerza: u(new THREE.Vector4(1, 0.55, 0.30, 0)), uAncho: u(new THREE.Vector4(1.0, 0.24, 0.05, 0)) }, op), fuera = mat(VERT, f, { ...colores, ...deLejos, uEsc: u(new THREE.Vector4(e * 0.23, e * 0.035, e * 0.0047, 0)), uFuerza: u(new THREE.Vector4(0.42, 0.42, 0.40, 0)), uAncho: u(new THREE.Vector4(0.24, 0.035, 0.005, 0)) }, op);
  return { suelo, fuera, comun, mat, GL };
}
/** Mezcla normal que no toca el alfa del lienzo. */
export const VELADA = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
export const ADITIVA = { ...VELADA, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };
export const PASO_S = PASO, LADO_N = N, SOLV = SOL;
