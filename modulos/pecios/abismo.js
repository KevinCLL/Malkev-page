// El Abismo: un agujero negro visto desde una órbita tranquila, con su disco y las estrellas que se doblan alrededor.
// La luz se dobla de verdad (Schwarzschild), pero no en cada píxel: todos los rayos que pasan a la misma distancia hacen la misma curva, así que las curvas
// se calculan una vez al empezar (unos milisegundos) y se guardan en una tabla. Cada píxel solo mira en ella tres veces. Medidas en radios del agujero.
import * as THREE from 'three';
import { ruidoTex } from '../historia/motor/cielo.js';
const { sin, cos, tan, sqrt, cbrt, asin, PI, min, max, abs, atan2, hypot } = Math;

const NX = 512, NY = 384, PSI = 3 * PI;
/** Ángulo de la sombra: por debajo de él, la luz no vuelve. */
const critico = D => asin(1.5 * sqrt(3) / D * sqrt(1 - 1 / D));
/** De 0 a 1 en la tabla → ángulo con el centro del agujero. Muy apretada junto al borde de la sombra, donde un pelo de diferencia da otra vuelta entera. */
const angulo = (x, tc) => { const g = 2 * x - 1, c = g * g * abs(g); return g < 0 ? tc * (1 - c) : tc + (PI - tc) * c; };
/** u = 1/r a lo largo de cada curva (rojo) y hacia dónde acaba yendo (verde). */
function tabla(D) {
  const T = new Uint16Array(NX * NY * 4), medio = THREE.DataUtils.toHalfFloat, tc = critico(D), u0 = 1 / D, n = 6, h = PSI / (NY - 1) / n, ac = u => u * (1.5 * u - 1);
  for (let i = 0; i < NX; i++) {
    const th = min(max(angulo((i + .5) / NX, tc), 1e-4), PI - 1e-4); let u = u0, v = u0 / tan(th) * sqrt(1 - u0), fin = 0, sale = -1; const col = new Float32Array(NY);
    for (let j = 0; j < NY; j++) {
      col[j] = u; for (let k = 0; k < n && !fin; k++) {
        const a1 = ac(u), v2 = v + a1 * h / 2, a2 = ac(u + v * h / 2), v3 = v + a2 * h / 2, a3 = ac(u + v2 * h / 2), v4 = v + a3 * h, a4 = ac(u + v3 * h), un = u + (v + 2 * v2 + 2 * v3 + v4) * h / 6; v += (a1 + 2 * a2 + 2 * a3 + a4) * h / 6;
        if (sale < 0 && un <= 0) { sale = (j * n + k + u / (u - un)) * h; } u = un; if (u > 1.5) { u = 1.5; fin = 1; }
      }
      if (u < 0) { if (j + 1 < NY) col[++j] = u; u = -.3; fin = 2; }   // se ha ido y no vuelve
    }
    if (sale < 0) sale = fin === 1 ? 40 : PSI; for (let j = 0; j < NY; j++) { const o = (j * NX + i) * 4; T[o] = medio(col[j]); T[o + 1] = medio(sale); T[o + 2] = 0; T[o + 3] = medio(1); }
  }
  const t = new THREE.DataTexture(T, NX, NY, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t;
}

/** Lo que se ve en la dirección `d`. `px`: lo que abarca un píxel, en radianes; con uno mayor, sale desenfocado sin costar más. */
const VER = /* glsl */`
uniform sampler2D uTabla, uRuido; uniform int uCero; uniform vec3 uE, uN, uX, uZ; uniform vec4 uM, uVentana; uniform float uT, uFuerza;   // uM: ángulo de la sombra, u de dentro, u de fuera, distancia. uCero vale siempre 0: un bucle que empieza en él no se despliega, y en Windows este sombreador se prepara en la décima parte
float h1(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
vec3 h3(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz)*q.zyx); }
float mancha(vec3 d, float e){ vec3 w = d*d; w *= w; w /= w.x + w.y + w.z; return textureLod(uRuido, d.zy*e + .11, 0.).r*w.x + textureLod(uRuido, d.xz*e + .43, 0.).r*w.y + textureLod(uRuido, d.xy*e + .71, 0.).r*w.z; }
vec3 estrellas(vec3 d, float e, float s){
  vec3 a = abs(d); vec2 u; float c; if (a.y > a.x && a.y > a.z) { u = d.xz/a.y; c = d.y > 0. ? 1. : 2.; } else if (a.x > a.z) { u = d.zy/a.x; c = d.x > 0. ? 3. : 4.; } else { u = d.xy/a.z; c = d.z > 0. ? 5. : 6.; }
  vec2 g = u*e, k = floor(g); vec3 h = h3(k + c*vec2(57., 113.)); vec2 q = (fract(g) - .5 - (h.xy - .5)*.72)/e; float b = max(s, .00075), m = pow(h.z, 9.);
  return mix(vec3(1., .80, .66), vec3(.70, .80, 1.), h1(k*1.7 + c))*(.13*smoothstep(.45, 1., h.z)*smoothstep(.45, 1., h.z) + 5.*m)*exp(-dot(q, q)/(b*b))*(.00000056/(b*b));
}
vec3 fondo(vec3 d, float s, float e){   // e: cuántas estrellas; justo detrás del agujero se estirarían en un anillo entero
  float b = dot(d, vec3(.28, .83, .48)), n = mancha(d, .42)*.62 + mancha(d.yzx, 1.13)*.38, f = exp(-b*b*5.)*smoothstep(.36, .8, n + exp(-b*b*18.)*.2);
  return vec3(.0022, .0014, .0052) + mix(vec3(.10, .045, .22), vec3(.34, .10, .26), smoothstep(.35, .65, mancha(d.zxy, .77)))*f*.17 + (estrellas(d, 34., s) + estrellas(d.yzx, 71., s)*.45)*e;
}
// Un trozo del disco: r en radios, fi alrededor. Los colores son los de la carta: del violeta de fuera al blanco azulado de dentro.
vec3 disco(float r, vec3 p, float px){
  float fi = atan(dot(p, uZ), dot(p, uX)), w = .00349*pow(3./r, 1.5), k = clamp((r - 3.)/5.5, 0., 1.), a = (fi - w*uT)*.15915;
  float l = log2(max(px*r*2.2, 1e-6)) + 8., n1 = textureLod(uRuido, vec2(a*2. + r*.115, r*.21), max(l - 2.2, 0.)).r, n2 = textureLod(uRuido, vec2(a*5. + r*.27, r*.83 + .37), max(l - .3, 0.)).r, n3 = textureLod(uRuido, vec2(a*11. + r*.31, r*2.9 + .71), max(l + 1.5, 0.)).r, fino = smoothstep(4.5, 1., l + 1.5);
  float n = n1*.55 + n2*.45 + (n3 - .5)*.5*fino, hebra = smoothstep(.22, .78, n)*1.25 + .12, bordes = smoothstep(0., .10, k)*.75 + .25; bordes *= smoothstep(1., .55, k + (n - .5)*.5);
  vec3 giro = cross(uN, p); float v = sqrt(.5/max(r - 1., .4)), g = sqrt(max(1. - 1.5/r, .02))/(1. - v*dot(giro, uE)); float t = clamp(pow(1. - k, 1.55)*(.55 + .45*n) + (g - .84)*.42, 0., 1.);
  vec3 c = t < .28 ? mix(vec3(.165, .030, .330), vec3(.80, .105, .48), t/.28) : t < .55 ? mix(vec3(.80, .105, .48), vec3(1., .33, .085), (t - .28)/.27) : t < .8 ? mix(vec3(1., .33, .085), vec3(1., .68, .29), (t - .55)/.25) : mix(vec3(1., .68, .29), vec3(.74, .84, 1.), (t - .8)/.2);
  return c*hebra*bordes*(.18 + 3.4*t*t*t + 1.0*t)*pow(g, 2.0);
}
// Por dónde anda un rayo: hacia qué lado del agujero pasa (t), a qué ángulo de su centro (th) y dónde corta el plano del disco (a).
void arco(vec3 d, out vec3 t, out float th, out float a){ float co = clamp(-dot(d, uE), -1., 1.); th = acos(co); t = d + uE*co; t /= max(length(t), 1e-5); a = atan(-dot(uE, uN), dot(t, uN)); a += step(a, 0.)*3.14159265; }
// Lo que dice la tabla: a qué distancia corta el disco en su primera, segunda y tercera vuelta, y por dónde sale.
vec4 curvas(vec3 d){ vec3 t; float th, a; arco(d, t, th, a); float g = th < uM.x ? 1. - th/uM.x : (th - uM.x)/(3.14159 - uM.x), x = .5 + (th < uM.x ? -.5 : .5)*pow(max(g, 0.), .33333); vec2 T = textureLod(uTabla, vec2(x, a/9.42477796), 0.).rg;
  return vec4(T.r, textureLod(uTabla, vec2(x, (a + 3.14159265)/9.42477796), 0.).r, textureLod(uTabla, vec2(x, (a + 6.2831853)/9.42477796), 0.).r, T.g); }
// En deja queda cuánto se ve de lo que haya detrás; con SUELTO, sin estrellas. D: lo que cambia Q de un píxel al de al lado.
float deja = 0.;
vec3 pinta(vec3 d, vec4 Q, vec3 D, float px){
  vec3 t, c = vec3(0.); float th, a, luz = 1.; arco(d, t, th, a);
  // el disco: por delante, doblado por encima y por debajo, y el hilo que ciñe la sombra
  for (int i = uCero; i < 3; i++) { float U = Q[i], W = D[i], A = clamp((min(U + W*.5, uM.y) - max(U - W*.5, uM.z))/W, 0., 1.); if (A > .002) { float r = 1./clamp(U, uM.z, uM.y), s = a + float(i)*3.14159265; vec3 b = disco(r, uE*cos(s) + t*sin(s), px*r); c += b*(i == 2 ? A*.8 : A)*luz; luz *= 1. - A*clamp(dot(b, vec3(.6)), .15, .92); } }
  // lo que haya detrás, por donde le toque salir
  float sale = Q.w, ve = smoothstep(uM.x - px, uM.x + px, th); if (ve > 0.) { vec3 s = uE*cos(sale) + t*sin(sale); float estira = smoothstep(uM.x*1.04, uM.x*1.5, th); deja = luz*ve;
  #ifndef SUELTO
    c += fondo(normalize(s), px, smoothstep(.015, .16, abs(sin(sale))))*luz*ve*(.12 + .88*estira);
  #endif
  }
  { vec3 v = d - uVentana.xyz; float s = max(px*.9, .0014); c += vec3(1., .69, .35)*uVentana.w*(exp(-dot(v, v)/(s*s))*min(1., .000004/(s*s)) + .02*exp(-dot(v, v)*9e3)); }
  return min(max(c, 0.)*uFuerza, vec3(40.));
}
// k: cuántas veces mayor que un píxel de verdad es px.
vec3 elAbismo(vec3 d, float px, float k){ vec4 Q = curvas(d); return pinta(d, Q, clamp(fwidth(Q.xyz)*k, vec3(1e-5), vec3(3.)), px); }`;
const V = 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*mat4(mat3(viewMatrix))*vec4(position, 1.); gl_Position = p.xyww; }';
const F = `varying vec3 vD; ${VER}
void main(){ vec3 d = normalize(vD); float px = length(fwidth(vD))/length(vD)*.75; gl_FragColor = vec4(elAbismo(d, px, 1.), 1.); }`;

