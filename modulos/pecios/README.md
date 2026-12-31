# Pecios

Naves de un solo capitán que se quedaron vacías porque su dueño se mudó a otra. Se recorren por dentro, sin peligro ni prisa. Cada una es la nave anterior de alguien de la Flota, y eso se deduce de lo que dejó.

| Fichero | Nave | Cómo se enciende | De quién era |
| --- | --- | --- | --- |
| `mecedora.js` | La Mecedora | meciéndose en el sillón del capitán, que lleva una dinamo | de quien hoy lleva El Cuaderno Azul |
| `rodeo.js` | El Rodeo | tendiendo un cable de bombillas por toda la vuelta | de quien hoy lleva El Quinto Pino |
| `trastero.js` | El Trastero | acabando un invento de fichas, tren y canica al que le faltan tres piezas | de quien hoy lleva La Tostadora |
| `gusano.js` | (dentro del agujero) | colgando una bombilla en cada sala | de media galaxia: no es una nave |

Siguen `CONTRATO-SITIOS.md`, de `modulos/historia/`. Cada nave trae su `.luz.json` con la luz ya calculada.

## La Mecedora

Llega dormida: sin gravedad, a oscuras y con las cosas flotando. La puerta se abre con tres vueltas de manivela (evento `manivela`). Cada vaivén del sillón carga un sexto de noche (`mecer`, con `carga` de 1 a 6): con tres hay luz de noche y radio, y con seis la nave se despierta (`encendido`), vuelve la gravedad y todo se posa.

**Puntos**: `sonda` (Nana flota ahí, junto a la cabecera de la cuna), `cuna` (dentro, contra la almohada, para cuando ya hay peso), `sillon`, `hueco` (el de la balda, del tamaño de un cuaderno) y `libelula` (hueco para la nave aparcada).

**Piezas**

- `sillon`: `empuja(fuerza)`, `enciende(yaEstaba)`, `carga` y `tope`. Con `tope = 3` se queda en luz de noche hasta que el capítulo quiera; luego, `enciende()`. Para un capítulo: `pon(n)` deja la carga puesta, `ocupado` dice si hay alguien sentado, `mece` es por dónde va, `compas` (segundos por vaivén), `guia = dt => posición` lo mueve a mano, `libre = false` quita sus letreros y `avisa = false`, el aviso de que la nave se despierta.
- `movil`: `figuras` (cinco: luna, pez, estrella, nave y nube), `notas` en Hz, `suena(i, fuerza)` y `toca(i)`, que además emite `figura` con `{ i, id }`.
- `radio`: dos diales. `punto` es `banda.afina` (`3.3`, por ejemplo) y emite `radio` en cada giro. En `emisoras` se cambia lo que dice cada punto; `pon(banda, afina)` la coloca y `fija = true` quita los diales.
- `luzNoche`: `encendida`, `enciende(si)` y `fija`; emite `luna`.
- `cesta`, `puerta` (`abre()`), `sueltos` (`de(id)`, `tocar(id, fuerza)`) y `encendida`.

## El Rodeo

Un anillo de cinco salas amarrado a la boca de un agujero de gusano. De la puerta a la proa hay dos metros, pero la puerta que las une solo se abre desde la proa: hay que dar la vuelta. Llega dormida, a oscuras y sin gravedad.

La puerta de la calle ni se empuja ni se tira: se corre (evento `puerta`, con `intento` de 1 a 3). En el recibidor hay un carrete con una punta de cable. Se coge, se cuelga del gancho de cada arco (`cable`, con `colgado` de 1 a 5) y se enchufa en la proa: `encendido`, vuelve la gravedad y todo se posa. El cable solo sabe ir por el camino largo y tira de quien se aleja demasiado (`cable`, con `tenso`).

**Puntos**: `sonda` (delante de la boca, al final del fuelle), `boca` (el centro del agujero), `hueco` (el sitio de la pila que falta), `carrete`, `enchufe`, `proa` y `libelula`.

