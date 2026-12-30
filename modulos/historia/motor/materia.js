// materia.js · Un solo sombreador para todo lo que se toca: paredes, muebles, papeles, puertas, vidrio y sondas.
// La luz de las lámparas quietas viene horneada en los vértices, por grupos que se encienden y se apagan con un número. Encima van, en vivo, seis luces, la linterna del
// capitán, la lámpara de un faro que gira y el reflejo del sitio. El dibujo fino sale de detalle.js y se pega a cada pieza por sus tres caras: no hacen falta coordenadas de textura.
import * as THREE from 'three';
import { TIPOS, AJUSTES } from './detalle.js';

export const LUZ_MAX = 16, VIVAS = 6, RAYOS_MAX = 6, PERSIANAS = 6;
const negro = () => { const t = new THREE.CubeTexture(Array.from({ length: 6 }, () => { const c = document.createElement('canvas'); c.width = c.height = 1; return c; })); t.needsUpdate = true; return t; };
const unPixel = (r, g, b, a = 255) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; };

export const texturaHuesos = n => { const a = new Float32Array(n * 12); for (let i = 0; i < n; i++) a.set([0, 0, 0, 1, 0, 0, 0, 1, 1, 1, 1, 1], i * 12); const t = new THREE.DataTexture(a, n * 3, 1, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };

/** Los uniform que comparten todas las piezas, los dibujos propios (S.uniformes) y el postproceso. */
export function crearUniformes() {
  const v3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) });
  return {
    uTiempo: { value: 0 }, uCero: { value: 0 }, uCam: v3(),
    uNieblaColor: v3(), uNieblaDist: { value: new THREE.Vector2(0, 0) },
    uSolDir: v3(0, 1, 0), uSolColor: v3(), uAmbCielo: v3(), uAmbSuelo: v3(), uAmbMin: v3(0.012, 0.011, 0.018),
    uGrupos: { value: new THREE.Vector4(1, 1, 1, 1) },
    uVivasPos: { value: Array.from({ length: VIVAS }, () => new THREE.Vector4()) }, uVivasColor: { value: Array.from({ length: VIVAS }, () => new THREE.Vector3()) },
    uLinternaPos: v3(), uLinternaDir: v3(0, 0, -1), uLinternaColor: v3(), uLinternaCono: { value: new THREE.Vector2(0.80, 0.97) },
    uFaroPos: { value: new THREE.Vector4(0, 0, 0, 0) }, uFaroGiro: { value: new THREE.Vector4(1, 0, 0, 260) }, uFaroColor: v3(1, 0.97, 0.88),
    uFaroCorte: { value: new THREE.Vector4(-9, 9, 0, 1) }, uFaroVano: { value: new THREE.Vector4(0, 14, 1e9, 0.0244) }, uFaroVidrio: { value: new THREE.Vector4(-0.48, 0.47, 10, 0.003) }, uFaroTapa: { value: new THREE.Vector4(1, 0, 0, 0) }, uFaroAla: { value: new THREE.Vector2(1, 1) }, uBarrido: { value: new THREE.Vector4() }, uPersiana: { value: new Float32Array(PERSIANAS) },
    ...Object.fromEntries(['uRayoA', 'uRayoB', 'uRayoC'].map(k => [k, { value: Array.from({ length: RAYOS_MAX }, () => new THREE.Vector4()) }])), uRayoD: { value: new Float32Array(RAYOS_MAX) },
  };
}

