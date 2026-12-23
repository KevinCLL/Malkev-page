// visor.js · Visor de mundos exóticos ("Cartografía de lo imposible")
// Lo usan la galería suelta (galeria.html), el Artifact y el modo a pantalla completa de la nave (montaje.js).
//
//   import { crearVisor } from './visor.js';
//   const visor = crearVisor(document.body, { semilla: 'malkevnia', hash: true });
//   visor.mostrar('k3x9q2', 'cristalino');   visor.siguiente(1);   visor.dispose();
//
// Opciones: semilla, tipo, hash (sincroniza con location.hash: #semilla o #tipo--semilla),
//           modo: 'pagina' | 'nave', alCerrar (botón «⟵ Volver a la nave» y Esc), calidad: 'alta'|'media'|'baja',
//           onMundo(meta) (cada vez que se muestra un mundo).

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as API from './mundos-exoticos.js';

export function crearVisor(raiz, opciones = {}) {
  const { generatePlanet, planetSpec, EXOTIC_TYPES, FAMILIAS, normalizeSeed, randomSeed, NOISE_GLSL } = API;
  const enNave = opciones.modo === 'nave';
  const usarHash = !!opciones.hash;
  const TIPOS = Object.values(EXOTIC_TYPES);
  const ORDEN_FAMILIAS = Object.keys(FAMILIAS).filter(f => TIPOS.some(t => t.familia === f));
  const movil = matchMedia('(max-width: 860px)').matches;
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const calidad = opciones.calidad || (movil ? 'media' : 'alta');
  const limpiezas = [];
  const on = (obj, ev, fn, o) => { obj.addEventListener(ev, fn, o); limpiezas.push(() => obj.removeEventListener(ev, fn, o)); };
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- Estilos (una vez por documento) ---------- */
  if (!document.getElementById('mx-visor-css')) {
    const st = document.createElement('style');
    st.id = 'mx-visor-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }
  if (!document.querySelector('link[data-mx-fuentes]')) {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.dataset.mxFuentes = '1';
    l.href = 'https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Sora:wght@300;400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap';
    document.head.appendChild(l);
  }

  /* ---------- DOM ---------- */
  const caja = document.createElement('div');
  caja.className = 'mx-visor' + (enNave ? ' mx-en-nave' : '');
  caja.innerHTML = HTML(enNave);
  raiz.appendChild(caja);
  const $ = (sel) => caja.querySelector(sel);

  /* ---------- Escena ---------- */
  const canvas = $('.mx-escena');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: calidad !== 'baja' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, calidad === 'baja' ? 1 : movil ? 1.5 : 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07060d);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 3000);
  camera.position.set(0.5, 0.8, 4.2);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.autoRotate = !reducido;
  controls.autoRotateSpeed = 0.25;
  const fondo = [];

  // Fondo: nebulosa tenue + estrellas que titilan
  const nebGeo = new THREE.SphereGeometry(1500, 48, 24);
  const nebMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: `varying vec3 vD;${NOISE_GLSL}
      void main(){float n=fbm(vD*2.2+vec3(3.0,1.0,7.0),5)*0.5+0.5;float m=fbm(vD*4.5+vec3(9.0),4)*0.5+0.5;
      vec3 c=mix(vec3(0.016,0.012,0.035),vec3(0.11,0.05,0.2),smoothstep(0.45,0.95,n));
      c=mix(c,vec3(0.03,0.12,0.16),smoothstep(0.62,0.95,m)*0.5);
      gl_FragColor=vec4(c,1.0);
      #include <colorspace_fragment>
      }`,
  });
  scene.add(new THREE.Mesh(nebGeo, nebMat));
  fondo.push(nebGeo, nebMat);
  const N = movil ? 2200 : 4200, pos = new Float32Array(N * 3), tw = new Float32Array(N), sz = new Float32Array(N);
  {
    let s = 987654321;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < N; i++) {
      const u = r() * 2 - 1, a = r() * Math.PI * 2, k = Math.sqrt(1 - u * u), R = 900;
      pos.set([k * Math.cos(a) * R, u * R, k * Math.sin(a) * R], i * 3); tw[i] = r() * 6.28; sz[i] = 0.6 + Math.pow(r(), 6) * 2.6;
    }
  }
  const estGeo = new THREE.BufferGeometry();
  estGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  estGeo.setAttribute('aTw', new THREE.BufferAttribute(tw, 1));
  estGeo.setAttribute('aSz', new THREE.BufferAttribute(sz, 1));
  const estMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 }, uPx: { value: renderer.getPixelRatio() } },
    vertexShader: 'attribute float aTw;attribute float aSz;uniform float uTime;uniform float uPx;varying float vA;void main(){vA=0.55+0.45*sin(uTime*0.8+aTw);gl_PointSize=aSz*uPx*1.4;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'varying float vA;void main(){float d=length(gl_PointCoord-0.5);float a=smoothstep(0.5,0.0,d)*vA;gl_FragColor=vec4(vec3(0.86,0.84,1.0)*a,a);}',
  });
  scene.add(new THREE.Points(estGeo, estMat));
  fondo.push(estGeo, estMat);

  // Sol visible en la dirección de la luz
  const solGeo = new THREE.PlaneGeometry(1, 1);
  const solMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uColor: { value: new THREE.Color(1, 1, 1) } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'uniform vec3 uColor;varying vec2 vUv;void main(){float d=length(vUv-0.5)*2.0;float core=smoothstep(0.1,0.06,d);float halo=pow(max(1.0-d,0.0),3.0)*0.6;gl_FragColor=vec4(mix(uColor,vec3(1.0),core)*(core+halo),1.0);}',
  });
  const sol = new THREE.Mesh(solGeo, solMat);
  sol.scale.setScalar(90);
  scene.add(sol);
  fondo.push(solGeo, solMat);

  const lightDir = new THREE.Vector3();
  const ESTRELLAS = [
    { nombre: 'Sol de la Malkevnia', color: '#fff3e0' },
    { nombre: 'Enana roja', color: '#ff9e76' },
    { nombre: 'Gigante azul', color: '#a8c4ff' },
    { nombre: 'Estrella violeta', color: '#d9a8ff' },
    { nombre: 'Enana verde (imposible)', color: '#aef5c9' },
  ];
  let estrella = 0;
  let mundo = null;
  function aplicarLuz() {
    const az = (+$('#mx-hora').value) * Math.PI / 180;
    lightDir.set(-1.0, 0.35, 0.55).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), az);
    sol.position.copy(lightDir).multiplyScalar(1200);
    sol.lookAt(camera.position);
    const c = new THREE.Color(ESTRELLAS[estrella].color);
    solMat.uniforms.uColor.value.copy(c);
    if (mundo) { mundo.setLightDirection(lightDir); mundo.setLightColor(c); }
  }

  /* ---------- Estado y navegación ---------- */
  let rastro = [];
  let posR = -1;
  let filtro = 'todos';
  function hash(str) { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function derivar(seed, salto) {
    const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
    let h = hash(seed + '|' + salto), out = '';
    for (let i = 0; i < 7; i++) { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h = (h + 0x9e3779b9) >>> 0; out += chars[h % chars.length]; }
    return out;
  }
  function tipoPorFamilia(seed, fam) {
    const lista = TIPOS.filter(t => t.familia === fam);
    const total = lista.reduce((s, t) => s + t.peso, 0);
    let x = (hash(seed + '|familia') / 4294967296) * total;
    for (const t of lista) { if ((x -= t.peso) <= 0) return t.id; }
    return lista[lista.length - 1].id;
  }
  function resolverTipo(seed) {
    if (filtro === 'todos' || filtro === 'recorrer') return null;
    if (filtro.startsWith('fam:')) return tipoPorFamilia(seed, filtro.slice(4));
    return filtro;
  }
  function parsearHash() {
    const h = decodeURIComponent(location.hash.slice(1));
    if (!h) return null;
    const i = h.indexOf('--');
    if (i > 0 && EXOTIC_TYPES[h.slice(0, i)]) return { tipo: h.slice(0, i), seed: normalizeSeed(h.slice(i + 2)) };
    return { tipo: null, seed: normalizeSeed(h) };
  }

  /* ---------- Ficha ---------- */
  const fmt = new Intl.NumberFormat('es-ES');
  const dato = (dt, dd, extra = '') => `<div class="${extra}"><dt>${dt}</dt><dd>${dd}</dd></div>`;
  function pintarFicha(meta, clave) {
    const t = EXOTIC_TYPES[meta.tipo];
    $('.mx-ojal').textContent = `${FAMILIAS[t.familia] || 'Exótico'} · ${meta.tipoNombre}`;
    $('.mx-nombre').textContent = meta.nombre;
    $('.mx-desig').textContent = meta.designacion;
    $('.mx-sector').textContent = `Sector ${meta.sector}`;
    const extras = { ...(meta.extras || {}) };
    const variante = extras.Variante || extras.variante || '';
    delete extras.Variante; delete extras.variante;
    $('.mx-variante').textContent = variante ? `Variante ${variante}` : '';
    const dia = meta.acopladoMarea ? 'Eterno (acoplado por marea)' : (meta.duracionDia != null ? `${fmt.format(meta.duracionDia)} h` : '—');
    $('.mx-datos').innerHTML =
      dato('Radio', `${fmt.format(meta.radioKm)} km`) +
      dato('Gravedad', `${fmt.format(meta.gravedad)} g`) +
      dato('Temperatura', `${fmt.format(meta.temperatura)} °C`) +
      dato('Día', dia) +
      dato('Habitabilidad', `${meta.habitabilidad} %<div class="mx-barra"><i style="width:${meta.habitabilidad}%"></i></div>`) +
      dato('Estado', esc(meta.estado)) +
      dato('Atmósfera', esc(meta.atmosfera), 'mx-ancho');
    const civ = meta.civilizacion || { nivel: 0, nombre: 'Ninguna', descripcion: '' };
    $('.mx-pips').innerHTML = [1, 2, 3, 4, 5].map(i => `<i class="${i <= civ.nivel ? 'on' : ''}"></i>`).join('');
    $('.mx-pips').setAttribute('aria-label', `Nivel ${civ.nivel} de 5`);
    $('.mx-civ').textContent = `${civ.nombre} · nivel ${civ.nivel}`;
    $('.mx-civdesc').textContent = civ.descripcion || '';
    $('.mx-grav').textContent = meta.anomaliaGravitatoria || '';
    const L = meta.lunas || [];
    let tl = L.length === 0 ? 'Sin lunas' : L.length === 1 ? 'Una luna' : `${L.length} lunas`;
    if (meta.anillos) tl += L.length === 0 ? ', con anillos' : ' y anillos';
    $('.mx-lunas-t').textContent = tl;
    $('.mx-lunas').innerHTML = L.map(l => `<span><b>${esc(l.nombre)}</b> · ${esc(l.tipoNombre)}</span>`).join('');
    const ex = Object.entries(extras);
    $('.mx-extras-b').hidden = ex.length === 0;
    $('.mx-extras').innerHTML = ex.map(([k, v]) => dato(esc(k), esc(typeof v === 'number' ? fmt.format(v) : v), String(v).length > 22 ? 'mx-ancho' : '')).join('');
    const S = meta.superficie;
    $('.mx-sup-b').hidden = !S;
    if (S) {
      const partes = [];
      partes.push(S.caminable === false ? `Sin suelo firme${S.plataforma ? `: se pisaría ${esc(S.plataforma)}` : ''}.` : `Suelo de ${esc(S.suelo || 'roca')}.`);
      if (S.biomas?.length) partes.push(`Paisajes: ${S.biomas.map(esc).join(', ')}.`);
      const clima = S.detalle?.clima?.length ? S.detalle.clima : S.clima;
      if (clima?.length) partes.push(`Clima: ${clima.map(esc).join(', ')}.`);
      $('.mx-sup').innerHTML = partes.join(' ');
      $('.mx-sup-paleta').innerHTML = (S.paleta || []).map(c => `<i style="background:#${Number(c).toString(16).padStart(6, '0')}"></i>`).join('');
    }
    $('.mx-lore').innerHTML = (meta.loreFrases || [meta.lore]).map(p => `<p>${esc(p)}</p>`).join('');
    $('.mx-semilla code').textContent = clave;
    if (opciones.titulo !== false && !enNave) document.title = `${meta.nombre} · Cartografía de lo imposible`;
  }

  /* ---------- Mostrar ---------- */
  let distObjetivo = 4.2;
  const detail = calidad;
  function mostrar(seed, tipo, { empujar = true } = {}) {
    seed = normalizeSeed(seed);
    if (tipo === undefined) tipo = resolverTipo(seed);
    const opts = { detail };
    if (tipo) opts.tipo = tipo;
    const { visual } = planetSpec(seed, opts);
    if (mundo) mundo.dispose();
    mundo = generatePlanet(seed, { ...opts, lightDirection: lightDir });
    scene.add(mundo.group);
    aplicarLuz();
    const ext = Math.max(1, visual.extent ?? 1, visual.rings ? (visual.rings.second?.outer ?? visual.rings.outer) * 0.85 : 1);
    distObjetivo = ext * (movil ? 5.6 : 4.4) + 0.5;
    controls.minDistance = ext * 1.15;
    controls.maxDistance = ext * 16;
    const clave = (opts.tipo ? `${opts.tipo}--` : '') + seed;
    pintarFicha(mundo.meta, clave);
    $('#mx-semilla').value = seed;
    if (empujar) { rastro = rastro.slice(0, posR + 1); rastro.push({ seed, tipo: opts.tipo || null }); posR = rastro.length - 1; }
    if (usarHash) { try { history.replaceState(null, '', '#' + clave); } catch { /* sin historial: se queda el hash anterior */ } }
    opciones.onMundo?.(mundo.meta);
    return mundo;
  }
  function siguiente(d) {
    const cur = rastro[posR];
    if (filtro === 'recorrer') {
      const i = TIPOS.findIndex(t => t.id === (cur.tipo || mundo.meta.tipo));
      return mostrar(cur.seed, TIPOS[(i + d + TIPOS.length) % TIPOS.length].id);
    }
    if (d > 0 && posR < rastro.length - 1) { posR++; return mostrar(rastro[posR].seed, rastro[posR].tipo ?? resolverTipo(rastro[posR].seed), { empujar: false }); }
    if (d < 0 && posR > 0) { posR--; return mostrar(rastro[posR].seed, rastro[posR].tipo ?? resolverTipo(rastro[posR].seed), { empujar: false }); }
    const nueva = derivar(cur.seed, d > 0 ? 'siguiente' : 'anterior');
    if (d > 0) return mostrar(nueva);
    const tipo = resolverTipo(nueva);
    rastro.unshift({ seed: nueva, tipo }); posR = 0;
    return mostrar(nueva, tipo, { empujar: false });
  }

  /* ---------- Controles ---------- */
  {
    let html = '<option value="todos">Todos los mundos</option><option value="recorrer">Recorrer todos los tipos</option>';
    for (const f of ORDEN_FAMILIAS) {
      html += `<optgroup label="${esc(FAMILIAS[f])}"><option value="fam:${f}">Toda la familia</option>`;
      for (const t of TIPOS.filter(t => t.familia === f)) html += `<option value="${t.id}">${esc(t.nombre)}</option>`;
      html += '</optgroup>';
    }
    $('#mx-filtro').innerHTML = html;
    $('.mx-cat-familias').innerHTML = ORDEN_FAMILIAS.map(f => `
      <div class="mx-familia"><h3>${esc(FAMILIAS[f])}</h3><div class="mx-tipos">
        ${TIPOS.filter(t => t.familia === f).map(t => `<button type="button" data-tipo="${t.id}"><b>${esc(t.nombre)}</b><span>${esc(t.descripcionCorta || '')}</span></button>`).join('')}
      </div></div>`).join('');
    $('.mx-cat-n').textContent = String(TIPOS.length);
    $('.mx-estrellas').innerHTML = ESTRELLAS.map((e, i) => `<button type="button" title="${esc(e.nombre)}" aria-label="${esc(e.nombre)}" aria-pressed="${i === 0}" data-i="${i}" style="background:${e.color}"></button>`).join('');
  }
  function avisar(txt) {
    const a = $('.mx-aviso'); a.textContent = txt; a.hidden = false;
    clearTimeout(avisar.t); avisar.t = setTimeout(() => (a.hidden = true), 1800);
  }
  on($('.mx-estrellas'), 'click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    estrella = +b.dataset.i;
    for (const x of $('.mx-estrellas').children) x.setAttribute('aria-pressed', String(x === b));
    aplicarLuz();
  });
  on($('#mx-hora'), 'input', aplicarLuz);
  on($('.mx-sig'), 'click', () => siguiente(1));
  on($('.mx-ant'), 'click', () => siguiente(-1));
  on($('.mx-azar'), 'click', () => mostrar(randomSeed()));
  on($('.mx-ir'), 'submit', (e) => { e.preventDefault(); const v = $('#mx-semilla').value.trim(); if (v) mostrar(v); });
  on($('#mx-filtro'), 'change', (e) => {
    filtro = e.target.value;
    const cur = rastro[posR];
    if (filtro === 'recorrer') mostrar(cur.seed, mundo.meta.tipo);
    else mostrar(cur.seed);
  });
  on($('.mx-cat-abrir'), 'click', () => { $('.mx-catalogo').hidden = false; $('.mx-cat-cerrar').focus(); });
  on($('.mx-cat-cerrar'), 'click', () => { $('.mx-catalogo').hidden = true; $('.mx-cat-abrir').focus(); });
  on($('.mx-cat-familias'), 'click', (e) => {
    const b = e.target.closest('button[data-tipo]'); if (!b) return;
    filtro = b.dataset.tipo; $('#mx-filtro').value = filtro; $('.mx-catalogo').hidden = true;
    mostrar(rastro[posR]?.seed || randomSeed(), filtro);
  });
  on($('.mx-copiar'), 'click', async () => {
    const code = $('.mx-semilla code');
    try { await navigator.clipboard.writeText(code.textContent); avisar('Semilla copiada'); }
    catch { const r = document.createRange(); r.selectNodeContents(code); const s = getSelection(); s.removeAllRanges(); s.addRange(r); avisar('Selecciona y copia la semilla'); }
  });
  const ficha = $('.mx-ficha');
  function plegar(p) {
    ficha.classList.toggle('mx-plegada', p);
    $('.mx-plegar').textContent = p ? 'Ver ficha' : 'Ocultar ficha';
    $('.mx-plegar').setAttribute('aria-expanded', String(!p));
  }
  on($('.mx-plegar'), 'click', () => plegar(!ficha.classList.contains('mx-plegada')));
  if (movil) plegar(true);
  if (enNave) on($('.mx-volver'), 'click', () => opciones.alCerrar?.());
  on(window, 'keydown', (e) => {
    if (e.target.closest?.('input, select, textarea')) return;
    if (e.key === 'ArrowRight') siguiente(1);
    else if (e.key === 'ArrowLeft') siguiente(-1);
    else if (e.key === 'r' || e.key === 'R') mostrar(randomSeed());
    else if (e.key === 'Escape') {
      if (!$('.mx-catalogo').hidden) $('.mx-cat-cerrar').click();
      else if (enNave) opciones.alCerrar?.();
    }
  });
  if (usarHash) on(window, 'hashchange', () => {
    const h = parsearHash(); if (!h) return;
    const cur = rastro[posR];
    if (cur && cur.seed === h.seed && (cur.tipo || null) === (h.tipo || null)) return;
    if (h.tipo) { filtro = h.tipo; $('#mx-filtro').value = h.tipo; }
    mostrar(h.seed, h.tipo);
  });
  function redimensionar() {
    const w = canvas.clientWidth || caja.clientWidth, h = canvas.clientHeight || caja.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    if (w > 860) camera.setViewOffset(w, h, Math.round(w * 0.12), 0, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  on(window, 'resize', redimensionar);
  redimensionar();
  on(controls, 'start', () => { distObjetivo = NaN; controls.autoRotate = false; });

  /* ---------- Arranque ---------- */
  const inicial = usarHash ? parsearHash() : null;
  const tipoIni = inicial ? inicial.tipo : (opciones.tipo ?? undefined);
  if (tipoIni) { filtro = tipoIni; $('#mx-filtro').value = tipoIni; }
  mostrar(inicial?.seed || opciones.semilla || 'malkevnia', tipoIni || undefined);

  const reloj = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(reloj.getDelta(), 0.1);
    const d = camera.position.length();
    if (Math.abs(d - distObjetivo) > 0.01) camera.position.multiplyScalar(1 + (distObjetivo - d) / d * Math.min(1, dt * 3));
    controls.update();
    sol.lookAt(camera.position);
    estMat.uniforms.uTime.value += dt;
    if (mundo) mundo.update(dt);
    renderer.render(scene, camera);
  });

  function dispose() {
    renderer.setAnimationLoop(null);
    if (mundo) { mundo.dispose(); mundo = null; }
    for (const f of limpiezas) f();
    controls.dispose();
    for (const o of fondo) o.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    caja.remove();
  }

  return {
    mostrar, siguiente, dispose, renderer, scene, camera, controls,
    get mundo() { return mundo; },
    get meta() { return mundo?.meta; },
    setFiltro(f) { filtro = f; $('#mx-filtro').value = f; },
  };
}