**Piezas**

- `cajon`: el segundo del taller. `abre()`, `cierra()`, `abierto`, `hueco` (dónde va la pila), `pon()` (la coloca y emite `pilas`), `llena` y `espera` (con `true` sale la acción de dejar la pila en su hueco).
- `proa`: la escotilla de nueve hojas. `abre()`, `cierra()`, `abierta` y `k` de 0 a 1. Con la nave encendida la abre el volante. `cruza = () => true` decide qué pasa al asomarse al agujero; sin ella sale una frase.
- `carrete`: `tramo` (0 a 5), `lleva`, `coge()` y `suelta()`. `cable`, el cable entero (`cable.js` sirve para otros sitios).
- `atajo` (`abre()`, `abierto`): la puerta alta se tumba y es un tobogán.
- `agujero` (`aviva(0 a 1)`), `puerta`, `sueltos`, `enciende()` y `encendida`.

## El Trastero

Seis cajas de mudanza en la última órbita tranquila de El Abismo: la entrada, el taller, la cocina, el altillo, la habitación n.º 5 (aún es plástico y listones) y el mirador, que es lo único terminado. Gravedad .5. Se entra con la nave dormida, a la luz que se cuela de El Abismo.

**Cómo se enciende**: se despega la cinta de la puerta, se empuja la primera ficha y la fila se para donde falta algo. Las tres piezas están a bordo haciendo de otra cosa: una ficha calza la mesa de la cocina, un trozo de vía sujeta los libros del altillo y la canica es el pomo de un cajón. Cada tramo enciende unas lámparas; al final cae la sábana del ventanal y aparece El Abismo. Una palanca lo pone todo de pie otra vez.

**Lo que se acaba**: el barco de la botella (tirar del hilo, tres veces), la partida (una bola) y el jersey (seis vueltas). Luego se llevan de uno en uno a la estantería «DONDE SE VEA». La O del letrero es de propina.

**Avisa de**: `puerta` con `{ cinta }` o `{ abierta }`, `invento` con `{ fase }`, `hueco` con `{ id }`, `pieza` con `{ id, cogida | puesta }`, `luces` con `{ grupo }`, `embudo`, **`encendido`**, `repetido`, `levantado`, `media` con `{ id, k }`, **`acabada`** con `{ id, n }`, `llevar` y `puesta` con `{ id, n }`, `catalejo` con `{ mira }`, `ocular` con `{ id }`, **`enfocado`**, `vista` con `{ id, primera }`, `brocha` y `mira` con `{ id }`.

**Puntos**: `sonda` (junto al ventanal, a la izquierda, mirando fuera), `cuaderno` y `estante`.

**Piezas**

- `invento`: `empuja()`, `coge(id)` y `pone(id)` con `ficha`, `via` o `canica`, `levanta()`, `paso` (0 a 4), `fase`, `corre` y `donde` (los sitios que importan). `encendida`: si ya se ve El Abismo.
- `acaba()`: lo deja todo encendido, la sábana en el suelo y El Abismo a la vista. Para quien retoma un capítulo por la mitad.
- `medias`: lista de `{ id, nombre, hecha, puesta, llevada, grupo }`. `manos.lleva`: qué se lleva, o null; `manos.suelta()` lo devuelve a su sitio; `manos.acaba(id)` lo deja terminado y en la estantería.
- `catalejo`: `entra()`, `sale()`, `mirando`, `enfocado`, `izquierdo` y `derecho` (0 a 2 cada ocular), `hacia` ([giro, alzada]) y `ve` (qué se tiene en el centro). `cosa(id, { x, y, e })` mueve, agranda o apaga (`e: 0`) algo de lo que se ve; `luz` viene apagada y es para el capítulo. Con `callado = true` no comenta lo que enseña, y con `libre = false` no se puede mirar. `reloj(1)` saca doce horas rayadas alrededor del agujero; `donde(id)` dice en qué dirección está algo ([derecha, arriba]), `falta(x, y)` cuánto queda para tenerlo en el centro, en radianes, e `id` qué se está viendo.
- `silueta(k, x, y)`: la sombra de Vigía-3 detrás de la sábana mientras está colgada, de 0 a 1. `sabana.gesto(x, y, luz)` le mueve la cabeza (en metros) y le enciende la bolita de la antena. `sabana.vista`: si ya ha caído.
- `foco`: un haz de luz apagado (`S.rayo`) para lo que alumbre desde fuera por el ventanal: `activo`, `desde` y `mira(p)`. Tiene que salir de 1,2 m de altura o más, o lo tapa la barandilla.
- `cuaderno`: el móvil del cuaderno abierto. Con `S.estado.sinCuaderno = true` ya no se ofrece leerlo.

