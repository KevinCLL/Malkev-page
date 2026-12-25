// tareas.js · Ciclo de la esclusa (salida y regreso) y reparaciones del paseo espacial:
// soldar tres fisuras y cambiar el módulo de sensores MS-4, con sus efectos (chispas, arco, cordón, cristales de hielo, gas).
// createTasks({ scene, camera, hull, room, eva, opts }) → tasks (ver CONTRATO.md §5)
import * as THREE from 'three';
import { buildSensorModule, crearKit } from './esclusa.js';
import { deUnaVez } from './ritmo.js';

const P_ATM = 101.3;
const T = { despres: 7.0, abrir: 2.5, cerrar: 2.5, pres: 6.0, soldar: 6.0, desatornillar: 3.0, instalar: 2.0, coger: 0.5, cerrarHold: 1.0 };
const ALCANCE = 2.5, ALCANCE_HERRAMIENTA = 4.5;
const smooth = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const clamp01 = x => (x < 0 ? 0 : x > 1 ? 1 : x);
const curvaVacio = x => { const k = 2.2; x = clamp01(x); return (Math.exp(-k * x) - Math.exp(-k)) / (1 - Math.exp(-k)); };
function rng(seed) { let s = (seed >>> 0) % 2147483647 || 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
const NUM = ['cero', 'una', 'dos', 'tres'];

// ---------- chispas: segmentos rectos balísticos que se apagan despacio (algunas rebotan en el casco) ----------
function crearChispas(kit, max) {
  const g = kit.geo(new THREE.BufferGeometry());
  const pos = new Float32Array(max * 6), col = new Float32Array(max * 6);
  const aPos = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), aCol = new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', aPos); g.setAttribute('color', aCol); g.setDrawRange(0, 0);
  const mat = kit.mat(new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  const object = new THREE.LineSegments(g, mat); object.frustumCulled = false; object.renderOrder = 6; object.name = 'chispas';
  const P = new Float32Array(max * 3), V = new Float32Array(max * 3), L = new Float32Array(max), ML = new Float32Array(max), K = new Uint8Array(max), R = new Uint8Array(max);
  let n = 0;
  const tp = new THREE.Vector3(), tn = new THREE.Vector3();
  return {
    object, get count() { return n; },
    emit(x, y, z, vx, vy, vz, vida, tipo = 0, rebota = false) {
      if (n >= max) return; const i = n++, j = i * 3;
      P[j] = x; P[j + 1] = y; P[j + 2] = z; V[j] = vx; V[j + 1] = vy; V[j + 2] = vz; L[i] = 0; ML[i] = vida; K[i] = tipo; R[i] = rebota ? 1 : 0;
    },
    update(dt, hull) {
      for (let i = 0; i < n; i++) {
        L[i] += dt;
        if (L[i] >= ML[i]) {
          n--;
          if (i !== n) { const j = i * 3, k = n * 3; P[j] = P[k]; P[j + 1] = P[k + 1]; P[j + 2] = P[k + 2]; V[j] = V[k]; V[j + 1] = V[k + 1]; V[j + 2] = V[k + 2]; L[i] = L[n]; ML[i] = ML[n]; K[i] = K[n]; R[i] = R[n]; }
          i--; continue;
        }
        const j = i * 3;
        P[j] += V[j] * dt; P[j + 1] += V[j + 1] * dt; P[j + 2] += V[j + 2] * dt;
        if (R[i] && hull) {
          tp.set(P[j], P[j + 1], P[j + 2]); const d = hull.sdf(tp);
          if (d < 0.006) {
            hull.normal(tp, tn); const vn = V[j] * tn.x + V[j + 1] * tn.y + V[j + 2] * tn.z;
            if (vn < 0) { const e = 1.4; V[j] -= e * vn * tn.x; V[j + 1] -= e * vn * tn.y; V[j + 2] -= e * vn * tn.z; V[j] *= 0.72; V[j + 1] *= 0.72; V[j + 2] *= 0.72; }
            const push = 0.006 - d; P[j] += tn.x * push; P[j + 1] += tn.y * push; P[j + 2] += tn.z * push;
          }
        }
      }
      for (let i = 0; i < n; i++) {
        const j = i * 3, o = i * 6, a = L[i] / ML[i], f = Math.pow(1 - a, 1.3), st = K[i] === 0 ? 0.03 : 0.018;
        pos[o] = P[j]; pos[o + 1] = P[j + 1]; pos[o + 2] = P[j + 2];
        pos[o + 3] = P[j] - V[j] * st; pos[o + 4] = P[j + 1] - V[j + 1] * st; pos[o + 5] = P[j + 2] - V[j + 2] * st;
        let r, gg, b;
        if (K[i] === 0) { r = 3.4 - 0.9 * a; gg = 2.7 - 2.2 * a; b = 1.7 - 1.65 * a; } else { r = 2.0 - 0.7 * a; gg = 2.1 - 1.6 * a; b = 3.6 - 0.9 * a; }
        col[o] = r * f; col[o + 1] = gg * f; col[o + 2] = b * f; col[o + 3] = r * f * 0.2; col[o + 4] = gg * f * 0.2; col[o + 5] = b * f * 0.2;
      }
      g.setDrawRange(0, n * 2); aPos.needsUpdate = true; aCol.needsUpdate = true;
    },
    clear() { n = 0; g.setDrawRange(0, 0); },
  };
}

// ---------- nube de partículas suaves (gas, vaho) y cristales de hielo con destello ----------
function crearNube(kit, max) {
  const g = kit.geo(new THREE.BufferGeometry());
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 4), siz = new Float32Array(max), kin = new Float32Array(max);
  const at = (a, k) => new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage);
  const aPos = at(pos, 3), aCol = at(col, 4), aSiz = at(siz, 1), aKin = at(kin, 1);
  g.setAttribute('position', aPos); g.setAttribute('aCol', aCol); g.setAttribute('aSize', aSiz); g.setAttribute('aKind', aKin); g.setDrawRange(0, 0);
  const mat = kit.mat(new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 500 } },
    vertexShader: `uniform float uScale; attribute vec4 aCol; attribute float aSize; attribute float aKind; varying vec4 vCol; varying float vKind;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aSize * uScale / max(0.05, -mv.z), 1.5, 300.0); vCol = aCol; vKind = aKind; }`,
    fragmentShader: `varying vec4 vCol; varying float vKind;
      void main(){ vec2 c = gl_PointCoord * 2.0 - 1.0; float r2 = dot(c, c); if (r2 > 1.0) discard; float a;
        if (vKind < 0.5) a = exp(-r2 * 3.2) * (1.0 - r2);
        else { float cr = exp(-abs(c.x) * 14.0) * exp(-abs(c.y) * 2.4) + exp(-abs(c.y) * 14.0) * exp(-abs(c.x) * 2.4); a = clamp(exp(-r2 * 12.0) + cr * 0.75, 0.0, 1.0); }
        gl_FragColor = vec4(vCol.rgb * vCol.a * a, 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  const object = new THREE.Points(g, mat); object.frustumCulled = false; object.renderOrder = 5; object.name = 'particulas';
  const v2 = new THREE.Vector2();
  object.onBeforeRender = (renderer, scene, camera) => { mat.uniforms.uScale.value = (renderer.getRenderTarget()?.height || renderer.getDrawingBufferSize(v2).y) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov || 60) / 2)); };
  const P = new Float32Array(max * 3), V = new Float32Array(max * 3), L = new Float32Array(max), ML = new Float32Array(max);
  const S0 = new Float32Array(max), S1 = new Float32Array(max), C = new Float32Array(max * 3), A = new Float32Array(max), K = new Uint8Array(max), DR = new Float32Array(max), TW = new Float32Array(max);
  let n = 0;
  const copia = (i, k) => {
    const j = i * 3, q = k * 3;
    P[j] = P[q]; P[j + 1] = P[q + 1]; P[j + 2] = P[q + 2]; V[j] = V[q]; V[j + 1] = V[q + 1]; V[j + 2] = V[q + 2];
    C[j] = C[q]; C[j + 1] = C[q + 1]; C[j + 2] = C[q + 2];
    L[i] = L[k]; ML[i] = ML[k]; S0[i] = S0[k]; S1[i] = S1[k]; A[i] = A[k]; K[i] = K[k]; DR[i] = DR[k]; TW[i] = TW[k];
  };
  return {
    object, get count() { return n; },
    emit(x, y, z, vx, vy, vz, vida, s0, s1, r, gg, b, alpha, tipo = 0, drag = 0) {
      if (n >= max) return; const i = n++, j = i * 3;
      P[j] = x; P[j + 1] = y; P[j + 2] = z; V[j] = vx; V[j + 1] = vy; V[j + 2] = vz;
      L[i] = 0; ML[i] = vida; S0[i] = s0; S1[i] = s1; C[j] = r; C[j + 1] = gg; C[j + 2] = b; A[i] = alpha; K[i] = tipo; DR[i] = drag; TW[i] = Math.random() * 6.28;
    },
    update(dt, t) {
      for (let i = 0; i < n; i++) {
        L[i] += dt;
        if (L[i] >= ML[i]) { n--; if (i !== n) copia(i, n); i--; continue; }
        const j = i * 3, d = Math.max(0, 1 - DR[i] * dt);
        V[j] *= d; V[j + 1] *= d; V[j + 2] *= d;
        P[j] += V[j] * dt; P[j + 1] += V[j + 1] * dt; P[j + 2] += V[j + 2] * dt;
        const a = L[i] / ML[i], o = i * 4;
        pos[j] = P[j]; pos[j + 1] = P[j + 1]; pos[j + 2] = P[j + 2];
        siz[i] = S0[i] + (S1[i] - S0[i]) * Math.sqrt(a);
        const fade = K[i] === 0 ? smooth(a / 0.12) * Math.pow(1 - a, 1.2) : (1 - a) * (0.45 + 0.55 * Math.abs(Math.sin(t * 9 + TW[i])));
        col[o] = C[j]; col[o + 1] = C[j + 1]; col[o + 2] = C[j + 2]; col[o + 3] = A[i] * fade;
        kin[i] = K[i];
      }
      g.setDrawRange(0, n); aPos.needsUpdate = aCol.needsUpdate = aSiz.needsUpdate = aKin.needsUpdate = true;
    },
    clear() { n = 0; g.setDrawRange(0, 0); },
  };
}

function texResplandor(kit, nucleo = 0.18) {
  return kit.canvas(128, 128, (g, w, h) => {
    const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(nucleo, 'rgba(255,255,255,.85)'); r.addColorStop(0.45, 'rgba(255,255,255,.18)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  });
}

// ======================================================================================
export const createTasks = cosas => deUnaVez(prepararTareas(cosas));
/** Lo mismo, por partes: para montarlo sin parar la página. */
export function* prepararTareas({ scene, camera, hull, room, eva, opts = {} }) {
  const calidad = opts.calidad || 'alta', baja = calidad === 'baja';
  const kit = crearKit(calidad);
  const group = new THREE.Group(); group.name = 'Tareas'; scene.add(group);
  const ev = {};
  const emit = (n, d) => { const l = ev[n]; if (l) for (const f of l.slice()) { try { f(d); } catch (e) { console.error(e); } } };
  const cue = nombre => emit('sonido', { nombre });
  const decir = (texto, de = 'Ordenador', ms) => { emit('mensaje', ms ? { texto, de, ms } : { texto, de }); cue('radio'); };

  const A = hull.anchors || {};
  const hatchA = A.hatch || { center: new THREE.Vector3(48, 1.15, 24), outward: new THREE.Vector3(0, 0, 1), up: new THREE.Vector3(0, 1, 0), width: 2, height: 2.3, inside: new THREE.Vector3(48, 1.3, 21) };
  const UP = new THREE.Vector3(0, 1, 0);

  // temporales (sin reservas en los bucles)
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpM = new THREE.Matrix4();
  const tmpS = new THREE.Vector3();

  // efectos compartidos
  const chispas = crearChispas(kit, baja ? 210 : 420); group.add(chispas.object);
  const nube = crearNube(kit, baja ? 360 : 720); group.add(nube.object);
  const kP = baja ? 0.5 : 1;

  // ---------- arco de soldadura (una sola PointLight; intensidad 0 cuando no se suelda para no recompilar sombreadores) ----------
  const arcoLuz = new THREE.PointLight(0xc4d6ff, 0, 6, 2); arcoLuz.name = 'arco-soldadura'; group.add(arcoLuz);
  const texGlow = texResplandor(kit);
  const glowPunta = new THREE.Sprite(kit.mat(new THREE.SpriteMaterial({ map: texGlow, color: new THREE.Color(1.3, 1.6, 2.4), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false })));
  const glowPunto = new THREE.Sprite(kit.mat(new THREE.SpriteMaterial({ map: texGlow, color: new THREE.Color(1.5, 1.8, 2.7), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false })));
  const glowCharco = new THREE.Sprite(kit.mat(new THREE.SpriteMaterial({ map: texGlow, color: new THREE.Color(3, 1.2, 0.26), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false })));
  for (const s of [glowPunta, glowPunto, glowCharco]) { s.visible = false; s.renderOrder = 7; group.add(s); }
  const arcoPos = new Float32Array(16 * 3);
  const arcoGeo = kit.geo(new THREE.BufferGeometry()); const arcoAttr = new THREE.BufferAttribute(arcoPos, 3).setUsage(THREE.DynamicDrawUsage); arcoGeo.setAttribute('position', arcoAttr);
  const arcoLinea = new THREE.LineSegments(arcoGeo, kit.mat(new THREE.LineBasicMaterial({ color: new THREE.Color(2.6, 3.0, 4.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })));
  arcoLinea.frustumCulled = false; arcoLinea.visible = false; arcoLinea.renderOrder = 7; group.add(arcoLinea);

  // ---------- utilidades de superficie ----------
  const nTmp = new THREE.Vector3();
  function aSuperficie(p, nOut, desp) {   // proyecta p sobre el casco (sdf) y lo separa «desp» por la normal
    for (let k = 0; k < 2; k++) {
      const d = hull.sdf ? hull.sdf(p) : 0;
      if (!isFinite(d) || Math.abs(d) > 0.35) break;
      hull.normal(p, nTmp); p.addScaledVector(nTmp, -d);
    }
    if (hull.normal) hull.normal(p, nOut); if (!(nOut.lengthSq() > 0.5)) nOut.set(0, 1, 0);
    return p.addScaledVector(nOut, desp);
  }
  function plantarPlano(geo, centro, Tn, Bn, Nn, desp) {    // coloca un plano (XY local) sobre la piel del casco, vértice a vértice
    const p = geo.attributes.position, nrm = geo.attributes.normal, q = new THREE.Vector3(), nn = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      q.copy(centro).addScaledVector(Tn, p.getX(i)).addScaledVector(Bn, p.getY(i)).addScaledVector(Nn, 0.02);
      aSuperficie(q, nn, desp); p.setXYZ(i, q.x, q.y, q.z); nrm.setXYZ(i, nn.x, nn.y, nn.z);
    }
    p.needsUpdate = true; nrm.needsUpdate = true; geo.computeBoundingSphere(); return geo;
  }
  const distRayo = (O, D, P) => { v4.subVectors(P, O); const t = Math.max(0, v4.dot(D)); return v4.addScaledVector(D, -t).length(); };

  yield;
  // ---------- texturas de las fisuras ----------
  const texHollin = kit.canvas(512, 256, (g, w, h) => {
    const r = rng(77);
    g.save(); g.translate(w / 2, h / 2); g.scale(1, 0.42);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, w / 2); gr.addColorStop(0, 'rgba(14,8,16,.78)'); gr.addColorStop(0.35, 'rgba(22,12,26,.45)'); gr.addColorStop(0.75, 'rgba(40,24,52,.12)'); gr.addColorStop(1, 'rgba(40,24,52,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, w / 2, 0, 7); g.fill(); g.restore();
    for (let i = 0; i < 120; i++) { const x = w * (0.15 + r() * 0.7), y = h * (0.3 + r() * 0.4), rr = 2 + r() * 14; const gg = g.createRadialGradient(x, y, 0, x, y, rr); gg.addColorStop(0, `rgba(10,6,12,${0.15 + r() * 0.3})`); gg.addColorStop(1, 'rgba(10,6,12,0)'); g.fillStyle = gg; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    g.strokeStyle = 'rgba(12,6,14,.35)'; for (let i = 0; i < 40; i++) { const x = w * (0.2 + r() * 0.6), y = h * (0.45 + (r() - 0.5) * 0.2); g.lineWidth = 0.5 + r() * 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 70); g.stroke(); }
  });
  const texRevenido = kit.canvas(256, 64, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(90,70,200,0)'); gr.addColorStop(0.18, 'rgba(110,80,210,.55)'); gr.addColorStop(0.32, 'rgba(70,120,230,.7)'); gr.addColorStop(0.44, 'rgba(220,180,110,.75)');
    gr.addColorStop(0.56, 'rgba(220,180,110,.75)'); gr.addColorStop(0.68, 'rgba(70,120,230,.7)'); gr.addColorStop(0.82, 'rgba(110,80,210,.55)'); gr.addColorStop(1, 'rgba(90,70,200,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });

  const uNow = { value: 0 };
  let ahora = 0;

  // ---------- fisuras ----------
  const hacerFisura = (w, idx) => {
    const r = rng(1013 + idx * 7919);
    const C0 = w.position.clone(), Nn = (w.normal ? w.normal.clone() : new THREE.Vector3(0, 1, 0)).normalize();
    const Tn = (w.tangent ? w.tangent.clone() : new THREE.Vector3(1, 0, 0)); Tn.addScaledVector(Nn, -Tn.dot(Nn)).normalize();
    const Bn = new THREE.Vector3().crossVectors(Nn, Tn).normalize();
    const len = w.length || 1.2, M = Math.max(40, Math.min(110, Math.round(len / 0.02)));
    // recorrido dentado
    const off = new Float32Array(M + 1); let o = 0, zig = 1;
    for (let i = 0; i <= M; i++) { if (r() < 0.22) zig = -zig; o = o * 0.82 + zig * (0.004 + r() * 0.012) + (r() - 0.5) * 0.01; const s = i / M; off[i] = o * Math.sin(Math.PI * s) ** 0.5; }
    const ptsCam = [], nrms = [];
    for (let i = 0; i <= M; i++) {
      const s = i / M, p = C0.clone().addScaledVector(Tn, (s - 0.5) * len).addScaledVector(Bn, off[i]).addScaledVector(Nn, 0.02), nn = new THREE.Vector3();
      aSuperficie(p, nn, 0); ptsCam.push(p); nrms.push(nn);
    }
    // grieta: cinta oscura con bordes emisivos (camino principal + ramas)
    const verts = [], uvs = [], rr = [], idxs = [];
    const cinta = (pts, ns, sDe, ancho) => {
      const base = verts.length / 3;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
        v1.subVectors(b, a).normalize(); v2.crossVectors(ns[i], v1).normalize();
        const wd = ancho(i / (pts.length - 1)), rv = r();
        for (const sd of [-1, 1]) { v3.copy(pts[i]).addScaledVector(v2, sd * wd / 2).addScaledVector(ns[i], 0.006); verts.push(v3.x, v3.y, v3.z); uvs.push(sDe(i / (pts.length - 1)), sd); rr.push(rv); }
        if (i < pts.length - 1) { const q = base + i * 2; idxs.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
      }
    };
    const anchoP = [];
    for (let i = 0; i <= M; i++) anchoP.push((0.012 + 0.024 * Math.sin(Math.PI * i / M) ** 0.7) * (0.7 + 0.6 * r()));
    cinta(ptsCam, nrms, s => s, s => anchoP[Math.round(s * M)]);
    const nRamas = 3 + Math.floor(r() * 2);
    for (let k = 0; k < nRamas; k++) {
      const s0 = 0.12 + r() * 0.76, i0 = Math.round(s0 * M), ang = (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.6), lr = 0.07 + r() * 0.16, nseg = 7;
      const dir = v1.copy(Tn).multiplyScalar(Math.cos(ang) * (r() < 0.5 ? -1 : 1)).addScaledVector(Bn, Math.sin(ang)).normalize().clone();
      const pts = [], ns = []; let p = ptsCam[i0].clone();
      for (let j = 0; j <= nseg; j++) {
        const q = ptsCam[i0].clone().addScaledVector(dir, lr * j / nseg).addScaledVector(Bn, (r() - 0.5) * 0.01).addScaledVector(Nn, 0.02); const nn = new THREE.Vector3();
        aSuperficie(q, nn, 0); pts.push(q); ns.push(nn); p = q;
      }
      const w0 = anchoP[i0] * 0.55;
      cinta(pts, ns, () => s0, s => w0 * (1 - s) + 0.002);
    }
    const gCr = kit.geo(new THREE.BufferGeometry());
    gCr.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); gCr.setAttribute('aUv', new THREE.Float32BufferAttribute(uvs, 2)); gCr.setAttribute('aR', new THREE.Float32BufferAttribute(rr, 1)); gCr.setIndex(idxs); gCr.computeBoundingSphere();
    const mCr = kit.mat(new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uProg: { value: 0 } },
      vertexShader: `attribute vec2 aUv; attribute float aR; varying vec2 vUv; varying float vR; void main(){ vUv = aUv; vR = aR; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uTime; uniform float uProg; varying vec2 vUv; varying float vR;
        void main(){
          float a = abs(vUv.y), s = vUv.x;
          float abierta = smoothstep(uProg - 0.012, uProg + 0.012, s);
          float borde = smoothstep(0.5, 0.86, a) * (1.0 - smoothstep(0.86, 1.0, a));
          float fl = 0.72 + 0.28 * sin(uTime * 2.1 + s * 41.0 + vR * 6.28);
          vec3 c = vec3(0.010, 0.005, 0.016);
          c += vec3(0.52, 0.49, 0.60) * borde * (0.55 + 0.45 * vR) * mix(0.35, 1.0, abierta);                       // canto de chapa abierta
          c += vec3(0.55, 0.30, 1.0) * (1.0 - smoothstep(0.0, 0.42, a)) * 0.85 * abierta * fl * (0.55 + 0.45 * sin(uTime * 1.3 + s * 13.0)); // luz de dentro que se cuela
          float alpha = (1.0 - smoothstep(0.92, 1.0, a)) * mix(0.5, 1.0, abierta);
          gl_FragColor = vec4(c, alpha);
        }`,
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
    }));
    const grieta = new THREE.Mesh(gCr, mCr); grieta.renderOrder = 2; grieta.name = 'fisura-' + (idx + 1); group.add(grieta);
    // halo de hollín y revenido (aparece al soldar)
    const gH = kit.geo(plantarPlano(new THREE.PlaneGeometry(len + 0.55, 0.62, 16, 4), C0, Tn, Bn, Nn, 0.003));
    const halo = new THREE.Mesh(gH, kit.mat(new THREE.MeshStandardMaterial({ map: texHollin, color: 0xffffff, transparent: true, depthWrite: false, roughness: 0.95, metalness: 0.0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 })));
    halo.renderOrder = 1; group.add(halo);
    const uProgRev = { value: 0 }, uTramo = { value: new THREE.Vector2((len + 0.12) / len, 0.06 / len) };
    const mRev = kit.mat(new THREE.MeshStandardMaterial({ map: texRevenido, transparent: true, opacity: 0.5, depthWrite: false, roughness: 0.35, metalness: 0.6, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -6 }));
    mRev.onBeforeCompile = s => {
      s.uniforms.uProgRev = uProgRev; s.uniforms.uTramo = uTramo;
      s.vertexShader = 'varying vec2 vUvRev;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvUvRev = uv;');
      s.fragmentShader = 'uniform float uProgRev; uniform vec2 uTramo;\nvarying vec2 vUvRev;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= smoothstep(uProgRev + 0.02, uProgRev - 0.02, vUvRev.x * uTramo.x - uTramo.y) * smoothstep(0.0, 0.08, vUvRev.x) * smoothstep(1.0, 0.92, vUvRev.x);');
    };
    mRev.customProgramCacheKey = () => 'revenido';
    const gR = kit.geo(plantarPlano(new THREE.PlaneGeometry(len + 0.12, 0.125, 24, 2), C0, Tn, Bn, Nn, 0.004));
    const revenido = new THREE.Mesh(gR, mRev); revenido.renderOrder = 2; group.add(revenido);
    // cordón de soldadura: aT = instante en que se soldó cada anillo (−1 = aún no)
    const NB = Math.max(48, Math.min(170, Math.round(len / 0.009))), RS = 7;
    const bPos = new Float32Array((NB + 1) * RS * 3), bOff = new Float32Array((NB + 1) * RS * 3), bNor = new Float32Array((NB + 1) * RS * 3), bT = new Float32Array((NB + 1) * RS).fill(-1), bIdx = [];
    const ringS = new Float32Array(NB + 1);
    for (let i = 0; i <= NB; i++) {
      const s = i / NB, fi = s * M, i0 = Math.floor(fi), i1 = Math.min(M, i0 + 1), f = fi - i0;
      v1.lerpVectors(ptsCam[i0], ptsCam[i1], f); v2.lerpVectors(nrms[i0], nrms[i1], f).normalize();
      v3.subVectors(ptsCam[Math.min(M, i0 + 1)], ptsCam[Math.max(0, i0 === i1 ? i0 - 1 : i0)]).normalize(); // dirección local
      const q = v4.crossVectors(v2, v3).normalize();
      const rad = 0.0175 * (1 + 0.13 * Math.sin(s * len * Math.PI * 2 / 0.011)) * Math.max(0.35, smooth(s / 0.04) * smooth((1 - s) / 0.04));
      ringS[i] = s;
      for (let k = 0; k < RS; k++) {
        const th = Math.PI * k / (RS - 1), c = Math.cos(th), sn = Math.sin(th), j = (i * RS + k) * 3;
        bPos[j] = v1.x + v2.x * 0.002; bPos[j + 1] = v1.y + v2.y * 0.002; bPos[j + 2] = v1.z + v2.z * 0.002;
        bOff[j] = (q.x * c * 1.3 + v2.x * sn * 0.7) * rad; bOff[j + 1] = (q.y * c * 1.3 + v2.y * sn * 0.7) * rad; bOff[j + 2] = (q.z * c * 1.3 + v2.z * sn * 0.7) * rad;
        tmpS.set(q.x * c / 1.3 + v2.x * sn / 0.7, q.y * c / 1.3 + v2.y * sn / 0.7, q.z * c / 1.3 + v2.z * sn / 0.7).normalize();
        bNor[j] = tmpS.x; bNor[j + 1] = tmpS.y; bNor[j + 2] = tmpS.z;
        if (i < NB && k < RS - 1) { const a = i * RS + k, b = a + RS; bIdx.push(a, a + 1, b, a + 1, b + 1, b); }
      }
    }
    const gB = kit.geo(new THREE.BufferGeometry());
    gB.setAttribute('position', new THREE.BufferAttribute(bPos, 3)); gB.setAttribute('normal', new THREE.BufferAttribute(bNor, 3)); gB.setAttribute('aOff', new THREE.BufferAttribute(bOff, 3));
    const aT = new THREE.BufferAttribute(bT, 1).setUsage(THREE.DynamicDrawUsage); gB.setAttribute('aT', aT); gB.setIndex(bIdx);
    gB.computeBoundingSphere(); gB.boundingSphere.radius += 0.05;
    const mB = kit.mat(new THREE.MeshStandardMaterial({ color: 0xa29db2, metalness: 0.88, roughness: 0.28 }));
    mB.onBeforeCompile = s => {
      s.uniforms.uNow = uNow;
      s.vertexShader = 'attribute vec3 aOff;\nattribute float aT;\nuniform float uNow;\nvarying float vAge;\n' + s.vertexShader.replace('#include <begin_vertex>',
        'float edadS = uNow - aT; float crece = aT < 0.0 ? 0.0 : clamp(edadS / 0.16, 0.0, 1.0); vAge = aT < 0.0 ? 100.0 : edadS;\nvec3 transformed = vec3( position ) + aOff * crece;');
      s.fragmentShader = 'varying float vAge;\n' + s.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\nfloat calor = max(0.0, exp(-vAge * 0.95) - 0.02);\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.035, 0.03), clamp(calor * 1.5, 0.0, 1.0));')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += mix(vec3(1.0, 0.18, 0.025), vec3(1.0, 0.78, 0.48), calor * calor) * calor * 9.0;');
    };
    mB.customProgramCacheKey = () => 'cordon-soldadura';
    const cordon = new THREE.Mesh(gB, mB); cordon.castShadow = false; cordon.receiveShadow = true; cordon.renderOrder = 3; group.add(cordon);
    // muestras para apuntar
    const muestras = []; for (let i = 0; i <= 8; i++) muestras.push(ptsCam[Math.round(i / 8 * M)]);
    const n = idx + 1;
    const tarea = { id: w.id || 'soldadura-' + n, tipo: 'soldar', titulo: `Soldar la fisura ${n}`, detalle: w.zona || 'Casco exterior', estado: 'pendiente', progreso: 0, objetivo: C0.clone() };
    const marcador = { id: tarea.id, position: C0.clone().addScaledVector(Nn, 0.12), label: `Fisura ${n}`, kind: 'tarea', done: false };
    return { idx, tarea, marcador, C0, Nn, Tn, Bn, len, M, pts: ptsCam, nrms, muestras, grieta, mCr, uProgRev, cordon, aT, ringS, RS, NB, prog: 0, hecha: false, proxGas: r() * 0.3, proxChispa: 1 + r() * 4, r };
  };
  const fisuras = []; for (const [i, w] of (A.welds || []).entries()) { yield; fisuras.push(hacerFisura(w, i)); }
  yield;
  const puntoFisura = (f, s, out, nOut) => {
    const fi = clamp01(s) * f.M, i0 = Math.floor(fi), i1 = Math.min(f.M, i0 + 1), k = fi - i0;
    out.lerpVectors(f.pts[i0], f.pts[i1], k); if (nOut) nOut.lerpVectors(f.nrms[i0], f.nrms[i1], k).normalize(); return out;
  };

  // ---------- módulo de sensores ----------
  const sensorA = A.sensor, taquillaA = A.locker;
  const quatDe = (normal, up, out) => {
    const z = v1.copy(normal).normalize(), y = v2.copy(up || UP); y.addScaledVector(z, -y.dot(z));
    if (y.lengthSq() < 1e-4) y.set(1, 0, 0).addScaledVector(z, -z.x); y.normalize();
    const x = v3.crossVectors(y, z).normalize(); tmpM.makeBasis(x, y, z); return out.setFromRotationMatrix(tmpM);
  };
  let roto = null, nuevo = null, portador = null;
  const sensorQ = new THREE.Quaternion(), taquillaQ = new THREE.Quaternion();
  if (sensorA) {
    roto = buildSensorModule({ estado: 'roto', calidad });
    quatDe(sensorA.normal, sensorA.up, sensorQ);
    roto.object.position.copy(sensorA.position); roto.object.quaternion.copy(sensorQ); group.add(roto.object);
  }
  yield;
  if (taquillaA) {
    nuevo = buildSensorModule({ estado: 'nuevo', calidad });
    quatDe(taquillaA.normal, UP, taquillaQ);
    nuevo.object.quaternion.copy(taquillaQ);
    nuevo.object.position.copy(taquillaA.position).addScaledVector(taquillaA.normal, -0.42);
    nuevo.object.visible = false; group.add(nuevo.object);
    for (const b of nuevo.pernos) b.position.z = b.userData.base.z + 0.06;
    portador = new THREE.Group(); portador.name = 'modulo-en-mano';
  }
  yield;
  const modTarea = sensorA && taquillaA ? { id: 'modulo', tipo: 'modulo', titulo: 'Cambiar el módulo de sensores MS-4', detalle: 'Coge un módulo de repuesto de la taquilla junto a la compuerta.', estado: 'pendiente', progreso: 0, objetivo: taquillaA.position.clone() } : null;
  const mod = { cogido: false, sacando: 0, desat: 0, quitado: false, retirando: -1, inst: 0, instalado: false, instalando: false, desde: new THREE.Vector3(), desdeQ: new THREE.Quaternion(), proxChispa: 1.5 };
  const marcadorModulo = sensorA ? { id: 'modulo', position: sensorA.position.clone().addScaledVector(sensorA.normal, 0.25), label: 'Módulo de sensores', kind: 'tarea', done: false } : null;
  const marcadorTaquilla = taquillaA ? { id: 'taquilla', position: taquillaA.position.clone(), label: 'Taquilla de repuestos', kind: 'taquilla', done: false } : null;

  // ---------- regreso ----------
  const escTarea = { id: 'esclusa', tipo: 'esclusa', titulo: 'Volver a la esclusa', detalle: 'Entra y cierra la compuerta exterior.', estado: 'pendiente', progreso: 0, objetivo: hatchA.center.clone() };
  const marcadorEsclusa = { id: 'esclusa', position: hatchA.center.clone(), label: 'Esclusa', kind: 'esclusa', done: false };

  const list = [...fisuras.map(f => f.tarea)]; if (modTarea) list.push(modTarea); list.push(escTarea);
  const markers = [...fisuras.map(f => f.marcador)]; if (marcadorModulo) markers.push(marcadorModulo); if (marcadorTaquilla) markers.push(marcadorTaquilla); markers.push(marcadorEsclusa);
  const reparaciones = list.filter(t => t.tipo !== 'esclusa');

  // ---------- estado general ----------
  const P = { texto: '', progreso: null };
  const tasks = {
    list, markers, phase: 'despresurizando', pressure: P_ATM, prompt: null, carrying: null, arc: 0,
    startExit, requestReturn, update, dispose,
    on(n, f) { (ev[n] ||= []).push(f); return () => { const l = ev[n]; const i = l ? l.indexOf(f) : -1; if (i >= 0) l.splice(i, 1); }; },
  };
  let ciclo = null;          // { tipo: 'salida' | 'regreso', t, hitos }
  let fuera = false, tExterior = 0, herramienta = null, completadoAvisado = false, regresoEmitido = false, vivo = true;
  let hold = { id: null, t: 0 }, vahoAcum = 0, hieloAcum = 0;
  const setFase = ph => { if (tasks.phase === ph) return; tasks.phase = ph; emit('fase', { phase: ph }); };
  const setHerramienta = h => { if (h === herramienta) return; herramienta = h; try { eva.setTool(h); } catch (e) { /* traje ya liberado */ } };
  const setPresion = kpa => { tasks.pressure = Math.max(0, Math.min(P_ATM, kpa)); room?.setPressure?.(tasks.pressure / P_ATM); };
  const completadas = () => reparaciones.filter(t => t.estado === 'hecha').length;
  const estadisticas = () => ({ completadas: completadas(), total: reparaciones.length, tiempo: Math.round(tExterior) });

  function startExit() {
    if (!vivo || ciclo?.tipo === 'salida' || tasks.phase === 'exterior') return;
    ciclo = { tipo: 'salida', t: 0, hitos: new Set() };
    try { eva.setEnabled(false); } catch (e) { /* */ }
    hull.setHatch?.(0); room?.setState?.('ciclo'); setPresion(P_ATM);
    tasks.phase = null; setFase('despresurizando');
    cue('cerrojo'); decir('Iniciando ciclo de despresurización.', 'Ordenador');
  }
  function iniciarRegreso() {
    ciclo = { tipo: 'regreso', t: 0, hitos: new Set() };
    try { eva.setEnabled(false); } catch (e) { /* */ }
    setHerramienta(null); escTarea.estado = 'activa';
    setFase('presurizando'); room?.setState?.('ciclo');
    cue('escotilla'); decir('Cerrando la compuerta exterior.', 'Ordenador');
  }
  function terminar(rapido) {
    if (regresoEmitido) return; regresoEmitido = true; ciclo = null;
    hull.setHatch?.(0); setPresion(P_ATM); room?.setState?.('presurizada');
    setHerramienta(null);
    try { if (portador && portador.parent) eva.carry(null); eva.refill(); if (rapido) eva.setEnabled(false); } catch (e) { /* */ }
    tasks.carrying = null; tasks.prompt = null; tasks.arc = 0; apagarArco();
    escTarea.estado = 'hecha'; escTarea.progreso = 1; marcadorEsclusa.done = true;
    setFase('fin');
    emit('regreso', estadisticas());
  }
  function requestReturn() { if (!vivo || regresoEmitido) return; terminar(true); }

  // ---------- efectos ----------
  function apagarArco() { arcoLuz.intensity = 0; arcoLinea.visible = glowPunta.visible = glowPunto.visible = glowCharco.visible = false; }
  const rnd = Math.random;
  function emitirHielo(n, fuerza) {
    const c = hatchA.center, o = hatchA.outward, up = hatchA.up || UP;
    v3.crossVectors(up, o).normalize();
    for (let i = 0; i < n; i++) {
      const px = c.x - o.x * (0.6 + rnd() * 0.9) + v3.x * (rnd() - 0.5) * hatchA.width * 0.8 + up.x * (rnd() - 0.5) * hatchA.height * 0.8;
      const py = c.y - o.y * (0.6 + rnd() * 0.9) + v3.y * (rnd() - 0.5) * hatchA.width * 0.8 + up.y * (rnd() - 0.5) * hatchA.height * 0.8;
      const pz = c.z - o.z * (0.6 + rnd() * 0.9) + v3.z * (rnd() - 0.5) * hatchA.width * 0.8 + up.z * (rnd() - 0.5) * hatchA.height * 0.8;
      const sp = (1.4 + rnd() * 4.2) * fuerza, ex = (rnd() - 0.5) * 0.7, ey = (rnd() - 0.5) * 0.7;
      const vx = (o.x + v3.x * ex + up.x * ey) * sp, vy = (o.y + v3.y * ex + up.y * ey) * sp, vz = (o.z + v3.z * ex + up.z * ey) * sp;
      if (rnd() < 0.72) nube.emit(px, py, pz, vx, vy, vz, 2.5 + rnd() * 3, 0.018 + rnd() * 0.03, 0.025 + rnd() * 0.03, 1.5, 1.75, 2.3, 1.0, 1, 0);
      else nube.emit(px, py, pz, vx * 0.7, vy * 0.7, vz * 0.7, 0.9 + rnd() * 1.1, 0.25 + rnd() * 0.3, 1.2 + rnd() * 1.4, 0.75, 0.78, 1.0, 0.22, 0, 0.5);
    }
  }
  function emitirVaho(n, inv) {   // condensación en la sala al bajar o subir la presión
    const c = hatchA.inside || hatchA.center;
    for (let i = 0; i < n; i++) {
      const px = c.x + (rnd() - 0.5) * 5, py = 0.6 + rnd() * 1.9, pz = c.z - 0.5 - rnd() * 4.5;
      nube.emit(px, py, pz, (rnd() - 0.5) * 0.15, (inv ? -0.04 : 0.05) + (rnd() - 0.5) * 0.05, (rnd() - 0.5) * 0.15, 3 + rnd() * 2, 0.6 + rnd() * 0.6, 1.4 + rnd() * 1.2, 0.8, 0.76, 1.0, 0.07, 0, 0.2);
    }
  }
  function chispasEn(p, n, nrm, tipo, vel, vida, rebote) {
    for (let i = 0; i < n; i++) {
      v1.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
      const u = -0.35 + rnd() * 1.35;   // algunas salen rasantes o contra la chapa: rebotan
      v1.addScaledVector(nrm, u - v1.dot(nrm)).normalize();
      const sp = vel * (0.35 + rnd() * 0.85);
      chispas.emit(p.x + nrm.x * 0.015, p.y + nrm.y * 0.015, p.z + nrm.z * 0.015, v1.x * sp, v1.y * sp, v1.z * sp, vida * (0.5 + rnd() * 0.9), tipo, rebote && rnd() < 0.5);
    }
  }

  // ---------- fases ----------
  function hito(nombre, cuando, fn) { if (ciclo.t >= cuando && !ciclo.hitos.has(nombre)) { ciclo.hitos.add(nombre); fn(); } }
  function actualizarCiclo(dt) {
    // la compuerta no se abre hasta que el cielo y el planeta estén listos: la esclusa aguanta con las bombas en marcha
    if (ciclo.tipo === 'salida' && ciclo.t < T.despres && ciclo.t + dt >= T.despres && opts.listo && !opts.listo()) dt = 0;
    ciclo.t += dt; const t = ciclo.t;
    if (ciclo.tipo === 'salida') {
      const x = t / T.despres;
      setPresion(P_ATM * curvaVacio(x));
      if (x < 1) { vahoAcum += dt * 7 * kP * (1 - x); while (vahoAcum >= 1) { vahoAcum -= 1; emitirVaho(1, false); } }
      hito('sellada', 2.4, () => { cue('clic'); decir('Puerta interior sellada. Bombas de vacío en marcha.', 'Ordenador'); });
      hito('estanco', 5.0, () => decir('Presión por debajo de 10 kPa. Traje estanco.', 'Ordenador'));
      hito('cero', T.despres, () => { setPresion(0); room?.setState?.('vacio'); cue('cerrojo'); decir('Presión a cero. Abriendo la compuerta exterior.', 'Ordenador'); });
      const t0 = T.despres + 0.4;
      hito('abre', t0, () => cue('escotilla'));
      if (t >= t0) {
        const k = clamp01((t - t0) / T.abrir); hull.setHatch?.(smooth(k));
        const r = t - t0; if (r < 1.6) { hieloAcum += dt * 260 * kP * Math.exp(-r * 1.6) * 1.6; while (hieloAcum >= 1) { hieloAcum -= 1; emitirHielo(1, 1.15 - r * 0.25); } }
      }
      hito('fuera', t0 + T.abrir, () => {
        hull.setHatch?.(1); ciclo = null; setFase('exterior');
        try { eva.setEnabled(true); } catch (e) { /* */ }
        cue('ok'); decir('Cable de seguridad enganchado. Buen paseo, capitán.', 'Puente');
        tareasAviso = 2.6;
      });
    } else {
      hull.setHatch?.(1 - smooth(t / T.cerrar));
      hito('cerrada', T.cerrar, () => { hull.setHatch?.(0); cue('cerrojo'); decir('Compuerta cerrada. Presurizando la esclusa.', 'Ordenador'); });
      if (t >= T.cerrar) {
        const x = clamp01((t - T.cerrar) / T.pres);
        setPresion(P_ATM * (1 - curvaVacio(x)));
        if (x < 1) { vahoAcum += dt * 6 * kP * (1 - x); while (vahoAcum >= 1) { vahoAcum -= 1; emitirVaho(1, true); } }
      }
      hito('presurizada', T.cerrar + T.pres, () => {
        setPresion(P_ATM); room?.setState?.('presurizada');
        try { eva.refill(); } catch (e) { /* */ }
        cue('ok'); decir('Esclusa presurizada. Ya puedes quitarte el casco, capitán.', 'Puente');
        terminar(false);
      });
    }
  }
  let tareasAviso = -1, saludada = false;

  // ---------- interacción ----------
  function fijarPrompt(texto, progreso) { P.texto = texto; P.progreso = progreso; tasks.prompt = P; }
  function mantener(id, dt) { if (hold.id !== id) { hold.id = id; hold.t = 0; } if (eva.input?.useHeld) hold.t += dt; return hold.t; }

  function actualizarExterior(dt, t) {
    tExterior += dt;
    if (tareasAviso > 0) { tareasAviso -= dt; if (tareasAviso <= 0) decir(modTarea ? `Tienes ${NUM[fisuras.length] || fisuras.length} fisuras que soldar y el módulo de sensores MS-4 que cambiar. Te las marco en el visor.` : 'Tienes fisuras que soldar. Te las marco en el visor.', 'Puente', 7000); }
    const st = eva.state, pos = st.position, aim = eva.aim, O = aim.origin, D = aim.direction;
    if (!st.inside) fuera = true;
    if (!saludada && hull.anchors.libelula && pos.distanceToSquared(hull.anchors.libelula) < 60) { saludada = true; decir('Esa es la Libélula. Arranca al segundo intento: el primero es un saludo.', 'Puente', 7000); }
    tasks.prompt = null;
    const usar = !!eva.input?.useHeld;
    let mejor = null, mejorD = 1e9, cerca = null;

    // fisuras: herramienta, objetivo
    let fisCerca = null, dCerca = 1e9;
    for (const f of fisuras) {
      if (f.hecha) continue;
      let dmin = 1e9; for (const m of f.muestras) { const d = m.distanceTo(pos); if (d < dmin) dmin = d; }
      if (dmin < dCerca) { dCerca = dmin; fisCerca = f; }
      if (dmin <= ALCANCE) {
        let da = 1e9; for (const m of f.muestras) { const d = distRayo(O, D, m); if (d < da) da = d; }
        if (da < 0.42 && da < mejorD) { mejorD = da; mejor = { tipo: 'soldar', f }; }
        else if (!cerca) cerca = { texto: 'Apunta a la fisura con el soldador', id: 'hint' };
      }
    }
    setHerramienta(fisCerca && dCerca < ALCANCE_HERRAMIENTA ? 'soldador' : null);

    // módulo: taquilla y mástil
    if (modTarea && !mod.instalado) {
      if (!mod.cogido && mod.sacando === 0 && taquillaA) {
        const d = taquillaA.position.distanceTo(pos);
        if (d <= ALCANCE) { const da = distRayo(O, D, taquillaA.position); if (da < 0.5 && da < mejorD) { mejorD = da; mejor = { tipo: 'coger' }; } else if (!cerca) cerca = { texto: 'Apunta a la taquilla de repuestos', id: 'hint' }; }
      }
      if (sensorA) {
        const centro = v2.copy(sensorA.position).addScaledVector(sensorA.normal, 0.175);
        const d = centro.distanceTo(pos);
        if (d <= ALCANCE) {
          const da = distRayo(O, D, centro);
          if (da < 0.5) {
            if (!mod.quitado && mod.retirando < 0) { if (da < mejorD) { mejorD = da; mejor = { tipo: 'desatornillar' }; } }
            else if (mod.quitado && (mod.cogido && tasks.carrying === 'modulo-nuevo' || mod.instalando)) { if (da < mejorD) { mejorD = da; mejor = { tipo: 'instalar' }; } }
            else if (mod.quitado && !mod.cogido && !cerca) cerca = { texto: 'Te falta el módulo nuevo: está en la taquilla junto a la compuerta', id: 'hint' };
          } else if (!cerca) cerca = { texto: 'Apunta al módulo de sensores', id: 'hint' };
        }
      }
    }
    // regreso
    if (st.inside && fuera) { mejor = { tipo: 'cerrar' }; }

    let soldandoAhora = null;
    if (mejor) {
      const tipo = mejor.tipo;
      if (tipo === 'soldar') {
        const f = mejor.f; mantener('soldar-' + f.idx, dt);
        if (usar) { soldandoAhora = f; avanzarSoldadura(f, dt); }
        fijarPrompt('Mantén E para soldar', f.prog);
      } else if (tipo === 'coger') {
        const h = mantener('coger', dt); fijarPrompt('Mantén E para coger el módulo', clamp01(h / T.coger));
        if (h >= T.coger) { mod.sacando = 1e-4; cue('clic'); hold.id = null; }
      } else if (tipo === 'desatornillar') {
        mantener('desat', dt);
        if (usar) { mod.desat = Math.min(1, mod.desat + dt / T.desatornillar); modTarea.estado = 'activa'; }
        fijarPrompt('Mantén E para desatornillar el módulo averiado', mod.desat);
        if (mod.desat >= 1 && mod.retirando < 0) { mod.retirando = 0; cue('clic'); }
      } else if (tipo === 'instalar') {
        mantener('inst', dt);
        if (usar) {
          if (!mod.instalando) empezarInstalacion();
          mod.inst = Math.min(1, mod.inst + dt / T.instalar);
        }
        fijarPrompt('Mantén E para instalar el módulo nuevo', mod.inst);
        if (mod.inst >= 1) acabarInstalacion();
      } else if (tipo === 'cerrar') {
        const h = mantener('cerrar', dt); fijarPrompt('Mantén E para cerrar la compuerta', clamp01(h / T.cerrarHold));
        if (h >= T.cerrarHold) { hold.id = null; tasks.prompt = null; iniciarRegreso(); }
      }
    } else { hold.id = null; if (cerca) fijarPrompt(cerca.texto, null); }
    efectosSoldadura(dt, t, soldandoAhora);
  }

  function avanzarSoldadura(f, dt) {
    const p0 = f.prog, p1 = Math.min(1, p0 + dt / T.soldar);
    f.prog = p1; f.tarea.progreso = p1; f.tarea.estado = 'activa';
    // marca la hora de soldadura de los anillos que ha pasado el frente
    const arr = f.aT.array; let toc = false;
    for (let i = 0; i <= f.NB; i++) {
      const s = f.ringS[i]; if (s <= p0 || s > p1) { if (s > p1) break; continue; }
      const tt = ahora - (p1 - s) * T.soldar; for (let k = 0; k < f.RS; k++) arr[i * f.RS + k] = tt; toc = true;
    }
    if (p0 === 0) { const tt = ahora; for (let k = 0; k < f.RS; k++) arr[k] = tt; toc = true; }
    if (toc) f.aT.needsUpdate = true;
    f.mCr.uniforms.uProg.value = p1;
    if (p1 >= 1 && !f.hecha) {
      f.hecha = true; f.tarea.estado = 'hecha'; f.marcador.done = true;
      emit('tarea', { id: f.tarea.id, titulo: f.tarea.titulo });
      const quedan = fisuras.filter(x => !x.hecha).length;
      decir(quedan ? `Fisura sellada. ${quedan === 1 ? 'Queda una' : 'Quedan ' + (NUM[quedan] || quedan)}.` : 'Última fisura sellada. Buen trabajo.', 'Ordenador');
    }
  }

  const arcoA = new THREE.Vector3(), arcoB = new THREE.Vector3(), arcoN = new THREE.Vector3();
  let chispaAcum = 0;
  function efectosSoldadura(dt, t, f) {
    if (!f) { tasks.arc = Math.max(0, tasks.arc - dt * 8); if (tasks.arc <= 0) apagarArco(); else arcoLuz.intensity *= 0.6; return; }
    puntoFisura(f, f.prog, arcoB, arcoN);
    if (eva.toolTip) eva.toolTip.getWorldPosition(arcoA); else arcoA.copy(eva.aim.origin).addScaledVector(eva.aim.direction, 0.6);
    const fl = 0.55 + 0.45 * Math.abs(Math.sin(t * 61) * Math.sin(t * 23.7 + 1.3)) + (rnd() < 0.08 ? 0.3 : 0);
    tasks.arc = Math.min(1, fl);
    arcoLuz.position.copy(arcoB).addScaledVector(arcoN, 0.38); arcoLuz.intensity = 0.22 + 0.55 * fl;
    // línea del arco (zigzag que cambia cada fotograma)
    v1.subVectors(arcoB, arcoA); const L = v1.length(); v1.normalize();
    v2.crossVectors(v1, arcoN); if (v2.lengthSq() < 1e-4) v2.set(1, 0, 0); v2.normalize(); v3.crossVectors(v1, v2);
    const segs = 8; let px = arcoA.x, py = arcoA.y, pz = arcoA.z;
    for (let i = 1; i <= segs; i++) {
      const s = i / segs, j = (i - 1) * 6, amp = i === segs ? 0 : L * 0.06 * Math.sin(Math.PI * s);
      const a = (rnd() - 0.5) * 2 * amp, b = (rnd() - 0.5) * 2 * amp;
      const nx = arcoA.x + (arcoB.x - arcoA.x) * s + v2.x * a + v3.x * b, ny = arcoA.y + (arcoB.y - arcoA.y) * s + v2.y * a + v3.y * b, nz = arcoA.z + (arcoB.z - arcoA.z) * s + v2.z * a + v3.z * b;
      arcoPos[j] = px; arcoPos[j + 1] = py; arcoPos[j + 2] = pz; arcoPos[j + 3] = nx; arcoPos[j + 4] = ny; arcoPos[j + 5] = nz; px = nx; py = ny; pz = nz;
    }
    arcoGeo.setDrawRange(0, segs * 2); arcoAttr.needsUpdate = true; arcoLinea.visible = rnd() < 0.85;
    // resplandores (desplazados hacia la cámara para no cortarse con la chapa)
    v4.subVectors(camera.position, arcoB).normalize();
    glowPunto.position.copy(arcoB).addScaledVector(v4, 0.1); glowPunto.scale.setScalar(0.10 + 0.10 * fl); glowPunto.visible = true;
    glowCharco.position.copy(arcoB).addScaledVector(v4, 0.04).addScaledVector(arcoN, 0.01); glowCharco.scale.setScalar(0.055 + 0.015 * fl); glowCharco.visible = true;
    glowPunta.position.copy(arcoA); glowPunta.scale.setScalar(0.035 + 0.03 * fl); glowPunta.visible = true;
    // chispas en gravedad cero
    chispaAcum += dt * 150 * kP;
    const n = Math.floor(chispaAcum); chispaAcum -= n;
    if (n > 0) chispasEn(arcoB, n, arcoN, 0, 4.2, 1.5, true);
    if (rnd() < dt * 12) nube.emit(arcoB.x + arcoN.x * 0.03, arcoB.y + arcoN.y * 0.03, arcoB.z + arcoN.z * 0.03, arcoN.x * 0.25, arcoN.y * 0.25, arcoN.z * 0.25, 0.7, 0.05, 0.3, 1.0, 0.55, 0.3, 0.25, 0, 0.8);
  }

  function empezarInstalacion() {
    mod.instalando = true; modTarea.estado = 'activa';
    const o = nuevo.object; o.updateWorldMatrix(true, false);
    tmpM.copy(o.matrixWorld);
    try { eva.carry(null); } catch (e) { /* */ }
    portador.remove(o); group.add(o);
    tmpM.decompose(o.position, o.quaternion, tmpS); o.scale.set(1, 1, 1);
    mod.desde.copy(o.position); mod.desdeQ.copy(o.quaternion);
    tasks.carrying = mod.quitado ? 'modulo-viejo' : null;
    cue('clic');
  }
  function acabarInstalacion() {
    if (mod.instalado) return;
    mod.instalado = true; mod.instalando = false;
    nuevo.setLeds('ok'); nuevo.setScanner(true);
    modTarea.estado = 'hecha'; modTarea.progreso = 1; modTarea.detalle = 'Sensores de largo alcance en línea.'; modTarea.objetivo.copy(sensorA.position);
    marcadorModulo.done = true;
    emit('tarea', { id: modTarea.id, titulo: modTarea.titulo });
    decir('Sensores de largo alcance en línea. Gracias, capitán.', 'Puente');
  }

  function actualizarModulo(dt, t) {
    if (!modTarea) return;
    roto?.update(dt, t); nuevo?.update(dt, t);
    // sacar de la taquilla
    if (mod.sacando > 0 && !mod.cogido) {
      mod.sacando = Math.min(1, mod.sacando + dt / 0.9);
      const o = nuevo.object; o.visible = true;
      o.position.copy(taquillaA.position).addScaledVector(taquillaA.normal, -0.42 + 0.72 * smooth(mod.sacando));
      if (mod.sacando >= 1) {
        mod.cogido = true; marcadorTaquilla.done = true;
        o.position.set(0, 0, -0.175); o.quaternion.identity(); portador.add(o);
        try { eva.carry(portador); } catch (e) { /* */ }
        tasks.carrying = 'modulo-nuevo'; modTarea.estado = 'activa';
        decir('Módulo MS-4 de repuesto en la mano.', 'Ordenador');
      }
    }
    // desatornillar: los pernos giran y salen (avance ligado al tiempo mantenido)
    if (roto && !mod.quitado) {
      roto.pernos.forEach((b, i) => {
        const k = clamp01((mod.desat - i * 0.2) / 0.32);
        b.position.z = b.userData.base.z + 0.06 * smooth(k); b.rotation.z = -k * Math.PI * 8;
      });
      if (mod.desat > 0 && mod.desat < 1 && eva.input?.useHeld && rnd() < dt * 4) { roto.quemado.getWorldPosition(v1); chispasEn(v1, 2, sensorA.normal, 1, 1.2, 0.3, false); }
    }
    // retirar el módulo averiado y sujetarlo al arnés (nada de basura espacial)
    if (mod.retirando >= 0 && !mod.quitado) {
      mod.retirando += dt; const r = mod.retirando, o = roto.object;
      if (r < 0.7) o.position.copy(sensorA.position).addScaledVector(sensorA.normal, 0.35 * smooth(r / 0.7));
      else {
        const k = smooth((r - 0.7) / 0.8); v1.copy(sensorA.position).addScaledVector(sensorA.normal, 0.35);
        v2.copy(eva.state.position).addScaledVector(UP, -0.5); o.position.lerpVectors(v1, v2, k); o.scale.setScalar(Math.max(0.001, 1 - k));
      }
      if (r >= 1.5) {
        mod.quitado = true; o.visible = false; roto.setLeds('apagado');
        tasks.carrying = tasks.carrying === 'modulo-nuevo' ? 'modulo-nuevo' : 'modulo-viejo';
        cue('clic'); decir('Módulo averiado sujeto al arnés.', 'Ordenador');
      }
    }
    // instalar: de la mano al zócalo, entra y se atornilla
    if (mod.instalando || mod.instalado) {
      const k = mod.instalado ? 1 : mod.inst, o = nuevo.object;
      const ka = smooth(clamp01(k / 0.45)), kb = smooth(clamp01((k - 0.45) / 0.25)), kc = clamp01((k - 0.7) / 0.3);
      v1.copy(sensorA.position).addScaledVector(sensorA.normal, 0.3);
      o.position.lerpVectors(mod.desde, v1, ka).addScaledVector(sensorA.normal, -0.3 * kb);
      o.quaternion.slerpQuaternions(mod.desdeQ, sensorQ, ka);
      nuevo.pernos.forEach((b, i) => { const q = clamp01((kc - i * 0.15) / 0.4); b.position.z = b.userData.base.z + 0.06 * (1 - smooth(q)); b.rotation.z = q * Math.PI * 8; });
    }
    // chispas ocasionales del averiado
    if (roto && !mod.quitado && mod.retirando < 0) {
      mod.proxChispa -= dt;
      if (mod.proxChispa <= 0) { mod.proxChispa = 1.4 + rnd() * 2.8; roto.quemado.getWorldPosition(v1); v2.copy(sensorA.normal).add(sensorA.up || UP).normalize(); chispasEn(v1, 5 + Math.floor(rnd() * 9), v2, 1, 1.8, 0.45, false); }
    }
    // lista
    if (!mod.instalado) {
      modTarea.progreso = ((mod.cogido ? 1 : mod.sacando) + (mod.quitado ? 1 : mod.desat * 0.95) + mod.inst) / 3;
      modTarea.detalle = !mod.cogido && !mod.quitado ? (mod.desat > 0 ? 'Termina de desatornillar el módulo averiado o coge el repuesto de la taquilla.' : 'Coge un módulo de repuesto de la taquilla junto a la compuerta.')
        : !mod.cogido ? 'Coge un módulo de repuesto de la taquilla junto a la compuerta.'
          : !mod.quitado ? 'Desatornilla el módulo averiado del mástil de sensores.' : 'Instala el módulo nuevo en el mástil.';
      modTarea.objetivo.copy(!mod.cogido ? taquillaA.position : sensorA.position);
    }
  }

  function actualizarFisuras(dt, t) {
    for (const f of fisuras) {
      f.mCr.uniforms.uTime.value = t;
      f.uProgRev.value = f.prog;
      if (f.hecha) continue;
      // gas que escapa por la parte abierta
      f.proxGas -= dt * (1 - f.prog * 0.85);
      while (f.proxGas <= 0) {
        f.proxGas += 1 / (13 * kP);
        const s = f.prog + rnd() * (1 - f.prog); puntoFisura(f, s, v1, v2);
        const sp = 0.45 + rnd() * 0.75;
        nube.emit(v1.x + v2.x * 0.02, v1.y + v2.y * 0.02, v1.z + v2.z * 0.02,
          v2.x * sp + f.Tn.x * (rnd() - 0.5) * 0.25 + f.Bn.x * (rnd() - 0.5) * 0.25, v2.y * sp + f.Tn.y * (rnd() - 0.5) * 0.25 + f.Bn.y * (rnd() - 0.5) * 0.25, v2.z * sp + f.Tn.z * (rnd() - 0.5) * 0.25 + f.Bn.z * (rnd() - 0.5) * 0.25,
          1.3 + rnd() * 1.1, 0.05 + rnd() * 0.05, 0.35 + rnd() * 0.35, 0.85, 0.8, 1.0, 0.2, 0, 0.15);
        if (rnd() < 0.25) nube.emit(v1.x + v2.x * 0.03, v1.y + v2.y * 0.03, v1.z + v2.z * 0.03, v2.x * sp * 1.6, v2.y * sp * 1.6, v2.z * sp * 1.6, 1.4 + rnd(), 0.012, 0.02, 1.3, 1.5, 2.0, 0.8, 1, 0);
      }
      // chispas ocasionales
      f.proxChispa -= dt;
      if (f.proxChispa <= 0) { f.proxChispa = 2.5 + rnd() * 4; const s = f.prog + rnd() * (1 - f.prog); puntoFisura(f, s, v1, v2); chispasEn(v1, 4 + Math.floor(rnd() * 6), v2, 1, 1.6, 0.4, false); }
    }
  }

  function update(dt = 1 / 60, t = 0) {
    if (!vivo) return;
    ahora += dt; uNow.value = ahora;
    if (ciclo) actualizarCiclo(dt);
    if (tasks.phase === 'exterior' && !ciclo) actualizarExterior(dt, t);
    else { tasks.prompt = null; if (tasks.arc > 0 || arcoLuz.intensity > 0) efectosSoldadura(dt, t, null); }
    actualizarFisuras(dt, t);
    actualizarModulo(dt, t);
    // ¿todo hecho?
    if (!completadoAvisado && reparaciones.length && reparaciones.every(x => x.estado === 'hecha')) {
      completadoAvisado = true; escTarea.estado = 'activa';
      setTimeout0(() => { cue('ok'); decir('Mantenimiento completado. Vuelve a la esclusa.', 'Puente'); });
    }
    if (diferido) { const f = diferido; diferido = null; diferido2 -= dt; f(); }
    chispas.update(dt, hull);
    nube.update(dt, t);
  }
  let diferido = null, diferido2 = 0;
  const setTimeout0 = f => { diferido = f; };

  function dispose() {
    if (!vivo) return; vivo = false;
    try { setHerramienta(null); if (portador?.parent) eva.carry(null); } catch (e) { /* */ }
    group.parent?.remove(group);
    roto?.dispose(); nuevo?.dispose();
    kit.dispose();
    for (const k in ev) delete ev[k];
  }

  return tasks;
}
