# Universo 3D · La Malkevnia

Módulo ES autocontenido con el viaje por el universo: 7 mundos, la nave, salto por un túnel hiperespacial e interfaz en español.
Requiere three **0.160.0** importado como `three` y `three/addons/` (importmap de jsdelivr):

```html
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"}}</script>
```

Ficheros (mantener la estructura relativa; se cargan desde la carpeta de `universo.js`):
- `universo.js` — motor, interfaz, API
- `ship.js` — la nave La Malkevnia por fuera (`createShip(THREE)` → `{ object, length, update(dt,t,{speed}) }`). `createShipPorPartes(THREE)` devuelve una promesa de la
  misma nave, hecha en tandas de 8 ms para que la página no se pare; es la que usan este módulo y quien la monte detrás de una pantalla de carga
- `planets/*.js` — thalassa, verdalia, brasa, gelida, opalia, izaro, abismo (contrato en CONTRATO.md)
- `index.html` — la página independiente; `#izaro` en la dirección abre directamente en ese mundo

## API

```js
import { createUniverse, preload, createSkybox, ROUTE_IDS } from './universo-3d/universo.js';

preload();              // opcional: pide la nave y los siete mundos (solo los ficheros) en un rato tranquilo, antes de abrir nada

const u = createUniverse({
  canvas,               // <canvas> obligatorio; se dimensiona según su caja CSS (ResizeObserver propio). Sin CSS se fija al 100 % del container
  container,            // donde se monta la interfaz (por defecto canvas.parentElement); se pone position:relative si era static
  onExit: () => {...},  // si se pasa: botón «Volver a la nave», y Esc también lo llama
  intro: false,         // pantalla de título «Encender motores» (por defecto true solo si no hay onExit)
  first: 'izaro',       // opcional: el mundo al que se va a volar primero. Se prepara antes que los demás y el salto sale nada más abrir.
                        // Por defecto, el que diga la dirección (#izaro, #modo=universo&planeta=izaro…) o Thalassa
  baseUrl,              // opcional: carpeta de ship.js y planets/ (por defecto la del módulo)
  adaptive: true,       // calidad adaptativa propia; pon false si un gestor de rendimiento externo controla el renderer
  quality,              // opcional: 'baja' | 'media' | 'alta', escalón de calidad con el que empieza. Por defecto, el que funcionó la última vez
                        // en este equipo o, si no hay, lo que diga window.Malkevnia.calidad()
  onEvent,              // opcional: (tipo, detalle) => {} para 'jump' y 'planet'
});
await u.ready;          // la nave y el cielo se dibujan ya sin tirones y, casi siempre, el primer mundo está listo: es el momento de quitar
                        // el fundido a negro. Los otros mundos siguen preparándose por detrás, trozo a trozo y nunca en pleno vuelo
u.start();              // muestra la interfaz y arranca render, teclado y ajuste de tamaño (mejor después de ready: antes solo se ve el título)
await u.complete;       // opcional: los siete mundos listos. No hace falta esperarlo para volar
u.goToPlanet('izaro');  // salta a un mundo (id o número en ROUTE_IDS). Si aún no está listo, pasa delante de los demás y se ve «Trazando rumbo»
                        // hasta que lo esté; entonces el salto sale solo. { instant: true } teletransporta, también en cuanto se pueda.
                        // Si hay un salto en marcha, el destino queda en cola y se vuela al llegar.
                        // Promesa: true si se acepta la orden (o, con instant, al aparecer allí), false si ese mundo no existe
u.launch();             // empieza el recorrido desde el espacio profundo (como el botón de la intro)
u.stop();               // para el render, quita los oyentes globales, oculta la interfaz, calla el sonido y sale de su pantalla completa
u.dispose();            // libera la GPU, el contexto WebGL y el DOM. Para volver a abrirlo hace falta un <canvas> nuevo
u.planets();            // [{ id, nombre, tipo, info }]
u.current;              // posición del mundo actual en planets(), −1 en el espacio profundo
u.renderContext();      // { renderer, scene, camera, composer, bloom } para el módulo de rendimiento
u.setPixelRatio(1);     // fija la resolución y apaga la adaptativa; sin número, la devuelve
// Getters de solo lectura para colgar capas en vuelo (clima espacial…):
u.scene; u.camera; u.renderer; u.composer; u.bloom;
u.ship;                 // Object3D de la nave (proa en −Z, 12,4 u de largo) o null mientras carga
u.sol();                // { direccion, color } de la estrella del sistema, al día en cada frame
u.enSalto;              // true mientras vuela por el hiperespacio

// Eventos: al empezar un salto y al llegar a un mundo. on() devuelve la función para dejar de escuchar
const off = u.on('jump',   ({ from, to }) => {});                 // from = id o null (desde el espacio profundo)
u.on('planet', ({ id, name, type, system }) => {});               // system = nombre de su estrella (o del propio mundo si no tiene)
// también: opción onEvent y CustomEvent 'universo:jump' / 'universo:planet' en el container
```

