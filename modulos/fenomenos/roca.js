// roca.js · rocas procedurales (asteroides, núcleo de cometa): geometría tallada + material con relieve y vetas
import * as THREE from 'three';
import { azar, ruido3, suave, texturaRuido2D, guardado, tomar, adelantar } from './nucleo.js';

/** Icosaedro subdividido con cada vértice una sola vez (Three los repite en cada cara): { dirs, indice }. */
const bola = (det) => guardado('bola' + det, function* () {
  const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position.array, n = p.length / 3, indice = new Uint16Array(n), ya = new Map(), dirs = []; g.dispose();
  for (let i = 0; i < n; i++) {
    const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], l = Math.hypot(x, y, z), k = (Math.round(x / l * 4096) * 16384 + Math.round(y / l * 4096)) * 16384 + Math.round(z / l * 4096);
    let q = ya.get(k); if (q === undefined) { ya.set(k, q = dirs.length / 3); dirs.push(x / l, y / l, z / l); } indice[i] = q;
  }
  return { dirs, indice };
});

/**
 * Geometría de una roca de radio ~1: se talla con planos (caras de fractura), se abolla con cráteres y se arruga con ruido.
 * Normales suaves calculadas sobre la propia función, así que no se ven facetas del icosaedro.
 * o: { semilla, detalle (subdivisiones), alarga:[x,y,z], cortes, crateres, rugosidad, redondez 0..1 }
 */
export const geometriaRoca = (o = {}) => tomar(claveRoca(o), () => tallar(o));
/** Va tallando por partes la roca que luego pedirá `geometriaRoca` con las mismas opciones. */
export const previoRoca = (o) => adelantar(claveRoca(o), () => tallar(o));
const claveRoca = (o) => 'roca' + JSON.stringify(o);

function* tallar(o) {
  const sem = o.semilla ?? 1, rnd = azar(sem * 7919 + 13), ru = ruido3(sem * 31 + 5);
  const det = o.detalle ?? 4, al = o.alarga ?? [1, 0.82, 0.74], rug = o.rugosidad ?? 0.16, red = o.redondez ?? 0.35;
  const planos = [], v = new THREE.Vector3();
  for (let i = 0; i < (o.cortes ?? 13); i++) { rnd.esfera(v); planos.push([v.x, v.y, v.z, rnd.rango(0.66, 1.0)]); }
  const crat = [];
  for (let i = 0; i < (o.crateres ?? 5); i++) { rnd.esfera(v); const r = rnd.rango(0.22, 0.62) * (i === 0 ? 1.15 : 1); crat.push([v.x, v.y, v.z, r, r * rnd.rango(0.16, 0.3)]); }
  const radio = (x, y, z) => {
    let r = 1.12;                                                         // mínimo suave de los planos = poliedro de caras de fractura
    for (const p of planos) { const c = x * p[0] + y * p[1] + z * p[2]; if (c > 0.05) { const q = p[3] / c; if (q < r + 0.2) { const h = Math.max(0.1 - Math.abs(r - q), 0) / 0.1; r = Math.min(r, q) - h * h * 0.025; } } }
    r = r * (1 - red) + red * 0.95;
    r += ru.fbm(x * 1.7, y * 1.7, z * 1.7, 3) * 0.3;
    r += (ru.cresta(x * 3.1 + 5, y * 3.1, z * 3.1, 3) - 0.45) * rug * 0.5;
    r += ru.fbm(x * 8.5, y * 8.5, z * 8.5, 2) * rug * 0.45;
    for (const c of crat) {
      const ang = Math.acos(Math.min(1, Math.max(-1, x * c[0] + y * c[1] + z * c[2]))) / c[3];
      if (ang < 1.5) r += ang < 1 ? -c[4] * (1 - ang * ang) * (0.85 + 0.15 * ang) + c[4] * 0.28 * suave(0.7, 1, ang) : c[4] * 0.28 * (1 - suave(1, 1.5, ang));
    }
    return Math.max(0.35, r);
  };
  const { dirs, indice } = bola(det), n = dirs.length / 3, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  const d = new THREE.Vector3(), d0 = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), P = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), e = 0.9 / (det + 2) * 0.35;
  const punto = (q, out) => { q.normalize(); const r = radio(q.x, q.y, q.z); return out.set(q.x * r * al[0], q.y * r * al[1], q.z * r * al[2]); };
  for (let i = 0; i < n; i++) {
    d.fromArray(dirs, i * 3);
    t1.set(0, 1, 0); if (Math.abs(d.y) > 0.9) t1.set(1, 0, 0); t1.cross(d).normalize(); t2.crossVectors(d, t1);
    punto(d0.copy(d), P).toArray(pos, i * 3);
    punto(d0.copy(d).addScaledVector(t1, e), A).sub(P); punto(d0.copy(d).addScaledVector(t2, e), B).sub(P); A.cross(B).normalize().toArray(nor, i * 3);
    if (i % 200 === 199) yield;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(new THREE.BufferAttribute(indice, 1));
  g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}

