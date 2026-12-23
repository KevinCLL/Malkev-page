// Presupuesto de la portada. Lighthouse la abre tres veces como un móvil de
// gama media con 4G lento y se compara la mediana, para que una pasada mala
// del servidor de CI no tumbe el PR.
const puerto = process.env.PUERTO_WEB ?? '4321';
const KB = 1024;

/** @param {number} maxNumericValue */
const comoMucho = (maxNumericValue) => ['error', { maxNumericValue, aggregationMethod: 'median-run' }];
/** @param {number} minScore */
const nota = (minScore) => ['error', { minScore, aggregationMethod: 'median-run' }];

module.exports = {
  ci: {
    collect: {
      url: [`http://127.0.0.1:${puerto}/`],
      numberOfRuns: 3,
      startServerCommand: 'node lighthouse/servidor.mjs',
      startServerReadyPattern: 'Server listening',
      settings: { chromeFlags: '--headless=new --no-sandbox' },
    },
    assert: {
      assertions: {
        'categories:performance': nota(0.9),
        'categories:accessibility': nota(0.95),
        'categories:best-practices': nota(0.95),
        'categories:seo': nota(0.95),

        // Hasta aquí Google los considera buenos
        'largest-contentful-paint': comoMucho(2500),
        'cumulative-layout-shift': comoMucho(0.1),
        'total-blocking-time': comoMucho(200),

        // Lo que se descarga. La portada tiene que seguir siendo ligera: el 3D
        // se carga al entrar en la nave, no antes.
        'resource-summary:script:size': comoMucho(75 * KB),
        'resource-summary:font:size': comoMucho(150 * KB),
        'resource-summary:image:size': comoMucho(150 * KB),
        'resource-summary:total:size': comoMucho(350 * KB),
        'resource-summary:third-party:count': ['warn', { maxNumericValue: 6, aggregationMethod: 'median-run' }],
      },
    },
    upload: {
      target: 'filesystem',
      outputDir: './informe-lighthouse',
      reportFilenamePattern: 'portada-%%DATETIME%%.report.%%EXTENSION%%',
    },
  },
};