/** GLSL para los dibujos propios de otros módulos: los uniform de arriba ya declarados y tres ayudas. */
export const GLSL = /* glsl */`
uniform float uTiempo; uniform int uCero; uniform vec3 uCam, uNieblaColor, uSolDir, uSolColor, uAmbCielo, uAmbSuelo, uAmbMin; uniform vec2 uNieblaDist; uniform vec4 uGrupos;
uniform vec4 uVivasPos[${VIVAS}]; uniform vec3 uVivasColor[${VIVAS}];
uniform vec3 uLinternaPos, uLinternaDir, uLinternaColor; uniform vec2 uLinternaCono;
uniform vec4 uFaroPos, uFaroGiro; uniform vec3 uFaroColor;
vec3 luzViva(vec3 pos, vec3 n){
  vec3 s = vec3(0.);
  for (int i = uCero; i < ${VIVAS}; i++) { vec4 P = uVivasPos[i]; vec3 l = P.xyz - pos; float d2 = dot(l, l), a = P.w*P.w; if (d2 < a) { float v = 1. - d2/a; s += uVivasColor[i]*max(dot(n, l)/sqrt(d2 + 1e-5), 0.)*v*v/max(d2, .03); } }
  return s;
}
/** Cuánto alumbra la linterna en una dirección (c, el coseno con su eje) y a una distancia (al cuadrado): un centro que se va apagando hasta el borde y una pizca de luz suelta alrededor. De cerca no quema, y de lejos llega igual. */
float haz(float c, float d2){ float k = clamp((c - uLinternaCono.x)/(1. - uLinternaCono.x), 0., 1.); return (k*k*(1.6 - .6*k) + .05*smoothstep(.1, .95, c))/(2.6 + d2*.16); }
vec3 linterna(vec3 pos, vec3 n){ vec3 l = uLinternaPos - pos; float d2 = dot(l, l) + 1e-4; l /= sqrt(d2); return uLinternaColor*(haz(dot(-l, uLinternaDir), d2)*max(dot(n, l), 0.)); }
#ifdef FARO
// Un faro con todas las de la ley (ficha.faro): lo que tapan el balcón y la cúpula, las persianas de sus vanos, con sus agujeros, y la sombra de quien pasa volando por delante.
uniform vec4 uFaroCorte, uFaroVano, uFaroVidrio, uFaroTapa, uBarrido; uniform vec2 uFaroAla; uniform float uPersiana[${PERSIANAS}];
#ifndef ANCHO
#define ANCHO(x) fwidth(x)
#endif
/** 0 a 1, la persiana baja; de 1 a 2, se le cierran los agujeros de abajo arriba. v: del centro de la lámpara al punto; d: lo que hay en horizontal. */
float persiana(vec3 v, float d){
  float a = fract((atan(v.x, v.z + 1e-7) - uFaroVano.x)*.15915494)*uFaroVano.y, s = v.y/d, w = ANCHO(s)*.5 + uFaroVidrio.w; int i = int(a); if (d < uFaroVano.z || i >= ${PERSIANAS}) return 1.; float k = uPersiana[i]; if (k <= 0.) return 1.;
  float canto = mix(uFaroVidrio.y, uFaroVidrio.x, min(k, 1.)), f = (s - canto)/uFaroVano.w, fila = floor(f), n = (uFaroVidrio.y - uFaroVidrio.x)/uFaroVano.w, abre = step((k - 1.)*n, fila + .5);
  vec2 q = vec2(fract(a*uFaroVidrio.z + .5*mod(fila, 2.)) - .5, fract(f) - .5); float lejos = clamp(w/uFaroVano.w*1.6 - .25, 0., 1.), punto = smoothstep(.34, .22, length(q*vec2(1.15, 1.)));
  return max(1. - smoothstep(canto - w, canto + w, s), mix(punto, .13, lejos)*abre*.85);
}
/** La silueta de quien vuela a uFaroTapa.w metros de la lámpara, hacia uFaroTapa.xy: dos pares de alas y un cuerpo. */
float tapa(vec2 e, float s){
  if (uFaroTapa.w <= 0.) return 1.; float f = dot(e, uFaroTapa.xy); if (f < .5) return 1.; vec2 q = vec2(abs(e.x*uFaroTapa.y - e.y*uFaroTapa.x)/f, s - uFaroTapa.z)*uFaroTapa.w/uFaroAla.y; float w = .1 + .9*uFaroAla.x;
  float r = min(min(length((q - vec2(.27*w, .13))/vec2(.31*w, .25)), length((q - vec2(.17*w, -.15))/vec2(.2*w, .2))), length((q - vec2(0., .02))/vec2(.1, .3))); return .06 + .94*smoothstep(.78, 1.16, r);
}
float haz(vec3 pos){
  vec3 v = pos - uFaroPos.xyz; float d = length(v.xz) + 1e-3; vec2 e = v.xz/d; float c = clamp(abs(dot(e, uFaroGiro.xy)), 0., 1.); return (pow(c, uFaroGiro.w) + uFaroCorte.z)*persiana(v, d)*tapa(e, v.y/d);
}
float corte(vec3 pos){ vec3 v = pos - uFaroPos.xyz; float s = v.y/(length(v.xz) + 1e-3); return smoothstep(uFaroCorte.x - .035, uFaroCorte.x + .02, s)*(1. - smoothstep(uFaroCorte.y - .02, uFaroCorte.y + .035, s)); }
#else
float haz(vec3 pos){   // cuánto da de lleno el haz del faro en un punto: dos haces opuestos
  vec3 v = pos - uFaroPos.xyz; float d = length(v.xz) + 1e-3, c = abs(dot(v.xz/d, uFaroGiro.xy)); return pow(clamp(c, 0., 1.), uFaroGiro.w);
}
float corte(vec3 pos){ return 1.; }
#endif
vec3 luzFaro(vec3 pos, vec3 n){
  if (uFaroPos.w <= 0.) return vec3(0.); vec3 l = uFaroPos.xyz - pos; float d2 = dot(l, l); return uFaroColor*(uFaroPos.w*haz(pos)*corte(pos)*max(dot(n, l)/sqrt(d2 + 1e-4)*.8 + .2, 0.)/(1. + d2*.0009));
}
vec3 niebla(vec3 c, vec3 pos){ if (uNieblaDist.y <= 0.) return c; float d = max(distance(pos, uCam) - uNieblaDist.x, 0.)/uNieblaDist.y; return mix(uNieblaColor, c, exp(-d)); }
`;