Mientras está parado no escucha teclado ni ratón y no renderiza. Tiene su propio WebGLRenderer sobre el canvas: usa un canvas
distinto del de la nave y llama a `stop()` (y `dispose()`) al volver al puente; no conviene tener dos bucles de render a la vez.

Pases y luces de otros módulos:
- Un pase propio va justo antes del último, que se llama `OutputPass` como el de three (ahí la imagen sigue siendo HDR lineal):
  `composer.insertPass(pase, composer.passes.findIndex((p) => p.constructor.name === 'OutputPass'))`.
- La escena reserva sitio para **una** luz puntual ajena: al añadirla no se recompila ningún material de la nave.

Cómo carga (para que ni se congele la página ni haya tirones en vuelo):
- Todos los sombreadores se compilan antes de usarse, en los hilos del controlador gráfico, y cada pieza se dibuja una vez en una imagen de 64×36
  antes de que nadie la vea. Durante un salto no se prepara nada: como mucho, dentro del túnel se deja algún sombreador compilando.
- Con ocho procesadores o más, los de todos los mundos se lanzan en cuanto la primera imagen tiene los suyos; con menos, mundo a mundo.
- `performance.getEntriesByType('mark')` guarda cuándo pasa cada cosa: `universo:lanzado`, `destino`, `nave`, `compilado`, `cielo`, `primer dibujo` y `listo`.
- Quien añada materiales a la escena después de `ready` debe compilarlos con el destino puesto, porque aquí se pinta en el del posproceso:
  `renderer.setRenderTarget(u.composer.renderTarget2); renderer.compile(objeto, u.camera, u.scene); renderer.setRenderTarget(null);`

Comportamiento incorporado:
- **Calidad adaptativa**: escalera de niveles (primero quita el multimuestreo, luego baja la resolución hasta 0,6). Solo baja si sirve de algo,
  recupera en cuanto sobra margen y no insiste con pantallas limitadas a 30 Hz. Al salir recuerda el nivel del equipo (localStorage).
- **Rutas seguras**: `planWarpPath(S, A, to, from)` (exportada, pura) se aleja del mundo de salida y rodea el de llegada, sus anillos
  y el disco del agujero negro (probada con 5 600 rutas aleatorias).
- **Nave**: va sujeta a la cámara y solo su giro se retrasa un poco, así que ninguna velocidad la deja atrás. Se inclina en las curvas y
  recibe la luz del mundo que tiene cerca.
- **Estrella de cada sistema**: su destello se dibuja en la lente, por encima de los planetas, y se apaga cuando un planeta la eclipsa.
- **Encuadre**: con la ficha visible, el mundo se desplaza a la derecha (horizontal) o hacia arriba (vertical). En móvil la ficha es plegable.
- **Interfaz**: se adapta al tamaño del container, no al de la ventana. Con el piloto automático los mandos se desvanecen a los 7 s sin tocar nada.
- **Teclado** (solo en marcha y sin la intro): ← → rumbo, espacio piloto automático, H interfaz, N nave, M sonido, F pantalla completa, Esc → `onExit`.
- `prefers-reduced-motion` suaviza el salto, los destellos y la autorrotación. Si la gráfica pierde el contexto, se recupera sola.

Ganchos estables para quien integra: `.uv-root`, `[data-k="card"]` (clase `uv-hide` cuando no se ve), `[data-k="nombre"]`, `[data-k="tipo"]`
y `[data-k="snd"]` (`aria-pressed`). Para saber en qué mundo estás, mejor `u.on('planet', …)`.

### createSkybox(scene, opts) — para las ventanas del puente

```js
const sky = createSkybox(scene, { radius: 900, starCount: 12000,
  palette: [0x5a2bd0, 0x1fb6c9, 0xff4fa8], star: { dir: [0.85,0.22,0.48], color: 0xffe2b0, intensity: 1 } });
// cada frame:
sky.update(t, camera);   // se centra en la cámara (radius debe ser < camera.far)
sky.setPalette(a, b, c); sky.dispose();
```
Nebulosa, 12 000 estrellas, galaxias lejanas y el brillo de una estrella. La nebulosa se calcula **una sola vez** en un cubo de texturas (al momento
si pasas `renderer`, o tras el primer frame si no), así que ya no pesa en cada píxel. El tamaño de las estrellas sigue la resolución del renderer;
`pixelRatio` o `sky.setPixelRatio(v)` lo fijan. Se dibuja primero y sin escribir profundidad (renderOrder negativo), y sirve igual con composer HDR
que directo al canvas.

`ROUTE_IDS` = `['thalassa','verdalia','brasa','gelida','opalia','izaro','abismo']`.

`abismo.js` replica las fórmulas de la nebulosa y de las estrellas de `universo.js` para que su cielo deformado empalme con el real: si cambia uno, cambia el otro.
