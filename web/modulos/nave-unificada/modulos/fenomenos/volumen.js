// volumen.js · gas volumétrico por raymarching a menor resolución (nebulosa, tormenta iónica)
// El volumen se calcula en una textura pequeña justo antes de cada render del anfitrión, con la cámara definitiva, y se
// compone en la escena con prueba de profundidad: la nave y los planetas cercanos lo tapan, lo lejano queda detrás del gas.
import * as THREE from 'three';

const PASOS = [22, 34, 50, 72];            // por nivel de calidad: baja, media, alta, ultra
const ESCALA = [0.3, 0.38, 0.5, 0.6];      // tamaño de la textura respecto a la pantalla
const PIXELES = [1.4e5, 2.6e5, 5.5e5, 9e5]; // tope de píxeles de la textura

/** Lee en CPU la misma textura de ruido 3D que usa el sombreador: `const m = muestreador(ctx); m(x, y, z, out)` → out = [R, G] en 0..1. */
export function muestreador(ctx) {
  const im = ctx.util.texturaRuido3D(64).image, D = im.data, N = im.width, k = N - 1;       // N es potencia de dos
  return (x, y, z, out = [0, 0]) => {
    x = x * N - 0.5; y = y * N - 0.5; z = z * N - 0.5;
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z; out[0] = out[1] = 0;
    for (let i = 0; i < 8; i++) {
      const a = i & 1, b = (i >> 1) & 1, c = i >> 2, w = (a ? fx : 1 - fx) * (b ? fy : 1 - fy) * (c ? fz : 1 - fz) / 255;
      const o = ((((Z + c) & k) * N + ((Y + b) & k)) * N + ((X + a) & k)) * 2; out[0] += D[o] * w; out[1] += D[o + 1] * w;
    }
    return out;
  };
}

/**
 * o: { glsl, uniforms, pasos?, escala?, define? }
 * `glsl` debe definir:
 *    vec2 fx_intervalo(vec3 ro, vec3 rd)                         tramo [t0, t1] del rayo que hay que recorrer (t1 <= t0: nada)
 *    void fx_medio(vec3 p, float t, vec3 rd, out float sigma, out vec3 em)   extinción y emisión por unidad de longitud
 *    vec3 fx_puntos(int i, vec3 ro, vec3 rd, out float ts)       (si define.PUNTOS > 0) brillo de un punto y su distancia.
 *                                                                uPixel es el ángulo de un píxel del búfer: dale al punto al menos 1,5 px de radio o saldrá cuadrado
 * ro viene en unidades del mundo relativas a `vol.origen` (Vector3): así no se pierde precisión lejos del origen.
 * → { malla, origen, u, profundidad (distancia de vista a la que se compone), curva (1 = pasos uniformes, <1 = más densos cerca), activo, setCalidad(c), dispose() }
 */
