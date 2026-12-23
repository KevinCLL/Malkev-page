import type { Page } from '@playwright/test';

/**
 * Apunta los errores de la consola del navegador y las excepciones sin capturar de una página
 * (de todos sus marcos, iframes incluidos). Un recurso que no carga (404) también sale aquí
 * como "Failed to load resource", con su URL.
 */
export function vigilarConsola(page: Page, { ignorar = [] as RegExp[] } = {}): string[] {
  const errores: string[] = [];
  const apuntar = (texto: string) => {
    if (!ignorar.some((re) => re.test(texto))) errores.push(texto);
  };
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const donde = m.location().url;
    apuntar(`${m.text()}${donde ? `  [${donde}]` : ''}`);
  });
  page.on('pageerror', (e) => apuntar(`Excepción sin capturar: ${e.message}`));
  return errores;
}
