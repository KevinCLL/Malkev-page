// postpro.js · Posprocesado ligero para ver los mundos con luz de verdad (HDR).
// Lo usan el visor y el banco de pruebas. Solo depende de 'three' (sin addons), así que cabe en el empaquetado.
//
//   const pp = crearPostpro(renderer, { calidad: 'alta' });
//   pp.setSize(anchoPx, altoPx);          // tamaño del lienzo en píxeles reales
//   pp.render(scene, camera);             // en vez de renderer.render(scene, camera)
//   pp.ajustes.fuerza = 0.6;              // brillo; umbral, radio, vineta, exposicion, velo
//   pp.dispose();
//
//   const prep = crearPreparador(renderer, () => vivo);   // compila y estrena programas sin parar la página (abajo del todo)
//
// Qué hace: pinta la escena en un búfer de media precisión con antialias (MSAA), extrae lo que brilla
// (valores > umbral), lo difumina por niveles (bajar/subir de tamaño, filtro de 13 muestras + tienda 3×3),
// lo suma, comprime solo las altas luces (los colores por debajo de ~0,75 quedan intactos), viñeta y tramado
// para que los degradados oscuros del espacio no hagan bandas.
// Los shaders de los mundos pueden emitir por encima de 1.0: aquí florece, y sin posprocesado simplemente satura.

import * as THREE from 'three';

const VERT = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}';

const BAJAR = /* glsl */`
varying vec2 vUv;uniform sampler2D tSrc;uniform vec2 uTexel;uniform float uUmbral;uniform float uCodo;
vec3 S(vec2 o){vec3 c=texture2D(tSrc,vUv+o*uTexel).rgb;return any(equal(floatBitsToUint(c)&0x7f800000u,uvec3(0x7f800000u)))?vec3(0.0):clamp(c,0.0,24.0);} // un píxel roto (NaN o infinito) no debe florecer
float lum(vec3 c){return dot(c,vec3(0.2126,0.7152,0.0722));}
vec3 karis(vec3 c){return c/(1.0+lum(c));}
void main(){
  vec3 a=S(vec2(-2.0,2.0)),b=S(vec2(0.0,2.0)),c=S(vec2(2.0,2.0));
  vec3 d=S(vec2(-2.0,0.0)),e=S(vec2(0.0)),f=S(vec2(2.0,0.0));
  vec3 g=S(vec2(-2.0,-2.0)),h=S(vec2(0.0,-2.0)),i=S(vec2(2.0,-2.0));
  vec3 j=S(vec2(-1.0,1.0)),k=S(vec2(1.0,1.0)),l=S(vec2(-1.0,-1.0)),m=S(vec2(1.0,-1.0));
  vec3 col;
  if(uUmbral>=0.0){
    // primer nivel: media ponderada (evita destellos de un píxel) y umbral suave
    vec3 g0=(a+b+d+e)*0.25,g1=(b+c+e+f)*0.25,g2=(d+e+g+h)*0.25,g3=(e+f+h+i)*0.25,g4=(j+k+l+m)*0.25;
    float w0=1.0/(1.0+lum(g0)),w1=1.0/(1.0+lum(g1)),w2=1.0/(1.0+lum(g2)),w3=1.0/(1.0+lum(g3)),w4=1.0/(1.0+lum(g4));
    col=(g0*w0*0.125+g1*w1*0.125+g2*w2*0.125+g3*w3*0.125+g4*w4*0.5)/(w0*0.125+w1*0.125+w2*0.125+w3*0.125+w4*0.5);
    float br=max(col.r,max(col.g,col.b));
    float s=clamp(br-uUmbral+uCodo,0.0,2.0*uCodo);s=s*s/(4.0*uCodo+1e-4);
    col*=max(s,br-uUmbral)/max(br,1e-4);
  }else{
    col=e*0.125+(a+c+g+i)*0.03125+(b+d+f+h)*0.0625+(j+k+l+m)*0.125;
  }
  gl_FragColor=vec4(col,1.0);
}`;

