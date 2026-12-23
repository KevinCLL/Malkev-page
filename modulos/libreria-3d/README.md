# Librería 3D · módulo para La Malkevnia (v2.1)

La biblioteca real de Malkev en 3D: 127 libros de Goodreads y 100 series de manga de AniList (export de la POC), en tres muebles tipo Billy (80 × 202 × 28 cm) y a escala real. Cada lomo se genera desde su portada (color dominante, título, autor y sello). Al tocar un libro sale de la balda, flota delante de ti con su portada en grande y se le puede dar la vuelta.

Demo: https://claude.ai/artifact/FHe2J8MnSAThPQmXCYhD9b

## Montarla en la nave unificada

La nave ya monta la librería desde `integracion.js` y **no hay que cambiar nada ahí**. Para que se comporte como en primera persona, añade esta línea a `unificada/extensiones.js` (grupo «a bordo») y reconstruye:

```js
{ id: 'libreria-3d', nombre: 'Biblioteca', entrada: '../modulos/libreria-3d/montaje.js' },
```

`montaje.js` usa la librería que la nave deja en `M.modules.libreria` y le añade:

- El libro que apuntas con la mirilla asoma de la balda y el aviso dice su título: «Sacar «Ready Player One»».
- Con el libro en la mano: arrastrarlo lo gira, tocarlo o `F` le da la vuelta, `←` `→` pasan al de al lado, y `E`, `Esc`, «✕» o un clic fuera lo devuelven. Un clic en otro lomo lo cambia por ese.
- En pantallas pequeñas, los rótulos de la nave se apartan mientras lees la ficha.

Si se quita la línea, la librería sigue funcionando como antes. Probado con la build de la nave del 23-12-2026, en escritorio y en móvil, sin errores de consola. Añade 20 ficheros y 8,1 MB a la build (las 19 láminas de portadas grandes solo se descargan al sacar un libro).

## Ficheros

| Fichero | Qué es |
|---|---|
| `libreria-3d.js` | El módulo. Solo importa `three` (el del import map; probado con 0.160.0). |
| `libreria-datos.js` | `LIBROS` (227) y `ATLAS`. Datos reales. Lo genera `build.py`. |
| `portadas.jpg` | Atlas de portadas pequeñas para las estanterías (128 × 192 por portada, 2 MB). |
| `portadas-hd/00…18.webp` | Láminas con 12 portadas grandes cada una (400 × 600 por portada, 8,1 MB en total). Se descarga solo la del libro que sacas. |
| `montaje.js` | Extensión para la nave unificada (arriba). |
| `index.html` | La sala de demo: suelo, pared, ojo de buey, sillón, filtros y buscador. |
| `build.py` | `python3 -I build.py coleccion.json CARPETA_SALIDA [CACHE]` regenera datos, atlas y láminas. `coleccion.json` está en la rama `claude/project-thread-6obski`, carpeta `poc/`. |

Las portadas van en local porque el CSP de los Artifacts bloquea imágenes de Goodreads y AniList, y porque WebGL necesita CORS.

## Uso en cualquier escena

```js
import { crearLibreria } from './modulos/libreria-3d/libreria-3d.js';
import { LIBROS, ATLAS } from './modulos/libreria-3d/libreria-datos.js';

const lib = crearLibreria({
  libros: LIBROS, atlas: ATLAS,
  atlasUrl: './modulos/libreria-3d/portadas.jpg',  // portadas-hd/ se busca a su lado
  contenedor: document.body,                       // opcional: monta la ficha HTML propia
  onSelect: libro => {},                           // libro al sacarlo, null al devolverlo
});
lib.init({ scene, camera, renderer });
lib.group.position.set(x, 0, z);                   // suelo en y = 0, centrada en x, frente hacia +z
await lib.listo;                                   // opcional: atlas y fuentes cargados

lib.update(dt);                                    // en el bucle, dt en segundos
lib.dispose();                                     // al salir: lo libera todo
```

Mide 2,5 m de ancho, 2,14 de alto y 0,28 de fondo. Para el choque basta un rectángulo de ±1,3 m de ancho.

## API

`crearLibreria(opciones)`:

| Opción | Por defecto | |
|---|---|---|
| `libros` | — | Lista de libros (forma abajo). No se modifican. |
| `atlas`, `atlasUrl` | — | `ATLAS` y la URL de `portadas.jpg`. Sin ellos, las portadas usan el color del lomo. |
| `portadasHD` | `true` | Portada grande para el libro en la mano y la ficha. Con `false`, o si la lámina no carga, usa la pequeña. |
| `contenedor` | — | Elemento donde montar la ficha HTML. Sin él, pinta tu panel con `onSelect`. |
| `onSelect(libro, origen)`, `onHover(libro)` | — | `origen`: `'puntero'`, `'usar'`, `'teclado'` o `'api'`. |
| `luces` | `true` | Una luz puntual sobre las estanterías. Con `false` ahorra una luz a toda la escena; los libros se siguen viendo por los LED de las baldas. |
| `hologramas` | `true` | Los «por leer» se ven como hologramas. |
| `deCara` | `true` | Algún libro de cada balda enseña la portada. |
| `destacados`, `rotuloDestacados` | los que traen `destacado: true`, `'DEL CAPITÁN'` | Ids que se exponen de frente al principio de su sección. |
| `densidadLomos` | `2000` | Píxeles por metro de los lomos (600 a 3000). Con 1000 gastan la cuarta parte de memoria. |
| `movimientoReducido` | ajuste del sistema | Sin balanceo y con transiciones rápidas. |

Devuelve:

- `group`, `dimensiones` (`{ ancho, alto, fondo, modulos }`), `libros`, y `abierto` (el libro en la mano o `null`).
- `listo`: promesa que se cumple con el atlas cargado (o fallido) y las fuentes listas.
- `init({ scene, camera, renderer, domElement, contenedor, eventos })`: se puede volver a llamar para cambiar la cámara o los eventos (pasa siempre `eventos`: si falta, vuelve a `true`). Valores de `eventos`:
  - `true` (por defecto): clic, arrastre, hover y teclado en el canvas. Para un visor con ratón libre, como la demo.
  - `'mano'`: solo escucha mientras hay un libro en la mano. Es el modo para pointer lock: sin libro, los clics siguen siendo de la nave.
  - `false`: nada, todo por la API.
- `update(dt)`: animaciones.
- `apuntar(raycaster, alcance = 4)`: punto de mira. Hace asomar el libro bajo el rayo, avisa a `onHover` y lo devuelve; `apuntar(null)` lo suelta. A más de `alcance` metros no cuesta nada.
- `pick(raycaster)`: el libro bajo el rayo o `null`, sin tocar nada. Los muebles tapan.
- `usar(raycaster)`: lo saca; si es el que tienes en la mano, le da la vuelta.
- `abrir(id)`, `cerrar()`, `siguiente(±1)`, `girarMano(radianes)`.
- `filtrar({ tipo: 'todos'|'libro'|'manga', estado: 'todos'|'leyendo'|'leido'|'pendiente', texto })`: apaga los que no coinciden y adelanta los que sí. Devuelve cuántos coinciden; `coincidencias()` los da en orden de estantería.
- `dispose()`.

Teclas con un libro en la mano (`true` y `'mano'`): `Esc` lo devuelve, `←` `→` pasan de libro, `F` le da la vuelta. Mientras haya uno conviene parar los controles de cámara desde `onSelect`.

La ficha es un `role="dialog"` en la capa 45. El foco entra en ella al abrirse y vuelve a donde estaba al cerrarla.

Forma de cada libro: `{ id, tipo: 'libro'|'manga', titulo, autor, anio, nota, estado, color, portada, hd, serie?, paginas?, capitulosLeidos?, capitulos?, origen?, tituloOriginal?, goodreads?, anilist?, destacado? }`. `portada` y `hd` son sus índices en el atlas y en las láminas.

## Para quien toque los materiales o la luz

- Los libros usan `onBeforeCompile` y `customProgramCacheKey` (`lib3d21-…`). Si envuelves los materiales de la escena, **llama también a su `onBeforeCompile`** y conserva su clave; si no, todos los lomos salen iguales.
- Los hologramas son dos pasadas: `libros-profundidad` (solo profundidad, `renderOrder` 1) y la aditiva (`renderOrder` 2). No pongas nada transparente entre medias.
- El libro de la mano se ilumina casi solo, para que la portada se lea en salas oscuras. La luz propia baja al 55 % mientras hay uno abierto.
- El libro de la mano encoge hacia la cámara si tienes un mueble o una pared muy cerca, así que no la atraviesa. Vale cualquier `camera.near`.

## Qué hay en las estanterías

- **Lomos a escala**: grosor según páginas, altura por serie (todo Mundodisco mide lo mismo) y tapa dura en los altos. Los títulos en español van de abajo arriba y los ingleses de arriba abajo.
- **Manga**: tomo B6 con sigla vertical (マンガ, 만화, 漫画). Los japoneses se encuadernan a la derecha; manhwa y manhua, a la izquierda.
- **Estados**: los leídos en rústica tienen el lomo marcado, los que estás leyendo llevan un marcapáginas azul y los que están por leer son hologramas sobre una tira proyectora. Una etiqueta en el canto dice qué hay en cada tramo.
- **Colocación**: pilas tumbadas, libros inclinados que se apoyan de verdad en el de al lado, sujetalibros, plantas, cohetes y cristales. Baldas con LED que bañan el fondo.

## Rendimiento

Medido con `renderer.info` y tres montajes seguidos:

- 44 llamadas de dibujo y 14.500 triángulos con un libro abierto y hologramas (33 llamadas sin hologramas ni luz propia).
- `update`: 0,01 ms quieta y 0,03 ms con un libro en la mano. `apuntar`: 0,2 ms cerca y nada de lejos. Crearla cuesta unos 300 ms.
- `dispose()` deja 0 geometrías, 0 texturas y 0 programas.
- 600 acciones al azar (abrir, cerrar, pasar, filtrar) sin errores y con todos los libros de vuelta en su sitio. Ningún libro se cruza con otro ni se sale del mueble.

Las medidas de tiempo son de CPU, en un equipo sin tarjeta gráfica.

## Cambios

**v2.1**: `montaje.js` para la nave; las portadas grandes pasan de 227 ficheros a 19 láminas (desaparece `portadasDir`, llega `portadasHD`); `deCara`, `densidadLomos` y `destacado` en los datos; tecla `F`; alcance en `apuntar`. Arreglado: un libro duplicado al volver atrás muy rápido, el libro de la mano atravesando el mueble de cerca, hologramas ilegibles unos sobre otros y, en el móvil, un toque que abría el libro de al lado.

**v2**: la v1 tenía la misma API (`crearLibreria`, `init`, `update`, `pick`, `usar`, `abrir`, `cerrar`, `filtrar`, `dispose`, `abierto`, `dimensiones`). La v2 añadió `listo`, `apuntar`, `eventos: 'mano'`, `siguiente`, `coincidencias`, `girarMano` y `hologramas`, y bajó de unas 700 llamadas de dibujo a unas 40.