function HTML(enNave) {
  return `
<canvas class="mx-escena" aria-label="Vista del mundo exótico. Arrastra para girar la cámara; rueda o pellizco para acercarte."></canvas>
<div class="mx-marca"><b>La Malkevnia</b><span>Cartografía de lo imposible</span></div>
${enNave ? '<button type="button" class="mx-volver">⟵ Volver a la nave</button>' : ''}
<aside class="mx-ficha" aria-live="polite">
  <div class="mx-ficha-cabeza">
    <div class="mx-ojal">Mundo exótico</div>
    <h1 class="mx-nombre">Calculando rumbo…</h1>
    <div class="mx-designacion"><span class="mx-desig"></span><span class="mx-sector"></span></div>
    <div class="mx-variante"></div>
    <button class="mx-solo-movil mx-plegar" type="button" aria-expanded="true">Ocultar ficha</button>
  </div>
  <div class="mx-ficha-cuerpo">
    <dl class="mx-datos"></dl>
    <div class="mx-bloque">
      <h2>Civilización</h2>
      <div class="mx-civ-fila"><span class="mx-pips"></span><strong class="mx-civ"></strong></div>
      <p class="mx-civdesc mx-tenue"></p>
    </div>
    <div class="mx-bloque"><h2>Zonas gravitatorias</h2><p class="mx-grav"></p></div>
    <div class="mx-bloque"><h2 class="mx-lunas-t">Lunas</h2><div class="mx-lunas"></div></div>
    <div class="mx-bloque mx-extras-b"><h2>Datos de exploración</h2><dl class="mx-datos mx-extras"></dl></div>
    <div class="mx-bloque mx-sup-b"><h2>Para bajar a pie</h2><p class="mx-sup mx-tenue"></p><div class="mx-sup-paleta" aria-hidden="true"></div></div>
    <div class="mx-bloque mx-lore-b"><h2>Bitácora</h2><div class="mx-lore"></div></div>
    <div class="mx-semilla">Semilla <code></code><button class="mx-copiar" type="button">Copiar</button></div>
  </div>
</aside>
<nav class="mx-consola" aria-label="Navegación entre mundos">
  <button class="mx-ant" type="button" aria-label="Mundo anterior">← <span class="mx-solo-escritorio">Anterior</span></button>
  <form class="mx-ir">
    <label for="mx-semilla" class="mx-solo-escritorio mx-etq">Semilla</label>
    <input id="mx-semilla" name="semilla" autocomplete="off" spellcheck="false" aria-label="Semilla del mundo">
    <button type="submit">Ir</button>
  </form>
  <button class="mx-sig mx-principal" type="button" aria-label="Mundo siguiente"><span class="mx-solo-escritorio">Siguiente</span> →</button>
  <span class="mx-sep"></span>
  <button class="mx-azar" type="button">Al azar</button>
  <select id="mx-filtro" aria-label="Qué mundos mostrar"></select>
  <button class="mx-cat-abrir" type="button">Catálogo</button>
  <span class="mx-sep"></span>
  <div class="mx-luz mx-solo-escritorio">
    <label for="mx-hora" class="mx-etq">Hora</label>
    <input id="mx-hora" type="range" min="0" max="360" value="0" aria-label="Posición de la estrella">
    <div class="mx-estrellas" role="group" aria-label="Color de la estrella"></div>
  </div>
  <span class="mx-atajo mx-solo-escritorio">← → · R</span>
</nav>
<section class="mx-catalogo" hidden aria-label="Catálogo de tipos de mundo">
  <div class="mx-cat-dentro">
    <header>
      <div>
        <h2>Catálogo de mundos exóticos</h2>
        <p><span class="mx-cat-n">42</span> formas de que un planeta no se parezca a ningún otro. Elige un tipo para recorrer sus semillas, o vuelve a «Todos los mundos» para que decida el azar.</p>
      </div>
      <button class="mx-cat-cerrar" type="button">Cerrar</button>
    </header>
    <div class="mx-cat-familias"></div>
  </div>
</section>
<div class="mx-aviso" hidden></div>`;
}

