# Pecios

Naves de un solo capitán que se quedaron vacías porque su dueño se mudó a otra. Se recorren por dentro, sin peligro ni prisa. Cada una es la nave anterior de alguien de la Flota, y eso se deduce de lo que dejó.

| Fichero | Nave | Cómo se enciende | De quién era |
| --- | --- | --- | --- |
| `mecedora.js` | La Mecedora | meciéndose en el sillón del capitán, que lleva una dinamo | de quien hoy lleva El Cuaderno Azul |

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

## Para tocarlas

- `kit.js`: geometría. `obra.js`: materiales y piezas. `cosas.js`: cacharros. `letra.js`: letra a mano, dibujada, sin fuentes. `dibujos.js`: dibujos de cera.
- La luz se rehace con `node modulos/historia/horno/hornear.mjs modulos/pecios/mecedora.js` si cambia una pieza de sitio.
- Un vértice metido dentro de otra pieza sale negro al calcular la luz. En piezas cortas con los extremos tapados se arregla con `fino: .13`.
