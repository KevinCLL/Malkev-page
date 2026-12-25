# Pruebas de la cartografía estelar

Guiones de Playwright con Chromium. No viajan a la build de la nave (`construir.py` se salta las carpetas `pruebas`).

Preparar una carpeta de trabajo `t/` con estos ficheros, `node_modules/three` (la 0.160.0) y `modulos/sistemas-estelares`, `modulos/planetas-procedurales` y `modulos/mundos-exoticos` dentro (copias o enlaces). Servirla en el puerto 8931 (`node servidor.cjs 8931`), y una copia de la build de la nave en el 8933 (`PUERTO=8933 node nave.cjs consola`).

`test.html?nave=1` carga cada sistema como la nave, dentro del propio fotograma; sin eso, como la página suelta, un momento después. Los guiones que miden el cruce de un agujero de gusano ya lo llevan. Con `PUERTO=8932` delante, casi todos miran en otro puerto: sirve para comparar dos carpetas de trabajo. Con `PARALELO=1`, el navegador de aquí compila los sombreadores en segundo plano, como en Windows; sin eso, `isReady()` dice siempre que sí.

| Guion | Qué comprueba |
|---|---|
| `construye.cjs c 120` | Monta 120 sistemas sin pintarlos: errores y posiciones imposibles. Con `EXO=1` delante, con los mundos exóticos registrados, como en la nave (vale también para `masa.cjs` y `shot.cjs`). |
| `masa.cjs s 40 media` | Pinta sistemas seguidos durante 40 s. |
| `saltos.cjs` | Cuánto tarda cada salto, si se sueltan geometrías y texturas, saltos pisados y cierre a media carga. |
| `cruza.cjs` | Cruzar el agujero de gusano, volver atrás y la hoja de destinos. |
| `movil.cjs 390 780 mo gargantua` | Interfaz en el móvil (`844 390` para tumbado). |
| `nave.cjs consola` / `nave.cjs enlace` / `nave.cjs cruce` | Dentro de la nave (sin su cinemática, `?intro=0`): abrir, Esc, volver, orden del ordenador, enlace directo; y cruzar dos agujeros de gusano seguidos y viajar a otros dos sistemas (`VIAJES=margarita,crisol`), con lo que se para la página y lo que se tarda entre una imagen y la siguiente. Con `FOTO=0` delante no hace la captura del puente, que aquí puede tardar más de un minuto. |
| `entra.cjs` | Dentro de la nave, desde que se pulsa la consola hasta que se ve el sistema: cuánto tarda cada paso, los huecos entre imágenes con lo que tapaba la cortina en cada uno, y lo que para la página. `PUERTOS=antes:8933,ahora:8934` compara dos copias, `VECES=4` las alterna y `PERFIL=1` dice en qué función se va cada parón. |
| `entra.cjs prisas` | Salir, pedir otro sistema (también con un enlace de la web) o dar con uno que no se deja montar cuando aún se está entrando. Tiene que acabar donde toca y poder abrirse otra vez. |
| `mudos.cjs nave` / `mudos.cjs carto` | Lo que en Windows no se pinta y no da error: entra en cada viaje de la nave (o en cada destino de la cartografía suelta) y lista los avisos de WebGL que salen. Con `DEPURAR=1`, también los del compilador, con la línea de HLSL de la que se queja. Aquí no sale casi nada: hay que correrlo en Windows. |
| `lista.cjs 1280x760 1 L1` | Abre «Destinos», pulsa uno y mira cómo llega: si la estrella sigue detrás en las llegadas a contraluz y si se suelta al tocar. |
| `monta.mjs s 1500` | Pide la ficha de todos los planetas de 1.500 sistemas con los mundos exóticos registrados y dice qué tipos fallan (unos segundos, sin navegador). |
| `llegadas.cjs 1280 720 s 100` | Simula las llegadas sin pintarlas y dice en cuáles se cruza algo por delante o la cámara se mete en un cuerpo. Sin prefijo ni número, los veinte destinos. `SEG=40` alarga cada una y `EXO=1` registra los mundos exóticos. |
| `secuencia.cjs 1280 720 v/ 0.5,4 crisol` | Fotos de la llegada a segundos exactos, como iría en un equipo rápido, con el cielo y los planetas ya pintados. Sin semillas, los veinte destinos. Es la buena para juzgar una primera vista; `DPR=2` para verla a tamaño de pantalla fina. |
| `delante.cjs d 400` | En los sistemas con agujero negro o de gusano, si la lente sabe qué mundos y lunas tiene delante, también los exóticos y los dobles (si no, saldrían repetidos a su lado). |
| `giro.cjs crisol B` | Elegir, girar y acercarse a una estrella que tiene otra al lado: la cámara tiene que acompañarlas. |
| `barra.cjs crisol` | Mira a diecinueve tamaños de pantalla si las piezas de la interfaz se pisan o se salen. |
| `avisos.cjs 390 780 a` | Dentro de la nave: cuánto tiempo tapan el mapa los avisos de logros y del diario. |
| `nave-igual.mjs` | Que los destinos sean el mismo sistema con los mundos exóticos y sin ellos. |
| `compara.mjs <carpeta> <carpeta>` | Qué nombres y tipos cambian entre dos copias del módulo, por ejemplo entre lo subido y lo nuevo. |
| `hechos.mjs` | Lo que hay de verdad en cada destino, para contrastar su texto. |
| `fichas.cjs crisol eclipse` | El texto de todas las fichas de un sistema, para leerlo de corrido. |
| `palabras.mjs ciudad 30` | Busca, entre 800 palabras, sistemas con un tipo de mundo (`ciudad`, `roseta`, `contacto`, `triple`, `mineral`, `civ`…): candidatos a destino. |
| `mano.cjs` | El montaje sin la capa unificada y en calidad baja. |
| `pubtest.cjs` (con `python3 csp.py <carpeta>`) | La página del artefacto dentro de un marco aislado y con su política de contenido. |
| `adapta.cjs` | La página suelta: portada, resolución que baja sola en un equipo lento y «Al azar». |
| `mini.cjs crisol leteo` | Lo que se ve al llegar, sin interfaz, a 640×400 (`m-crisol.png`…): de ahí salen las miniaturas. |
| `destinos.py ../se/destinos.js crisol,leteo` | Rehace `destinos.js` a partir de `destinos.json`, con las miniaturas que se nombren y las que ya tenía. |
| `shot.cjs "crisol\|\|foto.png\|3000"` | Una captura (`W`, `H` y `C=alta` en el entorno). |

