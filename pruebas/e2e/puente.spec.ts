import { expect, test } from '@playwright/test';
import { letrasCargadas, vigilarConsola } from '../lib/consola';
import { ENTRADA_TESTIGO, FUENTE } from '../lib/entorno';
import { montajeEsperado, salas } from '../lib/salas';

// Salas que salen en el puente y en el menú (la consola es solo para el capitán).
const destinos = salas.filter((s) => !['puente', 'consola'].includes(s.slug));

test.describe('Puente de mando', () => {
  test('carga con una tarjeta por sala y sin errores en la consola', async ({ page }) => {
    const errores = vigilarConsola(page);
    const res = await page.goto('/');
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle('La Malkevnia');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Te damos la bienvenida a bordo');

    const panel = page.getByRole('region', { name: 'Salas de la nave' });
    await expect(panel.getByRole('link')).toHaveCount(destinos.length);
    for (const s of destinos) {
      const tarjeta = panel.locator(`a[href="${s.ruta}"]`);
      await expect(tarjeta, s.slug).toContainText(s.nombre);
      // "Operativa" si su módulo existe (o es la bitácora, que es Astro); si no, "En obras".
      const operativa = s.slug === 'bitacora' || montajeEsperado(s) !== null;
      await expect(tarjeta, s.slug).toContainText(operativa ? 'Operativa' : 'En obras');
    }

    const menu = page.getByRole('navigation', { name: 'Salas de la nave' });
    for (const s of destinos) await expect(menu.locator(`a[href="${s.ruta}"]`), s.slug).toHaveText(s.nombre);

    expect(errores).toEqual([]);
  });

  test('enseña las últimas entradas de la bitácora', async ({ page }) => {
    await page.goto('/');
    const ultimas = page.getByRole('region', { name: 'Últimas anotaciones' }).getByRole('listitem');
    await expect(ultimas).toHaveCount(3);
    // Si sale la entrada testigo, la web lee de PostgreSQL o del catálogo. No tiene por qué ser la primera: las
    // pruebas del panel publican las suyas a la vez.
    if (FUENTE !== 'json') await expect(ultimas.getByRole('link', { name: ENTRADA_TESTIGO.titulo })).toBeVisible();
  });

  test('las salas se abren desde sus tarjetas', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('region', { name: 'Salas de la nave' }).locator('a[href="/bitacora"]').click();
    await expect(page).toHaveURL(/\/bitacora$/);
    await expect(page).toHaveTitle('Bitácora del capitán · La Malkevnia');
  });

  test('la web trae sus letras y no pide nada a otros servidores', async ({ page, baseURL }) => {
    // Con las letras de Google, si su servidor no contestaba la página se quedaba en blanco medio minuto
    const fuera: string[] = [];
    page.on('request', (r) => {
      if (/^https?:/.test(r.url()) && !r.url().startsWith(baseURL!)) fuera.push(r.url());
    });
    for (const ruta of ['/', '/bitacora']) {
      await page.goto(ruta);
      expect(await letrasCargadas(page), ruta).toEqual(['Exo 2 Variable', 'JetBrains Mono Variable', 'Orbitron Variable']);
    }
    expect(fuera).toEqual([]);
  });

  test('en el móvil cabe a lo ancho', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(sobra, 'píxeles que se salen de la pantalla').toBeLessThanOrEqual(0);
  });

  test('en una pantalla muy ancha se ve entera sin bajar', async ({ page }) => {
    await page.setViewportSize({ width: 3440, height: 1305 });
    await page.goto('/');
    await expect(page.getByRole('region', { name: 'Salas de la nave' }).getByRole('link').last()).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('region', { name: 'Últimas anotaciones' }).getByRole('listitem').last()).toBeInViewport({ ratio: 1 });
  });

  test('la nave se adelanta sola a quien ya ha embarcado, y a los demás al posar el ratón', async ({ page, isMobile }) => {
    // Un ordenador normal y una nave de mentira: aquí solo importa cuándo se empieza a cargar.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'hardwareConcurrency', { value: 8 });
      Object.defineProperty(navigator, 'deviceMemory', { value: 8 });
    });
    await page.route('**/nave-unificada/**', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>La nave</title>' }));
    const nave = page.locator('#nave-viva iframe');
    const pases = (n?: string) => page.evaluate((x) => { if (x) localStorage.setItem('malkevnia.pases', x); return localStorage.getItem('malkevnia.pases'); }, n);
    const niAlRato = async () => {
      await page.waitForTimeout(1_500); // se decide en el primer rato libre, y como mucho al segundo
      await expect(nave).toHaveCount(0);
    };

    await page.goto('/');
    await niAlRato();
    if (isMobile) { // en un móvil, nunca: se carga al entrar
      await pases('2');
      await page.goto('/');
      return niAlRato();
    }
    await page.getByRole('region', { name: 'Salas de la nave' }).locator('a[href="/biblioteca"]').hover();
    await expect(nave).toHaveCount(1);

    await pases('2'); // lo que le queda a quien embarcó hace una portada
    for (const quedan of ['1', '0']) {
      await page.goto('/');
      await expect(nave).toHaveCount(1);
      await expect(page.locator('#nave-viva')).toBeHidden();
      expect(await pases()).toBe(quedan);
    }
    await page.goto('/'); // tres sin embarcar: solo viene a leer
    await niAlRato();
  });
});

test.describe('Servidor', () => {
  test('/api/salud dice qué hay detrás de la web', async ({ request }) => {
    const res = await request.get('/api/salud');
    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual({
      estado: 'ok',
      baseDeDatos: FUENTE === 'postgres' ? 'ok' : 'sin-configurar',
      catalogo: FUENTE === 'catalogo' ? 'ok' : 'sin-configurar',
    });
  });

  test('cabeceras de seguridad', async ({ request }) => {
    const h = (await request.get('/')).headers();
    expect(h['content-security-policy']).toContain("frame-ancestors 'self'");
    expect(h['x-content-type-options']).toBe('nosniff');
  });

  test('una ruta que no existe da la página 404', async ({ page }) => {
    const res = await page.goto('/sector-que-no-existe');
    expect(res?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sector sin cartografiar');
    await expect(page.getByRole('link', { name: 'Volver al puente', exact: true })).toHaveAttribute('href', '/');
  });

  test('el RSS de siempre sigue vivo', async ({ request }) => {
    const res = await request.get('/feed.xml');
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toContain('application/rss+xml');
    const xml = await res.text();
    expect(xml).toMatch(/<rss [^>]*version="2\.0"/);
    const items = xml.match(/<item>/g) ?? [];
    expect(items.length).toBeGreaterThan(0);
    expect(items.length).toBeLessThanOrEqual(30);
    if (FUENTE !== 'json') expect(xml).toContain(`/bitacora/${ENTRADA_TESTIGO.slug}</link>`);
  });

  test('el sitemap tiene todas las salas públicas y las entradas', async ({ request }) => {
    const res = await request.get('/sitemap.xml');
    expect(res.status()).toBe(200);
    const rutas = [...(await res.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
    for (const s of salas.filter((x) => x.slug !== 'consola')) expect(rutas, s.slug).toContain(s.ruta);
    expect(rutas).not.toContain('/consola');
    expect(rutas.filter((r) => r.startsWith('/bitacora/')).length).toBeGreaterThan(50);
  });
});
