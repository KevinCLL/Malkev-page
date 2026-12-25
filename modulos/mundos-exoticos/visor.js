// visor.js · Atlas de mundos exóticos («Cartografía de lo imposible»)
// Lo usan la galería suelta (index.html), el Artifact y el modo a pantalla completa de la nave (montaje.js).
//
//   import { crearVisor } from './visor.js';
//   const visor = crearVisor(document.body, { hash: true });
//   visor.irA({ tipo: 'cristalino', seed: 'k3x9q2' });   // viaja a ese mundo
//   visor.irA({ seed: 'malkev' });                       // la semilla decide también el tipo
//   visor.siguiente(1); visor.otra(1); visor.azar();     // otro tipo · otra versión del mismo · cualquiera
//   visor.dispose();
//
// Opciones
//   tipo, seed (o semilla)   mundo inicial            hash        sincroniza con location.hash (#tipo--semilla)
//   modo: 'pagina' | 'nave'  con «Volver a la nave»   alCerrar    qué hacer al volver (botón y Esc)
//   calidad: 'alta' | 'media' | 'baja'                adaptable   false = resolución fija (por defecto se adapta)
//   miniaturas               URL de la hoja de miniaturas del catálogo (por defecto, la de este módulo)
//   onMundo(meta)            cada vez que se llega a un mundo
//   alBajar(meta)            si existe, la ficha enseña «Bajar a pie» y llama aquí
//   telon                    lo que espera, ya con todo listo, antes de llegar al primer mundo: ms (en la nave, 350, lo que tarda en abrirse el
//                            fundido) o una función que devuelve una promesa
//   alEnsayar(si)            avisa de que va a ensayar los paneles con el telón echado: si lo que los tapa es opaco del todo, Chrome no los dibuja y el
//                            ensayo no sirve de nada (en la nave, montaje.js la deja al 99,6 % mientras dura)
//   depurar                  true = three comprueba cada sombreador (para la página en cada estreno: solo para desarrollar)
//
// `raiz` puede no estar todavía en la página: así la nave lo va preparando mientras funde a negro. El primer mundo no llega hasta que se cuelga.
// `visor.listo` se cumple en cuanto se puede enseñar: con el hiperespacio en marcha y el primer mundo compilado, justo antes de verlo llegar.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as API from './mundos-exoticos.js';
import { crearPostpro, crearPreparador } from './postpro.js';
import { ESCAPARATE, MINIATURAS } from './escaparate.js';

const CLAVE_ATLAS = 'malkevnia:atlas';
const LLEGADA = 1.35, SALIDA = 0.62; // segundos

