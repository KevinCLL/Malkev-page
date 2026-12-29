# Pecios

Naves de un solo capitán que se quedaron vacías porque su dueño se mudó a otra. Se recorren por dentro, sin peligro ni prisa. Cada una es la nave anterior de alguien de la Flota, y eso se deduce de lo que dejó.

| Fichero | Nave | Cómo se enciende | De quién era |
| --- | --- | --- | --- |
| `mecedora.js` | La Mecedora | meciéndose en el sillón del capitán, que lleva una dinamo | de quien hoy lleva El Cuaderno Azul |
| `rodeo.js` | El Rodeo | tendiendo un cable de bombillas por toda la vuelta | de quien hoy lleva El Quinto Pino |
| `gusano.js` | (dentro del agujero) | colgando una bombilla en cada sala | de media galaxia: no es una nave |

Siguen `CONTRATO-SITIOS.md`, de `modulos/historia/`. Cada nave trae su `.luz.json` con la luz ya calculada.

## La Mecedora

Llega dormida: sin gravedad, a oscuras y con las cosas flotando. La puerta se abre con tres vueltas de manivela (evento `manivela`). Cada vaivén del sillón carga un sexto de noche (`mecer`, con `carga` de 1 a 6): con tres hay luz de noche y radio, y con seis la nave se despierta (`encendido`), vuelve la gravedad y todo se posa.

**Puntos**: `sonda` (Nana cuelga ahí, sobre la cuna), `sillon`, `hueco` (el de la balda, del tamaño de un cuaderno) y `libelula` (hueco para la nave aparcada).

**Piezas**

- `sillon`: `empuja(fuerza)`, `enciende(yaEstaba)`, `carga` y `tope`. Con `tope = 3` se queda en luz de noche hasta que el capítulo quiera; luego, `enciende()`.
- `movil`: `figuras` (cinco: luna, pez, estrella, nave y nube), `notas` en Hz, `suena(i, fuerza)` y `toca(i)`, que además emite `figura` con `{ i, id }`.
- `radio`: dos diales. `punto` es `banda.afina` (`3.3`, por ejemplo) y emite `radio` en cada giro. En `emisoras` se cambia lo que dice cada punto.
- `luzNoche`: `encendida` y `enciende(si)`; emite `luna`.
- `cesta`, `puerta` (`abre()`), `sueltos` (`de(id)`, `tocar(id, fuerza)`) y `encendida`.

## El Rodeo

Un anillo de cinco salas amarrado a la boca de un agujero de gusano. De la puerta a la proa hay dos metros, pero la puerta que las une solo se abre desde la proa: hay que dar la vuelta. Llega dormida, a oscuras y sin gravedad.

La puerta de la calle ni se empuja ni se tira: se corre (evento `puerta`, con `intento` de 1 a 3). En el recibidor hay un carrete con una punta de cable. Se coge, se cuelga del gancho de cada arco (`cable`, con `colgado` de 1 a 5) y se enchufa en la proa: `encendido`, vuelve la gravedad y todo se posa. El cable solo sabe ir por el camino largo y tira de quien se aleja demasiado (`cable`, con `tenso`).

**Puntos**: `sonda` (delante de la boca, al final del fuelle), `boca` (el centro del agujero), `hueco` (el sitio de la pila que falta), `carrete`, `enchufe`, `proa` y `libelula`.

**Piezas**

- `cajon`: el segundo del taller. `abre()`, `cierra()`, `abierto`, `hueco` (dónde va la pila), `pon()` (la coloca y emite `pilas`) y `llena`.
- `proa`: la escotilla de nueve hojas. `abre()`, `cierra()`, `abierta` y `k` de 0 a 1. Con la nave encendida la abre el volante. `cruza = () => true` decide qué pasa al asomarse al agujero; sin ella sale una frase.
- `carrete`: `tramo` (0 a 5), `lleva`, `coge()` y `suelta()`. `cable`, el cable entero (`cable.js` sirve para otros sitios).
- `atajo` (`abre()`, `abierto`): la puerta alta se tumba y es un tobogán.
- `agujero` (`aviva(0 a 1)`), `puerta`, `sueltos`, `enciende()` y `encendida`.

## Dentro del agujero

Se entra desde la proa de El Rodeo. Son ocho salas cosidas unas con otras (`rellano`, `armario`, `hotel`, `carton`, `fichero`, `nevera`, `calcetines` y `caja`) y una puerta puede dar a otra que ya se ha cruzado. En el rellano se coge un carrete de bombillas. Donde se cuelga una, la sala se queda quieta y sus letreros dicen la verdad; donde no, las cosas y los letreros cambian de sitio al dejar de mirarlos. No se puede perder nadie: la puerta por la que se entró siempre vuelve por donde se venía.

Las salas están a más de veinte metros unas de otras. Entre dos puertas hay un pasillo acolchado, el mismo para todas (`gusano-forro.js`): se cierra una hoja, `S.traslada` lleva al capitán con el pasillo a cuestas y se abre la otra. Solo hay una puerta abierta a la vez.

**Avisa de**: `carrete`, `bombilla` con `{ sala, n }`, `sala` con `{ id, de, nueva }`, `caja` con `{ abierta }`, `burbuja` con `{ quedan }` y `toca` con `{ id }`.

**Puntos**: `sonda` (delante de la caja), `caja`, `fondo` (la puerta del fondo de esa sala), `carrete`, `ganchos` y `gatos` (uno por sala: dónde va la bombilla y dónde se sienta Sputnik).

**Piezas**

- `bombillas`: `con(sala)`, `n` (cuenta la del rellano) y `cuelga(sala)`, que la pone de golpe. `carrete`: `lleva` y `coge()`.
- `caja`: `libre = false` impide abrirla con la E hasta que el capítulo quiera; `abre()`, `cierra()` y `abierta`. Dentro hay otra caja.
- `fondo`: puerta que solo mueve el capítulo, para que alguien se vaya por ella. `abre()`, `cierra()` y `abierta`.
- `sala` (en cuál se está) y `lleva(sala)`, que pone la lógica en una sala sin pasar por ninguna puerta. Se usa al retomar, junto con el `en` del paso.

## Para tocarlas

- `kit.js`: geometría. `obra.js`: materiales y piezas. `cosas.js`: cacharros. `letra.js`: letra a mano, dibujada, sin fuentes. `dibujos.js`: dibujos de cera. `sueltos.js`: lo que flota y se posa. `cable.js`: el cable de bombillas, que también cruza de una sala a otra. `gusano-forro.js`: puertas que dan a sitios lejanos sin que se note. `agujero.js`: la boca del agujero de gusano.
- La luz se rehace con `node modulos/historia/horno/hornear.mjs modulos/pecios/mecedora.js` si cambia una pieza de sitio.
- En la rama hay un `dev/` con lo de probar: `medir.mjs` cuenta triángulos, `reves.mjs` busca piezas vueltas del revés y `alcance.js` comprueba que todo se puede usar.
- `trozos`, en `obra.js`, parte las piezas grandes por la mitad en vez de en tiras: el mismo detalle de luz con un tercio menos de triángulos.
- Un vértice metido dentro de otra pieza sale negro al calcular la luz. En piezas cortas con los extremos tapados se arregla con `fino: .13`.
