// La boca de un agujero de gusano: una bola por la que se ve otro sitio. La luz se dobla con la fórmula de Ellis, sin bucles: una integral elíptica en dos medias.
// Al otro lado no hay estrellas: hay puertas entreabiertas, armarios y cajas, cada uno con su luz.
import * as THREE from 'three';
const VERT = 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }';
const FRAG = /* glsl */`
varying vec3 vW; uniform vec3 uCentro; uniform float uRadio, uT, uAviva; uniform sampler2D uRuido;
float h1(vec2 p){ p = fract(p*vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y)*p.x); }
vec3 puertas(vec2 u, float e, float cara){   // cada casilla, una puerta o nada
  vec2 g = u*e, c = floor(g); float w = max(fwidth(g.x) + fwidth(g.y), 1e-4)*.7, a = h1(c + cara*17.3), b = h1(c + cara*17.3 + 41.7), k = h1(c + 7.1 + cara*3.); if (a > .46) return vec3(0.);
  vec2 q = fract(g) - .5 - (vec2(b, k) - .5)*.5; float an = (k - .5)*2.4 + uT*(a - .23)*.12, s = sin(an), co = cos(an); q = mat2(co, -s, s, co)*q; float t = .05 + b*.10; vec2 m = vec2(t, t*(b > .5 ? 1.9 : 1.05));
  vec2 r = abs(q) - m; float d = max(r.x, r.y), marco = smoothstep(w, -w, d), hueco = smoothstep(w, -w, max(abs(q.x + m.x*(.25 + .5*a)) - m.x*(.5 - .4*a), r.y + m.y*.12));
  vec3 luz = mix(vec3(1., .72, .38), vec3(.55, .95, 1.), step(.33, a)); return (vec3(.05, .07, .10)*marco + luz*hueco*(1.1 + .5*sin(uT*.7 + b*40.)) + luz*.05*exp(-max(d, 0.)*22.))*smoothstep(1.2, .3, w*3.);
}
vec3 otroLado(vec3 d){
  vec3 a = abs(d); vec2 u; float cara; if (a.y > a.x && a.y > a.z) { u = d.xz/a.y; cara = 1. + step(0., d.y); } else if (a.x > a.z) { u = d.zy/a.x; cara = 3. + step(0., d.x); } else { u = d.xy/a.z; cara = 5. + step(0., d.z); }
  vec3 w = d*d; w *= w; w /= w.x + w.y + w.z; float n = texture2D(uRuido, d.zy*.35 + uT*.002).r*w.x + texture2D(uRuido, d.xz*.35 + .3).r*w.y + texture2D(uRuido, d.xy*.35 + .7).r*w.z;
  vec3 c = mix(vec3(.010, .030, .050), vec3(.05, .20, .24), smoothstep(.35, .75, n)) + vec3(.30, .16, .05)*smoothstep(.55, .85, n)*.7; return c + puertas(u, 3.1, cara)*.9 + puertas(u + 3.7, 6.3, cara + 9.)*.55;
}
void main(){
  vec3 ro = (cameraPosition - uCentro)/uRadio, rd = normalize(vW - cameraPosition); float D = max(length(ro), 1.0004); vec3 er = ro/D; float cr = dot(rd, er); vec3 et = rd - er*cr; float st = length(et); et /= max(st, 1e-5);
  float b = min(D*st, .9998), g = sqrt(1. - b*b), a1 = (1. + g)*.5, a2 = (a1 + sqrt(g))*.5, fi = b*(1.5708/a2)*(1. + .6366*atan(sqrt(D*D - 1.)));   // K(b) por la media aritmético-geométrica
  vec3 d = -er*cos(fi) + et*sin(fi), c = otroLado(d); float borde = smoothstep(.90, .995, b), cerco = exp(-(1. - b)*(1. - b)*2600.) + .16*exp(-(1. - b)*16.);
  c = mix(c, vec3(.07, .16, .20), borde*.75) + mix(vec3(.45, .85, 1.), vec3(1., .75, .45), .5 + .5*sin(uT*.31 + dot(vW, vec3(.7, .4, .2))))*cerco*(1.1 + .25*sin(uT*1.7));
  gl_FragColor = vec4(min(c*(1. + uAviva), vec3(24.)), 1.);
}`;
const HALO = 'varying vec2 vU; uniform vec3 uCentro; uniform float uRadio; void main(){ vU = position.xy*2.; vec4 c = viewMatrix*vec4(uCentro, 1.); c.xy += position.xy*uRadio*4.6; gl_Position = projectionMatrix*c; }';
const HALOF = 'varying vec2 vU; uniform float uAviva; void main(){ float r = length(vU)*2.3; if (r < .94) discard; float f = max(r - 1., 0.), c = .20*exp(-f*5.5)*smoothstep(1.3, .5, f); gl_FragColor = vec4(vec3(.35, .75, .9)*c*(1. + uAviva), 0.); }';