`navegador.cjs` dice cómo se abre el navegador, y lo usan todos. En Linux dibuja por software: las nebulosas tardan varios segundos en aparecer y los fotogramas por segundo no dicen nada de un equipo real.

`regre.sh` pasa catorce de estas pruebas seguidas (unos quince minutos) y deja el resumen en `regre.txt`.

## Cuadrados negros, tirones y esperas

Para comparar dos copias del módulo, se ponen las dos en `modulos/` y se nombra la carpeta (`se`, `se2`…).

| Guion | Qué comprueba |
|---|---|
| `pixeles.cjs 40 crisol leteo` | Recorre los cuerpos de cada sistema desde muchos sitios y busca píxeles imposibles en la imagen HDR: NaN, infinitos, negativos o disparados. Dice de qué pieza salen. Sin semillas, los veinte destinos. Por software esas cuentas no fallan, así que antes mete un guion que las hace fallar: `CUENTAS=tarjeta` (de serie), `CUENTAS=estricto` (como Chrome en Windows) o `CUENTAS=blandas` (ninguno). Un ancho y un alto impares encuentran más: `W=641 H=401`. |
| `igual.cjs se se2 2,6 crisol` | Si dos copias del módulo pintan la misma imagen a esos segundos de la llegada. Con `FOTOS=prefijo` las guarda. Unas centésimas por ciento de diferencia son ruido: salen también al comparar una copia consigo misma. |
| `tirones.cjs crisol,itaca` | Qué se queda para después de la cortina en una visita entera: sombreadores que se compilan o se estrenan, texturas y búferes que se suben, y lo que tarda el JS de cada fotograma. Lo único que tiene que salir es `horno:…`, que son los planetas afinándose. |
| `perfil.cjs vista crisol` | En qué se va el JS, función a función (`carga` en lugar de `vista`, dentro de `cargar()`). |
| `cruces.cjs 3` | Cruza el agujero de gusano varias veces, mira que no se quede nada sin soltar y lo interrumpe a media caída. |
| `pasos.cjs sistemas-estelares crisol` | Cuánto dura cada trozo al montar un sistema por partes, y de qué línea sale. Uno largo es una pieza que no cede: la imagen se para lo que dure. Sin semillas, los veinte destinos. |
| `rumbo.cjs` | Cambiar de idea a medio viaje: pedir otro sistema antes de que esté el primero, caer por un agujero y elegir otro destino, cerrar a medias, o pedir uno que no se deja montar. |
| `iguales.mjs se se2 100` | Que dos copias del módulo monten lo mismo: los destinos y cien semillas más, pieza a pieza (sitios, geometrías, copias y variables). Es la buena al reescribir algo para que cueste menos. Admite también dos carpetas `modulos` enteras. |
| `cuantos.cjs crisol se se2` | Cuántos programas se enlazan hasta que se levanta la cortina, y si alguno se repite. |
| `apaga.cjs` | Al viajar desde los botones, la imagen se apaga antes de montar el sistema; y qué pasa al pulsar dos veces, pedir otro a media espera o cerrar. |
| `atributos.cjs crisol z4` | Atributos de enteros que Direct3D no sabe leer con el sombreador ya compilado. |

