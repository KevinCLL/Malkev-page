// cielo.js · El espacio alrededor de La Malkevnia: casi negro, Vía Láctea con polvo, nebulosas, pocas estrellas, sol y la luna Ápside.
// Todo procedural. Lo caro (nebulosas y galaxia) se hornea una vez en un mapa cúbico, por teselas y sin bloquear la página;
// después el cielo entero cuesta una lectura de textura por píxel.
import * as THREE from 'three';
import { adelanto, compilarSinParar, porTandas, relevo } from './ritmo.js';

// ============================================================ ruido en textura 3D (R, G, B: ruido de valor; A: celdas de Worley invertidas)
const NR = 64;
function azar(s) { return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
let datosRuido = null, obraRuido = null, haciendoRuido = null;   // se calculan una vez por página, por partes; cada renderer solo los sube a su textura
function* calculaRuido() {
  const r = azar(20261223), n = NR, d = new Uint16Array(n * n * n * 4), hf = THREE.DataUtils.toHalfFloat;
  const tabla = new Uint16Array(1024); for (let i = 0; i < 1024; i++) tabla[i] = hf(i / 1023);
  const C = 9, cel = new Float32Array(C * C * C * 3); for (let i = 0; i < cel.length; i++) cel[i] = r();
  for (let o = 0; o < d.length; o += 4) { d[o] = tabla[(r() * 1024) | 0]; d[o + 1] = tabla[(r() * 1024) | 0]; d[o + 2] = tabla[(r() * 1024) | 0]; if ((o & 131071) === 131068) yield; }
  // Worley por celdas: los 27 puntos vecinos se juntan una vez por celda y no una por vóxel
  const X = new Float64Array(27), Y = new Float64Array(27), Z = new Float64Array(27), yz = new Float64Array(27), ini = i => Math.ceil(i * n / C);
  for (let iz = 0; iz < C; iz++) for (let iy = 0; iy < C; iy++) { yield; for (let ix = 0; ix < C; ix++) {
    let j = 0;
    for (let c = -1; c < 2; c++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++, j++) { const k = ((((iz + c + C) % C) * C + ((iy + b + C) % C)) * C + ((ix + a + C) % C)) * 3; X[j] = ix + a + cel[k]; Y[j] = iy + b + cel[k + 1]; Z[j] = iz + c + cel[k + 2]; }
    for (let z = ini(iz); z < ini(iz + 1); z++) for (let y = ini(iy); y < ini(iy + 1); y++) {
      const py = y / n * C, pz = z / n * C; for (j = 0; j < 27; j++) { const dy = Y[j] - py, dz = Z[j] - pz; yz[j] = dy * dy + dz * dz; }
      for (let x = ini(ix); x < ini(ix + 1); x++) {
        const px = x / n * C, d0 = X[13] - px; let m = d0 * d0 + yz[13]; for (j = 0; j < 27; j++) if (yz[j] < m) { const dx = X[j] - px, e = dx * dx + yz[j]; if (e < m) m = e; }
        d[((z * n + y) * n + x) * 4 + 3] = tabla[Math.max(0, Math.min(1023, ((1 - Math.sqrt(m)) * 1023) | 0))];
      }
    }
  } }
  return d;
}
/** Para irlo calculando en ratos libres antes de que haga falta (ver `adelanto`, en ritmo.js). */
export const ruidoPrevio = () => obraRuido ||= adelanto(calculaRuido());
/** La textura del ruido y la promesa de que ya está llena: hasta entonces no hay que dibujar nada que la use. */
function texturaRuido() {
  datosRuido ||= ruidoPrevio().valor || null; const n = NR, t = new THREE.Data3DTexture(datosRuido, n, n, n);
  t.type = THREE.HalfFloatType; t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 4; t.needsUpdate = !!datosRuido;
  const lista = datosRuido ? Promise.resolve() : (haciendoRuido ||= porTandas(ruidoPrevio().acaba()).then(d => { datosRuido = d; })).then(() => { t.image.data = datosRuido; t.needsUpdate = true; });
  return [t, lista];
}

// `uCero` vale siempre 0. Un bucle que empieza en él no se puede desplegar, y Direct3D (Windows) tarda segundos en compilar los que despliega.
// Dentro de un bucle así las texturas se leen con textureLod; esta no tiene más niveles, y el resultado es el mismo.
export const RUIDO = /* glsl */`
precision highp sampler3D;
uniform sampler3D uR; uniform int uCero;
vec4 R4(vec3 p){ vec3 i = floor(p), f = p - i; f = f*f*(3.-2.*f); return textureLod(uR, (i + f + .5)/${NR}., 0.); }
float R1(vec3 p){ return R4(p).x; }
float celdas(vec3 p){ return textureLod(uR, p/9., 0.).a; }
const mat3 MR = mat3(.00,.80,.60, -.80,.36,-.48, -.60,-.48,.64);
float fbm(vec3 p, int n){ float s = 0., a = .5, t = 0.; for (int i = uCero; i < n; i++){ s += a*R1(p); t += a; p = MR*p*2.03 + 7.1; a *= .52; } return s/t; }
float crestas(vec3 p, int n){ float s = 0., a = .5, t = 0., w = 1.; for (int i = uCero; i < n; i++){ float r = 1. - abs(2.*R1(p) - 1.); r = r*r*r; s += a*r*w; t += a; w = clamp(r*1.7, .15, 1.); p = MR*p*2.07 + 3.7; a *= .55; } return s/t; }
`;

// ============================================================ horno: pinta sombreadores caros en texturas, tesela a tesela, dejando respirar a la GPU
export function crearHorno(renderer) {
  const gl = renderer.getContext(), escena = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const malla = new THREE.Mesh(g); malla.frustumCulled = false; escena.add(malla);
  const [ruido, ruidoListo] = texturaRuido();
  function pinta(rt, cara, mat, x, y, w, h) {
    const rt0 = renderer.getRenderTarget(), ac = renderer.autoClear, sm = renderer.shadowMap.autoUpdate, xr = renderer.xr.enabled, mips = rt.texture.generateMipmaps;
    rt.texture.generateMipmaps = false;   // si no, three rehace todos los niveles con cada tesela; se hacen al final
    renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; renderer.xr.enabled = false;
    rt.scissorTest = true; rt.scissor.set(x, y, w, h); malla.material = mat;
    renderer.setRenderTarget(rt, cara); renderer.render(escena, cam);
    rt.texture.generateMipmaps = mips; rt.scissorTest = false; renderer.setRenderTarget(rt0); renderer.autoClear = ac; renderer.shadowMap.autoUpdate = sm; renderer.xr.enabled = xr;
  }
  const espera = ms => new Promise(r => setTimeout(r, ms));
  /** Espera a que la GPU termine lo pedido sin bloquear el hilo. Con `prisa` pregunta sin descanso los primeros milisegundos (un setTimeout tarda cuatro). */
  async function turno(prisa = false) {
    if (!gl.fenceSync) return espera(0);
    const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t0 = performance.now(); gl.flush();
    for (let i = 0; i < 4000; i++) { await (prisa && performance.now() - t0 < 4 ? relevo() : espera(i < 4 ? 0 : 4)); const e = gl.clientWaitSync(s, 0, 0); if (e !== gl.TIMEOUT_EXPIRED) break; }
    gl.deleteSync(s);
  }
  let prisas = 0, tapado = 0;
  /** Mientras dure `trabajo` no se empieza ninguna tesela: lo que corre prisa no espera por ellas. */
  async function primero(trabajo) { prisas++; try { return await trabajo(); } finally { prisas--; } }
  /** Mientras no se cumpla `promesa` no se ve nada (hay una cortina): se hornean de una vez las teselas que la tarjeta despache en un momento. Esperar por cada una es lo que más tarda. */
  async function deprisa(promesa) { tapado++; try { return await promesa; } finally { tapado--; } }
  const pedidos = new Map();
  /** Pide ya el programa de `mat`, que se irá preparando mientras se hace otra cosa, y en cuanto está lo usa en un solo píxel: es la primera vez la que para la imagen. */
  function pide(rt, mat, vivo = () => true) {
    if (pedidos.has(mat)) return pedidos.get(mat);
    malla.material = mat;
    const p = Promise.all([compilarSinParar(renderer, [[escena, cam]], { rt, vivo }), ruidoListo]).then(() => { if (vivo()) { pinta(rt, 0, mat, 0, 0, 1, 1); return turno(true); } });
    pedidos.set(mat, p); return p;
  }
  /** Se resuelve cuando el ruido está lleno y todo lo pedido se ha usado ya una vez. */
  const listo = () => Promise.all([ruidoListo, ...pedidos.values()]);
  return {
    ruido, listo, turno, primero, deprisa, pide,
    /** Hornea `mat` en `rt` (todas las caras si es cúbico). Con `vivo()` falso se abandona. */
    async cocer(rt, mat, { caras = 1, tesela = 512, vivo = () => true, avance } = {}) {
      await pide(rt, mat, vivo);
      const W = rt.width, H = rt.height, n = Math.ceil(W / tesela) * Math.ceil(H / tesela) * caras; let k = 0, caben = 1, van = 0, antes = Infinity, t0 = performance.now();
      for (let c = 0; c < caras; c++) {
        if (mat.uniforms.uCara) mat.uniforms.uCara.value = c;
        for (let y = 0; y < H; y += tesela) for (let x = 0; x < W; x += tesela) {
          while (prisas && vivo()) { await espera(16); t0 = performance.now(); }
          if (!vivo()) return false;
          pinta(rt, caras > 1 ? c : 0, mat, x, y, Math.min(tesela, W - x), Math.min(tesela, H - y)); k++; if (++van < caben && k < n) continue;
          await turno(tapado > 0); avance?.(k / n);
          const t = performance.now(), ms = t - t0, cada = ms / van;   // crecen mientras salgan más baratas juntas: es que lo que se paga es la espera
          caben = !tapado ? 1 : ms < 25 || (ms < 120 && cada < antes * .7) ? Math.min(32, caben * 2) : ms > 80 ? Math.max(1, caben >> 1) : caben; antes = cada; van = 0; t0 = t;
        }
      }
      if (rt.texture.generateMipmaps) { gl.activeTexture(gl.TEXTURE0); const props = renderer.properties.get(rt.texture), tipo = caras > 1 ? gl.TEXTURE_CUBE_MAP : gl.TEXTURE_2D; if (props.__webglTexture) { renderer.state.bindTexture(tipo, props.__webglTexture); gl.generateMipmap(tipo); renderer.state.unbindTexture(); } }
      pedidos.delete(mat); return true;
    },
    dispose() { g.dispose(); ruido.dispose(); },
  };
}

const VERT_PLANO = 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }';
const CARA = /* glsl */`
uniform int uCara; uniform vec2 uTam;
vec3 direccion(){ vec2 c = gl_FragCoord.xy/uTam*2. - 1.;
  if (uCara == 0) return normalize(vec3(1., -c.y, -c.x)); if (uCara == 1) return normalize(vec3(-1., -c.y, c.x));
  if (uCara == 2) return normalize(vec3(c.x, 1., c.y)); if (uCara == 3) return normalize(vec3(c.x, -1., -c.y));
  if (uCara == 4) return normalize(vec3(c.x, -c.y, 1.)); return normalize(vec3(-c.x, -c.y, -1.)); }`;