export function crearVisor(raiz, opciones = {}) {
  const { generatePlanetPorPasos, planetSpec, EXOTIC_TYPES, FAMILIAS, CIVILIZACIONES, normalizeSeed, randomSeed, pickExoticType, NOISE_GLSL, ruidosGLSL } = API;
  const enNave = opciones.modo === 'nave';
  const usarHash = !!opciones.hash;
  const TIPOS = Object.values(EXOTIC_TYPES);
  const ORDEN_FAMILIAS = Object.keys(FAMILIAS).filter(f => TIPOS.some(t => t.familia === f));
  const RECORRIDO = ORDEN_FAMILIAS.flatMap(f => TIPOS.filter(t => t.familia === f)); // el orden del catálogo
  const tactil = matchMedia('(pointer: coarse)').matches;
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pequeno = Math.min(innerWidth, innerHeight) < 620;
  const calidad = ({ ultra: 'alta', alto: 'alta', alta: 'alta', medio: 'media', media: 'media', bajo: 'baja', baja: 'baja' })[opciones.calidad] || (tactil || pequeno ? 'media' : 'alta');
  const limpiezas = [];
  const on = (obj, ev, fn, o) => { obj.addEventListener(ev, fn, o); limpiezas.push(() => obj.removeEventListener(ev, fn, o)); };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pausa = (ms) => new Promise(r => setTimeout(r, ms));
  let vivo = true, avisarPagina, avisarListo; const listo = new Promise((r) => { avisarListo = r; }), enPagina = new Promise((r) => { avisarPagina = r; }); // la segunda se cumple cuando la caja está en la página y ya tiene tamaño

  /* ---------- Estilos y tipografías (una vez por documento) ---------- */
  if (!document.getElementById('mx-visor-css')) {
    const st = document.createElement('style');
    st.id = 'mx-visor-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }
  if (!document.querySelector('link[data-mx-fuentes]')) {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.dataset.mxFuentes = '1';
    l.href = 'https://fonts.googleapis.com/css2?family=Orbitron:wght@500;700&family=Exo+2:ital,wght@0,300;0,400;0,600;1,300&family=JetBrains+Mono:wght@400;500&display=swap';
    document.head.appendChild(l);
  }

  /* ---------- DOM ---------- */
  const caja = document.createElement('div');
  caja.className = 'mx-visor mx-viajando' + (enNave ? ' mx-en-nave' : '');
  caja.innerHTML = HTML(enNave);
  raiz.appendChild(caja);
  const $ = (sel) => caja.querySelector(sel);
  const $$ = (sel) => [...caja.querySelectorAll(sel)];

  /* ---------- Render ---------- */
  const canvas = $('.mx-escena');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  } catch (e) {
    caja.classList.add('mx-sin-webgl');
    $('.mx-nombre').textContent = 'Sin gráficos 3D';
    $('.mx-variante').textContent = 'Este navegador no ha podido abrir WebGL, y sin él no hay mundos que enseñar.';
    return { dispose() { caja.remove(); for (const f of limpiezas) f(); }, irA() {}, mostrar() {}, siguiente() {}, otra() {}, azar() {}, get meta() { return null; } };
  }
  const prMax = Math.min(devicePixelRatio || 1, calidad === 'baja' ? 1 : tactil ? 1.6 : 2);
  let pr = prMax;
  renderer.setPixelRatio(pr);
  renderer.debug.checkShaderErrors = !!opciones.depurar; // preguntar por los errores obliga a la página a esperar al compilador en cada estreno
  const pp = crearPostpro(renderer, { calidad, fuerza: 0.6 }), prep = crearPreparador(renderer, () => vivo);
  if (!renderer.extensions.has('EXT_color_buffer_float') && !renderer.extensions.has('EXT_color_buffer_half_float')) pp.ajustes.activo = false;

  const FOV = 40;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.01, 4000);
  camera.position.set(0.5, 0.75, 4.3);
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.06, enablePan: false, rotateSpeed: 0.7, zoomSpeed: 0.8, autoRotate: !reducido, autoRotateSpeed: 0.28 });
  const fondo = [];
  const guardarFondo = (...o) => { fondo.push(...o); return o[0]; };

  /* ---------- Cielo: nebulosa horneada en un cubo (cada mundo tiene la suya) ---------- */
  const nebMat = guardarFondo(new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: { uOff: { value: new THREE.Vector3() }, uEje: { value: new THREE.Vector3(0.3, 1, 0.2).normalize() }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() } },
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: `varying vec3 vD;uniform vec3 uOff;uniform vec3 uEje;uniform vec3 uA;uniform vec3 uB;${NOISE_GLSL}
      void main(){
        vec3 d=normalize(vD);vec3 q=d*1.35+uOff;vec3 w=vec3(0.0);
        ${ruidosGLSL([['w.x', 'q', 4], ['w.y', 'q+vec3(5.2,1.3,8.1)', 4], ['w.z', 'q+vec3(9.7,4.4,2.6)', 4], ['nube', 'd*1.9+uOff+w*0.85', 6], ['humo', 'd*4.2+uOff*1.7+w*1.1', 5]])}
        float n=nube*0.5+0.5;
        float lat=dot(d,uEje)*2.3+w.x*0.4;float banda=exp(-lat*lat);
        float polvo=smoothstep(0.42,0.78,humo*0.5+0.5);
        float dens=smoothstep(0.34,0.96,n)*(0.3+0.95*banda);
        vec3 c=vec3(0.0065,0.0048,0.0155);
        c+=uA*dens*dens*0.105;
        c+=uB*dens*dens*0.1*smoothstep(0.35,0.8,w.y*0.5+0.5);
        c+=vec3(0.013,0.0105,0.022)*banda*(0.3+0.7*n);
        c*=1.0-0.72*polvo*banda;
        gl_FragColor=vec4(max(c,vec3(0.0)),1.0);
      }`,
  }));
  const escNeb = new THREE.Scene();
  escNeb.add(new THREE.Mesh(guardarFondo(new THREE.BoxGeometry(10, 10, 10)), nebMat));
  // dos cubos: en uno está el cielo que se ve y en el otro se hornea el siguiente; luego se funden
  const cubos = [0, 1].map(() => guardarFondo(new THREE.WebGLCubeRenderTarget(calidad === 'alta' ? 640 : 384, { type: THREE.HalfFloatType, generateMipmaps: false })));
  const camCubo = new THREE.CubeCamera(0.1, 50, cubos[0]);
  camCubo.coordinateSystem = renderer.coordinateSystem; camCubo.updateCoordinateSystem(); camCubo.updateMatrixWorld(true);
  const cieloMat = guardarFondo(new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { tA: { value: cubos[0].texture }, tB: { value: cubos[1].texture }, uMezcla: { value: 0 } },
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.0)).xyww;}',
    fragmentShader: 'varying vec3 vD;uniform samplerCube tA;uniform samplerCube tB;uniform float uMezcla;void main(){gl_FragColor=vec4(mix(textureCube(tA,vD).rgb,textureCube(tB,vD).rgb,uMezcla),1.0);}',
  }));
  const cielo = new THREE.Mesh(guardarFondo(new THREE.BoxGeometry(1, 1, 1)), cieloMat);
  cielo.name = 'cielo'; cielo.frustumCulled = false; cielo.renderOrder = -10; scene.add(cielo);
  let cuboVisto = 0, fundiendo = false;
  function cambiarCielo() { // el cubo recién horneado pasa a ser el que se ve
    cuboVisto = 1 - cuboVisto; fundiendo = false; const u = cieloMat.uniforms;
    u.tA.value = cubos[cuboVisto].texture; u.tB.value = cubos[1 - cuboVisto].texture; u.uMezcla.value = 0;
  }
  function animarCielo(dt) { if (fundiendo && (cieloMat.uniforms.uMezcla.value += dt / 0.5) >= 1) cambiarCielo(); }
  /** Hornea la nebulosa de un mundo en el cubo que no se ve, una cara por fotograma para no parar la imagen. */
  async function hornearCielo(semilla, sigue) {
    if (fundiendo) cambiarCielo();
    const h = hash(semilla), a = (k) => ((h >>> k) & 255) / 255;
    nebMat.uniforms.uOff.value.set(a(0) * 40, a(8) * 40, a(16) * 40);
    nebMat.uniforms.uEje.value.set(a(3) * 1.4 - 0.7, 0.75, a(11) * 1.4 - 0.7).normalize();
    nebMat.uniforms.uA.value.setHSL(0.71 + a(5) * 0.1, 0.62, 0.5);
    nebMat.uniforms.uB.value.setHSL([0.48, 0.53, 0.6, 0.86, 0.93, 0.06][h % 6], 0.7, 0.5);
    for (let i = 0; i < 6; i++) {
      const antes = renderer.getRenderTarget(); renderer.setRenderTarget(cubos[1 - cuboVisto], i); renderer.render(escNeb, camCubo.children[i]); renderer.setRenderTarget(antes);
      await cuadro(); if (!sigue()) return false;
    }
    return true;
  }

  /* ---------- Estrellas: puntos que titilan y, en el salto, estelas ---------- */
  const uSalto = { value: 0 }, uAvance = { value: 0 }, uTiempo = { value: 0 }, uPx = { value: pr };
  {
    const N = { alta: 5600, media: 3200, baja: 1800 }[calidad];
    let s = 987654321;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const pos = new Float32Array(N * 3), cfg = new Float32Array(N * 2), col = new Float32Array(N * 3), c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      let y = r() * 2 - 1; if (r() < 0.45) y *= 0.28; // más estrellas cerca del plano de la galaxia
      const a = r() * Math.PI * 2, k = Math.sqrt(1 - y * y), R = 1500;
      pos.set([k * Math.cos(a) * R, y * R, k * Math.sin(a) * R], i * 3);
      cfg.set([r() * 6.28, 0.7 + Math.pow(r(), 9) * 3.4], i * 2);
      const t = r(); c.setHSL(t < 0.62 ? 0.66 + r() * 0.1 : t < 0.85 ? 0.58 : 0.07, 0.35 + r() * 0.4, 0.82); col.set([c.r, c.g, c.b], i * 3);
    }
    const g = guardarFondo(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aCfg', new THREE.BufferAttribute(cfg, 2)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
    const m = guardarFondo(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTiempo, uPx, uSalto },
      vertexShader: `attribute vec2 aCfg;attribute vec3 aCol;uniform float uTiempo;uniform float uPx;uniform float uSalto;varying vec3 vC;
        void main(){vC=aCol*(0.55+0.45*sin(uTiempo*0.7+aCfg.x))*min(1.6,0.35+aCfg.y*0.42)*(1.0-uSalto*0.8);gl_PointSize=max(1.6,aCfg.y*1.9)*uPx;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.0);}`,
      fragmentShader: 'varying vec3 vC;void main(){float d=length(gl_PointCoord-0.5)*2.0;float a=exp(-d*d*5.0)*step(d,1.0);gl_FragColor=vec4(vC*a*1.5,1.0);}',
    }));
    const estrellas = new THREE.Points(g, m); estrellas.name = 'estrellas'; estrellas.frustumCulled = false; estrellas.renderOrder = -5; scene.add(estrellas);

    const L = calidad === 'baja' ? 500 : 1100, lp = new Float32Array(L * 6), lf = new Float32Array(L * 2), lc = new Float32Array(L * 6);
    for (let i = 0; i < L; i++) {
      const rad = 40 + Math.pow(r(), 0.7) * 760, a = r() * Math.PI * 2, z = r() * 1800 - 900, x = Math.cos(a) * rad, y = Math.sin(a) * rad;
      c.setHSL(0.6 + r() * 0.24, 0.6, 0.78);
      lp.set([x, y, z, x, y, z], i * 6); lf.set([0, 1], i * 2); lc.set([c.r, c.g, c.b, c.r, c.g, c.b], i * 6);
    }
    const lg = guardarFondo(new THREE.BufferGeometry());
    lg.setAttribute('position', new THREE.BufferAttribute(lp, 3)); lg.setAttribute('aFin', new THREE.BufferAttribute(lf, 1)); lg.setAttribute('aCol', new THREE.BufferAttribute(lc, 3));
    const lm = guardarFondo(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uSalto, uAvance },
      vertexShader: `attribute float aFin;attribute vec3 aCol;uniform float uSalto;uniform float uAvance;varying vec3 vC;
        void main(){float z=mod(position.z+uAvance+900.0,1800.0)-900.0-900.0;z-=aFin*uSalto*uSalto*340.0;vec4 p=vec4(position.xy,min(z,-1.0),1.0);
        vC=aCol*(1.0-aFin)*uSalto*smoothstep(-1800.0,-900.0,z)*1.5;gl_Position=projectionMatrix*p;}`,
      fragmentShader: 'varying vec3 vC;void main(){gl_FragColor=vec4(max(vC,vec3(0.0)),1.0);}', // en la punta de la línea el color se extrapola y llega a bajar de cero
    }));
    const estelas = new THREE.LineSegments(lg, lm); estelas.name = 'estelas'; estelas.frustumCulled = false; estelas.renderOrder = -4;
    scene.add(estelas); scene.userData.estelas = estelas;
  }

  /* ---------- La estrella ---------- */
  const solMat = guardarFondo(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uColor: { value: new THREE.Color(1, 1, 1) }, uFuerza: { value: 1 } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: `uniform vec3 uColor;uniform float uFuerza;varying vec2 vUv;void main(){vec2 p=vUv-0.5;float d=length(p)*2.0;if(d>1.0)discard;
      float disco=smoothstep(0.066,0.054,d);float halo=pow(max(1.0-d,0.0),3.6)*0.34+exp(-d*13.0)*0.9;
      gl_FragColor=vec4((mix(uColor,vec3(1.0),0.75)*disco*6.0+uColor*halo)*uFuerza,1.0);}`,
  }));
  const sol = new THREE.Mesh(guardarFondo(new THREE.PlaneGeometry(1, 1)), solMat);
  sol.name = 'sol'; sol.scale.setScalar(320);
  scene.add(sol);

  const lightDir = new THREE.Vector3(-1, 0.35, 0.55).normalize();
  const ESTRELLAS = [
    { nombre: 'Sol de la Malkevnia', color: '#fff3e0' },
    { nombre: 'Enana roja', color: '#ff9e76' },
    { nombre: 'Gigante azul', color: '#a8c4ff' },
    { nombre: 'Estrella violeta', color: '#d9a8ff' },
    { nombre: 'Enana verde (imposible)', color: '#aef5c9' },
  ];
  let estrella = 0;
  const EJE_Y = new THREE.Vector3(0, 1, 0);
  function aplicarLuz() {
    lightDir.set(-1.0, 0.35, 0.55).normalize().applyAxisAngle(EJE_Y, (+$('#mx-hora').value) * Math.PI / 180);
    const c = new THREE.Color(ESTRELLAS[estrella].color);
    solMat.uniforms.uColor.value.copy(c);
    if (mundo) { mundo.setLightDirection(lightDir); mundo.setLightColor(c); }
  }

  /* ---------- Estado ---------- */
  let mundo = null;            // lo que devuelve generatePlanet
  let ext = 1;                 // tamaño visual del mundo (en radios)
  let est = { tipo: null, seed: 'malkevnia', civ: null, lunas: null, n: null };
  let visto = [];              // para volver atrás (tecla Z)
  let campo = false;           // capa de gravedad
  let vel = 1;                 // velocidad del tiempo
  let tiempo = 0;              // segundos vividos en este mundo
  let foco = null;             // null | { i } (luna visitada)
  let turno = 0;               // el último viaje pedido manda

  function hash(str) { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507) >>> 0; return (h ^ (h >>> 13)) >>> 0; }
  function derivar(tipo, n) {
    const abc = 'abcdefghijkmnpqrstuvwxyz23456789';
    let h = hash(`${tipo}|${n}`), out = '';
    for (let i = 0; i < 6; i++) { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h = (h + 0x9e3779b9) >>> 0; out += abc[h % abc.length]; }
    return out;
  }
  // versión 0, 1, 2… de un tipo: primero las escogidas a mano y después sin fin
  const semillaDe = (tipo, n) => (n >= 0 && ESCAPARATE[tipo]?.[n]) || derivar(tipo, n);
  const clave = (e = est) => `${e.tipo}--${e.seed}${e.civ != null ? `--c${e.civ}` : ''}${e.lunas != null ? `--l${e.lunas}` : ''}`;
  function leerClave(txt) {
    let t = String(txt ?? '').replace(/^#/, ''); try { t = decodeURIComponent(t); } catch { /* se queda como venía */ }
    t = t.trim(); if (!t) return null;
    const r = { tipo: null, seed: '', civ: null, lunas: null, n: null }, partes = t.split('--');
    if (partes.length > 1 && EXOTIC_TYPES[partes[0].toLowerCase()]) r.tipo = partes.shift().toLowerCase();
    while (partes.length > 1) {
      const m = /^([cl])(\d{1,2})$/.exec(partes[partes.length - 1]); if (!m) break;
      if (m[1] === 'c') r.civ = clamp(+m[2], 0, 5); else r.lunas = clamp(+m[2], 0, 24);
      partes.pop();
    }
    if (partes.length === 1 && !r.tipo && EXOTIC_TYPES[partes[0].toLowerCase()]) { r.tipo = partes[0].toLowerCase(); r.n = 0; r.seed = semillaDe(r.tipo, 0); return r; }
    r.seed = normalizeSeed(partes.join('--'));
    return r;
  }

  /* ---------- Crear, compilar y poner mundos ---------- */
  const opcionesDe = (e) => {
    const o = { tipo: e.tipo, detail: calidad };
    if (e.civ != null) o.civilizacion = e.civ;
    if (e.lunas != null) o.lunas = e.lunas;
    return o;
  };
  const extDe = (v) => Math.max(1, v.extent ?? 1, v.rings ? (v.rings.second?.outer ?? v.rings.outer) * 0.8 : 1);
  /** Construye un mundo a ratos cortos, para que lo que hay en pantalla no se pare, y lo manda compilar. Resuelve en null si `sigue` se desdice a medias. */
  async function fabricar(e, sigue, respiro, tope) {
    await (respiro?.() ?? pausa(0)); const m = sigue() && await generatePlanetPorPasos(e.seed, { ...opcionesDe(e), lightDirection: lightDir }, { sigue, respiro }); if (!m) return null;
    m.setLightColor(new THREE.Color(ESTRELLAS[estrella].color));
    if (campo) m.gravedad?.mostrar(true);
    await lanzar(m, sigue, tope); return m;
  }
  // Todo mundo se compila y se dibuja una vez en pequeño antes de enseñarlo, para que al aparecer no pare la imagen (ver crearPreparador, en postpro.js).
  // `lanzar` manda compilar con el destino HDR puesto, que es para el que valen los programas; `estrenar` los va dibujando según están.
  const destino = () => (pp.ajustes.activo ? pp.objetivo : null), aparte = new THREE.Scene();
  const chico = guardarFondo(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: pp.objetivo.samples }));
  async function lanzar(m, sigue, tope) { try { prep.conservar(await prep.lanzar(m.group, camera, scene, destino(), { sigue, tope })); } catch (err) { console.warn('[atlas] compilación:', err); } }
  async function estrenar(m, sigue) {
    if (!pp.ajustes.activo) return pausa(0); // sin búfer HDR se pintaría en el lienzo, a la vista
    if (!m.group.parent) aparte.add(m.group);
    try { await prep.estrenar(m.group.parent === aparte ? aparte : scene, camera, chico, sigue); } catch (err) { console.warn('[atlas] estreno:', err); }
  }
  // Lo que se ve siempre (cielo, estrellas, sol y posprocesado). Hasta que no está, no se pinta nada.
  let baseLista = false;
  const base = (async () => {
    await pausa(0); if (caja.isConnected) await cuadro(); // que la página pinte antes sus paneles
    const mats = [...await prep.lanzar(escNeb, camCubo.children[0], escNeb, cubos[0]), ...await prep.lanzar(scene, camera, scene, destino()), ...await pp.lanzar(prep)];
    await prep.esperar(mats); if (!vivo) return;
    if (pp.ajustes.activo) { await prep.estrenar(scene, camera, chico); if (!vivo) return; pp.estrenar(); await prep.despejar(); }
  })().catch((err) => console.warn('[atlas] preparación:', err));
  let suClave = ''; // la del mundo que está en la escena: desde que empieza un viaje, `est` es ya el siguiente
  function quitar() { if (mundo) { mundo.dispose(); mundo = null; } }
  function poner(m) {
    quitar();
    mundo = m; suClave = clave(); ext = extDe(m.visual);
    scene.add(m.group);
    aplicarLuz();
  }

  /* ---------- Viajes ---------- */
  // `listo` se cumple antes de llegar al primer mundo: la nave abre su fundido con el hiperespacio puesto y se le ve venir
  const telon = opciones.telon ?? (enNave ? 350 : 0); let abrirTelon = () => (typeof telon === 'function' ? telon() : telon ? pausa(telon) : null);
  const SALUDO = tactil ? 'Arrastra para girar el mundo y toca una luna para visitarla' : 'Arrastra para girar el mundo, pulsa una luna para visitarla y usa ← → para saltar a otro';
  // La primera vez que Chrome pinta o funde un panel de cierta manera compila un programa suyo, y en Windows la imagen se para mientras tanto. Lo que va a aparecer
  // después (el título y las etiquetas fundiéndose, el primer aviso) se ensaya con el telón echado y casi transparente: unos fotogramas al salir a la página, mientras
  // se fabrica el mundo, y otros al final, con los textos de verdad.
  let general = false, fingida = null, ensayos = 0; // `general`: el ensayo del final, que manda sobre el primero
  function ensayo(si) {
    const a = $('.mx-aviso'); if (si === caja.classList.contains('mx-ensayo')) return; caja.classList.toggle('mx-ensayo', si); fingida?.remove(); fingida = null;
    if (si) {
      fingida = document.createElement('div'); fingida.className = 'mx-marca'; fingida.innerHTML = `<i></i><span><b elementtiming="mx-ensayo-${++ensayos}">La Malkevnia</b><small>1,00 g</small></span>`;
      for (const e of [a, fingida]) e.setAttribute('aria-hidden', 'true'); a.textContent = SALUDO; caja.append(fingida);
    } else a.removeAttribute('aria-hidden');
    a.hidden = !si; opciones.alEnsayar?.(si || general);
  }
  const cuadros = async (n) => { while (n-- > 0) await cuadro(); };
  // El ensayo acaba cuando el texto de la etiqueta fingida ha salido de verdad por pantalla, que lo dice el navegador. Contar fotogramas no basta: una tarjeta con cola va varios por detrás.
  const ensayado = (n, tope = 1500) => Promise.all([cuadros(n), new Promise((r) => {
    const yo = 'mx-ensayo-' + ensayos, sabe = window.PerformanceObserver?.supportedEntryTypes?.includes('element'), o = sabe && new PerformanceObserver((l) => { if (l.getEntries().some((e) => e.identifier === yo)) fin(); });
    const fin = () => { clearTimeout(t); if (o) o.disconnect(); r(); }, t = setTimeout(fin, sabe ? tope : 0); if (o) o.observe({ type: 'element', buffered: true });
  })]);
  enPagina.then(() => { if (vivo && !general) { ensayo(true); return ensayado(6); } }).then(() => { if (!general) ensayo(false); });
  let saludar = () => {
    let nuevo = true; try { nuevo = !localStorage.getItem(CLAVE_ATLAS + ':visto'); localStorage.setItem(CLAVE_ATLAS + ':visto', '1'); } catch { /* sin almacén */ }
    // en la nave espera un poco: ahí la bitácora anota antes el mundo en el mismo sitio de la pantalla
    if (nuevo) setTimeout(() => { if (vivo && cat.hidden && !caja.classList.contains('mx-limpio')) avisar(SALUDO, 6500); }, enNave ? 3600 : 0);
  };
  // fase: quieto | salir (el mundo pasa de largo) | saltar (hiperespacio, mientras se fabrica el siguiente) | llegar
  const viaje = { fase: 'saltar', t: 0, dur: 1, lado: 1, fin: null, promesa: Promise.resolve(), desde: new THREE.Vector3() };
  uSalto.value = reducido ? 0 : 1;
  function fase(nombre, dur) {
    viaje.fin?.();
    viaje.fase = nombre; viaje.t = 0; viaje.dur = dur;
    viaje.promesa = new Promise(r => { viaje.fin = r; });
    return viaje.promesa;
  }
  const cuadro = () => new Promise(r => { const t = setTimeout(r, 120); requestAnimationFrame(() => { clearTimeout(t); r(); }); }); // con la pestaña escondida no hay fotogramas
  const vFrente = new THREE.Vector3(), vLado = new THREE.Vector3(), vTmp = new THREE.Vector3(), vTmp2 = new THREE.Vector3();
  function animarViaje(dt) {
    viaje.t += dt;
    const p = clamp(viaje.t / viaje.dur, 0, 1);
    let v = uSalto.value;
    if (viaje.fase === 'salir' && mundo) {
      const e = p * p * p;
      camera.getWorldDirection(vFrente); vLado.crossVectors(vFrente, camera.up).normalize();
      mundo.group.position.copy(viaje.desde).addScaledVector(vFrente, -e * camera.position.distanceTo(controls.target) * 2.3).addScaledVector(vLado, viaje.lado * e * ext * 3.1);
      v = Math.max(v, p * p);
      if (p >= 1) { quitar(); viaje.fase = 'saltar'; viaje.fin?.(); }
    } else if (viaje.fase === 'saltar') v += ((reducido ? 0 : 1) - v) * (1 - Math.exp(-dt * 6));
    else if (viaje.fase === 'llegar' && mundo) {
      const q = Math.pow(1 - p, 4); // frena al llegar
      camera.getWorldDirection(vFrente);
      mundo.group.position.copy(vFrente).multiplyScalar(q * 120 * Math.max(1, ext));
      v = Math.pow(1 - p, 2.2);
      if (p >= 1) { mundo.group.position.set(0, 0, 0); viaje.fase = 'quieto'; viaje.fin?.(); }
    } else v += (0 - v) * (1 - Math.exp(-dt * 5));
    uSalto.value = v < 0.002 ? 0 : v;
    uAvance.value = (uAvance.value + dt * uSalto.value * 1500) % 1800;
    scene.userData.estelas.visible = uSalto.value > 0;
    const f = FOV + 24 * uSalto.value;
    if (Math.abs(f - camera.fov) > 0.01) { camera.fov = f; camera.updateProjectionMatrix(); }
  }

  const completo = (rumbo) => { const seed = normalizeSeed(rumbo.seed); return { tipo: EXOTIC_TYPES[rumbo.tipo] ? rumbo.tipo : pickExoticType(seed), seed, civ: rumbo.civ ?? null, lunas: rumbo.lunas ?? null, n: rumbo.n ?? null }; };

  /** Viaja a un mundo: { tipo?, seed, civ?, lunas? }. Sin tipo, lo decide la semilla. Se cumple al llegar, con su ficha, o en null si otro viaje se lo lleva. */
  async function irA(rumbo, { recordar = true } = {}) {
    const mio = ++turno, sigue = () => mio === turno && vivo, nuevo = completo(rumbo), seed = nuevo.seed;
    const antes = mundo && clave() !== clave(nuevo) ? { ...est } : null;
    if (recordar && mundo) { visto.push({ ...est }); if (visto.length > 60) visto.shift(); }
    est = nuevo;
    caja.classList.add('mx-viajando');
    pintarRumbo();
    // en mitad de otro viaje espera un poco por si llega otra orden: así no se fabrican mundos que nadie va a ver
    if (baseLista && viaje.fase !== 'quieto') { await pausa(150); if (!sigue()) return null; }
    // mientras el de ahora se aleja, el nuevo se fabrica, se compila y se estrena, y se hornea su cielo
    const obra = (tomarReserva(clave(nuevo), sigue) || fabricar(nuevo, sigue)).catch((err) => { console.error('[atlas]', err); return null; }), dejarlo = () => { obra.then((m) => m?.dispose()); return null; };
    const estreno = obra.then((m) => m && sigue() && estrenar(m, sigue)), nubes = baseLista && hornearCielo(seed, sigue).then((ok) => { if (ok && sigue()) fundiendo = true; });
    if (reducido) {
      if (mundo) { canvas.style.opacity = '0'; await pausa(260); }
    } else if (viaje.fase === 'salir') await viaje.promesa;
    else if (mundo && viaje.fase !== 'saltar') {
      viaje.lado = hash(seed) % 2 ? 1 : -1; viaje.desde.copy(mundo.group.position);
      if (foco) { foco = null; }
      await fase('salir', SALIDA);
    }
    if (!sigue()) return dejarlo();
    if (reducido) quitar();
    viaje.fase = 'saltar';
    if (!baseLista) { // el primer viaje: en cuanto hay cielo, se ve el hiperespacio
      await base; if (sigue() && await hornearCielo(seed, sigue)) { cambiarCielo(); baseLista = true; }
    }
    const m = await obra; await estreno; await nubes; await enPagina;
    if (!sigue()) return dejarlo();
    if (!m) { // no debería pasar con ninguna semilla; si pasa, se vuelve al mundo de antes
      avisar('Ese mundo no se deja cartografiar. Prueba con otro.', 5000);
      if (antes) return irA(antes, { recordar: false }); avisarListo(null); return null;
    }
    // el mundo ya está listo: se coloca escondido y se escriben sus textos, que es lo que más ocupa a la página, antes de que empiece a llegar
    m.group.visible = false; poner(m);
    tiempo = 0; foco = null; seguir = 1; giro = null;
    controls.target.set(0, 0, 0); centroViejo.set(0, 0, 0);
    encuadrar(true);
    camera.position.copy(DIR_CAMARA).multiplyScalar(distObjetivo);
    controls.update();
    pintarTodo();
    if (usarHash) { try { history.replaceState(null, '', '#' + clave()); } catch { /* sin historial: se queda el hash anterior */ } }
    opciones.onMundo?.(m.meta);
    await cuadro();
    if (abrirTelon) { general = true; ensayo(false); ensayo(true); await ensayado(3); ensayo(false); await cuadros(2); avisarListo(m.meta); await abrirTelon(); }
    if (!sigue()) return null; // otro viaje se lo lleva: ya está puesto en la escena y lo quita él
    abrirTelon = null; caja.classList.remove('mx-viajando'); m.group.visible = true;
    if (reducido) { viaje.fase = 'quieto'; pintar(); canvas.style.opacity = '1'; } else await fase('llegar', LLEGADA);
    if (sigue()) { setTimeout(reservar, 900); saludar?.(); saludar = null; }
    return m.meta;
  }

  /** Mismo mundo con otros mandos (civilización, lunas): se cambia en el sitio, sin salto. */
  async function rehacer() {
    if (caja.classList.contains('mx-viajando')) return irA(est, { recordar: false }); // aún no se ha llegado, o ni se ha salido: que llegue ya cambiado
    const mio = ++turno;
    pintarMandos();
    const sigue = () => mio === turno && vivo, m = await fabricar(est, sigue).catch((err) => { console.error('[atlas]', err); return null; }); if (!m) return;
    const puesto = tiempo; m.update(puesto);
    await estrenar(m, sigue); if (viaje.fase === 'llegar') await viaje.promesa;
    if (!sigue()) { m.dispose(); return; }
    m.update(tiempo - puesto); // lo que ha girado el de ahora mientras se preparaba: si no, al cambiarlos se vería un salto atrás
    poner(m);
    if (foco && !m.moons[foco.i]) salirDeLuna();
    pintarTodo();
    if (usarHash) { try { history.replaceState(null, '', '#' + clave()); } catch { /* sin historial */ } }
    opciones.onMundo?.(m.meta);
  }

  // Los pasos que se pueden repetir: otro tipo, otra versión del mismo o cualquiera
  const PASOS = {
    siguiente(d) { const i = Math.max(0, RECORRIDO.findIndex(t => t.id === est.tipo)), t = RECORRIDO[(i + d + RECORRIDO.length) % RECORRIDO.length].id; return { tipo: t, seed: semillaDe(t, 0), n: 0 }; },
    otra(d) { const n = est.n == null ? (d > 0 ? 0 : -1) : est.n + d; return { tipo: est.tipo, seed: semillaDe(est.tipo, n), n }; },
    azar() { return { seed: randomSeed() }; },
  };
  let ultimo = ['siguiente', 1];
  function dar(...paso) { ultimo = paso; return irA(reserva?.paso === paso.join() ? reserva.rumbo : PASOS[paso[0]](paso[1])); }
  const siguiente = (d = 1) => dar('siguiente', d), otra = (d = 1) => dar('otra', d), azar = () => dar('azar', 0);

  // Mientras se mira un mundo, el que vendría al repetir el último paso se fabrica y se compila en los ratos libres, y al pedirlo ya está. No se dibuja
  // hasta el salto: el primer dibujo ocupa a la tarjeta, y ahí se notaría. Si al final se va a otro sitio, se tira.
  let reserva = null;
  function reservar() {
    if (!vivo || reserva || viaje.fase !== 'quieto' || calidad === 'baja' || document.hidden) return;
    const rumbo = PASOS[ultimo[0]](ultimo[1]), e = completo(rumbo), r = { paso: ultimo.join(), rumbo, clave: clave(e), campo, sigue: () => vivo, prisa: false };
    // cada rato dura lo que le sobre al fotograma, y se compila con la mitad de los hilos: lo que se está mirando va primero
    const libre = () => (r.prisa || !globalThis.requestIdleCallback ? pausa(r.prisa ? 0 : 24) : new Promise((f) => requestIdleCallback((d) => f(Math.min(6, d.timeRemaining() - 2)), { timeout: 60 })));
    reserva = r; r.obra = fabricar(e, () => r.sigue(), libre, () => (r.prisa ? prep.HILOS : Math.max(1, prep.HILOS >> 1))); r.obra.catch(() => {}); // si falla, se entera quien lo pida
  }
  function tomarReserva(k, sigue) {
    const r = reserva; reserva = null; if (!r) return null;
    if (r.clave !== k) { r.sigue = () => false; r.obra.then((m) => m?.dispose(), () => {}); return null; }
    r.sigue = sigue; r.prisa = true;
    return r.obra.then(async (m) => { if (m?.gravedad && campo !== r.campo) { m.gravedad.mostrar(campo); await lanzar(m, sigue); } return m; });
  }
  function atras() { const e = visto.pop(); if (e) irA(e, { recordar: false }); else avisar('No hay nada antes: este es el primer mundo que visitas'); }

  /* ---------- Cámara: encuadre, lunas y zonas ---------- */
  const DIR_CAMARA = new THREE.Vector3(0.12, 0.19, 1).normalize();
  let distObjetivo = 4.5;      // NaN = la lleva la persona con la rueda
  let seguir = 1;              // 0 → 1 al cambiar de objetivo
  let giro = null;             // dirección hacia la que girar (ir a una zona)
  let quietoDesde = 0;         // para retomar el giro lento
  const centroViejo = new THREE.Vector3(), objetivo = new THREE.Vector3(), brazo = new THREE.Vector3();
  const desfase = { x: 0, y: 0, ox: 0, oy: 0 };
  let compacto = false, apaisado = false, fraccion = 0.7, minLibre = 600;

  function zonaLibre() {
    const b = caja.getBoundingClientRect(), W = b.width, H = b.height;
    const r = { x0: 0, x1: W, y0: 0, y1: H, W, H };
    if (caja.classList.contains('mx-limpio')) return r;
    const de = (sel) => { const e = $(sel); if (!e) return null; const q = e.getBoundingClientRect(); return q.width && q.height ? q : null; };
    const ficha = de('.mx-ficha'), lab = de('.mx-lab'), cons = de('.mx-consola'), tit = de('.mx-titulo');
    if (apaisado) {
      r.x0 = W * 0.26; if (caja.dataset.panel) r.x1 = (ficha || lab)?.left - b.left || W; else r.x1 = W * 0.86;
      if (cons) r.y1 = cons.top - b.top;
    } else if (compacto) {
      if (tit) r.y0 = Math.min(H * 0.4, tit.bottom - b.top - 6);
      r.y1 = Math.min(...[ficha, lab, cons].filter(Boolean).map(q => q.top - b.top), H);
    } else {
      if (ficha) r.x1 = ficha.left - b.left;
      if (lab) r.x0 = lab.right - b.left;
      if (cons) r.y1 = cons.top - b.top;
    }
    return r;
  }
  /** Deja a los mandos de la izquierda justo el alto que queda bajo el título, tenga una línea o tres. */
  function medirTitulo() { const t = $('.mx-titulo'); caja.style.setProperty('--mx-tope', `${t.offsetTop + t.offsetHeight}px`); }
  /** Recalcula dónde cae el mundo en la pantalla (paneles abiertos o cerrados). brusco = sin transición. */
  function encuadrar(brusco = false) {
    medirTitulo();
    const z = zonaLibre(), w = Math.max(80, z.x1 - z.x0), h = Math.max(80, z.y1 - z.y0);
    minLibre = Math.min(w, h * 1.02); fraccion = compacto ? 0.8 : caja.classList.contains('mx-limpio') ? 0.62 : 0.74;
    caja.style.setProperty('--mx-pie', `${Math.round(z.H - ($('.mx-consola').getBoundingClientRect().top - caja.getBoundingClientRect().top)) + 12}px`);
    caja.style.setProperty('--mx-cx', `${Math.round((z.x0 + z.x1) / 2)}px`); caja.style.setProperty('--mx-cw', `${Math.round(w - 24)}px`);
    desfase.x = Math.round(z.W / 2 - (z.x0 + z.x1) / 2); desfase.y = Math.round(z.H / 2 - (z.y0 + z.y1) / 2);
    if (brusco) { desfase.ox = desfase.x; desfase.oy = desfase.y; }
    const R = radioFoco();
    if (!Number.isNaN(distObjetivo) || brusco) distObjetivo = distanciaPara(R, z.H);
    controls.minDistance = foco ? R * 1.5 : Math.max(1.12, ext * 1.08); controls.maxDistance = foco ? R * 60 : ext * 16 + 4;
    camera.near = foco ? Math.max(0.0015, R * 0.1) : 0.01; camera.updateProjectionMatrix();
  }
  const radioFoco = () => foco && mundo ? mundo.moons[foco.i].userData.luna.radio * 1.5 : ext;
  const distanciaPara = (R, H) => R * H / (Math.tan(FOV * Math.PI / 360) * fraccion * minLibre);

  function animarCamara(dt) {
    if (viaje.fase === 'saltar') return;
    desfase.ox += (desfase.x - desfase.ox) * (1 - Math.exp(-dt * 5)); desfase.oy += (desfase.y - desfase.oy) * (1 - Math.exp(-dt * 5));
    const W = caja.clientWidth, H = caja.clientHeight;
    camera.setViewOffset(W, H, desfase.ox, desfase.oy, W, H);
    if (viaje.fase === 'salir') return;
    // objetivo: el centro del mundo o la luna visitada (que se mueve)
    if (foco && mundo?.moons[foco.i]) mundo.moons[foco.i].getWorldPosition(objetivo); else objetivo.set(0, 0, 0);
    brazo.copy(camera.position).sub(controls.target);
    seguir = Math.min(1, seguir + dt / 1.5);
    const e = 1 - Math.pow(1 - seguir, 3);
    controls.target.lerpVectors(centroViejo, objetivo, e);
    let d = brazo.length();
    if (!Number.isNaN(distObjetivo)) d += (distObjetivo - d) * (1 - Math.exp(-dt * 3.4));
    if (giro) {
      brazo.normalize(); if (giro.dir) vTmp.copy(giro.dir); else giro.pos(vTmp).sub(objetivo).normalize();
      const ang = brazo.angleTo(vTmp);
      if (ang < 0.03 || (giro.t += dt) > 3) giro = null;
      else { vTmp2.crossVectors(brazo, vTmp).normalize(); brazo.applyAxisAngle(vTmp2, ang * (1 - Math.exp(-dt * 3.2))); }
    }
    camera.position.copy(controls.target).add(brazo.setLength(d));
    if (!reducido) { quietoDesde += dt; controls.autoRotate = !giro && !foco && quietoDesde > 14 || caja.classList.contains('mx-limpio'); }
    controls.update(dt);
  }
  on(controls, 'start', () => { distObjetivo = NaN; giro = null; quietoDesde = 0; });
  on(controls, 'end', () => { quietoDesde = 0; });

  function enfocarLuna(i) {
    if (!mundo?.moons[i] || viaje.fase === 'saltar' || viaje.fase === 'salir') return;
    centroViejo.copy(controls.target); seguir = 0; foco = { i }; distObjetivo = 1;
    // la cámara se coloca al otro lado, un poco de lado, para que el planeta quede de fondo y la luna iluminada
    mundo.moons[i].getWorldPosition(vTmp); const fuera = vTmp.clone().normalize(), lado = new THREE.Vector3().crossVectors(EJE_Y, fuera).normalize();
    if (lado.dot(lightDir) < 0) lado.negate();
    const hacia = fuera.addScaledVector(lado, compacto ? 0.12 : 0.27).addScaledVector(EJE_Y, compacto ? 0.24 : 0.1).normalize();
    giro = { t: 0, dir: hacia };
    encuadrar(); pintarTitulo(); pintarLunas();
    if (compacto) abrirPanel(null);
  }
  function salirDeLuna() {
    if (!foco) return;
    centroViejo.copy(controls.target); seguir = 0; foco = null; distObjetivo = 1;
    encuadrar(); pintarTitulo(); pintarLunas();
  }
  function irAZona(i) {
    if (!mundo?.gravedad?.zonas[i]) return;
    ponerCampo(true); if (foco) salirDeLuna();
    distObjetivo = 1; encuadrar();
    giro = { t: 0, pos: (v) => mundo ? mundo.gravedad.posicion(i, v) : v.set(0, 0, 1) }; zonaActiva = i;
    if (compacto) abrirPanel(null);
  }

  /* ---------- Etiquetas sobre el mundo ---------- */
  const capaMarcas = $('.mx-marcas');
  let marcas = [], zonaActiva = -1, lunaCerca = -1;
  const fmt = new Intl.NumberFormat('es-ES'), fmt2 = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 });
  const conSigno = (v) => `${v < 0 ? '−' : ''}${fmt2.format(Math.abs(v))} g`;
  const gZona = (z) => z.clase === 'corredor' ? 'sin peso' : z.clase === 'oscilante' ? `de ${fmt2.format(Math.max(0, z.g - z.amplitud))} a ${fmt2.format(z.g + z.amplitud)} g` : conSigno(z.g);
  const hex = (n) => '#' + Number(n).toString(16).padStart(6, '0');
  function crearMarcas() {
    capaMarcas.textContent = ''; marcas = []; zonaActiva = -1; lunaCerca = -1;
    if (!mundo) return;
    const poner1 = (html, clase, color, alPulsar, pos, zona) => {
      const el = document.createElement('button'); el.type = 'button'; el.className = 'mx-marca ' + clase; el.style.setProperty('--c', color); el.innerHTML = `<i></i><span>${html}</span>`;
      el.addEventListener('click', alPulsar); el.hidden = true; capaMarcas.appendChild(el);
      marcas.push({ el, pos, zona, ancho: 0, alto: 0, x: 0, y: 0, op: 0 });
    };
    mundo.gravedad?.zonas.forEach((z, i) => poner1(`<b>${esc(z.nombre)}</b><small>${esc(z.claseNombre)} · ${esc(gZona(z))}</small><em>${esc(z.descripcion)}</em>`, 'mx-marca-z', hex(z.color), () => irAZona(i), (v) => mundo.gravedad.posicion(i, v), i));
    mundo.meta.lunas.forEach((l, i) => poner1(`<b>${esc(l.nombre)}</b><small>${esc(l.tipoNombre)}</small>`, 'mx-marca-l', '#cbbcff', () => enfocarLuna(i), (v) => mundo.moons[i].getWorldPosition(v), -1 - i));
  }
  const pantalla = { x: 0, y: 0, z: 0 };
  function proyectar(v) {
    vTmp2.copy(v).project(camera);
    pantalla.x = (vTmp2.x * 0.5 + 0.5) * caja.clientWidth; pantalla.y = (-vTmp2.y * 0.5 + 0.5) * caja.clientHeight; pantalla.z = vTmp2.z;
    return pantalla;
  }
  const focalPx = () => caja.clientHeight / 2 / Math.tan(camera.fov * Math.PI / 360);
  const taparMundo = (v) => { // ¿está detrás del planeta?
    const dC = camera.position.length(), d = v.distanceTo(camera.position); if (d < dC) return false;
    vTmp2.copy(v).sub(camera.position).normalize(); const b = -camera.position.dot(vTmp2); return b > 0 && camera.position.lengthSq() - b * b < 0.98;
  };
  function animarMarcas() {
    if (!mundo || !marcas.length) return;
    const quieto = viaje.fase === 'quieto' && !caja.classList.contains('mx-limpio');
    const W = caja.clientWidth, H = caja.clientHeight, vistas = [];
    let lunasVistas = 0;
    for (const m of marcas) {
      const esZona = m.zona >= 0, iLuna = esZona ? -1 : -1 - m.zona;
      let ver = quieto && (esZona ? campo && !foco : (iLuna === lunaCerca || (campo && !foco && lunasVistas < (compacto ? 3 : 7))) && !(foco && foco.i === iLuna));
      if (ver) {
        m.pos(vTmp);
        if (esZona) { const v = vTmp.clone(), n = v.clone().normalize(); ver = n.dot(vTmp2.copy(camera.position).sub(v).normalize()) > 0.12; vTmp.copy(v); } else ver = !taparMundo(vTmp);
        if (ver) { const p = proyectar(vTmp); if (p.z > 1 || p.x < 4 || p.x > W - 4 || p.y < 4 || p.y > H - 4) ver = false; else { m.x = p.x; m.y = p.y; if (!esZona) lunasVistas++; } }
      }
      if (ver) { if (m.el.hidden) { m.el.hidden = false; m.ancho = m.el.offsetWidth; m.alto = m.el.offsetHeight; } vistas.push(m); }
      else if (!m.el.hidden) m.el.hidden = true;
      if (esZona && m.activa !== (m.zona === zonaActiva)) { m.activa = m.zona === zonaActiva; m.el.classList.toggle('mx-activa', m.activa); m.ancho = m.el.offsetWidth; m.alto = m.el.offsetHeight; }
    }
    // cada etiqueta sale hacia fuera; si dos se pisan, la de abajo baja
    const cx = W / 2 - desfase.ox;
    for (const lado of [-1, 1]) {
      const g = vistas.filter(m => (m.x < cx ? -1 : 1) === lado).sort((a, b) => a.y - b.y);
      let suelo = -1e4;
      for (const m of g) { const y = Math.max(m.y - m.alto / 2, suelo); suelo = y + m.alto + 4; const x = lado > 0 ? m.x - 7 : m.x - m.ancho + 7; m.el.classList.toggle('mx-izq', lado < 0); m.el.style.transform = `translate(${clamp(x, 4, W - m.ancho - 4).toFixed(1)}px,${y.toFixed(1)}px)`; m.el.style.setProperty('--dy', `${(m.y - y - m.alto / 2).toFixed(1)}px`); }
    }
  }
  // lunas: al pasar por encima sale su nombre; al pulsar, se visita
  function lunaEn(px, py) {
    if (!mundo || viaje.fase !== 'quieto') return -1;
    const f = focalPx(); let mejor = -1, dm = 1e9;
    mundo.moons.forEach((m, i) => {
      if (foco?.i === i) return;
      m.getWorldPosition(vTmp); const d = vTmp.distanceTo(camera.position), r = Math.max(m.userData.luna.radio / d * f + 6, tactil ? 22 : 13);
      if (taparMundo(vTmp)) return;
      const p = proyectar(vTmp); if (p.z > 1) return;
      const q = Math.hypot(p.x - px, p.y - py); if (q < r && q < dm) { dm = q; mejor = i; }
    });
    return mejor;
  }
  let pulsado = null;
  const local = (e) => { const b = caja.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  on(canvas, 'pointermove', (e) => { if (e.buttons || tactil) return; lunaCerca = lunaEn(...local(e)); canvas.style.cursor = lunaCerca >= 0 ? 'pointer' : ''; });
  on(canvas, 'pointerleave', () => { lunaCerca = -1; });
  on(canvas, 'pointerdown', (e) => { pulsado = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  on(canvas, 'pointerup', (e) => {
    if (!pulsado || Math.hypot(e.clientX - pulsado.x, e.clientY - pulsado.y) > 7 || performance.now() - pulsado.t > 450) return;
    if (caja.classList.contains('mx-limpio')) { contemplar(false); return; }
    const i = lunaEn(...local(e)); if (i >= 0) enfocarLuna(i); else if (compacto) abrirPanel(null);
  });

  /* ---------- Textos ---------- */
  const dato = (dt, dd, extra = '') => `<div class="${extra}"><dt>${dt}</dt><dd>${dd}</dd></div>`;
  const lunasTxt = (n) => n === 0 ? 'Sin lunas' : n === 1 ? 'Una luna' : `${n} lunas`;
  function pintarTitulo() {
    if (!mundo) return;
    const meta = mundo.meta, t = EXOTIC_TYPES[meta.tipo], l = foco ? meta.lunas[foco.i] : null;
    $('.mx-regresar').hidden = !l;
    if (l) {
      $('.mx-ojal').textContent = `${l.tipoNombre} de ${meta.nombre}`;
      $('.mx-nombre').textContent = l.nombre;
      $('.mx-variante').textContent = l.rasgos?.length ? l.rasgos.join(', ').replace(/^./, c => c.toUpperCase()) : 'Tranquila y sin rarezas a la vista';
      $('.mx-desig').textContent = `${fmt.format(l.radioKm)} km de radio, una vuelta cada ${fmt.format(l.periodoDias)} días`;
      return;
    }
    const v = meta.extras?.Variante || meta.extras?.variante;
    $('.mx-ojal').textContent = FAMILIAS[t.familia] || 'Exótico';
    $('.mx-nombre').textContent = meta.nombre;
    $('.mx-variante').textContent = [meta.tipoNombre, ...(v ? String(v).split(' · ').map(p => p.charAt(0).toLowerCase() + p.slice(1)) : [])].join(', ');
    $('.mx-desig').textContent = `${meta.designacion}, sector ${meta.sector}`;
    if (opciones.titulo !== false && !enNave) document.title = `${meta.nombre} · Cartografía de lo imposible`;
  }
  function pintarRumbo() {
    const i = RECORRIDO.findIndex(t => t.id === est.tipo);
    $('.mx-tipo-n').textContent = EXOTIC_TYPES[est.tipo].nombre;
    $('.mx-tipo-i').textContent = `${i + 1} de ${RECORRIDO.length}`;
  }
  function pintarLunas() {
    const L = mundo?.meta.lunas || [];
    $('.mx-lunas-t').textContent = lunasTxt(L.length) + (mundo?.meta.anillos ? (L.length ? ' y anillos' : ', pero con anillos') : '');
    $('.mx-lunas').innerHTML = L.map((l, i) => `<button type="button" data-luna="${i}" aria-pressed="${foco?.i === i}"><b>${esc(l.nombre)}</b><span>${esc([l.tipoNombre.replace(/^Luna /, ''), ...(l.rasgos || [])].join(', '))}</span></button>`).join('');
  }
  function pintarMandos() {
    const civ = est.civ ?? mundo?.meta.civilizacion.nivel ?? 0, n = est.lunas ?? mundo?.meta.lunas.length ?? 0;
    $$('.mx-civs button').forEach((b, i) => b.setAttribute('aria-checked', String(i === civ)));
    $('.mx-civ-n').textContent = CIVILIZACIONES[civ].nombre;
    $('.mx-lunas-n').textContent = String(n);
    $('.mx-lunas-menos').disabled = n <= 0; $('.mx-lunas-mas').disabled = n >= 24;
    $('.mx-restablecer').hidden = est.civ == null && est.lunas == null;
    $('.mx-campo').setAttribute('aria-checked', String(campo));
  }
  function pintarFicha() {
    const meta = mundo.meta, extras = { ...(meta.extras || {}) };
    delete extras.Variante; delete extras.variante;
    $('.mx-datos').innerHTML =
      dato('Radio', `${fmt.format(meta.radioKm)} km`) +
      dato('Gravedad', `${fmt2.format(meta.gravedad)} g`) +
      dato('Temperatura', `${fmt.format(meta.temperatura).replace('-', '−')} °C`) +
      dato('Día', esc(meta.duracionDiaTexto || '—')) +
      dato('Habitabilidad', `${meta.habitabilidad} %<span class="mx-barra"><i style="width:${meta.habitabilidad}%"></i></span>`) +
      dato('Estado', esc(meta.estado)) +
      dato('Atmósfera', esc(meta.atmosfera).replace(/^./, c => c.toUpperCase()), 'mx-ancho');
    const civ = meta.civilizacion;
    $('.mx-civ').textContent = civ.nivel ? `${civ.nombre}, nivel ${civ.nivel} de 5` : 'Ninguna conocida';
    $('.mx-civdesc').textContent = civ.descripcion || '';
    const Z = meta.zonasGravitatorias || [];
    $('.mx-grav').textContent = meta.anomaliaGravitatoria || '';
    $('.mx-zonas').innerHTML = Z.map((z, i) => `<button type="button" data-zona="${i}" style="--c:${hex(z.color)}"><i></i><b>${esc(z.nombre)}</b><small>${esc(gZona(z))}</small><span>${esc(z.descripcion)}</span></button>`).join('');
    pintarLunas();
    const ex = Object.entries(extras);
    $('.mx-extras-b').hidden = !ex.length;
    $('.mx-extras').innerHTML = ex.map(([k, v]) => dato(esc(k), esc(typeof v === 'number' ? fmt.format(v) : v), String(v).length > 20 ? 'mx-ancho' : '')).join('');
    const S = meta.superficie;
    $('.mx-sup-b').hidden = !S;
    if (S) {
      const p = [S.caminable === false ? `Sin suelo firme${S.plataforma ? `: se pisaría ${S.plataforma}` : ''}.` : `Suelo de ${S.suelo || 'roca'}.`];
      if (S.biomas?.length) p.push(`Paisajes: ${S.biomas.join(', ')}.`);
      const cl = S.detalle?.clima?.length ? S.detalle.clima : S.clima; if (cl?.length) p.push(`Clima: ${cl.join(', ')}.`);
      const fa = (S.detalle?.fauna?.length ? S.detalle.fauna : S.fauna || []).filter(x => x !== 'ninguna'); if (fa.length) p.push(`Fauna: ${fa.join(', ')}.`);
      $('.mx-sup').textContent = p.join(' ');
      $('.mx-sup-paleta').innerHTML = (S.paleta || []).map(c => `<i style="background:${hex(c)}"></i>`).join('');
      const b = $('.mx-bajar'); b.hidden = !opciones.alBajar && !b.dataset.superficies; // superficies le pone su propia orden: ya no se esconde
    }
    $('.mx-lore').innerHTML = (meta.loreFrases || [meta.lore]).map(p => `<p>${esc(p)}</p>`).join('');
    $('.mx-codigo').textContent = clave();
    $('.mx-ficha-cuerpo').scrollTop = 0;
  }
  function pintarGuardado() {
    const ya = atlas().some(a => a.clave === clave());
    $$('.mx-guardar').forEach(b => { b.setAttribute('aria-pressed', String(ya)); b.querySelector('span').textContent = ya ? 'Guardado' : 'Guardar'; });
  }
  function pintarTodo() { pintarTitulo(); pintarRumbo(); pintarFicha(); pintarMandos(); pintarGuardado(); crearMarcas(); }

  /* ---------- Tu atlas (mundos guardados en este navegador) ---------- */
  function atlas() { try { const a = JSON.parse(localStorage.getItem(CLAVE_ATLAS) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } }
  function escribirAtlas(a) { try { localStorage.setItem(CLAVE_ATLAS, JSON.stringify(a)); return true; } catch { return false; } }
  function retrato(w = 240, h = 180) {
    pintar(); // en el mismo turno, para que el lienzo aún tenga la imagen
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const p = proyectar(controls.target), k = canvas.width / caja.clientWidth;
    const alto = clamp(radioFoco() / camera.position.distanceTo(controls.target) * focalPx() * 2.5, 120, caja.clientHeight), ancho = alto * w / h;
    const x = clamp(p.x - ancho / 2, 0, Math.max(0, caja.clientWidth - ancho)), y = clamp(p.y - alto / 2, 0, Math.max(0, caja.clientHeight - alto));
    c.getContext('2d').drawImage(canvas, x * k, y * k, ancho * k, alto * k, 0, 0, w, h);
    return c.toDataURL('image/jpeg', 0.82);
  }
  function guardar() {
    if (!mundo || viaje.fase !== 'quieto') return;
    const a = atlas(), k = clave(), i = a.findIndex(x => x.clave === k);
    if (i >= 0) { a.splice(i, 1); escribirAtlas(a); avisar('Borrado de tu atlas'); }
    else {
      a.unshift({ clave: k, nombre: mundo.meta.nombre, tipo: mundo.meta.tipoNombre, foto: retrato() });
      avisar(escribirAtlas(a.slice(0, 80)) ? 'Guardado en tu atlas (lo tienes en el catálogo)' : 'Este navegador no deja guardar aquí');
    }
    pintarGuardado();
  }

  /* ---------- Catálogo ---------- */
  const urlMinis = opciones.miniaturas || new URL('./' + MINIATURAS.archivo, import.meta.url).href;
  caja.style.setProperty('--mx-minis', `url("${urlMinis}")`);
  const posMini = (id) => { const i = MINIATURAS.orden.indexOf(id); if (i < 0) return 'background-image:none'; const c = i % MINIATURAS.columnas, f = Math.floor(i / MINIATURAS.columnas); return `background-size:${MINIATURAS.columnas * 100}% ${MINIATURAS.filas * 100}%;background-position:${c / Math.max(1, MINIATURAS.columnas - 1) * 100}% ${f / Math.max(1, MINIATURAS.filas - 1) * 100}%`; };
  const sinTildes = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  function pintarCatalogo() {
    const q = $('#mx-buscar').value.trim(), b = sinTildes(q);
    const casa = (t) => !b || sinTildes(`${t.nombre} ${t.descripcionCorta} ${FAMILIAS[t.familia]}`).includes(b);
    const mios = b ? [] : atlas();
    let html = '';
    if (q) { const s = normalizeSeed(q), t = EXOTIC_TYPES[pickExoticType(s)]; html += `<div class="mx-tipos mx-crear-c"><button type="button" class="mx-crear" data-semilla="${esc(q)}"><span class="mx-mini" style="${posMini(t.id)}"></span><b>El mundo de «${esc(q)}»</b><span>Esa palabra es una semilla: de ella sale un ${esc(t.nombre.toLowerCase())}, siempre el mismo.</span></button></div>`; }
    if (mios.length) html += `<section><h3>Tu atlas</h3><div class="mx-tipos">${mios.map(a => `<div class="mx-mio"><button type="button" data-clave="${esc(a.clave)}"><span class="mx-mini" style="background-image:url(${esc(String(a.foto || '').startsWith('data:image/') ? a.foto : '')})"></span><b>${esc(a.nombre)}</b><span>${esc(a.tipo)}</span></button><button type="button" class="mx-olvidar" data-olvidar="${esc(a.clave)}" aria-label="Quitar ${esc(a.nombre)} de tu atlas">${ICONO.cerrar}</button></div>`).join('')}</div></section>`;
    let alguno = false;
    for (const f of ORDEN_FAMILIAS) {
      const L = RECORRIDO.filter(t => t.familia === f && casa(t)); if (!L.length) continue; alguno = true;
      html += `<section><h3>${esc(FAMILIAS[f])}</h3><div class="mx-tipos">${L.map(t => `<button type="button" data-tipo="${t.id}" aria-current="${t.id === est.tipo}"><span class="mx-mini" style="${posMini(t.id)}"></span><b>${esc(t.nombre)}</b><span>${esc(t.descripcionCorta || '')}</span></button>`).join('')}</div></section>`;
    }
    if (!alguno) html += '<p class="mx-nada">Ningún tipo se llama así, pero la palabra sirve igual para crear un mundo.</p>';
    $('.mx-cat-familias').innerHTML = html;
  }
  const cat = $('.mx-catalogo');
  function abrirCatalogo(v = true) {
    if (cat.hidden === !v) return;
    cat.hidden = !v;
    for (const e of caja.children) if (e !== cat && e !== canvas) e.inert = v;
    if (v) { $('.mx-aviso').hidden = true; $('#mx-buscar').value = ''; pintarCatalogo(); cat.scrollTop = 0; if (!tactil) $('#mx-buscar').focus(); const m = $('.mx-cat-familias [aria-current=true]'); if (m && m.getBoundingClientRect().bottom > cat.getBoundingClientRect().bottom) m.scrollIntoView({ block: 'center' }); } else $('.mx-cat-abrir').focus({ preventScroll: true });
  }
  on($('#mx-buscar'), 'input', pintarCatalogo);
  on($('.mx-buscador'), 'submit', (e) => { e.preventDefault(); const d = leerClave($('#mx-buscar').value); if (d) { abrirCatalogo(false); irA(d); } });
  on($('.mx-cat-familias'), 'click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.olvidar) { escribirAtlas(atlas().filter(a => a.clave !== b.dataset.olvidar)); pintarCatalogo(); pintarGuardado(); return; }
    abrirCatalogo(false);
    if (b.dataset.tipo) irA({ tipo: b.dataset.tipo, seed: semillaDe(b.dataset.tipo, 0), n: 0 });
    else irA(leerClave(b.dataset.clave || b.dataset.semilla));
  });

  /* ---------- Mandos ---------- */
  function avisar(txt, ms = 2600) { ensayo(false); const a = $('.mx-aviso'); a.textContent = txt; a.hidden = false; clearTimeout(avisar.t); avisar.t = setTimeout(() => { a.hidden = true; }, ms); }
  async function ponerCampo(v) {
    campo = !!v; if (!campo) zonaActiva = -1; pintarMandos();
    const m = mundo; if (!m?.gravedad) return;
    const sigue = () => vivo && mundo === m; if (campo) { m.gravedad.preparar(); await lanzar(m, sigue); await estrenar(m, sigue); if (!campo || mundo !== m) return; } // la primera vez hay que hacer la capa y compilarla
    m.gravedad.mostrar(campo);
  }
  function ponerVel(v) { vel = v; $$('.mx-vel button').forEach(b => b.setAttribute('aria-checked', String(+b.dataset.v === v))); }
  function abrirPanel(p) { // solo en pantallas estrechas: ficha | lab | null
    if (p && caja.dataset.panel === p) p = null;
    if (p) caja.dataset.panel = p; else delete caja.dataset.panel;
    $$('.mx-pestanas button').forEach(b => b.setAttribute('aria-expanded', String(b.dataset.panel === p)));
    encuadrar();
  }
  let relojC = 0;
  function contemplar(v) {
    caja.classList.toggle('mx-limpio', v); clearInterval(relojC);
    if (v) { if (foco) salirDeLuna(); abrirCatalogo(false); relojC = setInterval(() => { if (document.hidden || viaje.fase !== 'quieto') return; siguiente(1); }, 26000); avisar(tactil ? 'Toca la pantalla para volver' : 'Pulsa Esc o la pantalla para volver', 3600); }
    else $('.mx-aviso').hidden = true;
    distObjetivo = 1; encuadrar();
  }
  function cambiarLunas(d) { est = { ...est, lunas: clamp((est.lunas ?? mundo?.meta.lunas.length ?? 0) + d, 0, 24) }; clearTimeout(cambiarLunas.t); pintarMandos(); cambiarLunas.t = setTimeout(rehacer, 160); }

  on($('.mx-sig'), 'click', () => siguiente(1));
  on($('.mx-ant'), 'click', () => siguiente(-1));
  on($('.mx-otra'), 'click', () => otra(1));
  on($('.mx-azar'), 'click', azar);
  on($('.mx-ir'), 'submit', (e) => { e.preventDefault(); const d = leerClave($('#mx-semilla').value); if (d) { irA(d); $('#mx-semilla').value = ''; $('#mx-semilla').blur(); } });
  on($('.mx-cat-abrir'), 'click', () => abrirCatalogo(true));
  on($('.mx-cat-cerrar'), 'click', () => abrirCatalogo(false));
  on($('.mx-regresar'), 'click', salirDeLuna);
  on($('.mx-lunas'), 'click', (e) => { const b = e.target.closest('button[data-luna]'); if (b) { const i = +b.dataset.luna; if (foco?.i === i) salirDeLuna(); else enfocarLuna(i); } });
  on($('.mx-zonas'), 'click', (e) => { const b = e.target.closest('button[data-zona]'); if (b) irAZona(+b.dataset.zona); });
  on($('.mx-campo'), 'click', () => ponerCampo(!campo));
  on($('.mx-civs'), 'click', (e) => { const b = e.target.closest('button'); if (!b || !mundo) return; est = { ...est, civ: +b.dataset.v }; rehacer(); });
  on($('.mx-lunas-menos'), 'click', () => cambiarLunas(-1));
  on($('.mx-lunas-mas'), 'click', () => cambiarLunas(1));
  on($('.mx-restablecer'), 'click', () => { est = { ...est, civ: null, lunas: null }; rehacer(); });
  on($('.mx-vel'), 'click', (e) => { const b = e.target.closest('button'); if (b) ponerVel(+b.dataset.v); });
  on($('.mx-estrellas'), 'click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    estrella = +b.dataset.i; for (const x of $('.mx-estrellas').children) x.setAttribute('aria-checked', String(x === b)); aplicarLuz();
  });
  on($('#mx-hora'), 'input', aplicarLuz);
  on($('.mx-contemplar'), 'click', () => contemplar(true));
  $$('.mx-guardar').forEach(b => on(b, 'click', guardar));
  on($('.mx-pestanas'), 'click', (e) => { const b = e.target.closest('button'); if (b) abrirPanel(b.dataset.panel); });
  on($('.mx-plegar'), 'click', () => { const p = caja.classList.toggle('mx-sin-ficha'); $('.mx-desplegar').hidden = !p; encuadrar(); (p ? $('.mx-desplegar') : $('.mx-plegar')).focus({ preventScroll: true }); });
  on($('.mx-desplegar'), 'click', () => $('.mx-plegar').click());
  on($('.mx-copiar'), 'click', async () => {
    try { await navigator.clipboard.writeText(clave()); avisar('Copiado. Pégalo en la caja de la semilla para volver a este mundo'); }
    catch { const r = document.createRange(); r.selectNodeContents($('.mx-codigo')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); avisar('Seleccionado: cópialo con el teclado'); }
  });
  on($('.mx-bajar'), 'click', () => opciones.alBajar?.(mundo.meta, { ...est }));
  if (enNave) on($('.mx-volver'), 'click', () => opciones.alCerrar?.());
  const tecla = (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (!cat.hidden) abrirCatalogo(false); else if (caja.classList.contains('mx-limpio')) contemplar(false); else if (foco) salirDeLuna(); else if (caja.dataset.panel) abrirPanel(null); else if (enNave) opciones.alCerrar?.();
      return;
    }
    if (!cat.hidden || e.target.closest?.('input, select, textarea')) return;
    const enLista = e.target.closest?.('.mx-ficha-cuerpo, [role=radiogroup]');
    const k = e.key.toLowerCase();
    if (k === 'arrowright' && !enLista) siguiente(1); else if (k === 'arrowleft' && !enLista) siguiente(-1);
    else if (k === 'arrowdown' && !enLista) { e.preventDefault(); otra(1); } else if (k === 'arrowup' && !enLista) { e.preventDefault(); otra(-1); }
    else if (k === 'r') azar(); else if (k === 'g') ponerCampo(!campo); else if (k === 'c') contemplar(!caja.classList.contains('mx-limpio'));
    else if (k === 'z') atras(); else if (k === 'f') guardar();
    else if (k === ' ' && !e.target.closest?.('button')) { e.preventDefault(); ponerVel(vel ? 0 : 1); }
  };
  if (enNave) {
    on(window, 'keydown', (e) => { if (caja.isConnected && !caja.contains(e.target)) { tecla(e); e.stopImmediatePropagation(); } }, true);
    on(caja, 'keydown', (e) => { tecla(e); e.stopPropagation(); });
  } else on(window, 'keydown', tecla);
  // flechas dentro de los grupos de opciones
  $$('[role=radiogroup]').forEach(g => on(g, 'keydown', (e) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return;
    e.preventDefault(); const L = [...g.querySelectorAll('button')], i = L.indexOf(document.activeElement); const b = L[(i + d + L.length) % L.length]; b.focus(); b.click();
  }));
  if (usarHash) on(window, 'hashchange', () => { const d = leerClave(location.hash); if (d && clave({ ...d, tipo: d.tipo || pickExoticType(d.seed) }) !== clave()) irA(d); });

  $('.mx-estrellas').innerHTML = ESTRELLAS.map((e, i) => `<button type="button" role="radio" title="${esc(e.nombre)}" aria-label="${esc(e.nombre)}" aria-checked="${i === 0}" data-i="${i}" style="--c:${e.color}"></button>`).join('');
  $('.mx-civs').innerHTML = CIVILIZACIONES.map(c => `<button type="button" role="radio" data-v="${c.nivel}" title="${esc(c.nombre)}" aria-label="Nivel ${c.nivel}: ${esc(c.nombre)}" aria-checked="${c.nivel === 0}">${c.nivel}</button>`).join('');
  $('.mx-cat-n').textContent = String(TIPOS.length);

  /* ---------- Tamaño y resolución adaptable ---------- */
  const medida = { W: 0, H: 0, pr: 0, en: false };
  function redimensionar() {
    const W = caja.clientWidth || innerWidth, H = caja.clientHeight || innerHeight;
    const en = caja.isConnected; if (W === medida.W && H === medida.H && pr === medida.pr && en === medida.en) return; Object.assign(medida, { W, H, pr, en }); // el observador avisa también al empezar
    const antes = compacto; compacto = W < 1120 || H < 560;
    apaisado = compacto && W > H * 1.45; caja.classList.toggle('mx-apaisado', apaisado); // teléfono tumbado o ventana baja: el título y los paneles van a los lados
    caja.classList.toggle('mx-compacto', compacto); if (antes && !compacto) delete caja.dataset.panel;
    renderer.setPixelRatio(pr); renderer.setSize(W, H, false); pp.setSize(W * pr, H * pr); uPx.value = pr;
    camera.aspect = W / H; encuadrar(true); if (mundo && !Number.isNaN(distObjetivo)) camera.position.setLength(distObjetivo);
  }
  // Dar tamaño a un lienzo lo borra, y este observador avisa con el fotograma ya pintado: si se cambiara aquí, saldría uno en negro. Solo se apunta, y el
  // fotograma siguiente lo hace antes de pintar. Lo mismo con la resolución: `adaptar` va al principio del bucle.
  let porMedir = false;
  const ro = new ResizeObserver(() => { porMedir = true; }); ro.observe(caja);
  const roTitulo = new ResizeObserver(medirTitulo); roTitulo.observe($('.mx-titulo')); // cambia con cada nombre y al llegar las letras
  const ritmo = { s: 0, n: 0, bien: 0, techo: Infinity, libre: 0 };
  function adaptar(dt) {
    if (opciones.adaptable === false || document.hidden || viaje.fase !== 'quieto') { ritmo.s = ritmo.n = 0; return; }
    ritmo.s += dt; ritmo.libre -= dt; if (++ritmo.n < 40) return;
    const ms = ritmo.s / ritmo.n * 1000; ritmo.s = ritmo.n = 0;
    if (ms > 27 && pr > 0.7) { ritmo.techo = pr * 0.97; ritmo.libre = 25; ritmo.bien = 0; pr = Math.max(0.7, pr * 0.82); redimensionar(); }
    else if (ms < 18 && pr < prMax && ++ritmo.bien >= 6) { ritmo.bien = 0; const sig = Math.min(prMax, pr * 1.15); if (sig < ritmo.techo || ritmo.libre < 0) { pr = sig; redimensionar(); } }
  }

  /* ---------- Bucle ---------- */
  const pintar = () => pp.render(scene, camera);
  const reloj = new THREE.Clock();
  redimensionar();
  renderer.setAnimationLoop(() => {
    const real = reloj.getDelta(), dt = Math.min(real, opciones.pasoMax || 0.1);
    if (porMedir) { porMedir = false; redimensionar(); if (caja.isConnected) avisarPagina(); }
    adaptar(real);
    uTiempo.value += dt;
    animarViaje(dt);
    animarCielo(dt);
    animarCamara(dt);
    sol.position.copy(camera.position).addScaledVector(lightDir, 1400); sol.quaternion.copy(camera.quaternion);
    solMat.uniforms.uFuerza.value = 1 - uSalto.value;
    if (mundo) { mundo.update(dt * vel); tiempo += dt * vel; }
    if (cat.hidden && baseLista && medida.en && !(viaje.fase === 'saltar' && canvas.style.opacity === '0')) { pintar(); animarMarcas(); } // con el catálogo delante, o con el lienzo ya fundido, no hace falta pintar el mundo
  });

  /* ---------- Arranque ---------- */
  const inicial = (usarHash && leerClave(location.hash)) || (opciones.seed || opciones.semilla || opciones.tipo ? { tipo: opciones.tipo, seed: opciones.seed || opciones.semilla || semillaDe(opciones.tipo, 0) } : null);
  irA(inicial || { tipo: RECORRIDO[0].id, seed: semillaDe(RECORRIDO[0].id, 0), n: 0 }, { recordar: false });

  function dispose() {
    if (!vivo) return; vivo = false; turno++; avisarPagina(); avisarListo(null);
    renderer.setAnimationLoop(null); clearInterval(relojC); clearTimeout(avisar.t); clearTimeout(cambiarLunas.t); viaje.fin?.();
    ro.disconnect(); roTitulo.disconnect(); for (const f of limpiezas) f();
    quitar(); tomarReserva(); controls.dispose(); pp.dispose(); for (const o of fondo) o.dispose();
    renderer.dispose(); renderer.forceContextLoss(); caja.remove();
  }

  return {
    irA, siguiente, otra, azar, atras, guardar, contemplar, enfocarLuna, salirDeLuna, irAZona, dispose, listo,
    mostrar: (seed, tipo) => irA({ seed, tipo }), campoGravitatorio: ponerCampo, tiempo: ponerVel, catalogo: abrirCatalogo,
    civilizacion: (n) => { est = { ...est, civ: n }; return rehacer(); }, lunas: (n) => { est = { ...est, lunas: n }; return rehacer(); },
    renderer, scene, camera, controls, postpro: pp, elemento: caja,
    get mundo() { return mundo; }, get meta() { return mundo?.meta; }, get clave() { return mundo ? suClave : clave(); }, get fase() { return viaje.fase; },
  };
}

