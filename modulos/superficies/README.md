# Superficies planetarias a pie

Baja en la Libélula, la lanzadera de La Malkevnia, a cualquier planeta del proyecto y explóralo andando en primera persona. El paisaje sale
de la semilla y de los datos del planeta: mismo planeta, mismo paisaje, siempre.

Terreno procedural con detalle progresivo hasta el horizonte, cielo y atmósfera con los colores del planeta (soles, lunas,
anillos, auroras, nubes que dan sombra), día y noche, agua, lava o hielo, vegetación y rocas distintas en cada mundo,
gravedad propia y una plataforma con la nave esperando para volver. Los mundos exóticos tienen reglas propias: ciudad sin
fin, ajedrez, tinta china, papel plegado, bloques, máquina, metal, cristal…

**Fauna** con especies distintas en cada planeta: manadas que pastan, te miran y huyen (o se te acercan), reptantes, aves,
mantas, bandadas, medusas flotantes, colosos y leviatanes que saltan del agua. **Clima** que cambia solo: lluvia que moja el
suelo y deja charcos, nevadas, ventiscas, tormentas de arena, niebla, calima, ceniza y tormentas con rayos ramificados.
**Cuevas** en todos los planetas con suelo natural: una entrada en la ladera, un túnel, una sala grande con lago y otra al
fondo que guarda la pieza mayor. Hay grutas con hilos de luz, bosques de setas gigantes, geodas con vigas de cristal,
cuevas de hielo, tubos de lava y minas en los mundos de metal. La luz sale de lo que hay dentro, el lago refleja el techo y
por la sima se puede caer y volver a salir volando. La brújula marca la más cercana.
**Sonido** sintetizado, sin ficheros: viento, lluvia, orilla, pisadas según el suelo, truenos que llegan más tarde cuanto
más lejos cae el rayo y una voz para cada especie.

**Demo:** <https://claude.ai/artifact/DoLzgKD3Zv7by6Y7B5TSUV> (artefacto privado): 17 destinos con foto, cualquier semilla y los 74 tipos de
planeta. Un enlace como `#tundra--pino` abre ese mundo.

## Ficheros

| Fichero | Qué es |
|---|---|
| `superficies.js` | El módulo, en un solo fichero ES. **Generado**: no se edita, se construye con `./build.sh`. |
| `montaje.js` | Extensión para la nave unificada (`export default montar(M)`). |
| `retrato.js` | Pinta con el procesador un planeta visto desde el espacio, a partir de su perfil. Lo usa la tarjeta del planeta del ventanal, que cambia en cada viaje y no puede traer foto. |
| `fotos/destinos.webp` | Lámina con las miniaturas de los destinos que ofrece la lanzadera, hechas dentro del propio juego. |
| `src/` | Las piezas del módulo, en orden. Es lo que se edita. |
| `build.sh` | Une `src/` en `superficies.js`. |
| `pruebas/` | Fotos automáticas, recorrido completo y comprobación de fugas. No viaja con la nave. |
| `demo/` | La página de la demo (solo en la rama del repositorio). `demo/empaquetar.sh <carpeta>` la junta con los módulos, lista para publicar; `demo/fotos.py` saca las fotos. |

Depende solo de Three.js 0.160.0 con el importmap de siempre (`three` y `three/addons/`). `montaje.js` usa además
`../controles-moviles/` y `../planetas-procedurales/`.

## Uso rápido

```js
import { explorar } from './superficies.js';
const vista = await explorar(canvas, 'mi-semilla-o-planeta', { onReturn: () => vista.dispose(), onCarga: (k, texto) => {} });
vista.start();   // stop() para pausar el bucle, dispose() para cerrar y liberar todo
```

`explorar` crea el renderer, el bucle, la carga con progreso y la resolución adaptable (`rendimientoPropio: true`).
Con `explorar` la página no se para mientras carga: el montaje va por pasos y los sombreadores se compilan en paralelo,
de pocos en pocos, mientras sale el terreno. Para meterlo en una escena que ya existe:

```js
import { init } from './superficies.js';
const sup = init(renderer, scene, camera, planeta, { onReturn });
await sup.ready;              // hay que seguir llamando a update() mientras carga
await sup.precalentar(k => {}); // compila todo y sube las texturas antes de enseñar nada; k va de 0 a 1
sup.update(dt);               // mueve y pinta (render: false para pintar tú)
sup.dispose();                // devuelve renderer, escena y cámara como estaban
```

