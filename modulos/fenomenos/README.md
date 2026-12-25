# Fenómenos · clima espacial en vuelo

Módulo ES de Three.js (r160) que añade **clima y fenómenos espaciales** a cualquier escena de vuelo de La Malkevnia. Son siete:

| | |
|---|---|
| **Tormenta de asteroides** | Lluvia de rocas con luz propia de la estrella, gigantes que pasan rozando, impactos en el escudo y sacudidas. |
| **Cometa** | Un núcleo negro y helado con cabellera, cola de iones azul trenzada y cola de polvo dorada. La nave cruza la cola. |
| **Nebulosa** | Gas volumétrico de verdad (raymarching) con filamentos, calles de polvo y estrellas jóvenes dentro. Se atraviesa. |
| **Púlsar** | Estrella de neutrones con disco, chorros y dos haces que barren la nave: a cada pulso parpadean los sistemas. |
| **Erupción solar** | Fulguración de la estrella y burbuja de plasma que crece hasta tragarse la nave. |
| **Tormenta iónica** | Nubes cargadas con relámpagos ramificados que alumbran el gas y descargan sobre el casco. |
| **Campo de chatarra** | Un carguero partido en dos, con la bodega desgarrada, cables que chispean, contenedores a la deriva y una baliza que aún emite. |

Trae avisos de HUD en español, escudo de la nave con ondas de impacto, efectos de pantalla y sonido procedural, y expone
ganchos (eventos) para que el anfitrión ponga su propio audio o sus propios efectos. No crea renderer ni bucle: se cuelga de la
escena y la cámara del anfitrión (vuelo libre, universo o la nave unificada).

## Ficheros

| Fichero | Qué es |
|---|---|
| `fenomenos.js` | Entrada: `init(scene, camera, opts)`, catálogo `TIPOS`, `normalizarCalidad`. |
| `montaje.js` | Extensión para la nave unificada (`export default montar(M)`). |
| `tipos/*.js` | Un fichero por fenómeno: `asteroides`, `cometa`, `nebulosa`, `pulsar`, `erupcion`, `tormenta`, `chatarra`. Se cargan bajo demanda (import dinámico relativo a `fenomenos.js`). `_ejemplo.js` es la plantilla para crear tipos nuevos. |
| `nucleo.js` | Utilidades compartidas: azar con semilla, colocación respecto a la nave, GLSL (simplex, fbm, hash), texturas de ruido 2D/3D. |
| `particulas.js` | Partículas en GPU: estelas, chispas, nubes de bruma y halos redondos. |
| `volumen.js` | Gas volumétrico a baja resolución con filtro, compuesto en la escena a su profundidad (nebulosa y tormenta iónica). |
| `rayos.js` | Relámpagos ramificados con varios golpes de retorno. |
| `roca.js` | Geometría y material de roca (asteroides y núcleo del cometa). |
| `pecio.js` | El carguero partido, su casco (paneles, óxido, planchas arrancadas) y las piezas sueltas. |
| `escudo.js` | Burbuja de escudo elipsoidal con ondas de impacto y carga sostenida. |
| `estreno.js` | Dibuja a oscuras y por tandas lo que va a salir, para que la primera vez de cada programa no pare la imagen (el mismo fichero que en `paseo-espacial/`). |
| `hud.js` | Avisos, panel «Clima espacial», medidores y efectos de pantalla en DOM (capa HUD, `z-index: 5`). |
| `audio.js` | Sintetizador Web Audio de los efectos (sin ficheros de sonido). |
| `pase.js` | `crearPaseEfectos(fen)`: los efectos de pantalla como pase de postproceso (mejor que en DOM si hay `EffectComposer`). `bloomRedondo(pase)`: halos redondos para UnrealBloomPass (ver abajo). |
| `index.html`, `demo/` | Demo de vuelo que recorre todos los fenómenos, con copias de la nave exterior (`universo-3d/ship.js`), el cielo (`universo-3d/universo.js`, solo `createSkybox`) y `rendimiento.js`. |
| `pruebas/` | Banco de pruebas y comprobaciones automáticas (ver «Pruebas»). No hace falta copiarlo para usar el módulo. |
| `CONTRATO-TIPOS.md` | Cómo escribir un fenómeno nuevo. |

## Dependencias

El mismo importmap que el resto de módulos de la nave:

```html
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"}}</script>
```

`three/addons/` solo lo usa `pase.js` (ShaderPass). Fuentes recomendadas para el HUD (cae a system-ui): Exo 2 y JetBrains Mono.

