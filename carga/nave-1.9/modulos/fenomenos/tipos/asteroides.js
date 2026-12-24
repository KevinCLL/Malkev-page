// tipos/asteroides.js · Tormenta de asteroides
// Una región del espacio (delimitada por un plano de entrada y otro de salida, fijos en el mundo) llena de roca en movimiento:
// gravilla y polvo a miles, cantos a cientos, bloques a decenas y unos pocos titanes que pasan rozando. Parte de las rocas van
// dirigidas a la nave: golpean el escudo, se hacen añicos y sacuden el casco. Si maniobras en el último segundo, se esquivan.
import * as THREE from 'three';
import { crearEstelas, crearChispas, crearNubes } from '../particulas.js';
import { geometriaRoca, previoRoca, materialRoca } from '../roca.js';
import { azar, previoRuido2D } from '../nucleo.js';

const TONOS = [0x8d8078, 0x9a8c80, 0x6f6964, 0x7c6a5c, 0xa79a8d, 0x5e5a63, 0x86766e, 0x746f80];

/** Las rocas de una tormenta, por semilla: así se pueden ir tallando antes de que empiece. */
function piedras(semilla) {
  const r = azar(semilla ^ 0x2f6e), varias = (detalle) => [0, 1, 2].map((k) => ({ semilla: semilla % 997 + k * 37 + detalle, detalle, alarga: [1, r.rango(0.62, 0.95), r.rango(0.55, 0.9)], crateres: detalle > 3 ? 5 : 2 }));
  return {
    cantos: varias(2), rocas: varias(4), bloques: varias(7),
    titanes: [{ semilla: semilla % 733 + 5, detalle: 18, alarga: [1, 0.7, 0.62], crateres: 11, cortes: 16, rugosidad: 0.13 }, { semilla: semilla % 733 + 9, detalle: 18, alarga: [0.86, 0.9, 0.74], crateres: 13, cortes: 11, rugosidad: 0.13 }],
    dirigida: { semilla: semilla % 541 + 3, detalle: 7, crateres: 6 }, anico: { semilla: 77, detalle: 1, cortes: 9, crateres: 0, rugosidad: 0.3 },
  };
}