`planeta` admite: una semilla (texto), la meta de `planetas-procedurales` o de `mundos-exoticos`, `{ meta, visual }`,
un planeta del vuelo libre o de `universo-3d`. Si la meta trae `superficie: { arq, suelo, paleta, flora, rocas, fauna,
liquido, particulas, clima, relieve, rugosidad, niebla, cielo }`, manda sobre lo que se deduciría.

`perfilSuperficie(planeta)` devuelve el perfil sin montar nada, o `null` si no hay dónde posarse.

### Opciones

| Opción | Para qué |
|---|---|
| `calidad` | `'alta'`, `'media'` o `'baja'`. Sin ella: media en pantallas táctiles, alta en el resto. |
| `hora` | Hora local al llegar (0 a 24). Si no se dice, la última de la tarde, hasta las 16,6, en la que a la plataforma le queda un minuto de sol al bajar de la lanzadera. `escalaTiempo`: horas locales por segundo real. |
| `llegada: 'directa'` | Sin la secuencia de aterrizaje. |
| `onReturn({ perfil })` | La nave ha despegado: toca cerrar. |
| `cancelado()` | Solo en `explorar`. Se pregunta en cada respiro de la carga; si devuelve `true`, lo desmonta todo ahí mismo. |
| `onEvento(tipo, datos)` | `estado`, `listo`, `aterrizado`, `descubrimiento { nombre, clase, hito, total, van }`, `clima { tipo, texto }`, `cueva { nombre, tema }`, `regreso`. |
| `estrella`, `visual` | Color de la estrella y uniforms del planeta visto desde el espacio, para que cuadren los colores. |
| `controles` | El módulo `controles-moviles` (su espacio de nombres) para el joystick táctil. |
| `avisar` | `(texto) => {}`: quién enseña los avisos breves («Empieza a llover»). En la nave es `M.hud.toast`, y así salen en la misma pila que los suyos. Sin ella los pinta la propia interfaz, con el mismo aspecto. |
| `audio` | `{ contexto, ambiente, efectos, musica }`: el AudioContext y las salidas de la nave. Sin él, crea el suyo al primer gesto. |
| `hud: false`, `sonido: false`, `render: false` | Quitar la interfaz, el sonido o el pintado propio. |
| `cuevas: false` | Sin cuevas (la carga baja entre 0,1 y 0,3 s). |
| `botonVolver: true` | Botón «Volver a la nave» propio (la nave unificada ya pone el suyo). |

### En marcha

`sup.setHora(h)`, `sup.setVelocidadTiempo(k)`, `sup.setClima('tormenta')` (los que admite cada mundo están en `sup.climas`;
con `null` vuelve a su aire), `sup.clima` (qué tiempo hace), `sup.teletransportar(x, z)`, `sup.densidad(0,4 a 1)`,
`sup.volver()`.

### Mandos

Los mismos de la nave: WASD o flechas, Mayús para correr, ratón para mirar, E para usar y escanear. Además Espacio salta
(mantenido, propulsor dorsal), F linterna, T acelera el tiempo, L despega y H enseña la ayuda. En táctil, joystick,
arrastre y botones.

## En la nave unificada

`montaje.js` abre el modo `superficie` con `M.modos.entrar` y deja `M.superficies = { bajar(planeta, op), puedeBajar,
perfil, destinos(), cerrar(), abierta, instancia }`. Se llega desde la lanzadera del puente, el planeta de proa, las fichas
del universo, del vuelo libre, de la cartografía estelar y del atlas de mundos exóticos, la orden `superficie <semilla>` del
ordenador y los enlaces `#superficie` y `#superficie-<semilla>`. Emite `land` al aterrizar y `landmark` al catalogar un hito o entrar en una cueva.

El planeta empieza a cargar en cuanto se pide, en un lienzo que todavía no está en la página, mientras la nave funde a negro (0,6 s). Cuando la nave
crea el modo, ese lienzo se cuelga donde toca. Si se sale a mitad de la carga, `cancelado` la para y no queda nada en marcha.

## Pruebas

