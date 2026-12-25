// tipos/chatarra.js · Campo de chatarra alrededor de un carguero abandonado
// Un pecio de 330 u (popa con la bodega desgarrada y proa a la deriva) rodeado de planchas, celosías, contenedores y esquirlas que
// centellean al sol. El campo entero viaja con una corriente propia: cuanto más cerca del pecio, más despacio pasa por delante,
// y si la nave frena el pecio se queda quieto para poder curiosear. Lo que toca el escudo rebota.
import * as THREE from 'three';
import { crearEstelas, crearChispas, crearNubes, quad, DESVIO, uniformesNave, ponerNave } from '../particulas.js';
import { crearPecio, geometriasResto, previoPecio, previoRestos, previoPaneles, COLORES_CARGA } from '../pecio.js';
import { previoRuido2D } from '../nucleo.js';

const TIPOS = ['plancha', 'celosia', 'tubo', 'contenedor', 'bloque', 'esquirla'];
const TONOS = [0xcfc8b8, 0x9d98a4, 0xb7b0a4, 0x7f6cb4, 0x7d8d9a, 0xb48c52, 0x8c8791];
const PECIOS = [
  ['Hespérides', 'Nos hemos cambiado de nave. Coged lo que queráis.'], ['Hespérides', 'La carga puede esperar. Nosotros no.'],
  ['Galatea', 'Cierren la escotilla al salir, por favor.'], ['Santa Elena', 'Todos a salvo. Queda café en la cocina.'], ['Nomeolvides', 'Si nos lees, dile al puerto que llegamos.'],
];
const semillaRestos = (semilla) => (semilla % 9973) + 1;