export function crearVolumen(ctx, o) {
  const { U, uniformes, glsl: G } = ctx;
  const origen = new THREE.Vector3();
  let nivel = ctx.calidad.nivel;
  const u = {
    uProjInv: { value: new THREE.Matrix4() }, uCamMundo: { value: new THREE.Matrix4() }, uCamRel: { value: new THREE.Vector3() },
    uTiempo: uniformes.uTiempo, uPixel: { value: 0.002 }, uCurva: { value: 1 }, uGlobal: { value: 1 }, ...(o.uniforms || {}),
  };
  const defs = (n) => ({ PASOS: (o.pasos || PASOS)[n], NIVEL: n, PUNTOS: 0, ...(o.define || {}) });
  const mkRT = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false });
  const rt = mkRT(), rtF = mkRT();
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const matVol = new THREE.ShaderMaterial({
    defines: defs(nivel), uniforms: u, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    vertexShader: /* glsl */`varying vec2 vNdc; void main(){ vNdc = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform mat4 uProjInv, uCamMundo; uniform vec3 uCamRel; uniform float uTiempo, uPixel, uCurva, uGlobal; varying vec2 vNdc;
      ${G.hash}
      ${G.ruido3DTex}
      ${o.glsl}
      void main(){
        vec4 h = uProjInv * vec4(vNdc, 1.0, 1.0); vec3 rd = normalize((uCamMundo * vec4(normalize(h.xyz / h.w), 0.0)).xyz);
        vec2 tt = fx_intervalo(uCamRel, rd); tt.x = max(tt.x, 0.0);
        vec3 col = vec3(0.0); float T = 1.0;
        #if PUNTOS > 0
          float ts[PUNTOS]; vec3 cs[PUNTOS];
          for (int i = 0; i < PUNTOS; i++) cs[i] = fx_puntos(i, uCamRel, rd, ts[i]);
        #endif
        if (tt.y > tt.x) {
          float largo = tt.y - tt.x, jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          float ant = 0.0;
          for (int i = uCero; i < PASOS; i++) {                    // desde uCero: ver GLSL.ruido3DTex
            float k = (float(i) + jit) / float(PASOS), s = k * (uCurva + (1.0 - uCurva) * k);
            float ds = largo * (uCurva + 2.0 * (1.0 - uCurva) * k) / float(PASOS), t = tt.x + largo * s;
            #if PUNTOS > 0
              for (int j = 0; j < PUNTOS; j++) if (ts[j] > ant && ts[j] <= t) col += cs[j] * T;
              ant = t;
            #endif
            float sigma; vec3 em; fx_medio(uCamRel + rd * t, t, rd, sigma, em);
            if (sigma > 1e-7) {
              float dT = exp(-sigma * uGlobal * ds);
              col += T * em * uGlobal * (1.0 - dT) / max(sigma * uGlobal, 1e-7);
              T *= dT; if (T < 0.018) { T = 0.0; break; }
            }
          }
          #if PUNTOS > 0
            for (int j = 0; j < PUNTOS; j++) if (ts[j] > ant) col += cs[j] * T;
          #endif
        }
        #if PUNTOS > 0
        else { for (int j = 0; j < PUNTOS; j++) if (ts[j] > 0.0) col += cs[j]; }
        #endif
        gl_FragColor = vec4(min(col, vec3(40.0)), 1.0 - T);
      }`,
  });
  // filtro de caja 3×3 a la misma resolución: el ruido de gradiente entrelazado reparte los desfases de forma uniforme en cada
  // bloque de 3×3, así que la media borra el grano del muestreo sin comerse los filamentos
  const matFil = new THREE.ShaderMaterial({
    uniforms: { tVol: { value: rt.texture } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D tVol;
      void main(){
        ivec2 c = ivec2(gl_FragCoord.xy), lim = textureSize(tVol, 0) - 1; vec4 s = vec4(0.0);
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) s += texelFetch(tVol, clamp(c + ivec2(x, y), ivec2(0), lim), 0);
        gl_FragColor = s / 9.0;
      }`,
  });
  const escVol = new THREE.Scene(), escFil = new THREE.Scene(), camVol = new THREE.Camera();
  const mv = new THREE.Mesh(tri, matVol), mf = new THREE.Mesh(tri, matFil); mv.frustumCulled = mf.frustumCulled = false; escVol.add(mv); escFil.add(mf); escVol.matrixWorldAutoUpdate = escFil.matrixWorldAutoUpdate = false;
  ctx.aparte?.(escVol); ctx.aparte?.(escFil);

  // composición en la escena del anfitrión: un triángulo de pantalla completa situado a la profundidad de vista pedida
  const uc = { tVol: { value: rtF.texture }, uProf: { value: 1000 * U } };
  const matComp = new THREE.ShaderMaterial({
    uniforms: uc, transparent: true, depthWrite: false, depthTest: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      ${G.logdepth.vertPars}
      uniform float uProf; varying vec2 vUv2;
      void main(){
        vUv2 = position.xy * 0.5 + 0.5;
        gl_Position = vec4(position.xy * uProf, -projectionMatrix[2][2] * uProf + projectionMatrix[3][2], uProf);
        ${G.logdepth.vert}
      }`,
    fragmentShader: /* glsl */`
      ${G.logdepth.fragPars}
      uniform sampler2D tVol; varying vec2 vUv2;
      void main(){
        ${G.logdepth.frag}
        vec4 c = texture2D(tVol, vUv2);
        if (c.a < 0.0015 && dot(c.rgb, vec3(1.0)) < 0.002) discard;
        c.rgb *= 1.0 + 0.03 * (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5);   // evita bandas al pasar a 8 bits
        gl_FragColor = c;
      }`,
  });
  const malla = new THREE.Mesh(tri, matComp); malla.frustumCulled = false; malla.renderOrder = o.renderOrder ?? -1; malla.name = 'volumen';
  matVol.uniforms.tRuido3D = { value: ctx.util.texturaRuido3D(64) };

  const api = {
    malla, origen, u, rt, activo: true, profundidad: 1000 * U,
    get curva() { return u.uCurva.value; }, set curva(v) { u.uCurva.value = v; },
    setCalidad(c) { if (c.nivel === nivel) return; nivel = c.nivel; matVol.defines = defs(nivel); matVol.needsUpdate = true; },
    dispose() { rt.dispose(); rtF.dispose(); matVol.dispose(); matFil.dispose(); matComp.dispose(); tri.dispose(); },
  };
  ctx.antesDeRenderizar((rend, cam) => {
    malla.visible = api.activo;
    if (!api.activo || !malla.parent) return;
    const R = uniformes.uResolucion.value; const e = Math.min((o.escala || ESCALA)[nivel], Math.sqrt(PIXELES[nivel] / Math.max(1, R.x * R.y)));
    const w = Math.max(8, Math.round(R.x * e)), h = Math.max(8, Math.round(R.y * e));
    if (rt.width !== w || rt.height !== h) { rt.setSize(w, h); rtF.setSize(w, h); }
    u.uProjInv.value.copy(cam.projectionMatrixInverse); u.uCamMundo.value.copy(cam.matrixWorld);
    u.uCamRel.value.setFromMatrixPosition(cam.matrixWorld).sub(origen); u.uPixel.value = 2 / (cam.projectionMatrix.elements[5] * h);
    uc.uProf.value = Math.min(Math.max(api.profundidad, cam.near * 4), cam.far * 0.9);
    rend.setRenderTarget(rt); rend.render(escVol, camVol);
    rend.setRenderTarget(rtF); rend.render(escFil, camVol);
  });
  return api;
}