/** Rayos de sol sueltos (S.rayo): solo entran en el programa si la ficha dice `rayos: n`. A: de dónde sale y su radio · B: hacia dónde y lo que mide hasta chocar · C: color y lo que se abre por metro · D: cuánto se alarga la mancha si da de refilón. */
export const glslRayos = n => /* glsl */`
uniform vec4 uRayoA[${RAYOS_MAX}], uRayoB[${RAYOS_MAX}], uRayoC[${RAYOS_MAX}]; uniform float uRayoD[${RAYOS_MAX}];
float enRayo(vec4 A, vec4 B, float abre, float cola, vec3 v, float t){   // un disco de luz que se difumina y se apaga como la imagen de un sol: nítido cerca, blando lejos
  float b = t*abre + .012, k = min(A.w/b, 1.); return (1. - smoothstep(abs(A.w - b), A.w + b, length(v - B.xyz*t)))*k*k*(1. - smoothstep(B.w, B.w + cola, t));
}
vec3 rayos(vec3 pos, vec3 n){
  vec3 s = vec3(0.);
  for (int i = uCero; i < ${n}; i++) { vec4 A = uRayoA[i], B = uRayoB[i], C = uRayoC[i]; vec3 v = pos - A.xyz; float t = dot(v, B.xyz); if (t > 0. && t < B.w + uRayoD[i]) s += C.rgb*(enRayo(A, B, C.w, uRayoD[i], v, t)*max(-dot(n, B.xyz), 0.)); }
  return s;
}
`;