const SUBIR = /* glsl */`
varying vec2 vUv;uniform sampler2D tSrc;uniform vec2 uTexel;uniform float uPeso;
void main(){
  vec4 o=vec4(uTexel,-uTexel.x,0.0);
  vec3 c=texture2D(tSrc,vUv).rgb*4.0;
  c+=(texture2D(tSrc,vUv-o.xw).rgb+texture2D(tSrc,vUv+o.xw).rgb+texture2D(tSrc,vUv-o.wy).rgb+texture2D(tSrc,vUv+o.wy).rgb)*2.0;
  c+=texture2D(tSrc,vUv-o.xy).rgb+texture2D(tSrc,vUv+o.xy).rgb+texture2D(tSrc,vUv-o.zy).rgb+texture2D(tSrc,vUv+o.zy).rgb;
  gl_FragColor=vec4(c/16.0*uPeso,1.0);
}`;

const FINAL = /* glsl */`
varying vec2 vUv;uniform sampler2D tEscena;uniform sampler2D tBrillo;uniform float uFuerza;uniform float uVineta;uniform float uExposicion;uniform vec4 uVelo;uniform float uTiempo;uniform vec2 uRes;
vec3 comprimir(vec3 c){
  const float ini=0.76;const float d=1.0-ini;
  float p=max(c.r,max(c.g,c.b));if(p<ini)return c;
  float np=1.0-d*d/(p+d-ini);c*=np/p;
  float g=1.0-1.0/(0.16*(p-np)+1.0);return mix(c,vec3(np),g);
}
float ruido(vec2 p){vec3 q=fract(vec3(p.xyx)*0.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
  vec3 c=texture2D(tEscena,vUv).rgb;c=any(equal(floatBitsToUint(c)&0x7f800000u,uvec3(0x7f800000u)))?vec3(0.0):max(c,vec3(0.0));
  c+=texture2D(tBrillo,vUv).rgb*uFuerza;
  c*=uExposicion;
  vec2 q=(vUv-0.5)*vec2(min(uRes.x/uRes.y,1.6),1.0);
  c*=1.0-uVineta*smoothstep(0.25,1.05,length(q)*1.35);
  c=mix(c,uVelo.rgb,uVelo.a);
  gl_FragColor=vec4(comprimir(max(c,vec3(0.0))),1.0);
  #include <colorspace_fragment>
  float r=ruido(gl_FragCoord.xy+uTiempo)+ruido(gl_FragCoord.yx*1.37+uTiempo+17.0)-1.0;
  gl_FragColor.rgb+=r/255.0;
}`;