## Uso rápido

```js
import { init } from './fenomenos/fenomenos.js';
import { crearPaseEfectos } from './fenomenos/pase.js';   // opcional

const fen = init(scene, camera, {
  nave: naveObject3D,          // la nave (mira a -Z). Sin ella se usa la cámara.
  renderer,                    // recomendado: compila los sombreadores sin tirones y hace falta para el gas volumétrico
  escala: 1,                   // unidades del mundo por unidad canónica (la nave mide ~10 u con escala 1)
  sol: { direccion: [0.6, 0.3, 0.4] },   // o { posicion, radio }, o una función. Sin él, la luz direccional de la escena
  calidad: 'alta',             // 'baja' | 'media' | 'alta' | 'ultra' (o pasa rendimiento: R)
  audio: true,                 // sintetizador propio; o { context, destino } para usar un AudioContext ya creado
});
composer.insertPass(crearPaseEfectos(fen), composer.passes.indexOf(outputPass)); // si hay composer

const h = fen.spawn('asteroides', { intensidad: 0.8 });   // devuelve un «handle»
fen.onEvent((e) => { if (e.tipo === 'impacto') miAudio.golpe(e.intensidad); });

// cada frame, ANTES de renderizar:
fen.update(dt);                // o fen.update(dt, posicionDeLaNave)
```

Si el anfitrión tiene su propio bucle y no se puede tocar, `auto: true` engancha `update` a `scene.onBeforeRender` (es lo
que hace `montaje.js`).

## Los siete tipos

Parámetros comunes de `spawn`: `intensidad` (0..1), `duracion` (s de la fase activa), `aviso` (s de aviso antes de que llegue),
`semilla` (entero: mismo fenómeno exacto), `posicion` (mundo, opcional). Cada fenómeno pasa por `aviso` → `activo` → `disipando` y
termina solo (evento `fin`).

| Tipo | Intensidad · duración · aviso | Parámetros propios | Eventos propios | Medidor |
|---|---|---|---|---|
| `asteroides` | 0,7 · 34 · 6 | `velocidadRocas` 70 u/s, `titanes` 3, `golpesPorMinuto` (auto), `direccion` (de dónde vienen) | `titan {distancia, radio}`, `esquivada` | Densidad de roca |
| `cometa` | 0,75 · 30 · 9 | `paso` 540 u (distancia mínima), `cruzarCola` (auto: sí desde 0,5 de intensidad), `radioNucleo` 26 u | `paso {distancia, punto}` | Polvo de hielo |
| `nebulosa` | 0,75 · 26 · 8 | `paleta` `violeta` · `esmeralda` · `rubi` · `oro` · `azar`, `radio` | — | Visibilidad |
| `pulsar` | 0,75 · 30 · 6 | `periodo` 2,6 s, `distancia` 9000 u, `apertura` 4,6° (haz), `direccion` | `pulso {n, intensidad}` | Próximo pulso |
| `erupcion` | 0,75 · 18 · 11 | `clase` (`'X6,1'`; auto) | `frente {clase}` | Radiación |
| `tormenta` | 0,7 · 30 · 6,5 | `descargasPorMinuto` 9, `radio` 1500 u, `viento` 26 u/s | `rayo {punto, distancia}`, `descarga {punto, n}` | Carga del casco |
| `chatarra` | 0,6 · 44 · 8 | `paso` 235 u (distancia al pecio), `golpes` (auto), `pecio` (nombre del carguero) | `baliza {nombre, mensaje, punto}`, `pecio {nombre, distancia, punto}` | Densidad de restos |

Todos emiten además `entrar` y `salir` cuando la nave entra y sale de la zona. `handle.estado.foco` (Vector3 del mundo) es el punto
que merece la pena mirar en el cometa, el pecio, el púlsar y la estrella que estalla: la cámara de la demo lo usa para encuadrar.

## API

### `init(scene, camera, opts) → fen`