```sh
export DEPS=…/node_modules/three/ PUERTO=8790     # node pruebas/server.mjs <raíz> 8790 sirve los módulos
node pruebas/andar.mjs "seed=malkevnia&tipo=vergel"   # aterrizar, andar, saltar, nadar, escanear, despegar y cerrar
node pruebas/fugas.mjs "seed=malkevnia&tipo=vergel"   # abrir, pintar, cerrar y volver a abrir: la memoria vuelve a cero
node pruebas/fauna.mjs "seed=malkevnia&tipo=vergel"   # dos minutos de vida animal: nadie se mete en el agua ni gira a saltos, y reaccionan
node pruebas/cueva.mjs "seed=rocio&tipo=vergel"      # entrar andando, llegar al fondo, salir por la boca, caer por la sima y salir volando
node pruebas/sonido.mjs "seed=malkevnia&tipo=vergel"  # graba cada sonido sin tarjeta y mira que suene, no sature y se calle
node pruebas/demo.mjs <carpeta de capturas> todo        # la demo entera: elegir, semillas, bajar, cancelar, volver, móvil
node pruebas/interfaz.mjs <carpeta de capturas>         # la interfaz a pie con el dedo, en siete tamaños de pantalla: qué cajas se pisan. Un aviso o la indicación sobre la ficha valen, que duran segundos y se leen encima
TAM=390x844 node …/humo/visita.cjs <url de la nave> --movil --preset bajo --guion pruebas/a-bordo/dedo.cjs   # el viaje entero dentro de la nave y solo con toques
SEG=32 node …/humo/visita.cjs <url de la nave> --ancho 1280 --alto 720 --guion pruebas/a-bordo/avisos.cjs   # al aterrizar, que no se pisen los avisos de la nave, los del planeta y los logros. Con JUEGO=1 SEG=75 sigue hasta despegar
node pruebas/datos.mjs [semillas]                      # el perfil de todos los tipos de mundo: ni números rotos ni una lista donde va un número. Pásala cuando cambien los generadores
node pruebas/direct3d/ronda.mjs /tmp/r "seed=rocio&tipo=vergel&cal=media"   # qué sombreadores se compilan, cuándo, y si alguno para la página
TODO=1 node pruebas/direct3d/tirones.mjs "seed=rocio&tipo=vergel&cal=media" # con lluvia, noche, cuevas y despegue: qué se dibuja por primera vez tarde
N=150 node pruebas/rotos/rotos.mjs "seed=rocio&tipo=vergel&cal=media"      # píxeles rotos: el navegador falla como una tarjeta de verdad, y dice qué material los pinta
node pruebas/rotos/destellos.mjs "seed=rocio&tipo=vergel&cal=media"        # la bajada fotograma a fotograma: lo que se pone negro un instante y los huecos sin pintar
node pruebas/rotos/numeros.mjs "seed=rocio&tipo=vergel"                    # la visita entera sin pintar, en 15 s: que ningún número que va a la tarjeta sea NaN
node pruebas/dentro.mjs "seed=pino&tipo=tundra"                            # anda contra cada clase de planta, roca y ruina: la cámara no acaba dentro de ninguna
node pruebas/negro.mjs "seed=rocio&tipo=vergel&cal=media"                  # con el bucle en marcha: cambiar de resolución o de ventana no enseña ningún fotograma negro
node pruebas/saltos.mjs "seed=rocio&tipo=vergel&cal=media"                 # un minuto corriendo sin pintar: qué fotogramas dan demasiado trabajo a JavaScript, y qué función se lo da
node pruebas/carga.mjs "seed=rocio&tipo=vergel&cal=alta&sonido=1"        # la carga: cuánto dura cada fase y qué función hay detrás de cada parón de la página
node pruebas/traza.mjs "seed=rocio&tipo=vergel&cal=alta&sonido=1"        # la carga por dentro del navegador: qué hace cada hilo, y cuál tiene parada la pantalla
pruebas/windows.sh cortina-1|cortina-2|topes-1|perfil|traza                # la carga en un Windows de GitHub, contra una versión anterior. Se lanza sola al subir un cambio en los ficheros `windows.*`
pruebas/hoja.sh salida.jpg 960 540 "nombre|seed=malkevnia&tipo=vergel&hud=1|[{\"n\":\"a\",\"x\":60,\"z\":60}]"
```

