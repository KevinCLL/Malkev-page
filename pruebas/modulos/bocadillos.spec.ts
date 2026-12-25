import { expect } from '@playwright/test';
import { embarcar, sinCandado } from '../fluidez/comun.mjs';
import { test } from '../lib/prueba3d';

/*
 * A los cinco tripulantes se los puede atravesar mientras hablan. Su bocadillo es un panel oscuro en 3D, y hasta la nave 1.9.8 crecía en los
 * últimos centímetros hasta tapar la pantalla: un cuadro casi negro durante unos fotogramas.
 */
test.skip(() => process.platform === 'win32', 'Es cosa de medidas: lo mismo en todos los sistemas.');

interface Punto { x: number; y: number; z: number; clone: () => Punto; applyMatrix4: (m: object) => Punto }
interface Pieza { isSprite?: boolean; visible: boolean; userData: { tripulacion?: boolean }; position: Punto; scale: Punto; getWorldPosition: (en: Punto) => Punto }
interface Nave {
  scene: { traverse: (a: (o: Pieza) => void) => void; updateMatrixWorld: () => void };
  camera: { fov: number; near: number; matrixWorldInverse: object; updateMatrixWorld: () => void };
  player: { x: number; z: number; yaw: number; pitch: number };
  tripulacion: { personajes: { id: string; nombre: string; x: number; z: number }[]; decir: (id: string, texto: string, op: { duracion: number }) => void };
  setRender: (pintar: () => void) => void;
  onFrame: (cada: () => void) => () => void;
}

test('al atravesar a quien habla, su bocadillo no tapa la pantalla', async ({ page }) => {
  await page.addInitScript(sinCandado);
  await page.goto('/modulos/nave-unificada/index.html?intro=0');
  await embarcar(page);
  await page.waitForFunction(() => (window as unknown as { Malkevnia: Nave }).Malkevnia.tripulacion);
  const crecen = await page.evaluate(async () => {
    const { scene, camera, player, tripulacion, setRender, onFrame } = (window as unknown as { Malkevnia: Nave }).Malkevnia;
    setRender(() => { scene.updateMatrixWorld(); camera.updateMatrixWorld(); }); // sin pintar va a 60 por segundo
    const fotograma = () => new Promise<void>((ya) => { const fuera = onFrame(() => queueMicrotask(() => { fuera(); ya(); })); });
    const bocadillos: Pieza[] = [];
    scene.traverse((o) => { if (o.isSprite && o.userData.tripulacion) bocadillos.push(o); });
    const lista: { quien: string; deLejos: number; elMayor: number; aMetros: number; mirando: number }[] = [];
    for (const q of tripulacion.personajes) {
      // De frente, de lado, y mirando hacia arriba y hacia abajo, que es como se mira a los robots
      for (const [lado, mirando] of [[0, 0], [0.12, 0], [0, 0.35], [0, -0.35], [0, -0.7]]) {
        const caso = { quien: q.nombre, deLejos: 0, elMayor: 0, aMetros: 0, mirando };
        const giro = Math.atan2(player.x - q.x, player.z - q.z);
        tripulacion.decir(q.id, 'Capitán, he revisado los filtros del aire dos veces y todo está como tiene que estar.', { duracion: 20 });
        for (let d = 1.6; d > -0.4; d -= 0.04) {
          player.x = q.x + Math.sin(giro) * d + Math.cos(giro) * lado;
          player.z = q.z + Math.cos(giro) * d - Math.sin(giro) * lado;
          player.yaw = giro;
          player.pitch = mirando;
          await fotograma();
          const suyo = bocadillos.find((b) => b.visible && Math.hypot(b.position.x - q.x, b.position.z - q.z) < 0.2);
          if (!suyo) continue;
          const fondo = -suyo.getWorldPosition(suyo.position.clone()).applyMatrix4(camera.matrixWorldInverse).z;
          if (fondo < camera.near) continue; // ya queda detrás
          const ancho = (suyo.scale.x * innerHeight) / 2 / Math.tan((camera.fov * Math.PI) / 360) / fondo;
          if (d > 1.4) caso.deLejos = Math.max(caso.deLejos, ancho);
          if (ancho > caso.elMayor) { caso.elMayor = ancho; caso.aMetros = d; }
        }
        lista.push(caso);
      }
    }
    return lista;
  });
  expect(crecen).toHaveLength(25);
  expect(crecen.filter((c) => !c.deLejos), 'casos en los que no se ha visto el bocadillo').toEqual([]);
  // Encoge un cuarto si no cabe entre los letreros de la pantalla, y al acercarse puede volver a su tamaño: un tercio más
  expect(crecen.filter((c) => c.elMayor > c.deLejos * 1.4), 'bocadillos que crecen al acercarse, con su ancho en píxeles').toEqual([]);
});
