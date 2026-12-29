// suelo.js · Cómo se ve el cometa: costra negra, polvo y hielo azul que se enciende por dentro cuando le da el sol. Un solo programa para el suelo, las rocas y las velas de hielo.
// El sol da la vuelta entera: cada punto sabe a qué hora le sale y a qué hora se le pone (forma.js), y con eso las sombras del relieve son exactas siempre.
import * as THREE from 'three';
import { CENTRO } from './forma.js';

export const CUERPOS = 12, SOL_R = 1.25 * Math.PI / 180;
/** Lo que comparten todos los dibujos del cometa. */
export const COMUN = glsl => /* glsl */`
#define PEN ${SOL_R.toFixed(5)}
${glsl}
uniform samplerCube tForma, tDia; uniform sampler2D tCostra; uniform vec3 uCentro; uniform vec2 uFase; uniform vec4 uCuerA[${CUERPOS}], uCuerB[${CUERPOS}]; uniform vec4 uCuerCaja; uniform vec4 uAro; uniform vec3 uComa;
/** Cuánto sol llega a un punto del suelo; y: lo mismo con el borde muy blando, para la luz que se cuela por dentro del hielo; z: la escarcha, que crece de noche y se va con el primer sol. */
vec3 solDe(vec4 D){ float h = atan(D.x*uFase.y - D.y*uFase.x, dot(D.xy, uFase)), q = D.z - abs(h); return vec3(smoothstep(-PEN, PEN*1.4, q), smoothstep(-.30, .12, q), h < 0. ? 1. - smoothstep(-.02, .26, h + D.z) : smoothstep(.12, .9, h - D.z)); }
float capsulas(vec3 p, vec3 L){
  float libre = 1.; for (int i = uCero; i < ${CUERPOS}; i++) {
    vec4 A = uCuerA[i], Q = uCuerB[i]; if (A.w <= 0.) continue; vec3 ab = Q.xyz - A.xyz, w = p - A.xyz; float b = dot(L, ab), c = dot(ab, ab), q = dot(L, w), e = dot(ab, w), s = clamp((e - b*q)/max(c - b*b, 1e-4), 0., 1.), t = b*s - q;
    if (t > 0.) { float r = mix(A.w, Q.w, s), k = t*.0218 + .004; libre *= 1. - (1. - smoothstep(r - k, r + k, length(w + L*t - ab*s)))*min(1., r*1.2/k); }
  } return libre;
}
float cuerpos(vec3 p){ vec3 v = p - uCuerCaja.xyz; float t = dot(v, uSolDir); vec3 q = v - uSolDir*t; return t > uCuerCaja.w || dot(q, q) > uCuerCaja.w*uCuerCaja.w ? 1. : capsulas(p, uSolDir); }
float polvo(vec3 N, vec3 V, vec3 L){ float a = max(dot(N, L), 0.), b = max(dot(N, V), .06), c = dot(V, L); return a*mix(1., 1.9/(a + b), .5)*(.5 + .5*smoothstep(-.9, .95, c) + .7*exp((c - 1.)*90.)); }
`;
const VERT = 'attribute vec4 aN; varying vec3 vW; varying vec4 vN; void main(){ vW = position; vN = aN; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }';
const FRAG = glsl => /* glsl */`
varying vec3 vW; varying vec4 vN; uniform vec3 uCostraA, uCostraB, uPolvoC, uHieloA, uHieloB, uEscar; uniform float uQuieto; uniform vec4 uCharca, uCharcaU;
${COMUN(glsl)}
vec4 lado(vec2 u, vec2 a, vec2 b, float w){ return w < .015 ? vec4(0.) : textureGrad(tCostra, u, a, b)*w; }
void main(){
  vec3 V = uCam - vW; float d = max(length(V), 1e-3); V /= d; vec3 pb = vW - uCentro, dir = normalize(pb); vec4 F = textureCube(tForma, dir), D = textureCube(tDia, dir); bool pieza = vN.w > .5; vec3 N0 = pieza ? normalize(vN.xyz) : normalize(F.xyz);
  vec3 w = N0*N0; w *= w*w; w /= w.x + w.y + w.z; vec3 dx = dFdx(vW), dy = dFdy(vW);
  // el dibujo, a tres tamaños y por las tres caras
  vec3 rel = vec3(0.); float tono = 0., alto = 0., e = .052, f = pieza ? 1.4 : .75;
  for (int i = uCero; i < 3; i++) {
    float k = i == 0 ? .19 : i == 1 ? .71 : .047, g = i == 0 ? f : i == 1 ? f*.9*(1. - smoothstep(9., 34., d)) : (pieza ? 0. : .85); if (g < .01) continue; vec3 o = float(i)*vec3(.37, .11, .73), q = vW*k + o, a = dx*k, b = dy*k; vec4 x = lado(q.zy, a.zy, b.zy, w.x), y = lado(q.xz, a.xz, b.xz, w.y), z = lado(q.xy, a.xy, b.xy, w.z);
    vec3 c = .5*step(.015, w)*w; rel += (vec3(0., x.y - c.x, x.x - c.x) + vec3(y.x - c.y, 0., y.y - c.y) + vec3(z.x - c.z, z.y - c.z, 0.))*(3.*g); float t = x.w + y.w + z.w; tono += (t - .4)*(i == 2 ? .55 : i == 0 ? .7 : .45*g); alto += (x.z + y.z + z.z - .5)*(i == 0 ? .7 : .3); }
  float tipo = pieza ? vN.w - 2. : F.w, pol = clamp(-tipo, 0., 1.), hi = clamp(tipo, 0., 1.); float arr = dot(N0, dir), k = clamp(.42 + tono*.9, 0., 1.);
  // el hielo asoma en las grietas y en lo empinado; el polvo, en lo llano
  float grieta = smoothstep(.58, .92, tono + .45); if (!pieza) { float em = smoothstep(.80, .56, arr)*(1. - pol); hi = max(hi, em*smoothstep(-.10, .30, tono + em*.12)); hi = max(hi*(.35 + .65*smoothstep(-.25, .12, tono)), grieta*(1. - pol*.8)); } else hi = vN.w > 2.5 ? 1. : max(hi, grieta*.8);
  pol *= smoothstep(-.35, .25, .4 - alto*1.1 - grieta*.8); vec3 N = normalize(N0 - rel*mix(1., .25, max(pol, hi*.6))*.55);
  float espejo = 0.; if (!pieza) { vec3 q = vW - uCharca.xyz; float r = length(q - uCharcaU.xyz*dot(q, uCharcaU.xyz)); espejo = (1. - smoothstep(uCharca.w - 1.2, uCharca.w, r + tono*1.5))*step(abs(dot(q, uCharcaU.xyz)), .7); hi = max(hi, espejo); N = normalize(mix(N, uCharcaU.xyz, espejo*.985)); }
  vec3 s = solDe(D); s.x *= smoothstep(-.02, .10, dot(N0, uSolDir)); float cu = s.x > .001 ? cuerpos(vW + N0*.012) : 1.; vec3 L = uSolDir; float nl = dot(N, L), ao = clamp(D.w, .15, 1.)*(.45 + .55*smoothstep(-.4, .25, alto));
  vec3 alb = mix(mix(uCostraA, uCostraB, k*k), uPolvoC*(.72 + .6*k), pol); float esc = s.z*(1. - espejo)*clamp(.25 + .55*pol + 1.1*(k - .35) - alto*.5, 0., 1.)*smoothstep(-.3, .5, arr); alb = mix(alb, uEscar, esc*.85); hi *= 1. - esc*.7;
  vec3 amb = (uComa*(.55 + .45*dot(N, -L)) + uAmbMin)*ao, otra = luzViva(vW, N) + linterna(vW, N), sue = alb*(uSolColor*(s.x*cu*polvo(N, V, L)*mix(1., smoothstep(-.35, .1, alto + nl*.6), .6)) + amb + otra);
  if (hi > .01) { // la luz entra, corre por dentro y sale azul
    float vi = pieza ? clamp(vN.w - 3., 0., 1.) : 0., atras = clamp(dot(V, -L)*.5 + .5, 0., 1.), entra = s.y*mix(1., cu, .6)*(.16 + .84*smoothstep(-.6, .9, nl)), gr = clamp(1.55 - k*1.35 - vi*.75, .10, 1.8); vec3 azul = exp(-vec3(5.2, 1.75, .40)*gr); float F0 = .03 + .97*pow(1. - max(dot(N, V), 0.), 5.);
    vec3 H = normalize(V + L); float nh = max(dot(N, H), 0.); vec3 c = mix(uHieloA, uHieloB, k*k*k)*(uSolColor*(s.x*cu*max(nl, 0.)*.40) + amb*1.6 + otra*1.2); c += azul*uSolColor*(entra*(.07 + .42*atras*atras*atras*(.35 + vi*1.3))) + azul*amb*1.2;
    c += uSolColor*(s.x*cu*(pow(nh, 60.)*.30 + pow(nh, 900.)*7.)); vec3 R = reflect(-V, N); c += (uComa*2.2*smoothstep(-.2, 1., dot(R, -L)) + uAmbMin)*F0*ao; sue = mix(sue, c, hi); }
  // cristales sueltos: brillan de uno en uno
  { vec3 H = normalize(V + L); ivec2 ce = ivec2(floor(vec2(dot(vW, vec3(1., .37, .11)), dot(vW, vec3(-.21, .4, 1.)))*60./exp2(floor(log2(max(d, 1.)*.4 + 1.))))) & 255; vec3 ch = texelFetch(tCostra, ce, 0).xyz - .5; sue += uSolColor*(s.x*cu*pow(max(dot(normalize(N + ch*vec3(1.6, 1.6, 2.)), H), 0.), 380.)*2.6*(1. - espejo)*(.12 + .88*max(hi, esc))); }
  if (uAro.w > 0.) { vec3 q = vW - uAro.xyz; float r = length(q), g = max(fwidth(r), .012); sue += vec3(.45, .62, 1.)*(uAro.w*(smoothstep(g*1.6, 0., abs(r - .85) - .018) + .10*(1. - smoothstep(.0, .85, r)))); }
  gl_FragColor = vec4(min(max(sue, 0.), 48.), 1.);
}`;

