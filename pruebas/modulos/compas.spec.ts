import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import { DIR_MODULOS } from '../lib/entorno';

/*
 * En una pantalla de 240 Hz o más la nave marca ella el paso: envuelve requestAnimationFrame y dibuja uno de cada dos o tres
 * (unificada/compas.js). El navegador de las pruebas va siempre a 60, así que aquí hay uno de mentira, con la pantalla que haga falta.
 */

interface Reloj {
  pedir: (alPintar: (t: number) => void) => number;
  cancelar: (numero: number) => void;
}

/** Como los de verdad: da números seguidos y, del que le mandan cancelar, solo mira los 32 bits de abajo. */
function navegador(hz: number) {
  const pendientes = new Map<number, (t: number) => void>();
  let numero = 0, t = 0;
  return {
    pedir(alPintar: (t: number) => void) { pendientes.set(++numero, alPintar); return numero; },
    cancelar(n: number) { pendientes.delete(n >>> 0); },
    /** Un refresco de la pantalla. */
    refrescar() {
      t += 1000 / hz;
      const ahora = [...pendientes.values()];
      pendientes.clear();
      for (const alPintar of ahora) alPintar(t);
      return t;
    },
  };
}

async function nave(hz: number) {
  const { acompasar } = (await import(pathToFileURL(join(DIR_MODULOS, 'nave-unificada/unificada/compas.js')).href)) as {
    acompasar: (pedir: Reloj['pedir'], cancelar: Reloj['cancelar'], tope: boolean) => Reloj;
  };
  const pantalla = navegador(hz);
  return { pantalla, reloj: acompasar(pantalla.pedir, pantalla.cancelar, true) };
}

for (const [hz, pasos] of [[60, 1], [144, 1], [240, 2], [360, 3]]) {
  test(`a ${hz} Hz dibuja ${pasos === 1 ? 'todos los pasos' : `uno de cada ${pasos}`}, siempre igual de seguidos`, async () => {
    const { pantalla, reloj } = await nave(hz), dibujados: number[] = [];
    const dibujar = (t: number) => { dibujados.push(t); reloj.pedir(dibujar); };
    reloj.pedir(dibujar);
    for (let i = 0; i < hz * 6; i++) pantalla.refrescar();
    const ultimos = dibujados.slice(-200), entreDos = ultimos.slice(1).map((t, i) => Math.round(((t - ultimos[i]) * hz) / 1000));
    expect([...new Set(entreDos)], 'refrescos entre un fotograma y el siguiente').toEqual([pasos]);
  });
}

test('cancelar un fotograma que ya se ha dibujado no le quita el suyo a nadie', async () => {
  const { pantalla, reloj } = await nave(360), pedidos: number[] = [];
  let ultimo = 0, ahora = 0;
  for (let i = 0; i < 5; i++) { // cinco cosas dibujándose a la vez
    const dibujar = (t: number) => { ultimo = t; pedidos.push(reloj.pedir(dibujar)); };
    pedidos.push(reloj.pedir(dibujar));
  }
  for (let i = 0; i < 360 * 60; i++) {
    ahora = pantalla.refrescar();
    // Lo que hace un panel al cerrarse con un clic: cancela lo último que pidió, aunque ya se haya dibujado
    while (pedidos.length > 20) reloj.cancelar(pedidos.shift()!);
  }
  expect(Math.round(ahora - ultimo), 'ms que lleva sin dibujar nada, tras un minuto').toBeLessThan(20);
});
