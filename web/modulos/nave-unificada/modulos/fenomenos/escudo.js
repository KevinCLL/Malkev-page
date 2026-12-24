// escudo.js · burbuja de escudo alrededor de la nave (ondas de impacto y carga sostenida)
import * as THREE from 'three';
import { GLSL } from './nucleo.js';

const MAX_IMPACTOS = 8;

/** Caja local de la nave (en sus propias unidades del mundo) → { radios, centro } para el escudo elipsoidal. */
export function medirNave(obj) {
  try {
    obj.updateWorldMatrix(true, true);
    const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert();
    const box = new THREE.Box3(), tmp = new THREE.Box3(), m = new THREE.Matrix4();
    obj.traverse((o) => {
      if (!o.isMesh || !o.geometry || o.userData?.fenomenosIgnorar) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      if (mats.every((m) => m && m.transparent && m.depthWrite === false)) return; // brillos, estelas, toberas
      let vis = true; for (let p = o; p && p !== obj; p = p.parent) if (p.visible === false) { vis = false; break; }
      if (!vis) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      if (!o.geometry.boundingBox || o.geometry.boundingBox.isEmpty()) return;
      m.multiplyMatrices(inv, o.matrixWorld);
      tmp.copy(o.geometry.boundingBox).applyMatrix4(m); box.union(tmp);
    });
    if (box.isEmpty()) return null;
    const ws = obj.getWorldScale(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3()).multiply(ws), centro = box.getCenter(new THREE.Vector3()).multiply(ws);
    const max = Math.max(size.x, size.y, size.z);
    if (!(max > 0) || max > 1e4) return null;
    // elipsoide que envuelve la caja con margen (√3/2 por las esquinas, algo menos para no quedar enorme)
    const radios = size.multiplyScalar(0.5 * 1.32);
    const minR = max * 0.5 * 0.45; radios.set(Math.max(radios.x, minR), Math.max(radios.y, minR), Math.max(radios.z, minR));
    return { radios, centro };
  } catch (e) { return null; }
}

