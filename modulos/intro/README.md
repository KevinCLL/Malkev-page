# Cinemática de arranque y pantalla de carga · La Malkevnia

Dos piezas que se pueden usar juntas o por separado:

- **Cinemática** (`intro.js`): unos 37 s en Three.js. La cámara flota en una nebulosa frente a una estrella, La Malkevnia
  sale de la niebla y pasa por encima, aparece el logo con el golpe de la banda sonora, la cámara alcanza la nave, sobrevuela
  el anillo y entra por la cúpula del puente. Se puede saltar en cualquier momento.
- **Pantalla de carga** (`carga.js`): sin Three.js ni dependencias. Envuelve la carga de cualquier módulo.

Las dos comparten el estilo de la nave (Orbitron, Exo 2, JetBrains Mono, púrpuras) y están en español.

| Fichero | Qué es |
|---|---|
| `montaje.js` | Extensión para la nave unificada (`export default async function montar(M)`) |
| `apertura.js` | Engancha la cinemática a EMBARCAR y aterriza en el puente. Ligero, sin Three.js |
| `intro.js` | La cinemática: `playIntro`, `prepararIntro`, `crearCielo` |
| `partitura.js` | Banda sonora procedural (Web Audio) y tabla de tiempos |
| `carga.js` | `loadingScreen`, `crearCarga`, `conCarga` |
| `preferencias.js` | Cuándo se ve (siempre, la primera vez, nunca) |
| `index.html` | Demo suelta: carga → cinemática → un puente de muestra |

Necesita `universo-3d/ship.js` (el exterior de la nave). Si no lo encuentra, usa una nave de reserva más sencilla.

## En la nave unificada

Extensión, en `unificada/extensiones.js` (mejor la primera de la lista):

```js
{ id: 'intro', nombre: 'Cinemática de arranque', entrada: '../modulos/intro/montaje.js', requiere: ['../universo-3d/ship.js'] },
```

Y una línea al final de `unificada/previo.js`, para que salga aunque se embarque a los dos segundos de abrir la página:

```js
import('../modulos/intro/apertura.js').catch(() => {});
```

Sin esa línea funciona igual, pero solo si se embarca después de que la extensión se haya montado. No es crítica para
arrancar: si algo falla, EMBARCAR entra en el puente como siempre.

Qué pasa al pulsar EMBARCAR:

1. `malkevnia:start` → el lienzo de la cinemática (z 30) tapa el puente dentro del mismo clic. La nave se para
   (`M.suspend()`, `M.setAway(true)`), suelta el ratón y emite `mode` con `mode: 'intro'`.
2. Con la capa 1.3, quien pulsa antes de tiempo espera en el botón («Preparando la nave · N %») y la cinemática empieza sola
   cuando la nave está lista. Si aun así algo sigue cargando, sale la pantalla de carga (z 90) con el progreso real y un
   enlace «Entrar sin cinemática». Tampoco detrás de ella se dibuja la nave: sin tarjeta gráfica retrasaba la cinemática 5 s.
3. La música entra en `M.audio.bus('musica')`; el ambiente de la nave queda en silencio con `duck`. El botón «Sonido» de la
   cinemática es el mismo interruptor que el de la nave.
4. Al acabar o saltar (botón, Esc, Intro o espacio), la nave se enciende debajo del fundido, emite `mode: 'nave'` y la cámara
   baja de la claraboya a los ojos del capitán en unos 3 s. El HUD aparece poco a poco.

Además, `montaje.js`:

- enseña la pantalla de carga mientras se abren el universo, el vuelo libre, la lanzadera o cualquier modo de
  `M.modos.entrar`. Cuándo sale depende de lo que tardó ese viaje la última vez (`localStorage`, clave `malkevnia.tardan`): si
  pasó de 1,7 s, al medio segundo; si se abre antes, a los 2 s, así que no llega a verse; si no se sabe, a los 1,4 s. Se queda
  hasta que la nave abre la cortina (`malkevnia:cortina`, de `unificada/fundido.js`), porque quitarla en `modeready` dejaba un
  destello entre dos negros;
