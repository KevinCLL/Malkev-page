// montaje.js · monta la sala de máquinas interactiva dentro de La Malkevnia (contrato de módulos v1.3).
// La capa unificada lo carga como extensión:  export default async function montar(M)
// También sirve en la nave sin capa: import('./modulos/sala-maquinas/montaje.js').then(m => m.default(window.Malkevnia))
import { initPorPartes } from './sala-maquinas.js';

export default async function montar(M) {
  const API = globalThis.Malkevnia || M;
  const { THREE, renderer, scene, camera } = M;
  const sitio = M.rooms.maquinas;
  const PUERTA_Z = sitio.cz, PUERTA_X = sitio.x1;
  const luces = M.luces || [], nucleo = luces.find(l => l.sala === 'maquinas' && l.tipo === 'nucleo'), techo = luces.find(l => l.sala === 'maquinas' && l.tipo === 'techo');
  let ctx = null;

  // con el ratón capturado no hace falta soltarlo para girar una válvula: basta con que la nave deje de mover al capitán
  const suspender = () => { if (typeof M.setModal === 'function' && document.pointerLockElement) M.setModal(true); else ctx?.suspend(); };
  const reanudar = () => ctx?.resume();
  const audioNave = () => { try { return globalThis.AudioNave?.getAnalyser?.() || null; } catch { return null; } };

  // se construye entera antes de vaciar la sala: si algo falla, se queda el reactor provisional de la nave. Va en trozos de unos
  // milisegundos, para que la pantalla de carga no se pare mientras tanto
  const grupo = new THREE.Group(); grupo.name = 'sala-maquinas-nave';
  const sala = await initPorPartes(null, sitio, {
    parent: grupo, renderer, camera,
    calidad: () => M.calidad?.() || 'alta',
    tactil: M.TOUCH ?? undefined,
    suspend: suspender, resume: reanudar,
    movil: { setEnabled: v => M.movil?.setEnabled?.(v) },
    audio: { context: () => M.audio?.context?.() || audioNave()?.context || null, bus: capa => M.audio?.bus?.(capa) || audioNave() },
    // solo se dibuja si se puede ver: lo dice la capa (puertas abiertas) o, sin ella, el eje del pasillo hacia la puerta
    visibleDesde: (x, z) => (API.visibilidad?.fiable ? API.visibilidad.ve('maquinas') : x < PUERTA_X + 26 && Math.abs(z - PUERTA_Z) < 3.4),
    // M.atenuar deja aquí su multiplicador; quien recalcula la intensidad cada frame tiene que respetarlo
    intensidadLuz: () => nucleo?.factor ?? 1, intensidadSala: () => techo?.factor ?? 1,
  });

  // Las texturas y los niveles de detalle los calcula otro hilo y llegan después. Con el telón echado la sala entra ya en la nave y pide sus
  // sombreadores, que es lo que más tarda; si la nave se está viendo, espera a estar entera
  if (!M.adelanto) await sala.lista;
  const montado = await M.registerModule('maquinas', {
    mount(c) {
      ctx = c;
      // la capa compila los shaders de toda la nave durante la carga (M.preparada); sin ella, se hace aquí antes de enseñar
      // la sala y con el mismo destino que usa la nave (bloom o pantalla)
      if (!API.visibilidad) try {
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

  if (M.adelanto) { M.adelanto.alMontar('sala-maquinas'); await sala.lista; }

  // la luz del reactor ocupa el sitio de la provisional en la lista que usa la capa de iluminación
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
