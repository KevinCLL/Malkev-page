# Sala de proyección · módulo 3D

Sala de cine para La Malkevnia en un módulo ES de Three.js (probado con `three@0.160.0`), con la filmoteca real de Malkev.

- `sala-cine.js`: el módulo.
- `montaje.js` y `cartelera.js`: lo que se hace desde la butaca **en la nave unificada**: ver la pantalla entera, elegir cualquiera de las 643 películas y encender el proyector. Ver «A bordo».
- `filmoteca.js`: **la filmoteca de Malkev** (643 películas de Filmaffinity con datos de TMDB, ordenadas por su nota). Generado, no editar a mano.
- `filmoteca/`: 157 láminas WebP con los pósters y fotogramas de TMDB (24 MB). Van con `filmoteca.js`.
- `scripts/empaquetar-filmoteca.py`: regenera `filmoteca.js` y `filmoteca/` a partir de `fichas.json` del importador.
- `index.html`: demo independiente (es la que está publicada en https://claude.ai/artifact/WVNW2jCkmFykVyYhcJrjJQ).
- `peliculas-ejemplo.js`: la filmoteca **de ejemplo** de la POC (35 pelis). Ya no la usa la demo; sirve para pruebas sin imágenes.

Qué hay en la sala: pantalla 2.35:1 con telones, escenario, 3 filas de butacas de terciopelo en gradas con pasillo central, pósters retroiluminados en las paredes laterales, apliques, techo de estrellas de fibra óptica, cabina del proyector con haz de luz y polvo, consola de proyección y cartel «COMPUERTA» sobre la puerta.

Modo **sala** (luces encendidas): la pantalla muestra la ficha «A continuación» de la película elegida (póster, crédito, géneros, duración, frase de cartel y tu nota) sobre su fotograma oscurecido.
Modo **proyección**: las luces bajan, se enciende el haz y la pantalla pone una cuenta atrás 3-2-1 y un tráiler de 24 s montado con el fotograma real de la película (zoom lento con la frase de cartel, crédito de dirección, cortes rápidos, título y cierre con el póster). Sin fotograma, el paisaje se genera. Al acabar pasa a la siguiente película.

## Requisitos

- Importmap con `three` y `three/addons/` (lo usa `RoundedBoxGeometry`). El de la nave ya vale.
- Fuentes Orbitron, Exo 2 y JetBrains Mono cargadas **antes** de `init()` (los pósters y la pantalla se pintan en canvas). Hay fallback si no están.

## Uso

```js
import { init } from './sala-cine.js';
import { cargarFilmoteca } from './filmoteca.js';

const sala = init({ scene, films: cargarFilmoteca(), origin: new THREE.Vector3(x, 0, z) });
// en el bucle de render:
sala.update(dt);            // dt en segundos
// al salir de la sala o desmontar:
sala.dispose();
```

### `init(opciones)` → `sala`

| opción | por defecto | qué hace |
|---|---|---|
| `scene` | — | si se pasa, añade `sala.group` a la escena |
| `renderer` | — | opcional: solo para ajustar el tamaño de las estrellas del techo a su `pixelRatio` |
| `films` | — | array de películas (ver formato abajo) |
| `origin` | `(0,0,0)` | centro del suelo de la sala en coordenadas del mundo |
| `rotationY` | `0` | giro de la sala. Con 0 la pantalla queda en `-Z` y la puerta en `+Z` |
| `width`, `depth`, `height` | `9`, `7.5`, `3` | tamaño interior en metros |
| `shell` | `true` | construye suelo, paredes y techo. En la nave: `false`, porque ya existen |
| `rows`, `seatsPerSide` | `3`, `4` | máximos; se reducen solos si no caben |
| `autoAdvance` | `true` | al acabar un tráiler pasa a la siguiente peli |
| `roomLights` | igual que `shell` | añade una luz hemisférica y dos puntuales de sala. Las luces de Three afectan a toda la escena, así que en la nave va a `false` y solo queda la luz que refleja la pantalla |
| `reducedMotion` | `prefers-reduced-motion` | sin destellos blancos, rayas, parpadeo ni telones ondeando |
| `maxPosters` | `32` | pósters pintados que se guardan a la vez (caché LRU) |
| `followPosters` | `true` | al elegir una película, las paredes pasan a la tanda de pósters que la contiene |
| `sound` | `false` | igual que llamar a `setSound(true)` al crear la sala (el audio espera al primer clic) |
| `onSelect(film, i)` | — | cambia la película elegida. **No** se llama en `init`: la inicial está en `sala.current` |
| `onModeChange(mode)` | — | `'sala'` o `'proyeccion'` |
| `onDim(level)` | — | nivel de luz de 1 (encendida) a 0.05 (proyección), para que el anfitrión baje sus propias luces |
| `onPosterReady(film, i, canvas)` | — | el póster real de la película `i` ya está pintado (útil para miniaturas) |

### Formato de película

`{ title, director, year, rating (0-10), color, format, tagline, synopsis, genres, runtime, type, poster, backdrop, trailer }`. Solo `title` es obligatorio.

- `creator` se acepta como sinónimo de `director` (es el campo de las fichas).
- `color`: `'#hex'`. Si falta, sale del título y, cuando carga el póster, de sus colores.
- `format`: `'4k'`, `'bluray'` o `'dvd'` (el CSV propio de Malkev aún no lo trae; si falta no se muestra).
- `tagline` es la frase de cartel. Si no hay, se usa el comienzo de `synopsis` en frases enteras (un rótulo como «Verano de 1945.» no sale solo).
- `genres` (array), `runtime` (minutos) y `type` (por ejemplo «Animación») salen en la ficha.
- `poster` y `backdrop` (fotograma ancho): URL de imagen **con CORS**, o una función que devuelve una `Promise` de imagen o `ImageBitmap`. Los `ImageBitmap` que devuelve la función pasan a ser de la sala, que los cierra al pintarlos. Sin póster se genera uno con el color y el título; sin fotograma, el tráiler pinta un paisaje.
- `trailer`: URL de vídeo `.mp4`/`.webm` **con CORS**. Si existe, se proyecta en lugar del tráiler generado. YouTube no sirve (no se puede pintar en una textura).

### API de la instancia

- `update(dt)`, `dispose()`
- `setProjection(bool)`, `toggleProjection()`, `mode` (`'sala'`|`'proyeccion'`)
- `select(i)`, `next()`, `prev()`, `current`, `films`, `state`
- `pagePosters(dir)`: cambia la tanda de pósters de las paredes (hay 6 huecos con la sala por defecto)
- `setSound(bool)`: zumbido del proyector, pitidos de la cuenta atrás y golpe grave en el título (WebAudio, sin ficheros). Llamar desde un clic.
- `pick(raycaster)` y `hover(raycaster)` (solo prueban objetos de la sala, sin paredes: en la nave conviene limitar `raycaster.far` o usarlos solo con el jugador dentro) devuelven `{type:'poster', index, film}`, `{type:'seat', seatIndex, eye}`, `{type:'projector'}`, `{type:'screen'}` o `null`. `hover` además ilumina el póster.
- `colliders`: `[[x0, z0, x1, z1], …]` en el mundo (bloques de butacas, escenario, consola). Mismo formato que `colliders` de la nave.
- `interactions`: `[{x, z, r, label, run}]` en el mundo, compatible con el array `interact` de la nave. `label` es un getter: léelo cada vez. Incluye «Encender/Apagar el proyector» en la consola y «Ver «título»» delante de cada póster.
- `seats`: posición de los ojos de cada butaca (`Vector3`), para sentarse. `bestSeat`: índice de la butaca recomendada (última fila, junto al pasillo).
- `screen`: `{ center, width, height }`.
- `poster(i)`: el canvas del póster de la película `i`.

### `filmsFromFichas(fichas)`

Exportada por `sala-cine.js`. Convierte `fichas.json` del importador (el objeto entero o su array `fichas`) en películas para `init`, con las URLs de TMDB tal cual y en el mismo orden que la filmoteca. Sirve en un sitio propio que deje cargar imágenes de `image.tmdb.org` (tienen CORS). En los Artifacts no: allí solo se cargan ficheros publicados junto a la página, y por eso existe `filmoteca.js`.

## La filmoteca de a bordo (`filmoteca.js` + `filmoteca/`)

`cargarFilmoteca(base?, { laminas = 4 })` devuelve el array de películas listo para `init`. `poster` y `backdrop` son funciones: la sala las llama solo cuando necesita la imagen, y entonces se descarga la lámina WebP que la contiene (12 pósters de 256×384 o 6 fotogramas de 784×336), se decodifica una vez y se recorta la casilla. Se guardan decodificadas `laminas` láminas de pósters y la mitad de fotogramas; las que salen de la caché se cierran.

- `base`: carpeta de las láminas. Por defecto es `filmoteca/` **junto a `filmoteca.js`** (se resuelve con `import.meta.url`), así que no hace falta pasarla aunque la página esté en otra carpeta. Una ruta relativa que se pase a mano se resuelve contra la página, como cualquier `fetch`.
- `FILMOTECA` (también exportado) son los datos sin las funciones de imagen: `p` y `b` son `[lámina, casilla]` del póster y del fotograma.
- 12 películas no tienen póster (sus carátulas de Filmaffinity no se pueden descargar) y 22 no tienen fotograma: la sala los genera.
- Para publicarla como Artifact hay que incluir las 157 láminas como ficheros (`filmoteca/posters-000.webp`, …, `filmoteca/fotogramas-103.webp`). Son `image/webp`, un tipo que se sirve sin problema; los `.bin` de la primera versión no se podían publicar.
- Atribución: las imágenes y parte de los datos son de TMDB. Donde se muestren hay que poner en algún sitio visible «Este producto usa la API de TMDB pero no está avalado ni certificado por TMDB.» (la demo lo pone al pie de la cartelera).

Para regenerarla cuando cambien las fichas (nuevas pelis, frases de cartel, formato del CSV propio):

```sh
pip install requests pillow
CACHE_IMAGENES=/tmp/cache-tmdb python3 scripts/empaquetar-filmoteca.py /mnt/project-files/datos/importacion-ejemplo/fichas.json .
```

Tarda unos 20 s con las imágenes ya en caché (la primera vez descarga unas 1.300 de TMDB). Borra las láminas viejas antes de escribir las nuevas.

## Montarla en la nave (`nave-3d/index.html`)

La sala de proyección de la nave es `rb('proyeccion')`: 9 × 7,5 m, pantalla en `z0` y puerta centrada en `z1`, que coincide con la orientación por defecto.

```js
import { init as initCine } from '../modulos/sala-cine/sala-cine.js';
import { cargarFilmoteca } from '../modulos/sala-cine/filmoteca.js';

// borrar el bloque actual "// SALA DE PROYECCIÓN" (pantalla, butacas y su interact)
const b = rb('proyeccion');
const cine = initCine({ scene, renderer, shell: false, films: cargarFilmoteca(),   // roomLights queda en false
  origin: new THREE.Vector3(b.cx, 0, b.cz), width: b.x1 - b.x0, depth: b.z1 - b.z0, height: H });
cine.colliders.forEach(c => colliders.push(c));
cine.interactions.forEach(i => interact.push(i));   // si el HUD pinta i.label en cada frame, el getter se actualiza solo
// en tick(): cine.update(dt);
// opcional: onDim: (l) => { lucesDeLaSala.forEach(x => x.intensity = base * (0.15 + 0.85 * l)); }
```

## A bordo: butacas y cartelera (`montaje.js`, `cartelera.js`)

Es una extensión de la nave unificada. `integracion.js` sigue creando la sala; esto cambia lo que pasa al sentarse. Se monta con una línea en `unificada/extensiones.js`, detrás de la de las recreativas:

```js
{ id: 'sala-cine', nombre: 'Butacas del cine', entrada: '../modulos/sala-cine/montaje.js' },
```

Si falla o no está, queda la butaca de `integracion.js`. `dispose()` la devuelve.

| | teclado | dedo |
|---|---|---|
| Cartelera | `C` | «Cartelera» |
| Película anterior / siguiente | `←` `→` | `‹` `›` |
| Proyectar o parar | `Espacio`, `Intro` | «Proyectar», «Parar» |
| Levantarse | `E`, `W` `A` `S` `D`, `↑` `↓`; `Esc` si el ratón no está capturado | «Levantarse» |

- **Encuadre.** La pantalla se ve entera y recta en cualquier ventana, en el hueco que dejan los mandos (`hueco()`), también con la cartelera abierta o en un móvil vertical. La cámara mira de frente y lo que se corre es la lente: `camera.view` a mano (`setViewOffset` cambiaría `aspect`) más `camera.zoom`. Lo respeta todo lo que use la matriz de proyección entera. La niebla (`iluminacion/volumetricos.js`), el sombreado de contacto (`iluminacion/pantalla.js`), el descarte de salas (`unificada/visibilidad.js`) y los bocadillos (`tripulacion/motor.js`) usan solo su escala; con el desplazamiento de aquí, comparado en calidad alta, no se nota.
- **Mirada.** Si se va un poco, vuelve sola a los dos segundos. Si miras a otro lado, o al reloj de la muñeca, la lente pasa a ser la de la nave.
- **Mandos.** Con la película en marcha se retiran a los 3,4 s; una tecla, el ratón o un toque los saca.
- **Avisos de la nave.** Mientras estás sentado se recolocan por CSS para no tapar la película: los breves debajo, los logros encima y en una línea. Ese CSS cuenta con `#mk-toasts`, `.mk-toast`, `.lg-avisos` y `.lg-aviso`; si cambian de nombre, los avisos salen donde siempre.
- **Cartelera.** `crearCartelera({ films, alElegir, alProyectar, alCerrar, cartel })` no sabe nada de la nave ni de Three: es un panel de HTML con las películas por nota, década o título, y un buscador (título, director, género o año). Un clic enseña la película en la pantalla y otro la proyecta. Los pósters salen de las láminas de `filmoteca/` y solo se piden los que están a la vista. Las fichas se hacen en ratos libres al sentarse; abrirla la primera vez son 14 ms.
- **Lo que pone al sentarse:** `data-mc-butaca` (`sala` o `pelicula`), `data-mc-quieto` y `data-mc-cartelera` en `<html>`, y `player.seated` y `player.eye`. Si te teletransportan, cambia el modo o la sala, te levanta.

**Trampas.**

- El dedo que toca «Usar» produce luego un clic, y cae en lo que acabe de aparecer debajo: en vertical, «Levantarse» te levantaba nada más sentarte. La barra solo hace caso a los clics que empiezan en ella.
- Los logros, sentado, van pegados a un lado y con ancho fijo, no centrados con `transform` ni a la medida del texto: a medio píxel, Chrome le pide a Windows otros programas para pintarlos, justo al empezar la película. Por lo mismo, el aspa del buscador es un botón propio y no la del navegador.

## Rendimiento

- **Dos lienzos para la pantalla.** La película se pinta en uno que lleva la gráfica (`scrC`), porque cambia 24 veces por segundo. La pantalla en reposo se pinta en otro con el procesador (`restC`), igual que los pósters: un lienzo de la gráfica que se estrena mientras la nave carga obliga a Chrome a preparar sus programas detrás de todos los sombreadores de la nave, y en Windows la imagen se paraba de 1 a 3 s.
- **Pantalla en reposo.** El lienzo de la pantalla (1280 × 544) solo se pinta y se sube a la gráfica cuando cambia algo: otra película, el póster que llega o el fotograma. El fotograma entra fundiendo, y el fundido lo hace la gráfica: se guarda lo que se ve (`tHeld`), se pinta lo nuevo una vez y `uHeld` baja de 1 a 0. Repintar el lienzo en cada paso eran 24 subidas de 2,7 MB nada más entrar en la sala. Lo que se mueve, las estrellas y el aviso que late, son dos piezas aparte delante de la pantalla y las mueve la gráfica. Antes se subía entero 30 veces por segundo.
- **Tráiler.** Se pinta a 24 fotogramas por segundo, como el cine, y no en cada frame. El grano y la viñeta los pone el material de la pantalla (`cine:pantalla`), y los tintes, degradados y rótulos se calculan una vez por película.
- **Pósters.** Llegan por láminas, seis o doce de golpe, pero se pintan de uno en uno. Mientras, el marco enseña una lámina lisa con el color de la película y se enciende cuando el suyo está listo. Se liberan con la caché LRU.
- **Nada de `getImageData` sobre un lienzo que dibuja la gráfica**: obliga a esperarla y con seis pósters seguidos era un parón de casi medio segundo. El grano es un mosaico que se repite. La luz y el haz se tiñen con el color de cada escena sin leer píxeles; solo con un tráiler en vídeo se mide un lienzo de 4 × 2 px cuatro veces por segundo.
- **El haz y el polvo se estrenan con la sala**, dibujados sin fuerza, para que su sombreador no se compile al encender el proyector.
- Butacas con `InstancedMesh` (5 llamadas de dibujo para todas). Solo una luz puntual dentro de la nave.
- **Telones y butacas, un solo sombreador.** Los telones llevan las dos caras en la geometría y se dibujan como un ejemplar suelto (`InstancedMesh` de 1) para usar el mismo terciopelo que las butacas: en Windows, compilar otro cuesta 0,6 s. Las piezas de metal y de luz de las butacas tienen su propia copia del material, porque un material repartido entre mallas sueltas y con instancias obliga a Three a rehacer sus cuentas en cada fotograma.
- Las imágenes se piden por láminas (unos 180 KB de pósters o 150 KB de fotogramas cada una) y el fotograma de una película solo se pide cuando lleva un momento elegida o se enciende el proyector.

**Trampa.** Las caras del haz se ven a menudo casi de canto. Ahí, con suavizado de bordes, la gráfica saca sus `varying` fuera de su intervalo, y un `pow` de ese valor daba un píxel infinito que el resplandor convertía en una mancha o en un cuadro negro. Van con `centroid varying` y `clamp`; si se toca ese sombreador, hay que dejarlos.

## Encaje en la nave

Las butacas quedan sobre gradas de 20 cm solo bajo los bloques; los pasillos están a ras de suelo, así que el andar en primera persona de la nave no necesita cambios. Para «sentarse» fuera de la nave unificada, mover la cámara a `cine.seats[k]` y mirar a `cine.screen.center`; a bordo lo hace `montaje.js`.