/** Lo que se ve por el catalejo: un cristal delante de la cara, con un ojo a cada lado. Cada uno apunta y enfoca por su cuenta; cuando los dos ven lo mismo, se juntan en un solo círculo. */
const FL = `varying vec2 vU; uniform vec4 uOjo; uniform vec4 uLados[2]; uniform mat3 uMira; uniform float uZoom, uJunta, uAbre, uPx; uniform vec4 uCosas[6]; uniform sampler2D uAtlas, uNumeros; uniform vec3 uDcha, uSube; uniform float uReloj; ${VER}
// las doce horas, rayadas en el cristal alrededor del agujero: para saber dónde se mira
float esfera(vec3 d, float px){ vec2 g = vec2(dot(d, uDcha), dot(d, uSube)); float R = length(g); if (R < .27 || R > .37) return 0.; float t = atan(g.x, g.y), h = floor(t*1.90985932 + .5), a = h*.52359878, q = floor(t*9.54929659 + .5)*.10471976, w = max(px*.8, .0004), g3 = mod(h + 12., 3.) < .5 ? 1.7 : 1.;
  float m = smoothstep(w*2., w*.5, abs(t - a)*R - .0005*g3)*smoothstep(.0008, 0., abs(R - .3035) - .0085); m = max(m, .5*smoothstep(w*2., w*.5, abs(t - q)*R)*smoothstep(.0008, 0., abs(R - .3085) - .0035)); m = max(m, .42*smoothstep(w*2., w*.4, abs(R - .3125)));
  vec2 n = (g - .333*vec2(sin(a), cos(a)))/.03; if (max(abs(n.x), abs(n.y)) < .5) m = max(m, textureLod(uNumeros, vec2((mod(h + 12., 12.) + n.x + .5)/12., n.y + .5), clamp(log2(max(px/.03*96., 1.)), 0., 5.)).a); return m; }
vec3 cosa(vec3 c, vec3 d, vec4 k, float i, float px){ if (k.w <= 0.) return c; vec3 x = normalize(cross(vec3(0., 1., 0.), k.xyz)), y = cross(k.xyz, x); vec2 q = vec2(-dot(d, x), dot(d, y))/k.w; if (max(abs(q.x), abs(q.y)) > .5) return c; vec4 t = textureLod(uAtlas, vec2((q.x + .5 + i)/6., q.y + .5), clamp(log2(max(px/k.w*170., 1.)), 0., 7.)); float b = px/k.w, e = mix(max(abs(q.x), abs(q.y)), length(q), smoothstep(.08, .3, b)); return mix(c, t.rgb*uFuerza, t.a*(1. - smoothstep(.3, 1.1, b))*(1. - smoothstep(.5 - clamp(b*1.6, .1, .5), .5, e))); }
void main(){
  float lado = vU.x < 0. ? -1. : 1.; vec4 L = lado < 0. ? uLados[0] : uLados[1]; vec2 c = vec2(lado*uOjo.x*(1. - uJunta), uOjo.y), q = (vU - c)/uOjo.z; float r = length(q), aa = 1.5*uPx/uOjo.z;
  vec3 col = vec3(.0035, .003, .005); float dentro = smoothstep(1., 1. - aa*1.5, r)*uAbre;
  float p0 = uPx/uOjo.z*uZoom*.8, px = p0 + L.z*(.75 + .5*r); vec2 q1 = q*uZoom*(1. + .05*r*r) + L.xy; vec3 d = normalize(uMira*vec3(q1, -1.)), v = vec3(0.);
  // lo que lleva derivadas va delante y para todos los puntos: lo demás se salta fuera del círculo, y se escribe una vez aunque se mire por cuatro sitios
  #if MUESTRAS > 1
    float p1 = p0 + (px - p0)*.62; vec4 Q[MUESTRAS]; vec3 E[MUESTRAS], D[MUESTRAS];
    for (int j = 0; j < MUESTRAS; j++) { float a = 2.39996*float(j) + 1.; E[j] = normalize(uMira*vec3(q1 + vec2(cos(a), sin(a))*L.z*(.35 + .22*float(j)), -1.)); Q[j] = curvas(E[j]); D[j] = clamp(fwidth(Q[j].xyz)*p1/p0, vec3(1e-5), vec3(3.)); }
  #else
    vec4 Q = curvas(d); vec3 D = clamp(fwidth(Q.xyz)*px/p0, vec3(1e-5), vec3(3.));
  #endif
  if (r < 1.) {
    #if MUESTRAS > 1
      for (int j = uCero; j < MUESTRAS; j++) v += pinta(E[j], Q[j], D[j], p1); v /= float(MUESTRAS);
    #else
      v = pinta(d, Q, D, px);
    #endif
    for (int i = uCero; i < 6; i++) v = cosa(v, d, uCosas[i], float(i), px);
    if (uReloj > .001) v += vec3(.80, .66, 1.)*uFuerza*(.8*uReloj*esfera(d, px));
    float borde = smoothstep(1., .80, r), cruz = max(smoothstep(aa*1.1, 0., abs(q.x))*step(.93, abs(q.y)), smoothstep(aa*1.1, 0., abs(q.y))*step(.93, abs(q.x))); col = mix(col, v*(.25 + .75*borde) + vec3(.012, .006, .022)*(1. - borde), dentro); col += vec3(.6, .25, 1.)*exp(-pow((r - .985)*38., 2.))*.10*dentro; col += vec3(.9, .55, .3)*cruz*.35*dentro; }
  gl_FragColor = vec4(col, 1.);
}`;
const VL = 'varying vec2 vU; uniform vec2 uPantalla; void main(){ vU = position.xy*uPantalla; gl_Position = vec4(position.xy, -.999, 1.); }';