// Normal del plano galáctico (la misma que universo-3d, para que el cielo cuadre con el de las ventanas) y centro de la galaxia.
export const GAL_N = new THREE.Vector3(0.25, 1, 0.35).normalize();
export const GAL_C = new THREE.Vector3(-0.35, 0.42, -0.85).addScaledVector(GAL_N, -new THREE.Vector3(-0.35, 0.42, -0.85).dot(GAL_N)).normalize();

const GLSL_CIELO = /* glsl */`
uniform vec3 uGN, uGC; uniform float uFina;
// una nebulosa de emisión: envoltura irregular, gas ondulado, filamentos, cavidad con cúmulo y polvo oscuro delante
vec3 nebulosa(vec3 d, vec3 c, float rad, float sem, vec3 cA, vec3 cB, vec3 cC, float fuerza){
  float ang = acos(clamp(dot(d, c), -1., 1.))/rad; if (ang > 1.75) return vec3(0.);
  vec3 p = d*(2.1/rad) + sem;
  vec3 w = R4(p*.75).xyz - .5; w += .55*(R4(p*1.7 + w*1.5 + 4.).xyz - .5); w += .28*(R4(p*3.9 + w*1.8 + 9.).xyz - .5);
  float env = smoothstep(1.22, .05, ang + w.x*.95);
  float gas = fbm(p*1.25 + w*1.9, 7), fil = crestas(p*1.7 + w*2.2 + 21., 6), fino = crestas(p*4.6 + w*3.1 + 2., 5);
  float cav = smoothstep(.02, .42, ang + w.y*.55);
  float den = env*pow(smoothstep(.28, .92, gas), 1.55)*(.35 + .65*cav);
  float bor = env*fil*(.35 + .65*smoothstep(.2, .6, gas));
  float pol = smoothstep(.47, .80, fbm(p*1.05 + w*2.4 + 40., 7)*.8 + .28*fino)*smoothstep(1.5, .5, ang);
  vec3 col = mix(cA, cB, smoothstep(.30, .72, gas + (.45 - ang)*.45 + w.z*.35));
  vec3 e = col*(den*1.15 + bor*.62) + cC*(bor*fino*1.5 + den*fil*.65)*smoothstep(1.15, .15, ang);
  e += mix(cC, vec3(1.), .4)*exp(-ang*ang*11.)*.10*(1. + w.x);
  return e*exp(-pol*vec3(2.0, 2.5, 3.1))*fuerza;
}
// polvo de estrellas: motas de un téxel, más apretadas donde hay más luz
float motas(vec3 d, float esc, float dens){ vec3 x = d*esc, i = floor(x), f = x - i; vec3 h = fract(sin(vec3(dot(i, vec3(127.1, 311.7, 74.7)), dot(i, vec3(269.5, 183.3, 246.1)), dot(i, vec3(113.5, 271.9, 124.6))))*43758.5453);
  float k = fract(h.x*17.3 + h.y*7.1); return step(1. - dens, k)*exp(-dot(f - .25 - h*.5, f - .25 - h*.5)*11.)*(.25 + 3.2*pow(h.z, 7.)); }
vec3 cielo(vec3 d){
  float z = dot(d, uGN), cg = dot(d, uGC);
  vec3 q = d*3.1; vec3 w = R4(q*.9).xyz - .5; w += .5*(R4(q*2.1 + w).xyz - .5);
  float ond = z + w.x*.055;
  float bulbo = exp(-pow(acos(clamp(cg, -1., 1.))*1.55, 2.));
  float banda = exp(-pow(ond*(5.2 - 2.1*bulbo + w.y*1.5), 2.)), ancho = exp(-pow(ond*2.3, 2.));
  float nubes = fbm(q*1.7 + w*1.6, 7), grano = fbm(d*62., 3);
  float luz = banda*(.35 + 1.25*pow(nubes, 1.6))*(.42 + 1.9*bulbo) + ancho*.085*(.5 + nubes);
  luz *= .78 + .44*grano;
  // gran grieta: polvo pegado al plano, con jirones que suben
  float gri = fbm(q*2.0 + w*2.6 + 31., 8), jir = crestas(q*2.6 + w*2.2 + 13., 6);
  float pol = smoothstep(.40, .66, gri*.82 + jir*.22 + .10*bulbo)*exp(-pow((ond + .018 + w.z*.03)*(9.5 - 3.*bulbo), 2.));
  pol += .35*smoothstep(.5, .75, gri)*exp(-pow(ond*5., 2.));
  vec3 via = mix(vec3(.50, .56, .86), vec3(.99, .84, .78), smoothstep(.04, .75, bulbo + .25*nubes*banda));
  vec3 ext = exp(-pol*vec3(2.5, 3.0, 3.35)), col = via*luz*.088*ext;
  col += (motas(d, uFina, min(.55, luz*.62)) + motas(d.zxy, uFina*.47, min(.20, luz*.13))*1.1)*mix(via, vec3(1.), .35)*ext*.13;
  col += vec3(.60, .20, .42)*.035*banda*smoothstep(.62, .85, fbm(q*4.3 + 77., 5))*exp(-pol*1.4);     // regiones de hidrógeno repartidas por el disco
  // nebulosas: dirección, radio en radianes, semilla y colores (gas exterior, gas interior, filamentos). En bucle, para que Direct3D no copie cinco veces la función
  for (int i = uCero; i < 5; i++){ vec3 c, cA, cB, cC; float rad, sem, f;
    if (i == 0)      { c = vec3( .50,  .33, -.80); rad = .46; sem = 11.3; cA = vec3(.20, .085, .42);  cB = vec3(.62, .20, .46); cC = vec3(.98, .70, .62); f = .30; }
    else if (i == 1) { c = vec3(-.74,  .50, -.44); rad = .30; sem = 47.1; cA = vec3(.055, .13, .34);  cB = vec3(.17, .40, .56); cC = vec3(.62, .82, .98); f = .24; }
    else if (i == 2) { c = vec3(-.42,  .82,  .39); rad = .27; sem = 83.7; cA = vec3(.17, .07, .36);   cB = vec3(.46, .17, .52); cC = vec3(.70, .62, 1.); f = .20; }
    else if (i == 3) { c = vec3( .96,  .10, -.28); rad = .21; sem = 19.9; cA = vec3(.24, .07, .22);   cB = vec3(.66, .27, .30); cC = vec3(1., .78, .56); f = .20; }
    else             { c = vec3(-.95, -.02,  .30); rad = .24; sem = 65.2; cA = vec3(.07, .09, .30);   cB = vec3(.30, .22, .62); cC = vec3(.74, .72, 1.); f = .16; }
    col += nebulosa(d, normalize(c), rad, sem, cA, cB, cC, f); }
  // cirro galáctico: velo violeta apenas visible que une el conjunto
  float velo = pow(fbm(q*.8 + w*2. + 55., 7), 3.2);
  col += vec3(.095, .055, .19)*velo*(.18 + .7*ancho);
  col = max(col, 0.); col = max(mix(vec3(dot(col, vec3(.30, .55, .15))), col, 1.34), 0.);   // un punto más de color
  return col + vec3(.0011, .0009, .0019);
}`;

