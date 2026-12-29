# Ciudades de los pueblos vecinos

Tres sitios que se recorren a pie, por fuera y por dentro, con el motor de `modulos/historia/`. Cada uno es un fichero con `ficha` y `construir(S)` (véase `CONTRATO-SITIOS.md`) y su luz horneada al lado.

| Sitio | Qué es | Luz |
|---|---|---|
| `coro.js` | Coro de Thalassa: plaza, cinco interiores y tres cúpulas sueltas que se acercan a torno | `coro.luz.json` |
| `corona.js` | Corona de Vidrio, sobre Verdalia (en obras) | `corona.luz.json` |
| `caravana.js` | Campamento de la Caravana, en Duna Violeta (en obras) | `caravana.luz.json` |

## Verlo

    node modulos/historia/pruebas/servir.mjs 8123
    http://localhost:8123/modulos/historia/banco.html?sitio=/modulos/ciudades/coro.js

## Hornear la luz

    node modulos/historia/horno/hornear.mjs modulos/ciudades/coro.js

Tarda unos dos minutos y medio. Hay que repetirlo si cambia la geometría, un color o una lámpara: el motor avisa si la luz no es de esa obra.

## Dibujos propios que valen para otros

- `mar.js`, `cielo.js`: mar con olas y cielo con nubes, lunas y una ventana (`ventana: [x, y, z]`).
- `planetas.js`: una luna que llena el suelo, un gigante gaseoso cerca y los brazos de un anillo que se pierden.
- `criaturas.js`: cetáceos, bancos de peces y cangrejos. `arboles.js`: vecinos de la Concordia, que andan con sus raíces, miran, se inclinan y votan con una hoja.
- `telas.js`, `efectos.js`, `comun/cabos.js`: banderas, humo, haces, cáusticas y cuerdas que se tensan.

## Lo que usa la historia

**Coro.** `piezas.cabos.{norte, este, oeste}` con `k` de 0 a 1, `puesta`, `pon(k)`, `toca()` y `nombre`; `piezas.conchas`; `piezas.cantores[i].canta(fuerza)`; `piezas.vecinos`. Puntos: `sonda` (agua de la sala de ensayo) y `publico` (las gradas). Sucesos: `cabo {id, k}`, `mirada`, `oeste`.

## Trampas

- Un disco hecho con un anillo interior de radio casi cero deja rayas en el suelo: el centro tiene que ser un punto.
- Una cuerda que se estira escalando el móvil sale plana. Para eso está `comun/cabos.js`.
- Con la espuma blanca, la luz rebota tanto que los interiores quedan planos: paredes a 0,45 y lámparas a la mitad.
- Las funciones de color reciben coordenadas del mundo, no de la pieza.
- Lo que está lejos y no lleva luz horneada necesita `grupo: 'sol'` para apagarse de noche.