export function crearPostpro(renderer, { calidad = 'alta', fuerza = 0.55, umbral = 0.8, codo = 0.3, radio = 0.85, vineta = 0.2, exposicion = 1 } = {}) {
  const NIVELES = { alta: 6, media: 5, baja: 4 }[calidad] || 5;
  const ajustes = { fuerza, umbral, codo, radio, vineta, exposicion, velo: new THREE.Vector4(0, 0, 0, 0), activo: true };
  const opcRT = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false };
  const escena = new THREE.WebGLRenderTarget(4, 4, { ...opcRT, depthBuffer: true, samples: calidad === 'baja' ? 0 : 4 });
  const mips = Array.from({ length: NIVELES }, () => new THREE.WebGLRenderTarget(2, 2, opcRT));
  const geo = new THREE.PlaneGeometry(2, 2);
  const mat = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
  const mBajar = mat(BAJAR, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uUmbral: { value: 0 }, uCodo: { value: codo } });
  const mSubir = mat(SUBIR, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uPeso: { value: 1 } },
    { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true });
  const mFinal = mat(FINAL, {
    tEscena: { value: escena.texture }, tBrillo: { value: mips[0].texture }, uFuerza: { value: fuerza }, uVineta: { value: vineta },
    uExposicion: { value: exposicion }, uVelo: { value: ajustes.velo }, uTiempo: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) },
  });
  const quad = new THREE.Mesh(geo, mFinal);
  quad.frustumCulled = false;
  const sc = new THREE.Scene(); sc.add(quad);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const pasar = (m, destino) => { quad.material = m; renderer.setRenderTarget(destino); renderer.render(sc, cam); };

  function setSize(w, h) {
    w = Math.max(4, Math.round(w)); h = Math.max(4, Math.round(h));
    escena.setSize(w, h);
    mFinal.uniforms.uRes.value.set(w, h);
    let a = w, b = h;
    for (const m of mips) { a = Math.max(2, Math.round(a / 2)); b = Math.max(2, Math.round(b / 2)); m.setSize(a, b); }
  }

  function render(scene, camera, destino = null) {
    if (!ajustes.activo) { renderer.setRenderTarget(destino); renderer.render(scene, camera); return; }
    const autoClear = renderer.autoClear;
    renderer.setRenderTarget(escena);
    renderer.autoClear = true;
    renderer.render(scene, camera);
    renderer.autoClear = false;
    let src = escena;
    mBajar.uniforms.uCodo.value = ajustes.codo;
    for (let i = 0; i < NIVELES; i++) {
      mBajar.uniforms.tSrc.value = src.texture;
      mBajar.uniforms.uTexel.value.set(1 / src.width, 1 / src.height);
      mBajar.uniforms.uUmbral.value = i === 0 ? ajustes.umbral : -1;
      pasar(mBajar, mips[i]);
      src = mips[i];
    }
    mSubir.uniforms.uPeso.value = ajustes.radio;
    for (let i = NIVELES - 1; i > 0; i--) {
      mSubir.uniforms.tSrc.value = mips[i].texture;
      mSubir.uniforms.uTexel.value.set(1 / mips[i].width, 1 / mips[i].height);
      pasar(mSubir, mips[i - 1]);
    }
    const u = mFinal.uniforms;
    // normaliza la suma de niveles para que «radio» cambie la forma del halo y no su energía total
    let e = 0; for (let i = 0; i < NIVELES; i++) e += Math.pow(ajustes.radio, i);
    u.uFuerza.value = ajustes.fuerza * 2.4 / e; u.uVineta.value = ajustes.vineta; u.uExposicion.value = ajustes.exposicion;
    u.uTiempo.value = (u.uTiempo.value + 1.618) % 61;
    pasar(mFinal, destino);
    renderer.autoClear = autoClear;
  }

  /** Manda compilar los tres programas, cada uno con el destino en el que de verdad pinta (three hace otro si cambia). Devuelve sus materiales. */
  async function lanzar(prep) {
    const L = []; for (const [m, d] of [[mBajar, mips[0]], [mSubir, mips[0]], [mFinal, null]]) { quad.material = m; L.push(...await prep.lanzar(quad, cam, sc, d)); }
    return L;
  }
  /** Los dibuja por primera vez en pequeño. El último pinta en el lienzo, así que solo vale antes del primer fotograma. */
  function estrenar() {
    const a = mips[NIVELES - 2], b = mips[NIVELES - 1], limpiar = renderer.autoClear, ver = renderer.getViewport(new THREE.Vector4());
    for (const m of [a, b]) { renderer.setRenderTarget(m); renderer.clear(); }
    renderer.autoClear = false;
    mBajar.uniforms.tSrc.value = a.texture; pasar(mBajar, b); mSubir.uniforms.tSrc.value = b.texture; pasar(mSubir, a);
    renderer.setRenderTarget(escena); renderer.clear(); renderer.setRenderTarget(null); renderer.setViewport(0, 0, 4, 4); pasar(mFinal, null); renderer.setViewport(ver);
    renderer.autoClear = limpiar;
  }

  function dispose() {
    escena.dispose(); for (const m of mips) m.dispose();
    geo.dispose(); mBajar.dispose(); mSubir.dispose(); mFinal.dispose();
  }
  return { render, setSize, lanzar, estrenar, dispose, ajustes, objetivo: escena };
}