const CSS = `
/* Layout: el mundo ocupa toda la pantalla como la vista desde el puente; la ficha de exploración flota a la derecha
   (hoja inferior en móvil) y la consola de navegación queda abajo. Un solo mundo visual oscuro, a propósito. */
.mx-visor {
  --mx-void: #07060d;
  --mx-panel: rgba(16, 12, 30, 0.74);
  --mx-panel-solid: #120e22;
  --mx-ink: #ece8ff;
  --mx-lore: #ddd6fb;
  --mx-muted: #a39bc9;
  --mx-faint: #7d75a6;
  --mx-accent: #c9a8ff;
  --mx-data: #8fe8d4;
  --mx-hair: rgba(201, 168, 255, 0.18);
  --mx-hair-strong: rgba(201, 168, 255, 0.36);
  --mx-display: "Instrument Serif", "Iowan Old Style", Georgia, serif;
  --mx-ui: "Sora", "Segoe UI", system-ui, sans-serif;
  --mx-mono: "IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, monospace;
  position: fixed; inset: 0; overflow: hidden;
  background: var(--mx-void); color: var(--mx-ink);
  font-family: var(--mx-ui); font-size: 0.9rem; line-height: 1.5;
  color-scheme: dark;
}
.mx-visor.mx-en-nave { z-index: 30; }
.mx-visor *, .mx-visor *::before, .mx-visor *::after { box-sizing: border-box; }
.mx-visor [hidden] { display: none !important; }
.mx-escena { position: absolute; inset: 0; display: block; width: 100%; height: 100%; touch-action: none; }
.mx-marca {
  position: absolute; top: calc(env(safe-area-inset-top, 0px) + 18px); left: max(18px, env(safe-area-inset-left, 0px));
  display: grid; gap: 2px; pointer-events: none;
}
.mx-marca b { font-family: var(--mx-display); font-weight: 400; font-style: italic; font-size: 1.35rem; letter-spacing: 0.01em; }
.mx-marca span { font-size: 0.78rem; color: var(--mx-muted); letter-spacing: 0.14em; text-transform: uppercase; }
.mx-volver {
  position: absolute; top: calc(env(safe-area-inset-top, 0px) + 16px); left: max(16px, env(safe-area-inset-left, 0px)); z-index: 2;
  background: var(--mx-panel) !important;
}
.mx-en-nave .mx-marca { top: calc(env(safe-area-inset-top, 0px) + 66px); }

.mx-ficha {
  position: absolute; top: calc(env(safe-area-inset-top, 0px) + 16px); right: max(16px, env(safe-area-inset-right, 0px));
  bottom: calc(env(safe-area-inset-bottom, 0px) + 96px); width: min(390px, 34vw);
  background: var(--mx-panel); -webkit-backdrop-filter: blur(14px) saturate(1.2); backdrop-filter: blur(14px) saturate(1.2);
  border: 1px solid var(--mx-hair); border-radius: 14px; display: flex; flex-direction: column; min-width: 0;
}
.mx-ficha-cabeza { padding: 20px 22px 14px; border-bottom: 1px solid var(--mx-hair); display: grid; gap: 6px; }
.mx-ojal { font-size: 0.74rem; letter-spacing: 0.14em; text-transform: uppercase; color: var(--mx-accent); }
.mx-nombre {
  margin: 0; font-family: var(--mx-display); font-weight: 400; font-size: clamp(2.1rem, 3.4vw, 3rem); line-height: 1.02;
  text-wrap: balance; overflow-wrap: anywhere;
}
.mx-designacion { font-family: var(--mx-mono); font-size: 0.78rem; color: var(--mx-muted); display: flex; flex-wrap: wrap; gap: 4px 14px; }
.mx-variante { font-family: var(--mx-display); font-style: italic; font-size: 1.15rem; color: var(--mx-data); }
.mx-variante:empty { display: none; }
.mx-ficha-cuerpo { overflow-y: auto; padding: 16px 22px 22px; display: grid; gap: 18px; align-content: start; overscroll-behavior: contain; }
.mx-ficha-cuerpo::-webkit-scrollbar { width: 6px; }
.mx-ficha-cuerpo::-webkit-scrollbar-thumb { background: var(--mx-hair-strong); border-radius: 3px; }
.mx-datos { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 16px; margin: 0; }
.mx-datos div { display: grid; gap: 1px; min-width: 0; align-content: start; }
.mx-datos dt { font-size: 0.72rem; color: var(--mx-faint); letter-spacing: 0.08em; text-transform: uppercase; }
.mx-datos dd { margin: 0; font-family: var(--mx-mono); font-size: 0.86rem; color: var(--mx-ink); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.mx-datos .mx-ancho { grid-column: 1 / -1; }
.mx-barra { height: 4px; background: var(--mx-hair); border-radius: 2px; overflow: hidden; margin-top: 5px; }
.mx-barra i { display: block; height: 100%; background: var(--mx-data); }
.mx-bloque { display: grid; gap: 6px; }
.mx-bloque h2 { margin: 0; font-size: 0.72rem; font-weight: 500; color: var(--mx-faint); letter-spacing: 0.12em; text-transform: uppercase; }
.mx-bloque p { margin: 0; }
.mx-tenue { color: var(--mx-muted); }
.mx-civ-fila { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.mx-pips { display: inline-flex; gap: 3px; }
.mx-pips i { width: 16px; height: 6px; border-radius: 1px; background: var(--mx-hair); }
.mx-pips i.on { background: var(--mx-accent); }
.mx-civ { font-weight: 500; }
.mx-lunas { display: flex; flex-wrap: wrap; gap: 6px; }
.mx-lunas span { font-size: 0.76rem; border: 1px solid var(--mx-hair); border-radius: 999px; padding: 2px 9px; color: var(--mx-muted); }
.mx-lunas span b { color: var(--mx-ink); font-weight: 500; }
.mx-sup-paleta { display: flex; gap: 0; height: 10px; border-radius: 3px; overflow: hidden; max-width: 220px; }
.mx-sup-paleta i { flex: 1; }
.mx-lore p { font-family: var(--mx-display); font-size: 1.12rem; line-height: 1.45; color: var(--mx-lore); }
.mx-lore p + p { margin-top: 8px; }
.mx-semilla { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-family: var(--mx-mono); font-size: 0.78rem; color: var(--mx-muted); }
.mx-semilla code { color: var(--mx-data); font-family: inherit; user-select: all; overflow-wrap: anywhere; }

.mx-consola {
  position: absolute; left: 0; right: 0; margin-inline: auto; width: max-content; bottom: calc(env(safe-area-inset-bottom, 0px) + 18px);
  display: flex; align-items: center; gap: 8px; flex-wrap: wrap; justify-content: center;
  background: var(--mx-panel); -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px);
  border: 1px solid var(--mx-hair); border-radius: 12px; padding: 8px; max-width: calc(100% - 32px);
}
.mx-ir { display: flex; gap: 6px; margin: 0; }
.mx-etq { align-self: center; color: var(--mx-muted); font-size: 0.78rem; }
.mx-visor button, .mx-visor select, .mx-visor input {
  font: inherit; color: var(--mx-ink); background: transparent; border: 1px solid var(--mx-hair); border-radius: 8px;
  min-height: 38px; padding: 0 12px; margin: 0;
}
.mx-visor button { cursor: pointer; display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
.mx-visor button:hover, .mx-visor select:hover { border-color: var(--mx-hair-strong); background-color: rgba(201, 168, 255, 0.06); }
.mx-visor button:focus-visible, .mx-visor select:focus-visible, .mx-visor input:focus-visible { outline: 2px solid var(--mx-accent); outline-offset: 2px; }
.mx-visor .mx-principal { background: rgba(201, 168, 255, 0.14); border-color: var(--mx-hair-strong); }
.mx-visor select { padding-right: 8px; max-width: 220px; }
.mx-visor option, .mx-visor optgroup { background: var(--mx-panel-solid); color: var(--mx-ink); }
#mx-semilla { width: 11ch; font-family: var(--mx-mono); text-align: center; }
.mx-sep { width: 1px; height: 26px; background: var(--mx-hair); }
.mx-luz { display: flex; align-items: center; gap: 6px; }
.mx-visor .mx-luz input[type=range] { width: 96px; padding: 0; border: 0; min-height: 0; accent-color: var(--mx-accent); }
.mx-estrellas { display: inline-flex; gap: 4px; }
.mx-visor .mx-estrellas button { width: 22px; height: 22px; min-height: 0; padding: 0; border-radius: 50%; border: 1px solid var(--mx-hair-strong); }
.mx-visor .mx-estrellas button[aria-pressed=true] { outline: 2px solid var(--mx-ink); outline-offset: 1px; }
.mx-atajo { font-family: var(--mx-mono); font-size: 0.7rem; color: var(--mx-faint); }

.mx-catalogo {
  position: absolute; inset: 0; background: rgba(7, 6, 13, 0.86); -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);
  overflow-y: auto; z-index: 5;
  padding-block: calc(env(safe-area-inset-top, 0px) + 28px) calc(env(safe-area-inset-bottom, 0px) + 40px);
  padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px));
}
.mx-cat-dentro { max-width: 1080px; margin: 0 auto; display: grid; gap: 28px; }
.mx-cat-dentro header { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; flex-wrap: wrap; }
.mx-cat-dentro header h2 { margin: 0; font-family: var(--mx-display); font-weight: 400; font-size: clamp(2.1rem, 3.4vw, 3rem); line-height: 1.05; }
.mx-cat-dentro header p { margin: 4px 0 0; color: var(--mx-muted); max-width: 60ch; }
.mx-cat-familias { display: grid; gap: 24px; }
.mx-familia h3 { margin: 0 0 10px; font-size: 0.74rem; font-weight: 500; letter-spacing: 0.14em; text-transform: uppercase; color: var(--mx-accent); }
.mx-tipos { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 8px; }
.mx-visor .mx-tipos button {
  display: grid; justify-items: start; align-content: start; gap: 3px; text-align: left; white-space: normal;
  padding: 12px 14px; min-height: 82px; border-radius: 10px; min-width: 0;
}
.mx-tipos button b { font-family: var(--mx-display); font-weight: 400; font-size: 1.3rem; line-height: 1.1; }
.mx-tipos button span { color: var(--mx-muted); font-size: 0.78rem; }
.mx-aviso {
  position: absolute; left: 50%; transform: translateX(-50%); top: calc(env(safe-area-inset-top, 0px) + 18px);
  background: var(--mx-panel-solid); border: 1px solid var(--mx-hair-strong); border-radius: 8px; padding: 6px 12px;
  font-size: 0.78rem; z-index: 6;
}
.mx-solo-movil { display: none !important; }
@media (max-width: 860px) {
  .mx-marca { display: none; }
  .mx-ficha {
    top: auto; left: max(16px, env(safe-area-inset-left, 0px)); right: max(16px, env(safe-area-inset-right, 0px));
    bottom: calc(env(safe-area-inset-bottom, 0px) + 12px); width: auto; max-height: 46%;
  }
  .mx-ficha.mx-plegada .mx-ficha-cuerpo { display: none; }
  .mx-ficha.mx-plegada { max-height: none; }
  .mx-ficha-cabeza { padding: 14px 16px 10px; }
  .mx-ficha-cuerpo { padding: 12px 16px 16px; }
  .mx-nombre { font-size: 1.9rem; }
  .mx-consola {
    top: calc(env(safe-area-inset-top, 0px) + 12px); bottom: auto; gap: 6px; padding: 6px;
    left: max(16px, env(safe-area-inset-left, 0px)); right: max(16px, env(safe-area-inset-right, 0px));
    margin-inline: 0; width: auto; max-width: none;
  }
  .mx-en-nave .mx-consola { top: calc(env(safe-area-inset-top, 0px) + 62px); }
  .mx-sep, .mx-atajo, .mx-solo-escritorio { display: none !important; }
  .mx-solo-movil { display: inline-flex !important; justify-self: start; }
  .mx-visor select { max-width: 150px; }
  #mx-semilla { width: 9ch; }
}
`;