/** crearAgujero(S, { centro: [x, y, z], radio, zona }) → { malla, halo, aviva(v) } */
export function crearAgujero(S, { centro, radio = 3, zona = '' }) {
  const C = new THREE.Vector3(...centro), u = value => ({ value }), uAviva = u(0), ruido = S.uniformes?.uRuido, tex = ruido?.value || null;
  const uni = { uCentro: u(C), uRadio: u(radio), uT: S.uniformes?.uTiempo || u(0), uAviva, uRuido: u(tex) };
  const malla = new THREE.Mesh(new THREE.SphereGeometry(radio, 56, 36), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: uni, toneMapped: false })); malla.position.copy(C);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ vertexShader: HALO, fragmentShader: HALOF, uniforms: uni, toneMapped: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); halo.frustumCulled = false;
  S.propio(malla, { zona }); S.propio(halo, { zona }); return { malla, halo, centro: C, radio, aviva(v) { uAviva.value = v; }, pon(t) { uni.uRuido.value = t; } };
}

/** El mismo agujero sin sitio alrededor, para verlo desde la cabina: un objeto de radio 1 que se puede mover, girar y agrandar. */
export function agujeroSuelto() {
  const n = 64, D = new Uint8Array(n * n * 4), az = Array.from({ length: 3 }, (_, k) => { let r = 7 + k * 31; const m = 5 << k, l = Array.from({ length: m * m }, () => (r = (r * 16807) % 2147483647) / 2147483647); return (x, y) => { const a = x * m, b = y * m, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, e = u * u * (3 - 2 * u), f = v * v * (3 - 2 * v), q = (p, w) => l[(p % m) + (w % m) * m]; return (q(i, j) * (1 - e) + q(i + 1, j) * e) * (1 - f) + (q(i, j + 1) * (1 - e) + q(i + 1, j + 1) * e) * f; }; });
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = az[0](x / n, y / n) * .55 + az[1](x / n, y / n) * .3 + az[2](x / n, y / n) * .15; D.fill(255 * v, (y * n + x) * 4, (y * n + x) * 4 + 4); }
  const tex = new THREE.DataTexture(D, n, n); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const C = new THREE.Vector3(), u = value => ({ value }), uni = { uCentro: u(C), uRadio: u(1), uT: u(0), uAviva: u(0), uRuido: u(tex) }, t0 = performance.now(), g = new THREE.Group();
  const malla = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 26), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: uni, toneMapped: false })), halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ vertexShader: HALO, fragmentShader: HALOF, uniforms: uni, toneMapped: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); halo.frustumCulled = false;
  malla.onBeforeRender = halo.onBeforeRender = () => { const e = malla.matrixWorld.elements; C.setFromMatrixPosition(malla.matrixWorld); uni.uRadio.value = Math.hypot(e[0], e[1], e[2]); uni.uT.value = (performance.now() - t0) / 1000; }; g.add(malla, halo); return g;
}