const ICONO = {
  izq: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5 7.5 12l7 7"/></svg>',
  der: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 5 7 7-7 7"/></svg>',
  cerrar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>',
  marca: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v16l-5-4.2L7 20z"/></svg>',
  pausa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12"/></svg>',
};

function HTML(enNave) {
  return `
<canvas class="mx-escena" aria-label="Vista del mundo. Arrastra para girar la cámara y usa la rueda o el pellizco para acercarte."></canvas>
<div class="mx-marcas"></div>
<div class="mx-cima">
  ${enNave ? `<button type="button" class="mx-volver">${ICONO.izq}Volver a la nave</button>` : '<span class="mx-marca-n">Cartografía de lo imposible</span>'}
</div>
<header class="mx-titulo" aria-live="polite">
  <p class="mx-ojal">La Malkevnia</p>
  <h1 class="mx-nombre">Calculando el rumbo</h1>
  <p class="mx-variante"></p>
  <p class="mx-desig"></p>
  <button type="button" class="mx-regresar" hidden>${ICONO.izq}Volver al planeta</button>
</header>
<section class="mx-lab" aria-label="Mandos del mundo">
  <div class="mx-fila"><span id="mx-l-campo">Campo gravitatorio</span><button type="button" class="mx-campo" role="switch" aria-checked="false" aria-labelledby="mx-l-campo"><i></i></button></div>
  <div class="mx-fila mx-dos"><span>Civilización <em class="mx-civ-n"></em></span><div class="mx-seg mx-civs" role="radiogroup" aria-label="Nivel de civilización"></div></div>
  <div class="mx-fila"><span>Lunas</span><div class="mx-paso"><button type="button" class="mx-lunas-menos" aria-label="Una luna menos">−</button><output class="mx-lunas-n" aria-live="polite">0</output><button type="button" class="mx-lunas-mas" aria-label="Una luna más">+</button></div></div>
  <div class="mx-fila mx-dos"><span>Paso del tiempo</span><div class="mx-seg mx-vel" role="radiogroup" aria-label="Paso del tiempo"><button type="button" role="radio" data-v="0" aria-checked="false" aria-label="En pausa">${ICONO.pausa}</button><button type="button" role="radio" data-v="1" aria-checked="true">1×</button><button type="button" role="radio" data-v="8" aria-checked="false">8×</button><button type="button" role="radio" data-v="40" aria-checked="false">40×</button></div></div>
  <div class="mx-fila"><span>Estrella</span><div class="mx-estrellas" role="radiogroup" aria-label="Color de la estrella"></div></div>
  <div class="mx-fila"><label for="mx-hora">Posición de la luz</label><input id="mx-hora" type="range" min="0" max="360" value="0"></div>
  <div class="mx-fila mx-botones"><button type="button" class="mx-contemplar">Contemplar</button><button type="button" class="mx-restablecer" hidden>Restablecer</button></div>
</section>
<aside class="mx-ficha" aria-label="Ficha del mundo">
  <div class="mx-ficha-cabeza"><h2>Ficha de exploración</h2><button type="button" class="mx-guardar" aria-pressed="false">${ICONO.marca}<span>Guardar</span></button><button type="button" class="mx-plegar mx-ancha" aria-label="Ocultar la ficha">${ICONO.der}</button></div>
  <div class="mx-ficha-cuerpo" tabindex="0" role="region" aria-label="Datos del mundo">
    <div class="mx-lore"></div>
    <dl class="mx-datos"></dl>
    <div class="mx-bloque"><h3>Civilización</h3><p class="mx-civ"></p><p class="mx-civdesc mx-tenue"></p></div>
    <div class="mx-bloque"><h3>Gravedad</h3><p class="mx-grav mx-tenue"></p><div class="mx-zonas"></div></div>
    <div class="mx-bloque"><h3 class="mx-lunas-t">Lunas</h3><div class="mx-lunas"></div></div>
    <div class="mx-bloque mx-extras-b"><h3>Lo que lo hace distinto</h3><dl class="mx-extras"></dl></div>
    <div class="mx-bloque mx-sup-b"><h3>Si bajaras a pie</h3><p class="mx-sup mx-tenue"></p><div class="mx-sup-paleta" aria-hidden="true"></div><button type="button" class="mx-bajar" hidden>Bajar a pie</button></div>
    <div class="mx-bloque"><h3>Semilla</h3><div class="mx-semilla"><code class="mx-codigo"></code><button type="button" class="mx-copiar">Copiar</button></div></div>
  </div>
</aside>
<button type="button" class="mx-desplegar mx-ancha" hidden>${ICONO.izq}Ficha</button>
<nav class="mx-consola" aria-label="Viajar a otros mundos">
  <div class="mx-rumbo">
    <button type="button" class="mx-ant" aria-label="Tipo de mundo anterior" title="Tipo anterior (←)">${ICONO.izq}</button>
    <button type="button" class="mx-cat-abrir" title="Abrir el catálogo"><b class="mx-tipo-n">Catálogo</b><span><span class="mx-tipo-i"></span> · ver el catálogo</span></button>
    <button type="button" class="mx-sig" aria-label="Tipo de mundo siguiente" title="Tipo siguiente (→)">${ICONO.der}</button>
  </div>
  <button type="button" class="mx-otra" title="Otra semilla del mismo tipo (↓)">Otra versión</button>
  <button type="button" class="mx-azar" title="Cualquier mundo (R)">Al azar</button>
  <form class="mx-ir"><input id="mx-semilla" name="semilla" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Escribe una palabra y nace un mundo" placeholder="Escribe una palabra…"><button type="submit">Crear</button></form>
  <div class="mx-pestanas"><button type="button" data-panel="ficha" aria-expanded="false">Ficha</button><button type="button" data-panel="lab" aria-expanded="false">Mandos</button></div>
</nav>
<section class="mx-catalogo" hidden role="dialog" aria-modal="true" aria-label="Catálogo de mundos exóticos">
  <div class="mx-cat-dentro">
    <button class="mx-cat-cerrar" type="button" aria-label="Cerrar el catálogo">${ICONO.cerrar}</button>
    <header>
      <h2>Catálogo de mundos</h2>
      <p><span class="mx-cat-n">42</span> formas de que un planeta no se parezca a ningún otro. Cada una tiene infinitas versiones: elige un tipo, o escribe cualquier palabra y nacerá su mundo.</p>
      <form class="mx-buscador"><input id="mx-buscar" name="buscar" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Busca un tipo o escribe una palabra" placeholder="Busca un tipo o escribe tu nombre"></form>
    </header>
    <div class="mx-cat-familias"></div>
  </div>
</section>
<div class="mx-aviso" role="status" hidden></div>`;
}

