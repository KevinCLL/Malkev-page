// ============================================================ the universe
/**
 * createUniverse({ canvas, container, onExit, intro, baseUrl, adaptive, onEvent })
 *  canvas    – <canvas> to render into (required). Sized from its own client box (ResizeObserver).
 *  container – element (position: relative/fixed) where the HUD is mounted; default canvas.parentElement.
 *  onExit    – if given, shows "Volver a la nave" and Esc calls it.
 *  intro     – show the title/loading screen with "Encender motores" (default: true when no onExit).
 *  baseUrl   – where planets/ and ship.js live (default: folder of this module).
 *  adaptive  – own adaptive resolution (default true); false if an external performance manager drives the renderer.
 *  quality   – where the adaptive quality starts: 'baja', 'media' or 'alta' (default: what worked last time on this device, else what the ship says).
 *  onEvent   – (type, detail) => {} for 'jump' and 'planet'.
 * See README.md for the returned API.
 */
export function createUniverse({ canvas, container, onExit, intro, baseUrl, adaptive = true, quality, onEvent } = {}) {
  if (!canvas) throw new Error('createUniverse: falta canvas');
  container = container || canvas.parentElement || document.body;
  const base = baseUrl ? new URL(baseUrl, location.href) : BASE;
  const withIntro = intro ?? !onExit;
  const REDUCED = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  // ---------- DOM
  ensureFonts();
  if (!document.querySelector('style[data-uv]')) { const st = document.createElement('style'); st.dataset.uv = '1'; st.textContent = CSS; document.head.appendChild(st); }
  const root = document.createElement('div');
  root.className = 'uv-root'; root.hidden = true;                 // shown by start()
  root.innerHTML = HUD_HTML(!!onExit, withIntro);
  if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
  container.appendChild(root);
  const el = Object.fromEntries([...root.querySelectorAll('[data-k]')].map((e) => [e.dataset.k, e]));
  // a canvas without CSS size takes its size from its own resolution and would grow on every resize: pin it to its container
  { const w = canvas.width; canvas.width = 17; if (canvas.clientWidth === 17) { canvas.style.width = '100%'; canvas.style.height = '100%'; canvas.style.display = 'block'; } canvas.width = w; }
  // events: u.on('planet'|'jump', fn), onEvent(type, detail) option, and DOM CustomEvent 'universo:<type>' on the container
  const listeners = { planet: new Set(), jump: new Set() };
  function emit(type, detail) {
    for (const fn of listeners[type] || []) { try { fn(detail); } catch (e) { console.error('universo listener', e); } }
    if (onEvent) { try { onEvent(type, detail); } catch (e) { console.error('universo onEvent', e); } }
    container.dispatchEvent(new CustomEvent('universo:' + type, { detail, bubbles: true }));
  }
  const starName = (s) => { const n = s.p.info?.estrella?.nombre; return n && n !== '—' ? n : null; };
  const nameOf = (s) => s.p?.info?.nombre || s.id;
  const describe = (s) => ({ id: s.id, name: nameOf(s), type: s.p.info?.tipo || '', system: starName(s) || nameOf(s) });

  // ---------- renderer
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: false, powerPreference: 'high-performance' });
  canvas.style.touchAction = 'none';
  const screenDPR = () => Math.min(window.devicePixelRatio || 1, 2);
  let DPR = screenDPR();
  renderer.setPixelRatio(DPR);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const size = () => ({ w: Math.max(1, canvas.clientWidth || container.clientWidth || innerWidth), h: Math.max(1, canvas.clientHeight || container.clientHeight || innerHeight) });
  let { w: W, h: H } = size();
  renderer.setSize(W, H, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, W / H, 0.5, 80000);
  const sunLight = new THREE.DirectionalLight(0xffffff, 3.0);
  // ambient: nebula light from one side, light thrown back by the nearest world from the other (its direction follows the world)
  const ambient = new THREE.HemisphereLight(0x7a6cff, 0x1a0b2a, 0.35);
  scene.add(sunLight, sunLight.target, ambient);
  // a dark point light keeps the seat warm: modules that join later (space weather) bring one, and a different number of lights would recompile every lit material
  const spareLight = new THREE.PointLight(0xffffff, 0, 1); let kids = -1;
  scene.add(spareLight);
  const seatLights = () => { kids = scene.children.length; let n = 0; scene.traverse((o) => { if (o.isPointLight && o !== spareLight && !o.userData.uv) n++; }); spareLight.visible = !n; };

  const coarse = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
  const sky = buildSky({ starCount: 26000, dpr: DPR, renderer, bakeSize: coarse || Math.max(W, H) * DPR < 1100 ? 512 : 1024, halo: 0.12 });
  scene.add(sky.group);

  // ---------- hyperspace tunnel: streaks in a conformal (angle, log tan θ/2) map around the direction of travel
  const tunnelU = { uT: { value: 0 }, uI: { value: 0 }, uA: sky.u.uA, uB: sky.u.uB, uC: sky.u.uC };
  const tunnel = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: tunnelU, vertexShader: DIR_VERT,
    fragmentShader: `varying vec3 vDir; uniform float uT, uI; uniform vec3 uA, uB, uC;
      float h1(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7)))*43758.5453); }
      float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0 - 2.0*f); vec2 e = vec2(0.0, 1.0);
        return mix(mix(mix(h1(i), h1(i+e.yxx), f.x), mix(h1(i+e.xyx), h1(i+e.yyx), f.x), f.y), mix(mix(h1(i+e.xxy), h1(i+e.yxy), f.x), mix(h1(i+e.xyy), h1(i+e.yyy), f.x), f.y), f.z); }
      void main(){
        vec3 d = normalize(vDir); float ct = clamp(-d.z, -0.99999, 0.99999);          // 1 = straight ahead
        float u = 0.5*log((1.0 - ct)/(1.0 + ct)); vec2 a = d.xy/max(length(d.xy), 1e-5);
        float n1 = vn(vec3(a*3.0, u*0.9 - uT*0.55)), n2 = vn(vec3(a*13.0 + 31.0, u*0.8 - uT*1.1)), n3 = vn(vec3(a*41.0 + 97.0, u*0.9 - uT*1.9)), n4 = vn(vec3(a*105.0 + 11.0, u*1.1 - uT*2.8));
        float lanes = smoothstep(0.35, 0.9, n1);
        vec3 c = mix(uA*1.3, uB*1.3, n2)*lanes*lanes*(0.15 + 0.85*n2)*0.42;
        c += mix(uA*1.2, uC, n1)*pow(n2, 5.0)*0.9;
        c += mix(vec3(0.62, 0.74, 1.0), uB*1.4, n1*0.8)*(pow(n3, 10.0)*2.3 + pow(n4, 17.0)*7.0);
        c *= smoothstep(-3.4, -0.9, u);
        float th2 = 2.0*(1.0 - ct);                                                    // soft light at the far end
        c += mix(vec3(0.95, 0.9, 1.0), uB, 0.3)*(exp(-th2*160.0)*1.2 + exp(-th2*18.0)*0.12);
        gl_FragColor = vec4(c*uI*smoothstep(-0.35, 0.2, ct), 1.0); }`,
  }));
  tunnel.renderOrder = -6; tunnel.frustumCulled = false; tunnel.visible = false;
  scene.add(tunnel);

  // ---------- dust: soft camera-facing ribbons that wrap around the camera; motes at rest, light streaks in the warp
  const DUST = coarse ? 1100 : 2000, BOX = 600;
  const dustU = { uCam: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector3() }, uWarp: { value: 0 }, uPix: { value: 0.001 } };
  const dustGeo = new THREE.InstancedBufferGeometry();
  {
    dustGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); dustGeo.setIndex([0, 1, 2, 0, 2, 3]);
    const p = new Float32Array(DUST * 4); for (let i = 0; i < DUST; i++) p.set([Math.random() * BOX, Math.random() * BOX, Math.random() * BOX, Math.random()], i * 4);
    dustGeo.setAttribute('aP', new THREE.InstancedBufferAttribute(p, 4)); dustGeo.instanceCount = DUST;
  }
  const dust = new THREE.Mesh(dustGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: dustU,
    vertexShader: `attribute vec4 aP; uniform vec3 uCam, uVel; uniform float uWarp, uPix; varying float vA; varying float vR; varying vec2 vQ;
      void main(){ vec3 p = mod(aP.xyz - uCam, ${BOX.toFixed(1)}) - ${(BOX / 2).toFixed(1)};                 // relative to the camera: no precision loss far from the origin
        vec3 tail = uVel*(0.02 + 0.05*uWarp)*(0.5 + aP.w); float L = length(tail); if (L > 420.0) tail *= 420.0/L;
        float d = length(p);
        vA = (1.0 - smoothstep(60.0, ${(BOX / 2).toFixed(1)}, d))*smoothstep(6.0, 40.0, d); vR = aP.w; vQ = position.xy;
        vec3 a = (viewMatrix*vec4(p, 0.0)).xyz, b = (viewMatrix*vec4(p + tail, 0.0)).xyz, dir = normalize(b - a + vec3(1e-5, 0.0, 0.0));
        float w = uPix*d*(0.9 + 0.7*aP.w + 0.5*uWarp);
        gl_Position = projectionMatrix*vec4(mix(a - dir*w, b + dir*w, position.y) + normalize(cross(dir, a))*w*position.x, 1.0); }`,
    fragmentShader: `uniform float uWarp; varying float vA; varying float vR; varying vec2 vQ;
      void main(){ float s = 1.0 - vQ.x*vQ.x; s *= s; float e = smoothstep(0.0, 0.12, vQ.y)*(1.0 - smoothstep(0.35, 1.0, vQ.y)*uWarp);
        gl_FragColor = vec4(mix(vec3(0.78, 0.64, 1.0), vec3(0.6, 0.94, 1.0), vR)*vA*s*mix(1.0, e, min(1.0, uWarp*4.0))*(0.3 + uWarp*1.5), 1.0); }`,
  }));
  dust.frustumCulled = false;
  scene.add(dust);

  // ---------- post: scene (multisampled on low-density screens) → bloom → lens + tone mapping
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new GlowPass(0.42, 0.85);
  composer.addPass(bloom);
  const lens = new OutputPass(bloom);
  lens.uniforms.uAspect.value = W / H;
  composer.addPass(lens);

  // every frame starts from the same pair of buffers, whatever extra passes other modules insert (an odd number of swaps would alternate them)
  const draw = (dt) => { composer.readBuffer = composer.renderTarget2; composer.writeBuffer = composer.renderTarget1; composer.render(dt); };

  // image-based light for the ship's metals and clearcoat: soft lilac, cyan and rose sources over a violet dome
  let envRT = null;
  function buildEnv() {
    const pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene(), geo = new THREE.SphereGeometry(10, 32, 16);
    const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, vertexShader: DIR_VERT,
      fragmentShader: `varying vec3 vDir; float lobe(vec3 d, vec3 l, float k){ return pow(max(dot(d, normalize(l)), 0.0), k); }
        void main(){ vec3 d = normalize(vDir); vec3 c = mix(vec3(0.03, 0.012, 0.075), vec3(0.15, 0.10, 0.32), d.y*0.5 + 0.5);
          c += vec3(0.75, 0.62, 1.35)*lobe(d, vec3(-0.5, 0.65, 0.4), 16.0)*1.7 + vec3(0.2, 0.85, 1.05)*lobe(d, vec3(0.8, 0.1, -0.5), 24.0)*1.1 + vec3(1.0, 0.35, 0.65)*lobe(d, vec3(0.1, -0.7, 0.6), 20.0)*0.5;
          gl_FragColor = vec4(c, 1.0); }` });
    s.add(new THREE.Mesh(geo, mat));
    const old = envRT; envRT = pm.fromScene(s, 0.02); old?.dispose(); pm.dispose(); geo.dispose(); mat.dispose();
    shipApi?.object.traverse((o) => { if (o.material?.isMeshStandardMaterial) { o.material.envMap = envRT.texture; o.material.envMapIntensity = 0.75; } });
  }

  // ---------- route
  const ROUTE = ROUTE_DEF.map((d, i) => ({
    ...d,
    sunDir: new THREE.Vector3(...d.sun).normalize(),
    viewDir: new THREE.Vector3(...d.view).normalize(),
    pos: new THREE.Vector3(Math.sin(i * 1.35) * 4200, Math.cos(i * 0.9) * 900 - 300, -i * 5200),
    skyCols: d.sky.map((h) => new THREE.Color(h)), shineCol: new THREE.Color(d.shine), starCol: new THREE.Color(1, 1, 1),
    p: null, ctx: null,
  }));
  let stopList = [];
  const refreshStops = () => { stopList = ROUTE.filter((s) => s.p); };

  // ---------- controls
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.06;
  controls.autoRotate = true; controls.autoRotateSpeed = 0.22;
  controls.rotateSpeed = 0.5; controls.zoomSpeed = 0.7; controls.enablePan = false;
  controls.enabled = false;
  controls.addEventListener('start', () => { lastInteract = T; });

  // ---------- state
  let shipApi = null, shipShown = true;
  let loaded = false, introUp = withIntro, running = false, disposed = false;
  let current = -1, travel = null, pending = null, warp = 0, cruise = 0, tunnelI = 0, flash = 0;
  let T = 0, timeScale = 1, arrivedAt = 0, lastInteract = -999, lastInput = 0, autoPilot = false, audio = null, soundOn = false;
  let drift = 0, shiftX = 0, shiftY = 0, viewShift = 0, holeI = 1, warpShown = false, cardShown = false, warpTextAt = 0, audioAt = -1, learned = false;
  const clock = new THREE.Clock();
  const UP = new THREE.Vector3(0, 1, 0), tmpM = new THREE.Matrix4(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), tmpQ = new THREE.Quaternion();
  const tmpV = new THREE.Vector3(), tmpAhead = new THREE.Vector3(), eul = new THREE.Euler();
  const lookQ = (from, to, out = new THREE.Quaternion()) => { tmpM.lookAt(from, to, UP); return out.setFromRotationMatrix(tmpM); };
  const damp = (rate, dt) => 1 - Math.exp(-dt * rate);
  // trapezoid speed profile: returns [distance 0..1, speed 0..1 of the top speed]
  const RAMP = 0.26, VMAX = 1 / (1 - RAMP);
  const trap = (tau) => {
    if (tau < RAMP) return [VMAX * tau * tau / (2 * RAMP), tau / RAMP];
    if (tau < 1 - RAMP) return [VMAX * (RAMP / 2 + (tau - RAMP)), 1];
    const r = 1 - tau; return [1 - VMAX * r * r / (2 * RAMP), r / RAMP]; };
  const arrivalPos = (s) => s.pos.clone().addScaledVector(s.viewDir, s.p.viewDistance);

  // ---------- HUD helpers
  function buildRoute() {
    el.route.innerHTML = '';
    stopList.forEach((s, i) => {
      const b = document.createElement('button'); b.type = 'button';
      b.append(document.createElement('i'), Object.assign(document.createElement('span'), { textContent: nameOf(s) }));
      b.onclick = (e) => { setAuto(false); navigate(i); if (e.detail > 0) b.blur(); };
      el.route.appendChild(b);
    });
  }
  function markRoute() {
    const at = travel ? travel.i : current;
    [...el.route.children].forEach((b, k) => { b.classList.toggle('uv-on', k === at); b.classList.toggle('uv-next', k === pending); if (k === at) b.setAttribute('aria-current', 'location'); else b.removeAttribute('aria-current'); });
    if (travel) el.warpTo.textContent = 'Rumbo a ' + nameOf(travel.to) + (pending != null ? ' · luego ' + nameOf(stopList[pending]) : '');
  }
  function showCard(s) {
    const inf = s.p.info || {};
    el.tipo.textContent = inf.tipo || '';
    el.nombre.textContent = nameOf(s);
    el.desc.textContent = inf.descripcion || '';
    el.datos.innerHTML = '';
    (inf.datos || []).forEach(([k, v]) => { const dt = document.createElement('dt'); dt.textContent = k; const dd = document.createElement('dd'); dd.textContent = v; el.datos.append(dt, dd); });
    const n = starName(s); el.star.hidden = !n;
    if (n) { el.star.style.color = '#' + s.starCol.getHexString(); el.star.querySelector('span').textContent = 'Estrella: ' + n; }
    el.card.classList.remove('uv-hide'); cardShown = true;
    measureCard();
    el.coords.textContent = 'Diario de navegación · ' + s.ly.toLocaleString('es-ES') + ' años luz de casa';
  }
  const hideCard = () => { el.card.classList.add('uv-hide'); cardShown = false; };
  // where the world should sit so the info card never covers it (layout box, unaffected by the card's transform)
  function measureCard() {
    const c = el.card; if (!c.offsetWidth) { shiftX = shiftY = 0; return; }
    if (W >= H) { shiftX = -clamp((c.offsetLeft + c.offsetWidth) / 2, 0, W * 0.3); shiftY = 0; }        // landscape: centred in the free space right of the card
    else { shiftY = clamp(H / 2 - (64 + c.offsetTop) / 2, 0, H * 0.3); shiftX = 0; }                     // portrait: in the free space above it
  }
  function layout() {
    if (root.hidden) return;
    const c = root.classList;
    c.toggle('uv-phone', W < 720); c.toggle('uv-land', H < 520 && W >= H); c.toggle('uv-short', H < 760);
    c.remove('uv-compact', 'uv-hint-up');
    const compact = W < 720 || H < 520 || el.dock.scrollWidth > el.dock.clientWidth + 1;
    c.toggle('uv-compact', compact);
    root.style.setProperty('--uv-dock-h', el.dock.offsetHeight + 'px');
    if (!compact) c.toggle('uv-hint-up', el.dock.offsetLeft + el.dock.offsetWidth + 20 > el.hint.offsetLeft);
    measureCard();
  }

  // ---------- travel
  /** Absolute route position (wraps around). During a warp the order is queued and flown on arrival. */
  function navigate(i) {
    const n = stopList.length; if (!loaded || !n) return false;
    i = ((i % n) + n) % n;
    if (travel) { pending = i === travel.i ? null : i; markRoute(); return true; }
    if (i === current) return true;
    travelTo(i); return true;
  }
  function step1(dir) {
    const from = pending ?? (travel ? travel.i : current);
    navigate(from < 0 ? (dir > 0 ? 0 : stopList.length - 1) : from + dir);
  }
  function travelTo(i) {
    const to = stopList[i], from = stopList[current] || null;
    hideCard();
    controls.enabled = false;
    const S = camera.position.clone(), A = arrivalPos(to);
    const curve = planWarpPath(S, A, { pos: to.pos, viewDistance: to.p.viewDistance, viewDir: to.viewDir },
      from ? { pos: from.pos, viewDistance: from.p.viewDistance } : null);
    curve.updateArcLengths();
    travel = { to, from, i, A, curve, t: 0, turn: from ? 1.6 : 0.9, dur: from ? Math.min(10, 5.5 + curve.getLength() / 2800) : 7,
      q0: camera.quaternion.clone(), qStart: lookQ(S, curve.getPointAt(0.015)), ly: from ? Math.abs(to.ly - from.ly) : to.ly, entered: false, exited: false };
    to.p.object.visible = true;
    markRoute();
    audio?.setChord(to.chord);
    emit('jump', { from: from ? from.id : null, to: to.id });
  }
  function arrive(i) {
    const s = stopList[i];
    current = i; travel = null;
    controls.target.copy(s.pos);
    controls.minDistance = s.id === 'abismo' ? 420 : s.p.radius * 1.6;
    controls.maxDistance = s.p.viewDistance * 2.6;
    controls.enabled = running;
    controls.update(0);
    for (const o of stopList) o.p.object.visible = o === s;
    arrivedAt = T; lastInteract = Math.max(lastInteract, T - 3);
    emit('planet', describe(s));
    if (travel) return;                                   // a listener already ordered another jump
    const next = pending; pending = null;
    if (next != null && next !== current) travelTo(next);
    else { showCard(s); markRoute(); }
  }
  function jumpTo(i) { // instant, no warp
    const s = stopList[i];
    travel = null; pending = null; warp = tunnelI = flash = 0; shipInit = false; viewShift = 1;
    camera.position.copy(arrivalPos(s)); camera.lookAt(s.pos); lastCam.copy(camera.position);
    audio?.setChord(s.chord);
    arrive(i);
    settle = true;
  }

  // ---------- ship: held in camera space (only its orientation lags a little), so no speed can leave it behind
  const offTravel = new THREE.Vector3(0, -2.4, -19), offOrbit = new THREE.Vector3(), offWant = new THREE.Vector3();
  const followQ = new THREE.Quaternion(), lagQ = new THREE.Quaternion(), MAX_LAG = 0.19;
  let shipBlend = 1, shipInit = false, bank = 0;
  function updateShip(dt, t) {
    if (!shipApi) return;
    const o = shipApi.object, cruising = !!travel && travel.t > travel.turn;
    o.visible = shipShown;
    shipBlend += ((cruising ? 0 : 1) - shipBlend) * damp(1.5, dt);
    if (!shipInit) { followQ.copy(camera.quaternion); bank = 0; shipInit = true; }
    followQ.slerp(camera.quaternion, damp(cruising ? 5 : 3, dt));
    const lag = followQ.angleTo(camera.quaternion);
    if (lag > MAX_LAG) followQ.rotateTowards(camera.quaternion, lag - MAX_LAG);
    lagQ.copy(followQ).invert().multiply(camera.quaternion);              // turn still to be made, in the ship's own frame
    const sg = lagQ.w < 0 ? -2 : 2, yaw = lagQ.y * sg, pitch = lagQ.x * sg;
    bank += (clamp(yaw * 3.4, -0.65, 0.65) - bank) * damp(2.6, dt);       // leans into the turn
    if (introUp) offWant.set(W >= H ? 12 : 3.5, W >= H ? -7.5 : -17, -31); else offWant.set(W >= H ? 8.4 : 5.4, W >= H ? -5.1 : -4.2, -31);   // lower right, clear of the title or of the world
    offOrbit.lerp(offWant, offOrbit.z ? damp(1.8, dt) : 1);
    tmpV.copy(offTravel).lerp(offOrbit, shipBlend);
    tmpV.y += Math.sin(t * 0.7) * 0.35; tmpV.x += Math.sin(t * 0.43) * 0.4;
    o.position.copy(tmpV).applyQuaternion(followQ).add(camera.position);
    eul.set(Math.sin(t * 0.5) * 0.03 + pitch * 0.6, 0.42 * shipBlend + yaw * 0.8, Math.sin(t * 0.6) * 0.05 - 0.1 * shipBlend + bank);
    o.quaternion.copy(followQ).multiply(tmpQ.setFromEuler(eul));
    try { shipApi.update(dt, t, { speed: Math.max(0.06, cruise), boost: warp }); } catch (e) { console.error('ship', e); shipApi.update = () => {}; }
  }

  // ---------- adaptive quality: a ladder of steps (multisampling first, then resolution), judged over ~1 s windows. If a step down gains
  // nothing, not even at the bottom (30 Hz cap, CPU limit), it goes back and waits longer each time; if a step up costs too much, it remembers the ceiling for a while
  let pr = DPR, prMax = DPR, adaptiveOn = adaptive, fixedPR = false, lad = [], lv = 0;
  const ad = { n: 0, sum: 0, skip: 0, hitch: 0, trial: null, lock: 0, wait: 20, ceil: 0, ceilUntil: 0, good: 0 };
  function buildLadder() {
    const min = Math.min(prMax, Math.max(0.6, prMax * 0.42)); lad = [];
    if (prMax < 1.75 && renderer.capabilities.isWebGL2) lad.push([prMax, 4]);
    for (let p = prMax; p > min * 1.05; p *= 0.85) lad.push([p, 0]);
    lad.push([min, 0]);
  }
  function setPR(v) { pr = v; renderer.setPixelRatio(pr); composer.setPixelRatio(pr); ad.skip = 4; ad.n = ad.sum = 0; }
  function setLevel(i) {
    lv = clamp(i, 0, lad.length - 1); const [p, msaa] = lad[lv], rt = composer.renderTarget2;   // the scene always lands in renderTarget2: no pass swaps
    if (rt.samples !== msaa) { rt.samples = msaa; rt.dispose(); }
    setPR(p);
  }
  buildLadder();
  const MEMORY = 'malkevnia.universo.calidad';
  function firstLevel() {
    let want = null;
    try { const m = JSON.parse(localStorage.getItem(MEMORY)); if (m?.p > 0) want = m; } catch (e) { /* no storage here */ }
    if (quality || !want) { let q = quality; try { q = q || window.Malkevnia?.calidad?.(); } catch (e) { /* no ship around */ } want = q === 'baja' ? { p: Math.min(1, prMax * 0.75), m: 0 } : q === 'media' ? { p: Math.min(1.25, prMax), m: 0 } : null; }
    if (!want) return 0;
    const i = lad.findIndex(([p, m]) => p <= want.p * 1.02 && m <= want.m); return i < 0 ? lad.length - 1 : i;
  }
  const rememberLevel = () => { if (!adaptiveOn || !loaded || T < 25) return; const [p, m] = lad[Math.max(0, lv - 1)]; try { localStorage.setItem(MEMORY, JSON.stringify({ p, m })); } catch (e) { /* no storage here */ } };   // one step better than it ended: a slow moment must not mark the device for good
  setLevel(adaptive ? firstLevel() : 0);
  function adapt(raw) {
    if (!loaded || document.hidden || (raw > 0.25 && ++ad.hitch < 3)) { ad.n = ad.sum = 0; ad.skip = 3; return; }   // a lone hitch (tab switch, shader compile) says nothing
    if (raw <= 0.25) ad.hitch = 0;
    if (ad.skip > 0) { ad.skip--; return; }
    ad.n++; ad.sum += raw;
    if (ad.sum < 0.9 || (ad.n < 10 && ad.sum < 1.5)) return;
    const avg = ad.sum / ad.n, now = performance.now() / 1000, tr = ad.trial, floor = lad.length - 1;
    ad.n = ad.sum = 0; ad.trial = null;
    if (tr?.up && avg > 1 / 50 && avg > tr.avg * 1.08) { ad.ceil = tr.from; ad.ceilUntil = now + 45; setLevel(tr.from); return; }
    if (tr && !tr.up) {
      if (avg > tr.avg * 0.94) {
        if (lv < floor) { ad.ceil = lv + 1; ad.ceilUntil = now + 45; ad.trial = tr; setLevel(floor); return; }   // frame times move in whole refreshes: ask the lowest step before giving up
        ad.lock = now + ad.wait; ad.wait = Math.min(900, ad.wait * 4); ad.ceilUntil = 0; setLevel(tr.from); return;
      }
      ad.wait = 20;
    }
    if (avg > 1 / 44) {
      ad.good = 0;
      if (lv < floor && now > ad.lock) { ad.trial = { from: lv, avg }; setLevel(lv + (avg > 1 / 26 ? 2 : 1)); }
    } else if (avg > 1 / 55) ad.good = 0;
    else if (lv > (now < ad.ceilUntil ? ad.ceil : 0) && ++ad.good >= 2) { ad.good = 0; ad.trial = { from: lv, avg, up: true }; setLevel(lv - 1); }
  }

  // ---------- one simulation step
  const camVel = new THREE.Vector3(), lastCam = new THREE.Vector3();
  const lightDir = new THREE.Vector3(0, 0, 1), lightCol = new THREE.Color(1, 1, 1), shineA = new THREE.Color(), sA = new THREE.Color(), sB = new THREE.Color(), sC = new THREE.Color();
  const forward = new THREE.Vector3(), NEB = new THREE.Color(0x7a6cff), DARK = new THREE.Color(0x1a0b2a);
  let settle = false;                                     // true = apply smoothed values at once (after a teleport)
  // how much of the star's disc is visible from the camera: worlds eclipse it and its flare
  function sunVisibility() {
    let v = holeI;
    for (const s of stopList) if (s.p.object.visible && s.id !== 'abismo') {
      tmpV.copy(s.pos).sub(camera.position); const d = tmpV.length(), R = s.p.radius * 1.004; if (d <= R) return 0;
      const ang = Math.asin(R / d);
      v *= smoothstep(Math.acos(clamp(tmpV.dot(lightDir) / d, -1, 1)), ang - 0.012, ang + 0.012);
    }
    return v;
  }
  function step(dt) {
    T += dt;
    let mix = 1, a = null, b = null, inTunnel = 0;
    if (travel) {
      const tr = travel;
      tr.t += dt; a = tr.from || tr.to; b = tr.to;
      if (tr.t < tr.turn) {
        const k = tr.t / tr.turn, e = k * k * (3 - 2 * k);
        camera.quaternion.slerpQuaternions(tr.q0, tr.qStart, e);
        warp *= Math.exp(-dt * 4); cruise = Math.max(cruise * Math.exp(-dt * 2), e * 0.35); mix = 0;
      } else {
        const tau = Math.min(1, (tr.t - tr.turn) / tr.dur), [u, v] = trap(tau), calm = REDUCED ? 0.35 : 1;
        tr.curve.getPointAt(u, camera.position);
        if (u < 0.985) tr.curve.getPointAt(Math.min(1, u + 0.015), tmpAhead); else tmpAhead.copy(tr.A).add(tr.curve.getTangentAt(1, tmpV));
        lookQ(camera.position, tmpAhead, qA); tunnel.quaternion.copy(qA);
        lookQ(camera.position, tr.to.pos, qB);
        camera.quaternion.slerpQuaternions(qA, qB, smoothstep(u, 0.55, 0.97));
        warp = smoothstep(v, 0.25, 1.0) * calm;
        inTunnel = smoothstep(v, 0.72, 1.0) * calm;
        cruise = Math.max(0.35 * (1 - tau), v);
        mix = u;
        if (T > warpTextAt) {   // light-years left and speed in multiples of c (light-years per second of the trip × seconds in a year)
          warpTextAt = T + 0.09;
          const rem = (1 - u) * tr.ly, c = v * VMAX / tr.dur * tr.ly * 31.5576;
          el.warpS.textContent = rem.toLocaleString('es-ES', { minimumFractionDigits: rem < 100 ? 1 : 0, maximumFractionDigits: rem < 100 ? 1 : 0 }) + ' años luz · ' + c.toLocaleString('es-ES', { maximumFractionDigits: 0 }) + ' millones × c';
        }
        // entering and dropping out of hyperspace: a flash, a jolt and (with sound on) a deep thump
        if (!tr.entered && v > 0.9 && tau < 0.5) { tr.entered = true; flash = Math.max(flash, REDUCED ? 0.12 : 0.45); }
        if (!tr.exited && tau > 0.6 && v < 0.55) { tr.exited = true; flash = REDUCED ? 0.25 : 1; thump(); }
        const sh = REDUCED ? 0 : 0.0032 * warp + 0.006 * flash;
        if (sh > 1e-5) { eul.set(Math.sin(T * 37.1) * sh + Math.sin(T * 61.7) * sh * 0.5, Math.sin(T * 43.3) * sh, Math.sin(T * 29.9) * sh * 0.6); camera.quaternion.multiply(tmpQ.setFromEuler(eul)); }
        if (tau >= 1) arrive(tr.i);
      }
    } else {
      warp *= Math.exp(-dt * 4);
      cruise += ((current < 0 ? 0.22 : 0.06) - cruise) * damp(1.5, dt);
      if (current < 0 && !REDUCED) { const k = Math.max(0, 1 - drift / 1100) * 24 * dt; drift += k; camera.getWorldDirection(forward); camera.position.addScaledVector(forward, k); }   // under way even before the first jump
      if (controls.enabled) { controls.autoRotate = !REDUCED && T - lastInteract > 6; controls.update(dt); }
      if (autoPilot && loaded && !introUp && (current < 0 || T - arrivedAt > 22)) step1(1);
    }
    if (warp < 1e-4) warp = 0;
    tunnelI += (inTunnel - tunnelI) * damp(inTunnel > tunnelI ? 5 : 9, dt);
    tunnel.visible = tunnelI > 0.004;
    if (tunnel.visible) { tunnel.position.copy(camera.position); tunnelU.uI.value = tunnelI * 0.72; tunnelU.uT.value += dt * (0.5 + cruise); }
    if (scene.children.length !== kids) seatLights();
    const warpOn = travel ? warp > 0.25 * (REDUCED ? 0.35 : 1) : !loaded && !introUp;
    if (warpOn !== warpShown) { el.warp.classList.toggle('uv-on', warpOn); warpShown = warpOn; }
    const quick = settle ? 1 : 0; settle = false;

    // light, sky palette and exposure blend from one system to the next
    const sa = a || stopList[current] || ROUTE[0], sb = b || sa, m = smoothstep(mix, 0.3, 0.8);
    lightDir.copy(sa.sunDir).lerp(sb.sunDir, m).normalize();
    lightCol.copy(sa.starCol).lerp(sb.starCol, m);
    sunLight.color.copy(lightCol);
    sunLight.position.copy(camera.position).addScaledVector(lightDir, 1000); sunLight.target.position.copy(camera.position);
    holeI += (((m < 0.5 ? sa : sb).id === 'abismo' ? 0 : 1) - holeI) * Math.max(quick, damp(2, dt));
    sky.group.position.copy(camera.position);
    sky.setStar(lightDir, lightCol, holeI * (1 - tunnelI));
    sky.faceCamera(camera.quaternion);
    sky.setPalette(sA.copy(sa.skyCols[0]).lerp(sb.skyCols[0], m), sB.copy(sa.skyCols[1]).lerp(sb.skyCols[1], m), sC.copy(sa.skyCols[2]).lerp(sb.skyCols[2], m));
    sky.u.uTime.value = T; sky.u.uWarp.value = warp; sky.u.uDim.value = tunnelI;
    sky.u.uPx.value = renderer.getPixelRatio() * clamp(H / 900, 0.85, 1.6);

    // light thrown back by the world you are at: strong when close and seen on its day side, always for the ones that glow
    shineA.setRGB(0, 0, 0); ambient.position.copy(UP);
    const near = m < 0.5 ? sa : sb;
    if (near.p?.object.visible) {
      tmpV.copy(camera.position).sub(near.pos); const d = tmpV.length(); tmpV.divideScalar(d);
      const lit = Math.max(near.glow || 0, 0.5 + 0.5 * tmpV.dot(near.sunDir)), k = clamp(Math.pow(near.p.viewDistance / d, 2), 0, 3);
      shineA.copy(near.shineCol).multiplyScalar(2.6 * lit * k); ambient.position.copy(tmpV);
    }
    ambient.color.copy(NEB); ambient.groundColor.copy(DARK).add(shineA);

    camVel.copy(camera.position).sub(lastCam).divideScalar(Math.max(dt, 1e-4)); lastCam.copy(camera.position);
    if (camVel.lengthSq() > 4e8) camVel.setLength(20000);
    dustU.uCam.value.copy(camera.position);
    dustU.uVel.value.copy(camVel).multiplyScalar(warp > 0.02 ? 1 : 0.15);
    dustU.uWarp.value = warp;

    // framing: right of the card on wide screens, above it on narrow ones; wider vertical FOV in portrait so a world still fits
    viewShift += ((!travel && current >= 0 && cardShown ? 1 : 0) - viewShift) * Math.max(quick, damp(1.2, dt));
    const sx = shiftX * viewShift, sy = shiftY * viewShift, aspect = W / H;
    camera.fov = (aspect >= 1 ? 55 : Math.min(84, 2 * radToDeg(Math.atan(Math.tan(degToRad(27.5)) / aspect * 0.8)))) + warp * 22;
    if (Math.abs(sx) > 0.5 || Math.abs(sy) > 0.5) camera.setViewOffset(W, H, sx, sy, W, H);
    else if (camera.view?.enabled) camera.clearViewOffset();
    else camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    dustU.uPix.value = 2 * Math.tan(degToRad(camera.fov / 2)) / H;

    flash *= Math.exp(-dt * 3.2);
    const lu = lens.uniforms, sun = lu.uSun.value;
    let vis = (sunVisibility()) * (1 - warp);
    if (vis > 0.002) {
      camera.getWorldDirection(forward);
      if (forward.dot(lightDir) > 0.05) {
        tmpV.copy(lightDir).multiplyScalar(1000).add(camera.position).project(camera);
        vis *= 1 - smoothstep(Math.max(Math.abs(tmpV.x), Math.abs(tmpV.y)), 1.0, 1.4);
        sun.set(tmpV.x * 0.5 + 0.5, tmpV.y * 0.5 + 0.5, vis);
      } else vis = 0;
    }
    sun.z = vis; lu.uSunCol.value.copy(lightCol);
    lu.uWarp.value = warp; lu.uFlash.value = flash; lu.uTime.value = T;

    let ex = lerp(sa.exp ?? 1, sb.exp ?? 1, m) * (1 - 0.1 * vis);      // the iris closes a little when the star is in frame
    if (sb.id === 'abismo' && sb.p) ex *= lerp(0.72, 1, smoothstep(camera.position.distanceTo(sb.pos), 420, 1000));   // the disc fills the view up close
    renderer.toneMappingExposure += (ex - renderer.toneMappingExposure) * Math.max(quick, damp(2.5, dt));

    for (const s of stopList) if (s.p.object.visible) { try { s.p.update(dt, T, s.ctx); } catch (e) { console.error(s.id, e); s.p.update = () => {}; } }
    updateShip(dt, T);
    if (audio && soundOn && Math.abs(T - audioAt) > 0.1) {
      audioAt = T; const at = audio.ac.currentTime;
      audio.lp.frequency.setTargetAtTime(500 + warp * 2600, at, 0.3);
      audio.ng.gain.setTargetAtTime(0.04 + warp * 0.5, at, 0.3);
      audio.nf.frequency.setTargetAtTime(220 + warp * 1600, at, 0.3);
    }
    if (!learned && current >= 0 && !travel && T - arrivedAt > 14) { learned = true; root.classList.add('uv-learned'); }   // the hint has done its job
    const idle = autoPilot && T - lastInput > 7 && !introUp;             // cinema mode: on autopilot the controls fade until you move
    if (idle !== root.classList.contains('uv-idle')) root.classList.toggle('uv-idle', idle);
  }
  function frame() {
    if (!running) return;
    const raw = clock.getDelta();
    step(Math.min(raw, 0.05) * timeScale);
    draw(raw);
    if (adaptiveOn) adapt(raw);
  }

  function thump() {
    if (!audio || !soundOn || audio.ac.state !== 'running') return;
    const ac = audio.ac, t0 = ac.currentTime;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(150, t0); o.frequency.exponentialRampToValueAtTime(34, t0 + 1.1);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.55, t0 + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.4);
    o.connect(g); g.connect(audio.master); o.start(t0); o.stop(t0 + 1.5);
  }

  // ---------- input (only while running)
  function setAuto(on) { autoPilot = on; el.auto.setAttribute('aria-pressed', String(on)); if (on) { arrivedAt = T - 14; lastInput = T; } }
  function toggleSound() {
    if (!audio) { try { audio = startAudio(); } catch (e) { console.warn('universo: sin sonido', e); } if (!audio) return; soundOn = true; const s = travel ? travel.to : stopList[current]; if (s) audio.setChord(s.chord); }
    else soundOn = !soundOn;
    syncAudio();
    el.snd.setAttribute('aria-pressed', String(soundOn));
  }
  function syncAudio() { // browsers keep an AudioContext suspended until a gesture; hidden tabs and stopped engines stay silent
    if (!audio) return;
    const want = soundOn && running && !document.hidden;
    if (want && audio.ac.state === 'suspended') audio.ac.resume().catch(() => {}); else if (!want && audio.ac.state === 'running') audio.ac.suspend().catch(() => {});
  }
  const act = { next: () => step1(1), prev: () => { setAuto(false); step1(-1); }, auto: () => setAuto(!autoPilot),
    ship: () => { shipShown = !shipShown; el.ship.setAttribute('aria-pressed', String(shipShown)); }, snd: toggleSound,
    fs: () => { try { document.fullscreenElement ? document.exitFullscreen() : container.requestFullscreen().catch(() => {}); } catch (e) { /* not allowed here */ } },
    exit: () => onExit && onExit() };
  el.more.onclick = () => { el.more.setAttribute('aria-expanded', String(root.classList.toggle('uv-open'))); el.card.scrollTop = 0; measureCard(); };
  for (const k in act) if (el[k]) el[k].onclick = (e) => { act[k](); if (e.detail > 0) el[k].blur(); };   // after a mouse click the keyboard goes back to flying
  if (!document.fullscreenEnabled) el.fs.hidden = true;
  const KEYS = { ArrowRight: 'next', ArrowLeft: 'prev', ' ': 'auto', n: 'ship', m: 'snd', f: 'fs' };
  function onKey(e) {
    lastInput = T;
    const on = e.target && e.target.closest ? e.target : null;
    if (on && on.closest('input,textarea,select,[contenteditable]')) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if ((e.key === ' ' || e.key === 'Enter') && on && on.closest('button,a')) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (key === 'Escape') { if (onExit && !e.repeat) onExit(); return; }
    if (!(key in KEYS) && key !== 'h') return;
    e.preventDefault();
    if (e.repeat || !loaded || introUp) return;
    if (key === 'h') el.hud.classList.toggle('uv-off');
    else if (!el[KEYS[key]].hidden) act[KEYS[key]]();
  }
  const onPointer = () => { lastInput = T; };
  const onVisible = () => { clock.getDelta(); syncAudio(); };
  const onGesture = () => syncAudio();
  function resize() {
    const s = size(), d = screenDPR();
    if (d !== DPR) { DPR = prMax = d; buildLadder(); if (!fixedPR) setLevel(0); }   // zoom or another monitor
    if (s.w === W && s.h === H) return;
    W = s.w; H = s.h;
    camera.aspect = W / H;
    renderer.setSize(W, H, false); composer.setSize(W, H);
    lens.uniforms.uAspect.value = W / H; ad.skip = 4;
    layout();
  }
  const ro = new ResizeObserver(resize);
  document.fonts?.ready.then(() => { if (!disposed) layout(); });

  // the GPU can drop the context (driver reset, phone in the background): three restores its state, baked textures are ours to redo
  const onRestored = () => { try { sky.bake(renderer); buildEnv(); } catch (e) { console.warn('universo: contexto recuperado a medias', e); } };
  canvas.addEventListener('webglcontextrestored', onRestored);

  // ---------- loading, in two stages. `ready`: the view from deep space (ship, sky) can be drawn without a hitch. `complete`: the seven worlds too.
  // In between, an embedded universe already shows the ship under way while the navigation computer plots the course; orders wait for `complete`.
  camera.position.set(-2600, 700, 3800);
  camera.lookAt(ROUTE[0].pos);
  lastCam.copy(camera.position);
  if (!withIntro) { root.classList.add('uv-loading'); el.warpK.textContent = 'TRAZANDO RUMBO'; el.warpTo.textContent = 'Preparando el salto'; }
  const pause = (ms = 0) => new Promise((r) => setTimeout(r, ms));
  const say = (msg) => { if (el.status) el.status.textContent = msg; else el.warpS.textContent = msg; };
  // Starts compiling everything under `what` and resolves when it can be drawn without blocking. Shaders depend on the target they are drawn
  // into (tone mapping, colour space), so the composer's buffer is bound meanwhile.
  const whenCompiled = (what, ms = 20000) => new Promise((ok) => {
    let mats = null; seatLights();
    renderer.setRenderTarget(composer.renderTarget2);
    try { mats = renderer.compile(what, camera, scene); } catch (e) { console.warn('universo: compile', e); }
    renderer.setRenderTarget(null);
    const until = performance.now() + ms;
    (function look() {
      if (disposed || !mats || performance.now() > until) return ok();
      for (const m of mats) { const pr = renderer.properties.get(m).currentProgram; if (!pr || pr.isReady()) mats.delete(m); }
      if (mats.size) setTimeout(look, 12); else ok();
    })();
  });
  let readyOk; const ready = new Promise((r) => { readyOk = r; });
  const complete = (async () => {
    const total = 1 + ROUTE.length * 2; let done = 0;
    const tick = () => { done++; const w = (done / total * 100) + '%'; el.lbar.style.width = w; if (el.bar) el.bar.style.width = w; };
    const get = (path) => import(new URL(path, base).href).then((m) => m.default, (e) => { console.error(path, e); return null; });
    const files = { ship: get('ship.js') }; for (const s of ROUTE) files[s.id] = get('planets/' + s.id + '.js');
    say('Preparando la nave…');
    const makeShip = await files.ship; if (disposed) return;
    try { shipApi = makeShip(THREE); sane(shipApi.object).traverse((o) => { if (o.isLight) o.userData.uv = true; }); buildEnv(); scene.add(shipApi.object); } catch (e) { console.error('ship', e); }
    await whenCompiled(scene, 8000); if (disposed) return;
    if (!running) { step(0); draw(0); }                        // first frame behind the scenes: uploads the ship and compiles the post-processing
    tick(); readyOk();
    for (const s of ROUTE) {
      const make = await files[s.id]; await pause(); if (disposed) return;
      try {
        const p = make(THREE, { sunDir: s.sunDir.clone(), renderer });
        p.object.position.copy(s.pos); p.object.visible = false;
        scene.add(sane(p.object));
        s.starCol.set(p.info?.estrella?.color ?? 0xffffff);
        s.ctx = { camera, sunDir: s.sunDir, renderer, scene };
        s.p = p; refreshStops();
      } catch (e) { console.error(s.id, e); }
      tick();
    }
    // all the shaders compile at once in the driver's own threads; then each world is drawn once at postage-stamp size, which uploads its textures and geometry: no arrival stutters
    const jobs = stopList.map((s) => whenCompiled(s.p.object));
    const stamp = new THREE.WebGLRenderTarget(64, 36, { type: THREE.HalfFloatType, samples: composer.renderTarget2.samples }), cam = camera.clone();
    for (const [i, s] of stopList.entries()) {
      say(`Cartografiando ${nameOf(s)} · ${i + 1} de ${stopList.length}`);
      await jobs[i]; await pause(); if (disposed) break;
      cam.position.copy(arrivalPos(s)); cam.lookAt(s.pos); cam.updateMatrixWorld();
      s.p.object.visible = true;
      try { s.p.update(0.016, T, { ...s.ctx, camera: cam }); renderer.setRenderTarget(stamp); renderer.render(scene, cam); } catch (e) { console.error(s.id, e); }
      renderer.setRenderTarget(null);
      s.p.object.visible = false;
      tick();
    }
    stamp.dispose(); if (disposed) return;
    buildRoute(); loaded = true;
    say(stopList.length + ' mundos cartografiados. Todo listo, capitán.');
    root.classList.remove('uv-loading'); el.warpK.textContent = 'SALTO HIPERESPACIAL'; layout();
    if (el.go) {
      el.go.disabled = false;
      el.go.onclick = () => { if (!audio) toggleSound(); launch(); };
      if (running && (document.activeElement === document.body || !document.activeElement)) el.go.focus({ preventScroll: true });
    }
  })().catch((e) => console.error('universo', e)).finally(() => readyOk());
  function hideIntro() {
    introUp = false; lastInput = T;
    el.hud.classList.remove('uv-off');
    if (!el.intro || el.intro.classList.contains('uv-gone')) return;
    el.intro.classList.add('uv-gone'); setTimeout(() => { el.intro.hidden = true; }, 1300);
  }
  function launch() {
    hideIntro();
    if (current < 0 && !travel) navigate(0);
  }

  // ---------- public API
  const api = {
    ready, complete,
    start() {
      if (running || disposed) return;
      running = true; root.hidden = false; clock.getDelta();
      addEventListener('keydown', onKey);
      for (const t of ['pointermove', 'pointerdown', 'wheel']) container.addEventListener(t, onPointer, { passive: true });
      for (const t of ['pointerup', 'keyup']) addEventListener(t, onGesture);
      document.addEventListener('visibilitychange', onVisible);
      ro.observe(canvas); resize(); layout();
      controls.enabled = current >= 0 && !travel;
      syncAudio();
      renderer.setAnimationLoop(frame);
    },
    stop() {
      if (!running) return;
      rememberLevel();
      running = false;
      renderer.setAnimationLoop(null);
      removeEventListener('keydown', onKey);
      for (const t of ['pointermove', 'pointerdown', 'wheel']) container.removeEventListener(t, onPointer);
      for (const t of ['pointerup', 'keyup']) removeEventListener(t, onGesture);
      document.removeEventListener('visibilitychange', onVisible);
      ro.disconnect();
      controls.enabled = false;
      syncAudio();
      if (document.fullscreenElement && document.fullscreenElement === container) document.exitFullscreen().catch(() => {});
      root.hidden = true;
    },
    dispose() {
      if (disposed) return;
      api.stop(); disposed = true;
      controls.dispose();
      canvas.removeEventListener('webglcontextrestored', onRestored);
      audio?.ac.close().catch(() => {});
      const texs = new Set(), take = (v) => { if (v?.isTexture) texs.add(v); };
      scene.traverse((o) => {
        o.geometry?.dispose?.(); if (o.isInstancedMesh) o.dispose();
        for (const x of [].concat(o.material || [])) { Object.values(x).forEach(take); if (x.uniforms) Object.values(x.uniforms).forEach((n) => [].concat(n.value).forEach(take)); x.dispose(); }
      });
      texs.forEach((t) => t.dispose());
      try { shipApi?.object.userData.dispose?.(); } catch (e) { /* already gone */ }
      sky.dispose(); envRT?.dispose(); composer.passes.forEach((p) => p.dispose?.()); composer.dispose(); renderer.dispose(); renderer.forceContextLoss();
      root.remove();
    },
    /** Fly (warp) to a world by id ('izaro') or by its number in ROUTE_IDS. `{ instant: true }` teleports. Waits for loading; an order given during a warp is flown on arrival.
     *  Resolves true when the order is accepted, false if that world does not exist. */
    async goToPlanet(idOrIndex, { instant = false } = {}) {
      await complete; if (disposed) return false;
      const id = typeof idOrIndex === 'number' ? ROUTE_IDS[idOrIndex] : String(idOrIndex).toLowerCase(), i = stopList.findIndex((s) => s.id === id);
      if (i < 0) { console.warn('universo: mundo desconocido', idOrIndex); return false; }
      hideIntro();
      if (instant) jumpTo(i); else navigate(i);
      return true;
    },
    /** Starts the tour (same as pressing "Encender motores"). */
    async launch() { await complete; if (!disposed) launch(); },
    planets: () => stopList.map((s) => ({ id: s.id, nombre: s.p.info?.nombre, tipo: s.p.info?.tipo, info: s.p.info })),
    isRunning: () => running,
    /** For an external performance manager: { renderer, scene, camera, composer, bloom }. Pass adaptive:false to turn ours off. */
    renderContext: () => ({ renderer, scene, camera, composer, bloom }),
    /** Fixes the resolution (turns the adaptive one off); without a number, gives control back to it. */
    setPixelRatio(v) { fixedPR = v > 0; adaptiveOn = !fixedPR && adaptive; if (fixedPR) setPR(Math.min(v, 3)); else setLevel(0); },
    get scene() { return scene; },
    get camera() { return camera; },
    get renderer() { return renderer; },
    /** For modules that hang things on the flight (space weather…): the ship, the star of the system, the pass chain and whether a warp is on. */
    get ship() { return shipApi?.object ?? null; },
    get composer() { return composer; },
    get bloom() { return bloom; },
    sol: () => ({ direccion: lightDir, color: lightCol }),
    get enSalto() { return !!travel && travel.t > travel.turn; },
    /** Subscribe to 'planet' ({ id, name, type, system }, on arrival) or 'jump' ({ from, to }, when a warp starts). Returns an unsubscribe fn. */
    on(type, fn) { (listeners[type] || (listeners[type] = new Set())).add(fn); return () => listeners[type].delete(fn); },
    off(type, fn) { listeners[type]?.delete(fn); },
    get current() { return current; },
    // test hooks: deterministic stepping without the clock
    set _timeScale(v) { timeScale = +v || 1; },
    _step(dt = 1 / 60, paint = false) { step(dt); if (paint) draw(dt); },
    _state: () => ({ T, W, H, pr, current, pending, travel: travel && { i: travel.i, t: travel.t, turn: travel.turn, dur: travel.dur }, warp, cruise, tunnelI, viewShift, sun: lens.uniforms.uSun.value.toArray(), exposure: renderer.toneMappingExposure, ship: shipApi?.object, adaptive: { ...ad, lv, lad } }),
    _adapt: adapt, _controls: controls,
  };
  return api;
}