// `centroid`: en el borde de una cara, el centro del píxel cae fuera de ella y su luz se calcularía alargando la cuesta; en una cara vista de canto eso daba puntitos blancos que chispeaban al andar.
const VERT = /* glsl */`
attribute vec4 aColor, aMat, aDir, aLuz0, aLuz1, aLuz2, aLuz3; attribute vec2 aPieza, aUv;
uniform highp sampler2D uPiezas, uHuesos; uniform vec4 uGrupos, uGiro; uniform float uMovil, uPapelK; uniform vec3 uAmb[6]; uniform vec4 uAmbDir;
varying vec3 vP, vW; centroid varying vec3 vN, vLuz; centroid varying vec4 vColor, vDir; varying vec2 vUvL; flat varying vec4 vQ, vMat;
#ifdef FARO
uniform vec4 uFaroPos, uFaroCorte, uBarrido; centroid varying float vFaro;
#else
const vec4 uBarrido = vec4(0.);
#endif
vec3 gira(vec4 q, vec3 v){ return v + 2.*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
vec4 suma(vec4 a, vec4 b){ return vec4(a.w*b.xyz + b.w*a.xyz + cross(a.xyz, b.xyz), a.w*b.w - dot(a.xyz, b.xyz)); }
vec3 abre(vec4 l){ return l.rgb*(l.a*l.a*${LUZ_MAX}.); }
void main(){
  int i = int(aPieza.x + .5); ivec2 t = ivec2((i & 127)*2, i >> 7);
  vec4 q = texelFetch(uPiezas, t, 0), o = texelFetch(uPiezas, t + ivec2(1, 0), 0); float bulto = sqrt(dot(q, q)); q /= bulto;   // el largo del giro lleva cuánto relieve tiene la pieza
  vP = gira(vec4(-q.xyz, q.w), position - o.xyz)*o.w + fract(vec3(aPieza.x*.3719, aPieza.x*.7193, aPieza.x*.1327))*7.;
  vec3 P = position, m = normal; vec4 Q = uGiro; vColor = aColor; vMat = aMat; vUvL = vec2(aUv.x, aUv.y*uPapelK);
  if (uMovil > 1.5) { int b = int(aDir.x + .5)*3; vec4 hp = texelFetch(uHuesos, ivec2(b + 1, 0), 0), hs = texelFetch(uHuesos, ivec2(b + 2, 0), 0); Q = texelFetch(uHuesos, ivec2(b, 0), 0); P = gira(Q, position*hs.xyz) + hp.xyz; m = normal*sign(hs.xyz)/max(abs(hs.xyz), vec3(1e-4)); vMat.w *= hp.w; vColor.rgb *= hs.w; }   // personajes: cada vértice cuelga de un hueso
  vec4 w = modelMatrix*vec4(P, 1.); vW = w.xyz;
  if (uMovil > .5) {
    vN = gira(Q, m); vQ = suma(Q, q); vec3 n = normalize(vN), k = n*n;
    vLuz = (n.x > 0. ? uAmb[0] : uAmb[1])*k.x + (n.y > 0. ? uAmb[2] : uAmb[3])*k.y + (n.z > 0. ? uAmb[4] : uAmb[5])*k.z; vDir = uAmbDir;
  } else { vN = normal; vQ = q; vec4 G = uGrupos*(1. - uBarrido); vLuz = abre(aLuz0)*G.x + abre(aLuz1)*G.y + abre(aLuz2)*G.z + abre(aLuz3)*G.w; vDir = aDir; if (uMovil > .1) { vN = gira(uGiro, normal); vQ = suma(uGiro, q); vDir.xyz = gira(uGiro, aDir.xyz); } }
  vQ *= bulto;
#ifdef FARO
  // La lámpara que gira se hornea quieta y alumbrando a todos los lados: aquí queda, de 0 a 1, cuánto se la ve desde cada punto. El haz lo pone cada píxel.
  if (uMovil > .3) vFaro = -1.; else { vec4 b = vec4(abre(aLuz0).g, abre(aLuz1).g, abre(aLuz2).g, abre(aLuz3).g)*uBarrido; vec3 l = uFaroPos.xyz - w.xyz; float d2 = dot(l, l); vFaro = pow(clamp((b.x + b.y + b.z + b.w)*d2*uFaroCorte.w, 0., 1.), .6)*dot(uGrupos, uBarrido)/(1. + d2*.0009); }
#endif
  gl_Position = projectionMatrix*viewMatrix*w;
}`;