/**
 * crearAbismo(S, { hacia, alza, gira, dista, borde, fuerza, ventana }) → { boveda, lente, hacia, sombra }
 *   hacia: dónde está; alza: grados que se mira el disco por encima; gira: cuánto se ladea; dista y borde: a cuánto está y hasta dónde llega el disco, en radios del agujero.
 */
function base(S, { hacia = [0, 0, -1], alza = 9, gira = 0, dista = 15, borde = 8.6, fuerza = 1, ventana = null }) {
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), H = V3(...hacia).normalize(), E = H.clone().negate(), dcha = V3().crossVectors(H, V3(0, 1, 0)).normalize(), sube = V3().crossVectors(dcha, H).normalize(), a = alza * PI / 180, g = gira * PI / 180;
  const N = E.clone().multiplyScalar(sin(a)).addScaledVector(sube, cos(a) * cos(g)).addScaledVector(dcha, cos(a) * sin(g)).normalize(), X = V3().crossVectors(N, E).normalize(), Z = V3().crossVectors(X, N).normalize(), u = value => ({ value });
  const comun = { uTabla: u(S.horno ? null : tabla(dista)), uRuido: u(S.horno ? null : ruidoTex(256)), uE: u(E), uN: u(N), uX: u(X), uZ: u(Z), uM: u(new THREE.Vector4(critico(dista), 1 / 3, 1 / borde, 0)), uVentana: u(new THREE.Vector4(0, -1, 0, 0)), uT: S.uniformes?.uTiempo || u(0), uCero: u(0), uFuerza: u(fuerza) };
  if (ventana) { const v = V3(...ventana).normalize(); comun.uVentana.value.set(v.x, v.y, v.z, 5); }
  return { comun, hacia: H, sombra: critico(dista), dcha, sube, eje: N };
}
export function crearAbismo(S, op = {}) {
  const A = base(S, op), { comun } = A;
  const boveda = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2, 6, 6, 6).rotateX(.3711).rotateY(.6173), new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: F, uniforms: comun, side: THREE.BackSide, depthWrite: false, toneMapped: false })); boveda.frustumCulled = false; boveda.renderOrder = -100;
  return { boveda, ...A };
}
/** El Abismo suelto, en un cuadro de lado 2 que siempre mira a la cámara: para verlo crecer desde la cabina. `abre`: cuánto abarca de centro a borde, en radianes. */
export function abismoSuelto({ abre = .6, ...op } = {}) {
  const t = { value: 0 }, A = base({ uniformes: { uTiempo: t } }, { alza: 11, gira: -9, ...op }), u = value => ({ value }), m = new THREE.ShaderMaterial({
    defines: { SUELTO: 1 }, uniforms: { ...A.comun, uH: u(A.hacia), uDcha: u(A.dcha), uSube: u(A.sube), uAbre: u(abre) }, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: 'varying vec2 vU; void main(){ vU = position.xy; vec4 c = modelViewMatrix*vec4(0., 0., 0., 1.); gl_Position = projectionMatrix*(c + vec4(position.xy*length(modelMatrix[0].xyz), 0., 0.)); }',
    fragmentShader: `varying vec2 vU; uniform vec3 uH, uDcha, uSube; uniform float uAbre; ${VER}
void main(){ float r = length(vU); if (r > 1.) discard; vec3 c = elAbismo(normalize(uH + (uDcha*vU.x + uSube*vU.y)*uAbre), max(length(fwidth(vU))*.71*uAbre, 1e-4), 1.); float b = smoothstep(1., .84, r); gl_FragColor = vec4(c*b, (1. - deja)*b); }` }), malla = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
  malla.frustumCulled = false; const t0 = performance.now(); malla.onBeforeRender = () => { t.value = (performance.now() - t0) / 1000; }; return malla;
}
/** El cristal del catalejo. `lados[0]` y `lados[1]`: { x, y (hacia dónde se le va), borroso } de cada ojo; `junta`, de 0 a 1. */
export function crearLente(S, abismo, atlas, numeros = null) {
  const u = value => ({ value }), L = [new THREE.Vector4(), new THREE.Vector4()], fuerza = u(abismo.comun.uFuerza.value * .55), cosas = Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -1, 0)), uni = { ...abismo.comun, uFuerza: fuerza, uM: u(abismo.comun.uM.value.clone()), uOjo: u(new THREE.Vector4(.5, 0, .46, 0)), uLados: u(L), uMira: u(new THREE.Matrix3()), uZoom: u(.16), uJunta: u(0), uAbre: u(0), uPx: u(.002), uPantalla: u(new THREE.Vector2(1, 1)), uCosas: u(cosas), uAtlas: u(atlas), uNumeros: u(numeros), uReloj: u(0), uDcha: u(abismo.dcha), uSube: u(abismo.sube) };
  const malla = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: VL, fragmentShader: FL, defines: { MUESTRAS: S.calidad === 'bajo' ? 1 : 4 }, uniforms: uni, depthFunc: THREE.AlwaysDepth, toneMapped: false })); malla.frustumCulled = false; malla.renderOrder = 40; malla.visible = false;
  const yo = {
    malla, lados: L, cosas, uni, get visible() { return malla.visible; }, set visible(v) { malla.visible = v; },
    /** `q`: hacia dónde se mira (Quaternion). `campo`: radio de lo que se ve, en radianes. */
    pon(q, campo, junta, abre) { const c = S.camara, el = c?.aspect || 1.6, alto = S.uniformes?.uAltoPx?.value || innerHeight || 720; uni.uMira.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q)); uni.uZoom.value = tan(campo); uni.uJunta.value = junta; uni.uAbre.value = abre; uni.uPantalla.value.set(el, 1); uni.uPx.value = 2 / alto; const r = min(.80, el * .46), dos = min(.80, el * .46); uni.uOjo.value.set(min(el * .5, dos * 1.06), 0, r + (min(.92, el * .92) - r) * junta, 0); },
  };
  return yo;
}