/**
 * MeshStandardMaterial con relieve y manchas por ruido triplanar (en coordenadas de la roca, gira con ella) y vetas minerales.
 * Atributo opcional por instancia `aRoca` (vec4): x = escala del detalle, y = desplazamiento de textura, z = veta 0..1, w = tono de la veta.
 * o: { color, relieve, rugosidad, veta (color A), vetaB, brilloVeta, polvo (color de la película de polvo) }
 */
export function materialRoca(ctx, o = {}) {
  const mat = new THREE.MeshStandardMaterial({ color: o.color ?? 0xffffff, roughness: o.rugosidad ?? 0.93, metalness: o.metal ?? 0.04 });
  const un = {
    tRuidoR: { value: texturaRuido2D(256) }, uRelieve: { value: o.relieve ?? 1.0 },
    uVetaA: { value: new THREE.Color(o.veta ?? 0x7a5cff) }, uVetaB: { value: new THREE.Color(o.vetaB ?? 0x38d8d0) }, uVetaI: { value: o.brilloVeta ?? 0.45 },
    uPolvo: { value: new THREE.Color(o.polvo ?? 0x8a7a70) }, uRocaDef: { value: new THREE.Vector4(...(o.def ?? [1.4, 0, 0, 0])) },
  };
  mat.userData.uniformes = un;
  const inst = o.instanciado !== false;
  mat.customProgramCacheKey = () => 'fx-roca-' + (inst ? 'i' : 'u');
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, un);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      ${inst ? 'attribute vec4 aRoca;' : 'uniform vec4 uRocaDef;'}
      varying vec3 vRp; varying vec3 vRn; varying vec4 vRoca;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vRoca = ${inst ? 'aRoca' : 'uRocaDef'}; vRp = position * vRoca.x + vRoca.y; vRn = normal;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D tRuidoR; uniform float uRelieve, uVetaI; uniform vec3 uVetaA, uVetaB, uPolvo;
      varying vec3 vRp; varying vec3 vRn; varying vec4 vRoca;
      vec3 fxPesos(){ vec3 w = pow(abs(normalize(vRn)), vec3(5.0)); return w / (w.x + w.y + w.z); }
      vec4 fxTri(vec3 p, vec3 w){ return texture2D(tRuidoR, p.yz) * w.x + texture2D(tRuidoR, p.zx + 0.37) * w.y + texture2D(tRuidoR, p.xy + 0.71) * w.z; }
      float fxAlto(vec3 p, vec3 w){ vec4 a = fxTri(p * 0.31, w), b = fxTri(p * 1.1, w); return a.r * 0.75 + (1.0 - a.a) * 0.18 + b.b * 0.30 + b.g * 0.12; }
      vec3 fxRelieve(vec3 sp, vec3 n, vec2 dh, float cara){
        vec3 sx = normalize(dFdx(sp)), sy = normalize(dFdy(sp)); vec3 r1 = cross(sy, n), r2 = cross(n, sx);
        float det = dot(sx, r1) * cara; vec3 g = sign(det) * (dh.x * r1 + dh.y * r2); return normalize(abs(det) * n - g);
      }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 fxW = fxPesos(); vec4 fxN1 = fxTri(vRp * 0.31, fxW), fxN2 = fxTri(vRp * 1.1, fxW), fxN3 = fxTri(vRp * 0.09 + 0.2, fxW);
      float fxH = fxN1.r * 0.75 + (1.0 - fxN1.a) * 0.18 + fxN2.b * 0.30 + fxN2.g * 0.12;
      diffuseColor.rgb *= 0.42 + 0.95 * smoothstep(0.32, 0.95, fxH) ;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uPolvo * 2.1, smoothstep(0.42, 0.72, fxN3.g) * 0.6);
      diffuseColor.rgb *= 0.86 + 0.3 * fxN2.r;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 px = dFdx(vRp), py = dFdy(vRp); float h0 = fxAlto(vRp, fxW);
        float cerca = 1.0 - smoothstep(0.35, 1.6, length(px) + length(py));       // a lo lejos el relieve se apaga (evita centelleo)
        vec2 dh = vec2(fxAlto(vRp + px, fxW) - h0, fxAlto(vRp + py, fxW) - h0) * uRelieve * cerca;
        // pasa de "por píxel" a unidades de la superficie
        vec2 lp = vec2(length(dFdx(-vViewPosition)), length(dFdy(-vViewPosition))); vec2 lt = vec2(length(px), length(py));
        dh *= 0.26 / max(lt, vec2(1e-5));
        normal = fxRelieve(-vViewPosition, normal, dh * step(vec2(1e-7), lp), faceDirection); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec4 fxV = fxTri(vRp * 0.13 + 0.4, fxW); float v = 1.0 - abs(fxV.r - 0.5) * 2.0;
        v = smoothstep(0.93, 1.0, v) * (0.35 + 0.65 * fxN2.b) * smoothstep(0.5, 0.7, fxN3.r) * vRoca.z;
        totalEmissiveRadiance += mix(uVetaA, uVetaB, vRoca.w) * v * uVetaI; }`);
  };
  return mat;
}