const FRAG = /* glsl */`
uniform highp sampler2DArray uDetalle; uniform sampler2D uLaminas; uniform highp samplerCube uCubo; uniform vec4 uCuboEn, uTipo[17], uTono; uniform vec3 uCajaA, uCajaB; uniform float uOpaco;
varying vec3 vP, vW; centroid varying vec3 vN, vLuz; centroid varying vec4 vColor, vDir; varying vec2 vUvL; flat varying vec4 vQ, vMat;
${GLSL}
//RAYOS
#ifdef FARO
centroid varying float vFaro;
#endif
vec3 gira(vec4 q, vec3 v){ return v + 2.*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
float luma(vec3 c){ return dot(c, vec3(.27, .67, .06)); }
void main(){
  vec3 N = normalize(vN), V = cameraPosition - vW; float dist = max(length(V), 1e-4); V /= dist; if (!gl_FrontFacing) N = -N;
  int marca = int(vMat.x*255. + .5), tipo = marca & 31, grupo = marca >> 5;
  vec4 T = uTipo[tipo], lam = texture2D(uLaminas, vUvL); if (tipo == ${TIPOS.indexOf('lamina')}) T.yzw *= smoothstep(.3, .85, vMat.y); else if (tipo == 0) T.y *= smoothstep(.1, .7, vMat.y);   // el grano de papel, solo en lo mate: en una pantalla parecía una roca. Y el esmalte y la loza, lisos: con el bulto de la pintura mate parecían martillados
  // el dibujo fino, por las tres caras de la pieza
  float bulto = dot(vQ, vQ); vec4 giro = vQ*inversesqrt(bulto); T.y *= bulto;
  vec3 nl = gira(vec4(-giro.xyz, giro.w), N), p = vP*T.x, w = nl*nl; w *= w; w /= w.x + w.y + w.z;
  float c = float(tipo); vec4 dx = texture(uDetalle, vec3(p.zy, c)), dy = texture(uDetalle, vec3(p.xz, c)), dz = texture(uDetalle, vec3(p.xy, c)), d = dx*w.x + dy*w.y + dz*w.z - .5;
#ifdef FINO
  float macro = texture(uDetalle, vec3(p.xz*.171 + p.yy*vec2(.093, .137), c)).b - .5;
#else
  float macro = 0.;
#endif
#ifdef FINO
  // de cerca, el mismo dibujo otra vez y mucho más menudo, por la cara que más mira
  float dom = max(w.x, max(w.y, w.z)), ce = smoothstep(.5, .85, dom)*exp(-dist*.42)*step(T.x, .95); vec2 pm = w.x >= dom ? p.zy : w.y >= dom ? p.xz : p.xy; vec4 mi = (textureLod(uDetalle, vec3(pm*5.3 + .37, c), clamp(log2(dist*T.x*7. + .02), 0., 8.)) - .5)*ce; d += mi*vec4(0., 0., .7, .8);
#endif
  vec3 rel = vec3(0., dx.y - .5, dx.x - .5)*w.x + vec3(dy.x - .5, 0., dy.y - .5)*w.y + vec3(dz.x - .5, dz.y - .5, 0.)*w.z;
#ifdef FINO
  rel += w.x >= dom ? vec3(0., mi.y, mi.x) : w.y >= dom ? vec3(mi.x, 0., mi.y) : vec3(mi.x, mi.y, 0.);
#endif
  vec3 Np = normalize(N - gira(giro, rel)*(T.y*exp(-dist*.05)));
  vec3 base = vColor.rgb*vColor.rgb*lam.rgb*uTono.rgb, alb = base*max(1. + (d.b + macro*.8)*T.z*2., .05);
  float r = clamp(vMat.y + (d.a + macro*.4)*T.w + T.y*.09*smoothstep(2., 16., dist), .045, 1.), metal = vMat.z, nv = max(dot(Np, V), 1e-3), a = r*r, a2 = a*a;
  vec3 F0 = mix(vec3(.04), alb, metal), dif = alb*(1. - metal), luz = max(vLuz, 0.) + uAmbMin;
  // la luz horneada llega sobre todo de un lado: con eso tienen bulto el relieve y brillo los metales
  float fd = clamp(vDir.w, 0., 1.); vec3 D = normalize(vDir.xyz + N*1e-3); float nd = dot(N, D), g = max(nd, .25), k = mix(1., clamp(1. + (dot(Np, D) - nd)/g, 0., 1.9), fd*.85*smoothstep(-.3, .25, nd));
  vec3 col = dif*luz*k, H = normalize(V + D); float nh = max(dot(Np, H), 0.), q = nh*nh*(a2 - 1.) + 1.;
  vec3 F = F0 + (1. - F0)*(.05*exp2(-6.*nv)); col += F*luz*(fd*min(a2/(3.1416*q*q + 1e-5), 30.)*.35*step(0., dot(N, D)));
  // reflejo del sitio
  vec4 e = r*vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float ab = min(e.x*e.x, exp2(-9.28*nv))*e.x + e.y; vec3 env = F0*(-1.04*ab + e.z) + (1.04*ab + e.w);
#ifdef FINO
  vec3 R = reflect(-V, Np); if (uCuboEn.w > 0.) {
    vec3 s = max((uCajaA - vW)/(R + 1e-6), (uCajaB - vW)/(R + 1e-6)); float m = min(s.x, min(s.y, s.z)); vec3 dir = mix(R, vW + R*max(m, 0.) - uCuboEn.xyz, step(0., m));
    vec3 ref = textureLod(uCubo, vec3(-dir.x, dir.yz), sqrt(r)*6.).rgb; col += env*min(ref, 8.)*clamp(luma(luz)*uCuboEn.w, .08, 1.6);
  } else
#endif
  col += env*luz*.55;
  // en vivo
  vec3 viva = vec3(0.), bri = vec3(0.);
  for (int i = uCero; i < ${VIVAS}; i++) {
    vec4 P = uVivasPos[i]; vec3 l = P.xyz - vW; float d2 = dot(l, l), al = P.w*P.w;
    if (d2 < al) { l /= sqrt(d2 + 1e-5); float v = 1. - d2/al; vec3 e2 = uVivasColor[i]*(v*v/max(d2, .03)); viva += e2*max(dot(Np, l), 0.); vec3 h = normalize(l + V); float n2 = max(dot(Np, h), 0.), q2 = n2*n2*(a2 - 1.) + 1.; bri += e2*(min(a2/(3.1416*q2*q2 + 1e-5), 40.)*.25*max(dot(N, l), 0.)); }
  }
  { vec3 l = uLinternaPos - vW; float d2 = dot(l, l) + 1e-4; l /= sqrt(d2); vec3 e2 = uLinternaColor*haz(dot(-l, uLinternaDir), d2); viva += e2*max(dot(Np, l), 0.); vec3 h = normalize(l + V); float n2 = max(dot(Np, h), 0.), q2 = n2*n2*(a2 - 1.) + 1.; bri += e2*(min(a2/(3.1416*q2*q2 + 1e-5), 20.)*.12*max(dot(N, l), 0.)); }
#ifdef RAYOS
  for (int i = uCero; i < RAYOS; i++) {
    vec4 A = uRayoA[i], B = uRayoB[i], C = uRayoC[i]; vec3 v = vW - A.xyz; float t = dot(v, B.xyz);
    if (t > 0. && t < B.w + uRayoD[i]) { vec3 e2 = C.rgb*enRayo(A, B, C.w, uRayoD[i], v, t), h = normalize(V - B.xyz); viva += e2*max(-dot(Np, B.xyz), 0.); float n2 = max(dot(Np, h), 0.), q2 = n2*n2*(a2 - 1.) + 1.; bri += e2*(min(a2/(3.1416*q2*q2 + 1e-5), 40.)*.25*max(-dot(N, B.xyz), 0.)); }
  }
#endif
#ifdef FARO
  { vec3 l = uFaroPos.xyz - vW; float d2 = dot(l, l) + 1e-4; l /= sqrt(d2); vec3 e2; if (vFaro < 0.) e2 = luzFaro(vW, Np); else { float nl = max(dot(N, l), .12); e2 = uFaroColor*(uFaroPos.w*vFaro*haz(vW)*clamp(1. + (dot(Np, l) - dot(N, l))/nl*.6, .15, 1.9)); } viva += e2; vec3 h = normalize(l + V); float n2 = max(dot(Np, h), 0.), q2 = n2*n2*(a2 - 1.) + 1.; bri += e2*(min(a2/(3.1416*q2*q2 + 1e-5), 24.)*.3); }
#else
  viva += luzFaro(vW, Np);
#endif
  col += dif*viva + F0*bri;
  col += base*(vMat.w*4.*uTono.w)*(grupo == 0 ? uGrupos.x : grupo == 1 ? uGrupos.y : grupo == 2 ? uGrupos.z : uGrupos.w);
  float al = vColor.a*lam.a; if (uOpaco < .5) { float fr = 1. - nv; fr *= fr; al = clamp(al + fr*fr*.5 + luma(F0*bri)*.6, 0., 1.); }
  gl_FragColor = vec4(min(max(niebla(col, vW), 0.), 48.), uOpaco > .5 ? 1. : al);
}`;