/**
 * Prepara programas y geometría sin parar la página ni la animación.
 *
 * Direct3D tarda en compilar cada programa, y la tarjeta no termina de prepararlo hasta que lo dibuja: si todo eso pasa en el fotograma en que
 * aparece un mundo, la imagen se queda quieta casi medio segundo. Aquí se mandan compilar varios a la vez (`lanzar`), y según van estando se
 * dibujan en un cuadro de 4×4, uno en cada tanda, esperando a la tarjeta entre tanda y tanda (`estrenar`). Al enseñar el mundo ya no queda nada nuevo.
 */
export function crearPreparador(renderer, vivo = () => true) {
  const gl = renderer.getContext(), CAPA = 31, KB_TANDA = 1500, LIMITE = 20000;
  const estrenados = new WeakSet(), subidas = new WeakSet(); // programas y geometrías que ya se han dibujado alguna vez
  const despensa = new Map();       // programa → material que lo mantiene vivo, del más antiguo al más reciente
  const programas = (m) => [...(renderer.properties.get(m).programs?.values() || [])];
  const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
  const enMarcha = new Set(), HILOS = Math.max(2, (navigator.hardwareConcurrency || 4) - 1); // programas compilándose, y cuántos caben a la vez

  /** Manda compilar lo que necesita un objeto para pintarse en `destino`, sin esperar. Devuelve sus materiales. */
  function compilar(o, camara, escena, destino) {
    const antes = renderer.getRenderTarget(), cara = renderer.getActiveCubeFace(), nivel = renderer.getActiveMipmapLevel();
    try { renderer.setRenderTarget(destino); return renderer.compile({ traverse(f) { f(o); }, traverseVisible() {} }, camara, escena); } finally { renderer.setRenderTarget(antes, cara, nivel); }
  }

  /**
   * Manda compilar lo que necesita `raiz` para pintarse en `destino`, sin tener nunca más de `tope` programas en marcha y soltando la página cada pocos ms.
   * El tope es porque Chrome, para pintar un panel nuevo, compila lo suyo en los mismos hilos: con todos ocupados, un aviso que saliera entonces esperaría
   * detrás de la cola entera, y con la imagen parada. Puede ser una función, por si de pronto hay prisa. Devuelve los materiales.
   */
  async function lanzar(raiz, camara, escena, destino, { tope = HILOS, sigue = () => true } = {}) {
    const mats = new Set(), objetos = [], cabe = () => { for (const p of enMarcha) if (!p.program || p.isReady()) enMarcha.delete(p); return enMarcha.size < (typeof tope === 'function' ? tope() : tope); };
    raiz.traverse((o) => { if (o.material) objetos.push(o); }); let t = performance.now();
    for (const o of objetos) {
      if (performance.now() - t > 6) { await pausa(0); t = performance.now(); }
      while (vivo() && sigue() && !cabe()) { await pausa(6); t = performance.now(); }
      if (!vivo() || !sigue()) break;
      for (const m of compilar(o, camara, escena, destino)) { mats.add(m); for (const p of programas(m)) if (!estrenados.has(p)) enMarcha.add(p); }
    }
    return mats;
  }

  /** Espera a que la tarjeta termine lo que tiene encargado, sin parar la página. */
  async function despejar() {
    if (gl.isContextLost()) return;
    const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), fin = performance.now() + 3000; gl.flush();
    do await pausa(4); while (f && vivo() && performance.now() < fin && !gl.isContextLost() && gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED);
    if (f && !gl.isContextLost()) gl.deleteSync(f);
  }

  function dibujar(objetos, escena, camara, destino) {
    const antes = [], pon = (o, k, v) => { if (o[k] !== v) { antes.push([o, k, o[k]]); o[k] = v; } };
    for (const o of objetos) { // también lo que está escondido o vacío: si no, el tirón llegaría el día que saliera
      o.layers.enable(CAPA); pon(o, 'frustumCulled', false);
      if (o.isInstancedMesh && !o.count) pon(o, 'count', 1);
      if (o.geometry.instanceCount === 0) pon(o.geometry, 'instanceCount', 1);
      for (let q = o; q; q = q.parent) pon(q, 'visible', true);
    }
    const rt = renderer.getRenderTarget();
    try { renderer.setRenderTarget(destino); renderer.render(escena, camara); } finally {
      renderer.setRenderTarget(rt); for (const [o, k, v] of antes.reverse()) o[k] = v; for (const o of objetos) o.layers.disable(CAPA);
    }
  }

  /**
   * Dibuja en `destino` (un cuadro de 4×4 con el mismo formato que el de verdad) lo que hay de nuevo en `escena`, por tandas: en cada una, un
   * programa nuevo como mucho y no más de 1,5 MB de geometría por subir. Los programas que aún se están compilando se dejan para después.
   * `sigue` devuelve false si ya no hace falta. Resuelve en true si se ha estrenado todo.
   */
  async function estrenar(escena, camara, destino, sigue = () => true) {
    const piezas = [], cam = camara.clone(), fin = performance.now() + LIMITE; cam.layers.set(CAPA);
    escena.traverse((o) => {
      if (!o.geometry || !o.material) return; const P = [].concat(o.material).flatMap(programas); if (subidas.has(o.geometry) && P.every((p) => estrenados.has(p))) return;
      let kb = o.geometry.index ? o.geometry.index.array.byteLength : 0; for (const a of Object.values(o.geometry.attributes)) kb += (a.array || a.data?.array)?.byteLength || 0;
      piezas.push({ o, P, kb: subidas.has(o.geometry) ? 0 : kb / 1024 }); subidas.add(o.geometry);
    });
    while (piezas.length && performance.now() < fin) {
      const tanda = []; let nuevos = 0, kb = 0;
      for (let i = 0; i < piezas.length; i++) {
        const q = piezas[i], N = q.P.filter((p) => !estrenados.has(p));
        if (tanda.length && ((N.length && nuevos) || kb + q.kb > KB_TANDA) || N.some((p) => !p.isReady())) continue;
        tanda.push(q.o); nuevos += N.length; kb += q.kb; for (const p of N) estrenados.add(p); piezas.splice(i--, 1);
      }
      if (tanda.length) { dibujar(tanda, escena, cam, destino); await despejar(); } else await pausa(8);
      if (!vivo() || !sigue()) return false;
    }
    return true;
  }

  /** Espera a que estén compilados, sin dibujarlos. */
  async function esperar(materiales) {
    const faltan = new Set(); for (const m of materiales) for (const p of programas(m)) if (!estrenados.has(p)) faltan.add(p);
    for (const fin = performance.now() + LIMITE; vivo() && performance.now() < fin;) { for (const p of faltan) if (p.isReady()) faltan.delete(p); if (!faltan.size) return; await pausa(8); }
  }

  /**
   * three borra un programa cuando se va el último material que lo usa, y al volver a ese tipo de mundo habría que compilarlo otra vez.
   * El primer material de cada programa se queda aquí en vez de morirse, hasta que haya más de `tope` programas guardados.
   */
  function conservar(materiales, tope = 140) {
    for (const m of materiales) for (const p of programas(m)) {
      const d = despensa.get(p) || m; despensa.delete(p); despensa.set(p, d);
      if (!d.userData.guardado) { d.userData.guardado = true; d.dispose = () => { d.userData.sobra = true; }; }
    }
    for (const [p, m] of despensa) { if (despensa.size <= tope) break; if (!m.userData.sobra) continue; for (const q of programas(m)) despensa.delete(q); despensa.delete(p); THREE.Material.prototype.dispose.call(m); }
  }
  return { lanzar, estrenar, esperar, despejar, conservar, HILOS };
}
