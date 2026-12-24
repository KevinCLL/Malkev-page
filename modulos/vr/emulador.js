/* =====================================================================
   La Malkevnia · Emulador de casco (para probar el modo VR sin gafas)
   ---------------------------------------------------------------------
   Usa IWER (Immersive Web Emulation Runtime, de Meta) desde cdn.jsdelivr.net:
   sustituye navigator.xr por un Meta Quest 3 simulado y lo maneja con
   ratón y teclado. Solo para pruebas: en un casco de verdad no hace falta.

   const emu = await activarEmulador({ distancia: () => vr.gazeDistance() });
   … vr.enter('xr') …          emu.dispose() al terminar
   ===================================================================== */
import * as THREE from 'three';

export const IWER_URL = 'https://cdn.jsdelivr.net/npm/iwer@2.6.0/build/iwer.module.min.js';

export const TECLAS = [
  ['Arrastrar con el ratón', 'Mirar alrededor'],
  ['Clic izquierdo', 'Gatillo: usar lo que apuntas (mantén para agarrar)'],
  ['Clic derecho', 'Agarre: coger y soltar'],
  ['W A S D', 'Stick izquierdo: andar'],
  ['Q · E', 'Stick derecho a los lados: girar'],
  ['Espacio', 'Stick derecho adelante: mantén para apuntar el salto y suelta'],
  ['F', 'Botón A: usar lo que tienes cerca, cerrar paneles'],
  ['R', 'Botón B: ajustes de confort'],
  ['Flechas', 'Dar pasos reales por la habitación'],
  ['H', 'Cambiar entre mandos y manos'],
  ['X', 'Con manos: mirarte la muñeca izquierda, como un reloj'],
  ['C', 'Sentarte o ponerte de pie de verdad'],
  ['T', 'Mostrar u ocultar esta ayuda'],
  ['Esc', 'Salir de la realidad virtual'],
];