/** Crea la materia de un sitio: un material para lo quieto, otro para el vidrio y uno por cada cosa que se mueve. Todos usan el mismo programa. */
export class Materia {
  constructor({ uniformes, fino = true, rayos = 0, faro = false }) {
    this.uniformes = uniformes; this.fino = fino; this.faro = !!faro; this.rayos = Math.min(rayos | 0, RAYOS_MAX);
    this.propios = {
      uDetalle: { value: null }, uPiezas: { value: null }, uHuesos: { value: texturaHuesos(1) }, uLaminas: { value: unPixel(255, 255, 255) }, uPapelK: { value: 1 }, uCubo: { value: this.cuboNegro = negro() }, uCuboEn: { value: new THREE.Vector4() },
      uCajaA: { value: new THREE.Vector3(-1e3, -1e3, -1e3) }, uCajaB: { value: new THREE.Vector3(1e3, 1e3, 1e3) },
      uTipo: { value: TIPOS.map(t => { const [e, r, c, g] = AJUSTES[t]; return new THREE.Vector4(e, r * 1.6, c, g); }) },
    };
    const quieto = { uMovil: { value: 0 }, uGiro: { value: new THREE.Vector4(0, 0, 0, 1) }, uAmb: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) }, uAmbDir: { value: new THREE.Vector4() }, uTono: { value: new THREE.Vector4(1, 1, 1, 1) } };
    this.solida = this._material({ ...quieto, uOpaco: { value: 1 } }, false); this.vidrio = this._material({ ...quieto, uOpaco: { value: 0 } }, true); this.moviles = new Set();
  }
  _material(suyos, transparente) {
    // NoBlending en lo opaco y CustomBlending en el vidrio: así three pide el mismo programa para los dos (con NormalBlending añadiría «OPAQUE» y serían dos)
    const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: this.rayos ? FRAG.replace('//RAYOS', glslRayos(this.rayos)) : FRAG, uniforms: { ...this.uniformes, ...this.propios, ...suyos }, defines: { ...(this.fino ? { FINO: 1 } : {}), ...(this.rayos ? { RAYOS: this.rayos } : {}), ...(this.faro ? { FARO: 1 } : {}) }, transparent: transparente, depthWrite: !transparente, toneMapped: false, blending: transparente ? THREE.CustomBlending : THREE.NoBlending });
    if (transparente) { m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; }
    return m;
  }
  /** Material para algo que se mueve: la luz le llega de `amb` (seis colores, uno por lado) y no de sus vértices, salvo que sea grande y la lleve horneada. `igual`: el material de lo macizo de la misma cosa, para que a su cristal le llegue la misma luz. */
  movil(transparente = false, horneado = false, igual = null) {
    const suyos = igual ? { ...igual.userData.suyos, uOpaco: { value: transparente ? 0 : 1 } } : { uMovil: { value: horneado ? 0.25 : 1 }, uGiro: { value: new THREE.Vector4(0, 0, 0, 1) }, uAmb: { value: Array.from({ length: 6 }, () => new THREE.Vector3(0.2, 0.2, 0.2)) }, uAmbDir: { value: new THREE.Vector4(0, 1, 0, 0) }, uTono: { value: new THREE.Vector4(1, 1, 1, 1) }, uOpaco: { value: transparente ? 0 : 1 } };
    const m = this._material(suyos, transparente); m.userData.suyos = suyos; this.moviles.add(m); return m;
  }
  /** Material de un personaje entero: sus huesos van en una textura de tres casillas por hueso (giro · sitio y brillo · tamaño y tono). */
  figura(transparente, huesos) { const m = this.movil(transparente); m.userData.suyos.uMovil.value = 2; m.uniforms.uHuesos = { value: huesos }; return m; }
  /** Suelta sus texturas (la de detalle no: es de todos los sitios). Los materiales se sueltan aparte, cuando el sitio siguiente ya tiene los suyos: así el programa no se pierde y no hay que volver a compilarlo. */
  suelta() { this.cuboNegro.dispose(); for (const k of ['uPiezas', 'uLaminas', 'uHuesos']) this.propios[k].value?.dispose(); }
  dispose() { this.solida.dispose(); this.vidrio.dispose(); this.previa?.dispose(); for (const m of this.moviles) m.dispose(); }
}