export function crearEscudo({ raiz, radios, centro, U = 1 }) {
  const impactos = Array.from({ length: MAX_IMPACTOS }, () => new THREE.Vector4(0, 0, 1, 99));
  const colores = Array.from({ length: MAX_IMPACTOS }, () => new THREE.Vector4(0.7, 0.6, 1, 0));
  let cabeza = 0;
  const uniforms = {
    uImp: { value: impactos }, uImpC: { value: colores },
    uTiempo: { value: 0 }, uCarga: { value: new THREE.Color(0, 0, 0) }, uCargaI: { value: 0 }, uInterf: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      ${GLSL.logdepth.vertPars}
      varying vec3 vL; varying vec3 vN; varying vec3 vV; varying float vDentro;
      void main(){
        vL = normalize(position);
        vDentro = 1.0 - smoothstep(0.9, 1.35, length((inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz));   // cámara dentro de la burbuja: no deslumbrar
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
        ${GLSL.logdepth.vert}
      }`,
    fragmentShader: /* glsl */`
      ${GLSL.logdepth.fragPars}
      ${GLSL.hash}
      ${GLSL.ruido}
      #define MAXI ${MAX_IMPACTOS}
      uniform vec4 uImp[MAXI]; uniform vec4 uImpC[MAXI];
      uniform float uTiempo, uCargaI, uInterf; uniform vec3 uCarga;
      varying vec3 vL; varying vec3 vN; varying vec3 vV; varying float vDentro;
      float rejilla(vec3 p){
        vec3 a = vec3(1.0, 0.0, 0.0), b = vec3(-0.5, 0.0, 0.866), c = vec3(-0.5, 0.0, -0.866);
        vec3 q = p * 7.0;
        float g1 = abs(fract(dot(q, a) + q.y * 0.577) - 0.5);
        float g2 = abs(fract(dot(q, b) + q.y * 0.577) - 0.5);
        float g3 = abs(fract(dot(q, c) + q.y * 0.577) - 0.5);
        float g = min(g1, min(g2, g3));
        return 1.0 - smoothstep(0.015, 0.06, g);
      }
      void main(){
        ${GLSL.logdepth.frag}
        float fr = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 2.5);
        vec3 col = vec3(0.0); float a = 0.0;
        float hex = rejilla(vL);
        for (int i = 0; i < MAXI; i++){
          float edad = uImp[i].w; if (edad > 3.0) continue;
          float I = uImpC[i].a; vec3 c = uImpC[i].rgb;
          float ang = acos(clamp(dot(vL, normalize(uImp[i].xyz)), -1.0, 1.0));
          float r = edad * 2.4;
          float anillo = exp(-pow((ang - r) * 7.0, 2.0)) * exp(-edad * 2.2);
          float nucleo = exp(-ang * 7.0) * exp(-edad * 7.0);
          float zona = exp(-ang * 2.2) * exp(-edad * 2.8);
          float e = I * (anillo * (0.55 + hex * 1.6) + nucleo * 3.0 + zona * hex * 0.9 + zona * 0.15);
          col += c * e; a += e;
        }
        if (uCargaI > 0.001){
          // filamentos de plasma que reptan por la burbuja, no un relleno: la nave se sigue viendo
          vec3 q = vL * 2.6 + vec3(0.0, uTiempo * 0.55, uTiempo * 0.3); q += 0.35 * fx_snoise(vL * 1.7 - uTiempo * 0.4);
          float n = max(1.0 - abs(fx_snoise(q)), 0.0), n2 = max(1.0 - abs(fx_snoise(vL * 4.6 - vec3(uTiempo * 1.3, 0.0, uTiempo * 0.7))), 0.0);   // el ruido puede pasar un pelo de 1
          float hilo = pow(n, 26.0) * 1.3 + pow(n2, 34.0) * 0.55;
          float e = uCargaI * (fr * 0.75 + hilo * (0.30 + 1.1 * fr) + hex * fr * 0.45);
          col += uCarga * e; a += e;
        }
        if (uInterf > 0.001){
          float lin = step(0.82, fx_hash12(vec2(floor(vL.y * 40.0 + uTiempo * 30.0), floor(uTiempo * 24.0))));
          float e = uInterf * (fr * 0.6 + lin * hex * 0.8) * step(0.35, fx_hash11(floor(uTiempo * 18.0)));
          col += vec3(0.55, 0.85, 1.0) * e; a += e;
        }
        a = clamp(a, 0.0, 1.0);
        if (a < 0.002) discard;
        gl_FragColor = vec4(col * mix(1.0, 0.20, vDentro), 1.0);
      }`,
  });
  const malla = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), mat);
  malla.name = 'fenomenos-escudo'; malla.renderOrder = 20; malla.frustumCulled = false; malla.visible = false;
  malla.userData.fenomenosIgnorar = true;
  raiz.add(malla);
  const _p = new THREE.Vector3(), _q = new THREE.Quaternion();
  let vivos = 0;

  return {
    malla,
    /** Registra un impacto en un punto del mundo (se proyecta a la superficie del escudo). */
    impacto(punto, color = 0xb59bff, intensidad = 0.7, nave) {
      _q.copy(nave.cuaternion).invert();
      _p.copy(punto).sub(nave.posicion).applyQuaternion(_q).sub(centro);
      _p.set(_p.x / radios.x, _p.y / radios.y, _p.z / radios.z);
      if (_p.lengthSq() < 1e-6) _p.set(0, 0, -1);
      _p.normalize();
      const c = new THREE.Color(color);
      impactos[cabeza].set(_p.x, _p.y, _p.z, 0);
      colores[cabeza].set(c.r, c.g, c.b, Math.max(0, Math.min(1.5, intensidad)));
      cabeza = (cabeza + 1) % MAX_IMPACTOS;
    },
    update(dt, t, nave, carga, cargaI, interf) {
      vivos = 0;
      for (const v of impactos) { if (v.w < 3) { v.w += dt; vivos++; } }
      uniforms.uTiempo.value = t;
      if (carga) uniforms.uCarga.value.copy(carga);
      uniforms.uCargaI.value += ((cargaI || 0) - uniforms.uCargaI.value) * (1 - Math.exp(-6 * dt));
      uniforms.uInterf.value = interf || 0;
      malla.visible = vivos > 0 || uniforms.uCargaI.value > 0.003 || uniforms.uInterf.value > 0.01;
      malla.position.copy(centro).applyQuaternion(nave.cuaternion).add(nave.posicion);
      malla.quaternion.copy(nave.cuaternion);
      malla.scale.copy(radios);
    },
    dispose() { raiz.remove(malla); malla.geometry.dispose(); mat.dispose(); },
  };
}
