import { expect } from '@playwright/test';
import { embarcar, sinCandado } from '../fluidez/comun.mjs';
import { test } from '../lib/prueba3d';

/*
 * Dos piezas en el mismo sitio se pelean por salir, y al moverse parpadean. Hasta la nave 1.9.8 le pasaba al techo del hueco de las diez
 * puertas: la cara de abajo del marco de luz y la del tabique estaban a la misma altura.
 *
 * Se dibuja dos veces el mismo instante, la segunda con el orden de dibujo al revés. Si dos superficies coinciden, cambia la que gana.
 */
test.skip(() => process.platform === 'win32', 'Es cosa de medidas: lo mismo en todos los sistemas.');

interface Pieza {
  groupOrder: number;
  renderOrder: number;
  material: { id: number };
  z: number;
  id: number;
}
interface Nave {
  THREE: { WebGLRenderTarget: new (ancho: number, alto: number) => object };
  scene: object;
  camera: { clone: () => Nave['camera']; aspect: number; updateProjectionMatrix: () => void; updateMatrixWorld: (todo: boolean) => void; position: { set: (x: number, y: number, z: number) => void }; rotation: { set: (x: number, y: number, z: number, orden: string) => void } };
  layout: { doors: { between: string[]; x: number; z: number; width: number; depth: number }[] };
  visibilidad: { pausar: () => void; reanudar: () => void };
  teleport: (x: number, z: number, giro: number) => void;
  renderer: {
    setOpaqueSort: (orden: ((a: Pieza, b: Pieza) => number) | null) => void;
    setRenderTarget: (en: object | null) => void;
    render: (escena: object, camara: object) => void;
    readRenderTargetPixels: (de: object, x: number, y: number, ancho: number, alto: number, a: Uint8Array) => void;
  };
}

test('el techo del hueco de las puertas es de una sola pieza', async ({ page }) => {
  await page.addInitScript(sinCandado);
  await page.goto('/modulos/nave-unificada/index.html?intro=0');
  await embarcar(page);
  // Lejos de todas las puertas, que se cierren: por una abierta se ven las estrellas, que sí dependen del orden
  await page.evaluate(() => (window as unknown as { Malkevnia: Nave }).Malkevnia.teleport(48, 5, 0));
  await page.waitForTimeout(2_000);
  const puertas = await page.evaluate(() => {
    const { THREE, scene, camera, layout, visibilidad, renderer } = (window as unknown as { Malkevnia: Nave }).Malkevnia;
    const [ANCHO, ALTO, OJOS, ARRIBA] = [480, 270, 1.65, 0.35];
    const camara = camera.clone(), papel = new THREE.WebGLRenderTarget(ANCHO, ALTO);
    camara.aspect = ANCHO / ALTO;
    camara.updateProjectionMatrix();
    const orden = (a: Pieza, b: Pieza) => a.renderOrder - b.renderOrder || a.material.id - b.material.id || a.z - b.z || a.id - b.id;
    const alReves = (a: Pieza, b: Pieza) => a.renderOrder - b.renderOrder || orden(b, a);
    const dibujar = (como: typeof orden) => {
      const puntos = new Uint8Array(ANCHO * ALTO * 4);
      renderer.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || como(a, b));
      renderer.setRenderTarget(papel);
      renderer.render(scene, camara);
      renderer.readRenderTargetPixels(papel, 0, 0, ANCHO, ALTO, puntos);
      renderer.setRenderTarget(null);
      renderer.setOpaqueSort(null);
      return puntos;
    };
    visibilidad.pausar();
    // De cada puerta, mirando al techo del hueco desde un lado y desde el otro
    const lista = layout.doors.map(({ between, x, z, width, depth }) => {
      const cx = x + width / 2, cz = z + depth / 2;
      const lados = width > depth ? [[cx, z - 0.4, Math.PI], [cx, z + depth + 0.4, 0]] : [[x - 0.4, cz, -Math.PI / 2], [x + width + 0.4, cz, Math.PI / 2]];
      const distintos = lados.map(([a, b, giro]) => {
        camara.position.set(a, OJOS, b);
        camara.rotation.set(ARRIBA, giro + 0.02, 0, 'YXZ');
        camara.updateMatrixWorld(true);
        const uno = dibujar(orden), otro = dibujar(alReves);
        return uno.filter((v, i) => Math.abs(v - otro[i]) > 12).length;
      });
      return { puerta: between.join(' · '), distintos: Math.max(...distintos) };
    });
    visibilidad.reanudar();
    return lista;
  });
  expect(puertas).toHaveLength(10);
  expect(puertas.filter((p) => p.distintos > 60), 'puertas donde dos piezas se pelean por salir, y en cuántos puntos').toEqual([]);
});