export default {
  id: 'asteroides',
  nombre: 'Tormenta de asteroides',
  defaults: { intensidad: 0.7, duracion: 34, aviso: 6, direccion: null, velocidadRocas: 70, titanes: 3, golpesPorMinuto: null },

  /** Trabajo que se puede adelantar por partes (ver nucleo.js, «trabajo repartido»). */
  * previo(semilla) { yield* previoRuido2D(); for (const o of Object.values(piedras(semilla)).flat()) yield* previoRoca(o); },

  crear(ctx, p) {
    const { grupo, U, nave, util, rnd } = ctx, piedra = piedras(ctx.semilla);
    const estado = { fase: 'aviso', intensidad: 0, dentro: false, distancia: null, texto: '' };
    const V = () => new THREE.Vector3();
    const tmp = V(), tmp2 = V(), tmp3 = V(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V();

    /* ---- corriente de rocas y región de la tormenta */
    const entrada = nave.adelante.clone();                                   // normal del plano de entrada (hacia dentro)
    const flujo = p.direccion ? V().copy(Array.isArray(p.direccion) ? V().fromArray(p.direccion) : p.direccion).normalize()
      : nave.derecha.clone().multiplyScalar(rnd.signo() * 0.8).addScaledVector(nave.arriba, rnd.rango(-0.35, 0.25)).addScaledVector(nave.adelante, -0.6).normalize();
    flujo.multiplyScalar(p.velocidadRocas * U);
    const cierre = () => Math.max(12 * U, nave.velocidad.dot(entrada) - flujo.dot(entrada));
    let frente = Math.max(260 * U, cierre() * p.aviso), salida = Infinity;   // distancias a los planos, relativas a la nave
    let aparicion = 0, densidad = 0;

    /* ---- materiales */
    const matRoca = materialRoca(ctx, { relieve: 1 });
    const matTitan = materialRoca(ctx, { relieve: 1.15, polvo: 0x8c7d78 });

    /* ---- enjambres: rocas en un cubo que acompaña a la nave, quietas en el mundo salvo la corriente */
    const enjambres = [];
    function enjambre({ formas, n, L, tam, expo, detalleTex }) {
      const e = { L, rocas: [], mallas: [], n };
      const porVar = Math.ceil(n / formas.length);
      for (const forma of formas) {
        const geo = geometriaRoca(forma);
        const az = new Float32Array(porVar * 4);
        const m = new THREE.InstancedMesh(geo, matRoca, porVar); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        const c = new THREE.Color();
        for (let i = 0; i < porVar; i++) {
          const r = (tam[0] + (tam[1] - tam[0]) * Math.pow(rnd(), expo)) * U;
          az.set([detalleTex * rnd.rango(0.8, 1.3), rnd() * 40, rnd() < 0.16 ? 1 : 0, rnd()], i * 4);
          m.setColorAt(i, c.set(rnd.elegir(TONOS)).multiplyScalar(rnd.rango(0.6, 1.15)));
          e.rocas.push({ m, i, r, rel: V().set(rnd.rango(-L, L), rnd.rango(-L, L), rnd.rango(-L, L)), vel: rnd.bola(V()).multiplyScalar(16 * U), eje: rnd.esfera(V()), ang: rnd() * 6.283, w: rnd.rango(-1, 1) * 2.4 / Math.sqrt(1 + r / U), umbral: rnd(), lado: 1, cerca: 1e9 });
        }
        geo.setAttribute('aRoca', new THREE.InstancedBufferAttribute(az, 4));
        grupo.add(m); e.mallas.push(m);
      }
      enjambres.push(e); return e;
    }
    const alcance = 960 * U + nave.rapidez * 1.0;
    const cantos = enjambre({ formas: piedra.cantos, n: 780, L: 250 * U, tam: [0.3, 2.2], expo: 2.2, detalleTex: 1.0 });
    enjambre({ formas: piedra.rocas, n: 560, L: 540 * U + nave.rapidez * 0.25, tam: [1.6, 9], expo: 2.4, detalleTex: 1.3 });
    enjambre({ formas: piedra.bloques, n: 330, L: alcance, tam: [6, 34], expo: 2.6, detalleTex: 1.8 });

    /* ---- titanes: pasan a distancia segura, a su hora */
    const titanes = [];
    {
      const n = Math.max(0, Math.min(5, p.titanes | 0));
      const geos = piedra.titanes.map(geometriaRoca);
      geos.forEach((geo, g) => {
        const mios = []; for (let k = g; k < n; k += 2) mios.push(k);
        const cap = Math.max(1, mios.length), az = new Float32Array(cap * 4), m = new THREE.InstancedMesh(geo, matTitan, cap); m.count = mios.length; m.frustumCulled = false;
        mios.forEach((k, i) => {
          az.set([4.6, rnd() * 30, 1, rnd()], i * 4); m.setColorAt(i, new THREE.Color(rnd.elegir(TONOS)).multiplyScalar(rnd.rango(0.8, 1.1)));
          titanes.push({ m, i, k, r: (58 + 34 * k + rnd() * 22) * U, eje: rnd.esfera(V()), ang: rnd() * 6, w: rnd.rango(0.05, 0.12) * rnd.signo(), rel: V(), vel: rnd.bola(V()).multiplyScalar(10 * U), listo: false, hora: p.aviso + 5 + k * (p.duracion - 6) / Math.max(1, n), pasado: false });
        });
        geo.setAttribute('aRoca', new THREE.InstancedBufferAttribute(az, 4)); grupo.add(m);
      });
    }
    function colocarTitan(a) {   // punto de máximo acercamiento perpendicular a la velocidad relativa, y hacia atrás en el tiempo
      const vr = tmp.copy(flujo).add(a.vel).sub(nave.velocidad), v = Math.max(20 * U, vr.length()); vr.normalize();
      const lat = tmp2.copy(nave.derecha).multiplyScalar(a.k % 2 ? -1 : 1).addScaledVector(nave.arriba, rnd.rango(-0.55, 0.35)); lat.addScaledVector(vr, -lat.dot(vr)).normalize();
      a.rel.copy(lat).multiplyScalar(a.r * 1.12 + rnd.rango(38, 95) * U).addScaledVector(vr, -v * a.hora); a.listo = true;
    }

    /* ---- rocas dirigidas a la nave */
    const dirigidas = [];
    {
      const geo = geometriaRoca(piedra.dirigida), N = 8, az = new Float32Array(N * 4), m = new THREE.InstancedMesh(geo, matRoca, N); m.frustumCulled = false;
      for (let i = 0; i < N; i++) { az.set([1.5, rnd() * 40, i % 3 === 0 ? 1 : 0, rnd()], i * 4); m.setColorAt(i, new THREE.Color(rnd.elegir(TONOS))); dirigidas.push({ m, i, activa: false, r: 1, rel: V(), vel: V(), objetivo: V(), eje: rnd.esfera(V()), ang: 0, w: 1, t: 0, grande: false, libre: false, cerca: 1e9 }); }
      geo.setAttribute('aRoca', new THREE.InstancedBufferAttribute(az, 4)); grupo.add(m);
    }

    /* ---- añicos, chispas, polvo */
    const NF = 110, geoF = geometriaRoca(piedra.anico), azF = new Float32Array(NF * 4), anicos = new THREE.InstancedMesh(geoF, matRoca, NF); anicos.frustumCulled = false;
    const ancla = nave.posicion.clone(), frag = [];
    for (let i = 0; i < NF; i++) { azF.set([0.9, rnd() * 40, 0, 0], i * 4); anicos.setColorAt(i, new THREE.Color(rnd.elegir(TONOS)).multiplyScalar(1.15)); anicos.setMatrixAt(i, M.makeScale(0, 0, 0)); frag.push({ vivo: false, p: V(), v: V(), eje: rnd.esfera(V()), ang: 0, w: 0, r: 0, t: 0, vida: 1 }); }
    geoF.setAttribute('aRoca', new THREE.InstancedBufferAttribute(azF, 4)); anicos.position.copy(ancla); grupo.add(anicos);
    let cabF = 0;
    const chispas = crearChispas(ctx, { max: 700, ancla }); grupo.add(chispas.malla);
    const polvo = crearEstelas(ctx, { n: 5200, L: 170, tam: [0.03, 0.13], colorA: 0xffd9ae, colorB: 0xbfa6e0, brillo: 1.5, titila: 0.3, margen: 60 }); grupo.add(polvo.malla);
    const bruma = crearNubes(ctx, { n: 90, L: 1150, tam: [190, 460], color: 0x8a5f58, brillo: 2.6, colorLuz: 0xffc48c, opacidad: 0.12, margen: 220 }); grupo.add(bruma.malla);
    const lejano = crearEstelas(ctx, { n: 3400, L: 1700, tam: [0.5, 2.1], colorA: 0xc9a888, colorB: 0x8f82a8, brillo: 0.5, titila: 0.25, margen: 260, exposicion: 1 / 90, desvio: false, cerca: 60, renderOrder: 3 }); grupo.add(lejano.malla);
    polvo.flujo.copy(flujo); bruma.flujo.copy(flujo); lejano.flujo.copy(flujo);

    let t = 0, tActivo = null, tFin = null, impactos = 0, proximo = 0, proximaGrande = 0, ultimoRoce = -9, luzT = -9, avisadoFin = false; const luzP = V();
    ctx.avisar('Lluvia de asteroides en el rumbo · contacto en {cuenta}', 'precaucion', { cuenta: frente / cierre(), clave: 'contacto' });

    function romper(posM, r, punto, normal, k) {
      const nF = Math.round((5 + 9 * k) * (0.6 + 0.4 * ctx.calidad.particulas));
      for (let j = 0; j < nF; j++) {
        const f = frag[cabF]; cabF = (cabF + 1) % NF; f.vivo = true; f.t = 0; f.vida = rnd.rango(1.1, 2.8); f.r = r * rnd.rango(0.12, 0.42);
        f.p.copy(posM).addScaledVector(rnd.esfera(tmp3), r * 0.5).sub(ancla);
        f.v.copy(nave.velocidad).multiplyScalar(rnd.rango(0.35, 0.8)).addScaledVector(flujo, 0.5).addScaledVector(normal, rnd.rango(12, 62) * U).addScaledVector(rnd.esfera(tmp3), rnd.rango(6, 34) * U); f.w = rnd.rango(-9, 9);
      }
      const base = tmp3.copy(nave.velocidad).multiplyScalar(0.72).addScaledVector(flujo, 0.3);
      chispas.lanzar(Math.round(20 + 46 * k), { p: punto, v: base, dir: normal, cono: 0.95, rapidez: [18, 120], vida: [0.25, 1.1], tam: [0.05, 0.15], color: 0xffa552, arrastre: 1.6, brillo: 3.4 });
      chispas.lanzar(Math.round(6 + 12 * k), { p: punto, v: base, dir: normal, cono: 1, rapidez: [10, 60], vida: [0.3, 0.9], tam: [0.05, 0.12], color: 0xc3a8ff, arrastre: 1.1, brillo: 3 });
      chispas.lanzar(Math.round(3 + 5 * k), { p: punto, v: base, dir: normal, cono: 0.9, rapidez: [4, 26], vida: [0.7, 1.7], tam: [1.2 + r / U * 0.35, 2.6 + r / U * 0.7], color: 0xa98a70, humo: 1, estira: 0, crece: 3.6, arrastre: 1.2, brillo: 0.5 });
      luzT = t; luzP.copy(punto).addScaledVector(normal, 2 * U).sub(nave.posicion);
    }
    function golpe(posM, r, c, fuerza) {
      const k = util.clamp(fuerza, 0.12, 1);
      romper(posM, r, c.punto, c.normal, k);
      ctx.impacto({ punto: c.punto, normal: c.normal, intensidad: k, color: 0xffbd86, material: 'roca' });
      if (k > 0.75) { ctx.onda(0.5); ctx.sacudir(0.3, 0.9); ctx.interferencia(0.35, 0.3); }
      impactos++;
    }
    function lanzarDirigida(grande) {
      const d = dirigidas.find((x) => !x.activa); if (!d) return;
      d.activa = true; d.grande = grande; d.libre = false; d.cerca = 1e9; d.t = grande ? 3.4 : rnd.rango(2.2, 3.2); d.r = (grande ? rnd.rango(4.2, 6.5) : rnd.rango(0.8, 2.6)) * U; d.w = rnd.rango(1, 4) * rnd.signo() / (1 + d.r / U * 0.2);
      rnd.esfera(d.objetivo).multiply(nave.radios).multiplyScalar(grande ? 0.25 : 0.55);
      d.vel.copy(flujo).multiplyScalar(0.7).addScaledVector(nave.adelante, -rnd.rango(20, 60) * U).addScaledVector(rnd.bola(tmp), 22 * U);
      if (grande) ctx.avisar('Roca grande por la proa. Cambia de rumbo.', 'peligro', { clave: 'grande', duracion: 2.6 });
    }
    const matriz = (m, i, rel, eje, ang, r) => { M.compose(tmp3.copy(rel).add(nave.posicion), Q.setFromAxisAngle(eje, ang), S.setScalar(Math.max(r, 1e-5))); m.setMatrixAt(i, M); };
    const prev = nave.posicion.clone(), dN = V();

    return {
      estado,
      update(dt) {
        t += dt;
        dN.copy(nave.posicion).sub(prev); prev.copy(nave.posicion); if (nave.salto) dN.set(0, 0, 0);
        // planos de la región, en coordenadas relativas a la nave
        const av = dN.dot(entrada), fl = flujo.dot(entrada) * dt; frente += fl - av; if (salida < 1e8) salida += fl - av;
        aparicion = Math.min(1, aparicion + dt / 2.2);
        if (estado.fase === 'aviso' && (frente < 30 * U || t > p.aviso + 14)) { ctx.fase('activo'); tActivo = t; proximo = t + 2.2; proximaGrande = t + rnd.rango(8, 12); ctx.quitarAviso('contacto'); }
        if (estado.fase === 'activo' && t - tActivo > p.duracion) this.terminar();
        const objetivo = estado.fase === 'aviso' ? 0.42 : estado.fase === 'activo' ? 0.45 + 0.55 * util.suave(0, 6, t - tActivo) : 0;
        densidad += (objetivo * (0.45 + 0.55 * p.intensidad) - densidad) * util.amortiguar(estado.fase === 'disipando' ? 0.55 : 1.2, dt);
        const hiper = nave.hiperespacio;
        const dentro = frente < 0 && salida > 0 && estado.fase !== 'aviso' && densidad > 0.12;
        if (dentro !== estado.dentro) { estado.dentro = dentro; ctx.emitir(dentro ? 'entrar' : 'salir'); }

        // campos
        polvo.planoA.set(entrada.x, entrada.y, entrada.z, frente); bruma.planoA.copy(polvo.planoA); lejano.planoA.copy(polvo.planoA);
        if (salida < 1e8) { polvo.planoB.set(-entrada.x, -entrada.y, -entrada.z, -salida); bruma.planoB.copy(polvo.planoB); lejano.planoB.copy(polvo.planoB); }
        polvo.densidad = hiper ? 0 : Math.min(1, densidad * 1.25) * aparicion; polvo.update(dt); lejano.densidad = polvo.densidad; lejano.update(dt);
        bruma.opacidad = 0.34 * Math.min(1, densidad * 1.3) * aparicion * (hiper ? 0 : 1); bruma.update(dt);

        // rocas de los enjambres
        const vr = tmp2.copy(flujo).sub(nave.velocidad), rapRel = vr.length();
        for (const e of enjambres) {
          const L = e.L, L2 = 2 * L, mg = e === cantos ? 40 * U : 130 * U;
          for (const m of e.mallas) m.count = Math.max(1, Math.round(m.instanceMatrix.count * ctx.calidad.particulas));
          for (const a of e.rocas) {
            if (a.i >= a.m.count) continue;
            const q = a.rel; q.x += (flujo.x + a.vel.x) * dt - dN.x; q.y += (flujo.y + a.vel.y) * dt - dN.y; q.z += (flujo.z + a.vel.z) * dt - dN.z;
            if (q.x > L) q.x -= L2; else if (q.x < -L) q.x += L2; if (q.y > L) q.y -= L2; else if (q.y < -L) q.y += L2; if (q.z > L) q.z -= L2; else if (q.z < -L) q.z += L2;
            a.ang += a.w * dt;
            const s = q.dot(entrada), lej = Math.max(Math.abs(q.x), Math.abs(q.y), Math.abs(q.z)) / L;
            let vis = aparicion * util.suave(-mg, mg, s - frente) * (salida < 1e8 ? util.suave(-mg, mg, salida - s) : 1) * (1 - util.suave(0.76, 0.99, lej)) * util.suave(0, 0.08, densidad - a.umbral * 0.92);
            if (hiper) vis = 0;
            const r = a.r * vis;
            if (r > 0.05 * U) {
              const dist = q.length();
              if (dist < nave.radio * 1.3 + r + 4 * U && estado.fase !== 'aviso') {
                const c = ctx.colision(tmp.copy(q).add(nave.posicion), r * 0.85);
                if (c) { golpe(tmp.copy(q).add(nave.posicion), r, c, 0.1 + 0.16 * r / U * util.clamp(rapRel / (160 * U), 0.6, 1.6)); const al = L * 0.93; q.copy(vr).multiplyScalar(-al / Math.max(1, rapRel)).addScaledVector(rnd.bola(tmp), L * 0.5); q.clampScalar(-L, L); a.cerca = 1e9; matriz(a.m, a.i, q, a.eje, a.ang, 0); continue; }
              }
              if (r > 5 * U && dist < 70 * U + r && dist > a.cerca && !a.oido && t - ultimoRoce > 0.7) { a.oido = true; ultimoRoce = t; ctx.sonido('roce', { intensidad: util.clamp(0.25 + r / (30 * U), 0, 0.8), pan: ctx.pan(tmp.copy(q).add(nave.posicion)) }); }
              if (dist > 200 * U) a.oido = false; a.cerca = dist;
            }
            matriz(a.m, a.i, q, a.eje, a.ang, r);
          }
          for (const m of e.mallas) m.instanceMatrix.needsUpdate = true;
        }

        // titanes
        for (const a of titanes) {
          if (!a.listo) colocarTitan(a);
          a.rel.addScaledVector(flujo, dt).addScaledVector(a.vel, dt).sub(dN); a.ang += a.w * dt;
          const min = a.r * 1.05 + 26 * U, d = a.rel.length(); if (d < min && d > 1e-3) a.rel.multiplyScalar(util.lerp(1, min / d, util.amortiguar(5, dt)));   // nunca atraviesa la nave
          const vis = hiper ? 0 : util.suave(0, 2.6, t) * (estado.fase === 'disipando' ? util.suave(0, 1, 1 - (t - tFin - 3) / 4) : 1);
          if (!a.pasado && a.rel.dot(vr) > 0) { a.pasado = true; if (d < a.r + 260 * U) { ctx.sonido('roce', { intensidad: 1, pan: ctx.pan(tmp.copy(a.rel).add(nave.posicion)) }); ctx.sacudir(0.26, 1.6); ctx.emitir('titan', { distancia: d - a.r, radio: a.r }); } }
          matriz(a.m, a.i, a.rel, a.eje, a.ang, a.r * vis); a.m.instanceMatrix.needsUpdate = true;
        }

        // dirigidas: guiadas hasta 0,9 s antes, luego balísticas (se pueden esquivar)
        if (estado.fase === 'activo' && !hiper) {
          if (t > proximo) { lanzarDirigida(false); const pm = p.golpesPorMinuto ?? (6 + 10 * p.intensidad); proximo = t + 60 / pm * rnd.rango(0.5, 1.5); }
          if (t > proximaGrande && p.intensidad > 0.25) { lanzarDirigida(true); proximaGrande = t + rnd.rango(11, 17) / (0.6 + 0.6 * p.intensidad); }
        }
        for (const d of dirigidas) {
          if (!d.activa) { matriz(d.m, d.i, d.rel, d.eje, 0, 0); continue; }
          d.t -= dt; d.ang += d.w * dt;
          if (!d.libre) {
            tmp.copy(d.objetivo).applyQuaternion(nave.cuaternion);
            d.rel.copy(tmp).addScaledVector(tmp3.copy(d.vel).sub(nave.velocidad), -Math.max(d.t, 0));
            if (d.t < 0.9) d.libre = true;
          } else d.rel.addScaledVector(d.vel, dt).sub(dN);
          const dist = d.rel.length(), posM = tmp.copy(d.rel).add(nave.posicion);
          const c = ctx.colision(posM, d.r * 0.9);
          if (c && !hiper) { golpe(posM, d.r, c, d.grande ? rnd.rango(0.85, 1) : 0.16 + 0.13 * d.r / U); d.activa = false; }
          else if (d.libre && d.t < -0.25) {
            if (dist > 90 * U || hiper) { d.activa = false; }
            if (d.grande && !d.esq && d.t < -0.3) { d.esq = true; ctx.avisar('Roca esquivada. Buena mano al timón.', 'info', { clave: 'grande', duracion: 2.6 }); ctx.sonido('roce', { intensidad: 0.9, pan: ctx.pan(posM) }); ctx.emitir('esquivada', {}); }
          }
          if (!d.activa) d.esq = false;
          matriz(d.m, d.i, d.rel, d.eje, d.ang, d.activa ? d.r * util.suave(3.6, 3.0, d.t) : 0);
        }
        dirigidas[0].m.instanceMatrix.needsUpdate = true;

        // añicos
        for (let i = 0; i < NF; i++) {
          const f = frag[i]; if (!f.vivo) continue;
          f.t += dt; if (f.t > f.vida) { f.vivo = false; anicos.setMatrixAt(i, M.makeScale(0, 0, 0)); continue; }
          f.p.addScaledVector(f.v, dt); f.ang += f.w * dt;
          M.compose(f.p, Q.setFromAxisAngle(f.eje, f.ang), S.setScalar(f.r * (1 - util.suave(0.65, 1, f.t / f.vida)))); anicos.setMatrixAt(i, M);
        }
        anicos.instanceMatrix.needsUpdate = true;
        if (t - luzT < 0.16) ctx.luz(tmp.copy(luzP).add(nave.posicion), 0xffa25a, 900 * U * U * (1 - (t - luzT) / 0.16), 70 * U);

        // HUD
        const interior = estado.dentro ? 1 : 0.35;
        estado.intensidad += (util.clamp(densidad * interior, 0, 1) - estado.intensidad) * util.amortiguar(2.5, dt);
        estado.distancia = frente > 0 ? frente : 0;
        if (estado.fase === 'aviso') estado.texto = 'Contacto en ' + Math.max(0, Math.round(frente / cierre())) + ' s';
        else if (estado.fase === 'activo') { estado.texto = impactos === 1 ? '1 impacto' : impactos + ' impactos'; ctx.medidor('densidad', util.clamp(densidad, 0, 1), { etiqueta: 'Densidad de roca', color: '#ffc48c' }); }
        else { estado.texto = 'Saliendo'; ctx.medidor('densidad', util.clamp(densidad, 0, 1), { etiqueta: 'Densidad de roca', color: '#ffc48c' }); if (t - tFin > 8) ctx.terminado(); }
      },
      terminar() {
        if (estado.fase === 'disipando') return;
        ctx.fase('disipando'); tFin = t; salida = 620 * U + nave.rapidez * 1.2;
        if (!avisadoFin) { avisadoFin = true; ctx.avisar('Saliendo de la tormenta de asteroides', 'info', { clave: 'fin' }); }
      },
      setCalidad(c) { polvo.setCalidad(c); bruma.setCalidad(c); lejano.setCalidad(c); },
      dispose() { },
    };
  },
};
