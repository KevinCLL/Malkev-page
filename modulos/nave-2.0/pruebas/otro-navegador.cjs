// otro-navegador.cjs · Las pruebas de la nave piden `chromium`; con esto por delante corren en otro navegador, sin tocarlas.
//   NAVEGADOR=webkit node -r ./otro-navegador.cjs humo/visita.cjs URL --preset bajo --gpu SwiftShader …
//   webkit (el motor de Safari) · firefox (en Linux, con CON_VENTANA=1 y dentro de xvfb-run) · chrome (el de la máquina: en Windows, con su Direct3D sin tarjeta)
const Modulo = require('module'), carga = Modulo._load, WIN = process.platform === 'win32', MAC = process.platform === 'darwin', N = process.env.NAVEGADOR || 'chromium', headless = !process.env.CON_VENTANA;
const SIN = ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];
Modulo._load = function (id, ...r) {
  const p = carga.call(this, id, ...r); if (id !== 'playwright' || N === 'chromium') return p;
  const launch = { webkit: () => p.webkit.launch({ headless }), chrome: () => p.chromium.launch({ channel: 'chrome', headless, args: MAC ? ['--use-angle=metal', '--enable-gpu', ...SIN.slice(1)] : [`--use-angle=${WIN ? 'd3d11-warp' : 'swiftshader'}`, ...SIN] }),
    firefox: () => p.firefox.launch({ headless, firefoxUserPrefs: { 'webgl.force-enabled': true, 'media.autoplay.default': 0, ...(WIN && { 'webgl.angle.force-warp': true }) } }) }[N];
  // el móvil de las pruebas es un Android con Chrome: en el motor de Safari tiene que ser un iPhone
  const devices = N === 'webkit' ? { ...p.devices, 'Pixel 7': p.devices['iPhone 15'] || p.devices['iPhone 14'] } : p.devices;
  return new Proxy(p, { get: (o, k) => k === 'chromium' ? { launch } : k === 'devices' ? devices : o[k] });
};
