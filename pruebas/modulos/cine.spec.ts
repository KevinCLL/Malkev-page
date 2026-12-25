import { expect as esperar } from '@playwright/test';
import { capturar, embarcar, esperarArranque, marcoDe, ponerSondas, vigilarFallos } from '../lib/humo';
import { test } from '../lib/prueba3d';
import { salas } from '../lib/salas';

/*
 * El cine como lo usa quien entra: se sienta, busca una película en la cartelera, la proyecta y se levanta. Se entra por la web y con
 * la escena pintándose, también en Windows. El título que se busca lleva letras que fuera de la cartelera hacen andar o abren la ayuda
 * y el diario: escritas en ella, solo buscan.
 */

interface Nave {
  Malkevnia: {
    modules: { cine: { mode: string; current: { title: string } } };
    teleport: (x: number, z: number, yaw: number) => void;
  };
  __nave: { player: { seated?: boolean }; interact: { x: number; z: number; label: string }[] };
}

const expect = esperar.configure({ timeout: 45_000 }); // recién embarcado, sin tarjeta gráfica, la nave tarda en contestar

test.beforeEach(({ page }) => ponerSondas(page));

test('desde la butaca se busca una película, se proyecta y se levanta uno', async ({ page }, info) => {
  const fallos = vigilarFallos(page);
  const sala = salas.find((s) => s.nave === 'sala=proyeccion')!;
  await page.goto(sala.ruta, { waitUntil: 'load' });
  const nave = await marcoDe(page);
  await esperarArranque(nave, fallos);
  await embarcar(page, nave, sala);
  const cine = () => nave.evaluate(() => {
    const { Malkevnia: M, __nave: N } = window as unknown as Nave;
    return { sentado: !!N.player.seated, proyecta: M.modules.cine.mode === 'proyeccion', pelicula: M.modules.cine.current.title };
  });

  await nave.evaluate(() => {
    const { Malkevnia: M, __nave: N } = window as unknown as Nave;
    const { x, z } = N.interact.find(({ label }) => label === 'Sentarse en una butaca')!;
    M.teleport(x, z, 0);
  });
  await expect(nave.locator('#prompt')).toContainText('Sentarse en una butaca');
  await page.keyboard.press('e');
  await expect.poll(cine, { message: 'no se sienta' }).toMatchObject({ sentado: true, proyecta: false });

  await page.keyboard.press('c');
  const cartelera = nave.getByRole('dialog', { name: 'Cartelera' });
  await expect(cartelera).toBeVisible();
  await page.keyboard.type('whiplash');
  await expect(cartelera.getByRole('searchbox')).toHaveValue('whiplash');
  const ficha = cartelera.getByRole('button', { name: /^Whiplash, 2014/ });
  await expect(ficha).toBeVisible();
  await capturar(page, nave, info);

  await page.keyboard.press('Enter'); // va a la primera que ha encontrado, que sale ya en la pantalla
  await expect(ficha).toHaveAttribute('aria-current', 'true');
  await page.keyboard.press('Enter'); // y la proyecta
  await expect(cartelera).toBeHidden();
  await expect.poll(cine, { message: 'no proyecta la elegida' }).toEqual({ sentado: true, proyecta: true, pelicula: 'Whiplash' });
  await page.waitForTimeout(1500); // lo que tarda la cámara en ir a la pantalla
  await capturar(page, nave, info);

  await page.keyboard.press('Escape');
  await expect.poll(cine, { message: 'no se levanta' }).toMatchObject({ sentado: false });
  for (const panel of ['#pause', '#panel']) await expect(nave.locator(panel), `se ha abierto ${panel}`).toBeHidden();
  await expect(page).toHaveURL(sala.ruta);
  expect([...fallos.peticiones, ...fallos.consola]).toEqual([]);
});
