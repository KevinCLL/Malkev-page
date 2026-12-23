
/* STUBS TEMPORALES */
function crearCuevas() { return null; }
function crearFlora() { return null; }
function crearFauna() { return null; }
function crearParticulas() { return null; }
function crearBase() { return { grupo: new THREE.Group(), update() {}, dispose() {} }; }
function crearHUD() { return null; }
function crearAudio() { return null; }
function crearJugador({ campo, camera, opts }) {
  const st = { x: opts.debugX ?? 0, z: opts.debugZ ?? 0, yaw: opts.debugYaw ?? 0, pitch: opts.debugPitch ?? -0.05, alt: opts.debugAlt ?? 1.7 };
  return {
    update() { camera.position.set(st.x, campo.suelo(st.x, st.z) + st.alt, st.z); camera.rotation.set(st.pitch, st.yaw, 0); return { estado: null }; },
    empezar() { return 'a-pie'; }, dispose() {}, pausar() {}, volver() {},
    teletransportar(x, z, yaw) { st.x = x; st.z = z; if (yaw != null) st.yaw = yaw; },
    estadoPublico() { return st; }, st,
  };
}
