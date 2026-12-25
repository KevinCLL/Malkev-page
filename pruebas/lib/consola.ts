import type { Page } from '@playwright/test';

/** Las tres primeras funciones de la pila, con su fichero y su línea: el mensaje solo no dice de dónde sale. */
function dondeSalta(pila = ''): string {
  const pasos = pila.split('\n').filter((l) => /:\d+:\d+/.test(l)).slice(0, 3);
  return pasos.length ? `  [${pasos.map((l) => l.trim().replace(/https?:\/\/[^/]+/, '')).join(' < ')}]` : '';
}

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
  page.on('pageerror', (e) => apuntar(`Excepción sin capturar: ${e.message}${dondeSalta(e.stack)}`));
  return errores;
}

/** Las letras que la página ha llegado a cargar. Si una falla, el texto sale con la del sistema y no avisa nada. */
export const letrasCargadas = (page: Page): Promise<string[]> =>
  page.evaluate(async () => {
    await document.fonts.ready;
    return [...new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replaceAll('"', '')))].sort();
  });
