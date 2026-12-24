// planeta.js · Thalassa desde la órbita, a la manera de las fotos de la Tierra desde la estación espacial: océano, frentes de nubes
// con relieve y sombra, ciclones, archipiélagos con arrecifes, reflejo del sol en el mar, atmósfera fina, crepúsculo y,
// en la noche, plancton luminoso y tormentas eléctricas.
// El planeta se ve siempre desde el mismo sitio, así que no hay malla: cada píxel lanza su rayo contra la esfera. Lo caro
// (nubes arrastradas por el viento, islas) se hornea una vez en una franja de mapa que va pasando bajo la nave.
import * as THREE from 'three';
import { RUIDO, crearHorno, compartido } from './cielo.js';

const VERT_PLANO = 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }';
const FRANJA = { l0: -0.57, l1: 1.07, f0: -0.56, f1: 0.56 };   // longitud (hacia proa) y latitud (hacia estribor) respecto a la órbita, en radianes

const PUNTO = /* glsl */`
uniform vec4 uMapa; uniform vec2 uTam;
vec3 punto(){ vec2 uv = gl_FragCoord.xy/uTam; float la = mix(uMapa.x, uMapa.y, uv.x), fi = mix(uMapa.z, uMapa.w, uv.y); return vec3(cos(fi)*cos(la), sin(fi), cos(fi)*sin(la)); }
vec3 en(float la, float fi){ return vec3(cos(fi)*cos(la), sin(fi), cos(fi)*sin(la)); }
`;

// ---------- nubes: se coloca el punto y se le hace retroceder por un campo de viento (rotores, ciclones, cizalla); allí se lee el ruido
const GLSL_NUBES = /* glsl */`
float corriente(vec3 p){ return R1(p*3.6 + 3.)*1.0 + R1(MR*p*8.3 + 1.)*.40 + R1(p*19. + 11.)*.13; }
vec3 viento(vec3 p){ const float e = .026; float a = corriente(p);
  vec3 g = vec3(corriente(p + vec3(e, 0., 0.)) - a, corriente(p + vec3(0., e, 0.)) - a, corriente(p + vec3(0., 0., e)) - a)/e;
  return cross(p, g) + cross(vec3(0., 1., 0.), p)*(.34*sin(p.y*17. + 1.)); }
vec3 gira(vec3 p, vec3 c, float a){ return p*cos(a) + cross(c, p)*sin(a) + c*dot(c, p)*(1. - cos(a)); }
vec3 ciclon(vec3 p, vec3 c, float s, float A, inout float cob, inout float ojo){
  float r = length(p - c)/s; if (r > 5.) return p;
  cob += .46*exp(-r*r*.55) - .20*exp(-pow(r - 2.5, 2.)*1.4); ojo += exp(-r*r*150.);
  return gira(p, c, A*exp(-r*.95) + A*.22*exp(-r*r*8.)); }
void main(){
  vec3 p = punto(), q = p; float cob = 0., ojo = 0.;
  q = ciclon(q, en(-.085, .175), .056,  4.4, cob, ojo);
  q = ciclon(q, en( .640, .215), .070,  4.6, cob, ojo);
  q = ciclon(q, en( .330, .400), .046,  3.6, cob, ojo);
  q = ciclon(q, en( .300, -.29), .050, -3.8, cob, ojo);
  vec3 qm = q; for (int i = 0; i < 10; i++) { q = normalize(q - viento(q)*.0068); if (i == 3) qm = q; }
  vec3 q2 = q; for (int i = 0; i < 6; i++) q2 = normalize(q2 - viento(q2)*.011);
  // cobertura sinóptica (frentes y claros grandes), masas intermedias algo arrastradas y grano fino sin arrastrar: la turbulencia pequeña se rehace sola
  float gran = fbm(q*3.6 + 8., 5), medio = fbm(qm*13. + 2., 6);
  vec3 pf = p + (R4(p*55.).xyz - .5)*.008; float fina = fbm(pf*85. + 9., 7);
  cob += (gran - .5)*2.15; cob -= .34*exp(-pow(length(p - en(.150, .185))/.085, 2.));   // claro de nubes donde se refleja el sol al salir
  // donde el aire está tranquilo, campos de cúmulos en celdas, alineados en calles
  vec3 pc = p + (R4(p*40.).xyz - .5)*.016;
  float cel = celdas(pc*120.)*.60 + celdas(MR*pc*265. + 3.)*.40;
  float calma = smoothstep(.10, -.22, cob)*smoothstep(.34, .58, fbm(p*6. + 40., 4));
  float den = .47 + cob*.95 + (medio - .5)*1.15 + (fina - .5)*(.95 - .35*calma);
  den = mix(den, max(den, (cel - .47)*1.55 + (fina - .5)*.8 + (medio - .5)*.5), calma);
  den -= ojo*1.6;
  float baja_ = clamp(den, 0., 1.);
  // convección: torres brillantes en los frentes y paredes del ojo
  float conv = smoothstep(.50, .74, fbm(qm*26. + 33., 6) + cob*.22)*smoothstep(.55, 1., den);
  // cirros: velos largos peinados por el viento en altura
  float cir = pow(smoothstep(.42, .80, fbm(q2*13. + 21., 4)*.72 + fina*.28), 1.6)*smoothstep(.46, .70, fbm(q2*4.4 + 60., 4) + cob*.10);
  float gr = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)))*43758.5453) - .5)/255.;
  gl_FragColor = vec4(baja_, clamp(cir*1.5, 0., 1.), conv, smoothstep(.40, .66, gran)) + gr;
}`;

