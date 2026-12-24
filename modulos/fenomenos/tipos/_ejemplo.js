// tipos/_ejemplo.js · PLANTILLA de fenómeno (no se usa en la demo). Copia sus convenciones.
// Un orbe de energía aparece delante, la nave lo atraviesa y recibe chispazos en el escudo.
export default {
  id: '_ejemplo',
  nombre: 'Orbe de ejemplo',
  defaults: { intensidad: 0.7, duracion: 12, aviso: 5 },

  crear(ctx, p) {
    const { THREE, grupo, U, nave, glsl, util, uniformes, rnd } = ctx;
    // ---- estado público (el HUD lo lee): fase 'aviso' | 'activo' | 'disipando'
    const estado = { fase: 'aviso', intensidad: 0, dentro: false, distancia: null, texto: '' };

    // ---- colocación: delante de la nave, a la distancia que recorre en `aviso` segundos (mínimo 300 U)
    const dist = util.distanciaDeLlegada(nave, p.aviso, 300 * U);
    const centro = p.posicion ? p.posicion.clone() : util.puntoDelante(nave, dist, rnd.rango(-20, 20) * U, rnd.rango(-10, 10) * U);
    const R = 60 * U;

    // ---- materiales: crea TODO aquí (nunca dentro de update: compilar sombreadores da tirones)
    const N = 1500; // reserva el máximo y dibuja una parte según la calidad
    const pos = new Float32Array(N * 3); const v = new THREE.Vector3();
    for (let i = 0; i < N; i++) { rnd.bola(v).multiplyScalar(R); pos.set([v.x, v.y, v.z], i * 3); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTiempo: uniformes.uTiempo, uRes: uniformes.uResolucion, uI: { value: 0 }, uTam: { value: 1.2 * U } },
      vertexShader: /* glsl */`
        ${glsl.logdepth.vertPars}
        uniform float uTiempo, uTam; uniform vec2 uRes; varying float vA;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          // tamaño en píxeles a partir de un tamaño en el mundo (independiente del FOV y del pixel ratio)
          gl_PointSize = clamp(uTam * projectionMatrix[1][1] * uRes.y * 0.5 / -mv.z, 1.0, 64.0);
          vA = 0.6 + 0.4 * sin(uTiempo * 3.0 + position.x);
          gl_Position = projectionMatrix * mv;
          ${glsl.logdepth.vert}
        }`,
      fragmentShader: /* glsl */`
        ${glsl.logdepth.fragPars}
        uniform float uI; varying float vA;
        void main(){
          ${glsl.logdepth.frag}
          float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA * uI;
          gl_FragColor = vec4(vec3(0.7, 0.55, 1.6) * a, a);   // HDR lineal: >1 brilla con el bloom del anfitrión
        }`,
    });
    geo.setDrawRange(0, Math.round(N * ctx.calidad.particulas));
    const puntos = new THREE.Points(geo, mat); puntos.position.copy(centro); puntos.frustumCulled = false;
    grupo.add(puntos);

    let t = 0, tFin = null, proximoChispazo = 0;
    ctx.avisar('Orbe energético en rumbo de colisión · contacto en {cuenta}', 'precaucion', { cuenta: p.aviso, clave: 'contacto' });
    ctx.sonido('alarma', { nivel: 'info' });

    return {
      estado,
      nombre: 'Orbe ' + (1 + Math.floor(rnd() * 99)),
      update(dt) {
        t += dt;
        const d = nave.posicion.distanceTo(centro);
        estado.distancia = d;
        const dentro = d < R;
        if (dentro !== estado.dentro) { estado.dentro = dentro; ctx.emitir(dentro ? 'entrar' : 'salir'); }
        if (estado.fase === 'aviso' && d < R * 1.5) ctx.fase('activo');
        if (estado.fase === 'activo' && (t > p.aviso + p.duracion || (d > R * 3 && t > p.aviso + 2))) { ctx.fase('disipando'); tFin = t; }
        // intensidad 0..1 para el HUD y para el sombreador
        const objetivo = estado.fase === 'disipando' ? 0 : util.suave(R * 6, R * 0.8, d) * p.intensidad + 0.25;
        estado.intensidad += (objetivo - estado.intensidad) * util.amortiguar(3, dt);
        mat.uniforms.uI.value = estado.intensidad;
        estado.texto = estado.fase === 'aviso' ? 'Contacto en ' + Math.max(0, Math.round(d / Math.max(nave.rapidez, 1))) + ' s' : '';
        // efectos mientras se está dentro
        ctx.tinte(0x8a5cff, dentro ? 0.5 * p.intensidad : 0);
        ctx.escudo.carga(0xa98bff, dentro ? 0.6 : 0);
        ctx.sonido('zumbido', { nivel: dentro ? 0.5 : 0 });                 // sostenido: se apaga solo si deja de llamarse
        if (dentro && t > proximoChispazo) {
          proximoChispazo = t + rnd.rango(0.3, 1.1);
          const punto = nave.posicion.clone().add(rnd.esfera(new THREE.Vector3()).multiplyScalar(8 * U));
          ctx.impacto({ punto, intensidad: rnd.rango(0.2, 0.6), color: 0xb59bff, material: 'electrico' });
          ctx.interferencia(0.4, 0.2);
          ctx.luz(punto, 0xb59bff, 30, 60 * U);
        }
        if (tFin != null && t - tFin > 3) ctx.terminado();               // fin real tras el desvanecimiento
      },
      terminar() { if (estado.fase !== 'disipando') { ctx.fase('disipando'); tFin = t; } },
      setCalidad(c) { geo.setDrawRange(0, Math.max(1, Math.round(N * c.particulas))); },
      dispose() { /* el núcleo libera geometrías y materiales del grupo; libera aquí lo que no cuelgue de él */ },
    };
  },
};
