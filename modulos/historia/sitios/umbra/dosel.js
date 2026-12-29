// dosel.js · Dosel, uno de los dos mundos que nadie ha vuelto a encontrar. Está en el cielo de Umbra, donde su dibujo en el Atlas, y pasa con él lo que con todo lo soñado: si se le mira de frente, se va.
import * as THREE from 'three';

const G = Math.PI / 180, lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const FRAG = /* glsl */`varying vec2 vU; uniform float uVe, uTiempo, uSueno; uniform sampler2D tGrano;
float gr(vec2 p){ return texture2D(tGrano, p).w; }
/** Un lago redondo: lo que falta para llegar a su orilla. */
float lago(vec2 q, vec3 k, float a){ return 1. - smoothstep(.90, 1.02, length((q - k.xy)*vec2(1., 1.12))/k.z + (a - .5)*.5); }
void main(){
  vec2 p = vU; vec4 c = vec4(0.);
  // el mundo: crema y violeta, con tres lagos redondos
  vec2 q = p + vec2(0., .14); float r = length(q), px = fwidth(r) + 1e-5, den = 1. - smoothstep(1. - px*1.5, 1. + px*.5, r), z = sqrt(max(1. - r*r, 0.)); vec3 n = vec3(q, z), m = vec3(n.x*.95 + n.y*.31, n.y*.95 - n.x*.31, n.z);
  float lon = atan(m.x, max(m.z, 1e-3)), lat = asin(clamp(m.y, -1., 1.)); vec2 uv = vec2(lon*.13 + uTiempo*.0012, lat*.21);
  float a = gr(uv*.9 + .13)*.55 + gr(uv*vec2(2.1, 2.9) + .41)*.30 + gr(uv*vec2(5.3, 7.1) + .77)*.15, ba = .5 + .5*sin(lat*8.5 + (a - .5)*7.); vec3 col = mix(vec3(.30, .17, .58), vec3(.98, .78, .55), smoothstep(.22, .92, ba*.62 + a*.46)); col = mix(col, vec3(.99, .93, .84), smoothstep(.62, .86, a)*.5);
  float la = max(lago(q, vec3(-.36, .32, .165), a), max(lago(q, vec3(-.55, -.16, .20), a), lago(q, vec3(-.08, -.40, .235), a))); col = mix(col, vec3(.05, .42, .50) + vec3(.10, .30, .28)*gr(uv*6. + uTiempo*.004), la);
  float li = clamp(dot(n, normalize(vec3(-.58, .46, .67))), 0., 1.); col = col*(.045 + 1.25*li) + vec3(.9, .95, 1.)*la*pow(clamp(dot(n, normalize(vec3(-.36, .28, .89))), 0., 1.), 90.)*.35 + vec3(.52, .42, .98)*pow(clamp(1. - z, 0., 1.), 2.6)*(.10 + .75*li);
  c = vec4(col, 1.)*den; c.rgb += vec3(.42, .33, .86)*exp(-max(r - 1., 0.)*6.5)*(1. - den)*.30*(.5 + .5*dot(normalize(q + 1e-4), vec2(-.78, .62)));
  // el dosel: una cúpula de tela, con su cenefa, y dos cortinas recogidas que son de lluvia
  float x = abs(p.x), bo = 1.40 - .118*x*x, cu = 2.02 - .100*x*x - .040*x*x*x*x, en = smoothstep(1.90, 1.86, x); float ab = (p.x)/(2.35 - p.y*.55), pl = .5 + .5*cos(ab*46.);
  { float y = p.y, ti = y + .36, xi = ti > 0. ? mix(1.60, .52, pow(smoothstep(0., 1.72, ti), 1.25)) : mix(1.60, 1.22, smoothstep(0., -1.15, ti)), xo = 1.885 - .10*exp(-ti*ti*9.), an = max(xo - xi, .02), u = (x - xi)/an, dt = smoothstep(-.012, .012, u*an)*smoothstep(1., .985, u)*smoothstep(bo, bo - .02, y);
    float fo = .5 + .5*cos(u*38. + sin(y*2.3 + uTiempo*.35 + p.x)*.8), sb = smoothstep(-.55, -1.75, y), s1 = gr(vec2(u*2.6 + p.x*.1, y*.052 + uTiempo*.050)), s2 = gr(vec2(u*5.7 + .5, y*.11 + uTiempo*.095)), ll = smoothstep(.50, .72, s1*.55 + s2*.45); vec3 te = mix(vec3(.045, .11, .25), vec3(.30, .62, .86), fo*fo) + vec3(.55, .85, 1.)*ll*(.22 + 1.1*sb); te *= .55 + .55*smoothstep(-1.6, 1.2, y);
    float al = dt*mix(.86, .06 + ll*.94, sb)*(1. - smoothstep(-1.70, -2.30, y)); c = vec4(te*al, al) + c*(1. - al); float w = ti/.045, la2 = exp(-min(w*w, 60.))*dt; c = vec4(vec3(1.10, .78, .34)*la2, la2) + c*(1. - la2); }
  { float t = smoothstep(bo - .01, bo + .01, p.y)*smoothstep(cu + .008, cu - .008, p.y)*en, k = clamp((p.y - bo)/max(cu - bo, .05), 0., 1.); vec3 te = mix(vec3(.16, .09, .40), vec3(.60, .42, .92), pl*.75 + .15)*(.35 + .65*k) + vec3(1., .74, .40)*exp(-k*9.)*.35; float al = t*.90; c = vec4(te*al, al) + c*(1. - al); }
  { float on = .070*abs(sin(p.x*8.2)), ba2 = bo - .13 - on, t = smoothstep(ba2 - .008, ba2 + .008, p.y)*smoothstep(bo + .012, bo, p.y)*en; vec3 te = mix(vec3(.55, .33, .10), vec3(1.15, .82, .38), .35 + .65*(.5 + .5*cos(p.x*16.4)))*(.75 + .5*smoothstep(bo - .2, bo, p.y)); c = vec4(te*t, t) + c*(1. - t); float w = (p.y - ba2)/.012, hi = exp(-min(w*w, 60.))*en; c.rgb += vec3(1.2, .9, .5)*hi*.8; }
  { vec2 b = p - vec2(0., 2.08); float d = length(b), e = abs(b.x) + abs(b.y); c.rgb += vec3(1.3, .95, .5)*(smoothstep(.075, .045, d) + .22*exp(-e*9.)); }
  // al irse se deshace en granos, y al volver se junta igual
  float g = gr(p*.31 + .2)*.55 + gr(p*1.7)*.45, k = smoothstep(g - .10, g + .10, uVe*1.24 - .12), fi = 4.*k*(1. - k); c = c*k + vec4(vec3(1., .78, .45)*fi*clamp(c.a, 0., 1.)*.5, 0.); c *= 1. - uSueno; if (max(c.a, c.r) < .002) discard; gl_FragColor = vec4(min(c.rgb*uBrillo, 12.), c.a);
}`;