**Para dibujar fuera**: `trasterillo(THREE)`, de `trastero-lejos.js`, es la nave con El Abismo detrás para verla crecer desde la Libélula (radio 1, 2.262 triángulos). `parteDeHoy({ entradas: [{ hora, texto, vista }], ultima })`, de `trastero-papeles.js`, es la hoja del cuaderno de guardia para `C.lee({ dibujo })`. `abismoSuelto()`, de `abismo.js`, es El Abismo en un plano, sin sitio alrededor.

## Dentro del agujero

Se entra desde la proa de El Rodeo. Son ocho salas cosidas unas con otras (`rellano`, `armario`, `hotel`, `carton`, `fichero`, `nevera`, `calcetines` y `caja`) y una puerta puede dar a otra que ya se ha cruzado. En el rellano se coge un carrete de bombillas. Donde se cuelga una, la sala se queda quieta y sus letreros dicen la verdad; donde no, las cosas y los letreros cambian de sitio al dejar de mirarlos. No se puede perder nadie: la puerta por la que se entró siempre vuelve por donde se venía.

Las salas están a más de veinte metros unas de otras. Entre dos puertas hay un pasillo acolchado, el mismo para todas (`gusano-forro.js`): se cierra una hoja, `S.traslada` lleva al capitán con el pasillo a cuestas y se abre la otra. Solo hay una puerta abierta a la vez.

**Avisa de**: `carrete`, `bombilla` con `{ sala, n }`, `sala` con `{ id, de, nueva }`, `caja` con `{ abierta }`, `burbuja` con `{ quedan }` y `toca` con `{ id }`.

**Puntos**: `sonda` (delante de la caja), `caja`, `fondo` (la puerta del fondo de esa sala), `carrete`, `ganchos` y `gatos` (uno por sala: dónde va la bombilla y dónde se sienta Sputnik).

**Piezas**

- `bombillas`: `con(sala)`, `n` (cuenta la del rellano), `cuelga(sala)`, que la pone de golpe, y `veda = 'sala'`, que quita el gancho de esa sala hasta que el capítulo quiera.
- `carrete`: `lleva`, `coge()` y `posa({ x, z })`, que lo deja en el suelo para tener las manos libres. Con `null`, o al abrir una puerta, se vuelve a coger.
- `caja`: `libre = false` impide abrirla con la E hasta que el capítulo quiera; `abre()`, `cierra()` y `abierta`. `mueve(dx, dz, giro)` la aparta, y sin nada la devuelve a su sitio. Dentro hay otra caja.
- `fondo`: puerta que solo mueve el capítulo, para que alguien se vaya por ella. `abre()`, `cierra(velocidad)` y `abierta`. El pasillo no se la lleva al abrir otra.
- `sala` (en cuál se está) y `lleva(sala)`, que pone la lógica en una sala sin pasar por ninguna puerta. Se usa al retomar, junto con el `en` del paso.

## Los capítulos

Los tres que pasan aquí (Nana, Vigía-3 y Linterna) se escriben en `capitulos/` de esta carpeta, y se entregan en `modulos/historia/capitulos/`. Su robot está en `pruebas/`. Lo que usan:

- `mecedora-lejos.js`, `rodeo-lejos.js` y `trastero-lejos.js`: cada nave vista desde la cabina de la Libélula, para `mundo.modelo`.
- `tarareo.js`: voces que tararean y van de nota en nota sin cortarse. `polvo-sonoro.js`: el polvo que se enciende al pasarle una nota. `parpados.js`: los párpados de quien se está durmiendo. `paquete.js`: el paquete de Tuerca, cerrado y abierto, con sus pilas.

## Para tocarlas

- `kit.js`: geometría. `obra.js`: materiales y piezas. `cosas.js`: cacharros. `letra.js`: letra a mano, dibujada, sin fuentes. `dibujos.js`: dibujos de cera. `sueltos.js`: lo que flota y se posa. `cable.js`: el cable de bombillas, que también cruza de una sala a otra. `gusano-forro.js`: puertas que dan a sitios lejanos sin que se note. `agujero.js`: la boca del agujero de gusano, dentro de un sitio (`crearAgujero`) o suelta, de radio 1 (`agujeroSuelto`). `abismo.js`: El Abismo, visto a ojo (`crearAbismo`) y por un catalejo (`crearLente`). `despiece.js`: muchas piezas dentro de un solo móvil, caminos y filas que caen.
- La luz se rehace con `node modulos/historia/horno/hornear.mjs modulos/pecios/mecedora.js` si cambia una pieza de sitio.
- En la rama hay un `dev/` con lo de probar: `medir.mjs` cuenta triángulos, `reves.mjs` busca piezas vueltas del revés, `alcance.js` comprueba que todo se puede usar y `huecos.js` compara cientos de vistas al azar con las zonas que se dibujan y con todas: así salen los sitios donde falta media pared, y de paso la vista que más pesa de cada sala. Sin navegador y para cualquier sitio: `del-reves.mjs` y `tapadas.mjs`, que saca los letreros y dibujos que han quedado detrás de su pared y los que flotan lejos de ella (las superficies que parpadean las saca `pruebas/reves/parpadean.mjs`, en la historia); y `cruces.mjs`, que saca las piezas puestas casi en el mismo sitio que asoman una por otra, a rayas o a dientes. Con navegador: `fotos-al-azar.py` escribe los pasos para sacar fotos desde donde caiga, como mira quien pasea; y en `dev/medidas/`: `de-cerca.cjs`, una foto de cada cosa que se toca desde donde se pondría quien juega; `en-la-mano.cjs`, otra de cada cosa cogida, con su ficha, para ver que lleva lo que su ficha cuenta; y `toca-todo.cjs`, que las toca todas y mide lo fuerte que suenan.
- Un móvil toma la luz de un solo punto, su origen. Si es de dos caras y cada una da a una sala (el tobogán de El Rodeo), va en dos móviles, cada uno con el origen en el aire de la suya.
- `trozos`, en `obra.js`, parte las piezas grandes por la mitad en vez de en tiras: el mismo detalle de luz con un 27 % menos de triángulos en El Trastero, que es todo tablas, y un 6 o 7 % en las de paredes curvas. Si se pone en un sitio ya hecho, hay que volver a calcular su luz.
- Lo que está justo entre dos zonas (la hoja de una puerta, su marco) no es de ninguna: lleva `zona: ''` y se dibuja siempre. Con la zona de un lado, desaparece visto desde el otro. Y `dentro(p)` mira la altura del techo, porque las cajas de las salas son más altas que el casco y quien vuela a ras de él lo vería desaparecer.
- Un vértice metido dentro de otra pieza sale negro al calcular la luz. En piezas cortas con los extremos tapados se arregla con `fino: .13`.
- `ficha.ventana` es hacia dónde queda la estrella que no se mueve: siempre la misma, vista desde cada sitio. No se nombra.
- Entre dos muebles, o no se cabe o hay más de 70 cm: en un paso más estrecho el capitán se queda encajado.