const CSS = `
/* El mundo ocupa toda la pantalla, como la vista desde el puente. Título arriba a la izquierda, mandos debajo,
   ficha a la derecha y consola de viaje al pie. En pantallas estrechas, ficha y mandos se abren desde la consola.
   Un solo aspecto, nocturno, a propósito: es el espacio. */
.mx-visor {
  /* los colores y las letras son los de la nave (nave-3d/index.html): dentro de ella se heredan, fuera valen estos */
  --mx-void: var(--void, #07050f); --mx-panel: rgba(18, 12, 36, 0.8); --mx-solido: var(--hull, #151026);
  --mx-ink: var(--text, #e9e2ff); --mx-lore: #ddd5fb; --mx-tenue: #b3a8dc; --mx-flojo: #9a8fc6;
  --mx-accent: var(--accent, #b59bff); --mx-dato: var(--glow, #7fd6ff); --mx-linea: rgba(170, 140, 255, 0.2); --mx-linea2: rgba(170, 140, 255, 0.4); --mx-toque: rgba(181, 155, 255, 0.12);
  --mx-titular: var(--f-display, "Orbitron", "Exo 2", system-ui, sans-serif); --mx-texto: var(--f-body, "Exo 2", system-ui, sans-serif); --mx-mono: var(--f-mono, "JetBrains Mono", ui-monospace, monospace);
  --mx-m: 18px; --mx-ancho-ficha: 356px; --mx-ancho-lab: 286px;
  --mx-ar: env(safe-area-inset-top, 0px); --mx-ab: env(safe-area-inset-bottom, 0px); --mx-iz: max(var(--mx-m), env(safe-area-inset-left, 0px)); --mx-de: max(var(--mx-m), env(safe-area-inset-right, 0px));
  position: fixed; inset: 0; overflow: hidden; background: var(--mx-void); color: var(--mx-ink);
  font-family: var(--mx-texto); font-size: 16px; line-height: 1.5; color-scheme: dark; -webkit-text-size-adjust: 100%;
}
.mx-visor *, .mx-visor *::before, .mx-visor *::after { box-sizing: border-box; min-width: 0; }
.mx-visor [hidden] { display: none !important; }
.mx-visor p, .mx-visor h1, .mx-visor h2, .mx-visor h3, .mx-visor dl, .mx-visor dd { margin: 0; }
.mx-escena { position: absolute; inset: 0; display: block; width: 100%; height: 100%; touch-action: none; cursor: grab; transition: opacity 0.26s; }
.mx-escena:active { cursor: grabbing; }

.mx-visor button, .mx-visor input {
  font: inherit; font-size: 15px; color: var(--mx-ink); background: transparent; border: 1px solid var(--mx-linea); border-radius: 9px; margin: 0; min-height: 40px; padding: 0 14px;
}
.mx-visor input:not([type=range]) { font-size: 16px; }
.mx-visor button { cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 7px; white-space: nowrap; transition: background-color 0.15s, border-color 0.15s; -webkit-tap-highlight-color: transparent; }
.mx-visor button:disabled { opacity: 0.35; cursor: default; }
.mx-visor svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; flex: none; }
.mx-visor :focus-visible { outline: 2px solid var(--mx-accent); outline-offset: 2px; }
.mx-visor ::placeholder { color: var(--mx-flojo); opacity: 1; }
@media (hover: hover) { .mx-visor button:not(:disabled):hover { background-color: var(--mx-toque); border-color: var(--mx-linea2); } }

.mx-cima { position: absolute; top: calc(var(--mx-ar) + var(--mx-m)); left: var(--mx-iz); z-index: 3; }
.mx-marca-n { font-family: var(--mx-titular); font-weight: 500; font-size: 14px; letter-spacing: 0.04em; color: var(--mx-tenue); }
.mx-visor .mx-volver { background: var(--mx-panel); padding-left: 9px; }

.mx-titulo { position: absolute; top: calc(var(--mx-ar) + 62px); left: var(--mx-iz); width: min(430px, 40vw); z-index: 2; pointer-events: none; transition: opacity 0.35s; text-shadow: 0 1px 14px rgba(7, 6, 13, 0.75); }
.mx-ojal { color: var(--mx-accent); }
.mx-nombre { font-family: var(--mx-titular); font-weight: 500; font-size: clamp(1.7rem, 2.75vw, 2.5rem); line-height: 1.12; margin: 4px 0 8px !important; text-wrap: balance; overflow-wrap: break-word; }
.mx-variante { font-weight: 300; font-size: 1.24rem; line-height: 1.3; color: var(--mx-dato); }
.mx-desig { color: var(--mx-tenue); font-size: 13.5px; margin-top: 7px !important; }
.mx-visor .mx-regresar { pointer-events: auto; margin-top: 14px; background: var(--mx-panel); padding-left: 9px; }
.mx-viajando .mx-titulo { opacity: 0; }
.mx-viajando .mx-ficha-cuerpo { opacity: 0.25; }
.mx-ficha-cuerpo { transition: opacity 0.3s; }

.mx-lab, .mx-ficha, .mx-consola { background: var(--mx-panel); border: 1px solid var(--mx-linea); border-radius: 14px; z-index: 2; }
@media (min-width: 1020px) and (hover: hover) { .mx-lab, .mx-ficha, .mx-consola { -webkit-backdrop-filter: blur(16px) saturate(1.25); backdrop-filter: blur(16px) saturate(1.25); } }
.mx-lab { position: absolute; left: var(--mx-iz); bottom: calc(var(--mx-ab) + var(--mx-m)); width: var(--mx-ancho-lab); max-height: calc(100% - var(--mx-tope, 244px) - var(--mx-ab) - var(--mx-m) - 14px); overflow-y: auto; padding: 8px 16px 14px; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: var(--mx-linea2) transparent; }
.mx-fila { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 46px; font-size: 14px; }
.mx-fila > span, .mx-fila > label { color: var(--mx-tenue); }
.mx-fila em { font-style: normal; color: var(--mx-ink); margin-left: 3px; }
.mx-dos { flex-wrap: wrap; row-gap: 6px; padding: 7px 0 5px; }
.mx-dos .mx-seg { flex: 1 0 100%; }
.mx-seg { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; border: 1px solid var(--mx-linea); border-radius: 9px; overflow: hidden; }
.mx-visor .mx-seg button { border: 0; border-radius: 0; min-height: 36px; padding: 0; color: var(--mx-tenue); font-variant-numeric: tabular-nums; }
.mx-visor .mx-seg button + button { border-left: 1px solid var(--mx-linea); }
.mx-visor .mx-seg button[aria-checked=true] { background: rgba(181, 155, 255, 0.3); color: #fff; }
.mx-seg :focus-visible { outline-offset: -2px; }
.mx-visor .mx-campo { width: 48px; min-height: 28px; height: 28px; padding: 0 3px; border-radius: 99px; justify-content: flex-start; border-color: var(--mx-linea2); position: relative; }
.mx-visor .mx-campo::after { content: ""; position: absolute; inset: -8px; }
.mx-campo i { width: 20px; height: 20px; border-radius: 50%; background: var(--mx-flojo); transition: transform 0.2s, background-color 0.2s; }
.mx-campo[aria-checked=true] { background: rgba(127, 214, 255, 0.24) !important; border-color: rgba(127, 214, 255, 0.65) !important; }
.mx-campo[aria-checked=true] i { transform: translateX(20px); background: var(--mx-dato); }
.mx-paso { display: flex; align-items: center; gap: 4px; }
.mx-visor .mx-paso button { width: 40px; padding: 0; font-size: 18px; }
.mx-paso output { min-width: 30px; text-align: center; font-variant-numeric: tabular-nums; }
.mx-estrellas { display: flex; margin-right: -6px; }
.mx-visor .mx-estrellas button { width: 34px; min-height: 40px; padding: 0; border: 0; background: none; }
.mx-estrellas button::before { content: ""; width: 20px; height: 20px; border-radius: 50%; background: var(--c); box-shadow: 0 0 10px -1px var(--c); }
.mx-estrellas button[aria-checked=true]::before { outline: 2px solid var(--mx-ink); outline-offset: 2px; }
.mx-fila > label { white-space: nowrap; }
.mx-visor input[type=range] { width: 112px; min-height: 32px; padding: 0; border: 0; accent-color: var(--mx-accent); }
.mx-botones { padding-top: 8px; gap: 8px; }
.mx-botones button { flex: 1 1 auto; }

.mx-ficha { position: absolute; top: calc(var(--mx-ar) + var(--mx-m)); right: var(--mx-de); bottom: calc(var(--mx-ab) + var(--mx-m)); width: var(--mx-ancho-ficha); display: flex; flex-direction: column; }
.mx-sin-ficha:not(.mx-compacto) .mx-ficha { display: none; }
.mx-visor .mx-desplegar { position: absolute; top: calc(var(--mx-ar) + var(--mx-m)); right: var(--mx-de); background: var(--mx-panel); z-index: 2; padding-left: 9px; }
.mx-ficha-cabeza { display: flex; align-items: center; gap: 6px; padding: 10px 10px 10px 20px; border-bottom: 1px solid var(--mx-linea); }
.mx-ficha-cabeza h2 { flex: 1; font-size: 15px; font-weight: 600; color: var(--mx-tenue); white-space: nowrap; }
.mx-visor .mx-ficha-cabeza button { border-color: transparent; padding: 0 10px; }
.mx-guardar[aria-pressed=true] { color: var(--mx-dato); }
.mx-guardar[aria-pressed=true] svg { fill: currentColor; }
.mx-ficha-cuerpo { overflow-y: auto; padding: 18px 20px 24px; display: grid; gap: 24px; align-content: start; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: var(--mx-linea2) transparent; }
.mx-ficha-cuerpo:focus-visible { outline-offset: -3px; }
.mx-lore p { font-size: 1rem; line-height: 1.52; color: var(--mx-lore); }
.mx-lore p + p { margin-top: 9px; }
.mx-datos, .mx-extras { display: grid; grid-template-columns: 1fr 1fr; gap: 13px 16px; }
.mx-datos dt, .mx-extras dt { font-size: 13px; color: var(--mx-flojo); }
.mx-datos dd, .mx-extras dd { font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.mx-ancho { grid-column: 1 / -1; }
.mx-barra { display: block; height: 4px; background: var(--mx-linea); border-radius: 2px; overflow: hidden; margin-top: 6px; }
.mx-barra i { display: block; height: 100%; background: var(--mx-dato); }
.mx-bloque { display: grid; gap: 8px; }
.mx-bloque h3 { font-family: var(--mx-titular); font-weight: 500; font-size: 0.98rem; line-height: 1.25; }
.mx-tenue { color: var(--mx-tenue); }
.mx-zonas, .mx-lunas { display: grid; gap: 6px; }
.mx-visor .mx-zonas button { display: grid; grid-template-columns: 12px minmax(0, 1fr) auto; gap: 1px 9px; align-items: baseline; text-align: left; white-space: normal; padding: 9px 12px; }
.mx-zonas i { width: 9px; height: 9px; border-radius: 50%; background: var(--c); }
.mx-zonas b, .mx-lunas b { font-weight: 600; }
.mx-zonas small { font-size: 13px; color: var(--c); font-variant-numeric: tabular-nums; }
.mx-zonas span { grid-column: 2 / -1; font-size: 13.5px; color: var(--mx-tenue); }
.mx-lunas { grid-template-columns: 1fr 1fr; }
.mx-visor .mx-lunas button { flex-direction: column; align-items: flex-start; justify-content: flex-start; gap: 0; text-align: left; white-space: normal; padding: 8px 12px; }
.mx-lunas span { font-size: 13px; color: var(--mx-tenue); line-height: 1.35; }
.mx-lunas button[aria-pressed=true] { border-color: var(--mx-accent) !important; background: var(--mx-toque); }
.mx-sup-paleta { display: flex; height: 12px; border-radius: 4px; overflow: hidden; }
.mx-sup-paleta i { flex: 1; }
.mx-semilla { display: flex; align-items: center; gap: 10px; justify-content: space-between; }
.mx-codigo { font-family: var(--mx-mono); font-size: 13px; color: var(--mx-dato); user-select: all; overflow-wrap: anywhere; }

.mx-consola { position: absolute; bottom: calc(var(--mx-ab) + var(--mx-m)); left: calc(var(--mx-iz) + var(--mx-ancho-lab) + 14px); right: calc(var(--mx-de) + var(--mx-ancho-ficha) + 14px); margin-inline: auto; width: min(480px, 100%); max-width: calc(100% - var(--mx-iz) - var(--mx-de)); display: grid; grid-template-columns: auto auto minmax(0, 1fr); gap: 8px; padding: 8px; }
.mx-sin-ficha:not(.mx-compacto) .mx-consola { right: calc(var(--mx-de) + var(--mx-ancho-lab) * 0.5); }
.mx-rumbo { grid-column: 1 / -1; display: flex; border: 1px solid var(--mx-linea2); border-radius: 10px; background: rgba(181, 155, 255, 0.12); }
.mx-visor .mx-rumbo button { border: 0; min-height: 46px; }
.mx-visor .mx-ant, .mx-visor .mx-sig { width: 46px; padding: 0; }
.mx-visor .mx-cat-abrir { flex: 1; flex-direction: column; gap: 0; width: 186px; padding: 0 6px; line-height: 1.25; border-radius: 0; }
.mx-tipo-n { font-weight: 600; font-size: 15px; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
.mx-cat-abrir > span { font-size: 13px; color: var(--mx-tenue); font-variant-numeric: tabular-nums; }
.mx-visor .mx-otra, .mx-visor .mx-azar, .mx-visor .mx-ir > * { min-height: 42px; }
.mx-ir { display: flex; margin: 0; }
.mx-visor .mx-ir input { flex: 1; width: 0; border-radius: 9px 0 0 9px; border-right: 0; font-size: 15px; }
.mx-visor .mx-ir button { border-radius: 0 9px 9px 0; }
.mx-pestanas { display: none; }

.mx-marcas { position: absolute; inset: 0; overflow: hidden; pointer-events: none; z-index: 1; }
.mx-visor .mx-marca { position: absolute; left: 0; top: 0; display: flex; align-items: center; gap: 9px; min-height: 0; border: 0; padding: 0; background: none !important; text-align: left; pointer-events: auto; white-space: normal; will-change: transform; animation: mx-aparece 0.35s; }
.mx-marca i { flex: none; width: 13px; height: 13px; border-radius: 50%; border: 2px solid var(--c); background: rgba(7, 6, 13, 0.6); transform: translateY(var(--dy, 0)); }
.mx-marca span { display: grid; background: rgba(12, 9, 23, 0.84); border: 1px solid color-mix(in srgb, var(--c) 45%, transparent); border-radius: 8px; padding: 5px 10px 6px; max-width: 230px; line-height: 1.3; }
.mx-marca b { font-weight: 600; font-size: 14px; }
.mx-marca small { font-size: 13px; color: var(--c); font-variant-numeric: tabular-nums; }
.mx-marca em { display: none; font-style: normal; font-size: 13px; color: var(--mx-tenue); margin-top: 3px; }
.mx-marca.mx-activa em { display: block; }
.mx-izq { flex-direction: row-reverse; }
.mx-marca-l i { width: 9px; height: 9px; border-width: 1.5px; }
@keyframes mx-aparece { from { opacity: 0; } }

.mx-catalogo { position: absolute; inset: 0; background: #0b0815; overflow-y: auto; z-index: 6; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: var(--mx-linea2) transparent; padding: calc(var(--mx-ar) + 34px) max(5vw, var(--mx-de)) calc(var(--mx-ab) + 48px) max(5vw, var(--mx-iz)); }
.mx-cat-dentro { max-width: 1280px; margin: 0 auto; }
.mx-cat-dentro header { display: grid; gap: 8px; margin-bottom: 34px; }
.mx-cat-dentro h2 { font-family: var(--mx-titular); font-weight: 500; font-size: clamp(1.7rem, 3vw, 2.4rem); line-height: 1.12; }
.mx-cat-dentro header p { color: var(--mx-tenue); max-width: 62ch; font-size: 16px; }
.mx-buscador { margin: 8px 0 0; }
.mx-visor .mx-buscador input { width: min(460px, 100%); min-height: 48px; background: rgba(181, 155, 255, 0.08); border-color: var(--mx-linea2); }
/* flota y se queda a la vista mientras se recorre el catálogo entero */
.mx-visor .mx-cat-cerrar { float: right; position: sticky; top: -18px; z-index: 2; width: 46px; min-height: 46px; margin-left: 16px; padding: 0; background-color: #17112a; box-shadow: 0 4px 18px rgba(5, 3, 12, 0.6); }
.mx-cat-familias { display: grid; gap: 34px; }
.mx-cat-familias h3 { font-family: var(--mx-titular); font-weight: 500; font-size: 1.12rem; margin: 0 0 12px !important; color: var(--mx-accent); }
.mx-tipos { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
@media (min-width: 1060px) { .mx-tipos { grid-template-columns: repeat(6, minmax(0, 1fr)); } } /* seis por familia: filas siempre llenas */
.mx-visor .mx-tipos button { display: grid; grid-template-columns: minmax(0, 1fr); justify-items: stretch; align-content: start; gap: 0; text-align: left; white-space: normal; padding: 0 0 13px; border-radius: 12px; overflow: hidden; background: #110d20; width: 100%; height: 100%; }
.mx-mini { aspect-ratio: 4 / 3; background: #07060d var(--mx-minis) center / cover no-repeat; margin-bottom: 11px; transition: transform 0.5s cubic-bezier(0.2, 0.7, 0.2, 1); }
.mx-tipos button > :not(.mx-mini) { padding: 0 14px; }
.mx-tipos b { font-family: var(--mx-titular); font-weight: 500; font-size: 0.94rem; line-height: 1.3; }
.mx-tipos button > span:last-child { color: var(--mx-tenue); font-size: 13.5px; line-height: 1.42; margin-top: 4px; }
.mx-tipos [aria-current=true] { border-color: var(--mx-accent) !important; }
@media (hover: hover) and (prefers-reduced-motion: no-preference) { .mx-tipos button:hover .mx-mini { transform: scale(1.07); } }
.mx-mio { position: relative; }
.mx-visor .mx-tipos .mx-olvidar { position: absolute; top: 6px; right: 6px; width: 34px; height: 34px; min-height: 0; padding: 0; place-content: center; border-radius: 50%; background: rgba(7, 6, 13, 0.75); }
.mx-olvidar svg { width: 16px; height: 16px; padding: 0 !important; }
.mx-crear-c { grid-template-columns: minmax(0, 300px); }
.mx-nada { color: var(--mx-tenue); }

.mx-aviso { position: absolute; left: var(--mx-cx, 50%); transform: translateX(-50%); top: calc(var(--mx-ar) + 18px); width: max-content; max-width: min(460px, var(--mx-cw, 80%)); text-wrap: balance; background: var(--mx-solido); border: 1px solid var(--mx-linea2); border-radius: 10px; padding: 9px 16px; font-size: 14px; text-align: center; z-index: 8; animation: mx-aparece 0.25s; }

/* ensayo, con el telón echado: lo que luego se verá fundirse. Se mueve de verdad, porque Chrome no usa el mismo programa para un panel quieto que para uno a medio fundir */
.mx-ensayo .mx-titulo, .mx-ensayo .mx-aviso, .mx-ensayo > .mx-marca { opacity: 0.01; transition: none; animation: mx-ensaya 0.3s linear infinite alternate; }
.mx-ensayo > .mx-marca { transform: translate(40.3px, 60.7px); }
@keyframes mx-ensaya { from { opacity: 0.01; translate: -6.4px; } to { opacity: 0.02; } }

/* contemplar: solo el mundo y su nombre */
.mx-limpio .mx-lab, .mx-limpio .mx-ficha, .mx-limpio .mx-consola, .mx-limpio .mx-cima, .mx-limpio .mx-desplegar, .mx-limpio .mx-desig { display: none !important; }
.mx-limpio .mx-titulo { top: auto; bottom: calc(var(--mx-ab) + 34px); left: calc(var(--mx-iz) + 16px); width: min(560px, 80vw); }
.mx-limpio .mx-escena { cursor: none; }

@media (max-width: 1240px) { .mx-visor { --mx-ancho-ficha: 316px; --mx-ancho-lab: 262px; } .mx-visor:not(.mx-compacto) .mx-consola > button { padding: 0 10px; } .mx-ficha-cabeza { gap: 0; padding: 10px 6px 10px 18px; } .mx-visor .mx-ficha-cabeza button { padding: 0 8px; } }

/* pantallas estrechas: teléfono, tableta en vertical o un panel junto al chat */
.mx-compacto { --mx-m: 12px; }
.mx-compacto .mx-ancha { display: none !important; }
.mx-compacto .mx-marca-n { display: none; }
.mx-compacto .mx-titulo { top: calc(var(--mx-ar) + 14px); width: auto; right: var(--mx-de); }
.mx-compacto.mx-en-nave .mx-titulo { top: calc(var(--mx-ar) + 64px); }
.mx-compacto .mx-nombre { font-size: clamp(1.45rem, 6.2vw, 2rem); margin-bottom: 4px !important; }
.mx-compacto .mx-variante { font-size: 1.14rem; }
.mx-compacto .mx-desig { display: none; }
.mx-compacto .mx-consola { left: var(--mx-iz); right: var(--mx-de); width: auto; max-width: 620px; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); }
.mx-compacto .mx-rumbo { grid-column: 1 / -1; }
.mx-compacto .mx-cat-abrir { width: auto !important; }
.mx-compacto .mx-ir { display: none; }
.mx-compacto .mx-pestanas { display: contents; }
.mx-compacto .mx-aviso { top: auto; bottom: var(--mx-pie, 150px); }
.mx-compacto .mx-consola > button, .mx-compacto .mx-pestanas button { padding: 0 2px; min-height: 44px; font-size: 13.5px; }
.mx-compacto .mx-pestanas button[aria-expanded=true] { background: rgba(181, 155, 255, 0.24); border-color: var(--mx-linea2); }
.mx-compacto .mx-lab, .mx-compacto .mx-ficha { display: none; top: auto; left: var(--mx-iz); right: var(--mx-de); margin-inline: auto; width: auto; max-width: 620px; bottom: calc(var(--mx-ab) + var(--mx-m) + 128px); max-height: min(46%, 420px); background: var(--mx-solido); }
.mx-compacto[data-panel=lab] .mx-lab { display: block; }
.mx-compacto[data-panel=ficha] .mx-ficha { display: flex; }
.mx-compacto .mx-marca span { max-width: 180px; }
.mx-apaisado .mx-titulo { right: auto; width: 34%; }
.mx-apaisado .mx-lab, .mx-apaisado .mx-ficha { left: auto; margin: 0; width: min(340px, 44%); top: calc(var(--mx-ar) + var(--mx-m)); bottom: var(--mx-pie, 90px); max-height: none; }
.mx-apaisado .mx-aviso { max-width: min(420px, 60%); }
@media (max-height: 520px) { .mx-apaisado .mx-consola { max-width: none; grid-template-columns: minmax(0, 2.2fr) repeat(4, minmax(0, 1fr)); } .mx-apaisado .mx-rumbo { grid-column: auto; } .mx-apaisado .mx-consola > button, .mx-apaisado .mx-pestanas button { min-height: 48px; } }
@media (max-width: 520px) { .mx-tipos { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; } .mx-crear-c { grid-template-columns: minmax(0, 1fr); } .mx-tipos b { font-size: 0.86rem; } .mx-tipos button > :not(.mx-mini) { padding: 0 11px; } }
@media (max-width: 360px) { .mx-compacto .mx-consola > button, .mx-compacto .mx-pestanas button { font-size: 13px; } }
@media (max-height: 760px) { .mx-visor:not(.mx-compacto) .mx-nombre { font-size: 1.9rem; } .mx-visor:not(.mx-compacto) .mx-titulo { top: calc(var(--mx-ar) + 50px); } }
@media (max-height: 690px) { .mx-visor:not(.mx-compacto) .mx-lab { padding: 4px 16px 10px; } .mx-visor:not(.mx-compacto) .mx-lab .mx-fila { min-height: 40px; } .mx-visor:not(.mx-compacto) .mx-lab .mx-dos { padding: 4px 0 3px; row-gap: 4px; } }
.mx-en-nave:not(.mx-compacto) .mx-titulo { top: calc(var(--mx-ar) + 74px) !important; }
@media (prefers-reduced-motion: reduce) { .mx-visor *, .mx-visor *::before, .mx-visor *::after { animation: none !important; transition-duration: 0.01s !important; } .mx-escena { transition-duration: 0.26s !important; } }
`;
