import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, devices, type PlaywrightTestConfig } from '@playwright/test';
import {
  CAPITAN, CATALOGO, CATALOGO_DATABASE_URL, DATABASE_URL, DIR_CATALOGO, DIR_WEB, FUENTE, HAY_CATALOGO,
  PUERTO_CATALOGO, PUERTO_PROXY, PUERTO_WEB, SITIO, WEB,
} from './lib/entorno';

/*
 * Dos grupos de pruebas:
 *   e2e      la web de punta a punta: puente, cada sala, bitácora, redirecciones y consola del capitán.
 *   modulos  humo WebGL: cada módulo de web/modulos/ arranca en Chromium sin GPU (SwiftShader)
 *            sin errores en la consola.
 * Playwright arranca solo los servidores (web y, si hay base de datos, catálogo y proxy) con la build ya hecha.
 */

const CI = !!process.env.CI;
const WINDOWS = process.platform === 'win32';
/**
 * NAVEGADOR=firefox, webkit (el motor de Safari) o iphone: las pruebas en otro navegador. Sin nada, en Chromium.
 * El 3D necesita más: en Windows, Firefox pinta con WARP; en Linux, con ventana (CON_VENTANA=1 y xvfb-run); y WebKit solo tiene WebGL en un Mac.
 */
const OTRO = {
  firefox: { ...devices['Desktop Firefox'], headless: !process.env.CON_VENTANA, launchOptions: { firefoxUserPrefs: { 'webgl.force-enabled': true, ...(WINDOWS && { 'webgl.angle.force-warp': true }) } } },
  webkit: { ...devices['Desktop Safari'], deviceScaleFactor: 1 },
  iphone: { ...devices['iPhone 15'], deviceScaleFactor: 1 },
}[process.env.NAVEGADOR ?? ''];
const EN_PEQUENO = { viewport: { width: 960, height: 540 } };

if (!existsSync(join(DIR_WEB, 'dist', 'server', 'entry.mjs'))) {
  throw new Error('Falta la build de la web: ejecuta `npm ci && npm run build` en web/ antes de las pruebas.');
}
if (FUENTE === 'postgres' && !DATABASE_URL) {
  throw new Error('FUENTE=postgres necesita DATABASE_URL (una base de datos de usar y tirar). Usa FUENTE=json para probar sin ella.');
}
if (FUENTE === 'catalogo' && !HAY_CATALOGO) {
  throw new Error('FUENTE=catalogo necesita CATALOGO_DATABASE_URL y packages/catalogo.');
}

type Servidor = Extract<NonNullable<PlaywrightTestConfig['webServer']>, { command: string }>;
const comun = { reuseExistingServer: !CI, stdout: 'pipe', timeout: 120_000 } as const;
const servidores: Servidor[] = [];

if (HAY_CATALOGO) {
  if (!existsSync(join(DIR_CATALOGO, 'dist', 'index.html'))) {
    throw new Error('Falta la build del panel del catálogo: ejecuta `npm ci && npm run build` en packages/catalogo.');
  }
  servidores.push({
    ...comun,
    name: 'catálogo',
    // Como su Dockerfile (migraciones y servidor), con el seed en medio: los posts de _posts/ y la colección.
    command: 'node scripts/migrate.js && node scripts/seed.js && node server/index.js',
    cwd: DIR_CATALOGO,
    url: `${CATALOGO}/api/v1`,
    env: {
      DATABASE_URL: CATALOGO_DATABASE_URL,
      PORT: String(PUERTO_CATALOGO),
      ADMIN_USER: CAPITAN.usuario,
      ADMIN_PASSWORD: CAPITAN.clave,
      NODE_ENV: 'production',
    },
  });
}

servidores.push({
  ...comun,
  name: 'web',
  // Como el contenedor: migraciones (solo si hay DATABASE_URL), seed de la bitácora y servidor de Astro.
  command: FUENTE === 'postgres'
    ? 'node scripts/migrate.mjs && node scripts/seed.mjs && node dist/server/entry.mjs'
    : 'node dist/server/entry.mjs',
  cwd: DIR_WEB,
  url: `${WEB}/api/salud`,
  env: {
    HOST: '127.0.0.1',
    PORT: String(PUERTO_WEB),
    TZ: 'Europe/Madrid',
    NODE_ENV: 'production',
    DATABASE_URL: FUENTE === 'postgres' ? DATABASE_URL : '',
    CATALOGO_API_URL: FUENTE === 'catalogo' ? `${CATALOGO}/api/v1` : '',
  },
});

if (HAY_CATALOGO) {
  servidores.push({
    ...comun,
    name: 'proxy',
    command: `node lib/proxy.mjs ${PUERTO_PROXY} ${WEB} ${CATALOGO}`,
    cwd: import.meta.dirname,
    url: `${SITIO}/api/salud`,
  });
}

export default defineConfig({
  outputDir: 'resultados',
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  fullyParallel: true,
  reporter: CI
    ? [['github'], ['list'], ['html', { outputFolder: 'informe', open: 'never' }]]
    : [['list'], ['html', { outputFolder: 'informe', open: 'never' }]],
  globalSetup: './global-setup.ts',
  use: {
    baseURL: SITIO,
    locale: 'es-ES',
    timezoneId: 'Europe/Madrid',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'e2e',
      testDir: 'e2e',
      use: OTRO ?? devices['Desktop Chrome'],
    },
    {
      name: 'modulos',
      testDir: 'modulos',
      // SwiftShader ya usa todos los núcleos: de una en una. En el CI se reparten entre máquinas con --shard.
      workers: 1,
      timeout: 180_000,
      use: OTRO ? { ...OTRO, ...(OTRO.isMobile ? {} : EN_PEQUENO), trace: 'off', screenshot: 'only-on-failure' } : {
        ...devices['Desktop Chrome'],
        // Menos píxeles que pintar por software: una ventana pequeña y, como con el zoom del navegador al 50 %, a la mitad
        // de resolución. Si la página no da abasto, cada pregunta que le hace la prueba espera a que acabe un fotograma.
        // Sin traza ni captura automática: grabar una escena WebGL sin GPU cuesta más que la propia prueba (cada una
        // adjunta ya su captura al informe).
        ...EN_PEQUENO,
        deviceScaleFactor: 0.5,
        trace: 'off',
        screenshot: 'off',
        // WebGL por software, como en un servidor sin GPU: SwiftShader y, en Windows, WARP, que pasa por el mismo Direct3D
        // que las tarjetas de verdad.
        channel: WINDOWS ? 'chrome' : undefined,
        launchOptions: {
          args: [`--use-angle=${WINDOWS ? 'd3d11-warp' : 'swiftshader'}`, '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
        },
      },
    },
  ],
  webServer: servidores,
});