- añade «Cinemática de arranque» al menú de pausa: cuándo verla y un botón para repetirla (al acabar se vuelve al mismo sitio);
- guarda los avisos (`M.hud.toast`) que lleguen durante la cinemática y los enseña al aterrizar.

Desde otros módulos: `M.extensiones.intro.ver()` la repite, y `(await window.MALKEVNIA_APERTURA).saldra()` dice si va a salir al embarcar.

### Cuándo sale

Por defecto, **solo la primera vez** en cada navegador (`localStorage`, clave `malkevnia.intro.v1`). No sale con enlaces
directos (`#biblioteca`, `#modo=universo`…). La URL manda sobre lo guardado:

- `?intro=0` no la enseña (para pruebas automáticas);
- `?intro=1`, `#intro` o `#modo=intro` la enseñan siempre.

## API

```js
import { playIntro, prepararIntro } from './modulos/intro/intro.js';

const intro = playIntro(canvas, { onFinished: ({ saltada }) => mostrarElPuente() });
```

`onFinished` se llama con la pantalla tapada por el fundido; si devuelve una promesa, se espera a que se cumpla antes de
destaparla. `prepararIntro` es lo mismo sin arrancar: carga todo y espera a `intro.start()`.

Opciones principales: `container`, `audio` (`true`, `false`, `{ context, destino, volumen }` o una función que lo devuelve al
arrancar), `sonido` (interruptor externo), `calidad` (`'alta' | 'media' | 'baja' | 'auto'`), `nave` (URL de `ship.js`, del que usa
`createShipPorPartes` si lo trae, o una función como `createShip`, que puede devolver una promesa), `saltar`, `colorFundido`, `fundidoSalida`, `movimientoReducido`, `textos`, `i18n`, `zIndex`, `renderer`,
`escala` (fija la resolución, de 0,5 a 1, para capturas), `onProgress(p, texto)`, `onStart`, `onCue(nombre)`.

Controlador: `ready`, `finished` (promesas), `state`, `time`, `duration`, `calidad`, `resolucion`, `start()`, `skip()`,
`pause()`, `resume()`, `setMuted(bool)`, `seek(segundos)` y `dispose()`.

```js
import { loadingScreen, crearCarga, conCarga } from './modulos/intro/carga.js';

const carga = loadingScreen(document.body, { titulo: 'Sala de proyección' });
carga.setProgress(0.4, 'Cargando carteles…');
await carga.hide();

const sala = await conCarga(() => import('./sala-cine.js'), { titulo: 'Sala de proyección' });   // lo hace todo

const c = crearCarga({ titulo: 'La Malkevnia' });     // contrato de la nave unificada
c.paso('cine', 'Sala de proyección'); c.estado('cine', 'listo'); await c.terminar();
```

Más: `track(promesas)`, `attachManager(THREE.LoadingManager)`, `waitForStart({ texto, onStart })` (botón de entrada, sirve de
gesto para el audio), `addLink(texto, fn)`, y las opciones `indeterminada`, `quieta`, `retardo`, `frases`, `pasos` y `zIndex`.

La `indeterminada` es la de los viajes. Sale mientras la tarjeta gráfica compila los sombreadores del viaje, y cualquier programa
que Chrome necesitara para pintarla se pondría en esa cola: ni saldría la pantalla ni acabaría antes el viaje. Por eso no lleva
degradados, sombras ni recortes redondos. El cielo, el título y la luz de la barra son lienzos pintados una vez con el procesador,
y los mueve el compositor, aunque la página esté ocupada. Lo que se le añada, en color liso. Con la calidad `baja` el cielo está
quieto (`quieta`): sin tarjeta gráfica, moverlo se lleva entre 0,3 y 0,5 núcleos del procesador, que hacen falta para compilar.

## Línea de tiempo