## Trampas conocidas

- En Windows, Chrome traduce los sombreadores a Direct3D, y ese compilador copia dentro cada llamada a función y despliega cada bucle. El horno de texturas, que era un
  solo programa con los 14 suelos y cinco llamadas a la altura, tardaba más de un minuto con la página parada. Ahora hay un programa por suelo (`#define MODO`), la altura
  se calcula una vez por píxel y el relieve sale en otra pasada, con los bucles empezando en `uCero`. En Linux no se nota nada: hay que medirlo con `pruebas/direct3d/`.
- Un programa que se pide por primera vez al pintar para la página. `adelantar()` los pide todos antes, incluidos los de sombra y los del postproceso; si se añade un
  objeto a la escena después de `init()`, su material no estará compilado. `pruebas/direct3d/ronda.mjs` avisa de los que lleguen tarde.
- Pedir los cincuenta de golpe tampoco conviene: en Windows ocupan los hilos del procesador y la página espera su turno, parada en la línea que toque, hasta en leer el reloj. `adelantar(8)` solo
  pide los que quepan para tener ocho en marcha, y la carga la llama en cada vuelta con la mitad de los hilos. En un Windows de cuatro hilos, y comparado con
  pedirlos todos: con dos en marcha, un 20 % menos de parones y un 8-10 % más de carga; con uno, vez y media de carga y los mismos parones que con dos; con tres, casi todo igual. El mínimo es tres.
- Three pinta las sombras antes de contar las luces. En una escena que nunca ha pasado por `compile()` ni se ha pintado, la primera imagen pide otro programa de sombra, para cero luces, que nadie había compilado.
- Compilado no es listo: la tarjeta termina de preparar un programa la primera vez que lo dibuja. Lo que empieza escondido (la lluvia, los rayos, las cuevas, la sombra de un
  animal) daba el tirón a mitad del paseo. `estrenar()` dibuja una pieza de cada programa durante la carga, de tres en tres, y `despejar()` espera a la tarjeta entre tanda y
  tanda para que la barra se mueva. `pruebas/direct3d/tirones.mjs` recorre el planeta y dice qué se ha dibujado tarde y cuánto tarda cada fotograma.
- Three pregunta por las variables de un programa la primera vez que lo usa, y la tarjeta no contesta hasta acabar lo que ya tiene encargado. Con tres programas nuevos por tanda, cada uno esperaba
  a que se dibujase el anterior. `preguntar()` lo pide todo junto antes del primer dibujo: en Windows el parón más largo de la carga bajó de 0,33 a 0,13 s.
- La nave fija la capa de los mandos táctiles con una regla suya (`html .cm-root`, a 20) y el viaje va en la 30: con pedir otro `zIndex` al crearlos
  no basta, y los botones quedaban debajo del planeta. Se pone en el `style` de la caja. En la demo suelta no se nota; `interfaz.mjs` con `NAVE=` lo mira.
- La misma semilla da otro mundo si no se dice el tipo: los enlaces de la lanzadera llevan `tipo--semilla` (`#superficie-desertico--oasis`).
- Lluvia, nieve y arena tienen que ser más claras que el horizonte: del mismo color no se ven.
- Un sonido corto se pierde bajo el viento si va al mismo nivel: `sonido.mjs` compara cada uno con el fondo, los graves con los graves y los agudos con los agudos.
- Fabricar los ruidos y el eco para la página 0,1 s. `prepararCintas()` lo hace una vez por página y a trozos, y el eco se pone en un paso suyo, porque ese no se puede partir. Las pruebas cargan
  sin sonido: para ver lo que cuesta hay que poner `sonido=1` en la dirección, o `sonido=nave` para que use un contexto prestado.