| Opción | Por defecto | |
|---|---|---|
| `nave` | — | `Object3D` de la nave (su `-Z` es la proa; ver `adelanteLocal`) o función que devuelve su posición. Sin nave se usa la cámara. |
| `velocidad` | derivada | Función que devuelve la velocidad de la nave (Vector3). Por defecto se calcula por diferencias. |
| `renderer` | — | Compilación previa de los sombreadores (los fenómenos aparecen cuando están listos, sin tirones) y tamaño real de pantalla. |
| `escala` | `1` | Unidades del mundo por unidad canónica. Vuelo libre: 1. Universo: 1,25 (su nave mide 12,4 u). |
| `sol` | luz de la escena | `{ direccion }`, `{ posicion, radio, color }`, un `Vector3`/array (dirección) o una función que devuelva cualquiera de ellos cada frame. Si no se pasa, se toma la dirección y el color de la `DirectionalLight` más fuerte. |
| `calidad` | `'alta'` (`'media'` en táctil) | `'baja' \| 'media' \| 'alta' \| 'ultra'`, también `'bajo'…` del módulo rendimiento o 0..3. |
| `rendimiento` | — | El módulo `rendimiento.js` (`import * as R`): la calidad sigue al preset y a su ajuste de partículas. |
| `hud` | padre del canvas | `false` sin HUD, o el elemento donde montarlo. |
| `modo` | — | `'vuelo'` o `'universo'`: coloca avisos y panel en los huecos del HUD de ese modo, también en móvil. |
| `efectosPantalla` | `true` | Efectos en DOM (destello, tinte, viñeta, estática). Se apagan solos al crear `pase.js`. |
| `audio` | `false` | `true` (AudioContext propio, creado en un gesto del usuario) o `{ context, destino, volumen }`. |
| `preparar` | — | `(objeto, { aparte }) → Promise`: cómo prepara el anfitrión algo que va a salir en su escena (compilarlo y dibujarlo una vez, a oscuras). `aparte` es lo que se dibuja solo, sin sus luces. Sin ella lo hace el módulo. |
| `destino` | — | `() => WebGLRenderTarget`: la imagen donde se pinta la escena, si no es el lienzo (con un `EffectComposer`, `() => composer.readBuffer`). Hace falta para compilar los programas que tocan. |
| `auto` | `false` | Llama a `update` desde `scene.onBeforeRender`. |
| `sacudirCamara` | `true` | Sacude la cámara justo antes de renderizar y la restaura después (no interfiere con la lógica del anfitrión). Con `false` lee `fen.sacudida` (0..1) y aplícala tú. |
| `sacudida` | `{ posicion: 0.12, rotacion: 0.028 }` | Amplitud de la sacudida (unidades canónicas y radianes). Respeta `prefers-reduced-motion`. |
| `escudo` | medido de la nave | `{ radios: [x, y, z], centro: [x, y, z] }` del elipsoide del escudo en coordenadas de la nave. |
| `clima` | `false` | `true` o `{ pausa: [s, s], tipos, intensidad: [a, b], primero, puede }`: director que lanza fenómenos al azar. `puede()` devuelve `false` cuando no toca (saltos, aterrizajes): entonces no lanza nada y despide lo que hubiera. |
| `luz` | `true` | Una única `PointLight` compartida para relámpagos y destellos (se crea una vez para no recompilar materiales). |
| `velocidadHiperespacio`, `hiperespacio` | `2500` u/s, — | Por encima de esa velocidad, o cuando la función `hiperespacio()` devuelve `true`, los fenómenos se apagan y no hay impactos. |
| `danoImpacto`, `recargaEscudos` | `0.1`, `0.06/s` | Cuánto gasta un impacto de los escudos y cuánto recargan tras 3 s sin golpes. |

Posición del HUD, con variables CSS en el contenedor: `--fx-x`, `--fx-top` y `--fx-ancho` (avisos); `--fx-panel-top`,
`--fx-panel-right`, `--fx-panel-bottom` y `--fx-panel-left` (panel).

Con `modo: 'vuelo'`, avisos y panel siguen los mismos tres repartos que el HUD de `vuelo-libre/`: normal, estrecho (menos de
760 px de ancho, de pie) y apaisado y bajo (menos de 500 px de alto). Son consultas `@media` en `hud.js`, iguales en los dos
módulos: si cambia un corte o el sitio de un panel, se cambia en ambos. El panel vacío se esconde en pantallas pequeñas.

### El objeto `fen`