Los tiempos están en `partitura.js` (`TIEMPOS`) y los usan la imagen y la música.

| Segundo | Imagen | Música |
|---|---|---|
| 0 – 14 | Nebulosa y estrella, dos textos | Re menor, campanas |
| 14,3 | La nave pasa por encima | Motor con efecto Doppler |
| 16 – 20 | La cámara la sigue, tercer texto | Subida |
| 20,6 – 27,6 | Logo «La Malkevnia» y malkevnia.com | Golpe, Re mayor |
| 30 – 34 | Sobrevuelo del anillo, «Bienvenido a bordo, capitán.» | Re maj9 |
| 34 – 37,4 | Entrada por la cúpula y fundido | Soplido y zumbido del puente |

Con «reducir movimiento» activado en el sistema sale una versión corta de 14 s, con la cámara casi quieta.

## Rendimiento

- `alta`: bloom, rayos de luz y supermuestreo (hasta 3,7 millones de píxeles); `media`: menos resolución, nubes y polvo;
  `baja`: sin bloom ni rayos (hasta 1,1 millones de píxeles). `alta` y `media` alisan los bordes con FXAA si la pantalla no es
  de alta densidad. En la nave manda `M.calidad()` y, si aún no existe, lo que diga el módulo de rendimiento.
- Todo se compila y se ensaya antes de empezar, así que no hay tirones a mitad de plano. Primero se construye todo, luego se piden
  de una vez todos los sombreadores (también los del entorno y los del posproceso) y no se dibuja nada hasta que la tarjeta los
  tiene hechos. La página no se para: se puede preparar mientras carga lo demás.
- También se prepara con la pestaña de fondo o con la nave dormida detrás de otra página, donde no llega ningún fotograma.
- Con `calidad: 'alta'` dicha desde fuera (la nave ha reconocido la tarjeta) empieza a resolución completa. Si no, en el ensayo se
  cronometra el plano más pesado y, si no cabe en 12 ms, empieza ya con menos. Durante la película se ajusta sola en los dos casos.
- El reloj es el de la música: si un equipo va muy justo se saltan fotogramas, pero imagen y sonido siguen juntos.
- En el primer segundo la imagen aún está en negro, y la nave lo aprovecha: `unificada/paneles.js` pregunta a `apertura.js` si la
  cinemática va a salir (`saldra()`) y, si es que sí, prepara ahí los paneles de a bordo en vez de alargar la carga. Un parón en ese segundo
  no pone en marcha la imagen de golpe (el reloj lo recorta y la música se recoloca) ni le baja la resolución.
- Al terminar libera su contexto WebGL, geometrías y texturas. Sin WebGL sale una versión solo con textos.
- Las barras y los brillos de la pantalla de carga se mueven con `transform`, así los lleva el compositor y no se paran aunque la
  página esté ocupada. Con `left` o `width` se quedaban quietos justo cuando más falta hacían.
- Los textos no llevan `filter: blur()` animado ni cristal esmerilado. Chrome compila un programa por cada tamaño de desenfoque, y otros
  según la ventana: eran unos 40 a media película, justo en la primera visita, cuando no tiene ninguno guardado. Ahora es uno. El efecto de
  enfocar lo hacen dos copias quietas de cada texto, una borrosa (`::after`, con `text-shadow`) y otra nítida, que solo cambian de
  opacidad (`.mki-foco` y `.mki-l`). Un texto nuevo se escribe con `enfoca(clave, texto)`, que hace las dos.

Trampas para quien toque esto: los programas de Three.js dependen del destino de dibujo y del mapa de entorno. Por eso se piden con
un fotograma en falso (`pedirProgramas`), que pasa por todo cambiando `render` por `compile`, y con un hueco del tamaño del entorno.
Si después de `programasHechos` se compila alguno más, algo de eso ha cambiado: cuenta las llamadas a `linkProgram`. Y el
multimuestreo no alisa bordes con luces muy intensas (de ahí el supermuestreo).
