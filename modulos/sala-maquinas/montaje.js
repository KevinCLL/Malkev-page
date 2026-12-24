// montaje.js · monta la sala de máquinas interactiva dentro de La Malkevnia (contrato de módulos v1.1).
// La capa unificada lo carga como extensión:  export default async function montar(M)
// También sirve en la nave sin capa: import('./modulos/sala-maquinas/montaje.js').then(m => m.default(window.Malkevnia))
import { init } from './sala-maquinas.js';

export default async function montar(M) {
  const API = globalThis.Malkevnia || M;
  const { THREE, renderer, scene, camera } = M;
  const sitio = M.rooms.maquinas;
  const PUERTA_Z = sitio.cz, PUERTA_X = sitio.x1;
  let ctx = null;

  // con el ratón capturado no hace falta soltarlo para girar una válvula: basta con que la nave deje de mover al capitán
  const suspender = () => { if (typeof M.setModal === 'function' && document.pointerLockElement) M.setModal(true); else ctx?.suspend(); };
  const reanudar = () => ctx?.resume();
  const audioNave = () => { try { return globalThis.AudioNave?.getAnalyser?.() || null; } catch { return null; } };

  // se construye entera antes de vaciar la sala: si algo falla, se queda el reactor provisional de la nave
  const grupo = new THREE.Group(); grupo.name = 'sala-maquinas-nave';
  const sala = init(null, sitio, {
    parent: grupo, renderer, camera,
    calidad: () => M.calidad?.() || 'alta',
    tactil: M.TOUCH ?? undefined,
    suspend: suspender, resume: reanudar,
    movil: { setEnabled: v => M.movil?.setEnabled?.(v) },
    audio: { context: () => M.audio?.context?.() || audioNave()?.context || null, bus: capa => M.audio?.bus?.(capa) || audioNave() },
    // solo se dibuja si se puede ver: dentro, o desde el eje del pasillo hacia la puerta de la sala
    visibleDesde: (x, z) => x < PUERTA_X + 26 && Math.abs(z - PUERTA_Z) < 3.4,
  });

  const montado = await M.registerModule('maquinas', {
    mount(c) {
      ctx = c;
      // compila los shaders antes de enseñar la sala, con el mismo destino que usa la nave (bloom o pantalla)
      try {
        const antes = renderer.getRenderTarget();
        renderer.setRenderTarget(M.composer?.readBuffer || null);
        renderer.compileAsync?.(grupo, camera, scene)?.catch?.(() => {});
        renderer.setRenderTarget(antes);
      } catch (e) { console.warn('sala-maquinas: precompilación', e); }
      c.group.add(grupo);
      for (const q of sala.colliders) c.addCollider(...q);
      for (const it of sala.interactions) c.addInteract(it);
      c.onFrame((t, dt) => sala.update(dt, c.player));
    },
    unmount() { sala.dispose(); },
  }, { replace: true });

  // la luz del reactor ocupa el sitio de la provisional en la lista que usa la capa de iluminación
  const nucleo = M.luces?.find?.(l => l.sala === 'maquinas' && l.tipo === 'nucleo');
  if (nucleo && sala.luz) nucleo.luz = sala.luz;

  // en pausa se congela la simulación; en el universo, el vuelo o una superficie la sala se calla
  const oir = (ev, fn) => { const h = e => fn(e.detail || {}); addEventListener('malkevnia:' + ev, h); return () => removeEventListener('malkevnia:' + ev, h); };
  const offs = [
    oir('pause', d => sala.pausar(!!d.paused)),
    oir('mode', d => sala.suspenderSonido(d.mode && d.mode !== 'nave')),
    // parada de emergencia: el zumbido de los motores se apaga en toda la nave y vuelve con el arranque
    sala.on('scram', () => (M.audio?.duck || globalThis.AudioNave?.duck)?.('motores', 0.15)),
    sala.on('reactivado', () => (M.audio?.duck || globalThis.AudioNave?.duck)?.('motores', 1)),
  ];

  // sitios útiles para otros módulos (el gato de la tripulación duerme sobre la placa térmica de la consola)
  API.puntos = { ...API.puntos, ...sala.puntos };
  API.reactor = sala;

  return {
    sala,
    dispose() { offs.forEach(f => f?.()); montado.unmount(); if (API.reactor === sala) delete API.reactor; },
  };
}