export function crearSuelo(S, { forma, dia, costra, charca }) {
  const u = value => ({ value }), U = S.uniformes, c = (h, k = 1) => new THREE.Vector3(...S.lineal(h)).multiplyScalar(k), v4 = n => u(Array.from({ length: n }, () => new THREE.Vector4(0, 0, 0, 0)));
  const comun = { ...U, tForma: u(forma), tDia: u(dia), tCostra: u(costra), uCentro: u(new THREE.Vector3(...CENTRO)), uFase: u(new THREE.Vector2(1, 0)), uCuerA: v4(CUERPOS), uCuerB: v4(CUERPOS), uCuerCaja: u(new THREE.Vector4(0, 0, 0, -1)), uAro: u(new THREE.Vector4(0, 0, 0, 0)), uComa: u(new THREE.Vector3(0.05, 0.08, 0.16)) };
  const mat = (vs, fs, mas) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { ...comun, ...mas }, toneMapped: false, blending: THREE.NoBlending });
  const suelo = mat(VERT, FRAG(S.glsl), { uCostraA: u(c('#0e0f14')), uCostraB: u(c('#4b4a55')), uPolvoC: u(c('#46454f')), uHieloA: u(c('#1b4aa8')), uHieloB: u(c('#d6ebff')), uEscar: u(c('#dcebff')), uQuieto: u(0), uCharca: u(new THREE.Vector4(...charca.p.map((v, i) => v + CENTRO[i]), charca.r)), uCharcaU: u(new THREE.Vector4(...charca.u, 0)) });
  return { suelo, comun, mat, COMUN: COMUN(S.glsl) };
}