/**
 * Dosel en el cielo. `k`: 0, no está; 1, puede verse. Hacia dónde: `az` y `alto`, en grados, los mismos que en el Atlas; `radio`, el del mundo.
 * Cada fotograma: `ve` (cuánto se ve ahora), `visto` (segundos que lleva viéndose de reojo y dentro de la pantalla) y `caidas` (veces que se ha ido por mirarlo).
 */
export function crearDosel(S, suelo, { az = 262, alto = 24, radio = 7.2 } = {}) {
  const d = new THREE.Vector3(Math.cos(az * G) * Math.cos(alto * G), Math.sin(alto * G), Math.sin(az * G) * Math.cos(alto * G)), uVe = { value: 0 }, L = 2.45, m = new THREE.ShaderMaterial({ uniforms: { ...S.uniformes, tGrano: suelo.comun.tGrano, uSueno: suelo.comun.uSueno, uVe, uBrillo: { value: 0.62 }, uDir: { value: d }, uTam: { value: Math.tan(radio * G) * L } }, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `uniform vec3 uCam, uDir; uniform float uTam; varying vec2 vU; void main(){ vU = position.xy*${L.toFixed(2)}; vec3 x = normalize(cross(uDir, vec3(0., 1., 0.))), y = cross(x, uDir); gl_Position = projectionMatrix*viewMatrix*vec4(uCam + (uDir + (x*position.x + y*position.y)*uTam)*900., 1.); gl_Position.z = gl_Position.w*.9999975; }`, fragmentShader: 'uniform float uBrillo;\n' + FRAG });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; q.renderOrder = -39; q.visible = false; S.propio(q); const v = new THREE.Vector3();
  const o = { malla: q, dir: d, k: 0, ve: 0, visto: 0, caidas: 0, frente: false, suelta: 0, paso(dt, dormido) {
    if (o.k <= 0 || dormido) { o.ve = Math.max(0, o.ve - dt * 2); uVe.value = o.ve; q.visible = o.ve > 0.002; return; }
    const c = S.camara, vf = Math.tan(c.fov * Math.PI / 360), hf = vf * c.aspect, e = Math.min(1, Math.atan(Math.min(vf, hf)) / 0.56), an = Math.max(0, Math.acos(lim(S.capitan.mira.dot(d), -1, 1)) - radio * G * 1.15); if (o.frente ? an > 0.24 * e : an < 0.135 * e) { o.frente = !o.frente; o.suelta = 0; if (o.frente && o.ve > 0.3) { o.caidas++; S.emitir('dosel', { paso: 'cae', veces: o.caidas }); } } o.suelta += dt;
    const va = o.k > 0 && !o.frente && o.suelta > 0.15; o.ve = va ? Math.min(1, o.ve + dt / 1.5) : Math.max(0, o.ve - dt / 0.55); uVe.value = o.ve; q.visible = o.ve > 0.002; if (o.ve > 0.7) c.updateMatrixWorld(); v.copy(d).multiplyScalar(900).add(c.position).project(c); if (o.ve > 0.7 && v.z < 1 && Math.abs(v.x) < 0.98 && Math.abs(v.y) < 0.98) o.visto += dt;
  } }; return o;
}