function hornearCielo(renderer, horno, lado, vivo, avance) {
  const rt = new THREE.WebGLCubeRenderTarget(lado, { type: THREE.UnsignedByteType, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  const mat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false, vertexShader: VERT_PLANO,
    uniforms: { uR: { value: horno.ruido }, uCara: { value: 0 }, uTam: { value: new THREE.Vector2(lado, lado) }, uGN: { value: GAL_N }, uGC: { value: GAL_C }, uFina: { value: lado * 0.42 } },
    // raíz cuadrada + tramado: 8 bits bastan para degradados casi negros
    fragmentShader: RUIDO + CARA + GLSL_CIELO + 'void main(){ vec3 c = sqrt(cielo(direccion())); c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)))*43758.5453) - .5)/255.; gl_FragColor = vec4(c, 1.); }',
  });
  return { rt, listo: horno.cocer(rt, mat, { caras: 6, tesela: lado > 512 ? 256 : 128, vivo, avance }).then(ok => { mat.dispose(); return ok; }) };
}

// ============================================================ texturas compartidas por renderer (mirador y paseo usan las mismas)
const almacen = new WeakMap();
export function compartido(renderer, clave, crear) {
  let m = almacen.get(renderer); if (!m) almacen.set(renderer, m = new Map());
  if (!m.has(clave)) m.set(clave, crear());
  return m.get(clave);
}
export function liberarCompartido(renderer) { const m = almacen.get(renderer); if (!m) return; for (const v of m.values()) v.dispose?.(); almacen.delete(renderer); }