export default {
  id: 'chatarra',
  nombre: 'Campo de chatarra',
  defaults: { intensidad: 0.6, duracion: 44, aviso: 8, paso: 235, golpes: null, pecio: null },

  /** Trabajo que se puede adelantar por partes (ver nucleo.js, «trabajo repartido»). */
  * previo(semilla) { yield* previoRuido2D(); yield* previoPaneles(); yield* previoPecio(semilla); yield* previoRestos(semillaRestos(semilla)); },

  crear(ctx, p) {
    const { grupo, U, nave, util, rnd, glsl, uniformes, sol } = ctx;
    const estado = { fase: 'aviso', intensidad: 0, dentro: false, distancia: null, texto: '' };
    const V = () => new THREE.Vector3(), tmp = V(), tmp2 = V(), tmp3 = V(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V();
    const suerte = rnd.elegir(PECIOS), nombre = p.pecio || suerte[0], mensaje = p.pecio ? 'Nos hemos cambiado de nave. Coged lo que queráis.' : suerte[1];

    /* ---- marco: rumbo, corriente del campo y colocación del pecio */
    const h = nave.adelante.clone(); if (nave.rapidez > 5 * U) h.copy(nave.velocidad).normalize();
    const v0 = Math.max(30 * U, nave.velocidad.dot(h)), Lf = util.clamp(700 * U + 2.4 * v0, 900 * U, 2600 * U);
    const tope = (d) => 60 * U + 0.12 * Math.abs(d);                             // velocidad de cierre según la distancia al pecio
    let s0 = Lf; for (let k = 0; k < p.aviso * 20; k++) s0 += Math.min(v0, tope(s0)) / 20;
    const haciaNave = sol.direccion.clone().addScaledVector(h, -sol.direccion.dot(h)); if (haciaNave.length() < 0.25) haciaNave.copy(nave.derecha).multiplyScalar(rnd.signo()); haciaNave.addScaledVector(nave.arriba, -0.72 * haciaNave.dot(nave.arriba)).normalize().applyAxisAngle(h, rnd.rango(-0.22, 0.22));   // el costado que se ve es el iluminado
    const C = nave.posicion.clone().addScaledVector(h, s0).addScaledVector(haciaNave, -p.paso * U).addScaledVector(nave.arriba, 6 * U), vF = h.clone().multiplyScalar(Math.max(0, v0 - tope(s0))), ancla = nave.posicion.clone(); estado.foco = C;

    const pecio = crearPecio(ctx, { nombre }); grupo.add(pecio.grupo); pecio.grupo.position.copy(C);
    { // derecho (el rótulo se lee) y con el costado herido, que es el de -Z, hacia la nave; la proa se arrima un poco al rumbo
      const Y = nave.arriba.clone().addScaledVector(haciaNave, -nave.arriba.dot(haciaNave)).normalize(), X = V().crossVectors(haciaNave, Y).multiplyScalar(0.86).addScaledVector(haciaNave, 0.5).normalize(), Z = V().crossVectors(X, Y);
      pecio.grupo.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); pecio.grupo.rotateX(rnd.rango(-0.2, 0.3)); pecio.grupo.rotateZ(rnd.rango(-0.12, 0.12)); }
    pecio.update(0, 0);

    /* ---- restos: una malla instanciada por tipo; las piezas importantes van primero (en calidad baja se pierden las últimas) */
    const geos = geometriasResto(semillaRestos(ctx.semilla)), piezas = [], porTipo = TIPOS.map(() => []);
    const pieza = (k, capa, tam, o = {}) => { const a = { k, capa, tam: tam * U, rel: V(), vel: V(), deriva: V(), eje: rnd.esfera(V()), ang: rnd() * 6.283, w: rnd.rango(-1, 1) * 1.5 / Math.sqrt(1 + tam * 0.5), umbral: rnd(), frio: 0, ...o }; piezas.push(a); porTipo[k].push(a); return a; };
    const dirigidas = Array.from({ length: 6 }, (_, i) => pieza([0, 2, 4, 1, 0, 2][i], 3, [2.6, 3.4, 1.7, 4.6, 1.8, 2.2][i], { activa: false, t: 0, objetivo: V() }));
    const racimo = (k, tam, r) => { const a = pieza(k, 2, tam); a.rel.set(rnd.gauss() * r * 1.15 + 25, rnd.gauss() * r * 0.8, rnd.gauss() * r * 0.8); const l = Math.hypot(a.rel.y, a.rel.z), m = 42 + tam * 0.6; if (l < m) { a.rel.y *= m / Math.max(l, 1); a.rel.z *= m / Math.max(l, 1); } a.rel.applyQuaternion(pecio.grupo.quaternion).multiplyScalar(U); a.deriva.copy(a.rel).normalize().multiplyScalar(rnd.rango(0.4, 3.2) * U); return a; };
    for (let i = 0; i < 17; i++) racimo(3, 18.8, 72); for (let i = 0; i < 34; i++) racimo(0, rnd.rango(4, 19), 95); for (let i = 0; i < 20; i++) racimo(1, rnd.rango(9, 34), 90); for (let i = 0; i < 26; i++) racimo(2, rnd.rango(4, 13), 100); for (let i = 0; i < 24; i++) racimo(4, rnd.rango(2, 8), 90); for (let i = 0; i < 46; i++) racimo(5, rnd.rango(1, 5), 80);
    const suelta = (k, capa, a, b) => { const L = (capa ? 640 : 185) * U; pieza(k, capa, a + (b - a) * Math.pow(rnd(), 2.0)).rel.set(rnd.rango(-L, L), rnd.rango(-L, L), rnd.rango(-L, L)); };
    for (let i = 0; i < 300; i++) { const q = rnd(); if (q < 0.36) suelta(0, 1, 4, 20); else if (q < 0.54) suelta(1, 1, 8, 34); else if (q < 0.72) suelta(2, 1, 4, 14); else if (q < 0.80) suelta(3, 1, 18.8, 18.8); else suelta(4, 1, 2.5, 9); }
    for (let i = 0; i < 250; i++) { const q = rnd(); if (q < 0.34) suelta(5, 0, 0.5, 2.4); else if (q < 0.62) suelta(0, 0, 0.8, 4.2); else if (q < 0.82) suelta(2, 0, 0.8, 4.4); else suelta(4, 0, 0.5, 2.2); }
    for (const a of piezas) a.vel.copy(a.capa === 2 ? a.deriva : rnd.bola(a.deriva).multiplyScalar(6 * U));
    const mallas = TIPOS.map((n, k) => {
      const l = porTipo[k], m = new THREE.InstancedMesh(geos[n], pecio.material, l.length), az = new Float32Array(l.length * 4), c = new THREE.Color(); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.name = 'restos-' + n;
      l.forEach((a, i) => { a.i = i; az.set([rnd() * 46, rnd() * 46, rnd() * 46, a.tam / U], i * 4); m.setColorAt(i, c.set(rnd.elegir(k === 3 ? COLORES_CARGA : TONOS)).multiplyScalar(rnd.rango(0.7, 1.12))); m.setMatrixAt(i, M.makeScale(0, 0, 0)); });
      geos[n].setAttribute('aPieza', new THREE.InstancedBufferAttribute(az, 4)); grupo.add(m); return m;
    });
    const cuantas = (c) => mallas.forEach((m, k) => { m.count = Math.max(1, Math.round(porTipo[k].length * (0.4 + 0.6 * c.particulas))); }); cuantas(ctx.calidad);

    /* ---- esquirlas que centellean: láminas que giran y devuelven la luz de la estrella un instante */
    const NE = 3400, LE = 170 * U, eB = new Float32Array(NE * 3), eA = new Float32Array(NE * 4); for (let i = 0; i < NE; i++) { eB.set([rnd(), rnd(), rnd()], i * 3); eA.set([(0.07 + 0.36 * Math.pow(rnd(), 2.2)) * U, rnd(), rnd(), rnd()], i * 4); }
    const ue = { uDesp: { value: V() }, uL: { value: LE }, uTiempo: uniformes.uTiempo, uRes: uniformes.uResolucion, uSol: { value: sol.direccion }, uDens: { value: 0 }, uU: { value: U }, ...uniformesNave(nave) };
    const escamas = new THREE.Mesh(quad(), new THREE.ShaderMaterial({
      uniforms: ue, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: /* glsl */`
        ${glsl.logdepth.vertPars}
        attribute vec3 aB; attribute vec4 aA; uniform vec3 uDesp, uSol; uniform float uL, uTiempo, uDens, uU; uniform vec2 uRes; varying vec2 vQ; varying vec3 vC;
        ${DESVIO}
        void main(){
          vec3 p = mod(aB * 2.0 * uL + uDesp, 2.0 * uL) - uL; float vis = step(aA.y, uDens) * (1.0 - smoothstep(0.62, 0.98, length(p) / uL));
          float a = aA.z * 6.283 + uTiempo * (0.7 + 2.6 * aA.w), b = aA.w * 40.0 + uTiempo * (0.3 + 1.6 * fract(aA.z * 9.0)); vec3 n = vec3(sin(a) * cos(b), sin(a) * sin(b), cos(a)), t = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), bt = cross(n, t);
          vec3 q = fx_desviar(p); vec4 mv = modelViewMatrix * vec4(q, 1.0); float z = max(-mv.z, 0.01), px = z * 2.0 / (projectionMatrix[1][1] * uRes.y), w = max(aA.x, px * 0.9);
          vec3 d = normalize(cameraPosition - (modelMatrix * vec4(q, 1.0)).xyz), h = normalize(d + uSol); float e = pow(abs(dot(n, h)), 38.0);
          vis *= min(1.0, aA.x * aA.x / (w * w) * 4.0 + 0.16 * e) * min(1.0, 1.5 * px / w + 0.02) * smoothstep(1.5 * uU, 5.0 * uU, z);
          vQ = position.xy; vC = mix(vec3(1.0, 0.86, 0.66), vec3(0.72, 0.82, 1.0), fract(aA.z * 5.3)) * (0.05 + 0.22 * abs(dot(n, uSol)) + 16.0 * e) * vis;
          mv = modelViewMatrix * vec4(q + (t * position.x + bt * position.y * (0.35 + 0.5 * aA.w)) * w, 1.0); gl_Position = vis < 0.003 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv; ${glsl.logdepth.vert}
        }`,
      fragmentShader: `${glsl.logdepth.fragPars}\nvarying vec2 vQ; varying vec3 vC; void main(){\n${glsl.logdepth.frag}\nif (abs(vQ.x) + abs(vQ.y) * 0.8 + vQ.x * vQ.y * 0.5 > 1.0) discard; gl_FragColor = vec4(vC, 1.0); }`,
    }));
    escamas.geometry.setAttribute('aB', new THREE.InstancedBufferAttribute(eB, 3)); escamas.geometry.setAttribute('aA', new THREE.InstancedBufferAttribute(eA, 4)); escamas.frustumCulled = false; escamas.renderOrder = 6; grupo.add(escamas); const desp = V();
    const nEsc = (c) => { escamas.geometry.instanceCount = Math.round(NE * (0.25 + 0.75 * c.particulas)); }; nEsc(ctx.calidad);
    const motas = crearEstelas(ctx, { n: 1500, L: 130, tam: [0.02, 0.08], colorA: 0xffe0b8, colorB: 0xb9c4ff, brillo: 0.8, titila: 0.5 }); grupo.add(motas.malla);
    const lejanas = crearEstelas(ctx, { n: 1900, L: 1500, tam: [0.5, 2.0], colorA: 0xe8d6bc, colorB: 0x9aa6d8, brillo: 0.6, titila: 0.85, exposicion: 1 / 120, desvio: false, cerca: 60, renderOrder: 3 }); grupo.add(lejanas.malla);
    const bruma = crearNubes(ctx, { n: 40, L: 620, tam: [110, 280], color: 0x5b5f86, colorLuz: 0xffd9ac, opacidad: 0 }); grupo.add(bruma.malla);
    const chispas = crearChispas(ctx, { max: 620, ancla }); grupo.add(chispas.malla);

    /* ---- marcha */
    const maxGolpes = p.golpes ?? Math.round(2 + 6 * p.intensidad), prev = nave.posicion.clone(), dN = V(), rel = V();
    let t = 0, tActivo = null, tFin = null, vis = 0, impactos = 0, lanzados = 0, proximo = 0, leido = false, cruzado = false, sigPing = 0, sigCrujido = 0, pulsoAnt = 0, luzT = -9, dAnt = 1e12; const luzP = V();
    ctx.avisar('Campo de restos en el rumbo · contacto en {cuenta}', 'precaucion', { cuenta: p.aviso, clave: 'contacto' });

    function golpe(a, posM, c, k) {
      const n = c.normal; ctx.impacto({ punto: c.punto, normal: n, intensidad: k, color: 0xffc890, material: 'metal' }); impactos++; a.frio = t + 1.2;
      // rebota en el marco de la nave y sale girando
      tmp2.copy(vF).add(a.vel).sub(nave.velocidad); const vn = tmp2.dot(n); if (vn < 0) tmp2.addScaledVector(n, -2 * vn); tmp2.multiplyScalar(0.42).addScaledVector(n, rnd.rango(16, 42) * U).addScaledVector(rnd.esfera(tmp3), 8 * U);
      a.vel.copy(tmp2).add(nave.velocidad).sub(vF); a.w = rnd.rango(3, 7) * rnd.signo(); rnd.esfera(a.eje);
      const base = tmp3.copy(nave.velocidad).multiplyScalar(0.8).addScaledVector(vF, 0.2);
      chispas.lanzar(Math.round(16 + 50 * k), { p: c.punto, v: base, dir: n, cono: 0.95, rapidez: [16, 95], vida: [0.2, 0.9], tam: [0.03, 0.10], color: 0xffb860, arrastre: 1.4, brillo: 1.9 });
      chispas.lanzar(Math.round(3 + 6 * k), { p: c.punto, v: base, dir: n, cono: 1, rapidez: [4, 26], vida: [0.6, 1.5], tam: [0.8, 2.0], color: 0x8f8aa0, humo: 1, estira: 0, crece: 3.2, arrastre: 1.2, brillo: 0.4 });
      luzT = t; luzP.copy(c.punto).addScaledVector(n, 2 * U).sub(nave.posicion); if (k > 0.42) ctx.sacudir(0.12, 0.5);
    }
    const alChispear = (w, f) => {
      const cerca = w.distanceTo(nave.posicion); chispas.lanzar(Math.round(10 + 16 * f), { p: w, v: vF, rapidez: [5, 34], vida: [0.35, 1.3], tam: [0.12, 0.34], color: 0xffcf8a, arrastre: 0.9, brillo: 3.8 });
      if (cerca < 520 * U && rnd() < 0.5) ctx.sonido('descarga', { intensidad: 0.10 * util.suave(520 * U, 120 * U, cerca), pan: ctx.pan(w) });
    };

    return {
      estado, nombre: 'Campo de chatarra',
      update(dt) {
        t += dt; dN.copy(nave.posicion).sub(prev); prev.copy(nave.posicion); if (nave.salto) dN.set(0, 0, 0); const hiper = nave.hiperespacio;
        // corriente: el campo acompaña a la nave lo justo para no pasar como una exhalación
        rel.copy(C).sub(nave.posicion); const s = rel.dot(h), d = rel.length(), va = nave.velocidad.dot(h), quiere = Math.max(0, va - tope(Math.max(Math.abs(s), d * 0.8)));
        vF.multiplyScalar(0).addScaledVector(h, (this._c = (this._c ?? Math.max(0, v0 - tope(s0))) + (quiere - (this._c ?? 0)) * util.amortiguar(3, dt)));
        C.addScaledVector(vF, dt); const frente = s - Lf, salida = s + Lf;
        vis += ((hiper ? 0 : estado.fase === 'disipando' ? 1 - util.suave(2, 8, t - tFin) : 1) - vis) * util.amortiguar(2.2, dt);
        pecio.grupo.position.copy(C); pecio.grupo.visible = vis > 0.01; pecio.grupo.scale.setScalar(U * Math.max(vis, 1e-4) ** 0.25); pecio.update(dt, vis, alChispear);

        const dentro = frente < 0 && salida > 0 && d < Lf * 1.6 && estado.fase !== 'aviso' && !hiper;
        if (dentro !== estado.dentro) { estado.dentro = dentro; ctx.emitir(dentro ? 'entrar' : 'salir'); }
        if (estado.fase === 'aviso' && (frente < 10 * U || t > p.aviso + 12)) { ctx.fase('activo'); tActivo = t; proximo = t + 3; sigCrujido = t + 4; ctx.quitarAviso('contacto'); }
        if (estado.fase === 'activo' && (salida < 0 || d > Lf * 2 + 400 * U || t - tActivo > 200 || (t - tActivo > p.duracion && d > 620 * U))) this.terminar();
        const den = vis * util.suave(-90 * U, 260 * U, -frente) * util.suave(-60 * U, 300 * U, salida) * (0.42 + 0.58 * Math.exp(-((d / (700 * U)) ** 2))) * (0.55 + 0.45 * p.intensidad);

        // campos de partículas
        desp.sub(dN).addScaledVector(vF, dt); for (const e of ['x', 'y', 'z']) desp[e] = ((desp[e] % (2 * LE)) + 2 * LE) % (2 * LE);
        ue.uDesp.value.copy(desp); ue.uDens.value = den; ponerNave(ue, nave); escamas.position.copy(nave.posicion); escamas.visible = den > 0.01;
        motas.flujo.copy(vF); motas.densidad = den; motas.update(dt); bruma.flujo.copy(vF); bruma.opacidad = 0.10 * den * Math.exp(-((d / (480 * U)) ** 2)); bruma.update(dt);
        lejanas.flujo.copy(vF); lejanas.planoA.set(h.x, h.y, h.z, frente - 200 * U); lejanas.planoB.set(-h.x, -h.y, -h.z, -(salida + 200 * U)); lejanas.densidad = vis * 0.9; lejanas.update(dt);

        // piezas dirigidas: unas pocas buscan la nave; hasta 0,8 s antes corrigen, luego se pueden esquivar
        if (dentro && estado.fase === 'activo' && t > proximo && lanzados < maxGolpes) {
          const a = dirigidas.find((x) => !x.activa); proximo = t + rnd.rango(2.2, 4.6) / (0.6 + 0.6 * p.intensidad);
          if (a) { a.activa = true; a.libre = false; a.t = rnd.rango(2.4, 3.4); lanzados++; rnd.esfera(a.objetivo).multiply(nave.radios).multiplyScalar(0.6); a.vel.copy(rnd.bola(tmp)).multiplyScalar(16 * U).addScaledVector(h, -rnd.rango(12, 40) * U); a.w = rnd.rango(-2, 2); }
        }

        // restos
        let toca = 0;
        for (const a of piezas) {
          if (a.i >= mallas[a.k].count) continue;
          let e = vis; a.ang += a.w * dt;
          if (a.capa === 3) {
            if (!a.activa) { mallas[a.k].setMatrixAt(a.i, M.makeScale(0, 0, 0)); continue; }
            a.t -= dt;
            if (!a.libre) { tmp.copy(a.objetivo).applyQuaternion(nave.cuaternion); rel.copy(tmp).addScaledVector(tmp3.copy(vF).add(a.vel).sub(nave.velocidad), -Math.max(a.t, 0)); a.rel.copy(rel); if (a.t < 0.8) a.libre = true; e *= util.suave(3.4, 2.6, a.t); }
            else a.rel.addScaledVector(vF, dt).addScaledVector(a.vel, dt).sub(dN);
            if (a.t < -5 || a.rel.length() > 700 * U || hiper) { a.activa = false; }
            rel.copy(a.rel);
          } else if (a.capa === 2) { a.rel.addScaledVector(a.vel, dt); rel.copy(C).add(a.rel).sub(nave.posicion); }
          else {
            const L = (a.capa ? 640 : 185) * U, L2 = 2 * L, q = a.rel; q.addScaledVector(vF, dt).addScaledVector(a.vel, dt).sub(dN); a.vel.lerp(a.deriva, util.amortiguar(0.25, dt));
            if (q.x > L) q.x -= L2; else if (q.x < -L) q.x += L2; if (q.y > L) q.y -= L2; else if (q.y < -L) q.y += L2; if (q.z > L) q.z -= L2; else if (q.z < -L) q.z += L2;
            const z = q.dot(h), lej = Math.max(Math.abs(q.x), Math.abs(q.y), Math.abs(q.z)) / L; rel.copy(q);
            e *= util.suave(-60 * U, 60 * U, z - frente) * util.suave(-60 * U, 60 * U, salida - z) * (1 - util.suave(0.76, 0.99, lej)) * util.suave(0, 0.08, den - a.umbral * 0.9);
          }
          const tam = a.tam * e;
          if (tam > 0.02 * U) {
            const lim = nave.radio * 1.4 + tam * 0.5 + 2 * U;
            if (t > a.frio && toca < 2 && estado.fase !== 'aviso' && rel.lengthSq() < lim * lim) { tmp.copy(rel).add(nave.posicion); const c = ctx.colision(tmp, tam * 0.30); if (c) { toca++; if (a.capa === 2) { a.vel.set(0, 0, 0); } golpe(a, tmp, c, util.clamp(0.13 + 0.055 * tam / U, 0.15, 0.55)); } }
          }
          M.compose(rel, Q.setFromAxisAngle(a.eje, a.ang), S.setScalar(Math.max(tam, 1e-5))); mallas[a.k].setMatrixAt(a.i, M);
        }
        for (const m of mallas) { m.position.copy(nave.posicion); m.instanceMatrix.needsUpdate = true; }
        if (t - luzT < 0.12) ctx.luz(tmp.copy(luzP).add(nave.posicion), 0xffc080, 380 * U * U * (1 - (t - luzT) / 0.12), 60 * U);

        // historia y sonido
        if (!leido && d < 760 * U && estado.fase === 'activo') { leido = true; ctx.avisar(`Baliza automática del carguero «${nombre}»: «${mensaje}»`, 'info', { clave: 'baliza', duracion: 8 }); ctx.emitir('baliza', { nombre, mensaje, punto: C.clone() }); }
        if (pecio.pulso > 0.6 && pulsoAnt <= 0.6 && t > sigPing && d < 1500 * U && vis > 0.5) { sigPing = t + 2; ctx.sonido('baliza', { intensidad: util.suave(1500 * U, 200 * U, d), pan: ctx.pan(pecio.baliza) }); } pulsoAnt = pecio.pulso;
        if (t > sigCrujido && d < 640 * U && estado.fase === 'activo') { sigCrujido = t + rnd.rango(4, 9); ctx.sonido('crujido', { intensidad: 0.75 * util.suave(640 * U, 150 * U, d), pan: ctx.pan(C) }); }
        if (!cruzado && estado.fase === 'activo' && s < 0 && d > dAnt) { cruzado = true; ctx.emitir('pecio', { nombre, distancia: d, punto: C.clone() }); } dAnt = d;
        ctx.medidor('restos', den > 0.03 ? util.clamp(den, 0, 1) : null, { etiqueta: 'Densidad de restos', color: '#ffd29a' });

        estado.intensidad += (util.clamp(den, 0, 1) - estado.intensidad) * util.amortiguar(2.5, dt); estado.distancia = d;
        estado.texto = estado.fase === 'aviso' ? 'Contacto en ' + Math.max(0, Math.ceil(p.aviso - t)) + ' s' : estado.fase === 'disipando' ? 'Saliendo' : `Pecio a ${util.enKm(d, U)}` + (impactos ? ` · ${impactos} ${impactos === 1 ? 'golpe' : 'golpes'}` : '');
        if (tFin != null && t - tFin > 8.5) ctx.terminado();
      },
      terminar() { if (estado.fase === 'disipando') return; ctx.fase('disipando'); tFin = t; ctx.quitarAviso('contacto'); ctx.avisar('Saliendo del campo de restos', 'info', { clave: 'fin' }); },
      setCalidad(c) { cuantas(c); nEsc(c); motas.setCalidad(c); lejanas.setCalidad(c); bruma.setCalidad(c); },
      dispose() { pecio.dispose(); },
    };
  },
};