export async function activarEmulador(op = {}) {
  const I = await import(/* @vite-ignore */ op.url || IWER_URL);
  const cfg = { quest3: I.metaQuest3, quest2: I.metaQuest2, pro: I.metaQuestPro }[op.dispositivo || 'quest3'] || I.metaQuest3;
  const dev = new I.XRDevice(cfg, { stereoEnabled: !!op.estereo });
  dev.installRuntime({ forceInstall: true });

  const st = { yaw: 0, pitch: 0, px: 0, py: 1.6, pz: 0, teclas: new Set(), gatillo: false, agarre: false, manos: false, reloj: false, sentado: false, ayuda: true, fijas: {}, arrastre: null };
  const qHead = new THREE.Quaternion(), qCtl = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ');
  const head = new THREE.Vector3(), off = new THREE.Vector3(), aim = new THREE.Vector3(), dirV = new THREE.Vector3(), m = new THREE.Matrix4();
  const activa = () => !!dev.activeSession;

  const oyentes = [];
  const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); oyentes.push(() => t.removeEventListener(ev, fn, o)); };
  const tecla = ev => ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'Space', 'KeyF', 'KeyR', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(ev.code);
  on(window, 'keydown', ev => {
    if (!activa()) return;
    if (tecla(ev)) { st.teclas.add(ev.code); ev.preventDefault(); ev.stopImmediatePropagation(); }
    if (ev.code === 'KeyH' && !ev.repeat) { st.manos = !st.manos; dev.primaryInputMode = st.manos ? 'hand' : 'controller'; ev.stopImmediatePropagation(); }
    if (ev.code === 'KeyX' && !ev.repeat) { st.reloj = !st.reloj; ev.stopImmediatePropagation(); }
    if (ev.code === 'KeyC' && !ev.repeat) { st.sentado = !st.sentado; ev.stopImmediatePropagation(); }
    if (ev.code === 'KeyT' && !ev.repeat) { st.ayuda = !st.ayuda; ayudaT = 0; ev.stopImmediatePropagation(); }
    if (ev.code === 'Escape') { dev.activeSession?.end(); ev.stopImmediatePropagation(); }
  }, true);
  on(window, 'keyup', ev => { st.teclas.delete(ev.code); }, true);
  on(window, 'blur', () => { st.teclas.clear(); st.gatillo = st.agarre = false; });
  on(window, 'contextmenu', ev => { if (activa()) ev.preventDefault(); }, true);
  on(window, 'pointerdown', ev => {
    if (!activa() || ev.target.closest?.('[data-emu-ui]')) return;
    st.arrastre = { x: ev.clientX, y: ev.clientY };
    if (ev.button === 0) st.gatillo = true;
    if (ev.button === 2) st.agarre = !st.agarre;
    ev.preventDefault();
  }, true);
  on(window, 'pointermove', ev => {
    const a = st.arrastre; if (!a || !activa()) return;
    st.yaw -= (ev.clientX - a.x) * 0.0042; st.pitch = THREE.MathUtils.clamp(st.pitch - (ev.clientY - a.y) * 0.0042, -1.3, 1.3);
    a.x = ev.clientX; a.y = ev.clientY;
  }, true);
  on(window, 'pointerup', ev => { st.arrastre = null; if (ev.button === 0) st.gatillo = false; }, true);

  // Muñeca izquierda respecto al rayo de la mano en la postura relajada de IWER: sirve para colocar el «reloj»
  const muneca = { q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0.9617, -0.1381, 0.2368), new THREE.Vector3(0.0005, 0.8649, 0.502), new THREE.Vector3(-0.2741, -0.4827, 0.8318))).normalize().invert(), t: new THREE.Vector3(-0.0491, 0.0021, 0.117) };
  // dedos hacia la derecha y dorso hacia la cara, en el espacio de la cabeza
  const relojQ = (() => { const z = new THREE.Vector3(-0.95, -0.12, 0.2).normalize(), y = new THREE.Vector3(0, 0.35, 0.94).addScaledVector(z, 0); y.addScaledVector(z, -y.dot(z)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z)); })();
  let raf = 0, sesionPrev = false, ayudaT = 0;
  const k = c => st.teclas.has(c) ? 1 : 0;
  function frame() {
    raf = requestAnimationFrame(frame);
    const a = activa();
    if (a && !sesionPrev) { st.yaw = 0; st.pitch = 0; st.px = 0; st.pz = 0; st.py = 1.6; st.sentado = false; st.reloj = false; ayudaT = 14; }
    sesionPrev = a;
    if (!a) return;
    // pasos reales por la habitación (flechas), relativos a la mirada
    const fx = -Math.sin(st.yaw), fz = -Math.cos(st.yaw), paso = 0.025;
    const av = k('ArrowUp') - k('ArrowDown'), la = k('ArrowRight') - k('ArrowLeft');
    st.px += (fx * av - fz * la) * paso; st.pz += (fz * av + fx * la) * paso;
    st.py += ((st.sentado ? 1.18 : 1.6) - st.py) * 0.12;
    e.set(st.pitch, st.yaw, 0); qHead.setFromEuler(e);
    head.set(st.px, st.py, st.pz);
    dev.position.set(head.x, head.y, head.z);
    dev.quaternion.set(qHead.x, qHead.y, qHead.z, qHead.w);
    // mandos / manos delante del cuerpo, apuntando a lo que hay en el centro de la vista
    // (op.distancia(origen, dir) lo calcula la página; si no, a 2,5 m)
    dirV.set(0, 0, -1).applyQuaternion(qHead);
    let dist = 2.5; try { dist = op.distancia?.(head, dirV) ?? 2.5; } catch { /* nada */ }
    aim.copy(head).addScaledVector(dirV, THREE.MathUtils.clamp(dist, 0.4, 30));
    for (const [lado, ox, oy, oz] of [['right', 0.17, -0.2, -0.32], ['left', -0.2, -0.24, -0.3]]) {
      const p = off.set(ox, oy, oz).applyQuaternion(qHead).add(head), fija = st.fijas[lado];
      if (fija) { p.copy(fija.p); qCtl.copy(fija.q); }                                          // pose exacta (pruebas)
      else if (lado === 'left' && st.manos && st.reloj) {                                        // mirar la hora
        qCtl.copy(qHead).multiply(relojQ).multiply(muneca.q);
        p.set(0.02, -0.05, -0.36).applyQuaternion(qHead).add(head).sub(dirV.copy(muneca.t).applyQuaternion(qCtl));
      } else if (lado === 'left') { e.set(st.pitch - 0.75, st.yaw - 0.05, 0); qCtl.setFromEuler(e); }   // en reposo, hacia el suelo
      else { m.lookAt(p, aim, THREE.Object3D.DEFAULT_UP); qCtl.setFromRotationMatrix(m); }
      for (const fuente of [dev.controllers[lado], dev.hands?.[lado]]) {
        if (!fuente) continue;
        fuente.position.set(p.x, p.y, p.z);
        fuente.quaternion.set(qCtl.x, qCtl.y, qCtl.z, qCtl.w);
      }
    }
    const R = dev.controllers.right, L = dev.controllers.left;
    if (!st.manos) {
      L?.updateAxes('thumbstick', k('KeyD') - k('KeyA'), k('KeyS') - k('KeyW'));
      R?.updateAxes('thumbstick', k('KeyE') - k('KeyQ'), st.teclas.has('Space') ? -1 : 0);
      R?.updateButtonValue('trigger', st.gatillo ? 1 : 0);
      R?.updateButtonValue('squeeze', st.agarre ? 1 : 0);
      R?.updateButtonValue('a-button', k('KeyF'));
      R?.updateButtonValue('b-button', k('KeyR'));
    } else {
      dev.hands?.right?.updatePinchValue(st.gatillo ? 1 : 0);
    }
  }
  raf = requestAnimationFrame(frame);

  // leyenda de teclas
  let leyenda = null;
  if (op.ayuda !== false) {
    leyenda = document.createElement('div');
    leyenda.dataset.emuUi = '';
    leyenda.hidden = true;
    leyenda.style.cssText = 'position:fixed;left:max(12px,env(safe-area-inset-left,0px));bottom:12px;z-index:1001;max-width:min(1080px,calc(100vw - 24px));background:rgba(18,12,36,.86);border:1px solid rgba(170,140,255,.35);border-radius:12px;padding:10px 12px;color:#e9e2ff;font:400 11.5px/1.55 "JetBrains Mono",ui-monospace,monospace;pointer-events:none;backdrop-filter:blur(6px)';
    leyenda.innerHTML = '<div style="font-weight:600;letter-spacing:.18em;color:#a99cd6">EMULADOR · META QUEST 3<span data-pie style="letter-spacing:0"> · <b style="color:#7fd6ff">T</b> teclas</span></div>' +
      '<div data-lista style="margin-top:6px;display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:1px 22px">' + TECLAS.map(([t, d]) => `<div><b style="color:#7fd6ff;font-weight:600">${t}</b> · ${d}</div>`).join('') + '</div>';
    document.body.appendChild(leyenda);
    const lista = leyenda.querySelector('[data-lista]'), pie = leyenda.querySelector('[data-pie]');
    const vis = () => {   // se pliega sola a los 14 s para no tapar la vista
      if (!leyenda) return; leyenda.hidden = !activa();
      if (activa() && ayudaT > 0 && (ayudaT -= 0.3) <= 0) st.ayuda = false;
      lista.style.display = st.ayuda ? 'grid' : 'none'; pie.hidden = st.ayuda;
    };
    const iv = setInterval(vis, 300); oyentes.push(() => clearInterval(iv));
  }

  return {
    dispositivo: dev, estado: st,
    get activa() { return activa(); },
    set estereo(v) { dev.stereoEnabled = !!v; },
    set manos(v) { st.manos = !!v; dev.primaryInputMode = st.manos ? 'hand' : 'controller'; },
    dispose() {
      cancelAnimationFrame(raf); for (const f of oyentes) f(); leyenda?.remove();
      try { dev.activeSession?.end(); } catch { /* nada */ }
      try { dev.uninstallRuntime(); } catch { /* nada */ }
    },
  };
}