// se suma a la imagen sin tocar su alfa
const SUMA = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

const SALIDA = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;

/**
 * crearCielo(renderer, scene, { calidad, sunDir, sol, alfa }) → { object, listo (Promise), update(t, camera), setLuz(k), dispose }
 * `alfa` es la marca que deja el cielo en la imagen (0: el suavizado de bordes no lo toca).
 * `setLuz` es la adaptación del ojo: con el planeta o el casco al sol delante, el fondo se apaga; mirando a la oscuridad, se abre.
 */
export function crearCielo(renderer, scene, { calidad = 'alta', sunDir, sol = new THREE.Color(1, 0.965, 0.915), lado, alfa = 1 } = {}) {
  const group = new THREE.Group(); group.name = 'cielo'; const baja = calidad === 'baja';
  const horno = compartido(renderer, 'horno', () => crearHorno(renderer));
  const L = lado || (calidad === 'alta' ? 1024 : calidad === 'media' ? 768 : 512);
  const mapa = compartido(renderer, 'cielo-' + L, () => { const h = { vivo: true, avance: 0 }; Object.assign(h, hornearCielo(renderer, horno, L, () => h.vivo, k => { h.avance = k; })); h.listo.then(ok => { h.completo = ok; }); h.dispose = () => { h.vivo = false; h.rt.dispose(); }; return h; });
  const uLuz = { value: 1 }, uVer = { value: mapa.completo ? 1 : 0 }, uT = { value: 0 }, uPx = { value: renderer.getPixelRatio() };

  // bóveda
  const gB = new THREE.SphereGeometry(1000, 32, 16);
  const mB = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthTest: false, depthWrite: false, uniforms: { tC: { value: mapa.rt.texture }, uLuz, uVer, uAlfa: { value: alfa } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: `uniform samplerCube tC; uniform float uLuz, uVer, uAlfa; varying vec3 vD;
      void main(){ vec3 c = textureCube(tC, normalize(vD)).rgb; c *= c; c *= uLuz*uVer;
        c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)))*43758.5453) - .5)*.0016; gl_FragColor = vec4(max(c, 0.), uAlfa);${SALIDA} }`,
  });
  const boveda = new THREE.Mesh(gB, mB); boveda.renderOrder = -10; boveda.frustumCulled = false; group.add(boveda);

  // estrellas: pocas y nítidas, con ley de potencias en el brillo, color por temperatura y más densidad en la banda
  const N = baja ? 1500 : 2600, r = azar(771), pos = new Float32Array(N * 3), col = new Float32Array(N * 3), tam = new Float32Array(N), v = new THREE.Vector3();
  const TEMP = [[.66, .76, 1], [.84, .90, 1], [1, .97, .93], [1, .88, .70], [1, .74, .52]], CU = [.16, .48, .74, .92, 1];
  for (let i = 0; i < N; i++) {
    do v.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1); while (v.lengthSq() > 1 || v.lengthSq() < .01); v.normalize();
    if (r() < .5) { const h = v.dot(GAL_N); v.addScaledVector(GAL_N, -h).normalize().addScaledVector(GAL_N, (r() + r() + r() - 1.5) * .34).normalize(); }
    const c = TEMP[CU.findIndex(k => r() <= k)] || TEMP[2], m = Math.min(1, .055 * Math.pow(1 - r() * .9985, -.52)), f = m < .5 ? m * .95 : .5 + (m - .5) * .62; // brillo de 0,05 a 0,8: por debajo del umbral del resplandor
    pos.set([v.x * 950, v.y * 950, v.z * 950], i * 3); col.set([c[0] * f, c[1] * f, c[2] * f], i * 3); tam[i] = 1.7 + 2.0 * m + (m > .82 ? 9 * (m - .72) / .28 : 0);
  }
  const gE = new THREE.BufferGeometry(); gE.setAttribute('position', new THREE.BufferAttribute(pos, 3)); gE.setAttribute('color', new THREE.BufferAttribute(col, 3)); gE.setAttribute('tam', new THREE.BufferAttribute(tam, 1));
  const mE = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true, ...SUMA, vertexColors: true, uniforms: { uPx, uLuz },
    vertexShader: 'attribute float tam; uniform float uPx, uLuz; varying vec3 vC; varying float vG; void main(){ vC = color*(.35 + .65*min(uLuz, 1.)); vG = tam; gl_PointSize = max(tam*uPx, 1.6); gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: `varying vec3 vC; varying float vG;
      void main(){ vec2 p = gl_PointCoord*2. - 1.; float q = dot(p, p); if (q > 1.) discard;
        float a = vG > 5. ? exp(-q*42.) + exp(-sqrt(q)*7.)*.10*(1. - q) : exp(-q*3.4); gl_FragColor = vec4(vC*a, 1.);${SALIDA} }`,
  });
  const estrellas = new THREE.Points(gE, mE); estrellas.renderOrder = -9; estrellas.frustumCulled = false; group.add(estrellas);

  // sol: disco pequeño y cegador, sin rayos de dibujo (el destello de la lente va aparte)
  const gS = new THREE.PlaneGeometry(1, 1), mS = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true, ...SUMA, uniforms: { uCol: { value: sol.clone() } },
    vertexShader: 'varying vec2 vU; void main(){ vU = uv*2. - 1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: `uniform vec3 uCol; varying vec2 vU; void main(){ float r = length(vU); if (r > 1.) discard;
      float n = 1. - smoothstep(.030, .036, r); vec3 c = mix(uCol, vec3(1.), .5)*n*42. + uCol*(exp(-r*26.)*2.2 + exp(-r*8.)*.16*(1. - r)); gl_FragColor = vec4(c, 1.);${SALIDA} }`,
  });
  const disco = new THREE.Mesh(gS, mS); disco.position.copy(sunDir).multiplyScalar(900); disco.lookAt(0, 0, 0); disco.scale.setScalar(900 * .30); disco.renderOrder = -8; disco.frustumCulled = false; group.add(disco);

  // Ápside, la luna lila de Thalassa: media luna sobre el horizonte de estribor
  const dirL = new THREE.Vector3(-.60, .23, .77).normalize(), gL = new THREE.SphereGeometry(17, 48, 32);
  const mL = new THREE.ShaderMaterial({
    uniforms: { uR: { value: horno.ruido }, uS: { value: sunDir.clone() } },
    vertexShader: 'varying vec3 vN; void main(){ vN = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: RUIDO + `uniform vec3 uS; varying vec3 vN;
      float alto(vec3 n){ float h = fbm(n*3. + 5., 5)*.55; for (int i = uCero; i < 3; i++){ float k = 2.2*pow(2.3, float(i)); float c = celdas(n*k + float(i)*3.7); h += (smoothstep(.60, .74, c)*.25 - smoothstep(.70, .95, c)*.62)/(1. + float(i)*.9); } return h; }
      void main(){ vec3 n = normalize(vN), a = normalize(cross(n, vec3(.3, 1., .2))), b = cross(n, a); float e = .012, h = alto(n);
        vec3 m = normalize(n - (a*(alto(n + a*e) - h) + b*(alto(n + b*e) - h))/e*.085);
        float l = max(dot(m, uS), 0.)*smoothstep(-.05, .12, dot(n, uS)); float al = .30 + .22*fbm(n*2.2 + 9., 5) - .15*smoothstep(.5, .7, fbm(n*1.4 + 2., 4));
        gl_FragColor = vec4(vec3(.86, .80, 1.)*al*(l*.95 + .006), 1.);${SALIDA} }`,
  });
  const luna = new THREE.Mesh(gL, mL); luna.position.copy(dirL).multiplyScalar(800); luna.renderOrder = -7; group.add(luna);

  scene.add(group);
  return {
    object: group, luna, dirLuna: dirL, sol: disco, listo: mapa.listo, get avance() { return mapa.avance; }, ruido: horno.ruido, horno,
    setLuz(k) { uLuz.value = k; }, get luz() { return uLuz.value; },
    /** Enseña ya la Vía Láctea y las nebulosas, sin esperar a que aparezcan poco a poco (si están horneadas). */
    enciende() { if (mapa.completo) uVer.value = 1; return uVer.value === 1; },
    /** Mientras se hornea solo hay estrellas; la Vía Láctea y las nebulosas aparecen poco a poco cuando están enteras. */
    update(t, cam, escala = 1) { if (mapa.completo && uVer.value < 1) uVer.value = Math.min(1, uVer.value + Math.min(0.05, Math.max(0, t - uT.value)) / 1.8);
      uT.value = t; uPx.value = renderer.getPixelRatio() * Math.max(1, renderer.domElement.height / renderer.getPixelRatio() / 900) * escala; if (cam) group.position.copy(cam.position); },
    dispose() { scene.remove(group); for (const x of [gB, mB, gE, mE, gS, mS, gL, mL]) x.dispose(); },
  };
}