// ---------- suelo: altura (nivel del mar 0,5), plancton, variedad de terreno y rugosidad del mar
const GLSL_SUELO = /* glsl */`
void main(){
  vec3 p = punto(); vec3 w = R4(p*9.).xyz - .5; w += .5*(R4(p*22. + w).xyz - .5);
  float zona = 0.; zona += exp(-pow(length(p - en( .040, .070))/.095, 2.))*.9; zona += exp(-pow(length(p - en( .330, .120))/.120, 2.))*.8;
  zona += exp(-pow(length(p - en(-.180, .250))/.080, 2.))*.7; zona += exp(-pow(length(p - en( .620, -.06))/.110, 2.)); zona += exp(-pow(length(p - en( .860, .200))/.120, 2.))*.9;
  float arco = crestas(p*13. + w*1.1 + 6., 3);
  float h = fbm(p*88. + w*2.2, 7)*.60 + fbm(p*260. + w*2., 5)*.13 + arco*.19*zona + zona*.060 - .545;   // > 0: tierra
  float alt = clamp(.5 + h*2.2, 0., 1.);
  vec3 c = p; for (int i = 0; i < 3; i++){ const float e = .012; float a = fbm(c*16., 2); vec3 g = vec3(fbm((c + vec3(e, 0., 0.))*16., 2) - a, fbm((c + vec3(0., e, 0.))*16., 2) - a, fbm((c + vec3(0., 0., e))*16., 2) - a)/e; c = normalize(c - cross(c, g)*.0065); }
  float plan = pow(crestas(c*15. + 50., 6), 1.4)*smoothstep(.42, .66, fbm(p*6. + 70., 4) + zona*.10);
  float mar = fbm(c*21. + 13., 4)*.7 + fbm(p*130. + 3., 4)*.3;
  gl_FragColor = vec4(alt, clamp(plan*1.7, 0., 1.), fbm(p*160. + 5., 5), mar) + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)))*43758.5453) - .5)/255.;
}`;