- `tipo` tiene que ser uno de los de `planetas-procedurales` (`desertico`, no `desierto`); si no existe, avisa y usa la semilla.
- Un único campo de alturas (`campo`) manda en la malla, en la colocación de todo y en las colisiones. No añadir relieve solo en el shader.
- Una cueva es un campo de distancias en una rejilla: la malla y las colisiones salen de él. Lo que se ponga dentro va en `amueblar()`; si estorba el paso, añadirlo a `solidos`.
- En lo hondo de una cueva (`cuevas.hondo`) no se pinta nada de fuera ni se rehacen las sombras. Lo nuevo que se añada al paisaje tiene que entrar en esa lista de `update()`.
- El suelo de las cuevas queda siempre por encima del nivel del mar, porque el agua es un plano infinito y se colaría dentro. En mundos llanos se levanta un cerro para que quepan (`campo.lomas`).
- Un `pow(dot, 420)` con un vector que mida 1,05 da un brillo infinito, y el halo deja la pantalla entera en negro. Todo brillo lleva tope: `clamp(dot, 0, 1)` y el color final entre 0 y 48.
- El mapa de sombras solo cubre un cuadrado de 100 a 140 m alrededor de la cámara. Lo que da sombra desde más lejos son las montañas, y esa sombra la calcula `crearSombraRelieve()`
  barriendo las alturas desde el lado del sol, en una textura que cubre todo el paisaje. Sin ella, al bajar se veía deslizarse por el suelo un cuadrado oscuro de bordes rectos.
- Antes de abrir solo se levantan los trozos de terreno que se ven al empezar a bajar. Los del sitio donde se aterriza (`jugador.sitio`) se hacen en el primer segundo de la bajada, y saltarla
  espera a que estén. En un equipo lento se siguen haciendo antes de abrir. Lo que se coloque sobre el terreno tiene que preguntar a `campo`, no a la malla.
- `montar()` es un generador para que la pantalla de carga no se quede quieta: lo que tarde más de unos 15 ms lleva un `yield` dentro, y `explorar()` decide cuándo soltar la página. La suelta con
  `respiro()` (un `MessageChannel`), porque cada `setTimeout` encadenado espera 4 ms. Mientras carga, terreno, mapa, sombra y plantas se reparten 24 ms por vuelta. `pruebas/carga.mjs` dice qué se ha pasado.
- Lo que se construye mientras se anda (terreno, mapa del entorno, plantas) comparte un presupuesto por fotograma, `Q.presupuesto`: cada uno gasta lo que deja el anterior. Un trabajo que
  no quepa tiene que poder dejarse a medias, como `alturas(limite)`, que va por filas. Hacer cuatro trozos de golpe sale más barato en total, pero se nota al correr.
- Una pieza más estrecha que una celda de la malla (una grieta, un borde) sale en dientes de sierra. Mínimo, dos o tres celdas.
- La plataforma tiene que quedar siempre por encima del líquido, hielo incluido: si no, no se puede volver a la nave.
- Un solo píxel NaN o infinito que entre en el resplandor sale convertido en un cuadrado negro de más de mil píxeles de lado: cada nivel del desenfoque lo agranda. `pow()` con
  base negativa da NaN en una tarjeta de verdad, pero en el navegador de pruebas da un número normal y no se ve nada; `pruebas/rotos/tarjeta.js` lo hace fallar igual. Toda base
  lleva `max(…, 0.0)` o `clamp`, también `1.0 - vU.y`: con multimuestreo, un `varying` se sale de su rango en el borde de los triángulos finos. `haloRedondo()` pone además un corte.
- El NaN también puede venir calculado de JavaScript: `Math.pow(1 - k, 1.4)` con `k` un poco mayor que 1 dejaba en negro el último fotograma de la polvareda. `numeros.mjs` lo encuentra en segundos.
- En Direct3D, `atan(y, x)` con los dos a cero es 0/0. Pasa en el centro exacto de una pompa o de un remolino: aquí todo `atan` de dos valores lleva `x + 1e-7`.
- `max(color, 0.0)` no siempre quita un NaN: si el compilador de Direct3D deduce que el color nunca es negativo, borra el `max`. Es seguro sobre lo leído de una textura; sobre un color
  calculado, hay que arreglar la fórmula o mirar los bits (`floatBitsToUint(x) & 0x7f800000u`).
- Cambiar el tamaño del lienzo lo borra. Si se hace después de pintar, ese fotograma se enseña entero en negro: en `cuadro()`, `medir()` y `adaptar()` van siempre antes de `sup.update()`.
- La resolución se ajusta con la media sin el quinto de fotogramas más lento. Con la media normal, un tirón suelto de 200 ms la bajaba, y cada cambio de resolución es otro tirón.
- Cada material pasa por `parchear()`; la clave tiene que ser distinta para cada parche distinto o Three reutiliza el programa equivocado.