### Con los tiempos de Windows

Aquí un sombreador se compila en milisegundos; en Windows, el mismo puede tardar segundos. Estos guiones hacen que el navegador de pruebas tarde lo mismo que el compilador de Direct3D:

| Guion | Qué comprueba |
|---|---|
| `espera.cjs se se2` | Cuánto se espera al entrar, al viajar, al volver y al cruzar un agujero de gusano, y dónde se para la página. Con `MUDO=1` no se dibuja nada, que es lo más parecido a una tarjeta rápida. `VECES=4` alterna las carpetas y da la mediana de cada una; `PERFIL=1` dice en qué función se va cada parón; `ENTRA=` y `VIAJA=` eligen los sistemas (`VIAJA=` vacío: solo entrar y cruzar). |
| `cruce.cjs se itaca` | Al cruzar un agujero de gusano, qué sombreadores se usan por primera vez mientras se cae, detrás del velo y ya a la vista, y cuánto se para la página por ellos. `HILOS=16` es un ordenador de dieciséis hilos; `ESTRENO=` y `LISO=`, lo que le cuesta a la tarjeta dibujar por primera vez con cada uno. |
| `cierra.cjs` | Cerrar la cartografía en distintos momentos de una llegada no deja errores, que es cuando quedan sombreadores a medias. |
| `cortina.cjs orion` | Cuándo se levanta la cortina, qué piezas faltan todavía y cuándo entran. Con `EXO=1`, como en la nave. |
| `estrenos.cjs crisol,orion` | Cuántos programas se dibujan por primera vez en cada fotograma. Después de la cortina, como mucho uno o dos. |

Se preparan así, dentro de `t/`:

```sh
cp -r /mnt/project-files/modulos/superficies/pruebas/direct3d .          # el compilador y cómo llamarlo
cp /mnt/project-files/modulos/sistemas-estelares/pruebas/direct3d/* direct3d/
cp /mnt/project-files/modulos/superficies/pruebas/rotos/tarjeta.js /mnt/project-files/herramientas/estricto/estricto.js .
chmod +x direct3d/*.sh; export D3D=$PWD/direct3d/d; direct3d/montar.sh    # antes, apt-get update
EXO=1 node programas.cjs prog                                             # la fuente de cada sombreador, en los veinte destinos
node direct3d/medir.mjs $PWD/prog                                         # los mide: direct3d/d/ms.json
node direct3d/junta.mjs prog $D3D 25                                      # los más lentos, con su pieza
```

