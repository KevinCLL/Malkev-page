// pase.js · efectos de pantalla de los fenómenos como pase de postproceso (para anfitriones con EffectComposer)
//   import { crearPaseEfectos } from './fenomenos/pase.js';
//   composer.insertPass(crearPaseEfectos(fen), composer.passes.indexOf(outputPass));  // antes del OutputPass
// Hace: destello, tinte, viñeta de impacto, interferencia (desgarros, estática, temblor de imagen),
// aberración cromática y onda de choque. Al crearlo, el HUD deja de pintar esos efectos en DOM.
import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const SHADER = {
  uniforms: {
    tDiffuse: { value: null }, uTiempo: { value: 0 }, uAspect: { value: 16 / 9 },
    uFlash: { value: new THREE.Color() }, uFlashI: { value: 0 },
    uTinte: { value: new THREE.Color() }, uTinteI: { value: 0 },
    uVineta: { value: new THREE.Color() }, uVinetaI: { value: 0 },
    uInterf: { value: 0 }, uAberr: { value: 0 }, uOndaT: { value: 99 }, uOndaI: { value: 0 },
  },
  vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; varying vec2 vUv;
    uniform float uTiempo, uAspect, uFlashI, uTinteI, uVinetaI, uInterf, uAberr, uOndaT, uOndaI;
    uniform vec3 uFlash, uTinte, uVineta;
    float h(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
    void main(){
      vec2 uv = vUv;
      vec2 c = uv - 0.5; vec2 ca = c * vec2(uAspect, 1.0); float r = length(ca);
      // onda de choque: anillo que se expande desde el centro y refracta la imagen
      if (uOndaI > 0.001 && uOndaT < 3.0) {
        float rr = uOndaT * 1.15;
        float banda = exp(-pow((r - rr) * 7.0, 2.0)) * uOndaI * exp(-uOndaT * 1.1);
        uv -= (ca / max(r, 1e-4)) * vec2(1.0 / uAspect, 1.0) * banda * 0.045;
      }
      // interferencia: desgarros horizontales y saltos de imagen
      float tq = floor(uTiempo * 30.0);
      if (uInterf > 0.001) {
        float linea = floor(uv.y * 70.0);
        float n = h(vec2(linea, tq));
        uv.x += step(1.0 - uInterf * 0.4, n) * (h(vec2(linea * 1.7, tq)) - 0.5) * 0.07 * uInterf;
        uv += (vec2(h(vec2(tq, 1.0)), h(vec2(tq, 2.0))) - 0.5) * 0.006 * uInterf * step(0.55, h(vec2(tq, 3.0)));
      }
      // aberración cromática (impactos e interferencia), más fuerte en los bordes
      float ab = (uAberr * 0.009 + uInterf * 0.007) * (0.35 + r);
      vec2 dir = (ca / max(r, 1e-4)) * vec2(1.0 / uAspect, 1.0);
      vec4 base = texture2D(tDiffuse, uv);
      vec3 col = ab > 0.00005
        ? vec3(texture2D(tDiffuse, uv + dir * ab).r, base.g, texture2D(tDiffuse, uv - dir * ab).b)
        : base.rgb;
      // estática y líneas de barrido
      if (uInterf > 0.001) {
        float s = h(floor(uv * vec2(420.0, 240.0)) + tq * 7.0);
        col = mix(col, vec3(0.7, 0.82, 1.0) * s * 1.4, uInterf * 0.16);
        col *= 1.0 - uInterf * 0.16 * (0.5 + 0.5 * sin(uv.y * 820.0 + uTiempo * 50.0));
        col.b += uInterf * 0.04 * step(0.7, h(vec2(floor(uv.y * 40.0), tq)));
      }
      // tinte (nebulosas, radiación…): más en los bordes, conserva luces
      if (uTinteI > 0.001) {
        float e = 0.55 + 0.45 * smoothstep(0.15, 0.95, r);
        col = mix(col, col * (0.55 + uTinte * 1.1) + uTinte * 0.05, uTinteI * e * 0.75);
      }
      // viñeta de golpe
      if (uVinetaI > 0.001) { float v = smoothstep(0.3, 1.0, r); col = mix(col, uVineta * 0.35 + col * 0.45, v * uVinetaI * 0.8); }
      // destello
      col += uFlash * uFlashI * 2.4;
      gl_FragColor = vec4(col, base.a);   // el alfa se conserva: algunos modos guardan ahí por dónde no hay que suavizar
    }`,
};

/**
 * El desenfoque de UnrealBloomPass corta la gaussiana a 1 sigma: alrededor de cada punto muy brillante se ve un cuadrado.
 * Esto rehace los pesos para que el halo salga redondo: `bloomRedondo(new UnrealBloomPass(…))`. Devuelve el mismo pase.
 */
export function bloomRedondo(pase, corte = 2.3) {
  for (const m of pase?.separableBlurMaterials || []) {
    const c = m.uniforms?.gaussianCoefficients?.value, r = m.defines?.KERNEL_RADIUS; if (!Array.isArray(c) || !r) continue;
    const s = r / corte; for (let i = 0; i < c.length; i++) c[i] = 0.39894 * Math.exp(-0.5 * i * i / (s * s)) / s;
  }
  return pase;
}

export function crearPaseEfectos(fen) {
  const pase = new ShaderPass(SHADER);
  pase.name = 'fenomenos-efectos';
  const u = pase.uniforms;
  const ef = () => fen.efectos;
  fen.hud?.usarPase(true);
  const renderOriginal = pase.render.bind(pase);
  pase.render = function (renderer, writeBuffer, readBuffer, deltaTime, maskActive) {
    const e = ef();
    u.uTiempo.value = fen.tiempo;
    const sz = readBuffer ? readBuffer : null; if (sz) u.uAspect.value = sz.width / Math.max(1, sz.height);
    u.uFlash.value.copy(e.destello.color); u.uFlashI.value = e.destello.intensidad;
    u.uTinte.value.copy(e.tinte.color); u.uTinteI.value = e.tinte.intensidad;
    u.uVineta.value.copy(e.vineta.color); u.uVinetaI.value = e.vineta.intensidad;
    u.uInterf.value = e.interferencia; u.uAberr.value = e.aberracion;
    u.uOndaT.value = e.onda.t; u.uOndaI.value = e.onda.intensidad;
    renderOriginal(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
  };
  // sin nada que pintar, el composer se salta el pase entero (los efectos ya están al día: update corre antes o durante el render de la escena)
  const hay = () => { const e = ef(); return e.destello.intensidad > 0.001 || e.tinte.intensidad > 0.001 || e.vineta.intensidad > 0.001 || e.interferencia > 0.001 || e.aberracion > 0.001 || (e.onda.intensidad > 0.001 && e.onda.t < 3); };
  /** El dibujo del pase, para compilarlo y estrenarlo antes de que haga falta (si no, la primera sacudida trae un tirón). */
  pase.dibujo = pase.fsQuad?._mesh || null;
  let encendido = true;
  Object.defineProperty(pase, 'enabled', { configurable: true, get: () => encendido && hay(), set: (v) => { encendido = !!v; } });
  const disposeOriginal = pase.dispose?.bind(pase);
  pase.dispose = () => { fen.hud?.usarPase(false); disposeOriginal?.(); };
  return pase;
}
export default crearPaseEfectos;