// ---------- detalle repetible: borde de cúmulos (R), jirones (G), relieve fino (B), fibras de cirro (A)
const GLSL_DETALLE = /* glsl */`
float nodo(vec2 i, float f, float z){ return texelFetch(uR, ivec3(ivec2(mod(i, min(f, 64.))), int(z)), 0).x; }
float rep(vec2 u, float f, float z){ vec2 x = u*f, i = floor(x), t = x - i; t = t*t*(3. - 2.*t); return mix(mix(nodo(i, f, z), nodo(i + vec2(1., 0.), f, z), t.x), mix(nodo(i + vec2(0., 1.), f, z), nodo(i + 1., f, z), t.x), t.y); }
void main(){
  vec2 u = gl_FragCoord.xy/uTam; float a = 0., b = 0., c = 0., d = 0., am = .5, t = 0.;
  vec2 w = vec2(rep(u, 8., 3.), rep(u, 8., 9.)) - .5;
  for (int i = 0; i < 6; i++){ float f = 8.*pow(2., float(i)); vec2 s = u + w*.10/(1. + float(i)); a += am*abs(2.*rep(s, f, 1. + float(i)*5.) - 1.); b += am*rep(s, f, 32. + float(i)*4.); c += am*rep(u, f*2., 51. + float(i)*2.); d += am*rep(vec2(s.x, s.y*4.), f, 40. + float(i)*3.); t += am; am *= .55; }
  gl_FragColor = vec4(1. - a/t*1.5, b/t, c/t, d/t);
}`;

const GLSL_ATMOSFERA = /* glsl */`
const float H = .0040; const vec3 BR = vec3(.235, .455, 1.); const vec3 BX = vec3(.018, .046, .100);
float masa(float mu){ return 1./sqrt(mu*mu + .64*H); }
vec3 solEn(float mu){ return exp(-BX*.62*masa(max(mu, 0.)))*smoothstep(-.055, .075, mu); }       // color de la luz que llega al suelo
vec3 solAlto(float mu){ return exp(-BX*.46*masa(max(mu + .035, 0.)))*smoothstep(-.17, .13, mu); }  // y la que alcanza las capas altas
`;