`medir.mjs` solo mide los que no estén ya en `ms.json`, así que después de cambiar un sombreador basta con repetir las dos órdenes de en medio. Las nubes de puntos no se dejan convertir (`gl_PointCoord`): son cortas y no importan. Para medir solo las piezas de este módulo, sin abrir ningún sistema: `node piezas.cjs sistemas-estelares piezas` y `direct3d/uno.sh piezas`.

### En un Windows de verdad

Lo anterior imita los tiempos, pero no enseña lo que hace Chrome por dentro. Para eso está la rama `claude/project-thread-ziwg2y`: al subir un cambio de esta carpeta, `.github/workflows/cartografia-windows.yml` lanza en GitHub las partes de `windows.sh` que nombre su `matrix`. Usa el Chrome de la máquina con el Direct3D que no necesita tarjeta gráfica, así que los sombreadores tardan lo suyo y las cuentas imposibles dan NaN. Compara la cartografía que lleva la nave construida (`antes`) con la de esta carpeta (`ahora`, y `nave` con los nombres del canon, como irá dentro); una copia con cambios en `pruebas/variantes/<nombre>/` se mide igual.

| Parte | Qué mide |
|---|---|
| `esperas`, `exoticos` | `espera.cjs`, alternando las dos versiones cuatro veces; la segunda, con los mundos exóticos. |
| `cruce` | Entrar en Ítaca y cruzar su agujero de gusano, con `espera.cjs` y con `traza.cjs`, antes y ahora. |
| `nave` | Lo mismo dentro de la nave entera (`nave.cjs cruce`): la construida, tal cual y con la cartografía de esta carpeta. |
| `entra` | Pulsar la consola del puente (`entra.cjs`), con ventana y alternando las dos versiones. |
| `mudos-nave`, `mudos-carto`, `mudos-hlsl` | `mudos.cjs`: los avisos de WebGL en los diez viajes de la nave, en los veinte destinos y, con `DEPURAR=1`, en el puente, el universo e Ítaca. |
| `traza-ahora`, `traza-exo-ahora` | `traza.cjs`: qué tiene parado a cada hilo del navegador, con la hora desde que se levanta la cortina, y qué compila Direct3D y dónde. |
| `perfil-ahora` | `espera.cjs` con el perfil de JavaScript de cada parón. |
| `negros-ahora` | `pixeles.cjs` sin simular nada: los píxeles imposibles que salen de verdad. |

Cómo leerlo:

- Lo que de verdad congela la pantalla es lo que para `CrGpuMain`. Un `RasterDecoderImpl::DoEndRasterCHROMIUM` largo ahí es un lienzo 2D o un panel esperando a que acaben nuestros sombreadores.
- Son máquinas de cuatro hilos, y mientras Direct3D compila dejan a la página sin procesador 30-200 ms. Salen parones en llamadas que no cuestan nada (`uniform1f`): no son del código.
- En las partes `mudos-*` no debe salir ningún aviso: cada uno es algo que Direct3D no ha querido pintar. El único conocido es el X4008 (división por cero) de los programas de la nave, y no es un fallo: viene de `zb = s / m`, en `ilumSombra` del módulo de iluminación, y a esa línea no se llega con `m` a cero.
- De una máquina a otra los tiempos cambian hasta un 50 %. Dos versiones solo se comparan en la misma parte.

## La página del artefacto

Es `index.html` con una sola diferencia: importa `./sistemas-estelares/visor.js` en lugar de `./visor.js`. Va en la raíz, junto a `sistemas-estelares/` (los `.js` del módulo, sin `montaje.js`) y `planetas-procedurales/` (`planetas.js` y `nombres.js`).

Se sube con los nombres del canon, para que cada sistema se llame igual que en la nave: se copian los dos módulos dentro de una carpeta `x/modulos/`, se pasa `python3 /mnt/project-files/lore/aplicar.py x --solo sistemas-estelares,planetas-procedurales` (pone también `nombres.js`) y se suben los `.js` que hayan cambiado.