| Miembro | |
|---|---|
| `spawn(tipo, params) → handle` | Lanza un fenómeno. `handle`: `{ id, tipo, nombre, estado, vivo, listo (Promise), terminar() }`. |
| `update(dt, posNave?)` | Un paso (antes de renderizar). |
| `onEvent(cb) → quitar` | Suscribe a los eventos (tabla de abajo). |
| `precargar(tipos?) → Promise` | Descarga los módulos de los tipos por adelantado. |
| `preparar(objeto, { aparte }) → Promise` | Compila y estrena, sin parar la página, algo que saldrá más tarde en la escena; `aparte`, lo que se dibuja solo. `montaje.js` lo hace con el escudo y con el pase de efectos, que si no se compilarían con el primer impacto. |
| `activos()`, `terminarTodos(inmediato?)` | Fenómenos vivos / terminarlos (con desvanecimiento o de golpe). |
| `clima(on, opts)` | Enciende o apaga el director de clima aleatorio. |
| `setCalidad(c)`, `setSol(s)`, `pausar(bool)`, `setVisible(bool)`, `silenciar(bool)`, `activarAudio(opts)` | Ajustes en caliente. |
| `efectos`, `sacudida`, `escudos.nivel`, `nave`, `sol`, `calidad`, `hud`, `audio`, `tiempo` | Estado de lectura. |
| `colision(punto, radio)` | Esfera contra el escudo de la nave. |
| `dispose()` | Libera todo y restaura los `onBeforeRender/onAfterRender` de la escena. |

## Eventos (`fen.onEvent`)

Todos llevan `tipo`, y los de un fenómeno también `fenomeno` (id del tipo) e `id` (instancia).

| `tipo` | Detalle | Para qué |
|---|---|---|
| `inicio` / `fin` | `nombre`, `params` / `motivo` | Empieza o termina un fenómeno. |
| `fase` | `fase` | `aviso`, `activo`, `disipando`. |
| `entrar` / `salir` | — | La nave entra o sale de la zona (nebulosa, tormenta, cola del cometa…). |
| `aviso` | `texto`, `nivel` (`info` · `precaucion` · `peligro`), `titulo` | Lo que sale en el HUD. |
| `impacto` | `intensidad`, `punto`, `color`, `material` (`roca` · `metal` · `hielo` · `electrico`), `escudos` | Golpe en el casco. |
| `sacudida` | `intensidad`, `duracion` | Para anfitriones que sacuden su cámara. |
| `destello` · `interferencia` · `onda` | `color`, `intensidad`, `duracion` | Efectos de pantalla (interferencia = parpadeo de sistemas). |
| `medidor` | `clave`, `valor`, `etiqueta` | Radiación, visibilidad, densidad… |
| `sonido` | `nombre` + parámetros | Gancho de audio: cada sonido que pide un fenómeno (ver abajo). |
| `pulso`, `rayo`… | propios | Los de la tabla de tipos. |
| `calidad`, `error` | | Cambio de calidad; fallo aislado de un fenómeno (los demás siguen). |

### Sonidos (`tipo: 'sonido'`)

Puntuales: `impacto`, `roce`, `rayo`, `descarga`, `pulso`, `rugido`, `llamarada`, `alarma`, `baliza`, `crujido`, `cometa`.
Sostenidos (`sostenido: true`, con `nivel` de 0 a 1): `viento`, `zumbido`, `geiger`, `plasma`, `hielo`. El evento llega al empezar,
cuatro veces por segundo mientras duran y con `nivel: 0` al apagarse. Con `audio` activado los toca `audio.js`; sin él, el anfitrión
puede mapearlos a su propio audio.

## Integración

### Nave unificada

`montaje.js` es la extensión (`montar(M)`): escucha `modeready` (vuelo o universo) para adjuntarse a la escena del modo y
`mode` → `nave` para soltarse sin dejar restos. En el vuelo le basta con `malkevnia:modomontado`, que llega antes, con la escena
aún compilando: así sus programas se compilan a la vez que los del vuelo, y no alargan la espera. Usa `M.calidad()` y el evento `quality`, el audio compartido
(`M.audio.bus('efectos')`), la pausa (`pause`) y el silencio (`audio`); añade «Clima espacial» al menú de pausa (clima dinámico
sí/no, frecuencia, sonido) y emite al bus `phenomenon` `{ type, phase: 'start'|'enter'|'exit'|'hit'|'end', name }`. Expone
`M.fenomenos = { adjuntar, soltar, spawn, clima, tipos, actual }`.

Para la build hacen falta los `.js` de la raíz y `tipos/`; los tipos se cargan con ruta calculada, así que van en `requiere`.

### Vuelo libre (`modulos/vuelo-libre/`)

Su API ya expone `scene`, `camera`, `renderer`, `ship` y `state`, así que no hay que tocar su código:

```js
const vuelo = initVuelo(canvas, { ... });
const fen = init(vuelo.scene, vuelo.camera, {
  nave: vuelo.ship, renderer: vuelo.renderer, auto: true, modo: 'vuelo',
  sol: { posicion: [62000, 26000, 24000], radio: 2600 },                        // su estrella
  clima: { pausa: [25, 55], puede: () => vuelo.state === 'vuelo' },             // nada en saltos, aterrizajes ni en tierra
});
```

Si además expusiera su `composer`, los efectos de pantalla irían en postproceso; sin él se usan los de DOM.

### Universo (`universo-3d/`)

La instancia de `createUniverse` ya trae todo lo que lee `montaje.js`: `scene`, `camera`, `renderer`, `composer`, `ship`, `sol()`,
`enSalto` y los eventos `jump` y `planet`. Allí la nave está quieta ante cada mundo, así que el director solo lanza los que se mueven
por sí mismos (asteroides, cometa, púlsar y erupción), y al saltar a otro mundo se retira lo que hubiera hasta la llegada.

### Dónde va el pase de efectos

Siempre **antes** del pase que pinta en pantalla (`OutputPass` o el que haga de tal), con la imagen aún lineal. Si se añade el último,
el mapa de tonos del anfitrión deja de aplicarse y todo se ve oscuro. `montaje.js` busca el sitio solo. Cuando no hay ningún efecto
que pintar, el pase se desactiva y no cuesta nada.

### Halos cuadrados del bloom

El desenfoque de `UnrealBloomPass` (r160) corta la campana de Gauss en 1σ, y alrededor de los puntos muy brillantes se ve un
cuadrado. `bloomRedondo(new UnrealBloomPass(...))` cambia sus coeficientes para que la campana llegue a cero: halos redondos con el
mismo coste. Sirve para cualquier escena con estrellas o motores brillantes.

## Escala y coordenadas

Todo se mide en unidades canónicas multiplicadas por `escala`: la nave mide ~10, su escudo ~6 × 3,4 × 7,6. Los fenómenos
cercanos viven en volúmenes relativos a la nave (densidad constante a cualquier velocidad, de 20 a ~400 u/s) y los lejanos
(púlsar, erupción) se anclan como objetos del cielo. El campo de chatarra deriva con la nave, de modo que el pecio pasa despacio
aunque se vaya a toda máquina. Nada pasa de ~50 000 u de la nave (el universo tiene `far = 80 000`). Todos los sombreadores incluyen
los chunks de profundidad logarítmica, así que valen en el vuelo libre (que la usa) y en el universo (que no).

## Rendimiento

- Calidad por niveles (`baja` a `ultra`): partículas, pasos de raymarching, octavas y número de instancias.
- El gas volumétrico se calcula a una fracción de la pantalla, con un techo de píxeles por nivel, y se filtra antes de componerlo.
- Pocas llamadas de dibujo por fenómeno (instancing y partículas en GPU), todo creado al lanzar y compilado antes de mostrarse.
- Con `rendimiento: R` la calidad sigue al modo rendimiento (incluido su autoajuste).
- Los avisos y el panel no llevan sombras ni cristal esmerilado, los filetes van con `outline` y lo que brilla es una imagen ya hecha (`DIB`,
  que escribe `../paseo-espacial/pruebas/dibujos/dibujos.py`), para que Chrome no compile programas suyos justo cuando sale un aviso.

## Pruebas

Necesitan Playwright con Chromium y una copia local de three 0.160.0 en `../vendor/` (los scripts redirigen el CDN a ella).

```sh
node pruebas/snap.mjs --tipo cometa --t 3,8,15 --cam detras,lado,cabina --hoja 1   # fotos de un fenómeno en el banco
node pruebas/vida.mjs --tipos cometa,pulsar --semillas 3,8 --v 90,340              # vida completa: fases, fin y fugas de memoria
node pruebas/sonido.mjs --tipos cometa,tormenta --seg 45 --out /tmp/sonido         # graba el audio y mide volumen y nodos
node pruebas/pagina.mjs --pagina "index.html?intro=0" --pasos "3000,js:demo.lanzar('cometa'),2500,js:demo.avanzar(12),1200,shot:cometa"
```

En los pasos `js:` la coma se escribe `§`. `demo.avanzar(s)` adelanta la simulación sin dibujar. `pruebas/con-vuelo-libre.html`
monta los fenómenos sobre una copia del vuelo libre real (`?start=1&tipo=nebulosa`).