const FRAG = /* glsl */`
precision highp float;
uniform sampler2D tN, tG, tD; uniform vec3 uS, uC, uE1, uE2, uE3, uSol; uniform vec4 uMapa; uniform float uD, uGiro, uT, uLuz, uVer; varying vec3 vD;
#define PI 3.14159265
${GLSL_ATMOSFERA}
float azar1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
vec2 lonlat(vec3 n){ vec3 q = vec3(dot(n, uE1), dot(n, uE2), dot(n, uE3)); return vec2(atan(q.z, q.x) + uGiro, asin(clamp(q.y, -1., 1.))); }
vec2 aUV(vec2 ll){ return (ll - uMapa.xz)/(uMapa.yw - uMapa.xz); }
float cubre(float m, float det){ float c = m + (det - .50)*(.42 + .38*(1. - m))*smoothstep(.10, .42, m); return smoothstep(.44, .86, c); }
void main(){
  vec3 d = normalize(vD); float b = dot(d, uC)*uD, r2 = uD*uD - b*b, r = sqrt(max(r2, 0.)); vec3 col = vec3(0.); float opa = 0.;
  if (b <= 0. || r > 1.075) discard;
  bool toca = r2 < 1.;
  vec3 P = d*(b - sqrt(max(1. - r2, 0.))) - uC*uD, n = normalize(P);
  float mu = dot(n, uS), mv = max(dot(n, -d), 0.), cosf = dot(d, uS), fase = .75*(1. + cosf*cosf);
  float mie = .0596831*(1. - .62*.62)/pow(1. + .62*.62 - 1.24*cosf, 1.5)*4.;
  // coordenadas de mapa también fuera del limbo, para que las derivadas de la textura no salten en el borde
  vec2 ll = lonlat(n), uv = aUV(ll);
  vec4 N = texture2D(tN, uv)*uVer, G = mix(vec4(.22, 0., .5, .45), texture2D(tG, uv), uVer);   // sin hornear: océano limpio; las nubes y las islas aparecen después
  vec2 k = ll*vec2(1., 1.02); vec4 D1 = texture2D(tD, k*7.), D2 = texture2D(tD, k*31. + .37);
  float det = D1.r*.55 + D2.r*.45;
  if (toca) {
    float c0 = cubre(N.r, det), cir = N.g*(.45 + .75*D1.a)*.75;
    // hacia el sol: pendiente de las nubes y sombra que arrojan
    vec3 st = normalize(uS - n*mu); float lejos = .0016*sqrt(max(1. - mu*mu, 0.))/max(mu, .075);
    vec2 u1 = aUV(lonlat(normalize(n + st*.0011))), u2 = aUV(lonlat(normalize(n + st*lejos*.5))), u3 = aUV(lonlat(normalize(n + st*lejos)));
    float m1 = texture2D(tN, u1).r*uVer, m2 = texture2D(tN, u2).r*uVer, m3 = texture2D(tN, u3).r*uVer;
    float det2 = texture2D(tD, k*31. + .37 + (u1 - uv)*30.).r;
    float som = clamp(max(cubre(m2, .52), cubre(m3, .52)*.85), 0., 1.);
    float pend = (N.r - m1)*3.0 + (det - (D1.r*.55 + det2*.45))*.42;
    vec3 Ts = solEn(mu)*uSol, amb = solAlto(mu)*uSol*vec3(.052, .072, .115);
    // --- mar
    float h = G.r - .5 + (D1.b - .5)*.012; float hondo = smoothstep(.000, -.210, h);
    vec3 mar = mix(vec3(.0050, .0230, .0720), vec3(.0060, .0420, .0860), G.a*G.a*1.4); mar = mix(mar, vec3(.010, .085, .095), G.g*.45);
    mar = mix(mix(vec3(.070, .330, .330), vec3(.012, .130, .175), smoothstep(.0, .30, hondo)), mar, smoothstep(.10, .85, hondo)); 
    // --- tierra: playas, selva, roca volcánica
    float s = smoothstep(-.002, .008, h); vec3 tie = mix(vec3(.038, .092, .034), vec3(.115, .130, .060), smoothstep(.35, .70, G.b + h*1.2)); tie = mix(tie, vec3(.095, .072, .066), smoothstep(.075, .17, h)); tie = mix(vec3(.17, .17, .12), tie, smoothstep(.000, .016, h));
    vec3 alb = mix(mar, tie, s);
    vec3 sup = alb*(Ts*max(mu, 0.)*(1. - som*.80) + amb);
    // reflejo del sol en el oleaje, con vetas de viento
    vec3 hv = normalize(uS - d); float nh = max(dot(n, hv), 1e-3), t2 = (1. - nh*nh)/(nh*nh), s2 = .008 + .060*G.a*G.a*G.a + .010*D1.b;
    float F = .02 + .98*pow(1. - max(dot(hv, uS), 0.), 5.), br = F*exp(-t2/s2)/(PI*s2*nh*nh*nh*nh)/(4.*max(mv, .10))*1.7;
    sup += (1. - s)*Ts*min(br, 2.4)*(1. - som*.9)*smoothstep(0., .06, mu);
    // --- nubes
    float esp = .60 + .30*N.b + .16*(N.r - .5), lam = pow(max(mu, 0.), .62)*(.76 + .16*N.b) + pend*(.20 + .55*sqrt(max(mu, 0.)))*smoothstep(-.02, .14, mu);
    vec3 nub = Ts*max(lam, .02*max(mu, 0.))*clamp(esp + .24, 0., 1.05)*(1. - som*.16) + amb*(1.05 + .5*N.b);
    nub *= mix(vec3(1.), vec3(.985, .985, 1.02), c0);
    sup = mix(sup, nub, c0*.985);
    sup = mix(sup, Ts*max(pow(max(mu, 0.), .62)*.78 + pend*.25, 0.) + amb*1.1, clamp(cir, 0., 1.)*.62);
    // --- noche: plancton que brilla y tormentas eléctricas bajo las nubes
    float noche = smoothstep(.045, -.10, mu), claro = 1. - c0*.93;
    sup += mix(vec3(.010, .150, .190), vec3(.150, .035, .170), smoothstep(.45, .75, G.a))*G.g*G.g*noche*claro*(.75 + .25*sin(uT*.35 + ll.x*60.))*.55;
    vec2 cel = floor(ll*vec2(38., 38.)); float az = azar1(cel), tt = uT*.42 + az*17., pul = step(.86, azar1(cel + floor(tt)))*exp(-fract(tt)*9.)*(.6 + .4*sin(fract(tt)*90.));
    vec2 cc = (fract(ll*38.) - .5 - (vec2(azar1(cel + 3.), azar1(cel + 5.)) - .5)*.5)*2.6; sup += vec3(.62, .60, 1.)*pul*exp(-dot(cc, cc)*2.2)*N.b*noche*1.5;
    // --- aire entre la nave y el suelo
    float m = masa(mv); vec3 tau = BR*.082*m, Tv = exp(-tau - .010*m);
    vec3 aire = (1. - exp(-tau))*solAlto(mu)*uSol*fase*.60 + (1. - exp(-.012*m))*solAlto(mu)*uSol*vec3(1., .93, .88)*(.10 + .30*mie);
    col = sup*Tv + aire; opa = 1.;
  } else {
    // --- limbo: el aire de canto, capa sobre capa hasta el negro
    float alt = r - 1.; vec3 nt = normalize(d*b - uC*uD); float ms = dot(nt, uS), cho = 2.*masa(0.);
    vec3 tau = BR*.082*cho*exp(-alt/H); float ta = .012*cho*exp(-alt/(H*.45));
    vec3 S = solAlto(ms + alt*1.6)*uSol; vec3 az = mix(vec3(1.), vec3(.86, .80, 1.18), smoothstep(H*2., H*8., alt));
    col = (1. - exp(-tau))*S*fase*.60*az + (1. - exp(-ta))*S*vec3(1., .93, .88)*(.10 + .30*mie);
    col += vec3(.30, .42, 1.)*S*exp(-alt/(H*4.2))*.030;                                              // velo violeta en lo más alto
    col += vec3(.10, .32, .26)*exp(-pow((alt - .0165)/.0022, 2.))*.030*smoothstep(.25, -.15, ms);     // luminiscencia nocturna
    opa = 1. - exp(-(tau.g + ta)*1.1); col += (azar1(gl_FragCoord.xy) - .5)*.0016;
  }
  gl_FragColor = vec4(max(col, 0.)*uLuz, opa);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * crearPlaneta(renderer, scene, { calidad, sunDir, sol, dir, altura, giro }) → { object, info, listo, update(dt, t), dispose, radioAngular, luzHacia(dir) }
 * dir: hacia el centro del planeta. altura: en radios (0,15 ≈ 950 km a escala de la Tierra). giro: grados por segundo que avanza el suelo.
 */
export function crearPlaneta(renderer, scene, { calidad = 'alta', sunDir, sol = new THREE.Color(1, 0.965, 0.915), dir = new THREE.Vector3(0.02, -0.955, 0.30), altura = 0.15, giro = 0.02, lado } = {}) {
  const horno = compartido(renderer, 'horno', () => crearHorno(renderer));
  const W = lado || (calidad === 'alta' ? 4096 : calidad === 'media' ? 3072 : 2048), H = Math.round(W * (FRANJA.f1 - FRANJA.f0) / (FRANJA.l1 - FRANJA.l0) / 4) * 4;
  const mapas = compartido(renderer, 'thalassa-' + W, () => {
    const rt = (w, h, wrap) => { const t = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, wrapS: wrap, wrapT: wrap === THREE.RepeatWrapping ? wrap : THREE.ClampToEdgeWrapping }); t.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t; };
    const m = { N: rt(W, H, THREE.MirroredRepeatWrapping), G: rt(W / 2, H / 2, THREE.MirroredRepeatWrapping), D: rt(1024, 1024, THREE.RepeatWrapping), vivo: true, avance: 0 };
    const mat = (f, w, h) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, vertexShader: VERT_PLANO, fragmentShader: RUIDO + PUNTO + f, uniforms: { uR: { value: horno.ruido }, uTam: { value: new THREE.Vector2(w, h) }, uMapa: { value: new THREE.Vector4(FRANJA.l0, FRANJA.l1, FRANJA.f0, FRANJA.f1) } } });
    m.listo = (async () => {
      const vivo = () => m.vivo, pasos = [[m.D, GLSL_DETALLE, 512, 0, 0.05], [m.G, GLSL_SUELO, 512, 0.05, 0.30], [m.N, GLSL_NUBES, calidad === 'alta' ? 512 : 384, 0.30, 1]].map(([t, f, ts, a, b]) => { const M = mat(f, t.width, t.height); horno.pide(t, M, vivo); return [t, M, ts, a, b]; });   // los tres programas se piden ya
      let ok = true; for (const [t, M, ts, a, b] of pasos) { ok &&= await horno.cocer(t, M, { tesela: ts, vivo, avance: k => { m.avance = a + (b - a) * k; } }); M.dispose(); }
      return ok;
    })();
    m.listo.then(ok => { m.completo = ok; });
    m.dispose = () => { m.vivo = false; m.N.dispose(); m.G.dispose(); m.D.dispose(); };
    return m;
  });

  const C = dir.clone().normalize(), E1 = C.clone().negate(), E3 = new THREE.Vector3(1, 0, 0).addScaledVector(E1, -E1.x).normalize(), E2 = new THREE.Vector3().crossVectors(E3, E1).normalize();
  if (E2.z < 0) E2.negate();
  const D = 1 + altura, radioAngular = Math.asin(1 / D), borde = Math.asin(Math.min(1, 1.076 / D)) + 0.02;
  const g = new THREE.SphereGeometry(980, 64, 24, 0, Math.PI * 2, 0, Math.min(Math.PI, borde));
  const mat = new THREE.ShaderMaterial({
    vertexShader: 'varying vec3 vD; void main(){ vec4 w = modelMatrix*vec4(position, 0.); vD = w.xyz; gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position, 1.); }', fragmentShader: FRAG,
    side: THREE.BackSide, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, blendEquation: THREE.AddEquation,   // sin tocar el alfa de la imagen
    uniforms: { tN: { value: mapas.N.texture }, tG: { value: mapas.G.texture }, tD: { value: mapas.D.texture }, uS: { value: sunDir.clone().normalize() }, uC: { value: C }, uE1: { value: E1 }, uE2: { value: E2 }, uE3: { value: E3 },
      uSol: { value: sol.clone() }, uMapa: { value: new THREE.Vector4(FRANJA.l0, FRANJA.l1, FRANJA.f0, FRANJA.f1) }, uD: { value: D }, uGiro: { value: 0 }, uT: { value: 0 }, uLuz: { value: 1 }, uVer: { value: mapas.completo ? 1 : 0 } },
  });
  const object = new THREE.Mesh(g, mat); object.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), C); object.frustumCulled = false; object.name = 'thalassa'; object.renderOrder = -5; scene.add(object);
  const v = new THREE.Vector3(), rad = THREE.MathUtils.degToRad(giro);
  return {
    object, radius: 1, dir: C, radioAngular, mapas, listo: mapas.listo, get avance() { return mapas.avance; },
    info: { nombre: 'Thalassa', tipo: 'Mundo oceánico', estrella: { nombre: 'Anfitrite', color: 0xfff2e2 }, lunas: ['Ápside'] },
    /** Cuánta luz manda el planeta desde la dirección `d` (0 noche o cielo, 1 día pleno): para la adaptación del ojo. */
    luzHacia(d) {
      const b = d.dot(C) * D, r2 = D * D - b * b; if (b <= 0 || r2 > 1.02) return 0;
      v.copy(d).multiplyScalar(b - Math.sqrt(Math.max(0, 1 - r2))).addScaledVector(C, -D).normalize(); return Math.min(1, Math.max(0, v.dot(mat.uniforms.uS.value) * 1.9 + 0.04));
    },
    update(dt, t) { if (mapas.completo && mat.uniforms.uVer.value < 1) mat.uniforms.uVer.value = Math.min(1, mat.uniforms.uVer.value + dt / 2.4); mat.uniforms.uGiro.value = t * rad; mat.uniforms.uT.value = t % 3600; },
    dispose() { scene.remove(object); g.dispose(); mat.dispose(); },
  };
}
